import {reliability} from './reliability.mjs'

// Offline planning only. Use opaque metadata, never prompts or expected answers.
// Check each split against the rest using the runner's existing normalization.
export function auditSplits(plan){
  const splits=['dev','validation','holdout']
  if(plan.some(row=>!splits.includes(row.split)))throw Error('Unknown split')
  const counts={}
  for(const split of splits){
    const selected=plan.filter(row=>row.split===split)
    if(!selected.length)throw Error('Missing split: '+split)
    counts[split]=selected.length
    // Dev and validation can contain related variants. Only actual holdouts
    // must also be independent of other entries within their own split.
    const mapped=plan.map(row=>({...row,split:row.split===split?'holdout':'dev'}))
    if(split==='holdout')reliability(mapped,[])
    else for(const row of mapped.filter(r=>r.split==='holdout'))
      reliability([...mapped.filter(r=>r.split==='dev'),row],[])
  }
  return counts
}
