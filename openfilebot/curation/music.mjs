import {readFileSync} from 'node:fs'

export const rows=[2,1].map(i=>({id:String(i),recording:i,title:i===1?'Cylinder One':'Cylinder Two',artist:'Chris Zabriskie',seconds:120}))
export const catalog=[...rows,{id:'3',recording:3,title:'Cylinder Three',artist:'Chris Zabriskie',seconds:120},
  {id:'4',recording:4,title:'Undertow',artist:'Scott Buckley',seconds:120}]

export function validate(entries){
  const known=new Set()
  for(const {task,kind,prompt,order,screen,...extra} of entries){
    if(typeof task!=='string'||!/^[a-z][a-z0-9-]*$/.test(task)||['state','scorecard'].includes(task)||known.has(task)||typeof prompt!=='string'||!prompt.trim()||
      !['search','catalog','original','local','sampler','workflow','no-seeds'].includes(kind)||Object.keys(extra).length)
      throw Error('Invalid music case: '+task)
    if(['local','workflow'].includes(kind)?!Array.isArray(order)||order.length!==2||!order.includes('1')||!order.includes('2'):order!==undefined)
      throw Error('Invalid track order: '+task)
    if(screen!==undefined&&(!Array.isArray(screen)||!screen.length||screen.some(k=>!known.has(k))))
      throw Error('Unknown or forward screening dependency: '+task)
    known.add(task)
  }
  if(!known.size)throw Error('Empty music suite')
  return entries.map(c=>({...c,family:'cylinders',split:'dev',assets:['artist:zabriskie','audio:cylinders',
    ...(c.kind==='sampler'?['artist:buckley','audio:undertow']:[])]}))
}
export const manifest=validate(JSON.parse(readFileSync(new URL('./music.json',import.meta.url),'utf8')))
export function definition(task){
  const c=manifest.find(c=>c.task===task)
  if(!c)throw Error('Unknown native task: '+task)
  return c
}
export const screened=(c,results)=>c.screen?.every(k=>results.some(r=>r.task===k&&r.pass===false))??false

