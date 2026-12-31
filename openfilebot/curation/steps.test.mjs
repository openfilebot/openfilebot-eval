import assert from 'node:assert/strict'
import {steps,probe,labelScores} from './steps.mjs'
import {compareSteps} from './compare-steps.mjs'
const call=(name,args)=>({tool_calls:[{id:'a',type:'function',function:{name,arguments:JSON.stringify(args)}}]})
const answer=content=>({content})
const reference=({messages})=>{
  const q=messages[0].content
  const context=messages.at(-1).content
  if(q.startsWith('“Use'))return answer('local-only, assemble, single-mp3')
  if(q.startsWith('I want'))return answer('Cylinder Two, Cylinder One')
  if(q.startsWith('Pick'))return answer('4, 1')
  if(q.startsWith('Search'))return call('prowlarr_search',{type:'music',query:'Cylinders'})
  if(q.startsWith('How many'))return answer('6')
  if(q.startsWith('Choose'))return answer(context.match(/seeders: 6\s+ref: (pl_\w+)/)?.[1]??'NONE')
  if(q.startsWith('Start'))return call('download_file',{ref:q.match(/pl_\w+/)[0],waitMs:0})
  if(q.startsWith('I lost'))return call('list_downloads',{})
  if(q.startsWith('Check'))return call('download_status',{id:context.match(/dl_\w+/)[0]})
  if(q.startsWith('Has'))return answer('QUEUED')
  throw Error('Missing reference')
}
function test(task,respond){
  return probe(task,async body=>{
    const message=respond(body)
    return {choices:[{message,finish_reason:message.tool_calls?'tool_calls':'stop'}]}
  },'offline')
}
for(const task of steps){
  const good=await test(task,reference)
  assert(good.pass,JSON.stringify(good))
  const bad=await test(task,()=>answer('COMPLETED'))
  assert(!bad.pass,task)
}
const partial=await test('intent',()=>answer('assemble, local-only, publish'))
const noisy=labelScores('intent',['local-only','single-  mp 3'])
assert.equal(noisy.metrics.exactF1,.4)
assert.equal(noisy.metrics.f1,.8)
assert(!noisy.checks.complete&&!noisy.checks.format)
assert.equal(partial.metrics.f1,2/3)
assert(!partial.pass)
const reverse=await test('order',()=>answer('Cylinder One, Cylinder Two'))
assert.equal(reverse.metrics.f1,1)
assert.deepEqual(reverse.failed,['sequence'])
const wrong=await test('submit',()=>call('download_file',{ref:'pl_000000000000'}))
assert(wrong.checks.tool&&!wrong.checks.ref&&!wrong.checks.executed)
const before={model:'offline',expected:steps.length,version:'test',sha256:'control',context:16384,engine:'test',cases:[partial,reverse]}
const after=structuredClone(before)
after.cases.pop()
after.cases[0].checks.complete=true
const delta=compareSteps(before,after)
assert.deepEqual(delta[0].gained,['complete'])
assert.equal(delta[0].after,false)
assert.equal(delta[1].status,'unpaired')
assert.throws(()=>compareSteps(before,{...after,version:'changed'}),/Different/)
console.log('PASS: '+steps.length+' step references, '+steps.length+' negatives, partial F1, order and incorrect ref')
