import { SceneDocument } from "@solstice/schema";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SCENE_ID, sceneById } from "../src/scenes.js";
import { getState, loadDocument, setRendering } from "../src/state/store.js";
import { bindCameraKeys, type CameraKeys } from "../src/ui/cameraKeyRules.js";
import { Toolbar } from "../src/ui/Toolbar.jsx";

const shotMenu = () => screen.getByRole("combobox", { name: "Shot to render" });
const view = () => screen.getByLabelText("3D view");

function Editor() {
  return (
    <div>
      <Toolbar onSave={vi.fn()} />
      <canvas aria-label="3D view" data-camera-view="" tabIndex={-1} />
    </div>
  );
}

beforeEach(() => {
  setRendering(false);
  const scene = sceneById(DEFAULT_SCENE_ID);
  if (scene === undefined) throw new Error("No default scene");
  loadDocument(SceneDocument.parse(scene.json));
});

describe("the shot menu", () => {
  it("hands focus to the view once a shot is picked", async () => {
    render(<Editor />);
    await userEvent.click(shotMenu());
    await userEvent.click(await screen.findByRole("option", { name: "Approach from the gate" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(getState().shotId).toBe("approach");
    await waitFor(() => expect(document.activeElement).toBe(view()));
  });

  it("hands focus to the view after a pick by keyboard too", async () => {
    render(<Editor />);
    shotMenu().focus();
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(getState().shotId).not.toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(view()));
  });

  it("gives focus back to itself when closed without a pick", async () => {
    render(<Editor />);
    await userEvent.click(shotMenu());
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(getState().shotId).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(shotMenu()));
  });

  describe("with the camera keys bound", () => {
    let keys: CameraKeys;
    let held: Set<string>;
    let walkToggles: number;
    afterEach(() => keys.unbind());

    it("sends W, Space and G to the view straight after a pick, not to the menu", async () => {
      held = new Set();
      walkToggles = 0;
      keys = bindCameraKeys(
        {
          setFlyKey: (code, down) => {
            if (down) held.add(code);
            else held.delete(code);
          },
          clearFlyKeys: () => held.clear(),
        },
        () => false,
        () => {
          walkToggles += 1;
        },
      );
      render(<Editor />);
      await userEvent.click(shotMenu());
      await userEvent.click(await screen.findByRole("option", { name: "Overview" }));
      await waitFor(() => expect(document.activeElement).toBe(view()));

      await userEvent.keyboard("{w>}{ >}");
      expect([...held].sort()).toEqual(["KeyW", "Space"]);
      await userEvent.keyboard("{/w}{/ }g");
      expect(walkToggles).toBe(1);
      expect(getState().shotId).toBe("overview");
    });
  });
});
