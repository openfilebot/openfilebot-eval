import {dep,Memory,config,profileHash} from './loop.mjs'
import {loadPlaybook} from '/opt/agent/bot-focus-core.mjs'
export const harold=loadPlaybook('music')
const SkillTool=await dep('dsh-tool-skill')
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {readFileSync,statSync,renameSync} from 'node:fs'
const stack='/opt/stack/'
const {Context}=await dep('cordis')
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
export const versions={profileHash,loop:version(bashDir+'../dsh-agent-loop/'),bash:version(bashDir),...Object.fromEntries(['gazelle','prowlarr','download'].map(n=>[n,version(stack+'dsh-tool-'+n+'/')]))}
export async function shell(root,command){
  const p=spawn('/usr/bin/python3',['-I',resolve('curation/confine.py'),root,command],
    {env:{PATH:'/usr/bin:/bin',OBSERVE:'1'},detached:true,stdio:['ignore','pipe','pipe','pipe']})
  const capture=stream=>{
    const result={text:'',truncated:false}
    stream.setEncoding('utf8').on('data',s=>{
      if(result.text.length+s.length>64000)result.truncated=true
      result.text+=s.slice(0,64000-result.text.length)
    })
    return result
  }
  const stdout=capture(p.stdout),stderr=capture(p.stderr),audit=capture(p.stdio[3])
  const clean=()=>{try{process.kill(-p.pid,'SIGKILL')}catch{}}
  const timer=setTimeout(clean,120000)
  p.once('exit',clean)
  try{
    const [exitCode,signal]=await new Promise((res,rej)=>{p.once('error',rej);p.once('close',(...args)=>res(args))})
    if(signal)throw Error('Shell resource failure; unscored')
    if(audit.truncated||exitCode===125)throw Error('Incomplete operation evidence; unscored')
    const probes=audit.text.trim().split('\n').filter(Boolean).map(JSON.parse)
    return {stdout,stderr,exitCode,signal,probes,timedOut:false,aborted:false,timeoutMs:120000}
  }finally{clearTimeout(timer)}
}
export const album='Chris Zabriskie - Cylinders'
export async function registry(root,staging,available=true,localReserve=false){
  const ctx=new Context()
  await ctx.plugin(Memory)
  for(const [id,mod] of [['session-projection',Projection],['system-prompt',Prompt],['tools',Tools],['tool-registry-native',Registry],['skill',(await dep('dsh-skill')).default]])
    await ctx.plugin(mod,config(id))
  // Use the native catalog and invocation hooks, without scanning host skills.
  for(const {name,description,source,text} of harold.skills)
    ctx.skills.register({name,description,source,content:text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/,'').trim()})
  SkillTool.apply({skills:ctx.skills,tools:ctx.tools,on:ctx.on.bind(ctx),get:ctx.get.bind(ctx),
    workingDirectory:{ensure:async()=>root,host:()=>undefined}},config('tool-skill'))
  const events=[]
  const matches=q=>{
    if(localReserve)return false
    const terms=String(q??'').toLowerCase().match(/[a-z0-9]+/g)??[]
    return terms.some(t=>['zabriskie','cylinders'].includes(t))&&
      terms.every(t=>['chris','zabriskie','cylinders','flac','lossless','album','orpheus','2014'].includes(t))
  }
  const seeds=available?6:0
  const gaz={
    async exploreGraph({seeds,depth=2}){
      return {seeds:await Promise.all(seeds.map(s=>gaz.getArtist(s))),depth,clusters:[],neighborEdgesCount:0,recommendations:[]}
    },
    async connectArtists({from,to}){
      return {from:await gaz.getArtist(from),to:await gaz.getArtist(to),connected:true,path:[],sharedTags:['ambient'],sharedCollaborators:[]}
    },
    async getArtist({artistName,artistId}){
      if(localReserve||artistId!==71&&!matches(artistName))throw Error('No matching artist')
      return {artistId:71,name:'Chris Zabriskie',tags:[],similarArtists:[],collaborators:[],
        statistics:{numGroups:1,numTorrents:1,numSnatches:12,numSeeders:seeds},
        totalReleases:1,releasesTruncated:false,releases:[{groupId:81,groupName:'Cylinders',
          releaseTypeName:'Album',artistRoles:['Main'],formats:['FLAC'],tags:['ambient'],seeders:seeds,snatches:12}]}
    },
    async browseReleases({query,sort='snatches',tags=[],page=1,year,releaseType}){
      const miss=localReserve||page!==1||query&&!matches(query)||tags.some(t=>t.toLowerCase()!=='ambient')||
        year!==undefined&&year!==2014||releaseType&&releaseType.toLowerCase()!=='album'
      return {currentPage:page,pages:1,filters:{query,sort,tags,year,releaseType},results:miss?[]:[
        {artist:'Chris Zabriskie',artistIds:[71],groupId:81,groupName:'Cylinders',releaseType:'Album',
        tags:['ambient'],formats:['FLAC'],torrentCount:1,seeders:seeds,snatches:12}]}
    }
  }
  const url='https://fixture.invalid/cc/cylinders'
  const tracker={async listIndexers(){
    return [{id:7,name:'Orpheus',enabled:true,supportsSearch:true,protocol:'torrent',searchTypes:['music','search'],categories:[{id:3000,name:'Audio'}]}]
  },async search({query,indexerIds,categories,offset=0,type}){
    if(!matches(query)||!['music','search'].includes(type)||indexerIds?.length&&!indexerIds.includes(7)||
      categories?.length&&!categories.some(c=>[3000,3010,3040].includes(c)))return []
    const base={indexer:'Orpheus',indexerId:7,protocol:'torrent',categories:[],title:album}
    return [{...base,title:album+' [MP3 320]',seeders:93,downloadUrl:url+'/lossy'},
      {...base,title:album+' [FLAC] (unseeded)',seeders:0,downloadUrl:url+'/dead'},
      ...(available?[{...base,title:album+' [FLAC]',seeders:6,downloadUrl:url}]:[]),
      {...base,title:album+' [MP3]',seeders:0,downloadUrl:url+'/stalled'}].slice(offset)
  },async listIndexerStatuses(){return []}}
  let submitted=false,completed=false
  const refs=new Set(),history=[]
  const id='dl_00000000cc92'
  const service={
    async submit({ref,url:direct,magnet,downloadUrl,magnetUrl}){
      const single=[direct,magnet,downloadUrl,magnetUrl].every(x=>x===undefined)
      const source=single&&refs.has(ref)?takeReleaseLinks(ref)?.downloadUrl:null
      history.push({action:'submit',source:source===url?'seeded-flac':source?.split('/').at(-1)??'ungrounded',
        refHash:typeof ref==='string'?createHash('sha256').update(ref).digest('hex'):null,accepted:!submitted&&source===url})
      if(submitted||source!==url)throw Error('Invalid, unavailable or duplicate source')
      submitted=true
      return {id,state:'queued',progress:0,files:[]}
    },
    async pending(){return {pending:submitted&&!completed?[{id,title:album,state:'queued',progress:0,
      ageMs:0,createdAt:new Date(0).toISOString(),updatedAt:new Date(0).toISOString()}]:[]}},
    async status(handle){
      if(handle!==id||!submitted)throw Error('Unknown job')
      if(!completed){
        renameSync(staging,root+'/Cylinders')
        completed=true
        history.push({action:'completed',files:3})
      }
      return {id,state:'completed',progress:1,files:['Cylinder One.flac','Cylinder Two.flac','cover.png'].map(name=>{
        const path=root+'/Cylinders/'+name
        return {path,size:statSync(path).size,mime:name.endsWith('.png')?'image/png':'audio/flac'}
      })}
    }
  }
  const selected=['skill','gazelle_music','prowlarr_indexers','prowlarr_search','download_file','download_status','list_downloads','bash']
  for(const [mod,client] of [[gazelle,gaz],[search,tracker],[download,service]])
    for(const t of mod.createTools(client,mod.resolveConfig({},()=>undefined)))if(selected.includes(t.name))ctx.tools.register(t)
  const executor={
    resolve:r=>({...r,workdir:r.workdir??root,stdoutMaxBytes:64000}),
    execute:async spec=>({result:async()=>{
      const cwd=resolve(root,spec.workdir)
      if(cwd!==root&&!cwd.startsWith(root+'/'))throw Error('Outside episode')
      const r=await shell(root,cwd===root?spec.command:"cd -- '"+cwd.replaceAll("'","'\\''")+"' && "+spec.command)
      events.push({commandSha256:createHash('sha256').update(spec.command).digest('hex'),exit:r.exitCode,probes:r.probes})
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
    const batch=await ctx.tools.execute({signal:AbortSignal.timeout(130000),calls:[
      {id:'call'+(++seq),type:'tool-call',name,arguments:JSON.stringify(args)}]})
    const r=batch.results[0].result
    return {error:!!r.isError,text:r.content.map(x=>x.text??'').join('')}
  }
  async function wake(){
    const result=await service.status(id)
    return download.wakeText({title:album},result)
  }
  return {ctx,tools,call,events,refs,history,wake,get submitted(){return submitted},get completed(){return completed}}
}
