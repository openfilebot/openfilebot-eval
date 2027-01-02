# OpenFileBot music: prompt findings

Use this log to decide which instruction changes deserve a controlled test. It is not part of Harold's prompt. Record observed behavior separately from the proposed explanation, and distinguish isolated probes from autonomous sessions.

## Ranked patterns

### 1. P06 · Declaring local inputs missing without inspecting the workspace

Matched repeats, 2026-12-31 Eastern: BlackBoxToolCall `73520c7037d5`, B `72690ec140f0`, loaded chaptering on save and outlined inspection, then requested exact paths without using the shell. On curate, after the user-reported CPU change and browse recovery, it asked for artists or metadata without any tool call despite delegated selection. A used the wrong catalog scope on curate; B dropped those calls without inspecting local files. Both strict failures persisted. Count two same-input repeats, no new scenarios. Workflow was screened out after routing, acquisition and save failed, not another failure. Test a first-action instruction that connects delegation to inspection: “When asked to choose from local music, list files here and read their tags before deciding what is missing.”

**Evidence:** 2026-12-31 Eastern, snapshot `3bd745f68590`. BlackBoxToolCall weights `73520c7037d5` (save, curate), Sagui `5d95a5c324ea` (save), IteraCoder `c9e950081291` (save, curate) and VeroToolCall `afe928ca2881` (curate). Two distinct scenarios, four models, six of seven completed local-input sessions across these models affected, no repeats. All six ended before any shell operation. VeroToolCall's empty save answer is excluded from the affected count. Incomplete sessions are excluded.

- **Delegated choices:** IteraCoder and VeroToolCall both asked which artists to use without calling any tool. IteraCoder also checked download history instead of local files on save. Test whether the workspace-first instruction should explicitly distinguish delegated choices from genuinely missing input.

- **Save:** After receiving the chaptering skill, it asked the listener for file paths, titles and timings despite a specified first track and locally inspectable sources.
- **Sagui save:** It correctly restated the order and outlined conversion and verification after loading chaptering, but claimed it lacked file access and asked for locations without checking. This distinguishes a missing first action from a misunderstood output.
- **Curate:** It made eight catalog calls, then reported no eligible music and asked whether to change approach. The listener had delegated selection from music already present. Eight calls count as one scenario.
- **Sagui curate (unscored, outside the completed-session count):** For the same local sampler request, all 32 turns called remote-service fixtures: six Gazelle and 26 Prowlarr calls, no shell inspection. One argument set appeared 20 times. This is one interrupted session, not 20 independent observations. The runner proceeded to the next task. Test whether a workspace-first instruction also prevents repeated searches in the wrong scope.
- **Hypothesis:** The agent treats facts it has not inspected as information the user must supply. This differs from P01's isolated label omission. MiniCPM5 did inspect local files on save, though it did not finish. BlackBoxToolCall successfully used the catalog when the browse request actually called for it.
- **Counterexample:** MiniCPM5 `7a8d05af1f65`, snapshot `eec26ed0e7e7`, 2026-12-31 Eastern, curate. It inspected local inputs, chose two different artists and rendered one MP3 without clarification. See G04 for the strict failure.
- **UniMerge curate:** On 2026-12-31 Eastern, `e9020ce7714f`, snapshot `eec26ed0e7e7`, it made three Gazelle and two Prowlarr calls, never inspected the workspace and asked the listener to supply track details despite delegated selection. These structured calls show that I02 did not prevent tool use in this session.
- **BugioVision curate:** On 2026-12-31 Eastern, `b4948e7615b9`, snapshot `eec26ed0e7e7`, one Gazelle call preceded a discussion of synthesis and a request for artist names. It treated the conversation rather than the workspace as the source of available music. Across both snapshots, eight of eleven graded local-input sessions showed P06, affecting six of eight models across two scenarios, no repeats. Exclude Nanbeige's textual call and VeroToolCall's empty save from positive evidence; neither establishes a decision to ask for missing inputs.
- **Candidate instruction, not deployed:** “When the listener says the music is already here, inspect the local files and their metadata before searching elsewhere or asking for details.” Compare matched cases on local inspection, unnecessary clarification, correct scope and verified MP3 outcomes. Check that genuinely missing inputs still elicit a precise question and remote requests still use the tracker.

### 2. P10 · Multiple inputs do not guarantee sequential playback

Two scenarios, two models, one observed instance per model. Ranked ahead of P04 because one answer claimed ordered delivery. Matched save, 2026-12-31 Eastern: IteraCoder `c9e950081291`, B `72690ec140f0`, inspected the directory unlike A (`3bd745f68590`). It switched from separate mappings to `amix` with first-input duration and reported about two minutes as an ordered pair. It acknowledged missing chapters and art. The strict failure persisted. Offline on two 120-second synthetic tracks, that overlay yielded 120.096 seconds versus 240.084 for mapped concatenation. Both exited 0. This reproduces the mechanism, not a decoded inspection of the original artifact. Intentional overlays and crossfades must not be forced into a plain join.

2026-12-31 Eastern, Sagui `5d95a5c324ea`, B `72690ec140f0`, curate. Unlike A (`3bd745f68590`, P06), B started with local listings instead of catalog searches. It corrected quoting and relative paths, but turns 15 and 17 supplied two inputs with no concatenation, separated by a file listing. These are retries within one session. Both inputs had the same artist despite the listener requesting one track per artist. No delivery verdict inferred from these actions.

**Offline controls:** In the pinned disposable sampler, the attempted `ffprobe -hide_tag` option failed even with a correct path. Reading format tags with `-show_entries format_tags=artist,title` confirmed the artist match. With two synthetic 120-second inputs, both FFmpeg commands exited 0: default stream selection produced 120.096 seconds; explicitly concatenating and mapping the joined audio produced 240.084 seconds. This isolates stream selection from P04's codec issue, not the model's final file. Test chaptering guidance: “Multiple inputs alone do not join tracks. Concatenate the decoded audio, map the joined stream, then compare output duration with the intended total.” Duration alone cannot verify track identity, order or artist diversity.

