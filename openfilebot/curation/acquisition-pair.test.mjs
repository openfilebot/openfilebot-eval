// Windows entry point. Project only the media paragraph, never the full profile.
// Test both prompt pairs against one pinned offline evaluator in disposable WSLC roots.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {dirname} from 'node:path'
const before='ac9cf985f72ae073d3ee8aa427559a6b3c5202bd'
const after='87664e6870502c6bd0be1f38758471a81a5c7e41'
const runner='4aabe912955ea1f20bf0e889ff65b99f4be56566'
const skills=['acquisition','chaptering','release-gating','wallet-ops']
const acquisition='playbooks/music/skills/acquisition/SKILL.md'
function paired(policy,skill,updated){
  assert.equal(policy.includes('waitMs=0'),updated,'Media policy mismatch')
  assert.equal(/queue-only.*waitMs.*stop at the returned job ID/i.test(skill),updated,'Acquisition mismatch')
}
if(process.platform==='win32'){
  const git=(repo,rev,path)=>execFileSync('git',['-C',repo,'show',rev+':'+path],{encoding:'utf8'})
  const common={}
  for(const name of 'music.json music.mjs capabilities.mjs interpret.mjs coverage.mjs reserve.mjs reliability.mjs loop.mjs native.mjs native-tools.mjs native-audio.py confine.py mp3.py openrouter.mjs package-lock.json runtime.mjs transport.mjs steps.mjs'.split(' ')){
    const path='curation/'+name
    let code=git('.',runner,'openfilebot/'+path)
    if(['native.mjs','steps.mjs'].includes(name)){
      const installed='/opt/agent/profile.acp.patch.yml'
      assert.equal(code.split(installed).length,2)
      code=code.replace(installed,'media.txt')
    }
    common[path]=code
  }
  const pairs=[before,after].map((rev,i)=>{
    const read=path=>git('../../openfilebot',rev,path)
    const policies=read('docker/mausbot/profile.acp.patch.yml').match(/MEDIA REQUESTS: .*?Publish only when authorized\./g)
    assert.equal(policies?.length,1)
    const files={'media.txt':policies[0]}
    for(const path of ['playbooks/music/bot.md',...skills.map(s=>'playbooks/music/skills/'+s+'/SKILL.md')])
      files[path]=read(path)
    paired(files['media.txt'],files[acquisition],!!i)
    return files
  })
  assert.deepEqual(Object.keys(pairs[0]).filter(k=>pairs[0][k]!==pairs[1][k]),['media.txt',acquisition])
  assert.throws(()=>paired(pairs[0]['media.txt'],pairs[1][acquisition],true),/policy mismatch/)
  assert.throws(()=>paired(pairs[1]['media.txt'],pairs[0][acquisition],true),/Acquisition mismatch/)
  const reports=pairs.map((files,i)=>JSON.parse(execFileSync('wslc.exe',
    ['exec','-i','-w','/repo/openfilebot','openfilebot-eval-dev','node','curation/acquisition-pair.test.mjs',String(i)],
    {input:JSON.stringify({...common,...files}),encoding:'utf8'})))
  for(const key of ['workflow','steps'])assert.notEqual(reports[0][key],reports[1][key])
  console.log('PASS: isolated acquisition pair, mixed pairs rejected, offline only',reports)
}else if(['0','1'].includes(process.argv[2])){
  const files=JSON.parse(readFileSync(0,'utf8'))
  const dir=mkdtempSync('/tmp/music-pair-')
  try{
    for(const [path,body] of Object.entries(files)){
      assert.match(path,/^(?:media\.txt|curation\/[\w-]+\.\w+|playbooks\/music\/(?:bot\.md|skills\/[\w-]+\/SKILL\.md))$/)
      mkdirSync(dirname(dir+'/'+path),{recursive:true})
      writeFileSync(dir+'/'+path,body,{flag:'wx'})
    }
    process.chdir(dir)
    process.env.HAROLD_BOT_MD=dir+'/playbooks/music/bot.md'
    const {registry,harold}=await import(dir+'/curation/native-tools.mjs')
    assert.equal(harold.botMdPath,dir+'/playbooks/music/bot.md')
    const api=await registry('/nonexistent')
    const reply=await api.call('skill',{name:'acquisition'})
    assert.ok(!reply.error&&reply.text.includes(files[acquisition].replace(/^---\n[\s\S]*?\n---\n/,'').trim()))
    paired(files['media.txt'],reply.text,process.argv[2]==='1')
    const {scoreDir}=await import(dir+'/curation/native.mjs')
    const {suite}=await import(dir+'/curation/steps.mjs')
    console.log(JSON.stringify({workflow:scoreDir,steps:suite}))
  }finally{
    process.chdir('/repo/openfilebot')
    rmSync(dir,{recursive:true,force:true})
  }
}else console.log('SKIP: run node curation/acquisition-pair.test.mjs from Windows for both revisions')
