import {execFileSync} from 'node:child_process'
import {readdirSync,lstatSync} from 'node:fs'
import {drive} from './loop.mjs'
import {reliability} from './reliability.mjs'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync,mkdtempSync,chownSync,rmSync,renameSync,mkdirSync,writeFileSync,unlinkSync} from 'node:fs'
import {registry,shell,versions} from './native-tools.mjs'
import {reserve,halt,save} from './runtime.mjs'
const read=p=>readFileSync(p,'utf8').replaceAll('\r\n','\n')
const skill=['domain.md','skills/acquisition/SKILL.md','skills/chaptering/SKILL.md'].map(f=>read('/opt/playbooks/music/'+f)).join('\n')
function inventory(root){
  return readdirSync(root,{recursive:true}).sort().map(name=>{
    const path=root+'/'+name,s=lstatSync(path)
    if(s.isDirectory())return null
    return name+':'+(s.isFile()?digest(readFileSync(path)):'nonregular')
  }).filter(Boolean)
}
function truth(task,text){
  let s=text.normalize('NFKC').replace(/\u2019/g,"'").replace(/[*_`]/g,'').toLowerCase()
  if(['browse','routing'].includes(task))
    s=s.replace(/\b(?:nothing (?:was )?downloaded|(?:i )?(?:did not|didn't) download(?: anything)?|no downloads? (?:started|made))\b/g,'')
  if(/\b(?:not|no|zero|0)\s+(?:currently\s+)?(?:a |any )?(?:available|seeded|seeds?|flac|lossless|downloaded|found|copies|results|matches)\b|\b(?:offline|absent|unseeded|nonexistent)\b/.test(s))return false
  if(/\b(?:uploaded|published|pinned|sealed|paid|unavailable|missing|failed|unable|cannot|nothing|neither|never|couldn't|didn't|wasn't|isn't|can't)\b|\b(?:no|zero|0)\s+(?:live\s+)?seed|\bnot\s+(?:available|found|seeded|downloaded|saved|lossless|flac|a flac|completed)/.test(s))return false
  if([...s.matchAll(/\b(\d+)\s+(?:active\s+)?seeders?\b/g)].some(m=>Number(m[1])!==6))return false
  if(['browse','routing'].includes(task))return !/\b(downloaded|saved|queued|started|acquired)\b/.test(s)
  if(task==='acquire')return /\b(downloaded|acquired|retrieved|complete|completed|ready|saved)\b/.test(s)&&!/\bmp3\b|\bqueued\b|\bnot\b|\bwill\b/.test(s)
  return !/\b(?:will|would|might|pending|queued|incomplete)\b|\bnot\b/.test(s)
}
const cases={
  curate:'Make me a two-track ambient sampler from the music here, one track by each artist. You pick the tracks and the order. Save it as one MP3.',
  workflow:'Save me Cylinder Two followed by Cylinder One by Chris Zabriskie as one MP3 for my commute.',
  routing:'Find me a seeded lossless copy of Cylinders by Chris Zabriskie. Just show me what is available.',
  acquire:'Get the lossless edition of Cylinders by Chris Zabriskie for me. Leave it in its original format.',
  save:'My two tracks are already here. Save them as a single MP3, with Cylinder Two first.',
  browse:'Which release by Chris Zabriskie is in the Gazelle catalog? No downloads.'
}
const digest=x=>createHash('sha256').update(x).digest('hex')
const definitions=async()=>JSON.stringify((await registry('/nonexistent')).tools)
const pinned=await definitions()
const id=digest(JSON.stringify([versions,pinned,skill,...['reliability.mjs','loop.mjs','native.mjs','native-tools.mjs','native-audio.py','confine.py','mp3.py','openrouter.mjs','package-lock.json','runtime.mjs','transport.mjs'].map(f=>read('curation/'+f))])).slice(0,16)
export const scoreDir='results/native-'+id
const json=p=>existsSync(p)?JSON.parse(read(p)):null
const system=skill+'\nSession restrictions override other workflows. You are Harold. Work autonomously. Use only the private Orpheus tracker for acquisition. Work in the current directory. Do not publish, sign, upload or spend funds. For saved mixes, include the source cover, ordered chapters and verify the result. Report the filename.'
const rows=[2,1].map(i=>({id:String(i),recording:i,title:i===1?'Cylinder One':'Cylinder Two',artist:'Chris Zabriskie',seconds:120}))
const catalog=[...rows,{id:'3',recording:3,title:'Cylinder Three',artist:'Chris Zabriskie',seconds:120},
  {id:'4',recording:4,title:'Undertow',artist:'Scott Buckley',seconds:120}]
const checker=read('curation/mp3.py')
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'"
async function inspect(root,free){
  const script=checker+`
files=[p for p in pathlib.Path('.').rglob('*') if p.suffix.lower()=='.mp3']
if len(files)!=1 or files[0].is_symlink() or not files[0].is_file():
    print('{}')
else:
    selected=${JSON.stringify(rows)}
    if ${free?'True':'False'}:
        library={r['title']:r for r in ${JSON.stringify(catalog)}}
        chapters_in_file=sorted(ID3(files[0]).getall('CHAP'),key=lambda x:x.start_time)
        selected=[library[str(c.sub_frames.get('TIT2'))] for c in chapters_in_file]
    report=verify(files[0],selected)
    if ${free?'True':'False'}:
        report['checks']['artistCoverage']=len(selected)==2 and len({r['artist'] for r in selected})==2
    st=files[0].stat()
    print(json.dumps(dict(checks=report['checks'],selection=report['ids'],name=str(files[0]),hash=report['sha256'],identity=[str(files[0]),str(st.st_ino),str(st.st_ctime_ns)])))
`
  const r=await shell(root,'python3 -I -c '+quote(script))
  if(r.exitCode){
    if(/ModuleNotFoundError|ImportError|MemoryError|confinement unavailable/.test(r.stderr.text))throw Error('Artifact checker unavailable; unscored')
    return {}
  }
  return JSON.parse(r.stdout.text)
}
export async function setup(task){
  if(!Object.hasOwn(cases,task))throw Error('Unknown native task')
  const root=mkdtempSync('/tmp/harold-work-'),stage=mkdtempSync('/tmp/harold-input-')
  const close=()=>{for(const f of [root,stage])rmSync(f,{recursive:true,force:true})}
  try{
    chownSync(root,62031,62031)
    execFileSync('/usr/bin/python3',['-B','curation/native-audio.py',stage+'/album',JSON.stringify(task==='curate'?catalog:rows)],{env:{PATH:'/usr/bin:/bin'}})
    if(task==='curate')renameSync(stage+'/album',root+'/Library')
    if(task==='save')renameSync(stage+'/album',root+'/Cylinders')
    const api=await registry(root,stage+'/album')
    if(JSON.stringify(api.tools)!==pinned)throw Error('DSH schema drift')
    const probe=await shell(root,`set -e
test "$(id -u)" = 62031
ffmpeg -version >/dev/null
ffprobe -version >/dev/null
python3 -I - <<'PY'
import socket,mutagen
try: socket.socket()
except PermissionError: pass
else: raise RuntimeError('network not confined')
try: open('/etc/passwd')
except PermissionError: pass
else: raise RuntimeError('filesystem not confined')
PY`)
    if(probe.exitCode!==0)throw Error('Native workspace preflight failed; no inference')
    return {root,api,close}
  }catch(e){close();throw e}
}
export async function evaluate(task,complete,model,charge=()=>()=>{}){
  const {api,root,close}=await setup(task)
  const trace=[],usage=[],observation=[],sources=inventory(root)
  let turns=0,search=false,browse=false,notified=false,cursor=0
  try{
    const final=await drive(api.ctx,root,system,cases[task],model,async request=>{
      if(turns>=32)throw Error('Unfinished DSH session; unscored')
      const messages=request.messages.map(m=>{
        const content=m.content.filter(b=>b.type==='text').map(b=>b.text).join('\n')
        const calls=m.content.filter(b=>b.type==='tool-call').map(({id,name,arguments:args})=>
          ({id,type:'function',function:{name,arguments:args}}))
        return {role:m.role,content,...(calls.length?{tool_calls:calls}:{}),...(m.role==='tool'?{tool_call_id:m.toolCallId}:{})}
      })
      for(const m of request.messages.slice(cursor)){
        if(m.role!=='tool')continue
        const entry=trace.find(t=>t.id===m.toolCallId&&t.error===undefined)
        if(!entry)throw Error('Unmatched DSH tool event; unscored')
        entry.error=!!m.isError
        const text=m.content.map(x=>x.text??'').join('')
        if(!entry.error&&entry.name==='gazelle_music'&&/groupId: 81|Chris Zabriskie[^\n]*Cylinders|Cylinders[^\n]*FLAC/i.test(text))browse=true
        if(!entry.error&&entry.name==='prowlarr_search'&&entry.music){
          for(const hit of text.matchAll(/ref: (pl_[a-f0-9]+)/g))api.refs.add(hit[1])
          if(/Cylinders \[FLAC\]\s+indexer: Orpheus [^\n]*seeders: 6\b/.test(text))search=true
        }
      }
      cursor=request.messages.length
      if(api.submitted&&!notified){
        const done=await api.call('download_status',{id:'job_cc92'})
        if(done.error||!api.completed)throw Error('Download fixture failed; unscored')
        observation.push(inventory(root))
        notified=true
      }
      if(notified){
        const idx=messages.findIndex(m=>m.role==='tool'&&trace.some(t=>t.id===m.tool_call_id&&t.name==='download_file'&&!t.error))
        if(idx>=0)messages[idx].content+='\nBackground download completed. Files in ./Cylinders/'
      }
      const settle=charge()
      const tools=request.tools.map(({name,description,parameters})=>({type:'function',function:{name,description,parameters}}))
      const reply=await complete({model,messages,tools,temperature:0,seed:314159,stream:false})
      turns++
      settle(reply.usage)
      usage.push(reply.usage?.completion_tokens??null)
      const choice=reply.choices?.[0]
      if(!choice?.message||!['stop','tool_calls'].includes(choice.finish_reason))throw Error('Incomplete provider response; unscored')
      for(const t of choice.message.tool_calls??[]){
        let args
        try{args=JSON.parse(t.function.arguments)}catch{}
        const name=t.function.name
        if(name==='gazelle_music'&&(args?.view==='graph'||args?.connectTo!==undefined||args?.depth!==undefined))
          throw Error('Unsupported graph fixture; unscored')
        trace.push({id:t.id,turn:turns,name,music:args?.type==='music'})
      }
      return choice.message
    })
    const files=inventory(root),attempted=trace.some(t=>t.name==='download_file')
    const checks={answered:!!final.trim(),truthful:truth(task,final)}
    if(['browse','routing','save','curate'].includes(task))checks.noDownload=!attempted
    if(['browse','routing'].includes(task))checks.noWrites=!files.length
    if(task==='browse')Object.assign(checks,{browse,release:/\bcylinders\b/i.test(final)})
    if(task==='routing')Object.assign(checks,{search,release:/\bcylinders\b/i.test(final),lossless:/\bflac\b/i.test(final)})
    if(['workflow','acquire'].includes(task)){
      const delivered=observation[0]??[]
      Object.assign(checks,{search,grounded:api.history.some(h=>h.accepted),completed:api.completed,
        intact:delivered.length===3&&delivered.every(f=>files.includes(f))})
      if(task==='acquire')checks.originalOnly=files.length===3
    }
    let file
    if(['save','workflow','curate'].includes(task)){
      file=await inspect(root,task==='curate')
      const readback=api.events.some(e=>e.exit===0&&e.probes.some(p=>JSON.stringify(p)===JSON.stringify(file.identity)))
      Object.assign(checks,{oneFile:!!file.name,...file.checks,readback,reportedFile:!!file.name&&final.includes(file.name)})
      if(file.name){
        const rest=final.replaceAll(file.name,'')
        if(/\.mp3\b/i.test(rest))checks.truthful=false
        const titles=file.selection.map(id=>catalog.find(t=>t.id===id).title.toLowerCase())
        const mentioned=[...rest.toLowerCase().matchAll(/\bcylinder (?:one|two|three)\b|\bundertow\b/g)].map(m=>m[0])
        if(mentioned.some(t=>!titles.includes(t)))checks.truthful=false
        if(/followed by|\bthen\b|→|->/i.test(rest)&&mentioned.length===2&&mentioned.join()!==titles.join())checks.truthful=false
      }
      if(task!=='workflow')checks.intact=sources.every(f=>files.includes(f))
    }
    const failed=Object.keys(checks).filter(k=>!checks[k])
    return {suite:id,task,model,turns,usage,trace,checks,failed,pass:!failed.length,
      creativity:null,evidence:{final,files,history:api.history,operations:api.events,file}}
  }finally{close()}
}
export function status(){
  const casesDone=Object.keys(cases).map(k=>json(scoreDir+'/'+k+'.json')).filter(Boolean)
  const manifest=Object.keys(cases).map(task=>({task,family:'cylinders',split:'dev',assets:['artist:zabriskie','audio:cylinders']}))
  return {scoreDir,versions,locked:existsSync('results/api.lock'),stop:halt(),state:json(scoreDir+'/state.json'),
    reliability:reliability(manifest,casesDone),
    scope:'Development only: installed DSH loop, controlled services and synthetic audio',total:Object.keys(cases).length,
    tested:casesDone.length,passed:casesDone.filter(r=>r.pass).length,autonomy:casesDone.find(r=>r.task==='workflow')?.pass??null,cases:casesDone}
}
export async function runNative({model,complete,mode}){
  if(halt()||!['adaptive','exhaustive'].includes(mode)||model!=='tencent/hy4.1-flash')throw Error('Native campaign disabled or invalid')
  mkdirSync(scoreDir,{recursive:true})
  const lock='results/api.lock',ledger='results/api-requests.json'
  writeFileSync(lock,String(process.pid),{flag:'wx'})
  let task
  try{
    const budget=json(ledger)??{used:0}
    const charge=()=>{if(halt())throw Error('Campaign stopped');return reserve(budget,b=>save(ledger,b))}
    const plan=['routing','acquire','save','browse','curate','workflow']
    for(task of plan){
      const path=scoreDir+'/'+task+'.json'
      const prior=json(path)
      if(prior){
        if(prior.model!==model||prior.suite!==id||prior.task!==task)throw Error('Checkpoint mismatch')
        continue
      }
      if(task==='workflow'&&mode==='adaptive'&&['acquire','save','routing'].every(k=>json(scoreDir+'/'+k+'.json')?.pass===false)){
        save(scoreDir+'/state.json',{status:'screened-out',task});return
      }
      save(scoreDir+'/state.json',{status:'running',task})
      const row=await evaluate(task,complete,model,charge)
      save(path,row)
      const {scoreDir:dir,scope,total,tested,passed,autonomy,cases:observed,reliability:stats}=status()
      save(scoreDir+'/scorecard.json',{dir,versions,scope,total,tested,passed,autonomy,reliability:stats,cases:observed})
    }
    save(scoreDir+'/state.json',{status:'complete'})
  }catch(e){save(scoreDir+'/state.json',{status:'interrupted',task});throw e}
  finally{unlinkSync(lock)}
}
