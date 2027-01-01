// Operator only. No schedule, no network on import, status or offline checks.
import {existsSync,readFileSync,mkdirSync,writeFileSync,unlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {reserve,save} from './runtime.mjs'
import {turnSummary} from './turn-summary.mjs'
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
if(harold.botMdPath!==playbook||!harold.soul.trim()||
   !snap.hashes['playbooks/music/bot.md'])throw Error('Unexpected persona')
const {evaluate,scoreDir}=await import('./native.mjs')
const {manifest,grade}=await import('./music.mjs')
const {steps,suite,evaluateStep}=await import('./steps.mjs')
const {transport}=await import('./openrouter.mjs')
const model='tencent/hy4.1-flash'
const native=scoreDir.slice('results/native-'.length)
const plan=[...steps.map(s=>({group:'steps',id:s.id,suite,run:evaluateStep})),
  ...manifest.map(s=>({group:'workflow',id:s.task,suite:native,run:evaluate}))]
if(steps.length!==11||manifest.length!==7)throw Error('Unexpected task manifest')
const remaining=plan.slice(9)
if(remaining.slice(0,2).map(c=>c.id).sort().join()!=='verify-full,verify-short'||plan[8].id!=='chapters')throw Error('Unexpected continuation')
const read=p=>existsSync(p)?json(p):null
const identity={snapshot:snap.digest,model,native,suite}
const until=Date.parse('2027-01-04T23:39:00-05:00')
const blocked=()=>existsSync('CAMPAIGN_STOP')||existsSync('/repo/openfilebot/LOCAL_STOP')||
  existsSync('/repo/openfilebot/results/local/queue.lock')||Date.now()>=until
function card(root){
  const cases=root.endsWith('/remaining')?remaining:plan
  const rows=[]
  for(const [i,c] of cases.entries()){
    const row=read(join(root,c.group,c.id+'.json'))
    if(!row)continue
    if(i!==rows.length||row.model!==model||row.suite!==c.suite||(row.id??row.task)!==c.id||row.snapshot!==snap.digest)
      throw Error('Checkpoint mismatch: '+c.id)
    if(row.interrupted==='turn-limit'&&row.pass===null){
      rows.push({group:c.group,id:c.id,pass:null,interrupted:row.interrupted,turnSummary:row.turnSummary})
      continue
    }
    if(
       typeof row.pass!=='boolean'||row.snapshot!==snap.digest||
       (c.group==='workflow'?grade(row).pass:Object.values(row.checks).every(x=>x===true))!==row.pass)
      throw Error('Checkpoint mismatch: '+c.id)
    rows.push({group:c.group,id:c.id,pass:row.pass,checks:row.checks,metrics:row.metrics})
  }
  const summary={...identity,rows}
  for(const group of ['steps','workflow']){
    const done=rows.filter(r=>r.group===group)
    summary[group]={tested:done.filter(r=>r.pass!==null).length,interrupted:done.filter(r=>r.pass===null).length,passed:done.filter(r=>r.pass).length,total:cases.filter(r=>r.group===group).length}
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
    for(const c of (root.endsWith('/remaining')?remaining:plan).slice(report.rows.length)){
      if(stop())throw Error('Stopped')
      mkdirSync(join(root,c.group),{recursive:true})
      save(state,{status:'running',group:c.group,id:c.id})
      const turns=turnSummary()
      const observed=async body=>{
        const reply=await request(body)
        turns.observe(reply)
        return reply
      }
      let row
      try{row=await c.run(c.id,observed,model)}catch(e){
        if(e.message!==(c.group==='steps'?'Turn ceiling; unscored':'Unfinished DSH session; unscored'))throw e
        row={model,suite:c.suite,id:c.id,pass:null,interrupted:'turn-limit',turnSummary:turns.snapshot()}
      }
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
async function runVerified(root,stop){
  const {default:OpenAI}=await import('openai')
  const client=new OpenAI({baseURL:'https://openrouter.ai/api/v1',maxRetries:0,timeout:3600000,logLevel:'off',
    fetch:(url,opts)=>{
      if(String(url)!=='https://openrouter.ai/api/v1/chat/completions'||stop())throw Error('Request blocked')
      return fetch(url,{...opts,redirect:'error'})
    }})
  return sequence(root,client,stop)
}
export async function oneShot(gate){
  const ready=read('verified.json')
  if(!snap.hashes['curation/hy-once.mjs']||!ready||ready.persona!==hash(harold.soul)||
     Object.keys(identity).some(k=>identity[k]!==ready[k])||blocked())throw Error('Offline preflight required')
  gate.claim()
  return runVerified('results',()=>blocked()||gate.stopped())
}
if(import.meta.main){
  const [mode,...rest]=process.argv.slice(2)
  if(rest.length||!['--status','--run','--continue'].includes(mode))throw Error('Use --status, --run or --continue')
  const prior='/data/ofb-hy-01ae78b33692/results'
  const root=mode==='--continue'||existsSync('results/remaining')?'results/remaining':'results'
  const status=()=>{
    const {steps,workflow}=card(root)
    console.log(JSON.stringify({...identity,steps,workflow,requests:read(root+'/api-requests.json')?.used??0,
      state:read(root+'/state.json'),locked:existsSync(root+'/api.lock'),stopped:blocked()}))
  }
  if(mode!=='--status'){
    if(snap.hashes['curation/hy-once.mjs'])throw Error('One-shot entry point required')
    if(mode==='--continue'){
      const state=read(prior+'/state.json'), old=read(prior+'/scorecard.json')
      if(existsSync('results/api.lock')||existsSync('results/state.json')||existsSync(prior+'/api.lock')||
        state?.status!=='running'||state.group!=='steps'||state.id!=='chapters'||read(prior+'/api-requests.json')?.used!==66||
        old?.snapshot!=='01ae78b33692cf3f7854b576817925aad4c31132263befbb3877e9e70830b35a'||
        old.native!==native||old.suite!==suite||old.model!==model||old.steps.tested!==8||old.workflow.tested!==0)
        throw Error('Continuation prefix mismatch')
    }else if(root!=='results')throw Error('Separate continuation already exists')
    if(blocked()||read(root+'/state.json')?.status==='running')throw Error('Stopped or interrupted; review before any retry')
    const ready=read('verified.json')
    if(!ready||Object.keys(identity).some(k=>identity[k]!==ready[k]))throw Error('Offline preflight required')
    await runVerified(root,blocked)
  }
  status()
}
