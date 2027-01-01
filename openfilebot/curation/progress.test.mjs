import assert from 'node:assert/strict'
import {progress,rubric} from './progress.mjs'

function fixture(status){
  const diagnostics={},tasks={}
  for(const [task,keys] of Object.entries(rubric)){
    tasks[task]={strict:status,decodedSelection:{status}}
    diagnostics[task]={items:Object.fromEntries(keys.map(k=>[k,{status}]))}
  }
  return {diagnostics,outcomes:{tasks}}
}
assert.equal(progress(fixture('fail')).score,0)
const card=fixture('pass')
assert.equal(progress(card).score,100)
assert.equal(progress(card).passed,46)
card.diagnostics.workflow.items.queryFormulation.status='fail'
card.outcomes.tasks.workflow.strict='fail'
const blocked=progress(card)
assert.equal(blocked.tasks.workflow.earned,1)
assert.equal(blocked.unknown,10)
assert.equal(blocked.failed,2)
assert.equal(blocked.score,86.8)
card.diagnostics.curate.items.audioContent.status='not_observed'
assert.equal(progress(card).tasks.curate.states.decodedSelection,'not_observed')
card.diagnostics.curate.items.audioContent.status='fail'
assert.equal(progress(card).tasks.curate.earned,7)
card.outcomes.tasks.browse.strict='unscored'
assert.equal(progress(card),null)
const malformed=fixture('pass')
delete malformed.diagnostics.acquire.items.referenceGrounding
assert.throws(()=>progress(malformed),/Missing progress evidence/)
console.log('PASS: equal task weight, endpoints, dependency gates, missing evidence and incomplete cards')
