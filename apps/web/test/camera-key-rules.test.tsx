import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Checkbox } from "../src/components/ui/Checkbox.jsx";
import { RadioGroup } from "../src/components/ui/RadioGroup.jsx";
import { Select } from "../src/components/ui/Select.jsx";
import { Slider } from "../src/components/ui/Slider.jsx";
import { ToggleToolbar } from "../src/components/ui/ToggleToolbar.jsx";
import {
  bindCameraKeys,
  blurFocusedControl,
  type CameraKeys,
  takesLetters,
  takesSpace,
} from "../src/ui/cameraKeyRules.js";

const noop = () => undefined;

function Chrome() {
  return (
    <div>
      <button type="button">Save</button>
      <input type="text" aria-label="Scene title" />
      <input type="number" aria-label="Height" />
      <Checkbox label="Colliders" checked={false} onCheckedChange={noop} />
      <Slider label="Solar time" min={0} max={1439} step={1} value={600} onValueChange={noop} />
      <Select
        label="View"
        items={[
          { value: "current", label: "Current" },
          { value: "blueprint", label: "Blueprint" },
        ]}
        value="current"
        onValueChange={noop}
      />
      <RadioGroup
        label="Theme"
        options={[
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
        ]}
        value="light"
        onValueChange={noop}
      />
      <ToggleToolbar
        label="Plan tools"
        items={[
          { value: "select", label: "Select" },
          { value: "wall", label: "Wall" },
        ]}
        value="select"
        onValueChange={noop}
      />
      <p>Status line</p>
    </div>
  );
}

const unloadPrevented = (): boolean => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

const press = (target: Element | Window, code: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};
const lift = (target: Element | Window, code: string, init: KeyboardEventInit = {}): void => {
  target.dispatchEvent(new KeyboardEvent("keyup", { code, bubbles: true, cancelable: true, ...init }));
};

describe("takesSpace", () => {
  it("is true on every control the app's chrome renders, as each one renders it", () => {
    render(<Chrome />);
    const controls = [
      screen.getByRole("button", { name: "Save" }),
      screen.getByRole("checkbox", { name: "Colliders" }),
      screen.getByRole("slider", { name: "Solar time" }),
      screen.getByRole("combobox", { name: "View" }),
      screen.getByRole("radio", { name: "Light" }),
      screen.getByRole("button", { name: "Wall" }),
    ];
    for (const control of controls) expect(takesSpace(control), control.outerHTML).toBe(true);
  });

  it("is false on plain text, the page and the canvas", () => {
    render(<Chrome />);
    expect(takesSpace(screen.getByText("Status line"))).toBe(false);
    expect(takesSpace(document.body)).toBe(false);
    expect(takesSpace(document.createElement("canvas"))).toBe(false);
    expect(takesSpace(window)).toBe(false);
  });
});

describe("takesLetters", () => {
  it("is true on a select's trigger, which picks an item by its first letter", () => {
    render(<Chrome />);
    expect(takesLetters(screen.getByRole("combobox", { name: "View" }))).toBe(true);
    expect(takesLetters(document.createElement("select"))).toBe(true);
  });

  it("is false on buttons, checkboxes, sliders, radios, the page and the canvas", () => {
    render(<Chrome />);
    for (const control of [
      screen.getByRole("button", { name: "Save" }),
      screen.getByRole("checkbox", { name: "Colliders" }),
      screen.getByRole("slider", { name: "Solar time" }),
      screen.getByRole("radio", { name: "Light" }),
      document.body,
      document.createElement("canvas"),
    ]) {
      expect(takesLetters(control), control.outerHTML).toBe(false);
    }
  });
});

describe("blurFocusedControl", () => {
  it("takes focus off a focused button, so the next Space flies", () => {
    render(<Chrome />);
    const save = screen.getByRole("button", { name: "Save" });
    save.focus();
    expect(document.activeElement).toBe(save);
    blurFocusedControl();
    expect(document.activeElement).toBe(document.body);
    expect(takesSpace(document.activeElement)).toBe(false);
  });
});

