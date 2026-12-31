// Offline only. Reconstruct the original runner, not today's evaluator.
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {createHash} from 'node:crypto'

export const evaluator='6e8ff60597c64833775b1baf4a08769df5fe8a6d'
export const candidate='a8faaa1c5d9f46d610a4b37b85b138551498f5fe'
export const root='results/local/candidate-b'
export const snapshot='72690ec140f098e0c52f1215874092a0222fed5ae5bf340afa169fa27043bd80'
export const suites={baseline:'a6138bf0aa966c88',candidate:'5551ead45ef763aa'}
const runner='local.mjs continuation.mjs music.json music.mjs capabilities.mjs interpret.mjs coverage.mjs reserve.mjs reliability.mjs loop.mjs native.mjs native-tools.mjs native-audio.py confine.py mp3.py openrouter.mjs package-lock.json runtime.mjs transport.mjs'.split(' ')
const music=['bot.md',...['acquisition','chaptering','release-gating','wallet-ops'].map(s=>'skills/'+s+'/SKILL.md')]
const files=[...runner.map(f=>'curation/'+f),...music.map(f=>'playbooks/music/'+f)]

export function fingerprint(dir){
  const h=createHash('sha256')
  for(const path of files){
    const bytes=readFileSync(dir+'/'+path)
    h.update(JSON.stringify([path,bytes.length])).update(bytes)
  }
  return h.digest('hex')
}

export function prepare(){
  for(const path of files){
    const musicFile=path.startsWith('playbooks/')
    const bytes=execFileSync('git',['-C',musicFile?'../../openfilebot':'.','show',
      (musicFile?candidate+':':evaluator+':openfilebot/')+path])
    const target=root+'/'+path
    mkdirSync(dirname(target),{recursive:true})
    try{writeFileSync(target,bytes,{flag:'wx'})}
    catch(e){
      if(e.code!=='EEXIST')throw e
      if(!readFileSync(target).equals(bytes))throw Error('Snapshot mismatch: '+path)
    }
  }
  if(fingerprint(root)!==snapshot)throw Error('Frozen comparison files changed')
  return snapshot
}
if(import.meta.main)console.log(prepare())
