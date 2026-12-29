// Other birds who live on Pip's island (2026-12-29). Pip asked Jesse for "a bird friend" and the present maker could only
// make objects, so he got a clockwork one. A mate is a real creature: her own character (written once, by a model, from what
// Pip asked for), her own day flying between the places she likes, and Pip can talk to her wherever she is or ask her along.
// She is nobody's present and nobody scripts what the two of them make of each other.
// Plain functions over s.mates; the worker makes the model calls with the prompts at the bottom.
import {PLACES,FOLK,placeById,doorOf,regionOf,bind} from './town.js';
import {cut,log,memorise,VOICE} from './mind.js';
const clip=(v,a,b)=>Math.max(a,Math.min(b,v)),hex=(c,d)=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)?c:d;
const H8=8*3600000,hourOf=now=>{const d=new Date(now+H8);return d.getUTCHours()+d.getUTCMinutes()/60;},dayOf=now=>new Date(now+H8).toISOString().slice(0,10);
const open=(hours,h)=>!hours||(h>=hours[0]&&h<hours[1]);
export const MAX_MATES=3;
export const mateBy=(s,v)=>{const t=String(v||'').toLowerCase().trim();return (s.mates||[]).find(m=>m.id===t||m.name.toLowerCase()===t)||(s.mates||[]).find(m=>t.length>2&&(t.includes(m.name.toLowerCase())||m.name.toLowerCase().includes(t)));};
export const mateAsleep=(m,now)=>{const h=hourOf(now);return h>=21.5||h<6.5;};
const they=m=>m.they==='he'?['he','his','him']:m.they==='they'?['they','their','them']:['she','her','her'];

