# OpenFileBot music evaluation

The Harold pilot runs inside the existing `haven-mausbot` WSLC container. It tests a subset of installed DSH plugins with controlled service backends. It is not a full ACP session, a creativity benchmark, or a validated model ranking.

## Offline checks

From this directory in Windows PowerShell:

```powershell
.\install-haven.ps1
wslc exec -w /data/openfilebot-eval haven-mausbot node curation/observe.mjs
```

The installer deploys tracked curation sources, installs the locked SDK dependency and runs transport and audio controls. It never clears `CAMPAIGN_STOP` or starts inference. The observer reads local state. The optional native download regression runs against the installed plugin registry:

```powershell
Get-Content -Raw curation/cc-native.test.mjs | wslc exec -i -w /opt/stack/dsh-tool-gazelle haven-mausbot node --input-type=module -
```

## Scope

- **Cases:** routing, acquisition, local assembly, catalog browse, and a separate unassisted workflow. Each gets a fresh conversation and workspace. The adaptive policy skips the workflow if routing, acquisition and assembly all fail. Untested autonomy is null.
- **Tools:** the registry exposes installed Gazelle, Prowlarr, download and foreground Bash definitions. Search, transfer and the host notification use fixture data. FFmpeg, FFprobe and Mutagen run on generated local signals inside a restricted workspace. No music is downloaded or published.
- **Results:** the runner records tool names, ordering, exit codes, checks and usage under `results/native-<digest>`. The local stop flag, campaign end date, atomic writes and usage accounting live in `curation/runtime.mjs`. Keep the workload stopped during deployment.
- **Reproducibility:** the native digest includes source, schemas, plugin versions, skill and lockfile. The historical corpus fingerprint is retained for provenance only. Do not combine historical scores with native results.

## Known grading limitations

Keep live evaluation stopped pending grader repairs. Offline counterexamples showed false credit for contradictory final answers, loose album matching, attempted forbidden downloads and printed verification text. A real programmatic chapter check was rejected because its output omitted the titles. The current controls test the pipeline, not the absence of these defects. A passing replay is not a model score.
