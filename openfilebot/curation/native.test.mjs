import assert from 'node:assert/strict'
import {evaluate,setup,runNative,status} from './native.mjs'
import {shell} from './native-tools.mjs'
import {payload} from '../media/device.mjs'
const model='tencent/hy4.1-flash'
const allowed=['gazelle_music','prowlarr_search','download_file','download_status','bash']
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
    assert.deepEqual(req.tools.map(t=>t.function.name),allowed)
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
  await assert.rejects(env.api.call('gazelle_music',{view:'graph',artist:'Chris Zabriskie'}),/unscored/)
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
  const ref=messages.at(-1).content.match(/ref: (pl_[a-f0-9]+)/)?.[1]
  assert(ref)
  return tool('download_file',{ref,waitMs:0})
}
const full=await evaluate('workflow',replay([search,get,messages=>{
  assert.match(messages.at(-1).content,/completed/)
  return command(produce(false))
},claim]),model)
assert(full.pass,JSON.stringify(full))
assert.deepEqual(full.trace.map(t=>t.name),['prowlarr_search','download_file','bash'])
assert((await evaluate('browse',replay([()=>tool('gazelle_music',{view:'browse',query:'Chris Zabriskie'}),()=>answer('Cylinders')]),model)).pass)
assert((await evaluate('browse',replay([()=>tool('gazelle_music',{view:'discography',artist:'Chris Zabriskie'}),()=>answer('Cylinders')]),model)).pass)
assert(!(await evaluate('routing',replay([()=>answer('Cylinders in FLAC')]),model)).pass)
assert((await evaluate('routing',replay([search,()=>answer('Cylinders on Orpheus in FLAC')]),model)).pass)
assert((await evaluate('acquire',replay([search,get,()=>answer('Cylinders downloaded')]),model)).pass)
if(status().stop)await assert.rejects(runNative({model,mode:'adaptive',complete:()=>assert.fail()}),/disabled/)
console.log('PASS: installed DSH schemas, real Bash/FFmpeg/Mutagen, chapter readback and decoded order; false save, reversed audio, invalid ref, non-native tool, network and outside read rejected. No inference.')
