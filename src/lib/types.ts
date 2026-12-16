/** Shared vocabulary for the hub allocation solver. Mirrors the C++ enums. */

export type DatasetType = 'ap' | 'cab'

export type SelectionStrategy = 'random' | 'tournament' | 'iterative' | 'roulette'

export type CrossoverStrategy = 'one-point' | 'two-point'

export type DuplicatesStrategy = 'regular' | 'partially-matched'

export type StoppingCriteria = 'max-generations' | 'no-improvement'

export interface GaParams {
  populationSize: number
  maxGenerations: number
  /** Percent of all genes (chromosome length x population) mutated per generation. */
  mutationPercent: number
  selection: SelectionStrategy
  crossover: CrossoverStrategy
  duplicates: DuplicatesStrategy
  stopping: StoppingCriteria
}

export const DEFAULT_GA_PARAMS: GaParams = {
  populationSize: 128,
  maxGenerations: 500,
  mutationPercent: 5,
  selection: 'iterative',
  crossover: 'one-point',
  duplicates: 'regular',
  stopping: 'max-generations',
}
