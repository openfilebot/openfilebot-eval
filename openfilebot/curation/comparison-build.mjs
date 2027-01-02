import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {historicalFiles} from './historical-scatter.mjs'
import {historicalHY,manifest} from './comparison-manifest.mjs'
import {steps,tasks} from './comparison.mjs'
import {reportFiles} from './comparison-report.mjs'

function exact(obj,keys){
  if(!obj||Object.keys(obj).length!==keys.length||!keys.every(k=>Object.hasOwn(obj,k)))
    throw Error('Expected sanitized comparison fields only')
}

function validate(entries){
  if(!Array.isArray(entries))throw Error('Expected a JSON array')
  for(const e of entries){
    exact(e,['card','weights','quantization','conditions'])
    exact(e.card,['model','snapshot','steps','tasks'])
  }
}

function regression(pair){
  exact(pair,['before','after','variable'])
  const {before,after,variable}=pair
  validate([before,after])
  const [a,b]=[before,after].map(e=>manifest([e]))
  if([a,b].some(m=>m.unknownConditions.length||m.models[0].unknown.length))
    throw Error('Matched comparisons require complete metadata')
  if(a.models[0].identityId!==b.models[0].identityId)throw Error('Unmatched model')
  const changes=Object.keys(a.shared).filter(k=>a.shared[k]!==b.shared[k])
  if(!['persona','skills','dsh','plugins','pluginConfig','engine','context','temperature','seed','stream'].includes(variable)||
     changes.length!==1||changes[0]!==variable)
    throw Error('Expected exactly one declared change with fixed runner, fixtures, tasks and grading')
  const lines=['# Matched verdict changes','',
    'Model: `'+before.card.model+'`. Declared change: `'+variable+'` from `'+a.shared[variable]+'` to `'+b.shared[variable]+'`.','',
    'These are paired observations, not a causal conclusion or statistical ranking. See [before](before.manifest.json) and [after](isolated-capability.manifest.json) for recorded controls.','',
    '| Group | Before | After | Gained | Lost | Unchanged |','|---|---:|---:|---|---|---:|']
  for(const [group,ids] of [['steps',steps],['tasks',tasks]]){
    const left=before.card[group],right=after.card[group]
    const gains=ids.filter(k=>!left[k]&&right[k]),losses=ids.filter(k=>left[k]&&!right[k])
    const score=map=>ids.filter(k=>map[k]).length+'/'+ids.length
    lines.push('| '+[group,score(left),score(right),gains.join(', ')||'None',losses.join(', ')||'None',
      ids.length-gains.length-losses.length].join(' | ')+' |')
  }
  const files=build([after])
  files['Model-Comparison.md']=files['Model-Comparison.md'].replace(
    'One complete observation. No model comparison or regression can be inferred.',
    'After condition only. See [matched verdict changes](Matched-Changes.md).')
  return {...files,'Matched-Changes.md':lines.join('\n')+'\n','before.manifest.json':JSON.stringify(a,null,2)+'\n'}
}

export function build(entries=[historicalHY]){
  if(!Array.isArray(entries))return regression(entries)
  validate(entries)
  return {...reportFiles(entries),...historicalFiles,
    'OpenFileBot-Local-Baseline.md':readFileSync(new URL('../OpenFileBot-Local-Baseline.md',import.meta.url),'utf8').replaceAll('\r\n','\n')}
}

if(import.meta.main){
  // Only read an explicitly piped aggregate. Never search for results on disk.
  const input=process.stdin.isTTY?'':readFileSync(0,'utf8').replace(/^\uFEFF/,'').trim()
  const files=build(input?JSON.parse(input):undefined)
  const dir=mkdtempSync('comparison-export-')
  for(const [name,body] of Object.entries(files))writeFileSync(join(dir,name),body,{flag:'wx'})
  console.log(join(dir,'Model-Comparison.md'))
  console.log(join(dir,'Historical-Local-Comparison.md'))
}
