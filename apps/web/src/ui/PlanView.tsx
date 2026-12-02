import { Select } from "../components/ui/Select.jsx";
import { formatMetres } from "../lib/plan-view.js";
import { getState, setPlanLevelId, setPlanSheet, setPlanView, useStore } from "../state/store.js";
import { KeysButton } from "./KeysManual.jsx";
import { PlanSheet } from "./plan/PlanSheet.jsx";
import { PlanSurface } from "./plan/PlanSurface.jsx";
import { FloorOptionsBar, OpeningOptionsBar, RoomOptionsBar, ToolBar, WallOptionsBar } from "./plan/ToolBar.jsx";

const barButton = (on: boolean): string =>
  `rounded-sm border px-2 py-[3px] font-mono text-[10px] tracking-wider uppercase ${
    on ? "border-accent bg-accent text-accent-ink" : "border-line bg-panel text-muted hover:text-ink"
  }`;

export function PlanView() {
  const doc = useStore((s) => s.document);
  const planLevelId = useStore((s) => s.planLevelId);
  const sheet = useStore((s) => s.planSheet);
  const tool = useStore((s) => s.planTool);

  if (doc === null) {
    return (
      <div className="flex min-w-0 flex-1 items-center justify-center bg-viewport text-[11.5px] text-subtle">
        No document to draw.
      </div>
    );
  }

  const levels = doc.subject.levels;
  const level = levels.find((l) => l.id === planLevelId) ?? levels[0];

  const fit = (): void => setPlanView(null);

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-viewport">
      <div className="flex h-[34px] shrink-0 items-center gap-2 border-b border-line bg-chrome px-2.5">
        {levels.length > 1 ? (
          <Select
            label="Level"
            items={levels.map((l) => ({ value: l.id, label: l.name }))}
            value={level?.id ?? ""}
            onValueChange={setPlanLevelId}
            className="bg-panel px-2 py-[3px] text-[11.5px] text-ink"
          />
        ) : (
          <span className="px-1 text-[11.5px] text-muted">{level?.name ?? "No levels"}</span>
        )}
        {!sheet && (
          <button
            type="button"
            onClick={fit}
            title={
              level === undefined || level.walls.length === 0
                ? "Show 20 × 20 m around the origin"
                : "Zoom to this level's walls"
            }
            className={barButton(false)}
          >
            Fit
          </button>
        )}
        {!sheet && level !== undefined && <ToolBar doc={doc} />}
        <div className="flex-1" />
        <button
          type="button"
          aria-pressed={sheet}
          onClick={() => setPlanSheet(!getState().planSheet)}
          title="The 1:100 drawing of this level, for reading and printing"
          className={barButton(sheet)}
        >
          Sheet
        </button>
      </div>

      {!sheet && level !== undefined && tool === "wall" && <WallOptionsBar doc={doc} levelHeight={level.height} />}
      {!sheet && level !== undefined && (tool === "door" || tool === "window") && <OpeningOptionsBar kind={tool} />}
      {!sheet && level !== undefined && tool === "room" && <RoomOptionsBar />}
      {!sheet && level !== undefined && tool === "floor" && <FloorOptionsBar doc={doc} level={level} />}

      {sheet ? <PlanSheet doc={doc} levelId={level?.id} /> : <PlanSurface doc={doc} level={level} />}

      <KeysButton className="right-2.5 bottom-[30px]" />

      {!sheet && <PointerReadout />}
    </div>
  );
}

function PointerReadout() {
  const pointer = useStore((s) => s.planPointer);
  return (
    <div
      data-testid="plan-pointer"
      aria-live="off"
      className="flex h-[22px] shrink-0 items-center gap-3 border-t border-line bg-chrome px-3.5 font-mono text-[10px] text-subtle tabular-nums"
    >
      {pointer === null ? (
        <span>Pointer off the plan</span>
      ) : (
        <span>
          x {formatMetres(pointer[0])} m · z {formatMetres(pointer[1])} m
        </span>
      )}
      <span className="ml-auto">Wheel zooms · middle drag or Space + drag pans</span>
    </div>
  );
}
