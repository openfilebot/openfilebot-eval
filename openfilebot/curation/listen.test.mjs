import assert from 'node:assert/strict'
import {tally} from './listen.mjs'

// Synthetic votes only. No recordings, model calls or reserve evaluation.
const key={id:'session',mapping:{A:'left',B:'right'}}
const votes=['one','two','three'].map((reviewer,i)=>({
  id:key.id,reviewer,brief:'tie',flow:['A','B','tie'][i],preference:i?'B':'A'
}))
assert.deepEqual(tally(key,votes.slice(0,2)),{listeners:2,status:'insufficient listeners'})
const {ratings}=tally(key,votes)
assert.equal(ratings.brief.majority,'tie')
assert.equal(ratings.flow.majority,'no majority')
assert.deepEqual(ratings.preference,{votes:{A:1,B:2,tie:0},majority:'B'})
for(const reviewer of [null,{},['four'],4,' ',' ONE ','Ｏｎｅ'])
  assert.throws(()=>tally(key,[...votes,{...votes[0],reviewer}]),/Invalid/)
for(const id of [undefined,null,' ',42])
  assert.throws(()=>tally({id},votes.map(b=>({...b,id}))),/Invalid listening session/)
for(const patch of [{id:'another'},{brief:'C'},{flow:null},{preference:''}])
  assert.throws(()=>tally(key,[...votes.slice(1),{...votes[0],...patch}]),/Invalid/)
console.log('PASS: session binding, reviewer codes, ties and disagreement (synthetic ballots)')
