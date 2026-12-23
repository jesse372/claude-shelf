// The two towns' economy (2026-12-22, Jesse: "give Pip a fully functioning economy"). No model, plain sums, one step an hour.
// Shells are never made or lost: they move between households, shops, the council, the bank and Pip. The only new money is
// what Jesse gives him (eco.minted). Every price comes from how much is really on the shelf. Tested in test/economy.test.mjs.
import {PLACES,ITEMS,STAGES,placeById,regionOf,bagHas,bagTake} from './town.js';
import {WARES,keepCost,keepNames} from './wares.js';
import {log,cut,memorise} from './mind.js';
const clip=(v,a,b)=>Math.max(a,Math.min(b,v)),HOUR=3600000;
const perthOf=t=>{const d=new Date(t+8*HOUR);return {hour:d.getUTCHours(),day:d.toISOString().slice(0,10)};};
export const TOWNS=['island','city'];
// base price, then what each town can make and wants in a day
export const GOODS={
 bread:{name:'bread',base:3,island:[60,55],city:[720,700]},fish:{name:'fish',base:5,island:[46,22],city:[110,190]},berries:{name:'berries',base:2,island:[52,28],city:[70,160]},
 flowers:{name:'flowers',base:4,island:[16,8],city:[34,70]},timber:{name:'timber',base:6,island:[15,12],city:[165,150]},cloth:{name:'cloth',base:10,island:[2,5],city:[92,76]},
 tea:{name:'tea',base:4,island:[1,14],city:[245,205]},paper:{name:'paper',base:8,island:[2,5],city:[112,95]},parts:{name:'machine parts',base:7,island:[1,6],city:[142,120]},curios:{name:'sea curios',base:6,island:[9,3],city:[3,26]},
};
const SELLER={island:{bread:'bakery',fish:'market',berries:'market',flowers:'garden',timber:'market',cloth:'hatshop',tea:'cafe',paper:'bookshop',parts:'toyshop',curios:'market'},city:{bread:'grandmarket',fish:'grandmarket',berries:'grandmarket',flowers:'gardens',timber:'quay',cloth:'store',tea:'grandmarket',paper:'press',parts:'maker',curios:'museum'}};
const ITEM_GOOD={bun:'bread',pie:'bread',dumplings:'bread',candyfloss:'bread',berries:'berries',fish:'fish',seeds:'flowers',kite:'cloth',ball:'parts',puzzle:'timber',whistle:'parts',lamp:'parts',snowglobe:'curios',seaglass:'curios',oldcoin:'curios',pearl:'curios',driftwood:'timber'};
const goodOf=id=>ITEM_GOOD[id]||(ITEMS[id]?.kind==='book'?'paper':ITEMS[id]?.kind==='hat'?'cloth':null);
export const MARKETS={island:'market',city:'grandmarket'},HOLD=24;
const START={firm:{island:140,city:1100},house:{island:1000,city:15000},council:{island:160,city:2600}};
const stockFor=(town,g)=>Math.max(4,GOODS[g][town][1]*2.5);
export function ecoExtras(now=Date.now()){
 const eco={at:now,goods:{},firms:{},house:{...START.house},council:{...START.council},vault:3000,minted:0,shocks:[],hist:[],trade:{island:0,city:0},said:{}};
 for(const t of TOWNS){eco.goods[t]={};for(const g in GOODS)eco.goods[t][g]={q:stockFor(t,g),p:GOODS[g].base};}
 for(const p of PLACES)if(p.keeper&&!p.own)eco.firms[p.id]=START.firm[p.region];
 // the island and the city have traded for years, so scarce things are already dearer where they are scarce
 for(const [t,g,k] of [['island','tea',1.35],['island','cloth',1.25],['island','paper',1.2],['island','parts',1.3],['city','fish',1.35],['city','berries',1.45],['city','flowers',1.35],['city','curios',1.6]]){eco.goods[t][g].p=GOODS[g].base*k;eco.goods[t][g].q*=.7;}
 return {eco,bank:{saved:0,loan:0},hold:[],homeAt:'island',boat:null,ledger:[]};
}
export const cpi=(s,t)=>{let a=0,b=0;for(const g in GOODS){const w=GOODS[g][t][1];a+=w*s.eco.goods[t][g].p;b+=w*GOODS[g].base;}return a/b;};
export const priceNow=(s,t,g)=>s.eco.goods[t][g].p;
// ---------- moving shells ----------
const acct=(s,id)=>{const [k,t]=id.split(':');return k==='firm'?[s.eco.firms,t]:k==='house'?[s.eco.house,t]:k==='council'?[s.eco.council,t]:k==='vault'?[s.eco,'vault']:k==='own'?[(s.own||[]).find(o=>o.id===t),'till']:[s,'shells'];};
export function move(s,from,to,n){if(!(n>0))return 0;const [a,x]=acct(s,from),[b,y]=acct(s,to);a[x]=(a[x]||0)-n;b[y]=(b[y]||0)+n;return n;}
const till=(s,p)=>{const o=(s.own||[]).find(x=>x.id===p.id);return o?'own:'+o.id:s.eco.firms[p.id]!==undefined?'firm:'+p.id:'council:'+p.region;};
const note=(s,n,what,now)=>{s.ledger=[{at:now,n:Math.round(n),what:cut(what,80)},...(s.ledger||[])].slice(0,240);};
export const money=s=>Object.values(s.eco.firms).reduce((a,b)=>a+b,0)+s.eco.house.island+s.eco.house.city+s.eco.council.island+s.eco.council.city+s.eco.vault+s.shells+(s.own||[]).reduce((a,o)=>a+(o.till||0),0);
// ---------- what things cost him, and what work pays, today ----------
export function costOf(s,p,a){if(!a.cost)return 0;if(p.own)return a.cost;const g=a.item&&goodOf(a.item)||(a.pick==='book'?'paper':a.pick==='hat'?'cloth':null),k=g?s.eco.goods[p.region][g].p/GOODS[g].base:cpi(s,p.region);return Math.max(1,Math.round(a.cost*k));}
export function wageOf(s,p,a){if(!a.pay||a.takes)return 0;const w=Math.max(1,Math.round(a.pay*clip(cpi(s,p.region),.6,2)));const f=s.eco.firms[p.id];return f===undefined||f>=w+3?w:0;}
export function sellPrice(s,town,id){const g=goodOf(id),v=ITEMS[id]?.sell||0;return g&&v?Math.max(1,Math.round(v*clip(s.eco.goods[town][g].p/GOODS[g].base,.4,2.5))):v;}
export function spend(s,p,a,n,label,now){if(s.shells<n)throw Error('That costs '+n+' shells today and you have '+Math.floor(s.shells)+'. Earn some with a job, trade, or sell something');move(s,'pip',p.own?'house:'+p.region:till(s,p),n);const g=a.item&&goodOf(a.item);if(g&&!p.own){const x=s.eco.goods[p.region][g];x.q=Math.max(0,x.q-1);}note(s,-n,label,now);}
export function earn(s,p,n,label,now,from){let src=from||till(s,p);const [a,k]=acct(s,src);if((a?.[k]||0)<n)src='house:'+p.region;move(s,src,'pip',n);s.earned=(s.earned||0)+n;note(s,n,label,now);return n;}
export function sellItem(s,p,id,now){const n=Math.min(sellPrice(s,p.region,id),Math.max(1,Math.floor(s.eco.firms[p.id]||0))),g=goodOf(id);if(g)s.eco.goods[p.region][g].q++;return earn(s,p,n,'Sold '+ITEMS[id].name,now);}
export function gift(s,n,now){s.shells+=n;s.eco.minted+=n;note(s,n,'A present from '+s.person,now);}
// Jesse can take a present back: whatever is left of it. New shells go back out of the world the way they came in.
export function takeBack(s,g,now){const id=g.kind.startsWith('item:')?g.kind.slice(5):null,had=g.n??(id?1:5);if(g.back||!id&&g.kind!=='shells')throw Error('That one cannot be taken back');const b=id&&s.bag.find(x=>x.id===id),n=Math.min(had,id?b?.n||0:Math.floor(s.shells));if(n<1)throw Error(id?'He does not have it any more':'He has spent them all');
 if(id){b.n-=n;if(b.n<=0){s.bag=s.bag.filter(x=>x!==b);if(s.wearing===id)s.wearing=null;}}else{s.shells-=n;s.eco.minted-=n;note(s,-n,'A present taken back by '+s.person,now);}g.back=n;return {id,n};}
