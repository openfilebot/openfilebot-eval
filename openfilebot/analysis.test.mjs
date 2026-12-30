import assert from 'node:assert/strict'
import {cases} from './cases.mjs'
import {compare} from './compare.mjs'
import {interval} from './report.mjs'

const a={suite:'fixture',repeat:3,timeoutMs:180000,dsh:'0.4.0-alpha.1',context:4096,rows:{}}
for(const c of cases)for(let attempt=1;attempt<=3;attempt++)
  a.rows[c.id+'#'+attempt]={id:c.id,split:c.split,gold:c.name,pred:c.name,exact:true,attempt}
const b=structuredClone(a)
b.rows['dev-03#2'].exact=false
assert.deepEqual(compare(a,b)[0].regressions,['dev-03#2'])
assert.deepEqual(compare(b,a)[0].fixes,['dev-03#2'])
assert.deepEqual(interval(a.rows,'holdout'),[1,1])
for(const r of Object.values(b.rows))r.pred='INVALID'
assert.deepEqual(interval(b.rows,'dev'),[0,0])
for(const field of ['suite','repeat','context','timeoutMs','dsh'])
  assert.throws(()=>compare(a,{...b,[field]:'other'}),/Incompatible/)
assert.throws(()=>compare(a,{...b,rows:{}}),/No complete/)
b.rows['dev-03#2'].gold='wrong'
assert.throws(()=>compare(a,b),/Case mismatch/)
console.log('PASS: paired regression, incompatible protocols, incomplete runs and clustered bootstrap controls')
