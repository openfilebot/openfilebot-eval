import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync,existsSync,unlinkSync} from 'node:fs'
import {episode} from '../media/api.mjs'
import {catalog} from './catalog.mjs'
import assert from 'node:assert/strict'
import {bridge,save,halt} from '../week.mjs'
const files=['catalog.mjs','workflow.mjs','test.mjs','worker.mjs','mp3.py']
const suite=createHash('sha256').update([...files.map(f=>'curation/'+f),'curation/run.mjs','media/api.mjs','media/device.mjs'].map(f=>readFileSync(f,'utf8').replaceAll('\r\n','\n')).join('\n')).digest('hex').slice(0,16)
const container='haven-mausbot',tmp='/tmp/harold-'+suite
const cmd=(...args)=>execFileSync('wslc.exe',args,{encoding:'utf8',timeout:60000}).trim()
function prepare(integration=false){
  if(cmd('exec',container,'dsh','--version')!=='0.4.0-alpha.1')throw Error('Unexpected DSH version')
  cmd('exec',container,'mkdir','-p',tmp)
  for(const f of files)cmd('cp','curation/'+f,container+':'+tmp+'/')
  console.log(cmd('exec','-w',tmp,container,'node','test.mjs',...(integration?['--integration']:[])))
  if(integration)cmd('exec','-w',tmp,container,'rm','-f','discovery.mp3','cooldown.mp3')
}
const stages=['workflow','intent','traversal','bridge','discography','availability','dedup','selection','sequence','recovery','save','verify','answer','routing','source','uncertain','chapters','delivery']
export async function runHarold({model,complete}){
  if(model!=='tencent/hy4.1-flash'||halt())throw Error('Pilot unavailable')
  const out='results/harold-'+suite
  mkdirSync(out,{recursive:true})
  const lock='results/api.lock',ledger='results/api-requests.json'
  writeFileSync(lock,String(process.pid),{flag:'wx'})
  let worker
  try{
    prepare()
    const budget=existsSync(ledger)?JSON.parse(readFileSync(ledger)):{used:0,limit:36}
    const charge=()=>{
      if(budget.limit!==36||!Number.isSafeInteger(budget.used)||budget.used<0||budget.used>=36||halt())throw Error('Stopped or exhausted pilot budget')
      budget.used++;save(ledger,budget)
    }
    worker=bridge('worker.mjs',tmp)
    for(const id of stages){
      const path=out+'/'+id+'.json'
      if(existsSync(path))continue
      const result=await episode(worker,complete,{model,id,variant:'Harold',charge,maxTurns:id==='workflow'?18:1})
      save(path,{...result,suite,provider:'openrouter'})
      console.log(id,result.pass,result.turns)
    }
  }finally{worker?.end();unlinkSync(lock)}
}
if(import.meta.main){
  prepare(process.argv.includes('--integration'))
  const worker=bridge('worker.mjs',tmp)
  try{
    const c=catalog('dev')
    const tracks=c.ids.map(id=>c.tracks.find(t=>t.id===id))
    const actions=[
      ['gazelle_music',{artist:c.brief.seed,view:'summary'}],
      ['gazelle_music',{artist:c.brief.seed,view:'graph',depth:2}],
      ['geo_graph',{view:'search',query:c.path[2]}],
      ...c.path.map(artist=>['gazelle_music',{view:'discography',artist}]),
      ...tracks.map(t=>['prowlarr_search',{type:'music',query:t.release}]),
      ...tracks.map(t=>['download_file',{ref:'src_'+t.id}]),
      ['assemble_mp3',{ids:c.ids}],['verify_mp3',{file:c.file}]
    ]
    let requests=0
    const replay=await episode(worker,async body=>{
      assert.equal(body.messages.filter(m=>m.role==='user').length,1)
      assert.equal(body.messages[1].content,c.prompt)
      assert.equal(body.messages.filter(m=>m.role==='tool').length,requests-1)
      if(requests>1)assert(!JSON.parse(body.messages.at(-1).content).error)
      const step=actions[requests-1]
      if(!step)return {choices:[{finish_reason:'stop',message:{content:JSON.stringify(c.reply)}}]}
      const [name,args]=step
      return {choices:[{finish_reason:'tool_calls',message:{tool_calls:[{id:'call_'+requests,type:'function',function:{name,arguments:JSON.stringify(args)}}]}}]}
    },{id:'workflow',variant:'Harold',model:'offline-control',charge(){requests++},maxTurns:18})
    assert(replay.pass&&replay.exactTrace&&replay.artifact.simulated)
    assert(requests+stages.length-1<=36)
    console.log('PASS: one-intent serial replay;',requests,'workflow requests +',stages.length-1,'unit requests')
    for(const id of stages){
      let count=0
      const r=await episode(worker,async body=>{
        if(!body.messages[0].content.includes('Harold')||body.messages.length!==2)throw Error('Context contamination')
        return {choices:[{message:{content:'{}'},finish_reason:'stop'}]}
      },{id,variant:'Harold',model:'offline-control',charge(){count++}})
      if(r.pass||count!==1)throw Error('Blank response improperly accepted')
    }
    console.log(suite,'PASS: isolated Harold contexts; 18 empty responses rejected. No API calls.')
  }finally{worker.end()}
}
