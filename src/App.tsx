import { useState } from 'react'
import { BruteforcePanel } from './components/BruteforcePanel.tsx'
import { DatasetPicker } from './components/DatasetPicker.tsx'
import { ParamsForm } from './components/ParamsForm.tsx'
import { RunView } from './components/RunView.tsx'
import { useDataset, type DatasetSelection } from './hooks/useDataset.ts'
import { DEFAULT_GA_PARAMS, type GaParams } from './lib/types.ts'

const GITHUB_URL = 'https://github.com/nbozidarevic/hub-allocation'
const THESIS_URL = `${GITHUB_URL}/blob/main/original/docs/thesis.pdf`

function App() {
  const [selection, setSelection] = useState<DatasetSelection>({
    kind: 'bundled',
    id: 'ap.10.2.1',
  })
  const [params, setParams] = useState<GaParams>(DEFAULT_GA_PARAMS)
  const [seed, setSeed] = useState(2013)
  const [gaBest, setGaBest] = useState<{ key: string; value: number } | null>(null)
  const loaded = useDataset(selection)

  const runKey =
    loaded?.ok === true ? `${loaded.title}|${JSON.stringify(params)}|${seed}` : 'loading'

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>Hub Allocation</h1>
          <p className="muted">
            Solving the uncapacitated k-allocation p-hub problem with genetic algorithms.
          </p>
        </div>
        <nav className="links">
          <a href={GITHUB_URL}>GitHub</a>
          <a href={THESIS_URL}>Thesis (PDF)</a>
        </nav>
      </header>

      <main>
        <p className="intro">
          Pick a dataset and tune the parameters, then start the evolution and watch the genetic
          algorithm hunt for cheap hub networks. Small instances can be verified against the exact
          optimum further down the page.
        </p>

        <div className="grid-2">
          <section className="card" aria-label="Dataset">
            <h2>Dataset</h2>
            <DatasetPicker selection={selection} onSelect={setSelection} />
          </section>
          <section className="card" aria-label="Parameters">
            <h2>Parameters</h2>
            <ParamsForm params={params} seed={seed} onParams={setParams} onSeed={setSeed} />
          </section>
        </div>

        {loaded === null && <p className="muted">Loading dataset…</p>}
        {loaded?.ok === false && <p className="error">Could not load dataset: {loaded.error}</p>}
        {loaded?.ok === true && (
          <>
            <section className="card" aria-label="Evolution">
              <RunView
                key={runKey}
                dataset={loaded.dataset}
                title={loaded.title}
                optimum={loaded.optimum}
                thesisBest={loaded.thesisBest}
                params={params}
                seed={seed}
                onDone={(value) => setGaBest({ key: runKey, value })}
              />
            </section>

            <section className="card" aria-label="Exact check">
              <h2>Exact check</h2>
              <BruteforcePanel
                dataset={loaded.dataset}
                gaBest={gaBest?.key === runKey ? gaBest.value : null}
              />
            </section>
          </>
        )}

        <section className="card explainer" aria-label="How it works">
          <h2>How it works</h2>
          <p>
            Given <em>n</em> locations with pairwise distances and transport demands, the task is to
            choose <em>p</em> of them as <strong>hubs</strong> and connect every other node to{' '}
            <em>k</em> hubs so that total transport cost is minimal. Shipments travel origin → hub →
            hub → destination, with discounted transfer between hubs, and every origin–destination
            pair uses the cheapest of its <em>k × k</em> hub combinations.
          </p>
          <p>
            The genetic algorithm encodes a solution as integer arrays: a permutation of all nodes
            (the first <em>p</em> are the hubs) plus one length-<em>p</em> permutation per non-hub
            node, whose first <em>k</em> entries index that node&apos;s hubs sorted by distance.
            Crossover only ever breaks the one or two segments it touches, and duplicates are
            repaired by swapping them between the two children. Mutation swaps values across each
            segment&apos;s used/unused boundary, so the decoded graph always changes.
          </p>
          <p>
            This is a faithful port of the{' '}
            <a href={`${GITHUB_URL}/tree/main/original`}>2013 C++ implementation</a> from my
            undergrad thesis, with three genuine bugs fixed along the way: mutation no longer keeps
            charging the pre-mutation cost, roulette selection now favors fitter individuals instead
            of worse ones, and parent pairing no longer overruns the survivors for odd population
            sizes.
          </p>
          <p>
            The AP and CAB instances come from Beasley&apos;s{' '}
            <a href="http://people.brunel.ac.uk/~mastjjb/jeb/orlib/phubinfo.html">OR-Library</a>,
            mirrored with optimal solutions at Ernst&apos;s{' '}
            <a href="https://github.com/andreas-ernst/Mathprog-ORlib">Mathprog-ORlib</a>. For a
            different take on the same problem see the GRASP/ILS solver at{' '}
            <a href="https://github.com/diasssavio/UrApHMP">diasssavio/UrApHMP</a>.
          </p>
        </section>
      </main>

      <footer className="app-footer muted">
        Built from my 2013 undergrad thesis — code, data, and documents preserved{' '}
        <a href={`${GITHUB_URL}/tree/main/original`}>in this repo</a>.
      </footer>
    </div>
  )
}

export default App
