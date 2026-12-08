import type { SunVector } from "./vector.js";

export interface SkyMapOptions {
  sunDirection: SunVector;
  sunColor: { r: number; g: number; b: number };
  turbidity: number;
  width?: number;
  height?: number;
  groundColor?: { r: number; g: number; b: number };
}

export interface SkyMap {
  width: number;
  height: number;
  data: Float32Array;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export interface SkyGradient {
  zenith: { r: number; g: number; b: number };
  horizon: { r: number; g: number; b: number };
  day: number;
}

export function skyGradient(sunY: number, turbidity: number): SkyGradient {
  const haze = clamp01((turbidity - 2) / 8);
  const day = clamp01(sunY * 2.2);
  return {
    zenith: { r: 0.06 + 0.16 * day, g: 0.11 + 0.26 * day, b: 0.24 + 0.46 * day },
    horizon: {
      r: mix(0.1, 0.62, day) + 0.18 * haze,
      g: mix(0.11, 0.68, day) + 0.16 * haze,
      b: mix(0.16, 0.82, day) + 0.12 * haze,
    },
    day,
  };
}

export function skyRadianceMap(options: SkyMapOptions): SkyMap {
  const width = options.width ?? 256;
  const height = options.height ?? 128;
  const { sunDirection: sun, sunColor, turbidity } = options;
  const ground = options.groundColor ?? { r: 0.16, g: 0.14, b: 0.11 };

  const haze = clamp01((turbidity - 2) / 8);
  const discPower = mix(900, 180, haze);
  const glowPower = mix(28, 6, haze);

  const { day, zenith, horizon } = skyGradient(sun.y, turbidity);

  const data = new Float32Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const elevation = (v - 0.5) * Math.PI;
    const dy = Math.sin(elevation);
    const horizontal = Math.cos(elevation);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const phi = (u - 0.5) * 2 * Math.PI;
      const dx = Math.cos(phi) * horizontal;
      const dz = Math.sin(phi) * horizontal;

      const i = (y * width + x) * 4;
      let r: number;
      let g: number;
      let b: number;

      if (dy < 0) {
        const depth = clamp01(-dy * 2);
        const lit = 0.35 + 0.65 * day;
        r = ground.r * lit * (1 - depth * 0.6);
        g = ground.g * lit * (1 - depth * 0.6);
        b = ground.b * lit * (1 - depth * 0.6);
      } else {
        const t = clamp01(dy) ** 0.55;
        r = mix(horizon.r, zenith.r, t);
        g = mix(horizon.g, zenith.g, t);
        b = mix(horizon.b, zenith.b, t);

        const alignment = clamp01(dx * sun.x + dy * sun.y + dz * sun.z);
        if (sun.y > 0) {
          const disc = alignment ** discPower * 120;
          const glow = alignment ** glowPower * 1.4;
          r += sunColor.r * (disc + glow);
          g += sunColor.g * (disc + glow);
          b += sunColor.b * (disc + glow);
        }
      }

      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 1;
    }
  }

  return { width, height, data };
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const value = hex.replace("#", "");
  return {
    r: Number.parseInt(value.slice(0, 2), 16) / 255,
    g: Number.parseInt(value.slice(2, 4), 16) / 255,
    b: Number.parseInt(value.slice(4, 6), 16) / 255,
  };
}
