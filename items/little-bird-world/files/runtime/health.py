#!/usr/bin/env python3
"""Is Pip alive? His whole life and mind run in the cloud (backend/worker.js); the Mac only checks on him.
  health.py          exit 0 = alive or paused on purpose; exit 1 = stuck (guardian re-runs, then the evening summary)
  health.py --usage  how much of the free daily thinking allowance he has used
A stuck Pip gets one nudge (unpausing an unpaused world re-arms his clock and changes nothing else)."""
import json,subprocess,sys,time,urllib.request
URL='https://pip-world-engine.madlad-taps.workers.dev'
def call(secret,path,body=None):
 req=urllib.request.Request(URL+path,data=None if body is None else json.dumps(body).encode(),headers={'Authorization':'Bearer '+secret,'Content-Type':'application/json','User-Agent':'PipWorld/2.0','X-Pip-Agent':'1'})
 for i in range(3):
  try:
   with urllib.request.urlopen(req,timeout=20) as r:return json.load(r)
  except Exception as e:
   if i==2:raise
   time.sleep(8)
def main():
 secret=subprocess.check_output(['/usr/bin/security','find-generic-password','-s','pip-world','-a','agent','-w'],text=True,timeout=20).strip()
 try:c=call(secret,'/check')
 except Exception as e:print('Pip cannot be reached: '+str(e)[:120]);return 1
 u=c['usage']
 if '--usage' in sys.argv:
  print(f"Today: {u['neurons']} of {u['free']} free units used (he stops at {u['cap']}), {u['calls']} calls {u['by']}, {u['moves24']} things done in 24 h, on {u['model']}")
  for d in u['days']:print(f"  {d['day']}: {round(d['neurons'])} units, {d['calls']} calls")
  return 0
 if c['paused']:print('Pip is paused on purpose');return 0
 if not c['ok']:
  call(secret,'/pause',{'paused':False});time.sleep(15);c=call(secret,'/check')
 print('Pip is alive' if c['ok'] else 'Pip is stuck: last clock tick '+str(c['health']['lastTick'])+', last error '+str(c['health']['lastError']));return 0 if c['ok'] else 1
if __name__=='__main__':sys.exit(main())
