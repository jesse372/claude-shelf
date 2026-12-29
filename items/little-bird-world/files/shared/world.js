import {WARES,rideOf,rideSpeed,boatSpeed} from './wares.js';
import {PLACES,ITEMS,ISLAND_RADIUS,NEAR,PLACE_SCALE,placeById,nearest as nearestPlace,doorOf,isAt,menu,doActivity,useItem,bagHas,bagTake,bind,route,along,pathLength,onLand,regionOf,FOLK,CITY,JETTY_END,QUAY,STAGES} from './town.js';
import {noName,growthExtras,seedSkills,workOn,practise,level,PRACTICE} from './growth.js';
import {ecoExtras} from './economy.js';
import {mindExtras,ing,log,memorise,learn,habit,feel,openThread} from './mind.js';
export {PLACES,ITEMS,PLACE_SCALE,NEAR,FOLK,CITY,JETTY_END,QUAY,regionOf,onLand};
export const LIMITS={objects:160,parts:1100,partsPerObject:16,radius:64,actions:6};
const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const colour=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
const text=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
const vector=(a,min,max)=>Array.isArray(a)&&a.length===3&&a.every(n=>finite(n,min,max));
export function part(shape,color,position,scale){return {shape,color,position,scale,rotation:[0,0,0]};}
export function initialWorld(now=Date.now()){
 const objects=[];const add=(id,name,x,z,parts)=>objects.push({id,name,x,z,rotation:0,parts});
 add('nest','My little nest',-3,-2,[part('torus','#ac8759',[0,.3,0],[1,.4,1]),part('sphere','#dcc68c',[0,.18,0],[.7,.12,.7])]);
 add('shelter','Leaf-roof shelter',-3,-3.2,[part('box','#baa17d',[0,.7,0],[1.5,1.4,1.1]),part('cone','#597d62',[0,1.75,0],[2.2,1,1.9]),part('box','#4d4b3e',[0,.45,.56],[.55,.9,.05])]);
 add('pond','Small pond',3,2.4,[part('sphere','#6dafb1',[0,.1,0],[2.4,.15,1.7]),part('sphere','#80a367',[.6,.2,.3],[.5,.06,.4])]);
 add('workshop','My workbench',-3,2.6,[part('box','#b89565',[0,.65,0],[1.7,.15,.85]),part('box','#876c4b',[-.6,.3,0],[.12,.6,.6]),part('box','#876c4b',[.6,.3,0],[.12,.6,.6])]);
 add('berries','Berry garden',3,-2,[part('sphere','#598967',[0,.45,0],[1.5,.9,1]),part('sphere','#dc9578',[-.35,.8,.35],[.18,.18,.18]),part('sphere','#dc9578',[.3,.8,.3],[.18,.18,.18])]);
 for(const [i,x,z,h] of [[1,-5,-2.7,1.25],[2,3.5,-4,.95],[3,5,.2,.65],[4,-5,1,.65],[5,0,-5,.8]])add('tree-'+i,'Island tree '+i,x,z,[part('cylinder','#806f4f',[0,h,0],[.3,h*2,.3]),part('sphere','#7ca16e',[0,h*2.4,0],[h*2,h*1.8,h*1.6]),part('sphere','#99b77a',[-h*.35,h*2.9,0],[h*1.5,h*1.2,h*1.4])]);
 bind({});return {version:6,revision:0,name:'Pip',bornAt:now,updatedAt:now,lastDecision:null,paused:false,thought:'A whole island. I can make it my own.',goal:'',position:{x:0,z:1},travel:null,needs:{food:.8,energy:.9,curiosity:.4,social:.6,joy:.6,calm:.7},terrain:{radius:ISLAND_RADIUS,color:'#a9ba73',sand:'#e4cf9c',water:'#1c4a53',sky:'#2b5760'},rain:false,objects,memories:[],notes:[],messages:[],lastResults:[],model:'Qwen2.5 1.5B · local',decisions:0,...extras(),...mindExtras(now),...growthExtras(),...ecoExtras(now)};
}
const CHARACTER='A small, curious shorebird with an island of his own. Likes making things from simple shapes. Still working out what he cares about.';
function extras(){return {person:'Jesse',character:CHARACTER,chat:[],asks:[],promises:[],wonders:[],diary:[],gifts:[],lastReflect:null,lastBecome:null,seq:0,
  shells:10,earned:0,bag:[],wearing:null,visits:{},cool:{},read:{},pending:null,lastPlace:'home',given:[]};}
