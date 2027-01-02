import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {coordinates,reference,steps,tasks} from './comparison.mjs'

const findings=readFileSync(new URL('../PROMPT_FINDINGS.md',import.meta.url),'utf8')
  .split('## HY4.1 candidate: what a workflow pass establishes')[1].split('Sources:')[0]
assert.ok(findings.includes(reference.snapshot)&&findings.includes(reference.model))
assert.ok(findings.includes('Completed: 8/11 steps and 5/7 workflows, no interruptions'))
const failures=[...findings.matchAll(/^\| ([a-z-]+) \|/gm)].map(m=>m[1])
assert.deepEqual([...steps,...tasks].filter(id=>!(reference.steps[id]??reference.tasks[id])).sort(),failures.sort())
assert.deepEqual(coordinates([reference]),[
  {model:reference.model,isolated:8,strict:5,x:72.7,y:71.4}
])

// Synthetic controls only; never included in published data.
const uniform=(model,value)=>({model,snapshot:'a'.repeat(64),
  steps:Object.fromEntries(steps.map(id=>[id,value])),
  tasks:Object.fromEntries(tasks.map(id=>[id,value]))})
const low=uniform('low',false),high=uniform('high',true),tie=uniform('also-high',true)
assert.deepEqual(coordinates([low,high,tie]).map(r=>[r.model,r.x,r.y]),
  [['also-high',100,100],['high',100,100],['low',0,0]])
assert.throws(()=>coordinates([low,low]),/Duplicate/)
assert.throws(()=>coordinates([low,reference]),/snapshots/)
for(const value of [null,undefined,0,'pass','blocked']){
  assert.throws(()=>coordinates([{...low,steps:{...low.steps,status:value}}]),/complete/)
}
const {save,...missing}=low.tasks
for(const tasks of [missing,{...missing,extra:true},{...low.tasks,extra:true}]){
  assert.throws(()=>coordinates([{...low,tasks}]),/complete/)
}
console.log('PASS: HY evidence, fixed axes, bounds, ties, missing data and cohort guards')
