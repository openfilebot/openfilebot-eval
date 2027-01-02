// Pure aggregate input only. No runner imports or scorecard directory access.
export const steps=Object.freeze('indexers search select submit pending status inventory join chapters verify-short verify-full'.split(' '))
export const tasks=Object.freeze('routing acquire save browse curate unavailable workflow'.split(' '))

// PROMPT_FINDINGS.md at 6ef6b4c: complete 8/11 and 5/7, five named failures.
// The snapshot identifies this observation, not a provider weight revision.
export const reference={
  model:'tencent/hy4.1-flash',
  snapshot:'23fdb830e0381884560b6ca607cc457a225d2de9e650c92a06cbcf81f8578291',
  steps:{indexers:true,search:true,select:true,submit:false,pending:true,status:true,
    inventory:true,join:true,chapters:true,'verify-short':false,'verify-full':false},
  tasks:{routing:false,acquire:false,save:true,browse:true,curate:true,unavailable:true,workflow:true}
}

function count(group,ids){
  if(!group||Object.keys(group).length!==ids.length||
     ids.some(id=>!Object.hasOwn(group,id)||typeof group[id]!=='boolean'))
    throw Error('Expected a complete fixed set of boolean verdicts')
  return ids.filter(id=>group[id]).length
}

export function coordinates(cards){
  if(!Array.isArray(cards)||!cards.length)throw Error('No observations')
  const seen=new Set()
  return cards.map(card=>{
    const {model,snapshot}=card
    if(typeof model!=='string'||! /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,95}$/.test(model)||
       typeof snapshot!=='string'||! /^[a-f0-9]{64}$/.test(snapshot))
      throw Error('Invalid observation identity')
    if(snapshot!==cards[0].snapshot)throw Error('Different snapshots require separate charts')
    if(seen.has(model))throw Error('Duplicate model')
    seen.add(model)
    const isolated=count(card.steps,steps),strict=count(card.tasks,tasks)
    return {model,isolated,strict,x:Number((100*isolated/steps.length).toFixed(1)),
      y:Number((100*strict/tasks.length).toFixed(1))}
  }).sort((a,b)=>b.strict-a.strict||b.isolated-a.isolated||(a.model<b.model?-1:1))
}
