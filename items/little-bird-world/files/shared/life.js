// How Pip lives (2026-12-21). A thought gives him a short plan; the island carries it out one move at a time; when the
// plan is empty he gets on with his day by himself (no model). Everything here is plain functions, tested in test/life.test.mjs.
// Calls to the model, the keepers and Wikipedia are made by backend/worker.js using the prompts at the bottom.
import {PLACES,ITEMS,NEAR,applyAction,perth,placeById,nearestPlace,doorOf,isAt,bagHas,newId,clip,walk} from './world.js';
import {CAPS,VOICE,cut,log,memorise,recall,openThread,closeThread,loudest,coolThreads,settleMemories,lessonLines,habits,believe,mood,feel} from './mind.js';
const open=(hours,h)=>!hours||(h>=hours[0]&&h<hours[1]);
const secs=(a,b,rng)=>(a+rng()*(b-a))*1000;

// ---------- the keepers have characters ----------
export const FOLK={
 bakery:{name:'Mossy',who:'a tortoise who runs the bakery. Speaks slowly, finishes every story, disapproves of rushing and of the cafe\'s scones. Secretly pleased when anyone comes back for seconds.'},
 cafe:{name:'Juniper',who:'an owl who runs the cafe. Half asleep in daylight, hears everything, passes most of it on. Refuses to fix the wobbly table and says it is a feature.'},
 toyshop:{name:'Button',who:'a mouse who runs the toy shop. Nervous, exact, counts things under his breath. Cannot bear a toy being put back on the wrong shelf.'},
 bookshop:{name:'Quill',who:'a heron who runs the bookshop. Very tall, very dry, recommends books people did not ask for. Has never admitted to not having read something.'},
 hatshop:{name:'Madame Plume',who:'a cockatoo who makes hats. Grand, loud, kind underneath. Thinks everyone is one hat away from greatness.'},
 market:{name:'Old Barnacle',who:'a crab who runs the market stall. Haggles over nothing, weighs everything twice, claims to be losing money. Knows what every bit of junk is worth.'},
 postoffice:{name:'Stamp',who:'a pelican who runs the post office. Keeps letters in his beak and so mumbles. Takes the rules seriously, bends them for friends.'},
 garden:{name:'Fern',who:'a hedgehog who runs the seed shed. Prefers plants. Blunt, muddy, generous with advice about watering.'},
 jetty:{name:'Captain Brine',who:'a cormorant on the jetty. Only really talks in weather and is wrong about it. Lost a good boat once and will not say how.'},
 lighthouse:{name:'Lumen',who:'a moth who keeps the lighthouse. Gets distracted by the lamp mid-sentence. Up all night, lonely around four in the morning.'},
 fair:{name:'Twirl',who:'a gecko who runs the fairground. Talks fast, always about to unveil something. The ring toss is slightly bent and he knows it.'},
 bandstand:{name:'Maestro Reed',who:'a frog who runs the bandstand. Strict about rhythm, scathing about whistling, cries at slow tunes.'},
 observatory:{name:'Nova',who:'a bat who runs the observatory. Patient, literal, upside down. Corrects small facts because it matters to her.'},
 library:{name:'Mrs Inkwell',who:'a wren who runs the library. Tiny, terrifying about late returns, does wonderful voices at story hour.'},
};
const FOLK_ID=v=>{const t=String(v||'').toLowerCase();return Object.keys(FOLK).find(id=>id===t||t.includes(FOLK[id].name.toLowerCase())||FOLK[id].name.toLowerCase().includes(t)&&t.length>3);};
export const folkState=(s,id)=>s.folk[id]=s.folk[id]||{warmth:.3,met:0,last:0,lines:[],rumour:''};

// ---------- Tuppence the hermit crab ----------
const PAL=[['following','is trundling along behind him'],['sulking','has gone into her shell and will not discuss it'],['busy','is moving one small stone from here to there'],['staring','is staring at something nobody else can see'],['ahead','has gone on ahead as if she is in charge'],['shopping','is trying on a bottle cap instead of her shell'],['digging','has dug herself in up to the eyes'],['close','is sitting on his foot']];
function palStep(s,now,rng){if(now-s.pal.at<(6+rng()*10)*60000&&s.pal.set)return;const [state,line]=PAL[Math.floor(rng()*PAL.length)];if(state===s.pal.state&&s.pal.set)return;s.pal={...s.pal,state,line,at:now,set:true};if(rng()<.14)log(s,'noticed',s.pal.name+' '+line+'.',{by:'self'},now);}