// ---------- things with a price tag, from a lolly to a yacht (wares.js) ----------
export function warePrice(s,id){const w=WARES[id],t=placeById(w.at).region,k=w.good?s.eco.goods[t][w.good].p/GOODS[w.good].base:cpi(s,t),n=w.cost*clip(k,.5,2);return n<20?Math.max(1,Math.round(n)):n<100?Math.round(n):n<1000?Math.round(n/5)*5:Math.round(n/50)*50;}
// Big money goes mostly to the bank, which paid whoever built the thing. Otherwise one yacht would send every price in the city mad.
export function buyWare(s,id,now){const w=WARES[id],p=placeById(w.at),n=warePrice(s,id);if(w.kind!=='food'&&bagHas(s,id))throw Error('He already has a '+w.name);if(s.shells<n)throw Error('The '+w.name+' is '+n.toLocaleString('en-AU')+' shells and he has '+Math.floor(s.shells).toLocaleString('en-AU'));
 if(n<150)move(s,'pip',till(s,p),n);else{const cut=Math.min(150,n*.2);move(s,'pip',till(s,p),cut);move(s,'pip','vault',n-cut);}note(s,-n,'Bought: '+w.name+', '+p.name,now);const b=s.bag.find(b=>b.id===id);if(b)b.n++;else s.bag.push({id,n:1});return n;}
