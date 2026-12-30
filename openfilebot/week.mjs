import {spawn,execFileSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync,unlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createInterface} from 'node:readline'
import {setTimeout as sleep} from 'node:timers/promises'
import {stems} from './media/gold.mjs'
export const deadline=Date.parse('2027-01-06T15:00:00-05:00')
export const halt=()=>existsSync('CAMPAIGN_STOP')||Date.now()>=deadline
const files=['gold.mjs','personas.mjs','worker.mjs','episode.mjs','audio.py','grid.mjs']
export const suite=createHash('sha256').update(files.map(f=>readFileSync('media/'+f,'utf8').replaceAll('\r\n','\n')).join('\n')).digest('hex').slice(0,16)
export const dir='results/media-'+suite
const container='haven-mausbot',tmp='/tmp/ofbeval-'+suite
const log=(...a)=>console.log(new Date().toISOString(),...a)
const cmd=(...args)=>execFileSync('wslc.exe',args,{encoding:'utf8',timeout:120000}).trim()
export function save(p,data){
  writeFileSync(p+'.tmp',JSON.stringify(data)+'\n')
  renameSync(p+'.tmp',p)
}
export function prepare(){
  mkdirSync(dir,{recursive:true})
  if(cmd('exec',container,'dsh','--version')!=='0.4.1-alpha.1')throw Error('DSH version mismatch')
  cmd('exec',container,'mkdir','-p',tmp)
  for(const f of files)cmd('cp','media/'+f,container+':'+tmp+'/')
  log(suite,cmd('exec','-w',tmp,container,'node','worker.mjs','--test'))
}
export function bridge(script='worker.mjs',workdir=tmp){
  const stdio=['pipe','pipe','inherit']
  const child=process.platform==='linux'
    ?spawn(process.execPath,[script],{cwd:workdir,stdio,env:{PATH:process.env.PATH,LANG:'C.UTF-8'}})
    :spawn('wslc.exe',['exec','-i','-w',workdir,container,'node',script],{stdio})
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
  child.stdin.on('error',()=>{})
  return {end:()=>child.stdin.end(),async ask(input){
    child.stdin.write(JSON.stringify(input)+'\n')
    let timer
    try{
      const line=await Promise.race([lines.next(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('WSLC timeout')),60000)})])
      if(line.done)throw Error('WSLC disconnected')
      return JSON.parse(line.value)
    }finally{clearTimeout(timer)}
  }}
}
async function grid(){
  const ids=stems.map(s=>s.id)
  const tests=[]
  for(const fade of [1,.75,1.25,.74,1.26,.5,1.5,.25,2]){
    for(const x of ids)for(const y of ids)for(const z of ids)
      if(new Set([x,y,z]).size===3)tests.push({ids:[x,y,z],fade})
  }
  const sub=dir+'/audio'
  mkdirSync(sub,{recursive:true})
  const worker=bridge('grid.mjs')
  let completed=0,failed=0
  try{
    for(const test of tests){
      if(halt())break
      const path=sub+'/'+test.ids.join('-')+'-'+test.fade+'.json'
      let row
      if(existsSync(path))row=JSON.parse(readFileSync(path))
      else{row=await worker.ask(test);save(path,row)}
      completed++
      if(row.mismatch){failed++;log('Disagreement',path)}
      if(completed%25===0||completed===1)log({completed,failed,total:tests.length})
      save(dir+'/progress.json',{suite,completed,failed,total:tests.length,updated:new Date(),deadline})
    }
  }finally{worker.end()}
  log('Grid checkpoint',{completed,failed})
}
if(import.meta.main){
  mkdirSync('results',{recursive:true})
  if(process.argv.includes('--test'))prepare()
  else{
    const lock='results/week.pid'
    if(existsSync(lock)){
      try{process.kill(Number(readFileSync(lock)),0);throw Error('Campaign active')}
      catch(e){if(e.code!=='ESRCH')throw e;unlinkSync(lock)}
    }
    writeFileSync(lock,String(process.pid),{flag:'wx'})
    try{
      while(!halt()){
        try{prepare();await grid();break}
        catch(e){log(e.message.slice(-300));await sleep(60000)}
      }
    }finally{unlinkSync(lock)}
  }
}
