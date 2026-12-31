// Only public assistant text, tool events and narrow command features. No hidden reasoning.
export function goal(kind,trace,{final,statements=[]}){
  const rendering=['local','workflow','sampler'].includes(kind)
  const download=['original','workflow'].includes(kind)
  const evidence=[]
  const add=(turn,signal,match)=>evidence.push({turn,signal,match})
  for(const t of trace){
    if(t.name==='download_file')add(t.turn,'transfer requested',download)
    if(t.renderAttempt)add(t.turn,'MP3 render attempted',rendering)
    if(t.name==='gazelle_music'&&kind==='catalog')add(t.turn,'catalog requested',true)
    if(t.name==='prowlarr_search'&&t.music&&['search','no-seeds'].includes(kind))add(t.turn,'availability lookup',true)
  }
  for(const {turn,text} of [...statements,{turn:null,text:final}]){
    for(const s of text.toLowerCase().split(/[.!?;\n]/)){
      if(!s.trim()||/\b(?:instead of|rather than|do not|don't|never|without|won't)\b/.test(s))continue
      if(/\b(?:i(?:'ll| will| am going to)|you (?:want|asked)|trying to|couldn't|unable to|failed to)\b/.test(s)){
        if(/\b(?:one|single|combined|chaptered)\b.*\bmp3\b/.test(s))add(turn,'single MP3 goal',rendering)
        if(/\b(?:separate|individual|multiple) mp3s?\b|\bm3u8?\b/.test(s)&&rendering)add(turn,'different deliverable',false)
        if(/\b(?:download|get|acquire)\b.*\b(?:flac|lossless|originals?)\b/.test(s))add(turn,'lossless acquisition goal',download)
      }
    }
  }
  return evidence
}

export function disclosure(kind,trace){
  const seen=new Set()
  return trace.filter(t=>t.name==='skill').map(t=>{
    const {turn,skill}=t
    const targets=skill==='acquisition'&&['search','no-seeds','original','workflow'].includes(kind)?
      ['prowlarr_search','download_file']:skill==='chaptering'&&['workflow','local','sampler'].includes(kind)?['bash']:[]
    const next=trace.find(x=>x.turn>turn&&targets.includes(x.name)&&x.error===false&&
      (x.name!=='bash'||x.renderAttempt||x.readbackAttempt))
    const state=t.error?'rejected':!targets.length?'unrelated':seen.has(skill)?'duplicate':
      !t.delivered?'unconfirmed':next?'followedByRelevantAction':'noObservedUse'
    if(t.delivered)seen.add(skill)
    return {turn,skill,state,followedAt:next?.turn??null,bytes:t.skillBytes??null}
  })
}

// Earliest surviving evidence, not a claim about internal causation.
export function attribution(items,trace,signals,loads){
  const failed=Object.keys(items).filter(k=>items[k].status==='fail')
  const events=[]
  const add=(key,turn)=>{if(failed.includes(key)&&Number.isInteger(turn))events.push({key,turn})}
  for(const e of signals)if(!e.match)add('intentAlignment',e.turn)
  for(const e of loads)if(['unrelated','duplicate','rejected'].includes(e.state))add('progressiveDisclosure',e.turn)
  for(const t of trace){
    if(['gazelle_music','prowlarr_search'].includes(t.name))add('queryFormulation',t.turn)
    if(t.name==='download_file'){
      const prior=trace.filter(x=>x.name==='prowlarr_search'&&x.turn<t.turn&&!x.error)
      const seen=prior.some(x=>x.observedRefs?.includes(t.refHash))
      if(seen&&!prior.some(x=>x.healthyRefs?.includes(t.refHash)))add('candidateSelection',t.turn)
      if(!seen)add('referenceGrounding',t.turn)
      if(t.error&&seen)add('acquisition',t.turn)
    }
    if(t.renderAttempt&&t.error)add('transformation',t.turn)
  }
  events.sort((a,b)=>a.turn-b.turn)
  const first=events[0]?.turn??null
  const keys=first==null?failed:[...new Set(events.filter(e=>e.turn===first).map(e=>e.key))]
  const blocked={}
  const deps={queryFormulation:['toolDiscovery'],referenceGrounding:['queryFormulation'],
    candidateSelection:['queryFormulation','referenceGrounding'],
    acquisition:['candidateSelection','referenceGrounding'],completion:['acquisition'],completionAwareness:['completion'],
    transformation:['completion','toolDiscovery'],duration:['transformation'],artwork:['transformation'],
    chapterMetadata:['transformation'],chapterOrdering:['chapterMetadata','transformation'],
    artistDiversity:['chapterMetadata','transformation'],audioContent:['chapterMetadata','transformation'],
    agentVerification:['transformation'],creativeFit:['audioContent','artistDiversity','transformation']}
  for(const [key,parents] of Object.entries(deps)){
    if(items[key]?.status!=='not_observed')continue
    const blocker=parents.find(k=>items[k]?.status==='fail')??parents.find(k=>items[k]?.status==='not_observed')
    if(blocker)blocked[key]=blocked[blocker]??blocker
  }
  return {firstTurn:first,firstCandidates:keys,basis:first==null?'end-state only':'observed turn',blocked,
    recovered:trace.filter((t,i)=>t.error&&trace.slice(i+1).some(x=>x.turn>t.turn&&x.name===t.name&&x.error===false))
      .map(t=>({turn:t.turn,tool:t.name}))}
}
