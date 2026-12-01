import { itemAt } from "@solstice/schema";
import type { Animation, Easing, Track } from "@solstice/schema";

const EASINGS: Record<Easing, (t: number) => number> = {
  linear: (t) => t,
  in: (t) => t * t,
  out: (t) => t * (2 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
};

export function ease(kind: Easing, t: number): number {
  return EASINGS[kind](Math.min(1, Math.max(0, t)));
}

export function evaluateTrack(track: Track, t: number): number {
  const keys = [...track.keyframes].sort((a, b) => a.at - b.at);
  const first = itemAt(keys, 0);
  const last = itemAt(keys, keys.length - 1);

  if (t <= first.at) return first.value;
  if (t >= last.at) return last.value;

  for (let i = 1; i < keys.length; i++) {
    const from = itemAt(keys, i - 1);
    const to = itemAt(keys, i);
    if (t > to.at) continue;
    const span = to.at - from.at;
    if (span <= 0) return to.value;
    const k = ease(to.easing, (t - from.at) / span);
    return from.value + (to.value - from.value) * k;
  }
  return last.value;
}

export type Sample = Partial<Record<Track["target"], number>>;

export function evaluate(animation: Animation, t: number): Sample {
  const clock = animation.loop && animation.duration > 0 ? mod(t, animation.duration) : t;
  const out: Sample = {};
  for (const track of animation.tracks) out[track.target] = evaluateTrack(track, clock);
  return out;
}

export function mod(t: number, span: number): number {
  return ((t % span) + span) % span;
}

export function minutesToClock(minutes: number): string {
  const clamped = Math.min(24 * 60 - 1, Math.max(0, Math.round(minutes)));
  const h = String(Math.floor(clamped / 60)).padStart(2, "0");
  const m = String(clamped % 60).padStart(2, "0");
  return `${h}:${m}`;
}

export function clockToMinutes(clock: string): number {
  const [h, m] = clock.split(":");
  return Number(h) * 60 + Number(m);
}
