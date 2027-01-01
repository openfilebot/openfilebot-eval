import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

// Keep historical runner sources immutable. Replace only their context inputs
// in the new snapshot; leave session restrictions, task data and grading intact.
export function stageMusic(files,sha){
  if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Full production commit required')
  for(const path of ['docker/mausbot/profile.acp.patch.yml','playbooks/music/bot.md',
    'playbooks/music/domain.md',...['acquisition','chaptering','release-gating','wallet-ops']
      .map(name=>'playbooks/music/skills/'+name+'/SKILL.md')]){
    files[path.replace('docker/mausbot/','')]=execFileSync('git',['-C','../../openfilebot','show',sha+':'+path])
  }
  files['curation/music-projection.mjs']=Buffer.from(readFileSync(new URL('./music-projection.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n'))
  for(const path of ['curation/native.mjs','curation/steps.mjs']){
    if(path.endsWith('/steps.mjs')&&!files[path])continue
    const source=files[path].toString()
    const start="const policy=read('/opt/agent/profile.acp.patch.yml')"
    const end='const system=[policy,harold.soul,'
    const i=source.indexOf(start),j=source.indexOf(end)
    if(i<0||j<i||source.lastIndexOf(start)!==i||source.lastIndexOf(end)!==j||
       !source.slice(j+end.length).trimStart().startsWith("'Session restrictions override other workflows."))throw Error('Unexpected prompt layout: '+path)
    files[path]=Buffer.from(source.slice(0,i).replace('// Use the installed policy, not a second, benchmark-specific routing prompt.\n','')+
      "import {project} from './music-projection.mjs'\nconst system=[project(harold),"+source.slice(j+end.length))
  }
}