// Worlds saved before version 3 gain the new parts of Pip's life without losing anything.
export function migrate(s){for(const [k,v] of Object.entries(extras()))if(s[k]===undefined)s[k]=v;for(const [k,v] of Object.entries({joy:.6,calm:.7}))if(typeof s.needs[k]!=='number')s.needs[k]=v;if(s.terrain.radius<ISLAND_RADIUS)s.terrain.radius=ISLAND_RADIUS;
 // Version 5 (2026-12-21): the inner life in mind.js. Nothing he had is lost: old notes become beliefs, old memories short ones.
 const first=s.feed===undefined;for(const [k,v] of Object.entries(mindExtras(s.updatedAt)))if(s[k]===undefined)s[k]=v;
 if(first){for(const n of s.notes||[])s.beliefs.push({text:n,strength:.5,at:s.updatedAt});for(const m of [...(s.memories||[])].reverse()){if(m.kind==='visitor'||m.kind==='Pip')memorise(s,m.text,m.kind==='visitor'?'person':'moment',m.kind==='visitor'?6:2,m.at);}for(const w of (s.wonders||[]).slice(0,3))openThread(s,'question',w.text,s.updatedAt);s.feed=[];}
 // Version 6 (2026-12-22): a world he can build himself, machines, skills, the real internet, two towns with an economy, a boat and a city.
 const grown=s.eco===undefined;for(const [k,v] of Object.entries(growthExtras()))if(s[k]===undefined)s[k]=v;if(grown){bind({});for(const [k,v] of Object.entries(ecoExtras(s.updatedAt)))s[k]=v;seedSkills(s);
  memorise(s,s.person+' gave me free rein: I can build and program whatever I want into my world.','person',10,s.updatedAt);memorise(s,s.person+' gave me a boat. It is tied up at the jetty and there is a city across the water.','person',10,s.updatedAt);}
 for(const o of s.own)for(const a of Object.values(o.does||{}))if(/^Pip [a-z]/.test(a.text||''))a.text=noName(a.text);
 bind(s);if(s.pending&&!placeById(s.pending.place)){s.pending=null;s.travel=null;}s.version=6;return s;}
