// The model server stays on Windows loopback. Only the evaluator runs in WSLC.
import {spawn,execFileSync} from 'node:child_process'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {request as http} from 'node:http'
import {createInterface} from 'node:readline'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,mkdirSync,appendFileSync,createReadStream} from 'node:fs'
import {manifest as dev,screened,grade} from './music.mjs'
import {reserve} from './reserve.mjs'
import {reliability} from './reliability.mjs'
import {coverage} from './coverage.mjs'
import {save} from './runtime.mjs'
import {payload,guardLocalTurn} from './transport.mjs'
import * as comparison from './prompt-plan.mjs'
import {selection,preload} from './unhobble.mjs'
import {root,snapshot,candidate,suites} from './prompt-snapshot.mjs'
const [model,arg]=process.argv.slice(2)
const retry=arg==='--retry-blackbox'&&model==='blackboxtoolcall'
const fresh=arg==='--retry-blackbox'&&model==='sagui'
const recover=arg==='--resume-context'||retry||fresh
const pin=selection(process.argv.slice(3))
const compare=process.platform==='win32'&&(arg==='--candidate-b'||recover||!!pin)
if(compare&&(process.argv.length!==4||process.env.OFB_CONTINUE||
   readFileSync('results/local/queue.lock','utf8')!==String(process.ppid)))throw Error('Candidate requires supervisor')
