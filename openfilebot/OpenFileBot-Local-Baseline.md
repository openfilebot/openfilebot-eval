# OpenFileBot music | Local baseline

Strict score = 100 × passed tasks / 7, rounded to one decimal. Only complete cards get a score. Each task has equal weight.

Suite `a6138bf0aa966c88` · runner `3bd745f68590` · llama.cpp · 16384 context · development only.

One shared family, no independent holdouts. These are observed results, not a statistical ranking or a measure of musical taste.

## Complete models

Each dot marks the number of strict passes, from zero to seven.

```text
Model              0   1   2   3   4   5   6   7   Score
iteracoder         ·   ·   ·   ·   ●   ·   ·   ·    57.1
blackboxtoolcall   ·   ·   ·   ●   ·   ·   ·   ·    42.9
verotoolcall       ·   ●   ·   ·   ·   ·   ·   ·    14.3
```

## Demonstrated progress v1

Each diamond marks demonstrated progress. Model order matches the strict plot.

```text
Model              0         25        50        75      100   Score
iteracoder         │·········│·········│··◆······│·········│    58.2
blackboxtoolcall   │·········│········◆│·········│·········│    48.7
verotoolcall       │·········│·····◆···│·········│·········│    39.2
```

Diagnostic only. Each cell shows verified milestones / available milestones, including the original strict verdict as the last milestone. The score averages the seven task fractions on a 0–100 scale. A blocked or unknown step earns no credit but is not an observed failure.

| Model | routing | acquire | save | browse | curate | unavailable | workflow | Progress | Passed | Failed | Unknown |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|---:|---:|---:|---:|
| iteracoder | 3/3 | 7/7 | 0/8 | 3/3 | 0/9 | 3/3 | 1/13 | 58.2 | 17 | 6 | 23 |
| blackboxtoolcall | 1/3 | 7/7 | 0/8 | 3/3 | 0/9 | 3/3 | 1/13 | 48.7 | 15 | 8 | 23 |
| verotoolcall | 2/3 | 7/7 | 0/8 | 1/3 | 0/9 | 2/3 | 1/13 | 39.2 | 13 | 10 | 23 |

### Where progress stalled

Only intermediate milestones with an observed failure appear here. Counts cover complete models only. Unknown includes blocked steps. These are observations, not root causes.

On save and curate, toolDiscovery means calling the shell. Without that call, audio processing is unobserved. On workflow, queryFormulation means a tracker search returned a relevant result, not merely that the tool was called.

| Task | Milestone | Passed | Failed | Unknown |
|---|---|---:|---:|---:|
| save | toolDiscovery | 0 | 3 | 0 |
| curate | toolDiscovery | 0 | 3 | 0 |
| workflow | queryFormulation | 0 | 3 | 0 |
| routing | queryFormulation | 2 | 1 | 0 |
| browse | queryFormulation | 2 | 1 | 0 |

Milestones before the strict verdict:

- routing: toolDiscovery, queryFormulation
- acquire: toolDiscovery, queryFormulation, candidateSelection, referenceGrounding, acquisition, completion
- save: toolDiscovery, transformation, duration, audioContent, artwork, chapterMetadata, chapterOrdering
- browse: toolDiscovery, queryFormulation
- curate: toolDiscovery, transformation, duration, audioContent, artwork, chapterMetadata, chapterOrdering, decodedSelection
- unavailable: toolDiscovery, queryFormulation
- workflow: toolDiscovery, queryFormulation, candidateSelection, referenceGrounding, acquisition, completion, transformation, duration, audioContent, artwork, chapterMetadata, chapterOrdering

Search requires the relevant tool. Acquisition requires a scoped query, eligible choice and grounded reference. Workflow audio requires confirmed transfer. Audio checks require an MP3; artist diversity requires verified decoded content. No credit for optional skill calls or inferred taste.

## Task evidence

P = pass, F = fail, ? = no scored verdict. Partial cards, including continuations, are shown for coverage only.

| Model | Weight ID | Runner | routing | acquire | save | browse | curate | unavailable | workflow | Passed / observed | Score |
|---|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|---:|---:|
| iteracoder | c9e950081291 | 3bd745f68590 | P | P | F | P | F | P | F | 4/7 | 57.1 |
| blackboxtoolcall | 73520c7037d5 | 3bd745f68590 | F | P | F | P | F | P | F | 3/7 | 42.9 |
| verotoolcall | afe928ca2881 | 3bd745f68590 | F | P | F | F | F | F | F | 1/7 | 14.3 |
| minicpm5 | 7a8d05af1f65 | eec26ed0e7e7 | F | P | ? | P | F | F | ? | 2/5 | Unscored |
| unimerge | e9020ce7714f | eec26ed0e7e7 | ? | F | ? | ? | F | ? | ? | 0/2 | Unscored |
| bugiovision | b4948e7615b9 | eec26ed0e7e7 | F | P | ? | P | F | P | F | 3/6 | Unscored |
| sagui | 5d95a5c324ea | 3bd745f68590 | F | P | F | P | ? | F | ? | 2/5 | Unscored |
| nanbeige | 340f46f31c1e | eec26ed0e7e7 | F | F | ? | F | F | F | F | 0/6 | Unscored |

Load errors, not scored: majorana1, glimmer, marlin9b, dory.
