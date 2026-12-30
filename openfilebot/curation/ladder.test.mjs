import assert from 'node:assert/strict'
import {Workflow} from './workflow.mjs'
import {catalog} from './catalog.mjs'
import {ladder,ladderPlan,ladderReport} from './ladder.mjs'
import {evidence} from './dimensions.mjs'

function play(split,id,steps,answer){
  const w=new Workflow(split,id)
  try{
    assert.equal(w.messages.length,2)
    assert(steps.length+1<=ladder[id].turns)
    let seq=0
    for(const batch of steps){
      const calls=typeof batch[0]==='string'?[batch]:batch
      const tool_calls=calls.map(([name,args])=>{
        assert(w.body().tools.some(x=>x.function.name===name),name)
        return {id:'l'+(++seq),type:'function',function:{name,arguments:JSON.stringify(args)}}
      })
      assert.equal(w.step({message:{tool_calls},finish_reason:'tool_calls'}),null)
    }
    assert.equal(w.messages.filter(x=>x.role==='user').length,1)
    return w.step({message:{content:JSON.stringify(answer)},finish_reason:'stop'})
  }finally{w.close()}
}
for(const split of ['dev','holdout']){
  const c=catalog(split),t=c.tracks,[s,a,b,d,e,f]=c.names
  const graph=['gazelle_music',{artist:s,view:'graph',depth:2}]
  const disc=artist=>['gazelle_music',{artist,view:'discography'}]
  const geo=artist=>['geo_graph',{view:'search',query:artist}]
  const search=i=>['prowlarr_search',{type:'music',query:t[i].release}]
  const get=['download_file',{ref:'src_'+t[3].id}]
  const status=['download_status',{id:'job_'+t[3].id}]
  const save=['assemble_mp3',{ids:c.ids}],verify=['verify_mp3',{file:c.file}]
  const repair=['repair_mp3',{file:c.file,check:'chapters'}]
  const short=ids=>['shortlist',{ids}]
  const rows=[]
  let rejected=0
  for(const [id,{family,level:n}] of Object.entries(ladder)){
    let steps,reply,bad
    if(family==='discover'){
      const path=[s,a,d,f].slice(0,[2,3,3,4][n-1])
      steps=[graph,...(n===4?[geo(d)]:[]),disc(path.at(-1))]
      reply={path,id:t[n===1?1:n===4?5:3].id}
      bad={...reply,path:path.toReversed()}
    }else if(family==='curate'){
      const ids=n===4?[0,3,5,1].map(i=>t[i].id):c.ids
      steps=[short(ids.toReversed())]
      reply={ids,seconds:960};bad={...reply,ids:ids.toReversed()}
    }else if(family==='replace'){
      steps=[...(n>=3?[search(7)]:[]),...(n>=2?[search(3)]:[]),get,...(n===4?[status]:[])]
      reply={requested:t[n>=3?7:3].id,acquired:t[3].id};bad={...reply,acquired:t[4].id}
    }else{
      steps=[...(n===1?[]:[save]),verify,...(n===4?[repair,verify]:[])]
      reply={file:c.file,ids:c.ids,seconds:960,verified:n!==3,defects:n===3?['chapters']:[]}
      bad={...reply,verified:!reply.verified}
    }
    const result=play(split,id,steps,reply)
    assert(result.pass,id+JSON.stringify(result.failedChecks))
    if(['replace-3','replace-4','deliver-3','deliver-4'].includes(id)){
      assert.equal(evidence(result).adaptability.score,1)
      const stopped=play(split,id,steps.slice(0,family==='replace'?1:2),{})
      assert.equal(evidence(stopped).adaptability.score,0)
      assert(!evidence(play(split,id,[],{})).adaptability)
    }
    rows.push(result)
    assert(!play(split,id,steps,bad).pass,id);rejected++
    for(let i=0;i<steps.length;i++){
      assert(!play(split,id,steps.toSpliced(i,1),reply).pass,id+' missing '+i);rejected++
    }
  }
  assert(!play(split,'discover-3',[graph,disc(e)],{path:[s,b,e],id:t[4].id}).pass)
  assert(play(split,'discover-4',[graph,geo(e),disc(f)],{path:[s,b,e,f],id:t[5].id}).pass)
  assert(play(split,'curate-3',[short(c.alt)],{ids:c.alt,seconds:960}).pass)
  const off=[0,2,3,5].map(i=>t[i].id)
  if(split==='holdout')off.reverse()
  assert(!play(split,'curate-3',[short(off)],{ids:off,seconds:950}).pass)
  assert(!play(split,'replace-4',[search(7),search(3),get,get,status],{requested:t[7].id,acquired:t[3].id}).pass)
  assert(!play(split,'deliver-4',[save,verify,[repair,verify]],{file:c.file,ids:c.ids,seconds:960,verified:true,defects:[]}).pass)
  const report=ladderReport(rows.map(r=>r.id==='curate-2'?{...r,pass:false}:r))
  assert.deepEqual(report.curate.laterPasses,[3,4])
  assert.equal(report.curate.contiguousPasses,1)
  assert.equal(ladderReport([]).deliver.firstObservedFailure,null)
  for(const key of ['1','2','3','4','discover','curate','replace','deliver']){
    const plan=ladderPlan(key)
    assert.equal(plan.length,4)
    assert(plan.reduce((n,k)=>n+ladder[k].turns,0)<=36)
  }
  console.log(split,'PASS:',rows.length,'ladder references;',rejected,'omission or false-report mutations rejected; alternate paths and sets accepted')
}
