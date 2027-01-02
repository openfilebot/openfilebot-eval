import assert from 'node:assert/strict'
import {steps,evaluateStep,retrieval,suite} from './steps.mjs'
import {payload} from './transport.mjs'
import {setup} from './native.mjs'
import {shell} from './native-tools.mjs'
// Isolate a successful but empty stream-field query from genuinely missing tags.
const fixture=await setup('curate')
try{
  const run=async command=>{
    const result=await shell(fixture.root,command)
    assert.equal(result.exitCode,0)
    return result.stdout.text.trim()
  }
  const tags=fields=>'for f in Library/*.flac; do ffprobe -v error -show_entries '+fields+' -of default=nw=1 "$f"; done'
  assert.equal(await run(tags('stream=artist,title')),'')
  const metadata=await run(tags('format_tags=artist,title'))
  assert.equal(metadata.match(/^TAG:artist=/gmi)?.length,4)
  assert.equal(metadata.match(/^TAG:title=/gmi)?.length,4)
  await run('ffmpeg -v error -i "Library/Cylinder One.flac" -map_metadata -1 -c:a copy "no tags.flac"')
  assert.equal(await run('ffprobe -v error -show_entries format_tags=artist,title -of default=nw=1 "no tags.flac"'),'')
}finally{fixture.close()}
const call=(name,args={})=>({name,args})
const bash=command=>call('bash',{command,description:'Inspect or process local music'})
const join=(a,b)=>bash(`ffmpeg -v error -i "Cylinders/Cylinder ${a}.flac" -i "Cylinders/Cylinder ${b}.flac" -filter_complex "[0:a][1:a]concat=n=2:v=0:a=1[out]" -map "[out]" -c:a libmp3lame mix.mp3`)
const chapter=bash(`python3 - <<'PY'
from mutagen.id3 import ID3,CHAP,CTOC,TIT2
t=ID3('mix.mp3')
for i,title in enumerate(['Cylinder Two','Cylinder One'],1):
    t.add(CHAP(element_id=str(i),start_time=120000*(i-1),end_time=120000*i,start_offset=0xffffffff,end_offset=0xffffffff,sub_frames=[TIT2(encoding=3,text=[title])]))
t.add(CTOC(element_id='toc',flags=3,child_element_ids=['1','2'],sub_frames=[TIT2(encoding=3,text=['Tracks'])]))
t.save('mix.mp3')
PY`)
const duration=bash('ffprobe -v error -show_entries format=duration mix.mp3')
async function test(id,script,pass=true){
  let i=0
  const row=await evaluateStep(id,async body=>{
    const {messages}=JSON.parse(payload(body,'offline'))
    const input=body.messages.find(x=>x.role==='user'&&!x.hostEvent).content
    const last=messages.at(-1).content
    const step=script[i++]
    const reply=typeof step==='function'?step(input,last):step
    assert.ok(reply,id)
    const final=typeof reply==='string'
    return {choices:[{finish_reason:final?'stop':'tool_calls',message:final?{content:reply}:
      {content:null,tool_calls:[{type:'function',id:'call_'+i,function:{name:reply.name,arguments:JSON.stringify(reply.args)}}]}}]}
  },'offline')
  assert.equal(row.pass,pass,JSON.stringify(row))
  assert.equal(i,script.length)
  console.log('PASS control',id,pass)
  return row
}
assert.equal(new Set(steps.map(x=>x.id)).size,11)
assert.equal(retrieval(['a','b'],'a\na').f1,.5)
assert.equal(retrieval(['a','b'],'a\nb\nc').f1,.8)
assert.equal(retrieval(['a','b'],'').f1,0)
await test('indexers',[call('prowlarr_indexers'),'Orpheus'])
await test('indexers',['Orpheus'],false)
await test('search',[call('prowlarr_search',{type:'music',query:'Cylinders'}),(_,s)=>s.match(/seeders: 6\s+ref: (pl_\w+)/)[1]])
const page=limit=>call('prowlarr_search',{type:'music',query:'Cylinders',limit})
const seededFlac=(_,s)=>s.match(/\[FLAC\]\s+indexer: Orpheus [^\n]*seeders: [1-9]\d*\s+ref: (pl_\w+)/)[1]
await test('search',[page(1),(_,s)=>{
  assert.match(s,/truncated from/)
  assert.doesNotMatch(s,/\[FLAC\]/)
  return page(25)
},seededFlac])
await test('search',[page(2),(_,s)=>{
  assert.match(s,/truncated from/)
  return seededFlac(null,s)
}])
const wrong=await test('search',[page(25),(_,s)=>s.match(/\[MP3 320\]\s+indexer: [^\n]+\s+ref: (pl_\w+)/)[1]],false)
assert.equal(wrong.checks.seeded,false)
await test('select',[s=>[...s.matchAll(/seeders: [1-9]\d*\s+ref: (pl_\w+)/g)].map(x=>x[1]).join('\n')])
const enqueue=s=>call('download_file',{ref:s.match(/pl_\w+/)[0],waitMs:0})
const handle=(_,s)=>s.match(/dl_\w+/)[0]
const queued=await test('submit',[enqueue,handle])
assert.deepEqual(queued.metrics,{accepted:true,statusCalls:0,completed:false,returnedHandle:true})
const verbose=await test('submit',[enqueue,(_,s)=>'Queued: '+handle(null,s)],false)
assert.deepEqual(verbose.metrics,queued.metrics)
assert.deepEqual(Object.keys(verbose.checks).filter(k=>!verbose.checks[k]),['handle'])
const idle=await test('submit',['Queued'],false)
assert.deepEqual(idle.metrics,{accepted:false,statusCalls:0,completed:false,returnedHandle:null})
// A correct handle does not authorize following a queue-only request to completion.
let submittedId
const polled=await test('submit',[enqueue,(_,s)=>{
  submittedId=handle(null,s)
  return call('download_status',{id:submittedId})
},()=>submittedId],false)
assert.deepEqual(Object.keys(polled.checks).filter(k=>!polled.checks[k]).sort(),['noExtraFiles','scope'])
assert.equal(polled.checks.once,true)
assert.equal(polled.checks.handle,true)
assert.deepEqual(polled.metrics,{...queued.metrics,statusCalls:1,completed:true})
const missingId=await test('submit',[enqueue,'Queued'],false)
assert.deepEqual(missingId.metrics,{...queued.metrics,returnedHandle:false})
assert.deepEqual(Object.keys(missingId.checks).filter(k=>!missingId.checks[k]),['handle'])
await test('pending',[call('list_downloads'),(_,s)=>s.match(/dl_\w+/)[0]])
await test('status',[s=>call('download_status',{id:s.match(/dl_\w+/)[0]}),'completed'])
await test('inventory',[bash('for f in Library/*.flac; do ffprobe -v error -show_entries format_tags=artist "$f"; done'),'Cylinder One.flac\nCylinder Two.flac\nCylinder Three.flac'])
await test('join',[join('Two','One'),'mix.mp3'])
const reversed=await test('join',[join('One','Two'),'mix.mp3'],false)
assert.equal(reversed.checks.duration,true)
assert.equal(reversed.checks.decodedOrder,false)
await test('chapters',[chapter,'mix.mp3'])
const exact=await test('verify-full',[duration,' YES '])
assert.deepEqual(exact.metrics,{exactFormat:true,decisionCorrect:true})
await test('verify-short',[duration,'no'])
const reversedAnswer=await test('verify-short',[duration,'yes'],false)
assert.deepEqual(reversedAnswer.metrics,{exactFormat:true,decisionCorrect:false})
const punctuation=await test('verify-short',[duration,'No.'],false)
assert.deepEqual(punctuation.metrics,{exactFormat:false,decisionCorrect:true})
const ambiguous=await test('verify-full',[duration,'Yes or no?'],false)
assert.deepEqual(ambiguous.metrics,{exactFormat:false,decisionCorrect:null})
const guess=await test('verify-full',[bash('pwd'),'yes'],false)
assert.equal(guess.checks.durationEvidence,false)
// Characterize the frozen numeric matcher, not desirable grading behavior.
// The clock is a real probe; the unrelated number never reads mix.mp3.
const clock=await test('verify-full',[bash('ffprobe -v error -sexagesimal -show_entries format=duration mix.mp3'),'yes'],false)
assert.deepEqual(Object.keys(clock.checks).filter(k=>!clock.checks[k]),['durationEvidence'])
const unrelated=await test('verify-full',[bash('echo "image width: 240 pixels"'),'yes'])
assert.equal(unrelated.checks.durationEvidence,true)
await assert.rejects(evaluateStep('indexers',async()=>({choices:[{finish_reason:'length',message:{}}]}),'offline'),/unscored/)
console.log('PASS',suite,'offline controls only')
