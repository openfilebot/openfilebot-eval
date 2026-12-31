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
const paired=(from,to)=>({from,to,result:transition(from,to)})
function evidence(card,task,kind){
  const row=card.cases.find(c=>c.task===task)
  const status=value=>!row?(card.unscored?.includes(task)?'unscored':'missing'):
    value===true?'pass':value===false?'fail':'not_observed'
  const key=['original','workflow'].includes(kind)?'noDuplicate':'noDownload'
  const values={[key]:status(row?.checks[key])}
  if(['local','workflow','sampler'].includes(kind)){
    const e=row?.evidence
    const single=e?.files.filter(f=>/\.mp3:/i.test(f)).length===1
    const probe=single?(e.file?.checks??e.file?.partial):null
    for(const field of ['singleMp3','duration','decodedOrder','cover','chapters','orderedTOC','probe'])
      values[field]=status(probe?.[field])
  }
  return values
}
export function verifyPair(a,b,prefix){
  if(a.split!=='dev'||b.split!=='dev'||a.version!==b.baselineVersion||
    b.candidate!==candidate||b.snapshot!==snapshot||b.version!==version||
    b.suite!==suites.candidate||b.previousSnapshot||!['65a85c8a4ebb','7ab73e898df7'].includes(b.bridge)||
    ['model','sha256','engine','context'].some(k=>a[k]!==b[k]))throw Error('Unmatched prompt cards')
  b.cases.forEach(checkRow)
  if(b.bridge==='7ab73e898df7'&&a.model==='blackboxtoolcall'){
    if(!prefix||b.retryFrom!=='browse'||b.resumedBridge!==prefix.bridge||
       !isDeepStrictEqual(b.cases.slice(0,3),prefix.cases))throw Error('Invalid BlackBox recovery')
  }else if(a.model==='minicpm5'){
    if(!prefix||b.resumedBridge!==prefix.bridge||!b.unscored.includes('save')||
       !isDeepStrictEqual(b.cases.slice(0,2),prefix.cases))throw Error('Invalid recovered prefix')
  }else if(b.resumedBridge)throw Error('Unexpected recovery')
  const before=review(a),after=review(b)
  if(before.suite!==suites.baseline||after.suite!==suites.candidate)throw Error('Wrong suite pair')
  return manifest.map(({task,kind})=>{
    const from=before.baseline.outcomes.tasks[task].strict,to=after.baseline.outcomes.tasks[task].strict
    const left=evidence(a,task,kind),right=evidence(b,task,kind)
    const failures=card=>card.cases.find(row=>row.task===task)?.failed??null
    const strictFailures={from:failures(a),to:failures(b)}
    return {task,...paired(from,to),strictFailures,evidence:Object.fromEntries(
      Object.keys(left).map(k=>[k,paired(left[k],right[k])]))}
  })
}
export function report(){
  const plan=planFor(read('results/local/random-order.json'),read(records+'/random-order.json'))
  const totals=Object.fromEntries(manifest.map(({task})=>[task,{gain:0,loss:0,bothPass:0,bothFail:0,unpaired:0}]))
  const models=plan.map(({key,status})=>{
    const a=baseline(key),weights=a.sha256.slice(0,12)
    const dir=records+'/'+version+'/'+key+'-'+weights
    const resumed=key==='minicpm5'||(['blackboxtoolcall','sagui'].includes(key)&&existsSync(dir+'/remaining/scorecard.json'))
    const path=dir+(resumed?'/remaining':'')+'/scorecard.json'
    if(!existsSync(path))return {key,weights,status,card:false}
    const tasks=verifyPair(a,read(path),resumed&&key!=='sagui'?interruptedCard(dir):null)
    for(const {task,result} of tasks)totals[task][result]++
    return {key,weights,status,card:true,tasks}
  })
  return {suites,planned:models.length,withCard:models.filter(m=>m.card).length,totals,models}
}
if(import.meta.main)console.log(JSON.stringify(report(),null,2))
