import { describe, expect, it } from 'vitest'
import { parseDataset } from './data.ts'
import { GeneticAlgorithm } from './genetic.ts'
import { mulberry32 } from './rng.ts'
import type { CrossoverStrategy, DuplicatesStrategy, GaParams, SelectionStrategy } from './types.ts'
import ap10_2_1 from '../../public/data/ap.10.2.1.in?raw'

const SELECTIONS: SelectionStrategy[] = ['random', 'tournament', 'iterative', 'roulette']
const CROSSOVERS: CrossoverStrategy[] = ['one-point', 'two-point']
const DUPLICATES: DuplicatesStrategy[] = ['regular', 'partially-matched']

function smallParams(overrides: Partial<GaParams> = {}): GaParams {
  return {
    populationSize: 16,
    maxGenerations: 30,
    mutationPercent: 5,
    selection: 'iterative',
    crossover: 'one-point',
    duplicates: 'regular',
    stopping: 'max-generations',
    ...overrides,
  }
}

describe('GeneticAlgorithm', () => {
  it('runs the full generation count with monotonic best cost', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const ga = new GeneticAlgorithm(d, smallParams(), mulberry32(11))
    const result = ga.run()
    expect(result.generations).toBe(30)
    expect(result.bestHistory).toHaveLength(30)
    expect(result.best.sanityCheck()).toBe(true)
    // The best half always survives, so the best cost never worsens.
    for (let i = 1; i < result.bestHistory.length; i++) {
      expect(result.bestHistory[i]).toBeLessThanOrEqual(result.bestHistory[i - 1])
    }
    expect(result.best.getCost()).toBe(result.bestHistory[result.bestHistory.length - 1])
  })

  it('supports single-step evolution for animation', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const ga = new GeneticAlgorithm(d, smallParams({ maxGenerations: 5 }), mulberry32(3))
    ga.initialize()
    expect(ga.currentGeneration).toBe(1)
    expect(ga.population).toHaveLength(16)
    ga.step()
    expect(ga.currentGeneration).toBe(2)
    expect(ga.stopped).toBe(false)
    ga.run()
    expect(ga.currentGeneration).toBe(5)
    expect(ga.stopped).toBe(true)
  })

  it('runs every strategy combination', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    for (const selection of SELECTIONS) {
      for (const crossover of CROSSOVERS) {
        for (const duplicates of DUPLICATES) {
          const ga = new GeneticAlgorithm(
            d,
            smallParams({ selection, crossover, duplicates }),
            mulberry32(7),
          )
          const result = ga.run()
          expect(result.best.sanityCheck()).toBe(true)
          expect(result.generations).toBe(30)
        }
      }
    }
  })

  it('handles odd and small population sizes', () => {
    // The C++ code read out of bounds for odd survivor counts (e.g. pop 6)
    // and crashed outright for odd population sizes; the port must not.
    const d = parseDataset(ap10_2_1, 'ap')
    for (const populationSize of [4, 5, 6, 7, 10]) {
      for (const selection of SELECTIONS) {
        const ga = new GeneticAlgorithm(
          d,
          smallParams({ populationSize, selection, maxGenerations: 10 }),
          mulberry32(13),
        )
        const result = ga.run()
        expect(result.best.sanityCheck()).toBe(true)
        expect(ga.population).toHaveLength(populationSize)
      }
    }
  })

  it('is deterministic for a fixed seed', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const run = () => new GeneticAlgorithm(d, smallParams(), mulberry32(99)).run().bestHistory
    expect(run()).toEqual(run())
  })

  it('stops early when there is no improvement', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const ga = new GeneticAlgorithm(
      d,
      smallParams({ stopping: 'no-improvement', maxGenerations: 2000 }),
      mulberry32(5),
    )
    const result = ga.run()
    expect(result.generations).toBeLessThan(2000)
    // The tail of the history is flat by construction of the criterion.
    const tail = result.bestHistory.slice(-100)
    expect(new Set(tail).size).toBe(1)
  })

  it('finds the exact optimum on ap.10.2.1 with thesis settings', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    for (const seed of [1, 42, 2013]) {
      const ga = new GeneticAlgorithm(
        d,
        smallParams({ populationSize: 128, maxGenerations: 500, mutationPercent: 5 }),
        mulberry32(seed),
      )
      const result = ga.run()
      expect(result.best.getCost()).toBeCloseTo(167493.06, 2)
    }
  })

  it('validates parameters', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    expect(() => new GeneticAlgorithm(d, smallParams({ populationSize: 3 }))).toThrow()
    expect(() => new GeneticAlgorithm(d, smallParams({ maxGenerations: 0 }))).toThrow()
    expect(() => new GeneticAlgorithm(d, smallParams({ mutationPercent: -1 }))).toThrow()
    expect(() => new GeneticAlgorithm(d, smallParams({ mutationPercent: 101 }))).toThrow()
  })
})
