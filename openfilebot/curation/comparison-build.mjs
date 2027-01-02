import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {historicalFiles} from './historical-scatter.mjs'
import {historicalHY} from './comparison-manifest.mjs'
import {reportFiles} from './comparison-report.mjs'

function exact(obj,keys){
  if(!obj||Object.keys(obj).length!==keys.length||!keys.every(k=>Object.hasOwn(obj,k)))
    throw Error('Expected sanitized comparison fields only')
}

export function build(entries=[historicalHY]){
  if(!Array.isArray(entries))throw Error('Expected a JSON array')
  for(const e of entries){
    exact(e,['card','weights','quantization','conditions'])
    exact(e.card,['model','snapshot','steps','tasks'])
  }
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