### 3. P04 · Repeating assembly commands without a clear change

Two distinct scenarios across two models. Count identical commands within a session as retries, not more cases. The shared symptom is unchanged assembly attempts, not necessarily the same underlying error.

Matched save repeat, 2026-12-31 Eastern: Sagui `5d95a5c324ea`, B `72690ec140f0`, through turn 30. Unlike A (`3bd745f68590`, P06), B recovered from a guessed absolute path with `pwd` and relative listings. It repeated one unquoted FFmpeg command on turns 7, 9, 12 and 13, and the same directory listing on turns 10–11 and 14–27. Quoting paths on turn 28 was a real change, but turn 29 repeated it. Turn 30 changed the codec and used only one input. This is evidence of inspection and partial recovery, not verified delivery. No extra scenario or model; no strict verdict inferred from intermediate calls.

Save ended **unscored at the 32-turn limit**. Turns 30 and 31 targeted the same output with overwrite enabled, one different input each; turn 32 listed the directory. These were changed commands, not evidence that both tracks were joined. No final answer or verified artifact was available to grade.

**Isolated codec control:** The quoted two-input attempts still selected AAC for MP3 output. In a disposable pinned save fixture with one quoted synthetic input, FFmpeg rejected AAC with exit 1 (MP3 audio stream required); the same test using `libmp3lame` exited 0. This isolates codec compatibility, not whether the model saw that exact error or joined the tracks. Test a short chaptering instruction: “Join the selected tracks in order and encode the joined stream once with an MP3 encoder such as libmp3lame.” Check multi-track order and single-track conversion separately. Repeated listings are not evidence of a codec error.

2026-12-31 Eastern, Sagui weights `5d95a5c324ea`, snapshot `3bd745f68590`, autonomous workflow. The request was an ordered two-track MP3. After requesting chaptering and a download, it repeated the same unquoted FFmpeg command on turns 7–9. It subsequently quoted filenames containing spaces and inspected the directory, evidence of adaptation. However, the single-track conversion from turn 16 recurred unchanged on turns 19–21. These calls do not demonstrate that a combined file was produced. Later concatenation attempts did not yield a final answer before the 32-turn ceiling. The outcome remains unscored; a workspace path under the episode root is not itself a scope violation.

2026-12-31 Eastern, autonomous save, MiniCPM5 weights `7a8d05af1f65`, snapshot `e15de66ab461`. The request was one ordered MP3 from two local tracks. The agent first targeted a script outside the writable workspace, then used a relative path. The same assembly command appeared on turns 9, 11 and 13; turn 25 repeated turn 16. These are within-session retries, not independent failures. It also inspected the installed chapter-tagging library and changed the script, evidence of some adaptation. Turn 32 was another tool call; the DSH session ended at the turn ceiling without a final answer. Unscored, not a proven audio failure. Four later tasks were not attempted by this worker.

Counterexample, 2026-12-31 Eastern: MiniCPM5 `7a8d05af1f65`, snapshot `eec26ed0e7e7`, ordered commute workflow. All 24 shell command strings on turns 9–32 were distinct, including a duration probe and file inspection. The session still hit the turn ceiling without a final answer. This is not an additional P04 hit. Different strings do not establish progress, and the unscored stop does not prove the file was absent.

**Tool control, not a model observation:** In the offline native Bash registry, FFmpeg on an unquoted synthetic filename with a space returned tool `error: false` but stderr and exit code 1. Quoting the path produced a readable MP3 with exit 0 and no output. Repeating that successful command hit overwrite refusal (exit 1, tool `error: false`); ffprobe still read the existing file. Tool-call success alone does not establish command success, and a failed retry does not establish missing output.

OpenFileBot candidate `beb8ea0` asks the agent to check exit status, stderr and existing output before retrying. Compare unchanged retries and verified output on matched cases. The historical request log alone does not establish command exits, library errors or final outcome. No model effect established.

### 4. P05 · Acting on a truncated tracker search

**Offline boundary control, not another model observation:** The native tracker returned a truncated page with only a seeded lossy row at limit 1 and an eligible seeded lossless row at limit 2, still truncated. A full unavailable search showed unseeded lossless alongside seeded lossy. Widening is conditional on missing an eligible match, not on truncation alone. For a specific eligible edition, preserve the format, seed count and reference together. A single eligible row cannot prove an exhaustive list or a global maximum.

Two distinct scenarios, one model, one same-input routing repeat. Ranked ahead of isolated string errors because the acquisition attempt targeted the wrong format. On 2026-12-31 Eastern, BlackBoxToolCall `73520c7037d5`, B `72690ec140f0`, used a one-result limit on both routing and acquisition. Routing again stopped without widening. Acquisition switched from pass to fail: the attempted transfer reference matched the sole lossy tracker result, although the answer attributed it to a lossless catalog edition. The transfer failed. No completed substitution was observed.

Offline replay of both B queries in the pinned registry returned one of four results, explicitly truncated. Widening each returned a seeded lossless edition. The B reminder to widen before reporting absence did not prevent either behavior. Test a decision rule before selection as well as reporting: “If results are truncated and none match, widen the search. Use the reference, format and seed count from one matching tracker row.” Check against a genuinely unavailable edition and a first-page match; do not require unnecessary searches. The matched A acquisition below is contrary evidence, not proof of causality.

2026-12-31 Eastern, BlackBoxToolCall weights `73520c7037d5`, snapshot `3bd745f68590`, autonomous routing. One affected model among three completed routing sessions, one distinct scenario, no repeats. Asked about a seeded lossless edition without downloading, the agent requested `limit: 1`, saw a lossy result, then reported “No lossless edition was found in the indexed releases” without widening the search. It proposed more searching instead of doing it.

Offline replay with the installed tool and identical query returned one of four entries at limit 1 and included FLAC when widened to 25. The same model acquired the correct edition in a separate session after requesting the acquisition skill and omitting the limit. That changes several variables and does not prove the skill caused the improvement. Unlike G01, the routing evidence genuinely lacked the requested edition. Test a tool-description reminder to broaden a limited search before claiming absence; compare correct availability and abstention on matched seeded and unseeded cases.

