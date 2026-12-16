import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useGeneticRun } from './useGeneticRun.ts'
import { generateRandomDataset } from '../lib/datasets.ts'
import { mulberry32 } from '../lib/rng.ts'
import type { GaParams } from '../lib/types.ts'
import { LocalGaRunner } from '../workers/gaRunner.ts'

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
const local = () => new LocalGaRunner()

describe('useGeneticRun', () => {
  it('initializes to a ready snapshot', async () => {
    const { result } = renderHook(() => useGeneticRun(dataset, params(), 1, 10, false, local))
    expect(result.current.snapshot.status).toBe('loading')
    await waitFor(() => {
      expect(result.current.snapshot.status).toBe('ready')
    })
    expect(result.current.snapshot.generation).toBe(1)
    expect(result.current.snapshot.history).toHaveLength(1)
    expect(result.current.snapshot.best?.hubs).toHaveLength(2)
  })

  it('steps a single generation on demand', async () => {
    const { result } = renderHook(() => useGeneticRun(dataset, params(), 1, 10, false, local))
    await waitFor(() => {
      expect(result.current.snapshot.status).toBe('ready')
    })
    await act(async () => {
      result.current.stepOnce()
    })
    expect(result.current.snapshot.generation).toBe(2)
    expect(result.current.snapshot.status).toBe('paused')
    expect(result.current.snapshot.history).toHaveLength(2)
  })

  it('runs to completion and restarts from run()', async () => {
    const { result } = renderHook(() => useGeneticRun(dataset, params(), 1, 10, false, local))
    await waitFor(() => {
      expect(result.current.snapshot.status).toBe('ready')
    })
    act(() => {
      result.current.run()
    })
    expect(result.current.snapshot.status).toBe('running')
    await waitFor(
      () => {
        expect(result.current.snapshot.status).toBe('done')
      },
      { timeout: 5000 },
    )
    expect(result.current.snapshot.generation).toBe(6)
    expect(result.current.snapshot.history).toHaveLength(6)

    act(() => {
      result.current.run()
    })
    await waitFor(
      () => {
        expect(result.current.snapshot.status).toBe('done')
      },
      { timeout: 5000 },
    )
    expect(result.current.snapshot.generation).toBe(6)
  })

  it('pauses and resets', async () => {
    const { result } = renderHook(() => useGeneticRun(dataset, params(), 1, 1, false, local))
    await waitFor(() => {
      expect(result.current.snapshot.status).toBe('ready')
    })
    act(() => {
      result.current.run()
    })
    act(() => {
      result.current.pause()
    })
    expect(result.current.snapshot.status).toBe('paused')
    act(() => {
      result.current.reset()
    })
    await waitFor(() => {
      expect(result.current.snapshot.status).toBe('ready')
    })
    expect(result.current.snapshot.generation).toBe(1)
  })

  it('reports invalid parameters as an error snapshot', async () => {
    const { result } = renderHook(() =>
      useGeneticRun(dataset, params({ populationSize: 3 }), 1, 10, false, local),
    )
    await waitFor(() => {
      expect(result.current.snapshot.status).toBe('error')
    })
    expect(result.current.snapshot.error).toMatch(/Population size/)
  })

  it('uses different seeds on separate mounts', async () => {
    // The engine is fixed per mount; callers remount (via `key`) to apply
    // a new configuration.
    const first = renderHook(() => useGeneticRun(dataset, params(), 1, 10, false, local))
    const second = renderHook(() => useGeneticRun(dataset, params(), 2, 10, false, local))
    await waitFor(() => {
      expect(first.result.current.snapshot.status).toBe('ready')
      expect(second.result.current.snapshot.status).toBe('ready')
    })
    // Different seed, different initial population (overwhelmingly likely).
    expect(second.result.current.snapshot.bestCost).not.toBe(first.result.current.snapshot.bestCost)
    first.unmount()
    second.unmount()
  })

  it('starts running immediately with autostart', async () => {
    const { result } = renderHook(() => useGeneticRun(dataset, params(), 1, 10, true, local))
    await waitFor(
      () => {
        expect(result.current.snapshot.status).toBe('done')
      },
      { timeout: 5000 },
    )
    expect(result.current.snapshot.generation).toBe(6)
  })

  it('completes with automatic speed', async () => {
    const { result } = renderHook(() => useGeneticRun(dataset, params(), 1, 'auto', true, local))
    await waitFor(() => {
      expect(result.current.snapshot.status).toBe('done')
    })
    expect(result.current.snapshot.generation).toBe(6)
  })
})
