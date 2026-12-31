import assert from 'node:assert/strict'
import {minimum,wilson,reliability,paired} from './reliability.mjs'
assert.equal(minimum,97)
assert.equal(wilson(0,0),null)
assert(Math.abs(wilson(5,10)[0]-.23659)<.0001)
assert.throws(()=>wilson(5,4))
// Simulated provenance for statistical controls only, never benchmark evidence.
const manifest=Array.from({length:minimum},(_,i)=>({task:'t'+i,split:'holdout',family:'f'+i,assets:['a'+i],
  synthetic:false,sourceId:'control-'+i}))
const left=manifest.map(({task})=>({task,suite:'control',model:'a',pass:true}))
const right=left.map((r,i)=>({...r,model:'b',pass:i>=6}))
assert.equal(reliability(manifest,left.slice(1)).interval95,null)
assert.equal(reliability(manifest,left).sufficient,true)
for(const patch of [{sourceId:' '},{sourceId:undefined},{synthetic:undefined},{synthetic:'false'}]){
  const incomplete=manifest.map((m,i)=>i?m:{...m,...patch})
  const stats=reliability(incomplete,left)
  assert.equal(stats.independentCandidates,minimum-1)
  assert.equal(stats.unknownProvenance,1)
  assert.equal(stats.interval95,null)
  assert.throws(()=>paired(incomplete,left,right),/Incomplete/)
}
const reused={task:'extra',split:'dev',family:'new',assets:['new'],sourceId:' CONTROL-0 '}
assert.throws(()=>reliability([...manifest,reused],[]),/leakage/)
assert.throws(()=>reliability([...manifest,{...reused,split:'holdout'}],[]),/Dependent/)
const artificial=manifest.map(m=>({...m,synthetic:true}))
const syntheticStats=reliability(artificial,left)
assert.equal(syntheticStats.independentCandidates,0)
assert.equal(syntheticStats.sufficient,false)
assert.equal(syntheticStats.interval95,null)
assert.throws(()=>paired(artificial,left,right),/Incomplete/)
assert.equal(reliability(manifest.slice(1),left.slice(1)).sufficient,false)
assert.throws(()=>reliability(manifest,[...left,left[0]]),/repeated/)
assert.throws(()=>reliability([...manifest,{...manifest[0],task:'dev',split:'dev'}],[]),/leakage/)
assert.throws(()=>reliability([...manifest,{...manifest[0],task:'copy',family:'new'}],[]),/Dependent/)
const dev={task:'train',family:'Track Group',split:'dev',assets:['artist:Écho']}
const held={task:'check',family:'other',split:'holdout',assets:['audio:distinct']}
for(const patch of [{family:'  TRACK   group '},{assets:[' Artist:E\u0301CHO ']},{assets:['Ａrtist:Écho']}]){
  assert.throws(()=>reliability([dev,{...held,...patch}],[]),/leakage/)
  assert.throws(()=>reliability([{...dev,split:'holdout'},{...held,...patch}],[]),/Dependent/)
}
for(const patch of [{family:' '},{assets:[' ']},{assets:'track'},{assets:[null]},{assets:['x',' X ']}])
  assert.throws(()=>reliability([{...held,...patch}],[]),/Invalid/)
assert.equal(reliability([dev,{...dev,task:'second',family:'track  GROUP'}],[]).families,1)
assert.equal(reliability([dev,held],[]).independentCandidates,0)
assert.equal(reliability([dev,{...held,sourceId:'unique',synthetic:false}],[]).independentCandidates,1)
assert.throws(()=>paired(manifest,left,right.slice(1)),/Incomplete/)
assert.throws(()=>paired(manifest,left,left),/Incompatible/)
assert(Math.abs(paired(manifest,left,right.reverse()).p-.03125)<1e-12)
assert.equal(paired(manifest,left,right.map(r=>({...r,pass:true}))).p,1)
console.log('PASS: statistical controls only, no benchmark scores')
