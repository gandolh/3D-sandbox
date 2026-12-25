import { FLY_CODES, isDownKey, startsFly, togglesWalk } from "../engine/cameraKeys.js";
import { editsText } from "./useUndoKeys.js";

const SPACE_ROLES: ReadonlySet<string> = new Set([
  "button",
  "checkbox",
  "radio",
  "switch",
  "combobox",
  "slider",
  "spinbutton",
  "tab",
  "option",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
]);

export function takesSpace(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target instanceof HTMLButtonElement ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement ||
    target.tagName === "SUMMARY"
  ) {
    return true;
  }
  const role = target.getAttribute("role");
  return role !== null && SPACE_ROLES.has(role);
}

const LETTER_ROLES: ReadonlySet<string> = new Set([
  "combobox",
  "listbox",
  "option",
  "menu",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
]);

export function takesLetters(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLSelectElement) return true;
  const role = target.getAttribute("role");
  return role !== null && LETTER_ROLES.has(role);
}

/** An open menu holds the focus, and every key pressed in it is its own. */
function inMenu(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("[role=menu]") !== null;
}

export function viewForKeys(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-camera-view]");
}

export function blurFocusedControl(): void {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body) active.blur();
}

export interface FlyKeySink {
  setFlyKey(code: string, down: boolean): void;
  clearFlyKeys(): void;
}

export interface CameraKeys {
  release(): void;
  unbind(): void;
}

export function bindCameraKeys(
  sink: FlyKeySink,
  planOpen: () => boolean,
  toggleWalk: () => void = () => undefined,
): CameraKeys {
  const heldDown = new Set<string>();

  const onBeforeUnload = (event: BeforeUnloadEvent): void => {
    event.preventDefault();
  };
  const dropGuard = (): void => {
    heldDown.clear();
    window.removeEventListener("beforeunload", onBeforeUnload);
  };
  const releaseDown = (): void => {
    for (const code of heldDown) sink.setFlyKey(code, false);
    dropGuard();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (!event.ctrlKey && heldDown.size > 0) releaseDown();
    if (inMenu(event.target)) return;
    const context = {
      editsText: editsText(event.target),
      takesSpace: takesSpace(event.target),
      takesLetters: takesLetters(event.target),
      planOpen: planOpen(),
    };
    if (togglesWalk(event, context)) {
      toggleWalk();
      return;
    }
    if (!startsFly(event, context)) return;
    sink.setFlyKey(event.code, true);
    if (event.code === "Space") event.preventDefault();
    if (isDownKey(event.code)) {
      heldDown.add(event.code);
      window.addEventListener("beforeunload", onBeforeUnload);
    }
  };
  const onKeyUp = (event: KeyboardEvent): void => {
    if (!FLY_CODES.has(event.code)) return;
    sink.setFlyKey(event.code, false);
    if (heldDown.delete(event.code) && heldDown.size === 0) dropGuard();
  };
  const release = (): void => {
    sink.clearFlyKeys();
    dropGuard();
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", release);
  document.addEventListener("visibilitychange", release);

  return {
    release,
    unbind: () => {
      release();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
    },
  };
}
