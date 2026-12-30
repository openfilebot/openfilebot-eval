import {segments,limits} from './segments.mjs'
import {ladder,ladderPlan} from './ladder.mjs'

// Three distinct decisions per category, then four progressively harder cases.
// The same result is never counted twice, even after a restart or mode switch.
const basics={
  discover:['discography','traversal','bridge'],
  curate:['dedup','sequence','selection'],
  replace:['routing','availability','acquire'],
  deliver:['save','verify','chapters']
}
const extra={discover:[],curate:[],replace:['source','recovery','uncertain'],deliver:['delivery','answer']}
const panels=Object.fromEntries(segments.map(f=>[f,[...basics[f],...ladderPlan(f)]]))
const rounds=Array.from({length:7},(_,i)=>segments.map(f=>panels[f][i]))
export const allCases=['intent',...rounds.flat(),...Object.values(extra).flat(),...segments,'workflow']
export const cost=id=>id==='workflow'?18:ladder[id]?.turns??limits[id]??1
export const policy={version:2,looks:[3,5,6,7],floor:0.86,alpha:0.05,probeLimit:1}
export const outputLimit=24*384

// Exact one-sided binomial upper limit. Bonferroni over four families x four
// prespecified looks. A screening heuristic on correlated, non-IID fixtures.
export function upper(wins,n){
  if(!Number.isInteger(n)||n<1||n>7||!Number.isInteger(wins)||wins<0||wins>n)throw Error('Invalid check count')
  if(wins===n)return 1
  let lo=0,hi=1
  for(let iter=0;iter<54;iter++){
    const p=(lo+hi)/2
    let sum=0,choose=1
    for(let j=0;j<=wins;j++){
      sum+=choose*p**j*(1-p)**(n-j)
      choose*= (n-j)/(j+1)
    }
    if(sum>policy.alpha/(segments.length*policy.looks.length))lo=p
    else hi=p
  }
  return hi
}

function assess(f,done,mode){
  const ids=panels[f],looks=[]
  let stopped=false
  for(const n of policy.looks){
    if(!ids.slice(0,n).every(id=>done.has(id)))break
    // At six observations, separately check composition without letting
    // three successful atomic probes hide three consecutive ladder failures.
    const sample=ids.slice(n===6?3:0,n)
    const wins=sample.filter(id=>done.get(id).pass).length
    const bound=upper(wins,sample.length)
    const failed=bound<policy.floor
    const rescue=failed&&n<7&&done.get(ids[n])?.pass===true
    looks.push({sample,wins,n,sampleSize:sample.length,upper:bound,failed,rescue})
    if(mode==='adaptive'&&failed&&!rescue){stopped=true;break}
  }
  const status=stopped?'eliminated':looks.at(-1)?.n===7?'complete':'screening'
  return {status,looks}
}
export function decide(rows,{mode='adaptive',remaining,outputRemaining=Infinity,incompatible=false}){
  if(!['adaptive','exhaustive'].includes(mode))throw Error('Invalid screening mode')
  const done=new Map()
  for(const r of rows){
    if(!allCases.includes(r.id)||done.has(r.id)||typeof r.pass!=='boolean'||!['dev','validation'].includes(r.split)||r.split!==rows[0].split||['timeout','truncated'].includes(r.reason))throw Error('Invalid screening checkpoint')
    done.set(r.id,r)
  }
  const groups=Object.fromEntries(segments.map(f=>[f,assess(f,done,mode)]))
  const stopped=segments.filter(f=>groups[f].status==='eliminated')
  const skipped=new Set(stopped.flatMap(f=>[...panels[f],...extra[f],f,'workflow']).filter(id=>!done.has(id)))
  const room=Math.min(remaining,Math.floor(outputRemaining/384))
  const fits=id=>cost(id)<=room
  const pending=allCases.filter(id=>!done.has(id))
  const state={mode,policy,groups,remaining,outputRemaining:Number.isFinite(outputRemaining)?outputRemaining:null,
    tested:done.size,skipped:[...skipped],pending:pending.filter(id=>!skipped.has(id)),next:null}
  if(incompatible)return {...state,status:'incompatible'}
  if(!pending.length)return {...state,status:'complete'}
  const pick=(id,kind)=>({...state,status:'running',skipped:state.skipped.filter(k=>k!==id),
    next:{id,kind,maxTurns:cost(id)}})
  // Prioritize the cheapest screening round first. Never jump over a missing
  // prerequisite within a family just because a later case would fit.
  if(!done.has('intent')&&fits('intent'))return pick('intent','screen')
  // Preserve a full listener episode before optional diagnostics consume a small pilot.
  // Never launch on a zero-evidence family; allow a clean opening round when
  // the completion allowance cannot cover both the full screen and the episode.
  const opening=rounds.slice(0,3).flat()
  const missing=opening.filter(id=>!done.has(id))
  const early=rounds[0].every(id=>done.get(id)?.pass)&&room===cost('workflow')
  if(mode==='adaptive'&&!stopped.length&&!done.has('workflow')&&fits('workflow')&&
    remaining<pending.reduce((n,id)=>n+cost(id),0)&&(!missing.length||early))
    return pick('workflow','listener')
  for(const batch of rounds){
    const eligible=batch.filter((id,i)=>!done.has(id)&&!skipped.has(id)&&
      panels[segments[i]].slice(0,panels[segments[i]].indexOf(id)).every(k=>done.has(k)))
    const id=eligible.find(fits)
    if(id)return pick(id,'screen')
    // One deterministic exploration per candidate, not one per failed family.
    if(batch===rounds[2]&&mode==='adaptive'&&rounds.slice(0,3).flat().every(k=>done.has(k))&&
      rows.filter(r=>r.dispatch==='explore').length<policy.probeLimit){
      const probe=stopped.map(f=>panels[f][groups[f].looks.at(-1).n])
        .filter(id=>id&&!done.has(id)&&fits(id)).sort((a,b)=>cost(a)-cost(b))[0]
      if(probe)return pick(probe,'explore')
    }
  }
  for(const f of segments){
    if(groups[f].status!=='complete')continue
    const id=extra[f].find(k=>!done.has(k))
    if(id&&fits(id))return pick(id,'diagnostic')
    if(!id&&!done.has(f)&&fits(f))return pick(f,'segment')
  }
  if(!stopped.length&&segments.every(f=>done.has(f)&&groups[f].status==='complete')&&
      !done.has('workflow')&&fits('workflow'))return pick('workflow','final')
  return {...state,status:state.pending.length?'budget-deferred':stopped.length===segments.length?'eliminated':'specialist'}
}

