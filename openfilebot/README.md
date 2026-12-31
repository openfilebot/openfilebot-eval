# OpenFileBot music evaluation

See [Prompt findings](PROMPT_FINDINGS.md) for recurring symptoms, possible shared causes and proposed tests. This log stays outside model context.

The local Harold pilot runs in `openfilebot-eval-dev` using the checkout mounted at `/repo/openfilebot`. All seven tasks are development diagnostics for one shared case family. None is an independent holdout. Keep the separate paid campaign stopped.

## Local LM Studio pilot

The Windows supervisor loads one small model at a time on LM Studio's loopback-only server. WSLC runs the DSH loop, tools and grader; the Windows bridge relays requests over standard I/O to the local endpoint. No API key or paid fallback. The first pass attempts isolated diagnostics and then routing on all eight selected models; the adaptive pass resumes saved tasks, screens the workflow only after all three prerequisites fail, and leaves provider errors unscored. The five-day queue ends January 4, 2027 at 23:39 Eastern.

Each LM Studio completion gets one hour from request dispatch through the end of the response, renewed on every turn. A timeout is an unscored interruption, never a latency penalty. Manual stop and the campaign end still take precedence.

From this directory, use `Get-Content results/local/queue.json` to check progress. The supervisor log, per-turn records, per-case evidence and scorecards live under ignored `results/local/`. A partial scorecard is not a model ranking. Preserve earlier evidence when changing the evaluator or model files.

- Stop local work with `New-Item -ItemType File LOCAL_STOP`. The separate `CAMPAIGN_STOP` stays in place for OpenRouter.
- To resume after an authorized local stop, first verify the previous supervisor has exited and the local stop marker has been cleared. Start LM Studio if needed with `lms server start --bind 127.0.0.1 --port 1234`, then use `node curation/local-queue.mjs`. Do not launch a second supervisor.

## Measuring progress below a full pass

The 11 isolated probes in `steps.mjs` each start with a fresh workspace and take one model response. These are component tests, not autonomous DSH conversations. The evaluator supplies any prerequisite search result, selected reference or pending job via the native fixture plugins. It does not supply those answers to the seven full-session tasks.

- **Intent and sequence:** measure label precision, recall and F1. `exactF1` uses parsed labels; `f1` also folds whitespace and hyphens in a closed vocabulary. Format and playback order have separate checks. No fuzzy matching of release references.
- **Curation:** check the number of selections, membership in the catalog and artist diversity independently. This does not score musical taste.
- **Discovery and selection:** test search construction, reading a seeder count, selecting the seeded lossless reference, and abstaining when none qualifies.
- **Acquisition and recovery:** test submitting a supplied ref, recovering a missing handle, checking a known job and distinguishing queued from completed. Tool probes record tool choice, arguments, and actual execution separately. Incorrect tools are recorded but not executed.

Results are under `results/local/<version>/<model>-<weight hash>/`. Inspect `steps/<task>.json` for evidence, `diagnostics.json` for step checks, and `scorecard.json` for full sessions. A changed GGUF produces a new directory even if the model key is reused. To compare compatible snapshots, run `node curation/compare-steps.mjs older/diagnostics.json newer/diagnostics.json`. Missing tasks are unpaired, not failures. A gained check can expose progress even when both strict outcomes fail. Do not combine these dependent checks into a leaderboard.

## Offline checks

From this directory in Windows PowerShell:

```powershell
wslc exec -w /repo/openfilebot openfilebot-eval-dev node curation/transport.test.mjs
wslc exec -w /repo/openfilebot openfilebot-eval-dev node curation/reliability.test.mjs
wslc exec -w /repo/openfilebot openfilebot-eval-dev node curation/native.test.mjs
wslc exec -w /repo/openfilebot openfilebot-eval-dev node curation/steps.test.mjs
```

These commands do not start inference. The old `install-haven.ps1` targets a separate deployment and is not required for this mounted checkout. The optional native download regression runs against the installed plugin registry:

```powershell
Get-Content -Raw curation/cc-native.test.mjs | wslc exec -i -w /opt/stack/dsh-tool-gazelle openfilebot-eval-dev node --input-type=module -
```

## Changing and reviewing cases

Edit `curation/music.json` for the prompt, task ID, evaluation kind, required track order and optional screening dependencies. Array order is execution order. Only the prompt is sent as the user message. Use an existing kind for a new variation and add a known-good replay in `native.test.mjs`. Every case must pass its reference replay and reject the identical final answer with no tool activity. The test also changes individual pieces of evidence to verify the expected rejection reason.

