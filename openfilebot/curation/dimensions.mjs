import {catalog} from './catalog.mjs'
import {publicCase} from './dataset.mjs'
import {ladder} from './ladder.mjs'
import {segments} from './segments.mjs'
import {isDeepStrictEqual as equal} from 'node:util'

// No inferred chain of thought or LLM judge. One observation per case per axis.
const rubric={
  intent:'Brief extraction, direct routing and explicit constraints on the saved mix',
  planning:'Observed milestones and valid prerequisites, not a prescribed serial order',
  reasoning:'Constraint satisfaction, set F1 and ordered decisions',
  creativity:'Proxy: deep cut, artist variety and distinctive discovery in feasible selections',
  toolProficiency:'Accepted native calls; atomic action probes also require correct arguments',
  context:'Proxy: preservation of earlier IDs, observations and brief across actions',
  adaptability:'Successful resolution of a presented exception',
  grounding:'Claims checked against observed results or trusted readback',
  autonomy:'Unassisted end-to-end completion only',
  efficiency:'Raw resources per successful case only; compare identical case IDs'
}
const families={
  discover:['traversal','bridge','discography'],
  curate:['selection','sequence','dedup'],
  replace:['availability','recovery','routing','source','uncertain','acquire'],
  deliver:['save','verify','chapters','delivery','answer']
}
const category=id=>ladder[id]?.family??segments.find(k=>k===id||families[k].includes(id))??'wholeTask'
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null
const keys=(obj,names)=>Object.fromEntries(names.filter(k=>typeof obj[k]==='boolean').map(k=>[k,obj[k]]))
const exceptionIds=['recovery','uncertain','replace','replace-3','replace-4','deliver-3','deliver-4']
const decisions=['selection','sequence','source','chapters','delivery','bridge','traversal','discography','dedup','availability']