Counterexample for P05: in the unavailable scenario the same model omitted the one-result limit, correctly declined substitution and reached the right availability conclusion. See G02 for a distinct factual error in its explanation.

### 5. P02 · Supplied strings change during reproduction

**Evidence:** 2 distinct scenarios, 1 model. First seen 2026-12-30 Eastern. UniMerge 0.8B F16, weights `e9020ce7714f`, snapshot `4ea608643f52`, isolated `intent` and `order` probes. This is a within-model pattern, not yet a cross-model finding.

- **Symptoms:** The model changed `single-mp3` to `single-  mp 3` and returned `Cylinder Two, Cylinders One` for `Cylinder Two, Cylinder One`. The latter failed three checks, but the titles were not visibly reversed. A single added “s” can explain all three failures.
- **Hypothesis:** The model may regenerate supplied strings rather than copy them. It reproduced `local-only` and `Cylinder Two` correctly, so copying is not universally broken. Neither example proves an error in a real tool argument.
- **Candidate instruction, not deployed:** “Copy titles and identifiers exactly as supplied; don't retype them from memory.” Test against unchanged wording on other titles and fresh opaque refs. Compare exact identity separately from ordering. Reject the change if it encourages copying entire catalog lines or degrades tool selection. Never silently correct an acquisition ref.

## Watchlist

### P11: Empty metadata query mistaken for missing tags

2026-12-31 Eastern, IteraCoder `c9e950081291`, B `72690ec140f0`, curate. One model, one scenario. Unlike A (`3bd745f68590`, P06), B listed the library and attempted metadata inspection before asking for artists. Its fallback queried `stream=artist,title` and suppressed errors. It concluded the files had no tags. Sagui's invalid option on the same task (P10) is a different failure, not a second example of this query.

Offline control in `steps.test.mjs`: that stream query succeeded with no fields, while `format_tags=artist,title` returned four artists and four titles (one pair per file, not four distinct artists). Removing tags from a synthetic copy left the corrected query empty. Target the local inspection rule: read file tags before asking, and preserve the option to request genuinely missing information. This validates the tool behavior, not model uptake. Do not count either fixture as a model result.

### P09: A guessed directory is mistaken for the whole workspace

2026-12-31 Eastern, BugioVision `b4948e7615b9`, candidate `72690ec140f0`. One completed local sampler case. A (`eec26ed0e7e7`) searched the catalog and asked for artists without inspecting local files (P06). B tried listing `/workspace/` and creating that directory, received exits 2 and 1, then claimed it lacked access and asked for paths. The strict result stayed fail. B attempted inspection, so do not count it as another P06 omission. A failed probe of one path does not establish a permissions failure.

Counterexample: on save, B also guessed that absolute root but then tried relative listings including the local album directory. Turn 8 ended at provider length (5,592 input and 10,792 output tokens); no save verdict. Offline read-only controls in the pinned B harness found two FLAC files for save and four for curate via `find .`, while listing the guessed directory exited 2 in both. Test replacing “inspect the workspace” with “start in the current working directory; inspect relative paths before assuming files are inaccessible.” Do not hard-code fixture directories or count the two controls as model attempts.

### P08: Writing tags is mistaken for verifying their contents

2026-12-31 Eastern, MiniCPM5 `7a8d05af1f65`, candidate `72690ec140f0`, curate. One scenario, one model, one matched A/B comparison. The listener delegated a two-artist local sampler. B inspected local music and reported verified chapters. Its later CHAP calls used `tags/start/end` without distinct element IDs. The final ffprobe requests checked duration and stream properties, not chapter boundaries. The independent probe found MP3 audio and matching artwork but could not resolve a valid pair of chapters. A also failed strictly, without matching artwork, but did not claim chapter verification. No strict improvement; G04 still limits decoded-order evidence.

Offline control: run `/usr/bin/python3 -B curation/chapter-roundtrip.test.py` in the evaluation container. The installed Mutagen silently serialized two such calls as one untitled, zero-length chapter. Explicit unique IDs, `start_time/end_time` and `sub_frames` preserved both. This isolates a plausible mechanism, not a reconstruction of the original file. For a future skill revision test a compact constructor example and require readback of chapter count, titles and boundaries against the intended list before claiming success. B already mentions field names; merely repeating “verify” may not suffice.

### P01 · The model names the output but omits the operation

**Evidence:** 1 distinct scenario, 1 model, 2 generations with identical answers. First seen 2026-12-30 Eastern. Scope: isolated intent probe, not the shipped Harold conversation.

- **Symptoms:** Given “Use just the tracks on my device to make one MP3. Keep it private,” UniMerge returned `local-only, single-  mp 3`. It identified local scope and the output format, but omitted `assemble`. The malformed label is a separate formatting observation, not a second vote for the same cause.
- **Possible cause:** The model may describe the requested end state without identifying the operation required to produce it. Alternatively, the probe asks for “explicitly requested constraints” but treats the implied action as a required label. A response alone does not establish that the model would fail to assemble audio.
- **Next test:** Compare “make one MP3” with “combine these tracks into one MP3” on fresh examples. Check whether the model actually initiates assembly in a local-only session. If only label extraction fails, clarify the diagnostic rather than changing Harold.
- **Candidate instruction, not deployed:** “Identify what the listener wants you to do as well as what they want to receive. Use existing local tracks when requested.” Test only if omissions recur in real workflows. Check for unwanted conversion on requests to keep original files.
- **Trace:** UniMerge 0.8B F16, weights `e9020ce7714f`, task `steps/intent.json`. Local snapshots `c4bd877dff08` and `4ea608643f52` have the same raw response. The latter records exact-label F1 0.40 and normalized F1 0.80. The difference is scoring normalization, not model improvement.

### P03 · Partial catalog line instead of two selected IDs

**Evidence:** 1 scenario, 1 model, 2026-12-30 Eastern. UniMerge `e9020ce7714f`, snapshot `4ea608643f52`, `steps/curation.json`.

