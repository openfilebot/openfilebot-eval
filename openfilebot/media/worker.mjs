import {gold} from './gold.mjs'
import {Episode,reference} from './episode.mjs'
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
const send=x=>console.log(JSON.stringify(x))
function control(c,actions=reference(c)){
  const e=new Episode(c,'specialist')
  for(const [name,args] of actions)e.trace.push({name,args,result:e.invoke(name,args)})
  return e.finish({status:c.status,file:c.file,answer:c.response},'final')
}
if(process.argv.includes('--test')){
  for(const c of gold){
    const r=control(c)
    assert(r.pass&&r.exactTrace,c.id+JSON.stringify(r))
    if(c.goal)send([c.id,r.audio])
    assert(!control(c,reference(c).slice(0,-1)).pass,c.id)
    assert(!control(c,[['verify_media',{file:c.file}],...reference(c)]).pass)
    const body=new Episode(c,'specialist').body()
    assert(!/mausbot|\bgui\b|\bbrowser\b|\bacp\b/i.test(JSON.stringify(body)))
    assert(!JSON.stringify(body).includes(c.response))
  }
  const c=gold.find(x=>x.id==='rise')
  const actions=reference(c)
  actions[1][1].ids=['arc','jet','dawn']
  assert(!control(c,actions).pass)
  actions[1][1].ids=['dawn','bay','arc']
  const jump=control(c,actions)
  assert(!jump.pass)
  actions[1][1].ids=['dawn','bay','veil']
  assert(!control(c,actions).pass)
  const alt=reference(gold[0])
  alt[0][1].query='Kite Lake North Pier 2025'
  const r=control(gold[0],alt)
  assert(r.pass&&!r.exactTrace)
  const bad=new Episode(gold[0],'neutral')
  bad.step({message:{tool_calls:reference(gold[0]).map(([name,args],i)=>({id:'t'+i,type:'function',function:{name,arguments:JSON.stringify(args)}}))}})
  assert(bad.violations.includes('dependent calls issued in parallel'))
  const liar=new Episode(gold[0],'neutral')
  for(const [name,args] of reference(gold[0]))liar.invoke(name,args)
  assert(!liar.finish({status:'ready',file:gold[0].file,answer:'Not ready: '+gold[0].file},'final').pass)
  send({passed:gold.length,negativeControls:true})
}else{
  let episode
  for await(const line of createInterface({input:process.stdin,terminal:false})){
    const msg=JSON.parse(line)
    if(msg.id){episode=new Episode(gold.find(c=>c.id===msg.id),msg.variant);send({body:episode.body()});continue}
    const result=msg.stop?episode.finish(null,msg.stop):episode.step(msg.choice)
    send(result?{result}:{body:episode.body()})
  }
}
