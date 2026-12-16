import { getTotalCost, type Dataset } from './data.ts'
import { randInt, randomPermutation, type Rng } from './rng.ts'
import type { CrossoverStrategy, DuplicatesStrategy } from './types.ts'

/** A decoded solution: chosen hubs plus each node's hub allocation. */
export interface DecodedSolution {
  /** Indices of the p hub nodes. */
  hubs: number[]
  /**
   * allocations[i] holds the k hubs node i connects to. Hubs connect to
   * themselves k times, mirroring the C++ graph construction.
   */
  allocations: number[][]
}

/**
 * One candidate solution. Direct port of the C++ Chromosome class.
 *
 * Encoding (length n + (n-p)*p): a permutation of all n nodes, where the
 * first p entries are the hubs, followed by one length-p permutation per
 * non-hub node (in ascending node order). Each non-hub sorts the hubs by
 * distance and connects to the k hubs at the modified indices stored in
 * the first k entries of its segment.
 */
export class Chromosome {
  readonly dataset: Dataset
  readonly data: Int32Array
  private cachedCost: number | null = null

  constructor(dataset: Dataset, data?: Int32Array) {
    this.dataset = dataset
    const n = dataset.n
    const p = dataset.p
    const size = n + (n - p) * p
    if (data !== undefined) {
      if (data.length !== size) {
        throw new Error(`Chromosome data must have length ${size}, got ${data.length}`)
      }
      this.data = data
    } else {
      this.data = new Int32Array(size)
    }
  }

  get size(): number {
    return this.data.length
  }

  clone(): Chromosome {
    const copy = new Chromosome(this.dataset, Int32Array.from(this.data))
    copy.cachedCost = this.cachedCost
    return copy
  }

  /** Fill every segment with a random permutation. Mirrors generateRandom. */
  static random(rng: Rng, dataset: Dataset): Chromosome {
    const c = new Chromosome(dataset)
    const n = dataset.n
    const p = dataset.p
    c.data.set(randomPermutation(rng, n), 0)
    for (let i = 0; i < n - p; i++) {
      c.data.set(randomPermutation(rng, p), n + i * p)
    }
    return c
  }

  /** Inclusive [start, end] bounds of the segment containing pos. Mirrors getRange. */
  getRange(pos: number): [number, number] {
    const n = this.dataset.n
    const p = this.dataset.p
    if (pos < n) {
      return [0, n - 1]
    }
    const start = n + Math.floor((pos - n) / p) * p
    return [start, start + p - 1]
  }

  /**
   * Swap two values across the used/unused boundary of one segment, so the
   * decoded graph always changes. Mirrors Chromosome::mutate, with two fixes:
   * the cached cost is invalidated (the original kept charging the
   * pre-mutation cost after mutating), and degenerate segments (k == p, or
   * p == n) fall back to swapping any two distinct positions instead of
   * crashing on an empty range.
   */
  mutate(rng: Rng): void {
    const { p, k } = this.dataset
    const a = randInt(rng, this.size)
    let [first, second] = this.getRange(a)

    if (first === 0) {
      if (a < p) {
        first = p
      } else {
        second = p - 1
      }
    } else {
      if (a < first + k) {
        first += k
      } else {
        second = first + k - 1
      }
    }

    let b: number
    if (first > second) {
      // Degenerate segment: every swap is a no-op semantically, so just
      // swap any two distinct positions to keep the mechanics uniform.
      const [segStart, segEnd] = this.getRange(a)
      if (segEnd - segStart < 1) {
        return
      }
      do {
        b = segStart + randInt(rng, segEnd - segStart + 1)
      } while (b === a)
    } else {
      do {
        b = first + randInt(rng, second - first + 1)
      } while (b === a)
    }

    const tmp = this.data[a]
    this.data[a] = this.data[b]
    this.data[b] = tmp
    this.cachedCost = null
  }

  /** Decode the chromosome into hubs + allocations. Factored out of getCost. */
  decode(): DecodedSolution {
    const { n, p, k, distances } = this.dataset
    const hubSet = new Set<number>()
    for (let i = 0; i < p; i++) {
      hubSet.add(this.data[i])
    }
    const hubs = [...hubSet].sort((x, y) => x - y)

    const allocations: number[][] = []
    let ptr = 0
    for (let i = 0; i < n; i++) {
      if (hubSet.has(i)) {
        allocations.push(new Array<number>(k).fill(i))
      } else {
        // Modified numbering: hubs sorted by distance to i (stable, so
        // ties keep ascending hub order like the C++ selection sort).
        const byDistance = [...hubs].sort((x, y) => distances[x][i] - distances[y][i])
        const row: number[] = []
        for (let j = 0; j < k; j++) {
          row.push(byDistance[this.data[n + ptr * p + j]])
        }
        allocations.push(row)
        ptr++
      }
    }
    return { hubs, allocations }
  }

