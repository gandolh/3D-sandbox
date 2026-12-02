import { minutesToClock } from "@solstice/animation";
import type { Shot } from "@solstice/schema";
import { useEffect, useRef, useState } from "react";
import { loadAssets } from "../engine/AssetLoader.js";
import type { RenderProgress } from "../engine/PathTracer.js";
import { Player } from "../engine/Player.js";
import type { RenderRequestEvent } from "../engine/queue.js";
import { FLY_CODES, startsFly } from "../engine/cameraKeys.js";
import { type RenderRequest, SandboxEngine } from "../engine/SandboxEngine.js";
import { findEntity, translateEntity } from "../lib/entities.js";
import { collidersFor, disposePhysics, sizesFromMap } from "../lib/physics.js";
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
  useStore,
} from "../state/store.js";
import { RenderOverlay } from "./RenderOverlay.jsx";
import { editsText } from "./useUndoKeys.js";

export function Viewport() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SandboxEngine | null>(null);
  const playerRef = useRef<Player | null>(null);
  const [stats, setStats] = useState({ triangles: 0, instances: 0 });
  const [render, setRender] = useState<RenderProgress | null>(null);

  const doc = useStore((s) => s.document);
  const selection = useStore((s) => s.selection);
  const showContext = useStore((s) => s.showContext);
  const showColliders = useStore((s) => s.showColliders);
  const showPlan = useStore((s) => s.showPlan);
  const viewMode = useStore((s) => s.viewMode);
  const assetSizes = useStore((s) => s.assetSizes);
  const shotId = useStore((s) => s.shotId);
  const framedShot = doc?.shots.find((s) => s.id === shotId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;

    const engine = new SandboxEngine(canvas, {
      onSelect: select,
      onTranslate: (id, dx, dz) => {
        const current = getState().document;
        if (current !== null && findEntity(current, id) === null) {
          setAlert(`Nothing named "${id}" to move`);
          return;
        }
        let moved = false;
        editDocument(
          (draft) => {
            moved = translateEntity(draft, id, dx, dz);
          },
          { label: `Move ${id}` },
        );
        if (!moved) setAlert(`${id} cannot be moved by dragging`);
      },
      onStats: setStats,
      onRenderProgress: setRender,
      onRenderLoading: () => setStatus("Loading the renderer…"),
    });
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
      if (player.playing) {
        player.stop();
        setPlaying(false);
        commit();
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
    const onKeyDown = (event: KeyboardEvent): void => {
      const context = { editsText: editsText(event.target), takesSpace: false, planOpen: getState().showPlan };
      if (!startsFly(event, context)) return;
      engine.setFlyKey(event.code, true);
    };
    const onKeyUp = (event: KeyboardEvent): void => {
      if (FLY_CODES.has(event.code)) engine.setFlyKey(event.code, false);
    };
    const onStopFlying = (): void => engine.clearFlyKeys();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onStopFlying);
    document.addEventListener("visibilitychange", onStopFlying);
    window.addEventListener("solstice:render", onRenderRequest);
    window.addEventListener("solstice:frame", onFrame);

    let lastMinutes: number | null = null;
    const player = new Player(
      (sample, seconds) => {
        const minutes = sample["solar.minutes"];
        if (minutes !== undefined) {
          engine.setSolarMinutes(minutes);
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
    void loadAssets(assetLoad.signal).then((loaded) => {
      if (assetLoad.signal.aborted) return;
      engine.setAssets(loaded, { includeContext: getState().showContext });
      setAssetSizes(loaded.sizes);
      if (loaded.sizes.size > 0) setStatus(`${loaded.sizes.size} model(s) loaded`);
    });

    return () => {
      assetLoad.abort();
      disposePhysics();
      setRendering(false);
      player.dispose();
      playerRef.current = null;
      window.removeEventListener("solstice:transport", onTransport);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onStopFlying);
      document.removeEventListener("visibilitychange", onStopFlying);
      window.removeEventListener("solstice:render", onRenderRequest);
      window.removeEventListener("solstice:frame", onFrame);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (doc !== null) engineRef.current?.setDocument(doc, { includeContext: showContext });
  }, [doc, showContext]);

  useEffect(() => {
    playerRef.current?.setAnimation(doc?.animation ?? null);
  }, [doc?.animation]);

  useEffect(() => {
    if (showPlan) engineRef.current?.clearFlyKeys();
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

  return (
    <div className="relative min-w-0 flex-1 bg-viewport">
      <canvas ref={canvasRef} className="block size-full" />

      <Hud className="top-2.5 left-2.5">
        <span className="size-1.5 rounded-full bg-accent" />
        Perspective · {framedShot?.camera.focalLength ?? 50} mm
      </Hud>
      {selection !== null && <Hud className="top-2.5 right-2.5">{selection}</Hud>}
      <Hud className="bottom-2.5 left-2.5">
        {stats.triangles.toLocaleString("en-GB")} tris · {stats.instances.toLocaleString("en-GB")} instances
      </Hud>

      {render !== null && <RenderOverlay progress={render} onCancel={() => engineRef.current?.cancelRender()} />}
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
