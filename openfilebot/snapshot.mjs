// Extract literal definitions without importing any plugin or executing its code.
import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const root=process.argv[2]||'../../openfilebot'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const revision=git('rev-parse','HEAD')
const configs={
  'wallet-tools':['wallet_info','get_balances'],
  arkiv:['arkiv_query'],
  'haven-aol':['aol_gate_info','aol_epoch','aol_market_cap'],
  'storage-synapse':['synapse_pin_status','synapse_list_pins','synapse_payment_status','synapse_fund']
}
const tools=[]
for(const [plugin,names] of Object.entries(configs)){
  const path='dsh-'+plugin+'/src/index.ts'
  const src=git('show',revision+':'+path)
  for(const name of names){
    const def=src.split("name: '"+name+"',")[1]?.split(/\n\s*output:/)[0]
    if(!def)throw Error(name)
    const [desc,params]=def.split('parameters:')
    const literals=s=>[...s.matchAll(/'((?:\\.|[^'\\])*)'/g)].map(m=>m[1].replaceAll("\\'","'")).join('')
    const properties={}, required=[]
    for(const m of params.matchAll(/(\w+):\s*\{\s*type:\s*'(\w+)',\s*([^{}]*?description:\s*'(?:\\.|[^'\\])*'),?\s*\}(?: as any)?,/gs)){
      const [,field,type,meta]=m
      properties[field]={type,description:literals(meta)}
      if(meta.includes('additionalProperties: true')) properties[field].additionalProperties=true
      if(meta.includes('required: true')) required.push(field)
    }
    if(!literals(desc)||Object.keys(properties).length!==(params.match(/type:\s*'/g)||[]).length)throw Error('Review schema '+name)
    tools.push({type:'function',function:{name,description:literals(desc),parameters:{type:'object',properties,required,additionalProperties:false}}})
  }
}
writeFileSync('tools.json',JSON.stringify({revision,tools},null,2)+'\n')
