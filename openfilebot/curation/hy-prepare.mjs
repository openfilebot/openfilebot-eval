// Stage Git inputs in a new WSLC directory, never in the original campaign.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {evaluator} from './prompt-snapshot.mjs'
import {stageMusic} from './stage-music.mjs'
const music=process.argv[2]
const manual=process.argv.length===4&&process.argv[3]==='--manual'
if((!manual&&process.argv.length!==3)||!/^[a-f0-9]{40}$/.test(music))throw Error('Supply frozen music commit SHA')
const controls='427e8f99ec7b21fa9cfee12579577e64fa5c38f8'
const files={}
const git=(repo,revision,path)=>execFileSync('git',['-C',repo,'show',revision+':'+path])
for(const name of 'local.mjs music.json music.mjs capabilities.mjs interpret.mjs coverage.mjs reserve.mjs reliability.mjs loop.mjs native.mjs native-tools.mjs native-audio.py confine.py mp3.py openrouter.mjs package.json package-lock.json runtime.mjs transport.mjs'.split(' '))
  files['curation/'+name]=git('.',evaluator,'openfilebot/curation/'+name)
for(const name of ['steps.mjs','steps.test.mjs'])files['curation/'+name]=git('.',controls,'openfilebot/curation/'+name)
stageMusic(files,music)
for(const name of ['hy.mjs','hy.test.mjs','hy-once.mjs','turn-summary.mjs'])files['curation/'+name]=Buffer.from(readFileSync('curation/'+name,'utf8').replaceAll('\r\n','\n'))
if(manual){
  files['curation/hy-manual.mjs']=Buffer.from(readFileSync('curation/hy-manual.mjs','utf8').replaceAll('\r\n','\n'))
  files['curation/hy.mjs']=Buffer.concat([files['curation/hy.mjs'],Buffer.from('\nexport {runVerified,identity,harold,until}\n')])
}
const hashes=Object.fromEntries(Object.entries(files).map(([p,b])=>[p,createHash('sha256').update(b).digest('hex')]))
const digest=createHash('sha256').update(JSON.stringify(hashes)).digest('hex')
const dir='/data/ofb-hy-'+digest.slice(0,12)
files['snapshot.json']=Buffer.from(JSON.stringify({dir,digest,music,evaluator,controls,hashes}))
const stage=async(dir,entries)=>{
  const fs=await import('node:fs')
  const {dirname}=await import('node:path')
  if(!fs.existsSync(dir)){
    fs.mkdirSync(dir,{mode:0o700})
    fs.writeFileSync(dir+'/CAMPAIGN_STOP','',{flag:'wx'})
  }
  if(!fs.existsSync(dir+'/CAMPAIGN_STOP')||fs.existsSync(dir+'/results'))throw Error('Refusing active or previously used directory')
  for(const [name,base64] of entries){
    const path=dir+'/'+name,bytes=Buffer.from(base64,'base64')
    fs.mkdirSync(dirname(path),{recursive:true})
    if(!fs.existsSync(path))fs.writeFileSync(path,bytes,{flag:'wx'})
    if(!fs.readFileSync(path).equals(bytes))throw Error('Staged file differs: '+name)
  }
}
const run=(cwd,args,input)=>execFileSync('wslc.exe',['exec',...(input?['-i']:[]),'-w',cwd,'openfilebot-eval-dev',...args],{input,encoding:'utf8',stdio:['pipe','pipe','inherit']})
const entries=Object.entries(files).map(([p,b])=>[p,b.toString('base64')])
run('/repo/openfilebot',['node','--input-type=module'],'await ('+stage.toString()+')('+JSON.stringify(dir)+','+JSON.stringify(entries)+')')
console.log(dir)
run(dir+'/curation',['node','-e',"if(!require('fs').existsSync('node_modules'))require('child_process').execFileSync('npm',['ci','--offline','--ignore-scripts','--no-audit','--no-fund'])"])
console.log(run(dir,['node','curation/hy.mjs','--status']))
