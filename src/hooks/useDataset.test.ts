import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useDataset, type DatasetSelection } from './useDataset.ts'
import ap10_2_1 from '../../public/data/ap.10.2.1.in?raw'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(text: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, text: async () => text })),
  )
}

describe('useDataset', () => {
  it('loads bundled datasets over fetch', async () => {
    stubFetch(ap10_2_1)
    const selection: DatasetSelection = { kind: 'bundled', id: 'ap.10.2.1' }
    const { result } = renderHook(() => useDataset(selection))
    expect(result.current).toBeNull()
    await waitFor(() => {
      expect(result.current?.ok).toBe(true)
    })
    const loaded = result.current
    if (loaded?.ok !== true) {
      throw new Error('expected loaded dataset')
    }
    expect(loaded.dataset.n).toBe(10)
    expect(loaded.optimum).toBe(167493.06)
  })

  it('generates random datasets synchronously', async () => {
    const selection: DatasetSelection = { kind: 'random', n: 8, p: 2, k: 1, seed: 5 }
    const { result } = renderHook(() => useDataset(selection))
    await waitFor(() => {
      expect(result.current?.ok).toBe(true)
    })
    const loaded = result.current
    if (loaded?.ok !== true) {
      throw new Error('expected loaded dataset')
    }
    expect(loaded.dataset.n).toBe(8)
    expect(loaded.title).toContain('random')
  })

  it('parses custom pasted input', async () => {
    const selection: DatasetSelection = { kind: 'custom', text: ap10_2_1, type: 'ap' }
    const { result } = renderHook(() => useDataset(selection))
    await waitFor(() => {
      expect(result.current?.ok).toBe(true)
    })
    const loaded = result.current
    if (loaded?.ok !== true) {
      throw new Error('expected loaded dataset')
    }
    expect(loaded.dataset.n).toBe(10)
  })

  it('reports parse errors', async () => {
    const selection: DatasetSelection = { kind: 'custom', text: 'garbage', type: 'ap' }
    const { result } = renderHook(() => useDataset(selection))
    await waitFor(() => {
      expect(result.current?.ok).toBe(false)
    })
  })
})
