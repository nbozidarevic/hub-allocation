import { Chromosome } from '../lib/chromosome.ts'
import { GeneticAlgorithm } from '../lib/genetic.ts'
import { mulberry32 } from '../lib/rng.ts'
import type { GaRequest, GaSnapshotMessage, WorkerErrorMessage } from './protocol.ts'

export type GaPostMessage = (message: GaSnapshotMessage | WorkerErrorMessage) => void

/**
 * Message handler for the GA worker: owns one GeneticAlgorithm, evolving it
 * on demand. Kept separate from the worker entrypoint so the logic is
 * unit-testable without a real Worker.
 */
export function createGaWorkerHandler(postMessage: GaPostMessage): (request: GaRequest) => void {
  let ga: GeneticAlgorithm | null = null
  let elapsedMs = 0

  const postSnapshot = (evolved: number): void => {
    if (ga === null) {
      throw new Error('Genetic algorithm not initialized')
    }
    const best: Chromosome = ga.population[0]
    postMessage({
      kind: 'ga-snapshot',
      generation: ga.currentGeneration,
      maxGenerations: ga.params.maxGenerations,
      bestCost: best.getCost(),
      best: best.decode(),
      history: [...ga.bestHistory],
      elapsedMs,
      stopped: ga.stopped,
      evolved,
    })
  }

  return (request: GaRequest): void => {
    try {
      if (request.kind === 'ga-init') {
        const fresh = new GeneticAlgorithm(
          request.dataset,
          request.params,
          mulberry32(request.seed),
        )
        const t0 = performance.now()
        fresh.initialize()
        elapsedMs = performance.now() - t0
        ga = fresh
        postSnapshot(0)
        return
      }
      if (ga === null) {
        throw new Error('Genetic algorithm not initialized')
      }
      const t0 = performance.now()
      let evolved = 0
      while (evolved < request.generations && !ga.stopped) {
        const before = ga.currentGeneration
        ga.step()
        if (ga.currentGeneration === before) {
          break
        }
        evolved++
      }
      elapsedMs += performance.now() - t0
      postSnapshot(evolved)
    } catch (e) {
      postMessage({ kind: 'error', message: e instanceof Error ? e.message : `${e}` })
    }
  }
}
