import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,rmSync,writeFileSync,symlinkSync} from 'node:fs'
import {admission,aggregate,cutoff} from './hy-once.mjs'
const root=mkdtempSync('/tmp/ofb-admission-')
const dir=root+'/private',repo=root+'/shared',id='a'.repeat(64)
const signal=repo+'/results/hy-ready-'+id
let now=cutoff-1
try{
  mkdirSync(dir)
  mkdirSync(repo+'/results/local',{recursive:true})
  const gate=admission(dir,repo,id,()=>now)
  const reject=()=>assert.throws(()=>gate.claim())
  reject()
  writeFileSync(repo+'/CAMPAIGN_STOP','')
  writeFileSync(dir+'/armed',id)
  reject()
  writeFileSync(signal,'local-complete:'+'b'.repeat(64))
  reject()
  rmSync(signal)
  symlinkSync(dir+'/armed',signal)
  reject()
  rmSync(signal)
  writeFileSync(signal,'local-complete:'+id)
  for(const p of [dir+'/CAMPAIGN_STOP',repo+'/LOCAL_STOP',repo+'/results/local/queue.lock',dir+'/results']){
    writeFileSync(p,'')
    reject()
    rmSync(p)
  }
  now=cutoff
  reject()
  now--
  gate.claim()
  assert.equal(gate.stopped(),false)
  reject()
  writeFileSync(repo+'/LOCAL_STOP','')
  assert.equal(gate.stopped(),true)
  rmSync(repo+'/LOCAL_STOP')
  rmSync(signal)
  assert.equal(gate.stopped(),true)
  const counts={tested:10,passed:6,interrupted:1,extra:'private'}
  const report=aggregate({steps:counts,workflow:{...counts,tested:6},rows:['private']})
  assert.ok(!JSON.stringify(report).includes('private'))
  assert.throws(()=>aggregate({steps:counts,workflow:counts}))
  console.log('PASS: digest, stops, lock, cutoff, replay, revocation, aggregate allowlist')
}finally{rmSync(root,{recursive:true,force:true})}