// ---------- getting on with it: the next thing he does with no model ----------
export function choose(s,now,rng=Math.random){
 const hour=perth(now).hour,n=s.needs,want=k=>Math.pow(1-(n[k]??1),2),list=[],recent=s.recentActs||[];
 const food=s.bag.find(b=>ITEMS[b.id]?.kind==='food');
 if(food&&n.food<.45)list.push({v:1.3*want('food')+.4,move:{use:food.id}});
 else if(!food&&n.food<.2&&s.shells<2)list.push({v:1.1,move:{eat:true}});
 for(const p of PLACES){if(!open(p.hours,hour))continue;const far=Math.hypot(p.x-s.position.x,p.z-s.position.z);
  for(const [what,a] of Object.entries(p.does)){const key=p.id+'.'+what;
   if(a.needsText||a.once&&bagHas(s,a.item)||a.has&&!bagHas(s,a.has)||a.cost&&s.shells<a.cost||!open(a.hours,hour)||a.cool&&s.cool[key]&&now-s.cool[key]<a.cool*60000)continue;
   if(a.pick&&s.shells<18||a.once&&s.shells<a.cost+6||a.item==='seeds'&&bagHas(s,'seeds'))continue;
   if(a.takes&&!(a.takes==='treasure'?s.bag.some(b=>ITEMS[b.id]?.kind==='treasure'):bagHas(s,a.takes)))continue;
   let v=0;for(const [k,g] of Object.entries(a.needs||{}))v+=g*(g>0?want(k)*2.2:.8);
   const it=a.item&&ITEMS[a.item];if(it?.food)v+=food?0:it.food*want('food')*2.4;else if(it)v+=.12;if(a.pick)v+=.15;
   if(a.pay||a.busk||a.takes)v+=s.shells<8?.32:.08;if(a.find)v+=.12;if(!s.visits[p.id])v+=.22;
   const l=s.lessons[key];if(l&&l.n>2)v+=(l.empty/l.n>.6?-.12:.04);
   v-=far*.0035+recent.filter(k=>k===key).length*.22+recent.slice(0,6).filter(k=>k.startsWith(p.id+'.')).length*.06;
   list.push({v:v+rng()*.2,move:{do:key}});}}
 if(bagHas(s,'seeds')&&hour<18)list.push({v:.2+rng()*.15,move:{use:'seeds'}});
 list.push({v:.05+rng()*.2,move:{potter:true}});
 return list.sort((a,b)=>b.v-a.v)[0].move;
}
function potter(s,now,rng){const mine=s.objects.filter(o=>!o.id.startsWith('tree-')),o=mine[Math.floor(rng()*mine.length)];if(!o)return null;const r=Math.max(1,Math.hypot(o.x,o.z));walk(s,{x:o.x*(1-1.6/r),z:o.z*(1-1.6/r)},now);s.doing={label:'having a look at '+o.name.toLowerCase().replace(/^my /,'his '),what:'look',at:now,until:now+secs(30,70,rng)};s.needs.curiosity=clip(s.needs.curiosity+.05,0,1);log(s,'did','Went to have a look at '+o.name.toLowerCase()+'.',{by:'self',ok:true},now);return true;}

