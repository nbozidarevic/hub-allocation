import { Chromosome } from './chromosome.ts'
import type { Dataset } from './data.ts'
import { mulberry32, randDouble, randInt, type Rng } from './rng.ts'
import type { GaParams } from './types.ts'

/** How many generations without improvement stop the run. Mirrors the C++ constant. */
export const NO_IMPROVEMENT_WINDOW = 100

export interface GaResult {
  best: Chromosome
  /** Total generations evaluated (initial + evolutions). */
  generations: number
  /** Best cost after initialization and after every evolution. */
  bestHistory: number[]
  initMs: number
  evolutionMs: number
}

/**
 * Steady-state-ish genetic algorithm. Direct port of GeneticAlgorithm::run:
 * each generation discards the worse half of the sorted population,
 * refills it with crossover children, mutates (with elitism for the two
 * best), and re-sorts.
 *
 * Two original-code bugs are fixed here: roulette selection now favors
 * *fitter* individuals (the C++ code selected proportionally to cost,
 * i.e. preferred worse solutions), and parent pairing no longer reads
 * past the survivors when their count is odd (the C++ code assumed an
 * even half). The class exposes single-step evolution so the demo can
 * animate generations.
 */
export class GeneticAlgorithm {
  readonly dataset: Dataset
  readonly params: GaParams
  readonly rng: Rng
  population: Chromosome[] = []
  currentGeneration = 0
  bestHistory: number[] = []
  stopped = false
  private bestCost = Number.POSITIVE_INFINITY
  private noImprovements = 0

  constructor(dataset: Dataset, params: GaParams, rng?: Rng) {
    if (!Number.isInteger(params.populationSize) || params.populationSize < 4) {
      throw new Error(`Population size must be an integer >= 4`)
    }
    if (!Number.isInteger(params.maxGenerations) || params.maxGenerations < 1) {
      throw new Error(`Max generations must be an integer >= 1`)
    }
    if (params.mutationPercent < 0 || params.mutationPercent > 100) {
      throw new Error(`Mutation percent must be within [0, 100]`)
    }
    this.dataset = dataset
    this.params = params
    this.rng = rng ?? mulberry32((Math.random() * 0xffffffff) >>> 0)
  }

  /** Number of survivors kept each generation. Mirrors `populationSize / 2`. */
  get survivorCount(): number {
    return Math.floor(this.params.populationSize / 2)
  }

  /** Create and sort the initial random population. */
  initialize(): void {
    const t0 = performance.now()
    this.population = []
    for (let i = 0; i < this.params.populationSize; i++) {
      this.population.push(Chromosome.random(this.rng, this.dataset))
    }
    this.sortPopulation()
    this.currentGeneration = 1
    this.bestHistory = [this.population[0].getCost()]
    this.bestCost = Number.POSITIVE_INFINITY
    this.noImprovements = 0
    this.stopped = false
    this.initMs = performance.now() - t0
    this.evolutionMs = 0
  }

  private initMs = 0
  private evolutionMs = 0

  /** Sort ascending by cost. Mirrors sortPopulation. */
  sortPopulation(): void {
    this.population.sort((x, y) => x.getCost() - y.getCost())
  }

