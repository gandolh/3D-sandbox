import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { RenderProgress } from "../src/engine/PathTracer.js";
import { RenderOverlay } from "../src/ui/RenderOverlay.jsx";

const progress = (over: Partial<RenderProgress> = {}): RenderProgress => ({
  phase: "rendering",
  build: 1,
  samples: 12,
  targetSamples: 600,
  elapsedMs: 4200,
  ...over,
});

describe("the render overlay", () => {
  it("puts focus on Cancel as soon as it appears", () => {
    render(<RenderOverlay progress={progress()} onCancel={vi.fn()} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /cancel/i }));
  });

  it("cancels on Escape, from wherever focus happens to be", async () => {
    const onCancel = vi.fn();
    render(<RenderOverlay progress={progress()} onCancel={onCancel} />);
    document.body.focus();
    await userEvent.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("cancels on Enter, because focus is already on the button", async () => {
    const onCancel = vi.fn();
    render(<RenderOverlay progress={progress()} onCancel={onCancel} />);
    await userEvent.keyboard("{Enter}");
    expect(onCancel).toHaveBeenCalled();
  });

  it("announces milestones politely, and never the sample counter", () => {
    const { container } = render(
      <RenderOverlay progress={progress({ queue: { index: 2, total: 4 }, label: "South-west" })} onCancel={vi.fn()} />,
    );
    const live = container.querySelector('[role="status"]');
    expect(live?.getAttribute("aria-live")).toBe("polite");
    expect(live?.textContent).toContain("Shot 2 of 4");
    expect(live?.textContent).toContain("path tracing");
    expect(live?.textContent).not.toContain("12");
  });

  it.each([
    [0.111, 2000, "0 / 2,000 samples"],
    [2.889, 2000, "2 / 2,000 samples"],
    [1999.889, 2000, "1,999 / 2,000 samples"],
    [600, 600, "600 / 600 samples"],
  ])("counts a sample when all of it is done: %d of %d", (samples, targetSamples, count) => {
    render(<RenderOverlay progress={progress({ samples, targetSamples })} onCancel={vi.fn()} />);
    expect(screen.getByText(/ samples$/).textContent).toBe(count);
  });

  it("moves the bar within a sample", () => {
    const bar = (samples: number): number => {
      const { container, unmount } = render(
        <RenderOverlay progress={progress({ samples, targetSamples: 10 })} onCancel={vi.fn()} />,
      );
      const width = container.querySelector<HTMLElement>("[style*=width]")?.style.width ?? "";
      unmount();
      return Number.parseFloat(width);
    };
    expect(bar(0.5)).toBeCloseTo(5);
    expect(bar(2.75)).toBeCloseTo(27.5);
  });

  it("says it is building rather than tracing while the BVH is built", () => {
    const { container } = render(
      <RenderOverlay progress={progress({ phase: "building", build: 0.4 })} onCancel={vi.fn()} />,
    );
    expect(container.querySelector('[role="status"]')?.textContent).toContain("building acceleration structure");
  });
});
