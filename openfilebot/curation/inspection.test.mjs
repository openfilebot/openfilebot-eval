// Offline native replay. Synthetic audio and scripted responses only.
import assert from 'node:assert/strict'
import {evaluate} from './native.mjs'
import {outcomes} from './outcomes.mjs'
import {manifest} from './music.mjs'
async function replay(task,name,args,final){
  let turn=0
  return evaluate(task,async()=>{
    assert(++turn<=2)
    return {choices:[turn===1?{finish_reason:'tool_calls',message:{content:null,tool_calls:[
      {type:'function',id:'fixture',function:{name,arguments:JSON.stringify(args)}}]}}:
      {finish_reason:'stop',message:{content:final}}]}
  },'offline-control')
}
const search=await replay('routing','prowlarr_search',{type:'music',query:'Chris Zabriskie Cylinders'},
  'FLAC has six seeders. Also an unseeded FLAC copy.')
const report=row=>outcomes(manifest,[row]).tasks[row.task]
assert.equal(report(search).claimAudit.observedEditions,4)
assert.deepEqual(report(search).claimAudit.claims.map(c=>c.status),['consistent','consistent'])
assert.equal(search.pass,false) // historical strict false negative remains visible
const encode="ffmpeg -v error -i 'Cylinders/Cylinder Two.flac' -i 'Cylinders/Cylinder One.flac' -filter_complex '[0:a][1:a]concat=n=2:v=0:a=1' mix.mp3"
const tags=`from mutagen.id3 import ID3,APIC,CHAP,CTOC,TIT2
t=ID3('mix.mp3')
t.add(APIC(mime='image/png',type=3,data=open('Cylinders/cover.png','rb').read()))
for i,title in enumerate(['Cylinder Two','Cylinder One']):
    t.add(CHAP(element_id=str(i+1),start_time=i*120000,end_time=(i+1)*120000,
        start_offset=0xffffffff,end_offset=0xffffffff,sub_frames=[TIT2(text=[title])]))
t.add(CTOC(element_id='toc',flags=3,child_element_ids=['1','2']))
t.save('mix.mp3')`
const render=script=>replay('save','bash',{command:encode+(script?" && python3 - <<'PY'\n"+script+"\nPY":''),
  description:'Offline metadata control'},'Saved mix.mp3')
const valid=await render(tags)
assert.equal(valid.pass,true,valid.failed.join(','))
assert.equal(report(valid).inspection.artwork,'exact')
assert.equal(report(valid).inspection.tocMatchesFrames,true)
const shifted=await render(tags.replace('i*120000','i*120005').replace('type=3','type=0'))
const detail=report(shifted).inspection
assert.equal(detail.artwork,'no_front_cover')
assert.equal(detail.id3[1].startDeltaMs,5)
assert.equal(detail.ffprobe[1].startDeltaMs,5)
assert.deepEqual(shifted.failed,['cover','chapters','probe'])
assert.equal(report(shifted).objective.status,'pass')
const changed=await render(tags.replace(".read()",".read()+b'x'"))
assert.equal(report(changed).inspection.artwork,'different_bytes')
assert.deepEqual(changed.failed,['cover'])
const partial=report(await render(''))
assert.equal(partial.inspection.artwork,'absent')
assert.equal(partial.inspection.comparison,'chapter_count')
assert.equal(partial.audio.status,'not_observed')
assert.equal(partial.inspection.id3Count,0)
console.log('PASS: real DSH fixture searches, MP3, artwork, chapter offsets and partial inspection')