  /**
   * Evolve a single generation: check the stopping criterion, discard the
   * worse half, refill via selection + crossover, mutate, re-sort. Sets
   * `stopped` when the run should end (criterion met or generation cap).
   */
  step(): void {
    if (this.stopped) {
      return
    }
    const t0 = performance.now()
    const { maxGenerations, stopping } = this.params

    if (this.currentGeneration >= maxGenerations) {
      this.stopped = true
      return
    }

    if (stopping === 'no-improvement') {
      const best = this.population[0].getCost()
      if (this.currentGeneration === 1 || best < this.bestCost) {
        this.bestCost = best
        this.noImprovements = 1
      } else {
        this.noImprovements++
      }
      if (this.noImprovements === NO_IMPROVEMENT_WINDOW) {
        this.stopped = true
        return
      }
    }

    const survivors = this.survivorCount
    // Discard the worse half (indices [survivors, populationSize)).
    this.population.length = survivors

    // Refill with crossover children.
    let fitnessPrefix: number[] | null = null
    if (this.params.selection === 'roulette') {
      fitnessPrefix = new Array<number>(survivors)
      let acc = 0
      for (let j = 0; j < survivors; j++) {
        // Fitness is inverse cost: cheaper solutions get larger slices.
        // (The C++ code accumulated raw costs, inverting selection.)
        acc += 1 / this.population[j].getCost()
        fitnessPrefix[j] = acc
      }
    }
    let pairIndex = 0
    while (this.population.length < this.params.populationSize) {
      const [a, b] = this.selectParents(pairIndex, fitnessPrefix)
      const [x, y] = Chromosome.crossover(
        this.rng,
        this.population[a],
        this.population[b],
        this.params.crossover,
        this.params.duplicates,
      )
      this.population.push(x)
      if (this.population.length < this.params.populationSize) {
        this.population.push(y)
      }
      pairIndex++
    }

    // Mutate (elitism: the two best never mutate). The C++ loop ran
    // `mutNum + 1` times due to `<=`; the port runs exactly mutNum times.
    const size = this.population[0].size
    const mutNum = Math.floor(
      (size * this.params.populationSize * this.params.mutationPercent) / 100,
    )
    for (let i = 0; i < mutNum; i++) {
      const x = randInt(this.rng, this.params.populationSize)
      if (x < 2) {
        continue
      }
      this.population[x].mutate(this.rng)
    }

    this.sortPopulation()
    this.currentGeneration++
    this.bestHistory.push(this.population[0].getCost())
    this.evolutionMs += performance.now() - t0
  }

  /** Pick two distinct parent indices among the survivors. */
  private selectParents(pairIndex: number, fitnessPrefix: number[] | null): [number, number] {
    const s = this.survivorCount
    const { selection } = this.params
    if (selection === 'random') {
      let a = 0
      let b = 0
      do {
        a = randInt(this.rng, s)
        b = randInt(this.rng, s)
      } while (a === b)
      return [a, b]
    }
    if (selection === 'tournament') {
      // Three distinct candidates; the two fittest breed. With fewer than
      // three survivors the tournament degrades to the available pair.
      const candidates = new Set<number>()
      while (candidates.size < Math.min(3, s)) {
        candidates.add(randInt(this.rng, s))
      }
      const sorted = [...candidates].sort(
        (x, y) => this.population[x].getCost() - this.population[y].getCost(),
      )
      return [sorted[0], sorted[1]]
    }
    if (selection === 'iterative') {
      // Sorted pairs (0,1), (2,3), ... — the modulo only matters for odd
      // survivor counts, where the C++ code read out of bounds.
      return [(2 * pairIndex) % s, (2 * pairIndex + 1) % s]
    }
    // Roulette: sample two distinct individuals from the fitness wheel.
    const total = (fitnessPrefix as number[])[s - 1]
    let a = 0
    let b = 0
    do {
      a = this.searchRoulette(randDouble(this.rng, total), fitnessPrefix as number[])
      b = this.searchRoulette(randDouble(this.rng, total), fitnessPrefix as number[])
    } while (a === b)
    return [a, b]
  }

  /** Binary search of the prefix-sum wheel. Mirrors binSearchRoulette. */
  private searchRoulette(value: number, prefix: number[]): number {
    let left = 0
    let right = this.survivorCount - 1
    while (left !== right) {
      const mid = Math.floor((left + right) / 2)
      if (value <= prefix[mid]) {
        right = mid
      } else {
        left = mid + 1
      }
    }
    return right
  }

  /** Run to completion, optionally observing each generation. */
  run(onGeneration?: (generation: number, best: Chromosome) => void): GaResult {
    this.initialize()
    onGeneration?.(this.currentGeneration, this.population[0])
    while (!this.stopped) {
      this.step()
      if (!this.stopped) {
        onGeneration?.(this.currentGeneration, this.population[0])
      }
    }
    return {
      best: this.population[0],
      generations: this.currentGeneration,
      bestHistory: this.bestHistory,
      initMs: this.initMs,
      evolutionMs: this.evolutionMs,
    }
  }
}
