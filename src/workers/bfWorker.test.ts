import { describe, expect, it } from 'vitest'
import { countConfigurations } from '../lib/bruteforce.ts'
import { generateRandomDataset } from '../lib/datasets.ts'
import { mulberry32 } from '../lib/rng.ts'
import { createBfWorkerHandler } from './bfWorkerHandler.ts'
import { LocalBruteforceRunner, WorkerBruteforceRunner } from './bfRunner.ts'
import type { BruteforceResult } from '../lib/bruteforce.ts'
import type { BfDoneMessage, BfProgressMessage, WorkerErrorMessage } from './protocol.ts'

const dataset = generateRandomDataset(mulberry32(4), { n: 6, p: 2, k: 1 })

describe('createBfWorkerHandler', () => {
  it('runs to completion with progress', async () => {
    const posted: Array<BfProgressMessage | BfDoneMessage | WorkerErrorMessage> = []
    const handle = createBfWorkerHandler((message) => posted.push(message))
    handle({ kind: 'bf-run', dataset })
    await new Promise<void>((resolve) => {
      const check = () => {
        if (posted.some((m) => m.kind === 'bf-done' || m.kind === 'error')) {
          resolve()
        } else {
          setTimeout(check, 5)
        }
      }
      check()
    })
    const last = posted[posted.length - 1]
    if (last.kind !== 'bf-done') {
      throw new Error(`expected done, got ${last.kind}`)
    }
    expect(last.result.evaluated).toBe(countConfigurations(6, 2, 1))
    expect(posted.filter((m) => m.kind === 'bf-progress').length).toBeGreaterThan(0)
  })
})

describe('LocalBruteforceRunner', () => {
  it('runs and reports progress', async () => {
    const runner = new LocalBruteforceRunner()
    const seen: Array<[number, number]> = []
    const result = await runner.run(dataset, (evaluated, total) => {
      seen.push([evaluated, total])
    })
    expect(result.evaluated).toBe(countConfigurations(6, 2, 1))
    expect(seen.length).toBeGreaterThan(0)
    expect(seen[seen.length - 1][1]).toBe(countConfigurations(6, 2, 1))
  })

  it('aborts an in-flight run', async () => {
    const runner = new LocalBruteforceRunner()
    const promise = runner.run(dataset, () => {
      runner.abort()
    })
    let thrown: unknown = null
    try {
      await promise
    } catch (e) {
      thrown = e
    }
    expect(thrown).toBeInstanceOf(DOMException)
    expect((thrown as DOMException).name).toBe('AbortError')
  })

  it('rejects after terminate', async () => {
    const runner = new LocalBruteforceRunner()
    runner.terminate()
    await expect(runner.run(dataset, () => {})).rejects.toThrow('Terminated')
  })
})

class FakeWorker {
  onmessage: ((event: { data: unknown }) => void) | null = null
  onerror: ((event: { message: string }) => void) | null = null
  posted: unknown[] = []
  terminated = false

  postMessage(message: unknown): void {
    this.posted.push(message)
  }

  terminate(): void {
    this.terminated = true
  }

  emit(data: unknown): void {
    queueMicrotask(() => this.onmessage?.({ data }))
  }
}

function fakeResult(): BruteforceResult {
  return { cost: 42, hubs: [0], allocations: [[0]], evaluated: 8, elapsedMs: 1 }
}

describe('WorkerBruteforceRunner', () => {
  it('forwards progress and resolves on done', async () => {
    const fake = new FakeWorker()
    const runner = new WorkerBruteforceRunner(() => fake)
    const seen: Array<[number, number]> = []
    const promise = runner.run(dataset, (evaluated, total) => {
      seen.push([evaluated, total])
    })
    expect(fake.posted).toEqual([{ kind: 'bf-run', dataset }])
    fake.emit({ kind: 'bf-progress', evaluated: 4, total: 8 })
    fake.emit({ kind: 'bf-done', result: fakeResult() })
    const result = await promise
    expect(result.cost).toBe(42)
    // Progress arrived before completion.
    await Promise.resolve()
    expect(seen).toEqual([[4, 8]])
    runner.terminate()
  })

  it('rejects on worker errors', async () => {
    const fake = new FakeWorker()
    const runner = new WorkerBruteforceRunner(() => fake)
    const promise = runner.run(dataset, () => {})
    fake.emit({ kind: 'error', message: 'boom' })
    await expect(promise).rejects.toThrow('boom')
  })

  it('aborts by replacing the worker and stays usable', async () => {
    const workers: FakeWorker[] = []
    const runner = new WorkerBruteforceRunner(() => {
      const fake = new FakeWorker()
      workers.push(fake)
      return fake
    })
    const promise = runner.run(dataset, () => {})
    runner.abort()
    await expect(promise).rejects.toThrow('Aborted')
    expect(workers).toHaveLength(2)
    expect(workers[0].terminated).toBe(true)

    const retry = runner.run(dataset, () => {})
    workers[1].emit({ kind: 'bf-done', result: fakeResult() })
    await expect(retry).resolves.toMatchObject({ cost: 42 })
  })
})
