import { estimateQueue, formatDuration, pickRenderDirectory, renderQueue } from "../engine/queue.js";
import type { RenderRequest } from "../engine/SandboxEngine.js";
import type { ViewMode } from "../engine/viewMode.js";
import { Checkbox } from "../components/ui/Checkbox.jsx";
import { Select } from "../components/ui/Select.jsx";
import { ThemeSwitch } from "../components/ui/ThemeSwitch.jsx";
import { openScene } from "../lib/scene-source.js";
import {
  redo,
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
import { useUndoKeys } from "./useUndoKeys.js";

/** The View menu's choices, in the order it lists them. */
const VIEW_MODE_ITEMS: readonly { value: ViewMode; label: string }[] = [
  { value: "current", label: "Current" },
  { value: "no-roofs", label: "No roofs" },
  { value: "blueprint", label: "Blueprint" },
];

/** Why New house is or is not available, for its tooltip. */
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

export function Toolbar({ onSave }: { onSave: () => void }) {
  const doc = useStore((s) => s.document);
  const showContext = useStore((s) => s.showContext);
  const showColliders = useStore((s) => s.showColliders);
  const showPlan = useStore((s) => s.showPlan);
  const viewMode = useStore((s) => s.viewMode);
  const shotId = useStore((s) => s.shotId);
  const sceneId = useStore((s) => s.sceneId);
  const scenes = useStore((s) => s.scenes);
  const apiState = useStore((s) => s.apiState);
  /**
   * A render owns the GPU, and these controls can pull the ground from under it.
   *
   * Switching scenes calls `setDocument`, whose first act is to dispose every
   * geometry and material the running trace is sampling — and because
   * accumulation carries on from the BVH already uploaded, the queue writes
   * files and reports success for a scene the user has navigated away from.
   * The Context toggle regenerates for the same reason. Save serialises a
   * document that is about to be replaced.
   *
   * Disabled rather than blocked-with-a-message: a control that looks live and
   * silently corrupts an hour of work is worse than one that is plainly not
   * available yet.
   */
  const rendering = useStore((s) => s.rendering);
  const duringRender = rendering ? "A render is running" : undefined;
  const shots = doc?.shots ?? [];
  const shot = shots.find((s) => s.id === shotId);
  const undoStep = useStore((s) => s.undoStack.at(-1));
  const redoStep = useStore((s) => s.redoStack.at(-1));
  // The keys live beside the buttons they press, and the toolbar is always
  // mounted.
  useUndoKeys();

  return (
    <header className="flex h-[46px] shrink-0 items-center gap-3 border-b border-line bg-chrome px-3.5">
      <span className="text-[14px] font-semibold tracking-tight text-ink">Solstice</span>
      {scenes.length > 1 ? (
        <Select
          label="Scene"
          // A drawn scene has no builder; it is worth seeing which is which.
          items={scenes.map((s) => ({ value: s.id, label: `${s.id}.scene.json${s.hasBuilder ? "" : " · drawn"}` }))}
          value={sceneId}
          onValueChange={(id) => void openScene(id)}
          disabled={rendering}
          title={
            duringRender ??
            (apiState === "up" ? "Which scene is open — the files the API serves" : "Which scene is open")
          }
          className="bg-panel px-2 py-[3px] font-mono text-[11.5px] text-muted"
        />
      ) : (
        <span className="rounded-sm border border-line bg-panel px-2 py-[3px] font-mono text-[11.5px] text-muted">
          {doc === null ? "—" : `${doc.id}.scene.json`}
        </span>
      )}

      {/*
        A drawn house is a scene file with no builder, and only the API can
        write one, so with no API there is nowhere for it to go. Disabled with
        the reason rather than hidden, so the feature is findable.
      */}
      <button
        type="button"
        onClick={() => setDialog({ kind: "new-house", copy: false })}
        disabled={rendering || apiState !== "up"}
        title={duringRender ?? newHouseTitle(apiState)}
        className="rounded-sm border border-line bg-panel px-2.5 py-1.5 font-mono text-[10px] tracking-wider text-muted uppercase hover:text-ink disabled:opacity-40"
      >
        New house
      </button>

      <div className="flex-1" />

      <Checkbox
        label="Context"
        title={duringRender}
        checked={showContext}
        onCheckedChange={setShowContext}
        disabled={rendering}
        className="font-mono text-[10px] tracking-wider text-muted uppercase"
      />

      <Checkbox
        label="Colliders"
        checked={showColliders}
        onCheckedChange={setShowColliders}
        className="font-mono text-[10px] tracking-wider text-muted uppercase"
      />

      {/*
        How the viewport draws the scene. A view setting kept on this device: the scene file never records it and a
        render ignores it, so it stays live during a render too.
      */}
      <div className="flex items-center gap-1.5">
        <span aria-hidden className="font-mono text-[10px] tracking-wider text-muted uppercase">
          View
        </span>
        <Select
          label="View"
          items={VIEW_MODE_ITEMS}
          value={viewMode}
          onValueChange={setViewMode}
          title="How the viewport draws the scene. Renders and the scene file ignore it."
          className="bg-panel px-2 py-1.5 text-[12px] text-ink"
        />
      </div>

      <ThemeSwitch />

      {/*
        The plan is a different *drawing* of the same document, not a different
        camera on it — a section at 1.2 m, with poché, swings and a schedule of
        areas. So it replaces the viewport rather than moving it.
      */}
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

      {/*
        Disabled rather than silent when there is nothing to take back, and
        named for the step they would take — "Undo Move P-03" — so a press is
        never a guess. Off during a render for the same reason as the picker:
        the trace is sampling the geometry an undo would dispose.
      */}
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
            // Framing the viewport to the shot is what makes the picker honest:
            // otherwise the button says "Garden elevation" while the screen
            // shows something else entirely.
            const picked = shots.find((s) => s.id === next);
            if (picked !== undefined) {
              window.dispatchEvent(new CustomEvent("solstice:frame", { detail: picked }));
            }
          }}
          title="Which shot the Render button reproduces"
          className="bg-panel px-2 py-1.5 text-[12px] text-ink"
        />
      )}

      <button
        type="button"
        onClick={() => {
          // A Shot is the reproducible unit: its camera, its clock, its output
          // size and its sample budget. Taking the size alone — which is what
          // this did before — reproduces nothing.
          const request: RenderRequest =
            shot === undefined ? { width: 1280, height: 720, samples: 256 } : { ...shot.render, shot };
          window.dispatchEvent(new CustomEvent("solstice:render", { detail: { requests: request } }));
        }}
        title={
          duringRender ??
          (shot === undefined
            ? "Path-trace the current viewport at 1280 × 720"
            : `Path-trace "${shot.name}" · ${shot.render.width} × ${shot.render.height} · ${shot.render.samples} samples${shot.solar === undefined ? "" : ` · ${shot.solar.time}`}`)
        }
        disabled={rendering}
        className="rounded-sm border border-accent bg-accent px-3 py-1.5 text-[12px] font-semibold text-accent-ink disabled:opacity-40"
      >
        Render
      </button>
      {shots.length > 1 && (
        <button
          type="button"
          onClick={() => {
            // Asked for here, inside the click, because `showDirectoryPicker`
            // needs a user gesture and the render loop is several promises
            // downstream of it. Also the one honest moment to ask: before an
            // hour of GPU, not after the first image is already lost.
            void (async () => {
              let directory: FileSystemDirectoryHandle | null;
              try {
                directory = await pickRenderDirectory();
              } catch {
                // Dismissing the picker means "don't render", not "render into
                // Downloads and lose all but the first".
                setStatus("Render queue cancelled — no folder chosen");
                return;
              }
              if (directory === null) {
                setStatus("This browser cannot write a folder — images may be blocked after the first");
              }
              window.dispatchEvent(
                new CustomEvent("solstice:render", {
                  detail: { requests: renderQueue(shots), directory },
                }),
              );
            })();
          }}
          // The estimate is the point of the button, not decoration: four shots
          // at 600 samples is about an hour, and a control that commits the
          // machine to that without saying so is a worse control than one that
          // does. Quoted from one measured GPU — see the wiki — so it says
          // "about", and the title carries the caveat the label has no room for.
          title={`Path-trace all ${String(shots.length)} shots in order — ${String(
            estimateQueue(renderQueue(shots)).samples,
          )} samples, about ${formatDuration(
            estimateQueue(renderQueue(shots)).seconds,
          )} on the machine this was measured on. Each image downloads as it finishes; cancelling stops the queue.`}
          disabled={rendering}
          className="rounded-sm border border-line bg-panel px-3 py-1.5 text-[12px] text-ink disabled:opacity-40"
        >
          Render all · ~{formatDuration(estimateQueue(renderQueue(shots)).seconds)}
        </button>
      )}
    </header>
  );
}
