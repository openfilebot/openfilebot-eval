import {diagnose,summarize} from './capabilities.mjs'
import {reliability} from './reliability.mjs'

// Derive applicability from the rubric, not from whatever a model managed to reach.
const applicable=spec=>diagnose(spec,[],{history:[],final:'',files:[],operations:[]},{localOnly:true}).items
export function coverage(plan,rows){
  const stats=reliability(plan,rows)
  const totals=summarize(rows),expected={}
  for(const spec of plan){
    for(const name in applicable(spec))(expected[name]??=[]).push(spec.task)
  }
  const byCapability={}
  for(const [key,tasks] of Object.entries(expected)){
    const counts=totals[key]??{pass:0,fail:0,not_observed:0,observed:0,firstFailures:[]}
    const {observed,pass,fail,not_observed}=counts
    const eligible=tasks.length,missing=eligible-observed-not_observed
    byCapability[key]={...counts,eligible,missing,coverage:observed/eligible,
      conditionalPass:observed?pass/observed:null,
      // Sensitivity to every unknown being a failure or a success, not a confidence interval.
      possiblePassRange:[pass/eligible,(eligible-fail)/eligible]}
  }
  const missing=plan.filter(c=>!rows.some(r=>r.task===c.task)).map(c=>c.task)
  return {stats,scheduled:plan.length,scored:rows.length,missing,byCapability}
}

export function contrast(plan,left,right){
  const reports=[coverage(plan,left),coverage(plan,right)]
  if(left.length&&right.length&&left[0].suite!==right[0].suite)throw Error('Incompatible suites')
  const result={}
  for(const [key,counts] of Object.entries(reports[0].byCapability)){
    const cells={gains:[],losses:[],stablePass:[],stableFail:[],onlyBefore:[],onlyAfter:[],neither:[]}
    for(const {task} of plan.filter(spec=>key in applicable(spec))){
      const [a,b]=[left,right].map(rows=>rows.find(r=>r.task===task)?.diagnostic.items[key]?.status)
      const seen=v=>v==='pass'||v==='fail'
      const bucket=!seen(a)?seen(b)?'onlyAfter':'neither':!seen(b)?'onlyBefore':
        a===b?a==='pass'?'stablePass':'stableFail':b==='pass'?'gains':'losses'
      cells[bucket].push(task)
    }
    const n=counts.observed-cells.onlyBefore.length
    result[key]={...cells,paired:n,eligible:counts.eligible,pairedCoverage:n/counts.eligible,
      pairedDelta:n?(cells.gains.length-cells.losses.length)/n:null}
  }
  return result
}
