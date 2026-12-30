// Independent of the provider client. Read only checkpoint metadata.
import {existsSync,readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {scoreDir} from './run.mjs'
import {allCases,cost,outputLimit} from './adaptive.mjs'
import {halt} from '../week.mjs'
const read=p=>existsSync(p)?JSON.parse(readFileSync(p,'utf8')):null
export function observe(dir=scoreDir,root='results'){
  const ledger=read(root+'/api-requests.json')??{used:0,limit:36}
  const screen=read(dir+'/screening.json')
  const active=existsSync(root+'/api.lock')
  const tokens=outputLimit-(ledger.outputUsed??ledger.used*384)
  const room=Math.min(ledger.limit-ledger.used,Math.floor(tokens/384))
  const rows=allCases.flatMap(id=>{
    const r=read(dir+'/'+id+'.json')
    return r?[{id,at:r.at,pass:r.pass,reason:r.reason,turns:r.turns,
      tools:r.trace.map(t=>t.name),errors:r.trace.filter(t=>t.result?.error).length,
      failedChecks:r.failedChecks}]:[]
  })
  const workflow=rows.find(r=>r.id==='workflow')
  const live=active&&screen?.status==='running'
  const listener=workflow?(workflow.pass?'passed':'failed'):
    live&&screen.next?.id==='workflow'?'in progress':
    screen?.skipped?.includes('workflow')?'screened out':
    room<cost('workflow')?'insufficient reservation':'not tested'
  return {dir,active,status:screen?.status??'waiting',requests:ledger.used,tokensRemaining:tokens,
    room,listener,next:live?screen.next?.id:undefined,interruption:screen?.interruption,
    tested:rows.length,passed:rows.filter(r=>r.pass).length,latest:rows.toSorted((a,b)=>b.at.localeCompare(a.at))[0]?.id,
    cases:rows}
}
if(import.meta.main){
  let last
  do{
    const state=observe(),line=JSON.stringify(state)
    if(line!==last)console.log(line)
    last=line
    if(!process.argv.includes('--watch')||halt()||(!state.active&&state.status!=='waiting'))break
    await wait(2000)
  }while(true)
}
