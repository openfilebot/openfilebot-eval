import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const load=createRequire('/usr/local/lib/node_modules/@deepseek-ai/dsh/package.json')
export const dep=name=>import(pathToFileURL(load.resolve('@deepseek-ai/'+name)))
const dump=spawnSync('/usr/local/bin/dsh',['--profile','acp-music','--dump-config'],{
  encoding:'utf8',env:{PATH:'/usr/local/bin:/usr/bin:/bin',DSH_HOME:'/opt/dsh-skel',HOME:'/tmp',DSH_TELEMETRY_DISABLED:'1'}})
if(dump.status!==0)throw Error('Music profile unavailable; unscored')
// Read declarations, never evaluate !!js or activate unrelated services.
const profile=load('yaml').parse(dump.stdout,{logLevel:'silent'})
export const profileHash=createHash('sha256').update(dump.stdout).digest('hex')
export function config(id){
  const p=profile.find(x=>x.id===id)
  const expected=['tool-gazelle','tool-download','tool-prowlarr'].includes(id)?'dsh-'+id:'@deepseek-ai/dsh-'+id
  if(!p||p.name!==expected||p.disabled===true)throw Error('Unexpected profile plugin '+id)
  return p.config??{}
}
for(const id of ['tool-gazelle','tool-download','tool-prowlarr','tool-bash','acp'])config(id)
const {ArraySessionData,SessionDataService}=await dep('dsh-session-data')
const {checkSessionLog}=await dep('dsh-session')
const {LlmAdapter,createUserMessage}=await dep('dsh-llm')
export class Memory extends SessionDataService {
  async createData(header){
    return new ArraySessionData(checkSessionLog(header.id,header,[],0,'snapshot'),this)
  }
}
export async function drive(ctx,root,system,prompt,model,respond){
  for(const n of ['session-store','agent','llm','agent-loop'])
    await ctx.plugin((await dep('dsh-'+n)).default,n==='session-store'?{}:config(n))
  ctx.systemPrompt.section({name:'music',text:system,order:1,interpolate:false})
  let error,final
  class Adapter extends LlmAdapter {
    async *stream(req){
      try{
        if(error)throw error
        const {content,tool_calls}=await respond(req)
        const blocks=[]
        if(content)blocks.push({type:'text',text:content})
        for(const t of tool_calls??[])blocks.push({type:'tool-call',id:t.id,...t.function})
        for(const [index,block] of blocks.entries()){
          yield {type:'block-start',index,blockType:block.type}
          yield block.type==='text'?{type:'text-delta',index,text:block.text}:
            {type:'tool-call-delta',index,id:block.id,name:block.name,argumentsDelta:block.arguments}
          yield {type:'block-end',index,block}
        }
        if(!tool_calls?.length)final=content
        yield {type:'finish',reason:{kind:tool_calls?.length?'tool-calls':'stop'}}
      }catch(e){error=e;throw e}
    }
  }
  ctx.llm.registerAdapter(['controlled'],new Adapter())
  const handle=await ctx.agents.create({meta:{cwd:root},agentOptions:{provider:'controlled',model}})
  try{
    const a=handle.agent
    a.followup(createUserMessage({source:{kind:'user'},content:[{type:'text',text:prompt}]}))
    await a.whenIdle()
    if(error)throw error
    if(final===undefined)throw Error('DSH loop stopped without final answer; unscored')
    return final
  }finally{await handle.dispose()}
}
