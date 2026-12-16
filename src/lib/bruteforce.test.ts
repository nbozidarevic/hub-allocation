import { describe, expect, it } from 'vitest'
import { Bruteforce, combinations, countConfigurations, hubCombinations } from './bruteforce.ts'
import { getTotalCost, parseDataset, type Dataset } from './data.ts'
import ap10_2_1 from '../../public/data/ap.10.2.1.in?raw'
import ap10_3_1 from '../../public/data/ap.10.3.1.in?raw'
import cab10_2_1 from '../../public/data/cab.10.2.1.in?raw'
import cab10_3_1 from '../../public/data/cab.10.3.1.in?raw'

function tinyDataset(): Dataset {
  return {
    type: 'ap',
    n: 3,
    p: 1,
    k: 1,
    positions: null,
    distances: [
      new Float64Array([0, 10, 20]),
      new Float64Array([10, 0, 30]),
      new Float64Array([20, 30, 0]),
    ],
    amounts: [
      new Float64Array([1, 1, 1]),
      new Float64Array([1, 1, 1]),
      new Float64Array([1, 1, 1]),
    ],
    collectionCost: 3,
    transferCost: 0.75,
    distributionCost: 2,
  }
}

/** Independent re-scoring of a hub allocation, straight from the definition. */
function rescore(d: Dataset, hubs: number[], allocations: number[][]): number {
  const hubSet = new Set(hubs)
  expect(hubs).toHaveLength(d.p)
  expect(hubSet.size).toBe(d.p)
  let total = 0
  for (let i = 0; i < d.n; i++) {
    expect(allocations[i]).toHaveLength(d.k)
    for (const h of allocations[i]) {
      expect(hubSet.has(h)).toBe(true)
    }
    for (let j = 0; j < d.n; j++) {
      let best = Number.POSITIVE_INFINITY
      for (const ha of allocations[i]) {
        for (const hb of allocations[j]) {
          best = Math.min(best, getTotalCost(d, i, ha, hb, j))
        }
      }
      total += best
    }
  }
  return total
}

describe('counting', () => {
  it('computes binomial coefficients', () => {
    expect(combinations(10, 2)).toBe(45)
    expect(combinations(10, 5)).toBe(252)
    expect(combinations(25, 5)).toBe(53130)
    expect(combinations(5, 0)).toBe(1)
  })

  it('counts bruteforce configurations', () => {
    // C(10,2) hub sets x C(2,1)^8 allocations.
    expect(countConfigurations(10, 2, 1)).toBe(45 * 2 ** 8)
    expect(countConfigurations(10, 3, 1)).toBe(120 * 3 ** 7)
  })

  it('enumerates hub combinations in lexicographic order', () => {
    expect([...hubCombinations(4, 2)]).toEqual([
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 2],
      [1, 3],
      [2, 3],
    ])
    expect([...hubCombinations(10, 3)]).toHaveLength(120)
  })
})

describe('Bruteforce', () => {
  it('finds the hand-computed optimum on the tiny dataset', () => {
    const d = tinyDataset()
    // Routing everything through hub 0 costs 450, through 1 costs 600,
    // through 2 costs 750 — so the optimum is 450 with hub {0}.
    const result = new Bruteforce(d).run()
    expect(result.cost).toBeCloseTo(450, 9)
    expect(result.hubs).toEqual([0])
    expect(result.evaluated).toBe(countConfigurations(3, 1, 1))
  })

  it('matches the published optimum on ap.10.2.1', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const result = new Bruteforce(d).run()
    expect(result.evaluated).toBe(countConfigurations(10, 2, 1))
    expect(result.cost).toBeCloseTo(167493.06, 2)
    expect(rescore(d, result.hubs, result.allocations)).toBeCloseTo(result.cost, 6)
  })

  it('agrees with independent rescoring on a k=2 instance', () => {
    const d: Dataset = {
      type: 'ap',
      n: 4,
      p: 2,
      k: 2,
      positions: null,
      distances: [
        new Float64Array([0, 10, 20, 25]),
        new Float64Array([10, 0, 15, 20]),
        new Float64Array([20, 15, 0, 12]),
        new Float64Array([25, 20, 12, 0]),
      ],
      amounts: [
        new Float64Array([1, 2, 1, 3]),
        new Float64Array([2, 1, 4, 1]),
        new Float64Array([1, 4, 1, 2]),
        new Float64Array([3, 1, 2, 1]),
      ],
      collectionCost: 3,
      transferCost: 0.75,
      distributionCost: 2,
    }
    const result = new Bruteforce(d).run()
    expect(result.evaluated).toBe(countConfigurations(4, 2, 2))
    // rescore() evaluates naively while the solver uses the factored path.
    expect(rescore(d, result.hubs, result.allocations)).toBeCloseTo(result.cost, 9)
  })

  it('matches the published optimum on ap.10.3.1', () => {
    const d = parseDataset(ap10_3_1, 'ap')
    const result = new Bruteforce(d).run()
    expect(result.evaluated).toBe(countConfigurations(10, 3, 1))
    expect(result.cost).toBeCloseTo(136008.13, 2)
    expect(rescore(d, result.hubs, result.allocations)).toBeCloseTo(result.cost, 6)
  }, 30000)

  it('runChunked matches run() exactly', async () => {
    for (const text of [ap10_2_1, ap10_3_1]) {
      const d = parseDataset(text, 'ap')
      const sync = new Bruteforce(d).run()
      const chunked = await new Bruteforce(d).runChunked()
      expect(chunked.cost).toBe(sync.cost)
      expect(chunked.evaluated).toBe(sync.evaluated)
      expect(chunked.hubs).toEqual(sync.hubs)
      expect(chunked.allocations).toEqual(sync.allocations)
    }
  })

  it('runChunked reports progress and supports abort', async () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const seen: Array<[number, number]> = []
    const controller = new AbortController()
    let thrown: unknown = null
    try {
      await new Bruteforce(d).runChunked({
        signal: controller.signal,
        onProgress: (evaluated, total) => {
          seen.push([evaluated, total])
          controller.abort()
        },
      })
    } catch (e) {
      thrown = e
    }
    expect(thrown).toBeInstanceOf(DOMException)
    expect(seen).toHaveLength(1)
    expect(seen[0][1]).toBe(countConfigurations(10, 2, 1))
    expect(seen[0][0]).toBeLessThan(seen[0][1])
  })

  it('finds exact optima on the small CAB instances', () => {
    // Ground truth for the demo's CAB reference values.
    const d2 = parseDataset(cab10_2_1, 'cab')
    const r2 = new Bruteforce(d2).run()
    expect(r2.cost).toBeCloseTo(1358732222.09, 2)
    expect(rescore(d2, r2.hubs, r2.allocations)).toBeCloseTo(r2.cost, 6)

    const d3 = parseDataset(cab10_3_1, 'cab')
    const r3 = new Bruteforce(d3).run()
    expect(r3.cost).toBeCloseTo(1060373173.72, 2)
    expect(rescore(d3, r3.hubs, r3.allocations)).toBeCloseTo(r3.cost, 6)
  }, 30000)

  it('supports progress callbacks and abort', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    let calls = 0
    const controller = new AbortController()
    let thrown: unknown = null
    try {
      new Bruteforce(d).run({
        signal: controller.signal,
        onProgress: () => {
          calls++
          controller.abort()
        },
      })
    } catch (e) {
      thrown = e
    }
    expect(thrown).toBeInstanceOf(DOMException)
    expect((thrown as DOMException).name).toBe('AbortError')
    expect(calls).toBe(1)
  })
})
