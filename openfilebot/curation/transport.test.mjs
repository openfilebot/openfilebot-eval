import assert from 'node:assert/strict'
import {payload,decode} from './transport.mjs'
import {reserve} from './runtime.mjs'
const ledger={used:36,outputUsed:2304}
const settle=reserve(ledger,()=>{})
settle({completion_tokens:20000})
assert.deepEqual(ledger,{used:37,outputUsed:22304,missingUsage:0})
assert.throws(()=>settle({completion_tokens:1}))
reserve(ledger,()=>{})(undefined)
assert.equal(ledger.missingUsage,1)
assert.throws(()=>decode('{"error":{"code":"unsupported_tools"}}400'),{code:'UNSUPPORTED_TOOLS'})
assert.throws(()=>decode('{"error":{"code":"unsupported_tools"}}429'),/HTTP 429/)
const body={model:'tencent/hy4.1-flash',stream:false,messages:[{role:'user',content:'fixture'}]}
assert.deepEqual(JSON.parse(payload({...body,gold:'excluded',max_tokens:384,max_completion_tokens:12,reasoning:{enabled:false}})),{...body})
assert.throws(()=>payload({...body,model:'other'}))
assert.equal(JSON.parse(payload({...body,model:'unimerge'},'unimerge')).model,'unimerge')
assert.throws(()=>payload(body,'unimerge'))
assert.throws(()=>payload({...body,messages:[...body.messages,...body.messages]}))
const reminder={role:'user',hostEvent:'catalog',content:'<available_skills></available_skills>'}
assert.throws(()=>payload({...body,messages:[...body.messages,reminder,reminder]}))
assert.throws(()=>payload({...body,messages:[...body.messages,{...reminder,content:'another request'}]}))
assert.throws(()=>payload({...body,messages:[reminder]}))
assert.throws(()=>decode('discard429'),/HTTP 429/)
assert.throws(()=>decode('invalid200'),/Invalid response/)
const result=decode(JSON.stringify({choices:[{message:{content:'fixture',reasoning:'excluded'}}]})+'200')
assert.equal(result.choices[0].message.content,'fixture')
assert(!JSON.stringify(result).includes('excluded'))
console.log('PASS: request pinning, accounting, response filtering and HTTP failures')
