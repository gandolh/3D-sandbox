import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PathTraceSession, type RenderProgress } from "../src/engine/PathTracer.js";
import { type RenderInProgress, renderedImage } from "../src/engine/renderWait.js";

const IMAGE = new Blob(["the image"], { type: "image/png" });

/** A render whose preparation and samples end only when the test ends them. */
class HeldRender implements RenderInProgress {
  complete = false;
  isCancelled = false;
  prepared = (): void => {};
  prepareFailed = (_: Error): void => {};
  private settleCancel = (): void => {};
  readonly whenCancelled = new Promise<void>((resolve) => {
    this.settleCancel = resolve;
  });

  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.prepared = resolve;
      this.prepareFailed = reject;
    });
  }

  toBlob(): Promise<Blob> {
    return Promise.resolve(IMAGE);
  }

  cancel(): void {
    this.isCancelled = true;
    this.complete = true;
    this.settleCancel();
  }
}

/** What the path tracer asks of a renderer while it is set up. It uploads and draws nothing. */
const rendererThatDrawsNothing = (): THREE.WebGLRenderer =>
  ({
    getContextAttributes: () => ({ premultipliedAlpha: true }),
    getClearAlpha: () => 1,
    getClearColor: () => {},
    setClearColor: () => {},
    getRenderTarget: () => null,
    setRenderTarget: () => {},
    render: () => {},
  }) as unknown as THREE.WebGLRenderer;

const RUNNING = "still running";

/** What the wait has come to by now: an image, null, the error's message, or still running. */
function watch(session: RenderInProgress, onProgress: (progress: RenderProgress) => void = () => {}) {
  let outcome: Blob | string | null = RUNNING;
  void renderedImage(session, onProgress).then(
    (image) => {
      outcome = image;
    },
    (error: unknown) => {
      outcome = (error as Error).message;
    },
  );
  return async (afterMs: number): Promise<Blob | string | null> => {
    await vi.advanceTimersByTimeAsync(afterMs);
    return outcome;
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the wait for a render", () => {
  it("ends at a cancel while the scene is still being prepared", async () => {
    const session = new HeldRender();
    const outcome = watch(session);
    expect(await outcome(60_000)).toBe(RUNNING);

    session.cancel();

    expect(await outcome(0)).toBeNull();
  });

  it("ends without an image at a cancel between two samples", async () => {
    const session = new HeldRender();
    const outcome = watch(session);
    session.prepared();
    expect(await outcome(60_000)).toBe(RUNNING);

    session.cancel();

    expect(await outcome(200)).toBeNull();
  });

  it("gives the image once the last sample is drawn", async () => {
    const session = new HeldRender();
    const outcome = watch(session);
    session.prepared();
    expect(await outcome(60_000)).toBe(RUNNING);

    session.complete = true;

    expect(await outcome(200)).toBe(IMAGE);
  });

  it("passes on why the preparation failed", async () => {
    const session = new HeldRender();
    const outcome = watch(session);

    session.prepareFailed(new Error("out of memory"));

    expect(await outcome(0)).toBe("out of memory");
  });
});

describe("a path tracer that is cancelled while its worker builds", () => {
  it("lets go of the wait, and ends the worker when it is disposed", async () => {
    const workers: SilentWorker[] = [];
    class SilentWorker {
      jobs = 0;
      ended = false;
      constructor() {
        workers.push(this);
      }
      postMessage(): void {
        this.jobs += 1;
      }
      terminate(): void {
        this.ended = true;
      }
    }
    vi.stubGlobal("Worker", SilentWorker);
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()));
    const session = new PathTraceSession(rendererThatDrawsNothing(), scene, new THREE.PerspectiveCamera(), {
      width: 64,
      height: 48,
      samples: 1,
    });
    const outcome = watch(session);
    expect(await outcome(60_000)).toBe(RUNNING);
    expect(workers).toMatchObject([{ jobs: 1, ended: false }]);

    session.cancel();

    expect(await outcome(0)).toBeNull();
    session.dispose();
    expect(workers).toMatchObject([{ jobs: 1, ended: true }]);
  });
});
