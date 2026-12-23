export interface SizedRenderer {
  setPixelRatio(ratio: number): void;
  setSize(width: number, height: number, updateStyle?: boolean): void;
}

interface Lens {
  aspect: number;
  updateProjectionMatrix(): void;
}

interface Box {
  readonly clientWidth: number;
  readonly clientHeight: number;
}

/** The canvas is the viewport's, sharp for the screen, except while a render holds it at exactly its own size. */
export class ViewportSize {
  private readonly renderer: SizedRenderer;
  private readonly camera: Lens;
  private readonly parent: Box | null;
  private readonly screenRatio: () => number;
  private held = false;
  private holds = 0;

  constructor(renderer: SizedRenderer, camera: Lens, parent: Box | null, screenRatio: () => number) {
    this.renderer = renderer;
    this.camera = camera;
    this.parent = parent;
    this.screenRatio = screenRatio;
    renderer.setPixelRatio(this.viewportRatio());
  }

  /** Does nothing during a render, whose path tracer starts over when the canvas changes, or while the parent is hidden. */
  fit(): void {
    if (this.held || this.parent === null) return;
    const { clientWidth: width, clientHeight: height } = this.parent;
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(this.viewportRatio());
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  async during<T>(size: { width: number; height: number }, work: () => Promise<T>): Promise<T> {
    const hold = ++this.holds;
    this.held = true;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size.width, size.height, false);
    try {
      return await work();
    } finally {
      // A render cancelled while it was still building ends late, when the next one may hold the canvas.
      if (hold === this.holds) {
        this.held = false;
        this.fit();
      }
    }
  }

  private viewportRatio(): number {
    return Math.min(2, this.screenRatio());
  }
}
