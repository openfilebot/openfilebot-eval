// WSLC preload. Never construct a provider client or change an operator stop.
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {revision,revisions} from './unhobble.mjs'
const arm=Object.keys(revisions).find(k=>revision(k).cwd===process.cwd())
const pin=revision(arm)
const snap=JSON.parse(readFileSync('snapshot.json','utf8'))
const hash=b=>createHash('sha256').update(b).digest('hex')
if(!existsSync('CAMPAIGN_STOP')||existsSync('armed')||existsSync('spent')||existsSync('results')||
   snap.music!==pin.candidate||snap.dir!==pin.cwd||snap.digest!==pin.snapshot||
   hash(JSON.stringify(snap.hashes))!==pin.snapshot||!snap.hashes['curation/local.mjs'])
  throw Error('Invalid or nonlocal comparison snapshot')
for(const [path,digest] of Object.entries(snap.hashes))
  if(hash(readFileSync(path))!==digest)throw Error('Comparison input drift: '+path)
// The host regrades every returned row. Its newer reliability() validates
// manifest provenance only; scoring, screening and coverage must match.
const read=path=>readFileSync(path,'utf8').replaceAll('\r\n','\n')
for(const file of ['music.json','music.mjs','capabilities.mjs','interpret.mjs','coverage.mjs','transport.mjs']){
  if(read('curation/'+file)!==read('/repo/openfilebot/curation/'+file))throw Error('Host code drift: '+file)
}
process.env.HAROLD_BOT_MD=resolve('playbooks/music/bot.md')
const {scoreDir}=await import(pathToFileURL(resolve('curation/native.mjs')))
if(scoreDir!=='results/native-'+pin.suite)throw Error('Comparison suite drift')
if(import.meta.main)console.log('Verified '+pin.suite)
