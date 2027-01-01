import assert from 'node:assert/strict'
import {turnSummary} from './turn-summary.mjs'
const tracker=turnSummary()
const call=(name,args)=>({function:{name,arguments:args}})
const observe=(...tools)=>tracker.observe({choices:[{message:{tool_calls:tools}}]})
const a=call('bash','{"command":"synthetic-one"}'),b=call('bash','{"command":"synthetic-two"}')
observe(a,b)
observe(a,b)
observe(b,a)
observe(call('unknown','{'),call('bash','[]'))
observe(a,b)
assert.deepEqual(tracker.snapshot(),{responses:5,calls:10,skill:0,shell:9,other:1,
  malformed:2,repeatedCalls:6,longestIdenticalBatch:2})
const fresh=turnSummary()
for(let i=0;i<32;i++)fresh.observe({choices:[{message:{tool_calls:[call('bash',JSON.stringify({i}))]}}]})
assert.equal(fresh.snapshot().longestIdenticalBatch,1)
assert.equal(fresh.snapshot().repeatedCalls,0)
console.log('PASS: distinct calls, repeated batches, malformed arguments and case isolation')
