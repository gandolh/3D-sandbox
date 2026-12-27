import { hexToRgb, type SunVector, skyRadianceMap } from "@solstice/solar";
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { DenoiseMaterial, WebGLPathTracer } from "three-gpu-pathtracer";
import { GenerateMeshBVHWorker } from "three-mesh-bvh/worker";

export interface RenderSettings {
  width: number;
  height: number;
  samples: number;
  bounces?: number;
  denoise?: boolean;
  label?: string;
  queue?: { index: number; total: number };
}

export interface RenderProgress {
  phase: "building" | "rendering" | "done" | "cancelled";
  label?: string;
  build: number;
  samples: number;
  targetSamples: number;
  queue?: { index: number; total: number };
  elapsedMs: number;
}

export class PathTraceSession {
  private readonly tracer: WebGLPathTracer;
  private readonly bvhWorker: GenerateMeshBVHWorker;
  private readonly startedAt = performance.now();
  private cancelled = false;
  private settleCancel: () => void = () => {};
  readonly whenCancelled = new Promise<void>((resolve) => {
    this.settleCancel = resolve;
  });
  private building = true;
  private buildProgress = 0;
  private captured: Promise<Blob | null> | null = null;
  private denoise: DenoiseMaterial | null = null;
  private denoiseQuad: FullScreenQuad | null = null;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly settings: RenderSettings;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    settings: RenderSettings,
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.settings = settings;
    this.tracer = new WebGLPathTracer(renderer);
    if (settings.denoise === true) {
      this.denoise = new DenoiseMaterial();
      this.denoiseQuad = new FullScreenQuad(this.denoise);
      const material = this.denoise;
      const quad = this.denoiseQuad;
      this.tracer.renderToCanvasCallback = (target, renderer) => {
        material.map = target.texture;
        const previous = renderer.autoClear;
        renderer.autoClear = false;
        quad.render(renderer);
        renderer.autoClear = previous;
      };
    }

    this.bvhWorker = new GenerateMeshBVHWorker();
    this.tracer.setBVHWorker(this.bvhWorker);
    this.tracer.renderScale = 1;
    this.tracer.bounces = settings.bounces ?? 5;
    this.tracer.minSamples = 1;
    this.tracer.dynamicLowRes = true;
    this.tracer.renderToCanvas = true;
  }

  async start(onProgress: (progress: RenderProgress) => void): Promise<void> {
    await this.tracer.setSceneAsync(this.scene, this.camera, {
      onProgress: (value) => {
        this.buildProgress = value;
        onProgress(this.report());
      },
    });

    this.building = false;
    onProgress(this.report());
  }

  step(): RenderProgress {
    if (!this.cancelled && !this.building && this.tracer.samples < this.settings.samples) {
      this.tracer.renderSample();
      if (this.tracer.samples >= this.settings.samples) this.capture();
    }
    return this.report();
  }

  private capture(): void {
    if (this.captured !== null) return;
    this.captured = new Promise((resolve) => {
      this.renderer.domElement.toBlob((blob) => resolve(blob), "image/png");
    });
  }

  get complete(): boolean {
    return this.cancelled || (!this.building && this.tracer.samples >= this.settings.samples);
  }

  get isCancelled(): boolean {
    return this.cancelled;
  }

  cancel(): void {
    this.cancelled = true;
    this.settleCancel();
  }

  async toBlob(): Promise<Blob | null> {
    if (this.captured === null) this.capture();
    return this.captured;
  }

  dispose(): void {
    this.denoiseQuad?.dispose();
    this.denoise?.dispose();
    this.tracer.dispose();
    try {
      this.disposeTracerInternals();
    } catch (error) {
      // eslint-disable-next-line no-console -- a teardown that cannot throw has nowhere else to report
      console.warn("Could not free the path tracer's internals", error);
    }
    this.bvhWorker.dispose();
    this.scene.environment?.dispose();
  }

  /**
   * Free what `WebGLPathTracer.dispose()` leaves on the GPU.
   *
   * Upstream (`three-gpu-pathtracer/src/core/WebGLPathTracer.js:496`) disposes
   * `_quad`, `_quad.material` and `_pathTracer` — and that is all. Two things
   * survive it, both large:
   *
   * - **The path-tracing materials.** `PathTracingRenderer.dispose()` frees its
   *   render targets and quads but never `this.material`, whose uniforms hold
   *   the entire BVH as data textures, every triangle's attributes as a
   *   `DataArrayTexture`, and one 1024×1024 RGBA layer **per scene texture**.
   * - **`_lowResPathTracer`**, a whole second `PathTracingRenderer` — four
   *   float targets, a sobol target, two quads and a second material. Nothing
   *   upstream disposes it, and `dynamicLowRes` is on, so it is sized and used.
   *
   * Run a four-shot queue without this and each shot builds a fresh BVH and a
   * fresh texture array over the same scene while none of the previous ones are
   * freed. VRAM climbs monotonically and the later shots thrash.
   *
   * Written against internals on purpose, and defensively: every access is
   * optional, so an upstream rename degrades to the leak we already had rather
   * than throwing. Delete this whole method if upstream ever disposes its own.
   */
  private disposeTracerInternals(): void {
    interface InternalRenderer {
      dispose?: () => void;
      material?: THREE.ShaderMaterial;
    }
    const tracer = this.tracer as unknown as {
      _pathTracer?: InternalRenderer;
      _lowResPathTracer?: InternalRenderer;
    };

    for (const internal of [tracer._pathTracer, tracer._lowResPathTracer]) {
      if (internal?.material === undefined) continue;
      disposeUniformValues(internal.material);
      emptyTextureArrays(this.renderer, internal.material);
      internal.material.dispose();
    }
    tracer._lowResPathTracer?.dispose?.();
  }

  private report(): RenderProgress {
    return {
      phase: this.cancelled
        ? "cancelled"
        : this.building
          ? "building"
          : this.tracer.samples >= this.settings.samples
            ? "done"
            : "rendering",
      build: this.buildProgress,
      samples: this.tracer.samples,
      targetSamples: this.settings.samples,
      ...(this.settings.label === undefined ? {} : { label: this.settings.label }),
      ...(this.settings.queue === undefined ? {} : { queue: this.settings.queue }),
      elapsedMs: performance.now() - this.startedAt,
    };
  }
}

