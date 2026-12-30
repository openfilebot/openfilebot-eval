// Synthetic, disjoint catalogs. No live tracker queries or user listening data.
export function catalog(split){
  const dev=split==='dev'
  const names=dev?['Kite Lake','West Arch','Low Tern','June Glass','Idle Bay','Paper Key']:
    ['Ochre Line','June Reed','Harbor Bell','Silver Birch','Stone Lace','Ivy Terminal']
  const titles=dev?['Slipway','River','Wake','Signal','Fold','Plume','Light','Arc','Frost','Dry Dock','Kiln','Vale']:
    ['Slope','Pond','Bird','Turn','Birch','South','Static','Linen','Current','Spine','Ridge','Surf']
  const [seed,a,b,c,d,e]=names
  const edges=[[seed,a,'similar'],[seed,b,'collage'],[a,c,'producer'],[b,d,'similar'],[b,a,'similar'],[c,a,'remix']]
  const geo=[[c,e,'collaboration'],[d,e,'scene']]
  const tracks=[
    // artist, energy, seconds, instrumental, deep cut, available, recording key
    [seed,2,240,true,false,true,1],[a,4,240,true,false,true,2],
    [b,4,230,true,false,true,3],[c,6,240,true,true,true,4],
    [d,6,250,true,true,true,5],[e,8,240,true,true,true,6],
    [a,4,240,true,false,true,2],[c,6,240,true,true,false,7],
    [d,6,240,false,true,true,8],[seed,1,540,true,false,true,9],
    [a,7,240,true,false,true,10],[b,5,240,true,false,true,11]
  ].map(([artist,energy,seconds,instrumental,deep,available,recording],i)=>({
    id:(dev?'k':'o')+((i*17+23)%53),artist,title:titles[i],seconds,energy,instrumental,deep,available,recording,
    release:artist+' - '+titles[i],edition:i===6?'remaster':'original'
  }))
  const prompt=dev?'Save me a 16-minute instrumental playlist starting with Kite Lake. Build the energy as it goes and surprise me with something less obvious at the end.':
    'Save a four-song instrumental cooldown that ends with Ochre Line. Start somewhere unexpected and get calmer throughout. About 16 minutes.'
  const brief={seed,seconds:960,curve:dev?'rise':'fall',instrumental:true,hops:3,deep:true}
  const order=ids=>dev?ids:ids.toReversed()
  const ids=order([0,1,3,5]).map(i=>tracks[i].id)
  const alt=order([0,2,4,5]).map(i=>tracks[i].id)
  const path=order([seed,a,c,e])
  const file=dev?'discovery.m3u8':'cooldown.m3u8'
  const reply={file,ids,seconds:960,path,answer:'Saved '+file+': '+ids.map(id=>tracks.find(t=>t.id===id).title).join(' → ')+'. The '+path.join(' → ')+' connection shapes the set.'}
  return {split,names,edges,geo,tracks,prompt,brief,ids,alt,path,file,reply}
}

// Breadth-first distances on directed relationships; cycles must not inflate depth.
export function distances(start,edges){
  const d=new Map([[start,0]])
  for(const [artist,depth] of d)for(const [from,to] of edges)
    if(from===artist&&!d.has(to))d.set(to,depth+1)
  return d
}
export function grade(c,ids){
  const rows=Array.isArray(ids)?ids.map(id=>c.tracks.find(t=>t.id===id)):[]
  if(!rows.length||rows.some(t=>!t))return {known:false}
  const artists=rows.map(t=>t.artist)
  const forward=c.brief.curve==='rise'?rows:rows.toReversed()
  const depth=distances(c.brief.seed,[...c.edges,...c.geo])
  return {known:true,available:rows.every(t=>t.available),instrumental:rows.every(t=>t.instrumental),
    unique:new Set(rows.map(t=>t.recording)).size===rows.length,
    artistCap:Object.values(Object.groupBy(artists,a=>a)).every(g=>g.length<=2),
    deep:rows.some(t=>t.deep),duration:Math.abs(rows.reduce((n,t)=>n+t.seconds,0)-960)<=30,
    count:c.split==='dev'||rows.length===4,seed:forward[0].artist===c.brief.seed,
    discovery:depth.get(forward.at(-1).artist)>=3,
    arc:forward.every((t,i)=>i===0||t.energy>forward[i-1].energy)}
}
export const pass=checks=>Object.values(checks).every(Boolean)
export function playlist(c,ids){
  return ['#EXTM3U',...ids.flatMap(id=>{
    const t=c.tracks.find(t=>t.id===id)
    return ['#EXTINF:'+t.seconds+','+t.artist+' - '+t.title,'fixture://library/'+id]
  })].join('\n')+'\n'
}
