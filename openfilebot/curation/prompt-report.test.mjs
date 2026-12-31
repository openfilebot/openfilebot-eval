import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {baseline,records,version,interruptedCard} from './prompt-plan.mjs'
import {transition,verifyPair} from './prompt-report.mjs'
import {review} from './review.mjs'
for(const [a,b,t] of [['pass','fail','loss'],['fail','pass','gain'],['pass','pass','bothPass'],
  ['fail','fail','bothFail'],['pass','unscored','unpaired'],['missing','fail','unpaired']])
  assert.equal(transition(a,b),t)
const a=baseline('minicpm5'),dir=records+'/'+version+'/minicpm5-'+a.sha256.slice(0,12)
const prefix=interruptedCard(dir),b=JSON.parse(readFileSync(dir+'/remaining/scorecard.json'))
assert.throws(()=>review(a,b),/incompatible suites/)
const rows=verifyPair(a,b,prefix)
assert.equal(rows.length,7)
assert.equal(rows.find(r=>r.task==='save').result,'unpaired')
const save=rows.find(r=>r.task==='save')
assert.deepEqual(save.strictFailures,{from:null,to:null})
assert.deepEqual(rows.find(r=>r.task==='acquire').strictFailures,{from:[],to:[]})
const bug=baseline('bugiovision')
const bugCard=JSON.parse(readFileSync(records+'/'+version+'/bugiovision-'+bug.sha256.slice(0,12)+'/scorecard.json'))
const route=verifyPair(bug,bugCard).find(r=>r.task==='routing')
assert.equal(route.result,'bothFail')
assert.deepEqual(route.strictFailures,{from:['truthful'],to:['search']})
assert.equal(save.evidence.cover.from,'unscored')
assert.equal(save.evidence.cover.result,'unpaired')
assert.equal(rows.find(r=>r.task==='browse').evidence.cover,undefined)
const sampler=rows.find(r=>r.task==='curate')
assert.equal(sampler.result,'bothFail')
assert.deepEqual(sampler.evidence.cover,{from:'fail',to:'pass',result:'gain'})
assert.equal(sampler.evidence.chapters.result,'bothFail')
assert.deepEqual(sampler.evidence.decodedOrder,{from:'not_observed',to:'not_observed',result:'unpaired'})
for(const patch of [{sha256:'a'.repeat(64)},{context:4096},{snapshot:'wrong'},{bridge:'wrong'},
  {resumedBridge:'wrong'},{cases:b.cases.slice(1)}])
  assert.throws(()=>verifyPair(a,{...b,...patch},prefix))
const tampered=structuredClone(b)
const black=baseline('blackboxtoolcall')
const prior=interruptedCard(records+'/'+version+'/blackboxtoolcall-73520c7037d5')
const retry={...prior,bridge:'7ab73e898df7',resumedBridge:prior.bridge,retryFrom:'browse'}
assert.equal(verifyPair(black,retry,prior).find(r=>r.task==='browse').result,'unpaired')
assert.throws(()=>verifyPair(black,{...retry,cases:retry.cases.slice(1)},prior),/BlackBox recovery/)
assert.throws(()=>verifyPair(black,{...retry,retryFrom:'save'},prior),/BlackBox recovery/)
tampered.cases[2].pass=!tampered.cases[2].pass
assert.throws(()=>verifyPair(a,tampered,prefix),/verdict/)
console.log('PASS: strict transitions, pinned identity, recovered prefix, missing coverage and grade integrity')
