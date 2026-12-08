import type { SceneDocument, Site, SolarTime } from "@solstice/schema";
import { getPosition, getTimes } from "suncalc";

export * from "./timezone.js";
export * from "./vector.js";

import { localToUtc, utcToLocalClock } from "./timezone.js";
import type { SunVector } from "./vector.js";

export interface SunPosition {
  instant: Date;
  altitude: number;
  azimuth: number;
  sceneAzimuth: number;
  direction: SunVector;
  isDaylight: boolean;
}

export interface DayBounds {
  sunrise: Date | null;
  sunset: Date | null;
  solarNoon: Date;
  goldenHourEnd: Date | null;
  goldenHourStart: Date | null;
  alwaysUp: boolean;
  alwaysDown: boolean;
  labels: {
    sunrise: string;
    sunset: string;
    solarNoon: string;
  };
}

const norm360 = (deg: number): number => ((deg % 360) + 360) % 360;

export function sunPosition(site: Site, solar: SolarTime): SunPosition {
  const instant = localToUtc(solar.date, solar.time, site.timezone);
  const raw = getPosition(instant, site.latitude, site.longitude);

  const altitude = raw.altitude;
  const azimuth = norm360(raw.azimuth);
  const sceneAzimuth = norm360(azimuth - site.northOffset);

  return {
    instant,
    altitude,
    azimuth,
    sceneAzimuth,
    direction: directionFrom(altitude, sceneAzimuth),
    isDaylight: altitude > 0,
  };
}

export function directionFrom(altitude: number, sceneAzimuth: number): SunVector {
  const alt = (altitude * Math.PI) / 180;
  const az = (sceneAzimuth * Math.PI) / 180;
  const horizontal = Math.cos(alt);
  return {
    x: horizontal * Math.sin(az),
    y: Math.sin(alt),
    z: -horizontal * Math.cos(az),
  };
}

export function dayBounds(site: Site, solar: SolarTime): DayBounds {
  const noonish = localToUtc(solar.date, "12:00", site.timezone);
  const times = getTimes(noonish, site.latitude, site.longitude);
  const clock = (d: Date | null): string => (d === null ? "—" : utcToLocalClock(d, site.timezone));

  return {
    sunrise: times.sunrise,
    sunset: times.sunset,
    solarNoon: times.solarNoon,
    goldenHourEnd: times.goldenHourEnd,
    goldenHourStart: times.goldenHour,
    alwaysUp: times.alwaysUp === true,
    alwaysDown: times.alwaysDown === true,
    labels: {
      sunrise: clock(times.sunrise),
      sunset: clock(times.sunset),
      solarNoon: clock(times.solarNoon),
    },
  };
}

export interface SunLighting {
  color: string;
  intensity: number;
  ambientIntensity: number;
  sky: { turbidity: number; rayleigh: number; elevation: number; azimuth: number };
}

export function sunLighting(position: SunPosition): SunLighting {
  const altitude = position.altitude;
  const t = Math.max(0, Math.min(1, altitude / 60));

  const warm = { r: 1.0, g: 0.55, b: 0.28 };
  const neutral = { r: 1.0, g: 0.97, b: 0.93 };
  const mix = (a: number, b: number) => a + (b - a) * t;
  const to255 = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);
  const hex = `#${[to255(mix(warm.r, neutral.r)), to255(mix(warm.g, neutral.g)), to255(mix(warm.b, neutral.b))]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;

  const intensity = altitude <= 0 ? 0 : Math.min(3.2, 0.35 + 3.0 * Math.sin((altitude * Math.PI) / 180));
  const ambientIntensity = altitude <= -6 ? 0.05 : 0.15 + 0.45 * Math.max(0, t);

  return {
    color: hex,
    intensity,
    ambientIntensity,
    sky: {
      turbidity: 2 + 6 * (1 - t),
      rayleigh: 1 + 2 * (1 - t),
      elevation: altitude,
      azimuth: position.sceneAzimuth,
    },
  };
}

export function resolveSolar(doc: SceneDocument, override?: SolarTime) {
  const solar = override ?? doc.solar;
  const position = sunPosition(doc.site, solar);
  return {
    solar,
    position,
    bounds: dayBounds(doc.site, solar),
    lighting: sunLighting(position),
  };
}
export * from "./sky-map.js";
