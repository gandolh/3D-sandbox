import { SceneDocument } from "@solstice/schema";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SCENE_ID, sceneById } from "../src/scenes.js";
import {
  getState,
  loadDocument,
  readViewMode,
  setRendering,
  setScenes,
  setShowColliders,
  setShowContext,
  setViewMode,
} from "../src/state/store.js";
import { bindCameraKeys } from "../src/ui/cameraKeyRules.js";
import { Toolbar } from "../src/ui/Toolbar.jsx";

const KEY = "solstice.viewMode";
const menu = () => screen.getByRole("button", { name: /^View/ });
const choice = (name: string) => screen.findByRole("menuitemradio", { name });
const box = (name: string) => screen.findByRole("menuitemcheckbox", { name });
const isTicked = (item: HTMLElement): boolean => item.getAttribute("aria-checked") === "true";
const gone = () => waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

beforeEach(() => {
  localStorage.clear();
  setRendering(false);
  act(() => setViewMode("current"));
  setShowContext(true);
  setShowColliders(false);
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
    const choices = await screen.findAllByRole("menuitemradio");
    expect(choices.map((item) => item.textContent.replace("✓", ""))).toEqual(["Current", "No roofs", "Blueprint"]);
    expect(choices.map(isTicked)).toEqual([true, false, false]);
  });

  it("says on its button that a render follows Context alone, and the scene file nothing in the menu", () => {
    render(<Toolbar onSave={vi.fn()} />);
    expect(menu().title).toBe(
      "How the viewport draws the scene. Renders follow only Context, the scene file none of it.",
    );
  });

  it("keeps the pick on the device and leaves the scene document alone", async () => {
    const document = getState().document;
    const revision = getState().revision;
    render(<Toolbar onSave={vi.fn()} />);
    await userEvent.click(menu());
    await userEvent.click(await choice("Blueprint"));
    await gone();

    expect(getState().viewMode).toBe("blueprint");
    expect(localStorage.getItem(KEY)).toBe("blueprint");
    expect(menu().textContent).toContain("Blueprint");
    expect(getState().document).toBe(document);
    expect(getState().revision).toBe(revision);
    expect(getState().undoStack).toEqual([]);
    expect(JSON.stringify(getState().document)).not.toContain("blueprint");
  });

  it("stays live during a render, which ignores it", async () => {
    setRendering(true);
    render(<Toolbar onSave={vi.fn()} />);
    await userEvent.click(menu());
    await userEvent.click(await choice("No roofs"));
    expect(getState().viewMode).toBe("no-roofs");
  });

  it("holds Context and Colliders below the choice, and stays open while they are pressed", async () => {
    render(<Toolbar onSave={vi.fn()} />);
    expect(screen.queryByText("Context")).toBeNull();
    await userEvent.click(menu());
    const boxes = await screen.findAllByRole("menuitemcheckbox");
    expect(boxes.map((item) => item.textContent.replace("✓", ""))).toEqual(["Context", "Colliders"]);
    expect(boxes.map(isTicked)).toEqual([true, false]);

    await userEvent.click(await box("Context"));
    await userEvent.click(await box("Colliders"));
    expect([getState().showContext, getState().showColliders]).toEqual([false, true]);
    expect(screen.getAllByRole("menuitemcheckbox").map(isTicked)).toEqual([false, true]);
    expect(getState().viewMode).toBe("current");
    expect(menu().textContent).toContain("Current");
  });

  it("turns Context off during a render and says why, and leaves Colliders on", async () => {
    setRendering(true);
    render(<Toolbar onSave={vi.fn()} />);
    await userEvent.click(menu());
    const context = await box("Context");
    expect(context.getAttribute("aria-disabled")).toBe("true");
    expect(context.title).toBe("A render is running");
    await userEvent.click(context);
    await userEvent.click(await box("Colliders"));
    expect([getState().showContext, getState().showColliders]).toEqual([true, true]);
  });
});

describe("the View menu from the keyboard", () => {
  const open = async (): Promise<void> => {
    act(() => menu().focus());
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("menu");
  };

  it("opens on Enter, moves with the arrows, picks, and gives focus back", async () => {
    render(<Toolbar onSave={vi.fn()} />);
    await open();
    await waitFor(async () => expect(document.activeElement).toBe(await choice("Current")));
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(document.activeElement).toBe(await choice("Blueprint"));
    await userEvent.keyboard("{Enter}");
    await gone();
    expect(getState().viewMode).toBe("blueprint");
    expect(document.activeElement).toBe(menu());
  });

  it("presses a box with Space, and stays open", async () => {
    render(<Toolbar onSave={vi.fn()} />);
    await open();
    await userEvent.keyboard("{End} ");
    expect(getState().showColliders).toBe(true);
    expect(document.activeElement).toBe(await box("Colliders"));
  });

  it("closes on Escape with nothing changed, and nothing behind it hears the key", async () => {
    const behind = vi.fn();
    window.addEventListener("keydown", behind);
    render(<Toolbar onSave={vi.fn()} />);
    await open();
    await userEvent.keyboard("{ArrowDown}");
    behind.mockClear();
    await userEvent.keyboard("{Escape}");
    window.removeEventListener("keydown", behind);
    await gone();
    expect(behind).not.toHaveBeenCalled();
    expect(getState().viewMode).toBe("current");
    expect(document.activeElement).toBe(menu());
  });

  it("keeps G and the camera keys to itself while it is open, wherever its focus is", async () => {
    const flown: string[] = [];
    const toggleWalk = vi.fn();
    const sink = {
      setFlyKey: (code: string, down: boolean) => down && flown.push(code),
      clearFlyKeys: () => undefined,
    };
    const keys = bindCameraKeys(sink, () => false, toggleWalk);
    const pressAll = (target: Element): void => {
      for (const code of [
        "KeyG",
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "KeyQ",
        "KeyE",
        "Space",
        "ShiftLeft",
        "ControlLeft",
      ]) {
        const ctrlKey = code === "ControlLeft";
        target.dispatchEvent(new KeyboardEvent("keydown", { code, ctrlKey, bubbles: true, cancelable: true }));
      }
    };
    render(<Toolbar onSave={vi.fn()} />);
    await open();
    pressAll(screen.getByRole("menu"));
    pressAll(await choice("Current"));
    pressAll(await box("Colliders"));
    expect(flown).toEqual([]);
    expect(toggleWalk).not.toHaveBeenCalled();

    await userEvent.keyboard("{Escape}");
    await gone();
    pressAll(document.body);
    keys.unbind();
    expect(flown).toEqual(["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "Space", "ShiftLeft", "ControlLeft"]);
    expect(toggleWalk).toHaveBeenCalledOnce();
  });
});

describe("the scene picker's title", () => {
  it("gives the whole file name, which the picker may cut", () => {
    const id = "the-long-house-behind-the-orchard-on-the-hill-above-the-old-mill";
    const scene = sceneById(DEFAULT_SCENE_ID);
    if (scene === undefined) throw new Error("No default scene");
    loadDocument(SceneDocument.parse({ ...(scene.json as object), id }), id);
    const title = (): string => screen.getByRole("combobox", { name: "Scene" }).title;
    const drawn = { id, title: "The long house", hasBuilder: false, source: "api" as const };
    setScenes([...getState().scenes, drawn], "up");
    render(<Toolbar onSave={vi.fn()} />);
    expect(title()).toBe(`${id}.scene.json. Which scene is open, from the files the API serves`);
    act(() => setRendering(true));
    expect(title()).toBe(`${id}.scene.json. A render is running`);
  });
});