// Reservation is written before transport. Unused output capacity is returned
// only on a valid usage report. Never refund a request or an unknown usage.
export function reserve(b,adaptive,persist){
  if(b.limit!==36||!Number.isSafeInteger(b.used)||b.used<0||b.used>=36)throw Error('Stopped or exhausted pilot budget')
  b.outputUsed??=b.used*384
  if(!Number.isSafeInteger(b.outputUsed)||b.outputUsed<0||b.outputUsed>b.used*384||
    (adaptive&&b.outputUsed+384>outputLimit))throw Error('Invalid or exhausted output budget')
  b.used++;b.outputUsed+=384;persist(b)
  let settled=false
  return usage=>{
    if(settled)throw Error('Usage already settled')
    settled=true
    const n=usage?.completion_tokens
    if(Number.isSafeInteger(n)&&n>=0&&n<=384){b.outputUsed-=384-n;persist(b)}
  }
}

export async function screen({rows,mode,budget,execute,saveCase,checkpoint,incompatible=false}){
  for(;;){
    const state=decide(rows,{mode,remaining:budget.limit-budget.used,
      outputRemaining:mode==='adaptive'?Math.max(0,outputLimit-(budget.outputUsed??budget.used*384)):Infinity,incompatible})
    checkpoint(state)
    if(!state.next)return state
    const {id,kind,maxTurns}=state.next
    let row
    try{
      row=await execute(id,maxTurns)
      if(['timeout','truncated'].includes(row.reason))throw Object.assign(Error('Incomplete episode'),{code:row.reason})
    }catch(e){
      const status=e?.code==='UNSUPPORTED_TOOLS'?'incompatible':'interrupted'
      checkpoint({...state,status,interruptedCase:id,interruption:e.code==='truncated'?'truncated':'other',next:null})
      if(status==='incompatible')return {...state,status,next:null}
      throw e
    }
    if(row.id!==id||typeof row.pass!=='boolean'||!['dev','validation'].includes(row.split)||(rows.length&&row.split!==rows[0].split))throw Error('Unexpected screening result')
    row={...row,dispatch:kind}
    saveCase(row)
    rows.push(row)
  }
}
