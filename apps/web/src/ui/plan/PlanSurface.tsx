import { CUT_HEIGHT } from "@solstice/drawing";
import type { Level, SceneDocument } from "@solstice/schema";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fitExtent, levelExtent, pan, toWorld, type ViewTransform, wheelFactor, zoomAt } from "../../lib/plan-view.js";
import { getState, setPlanPointer, setPlanView, useStore } from "../../state/store.js";
import { Grid } from "./Grid.jsx";
import { LevelDrawing } from "./LevelDrawing.jsx";
import type { Tool, ToolPointer } from "./tool.js";
import { useFloorTool, useRoomTool } from "./useAreaTools.jsx";
import { useOpeningTool } from "./useOpeningTool.jsx";
import { useSelectTool } from "./useSelectTool.jsx";
import { useWallTool } from "./useWallTool.jsx";

const FALLBACK_SIZE = { width: 800, height: 600 };

const CLICK_SLOP = 4;

const NO_LEVEL: Level = {
  id: "none",
  name: "No levels",
  elevation: 0,
  height: 2.7,
  walls: [],
  slabs: [],
  rooms: [],
};

export function pointerWorld(
  svg: SVGSVGElement,
  view: ViewTransform,
  event: { clientX: number; clientY: number },
): [number, number] {
  const box = svg.getBoundingClientRect();
  return toWorld(view, [event.clientX - box.left, event.clientY - box.top]);
}

export function fitTo(level: Level | undefined, width: number, height: number): ViewTransform {
  return fitExtent(levelExtent(level?.walls ?? []), width, height);
}

export function PlanSurface({ doc, level }: { doc: SceneDocument; level: Level | undefined }) {
  const box = useRef<HTMLDivElement | null>(null);
  const svg = useRef<SVGSVGElement | null>(null);
  const [size, setSize] = useState(FALLBACK_SIZE);
  const [grabbing, setGrabbing] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const view = useStore((s) => s.planView);
  const selection = useStore((s) => s.selection);
  const planTool = useStore((s) => s.planTool);

  const hover = useRef(false);
  const space = useRef(false);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    travelled: number;
    panning: boolean;
    tool: boolean;
  } | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (el === null) return;
    const measure = (): void => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) setSize({ width: rect.width, height: rect.height });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (view === null) setPlanView(fitTo(level, size.width, size.height));
  }, [view, level, size.width, size.height]);

  useEffect(() => {
    const el = svg.current;
    if (el === null) return;
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      const current = getState().planView;
      if (current === null) return;
      const rect = el.getBoundingClientRect();
      const at: [number, number] = [event.clientX - rect.left, event.clientY - rect.top];
      // Lines-mode wheels (Firefox) report notches, not pixels.
      const delta = event.deltaMode === 1 ? event.deltaY * 33 : event.deltaY;
      setPlanView(zoomAt(current, at, wheelFactor(delta)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const typing = (target: EventTarget | null): boolean =>
      target instanceof HTMLElement &&
      (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    const down = (event: KeyboardEvent): void => {
      if (event.key !== " " || !hover.current || typing(event.target)) return;
      event.preventDefault();
      if (!space.current) {
        space.current = true;
        setSpaceHeld(true);
      }
    };
    const up = (event: KeyboardEvent): void => {
      if (event.key !== " ") return;
      if (space.current) event.preventDefault();
      space.current = false;
      setSpaceHeld(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  useEffect(() => () => setPlanPointer(null), []);

  const shown = view ?? fitTo(level, size.width, size.height);

  const context = { doc, level: level ?? NO_LEVEL, view: shown };
  const on = (t: typeof planTool): boolean => planTool === t && level !== undefined;
  const tools: Record<typeof planTool, Tool> = {
    select: useSelectTool({ ...context, active: on("select") }),
    wall: useWallTool({ ...context, active: on("wall") }),
    door: useOpeningTool("door", { ...context, active: on("door") }),
    window: useOpeningTool("window", { ...context, active: on("window") }),
    room: useRoomTool({ ...context, active: on("room") }),
    floor: useFloorTool({ ...context, active: on("floor") }),
  };
  const tool = level === undefined ? null : tools[planTool];

  const pointerOf = (event: React.PointerEvent | React.MouseEvent): ToolPointer => {
    const current = getState().planView ?? shown;
    const rect = (svg.current ?? event.currentTarget).getBoundingClientRect();
    const screen: [number, number] = [event.clientX - rect.left, event.clientY - rect.top];
    return {
      world: toWorld(current, screen),
      screen,
      shift: event.shiftKey,
      target: event.target as Element,
    };
  };

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>): void => {
    const panning = event.button === 1 || (event.button === 0 && space.current);
    if (event.button !== 0 && !panning) return;
    const took = !panning && (tool?.down?.(pointerOf(event)) ?? false);
    if (panning || took) {
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    if (panning) setGrabbing(true);
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      travelled: 0,
      panning,
      tool: took,
    };
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>): void => {
    const current = getState().planView ?? shown;
    setPlanPointer(pointerWorld(event.currentTarget, current, event));
    const d = drag.current;
    if (d !== null && d.id === event.pointerId) {
      const dx = event.clientX - d.x;
      const dy = event.clientY - d.y;
      d.travelled += Math.hypot(dx, dy);
      d.x = event.clientX;
      d.y = event.clientY;
      if (d.panning) {
        setPlanView(pan(current, dx, dy));
        return;
      }
    }
    tool?.move?.(pointerOf(event));
  };

  const onPointerUp = (event: React.PointerEvent<SVGSVGElement>): void => {
    const d = drag.current;
    drag.current = null;
    if (d === null || d.id !== event.pointerId) return;
    if (d.panning) {
      setGrabbing(false);
      return;
    }
    if (d.tool) {
      tool?.up?.(pointerOf(event));
      return;
    }
    if (d.travelled > CLICK_SLOP) return;
    tool?.click?.(pointerOf(event));
  };

  const cursor = grabbing ? "grabbing" : spaceHeld ? "grab" : (tool?.cursor ?? "default");

  return (
    <div ref={box} className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-white">
      <svg
        ref={svg}
        role="img"
        aria-label={level === undefined ? "Plan view" : `Plan view of ${level.name}`}
        data-testid="plan-surface"
        data-tool={planTool}
        width={size.width}
        height={size.height}
        style={{ cursor }}
        className="absolute inset-0 block size-full touch-none select-none"
        onPointerEnter={() => {
          hover.current = true;
        }}
        onPointerLeave={() => {
          hover.current = false;
          setPlanPointer(null);
          tool?.leave?.();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          drag.current = null;
          setGrabbing(false);
        }}
        onDoubleClick={(event) => tool?.doubleClick?.(pointerOf(event))}
        onMouseDown={(event) => {
          if (event.button === 1) event.preventDefault();
        }}
        onAuxClick={(event) => event.preventDefault()}
        onContextMenu={(event) => {
          event.preventDefault();
          tool?.contextMenu?.(pointerOf(event));
        }}
      >
        <rect width={size.width} height={size.height} fill="#ffffff" />
        <Grid view={shown} width={size.width} height={size.height} />
        {level !== undefined && (
          <LevelDrawing level={tool?.preview ?? level} view={shown} selection={selection} cut={CUT_HEIGHT} />
        )}
        {tool?.overlay}
      </svg>
      {tool?.html}
    </div>
  );
}
