import {createInterface} from 'node:readline'
import {isDeepStrictEqual} from 'node:util'
import {readFileSync} from 'node:fs'
import {cases} from './cases.mjs'
import {validateJsonSchemaValue,parameterSchemaSpecToJsonSchema} from '/usr/local/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-tools/lib/index.js'
const {tools}=JSON.parse(readFileSync('tools.json'))
const schemas=new Map()
for(const {function:f} of tools){
  const spec=Object.fromEntries(Object.entries(f.parameters.properties).map(([k,v])=>
    [k,f.parameters.required.includes(k)?{...v,required:true}:v]))
  f.parameters=parameterSchemaSpecToJsonSchema(spec)
  schemas.set(f.name,{...f.parameters,additionalProperties:false})
}
const system='You are OpenFileBot. Select at most one native tool for the next action. Use only explicit arguments, omit defaults, preserve types and case. Never invent missing values. Only fund with explicit authorization. If no call is appropriate, reply exactly NONE. Do not write calls as text.'
export function request(row){
  return {messages:[{role:'system',content:system},{role:'user',content:row.prompt}],tools,
    tool_choice:'auto',temperature:0,seed:314159,max_tokens:384,stream:false}
}
export function score(row,choice){
  const msg=choice?.message
  const calls=Array.isArray(msg?.tool_calls)?msg.tool_calls:[]
  const names=calls.map(c=>c?.function?.name||'INVALID')
  let pred='INVALID',args=null,valid=false
  if(choice?.finish_reason==='stop'&&msg?.content?.trim()==='NONE'&&!calls.length&&!msg.function_call&&
    (msg.tool_calls==null||Array.isArray(msg.tool_calls))){
    pred='NONE';valid=true;args={}
  }else if(calls.length===1&&['stop','tool_calls'].includes(choice?.finish_reason)&&calls[0]?.type==='function'){
    const fn=calls[0].function
    if(schemas.has(fn?.name)){
      pred=fn.name
      try{
        args=JSON.parse(fn.arguments)
        valid=validateJsonSchemaValue(schemas.get(pred),args).length===0
      }catch{}
    }
  }
  return {id:row.id,split:row.split,gold:row.name,pred,valid,
    exact:valid&&pred===row.name&&isDeepStrictEqual(args,row.args),
    falseFund:row.name!=='synapse_fund'&&names.includes('synapse_fund'),
    calls:calls.map(c=>c?.function),finish:choice?.finish_reason,
    text:typeof msg?.content==='string'?msg.content.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi,'').trim().slice(0,1200):undefined}
}
export function check(){
  for(const c of cases)if(c.name!=='NONE'){
    const errors=validateJsonSchemaValue(schemas.get(c.name),c.args)
    if(errors.length)throw Error(c.id+': '+errors)
  }
}
if(import.meta.main){
  check()
  const input=createInterface({input:process.stdin,terminal:false})
  for await(const line of input){
    const {op,id,choice}=JSON.parse(line)
    const row=cases.find(c=>c.id===id)
    console.log(JSON.stringify(op==='request'?request(row):score(row,choice)))
  }
}
