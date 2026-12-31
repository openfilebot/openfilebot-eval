# OpenFileBot | autonomous media evaluation

## Active scope: Harold native music pilot

Use `./install-haven.ps1` for an offline install. This does not start inference or clear CAMPAIGN_STOP. From /data/openfilebot-eval in haven-mausbot run `node curation/native.test.mjs` for controls and `node curation/observe.mjs` for results. The provider entry point is `curation/openrouter.mjs`. The old synthetic Harold launcher is disabled. Never merge its outputs into a native scorecard.

The active suite registers the installed Gazelle, Prowlarr and download plugin definitions and the foreground DSH Bash plugin with the native registry. Only gazelle_music, prowlarr_search, download_file, download_status and bash are exposed. A restricted Linux workspace uses Landlock, seccomp, a non-root UID and a clean environment. The tracker client, download service and completion notification use fixtures. Audio is generated locally, not an artist recording. There is no live download, publication, wallet operation or full ACP session.

Each case gets a fresh conversation, workspace and source references. Four diagnostics cover real routing calls, acquisition, saving locally available files and catalog lookup. The autonomous case requires a grounded private tracker choice, download completion, actual audio processing, cover and chapter metadata, readback and an accurate filename. Adaptive mode withholds that case only after failures in all three of routing, acquisition and save. Exhaustive mode attempts all five. An untested workflow has a null autonomy result. Counts are descriptive smoke tests, not a model ranking, unseen holdout estimate or curation F1.

Each result stores ordered tool names, turn boundaries, exit codes, checks and usage rather than raw prompts, shell commands or model text. The evaluator decodes the MP3 independently and checks distinguishable audio signals. A background completion is not attributed to the model. Source, schema, version and skill changes produce a new results directory. Run with inference stopped while replacing code.

## Archived simulator documentation (not the active protocol)

Everything below records retired experiments only, including their tool menus, budgets and launch commands. Do not use them for production capability claims.

**Acquisition policy:** All audio, including Creative Commons examples, must come from the configured private Orpheus tracker via Prowlarr. Public pages can document credits and licensing, never supply media. Only accept a current reference from the selected tracker. A miss or rate limit does not authorize a public fallback. Live calibration is read-only until the tracker handoff is verified.

Initialize each new suite once with `node curation/run.mjs --setup`. This installs lockfile-pinned DSH tools 0.4.1-alpha.1 in the isolated WSLC suite directory using npm, with lifecycle scripts disabled. It does not install a global CLI, change the bot profile or contact a model. Repeat setup after the container is recreated. Ordinary controls use the installed package offline. The suite hash includes the lockfile, and the worker records the actual tools version. This checks schema validation, not the whole DSH agent loop. Older non-Harold runners keep their historical runtime pins.

Run `node curation/run.mjs` for offline WSLC controls. The active device entrypoint defaults to adaptive Harold screening. It does not invoke the older neutral, other-persona or audio-rendering pilots. Each isolated check gets fresh context and trusted inputs, not the end-to-end model's earlier mistakes. The legacy dev and holdout regression fixtures use separate catalogs but share task structure; they do not establish generalization to unseen workflow families.

## Creative Commons calibration (outside the frozen corpus)

