import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {manifest} from './music.mjs'
import {review} from './review.mjs'

// Only the three device snapshots in this campaign, not legacy probe runs.
const versions=['e15de66ab461','b4c17eb5d90a','3bd745f68590']
export function prior(model){
  const paths=[]
  for(const v of versions){
    const base='results/local/'+v
    if(!existsSync(base))continue
    for(const name of readdirSync(base)){
      if(!name.startsWith(model+'-')||!/^[0-9a-f]{12}$/.test(name.slice(model.length+1)))continue
      paths.push(base+'/'+name)
    }
  }
  if(paths.length!==1)return null
  const dir=paths[0],seen=new Set(),reasons={}
  const log=dir+'/turns.jsonl'
  if(!existsSync(log))return null
  const card=dir+'/scorecard.json'
  const saved=existsSync(card)?JSON.parse(readFileSync(card)) : null
  if(saved){
    review(saved)
    if(saved.model!==model||!dir.endsWith(saved.sha256.slice(0,12)))throw Error('Prior identity mismatch')
    for(const row of saved.cases)seen.add(row.task)
  }
  for(const line of readFileSync(log,'utf8').trim().split('\n')){
    const t=JSON.parse(line)
    seen.add(t.task)
    if(t.finish==='length')reasons[t.task]='provider-length'
    if(t.error==='LOCAL_TURN_TIMEOUT')reasons[t.task]='turn-timeout'
    if(t.turn===32&&t.finish==='tool_calls')reasons[t.task]='turn-limit'
  }
  const missing=manifest.filter(c=>!seen.has(c.task)).map(c=>c.task)
  const unscored=[...seen].filter(t=>!saved?.cases.some(r=>r.task===t))
  if(unscored.some(t=>!reasons[t]))return null
  return {dir,missing,unscored,reasons,saved}
}
