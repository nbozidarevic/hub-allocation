import { useEffect, useState } from 'react'
import { parseDataset, type Dataset } from '../lib/data.ts'
import { generateRandomDataset, loadBundled } from '../lib/datasets.ts'
import { mulberry32 } from '../lib/rng.ts'
import type { DatasetType } from '../lib/types.ts'

export type DatasetSelection =
  | { kind: 'bundled'; id: string }
  | { kind: 'random'; n: number; p: number; k: number; seed: number }
  | { kind: 'custom'; text: string; type: DatasetType }

export type LoadedDataset =
  | { ok: true; dataset: Dataset; title: string; optimum?: number; thesisBest?: number }
  | { ok: false; error: string }

/**
 * Resolves a DatasetSelection into a parsed Dataset: bundled entries are
 * fetched, random ones generated, custom ones parsed. Stale loads are
 * discarded so quick picker changes can't clobber each other.
 */
export function useDataset(selection: DatasetSelection | null): LoadedDataset | null {
  const [loaded, setLoaded] = useState<LoadedDataset | null>(null)
  const key = JSON.stringify(selection)

  useEffect(() => {
    // JSON round-trips the selection so the effect keys on value, not identity.
    const current = JSON.parse(key) as DatasetSelection | null
    if (current === null) {
      setLoaded(null)
      return
    }
    let cancelled = false
    setLoaded(null)
    ;(async () => {
      try {
        if (current.kind === 'bundled') {
          const { dataset, meta } = await loadBundled(current.id)
          if (!cancelled) {
            setLoaded({
              ok: true,
              dataset,
              title: meta.id,
              optimum: meta.optimum,
              thesisBest: meta.thesisBest,
            })
          }
        } else if (current.kind === 'random') {
          const dataset = generateRandomDataset(mulberry32(current.seed >>> 0), current)
          if (!cancelled) {
            const { n, p, k, seed } = current
            setLoaded({ ok: true, dataset, title: `random n=${n} p=${p} k=${k} seed=${seed}` })
          }
        } else {
          const dataset = parseDataset(current.text, current.type)
          if (!cancelled) {
            const { n, p, k } = dataset
            setLoaded({ ok: true, dataset, title: `custom n=${n} p=${p} k=${k}` })
          }
        }
      } catch (e) {
        if (!cancelled) {
          setLoaded({ ok: false, error: e instanceof Error ? e.message : `${e}` })
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [key])

  return loaded
}
