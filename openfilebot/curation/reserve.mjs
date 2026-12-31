// Authored, synthetic local libraries, never downloaded. Each tuple is
// [artist, title, duration in seconds, tempo, energy, four MIDI notes].
// Not a random sample of humans or a license to rank models.
const libraries=[
  ['quay','Play Harbor Glass before Breakwater. Keep the two local pieces together in one MP3.',null,[
    ['Pale Beacon','Breakwater',40,78,2,[50,57,60,55]],
    ['Pale Beacon','Harbor Glass',32,84,3,[53,60,64,57]]]],
  ['spruce','I need one MP3 from these two files. End with Night Pines.',null,[
    ['Tarn Letter','High Moss',28,96,4,[59,62,66,57]],
    ['Tarn Letter','Night Pines',44,68,1,[48,55,63,58]]]],
  ['arc','Make one MP3 for the start of my morning walk. Pick two ambient tracks from here, one per artist. Start gently and build some energy.','rise',[
    ['Ochre Fold','Lightwell',32,76,1,[52,59,64,56]],
    ['Ochre Fold','Crossing',40,116,5,[57,64,69,60]],
    ['Lake Dial','Spindle',24,102,4,[60,67,64,62]],
    ['Lake Dial','Pale Hours',36,72,2,[55,62,59,64]]]],
  ['dusk','Wind down my evening with one MP3. Choose two ambient tracks from different local artists, moving from a pulse to a calmer finish.','fall',[
    ['Opal Steps','Red Kite',36,110,5,[62,65,69,60]],
    ['Opal Steps','Frosted Air',28,66,1,[51,58,63,55]],
    ['Fen Loom','Slow Lantern',44,74,2,[58,65,62,55]],
    ['Fen Loom','Cut Paper',32,106,4,[54,61,66,57]]]]
]
export const reserve=libraries.map(([family,prompt,arc,entries],i)=>{
  const library=entries.map(([artist,title,seconds,bpm,energy,notes],j)=>({
    artist,title,seconds,bpm,energy,notes,id:String(j+1),recording:10+i*4+j}))
  const assets=[...new Set(library.flatMap(t=>['artist:'+t.artist.toLowerCase().replace(/\W/g,''),
    'audio:'+t.title.toLowerCase(),'score:'+t.notes.join('.')]))]
  return {task:'reserve-'+family,kind:arc?'sampler':'local',family,split:'holdout',assets,
    prompt,library,arc,synthetic:true,...(!arc?{order:i===0?['2','1']:['1','2']}:{})}
})
