import assert from 'node:assert/strict'
import {allCases,upper,decide,reserve,screen} from './adaptive.mjs'

assert.equal(new Set(allCases).size,39)
assert.equal(allCases.length,39)
assert(Math.abs(upper(0,3)-(1-(.05/16)**(1/3)))<1e-12)
for(const [n,w] of [[3,0],[5,1],[7,2]]){
  assert(upper(w,n)<.86)
  assert(upper(w+1,n)>.86)
}
const row=(id,pass)=>({id,pass,split:'dev',reason:'final'})
const replay=async (judge,{mode='adaptive',rows=[],limit=250,used=0,outputUsed=0}={})=>{
  // Virtual capacity only; no provider, process, filesystem or live ledger.
  const budget={limit,used,outputUsed},calls=[],states=[],saved=[]
  const result=await screen({rows:structuredClone(rows),mode,budget,
    execute:async(id,max)=>{
      assert(budget.used+max<=limit)
      assert(!calls.includes(id)&&!rows.some(r=>r.id===id))
      calls.push(id);budget.used++
      return row(id,judge(id))
    },saveCase:r=>saved.push(r),checkpoint:s=>states.push(s)})
  return {result,calls,states,saved}
}
const weak=await replay(()=>false)
assert.equal(weak.result.status,'eliminated')
assert.equal(weak.calls.length,14)
assert.equal(weak.result.skipped.length,25)
assert.equal(weak.saved.filter(r=>r.dispatch==='explore').length,1)
assert(!weak.calls.includes('workflow'))
const resumed=await replay(()=>false,{rows:JSON.parse(JSON.stringify(weak.saved.slice(0,9)))})
assert.deepEqual(resumed.calls,weak.calls.slice(9))
assert.deepEqual((await replay(()=>false,{rows:weak.saved})).calls,[])
const exhaustive=await replay(()=>false,{mode:'exhaustive',rows:weak.saved})
assert.equal(exhaustive.calls.length,25)
assert.equal(exhaustive.result.status,'complete')
assert.equal(exhaustive.result.skipped.length,0)
const strong=await replay(()=>true)
assert.equal(strong.calls.length,39)
assert.equal(strong.calls.indexOf('workflow'),13)
assert.equal(strong.result.autonomy,'passed')
assert.equal(weak.result.autonomy,'screened-out')
const assisted=await replay(id=>id!=='workflow')
assert.deepEqual(assisted.calls,strong.calls)
assert.equal(assisted.result.autonomy,'failed')
for(const n of [12,13,14,25,39]){
  const resumed=await replay(id=>id!=='workflow',{rows:assisted.saved.slice(0,n)})
  assert.deepEqual(resumed.calls,assisted.calls.slice(n))
  assert.equal(resumed.result.autonomy,'failed')
}
const resumedLedger={used:36,limit:36,outputUsed:2304}
reserve(resumedLedger,()=>{})({completion_tokens:8})
assert.deepEqual(resumedLedger,{used:37,outputUsed:2312,missingUsage:0})
const single=await replay(id=>id!=='selection')
assert.deepEqual(single.calls,strong.calls)
const specialist=await replay(id=>!['bridge','discography','traversal','discover-1'].includes(id))
assert.equal(specialist.result.status,'specialist')
assert(!specialist.calls.includes('discover-2')&&!specialist.calls.includes('workflow'))
assert(specialist.calls.includes('deliver-4')&&specialist.calls.includes('curate'))
const rescue=await replay(id=>!['bridge','discography','traversal'].includes(id))
assert(rescue.result.groups.discover.looks[0].rescue)
assert(rescue.calls.includes('discover-4')&&rescue.calls.includes('workflow'))
const late=await replay(id=>!['bridge','discography','discover-1','discover-2','discover-3'].includes(id))
assert.equal(late.result.groups.discover.looks.at(-1).n,5)
assert(!late.calls.includes('discover-4'))
const collapse=await replay(id=>!id.startsWith('curate-'))
assert.equal(collapse.result.groups.curate.looks.at(-1).n,6)
assert.equal(collapse.result.groups.curate.looks.at(-1).sampleSize,3)
assert(!collapse.calls.includes('curate')&&collapse.calls.includes('workflow'))
assert.equal(collapse.result.autonomy,'passed')
assert(!collapse.result.skipped.includes('workflow'))
assert(collapse.calls.includes('deliver'))
assert.equal((await replay(()=>true,{outputUsed:1000000})).calls.length,39)
assert.throws(()=>decide([row('intent',false),row('intent',false)],{remaining:4}))
assert.throws(()=>decide([{...row('intent',false),split:'holdout'}],{remaining:4}))
assert.throws(()=>decide([{...row('intent',false),reason:'truncated'}],{remaining:4}))
for(const kind of ['timeout','truncated','rate','unsupported']){
  const rows=[],states=[]
  const run=screen({rows,mode:'adaptive',budget:{used:0,limit:36},saveCase:()=>assert.fail(),
    checkpoint:x=>states.push(x),execute:async id=>{
      if(kind==='timeout'||kind==='truncated')return {...row(id,false),reason:kind}
      throw Object.assign(Error('provider'),{code:kind==='unsupported'?'UNSUPPORTED_TOOLS':'HTTP_429'})
    }})
  if(kind==='unsupported')assert.equal((await run).status,'incompatible')
  else await assert.rejects(run)
  assert.equal(rows.length,0)
  assert.equal(states.at(-1).interruptedCase,'intent')
}
const ledger={used:0,limit:36},writes=[]
const charge=()=>reserve(ledger,x=>writes.push({...x}))
const settle=charge()
assert.deepEqual(writes[0],{used:1,outputUsed:0,missingUsage:1})
settle({completion_tokens:12})
assert.equal(ledger.outputUsed,12)
assert.throws(()=>settle({completion_tokens:1}))
charge()(undefined)
assert.equal(ledger.missingUsage,1)
charge()({completion_tokens:20000})
assert.equal(ledger.outputUsed,20012)
assert.throws(()=>reserve({used:-1},()=>{}))
assert.doesNotThrow(()=>reserve({limit:36,used:24,outputUsed:99999},()=>{}))
console.log('PASS: weak 14/39, strong 39/39, specialist, rescue, late stop, exhaustive, resume, provider errors and uncapped usage (synthetic)')