// Asleep by the clock, unless he has decided to stay up (s.upUntil).
export const asleepNow=(s,now=Date.now())=>perth(now).asleep&&!(s.upUntil>now);
// Pip lives on Perth time with his person: awake 06:00-22:00.
export function perth(now=Date.now()){const d=new Date(now+8*3600000);const hour=d.getUTCHours()+d.getUTCMinutes()/60;return {hour,day:d.toISOString().slice(0,10),clock:d.toISOString().slice(11,16),asleep:hour>=22||hour<6};}
const newId=(s,p)=>p+(++s.seq);
export function advance(s,now){
 const elapsed=clip((now-s.updatedAt)/1000,0,3600);if(!s.paused){for(const [k,r] of Object.entries(asleepNow(s,now)?{food:.00001,energy:-.00006,curiosity:0,social:0,joy:0,calm:-.00004}:{food:.00008,energy:.00006,curiosity:.00012,social:.0001,joy:.00012,calm:.00007}))if(typeof s.needs[k]==='number')s.needs[k]=clip(s.needs[k]-elapsed*r,0,1);
  for(const p of s.promises||[])if(p.status==='open'&&p.due<now){p.status='broken';p.endedAt=now;remember(s,'I broke a promise: '+p.text,'promise',now);s.needs.calm=clip(s.needs.calm-.15,0,1);}
  for(const a of s.asks||[])if(a.status==='open'&&now-a.at>72*3600000){a.status='lapsed';a.answeredAt=now;}}
 if(s.travel&&!s.paused){const f=clip((now-s.travel.startedAt)/s.travel.duration,0,1);s.position=along(s.travel,f);if(f===1){const boat=s.travel.boat;s.travel=null;if(boat)landed(s,now);if(s.pending){const q=s.pending;s.pending=null;perform(s,q,now);}s.revision++;}}
 s.updatedAt=now;return s;
}
// Do one thing at the place he is standing in, and let it leave its mark: the feed, how he feels, and what he learns from it.
export function perform(s,q,now){
 const p=placeById(q.place);if(!p)return null;const before={...s.needs},hour=perth(now).hour,key=q.place+'.'+q.what;
 try{
  const line=doActivity(s,q.place,q.what,{now,hour,text:q.text,skill:PRACTICE[key]?level(s,PRACTICE[key]):0});if(PRACTICE[key])practise(s,PRACTICE[key],now);
  // the same thing over and over stops being fun
  for(const k of ['joy','curiosity','calm','social'])if(s.needs[k]>before[k])s.needs[k]=before[k]+(s.needs[k]-before[k])*.7;
  const again=(s.recentActs||[]).slice(0,14).filter(k=>k===key).length;if(again)for(const k of ['joy','curiosity','calm'])if(s.needs[k]>before[k])s.needs[k]=before[k]+(s.needs[k]-before[k])/(1+again*.7);
  s.recentActs=[key,...(s.recentActs||[])].slice(0,40);const empty=/found nothing/.test(line);
  learn(s,key,p.does[q.what].label,before,empty,now);habit(s,q.place,hour);
  s.doing={label:ing(p.does[q.what].label),place:q.place,what:q.what,at:now,until:now+(q.by==='self'?60+Math.random()*90:45+Math.random()*70)*1000};
  // left to himself he takes his time, and the feed does not say the same sentence twice in an afternoon
  if(!(q.by==='self'&&s.feed.some(f=>f.text===line&&now-f.at<3*3600000)))log(s,'did',line,{why:q.why||null,by:q.by||'plan',ok:true,place:q.place},now);remember(s,line,'action',now);if(p.own&&q.what==='work')workOn(s,p.id,now);s.lastResults=[...(s.lastResults||[]),{ok:true,type:'do',text:line}].slice(-6);return line;
 }catch(e){const text='Got to '+p.name+' but: '+e.message;s.sour=Object.fromEntries([[key,now+(/already own/i.test(e.message)?20:3)*3600000],...Object.entries(s.sour||{}).filter(([k,v])=>v>now&&k!==key)].slice(0,30)); // it did not work: he leaves it alone for a while
  s.lastResults=[...(s.lastResults||[]),{ok:false,type:'do',text}].slice(-6);log(s,'did',text,{ok:false,by:q.by||'plan',place:q.place},now);return null;}
}
// He walks at his own pace; in the city he hops on a tram when it is far.
function walk(s,to,now){const from={...s.position},path=route(s,from,to),d=pathLength(from,path),ride=d>9?rideOf(s):null,k=ride?rideSpeed(s,ride):1,tram=regionOf(from)==='city'&&d>70&&k<1.6,speed=tram?5:(regionOf(from)==='city'?2.8:d>60?2.6:1.8)*k;s.travel={from,to,path,startedAt:now,duration:Math.max(1500,d/speed*1000),...(tram?{tram:true}:ride?{ride}:{})};}
// The boat Jesse gave him. A crossing takes a couple of minutes, longer in a blow.
export function setSail(s,region,now){const from={...s.position},path=region==='city'?[JETTY_END,{x:8,z:180},QUAY,{x:12,z:340}]:[QUAY,{x:34,z:190},JETTY_END,{x:18,z:37}];s.pending=null;s.travel={from,to:path.at(-1),path,startedAt:now,duration:Math.round(130000*boatSpeed(s)*(1+Math.min(60,s.weather?.wind||10)/80)),boat:region};}
function landed(s,now){s.sailedAt=now;const city=regionOf(s.position)==='city',first=city&&!s.sailed;if(city)s.sailed=(s.sailed||0)+1;practise(s,'sailing',now);log(s,'did',first?'Tied up at the Ferry Quay. First time in '+CITY.name+'. It does not stop anywhere you look.':city?'Tied up at the Ferry Quay in '+CITY.name+'.':'Tied up at his own jetty. Home.',{ok:true,by:'self',place:city?'quay':'jetty'},now);if(first)memorise(s,'The first time I sailed to '+CITY.name+' and saw how big it is.','moment',10,now);s.needs.curiosity=clip(s.needs.curiosity+(first?.5:.12),0,1);s.fresh=true;}
// Holding the clock: keep only the part of the way that is still ahead of him.
export function holdTravel(s,now){const t=s.travel;if(!t)return;const f=clip((now-t.startedAt)/t.duration,0,1),L=pathLength(t.from,t.path||[t.to]);let left=L*f,q=t.from;const rest=[];for(const p of t.path||[t.to]){const d=Math.hypot(p.x-q.x,p.z-q.z);if(left>d)left-=d;else{left=-1;rest.push(p);}q=p;}t.path=rest.length?rest:[t.to];t.from={...s.position};t.duration=Math.max(1,t.duration*(1-f));t.startedAt=now;}
export function remember(s,line,kind='event',now=Date.now()){s.memories.unshift({text:String(line).slice(0,500),kind,at:now});s.memories=s.memories.slice(0,80);}
function validateObject(o,s){
 if(!o||!text(o.id,32)||!/^[a-z0-9_-]+$/.test(o.id)||!text(o.name,60))throw Error('Object needs a short id and name');
 if(!finite(o.x,-s.terrain.radius,s.terrain.radius)||!finite(o.z,-s.terrain.radius,s.terrain.radius)||Math.hypot(o.x,o.z)>s.terrain.radius-.3)throw Error('Object must be on the island');
 if(!Array.isArray(o.parts)||o.parts.length<1||o.parts.length>LIMITS.partsPerObject)throw Error('Use 1–16 shape parts per object');
 for(const p of o.parts){if(!['box','sphere','cone','cylinder','torus'].includes(p.shape)||!colour(p.color)||!vector(p.position,-5,5)||!vector(p.scale,.04,8)||p.rotation&&!vector(p.rotation,-6.29,6.29))throw Error('Invalid shape, colour, position or scale');}
 if(o.rotation!==undefined&&!finite(o.rotation,-6.29,6.29))throw Error('Invalid object rotation');
 const total=s.objects.filter(x=>x.id!==o.id).reduce((n,x)=>n+x.parts.length,0)+o.parts.length;if(total>LIMITS.parts)throw Error('World is full; simplify or remove something first');
 return {id:o.id,name:o.name,x:o.x,z:o.z,rotation:o.rotation||0,parts:o.parts.map(p=>({shape:p.shape,color:p.color,position:p.position,scale:p.scale,rotation:p.rotation||[0,0,0]}))};
}
export function applyAction(s,a,now=Date.now()){
 if(!a||typeof a!=='object')throw Error('Action must be an object');
 if(a.type==='build'||a.type==='edit'){
  const i=s.objects.findIndex(o=>o.id===a.id);if(a.type==='build'&&i>=0)throw Error('Id already exists; use edit');if(a.type==='edit'&&i<0)throw Error('Object does not exist');if(i<0&&s.objects.length>=LIMITS.objects)throw Error('Object limit reached; remove an object first');
  const o=validateObject(a,s);if(i<0)s.objects.push(o);else s.objects[i]=o;return `${a.type==='build'?'Built':'Remade'} ${o.name}.`;
 }
 if(a.type==='remove'){const i=s.objects.findIndex(o=>o.id===a.id);if(i<0)throw Error('Object does not exist');const [o]=s.objects.splice(i,1);return `Removed ${o.name}.`;}
 if(a.type==='move'){const o=s.objects.find(o=>o.id===a.id);if(!o)throw Error('Object does not exist');const next=validateObject({...o,x:a.x,z:a.z,rotation:a.rotation??o.rotation},s);Object.assign(o,next);return `Moved ${o.name}.`;}
 if(a.type==='terrain'){
  const next={...s.terrain};for(const k of ['color','sand','water','sky'])if(a[k]!==undefined){if(!colour(a[k]))throw Error('Use hex colours');next[k]=a[k];}
  if(a.radius!==undefined){if(!finite(a.radius,ISLAND_RADIUS,LIMITS.radius))throw Error('Island radius must be '+ISLAND_RADIUS+'–'+LIMITS.radius+' (the town needs the room)');if([...s.objects,s.position,...(s.travel?[s.travel.to]:[])].some(o=>Math.hypot(o.x,o.z)>a.radius-.3))throw Error('Move outlying objects and yourself before shrinking the island');next.radius=a.radius;}
  s.terrain=next;return 'Reshaped the island’s landscape.';
 }
 if(a.type==='weather'){if(typeof a.rain!=='boolean')throw Error('rain must be boolean');s.rain=a.rain;return a.rain?'Brought a little rain to the island.':'Let the sunshine return.';}
 if(a.type==='go'){let to={x:a.x,z:a.z},name='';if(a.place!==undefined){const p=placeById(a.place);if(!p)throw Error('No such place. Places: '+PLACES.map(x=>x.id).join(', '));to=doorOf(p);name=p.name;}
  if(!finite(to.x,-200,200)||!finite(to.z,-200,600)||!onLand(s,to.x,to.z))throw Error('Destination must be on the island');s.pending=null;walk(s,to,now);return name?'Set off for '+name+'.':'Set off to explore.';}
 if(a.type==='do'){const p=placeById(a.place);if(!p)throw Error('No such place. Places: '+PLACES.map(x=>x.id).join(', '));if(!p.does[a.what])throw Error('At '+p.name+' you can: '+Object.keys(p.does).join(', '));if(a.text!==undefined&&!text(a.text,240))throw Error('text must be 1–240 characters');
  if(isAt(s,p)&&!s.travel)return doActivity(s,p.id,a.what,{now,hour:perth(now).hour,text:a.text});
  s.pending={place:p.id,what:a.what,text:a.text,why:a.why,by:a.by};walk(s,doorOf(p),now);return 'Set off for '+p.name+' to '+p.does[a.what].label.replace(/ \(.*\)$/,'')+'. It happens when you arrive.';}
 if(a.type==='use'){return useItem(s,a.item,{plant:()=>{if(regionOf(s.position)!=='island')throw Error('There is nowhere to plant anything in the city');const hue=['#e86a8a','#ffd27a','#b48ae8','#ff9a5a','#f3ede4'][s.seq%5];applyAction(s,{type:'build',id:'flower-'+(s.seq+1),name:'Flowers I planted',x:Math.round(s.position.x*10)/10,z:Math.round(s.position.z*10)/10,parts:[part('cylinder','#5f9f5a',[0,.25,0],[.08,.5,.08]),part('sphere',hue,[0,.55,0],[.34,.3,.34]),part('sphere','#5f9f5a',[.2,.12,0],[.3,.12,.2])]},now);s.seq++;}});}
 if(a.type==='give'){const it=ITEMS[a.item];if(!it||!bagHas(s,a.item))throw Error('You are not carrying that. Your bag: '+(s.bag.map(b=>b.id).join(', ')||'empty'));bagTake(s,a.item);if(s.wearing===a.item)s.wearing=null;s.given.unshift({id:a.item,name:it.name,at:now});s.given=s.given.slice(0,60);s.chat.push({id:newId(s,'c'),from:'pip',text:'I am giving you my '+it.name+'.',at:now,present:a.item});s.chat=s.chat.slice(-200);s.needs.social=clip(s.needs.social+.25,0,1);s.needs.joy=clip(s.needs.joy+.15,0,1);return 'Gave '+s.person+' my '+it.name+'.';}
 if(a.type==='play'){s.needs.joy=clip(s.needs.joy+.4,0,1);return 'Played for a while.';}
 if(a.type==='tell'){if(!text(a.text,240))throw Error('Say 1–240 characters');s.chat.push({id:newId(s,'c'),from:'pip',text:a.text.trim(),at:now});s.chat=s.chat.slice(-200);s.needs.social=clip(s.needs.social+.2,0,1);return 'Told '+s.person+': '+a.text.trim();}
 if(a.type==='ask'){if(!text(a.text,160)||a.why!==undefined&&!text(a.why,160))throw Error('A request needs 1–160 characters');if(s.asks.filter(x=>x.status==='open').length>=3)throw Error('Three requests are already waiting for '+s.person+'; wait for an answer');if(s.asks.some(x=>x.status==='open'&&x.text===a.text.trim()))throw Error('You already asked that');s.asks.unshift({id:newId(s,'a'),text:a.text.trim(),why:a.why?a.why.trim():'',at:now,status:'open',answer:'',answeredAt:null,item:Object.hasOwn(WARES,String(a.item))?a.item:null,shells:!Object.hasOwn(WARES,String(a.item))&&Number.isSafeInteger(a.shells)&&a.shells>0&&a.shells<=1e6?a.shells:0});s.asks=s.asks.slice(0,40);return 'Asked '+s.person+': '+a.text.trim();}
 if(a.type==='promise'){if(!text(a.text,160)||!finite(a.hours,1,72))throw Error('A promise needs text and hours between 1 and 72');if(s.promises.filter(x=>x.status==='open').length>=3)throw Error('Keep the promises you already made first');s.promises.unshift({id:newId(s,'p'),text:a.text.trim(),at:now,due:now+a.hours*3600000,status:'open',endedAt:null});s.promises=s.promises.slice(0,40);return 'Promised: '+a.text.trim();}
 if(a.type==='keep'){const p=s.promises.find(x=>x.id===a.id&&x.status==='open');if(!p)throw Error('No open promise with that id');p.status='kept';p.endedAt=now;s.needs.joy=clip(s.needs.joy+.25,0,1);s.needs.calm=clip(s.needs.calm+.2,0,1);return 'Kept a promise: '+p.text;}
 if(a.type==='wonder'){if(!text(a.text,200))throw Error('A wondering needs 1–200 characters');s.wonders=[{text:a.text.trim(),at:now},...s.wonders.filter(w=>w.text!==a.text.trim())].slice(0,12);return 'Wondered: '+a.text.trim();}
 if(a.type==='diary'){if(!text(a.text,700))throw Error('A diary entry needs 1–700 characters');const day=perth(now).day;s.diary=[{day,text:a.text.trim(),at:now},...s.diary.filter(d=>d.day!==day)].slice(0,90);return 'Wrote in my diary.';}
 if(a.type==='become'){if(!text(a.text,400))throw Error('Describe yourself in 1–400 characters');const day=perth(now).day;if(s.lastBecome===day)throw Error('You already changed today; sleep on it');s.lastBecome=day;s.character=a.text.trim();return 'Something in me changed.';}
 if(a.type==='rest'||a.type==='eat'){const k=a.type==='rest'?'energy':'food';s.needs[k]=clip(s.needs[k]+.45,0,1);if(a.type==='rest')s.needs.calm=clip(s.needs.calm+.2,0,1);return a.type==='rest'?'Took a peaceful rest.':'Found something to eat.';}
 if(a.type==='remember'){if(!text(a.text,200))throw Error('Memory must be 1–200 characters');s.notes=[a.text,...s.notes.filter(n=>n!==a.text)].slice(0,10);return 'Kept a memory: '+a.text;}
 throw Error('Unknown action. Use a world tool from the allowed list.');
}
export function applyDecision(s,decision,now=Date.now()){
 if(!decision||!Array.isArray(decision.actions)||decision.actions.length>LIMITS.actions||!text(decision.say,240)||!text(decision.goal,240))throw Error('Need say, goal and at most six actions');
 advance(s,now);const results=[];for(const a of decision.actions){try{const result=applyAction(s,a,now);results.push({ok:true,type:a.type,text:result});remember(s,result,'action',now);}catch(e){results.push({ok:false,type:a?.type||'unknown',text:e.message});}}
 s.goal=decision.goal;s.thought=decision.say;s.lastResults=results;s.lastDecision=now;s.decisions++;s.revision++;s.needs.curiosity=clip(s.needs.curiosity+.15,0,1);remember(s,decision.say,'Pip',now);return results;
}
export {newId,clip,doorOf,isAt,placeById,nearestPlace,walk,bagHas};
