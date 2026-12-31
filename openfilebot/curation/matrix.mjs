// Explicit scorecards only. Do not scan results and silently pick a winner.
import {readFileSync} from 'node:fs'
import {review} from './review.mjs'
import {manifest} from './music.mjs'

const groups=['objective','retrieval','audio','metadata','constraints','reporting']
const states=['pass','fail','not_observed','unscored','missing']
const empty=()=>Object.fromEntries(states.map(s=>[s,0]))
export function matrix(cards){
  if(!cards.length)throw Error('Supply at least one development scorecard')
  const cohorts=new Map(),seen=new Set()
  for(const card of cards){
    if((card.split??'dev')!=='dev')throw Error('Development scorecards only')
    const {suite,baseline}=review(card)
    const {model,outcomes,passed,scope}=baseline
    const local=['sha256','engine','context','previousSnapshot','version'].some(k=>Object.hasOwn(card,k))||
      card.cases.some(r=>Object.hasOwn(r,'sourceSnapshot'))
    if(local&&(!/^[a-f0-9]{64}$/.test(card.sha256)||card.model!==model||!card.version||
      !Number.isSafeInteger(card.context)||card.context<=0||typeof card.engine!=='string'||!card.engine.trim()))
      throw Error('Invalid local identity')
    if(card.previousSnapshot!==undefined){
      const path=String(card.previousSnapshot).split('/')
      if(path.length!==4||path[0]!=='results'||path[1]!=='local'||!/^[a-f0-9]{12}$/.test(path[2])||
        path[2]===card.version||path[3]!==model+'-'+card.sha256.slice(0,12))
        throw Error('Invalid continuation lineage')
    }
    if(card.cases.some(r=>r.sourceSnapshot!==undefined&&r.sourceSnapshot!==card.previousSnapshot))
      throw Error('Inconsistent case lineage')
    const runner=local?'local':'standalone'
    const engine=local?card.engine:null
    const key=JSON.stringify([suite,runner,engine,local?card.context:null])
    const identity=JSON.stringify([key,local?card.sha256:model])
    if(seen.has(identity))throw Error('Duplicate weights or overlapping scorecards: '+model)
    seen.add(identity)
    if(!cohorts.has(key))cohorts.set(key,{suite,runner,engine,context:local?card.context:null,models:[],
      tasks:Object.fromEntries(manifest.map(({task})=>[task,{strict:empty(),objective:empty()}]))})
    const cohort=cohorts.get(key)
    const snapshots=new Set([card.version,card.previousSnapshot?.split('/').at(-2),
      ...card.cases.map(r=>r.sourceSnapshot?.split('/').at(-2))].filter(Boolean))
    const tasks={}
    for(const [task,result] of Object.entries(outcomes.tasks)){
      const strict=result.strict,objective=result.objective?.status??strict
      cohort.tasks[task].strict[strict]++
      cohort.tasks[task].objective[objective]++
      tasks[task]={strict,objective}
    }
    cohort.models.push({model,weights:card.sha256?.slice(0,12),snapshots:[...snapshots],
      passed,scored:scope.scored,scheduled:manifest.length,tasks,groups:outcomes.totals})
  }
  return [...cohorts.values()]
}
export function markdown(cohorts){
  const lines=['# Music evaluation: development evidence','',
    'Strict is passed/graded. Other cells: pass / fail / unknown / unscored / missing. Counts are descriptive, not ranks.',
    'Only supplied scorecards are included. Load failures are listed separately in MODELS.md.','']
  const counts=c=>states.map(s=>c[s]).join('/')
  const safe=s=>String(s).replace(/[^a-zA-Z0-9._:/ -]/g,'_')
  for(const {suite,runner,engine,context,models,tasks} of cohorts){
    lines.push('## '+safe(suite)+' · '+runner+(context?' · '+safe(engine)+' · context '+safe(context):''),'',
      '| Model | Weights | Snapshots | Strict | '+groups.join(' | ')+' |',
      '|---|---|---|---:|'+groups.map(()=>'---:|').join(''))
    for(const m of models)lines.push('| '+[safe(m.model),m.weights??'n/a',m.snapshots.map(safe).join(', ')||'n/a',
      m.passed+'/'+m.scored,...groups.map(k=>counts(m.groups[k]))].join(' | ')+' |')
    lines.push('','| Task | Strict | Objective |','|---|---:|---:|')
    for(const [task,t] of Object.entries(tasks))lines.push('| '+task+' | '+counts(t.strict)+' | '+counts(t.objective)+' |')
    lines.push('')
  }
  return lines.join('\n')
}
if(import.meta.main){
  try{
    const args=process.argv.slice(2),json=args[0]==='--json'
    const reports=matrix(args.slice(json?1:0).map(p=>JSON.parse(readFileSync(p,'utf8'))))
    console.log(json?JSON.stringify(reports,null,2):markdown(reports))
  }catch(e){console.error(e.message);process.exitCode=2}
}
