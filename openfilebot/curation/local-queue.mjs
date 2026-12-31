// Windows supervisor for the bounded, device-only music pilot.
import {spawnSync} from 'node:child_process'
import {existsSync,mkdirSync,writeFileSync,unlinkSync,appendFileSync,openSync,closeSync} from 'node:fs'
import {save} from './runtime.mjs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const dir='results/local'
const lock=dir+'/queue.lock'
const log=dir+'/queue.log'
const end=Date.parse('2027-01-04T23:39:00-05:00')
const stopped=()=>existsSync('LOCAL_STOP')||Date.now()>=end
const lms=join(homedir(),'.lmstudio','bin','lms.exe')
const models=['unimerge','verotoolcall','blackboxtoolcall','sagui','bugiovision','iteracoder','dory','majorana1']
const state=(status,model,phase)=>{
  const s={status,model,phase,pid:process.pid,updated:new Date().toISOString()}
  save(dir+'/queue.json',s)
  appendFileSync(log,JSON.stringify(s)+'\n')
}
const getModels=async()=> (await (await fetch('http://127.0.0.1:1234/api/v1/models',{redirect:'error'})).json()).models
mkdirSync(dir,{recursive:true})
writeFileSync(lock,String(process.pid),{flag:'wx'})
const fd=openSync(log,'a')
const run=(bin,args)=>spawnSync(bin,args,{windowsHide:true,stdio:['ignore',fd,fd]}).status===0
try{
  const unavailable=new Set()
  for(const phase of ['routing','adaptive']){
    for(const model of models){
      if(stopped())break
      if(unavailable.has(model))continue
      const key='eval-'+model
      const info=(await getModels()).find(m=>m.key===model)
      if(!info?.capabilities?.trained_for_tool_use){state('unsupported',model,phase);continue}
      state('loading',model,phase)
      if(!info.loaded_instances.some(i=>i.id===key)&&
          !run(lms,['load',model,'-c','16384','--identifier',key,'--ttl','1800','-y'])){
        state('load-error',model,phase);unavailable.add(model);continue
      }
      try{
        if(stopped())break
        state('running',model,phase)
        const ok=run(process.execPath,['curation/local.mjs',model,...(phase==='routing'?['routing']:[])])
        state(ok?'finished':'unscored-error',model,phase)
        if(!ok)unavailable.add(model)
      }finally{run(lms,['unload',key])}
    }
  }
  state(stopped()?'stopped':unavailable.size?'finished-with-errors':'finished')
}catch(err){state('interrupted');appendFileSync(log,String(err)+'\n');throw err}
finally{closeSync(fd);unlinkSync(lock)}