// ---------- her own day (no model) ----------
function fly(m,to,now){const d=Math.hypot(to.x-m.x,to.z-m.z);m.from={x:m.x,z:m.z};m.x=Math.round(to.x*10)/10;m.z=Math.round(to.z*10)/10;m.flyAt=now;m.flyFor=Math.round(Math.max(1200,d/7*1000));}
const spot=(p,rng)=>{const d=doorOf(p),a=rng()*6.283;return {x:d.x+Math.sin(a)*1.6,z:d.z+Math.cos(a)*1.6};};
export function mateStep(s,now=Date.now(),rng=Math.random){
 for(const m of s.mates||[]){
  if(mateAsleep(m,now)){if(m.state!=='asleep'){const p=placeById(m.roost)||placeById('home');fly(m,spot(p,rng),now);m.state='asleep';m.place=p.id;m.label='asleep '+(p.id==='home'?'in the tree by his nest':'at '+p.name);m.until=0;}continue;}
  if(m.hold>now||m.until>now)continue;
  const pipHere=regionOf(s.position)==='island'&&!s.travel?.boat,h=hourOf(now),was=m.state;
  if(m.state==='with'){m.x=Math.round(s.position.x*10)/10;m.z=Math.round(s.position.z*10)/10;}
  if(was==='asleep')log(s,'friend',m.name+' is up.',{mate:m.id},now);
  if(pipHere&&was!=='with'&&rng()<.2&&(s.folk[m.id]?.warmth??.3)>.12){m.state='with';m.place=null;m.label='tagging along with Pip';m.until=now+(6+rng()*9)*60000;fly(m,{x:s.position.x+1,z:s.position.z+.6},now);
   // now and then she has something to say when she turns up: the worker asks the model for it (s.mateWant)
   if(m.spokeDay!==dayOf(now)){m.spokeDay=dayOf(now);m.spoke=0;}if(m.spoke<5&&now-(m.spokeAt||0)>75*60000&&rng()<.6&&!s.mateWant)s.mateWant={id:m.id,at:now};continue;}
  const list=(m.haunts||[]).map(x=>[x,placeById(x.place)]).filter(([x,p])=>p&&p.region==='island'&&open(p.hours,h)&&x.place!==m.place),pick=list[Math.floor(rng()*list.length)];
  if(!pick){m.state='at';m.place='home';m.label='sitting in the tree by his nest';fly(m,spot(placeById('home'),rng),now);m.until=now+10*60000;continue;}
  // what she said she would do next (from a talk) comes first, at the place it names if it names one
  if(m.next){const low=m.next.toLowerCase(),q=PLACES.find(p=>p.region==='island'&&open(p.hours,h)&&p.name.toLowerCase().split(/[^a-z]+/).some(w=>w.length>3&&!['the','old','long'].includes(w)&&low.includes(w)))||pick[1];m.state='at';m.place=q.id;m.label=m.next;fly(m,spot(q,rng),now);m.until=now+(10+rng()*14)*60000;log(s,'friend',m.name+' went off, '+m.next+'.',{mate:m.id,place:q.id},now);m.next=null;continue;}
  const [x,p]=pick;m.state='at';m.place=p.id;m.label=x.doing+' at '+p.name;fly(m,spot(p,rng),now);m.until=now+(8+rng()*16)*60000;
  if(rng()<.3&&!s.feed.some(f=>f.mate===m.id&&f.line===x.line&&now-f.at<6*3600000))log(s,'friend',m.name+' '+x.line.replace(/^[A-Z]/,c=>c.toLowerCase()),{mate:m.id,place:p.id,line:x.line},now);
  if(pipHere&&Math.hypot(m.x-s.position.x,m.z-s.position.z)<9)s.needs.social=clip(s.needs.social+.04,0,1);
 }
 if(s.mateWant&&(now-s.mateWant.at>10*60000||!mateBy(s,s.mateWant.id)))s.mateWant=null;
}
// Pip asks her along. She comes unless they have fallen out or she is asleep.
export function invite(s,m,now=Date.now()){if(mateAsleep(m,now))return m.name+' is asleep.';if((s.folk[m.id]?.warmth??.3)<.15)return m.name+' said '+they(m)[0]+' had things to do.';m.state='with';m.place=null;m.label='tagging along with Pip';m.until=now+25*60000;m.hold=0;fly(m,{x:s.position.x+1,z:s.position.z+.6},now);return null;}
// what Pip sees of them, for his own thoughts
export const mateLook=(s,now=Date.now())=>(s.mates||[]).map(m=>{const f=s.folk[m.id]||{},w=f.warmth??.3;return {name:m.name,is:'a '+m.kind+', a bird like him who lives on the island now. '+cut(m.who,200),right_now:m.label,how_it_is_between_them:w>.75?'close':w>.5?'friends':w>.25?'still new':'strained',last_words:(f.lines||[]).slice(-4).map(l=>l.join(': '))};});
export const mateIntro=s=>(s.mates||[]).length?'OTHER BIRDS ON THE ISLAND (creatures like him, not keepers and not his): '+s.mates.map(m=>m.name+', a '+m.kind+'. '+m.who).join(' ')+' {"talk":"'+s.mates[0].name+'","text":".."} reaches '+they(s.mates[0])[2]+' wherever '+they(s.mates[0])[0]+' is · {"invite":"'+s.mates[0].name+'"} asks '+they(s.mates[0])[2]+' along for a while.\n':'';

