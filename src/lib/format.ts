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

/** Gap of `value` above `optimum` as a percent string, e.g. +2.6%. */
export function formatGap(value: number, optimum: number): string {
  const pct = ((value - optimum) / optimum) * 100
  if (Math.abs(pct) < 0.005) {
    return 'optimal'
  }
  return `+${pct.toFixed(1)}%`
}
