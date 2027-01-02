import {createHash} from 'node:crypto'
import {coordinates,reference} from './comparison.mjs'

// Fixed field order makes fingerprints independent of JSON key ordering.
const modelFields=['model','weights','quantization']
const sharedFields=['runner','dsh','plugins','pluginConfig','persona','skills',
  'fixtures','dataset','rubric','steps','engine','context','temperature','seed','stream']
function fields(input,keys){
  if(!input||Object.keys(input).length!==keys.length)throw Error('Unexpected manifest fields')
  return Object.fromEntries(keys.map(key=>{
    const v=input[key]
    if(!Object.hasOwn(input,key)||!(v===null||typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:/+-]{0,127}$/.test(v)))
      throw Error('Expected version identifiers or explicit null: '+key)
    return [key,v]
  }))
}
const hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
const music='e2a74db52298f4eaa0957f04ed947b5d3a72bc9b'
const evaluator='6e8ff60597c64833775b1baf4a08769df5fe8a6d'
// Pinned source and requested settings, not a claim of effective provider state.
export const historicalHY={
  card:reference,weights:null,quantization:null,
  conditions:{
    runner:'57039f1d9689ee3b71449c58b0a90d6d832105d1',
    dsh:null,plugins:null,pluginConfig:null,persona:music,skills:music,
    fixtures:evaluator,dataset:evaluator,rubric:evaluator,
    steps:'427e8f99ec7b21fa9cfee12579577e64fa5c38f8',
    engine:null,context:null,temperature:'0',seed:'314159',stream:'false'
  }
}

export function manifest(entries){
  const rows=coordinates(entries.map(e=>e.card))
  const shared=fields(entries[0].conditions,sharedFields)
  const snapshot=entries[0].card.snapshot
  const conditionsId=hash({snapshot,shared})
  const unknownConditions=sharedFields.filter(k=>shared[k]===null)
  if(entries.length>1&&unknownConditions.length)throw Error('Unknown shared conditions: report separately')
  const seen=new Set()
  const models=rows.map(row=>{
    const e=entries.find(item=>item.card.model===row.model)
    if(hash({snapshot,shared:fields(e.conditions,sharedFields)})!==conditionsId)
      throw Error('Incompatible comparison conditions')
    const identity=fields({model:row.model,weights:e.weights,quantization:e.quantization},modelFields)
    const unknown=modelFields.filter(k=>identity[k]===null)
    if(entries.length>1&&unknown.length)throw Error('Incomplete model identity: report separately')
    if(seen.has(identity.weights))throw Error('Duplicate weights')
    seen.add(identity.weights)
    return {identity,identityId:hash(identity),unknown,isolatedPasses:row.isolated,strictPasses:row.strict}
  })
  return {schema:'openfilebot-comparison-v1',snapshot,shared,conditionsId,unknownConditions,
    axes:{x:'isolated-11',y:'strict-7'},models}
}
