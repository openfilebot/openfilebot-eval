# OpenFileBot music evaluation

## Offline comparison export

From this directory with Node 24.24 or newer, run `node curation/comparison-build.mjs`.
It prints the paths to two Markdown reports in a new `comparison-export-*`
directory. Keep their adjacent SVGs and JSON together. The directory name
changes; file contents are deterministic. The generator does not start a
model, read campaign directories or replace existing reports.

- [Independent measures](Model-Comparison.md): isolated passes out of 11
  versus strict passes out of seven. The default HY observation has missing
  runtime and model metadata, so it cannot anchor a matched multi-model cohort.
- [Historical local models](Historical-Local-Comparison.md): progress v1
  versus strict success. Progress includes strict verdicts. This separate
  frozen chart does not accept new observations.

To add models, supply the complete desired independent cohort as a JSON array
of approved aggregate summaries via PowerShell:
`Get-Content -Raw -Encoding UTF8 .\approved-summaries.json | node curation/comparison-build.mjs`.
This replaces the default independent cohort in the new export only. Include
the earlier compatible entries alongside each new one. Never pipe raw logs,
runner output or partial scorecards.

Each entry has exactly `card`, `weights`, `quantization` and `conditions`.
Use the structure of `historicalHY` in `curation/comparison-manifest.mjs`
and the resolved `reference` card in `curation/comparison.mjs`. The card has
a distinct model ID, shared 64-character lowercase hex snapshot, and two
maps named `steps` and `tasks` with all fixed IDs and boolean verdicts.
Use version strings for every key shown under `shared` in
[the manifest](isolated-capability.manifest.json) as the input `conditions`.
Provide a distinct weight identifier and quantization string per model.
Use JSON null for unavailable metadata, never placeholder versions. Unknown
metadata allows only a standalone report. Different snapshots or conditions
require separate exports. Verify the default files without writing with
`node curation/comparison-build.test.mjs`.

For a paired regression view, pipe a JSON object instead of an array:
`{"variable":"persona","before":...,"after":...}`, replacing both ellipses
with complete summary entries. The chart shows only the after condition.
`Matched-Changes.md` lists both pass counts and every case gained or lost.
Use the same model, weights and quantization, with exactly one changed
condition: persona, skills, dsh, plugins, pluginConfig, engine, context,
temperature, seed or stream. Runner, fixtures, dataset, rubric and steps
must match. Snapshot digests identify each bundle separately; verify that
the declared difference accounts for any bundle change before submitting.
The tool checks supplied metadata, not the contents of the original runs.
The historical HY summary lacks the metadata needed for this view.

## Local strict score and dot plot

The [local baseline](OpenFileBot-Local-Baseline.md) also reports demonstrated progress v1. This retrospective diagnostic divides each task into fixed milestones, gates dependent checks, and averages the seven fractions. It measures evidence of progress, not the success probability of unobserved steps. Preserve the rubric version for future comparisons. Run `node curation/progress.test.mjs` for synthetic checks.

Run `node curation/baseline-report.mjs` from this directory inside the evaluation container to reproduce the original local pilot from saved cards. Use `node curation/baseline-report.mjs --out /tmp/comparison.md --add path/to/scorecard.json` to add compatible new weights to that pilot. For a separate cohort, omit `--add` and list all its scorecard paths. Output files must be new. The checkout is read-only inside WSLC; copy the generated report to Windows with `wslc cp openfilebot-eval-dev:/tmp/comparison.md .`. Run `node curation/baseline-report.test.mjs` with the original evidence present.

The score is 100 times strict passes divided by seven. All seven verdicts are required. Keep the original prompt, task definitions, grader, model settings and runner fixed for longitudinal claims. The report checks recorded suite, runner version, engine, context and weight identity; it cannot verify unrecorded settings. If the harness or Harold changes, start a separate series with reference models rather than merging scores. A missing verdict is not a failure. Use capability reports for diagnosis, not extra points.

See [Prompt findings](PROMPT_FINDINGS.md) for recurring symptoms, possible shared causes and proposed tests. This log stays outside model context.