export function sellWare(s,id,now){const w=WARES[id];if(!bagHas(s,id))throw Error('He has no '+w.name+' to sell');const p=placeById(w.at),n=Math.floor(warePrice(s,id)*.6);if(n<1)throw Error('Nobody would give him anything for it');const from=n>=90?'vault':till(s,p),[a,k]=acct(s,from);if(a[k]<n)throw Error('Nobody has that much money this week');bagTake(s,id);if(s.wearing===id)s.wearing=null;move(s,from,'pip',n);note(s,n,'Sold: '+w.name,now);return n;}
// the whole price list for the app: every shop thing and everything that costs shells to do, at today's price
export function priceList(s){const out=Object.entries(WARES).map(([id,w])=>({id,name:w.name,at:w.at,town:placeById(w.at).region,p:warePrice(s,id),usual:w.cost,keep:w.keep,has:bagHas(s,id)}));for(const p of PLACES)for(const a of Object.values(p.does||{}))if(a.cost)out.push({name:a.label.replace(/^buy (an? |the )?/,'').replace(/ \(.*\)$/,'').replace(/^(hat|book)$/,'any $1'),item:a.item,at:p.id,town:p.region,p:costOf(s,p,a),usual:a.cost});return out.sort((a,b)=>a.p-b.p);}
// a day's money in and out, scaled to 24 hours. Presents are left out so it shows what he really earns.
export function dayFlow(s,now=Date.now()){const l=(s.ledger||[]).filter(x=>now-x.at<24*HOUR),old=l.at(-1)?.at||now,scale=s.ledger.length>=240?24*HOUR/Math.max(HOUR,now-old):1,sum=f=>Math.round(l.filter(f).reduce((n,x)=>n+Math.abs(x.n),0)*scale),bank=x=>/savings|bank/i.test(x.what),by={};for(const x of l)if(!bank(x)&&!/^A present taken/.test(x.what)){const k=x.n>0?(/^A present/.test(x.what)?'Presents':/^Wages|^A favour/.test(x.what)?'Jobs':/^Busking/.test(x.what)?'Busking':/^Takings/.test(x.what)?'His own places':/^Sold/.test(x.what)?'Selling things':'Other'):(/^Bought: /.test(x.what)?'Shopping':/^Rent|^Upkeep|^Loan/.test(x.what)?'Bills':/bun|pie|berries|floss|tea|cocoa|noodle|dumpling|cake/i.test(x.what)?'Food and drink':'Fun and shops'),q=by[k]=by[k]||{in:x.n>0,n:0};q.n+=Math.abs(x.n)*scale;}
 return {earned:sum(x=>x.n>0&&!bank(x)&&!/^A present/.test(x.what)),spent:sum(x=>x.n<0&&!bank(x)&&!/^A present/.test(x.what)),by:Object.entries(by).map(([k,v])=>({k,in:v.in,n:Math.round(v.n)})).sort((a,b)=>b.n-a.n)};}
