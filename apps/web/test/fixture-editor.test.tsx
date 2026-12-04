import { SceneDocument } from "@solstice/schema";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { findEntity, translateEntity } from "../src/lib/entities.js";
import { DEFAULT_SCENE_ID, sceneById } from "../src/scenes.js";
import { editDocument, getState, loadDocument, select, undo } from "../src/state/store.js";
import { Inspector } from "../src/ui/Inspector.jsx";
import { SceneTree } from "../src/ui/SceneTree.jsx";

const fresh = () => SceneDocument.parse(sceneById(DEFAULT_SCENE_ID)!.json);

const m = (value: number): string => String(Number(value.toFixed(3)));

beforeEach(() => loadDocument(fresh()));

describe("fixtures in the editor", () => {
  it("findEntity resolves a fixture id", () => {
    const doc = fresh();
    const fixture = doc.subject.fixtures![0]!;
    const found = findEntity(doc, fixture.id);
    expect(found?.kind).toBe("fixture");
    expect(found?.kind === "fixture" && found.fixture.id).toBe(fixture.id);
  });

  it("translateEntity moves a fixture across the ground and leaves its height alone", () => {
    const doc = fresh();
    const { id, position } = doc.subject.fixtures![0]!;
    const [x, y, z] = position;
    expect(translateEntity(doc, id, 0.5, -1)).toBe(true);
    const after = doc.subject.fixtures!.find((f) => f.id === id)!;
    expect(after.position[0]).toBeCloseTo(x + 0.5, 6);
    expect(after.position[1]).toBe(y);
    expect(after.position[2]).toBeCloseTo(z - 1, 6);
  });

  it("one undo puts a dragged fixture back", () => {
    const { id, position } = getState().document!.subject.fixtures![0]!;
    const before = [...position];
    act(() => {
      editDocument((draft) => void translateEntity(draft, id, 0.7, 0.3), { label: `Move ${id}` });
    });
    expect(getState().document!.subject.fixtures!.find((f) => f.id === id)!.position).not.toEqual(before);
    act(() => undo());
    expect(getState().document!.subject.fixtures!.find((f) => f.id === id)!.position).toEqual(before);
  });

  it("the scene tree lists every fixture under Fixtures, and a row selects", async () => {
    const fixtures = getState().document!.subject.fixtures!;
    render(<SceneTree />);
    const tree = screen.getByRole("tree", { name: "Scene tree" });
    expect(within(tree).getByText("Fixtures")).toBeTruthy();
    for (const fixture of fixtures)
      expect(within(tree).getByRole("treeitem", { name: new RegExp(`(^|\\s)${fixture.id}$`) })).toBeTruthy();
    await userEvent.click(within(tree).getByRole("treeitem", { name: new RegExp(`(^|\\s)${fixtures[0]!.id}$`) }));
    expect(getState().selection).toBe(fixtures[0]!.id);
  });

  it("the inspector shows a fixture's id, kind, size and material", () => {
    const fixture = getState().document!.subject.fixtures!.find((f) => f.kind === "base-units")!;
    act(() => select(fixture.id));
    render(<Inspector />);
    expect(screen.getByText(fixture.id)).toBeTruthy();
    expect(screen.getByText("base-units")).toBeTruthy();
    expect(screen.getByText(`${m(fixture.width)} × ${m(fixture.depth)} × ${m(fixture.height)} m`)).toBeTruthy();
    expect(screen.getByText(fixture.material)).toBeTruthy();
  });
});
