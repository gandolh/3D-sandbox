import type * as THREE from "three";
import { aboveGround, flyDelta, type Vec3 } from "./cameraKeys.js";
import { along, isClick, type Look, lookFrom, panDelta, type Point, turn, twoFingerStep, wheelMetres } from "./look.js";

interface Gesture {
  id: number;
  button: number;
  start: Point;
  tap: boolean;
}

export interface FirstPersonOptions {
  gizmoBusy: () => boolean;
  frozen: () => boolean;
  onTap: (event: PointerEvent) => void;
}

export class FirstPersonControls {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly canvas: HTMLCanvasElement;
  private readonly options: FirstPersonOptions;
  private look: Look = { yaw: 0, pitch: 0 };
  private readonly pointers = new Map<number, Point>();
  private gesture: Gesture | null = null;
  private moves: ((delta: Vec3) => void) | null = null;

  constructor(camera: THREE.PerspectiveCamera, canvas: HTMLCanvasElement, options: FirstPersonOptions) {
    this.camera = camera;
    this.canvas = canvas;
    this.options = options;
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onPointerCancel);
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    canvas.addEventListener("contextmenu", this.onContextMenu);
  }

  lookAt(target: Vec3): void {
    this.look = lookFrom(this.camera.position, target) ?? this.look;
    this.camera.rotation.set(this.look.pitch, this.look.yaw, 0, "YXZ");
    this.camera.position.y = aboveGround(this.camera.position.y);
  }

  get yaw(): number {
    return this.look.yaw;
  }

  routeMoves(to: ((delta: Vec3) => void) | null): void {
    this.moves = to;
  }

  fly(keys: ReadonlySet<string>, deltaSeconds: number): void {
    if (keys.size > 0) this.moveBy(flyDelta(keys, this.look.yaw, deltaSeconds));
  }

  release(): void {
    for (const id of this.pointers.keys()) {
      if (this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id);
    }
    this.pointers.clear();
    this.gesture = null;
  }

  dispose(): void {
    this.release();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerCancel);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
  }

  private moveBy(delta: Vec3): void {
    if (this.moves !== null) {
      this.moves(delta);
      return;
    }
    const position = this.camera.position;
    position.set(position.x + delta.x, aboveGround(position.y + delta.y), position.z + delta.z);
  }

  private turnBy(dx: number, dy: number): void {
    this.look = turn(this.look, dx, dy);
    this.camera.rotation.set(this.look.pitch, this.look.yaw, 0, "YXZ");
  }

  private stopped(): boolean {
    return this.options.gizmoBusy() || this.options.frozen();
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (this.options.gizmoBusy()) return;
    if (event.pointerType === "mouse" && event.button !== 0 && event.button !== 2) return;
    if (!this.canvas.hasPointerCapture(event.pointerId)) this.canvas.setPointerCapture(event.pointerId);
    const at = { x: event.clientX, y: event.clientY };
    this.pointers.set(event.pointerId, at);
    if (this.pointers.size === 1) this.gesture = { id: event.pointerId, button: event.button, start: at, tap: true };
    else if (this.gesture !== null) this.gesture.tap = false;
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const last = this.pointers.get(event.pointerId);
    if (last === undefined) return;
    const at = { x: event.clientX, y: event.clientY };
    const others = [...this.pointers].filter(([id]) => id !== event.pointerId).map(([, point]) => point);
    this.pointers.set(event.pointerId, at);

    const gesture = this.gesture;
    if (gesture?.id === event.pointerId && !isClick(gesture.start, at)) gesture.tap = false;
    if (this.stopped()) return;

    const other = others[0];
    if (other !== undefined) {
      const step = twoFingerStep([last, other], [at, other]);
      this.moveBy(panDelta(this.look, step.dx, step.dy));
      this.moveBy(along(this.look, step.metres));
      return;
    }
    const dx = at.x - last.x;
    const dy = at.y - last.y;
    if (gesture?.button === 2) this.moveBy(panDelta(this.look, dx, dy));
    else this.turnBy(dx, dy);
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const gesture = this.endPointer(event.pointerId);
    if (gesture === null || gesture.id !== event.pointerId || !gesture.tap || gesture.button !== 0) return;
    if (this.options.gizmoBusy() || !isClick(gesture.start, { x: event.clientX, y: event.clientY })) return;
    this.options.onTap(event);
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    this.endPointer(event.pointerId);
  };

  private endPointer(id: number): Gesture | null {
    if (!this.pointers.delete(id)) return null;
    if (this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id);
    const gesture = this.gesture;
    if (this.pointers.size === 0) this.gesture = null;
    return gesture;
  }

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (!this.stopped()) this.moveBy(along(this.look, wheelMetres(event)));
  };

  private readonly onContextMenu = (event: Event): void => {
    event.preventDefault();
  };
}
