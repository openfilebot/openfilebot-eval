import {existsSync,readdirSync,readFileSync} from 'node:fs'
import {dir,suite,save} from '../week.mjs'
import {gold} from './gold.mjs'
const load=p=>JSON.parse(readFileSync(p,'utf8'))
const rate=(rows,p)=>rows.filter(p).length/(rows.length||1)
const sum=(xs,f)=>xs.reduce((s,x)=>s+f(x),0)
export function summarize(rows){
  const n=rows.length
  if(!n)throw Error('No rows')
  const ids=Object.groupBy(rows,r=>r.id)
  const cases=Object.values(ids)
  const complete=cases.filter(g=>new Set(g.map(x=>x.round)).size===3)
  const timed=rows.map(r=>r.ms).sort((a,b)=>a-b)
  const retry=rows.filter(r=>r.id==='alternate'),mix=rows.filter(r=>r.domain==='mix')
  const tokens=rows.flatMap(r=>r.usage)
  return {attempts:n,cases:cases.length,success:rate(rows,r=>r.pass),
    strict3:complete.length?rate(complete,g=>g.every(r=>r.pass)):null,completeTriples:complete.length,
    flaky:cases.filter(g=>g.some(r=>r.pass)&&g.some(r=>!r.pass)).map(g=>g[0].id),
    exactTrace:rate(rows,r=>r.exactTrace),dependencyAndEvidence:rate(rows,r=>r.orderOK),
    answerContract:rate(rows,r=>r.factual),falseReady:rows.filter(r=>r.unsupportedReady).length,
    interruptions:rows.filter(r=>r.question).length,duplicates:sum(rows,r=>r.duplicates),
    recovery:retry.length?rate(retry,r=>r.recovered):null,mixVerified:mix.length?rate(mix,r=>r.validMix):null,
    p50ms:timed[Math.ceil(n*.5)-1],p95ms:timed[Math.ceil(n*.95)-1],
    requests:sum(rows,r=>r.turns),tokens:tokens.length&&tokens.every(t=>Number.isFinite(t.total_tokens))?sum(tokens,t=>t.total_tokens):null}
}
export function compare(rows){
  const groups=Object.values(Object.groupBy(rows,r=>JSON.stringify([r.provider,r.model,r.suite,r.split,r.id,r.round])))
  const pairs=groups.filter(g=>g.length===2&&new Set(g.map(r=>r.variant)).size===2)
  const neutral=pairs.map(g=>g.find(r=>r.variant==='neutral'))
  const specialist=pairs.map(g=>g.find(r=>r.variant==='specialist'))
  return {pairs:pairs.length,specialistWins:specialist.filter((r,i)=>r.pass&&!neutral[i].pass).length,
    neutralWins:neutral.filter((r,i)=>r.pass&&!specialist[i].pass).length,
    pairedSuccessDelta:pairs.length?rate(specialist,r=>r.pass)-rate(neutral,r=>r.pass):null}
}
if(import.meta.main){
  const report={suite,fixtureChecks:existsSync(dir+'/progress.json')?load(dir+'/progress.json'):null,models:[]}
  for(const folder of readdirSync(dir).filter(f=>f.startsWith('api-'))){
    const rows=readdirSync(dir+'/'+folder).filter(f=>f.endsWith('.json')).map(f=>load(dir+'/'+folder+'/'+f))
    for(const split of ['dev','holdout']){
      const eligible=rows.filter(r=>r.split===split&&r.suite===suite)
      if(!eligible.length)continue
      const variants=Object.groupBy(eligible,r=>r.variant)
      report.models.push({provider:eligible[0].provider,model:eligible[0].model,split,
        plannedCases:gold.filter(c=>c.split===split).length,matched:compare(eligible),
        observed:Object.fromEntries(Object.entries(variants).map(([k,v])=>[k,summarize(v)]))})
    }
  }
  save(dir+'/media-report.json',report)
  console.log(JSON.stringify(report,null,2))
}
