import type { PathTraceSession, RenderProgress } from "./PathTracer.js";

export type RenderInProgress = Pick<
  PathTraceSession,
  "start" | "whenCancelled" | "complete" | "isCancelled" | "toBlob"
>;

const POLL_MS = 120;

/** The image of a render, or null as soon as the render is cancelled, however far its preparation has come. */
export async function renderedImage(
  session: RenderInProgress,
  onProgress: (progress: RenderProgress) => void,
): Promise<Blob | null> {
  await Promise.race([session.start(onProgress), session.whenCancelled]);
  await new Promise<void>((resolve) => {
    const poll = (): void => {
      if (session.complete) resolve();
      else setTimeout(poll, POLL_MS);
    };
    poll();
  });
  return session.isCancelled ? null : session.toBlob();
}
