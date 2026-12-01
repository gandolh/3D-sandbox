export type M = number;
export type Deg = number;

export const degToRad = (d: Deg): number => (d * Math.PI) / 180;
export const radToDeg = (r: number): Deg => (r * 180) / Math.PI;

export const mToMm = (m: M): number => m * 1000;
export const mmToM = (mm: number): M => mm / 1000;
