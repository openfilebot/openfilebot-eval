import assert from 'node:assert/strict'
import {payload,decode} from './device.mjs'
const body={model:'tencent/hy4.1-flash',max_tokens:384,stream:false,messages:[{role:'user',content:'fixture'}]}
assert.deepEqual(JSON.parse(payload({...body,gold:'excluded'})),body)
assert.throws(()=>payload({...body,model:'other'}))
assert.throws(()=>payload({...body,messages:[...body.messages,...body.messages]}))
assert.throws(()=>decode('discard429'),/HTTP 429/)
assert.throws(()=>decode('invalid200'),/Invalid response/)
const result=decode(JSON.stringify({choices:[{message:{content:'fixture',reasoning:'excluded'}}]})+'200')
assert.equal(result.choices[0].message.content,'fixture')
assert(!JSON.stringify(result).includes('excluded'))
console.log('PASS: device-only request pinning, response filtering and HTTP failures')
