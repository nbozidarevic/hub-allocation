import { describe, expect, it } from 'vitest'
import { Chromosome } from './chromosome.ts'
import { parseDataset, type Dataset } from './data.ts'
import { mulberry32 } from './rng.ts'
import type { CrossoverStrategy, DuplicatesStrategy } from './types.ts'
import ap10_2_1 from '../../public/data/ap.10.2.1.in?raw'

/** n=3, p=1, k=1 with hand-computable costs (see cost test below). */
function tinyDataset(): Dataset {
  const n = 3
  const distances = [
    new Float64Array([0, 10, 20]),
    new Float64Array([10, 0, 30]),
    new Float64Array([20, 30, 0]),
  ]
  const amounts = [
    new Float64Array([1, 1, 1]),
    new Float64Array([1, 1, 1]),
    new Float64Array([1, 1, 1]),
  ]
  return {
    type: 'ap',
    n,
    p: 1,
    k: 1,
    positions: null,
    distances,
    amounts,
    collectionCost: 3,
    transferCost: 0.75,
    distributionCost: 2,
  }
}

/** n=4, p=3, k=2 for multi-hub allocation checks. */
function multiHubDataset(): Dataset {
  const n = 4
  const distances = [
    new Float64Array([0, 5, 5, 30]),
    new Float64Array([5, 0, 5, 10]),
    new Float64Array([5, 5, 0, 20]),
    new Float64Array([30, 10, 20, 0]),
  ]
  const amounts = Array.from({ length: n }, () => new Float64Array(n).fill(1))
  return {
    type: 'ap',
    n,
    p: 3,
    k: 2,
    positions: null,
    distances,
    amounts,
    collectionCost: 3,
    transferCost: 0.75,
    distributionCost: 2,
  }
}

describe('Chromosome basics', () => {
  it('has length n + (n-p)*p', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    expect(new Chromosome(d).size).toBe(10 + 8 * 2)
  })

  it('generates valid random chromosomes', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    for (let seed = 1; seed <= 50; seed++) {
      const c = Chromosome.random(mulberry32(seed), d)
      expect(c.sanityCheck()).toBe(true)
    }
  })

  it('rejects wrong-length data', () => {
    const d = tinyDataset()
    expect(() => new Chromosome(d, new Int32Array(3))).toThrow()
  })

  it('computes segment ranges', () => {
    const d = parseDataset(ap10_2_1, 'ap') // n=10, p=2
    const c = new Chromosome(d)
    expect(c.getRange(0)).toEqual([0, 9])
    expect(c.getRange(9)).toEqual([0, 9])
    expect(c.getRange(10)).toEqual([10, 11])
    expect(c.getRange(11)).toEqual([10, 11])
    expect(c.getRange(12)).toEqual([12, 13])
    expect(c.getRange(25)).toEqual([24, 25])
  })
})

describe('decode', () => {
  it('picks hubs from the first p entries', () => {
    const d = tinyDataset()
    // size = 3 + 2*1 = 5; hubs = {1}, non-hubs 0 and 2.
    const c = new Chromosome(d, new Int32Array([1, 0, 2, 0, 0]))
    expect(c.sanityCheck()).toBe(true)
    const { hubs, allocations } = c.decode()
    expect(hubs).toEqual([1])
    expect(allocations).toEqual([[1], [1], [1]])
  })

  it('allocates by distance-sorted hub order', () => {
    const d = multiHubDataset()
    // Hubs {0,1,2}; node 3 is the only non-hub. Distances from 3:
    // d(3,1)=10 < d(3,2)=20 < d(3,0)=30, so modified order is [1,2,0].
    // Segment [1,0,2] with k=2 picks modified indices 1,0 -> hubs 2,1.
    const c = new Chromosome(d, new Int32Array([0, 1, 2, 3, 1, 0, 2]))
    expect(c.sanityCheck()).toBe(true)
    const { hubs, allocations } = c.decode()
    expect(hubs).toEqual([0, 1, 2])
    expect(allocations[0]).toEqual([0, 0])
    expect(allocations[3]).toEqual([2, 1])
  })
})

