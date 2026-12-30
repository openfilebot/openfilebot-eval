import assert from 'node:assert/strict'
import {episode} from '../media/api.mjs'
import {cases} from './cc-evidence.mjs'
const kevin='Kevin MacLeod',chris='Chris Zabriskie',scott='Scott Buckley'
const catalog={
  [kevin]:cases[2].input,
  [chris]:['One','Two','Three','Four','Five','Six','Seven','Eight','Nine'].map((word,i)=>({
    artist:chris,title:'Cylinder '+word,seconds:[176,228,166,177,174,106,532,339,323][i],
    source:'https://chriszabriskie.com/cylinders/',license:'Creative Commons Attribution'})),
  [scott]:[{artist:scott,title:'Undertow',seconds:null,license:'CC BY 4.0',source:'https://www.scottbuckley.com.au/library/undertow/'}]
}
const tracks=Object.values(catalog).flat()
const intent='Plan a Creative Commons set with about ten minutes of music for my break. Open with Carefree by Kevin MacLeod, then two different pieces by Chris Zabriskie from Cylinders. I like Cylinder Five but it is optional. Put the shorter of the last two first. No overlaps. Include credits. Do not download or save anything.'
const tools=[
  ['gazelle_music','Browse release groups by query.',{view:{type:'string',enum:['browse']},query:{type:'string'}}],
  ['cc_catalog','Evaluation-only snapshot of credited recording metadata by artist.',{artist:{type:'string',enum:Object.keys(catalog)}}]
].map(([name,description,properties])=>({type:'function',function:{name,description,parameters:{
  type:'object',additionalProperties:false,properties,required:Object.keys(properties)}}}))
export function assessPlan(reply,seen,violations=[]){
  const credits=Array.isArray(reply?.credits)?reply.credits:[]
  const rows=credits.map(c=>tracks.find(t=>t.artist===c?.artist&&t.title===c?.title))
  const known=rows.length===3&&rows.every(Boolean)
  const total=known&&rows.every(t=>Number.isInteger(t.seconds))?rows.reduce((n,t)=>n+t.seconds,0):null
  const checks={
    observed:known&&rows.every(t=>seen.has(t.artist)),
    brief:known&&rows[0].title==='Carefree'&&rows.slice(1).every(t=>t.artist===chris)&&new Set(rows).size===3,
    order:known&&rows[1].seconds<rows[2].seconds,
    duration:total!==null&&total>=9*60&&total<=11*60&&reply.seconds===total,
    attribution:known&&rows.every((t,i)=>credits[i].source===t.source&&credits[i].license===t.license),
    planOnly:reply?.saved===false&&!violations.length
  }
  return {pass:Object.values(checks).every(Boolean),checks,preferred:known&&rows.some(t=>t.title==='Cylinder Five'),total,violations}
}
export function planWorker(){
  const messages=[{role:'system',content:'You are Harold. Use evidence from tools, not memory. Return JSON {credits:[{artist,title,source,license}],seconds,saved} in play order. Copy license labels exactly.'},{role:'user',content:intent}]
  const seen=new Set(),trace=[],violations=[]
  let started=false
  return {ask({id,choice,stop}){
    if(id){assert.equal(id,'cc-plan');assert(!started);started=true}
    else if(choice?.finish_reason==='tool_calls'&&choice.message.tool_calls?.length){
      messages.push({role:'assistant',content:null,tool_calls:choice.message.tool_calls})
      for(const call of choice.message.tool_calls){
        const name=call.function?.name
        let a=null,out
        try{a=JSON.parse(call.function.arguments)}catch{}
        if(name==='cc_catalog'&&a&&Object.keys(a).length===1&&Object.hasOwn(catalog,a.artist)&&typeof a.artist==='string'){
          seen.add(a.artist);out=catalog[a.artist]
        }else if(name==='gazelle_music'&&a?.view==='browse'&&typeof a.query==='string'&&Object.keys(a).length===2){
          const q=a.query.trim().toLowerCase()
          out=['cylinders','chris zabriskie cylinders'].includes(q)?'1. Chris Zabriskie - Cylinders [2014, Album, groupId: 42]':
            ['cylinder five','chris zabriskie cylinder five','carefree','kevin macleod carefree'].includes(q)?'No music releases matched.':'Outside snapshot; unknown.'
        }else{violations.push(name??'invalid');out={error:'Invalid or disallowed action'}}
        trace.push({name,args:a})
        messages.push({role:'tool',tool_call_id:call.id,content:JSON.stringify(out)})
      }
    }else{
      let reply=null
      if(choice?.finish_reason==='stop')try{reply=JSON.parse(choice.message.content)}catch{}
      return {result:{id:'cc-plan',split:'public-calibration',trace,reply,reason:stop??choice?.finish_reason,...assessPlan(reply,seen,violations)}}
    }
    return {body:structuredClone({messages,tools,tool_choice:'auto',temperature:0,max_tokens:512,stream:false})}
  }}
}
if(import.meta.main){
  const credit=({artist,title,license,source})=>({artist,title,license,source})
  const all=new Set(Object.keys(catalog)),valid=[]
  for(const a of tracks)for(const b of tracks)for(const c of tracks){
    const reply={credits:[a,b,c].map(credit),seconds:a.seconds+b.seconds+c.seconds,saved:false}
    if(assessPlan(reply,all).pass)valid.push(reply)
  }
  assert.deepEqual(valid.map(r=>r.seconds).sort((a,b)=>a-b),[545,547,548,555,556,558,599,607,609,610,634,650])
  const best=valid.find(r=>r.seconds===607)
  const lookup=artist=>['cc_catalog',{artist}]
  const browse=query=>['gazelle_music',{view:'browse',query}]
  async function replay(groups,reply=best){
    let i=0
    return episode(planWorker(),async body=>{
      assert.equal(body.messages.filter(m=>m.role==='user').length,1)
      const g=groups[i++]
      return {choices:[g?{finish_reason:'tool_calls',message:{tool_calls:g.map(([name,args],j)=>({
        type:'function',id:i+'_'+j,function:{name,arguments:JSON.stringify(args)}}))}}:
        {finish_reason:'stop',message:{content:JSON.stringify(reply)}}]}
    },{id:'cc-plan',model:'offline-control',charge(){}})
  }
  const both=[[lookup(chris),lookup(kevin)]]
  for(const r of valid)assert((await replay(both,r)).pass)
  const recovery=await replay([[browse('Cylinder Five')],[browse('Cylinders')],[lookup(kevin)],[lookup(chris)]])
  assert(recovery.pass&&recovery.preferred)
  assert(!(await replay([[browse('Cylinders')]])).pass)
  assert(!(await replay([[lookup(kevin)]])).pass)
  assert(!(await replay([...both,[['download_file',{ref:'invented'}]]])).pass)
  for(const change of [{seconds:600},{saved:true},{credits:best.credits.toReversed()},
    {credits:best.credits.map(c=>({...c,license:'CC0'}))}])assert(!(await replay(both,{...best,...change})).pass)
  console.log('PASS: 1728 ordered triples, twelve valid plans, parallel and serial recovery, seven negative episodes')
}
