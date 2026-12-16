/** Cost with thousands separators and two decimals, e.g. 167,493.06. */
export function formatCost(value: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

/** Compact counts for large numbers, e.g. 262,440 or 1.2M. */
export function formatCount(value: number): string {
  if (value < 100000) {
    return Math.round(value).toLocaleString('en-US')
  }
  if (value < 1e9) {
    return `${(value / 1e6).toFixed(1)}M`
  }
  if (value < 1e12) {
    return `${(value / 1e9).toFixed(1)}B`
  }
  return value.toExponential(1)
}

/**
 * Gap of `value` relative to a reference, e.g. +2.6%. A negative gap means
 * the value beats the reference (possible against thesis bests, which —
 * unlike proven optima — can be improved on).
 */
export function formatGap(value: number, reference: number): string {
  const pct = ((value - reference) / reference) * 100
  if (Math.abs(pct) < 0.005) {
    return 'optimal'
  }
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`
}
