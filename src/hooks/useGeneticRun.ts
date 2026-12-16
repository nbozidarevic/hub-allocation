import { useEffect, useMemo, useRef, useState } from 'react'
import type { DecodedSolution } from '../lib/chromosome.ts'
import type { Dataset } from '../lib/data.ts'
import type { GaParams } from '../lib/types.ts'
import { createGaRunner, type GaRunner, type GaSnapshot } from '../workers/gaRunner.ts'

export type RunStatus = 'loading' | 'ready' | 'running' | 'paused' | 'done' | 'error'

/** 'auto' adapts to the hardware; a number means generations per second. */
export type RunSpeed = 'auto' | number

export interface RunSnapshot {
  status: RunStatus
  generation: number
  maxGenerations: number
  bestCost: number
  best: DecodedSolution | null
  history: number[]
  elapsedMs: number
  error: string | null
}

function loadingSnapshot(maxGenerations: number): RunSnapshot {
  return {
    status: 'loading',
    generation: 0,
    maxGenerations,
    bestCost: Number.NaN,
    best: null,
    history: [],
    elapsedMs: 0,
    error: null,
  }
}

function snapshotFrom(snap: GaSnapshot, status: RunStatus): RunSnapshot {
  return {
    status,
    generation: snap.generation,
    maxGenerations: snap.maxGenerations,
    bestCost: snap.bestCost,
    best: snap.best,
    history: snap.history,
    elapsedMs: snap.elapsedMs,
    error: null,
  }
}

/** Pacing for a fixed generations-per-second speed: about 10 UI updates per second. */
function pace(perSecond: number): { batch: number; intervalMs: number } {
  if (perSecond <= 10) {
    return { batch: 1, intervalMs: Math.round(1000 / Math.max(1, perSecond)) }
  }
  return { batch: Math.round(perSecond / 10), intervalMs: 100 }
}

function errorSnapshot(maxGenerations: number, error: unknown): RunSnapshot {
  return {
    ...loadingSnapshot(maxGenerations),
    status: 'error',
    error: error instanceof Error ? error.message : `${error}`,
  }
}

export interface GeneticRun {
  snapshot: RunSnapshot
  run: () => void
  pause: () => void
  stepOnce: () => void
  reset: () => void
}

/**
 * Runs a genetic algorithm through a GaRunner — a Web Worker in browsers, a
 * local runner where Workers don't exist (tests). The runner is owned per
 * mount: callers reset by remounting (via `key`) when the dataset,
 * parameters, or seed change.
 */
export function useGeneticRun(
  dataset: Dataset,
  params: GaParams,
  seed: number,
  speed: RunSpeed,
  autostart = false,
  createRunner: () => GaRunner = createGaRunner,
): GeneticRun {
  const [runner] = useState(createRunner)
  const [snapshot, setSnapshot] = useState<RunSnapshot>(() =>
    loadingSnapshot(params.maxGenerations),
  )
  const speedRef = useRef(10)
  const modeRef = useRef<RunSpeed>(speed)
  const busyRef = useRef(false)
  const pendingRunRef = useRef(false)
  // Value-stable params: callers may rebuild the object every render.
  const paramsKey = JSON.stringify(params)
  const stableParams = useMemo(() => JSON.parse(paramsKey) as GaParams, [paramsKey])

  // Mount: initialize the engine. Props are mount-fixed by contract (the
  // caller remounts on change), so this runs once per mount in practice.
  useEffect(() => {
    let cancelled = false
    runner
      .init(dataset, stableParams, seed)
      .then((snap) => {
        if (cancelled) {
          return
        }
        setSnapshot(snapshotFrom(snap, autostart || pendingRunRef.current ? 'running' : 'ready'))
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setSnapshot(errorSnapshot(stableParams.maxGenerations, e))
        }
      })
    return () => {
      cancelled = true
    }
  }, [runner, dataset, stableParams, seed, autostart])

  useEffect(() => {
    modeRef.current = speed
    if (typeof speed === 'number') {
      speedRef.current = Math.max(1, Math.floor(speed))
    }
  }, [speed])

  useEffect(() => () => runner.terminate(), [runner])

  // Timer driver: active only while running. Steps chain strictly in order.
  useEffect(() => {
    if (snapshot.status !== 'running') {
      return
    }
    let timer: number | null = null
    let cancelled = false
    const tickInterval = () => (modeRef.current === 'auto' ? 30 : pace(speedRef.current).intervalMs)
    const tickBatch = () =>
      modeRef.current === 'auto' ? speedRef.current : pace(speedRef.current).batch
    const tick = () => {
      const t0 = performance.now()
      runner
        .step(tickBatch())
        .then((snap) => {
          if (cancelled) {
            return
          }
          const dt = performance.now() - t0
          if (modeRef.current === 'auto' && snap.evolved > 0 && dt > 0) {
            speedRef.current = Math.min(500, Math.max(1, Math.round((120 * snap.evolved) / dt)))
          }
          setSnapshot(snapshotFrom(snap, snap.stopped ? 'done' : 'running'))
          if (!snap.stopped) {
            timer = window.setTimeout(tick, tickInterval())
          }
        })
        .catch((e: unknown) => {
          if (!cancelled) {
            setSnapshot((prev) => ({
              ...prev,
              status: 'error',
              error: e instanceof Error ? e.message : `${e}`,
            }))
          }
        })
    }
    timer = window.setTimeout(tick, tickInterval())
    return () => {
      cancelled = true
      if (timer !== null) {
        window.clearTimeout(timer)
      }
    }
  }, [snapshot.status, runner])

  const run = () => {
    if (snapshot.status === 'done') {
      busyRef.current = false
      setSnapshot(loadingSnapshot(stableParams.maxGenerations))
      runner
        .init(dataset, stableParams, seed)
        .then((snap) => setSnapshot(snapshotFrom(snap, 'running')))
        .catch((e: unknown) => setSnapshot(errorSnapshot(stableParams.maxGenerations, e)))
      return
    }
    if (snapshot.status === 'loading') {
      pendingRunRef.current = true
      return
    }
    if (snapshot.status === 'error') {
      return
    }
    setSnapshot((prev) => ({ ...prev, status: 'running' }))
  }

  const pause = () => {
    setSnapshot((prev) => (prev.status === 'running' ? { ...prev, status: 'paused' } : prev))
  }

  const stepOnce = () => {
    if (snapshot.status !== 'ready' && snapshot.status !== 'paused') {
      return
    }
    if (busyRef.current) {
      return
    }
    busyRef.current = true
    runner
      .step(1)
      .then((snap) => {
        busyRef.current = false
        setSnapshot(snapshotFrom(snap, snap.stopped ? 'done' : 'paused'))
      })
      .catch((e: unknown) => {
        busyRef.current = false
        setSnapshot((prev) => ({
          ...prev,
          status: 'error',
          error: e instanceof Error ? e.message : `${e}`,
        }))
      })
  }

  const reset = () => {
    busyRef.current = false
    pendingRunRef.current = false
    setSnapshot(loadingSnapshot(stableParams.maxGenerations))
    runner
      .init(dataset, stableParams, seed)
      .then((snap) => setSnapshot(snapshotFrom(snap, 'ready')))
      .catch((e: unknown) => setSnapshot(errorSnapshot(stableParams.maxGenerations, e)))
  }

  return { snapshot, run, pause, stepOnce, reset }
}
