// Read-only exception for the two predeclared suites. Never relabel a row.
import {readFileSync,existsSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {manifest} from './music.mjs'
import {review} from './review.mjs'
import {baseline,records,version,planFor,interruptedCard,checkRow} from './prompt-plan.mjs'
import {candidate,snapshot,suites} from './prompt-snapshot.mjs'

const read=p=>JSON.parse(readFileSync(p,'utf8'))
export function transition(a,b){
  const scored=x=>x==='pass'||x==='fail'
  if(!scored(a)||!scored(b))return 'unpaired'
  if(a===b)return a==='pass'?'bothPass':'bothFail'
  return b==='pass'?'gain':'loss'
}
export function verifyPair(a,b,prefix){
  if(a.split!=='dev'||b.split!=='dev'||a.version!==b.baselineVersion||
    b.candidate!==candidate||b.snapshot!==snapshot||b.version!==version||
    b.suite!==suites.candidate||b.previousSnapshot||b.bridge!=='65a85c8a4ebb'||
    ['model','sha256','engine','context'].some(k=>a[k]!==b[k]))throw Error('Unmatched prompt cards')
  b.cases.forEach(checkRow)
  if(a.model==='minicpm5'){
    if(!prefix||b.resumedBridge!==prefix.bridge||!b.unscored.includes('save')||
       !isDeepStrictEqual(b.cases.slice(0,2),prefix.cases))throw Error('Invalid recovered prefix')
  }else if(b.resumedBridge)throw Error('Unexpected recovery')
  const before=review(a),after=review(b)
  if(before.suite!==suites.baseline||after.suite!==suites.candidate)throw Error('Wrong suite pair')
  return manifest.map(({task})=>{
    const from=before.baseline.outcomes.tasks[task].strict,to=after.baseline.outcomes.tasks[task].strict
    return {task,from,to,result:transition(from,to)}
  })
}
export function report(){
  const plan=planFor(read('results/local/random-order.json'),read(records+'/random-order.json'))
  const totals=Object.fromEntries(manifest.map(({task})=>[task,{gain:0,loss:0,bothPass:0,bothFail:0,unpaired:0}]))
  const models=plan.map(({key,status})=>{
    const a=baseline(key),weights=a.sha256.slice(0,12)
    const dir=records+'/'+version+'/'+key+'-'+weights
    const resumed=key==='minicpm5'
    const path=dir+(resumed?'/remaining':'')+'/scorecard.json'
    if(!existsSync(path))return {key,weights,status,card:false}
    const tasks=verifyPair(a,read(path),resumed?interruptedCard(dir):null)
    for(const {task,result} of tasks)totals[task][result]++
    return {key,weights,status,card:true,tasks}
  })
  return {suites,planned:models.length,withCard:models.filter(m=>m.card).length,totals,models}
}
if(import.meta.main)console.log(JSON.stringify(report(),null,2))
