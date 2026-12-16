import { parseDataset, type Dataset, type Point } from './data.ts'
import type { Rng } from './rng.ts'
import type { DatasetType } from './types.ts'

export interface BundledDataset {
  /** e.g. 'ap.10.2.1' */
  id: string
  file: string
  type: DatasetType
  n: number
  p: number
  k: number
  /** Proven optimum, where known (OR-Library / bruteforce, see thesis). */
  optimum?: number
  /** Best value reported in the thesis, where no optimum is known. */
  thesisBest?: number
}

/**
 * Curated subset of original/data served to the demo. Optima are from
 * Table 3 of the thesis; CAB/AP-100 entries carry the thesis best instead.
 */
export const BUNDLED_DATASETS: BundledDataset[] = [
  { id: 'ap.10.2.1', file: 'ap.10.2.1.in', type: 'ap', n: 10, p: 2, k: 1, optimum: 167493.06 },
  { id: 'ap.10.3.1', file: 'ap.10.3.1.in', type: 'ap', n: 10, p: 3, k: 1, optimum: 136008.13 },
  { id: 'ap.10.4.1', file: 'ap.10.4.1.in', type: 'ap', n: 10, p: 4, k: 1, optimum: 112396.07 },
  { id: 'ap.10.5.1', file: 'ap.10.5.1.in', type: 'ap', n: 10, p: 5, k: 1, optimum: 91105.37 },
  { id: 'ap.20.2.1', file: 'ap.20.2.1.in', type: 'ap', n: 20, p: 2, k: 1, optimum: 172816.69 },
  { id: 'ap.20.3.1', file: 'ap.20.3.1.in', type: 'ap', n: 20, p: 3, k: 1, optimum: 151533.08 },
  { id: 'ap.25.2.1', file: 'ap.25.2.1.in', type: 'ap', n: 25, p: 2, k: 1, optimum: 175541.99 },
  { id: 'ap.40.2.1', file: 'ap.40.2.1.in', type: 'ap', n: 40, p: 2, k: 1, optimum: 177471.68 },
  {
    id: 'ap.100.10.4',
    file: 'ap.100.10.4.in',
    type: 'ap',
    n: 100,
    p: 10,
    k: 4,
    thesisBest: 111424.97,
  },
  {
    id: 'cab.10.2.1',
    file: 'cab.10.2.1.in',
    type: 'cab',
    n: 10,
    p: 2,
    k: 1,
    optimum: 1358732222.09,
  },
  {
    id: 'cab.10.3.1',
    file: 'cab.10.3.1.in',
    type: 'cab',
    n: 10,
    p: 3,
    k: 1,
    optimum: 1060373173.72,
  },
  { id: 'cab.15.3.1', file: 'cab.15.3.1.in', type: 'cab', n: 15, p: 3, k: 1 },
  // No reference for cab.25.5.2: the thesis table's 46.5M is ~100x below
  // what the shipped file produces under the code's cost model (exact
  // bruteforce on the smaller CAB files confirms the billion-scale), so
  // those runs must have used differently-scaled data.
  { id: 'cab.25.5.2', file: 'cab.25.5.2.in', type: 'cab', n: 25, p: 5, k: 2 },
]

export function getBundled(id: string): BundledDataset {
  const found = BUNDLED_DATASETS.find((d) => d.id === id)
  if (!found) {
    throw new Error(`Unknown bundled dataset: ${id}`)
  }
  return found
}

type FetchFn = (
  url: string,
) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>

/** Fetch a bundled .in file and parse it. */
export async function loadBundled(
  id: string,
  fetchFn: FetchFn = fetch,
  baseUrl: string = import.meta.env.BASE_URL,
): Promise<{ dataset: Dataset; meta: BundledDataset }> {
  const meta = getBundled(id)
  const response = await fetchFn(`${baseUrl}data/${meta.file}`)
  if (!response.ok) {
    throw new Error(`Could not load ${meta.file} (HTTP ${response.status})`)
  }
  return { dataset: parseDataset(await response.text(), meta.type), meta }
}

export interface RandomInstanceOptions {
  n: number
  p: number
  k: number
}

/**
 * Generate an AP-style random instance: uniform positions in a 50k square
 * and flows with a couple of dominant "big cities", like the real AP data.
 */
export function generateRandomDataset(rng: Rng, options: RandomInstanceOptions): Dataset {
  const { n, p, k } = options
  if (!Number.isInteger(n) || !Number.isInteger(p) || !Number.isInteger(k)) {
    throw new Error('n, p, k must be integers')
  }
  if (n <= 0 || p <= 0 || k <= 0 || p > n || k > p) {
    throw new Error(`Invalid dimensions n=${n} p=${p} k=${k}: need 0 < k <= p <= n`)
  }
  const positions: Point[] = []
  for (let i = 0; i < n; i++) {
    positions.push({ x: rng() * 50000, y: rng() * 50000 })
  }
  const bigCity = new Array<boolean>(n).fill(false)
  const bigCount = Math.max(1, Math.round(n / 12))
  for (let i = 0; i < bigCount; i++) {
    bigCity[Math.floor(rng() * n)] = true
  }
  const distances: Float64Array[] = []
  const amounts: Float64Array[] = []
  for (let i = 0; i < n; i++) {
    distances.push(new Float64Array(n))
    const row = new Float64Array(n)
    for (let j = 0; j < n; j++) {
      let flow = 5 + rng() * 125
      if (bigCity[i] || bigCity[j]) {
        flow *= 3
      }
      row[j] = flow
    }
    amounts.push(row)
  }
  for (let i = 0; i < n; i++) {
    distances[i][i] = 0
    for (let j = 0; j < i; j++) {
      const dx = positions[i].x - positions[j].x
      const dy = positions[i].y - positions[j].y
      const d = Math.sqrt(dx * dx + dy * dy) / 1000.0
      distances[i][j] = d
      distances[j][i] = d
    }
  }
  return {
    type: 'ap',
    n,
    p,
    k,
    positions,
    distances,
    amounts,
    collectionCost: 3,
    transferCost: 0.75,
    distributionCost: 2,
  }
}

/**
 * Node positions for drawing: real coordinates for AP data, a deterministic
 * circle for CAB data (which carries distances but no coordinates).
 */
export function layoutPositions(dataset: Dataset): Point[] {
  if (dataset.positions !== null) {
    return dataset.positions
  }
  const points: Point[] = []
  for (let i = 0; i < dataset.n; i++) {
    const angle = (2 * Math.PI * i) / dataset.n - Math.PI / 2
    points.push({ x: Math.cos(angle), y: Math.sin(angle) })
  }
  return points
}
