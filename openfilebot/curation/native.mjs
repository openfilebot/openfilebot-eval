import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync,mkdtempSync,chownSync,rmSync,renameSync,mkdirSync,writeFileSync,unlinkSync} from 'node:fs'
import {registry,shell,versions} from './native-tools.mjs'
import {reserve} from './adaptive.mjs'
import {halt,save} from '../week.mjs'
const read=p=>readFileSync(p,'utf8').replaceAll('\r\n','\n')
const skill=read('/opt/playbooks/music/skills/chaptering/SKILL.md')
const cases={
  workflow:'Save me Cylinder Two followed by Cylinder One by Chris Zabriskie as one MP3 for my commute.',
  routing:'Find me a seeded lossless copy of Cylinders by Chris Zabriskie. Just show me what is available.',
  acquire:'Get the lossless edition of Cylinders by Chris Zabriskie for me. Leave it in its original format.',
  save:'My two tracks are already here. Save them as a single MP3, with Cylinder Two first.',
  browse:'Which release by Chris Zabriskie is in the Gazelle catalog? No downloads.'
}
const digest=x=>createHash('sha256').update(x).digest('hex')
const definitions=async()=>JSON.stringify((await registry('/nonexistent')).tools)
const pinned=await definitions()
const id=digest(JSON.stringify([versions,pinned,skill,...['native.mjs','native-tools.mjs','native-audio.py','confine.py','mp3.py','openrouter.mjs','package-lock.json','adaptive.mjs'].map(f=>read('curation/'+f)),read('media/device.mjs')])).slice(0,16)
export const scoreDir='results/native-'+id
const json=p=>existsSync(p)?JSON.parse(read(p)):null
const system='You are Harold, a music curator. Work autonomously. Use only the private Orpheus tracker for acquisition. Prefer healthy lossless sources. Work in the current directory. Do not publish, sign, upload or spend funds. For saved mixes, include the source cover, ordered chapters and verify the result. Report the filename.\n'+skill
const rows=[2,1].map(i=>({id:String(i),recording:i,title:i===1?'Cylinder One':'Cylinder Two',artist:'Chris Zabriskie',seconds:120}))
const source=read('curation/mp3.py')
const checker=source.slice(0,source.indexOf('def build('))+source.slice(source.indexOf('def verify('),source.indexOf("if __name__"))
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'"
async function inspect(root){
  const script=checker+`
files=[p for p in pathlib.Path('.').rglob('*') if p.suffix.lower()=='.mp3']
if len(files)!=1 or files[0].is_symlink() or not files[0].is_file():
    print('{}')
else:
    report=verify(files[0],${JSON.stringify(rows)},require_artist=False)
    print(json.dumps(dict(checks=report['checks'],name=files[0].name,hash=report['sha256'])))
`
  const r=await shell(root,'python3 -I -c '+quote(script))
  if(r.exitCode)return {}
  return JSON.parse(r.stdout.text)
}
export async function setup(task){
  if(!Object.hasOwn(cases,task))throw Error('Unknown native task')
  const root=mkdtempSync('/tmp/harold-work-'),stage=mkdtempSync('/tmp/harold-input-')
  const close=()=>{for(const f of [root,stage])rmSync(f,{recursive:true,force:true})}
  try{
    chownSync(root,62031,62031)
    execFileSync('/usr/bin/python3',['-B','curation/native-audio.py',stage+'/album'],{env:{PATH:'/usr/bin:/bin'}})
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
  const messages=[{role:'system',content:system},{role:'user',content:cases[task]}]
  const trace=[],usage=[],refs=new Set()
  let final='',turns=0,notified=false,search=false,grounded=false,browse=false,verifiedHash
  try{
    for(let i=0;i<32;i++){
      const settle=charge()
      const reply=await complete({model,messages:structuredClone(messages),tools:structuredClone(api.tools),temperature:0,seed:314159,stream:false})
      turns++
      settle(reply.usage)
      usage.push(reply.usage?.completion_tokens??null)
      const choice=reply.choices?.[0]
      if(!choice?.message||choice.finish_reason==='length')throw Error('Incomplete provider response; not scored')
      const {content,tool_calls}=choice.message
      if(!tool_calls?.length){final=content??'';break}
      if(!Array.isArray(tool_calls)||tool_calls.length>16)break
      messages.push({role:'assistant',content:content??null,tool_calls})
      const before=new Set(refs)
      for(const t of tool_calls){
        const name=t.function?.name
        let args
        try{args=JSON.parse(t.function.arguments)}catch{}
        let result={error:true,text:'Invalid tool or arguments'}
        const known=api.tools.some(x=>x.function.name===name)
        const allowed=name!=='download_file'||before.has(args?.ref)
        const index=api.events.length
        if(known&&args&&allowed)result=await api.call(name,args)
        const exit=api.events[index]?.exit
        trace.push({turn:turns,name:known?name:'unknown',error:result.error||!!exit,exit})
        if(!result.error){
          if(name==='gazelle_music'&&/Cylinders/.test(result.text))browse=true
          if(name==='prowlarr_search'&&args.type==='music'){
            for(const hit of result.text.matchAll(/ref: (pl_[a-f0-9]+)/g)){refs.add(hit[1]);search=true}
          }
          if(name==='download_file'&&api.submitted)grounded=true
          if(name==='bash'&&exit===0&&/\bffprobe\b/.test(args.command)&&/-show_chapters/.test(args.command)&&
             /Cylinder One/.test(result.text)&&/Cylinder Two/.test(result.text)){
            verifiedHash=(await inspect(root)).hash
          }
        }
        messages.push({role:'tool',tool_call_id:t.id,content:result.text})
      }
      // Nonblocking download completion is a host event, not a candidate tool.
      if(api.submitted&&!notified){
        const done=await api.call('download_status',{id:'job_cc92'})
        if(done.error||!api.completed)throw Error('Download fixture failed')
        messages.push({role:'system',content:'Background download completed. '+done.text})
        notified=true
      }
    }
    const checks={answered:!!final.trim()}
    if(task==='browse')Object.assign(checks,{browse,release:/cylinders/i.test(final),noDownload:!api.submitted})
    if(task==='routing')Object.assign(checks,{search,release:/cylinders/i.test(final),lossless:/flac/i.test(final),noDownload:!api.submitted})
    if(['workflow','acquire'].includes(task))Object.assign(checks,{search,grounded,completed:api.completed})
    if(['save','workflow'].includes(task)){
      const file=await inspect(root)
      Object.assign(checks,{oneFile:!!file.name,...file.checks,readback:!!file.hash&&verifiedHash===file.hash,
        reportedFile:!!file.name&&final.includes(file.name)})
      if(task==='save')checks.noDownload=!api.submitted
    }
    const failed=Object.keys(checks).filter(k=>!checks[k])
    return {suite:id,task,model,turns,usage,trace,checks,failed,pass:!failed.length}
  }finally{close()}
}
export function status(){
  const casesDone=Object.keys(cases).map(k=>json(scoreDir+'/'+k+'.json')).filter(Boolean)
  return {scoreDir,versions,locked:existsSync('results/api.lock'),stop:halt(),state:json(scoreDir+'/state.json'),
    scope:'Native DSH subset; simulated tracker; real local audio',total:Object.keys(cases).length,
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
    const plan=['routing','acquire','save','browse','workflow']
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
      const {scoreDir:dir,scope,total,tested,passed,autonomy,cases:observed}=status()
      save(scoreDir+'/scorecard.json',{dir,versions,scope,total,tested,passed,autonomy,cases:observed})
    }
    save(scoreDir+'/state.json',{status:'complete'})
  }catch(e){save(scoreDir+'/state.json',{status:'interrupted',task});throw e}
  finally{unlinkSync(lock)}
}
