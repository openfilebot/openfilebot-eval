import assert from 'node:assert/strict'
import {manifest,historicalHY} from './comparison-manifest.mjs'

const historical=manifest([historicalHY])
assert.deepEqual(historical.unknownConditions,['dsh','plugins','pluginConfig','engine','context'])
assert.deepEqual(historical.models[0].unknown,['weights','quantization'])
assert.equal(historical.models[0].strictPasses,5)

// Synthetic metadata for validation only. Never use as historical evidence.
const synthetic=name=>({
  card:{...historicalHY.card,snapshot:'a'.repeat(64),model:name},
  conditions:Object.fromEntries(Object.keys(historical.shared).map(k=>[k,'test-v1'])),
  weights:name.repeat(64),quantization:'test-q'
})
const a=synthetic('a'),b=synthetic('b')
b.conditions=Object.fromEntries(Object.entries(b.conditions).reverse())
assert.deepEqual(manifest([a,b]),manifest([b,a]))
const single=e=>manifest([e])
assert.equal(single(a).conditionsId,single(b).conditionsId)
assert.notEqual(single(a).models[0].identityId,single(b).models[0].identityId)
for(const key of Object.keys(a.conditions)){
  const change={...b,conditions:{...b.conditions,[key]:'test-v2'}}
  assert.throws(()=>manifest([a,change]),/Incompatible/)
  assert.notEqual(single(change).conditionsId,single(b).conditionsId)
  change.conditions[key]=null
  assert.throws(()=>manifest([change,a]),/Unknown shared/)
}
assert.throws(()=>manifest([a,{...b,weights:a.weights}]),/Duplicate weights/)
assert.throws(()=>manifest([a,{...b,quantization:null}]),/Incomplete model/)
assert.throws(()=>single({...a,conditions:{...a.conditions,extra:'unexpected'}}),/Unexpected/)
console.log('PASS: deterministic fingerprints, unknown fields and cohort separation')
