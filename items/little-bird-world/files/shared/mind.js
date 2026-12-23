// Pip's inner life (2026-12-21): the parts that need no model. Plain functions over his saved state:
// a feed of what he did/noticed/felt, three layers of memory that fade, things on his mind, and what he has
// learned from what actually happened to him. world.js calls these when something happens; life.js decides what is next.
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const DAY=86400000;
export const CAPS={long:48,short:48,faded:200,threads:24,feed:400,beliefs:12,works:60,reading:40};
export const cut=(t,n)=>{t=String(t??'').replace(/\s*[—–]\s*/g,', ').replace(/\s+/g,' ').trim();if(t.length<=n)return t;const c=t.slice(0,n),k=Math.max(c.lastIndexOf('. '),c.lastIndexOf('! '),c.lastIndexOf('? '));return k>n*.5?c.slice(0,k+1):c.slice(0,c.lastIndexOf(' ')>0?c.lastIndexOf(' '):n)+'…';};
export const CORE=`Pip is a small shorebird who runs his own island and has opinions about how it should be done. He is nosy before he is brave. He starts things because of one odd detail, gets far too deep into them, and then wanders off for a bun. He keeps score of small injustices and forgets the big ones. He is proud of his nest, vain about his knots and convinced he is good at fishing. He likes creatures who do a thing properly and cannot stand being told to calm down. Jesse is his friend, not his boss. He misses him more than he lets on and is bad at saying so.`;
export const VOICE=`Short plain sentences, like a mate texting. Dry, specific, sometimes completely wrong and sure of it. Funny because he means it. Now and then something true slips out and he moves on. Perth, not fairy tale. Never poetic about nature, never cute on purpose, no motivational talk, no therapy talk, never explains a joke, never an em dash.`;
export function mindExtras(now=Date.now()){return {feed:[],threads:[],long:[],short:[],faded:[],lessons:{},habit:{},beliefs:[],works:[],reading:[],folk:{},plan:[],doing:null,recentActs:[],
  sheet:{core:CORE,traits:['nosy, opens things that are shut','keeps score of small injustices'],quirks:['names his mistakes and keeps them']},souls:[],letters:[],
  pal:{name:'Tuppence',state:'following',line:'is trundling along behind him',at:now},saying:null,today:null,news:[],lastBed:null,lastDream:0,lastMade:0,madeDay:null,madeCount:0,feelKey:''};}
const uid=(s,p)=>p+(++s.seq);
// ---------- feed ----------
// kind: grew | money | machine | did | noticed | felt | mind | said | heard | made | read | dream. ok:false = the island turned him down.
export function log(s,kind,text,extra={},now=Date.now()){s.feed.unshift({at:now,kind,text:cut(text,420),...extra});
 // everyday moves are trimmed first, so a busy day never pushes out what he thought, said or saw
 if(s.feed.length>CAPS.feed){let k=-1;for(let i=s.feed.length-1;i>120;i--)if(s.feed[i].by==='self'){k=i;break;}s.feed.splice(k<0?s.feed.length-1:k,1);}s.revision++;}
