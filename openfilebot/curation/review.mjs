// Offline only. One scorecard verifies its saved grades; two check regressions.
import {readFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {manifest as dev,grade} from './music.mjs'
import {reserve} from './reserve.mjs'
import {reliability} from './reliability.mjs'
import {coverage,contrast} from './coverage.mjs'
import {outcomes} from './outcomes.mjs'

function provenance(card,model){
  const local=['sha256','engine','context','previousSnapshot','version'].some(k=>Object.hasOwn(card,k))||
    card.cases.some(r=>Object.hasOwn(r,'sourceSnapshot'))
  if(!local)return {runner:'standalone',engine:null,context:null}
  if(!/^[a-f0-9]{64}$/.test(card.sha256)||card.model!==model||!card.version||
    !Number.isSafeInteger(card.context)||card.context<=0||typeof card.engine!=='string'||!card.engine.trim())
    throw Error('Invalid local identity')
  if(card.previousSnapshot!==undefined){
    const path=String(card.previousSnapshot).split('/')
    if(path.length!==4||path[0]!=='results'||path[1]!=='local'||!/^[a-f0-9]{12}$/.test(path[2])||
      path[2]===card.version||path[3]!==model+'-'+card.sha256.slice(0,12))
      throw Error('Invalid continuation lineage')
  }
  if(card.cases.some(r=>r.sourceSnapshot!==undefined&&r.sourceSnapshot!==card.previousSnapshot))
    throw Error('Inconsistent case lineage')
  return {runner:'local',engine:card.engine,context:card.context}
}

export function review(baseline,candidate){
  reliability([...dev,...reserve],[])
  const manifest=baseline.split==='holdout'?reserve:dev
  if(candidate&&(candidate.split??'dev')!==(baseline.split??'dev'))throw Error('Mixed splits')
  const suite=baseline.cases[0]?.suite
  const cohorts=[]
  function verify(card){
    const {cases,partial=false,unscored=[]}=card
    if(!Array.isArray(unscored)||new Set(unscored).size!==unscored.length||
      unscored.some(t=>!manifest.some(c=>c.task===t)||cases.some(c=>c.task===t)))
      throw Error('Invalid unscored task list')
    if(!suite||!cases.length||(!partial&&cases.length!==manifest.length)||new Set(cases.map(r=>r.task)).size!==cases.length)
      throw Error('Expected one result per task; incomplete or duplicate scorecard')
    const model=cases[0].model
    const cohort=provenance(card,model)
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
    cohorts.push(verified)
    const {byCapability:capabilities,...scope}=coverage(manifest,verified)
    return {model,cohort,passed:cases.length-Object.keys(failed).length,failed,diagnostics,capabilities,scope,
      outcomes:outcomes(manifest,verified,unscored)}
  }
  const before=verify(baseline)
  if(!candidate)return {suite,total:manifest.length,baseline:before}
  const after=verify(candidate)
  if(!isDeepStrictEqual(before.cohort,after.cohort))throw Error('Incompatible runner, engine or context')
  const lost=(a,b)=>Object.keys(b.failed).filter(k=>Object.hasOwn(a.diagnostics,k)&&!Object.hasOwn(a.failed,k))
  return {suite,total:manifest.length,baseline:before,candidate:after,
    pairedCapabilities:contrast(manifest,...cohorts),regressions:lost(before,after),improvements:lost(after,before)}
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
