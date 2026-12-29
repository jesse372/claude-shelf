// Pip's world engine: one Durable Object holding his whole life, and since 2026-12-21 his mind as well.
// An alarm moves him along every few seconds (no model); now and then, when Jesse speaks, and at bedtime, it asks a model
// on Workers AI for a thought. Nothing on the Mac is needed. Spending is capped inside the account's FREE daily allowance.
// 2026-12-22: he can read the real internet (shared/web.js, reading only), found places, program machines, trade and sail to the city.
import {DurableObject} from 'cloudflare:workers';
import {initialWorld,advance,remember,migrate,perth,asleepNow,holdTravel,PLACES,ITEMS,PLACE_SCALE,NEAR,CITY,regionOf} from '../shared/world.js';
import {mood,loudest,lessonLines,heat,log,memorise,cut} from '../shared/mind.js';
import {freshPrompt,setFresh,linesWanted,FOLK,step,nextStepIn,look,thinkSystem,replySystem,keeperPrompt,makePrompt,bedPrompt,dreamPrompt,newsPrompt,setNews,applyThought,applyBed,become,cleanWork,placeBuild,addWork,heardFrom,safeQuery,isle} from '../shared/life.js';
import {gift,takeBack,moneyView,priceList,dayFlow} from '../shared/economy.js';
import {quota,foundPlace,placeMachine,learnFrom,setAmbition,foundPrompt,machinePrompt,studyPrompt,ambitionPrompt,plainRule,skillView,level,kindOf} from '../shared/growth.js';
import {HOUSES,ABOUT,aThing,boatName,keepCost} from '../shared/wares.js';
import {STAGES} from '../shared/town.js';
import {giftPrompt,cleanGift,giveMade,settleMade} from '../shared/gifts.js';
import {SITES,search,openPage,perthWeather,okUrl} from '../shared/web.js';
import {mateBy,friendPrompt,cleanMate,arrive,leave,matePrompt,mateSaysPrompt,mateHeard,MAX_MATES} from '../shared/mates.js';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const GIFTS={seeds:{line:'a handful of seeds',need:'food',by:.45},pebble:{line:'a smooth shiny pebble',need:'joy',by:.3},feather:{line:'a bright feather he found',need:'curiosity',by:.3},song:{line:'a song, whistled just for you',need:'calm',by:.35},story:{line:'a story from his day',need:'social',by:.35},shells:{line:'shells to spend',need:'joy',by:.15}};
// Workers AI: 10,000 neurons a day are free (resets 08:00 Perth) and anything above is billed. NEVER raise HARD near 10,000
// without Jesse's yes. SOFT is what his own thoughts may use, spread over the day; the rest is kept for talking to Jesse and bedtime.
const MODEL='@cf/deepseek-ai/deepseek-v4.1-flash-1214',SPARE='@cf/google/gemma-4-26b-a4b-it',HARD=8500,SOFT=7000;
const utcDay=now=>new Date(now).toISOString().slice(0,10);
// The allowance's day runs 08:00 to 08:00 Perth but he gets up at 06:00, so its last two hours are his first two awake. Until
// 2026-12-29 nothing was kept for them and he had no thought of his own from 06:00 to 08:00 every morning. MORN is kept back for that.
const MORN_=900,MORN_FROM=Date.UTC(2026,11,30); // starts with the allowance day after it went live, so that evening was not cut short
let MORN=0;const morn=now=>{MORN=now>=MORN_FROM?MORN_:0;};
export function allowance(now){morn(now);const h=(now%86400000)/3600000,day=SOFT-MORN;return h<14?500+(day-500)*h/14:h<22?day:day+MORN*(h-22)/2;}
// a morning of chatting must not leave him without a thought till evening: what is left of the day's allowance is spread over the hours he is awake (about 130 units a thought, all in)
export function pace(now,spent){morn(now);const h=(now%86400000)/3600000,rest=h<14?14-h:h>=22?24-h:0,n=((h<14?SOFT-MORN:SOFT)-spent)/130;return rest>0&&n>=1?Math.max(240000,rest*3600000/n):Infinity;}
export function parse(text){text=String(text||'');const a=text.indexOf('{');if(a<0)throw Error('No answer in what came back');for(let b=text.lastIndexOf('}');b>a;b=text.lastIndexOf('}',b-1)){try{return JSON.parse(text.slice(a,b+1));}catch{}}throw Error('The answer was not finished');}
export class PipWorld extends DurableObject{
 constructor(ctx,env){super(ctx,env);ctx.blockConcurrencyWhile(async()=>{ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS world (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS past (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL)');this.keepOld();if(!this.read())this.write({world:initialWorld(),lastError:null,lastVisitor:null});if(await ctx.storage.getAlarm()===null)await ctx.storage.setAlarm(Date.now()+1000);});}
 // Undo points live in their own rows, so his world has the whole 2 MB of a row to grow into. The world as it was before the
 // 2026-12-22 rebuild is kept for good (kind 'before-v6'; GET /export-before).
 keepOld(){const q=this.ctx.storage.sql,row=q.exec('SELECT data FROM world WHERE id=1').toArray()[0];if(!row)return;const d=JSON.parse(row.data);if((d.world?.version||0)<6&&!q.exec("SELECT id FROM past WHERE kind='before-v6'").toArray().length)q.exec("INSERT INTO past(kind,at,data) VALUES('before-v6',?,?)",Date.now(),JSON.stringify(d.world));if(d.snapshots){delete d.snapshots;q.exec('UPDATE world SET data=? WHERE id=1',JSON.stringify(d));}}
 undo(){return this.ctx.storage.sql.exec("SELECT id,at FROM past WHERE kind='undo' ORDER BY at DESC LIMIT 1").toArray()[0]||null;}
 read(){const row=this.ctx.storage.sql.exec('SELECT data FROM world WHERE id=1').toArray()[0];if(!row)return null;const d=JSON.parse(row.data);migrate(d.world);return d;}
 write(data){this.ctx.storage.sql.exec('INSERT INTO world(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',JSON.stringify(data));}
 // ---------- the mind ----------
 spend(d,now){const day=utcDay(now);if(!d.spend||d.spend.day!==day){if(d.spend)d.spendLog=[d.spend,...(d.spendLog||[])].slice(0,14);d.spend={day,neurons:0,calls:0,by:{}};}return d.spend;}
 // Books the worst likely cost BEFORE calling, then corrects it, so parallel calls or a crash can never slip past the cap.
 async ask(kind,system,user,max=500){
  const now=Date.now();let d=this.read(),sp=this.spend(d,now);const hold=Math.ceil(((system.length+user.length)/3.2*27.3+max*109)/1000);
  if(sp.neurons+hold>HARD)throw Error('Today\'s free thinking is used up');sp.neurons+=hold;sp.calls++;sp.by[kind]=(sp.by[kind]||0)+1;this.write(d);
  let used=null,out,err;
  for(const model of [MODEL,SPARE]){try{const r=await Promise.race([this.env.AI.run(model,{messages:[{role:'system',content:system},{role:'user',content:user}],max_tokens:max,temperature:.9,chat_template_kwargs:{enable_thinking:false,thinking:false}}),new Promise((_,no)=>setTimeout(()=>no(Error('The model took too long')),max>1000?55000:30000))]);
    used=(used||0)+(r.usage?.neurons??hold);out=parse(r.response&&typeof r.response==='object'?JSON.stringify(r.response):r.response||r.choices?.[0]?.message?.content);err=null;this.lastModel=model;break;}catch(e){err=e;if(used===null)used=hold;console.warn(JSON.stringify({event:'pip_model',kind,model,message:String(e.message).slice(0,200)}));}}
  d=this.read();sp=this.spend(d,now);sp.neurons=Math.max(0,Math.round((sp.neurons-hold+used)*100)/100);if(this.lastModel)d.model=this.lastModel;d.lastError=err?String(err.message).slice(0,160):null;this.write(d);if(err)throw err;return out;
 }
 // Every change after a wait starts from a fresh read, so a message from Jesse that arrived meanwhile is never lost.
 change(fn){const d=this.read(),now=Date.now();advance(d.world,now);const r=fn(d.world,d,now);this.write(d);return r;}
 // What he may open: something from the list he was last shown, one of his usual sites, or a link Jesse sent him. Never an address he made up.
 where(s,target){const links=s.web?.links||[],t=String(target).trim(),n=Number(t);if(Number.isInteger(n)&&n>0)return links[n-1]?.url||null;const site=Object.keys(SITES).find(k=>k===t.toLowerCase()||t.length>4&&k.includes(t.toLowerCase().replace(/^the /,'')));if(site)return SITES[site];const u=okUrl(t);if(!u)return null;
  const sent=s.chat.filter(c=>c.from==='jesse').flatMap(c=>c.text.match(/https?:\/\/[^\s<>"')]+/g)||[]).map(x=>okUrl(x));return links.some(l=>l.url===u)||sent.includes(u)||s.reading.some(x=>x.url===u)?u:null;}
 async study(page,r){const p=studyPrompt(this.read().world,{...page,why:r.why||r.q}),a=await this.ask('study',p.system,p.user,380);this.change((s,_,n)=>{s.web={at:n,q:r.q||page.title,links:page.links};learnFrom(s,{...page,why:r.why,q:r.q},a,n);const k=Math.round(Number(a.open)||0);if(k>0&&page.links[k-1]&&(r.deep||0)<2)s.plan.unshift({read:k,deep:(r.deep||0)+1,why:'could not leave it alone'});});}
 async carryOut(r){
  const now=Date.now();
  if(r.need==='talk'&&FOLK[r.id]?.mate){const w=this.read().world,p=matePrompt(w,mateBy(w,r.id),r.text,now),d=await this.ask('mate',p.system,p.user,170);this.change((s,_,n)=>{const m=mateBy(s,r.id);if(!m)return;heardFrom(s,r.id,r.text,d,n);mateHeard(s,m,d,n);});}
  else if(r.need==='talk'){const {system,user}=keeperPrompt(this.read().world,r.id,r.text,now);const d=await this.ask('keeper',system,user,140);this.change((s,_,n)=>heardFrom(s,r.id,r.text,d,n));}
  else if(r.need==='make'){const w=this.read().world,lv=level(w,{song:'music',drawing:'drawing',poem:'writing',build:'building'}[r.kind]),{system,user}=makePrompt(w,r);const d=cleanWork(r.kind,await this.ask('make',system,user,r.kind==='poem'?300:1200),lv);this.change((s,_,n)=>{const oid=r.kind==='build'?placeBuild(s,r,d,n):null;addWork(s,r,d,n);if(oid){const w=r.old?s.works.find(x=>x.id===r.old):s.works[0];w.objectId=oid;}});}
  else if(r.need==='found'){const p=foundPrompt(this.read().world,r),d=await this.ask('found',p.system,p.user,2000);this.change((s,_,n)=>foundPlace(s,r,d,n));}
  else if(r.need==='invent'){const p=machinePrompt(this.read().world,r),d=await this.ask('invent',p.system,p.user,1500);this.change((s,_,n)=>placeMachine(s,r,d,n));}
  else if(r.need==='lookup'||r.need==='search'){const q=safeQuery(this.read().world,r.q);if(!q)throw Error('He thought better of looking that up');const links=await search(q);if(!links.length)throw Error('Nothing came up for '+q);
   if(r.need==='lookup')return this.study(await openPage(links[0].url),{...r,q});this.change((s,_,n)=>{s.web={at:n,q,links};log(s,'read','Looked up "'+q+'" and got '+links.length+' things to choose from.',{why:r.why||null},n);if(!s.plan[0]?.read)s.plan.unshift({read:1,why:r.why||'to see what it says'});});}
  else if(r.need==='page'){const s=this.read().world,u=this.where(s,r.target);if(!u)throw Error('Could not find the page he had in mind');await this.study(await openPage(u),{...r,q:s.web?.links.some(l=>l.url===u)?s.web.q:undefined});}
 }
 due(d,now){
  const s=d.world,t=perth(now),sp=this.spend(d,now),watched=!!d.lastVisitor&&now-d.lastVisitor<60000;if(d.holdOff>now)return null;
  if(d.friend&&!(d.friend.nextTry>now))return 'friend';
  if(s.messages.length)return s.messages.at(-1).gift&&now-s.messages.at(-1).at<5000?null:'note';if(s.asks.some(a=>a.status==='making'&&!(a.nextTry>now)))return 'gift';const zz=asleepNow(s,now),night=!zz?null:t.hour>=22?t.day:t.hour<6?perth(now-6*3600000).day:null;if(night&&s.lastBed&&s.lastBed<night||night&&!s.lastBed&&t.hour>=22)return 'bedtime';
  if(zz)return now-(s.lastDream||0)>2.5*3600000&&sp.neurons<allowance(now)+300?'dream':null;
  if(s.today?.day!==t.day&&t.hour<20&&!(d.newsTry>now-1800000))return 'news';
  if(s.ambitionDay!==t.day&&t.hour>=6&&t.hour<20&&!(d.ambTry>now-1800000))return 'ambition';
  if(s.mateWant&&!zz&&sp.neurons<SOFT&&mateBy(s,s.mateWant.id))return 'mate';
  // fresh words for what he does most, twice a day (about 80 units each)
  if(now-(s.linesAt||0)>7*3600000&&t.hour>=6.2&&t.hour<19&&!(d.linesTry>now-3600000)&&sp.neurons<SOFT&&linesWanted(s,now).length>=3)return 'lines';if(s.travel||s.plan.length||s.pending)return null;const gap=now-(s.lastDecision||0);
  return sp.neurons<Math.min(SOFT,(t.asleep?SOFT:allowance(now))+(watched?900:0))&&gap>(watched||s.fresh?40000:240000)||!t.asleep&&gap>pace(now,sp.neurons)?'think':null;
 }
 async think(kind){
  const d=this.read(),s=d.world,now=Date.now();
  if(kind==='note'){const msgs=s.messages.map(m=>m.text),ids=s.messages.map(m=>m.id),talk=s.chat.slice(-14).map(c=>(c.from==='pip'?'Pip: ':'Jesse: ')+cut(c.text,220));const view=look(s,now,{said:msgs.join(' '),asleep:asleepNow(s,now)?'Jesse has woken him up. He can stay in bed or get up, his choice':undefined});delete view.jesse;this.write(d);
   const a=await this.ask('reply',replySystem(s),JSON.stringify({...view,said:undefined,conversation:talk,just_now_from_jesse:msgs}),420);if(!a.reply)throw Error('No reply came');
   this.change((s,_,n)=>{const text=cut(a.reply,420);s.messages=s.messages.filter(m=>!ids.includes(m.id));s.chat.push({id:'c'+(++s.seq),from:'pip',text,at:n,reply:true});s.chat=s.chat.slice(-200);s.saying={text,until:n+14000};applyThought(s,{...a,thought:a.thought||text},n);log(s,'said','To '+s.person+': '+text,{},n);s.needs.social=clip(s.needs.social+.2,0,1);if(a.me&&quota(s,'me',n,5))become(s,a.me,perth(n).day,n);if(a.plan?.length)s.doing=null;});return;}
  if(kind==='gift')return this.makeGift();
  if(kind==='bedtime'){const p=bedPrompt(s,now,new Date(now+8*3600000).getUTCDay()===0),a=await this.ask('bedtime',p.system,p.user,900);this.change((s,_,n)=>{applyBed(s,a,p.day,n);s.lastBed=p.day;});return;}
  if(kind==='news'){const p=newsPrompt(s,now),day=perth(now).day;d.newsTry=now;this.write(d);const a=await this.ask('news',p.system,p.user,420);this.change((s,_,n)=>setNews(s,a,day,n));return;}
  if(kind==='ambition'){d.ambTry=now;this.write(d);const p=ambitionPrompt(s,isle(s)),day=perth(now).day,a=await this.ask('ambition',p.system,p.user,800);this.change((s,_,n)=>{setAmbition(s,a,day,n);if(a.ask&&String(a.ask).length>8&&s.asks.filter(x=>x.status==='open').length<2)s.plan.push({ask:String(a.ask)});});return;}
  // a bird Jesse sent for: design her from what Pip asked for, land her on the jetty, tell Pip. Five failures and it is dropped with the reason kept.
  if(kind==='friend'){const f=d.friend;try{const p=friendPrompt(s,f.text),c=cleanMate(s,await this.ask('friend',p.system,p.user,1100));this.change((s,d,n)=>{const m=arrive(s,c,f.text,n),line=s.person+' sent a real bird to live on your island, because you asked for a bird friend: '+m.name+', a '+m.kind+'. '+m.who+' '+m.name+' has just landed on the jetty. Not a present and not yours to keep: a creature like you, here because '+(m.they==='he'?'he':m.they==='they'?'they':'she')+' chose to come.';s.messages.push({id:crypto.randomUUID(),text:line,at:n});remember(s,line,'visitor',n);s.chat.push({id:'c'+(++s.seq),from:'jesse',text:'Sent '+m.name+' the '+m.kind+' to live on the island with Pip.',gift:'mate',at:n});s.chat=s.chat.slice(-200);d.friend=null;d.friendDone={id:m.id,name:m.name,at:n};});}
   catch(e){this.change((s,d,n)=>{if(!d.friend)return;d.friend.tries=(d.friend.tries||0)+1;d.friend.error=String(e.message).slice(0,160);d.friend.nextTry=n+20000*Math.pow(2,d.friend.tries);if(d.friend.tries>=5){d.friendFailed=d.friend;d.friend=null;}});}return;}
  if(kind==='mate'){const m=mateBy(s,s.mateWant.id),p=mateSaysPrompt(s,m,now);this.change(s=>{s.mateWant=null;const x=mateBy(s,m.id);if(x){x.spoke=(x.spoke||0)+1;x.spokeAt=now;}});const a=await this.ask('mate',p.system,p.user,150);
   this.change((s,_,n)=>{const x=mateBy(s,m.id),t=cut(a.say||'',240);if(!x||!t)return;const f=s.folk[x.id]=s.folk[x.id]||{warmth:.35,met:0,last:0,lines:[],rumour:''};f.lines=[...f.lines,[x.name,t]].slice(-10);f.last=n;log(s,'heard',x.name+': '+t,{from:x.id},n);memorise(s,x.name+' said to me: '+t,'person',4,n);s.needs.social=clip(s.needs.social+.15,0,1);mateHeard(s,x,a,n);s.fresh=true;});return;}
  if(kind==='lines'){d.linesTry=now;this.write(d);const p=freshPrompt(s,now),a=await this.ask('lines',p.system,p.user,700);this.change((s,_,n)=>setFresh(s,a,p.keys,n));return;}
  if(kind==='dream'){const p=dreamPrompt(s);this.change(s=>{s.lastDream=now;});const a=await this.ask('dream',p.system,p.user,110);this.change((s,_,n)=>{const t=cut(a.dream||'',220);if(t){s.thought=t;log(s,'dream',t,{},n);}});return;}
  // one undo point an hour is plenty
  const last=this.undo();if(!last||now-last.at>3600000){const q=this.ctx.storage.sql,c={...s,feed:s.feed.slice(0,60)};q.exec("INSERT INTO past(kind,at,data) VALUES('undo',?,?)",now,JSON.stringify(c));q.exec("DELETE FROM past WHERE kind='undo' AND id NOT IN (SELECT id FROM past WHERE kind='undo' ORDER BY at DESC LIMIT 6)");}const view=look(s,now);this.write(d);
  const a=await this.ask('think',thinkSystem(s),JSON.stringify(view),520);this.change((s,_,n)=>applyThought(s,a,n));
 }
 // Jesse said yes to something the shops do not sell: design it, build it, hand it over. A failure waits and tries again;
 // after five it goes back on his Requests page with the reason, never silently lost.
 async makeGift(){
  const s=this.read().world,a=s.asks.find(x=>x.status==='making'&&!(x.nextTry>Date.now()));if(!a)return;
  try{const p=giftPrompt(s,a),g=cleanGift(await this.ask('gift',p.system,p.user,1800));
   this.change((s,d,n)=>{const q=s.asks.find(x=>x.id===a.id);if(!q||q.status!=='making')return;const w=q.words?' '+s.person+' says: '+q.words:'';
    if(!g){q.status='open';q.needsWords=true;q.note='He wants words from you for this one, not a present.';return;}
    const id=giveMade(s,g,n);q.status='done';q.given=true;q.giftAt=n;q.item=id;q.made=true;q.answer='Gave him '+aThing(g.name)+'.'+(q.words?' '+q.words:'');q.answeredAt=n;s.gifts=[{kind:'item:'+id,name:g.name,n:1,at:n},...(s.gifts||[])].slice(0,60);
    const line=s.person+' said yes to your request "'+q.text+'" and had it made for you: '+aThing(g.name)+'. '+g.about+' It is yours now.'+w;s.messages.push({id:crypto.randomUUID(),text:line,at:n});remember(s,line,'visitor',n);s.chat.push({id:'c'+(++s.seq),from:'jesse',text:'Gave Pip '+aThing(g.name)+', made just for him.',gift:'item:'+id,at:n});s.chat=s.chat.slice(-200);s.revision++;});
  }catch(e){this.change((s,_,n)=>{const q=s.asks.find(x=>x.id===a.id);if(!q||q.status!=='making')return;if(/free thinking is used up/.test(e.message)){q.nextTry=n+900000;q.note='His free thinking is used up for today. It gets made after 8 tomorrow morning.';return;}
   q.tries=(q.tries||0)+1;q.nextTry=n+15000*Math.pow(2,q.tries);if(q.tries>=5){q.status='open';q.note='It would not come together. Tap Accept to try again, or pick something from the shops.';q.tries=0;}});}
 }
 async alarm(){
  let wait=30000;
  try{
   let d=this.read(),now=Date.now();d.lastTick=now;if(d.world.paused){this.write(d);return;}
   // real Perth weather, once an hour. If it cannot be reached the island keeps the weather it had.
   if(!(d.weatherAt>now-3600000)){d.weatherAt=now;this.write(d);try{const w=await perthWeather();d=this.read();now=Date.now();d.world.weather={...w,at:now};d.world.rain=w.rain;}catch{d=this.read();now=Date.now();}}
   d.world.jesseSeen=d.lastVisitor||0;d.world.tired=this.spend(d,now).neurons>SOFT;
   advance(d.world,now);const r=step(d.world,now);this.write(d);
   if(r)try{await this.carryOut(r);}catch(e){this.change((s,_,n)=>{log(s,r.need==='talk'?'noticed':'did',r.need==='talk'?FOLK[r.id].name+' was too busy to answer.':['make','found','invent'].includes(r.need)?'Tried to '+(r.need==='found'?'lay out':'make')+' "'+r.title+'" and it did not work out.':cut(e.message,140)+'.',{ok:false,detail:cut(e.message,160)},n);const k={found:'found',invent:'invent',make:'make',search:'search'}[r.need],st=k&&s.ambition?.steps.filter(x=>x.done&&kindOf(x.move)===k).at(-1);if(st){st.done=false;st.tries=(st.tries||0)+1;}});}
   d=this.read();now=Date.now();const kind=d.world.paused?null:this.due(d,now);
   if(kind){try{await this.think(kind);d=this.read();if(d.fails||d.holdOff){d.fails=0;d.holdOff=0;this.write(d);}}catch(e){d=this.read();d.fails=(d.fails||0)+1;d.lastError=String(e.message).slice(0,160);d.holdOff=Date.now()+Math.min(1800000,15000*Math.pow(2,d.fails));this.write(d);}}
   wait=clip(nextStepIn(this.read().world,Date.now()),1000,60000);if(this.read().world.asks.some(x=>x.status==='making'&&!(x.nextTry>Date.now()+2000)))wait=1000;
  }catch(e){console.error(JSON.stringify({event:'pip_tick_failed',message:String(e&&e.stack||e).slice(0,500)}));}
  finally{const at=await this.ctx.storage.getAlarm();if(at===null||at>Date.now()+wait){if(!this.read().world.paused)await this.ctx.storage.setAlarm(Date.now()+wait);}}
 }
 async wake(ms=300){await this.ctx.storage.setAlarm(Date.now()+ms);}
 view(s,now){ // what the app needs; his working memory stays out of the 4-second poll
  const {long,short,faded,lessons,habit,souls,cool,recentActs,read,folk,eco,sense,know,goods,skills,ledger,memories,notes,lastResults,web,own,machines,lines,...rest}=s;
  return {...rest,feed:s.feed.slice(0,90),works:s.works.slice(0,40),region:regionOf(s.position),mapKey:s.own.map(o=>o.id+o.stage+(o.version||1)).join()+Object.keys(s.goods).length+Object.keys(s.made).join(),madeItems:undefined,boatNow:boatName(s),machines:machines.map(m=>({...m,last:undefined,rules:m.rules.map(plainRule)})),own:own.map(o=>({id:o.id,name:o.name,stage:o.stage,visitors:o.visitors,last:o.last,openedAt:o.openedAt,foundedAt:o.foundedAt,why:o.why,does:Object.values(o.does).map(a=>({label:a.label,cost:a.cost}))})),know:know.slice(0,40),skills:skillView(s),mood:mood(s),mindful:loudest(s,now,8).map(t=>({id:t.id,kind:t.kind,text:t.text,at:t.at,heat:Math.round(heat(t,now)*100)/100})),learned:lessonLines(s).slice(0,12),
   read,memory:{long:s.long.slice(0,48),short:s.short.slice(0,48),faded:s.faded.length},friends:Object.entries(folk).map(([id,f])=>({id,name:FOLK[id]?.name,warmth:f.warmth,met:f.met,last:f.last,line:f.lines.at(-1)?.[1]})).sort((a,b)=>b.warmth-a.warmth),threads:undefined};}
 async request(path,method,body,quiet){
  const d=this.read(),s=d.world,now=Date.now(),t=perth(now);
  const str=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
  const hear=(line,chat)=>{if(s.messages.length>=12)s.messages.shift();s.messages.push({id:crypto.randomUUID(),text:line,at:now});remember(s,line,'visitor',now);memorise(s,line,'person',6,now);if(chat){s.chat.push({id:'c'+(++s.seq),...chat,at:now});s.chat=s.chat.slice(-200);}d.lastVisitor=now;d.holdOff=0;s.revision++;};
  if(path==='/places')return {places:PLACES,items:ITEMS,scale:PLACE_SCALE,near:NEAR,city:CITY,stages:STAGES};
  if(path==='/money')return {...moneyView(s),prices:priceList(s),day:dayFlow(s,now),keep:keepCost(s),owns:Object.keys(HOUSES).concat('penthouse','yacht','speedboat').filter(k=>s.bag.some(b=>b.id===k)),ledger:s.ledger.slice(0,60),bank:s.bank,hold:s.hold,shells:Math.floor(s.shells),homeAt:s.homeAt};
  if(path==='/snapshot'||path==='/check'){
   if(!quiet&&path==='/snapshot'&&(!d.lastVisitor||now-d.lastVisitor>15000)){const back=!d.lastVisitor||now-d.lastVisitor>60000;d.lastVisitor=now;this.write(d);if(back&&!s.paused)await this.wake();}
   const sp=this.spend(d,now),alive=!!d.lastTick&&now-d.lastTick<180000,health={thinking:s.messages.length>0,lastTick:d.lastTick||null,lastError:d.lastError||null,asleep:t.asleep,clock:t.clock,runnerOnline:alive||s.paused};
   const usage={neurons:Math.round(sp.neurons),cap:HARD,free:10000,calls:sp.calls,by:sp.by,model:d.model||MODEL,days:(d.spendLog||[]).slice(0,7),moves24:s.feed.filter(f=>now-f.at<86400000&&f.kind==='did').length};
   if(path==='/check')return {ok:s.paused||alive&&(t.asleep||now-(s.lastDecision||0)<3*3600000||pace(now,sp.neurons)===Infinity),spent:pace(now,sp.neurons)===Infinity,paused:s.paused,alive,lastDecision:s.lastDecision,health,usage};
   advance(s,now);return {world:this.view(s,now),health,usage,undoAvailable:!!this.undo()};
  }
  const done=async(wake)=>{this.write(d);if(wake)await this.wake();return {ok:true};};
  if(path==='/message'){if(!str(body.text,400))throw Error('Write 1–400 characters');const text=body.text.trim();hear(s.person+' says: '+text,{from:'jesse',text});s.needs.social=clip(s.needs.social+.15,0,1);return done(true);}
  // Jesse, 2026-12-22: "don't max out what I can gift him". No limit on how many or how often. Several in a row become one line to Pip.
  if(path==='/gift'){const it=body.item!==undefined&&Object.hasOwn(ITEMS,body.item)?ITEMS[body.item]:null,g=body.item!==undefined?it&&{line:it.name,need:'joy',by:.2}:Object.hasOwn(GIFTS,body.kind)?GIFTS[body.kind]:null;if(!g)throw Error('Unknown gift');const key=it?'item:'+body.item:body.kind,n=body.n===undefined?(key==='shells'?5:1):Number(body.n);if(!Number.isSafeInteger(n)||n<1||n>1e9||!it&&key!=='shells'&&n>1)throw Error('Give him a whole number');
   s.gifts=[{kind:key,n,at:now},...(s.gifts||[])].slice(0,60);s.needs[g.need]=clip(s.needs[g.need]+g.by,0,1);if(key==='shells')gift(s,n,now);if(it){const b=s.bag.find(x=>x.id===body.item);if(b)b.n+=n;else s.bag.push({id:body.item,n});}
   const m=s.messages.at(-1),c=s.chat.at(-1),same=m?.gift===key&&c?.gift===key&&now-c.at<120000,total=same?m.n+n:n,what=key==='shells'?total.toLocaleString('en-AU')+(total===1?' shell':' shells'):it?(total>1?total+' x ':'a ')+it.name:g.line+(total>1?', '+total+' times':'');const line=s.person+' gave you '+what+'.'+(it&&ABOUT[body.item]?' '+ABOUT[body.item]:''),shown='Gave Pip '+what.replace(' he found','').replace(', whistled just for you','').replace(' to spend','')+'.';
   if(same){Object.assign(m,{text:line,n:total,at:now});Object.assign(c,{text:shown,at:now});d.lastVisitor=now;s.revision++;}else{hear(line,{from:'jesse',text:shown,gift:key});Object.assign(s.messages.at(-1),{gift:key,n});}return done(true);}
  if(path==='/answer'){const a=s.asks.find(x=>x.id===body.id&&(x.status==='open'||(body.give===true||body.make===true)&&!x.given&&x.status!=='making'));if(!a)throw Error('That request is no longer open');if(!['done','declined'].includes(body.status))throw Error('Answer done or declined');if(body.text!==undefined&&body.text!==''&&!str(body.text,600))throw Error('Keep the answer under 600 characters');
   if(body.make===true&&body.status==='done'){if(a.given)throw Error('He already has that one');a.status='making';a.words=(body.text||'').trim();a.item=null;a.shells=0;a.tries=0;a.nextTry=0;a.note='';d.holdOff=0;s.needs.joy=clip(s.needs.joy+.1,0,1);s.revision++;return done(true);}
   if(body.give===true&&typeof body.item==='string'&&body.item!==a.item&&Object.hasOwn(ITEMS,body.item)){a.item=body.item;a.shells=0;}
   if(body.give===true&&!a.item&&!a.shells&&body.status==='done'&&typeof body.item==='string'&&Object.hasOwn(ITEMS,body.item))a.item=body.item;const give=body.give===true&&body.status==='done'&&(a.item||a.shells),thing=give?[a.item&&'a '+ITEMS[a.item].name,a.shells&&a.shells.toLocaleString('en-AU')+' shells'].filter(Boolean).join(' and '):'';if(body.give&&!give)throw Error('There is nothing to hand over for that one');
   if(give){if(a.item){const b=s.bag.find(x=>x.id===a.item);if(b)b.n++;else s.bag.push({id:a.item,n:1});}if(a.shells)gift(s,a.shells,now);s.gifts=[{kind:a.item?'item:'+a.item:'shells',n:a.item?1:a.shells,at:now},...(s.gifts||[])].slice(0,60);a.given=true;a.giftAt=now;}
   a.status=body.status;a.answer=[give?'Gave him '+thing+'.':'',(body.text||'').trim()].filter(Boolean).join(' ');a.answeredAt=now;s.needs.joy=clip(s.needs.joy+(body.status==='done'?.3:-.05),0,1);
   hear(give?`${s.person} said yes to your request "${a.text}" and gave you ${thing}.${ABOUT[a.item]?' '+ABOUT[a.item]:''} It is yours now.${body.text?.trim()?' '+s.person+' says: '+body.text.trim():''}`:body.status==='done'?`${s.person} answered your request "${a.text}": ${a.answer||'(done, no words)'}`:`${s.person} said no to your request "${a.text}"${a.answer?': '+a.answer:'.'}`);return done(true);}
  if(path==='/takeback'){const g=(s.gifts||[]).find(x=>x.at===body.at&&x.kind===body.kind&&!x.back);if(!g)throw Error('That one is not there to take back');const {id,n}=takeBack(s,g,now),what=id?(n>1?n+' x ':'the ')+(s.made[id]||ITEMS[id]).name:n.toLocaleString('en-AU')+(n===1?' shell':' shells'),a=s.asks.find(x=>x.giftAt===g.at);if(a){a.given=false;a.answer=a.answer.replace(/[^.!?]$/,'$&.')+' Then took it back.';}
   settleMade(s);hear(s.person+' took back '+what+'. You do not have '+(n===1?'it':'them')+' any more.',{from:'jesse',text:'Took back '+what+'.',gift:'back'});return done(true);}
  if(path==='/promise'){const p=s.promises.find(x=>x.id===body.id);if(!p)throw Error('No such promise');if(!['kept','broken'].includes(body.status))throw Error('Say kept or broken');p.status=body.status;p.endedAt=now;p.judgedBy='jesse';hear(`${s.person} says your promise "${p.text}" was ${body.status}.`);return done(true);}
  if(path==='/pause'){if(typeof body.paused!=='boolean')throw Error('Invalid pause');advance(s,now);if(s.travel)holdTravel(s,now);s.paused=body.paused;s.updatedAt=now;s.revision++;this.write(d);if(!s.paused)await this.wake();return {ok:true,paused:s.paused};}
  if(path==='/rename'){if(!str(body.name,20))throw Error('Invalid name');s.name=body.name.trim();s.revision++;return done();}
  if(path==='/undo'){const u=this.undo();if(!u)throw Error('No previous version yet');const q=this.ctx.storage.sql,prior=migrate(JSON.parse(q.exec('SELECT data FROM past WHERE id=?',u.id).toArray()[0].data));q.exec('DELETE FROM past WHERE id=?',u.id);prior.eco.at=now;prior.revision=s.revision+1;prior.paused=true;prior.updatedAt=now;prior.chat=s.chat;d.world=prior;return done();}
  // agent only (not reachable from the app): send a bird to live on the island, or have one leave
  if(path==='/friend'){if(body.leave){leave(s,String(body.leave),now);return done(true);}if(!str(body.text,300))throw Error('Say what sort of friend, 1-300 characters');if(s.mates.length>=MAX_MATES)throw Error('The island has all the birds it can take');d.friend={text:body.text.trim(),tries:0,nextTry:0,at:now};d.holdOff=0;return done(true);}
  if(path==='/export')return d;if(path==='/export-before')return {world:JSON.parse(this.ctx.storage.sql.exec("SELECT data FROM past WHERE kind='before-v6'").toArray()[0]?.data||'null')};
  throw Error('Unknown endpoint');
 }
}
async function authorized(request,env){if(!env.WORLD_TOKEN)return false;const supplied=request.headers.get('Authorization')||'',expected='Bearer '+env.WORLD_TOKEN;const enc=new TextEncoder(),a=await crypto.subtle.digest('SHA-256',enc.encode(supplied)),b=await crypto.subtle.digest('SHA-256',enc.encode(expected));return crypto.subtle.timingSafeEqual(a,b);}
const GETS=['/snapshot','/places','/check','/money','/export','/export-before'];
export default {async fetch(request,env){const path=new URL(request.url).pathname;if(path==='/health')return json({ok:true,service:'pip-world'});if(!await authorized(request,env))return json({error:'Unauthorized'},401);if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed'},405);if(GETS.includes(path)!==(request.method==='GET'))return json({error:'Method not allowed'},405);
 try{if(Number(request.headers.get('content-length'))>30000)return json({error:'Too large'},413);const raw=request.method==='POST'?await request.text():'';if(raw.length>30000)return json({error:'Too large'},413);const body=raw?JSON.parse(raw):{};return json(await env.WORLD.getByName('pip').request(path,request.method,body,request.headers.get('X-Pip-Agent')==='1'));}catch(e){console.warn(JSON.stringify({event:'world_request_rejected',path,message:e.message}));return json({error:e.message},400);}
}};
