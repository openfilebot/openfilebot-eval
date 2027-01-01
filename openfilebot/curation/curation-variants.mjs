// Development fixtures only. Reuse the existing curate brief, not the live queue.
import {createHash} from 'node:crypto'
import {manifest} from './music.mjs'
const brief=manifest.find(c=>c.task==='curate')
const words=['Alder','Basin','Cloud','Dune','Ember','Field','Grove','Hill','Isle','Jetty','Kite','Larch']
export function variant(seed,layout='plain'){
  if(!Number.isSafeInteger(seed)||seed<0||!['plain','reversed','opaque'].includes(layout))
    throw Error('Invalid development variant')
  let n=0
  const draw=max=>createHash('sha256').update('curate-v1:'+seed+':'+n++).digest().readUInt32BE()%max
  const shuffle=list=>{
    for(let i=list.length-1;i>0;i--){
      const j=draw(i+1)
      ;[list[i],list[j]]=[list[j],list[i]]
    }
    return list
  }
  const names=shuffle([...words])
  const artists=[names.pop()+' Ensemble',names.pop()+' Ensemble']
  const split=1+seed%3
  const seconds=shuffle([16,20,24,28])
  const roots=shuffle([48,53,57,62])
  const library=shuffle(seconds.map((duration,i)=>({
    id:String(i+1),recording:i+1,title:names.pop()+' Study',artist:artists[Number(i>=split)],
    seconds:duration,bpm:60+draw(13)*5,energy:1+draw(5),
    notes:[0,3,7,5].map(offset=>roots[i]+offset)
  })))
  if(layout==='reversed')library.reverse()
  const filenames=library.map((t,i)=>layout==='plain'?t.title+'.flac':'take-'+(i+1)+'.flac')
  const assets=[...new Set(library.flatMap(t=>['artist:'+t.artist.toLowerCase().replace(/\W/g,''),
    'audio:'+t.title.toLowerCase(),'score:'+t.notes.join('.')]))].sort()
  return {task:'curate-v1-'+seed+'-'+layout,prompt:brief.prompt,kind:brief.kind,
    family:brief.family,split:'dev',synthetic:true,seed,layout,assets,library,filenames}
}
