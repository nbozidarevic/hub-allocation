import { useEffect, useMemo, useRef, useState } from 'react'
import { useGeneticRun, type RunSpeed } from '../hooks/useGeneticRun.ts'
import type { Dataset } from '../lib/data.ts'
import { layoutPositions } from '../lib/datasets.ts'
import { formatCost, formatGap } from '../lib/format.ts'
import type { GaParams } from '../lib/types.ts'
import { CostChart } from './CostChart.tsx'
import { NetworkView } from './NetworkView.tsx'

export interface RunViewProps {
  dataset: Dataset
  title: string
  optimum?: number
  thesisBest?: number
  params: GaParams
  seed: number
  /** Fired once per completed run with the final best cost. */
  onDone?: (bestCost: number) => void
}

type SpeedMode = RunSpeed

const EMPTY_NUMBERS: number[] = []

const STATUS_LABEL: Record<string, string> = {
  loading: 'Loading',
  ready: 'Ready',
  running: 'Running',
  paused: 'Paused',
  done: 'Done',
  error: 'Error',
}

/**
 * One live GA run: transport controls, stats, network drawing, cost chart.
 * Mounted with a `key` covering dataset + params + seed so any config
 * change restarts the run from scratch.
 */
export function RunView({
  dataset,
  title,
  optimum,
  thesisBest,
  params,
  seed,
  onDone,
}: RunViewProps) {
  const [speedMode, setSpeedMode] = useState<SpeedMode>(10)
  const speed = speedMode

  const { snapshot, run, pause, stepOnce, reset } = useGeneticRun(dataset, params, seed, speed)
  // Nothing has evolved until the user starts or steps: keep stats, network,
  // and chart in a null state instead of flashing the random initial draw.
  const [started, setStarted] = useState(false)
  const start = () => {
    setStarted(true)
    run()
  }
  const step = () => {
    setStarted(true)
    stepOnce()
  }
  const resetRun = () => {
    setStarted(false)
    reset()
  }
  const showData = started && snapshot.status !== 'loading'
  const positions = useMemo(() => layoutPositions(dataset), [dataset])
  const emptyAllocations = useMemo(
    () => Array.from({ length: dataset.n }, (): number[] => []),
    [dataset.n],
  )
  const shownBest = showData ? snapshot.best : null
  const notifiedRef = useRef(false)
  useEffect(() => {
    if (snapshot.status === 'running') {
      notifiedRef.current = false
    } else if (snapshot.status === 'done' && !notifiedRef.current) {
      notifiedRef.current = true
      onDone?.(snapshot.bestCost)
    }
  }, [snapshot, onDone])

  const reference = optimum ?? thesisBest
  const referenceLabel = optimum !== undefined ? 'optimum' : 'thesis best'

  // Rough work estimate (~20M cost ops per second in the browser).
  const { n, k } = dataset
  const estSeconds = (params.populationSize * params.maxGenerations * n * n * k * k) / 20000000
  const heavy = params.stopping === 'max-generations' && estSeconds > 30

  return (
    <div className="run">
      <div className="run-head">
        <div>
          <h2>{title}</h2>
          <p className="muted">
            n={dataset.n} p={dataset.p} k={dataset.k} · {dataset.type.toUpperCase()} ·{' '}
            {STATUS_LABEL[snapshot.status]} ·{' '}
            {showData
              ? `generation ${snapshot.generation}/${snapshot.maxGenerations}`
              : 'not started yet'}
          </p>
        </div>
        <div className="transport">
          {snapshot.status === 'running' ? (
            <button type="button" onClick={pause}>
              Pause
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              onClick={start}
              disabled={snapshot.status === 'error'}
            >
              {snapshot.status === 'done'
                ? 'Run again'
                : snapshot.status === 'paused'
                  ? 'Resume'
                  : 'Start'}
            </button>
          )}
          <button
            type="button"
            onClick={step}
            disabled={snapshot.status === 'running' || snapshot.status === 'error'}
            title="Evolve one generation"
          >
            Step
          </button>
          <button type="button" onClick={resetRun} title="Restart with the same seed">
            Reset
          </button>
          <label className="speed">
            Speed
            <select
              value={speedMode === 'auto' ? 'auto' : String(speedMode)}
              onChange={(e) =>
                setSpeedMode(e.target.value === 'auto' ? 'auto' : Number(e.target.value))
              }
            >
              <option value="auto">Auto</option>
              <option value="1">1 gen/s</option>
              <option value="10">10 gen/s</option>
              <option value="50">50 gen/s</option>
              <option value="200">200 gen/s</option>
            </select>
          </label>
        </div>
      </div>

      <progress
        className="gen-progress"
        value={showData ? snapshot.generation : 0}
        max={Math.max(snapshot.maxGenerations, 1)}
      />

      {heavy && (
        <p className="warning" data-testid="heavy-warning">
          Heads up: this configuration may take several minutes. Consider fewer generations or a
          smaller population — or switch stopping to “No improvement”.
        </p>
      )}

      {snapshot.status === 'error' ? (
        <p className="error">Could not start: {snapshot.error}</p>
      ) : snapshot.status === 'loading' ? (
        <p className="muted">Initializing…</p>
      ) : (
        <>
          <div className="stats">
            <div className="stat">
              <span className="stat-label">Best cost</span>
              <span className="stat-value" data-testid="best-cost">
                {showData ? formatCost(snapshot.bestCost) : '—'}
              </span>
            </div>
            <div className="stat">
              <span className="stat-label">Hubs</span>
              <span className="stat-value hubs" data-testid="hubs">
                {showData ? (snapshot.best?.hubs ?? []).join(', ') : '—'}
              </span>
            </div>
            {reference !== undefined && (
              <div className="stat">
                <span className="stat-label">Gap to {referenceLabel}</span>
                <span className="stat-value" data-testid="gap">
                  {showData ? (
                    <>
                      {formatGap(snapshot.bestCost, reference)} ({formatCost(reference)})
                    </>
                  ) : (
                    '—'
                  )}
                </span>
              </div>
            )}
            <div className="stat">
              <span className="stat-label">Evolved in</span>
              <span className="stat-value">
                {showData ? `${(snapshot.elapsedMs / 1000).toFixed(2)}s` : '—'}
              </span>
            </div>
          </div>

          <NetworkView
            positions={positions}
            hubs={shownBest?.hubs ?? EMPTY_NUMBERS}
            allocations={shownBest?.allocations ?? emptyAllocations}
          />
          <CostChart history={showData ? snapshot.history : []} optimum={optimum} />
        </>
      )}
    </div>
  )
}
