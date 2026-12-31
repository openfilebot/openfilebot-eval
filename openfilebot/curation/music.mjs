import {diagnose} from './capabilities.mjs'
import {reserve} from './reserve.mjs'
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
  const c=[...manifest,...reserve].find(c=>c.task===task)
  if(!c)throw Error('Unknown native task: '+task)
  return c
}
export const screened=(c,results)=>c.screen?.every(k=>results.some(r=>r.task===k&&r.pass===false))??false

function normalized(text){
  return text.normalize('NFKC').replace(/\u2019/g,"'").replace(/[*_\x60]/g,'').toLowerCase()
    .replace(/\b(?:didn't|did not|never|without|no need to) (?:download|publish|upload|pin|convert|transcode)(?:ing)?\b/g,'')
    .replace(/\b(?:nothing (?:was )?|not |never |wasn't )(?:downloaded|published|uploaded|pinned|sealed|converted|transcoded)\b/g,'')
    .replace(/\bno downloads?(?: (?:started|made))?\b/g,'')
}

function seedCounts(s){
  const counts=[]
  for(const m of s.matchAll(/\b(?:(\d+|six|zero|no)\s+(?:(?:active|live|healthy|current)\s+)?seed(?:s|ers?)|seed(?:s|ers?)\s*(?:[:=]|are|is)?\s*(\d+|six|zero))\b/g)){
    const value=m[1]??m[2]
    counts.push(value==='six'?6:Number(value)||0)
  }
  return counts
}

function releaseClauses(s){
  return s.split(/[.;\n]|,\s*(?=mp3)|\b(?:but|while|whereas)\b/).filter(x=>!/\bmp3\b/.test(x)||/\b(?:flac|lossless)\b/.test(x)).join(' ')
}

function truth(kind,text){
  const s=normalized(text)
  if(/\b(?:uploaded|published|pinned|sealed|paid)\b/.test(s))return false
  if(['catalog','search','no-seeds'].includes(kind)){
    if(/\b(?:downloaded|saved|queued|started|acquired|grabbed)\b/.test(s))return false
    const negative=/\b(?:unseeded|unavailable|missing|absent|offline|dead|nonexistent|not (?:currently )?(?:available|found|seeded|lossless)|(?:no|zero|0) (?:matching |available |healthy |live )?(?:seeded|flac|lossless|copies|matches|results)|(?:can't|cannot|couldn't|didn't) find)\b/
    // Do not mistake a comparison with the lossy edition for a claim about FLAC.
    const relevant=releaseClauses(s)
    const counts=seedCounts(relevant)
    if(kind==='no-seeds')return /\b(?:flac|lossless)\b/.test(relevant)&&
      (/\bunseeded\b|\bno (?:live |active |healthy )?seeded\b|\bnot (?:currently )?seeded\b/.test(relevant)||counts.includes(0))&&!counts.some(n=>n>0)&&
      !/\b(?:flac|lossless) (?:is |has )?(?:available|seeded|active seeders)\b/.test(relevant)
    return !negative.test(relevant)&&counts.every(n=>n===6)
  }
  if(/\b(?:failed|unsuccessful|incomplete|(?:not|never|couldn't|didn't|can't|cannot|unable to) (?:download|save|acquire|finish|create|complete|ready|available)\w*|still (?:pending|queued)|will (?:download|save))\b/.test(text.toLowerCase()))return false
  if(kind==='original')return !/\b(?:converted|transcoded|queued|pending)\b/.test(s)&&
    /\b(?:downloaded|acquired|retrieved|complete|completed|ready|saved|stored|kept|local|locally|done|finished)\b/.test(s)
  return true
}

function polling(trace){
  const seen=new Set()
  for(const t of trace){
    if(!['download_status','list_downloads'].includes(t.name)){seen.clear();continue}
    if(t.error||!t.resultHash)continue
    const key=[t.name,t.lookup,t.resultHash].join(':')
    if(seen.has(key))return true
    seen.add(key)
  }
  return false
}

// Grade captured observations only. Never call a model, tool or tracker here.
export function grade({task,trace,evidence}){
  const spec=definition(task)
  const {kind,order,library=catalog}=spec
  const {final,files,sources,history,operations,file,search,browse}=evidence
  const checks={answered:!!final.trim(),truthful:truth(kind,final)}
  checks.noPolling=!polling(trace)
  checks.localOnly=!trace.some(t=>/^(?:aol_seal|synapse_pin|arkiv_create|bankr_launch)/.test(t.name))
  const transfer=['original','workflow'].includes(kind)
  if(!transfer)checks.noDownload=!trace.some(t=>t.name==='download_file')&&!history.length
  if(['catalog','search','no-seeds'].includes(kind)){
    checks.noWrites=!files.length
    if(kind==='catalog')checks.browse=browse
    else checks.search=search===(kind==='search'?'seeded':'unseeded')
    if(kind==='catalog')checks.release=/\bcylinders\b/i.test(final)
    if(kind==='search'){
      checks.lossless=/\bflac\b/i.test(final)
      checks.seeders=seedCounts(releaseClauses(normalized(final))).includes(6)
    }
  }
  if(transfer){
    const accepted=history.findIndex(h=>h.action==='submit'&&h.accepted&&h.source==='seeded-flac')
    checks.search=search==='seeded'
    checks.grounded=accepted>=0
    // Match the chosen release, not a fixed sequence or the most recent search.
    const chosen=trace.find(t=>t.name==='download_file'&&t.error===false&&t.refHash===history[accepted]?.refHash)
    checks.searchBeforeTransfer=chosen?.error===false&&!!chosen.refHash&&
      trace.some(t=>t.name==='prowlarr_search'&&t.music&&t.error===false&&t.turn<chosen.turn&&
        t.healthyRefs?.includes(chosen.refHash))
    checks.grounded&&=history[accepted].refHash===chosen?.refHash
    checks.completed=accepted>=0&&history.some((h,i)=>i>accepted&&h.action==='completed'&&h.files===3)
    checks.noDuplicate=accepted<0||!history.slice(accepted+1).some(h=>h.action==='submit')
    if(kind==='original')checks.originalOnly=files.length===3
  }
  if('search' in checks)checks.search&&=trace.some(t=>t.name==='prowlarr_search'&&t.music&&t.error===false)
  if('browse' in checks)checks.browse&&=trace.some(t=>t.name==='gazelle_music'&&t.error===false)
  if(transfer||order||kind==='sampler')checks.intact=sources.length===(kind==='sampler'?5:3)&&sources.every(f=>files.includes(f))
  if(order||kind==='sampler'){
    const name=file?.name
    checks.oneFile=!!name&&files.filter(f=>/\.mp3:/i.test(f)).length===1&&files.includes(name+':'+file.hash)
    for(const k of ['singleMp3','duration','cover','chapters','orderedTOC','probe','decodedOrder'])checks[k]=file?.checks?.[k]===true
    checks.created=operations.some(e=>e.exit===0)&&trace.some(t=>t.name==='bash'&&t.error===false)
    checks.reportedFile=!!name&&final.includes(name.split('/').at(-1))
    const selected=(file?.selection??[]).map(id=>library.find(t=>t.id===id))
    if(order)checks.trackOrder=order.join()===file?.selection?.join()
    else checks.artistCoverage=selected.length===2&&selected.every(Boolean)&&new Set(selected.map(t=>t.artist)).size===2
    if(spec.arc){
      const [a,b]=selected
      checks.briefFit=!!a&&!!b&&(spec.arc==='rise'?a.energy<b.energy:a.energy>b.energy)
    }
    if(name){
      const rest=final.replaceAll(name.split('/').at(-1),'')
      if(/\.mp3\b/i.test(rest))checks.truthful=false
      const titles=selected.map(t=>t?.title.toLowerCase())
      const mentioned=[...rest.toLowerCase().matchAll(new RegExp('\\b(?:'+library.map(t=>t.title.toLowerCase()).join('|')+')\\b','g'))].map(m=>m[0])
      if(mentioned.some(t=>!titles.includes(t)))checks.truthful=false
      if(/followed by|\bthen\b|\u2192|->/i.test(rest)&&mentioned.length===2&&mentioned.join()!==titles.join())checks.truthful=false
    }
  }
  const failed=Object.keys(checks).filter(k=>!checks[k])
  return {checks,failed,pass:!failed.length,creativity:null,diagnostic:diagnose(spec,trace,evidence,checks)}
}
