import type { BruteforceResult } from '../lib/bruteforce.ts'
import type { DecodedSolution } from '../lib/chromosome.ts'
import type { Dataset } from '../lib/data.ts'
import type { GaParams } from '../lib/types.ts'

/**
 * Message protocol between the main thread and solver workers. All payloads
 * are structured-cloneable (plain data + typed arrays), so datasets cross
 * the boundary by value.
 */

// --- Genetic algorithm ---

export interface GaInitRequest {
  kind: 'ga-init'
  dataset: Dataset
  params: GaParams
  seed: number
}

export interface GaStepRequest {
  kind: 'ga-step'
  generations: number
}

export type GaRequest = GaInitRequest | GaStepRequest

export interface GaSnapshotMessage {
  kind: 'ga-snapshot'
  generation: number
  maxGenerations: number
  bestCost: number
  best: DecodedSolution
  history: number[]
  /** Evolution time inside the worker, including initialization. */
  elapsedMs: number
  stopped: boolean
  /** Generations evolved by the step request that produced this snapshot. */
  evolved: number
}

// --- Bruteforce ---

export interface BfRunRequest {
  kind: 'bf-run'
  dataset: Dataset
}

export interface BfProgressMessage {
  kind: 'bf-progress'
  evaluated: number
  total: number
}

export interface BfDoneMessage {
  kind: 'bf-done'
  result: BruteforceResult
}

// --- Shared ---

export interface WorkerErrorMessage {
  kind: 'error'
  message: string
}

export type WorkerResponse =
  GaSnapshotMessage | BfProgressMessage | BfDoneMessage | WorkerErrorMessage
