import { useEffect } from "react";
import { estimateQueue, formatDuration, pickRenderDirectory, renderQueue } from "../engine/queue.js";
import type { RenderRequest } from "../engine/SandboxEngine.js";
import type { ViewMode } from "../engine/viewMode.js";
import { Menu, MenuCheckbox, MenuChoice, MenuSeparator } from "../components/ui/Menu.jsx";
import { Select, type SelectItem } from "../components/ui/Select.jsx";
import { ThemeSwitch } from "../components/ui/ThemeSwitch.jsx";
import { openScene } from "../lib/scene-source.js";
import {
  getState,
  isUnsaved,
  type LeaveFor,
  redo,
  type SceneEntry,
  setDialog,
  setShotId,
  setShowColliders,
  setShowContext,
  setShowPlan,
  setStatus,
  setViewMode,
  undo,
  useStore,
} from "../state/store.js";
import { viewForKeys } from "./cameraKeyRules.js";
import { useUndoKeys } from "./useUndoKeys.js";

const VIEW_MODE_ITEMS: readonly { value: ViewMode; label: string }[] = [
  { value: "current", label: "Current" },
  { value: "no-roofs", label: "No roofs" },
  { value: "blueprint", label: "Blueprint" },
];

function sceneItem({ id, hasBuilder, unreadable = false }: SceneEntry): SelectItem<string> {
  const note = unreadable ? " · cannot be read" : hasBuilder ? "" : " · drawn";
  return { value: id, label: `${id}.scene.json${note}`, disabled: unreadable };
}

export function newHouseTitle(apiState: "checking" | "none" | "down" | "up"): string {
  switch (apiState) {
    case "up":
      return "Start an empty house on this site, saved as a new scene file";
    case "none":
      return "This build has no API, so a new house would have nowhere to be saved";
    case "down":
      return "The API is not answering (start it with npm run api), so a new house cannot be saved";
    default:
      return "Checking for the API…";
  }
}

/** Go on to another scene or a new house, asking first if that would drop unsaved edits. */
export function leaveFor(next: LeaveFor): void {
  if (isUnsaved(getState())) setDialog({ kind: "unsaved", next });
  else goTo(next);
}

export function goTo(next: LeaveFor): void {
  if (next.kind === "open") {
    setDialog(null);
    void openScene(next.id);
  } else setDialog({ kind: "new-house", copy: false });
}