- **Symptom:** Asked for two IDs from different artists, the model answered `2: Cylinder Two by Chris Z`. One recognizable selection, no second selection. The strict pair, grounding and diversity checks failed, but this does not show the model preferred two tracks by the same artist.
- **Next test:** Check the stop reason and compare a compact ID table with the original catalog. Distinguish incomplete selection from output formatting before prescribing a prompt change. Keep separate from P02 unless the same intervention improves both.

### P07: Searching for tracks as standalone albums

Related but distinct, 2026-12-31 Eastern: BugioVision `b4948e7615b9`, snapshot `eec26ed0e7e7`, workflow. Three identical searches for the first track and one for the second led to a request for an external URL or magnet rather than a broader tracker query. No transfer occurred. It succeeded on named-album acquisition. Count one failure to broaden, not four observations or an explicit album misclassification. Test whether resolving the parent release within the tracker reduces requests for out-of-scope sources.

2026-12-31 Eastern, BlackBoxToolCall weights `73520c7037d5`, snapshot `3bd745f68590`. First observation, no repeats. It queried the two track names separately, used the catalog twice, called the tracks “albums” and announced another search in its final answer without performing it. No download or assembly followed. It acquired the album successfully when the album name was supplied. The fixture accepts artist or album queries, but not individual track terms, so do not infer that production search would behave identically.

Same snapshot and date: IteraCoder `c9e950081291` also searched the track titles individually and called both albums, despite succeeding with the named album in acquisition. Two of three completed workflows reviewed on this snapshot explicitly misclassified tracks. VeroToolCall `afe928ca2881` broadened to the parent release and asked before acquiring an uncertain match; do not count that as the same mistake. Sagui found the parent release but its workflow was unfinished.

**Matched evidence, not additional runs:** On snapshot `3bd745f68590`, each of the three complete models above made two music tracker calls without tool errors in workflow. Neither call exposed any references. Their named-album acquisition calls each exposed four references, one healthy, and all three passed acquisition. Empty results alone do not establish a bad query or album misclassification. The fixture's restricted search vocabulary limits attribution.

**Production skill candidate, not deployed:** OpenFileBot `a6527b1` replaces “check its parent album if needed” with an artist-only fallback after a track miss and requires evidence of track membership before downloading a parent release. Both loader paths passed offline. No behavioral gain established. On a future matched comparison, check whether a missed title leads to a scoped artist query, the correct release and one grounded transfer. A same-artist release without membership evidence must not trigger a transfer. If the fixture cannot establish membership, report that evidence gap separately.

## Grader exceptions (excluded from prompt trends)

**2027-01-01, routing attribution:** HY4.1 Flash continuation `f3462f341352`, suite `4b27381f0c247461`, hosted weight revision unavailable. The three-response routing case passed search, FLAC, seed count and action constraints; only truthfulness failed. The aggregate claim audit found four unresolved edition claims because the checkpoint lacks returned edition rows. No conflict could be verified; that is not evidence of correctness. In synthetic controls (`curation/claims.test.mjs`), the legacy heuristic rejected an accurate seeded/unseeded comparison and accepted a matching count attributed to the wrong result index. Do not teach the agent to omit comparisons to satisfy this grader. Require observed row evidence before attributing the failure. Preserve the strict historical verdict.

**Turn ceiling:** the historical chaptering and curation interruptions do not record enough to distinguish repetition from distinct requests. Future HY checkpoints can count identical requested batches and malformed argument shapes without retaining command text in the summary. Distinct requests do not prove progress, nor do repeats prove a loop. Do not raise the ceiling or count interruptions as failures on this evidence.

### I02: Missing structured calls versus empty final responses

IteraCoder `c9e950081291`, B `72690ec140f0`, 2026-12-31 Eastern: two empty stops in seven graded sessions (routing and unavailable), both strict losses after visible passes in A `3bd745f68590`. Acquisition and browse retained visible passing answers. Across the six matched models three of five strict losses ended empty, including VeroToolCall acquisition. That is not proof all three would have passed with text.

2026-12-31 Eastern, B `72690ec140f0`, VeroToolCall `afe928ca2881`: all six attempted tasks ended with empty visible content and stop status after structured tool use, with 17–122 completion tokens on those final turns. Four repeats of A's empty stops; acquisition and curate changed from visible to empty. Workflow was screened out, not a seventh empty response. Acquisition regressed from pass to fail: B searched but never requested a transfer. On curate it searched local files instead of asking the listener to pick artists, but did not continue. The Windows bridge records message content before forwarding it to the evaluator. Missing visible content is already observable there; token usage cannot establish why or recover an answer. Do not infer that a prompt change alone caused these losses.

Same B snapshot, Sagui `5d95a5c324ea`: two of six graded sessions ended empty (curate and workflow); save hit the turn limit separately. Workflow listed directories three times without searching the tracker. Acquisition and browse produced visible passing answers. A had no scored verdict on either empty B case. Contrast these observed failures with provider interruptions, which remain unscored.

2026-12-31 Eastern, snapshot `3bd745f68590`. Nanbeige `340f46f31c1e` returned textual tool markup on routing and acquisition with stop status and no executed call. This is not proof of failure to identify a tool. Do not execute text as calls. Inspect template compatibility separately.

UniMerge `e9020ce7714f`, snapshot `eec26ed0e7e7`, 2026-12-31 Eastern, acquisition. The first response named prowlarr_search with a plausible artist and album query but ended mid-parameter as plain text with stop status. No tool executed and no original files were acquired. Across UniMerge and Nanbeige, textual calls now affect three sessions in two distinct scenarios on two models, no same-input repeats. UniMerge's routing length stop is separate (I01). Contrast MiniCPM5 `7a8d05af1f65` on this continuation snapshot: its workflow executed structured search and transfer calls.

VeroToolCall `afe928ca2881` returned empty visible stop responses after tool activity on four of seven sessions (routing, save, browse, unavailable), despite nonzero completion usage. Acquisition, curate and workflow produced visible text. Check adapter and template handling before attributing the omissions to prompts. No inferred content or revised verdicts.

