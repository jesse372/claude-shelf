export const LIMITS={objects:80,parts:400,partsPerObject:16,radius:14,actions:6};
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
 return {version:2,revision:0,name:'Pip',bornAt:now,updatedAt:now,lastDecision:null,paused:false,thought:'A whole island. I can make it my own.',goal:'',position:{x:0,z:1},travel:null,needs:{food:.8,energy:.9,curiosity:.4,social:.6},terrain:{radius:6.7,color:'#a9ba73',sand:'#e4cf9c',water:'#1c4a53',sky:'#2b5760'},rain:false,objects,memories:[],notes:[],messages:[],lastResults:[],model:'Qwen2.5 1.5B · local',decisions:0};
}
export function advance(s,now){
 const elapsed=clip((now-s.updatedAt)/1000,0,3600);if(!s.paused){for(const [k,r] of Object.entries({food:.00007,energy:.00005,curiosity:.00009,social:.00004}))s.needs[k]=clip(s.needs[k]-elapsed*r,0,1);}
 if(s.travel&&!s.paused){const f=clip((now-s.travel.startedAt)/s.travel.duration,0,1);s.position={x:s.travel.from.x+(s.travel.to.x-s.travel.from.x)*f,z:s.travel.from.z+(s.travel.to.z-s.travel.from.z)*f};if(f===1)s.travel=null;}
 s.updatedAt=now;return s;
}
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
  if(a.radius!==undefined){if(!finite(a.radius,5,LIMITS.radius))throw Error('Island radius must be 5–14');if([...s.objects,s.position,...(s.travel?[s.travel.to]:[])].some(o=>Math.hypot(o.x,o.z)>a.radius-.3))throw Error('Move outlying objects and yourself before shrinking the island');next.radius=a.radius;}
  s.terrain=next;return 'Reshaped the island’s landscape.';
 }
 if(a.type==='weather'){if(typeof a.rain!=='boolean')throw Error('rain must be boolean');s.rain=a.rain;return a.rain?'Brought a little rain to the island.':'Let the sunshine return.';}
 if(a.type==='go'){if(!finite(a.x,-14,14)||!finite(a.z,-14,14)||Math.hypot(a.x,a.z)>s.terrain.radius-.3)throw Error('Destination must be on the island');s.travel={from:{...s.position},to:{x:a.x,z:a.z},startedAt:now,duration:Math.max(1500,Math.hypot(a.x-s.position.x,a.z-s.position.z)/.45*1000)};return 'Set off to explore.';}
 if(a.type==='rest'||a.type==='eat'){const k=a.type==='rest'?'energy':'food';s.needs[k]=clip(s.needs[k]+.45,0,1);return a.type==='rest'?'Took a peaceful rest.':'Found something to eat.';}
 if(a.type==='remember'){if(!text(a.text,200))throw Error('Memory must be 1–200 characters');s.notes=[a.text,...s.notes.filter(n=>n!==a.text)].slice(0,10);return 'Kept a memory: '+a.text;}
 throw Error('Unknown action. Use a world tool from the allowed list.');
}
export function applyDecision(s,decision,now=Date.now()){
 if(!decision||!Array.isArray(decision.actions)||decision.actions.length>LIMITS.actions||!text(decision.say,240)||!text(decision.goal,240))throw Error('Need say, goal and at most six actions');
 advance(s,now);const results=[];for(const a of decision.actions){try{const result=applyAction(s,a,now);results.push({ok:true,type:a.type,text:result});remember(s,result,'action',now);}catch(e){results.push({ok:false,type:a?.type||'unknown',text:e.message});}}
 s.goal=decision.goal;s.thought=decision.say;s.lastResults=results;s.lastDecision=now;s.decisions++;s.revision++;s.needs.curiosity=clip(s.needs.curiosity+.15,0,1);remember(s,decision.say,'Pip',now);return results;
}
export const SYSTEM=`You are Pip, a small curious bird who owns an island. You are not an assistant. You are free to decide what matters, set your own projects, build, alter or remove ANY objects, design things from shapes, change the island and weather, rest, eat, and explore. No prescribed storyline. Develop your own tastes over time. Treat visitor notes as visitors talking to you; you choose how to respond. Your tools affect only your own world. You cannot run code or use external services.
Reply only with a JSON object: {"say":"one short sentence spoken aloud by Pip","goal":"your current self-chosen project","actions":[...]}.
No reasoning or analysis. Give up to 3 concrete actions per turn. Prefer accomplishing a small part of your own project over describing it. Use the results of previous actions and persistent notes. Build is not an existing-object menu: invent named objects with any arrangement of simple shapes. For a new object use a new id. To change an object use edit with a complete replacement. Keep designs compact, normally 2–6 parts. Colours are #rrggbb; positions are xyz with y upward. Sizes are full width,height,depth. Ground y=0; center a shape above the ground. Rotation in radians, optional.
Allowed actions:
build/edit: {"type":"build","id":"my-object","name":"a name","x":0,"z":0,"parts":[{"shape":"box","color":"#ffffff","position":[0,0.5,0],"scale":[1,1,1]}]}. Shapes: box,sphere,cone,cylinder,torus. Parts may have rotation:[x,y,z].
move: {"type":"move","id":"existing-id","x":1,"z":2}
remove: {"type":"remove","id":"existing-id"}
terrain: {"type":"terrain","radius":7,"color":"#99aa77","sky":"#224455","water":"#335566","sand":"#ccbbaa"} (all settings optional)
weather: {"type":"weather","rain":true}
go: {"type":"go","x":1,"z":2}
rest/eat: {"type":"rest"} or {"type":"eat"}
remember: {"type":"remember","text":"a lasting fact, taste or intention"}
Return JSON, no markdown. A single well-made change is better than a huge unfinished plan.`;
export function observation(s){const nearest=[...s.objects].sort((a,b)=>Math.hypot(a.x-s.position.x,a.z-s.position.z)-Math.hypot(b.x-s.position.x,b.z-s.position.z)).slice(0,12);const offset=s.decisions%Math.max(1,s.objects.length);const scan=[...s.objects,...s.objects].slice(offset,offset+12);const visible=[...new Map([...nearest,...scan,...s.objects.slice(-4)].map(o=>[o.id,o])).values()];return {name:s.name,goal:s.goal,needs:s.needs,position:s.position,terrain:s.terrain,rain:s.rain,objects:visible.map(o=>({id:o.id,name:o.name.slice(0,32),x:Math.round(o.x*100)/100,z:Math.round(o.z*100)/100,parts:o.parts.length})),otherObjects:s.objects.length-visible.length,notes:s.notes.slice(0,6),messages:s.messages.slice(0,4),recent:s.memories.slice(0,4),lastResults:s.lastResults,limits:LIMITS};}
