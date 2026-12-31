# Harold music prompt comparison

Freeze B at OpenFileBot commit `a8faaa1c5d9f46d610a4b37b85b138551498f5fe`.
Use the music playbook from that commit, not the moving checkout. The intended
changes are the persona, acquisition and chaptering. Treat them as one bundle.
The installed DSH registry served both changed skills in an isolated loader
test. This proves availability, not model uptake or improved performance.

## Matched local comparison

**Completed 2026-12-31 Eastern. Do not promote B as a general improvement.** Of 42 model/task pairs, 33 had strict verdicts on both sides: 10 passed both, 18 failed both, five lost a pass and none gained one. A passed 15/33 versus B 10/33. Losses: BugioVision unavailable, BlackBoxToolCall and VeroToolCall acquisition, IteraCoder routing and unavailable. Three losses had empty final content. Nine pairs lack a comparable verdict. B alone had 10 passes, 25 failures, five interruptions and two screened workflows. Neither screening nor interruption is a failure. This selected cohort has no independent holdout or repeated sampling to isolate causality.

Use the combined cards under `remaining/` for MiniCPM5, BlackBoxToolCall and Sagui. After the user reported a CPU allocation change, BlackBoxToolCall retained its three verified rows and restarted at browse; Sagui restarted at its interrupted first request. The Windows recovery bridge changed from `65a85c8a4ebb` to `7ab73e898df7`; the pinned WSLC evaluator, prompts and grading stayed fixed. The local report checks the recovered prefixes. Do not pool parent and combined cards.

A is the installed baseline from suite `a6138bf0aa966c88`. Use authoritative
cards from `eec26ed0e7e7` where resumed, otherwise `3bd745f68590`. Follow
the original random order restricted to the affected models: MiniCPM5,
BugioVision, BlackBoxToolCall, Sagui, VeroToolCall and IteraCoder. Verify
full weight digests before loading. Keep the paid run separate.

Primary outcome: strict pass transitions on save and curate, paired by
weight and task. Report both directions and unchanged outcomes for all
seven tasks, with unpaired and interrupted cases separate. Check workspace
inspection before unnecessary clarification, unchanged retries, decoded
order and metadata separately. Check search-only and unavailable requests
for unwanted acquisition. Missing evidence is unknown. These are development
cases selected after failures, not independent tests of generalization.

## Launch gates

From Windows run `node curation/prompt-snapshot.test.mjs`. This extracts
only the required Git blobs into ignored `results/local/candidate-b`,
refuses mismatched existing files, and checks both suites in WSLC without
inference. Evaluator `6e8ff60597c64833775b1baf4a08769df5fe8a6d` reproduces
A with installed music and `5551ead45ef763aa` with B. The current checkout
is not the historical evaluator. Use the candidate directory as the Linux
worker cwd and preload `/repo/openfilebot/curation/prompt-guard.mjs` via
Node's `--import`. A passing preflight alone does not isolate the Windows
queue, storage, or checkpoint handling.

- Reconstruct A offline and verify its suite ID. Pin the same runner, tools,
  grading code, fixtures, screening, context and sampling for B. Record both
  identities; do not bypass the reviewer's cross-suite rejection.
- Pass B explicitly to the WSLC worker. Check actual loaded content against
  the frozen files before inference and reject fallback to A. Include prompt
  identity in storage: the original local version hashes code, not playbooks.
- Use the single queue lock with separate plan, logs, status, model notes
  and result paths. Never inherit A rows into B. Verify stop and deadline
  handling before starting the first sequential candidate.

## Candidate operation

Run the snapshot, prompt-plan and transport tests from the Windows evaluation
folder. Only the supervisor may launch a candidate:
`node curation/local-queue.mjs --candidate-b`. It shares
`results/local/queue.lock` with the original queue. Monitor
`results/local/candidate-b/records/` for queue.json, queue.log, supervisor.log,
random-order.json, MODELS.md and the snapshot folder `72690ec140f0`.
The original queue.json is historical, not candidate status. The worker
rejects pre-existing model directories; review interruptions before resuming.

MiniCPM5 B: the parent directory holds the interrupted prefix. Use only
`remaining/scorecard.json` for the combined result after the one-time
`--resume-context` recovery. It retains routing and acquire and marks save
unscored. The parent turns log covers those three tasks; the log under
`remaining/` covers only untouched tasks. Do not count the prefix twice.

Run `node curation/prompt-report.mjs` for a read-only snapshot. It checks
the pinned pair and replays each card independently. Totals include only
models with a candidate card; check `withCard` and queue status before
interpreting them. Unpaired rows show both sides so pending or missing tasks
remain distinct from unscored interruptions. This is not a ranking.

The nested `evidence` entries compare transfer constraints and individual
MP3 observations, not additional task verdicts. Only a single MP3 can supply
probe evidence. A partial probe can confirm artwork without resolving audio
order; missing fields remain `not_observed`. Totals count strict verdicts only.
Read `strictFailures` alongside `bothFail`: the failed checks can change.
An empty list means graded and passed; null means no graded row. These are
rubric checks, not independent evidence of the cause of failure.
