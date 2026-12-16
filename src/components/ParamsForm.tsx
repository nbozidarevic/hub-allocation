import type {
  CrossoverStrategy,
  DuplicatesStrategy,
  GaParams,
  SelectionStrategy,
  StoppingCriteria,
} from '../lib/types.ts'

export interface ParamsFormProps {
  params: GaParams
  seed: number
  onParams: (params: GaParams) => void
  onSeed: (seed: number) => void
}

/** Every GA knob from the original CLI, as form controls. */
export function ParamsForm({ params, seed, onParams, onSeed }: ParamsFormProps) {
  const set = (patch: Partial<GaParams>) => onParams({ ...params, ...patch })

  return (
    <div className="params">
      <div className="field-row">
        <div className="field">
          <label htmlFor="param-pop">Population</label>
          <input
            id="param-pop"
            type="number"
            min={4}
            max={2048}
            step={1}
            value={params.populationSize}
            onChange={(e) => set({ populationSize: Math.floor(Number(e.target.value)) || 4 })}
          />
        </div>
        <div className="field">
          <label htmlFor="param-gen">Generations</label>
          <input
            id="param-gen"
            type="number"
            min={1}
            max={5000}
            step={1}
            value={params.maxGenerations}
            onChange={(e) => set({ maxGenerations: Math.floor(Number(e.target.value)) || 1 })}
          />
        </div>
        <div className="field">
          <label htmlFor="param-mut">Mutation %</label>
          <input
            id="param-mut"
            type="number"
            min={0}
            max={100}
            step={0.5}
            value={params.mutationPercent}
            onChange={(e) => set({ mutationPercent: Number(e.target.value) })}
          />
        </div>
        <div className="field">
          <label htmlFor="param-seed">Seed</label>
          <div className="seed-row">
            <input
              id="param-seed"
              type="number"
              value={seed}
              onChange={(e) => onSeed(Math.floor(Number(e.target.value)) || 0)}
            />
            <button
              type="button"
              title="Random seed"
              onClick={() => onSeed(Math.floor(Math.random() * 1000000))}
            >
              Random
            </button>
          </div>
        </div>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="param-sel">Selection</label>
          <select
            id="param-sel"
            value={params.selection}
            onChange={(e) => set({ selection: e.target.value as SelectionStrategy })}
          >
            <option value="iterative">Iterative</option>
            <option value="random">Random</option>
            <option value="tournament">Tournament</option>
            <option value="roulette">Roulette</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="param-co">Crossover</label>
          <select
            id="param-co"
            value={params.crossover}
            onChange={(e) => set({ crossover: e.target.value as CrossoverStrategy })}
          >
            <option value="one-point">One-point</option>
            <option value="two-point">Two-point</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="param-dup">Duplicates</label>
          <select
            id="param-dup"
            value={params.duplicates}
            disabled={params.crossover === 'one-point'}
            title={
              params.crossover === 'one-point'
                ? 'One-point crossover always uses regular fixing (as in the original)'
                : undefined
            }
            onChange={(e) => set({ duplicates: e.target.value as DuplicatesStrategy })}
          >
            <option value="regular">Regular</option>
            <option value="partially-matched">Partially matched</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="param-stop">Stopping</label>
          <select
            id="param-stop"
            value={params.stopping}
            onChange={(e) => set({ stopping: e.target.value as StoppingCriteria })}
          >
            <option value="max-generations">Fixed generations</option>
            <option value="no-improvement">No improvement (100 gen)</option>
          </select>
        </div>
      </div>
    </div>
  )
}