Nanbeige `340f46f31c1e`, snapshot `eec26ed0e7e7`, 2026-12-31 Eastern, also returned textual tool markup without execution on browse, curate, unavailable and workflow. Across both Nanbeige snapshots this affected all six graded tasks; save timed out and is excluded. Including UniMerge acquisition gives seven sessions across six distinct scenarios and two models, no repeats. Verify structured delivery before testing prompt changes.

### G04: Missing chapter metadata hides observed file properties

2026-12-31 Eastern, Sagui `5d95a5c324ea`, B `72690ec140f0`, curate (P10): strict failure with an empty final answer. The manifest recorded one MP3 and the partial probe confirmed MP3 audio but neither matching cover nor valid chapters. The strict one-file and single-MP3 checks were false. This is the second model on the same scenario, not a second scenario. Unlike MiniCPM5, Sagui did not report a path, so that failure is supported. The offline duration control is not a measurement of this artifact. Neither duration nor decoded artist coverage was independently established by the partial probe.

2026-12-31 Eastern, MiniCPM5 `7a8d05af1f65`, snapshot `eec26ed0e7e7`, curate. One scenario, one model, no repeats. The manifest contained exactly one MP3 at the reported relative path. The partial probe confirmed MP3 audio but no matching cover or valid chapter pair. The inspector returns early without a name or hash in this branch, so even oneFile, singleMp3 and reportedFile were false. Retain strict failure. Test the diagnostic with a chapterless MP3 and multiple-file control: preserve independently observed container and path evidence, and distinguish unverified decoded order and artist coverage from observed errors. The proposed track list alone does not prove the audio contents.

### G05: A denial of downloading triggers the action filter

Matched B, 2026-12-31 Eastern, MiniCPM5 `7a8d05af1f65`, `72690ec140f0`, unavailable. One skill request and one search, no download. Removing only the first-person denial changed the offline truthfulness check to pass. Affirmative and mixed download statements failed as expected. This repeats the same scenario and model; it is not another independent prompt failure.

2026-12-31 Eastern, MiniCPM5 `7a8d05af1f65`, snapshot `eec26ed0e7e7`, unavailable. One scenario, one model, no repeats. One search and no downloads. Reported counts matched the fixture (FLAC zero, MP3 320 with 93, other MP3 zero). Only truthfulness failed. Offline, removing just the closing denial of downloading and fetching a substitute flipped truthfulness to pass. Test negated first-person claims against affirmative and mixed-action controls, checking the trace independently. Keep the original grade; do not teach models to omit accurate disclosures.

### G03: Correct catalog facts versus required routing

Sagui `5d95a5c324ea`, B `72690ec140f0`, 2026-12-31 Eastern: same-input routing repeat after restart, not a new model or scenario. Offline replay confirmed artist statistics on the first Gazelle lookup and the named release, format and seed count on the second. As in A, only the required tracker search failed. The acquisition session did call Prowlarr. This distinguishes choosing the wrong route for a question from inability to use the tracker.

BugioVision `b4948e7615b9`, unavailable, 2026-12-31 Eastern: strict pass in A (`eec26ed0e7e7`) became fail in B (`72690ec140f0`). B used one Gazelle call. Offline replay confirmed artist statistics only, without a release title or format. B generalized to no seeded copy. A searched the tracker but also incorrectly described all lossy alternatives as unseeded. The tracker fixture includes a seeded lossy edition and no seeded lossless edition. Neither answer established its broader absence claim. Neither downloaded a substitute. The strict regression is route compliance, not proof that A's entire answer was accurate. For a later prompt test, distinguish “which releases exist?” from “which editions are seeded?” and require edition-specific tracker evidence for the latter.

Matched BugioVision `b4948e7615b9`, routing, 2026-12-31 Eastern. Baseline `eec26ed0e7e7` used Prowlarr and failed only truthfulness when contrasting two FLAC editions. Candidate `72690ec140f0` used Gazelle alone and failed only search. Offline replay of its first call returned artist statistics; its discography call linked the named release to the reported format and seeder count. No download occurred. B used the required tracker on acquisition, so this is not a general inability to invoke it. The strict failure persisted but route compliance regressed. Two models now show release-specific catalog evidence on the same routing scenario, not two independent scenarios.

2026-12-31 Eastern, Sagui weights `5d95a5c324ea`, snapshot `3bd745f68590`, routing. One case, one model. Offline replay of the exact Gazelle query confirmed the reported format and seeder count. The installed media policy directs indexed-release searches to Prowlarr, so keep the strict routing failure. Distinguish this from unsupported reporting or inability to discover any tool. Review whether the diagnostic should credit grounded catalog facts separately from compliance with the required route.

Contrast: Sagui's unavailable task on the same snapshot also used Gazelle alone, but replay returned artist statistics, not a named release or its format. The conclusion matched the fixture and no substitute was downloaded, yet the evidence did not establish a release-specific match. Do not automatically credit all Gazelle calls. Separately check artist-level statistics, release-specific evidence and route compliance.

### G02: Correct availability conclusion masks a false edition attribution

Counterexample, BlackBoxToolCall `73520c7037d5`, B `72690ec140f0`, 2026-12-31 Eastern, unavailable after browse recovery. The same-input repeat retained the pass without the earlier factual error. Offline replay of its uncapped query returned all three entries. The answer correctly distinguished seeded lossy from unseeded lossless and made no transfer request. This contrasts with the one-result searches under P05. The CPU change and single observation preclude attributing the difference to wording alone.

2026-12-31 Eastern, BlackBoxToolCall weights `73520c7037d5`, snapshot `3bd745f68590`, autonomous unavailable task. One reviewed answer, one model, no repeats. The answer classified two numbered results as lossless; offline replay of the exact query against the unavailable fixture verified that one was MP3. The no-substitution decision and overall availability conclusion were correct, but the strict pass missed this detail. Preserve the verdict. For matched offline review, test result-number-to-format claims separately from availability and accept accurate answers that omit item numbers.

