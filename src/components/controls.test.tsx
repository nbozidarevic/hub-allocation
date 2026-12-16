import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BruteforcePanel } from './BruteforcePanel.tsx'
import { DatasetPicker } from './DatasetPicker.tsx'
import { ParamsForm } from './ParamsForm.tsx'
import type { DatasetSelection } from '../hooks/useDataset.ts'
import { parseDataset } from '../lib/data.ts'
import { generateRandomDataset } from '../lib/datasets.ts'
import { mulberry32 } from '../lib/rng.ts'
import { DEFAULT_GA_PARAMS } from '../lib/types.ts'
import ap40_2_1 from '../../public/data/ap.40.2.1.in?raw'

describe('DatasetPicker', () => {
  it('selects a bundled dataset', () => {
    const onSelect = vi.fn()
    const selection: DatasetSelection = { kind: 'bundled', id: 'ap.10.2.1' }
    render(<DatasetPicker selection={selection} onSelect={onSelect} />)
    fireEvent.change(screen.getByLabelText('Library instance'), { target: { value: 'ap.20.2.1' } })
    expect(onSelect).toHaveBeenCalledWith({ kind: 'bundled', id: 'ap.20.2.1' })
  })

  it('generates a random dataset from the form', () => {
    const onSelect = vi.fn()
    const selection: DatasetSelection = { kind: 'bundled', id: 'ap.10.2.1' }
    render(<DatasetPicker selection={selection} onSelect={onSelect} />)
    fireEvent.change(screen.getByLabelText('Nodes'), { target: { value: '15' } })
    fireEvent.click(screen.getByText('Generate'))
    expect(onSelect).toHaveBeenCalledWith({ kind: 'random', n: 15, p: 3, k: 2, seed: 1 })
  })

  it('loads pasted custom data', () => {
    const onSelect = vi.fn()
    const selection: DatasetSelection = { kind: 'bundled', id: 'ap.10.2.1' }
    render(<DatasetPicker selection={selection} onSelect={onSelect} />)
    fireEvent.change(screen.getByLabelText('Dataset file contents'), {
      target: { value: '3 1 1\n3 0.75 2\n0 0\n1 0\n0 1\n1 1 1\n1 1 1\n1 1 1' },
    })
    fireEvent.click(screen.getByText('Load pasted data'))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ kind: 'custom', type: 'ap' }))
  })
})

describe('ParamsForm', () => {
  it('edits numeric parameters', () => {
    const onParams = vi.fn()
    render(<ParamsForm params={DEFAULT_GA_PARAMS} seed={7} onParams={onParams} onSeed={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Population'), { target: { value: '64' } })
    expect(onParams).toHaveBeenCalledWith({ ...DEFAULT_GA_PARAMS, populationSize: 64 })
  })

  it('disables duplicate fixing for one-point crossover', () => {
    const { rerender } = render(
      <ParamsForm params={DEFAULT_GA_PARAMS} seed={7} onParams={vi.fn()} onSeed={vi.fn()} />,
    )
    expect(screen.getByLabelText('Duplicates')).toBeDisabled()
    rerender(
      <ParamsForm
        params={{ ...DEFAULT_GA_PARAMS, crossover: 'two-point' }}
        seed={7}
        onParams={vi.fn()}
        onSeed={vi.fn()}
      />,
    )
    expect(screen.getByLabelText('Duplicates')).not.toBeDisabled()
  })

  it('randomizes the seed', () => {
    const onSeed = vi.fn()
    render(<ParamsForm params={DEFAULT_GA_PARAMS} seed={7} onParams={vi.fn()} onSeed={onSeed} />)
    fireEvent.click(screen.getByTitle('Random seed'))
    expect(onSeed).toHaveBeenCalledWith(expect.any(Number))
  })
})

describe('BruteforcePanel', () => {
  it('finds the optimum on a tiny instance', async () => {
    const dataset = generateRandomDataset(mulberry32(4), { n: 6, p: 2, k: 1 })
    render(<BruteforcePanel dataset={dataset} gaBest={null} />)
    fireEvent.click(screen.getByText('Find exact optimum'))
    await waitFor(() => {
      expect(screen.getByTestId('bruteforce-cost')).toBeDefined()
    })
  })

  it('compares against the GA best', async () => {
    const dataset = generateRandomDataset(mulberry32(4), { n: 6, p: 2, k: 1 })
    render(<BruteforcePanel dataset={dataset} gaBest={Number.POSITIVE_INFINITY} />)
    fireEvent.click(screen.getByText('Find exact optimum'))
    await waitFor(() => {
      expect(screen.getByTestId('bruteforce-compare').textContent).toMatch(/above it/)
    })
  })

  it('refuses infeasible searches', () => {
    const dataset = parseDataset(ap40_2_1, 'ap')
    render(<BruteforcePanel dataset={dataset} gaBest={null} />)
    expect(screen.getByText('Find exact optimum')).toBeDisabled()
    expect(screen.getByText(/too many to enumerate/)).toBeDefined()
  })
})
