import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readdirSync,renameSync,rmSync} from 'node:fs'
import {variant} from './curation-variants.mjs'
import {manifest} from './music.mjs'
import {reliability} from './reliability.mjs'

const plan=[]
for(let seed=0;seed<30;seed++){
  const plain=variant(seed),reversed=variant(seed,'reversed'),opaque=variant(seed,'opaque')
  assert.deepEqual(plain,variant(seed))
  assert.deepEqual(plain.library,[...reversed.library].reverse())
  assert.deepEqual(plain.library,opaque.library)
  assert.deepEqual(opaque.filenames,reversed.filenames)
  assert.deepEqual(plain.assets,opaque.assets)
  assert.equal(new Set(plain.library.map(t=>t.artist)).size,2)
  const pairs=plain.library.flatMap(a=>plain.library.filter(b=>a.artist!==b.artist))
  assert.equal(pairs.length,seed%3===1?8:6)
  assert.equal(new Set(plain.filenames).size,4)
  plan.push(plain,reversed,opaque)
}
const stats=reliability([...manifest,...plan],[])
assert.equal(stats.families,1)
assert.equal(stats.holdouts,0)
assert.throws(()=>variant(-1))
assert.throws(()=>variant(0,'holdout'))
const root=mkdtempSync('/tmp/curate-variants-')
try{
  const orders=[]
  for(const layout of ['opaque','reversed']){
    const {library,filenames}=variant(1,layout)
    const dir=root+'/'+layout
    execFileSync('/usr/bin/python3',['-B','curation/native-audio.py',dir,JSON.stringify(library)])
    library.forEach((t,i)=>renameSync(dir+'/'+t.title+'.flac',dir+'/'+filenames[i]))
    const files=readdirSync(dir).filter(f=>f.endsWith('.flac')).sort()
    assert.deepEqual(files,filenames)
    orders.push(files.map((file,i)=>{
      const t=library[i]
      const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
        'format=duration:format_tags=artist,title,genre','-of','json',dir+'/'+file])).format
      assert.equal(Number(info.duration),t.seconds)
      assert.deepEqual(info.tags,{artist:t.artist,title:t.title,genre:'Ambient'})
      return info.tags.title
    }))
  }
  assert.deepEqual(orders[0],orders[1].reverse())
  execFileSync('/usr/bin/python3',['-B','curation/variant-audio.test.py',root+'/opaque'],
    {input:JSON.stringify(variant(1,'opaque')),stdio:['pipe','inherit','inherit']})
}finally{rmSync(root,{recursive:true,force:true})}
console.log('PASS: 30 seeds x 3 layouts, one dev family; verified reversed FLAC metadata order')
