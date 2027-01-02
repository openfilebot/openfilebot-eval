import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {coordinates,reference,steps,tasks} from './comparison.mjs'
import {scatter} from './comparison-chart.mjs'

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
assert.equal(scatter([tie,low,high]),scatter([high,tie,low]))
assert.equal(scatter([low,high,tie]).match(/<circle /g).length,2)
assert.match(scatter([reference]),/translate\(507.12 220.10\)/)
const grid=[]
for(let x=0;x<=11;x++)for(let y=0;y<=7;y++){
  const card=uniform(('test-'+x+'-'+y).padEnd(96,'a'),false)
  for(const key of steps.slice(0,x))card.steps[key]=true
  for(const key of tasks.slice(0,y))card.tasks[key]=true
  grid.push(card)
}
const svg=scatter(grid)
const points=[...svg.matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\)/g)].map(m=>m.slice(1).map(Number))
assert.equal(points.length,96)
for(const [i,[x,y]] of points.entries()){
  assert.ok(x>=100&&x<=660&&y>=120&&y<=470)
  for(const [a,b] of points.slice(0,i))assert.ok(Math.hypot(x-a,y-b)>28)
}
const height=Number(svg.match(/viewBox="0 0 1040 (\d+)"/)[1])
const labels=[...svg.matchAll(/<text x="740" y="(\d+)"[^>]*>([^<]+)</g)]
assert.equal(labels.length,96*5)
labels.forEach(([,y,line],i)=>{
  assert.ok(line.length<=27&&Number(y)<height-10)
  if(i)assert.ok(y-labels[i-1][1]>=24)
})
console.log('PASS: HY evidence, axes, coverage guards, ties and all 96 chart positions')
