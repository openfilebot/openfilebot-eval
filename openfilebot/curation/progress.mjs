// Progress v1: fixed opportunities, equal task weight. Only consume review() output.
const lookup=['toolDiscovery','queryFormulation']
const transfer=[...lookup,'candidateSelection','referenceGrounding','acquisition','completion']
const audio=['transformation','duration','audioContent','artwork','chapterMetadata','chapterOrdering']
const local=['toolDiscovery',...audio]
export const rubric={routing:lookup,acquire:transfer,save:local,browse:lookup,
  curate:[...local,'decodedSelection'],unavailable:lookup,workflow:[...transfer,...audio]}
const needs={queryFormulation:['toolDiscovery'],candidateSelection:['queryFormulation'],
  referenceGrounding:['queryFormulation'],acquisition:['candidateSelection','referenceGrounding'],
  completion:['acquisition'],decodedSelection:['audioContent']}
for(const name of audio.slice(1))needs[name]=['transformation']
export function progress({diagnostics,outcomes}){
  const tasks={}
  let sum=0,passed=0,failed=0,unknown=0
  for(const [task,keys] of Object.entries(rubric)){
    const outcome=outcomes.tasks[task]
    if(!['pass','fail'].includes(outcome?.strict))return null
    const states={}
    for(const key of keys){
      const deps=key==='transformation'?[task==='workflow'?'completion':'toolDiscovery']:needs[key]??[]
      const status=key==='decodedSelection'?outcome.decodedSelection?.status:diagnostics[task]?.items[key]?.status
      if(!['pass','fail','not_observed'].includes(status))throw Error('Missing progress evidence: '+task+'/'+key)
      states[key]=deps.every(k=>states[k]==='pass')?status:'not_observed'
    }
    // The original verdict remains independent of the diagnostic projection.
    states.strict=outcome.strict
    const values=Object.values(states)
    const count=s=>values.filter(v=>v===s).length
    const earned=count('pass')
    tasks[task]={earned,total:values.length,states}
    sum+=earned/values.length
    passed+=earned
    failed+=count('fail')
    unknown+=count('not_observed')
  }
  return {score:Number((100*sum/Object.keys(rubric).length).toFixed(1)),passed,failed,unknown,tasks}
}
