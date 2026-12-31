// Run via stdin from /opt/stack/dsh-tool-gazelle. The registry and tool definitions
// are installed code. No real client, download service, wallet or filesystem writes.
import assert from 'node:assert/strict'
import {Context} from '@deepseek-ai/cordis'
import {SessionDataService} from '@deepseek-ai/dsh-session-data'
import Projection from '@deepseek-ai/dsh-session-projection'
import Prompt from '@deepseek-ai/dsh-system-prompt'
import * as Registry from '@deepseek-ai/dsh-tool-registry-native'
import Tools from '@deepseek-ai/dsh-tools'
import * as search from '../dsh-tool-prowlarr/lib/index.js'
import {takeReleaseLinks} from '../dsh-tool-prowlarr/lib/links.js'
import * as download from '../dsh-tool-download/lib/index.js'
class Memory extends SessionDataService {}
const ctx=new Context()
for(const plugin of [Memory,Projection,Prompt,Tools,Registry])await ctx.plugin(plugin)
const title='Chris Zabriskie - Cylinders',url='https://fixture.invalid/cc',id='dl_00000000cc92'
let submitted=0,checked=0,n=0
const client={
  async search({query}){
    if(query!==title)return []
    const base={indexer:'Orpheus',indexerId:7,protocol:'torrent',categories:[],title}
    return [{...base,seeders:0,downloadUrl:url+'/dead'},{...base,seeders:3,downloadUrl:url},
      {...base,seeders:9,infoUrl:url+'/listing'}]
  },
  async listIndexerStatuses(){return [{indexerId:7,disabledTill:'2030-01-01T00:00:00Z'}]}
}
const service={
  async submit({ref}){
    assert.equal(takeReleaseLinks(ref)?.downloadUrl,url)
    assert.equal(++submitted,1)
    return {id,state:'queued',progress:0,files:[]}
  },
  async pending(){
    assert.equal(submitted,1)
    const now='2026-01-01T00:00:00Z'
    return {pending:checked?[]:[{id,title,state:'downloading',progress:.4,ageMs:5000,createdAt:now,updatedAt:now}]}
  },
  async status(handle){
    assert.equal(handle,id)
    assert.equal(submitted,1)
    checked++
    return {id,state:'completed',progress:1,files:[{path:'05 Cylinder Five.flac',size:12345678,mime:'audio/flac'}]}
  }
}
for(const [plugin,backend] of [[search,client],[download,service]]){
  for(const t of plugin.createTools(backend,plugin.resolveConfig({},()=>undefined)))ctx.tools.register(t)
}
async function call(name,args){
  const batch=await ctx.tools.execute({signal:AbortSignal.timeout(5000),calls:[
    {id:'cc'+(++n),type:'tool-call',name,arguments:JSON.stringify(args)}]})
  const r=batch.results[0].result,s=r.content.map(x=>x.text??'').join('')
  assert(!r.isError,s.slice(0,300))
  return s
}
const miss=await call('prowlarr_search',{query:'Scott Buckley - Undertow',type:'music'})
assert.match(miss,/No results/)
assert.match(miss,/backed off/)
const hits=await call('prowlarr_search',{query:title,type:'music'})
const rows=hits.split(/\n\d+\. /).slice(1)
assert.equal(rows.length,3)
assert.doesNotMatch(rows[0],/ref: /)
const live=rows.filter(s=>/seeders: [1-9]/.test(s)&&s.includes('ref: '))
assert.equal(live.length,1)
const ref=live[0].match(/ref: (pl_[a-f0-9]{12})/)[1]
assert.equal(takeReleaseLinks('src_track'),undefined)
const queued=await call('download_file',{ref,waitMs:0})
assert.match(queued,/queued/)
assert.doesNotMatch(queued,/audio\/flac/)
const pending=await call('list_downloads',{})
const recovered=pending.match(/- ([^:]+): "Chris Zabriskie - Cylinders"/)[1]
const done=await call('download_status',{id:recovered})
assert.match(done,/completed/)
assert.match(done,/05 Cylinder Five\.flac/)
assert.match(await call('list_downloads',{}),/No pending downloads/)
assert.equal(submitted,1)
assert.equal(checked,1)
console.log('PASS: native registry, backoff, listing vs ref, dead source, queue, lost handle, completion; simulated backends')