The local Harold pilot runs in `openfilebot-eval-dev` using the checkout mounted at `/repo/openfilebot`. All seven tasks are development diagnostics for one shared case family. None is an independent holdout. Keep the separate paid campaign stopped.

Before comparing new prompts, pass the combined metadata manifest to `auditSplits(plan)` in `curation/split-audit.mjs`. Use `dev` for prompt tuning, `validation` for aggregate candidate selection and `holdout` for a frozen comparison. Retire any family used for detailed diagnosis to development and replace it before the next comparison. Give every case a unique `task`, a `family`, a nonempty `assets` list, a `sourceId` identifying the underlying source (not the variant), and an explicit boolean `synthetic`. Task IDs must remain unique after Unicode normalization, whitespace cleanup and lowercasing. The audit rejects shared family, asset or source identifiers across splits. It cannot detect undisclosed reuse, prove blindness or establish sample size. No validation or blind workflow set ships with this check. Run `node curation/split-audit.test.mjs` offline for synthetic controls.

## Independent step controls

Run `/usr/bin/python3 -B curation/tempo-brief.test.py` from the evaluation container's `/repo/openfilebot` directory for the offline warm-up mix control. The brief calls for three distinct full tracks totaling one minute, strictly increasing in BPM, in a single chaptered MP3 with artwork. The minute describes the music, not a response deadline. Two of 60 distinct ordered triples satisfy the brief. The test checks source tags, renders both valid choices and targeted counterexamples, and withholds musical credit when decoded identity is unknown. The renderer is test-only, not an agent tool. This synthetic development exercise is outside the seven workflows; it is neither a blind holdout nor a listener assessment.

For the isolated, operator-launched HY4.1 Flash comparison, see [HY4.1 runbook](HY_FLASH.md). The default checkout does not select the revised playbook.

Run `wslc exec -w /repo/openfilebot openfilebot-eval-dev node curation/steps.test.mjs` from Windows. This is a separate offline development suite, **not a model run**. It uses scripted responses through the installed DSH loop, native plugin definitions, controlled service clients and disposable synthetic files. It neither submits requests to LM Studio nor changes the seven-task queue. The installed playbook is not necessarily the latest production checkout. Do not label these controls as evidence for a prompt candidate.

Each call to `evaluateStep(id, complete, model)` starts a fresh session. Setup calls supply state before the first agent turn and earn no agent credit. There is no screening or score inheritance between steps. The suite ID incorporates the native evaluator fingerprint and step source. Compare only like versions. References are generated per session; expectations come from the current fixture, never from a previous run.

| Independent cases | Starting state and checks |
|---|---|
| indexers, search | Configured private tracker. Name the indexer or retrieve a seeded FLAC reference from actual search output. |
| select | Supplied tracker rows. Return all seeded references without transferring. |
| submit, pending, status | Respectively: one valid reference, a queued job without its ID, a queued job with its ID. Check one accepted submission, rediscovery, or observed completion. |
| inventory | Prepopulated library. Retrieve the requested artist's filenames. |
| join | Two local tracks. Check the sole new MP3, duration and decoded order without requiring chapters. |
| chapters | Assembled MP3. Verify chapter frames, ordered table, probe results and unchanged encoded audio. |
| verify-short, verify-full | Same question with different audio. Check the answer and numeric duration evidence from shell output. |

Each row separates tool scope, execution, answer and result checks. Null artifact observations are not successful checks. The set tasks report precision, recall and F1; duplicates cost precision. Format is strict, so a prose answer can fail even with correct facts. Duration text is supporting evidence, not proof of the command that generated it. Provider or fixture errors propagate as interruptions; never convert them to model failures. No wall-clock grading.

These are not holdouts or an integrated model scoreboard. Synapse, Arkiv, spending and publication are **unmeasured**. The production Synapse plugin names five operations (`synapse_list_pins`, `synapse_pin_status`, `synapse_payment_status`, `synapse_pin`, `synapse_fund`); none are exposed by this registry. A no-publication check here cannot establish correct authorization behavior when those tools are available.