interface Disposable {
  dispose: () => void;
}

const isDisposable = (value: unknown): value is Disposable =>
  typeof value === "object" && value !== null && "dispose" in value && typeof value.dispose === "function";

/**
 * Frees what the uniforms hold on the GPU, and returns how many of their values had a `dispose` of their own. The
 * lights' value has none: it keeps its texture in `tex`.
 */
export function disposeUniformValues(material: THREE.ShaderMaterial): number {
  let freed = 0;
  for (const uniform of Object.values(material.uniforms)) {
    const value: unknown = uniform.value;
    if (isDisposable(value)) {
      value.dispose();
      freed++;
    } else if (typeof value === "object" && value !== null && "tex" in value && isDisposable(value.tex)) {
      value.tex.dispose();
    }
  }
  return freed;
}

/**
 * Frees the arrays with the scene's textures, a layer of 1024 x 1024 for each. An array belongs to a render target,
 * `three` frees its memory only with the target, and it keeps no link from an array to its target. So the target is
 * told to hold no texture at another size, and a target that changes its size disposes itself.
 */
export function emptyTextureArrays(renderer: THREE.WebGLRenderer, material: THREE.ShaderMaterial): void {
  interface TextureArray {
    setTextures?: (renderer: THREE.WebGLRenderer, textures: [], width: number, height: number) => unknown;
  }
  for (const uniform of Object.values(material.uniforms)) {
    const value = uniform.value as TextureArray | null | undefined;
    if (typeof value?.setTextures === "function") value.setTextures(renderer, [], 1, 1);
  }
}

/**
 * Empties the scene that was built for one render. The instances and the lights in it are copies, and `three` gives a
 * copied sun a shadow map of its own while the path tracer's shader compiles. The geometry and the materials are the
 * viewport's.
 */
export function disposeRenderScene(scene: THREE.Scene): void {
  scene.traverse((object) => {
    if (object instanceof THREE.InstancedMesh || object instanceof THREE.Light) object.dispose();
  });
  scene.clear();
}

export function buildSkyEnvironment(
  sunDirection: SunVector,
  sunColorHex: string,
  turbidity: number,
): THREE.DataTexture {
  const { width, height, data } = skyRadianceMap({
    sunDirection,
    sunColor: hexToRgb(sunColorHex),
    turbidity,
  });

  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