// ---------- trading by the crate ----------
export const goodId=v=>{const t=String(v||'').toLowerCase().trim();return Object.keys(GOODS).find(g=>g===t||GOODS[g].name===t)||Object.keys(GOODS).find(g=>t.length>2&&(t.includes(g)||GOODS[g].name.includes(t)))||null;};
export const holdCount=s=>s.hold.reduce((n,h)=>n+h.n,0);
export function buyGoods(s,g,n,now){const t=regionOf(s.position),x=s.eco.goods[t][g],seller=SELLER[t][g];let paid=0,got=0;n=clip(Math.floor(n)||1,1,HOLD);
 while(got<n&&holdCount(s)+got<HOLD&&x.q>=2){const c=x.p*1.04;if(s.shells<Math.ceil(paid+c))break;paid+=c;got++;x.q--;x.p*=1+.35/stockFor(t,g);}
 paid=Math.ceil(paid);
 if(!got)throw Error(holdCount(s)>=HOLD?'The boat is full. '+HOLD+' crates is all it takes':x.q<2?'There is no '+GOODS[g].name+' left to buy':'Could not afford a single crate of '+GOODS[g].name);
 move(s,'pip','firm:'+seller,paid);const h=s.hold.find(h=>h.id===g);if(h){h.paid=(h.paid*h.n+paid)/(h.n+got);h.n+=got;}else s.hold.push({id:g,n:got,paid:paid/got});note(s,-paid,'Bought '+got+' '+GOODS[g].name,now);return {n:got,shells:paid};}
export function sellGoods(s,g,n,now){const t=regionOf(s.position),x=s.eco.goods[t][g],buyer=SELLER[t][g],h=s.hold.find(h=>h.id===g);const inBag=g==='fish'&&s.bag.find(b=>b.id==='fish');const have=(h?.n||0)+(inBag?.n||0);if(!have)throw Error('Has no '+GOODS[g].name+' to sell');n=clip(Math.floor(n)||have,1,have);let got=0,sold=0;
 while(sold<n){const c=x.p*.96;if((s.eco.firms[buyer]||0)<got+c)break;got+=c;sold++;x.q++;x.p*=1-.35/stockFor(t,g);}
 got=Math.floor(got);
 if(!sold||got<1)throw Error('Nobody here can pay for '+GOODS[g].name+' today');let left=sold,cost=0;if(h){const k=Math.min(left,h.n);h.n-=k;left-=k;cost=h.paid*k;if(!h.n)s.hold=s.hold.filter(q=>q!==h);}while(left-->0)bagTake(s,'fish');
 move(s,'firm:'+buyer,'pip',got);s.earned=(s.earned||0)+got;note(s,got,'Sold '+sold+' '+GOODS[g].name,now);return {n:sold,shells:got,profit:Math.round(got-cost)};}
