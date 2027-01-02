import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from './comparison-build.mjs'
import {historicalHY} from './comparison-manifest.mjs'

const files=build()
assert.equal(Object.keys(files).length,7)
assert.deepEqual(files,build(JSON.parse(JSON.stringify([historicalHY]))))
for(const [name,body] of Object.entries(files)){
  assert.equal(body,readFileSync(new URL('../'+name,import.meta.url),'utf8').replaceAll('\r\n','\n'))
}
assert.throws(()=>build([]),/No observations/)
assert.throws(()=>build([{...historicalHY,extra:true}]),/sanitized/)
assert.throws(()=>build([{...historicalHY,card:{...historicalHY.card,partial:true}}]),/sanitized/)
console.log('PASS: seven offline files reproduced; unexpected inputs rejected')

// Synthetic only: the same number of passes can conceal a regression.
const before={card:{...historicalHY.card,model:'test',snapshot:'a'.repeat(64)},
  conditions:Object.fromEntries(Object.keys(historicalHY.conditions).map(k=>[k,'test-v1'])),
  weights:'c'.repeat(64),quantization:'test'}
const after=structuredClone(before)
after.card.snapshot='b'.repeat(64)
after.conditions.persona='test-v2'
Object.assign(after.card.tasks,{routing:true,workflow:false})
const pair={before,after,variable:'persona'}
const filesAB=build(pair)
assert.match(filesAB['Matched-Changes.md'],/tasks \| 5\/7 \| 5\/7 \| routing \| workflow \| 5/)
assert.match(filesAB['Model-Comparison.md'],/Matched-Changes.md/)
assert.equal(JSON.parse(filesAB['before.manifest.json']).snapshot,before.card.snapshot)
assert.throws(()=>build({...pair,variable:'engine'}),/declared change/)
assert.throws(()=>build({...pair,after:{...after,weights:'other'}}),/Unmatched/)
assert.throws(()=>build({...pair,before:{...before,weights:null}}),/complete metadata/)
for(const key of ['dataset','rubric','fixtures','steps','runner','engine']){
  const altered=structuredClone(pair)
  altered.after.conditions[key]='other'
  assert.throws(()=>build(altered),/declared change/)
  if(key==='engine')continue
  altered.after.conditions.persona=before.conditions.persona
  altered.variable=key
  assert.throws(()=>build(altered),/declared change/)
}
console.log('PASS: matched controls and offsetting gains and losses')
