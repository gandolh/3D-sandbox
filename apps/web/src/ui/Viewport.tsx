import { minutesToClock } from "@solstice/animation";
import type { Shot } from "@solstice/schema";
import { useEffect, useRef, useState } from "react";
import { AssetLoader, assetsNamedBy } from "../engine/AssetLoader.js";
import type { RenderProgress } from "../engine/PathTracer.js";
import { Player } from "../engine/Player.js";
import type { RenderRequestEvent } from "../engine/queue.js";
import { type EngineEvents, type RenderRequest, SandboxEngine } from "../engine/SandboxEngine.js";
import type { CameraMode, WalkRefusal } from "../engine/walking.js";
import { findEntity, translateEntity } from "../lib/entities.js";
import { collidersFor, disposePhysics, physicsFor, physicsReady, sizesFromMap } from "../lib/physics.js";
import {
  editDocument,
  getState,
  select,
  setAlert,
  setAssetSizes,
  setPlayhead,
  setPlaying,
  setRendering,
  setStatus,
  setWebgl,
  useStore,
} from "../state/store.js";
import { bindCameraKeys, blurFocusedControl, type CameraKeys } from "./cameraKeyRules.js";
import { KeysButton } from "./KeysManual.jsx";
import { RenderOverlay } from "./RenderOverlay.jsx";

const REFUSED: Record<WalkRefusal, string> = {
  inside: "The camera is inside something solid",
  "nothing below": "Nothing to stand on below the camera",
  "no room": "No room to stand below the camera",
};

/** Null when the browser gives the canvas no WebGL context. Any other failure is a fault here, and is thrown on. */
function startEngine(canvas: HTMLCanvasElement, events: EngineEvents): SandboxEngine | null {
  try {
    return new SandboxEngine(canvas, events);
  } catch (error) {
    if (error instanceof Error && error.message.includes("Error creating WebGL context")) return null;
    throw error;
  }
}

/** After a queue's first shot the renderer is there, and the footer keeps how far the queue has come. */
const isFirstShot = ({ queue }: RenderRequest): boolean => queue === undefined || queue.index === 1;

