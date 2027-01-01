import {readFileSync,createReadStream} from 'node:fs'
import {createHash} from 'node:crypto'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {snapshot,suites,root} from './prompt-snapshot.mjs'

const cohort={minicpm5:'7a8d05af1f65',bugiovision:'b4948e7615b9',blackboxtoolcall:'73520c7037d5',
  sagui:'5d95a5c324ea',verotoolcall:'afe928ca2881',iteracoder:'c9e950081291'}
export const version=snapshot.slice(0,12)
export const records=root+'/records'
export const end=Date.parse('2027-01-04T23:39:00-05:00')
export const blocked=(stop,now=Date.now())=>stop||now>=end
export function planFor(original,saved,pin=snapshot){
  const selected=original.filter(p=>Object.hasOwn(cohort,p.key))
  if(selected.map(p=>p.key).join()!==Object.keys(cohort).join()||
     selected.some(p=>!['partial','finished'].includes(p.status)))throw Error('Baseline plan mismatch')
  if(saved){
    if(saved.length!==selected.length||saved.some((p,i)=>p.key!==selected[i].key||
      p.snapshot!==pin||p.continuation))throw Error('Foreign candidate plan')
    return saved
  }
  return selected.map(({key,tools})=>({key,tools,status:'queued',snapshot:pin}))
}
export function baseline(model){
  if(!Object.hasOwn(cohort,model))throw Error('Not a comparison model')
  const v=['minicpm5','bugiovision'].includes(model)?'eec26ed0e7e7':'3bd745f68590'
  const card=JSON.parse(readFileSync('results/local/'+v+'/'+model+'-'+cohort[model]+'/scorecard.json'))
  if(card.version!==v||card.model!==model||!card.sha256.startsWith(cohort[model])||
    card.context!==16384||!card.cases.length||card.cases.some(c=>c.suite!==suites.baseline))
    throw Error('Wrong baseline card')
  return card
}
export async function verifyWeights(model,files){
  const card=baseline(model)
  const file=files.find(f=>f.modelKey===model&&f.type==='llm'&&f.format==='gguf')
  if(!file||file.path!==card.filename)throw Error('Weight file mismatch: '+model)
  const hash=createHash('sha256')
  for await(const chunk of createReadStream(join(homedir(),'.lmstudio','models',file.path)))hash.update(chunk)
  if(hash.digest('hex')!==card.sha256)throw Error('Weights changed: '+model)
}
export function checkRow(row,expected=suites.candidate){
  if(row.suite!==expected||row.sourceSnapshot)throw Error('Foreign candidate checkpoint')
}

export function contextOverflow(status,data){
  if(status!==400)return false
  let error=data?.error
  if(typeof error==='string')error={message:error}
  const prefix='Engine protocol predict request returned 400: '
  if(typeof error?.message==='string'&&error.message.startsWith(prefix)){
    try{error=JSON.parse(error.message.slice(prefix.length)).error}catch{return false}
  }
  return error?.type==='exceed_context_size_error'&&error.n_ctx===16384&&
    Number.isSafeInteger(error.n_prompt_tokens)&&error.n_prompt_tokens>error.n_ctx
}

// Only audited interruptions. A fresh subdirectory keeps original evidence intact.
export function interruptedCard(dir){
  const read=name=>readFileSync(dir+'/'+name)
  const digest=name=>createHash('sha256').update(read(name)).digest('hex')
  if(dir.endsWith('/blackboxtoolcall-73520c7037d5')){
    if(digest('turns.jsonl')!=='35c4f1963cdc96c5d4a2e562266c4fbee65014433f639ecce03aebd71636468d'||
       digest('scorecard.json')!=='4d325f3a018ee2b6c5c9efef3ae7259923d762e012dbc588143e10664a388e0d')
      throw Error('Unrecognized BlackBox interruption')
    const card=JSON.parse(read('scorecard.json'))
    if(card.snapshot!==snapshot||card.model!=='blackboxtoolcall'||card.bridge!=='65a85c8a4ebb'||
       card.cases.map(c=>c.task).join()!=='routing,acquire,save')throw Error('Invalid BlackBox prefix')
    card.cases.forEach(checkRow)
    return card
  }
  if(digest('turns.jsonl')!=='568094b741cf2f834ed2a996490683a1d1436b98d176af73ba5763f980088445'||
     digest('scorecard.json')!=='a49db1b401ebaae842b0c8d726d377193134b3bb563e31f188a6fc6b73d5dcde')
    throw Error('Unrecognized interruption')
  const card=JSON.parse(read('scorecard.json'))
  if(card.snapshot!==snapshot||card.model!=='minicpm5'||card.cases.map(c=>c.task).join()!=='routing,acquire')
    throw Error('Invalid partial card')
  card.cases.forEach(checkRow)
  return card
}
