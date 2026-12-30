import {readFileSync} from 'node:fs'
import {cases} from './cases.mjs'
import {summarize} from './metrics.mjs'

export function compare(a,b){
  for(const k of ['suite','repeat','timeoutMs','dsh','context']){
    if(!a[k]||a[k]!==b[k])throw Error('Incompatible '+k)
  }
  const results=[]
  for(const split of ['dev','holdout']){
    const keys=cases.filter(c=>c.split===split).flatMap(c=>Array.from({length:a.repeat},(_,i)=>[c,i+1]))
    const rows=[a,b].map(run=>keys.map(([c,round])=>{
      const r=run.rows[c.id+'#'+round]
      if(r&&(r.id!==c.id||r.attempt!==round||r.split!==split||r.gold!==c.name))throw Error('Case mismatch '+c.id)
      return r
    }))
    if(rows.some(rr=>rr.some(r=>!r||r.error)))continue
    const [before,after]=rows.map(rr=>summarize(rr,split,a.repeat))
    const changes={regressions:[],fixes:[]}
    rows[0].forEach((r,i)=>{
      if(r.exact!==rows[1][i].exact)changes[r.exact?'regressions':'fixes'].push(r.id+'#'+r.attempt)
    })
    results.push({split,repeat:a.repeat,macroF1Delta:after.macroF1-before.macroF1,
      exactDelta:after.exact-before.exact,strictDelta:after.strict-before.strict,...changes})
  }
  if(!results.length)throw Error('No complete matched splits')
  return results
}
if(import.meta.main){
  const paths=process.argv.slice(2)
  if(paths.length!==2)throw Error('Pass baseline.run.json and candidate.run.json')
  console.log(JSON.stringify(compare(...paths.map(p=>JSON.parse(readFileSync(p)))),null,2))
}
