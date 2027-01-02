import {coordinates,steps,tasks} from './comparison.mjs'
import {manifest} from './comparison-manifest.mjs'
import {scatter} from './comparison-chart.mjs'

// Every cell is a strict verdict, never an inference about an intermediate action.
function matrix(cards){
  return [['Steps','steps',steps],['Tasks','tasks',tasks]].flatMap(([label,key,ids])=>
    ids.map(id=>({label,id,values:cards.map(c=>c[key][id])})))
}

function heatmap(cells,n){
  const width=220+62*n
  const svg=[
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' 682" role="img" aria-labelledby="title desc">',
    '<title id="title">OpenFileBot verdicts by model number</title>',
    '<desc id="desc">Columns use leaderboard numbers. P means pass, F means fail. Full text table in the report.</desc>',
    '<rect width="100%" height="100%" fill="#fafaf7"/>',
    '<g font-family="Arial, sans-serif" font-size="15" fill="#183443">',
    '<text x="16" y="29" font-weight="bold">P: pass  /  F: fail</text>'
  ]
  for(let i=0;i<n;i++)svg.push('<text text-anchor="middle" x="'+(236+62*i)+'" y="29">#'+(i+1)+'</text>')
  cells.forEach(({label,id,values},j)=>{
    const y=46+32*j+(j>=steps.length?32:0)
    if(j===steps.length)svg.push('<path d="M16 '+(y-18)+'H'+(width-16)+'" stroke="#95a9aa"/>')
    svg.push('<text x="16" y="'+(y+20)+'">'+label+' / '+id+'</text>')
    values.forEach((pass,i)=>{
      const x=209+62*i
      svg.push('<rect x="'+x+'" y="'+y+'" width="54" height="28" rx="4" fill="'+(pass?'#00685e':'#983919')+'"/>',
        '<text x="'+(x+27)+'" y="'+(y+20)+'" fill="white" text-anchor="middle">'+(pass?'P':'F')+'</text>')
    })
  })
  return [...svg,'</g></svg>',''].join('\n')
}

export function reportFiles(entries){
  const meta=manifest(entries)
  const rows=coordinates(entries.map(e=>e.card))
  const cards=rows.map(r=>entries.find(e=>e.card.model===r.model).card)
  const cells=matrix(cards)
  const unknown=[...new Set([...meta.unknownConditions,...meta.models.flatMap(m=>m.unknown)])]
  const text=[
    '# OpenFileBot music | Isolated capabilities and strict task success','',
    'Snapshot `'+meta.snapshot.slice(0,12)+'`. '+(rows.length===1?
      'One complete observation. No model comparison or regression can be inferred.':
      'Complete observations only. Ordered by strict passes, then isolated passes and model ID.'),'',
    '![Isolated step and strict task pass percentages](isolated-capability.svg)','',
    '## Leaderboard','',
    'X measures 11 isolated steps. Y measures seven equally weighted end-to-end tasks. Each percentage uses its own verdicts, not partial credit. Tied coordinates share a chart marker; table numbers identify heatmap columns only.','',
    '| # | Model | X: steps | Y: tasks | Failed steps | Failed tasks |',
    '|---:|---|---:|---:|---:|---:|',
    ...rows.map((r,i)=>'| '+[i+1,'`'+r.model+'`',r.isolated+'/11 ('+r.x.toFixed(1)+'%)',
      r.strict+'/7 ('+r.y.toFixed(1)+'%)',11-r.isolated,7-r.strict].join(' | ')+' |'),'',
    '## Verdict heatmap','',
    '![Pass and fail cells by leaderboard number](verdicts.svg)','',
    '| Group | Case | '+rows.map((_,i)=>'#'+(i+1)).join(' | ')+' |',
    '|---|---|'+'---:|'.repeat(rows.length),
    ...cells.map(c=>'| '+[c.label,c.id,...c.values.map(v=>v?'Pass':'Fail')].join(' | ')+' |'),'',
    '## Evidence limits','',
    'All 18 strict verdicts are known per plotted model. A failure does not identify its cause. Blocked and unknown intermediate milestones are not reported in these verdict-only inputs; neither count should be read as zero.','',
    'No independent holdout or statistical ranking is established. Historical progress v1 includes strict verdicts and cannot substitute for isolated step results.','',
    '[Reproducibility manifest](isolated-capability.manifest.json). '+(unknown.length?
      'Unverified metadata: '+unknown.join(', ')+'. Exact replay is not established.':
      'Recorded settings identify the cohort but do not guarantee identical model output.'),''
  ].join('\n')
  return {'Model-Comparison.md':text,'verdicts.svg':heatmap(cells,rows.length),
    'isolated-capability.svg':scatter(cards),'isolated-capability.manifest.json':JSON.stringify(meta,null,2)+'\n'}
}
