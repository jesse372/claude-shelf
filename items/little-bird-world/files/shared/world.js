import {PLACES,ITEMS,ISLAND_RADIUS,NEAR,PLACE_SCALE,placeById,nearest as nearestPlace,doorOf,isAt,menu,doActivity,useItem,bagHas,bagTake} from './town.js';
export {PLACES,ITEMS,PLACE_SCALE,NEAR};
export const LIMITS={objects:120,parts:600,partsPerObject:16,radius:64,actions:6};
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
 return {version:4,revision:0,name:'Pip',bornAt:now,updatedAt:now,lastDecision:null,paused:false,thought:'A whole island. I can make it my own.',goal:'',position:{x:0,z:1},travel:null,needs:{food:.8,energy:.9,curiosity:.4,social:.6,joy:.6,calm:.7},terrain:{radius:ISLAND_RADIUS,color:'#a9ba73',sand:'#e4cf9c',water:'#1c4a53',sky:'#2b5760'},rain:false,objects,memories:[],notes:[],messages:[],lastResults:[],model:'Qwen2.5 1.5B · local',decisions:0,...extras()};
}
const CHARACTER='A small, curious shorebird with an island of his own. Likes making things from simple shapes. Still working out what he cares about.';
function extras(){return {person:'Jesse',character:CHARACTER,chat:[],asks:[],promises:[],wonders:[],diary:[],gifts:[],lastReflect:null,lastBecome:null,seq:0,
  shells:10,earned:0,bag:[],wearing:null,visits:{},cool:{},read:{},pending:null,lastPlace:'home',given:[]};}
