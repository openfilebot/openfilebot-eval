# OpenFileBot Eval

The active benchmark is in [openfilebot/](openfilebot/README.md). Run commands there, not at the repository root.

    cd openfilebot
    node run.mjs --test
    node week.mjs --test
    node media/replay.test.mjs --prepared
    node media/report.mjs

Local model inference is paused. The bounded offline campaign runs via openfilebot/week.ps1. See openfilebot/CAMPAIGN.md for target outcomes and limitations.

[openmausbot/](openmausbot/README.md) is on hold. There is no shared prompt layer, suite discovery across folders, or GUI evaluation in the active job.
