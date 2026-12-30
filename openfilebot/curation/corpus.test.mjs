import assert from 'node:assert/strict'
import {fixture,inventory,sets,sizes,digest,generator,revision} from './dataset.mjs'
import {Workflow,preferred,units} from './workflow.mjs'
import {grade,pass} from './catalog.mjs'
import {ladder} from './ladder.mjs'
import {readFileSync} from 'node:fs'

const seed=readFileSync(0,'utf8').trim()
assert.match(seed,/^[a-f0-9]{64}$/)
const audit={revision,partitions:{},baselines:{},checks:{references:0,emptyRejected:0,mutations:0,alternates:0}}
const fingerprints=new Set(),identities=new Set(),positions=new Map(),graphs=new Map()
const records=[],commitments=[]
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
function solve(id,input){
  if(id==='traversal'){
    const direct=new Set(input.edges.filter(([a])=>a===input.seed).map(([,b])=>b))
    const second=new Set(input.edges.filter(([a])=>direct.has(a)).map(([,b])=>b))
    return input.artists.filter(x=>x!==input.seed&&!direct.has(x)&&second.has(x))
  }
  if(id==='availability')return input.filter(x=>x.codec==='FLAC'&&x.indexer==='Orpheus'&&x.seeders>0).map(x=>x.id)
  if(id==='discography')return input.filter(x=>x.deep&&x.instrumental).map(x=>x.id)
  return Object.values(Object.groupBy(input,x=>x.recording)).map(rows=>
    (rows.find(x=>x.edition==='original')??rows.toSorted((a,b)=>a.year-b.year)[0]).id)
}
function baseline(w,spec){
  const {stage:id,split}=spec,field=id==='traversal'?'artists':'ids'
  const input=JSON.parse(w.messages[1].content)
  const all=input.artists??input.map(x=>x.id),gold=solve(id,input)
  const score=answer=>{
    const r=w.finish({[field]:answer},'final')
    const hits=new Set(answer.filter(x=>gold.includes(x))).size
    assert.equal(r.diagnostics.f1,2*hits/(answer.length+gold.length))
    assert.equal(r.pass,r.diagnostics.f1===1)
    return r.diagnostics.f1
  }
  assert.equal(score(gold),1)
  assert(score(gold.slice(1))<1&&score([...gold,gold[0]])<1&&score([...gold,'unknown'])<1)
  audit.checks.mutations+=3
  if(!positions.has(id))positions.set(id,gold.map(x=>all.indexOf(x)))
  const copied=positions.get(id).map(i=>all[i]).filter(Boolean)
  const popularity=id==='traversal'?all.toSorted((a,b)=>input.edges.filter(x=>x.includes(b)).length-input.edges.filter(x=>x.includes(a)).length):
    input.toSorted((a,b)=>(b.plays??b.seeders??b.year??0)-(a.plays??a.seeders??a.year??0)).map(x=>x.id)
  const random=generator(spec.key+'random')
  records.push({id,split,all:score(all),positions:score(copied),rank:score(popularity.slice(0,gold.length)),
    random:mean(Array.from({length:20},()=>score(random.shuffle(all).slice(0,gold.length)))),
    hits:gold.length,predicted:all.length})
}
function play(c,spec,steps,answer){
  const w=new Workflow(spec.split,spec.stage,false,c)
  try{
    for(const [i,[name,args]] of steps.entries()){
      const r=w.step({finish_reason:'tool_calls',message:{tool_calls:[{id:'c'+i,type:'function',function:{name,arguments:JSON.stringify(args)}}]}})
      if(r)return r
      assert(!w.trace.at(-1).result.error,spec.key+' invalid step '+i)
    }
    return w.step({finish_reason:'stop',message:{content:JSON.stringify(answer)}})
  }finally{w.close()}
}
function reference(c,spec){
  const {stage:id}=spec,t=c.tracks,steps=preferred(c),ids=c.ids
  if(spec.kind==='atomic'){
    const answer=units(c)[id][2]
    return [['acquire','save'].includes(id)?[[answer.name,answer.args]]:[],answer]
  }
  if(id==='workflow')return [steps,c.reply]
  if(id==='discover')return [steps.slice(1,7),{path:c.path,ids}]
  const {family,level:n}=ladder[id]??{family:id,level:0}
  if(family==='discover'){
    const [s,a,,d,,f]=c.names
    const path=[s,a,d,f].slice(0,[1,2,2,3][n-1]+1)
    return [[steps[1],...(n===4?[steps[2]]:[]),['gazelle_music',{artist:path.at(-1),view:'discography'}]],
      {path,id:t[n===1?1:n===4?5:3].id}]
  }
  if(family==='curate'){
    const selected=n===4?[0,3,5,1].map(i=>t[i].id):ids
    return [[['shortlist',{ids:selected.toReversed()}]],{ids:selected,seconds:c.brief.seconds}]
  }
  if(family==='replace'){
    const search=i=>['prowlarr_search',{type:'music',query:t[i].release}]
    const miss=n===0||n>=3
    return [[...(miss?[search(7)]:[]),...(n!==1?[search(3)]:[]),['download_file',{ref:'src_'+t[3].id}],
      ...(n===4?[['download_status',{id:'job_'+t[3].id}]]:[])],{requested:t[miss?7:3].id,acquired:t[3].id}]
  }
  return [[...(n===1?[]:[steps.at(-2)]),steps.at(-1),...(n===4?[['repair_mp3',{file:c.file,check:c.defect}],steps.at(-1)]:[])],
    {file:c.file,ids,seconds:n===3&&c.defect==='duration'?c.brief.seconds+1:c.brief.seconds,verified:n!==3,defects:n===3?[c.defect]:[]}]
}
for(const split of Object.keys(sizes)){
  const counts={atomic:0,segment:0,ladder:0,workflow:0}
  for(const spec of inventory(split)){
    const salt=split==='blind'?seed:undefined
    const c=fixture(spec,salt)
    assert.equal(digest(c),digest(fixture(spec,salt)))
    counts[spec.kind]++
    const codes=[...c.names,...c.tracks.map(t=>t.id),...c.tracks.map(t=>t.title),...new Set(c.tracks.map(t=>t.recording))]
    for(const x of codes){assert(!identities.has(x),'Reused catalog entity');identities.add(x)}
    const graph=c.names.map(x=>[c.edges.filter(e=>e[0]===x).length,c.edges.filter(e=>e[1]===x).length].join(':')).sort().join(',')
    assert(!graphs.has(graph)||graphs.get(graph)===split,'Cross-split graph signature')
    graphs.set(graph,split)
    const w=new Workflow(split,spec.stage,false,c)
    try{
      const fingerprint=digest(w.messages[1].content)
      assert(!fingerprints.has(fingerprint),'Repeated input '+spec.key)
      fingerprints.add(fingerprint)
      commitments.push(digest([spec.key,w.body(),c]))
      if(sets.includes(spec.stage))baseline(w,spec)
      assert(!w.finish({},'final').pass)
      audit.checks.emptyRejected++
    }finally{w.close()}
    const [actions,answer]=reference(c,spec)
    const result=play(c,spec,actions,answer)
    assert(result.pass,spec.key+' '+JSON.stringify(result.failedChecks??result.checks))
    assert.equal(result.caseKey,spec.key)
    audit.checks.references++
    if(spec.kind!=='atomic'){
      assert(!play(c,spec,actions.slice(0,-1),answer).pass,spec.key+' accepted omitted final action')
      audit.checks.omissions=(audit.checks.omissions??0)+1
    }
    if(spec.kind==='workflow'){
      assert(pass(grade(c,c.alt)))
      const alt={...c,ids:c.alt}
      const [s,,b,,d,f]=c.names
      const path=[s,b,d,f]
      if(c.brief.curve==='fall')path.reverse()
      const calls=preferred(alt)
      calls[2][1].query=d
      path.forEach((artist,i)=>calls[i+3][1].artist=artist)
      const reply={...c.reply,ids:c.alt,path,answer:'Saved '+c.alt.map(x=>c.tracks.find(t=>t.id===x).title).join(', ')}
      assert(play(c,spec,calls,reply).pass)
      audit.checks.alternates++
    }
  }
  audit.partitions[split]=counts
}
assert.equal(audit.checks.references,480)
for(const split of ['validation','blind','adversarial','combined']){
  const rows=records.filter(r=>split==='combined'?r.split!=='dev':r.split===split)
  const metric=key=>mean(sets.map(id=>mean(rows.filter(x=>x.id===id).map(x=>x[key]))))
  const hits=rows.reduce((s,x)=>s+x.hits,0)
  audit.baselines[split]={cases:rows.length,returnAllMacro:metric('all'),positionMacro:metric('positions'),randomMacro:metric('random'),
    rankMacro:metric('rank'),returnAllMicro:2*hits/(hits+rows.reduce((s,x)=>s+x.predicted,0))}
}
assert(audit.baselines.combined.returnAllMacro<.5)
assert(audit.baselines.combined.positionMacro<.4)
audit.commitment=digest(commitments)
audit.uniqueInputs=fingerprints.size
audit.graphSignatures=graphs.size
console.log(JSON.stringify(audit))