// ---------- one move. Returns {need:'talk'|'make'|'lookup',...} when the worker has to ask a model or the web ----------
export function doMove(s,m,now=Date.now(),rng=Math.random,by='plan'){
 const why=m.why?cut(m.why,140):null,say=(t,sec=12)=>{s.saying={text:t,until:now+sec*1000};};
 const act=(a,label,sec=[25,60])=>{const line=applyAction(s,a,now);if(label)s.doing={label,what:a.type,at:now,until:now+secs(...sec,rng)};return line;};
 const refuse=t=>{log(s,'did',t,{ok:false,why,by},now);return {ok:false,text:t};};
 try{
  if(m.do){let [place,what]=String(m.do).replace(/\(.*?\)/g,'').trim().split('.');const p=placeById(place);if(!p)return refuse('Tried to go somewhere that is not on the island ('+cut(m.do,40)+').');
   if(what==='postcard'&&!m.text)return refuse('Went to write a postcard and had no words.');
   if(!p.does[what]){if(!what){what=null;}else return refuse('There is no such thing to do at '+p.name+' ('+cut(what,30)+').');}
   if(!what)return doMove(s,{go:place,why},now,rng,by);
   if(isAt(s,p)&&!s.travel)s.pending={place,what,text:m.text,why,by},s.travel={from:{...s.position},to:{...s.position},startedAt:now-1,duration:1};else applyAction(s,{type:'do',place,what,text:m.text?cut(m.text,230):undefined,why,by},now);return {ok:true};}
  if(m.go){applyAction(s,{type:'go',place:String(m.go).split('.')[0]},now);log(s,'did','Set off for '+placeById(String(m.go).split('.')[0]).name+'.',{why,by,ok:true},now);return {ok:true};}
  if(m.say){const t=cut(m.say,200);say(t);log(s,'said',t,{why,by},now);s.needs.social=clip(s.needs.social+.03,0,1);s.doing={label:'saying something out loud',what:'say',at:now,until:now+9000};return {ok:true};}
  if(m.talk){const id=FOLK_ID(m.talk);if(!id)return refuse('Went to talk to '+cut(m.talk,30)+', who does not live here.');const p=placeById(id);
   if(!open(p.hours,perth(now).hour))return refuse('Went to find '+FOLK[id].name+' but '+p.name+' is shut.');
   if(!isAt(s,p)||s.travel){walk(s,doorOf(p),now);s.plan.unshift({...m,talk:id});return {ok:true,walking:true};}
   const text=cut(m.text||m.say||'Hello.',220);say(text);log(s,'said','To '+FOLK[id].name+': '+text,{why,by,to:id},now);s.doing={label:'talking to '+FOLK[id].name,what:'talk',place:id,at:now,until:now+25000};return {ok:true,need:'talk',id,text};}
  if(m.favour){const id=FOLK_ID(m.for);if(!id)return refuse('Had a favour to do and could not remember who for.');const p=placeById(id);if(!open(p.hours,perth(now).hour))return refuse('Went to do '+FOLK[id].name+' a favour but '+p.name+' is shut.');
   if(!isAt(s,p)||s.travel){walk(s,doorOf(p),now);s.plan.unshift({...m,for:id});return {ok:true,walking:true};}
   const f=folkState(s,id),t=cut(m.favour,140);if(now-(f.favourAt||0)<2*3600000)return refuse('Has already done '+FOLK[id].name+' a favour today.');f.favourAt=now;f.warmth=clip(f.warmth+.07,0,1);f.lines=[...f.lines,['Pip','(did the favour: '+t+')']].slice(-10);s.shells+=2;s.earned=(s.earned||0)+2;s.needs.joy=clip(s.needs.joy+.12,0,1);s.needs.energy=clip(s.needs.energy-.08,0,1);
   const line='Did a favour for '+FOLK[id].name+': '+t.replace(/\.$/,'')+'. Two shells and a nod.';log(s,'did',line,{why,by,ok:true,place:id},now);memorise(s,line,'person',5,now);s.doing={label:'doing '+FOLK[id].name+' a favour',what:'stack',place:id,at:now,until:now+secs(50,90,rng)};return {ok:true};}
  if(m.pal){const t=cut(typeof m.pal==='string'?m.pal:m.text||'',160)||'Sat with '+s.pal.name+'.';log(s,'did','With '+s.pal.name+': '+t,{why,by,ok:true},now);s.needs.social=clip(s.needs.social+.1,0,1);s.needs.calm=clip(s.needs.calm+.08,0,1);s.pal={...s.pal,state:'close',line:'is sitting on his foot',at:now,set:true};s.doing={label:'with '+s.pal.name,what:'pal',at:now,until:now+secs(25,50,rng)};return {ok:true};}
  if(m.make||m.revisit){const day=perth(now).day;if(s.madeDay!==day){s.madeDay=day;s.madeCount=0;}if(s.madeCount>=7)return refuse('Wanted to make something but his head is full for today.');
   const old=m.revisit&&s.works.find(w=>w.id===m.revisit||w.title.toLowerCase()===String(m.revisit).toLowerCase());if(m.revisit&&!old)return refuse('Looked for something he made and could not find it.');
   const kind=old?old.kind:['song','drawing','poem','build'].includes(m.make)?m.make:null;if(!kind)return refuse('Does not know how to make a '+cut(m.make,20)+'.');
   s.madeCount++;const title=cut(old?old.title:m.title||'Untitled',60),label=(old?'going back to ':'making a '+(kind==='build'?'thing':kind)+': ')+title;s.doing={label,what:'make',at:now,until:now+secs(70,130,rng)};
   return {ok:true,need:'make',kind,title,about:cut(m.about||m.why||title,200),old:old?.id||null,why};}
  if(m.lookup){const p=placeById('library'),q=cut(m.lookup,70);if(!open(p.hours,perth(now).hour))return refuse('Wanted to look up '+q+' but the library is shut.');if(!isAt(s,p)||s.travel){walk(s,doorOf(p),now);s.plan.unshift(m);return {ok:true,walking:true};}
   s.doing={label:'reading about '+q,what:'read',place:'library',at:now,until:now+secs(40,80,rng)};return {ok:true,need:'lookup',q,why};}
  if(m.tell){const t=cut(m.tell,320);if(s.chat.filter(c=>c.from==='pip'&&!c.reply&&perth(c.at).day===perth(now).day).length>=6)return refuse('Has already told '+s.person+' plenty today.');s.chat.push({id:newId(s,'c'),from:'pip',text:t,at:now});s.chat=s.chat.slice(-200);s.needs.social=clip(s.needs.social+.15,0,1);log(s,'said','To '+s.person+': '+t,{why,by},now);return {ok:true};}
  if(m.ask){act({type:'ask',text:cut(m.ask,155),why:m.because?cut(m.because,155):undefined});log(s,'mind','Asked '+s.person+': '+cut(m.ask,155),{change:'asked'},now);return {ok:true};}
  if(m.promise){act({type:'promise',text:cut(m.promise,155),hours:clip(Number(m.hours)||12,1,72)});log(s,'mind','Promised: '+cut(m.promise,155),{change:'promised'},now);return {ok:true};}
  if(m.keep){const line=act({type:'keep',id:String(m.keep)});log(s,'mind',line,{change:'kept'},now);memorise(s,line,'person',6,now);return {ok:true};}
  if(m.use){const id=String(m.use);const line=act({type:'use',item:id},ITEMS[id]?.kind==='food'?'eating a '+ITEMS[id].name:'busy with his '+(ITEMS[id]?.name||'things'));log(s,'did',line,{why,by,ok:true},now);return {ok:true};}
  if(m.give){const line=act({type:'give',item:String(m.give)});log(s,'did',line,{why,by,ok:true},now);return {ok:true};}
  if(m.rest){const line=act({type:'rest'},'having a rest',[60,120]);log(s,'did',line,{why,by,ok:true},now);return {ok:true};}
  if(m.eat){const line=act({type:'eat'},'foraging for something to eat',[40,80]);log(s,'did','Foraged for crumbs because the purse is empty.',{why,by,ok:true},now);return {ok:!!line};}
  if(m.potter){potter(s,now,rng);return {ok:true};}
  return refuse('Had an idea that made no sense.');
 }catch(e){return refuse(cut(e.message,200));}
}

