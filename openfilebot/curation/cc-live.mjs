// Opt-in, installed WSLC plugins only. No tracker downloads, wallet or publication.
import {Context} from '@deepseek-ai/cordis'
import {SessionDataService} from '@deepseek-ai/dsh-session-data'
import Projection from '@deepseek-ai/dsh-session-projection'
import Prompt from '@deepseek-ai/dsh-system-prompt'
import * as Registry from '@deepseek-ai/dsh-tool-registry-native'
import Tools from '@deepseek-ai/dsh-tools'
import * as search from '../dsh-tool-prowlarr/lib/index.js'
import * as download from '../dsh-tool-download/lib/index.js'
import * as geo from '../dsh-geo/lib/index.js'
import * as gazelle from './lib/index.js'
import {readFileSync,realpathSync,mkdtempSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
class Memory extends SessionDataService {}
const ctx=new Context()
for(const plugin of [Memory,Projection,Prompt,Tools,Registry])await ctx.plugin(plugin)
const log=x=>process.stdout.write(JSON.stringify(x)+'\n')
console.log=console.warn=console.error=()=>{}
let n=0
async function call(name,args){
  const batch=await ctx.tools.execute({signal:AbortSignal.timeout(90000),calls:[
    {id:'live'+(++n),type:'tool-call',name,arguments:JSON.stringify(args)}]})
  const r=batch.results[0].result,s=r.content.map(x=>x.text??'').join('')
  if(r.isError){log({name,error:true,code:s.match(/\b(?:PROWLARR|GAZELLE|GEO|DOWNLOAD)_[A-Z_]+\b/)?.[0],
    flags:s.match(/unknown tool|not found|invalid|unsupported|rate limit|timeout|fetch failed|network|missing|requires?|denied|unauthorized|bad request|no tool|\b[45]\d\d\b|not registered|failed to|empty|undefined/gi)?.slice(0,6),
    rateLimited:/429|rate limit/i.test(s)});process.exitCode=1;return ''}
  return s
}
async function prowlarr(){
  const apiKey=readFileSync('/data/prowlarr/config.xml','utf8').match(/<ApiKey>([^<]+)<\/ApiKey>/)?.[1]
  if(!apiKey)throw Error()
  await ctx.plugin(search,{apiKey,baseUrl:'http://127.0.0.1:9696'})
  const listing=await call('prowlarr_indexers',{nameContains:'Orpheus'})
  const id=listing.match(/- #(\d+) Orpheus[^\n]*, enabled/i)?.[1]
  log({indexer:'Orpheus',enabled:!!id,music:/search types:.*music/i.test(listing)})
  if(!id){process.exitCode=1;return}
  for(const query of ['Chris Zabriskie Cylinders','Kevin MacLeod Carefree']){
    const s=await call('prowlarr_search',{indexerIds:[Number(id)],query,type:'music',limit:5})
    if(s)log({query,hits:/^\d+ result/.test(s)?Number.parseInt(s):(/^No results/.test(s)?0:null),
      backedOff:s.includes('backed off'),refs:(s.match(/^   ref: pl_/gm)??[]).length,
      seeders:/seeders: [1-9]/.test(s),truncated:s.includes('truncated from')})
  }
}
async function graph(){
  const fork=await ctx.plugin(gazelle,{prowlarrDbPath:'/data/prowlarr/prowlarr.db',prowlarrIndexerName:'Orpheus',graphDbPath:':memory:'})
  try{
    for(const args of [{artist:'Chris Zabriskie',view:'graph',depth:2},{artist:'Kevin MacLeod',connectTo:'Chris Zabriskie'},{artists:['Kevin MacLeod','Chris Zabriskie']}]){
      const s=await call('gazelle_music',args)
      if(!s)break
      log({gazelle:args.view??(args.connectTo?'connect':'multi'),chars:s.length,ids:(s.match(/id:\d+/g)??[]).length,
        path:/Shortest path/.test(s),recommendations:/recommendations.*\(\d+\)/i.test(s)})
    }
  }finally{await fork.dispose()}
}
async function relay(){
  ctx.provide('credentials',{resolve:async()=>undefined})
  await ctx.plugin(geo,{allowWrites:false,autoPropose:false,x402MaxUsd:0,timeoutMs:15000})
  for(const args of [{view:'spaces',query:'Music'},{view:'search',query:'Kevin MacLeod'}]){
    const s=await call('geo_graph',args)
    if(s)log({geo:args.view,chars:s.length,matchingText:s.toLowerCase().includes(args.query.toLowerCase()),ids:(s.match(/\b[0-9a-f]{32}\b/gi)??[]).length})
  }
}
const master=String.raw`
import json,sys,subprocess as sp,array,math
from mutagen.id3 import ID3,CHAP,CTOC,TIT2,TPE1,APIC,COMM
def run(*args):
    return sp.check_output(['ffmpeg','-nostdin','-v','error',*args])
def decode(path):
    return run('-i',path,'-map','0:a:0','-ar','44100','-ac','2','-f','s16le','-')
titles=['Carefree','Monkeys Spinning Monkeys']
parts=[decode(p) for p in sys.argv[1:]]
assert len(parts)==2 and all(len(p)>176400*60 for p in parts)
ends=[0,len(parts[0]),sum(map(len,parts))]
ms=[round(n/176.4) for n in ends]
out='mix.mp3'
sp.run(['ffmpeg','-v','error','-f','s16le','-ar','44100','-ac','2','-i','-','-c:a','libmp3lame','-b:a','192k',out],input=b''.join(parts),check=True)
tags=ID3(out)
art=run('-f','lavfi','-i','color=c=teal:s=256x256','-frames:v','1','-threads','1','-c:v','png','-f','image2pipe','-')
tags.add(APIC(encoding=3,mime='image/png',type=3,desc='Cover',data=art))
tags.add(TPE1(encoding=3,text=['Kevin MacLeod']))
tags.add(COMM(encoding=3,lang='eng',desc='Credits',text=['Carefree; Monkeys Spinning Monkeys by Kevin MacLeod (incompetech.com), https://creativecommons.org/licenses/by/4.0/ ; concatenated and re-encoded for local testing']))
for i,t in enumerate(titles):
    tags.add(CHAP(element_id=str(i+1),start_time=ms[i],end_time=ms[i+1],start_offset=0xffffffff,end_offset=0xffffffff,sub_frames=[TIT2(encoding=3,text=[t])]))
tags.add(CTOC(element_id='toc',flags=3,child_element_ids=['1','2'],sub_frames=[TIT2(encoding=3,text=['Tracks'])]))
tags.save(out,v2_version=4)
probe=json.loads(sp.check_output(['ffprobe','-v','error','-show_chapters','-show_streams','-of','json',out]))
assert [c['tags']['title'] for c in probe['chapters']]==titles
assert any(s['disposition']['attached_pic'] for s in probe['streams'])
assert ID3(out)['CTOC:toc'].child_element_ids==['1','2']
for i,c in enumerate(probe['chapters']):
    assert [round(float(c[k])*1000) for k in ('start_time','end_time')]==ms[i:i+2]
audio=decode(out)
assert abs(len(audio)-ends[-1])<17640
for i,p in enumerate(parts):
    pos=176400*30
    x=array.array('h',p[pos:pos+176400])
    y=array.array('h',audio[ends[i]+pos:ends[i]+pos+176400])
    assert sum(a*b for a,b in zip(x,y))>.95*math.sqrt(sum(a*a for a in x)*sum(b*b for b in y))
print(json.dumps(dict(chaptersMs=ms,decodedOrder=True,cover=True,orderedToc=True)))
`
async function audio(){
  const dir=mkdtempSync('/tmp/cc-audio-')
  try{
    const config=download.resolveConfig({downloadDir:dir,torrentClients:[],allowedHosts:['incompetech.com'],maxBytes:20000000},()=>undefined)
    const service=download.createService(config)
    for(const t of download.createTools(service,config))ctx.tools.register(t)
    const files=[]
    for(const title of ['Carefree','Monkeys Spinning Monkeys']){
      const url='https://incompetech.com/music/royalty-free/mp3-royaltyfree/'+encodeURIComponent(title)+'.mp3'
      const s=await call('download_file',{url,title})
      const handle=s.match(/^([^:\s]+): /)?.[1]
      const status=handle?await call('download_status',{id:handle}):''
      const file=status.match(/^- (.+?) \([^\n]+, audio\/[^)]+\)/m)?.[1]
      log({title,submitted:!!handle,completed:status.includes(': completed'),file:!!file,
        http:s.match(/\b[45]\d\d\b/)?.[0],state:s.match(/: (\w+) \(/)?.[1]})
      if(file&&realpathSync(file).startsWith(dir+'/'))files.push(realpathSync(file))
    }
    const pending=await call('list_downloads',{})
    log({noPending:pending.startsWith('No pending downloads')})
    if(files.length!==2||!pending.startsWith('No pending downloads'))process.exitCode=1
    if(files.length===2){
      const result=execFileSync('python3',['-c',master,...files],{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','pipe']})
      log(JSON.parse(result))
    }
  }finally{rmSync(dir,{recursive:true,force:true})}
}
const selected=process.argv.slice(2)
if(!selected.length||selected.some(x=>!['prowlarr','relay','graph','audio'].includes(x)))throw Error('Select prowlarr, relay, graph or audio')
const timer=setInterval(()=>{},1000)
try{
  for(const [stage,fn] of Object.entries({prowlarr,relay,graph,audio})){
    if(!selected.includes(stage))continue
    try{await fn()}catch(e){log({stage,failed:true,kind:e.name,code:e.code?.toString().match(/^[A-Z_]+$/)?.[0]});process.exitCode=1}
  }
}finally{clearInterval(timer)}
