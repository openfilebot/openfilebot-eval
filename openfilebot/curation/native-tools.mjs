import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
import {readFileSync,statSync,renameSync} from 'node:fs'
const stack='/opt/stack/'
const load=createRequire(stack+'dsh-tool-gazelle/package.json')
const dep=name=>import(pathToFileURL(load.resolve('@deepseek-ai/'+name)))
const {Context}=await dep('cordis')
const {SessionDataService}=await dep('dsh-session-data')
const {default:Projection}=await dep('dsh-session-projection')
const {default:Prompt}=await dep('dsh-system-prompt')
const Registry=await dep('dsh-tool-registry-native')
const {default:Tools}=await dep('dsh-tools')
const plugin=name=>import(stack+'dsh-tool-'+name+'/lib/index.js')
const [gazelle,search,download]=await Promise.all(['gazelle','prowlarr','download'].map(plugin))
const {takeReleaseLinks}=await import(stack+'dsh-tool-prowlarr/lib/links.js')
const bashDir='/usr/local/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-tool-bash/'
const bash=await import(bashDir+'lib/index.js')
const version=path=>JSON.parse(readFileSync(path+'package.json')).version
export const versions={bash:version(bashDir),...Object.fromEntries(['gazelle','prowlarr','download'].map(n=>[n,version(stack+'dsh-tool-'+n+'/')]))}
export async function shell(root,command){
  const p=spawn('/usr/bin/python3',['-I',resolve('curation/confine.py'),root,command],
    {env:{PATH:'/usr/bin:/bin'},detached:true,stdio:['ignore','pipe','pipe']})
  const capture=stream=>{
    const result={text:'',truncated:false}
    stream.setEncoding('utf8').on('data',s=>{
      if(result.text.length+s.length>64000)result.truncated=true
      result.text+=s.slice(0,64000-result.text.length)
    })
    return result
  }
  const stdout=capture(p.stdout),stderr=capture(p.stderr)
  const clean=()=>{try{process.kill(-p.pid,'SIGKILL')}catch{}}
  const timer=setTimeout(clean,120000)
  p.once('exit',clean)
  try{
    const [exitCode,signal]=await new Promise((res,rej)=>{p.once('error',rej);p.once('close',(...args)=>res(args))})
    if(signal)throw Error('Shell resource failure; unscored')
    return {stdout,stderr,exitCode,signal,timedOut:false,aborted:false,timeoutMs:120000}
  }finally{clearTimeout(timer)}
}
export const album='Chris Zabriskie - Cylinders'
export async function registry(root,staging){
  class Memory extends SessionDataService {}
  const ctx=new Context()
  for(const mod of [Memory,Projection,Prompt,Tools,Registry])await ctx.plugin(mod)
  const events=[]
  const matches=q=>/cylinders|zabriskie/i.test(q??'')
  const gaz={
    async getArtist({artistName,artistId}){
      if(artistId!==71&&!matches(artistName))throw Error('No matching artist')
      return {artistId:71,name:'Chris Zabriskie',tags:[],similarArtists:[],collaborators:[],
        statistics:{numGroups:1,numTorrents:1,numSnatches:12,numSeeders:6},
        totalReleases:1,releasesTruncated:false,releases:[{groupId:81,groupName:'Cylinders',
          releaseTypeName:'Album',artistRoles:['Main'],formats:['FLAC'],tags:['ambient'],seeders:6,snatches:12}]}
    },
    async browseReleases({query,sort='snatches',tags=[]}){
      return {currentPage:1,pages:1,filters:{query,sort,tags},results:query&&!matches(query)?[]:[
        {artist:'Chris Zabriskie',artistIds:[71],groupId:81,groupName:'Cylinders',releaseType:'Album',
        tags:['ambient'],formats:['FLAC'],torrentCount:1,seeders:6,snatches:12}]}
    }
  }
  const url='https://fixture.invalid/cc/cylinders'
  const tracker={async search({query}){
    if(!matches(query))return []
    const base={indexer:'Orpheus',indexerId:7,protocol:'torrent',categories:[],title:album}
    return [{...base,title:album+' [FLAC]',seeders:6,downloadUrl:url},
      {...base,title:album+' [MP3]',seeders:0,downloadUrl:url+'/stalled'}]
  },async listIndexerStatuses(){return []}}
  let submitted=false,completed=false
  const id='job_cc92'
  const service={
    async submit({ref}){
      if(submitted||!ref||takeReleaseLinks(ref)?.downloadUrl!==url)throw Error('Invalid, unavailable or duplicate source')
      submitted=true
      return {id,state:'queued',progress:0,files:[]}
    },
    async pending(){return {pending:[]}},
    async status(handle){
      if(handle!==id||!submitted)throw Error('Unknown job')
      if(!completed){
        renameSync(staging,root+'/Cylinders')
        completed=true
      }
      return {id,state:'completed',progress:1,files:['Cylinder One.flac','Cylinder Two.flac','cover.png'].map(name=>{
        const path=root+'/Cylinders/'+name
        return {path,size:statSync(path).size,mime:name.endsWith('.png')?'image/png':'audio/flac'}
      })}
    }
  }
  const selected=['gazelle_music','prowlarr_search','download_file','download_status','bash']
  for(const [mod,client] of [[gazelle,gaz],[search,tracker],[download,service]])
    for(const t of mod.createTools(client,mod.resolveConfig({},()=>undefined)))if(selected.includes(t.name))ctx.tools.register(t)
  const executor={
    resolve:r=>({...r,workdir:r.workdir??root,stdoutMaxBytes:64000}),
    execute:async spec=>({result:async()=>{
      const cwd=resolve(root,spec.workdir)
      if(cwd!==root&&!cwd.startsWith(root+'/'))throw Error('Outside episode')
      const r=await shell(root,cwd===root?spec.command:"cd -- '"+cwd.replaceAll("'","'\\''")+"' && "+spec.command)
      events.push({exit:r.exitCode})
      return r
    }})
  }
  bash.apply({tools:ctx.tools,systemPrompt:ctx.systemPrompt,shell:executor,shellEnv:{collect:()=>({})},
    workingDirectory:{ensure:async()=>root},get:ctx.get.bind(ctx),inject:ctx.inject.bind(ctx)},{enableRunInBackground:false})
  const tools=selected.map(name=>{
    const t=ctx.tools.get(name)
    if(t?.name!==name||!t.description||!t.parameters?.properties)throw Error('Missing native definition: '+name)
    return {type:'function',function:{name,description:t.description,parameters:t.parameters}}
  })
  let seq=0
  async function call(name,args){
    if(!selected.includes(name))throw Error('Tool not registered')
    if(name==='gazelle_music'&&(args.view==='graph'||args.connectTo!==undefined||args.depth!==undefined))
      throw Error('Unsupported graph fixture; unscored')
    const batch=await ctx.tools.execute({signal:AbortSignal.timeout(130000),calls:[
      {id:'call'+(++seq),type:'tool-call',name,arguments:JSON.stringify(args)}]})
    const r=batch.results[0].result
    return {error:!!r.isError,text:r.content.map(x=>x.text??'').join('')}
  }
  return {tools,call,events,get submitted(){return submitted},get completed(){return completed}}
}
