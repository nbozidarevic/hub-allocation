import { useState } from 'react'
import type { DatasetSelection } from '../hooks/useDataset.ts'
import { BUNDLED_DATASETS } from '../lib/datasets.ts'
import { formatCost } from '../lib/format.ts'
import type { DatasetType } from '../lib/types.ts'

export interface DatasetPickerProps {
  selection: DatasetSelection
  onSelect: (selection: DatasetSelection) => void
}

function bundledLabel(id: string): string {
  const meta = BUNDLED_DATASETS.find((d) => d.id === id)
  if (!meta) {
    return id
  }
  const base = `${meta.id} — n=${meta.n} p=${meta.p} k=${meta.k}`
  if (meta.optimum !== undefined) {
    return `${base} (optimum ${formatCost(meta.optimum)})`
  }
  if (meta.thesisBest !== undefined) {
    return `${base} (thesis best ${formatCost(meta.thesisBest)})`
  }
  return base
}

/** Pick a bundled OR-Library instance, generate a random one, or paste input. */
export function DatasetPicker({ selection, onSelect }: DatasetPickerProps) {
  const randomDefaults = selection.kind === 'random' ? selection : { n: 12, p: 3, k: 2, seed: 1 }
  const [n, setN] = useState(randomDefaults.n)
  const [p, setP] = useState(randomDefaults.p)
  const [k, setK] = useState(randomDefaults.k)
  const [seed, setSeed] = useState(randomDefaults.seed)
  const [customType, setCustomType] = useState<DatasetType>('ap')
  const [customText, setCustomText] = useState('')

  const generate = () => {
    const nn = Math.max(2, Math.floor(n) || 2)
    const pp = Math.min(Math.max(1, Math.floor(p) || 1), nn)
    const kk = Math.min(Math.max(1, Math.floor(k) || 1), pp)
    onSelect({ kind: 'random', n: nn, p: pp, k: kk, seed: Math.floor(seed) || 0 })
  }

  return (
    <div className="picker">
      <div className="field">
        <label htmlFor="bundled-select">Library instance</label>
        <select
          id="bundled-select"
          value={selection.kind === 'bundled' ? selection.id : ''}
          onChange={(e) => onSelect({ kind: 'bundled', id: e.target.value })}
        >
          {selection.kind !== 'bundled' && <option value="">Choose a dataset…</option>}
          {BUNDLED_DATASETS.map((d) => (
            <option key={d.id} value={d.id}>
              {bundledLabel(d.id)}
            </option>
          ))}
        </select>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="random-n">Nodes</label>
          <input
            id="random-n"
            type="number"
            min={2}
            max={200}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
          />
        </div>
        <div className="field">
          <label htmlFor="random-p">Hubs</label>
          <input
            id="random-p"
            type="number"
            min={1}
            max={50}
            value={p}
            onChange={(e) => setP(Number(e.target.value))}
          />
        </div>
        <div className="field">
          <label htmlFor="random-k">Links</label>
          <input
            id="random-k"
            type="number"
            min={1}
            max={50}
            value={k}
            onChange={(e) => setK(Number(e.target.value))}
          />
        </div>
        <div className="field">
          <label htmlFor="random-seed">Seed</label>
          <input
            id="random-seed"
            type="number"
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value))}
          />
        </div>
        <div className="field field-action">
          <button type="button" onClick={generate}>
            Generate
          </button>
        </div>
      </div>
      <details className="custom-import">
        <summary>Paste your own .in file</summary>
        <div className="field">
          <label htmlFor="custom-type">Format</label>
          <select
            id="custom-type"
            value={customType}
            onChange={(e) => setCustomType(e.target.value as DatasetType)}
          >
            <option value="ap">AP (positions + flows)</option>
            <option value="cab">CAB (distance/amount pairs)</option>
          </select>
        </div>
        <textarea
          aria-label="Dataset file contents"
          rows={6}
          spellCheck={false}
          placeholder="10 2 1&#10;3 0.75 2&#10;…"
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
        />
        <button
          type="button"
          disabled={customText.trim() === ''}
          onClick={() => onSelect({ kind: 'custom', text: customText, type: customType })}
        >
          Load pasted data
        </button>
      </details>
    </div>
  )
}
