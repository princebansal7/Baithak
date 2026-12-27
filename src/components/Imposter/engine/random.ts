/**
 * Randomness for Imposter. Everything that shuffles or picks takes an `Rng`, so tests can
 * pass a seeded one and get the same game every time.
 */
export type Rng = () => number; // a float in [0, 1)

/**
 * Uses crypto.getRandomValues when the browser has it (every modern one does).
 * Falls back to Math.random, which is fine for a party game but not unpredictable.
 */
export const secureRandom: Rng = () => {
  const c = globalThis.crypto;
  if (c && typeof c.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return buf[0] / 4294967296;
  }
  return Math.random();
};

/** mulberry32: a small seeded generator for deterministic tests. */
export function seededRandom(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomInt = (n: number, rng: Rng): number => Math.floor(rng() * n);

/** Unbiased Fisher–Yates shuffle. Returns a new array. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rng);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick<T>(items: readonly T[], rng: Rng): T {
  if (!items.length) throw new Error('pick() needs at least one item');
  return items[randomInt(items.length, rng)];
}

export const newId = (rng: Rng = secureRandom): string =>
  `${Date.now().toString(36)}-${Math.floor(rng() * 2 ** 32).toString(36)}`;
