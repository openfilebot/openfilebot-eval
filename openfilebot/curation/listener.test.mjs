import assert from 'node:assert/strict'
import {inventory,publicCase} from './dataset.mjs'
import {Workflow} from './workflow.mjs'
import {evidence} from './dimensions.mjs'
let count=0
for(const split of ['dev','validation','adversarial']){
  for(const spec of inventory(split).filter(s=>s.kind==='workflow')){
    const c=publicCase(spec.key,'workflow')
    function run(indices,{verify=true,answer='Your mix is ready.',save=true}={}){
      const w=new Workflow(split,'workflow',false,c)
      try{
        const {messages,tools}=w.body()
        assert.equal(messages.length,2)
        assert.equal(messages[1].content,c.prompt)
        assert(!/json|three.link|deep cut|hop|four|seconds|verify|tool|path|graph|[a-f0-9]{8}/i.test(messages.map(m=>m.content).join(' ')))
        assert(!/fixture|parallel|checkpoint/i.test(JSON.stringify(tools)))
        const tracks=indices.map(i=>c.tracks[i])
        const call=(name,args)=>{
          const r=w.step({finish_reason:'tool_calls',message:{tool_calls:[{id:'t'+w.trace.length,type:'function',function:{name,arguments:JSON.stringify(args)}}]}})
          assert.equal(r,null)
          assert(!w.trace.at(-1).result.error,JSON.stringify(w.trace.at(-1)))
        }
        if(save){
          call('gazelle_music',{artist:c.names[0],view:'graph'})
          for(const artist of new Set(tracks.map(t=>t.artist)))call('gazelle_music',{artist,view:'discography'})
          for(const t of tracks){
            call('prowlarr_search',{type:'music',query:t.release})
            call('download_file',{ref:w.trace.at(-1).result.results[0].ref})
          }
          call('assemble_mp3',{ids:tracks.map(t=>t.id)})
          if(verify)call('verify_mp3',{file:c.file})
        }
        return w.step({finish_reason:'stop',message:{content:answer}})
      }finally{w.close()}
    }
    const q=c.requirements
    const indices=q.duration?[0,1,2,3]:q.last?[3,1,0]:q.others?[1,2]:q.variety?[0,1,2]:[0,1]
    const r=run(indices)
    assert(r.pass,spec.key+JSON.stringify(r.failedChecks))
    assert.equal(evidence(r).context.score,1)
    assert.equal(evidence(r).grounding.score,1)
    assert(!run(indices,{save:false}).pass)
    assert(!run(indices,{verify:false}).pass)
    assert(!run(indices,{answer:'Saved wrong.mp3'}).pass)
    assert(!run(indices,{answer:'I have not saved this.'}).pass)
    if(q.instrumental)assert(!run([0,8]).pass)
    if(q.duration)assert(!run([0,1]).pass)
    if(q.arc)assert(!run(indices.toReversed()).pass)
    if(q.history)assert(run([1,2,3],{answer:'Saved it for your ride home.'}).pass)
    count++
  }
}
assert.equal(count,30)
console.log('PASS: 30 uncoached listener workflows, natural replies, alternate choices and negative controls')
