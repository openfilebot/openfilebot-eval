import {existsSync} from 'node:fs'
import {join,isAbsolute} from 'node:path'
import {execFile} from 'node:child_process'

const model='tencent/hy4.1-flash'
export function helper(){
  const folder=process.env.PERPLEXITY_BUNDLE_DIR||process.env.REMOTEBOX_BUNDLE_DIR
  if(process.platform==='linux'){
    if(!folder||!isAbsolute(folder)||!existsSync(join(folder,'pplx')))
      throw Error('Container credential helper unavailable; no model request made')
    return join(folder,'pplx')
  }
  if(process.platform!=='win32'||!folder||!isAbsolute(folder)||!existsSync(join(folder,'pplx.exe')))
    throw Error('Windows secure credential helper unavailable; offline only')
  return join(folder,'pplx.exe')
}
export function payload(body){
  if(body.model!==model||body.stream!==false||
     body.messages.filter(m=>m.role==='user').length!==1)throw Error('Unexpected pilot settings')
  const {messages,tools,temperature,seed,stream}=body
  return JSON.stringify({model,messages,tools,temperature,seed,stream})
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
  const {prompt_tokens,completion_tokens,total_tokens,completion_tokens_details}=data.usage||{}
  const reasoning_tokens=completion_tokens_details?.reasoning_tokens
  return {choices:[{finish_reason:first.finish_reason,message:{content,tool_calls}}],
    usage:{prompt_tokens,completion_tokens,total_tokens,...(Number.isSafeInteger(reasoning_tokens)?{reasoning_tokens}:{})}}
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
      const curl=process.platform==='linux'?'/usr/bin/curl':join(process.env.SystemRoot,'System32','curl.exe')
      const proc=execFile(binary,['credentials','run',handle,'--',curl,
        '-q','--silent','--proto','=https','--connect-timeout','30','--header','Content-Type: application/json',
        '--data-binary','@-','--write-out','%{http_code}','https://openrouter.ai/api/v1/chat/completions'],
        {encoding:'utf8',windowsHide:true,signal},(err,stdout)=>{
          if(err)return reject(Error('Secure request failed'))
          try{resolve(decode(stdout))}catch(e){reject(e)}
        })
      proc.stdin.on('error',()=>reject(Error('Request input failed')))
      proc.stdin.end(input)
    })
    if(process.platform!=='linux')throw Error('Native music evaluation requires haven-mausbot')
    const {runNative}=await import('../curation/native.mjs')
    await runNative({model,complete,...pilotOptions(process.argv.slice(3))})
  }
}
