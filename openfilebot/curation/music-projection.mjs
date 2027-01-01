// New comparisons only. Resolve the music branch, not the first policy in YAML.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {runInNewContext} from 'node:vm'

const yaml=createRequire('/usr/local/lib/node_modules/@deepseek-ai/dsh/package.json')('yaml')
export function project(harold){
  if(harold.botMdPath!==resolve('playbooks/music/bot.md')||
     harold.domainMdPath!==resolve('playbooks/music/domain.md'))throw Error('Unpinned music playbook')
  const profile=yaml.parse(readFileSync('profile.acp.patch.yml','utf8'),{logLevel:'silent'})
  const prefixes=profile.filter(p=>p.id==='system-prompt')
  if(prefixes.length!==1)throw Error('Ambiguous ACP profile')
  const env={HAVEN_DOMAIN:'music',HAVEN_AGENT_NAME:'Harold'}
  const rendered=runInNewContext(prefixes[0].config.personaPrefix,{process:{env}},{timeout:1000})
  const policies=rendered.split('\n').filter(line=>/^(MEDIA|MUSIC) REQUESTS: /.test(line))
  const domain=readFileSync(harold.domainMdPath,'utf8').replaceAll('\r\n','\n').trim()
  if(policies.length!==1||!domain||!harold.soul.trim())throw Error('Incomplete music context')
  return [policies[0],domain,harold.soul].join('\n')
}
