export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** 0 → 1 as v goes from a to b, clamped. */
export const range = (v: number, a: number, b: number) =>
  b <= a ? (v >= b ? 1 : 0) : clamp((v - a) / (b - a), 0, 1);

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Always-positive modulo. */
export const mod = (n: number, m: number) => ((n % m) + m) % m;

export const smooth = (t: number) => t * t * (3 - 2 * t);

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const easeOutBack = (t: number) => {
  const c = 1.6;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

/**
 * Step response of a critically damped spring, normalised to land exactly on 1
 * at t = 1. Starts from rest, speeds up, then eases out: the same feel as the
 * scroll travel, used for every camera move.
 */
export const SPRING_K = 5.8;
const SPRING_END = 1 - (1 + SPRING_K) * Math.exp(-SPRING_K);
export const springEase = (t: number) =>
  t <= 0 ? 0 : t >= 1 ? 1 : (1 - (1 + SPRING_K * t) * Math.exp(-SPRING_K * t)) / SPRING_END;
