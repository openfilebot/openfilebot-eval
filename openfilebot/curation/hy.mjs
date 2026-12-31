// Operator only. No schedule, no network on import, status or offline checks.
import {existsSync,readFileSync,mkdirSync,writeFileSync,unlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {reserve,save} from './runtime.mjs'
const json=p=>JSON.parse(readFileSync(p,'utf8'))
const hash=b=>createHash('sha256').update(b).digest('hex')
const snap=json('snapshot.json')
if(process.cwd()!==snap.dir||snap.dir!=='/data/ofb-hy-'+snap.digest.slice(0,12)||
   hash(JSON.stringify(snap.hashes))!==snap.digest)throw Error('Wrong snapshot directory')
for(const [path,digest] of Object.entries(snap.hashes))
  if(hash(readFileSync(path))!==digest)throw Error('Snapshot drift: '+path)
if(json('curation/node_modules/openai/package.json').version!==json('curation/package.json').dependencies.openai)
  throw Error('Unexpected SDK')
const playbook=join(snap.dir,'playbooks/music/bot.md')
process.env.HAROLD_BOT_MD=playbook
const {harold}=await import('./native-tools.mjs')
if(harold.botMdPath!==playbook||!harold.soul.includes('format_tags=artist,title')||
   !harold.soul.includes('no eligible seeded match'))throw Error('Unexpected persona')
const {evaluate,scoreDir}=await import('./native.mjs')
const {manifest,grade}=await import('./music.mjs')
const {steps,suite,evaluateStep}=await import('./steps.mjs')
const {transport}=await import('./openrouter.mjs')
const model='tencent/hy4.1-flash'
const native=scoreDir.slice('results/native-'.length)
const plan=[...steps.map(s=>({group:'steps',id:s.id,suite,run:evaluateStep})),
  ...manifest.map(s=>({group:'workflow',id:s.task,suite:native,run:evaluate}))]
if(steps.length!==11||manifest.length!==7)throw Error('Unexpected task manifest')
const read=p=>existsSync(p)?json(p):null
const identity={snapshot:snap.digest,model,native,suite}
const until=Date.parse('2027-01-04T23:39:00-05:00')
const blocked=()=>existsSync('CAMPAIGN_STOP')||existsSync('/repo/openfilebot/LOCAL_STOP')||
  existsSync('/repo/openfilebot/results/local/queue.lock')||Date.now()>=until
function card(root){
  const rows=[]
  for(const [i,c] of plan.entries()){
    const row=read(join(root,c.group,c.id+'.json'))
    if(!row)continue
    if(i!==rows.length||row.model!==model||row.suite!==c.suite||(row.id??row.task)!==c.id||
       typeof row.pass!=='boolean'||row.snapshot!==snap.digest||
       (c.group==='workflow'?grade(row).pass:Object.values(row.checks).every(x=>x===true))!==row.pass)
      throw Error('Checkpoint mismatch: '+c.id)
    rows.push({group:c.group,id:c.id,pass:row.pass,checks:row.checks,metrics:row.metrics})
  }
  const summary={...identity,rows}
  for(const group of ['steps','workflow']){
    const done=rows.filter(r=>r.group===group)
    summary[group]={tested:done.length,passed:done.filter(r=>r.pass).length,total:plan.filter(r=>r.group===group).length}
  }
  return summary
}
export async function sequence(root,client,stop){
  const complete=transport(client)
  if(stop())throw Error('Stopped')
  mkdirSync(root,{recursive:true})
  const lock=join(root,'api.lock'),ledger=join(root,'api-requests.json'),state=join(root,'state.json')
  writeFileSync(lock,String(process.pid),{flag:'wx'})
  try{
    const budget=read(ledger)??{used:0}
    const request=async body=>{
      if(stop())throw Error('Stopped')
      const ctl=new AbortController()
      const timer=setTimeout(()=>ctl.abort(),3600000)
      const watch=setInterval(()=>{if(stop())ctl.abort()},1000)
      try{
        const settle=reserve(budget,b=>save(ledger,b))
        const result=await complete(body,ctl.signal)
        settle(result.usage)
        return result
      }finally{clearTimeout(timer);clearInterval(watch)}
    }
    let report=card(root)
    for(const c of plan.slice(report.rows.length)){
      if(stop())throw Error('Stopped')
      mkdirSync(join(root,c.group),{recursive:true})
      save(state,{status:'running',group:c.group,id:c.id})
      const row=await c.run(c.id,request,model)
      save(join(root,c.group,c.id+'.json'),{...row,snapshot:snap.digest})
      report=card(root)
      save(join(root,'scorecard.json'),report)
      save(state,{status:'checkpoint',group:c.group,id:c.id})
    }
    save(join(root,'scorecard.json'),report)
    save(state,{status:'complete'})
    return report
  }finally{unlinkSync(lock)}
}
if(import.meta.main){
  const [mode,...rest]=process.argv.slice(2)
  if(rest.length||!['--status','--run'].includes(mode))throw Error('Use --status or --run')
  const root='results'
  const status=()=>{
    const {steps,workflow}=card(root)
    console.log(JSON.stringify({...identity,steps,workflow,requests:read(root+'/api-requests.json')?.used??0,
      state:read(root+'/state.json'),locked:existsSync(root+'/api.lock'),stopped:blocked()}))
  }
  if(mode==='--run'){
    if(blocked()||read(root+'/state.json')?.status==='running')throw Error('Stopped or interrupted; review before any retry')
    const ready=read('verified.json')
    if(!ready||Object.keys(identity).some(k=>identity[k]!==ready[k]))throw Error('Offline preflight required')
    const {default:OpenAI}=await import('openai')
    const client=new OpenAI({baseURL:'https://openrouter.ai/api/v1',maxRetries:0,timeout:3600000,logLevel:'off',
      fetch:(url,opts)=>{
        if(String(url)!=='https://openrouter.ai/api/v1/chat/completions'||blocked())throw Error('Request blocked')
        return fetch(url,{...opts,redirect:'error'})
      }})
    await sequence(root,client,blocked)
  }
  status()
}