export function Viewport() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SandboxEngine | null>(null);
  const playerRef = useRef<Player | null>(null);
  const keysRef = useRef<CameraKeys | null>(null);
  const loaderRef = useRef<AssetLoader | null>(null);
  const assetRequest = useRef({ key: "", latest: 0, applied: 0 });
  const [stats, setStats] = useState({ triangles: 0, instances: 0 });
  const [render, setRender] = useState<RenderProgress | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>("fly");

  const doc = useStore((s) => s.document);
  const revision = useStore((s) => s.revision);
  const selection = useStore((s) => s.selection);
  const showContext = useStore((s) => s.showContext);
  const showColliders = useStore((s) => s.showColliders);
  const showPlan = useStore((s) => s.showPlan);
  const viewMode = useStore((s) => s.viewMode);
  const webgl = useStore((s) => s.webgl);
  const assetSizes = useStore((s) => s.assetSizes);
  const shotId = useStore((s) => s.shotId);
  const framedShot = doc?.shots.find((s) => s.id === shotId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;

    const engine = startEngine(canvas, {
      onSelect: select,
      onTranslate: (id, dx, dz) => {
        const current = getState().document;
        if (current !== null && findEntity(current, id) === null) {
          setAlert(`Nothing named "${id}" to move`);
          return;
        }
        let moved = false;
        const changed = editDocument(
          (draft) => {
            moved = translateEntity(draft, id, dx, dz);
            if (!moved) return false;
          },
          { label: `Move ${id}` },
        );
        // The gizmo has already moved the mesh. With no new document nothing redraws it, so rebuild it here.
        const unchanged = getState().document;
        if (!changed && unchanged !== null)
          engineRef.current?.setDocument(unchanged, { includeContext: getState().showContext });
        if (!moved) setAlert(`${id} cannot be moved by dragging`);
      },
      onStats: setStats,
      onRenderProgress: setRender,
      onRenderLoading: (request) => {
        if (isFirstShot(request)) setStatus("Loading the renderer…");
      },
      onRenderLoaded: (request) => {
        if (isFirstShot(request)) setStatus("Path tracing");
      },
      onCameraMode: setCameraMode,
    });
    if (engine === null) {
      setWebgl(false);
      return;
    }
    engineRef.current = engine;

    const current = getState().document;
    if (current !== null) {
      engine.setDocument(current, { includeContext: getState().showContext });
    }
    const filename = (request: RenderRequest): string => `${request.shot?.id ?? "viewport"}-${Date.now()}.png`;

    /**
     * Write one finished render, and say whether it actually landed.
     *
     * Two paths, and the reason is measured rather than defensive. Chromium
     * gates automatic downloads after the first one from a page, and what that
     * gate does is **not deterministic**. Observed on 2026-09-11, over one page
     * load each: the first `<a download>` landed at once; the second sometimes
     * never arrived and once arrived ninety seconds late; the third onwards
     * never arrived at all. No error, no exception, no console message in any
     * of those cases — while the overlay counted happily to the end. That is
     * the black-render bug's shape again: the interface reporting success for
     * something that did not happen.
     *
     * An hour of GPU must not depend on that. So a queue asks for a directory
     * once, on the button's own click, and writes into it — a write that fails
     * throws, which is the whole point. The anchor stays as the fallback for a
     * single render and for browsers without File System Access, where one
     * download is exactly the case that works.
     */
    const save = async (
      blob: Blob,
      request: RenderRequest,
      directory: FileSystemDirectoryHandle | null,
    ): Promise<boolean> => {
      const name = filename(request);
      if (directory !== null) {
        const handle = await directory.getFileHandle(name, { create: true });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return true;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = name;
      anchor.click();
      URL.revokeObjectURL(url);
      return true;
    };

    const onRenderRequest = (event: Event): void => {
      const detail = (event as CustomEvent<RenderRequestEvent>).detail;
      const queue = Array.isArray(detail.requests) ? detail.requests : [detail.requests];
      const directory = detail.directory ?? null;
      if (queue.length === 0) return;
      if (playerRef.current?.playing) {
        window.dispatchEvent(new CustomEvent("solstice:transport", { detail: { action: "pause" } }));
      }
      if (getState().rendering || engine.isRendering) {
        setStatus("A render is already running");
        return;
      }
      setRendering(true);
      void (async () => {
        let done = 0;
        for (const [index, request] of queue.entries()) {
          let blob: Blob | null;
          try {
            blob = await engine.startRender(
              queue.length === 1 ? request : { ...request, queue: { index: index + 1, total: queue.length } },
            );
          } catch (error) {
            setAlert(`Render failed: ${String(error)}`);
            break;
          }
          if (blob === null) break;
          try {
            await save(blob, request, directory);
          } catch (error) {
            setAlert(`Could not write ${filename(request)}: ${String(error)}`);
            break;
          }
          done += 1;
          setStatus(queue.length === 1 ? "Render downloaded" : `Rendered ${String(done)} of ${String(queue.length)}`);
        }
        if (queue.length > 1 && done < queue.length) {
          setAlert(`Queue stopped after ${String(done)} of ${String(queue.length)}`);
        }
      })().finally(() => {
        setRendering(false);
      });
    };
    const onFrame = (event: Event): void => {
      engine.frameShot((event as CustomEvent<Shot>).detail);
    };
    let switching = false;
    const busy = (): boolean => getState().showPlan || getState().rendering || engine.isRendering;
    const toggleWalk = (): void => {
      if (switching || busy()) return;
      if (engine.cameraMode === "walk") {
        engine.walkOff();
        setStatus("Flying");
        return;
      }
      const { document: current, revision: at, assetSizes } = getState();
      if (current === null) return;
      switching = true;
      if (!physicsReady()) setStatus("Loading the physics engine…");
      void physicsFor({ doc: current, revision: at, sizes: assetSizes })
        .then((world) => {
          if (busy()) {
            setStatus("Stayed in Fly");
            return;
          }
          const refusal = engine.walkOn(world);
          setStatus(refusal === null ? "Walking" : REFUSED[refusal]);
        })
        .catch(() => setStatus("Could not load the physics engine, so walking is unavailable"))
        .finally(() => {
          switching = false;
        });
    };
    const keys = bindCameraKeys(engine, () => getState().showPlan, toggleWalk);
    keysRef.current = keys;
    canvas.addEventListener("pointerdown", blurFocusedControl);
    window.addEventListener("solstice:render", onRenderRequest);
    window.addEventListener("solstice:frame", onFrame);

    return () => {
      setRendering(false);
      keys.unbind();
      keysRef.current = null;
      canvas.removeEventListener("pointerdown", blurFocusedControl);
      window.removeEventListener("solstice:render", onRenderRequest);
      window.removeEventListener("solstice:frame", onFrame);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // The player and the asset sizes serve the timeline and the inspector too, so they run without an engine.
  useEffect(() => {
    let lastMinutes: number | null = null;
    const player = new Player(
      (sample, seconds) => {
        const minutes = sample["solar.minutes"];
        if (minutes !== undefined) {
          engineRef.current?.setSolarMinutes(minutes);
          lastMinutes = minutes;
        }
        setPlayhead(seconds);
      },
      () => {
        setPlaying(false);
        commit();
      },
    );

    const commit = (): void => {
      if (lastMinutes === null) return;
      const time = minutesToClock(lastMinutes);
      const current = getState().document;
      if (current === null || current.solar.time === time) return;
      editDocument(
        (draft) => {
          draft.solar = { ...draft.solar, time };
        },
        { label: `Set the sun to ${time}`, group: "solar" },
      );
    };
    playerRef.current = player;

    const onTransport = (event: Event): void => {
      const detail = (event as CustomEvent<{ action: "play" | "pause" | "seek"; at?: number }>).detail;
      if (detail.action === "play") {
        player.play(detail.at ?? 0);
        setPlaying(true);
        return;
      }
      if (detail.action === "seek") {
        player.seek(detail.at ?? 0);
        setPlayhead(detail.at ?? 0);
        commit();
        return;
      }
      player.stop();
      setPlaying(false);
      commit();
    };
    window.addEventListener("solstice:transport", onTransport);

    const assetLoad = new AbortController();
    loaderRef.current = new AssetLoader({ signal: assetLoad.signal });

    return () => {
      assetLoad.abort();
      loaderRef.current = null;
      assetRequest.current = { key: "", latest: 0, applied: 0 };
      disposePhysics();
      player.dispose();
      playerRef.current = null;
      window.removeEventListener("solstice:transport", onTransport);
    };
  }, []);

  useEffect(() => {
    if (doc !== null) engineRef.current?.setDocument(doc, { includeContext: showContext });
  }, [doc, showContext]);

  useEffect(() => {
    const loader = loaderRef.current;
    if (doc === null || loader === null) return;
    const named = assetsNamedBy(doc);
    // Without an engine nothing is drawn, and only the models have sizes.
    const needs = engineRef.current === null ? { ...named, impostors: [], materials: [] } : named;
    const key = JSON.stringify(needs);
    const request = assetRequest.current;
    if (key === request.key) return;
    request.key = key;
    const id = ++request.latest;
    void loader.load(needs).then((loaded) => {
      if (assetRequest.current !== request || id !== request.latest) return;
      if (loaded.count === request.applied) return;
      request.applied = loaded.count;
      engineRef.current?.setAssets(loaded, { includeContext: getState().showContext });
      setAssetSizes(loaded.sizes);
      if (loaded.sizes.size > 0 && getState().alert === null)
        setStatus(`${loaded.sizes.size} ${loaded.sizes.size === 1 ? "asset" : "assets"} loaded`);
    });
  }, [doc]);

  useEffect(() => {
    playerRef.current?.setAnimation(doc?.animation ?? null);
  }, [doc?.animation]);

  useEffect(() => {
    const engine = engineRef.current;
    if (cameraMode !== "walk" || doc === null || engine === null) return;
    let current = true;
    void physicsFor({ doc, revision, sizes: assetSizes })
      .then((world) => {
        if (current) engine.rebuildWalk(world);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [cameraMode, doc, revision, assetSizes]);

  useEffect(() => {
    if (showPlan) keysRef.current?.release();
  }, [showPlan]);

  useEffect(() => {
    engineRef.current?.select(selection);
  }, [selection]);

  useEffect(() => {
    engineRef.current?.setViewMode(viewMode);
  }, [viewMode]);

  useEffect(() => {
    if (doc === null) return;
    engineRef.current?.setColliderOverlay(showColliders ? collidersFor(doc, sizesFromMap(assetSizes)) : null);
  }, [doc, showColliders, assetSizes]);

  if (!webgl) {
    return (
      <div className="relative flex min-w-0 flex-1 items-center justify-center bg-chrome px-6 text-center text-[11.5px] text-muted">
        <p role="alert">
          This browser cannot draw the 3D view, but the plan, the scene tree and the inspector still work.
        </p>
        <KeysButton className="right-2.5 bottom-2.5" />
      </div>
    );
  }

  return (
    <div className="relative min-w-0 flex-1 bg-viewport">
      <canvas
        ref={canvasRef}
        aria-label="3D view"
        data-camera-view=""
        tabIndex={-1}
        className="block size-full touch-none outline-none"
      />

      <Hud className="top-2.5 left-2.5">
        Perspective · {framedShot?.camera.focalLength ?? 50} mm · {cameraMode === "walk" ? "Walk" : "Fly"}
      </Hud>
      {selection !== null && <Hud className="top-2.5 right-2.5">{selection}</Hud>}
      <Hud className="bottom-2.5 left-2.5">
        {stats.triangles.toLocaleString("en-GB")} tris · {stats.instances.toLocaleString("en-GB")} instances
      </Hud>

      <KeysButton className="right-2.5 bottom-2.5" />

      {render !== null && (
        <RenderOverlay
          progress={render}
          onCancel={() => {
            engineRef.current?.cancelRender();
            setStatus("Render cancelled");
          }}
        />
      )}
    </div>
  );
}

const Hud = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <div
    className={`pointer-events-none absolute flex items-center gap-1.5 rounded-sm border border-line/70 bg-chrome/80 px-2 py-1 font-mono text-[10px] text-muted backdrop-blur-sm ${className}`}
  >
    {children}
  </div>
);
