// Standalone operator CLI. The SDK owns authentication, not the observer.
import OpenAI from 'openai'
import {payload,decode} from '../media/device.mjs'
import {runNative,status} from './native.mjs'
const model='tencent/hy4.1-flash'
export function transport(client){
  return async(body,signal)=>{
    const input=JSON.parse(payload(body))
    let response
    try{response=await client.chat.completions.create(input,{signal})}
    catch(e){
      if(Number.isInteger(e.status))return decode(JSON.stringify({error:{code:e.code}})+e.status)
      throw Error('OpenRouter transport failed')
    }
    return decode(JSON.stringify(response)+'200')
  }
}
if(import.meta.main){
  const [mode,...extra]=process.argv.slice(2)
  if(extra.length||!['--status','--adaptive','--exhaustive'].includes(mode))throw Error('Use --status, --adaptive or --exhaustive')
  if(mode==='--status')console.log(JSON.stringify(status()))
  else{
    if(status().stop)throw Error('Campaign stopped')
    let client
    try{client=new OpenAI({baseURL:'https://openrouter.ai/api/v1',maxRetries:0,logLevel:'off',
      fetch:(url,opts)=>{
        if(String(url)!=='https://openrouter.ai/api/v1/chat/completions')throw Error('Unexpected endpoint')
        return fetch(url,{...opts,redirect:'error'})
      }})}
    catch{throw Error('Configure the standalone SDK before launching the evaluation')}
    await runNative({model,complete:transport(client),mode:mode.slice(2)})
  }
}
