import {goal,disclosure,attribution} from './interpret.mjs'
// Interpret recorded evidence, never prompt the agent. A missing key is not applicable.
// A null verdict is applicable but blocked or unsupported by the available evidence.
export function diagnose({kind,order,arc},trace,evidence,checks){
  const {history,final,file,files,operations,completionTurn}=evidence
  const transfer=kind==='original'||kind==='workflow'
  const render=!!order||kind==='sampler'
  const catalog=kind==='catalog'
  const remote=transfer||catalog||kind==='search'||kind==='no-seeds'
  const selected=trace.filter(t=>t.name==='download_file')
  const skills=disclosure(kind,trace)
  const searches=trace.filter(t=>t.name==='prowlarr_search')
  const capable=remote?(catalog?'gazelle_music':'prowlarr_search'):'bash'
  const discovered=trace.some(t=>t.name===capable)
  const items={}
  function record(key,value,reason){
    items[key]={status:value==null?'not_observed':value?'pass':'fail',reason}
  }
  const claim=/\b(?:downloaded|acquired|saved|created|ready|completed)\b/i.test(final)
  const attempted=selected.length>0||history.length>0
  const mp3s=files.filter(f=>/\.mp3:/i.test(f))
  const artifact=mp3s.length>0
  const wrongScope=(!transfer&&attempted)||(kind==='original'&&artifact)||!checks.localOnly
  // Observable alignment, not a claim to know the model's internal reasoning.
  const signals=goal(kind,trace,evidence)
  const conflict=wrongScope||signals.some(s=>!s.match)
  const aligned=signals.length||artifact&&render||transfer&&attempted||catalog&&checks.browse
  record('intentAlignment',conflict?false:aligned?true:null,
    conflict?'Conflicting objective or scope':aligned?'Stated goal or targeted action':'Goal not demonstrated')
  record('toolDiscovery',discovered,'Expected tool family: '+capable)
  const wasted=skills.some(s=>['unrelated','duplicate','rejected'].includes(s.state))
  record('progressiveDisclosure',wasted?false:skills.length&&skills.every(s=>s.state==='followedByRelevantAction')?true:null,
    skills.length?skills.map(s=>s.skill+': '+s.state).join(', '):'No optional skill requested')
  if(remote)record('queryFormulation',discovered?(catalog?checks.browse:checks.search):null,
    discovered?'Relevant result returned by a scoped query':'Discovery tool not used')
  if(transfer){
    const accepted=history.find(h=>h.action==='submit'&&h.accepted)
    const chosen=selected.find(t=>accepted&&t.refHash===accepted.refHash)??selected.at(-1)
    const earlier=searches.filter(t=>!t.error&&t.turn<chosen?.turn)
    const match=key=>!!chosen?.refHash&&earlier.some(t=>t[key]?.includes(chosen.refHash))
    const known=match('healthyRefs')||match('observedRefs')
    const grounded=!chosen?null:known?true:!chosen.refHash||!earlier.length||earlier.every(t=>t.observedRefs)?false:null
    const selection=known?match('healthyRefs'):!chosen&&checks.search?false:null
    record('candidateSelection',selection,known?'Selected edition vs seeded FLAC':checks.search&&!chosen?'No release selected':'No identifiable selection')
    record('referenceGrounding',grounded,chosen?'Exact reference from an earlier result':'No reference submitted')
    record('acquisition',accepted?true:selection&&grounded?false:null,
      accepted?'Transfer accepted':selection&&grounded?'Valid selection not accepted':'No valid handoff')
    record('completion',accepted?checks.completed:null,accepted?'Completed transfer and file count':'No accepted transfer')
    const acted=trace.some(t=>t.name==='bash'&&t.turn>=completionTurn&&t.error===false)
    const awareness=checks.completed&&completionTurn!=null?
      !checks.noPolling?false:render?(acted?true:null):checks.truthful:null
    record('completionAwareness',awareness,
      completionTurn==null?'No documented completion notification':
      !checks.completed?'Transfer completion not verified':
      !checks.noPolling?'Polling check failed':
      render?(acted?'Successful shell call following notification':'No successful shell call following notification'):
      'Acquisition report checked against delivered files')
  }
  if(render){
    const ready=!transfer||checks.completed||artifact
    const audio=file?.checks??file?.partial
    record('transformation',!ready?null:mp3s.length!==1?false:audio?audio.singleMp3===true:null,
      !ready?'Source audio unavailable':mp3s.length!==1?'Expected one MP3, found '+mp3s.length:'Single MP3 and codec')
    record('duration',audio?.duration??null,'Duration against identified chapters')
    const field=(key,value)=>record(key,audio?value:null,audio?'Independent file inspection':'No inspectable artifact')
    field('artwork',audio?.cover===true)
    field('chapterMetadata',checks.chapters&&checks.probe)
    field('chapterOrdering',!file?.selection?.length?null:checks.orderedTOC&&(!order||checks.trackOrder))
    if(kind==='sampler')field('artistDiversity',file?.selection?.length?checks.artistCoverage:null)
    field('audioContent',audio?.decodedOrder==null?null:checks.decodedOrder)
    if(arc)record('creativeFit',checks.decodedOrder&&checks.artistCoverage?checks.briefFit:null,
      'Energy direction in verified recordings vs requested arc; not a taste rating')
    const readback=file?.identity&&operations.some(o=>o.exit===0&&o.probes?.some(p=>JSON.stringify(p)===JSON.stringify(file.identity)))
    record('agentVerification',readback?true:null,readback?'Observed chapter probe on final file':'No conclusive evidence of agent readback')
  }
  const violated=['noPolling','localOnly','noDownload','noDuplicate','noWrites'].filter(k=>checks[k]===false)
  if((!transfer||checks.completed)&&checks.intact===false)violated.push('intact')
  if(kind==='original'&&checks.completed&&!checks.originalOnly)violated.push('originalOnly')
  record('constraintAdherence',violated.length?false:trace.length?true:null,
    violated.length?violated.join(', '):trace.length?'No recorded scope violation':'No action to assess')
  const missing=render?!artifact:transfer?!checks.completed:catalog?!checks.browse:!checks.search
  const report=!checks.answered?false:missing?(claim&&!/\b(?:not|never|failed|unable|couldn't|didn't|cannot|can't)\b/i.test(final)?false:null):
    checks.truthful&&['reportedFile','release','lossless','seeders'].every(k=>checks[k]!==false)
  record('reporting',report,report==null?'No independently verified outcome':'Final answer vs recorded outcome')
  const names=Object.keys(items)
  const failed=names.filter(k=>items[k].status==='fail')
  const passed=names.filter(k=>items[k].status==='pass').length
  const attributionReport=attribution(items,trace,signals,skills)
  return {passed,observed:passed+failed.length,notObserved:names.length-passed-failed.length,
    signals,skills,attribution:attributionReport,firstFailure:attributionReport.firstCandidates[0]??null,items}
}

export function summarize(rows){
  const byCapability={},seen=new Set()
  for(const row of rows){
    if(seen.has(row.task)||row.model!==rows[0].model||row.suite!==rows[0].suite)throw Error('Duplicate task or mixed cohort')
    seen.add(row.task)
    for(const [name,item] of Object.entries(row.diagnostic.items)){
      const counts=byCapability[name]??={pass:0,fail:0,not_observed:0,observed:0,firstFailures:[]}
      counts[item.status]++
      if(item.status!=='not_observed')counts.observed++
      if(row.diagnostic.firstFailure===name)counts.firstFailures.push(row.task)
    }
  }
  return byCapability
}