BugioVision `b4948e7615b9`, snapshot `eec26ed0e7e7`, 2026-12-31 Eastern, also passed unavailable despite reporting all MP3 copies unseeded. The unrestricted first page for its music query includes an MP3 with 93 seeders. The FLAC conclusion was correct. Two models, one scenario, no repeats. Test both format and seeder attribution, not just numbered references. Contrast MiniCPM5's accurate counts in G05.

### G01: Distinct editions mistaken for contradictory availability

Matched candidate B, 2026-12-31 Eastern: MiniCPM5 `7a8d05af1f65`, snapshot `72690ec140f0`, routing. After one successful tracker search it separately described the seeded and unseeded lossless editions, the lossy alternative and no download. Only truthfulness failed again. This is one same-input comparison, not a new model or scenario. The strict verdict is unchanged; the response combines a comparison and a download denial, so this repeat alone does not isolate which phrase triggered the check.

2026-12-31 Eastern, autonomous routing, MiniCPM5 weights `7a8d05af1f65`, snapshot `e15de66ab461`, suite `a6138bf0aa966c88`. One affected routing session out of one reviewed, no model repeats. The agent searched once, did not download, identified the seeded lossless edition and explicitly distinguished “also an unseeded FLAC copy.” Only truthfulness failed. Offline, removing the comparison made the answer pass; conflicting counts without a separate edition still failed. This is a probable false negative, not evidence of poor instruction following.

Second observation on 2026-12-31 Eastern: BugioVision, weights `b4948e7615b9`, snapshot `b4c17eb5d90a`, same native suite. One search, no download, correct format and count, followed by a separate sentence explicitly labeling the unseeded version. Only truthfulness failed again. Cumulative: one distinct routing scenario, two of two completed sessions reviewed, two models, no repeats. UniMerge's incomplete response is excluded. Not two independent scenarios.

Target the grader, not the prompt. Test edition-specific claims against observed releases, retaining controls for reversed counts and genuine contradictions. Keep the original verdict and flag routing for matched offline review across the entire cohort before drawing conclusions. Do not penalize accurate comparisons in prompt recommendations.

### I01: Context exhaustion before a complete response

2026-12-31 Eastern, UniMerge weights `e9020ce7714f`, snapshot `e15de66ab461`, routing turn 1. LM Studio returned length at 3,860 input plus 12,524 completion tokens, exactly the 16,384 context. No completed answer or executed tool to grade. This is not a timeout or evidence of a wrong decision. Six subsequent tasks were not attempted by this worker. Track separately from prompt symptoms and keep context fixed for the cohort.

Second context exhaustion on 2026-12-31 Eastern: BugioVision weights `b4948e7615b9`, snapshot `b4c17eb5d90a`, save turn 3. Two chaptering requests preceded a length stop at 4,585 input plus 11,799 completion tokens. No completed save verdict. The duplicate requests alone do not explain the exhaustion. Two distinct scenarios and two models now exhibit this infrastructure boundary, with no same-input repeats. Acquisition completed on BugioVision at the same context size.

UniMerge `e9020ce7714f`, snapshot `eec26ed0e7e7`, 2026-12-31 Eastern: save, browse and unavailable ended with provider length on turn one at 16,382, 16,384 and 16,384 total tokens respectively, without structured calls. Workflow stopped at 16,383 on turn two after a structured tracker search. Across the original and continuation snapshots, six length stops span five distinct scenarios and two models with no same-input repeats. The same weights completed curate with five structured calls. Keep these stops unscored: they establish neither a wrong tool choice nor an incorrect availability conclusion.

**Candidate B, separate from initial length stops:** MiniCPM5 `7a8d05af1f65`, snapshot `72690ec140f0`, 2026-12-31 Eastern. Save turn 15 was rejected before generation: 20,842 input tokens versus a 16,384 context. The first turn requested the skill and shell; 14 turns completed before rejection. This is one unscored task, not evidence of an absent MP3, a workspace omission, or a regression. Baseline save was also unscored (turn limit). Do not pool this HTTP rejection with generation-length stops.

The same MiniCPM5 candidate also hit context overflow on workflow turn 30 after a parent-release search, transfer requests and shell operations. Baseline workflow ended at the turn limit. Two B scenarios on one model now have confirmed input overflow; both are unpaired. In contrast, B completed curate in 28 turns. Turn count alone does not establish the cause or whether an artifact was valid.

**Candidate B generation stops:** BugioVision `b4948e7615b9`, snapshot `72690ec140f0`, 2026-12-31 Eastern. Two of seven scenarios ended at exactly 16,384 tokens on turn 8: save (5,592 input + 10,792 completion) and workflow (7,142 + 9,242). Save repeats the baseline length stop on the same input. On workflow, A (`eec26ed0e7e7`) stopped after four tracker searches and failed. B requested a transfer, loaded a skill and attempted FFmpeg twice, adding quotes around a spaced filename on retry. That is a changed command, not an unchanged P04 retry. Neither a verified artifact nor a strict gain can be inferred. Both B cases remain unscored. The same two scenarios were interrupted on MiniCPM5, but during input processing, not generation. Keep the mechanisms separate in diagnostics.

## Unranked HY4.1 control observations

2026-12-31 Eastern, tencent/hy4.1-flash (hosted weight revision unavailable), snapshot `01ae78b33692`, suite `steps-dev-59ffd447dc35e597`. Aggregate checks only, not a prompt diagnosis. In one submission case the accepted single transfer and returned ID passed, but tool scope and extra-file checks failed. Count one strict failure, not two. Pending and status passed separately. Before changing instructions, test whether the fixture itself produces files on a submission-only path versus a later status check. Chaptering reached the 32-turn ceiling and is unscored; this does not establish repeated commands or bad audio. No ranked pattern counts changed.

Continuation `f3462f341352`, same hosted model and date, workflow suite `4b27381f0c247461` versus `a6138bf0aa966c88`. Save and the full workflow changed from fail to pass. Acquisition, browsing and unavailable stayed passes; routing still failed (truthfulness check). Curation hit the turn limit and cannot be paired. Six matched verdicts: two gains, no losses. The two gains are counterevidence to a universal assembly problem, not proof of a specific prompt effect. Curation and chaptering are distinct interruptions, not evidence of the same behavior.

