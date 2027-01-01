// Offline only. No OpenAI client instance, credentials, provider or campaign results.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,existsSync,rmSync,writeFileSync} from 'node:fs'
import {sequence} from './hy.mjs'
import {registry,harold} from './native-tools.mjs'
import {project} from './music-projection.mjs'
import {createHash} from 'node:crypto'
import {save} from './runtime.mjs'
const json=p=>JSON.parse(readFileSync(p,'utf8'))
assert.ok(existsSync('CAMPAIGN_STOP')&&!existsSync('results'))
const projected=project(harold)
assert.throws(()=>project({...harold,domainMdPath:null}),/Unpinned/)
const clean={PATH:'/usr/local/bin:/usr/bin:/bin',HOME:'/tmp',DSH_TELEMETRY_DISABLED:'1'}
// A missing override must never silently evaluate the installed persona.
assert.throws(()=>execFileSync(process.execPath,['--input-type=module','-e',
  "import './curation/native.mjs'"],{env:clean,stdio:'pipe'}),/Unpinned music playbook/)
const staged=execFileSync(process.execPath,['--input-type=module','-e',
  "import {scoreDir} from './curation/native.mjs';console.log(scoreDir)"],{
  env:{...clean,HAROLD_BOT_MD:harold.botMdPath},encoding:'utf8'})
const api=await registry('/nonexistent')
for(const name of ['acquisition','chaptering']){
  const text=readFileSync('playbooks/music/skills/'+name+'/SKILL.md','utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/,'').trim()
  const result=await api.call('skill',{name})
  assert.ok(!result.error&&result.text.includes(text))
}
const root=mkdtempSync('/tmp/hy-offline-')
try{
  let requests=0,inFlight=false
  const client={chat:{completions:{create:async(input,{signal})=>{
    assert.ok(!signal.aborted&&!inFlight)
    inFlight=true
    assert.equal(input.model,'tencent/hy4.1-flash')
    assert.ok(input.messages.some(m=>m.role==='system'&&m.content.includes(projected)&&
      m.content.includes('Do not publish, sign, upload or spend funds.')))
    assert.ok(input.tools.some(t=>t.function.name==='prowlarr_search'))
    assert.ok(!input.messages.some(m=>m.hostEvent))
    requests++
    const call=requests===1
    if(requests===2)assert.ok(input.messages.some(m=>m.role==='tool'&&m.content.includes('Orpheus')))
    inFlight=false
    return {choices:[{finish_reason:call?'tool_calls':'stop',message:call?
      {content:null,tool_calls:[{id:'fixture1',type:'function',function:{name:'prowlarr_indexers',arguments:'{}'}}]}:
      {content:requests===2?'Orpheus':'No'}}],usage:{completion_tokens:2}}
  }}}}
  await assert.rejects(sequence(root,client,()=>true),/Stopped/)
  writeFileSync(root+'/api.lock','occupied',{flag:'wx'})
  await assert.rejects(sequence(root,client,()=>false),/EEXIST/)
  assert.equal(requests,0)
  rmSync(root+'/api.lock')
  await assert.rejects(sequence(root,client,()=>requests===2),/Stopped/)
  assert.equal(json(root+'/scorecard.json').steps.passed,1)
  const report=await sequence(root,client,()=>false)
  assert.equal(report.steps.tested,11)
  assert.equal(report.workflow.tested,7)
  assert.ok(report.rows.slice(0,11).every(r=>r.group==='steps'))
  assert.equal(requests,19)
  assert.equal(json(root+'/api-requests.json').used,requests)
  await sequence(root,client,()=>false)
  assert.equal(requests,19)
  assert.ok(!existsSync(root+'/api.lock')&&!existsSync('results'))
  let n=0
  const tail=root+'/remaining'
  const scripted={chat:{completions:{create:async()=>({
    choices:[++n<=32?{finish_reason:'tool_calls',message:{content:null,tool_calls:[
      {id:'turn'+n,type:'function',function:{name:'skill',arguments:'{"name":"chaptering"}'}}
    ]}}:{finish_reason:'stop',message:{content:'No'}}],usage:{completion_tokens:2}
  })}}}
  const resumed=await sequence(tail,scripted,()=>false)
  assert.deepEqual(resumed.steps,{tested:1,interrupted:1,passed:0,total:2})
  assert.equal(resumed.workflow.tested,7)
  assert.equal(resumed.rows[0].pass,null)
  assert.deepEqual(resumed.rows[0].turnSummary,{responses:32,calls:32,skill:32,shell:0,other:0,
    malformed:0,repeatedCalls:31,longestIdenticalBatch:32})
  assert.equal(resumed.rows[1].turnSummary,undefined)
  await sequence(tail,scripted,()=>false)
  assert.equal(n,40)
  console.log('PASS: continuation only, 32-turn interruption unscored, eight later verdicts, no replay')
  const {snapshot,model,native,suite}=report
  assert.equal(staged.trim(),'results/native-'+native)
  save('verified.json',{snapshot,model,native,suite,persona:createHash('sha256').update(harold.soul).digest('hex')})
  console.log('PASS: pinned baseline, loaded skills, 11 + 7 offline, stop, lock, checkpoint and replay guards')
}finally{rmSync(root,{recursive:true,force:true})}
