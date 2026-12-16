import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'
import ap10_2_1 from '../public/data/ap.10.2.1.in?raw'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('App', () => {
  it('loads the default dataset and evolves to the optimum', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, text: async () => ap10_2_1 })),
    )
    render(<App />)
    expect(screen.getByText('Hub Allocation')).toBeDefined()
    expect(screen.getByText('OR-Library').getAttribute('href')).toContain('orlib/phubinfo')
    expect(screen.getByText('Mathprog-ORlib').getAttribute('href')).toBe(
      'https://github.com/andreas-ernst/Mathprog-ORlib',
    )

    // Dataset loads into a null state: no hubs, no cost, nothing started.
    await waitFor(() => {
      expect(screen.getByTestId('best-cost')).toBeDefined()
    })
    expect(screen.getByTestId('best-cost').textContent).toBe('—')
    expect(screen.getByTestId('hubs').textContent).toBe('—')
    expect(screen.queryAllByTestId('hub-node')).toHaveLength(0)
    expect(screen.getAllByTestId('plain-node')).toHaveLength(10)
    expect(screen.getByText(/not started yet/)).toBeDefined()

    // The run waits for the user to start it; default speed is a watchable 10 gen/s.
    expect(screen.getByLabelText('Speed')).toHaveValue('10')
    // Run it at full speed for the test.
    fireEvent.change(screen.getByLabelText('Speed'), { target: { value: 'auto' } })
    fireEvent.click(screen.getByText('Start'))

    // The network draws two hubs once started.
    await waitFor(() => {
      expect(screen.getAllByTestId('hub-node')).toHaveLength(2)
    })

    // The default run (thesis settings, seed 2013) reaches the known optimum.
    await waitFor(
      () => {
        expect(screen.getByTestId('best-cost').textContent).toBe('167,493.06')
      },
      { timeout: 15000 },
    )
    expect(screen.getByTestId('gap').textContent).toMatch(/optimal/)
  }, 30000)
})
