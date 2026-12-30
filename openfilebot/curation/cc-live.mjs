// Opt-in, installed WSLC plugins only. No tracker downloads, wallet or publication.
import {Context} from '@deepseek-ai/cordis'
import {SessionDataService} from '@deepseek-ai/dsh-session-data'
import Projection from '@deepseek-ai/dsh-session-projection'
import Prompt from '@deepseek-ai/dsh-system-prompt'
import * as Registry from '@deepseek-ai/dsh-tool-registry-native'
import Tools from '@deepseek-ai/dsh-tools'
import * as search from '../dsh-tool-prowlarr/lib/index.js'
import * as geo from '../dsh-geo/lib/index.js'
import * as gazelle from './lib/index.js'
import {readFileSync} from 'node:fs'
class Memory extends SessionDataService {}
const ctx=new Context()
for(const plugin of [Memory,Projection,Prompt,Tools,Registry])await ctx.plugin(plugin)
const log=x=>process.stdout.write(JSON.stringify(x)+'\n')
console.log=console.warn=console.error=()=>{}
let n=0
async function call(name,args){
  if(!['prowlarr_indexers','prowlarr_search','geo_graph','gazelle_music'].includes(name))throw Error('Read-only probe')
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
  const matches=[...listing.matchAll(/^- #(\d+) Orpheus [^\w\s]+ torrent, enabled(?:, private)?; search types: .*\bmusic\b/gim)]
  const id=matches.length===1?matches[0][1]:null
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
const selected=process.argv.slice(2)
if(!selected.length||selected.some(x=>!['prowlarr','relay','graph'].includes(x)))throw Error('Read only: select prowlarr, relay or graph')
const timer=setInterval(()=>{},1000)
try{
  for(const [stage,fn] of Object.entries({prowlarr,relay,graph})){
    if(!selected.includes(stage))continue
    try{await fn()}catch(e){log({stage,failed:true,kind:e.name,code:e.code?.toString().match(/^[A-Z_]+$/)?.[0]});process.exitCode=1}
  }
}finally{clearInterval(timer)}
