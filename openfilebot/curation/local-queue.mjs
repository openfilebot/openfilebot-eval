// Windows supervisor for the bounded, device-only music pilot.
import {randomInt,createHash} from 'node:crypto'
import {prior} from './continuation.mjs'
import {selection,preload} from './unhobble.mjs'
import {readFileSync} from 'node:fs'
import {spawnSync,execFileSync} from 'node:child_process'
import {planFor,verifyWeights,records,blocked,version,interruptedCard} from './prompt-plan.mjs'
import {existsSync,mkdirSync,writeFileSync,unlinkSync,appendFileSync,openSync,closeSync} from 'node:fs'
import {save} from './runtime.mjs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const recover=process.argv.includes('--resume-context')
const retry=process.argv.includes('--retry-blackbox')
const pin=selection(process.argv.slice(2))
const compare=recover||retry||process.argv.includes('--candidate-b')||!!pin
if(compare&&process.argv.length!==3)throw Error('Candidate does not support continuation or extra options')
const dir=pin?.records??(compare?records:'results/local')
const lock='results/local/queue.lock'
const log=dir+'/queue.log'
const stopped=()=>blocked(existsSync('LOCAL_STOP'))
const lms=join(homedir(),'.lmstudio','bin','lms.exe')
const planFile=dir+'/random-order.json'
const clean=s=>String(s).replace(/[\r\n|]+/g,' ').replace(/C:\\Users\\[^\\]+/ig,'~').replace(/for [^ ]+ exited/g,'exited').slice(-350)
const loads=async()=> (await getModels()).flatMap(m=>m.loaded_instances.map(i=>i.id))
function publish(plan){
  save(planFile,plan)
  const lines=['# Local model list','','Random order, one model at a time. Load and provider errors are unscored.','',
    '| Order | Model | Tool training advertised | Status | Note | Updated (UTC) |',
    '|---:|---|---|---|---|---|']
  plan.forEach((m,i)=>lines.push('| '+[i+1,clean(m.key),m.tools?'Yes':'No',m.status,clean(m.note??''),m.updated??''].join(' | ')+' |'))
  writeFileSync(compare?dir+'/MODELS.md':'MODELS.md',lines.join('\n')+'\n')
}
const state=(status,model,phase)=>{
  const s={status,model,phase,pid:process.pid,updated:new Date().toISOString()}
  save(dir+'/queue.json',s)
  appendFileSync(log,JSON.stringify(s)+'\n')
}
const getModels=async()=> (await (await fetch('http://127.0.0.1:1234/api/v1/models',{redirect:'error'})).json()).models
mkdirSync(dir,{recursive:true})
writeFileSync(lock,String(process.pid),{flag:'wx'})
const fd=openSync(log,'a')
const run=(bin,args)=>spawnSync(bin,args,{windowsHide:true,stdio:['ignore',fd,fd]}).status===0
try{
  const saved=existsSync(planFile)?JSON.parse(readFileSync(planFile)):null
  const plan=compare?planFor(JSON.parse(readFileSync('results/local/random-order.json')),saved,pin?.snapshot):saved??[]
  if(retry){
    const dir=records+'/'+version+'/blackboxtoolcall-73520c7037d5'
    if(!saved||plan[2].key!=='blackboxtoolcall'||plan[2].status!=='unscored-error'||
       existsSync(dir+'/remaining'))throw Error('BlackBox retry not available')
    interruptedCard(dir)
    const sagui=records+'/'+version+'/sagui-5d95a5c324ea'
    if(plan[3].status!=='unscored-error'||existsSync(sagui+'/remaining')||existsSync(sagui+'/scorecard.json')||
       createHash('sha256').update(readFileSync(sagui+'/turns.jsonl')).digest('hex')!=='8ab2140b962950f68108b773358b646c8bb6c78aae8a9fc2cd0d1f2b10313f73')
      throw Error('Unexpected Sagui interruption')
    plan[3].status='queued'
    plan[3].note='First request terminated during restart; no scored prefix'
    plan[2].status='queued'
    plan[2].note='Browse interrupted (400 terminated); retry after reported CPU change, first three results retained'
  }
  if(recover){
    if(!saved||plan[0].status!=='unscored-error'||plan.slice(1).some(p=>p.status!=='queued'))
      throw Error('Unexpected recovery plan')
    const dir=records+'/'+version+'/minicpm5-7a8d05af1f65'
    interruptedCard(dir)
    if(existsSync(dir+'/remaining'))throw Error('Recovery already attempted')
    plan[0].status='queued'
    plan[0].note='save: context overflow, unscored'
  }
  if(compare){
    if(stopped()||!existsSync('CAMPAIGN_STOP'))throw Error('Campaign flags prevent comparison')
    if(pin){
      const check=execFileSync('wslc.exe',['exec','-w',pin.cwd,'openfilebot-eval-dev','node',preload],{encoding:'utf8'})
      if(check.trim()!=='Verified '+pin.suite)throw Error('Unverified music comparison')
    }else execFileSync(process.execPath,['curation/prompt-snapshot.test.mjs'],{stdio:['ignore',fd,fd]})
  }
  const inventory=await getModels()
  const fresh=compare?[]:inventory.filter(m=>m.type==='llm'&&!plan.some(p=>p.key===m.key))
  for(let i=fresh.length-1;i>0;i--){
    const j=randomInt(i+1)
    ;[fresh[i],fresh[j]]=[fresh[j],fresh[i]]
  }
  for(const m of fresh)plan.push({key:m.key,tools:!!m.capabilities?.trained_for_tool_use,status:'queued'})
  if(!plan.length)throw Error('No local LLMs found')
  if(process.argv.includes('--continue-missing')){
    for(const entry of plan){
      if(entry.status!=='unscored-error'||entry.continuation)continue
      const p=prior(entry.key)
      if(!p)continue
      entry.note=p.unscored.map(t=>t+': '+p.reasons[t]).join(', ')
      if(!p.missing.length){entry.status='partial';continue}
      entry.continuation=p.dir
      entry.status='queued'
    }
  }
  publish(plan)
  for(const entry of plan){
    if(stopped())break
    if(!['queued','loading','running','stopped'].includes(entry.status))continue
    const model=entry.key,key='eval-'+model
    if(compare){
      if(entry.status!=='queued')throw Error('Review interrupted candidate before resuming')
      await verifyWeights(model,JSON.parse(execFileSync(lms,['ls','--json'],{encoding:'utf8'})))
      if(stopped()||!existsSync('CAMPAIGN_STOP'))break
    }
    const resume=(recover&&entry===plan[0])||(retry&&(entry===plan[2]||entry===plan[3]))
    const mark=(status,note=entry.continuation||resume?entry.note:'')=>{
      Object.assign(entry,{status,note,updated:new Date().toISOString()})
      publish(plan)
      state(status,model,'adaptive')
    }
    const active=await loads()
    if(compare&&active.length)throw Error('Comparison requires idle LM Studio')
    if(active.some(id=>id.startsWith('eval-')&&id!==key))throw Error('Another evaluation model is loaded')
    if(!/^[a-z0-9-]+$/.test(model)){mark('unsupported','Unsupported local identifier');continue}
    mark('loading')
    try{
      if(!active.includes(key)){
        const r=spawnSync(lms,['load',model,'-c','16384','--parallel','1','--identifier',key,'--ttl','7200','-y'],
          {encoding:'utf8',windowsHide:true,timeout:600000})
        if(r.status!==0){
          const why=clean(r.error?.message||r.stderr||r.stdout||'LM Studio exit '+r.status)
          mark(stopped()?'stopped':'load-error',why)
          continue
        }
      }
      const info=(await getModels()).find(m=>m.key===model)
      const instance=info?.loaded_instances.find(i=>i.id===key)
      if(!instance||instance.config.context_length!==16384){
        mark('load-error',instance?'Incompatible context length':'Requested model instance missing')
        continue
      }
      if(stopped()){mark('stopped');break}
      mark('running')
      const result=spawnSync(process.execPath,['curation/local.mjs',model,...(compare?[(pin||resume)?process.argv[2]:'--candidate-b']:[])],{windowsHide:true,stdio:['ignore',fd,fd],
        env:{...process.env,OFB_CONTINUE:entry.continuation??''}})
      if(stopped())mark('stopped')
      else if(result.status===2)mark('partial',[entry.note,'See scorecard for unscored tasks'].filter(Boolean).join('; '))
      else if(result.status===0)mark('finished')
      else {
        mark('unscored-error','Worker interrupted or incompatible; see queue.log')
        if(compare)throw Error('Candidate worker failed')
      }
    }finally{
      if((await loads()).includes(key))run(lms,['unload',key])
      if((await loads()).includes(key))throw Error('Previous model still loaded; refusing overlap')
    }
  }
  state(stopped()?'stopped':plan.some(m=>m.status!=='finished')?'finished-with-errors':'finished')
}catch(err){state('interrupted');appendFileSync(log,String(err)+'\n');throw err}
finally{closeSync(fd);unlinkSync(lock)}
