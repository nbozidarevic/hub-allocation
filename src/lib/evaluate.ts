import { getTotalCost, type Dataset } from './data.ts'

/**
 * Exact mirror of the C++ evaluation double loop: for every ordered node
 * pair, the cheapest hub path over its k x k hub combinations. O(n^2 k^2).
 * Kept as the reference that the factored version is tested against.
 */
export function solutionCostNaive(dataset: Dataset, allocations: number[][]): number {
  const { n, k } = dataset
  let cost = 0
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let best = Number.POSITIVE_INFINITY
      for (let ia = 0; ia < k; ia++) {
        for (let ja = 0; ja < k; ja++) {
          const c = getTotalCost(dataset, i, allocations[i][ia], allocations[j][ja], j)
          if (c < best) {
            best = c
          }
        }
      }
      if (best !== Number.POSITIVE_INFINITY) {
        cost += best
      }
    }
  }
  return cost
}

/**
 * Factored evaluation of a hub allocation. Per pair (i, j) with finite flow
 * w >= 0, min over hub pairs (a, b) of C(i,a)+T(a,b)+D(b,j) regroups exactly
 * as min over a of [C(i,a) + min over b of (T(a,b)+D(b,j))], so the inner
 * minimum is computed once per (hub, j) instead of once per (i, j):
 * O(n k (n + p)) instead of O(n^2 k^2), about nk/(n+p) times less work
 * (3.6x for n=100, p=10, k=4). Pairs with negative or non-finite flow —
 * meaningless as transport amounts but accepted by the parser — fall back
 * to the naive loop so behavior stays identical for every input. For k = 1
 * there is no inner choice and the naive loop is already optimal.
 *
 * `hubs` must list every hub the allocations reference. The regrouping
 * changes floating-point association order, so results can differ from the
 * naive loop by ~1 ulp; optima agree to far more decimals than the
 * published tables use.
 */
export function solutionCost(dataset: Dataset, hubs: number[], allocations: number[][]): number {
  const { n, k } = dataset
  if (k === 1) {
    return solutionCostNaive(dataset, allocations)
  }
  const { amounts, distances } = dataset
  const cc = dataset.collectionCost
  const tc = dataset.transferCost
  const dc = dataset.distributionCost
  // inner[a] scratch, indexed by hub node id, reused across j columns.
  const inner = new Float64Array(n)
  let cost = 0
  for (let j = 0; j < n; j++) {
    const destHubs = allocations[j]
    for (const a of hubs) {
      let best = Number.POSITIVE_INFINITY
      for (const b of destHubs) {
        const via = tc * distances[a][b] + dc * distances[b][j]
        if (via < best) {
          best = via
        }
      }
      inner[a] = best
    }
    for (let i = 0; i < n; i++) {
      const w = amounts[i][j]
      if (w < 0 || !Number.isFinite(w)) {
        cost += naivePairCost(dataset, allocations, i, j)
        continue
      }
      let best = Number.POSITIVE_INFINITY
      for (const a of allocations[i]) {
        const via = cc * distances[i][a] + inner[a]
        if (via < best) {
          best = via
        }
      }
      if (best !== Number.POSITIVE_INFINITY) {
        cost += w * best
      }
    }
  }
  return cost
}

/** Naive k x k minimum for a single ordered pair. */
function naivePairCost(dataset: Dataset, allocations: number[][], i: number, j: number): number {
  const { k } = dataset
  let best = Number.POSITIVE_INFINITY
  for (let ia = 0; ia < k; ia++) {
    for (let ja = 0; ja < k; ja++) {
      const c = getTotalCost(dataset, i, allocations[i][ia], allocations[j][ja], j)
      if (c < best) {
        best = c
      }
    }
  }
  return best === Number.POSITIVE_INFINITY ? 0 : best
}
