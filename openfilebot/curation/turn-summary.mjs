import {createHash} from 'node:crypto'

// Observe requested calls only. No message content, arguments, IDs or digests
// leave this per-case closure. A repeated request is not proof of a stuck tool.
export function turnSummary(){
  const counts={responses:0,calls:0,skill:0,shell:0,other:0,malformed:0,
    repeatedCalls:0,longestIdenticalBatch:0}
  const seen=new Set()
  let last,streak=0
  return {
    observe(reply){
      counts.responses++
      const calls=reply?.choices?.[0]?.message?.tool_calls
      if(!Array.isArray(calls)||!calls.length){last=undefined;streak=0;return}
      const batch=[]
      for(const call of calls){
        counts.calls++
        const {name,arguments:args}=call?.function??{}
        counts[name==='skill'?'skill':name==='bash'?'shell':'other']++
        let parsed
        try{if(typeof args==='string')parsed=JSON.parse(args)}catch{}
        if(!name||typeof name!=='string'||!parsed||typeof parsed!=='object'||Array.isArray(parsed)){
          counts.malformed++
          continue
        }
        const key=createHash('sha256').update(JSON.stringify([name,args])).digest('hex')
        if(seen.has(key))counts.repeatedCalls++
        seen.add(key)
        batch.push(key)
      }
      if(batch.length!==calls.length){last=undefined;streak=0;return}
      const current=batch.join(':')
      streak=last===current?streak+1:1
      last=current
      counts.longestIdenticalBatch=Math.max(counts.longestIdenticalBatch,streak)
    },
    snapshot:()=>({...counts})
  }
}