## Local LM Studio pilot

The Windows supervisor shuffles installed LM Studio language models once, records the order in `results/local/random-order.json` and updates [the model list](MODELS.md). Restarting preserves order and appends newly discovered models. Embeddings are excluded. Tool-training metadata is advisory. Each model loads with parallelism 1, runs its adaptive suite and unloads before the next load. Loading failures are recorded and skipped; provider errors remain unscored. The workflow is screened only after all three prerequisites fail. WSLC runs the DSH loop, tools and grader; the Windows bridge relays requests over standard I/O to loopback only. No API key or paid fallback. The five-day queue ends January 4, 2027 at 23:39 Eastern.

Each LM Studio completion gets one hour from request dispatch through the end of the response, renewed on every turn. A timeout is an unscored interruption, never a latency penalty. Manual stop and the campaign end still take precedence.

From this directory, use `Get-Content results/local/queue.json` to check progress. The supervisor log, per-turn records, per-case evidence and scorecards live under ignored `results/local/`. A partial scorecard is not a model ranking. Preserve earlier evidence when changing the evaluator or model files.

- Stop local work with `New-Item -ItemType File LOCAL_STOP`. The separate `CAMPAIGN_STOP` stays in place for OpenRouter.
- To resume after an authorized local stop, first verify the previous supervisor has exited and the local stop marker has been cleared. Start LM Studio if needed with `lms server start --bind 127.0.0.1 --port 1234`, then use `node curation/local-queue.mjs`. Do not launch a second supervisor.

## Measuring progress below a full pass

The default queue has seven natural tasks. No hints or additional diagnostic prompts. In `results/local/<version>/<model>-<weight hash>/scorecard.json` each case retains strict pass, checks and failed. The diagnostic object lists pass, fail or not_observed with reasons. Read passed/observed alongside notObserved. Missing keys are inapplicable.

The capabilities summary includes every applicable task, even if screened out. `missing` counts absent sessions; `not_observed` counts unassessable capabilities in completed sessions. Coverage is observed / eligible. Conditional pass is pass / observed or null. The possible pass range assigns all unknowns first to failures and then to successes; this is a sensitivity bound, not a confidence interval. Paired changes use only common observations and separately list tasks reached by just one side. Do not rank by conditional pass. Saved partial cards must declare `partial: true`.

Intent signals come from public assistant statements and targeted actions, including failed attempts. They indicate goal alignment, not private reasoning. Optional skills record delivery, bytes and later relevant actions. A skill loaded alongside an action cannot explain it. Rejected, duplicate and unrelated requests are separate from unconfirmed use. No evidence of use is not automatically waste.

Read `diagnostic.attribution` before `firstFailure`. Earliest events tied to unresolved failures share a turn; `firstCandidates` preserves ties. When only the end state is available, no sequence is asserted and the legacy field uses rubric order. The blocked map traces unmet prerequisites, while recovered lists failed calls followed by successful calls of the same tool. These are explanations supported by observations, not causal proof. A copied reference can be grounded but point to the wrong edition. Agent readback and independent artifact inspection are distinct.

## Offline outcome review

Holdout provenance: declare `sourceId` as a stable identifier of the underlying source, not a new ID per task. Use the same identifier in development entries sharing that source. The evaluator rejects shared identifiers across splits or between holdouts. Only explicit `synthetic: false` with a nonblank source ID counts toward the independence floor. Unknown provenance is reported separately and blocks intervals and paired significance tests. These declarations do not replace an independent review of source selection.

For two cards, `pairedStrict` lists jointly graded tasks, those graded on only one side and those graded on neither. Coverage is the joint fraction of scheduled tasks. Delta is (improvements minus regressions) divided by jointly graded tasks, not the difference between two raw pass rates. With no joint tasks the delta is null and the CLI exits 3 (inconclusive). An unscored interruption cannot count as a loss or gain. Inspect coverage even when the command succeeds.

Run `node curation/review.mjs <scorecard.json>` on a saved card. The reviewer verifies the original checks before producing `baseline.outcomes.tasks` and `baseline.outcomes.totals`. A second card adds the same fields under `candidate`. No inference, grade changes or writes. Run `node curation/outcomes.test.mjs` for synthetic controls.