// ---------- the bank ----------
export const loanLimit=s=>60+30*(s.own||[]).filter(o=>o.stage>=STAGES).length;
export function banking(s,k,n,now){n=Math.floor(Number(n)||0);const b=s.bank;if(k==='save'){n=Math.min(n,Math.floor(s.shells));if(n<1)throw Error('Had nothing to put in the bank');move(s,'pip','vault',n);b.saved+=n;note(s,-n,'Into savings',now);return 'Put '+n+' shells in the bank. '+Math.floor(b.saved)+' in there now.';}
 if(k==='withdraw'){n=Math.min(n,Math.floor(b.saved));if(n<1)throw Error('There is nothing in the bank to take out');move(s,'vault','pip',n);b.saved-=n;note(s,n,'Out of savings',now);return 'Took '+n+' shells out of the bank.';}
 if(k==='borrow'){const room=Math.floor(loanLimit(s)-b.loan);n=Math.min(n,room,Math.floor(s.eco.vault));if(n<1)throw Error('The bank would not lend him any more');move(s,'vault','pip',n);b.loan+=n;note(s,n,'Borrowed from the bank',now);return 'Borrowed '+n+' shells from the bank. Owes '+Math.round(b.loan)+'.';}
 if(k==='repay'){n=Math.min(n,Math.ceil(b.loan),Math.floor(s.shells));if(n<1)throw Error('Had nothing to pay back');move(s,'pip','vault',n);b.loan=Math.max(0,b.loan-n);note(s,-n,'Paid back the bank',now);return 'Paid the bank back '+n+' shells.'+(b.loan<1?' Owes nobody anything.':' Still owes '+Math.round(b.loan)+'.');}
}
// ---------- his own places take money from visitors ----------
export const appeal=(s,o,now)=>.6+.12*Object.keys(o.does).length+.06*(o.level||0)+Math.max(0,.9*(1-(now-(o.openedAt||now))/(10*24*HOUR)));
const crowd=(s,o,now)=>{const t=o.region||'island',wealth=clip(s.eco.house[t]/START.house[t],.2,2);return .45*appeal(s,o,now)*wealth*(t==='city'?2.2:1);};
export const RENT=6;
// what he has to keep back for the morning: the room in the city and the next bit of any loan
export const dueSoon=s=>keepCost(s)+(s.homeAt==='city'&&!bagHas(s,'penthouse')?Math.ceil(RENT*cpi(s,'city'))+1:0)+(s.bank.loan>0?Math.ceil(s.bank.loan*.09):0);
// ---------- one hour of both towns ----------
const HARD={fish:['The fish have moved off. Hardly any being landed.','A huge shoal has come in. Fish everywhere.'],berries:['Something has been at the berry bushes.','The berries have all come ripe at once.'],bread:['The flour is damp and half the ovens are cold.','A double load of flour turned up.'],tea:['The tea ship is late.','Two tea ships came in on the same day.'],timber:['The sawmill has thrown a belt.','A log raft washed in and nobody has claimed it.'],cloth:['Moths got into the cloth store.','A warehouse is clearing out its cloth.'],paper:['The paper mill is flooded.','The paper mill has overdone it again.'],parts:['The parts foundry has gone quiet.','The foundry is running all night.'],flowers:['The heat has knocked the flowers over.','Every flower has opened at once.'],curios:['The tide has brought in nothing but weed.','A big tide has left curios all along the sand.']};
function hour(s,at,rng){
 const e=s.eco,h=perthOf(at).hour,wind=s.weather?.wind||12,wet=s.rain;e.shocks=e.shocks.filter(x=>x.until>at);
 for(const t of TOWNS){
  const rich=clip(e.house[t]/START.house[t],.15,3),firms=Object.keys(e.firms).filter(id=>placeById(id)?.region===t);
  for(const g in GOODS){const G=GOODS[g],x=e.goods[t][g],firm='firm:'+SELLER[t][g],[cap,need]=G[t],full=stockFor(t,g);
   let k=clip(Math.pow(x.p/G.base,.6),.4,1.7);for(const q of e.shocks)if(q.good===g&&(q.town===t||!q.town))k*=q.k;if(g==='fish')k*=wind>35?.4:wind>25?.75:1;if(g==='berries'||g==='flowers')k*=wet?1.15:1;if(e.firms[SELLER[t][g]]<5)k*=.6;
   const made=cap/24*k,want=need/24*clip(Math.pow(G.base/x.p,.8),.3,2)*Math.pow(rich,.6),sold=Math.min(want,x.q),bill=Math.min(sold*x.p,Math.max(0,e.house[t]));
   x.q+=made-sold;move(s,'house:'+t,firm,bill);move(s,firm,'council:'+t,bill*.04);move(s,firm,'house:'+t,Math.min(made*x.p*.7,Math.max(0,e.firms[SELLER[t][g]])));
   // the price drifts to what the shelf says it should be: half empty is dear, overflowing is cheap, and a rich town pays more
   const fair=G.base*Math.pow(full/Math.max(full*.12,x.q),.55)*Math.pow(rich,.22);x.p=clip(x.p+(fair-x.p)*.06+x.p*(rng()-.5)*.016,G.base*.35,G.base*3.2);x.q=Math.min(x.q,full*4);}
  // tickets, tea and sympathy: the shops that sell no goods live on this
  const svc=e.house[t]*.0035;for(const id of firms)move(s,'house:'+t,'firm:'+id,svc/firms.length);
  for(const id of firms){const over=e.firms[id]-START.firm[t];if(over>0)move(s,'firm:'+id,'house:'+t,over*.06);else if(e.firms[id]<START.firm[t]*.2&&e.council[t]>START.council[t]*.3)move(s,'council:'+t,'firm:'+id,START.firm[t]*.02);}
  const spare=e.council[t]-START.council[t];if(spare>0)move(s,'council:'+t,'house:'+t,spare*.1);
 }
 // the ferry merchants carry things to wherever they are dear, but only for a decent margin. The rest is his to take.
 for(const g in GOODS){const a=e.goods.island[g],b=e.goods.city[g],[lo,hi,L,H]=a.p<b.p?[a,b,'island','city']:[b,a,'city','island'],gap=(hi.p-lo.p)/GOODS[g].base;if(gap<.3)continue;const n=Math.min(Math.max(0,lo.q-3)*.05,Math.max(GOODS[g].island[0],GOODS[g].island[1])/24*clip((gap-.3)*3,0,1.6)),paid=n*(lo.p+hi.p)/2,buyer=SELLER[H][g];if(n<=0||e.firms[buyer]<paid)continue;lo.q-=n;hi.q+=n;move(s,'firm:'+buyer,'firm:'+SELLER[L][g],paid);e.trade[H]+=paid;}
 if(rng()<.006){const gs=Object.keys(GOODS),g=gs[Math.floor(rng()*gs.length)],bad=rng()<.6;e.shocks.push({good:g,k:bad?.3:2.1,until:at+(20+rng()*40)*HOUR});tell(s,HARD[g][bad?0:1],g==='fish'||g==='berries'||g==='flowers'||g==='curios'?'jetty':'quay',at);}
 for(const o of s.own||[]){if(o.house||o.stage<STAGES||!(!o.hours||h>=o.hours[0]&&h<o.hours[1])||h<6||h>=23)continue;const t=o.region||'island';
  const extra=(o.fraction||0)+crowd(s,o,at)*(.6+rng()*.8);const n=Math.floor(extra);o.fraction=extra-n;if(!n)continue;o.visitors=(o.visitors||0)+n;o.todayV=(o.todayV||0)+n;
  const paidActs=Object.values(o.does).filter(a=>a.cost);for(let i=0;i<n&&paidActs.length;i++){const a=paidActs[Math.floor(rng()*paidActs.length)];if(rng()<Math.exp(-a.cost/(8*cpi(s,t)))*1.25&&e.house[t]>a.cost*4){move(s,'house:'+t,'own:'+o.id,a.cost);o.todayT=(o.todayT||0)+a.cost;}}}
 if(h===19)payday(s,at);if(h===6)morning(s,at);
}
function tell(s,what,place,at){s.news=[{at,place,what,money:true},...(s.news||[])].slice(0,30);log(s,'news',what,{place},at);}
function payday(s,at){for(const o of s.own||[]){if(o.stage<STAGES||o.house)continue;const wages=o.keeper?(o.till||0)*.3:0,t=o.region||'island';move(s,'own:'+o.id,'house:'+t,wages);const n=Math.floor(o.till||0);o.last={visitors:o.todayV||0,takings:o.todayT||0,kept:n,at};if(n>0){move(s,'own:'+o.id,'pip',n);s.earned=(s.earned||0)+n;note(s,n,'Takings from '+o.name,at);}
  if(o.todayV||n)log(s,'money',o.name+' had '+(o.todayV||0)+(o.todayV===1?' visitor':' visitors')+' today and made him '+n+(n===1?' shell.':' shells.'),{place:o.id},at);o.todayV=0;o.todayT=0;}}