// ---------- things that happen on the island whether he likes it or not ----------
// One small call each morning writes the day's happenings; they come out at their own times and he reacts to them.
export function setNews(s,d,day,now=Date.now()){const ev=(Array.isArray(d.happenings)?d.happenings:[]).filter(e=>e&&placeById(e.place)&&typeof e.what==='string').slice(0,6).map(e=>({hour:clip(Number(e.hour)||12,7,21),place:e.place,what:cut(e.what,200),out:false}));if(!ev.length)throw Error('No happenings came');s.today={day,events:ev.sort((a,b)=>a.hour-b.hour)};}
export function breakNews(s,now){const t=perth(now);if(!s.today||s.today.day!==t.day)return;for(const e of s.today.events)if(!e.out&&t.hour>=e.hour){e.out=true;if(t.hour-e.hour>2)continue;s.news=[{at:now,place:e.place,what:e.what},...s.news].slice(0,30);log(s,'news',e.what,{place:e.place},now);s.needs.curiosity=clip(s.needs.curiosity-.12,0,1);if(s.plan.length>1)s.plan.length=1;s.fresh=true;}}
export const newsPrompt=(s,now)=>({system:`You run a small seaside island town. Invent today's 5 small happenings, spread between 7 and 21 o'clock. Ordinary local trouble and oddity: something breaks, washes up, goes missing, is argued about, opens, gets a new sign, turns up in the wrong place. Concrete and physical, involving the keepers by name, never magic, never cute, never about Pip himself. One may carry on a story from before; at least three are new, in different places. One short plain sentence each, no em dashes.\n${ISLE}\nReply with JSON only: {"happenings":[{"hour":9.5,"place":"place id","what":".."}]}`,user:JSON.stringify({date:perth(now).day,before:s.news.slice(0,8).map(n=>n.what),gossip:Object.entries(s.folk).filter(([,f])=>f.rumour).slice(0,3).map(([id,f])=>FOLK[id].name+' says '+f.rumour)})});

// ---------- one step of his day ----------
export function step(s,now=Date.now(),rng=Math.random){
 const t=perth(now);feel(s,now);if(s.saying&&s.saying.until<now)s.saying=null;if(s.travel)return null;
 if(t.asleep){const home=placeById('home');s.plan=[];if(!isAt(s,home)){walk(s,{x:-3,z:-1.4},now);return null;}if(s.doing?.what!=='sleep'){s.doing={label:'asleep in his nest',what:'sleep',place:'home',at:now,until:now+9*3600000};log(s,'did','Went to bed.',{by:'self',ok:true},now);}return null;}
 if(s.doing?.what==='sleep'){s.doing=null;log(s,'did','Got up.',{by:'self',ok:true},now);settleMemories(s,now);coolThreads(s,now);}
 breakNews(s,now);if(s.doing&&s.doing.until>now)return null;s.doing=null;palStep(s,now,rng);
 const m=s.plan.shift();const r=doMove(s,m||choose(s,now,rng),now,rng,m?'plan':'self');return r&&r.need?r:null;
}
export function nextStepIn(s,now=Date.now()){if(s.travel)return Math.max(500,s.travel.startedAt+s.travel.duration-now+300);if(s.doing&&s.doing.until>now)return Math.min(60000,Math.max(1000,s.doing.until-now+200));return 2500;}

