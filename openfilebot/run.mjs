import {spawn,execFileSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import {createHash,randomUUID} from 'node:crypto'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {readFileSync,writeFileSync,renameSync,existsSync,mkdirSync,createReadStream,statSync,readdirSync,unlinkSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {cases} from './cases.mjs'
import {summarize} from './metrics.mjs'

const flags=process.argv.slice(2)
const container='haven-mausbot', base='http://127.0.0.1:1234'
const home=join(homedir(),'.lmstudio'), root=join(home,'models')
const cmd=(bin,...args)=>execFileSync(bin,args,{encoding:'utf8',timeout:180000,stdio:['ignore','pipe','pipe']}).trim()
const lms=(...args)=>cmd(join(home,'bin','lms.exe'),...args)
const wsl=(...args)=>cmd('wslc.exe',...args)
const hash=data=>createHash('sha256').update(data).digest('hex')
const files=['tools.json','cases.mjs','worker.mjs','metrics.mjs','test.mjs']
const suite=hash([...files.slice(0,-1),'run.mjs'].map(f=>readFileSync(f,'utf8').replaceAll('\r\n','\n')).join('\n')).slice(0,16)
const dir='/tmp/openfilebot-eval-'+suite
const repeat=Number(flags.find(s=>s.startsWith('--repeat='))?.slice(9)??3)
if(!Number.isSafeInteger(repeat)||repeat<1||repeat>20)throw Error('Expected --repeat=1 through --repeat=20')
const out='results/'+suite+'-r'+repeat
const read=(path,alt)=>existsSync(path)?JSON.parse(readFileSync(path)):alt
function save(path,value){
  writeFileSync(path+'.tmp',JSON.stringify(value,null,2)+'\n')
  renameSync(path+'.tmp',path)
}
const log=(...msg)=>console.log(new Date().toISOString(),...msg)
const stop=()=>existsSync('STOP')
function prepare(){
  wsl('exec',container,'mkdir','-p',dir)
  for(const file of files)wsl('cp',file,container+':'+dir+'/')
  const version=wsl('exec',container,'dsh','--version')
  if(version!=='0.4.1-alpha.1')throw Error('Review DSH version: '+version)
  log(version,wsl('exec','-w',dir,container,'node','test.mjs'),suite)
}
function bridge(){
  const child=spawn('wslc.exe',['exec','-i','-w',dir,container,'node','worker.mjs'],{stdio:['pipe','pipe','inherit']})
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
  child.stdin.on('error',()=>{})
  return {close:()=>child.stdin.end(),async ask(data){
    child.stdin.write(JSON.stringify(data)+'\n')
    const timeout=AbortSignal.timeout(30000)
    const line=await Promise.race([lines.next(),new Promise((_,reject)=>timeout.onabort=()=>reject(Error('WSLC timeout')))])
    if(line.done)throw Error('WSLC disconnected')
    return JSON.parse(line.value)
  }}
}
async function digest(file){
  const cache=read('results/cache.json',{})
  const {size,mtimeMs}=statSync(file)
  const key=hash(JSON.stringify([file,size,mtimeMs]))
  if(!cache[key]||flags.includes('--rehash')){
    const h=createHash('sha256')
    for await(const chunk of createReadStream(file))h.update(chunk)
    cache[key]=h.digest('hex');save('results/cache.json',cache)
  }
  return cache[key]
}
function inventory(){
  const disk=readdirSync(root,{recursive:true}).filter(p=>/\.gguf$/i.test(p)&&!/mmproj|-(?!00001)\d{5}-of-\d{5}/i.test(p))
  const models=JSON.parse(lms('ls','--json')).filter(m=>m.type==='llm'&&disk.some(p=>p.replaceAll('\\','/').toLowerCase()===m.path.toLowerCase()))
  const missing=disk.filter(p=>!models.some(m=>m.path.toLowerCase()===p.replaceAll('\\','/').toLowerCase()))
  save(out+'/inventory.json',{models,missing})
  log('Indexed',models.length,'unindexed',missing)
  return models.sort((a,b)=>a.sizeBytes-b.sizeBytes)
}
async function infer(model,body){
  const start=performance.now()
  const res=await fetch(base+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...body,model}),signal:AbortSignal.timeout(180000)})
  if(!res.ok)throw Error('HTTP '+res.status+' '+(await res.text()).slice(0,350))
  const data=await res.json()
  if(!data.choices?.[0]?.message)throw Error('No completion')
  return {choice:data.choices[0],ms:Math.round(performance.now()-start),usage:data.usage}
}
function report(print=true){
  const all=readdirSync(out).filter(f=>f.endsWith('.run.json')).map(f=>read(out+'/'+f))
  const rows=all.flatMap(r=>['dev','holdout'].map(split=>({model:r.model.modelKey,sha:r.sha.slice(0,12),...summarize(Object.values(r.rows),split,repeat)})))
  save(out+'/scores.json',rows)
  if(print)console.table(rows.map(({perLabel,...r})=>r))
}
async function run(model,attempt){
  const sha=await digest(join(root,model.path))
  const file=out+'/'+sha+'.run.json'
  const state=read(file,{suite,sha,model,repeat,timeoutMs:180000,started:new Date(),node:process.version,cli:lms('--version'),dsh:'0.4.1-alpha.1',context:4096,rows:{},transportErrors:[]})
  const key=c=>c.id+'#'+attempt
  const todo=cases.filter(c=>!state.rows[key(c)]||state.rows[key(c)].error)
    .filter(c=>!flags.includes('--dev')||c.split==='dev')
  if(!todo.length||stop())return
  if(flags.includes('--watch')&&state.retryAfter>Date.now())return
  const id='ofbeval-'+randomUUID().slice(0,8)
  let worker,loaded=false
  try{
    log('Loading',model.modelKey,'round',attempt,'pending',todo.length)
    lms('load',model.modelKey,'--identifier',id,'--ttl','600','-c','4096','--parallel','1','-y')
    loaded=true
    const instance=JSON.parse(lms('ps','--json')).find(m=>m.identifier===id)
    if(instance?.path!==model.path||instance.contextLength!==4096)throw Error('Loaded identity or context mismatch')
    state.instance=instance
    delete state.failure;delete state.retryAfter
    worker=bridge()
    let failures=0
    for(const c of todo){
      if(stop())break
      const body=await worker.ask({op:'request',id:c.id})
      let result
      try{result=await infer(id,body)}
      catch(e){
        const timedOut=e.name==='TimeoutError'
        state.rows[key(c)]={id:c.id,attempt,split:c.split,gold:c.name,pred:timedOut?'TIMEOUT':'ERROR',
          exact:false,valid:false,at:new Date(),timedOut,...(timedOut?{ms:180000}:{error:e.message})}
        if(!timedOut)state.transportErrors.push(state.rows[key(c)])
        save(file,state);log(model.modelKey,c.id,e.message)
        if(timedOut){failures=0;continue}
        if(++failures>=2)throw e
        continue
      }
      failures=0
      const {choice,ms,usage}=result
      const scored=await worker.ask({op:'score',id:c.id,choice})
      state.rows[key(c)]={...scored,attempt,ms,usage,at:new Date()}
      save(file,state);report(false)
      log(model.modelKey,c.id,scored.pred,scored.exact,ms)
      if(flags.includes('--smoke'))break
    }
  }catch(e){
    state.failure=String(e.stderr||e.message).slice(-650)
    state.retryAfter=Date.now()+3600000
    log('Deferred',model.modelKey,state.failure)
  }finally{
    worker?.close()
    if(loaded)try{lms('unload',id)}catch{log('Unload failed; TTL set',id)}
    save(file,state);report(false)
  }
}
async function sweep(){
  if(!await fetch(base+'/v1/models',{signal:AbortSignal.timeout(5000)}).then(r=>r.ok).catch(()=>false))
    lms('server','start','--bind','127.0.0.1','--port','1234')
  const models=inventory()
  const key=flags.find(s=>s.startsWith('--model='))?.slice(8)
  if(key&&!models.some(m=>m.modelKey===key))throw Error('Model not found: '+key)
  for(let round=1;round<=repeat&&!stop();round++)for(const m of models){
    if(stop())break
    if(key&&key!==m.modelKey)continue
    try{await run(m,round)}catch(e){log(m.modelKey,e.message)}
    if(flags.includes('--smoke'))return
  }
  report()
}
mkdirSync(out,{recursive:true})
if(flags.includes('--dry-run')){
  const list=inventory().filter(m=>!flags.some(s=>s.startsWith('--model='))||flags.includes('--model='+m.modelKey))
  const selected=cases.filter(c=>!flags.includes('--dev')||c.split==='dev')
  console.log({suite,models:list.map(m=>m.modelKey),cases:selected.length,repeat,planned:list.length*selected.length*repeat})
}
else if(flags.includes('--report'))report()
else if(flags.includes('--test'))prepare()
else{
  const lock='results/worker.pid'
  if(existsSync(lock)){
    try{process.kill(Number(readFileSync(lock)),0);throw Error('Worker already running')}
    catch(e){if(e.code!=='ESRCH')throw e;unlinkSync(lock)}
  }
  writeFileSync(lock,String(process.pid),{flag:'wx'})
  try{
    do{
      if(stop())break
      try{prepare();await sweep()}catch(e){if(!flags.includes('--watch'))throw e;log(e.message)}
      if(!flags.includes('--watch'))break
      for(let i=0;i<60&&!stop();i++)await wait(10000)
    }while(!stop())
  }finally{unlinkSync(lock)}
}
