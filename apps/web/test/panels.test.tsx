import { SceneDocument } from "@solstice/schema";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { DEFAULT_SCENE_ID, sceneById } from "../src/scenes.js";
import { getState, loadDocument, select, setLoadError } from "../src/state/store.js";
import { Inspector } from "../src/ui/Inspector.jsx";
import { SceneTree } from "../src/ui/SceneTree.jsx";

const load = () => loadDocument(SceneDocument.parse(sceneById(DEFAULT_SCENE_ID)!.json));

describe("the scene tree is a tree", () => {
  it("exposes tree semantics rather than a pile of buttons", () => {
    load();
    render(<SceneTree />);
    const tree = screen.getByRole("tree");
    const items = within(tree).getAllByRole("treeitem");
    expect(items.length).toBeGreaterThan(5);
    for (const item of items) expect(item.getAttribute("aria-level")).toBeTruthy();
  });

  it("offers exactly one tab stop into the tree", async () => {
    load();
    render(<SceneTree />);
    const tree = screen.getByRole("tree");
    const items = within(tree).getAllByRole("treeitem");
    const stops = [tree, ...items].filter((el) => el.getAttribute("tabindex") === "0");
    expect(stops).toHaveLength(1);
    expect(stops[0]).toBe(tree);
  });

  it("walks the tree with the arrow keys, and Home returns to the top", async () => {
    load();
    render(<SceneTree />);
    const tree = screen.getByRole("tree");
    const items = within(tree).getAllByRole("treeitem");

    tree.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(items[0]);

    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(items[1]);

    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(items[items.length - 1]);

    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(items[0]);
  });
});

describe("the inspector tells you which empty it is", () => {
  it("invites a selection when a document is loaded and nothing is chosen", () => {
    load();
    render(<Inspector />);
    expect(screen.getByText(/select something/i)).toBeTruthy();
  });

  it("says what went wrong when the scene never loaded", () => {
    setLoadError("Greenhollow failed to parse: expected number");
    render(<Inspector />);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("failed to parse");
    expect(screen.queryByText(/select something/i)).toBeNull();
  });
});

describe("the inspector shows a placement's tilt next to its turn", () => {
  const dresser = () => getState().document!.subject.placements.find((p) => p.id === "dresser")!;

  it("reads 0 for an untilted placement, takes a typed tilt, refuses one past 90 and writes 0 as no tilt", async () => {
    load();
    render(<Inspector />);
    act(() => select("dresser"));
    const fields = screen
      .getAllByRole<HTMLInputElement>("spinbutton")
      .map((field) => field.closest("label")?.textContent);
    const tilt = screen.getByRole<HTMLInputElement>("spinbutton", { name: /^Tilt/ });
    expect(fields.findIndex((label) => label?.startsWith("Tilt"))).toBe(
      fields.findIndex((label) => label?.startsWith("Rotation")) + 1,
    );
    expect(tilt.value).toBe("0");
    expect("rotationX" in dresser()).toBe(false);

    await userEvent.clear(tilt);
    await userEvent.type(tilt, "90{Enter}");
    expect(dresser().rotationX).toBe(90);

    await userEvent.clear(tilt);
    await userEvent.type(tilt, "120{Enter}");
    expect(dresser().rotationX).toBe(90);

    await userEvent.clear(tilt);
    await userEvent.type(tilt, "0{Enter}");
    expect("rotationX" in dresser()).toBe(false);
  });
});
