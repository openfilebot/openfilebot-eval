// Preload in WSLC before the frozen Linux worker can ask for inference.
import {fingerprint,root,snapshot,suites} from './prompt-snapshot.mjs'
import {pathToFileURL} from 'node:url'

const dir='/repo/openfilebot/'+root
const baseline=import.meta.main && process.argv[2]==='--check-baseline'
if(process.cwd()!==dir || fingerprint(dir)!==snapshot)throw Error('Invalid prompt snapshot')
const playbook=baseline?'/opt/playbooks/music/bot.md':dir+'/playbooks/music/bot.md'
if(!baseline)process.env.HAROLD_BOT_MD=playbook
const load=name=>import(pathToFileURL(dir+'/curation/'+name+'.mjs'))
const {harold}=await load('native-tools')
if(harold.botMdPath!==playbook)throw Error('Unexpected music playbook')
const {scoreDir}=await load('native')
const expected=baseline?suites.baseline:suites.candidate
if(scoreDir!=='results/native-'+expected)throw Error('Unexpected music suite: '+scoreDir)
if(import.meta.main)console.log('Verified '+expected)
