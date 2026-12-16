import { useMemo, useState } from 'react'
import type { Point } from '../lib/data.ts'

export interface NetworkViewProps {
  /** Raw layout positions (flipped to y-down for display). */
  positions: Point[]
  hubs: number[]
  allocations: number[][]
}

interface PlacedPoint extends Point {
  index: number
  isHub: boolean
}

const WIDTH = 640
const HEIGHT = 420
const PAD = 36

function place(positions: Point[], hubs: number[]): PlacedPoint[] {
  const hubSet = new Set(hubs)
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const pt of positions) {
    minX = Math.min(minX, pt.x)
    maxX = Math.max(maxX, pt.x)
    minY = Math.min(minY, pt.y)
    maxY = Math.max(maxY, pt.y)
  }
  const spanX = Math.max(maxX - minX, 1e-9)
  const spanY = Math.max(maxY - minY, 1e-9)
  const scale = Math.min((WIDTH - 2 * PAD) / spanX, (HEIGHT - 2 * PAD) / spanY)
  const offX = (WIDTH - scale * spanX) / 2
  const offY = (HEIGHT - scale * spanY) / 2
  return positions.map((pt, index) => ({
    // Flip y so geographic layouts read naturally.
    x: offX + (pt.x - minX) * scale,
    y: HEIGHT - (offY + (pt.y - minY) * scale),
    index,
    isHub: hubSet.has(index),
  }))
}

/**
 * SVG drawing of a hub allocation: hubs in red with a dashed full mesh
 * between them, spokes from every non-hub to its allocated hubs. Hovering
 * a node spotlights its edges.
 */
export function NetworkView({ positions, hubs, allocations }: NetworkViewProps) {
  const [hovered, setHovered] = useState<number | null>(null)
  const placed = useMemo(() => place(positions, hubs), [positions, hubs])

  const hubSet = useMemo(() => new Set(hubs), [hubs])
  const mesh: Array<[number, number]> = []
  for (let i = 0; i < hubs.length; i++) {
    for (let j = i + 1; j < hubs.length; j++) {
      mesh.push([hubs[i], hubs[j]])
    }
  }
  const spokes: Array<[number, number]> = []
  for (let i = 0; i < allocations.length; i++) {
    if (hubSet.has(i)) {
      continue
    }
    for (const h of allocations[i]) {
      spokes.push([i, h])
    }
  }

  const edgeOpacity = (a: number, b: number): number => {
    if (hovered === null) {
      return 1
    }
    return hovered === a || hovered === b ? 1 : 0.12
  }

  const label = (node: PlacedPoint): string => {
    if (node.isHub) {
      return `Hub ${node.index}`
    }
    const targets = allocations[node.index]
    return targets.length === 0
      ? `Node ${node.index}`
      : `Node ${node.index} → ${targets.join(', ')}`
  }

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="network"
      role="img"
      aria-label={`Network with ${hubs.length} hubs among ${positions.length} nodes`}
    >
      <g className="edges-hub" data-testid="hub-mesh">
        {mesh.map(([a, b]) => (
          <line
            key={`${a}-${b}`}
            x1={placed[a].x}
            y1={placed[a].y}
            x2={placed[b].x}
            y2={placed[b].y}
            opacity={edgeOpacity(a, b)}
          />
        ))}
      </g>
      <g className="edges-spoke" data-testid="spokes">
        {spokes.map(([a, b], t) => (
          <line
            key={`${a}-${b}-${t}`}
            x1={placed[a].x}
            y1={placed[a].y}
            x2={placed[b].x}
            y2={placed[b].y}
            opacity={edgeOpacity(a, b)}
          />
        ))}
      </g>
      <g className="nodes">
        {placed.map((node) => (
          <g
            key={node.index}
            className={node.isHub ? 'node hub' : 'node'}
            data-testid={node.isHub ? 'hub-node' : 'plain-node'}
            onMouseEnter={() => setHovered(node.index)}
            onMouseLeave={() => setHovered(null)}
          >
            <title>{label(node)}</title>
            <circle cx={node.x} cy={node.y} r={node.isHub ? 9 : 5} />
            {(node.isHub || placed.length <= 30) && (
              <text x={node.x + 11} y={node.y + 4}>
                {node.index}
              </text>
            )}
          </g>
        ))}
      </g>
    </svg>
  )
}
