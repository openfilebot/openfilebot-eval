# One-shot HY4.1 comparison

Do not arm the development container. Computer and the Windows user share access to it.
An arm file, environment file or separate directory under that same authority is not isolation.

## Operator setup

Use a separate local security principal with a private runtime inaccessible to Computer.
Verify that Computer cannot enter that runtime, read its files or inspect its processes.
Use the same pinned eval image and private dependencies. Share only the stop and signal
directory tree at /repo/openfilebot, read-only to the runner. Never execute code from it.
Keep /data private. The operator must review the launcher, runtime and complete snapshot
against the agreed hashes before arming. Do not accept mutable code or dependencies from
the development account after approval. A self-reported hash is not a trust boundary.

Stage the frozen music SHA with node curation/hy-prepare.mjs SHA on the development
host. Transfer only the reviewed snapshot to the same absolute private path. Run
node curation/hy.test.mjs there offline with the private staging stop in place and
no credentials. Confirm the candidate persona and suite match the local pass.
The user alone provisions /run/private/hy.env (mode 0600, private runtime only)
with OPENAI_API_KEY for the fixed OpenRouter endpoint. Do not give the key to
Computer or put it in the shared tree. Verify tool isolation before proceeding.

From the private operator console only, with the reviewed script installed privately:

    bash /opt/operator/hy-arm.sh FULL_APPROVED_SNAPSHOT_DIGEST

The operator must arm before the signal exists. This explicitly retires only the
private staging stop. Never remove the shared CAMPAIGN_STOP. No retries or rearming.
Stop by creating LOCAL_STOP in the shared root or CAMPAIGN_STOP in the private snapshot.

## Computer handoff

Only after user confirmation of private isolation and arming, verify the frozen local
comparison is complete, no active worker or lock, no cancellation and enough time left.
Publish results/hy-ready-DIGEST atomically, ASCII local-complete:DIGEST without newline.
This is a trusted completion attestation, not independent proof of scores. No other
parameters are accepted. Removing the signal cancels the run. The runner consumes
its private permit before client construction. It never resumes a failed attempt.
Return only aggregate.json through an operator-controlled channel; never share
stdout, stderr, raw checkpoints, credentials or the private runtime with Computer.
No verified isolation or no first pass means no signal and no paid run.
