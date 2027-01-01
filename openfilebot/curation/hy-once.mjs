// Non-secret admission only. Run inside an operator-owned, isolated snapshot.
import {lstatSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

export const cutoff=Date.parse('2027-01-04T23:39:00-05:00')
const model='tencent/hy4.1-flash'
export function admission(dir,repo,digest,clock=Date.now){
  if(!/^[a-f0-9]{64}$/.test(digest))throw Error('Invalid snapshot')
  const marker=join(dir,'spent')
  const matches=(path,value)=>{
    try{
      const s=lstatSync(path)
      return s.isFile()&&s.size===value.length&&readFileSync(path,'utf8')===value
    }catch{return false}
  }
  const absent=path=>{
    try{lstatSync(path);return false}catch(e){return e.code==='ENOENT'}
  }
  const signal=join(repo,'results','hy-ready-'+digest)
  const clear=()=>clock()<cutoff&&absent(join(dir,'CAMPAIGN_STOP'))&&
    absent(join(repo,'LOCAL_STOP'))&&absent(join(repo,'results/local/queue.lock'))&&
    matches(join(repo,'CAMPAIGN_STOP'),'')&&matches(join(dir,'armed'),digest)&&
    matches(signal,'local-complete:'+digest)
  return {
    stopped:()=>!clear()||!matches(marker,digest),
    claim(){
      if(!clear()||!absent(join(dir,'results')))throw Error('Not ready for one-shot benchmark')
      writeFileSync(marker,digest,{flag:'wx',mode:0o600})
      if(!clear())throw Error('Cancelled')
    }
  }
}

export function aggregate(report){
  const out={model}
  for(const [group,total] of [['steps',11],['workflow',7]]){
    const {tested,passed,interrupted}=report[group]
    if(![tested,passed,interrupted].every(n=>Number.isSafeInteger(n)&&n>=0)||
       tested+interrupted!==total||passed>tested)throw Error('Invalid totals')
    out[group]={tested,passed,interrupted,total}
  }
  return out
}

if(import.meta.main){
  try{
    const dir=process.cwd()
    const {digest}=JSON.parse(readFileSync('snapshot.json','utf8'))
    if(process.argv.length!==2||dir!=='/data/ofb-hy-'+digest.slice(0,12))throw Error()
    const gate=admission(dir,'/repo/openfilebot',digest)
    const {oneShot}=await import('./hy.mjs')
    const totals=JSON.stringify(aggregate(await oneShot(gate)))
    writeFileSync('aggregate.json',totals,{flag:'wx',mode:0o600})
    console.log(totals)
  }catch{
    console.error('HY one-shot blocked or interrupted. No automatic retry.')
    process.exitCode=1
  }
}
