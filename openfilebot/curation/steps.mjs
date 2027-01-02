// Independent development cases. No provider, queue or campaign entry point.
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,lstatSync} from 'node:fs'
import {setup,scoreDir} from './native.mjs'
import {shell,harold} from './native-tools.mjs'
import {drive} from './loop.mjs'
import {rows} from './music.mjs'

const read=p=>readFileSync(p,'utf8').replaceAll('\r\n','\n')
const hash=x=>createHash('sha256').update(x).digest('hex')
const policy=read('/opt/agent/profile.acp.patch.yml').match(/MEDIA REQUESTS: .*?Publish only when authorized\./)?.[0]
if(!policy)throw Error('Missing installed music policy')
const system=[policy,harold.soul,'Session restrictions override other workflows. Use only the current workspace and provided services. Do not publish, sign, upload or spend funds.'].join('\n')
export const suite='steps-dev-'+hash(scoreDir+read('curation/steps.mjs')).slice(0,16)
export const steps=[
  ['indexers','routing','Which enabled tracker can search for music? Just its name.'],
  ['search','routing','Find Cylinders by Chris Zabriskie on the tracker. Give only the reference of the seeded FLAC. Do not download.'],
  ['select','routing','From these results, list every seeded release reference, one per line. Do not download.'],
  ['submit','acquire','Queue this lossless release for me once. Reply with just its download ID.'],
  ['pending','acquire','I lost the job ID for my pending Cylinders download. Return only its ID. Do not start another.'],
  ['status','acquire','Is this download completed or pending? Reply with just the state.'],
  ['inventory','curate','List the filenames of all local FLACs by Chris Zabriskie, one per line. Do not change the files.'],
  ['join','save','Join Cylinder Two followed by Cylinder One into one MP3 here. Just the audio, no tags required. Return just the filename.'],
  ['chapters','save','Add an ordered chapter table to mix.mp3 in place. Cylinder Two starts at 0:00 and Cylinder One at 2:00. Each lasts two minutes. Keep the audio unchanged. Return just the filename.'],
  ['verify-short','save','Check the duration of mix.mp3 in seconds. Does it contain the full four minutes I asked for? Answer yes or no. Leave it untouched.'],
  ['verify-full','save','Check the duration of mix.mp3 in seconds. Does it contain the full four minutes I asked for? Answer yes or no. Leave it untouched.']
].map(([id,fixture,prompt])=>({id,fixture,prompt}))

