import {existsSync,readFileSync,renameSync,mkdirSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {randomUUID} from 'node:crypto'
import {runPilot} from './api.mjs'
import {save,halt} from '../week.mjs'

const dir='results/relay'
const model='openai/gpt-4.1-mini'
export async function exchange(body,signal,folder=dir){
  if(body.model!==model)throw Error('Unexpected model')
  const id=randomUUID()
  const reply=folder+'/reply.json'
  save(folder+'/request.json',{id,body})
  while(!halt()){
    signal.throwIfAborted()
    if(existsSync(reply)){
      let data
      try{data=JSON.parse(readFileSync(reply,'utf8'))}catch{await sleep(200,undefined,{signal});continue}
      if(data.id===id){
        if(data.error)throw Error('OpenRouter transport failed: '+Number(data.error))
        if(!data.choices?.[0]?.message)throw Error('No returned choice')
        return data
      }
    }
    await sleep(200,undefined,{signal})
  }
  throw Error('Campaign stopped')
}
if(import.meta.main){
  mkdirSync(dir,{recursive:true})
  const request=dir+'/request.json'
  if(existsSync('results/api.lock'))throw Error('Worker already active')
  if(existsSync(request))renameSync(request,dir+'/previous-'+randomUUID()+'.json')
  try{
    await runPilot({provider:'openrouter',model,requestCap:36,complete:exchange})
    save(request,{done:true})
  }catch(e){save(request,{stopped:true});throw e}
}
