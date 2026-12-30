# OpenFileBot | autonomous media evaluation

Device only. No Cloud relay. Run `node media/device.mjs --check` to check for the bundled Windows credential helper without using the network. If absent, keep testing offline. Only a current approved vault handle for OpenRouter may be supplied to the device runner; never pass a raw key. The pilot pins tencent/hy4.1-flash and a cumulative limit of 36 requests.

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
- One user turn, up to nine completions, twelve calls, 180 seconds per completion and 420 seconds per episode. The grader distinguishes exact ordered calls from dependency compliance. Invalid ordering, simultaneous dependent actions, unavailable refs, duplicate acquisition, search-only breaches and false readiness cannot pass. Equivalent search phrasing can pass. Report flakiness, strict three-of-three success, false-ready claims, interruptions, recovery and duplicates alongside p50/p95 and reported tokens.
- Example answer strings are grader-side references, not exact-match text targets. The final JSON status and file plus factual text anchors are checked. This is a limited contract, not comprehensive natural-language entailment. Question marks are only a proxy for clarification. No LLM judge or hidden human feedback.
- Music, movies, TV, games, StepMania, book, image, text, podcast, audiobook, guitar and generic file scenarios cover selected outcomes. Orpheus was confirmed enabled via a read-only metadata query. Fixed search records pass through the installed Prowlarr release normalizer. No private results, live searches or downloads. Acquisition, non-mix preparation and verification are simulated; no real playback, storage, publishing, gate or financial side effects. Not exhaustive or a live production DSH session.
- Mixes use real generated instrumental samples and FFmpeg crossfades. FFprobe plus decoded PCM checks verify duration, peak, RMS floor, stem frequencies and both overlaps before deleting temporary files. Tempo, vocals and artist identity are fixture annotations. The 210 distinct ordered triples and nine fade lengths yield 1,890 renders across three energy briefs. This does not measure musical taste, beat alignment, subjective listening quality, mastering or hour-long mixes.

## Optimization and safeguards

First eliminate wrong editions, unauthorized action, unverified delivery and invented success. Then compare matched completion and recovery. Among correct results minimize user turns, duplicate actions, latency and tokens, not a weighted score that rewards dropping work. Compare specialist and neutral only on identical model, suite, split, case and round. No mixed-domain headline winner from partial results.

media/api.mjs accepts an injected Chat Completions transport. Use runPilot with an approved provider/model and explicit cumulative request cap. The default pilot is album and rise, neutral and specialist, one round. The API ledger is shared across versions, reserves each request before dispatch and never resets on retry. No direct secret handling. A request cap is not a money cap. No API transport is activated without an authorized provider connection. The replay test uses an in-process deterministic responder. Keep public holdouts out of development decisions.