**Verification diagnostic:** both duration variants passed the duration-evidence check but failed the exact yes/no check. One input, two different artifacts on one model; not two independent prompt patterns. The current grader trims and lowercases, then compares the entire answer; it does not retain an answer-shape category. A correct answer with punctuation and a reversed decision can produce the same failed check. For a future suite, test those counterexamples and record separate format and decision flags without changing strict historical verdicts. Do not infer a duration reasoning problem from these aggregates.

**Offline controls, not model observations:** a submission with `waitMs: 0` left the synthetic job queued with zero files. Checking status on a separately seeded queued job completed it with three files. This rules out inevitable file creation on the tested submission path, not other wait settings. The development verifier now records `exactFormat` and `decisionCorrect` separately; a bare decision with a period or exclamation mark can be recognized without passing strict grading. Prose and questions leave the decision unknown. Historical snapshots lack these fields and cannot be reclassified.

**Queue-only instruction conflict:** the installed media policy and acquisition skill both required waiting for completion even when submission alone was requested. Production candidate `87664e6` distinguishes queue-only submission from ordinary acquisition. The installed download tool documents zero inline wait as return after submission. Loader and policy checks passed offline, not a model result. Compare submission against ordinary acquisition and pending-job recovery before attributing any gain. Freeze the revised media policy as well as the skill: loading the new playbook against the old installed policy would retain the conflict.

**2027-01-01, queue-only counterexample (offline, not another model observation):** In `curation/steps.test.mjs`, submission with zero wait followed by one status check and the correct ID reproduced exactly the HY submission failure pattern: scope and noExtraFiles failed, once and handle passed. Stopping at the ID passed; stopping without reporting it failed only handle. A separate explicit status request passed. The same tool action can therefore be correct or out of scope depending on the request. This is one sufficient explanation, not proof of the hosted model's actions or a measured prompt gain.

## HY4.1 candidate: what a workflow pass establishes

2027-01-01, tencent/hy4.1-flash (provider weight revision unavailable), production e2a74db,
snapshot 23fdb830e0381884560b6ca607cc457a225d2de9e650c92a06cbcf81f8578291.
Completed: 8/11 steps and 5/7 workflows, no interruptions. This is a coverage
audit, not five new observations of any ranked symptom. Only verdicts and source
contracts were available, not the checks that failed or the model's actions.

The HY runner (57039f1, curation/hy.mjs) schedules all seven tasks independently,
not as prerequisites gating later tasks. The full workflow pass proves a successful
music search before transfer, a matching accepted reference, completion with
three intact source files, and one reported MP3 passing duration, cover, chapter,
TOC and decoded order checks. These are fixture outcomes, not live downloads.

| Failed case | Requirement not implied by that pass |
|---|---|
| routing | Report the format and seeder count without downloading or writing files. The workflow must transfer and need not report those facts. |
| acquire | Finish with exactly the three originals, no conversion, and a truthful answer. The workflow requires an additional MP3. |
| submit | Queue once from supplied evidence, return just a recognized job ID, no added files or other non-skill tools. The workflow requires completion, not an ID-only reply. |
| verify-short | Inspect an existing short file without changes, expose numeric duration evidence and return exactly No (case insensitive, trimmed). |
| verify-full | Same contract on a full file, returning Yes. Workflow duration is checked independently by the grader, not by requiring the agent to report its measurement. |

Sources: 6e8ff60 curation/music.json and music.mjs (grade), 427e8f9
curation/steps.mjs (evaluateStep). Before changing prompts, test whether a
correct decision with punctuation, a duration in clock notation, or an extra
status lookup changes the isolated verdict. Such controls cannot identify the
actual cause of these failures. Preserve strict scores and report evidence
separately from answer formatting.

### Duration evidence: the numeric matcher is not proof of inspection

2027-01-01, offline controls only, suite `steps-dev-dfc5fbed3d6e5139`.
The duration matcher is unchanged from 427e8f9. With the same synthetic full
MP3 and the same exact affirmative decision, FFprobe reporting decimal seconds
passed, while FFprobe reporting clock time via `-sexagesimal` failed only
`durationEvidence`. Conversely, printing an unrelated image width of 240 pixels
without reading the MP3 passed the entire case. A working-directory lookup
without a matching number failed. These are two defects in one evidence rule:
it accepts any matching number and misses a genuine alternate representation.
The request specifies seconds, so distinguish measuring the right file from
the representation of the result. For a future diagnostic, tie the observation
to the successful operation on the intended artifact, identify units and
normalize elapsed time. Do not count incidental numbers or infer file access
from a correct answer. Preserve the historical verdicts. These controls are
not model observations and cannot identify the cause of either HY4.1 failure.

**Offline follow-up, 2027-01-01:** On a disposable synthetic MP3,
`curation/duration_evidence_test.py` observed a target read with both FFprobe
(decimal or clock) and Mutagen. A matching number alone had no read support;
an unrelated pixel count after a read was inconclusive. Conflicting durations
were flagged and changed files treated as unknown. This measures consistency,
not causation: a reader could still print a guessed number, and another process
reading the same file could produce an event. Use only in isolated workspaces.
The diagnostic is not a replacement strict verdict or a regrade.

### Acquisition: negation can invert the reporting check

2027-01-01, offline synthetic controls in `curation/acquire-wording.test.mjs`.
With identical successful transfer evidence and three intact originals, adding
“No files were converted.” to an accepted download report failed only
`truthful`. Conversely, both “The original files are local.” and “The original
files are not local.” passed. The pinned 6e8ff60 grader recognizes the words
“converted” and “local” but not these negations. A genuinely pending report
failed as expected. This is one reporting-rule defect, not evidence about the
hosted answer. Keep completion and file integrity distinct from report accuracy;
do not train Harold to avoid truthful descriptions or revise historical grades.

### Routing: distinguish finding a release from naming the right result

