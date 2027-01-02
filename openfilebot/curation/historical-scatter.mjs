// Standalone offline report. Never import the campaign or read scorecard directories.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {progress as evaluateProgress,rubric} from './progress.mjs'

const root=new URL('../',import.meta.url)
const read=name=>readFileSync(new URL(name,root),'utf8').replaceAll('\r\n','\n')
const baseline=read('OpenFileBot-Local-Baseline.md')
// Frozen text at 14c0ef8, not a general Markdown importer.
assert.equal(createHash('sha256').update(baseline).digest('hex'),
  'e3a2594d4a16ede94671a2f073e8f277e1d0dbb3e9d350c9c90209d39864cc18')
const table=heading=>baseline.split('## '+heading+'\n')[1].split('\n##')[0]
  .split('\n').filter(line=>line.startsWith('|')).slice(2)
  .map(line=>line.split('|').slice(1,-1).map(s=>s.trim()))
const progress=table('Demonstrated progress v1')
const rows=table('Task evidence').filter(r=>r.at(-1)!=='Unscored').map(r=>{
  const [model,weight,runner]=r
  assert.equal(runner,'3bd745f68590')
  const tasks=r.slice(3,10)
  assert.ok(tasks.length===7&&tasks.every(v=>v==='P'||v==='F'))
  const passes=tasks.filter(v=>v==='P').length
  const y=(100*passes/7).toFixed(1)
  assert.equal(r[10],passes+'/7')
  assert.equal(r[11],y)
  const p=progress.find(row=>row[0]===model)
  const fractions=p.slice(1,8).map(cell=>{
    const [earned,total]=cell.split('/').map(Number)
    assert.ok(total>0&&earned>=0&&earned<=total)
    return earned/total
  })
  const x=(100*fractions.reduce((a,b)=>a+b,0)/7).toFixed(1)
  assert.equal(p[8],x)
  return {model,weight,x,y,passes}
})
assert.equal(new Set(rows.map(r=>r.weight)).size,3)
assert.equal(rows.length,3)

// Only gates that failed for *every* complete model can be assigned to all
// rows. Propagate them through the real rubric with every other gate open.
const gates=table('Where progress stalled').filter(r=>Number(r[3])===rows.length)
const diagnostics={},outcomes={tasks:{}}
for(const [task,keys] of Object.entries(rubric)){
  const items=Object.fromEntries(keys.map(k=>[k,{status:'pass'}]))
  diagnostics[task]={items}
  outcomes.tasks[task]={strict:'pass',decodedSelection:items.decodedSelection}
}
for(const [task,key] of gates)diagnostics[task].items[key].status='fail'
const control=evaluateProgress({diagnostics,outcomes})
const blocked=Object.entries(control.tasks).map(([task,t])=>
  [task,Object.values(t.states).filter(s=>s==='not_observed').length]).filter(([,n])=>n)
assert.deepEqual(blocked,[['save',6],['curate',7],['workflow',10]])
const breakdown=rows.map(({model,passes})=>{
  const [passed,failed,unknown]=progress.find(r=>r[0]===model).slice(9).map(Number)
  assert.equal(passed+failed+unknown,46)
  assert.equal(unknown,control.unknown)
  return '| '+[model,passed,7-passes,failed-(7-passes),control.unknown,unknown-control.unknown].join(' | ')+' |'
})

const svg=[
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 510" role="img" aria-labelledby="title desc">',
  '<title id="title">Historical local models: progress and strict success</title>',
  '<desc id="desc">Progress includes strict verdicts. '+rows.map(r=>r.model+': '+r.x+' progress, '+r.y+' percent success').join('; ')+'</desc>',
  '<rect width="800" height="510" fill="#fafaf7"/>',
  '<g font-family="Arial, sans-serif" fill="#183443" font-size="15">',
  '<text x="36" y="37" font-size="23" font-weight="bold">OpenFileBot music | Historical local models</text>',
  '<text x="36" y="64">Three complete cards · Seven tasks · Progress includes strict verdicts</text>',
  ...[0,25,50,75,100].map(n=>{
    const x=100+6.4*n,y=420-3.2*n
    return '<path stroke="#cdd8da" d="M100 '+y+'H740 M'+x+' 100V420"/>'+
      '<text x="85" y="'+(y+5)+'" text-anchor="end">'+n+'</text>'+
      '<text x="'+x+'" y="445" text-anchor="middle">'+n+'</text>'
  }),
  '<text transform="translate(32 260) rotate(-90)" text-anchor="middle">Strict task success (%)</text>',
  '<text x="420" y="483" text-anchor="middle">Demonstrated progress v1 (0–100)</text>',
  ...rows.map(r=>'<g transform="translate('+(100+6.4*r.x).toFixed(2)+' '+(420-3.2*r.y).toFixed(2)+')">'+
    '<circle r="7" fill="#00766d" stroke="white" stroke-width="2"/>'+
    '<text x="13" y="5" font-weight="bold">'+r.model+'</text></g>'),
  '</g></svg>',''
].join('\n')
const md=[
  '# OpenFileBot music | Historical local comparison','',
  'Only three models completed all seven tasks. The axes are correlated: demonstrated progress v1 includes each strict verdict as a milestone, not an independent capability test.','',
  '![Historical local models plotted by progress and strict success. Exact values follow.](historical-local.svg)','',
  '| Model | Weight prefix | Progress v1 (X) | Strict success (Y) | Passed |',
  '|---|---|---:|---:|---:|',
  ...rows.map(r=>'| '+[r.model,r.weight,r.x,r.y+'%',r.passes+'/7'].join(' | ')+' |'),'',
  'X averages the seven task milestone fractions, scaled to 100. Y counts strict passes out of seven. Both are rounded to one decimal. Partial cards and load errors are excluded.','',
  '## What the 46 milestones show','',
  '| Model | Passed | Strict failures | Intermediate failures | Blocked | Other unknown |',
  '|---|---:|---:|---:|---:|---:|',...breakdown,'',
  'Each model failed shell discovery on save and curate, and the relevant-result check on workflow. Under progress v1 those gates block six save, seven curate and ten workflow milestones. These 23 account for all unobserved milestones per model. Blocked does not mean the model attempted and failed those actions.','',
  'The split is derived from the frozen all-model failure counts and dependency rules, not individual traces. The seven strict verdicts are included in the 46 milestones and remain independently scored.','',
  'Development suite `a6138bf0aa966c88`, runner `3bd745f68590`, llama.cpp, 16,384 context. One shared family, no independent holdouts. These observations do not establish a statistical ranking or measure musical taste.','',
  'Evidence: [frozen local baseline](OpenFileBot-Local-Baseline.md) at `14c0ef8`. From the openfilebot directory, run `node curation/historical-scatter.mjs` to regenerate the two derived files or append `--check` to verify them without writing.',''
].join('\n')
export const historicalFiles={'historical-local.svg':svg,'Historical-Local-Comparison.md':md}
if(import.meta.main)for(const [name,body] of Object.entries(historicalFiles)){
  if(process.argv.includes('--check'))assert.equal(read(name),body)
  else writeFileSync(new URL(name,root),body)
}
if(import.meta.main)console.log(rows.map(r=>r.model+' ('+r.x+', '+r.y+')').join('; '))
