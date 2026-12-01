import { SceneDocument } from "@solstice/schema";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SCENE_ID, sceneById } from "../src/scenes.js";
import { getState, loadDocument, readViewMode, setRendering, setViewMode } from "../src/state/store.js";
import { Toolbar } from "../src/ui/Toolbar.jsx";

const KEY = "solstice.viewMode";
const menu = () => screen.getByRole("combobox", { name: "View" });

beforeEach(() => {
  localStorage.clear();
  setRendering(false);
  act(() => setViewMode("current"));
  localStorage.clear();
  const scene = sceneById(DEFAULT_SCENE_ID);
  if (scene === undefined) throw new Error("No default scene");
  loadDocument(SceneDocument.parse(scene.json));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("the kept view mode", () => {
  it("is Current on a first visit, and for a value it does not know", () => {
    expect(readViewMode()).toBe("current");
    localStorage.setItem(KEY, "wireframe");
    expect(readViewMode()).toBe("current");
  });

  it("is Current when storage is blocked, and picking still works", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readViewMode()).toBe("current");
    act(() => setViewMode("blueprint"));
    expect(getState().viewMode).toBe("blueprint");
  });

  it("survives a reload: a fresh store starts in the mode last picked", async () => {
    setViewMode("no-roofs");
    expect(localStorage.getItem(KEY)).toBe("no-roofs");
    vi.resetModules();
    const reloaded = await import("../src/state/store.js");
    expect(reloaded.getState().viewMode).toBe("no-roofs");
  });
});

describe("the View menu", () => {
  it("lists Current, No roofs and Blueprint, and shows Current first", async () => {
    render(<Toolbar onSave={vi.fn()} />);
    expect(menu().textContent).toContain("Current");
    await userEvent.click(menu());
    const options = await screen.findAllByRole("option");
    // The tick beside the chosen one is aria-hidden, so it is no part of an option's name.
    expect(options.map((option) => option.textContent.replace("✓", ""))).toEqual(["Current", "No roofs", "Blueprint"]);
    expect(screen.getByRole("option", { name: "Current" }).getAttribute("aria-selected")).toBe("true");
  });

  it("keeps the pick on the device and leaves the scene document alone", async () => {
    const document = getState().document;
    const revision = getState().revision;
    render(<Toolbar onSave={vi.fn()} />);
    await userEvent.click(menu());
    await userEvent.click(await screen.findByRole("option", { name: "Blueprint" }));

    expect(getState().viewMode).toBe("blueprint");
    expect(localStorage.getItem(KEY)).toBe("blueprint");
    expect(menu().textContent).toContain("Blueprint");
    // A view setting: no edit, no regeneration, nothing for Save to write or Undo to take back.
    expect(getState().document).toBe(document);
    expect(getState().revision).toBe(revision);
    expect(getState().undoStack).toEqual([]);
    expect(JSON.stringify(getState().document)).not.toContain("blueprint");
  });

  it("stays live during a render, which ignores it", async () => {
    setRendering(true);
    render(<Toolbar onSave={vi.fn()} />);
    await userEvent.click(menu());
    await userEvent.click(await screen.findByRole("option", { name: "No roofs" }));
    expect(getState().viewMode).toBe("no-roofs");
  });
});
