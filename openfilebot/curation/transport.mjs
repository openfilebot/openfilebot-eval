const model='tencent/hy4.1-flash'
// Absolute per-completion deadline, including prompt processing and response body.
export const localTurnMs=60*60*1000
export function guardLocalTurn(req,stopped){
  const deadline=setTimeout(()=>req.destroy(Object.assign(
    Error('LM Studio turn exceeded one hour; unscored'),{code:'LOCAL_TURN_TIMEOUT'})),localTurnMs)
  const stop=setInterval(()=>{if(stopped())req.destroy(Error('Local stop'))},2000)
  req.once('close',()=>{clearTimeout(deadline);clearInterval(stop)})
}
export function payload(body,expected=model){
  if(body.model!==expected||body.stream!==false||
     body.messages.filter(m=>m.role==='user'&&!m.hostEvent).length!==1)throw Error('Unexpected pilot settings')
  const {tools,temperature,seed,stream}=body
  const seen=new Set()
  const messages=body.messages.map(({hostEvent,...m})=>{
    if(hostEvent===undefined)return m
    if(m.role!=='user'||seen.has(hostEvent)||!(hostEvent==='catalog'&&m.content.includes('<available_skills>')||
      hostEvent==='download'&&m.content.startsWith('Your background download "')))throw Error('Unexpected host event')
    seen.add(hostEvent)
    return m
  })
  return JSON.stringify({model:expected,messages,tools,temperature,seed,stream})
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
