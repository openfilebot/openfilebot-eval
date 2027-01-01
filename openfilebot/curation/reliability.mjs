// Planning target: 95% interval, worst-case normal approximation +/- 10 pp.
// This is for one binary rate, not power to distinguish two nearby models.
const z=1.96
export const minimum=Math.ceil(z*z*.25/.1**2)
export function wilson(k,n){
  if(!Number.isSafeInteger(n)||!Number.isSafeInteger(k)||k<0||k>n)throw Error('Invalid counts')
  if(!n)return null
  const p=k/n,d=1+z*z/n,mid=(p+z*z/(2*n))/d
  const half=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d
  return [Math.max(0,mid-half),Math.min(1,mid+half)]
}
// Human-authored identifiers, not file paths. Preserve original labels in evidence.
export const canonical=value=>typeof value==='string'?value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase():''
export function reliability(manifest,rows){
  const tasks=new Map(),splits=new Map(),held=new Set(),heldAssets=new Set(),done=new Set()
  const families=new Set()
  let passed=0,model,suite,synthetic=0,unknownProvenance=0
  for(const entry of manifest){
    const {task,split}=entry,family=canonical(entry.family)
    const assets=Array.isArray(entry.assets)?entry.assets.map(canonical):[]
    const source=canonical(entry.sourceId)
    if(!task||tasks.has(task)||!family||!['dev','holdout'].includes(split)||!assets.length||
       assets.includes('')||new Set(assets).size!==assets.length)
      throw Error('Invalid case manifest')
    families.add(family)
    if(source)assets.push('source:'+source)
    for(const key of ['family:'+family,...assets]){
      if(splits.has(key)&&splits.get(key)!==split)throw Error('Cross-split leakage')
      splits.set(key,split)
    }
    if(split==='holdout'){
      if(entry.synthetic===true)synthetic++
      else if(entry.synthetic!==false||!source)unknownProvenance++
      if(held.has(family)||assets.some(a=>heldAssets.has(a)))throw Error('Dependent holdout')
      held.add(family)
      assets.forEach(a=>heldAssets.add(a))
    }
    tasks.set(task,split)
  }
  const seen=new Set()
  for(const row of rows){
    if(!row.model||!row.suite||!tasks.has(row.task)||seen.has(row.task))throw Error('Invalid or repeated result')
    seen.add(row.task)
    model??=row.model
    suite??=row.suite
    if(model!==row.model||suite!==row.suite)throw Error('Mixed cohort')
    if(tasks.get(row.task)!=='holdout'||typeof row.pass!=='boolean')continue
    done.add(row.task)
    if(row.pass)passed++
  }
  const independentCandidates=held.size-synthetic-unknownProvenance
  const sufficient=independentCandidates===held.size&&held.size>=minimum&&done.size===held.size
  return {families:families.size,holdouts:held.size,scoredHoldouts:done.size,
    synthetic,unknownProvenance,independentCandidates,minimum,sufficient,interval95:sufficient?wilson(passed,done.size):null,
    rankingAllowed:false,reason:sufficient?'Paired comparison and independence review required':'Insufficient complete independent holdouts'}
}

// Two-sided exact paired test for ONE predeclared contrast. Never pick
// winners by inspecting marginal intervals or by dropping missing pairs.
export function paired(manifest,left,right){
  if(![left,right].every(rows=>reliability(manifest,rows).sufficient))throw Error('Incomplete holdouts')
  if(left[0].suite!==right[0].suite||left[0].model===right[0].model)throw Error('Incompatible comparison')
  const [a,b]=[left,right].map(rows=>new Map(rows.map(r=>[r.task,r.pass])))
  let wins=0,losses=0,n=0
  for(const {task,split} of manifest){
    if(split!=='holdout')continue
    n++
    if(a.get(task)!==b.get(task))a.get(task)?wins++:losses++
  }
  const m=wins+losses
  let log=-m*Math.LN2,tail=Math.exp(log)
  for(let i=1;i<=Math.min(wins,losses);i++){
    log+=Math.log(m-i+1)-Math.log(i)
    tail+=Math.exp(log)
  }
  return {n,wins,losses,ties:n-m,delta:(wins-losses)/n,p:Math.min(1,2*tail)}
}
