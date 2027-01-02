# OpenFileBot music | Historical local comparison

Only three models completed all seven tasks. The axes are correlated: demonstrated progress v1 includes each strict verdict as a milestone, not an independent capability test.

![Historical local models plotted by progress and strict success. Exact values follow.](historical-local.svg)

| Model | Weight prefix | Progress v1 (X) | Strict success (Y) | Passed |
|---|---|---:|---:|---:|
| iteracoder | c9e950081291 | 58.2 | 57.1% | 4/7 |
| blackboxtoolcall | 73520c7037d5 | 48.7 | 42.9% | 3/7 |
| verotoolcall | afe928ca2881 | 39.2 | 14.3% | 1/7 |

X averages the seven task milestone fractions, scaled to 100. Y counts strict passes out of seven. Both are rounded to one decimal. Partial cards and load errors are excluded.

## What the 46 milestones show

| Model | Passed | Strict failures | Intermediate failures | Blocked | Other unknown |
|---|---:|---:|---:|---:|---:|
| iteracoder | 17 | 3 | 3 | 23 | 0 |
| blackboxtoolcall | 15 | 4 | 4 | 23 | 0 |
| verotoolcall | 13 | 6 | 4 | 23 | 0 |

Each model failed shell discovery on save and curate, and the relevant-result check on workflow. Under progress v1 those gates block six save, seven curate and ten workflow milestones. These 23 account for all unobserved milestones per model. Blocked does not mean the model attempted and failed those actions.

The split is derived from the frozen all-model failure counts and dependency rules, not individual traces. The seven strict verdicts are included in the 46 milestones and remain independently scored.

Development suite `a6138bf0aa966c88`, runner `3bd745f68590`, llama.cpp, 16,384 context. One shared family, no independent holdouts. These observations do not establish a statistical ranking or measure musical taste.

Evidence: [frozen local baseline](OpenFileBot-Local-Baseline.md) at `14c0ef8`. From the openfilebot directory, run `node curation/historical-scatter.mjs` to regenerate the two derived files or append `--check` to verify them without writing.