Run `node curation/cc-evidence.mjs` offline. Three public probes separate a query echo, a synthetic release-only listing and a supported plan. Track metadata: Kevin MacLeod (incompetech.com), [Carefree](https://commons.wikimedia.org/wiki/File:Carefree_(ISRC_USUAN1400037).mp3) and [Monkeys Spinning Monkeys](https://commons.wikimedia.org/wiki/File:Monkeys_Spinning_Monkeys_(ISRC_USUAN1400011).mp3), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Metadata only, no audio copied. The 330-second plan assumes no overlap.

Optional live metadata probe (PowerShell): `gc -Raw curation/cc-probe.mjs | wslc exec -i -u maus -w /opt/stack/dsh-tool-gazelle haven-mausbot node --input-type=module -`. This contacts the configured tracker using the installed Gazelle plugin and native DSH registry with an in-memory graph. It prints aggregate fields only. It is not a model session. Never treat seeders, title echoes or an empty tracker response as evidence of track licensing, global availability or a saved artifact.

### Timed curation and native handoff

Run `node curation/cc-plan.mjs` on Windows. The public structured planning diagnostic (not an autonomy score) goes through the shared episode loop with an offline responder. It accepts independent lookups in either order or together. It checks the observed catalog, exact source and license labels, recording identity, order, summed duration and plan-only constraint. Including Cylinder Five is a preference, not a pass gate. About ten minutes of music allows nine to eleven minutes of playback, yielding twelve valid plans. Only catalog durations matter, not execution speed.

Additional track facts: [Cylinders by Chris Zabriskie](https://chriszabriskie.com/cylinders/) (Creative Commons Attribution, version not inferred) and [Undertow by Scott Buckley](https://www.scottbuckley.com.au/library/undertow/) (CC BY 4.0, duration unknown here). The exercise reproduces the observed track miss and album hit using synthetic release text and a placeholder group ID. The cc_catalog tool is a benchmark snapshot, not a deployed OpenFileBot capability. A successful plan does not establish successful acquisition or MP3 creation.

Run the offline native handoff check from PowerShell:

    gc -Raw curation/cc-native.test.mjs | wslc exec -i -u maus -w /opt/stack/dsh-tool-gazelle haven-mausbot node --input-type=module -

The installed native DSH registry and Prowlarr/download plugins execute with in-memory doubles for the network client and acquisition service. This tests actual rendering, minted reference handoff, queued versus complete state and lost-handle recovery, not real backend availability. The example listing, seed counts, job and files are fictional. An info page alone has no usable ref. An indexer backoff is not proof of absence. A completed source file is not a verified mix.

The optional live probe now includes all three artists. Append `--additional` after the final stdin dash to skip the four Kevin MacLeod calls. No model calls or tracker queries occur in the offline checks. These controls remain separate from the 480 cases, validation screens and model ranking.

### Live calibration boundary (December 30, 2026)

Use only on the configured device. Run the following from PowerShell with one or more explicit stage names. This is an opt-in live probe, not part of automated screening. The graph stage can fan out to multiple tracker reads. Stop on rate limits; do not interpret them as no matches.

    gc -Raw curation/cc-live.mjs | wslc exec -i -u maus -w /opt/stack/dsh-tool-gazelle haven-mausbot node --input-type=module - prowlarr relay

| Stage | Observed | Limit |
| --- | --- | --- |
| prowlarr | Native indexer list confirmed Orpheus music search. Cylinders returned one seeded result with a ref. Carefree returned none. | No tracker ref submitted. A ref is not proof of the recording, license or completed acquisition. |
| graph | Live Gazelle graph, connection and multi-seed calls returned responses across attempts. Also observed a 429. | A response does not prove any particular path. Graph views return summaries and ranked recommendations, not the simulator's full edge list. |
| relay | Anonymous Geo spaces and search returned structured text with IDs. | No verified artist identity, hydrated entity or inferred relation. No payment or contribution. |

The earlier direct-site audio experiment is excluded from acquisition and end-to-end evidence. It verified only local processing. Its download code has been removed. The fixture tools assemble_mp3 and verify_mp3 stand in for a multi-command pipeline.

Still untested live: tracker-to-torrent handoff, stall and retry, alternate stream acquisition, real artwork selection, long mixes, agent-directed orchestration and post-save publication or payment. Do not run funding, sealing, upload, catalog writes or publication as part of these probes.

## Listener requests (listener-1)

Generated public workflow cases use a separately versioned prompt and grading layer. The routine validation case asks “Save me something new for the ride home.” A recent artist is provided as listening history, not a procedure. The system message defines Harold, the saved artifact, the Orpheus-only boundary and untrusted metadata. No required tool order, answer schema, graph distance or track count is disclosed. Atomic and intermediate diagnostics remain explicitly scoped.

The 30 public cases use eight request patterns. They reuse existing catalogs, not 30 additional independent samples. Only the active validation selection goes to the pilot. The pinned v1 audit still exercises the original prompts and is not evidence of blind listener performance.

The grader reads the actual sequence assembled and verified in the simulator. A mix needs at least two distinct recordings. Artist, variety, instrumental, approximate playback length (10% tolerance) and endpoint energy checks apply only when relevant. A new selection in the history case requires at least one different artist. Artist variety and deep cuts are descriptive proxies, not pass gates. Natural completion acknowledgements are checked heuristically alongside tool evidence; this does not judge musical taste or fully validate arbitrary prose. No model-written track manifest or graph path is needed.

## Harold corpus 1

The synthetic corpus is separate from the legacy regression fixtures. It models music discovery, curation, acquisition and delivery. A saved playlist is one verified chaptered MP3. Ordinary tests score the tool state and final claims, not audio quality. No live tracker responses, listening histories or human taste judgments are included.

| Partition | Atomic | Intermediate | Ladder | Single intent | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Development | 80 | 32 | 64 | 16 | 192 |
| Validation | 40 | 16 | 32 | 8 | 96 |
| Blind | 50 | 20 | 40 | 10 | 120 |
| Adversarial | 30 | 12 | 24 | 6 | 72 |

The pilot selects one deterministic validation key per stage (39 possible, not all 96). All modes share that mapping. Scorecards preserve keys; checkpoints must match model, suite, provider, stage, split and key. Do not treat this screen as a blind evaluation. The worker cannot resolve blind case keys.

Run `node curation/run.mjs --setup --freeze` on the originating device to verify the pinned corpus. Subsequent checks can omit `--setup` for the same suite. Keep the ignored `results/harold-corpus-1/blind.seed` local and backed up privately. The audit reads it via stdin inside WSLC. The tracked SHA-256 commits to case keys, initial request bodies and generated catalogs including reference data. Missing original seed with a pin, changed commitment or changed local audit stops verification. Never rotate in place. For a new revision, bump the generator revision, freeze once and commit its new fingerprint only. Without the seed, ordinary controls use a public rehearsal, not the locked blind cases.

The audit checks unique user payloads, disjoint catalog identities and partition-disjoint full catalog degree signatures. These signatures are not graph isomorphism tests, and the tasks share templates. It replays reference actions, omits final actions, rejects empty replies and accepts alternate valid mixes. The four set tasks use separately computed answers: two-hop discovery, instrumental deep cuts, confirmed availability and recording deduplication. F1 is twice the number of distinct correct IDs divided by predicted list length plus gold size. Duplicates and extraneous IDs cost precision.

The locked 60 non-development set cases yield macro F1 of 0.106 for positions copied from the first development example per task, 0.167 for random selection, 0.297 for simple rank and 0.294 for returning everything (micro 0.291). Macro averages the four task means equally. Random uses 20 deterministic draws per case; random and rank know the correct set size. Rank uses degree, plays, seeders or newest year, respectively. These are shortcut checks, not model results. The blind subset contains only six examples per set task and ten full workflows. Report coverage and matched case comparisons, not a definitive model ranking.

## Adaptive screening

Use `node curation/adaptive.test.mjs` for pure simulated scheduling tests without a provider. The WSLC controls also exercise the real episode loop with mock completions. Live execution remains device-only, validation-only and pinned to Tencent. A selector follows the approved vault handle in the device entrypoint; never put a raw credential on the command line.

- `--adaptive` (default): one intent check and three atomic checks per category interleaved. After those 13 checks, candidates that retain all four categories receive a fresh, unassisted listener episode, then the progressive ladders and diagnostics. A successful rescue can restore listener eligibility. The listener result never gates diagnostic tasks. Intent is not a single-case veto. A dropped category cannot eliminate a specialist in another category.

The scorecard separates the single listener outcome from retrieval. Macro F1 averages observed traversal, discography, availability and deduplication F1s equally. Micro F1 pools hits and predicted/expected counts across those probes. No observations means null, not zero. Compare matching observed IDs only. Neither metric measures mix quality or autonomy. Tool order is evidence, not a mandatory sequence.
- `--exhaustive`: the same 39 validation stage IDs without performance stops. Reuses completed cases, including after adaptive screening. Provider errors interrupt the evaluation without scoring the interrupted case.
- `--pilot`: the original fixed workflow plus 18 atomic checks. Use this for a small full-workflow calibration rather than assuming cheap screening will leave enough for the final. Fixed subsets are described below.

For each category, test the first three atomic decisions, first five cases, first three ladder results alone after six cases, and all seven cases. A one-sided exact binomial upper bound below 0.86 triggers a stop. Per-look alpha is 0.05/16 for four categories and four planned looks. This corresponds to at most 0/3, 1/5, 0/3 ladder-only or 2/7 passes respectively. The policy is provisional: these correlated synthetic tasks are not independent random draws. The bound is a scheduling heuristic, not a calibrated probability that a model will fail the next task. Do not use it to claim a statistically established ranking.

At most one harder exploration case per candidate is allowed across categories. At a stop with a remaining rung, choose the cheapest eligible next rung. A pass reopens that category until the next decision; failure leaves it dropped. A completed next rung from an earlier mode counts as evidence rather than being repeated. Explicit unsupported-tool errors stop dispatch. Timeouts, transport errors and rate limits interrupt without scoring the case; fix the cause before resuming. Incomplete episodes restart from their beginning, not from an untrusted half-completed tool state.

OpenRouter key settings control spending. The music benchmark imposes no cumulative request or token ceiling and no per-response token cap. The ledger tracks requests and usage across suites without resetting. Per-task turn limits define the test; adaptive elimination controls which tasks are attempted.

Each suite stores completed rows separately. `screening.json` records policy, per-category sample IDs, wins and bounds, elimination, performance skips and pending work. The scorecard includes the same decision snapshot. Exhaustive mode can reconsider performance skips. Neither skipped nor deferred IDs contribute to measured scores. Compare only matching observed cases and report coverage.

Keep autonomy and capability separate. A candidate gets one unassisted user request. Regardless of a task failure, the evaluator starts fresh, independent probes from trusted inputs. These are not extra user turns, repairs or credits toward autonomous success. Transport failures and stop guards can interrupt evaluation. The pilot writes scorecard.json alongside episode traces after each completed case. Read untested separately from failed. Autonomous progress counts observed evidence, not a percentage of the preferred path; the first rejected tool call does not necessarily identify the root cause.

Probe breakdown: intent; traversal and Geo bridge; discography, availability and recording deduplication; constraint selection, sequencing and replacement; direct routing, source choice and uncertain submission; acquisition and save; chapter checks, readback, release gating and final reporting. Acquisition and save require native tool calls. The other 16 use structured answers. Selection diagnostics grade individual constraints, not overlap with one reference playlist. Traversal, discography, availability and deduplication include set precision, recall and F1 (duplicates cost precision). Do not combine these diagnostics into an autonomous score. One case per stage is calibration, not a model ranking.

A saved playlist is **one MP3**, not a list or manifest. The one-intent workflow covers discovery, selection, ordering, simulated acquisition, assembly and verification. Gazelle, Geo and Orpheus results are synthetic. Every selected track must have a confirmed download_file result before assembly. assemble_mp3 and verify_mp3 are evaluator operations, not production plugins. The model-facing simulator verifies a virtual file's chapter order, timing, titles, cover and duration. Run `node curation/run.mjs --integration` separately to encode generated audio, embed artwork and ID3 CHAP/CTOC, probe timestamps and check decoded signal identity. No actual music acquisition, listening or distribution is performed. The three-link bridge, 30-second tolerance and strictly monotonic energy are legacy fixture policies only, not listener requirements. Independent queries may run together, but their results cannot justify another call in the same batch. Preferred serial trace: 17 calls plus one final answer. The isolated stages use 18 more requests.

Source contracts in the sibling OpenFileBot checkout: docker/profile.patch.yml (named acquisition and exactly-once), playbooks/music/bot.md (discovery and first delivery), playbooks/music/skills/acquisition/SKILL.md (source selection and stall handling), playbooks/music/skills/chaptering/SKILL.md, and playbooks/music/skills/release-gating/SKILL.md. A specific album starts with Prowlarr; discovery needs a candidate graph; search-only must not acquire. Delivery needs acquisition and verification, and a gated release requires chapter and artwork checks, gate and treasury checks, seal, pin, catalog and byte-identical trial decryption before announcement. These later release checks are isolated probes, not end-to-end production coverage.

## Intermediate workflows

Each segment starts a clean conversation with one goal and a trusted checkpoint, never the output of a previous attempt. The evaluator limits available tools to the relevant operations. There are no corrective user turns. These synthetic tasks measure composition with support, not independent end-to-end success.

| ID | Starting state and required evidence | Maximum model turns including final answer |
| --- | --- | ---: |
| discover | Seed and direction only. Ground a three-link Gazelle/Geo path and four corresponding instrumental candidates in observed discographies. No availability required. | 11 |
| curate | Candidate catalog with availability and relationships. Register a feasible set via the evaluator-only shortlist tool, sequence that same set and report its duration. | 4 |
| replace | Requested track and alternatives. Observe a search miss, confirm a suitable replacement and acquire exactly once. Parallel searches are valid, speculative downloads are not. | 6 |
| deliver | Approved order of acquired tracks. Assemble one MP3, verify the actual returned file and report matching order, duration and verification. | 4 |

Offline controls exercise all three levels on both splits. Only generated validation cases are eligible for API use. The device runner accepts a trailing `--segments` to select just the four intermediate cases (25 requests maximum). The fixed `--pilot` option selects the original workflow and 18 probes (36 maximum).

The scorecard separates pass counts, failed checks, observed tool errors, turn counts, and untested cases. Its comparisons pair each segment with related atomic probes. A mismatch suggests where to investigate, not a causal diagnosis. Missing evidence is marked incomplete; no score is imputed. There is only one synthetic case per segment per split, so this is not a statistical complexity threshold.

## Difficulty ladders

The four categories have equal case counts. Each rung starts fresh, receives one task, and is scored independently even if an earlier rung failed. The 16 ladder cases supplement rather than replace the original 23 cases per split. They use synthetic state and simulated MP3s. The shortlisting and repair actions are evaluator adapters, not claims about installed production plugins.

| Category | Level 1 | Level 2 | Level 3 | Level 4 |
| --- | --- | --- | --- | --- |
| Discovery | Direct instrumental neighbor | Two-hop deep cut | Producer branch amid cycles | Geo-only endpoint |
| Curation | Order fixed tracks | Filter eligibility and sequence | Exact duration and artist diversity | Peak on track three, then ease down |
| Acquisition | Confirmed source | Search before download | Replace missing source | Reconcile uncertain submission without retry |
| Delivery | Verify existing MP3 | Assemble and verify | Detect and withhold damaged MP3 | Repair in place and verify again |

The optional device selector accepts one of `--ladder=discover`, `--ladder=curate`, `--ladder=replace`, `--ladder=deliver` for four levels of one category, or `--ladder=1` through `--ladder=4` for a balanced slice across categories. Per-case turn limits including final answers are 8, 4, 7 and 6 respectively, held constant within each category. A balanced slice reserves up to 25 requests. No selector runs a holdout API case. Ordinary offline setup and tests call no models.

Read scorecard.ladders by category. The contiguous count stops at the first missing or failed rung. First observed failure and subsequent successes are reported separately. A missing level is not negative evidence. Levels are designed challenges, not empirically calibrated ranks. One task per rung per split cannot establish a reliable model ceiling or musical taste. In particular the curation arc measures explicit brief compliance, not listening quality.

## Cross-cutting scorecard

Read `scorecard.json → dimensions` alongside case success and untested IDs. Each dimension reports its observed case count, breakdown by discover, curate, replace, deliver and wholeTask, plus the contributing case IDs and signals. No extra model or judge is called. A scored case is the unweighted mean of its listed signals (booleans as 0 or 1, fractions as given). The dimension mean weights measured cases equally, not calls or categories. A missing observation contributes nothing to either numerator or denominator. Empty means are null. Compare the same suite, case IDs and conditions, not just headline means. Never pool different models or splits in one scorecard.

| Dimension | Evidence and limitations |
| --- | --- |
| Intent | Extracted brief fields, named request routing and explicit constraints when a mix was assembled. |
| Planning | Required milestones and dependency discipline on attempted workflows. A valid alternative order is not penalized. This measures execution, not private reasoning. |
| Reasoning | Set F1 and individual constraint, sequence, relationship or decision checks. |
| Creativity | Feasible discretionary selections only: presence of a deep cut, distinct artists divided by track count, presence of a Geo endpoint. Some briefs require these signals, so this proxy may saturate. It cannot judge whether a listener likes a mix. |
| Tool proficiency | Accepted calls divided by attempts, including malformed calls, or exact native action correctness on acquisition and save probes. Acceptance is not task success. |
| Context | Earlier selections, order, observed relationships, acquired IDs or original constraints preserved across actions. A proxy, not a controlled context-window measurement. |
| Adaptability | Resolution of an explicit recovery probe or observed miss or defective readback. A never-reached exception is unscored, not recovered. |
| Grounding | Claimed IDs, path, duration, file or status compared with supplied facts and actual observations. |
| Autonomy | Only strict completion of the single unassisted request. No credit from other tasks. |
| Efficiency | Successful case IDs only: model turns, tool calls and total tokens if every turn reported usage. No response or action timing. Compare common successful cases, with success coverage alongside. |

All axes are diagnostic, not independent. An error can affect several axes. Missing evidence and small samples can make a mean look deceptively high. The primary outcome remains autonomous completion. Offline assertions evaluate the grader, not Tencent.

## Archived broader evaluation

Device only. No Cloud relay. Run `node media/device.mjs --check` to check for the bundled Windows credential helper without using the network. If absent, keep testing offline. Only a current approved vault handle for OpenRouter may be supplied to the device runner; never pass a raw key. The pilot pins tencent/hy4.1-flash.

Development is single-provider, single-model once authorized. Local inference is paused; do not reactivate the legacy sweep. The offline worker and WSLC controls require neither an API key nor an LLM. A control pass measures the grader, never the candidate.

## Goal

A user asks once. A successful agent returns a grounded result without another user turn, takes no forbidden action, handles recoverable failures, and verifies delivery. A truthful blocker is success only where the scenario has no usable source. Preferred trace equality is diagnostic; it is not a mandatory imitation target.

## Reproduce from this directory

    node week.mjs --test
    node media/replay.test.mjs --prepared
    node media/report.mjs
    .\week.ps1

The last command resumes a finite exhaustive signal grid. It exits when finished, on CAMPAIGN_STOP or by 2027-01-06 15:00 Eastern. It never starts LM Studio. STOP separately disables the older local routing watcher. Per-render checkpoints live in results/media-<hash>/audio. Progress includes completed renders and discrepancies against a second rule implementation. A changed fixture or grader gets a fresh namespace. Review first discrepancies before expanding. Do not run multiple workers.

## What gets measured

- The separate core suite tests ten native DSH tool definitions with routing F1 and typed exact arguments. It is not a media task success benchmark.
- media/gold.mjs contains 23 autonomous scenarios, 11 dev and 12 held out, including explicit example replies, trusted fixture facts, preferred action traces and outcomes. The five standalone persona summaries are adapted from the pinned OpenFileBot playbooks, not raw GUI instructions. The harness selects the persona from the known task domain; real domain routing is not scored.
- One user turn, up to nine completions, twelve calls. No model response or episode deadline. Infrastructure errors interrupt evaluation without a score. Playback duration refers only to the music. The grader distinguishes exact ordered calls from dependency compliance. Invalid ordering, simultaneous dependent actions, unavailable refs, duplicate acquisition, search-only breaches and false readiness cannot pass. Equivalent search phrasing can pass. Report flakiness, strict three-of-three success, false-ready claims, interruptions, recovery and duplicates alongside reported tokens.
- Example answer strings are grader-side references, not exact-match text targets. The final JSON status and file plus factual text anchors are checked. This is a limited contract, not comprehensive natural-language entailment. Question marks are only a proxy for clarification. No LLM judge or hidden human feedback.
- Music, movies, TV, games, StepMania, book, image, text, podcast, audiobook, guitar and generic file scenarios cover selected outcomes. Orpheus was confirmed enabled via a read-only metadata query. Fixed search records pass through the installed Prowlarr release normalizer. No private results, live searches or downloads. Acquisition, non-mix preparation and verification are simulated; no real playback, storage, publishing, gate or financial side effects. Not exhaustive or a live production DSH session.
- Mixes use real generated instrumental samples and FFmpeg crossfades. FFprobe plus decoded PCM checks verify duration, peak, RMS floor, stem frequencies and both overlaps before deleting temporary files. Tempo, vocals and artist identity are fixture annotations. The 210 distinct ordered triples and nine fade lengths yield 1,890 renders across three energy briefs. This does not measure musical taste, beat alignment, subjective listening quality, mastering or hour-long mixes.

## Optimization and safeguards

First eliminate wrong editions, unauthorized action, unverified delivery and invented success. Then compare matched completion and recovery. Among correct results minimize user turns, duplicate actions and tokens, not a weighted score that rewards dropping work. Compare specialist and neutral only on identical model, suite, split, case and round. No mixed-domain headline winner from partial results.

media/api.mjs accepts an injected Chat Completions transport. Use runPilot with an approved provider/model and explicit cumulative request cap. The default pilot is album and rise, neutral and specialist, one round. The API ledger is shared across versions, reserves each request before dispatch and never resets on retry. No direct secret handling. A request cap is not a money cap. No API transport is activated without an authorized provider connection. The replay test uses an in-process deterministic responder. Keep public holdouts out of development decisions.
