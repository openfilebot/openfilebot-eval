// Run from the deployed plugin directory via stdin. No tracker data persisted.
import {Context} from '@deepseek-ai/cordis'
import {SessionDataService} from '@deepseek-ai/dsh-session-data'
import Projection from '@deepseek-ai/dsh-session-projection'
import Prompt from '@deepseek-ai/dsh-system-prompt'
import * as Registry from '@deepseek-ai/dsh-tool-registry-native'
import Tools from '@deepseek-ai/dsh-tools'
import * as Gazelle from './lib/index.js'
class Memory extends SessionDataService {}
const ctx=new Context()
for(const plugin of [Memory,Projection,Prompt,Tools,Registry])await ctx.plugin(plugin)
const fork=await ctx.plugin(Gazelle,{prowlarrDbPath:'/data/prowlarr/prowlarr.db',prowlarrIndexerName:'Orpheus',graphDbPath:':memory:',timeoutMs:15000})
const artists=[['Kevin MacLeod','Carefree','Monkeys Spinning Monkeys'],['Chris Zabriskie','Cylinder Five','Cylinders'],['Scott Buckley','Undertow']]
const calls=artists.flatMap(([artist,...titles])=>[{artist},{artist,view:'discography',limit:10,releasesOnly:true},
  ...titles.map(title=>({view:'browse',query:artist+' '+title,limit:3}))])
const keepAlive=setInterval(()=>{},1000)
try{
  for(const [i,args] of calls.entries()){
    if(i<4&&process.argv.includes('--additional'))continue
    const artist=artists.find(([name])=>args.artist===name||args.query?.startsWith(name+' '))[0]
    const batch=await ctx.tools.execute({signal:AbortSignal.timeout(25000),calls:[{type:'tool-call',id:'cc'+i,name:'gazelle_music',arguments:JSON.stringify(args)}]})
    const r=batch.results[0].result,s=r.content.map(x=>x.text??'').join('')
    console.log(JSON.stringify({i,error:r.isError,chars:s.length,code:s.match(/GAZELLE_[A-Z_]+/)?.[0],
      view:args.view??'summary',artist,empty:/No (music )?releases matched/i.test(s),rows:(s.match(/groupId:/g)??[]).length,
      truncated:/showing \d+ of/i.test(s),seeders:/seeders:/i.test(s),duration:/duration|seconds/i.test(s),
      license:/creative commons|CC BY/i.test(s),energy:/energy:/i.test(s)}))
  }
}finally{clearInterval(keepAlive);await fork.dispose()}
