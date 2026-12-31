// Offline only. One scorecard verifies its saved grades; two check regressions.
import {readFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {manifest,grade} from './music.mjs'
import {summarize} from './capabilities.mjs'

export function review(baseline,candidate){
  const suite=baseline.cases[0]?.suite
  function verify({cases}){
    if(!suite||cases.length!==manifest.length||new Set(cases.map(r=>r.task)).size!==manifest.length)
      throw Error('Expected one result per task; incomplete or duplicate scorecard')
    const model=cases[0].model
    const failed={},diagnostics={},verified=[]
    for(const row of cases){
      if(!model||row.suite!==suite||row.model!==model)throw Error('Mixed models or incompatible suites')
      const score=grade(row)
      if(!isDeepStrictEqual(score.checks,row.checks)||!isDeepStrictEqual(score.failed,row.failed)||score.pass!==row.pass)
        throw Error('Saved verdict disagrees with evidence: '+row.task)
      diagnostics[row.task]=score.diagnostic
      verified.push({...row,diagnostic:score.diagnostic})
      if(!score.pass)failed[row.task]=score.failed
    }
    return {model,passed:cases.length-Object.keys(failed).length,failed,diagnostics,capabilities:summarize(verified)}
  }
  const before=verify(baseline)
  if(!candidate)return {suite,total:manifest.length,baseline:before}
  const after=verify(candidate)
  const lost=(a,b)=>Object.keys(b.failed).filter(k=>!Object.hasOwn(a.failed,k))
  return {suite,total:manifest.length,baseline:before,candidate:after,
    regressions:lost(before,after),improvements:lost(after,before)}
}

if(import.meta.main){
  try{
    const args=process.argv.slice(2)
    if(![1,2].includes(args.length))throw Error('Usage: node curation/review.mjs baseline.json [candidate.json]')
    const report=review(...args.map(p=>JSON.parse(readFileSync(p,'utf8'))))
    console.log(JSON.stringify(report,null,2))
    if(report.regressions?.length)process.exitCode=1
  }catch(e){console.error(e.message);process.exitCode=2}
}
