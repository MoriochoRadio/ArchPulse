export interface DeterministicPrng {
  /** Returns a deterministic float in [0, 1) */
  next: () => number;
  /** Returns a deterministic float in [min, max) */
  range: (min: number, max: number) => number;
}

/**
 * Mulberry32 deterministic 32-bit PRNG (ADR-002, NFR-003).
 * Never uses Math.random().
 */
export function createPrng(seed: number): DeterministicPrng {
  let state = (Math.trunc(seed) | 0) >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const range = (min: number, max: number): number => min + next() * (max - min);

  return { next, range };
}