// ---------- arriving and leaving ----------
export function cleanMate(s,d){
 if(!d||typeof d!=='object')throw Error('Nobody came');const name=cut(d.name||'',18).replace(/[^\p{L}' -]/gu,'').trim();if(name.length<2||/^pip$/i.test(name)||name.toLowerCase()===s.pal?.name.toLowerCase()||Object.values(FOLK).some(f=>f.name.toLowerCase()===name.toLowerCase()))throw Error('The name was taken');
 const kind=cut(d.kind||'',40).toLowerCase().replace(/^an? /,'');if(kind.length<3)throw Error('Nobody could say what sort of bird');const who=cut(d.who||'',420);if(who.length<40)throw Error('There was nothing to her');
 const haunts=(Array.isArray(d.haunts)?d.haunts:[]).filter(x=>x&&placeById(x.place)?.region==='island'&&x.place!=='home'&&typeof x.doing==='string'&&typeof x.line==='string'&&x.line.length>12).slice(0,7).map(x=>({place:x.place,doing:cut(x.doing,60).replace(/^[A-Z]/,c=>c.toLowerCase()).replace(/[.!]+$/,''),line:cut(x.line,170)}));if(haunts.length<3)throw Error('She had nowhere to go');
 const c=d.colours||d.colors||{},roost=placeById(d.roost)?.region==='island'?d.roost:'home';
 return {name,kind,who,they:['she','he','they'].includes(d.they)?d.they:'she',craft:cut(d.craft||'',140),haunts,roost,size:clip(Number(d.size)||1,.7,1.35),col:{body:hex(c.body,'#e9e4d8'),head:hex(c.head,'#3b3b44'),wing:hex(c.wing,'#6f7f95'),beak:hex(c.beak,'#e0703a'),legs:hex(c.legs,'#d98a5a'),crest:c.crest?hex(c.crest,'#3b3b44'):null},long_beak:d.long_beak===true,first_words:cut(d.first_words||'',220)};}
export function arrive(s,c,why,now=Date.now()){
 if((s.mates||[]).length>=MAX_MATES)throw Error('The island has all the birds it can take');const j=placeById('jetty'),at=doorOf(j);
 const m={id:'mate-'+(++s.seq),...c,x:Math.round((at.x+1.5)*10)/10,z:Math.round((at.z-1)*10)/10,from:{x:at.x+6,z:at.z+40},flyAt:now,flyFor:9000,state:'at',place:'jetty',label:'just landed on the jetty, looking the place over',until:now+12*60000,hold:0,came:now,why:cut(why||'',200),notes:[],spoke:0,spokeAt:now};delete m.first_words;
 s.mates=[...(s.mates||[]),m];bind(s);s.folk[m.id]={warmth:.35,met:0,last:0,lines:c.first_words?[[m.name,c.first_words]]:[],rumour:''};
 log(s,'grew','A bird has come to live on the island: '+m.name+', a '+m.kind+'.',{mate:m.id,place:'jetty'},now);if(c.first_words)log(s,'heard',m.name+': '+c.first_words,{from:m.id},now);
 memorise(s,m.name+', a '+m.kind+', came to live on my island because I asked '+s.person+' for a bird friend. '+cut(m.who,120),'person',10,now);s.needs.social=clip(s.needs.social+.2,0,1);s.revision++;return m;}
export function leave(s,id,now=Date.now()){const m=mateBy(s,id);if(!m)throw Error('No such bird');s.mates=s.mates.filter(x=>x!==m);delete s.folk[m.id];if(s.mateWant?.id===m.id)s.mateWant=null;bind(s);log(s,'grew',m.name+' has left the island.',{},now);memorise(s,m.name+' the '+m.kind+' left my island.','person',8,now);s.revision++;return m;}
// what a talk leaves behind on her side
export function mateHeard(s,m,d,now=Date.now()){if(d&&typeof d.remember==='string'&&d.remember.trim().length>8)m.notes=[cut(d.remember,160),...(m.notes||[])].slice(0,12);if(d&&typeof d.next==='string'&&d.next.trim().length>5&&d.next.length<90)m.next=cut(d.next,70).replace(/^[A-Z]/,c=>c.toLowerCase()).replace(/[.!]+$/,'');if(m.hold>now)m.hold=now+20000;}

// ---------- prompts ----------
const places=()=>PLACES.filter(p=>p.region==='island'&&p.id!=='home').map(p=>p.id+' = '+p.name+(p.own?' (Pip built it)':'')).join('; ');
export const friendPrompt=(s,text)=>({system:`Pip is a small shorebird with an island of his own. He asked his friend Jesse for a bird friend and Jesse said yes. Invent the bird who comes to live on the island. A real creature with a life of her or his own, not a pet, not a present, not a copy of Pip and not there to agree with him. What Pip asked for must be true of the bird.
Reply with JSON only: {"name":"one short name","kind":"a real species of bird, not the same as Pip","they":"she|he|they","who":"three or four sentences: what this bird is like, the one thing they do properly and how, a flaw, and what they think of being asked for","craft":"the thing they do properly, a few words","colours":{"body":"#rrggbb","head":"#rrggbb","wing":"#rrggbb","beak":"#rrggbb","legs":"#rrggbb","crest":"#rrggbb or leave out if the species has none"},"long_beak":false,"size":1.0,"haunts":[{"place":"place id","doing":"what they are doing there, starting with an -ing word","line":"past tense sentence of them doing it, starting with a verb, one odd concrete detail"}],"roost":"place id where they sleep","first_words":"the first thing they say to Pip on landing, one or two short sentences"}
haunts: 5 to 7 different places from this list, chosen because of who the bird is, at least two of them places Pip built: ${places()}
size: 1.0 is Pip's size, 0.7 to 1.35. Colours true to the species.
${VOICE}`,user:JSON.stringify({pip_asked_for:text,pip_is:cut(s.sheet.core,400),pip_is_on_about:s.ambition?.text||s.goal||undefined,pip_said_about_it:s.chat.filter(c=>c.from==='pip').slice(-6).map(c=>cut(c.text,160)),already_here:['Tuppence the hermit crab (does not speak)',...(s.mates||[]).map(m=>m.name+' the '+m.kind)],keepers_names_taken:Object.values(FOLK).map(f=>f.name).slice(0,40)})});
const mateSystem=(m,extra)=>`You are ${m.name}, a ${m.kind} who lives on a small island that belongs to Pip, a nosy shorebird. ${m.who} You came because Pip asked his friend Jesse for a bird friend, and you stayed because you chose to. You are his equal: your own day, your own opinions, your own work (${m.craft||'done properly'}). You can disagree, tease, go quiet, ask him things, tell him about your day, or suggest doing something together. ${extra} One or two short plain sentences, like a real creature with things to do. Concrete, dry, no fairy-tale talk, no em dashes, never explain a joke.`;
const mateUser=(s,m,now)=>{const f=s.folk[m.id]||{},w=f.warmth??.3;return {time:new Date(now+H8).toISOString().slice(11,16),you_are:m.label,how_you_feel_about_pip:w>.75?'he is your friend':w>.5?'you like him':w>.25?'still making up your mind':'he has annoyed you',days_on_the_island:Math.floor((now-m.came)/86400000),said_before:(f.lines||[]).slice(-8).map(l=>l.join(': ')),you_remember:(m.notes||[]).slice(0,6),pip_is:s.doing?.label||'between things',pip_is_on_about:cut(s.ambition?.text||s.goal||'',160)||undefined,island_news:s.news.slice(0,2).map(n=>n.what)};};
export const matePrompt=(s,m,text,now=Date.now())=>({system:mateSystem(m,'Pip has come over and said something to you.')+`\nReply with JSON only: {"say":"..","warmth":-1 to 1 (how this went for you),"remember":"something about Pip or today worth keeping, or empty","next":"what you go and do after this, starting with an -ing word, or empty"}`,user:JSON.stringify({...mateUser(s,m,now),pip_says:text})});
export const mateSaysPrompt=(s,m,now=Date.now())=>({system:mateSystem(m,'You have just flown over to where Pip is and you speak first.')+`\nSay one thing: something from your own day, something you noticed about his island or his work, a question, or what you are about to do. Not a greeting.\nReply with JSON only: {"say":"..","remember":"","next":"what you go and do after this, starting with an -ing word, or empty"}`,user:JSON.stringify(mateUser(s,m,now))});
