// Blind comparison of verified track choices. Reconstruct the selections from trusted
// fixture scores; never play an untrusted model file or present it as an artist recording.
import {execFileSync} from 'node:child_process'
import {randomInt,randomUUID} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {definition,grade} from './music.mjs'
import {review} from './review.mjs'
const axes=['brief','flow','preference']
const load=p=>JSON.parse(readFileSync(p,'utf8'))
const save=(path,obj)=>writeFileSync(path,JSON.stringify(obj,null,2),{flag:'wx'})
export function prepare(task,left,right,out){
  const spec=definition(task)
  if(!spec.arc)throw Error('Requires a listening brief with original synthetic music')
  review(left,right)
  const rows=[left,right].map(c=>c.cases.find(r=>r.task===task))
  if(rows.some(r=>!r||!grade(r).pass))throw Error('Both choices must be verified and valid')
  if(rows[0].evidence.file.selection.join()===rows[1].evidence.file.selection.join())
    return {status:'identical sequence',task}
  if(randomInt(2))rows.reverse()
  const id=randomUUID()
  mkdirSync(out)
  const publicDir=join(out,'blind')
  mkdirSync(publicDir)
  const mapping={}
  for(const [i,label] of ['A','B'].entries()){
    const row=rows[i],tracks=row.evidence.file.selection.map(k=>spec.library.find(t=>t.id===k))
    mapping[label]={model:row.model,artifact:row.evidence.file.hash}
    execFileSync('/usr/bin/python3',['-B','-c',`
import json,sys,wave
from mp3 import signal,rate
with wave.open(sys.argv[1],'wb') as out:
    out.setparams((1,2,rate,0,'NONE','not compressed'))
    for t in json.loads(sys.argv[2]):
        out.writeframes(signal(t)*(t['seconds']//4))
`,join(publicDir,label+'.wav'),JSON.stringify(tracks)],{cwd:process.cwd(),env:{PATH:'/usr/bin:/bin',PYTHONPATH:'curation'}})
  }
  save(join(out,'private.json'),{id,task,suite:rows[0].suite,mapping})
  save(join(publicDir,'ballot.json'),{id,prompt:spec.prompt,
    instructions:'Listen to both. For fit to brief, musical flow at the transition, and overall preference choose A, B or tie independently. Use a unique reviewer code.',
    reviewer:'',brief:'',flow:'',preference:''})
  return {id,status:'awaiting independent listeners'}
}
export function tally(key,ballots){
  if(typeof key?.id!=='string'||!key.id.trim()||!Array.isArray(ballots))
    throw Error('Invalid listening session')
  const seen=new Set()
  for(const b of ballots){
    const voter=typeof b?.reviewer==='string'?b.reviewer.normalize('NFKC').trim().toLowerCase():''
    if(!voter||seen.has(voter)||b.id!==key.id||axes.some(a=>!['A','B','tie'].includes(b[a])))
      throw Error('Invalid, repeated or unmatched ballot')
    seen.add(voter)
  }
  if(seen.size<3)return {listeners:seen.size,status:'insufficient listeners'}
  const ratings={}
  for(const axis of axes){
    const votes={A:0,B:0,tie:0}
    for(const b of ballots)votes[b[axis]]++
    const majority=Object.keys(votes).find(v=>votes[v]>ballots.length/2)??'no majority'
    ratings[axis]={votes,majority}
  }
  return {listeners:seen.size,ratings,mapping:key.mapping,scope:'Single brief, subjective only'}
}
if(import.meta.main){
  const [mode,...args]=process.argv.slice(2)
  if(mode==='prepare'&&args.length===4)console.log(prepare(args[0],load(args[1]),load(args[2]),args[3]))
  else if(mode==='tally'&&args.length)console.log(JSON.stringify(tally(load(args[0]),args.slice(1).map(load)),null,2))
  else throw Error('prepare TASK LEFT RIGHT NEW_DIRECTORY | tally PRIVATE BALLOT...')
}
