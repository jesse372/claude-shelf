// Pip's world engine: one Durable Object holding his whole life. The Mac runner asks for a turn (/lease),
// thinks, and hands back a decision (/commit). Jesse's app talks to it through the pip-app Worker.
import {DurableObject} from 'cloudflare:workers';
import {initialWorld,advance,applyDecision,remember,observation,migrate,perth,SYSTEM,PLACES,ITEMS,PLACE_SCALE,NEAR} from '../shared/world.js';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const GIFTS={seeds:{line:'a handful of seeds',need:'food',by:.45},pebble:{line:'a smooth shiny pebble',need:'joy',by:.3},feather:{line:'a bright feather he found',need:'curiosity',by:.3},song:{line:'a song, whistled just for you',need:'calm',by:.35},story:{line:'a story from his day',need:'social',by:.35},shells:{line:'five shells to spend in town',need:'joy',by:.15,shells:5}};
export class PipWorld extends DurableObject{
 constructor(ctx,env){super(ctx,env);ctx.blockConcurrencyWhile(async()=>{ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS world (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');if(!this.read())this.write({world:initialWorld(),lease:null,snapshots:[],lastAgent:null,lastError:null,lastVisitor:null,usage:null});});}
 read(){const row=this.ctx.storage.sql.exec('SELECT data FROM world WHERE id=1').toArray()[0];if(!row)return null;const d=JSON.parse(row.data);migrate(d.world);return d;}
 write(data){this.ctx.storage.sql.exec('INSERT INTO world(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',JSON.stringify(data));}
 async request(path,method,body,agent){
  const d=this.read(),s=d.world,now=Date.now(),t=perth(now);
  const present=()=>!!d.lastVisitor&&now-d.lastVisitor<180000;
  const str=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
  // Something Jesse did: Pip hears about it on his next thought (which the runner makes within seconds).
  const hear=(line,chat)=>{if(s.messages.length>=12)s.messages.shift();s.messages.push({id:crypto.randomUUID(),text:line,at:now});remember(s,line,'visitor',now);if(chat){s.chat.push({id:'c'+(++s.seq),...chat,at:now});s.chat=s.chat.slice(-200);}d.lastVisitor=now;s.revision++;};

  // The town never changes, so the app fetches it once instead of with every snapshot.
  if(path==='/places')return {places:PLACES,items:ITEMS,scale:PLACE_SCALE,near:NEAR};
  if(path==='/snapshot'){
   // A snapshot that does not come from the Mac runner is Jesse looking at Pip's world.
   if(!agent&&(!d.lastVisitor||now-d.lastVisitor>15000)){d.lastVisitor=now;this.write(d);}
   advance(s,now);return {world:s,health:{lastAgent:d.lastAgent,lastError:d.lastError,thinking:!!d.lease&&d.lease.expires>now,leaseExpires:d.lease?.expires||null,lastVisitor:d.lastVisitor||null,visitorPresent:present(),asleep:t.asleep,clock:t.clock,runnerOnline:!!d.lastAgent&&now-d.lastAgent<120000},usage:d.usage||null,undoAvailable:d.snapshots.length>0};
  }
  if(path==='/lease'){
   d.lastAgent=now;if(s.paused){this.write(d);return {skip:'paused'};}if(d.lease&&d.lease.expires>now){this.write(d);return {skip:'busy'};}
   // How soon Pip thinks again: at once when Jesse has said or given something, quickly while he is watching,
   // slowly when alone, and hardly at all while asleep (22:00-06:00 Perth) apart from one bedtime turn for his diary.
   const sec=(v,min,dflt)=>typeof v==='number'&&Number.isFinite(v)?clip(v,min,3600):dflt;
   const bedtime=t.hour>=22&&s.lastReflect!==t.day;
   const trigger=s.messages.length?'note':bedtime?'bedtime':t.asleep?'asleep':present()?'visitor':'alone';
   const gap=(trigger==='note'?sec(body.note,5,8):trigger==='bedtime'?60:trigger==='asleep'?sec(body.asleep,600,3600):trigger==='visitor'?sec(body.active,15,30):sec(body.idle,60,300))*1000;
   if(s.lastDecision&&now-s.lastDecision<gap){this.write(d);return {skip:'not due',trigger,wait:Math.ceil((gap-(now-s.lastDecision))/1000),visitorPresent:present()};}
   advance(s,now);const seen=observation(s,now,trigger);d.lease={id:crypto.randomUUID(),expires:now+480000,messageIds:seen.messages.map(m=>m.id),trigger,day:t.day};this.write(d);
   return {lease:d.lease.id,system:SYSTEM,prompt:JSON.stringify(seen),trigger,visitorPresent:present()};
  }
  if(path==='/commit'){
   if(!d.lease||body.lease!==d.lease.id||d.lease.expires<now||s.paused)throw Error('Lease expired or cancelled');
   const before=structuredClone(s);const results=applyDecision(s,body.decision,now);
   if(typeof body.model==='string'&&body.model.trim()&&body.model.length<=40)s.model=body.model.trim();
   // When Jesse spoke, Pip's sentence is his answer: it goes into their conversation (unless he used "tell" himself).
   if(d.lease.trigger==='note'&&!(body.decision.actions||[]).some(a=>a&&a.type==='tell')){s.chat.push({id:'c'+(++s.seq),from:'pip',text:String(body.decision.say).slice(0,240),at:now});s.chat=s.chat.slice(-200);}
   if(d.lease.trigger==='bedtime')s.lastReflect=d.lease.day;
   d.snapshots.unshift(before);d.snapshots=d.snapshots.slice(0,10);const seen=Array.isArray(body.seenMessageIds)?body.seenMessageIds:[];s.messages=s.messages.filter(m=>!(d.lease.messageIds.includes(m.id)&&seen.includes(m.id)));
   d.lease=null;d.lastError=results.length&&!results.some(r=>r.ok)?'Pip’s proposed edits were rejected; he will see the feedback.':null;d.lastAgent=now;this.write(d);return {ok:true,revision:s.revision,results,lastDecision:s.lastDecision};
  }
  if(path==='/failure'){if(d.lease&&body.lease===d.lease.id){d.lease=null;d.lastError=String(body.error||'Pip’s mind did not answer').slice(0,180);d.lastAgent=now;this.write(d);}return {ok:true};}
  // The runner reports how much thinking Pip has done and on which brain, so the app can show it.
  if(path==='/usage'){if(!agent||typeof body!=='object')throw Error('Not allowed');d.usage={...body,reportedAt:now};this.write(d);return {ok:true};}

  if(path==='/message'){if(!str(body.text,400))throw Error('Write 1–400 characters');const text=body.text.trim();hear(s.person+' says: '+text,{from:'jesse',text});s.needs.social=clip(s.needs.social+.15,0,1);this.write(d);return {ok:true};}
  if(path==='/gift'){const g=GIFTS[body.kind];if(!g)throw Error('Unknown gift');if((s.gifts||[]).filter(x=>now-x.at<3600000).length>=6)throw Error('Pip has had plenty of gifts this hour');s.gifts=[{kind:body.kind,at:now},...(s.gifts||[])].slice(0,30);s.needs[g.need]=clip(s.needs[g.need]+g.by,0,1);if(g.shells)s.shells+=g.shells;hear(s.person+' gave you '+g.line+'.',{from:'jesse',text:'Gave Pip '+g.line.replace(' he found','').replace(', whistled just for you','').replace(' to spend in town','')+'.',gift:body.kind});this.write(d);return {ok:true};}
  if(path==='/answer'){const a=s.asks.find(x=>x.id===body.id&&x.status==='open');if(!a)throw Error('That request is no longer open');if(!['done','declined'].includes(body.status))throw Error('Answer done or declined');if(body.text!==undefined&&body.text!==''&&!str(body.text,600))throw Error('Keep the answer under 600 characters');
   a.status=body.status;a.answer=(body.text||'').trim();a.answeredAt=now;s.needs.joy=clip(s.needs.joy+(body.status==='done'?.3:-.05),0,1);
   hear(body.status==='done'?`${s.person} answered your request "${a.text}": ${a.answer||'(done, no words)'}`:`${s.person} said no to your request "${a.text}"${a.answer?': '+a.answer:'.'}`);this.write(d);return {ok:true};}
  if(path==='/promise'){const p=s.promises.find(x=>x.id===body.id);if(!p)throw Error('No such promise');if(!['kept','broken'].includes(body.status))throw Error('Say kept or broken');p.status=body.status;p.endedAt=now;p.judgedBy='jesse';hear(`${s.person} says your promise "${p.text}" was ${body.status}.`);this.write(d);return {ok:true};}
  if(path==='/pause'){if(typeof body.paused!=='boolean')throw Error('Invalid pause');advance(s,now);if(s.travel){s.travel.duration=s.paused?s.travel.duration:Math.max(1,s.travel.duration-(now-s.travel.startedAt));s.travel.from={...s.position};s.travel.startedAt=now;}s.paused=body.paused;d.lease=null;s.updatedAt=now;s.revision++;this.write(d);return {ok:true,paused:s.paused};}
  if(path==='/rename'){if(!str(body.name,20))throw Error('Invalid name');s.name=body.name.trim();s.revision++;this.write(d);return {ok:true};}
  if(path==='/undo'){if(!d.snapshots.length)throw Error('No previous version yet');const prior=migrate(d.snapshots.shift());prior.revision=s.revision+1;prior.paused=true;prior.updatedAt=now;d.world=prior;d.lease=null;this.write(d);return {ok:true};}
  throw Error('Unknown endpoint');
 }
}
async function authorized(request,env){if(!env.WORLD_TOKEN)return false;const supplied=request.headers.get('Authorization')||'',expected='Bearer '+env.WORLD_TOKEN;const enc=new TextEncoder(),a=await crypto.subtle.digest('SHA-256',enc.encode(supplied)),b=await crypto.subtle.digest('SHA-256',enc.encode(expected));return crypto.subtle.timingSafeEqual(a,b);}
export default {async fetch(request,env){const path=new URL(request.url).pathname;if(path==='/health')return json({ok:true,service:'pip-world'});if(!await authorized(request,env))return json({error:'Unauthorized'},401);if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed'},405);if(['/snapshot','/places'].includes(path)!==(request.method==='GET'))return json({error:'Method not allowed'},405);
 try{if(Number(request.headers.get('content-length'))>30000)return json({error:'Too large'},413);const raw=request.method==='POST'?await request.text():'';if(raw.length>30000)return json({error:'Too large'},413);const body=raw?JSON.parse(raw):{};const result=await env.WORLD.getByName('pip').request(path,request.method,body,request.headers.get('X-Pip-Agent')==='1');return json(result);}catch(e){console.warn(JSON.stringify({event:'world_request_rejected',path,message:e.message}));return json({error:e.message},400);}
}};
