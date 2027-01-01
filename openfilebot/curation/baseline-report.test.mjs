import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {historical,cohort,report,summarize} from './baseline-report.mjs'

const data=historical(),complete=data.rows.filter(r=>r.score!==null)
assert.deepEqual(complete.map(r=>r.score).sort((a,b)=>a-b),[14.3,42.9,57.1])
assert.equal(data.rows.length-complete.length,5)
assert.ok(data.rows.filter(r=>r.score===null).every(r=>r.progress===null))
for(const {progress:p} of complete)assert.equal(p.passed+p.failed+p.unknown,46)
assert.equal(data.errors.length,4)
const md=report(data)
assert.equal(md.match(/●/g).length,3)
assert.equal(md.match(/Unscored/g).length,5)
const [a,b]=complete
for(const patch of [{version:'other'},{suite:'other'},{engine:'other'},{context:8192},
  {continued:true},{weights:a.weights}])assert.throws(()=>cohort([a,{...b,...patch}]))
const card=JSON.parse(readFileSync('results/local/'+a.version+'/'+a.model+'-'+a.weights.slice(0,12)+'/scorecard.json','utf8'))
card.cases[0].pass=!card.cases[0].pass
assert.throws(()=>summarize(card),/Saved verdict disagrees/)
console.log('PASS: historical cards, incomplete coverage, incompatible cohorts, duplicate weights and altered verdicts')
