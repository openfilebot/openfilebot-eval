import assert from 'node:assert/strict'
import {catalog,grade,pass} from './catalog.mjs'
import {Workflow,preferred,units} from './workflow.mjs'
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
  assert(result.pass&&!result.exactTrace,JSON.stringify(result))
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
      assert(!w.body().tools)
      assert(w.finish(expected,'final').pass,stage)
      assert(!w.finish({},'final').pass,stage)
    }finally{w.close()}
  }
  console.log(split,Object.keys(units(c)).length,'isolated controls, preferred and alternate full workflows passed; missing prerequisites rejected')
}
