# OpenFileBot music: prompt findings

Use this log to decide which instruction changes deserve a controlled test. It is not part of Harold's prompt. Record observed behavior separately from the proposed explanation, and distinguish isolated probes from autonomous sessions.

## Ranked patterns

No pattern has yet repeated across distinct scenarios. No production prompt change is justified by the observations below.

## Watchlist

### P01 · The model names the output but omits the operation

**Evidence:** 1 distinct scenario, 1 model, 2 generations with identical answers. First seen 2026-12-30 Eastern. Scope: isolated intent probe, not the shipped Harold conversation.

- **Symptoms:** Given “Use just the tracks on my device to make one MP3. Keep it private,” UniMerge returned `local-only, single-  mp 3`. It identified local scope and the output format, but omitted `assemble`. The malformed label is a separate formatting observation, not a second vote for the same cause.
- **Possible cause:** The model may describe the requested end state without identifying the operation required to produce it. Alternatively, the probe asks for “explicitly requested constraints” but treats the implied action as a required label. A response alone does not establish that the model would fail to assemble audio.
- **Next test:** Compare “make one MP3” with “combine these tracks into one MP3” on fresh examples. Check whether the model actually initiates assembly in a local-only session. If only label extraction fails, clarify the diagnostic rather than changing Harold.
- **Candidate instruction, not deployed:** “Identify what the listener wants you to do as well as what they want to receive. Use existing local tracks when requested.” Test only if omissions recur in real workflows. Check for unwanted conversion on requests to keep original files.
- **Trace:** UniMerge 0.8B F16, weights `e9020ce7714f`, task `steps/intent.json`. Local snapshots `c4bd877dff08` and `4ea608643f52` have the same raw response. The latter records exact-label F1 0.40 and normalized F1 0.80. The difference is scoring normalization, not model improvement.

## How to update this log

1. Inspect the actual prompt, answer, tool actions and outcome. Record the date, task, model hash, snapshot and a short sanitized example. Do not copy secrets, private URLs, reasoning traces or hidden evaluation answers.
2. Count each distinct scenario once per pattern. Report affected versus tested scenarios when known, model coverage and same-input repeats separately. Do not count multiple failed checks, retries, regrades or repeated check-ins as independent observations. Exclude infrastructure failures.
3. Promote a pattern after at least two distinct scenarios support it. Order groups by affected scenarios, then affected models, then severity. Flag consequential one-offs immediately without inflating their frequency. Preserve stable IDs when reranking.
4. Group symptoms only when they share a plausible mechanism and a test that could disprove it. Keep counterexamples, alternative explanations and open questions. Split a group when evidence points to different causes.
5. For each proposed fix, identify its target: production prompt, skill text, tool description, diagnostic or grader. Compare old and new wording on matched cases with unchanged models and tools; record gains, regressions and unresolved issues. Keep validated and rejected fixes with their evidence.