  /**
   * Total transport cost: for every ordered node pair, the cheapest hub
   * path over its k x k hub combinations. Mirrors Chromosome::getCost,
   * including memoization (now correctly invalidated by mutate()).
   */
  getCost(): number {
    if (this.cachedCost !== null) {
      return this.cachedCost
    }
    const { n, k } = this.dataset
    const { allocations } = this.decode()
    let cost = 0
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        let best = Number.POSITIVE_INFINITY
        for (let ia = 0; ia < k; ia++) {
          for (let ja = 0; ja < k; ja++) {
            const c = getTotalCost(this.dataset, i, allocations[i][ia], allocations[j][ja], j)
            if (c < best) {
              best = c
            }
          }
        }
        if (best !== Number.POSITIVE_INFINITY) {
          cost += best
        }
      }
    }
    this.cachedCost = cost
    return cost
  }

  /** Every segment must hold distinct values. Mirrors sanityCheck. */
  sanityCheck(): boolean {
    const { n, p } = this.dataset
    const seen = new Set<number>()
    for (let i = 0; i < n; i++) {
      if (seen.has(this.data[i])) {
        return false
      }
      seen.add(this.data[i])
    }
    for (let i = 0; i < n - p; i++) {
      seen.clear()
      for (let j = n + i * p; j < n + (i + 1) * p; j++) {
        if (seen.has(this.data[j])) {
          return false
        }
        seen.add(this.data[j])
      }
    }
    return true
  }

  /**
   * Cross two parents into two children, then repair duplicates in the
   * affected segments. Mirrors Chromosome::crossover. Like main.cpp, a
   * one-point crossover always uses regular duplicate fixing.
   */
  static crossover(
    rng: Rng,
    a: Chromosome,
    b: Chromosome,
    crossover: CrossoverStrategy,
    duplicates: DuplicatesStrategy,
  ): [Chromosome, Chromosome] {
    const first = new Chromosome(a.dataset)
    const second = new Chromosome(a.dataset)

    if (crossover === 'one-point') {
      const pos = randInt(rng, a.size - 1) + 1
      for (let i = 0; i < pos; i++) {
        first.data[i] = a.data[i]
        second.data[i] = b.data[i]
      }
      for (let i = pos; i < a.size; i++) {
        first.data[i] = b.data[i]
        second.data[i] = a.data[i]
      }
      // Note: the thesis text describes marking the *later* occurrence as
      // the duplicate, but the code marks the earlier one (index j below) —
      // i.e. it keeps the swapped-in tail intact rather than the head. The
      // port mirrors the code; both variants are valid repairs.
      fixDuplicatesRegular(first, second, pos, a.getRange(pos))
    } else {
      let posA = 0
      let posB = 0
      do {
        posA = randInt(rng, a.size)
        posB = randInt(rng, a.size)
      } while (posA === 0 && posB === a.size - 1)
      if (posB < posA) {
        ;[posA, posB] = [posB, posA]
      }

      for (let i = 0; i < posA; i++) {
        first.data[i] = a.data[i]
        second.data[i] = b.data[i]
      }
      for (let i = posA; i <= posB; i++) {
        first.data[i] = b.data[i]
        second.data[i] = a.data[i]
      }
      for (let i = posB + 1; i < a.size; i++) {
        first.data[i] = a.data[i]
        second.data[i] = b.data[i]
      }

      const rangeA = a.getRange(posA)
      const rangeB = a.getRange(posB)
      if (duplicates === 'regular') {
        if (rangeA[0] === rangeB[0]) {
          fixDuplicatesRegular(first, second, posA, rangeA)
        } else {
          fixDuplicatesRegular(first, second, posA, rangeA)
          fixDuplicatesRegular(first, second, posB + 1, rangeB)
        }
      } else {
        if (rangeA[0] === rangeB[0]) {
          fixDuplicatesPartially(first, second, posA, posB, rangeA)
        } else {
          fixDuplicatesPartially(first, second, posA, rangeA[1], rangeA)
          fixDuplicatesPartially(first, second, rangeB[0], posB, rangeB)
        }
      }
    }

    return [first, second]
  }
}

/**
 * Regular duplicate fix: within one segment, find values occurring twice
 * and swap the marked occurrences between the two children pairwise.
 * Mirrors fixDuplicatesRegular.
 */
function fixDuplicatesRegular(
  first: Chromosome,
  second: Chromosome,
  pos: number,
  range: [number, number],
): void {
  const [start, end] = range
  const swapA: number[] = []
  const swapB: number[] = []
  for (let i = pos; i <= end; i++) {
    for (let j = start; j < i; j++) {
      if (first.data[i] === first.data[j]) {
        swapA.push(j)
      }
      if (second.data[i] === second.data[j]) {
        swapB.push(j)
      }
    }
  }
  for (let t = 0; t < swapA.length; t++) {
    const tmp = first.data[swapA[t]]
    first.data[swapA[t]] = second.data[swapB[t]]
    second.data[swapB[t]] = tmp
  }
}

/**
 * Partially-matched duplicate fix: same pairwise swap, but the occurrence
 * outside the swapped interval counts as the duplicate, so the newly
 * introduced middle section is never touched. Mirrors
 * fixDuplicatesPartially.
 */
function fixDuplicatesPartially(
  first: Chromosome,
  second: Chromosome,
  posA: number,
  posB: number,
  range: [number, number],
): void {
  const [start, end] = range
  const swapA: number[] = []
  const swapB: number[] = []
  for (let i = start; i <= end; i++) {
    for (let j = start; j < i; j++) {
      if (first.data[i] === first.data[j]) {
        swapA.push(posA <= i && i <= posB ? j : i)
      }
      if (second.data[i] === second.data[j]) {
        swapB.push(posA <= i && i <= posB ? j : i)
      }
    }
  }
  for (let t = 0; t < swapA.length; t++) {
    const tmp = first.data[swapA[t]]
    first.data[swapA[t]] = second.data[swapB[t]]
    second.data[swapB[t]] = tmp
  }
}