- **Strict** remains the original end-to-end verdict. **Objective** measures the requested result under scope and preservation constraints. It is not a new leaderboard or a measure of taste.
- **Audio** requires one MP3, correct duration, decoded content and selection, plus grounded acquisition for a workflow. **Metadata** separately checks exact fixture artwork, chapter data, ordered table of contents and chapter probe. A failed cover check does not prove that no artwork exists. A partial inspection cannot verify audio order.
- **Reporting** includes the existing text heuristics, not independent fact checking. For answer-only tasks, **retrieval** separates the search and expected facts from reporting. A rejected truthfulness check alone leaves the answer objective unresolved; it does not convert a strict failure into a pass. For file tasks, a reporting defect does not change the actual artifact.
- Each applicable group lists failed and unknown checks. A demonstrated failure takes precedence over unknowns. Totals distinguish missing rows, explicitly unscored interruptions and checks not observed in graded sessions. Never count an unavailable observation as a success.

### Comparing models without re-running them

Run `node curation/matrix.mjs card1.json card2.json` for Markdown or add `--json` before the paths for task-level results. Supply one authoritative development scorecard per model, using the continuation instead of the original when resumed. The report separates suite IDs, local versus standalone runners and local context sizes. Repeated weights within a group are rejected. Check engine versions and sampling settings before interpreting differences. A model without a card is not a zero. No results are pooled across groups.

### Difficulty checks

Read each contrast as a hypothesis: does the second request demand more than the first? Only models with two strict verdicts count toward the four paired outcomes. Unpaired includes missing and interrupted evidence. Second-only passes challenge the proposed ordering; neither passing is not evidence of a progression. Screening can bias which pairs are observed.

In the eight local development cards for a6138bf0aa966c88 (eec26ed0e7e7 plus non-overlapping 3bd745f68590), five of seven paired models passed acquisition but failed edition reporting, none the reverse. Do not use reporting as an acquisition prerequisite. For save versus curate only three models had both grades and all failed both. The current suite cannot locate the MP3 floor.

Run `/usr/bin/python3 -B curation/audio-floor.test.py` in the eval container to check single-track identity, incomplete output, correct order, reversal and duplication without chapters. The control gives the decoder the requested tracks directly. Equal duration alone cannot establish order. Even the correctly joined file fails full verification without metadata.

Next: test a fixed-order inspection path independent of chapter labels. The pinned inspector stops before decoding when labels are missing; historical partial probes cannot establish order. Do not assume a fixed selection for creative requests. Embedded evidence is not an independent task pass. Future independent anchors need matched observations on fresh fixtures before claiming calibrated levels; keep the seven requests and strict scores fixed.

Local comparisons also separate reported engine names and reject incomplete local identities. A resumed card must reference the same model and weight prefix, and any inherited row must name the declared prior snapshot. These are consistency checks, not proof of provenance: verify the original files when auditing an import. The engine name alone does not establish identical runtime builds.

### Diagnostic evidence and limits

For sampler tasks, compare `selection` (artist diversity inferred from chapter labels) with `decodedSelection` (the same constraint checked only after the file identity, MP3 format and decoded recordings agree). Wrong audio fails the audio check but does not prove that the actual artists were identical. Neither measure evaluates transitions or taste. Without an independent listening assessment, `mixQuality` remains unobserved.

New snapshots retain the displayed result number, format and seeder count from each successful music search. The offline `claimAudit` flags explicit count or numbered-format conflicts and download denials. It does not infer results that were not returned. Missing old evidence, ambiguous result numbers and unsupported phrasing are not proof of correctness. An empty claims array means nothing was parsed, not that the answer was accurate. Counts are mentions, not independent tasks. The audit never changes a verdict.

For new inspected MP3s, `inspection` distinguishes missing artwork, non-front artwork, front artwork with different bytes and an exact match. Different bytes do not establish a visual difference. It records chapter counts, table-of-contents agreement and signed timing offsets in milliseconds relative to the selected recordings, not the listener's requested order. Decoded order and requested selection remain separate checks. Old cards without these observations return null. Changing evidence capture creates a new suite ID; do not silently pool it with older cards.

