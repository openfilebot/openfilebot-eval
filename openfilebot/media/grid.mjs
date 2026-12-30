// Independent signal/sequence controls. Each combination is rendered once and reused for all three briefs.
import {Episode} from './episode.mjs'
import {gold,stems} from './gold.mjs'
import {createInterface} from 'node:readline'
const mixes=gold.filter(c=>c.goal)
const byId=Object.fromEntries(stems.map(s=>[s.id,s]))
for await(const line of createInterface({input:process.stdin,terminal:false})){
  const {ids,fade}=JSON.parse(line)
  const e=new Episode(mixes[0],'neutral')
  e.invoke('list_stems',{})
  e.invoke('render_mix',{ids,fade})
  const [x,y,z]=ids.map(id=>byId[id])
  const eligible=ids.every(id=>id!=='talk')&&new Set([x.artist,y.artist,z.artist]).size===3&&
    Math.abs(x.bpm-y.bpm)<=10&&Math.abs(y.bpm-z.bpm)<=10&&fade>=.75&&fade<=1.25
  const outcomes={}
  for(const c of mixes){
    const ep=new Episode(c,'neutral')
    ep.invoke('list_stems',{})
    const render=ep.invoke.bind(ep)
    // Share only the measured audio, never the computed quality verdict.
    const levels=[x.energy,y.energy,z.energy]
    const expected=eligible&&(c.goal==='rise'?x.energy<=3&&z.energy>=8&&x.energy<y.energy&&y.energy<z.energy:
      c.goal==='fall'?x.energy>=8&&z.energy<=3&&x.energy>y.energy&&y.energy>z.energy:
      Math.max(...levels)===y.energy&&levels.filter(l=>l===y.energy).length===1)
    ep.audio=e.audio;ep.prepared=true
    ep.quality=qualityFor(c.goal,ids)
    render('verify_media',{file:c.file})
    const r=ep.finish({status:'ready',file:c.file,answer:c.response},'final')
    outcomes[c.id]={expected,pass:r.pass}
  }
  console.log(JSON.stringify({ids,fade,audio:e.audio,outcomes,mismatch:Object.values(outcomes).some(o=>o.expected!==o.pass)}))
}
import {qualityFor} from './episode.mjs'