export function Toolbar({ onSave }: { onSave: () => void }) {
  const doc = useStore((s) => s.document);
  const showContext = useStore((s) => s.showContext);
  const showColliders = useStore((s) => s.showColliders);
  const showPlan = useStore((s) => s.showPlan);
  const viewMode = useStore((s) => s.viewMode);
  const viewModeLabel = VIEW_MODE_ITEMS.find((item) => item.value === viewMode)?.label;
  const shotId = useStore((s) => s.shotId);
  const sceneId = useStore((s) => s.sceneId);
  const scenes = useStore((s) => s.scenes);
  const apiState = useStore((s) => s.apiState);
  const rendering = useStore((s) => s.rendering);
  const duringRender = rendering ? "A render is running" : undefined;
  const webgl = useStore((s) => s.webgl);
  const without3D = webgl ? undefined : "This browser has no WebGL, so there is no 3D view";
  const shots = doc?.shots ?? [];
  const shot = shots.find((s) => s.id === shotId);
  const undoStep = useStore((s) => s.undoStack.at(-1));
  const redoStep = useStore((s) => s.redoStack.at(-1));
  useUndoKeys();
  const unsaved = useStore(isUnsaved);
  useEffect(() => {
    if (!unsaved) return;
    // The browser asks its own question before a reload or a closed tab.
    const ask = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved]);

  return (
    // No button breaks its words, so only the picker gives way when the row is short of room.
    <header className="flex h-[46px] shrink-0 items-center gap-2.5 border-b border-line bg-chrome px-3.5 whitespace-nowrap">
      <span className="text-[14px] font-semibold tracking-tight text-ink">Solstice</span>
      {scenes.length > 1 ? (
        <Select
          label="Scene"
          items={scenes.map(sceneItem)}
          value={sceneId}
          onValueChange={(id) => {
            if (id !== sceneId) leaveFor({ kind: "open", id });
          }}
          disabled={rendering}
          title={`${sceneId}.scene.json. ${
            duringRender ??
            (apiState === "up" ? "Which scene is open, from the files the API serves" : "Which scene is open")
          }`}
          className="min-w-0 bg-panel px-2 py-[3px] font-mono text-[11.5px] text-muted"
          // "villa-carpathia.scene.json", the longest bundled name, has 26 letters.
          valueClassName="max-w-[26ch]"
        />
      ) : (
        <span className="rounded-sm border border-line bg-panel px-2 py-[3px] font-mono text-[11.5px] text-muted">
          {doc === null ? "—" : `${doc.id}.scene.json`}
        </span>
      )}

      <button
        type="button"
        onClick={() => leaveFor({ kind: "new-house" })}
        disabled={rendering || apiState !== "up"}
        title={duringRender ?? newHouseTitle(apiState)}
        className="rounded-sm border border-line bg-panel px-2.5 py-1.5 font-mono text-[10px] tracking-wider text-muted uppercase hover:text-ink disabled:opacity-40"
      >
        New house
      </button>

      <div className="flex-1" />

      <div className="flex items-center gap-1.5">
        <span aria-hidden className="font-mono text-[10px] tracking-wider text-muted uppercase">
          View
        </span>
        <Menu
          disabled={!webgl}
          trigger={
            <button
              type="button"
              aria-label={`View: ${viewModeLabel}`}
              title={
                without3D ?? "How the viewport draws the scene. Renders follow only Context, the scene file none of it."
              }
              className="flex items-center gap-1.5 rounded-sm border border-line bg-panel px-2 py-1.5 text-[12px] text-ink"
            >
              {viewModeLabel}
              <span aria-hidden className="text-[9px] text-subtle">
                ▾
              </span>
            </button>
          }
        >
          <MenuChoice label="View" items={VIEW_MODE_ITEMS} value={viewMode} onValueChange={setViewMode} />
          <MenuSeparator />
          <MenuCheckbox
            label="Context"
            title={duringRender}
            checked={showContext}
            onCheckedChange={setShowContext}
            disabled={rendering}
          />
          <MenuCheckbox label="Colliders" checked={showColliders} onCheckedChange={setShowColliders} />
        </Menu>
      </div>

      <ThemeSwitch />

      <button
        type="button"
        aria-pressed={showPlan}
        onClick={() => setShowPlan(!showPlan)}
        className={`rounded-sm border px-2.5 py-1.5 font-mono text-[10px] tracking-wider uppercase ${
          showPlan ? "border-accent bg-accent text-accent-ink" : "border-line bg-panel text-muted hover:text-ink"
        }`}
      >
        Plan
      </button>

      <div className="flex">
        <button
          type="button"
          onClick={undo}
          disabled={rendering || undoStep === undefined}
          title={duringRender ?? (undoStep === undefined ? "Nothing to undo" : `Undo ${undoStep.label} (Ctrl+Z)`)}
          className="rounded-l-sm border border-line bg-panel px-2.5 py-1.5 text-[12px] text-ink disabled:opacity-40"
        >
          Undo
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={rendering || redoStep === undefined}
          title={duringRender ?? (redoStep === undefined ? "Nothing to redo" : `Redo ${redoStep.label} (Ctrl+Shift+Z)`)}
          className="-ml-px rounded-r-sm border border-line bg-panel px-2.5 py-1.5 text-[12px] text-ink disabled:opacity-40"
        >
          Redo
        </button>
      </div>

      <button
        type="button"
        onClick={onSave}
        disabled={rendering}
        title={duringRender}
        className="rounded-sm border border-line bg-panel px-3 py-1.5 text-[12px] font-medium text-ink disabled:opacity-40"
      >
        Save
      </button>
      {shots.length > 0 && (
        <Select
          label="Shot to render"
          items={[{ value: "", label: "Viewport" }, ...shots.map((s) => ({ value: s.id, label: s.name }))]}
          value={shotId ?? ""}
          onValueChange={(id) => {
            const next = id === "" ? null : id;
            setShotId(next);
            const picked = shots.find((s) => s.id === next);
            if (picked !== undefined) {
              window.dispatchEvent(new CustomEvent("solstice:frame", { detail: picked }));
            }
          }}
          disabled={!webgl}
          title={without3D ?? "Which shot the Render button reproduces"}
          focusAfterPick={viewForKeys}
          className="bg-panel px-2 py-1.5 text-[12px] text-ink"
        />
      )}

      <button
        type="button"
        onClick={() => {
          const request: RenderRequest =
            shot === undefined ? { width: 1280, height: 720, samples: 256 } : { ...shot.render, shot };
          window.dispatchEvent(new CustomEvent("solstice:render", { detail: { requests: request } }));
        }}
        title={
          without3D ??
          duringRender ??
          (shot === undefined
            ? "Path-trace the current viewport at 1280 × 720"
            : `Path-trace "${shot.name}" · ${shot.render.width} × ${shot.render.height} · ${shot.render.samples} samples${shot.solar === undefined ? "" : ` · ${shot.solar.time}`}`)
        }
        disabled={!webgl || rendering}
        className="rounded-sm border border-accent bg-accent px-3 py-1.5 text-[12px] font-semibold text-accent-ink disabled:opacity-40"
      >
        Render
      </button>
      {shots.length > 1 && (
        <button
          type="button"
          onClick={() => {
            void (async () => {
              let directory: FileSystemDirectoryHandle | null;
              try {
                directory = await pickRenderDirectory();
              } catch {
                setStatus("Render queue cancelled, no folder chosen");
                return;
              }
              if (directory === null) {
                setStatus("This browser cannot write a folder. Images may be blocked after the first");
              }
              window.dispatchEvent(
                new CustomEvent("solstice:render", {
                  detail: { requests: renderQueue(shots), directory },
                }),
              );
            })();
          }}
          title={
            without3D ??
            `Path-trace all ${String(shots.length)} shots in order. ${String(
              estimateQueue(renderQueue(shots)).samples,
            )} samples, about ${formatDuration(
              estimateQueue(renderQueue(shots)).seconds,
            )} on the machine this was measured on. Each image downloads as it finishes; cancelling stops the queue.`
          }
          disabled={!webgl || rendering}
          className="rounded-sm border border-line bg-panel px-3 py-1.5 text-[12px] text-ink disabled:opacity-40"
        >
          Render all · ~{formatDuration(estimateQueue(renderQueue(shots)).seconds)}
        </button>
      )}
    </header>
  );
}
