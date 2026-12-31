// The model server stays on Windows loopback. Only the evaluator runs in WSLC.
import {spawn} from 'node:child_process'
import {request as http} from 'node:http'
import {createInterface} from 'node:readline'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,mkdirSync,appendFileSync} from 'node:fs'
import {manifest,screened} from './music.mjs'
import {save} from './runtime.mjs'
import {payload,guardLocalTurn} from './transport.mjs'
const [model,task]=process.argv.slice(2)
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
  }finally{process.stdin.destroy()}
}else{
  const base='http://127.0.0.1:1234'
  const key='eval-'+model
  const inventory=await (await fetch(base+'/api/v1/models',{redirect:'error'})).json()
  const info=inventory.models.find(m=>m.key===model)
  const instance=info?.loaded_instances.find(i=>i.id===key)
  if(!instance||instance.config.context_length!==16384)throw Error('Load '+key+' with 16384 context first')
  const hash=createHash('sha256')
  for(const f of ['local.mjs','music.json','music.mjs','native.mjs','native-tools.mjs','transport.mjs','loop.mjs','mp3.py','confine.py'])
    hash.update(readFileSync('curation/'+f))
  const version=hash.digest('hex').slice(0,12)
  const dir='results/local/'+version+'/'+model
  mkdirSync(dir,{recursive:true})
  const rows=[]
  const stopped=()=>existsSync('LOCAL_STOP')||Date.now()>=Date.parse('2027-01-04T23:39:00-05:00')
  const check=()=>{if(stopped())throw Error('Local evaluation stopped')}
  // Avoid fetch's shorter header timeout. Each model call has its own deadline.
  const complete=body=>new Promise((resolve,reject)=>{
    const req=http(base+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'}},res=>{
      let text=''
      res.setEncoding('utf8').on('data',s=>text+=s).on('error',reject).on('end',()=>{
        try{
          const data=JSON.parse(text)
          if(res.statusCode!==200||!data.choices?.[0]?.message)throw Error('LM Studio '+res.statusCode+': '+String(data.error?.message??data.error).slice(0,300))
          resolve(data)
        }catch(e){reject(e)}
      })
    })
    req.on('error',reject)
    guardLocalTurn(req,stopped)
    req.end(JSON.stringify({...body,model:key}))
  })
  async function run(id){
    const child=spawn('wslc.exe',['exec','-i','-w','/repo/openfilebot','openfilebot-eval-dev','node','curation/local.mjs',model,id],{stdio:['pipe','pipe','inherit']})
    const exit=new Promise(resolve=>child.once('close',resolve))
    let row,n=0
    try{
      for await(const line of createInterface({input:child.stdout})){
        if(!line.startsWith(prefix))continue
        const msg=JSON.parse(line.slice(prefix.length))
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
        const {content,tool_calls}=first.message
        log({finish:first.finish_reason,usage:reply.usage,content,tool_calls})
        console.log(model,id,turn,first.finish_reason,tool_calls?.map(t=>t.function.name)??[],reply.usage?.completion_tokens)
        check()
        child.stdin.write(JSON.stringify({choices:[{finish_reason:first.finish_reason,message:{content,tool_calls}}],usage:reply.usage})+'\n')
      }
      if(await exit!==0||row?.task!==id||row.model!==model)throw Error('Incomplete local evaluation; unscored')
      return row
    }finally{child.stdin.destroy();child.kill()}
  }
  for(const c of manifest){
    if(task&&task!==c.task)continue
    check()
    const path=dir+'/'+c.task+'.json'
    if(!existsSync(path)&&screened(c,rows))continue
    const row=existsSync(path)?JSON.parse(readFileSync(path)):await run(c.task)
    if(rows.length&&rows[0].suite!==row.suite)throw Error('Suite mismatch')
    save(path,row)
    rows.push(row)
    console.log(model,c.task,row.pass?'PASS':row.failed)
    save(dir+'/scorecard.json',{model,context:instance.config.context_length,engine:instance.engine,
      architecture:info.architecture,quantization:info.quantization,cases:rows})
  }
}
