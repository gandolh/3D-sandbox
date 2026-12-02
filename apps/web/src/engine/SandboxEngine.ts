import { minutesToClock } from "@solstice/animation";
import {
  type AssetSource,
  type GeneratedScene,
  GeometryCache,
  generateScene,
  type MaterialSource,
} from "@solstice/geometry";
import type { CuboidCollider, PhysicsWorld } from "@solstice/physics";
import type { SceneDocument, Shot } from "@solstice/schema";
import { resolveSolar, skyGradient } from "@solstice/solar";
import * as THREE from "three";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { Sky } from "three/addons/objects/Sky.js";
import type { PathTraceSession, RenderProgress, RenderSettings } from "./PathTracer.js";

type Tracer = typeof import("./PathTracer.js");

import type { Vec3 } from "./cameraKeys.js";
import { FirstPersonControls } from "./firstPersonControls.js";
import { frameShot, shotCamera } from "./shot.js";
import { BLUEPRINT, DEFAULT_VIEW_MODE, type ViewMode, ViewModeLayer } from "./viewMode.js";
import { type CameraMode, type WalkRefusal, Walking } from "./walking.js";

export interface AssetLibrary {
  assets: AssetSource;
  materialsFor(doc: SceneDocument): MaterialSource;
}

export interface RenderRequest extends RenderSettings {
  shot?: Shot;
}

export interface EngineEvents {
  onSelect: (id: string | null) => void;
  onTranslate: (id: string, dx: number, dz: number) => void;
  onStats: (stats: { triangles: number; instances: number }) => void;
  onRenderProgress: (progress: RenderProgress | null) => void;
  onRenderLoading?: () => void;
  onCameraMode?: (mode: CameraMode) => void;
}

const START_TARGET: Vec3 = { x: 0, y: 2, z: 0 };

