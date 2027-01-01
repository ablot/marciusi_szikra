export interface RngResult {
  value: number;
  nextState: number;
}

/** Deterministic Mulberry32 PRNG step */
export function nextRng(state: number): RngResult {
  let t = (state + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState: (state + 0x6d2b79f5) | 0 };
}

export function rngInt(state: number, min: number, max: number): RngResult {
  const r = nextRng(state);
  return {
    value: min + Math.floor(r.value * (max - min + 1)),
    nextState: r.nextState,
  };
}
