import type { DatasetType } from './types.ts'

export interface Point {
  x: number
  y: number
}

/**
 * Problem instance. Direct port of the C++ Data class: `n` nodes, `p` hubs
 * to choose, `k` hubs each non-hub connects to, plus the distance and
 * transport-amount matrices and the collection/transfer/distribution
 * cost coefficients.
 */
export interface Dataset {
  type: DatasetType
  n: number
  p: number
  k: number
  /** Node coordinates (AP datasets only; CAB datasets carry distances). */
  positions: Point[] | null
  distances: Float64Array[]
  amounts: Float64Array[]
  collectionCost: number
  transferCost: number
  distributionCost: number
}

/**
 * Parse an AP or CAB dataset. The C++ code reads with scanf, which is purely
 * token-based (line breaks are insignificant — some AP files put the three
 * cost coefficients on one line, others on three), so this parser splits on
 * whitespace too. Unlike scanf it validates the input and throws on errors.
 */
export function parseDataset(text: string, type: DatasetType): Dataset {
  const tokens = text.trim().split(/\s+/)
  let pos = 0
  const next = (): number => {
    if (pos >= tokens.length) {
      throw new Error(`Unexpected end of input at token ${pos}`)
    }
    const value = Number(tokens[pos])
    pos++
    if (!Number.isFinite(value)) {
      throw new Error(`Invalid number: "${tokens[pos - 1]}"`)
    }
    return value
  }

  const n = next()
  const p = next()
  const k = next()
  if (!Number.isInteger(n) || !Number.isInteger(p) || !Number.isInteger(k)) {
    throw new Error(`n, p, k must be integers, got ${n} ${p} ${k}`)
  }
  if (n <= 0 || p <= 0 || k <= 0 || p > n || k > p) {
    throw new Error(`Invalid dimensions n=${n} p=${p} k=${k}: need 0 < k <= p <= n`)
  }

  const collectionCost = next()
  const transferCost = next()
  const distributionCost = next()

  const distances: Float64Array[] = []
  const amounts: Float64Array[] = []
  for (let i = 0; i < n; i++) {
    distances.push(new Float64Array(n))
    amounts.push(new Float64Array(n))
  }

  let positions: Point[] | null = null
  if (type === 'ap') {
    positions = []
    for (let i = 0; i < n; i++) {
      positions.push({ x: next(), y: next() })
    }
    calculateDistances(positions, distances)
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        amounts[i][j] = next()
      }
    }
  } else {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        distances[i][j] = next()
        amounts[i][j] = next()
      }
    }
  }

  if (pos !== tokens.length) {
    throw new Error(`Trailing data: expected ${pos} tokens, got ${tokens.length}`)
  }

  return {
    type,
    n,
    p,
    k,
    positions,
    distances,
    amounts,
    collectionCost,
    transferCost,
    distributionCost,
  }
}

/** Euclidean distances scaled by 1/1000, mirroring Data::calculateDistances. */
function calculateDistances(positions: Point[], distances: Float64Array[]): void {
  const n = positions.length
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
}

export function getCost(d: Dataset, i: number, j: number, amount: number): number {
  return d.distances[i][j] * amount
}

export function getCollectionCost(d: Dataset, i: number, j: number, amount: number): number {
  return d.collectionCost * getCost(d, i, j, amount)
}

export function getTransferCost(d: Dataset, i: number, j: number, amount: number): number {
  return d.transferCost * getCost(d, i, j, amount)
}

export function getDistributionCost(d: Dataset, i: number, j: number, amount: number): number {
  return d.distributionCost * getCost(d, i, j, amount)
}

/**
 * Cost of shipping amounts[start][end] along start -> hubA -> hubB -> end.
 * Mirrors Data::getTotalCost.
 */
export function getTotalCost(
  d: Dataset,
  start: number,
  hubA: number,
  hubB: number,
  end: number,
): number {
  const amount = d.amounts[start][end]
  return (
    getCollectionCost(d, start, hubA, amount) +
    getTransferCost(d, hubA, hubB, amount) +
    getDistributionCost(d, hubB, end, amount)
  )
}
