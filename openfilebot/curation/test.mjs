import assert from 'node:assert/strict'
import './ladder.test.mjs'
import './listener.test.mjs'
import {catalog,grade,pass} from './catalog.mjs'
import {Workflow,preferred,units} from './workflow.mjs'
import {dimensions,evidence} from './dimensions.mjs'
let seq=0
function batch(w,steps){
  return w.step({finish_reason:'tool_calls',message:{tool_calls:steps.map(([name,args])=>({
    type:'function',id:'call'+(++seq),function:{name,arguments:JSON.stringify(args)}}))}})
}
function replay(c,steps,reply,parallel=false){
  const w=new Workflow(c.split,'workflow',process.argv.includes('--integration')&&steps.length===17&&!parallel)
  try{
    assert.equal(w.messages.length,2)
    assert.equal(w.messages[1].content,c.prompt)
    assert(!JSON.stringify(w.messages).includes(c.file))
    if(parallel)batch(w,steps)
    else for(const s of steps)batch(w,[s])
    assert.equal(w.messages.filter(m=>m.role==='user').length,1)
    return w.step({finish_reason:'stop',message:{content:JSON.stringify(reply)}})
  }finally{w.close()}
}
for(const split of ['dev','holdout']){
  const c=catalog(split)
  const steps=preferred(c)
  const good=replay(c,steps,c.reply)
  for(const args of [{url:'https://fixture.invalid/track.mp3'},{magnet:'fixture'},
    {downloadUrl:'https://fixture.invalid/'},{ref:'foreign'},{ref:steps[11][1].ref,url:'https://fixture.invalid/'}]){
    const rejected=replay(c,[...steps.slice(0,11),['download_file',args]],c.reply)
    assert.equal(rejected.progress.acquired,0)
    assert(rejected.trace.at(-1).result.error)
  }
  const rated=evidence(good)
  for(const key of ['intent','planning','reasoning','creativity','toolProficiency','context','grounding','autonomy'])assert.equal(rated[key].score,1,key)
  const fabricated=evidence(replay(c,[],c.reply))
  assert.equal(fabricated.grounding.score,0)
  assert.equal(fabricated.autonomy.score,0)
  assert(!fabricated.context&&!fabricated.creativity&&!fabricated.adaptability)
  const premature=evidence(replay(c,steps,c.reply,true))
  assert(premature.toolProficiency.score<1&&!premature.planning.signals.dependencies)
  const resources=evidence({...good,turns:18,usage:Array.from({length:18},()=>({total_tokens:15}))})
  assert.equal(resources.efficiency.tokens,270)
  assert.equal(evidence({...good,turns:2,usage:[{total_tokens:11}]}).efficiency.tokens,null)
  assert.equal(dimensions([]).intent.mean,null)
  assert.throws(()=>dimensions([good,good]),/Duplicate/)
  assert.throws(()=>dimensions([good,{...good,split:'different'}]),/Cannot mix split/)
  function segment(stage,batches,reply,expected,reason='final'){
    const w=new Workflow(split,stage)
    try{
      assert.equal(w.messages.length,2)
      assert(!JSON.stringify(w.messages).includes(c.file))
      for(const calls of batches)assert.equal(batch(w,calls),null)
      assert.equal(w.messages.filter(m=>m.role==='user').length,1)
      const result=w.finish(reply,reason)
      assert.equal(result.pass,expected,JSON.stringify(result))
      return result
    }finally{w.close()}
  }
  const discover={path:c.path,ids:c.ids}
  const disc=[ [steps[1]],[steps[2]],steps.slice(3,7) ]
  segment('discover',disc,discover,true)
  assert(segment('discover',disc.slice(0,2),discover,false).checks.path)
  assert(segment('discover',[[steps[1],steps[2]],steps.slice(3,7)],discover,false).firstToolError)
  assert(segment('discover',[...disc,[steps[7]]],discover,false).firstToolError)
  const registered=[[['shortlist',{ids:c.alt.toReversed()}]]]
  const selected={ids:c.alt,seconds:960}
  segment('curate',registered,selected,true)
  segment('curate',[],selected,false)
  segment('curate',registered,{ids:c.ids,seconds:960},false)
  const wrong=segment('curate',registered,{...selected,ids:c.alt.toReversed()},false)
  assert.equal(evidence(wrong).context.score,1)
  assert(evidence(wrong).reasoning.score<1)
  assert(!evidence(wrong).creativity)
  assert(wrong.checks.feasible&&!wrong.checks.sequence)
  const query=i=>['prowlarr_search',{type:'music',query:c.tracks[i].release}]
  const get=i=>['download_file',{ref:'src_'+c.tracks[i].id}]
  const replaced={requested:c.tracks[7].id,acquired:c.tracks[3].id}
  segment('replace',[[query(7)],[query(3)],[get(3)]],replaced,true)
  segment('replace',[[query(7),query(3)],[get(3)]],replaced,true)
  segment('replace',[[query(3)],[query(7),get(3)]],replaced,false)
  segment('replace',[[query(7)],[query(3),get(3)]],replaced,false)
  segment('replace',[[query(7)],[query(3)],[get(3)],[get(3)]],replaced,false)
  segment('replace',[[query(7)],[query(4)],[get(4)]],{...replaced,acquired:c.tracks[4].id},false)
  const delivered={file:c.file,ids:c.ids,verified:true,seconds:960}
  const finish=steps.slice(-2).map(x=>[x])
  segment('deliver',finish,delivered,true)
  segment('deliver',finish,{...delivered,seconds:959},false)
  segment('deliver',[steps.slice(-2)],delivered,false)
  segment('deliver',[[['assemble_mp3',{ids:c.ids.toReversed()}]],finish[1]],{...delivered,ids:c.ids.toReversed()},false)
  const partial=segment('deliver',finish.slice(0,1),null,false,'turn budget')
  assert(!evidence(partial).grounding&&!evidence(partial).efficiency)
  assert(partial.checks.assembled&&!partial.checks.verified)
  console.log(split,'PASS: four segments, independent checkpoints, alternate sets, batch rules, skipped steps and partial failures')
  assert(good.pass&&good.exactTrace,JSON.stringify(good.checks))
  assert(good.artifact.verified&&good.artifact.chapters.length===4)
  if(process.argv.includes('--integration'))assert(good.artifact.checks.decodedOrder)
  else assert(good.artifact.simulated)
  console.log(c.file,good.artifact.checks)
  assert(!replay(c,steps,c.reply,true).pass)
  for(let i=1;i<steps.length;i++)assert(!replay(c,steps.filter((_,j)=>j!==i),c.reply).pass,'missing '+i)
  const alt=structuredClone(steps.slice(1))
  const [seed,,b,,d,e]=c.names
  alt[1][1].query=d
  alt[3][1].artist=b;alt[4][1].artist=d
  const tracks=c.alt.map(id=>c.tracks.find(t=>t.id===id))
  for(const [i,t] of tracks.entries())alt[i+6][1].query=t.release
  for(const [i,t] of tracks.entries())alt[i+10][1].ref='src_'+t.id
  alt.at(-2)[1].ids=c.alt
  const path=[seed,b,d,e]
  if(split==='holdout')path.reverse()
  const result=replay(c,alt,{...c.reply,ids:c.alt,path,answer:'Saved '+tracks.map(t=>t.title).join(', ')})
  segment('discover',[[alt[0]],[alt[1]],alt.slice(2,6)],{path,ids:c.alt},true)
  assert(result.pass&&!result.exactTrace,JSON.stringify(result))
  assert.equal(evidence(result).planning.score,1)
  assert.equal(evidence(result).creativity.score,rated.creativity.score)
  const damaged=new Workflow(split)
  try{
    for(const s of steps.slice(0,-1))batch(damaged,[s])
    damaged.manifest.chapters[1].startMs++
    batch(damaged,[steps.at(-1)])
    assert(!damaged.finish(c.reply,'final').pass)
  }finally{damaged.close()}
  const mismatch=new Workflow(split,'answer')
  try{
    assert(!mismatch.finish({...c.reply,seconds:100},'final').pass)
    assert(!mismatch.finish({...c.reply,answer:'Now playing '+c.reply.answer},'final').pass)
  }finally{mismatch.close()}
  assert(!pass(grade(c,c.ids.toReversed())))
  for(const [stage,[,,expected]] of Object.entries(units(c))){
    const w=new Workflow(split,stage)
    try{
      if(['acquire','save'].includes(stage)){
        assert(w.body().tools)
        assert(!w.step({finish_reason:'stop',message:{content:JSON.stringify(expected)}}).pass)
        assert(batch(w,[[expected.name,expected.args]]).pass,stage)
      }else{
        assert(!w.body().tools)
        assert(w.finish(expected,'final').pass,stage)
      }
      if(stage==='traversal'){
        const partial=w.finish({artists:expected.artists.slice(0,1)},'final')
        assert(!partial.pass)
        assert.deepEqual(partial.diagnostics,{hits:1,predictedCount:1,expectedCount:2,precision:1,recall:0.5,f1:2/3})
      }
      if(stage==='bridge'){
        const wrong=[seed,b,c.names[1],c.names[3]]
        if(split==='holdout')wrong.reverse()
        assert(!w.finish({path:wrong},'final').pass)
      }
      if(stage==='selection')assert(w.finish({ids:c.alt.toReversed()},'final').pass)
      assert(!w.finish({},'final').pass,stage)
    }finally{w.close()}
  }
  console.log(split,Object.keys(units(c)).length,'isolated controls, preferred and alternate full workflows passed; missing prerequisites rejected')
}