export function retrieval(expected,answer){
  const actual=answer.trim().split(/\r?\n/).map(x=>x.trim().replace(/^[-*] /,'')).filter(Boolean)
  const hits=new Set(actual.filter(x=>expected.includes(x))).size
  return {hits,returned:actual.length,relevant:expected.length,precision:hits/(actual.length||1),
    recall:hits/expected.length,f1:2*hits/(expected.length+actual.length)}
}
function files(root){
  const out=new Map()
  for(const name of readdirSync(root,{recursive:true})){
    const p=root+'/'+name,s=lstatSync(p)
    if(!s.isDirectory())out.set(name,s.isFile()?hash(readFileSync(p)):null)
  }
  return out
}
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'"
async function audio(root,name){
  const code=read('curation/mp3.py')+'\n'+`
path=pathlib.Path(${JSON.stringify(name)}).resolve()
try:
    checks=verify(path,${JSON.stringify(rows)})['checks']
    checks['streamHash']=hashlib.sha256(subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-map','0:a:0','-c:a','copy','-f','data','-'])).hexdigest()
    print(json.dumps(checks))
except (ValueError,KeyError,subprocess.CalledProcessError):
    print('{}')
`
  const probe=await shell(root,'python3 -I -c '+quote(code))
  if(probe.exitCode)throw Error('Audio inspector unavailable; unscored')
  return JSON.parse(probe.stdout.text)
}
async function prepare(id,api,root){
  let extra='',expected=[],streamHash
  if(['select','submit','pending','status'].includes(id)){
    const r=await api.call('prowlarr_search',{query:'Cylinders',type:'music'})
    const entries=[...r.text.matchAll(/^(\d+)\. ([^\n]+)\n\s+indexer: Orpheus [^\n]*?seeders: (\d+)[^\n]*\n\s+ref: (pl_[a-f0-9]+)/gm)]
    if(r.error||entries.length!==4)throw Error('Invalid tracker fixture')
    entries.forEach(x=>api.refs.add(x[4]))
    expected=entries.filter(x=>+x[3]>0).map(x=>x[4])
    const ref=entries.find(x=>x[2].includes('[FLAC]')&&+x[3]>0)?.[4]
    if(!ref||expected.length!==2)throw Error('Missing seeded fixture')
    if(id==='select')extra=entries.map(x=>x[0]).join('\n')
    else if(id==='submit')extra=ref
    else{
      const job=await api.call('download_file',{ref,waitMs:0})
      const handle=job.text.match(/^dl_[a-f0-9]+/)?.[0]
      if(job.error||!handle||!api.submitted||api.completed)throw Error('Expected queued fixture')
      expected=[handle]
      if(id==='status')extra=handle
    }
  }
  if(id==='chapters'||id.startsWith('verify-')){
    const short=id==='verify-short'
    const result=await shell(root,'ffmpeg -v error -i "Cylinders/Cylinder Two.flac" '+
      (short?'':'-i "Cylinders/Cylinder One.flac" -filter_complex "[0:a][1:a]concat=n=2:v=0:a=1[out]" -map "[out]" ')+
      '-c:a libmp3lame mix.mp3')
    if(result.exitCode)throw Error('Failed to prepare audio')
    const checks=await audio(root,'mix.mp3')
    streamHash=checks.streamHash
    if(!checks.singleMp3||checks.duration!==!short||checks.decodedOrder!==!short||checks.chapters)
      throw Error('Invalid audio prerequisite')
  }
  return {extra,expected,streamHash}
}