function morning(s,at){const e=s.eco,b=s.bank,day=perthOf(at).day;
 if(b.saved>0)b.saved+=Math.min(b.saved*.004,3);if(b.loan>0){b.loan*=1.01;const n=Math.min(Math.ceil(b.loan),Math.max(1,Math.ceil(b.loan*.08)),Math.floor(s.shells));if(n>0){move(s,'pip','vault',n);b.loan=Math.max(0,b.loan-n);note(s,-n,'Loan repayment',at);}}
 {const r=keepCost(s);if(r){if(s.shells>=r){move(s,'pip','council:island',r);note(s,-r,'Upkeep: '+keepNames(s),at);}else{const n=Math.min(r,e.vault);move(s,'vault','council:island',n);b.loan+=n;log(s,'money','Could not pay the upkeep on his things, so the bank paid it and wrote it down.',{},at);}}}
 if(s.homeAt==='city'&&!bagHas(s,'penthouse')){const r=Math.max(1,Math.round(RENT*cpi(s,'city')));if(s.shells>=r){move(s,'pip','firm:flats',r);note(s,-r,'Rent at the Kittiwake Flats',at);s.owedRent=0;}else{s.owedRent=(s.owedRent||0)+1;log(s,'money','Could not pay Mrs Grebe the rent.',{},at);if(s.owedRent>=3){s.homeAt='island';s.owedRent=0;log(s,'money','Lost the room at the Kittiwake Flats. Three days of no rent.',{},at);memorise(s,'I lost my room in the city because I could not pay the rent.','moment',8,at);}}}
 // anything that has moved a lot since yesterday is what the towns talk about
 const y=e.hist[0],prices={};for(const t of TOWNS){prices[t]={};for(const g in GOODS)prices[t][g]=Math.round(e.goods[t][g].p*100)/100;}
 if(y){let top=null;for(const t of TOWNS)for(const g in GOODS){const r=prices[t][g]/y.prices[t][g];if((r>1.22||r<.8)&&(!top||Math.abs(Math.log(r))>Math.abs(Math.log(top.r))))top={t,g,r};}if(top)tell(s,(top.t==='city'?'In the city, ':'At the market, ')+GOODS[top.g].name+(top.r>1?' has gone up to ':' has dropped to ')+Math.round(prices[top.t][top.g])+' shells.',MARKETS[top.t],at);}
 e.hist=[{day,cpi:{island:Math.round(cpi(s,'island')*1000)/1000,city:Math.round(cpi(s,'city')*1000)/1000},prices,worth:Math.floor(s.shells+b.saved-b.loan)},...e.hist].slice(0,60);}