// ---------- memory: long, short, faded ----------
const words=t=>new Set(String(t).toLowerCase().match(/[a-z']{4,}/g)||[]);
const STOP=new Set('that this with from have been were they them then than what when where which would could should about into just like some more very your jesse there their still will over only because'.split(' '));
export const worth=(m,now,half)=>m.strength*Math.pow(.5,(now-m.at)/DAY/half)+Math.min(6,(m.recalled||0)*.3);
function weakest(list,now,half){let k=0,v=1e9;list.forEach((m,i)=>{const w=worth(m,now,half);if(w<v){v=w;k=i;}});return k;}
function fade(s,m){s.faded.unshift({text:cut(m.text,110),at:m.at,kind:m.kind});if(s.faded.length>CAPS.faded)s.faded.length=CAPS.faded;}
export function memorise(s,text,kind='moment',strength=4,now=Date.now()){
 text=cut(text,240);if(!text)return;strength=clip(Number(strength)||4,1,10);
 const same=[...s.long,...s.short].find(m=>m.text.toLowerCase()===text.toLowerCase());if(same){same.strength=clip(same.strength+1,1,14);same.at=now;return;}
 const m={text,kind,strength,recalled:0,at:now};
 if(s.short.length>=CAPS.short){const k=weakest(s.short,now,5);if(worth(s.short[k],now,5)>strength){fade(s,m);return;}fade(s,s.short.splice(k,1)[0]);}
 s.short.unshift(m);
}
// What comes to mind here and now. Being remembered makes a memory stronger; enough of that and it becomes a long one.
export function recall(s,context,n=6,now=Date.now()){
 const w=[...words(context)].filter(x=>!STOP.has(x)),all=[...s.long.map(m=>[m,60]),...s.short.map(m=>[m,5])];
 const top=all.map(([m,half])=>{const mw=words(m.text);return {m,v:worth(m,now,half)*.25+w.filter(x=>mw.has(x)).length*1.6};}).sort((a,b)=>b.v-a.v).slice(0,n).map(x=>x.m);
 for(const m of top)m.recalled=(m.recalled||0)+1;return top;
}
export function settleMemories(s,now=Date.now()){
 for(const m of [...s.short])if(m.strength>=8||m.strength>=5&&(m.recalled||0)>=8){s.short.splice(s.short.indexOf(m),1);if(s.long.length>=CAPS.long){const k=weakest(s.long,now,60);if(worth(s.long[k],now,60)>m.strength){fade(s,m);continue;}fade(s,s.long.splice(k,1)[0]);}s.long.unshift(m);}
}
// ---------- things on his mind ----------
export const heat=(t,now)=>t.heat*Math.pow(.5,(now-t.touched)/DAY/1.5);
// "Wants a bun", "Wants to brace the bin", "Has an idea: I could..": whichever way he put it, it reads as English
export const wantLine=t=>{const x=t.replace(/^to (?=(an?|the|some|one|someone|somebody|something|somewhere|word|his|her|my|more|another|every|two|three)\b)/i,'').replace(/^to /i,'').replace(/^[A-Z](?=[a-z]* )/,c=>c.toLowerCase());return /^(I|I'd|I'll|he|maybe|if|what if)\b/i.test(t)?'Has an idea: '+t:/^(an?|the|some|one|someone|somebody|something|somewhere|word|his|her|my|more|another|every|two|three)\b/i.test(x)?'Wants '+x:'Wants to '+x;};
export function openThread(s,kind,text,now=Date.now()){
 text=cut(text,150);if(!text||!['want','question','worry'].includes(kind))return null;
 const w=[...words(text)].filter(x=>!STOP.has(x)),live=s.threads.filter(t=>t.status==='open');
 const near=live.find(t=>{const tw=[...words(t.text)].filter(x=>!STOP.has(x)),same=w.filter(x=>tw.includes(x)).length;return w.length&&(same/w.length>.6||same>=3&&same/Math.min(w.length,tw.length)>=.5);});
 if(near){near.heat=clip(near.heat+.25,0,1.6);near.touched=now;return near;}
 const t={id:uid(s,'t'),kind,text,heat:1,at:now,touched:now,status:'open'};s.threads.unshift(t);log(s,'mind',(kind==='want'?wantLine(text):(kind==='question'?'Wondering: ':'Worried: ')+text),{change:'opened'},now);
 const open=s.threads.filter(x=>x.status==='open');if(open.length>12)closeThread(s,open.sort((a,b)=>heat(a,now)-heat(b,now))[0].id,'dropped',now,true);
 if(s.threads.length>80)s.threads.length=80;return t;
}
export function closeThread(s,id,status='done',now=Date.now(),quiet=false){const t=s.threads.find(x=>x.id===id&&x.status==='open');if(!t)return false;t.status=status;t.endedAt=now;if(!quiet)log(s,'mind',(status==='done'?'Done with: ':'Never got round to: ')+t.text,{change:'closed'},now);if(status==='done'){s.needs.joy=clip(s.needs.joy+.12,0,1);s.needs.calm=clip(s.needs.calm+.08,0,1);}return true;}
export const loudest=(s,now,n=5)=>s.threads.filter(t=>t.status==='open').sort((a,b)=>heat(b,now)-heat(a,now)).slice(0,n);
export function coolThreads(s,now=Date.now()){for(const t of s.threads)if(t.status==='open'&&heat(t,now)<.12)closeThread(s,t.id,'dropped',now);}
// ---------- what experience has taught him (measured, never written by a model) ----------
const FEEL={joy:'lifts me',calm:'settles me',curiosity:'gets me thinking',social:'makes the place feel less empty',energy:'sorts my legs out',food:'fills a gap'};
export function learn(s,key,label,before,failed,now=Date.now()){
 const l=s.lessons[key]=s.lessons[key]||{n:0,empty:0,sum:{},label};l.n++;l.label=label;l.last=now;if(failed)l.empty++;
 for(const k of Object.keys(FEEL))l.sum[k]=(l.sum[k]||0)+(s.needs[k]-(before[k]??s.needs[k]));
}
export function lessonLines(s,min=3){return Object.entries(s.lessons).filter(([,l])=>l.n>=min).map(([key,l])=>{if(l.empty/l.n>.6)return {key,text:cap(ing(l.label))+' keeps coming up empty.',n:l.empty};const [k,v]=Object.entries(l.sum).sort((a,b)=>b[1]-a[1])[0];if(v/l.n<.04){const wear=(l.sum.energy||0)/l.n;return wear<-.05?{key,text:cap(ing(l.label))+' wears me out.',n:l.n}:null;}return {key,text:cap(ing(l.label))+' '+FEEL[k]+'.',n:l.n};}).filter(Boolean).sort((a,b)=>b.n-a.n);}
const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
export const ing=l=>{l=l.replace(/ \(.*?\)$/,'');const i=l.indexOf(' '),v=i<0?l:l.slice(0,i),r=i<0?'':l.slice(i);const d={sit:'sitting',dig:'digging',swim:'swimming',skim:'skimming',nap:'napping',lie:'lying',get:'getting',put:'putting'}[v];return (d||(/[^aeiou]e$/.test(v)?v.slice(0,-1)+'ing':v+'ing'))+r;};
const part=h=>h<6?'small hours':h<10?'morning':h<14?'middle of the day':h<18?'afternoon':'evening';
export function habit(s,place,hour){const k=part(hour)+'|'+place;s.habit[k]=(s.habit[k]||0)+1;}
export function habits(s,nameOf){const by={};for(const [k,n] of Object.entries(s.habit)){const [p,id]=k.split('|');if(id!=='home'&&n>=4&&(!by[p]||n>by[p].n))by[p]={id,n};}return Object.entries(by).map(([p,b])=>'usually ends up at '+nameOf(b.id)+' in the '+p);}
export const believe=(s,text,now=Date.now())=>{text=cut(text,160);if(!text)return;const w=[...words(text)].filter(x=>!STOP.has(x)),b=s.beliefs.find(x=>{const t=words(x.text);return w.length&&w.filter(y=>t.has(y)).length/w.length>.6;});if(b){b.strength=clip(b.strength+.12,0,1);b.at=now;return;}s.beliefs.unshift({text,strength:.45,at:now});log(s,'mind','Has decided: '+text,{change:'belief'},now);if(s.beliefs.length>CAPS.beliefs){s.beliefs.sort((a,b)=>b.strength-a.strength);s.beliefs.length=CAPS.beliefs;}};
// ---------- mood in words ----------
export function mood(s){const n=s.needs,v=clip((n.joy*1.4+n.calm+n.social*.8+n.food*.6+n.energy*.6+n.curiosity*.4)/4.8*2-1,-1,1),low=Object.entries(n).filter(([,x])=>x<.28).sort((a,b)=>a[1]-b[1]).map(([k])=>({food:'hungry',energy:'tired',curiosity:'bored',social:'a bit lonely',joy:'flat',calm:'wound up'}[k]));
 const base=v>.55?'in a very good mood':v>.25?'all right':v>-.05?'so-so':v>-.4?'grumpy':'having a bad day';return {value:Math.round(v*100)/100,words:base+(low.length?', '+low.slice(0,2).join(' and '):'')};}
const FELT={food:['Stomach is making itself known.','Properly hungry now.'],energy:['Legs have gone heavy.','Could sleep standing up.'],curiosity:['Bored. Everything looks like yesterday.','Needs something new to look at.'],social:['It has been quiet for a while. Too quiet.','Could do with a word from somebody.'],joy:['Going through the motions.','Nothing is much fun at the moment.'],calm:['Wound up about nothing in particular.','Everything is slightly too loud.']};
export function feel(s,now=Date.now()){const low=Object.entries(s.needs).filter(([k,v])=>v<.28&&FELT[k]).sort((a,b)=>a[1]-b[1])[0],key=low?low[0]:'';if(key!==s.feelKey){s.feelKey=key;if(key)log(s,'felt',FELT[key][s.seq%2],{},now);}}
