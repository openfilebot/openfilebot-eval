// Offline only. No inference, no selection by score, no raw traces in the report.
import {readFileSync,writeFileSync,globSync} from 'node:fs'
import {manifest} from './music.mjs'
import {review} from './review.mjs'
import {progress,rubric} from './progress.mjs'
import {suites} from './prompt-snapshot.mjs'
const read=p=>JSON.parse(readFileSync(p,'utf8'))
const tasks=manifest.map(c=>c.task)
const original='3bd745f68590'
const continuation='eec26ed0e7e7'
export function summarize(card){
  const {suite,total,baseline}=review(card)
  if(card.split!=='dev'||total!==7||baseline.cohort.runner!=='local'||
     !/^[a-z0-9-]+$/.test(card.model)||!/^\w{12}$/.test(card.version)||
     !/^[a-f0-9]{16}$/.test(suite)||card.suite!==undefined&&card.suite!==suite)
    throw Error('Expected a local seven-task development card')
  const results=tasks.map(task=>card.cases.find(c=>c.task===task)?.pass??null)
  const complete=!card.partial&&!results.includes(null)
  return {model:card.model,weights:card.sha256,version:card.version,suite,
    engine:card.engine,context:card.context,continued:!!card.previousSnapshot,
    results,passed:baseline.passed,observed:card.cases.length,progress:complete?progress(baseline):null,
    score:complete?Number((100*baseline.passed/total).toFixed(1)):null}
}
export function cohort(rows){
  if(!rows.length)throw Error('No cards')
  const first=rows[0],seen=new Set()
  for(const r of rows){
    if(r.continued||['version','suite','engine','context'].some(k=>r[k]!==first[k]))
      throw Error('Different runner, suite, engine, context or continuation: report separately')
    if(seen.has(r.weights))throw Error('Duplicate weights')
    seen.add(r.weights)
  }
  return rows
}
export function historical(){
  const rows=[],errors=[]
  for(const {key,status,continuation:prior} of read('results/local/random-order.json')){
    if(status==='load-error'){errors.push(key);continue}
    const version=prior?continuation:original
    const paths=globSync('results/local/'+version+'/'+key+'-*/scorecard.json')
    if(paths.length!==1)throw Error('Missing or ambiguous card: '+key)
    const card=read(paths[0]),r=summarize(card)
    if(r.model!==key||r.version!==version||r.suite!==suites.baseline||
       r.engine!=='llama.cpp'||r.context!==16384||prior!==card.previousSnapshot||
       status!==(r.score===null?'partial':'finished')||r.continued&&r.score!==null)
      throw Error('Unexpected historical identity: '+key)
    rows.push(r)
  }
  return {rows,errors}
}
export function progressPlot(rows){
  const complete=rows.filter(r=>r.score!==null)
  const w=Math.max(9,...complete.map(r=>r.model.length))
  const lines=['Model'.padEnd(w)+'   0         25        50        75      100   Score']
  for(const {model,progress:p} of complete){
    if(!Number.isFinite(p.score)||p.score<0||p.score>100)throw Error('Invalid progress score')
    const col=Math.round(p.score*0.4)
    const line=Array.from({length:41},(_,i)=>i===col?'◆':i%10===0?'│':'·').join('')
    lines.push(model.padEnd(w)+'   '+line+'   '+p.score.toFixed(1).padStart(5))
  }
  return lines
}
export function gaps(rows){
  const complete=rows.filter(r=>r.score!==null)
  return tasks.flatMap(task=>rubric[task].map(key=>{
    const values=complete.map(r=>r.progress.tasks[task].states[key])
    const count=status=>values.filter(v=>v===status).length
    return {task,key,passed:count('pass'),failed:count('fail'),unknown:count('not_observed')}
  })).filter(g=>g.failed).sort((a,b)=>b.failed-a.failed)
}
export function report({rows,errors=[]}){
  const complete=rows.filter(r=>r.score!==null).sort((a,b)=>b.passed-a.passed||a.model.localeCompare(b.model))
  const partial=rows.filter(r=>r.score===null)
  const base=cohort(complete.length?complete:rows)[0]
  const out=['# OpenFileBot music | Local baseline','',
    'Strict score = 100 × passed tasks / 7, rounded to one decimal. Only complete cards get a score. Each task has equal weight.','',
    'Suite `'+base.suite+'` · runner `'+base.version+'` · '+base.engine+' · '+base.context+' context · development only.','',
    'One shared family, no independent holdouts. These are observed results, not a statistical ranking or a measure of musical taste.','',
    '## Complete models','']
  if(complete.length){
    const w=Math.max(9,...complete.map(r=>r.model.length))
    out.push('Each dot marks the number of strict passes, from zero to seven.','',
      '```text','Model'.padEnd(w)+'   0   1   2   3   4   5   6   7   Score')
    for(const r of complete)out.push(r.model.padEnd(w)+'   '+Array.from({length:8},(_,i)=>i===r.passed?'●':'·').join('   ')+'   '+r.score.toFixed(1).padStart(5))
    out.push('```','','## Demonstrated progress v1','',
      'Each diamond marks demonstrated progress. Model order matches the strict plot.','',
      '```text',...progressPlot(complete),'```','',
      'Diagnostic only. Each cell shows verified milestones / available milestones, including the original strict verdict as the last milestone. The score averages the seven task fractions on a 0–100 scale. A blocked or unknown step earns no credit but is not an observed failure.','',
      '| Model | '+tasks.join(' | ')+' | Progress | Passed | Failed | Unknown |',
      '|---|'+tasks.map(()=>':---:').join('|')+'|---:|---:|---:|---:|')
    for(const {model,progress:p} of complete)out.push('| '+[model,...tasks.map(t=>p.tasks[t].earned+'/'+p.tasks[t].total),
      p.score.toFixed(1),p.passed,p.failed,p.unknown].join(' | ')+' |')
    const failures=gaps(complete)
    if(failures.length)out.push('','### Where progress stalled','',
      'Only intermediate milestones with an observed failure appear here. Counts cover complete models only. Unknown includes blocked steps. These are observations, not root causes.','',
      'On save and curate, toolDiscovery means calling the shell. Without that call, audio processing is unobserved. On workflow, queryFormulation means a tracker search returned a relevant result, not merely that the tool was called.','',
      '| Task | Milestone | Passed | Failed | Unknown |','|---|---|---:|---:|---:|',
      ...failures.map(g=>'| '+[g.task,g.key,g.passed,g.failed,g.unknown].join(' | ')+' |'))
    out.push('','Milestones before the strict verdict:','',...tasks.map(t=>'- '+t+': '+rubric[t].join(', ')), '',
      'Search requires the relevant tool. Acquisition requires a scoped query, eligible choice and grounded reference. Workflow audio requires confirmed transfer. Audio checks require an MP3; artist diversity requires verified decoded content. No credit for optional skill calls or inferred taste.','')
  }else out.push('No complete cards.','')
  out.push('## Task evidence','','P = pass, F = fail, ? = no scored verdict. Partial cards, including continuations, are shown for coverage only.','',
    '| Model | Weight ID | Runner | '+tasks.join(' | ')+' | Passed / observed | Score |',
    '|---|---|---|'+tasks.map(()=>':---:').join('|')+'|---:|---:|')
  for(const r of [...complete,...partial])out.push('| '+[r.model,r.weights.slice(0,12),r.version,
    ...r.results.map(v=>v===null?'?':v?'P':'F'),r.passed+'/'+r.observed,r.score?.toFixed(1)??'Unscored'].join(' | ')+' |')
  if(errors.length)out.push('','Load errors, not scored: '+errors.join(', ')+'.')
  return out.join('\n')+'\n'
}
if(import.meta.main){
  const args=process.argv.slice(2)
  let target
  if(args[0]==='--out'){args.shift();target=args.shift();if(!target?.endsWith('.md'))throw Error('Expected a new .md path')}
  const extend=args[0]==='--add'
  if(extend)args.shift()
  const extra=args.map(p=>summarize(read(p)))
  const data=extend||!args.length?historical():{rows:cohort(extra)}
  if(extend){
    if(!extra.length)throw Error('Supply new scorecard paths')
    cohort([...data.rows.filter(r=>!r.continued),...extra])
    if(extra.some(r=>data.rows.some(old=>old.weights===r.weights)))throw Error('Duplicate weights')
    data.rows.push(...extra)
  }
  const md=report(data)
  if(target)writeFileSync(target,md,{flag:'wx'})
  else process.stdout.write(md)
}