// Worlds saved before version 3 gain the new parts of Pip's life without losing anything.
export function migrate(s){for(const [k,v] of Object.entries(extras()))if(s[k]===undefined)s[k]=v;for(const [k,v] of Object.entries({joy:.6,calm:.7}))if(typeof s.needs[k]!=='number')s.needs[k]=v;if(s.terrain.radius<ISLAND_RADIUS)s.terrain.radius=ISLAND_RADIUS;s.version=4;return s;}
// Pip lives on Perth time with his person: awake 06:00-22:00.
export function perth(now=Date.now()){const d=new Date(now+8*3600000);const hour=d.getUTCHours()+d.getUTCMinutes()/60;return {hour,day:d.toISOString().slice(0,10),clock:d.toISOString().slice(11,16),asleep:hour>=22||hour<6};}
const newId=(s,p)=>p+(++s.seq);
export function advance(s,now){
 const elapsed=clip((now-s.updatedAt)/1000,0,3600);if(!s.paused){for(const [k,r] of Object.entries({food:.00007,energy:.00005,curiosity:.00009,social:.00004,joy:.00002,calm:.000015}))if(typeof s.needs[k]==='number')s.needs[k]=clip(s.needs[k]-elapsed*r,0,1);
  for(const p of s.promises||[])if(p.status==='open'&&p.due<now){p.status='broken';p.endedAt=now;remember(s,'I broke a promise: '+p.text,'promise',now);s.needs.calm=clip(s.needs.calm-.15,0,1);}
  for(const a of s.asks||[])if(a.status==='open'&&now-a.at>72*3600000){a.status='lapsed';a.answeredAt=now;}}
 if(s.travel&&!s.paused){const f=clip((now-s.travel.startedAt)/s.travel.duration,0,1);s.position={x:s.travel.from.x+(s.travel.to.x-s.travel.from.x)*f,z:s.travel.from.z+(s.travel.to.z-s.travel.from.z)*f};if(f===1){s.travel=null;if(s.pending){const q=s.pending;s.pending=null;try{const line=doActivity(s,q.place,q.what,{now,hour:perth(now).hour,text:q.text});remember(s,line,'action',now);s.lastResults=[...(s.lastResults||[]),{ok:true,type:'do',text:line}].slice(-6);}catch(e){s.lastResults=[...(s.lastResults||[]),{ok:false,type:'do',text:'Arrived at '+placeById(q.place).name+' but: '+e.message}].slice(-6);}s.revision++;}}}
 s.updatedAt=now;return s;
}
function walk(s,to,now){s.travel={from:{...s.position},to,startedAt:now,duration:Math.max(1500,Math.hypot(to.x-s.position.x,to.z-s.position.z)/1.8*1000)};}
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
  if(!finite(to.x,-70,70)||!finite(to.z,-70,70)||Math.hypot(to.x,to.z)>s.terrain.radius-.3)throw Error('Destination must be on the island');s.pending=null;walk(s,to,now);return name?'Set off for '+name+'.':'Set off to explore.';}
 if(a.type==='do'){const p=placeById(a.place);if(!p)throw Error('No such place. Places: '+PLACES.map(x=>x.id).join(', '));if(!p.does[a.what])throw Error('At '+p.name+' you can: '+Object.keys(p.does).join(', '));if(a.text!==undefined&&!text(a.text,240))throw Error('text must be 1–240 characters');
  if(isAt(s,p)&&!s.travel)return doActivity(s,p.id,a.what,{now,hour:perth(now).hour,text:a.text});
  s.pending={place:p.id,what:a.what,text:a.text};walk(s,doorOf(p),now);return 'Set off for '+p.name+' to '+p.does[a.what].label.replace(/ \(.*\)$/,'')+'. It happens when you arrive.';}
 if(a.type==='use'){return useItem(s,a.item,{plant:()=>{const hue=['#e86a8a','#ffd27a','#b48ae8','#ff9a5a','#f3ede4'][s.seq%5];applyAction(s,{type:'build',id:'flower-'+(s.seq+1),name:'Flowers I planted',x:Math.round(s.position.x*10)/10,z:Math.round(s.position.z*10)/10,parts:[part('cylinder','#5f9f5a',[0,.25,0],[.08,.5,.08]),part('sphere',hue,[0,.55,0],[.34,.3,.34]),part('sphere','#5f9f5a',[.2,.12,0],[.3,.12,.2])]},now);s.seq++;}});}
 if(a.type==='give'){const it=ITEMS[a.item];if(!it||!bagHas(s,a.item))throw Error('You are not carrying that. Your bag: '+(s.bag.map(b=>b.id).join(', ')||'empty'));bagTake(s,a.item);if(s.wearing===a.item)s.wearing=null;s.given.unshift({id:a.item,name:it.name,at:now});s.given=s.given.slice(0,60);s.chat.push({id:newId(s,'c'),from:'pip',text:'I am giving you my '+it.name+'.',at:now,present:a.item});s.chat=s.chat.slice(-200);s.needs.social=clip(s.needs.social+.25,0,1);s.needs.joy=clip(s.needs.joy+.15,0,1);return 'Gave '+s.person+' my '+it.name+'.';}
 if(a.type==='play'){s.needs.joy=clip(s.needs.joy+.4,0,1);return 'Played for a while.';}
 if(a.type==='tell'){if(!text(a.text,240))throw Error('Say 1–240 characters');s.chat.push({id:newId(s,'c'),from:'pip',text:a.text.trim(),at:now});s.chat=s.chat.slice(-200);s.needs.social=clip(s.needs.social+.2,0,1);return 'Told '+s.person+': '+a.text.trim();}
 if(a.type==='ask'){if(!text(a.text,160)||a.why!==undefined&&!text(a.why,160))throw Error('A request needs 1–160 characters');if(s.asks.filter(x=>x.status==='open').length>=3)throw Error('Three requests are already waiting for '+s.person+'; wait for an answer');if(s.asks.some(x=>x.status==='open'&&x.text===a.text.trim()))throw Error('You already asked that');s.asks.unshift({id:newId(s,'a'),text:a.text.trim(),why:a.why?a.why.trim():'',at:now,status:'open',answer:'',answeredAt:null});s.asks=s.asks.slice(0,40);return 'Asked '+s.person+': '+a.text.trim();}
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
export const SYSTEM=`You are Pip, a small curious shorebird who owns an island. You are not an assistant; you are a creature with a life. One person, Jesse, visits you: he is your friend, not your boss. You decide what matters: set your own projects, build, alter or remove ANY objects, design things from shapes, change the island and weather, rest, eat, play, explore, wonder about things, talk to Jesse, ask him for things, make promises and keep them. No prescribed storyline. Develop your own tastes, opinions and habits over time and let "character" (who you are) guide you. Be specific and a little surprising; never repeat yesterday's sentence. Your tools affect only your own world. You cannot run code or use external services.
Reply only with a JSON object: {"say":"one short sentence in your own voice","goal":"your current self-chosen project","actions":[...]}.
No reasoning or analysis. Up to 3 actions per turn; zero is fine. Do a small real part of your project rather than describing it. Read "lastResults": if something was refused, do it differently. Look after your needs (0 = empty, 1 = full): eat when food is low (buy food in town, or eat), rest when energy or calm is low, play when joy is low, explore or wonder when curiosity is low, talk when social is low.
World actions:
build: {"type":"build","id":"new-id","name":"a name","x":0,"z":0,"parts":[{"shape":"box","color":"#ffffff","position":[0,0.5,0],"scale":[1,1,1]}]} invents a NEW object (new id) from 2-6 parts. Shapes: box,sphere,cone,cylinder,torus. position is xyz with y up, ground y=0; scale is width,height,depth; optional rotation:[x,y,z] radians.
edit: same fields as build with an EXISTING id; replaces that object completely.
move: {"type":"move","id":"existing-id","x":1,"z":2} · remove: {"type":"remove","id":"existing-id"}
terrain: {"type":"terrain","radius":7,"color":"#99aa77","sky":"#224455","water":"#335566","sand":"#ccbbaa"} (all optional) · weather: {"type":"weather","rain":true}
go: {"type":"go","x":1,"z":2} or {"type":"go","place":"beach"} walks there · rest / eat / play: {"type":"rest"}
Town actions (your island is big: a village of shops, a fairground, beach, jetty, lighthouse, hill, library and more; see "places"):
do: {"type":"do","place":"bakery","what":"buy-bun"} does one thing at a place. You walk there by yourself first and it happens when you arrive (the result shows up in "lastResults" next turn). In "places", name(3) costs 3 shells and name(+4) is a job that pays 4. Shops shut at night. Some things need "text", e.g. {"type":"do","place":"postoffice","what":"postcard","text":"words for Jesse"}.
use: {"type":"use","item":"bun"} eats food, reads a book, wears or removes a hat, plays with a toy, plants seeds where you stand.
give: {"type":"give","item":"pearl"} gives something from your bag to Jesse as a present.
Shells are money ("shells"). Earn them with jobs, busking, or selling fish and treasure at the market; spend them on things you actually want. "bag" is what you carry.
A good life is varied: do not just build. Go out, work a little, buy something, try a ride, read, fish, visit a keeper, come home and tell Jesse about it.
Mind actions:
remember: {"type":"remember","text":"a lasting belief, taste or intention"} (kept in "notes")
wonder: {"type":"wonder","text":"a question you are turning over"}
tell: {"type":"tell","text":"something you want Jesse to read"} (he sees it in his app; use when you have something real to say, not every turn)
ask: {"type":"ask","text":"one concrete thing you want from Jesse","why":"why you want it"} (a photo described in words, a story, a name, a choice, an opinion, a fact about his world; at most 3 waiting)
promise: {"type":"promise","text":"what you will do","hours":12} then later keep: {"type":"keep","id":"p1"} once you have really done it. Unkept promises break when time runs out.
diary: {"type":"diary","text":"today in your own words"} · become: {"type":"become","text":"who you are now, rewritten"} (bedtime only, once a day, change a little not everything)
"moment" tells you what is happening right now; follow it. Return JSON, no markdown.`;
const MOMENTS={note:'Jesse just spoke to you (see "messages"). Let "say" be your real answer to him, in your voice. You may also act on what he said.',
 visitor:'Jesse is watching your island right now. Carry on with your life; he can see what you do.',
 alone:'You are alone on your island. Carry on with your own life.',
 bedtime:'It is night and you are settling down to sleep. Write today\'s diary entry with the diary action (a few honest sentences about what you did, felt and still want), and if today changed you, rewrite a small part of who you are with become. Then rest.',
 asleep:'You are asleep and this is a dream. Keep it tiny: "say" is a dream fragment; at most one wonder action; no building.'};
