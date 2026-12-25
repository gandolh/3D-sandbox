import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AssetNeeds } from "../../../assets/index-json.js";
import { App } from "../src/App.jsx";
import { getState, isUnsaved, setAssetSizes, setShowPlan, setWebgl } from "../src/state/store.js";
import { Viewport } from "../src/ui/Viewport.jsx";

// Nothing stands in for the engine or for three.js: happy-dom gives a canvas no context, so the real renderer fails
// here as it does in a browser without WebGL.
const loader = vi.hoisted(() => ({ asked: [] as AssetNeeds[] }));

vi.mock("../src/engine/AssetLoader.js", async (original) => ({
  assetsNamedBy: (await original<typeof import("../src/engine/AssetLoader.js")>()).assetsNamedBy,
  AssetLoader: class {
    load = (needs: AssetNeeds) => {
      loader.asked.push(needs);
      return Promise.resolve({ count: 1, sizes: new Map([["polyhaven/scandinavian_masonry_heater", [1, 2, 0.5]]]) });
    };
  },
}));

const TITLE = "This browser has no WebGL, so there is no 3D view";

const openEditor = async (): Promise<void> => {
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  await screen.findByRole("treeitem", { name: /W-01/ });
};
const openDocument = () => {
  const { document } = getState();
  if (document === null) throw new Error("No document is open");
  return document;
};
const wall = () => openDocument().subject.levels[0]?.walls[0];
const isOff = (control: HTMLElement): boolean => control.matches(":disabled, [aria-disabled='true']");

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  loader.asked.length = 0;
  setWebgl(true);
  setShowPlan(false);
  setAssetSizes(new Map());
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("the editor in a browser without WebGL", () => {
  it("says so where the 3D view would be", async () => {
    await openEditor();
    expect(screen.getByRole("alert").textContent).toBe(
      "This browser cannot draw the 3D view, but the plan, the scene tree and the inspector still work.",
    );
    expect(screen.queryByLabelText("3D view")).toBeNull();
    expect(screen.getByRole("button", { name: "Keys" })).toBeTruthy();
  });

  it("still picks a wall, changes it, takes that back and saves", async () => {
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    await openEditor();
    await userEvent.click(screen.getByRole("treeitem", { name: /W-01/ }));
    const thickness = screen.getByRole<HTMLInputElement>("spinbutton", { name: /^Thickness/ });
    expect(thickness.value).toBe("300");

    await userEvent.clear(thickness);
    await userEvent.type(thickness, "350{Enter}");
    expect(wall()?.id).toBe("W-01");
    expect(wall()?.thickness).toBe(0.35);
    expect(isUnsaved(getState())).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(wall()?.thickness).toBe(0.3);

    await userEvent.click(screen.getByRole("button", { name: "Redo" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(isUnsaved(getState())).toBe(false));
    expect(wall()?.thickness).toBe(0.35);
    expect(download).toHaveBeenCalledOnce();
  });

  it("still opens the plan", async () => {
    await openEditor();
    await userEvent.click(screen.getByRole("button", { name: "Plan" }));
    expect(screen.getByTestId("plan-surface")).toBeTruthy();
  });

  it("turns off what only the 3D view answers, and says why", async () => {
    await openEditor();
    const off = [
      screen.getByRole("button", { name: /^View/ }),
      screen.getByRole("combobox", { name: "Shot to render" }),
      screen.getByRole("button", { name: "Render" }),
      screen.getByRole("button", { name: /^Render all/ }),
    ];
    expect(off.map(isOff)).toEqual([true, true, true, true]);
    expect(off.map((control) => control.closest("[title]")?.getAttribute("title"))).toEqual(off.map(() => TITLE));

    const on = ["Save", "Plan", "Play"].map((name) => screen.getByRole("button", { name }));
    expect(on.map(isOff)).toEqual([false, false, false]);
  });

  it("opens no View menu, so Context and Colliders cannot be pressed either", async () => {
    await openEditor();
    const { showContext, showColliders } = getState();
    const view = screen.getByRole("button", { name: /^View/ });
    await userEvent.click(view);
    expect(view.getAttribute("aria-expanded")).not.toBe("true");
    act(() => view.focus());
    await userEvent.keyboard("{ArrowDown}");
    expect(view.getAttribute("aria-expanded")).not.toBe("true");
    expect(screen.queryByRole("menuitemcheckbox")).toBeNull();
    expect(getState()).toMatchObject({ showContext, showColliders });
  });

  it("still moves the sun along its study", async () => {
    await openEditor();
    expect(openDocument().solar.time).toBe("17:20");
    act(() => {
      window.dispatchEvent(new CustomEvent("solstice:transport", { detail: { action: "seek", at: 6 } }));
    });
    // The study's middle keyframe, at 6 s, is 780 minutes.
    expect(openDocument().solar.time).toBe("13:00");
    expect(getState().playhead).toBe(6);
  });

  it("still learns the models' sizes, and downloads nothing that is only drawn", async () => {
    await openEditor();
    await userEvent.click(screen.getByRole("treeitem", { name: /stove-hearth/ }));
    expect(await screen.findByText("1.00 × 2.00 × 0.50 m")).toBeTruthy();
    expect(loader.asked.length).toBeGreaterThan(0);
    for (const needs of loader.asked) {
      expect(needs.models).toContain("polyhaven/scandinavian_masonry_heater");
      expect(needs.impostors).toEqual([]);
      expect(needs.materials).toEqual([]);
    }
  });
});

describe("a 3D view that fails for another reason", () => {
  it("still throws, and is not taken for a browser without WebGL", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as never);
    expect(() => render(<Viewport />)).toThrow(/is not a function/);
    expect(getState().webgl).toBe(true);
  });
});
