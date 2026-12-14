#!/usr/bin/env python3
"""One bounded local-model turn. The model never receives a tool for executing code."""
import contextlib,fcntl,json,os,pathlib,subprocess,sys,tempfile,time,urllib.request,urllib.error
ROOT=pathlib.Path(__file__).resolve().parents[1]
LOOP=pathlib.Path.home()/'JesseOS/workspace/loops/pip-world'
STATE=LOOP/'state';STATE.mkdir(parents=True,exist_ok=True)
def write_json(path,value):
 tmp=path.with_suffix('.tmp');tmp.write_text(json.dumps(value));tmp.replace(path)
def read_status():
 try:return json.loads((STATE/'status.json').read_text())
 except (OSError,ValueError):return {}
def token():return subprocess.check_output(['/usr/bin/security','find-generic-password','-s','pip-world','-a','agent','-w'],text=True,timeout=10).strip()
def api(config,secret,path,body=None):
 data=None if body is None else json.dumps(body).encode();req=urllib.request.Request(config['url']+path,data=data,headers={'Authorization':'Bearer '+secret,'Content-Type':'application/json','User-Agent':'PipWorld/1.0'})
 try:
  with urllib.request.urlopen(req,timeout=25) as response:return json.load(response)
 except urllib.error.HTTPError as e:
  try:message=json.load(e).get('error','Request rejected')
  except Exception:message='HTTP '+str(e.code)
  raise RuntimeError(message)
def parse(text):
 decoder=json.JSONDecoder()
 for i,c in enumerate(text):
  if c=='{':
   try:
    obj,_=decoder.raw_decode(text[i:])
    if isinstance(obj,dict) and isinstance(obj.get('actions'),list) and 'say' in obj and 'goal' in obj:return obj
   except ValueError:pass
 raise RuntimeError('Model did not produce a complete world decision')
def infer(config,system,prompt):
 observation=json.loads(prompt)
 base=pathlib.Path(config['temp']);base.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='pip-',dir=base) as tmp:
  f=pathlib.Path(tmp)/'prompt.txt'
  tokenizer=str(pathlib.Path(config['binary']).with_name('llama-tokenize'))
  for attempt in range(8):
   f.write_text('<|im_start|>system\n'+system+'<|im_end|>\n<|im_start|>user\n'+json.dumps(observation,separators=(',',':'),ensure_ascii=False)+'<|im_end|>\n<|im_start|>assistant\n')
   result=subprocess.run([tokenizer,'--model',config['model'],'--file',str(f),'--ids','--offline','--log-disable'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,timeout=20)
   if result.returncode:raise RuntimeError('Could not count model context tokens')
   count=len(json.loads(result.stdout))
   if count<=3000:break
   if len(observation.get('objects',[]))>6:observation['objects']=observation['objects'][:max(6,len(observation['objects'])//2)]
   elif len(observation.get('messages',[]))>1:observation['messages']=observation['messages'][:1]
   else:observation['recent']=[];observation['notes']=observation.get('notes',[])[:2];observation['lastResults']=observation.get('lastResults',[])[:2]
  else:raise RuntimeError('Minimal observation exceeds model context')
  args=[config['binary'],'--model',config['model'],'--threads','2','--threads-batch','2','--ctx-size','4096','--predict','900','--batch-size','128','--ubatch-size','64','--device','none','--gpu-layers','0','--no-op-offload','--prio','-1','--poll','0','--offline','--single-turn','--simple-io','--no-display-prompt','--log-disable','--file',str(f),'--json-schema-file',str(ROOT/'runtime/decision.schema.json')]
  start=time.monotonic()
  proc=subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,stdin=subprocess.DEVNULL,text=True,timeout=420,env={**os.environ,'OMP_NUM_THREADS':'2'})
  if proc.returncode:raise RuntimeError('Local inference exited '+str(proc.returncode)+': '+proc.stderr[-240:])
  return parse(proc.stdout),round(time.monotonic()-start,1),[m['id'] for m in observation.get('messages',[])]
def main():
 config=json.loads((STATE/'config.json').read_text());secret=token()
 if '--health' in sys.argv:
  snap=api(config,secret,'/snapshot');status=read_status();now=time.time();fresh=now-status.get('checkedAt',0)<1200
  if snap['world']['paused']:print('Pip is intentionally paused');return 0
  if not fresh:print('Pip runner heartbeat is stale');return 1
  if status.get('status')=='error':print('Pip runner reports: '+status.get('error','unknown error'));return 1
  last=snap['world'].get('lastDecision');good=last and now-last/1000<1800
  print('Pip decisions are fresh' if good else 'Pip has no recent successful decision');return 0 if good else 1
 with (STATE/'run.lock').open('w') as lock:
  try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
  except BlockingIOError:print('Pip is already thinking');return 0
  status=read_status();now=time.time()
  if status.get('retryAfter',0)>now:
   status['checkedAt']=now;write_json(STATE/'status.json',status);print('Pip circuit is cooling down');return 1
  lease=None
  try:
   result=api(config,secret,'/lease',{})
   if result.get('skip'):
    write_json(STATE/'status.json',{**status,'checkedAt':now,'status':result['skip']});print('Pip:',result['skip']);return 0
   lease=result['lease'];decision,elapsed,seen=infer(config,result['system'],result['prompt'])
   committed=api(config,secret,'/commit',{'lease':lease,'decision':decision,'seenMessageIds':seen})
   if not committed.get('ok'):raise RuntimeError('Decision commit was not acknowledged')
   # 2026-12-14: a turn where the world refused every action (e.g. building something that already exists) is a
   # normal game outcome: the turn was saved and Pip sees the refusals next turn. It was treated as a crash, which
   # tripped the 30-minute circuit breaker and the guardian. Only a long unbroken run of refused turns is a fault.
   refused=status.get('refusedTurns',0)+1 if decision['actions'] and not any(r.get('ok') for r in committed['results']) else 0
   if refused>=24:raise RuntimeError('Every proposed action was rejected for 24 turns in a row')
   write_json(STATE/'status.json',{'checkedAt':time.time(),'lastSuccess':time.time(),'status':'ok','revision':committed['revision'],'inferenceSeconds':elapsed,'failures':0,'refusedTurns':refused})
   print(json.dumps({'status':'ok','revision':committed['revision'],'inferenceSeconds':elapsed,'results':committed['results']}));return 0
  except Exception as e:
   message=str(e)[:240];failures=status.get('failures',0)+1
   if lease:
    with contextlib.suppress(Exception):api(config,secret,'/failure',{'lease':lease,'error':message})
   report={'checkedAt':time.time(),'status':'error','error':message,'failures':failures,'lastSuccess':status.get('lastSuccess'),'retryAfter':time.time()+1800 if failures>=2 else 0};write_json(STATE/'status.json',report)
   print(json.dumps({'status':'error','error':message,'failures':failures}))
   if failures==2:
    with contextlib.suppress(Exception):subprocess.run(['/usr/local/bin/python3',str(pathlib.Path.home()/'JesseOS/workspace/notify/notify.py'),'send','--subject','Pip’s mind needs attention','--body',message+' His world is saved. The local runner will retry after a 30-minute break.','--level','daily','--source','pip-world'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=20)
   return 1
if __name__=='__main__':sys.exit(main())
