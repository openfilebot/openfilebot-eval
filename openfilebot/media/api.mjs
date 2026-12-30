import {existsSync,readFileSync,writeFileSync,mkdirSync,unlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {bridge,dir,halt,prepare,save,suite} from '../week.mjs'
import {gold} from './gold.mjs'
import {personas} from './personas.mjs'

// The transport owns authentication. No secret, raw provider error or reasoning goes to WSLC.
export async function episode(worker,complete,{model,id,variant,signal,charge,maxTurns=9,caseKey}){
  let step=await worker.ask({id,variant,...(caseKey?{caseKey}:{})}),turns=0
  const usage=[],start=Date.now()
  while(!step.result){
    if(signal?.aborted||halt())throw Error('Campaign stopped')
    const remaining=420000-(Date.now()-start)
    if(turns>=maxTurns||remaining<=0){
      step=await worker.ask({stop:remaining<=0?'timeout':'turn budget'});break
    }
    const request={...step.body,model}
    const settle=charge()
    turns++
    const timeout=AbortSignal.timeout(Math.min(remaining,180000))
    let data
    try{data=await complete(request,signal?AbortSignal.any([signal,timeout]):timeout)}
    catch(e){
      if(!timeout.aborted)throw e
      step=await worker.ask({stop:'timeout'});break
    }
    const choice=data.choices?.[0]
    if(!choice?.message)throw Error('Invalid completion envelope')
    if(typeof settle==='function')settle(data.usage)
    const {prompt_tokens,completion_tokens,total_tokens}=data.usage||{}
    usage.push({prompt_tokens,completion_tokens,total_tokens})
    const {content,tool_calls}=choice.message
    step=await worker.ask({choice:{finish_reason:choice.finish_reason,message:{content,tool_calls}}})
  }
  return {...step.result,model,turns,usage,ms:Date.now()-start,suite,at:new Date()}
}

export async function runPilot({provider,model,complete,requestCap,ids=['album','rise'],round=1}){
  if(!Number.isSafeInteger(requestCap)||requestCap<=0||!model||!provider||typeof complete!=='function')throw Error('Explicit model, provider, transport and request cap required')
  if(!ids.length||ids.some(id=>!gold.some(c=>c.id===id&&c.split==='dev')))throw Error('Pilot takes development cases only')
  if(!Number.isSafeInteger(round)||round<1||round>3)throw Error('Invalid repetition')
  const identity=createHash('sha256').update(JSON.stringify([provider,model])).digest('hex')
  const out=dir+'/api-'+identity
  mkdirSync(out,{recursive:true})
  const lock='results/api.lock',ledger='results/api-requests.json'
  writeFileSync(lock,String(process.pid),{flag:'wx'})
  let worker
  try{
    const budget=existsSync(ledger)?JSON.parse(readFileSync(ledger)):{used:0,limit:requestCap}
    if(budget.limit!==requestCap||!Number.isSafeInteger(budget.used)||budget.used<0)throw Error('Review API ledger')
    const charge=()=>{
      if(budget.used>=requestCap)throw Error('Cumulative request cap reached')
      budget.used++;save(ledger,budget)
    }
    prepare()
    worker=bridge()
    for(const id of ids){
      const c=gold.find(t=>t.id===id)
      const profiles=personas[c.domain]?['neutral','specialist']:['neutral']
      if(round%2===0)profiles.reverse()
      for(const variant of profiles){
        const path=out+'/'+id+'-'+variant+'-'+round+'.json'
        if(existsSync(path))continue
        const result=await episode(worker,complete,{model,id,variant,charge})
        save(path,{provider,round,...result})
      }
    }
  }finally{worker?.end();unlinkSync(lock)}
}
