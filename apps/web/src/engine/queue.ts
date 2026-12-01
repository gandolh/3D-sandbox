import type { Shot } from "@solstice/schema";
import type { RenderRequest } from "./SandboxEngine.js";

export const MEASURED_SAMPLES_PER_SECOND = 0.69;
const MEASURED_PIXELS = 1920 * 1080;

export interface QueueEstimate {
  shots: number;
  samples: number;
  seconds: number;
}

export function renderQueue(shots: readonly Shot[]): RenderRequest[] {
  return shots.map((shot) => ({ ...shot.render, shot }));
}

export function estimateQueue(requests: readonly RenderRequest[]): QueueEstimate {
  let samples = 0;
  let seconds = 0;
  for (const request of requests) {
    const pixels = request.width * request.height;
    const rate = pixels > 0 ? MEASURED_SAMPLES_PER_SECOND * (MEASURED_PIXELS / pixels) : MEASURED_SAMPLES_PER_SECOND;
    samples += request.samples;
    seconds += request.samples / rate;
  }
  return { shots: requests.length, samples, seconds };
}

export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  if (total < 90) return `${total} s`;
  const minutes = Math.round(total / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export interface RenderRequestEvent {
  requests: RenderRequest | RenderRequest[];
  directory?: FileSystemDirectoryHandle | null;
}

export async function pickRenderDirectory(): Promise<FileSystemDirectoryHandle | null> {
  const picker = window.showDirectoryPicker;
  if (picker === undefined) return null;
  return picker({ id: "solstice-renders", mode: "readwrite" });
}
