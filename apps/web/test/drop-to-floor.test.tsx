import { SceneDocument } from "@solstice/schema";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disposePhysics } from "../src/lib/physics.js";
import { DEFAULT_SCENE_ID, sceneById } from "../src/scenes.js";
import { getState, loadDocument, select, setAssetSizes, undo } from "../src/state/store.js";
import { Inspector } from "../src/ui/Inspector.jsx";

const ASSET = "test/panel";
/**
 * Lying on its back, 0.9 m long, so the middle of its box is 0.45 m away from its origin and it rests at 0.1 m. Adding
 * the way to that middle to this X and this Z and taking it off again changes the last digit of both.
 */
const PANEL = { id: "panel", asset: ASSET, position: [15.9, 1.5, 7.7], rotationY: 33, rotationX: 90 };

/** Its face is at Z 12.12, so a panel 0.2 m deep stands free of it from Z 12.22 on. */
const LAWN_WALL = { id: "W-lawn", start: [15, 12], end: [18, 12], thickness: 0.24, height: 4, openings: [] };

const load = (placement: object): void => {
  const raw = structuredClone(sceneById(DEFAULT_SCENE_ID)!.json) as {
    subject: { placements: object[]; levels: [{ walls: { material: string }[] }] };
  };
  raw.subject.placements = [placement];
  const [{ walls }] = raw.subject.levels;
  walls.push({ ...walls[0]!, ...LAWN_WALL });
  loadDocument(SceneDocument.parse(raw));
};

const drop = async (): Promise<void> => {
  render(<Inspector />);
  act(() => select("panel"));
  await userEvent.click(screen.getByRole("button", { name: /drop to floor/i }));
  await vi.waitFor(() => expect(getState().status).toMatch(/^panel settled on terrain/));
};

beforeEach(() => {
  setAssetSizes(new Map([[ASSET, [0.6, 0.9, 0.2]]]));
});

afterAll(() => disposePhysics());

describe("Drop to floor in the inspector", () => {
  it("changes the height of a model that did not slide and nothing else, in one step", async () => {
    load(PANEL);
    const before = structuredClone(getState().document!);

    await drop();

    const after = structuredClone(getState().document!);
    const height = after.subject.placements[0]!.position[1];
    expect(height).toBeCloseTo(0.1, 4);
    before.subject.placements[0]!.position[1] = height;
    expect(after).toEqual(before);

    act(() => undo());
    expect(getState().document!.subject.placements[0]!.position).toEqual(PANEL.position);
  });

  it("leaves a model that starts inside a wall where the wall pushed it to", async () => {
    load({ id: "panel", asset: ASSET, position: [16.5, 0.5, 12.2] });

    await drop();

    const [x, y, z] = getState().document!.subject.placements[0]!.position;
    expect(x).toBeCloseTo(16.5, 3);
    expect(y).toBeCloseTo(0, 4);
    expect(z).toBeCloseTo(12.22, 3);
  });
});
