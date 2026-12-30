import {createInterface} from 'node:readline'
import {Workflow} from './workflow.mjs'
import {publicCase} from './dataset.mjs'
let active
try{
  for await(const line of createInterface({input:process.stdin,terminal:false})){
    const msg=JSON.parse(line)
    if(msg.id){
      active?.close()
      const generated=msg.caseKey?publicCase(msg.caseKey,msg.id):null
      active=new Workflow(generated?.split||msg.split||'dev',msg.id,false,generated)
      console.log(JSON.stringify({body:active.body()}))
      continue
    }
    const result=msg.stop?active.finish(null,msg.stop):active.step(msg.choice)
    console.log(JSON.stringify(result?{result}:{body:active.body()}))
    if(result){active.close();active=null}
  }
}finally{active?.close()}
