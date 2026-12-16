# Hub allocation with genetic algorithms

An interactive web demo of the **uncapacitated k-allocation p-hub median
problem** solver from my 2013 undergrad thesis, plus a byte-faithful
TypeScript port of the original C++ implementation.

- Play with the demo: https://nbozidarevic.github.io/hub-allocation/
  (enable Pages first: repo Settings → Pages → Source "GitHub Actions").
- Write-up: [Solving hub allocation problems with genetic
  algorithms](https://www.bozidarevic.com/2026/12/hub-allocation-genetic-algorithms/).

## The problem (in 30 seconds)

Given `n` locations with pairwise distances and transport demands, pick
`p` of them to be **hubs** (fully interconnected, with discounted
transfer costs between hubs) and connect every other node to exactly
`k` hubs, minimizing total transport cost. Each shipment travels
origin → hub → hub → destination, and every origin–destination pair
uses the cheapest of its `k × k` hub combinations. The problem is
NP-hard: the number of configurations is C(n,p) × C(p,k)^(n−p), so for
anything beyond tiny graphs you need heuristics — here, a genetic
algorithm with a permutation-based chromosome encoding.

## Layout

- `src/lib/` — the algorithm core, a faithful port of the 2013 C++:
  dataset parsing (AP/CAB), chromosome (cost, crossover, mutation),
  genetic algorithm (4 selection × 2 crossover × 2 duplicate-fixing
  strategies), and bruteforce for small instances.
- `src/` (rest) — the interactive demo (React + Vite): pick a dataset
  or generate one, tune every GA parameter, watch hubs evolve live,
  and compare against bruteforce optima on small graphs.
- `original/` — the preserved 2013 C++ source, test data, thesis,
  abstract, and presentation, untouched. See
  [original/README.md](original/README.md) for how to build it.
- `public/data/` — a curated subset of the original test files served
  to the demo.

## Develop

Requires Node 22+:

```sh
npm ci
npm run dev      # local demo at http://localhost:5173
npm test         # unit tests (vitest)
npm run build    # production build into dist/
```

Pushing to `main` runs the tests and deploys `dist/` to GitHub Pages.

## Data sources & related work

The AP (Australia Post) and CAB (Civil Aeronautics Board) instances come from
Beasley's [OR-Library](http://people.brunel.ac.uk/~mastjjb/jeb/orlib/phubinfo.html)
(thesis ref [13]). Upstream copies and neighboring solvers live on GitHub:

- [andreas-ernst/Mathprog-ORlib](https://github.com/andreas-ernst/Mathprog-ORlib) —
  AP + CAB datasets, `generate.c`, and optimal solutions, maintained by Ernst
  himself (Ernst & Krishnamoorthy 1996, thesis ref [5]).
- [diasssavio/UrApHMP](https://github.com/diasssavio/UrApHMP) — GRASP and ILS
  heuristics for the same uncapacitated r-allocation (= k-allocation) problem,
  with AP/CAB instances bundled.
- [marijakatic/VNS_for_UMApHMP](https://github.com/marijakatic/VNS_for_UMApHMP) —
  variable neighborhood search for the multiple-allocation sibling problem.

## Background

The encoding is the interesting bit. A chromosome is an integer array
of length `n + (n−p)·p`: a permutation of all nodes (first `p` are the
hubs) followed by one length-`p` permutation per non-hub node, where
the first `k` entries index that node's hubs sorted by distance. That
turns hub location into a permutation problem, so crossover only ever
breaks the one or two segments it touches, and duplicates are repaired
by swapping them between the two children. Mutation swaps values
across the "used/unused" boundary of a segment, which always changes
the graph. See the thesis (`original/docs/`) for the full treatment —
in Serbian, with results tables comparing against known optima from
OR-Library.

## Performance notes

Cost evaluation dominates the runtime at `O(n²k²)` per chromosome, so
the port evaluates it in factored form — `min` over `a` of
`[C(i,a) + min` over `b` of `(T(a,b)+D(b,j))]` — which is mathematically
identical and `O(nk(n+p))` instead (`src/lib/evaluate.ts`). Measured on
Apple Silicon (Node 24):

| Workload                               | Before                   | After |
| -------------------------------------- | ------------------------ | ----- |
| GA ap.10.2.1, 128×500 (k=1)            | 113ms                    | 116ms |
| GA ap.25.5.1, 128×500 (k=1)            | 598ms                    | 606ms |
| GA ap.100.10.4, 128×20 (k=4)           | 1817ms                   | 369ms |
| Cost evals/s, ap.100.10.4              | 1,388                    | 6,956 |
| Bruteforce ap.10.2.1 (11,520 configs)  | 15ms (C++ 2013: 50ms)    | —     |
| Bruteforce ap.10.3.1 (262,440 configs) | 256ms (C++ 2013: 1060ms) | —     |

As designed, `k = 1` keeps the original loop (there is nothing to
factor); `k = 4` runs about 5x faster with results identical to ~1 ulp.
Both solvers run in Web Workers, so the demo UI stays responsive.

## Future work

Ideas investigated but deliberately left out, in case someone picks
them up:

- **Island-model GA**: evolve sub-populations in parallel workers with
  periodic migration. Natural fit for the worker architecture, but
  migration topology and async coordination need real experiments.
- **Memetic polish**: best-improvement local search (hub relocation +
  reallocation moves) applied to the GA's best solution.
- **Adaptive parameters**: decay the mutation rate as the run converges
  instead of holding it fixed.
- **Incremental evaluation**: recompute only the pairs affected by a
  mutation/crossover instead of re-scoring whole chromosomes. Big
  theoretical win, but it complicates the otherwise clean port.
