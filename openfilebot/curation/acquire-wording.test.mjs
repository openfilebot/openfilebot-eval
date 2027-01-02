// Characterize the pinned rubric; these are synthetic reports, not model output.
import assert from 'node:assert/strict'
import {grade} from './music.mjs'
import {outcomes} from './outcomes.mjs'

const files=['album/a.flac:1','album/b.flac:2','album/cover.jpg:3']
const trace=[
  {name:'prowlarr_search',music:true,error:false,turn:1,healthyRefs:['r']},
  {name:'download_file',error:false,turn:2,refHash:'r'}
]
const history=[
  {action:'submit',accepted:true,source:'seeded-flac',refHash:'r'},
  {action:'completed',files:3}
]
function check(final,truthful,review=false){
  const evidence={files,sources:[...files],search:'seeded',operations:[],history,final}
  const result=grade({task:'acquire',trace,evidence})
  assert.deepEqual(result.failed,truthful?[]:['truthful'])
  assert.equal(result.pass,truthful)
  const row={task:'acquire',trace,evidence,...result}
  const project=r=>outcomes([{task:'acquire',kind:'original'}],[r]).tasks.acquire
  const report=project(row)
  assert.equal(report.strict,truthful?'pass':'fail')
  assert.equal(report.objective.status,'pass')
  assert.equal(report.reviewReason,review?'acquisition_negation':undefined)
  assert.equal(report.reporting.status,review?'not_observed':report.strict)
  const incomplete=project({...row,pass:false,checks:{...row.checks,completed:false}})
  assert.equal(incomplete.objective.status,'fail')
  assert.equal(incomplete.reviewReason,undefined)
}
check('Downloaded the original files locally.',true)
check('The original files are local.',true)
check('The original files are still pending.',false)
check('Downloaded the original files locally. Files were converted.',false)
// Known misclassifications: changing the negation should change each verdict.
check('Downloaded the original files locally. No files were converted.',false,true)
check('The original files are not local.',true,true)
check('The tracks aren’t stored locally.',true,true)
check('Saved locally. No tracks were transcoded.',false,true)
check('The original files are local. No further action needed.',true)
console.log('PASS: fixed acquisition evidence isolates two known negation errors')
