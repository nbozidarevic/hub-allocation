import { Bruteforce, type BruteforceResult } from '../lib/bruteforce.ts'
import type { Dataset } from '../lib/data.ts'
import type { WorkerResponse } from './protocol.ts'

export type BfProgressCallback = (evaluated: number, total: number) => void

/**
 * Runs one bruteforce search at a time. abort() cancels the in-flight run
 * (if any) while keeping the runner usable; terminate() shuts it down.
 */
export interface BruteforceRunner {
  run(dataset: Dataset, onProgress: BfProgressCallback): Promise<BruteforceResult>
  abort(): void
  terminate(): void
}

export class LocalBruteforceRunner implements BruteforceRunner {
  private controller: AbortController | null = null
  private terminated = false

  async run(dataset: Dataset, onProgress: BfProgressCallback): Promise<BruteforceResult> {
    if (this.terminated) {
      throw new DOMException('Terminated', 'AbortError')
    }
    this.controller = new AbortController()
    try {
      return await new Bruteforce(dataset).runChunked({
        signal: this.controller.signal,
        onProgress,
      })
    } finally {
      this.controller = null
    }
  }

  abort(): void {
    this.controller?.abort()
  }

  terminate(): void {
    this.terminated = true
    this.controller?.abort()
  }
}

type WorkerLike = Pick<Worker, 'postMessage' | 'terminate'> & {
  onmessage: ((event: MessageEvent<WorkerResponse>) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
}

export class WorkerBruteforceRunner implements BruteforceRunner {
  private worker: WorkerLike
  private readonly makeWorker: () => WorkerLike
  private pending: {
    resolve: (result: BruteforceResult) => void
    reject: (e: Error) => void
    onProgress: BfProgressCallback
  } | null = null
  private terminated = false

  constructor(makeWorker?: () => WorkerLike) {
    this.makeWorker =
      makeWorker ??
      (() => new Worker(new URL('./bf.worker.ts', import.meta.url), { type: 'module' }))
    this.worker = this.makeWorker()
    this.wire(this.worker)
  }

  run(dataset: Dataset, onProgress: BfProgressCallback): Promise<BruteforceResult> {
    if (this.terminated) {
      return Promise.reject(new DOMException('Terminated', 'AbortError'))
    }
    if (this.pending !== null) {
      return Promise.reject(new Error('A search is already running'))
    }
    return new Promise<BruteforceResult>((resolve, reject) => {
      this.pending = { resolve, reject, onProgress }
      this.worker.postMessage({ kind: 'bf-run', dataset })
    })
  }

  /** Cancel the in-flight search; the runner stays usable via a fresh worker. */
  abort(): void {
    if (this.pending === null) {
      return
    }
    const pending = this.pending
    this.pending = null
    this.worker.terminate()
    this.worker = this.makeWorker()
    this.wire(this.worker)
    pending.reject(new DOMException('Aborted', 'AbortError'))
  }

  terminate(): void {
    this.terminated = true
    const pending = this.pending
    this.pending = null
    pending?.reject(new DOMException('Terminated', 'AbortError'))
    this.worker.terminate()
  }

  private wire(worker: WorkerLike): void {
    worker.onmessage = (event: MessageEvent<WorkerResponse>): void => {
      const pending = this.pending
      if (pending === null) {
        return
      }
      const message = event.data
      if (message.kind === 'bf-progress') {
        pending.onProgress(message.evaluated, message.total)
      } else if (message.kind === 'bf-done') {
        this.pending = null
        pending.resolve(message.result)
      } else if (message.kind === 'error') {
        this.pending = null
        pending.reject(new Error(message.message))
      } else {
        this.pending = null
        pending.reject(new Error(`Unexpected worker message: ${message.kind}`))
      }
    }
    worker.onerror = (event: ErrorEvent): void => {
      const pending = this.pending
      this.pending = null
      pending?.reject(new Error(event.message || 'Worker error'))
    }
  }
}

/** Workers in browsers, local search where Workers don't exist (tests). */
export function createBruteforceRunner(): BruteforceRunner {
  if (typeof Worker !== 'undefined') {
    return new WorkerBruteforceRunner()
  }
  return new LocalBruteforceRunner()
}