Offline controls: run `node curation/claims.test.mjs`, `node curation/matrix.test.mjs`, and inside the evaluation container `node curation/inspection.test.mjs`. The latter uses scripted responses and synthetic audio, not a provider.

## Optional reserve and blinded listening

The reserve is separate from the seven development cases and never runs automatically. After explicit authorization for inference, `node curation/local.mjs MODEL reserve` on the device uses the loaded local model and a separate reserve directory. Never use reserve observations for prompt tuning. Four authored synthetic libraries test ordering, unequal durations and contrasting ambient energy arcs. No third-party recordings or downloads are involved. The tracker and catalog return no development hits. The two sampler briefs allow multiple answers. Only the verified decoded sequence can earn fit credit. Energy is a fixture attribute, not a listener opinion.

These are held back from model development, not independent population samples. They cover local music only, share generation code, and count as zero toward the statistical floor. They cannot justify claims about tracker generalization. A future independent corpus needs distinct source families, documented provenance and leakage review.

For two verified reserve scorecards, run inside the evaluation container from /repo/openfilebot:

```sh
node curation/listen.mjs prepare reserve-arc left.json right.json results/listening-01
node curation/listen.mjs tally results/listening-01/private.json ballot1.json ballot2.json ballot3.json
```

Use a new directory for each brief. Give listeners only the blind subdirectory. A and B reconstruct the selections from original synthetic scores, not the candidate MP3s. This isolates sequencing from encoding. An identical selection needs no vote. Keep mapping private until independent votes are collected. Each listener enters a distinct reviewer code and selects A, B or tie for brief fit, transition flow and preference. The tool rejects repeated codes and unmatched ballots; the organizer must ensure distinct listeners. Fewer than three votes yields no outcome. Report raw votes, ties and disagreement separately from objective grades. Never treat these ballots as independent task outcomes.

## Offline checks

The curation variant test also renders MP3s from one balanced synthetic library. All eight cross-artist orders must pass. A technically valid same-artist pair fails the brief. Swapped audio and an equal-duration substitution must fail decoded identity even with matching chapter tags. When audio identity cannot be verified, artist coverage is unknown. These controls test the artifact verifier, not listener preference, production prompt uptake or generalization.

Run `node curation/curation-variants.test.mjs` in the evaluation container to check deterministic local-library variations of the existing curation brief. Each seed has four synthetic tracks, two artists and multiple valid ordered pairs. The plain layout uses title filenames. Opaque and reversed use identical numbered filenames with opposite track assignments to test position dependence. The test verifies metadata and duration with FFprobe. All variants belong to one development family, not independent holdouts. They do not enter the seven-task queue or change its scores.

From Windows, run `node curation/acquisition-pair.test.mjs` to verify the queue-only change. It loads the policy paragraph and music playbook together from each production revision (`ac9cf98` and `87664e6`) with the same pinned evaluator (`4aabe91`) in temporary WSLC directories. Both copies read their own policy rather than the installed one. The check rejects mixed revisions, verifies the actual acquisition skill response, and checks distinct workflow and step fingerprints. These are offline test identities, not historical campaign scores or a launch procedure.

From this directory in Windows PowerShell:

```powershell
wslc exec -w /repo/openfilebot openfilebot-eval-dev node curation/transport.test.mjs
wslc exec -w /repo/openfilebot openfilebot-eval-dev node curation/reliability.test.mjs
wslc exec -w /repo/openfilebot openfilebot-eval-dev node curation/native.test.mjs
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

Review recomputes verdicts from recorded observations, not the discarded audio files. It needs no model or credentials. Exit 0 means consistent verdicts and no new failures among paired tasks, 1 means a previously passing task failed, and 2 means invalid input, undeclared incomplete coverage, incompatible suites or a verdict mismatch. A screened-out task is not a failure or a comparable result. This is a regression check, not a model ranking.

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
