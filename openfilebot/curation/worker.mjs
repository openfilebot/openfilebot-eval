import {createInterface} from 'node:readline'
import {Workflow} from './workflow.mjs'
let active
try{
  for await(const line of createInterface({input:process.stdin,terminal:false})){
    const msg=JSON.parse(line)
    if(msg.id){
      active?.close()
      active=new Workflow(msg.split||'dev',msg.id)
      console.log(JSON.stringify({body:active.body()}))
      continue
    }
    const result=msg.stop?active.finish(null,msg.stop):active.step(msg.choice)
    console.log(JSON.stringify(result?{result}:{body:active.body()}))
    if(result){active.close();active=null}
  }
}finally{active?.close()}