describe("bindCameraKeys", () => {
  let held: Set<string>;
  let planOpen: boolean;
  let walkToggles: number;
  let keys: CameraKeys;
  const sink = {
    setFlyKey: (code: string, down: boolean) => {
      if (down) held.add(code);
      else held.delete(code);
    },
    clearFlyKeys: () => held.clear(),
  };

  const toggleWalk = () => {
    walkToggles += 1;
  };

  beforeEach(() => {
    held = new Set();
    planOpen = false;
    walkToggles = 0;
    keys = bindCameraKeys(sink, () => planOpen, toggleWalk);
  });
  afterEach(() => {
    keys.unbind();
    vi.restoreAllMocks();
  });

  it("holds each fly key from keydown to keyup", () => {
    for (const code of ["KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyQ", "Space", "ShiftLeft"]) {
      press(document.body, code);
      expect(held.has(code), code).toBe(true);
      lift(document.body, code);
      expect(held.has(code), code).toBe(false);
    }
  });

  it("prevents Space's page scroll when it flies, repeats included", () => {
    expect(press(document.body, "Space").defaultPrevented).toBe(true);
    expect(press(document.body, "Space", { repeat: true }).defaultPrevented).toBe(true);
    expect(press(document.body, "KeyW").defaultPrevented).toBe(false);
  });

  it("leaves Space alone on a focused button, checkbox, slider, select, radio and toolbar button", () => {
    render(<Chrome />);
    const controls = [
      screen.getByRole("button", { name: "Save" }),
      screen.getByRole("checkbox", { name: "Colliders" }),
      screen.getByRole("slider", { name: "Solar time" }),
      screen.getByRole("combobox", { name: "View" }),
      screen.getByRole("radio", { name: "Light" }),
      screen.getByRole("button", { name: "Wall" }),
    ];
    for (const control of controls) {
      const event = press(control, "Space");
      expect(held.has("Space"), control.outerHTML).toBe(false);
      expect(event.defaultPrevented).toBe(false);
    }
    press(screen.getByRole("button", { name: "Save" }), "KeyW");
    expect(held.has("KeyW")).toBe(true);
  });

  it("ignores every key in a text field", () => {
    render(<Chrome />);
    for (const name of ["Scene title", "Height"]) {
      const field = screen.getByRole(name === "Height" ? "spinbutton" : "textbox", { name });
      press(field, "KeyW");
      press(field, "Space");
      press(field, "ControlLeft", { ctrlKey: true });
    }
    expect(held.size).toBe(0);
    expect(unloadPrevented()).toBe(false);
  });

  it("leaves the letter keys to a focused select, which picks an item by its first letter", async () => {
    const picked = vi.fn();
    render(
      <Select
        label="Scene"
        items={[
          { value: "greenhollow", label: "Greenhollow" },
          { value: "elmsgate", label: "Elmsgate" },
        ]}
        value="greenhollow"
        onValueChange={picked}
      />,
    );
    const trigger = screen.getByRole("combobox", { name: "Scene" });
    for (const code of ["KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyQ"]) press(trigger, code);
    expect(held.size).toBe(0);

    trigger.focus();
    await userEvent.keyboard("e");
    expect(picked).toHaveBeenCalledWith("elmsgate");
    expect(held.size).toBe(0);
  });

  it("still flies Shift and Ctrl from a focused select", () => {
    render(<Chrome />);
    const trigger = screen.getByRole("combobox", { name: "View" });
    press(trigger, "ShiftLeft");
    press(trigger, "ControlLeft", { ctrlKey: true });
    expect([...held].sort()).toEqual(["ControlLeft", "ShiftLeft"]);
  });

  it("ignores every key while the plan is open, and release drops what was held", () => {
    press(document.body, "KeyW");
    planOpen = true;
    keys.release();
    expect(held.size).toBe(0);
    press(document.body, "KeyS");
    press(document.body, "Space");
    press(document.body, "ControlLeft", { ctrlKey: true });
    expect(held.size).toBe(0);
  });

  it("ignores another key with Ctrl held, and Ctrl keeps descending", () => {
    press(document.body, "ControlLeft", { ctrlKey: true });
    press(document.body, "KeyZ", { ctrlKey: true });
    press(document.body, "KeyW", { ctrlKey: true });
    expect([...held]).toEqual(["ControlLeft"]);
  });

  describe("G", () => {
    it("switches between flying and walking, once a press", () => {
      press(document.body, "KeyG");
      expect(walkToggles).toBe(1);
      press(document.body, "KeyG", { repeat: true });
      expect(walkToggles).toBe(1);
      press(document.body, "KeyG");
      expect(walkToggles).toBe(2);
      expect(held.has("KeyG")).toBe(false);
    });

    it("works with Shift held, so a run can turn into a flight", () => {
      press(document.body, "ShiftLeft");
      press(document.body, "KeyG", { shiftKey: true });
      expect(walkToggles).toBe(1);
    });

    it("is ignored with Ctrl, Alt or Meta held", () => {
      press(document.body, "KeyG", { ctrlKey: true });
      press(document.body, "KeyG", { altKey: true });
      press(document.body, "KeyG", { metaKey: true });
      expect(walkToggles).toBe(0);
    });

    it("is ignored in a text field and while the plan is open", () => {
      render(<Chrome />);
      press(screen.getByRole("textbox", { name: "Scene title" }), "KeyG");
      planOpen = true;
      press(document.body, "KeyG");
      expect(walkToggles).toBe(0);
    });

    it("is left to a focused select, which takes it as the first letter of an item", async () => {
      const picked = vi.fn();
      render(
        <Select
          label="Shot to render"
          items={[
            { value: "", label: "Viewport" },
            { value: "garden", label: "Garden three-quarter" },
          ]}
          value=""
          onValueChange={picked}
        />,
      );
      screen.getByRole("combobox", { name: "Shot to render" }).focus();
      await userEvent.keyboard("g");
      expect(picked).toHaveBeenCalledWith("garden");
      expect(walkToggles).toBe(0);
    });

    it("works on a focused button, which has no use for it", () => {
      render(<Chrome />);
      press(screen.getByRole("button", { name: "Save" }), "KeyG");
      expect(walkToggles).toBe(1);
    });
  });

  describe("the beforeunload guard", () => {
    it("is added on Ctrl's keydown and removed on its keyup", () => {
      const add = vi.spyOn(window, "addEventListener");
      const remove = vi.spyOn(window, "removeEventListener");
      expect(unloadPrevented()).toBe(false);

      press(document.body, "ControlLeft", { ctrlKey: true });
      expect(add).toHaveBeenCalledWith("beforeunload", expect.any(Function));
      expect(held.has("ControlLeft")).toBe(true);
      expect(unloadPrevented()).toBe(true);

      lift(document.body, "ControlLeft");
      expect(remove).toHaveBeenCalledWith(
        "beforeunload",
        add.mock.calls.find(([type]) => type === "beforeunload")?.[1],
      );
      expect(held.has("ControlLeft")).toBe(false);
      expect(unloadPrevented()).toBe(false);
    });

    it("stays while the other Ctrl is still down", () => {
      press(document.body, "ControlLeft", { ctrlKey: true });
      press(document.body, "ControlRight", { ctrlKey: true });
      lift(document.body, "ControlLeft", { ctrlKey: true });
      expect(unloadPrevented()).toBe(true);
      lift(document.body, "ControlRight");
      expect(unloadPrevented()).toBe(false);
    });

    it("is removed on a blur", () => {
      press(document.body, "ControlRight", { ctrlKey: true });
      expect(unloadPrevented()).toBe(true);
      window.dispatchEvent(new Event("blur"));
      expect(unloadPrevented()).toBe(false);
      expect(held.size).toBe(0);
    });

    it("is removed when the tab hides", () => {
      press(document.body, "ControlLeft", { ctrlKey: true });
      expect(unloadPrevented()).toBe(true);
      document.dispatchEvent(new Event("visibilitychange"));
      expect(unloadPrevented()).toBe(false);
      expect(held.size).toBe(0);
    });

    it("is removed when the plan opens", () => {
      press(document.body, "ControlLeft", { ctrlKey: true });
      keys.release();
      expect(unloadPrevented()).toBe(false);
    });

    it("is removed, and the descent stopped, when a key arrives without Ctrl after a keyup went missing", () => {
      press(document.body, "ControlLeft", { ctrlKey: true });
      press(document.body, "KeyW");
      expect(unloadPrevented()).toBe(false);
      expect([...held]).toEqual(["KeyW"]);
    });

    it("is never added for a Ctrl the keys ignore", () => {
      planOpen = true;
      press(document.body, "ControlLeft", { ctrlKey: true });
      expect(unloadPrevented()).toBe(false);
    });

    it("is removed on unbind", () => {
      press(document.body, "ControlLeft", { ctrlKey: true });
      keys.unbind();
      expect(unloadPrevented()).toBe(false);
      keys = bindCameraKeys(sink, () => planOpen, toggleWalk);
    });
  });
});
