import assert from 'node:assert/strict'
import {historicalHY} from './comparison-manifest.mjs'
import {reportFiles} from './comparison-report.mjs'

const files=reportFiles([historicalHY])
assert.match(files['Model-Comparison.md'],/8\/11 \(72.7%\) \| 5\/7 \(71.4%\) \| 3 \| 2/)
assert.equal(files['verdicts.svg'].match(/>F<\/text>/g).length,5)
assert.equal(files['verdicts.svg'].match(/>P<\/text>/g).length,13)
assert.match(files['Model-Comparison.md'],/neither count should be read as zero/)
// Synthetic test-only pair with crossed outcomes and reversed input order.
const synthetic=(model,pass)=>({
  conditions:Object.fromEntries(Object.keys(historicalHY.conditions).map(k=>[k,'test'])),
  weights:model.repeat(64),quantization:'test',
  card:{model,snapshot:'b'.repeat(64),
    steps:Object.fromEntries(Object.keys(historicalHY.card.steps).map(k=>[k,!pass])),
    tasks:Object.fromEntries(Object.keys(historicalHY.card.tasks).map(k=>[k,pass]))}
})
const a=synthetic('a',false),b=synthetic('b',true)
const pair=reportFiles([a,b])
assert.deepEqual(pair,reportFiles([b,a]))
assert.match(pair['Model-Comparison.md'],/1 \| `b`/)
assert.match(pair['Model-Comparison.md'],/Steps \| submit \| Fail \| Pass/)
assert.match(pair['Model-Comparison.md'],/Tasks \| acquire \| Pass \| Fail/)
assert.throws(()=>reportFiles([a,{...b,conditions:{...b.conditions,engine:'other'}}]),/Incompatible/)
console.log('PASS: leaderboard, heatmap, coverage limits and stable model ordering')
