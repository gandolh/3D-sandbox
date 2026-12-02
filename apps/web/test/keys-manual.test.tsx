import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { getState, setDialog } from "../src/state/store.js";
import { KEY_AREAS } from "../src/ui/keys.js";
import { SceneDialogs } from "../src/ui/SceneDialogs.jsx";
import { KeysButton } from "../src/ui/KeysManual.jsx";

function Screen() {
  return (
    <div>
      <input aria-label="Title" />
      <div className="relative">
        <KeysButton className="right-0 bottom-0" />
      </div>
      <SceneDialogs />
    </div>
  );
}

afterEach(() => {
  act(() => setDialog(null));
});

describe("the keys manual", () => {
  it("opens with ? and closes with Escape", async () => {
    render(<Screen />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.keyDown(window, { key: "?", code: "Slash", shiftKey: true });
    expect(await screen.findByRole("dialog", { name: "Keys" })).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    await act(async () => undefined);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(getState().dialog).toBeNull();
  });

  it("ignores ? in a text field", () => {
    render(<Screen />);
    const input = screen.getByLabelText("Title");
    input.focus();
    fireEvent.keyDown(input, { key: "?" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("ignores ? while another dialog is open", () => {
    render(<Screen />);
    act(() => setDialog({ kind: "stale" }));
    fireEvent.keyDown(window, { key: "?" });
    expect(getState().dialog).toEqual({ kind: "stale" });
  });

  it("opens from the Keys button, which names its shortcut", async () => {
    render(<Screen />);
    const button = screen.getByRole("button", { name: "Keys" });
    expect(button.getAttribute("aria-keyshortcuts")).toBe("?");
    await userEvent.click(button);
    expect(await screen.findByRole("dialog", { name: "Keys" })).toBeTruthy();
  });

  it("has a table per area with the keys that matter", async () => {
    render(<Screen />);
    fireEvent.keyDown(window, { key: "?" });
    await screen.findByRole("dialog", { name: "Keys" });
    const table = (name: string) => within(screen.getByRole("table", { name }));
    for (const area of KEY_AREAS) expect(screen.getByRole("table", { name: area.title })).toBeTruthy();
    expect(table("3D view").getByText("Space")).toBeTruthy();
    expect(table("3D view").getByText("Ctrl")).toBeTruthy();
    expect(table("3D view").getByText("G")).toBeTruthy();
    expect(table("Walk mode").getByText("Space")).toBeTruthy();
    expect(table("Everywhere").getByText("Ctrl+Z")).toBeTruthy();
    expect(table("Plan view").getByText("Space+drag")).toBeTruthy();
    expect(table("Scene tree").getByText("Home")).toBeTruthy();
  });

  it("keeps every row to a few words", () => {
    for (const area of KEY_AREAS) {
      for (const row of area.rows) {
        expect(row.does.split(" ").length).toBeLessThanOrEqual(8);
        expect(row.does).not.toMatch(/\.$/);
      }
    }
  });
});
