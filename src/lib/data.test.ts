import { describe, expect, it } from 'vitest'
import {
  getCollectionCost,
  getDistributionCost,
  getTotalCost,
  getTransferCost,
  parseDataset,
} from './data.ts'
import ap10_2_1 from '../../public/data/ap.10.2.1.in?raw'
import ap20_2_1 from '../../public/data/ap.20.2.1.in?raw'
import cab10_2_1 from '../../public/data/cab.10.2.1.in?raw'

describe('parseDataset', () => {
  it('parses AP files with single-line cost coefficients', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    expect(d.n).toBe(10)
    expect(d.p).toBe(2)
    expect(d.k).toBe(1)
    expect(d.collectionCost).toBe(3)
    expect(d.transferCost).toBe(0.75)
    expect(d.distributionCost).toBe(2)
    expect(d.positions).not.toBeNull()
    expect(d.positions).toHaveLength(10)
    expect(d.positions?.[0].x).toBeCloseTo(20355.966023, 6)
    // Spot-check the flow matrix against the raw file.
    expect(d.amounts[0][0]).toBeCloseTo(75.45516, 5)
    expect(d.amounts[9][9]).toBeCloseTo(63.32784, 5)
  })

  it('computes Euclidean distances scaled by 1/1000', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const dx = 20355.966023 - 39988.59202
    const dy = 16167.127237 - 19773.197847
    const expected = Math.sqrt(dx * dx + dy * dy) / 1000.0
    expect(d.distances[0][1]).toBeCloseTo(expected, 9)
    expect(d.distances[1][0]).toBe(d.distances[0][1])
    expect(d.distances[0][0]).toBe(0)
  })

  it('parses AP files with split cost coefficients', () => {
    // ap.20.2.1.in puts collection/transfer/distribution on separate lines;
    // scanf-style token parsing must accept both layouts.
    const d = parseDataset(ap20_2_1, 'ap')
    expect(d.n).toBe(20)
    expect(d.p).toBe(2)
    expect(d.k).toBe(1)
    expect(d.collectionCost).toBe(3)
    expect(d.transferCost).toBe(0.75)
    expect(d.distributionCost).toBe(2)
    expect(d.positions).toHaveLength(20)
  })

  it('parses CAB distance/amount pairs', () => {
    const d = parseDataset(cab10_2_1, 'cab')
    expect(d.n).toBe(10)
    expect(d.p).toBe(2)
    expect(d.k).toBe(1)
    expect(d.positions).toBeNull()
    expect(d.distances[0][1]).toBeCloseTo(6469, 6)
    expect(d.amounts[0][1]).toBeCloseTo(576.963, 6)
    expect(d.distances[0][0]).toBe(0)
    expect(d.amounts[0][0]).toBe(0)
  })

  it('rejects malformed input', () => {
    expect(() => parseDataset('', 'ap')).toThrow()
    expect(() => parseDataset('10 2 1\n3 0.75 2\n', 'ap')).toThrow() // truncated
    expect(() => parseDataset('10 20 1\n3 0.75 2\n', 'ap')).toThrow() // p > n
    expect(() => parseDataset('10 2 5\n3 0.75 2\n', 'ap')).toThrow() // k > p
    expect(() => parseDataset(`${ap10_2_1} 123`, 'ap')).toThrow() // trailing data
    expect(() => parseDataset('10 2 one\n3 0.75 2\n', 'ap')).toThrow() // not a number
  })
})

describe('cost functions', () => {
  it('scales distance x amount by the right coefficient', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const amount = 100
    const base = d.distances[0][1] * amount
    expect(getCollectionCost(d, 0, 1, amount)).toBeCloseTo(3 * base, 9)
    expect(getTransferCost(d, 0, 1, amount)).toBeCloseTo(0.75 * base, 9)
    expect(getDistributionCost(d, 0, 1, amount)).toBeCloseTo(2 * base, 9)
  })

  it('adds collection + transfer + distribution along the hub path', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    const amount = d.amounts[0][9]
    const expected =
      3 * d.distances[0][2] * amount +
      0.75 * d.distances[2][5] * amount +
      2 * d.distances[5][9] * amount
    expect(getTotalCost(d, 0, 2, 5, 9)).toBeCloseTo(expected, 9)
  })
})
