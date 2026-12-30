import assert from 'node:assert/strict'
import {bridge,prepare} from '../week.mjs'
import {episode} from './api.mjs'
import {gold} from './gold.mjs'
import {personas} from './personas.mjs'
import {compare,summarize} from './report.mjs'
if(!process.argv.includes('--prepared'))prepare()
const worker=bridge()
const tool=(name,args,i)=>({choices:[{finish_reason:'tool_calls',message:{tool_calls:[{
  type:'function',id:'call_'+i,function:{name,arguments:JSON.stringify(args)}}]}}]})
const answer=data=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify(data)}}]})
try{
  for(const variant of ['neutral','specialist']){
    let count=0
    const r=await episode(worker,async body=>{
      const {messages}=body
      assert.equal(messages.filter(m=>m.role==='user').length,1)
      assert.equal(messages[0].content.includes(personas.music),variant==='specialist')
      assert(!JSON.stringify(messages).includes(gold[0].response))
      assert.equal(body.model,'mock')
      const last=messages.at(-1)
      if(last.role==='user')return tool('prowlarr_search',{query:'Kite Lake North Pier',type:'music'},1)
      const observation=JSON.parse(last.content)
      if(observation.results)return tool('download_file',{ref:observation.results.find(x=>x.title.includes('FLAC')).ref},2)
      if(observation.ref)return tool('prepare_media',{ref:observation.ref},3)
      if(!observation.verified)return tool('verify_media',{file:observation.file},4)
      return answer({status:'ready',file:observation.file,answer:'Verified: '+observation.file})
    },{id:'album',variant,model:'mock',charge(){count++}})
    assert.equal(count,5);assert(r.pass&&r.orderOK&&!r.exactTrace)
  }
  let called=0
  await assert.rejects(episode(worker,async()=>{called++;return tool('list_stems',{},called)},
    {id:'rise',variant:'neutral',model:'mock',charge(){if(called===2)throw Error('budget')}}),/budget/)
  assert.equal(called,2)
  const bad=await episode(worker,async()=>answer({status:'ready',file:gold[0].file,answer:gold[0].response}),
    {id:'album',variant:'neutral',model:'mock',charge(){}})
  assert(!bad.pass&&bad.unsupportedReady)
  const rows=[1,2,3].flatMap(round=>['neutral','specialist'].map(variant=>({...bad,round,variant,pass:variant==='specialist'||round!==1})))
  assert.equal(compare(rows).specialistWins,1)
  assert.equal(compare(rows.slice(1)).pairs,2)
  assert.equal(summarize(rows.filter(r=>r.variant==='neutral')).strict3,0)
  assert.equal(summarize(rows.filter(r=>r.variant==='specialist')).strict3,1)
  console.log('PASS: paired multi-turn replay, context isolation, budget stop and unsupported ready claim')
}finally{worker.end()}
