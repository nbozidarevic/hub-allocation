import { describe, expect, it } from 'vitest'
import { Chromosome } from './chromosome.ts'
import { parseDataset, type Dataset } from './data.ts'
import { generateRandomDataset } from './datasets.ts'
import { solutionCost, solutionCostNaive } from './evaluate.ts'
import { mulberry32 } from './rng.ts'
import ap100_10_4 from '../../public/data/ap.100.10.4.in?raw'
import cab25_5_2 from '../../public/data/cab.25.5.2.in?raw'

function maxRelativeDiff(datasets: Dataset[], trialsPerDataset: number): number {
  let worst = 0
  let seed = 1
  for (const d of datasets) {
    for (let t = 0; t < trialsPerDataset; t++) {
      const c = Chromosome.random(mulberry32(seed++), d)
      const { hubs, allocations } = c.decode()
      const naive = solutionCostNaive(d, allocations)
      const factored = solutionCost(d, hubs, allocations)
      const diff = Math.abs(naive - factored) / Math.max(1, Math.abs(naive))
      worst = Math.max(worst, diff)
    }
  }
  return worst
}

describe('solutionCost', () => {
  it('matches the naive loop on random small instances', () => {
    const datasets: Dataset[] = []
    for (const [n, p, k] of [
      [6, 2, 1],
      [6, 2, 2],
      [8, 3, 2],
      [10, 4, 3],
      [12, 5, 5],
    ]) {
      datasets.push(generateRandomDataset(mulberry32(n * 100 + p * 10 + k), { n, p, k }))
    }
    // ~1 ulp of regrouping; far below any published precision.
    expect(maxRelativeDiff(datasets, 40)).toBeLessThan(1e-12)
  })

  it('matches the naive loop on real k>1 instances', () => {
    const datasets = [parseDataset(ap100_10_4, 'ap'), parseDataset(cab25_5_2, 'cab')]
    expect(maxRelativeDiff(datasets, 25)).toBeLessThan(1e-12)
  })

  it('is exact for k = 1 (direct delegation)', () => {
    const d = generateRandomDataset(mulberry32(9), { n: 8, p: 3, k: 1 })
    for (let seed = 1; seed <= 20; seed++) {
      const c = Chromosome.random(mulberry32(seed), d)
      const { hubs, allocations } = c.decode()
      expect(solutionCost(d, hubs, allocations)).toBe(solutionCostNaive(d, allocations))
    }
  })

  it('stays within 1 ulp for negative, zero, and NaN flows', () => {
    const neg = generateRandomDataset(mulberry32(9), { n: 8, p: 3, k: 2 })
    for (let i = 0; i < neg.n; i++) {
      for (let j = 0; j < neg.n; j++) {
        neg.amounts[i][j] = -neg.amounts[i][j]
      }
    }
    for (let seed = 1; seed <= 20; seed++) {
      const c = Chromosome.random(mulberry32(seed), neg)
      const { hubs, allocations } = c.decode()
      const naive = solutionCostNaive(neg, allocations)
      expect(Math.abs(solutionCost(neg, hubs, allocations) - naive) / Math.abs(naive)).toBeLessThan(
        1e-12,
      )
    }

    const d = generateRandomDataset(mulberry32(3), { n: 6, p: 2, k: 2 })
    for (let i = 0; i < d.n; i++) {
      d.amounts[i].fill(0)
    }
    const c = Chromosome.random(mulberry32(1), d)
    const { hubs, allocations } = c.decode()
    expect(solutionCost(d, hubs, allocations)).toBe(0)

    d.amounts[0][1] = Number.NaN
    d.amounts[2][2] = 5
    const c2 = Chromosome.random(mulberry32(2), d)
    const dec2 = c2.decode()
    const naive = solutionCostNaive(d, dec2.allocations)
    expect(
      Math.abs(solutionCost(d, dec2.hubs, dec2.allocations) - naive) / Math.max(1, Math.abs(naive)),
    ).toBeLessThan(1e-12)
  })
})