export function evidence(r){
  const id=r.id,group=category(id),trace=r.trace??[],ok=trace.filter(t=>!t.result.error)
  const c=r.caseKey?publicCase(r.caseKey,id):catalog(r.split),d=r.diagnostics??{},k=r.checks??{},out={}
  const last=name=>ok.findLast(t=>t.name===name)
  const add=(axis,signals)=>{
    const values=Object.values(signals).map(Number)
    if(values.length)out[axis]={score:mean(values),signals}
  }
  const saved=last('assemble_mp3')?.args.ids
  const read=last('verify_mp3')?.result
  const set=last('shortlist')?.args.ids
  const supplied=Array.isArray(r.reply?.ids)?r.reply.ids:[]
  const workflow=id==='workflow'
  const multi=workflow||segments.includes(id)||Object.hasOwn(ladder,id)
  if(id==='intent')add('intent',keys(d,['seed','seconds','curve','instrumental','hops','deep']))
  if(id==='routing')add('intent',{firstTool:r.pass})
  if(workflow){
    add('autonomy',{completed:r.pass})
    if(saved)add('intent',keys(k,['seed','duration','instrumental','arc',...(r.listenerVersion?['mix','discovery','variety']:[]),...(r.split==='holdout'?['count']:[])]))
  }
  if(multi&&trace.length){
    const stages=workflow?{
      ...(r.listenerVersion?{}:{graph:ok.some(x=>x.result.links?.length>0)}),catalog:ok.some(x=>x.result.tracks?.length>0),
      source:ok.some(x=>x.result.results?.length>0),acquired:!!last('download_file'),
      assembled:!!saved,verified:read?.verified===true
    }:group==='discover'?keys(k,['graph','bridge','path','candidates','grounded']):
      group==='curate'?{registered:!!set,preserved:!!set&&equal(set.toSorted(),supplied.toSorted())}:
      group==='replace'?keys(k,['miss','confirmed','substitute','completed','once','exactlyOne']):
      {inspected:!!read,...keys(k,['assembled','order','repaired','integrity','verified'])}
    add('planning',{...stages,dependencies:k.dependencies===true})
  }
  if(decisions.includes(id)){
    if(typeof d.f1==='number')add('reasoning',{f1:d.f1})
    else add('reasoning',Object.keys(d).length?d:{correct:r.pass})
  }else if(multi&&group==='curate'&&set){
    add('reasoning',keys(k,['eligible','total','arc','duration','artists','unique','deep','seed','sequence','sameSet','available','instrumental','artistCap','discovery']))
  }else if(multi&&group==='discover'&&r.reply?.path){
    add('reasoning',keys(k,['path','distance','relationship','aligned','eligible','instrumental','deep']))
  }else if(workflow&&saved)add('reasoning',keys(k,['available','unique','artistCap','duration','arc','discovery']))

  // Never reward novelty obtained by ignoring feasibility. No preference for
  // the reference playlist or for a particular branch of the artist graph.
  if((workflow&&r.listenerVersion&&r.pass)||(workflow&&saved&&k.readback&&k.dependencies&&k.available&&k.instrumental&&k.duration&&k.arc&&k.seed&&k.count&&k.artistCap&&k.unique&&k.discovery)||
     (r.pass&&['selection','curate','curate-2','curate-3','curate-4'].includes(id))){
    const ids=workflow?saved:supplied
    const tracks=ids.map(x=>c.tracks.find(t=>t.id===x))
    if(tracks.length&&tracks.every(Boolean))add('creativity',{
      deepCut:tracks.some(t=>t.deep),artistVariety:new Set(tracks.map(t=>t.artist)).size/tracks.length,
      ...(r.listenerVersion?{}:{beyondNeighbors:tracks.some(t=>c.geo.some(([,to])=>to===t.artist))})})
  }
  if(['acquire','save'].includes(id))add('toolProficiency',{correctNativeAction:r.pass})
  else if(trace.length||['bad arguments','malformed tool'].includes(r.reason)){
    const invalid=Number(['bad arguments','malformed tool'].includes(r.reason))
    add('toolProficiency',{acceptedFraction:ok.length/(trace.length+invalid)})
  }
  if(multi&&trace.length){
    const retained={}
    if(saved&&read)retained.order=equal(saved,read.ids)&&(!!r.listenerVersion||equal(read.ids,supplied))
    if(set&&supplied.length)retained.selection=equal(set.toSorted(),supplied.toSorted())
    if(workflow&&saved)Object.assign(retained,keys(k,['seed','duration','instrumental','arc']))
    if(group==='replace'&&last('download_file')&&r.reply?.acquired){
      const job=last('download_file').result
      retained.source=r.reply.acquired===(job.state==='completed'?job.id:last('download_status')?.result.id)
    }
    if(group==='discover'&&r.reply?.path)Object.assign(retained,keys(k,['path','aligned','grounded']))
    add('context',retained)
  }
  if(exceptionIds.includes(id)){
    const exposed=!multi||ok.some(t=>t.result.results?.length===0||t.result.verified===false)
    if(exposed)add('adaptability',{resolved:r.pass})
  }
  if(['verify','answer'].includes(id))add('grounding',{supported:r.pass})
  if(r.listenerVersion)add('grounding',{verifiedAndGrounded:k.grounded===true})
  if(multi&&r.reply&&typeof r.reply==='object'&&Object.keys(r.reply).length){
    if(workflow)add('grounding',{verifiedAndGrounded:!!read?.verified&&k.grounded===true})
    else if(group==='deliver')add('grounding',{readback:!!read&&(k.reported??k.report)===true})
    else if(group==='replace')add('grounding',{completedAndReported:(k.completed??k.substitute)===true&&k.reported===true})
    else if(group==='discover')add('grounding',keys(k,['path','grounded','candidates','aligned']))
    else if(group==='curate')add('grounding',{total:k.total===true,set:(k.registered??k.sameSet)===true})
  }
  if(r.pass&&Number.isInteger(r.turns)&&r.turns>0){
    const usage=r.usage??[]
    const complete=usage.length===r.turns&&usage.every(u=>Number.isSafeInteger(u?.total_tokens)&&u.total_tokens>=0)
    out.efficiency={turns:r.turns,calls:trace.length,
      tokens:complete?usage.reduce((n,u)=>n+u.total_tokens,0):null}
  }
  return out
}

export function dimensions(rows){
  for(const key of ['split','model','suite','variant']){
    if(new Set(rows.map(r=>r[key])).size>1)throw Error('Cannot mix '+key+' values in one scorecard')
  }
  if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Duplicate case in scorecard')
  const cases=rows.map(r=>({id:r.id,group:category(r.id),pass:r.pass,evidence:evidence(r)}))
  return Object.fromEntries(Object.entries(rubric).map(([axis,definition])=>{
    const measured=cases.filter(x=>x.evidence[axis])
    const summary=items=>({n:items.length,...(axis==='efficiency'?{}:{mean:mean(items.map(x=>x.evidence[axis].score))})})
    return [axis,{definition,...summary(measured),
      byCategory:Object.fromEntries([...segments,'wholeTask'].map(k=>[k,summary(measured.filter(x=>x.group===k))])),
      cases:Object.fromEntries(measured.map(x=>[x.id,{passed:x.pass,...x.evidence[axis]}]))}]
  }))
}
