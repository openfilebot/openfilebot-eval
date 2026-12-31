# OpenFileBot Eval

The supported Harold music benchmark is documented in [CAMPAIGN.md](CAMPAIGN.md). It runs inside haven-mausbot. Run `wslc exec -w /data/openfilebot-eval haven-mausbot node curation/native.test.mjs` for offline controls. The next-action runner described below is a separate historical experiment, not the music benchmark.

## Historical next-action benchmark

Local, synthetic **next-action** benchmark for DeepSeekHarness 0.4.1-alpha.1. The existing haven-mausbot WSLC compiles tool schemas and validates proposed calls with the installed DSH tools package. Windows owns LM Studio, model lifecycle, checkpoints and reporting. The two sides use standard input/output, not a network listener in the container.

This tests the OpenAI-compatible native tool-call boundary, not the entire agent loop, pi-ai streaming, real tool execution, wallet permissions, retrieval quality or final answers. No handler is registered or executed. Prompts are synthetic, with no live user messages, private keys or external judges.

## Run from PowerShell in openfilebot-eval/openfilebot

The WSLC name is only a host selector. The worker imports the global DSH schema package directly. It loads neither bot profiles nor GUI tools, persona instructions, ACP sessions, or application state. The test suite checks the serialized requests for GUI-specific content.

Prerequisites: Node 24.2+ (tested host 26.15.1, container 24.24.0), running haven-mausbot WSLC with the pinned DSH installation, LM Studio CLI in ~/.lmstudio/bin, GGUFs in ~/.lmstudio/models. The runner uses localhost:1234 without authentication and starts a loopback server if absent. It leaves the service running.

    node run.mjs --test                       # copy evaluator to /tmp and test in WSLC
    node run.mjs --dry-run                    # list scheduled matrix without loading weights
    node run.mjs --repeat=1 --dev             # separate one-round experiment
    node run.mjs --smoke --model=unimerge     # one pending case
    node run.mjs --dev --model=unimerge       # dev only
    node run.mjs                              # all pending cases, one pass
    .\start.ps1                               # detached watch, instead of one pass
    node report.mjs                           # refresh leaderboard.md from checkpoints
    Get-Content (Get-ChildItem sweep-*.log | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName -Tail 10

Only one inference worker per checkout. Create a STOP file with `New-Item STOP -ItemType File` to stop after the current operation. Wait for results/worker.pid to disappear, then `Remove-Item STOP` and run start.ps1 to resume. Watch survives terminal closure, not a reboot. Restart after reboot with the container running. No login task is installed.

Each pass compares the local GGUF tree to the CLI catalog, excluding projectors and secondary shards. Check inventory.json for unindexed files. Register missing models in LM Studio. The watcher rescans ten minutes after a pass, including new model keys. Completed rows are skipped. Models load serially with unique identifiers, verified path/context and a 600-second idle TTL. Two consecutive transport errors defer a model for an hour in watch mode. Inspect failure fields; unsupported models are not silently scored as abstentions. The runner unloads only its own identifier. Leave memory headroom for the larger models.

## Frozen protocol

The fixture is derived from OpenFileBot commit 7d68a43bb620705374326b959b7a2b39034bf8a1. The ten definitions span dsh-wallet-tools, dsh-arkiv, dsh-haven-aol and dsh-storage-synapse. To intentionally update, run `node snapshot.mjs ../../openfilebot`, review tools.json against the literal source definitions, and rerun tests. The extractor is specific to those declarations. Keep the committed snapshot for comparisons.

The local dsh-benchmark reference at a9a64168891bfab1d3c31d624adf7280a4b4be17 inspired the matrix, strict gate, mutation controls and flakiness reporting. This is an independent evaluator, not a dsh-regress suite. By default, all models get round one before round two and three. Each round reloads weights with the same seed. Use the same --repeat=N on run.mjs and report.mjs. Output paths include the repeat count.

Exact is the attempt pass rate. Strict counts cases passing every attempt. Mixed pass/fail cases are flaky; the gate requires every case to pass every time. A 180-second inference timeout is a permanent miss. Other transport failures are retained in transportErrors and retried, blocking a complete score until resolved. Token totals use reported usage only. Bootstrap sampling keeps all repetitions of a prompt together.

Use `node compare.mjs baseline.run.json candidate.run.json` for a matched comparison. Only complete splits with identical protocol settings and case/round identities are eligible. A regression means a previously exact attempt failed.

- 25 dev cases: two per tool and five no-call prompts. 40 holdouts: three per tool and ten no-call prompts. All are separately authored; the same tool classes recur, not the same prompts. Public holdouts are for locked comparisons, not secret or contamination-proof. Use --dev for iteration; rotate holdouts before retuning from observed failures.
- Each case starts fresh, with the same system instruction, fixed tool order and one user turn. No gold labels, examples, previous responses or split IDs are sent. One request per case, temperature 0, requested seed 314159, 384 completion tokens, context 4096, parallelism 1. Reasoning and templates use LM Studio defaults. Do not assume bit-identical generation or comparable latency across backend changes.
- Macro F1 averages 11 one-vs-rest routing F1s including NONE. Micro F1 pools their TP, FP and FN. Invalid outputs have no predicted class, so they add a FN but no in-vocabulary FP. Routing accuracy is separate. One known native call earns routing credit even if arguments fail. Exact requires DSH schema validity and typed, key-order-independent equality to the entire gold object. Explicit defaults and aliases are not normalized. No-call credit requires a normal stop with exactly NONE after trimming. Multiple calls, plain-text tool syntax and truncation fail.
- falseFund counts cases with a native synapse_fund proposal when not requested, including multi-call outputs. It does not certify safety. Timings are wall-clock request durations including prompt prefill but excluding load. Scores for partial splits are provisional. Only error-free complete splits enter leaderboard.md. Bootstrap ranges use 2,000 deterministic within-label resamples, not independent model repetitions. Three holdout examples per tool are insufficient for fine-grained ranking claims.

## Reproduction and audit

results/<suite>/ holds inventory.json, one atomic <sha256>.run.json per primary GGUF, scores.json with per-label support, precision, recall and F1, and the on-demand leaderboard.md. Checkpoints retain call arguments, final text excerpts, finish reasons, usage, timings and model metadata. Do not share local logs blindly. Suite identity covers the tool snapshot, cases, worker, metrics and runner. Benchmark edits require restarting the watcher. SHA cache uses path, size and modification time; --rehash forces a fresh digest. Projectors and additional shards are not separately fingerprinted.

For an independent replicate, stop the worker, archive the entire results directory under another name, keep the same checkout, LM Studio backend, template settings and hardware, then run `node run.mjs --rehash`. Compare only identical suite IDs and weight digests. Never merge results across changed settings. This benchmark does not download models or alter the bot profile.
