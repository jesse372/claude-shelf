#!/usr/bin/env python3
"""Pip's mind runner. The model never receives a tool for executing code.

Two brains:
  chatgpt : Jesse's ChatGPT plan through `codex exec` (fast, smart). Used whenever the plan has allowance.
  local   : the tiny free model on the LaCie drive (slow). The fallback when ChatGPT is at its limit or switched off.

Run modes:
  agent.py --daemon   stay running; poll the world every few seconds and think when a turn is due
  agent.py            one tick (manual test)
  agent.py --health   guardian probe
  agent.py --usage    plain-words report of how much thinking Pip has done and on which brain

Switches (files in the loop's state folder): CHATGPT_OFF = local brain only.
"""
import contextlib,datetime,fcntl,json,os,pathlib,re,signal,subprocess,sys,tempfile,time,urllib.request,urllib.error
ROOT=pathlib.Path(__file__).resolve().parents[1]
LOOP=pathlib.Path.home()/'JesseOS/workspace/loops/pip-world'
STATE=LOOP/'state';STATE.mkdir(parents=True,exist_ok=True)
USAGE=STATE/'usage.jsonl'
DEFAULTS={'chatgpt':{'enabled':True,'codex':'/usr/local/bin/codex','model':'gpt-6-luna','effort':'low','label':'ChatGPT (GPT-6 Luna)','timeout':120,'dailyCap':700},
          'pace':{'idle':300,'active':30,'note':8,'localIdle':300}}
class LimitReached(Exception):pass
class Stopping(BaseException):pass
def _stop(*_):raise Stopping()
def write_json(path,value):
 tmp=path.with_suffix('.tmp');tmp.write_text(json.dumps(value));tmp.replace(path)
def read_json(path):
 try:return json.loads(path.read_text())
 except (OSError,ValueError):return {}
def read_status():return read_json(STATE/'status.json')
def load_config():
 c=read_json(STATE/'config.json')
 for k,v in DEFAULTS.items():c[k]={**v,**c.get(k,{})}
 return c
def token():return subprocess.check_output(['/usr/bin/security','find-generic-password','-s','pip-world','-a','agent','-w'],text=True,timeout=10).strip()
def api(config,secret,path,body=None):
 data=None if body is None else json.dumps(body).encode();req=urllib.request.Request(config['url']+path,data=data,headers={'Authorization':'Bearer '+secret,'Content-Type':'application/json','User-Agent':'PipWorld/1.0','X-Pip-Agent':'1'})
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

# ---------- usage log ----------
def log_usage(**row):
 row['at']=round(time.time())
 with USAGE.open('a') as f:f.write(json.dumps(row)+'\n')
def usage_rows(since):
 rows=[]
 with contextlib.suppress(OSError):
  for line in USAGE.open():
   with contextlib.suppress(ValueError):
    r=json.loads(line)
    if r.get('at',0)>=since:rows.append(r)
 return rows
def midnight():return datetime.datetime.now().replace(hour=0,minute=0,second=0,microsecond=0).timestamp()

# ---------- ChatGPT brain ----------
def chatgpt_state():return read_json(STATE/'chatgpt.json')
def chatgpt_ready(config):
 c=config['chatgpt']
 if not c['enabled'] or (STATE/'CHATGPT_OFF').exists():return False
 if chatgpt_state().get('blockedUntil',0)>time.time():return False
 return sum(1 for r in usage_rows(midnight()) if r.get('brain')=='chatgpt' and r.get('ok'))<c['dailyCap']
def limit_reset(message):
 """When the plan names a reset ('try again at 10:50 PM' or 'try again at Dec 20th, 2026 4:26 PM'), wait until then.
 Anything we cannot read = one probe in 3 hours."""
 now=datetime.datetime.now()
 m=re.search(r'try again at ([A-Z][a-z]{2})[a-z]* (\d{1,2})(?:st|nd|rd|th)?,? (\d{4}),? (\d{1,2}):(\d{2})\s*([AP]M)',message)
 if m:
  with contextlib.suppress(ValueError):
   h=int(m.group(4))%12+(12 if m.group(6).upper()=='PM' else 0)
   return datetime.datetime.strptime(f"{m.group(1)} {m.group(2)} {m.group(3)} {h}:{m.group(5)}",'%b %d %Y %H:%M').timestamp()+180
 m=re.search(r'try again at (\d{1,2}):(\d{2})\s*([AP]M)',message,re.I)
 if m:
  h=int(m.group(1))%12+(12 if m.group(3).upper()=='PM' else 0);t=now.replace(hour=h,minute=int(m.group(2)),second=0,microsecond=0)
  if t<=now:t+=datetime.timedelta(days=1)
  return t.timestamp()+180
 return time.time()+3*3600
