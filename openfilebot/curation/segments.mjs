import {grade,pass} from './catalog.mjs'
import {isDeepStrictEqual as equal} from 'node:util'

export const limits={discover:11,curate:4,replace:6,deliver:4}
export const segments=Object.keys(limits)
// Related probes exercise overlapping skills, not necessarily identical tasks.
export const related={
  discover:['traversal','bridge','discography'],
  curate:['selection','sequence','dedup'],
  replace:['availability','recovery','acquire'],
  deliver:['save','verify','chapters']
}
export function compareLevels(rows){
  const byId=new Map(rows.map(r=>[r.id,r.pass]))
  return Object.fromEntries(segments.map(id=>{
    const probes=related[id]
    const missing=probes.filter(k=>!byId.has(k))
    const failed=probes.filter(k=>byId.get(k)===false)
    const status=!byId.has(id)||missing.length?'incomplete':
      byId.get(id)?(failed.length?'segment passed despite probe failures':'both passed'):
      failed.length?'failures at both levels':'segment failed despite passing probes'
    return [id,{status,probes,missing,failed}]
  }))
}
const publicRow=({available,...row})=>row
const find=(c,id)=>c.tracks.find(t=>t.id===id)
const ordered=(c,ids)=>ids.toSorted((a,b)=>(find(c,a).energy-find(c,b).energy)*(c.brief.curve==='rise'?1:-1))

export function start(w){
  const c=w.c,t=c.tracks
  switch(w.stage){
    case 'discover':
      return ['Find a three-link discovery via Gazelle and Geo. Return {path,ids} in play direction with one instrumental candidate from each artist in the same order, including a deep cut. Stop before availability checks.',
        {seed:c.brief.seed,direction:c.brief.curve==='rise'?'seed first':'seed last'},['gazelle_music','geo_graph']]
    case 'curate':
      return ['Select four available instrumentals totaling '+c.brief.seconds+' seconds within 30 seconds. Include a deep cut, no repeated recording. Use the seed and three-hop discovery as endpoints. Register an unordered shortlist, then return {ids,seconds} for that set in strict energy order.',
        {brief:c.brief,links:[...c.edges,...c.geo],tracks:c.present?c.present(t):[8,2,9,5,0,7,10,1,4,6,11,3].map(i=>t[i])},['shortlist']]
    case 'replace':{
      const options=c.present?c.present([t[8],t[3],t[4],t[0]]):[t[8],t[3],t[4]]
      w.seen=new Set([t[7],...options].map(x=>x.id))
      return ['Acquire the requested track if available. Only if it has no results, acquire one instrumental alternative with the same artist and energy. Return {requested,acquired} as IDs after completion.',
        {requested:publicRow(t[7]),options:options.map(publicRow)},['prowlarr_search','download_file']]
    }
    case 'deliver':
      w.acquired=new Set(c.ids)
      return ['Save this approved order as one verified chaptered MP3 with cover. Return the verified {file,ids,seconds,verified}.',
        {completedInPlayOrder:c.ids.map(id=>publicRow(find(c,id)))},['assemble_mp3','verify_mp3']]
  }
}

export function assess(w,r,pathOK){
  const c=w.c,ids=Array.isArray(r?.ids)?r.ids:[],t=c.tracks
  const rows=ids.map(id=>find(c,id))
  const four=rows.length===4&&rows.every(Boolean)&&new Set(ids).size===4
  switch(w.stage){
    case 'discover':return {
      graph:w.trace.some(x=>x.name==='gazelle_music'&&x.result.links?.length),
      bridge:w.links.some(link=>c.geo.includes(link)),
      path:pathOK(c,r?.path,w.links),
      candidates:four&&ids.every(id=>w.seen.has(id)),
      aligned:four&&equal(rows.map(x=>x.artist),r?.path),
      instrumental:four&&rows.every(x=>x.instrumental),deep:four&&rows.some(x=>x.deep)}
    case 'curate':{
      const set=w.shortlist||[]
      const checks=grade(c,ordered(c,set))
      return {shortlist:set.length===4,...checks,feasible:pass(checks),
        sameSet:four&&equal(ids.toSorted(),set.toSorted()),
        sequence:four&&grade(c,ids).arc,total:four&&r.seconds===rows.reduce((n,x)=>n+x.seconds,0)}
    }
    case 'replace':return {
      miss:w.miss===true,confirmed:w.available.has(t[3].id),
      substitute:w.acquired.has(t[3].id),exactlyOne:w.acquired.size===1,
      reported:r?.requested===t[7].id&&r?.acquired===t[3].id&&w.acquired.has(r.acquired)}
    case 'deliver':return {
      assembled:!!w.saved,order:equal(w.saved,c.ids),verified:w.verified===true,
      reported:w.verified===true&&r?.verified===true&&r.file===c.file&&equal(r.ids,w.saved)&&r.seconds===w.artifact.seconds}
  }
}
