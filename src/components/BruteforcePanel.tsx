import { useEffect, useRef, useState } from 'react'
import { Bruteforce, countConfigurations, type BruteforceResult } from '../lib/bruteforce.ts'
import type { Dataset } from '../lib/data.ts'
import { formatCost, formatCount } from '../lib/format.ts'

/** Largest search the demo will run (about a second of work). */
export const MAX_BRUTEFORCE_CONFIGS = 1000000

export interface BruteforcePanelProps {
  dataset: Dataset | null
  /** Current GA best, for comparison once the exact optimum is known. */
  gaBest: number | null
}

type PanelState =
  | { status: 'idle' }
  | { status: 'running'; evaluated: number; total: number }
  | { status: 'done'; result: BruteforceResult }
  | { status: 'error'; message: string }

/** Exact solver for small instances, with progress and cancel. */
export function BruteforcePanel({ dataset, gaBest }: BruteforcePanelProps) {
  const [state, setState] = useState<PanelState>({ status: 'idle' })
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setState({ status: 'idle' })
  }, [dataset])

  useEffect(
    () => () => {
      controllerRef.current?.abort()
    },
    [],
  )

  if (dataset === null) {
    return <p className="muted">Load a dataset to compare against the exact optimum.</p>
  }
  const { n, p, k } = dataset
  const total = countConfigurations(n, p, k)
  const feasible = total <= MAX_BRUTEFORCE_CONFIGS

  const run = async () => {
    const controller = new AbortController()
    controllerRef.current = controller
    setState({ status: 'running', evaluated: 0, total })
    // Let the running state paint before the search starts.
    await new Promise((resolve) => setTimeout(resolve, 0))
    try {
      const result = await new Bruteforce(dataset).runChunked({
        signal: controller.signal,
        onProgress: (evaluated, t) => setState({ status: 'running', evaluated, total: t }),
      })
      setState({ status: 'done', result })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setState({ status: 'idle' })
      } else {
        setState({ status: 'error', message: e instanceof Error ? e.message : `${e}` })
      }
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null
      }
    }
  }

  const cancel = () => {
    controllerRef.current?.abort()
  }

  return (
    <div className="bruteforce">
      <p className="muted">
        {formatCount(total)} configurations
        {!feasible && <> — too many to enumerate (limit {formatCount(MAX_BRUTEFORCE_CONFIGS)}).</>}
      </p>
      {state.status === 'idle' && (
        <button type="button" disabled={!feasible} onClick={run}>
          Find exact optimum
        </button>
      )}
      {state.status === 'running' && (
        <div className="progress-row">
          <progress value={state.evaluated} max={state.total} />
          <span className="muted">
            {formatCount(state.evaluated)} / {formatCount(state.total)}
          </span>
          <button type="button" onClick={cancel}>
            Cancel
          </button>
        </div>
      )}
      {state.status === 'done' && (
        <div className="result">
          <p>
            Optimum <strong data-testid="bruteforce-cost">{formatCost(state.result.cost)}</strong>{' '}
            with hubs [{state.result.hubs.join(', ')}] — {formatCount(state.result.evaluated)}{' '}
            evaluations in {(state.result.elapsedMs / 1000).toFixed(2)}s.
          </p>
          {gaBest !== null && (
            <p className="muted" data-testid="bruteforce-compare">
              {gaBest <= state.result.cost + 1e-6 ? (
                <>The genetic algorithm matched the optimum.</>
              ) : (
                <>The genetic algorithm is {formatCost(gaBest - state.result.cost)} above it.</>
              )}
            </p>
          )}
          <button type="button" onClick={run}>
            Re-run
          </button>
        </div>
      )}
      {state.status === 'error' && <p className="error">Bruteforce failed: {state.message}</p>}
    </div>
  )
}
