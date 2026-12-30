// Standalone operator CLI. The SDK owns authentication, not the observer.
import OpenAI from 'openai'
import {existsSync,readFileSync} from 'node:fs'
import {payload,decode} from '../media/device.mjs'
import {runHarold,scoreDir} from './run.mjs'
import {allCases} from './adaptive.mjs'
const model='tencent/hy4.1-flash'
const read=p=>existsSync(p)?JSON.parse(readFileSync(p,'utf8')):null
function status(){
  const ledger=read('results/api-requests.json')
  const state=read(scoreDir+'/screening.json')
  const cases=allCases.flatMap(id=>{
    const r=read(scoreDir+'/'+id+'.json')
    return r?[{id,pass:r.pass,turns:r.turns,tools:r.trace?.map(t=>t.name),failedChecks:r.failedChecks}]:[]
  })
  console.log(JSON.stringify({model,scoreDir,locked:existsSync('results/api.lock'),
    requests:ledger?.used??0,outputReservedOrUsed:ledger?.outputUsed??0,
    status:state?.status??'not started',next:state?.next?.id,interrupted:state?.interruptedCase,reason:state?.interruption,
    skipped:state?.skipped?.length,passed:cases.filter(r=>r.pass).length,cases}))
}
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
  if(extra.length||!['--status','--adaptive'].includes(mode))throw Error('Use --status or --adaptive')
  if(mode==='--status')status()
  else{
    let client
    try{client=new OpenAI({baseURL:'https://openrouter.ai/api/v1',maxRetries:0,logLevel:'off',
      fetch:(url,opts)=>{
        if(String(url)!=='https://openrouter.ai/api/v1/chat/completions')throw Error('Unexpected endpoint')
        return fetch(url,{...opts,redirect:'error'})
      }})}
    catch{throw Error('Configure the standalone SDK before launching the evaluation')}
    await runHarold({model,complete:transport(client),mode:'adaptive'})
  }
}
