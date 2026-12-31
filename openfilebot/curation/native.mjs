import {execFileSync} from 'node:child_process'
import {manifest,definition,screened,rows,catalog,grade} from './music.mjs'
import {drive} from './loop.mjs'
import {reliability} from './reliability.mjs'
import {createHash} from 'node:crypto'
import {readdirSync,lstatSync,readFileSync,existsSync,mkdtempSync,chownSync,rmSync,renameSync,mkdirSync,writeFileSync,unlinkSync} from 'node:fs'
import {registry,shell,versions,harold} from './native-tools.mjs'
import {reserve,halt,save} from './runtime.mjs'
const read=p=>readFileSync(p,'utf8').replaceAll('\r\n','\n')
// Use the installed policy, not a second, benchmark-specific routing prompt.
const policy=read('/opt/agent/profile.acp.patch.yml').match(/MEDIA REQUESTS: .*?Publish only when authorized\./)?.[0]
if(!policy)throw Error('Updated OpenFileBot media policy required; music evaluation unscored')
const system=[policy,harold.soul,
  'Session restrictions override other workflows. Use only the current workspace and provided services. Do not publish, sign, upload or spend funds.'].join('\n')
const skill=[system,harold.skills]
function inventory(root){
  return readdirSync(root,{recursive:true}).sort().map(name=>{
    const path=root+'/'+name,s=lstatSync(path)
    if(s.isDirectory())return null
    return name+':'+(s.isFile()?digest(readFileSync(path)):'nonregular')
  }).filter(Boolean)
}
const digest=x=>createHash('sha256').update(x).digest('hex')
const definitions=async()=>JSON.stringify((await registry('/nonexistent')).tools)
const pinned=await definitions()
const id=digest(JSON.stringify([versions,pinned,skill,...['music.json','music.mjs','capabilities.mjs','interpret.mjs','coverage.mjs','reserve.mjs','reliability.mjs','loop.mjs','native.mjs','native-tools.mjs','native-audio.py','confine.py','mp3.py','openrouter.mjs','package-lock.json','runtime.mjs','transport.mjs'].map(f=>read('curation/'+f))])).slice(0,16)
export const scoreDir='results/native-'+id
const json=p=>existsSync(p)?JSON.parse(read(p)):null
const checker=read('curation/mp3.py')
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'"
async function inspect(root,library=catalog){
  const script=checker+`
files=[p for p in pathlib.Path('.').rglob('*') if p.suffix.lower()=='.mp3']
if len(files)!=1 or files[0].is_symlink() or not files[0].is_file():
    print('{}')
else:
    library={r['title']:r for r in ${JSON.stringify(library)}}
    from mutagen.id3 import ID3NoHeaderError
    try: tags=ID3(files[0])
    except ID3NoHeaderError: tags=ID3()
    chapters_in_file=sorted(tags.getall('CHAP'),key=lambda x:x.start_time)
    if len(chapters_in_file)!=2 or any(str(c.sub_frames.get('TIT2')) not in library for c in chapters_in_file):
        info=json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json','-show_chapters','-show_format','-show_streams',str(files[0].resolve())]))
        audio=[s['codec_name'] for s in info['streams'] if s['codec_type']=='audio']
        print(json.dumps(dict(details=diagnostics(tags,info),partial=dict(singleMp3=audio==['mp3'] and info['format']['format_name']=='mp3',
            cover=any(x.type==3 and x.data==png() for x in tags.getall('APIC')),chapters=False))))
        raise SystemExit
    selected=[library[str(c.sub_frames.get('TIT2'))] for c in chapters_in_file]
    report=verify(files[0],selected)
    st=files[0].stat()
    print(json.dumps(dict(details=report['details'],checks=report['checks'],selection=report['ids'],name=str(files[0]),hash=report['sha256'],identity=[str(files[0]),str(st.st_ino),str(st.st_ctime_ns)])))
`
  const r=await shell(root,'python3 -I -c '+quote(script))
  if(r.exitCode){
    if(/ModuleNotFoundError|ImportError|MemoryError|confinement unavailable/.test(r.stderr.text))throw Error('Artifact checker unavailable; unscored')
    return {}
  }
  return JSON.parse(r.stdout.text)
}
export async function setup(task){
  const {kind,library}=definition(task)
  const root=mkdtempSync('/tmp/harold-work-'),stage=mkdtempSync('/tmp/harold-input-')
  const close=()=>{for(const f of [root,stage])rmSync(f,{recursive:true,force:true})}
  try{
    chownSync(root,62031,62031)
    execFileSync('/usr/bin/python3',['-B','curation/native-audio.py',stage+'/album',JSON.stringify(library??(kind==='sampler'?catalog:rows))],{env:{PATH:'/usr/bin:/bin'}})
    if(kind==='sampler')renameSync(stage+'/album',root+'/Library')
    if(kind==='local')renameSync(stage+'/album',root+(library?'/Library':'/Cylinders'))
    const api=await registry(root,stage+'/album',kind!=='no-seeds',!!library)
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
  const {kind,prompt,order}=definition(task)
  const trace=[],usage=[],statements=[]
  let sources=inventory(root)
  let turns=0,search=null,browse=false,notification,cursor=0
  try{
    const final=await drive(api.ctx,root,system,prompt,model,async request=>{
      if(turns>=32)throw Error('Unfinished DSH session; unscored')
      const messages=request.messages.map(m=>{
        const content=m.content.filter(b=>b.type==='text').map(b=>b.text).join('\n')
        const calls=m.content.filter(b=>b.type==='tool-call').map(({id,name,arguments:args})=>
          ({id,type:'function',function:{name,arguments:args}}))
        return {role:m.role,content,...(m.source?.kind==='skill-catalog'?{hostEvent:'catalog'}:{}),
          ...(calls.length?{tool_calls:calls}:{}),...(m.role==='tool'?{tool_call_id:m.toolCallId}:{})}
      })
      for(const m of request.messages.slice(cursor)){
        if(m.role!=='tool')continue
        const entry=trace.find(t=>t.id===m.toolCallId&&t.error===undefined)
        if(!entry)throw Error('Unmatched DSH tool event; unscored')
        entry.error=!!m.isError
        const text=m.content.map(x=>x.text??'').join('')
        if(entry.name==='skill'){
          entry.delivered=!entry.error&&text.includes('<skill_content name="'+entry.skill+'">')
          entry.skillBytes=Buffer.byteLength(text)
        }
        if(['download_status','list_downloads'].includes(entry.name))entry.resultHash=digest(text)
        if(!entry.error&&entry.name==='gazelle_music'&&/groupId: 81|Chris Zabriskie[^\n]*Cylinders|Cylinders[^\n]*FLAC/i.test(text))browse=true
        if(!entry.error&&entry.name==='prowlarr_search'&&entry.music){
          // Store the displayed ordering, not fixture inventory or download URLs.
          entry.editions=[...text.matchAll(/^(\d+)\. Chris Zabriskie - Cylinders \[(FLAC|MP3(?: 320)?)\][^\n]*\n\s+indexer: Orpheus [^\n]*?seeders: (\d+)/gm)]
            .map(([,index,format,seeds])=>({index:Number(index),format,seeders:Number(seeds)}))
          for(const hit of text.matchAll(/ref: (pl_[a-f0-9]+)/g))api.refs.add(hit[1])
          entry.observedRefs=[...text.matchAll(/ref: (pl_[a-f0-9]+)/g)].map(hit=>digest(hit[1]))
          entry.healthyRefs=[...text.matchAll(/Cylinders \[FLAC\]\s+indexer: Orpheus [^\n]*seeders: 6\s+ref: (pl_[a-f0-9]+)/g)]
            .map(hit=>digest(hit[1]))
          if(entry.healthyRefs.length)search='seeded'
          else if(!search&&/Cylinders \[FLAC\] \(unseeded\)\s+indexer: Orpheus [^\n]*seeders: 0\b/.test(text))search='unseeded'
        }
      }
      cursor=request.messages.length
      if(api.submitted&&!notification){
        notification={turn:turns+1,index:messages.length,content:await api.wake()}
        if(!api.completed)throw Error('Download fixture failed; unscored')
        sources=inventory(root)
      }
      if(notification)messages.splice(notification.index,0,{role:'user',hostEvent:'download',content:notification.content})
      const settle=charge()
      const tools=request.tools.map(({name,description,parameters})=>({type:'function',function:{name,description,parameters}}))
      const reply=await complete({model,messages,tools,temperature:0,seed:314159,stream:false})
      turns++
      settle(reply.usage)
      usage.push(reply.usage?.completion_tokens??null)
      const choice=reply.choices?.[0]
      if(!choice?.message||!['stop','tool_calls'].includes(choice.finish_reason))throw Error('Incomplete provider response; unscored')
      if(choice.message.tool_calls?.length&&typeof choice.message.content==='string'&&choice.message.content.trim())
        statements.push({turn:turns,text:choice.message.content.slice(0,1500)})
      for(const t of choice.message.tool_calls??[]){
        let args
        try{args=JSON.parse(t.function.arguments)}catch{}
        const name=t.function.name
        trace.push({id:t.id,turn:turns,name,music:args?.type==='music',
          ...(name==='bash'?{renderAttempt:/\bffmpeg\b[^\n;]*\.mp3\b/i.test(args?.command??''),
            readbackAttempt:/\b(?:ffprobe|mutagen)\b/i.test(args?.command??'')}:{}),
          ...(name==='skill'?{skill:args?.name}:{}),
          ...(['download_status','list_downloads'].includes(name)?{lookup:digest(args?.id??'pending')}:{}),
          ...(name==='download_file'?{refHash:typeof args?.ref==='string'?digest(args.ref):null}:{})})
      }
      return choice.message
    })
    const file=order||kind==='sampler'?await inspect(root,definition(task).library):null
    const evidence={final,statements,files:inventory(root),sources,history:api.history,operations:api.events,file,search,browse,completionTurn:notification?.turn??null}
    const row={suite:id,task,model,turns,usage,trace,evidence}
    return {...row,...grade(row)}
  }finally{close()}
}
export function status(){
  const casesDone=manifest.map(({task})=>{
    const row=json(scoreDir+'/'+task+'.json')
    if(row&&(row.task!==task||row.suite!==id||row.pass!==grade(row).pass))throw Error('Invalid checkpoint: '+task)
    return row
  }).filter(Boolean)
  return {scoreDir,versions,locked:existsSync('results/api.lock'),stop:halt(),state:json(scoreDir+'/state.json'),
    reliability:reliability(manifest,casesDone),
    scope:'Development only: installed DSH loop, controlled services and synthetic audio',total:manifest.length,
    tested:casesDone.length,passed:casesDone.filter(r=>r.pass).length,autonomy:casesDone.find(r=>definition(r.task).kind==='workflow')?.pass??null,cases:casesDone}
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
    for(const c of manifest){
      task=c.task
      const path=scoreDir+'/'+task+'.json'
      const prior=json(path)
      if(prior){
        if(prior.model!==model||prior.suite!==id||prior.task!==task)throw Error('Checkpoint mismatch')
        continue
      }
      if(mode==='adaptive'&&screened(c,status().cases))continue
      save(scoreDir+'/state.json',{status:'running',task})
      const row=await evaluate(task,complete,model,charge)
      save(path,row)
      const {scoreDir:dir,scope,total,tested,passed,autonomy,cases,reliability:stats}=status()
      save(scoreDir+'/scorecard.json',{dir,versions,scope,total,tested,passed,autonomy,reliability:stats,cases})
    }
    const completed=new Set(status().cases.map(r=>r.task))
    const skipped=manifest.map(c=>c.task).filter(task=>!completed.has(task))
    save(scoreDir+'/state.json',{status:skipped.length?'screened-out':'complete',skipped})
  }catch(e){save(scoreDir+'/state.json',{status:'interrupted',task});throw e}
  finally{unlinkSync(lock)}
}
