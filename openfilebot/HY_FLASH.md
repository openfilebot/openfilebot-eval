# HY4.1 Flash: isolated music comparison

This manual run uses `tencent/hy4.1-flash` via OpenRouter. It does not share results, locks or SDK configuration files with the historical baseline. The automation must not launch it. The original repository stop flag stays in place.

## Interrupted run: use this continuation only

The original snapshot stopped at 66 requests after eight verdicts (seven passes). Chaptering reached its 32-turn ceiling and is unscored. Do not restart that directory. The new snapshot differs only in hy.mjs and hy.test.mjs. Its operator-only continuation checks the previous scorecard, state, lock and request count, skips the first nine cases and stores the two verification cases and seven workflows in its own results/remaining directory. It never imports prior answers. Only explicit turn ceilings are checkpointed as interruptions; other errors still halt the run.

~~~powershell
wslc exec -d --env-file "C:\Users\david\Documents\openrouter.txt" -w /data/ofb-hy-f3462f341352 openfilebot-eval-dev sh -c 'mv CAMPAIGN_STOP OPERATOR_ARMED && exec node curation/hy.mjs --continue > evaluation.log 2>&1'
~~~

Use the same working directory with `node curation/hy.mjs --status` to check the continuation. Its counts exclude the original eight verdicts and one interruption. Do not use --run for this recovery.

## Original snapshot (historical instructions only)

The Windows preparation command `node curation/hy-prepare.mjs` stages Git blobs, installs the locked SDK from the offline npm cache and prints the isolated directory. It refuses active or previously used directories. The prepared directory for this revision is `/data/ofb-hy-01ae78b33692`. Rebuilding a different runner produces a different path. Do not use the previous campaign directory.

- Historical evaluator: `6e8ff60597c64833775b1baf4a08769df5fe8a6d`. Offline preflight reconstructs baseline suite `a6138bf0aa966c88` without opening historical records.
- Music playbook: `ac9cf985f72ae073d3ee8aa427559a6b3c5202bd`. New workflow suite: `4b27381f0c247461`.
- Step controls: `427e8f99ec7b21fa9cfee12579577e64fa5c38f8`. New independent suite: `steps-dev-59ffd447dc35e597`.

Run offline verification only on a stopped snapshot before any campaign results exist. These commands do not make model requests:

~~~powershell
$dir = '/data/ofb-hy-01ae78b33692'
wslc exec -w $dir openfilebot-eval-dev node curation/hy.test.mjs
wslc exec -w $dir openfilebot-eval-dev node --import ./curation/hy.mjs curation/steps.test.mjs
~~~

## Manual paid launch

Offline diagnostic revision: newly staged snapshots record `turnSummary` only on turn-limit interruptions. It counts responses, requested calls by broad type, malformed name/argument shapes, repeats of the same tool name and literal argument string, and the longest consecutive run of identical ordered valid batches. IDs are ignored. A repeat can be legitimate; these counts do not prove execution, success or progress. The ceiling and strict checks are unchanged. Earlier checkpoints have no such evidence; do not impute zeros. Staging this observer does not update the pinned production prompts or authorize inference.

Use the same operator-managed OpenRouter SDK configuration as before. Do not paste credentials into commands, logs or the repository. From PowerShell, the following explicitly arms **only this isolated snapshot** and starts paid requests. Keep the terminal open. Use the second line only for the first launch.

~~~powershell
$dir = '/data/ofb-hy-01ae78b33692'
wslc exec -w $dir openfilebot-eval-dev mv CAMPAIGN_STOP OPERATOR_ARMED
if ($LASTEXITCODE -eq 0) { wslc exec -w $dir openfilebot-eval-dev node curation/hy.mjs --run }
~~~

The 11 independent steps run first. The seven historical tasks follow in exhaustive order without screening. Requests are sequential, with a one-hour response allowance, no automatic HTTP retries and no added spending limit. Use provider-side cost controls. The January 4, 2027 23:39 Eastern cutoff, repository LOCAL_STOP and local queue lock block requests.

Check counts from another PowerShell terminal, or stop the isolated run:

~~~powershell
$dir = '/data/ofb-hy-01ae78b33692'
wslc exec -w $dir openfilebot-eval-dev node curation/hy.mjs --status
# Only if stopping:
wslc exec -w $dir openfilebot-eval-dev touch CAMPAIGN_STOP
~~~

Checkpoints are in `results/steps` and `results/workflow`. The combined `results/scorecard.json` keeps denominators separate. A completed checkpoint is never submitted again. If an interruption leaves the state running without a worker, do not delete the lock or retry automatically. Review the interruption first. No completed answer means no verdict for that case.

Compare only the seven workflow verdicts with the previous 3/7. The independent cases have no historical HY baseline; do not report a combined 18-task improvement. Neither suite is a holdout. Synapse and live publication are outside this run.
