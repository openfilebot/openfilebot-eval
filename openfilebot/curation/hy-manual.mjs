// Explicit operator launch only. The local-model queue must remain stopped.
import {existsSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {runVerified,identity,harold,until} from './hy.mjs'
import {aggregate} from './hy-once.mjs'
const repo='/repo/openfilebot/'
const blocked=()=>!existsSync(repo+'LOCAL_STOP')||!existsSync(repo+'CAMPAIGN_STOP')||
  existsSync(repo+'results/local/queue.lock')||existsSync('HY_STOP')||Date.now()>=until
const ready=JSON.parse(readFileSync('verified.json','utf8'))
const mode=process.argv[2]
if(process.argv.length!==3||!['--check','--run-once'].includes(mode)||blocked()||
   !existsSync('CAMPAIGN_STOP')||['armed','spent','results','staging-stop.saved'].some(p=>existsSync(p))||
   identity.native!=='6cffa9f55150ef11'||identity.suite!=='steps-dev-9092cf488b4ab1b0'||
   Object.keys(identity).some(k=>identity[k]!==ready[k])||
   ready.persona!==createHash('sha256').update(harold.soul).digest('hex'))
  throw Error('Manual run unavailable: check offline verification, stops and prior use')
if(mode==='--check')console.log('Ready for operator launch: '+identity.model+' '+identity.native)
else{
  writeFileSync('spent',identity.snapshot,{flag:'wx',mode:0o600})
  renameSync('CAMPAIGN_STOP','staging-stop.saved')
  try{
    const report=await runVerified('results',()=>blocked()||existsSync('CAMPAIGN_STOP'))
    console.log(JSON.stringify(aggregate(report)))
  }catch{
    console.error('Manual benchmark interrupted. No automatic retry.')
    process.exitCode=1
  }
}
