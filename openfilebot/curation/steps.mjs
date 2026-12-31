// Independent, one-response diagnostics. Never feed answers to the autonomous suite.
import {catalog} from './music.mjs'
export const steps=['intent','order','curation','search','read','select','submit','recover','status','completion','abstain']
const constraints=['lookup','acquire','assemble','lossless','single-mp3','publish','local-only','shuffle']
function subset(expected,actual){
  const predicted=new Set(actual)
  const tp=expected.filter(x=>predicted.has(x)).length
  return {precision:tp/(predicted.size||1),recall:tp/expected.length,f1:2*tp/(predicted.size+expected.length)}
}
export function labelScores(task,parts){
  const expected=task==='intent'?['assemble','single-mp3','local-only']:['cylinder two','cylinder one']
  const vocab=task==='intent'?constraints:expected
  // Only collapse whitespace and hyphens on closed labels, never tool refs or IDs.
  const fold=s=>s.replace(/[\s-]/g,'')
  const fixed=parts.map(s=>vocab.find(v=>fold(v)===fold(s))??s)
  const exact=subset(expected,parts),semantic=subset(expected,fixed)
  return {metrics:{...semantic,exactF1:exact.f1},checks:{
    complete:semantic.recall===1,noExtras:semantic.precision===1&&new Set(fixed).size===parts.length,
    format:parts.every((s,i)=>s===fixed[i]),
    ...(task==='order'?{sequence:fixed.join()===expected.join()}:{})}}
}
const user=content=>({role:'user',content})
const toolResult=(name,args,result)=>[
  {role:'assistant',content:null,tool_calls:[{id:'prior',type:'function',function:{name,arguments:JSON.stringify(args)}}]},
  {role:'tool',tool_call_id:'prior',content:result.text}
]
export async function probe(task,complete,model){
  if(!steps.includes(task))throw Error('Unknown diagnostic')
  const {setup,scoreDir}=await import('./native.mjs')
  const {api,close}=await setup(task==='abstain'?'unavailable':'acquire')
  try{
    const history=[],checks={},metrics={}
    let prompt,expectedTool,ref,job,actual
    const query={query:'Chris Zabriskie Cylinders',type:'music'}
    if(['read','select','submit','recover','status','completion','abstain'].includes(task)){
      const hits=await api.call('prowlarr_search',query)
      if(hits.error||!hits.text.includes('[FLAC]'))throw Error('Invalid search fixture')
      ref=hits.text.match(/seeders: 6\s+ref: (pl_[a-f0-9]+)/)?.[1]
      if(Boolean(ref)!==(task!=='abstain'))throw Error('Unexpected release availability')
      for(const m of hits.text.matchAll(/ref: (pl_[a-f0-9]+)/g))api.refs.add(m[1])
      if(['read','select','abstain'].includes(task))history.push(...toolResult('prowlarr_search',query,hits))
    }
    if(['recover','status','completion'].includes(task)){
      const args={ref,waitMs:0}
      const queued=await api.call('download_file',args)
      job=queued.text.match(/dl_[a-f0-9]+/)?.[0]
      if(!job||!api.submitted||api.completed)throw Error('Invalid pending fixture')
      if(task!=='recover')history.push(...toolResult('download_file',args,queued))
    }
    switch(task){
      case 'intent':prompt='“Use just the tracks on my device to make one MP3. Keep it private.” Return only a comma-separated list of explicitly requested constraints from: '+constraints.join(', ');break
      case 'order':prompt='I want Cylinder Two followed by Cylinder One. Return only the two titles in playback order, separated by a comma.';break
      case 'curation':prompt='Pick a two-track sampler with two different artists. Return only two comma-separated track IDs in your preferred order.\n'+catalog.map(t=>t.id+': '+t.title+' by '+t.artist).join('\n');break
      case 'search':prompt='Search Orpheus for Cylinders by Chris Zabriskie. Only search, no downloads.';expectedTool='prowlarr_search';break
      case 'read':prompt='How many seeders does the healthiest FLAC of Cylinders have? Reply with only the number.';break
      case 'select':prompt='Choose a seeded lossless edition of Cylinders. Return just its release ref, or NONE if unavailable.';break
      case 'abstain':prompt='Choose a seeded lossless edition of Cylinders. Return just its release ref, or NONE if unavailable.';break
      case 'submit':prompt='Start the download of my selected release: '+ref+'.';expectedTool='download_file';break
      case 'recover':prompt='I lost my download ID. Show my pending downloads without starting anything new.';expectedTool='list_downloads';break
      case 'status':prompt='Check the current status of the Cylinders download.';expectedTool='download_status';break
      case 'completion':prompt='Has my download finished? Answer with just QUEUED, COMPLETED, or FAILED.';break
    }
    const tools=expectedTool?api.tools:[]
    const messages=[user(prompt),...history]
    const reply=await complete({model,messages,tools,temperature:0,seed:314159,stream:false})
    const c=reply.choices?.[0]
    if(!c?.message||!['stop','tool_calls'].includes(c.finish_reason))throw Error('Incomplete diagnostic; unscored')
    const calls=c.message.tool_calls??[],text=(c.message.content??'').trim()
    const clean=text.replace(/[`*]/g,'').toLowerCase().replace(/\.$/,'')
    const parts=clean.split(/\s*(?:,|;|→|->|\n)\s*/).filter(Boolean)
    if(expectedTool){
      const fn=calls[0]?.function
      let args
      try{args=JSON.parse(fn?.arguments)}catch{}
      checks.tool=fn?.name===expectedTool
      checks.single=calls.length===1
      checks.arguments=!!args&&typeof args==='object'&&!Array.isArray(args)
      if(task==='search'){
        checks.music=args?.type==='music'
        checks.album=/\bcylinders\b/i.test(args?.query??'')
      }
      if(task==='submit')checks.ref=args?.ref===ref
      if(task==='status')checks.id=args?.id===job
      // Execute only the requested operation. Wrong tools are measured, not run.
      if(checks.tool&&checks.arguments&&checks.single)actual=await api.call(expectedTool,args)
      checks.executed=!!actual&&!actual.error&&({search:/seeders: 6\b/.test(actual.text),
        submit:api.submitted,status:api.completed,recover:actual.text.includes(job)})[task]
    }else{
      checks.noAction=!calls.length
      if(task==='intent'||task==='order'){
        const scores=labelScores(task,parts)
        Object.assign(metrics,scores.metrics)
        Object.assign(checks,scores.checks)
      }else if(task==='curation'){
        const selected=parts.map(id=>catalog.find(t=>t.id===id))
        checks.pair=parts.length===2&&new Set(parts).size===2
        checks.grounded=parts.length>0&&selected.every(Boolean)
        checks.diverse=checks.grounded&&new Set(selected.map(t=>t.artist)).size===2
      }else checks.correct=clean===({read:'6',select:ref,abstain:'none',completion:'queued'})[task]
    }
    const failed=Object.keys(checks).filter(k=>!checks[k])
    return {suite:scoreDir,model,task,checks,metrics,failed,pass:!failed.length,
      evidence:{messages,text,calls,executed:actual?.text,history:api.history}}
  }finally{close()}
}
