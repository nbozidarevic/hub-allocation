import { describe, expect, it } from 'vitest'
import { parseDataset } from '../lib/data.ts'
import { mulberry32 } from '../lib/rng.ts'
import { generateRandomDataset } from '../lib/datasets.ts'
import type { GaParams } from '../lib/types.ts'
import { createGaWorkerHandler } from './gaWorkerHandler.ts'
import { LocalGaRunner, WorkerGaRunner } from './gaRunner.ts'
import type { GaSnapshotMessage, WorkerErrorMessage, WorkerResponse } from './protocol.ts'
import ap10_2_1 from '../../public/data/ap.10.2.1.in?raw'

function params(overrides: Partial<GaParams> = {}): GaParams {
  return {
    populationSize: 8,
    maxGenerations: 6,
    mutationPercent: 5,
    selection: 'iterative',
    crossover: 'one-point',
    duplicates: 'regular',
    stopping: 'max-generations',
    ...overrides,
  }
}

const dataset = generateRandomDataset(mulberry32(4), { n: 8, p: 2, k: 1 })

describe('createGaWorkerHandler', () => {
  it('initializes and steps through snapshots', () => {
    const posted: Array<GaSnapshotMessage | WorkerErrorMessage> = []
    const handle = createGaWorkerHandler((message) => posted.push(message))

    handle({ kind: 'ga-init', dataset, params: params(), seed: 1 })
    expect(posted).toHaveLength(1)
    const first = posted[0]
    if (first.kind !== 'ga-snapshot') {
      throw new Error('expected snapshot')
    }
    expect(first.generation).toBe(1)
    expect(first.history).toHaveLength(1)
    expect(first.stopped).toBe(false)

    handle({ kind: 'ga-step', generations: 10 })
    expect(posted).toHaveLength(2)
    const second = posted[1]
    if (second.kind !== 'ga-snapshot') {
      throw new Error('expected snapshot')
    }
    expect(second.generation).toBe(6)
    expect(second.history).toHaveLength(6)
    expect(second.stopped).toBe(true)
    expect(second.evolved).toBe(5)
  })

  it('reports errors as messages', () => {
    const posted: Array<GaSnapshotMessage | WorkerErrorMessage> = []
    const handle = createGaWorkerHandler((message) => posted.push(message))
    handle({ kind: 'ga-step', generations: 1 })
    expect(posted).toEqual([{ kind: 'error', message: 'Genetic algorithm not initialized' }])

    handle({ kind: 'ga-init', dataset, params: params({ populationSize: 3 }), seed: 1 })
    expect(posted[1].kind).toBe('error')
  })

  it('reaches the known optimum through the handler', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const posted: Array<GaSnapshotMessage | WorkerErrorMessage> = []
    const handle = createGaWorkerHandler((message) => posted.push(message))
    handle({
      kind: 'ga-init',
      dataset: d,
      params: params({ populationSize: 128, maxGenerations: 500 }),
      seed: 2013,
    })
    handle({ kind: 'ga-step', generations: 1000 })
    const last = posted[posted.length - 1]
    if (last.kind !== 'ga-snapshot') {
      throw new Error('expected snapshot')
    }
    expect(last.bestCost).toBeCloseTo(167493.06, 2)
  })
})

describe('LocalGaRunner', () => {
  it('mirrors init/step/terminate lifecycle', async () => {
    const runner = new LocalGaRunner()
    const first = await runner.init(dataset, params(), 1)
    expect(first.generation).toBe(1)
    expect(first.evolved).toBe(0)
    const second = await runner.step(2)
    expect(second.generation).toBe(3)
    expect(second.evolved).toBe(2)
    expect(second.elapsedMs).toBeGreaterThanOrEqual(first.elapsedMs)
    runner.terminate()
    await expect(runner.step(1)).rejects.toThrow('Terminated')
  })

  it('rejects invalid parameters', async () => {
    const runner = new LocalGaRunner()
    await expect(runner.init(dataset, params({ populationSize: 3 }), 1)).rejects.toThrow(
      'Population size',
    )
  })
})

/** Scriptable stand-in for a real Worker. */
class FakeWorker {
  onmessage: ((event: { data: WorkerResponse }) => void) | null = null
  onerror: ((event: { message: string }) => void) | null = null
  posted: unknown[] = []
  terminated = false
  respondWith: WorkerResponse | null = null

  postMessage(message: unknown): void {
    this.posted.push(message)
    if (this.respondWith !== null) {
      const response = this.respondWith
      queueMicrotask(() => this.onmessage?.({ data: response }))
    }
  }

  terminate(): void {
    this.terminated = true
  }
}

function fakeSnapshot(overrides: Partial<GaSnapshotMessage> = {}): GaSnapshotMessage {
  return {
    kind: 'ga-snapshot',
    generation: 1,
    maxGenerations: 6,
    bestCost: 10,
    best: { hubs: [0], allocations: [[0]] },
    history: [10],
    elapsedMs: 1,
    stopped: false,
    evolved: 0,
    ...overrides,
  }
}

describe('WorkerGaRunner', () => {
  it('sends init/step and resolves snapshots', async () => {
    const fake = new FakeWorker()
    const runner = new WorkerGaRunner(fake)
    fake.respondWith = fakeSnapshot()
    const first = await runner.init(dataset, params(), 3)
    expect(first.bestCost).toBe(10)
    expect(fake.posted[0]).toMatchObject({ kind: 'ga-init', seed: 3 })

    fake.respondWith = fakeSnapshot({ generation: 4, evolved: 3 })
    const second = await runner.step(3)
    expect(second.generation).toBe(4)
    expect(fake.posted[1]).toMatchObject({ kind: 'ga-step', generations: 3 })
    runner.terminate()
    expect(fake.terminated).toBe(true)
  })

  it('rejects on worker errors', async () => {
    const fake = new FakeWorker()
    const runner = new WorkerGaRunner(fake)
    fake.respondWith = { kind: 'error', message: 'boom' }
    await expect(runner.init(dataset, params(), 1)).rejects.toThrow('boom')
  })

  it('rejects overlapping requests and use after terminate', async () => {
    const fake = new FakeWorker()
    const runner = new WorkerGaRunner(fake)
    const first = runner.init(dataset, params(), 1)
    await expect(runner.step(1)).rejects.toThrow('already in flight')
    fake.respondWith = null
    runner.terminate()
    await expect(first).rejects.toThrow('Terminated')
    await expect(runner.step(1)).rejects.toThrow('Terminated')
  })
})
