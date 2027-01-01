// Run in each staged directory. Exercise real transport serialization offline.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {preload} from './unhobble.mjs'
import './unhobble-guard.mjs'
const load=file=>import(pathToFileURL(resolve('curation/'+file+'.mjs')))
const {evaluate}=await load('native')
const {transport}=await load('openrouter')
const {manifest}=await load('music')
const reply={choices:[{finish_reason:'stop',message:{content:'No'}}],usage:{completion_tokens:1}}
assert.equal(manifest.length,7)
for(const {task} of manifest){
  const local=spawnSync(process.execPath,['--import',preload,'curation/local.mjs','offline',task],
    {input:JSON.stringify(reply)+'\n',encoding:'utf8',maxBuffer:4*1024*1024})
  assert.equal(local.status,0,'Local bridge failed: '+task)
  const rows=local.stdout.split('\n').filter(s=>s.startsWith('OFB:')).map(s=>JSON.parse(s.slice(4)))
  assert.equal(rows.length,2)
  const inputs=[]
  const complete=transport({chat:{completions:{create:async input=>{inputs.push(input);return reply}}}})
  const hy=await evaluate(task,complete,'tencent/hy4.1-flash')
  assert.equal(inputs.length,1)
  assert.equal(rows[1].row.suite,hy.suite)
  assert.equal(rows[0].request.model,'offline')
  const canonical=input=>JSON.stringify({...input,model:'<model>'})
    .replace('powered by the '+input.model+' model.', 'powered by the <model> model.')
    .replaceAll(/\/tmp\/harold-work-[A-Za-z0-9]{6}\b/g,'<workspace>')
  const same=canonical(rows[0].request)===canonical(inputs[0])
  assert.ok(same,'Serialized request differed: '+task)
}
console.log('PASS: seven offline first requests match except model and temporary workspace; no provider')
