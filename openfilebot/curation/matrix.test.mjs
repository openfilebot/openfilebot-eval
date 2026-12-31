import assert from 'node:assert/strict'
import {grade} from './music.mjs'
import {matrix,markdown,contrasts} from './matrix.mjs'
import {review,reviewExit} from './review.mjs'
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
const browse={...row,task:'browse',trace:[{name:'gazelle_music',error:false,turn:1}],
  evidence:{...row.evidence,browse:true,final:'Cylinders'}}
const good={...browse,...grade(browse)}
assert.equal(good.pass,true)
const separate={partial:true,cases:[good],unscored:['routing']}
const none=review(standalone,separate)
assert.equal(reviewExit(none),3)
assert.equal(none.pairedStrict.delta,null)
assert.deepEqual(none.pairedStrict.onlyBefore,['routing'])
assert.deepEqual(none.pairedStrict.onlyAfter,['browse'])
assert.equal(none.pairedStrict.neither.length,5)
const bad={...row,task:'browse'}
const mixed={partial:true,cases:[...standalone.cases,{...bad,...grade(bad)}]}
// Identical marginal pass counts can conceal opposite difficulty patterns.
const pair=(a,b)=>({tasks:{browse:{strict:a},routing:{strict:b}}})
const matched=contrasts([pair('pass','pass'),pair('fail','fail')])[0]
const crossed=contrasts([pair('pass','fail'),pair('fail','pass')])[0]
assert.deepEqual([matched.both,matched.neither,matched.firstOnly,matched.secondOnly],[1,1,0,0])
assert.deepEqual([crossed.both,crossed.neither,crossed.firstOnly,crossed.secondOnly],[0,0,1,1])
assert.equal(cohort.contrasts[0].unpaired,1)
assert.equal(matrix([{partial:true,cases:[good,...standalone.cases]}])[0].contrasts[0].firstOnly,1)
assert.match(markdown([cohort]),/Unpaired/)
const loss=review(separate,mixed)
assert.equal(reviewExit(loss),1)
assert.equal(loss.pairedStrict.coverage,1/7)
assert.equal(loss.pairedStrict.delta,-1)
assert.deepEqual(loss.regressions,['browse'])
assert.equal(review(mixed,separate).pairedStrict.delta,1)
assert.equal(review(standalone,standalone).pairedStrict.delta,0)
assert.equal(reviewExit(review(standalone)),0)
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
