#!/bin/bash
# Operator ONLY, in a separate private runtime. No credential in the waiting process.
set -euo pipefail
umask 077
[[ $# == 1 && $1 =~ ^[a-f0-9]{64}$ ]] || exit 1
cd "/data/ofb-hy-${1:0:12}"
repo=/repo/openfilebot
signal="$repo/results/hy-ready-$1"
[[ ! -e spent && ! -e results && ! -e armed && ! -e "$signal" && -f CAMPAIGN_STOP ]]
node -e 'const s=require("./snapshot.json"), v=require("./verified.json");
  if(s.digest!==process.argv[1]||v.snapshot!==s.digest||!v.persona||!s.hashes["curation/hy-once.mjs"])process.exit(1)' "$1"
set -C
printf %s "$1" > armed
# Only the operator's explicit arming action retires this private staging stop.
mv -n CAMPAIGN_STOP staging-stop.saved
echo 'Armed for one local-completion signal. Ctrl+C cancels.'
while [[ ! -e "$signal" ]]; do
  [[ -f "$repo/CAMPAIGN_STOP" && ! -e "$repo/LOCAL_STOP" && ! -e CAMPAIGN_STOP && -f armed ]]
  (( $(date +%s) < $(date -d '2027-01-04T23:39:00-05:00' +%s) ))
  sleep 5
done
exec /usr/bin/env -i HOME=/tmp PATH=/usr/local/bin:/usr/bin:/bin node --env-file=/run/private/hy.env curation/hy-once.mjs
