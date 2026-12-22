import { SceneDocument } from "@solstice/schema";
import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SCENE_ID, sceneById } from "../src/scenes.js";
import { editDocument, getState, loadDocument, undo } from "../src/state/store.js";
import { Viewport } from "../src/ui/Viewport.jsx";

// happy-dom has no WebGL. This engine keeps the one thing a drag turns on: where each mesh stands. A drag moves a
// mesh, and only drawing the document again puts it back.
const engine = vi.hoisted(() => ({
  moved: new Set<string>(),
  drag: (_id: string, _dx: number, _dz: number): void => undefined,
}));

vi.mock("../src/engine/SandboxEngine.js", () => ({
  SandboxEngine: class {
    constructor(_canvas: unknown, events: { onTranslate: (id: string, dx: number, dz: number) => void }) {
      engine.drag = (id, dx, dz) => {
        engine.moved.add(id);
        events.onTranslate(id, dx, dz);
      };
    }
    setDocument(): void {
      engine.moved.clear();
    }
    setSolarMinutes(): void {}
    select(): void {}
    setViewMode(): void {}
    setColliderOverlay(): void {}
    setAssets(): void {}
    clearFlyKeys(): void {}
    dispose(): void {}
  },
}));
vi.mock("../src/engine/AssetLoader.js", () => ({
  assetsNamedBy: () => [],
  AssetLoader: class {
    load = () => new Promise(() => undefined);
  },
}));

const thicken = (): void =>
  act(() => {
    editDocument(
      (draft) => {
        draft.subject.levels[0]!.walls[0]!.thickness += 0.01;
      },
      { label: "Thicken" },
    );
  });

beforeEach(() => {
  engine.moved.clear();
  loadDocument(SceneDocument.parse(sceneById(DEFAULT_SCENE_ID)!.json));
});

describe("a drag in the 3D view", () => {
  it("of something that cannot be dragged leaves the history alone and puts it back", () => {
    render(<Viewport />);
    thicken();
    thicken();
    act(() => undo());
    const before = getState();
    const slab = before.document!.subject.levels[0]!.slabs[0]!.id;

    act(() => engine.drag(slab, 1, 1));

    expect(getState().document).toBe(before.document);
    expect(getState().undoStack).toBe(before.undoStack);
    expect(getState().redoStack).toBe(before.redoStack);
    expect(getState().redoStack).toHaveLength(1);
    expect(engine.moved.size).toBe(0);
    expect(getState().alert).toBe(`${slab} cannot be moved by dragging`);
  });

  it("of a wall is one step", () => {
    render(<Viewport />);
    const wall = getState().document!.subject.levels[0]!.walls[0]!.id;
    act(() => engine.drag(wall, 1, 0));
    expect(getState().undoStack.map((step) => step.label)).toEqual([`Move ${wall}`]);
    expect(engine.moved.size).toBe(0);
  });
});
