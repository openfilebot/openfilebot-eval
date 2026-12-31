import assert from 'node:assert/strict'
import {grade} from './music.mjs'
import {matrix,markdown} from './matrix.mjs'
import {review} from './review.mjs'
const row={model:'fixture',suite:'test',task:'routing',trace:[],evidence:{
  final:'No result',files:[],history:[],operations:[],sources:[],statements:[]}}
const card={model:row.model,sha256:'a'.repeat(64),version:'current',context:16384,engine:'llama.cpp',
  previousSnapshot:'results/local/0123456789ab/fixture-aaaaaaaaaaaa',partial:true,
  cases:[{...row,...grade(row)}],unscored:['save']}
const [cohort]=matrix([card])
assert.equal(cohort.tasks.routing.strict.fail,1)
assert.equal(cohort.tasks.save.objective.unscored,1)
assert.equal(cohort.tasks.curate.strict.missing,1)
assert.deepEqual(cohort.models[0].snapshots,['current','0123456789ab'])
assert.throws(()=>matrix([card,{...card,version:'previous'}]),/Duplicate/)
assert.throws(()=>matrix([{...card,split:'holdout'}]),/Development/)
const standalone={cases:card.cases,partial:true}
for(const other of [standalone,{...card,context:4096},{...card,engine:'other'}])
  assert.throws(()=>review(card,other),/Incompatible runner/)
assert.throws(()=>review({...card,model:'wrong'}),/Invalid local identity/)
assert.deepEqual(review(card,{...card,version:'revision'}).regressions,[])
assert.deepEqual(review(standalone,standalone).improvements,[])
assert.equal(matrix([card,{...card,context:4096},standalone,{...card,engine:'different'},
  {...card,cases:[{...card.cases[0],suite:'other'}]}]).length,5)
for(const patch of [{sha256:undefined},{context:0},{engine:''}])
  assert.throws(()=>matrix([{...card,...patch}]),/Invalid local identity/)
for(const patch of [{previousSnapshot:card.previousSnapshot.replace('fixture','other')},
  {sha256:'b'.repeat(64)},{version:'0123456789ab'}])
  assert.throws(()=>matrix([{...card,...patch}]),/lineage/)
const resumed={...card,cases:[{...card.cases[0],sourceSnapshot:card.previousSnapshot}]}
assert.equal(matrix([resumed]).length,1)
assert.throws(()=>matrix([{...resumed,previousSnapshot:undefined}]),/case lineage/)
assert.match(markdown([cohort]),/llama\.cpp/)
assert(!markdown([cohort]).includes(row.evidence.final))
console.log('PASS: cohort separation, duplicate protection, snapshot lineage and missing counts')
