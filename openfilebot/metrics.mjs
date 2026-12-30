import {cases} from './cases.mjs'
export function summarize(rows,split,repeat=1){
  const data=rows.filter(r=>r.split===split)
  const expected=cases.filter(c=>c.split===split)
  const labels=[...new Set(expected.map(c=>c.name))]
  const perLabel={}
  let hits=0,guesses=0
  for(const label of labels){
    const support=data.filter(r=>r.gold===label).length
    const predicted=data.filter(r=>r.pred===label).length
    const tp=data.filter(r=>r.pred===label&&r.gold===label).length
    hits+=tp;guesses+=predicted
    perLabel[label]={support,predicted,tp,precision:tp/(predicted||1),recall:tp/(support||1),f1:2*tp/(support+predicted||1)}
  }
  const n=data.length||1
  const ms=data.filter(r=>!r.error).map(r=>r.ms).sort((a,b)=>a-b)
  const grouped=expected.map(c=>({id:c.id,attempts:data.filter(r=>r.id===c.id)}))
  const complete=grouped.every(g=>g.attempts.length===repeat&&!g.attempts.some(r=>r.error))
  const strict=grouped.filter(g=>g.attempts.length===repeat&&g.attempts.every(r=>r.exact)).length
  const flaky=grouped.filter(g=>g.attempts.some(r=>r.exact)&&g.attempts.some(r=>!r.error&&!r.exact)).map(g=>g.id)
  return {split,repeat,done:data.length,total:expected.length*repeat,errors:data.filter(r=>r.error).length,
    complete,strict:strict/expected.length,flaky,gate:!complete?'incomplete':strict===expected.length?'pass':'fail',
    timeouts:data.filter(r=>r.timedOut).length,tokens:data.reduce((t,r)=>t+(r.usage?.total_tokens||0),0),
    durationMs:data.reduce((t,r)=>t+(r.ms||0),0),
    macroF1:Object.values(perLabel).reduce((s,l)=>s+l.f1,0)/labels.length,
    microF1:2*hits/(n+guesses),routingAccuracy:hits/n,exact:data.filter(r=>r.exact).length/n,
    schemaValid:data.filter(r=>r.valid).length/n,falseFund:data.filter(r=>r.falseFund).length,
    p50ms:ms[Math.ceil(ms.length*.5)-1],p95ms:ms[Math.ceil(ms.length*.95)-1],perLabel}
}