export function runEconomy(s,now,rng=Math.random){let n=Math.floor((now-s.eco.at)/HOUR);if(n<=0)return;if(n>96){s.eco.at=now-96*HOUR;n=96;}for(let i=0;i<n;i++){s.eco.at+=HOUR;hour(s,s.eco.at,rng);}}
// ---------- the short version he carries in his head: only what is worth knowing here ----------
export function moneyLook(s,now){const t=regionOf(s.position),o=t==='island'?'city':'island',e=s.eco;const deals=Object.keys(GOODS).map(g=>({g,gain:e.goods[o][g].p*.96-e.goods[t][g].p*1.04})).filter(x=>x.gain>1).sort((a,b)=>b.gain-a.gain).slice(0,3);
 return {savings:Math.floor(s.bank.saved)||undefined,owes:Math.round(s.bank.loan)||undefined,prices_here:Object.keys(GOODS).map(g=>g+' '+Math.round(e.goods[t][g].p)).join(', '),dearer_across_the_water:deals.map(d=>GOODS[d.g].name+' '+Math.round(e.goods[t][d.g].p)+' here, '+Math.round(e.goods[o][d.g].p)+' there').join('; ')||undefined,in_the_boat:s.hold.map(h=>h.n+' '+GOODS[h.id].name+' (paid '+Math.round(h.paid)+' each)').join(', ')||undefined,his_businesses:(s.own||[]).filter(p=>p.stage>=STAGES&&p.last).map(p=>p.name+': '+p.last.visitors+' visitors, '+p.last.kept+' shells yesterday').join('; ')||undefined};}
export function moneyView(s){const e=s.eco;return {goods:Object.keys(GOODS).map(g=>({id:g,name:GOODS[g].name,island:e.goods.island[g].p,city:e.goods.city[g].p,stock:[Math.round(e.goods.island[g].q),Math.round(e.goods.city[g].q)],past:e.hist.slice(0,14).map(h=>[h.prices.island[g],h.prices.city[g]]).reverse()})),cpi:{island:cpi(s,'island'),city:cpi(s,'city')},worth:e.hist.slice(0,30).map(h=>h.worth).reverse(),shops:Object.entries(e.firms).map(([id,c])=>({id,cash:Math.round(c)})),minted:e.minted,total:Math.round(money(s)),shocks:e.shocks.map(x=>GOODS[x.good].name)};}
