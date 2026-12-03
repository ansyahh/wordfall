// Seeded random numbers. The game is deterministic for a given seed: every
// random choice in game logic goes through these functions, never through
// Math.random, and the rng state lives on the game object so a game state can
// be snapshotted and compared.

// mulberry32, kept as a plain object so JSON.stringify(game) stays meaningful.
export function makeRng(seed) {
  return { s: (seed >>> 0) || 1 };
}

export function next(rng) {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextInt(rng, n) {
  return Math.floor(next(rng) * n);
}

export function pick(rng, arr) {
  return arr[nextInt(rng, arr.length)];
}

export function range(rng, lo, hi) {
  return lo + next(rng) * (hi - lo);
}