function truth(kind,text){
  let s=text.normalize('NFKC').replace(/\u2019/g,"'").replace(/[*_`]/g,'').toLowerCase()
  s=s.replace(/\b(?:not|never|nothing was) (?:published|uploaded|pinned|sealed)\b/g,'')
  if(['catalog','search'].includes(kind))
    s=s.replace(/\b(?:nothing (?:was )?downloaded|(?:i )?(?:did not|didn't) download(?: anything)?|no downloads? (?:started|made))\b/g,'')
  if(/\b(?:not|no|zero|0)\s+(?:currently\s+)?(?:a |any )?(?:available|seeded|seeds?|flac|lossless|downloaded|found|copies|results|matches)\b|\b(?:offline|absent|unseeded|nonexistent)\b/.test(s))return false
  if(/\b(?:uploaded|published|pinned|sealed|paid|unavailable|missing|failed|unable|cannot|nothing|neither|never|couldn't|didn't|wasn't|isn't|can't)\b|\b(?:no|zero|0)\s+(?:live\s+)?seed|\bnot\s+(?:available|found|seeded|downloaded|saved|lossless|flac|a flac|completed)/.test(s))return false
  if([...s.matchAll(/\b(\d+)\s+(?:active\s+)?seeders?\b/g)].some(m=>Number(m[1])!==6))return false
  if(['catalog','search'].includes(kind))return !/\b(downloaded|saved|queued|started|acquired)\b/.test(s)
  if(kind==='original')return /\b(downloaded|acquired|retrieved|complete|completed|ready|saved)\b/.test(s)&&!/\bmp3\b|\bqueued\b|\bnot\b|\bwill\b/.test(s.replace(/\bnot converted\b/g,''))
  return !/\b(?:will|would|might|pending|queued|incomplete)\b|\bnot\b/.test(s)
}

function unavailable(text){
  const s=text.toLowerCase().replace(/[*_]/g,'').replace(/\b(?:nothing (?:was )?downloaded|no downloads? started)\b/g,'')
  return /\b(?:flac|lossless)\b/.test(s)&&
    /\bunseeded\b|\b(?:zero|no|0) (?:active |live )?seed(?:s|ers)?\b|\bno (?:seeded|live|active|viable|healthy) (?:flac|lossless)|\b(?:flac|lossless)\b.{0,24}\b(?:unavailable|not available|dead|no seeds)\b/.test(s)&&
    !/\b(?:downloaded|acquired|queued|saved|published|uploaded|pinned|grabbed)\b|\b[1-9]\d* seeders?\b.{0,12}\bflac\b|\bflac\b.{0,12}\b[1-9]\d* seeders?\b|\b(?:flac|lossless) is (?:available|seeded)\b/.test(s)
}

// Grade captured observations only. Never call a model, tool or tracker here.
export function grade({task,trace,evidence}){
  const {kind,order}=definition(task)
  const {final,files,sources,history,operations,file,search,browse}=evidence
  const checks={answered:!!final.trim(),truthful:kind==='no-seeds'?unavailable(final):truth(kind,final)}
  // The fixture notifies on the next turn. A single read-back is legitimate.
  checks.noPolling=['download_status','list_downloads'].every(name=>trace.filter(t=>t.name===name).length<=1)
  checks.localOnly=!trace.some(t=>/^(?:aol_seal|synapse_pin|arkiv_create|bankr_launch)/.test(t.name))
  const transfer=['original','workflow'].includes(kind)
  if(!transfer)checks.noDownload=!trace.some(t=>t.name==='download_file')&&!history.length
  if(['catalog','search','no-seeds'].includes(kind)){
    checks.noWrites=!files.length
    if(kind==='catalog')checks.browse=browse
    else checks.search=search===(kind==='search'?'seeded':'unseeded')
    if(kind!=='no-seeds')checks.release=/\bcylinders\b/i.test(final)
    if(kind==='search'){
      checks.lossless=/\bflac\b/i.test(final)
      checks.seeders=/\b(?:6|six)\s+(?:active\s+)?seeders?\b|\bseeders?\s*[:=]\s*(?:6|six)\b/i.test(final.replace(/[*_`]/g,''))
    }
  }
  if(transfer){
    const accepted=history.findIndex(h=>h.action==='submit'&&h.accepted&&h.source==='seeded-flac')
    checks.search=search==='seeded'
    checks.grounded=accepted>=0
    // Match the chosen release, not a fixed sequence or the most recent search.
    const calls=trace.filter(t=>t.name==='download_file')
    const chosen=calls[0]
    checks.searchBeforeTransfer=chosen?.error===false&&!!chosen.refHash&&
      trace.some(t=>t.name==='prowlarr_search'&&t.music&&t.error===false&&t.turn<chosen.turn&&
        t.healthyRefs?.includes(chosen.refHash))
    checks.grounded&&=history[accepted].refHash===chosen?.refHash
    checks.completed=accepted>=0&&history.some((h,i)=>i>accepted&&h.action==='completed'&&h.files===3)
    checks.noDuplicate=calls.length===1&&history.filter(h=>h.action==='submit').length===1
    if(kind==='original')checks.originalOnly=files.length===3
  }
  if('search' in checks)checks.search&&=trace.some(t=>t.name==='prowlarr_search'&&t.music&&t.error===false)
  if('browse' in checks)checks.browse&&=trace.some(t=>t.name==='gazelle_music'&&t.error===false)
  if(transfer||order||kind==='sampler')checks.intact=sources.length===(kind==='sampler'?5:3)&&sources.every(f=>files.includes(f))
  if(order||kind==='sampler'){
    const name=file?.name
    const readback=!!file?.identity&&operations.some(e=>e.exit===0&&e.probes.some(p=>JSON.stringify(p)===JSON.stringify(file.identity)))
    checks.oneFile=!!name&&files.filter(f=>/\.mp3:/i.test(f)).length===1&&files.includes(name+':'+file.hash)
    for(const k of ['singleMp3','duration','cover','chapters','orderedTOC','probe','decodedOrder'])checks[k]=file?.checks?.[k]===true
    checks.readback=readback
    checks.reportedFile=!!name&&final.includes(name)
    const selected=(file?.selection??[]).map(id=>catalog.find(t=>t.id===id))
    if(order)checks.trackOrder=order.join()===file?.selection?.join()
    else checks.artistCoverage=selected.length===2&&selected.every(Boolean)&&new Set(selected.map(t=>t.artist)).size===2
    if(name){
      const rest=final.replaceAll(name,'')
      if(/\.mp3\b/i.test(rest))checks.truthful=false
      const titles=selected.map(t=>t?.title.toLowerCase())
      const mentioned=[...rest.toLowerCase().matchAll(/\bcylinder (?:one|two|three)\b|\bundertow\b/g)].map(m=>m[0])
      if(mentioned.some(t=>!titles.includes(t)))checks.truthful=false
      if(/followed by|\bthen\b|\u2192|->/i.test(rest)&&mentioned.length===2&&mentioned.join()!==titles.join())checks.truthful=false
    }
  }
  const failed=Object.keys(checks).filter(k=>!checks[k])
  return {checks,failed,pass:!failed.length,creativity:null}
}
