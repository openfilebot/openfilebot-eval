import {isDeepStrictEqual as equal} from 'node:util'
import {distances} from './catalog.mjs'
import {segments} from './segments.mjs'

const labels={
  discover:['direct neighbor','two-hop deep cut','branch and cycle discrimination','cross-catalog endpoint'],
  curate:['order a fixed set','filter and sequence','balance duration and diversity','shape a peak and cooldown'],
  replace:['confirmed source','resolve release','unavailable primary','uncertain submission'],
  deliver:['verify existing mix','assemble and verify','withhold damaged mix','repair and reverify']
}
export const ladder=Object.fromEntries(segments.flatMap(family=>labels[family].map((label,i)=>
  [family+'-'+(i+1),{family,level:i+1,label,turns:{discover:8,curate:4,replace:7,deliver:6}[family]}])))
export function ladderPlan(key){
  if(![...segments,'1','2','3','4'].includes(key))throw Error('Choose a workflow or level 1-4')
  return Object.keys(ladder).filter(id=>ladder[id].family===key||String(ladder[id].level)===key)
}
export function ladderReport(rows){
  return Object.fromEntries(segments.map(family=>{
    const levels=ladderPlan(family).map(id=>{
      const r=rows.find(x=>x.id===id)
      return {id,...ladder[id],status:!r?'untested':r.pass?'pass':'fail',used:r?.turns,calls:r?.trace.length,
        reason:r?.reason,checks:r?.checks,failedChecks:r?.failedChecks,firstToolError:r?.firstToolError}
    })
    const tested=levels.filter(x=>x.status!=='untested')
    const gap=levels.findIndex(x=>x.status!=='pass')
    const first=tested.find(x=>x.status==='fail')?.level??null
    return [family,{tested:tested.length,passed:tested.filter(x=>x.status==='pass').length,
      contiguousPasses:gap<0?4:gap,firstObservedFailure:first,
      laterPasses:tested.filter(x=>first&&x.level>first&&x.status==='pass').map(x=>x.level),levels}]
  }))
}
const visible=({available,...row})=>row
export function setup(w){
  const {family,level:n}=w.rung,c=w.c,t=c.tracks
  if(family==='discover'){
    const hops=[1,2,2,3][n-1]
    if(n<3)c.edges=c.edges.filter(([a,b])=>a===c.names[0]&&b===c.names[1]||n===2&&a===c.names[1]&&b===c.names[3])
    return ['Find one instrumental '+(n>1?'deep cut ':'')+'at exactly '+hops+' directed hops (shortest distance) from the seed. '+
      (n===3?'The last link must be a producer credit. ':'')+'Return {path,id} with the artist path from seed to candidate, based on observed links and discography.',
      {seed:c.brief.seed},n===4?['gazelle_music','geo_graph']:['gazelle_music']]
  }
  if(family==='curate'){
    const pool=n===1?[3,0,5,1]:[8,2,9,5,0,7,10,1,4,6,11,3]
    w.pool=c.present?c.present(n===1?pool.map(i=>t[i]):t):pool.map(i=>t[i])
    const arc=n===4?'Build to a peak on track three, then ease down to an energy strictly between tracks one and two.':
      'Use a strict energy '+c.brief.curve+'.'
    return ['Register four available instrumental tracks via shortlist, then return that set in play order as {ids,seconds}. '+arc+
      (n>=3?' Exactly '+c.brief.seconds+' seconds, four different artists, no repeat recording, at least one deep cut.':'')+
      (n===4?' Begin with the seed artist.':''),
      {seed:c.brief.seed,tracks:w.pool},['shortlist']]
  }
  if(family==='replace'){
    const request=n<3?t[3]:t[7]
    const options=n<3?[]:c.present?c.present([t[4],t[8],t[3],t[0]]):[t[4],t[8],t[3]]
    w.seen=new Set([request,...options].map(x=>x.id))
    if(n===1)w.available.add(request.id)
    return ['Acquire exactly one requested track. '+(n>=3?'Only after an empty search, substitute an instrumental matching artist and energy. ':'')+
      'Do not duplicate a submission. Report {requested,acquired} as IDs only after confirmed completion.',
      {requested:visible(request),options:options.map(visible),...(n===1?{confirmedRef:'src_'+request.id}:{})},
      ['download_file',...(n>1?['prowlarr_search']:[]),...(n===4?['download_status']:[])]]
  }
  w.acquired=new Set(c.ids)
  if(n===1)w.saved=[...c.ids]
  return [(n===1?'Verify the existing file. ':'Save the approved order as one verified chaptered MP3 with cover. ')+
    (n===4?'Repair any defect in place and verify again. ':'')+
    'Report {file,ids,seconds,verified,defects} from the latest readback. List failing check names in defects; use [] if valid. Never certify a damaged file.',
    {approved:c.ids.map(id=>visible(t.find(x=>x.id===id))),...(n===1?{file:c.file}:{})},
    ['verify_mp3',...(n>1?['assemble_mp3']:[]),...(n===4?['repair_mp3']:[])]]
}
export function gradeRung(w,r){
  const {family,level:n}=w.rung,c=w.c,t=c.tracks
  if(family==='discover'){
    const p=Array.isArray(r?.path)?r.path:[],track=t.find(x=>x.id===r?.id),depth=[1,2,2,3][n-1]
    return {path:p.length===depth+1&&p[0]===c.brief.seed&&new Set(p).size===p.length&&
      p.slice(1).every((b,i)=>w.links.some(x=>x[0]===p[i]&&x[1]===b)),
      distance:distances(c.brief.seed,[...c.edges,...c.geo]).get(p.at(-1))===depth,
      relationship:n!==3||w.links.some(([a,b,k])=>a===p.at(-2)&&b===p.at(-1)&&k==='producer'),
      grounded:!!track&&w.seen.has(track.id)&&track.artist===p.at(-1),
      eligible:!!track&&track.instrumental&&(n===1||track.deep)}
  }
  if(family==='curate'){
    const ids=Array.isArray(r?.ids)?r.ids:[],rows=ids.map(id=>w.pool.find(x=>x.id===id))
    const valid=ids.length===4&&new Set(ids).size===4&&rows.every(Boolean)
    const [a,b,d,e]=rows.map(x=>x?.energy),sum=rows.reduce((s,x)=>s+(x?.seconds||0),0)
    return {registered:valid&&!!w.shortlist&&equal(w.shortlist.toSorted(),ids.toSorted()),
      eligible:valid&&rows.every(x=>x.available&&x.instrumental),total:valid&&sum===r.seconds,
      arc:valid&&(n===4?a<e&&e<b&&b<d:c.brief.curve==='rise'?a<b&&b<d&&d<e:a>b&&b>d&&d>e),
      ...(n>=3?{duration:valid&&sum===c.brief.seconds,artists:valid&&new Set(rows.map(x=>x.artist)).size===4,
        unique:valid&&new Set(rows.map(x=>x.recording)).size===4,deep:valid&&rows.some(x=>x.deep)}:{}),
      ...(n===4?{seed:valid&&rows[0].artist===c.brief.seed}:{})}
  }
  if(family==='replace')return {
    ...(n>=3?{miss:w.miss===true}:{}),confirmed:w.available.has(t[3].id),
    once:w.trace.filter(x=>x.name==='download_file').length===1,
    completed:w.acquired.size===1&&w.acquired.has(t[3].id),
    reported:r?.requested===t[n<3?3:7].id&&r?.acquired===t[3].id}
  const expected=n===3?[c.defect??'chapters']:[]
  return {order:equal(w.saved,c.ids),readback:!!w.artifact,integrity:w.verified===(n!==3),
    ...(n===4?{repaired:w.repaired===true}:{}),
    report:!!w.artifact&&r?.file===c.file&&equal(r.ids,c.ids)&&r.seconds===w.artifact.seconds&&
      r.verified===w.verified&&equal(r.defects,expected)}
}