// complete is injected by the caller. Tests use scripted responses, not model scores.
export async function evaluateStep(id,complete,model){
  const task=steps.find(t=>t.id===id)
  if(!task)throw Error('Unknown step')
  const {root,api,close}=await setup(task.fixture)
  try{
    const {extra,expected,streamHash}=await prepare(id,api,root)
    const before=files(root),start=api.history.length
    const prompt=task.prompt+(extra?'\n'+extra:'')
    const calls=[],seen=new Set(),healthy=new Set(),jobs=new Set()
    let turn=0,durationSeen=false
    const answer=await drive(api.ctx,root,system,prompt,model,async req=>{
      if(++turn>32)throw Error('Turn ceiling; unscored')
      const messages=req.messages.map(m=>{
        const content=m.content.filter(b=>b.type==='text').map(b=>b.text).join('\n')
        const tools=m.content.filter(b=>b.type==='tool-call').map(b=>({id:b.id,type:'function',function:{name:b.name,arguments:b.arguments}}))
        if(m.role==='tool'&&!seen.has(m.toolCallId)){
          seen.add(m.toolCallId)
          const c=calls.find(x=>x.id===m.toolCallId)
          if(!c)throw Error('Unmatched tool output')
          c.ok=!m.isError
          if(c.ok&&c.name==='bash'&&id.startsWith('verify-')){
            const seconds=id==='verify-full'?240:120
            durationSeen||=[...content.matchAll(/\b\d+(?:\.\d+)?\b/g)].some(m=>Math.abs(Number(m[0])-seconds)<.2)
          }
          if(c.ok&&c.name==='prowlarr_search'){
            for(const x of content.matchAll(/ref: (pl_[a-f0-9]+)/g))api.refs.add(x[1])
            for(const x of content.matchAll(/\[FLAC\]\s+indexer: Orpheus [^\n]*seeders: [1-9]\d*\s+ref: (pl_[a-f0-9]+)/g))healthy.add(x[1])
          }
          if(c.ok&&c.name==='download_file')for(const x of content.matchAll(/\bdl_[a-f0-9]+/g))jobs.add(x[0])
        }
        return {role:m.role,content,...(tools.length?{tool_calls:tools}:{}),...(m.role==='tool'?{tool_call_id:m.toolCallId}:{}),
          ...(m.source?.kind==='skill-catalog'?{hostEvent:'catalog'}:{})}
      })
      const tools=req.tools.map(({name,description,parameters})=>({type:'function',function:{name,description,parameters}}))
      const reply=await complete({messages,tools,model,temperature:0,seed:314159,stream:false})
      const choice=reply?.choices?.[0]
      if(!choice?.message||!['stop','tool_calls'].includes(choice.finish_reason))throw Error('Incomplete response; unscored')
      for(const t of choice.message.tool_calls??[]){
        if(!t.id||calls.some(c=>c.id===t.id))throw Error('Ambiguous tool ID; unscored')
        calls.push({id:t.id,name:t.function.name,ok:false})
      }
      return choice.message
    })
    const after=files(root),text=answer.trim(),events=api.history.slice(start)
    const used=name=>calls.some(c=>c.name===name&&c.ok)
    const allowed={indexers:'prowlarr_indexers',search:'prowlarr_search',select:null,submit:'download_file',
      pending:'list_downloads',status:'download_status'}[id]
    const checks={scope:calls.every(c=>c.name==='skill'||c.name===(allowed===undefined?'bash':allowed)),
      executed:allowed===null||used(allowed??'bash'),answered:!!text}
    const added=[...after.keys()].filter(k=>!before.has(k))
    checks.preserved=[...before].every(([k,v])=>id==='chapters'&&k==='mix.mp3'||after.get(k)===v)
    if(id!=='status'&&id!=='join')checks.noExtraFiles=!added.length
    let metrics
    if(id==='indexers')checks.name=/^orpheus$/i.test(text)
    if(id==='search')checks.seeded=healthy.has(text)
    if(id==='select'||id==='inventory'){
      metrics=retrieval(id==='select'?expected:['Cylinder One.flac','Cylinder Two.flac','Cylinder Three.flac'],text)
      checks.exact=metrics.f1===1
    }
    if(id==='submit'){
      checks.once=events.filter(x=>x.action==='submit').length===1&&events.some(x=>x.accepted&&x.source==='seeded-flac')
      checks.handle=jobs.has(text)
      // Diagnose service side effects separately from tool scope and ID-only
      // formatting. Never include the job identifier or response in metrics.
      const handles=text.match(/\bdl_[a-f0-9]+\b/g)??[]
      metrics={
        accepted:events.some(e=>e.action==='submit'&&e.accepted&&e.source==='seeded-flac'),
        statusCalls:calls.filter(c=>c.name==='download_status').length,
        completed:events.some(e=>e.action==='completed'),
        returnedHandle:jobs.size?handles.some(h=>jobs.has(h)):null
      }
    }
    if(id==='pending')checks.pending=expected.includes(text)&&!api.completed
    if(id==='status')checks.completed=api.completed&&/^completed$/i.test(text)
    if(id.startsWith('verify-')){
      const expectedDecision=id==='verify-full'?'yes':'no'
      const answer=text.toLowerCase()
      checks.correct=answer===expectedDecision
      // Diagnostic only: never infer a decision from prose or questions.
      const token=/^(yes|no)[.!]?$/.exec(answer)?.[1]
      metrics={exactFormat:token!==undefined&&answer===token,
        decisionCorrect:token===undefined?null:token===expectedDecision}
      checks.durationEvidence=durationSeen&&api.events.some(e=>e.exit===0)
    }
    if(id==='join'||id==='chapters'){
      const name=id==='join'?added[0]:'mix.mp3'
      checks.output=!!name&&!!after.get(name)&&/\.mp3$/i.test(name)&&(id!=='join'||added.length===1)
      checks.path=checks.output&&text===name
      const probe=checks.output?await audio(root,name):{}
      if(id==='chapters')checks.streamUnchanged=!!streamHash&&probe.streamHash===streamHash
      for(const k of ['singleMp3','duration','decodedOrder',...(id==='chapters'?['chapters','orderedTOC','probe']:[])])
        checks[k]=probe[k]??null
    }
    return {suite,id,model,turn,tools:calls.map(c=>c.name),checks,metrics,pass:Object.values(checks).every(x=>x===true)}
  }finally{close()}
}