def infer_chatgpt(config,system,prompt,trigger):
 c=config['chatgpt'];base=pathlib.Path(config['temp']);base.mkdir(parents=True,exist_ok=True)
 extra='\n\nYou have no tools here: do not run commands or read files. Answer with the JSON object only.'
 with tempfile.TemporaryDirectory(prefix='pip-gpt-',dir=base) as tmp:
  out=pathlib.Path(tmp)/'answer.txt'
  # Empty folder, read-only sandbox, Jesse's Codex config (plugins, browser, computer use, full disk access) NOT loaded.
  args=[c['codex'],'exec','--ignore-user-config','--ignore-rules','--ephemeral','--skip-git-repo-check','-s','read-only','-C',tmp,'-m',c['model'],'-c','model_reasoning_effort='+c['effort'],'--json','-o',str(out),'-']
  start=time.monotonic()
  proc=subprocess.run(args,input=system+extra+'\n\nWhat you can see right now:\n'+prompt,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,timeout=c['timeout'],cwd=tmp)
  elapsed=round(time.monotonic()-start,1);tokens=None;error=''
  for line in proc.stdout.splitlines():
   with contextlib.suppress(ValueError,AttributeError):
    e=json.loads(line)
    if e.get('type')=='turn.completed':tokens=e.get('usage')
    if e.get('type') in ('error','turn.failed'):error=e.get('message') or (e.get('error') or {}).get('message') or error
  if re.search(r'usage limit|rate limit|purchase more credits',error,re.I):
   until=limit_reset(error);write_json(STATE/'chatgpt.json',{**chatgpt_state(),'blockedUntil':until,'lastLimit':time.time(),'lastLimitMessage':error[:240]})
   log_usage(brain='chatgpt',ok=False,limit=True,trigger=trigger,seconds=elapsed);raise LimitReached(error[:200])
  if proc.returncode or not out.exists():
   log_usage(brain='chatgpt',ok=False,trigger=trigger,seconds=elapsed);raise RuntimeError('ChatGPT did not answer: '+(error or proc.stderr[-200:] or 'no output'))
  try:decision=parse(out.read_text())
  except RuntimeError:
   log_usage(brain='chatgpt',ok=False,trigger=trigger,seconds=elapsed,tokens=tokens);raise
  log_usage(brain='chatgpt',ok=True,trigger=trigger,seconds=elapsed,tokens=tokens)
  return decision,elapsed,[m['id'] for m in json.loads(prompt).get('messages',[])],c['label']

