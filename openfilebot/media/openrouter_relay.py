"""Single-use HTTPS transport. Run only inside the approved host-scoped credential wrapper."""
import json
import os
from pathlib import Path
import sys
import uuid
import requests

def submit(request, post):
    key=str(uuid.UUID(request['id']))
    body=request['body']
    if body['model']!='openai/gpt-4.1-mini' or body.get('max_tokens')!=384 or body.get('stream') is not False:
        raise ValueError('Unexpected model or generation settings')
    if set(body)-{'model','messages','tools','temperature','seed','max_tokens','stream'}:
        raise ValueError('Unexpected request field')
    if sum(m['role']=='user' for m in body['messages'])!=1:
        raise ValueError('Expected one user request')
    response=post('https://openrouter.ai/api/v1/chat/completions',json=body,timeout=130,allow_redirects=False)
    if response.status_code!=200:
        return {'id':key,'error':response.status_code}
    data=response.json()
    if not data.get('choices') or data.get('error'):
        return {'id':key,'error':502}
    choice=data['choices'][0]
    message=choice['message']
    return {'id':key,'choices':[{'finish_reason':choice.get('finish_reason'),
        'message':{k:message[k] for k in ('content','tool_calls') if k in message}}],
        'usage':{k:v for k,v in (data.get('usage') or {}).items() if k in ('prompt_tokens','completion_tokens','total_tokens')}}

if __name__=='__main__':
    if not os.environ.get('HTTPS_PROXY'):
        sys.exit('Credential transport required')
    source,target=map(Path,sys.argv[1:])
    req=json.loads(source.read_text())
    try:
        output=submit(req,requests.post)
    except requests.RequestException:
        output={'id':req['id'],'error':503}
    target.write_text(json.dumps(output))
    print('reply',output.get('error',200))