export class SandboxEngine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;

  private readonly gizmo: TransformControls;
  private readonly controls: FirstPersonControls;
  private readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  private readonly ambient = new THREE.HemisphereLight(0xbfd4ff, 0x6b6252, 0.4);
  private readonly sky = new Sky();
  private readonly nightSky = new THREE.Color();
  private readonly selectionBox = new THREE.BoxHelper(new THREE.Object3D(), 0xe8a33d);

  private generated: GeneratedScene | null = null;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private frame = 0;
  private disposed = false;
  private selectedId: string | null = null;
  private dragStart: THREE.Vector3 | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private render: PathTraceSession | null = null;
  private lastSolar: ReturnType<typeof resolveSolar> | null = null;
  private lastDocument: SceneDocument | null = null;
  private library: AssetLibrary | null = null;
  private readonly colliderOverlay = new THREE.Group();
  private readonly geometryCache = new GeometryCache();

  private readonly flyKeys = new Set<string>();
  private readonly walking = new Walking();
  private lastFrameAt = 0;

  private viewMode: ViewMode = DEFAULT_VIEW_MODE;
  private readonly viewLayer = new ViewModeLayer();
  private readonly blueprintGround = new THREE.Color(BLUEPRINT.ground);

  private readonly canvas: HTMLCanvasElement;
  private readonly events: EngineEvents;

  constructor(canvas: HTMLCanvasElement, events: EngineEvents) {
    this.canvas = canvas;
    this.events = events;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
    this.camera.position.set(-16, 9, -15);

    this.gizmo = new TransformControls(this.camera, canvas);
    this.gizmo.setMode("translate");
    this.gizmo.showY = false;
    this.gizmo.addEventListener("objectChange", () => {
      if (this.gizmo.object !== undefined) this.selectionBox.setFromObject(this.gizmo.object);
    });
    this.gizmo.addEventListener("dragging-changed", (event) => {
      const dragging = (event as unknown as { value: boolean }).value;
      if (dragging) {
        this.controls.release();
        this.dragStart = this.gizmo.object?.position.clone() ?? null;
      } else {
        this.commitDrag();
      }
    });

    const helper = this.gizmo.getHelper();
    helper.visible = false;
    this.scene.add(helper);

    this.controls = new FirstPersonControls(this.camera, canvas, {
      gizmoBusy: () => this.gizmo.dragging,
      frozen: () => this.render !== null,
      onTap: (event) => this.pick(event),
    });
    this.controls.lookAt(START_TARGET);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const shadow = this.sun.shadow.camera;
    shadow.left = -40;
    shadow.right = 40;
    shadow.top = 40;
    shadow.bottom = -40;
    shadow.far = 200;

    this.sky.scale.setScalar(4500);
    this.selectionBox.visible = false;
    this.colliderOverlay.visible = false;
    this.colliderOverlay.name = "collider-overlay";
    this.scene.add(this.sky, this.sun, this.sun.target, this.ambient, this.selectionBox, this.colliderOverlay);

    this.observeResize();
    this.loop();
  }

  setDocument(doc: SceneDocument, options: { includeContext: boolean }): void {
    this.viewLayer.clear();
    this.generated?.dispose();
    this.generated?.root.removeFromParent();

    if (this.lastDocument !== null && this.lastDocument.id !== doc.id) this.walkOff();
    this.lastDocument = doc;
    const library = this.library;
    this.generated = generateScene(doc, {
      includeContext: options.includeContext,
      cache: this.geometryCache,
      ...(library === null ? {} : { assets: library.assets, materials: library.materialsFor(doc) }),
    });
    this.scene.add(this.generated.root);
    this.viewLayer.apply(this.generated.root, this.viewMode);
    this.setSolar(doc);
    this.reattachSelection();

    this.events.onStats({
      triangles: this.generated.stats.triangles,
      instances: this.generated.stats.instances,
    });
  }

  setAssets(library: AssetLibrary, options: { includeContext: boolean }): void {
    this.library = library;
    if (this.lastDocument !== null) this.setDocument(this.lastDocument, options);
  }

  private clearColliderOverlay(): void {
    for (const child of [...this.colliderOverlay.children]) {
      this.colliderOverlay.remove(child);
      const mesh = child as THREE.LineSegments;
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  }

  setSolarMinutes(minutes: number): void {
    if (this.lastDocument === null) return;
    this.applySolar(
      resolveSolar(this.lastDocument, {
        ...this.lastDocument.solar,
        time: minutesToClock(minutes),
      }),
    );
  }

  setSolar(doc: SceneDocument): void {
    this.applySolar(resolveSolar(doc));
  }

  private applySolar(solved: ReturnType<typeof resolveSolar>): void {
    this.lastSolar = solved;
    const { position, lighting } = solved;
    const direction = position.direction;
    const below = direction.y <= 0;

    aimSun(this.sun, direction, lighting);
    this.ambient.intensity = lighting.ambientIntensity;

    const uniforms = this.sky.material.uniforms;
    const uniform = (name: string) => {
      const found = uniforms[name];
      if (found === undefined) throw new Error(`The sky shader has no "${name}" uniform`);
      return found;
    };
    uniform("turbidity").value = lighting.sky.turbidity;
    uniform("rayleigh").value = lighting.sky.rayleigh;
    uniform("mieCoefficient").value = 0.005;
    uniform("mieDirectionalG").value = 0.8;
    uniform("sunPosition").value.set(direction.x, direction.y, direction.z).normalize();

    this.sky.visible = !below;
    if (below) {
      const { zenith } = skyGradient(direction.y, lighting.sky.turbidity);
      this.scene.background = this.nightSky.setRGB(zenith.r, zenith.g, zenith.b, THREE.LinearSRGBColorSpace);
    } else {
      this.scene.background = null;
    }
    this.applyViewEnvironment();
  }

  setViewMode(mode: ViewMode): void {
    if (mode === this.viewMode) return;
    const wasBlueprint = this.viewMode === "blueprint";
    this.viewMode = mode;
    if (this.generated !== null) this.viewLayer.apply(this.generated.root, mode);
    if (wasBlueprint && mode !== "blueprint") {
      this.ambient.visible = true;
      if (this.lastSolar === null) {
        this.sky.visible = true;
        this.sun.visible = true;
        this.scene.background = null;
      } else {
        this.applySolar(this.lastSolar);
      }
    }
    this.applyViewEnvironment();
  }

  private applyViewEnvironment(): void {
    if (this.viewMode !== "blueprint") return;
    this.sky.visible = false;
    this.sun.visible = false;
    this.ambient.visible = false;
    this.scene.background = this.blueprintGround;
  }

  private inSavedLook<T>(build: () => T): T {
    const mode = this.viewMode;
    if (mode === "current") return build();
    this.setViewMode("current");
    try {
      return build();
    } finally {
      this.setViewMode(mode);
    }
  }

  setColliderOverlay(colliders: readonly CuboidCollider[] | null): void {
    this.clearColliderOverlay();

    if (colliders === null) {
      this.colliderOverlay.visible = false;
      return;
    }

    for (const collider of colliders) {
      const [hx, hy, hz] = collider.halfExtents;
      const box = new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2);
      const lines = new THREE.LineSegments(
        new THREE.EdgesGeometry(box),
        new THREE.LineBasicMaterial({
          color: collider.source === "wall" ? 0xe8a33d : 0x5f9ea0,
          transparent: true,
          opacity: 0.75,
        }),
      );
      box.dispose();
      lines.position.set(...collider.position);
      lines.rotation.y = collider.rotationY;
      lines.name = `collider:${collider.id}`;
      this.colliderOverlay.add(lines);
    }
    this.colliderOverlay.visible = true;
  }

  select(id: string | null): void {
    this.selectedId = id;
    this.reattachSelection();
  }

  private reattachSelection(): void {
    const target = this.selectedId === null ? null : this.findMesh(this.selectedId);
    const helper = this.gizmo.getHelper();

    if (target === null) {
      this.gizmo.detach();
      helper.visible = false;
      this.selectionBox.visible = false;
      return;
    }

    this.gizmo.attach(target);
    helper.visible = true;
    this.selectionBox.setFromObject(target);
    this.selectionBox.visible = true;
  }

  private findMesh(id: string): THREE.Object3D | null {
    if (this.generated === null) return null;
    let found: THREE.Object3D | null = null;
    this.generated.subject.traverse((object) => {
      if (found === null && object.name.endsWith(`:${id}`)) found = object;
    });
    return found;
  }

  private pick(event: PointerEvent): void {
    if (this.generated === null) return;

    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObject(this.generated.subject, true);
    const first = hits.find((hit) => isShown(hit.object))?.object;
    const id = first?.name.includes(":") === true ? (first.name.split(":")[1] ?? null) : null;
    this.events.onSelect(id);
  }

  private commitDrag(): void {
    const object = this.gizmo.object;
    if (object === undefined || this.dragStart === null || this.selectedId === null) return;
    const dx = object.position.x - this.dragStart.x;
    const dz = object.position.z - this.dragStart.z;
    this.dragStart = null;
    if (Math.abs(dx) < 1e-6 && Math.abs(dz) < 1e-6) return;
    this.events.onTranslate(this.selectedId, dx, dz);
  }

  async startRender(request: RenderRequest): Promise<Blob | null> {
    if (this.render !== null) {
      throw new Error("A render is already running");
    }
    const { shot, ...settings } = request;

    let tracer: Tracer;
    try {
      this.events.onRenderLoading?.();
      tracer = await import("./PathTracer.js");
    } catch (error) {
      throw new Error(`Could not load the renderer: ${(error as Error).message}`, { cause: error });
    }

    const solar =
      shot?.solar !== undefined && this.lastDocument !== null
        ? resolveSolar(this.lastDocument, shot.solar)
        : this.lastSolar;

    const renderScene = this.inSavedLook(() => this.buildRenderScene(solar, tracer));
    const viewportSize = this.renderer.getSize(new THREE.Vector2());
    const camera = shot === undefined ? this.viewportRenderCamera(settings) : shotCamera(shot);
    const session = new tracer.PathTraceSession(this.renderer, renderScene, camera, {
      ...settings,
      label: [
        shot?.name ?? "Viewport",
        `${settings.width} × ${settings.height}`,
        solar === null ? null : solar.solar.time,
      ]
        .filter((part): part is string => part !== null)
        .join(" · "),
    });
    this.render = session;
    this.controls.release();
    this.gizmo.getHelper().visible = false;
    this.selectionBox.visible = false;

    try {
      await session.start((progress) => this.events.onRenderProgress(progress));
      await new Promise<void>((resolve) => {
        const poll = (): void => {
          if (this.render !== session || session.complete) {
            resolve();
            return;
          }
          setTimeout(poll, 120);
        };
        poll();
      });
      return this.render === session ? await session.toBlob() : null;
    } finally {
      const owned = this.render === session || this.render === null;
      if (owned) this.render = null;

      session.dispose();
      renderScene.traverse((object) => {
        const instanced = object as THREE.InstancedMesh;
        if (instanced.isInstancedMesh === true) instanced.dispose();
      });
      renderScene.clear();

      if (owned) {
        this.renderer.setSize(viewportSize.x, viewportSize.y, false);
        this.reattachSelection();
        this.events.onRenderProgress(null);
      }
    }
  }

  private buildRenderScene(solved: ReturnType<typeof resolveSolar> | null, tracer: Tracer): THREE.Scene {
    const renderScene = new THREE.Scene();
    if (this.generated !== null) renderScene.add(this.generated.root.clone());

    const sun = this.sun.clone();
    sun.target = this.sun.target.clone();
    renderScene.add(sun, sun.target);

    const { position, lighting } = solved ?? { position: null, lighting: null };
    if (position !== null && lighting !== null) {
      aimSun(sun, position.direction, lighting);
    }
    const environment =
      position === null || lighting === null
        ? null
        : tracer.buildSkyEnvironment(position.direction, lighting.color, lighting.sky.turbidity);
    if (environment !== null) {
      renderScene.environment = environment;
      renderScene.background = environment;
    }
    return renderScene;
  }

  frameShot(shot: Shot): void {
    this.walkOff();
    this.controls.lookAt(frameShot(this.camera, shot));
  }

  private viewportRenderCamera(settings: RenderSettings): THREE.PerspectiveCamera {
    const camera = this.camera.clone();
    camera.aspect = settings.width / settings.height;
    camera.updateProjectionMatrix();
    return camera;
  }

  cancelRender(): void {
    this.render?.cancel();
    this.render = null;
  }

  get isRendering(): boolean {
    return this.render !== null;
  }

  setFlyKey(code: string, down: boolean): void {
    if (down) this.flyKeys.add(code);
    else this.flyKeys.delete(code);
  }

  clearFlyKeys(): void {
    this.flyKeys.clear();
  }

  get cameraMode(): CameraMode {
    return this.walking.on ? "walk" : "fly";
  }

  walkOn(world: PhysicsWorld): WalkRefusal | null {
    const refusal = this.walking.start(world, this.camera.position);
    if (refusal !== null) return refusal;
    this.controls.routeMoves((delta) => this.walking.nudge(delta));
    this.events.onCameraMode?.("walk");
    return null;
  }

  walkOff(): void {
    if (!this.walking.on) return;
    this.walking.stop();
    this.controls.routeMoves(null);
    this.events.onCameraMode?.("fly");
  }

  rebuildWalk(world: PhysicsWorld): void {
    this.walking.rebuild(world);
  }

  private move(deltaSeconds: number): void {
    if (this.gizmo.dragging) return;
    if (!this.walking.on) {
      this.controls.fly(this.flyKeys, deltaSeconds);
      return;
    }
    const eye = this.walking.step(this.flyKeys, this.controls.yaw, deltaSeconds);
    if (eye !== null) this.camera.position.set(eye.x, eye.y, eye.z);
  }

  private observeResize(): void {
    const parent = this.canvas.parentElement;
    if (parent === null) return;
    this.resizeObserver = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = parent;
      if (w === 0 || h === 0) return;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    });
    this.resizeObserver.observe(parent);
  }

  private readonly loop = (): void => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.loop);

    const now = performance.now();
    const deltaSeconds = this.lastFrameAt === 0 ? 0 : (now - this.lastFrameAt) / 1000;
    this.lastFrameAt = now;

    if (this.render !== null) {
      const progress = this.render.step();
      this.events.onRenderProgress(progress);
      return;
    }

    this.move(deltaSeconds);
    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    this.cancelRender();
    this.walking.stop();
    this.viewLayer.clear();
    this.generated?.dispose();
    this.geometryCache.dispose();
    this.gizmo.detach();
    this.gizmo.dispose();
    this.controls.dispose();

    this.sky.geometry.dispose();
    (this.sky.material as THREE.Material).dispose();
    this.selectionBox.geometry.dispose();
    (this.selectionBox.material as THREE.Material).dispose();
    this.sun.shadow.dispose();
    this.clearColliderOverlay();

    this.renderer.dispose();

    const canvas = this.canvas;
    const renderer = this.renderer;
    setTimeout(() => {
      if (!canvas.isConnected) renderer.forceContextLoss();
    }, 0);
  }
}

function isShown(object: THREE.Object3D): boolean {
  for (let at: THREE.Object3D | null = object; at !== null; at = at.parent) {
    if (!at.visible) return false;
  }
  return true;
}

export function aimSun(
  sun: THREE.DirectionalLight,
  direction: { x: number; y: number; z: number },
  lighting: { color: string; intensity: number },
): void {
  const distance = 120;
  sun.position.set(direction.x * distance, Math.max(1, direction.y * distance), direction.z * distance);
  sun.target.position.set(0, 0, 0);
  sun.color.set(lighting.color);
  sun.intensity = lighting.intensity;
  sun.visible = direction.y > 0;
}