# ---------- local brain (free fallback) ----------
def infer_local(config,system,prompt,trigger):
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
   if isinstance(observation.get('places'),dict) and len(observation['places'])>6:observation['places']={k:v.split(':')[-1].strip() for k,v in list(observation['places'].items())[:10]}
   elif len(observation.get('objects',[]))>6:observation['objects']=observation['objects'][:max(6,len(observation['objects'])//2)]
   elif len(observation.get('messages',[]))>1:observation['messages']=observation['messages'][:1]
   else:observation['recent']=[];observation['notes']=observation.get('notes',[])[:2];observation['lastResults']=observation.get('lastResults',[])[:2]
  else:raise RuntimeError('Minimal observation exceeds model context')
  args=[config['binary'],'--model',config['model'],'--threads','2','--threads-batch','2','--ctx-size','4096','--predict','900','--batch-size','128','--ubatch-size','64','--device','none','--gpu-layers','0','--no-op-offload','--prio','-1','--poll','0','--offline','--single-turn','--simple-io','--no-display-prompt','--log-disable','--file',str(f),'--json-schema-file',str(ROOT/'runtime/decision.schema.json')]
  start=time.monotonic()
  proc=subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,stdin=subprocess.DEVNULL,text=True,timeout=420,env={**os.environ,'OMP_NUM_THREADS':'2'})
  if proc.returncode:raise RuntimeError('Local inference exited '+str(proc.returncode)+': '+proc.stderr[-240:])
  elapsed=round(time.monotonic()-start,1);log_usage(brain='local',ok=True,trigger=trigger,seconds=elapsed)
  return parse(proc.stdout),elapsed,[m['id'] for m in observation.get('messages',[])],'Qwen2.5 1.5B · local'
def think(config,system,prompt,trigger):
 if chatgpt_ready(config):
  try:return infer_chatgpt(config,system,prompt,trigger)
  except LimitReached as e:print('Pip: ChatGPT plan is at its limit, using the free brain until it resets ('+str(e)[:120]+')',flush=True)
 return infer_local(config,system,prompt,trigger)

def usage_summary(config):
 """What the app shows Jesse: how much Pip has thought, on which brain, and whether the plan is at its limit."""
 def block(rows):
  g=[r for r in rows if r.get('brain')=='chatgpt' and r.get('ok')];tok=lambda k:sum((r.get('tokens') or {}).get(k,0) for r in g)
  return {'chatgpt':len(g),'free':sum(1 for r in rows if r.get('brain')=='local' and r.get('ok')),'note':sum(1 for r in g if r.get('trigger')=='note'),'watched':sum(1 for r in g if r.get('trigger')=='visitor'),'alone':sum(1 for r in g if r.get('trigger') not in ('note','visitor')),'tokensIn':tok('input_tokens'),'tokensOut':tok('output_tokens'),'seconds':round(sum(r.get('seconds',0) for r in g)/len(g),1) if g else None,'limitHits':sum(1 for r in rows if r.get('limit'))}
 now=time.time();st=chatgpt_state();week=usage_rows(now-7*86400)
 return {'today':block([r for r in week if r['at']>=midnight()]),'week':block(week),'chatgptOn':config['chatgpt']['enabled'] and not (STATE/'CHATGPT_OFF').exists(),'blockedUntil':round(st.get('blockedUntil',0)*1000) if st.get('blockedUntil',0)>now else 0,'lastLimit':round(st.get('lastLimit',0)*1000),'dailyCap':config['chatgpt']['dailyCap'],'model':config['chatgpt']['label'],'pace':config['pace']}
def push_usage(config,secret):
 with contextlib.suppress(Exception):api(config,secret,'/usage',usage_summary(config))

# ---------- one tick ----------
def tick(config,secret,quiet=False):
 """Returns (exit code, seconds until the next poll is worthwhile)."""
 status=read_status();now=time.time();say=(lambda *a:None) if quiet else (lambda *a:print(*a,flush=True))
 if status.get('retryAfter',0)>now:
  status['checkedAt']=now;write_json(STATE/'status.json',status);say('Pip circuit is cooling down');return 1,30
 lease=None;pace=config['pace'];gpt=chatgpt_ready(config)
 try:
  # With only the slow free brain there is no point asking for fast turns: each one takes minutes.
  result=api(config,secret,'/lease',{'idle':pace['idle'] if gpt else pace['localIdle'],'active':pace['active'] if gpt else pace['localIdle'],'note':pace['note']})
  if result.get('skip'):
   write_json(STATE/'status.json',{**status,'checkedAt':now,'status':result['skip'] if status.get('status')!='ok' or result['skip']=='paused' else 'ok'});say('Pip:',result['skip'])
   return 0,(5 if result.get('visitorPresent') else 10)
  lease=result['lease'];trigger=result.get('trigger','alone');decision,elapsed,seen,label=think(config,result['system'],result['prompt'],trigger)
  committed=api(config,secret,'/commit',{'lease':lease,'decision':decision,'seenMessageIds':seen,'model':label})
  if not committed.get('ok'):raise RuntimeError('Decision commit was not acknowledged')
  # 2026-12-14: a turn where the world refused every action (e.g. building something that already exists) is a
  # normal game outcome: the turn was saved and Pip sees the refusals next turn. Only a long unbroken run is a fault.
  refused=status.get('refusedTurns',0)+1 if decision['actions'] and not any(r.get('ok') for r in committed['results']) else 0
  if refused>=24:raise RuntimeError('Every proposed action was rejected for 24 turns in a row')
  write_json(STATE/'status.json',{'checkedAt':time.time(),'lastSuccess':time.time(),'status':'ok','revision':committed['revision'],'inferenceSeconds':elapsed,'failures':0,'refusedTurns':refused,'brain':label})
  push_usage(config,secret)
  print(json.dumps({'status':'ok','brain':label,'trigger':trigger,'revision':committed['revision'],'inferenceSeconds':elapsed,'say':decision.get('say','')[:120],'results':committed['results']}),flush=True);return 0,5
 except Stopping:
  if lease:
   with contextlib.suppress(Exception):api(config,secret,'/failure',{'lease':lease,'error':'Runner restarted mid-thought'})
  raise
 except subprocess.TimeoutExpired:
  # 2026-12-14: the Mac was busy (reels rendering) and Pip's thinking ran out of time. Not a fault: skip this turn.
  if lease:
   with contextlib.suppress(Exception):api(config,secret,'/failure',{'lease':lease,'error':'Mac busy, turn skipped'})
  write_json(STATE/'status.json',{**status,'checkedAt':time.time(),'status':'busy','failures':0,'retryAfter':0});print('Pip: Mac busy, turn skipped',flush=True);return 0,20
 except Exception as e:
  message=str(e)[:240];failures=status.get('failures',0)+1
  if lease:
   with contextlib.suppress(Exception):api(config,secret,'/failure',{'lease':lease,'error':message})
   push_usage(config,secret)
  report={'checkedAt':time.time(),'status':'error','error':message,'failures':failures,'lastSuccess':status.get('lastSuccess'),'retryAfter':time.time()+1800 if failures>=2 else 0};write_json(STATE/'status.json',report)
  print(json.dumps({'status':'error','error':message,'failures':failures}),flush=True)
  if failures==2:
   with contextlib.suppress(Exception):subprocess.run(['/usr/local/bin/python3',str(pathlib.Path.home()/'JesseOS/workspace/notify/notify.py'),'send','--subject','Pip’s mind needs attention','--body',message+' His world is saved. The runner will retry after a 30-minute break.','--level','daily','--source','pip-world'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=20)
  return 1,60

def usage_report(config):
 def block(title,rows):
  g=[r for r in rows if r.get('brain')=='chatgpt' and r.get('ok')];l=[r for r in rows if r.get('brain')=='local' and r.get('ok')]
  tok=lambda k:sum((r.get('tokens') or {}).get(k,0) for r in g)
  by={t:sum(1 for r in g if r.get('trigger')==t) for t in ('note','visitor','alone')}
  print(f"{title}: {len(g)} ChatGPT thoughts ({by['note']} answering notes, {by['visitor']} while watched, {by['alone']} alone), {len(l)} free-brain thoughts")
  if g:print(f"   ChatGPT tokens in {tok('input_tokens'):,} (of which cached {tok('cached_input_tokens'):,}), out {tok('output_tokens'):,}; average {sum(r['seconds'] for r in g)/len(g):.0f}s a thought")
  hits=[r for r in rows if r.get('limit')]
  if hits:print(f"   plan limit hit {len(hits)} time(s), last at "+datetime.datetime.fromtimestamp(hits[-1]['at']).strftime('%a %H:%M'))
 now=time.time();block('Today',usage_rows(midnight()));block('Last 24 hours',usage_rows(now-86400));block('Last 7 days',usage_rows(now-7*86400))
 st=chatgpt_state()
 if (STATE/'CHATGPT_OFF').exists():print('ChatGPT brain is switched OFF (state/CHATGPT_OFF).')
 elif st.get('blockedUntil',0)>now:print('ChatGPT plan is at its limit; Pip is on the free brain until '+datetime.datetime.fromtimestamp(st['blockedUntil']).strftime('%a %H:%M')+'.')
 else:print('ChatGPT brain is available. Daily cap '+str(config['chatgpt']['dailyCap'])+' thoughts.')

def main():
 config=load_config();secret=token()
 if '--usage' in sys.argv:usage_report(config);return 0
 if '--health' in sys.argv:
  snap=api(config,secret,'/snapshot');status=read_status();now=time.time();fresh=now-status.get('checkedAt',0)<1200
  if snap['world']['paused']:print('Pip is intentionally paused');return 0
  if not fresh:print('Pip runner heartbeat is stale');return 1
  if status.get('status')=='error':print('Pip runner reports: '+status.get('error','unknown error'));return 1
  # Thinking right now (the free brain takes minutes) is healthy: restarting the runner mid-thought only throws the thought away.
  last=snap['world'].get('lastDecision');age=now-last/1000 if last else 1e9;good=age<10800 or (snap['health'].get('thinking') and age<43200)
  print('Pip decisions are fresh' if good else 'Pip has no recent successful decision');return 0 if good else 1
 with (STATE/'run.lock').open('w') as lock:
  try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
  except BlockingIOError:print('Pip is already thinking');return 0
  if '--daemon' not in sys.argv:return tick(config,secret)[0]
  signal.signal(signal.SIGTERM,_stop);print('Pip runner started',flush=True);push_usage(config,secret)
  while True:
   try:config=load_config();_,wait=tick(config,secret,quiet=True)
   except Stopping:print('Pip runner stopping',flush=True);return 0
   except Exception as e:print('Pip runner tick failed: '+str(e)[:200],flush=True);wait=60
   time.sleep(wait)
if __name__=='__main__':sys.exit(main())