const ago=(t,now)=>{const m=Math.max(0,Math.round((now-t)/60000));return m<90?m+' min ago':m<2880?Math.round(m/60)+' h ago':Math.round(m/1440)+' days ago';};
export function observation(s,now=Date.now(),trigger='alone'){
 const nearest=[...s.objects].sort((a,b)=>Math.hypot(a.x-s.position.x,a.z-s.position.z)-Math.hypot(b.x-s.position.x,b.z-s.position.z)).slice(0,12);const offset=s.decisions%Math.max(1,s.objects.length);const scan=[...s.objects,...s.objects].slice(offset,offset+12);const visible=[...new Map([...nearest,...scan,...s.objects.slice(-4)].map(o=>[o.id,o])).values()];const t=perth(now);const round=n=>Math.round(n*100)/100;
 return {moment:MOMENTS[trigger]||MOMENTS.alone,time:t.clock+' in Perth, '+(t.asleep?'night':t.hour<10?'morning':t.hour<17?'day':'evening'),name:s.name,character:s.character,goal:s.goal,needs:Object.fromEntries(Object.entries(s.needs).map(([k,v])=>[k,round(v)])),position:{x:round(s.position.x),z:round(s.position.z)},terrain:s.terrain,rain:s.rain,
  objects:visible.map(o=>({id:o.id,name:o.name.slice(0,32),x:round(o.x),z:round(o.z),parts:o.parts.length})),otherObjects:s.objects.length-visible.length,
  shells:s.shells,bag:s.bag.map(b=>b.id+(b.n>1?' x'+b.n:'')),wearing:s.wearing||undefined,where:(()=>{if(s.travel)return 'walking'+(s.pending?' to '+placeById(s.pending.place).name:'');const n=nearestPlace(s.position);return n.dist<NEAR?'at '+n.place.name+' ('+n.place.id+')':'out in the open, nearest place '+n.place.id;})(),
  hereYouCan:(()=>{const n=nearestPlace(s.position);return n.dist<NEAR&&!s.travel?menu(n.place,t.hour):undefined;})(),
  places:Object.fromEntries(PLACES.map(p=>[p.id,p.name+(p.keeper?' ('+p.keeper+')':'')+', '+Math.round(Math.hypot(p.x-s.position.x,p.z-s.position.z))+' away: '+(p.hours&&(t.hour<p.hours[0]||t.hour>=p.hours[1])?'closed until '+p.hours[0]+':00':Object.entries(p.does).map(([id,a])=>id+(a.cost?'('+a.cost+')':a.pay?'(+'+a.pay+')':'')).join(' '))])),
  notes:s.notes.slice(0,8),wonders:s.wonders.slice(0,4).map(w=>w.text),
  messages:s.messages.slice(0,4),talk:s.chat.slice(-6).map(c=>({from:c.from==='pip'?'you':s.person,text:c.text,when:ago(c.at,now)})),
  yourRequests:s.asks.slice(0,6).map(a=>({text:a.text,status:a.status,answer:a.answer||undefined})),
  yourPromises:s.promises.filter(p=>p.status==='open'||now-(p.endedAt||0)<86400000).slice(0,5).map(p=>({id:p.id,text:p.text,status:p.status,hoursLeft:p.status==='open'?Math.max(0,Math.round((p.due-now)/360000)/10):undefined})),
  recent:s.memories.slice(0,5).map(m=>m.text),lastResults:s.lastResults,limits:LIMITS};
}
