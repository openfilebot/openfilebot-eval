// Metadata only; no provider client and no inference.
import {status} from './native.mjs'
import {setTimeout as wait} from 'node:timers/promises'
export const observe=status
if(import.meta.main){
  let last
  do{
    const state=status(),line=JSON.stringify(state)
    if(line!==last)console.log(line)
    last=line
    if(!process.argv.includes('--watch')||state.stop||(!state.locked&&state.state))break
    await wait(2000)
  }while(true)
}
