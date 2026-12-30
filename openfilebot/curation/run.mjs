import {execFileSync} from 'node:child_process'
import {createHash,randomBytes} from 'node:crypto'
import {revision,validationKey,inventory,publicCase} from './dataset.mjs'
import {readFileSync,writeFileSync,mkdirSync,existsSync,unlinkSync} from 'node:fs'
import {episode} from '../media/api.mjs'
import {catalog} from './catalog.mjs'
import {segments,limits,compareLevels} from './segments.mjs'
import {ladder,ladderPlan,ladderReport} from './ladder.mjs'
import {dimensions} from './dimensions.mjs'
import {allCases,cost,reserve,screen} from './adaptive.mjs'
import assert from 'node:assert/strict'
import {bridge,save,halt} from '../week.mjs'
const files=['catalog.mjs','dataset.mjs','corpus.test.mjs','listener.mjs','listener.test.mjs','workflow.mjs','segments.mjs','ladder.mjs','ladder.test.mjs','dimensions.mjs','test.mjs','worker.mjs','mp3.py','package.json','package-lock.json']
const suite=createHash('sha256').update([...files.map(f=>'curation/'+f),'curation/adaptive.mjs','curation/run.mjs','media/api.mjs','media/device.mjs'].map(f=>readFileSync(f,'utf8').replaceAll('\r\n','\n')).join('\n')).digest('hex').slice(0,16)
const native=process.platform==='linux'
export const scoreDir='results/harold-'+suite
const container='haven-mausbot',tmp=native?'curation':'/tmp/harold-'+suite
const cmd=(...args)=>execFileSync('wslc.exe',args,{encoding:'utf8',timeout:60000}).trim()
function prepare(integration=false,setup=false){
  if(native){
    const env={PATH:process.env.PATH,HOME:process.env.HOME,LANG:'C.UTF-8'}
    if(execFileSync('dsh',['--version'],{encoding:'utf8',env}).trim()!=='0.4.1-alpha.1')throw Error('DSH version mismatch')
    const opts={cwd:tmp,encoding:'utf8',stdio:['ignore','inherit','inherit'],env}
    if(setup)execFileSync('npm',['ci','--ignore-scripts','--no-audit','--no-fund'],opts)
    execFileSync(process.execPath,['test.mjs',...(integration?['--integration']:[])],opts)
    if(integration)for(const f of ['discovery.mp3','cooldown.mp3'])if(existsSync(tmp+'/'+f))unlinkSync(tmp+'/'+f)
    return
  }
  cmd('exec',container,'mkdir','-p',tmp)
  for(const f of files)cmd('cp','curation/'+f,container+':'+tmp+'/')
  if(setup)cmd('exec','-w',tmp,container,'npm','ci','--ignore-scripts','--no-audit','--no-fund')
  else try{cmd('exec','-w',tmp,container,'test','-f','node_modules/@deepseek-ai/dsh-tools/package.json')}
  catch{throw Error('Initialize this suite first: node curation/run.mjs --setup')}
  console.log(cmd('exec','-w',tmp,container,'node','test.mjs',...(integration?['--integration']:[])))
  if(integration)cmd('exec','-w',tmp,container,'rm','-f','discovery.mp3','cooldown.mp3')
}
const stages=['workflow','intent','traversal','bridge','discography','availability','dedup','selection','sequence','recovery','acquire','save','verify','answer','routing','source','uncertain','chapters','delivery']
function retrieval(rows){
  const ids=['traversal','discography','availability','dedup']
  const observed=rows.filter(r=>ids.includes(r.id))
  const sum=k=>observed.reduce((n,r)=>n+r.diagnostics[k],0)
  const tested=observed.length
  return {tested,total:ids.length,missing:ids.filter(id=>!observed.some(r=>r.id===id)),
    macroF1:tested?sum('f1')/tested:null,
    microF1:tested?2*sum('hits')/(sum('predictedCount')+sum('expectedCount')):null}
}
function report(rows){
  const workflow=rows.find(r=>r.id==='workflow')
  const isolated=rows.filter(r=>r.id!=='workflow'&&stages.includes(r.id))
  const middle=rows.filter(r=>segments.includes(r.id))
  return {suite,model:rows[0].model,split:rows[0].split,dshTools:rows[0].dshTools,
    corpus:rows[0].caseKey?{revision,cases:rows.map(r=>r.caseKey)}:null,
    coverage:{tested:rows.length,total:allCases.length},retrieval:retrieval(isolated),
    autonomous:workflow?{pass:workflow.pass,reason:workflow.reason,progress:workflow.progress,exactTrace:workflow.exactTrace,
      toolOrder:workflow.trace.map(t=>t.name),firstRejectedCall:workflow.progress?.firstToolError??null,
      listenerVersion:workflow.listenerVersion,checks:workflow.checks,failedChecks:workflow.failedChecks}:null,
    comparisons:compareLevels(rows),ladders:ladderReport(rows),dimensions:dimensions(rows),
    intermediate:{tested:middle.length,passed:middle.filter(r=>r.pass).length,
      stages:Object.fromEntries(middle.map(r=>[r.id,{pass:r.pass,reason:r.reason,turns:r.turns,calls:r.trace.length,
        checks:r.checks,failedChecks:r.failedChecks,firstToolError:r.firstToolError}]))},
    isolated:{passed:isolated.filter(r=>r.pass).length,tested:isolated.length,
      stages:Object.fromEntries(isolated.map(r=>[r.id,{pass:r.pass,reason:r.reason,...r.diagnostics}]))},
    untested:[...stages,...segments,...Object.keys(ladder)].filter(id=>!rows.some(r=>r.id===id))}
}
export async function runHarold({model,complete,segmentsOnly=false,ladderKey,mode=segmentsOnly||ladderKey!==undefined?'pilot':'adaptive'}){
  if(model!=='tencent/hy4.1-flash'||halt())throw Error('Pilot unavailable')
  if(!['adaptive','exhaustive','pilot'].includes(mode)||(segmentsOnly&&ladderKey!==undefined)||
    (mode!=='pilot'&&(segmentsOnly||ladderKey!==undefined)))throw Error('Choose one pilot mode')
  const plan=ladderKey!==undefined?ladderPlan(ladderKey):segmentsOnly?segments:stages
  const out=scoreDir
  mkdirSync(out,{recursive:true})
  const lock='results/api.lock',ledger='results/api-requests.json'
  writeFileSync(lock,String(process.pid),{flag:'wx'})
  let worker
  try{
    prepare()
    const budget=existsSync(ledger)?JSON.parse(readFileSync(ledger)):{used:0}
    if(!Number.isSafeInteger(budget.used)||budget.used<0)throw Error('Invalid request ledger')
    const charge=()=>{
      if(halt())throw Error('Campaign stopped')
      return reserve(budget,b=>save(ledger,b))
    }
    worker=bridge('worker.mjs',tmp)
    const rows=allCases.filter(id=>existsSync(out+'/'+id+'.json')).map(id=>{
      const r=JSON.parse(readFileSync(out+'/'+id+'.json'))
      if(r.id!==id||r.suite!==suite||r.model!==model||r.split!=='validation'||r.caseKey!==validationKey(id)||r.provider!=='openrouter'||r.variant!=='Harold')throw Error('Checkpoint identity mismatch')
      return r
    })
    const execute=async(id,maxTurns)=>{
      const r=await episode(worker,complete,{model,id,variant:'Harold',charge,maxTurns,caseKey:validationKey(id)})
      if(r.split!=='validation'||r.caseKey!==validationKey(id))throw Error('Worker case mismatch')
      if(r.reason==='timeout')throw Error('Timed out; unscored')
      if(r.reason==='truncated'){
        save(out+'/incomplete-'+id+'.json',{id,suite,model,reason:r.reason,turns:r.turns,usage:r.usage})
        throw Object.assign(Error('Completion limit reached; unscored'),{code:'truncated'})
      }
      return {...r,suite,provider:'openrouter'}
    }
    const path=out+'/screening.json'
    const incompatible=existsSync(path)&&JSON.parse(readFileSync(path)).status==='incompatible'
    if(incompatible)throw Error('Candidate previously reported incompatible tool support')
    if(mode!=='pilot'){
      const result=await screen({rows,mode,execute,
        saveCase:r=>save(out+'/'+r.id+'.json',r),
        checkpoint:state=>{
          save(path,{suite,model,...state})
          if(rows.length)save(out+'/scorecard.json',{...report(rows),screening:state})
        }})
      console.log(mode,result.status,'tested',rows.length,'skipped',result.skipped.length,'deferred',result.pending.length)
      return result
    }
    const pending=plan.filter(id=>!rows.some(r=>r.id===id))
    for(const id of pending){
      const path=out+'/'+id+'.json'
      const result=await execute(id,cost(id))
      save(path,result)
      console.log(id,result.pass,result.turns)
      rows.push(JSON.parse(readFileSync(path)))
      save(out+'/scorecard.json',report(rows))
    }
  }finally{worker?.end();unlinkSync(lock)}
}
if(import.meta.main){
  await import('./adaptive.test.mjs')
  prepare(process.argv.includes('--integration'),process.argv.includes('--setup'))
  const checkCorpus=seed=>JSON.parse(execFileSync(native?process.execPath:'wslc.exe',
    native?['curation/corpus.test.mjs']:['exec','-i','-w',tmp,container,'node','corpus.test.mjs'],
    {input:seed,encoding:'utf8',timeout:90000}))
  const audit=checkCorpus('0'.repeat(64))
  console.log('Public rehearsal, not blind data:',audit.checks,audit.baselines.combined)
  if(process.argv.includes('--freeze')){
    const dir='results/'+revision
    mkdirSync(dir,{recursive:true})
    const seedFile=dir+'/blind.seed',summary=dir+'/audit.json'
    const pin='curation/'+revision+'.sha256'
    if(!existsSync(seedFile)){
      if(existsSync(summary)||existsSync(pin))throw Error('Restore original blind seed; refusing regeneration')
      writeFileSync(seedFile,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})
    }
    const locked=checkCorpus(readFileSync(seedFile,'utf8'))
    if(existsSync(pin))assert.equal(locked.commitment,readFileSync(pin,'utf8').trim(),'Corpus fingerprint mismatch')
    if(existsSync(summary))assert.deepEqual(locked,JSON.parse(readFileSync(summary)),'Frozen dataset changed')
    else writeFileSync(summary,JSON.stringify(locked,null,2)+'\n',{flag:'wx'})
    console.log('Locked corpus:',JSON.stringify(locked))
  }
  const worker=bridge('worker.mjs',tmp)
  try{
    const scratch={used:0},completed=[],checkpoints=[]
    let actualRequests=0
    const simulate=rows=>screen({mode:'adaptive',rows,
      execute:(id,maxTurns)=>episode(worker,async()=>{
        actualRequests++
        return {choices:[{finish_reason:'stop',message:{content:' '.repeat(20000)+'{}'}}],usage:{completion_tokens:5000}}
      },{model:'offline-control',id,caseKey:validationKey(id),maxTurns,variant:'Harold',charge:()=>reserve(scratch,()=>{})}),
      saveCase:r=>completed.push(JSON.stringify(r)),checkpoint:s=>checkpoints.push(JSON.stringify(s))})
    const stopped=await simulate([])
    assert.equal(stopped.status,'eliminated')
    assert.equal(actualRequests,14)
    assert.equal(scratch.used,14)
    assert.equal(scratch.outputUsed,70000)
    const restored=completed.map(s=>JSON.parse(s))
    assert(restored.every(r=>r.split==='validation'&&r.caseKey===validationKey(r.id)))
    assert.throws(()=>publicCase(inventory('blind')[0].key,'traversal'))
    for(const id of allCases)assert.equal(publicCase(validationKey(id),id).split,'validation')
    const resumed=await simulate([...restored])
    assert.deepEqual(stopped,resumed)
    assert.equal(actualRequests,14)
    assert.equal(report(restored).untested.length,25)
    assert.equal(report(restored).autonomous,null)
    assert.equal(JSON.parse(checkpoints.at(-1)).skipped.length,25)
    console.log('PASS: WSLC adaptive all-empty candidate: 14 mock requests, 25 skipped cases, zero redispatches on resume')
    const key=validationKey('workflow')
    const active=await episode(worker,async body=>{
      assert.equal(body.messages.length,2)
      assert.equal(body.messages[1].content,'Save me something new for the ride home.')
      assert(!/JSON|deep cut|four tracks|three links|tool calls|Gazelle/i.test(body.messages[0].content))
      return {choices:[{finish_reason:'stop',message:{content:'Saved it.'}}]}
    },{id:'workflow',caseKey:key,variant:'Harold',model:'offline-control',charge(){}})
    assert.equal(active.listenerVersion,'listener-1')
    assert(!active.pass&&!active.checks.readback)
    console.log('PASS: active validation listener prompt, no false save credit')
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
    const success=report([replay]).dimensions
    assert.equal(success.autonomy.mean,1)
    assert.equal(success.adaptability.mean,null)
    assert.equal(success.efficiency.cases.workflow.calls,17)
    assert(!('ms' in replay))
    assert.deepEqual(report([{...replay,ms:9999999}]).dimensions,success)
    assert.equal(success.efficiency.cases.workflow.tokens,null)
    assert(requests+stages.length-1<=36)
    console.log('PASS: one-intent serial replay;',requests,'workflow requests +',stages.length-1,'unit requests')
    const rows=[]
    for(const id of stages){
      let count=0
      const r=await episode(worker,async body=>{
        if(!body.messages[0].content.includes('Harold')||body.messages.length!==2)throw Error('Context contamination')
        if(id==='sequence')return {choices:[{message:{content:JSON.stringify({ids:c.ids})},finish_reason:'stop'}]}
        if(id==='acquire'||id==='save'){
          const [name,args]=actions[id==='save'?15:11]
          return {choices:[{finish_reason:'tool_calls',message:{tool_calls:[{type:'function',id:'probe',function:{name,arguments:JSON.stringify(args)}}]}}]}
        }
        return {choices:[{message:{content:'{}'},finish_reason:'stop'}]}
      },{id,variant:'Harold',model:'offline-control',charge(){count++}})
      assert.equal(r.pass,['sequence','acquire','save'].includes(id),id)
      assert.equal(count,1)
      rows.push(r)
    }
    const score=report(rows)
    assert(!score.autonomous.pass&&score.autonomous.progress.tracksSeen===0)
    assert.equal(score.isolated.tested,18)
    assert.equal(score.isolated.passed,3)
    assert.equal(score.retrieval.tested,4)
    assert.equal(score.retrieval.microF1,0)
    assert.equal(report(rows.slice(0,1)).retrieval.macroF1,null)
    const partial=retrieval([{id:'traversal',diagnostics:{hits:1,predictedCount:1,expectedCount:1,f1:1}},
      {id:'dedup',diagnostics:{hits:0,predictedCount:0,expectedCount:4,f1:0}}])
    assert.equal(partial.microF1,1/3)
    assert.equal(partial.macroF1,0.5)
    assert.equal(partial.missing.length,2)
    assert.equal(report(rows.slice(0,1)).untested.length,38)
    const search=t=>['prowlarr_search',{type:'music',query:t.release}]
    const plans={
      discover:[actions.slice(1,7),{path:c.path,ids:c.ids}],
      curate:[[['shortlist',{ids:c.ids.toReversed()}]],{ids:c.ids,seconds:960}],
      replace:[[search(c.tracks[7]),search(c.tracks[3]),['download_file',{ref:'src_'+c.tracks[3].id}]],{requested:c.tracks[7].id,acquired:c.tracks[3].id}],
      deliver:[actions.slice(-2),{file:c.file,ids:c.ids,seconds:960,verified:true}]
    }
    for(const id of segments){
      const [steps,reply]=plans[id]
      let index=0
      const r=await episode(worker,async body=>{
        assert.equal(body.messages.filter(m=>m.role==='user').length,1)
        assert.equal(body.messages.filter(m=>m.role==='tool').length,index)
        const step=steps[index++]
        if(!step)return {choices:[{finish_reason:'stop',message:{content:JSON.stringify(reply)}}]}
        const [name,args]=step
        assert(body.tools.some(t=>t.function.name===name))
        return {choices:[{finish_reason:'tool_calls',message:{tool_calls:[{type:'function',id:'mid_'+index,function:{name,arguments:JSON.stringify(args)}}]}}]}
      },{id,variant:'Harold',model:'offline-control',charge(){},maxTurns:limits[id]})
      assert(r.pass,JSON.stringify(r))
      rows.push(r)
    }
    const full=report(rows)
    assert.equal(full.intermediate.passed,4)
    assert.equal(full.comparisons.curate.status,'segment passed despite probe failures')
    assert.equal(score.comparisons.curate.status,'incomplete')
    assert.equal(compareLevels([{id:'curate',pass:false},...['selection','sequence','dedup'].map(id=>({id,pass:true}))]).curate.status,'segment failed despite passing probes')
    assert.equal(full.isolated.passed,3)
    assert(!full.autonomous.pass&&full.untested.length===16)
    for(const id of Object.keys(ladder)){
      const r=await episode(worker,async body=>{
        assert.equal(body.messages.length,2)
        assert(body.tools.length>0)
        return {choices:[{finish_reason:'stop',message:{content:'{}'}}]}
      },{id,variant:'Harold',model:'offline-control',charge(){},maxTurns:ladder[id].turns})
      assert(!r.pass&&r.failedChecks.length>0,id)
      rows.push(r)
    }
    const matrix=report(rows)
    assert.equal(matrix.untested.length,0)
    assert.equal(matrix.isolated.tested,18)
    assert.equal(matrix.intermediate.tested,4)
    const axes=matrix.dimensions
    assert.equal(Object.keys(axes).length,10)
    assert(Object.values(axes).every(axis=>axis.n>0))
    assert.equal(axes.autonomy.n,1)
    assert.equal(axes.autonomy.mean,0)
    assert.equal(axes.efficiency.n,7)
    assert(!axes.efficiency.cases.workflow)
    assert.equal(axes.adaptability.cases.replace.score,1)
    assert.equal(axes.grounding.byCategory.deliver.n,3)
    assert.equal(axes.grounding.cases.deliver.score,1)
    assert.equal(axes.context.cases.deliver.score,1)
    assert.equal(axes.creativity.byCategory.curate.n,1)
    console.log('PASS: ten evidence dimensions; no autonomy credit from assisted cases or efficiency credit from failures')
    assert(Object.values(matrix.ladders).every(x=>x.tested===4&&x.passed===0))
    console.log('PASS: WSLC worker isolated all 16 ladder cases and rejected empty answers')
    console.log('PASS: four independent intermediate workflows after immediate autonomous failure')
    console.log(suite,'PASS: immediate workflow failure; all 18 probes scored independently, including two native tool calls. No API calls.')
  }finally{worker.end()}
}
