import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App.jsx";
import type { EngineEvents, RenderRequest } from "../src/engine/SandboxEngine.js";
import { getState, setWebgl } from "../src/state/store.js";

// happy-dom has no WebGL. This engine says what the real one says when a render starts, and a render ends when a test
// ends it: the real one also goes on for a moment after Cancel.
const engine = vi.hoisted(() => ({
  end: (_result: Blob | null | Error): void => undefined,
  /** The renderer's code on its way. */
  code: Promise.resolve(),
}));

vi.mock("../src/engine/SandboxEngine.js", () => ({
  SandboxEngine: class {
    isRendering = false;
    private readonly events: EngineEvents;
    constructor(_canvas: unknown, events: EngineEvents) {
      this.events = events;
    }
    async startRender(request: RenderRequest): Promise<Blob | null> {
      this.isRendering = true;
      this.events.onRenderLoading?.(request);
      await engine.code;
      this.events.onRenderLoaded?.(request);
      const { samples = 1 } = request;
      const { queue } = request;
      this.events.onRenderProgress({
        phase: "building",
        build: 0,
        samples: 0,
        targetSamples: samples,
        elapsedMs: 0,
        ...(queue === undefined ? {} : { queue }),
      });
      return new Promise<Blob | null>((resolve, reject) => {
        engine.end = (result) => {
          this.isRendering = false;
          this.events.onRenderProgress(null);
          if (result instanceof Error) reject(result);
          else resolve(result);
        };
      });
    }
    cancelRender(): void {}
    setDocument(): void {}
    setSolarMinutes(): void {}
    select(): void {}
    setViewMode(): void {}
    setColliderOverlay(): void {}
    setAssets(): void {}
    clearFlyKeys(): void {}
    dispose(): void {}
  },
}));
vi.mock("../src/engine/AssetLoader.js", () => ({
  assetsNamedBy: () => [],
  AssetLoader: class {
    load = () => new Promise(() => undefined);
  },
}));

const footer = (): string | null | undefined => document.querySelector("footer > span")?.textContent;
const end = (result: Blob | null | Error): Promise<void> => act(async () => engine.end(result));
const pressCancel = (): boolean => fireEvent.click(screen.getByRole("button", { name: /^Cancel/ }));

const startRender = async (): Promise<void> => {
  render(<App />);
  await vi.waitFor(() => expect(footer()).toMatch(/ loaded$/));
  fireEvent.click(screen.getByRole("button", { name: "Render" }));
  expect(footer()).toBe("Loading the renderer…");
  await screen.findByRole("button", { name: /^Cancel/ });
};

const startQueue = async (shots: number): Promise<void> => {
  render(<App />);
  await vi.waitFor(() => expect(footer()).toMatch(/ loaded$/));
  const requests = Array.from({ length: shots }, (): RenderRequest => ({ width: 64, height: 36, samples: 2 }));
  act(() => {
    window.dispatchEvent(new CustomEvent("solstice:render", { detail: { requests } }));
  });
};

let downloads: string[];
beforeEach(() => {
  setWebgl(true);
  engine.code = Promise.resolve();
  downloads = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push(this.download);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("what the footer says while a render runs", () => {
  it("says that the renderer is loading until its code has come, and not after", async () => {
    let arrive = (): void => undefined;
    engine.code = new Promise((resolve) => {
      arrive = resolve;
    });
    render(<App />);
    await vi.waitFor(() => expect(footer()).toMatch(/ loaded$/));
    fireEvent.click(screen.getByRole("button", { name: "Render" }));
    await act(async () => undefined);
    expect(footer()).toBe("Loading the renderer…");
    await act(async () => arrive());
    expect(footer()).toBe("Path tracing");
    await end(null);
  });

  it("says it again for the next render of the page", async () => {
    await startRender();
    expect(footer()).toBe("Path tracing");
    await end(new Blob(["png"]));
    expect(footer()).toBe("Render downloaded");
    fireEvent.click(screen.getByRole("button", { name: "Render" }));
    await act(async () => undefined);
    expect(footer()).toBe("Path tracing");
    await end(null);
  });

  it("keeps how far a queue has come through each shot after the first", async () => {
    await startQueue(3);
    await vi.waitFor(() => expect(footer()).toBe("Path tracing"));
    await end(new Blob(["png"]));
    expect(screen.getByText("Shot 2 / 3")).toBeDefined();
    expect(footer()).toBe("Rendered 1 of 3");
    await end(new Blob(["png"]));
    expect(screen.getByText("Shot 3 / 3")).toBeDefined();
    expect(footer()).toBe("Rendered 2 of 3");
    await end(new Blob(["png"]));
    expect(screen.queryByText(/^Shot/)).toBeNull();
    expect(footer()).toBe("Rendered 3 of 3");
  });
});

describe("what the footer says once a render is over", () => {
  it.each([
    ["Cancel", pressCancel],
    ["Escape", () => fireEvent.keyDown(window, { key: "Escape" })],
  ])("says at the press on %s that it was cancelled, and still once it has ended", async (_key, press) => {
    await startRender();
    press();
    expect(footer()).toBe("Render cancelled");
    expect(getState().rendering).toBe(true);
    await end(null);
    expect(getState().rendering).toBe(false);
    expect(footer()).toBe("Render cancelled");
    expect(downloads).toEqual([]);
  });

  it("says that a finished render was downloaded", async () => {
    await startRender();
    await end(new Blob(["png"]));
    expect(footer()).toBe("Render downloaded");
    expect(downloads).toHaveLength(1);
  });

  it("says why a render failed", async () => {
    await startRender();
    await end(new Error("out of memory"));
    expect(footer()).toBe("Render failed: Error: out of memory");
  });

  it("says how far a queue came that was cancelled in its second shot", async () => {
    await startQueue(2);
    await screen.findByRole("button", { name: /^Cancel/ });
    await end(new Blob(["png"]));
    pressCancel();
    await end(null);
    expect(footer()).toBe("Queue stopped after 1 of 2");
    expect(downloads).toHaveLength(1);
  });
});
