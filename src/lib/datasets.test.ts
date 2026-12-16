import { describe, expect, it } from 'vitest'
import {
  BUNDLED_DATASETS,
  generateRandomDataset,
  getBundled,
  layoutPositions,
  loadBundled,
} from './datasets.ts'
import { formatCost, formatCount, formatGap } from './format.ts'
import { parseDataset } from './data.ts'
import { mulberry32 } from './rng.ts'
import ap10_2_1 from '../../public/data/ap.10.2.1.in?raw'
import cab10_2_1 from '../../public/data/cab.10.2.1.in?raw'

describe('bundled datasets', () => {
  it('declares dimensions matching the filename convention', () => {
    expect(BUNDLED_DATASETS.length).toBeGreaterThan(0)
    for (const d of BUNDLED_DATASETS) {
      expect(d.id).toBe(`${d.type}.${d.n}.${d.p}.${d.k}`)
      expect(d.file).toBe(`${d.id}.in`)
    }
  })

  it('looks datasets up by id', () => {
    expect(getBundled('ap.10.2.1').optimum).toBe(167493.06)
    expect(getBundled('cab.10.2.1').optimum).toBe(1358732222.09)
    expect(getBundled('cab.10.3.1').optimum).toBe(1060373173.72)
    // cab.25.5.2 deliberately has no reference (see the registry comment).
    expect(getBundled('cab.25.5.2').optimum).toBeUndefined()
    expect(getBundled('cab.25.5.2').thesisBest).toBeUndefined()
    expect(() => getBundled('nope')).toThrow()
  })

  it('loads and parses through an injected fetch', async () => {
    const { dataset, meta } = await loadBundled('ap.10.2.1', async () => ({
      ok: true,
      status: 200,
      text: async () => ap10_2_1,
    }))
    expect(meta.n).toBe(10)
    expect(dataset.n).toBe(10)
    expect(dataset.amounts[0][0]).toBeCloseTo(75.45516, 5)
  })

  it('reports HTTP failures', async () => {
    await expect(
      loadBundled('ap.10.2.1', async () => ({ ok: false, status: 404, text: async () => '' })),
    ).rejects.toThrow('HTTP 404')
  })
})

describe('generateRandomDataset', () => {
  it('produces valid AP-style instances', () => {
    const d = generateRandomDataset(mulberry32(8), { n: 12, p: 3, k: 2 })
    expect(d.n).toBe(12)
    expect(d.p).toBe(3)
    expect(d.k).toBe(2)
    expect(d.positions).toHaveLength(12)
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 12; j++) {
        expect(d.amounts[i][j]).toBeGreaterThan(0)
        expect(d.distances[i][j]).toBe(d.distances[j][i])
      }
    }
  })

  it('is reproducible per seed', () => {
    const a = generateRandomDataset(mulberry32(8), { n: 12, p: 3, k: 2 })
    const b = generateRandomDataset(mulberry32(8), { n: 12, p: 3, k: 2 })
    const c = generateRandomDataset(mulberry32(9), { n: 12, p: 3, k: 2 })
    expect(a.amounts[0][0]).toBe(b.amounts[0][0])
    expect(a.amounts[0][0]).not.toBe(c.amounts[0][0])
  })

  it('rejects invalid dimensions', () => {
    expect(() => generateRandomDataset(mulberry32(1), { n: 5, p: 6, k: 1 })).toThrow()
    expect(() => generateRandomDataset(mulberry32(1), { n: 5, p: 3, k: 4 })).toThrow()
  })
})

describe('layoutPositions', () => {
  it('uses real coordinates for AP data', () => {
    const d = parseDataset(ap10_2_1, 'ap')
    expect(layoutPositions(d)).toBe(d.positions)
  })

  it('falls back to a circle for CAB data', () => {
    const d = parseDataset(cab10_2_1, 'cab')
    const points = layoutPositions(d)
    expect(points).toHaveLength(10)
    for (const pt of points) {
      expect(Math.hypot(pt.x, pt.y)).toBeCloseTo(1, 9)
    }
  })
})

describe('formatting', () => {
  it('formats costs, counts, and gaps', () => {
    expect(formatCost(167493.06)).toBe('167,493.06')
    expect(formatCount(11520)).toBe('11,520')
    expect(formatCount(262440)).toBe('0.3M')
    expect(formatGap(167493.06, 167493.06)).toBe('optimal')
    expect(formatGap(139157.14, 135624.88)).toBe('+2.6%')
    expect(formatGap(110002.77, 111424.97)).toBe('-1.3%')
  })
})
