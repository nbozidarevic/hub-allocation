/**
 * Seeded RNG. The C++ code used rand()/srand(time), which made runs
 * unreproducible; the port takes an explicit generator everywhere so runs
 * (and tests) can be repeated exactly by fixing the seed.
 */

export type Rng = () => number

/** Mulberry32: small, fast, deterministic. Returns values in [0, 1). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Uniform integer in [0, n). Mirrors `rand() % n` (without modulo bias). */
export function randInt(rng: Rng, n: number): number {
  return Math.floor(rng() * n)
}

/** Uniform double in [0, max). Mirrors GeneticAlgorithm::randDouble. */
export function randDouble(rng: Rng, max: number): number {
  return rng() * max
}

/** Fisher-Yates shuffle of [0, len), mirroring Chromosome::randomPermutation. */
export function randomPermutation(rng: Rng, len: number): Int32Array {
  const data = new Int32Array(len)
  for (let i = 0; i < len; i++) {
    data[i] = i
  }
  for (let i = len - 1; i > 0; i--) {
    const j = randInt(rng, i + 1)
    const tmp = data[i]
    data[i] = data[j]
    data[j] = tmp
  }
  return data
}