const requested=compare?undefined:arg
const held=requested==='reserve'||(process.platform==='linux'&&requested?.startsWith('reserve-'))
const manifest=held?reserve:dev
const task=requested==='reserve'?undefined:requested
reliability([...dev,...reserve],[])
if(!/^[a-z0-9-]+$/.test(model??'')||task&&!manifest.some(c=>c.task===task))throw Error('Invalid local model or task')
const prefix='OFB:'
if(process.platform==='linux'){
  const {evaluate}=await import('./native.mjs')
  const input=createInterface({input:process.stdin})[Symbol.asyncIterator]()
  const send=data=>console.log(prefix+JSON.stringify(data))
  try{
    const row=await evaluate(task,async body=>{
      send({request:JSON.parse(payload(body,model))})
      const line=await input.next()
      if(line.done)throw Error('Local bridge disconnected')
      return JSON.parse(line.value)
    },model)
    send({row})
  }catch(error){
    if(error.message!=='Unfinished DSH session; unscored')throw error
    send({unscored:'turn-limit'})
  }finally{process.stdin.destroy()}
}else{
  const base='http://127.0.0.1:1234'
  const key='eval-'+model
  const inventory=await (await fetch(base+'/api/v1/models',{redirect:'error'})).json()
  const info=inventory.models.find(m=>m.key===model)
  const instance=info?.loaded_instances.find(i=>i.id===key)
  if(!instance||instance.config.context_length!==16384)throw Error('Load '+key+' with 16384 context first')
  const hash=createHash('sha256')
  for(const f of ['local.mjs','continuation.mjs','capabilities.mjs','interpret.mjs','coverage.mjs','reserve.mjs','reliability.mjs','native-audio.py','music.json','music.mjs','native.mjs','native-tools.mjs','transport.mjs','loop.mjs','mp3.py','confine.py'])
    hash.update(readFileSync('curation/'+f))
  const bridge=hash.digest('hex').slice(0,12)
  const version=pin?.version??(compare?comparison.version:bridge)
  const studio=join(homedir(),'.lmstudio')
  const files=JSON.parse(execFileSync(join(studio,'bin','lms.exe'),['ls','--json'],{encoding:'utf8'}))
  const file=files.find(f=>f.modelKey===model&&f.type==='llm'&&f.format==='gguf')
  if(!file||file.sizeBytes!==info.size_bytes)throw Error('Model file identity mismatch')
  const weights=createHash('sha256')
  for await(const chunk of createReadStream(join(studio,'models',file.path)))weights.update(chunk)
  const sha256=weights.digest('hex')
  const identity={model,version,sha256,filename:file.path,context:instance.config.context_length,
    engine:instance.engine,architecture:info.architecture,quantization:info.quantization}
  if(compare){
    const prior=comparison.baseline(model)
    if(prior.sha256!==sha256||prior.engine!==identity.engine)throw Error('Candidate engine or weight mismatch')
    Object.assign(identity,{bridge,snapshot:pin?.snapshot??snapshot,candidate:pin?.candidate??candidate,suite:pin?.suite??suites.candidate,baselineVersion:prior.version})
  }
  const parent=(pin?.records??(compare?comparison.records:'results/local'))+'/'+version+'/'+model+'-'+sha256.slice(0,12)+(held?'/reserve':'')
  const dir=recover?parent+'/remaining':parent
  if(compare&&existsSync(dir))throw Error('Refusing to reuse candidate directory')
  mkdirSync(dir,{recursive:true})
  const rows=[],unscored=[]
  if(fresh)identity.retryFrom='routing'
  else if(recover){
    const card=comparison.interruptedCard(parent)
    if(card.sha256!==sha256||card.engine!==identity.engine)throw Error('Interrupted identity mismatch')
    identity.resumedBridge=card.bridge
    for(const row of card.cases)save(dir+'/'+row.task+'.json',row)
    if(retry)identity.retryFrom='browse'
    else save(dir+'/save.unscored.json',{...identity,task:'save',reason:'context-overflow',turn:15})
  }
  if(process.env.OFB_CONTINUE){
    const {prior}=await import('./continuation.mjs')
    const p=prior(model)
    if(task||held||!p||p.dir!==process.env.OFB_CONTINUE||!p.dir.endsWith('-'+sha256.slice(0,12))||
       p.saved&&(p.saved.sha256!==sha256||p.saved.engine!==identity.engine||p.saved.context!==identity.context))
      throw Error('Incompatible continuation')
    identity.previousSnapshot=p.dir
    for(const row of p.saved?.cases??[]){
      const path=dir+'/'+row.task+'.json'
      if(!existsSync(path))save(path,{...row,sourceSnapshot:p.dir})
    }
    for(const id of p.unscored){
      const path=dir+'/'+id+'.unscored.json'
      if(!existsSync(path))save(path,{...identity,task:id,reason:p.reasons[id]})
    }
  }
  const stopped=()=>comparison.blocked(existsSync('LOCAL_STOP')||(compare&&!existsSync('CAMPAIGN_STOP')))
  const check=()=>{if(stopped())throw Error('Local evaluation stopped')}
  // Avoid fetch's shorter header timeout. Each model call has its own deadline.
  const complete=body=>new Promise((resolve,reject)=>{
    const req=http(base+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'}},res=>{
      let text=''
      res.setEncoding('utf8').on('data',s=>text+=s).on('error',reject).on('end',()=>{
        try{
          const data=JSON.parse(text)
          if(comparison.contextOverflow(res.statusCode,data))
            throw Object.assign(Error('Local context exceeded'),{code:'LOCAL_CONTEXT_OVERFLOW'})
          if(res.statusCode!==200||!data.choices?.[0]?.message)throw Error('LM Studio '+res.statusCode+': '+String(data.error?.message??data.error).slice(0,300))
          resolve(data)
        }catch(e){reject(e)}
      })
    })
    req.on('error',reject)
    guardLocalTurn(req,stopped)
    req.end(JSON.stringify({...body,tools:body.tools?.length?body.tools:undefined,model:key}))
  })
  async function run(id){
    const cwd=pin?.cwd??('/repo/openfilebot'+(compare?'/'+root:''))
    const guard=compare?['--import',pin?preload:'/repo/openfilebot/curation/prompt-guard.mjs']:[]
    const child=spawn('wslc.exe',['exec','-i','-w',cwd,'openfilebot-eval-dev','node',...guard,'curation/local.mjs',model,id],{stdio:['pipe','pipe','inherit']})
    const exit=new Promise(resolve=>child.once('close',resolve))
    let row,n=0,limit=false,truncated=false
    try{
      for await(const line of createInterface({input:child.stdout})){
        if(!line.startsWith(prefix))continue
        const msg=JSON.parse(line.slice(prefix.length))
        if(msg.unscored==='turn-limit'){limit=true;child.stdin.end();continue}
        if(msg.row){row=msg.row;child.stdin.end();continue}
        check()
        const request=msg.request
        if(request.model!==model)throw Error('Model mismatch')
        const turn=++n
        const log=data=>appendFileSync(dir+'/turns.jsonl',JSON.stringify({task:id,turn,...data})+'\n')
        log({request:true})
        const reply=await complete(request).catch(e=>{
          log({unscored:true,error:e.code??'LOCAL_TRANSPORT_ERROR'})
          throw e
        })
        const first=reply.choices[0]
        truncated=first.finish_reason==='length'
        const {content,tool_calls}=first.message
        log({finish:first.finish_reason,usage:reply.usage,content,tool_calls})
        console.log(model,id,turn,first.finish_reason,tool_calls?.map(t=>t.function.name)??[],reply.usage?.completion_tokens)
        check()
        child.stdin.write(JSON.stringify({choices:[{finish_reason:first.finish_reason,message:{content,tool_calls}}],usage:reply.usage})+'\n')
      }
      const code=await exit
      if(code===0&&limit&&!row&&n===32)return {unscored:'turn-limit'}
      if(code===1&&truncated&&!row)return {unscored:'provider-length'}
      if(code!==0||row?.task!==id||row.model!==model)throw Error('Incomplete local evaluation; unscored')
      return row
    }catch(e){
      if(e.code==='LOCAL_CONTEXT_OVERFLOW'&&!stopped())return {unscored:'context-overflow'}
      if(e.code==='LOCAL_TURN_TIMEOUT'&&!stopped())return {unscored:'turn-timeout'}
      throw e
    }finally{child.stdin.destroy();child.kill()}
  }
  for(const c of manifest){
    if(task&&task!==c.task)continue
    check()
    const path=dir+'/'+c.task+'.json'
    if(!existsSync(path)&&screened(c,rows))continue
    const marker=dir+'/'+c.task+'.unscored.json'
    const row=existsSync(path)?JSON.parse(readFileSync(path)):existsSync(marker)?
      {unscored:JSON.parse(readFileSync(marker)).reason}:await run(c.task)
    if(row.unscored){
      if(!existsSync(marker))save(marker,{...identity,task:c.task,reason:row.unscored})
      unscored.push(c.task)
      console.log(model,c.task,'UNSCORED',row.unscored)
      continue
    }
    if(row.task!==c.task||row.model!==model||rows.length&&rows[0].suite!==row.suite)throw Error('Suite mismatch')
    if(compare)comparison.checkRow(row,pin?.suite)
    const verified=grade(row)
    if(verified.pass!==row.pass)throw Error('Checkpoint verdict mismatch')
    Object.assign(row,verified)
    save(path,row)
    rows.push(row)
    console.log(model,c.task,row.pass?'PASS':row.failed)
    const {byCapability:capabilities,...scope}=coverage(manifest,rows)
    save(dir+'/scorecard.json',{...identity,split:held?'holdout':'dev',cases:rows,partial:rows.length!==manifest.length,unscored,capabilities,scope})
  }
  if(unscored.length){
    const {byCapability:capabilities,...scope}=coverage(manifest,rows)
    save(dir+'/scorecard.json',{...identity,split:held?'holdout':'dev',cases:rows,partial:true,unscored,capabilities,scope})
    process.exitCode=2
  }
}