describe('getCost', () => {
  it('matches a hand-computed total on the tiny dataset', () => {
    const d = tinyDataset()
    const c = new Chromosome(d, new Int32Array([1, 0, 2, 0, 0]))
    // All traffic routes through hub 1; per-pair cheapest paths:
    // (0,0):50 (0,1):30 (0,2):90 (1,0):20 (1,1):0 (1,2):60
    // (2,0):110 (2,1):90 (2,2):150 -> total 600.
    expect(c.getCost()).toBeCloseTo(600, 9)
  })

  it('memoizes the cost', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const c = Chromosome.random(mulberry32(7), d)
    expect(c.getCost()).toBe(c.getCost())
  })
})

describe('mutate', () => {
  it('keeps chromosomes valid and changes the graph', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    for (let seed = 1; seed <= 200; seed++) {
      const rng = mulberry32(seed)
      const c = Chromosome.random(rng, d)
      const before = Int32Array.from(c.data)
      c.mutate(rng)
      expect(c.sanityCheck()).toBe(true)
      expect(c.data).not.toEqual(before)
    }
  })

  it('invalidates the cached cost', () => {
    // Regression test for an original-code bug: C++ mutate() swapped genes
    // without resetting costCalculated, so mutated chromosomes kept their
    // pre-mutation cost. The port must always report the true cost.
    const d = parseDataset(ap10_2_1, 'ap')
    for (let seed = 1; seed <= 200; seed++) {
      const rng = mulberry32(seed)
      const c = Chromosome.random(rng, d)
      c.getCost() // populate the cache, like the C++ sort-then-mutate order
      c.mutate(rng)
      const fresh = new Chromosome(d, Int32Array.from(c.data))
      expect(c.getCost()).toBe(fresh.getCost())
    }
  })

  it('handles degenerate segments (k == p)', () => {
    // Every non-hub segment is fully "used", so the C++ range computation
    // collapses; the port must stay valid instead of crashing.
    const d = multiHubDataset()
    d.k = 3
    const c = Chromosome.random(mulberry32(3), d)
    for (let i = 0; i < 50; i++) {
      c.mutate(mulberry32(100 + i))
      expect(c.sanityCheck()).toBe(true)
    }
  })
})

describe('crossover', () => {
  const combos: Array<[CrossoverStrategy, DuplicatesStrategy]> = [
    ['one-point', 'regular'],
    ['two-point', 'regular'],
    ['two-point', 'partially-matched'],
  ]

  it.each(combos)('produces valid children (%s, %s)', (xo, dup) => {
    const d = parseDataset(ap10_2_1, 'ap')
    for (let seed = 1; seed <= 500; seed++) {
      const rng = mulberry32(seed * 7919 + (xo === 'one-point' ? 1 : 2))
      const a = Chromosome.random(rng, d)
      const b = Chromosome.random(rng, d)
      const [x, y] = Chromosome.crossover(rng, a, b, xo, dup)
      expect(x.sanityCheck()).toBe(true)
      expect(y.sanityCheck()).toBe(true)
      expect(x.size).toBe(a.size)
      expect(y.size).toBe(a.size)
    }
  })

  it('fuzzes validity on a larger multi-hub instance', () => {
    const d = multiHubDataset()
    for (let seed = 1; seed <= 300; seed++) {
      const rng = mulberry32(seed)
      const a = Chromosome.random(rng, d)
      const b = Chromosome.random(rng, d)
      for (const [xo, dup] of combos) {
        const [x, y] = Chromosome.crossover(rng, a, b, xo, dup)
        expect(x.sanityCheck()).toBe(true)
        expect(y.sanityCheck()).toBe(true)
      }
    }
  })

  it('is deterministic for a fixed seed', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const run = () => {
      const rng = mulberry32(42)
      const a = Chromosome.random(rng, d)
      const b = Chromosome.random(rng, d)
      return Chromosome.crossover(rng, a, b, 'two-point', 'partially-matched')
    }
    const [x1, y1] = run()
    const [x2, y2] = run()
    expect(x1.data).toEqual(x2.data)
    expect(y1.data).toEqual(y2.data)
  })
})
