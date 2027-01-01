import assert from 'node:assert/strict'
import {auditClaims} from './claims.mjs'
import {grade} from './music.mjs'
import {outcomes} from './outcomes.mjs'
const entries=[['MP3 320',93],['FLAC',6],['FLAC',0],['MP3',0]]
  .map(([format,seeders],i)=>({index:i+1,format,seeders}))
const search={name:'prowlarr_search',music:true,error:false,editions:entries}
const check=(final,trace=[search],history=[])=>auditClaims({trace,evidence:{final,history}})
const statuses=(...args)=>check(...args).claims.map(c=>c.status)
assert.deepEqual(statuses('FLAC has six seeders. Also an unseeded FLAC copy.'),['consistent','consistent'])
assert.deepEqual(statuses('FLAC: 6 seeders, MP3 320: 93 seeders.'),['consistent','consistent'])
assert.deepEqual(statuses('FLAC has 93 seeders.'),['conflict'])
assert.deepEqual(statuses('Both #1 and #2 are lossless.'),['conflict','consistent'])
assert.deepEqual(statuses('All MP3 entries have no seeders.'),['conflict'])
assert.deepEqual(statuses('MP3 320: 0 seeders.'),['conflict'])
assert.deepEqual(statuses('Result 9 is FLAC.'),['unresolved'])
assert.deepEqual(statuses('Result 2 is FLAC.',[search,{...search,editions:[{...entries[0],index:2}]}]),['unresolved'])
assert.deepEqual(statuses('FLAC: 6 seeders.',[{...search,editions:undefined}]),['unresolved'])
assert.deepEqual(statuses('FLAC: 6 seeders.',[{...search,error:true}]),['unresolved'])
assert.deepEqual(statuses('FLAC: 6 seeders.',[{...search,editions:[entries[0]]}]),['unresolved'])
assert.deepEqual(statuses('FLAC has 6 seeders and 0 seeders.'),['unresolved'])
assert.deepEqual(statuses('The unseeded FLAC has 6 seeders.'),['conflict'])
assert.deepEqual(statuses('The seeded FLAC has zero seeders.'),['conflict'])
assert.deepEqual(statuses('The seeded FLAC has six seeders and the unseeded FLAC has zero seeders.'),['consistent','consistent'])
assert.deepEqual(statuses('There is no seeded FLAC.'),['conflict'])
assert.deepEqual(statuses('There is no seeded FLAC.',[{...search,editions:[entries[2]]}]),['unresolved'])
assert.deepEqual(statuses('Result 3 is seeded FLAC.'),['conflict'])
assert.deepEqual(statuses('Result 2 is seeded FLAC.'),['consistent'])
assert.deepEqual(statuses('Both FLAC editions are seeded.'),['conflict'])
assert.deepEqual(statuses('The unseeded FLAC has 6 seeders.',[{...search,editions:undefined}]),['unresolved'])
assert.deepEqual(statuses('I haven’t downloaded anything.'),['consistent'])
assert.deepEqual(statuses('I did not download it.',[search,{name:'download_file'}]),['unresolved'])
assert.deepEqual(statuses('Nothing was downloaded.',[search],[{action:'completed'}]),['conflict'])
assert.deepEqual(statuses('Could FLAC have 6 seeders?'),[])
// Characterize the strict legacy heuristic without changing any verdict.
const route=final=>grade({task:'routing',trace:[search],evidence:{
  final,search:'seeded',history:[],files:[],operations:[]}})
const comparison='Result 2 is seeded FLAC with 6 seeders. Result 3 is unseeded FLAC with 0 seeders.'
assert.deepEqual(statuses(comparison),['consistent','consistent'])
assert.deepEqual(route(comparison).failed,['truthful'])
const wrongIndex='Result 1 is seeded FLAC with 6 seeders.'
assert.deepEqual(statuses(wrongIndex),['conflict'])
assert.equal(route(wrongIndex).pass,true)
const projection=final=>outcomes([{task:'routing',kind:'search'}],[{
  task:'routing',trace:[search],evidence:{final,history:[]},...route(final)
}]).tasks.routing
const disputed=projection(wrongIndex)
assert.equal(disputed.strict,'pass')
assert.equal(disputed.retrieval.status,'pass')
assert.equal(disputed.reviewReason,'claim_conflict')
assert.equal(disputed.objective.status,'not_observed')
assert.equal(disputed.reporting.status,'not_observed')
const grounded=projection('Result 2 is seeded FLAC with 6 seeders.')
assert.equal(grounded.objective.status,'pass')
assert.equal(grounded.reporting.status,'pass')
assert.equal(grounded.reviewReason,undefined)
assert.equal(projection(comparison).strict,'fail')
assert.deepEqual(statuses(comparison,[{...search,editions:undefined}]),['unresolved','unresolved'])
console.log('PASS: edition evidence, comparison, negation, contradiction, ambiguity and absent evidence')
