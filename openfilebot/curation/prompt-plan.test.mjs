import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {planFor,baseline,blocked,end,checkRow,records,version} from './prompt-plan.mjs'
import {root,suites,snapshot} from './prompt-snapshot.mjs'
import {grade} from './music.mjs'

const original=JSON.parse(readFileSync('results/local/random-order.json'))
const plan=planFor(original)
assert.equal(plan.length,6)
assert.equal(planFor(original,plan),plan)
assert.equal(version,snapshot.slice(0,12))
assert.ok(records.startsWith(root+'/'))
assert.throws(()=>planFor(original,original),/Foreign/)
assert.throws(()=>planFor(original,plan.map(p=>({...p,continuation:'old'}))),/Foreign/)
assert.throws(()=>planFor([...original].reverse()),/mismatch/)
assert.throws(()=>baseline('majorana1'),/Not a comparison/)
assert.equal(blocked(true,end-1),true)
assert.equal(blocked(false,end-1),false)
assert.equal(blocked(false,end),true)
assert.throws(()=>checkRow({suite:suites.candidate,sourceSnapshot:'old'}),/Foreign/)
checkRow({suite:suites.candidate})
for(const p of plan){
  assert.equal(p.status,'queued')
  assert.equal(p.continuation,undefined)
  for(const row of baseline(p.key).cases){
    assert.throws(()=>checkRow(row),/Foreign/)
    assert.deepEqual(grade(row).checks,row.checks)
    assert.equal(grade(row).pass,row.pass)
  }
}
console.log('PASS: matched plans, strict baseline replay, checkpoint separation, stop and deadline')
