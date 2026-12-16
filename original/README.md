# Hub allocation — original 2013 source (preserved)

This folder backs up the original implementation of my undergrad thesis,
**"Rešavanje problema određivanja čvorišta upotrebom genetskih algoritama"**
(Solving the hub location problem with genetic algorithms),
University Union, Računarski fakultet, Belgrade, July 2013.
Mentor: dr Dragan Urošević.

It is preserved for history — please don't modify it. The modern
TypeScript port and interactive demo live in `src/` (see the
[root README](../README.md)).

Everything here is in Serbian (code comments, program output, and
documents), as it was written back then.

## What's here

- `src/` — final C++11 source (9 files, Xcode project originally):
  `main.cpp` (CLI), `Data.{h,cpp}` (dataset parsing, AP/CAB formats),
  `Chromosome.{h,cpp}` (permutation encoding, cost function, crossover,
  mutation), `GeneticAlgorithm.{h,cpp}` (selection strategies, main loop),
  `Bruteforce.{h,cpp}` (exhaustive search for small instances).
- `data/` — 91 test files in OR-Library AP/CAB formats, named
  `{ap|cab}.{n}.{p}.{k}.in` where `n` = nodes, `p` = hubs, `k` = hubs
  each non-hub connects to; plus `test.in` and the raw 200-node
  `APdata200` file the AP instances were generated from. Upstream sources:
  [OR-Library](http://people.brunel.ac.uk/~mastjjb/jeb/orlib/phubinfo.html)
  and Ernst's [Mathprog-ORlib](https://github.com/andreas-ernst/Mathprog-ORlib)
  mirror (AP/CAB data, `generate.c`, optimal solutions).
- `prototype/` — early March 2013 prototype (`main.cpp`,
  `bruteforce.cpp`) and `generate.c`, the AP data generator by
  Ernst & Krishnamoorthy used to derive smaller instances.
- `docs/` — notable artifacts (renamed to English, contents in Serbian):
  - `thesis.pdf` — the thesis.
  - `test-results.pdf` — results table (GA vs known optima).
  - `abstract.pdf` — the official abstract.
  - `presentation.pdf` — the defense presentation.

Left out on purpose: compiled binaries (`a.out`, `build`, `run`),
Xcode build products (`DerivedData/`, `*.xcodeproj`), per-user files
(`.DS_Store`), editable sources (`Rad.docx`, `prezentacija.pptx`),
and third-party papers from the `Naucni radovi` folder (see
Literature in the thesis for references). Nothing needed to
rebuild was removed.

## How to build

Any C++11 compiler works (originally Apple LLVM 4.2 on 64-bit Unix):

```sh
cd src
c++ -std=c++11 -O2 -o diplomski main.cpp Data.cpp Chromosome.cpp GeneticAlgorithm.cpp Bruteforce.cpp
```

This compiles with a single warning (`delete` vs `delete[]` for
`fitnessSum` in `GeneticAlgorithm.cpp`), left as-is to preserve the
original. The modern port fixes it.

## How to run

The program reads the dataset from standard input:

```sh
./diplomski [options] < ../data/ap.10.2.1.in
```

Options (all have defaults, run `-h` for the Serbian help text):

| Option    | Meaning                                        | Default |
| --------- | ---------------------------------------------- | ------- |
| `-b`      | Use bruteforce instead of the genetic algorithm| GA      |
| `-pop P`  | Population size                                | 128     |
| `-gen G`  | Number of generations                          | 500     |
| `-mut M`  | Mutation amount, in percent                    | 5       |
| `-data D` | Input format: `ap` or `cab`                    | `ap`    |
| `-sel S`  | Selection: `rand`, `tour`, `it`, `rlt`         | `it`    |
| `-co C`   | Crossover: `1` or `2` point                    | `1`     |
| `-dup D`  | Duplicate fix: `reg` or `pm` (partially matched)| `reg`  |
| `-stop S` | Stop after `gen`erations or on no `imp`rovement| `gen`   |

Selection strategies: random, tournament (3 pick 2), iterative
(sorted pairs), roulette wheel. Stopping on no improvement looks at
the last 100 generations. Per the thesis conclusion, the settings
that worked best were iterative selection with ~1% mutation.

## Input format

Both formats start with `n p k`, then the collection, transfer, and
distribution cost coefficients (all whitespace-separated, so split
across lines in some files), then:

- **AP** (Australia Post): `n` lines of `x y` node coordinates, then an
  `n × n` matrix of transport amounts. Distances are Euclidean / 1000.
- **CAB** (US Civil Aeronautics Board): `n × n` pairs of
  `distance amount`.

Example (`ap.10.2.1.in`): 10 nodes, 2 hubs, 1 hub per non-hub node.
Known optimum: 167493.06 (see `docs/test-results.pdf` for the
full table of results vs optimal solutions).
