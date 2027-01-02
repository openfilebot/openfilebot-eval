# OpenFileBot music | Isolated capabilities and strict task success

Snapshot `23fdb830e038`. One complete observation. No model comparison or regression can be inferred.

![Isolated step and strict task pass percentages](isolated-capability.svg)

## Leaderboard

X measures 11 isolated steps. Y measures seven equally weighted end-to-end tasks. Each percentage uses its own verdicts, not partial credit. Tied coordinates share a chart marker; table numbers identify heatmap columns only.

| # | Model | X: steps | Y: tasks | Failed steps | Failed tasks |
|---:|---|---:|---:|---:|---:|
| 1 | `tencent/hy4.1-flash` | 8/11 (72.7%) | 5/7 (71.4%) | 3 | 2 |

## Verdict heatmap

![Pass and fail cells by leaderboard number](verdicts.svg)

| Group | Case | #1 |
|---|---|---:|
| Steps | indexers | Pass |
| Steps | search | Pass |
| Steps | select | Pass |
| Steps | submit | Fail |
| Steps | pending | Pass |
| Steps | status | Pass |
| Steps | inventory | Pass |
| Steps | join | Pass |
| Steps | chapters | Pass |
| Steps | verify-short | Fail |
| Steps | verify-full | Fail |
| Tasks | routing | Fail |
| Tasks | acquire | Fail |
| Tasks | save | Pass |
| Tasks | browse | Pass |
| Tasks | curate | Pass |
| Tasks | unavailable | Pass |
| Tasks | workflow | Pass |

## Evidence limits

All 18 strict verdicts are known per plotted model. A failure does not identify its cause. Blocked and unknown intermediate milestones are not reported in these verdict-only inputs; neither count should be read as zero.

No independent holdout or statistical ranking is established. Historical progress v1 includes strict verdicts and cannot substitute for isolated step results.

[Reproducibility manifest](isolated-capability.manifest.json). Unverified metadata: dsh, plugins, pluginConfig, engine, context, weights, quantization. Exact replay is not established.
