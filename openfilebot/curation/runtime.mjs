import {existsSync,writeFileSync,renameSync} from 'node:fs'

const deadline=Date.parse('2027-01-06T15:00:00-05:00')
export const halt=()=>existsSync('CAMPAIGN_STOP')||Date.now()>=deadline
export function save(path,data){
  writeFileSync(path+'.tmp',JSON.stringify(data)+'\n')
  renameSync(path+'.tmp',path)
}

// Request and usage accounting only; no local spending cap.
export function reserve(b,persist){
  if(!Number.isSafeInteger(b.used)||b.used<0||b.used===Number.MAX_SAFE_INTEGER)throw Error('Invalid request ledger')
  b.outputUsed??=0
  b.missingUsage??=0
  b.used++;b.missingUsage++;persist(b)
  let settled=false
  return usage=>{
    if(settled)throw Error('Usage already settled')
    settled=true
    const n=usage?.completion_tokens
    if(Number.isSafeInteger(n)&&n>=0){b.outputUsed+=n;b.missingUsage--;persist(b)}
  }
}
