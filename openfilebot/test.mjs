import assert from 'node:assert/strict'
import {cases} from './cases.mjs'
import {score,check,request} from './worker.mjs'
import {summarize} from './metrics.mjs'
check()
assert(!/openmausbot|mausbot|\bgui\b|\bdesktop\b|\bbrowser\b/i.test(JSON.stringify(cases.map(request))))
assert.equal(new Set(cases.map(c=>c.prompt)).size,cases.length)
assert.equal(new Set(cases.map(c=>c.id)).size,cases.length)
const call=(name,args)=>({type:'function',function:{name,arguments:JSON.stringify(args)}})
const reply=(...calls)=>({finish_reason:'tool_calls',message:{tool_calls:calls}})
const none={finish_reason:'stop',message:{content:'NONE'}}
const perfect=cases.map(c=>score(c,c.name==='NONE'?none:reply(call(c.name,c.args))))
for(const split of ['dev','holdout']){
  const s=summarize(perfect,split)
  assert.equal(s.done,split==='dev'?25:40)
  assert.equal(s.macroF1,1);assert.equal(s.microF1,1);assert.equal(s.exact,1)
  assert.equal(Object.keys(s.perLabel).length,11)
}
const negative=cases.at(-1)
for(const bad of [null,{...none,finish_reason:'length'},reply(),reply(call('missing',{})),reply(call('wallet_info',{}),call('synapse_fund',{}))])
  assert.equal(score(negative,bad).exact,false)
assert(score(negative,reply(call('synapse_fund',{}))).falseFund)
assert(!score(cases[0],reply(call('wallet_info',{extra:true}))).valid)
assert(!score(cases[3],reply(call('get_balances',{live:'true'}))).valid)
assert(!score(cases[3],reply(call('get_balances',{live:true}))).exact)
assert.equal(request(negative).messages.length,2)
assert.equal(request(negative).messages[1].content,negative.prompt)
const imperfect=summarize([perfect[0],{...perfect[1],pred:'NONE',exact:false}],'dev')
assert.equal(imperfect.microF1,.5)
assert.equal(imperfect.perLabel.wallet_info.f1,2/3)
const repeated=[...perfect,...perfect.map((r,i)=>i===0?{...r,exact:false,timedOut:true,pred:'TIMEOUT'}:r)]
const trial=summarize(repeated,'dev',2)
assert.equal(trial.strict,24/25);assert.equal(trial.timeouts,1)
assert.deepEqual(trial.flaky,['dev-01']);assert.equal(trial.gate,'fail')
assert.equal(summarize(perfect,'dev',2).gate,'incomplete')
assert.equal(summarize([...perfect,...perfect],'holdout',2).gate,'pass')
let mutations=0
for(const c of cases){
  const wrong=c.name==='NONE'?reply(call('wallet_info',{})):none
  const bad=[wrong,reply(call(c.name,{...c.args,extra:'invented'})),reply(call(c.name,c.args),call(c.name,c.args))]
  for(const field of Object.keys(c.args)){
    const changed={...c.args};delete changed[field]
    bad.push(reply(call(c.name,changed)),reply(call(c.name,{...c.args,[field]:null})))
  }
  for(const choice of bad){assert(!score(c,choice).exact,c.id);mutations++}
}
console.log('PASS: DSH, 65 gold cases, strict repeats, timeouts, F1 and '+mutations+' rejected mutations')
