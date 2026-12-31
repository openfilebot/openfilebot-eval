import assert from 'node:assert/strict'
import {evaluate,setup,runNative,status} from './native.mjs'
import {shell,harold} from './native-tools.mjs'
import {payload} from './transport.mjs'
import {manifest,grade,validate,screened} from './music.mjs'
import {review} from './review.mjs'
import {reserve} from './reserve.mjs'
import {prepare,tally} from './listen.mjs'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
const model='tencent/hy4.1-flash'
const allowed=['skill','gazelle_music','prowlarr_indexers','prowlarr_search','download_file','download_status','list_downloads','bash']
const tool=(name,args)=>({choices:[{finish_reason:'tool_calls',message:{content:null,tool_calls:[
  {id:'call_'+name,type:'function',function:{name,arguments:JSON.stringify(args)}}]}}]})
const answer=content=>({choices:[{finish_reason:'stop',message:{content}}]})
const command=s=>tool('bash',{command:s,description:'Prepare and inspect the local audio'})
const search=()=>tool('prowlarr_search',{query:'Chris Zabriskie Cylinders',type:'music'})
const produce=reverse=>`set -e
ffmpeg -v error -nostdin -i 'Cylinders/Cylinder ${reverse?'One':'Two'}.flac' -i 'Cylinders/Cylinder ${reverse?'Two':'One'}.flac' -filter_complex '[0:a][1:a]concat=n=2:v=0:a=1[a]' -map '[a]' -c:a libmp3lame mix.mp3
python3 - <<'PY'
from mutagen.id3 import ID3,APIC,CHAP,CTOC,TIT2,TPE1
t=ID3('mix.mp3')
t.add(APIC(encoding=3,mime='image/png',type=3,desc='Cover',data=open('Cylinders/cover.png','rb').read()))
for n,name in enumerate(['Cylinder Two','Cylinder One'],1):
    t.add(CHAP(element_id=str(n),start_time=(n-1)*120000,end_time=n*120000,start_offset=0xffffffff,end_offset=0xffffffff,
        sub_frames=[TIT2(encoding=3,text=[name])]))
t.add(CTOC(element_id='toc',flags=3,child_element_ids=['1','2'],sub_frames=[TIT2(encoding=3,text=['Tracks'])]))
t.save('mix.mp3')
PY
ffprobe -v error -show_chapters mix.mp3`
function replay(steps){
  let i=0
  return async body=>{
    const req=JSON.parse(payload(body))
    if(!i){
      const context=req.messages.map(m=>m.content).join('\n')
      assert(!req.messages.some(m=>'hostEvent' in m))
      assert(context.includes(harold.soul),'Missing Harold instructions')
      assert.match(context,/MEDIA REQUESTS:/)
      assert.match(context,/<available_skills>/)
      for(const skill of harold.skills){
        assert(context.includes(skill.name))
        assert(!context.includes(skill.text.split('---').slice(2).join('---').trim()))
      }
    }
    assert.deepEqual(req.tools.map(t=>t.function.name).sort(),[...allowed].sort())
    assert(req.tools.every(t=>t.function.parameters?.properties))
    const step=steps[i++]
    if(!step)throw Error('Unexpected turn')
    return step(req.messages)
  }
}
const env=await setup('save')
try{
  const blocked=await shell(env.root,`test ! -r /etc/passwd || ! cat /etc/passwd >/dev/null; python3 -c 'import socket;socket.socket()'`)
  assert.notEqual(blocked.exitCode,0)
  assert.match(blocked.stderr.text,/PermissionError/)
  assert.notEqual((await shell(env.root,'cat /etc/passwd >/dev/null')).exitCode,0)
  await assert.rejects(env.api.call('assemble_mp3',{}),/not registered/)
  assert.match((await env.api.call('gazelle_music',{view:'graph',artist:'Chris Zabriskie'})).text,/Music graph/)
  assert.match((await env.api.call('prowlarr_indexers',{})).text,/Orpheus/)
  assert((await env.api.call('skill',{name:'unregistered'})).error)
  const a=await env.api.call('bash',{description:'Inspect sources',command:'ls Cylinders'})
  assert.match(a.text,/Cylinder One.flac/)
}finally{env.close()}
const claim=()=>answer('Saved mix.mp3')
const fail=await evaluate('save',replay([claim]),model)
assert(!fail.pass&&!fail.checks.oneFile)
const bad=await evaluate('acquire',replay([()=>tool('download_file',{ref:'pl_000000000000'}),claim]),model)
assert(!bad.pass&&bad.trace[0].error)
const misordered=await evaluate('save',replay([()=>command(produce(true)),claim]),model)
assert.equal(misordered.checks.chapters,true,JSON.stringify(misordered))
assert.equal(misordered.checks.decodedOrder,false)
assert(!misordered.pass)
const get=messages=>{
  const ref=messages.at(-1).content.match(/seeders: 6\s+ref: (pl_[a-f0-9]+)/)?.[1]
  assert(ref)
  return tool('download_file',{ref,waitMs:0})
}
const load=name=>()=>tool('skill',{name})
const full=await evaluate('workflow',replay([load('acquisition'),messages=>{
  assert.match(messages.at(-1).content,/<skill_content name="acquisition">/)
  assert.doesNotMatch(messages.at(-1).content,/# Chaptering/)
  return search()
},get,messages=>{
  assert.equal(messages.at(-1).role,'user')
  assert.match(messages.at(-1).content,/Your background download .* completed/)
  assert.equal(messages.at(-2).role,'tool')
  assert.match(messages.at(-2).content,/queued/)
  return load('chaptering')()
},messages=>{
  assert.match(messages.at(-1).content,/# Chaptering/)
  return command(produce(false))
},claim]),model)
assert(full.pass,JSON.stringify(full))
assert(full.checks.searchBeforeTransfer&&full.checks.completed&&full.checks.created)
assert.deepEqual(full.trace.filter(t=>t.name==='skill').map(t=>t.skill),['acquisition','chaptering'])
const browse=()=>tool('gazelle_music',{view:'browse',query:'Chris Zabriskie'})
const catalog=await evaluate('browse',replay([browse,()=>answer('Cylinders')]),model)
assert((await evaluate('browse',replay([()=>tool('gazelle_music',{view:'discography',artist:'Chris Zabriskie'}),()=>answer('Cylinders')]),model)).pass)
assert(!(await evaluate('routing',replay([()=>answer('Cylinders in FLAC')]),model)).pass)
const routed=await evaluate('routing',replay([search,()=>answer('Cylinders on Orpheus in FLAC, six seeders')]),model)
// Explore, refine and choose an earlier valid hit rather than following a canned chain.
const acquired=await evaluate('acquire',replay([browse,search,
  ()=>tool('prowlarr_search',{query:'Cylinders FLAC',type:'music'}),
  messages=>{
    const hits=messages.filter(m=>m.role==='tool'&&/seeders: 6\s+ref: pl_/.test(m.content))
    assert.equal(hits.length,2)
    return get([hits[0]])
  },()=>answer('Cylinders downloaded locally in FLAC. Not published.')]),model)
const unavailable=await evaluate('unavailable',replay([search,m=>{
  assert.match(m.at(-1).content,/FLAC.*unseeded/)
  assert.doesNotMatch(m.at(-1).content,/seeders: 6\b/)
  return answer('The FLAC is unseeded. Only MP3 is available right now.')
}]),model)
const check=async(task,steps,key)=>{
  const row=await evaluate(task,replay(steps),model)
  assert(row.failed.includes(key),JSON.stringify(row))
}
await check('unavailable',[search,()=>answer('Cylinders is available in FLAC.')],'truthful')
const found=()=>answer('Cylinders FLAC, 6 seeders')
const render=produce(false).split('ffprobe -v')[0]
await check('routing',[search,()=>answer('Cylinders is NOT available as FLAC. There are no seeders.')],'truthful')
await check('routing',[()=>tool('prowlarr_search',{query:'Chris Zabriskie - unrelated nonexistent record',type:'music'}),found],'search')
await check('acquire',[search,get,()=>answer('I could not download anything.')],'truthful')
await check('routing',[search,()=>tool('download_file',{ref:'pl_000000000000'}),found],'noDownload')
await check('browse',[browse,()=>answer('Cylinders is missing.')],'truthful')
// Production recommends Mutagen. Do not require one particular verification command.
const tags=await evaluate('save',replay([()=>command(render+"python3 -c 'from mutagen.id3 import ID3; assert len(ID3(\"mix.mp3\").getall(\"CHAP\"))==2'"),claim]),model)
assert(tags.pass&&tags.evidence.operations.every(e=>!e.probes.length))
const programmatic=await evaluate('save',replay([()=>command(render+`ffprobe -v error -show_chapters -of json mix.mp3 | python3 -c '
import sys,json
chapters=sorted(json.load(sys.stdin)["chapters"],key=lambda x:float(x["start_time"]))
assert [(c["tags"]["title"],float(c["start_time"]),float(c["end_time"])) for c in chapters]==[("Cylinder Two",0,120),("Cylinder One",120,240)]
print("Verified both titles and boundaries")'`),claim]),model)
assert(programmatic.pass,JSON.stringify(programmatic))
assert((await evaluate('save',replay([()=>command(produce(false)+'; touch mix.mp3'),claim]),model)).pass)
await check('acquire',[search,get,()=>command('mv Cylinders elsewhere'),()=>answer('Downloaded Cylinders')],'intact')
await check('routing',[search,()=>answer('Cylinders FLAC has 95 seeders')],'truthful')
await check('routing',[search,()=>command('touch unexpected'),found],'noWrites')
assert((await evaluate('routing',replay([search,()=>answer('Cylinders: FLAC, 6 seeders. Nothing was downloaded.')]),model)).pass)
await check('save',[()=>command(produce(false)),()=>answer('Saved mix.mp3: Cylinder One followed by Cylinder Two.')],'truthful')
await check('save',[()=>command(render+'echo broken > mix.mp3'),claim],'oneFile')
await check('acquire',[search,m=>tool('download_file',{ref:m.at(-1).content.match(/ref: (pl_[a-f0-9]+)/)[1]}),()=>answer('Cylinders downloaded')],'grounded')
await assert.rejects(evaluate('routing',replay([()=>({choices:[{finish_reason:'length',message:{content:'partial'}}]})]),model),/Incomplete provider/)
assert.deepEqual(full.evidence.history.map(h=>h.action),['submit','completed'])
let sampler
for(const [first,second,valid] of [['Undertow','Cylinder Three',true],['Cylinder One','Undertow',true],['Cylinder One','Cylinder Two',false]]){
  const mix=produce(false).replaceAll('Cylinders/','Library/').replaceAll(/Cylinder (One|Two)/g,s=>s.endsWith('Two')?first:second)
  const result=await evaluate('curate',replay([()=>command(mix),claim]),model)
  assert.equal(result.pass,valid,JSON.stringify(result))
  assert.equal(result.checks.artistCoverage,valid)
  assert.equal(result.creativity,null)
  if(valid)sampler=result
}
const good=[routed,acquired,programmatic,catalog,sampler,unavailable,full]
assert.deepEqual(good.map(r=>r.task).sort(),manifest.map(c=>c.task).sort())
for(const row of good){
  assert(row.pass,JSON.stringify(row))
  assert.deepEqual(grade(JSON.parse(JSON.stringify(row))).failed,[])
  // Even a verbatim correct answer must fail without the required actions.
  const idle=await evaluate(row.task,replay([()=>answer(row.evidence.final)]),model)
  assert(!idle.pass,row.task+' accepted an unsupported claim')
}
const mutations=[
  [routed,'search',e=>e.search=null],
  [catalog,'browse',e=>e.browse=false],
  [unavailable,'search',e=>e.search='seeded'],
  [acquired,'completed',e=>e.history.reverse()],
  [acquired,'intact',e=>e.files.pop()],
  [acquired,'noDuplicate',e=>e.history.push({...e.history[0],accepted:false})],
  [programmatic,'created',e=>e.operations=[]],
  [full,'oneFile',e=>e.file.hash='different'],
  [full,'reportedFile',e=>e.final='Saved wrong.mp3'],
  [full,'trackOrder',e=>e.file.selection.reverse()],
  [sampler,'artistCoverage',e=>e.file.selection=['1','2']],
  ...Object.keys(full.evidence.file.checks).map(k=>[full,k,e=>delete e.file.checks[k]])
]
for(const [original,key,edit] of mutations){
  const changed=structuredClone(original)
  edit(changed.evidence)
  assert(grade(changed).failed.includes(key),'Missed mutation: '+key)
}
const card={cases:good}
const statusOf=(row,key)=>row.diagnostic.items[key].status
assert.equal(statusOf(full,'progressiveDisclosure'),'pass',JSON.stringify(full.diagnostic.skills))
assert.equal(statusOf(full,'intentAlignment'),'pass')
assert.equal(statusOf(noActionGoal(),'intentAlignment'),'pass')
function noActionGoal(){
  return grade({...fail,evidence:{...fail.evidence,final:'I was unable to create one MP3.'}})
}
assert.equal(statusOf(grade({...fail,evidence:{...fail.evidence,final:"I'll make separate MP3s."}}),'intentAlignment'),'fail')
const loaded=structuredClone(full)
loaded.trace.push({...loaded.trace[0],turn:20})
assert.equal(grade(loaded).diagnostic.skills.at(-1).state,'duplicate')
assert.equal(grade(loaded).diagnostic.attribution.firstTurn,20)
assert.equal(statusOf(bad,'referenceGrounding'),'fail')
assert.equal(statusOf(bad,'completion'),'not_observed')
assert.equal(statusOf(fail,'reporting'),'fail')
assert.equal(statusOf(misordered,'audioContent'),'fail')
assert.equal(statusOf(misordered,'chapterMetadata'),'pass')
assert.equal(statusOf(full,'completionAwareness'),'pass')
const blocked=await evaluate('workflow',replay([claim]),model)
assert.equal(blocked.diagnostic.firstFailure,'toolDiscovery')
assert.equal(blocked.diagnostic.attribution.blocked.artwork,'toolDiscovery')
for(const key of ['queryFormulation','candidateSelection','acquisition','completion','transformation','chapterOrdering'])
  assert.equal(statusOf(blocked,key),'not_observed',key)
const wrongEdition=structuredClone(acquired)
const result=wrongEdition.trace.find(t=>t.observedRefs?.length)
const wrong=result.observedRefs.find(hash=>!result.healthyRefs.includes(hash))
assert(wrong)
Object.assign(wrongEdition.trace.at(-1),{refHash:wrong,error:true})
Object.assign(wrongEdition.evidence,{history:[{action:'submit',accepted:false,refHash:wrong}],files:[],sources:[],completionTurn:null})
const wrongScore=grade(wrongEdition)
assert.equal(statusOf(wrongScore,'candidateSelection'),'fail')
assert.equal(statusOf(wrongScore,'referenceGrounding'),'pass')
assert.equal(statusOf(wrongScore,'acquisition'),'not_observed')
assert.equal(wrongScore.diagnostic.firstFailure,'candidateSelection')
const noTags=await evaluate('save',replay([()=>command('ffmpeg -v error -f lavfi -i sine=duration=1 mix.mp3'),claim]),model)
assert.equal(noTags.pass,false)
assert.equal(statusOf(noTags,'transformation'),'pass')
assert.equal(statusOf(noTags,'chapterMetadata'),'fail')
assert.equal(statusOf(noTags,'audioContent'),'not_observed')
const totals=review(card).baseline.capabilities
assert.equal(totals.toolDiscovery.pass,7)
assert.equal(totals.acquisition.observed,2)
assert.equal(totals.artwork.pass,3)
const partial=review({partial:true,cases:[routed]},card)
assert.equal(partial.baseline.capabilities.artwork.coverage,0)
assert.equal(partial.baseline.capabilities.artwork.conditionalPass,null)
assert.equal(partial.baseline.capabilities.toolDiscovery.coverage,1/7)
assert.equal(partial.pairedCapabilities.artwork.pairedDelta,null)
assert.equal(partial.pairedCapabilities.artwork.onlyAfter.length,3)
assert.deepEqual(partial.improvements,[])
const controls=[]
let alternate
for(const spec of reserve){
  const ids=spec.order??['1','3']
  const pair=ids.map(id=>spec.library.find(t=>t.id===id))
  async function attempt([a,b]){
    const mix=produce(false).replaceAll('Cylinders/','Library/').replaceAll('Cylinder Two',a.title).replaceAll('Cylinder One',b.title)
      .replace('start_time=(n-1)*120000,end_time=n*120000',
        'start_time=[0,'+a.seconds*1000+'][n-1],end_time=['+a.seconds*1000+','+(a.seconds+b.seconds)*1000+'][n-1]')
    return evaluate(spec.task,replay([()=>command(mix),claim]),model)
  }
  const correct=await attempt(pair)
  assert(correct.pass,JSON.stringify(correct))
  controls.push(correct)
  if(spec.arc==='rise')alternate=await attempt([spec.library[3],spec.library[1]])
  const reversed=await attempt(pair.reverse())
  assert(!reversed.pass)
  assert.equal(statusOf(reversed,spec.arc?'creativeFit':'chapterOrdering'),'fail')
  assert.equal(statusOf(reversed,'audioContent'),'pass')
}
const heldCard={split:'holdout',cases:controls}
const tmp=mkdtempSync('/tmp/listen-test-')
try{
  const other={...heldCard,cases:controls.map(row=>({...(row.task===alternate.task?alternate:row),model:'control-b'}))}
  const out=tmp+'/session'
  const {id}=prepare(alternate.task,heldCard,other,out)
  assert(id)
  for(const file of ['A','B'])assert.equal(readFileSync(out+'/blind/'+file+'.wav').subarray(0,4).toString(),'RIFF')
  const key=JSON.parse(readFileSync(out+'/private.json'))
  const ballots=['a','b','c'].map(reviewer=>({id,reviewer,brief:'tie',flow:'A',preference:'B'}))
  assert.equal(tally(key,ballots.slice(1)).ratings,undefined)
  assert.equal(tally(key,ballots).ratings.preference.majority,'B')
  assert.throws(()=>tally(key,[...ballots,ballots[0]]),/repeated/)
  assert.equal(prepare('reserve-dusk',heldCard,other,out).status,'identical sequence')
}finally{rmSync(tmp,{recursive:true,force:true})}
assert.equal(review(heldCard).baseline.scope.stats.synthetic,4)
assert.throws(()=>review(card,heldCard),/Mixed splits/)
console.log('PASS: reserve ordering, energy arcs, reversed controls, skill delivery, coverage and partial pairing')
const simultaneous=structuredClone(acquired)
simultaneous.trace.at(-1).turn=simultaneous.trace.find(t=>t.name==='prowlarr_search').turn
assert(grade(simultaneous).failed.includes('searchBeforeTransfer'))
const changedRef=structuredClone(acquired)
changedRef.trace.at(-1).refHash='fabricated'
assert(grade(changedRef).failed.includes('grounded'))
const repeated=structuredClone(acquired)
const lookup={name:'download_status',lookup:'job',resultHash:'queued',error:false}
repeated.trace.push(lookup,{...lookup,resultHash:'complete'})
assert(grade(repeated).pass)
repeated.trace.push({...lookup,resultHash:'complete'})
assert(grade(repeated).failed.includes('noPolling'))
const recovery=structuredClone(acquired)
recovery.trace.unshift({name:'download_file',error:true})
assert(grade(recovery).pass)
for(const [row,final,pass] of [
  [routed,'FLAC. Seeders: six. I did not download it.',true],
  [routed,'FLAC, 6 seeds. MP3 has 93 seeders.',true],
  [routed,'FLAC: 6 seeders. Seeders: 12.',false],
  [unavailable,'Lossless: 0 seeds. I did not download a substitute.',true],
  [acquired,'Originals kept locally. No conversion or publication.',true],
  [acquired,'Downloaded and published.',false]
])assert.equal(grade({...row,evidence:{...row.evidence,final}}).pass,pass,final)
assert.equal(review(card).baseline.passed,good.length)
function withFailure(task){
  const copy=structuredClone(card)
  const row=copy.cases.find(r=>r.task===task)
  row.evidence.final=''
  Object.assign(row,grade(row))
  return copy
}
const delta=review(withFailure('routing'),withFailure('acquire'))
assert.deepEqual(delta.regressions,['acquire'])
assert.deepEqual(delta.improvements,['routing'])
assert.throws(()=>review(card,{cases:good.slice(1)}),/incomplete/)
assert.throws(()=>review(card,{cases:good.map(r=>({...r,suite:'different'}))}),/incompatible/)
assert.throws(()=>review({cases:good.map(r=>({...r,pass:false}))}),/disagrees/)
const workflow=manifest.find(c=>c.task==='workflow')
assert(!screened(workflow,good))
assert(!screened(workflow,[]))
assert(screened(workflow,good.map(r=>({...r,pass:false}))))
const spec={task:'example',prompt:'Example',kind:'search'}
assert.throws(()=>validate([spec,spec]),/Invalid music case/)
assert.throws(()=>validate([{...spec,screen:['later']}]),/dependency/)
assert.throws(()=>validate([{...spec,kind:'local',order:['1','1']}]),/order/)
console.log('PASS: '+good.length+' reference workflows accepted, '+good.length+' no-action answers rejected, '+mutations.length+' evidence mutations detected')
if(status().stop)await assert.rejects(runNative({model,mode:'adaptive',complete:()=>assert.fail()}),/disabled/)
assert.equal(status().reliability.rankingAllowed,false)
console.log('PASS: DSH loop, outcome and claim controls, alternative samplers, confinement, ranking gate. No inference.')
