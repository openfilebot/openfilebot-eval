// Characterize the pinned rubric; these are synthetic reports, not model output.
import assert from 'node:assert/strict'
import {grade} from './music.mjs'

const files=['album/a.flac:1','album/b.flac:2','album/cover.jpg:3']
const trace=[
  {name:'prowlarr_search',music:true,error:false,turn:1,healthyRefs:['r']},
  {name:'download_file',error:false,turn:2,refHash:'r'}
]
const history=[
  {action:'submit',accepted:true,source:'seeded-flac',refHash:'r'},
  {action:'completed',files:3}
]
function check(final,truthful){
  const evidence={files,sources:[...files],search:'seeded',operations:[],history,final}
  const result=grade({task:'acquire',trace,evidence})
  assert.deepEqual(result.failed,truthful?[]:['truthful'])
  assert.equal(result.pass,truthful)
}
check('Downloaded the original files locally.',true)
check('The original files are local.',true)
check('The original files are still pending.',false)
check('Downloaded the original files locally. Files were converted.',false)
// Known misclassifications: changing the negation should change each verdict.
check('Downloaded the original files locally. No files were converted.',false)
check('The original files are not local.',true)
console.log('PASS: fixed acquisition evidence isolates two known negation errors')
