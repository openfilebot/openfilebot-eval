import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {cases} from './cases.mjs'
import {summarize} from './metrics.mjs'

// Resample within each gold label. Resetting the seed gives all models the same draws.
export function interval(rows,split){
  const ordered=cases.filter(c=>c.split===split).map(c=>Object.values(rows).filter(r=>r.id===c.id))
  if(ordered.some(g=>!g.length||g.some(r=>r.error)))throw Error('Incomplete split')
  const groups=Object.values(Object.groupBy(ordered,g=>g[0].gold))
  let seed=314159
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const scores=[]
  for(let i=0;i<2000;i++){
    const sample=groups.flatMap(g=>g.map(()=>g[Math.floor(random()*g.length)]))
    scores.push(summarize(sample.flat(),split).macroF1)
  }
  scores.sort((a,b)=>a-b)
  return [scores[49],scores[1949]]
}
const pct=x=>(100*x).toFixed(1)+'%'
function render(){
  const sources=['tools.json','cases.mjs','worker.mjs','metrics.mjs','run.mjs']
  const repeat=Number(process.argv.find(s=>s.startsWith('--repeat='))?.slice(9)??3)
  const dir='results/'+createHash('sha256').update(sources.map(f=>readFileSync(f,'utf8').replaceAll('\r\n','\n')).join('\n')).digest('hex').slice(0,16)+'-r'+repeat
  const read=f=>JSON.parse(readFileSync(dir+'/'+f))
  const runs=readdirSync(dir).filter(f=>f.endsWith('.run.json')).map(read)
  const inventory=read('inventory.json')
  const lines=['# OpenFileBot | DSH next-action benchmark','',dir+' · '+new Date().toISOString(),
    '', 'Only complete splits are ranked. F1 measures routing; exact requires the entire argument object. Intervals are descriptive, not significance tests.']
  for(const split of ['holdout','dev']){
    const rows=runs.map(r=>({...summarize(Object.values(r.rows),split,repeat),r})).filter(s=>s.complete)
      .sort((a,b)=>b.macroF1-a.macroF1||b.exact-a.exact)
    lines.push('','## '+split,'','Model | SHA prefix | Macro F1 | 95% bootstrap | Micro F1 | Exact | False funding calls | Median ms | p95 ms | Strict | Flaky | Timeouts | Tokens | Gate',
      '---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---')
    for(const s of rows)lines.push([s.r.model.modelKey,s.r.sha.slice(0,12),pct(s.macroF1),
      interval(s.r.rows,split).map(pct).join(' to '),pct(s.microF1),pct(s.exact),s.falseFund,s.p50ms,s.p95ms,pct(s.strict),s.flaky.length,s.timeouts,s.tokens,s.gate].join(' | '))
    if(!rows.length)lines.push('','No completed models yet.')
  }
  lines.push('','## Current inventory','','Model | Recorded attempts | Errors | Status','---|---:|---:|---')
  for(const m of inventory.models){
    const r=runs.filter(r=>r.model.path===m.path).sort((a,b)=>b.started.localeCompare(a.started))[0]
    const rows=Object.values(r?.rows||{}), errors=rows.filter(c=>c.error).length
    lines.push([m.modelKey,(rows.length-errors)+'/'+(cases.length*repeat),errors,r?.failure?'Deferred':!r?'Queued':errors?'Retry needed':rows.length===cases.length*repeat?'Complete':'Partial'].join(' | '))
  }
  if(inventory.missing.length)lines.push('','Unindexed: '+inventory.missing.join(', '))
  writeFileSync(dir+'/leaderboard.md',lines.join('\n')+'\n')
  console.log(lines.join('\n'))
}
if(import.meta.main)render()
