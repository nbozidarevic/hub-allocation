import { useEffect, useRef, useState } from 'react'
import { Chromosome, type DecodedSolution } from '../lib/chromosome.ts'
import type { Dataset } from '../lib/data.ts'
import { GeneticAlgorithm } from '../lib/genetic.ts'
import { mulberry32 } from '../lib/rng.ts'
import type { GaParams } from '../lib/types.ts'

export type RunStatus = 'ready' | 'running' | 'paused' | 'done' | 'error'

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

type Engine =
  { ok: true; ga: GeneticAlgorithm } | { ok: false; error: string; maxGenerations: number }

function createEngine(dataset: Dataset, params: GaParams, seed: number): Engine {
  try {
    const ga = new GeneticAlgorithm(dataset, params, mulberry32(seed))
    ga.initialize()
    return { ok: true, ga }
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : `${e}`,
      maxGenerations: params.maxGenerations,
    }
  }
}

function snapshotFrom(engine: Engine, status: RunStatus, elapsedMs: number): RunSnapshot {
  if (!engine.ok) {
    return {
      status: 'error',
      generation: 0,
      maxGenerations: engine.maxGenerations,
      bestCost: Number.NaN,
      best: null,
      history: [],
      elapsedMs,
      error: engine.error,
    }
  }
  const best: Chromosome = engine.ga.population[0]
  return {
    status,
    generation: engine.ga.currentGeneration,
    maxGenerations: engine.ga.params.maxGenerations,
    bestCost: best.getCost(),
    best: best.decode(),
    history: [...engine.ga.bestHistory],
    elapsedMs,
    error: null,
  }
}

export interface GeneticRun {
  snapshot: RunSnapshot
  run: () => void
  pause: () => void
  stepOnce: () => void
  reset: () => void
  setSpeed: (generationsPerTick: number) => void
}

/**
 * Runs a GeneticAlgorithm in animation-friendly chunks: `speed` generations
 * per timer tick. The engine is created once per mount, so callers reset the
 * run by remounting (via `key`) when the dataset, parameters, or seed change.
 */
export function useGeneticRun(
  dataset: Dataset,
  params: GaParams,
  seed: number,
  initialSpeed: number,
): GeneticRun {
  const [engine, setEngine] = useState<Engine>(() => createEngine(dataset, params, seed))
  const [snapshot, setSnapshot] = useState<RunSnapshot>(() => snapshotFrom(engine, 'ready', 0))
  const [speed, setSpeedState] = useState(initialSpeed)
  const elapsedRef = useRef(0)

  // Timer driver: active only while running.
  useEffect(() => {
    if (snapshot.status !== 'running' || !engine.ok) {
      return
    }
    const ga = engine.ga
    let timer: number | null = null
    const tick = () => {
      const t0 = performance.now()
      for (let i = 0; i < speed && !ga.stopped; i++) {
        ga.step()
      }
      elapsedRef.current += performance.now() - t0
      setSnapshot(snapshotFrom(engine, ga.stopped ? 'done' : 'running', elapsedRef.current))
      if (!ga.stopped) {
        timer = window.setTimeout(tick, 30)
      }
    }
    timer = window.setTimeout(tick, 30)
    return () => {
      if (timer !== null) {
        window.clearTimeout(timer)
      }
    }
  }, [snapshot.status, engine, speed])

  const run = () => {
    if (!engine.ok) {
      return
    }
    if (engine.ga.stopped) {
      const fresh = createEngine(dataset, params, seed)
      setEngine(fresh)
      elapsedRef.current = 0
      setSnapshot(snapshotFrom(fresh, 'running', 0))
      return
    }
    setSnapshot((prev) => ({ ...prev, status: 'running' }))
  }

  const pause = () => {
    setSnapshot((prev) => (prev.status === 'running' ? { ...prev, status: 'paused' } : prev))
  }

  const stepOnce = () => {
    if (!engine.ok || engine.ga.stopped) {
      return
    }
    const t0 = performance.now()
    engine.ga.step()
    elapsedRef.current += performance.now() - t0
    setSnapshot(snapshotFrom(engine, engine.ga.stopped ? 'done' : 'paused', elapsedRef.current))
  }

  const reset = () => {
    const fresh = createEngine(dataset, params, seed)
    setEngine(fresh)
    elapsedRef.current = 0
    setSnapshot(snapshotFrom(fresh, 'ready', 0))
  }

  const setSpeed = (generationsPerTick: number) => {
    setSpeedState(Math.max(1, Math.floor(generationsPerTick)))
  }

  return { snapshot, run, pause, stepOnce, reset, setSpeed }
}
