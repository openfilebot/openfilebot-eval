import {existsSync} from 'node:fs'
import {join,isAbsolute} from 'node:path'
import {execFile} from 'node:child_process'
import {runHarold} from '../curation/run.mjs'

const model='tencent/hy4.1-flash'
export function helper(){
  const folder=process.env.PERPLEXITY_BUNDLE_DIR||process.env.REMOTEBOX_BUNDLE_DIR
  if(process.platform!=='win32'||!folder||!isAbsolute(folder)||!existsSync(join(folder,'pplx.exe')))
    throw Error('Windows secure credential helper unavailable; offline only')
  return join(folder,'pplx.exe')
}
export function payload(body){
  if(body.model!==model||body.max_tokens!==384||body.stream!==false||
     body.messages.filter(m=>m.role==='user').length!==1)throw Error('Unexpected pilot settings')
  const {messages,tools,temperature,seed,max_tokens,stream}=body
  return JSON.stringify({model,messages,tools,temperature,seed,max_tokens,stream})
}
export function decode(raw){
  const status=Number(raw.slice(-3))
  if(status!==200){
    let code
    try{code=JSON.parse(raw.slice(0,-3))?.error?.code}catch{}
    if([400,422].includes(status)&&['unsupported_tools','tool_use_not_supported'].includes(code))
      throw Object.assign(Error('Provider explicitly rejects tool use'),{code:'UNSUPPORTED_TOOLS'})
    throw Error('OpenRouter HTTP '+status)
  }
  let data
  try{data=JSON.parse(raw.slice(0,-3))}catch{throw Error('Invalid response')}
  const first=data.choices?.[0]
  if(!first?.message||data.error)throw Error('Missing completion')
  const {content,tool_calls}=first.message
  const {prompt_tokens,completion_tokens,total_tokens}=data.usage||{}
  return {choices:[{finish_reason:first.finish_reason,message:{content,tool_calls}}],
    usage:{prompt_tokens,completion_tokens,total_tokens}}
}
export function pilotOptions(options){
  if(options.length>1)throw Error('Choose one pilot mode')
  const opt=options[0]??'--adaptive'
  if(['--adaptive','--exhaustive','--pilot'].includes(opt))return {mode:opt.slice(2)}
  if(opt==='--segments')return {mode:'pilot',segmentsOnly:true}
  if(/^--ladder=(discover|curate|replace|deliver|[1-4])$/.test(opt))return {mode:'pilot',ladderKey:opt.slice(9)}
  throw Error('Invalid pilot option')
}
if(import.meta.main){
  const binary=helper()
  if(process.argv.includes('--check'))console.log('Device helper present; no network request made')
  else{
    const handle=process.argv[2]
    if(!/^custom-cred:[0-9a-f-]+@openrouter\.ai$/i.test(handle||''))throw Error('Approved OpenRouter vault handle required')
    const complete=(body,signal)=>new Promise((resolve,reject)=>{
      const input=payload(body)
      const proc=execFile(binary,['credentials','run',handle,'--',join(process.env.SystemRoot,'System32','curl.exe'),
        '-q','--silent','--proto','=https','--max-time','140','--header','Content-Type: application/json',
        '--data-binary','@-','--write-out','%{http_code}','https://openrouter.ai/api/v1/chat/completions'],
        {encoding:'utf8',timeout:165000,windowsHide:true,signal},(err,stdout)=>{
          if(err)return reject(Error('Secure request failed'))
          try{resolve(decode(stdout))}catch(e){reject(e)}
        })
      proc.stdin.on('error',()=>reject(Error('Request input failed')))
      proc.stdin.end(input)
    })
    await runHarold({model,complete,...pilotOptions(process.argv.slice(3))})
  }
}
