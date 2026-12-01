import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Field } from "../src/ui/primitives.jsx";

describe("Field", () => {
  it("commits once for a multi-character value, not once per keystroke", async () => {
    const onCommit = vi.fn();
    render(<Field label="Length" value={11} onCommit={onCommit} />);
    const input = screen.getByRole("spinbutton");

    await userEvent.clear(input);
    await userEvent.type(input, "150");
    expect(onCommit, "committed while typing").not.toHaveBeenCalled();

    await userEvent.tab();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(150);
  });

  it("never commits a half-typed number", async () => {
    const onCommit = vi.fn();
    render(<Field label="X" value={5} onCommit={onCommit} />);
    const input = screen.getByRole("spinbutton");
    await userEvent.clear(input);
    await userEvent.type(input, "-0.");
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("commits on Enter without waiting for blur", async () => {
    const onCommit = vi.fn();
    render(<Field label="Height" value={2.4} onCommit={onCommit} />);
    const input = screen.getByRole("spinbutton");
    await userEvent.clear(input);
    await userEvent.type(input, "2.7{Enter}");
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(2.7);
  });

  it("abandons the edit on Escape and shows the document's value again", async () => {
    const onCommit = vi.fn();
    render(<Field label="Height" value={2.4} onCommit={onCommit} />);
    const input = screen.getByRole("spinbutton");
    await userEvent.clear(input);
    await userEvent.type(input, "99{Escape}");
    expect(onCommit).not.toHaveBeenCalled();
    expect((input as HTMLInputElement).value).toBe("2.4");
  });

  it("does not commit a value that did not change", async () => {
    const onCommit = vi.fn();
    render(<Field label="X" value={5} onCommit={onCommit} />);
    await userEvent.click(screen.getByRole("spinbutton"));
    await userEvent.tab();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("follows the document when the value changes underneath it", async () => {
    const { rerender } = render(<Field label="X" value={5} onCommit={vi.fn()} />);
    rerender(<Field label="X" value={8.25} onCommit={vi.fn()} />);
    expect(screen.getByRole<HTMLInputElement>("spinbutton").value).toBe("8.25");
  });

  it("is read-only with no handler, so a derived value cannot be typed into", () => {
    render(<Field label="Area" value={31.6} />);
    expect(screen.getByRole<HTMLInputElement>("spinbutton").disabled).toBe(true);
  });
});
