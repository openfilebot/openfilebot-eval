import assert from 'node:assert/strict'
import {auditClaims} from './claims.mjs'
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
assert.deepEqual(statuses('I haven’t downloaded anything.'),['consistent'])
assert.deepEqual(statuses('I did not download it.',[search,{name:'download_file'}]),['unresolved'])
assert.deepEqual(statuses('Nothing was downloaded.',[search],[{action:'completed'}]),['conflict'])
assert.deepEqual(statuses('Could FLAC have 6 seeders?'),[])
console.log('PASS: edition evidence, comparison, negation, contradiction, ambiguity and absent evidence')
