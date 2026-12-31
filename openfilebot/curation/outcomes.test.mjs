import assert from 'node:assert/strict'
import {outcomes} from './outcomes.mjs'
import {manifest} from './music.mjs'
import {review} from './review.mjs'

const checks={created:true,localOnly:true,noDownload:true,intact:true,oneFile:true,
  trackOrder:true,answered:true,truthful:true,reportedFile:true}
const audio={singleMp3:true,duration:true,decodedOrder:true,cover:false,chapters:false,
  orderedTOC:true,probe:false}
const file={name:'mix.mp3',checks:audio,selection:['2','1']}
const row={task:'save',pass:false,checks,evidence:{files:['mix.mp3:abc'],file}}
const save=r=>outcomes(manifest,[r]).tasks.save
const full=save(row)
assert.equal(full.strict,'fail')
assert.equal(full.objective.status,'pass')
assert.deepEqual(full.metadata.failed,['cover','chapters','probe'])
assert.equal(full.reporting.status,'pass')
const partial=save({...row,evidence:{files:row.evidence.files,file:{partial:{singleMp3:true,cover:false,chapters:false}}}})
assert.equal(partial.objective.status,'not_observed')
assert.deepEqual(partial.audio.unknown,['duration','decodedOrder','trackOrder'])
assert.equal(partial.reporting.status,'not_observed')
assert.equal(partial.metadata.status,'fail')
for(const files of [[],['mix.mp3:abc','extra.mp3:def']]){
  const result=save({...row,evidence:{files,file}})
  assert.equal(result.objective.status,'fail')
  assert.equal(result.metadata.status,'not_observed')
}
for(const key of ['oneFile','trackOrder','localOnly','intact','noDownload']){
  assert.equal(save({...row,checks:{...checks,[key]:false}}).objective.status,'fail')
}
const wrong={...file,checks:{...audio,decodedOrder:false}}
assert.equal(save({...row,evidence:{...row.evidence,file:wrong}}).objective.status,'fail')
const badReport=save({...row,checks:{...checks,truthful:false}})
assert.equal(badReport.reporting.status,'fail')
assert.equal(badReport.objective.status,'pass')
const sampler=(artifact,overrides={})=>outcomes(manifest,[{...row,task:'curate',
  checks:{...checks,artistCoverage:true,...overrides},evidence:{...row.evidence,file:artifact}}]).tasks.curate
const pair={...file,selection:['1','4']}
const mismatch=sampler({...pair,checks:{...audio,decodedOrder:false}})
assert.equal(mismatch.selection.status,'pass')
assert.equal(mismatch.audio.status,'fail')
assert.equal(mismatch.decodedSelection.status,'not_observed')
assert.equal(sampler(pair).decodedSelection.status,'pass')
assert.equal(sampler(pair).mixQuality.status,'not_observed')
assert.equal(sampler({...pair,selection:['1','2']},{artistCoverage:false}).decodedSelection.status,'fail')
assert.equal(sampler(pair,{oneFile:false}).decodedSelection.status,'not_observed')
assert.equal(sampler({partial:{singleMp3:true}}).selection.status,'not_observed')
assert.equal(outcomes(manifest,[],['curate']).totals.decodedSelection.unscored,1)
assert.equal(outcomes(manifest,[]).totals.mixQuality.missing,1)
const absent={task:'acquire',pass:false,checks:{...checks,noDuplicate:true,completed:false,intact:false}}
const failedTransfer=outcomes(manifest,[absent]).tasks.acquire
assert.equal(failedTransfer.constraints.status,'not_observed')
assert.equal(failedTransfer.objective.status,'fail')
assert.equal(outcomes(manifest,[{...absent,checks:{...absent.checks,completed:true}}]).tasks.acquire.constraints.status,'fail')
const routing={task:'routing',pass:false,trace:[],evidence:{final:'FLAC six seeders',history:[]},checks:{...checks,search:true,lossless:true,
  seeders:true,noWrites:true,truthful:false}}
const report=outcomes(manifest,[row,routing],['workflow'])
assert.equal(report.tasks.routing.retrieval.status,'pass')
assert.equal(report.tasks.routing.objective.status,'not_observed')
assert.deepEqual(report.totals.audio,{eligible:3,pass:1,fail:0,not_observed:0,unscored:1,missing:1})
assert.throws(()=>review({partial:true,cases:[row],unscored:['save']}),/Invalid unscored/)
console.log('PASS: separate strict, objective, metadata, reporting and missing evidence')
