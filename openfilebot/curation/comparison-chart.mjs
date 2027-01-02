import {coordinates} from './comparison.mjs'

// The fixed 11 × 7 denominators guarantee at least 50 px between distinct
// positions. Use a single numbered marker per position, never jitter scores.
export function scatter(cards){
  const rows=coordinates(cards)
  const groups=new Map(),labels=[]
  for(const {model,x,y} of rows){
    const key=x+':'+y
    if(!groups.has(key))groups.set(key,{id:groups.size+1,x,y,models:[]})
    const point=groups.get(key)
    point.models.push(model)
    for(const [i,line] of model.match(/.{1,27}/g).entries())
      labels.push({id:i===0?point.id:null,line})
    labels.push({line:x.toFixed(1)+'% / '+y.toFixed(1)+'%',score:true})
  }
  const height=Math.max(570,166+labels.length*24+rows.length*10)
  const svg=[
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 '+height+'" role="img" aria-labelledby="heading summary">',
    '<title id="heading">OpenFileBot music: isolated capabilities and strict task success</title>',
    '<desc id="summary">'+rows.map(r=>r.model+': '+r.isolated+' of 11 steps, '+r.strict+' of 7 tasks').join('; ')+'</desc>',
    '<rect width="100%" height="100%" fill="#fafaf7"/>',
    '<g font-family="Arial, sans-serif" font-size="15" fill="#183443">',
    '<text x="32" y="40" font-size="24" font-weight="bold">OpenFileBot music | Capability and task success</text>',
    '<text x="32" y="70">Snapshot '+cards[0].snapshot.slice(0,12)+' · '+rows.length+' complete '+(rows.length===1?'card':'cards')+' · Matching scores share a marker</text>',
    '<text x="705" y="115" font-weight="bold">Model · X / Y</text>',
    '<g text-anchor="middle">'
  ]
  for(const n of [0,25,50,75,100]){
    const x=100+5.6*n,y=470-3.5*n
    svg.push('<path stroke="#cdd8da" d="M100 '+y+'H660 M'+x+' 120V470"/>',
      '<text x="71" y="'+(y+5)+'">'+n+'</text><text x="'+x+'" y="505">'+n+'</text>')
  }
  svg.push('<text transform="translate(26 295) rotate(-90)">Strict success · 7 tasks (%)</text>',
    '<text x="380" y="544">Isolated capability · 11 steps (%)</text>')
  for(const {id,x,y,models} of groups.values()){
    svg.push('<g transform="translate('+(100+x*5.6).toFixed(2)+' '+(470-y*3.5).toFixed(2)+')">',
      '<title>'+models.join(', ')+'</title><circle r="14" fill="#00685e"/>',
      '<text y="5" fill="white" font-weight="bold">'+id+'</text></g>')
  }
  svg.push('</g><g font-family="monospace">')
  let y=151
  for(const label of labels){
    if(label.id)svg.push('<text x="705" y="'+y+'" fill="#00685e" font-weight="bold">'+label.id+'</text>')
    svg.push('<text x="740" y="'+y+'" fill="'+(label.score?'#426372':'#183443')+'">'+label.line+'</text>')
    y+=label.score?34:24
  }
  return [...svg,'</g></g></svg>',''].join('\n')
}
