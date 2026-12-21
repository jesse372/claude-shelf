// Pip's world engine: one Durable Object holding his whole life, and since 2026-12-21 his mind as well.
// An alarm moves him along every few seconds (no model); now and then, when Jesse speaks, and at bedtime, it asks a model
// on Workers AI for a thought. Nothing on the Mac is needed. Spending is capped inside the account's FREE daily allowance.
import {DurableObject} from 'cloudflare:workers';
import {initialWorld,advance,remember,migrate,perth,PLACES,ITEMS,PLACE_SCALE,NEAR} from '../shared/world.js';
import {mood,loudest,lessonLines,heat,log,memorise,cut} from '../shared/mind.js';
import {FOLK,step,nextStepIn,look,thinkSystem,replySystem,keeperPrompt,makePrompt,bedPrompt,dreamPrompt,newsPrompt,setNews,applyThought,applyBed,cleanWork,placeBuild,addWork,heardFrom,readUp,safeQuery} from '../shared/life.js';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const GIFTS={seeds:{line:'a handful of seeds',need:'food',by:.45},pebble:{line:'a smooth shiny pebble',need:'joy',by:.3},feather:{line:'a bright feather he found',need:'curiosity',by:.3},song:{line:'a song, whistled just for you',need:'calm',by:.35},story:{line:'a story from his day',need:'social',by:.35},shells:{line:'five shells to spend in town',need:'joy',by:.15,shells:5}};
// Workers AI: 10,000 neurons a day are free (resets 08:00 Perth) and anything above is billed. NEVER raise HARD near 10,000
// without Jesse's yes. SOFT is what his own thoughts may use, spread over the day; the rest is kept for talking to Jesse and bedtime.
const MODEL='@cf/deepseek-ai/deepseek-v4.1-flash-1214',SPARE='@cf/google/gemma-4-26b-a4b-it',HARD=8500,SOFT=7000;
const utcDay=now=>new Date(now).toISOString().slice(0,10);
export function allowance(now){const h=(now%86400000)/3600000,awake=Math.min(h,14)+Math.max(0,h-22);return 500+(SOFT-500)*awake/16;}
export function parse(text){text=String(text||'');const a=text.indexOf('{');if(a<0)throw Error('No answer in what came back');for(let b=text.lastIndexOf('}');b>a;b=text.lastIndexOf('}',b-1)){try{return JSON.parse(text.slice(a,b+1));}catch{}}throw Error('The answer was not finished');}
export class PipWorld extends DurableObject{
 constructor(ctx,env){super(ctx,env);ctx.blockConcurrencyWhile(async()=>{ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS world (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');if(!this.read())this.write({world:initialWorld(),snapshots:[],lastError:null,lastVisitor:null});if(await ctx.storage.getAlarm()===null)await ctx.storage.setAlarm(Date.now()+1000);});}
 read(){const row=this.ctx.storage.sql.exec('SELECT data FROM world WHERE id=1').toArray()[0];if(!row)return null;const d=JSON.parse(row.data);migrate(d.world);return d;}
 write(data){this.ctx.storage.sql.exec('INSERT INTO world(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',JSON.stringify(data));}
 // ---------- the mind ----------
 spend(d,now){const day=utcDay(now);if(!d.spend||d.spend.day!==day){if(d.spend)d.spendLog=[d.spend,...(d.spendLog||[])].slice(0,14);d.spend={day,neurons:0,calls:0,by:{}};}return d.spend;}
 // Books the worst likely cost BEFORE calling, then corrects it, so parallel calls or a crash can never slip past the cap.
 async ask(kind,system,user,max=500){
  const now=Date.now();let d=this.read(),sp=this.spend(d,now);const hold=Math.ceil(((system.length+user.length)/3.2*27.3+max*109)/1000);
  if(sp.neurons+hold>HARD)throw Error('Today\'s free thinking is used up');sp.neurons+=hold;sp.calls++;sp.by[kind]=(sp.by[kind]||0)+1;this.write(d);
  let used=null,out,err;
  for(const model of [MODEL,SPARE]){try{const r=await Promise.race([this.env.AI.run(model,{messages:[{role:'system',content:system},{role:'user',content:user}],max_tokens:max,temperature:.9,chat_template_kwargs:{enable_thinking:false,thinking:false}}),new Promise((_,no)=>setTimeout(()=>no(Error('The model took too long')),30000))]);
    used=(used||0)+(r.usage?.neurons??hold);out=parse(r.response&&typeof r.response==='object'?JSON.stringify(r.response):r.response||r.choices?.[0]?.message?.content);err=null;this.lastModel=model;break;}catch(e){err=e;if(used===null)used=hold;console.warn(JSON.stringify({event:'pip_model',kind,model,message:String(e.message).slice(0,200)}));}}
  d=this.read();sp=this.spend(d,now);sp.neurons=Math.max(0,Math.round((sp.neurons-hold+used)*100)/100);if(this.lastModel)d.model=this.lastModel;d.lastError=err?String(err.message).slice(0,160):null;this.write(d);if(err)throw err;return out;
 }
 // Every change after a wait starts from a fresh read, so a message from Jesse that arrived meanwhile is never lost.
 change(fn){const d=this.read(),now=Date.now();advance(d.world,now);const r=fn(d.world,d,now);this.write(d);return r;}
 async wiki(q){
  try{const h={headers:{'User-Agent':'little-island-library/1.0','Accept':'application/json'},signal:AbortSignal.timeout(8000)},u='https://en.wikipedia.org/w/api.php?format=json&action=query&generator=search&gsrlimit=1&prop=extracts&exintro=1&explaintext=1&exchars=700&gsrsearch='+encodeURIComponent(q);
   const r=await fetch(u,h);if(!r.ok)return null;const p=Object.values((await r.json()).query?.pages||{})[0];return p&&p.extract?{title:p.title,text:p.extract,url:'https://en.wikipedia.org/?curid='+p.pageid}:null;}catch{return null;}
 }
 async carryOut(r){
  const now=Date.now();
  if(r.need==='talk'){const {system,user}=keeperPrompt(this.read().world,r.id,r.text,now);const d=await this.ask('keeper',system,user,140);this.change((s,_,n)=>heardFrom(s,r.id,r.text,d,n));}
  else if(r.need==='make'){const {system,user}=makePrompt(this.read().world,r);const d=cleanWork(r.kind,await this.ask('make',system,user,r.kind==='poem'?260:1100));this.change((s,_,n)=>{const oid=r.kind==='build'?placeBuild(s,r,d,n):null;addWork(s,r,d,n);if(oid){const w=r.old?s.works.find(x=>x.id===r.old):s.works[0];w.objectId=oid;}});}
  else if(r.need==='lookup'){const q=safeQuery(this.read().world,r.q),page=q?await this.wiki(q):null;this.change((s,_,n)=>readUp(s,r,page,n));}
 }
 due(d,now){
  const s=d.world,t=perth(now),sp=this.spend(d,now),watched=!!d.lastVisitor&&now-d.lastVisitor<60000;if(d.holdOff>now)return null;
  if(s.messages.length)return 'note';const night=t.hour>=22?t.day:null;if(night&&s.lastBed!==night)return 'bedtime';
  if(t.asleep)return now-(s.lastDream||0)>2.5*3600000&&sp.neurons<allowance(now)+300?'dream':null;
  if(s.today?.day!==t.day&&t.hour<20&&!(d.newsTry>now-1800000))return 'news';if(s.plan.length||s.pending)return null;const gap=now-(s.lastDecision||0);
  return sp.neurons<Math.min(SOFT,allowance(now)+(watched?900:0))&&gap>(watched||s.fresh?40000:240000)?'think':null;
 }
 async think(kind){
  const d=this.read(),s=d.world,now=Date.now();
  if(kind==='note'){const msgs=s.messages.map(m=>m.text),ids=s.messages.map(m=>m.id),talk=s.chat.slice(-14).map(c=>(c.from==='pip'?'Pip: ':'Jesse: ')+cut(c.text,220));const view=look(s,now,{said:msgs.join(' '),asleep:perth(now).asleep?'Jesse has woken him up':undefined});delete view.jesse;this.write(d);
   const a=await this.ask('reply',replySystem(s),JSON.stringify({...view,said:undefined,conversation:talk,just_now_from_jesse:msgs}),420);if(!a.reply)throw Error('No reply came');
   this.change((s,_,n)=>{const text=cut(a.reply,420);s.messages=s.messages.filter(m=>!ids.includes(m.id));s.chat.push({id:'c'+(++s.seq),from:'pip',text,at:n,reply:true});s.chat=s.chat.slice(-200);s.saying={text,until:n+14000};applyThought(s,{...a,thought:a.thought||text},n);log(s,'said','To '+s.person+': '+text,{},n);s.needs.social=clip(s.needs.social+.2,0,1);if(a.plan?.length)s.doing=null;});return;}
  if(kind==='bedtime'){const p=bedPrompt(s,now,new Date(now+8*3600000).getUTCDay()===0),a=await this.ask('bedtime',p.system,p.user,900);this.change((s,_,n)=>{applyBed(s,a,p.day,n);s.lastBed=p.day;});return;}
  if(kind==='news'){const p=newsPrompt(s,now),day=perth(now).day;d.newsTry=now;this.write(d);const a=await this.ask('news',p.system,p.user,420);this.change((s,_,n)=>setNews(s,a,day,n));return;}
  if(kind==='dream'){const p=dreamPrompt(s);this.change(s=>{s.lastDream=now;});const a=await this.ask('dream',p.system,p.user,110);this.change((s,_,n)=>{const t=cut(a.dream||'',220);if(t){s.thought=t;log(s,'dream',t,{},n);}});return;}
  // one undo point an hour is plenty
  if(!d.snapshots[0]||now-d.snapshots[0].updatedAt>3600000){const c=structuredClone(s);c.feed=c.feed.slice(0,60);d.snapshots=[c,...d.snapshots].slice(0,6);}const view=look(s,now);this.write(d);
  const a=await this.ask('think',thinkSystem(s),JSON.stringify(view),460);this.change((s,_,n)=>applyThought(s,a,n));
 }
 async alarm(){
  let wait=30000;
  try{
   let d=this.read(),now=Date.now();d.lastTick=now;if(d.world.paused){this.write(d);return;}
   advance(d.world,now);const r=step(d.world,now);this.write(d);
   if(r)try{await this.carryOut(r);}catch(e){this.change((s,_,n)=>log(s,r.need==='talk'?'noticed':'did',r.need==='talk'?FOLK[r.id].name+' was too busy to answer.':r.need==='make'?'Tried to make "'+r.title+'" and it did not work out.':'Could not find what he was looking for.',{ok:false},n));}
   d=this.read();now=Date.now();const kind=d.world.paused?null:this.due(d,now);
   if(kind){try{await this.think(kind);d=this.read();if(d.fails||d.holdOff){d.fails=0;d.holdOff=0;this.write(d);}}catch(e){d=this.read();d.fails=(d.fails||0)+1;d.lastError=String(e.message).slice(0,160);d.holdOff=Date.now()+Math.min(1800000,15000*Math.pow(2,d.fails));this.write(d);}}
   wait=clip(nextStepIn(this.read().world,Date.now()),1000,60000);
  }catch(e){console.error(JSON.stringify({event:'pip_tick_failed',message:String(e&&e.stack||e).slice(0,500)}));}
  finally{const at=await this.ctx.storage.getAlarm();if(at===null||at>Date.now()+wait){if(!this.read().world.paused)await this.ctx.storage.setAlarm(Date.now()+wait);}}
 }
 async wake(ms=300){await this.ctx.storage.setAlarm(Date.now()+ms);}
 view(s,now){ // what the app needs; his working memory stays out of the 4-second poll
  const {long,short,faded,lessons,habit,souls,cool,recentActs,read,folk,...rest}=s;
  return {...rest,feed:s.feed.slice(0,90),works:s.works.slice(0,40),mood:mood(s),mindful:loudest(s,now,8).map(t=>({id:t.id,kind:t.kind,text:t.text,at:t.at,heat:Math.round(heat(t,now)*100)/100})),learned:lessonLines(s).slice(0,12),
   read,memory:{long:s.long.slice(0,48),short:s.short.slice(0,48),faded:s.faded.length},friends:Object.entries(folk).map(([id,f])=>({id,name:FOLK[id]?.name,warmth:f.warmth,met:f.met,last:f.last,line:f.lines.at(-1)?.[1]})).sort((a,b)=>b.warmth-a.warmth),threads:undefined};}
 async request(path,method,body,quiet){
  const d=this.read(),s=d.world,now=Date.now(),t=perth(now);
  const str=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
  const hear=(line,chat)=>{if(s.messages.length>=12)s.messages.shift();s.messages.push({id:crypto.randomUUID(),text:line,at:now});remember(s,line,'visitor',now);memorise(s,line,'person',6,now);if(chat){s.chat.push({id:'c'+(++s.seq),...chat,at:now});s.chat=s.chat.slice(-200);}d.lastVisitor=now;d.holdOff=0;s.revision++;};
  if(path==='/places')return {places:PLACES,items:ITEMS,scale:PLACE_SCALE,near:NEAR};
  if(path==='/snapshot'||path==='/check'){
   if(!quiet&&path==='/snapshot'&&(!d.lastVisitor||now-d.lastVisitor>15000)){const back=!d.lastVisitor||now-d.lastVisitor>60000;d.lastVisitor=now;this.write(d);if(back&&!s.paused)await this.wake();}
   const sp=this.spend(d,now),alive=!!d.lastTick&&now-d.lastTick<180000,health={thinking:s.messages.length>0,lastTick:d.lastTick||null,lastError:d.lastError||null,asleep:t.asleep,clock:t.clock,runnerOnline:alive||s.paused};
   const usage={neurons:Math.round(sp.neurons),cap:HARD,free:10000,calls:sp.calls,by:sp.by,model:d.model||MODEL,days:(d.spendLog||[]).slice(0,7),moves24:s.feed.filter(f=>now-f.at<86400000&&f.kind==='did').length};
   if(path==='/check')return {ok:s.paused||alive&&(t.asleep||now-(s.lastDecision||0)<3*3600000),paused:s.paused,alive,lastDecision:s.lastDecision,health,usage};
   advance(s,now);return {world:this.view(s,now),health,usage,undoAvailable:d.snapshots.length>0};
  }
  const done=async(wake)=>{this.write(d);if(wake)await this.wake();return {ok:true};};
  if(path==='/message'){if(!str(body.text,400))throw Error('Write 1–400 characters');const text=body.text.trim();hear(s.person+' says: '+text,{from:'jesse',text});s.needs.social=clip(s.needs.social+.15,0,1);return done(true);}
  if(path==='/gift'){const g=GIFTS[body.kind];if(!g)throw Error('Unknown gift');if((s.gifts||[]).filter(x=>now-x.at<3600000).length>=6)throw Error('Pip has had plenty of gifts this hour');s.gifts=[{kind:body.kind,at:now},...(s.gifts||[])].slice(0,30);s.needs[g.need]=clip(s.needs[g.need]+g.by,0,1);if(g.shells)s.shells+=g.shells;hear(s.person+' gave you '+g.line+'.',{from:'jesse',text:'Gave Pip '+g.line.replace(' he found','').replace(', whistled just for you','').replace(' to spend in town','')+'.',gift:body.kind});return done(true);}
  if(path==='/answer'){const a=s.asks.find(x=>x.id===body.id&&x.status==='open');if(!a)throw Error('That request is no longer open');if(!['done','declined'].includes(body.status))throw Error('Answer done or declined');if(body.text!==undefined&&body.text!==''&&!str(body.text,600))throw Error('Keep the answer under 600 characters');
   a.status=body.status;a.answer=(body.text||'').trim();a.answeredAt=now;s.needs.joy=clip(s.needs.joy+(body.status==='done'?.3:-.05),0,1);
   hear(body.status==='done'?`${s.person} answered your request "${a.text}": ${a.answer||'(done, no words)'}`:`${s.person} said no to your request "${a.text}"${a.answer?': '+a.answer:'.'}`);return done(true);}
  if(path==='/promise'){const p=s.promises.find(x=>x.id===body.id);if(!p)throw Error('No such promise');if(!['kept','broken'].includes(body.status))throw Error('Say kept or broken');p.status=body.status;p.endedAt=now;p.judgedBy='jesse';hear(`${s.person} says your promise "${p.text}" was ${body.status}.`);return done(true);}
  if(path==='/pause'){if(typeof body.paused!=='boolean')throw Error('Invalid pause');advance(s,now);if(s.travel){s.travel.duration=Math.max(1,s.travel.duration-(now-s.travel.startedAt));s.travel.from={...s.position};s.travel.startedAt=now;}s.paused=body.paused;s.updatedAt=now;s.revision++;this.write(d);if(!s.paused)await this.wake();return {ok:true,paused:s.paused};}
  if(path==='/rename'){if(!str(body.name,20))throw Error('Invalid name');s.name=body.name.trim();s.revision++;return done();}
  if(path==='/undo'){if(!d.snapshots.length)throw Error('No previous version yet');const prior=migrate(d.snapshots.shift());prior.revision=s.revision+1;prior.paused=true;prior.updatedAt=now;prior.chat=s.chat;d.world=prior;return done();}
  throw Error('Unknown endpoint');
 }
}
async function authorized(request,env){if(!env.WORLD_TOKEN)return false;const supplied=request.headers.get('Authorization')||'',expected='Bearer '+env.WORLD_TOKEN;const enc=new TextEncoder(),a=await crypto.subtle.digest('SHA-256',enc.encode(supplied)),b=await crypto.subtle.digest('SHA-256',enc.encode(expected));return crypto.subtle.timingSafeEqual(a,b);}
const GETS=['/snapshot','/places','/check'];
export default {async fetch(request,env){const path=new URL(request.url).pathname;if(path==='/health')return json({ok:true,service:'pip-world'});if(!await authorized(request,env))return json({error:'Unauthorized'},401);if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed'},405);if(GETS.includes(path)!==(request.method==='GET'))return json({error:'Method not allowed'},405);
 try{if(Number(request.headers.get('content-length'))>30000)return json({error:'Too large'},413);const raw=request.method==='POST'?await request.text():'';if(raw.length>30000)return json({error:'Too large'},413);const body=raw?JSON.parse(raw):{};return json(await env.WORLD.getByName('pip').request(path,request.method,body,request.headers.get('X-Pip-Agent')==='1'));}catch(e){console.warn(JSON.stringify({event:'world_request_rejected',path,message:e.message}));return json({error:e.message},400);}
}};
