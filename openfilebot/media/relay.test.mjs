import {exchange} from './relay.mjs'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {save} from '../week.mjs'
const dir=mkdtempSync(join(tmpdir(),'ofb-test-'))
try{
  const body={model:'openai/gpt-4.1-mini',messages:[{role:'user',content:'fixture'}]}
  const reply=dir+'/reply.json'
  save(reply,{id:'stale',error:400})
  const result=exchange(body,AbortSignal.timeout(3000),dir)
  const request=JSON.parse(readFileSync(dir+'/request.json'))
  assert.deepEqual(request.body,body)
  save(reply,{id:request.id,choices:[{message:{content:'fixture'}}]})
  assert.equal((await result).choices[0].message.content,'fixture')
  await assert.rejects(exchange({...body,model:'unknown'},AbortSignal.timeout(200),dir),/Unexpected model/)
  await assert.rejects(exchange(body,AbortSignal.timeout(100),dir),/abort/i)
  console.log('PASS: model pin, response correlation and timeout')
}finally{rmSync(dir,{recursive:true,force:true})}