// ---------- what a thought does to him ----------
const MOVES=['do','favour','go','say','talk','pal','make','revisit','lookup','tell','ask','promise','keep','use','give','rest'];
export function applyThought(s,d,now=Date.now()){
 s.fresh=false;
 if(!d||typeof d!=='object'||typeof d.thought!=='string'||!d.thought.trim())throw Error('The thought came back empty');
 s.thought=cut(d.thought,240);s.lastDecision=now;s.decisions++;s.revision++;log(s,'thought',s.thought,{why:d.why?cut(d.why,120):null},now);
 if(d.noticed){const n=cut(d.noticed,240);log(s,'noticed',n,{by:'mind'},now);memorise(s,n,'moment',3,now);s.needs.curiosity=clip(s.needs.curiosity+.08,0,1);}
 for(const k of ['want','question','worry'])if(d[k]&&typeof d[k]==='string')openThread(s,k,d[k],now);
 if(d.done)for(const id of [].concat(d.done))closeThread(s,String(id),'done',now);
 if(d.believe)believe(s,String(d.believe),now);if(d.remember)memorise(s,d.remember,'moment',6,now);
 if(Array.isArray(d.plan)){const plan=d.plan.filter(m=>m&&typeof m==='object'&&MOVES.some(k=>m[k])).slice(0,4);if(plan.length){s.plan=plan;const w=d.why?cut(d.why,120):s.thought;if(!plan[0].why)plan[0].why=w;}}
 const top=loudest(s,now,1)[0];const g=d.project?cut(d.project,140):top?top.text:s.goal;s.goal=String(g||'').replace(/^to /i,'').replace(/^./,c=>c.toUpperCase());
}
export function addWork(s,r,data,now=Date.now()){
 const old=r.old&&s.works.find(w=>w.id===r.old),opinion=cut(data.opinion||'',180);delete data.opinion;
 if(old){old.data=data;old.version++;old.opinion=opinion;old.at=now;}else{s.works.unshift({id:newId(s,'w'),kind:r.kind,title:r.title,data,opinion,version:1,madeAt:now,at:now});if(s.works.length>CAPS.works)s.works.length=CAPS.works;}
 log(s,'made',(old?'Went back to "'+r.title+'" and changed it.':'Made a '+(r.kind==='build'?'thing':r.kind)+' called "'+r.title+'".')+(opinion?' '+opinion:''),{why:r.why||null,work:(old||s.works[0]).id},now);
 memorise(s,(old?'I went back to my ':'I made a ')+(r.kind==='build'?'thing':r.kind)+' called "'+r.title+'". '+opinion,'work',6,now);s.needs.joy=clip(s.needs.joy+.2,0,1);s.needs.curiosity=clip(s.needs.curiosity+.1,0,1);s.lastMade=now;
}
// Whatever a model draws or writes is checked here before it is kept.
const hex=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)?c:'#2b5760',num=(v,a,b)=>clip(Number.isFinite(+v)?+v:a,a,b);
export function cleanWork(kind,d){
 const opinion=d.opinion;
 if(kind==='song'){const notes=(d.notes||[]).filter(n=>Array.isArray(n)&&/^([A-G]#?[2-6]|-)$/.test(n[0])).slice(0,48).map(n=>[n[0],num(n[1],.25,4)]);if(notes.length<5)throw Error('The tune fell apart');return {notes,tempo:num(d.tempo,50,180),opinion};}
 if(kind==='poem'){const lines=(d.lines||[]).filter(l=>typeof l==='string'&&l.trim()).slice(0,12).map(l=>cut(l,110));if(!lines.length)throw Error('The words would not come');return {lines,opinion};}
 if(kind==='drawing'){const shapes=(d.shapes||[]).filter(Array.isArray).slice(0,40).map(q=>{const n=(i,a=-20,b=120)=>num(q[i],a,b);return q[0]==='circle'?['circle',n(1),n(2),n(3,.5,80),hex(q[4])]:q[0]==='ellipse'?['ellipse',n(1),n(2),n(3,.5,80),n(4,.5,80),hex(q[5])]:q[0]==='rect'?['rect',n(1),n(2),n(3,.5,140),n(4,.5,140),hex(q[5])]:q[0]==='line'?['line',n(1),n(2),n(3),n(4),n(5,.3,12),hex(q[6])]:q[0]==='poly'&&Array.isArray(q[1])&&q[1].length>5?['poly',q[1].slice(0,24).map(v=>num(v,-20,120)),hex(q[2])]:null;}).filter(Boolean);if(shapes.length<3)throw Error('The drawing came out as a smudge');return {bg:hex(d.bg),shapes,opinion};}
 const SH=['box','sphere','cone','cylinder','torus'];const parts=(d.parts||[]).filter(p=>p&&SH.includes(p.shape)&&Array.isArray(p.position)&&Array.isArray(p.scale)).slice(0,14).map(p=>({shape:p.shape,color:hex(p.color),position:[0,1,2].map(i=>num(p.position[i],i===1?0:-2.5,i===1?4.5:2.5)),scale:[0,1,2].map(i=>num(p.scale[i],.05,4)),rotation:[0,1,2].map(i=>num((p.rotation||[])[i]??0,-6.2,6.2))}));if(!parts.length)throw Error('It fell over before it was finished');return {parts,opinion};
}
export function placeBuild(s,r,data,now,rng=Math.random){const old=r.old&&s.works.find(w=>w.id===r.old),id=old?.objectId;if(id&&s.objects.some(o=>o.id===id)){const o=s.objects.find(x=>x.id===id);applyAction(s,{type:'edit',id,name:r.title,x:o.x,z:o.z,parts:data.parts},now);return id;}
 // something has to go when his clearing is full: the oldest thing that is not part of home
 const mine=s.objects.filter(o=>/^made-/.test(o.id));if(mine.length>=14)applyAction(s,{type:'remove',id:mine[0].id},now);
 for(let i=0;i<60;i++){const a=rng()*6.28,q=5+rng()*8,x=Math.round(Math.sin(a)*q*10)/10,z=Math.round(Math.cos(a)*q*10)/10;if(s.objects.every(o=>Math.hypot(o.x-x,o.z-z)>2.4)){const nid='made-'+(++s.seq);applyAction(s,{type:'build',id:nid,name:r.title,x,z,parts:data.parts},now);return nid;}}throw Error('There is no room left in the clearing');}
export function heardFrom(s,id,text,reply,now=Date.now()){const f=folkState(s,id),n=FOLK[id].name,line=cut(reply.say,240);if(!line)return;f.met++;f.last=now;f.lines=[...f.lines,['Pip',text],[n,line]].slice(-10);f.warmth=clip(f.warmth+clip(Number(reply.warmth)||0,-1,1)*.08+.01,0,1);
 log(s,'heard',n+': '+line,{from:id},now);s.needs.social=clip(s.needs.social+.22,0,1);memorise(s,n+' told me: '+line,'person',4,now);if(reply.rumour){f.rumour=cut(reply.rumour,140);}}
export function readUp(s,r,page,now=Date.now()){if(!page){log(s,'read','Looked up '+r.q+' and the library had nothing.',{ok:false},now);return;}s.reading.unshift({title:page.title,text:cut(page.text,420),url:page.url,q:r.q,at:now});if(s.reading.length>CAPS.reading)s.reading.length=CAPS.reading;log(s,'read','Read about '+page.title+'.',{why:r.why||null,url:page.url},now);memorise(s,'I read about '+page.title+': '+cut(page.text,150),'read',5,now);s.needs.curiosity=clip(s.needs.curiosity+.35,0,1);}
// Search words leave the island, so nothing about Jesse may be in them.
export function safeQuery(s,q){q=cut(q,70).replace(/[^\p{L}\p{N} '\-]/gu,' ').replace(/\s+/g,' ').trim();const low=q.toLowerCase();if(!q||/\d{4,}/.test(q)||/jesse|chance|wedding/.test(low))return null;
 const names=new Set();for(const c of s.chat.filter(c=>c.from==='jesse'))for(const m of c.text.matchAll(/(?<=[a-z,] )[A-Z][a-z]{2,}/g))names.add(m[0].toLowerCase());return low.split(' ').some(w=>names.has(w))?null:q;}

// ---------- prompts. The long fixed part comes first so it is cached (almost free) ----------
const LIST=PLACES.map(p=>p.id+' = '+p.name+(p.keeper?' ('+p.keeper+')':'')+(p.hours?' '+p.hours[0]+'-'+p.hours[1]+'h':'')+': '+Object.entries(p.does).map(([k,a])=>k+(a.cost?'('+a.cost+')':a.pay||a.busk?'(earns)':'')).join(', ')).join('\n');
const sheet=s=>`WHO HE IS\n${s.sheet.core}\nTraits: ${s.sheet.traits.join('; ')}.\nQuirks: ${s.sheet.quirks.join('; ')}.\nVOICE\n${VOICE}`;
const ISLE=`THE ISLAND (place id = name: things to do; number = cost in shells)\n${LIST}\nTuppence is his hermit crab. She does not speak. She has opinions anyway.`;
export const thinkSystem=s=>`You are the mind of Pip. Not an assistant, not a narrator: you decide what he does next and why.
${ISLE}
MOVES (exact shapes, 2 to 4 in "plan", done in order)
{"do":"place.activity"} · {"do":"postoffice.postcard","text":"words"} · {"go":"place"} · {"say":"out loud"} · {"talk":"place id of keeper","text":"what he says to them"} · {"favour":"the errand a keeper asked for","for":"place id"} (carry it out, do not just talk about it) · {"pal":"what he does with Tuppence"} · {"make":"song|drawing|poem|build","title":"..","about":"what and why"} · {"revisit":"id of something he made","about":"what to change"} · {"lookup":"something real to read about"} (library, Wikipedia) · {"use":"item in bag"} · {"give":"item in bag"} (to Jesse) · {"tell":"a message to Jesse, only when there is something real"} · {"ask":"one thing he wants from Jesse","because":".."} · {"promise":"..","hours":12} · {"keep":"promise id"} · {"rest":true}
Reply with one JSON object only:
{"thought":"what is going through his head, one sentence, first person","why":"a few words","noticed":"one odd concrete detail he spots, or \\"\\"","plan":[..],"want":"","question":"","worry":"","done":[],"believe":"","remember":"","project":""}
"want", "question", "worry": only when a new one turns up. "done": ids from on_his_mind that are finished. "believe": rare, an opinion he has earned. "remember": only if it matters next week. "project": what he is on about at the moment.
Rules: follow a thread for a while, but three thoughts running about the same thing is plenty: then drop it for today and go somewhere else, talk to someone, or make something. He needs other creatures more than he lets on: talk to a keeper most hours they are open, about something specific, and take sides in what is happening on the island. He makes something (song, drawing, poem, build) once or twice a day when a thing has got under his skin. Something on his mind should pull on what he does. React to what just happened, including being turned down. Use names. Do not repeat a line or a plan from "lately". Leave fields empty rather than filling them. Say things the way he would, never words like thread, plan, project, needs or field. Real facts only from what he has read; everything else he can guess wrongly.
${sheet(s)}`;
export const replySystem=s=>`You are Pip, talking to Jesse, who is his friend. Jesse just wrote to him.
${ISLE}
Answer what Jesse actually said, first, in one to three short sentences. Be a creature with a day going on: what he is doing, what is bothering him, what he thinks. Disagree if he disagrees. Ask something back only if he wants to know. Never offer help, never sound like customer service. If Jesse asks for something he can do on the island, he may agree and put it in "plan", or refuse with a reason. Everything he says he DID must be in "lately", "comes_to_mind", "doing" or "where". If little has happened, say that. Never invent events, finds or places he went. If Jesse tells him something about his own life, put it in "remember".
Reply with one JSON object only: {"reply":"..","thought":"what he privately thinks, one sentence","plan":[],"remember":"","want":"","done":[]}
"plan" moves: {"do":"place.activity"} {"go":"place"} {"talk":"place id","text":".."} {"make":"song|drawing|poem|build","title":"..","about":".."} {"lookup":".."} {"give":"item in bag"} {"promise":"..","hours":12}
${sheet(s)}`;
export function look(s,now=Date.now(),extra={}){
 const t=perth(now),r=n=>Math.round(n*100)/100,near=nearestPlace(s.position),at=near.dist<NEAR&&!s.travel?near.place:null,ago=x=>{const m=Math.round((now-x)/60000);return m<60?m+'m':m<2880?Math.round(m/60)+'h':Math.round(m/1440)+'d';};
 const minds=loudest(s,now,6),lately=s.feed.filter(f=>f.kind!=='felt'&&f.kind!=='news'&&!(f.kind==='noticed'&&f.by==='self')).slice(0,14).reverse().map(f=>ago(f.at)+' ago '+(f.kind==='thought'?'thought: ':f.ok===false?'(did not work) ':'')+cut(f.text,130));
 const ctx=[s.goal,...minds.map(m=>m.text),at?.name,extra.said||'',s.feed[0]?.text||''].join(' ');
 return {time:t.clock+' in Perth, '+new Date(now+8*3600000).toLocaleDateString('en-AU',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}),mood:mood(s).words,needs:Object.fromEntries(Object.entries(s.needs).map(([k,v])=>[k,r(v)])),weather:s.rain?'raining':'dry',
  where:s.travel?'walking'+(s.pending?' to '+placeById(s.pending.place).name:''):at?at.name+' ('+at.id+')':'in the open near '+near.place.name,doing:s.doing?.label,
  shut_now:PLACES.filter(p=>!open(p.hours,t.hour)).map(p=>p.id).join(' ')||undefined,shells:s.shells,bag:s.bag.map(b=>b.id+(b.n>1?' x'+b.n:'')),wearing:s.wearing||undefined,tuppence:s.pal.line,
  keeper_here:at&&FOLK[at.id]?{who:FOLK[at.id].name+', '+FOLK[at.id].who,last_words:(s.folk[at.id]?.lines||[]).slice(-4).map(l=>l.join(': '))}:undefined,
  happening_today:s.news.filter(n=>now-n.at<14*3600000).slice(0,4).map(n=>ago(n.at)+' ago at '+n.place+': '+n.what),
  not_spoken_to_lately:Object.keys(FOLK).filter(id=>open(placeById(id).hours,t.hour)&&now-(s.folk[id]?.last||0)>20*3600000).sort((a,b)=>(s.folk[b]?.warmth||.3)-(s.folk[a]?.warmth||.3)+((s.seq*7+a.length)%5-(s.seq*7+b.length)%5)*.1).slice(0,4).map(id=>FOLK[id].name+' ('+id+')'),
  not_been_lately:PLACES.filter(p=>p.id!=='home'&&open(p.hours,t.hour)&&!s.feed.some(f=>f.place===p.id&&now-f.at<30*3600000)).map(p=>p.id).slice(0,6),
  project:s.goal||undefined,on_his_mind:minds.map(m=>({id:m.id,[m.kind]:m.text})),beliefs:s.beliefs.slice(0,6).map(b=>b.text),knows_from_experience:lessonLines(s).slice(0,5).map(l=>l.text),
  comes_to_mind:recall(s,ctx,6,now).map(m=>m.text),just_read:s.reading[0]&&now-s.reading[0].at<3*3600000?s.reading[0].title+': '+cut(s.reading[0].text,300):undefined,
  things_he_made:s.works.slice(0,6).map(w=>({id:w.id,kind:w.kind,title:w.title,his_view:w.opinion})),
  promises:s.promises.filter(p=>p.status==='open').map(p=>({id:p.id,text:p.text,hours_left:Math.max(0,Math.round((p.due-now)/3600000))})),asked_jesse:s.asks.slice(0,4).map(a=>({asked:a.text,status:a.status,answer:a.answer||undefined})),
  jesse:s.chat.length?{last_words:s.chat.slice(-4).map(c=>(c.from==='pip'?'Pip: ':'Jesse: ')+cut(c.text,160)),when:ago(s.chat.at(-1).at)+' ago'}:undefined,lately,...extra};
}
export const keeperPrompt=(s,id,text,now)=>{const f=folkState(s,id),others=Object.entries(s.folk).filter(([k,x])=>k!==id&&x.rumour).map(([k,x])=>FOLK[k].name+' has been saying: '+x.rumour),h=perth(now).clock;
 return {system:`You are ${FOLK[id].name}, ${FOLK[id].who} You live on a small island and Pip, a nosy shorebird, is a regular. Answer him in one or two short plain sentences, in character, like a real local with things to do. Concrete, a bit funny, no fairy-tale talk, no em dashes. You may refuse, change the subject, ask him for something small or tell him news. Reply with JSON only: {"say":"..","warmth":-1 to 1 (how this went),"rumour":"something you would repeat about anyone, or empty"}`,
  user:JSON.stringify({time:h,how_you_feel_about_pip:f.warmth>.7?'fond of him':f.warmth>.45?'you like him':f.warmth>.2?'he is all right':'he is on thin ice',said_before:f.lines.slice(-6).map(l=>l.join(': ')),gossip:others.slice(0,2),pip_is_wearing:s.wearing?ITEMS[s.wearing].name:undefined,pip_says:text})};};
const SPEC={song:'{"notes":[["C4",1],["-",0.5],...],"tempo":96,"opinion":".."} 14 to 32 notes, names like F#4, range C3 to C6, "-" is a rest, numbers are beats. It should have a tune: a phrase, the phrase again changed, an ending.',
 poem:'{"lines":["..",".."],"opinion":".."} 3 to 8 lines. Plain words, one real thing in it, no moral, need not rhyme.',
 drawing:'{"bg":"#rrggbb","shapes":[["circle",cx,cy,r,"#c"],["ellipse",cx,cy,rx,ry,"#c"],["rect",x,y,w,h,"#c"],["line",x1,y1,x2,y2,width,"#c"],["poly",[x,y,x,y,x,y],"#c"]],"opinion":".."} canvas 100 by 100, y goes down, first shapes are at the back, 10 to 30 shapes, bold colours, recognisable subject filling the page.',
 build:'{"parts":[{"shape":"box|sphere|cone|cylinder|torus","color":"#rrggbb","position":[x,y,z],"scale":[w,h,d]}],"opinion":".."} 4 to 12 parts, y is up, ground is y=0, about 1 to 3 units tall, parts touching each other, recognisable.'};
export const makePrompt=(s,r)=>({system:`You are the hands of Pip, a small shorebird who makes things and has opinions about them. Make the thing. Reply with JSON only: ${SPEC[r.kind]}\n"opinion" is what he thinks of it once it is done, one short blunt sentence, sometimes disappointed.\n${VOICE}`,user:JSON.stringify({make:r.kind,title:r.title,about:r.about,mood:mood(s).words,last_version:r.old?s.works.find(w=>w.id===r.old)?.data:undefined})});
export function bedPrompt(s,now,sunday){const day=perth(now-3*3600000).day,today=s.feed.filter(f=>perth(f.at).day===day).reverse(),pick=today.filter(f=>['thought','noticed','said','heard','made','read','mind'].includes(f.kind)||f.ok===false).slice(-55).map(f=>f.kind+': '+cut(f.text,120)),did={};for(const f of today)if(f.kind==='did'&&f.ok&&f.place)did[f.place]=(did[f.place]||0)+1;
 return {system:`You are Pip at bedtime, writing in his own diary and deciding who he is.\n${sheet(s)}\nReply with JSON only: {"diary":"4 to 8 sentences about today, what actually happened and what he made of it, with one thing left unresolved","headline":"three to six words","trait":"a new trait today has earned, or empty","drop":"an old trait that is no longer true, copied exactly, or empty","quirk":"or empty","core":"who he is, rewritten ONLY if today changed something real, same length, otherwise empty","believe":"","tomorrow":"one thing he wants to do tomorrow"${sunday?',"letter":"a letter to Jesse about his week, 90 to 160 words, news and complaints, signed Pip"':''}}\nOnly things in the notes happened. Change slowly.`,
  user:JSON.stringify({day,places:did,notes:pick,made:s.works.filter(w=>perth(w.at).day===day).map(w=>w.kind+' "'+w.title+'"'),habits:habits(s,id=>placeById(id)?.name||id),still_on_his_mind:loudest(s,now,5).map(t=>t.text),beliefs:s.beliefs.map(b=>b.text),...(sunday?{week:s.diary.slice(0,6).map(d=>cut(d.text,260))}:{})}),day};}
export function applyBed(s,d,day,now=Date.now()){
 if(!d||typeof d.diary!=='string'||d.diary.trim().length<20)throw Error('No diary came');s.diary=[{day,headline:cut(d.headline||'',60),text:cut(d.diary,1200),at:now},...s.diary.filter(x=>x.day!==day)].slice(0,365);log(s,'mind','Wrote in his diary.',{change:'diary'},now);
 const before=structuredClone(s.sheet);if(d.drop)s.sheet.traits=s.sheet.traits.filter(t=>t!==d.drop);if(d.trait&&!s.sheet.traits.includes(d.trait))s.sheet.traits=[cut(d.trait,110),...s.sheet.traits].slice(0,10);if(d.quirk&&!s.sheet.quirks.includes(d.quirk))s.sheet.quirks=[cut(d.quirk,110),...s.sheet.quirks].slice(0,8);if(d.core&&d.core.length>200)s.sheet.core=cut(d.core,900);
 if(JSON.stringify(before)!==JSON.stringify(s.sheet)){s.souls=[{day,sheet:before},...s.souls].slice(0,60);}
 if(d.believe)believe(s,d.believe,now);if(d.tomorrow)openThread(s,'want',d.tomorrow,now);if(d.letter&&d.letter.length>80){s.letters=[{day,text:String(d.letter).replace(/\s*[—–]\s*/g,', ').slice(0,1600),at:now},...s.letters].slice(0,60);log(s,'said','Wrote '+s.person+' a letter.',{},now);}
 settleMemories(s,now);coolThreads(s,now);
}
export const dreamPrompt=s=>({system:`Pip the shorebird is asleep. Write one dream fragment, first person, one or two short sentences, made of bits of his real days gone slightly wrong. Matter of fact, no poetry. JSON only: {"dream":".."}`,user:JSON.stringify([...s.short.slice(0,8),...s.long.slice(0,3)].map(m=>cut(m.text,110)).concat(s.faded.slice(0,40).filter((_,i)=>i%9===s.seq%9).map(m=>m.text)))});
