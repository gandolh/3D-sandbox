import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ViewportSize } from "../src/engine/viewportSize.js";

/** three.js's sizing: the canvas is the asked size times the pixel ratio, and a new ratio reapplies the size. */
function standIn() {
  let ratio = 1;
  let width = 300;
  let height = 150;
  const canvas = { width, height };
  const renderer = {
    canvas,
    getPixelRatio: () => ratio,
    setPixelRatio(next: number) {
      ratio = next;
      renderer.setSize(width, height);
    },
    setSize(w: number, h: number) {
      width = w;
      height = h;
      canvas.width = Math.floor(w * ratio);
      canvas.height = Math.floor(h * ratio);
    },
  };
  return renderer;
}

function viewport(screenRatio: number) {
  const renderer = standIn();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
  const parent = { clientWidth: 1006, clientHeight: 713 };
  const size = new ViewportSize(renderer, camera, parent, () => screenRatio);
  size.fit();
  const resize = (width: number, height: number): void => {
    parent.clientWidth = width;
    parent.clientHeight = height;
    size.fit();
  };
  const drawn = () => ({ ...renderer.canvas, ratio: renderer.getPixelRatio() });
  return { size, camera, resize, drawn };
}

function held() {
  let end = (): void => {};
  const done = new Promise<void>((resolve) => {
    end = resolve;
  });
  return { done, end };
}

const SHOT = { width: 1280, height: 720 };

describe("the canvas during a render", () => {
  it.each([1, 1.25, 2])("is exactly the size asked for on a screen with a ratio of %s", async (screen) => {
    const { size, drawn } = viewport(screen);

    const seen = await size.during(SHOT, () => Promise.resolve(drawn()));

    expect(seen).toEqual({ width: 1280, height: 720, ratio: 1 });
  });

  it.each([
    [1, { width: 1006, height: 713, ratio: 1 }],
    [1.25, { width: 1257, height: 891, ratio: 1.25 }],
    [2, { width: 2012, height: 1426, ratio: 2 }],
    [3, { width: 2012, height: 1426, ratio: 2 }],
  ])("goes back to the viewport afterwards on a screen with a ratio of %s", async (screen, fitted) => {
    const { size, drawn } = viewport(screen);

    await size.during(SHOT, () => Promise.resolve());

    expect(drawn()).toEqual(fitted);
  });

  it("ignores a resize until the render ends, then fits the parent as it is by then", async () => {
    const { size, camera, resize, drawn } = viewport(2);

    const seen = await size.during(SHOT, () => {
      resize(800, 600);
      return Promise.resolve({ ...drawn(), aspect: camera.aspect });
    });

    expect(seen).toEqual({ width: 1280, height: 720, ratio: 1, aspect: 1006 / 713 });
    expect(drawn()).toEqual({ width: 1600, height: 1200, ratio: 2 });
    expect(camera.aspect).toBe(4 / 3);
    expect(camera.projectionMatrix.elements[0]).toBeCloseTo(camera.projectionMatrix.elements[5] * 0.75);
  });

  it("is fitted when a parent that was hidden as the render ended shows again", async () => {
    const { size, camera, resize, drawn } = viewport(2);

    await size.during(SHOT, () => {
      resize(0, 0);
      return Promise.resolve();
    });
    expect(camera.aspect).toBe(1006 / 713);

    resize(900, 500);

    expect(drawn()).toEqual({ width: 1800, height: 1000, ratio: 2 });
    expect(camera.aspect).toBe(1.8);
  });

  it("is fitted after a cancelled render", async () => {
    const { size, resize, drawn } = viewport(2);

    const blob = await size.during(SHOT, () => {
      resize(800, 600);
      return Promise.resolve(null);
    });

    expect(blob).toBeNull();
    expect(drawn()).toEqual({ width: 1600, height: 1200, ratio: 2 });
  });

  it("is fitted after a failed render, which still reports its failure", async () => {
    const { size, resize, drawn } = viewport(2);

    const run = size.during(SHOT, () => {
      resize(800, 600);
      return Promise.reject(new Error("context lost"));
    });

    await expect(run).rejects.toThrow("context lost");
    expect(drawn()).toEqual({ width: 1600, height: 1200, ratio: 2 });
  });

  it("takes each shot of a queue at its own size", async () => {
    const { size, resize, drawn } = viewport(1.25);

    await size.during(SHOT, () => {
      resize(800, 600);
      return Promise.resolve();
    });
    const second = await size.during({ width: 1920, height: 1080 }, () => Promise.resolve(drawn()));

    expect(second).toEqual({ width: 1920, height: 1080, ratio: 1 });
    expect(drawn()).toEqual({ width: 1000, height: 750, ratio: 1.25 });
  });

  it("stays with the newer render when a cancelled one ends late", async () => {
    const { size, resize, drawn } = viewport(2);
    const first = held();
    const second = held();

    const cancelled = size.during(SHOT, () => first.done);
    const running = size.during({ width: 640, height: 360 }, () => second.done);
    first.end();
    await cancelled;
    resize(800, 600);

    expect(drawn()).toEqual({ width: 640, height: 360, ratio: 1 });
    second.end();
    await running;
    expect(drawn()).toEqual({ width: 1600, height: 1200, ratio: 2 });
  });
});