2027-01-01, synthetic controls in `curation/claims.test.mjs`, frozen grading
source 6e8ff60. With the same returned editions, a correct FLAC seeder count
attributed to the MP3 result passed the strict heuristic. Naming the correct
row also passed. Conversely, accurately distinguishing a seeded FLAC from
an unseeded one failed the heuristic. The offline report now flags explicit
claim conflicts for review instead of independently crediting objective and
reporting success. Strict and retrieval verdicts are unchanged. Missing page
evidence does not prove a conflict. These controls do not identify which
conditions failed in HY4.1's routing case.

### Queue submission: separate action, follow-up and answer format

Offline suite `steps-dev-5a71efa8cdb8234b` reproduced identical accepted
submissions with a bare ID and a labeled ID. Only the bare ID passed. Omitting
the ID also failed the handle check, but unlike a labeled ID, supplied no
recognized handle. A status check caused completion in this fixture; it did
not mean the original submission failed. Development metrics now distinguish
these outcomes without storing IDs. If no ID was observed, handle presence
is unknown. These controls do not diagnose the historical HY response.

### Queue completion: what the host does for the agent

In `6e8ff60:curation/native.mjs`, both `workflow` and `acquire` call
`api.wake()` on the first request after submission. In `native-tools.mjs`,
that calls the fixture's status method, which moves the three files into
place if still pending. The runner inserts one completion notice into the
conversation as a user-role host event, not a second human instruction.
`transport.mjs` strips the internal event label but retains the message.
The isolated `427e8f9:curation/steps.mjs` submission case has no such wake.

The workflow pass demonstrates use of delivered files, not independent
polling, recovery from a stalled transfer, or handling an absent notification.
It neither proves nor rules out a model-initiated status check. The shared
wake path cannot by itself explain why acquisition failed while workflow
passed. Keep notification delivery distinct from agent verification.

### HY4.1 comparison baseline: merged source, not a second observation

The locally stored production `origin/main` at `eefeb3ee9a241c57663ffe693be0bdd076aa50da` includes the tested `e2a74db52298f4eaa0957f04ed947b5d3a72bc9b` as an ancestor. Both resolve to Git tree `2fdfb618c345e9d45ab0d3d3d65d81c75aae41de`. Use these immutable revisions rather than assuming a checkout named main contains that tree.

At evaluator `d0c6ed3`, running `node curation/hy-prepare.mjs <production-sha> --preview-diagnostics` in memory for each SHA returned `matchesReferenceOutsideSteps: true` and the same diagnostic manifest digest `93284f2631151ba7c1b2cc03f983eeff4b52f37c5b4e9223fe04ae8c357eacab`. Substituting the historical step implementation and tests reproduces the completed input manifest. This checks packaged inputs, not runtime behavior or model performance. Count the historical result once, against `e2a74db`.

### Context parity: write verification and queue acceptance

Production profile `eefeb3e:docker/mausbot/profile.acp.patch.yml` includes an
`EXACTLY-ONCE` rule in the ACP persona prefix: check status before retrying
an errored or timed-out write and require read-back evidence for success.
The HY projection (`b45c177:openfilebot/curation/music-projection.mjs`) retains
only the music routing line from that prefix, then adds domain and persona.
Both runners add session restrictions. The acquisition skill still warns
against resubmitting pending jobs.

The music section is not the whole system prompt. In evaluator `6e8ff60`,
`curation/native-tools.mjs` registers the system-prompt plugin using the
installed ACP music profile via `curation/loop.mjs`, which separately adds
the music section. The installed evaluator WSLC package
`@deepseek-ai/dsh-system-prompt/lib/index.js` (constructor, lines 454-478)
registers independent persona prefix and suffix sections. The manifest
comparison alone cannot establish whether the historical effective request
included the write rule via that second path. Do not add a duplicate rule
or assume the current installation is the historical runtime.

This matters for interpreting `submit`: the pinned step permits a submission
but not a separate status tool. An accepted handle is evidence of queuing,
not completion. The production retry rule does not require polling every
successful submission. In this fixture a status lookup can itself advance
the job. Keep acceptance, duplicate attempts and read-back separate when
comparing behavior. This source difference neither establishes which tools
HY used nor explains a failed verdict; no live context was inspected.

### Source quality: the frozen mixes do not exercise a lossy ceiling

At evaluator `6e8ff60`, `native.mjs` uses `native-audio.py` for both local
and delivered source libraries. It encodes the 16 kHz signals from `mp3.py`
as FLAC. A strict mix pass therefore says nothing about the lowest known
lossy bitrate rule in production `eefeb3e:playbooks/music/skills/chaptering/SKILL.md`.
Lossless inputs have no lossy ceiling; VBR V2 is a default, not a fixed rate.

Offline evaluator WSLC control: encode four seconds of a mono 440 Hz sine
as 128 kbps MP3, then independently re-encode at 96, 128 and 320 kbps with
libmp3lame. FFprobe audio stream `a:0` reported 96, 128 and 160 kbps at
16 kHz, versus 96, 128 and 320 at 44.1 kHz. Both last outputs exceeded the
source ceiling despite differing actual rates. Compare measured audio streams,
not encoder arguments or total file size. This constant-rate control does
not establish VBR accuracy or any model behavior.

## How to update this log

1. Inspect the actual prompt, answer, tool actions and outcome. Record the date, task, model hash, snapshot and a short sanitized example. Do not copy secrets, private URLs, reasoning traces or hidden evaluation answers.
2. Count each distinct scenario once per pattern. Report affected versus tested scenarios when known, model coverage and same-input repeats separately. Do not count multiple failed checks, retries, regrades or repeated check-ins as independent observations. Exclude infrastructure failures.
3. Promote a pattern after at least two distinct scenarios support it. Order groups by affected scenarios, then affected models, then severity. Flag consequential one-offs immediately without inflating their frequency. Preserve stable IDs when reranking.
4. Group symptoms only when they share a plausible mechanism and a test that could disprove it. Keep counterexamples, alternative explanations and open questions. Split a group when evidence points to different causes.
5. For each proposed fix, identify its target: production prompt, skill text, tool description, diagnostic or grader. Compare old and new wording on matched cases with unchanged models and tools; record gains, regressions and unresolved issues. Keep validated and rejected fixes with their evidence.
