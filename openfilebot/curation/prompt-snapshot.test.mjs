// Run from Windows. No model requests, no task execution.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {prepare,root,snapshot,suites} from './prompt-snapshot.mjs'

assert.equal(prepare(),snapshot)
const source=p=>readFileSync(p,'utf8').replaceAll('\r\n','\n')
for(const name of ['music.mjs','music.json','capabilities.mjs','coverage.mjs','interpret.mjs','transport.mjs']){
  assert.equal(source('curation/'+name),source(root+'/curation/'+name),'Host code drift: '+name)
}
const guard='/repo/openfilebot/curation/prompt-guard.mjs'
const check=(args,cwd='/repo/openfilebot/'+root)=>spawnSync('wslc.exe',
  ['exec','-w',cwd,'openfilebot-eval-dev','node',...args],{encoding:'utf8'})
for(const [id,args] of [[suites.baseline,['--check-baseline']],[suites.candidate,[]]]){
  const r=check([guard,...args])
  assert.equal(r.status,0,r.stderr)
  assert.equal(r.stdout.trim(),'Verified '+id)
}
const preload=check(['--import',guard,'--input-type=module','-e',
  "import {scoreDir} from './curation/native.mjs';console.log(scoreDir)"])
assert.equal(preload.status,0,preload.stderr)
assert.equal(preload.stdout.trim(),'results/native-'+suites.candidate)
const wrong=check(['--import',guard,'-e','process.exit(0)'],'/repo/openfilebot')
assert.notEqual(wrong.status,0)
assert.match(wrong.stderr,/Invalid prompt snapshot/)
console.log('PASS: original suite, isolated candidate, worker preload and wrong directory refusal')
