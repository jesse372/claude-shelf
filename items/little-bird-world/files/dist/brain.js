export const PLACES={clearing:{x:0,z:1,label:'the clearing'},nest:{x:-3.5,z:-2.1,label:'his nest'},garden:{x:3.4,z:-1.7,label:'the berry garden'},pond:{x:3.4,z:2.7,label:'the pond'},workshop:{x:-3,z:2.6,label:'the workshop'},lookout:{x:0,z:-4,label:'the lookout'}};
export const ACTIONS={explore:{place:'lookout',label:'Exploring',duration:18},eat:{place:'garden',label:'Finding a snack',duration:14},sleep:{place:'nest',label:'Having a snooze',duration:30},create:{place:'workshop',label:'Making something',duration:20},paddle:{place:'pond',label:'Paddling',duration:15},greet:{place:'clearing',label:'Saying hello',duration:14}};
const clamp=v=>Math.max(0,Math.min(1,v));
const choice=(a,r)=>a[Math.floor(r()*a.length)];
export function createState(){return {version:1,name:'Pip',elapsed:0,position:{x:0,z:1},needs:{food:.76,energy:.88,curiosity:.35,social:.62},action:null,phase:'idle',remaining:0,thought:'A whole island. Better have a look.',memories:[],visits:{},items:{seeds:0,pebbles:0},greeting:false,rain:false,projects:0,decisions:0,paused:false,speed:1};}
export function clock(s){const total=480+s.elapsed/300*1440;return {day:Math.floor(total/1440)+1,hour:Math.floor(total%1440/60),minute:Math.floor(total%60)};}
export function remember(s,text,kind='moment'){const t=clock(s);s.memories.unshift({text,kind,day:t.day,hour:t.hour,minute:t.minute});s.memories=s.memories.slice(0,80);}
export function restore(raw){
 const s=JSON.parse(raw);if(!s||s.version!==1||!s.needs||!s.position||!s.items||!s.visits||!Array.isArray(s.memories))throw new Error('Unsupported save');
 const base=createState();for(const k of Object.keys(base.needs))if(!Number.isFinite(s.needs[k])||s.needs[k]<0||s.needs[k]>1)throw new Error('Invalid needs');
 if(!Number.isFinite(s.elapsed)||s.elapsed<0||!['x','z'].every(k=>Number.isFinite(s.position[k])&&Math.abs(s.position[k])<7))throw new Error('Invalid world');
 if(s.action&&!Object.hasOwn(ACTIONS,s.action)||!['idle','walking','acting'].includes(s.phase))throw new Error('Invalid action');
 if(!Number.isFinite(s.remaining)||s.remaining<0||s.remaining>60)throw new Error('Invalid timer');
 for(const k of ['seeds','pebbles'])if(!Number.isInteger(s.items[k])||s.items[k]<0||s.items[k]>5)throw new Error('Invalid items');
 if(!Number.isInteger(s.projects)||s.projects<0||!Number.isInteger(s.decisions)||s.decisions<0)throw new Error('Invalid counters');
 s.memories=s.memories.filter(m=>m&&typeof m.text==='string'&&m.text.length<500&&Number.isFinite(m.day)).slice(0,80);
 s.name=typeof s.name==='string'?s.name.trim().slice(0,20)||'Pip':'Pip';s.thought=typeof s.thought==='string'?s.thought.slice(0,300):base.thought;
 s.speed=[1,3,6].includes(s.speed)?s.speed:1;s.rain=!!s.rain;s.paused=!!s.paused;s.greeting=!!s.greeting;
 return {...base,...s};
}
export function interact(s,type){
 if(type==='seeds'){if(s.items.seeds>=5)return 'There are still plenty of seeds waiting.';s.items.seeds++;remember(s,'Someone left a little pile of seeds by the garden.','visitor');return 'Seeds left by the berry garden. He’ll find them.';}
 if(type==='pebble'){if(s.items.pebbles>=5)return 'His workshop already has plenty of pebbles.';s.items.pebbles++;remember(s,'A smooth pebble appeared beside the workshop.','visitor');return 'A pebble for his collection. Let’s see what he does.';}
 if(type==='hello'){s.greeting=true;remember(s,'Someone called hello from the clearing.','visitor');return 'He heard you. He might wander over when he’s ready.';}
 if(type==='rain'){s.rain=!s.rain;remember(s,s.rain?'Rain began to patter on the island.':'The clouds parted and the island warmed up.','weather');return s.rain?'A little rain rolls in.':'Here comes the sunshine.';}
}
function decide(s,r){
 const n=s.needs,t=clock(s);let scores={eat:(1-n.food)*1.4+(s.items.seeds?.35:0),sleep:(1-n.energy)*1.5+(t.hour>=21||t.hour<6?.55:0)+(s.rain?.18:0),explore:(1-n.curiosity)*.9,create:.28+(s.items.pebbles?.85:0),paddle:.35+(s.rain?-.15:0),greet:(1-n.social)*.9+(s.greeting?.8:0)};
 if(n.food<.18)scores.eat+=3;if(n.energy<.15)scores.sleep+=3;
 for(const a in scores){scores[a]+=r()*.2+Math.min(.1,(Number(s.visits[ACTIONS[a].place])||0)*.005);if(a===s.action)scores[a]-=.3;}
 const a=Object.keys(scores).sort((a,b)=>scores[b]-scores[a])[0];s.action=a;s.phase='walking';s.remaining=ACTIONS[a].duration;s.decisions++;
 const lines={explore:['I wonder what’s over that hill.','Same island. Something new to notice.','The view might have changed. Worth checking.'],eat:s.items.seeds?['Someone left seeds. Excellent development.']:['Time for a berry inspection.','I can’t explore on an empty stomach.'],sleep:s.rain?['The nest sounds like a very good idea.']:['A small nap. Important bird business.','I’ll close my eyes for a bit.'],create:s.items.pebbles?['That pebble has potential.','One pebble. Several possibilities.']:['My collection needs rearranging.','I have an idea. Probably.'],paddle:['Just checking if the pond is still wet.','A quick paddle will clear my head.'],greet:s.greeting?['Someone’s here. I should go and see.']:['Maybe someone will stop by.','I’ll keep the clearing company.']};s.thought=choice(lines[a],r);
}
function finish(s,r){
 const n=s.needs,a=s.action,p=ACTIONS[a].place;s.visits[p]=(Number(s.visits[p])||0)+1;let line;
 if(a==='eat'){n.food=clamp(n.food+.5);if(s.items.seeds){s.items.seeds--;line='Found the seeds someone left. A very good snack.';}else line=choice(['Found a ripe berry hidden under a leaf.','Ate berries in the garden and saved the biggest for last.'],r);}
 if(a==='sleep'){n.energy=clamp(n.energy+.62);line=s.rain?'Napped to the sound of rain on the nest.':'Woke up from a good nap, ready for another small adventure.';}
 if(a==='explore'){n.curiosity=clamp(n.curiosity+.6);line=choice(['Found a tiny shell on the lookout path.','Watched a cloud that looked suspiciously like a bird.','Discovered a good spot to watch the sea.','Counted the trees. Lost count. Started again.'],r);}
 if(a==='create'){n.curiosity=clamp(n.curiosity+.3);if(s.items.pebbles){s.items.pebbles--;s.projects++;line=`Made pebble arrangement number ${s.projects}. Definitely art.`;}else line='Rearranged the workshop treasures until they felt right.';}
 if(a==='paddle'){n.curiosity=clamp(n.curiosity+.25);n.energy=clamp(n.energy+.12);line=choice(['Watched the ripples travel all the way across the pond.','Had a paddle. Got both feet thoroughly wet.'],r);}
 if(a==='greet'){n.social=clamp(n.social+(s.greeting?.65:.15));line=s.greeting?'Came to the clearing to greet the friendly visitor.':'Sang a little song in the clearing. The island listened.';s.greeting=false;}
 remember(s,line);s.phase='idle';
}
export function step(s,seconds,r=Math.random){
 let dt=Math.min(1,Math.max(0,seconds));if(!Number.isFinite(dt)||s.paused||dt===0)return s;s.elapsed+=dt;
 s.needs.food=clamp(s.needs.food-dt*.0017);s.needs.energy=clamp(s.needs.energy-dt*(s.action==='sleep'&&s.phase==='acting'?0:.0013));s.needs.curiosity=clamp(s.needs.curiosity-dt*.0022);s.needs.social=clamp(s.needs.social-dt*.0014);
 if(s.phase==='idle')decide(s,r);
 if(s.phase==='walking'){
  const target=PLACES[ACTIONS[s.action].place],dx=target.x-s.position.x,dz=target.z-s.position.z,d=Math.hypot(dx,dz),distance=dt*.9;
  if(d<=distance){s.position={x:target.x,z:target.z};s.phase='acting';}else{s.position.x+=dx/d*distance;s.position.z+=dz/d*distance;}
 }else if(s.phase==='acting'){s.remaining=Math.max(0,s.remaining-dt);if(s.remaining===0)finish(s,r);}
 return s;
}