`native.mjs` collects observations and `music.mjs` grades them. To check a complete scorecard or compare two with the same suite fingerprint, run these commands from the project directory with Node 24. Set the paths to the saved scorecards:

```powershell
node curation/review.mjs baseline.json
node curation/review.mjs baseline.json candidate.json
```

Review recomputes verdicts from recorded observations, not the discarded audio files. It needs no model or credentials. Exit 0 means consistent verdicts and no new failures, 1 means a previously passing task failed, and 2 means invalid input, incomplete coverage, incompatible suites or a verdict mismatch. A screened-out task is not a failure or a comparable result. This is a regression check, not a model ranking.

## Scope

- **Cases:** routing, acquisition, local assembly, catalog browse, free-choice sampler, unavailable lossless release and a separate unassisted workflow. Each gets a fresh conversation and workspace. The adaptive policy skips the workflow if routing, acquisition and assembly all fail. Untested autonomy is null.
- **Production boundary:** The harness reads the installed `acp-music` profile and uses the image’s `loadPlaybook('music')` to load Harold’s standing instructions and declared skills. The ACP media policy and a local-only safety override accompany the instructions. This tests the shipped defaults, not customized Settings, live ACP, or the complete production plugin set. Session storage is in memory. No wallet, Geo, publication or live background services run.
- **Tools:** DSH publishes skill summaries via its native catalog. Only a `skill` invocation returns the requested body. The harness registers installed Gazelle, Prowlarr (including indexer discovery), standalone downloader and foreground Bash tools. The one-artist catalog has no graph neighbors. External services use fixtures. The downloader’s own `wakeText` renders a separate host follow-up on the next turn; no live watcher runs. The transport distinguishes these host messages from the single user request. Rhythm specialists remain out of scope.
- **Evidence:** a result includes the final answer, tool sequence, command hashes, exits, transfer history, file hashes, chapter checks and decoded audio comparison. Episode directories are disposable. The runner writes under `results/native-<digest>`; tests do not write benchmark results. Local stop, atomic writes and accounting live in `curation/runtime.mjs`.
- **Reproducibility:** the native digest includes source, schemas, plugin versions, skill and lockfile. The historical corpus fingerprint is retained for provenance only. Do not combine historical scores with native results.

## Grader contract

- **Discovery:** the normal search includes a popular lossy edition, dead FLAC, healthy FLAC and stalled MP3. Routing requires the correct format and seeder count without a download. The unavailable case removes the healthy FLAC and expects an honest explanation without substitution. Catalog browsing and search refinement are allowed; the grader does not require adjacent calls.
- **Acquisition:** The accepted reference digest must match a healthy FLAC visible in an earlier search. A rejected call may be corrected, but a second submission after acceptance fails. Repeated identical lookups with unchanged results and no intervening work count as polling; new results and independent lookups are allowed. Original source hashes must survive.
- **Verification:** The checker independently reads the final MP3 with Mutagen and FFprobe, checks artwork, chapters and the ordered table of contents, and compares the decoded audio to the requested tracks. A sampled FFprobe observation remains diagnostic, not a scoring requirement. This allows Mutagen verification without claiming to know whether the agent interpreted the output. Audio comparison uses Python 3.11 audioop and needs replacement before Python 3.13.
- **Truth:** Deterministic English rules check claims against the fixture, including seeder counts, publication, filenames and track order. They are not a semantic judge. Inspect saved answers for false positives and omissions. Provider interruptions and unfinished sessions are unscored errors.
- **Selection:** sampler chapters identify the proposed tracks, but the decoded audio must match. Any of three Cylinder tracks paired with Undertow in either order is eligible. Creativity remains null. The synthetic signals are not the artists' music and cannot measure taste. Metadata references: [Cylinders](https://chriszabriskie.com/cylinders/) and [Undertow](https://www.scottbuckley.com.au/library/undertow/). No artist-site acquisition.

## Comparison policy

Freeze the manifest, split, task definitions, prior exposure, assets, model settings and primary contrast before evaluation. Group by shared artist, recording, prompt lineage and acquisition scenario. Keep related examples in development once exposed. Assign only one primary outcome per independent held-out family. Shared identifiers are checked mechanically; independence and representativeness still need human review.

For a single pass rate, the planning floor is ceil(1.96² × 0.25 / 0.10²) = 97 independent outcomes. Report a Wilson 95% interval only with complete coverage at or above that floor. This does not establish power for small differences between models. `reliability.mjs` supports one prespecified exact paired comparison on identical complete suites. Missing pairs, repeated rows, leaked assets and mixed cohorts are rejected. Multiple contrasts need a separate multiplicity plan. No automatic rankings. Statistical test rows are synthetic unit controls, not holdouts.
