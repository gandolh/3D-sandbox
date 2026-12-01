const WARMUP = 4;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < WARMUP; i++) next();
  return next;
}

export const randomBetween = (rng: () => number, min: number, max: number): number => min + rng() * (max - min);

export const pick = <T>(rng: () => number, items: readonly T[]): T => {
  if (items.length === 0) throw new Error("pick: empty list");
  return itemAt(items, Math.min(items.length - 1, Math.floor(rng() * items.length)));
};
import { itemAt } from "../item-at.js";
