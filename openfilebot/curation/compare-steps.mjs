import {readFileSync} from 'node:fs'
import {steps} from './steps.mjs'

// A check delta is diagnostic only. Never treat checks as independent cases.
export function compareSteps(a,b){
  const suite=a.cases[0]?.suite
  if(!suite||!a.version||a.version!==b.version||a.context!==b.context||a.engine!==b.engine)
    throw Error('Different diagnostic versions or inference settings')
  const [left,right]=[a,b].map(card=>{
    const index=new Map()
    if(!card.sha256||card.expected!==steps.length)throw Error('Missing model identity or incompatible coverage')
    for(const row of card.cases){
      if(row.model!==card.model||row.suite!==suite||index.has(row.task)||!steps.includes(row.task)||
          !Object.keys(row.checks).length||Object.values(row.checks).some(v=>typeof v!=='boolean')||
          row.pass!==Object.values(row.checks).every(Boolean))throw Error('Invalid diagnostic row: '+row.task)
      index.set(row.task,row)
    }
    return index
  })
  return steps.map(task=>{
    const x=left.get(task),y=right.get(task)
    if(!x||!y)return {task,status:'unpaired',before:x?.pass??null,after:y?.pass??null}
    const keys=Object.keys(x.checks)
    if(keys.length!==Object.keys(y.checks).length||keys.some(k=>!Object.hasOwn(y.checks,k)))
      throw Error('Different grading criteria: '+task)
    return {task,status:x.pass===y.pass?'same strict result':y.pass?'gained':'lost',
      before:x.pass,after:y.pass,gained:keys.filter(k=>!x.checks[k]&&y.checks[k]),
      lost:keys.filter(k=>x.checks[k]&&!y.checks[k]),
      ...(x.metrics.f1===undefined?{}:{f1Before:x.metrics.f1,f1After:y.metrics.f1,
        exactF1Before:x.metrics.exactF1,exactF1After:y.metrics.exactF1})}
  })
}
if(import.meta.main){
  const cards=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f,'utf8')))
  if(cards.length!==2)throw Error('Supply two diagnostics.json files')
  const changes=compareSteps(...cards)
  console.log(JSON.stringify({models:cards.map(c=>[c.model,c.sha256]),changes},null,2))
}
