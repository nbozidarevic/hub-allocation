import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Chromosome } from '../lib/chromosome.ts'
import { parseDataset } from '../lib/data.ts'
import { layoutPositions } from '../lib/datasets.ts'
import { mulberry32 } from '../lib/rng.ts'
import { NetworkView } from './NetworkView.tsx'
import { CostChart } from './CostChart.tsx'
import ap10_2_1 from '../../public/data/ap.10.2.1.in?raw'

describe('NetworkView', () => {
  function setup() {
    const dataset = parseDataset(ap10_2_1, 'ap')
    const solution = Chromosome.random(mulberry32(2), dataset).decode()
    const view = render(
      <NetworkView
        positions={layoutPositions(dataset)}
        hubs={solution.hubs}
        allocations={solution.allocations}
      />,
    )
    return { dataset, solution, ...view }
  }

  it('draws one node per location with hubs marked', () => {
    setup()
    expect(screen.getAllByTestId('hub-node')).toHaveLength(2)
    expect(screen.getAllByTestId('plain-node')).toHaveLength(8)
  })

  it('draws the hub mesh plus one spoke per allocation', () => {
    const { container } = setup()
    // C(2,2) = 1 mesh edge; (10-2)*1 = 8 spokes.
    expect(container.querySelectorAll('[data-testid="hub-mesh"] line')).toHaveLength(1)
    expect(container.querySelectorAll('[data-testid="spokes"] line')).toHaveLength(8)
  })

  it('draws bare nodes with no hubs or edges', () => {
    const dataset = parseDataset(ap10_2_1, 'ap')
    const { container } = render(
      <NetworkView
        positions={layoutPositions(dataset)}
        hubs={[]}
        allocations={Array.from({ length: dataset.n }, () => [])}
      />,
    )
    expect(screen.getAllByTestId('plain-node')).toHaveLength(10)
    expect(screen.queryAllByTestId('hub-node')).toHaveLength(0)
    expect(container.querySelectorAll('line')).toHaveLength(0)
  })

  it('spotlights edges of the hovered node', () => {
    const { container } = setup()
    const plain = screen.getAllByTestId('plain-node')[0]
    fireEvent.mouseEnter(plain)
    const opacities = [...container.querySelectorAll('line')].map((line) =>
      line.getAttribute('opacity'),
    )
    expect(opacities).toContain('1')
    expect(opacities).toContain('0.12')
    fireEvent.mouseLeave(plain)
    expect(
      [...container.querySelectorAll('line')].every((line) => line.getAttribute('opacity') === '1'),
    ).toBe(true)
  })
})

describe('CostChart', () => {
  it('plots the history with an optimum line', () => {
    const { container } = render(<CostChart history={[200, 150, 120, 120]} optimum={100} />)
    const line = container.querySelector('[data-testid="cost-line"]')
    expect(line?.getAttribute('points')?.split(' ')).toHaveLength(4)
    expect(screen.getByTestId('optimum-line')).toBeDefined()
    expect(screen.getByTestId('gen-label').textContent).toBe('gen 4')
  })

  it('renders a placeholder without history', () => {
    render(<CostChart history={[]} />)
    expect(screen.getByText('No generations yet.')).toBeDefined()
  })
})
