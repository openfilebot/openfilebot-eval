import assert from 'node:assert/strict'
import {auditSplits} from './split-audit.mjs'

const plan=['dev','validation','holdout'].map((split,i)=>({
  split,task:'task'+i,family:'family '+i,assets:['asset'+i],sourceId:'source'+i,synthetic:true
}))
assert.deepEqual(auditSplits(plan),{dev:1,validation:1,holdout:1})
for(const [i,row] of plan.entries()){
  assert.throws(()=>auditSplits(plan.filter(r=>r!==row)),/Missing split/)
  const variant={...row,task:'variant'}
  if(i===2)assert.throws(()=>auditSplits([...plan,variant]),/Dependent/)
  else assert.equal(auditSplits([...plan,variant])[row.split],2)
  for(const other of plan.filter(r=>r!==row)){
    for(const patch of [{family:'  '+other.family.toUpperCase()+' '},
      {assets:[other.assets[0].toUpperCase()]},{sourceId:other.sourceId.toUpperCase()}]){
      assert.throws(()=>auditSplits(plan.map(r=>r===row?{...r,...patch}:r)),/leakage/)
    }
  }
}
assert.throws(()=>auditSplits([...plan,{...plan[0],split:'test'}]),/Unknown split/)
assert.throws(()=>auditSplits([...plan,plan[1]]),/Invalid case/)
for(const row of plan){
  const replace=patch=>plan.map(r=>r===row?{...r,...patch}:r)
  for(const patch of [{sourceId:undefined},{sourceId:'  '},{sourceId:42},
    {synthetic:undefined},{synthetic:'false'},{synthetic:null}])
    assert.throws(()=>auditSplits(replace(patch)),/Missing provenance/)
  for(const task of [' ',null,42,'  '+plan.find(r=>r!==row).task.toUpperCase()+' '])
    assert.throws(()=>auditSplits(replace({task})),/Invalid case/)
  assert.equal(auditSplits(replace({synthetic:false}))[row.split],1)
}
assert.throws(()=>auditSplits([...plan.slice(0,2),{...plan[2],task:'ＴＡＳＫ０'}]),/Invalid case/)
console.log('PASS: three-way metadata isolation controls, not holdout evidence')
