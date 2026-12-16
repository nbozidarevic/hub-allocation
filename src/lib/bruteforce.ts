import { getTotalCost, type Dataset } from './data.ts'

export interface BruteforceSolution {
  cost: number
  /** Hub node indices, ascending. */
  hubs: number[]
  /** allocations[i] holds the k hubs node i connects to. */
  allocations: number[][]
}

export interface BruteforceResult extends BruteforceSolution {
  /** Number of configurations evaluated. */
  evaluated: number
  elapsedMs: number
}

/**
 * Exact binomial coefficient C(n, k) as a float (magnitudes only matter).
 */
export function combinations(n: number, k: number): number {
  if (k < 0 || k > n) {
    return 0
  }
  const c = Math.min(k, n - k)
  let result = 1
  for (let i = 1; i <= c; i++) {
    result = (result * (n - c + i)) / i
  }
  return Math.round(result)
}

/**
 * Total configurations the bruteforce search enumerates:
 * C(n,p) hub choices times C(p,k) allocations per non-hub node.
 */
export function countConfigurations(n: number, p: number, k: number): number {
  return combinations(n, p) * Math.pow(combinations(p, k), n - p)
}

/** Ascending hub combinations in lexicographic order (same order as chooseValue). */
export function* hubCombinations(n: number, p: number): Generator<number[]> {
  const combo = Array.from({ length: p }, (_, i) => i)
  for (;;) {
    yield [...combo]
    let i = p - 1
    while (i >= 0 && combo[i] === n - p + i) {
      i--
    }
    if (i < 0) {
      return
    }
    combo[i]++
    for (let j = i + 1; j < p; j++) {
      combo[j] = combo[j - 1] + 1
    }
  }
}

/**
 * Exhaustive search. Direct port of the C++ Bruteforce class: hub sets are
 * enumerated as increasing combinations, and each non-hub's k hubs as an
 * increasing combination of the chosen hubs. One inefficiency is fixed:
 * the "remaining hubs suffice" pruning used the global slot index instead
 * of the within-group index, so it never fired past the first group; the
 * port prunes every group (same solutions, less wasted work).
 */
export class Bruteforce {
  readonly dataset: Dataset
  private readonly size: number
  private current: Int32Array
  private hubs: Int32Array
  private best: Int32Array
  private bestCost = Number.POSITIVE_INFINITY
  private evaluated = 0
  private onProgress: ((evaluated: number) => void) | null = null
  private signal: AbortSignal | null = null

  constructor(dataset: Dataset) {
    this.dataset = dataset
    const { n, p, k } = dataset
    this.size = p + k * (n - p)
    this.current = new Int32Array(this.size)
    this.hubs = new Int32Array(p)
    this.best = new Int32Array(this.size)
  }

  run(options?: {
    onProgress?: (evaluated: number) => void
    signal?: AbortSignal
  }): BruteforceResult {
    const t0 = performance.now()
    this.onProgress = options?.onProgress ?? null
    this.signal = options?.signal ?? null
    this.bestCost = Number.POSITIVE_INFINITY
    this.evaluated = 0
    this.chooseValue(0)
    const { hubs, allocations } = this.decode(this.best)
    return {
      cost: this.bestCost,
      hubs,
      allocations,
      evaluated: this.evaluated,
      elapsedMs: performance.now() - t0,
    }
  }

  /**
   * Same search as run(), but yields to the event loop after every hub
   * combination so demos can show progress and cancel. Enumeration order
   * and results are identical.
   */
  async runChunked(options?: {
    onProgress?: (evaluated: number, total: number) => void
    signal?: AbortSignal
  }): Promise<BruteforceResult> {
    const t0 = performance.now()
    const { n, p, k } = this.dataset
    this.onProgress = null
    this.signal = options?.signal ?? null
    this.bestCost = Number.POSITIVE_INFINITY
    this.evaluated = 0
    const total = countConfigurations(n, p, k)
    for (const hubs of hubCombinations(n, p)) {
      this.checkAborted()
      for (let i = 0; i < p; i++) {
        this.current[i] = hubs[i]
        this.hubs[i] = hubs[i]
      }
      this.chooseAllocations(p)
      options?.onProgress?.(this.evaluated, total)
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    const { hubs, allocations } = this.decode(this.best)
    return {
      cost: this.bestCost,
      hubs,
      allocations,
      evaluated: this.evaluated,
      elapsedMs: performance.now() - t0,
    }
  }

  private checkAborted(): void {
    if (this.signal?.aborted === true) {
      throw new DOMException('Aborted', 'AbortError')
    }
  }

  private chooseValue(pos: number): void {
    this.checkAborted()
    const { n, p } = this.dataset
    if (pos === p) {
      for (let i = 0; i < p; i++) {
        this.hubs[i] = this.current[i]
      }
      this.chooseAllocations(p)
      return
    }
    const prev = pos === 0 ? 0 : this.current[pos - 1] + 1
    for (let i = prev; i < n - p + pos + 1; i++) {
      this.current[pos] = i
      this.chooseValue(pos + 1)
    }
  }

  private chooseAllocations(pos: number): void {
    this.checkAborted()
    const { p, k } = this.dataset
    if (pos === this.size) {
      this.checkSolution()
      return
    }
    const innerPos = pos - p
    const withinGroup = innerPos % k
    const prev = withinGroup === 0 ? -1 : this.current[pos - 1]
    for (let i = 0; i < p; i++) {
      if (this.hubs[i] <= prev) {
        continue
      }
      if (p - i - 1 < k - withinGroup - 1) {
        break
      }
      this.current[pos] = this.hubs[i]
      this.chooseAllocations(pos + 1)
    }
  }

  private checkSolution(): void {
    const { n, k } = this.dataset
    const { allocations } = this.decode(this.current)
    let price = 0
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        let best = Number.POSITIVE_INFINITY
        for (let ih = 0; ih < k; ih++) {
          for (let jh = 0; jh < k; jh++) {
            const c = getTotalCost(this.dataset, i, allocations[i][ih], allocations[j][jh], j)
            if (c < best) {
              best = c
            }
          }
        }
        if (best !== Number.POSITIVE_INFINITY) {
          price += best
        }
      }
    }
    this.evaluated++
    if (this.evaluated % 4096 === 0) {
      this.onProgress?.(this.evaluated)
    }
    if (price < this.bestCost) {
      this.bestCost = price
      this.best.set(this.current)
    }
  }

  /** Rebuild hubs + allocations from a flat solution array. */
  private decode(solution: Int32Array): { hubs: number[]; allocations: number[][] } {
    const { n, p, k } = this.dataset
    const hubs: number[] = []
    for (let i = 0; i < p; i++) {
      hubs.push(solution[i])
    }
    const allocations: number[][] = []
    let ptrHubs = 0
    let ptrNonhubs = 0
    for (let i = 0; i < n; i++) {
      if (ptrHubs < p && solution[ptrHubs] === i) {
        allocations.push(new Array<number>(k).fill(i))
        ptrHubs++
      } else {
        const row: number[] = []
        for (let j = p + ptrNonhubs * k; j < p + (ptrNonhubs + 1) * k; j++) {
          row.push(solution[j])
        }
        allocations.push(row)
        ptrNonhubs++
      }
    }
    return { hubs, allocations }
  }
}
