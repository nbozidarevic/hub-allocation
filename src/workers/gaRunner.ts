import type { DecodedSolution } from '../lib/chromosome.ts'
import type { Dataset } from '../lib/data.ts'
import type { GaParams } from '../lib/types.ts'
import { createGaWorkerHandler } from './gaWorkerHandler.ts'
import type {
  GaRequest,
  GaSnapshotMessage,
  WorkerErrorMessage,
  WorkerResponse,
} from './protocol.ts'

export interface GaSnapshot {
  generation: number
  maxGenerations: number
  bestCost: number
  best: DecodedSolution
  history: number[]
  elapsedMs: number
  stopped: boolean
  evolved: number
}

/**
 * Owns one GA run. Two implementations: LocalGaRunner evolves on the calling
 * thread, WorkerGaRunner in a Web Worker. The hook only talks to this
 * interface, so tests use the local runner while the demo uses workers.
 */
export interface GaRunner {
  init(dataset: Dataset, params: GaParams, seed: number): Promise<GaSnapshot>
  step(generations: number): Promise<GaSnapshot>
  terminate(): void
}

export class LocalGaRunner implements GaRunner {
  private readonly handle: (request: GaRequest) => void
  private pending: { resolve: (snap: GaSnapshot) => void; reject: (e: Error) => void } | null = null
  private terminated = false

  constructor() {
    this.handle = createGaWorkerHandler((message) => {
      const pending = this.pending
      this.pending = null
      if (pending === null) {
        return
      }
      if (message.kind === 'ga-snapshot') {
        pending.resolve(toSnapshot(message))
      } else {
        pending.reject(new Error(message.message))
      }
    })
  }

  async init(dataset: Dataset, params: GaParams, seed: number): Promise<GaSnapshot> {
    return this.request({ kind: 'ga-init', dataset, params, seed })
  }

  async step(generations: number): Promise<GaSnapshot> {
    return this.request({ kind: 'ga-step', generations })
  }

  terminate(): void {
    this.terminated = true
    const pending = this.pending
    this.pending = null
    pending?.reject(new Error('Terminated'))
  }

  private request(request: GaRequest): Promise<GaSnapshot> {
    if (this.terminated) {
      return Promise.reject(new Error('Terminated'))
    }
    return new Promise<GaSnapshot>((resolve, reject) => {
      this.pending = { resolve, reject }
      this.handle(request)
    })
  }
}

type WorkerLike = Pick<Worker, 'postMessage' | 'terminate'> & {
  onmessage: ((event: MessageEvent<WorkerResponse>) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
}

export class WorkerGaRunner implements GaRunner {
  private readonly worker: WorkerLike
  private pending: { resolve: (snap: GaSnapshot) => void; reject: (e: Error) => void } | null = null
  private terminated = false

  constructor(worker?: WorkerLike) {
    this.worker =
      worker ?? new Worker(new URL('./ga.worker.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>): void => {
      const pending = this.pending
      this.pending = null
      if (pending === null) {
        return
      }
      const message = event.data
      if (message.kind === 'ga-snapshot') {
        pending.resolve(toSnapshot(message))
      } else if (message.kind === 'error') {
        pending.reject(new Error((message as WorkerErrorMessage).message))
      } else {
        pending.reject(new Error(`Unexpected worker message: ${message.kind}`))
      }
    }
    this.worker.onerror = (event: ErrorEvent): void => {
      const pending = this.pending
      this.pending = null
      pending?.reject(new Error(event.message || 'Worker error'))
    }
  }

  init(dataset: Dataset, params: GaParams, seed: number): Promise<GaSnapshot> {
    return this.request({ kind: 'ga-init', dataset, params, seed })
  }

  step(generations: number): Promise<GaSnapshot> {
    return this.request({ kind: 'ga-step', generations })
  }

  terminate(): void {
    this.terminated = true
    const pending = this.pending
    this.pending = null
    pending?.reject(new Error('Terminated'))
    this.worker.terminate()
  }

  private request(message: { kind: string } & Record<string, unknown>): Promise<GaSnapshot> {
    if (this.terminated) {
      return Promise.reject(new Error('Terminated'))
    }
    if (this.pending !== null) {
      return Promise.reject(new Error('Another request is already in flight'))
    }
    return new Promise<GaSnapshot>((resolve, reject) => {
      this.pending = { resolve, reject }
      this.worker.postMessage(message)
    })
  }
}

function toSnapshot(message: GaSnapshotMessage): GaSnapshot {
  return {
    generation: message.generation,
    maxGenerations: message.maxGenerations,
    bestCost: message.bestCost,
    best: message.best,
    history: message.history,
    elapsedMs: message.elapsedMs,
    stopped: message.stopped,
    evolved: message.evolved,
  }
}

/** Workers in browsers, local evolution where Workers don't exist (tests). */
export function createGaRunner(): GaRunner {
  if (typeof Worker !== 'undefined') {
    return new WorkerGaRunner()
  }
  return new LocalGaRunner()
}
