import { useMemo } from 'react'
import { formatCost } from '../lib/format.ts'

export interface CostChartProps {
  history: number[]
  optimum?: number
}

const WIDTH = 640
const HEIGHT = 180
const PAD_LEFT = 8
const PAD_TOP = 12
const PAD_BOTTOM = 22
const PAD_RIGHT = 8

/**
 * SVG line chart of best cost per generation, with an optional dashed
 * optimum line for scale.
 */
export function CostChart({ history, optimum }: CostChartProps) {
  const model = useMemo(() => {
    if (history.length === 0) {
      return null
    }
    let min = Math.min(...history)
    let max = Math.max(...history)
    if (optimum !== undefined) {
      min = Math.min(min, optimum)
      max = Math.max(max, optimum)
    }
    if (max - min < 1e-9) {
      max = min + 1
    }
    const x = (i: number) =>
      PAD_LEFT + (i * (WIDTH - PAD_LEFT - PAD_RIGHT)) / Math.max(history.length - 1, 1)
    const y = (v: number) =>
      PAD_TOP + (1 - (v - min) / (max - min)) * (HEIGHT - PAD_TOP - PAD_BOTTOM)
    const points = history.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
    return { min, max, points, x, y }
  }, [history, optimum])

  if (model === null) {
    return <p className="muted">No generations yet.</p>
  }

  const lastX = model.x(history.length - 1)
  const lastY = model.y(history[history.length - 1])

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="chart"
      role="img"
      aria-label={`Best cost over ${history.length} generations`}
    >
      {optimum !== undefined && (
        <g className="optimum" data-testid="optimum-line">
          <line x1={PAD_LEFT} y1={model.y(optimum)} x2={WIDTH - PAD_RIGHT} y2={model.y(optimum)} />
          <text x={WIDTH - PAD_RIGHT} y={model.y(optimum) - 4} textAnchor="end">
            optimum {formatCost(optimum)}
          </text>
        </g>
      )}
      <polyline points={model.points} data-testid="cost-line" />
      <circle cx={lastX} cy={lastY} r={4} data-testid="current-dot" />
      <text x={PAD_LEFT} y={HEIGHT - 6} data-testid="gen-label">
        gen {history.length}
      </text>
      <text x={WIDTH - PAD_RIGHT} y={PAD_TOP + 4} textAnchor="end" data-testid="current-value">
        {formatCost(history[history.length - 1])}
      </text>
    </svg>
  )
}
