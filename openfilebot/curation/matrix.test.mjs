import assert from 'node:assert/strict'
import {grade} from './music.mjs'
import {matrix,markdown} from './matrix.mjs'
const row={model:'fixture',suite:'test',task:'routing',trace:[],evidence:{
  final:'No result',files:[],history:[],operations:[],sources:[],statements:[]}}
const card={model:row.model,sha256:'a'.repeat(64),version:'current',context:16384,
  previousSnapshot:'results/local/previous/fixture-aaaaaaaaaaaa',partial:true,
  cases:[{...row,...grade(row)}],unscored:['save']}
const [cohort]=matrix([card])
assert.equal(cohort.tasks.routing.strict.fail,1)
assert.equal(cohort.tasks.save.objective.unscored,1)
assert.equal(cohort.tasks.curate.strict.missing,1)
assert.deepEqual(cohort.models[0].snapshots,['current','previous'])
assert.throws(()=>matrix([card,{...card,version:'previous'}]),/Duplicate/)
assert.throws(()=>matrix([{...card,split:'holdout'}]),/Development/)
assert.equal(matrix([card,{...card,context:4096},{...card,sha256:undefined},
  {...card,cases:[{...card.cases[0],suite:'other'}]}]).length,4)
assert(!markdown([cohort]).includes(row.evidence.final))
console.log('PASS: cohort separation, duplicate protection, snapshot lineage and missing counts')
