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
