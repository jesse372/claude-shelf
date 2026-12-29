// Pip's bigger world (2026-12-14, Jesse: "a much bigger world to live in with lots of fun things to do, shops he
// can go to"). An original island town: sixteen places around his home clearing, each with a keeper and things to
// do. Money is shells: he earns them with small jobs and by selling what he finds, and spends them in the shops.
// Everything here is plain data + pure functions, so the engine, the tests and the app all read the same world.
import {WARES,HOUSES} from './wares.js';
import {CITY,CITY_PLACES,CITY_ITEMS,CITY_FOLK,inCity,JETTY_END,QUAY} from './city.js';
import {costOf,wageOf,spend,earn,sellItem} from './economy.js';
export {CITY,inCity,JETTY_END,QUAY};
const P=(shape,color,position,scale,rotation)=>({shape,color,position,scale,rotation:rotation||[0,0,0]});
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
// The map is laid out on a small grid, then spread out (SPREAD) so the island is big enough to wander, and the
// buildings are drawn PLACE_SCALE times larger than Pip's own makings so they tower over him like a real town.
export const SPREAD=2,PLACE_SCALE=2,ISLAND_RADIUS=50,NEAR=6.5;
// a little shop: walls, roof, door, coloured sign
const shop=(wall,roof,sign,w=2.4,h=1.5,d=2)=>[P('box',wall,[0,h/2,0],[w,h,d]),P('cone',roof,[0,h+.55,0],[w*1.55,1.1,d*1.6],[0,Math.PI/4,0]),P('box','#4d4b3e',[0,.5,d/2+.01],[.55,1,.06]),P('box',sign,[0,h-.15,d/2+.04],[1.3,.32,.08]),P('box','#ffe9a8',[-w/2+.45,.8,d/2+.02],[.5,.5,.05]),P('box','#ffe9a8',[w/2-.45,.8,d/2+.02],[.5,.5,.05])];
// a keeper: a small round creature standing by the door
const keeper=(body,head,x=1.7,z=1.4)=>[P('sphere',body,[x,.32,z],[.5,.6,.5]),P('sphere',head,[x,.74,z+.05],[.36,.34,.36])];

export const ITEMS={
 bun:{name:'warm seed bun',kind:'food',food:.4,joy:.05},pie:{name:'berry pie',kind:'food',food:.7,joy:.15},berries:{name:'punnet of berries',kind:'food',food:.3},candyfloss:{name:'candyfloss',kind:'food',food:.2,joy:.25},
 fish:{name:'silver fish',kind:'food',food:.5,sell:5},
 kite:{name:'red kite',kind:'toy',joy:.2},ball:{name:'bouncy ball',kind:'toy',joy:.3},puzzle:{name:'wooden puzzle',kind:'toy',joy:.15,curiosity:.25},whistle:{name:'tin whistle',kind:'toy',joy:.25,calm:.1},plushfish:{name:'plush fish prize',kind:'toy',joy:.2},
 'book-tides':{name:'book: The Habits of Tides',kind:'book',curiosity:.4},'book-knots':{name:'book: One Hundred Useful Knots',kind:'book',curiosity:.4},'book-stars':{name:'book: A Small Guide to Big Stars',kind:'book',curiosity:.45},'book-cakes':{name:'book: Cakes of the Southern Isles',kind:'book',curiosity:.3,joy:.1},'book-lost':{name:'book: The Lighthouse That Walked',kind:'book',curiosity:.35,joy:.15},
 'hat-straw':{name:'straw hat',kind:'hat',color:'#e3c77a',shape:'straw'},'hat-top':{name:'top hat',kind:'hat',color:'#2d2f3a',shape:'top'},'hat-party':{name:'party hat',kind:'hat',color:'#e86a8a',shape:'cone'},'hat-beanie':{name:'woolly beanie',kind:'hat',color:'#4f8fd0',shape:'beanie'},
 seeds:{name:'packet of flower seeds',kind:'seed'},
 seaglass:{name:'piece of sea glass',kind:'treasure',sell:4},oldcoin:{name:'old coin',kind:'treasure',sell:9},pearl:{name:'pearl',kind:'treasure',sell:15},driftwood:{name:'curly driftwood',kind:'treasure',sell:2},
 ...CITY_ITEMS,...WARES,
};
const BOOKS=Object.keys(ITEMS).filter(k=>ITEMS[k].kind==='book'),HATS=Object.keys(ITEMS).filter(k=>ITEMS[k].kind==='hat'&&!CITY_ITEMS[k]&&!WARES[k]);
const TOPICS=['how eels find their way home','why the moon pulls the sea','the history of string','birds who cannot fly and do not mind','how bread rises','islands that float','what lives under jetties','the invention of the wheelbarrow'];
// what: {label, cost, pay, needs:{...}, item (bought/found), takes (item needed), cool (minutes), hours:[from,to], text}
const LAYOUT=[
 {id:'home',name:'Home clearing',x:0,z:0,blurb:'His nest, shelter and workbench.',parts:[],keeper:null,does:{
  nap:{label:'curl up in the nest',needs:{energy:.5,calm:.2},text:'Curled up in the nest for a while.'},
  tidy:{label:'tidy the clearing',needs:{calm:.2,joy:.05},text:'Tidied the clearing until it felt like home again.'}}},
 {id:'bakery',name:'Crumb & Crust Bakery',x:8,z:-7,keeper:'Mossy the tortoise',blurb:'Warm buns and slow conversation.',parts:[...shop('#e8c9a0','#b5553c','#f3e5bf'),P('box','#8a6f55',[.7,2.3,-.3],[.35,.8,.35]),P('sphere','#d9a45b',[0,1.55,1.12],[.42,.3,.2]),...keeper('#6f8f58','#8aa86c')],hours:[7,19],does:{
  'buy-bun':{label:'buy a warm seed bun',cost:3,item:'bun',text:'Mossy slid a warm seed bun across the counter.'},
  'buy-pie':{label:'buy a berry pie',cost:6,item:'pie',text:'Mossy wrapped a berry pie in brown paper, very slowly.'},
  knead:{label:'help knead the dough (job)',pay:4,cool:120,needs:{energy:-.12,joy:.1},text:'Kneaded dough with Mossy until my wings were floury.'},
  sniff:{label:'stand outside and smell the bread',needs:{joy:.12,calm:.1},text:'Stood outside the bakery just breathing it in.'}}},
 {id:'cafe',name:'The Tilted Teacup',x:12,z:-9,keeper:'Juniper the owl',blurb:'A cafe with one wobbly table.',parts:[...shop('#cfe0d6','#5b7d8c','#ffd27a'),P('cylinder','#b89565',[-2,.35,1.2],[.9,.08,.9]),P('cylinder','#876c4b',[-2,.18,1.2],[.1,.36,.1]),P('cone','#e86a5a',[-2,1.25,1.2],[1.5,.5,1.5]),P('cylinder','#876c4b',[-2,.8,1.2],[.05,1,.05]),...keeper('#8a7a66','#c9b9a0')],hours:[7,20],does:{
  tea:{label:'have a pot of tea',cost:2,needs:{calm:.4,social:.2},text:'Had tea at the wobbly table. Juniper told me which cloud was hers.'},
  cocoa:{label:'have a cocoa',cost:4,needs:{joy:.3,calm:.2,food:.1},text:'Drank a cocoa with too much froth. Perfect.'},
  watch:{label:'sit and watch the square',needs:{calm:.2,curiosity:.12,social:.1},text:'Sat and watched the square go by.'},
  wash:{label:'wash the cups (job)',pay:3,cool:120,needs:{energy:-.08},text:'Washed every cup in the Teacup. Juniper paid me in shells and a wink.'}}},
 {id:'toyshop',name:'Button\'s Toy Box',x:10,z:-4,keeper:'Button the mouse',blurb:'Kites, balls and things that rattle.',parts:[...shop('#f0d06a','#d0567a','#7fd0e8'),P('sphere','#e8564a',[-.8,.25,1.4],[.5,.5,.5]),P('sphere','#4f8fd0',[-1.3,.2,1.2],[.4,.4,.4]),P('box','#e8564a',[1,2.6,0],[.7,.7,.05],[0,0,.78]),...keeper('#b9b2aa','#d8d2cb')],hours:[8,18],does:{
  'buy-kite':{label:'buy a red kite',cost:12,item:'kite',once:true,text:'Bought the red kite from the window. Button tied the string himself.'},
  'buy-ball':{label:'buy a bouncy ball',cost:6,item:'ball',once:true,text:'Bought a ball that bounces higher than me.'},
  'buy-puzzle':{label:'buy a wooden puzzle',cost:9,item:'puzzle',once:true,text:'Bought a wooden puzzle with one piece that looks like a fish.'},
  'buy-whistle':{label:'buy a tin whistle',cost:10,item:'whistle',once:true,text:'Bought a tin whistle. Button covered his ears, kindly.'},
  play:{label:'play with the toys on display',needs:{joy:.18},text:'Wound up every toy on the display table at once.'}}},
 {id:'bookshop',name:'Quill\'s Books',x:14,z:-5,keeper:'Quill the heron',blurb:'Tall shelves, taller owner.',parts:[...shop('#9fb0c9','#3f4f6b','#f3e5bf'),P('box','#b5553c',[-.9,.12,1.3],[.6,.24,.45]),P('box','#4f8f6a',[-.9,.34,1.3],[.55,.2,.42]),P('box','#e3c77a',[-.9,.52,1.3],[.5,.16,.4]),...keeper('#a9b7c4','#dfe6ec',1.8,1.4)],hours:[8,18],does:{
  'buy-book':{label:'buy a book',cost:8,pick:'book',text:'Quill reached the top shelf without stretching and handed me a book.'},
  browse:{label:'browse the shelves',needs:{curiosity:.22,calm:.1},text:'Browsed the shelves and read three first pages.'}}},
 {id:'hatshop',name:'Madame Plume\'s Hats',x:6,z:-11,keeper:'Madame Plume the cockatoo',blurb:'A hat for every mood.',parts:[...shop('#e6c9e0','#7a4f8c','#ffd27a'),P('cylinder','#2d2f3a',[0,2.75,0],[.9,.08,.9]),P('cylinder','#2d2f3a',[0,3.05,0],[.55,.6,.55]),...keeper('#f3ede4','#ffe07a')],hours:[9,17],does:{
  'buy-hat':{label:'buy a hat',cost:10,pick:'hat',text:'Madame Plume circled me twice and chose a hat.'},
  'try-on':{label:'try on hats in the mirror',needs:{joy:.18},text:'Tried on eleven hats. Looked excellent in four.'}}},
 {id:'market',name:'Barnacle\'s Market Stall',x:9,z:-13,keeper:'Old Barnacle the crab',blurb:'Buys what you find, sells what he has.',parts:[P('box','#b89565',[0,.55,0],[2.6,.14,1.2]),P('box','#876c4b',[-1.2,.27,0],[.12,.55,1]),P('box','#876c4b',[1.2,.27,0],[.12,.55,1]),P('box','#e8564a',[-.65,1.7,0],[1.3,.1,1.6],[.25,0,0]),P('box','#f3ede4',[.65,1.7,0],[1.3,.1,1.6],[.25,0,0]),P('cylinder','#876c4b',[-1.25,.9,.6],[.07,1.8,.07]),P('cylinder','#876c4b',[1.25,.9,.6],[.07,1.8,.07]),P('sphere','#dc9578',[-.5,.72,0],[.3,.22,.3]),P('sphere','#7fb0c9',[.3,.72,.1],[.3,.2,.3]),...keeper('#d9674a','#e88a6a',0,-1)],hours:[7,18],does:{
  'sell-fish':{label:'sell a fish',takes:'fish',pay:5,text:'Sold a fish to Old Barnacle, who weighed it twice.'},
  'sell-treasure':{label:'sell a treasure you found',takes:'treasure',text:'Old Barnacle held it up to the light and named a price.'},
  'buy-berries':{label:'buy a punnet of berries',cost:2,item:'berries',text:'Bought berries from the stall.'},
  stack:{label:'stack the crates (job)',pay:4,cool:120,needs:{energy:-.12},text:'Stacked crates for Old Barnacle, sideways, as instructed.'}}},
 {id:'postoffice',name:'Post Office',x:13,z:-13,keeper:'Stamp the pelican',blurb:'Postcards go to Jesse from here.',parts:[...shop('#f3ede4','#c24a3a','#c24a3a'),P('cylinder','#c24a3a',[-1.9,.5,1.2],[.5,1,.5]),P('sphere','#c24a3a',[-1.9,1,1.2],[.5,.3,.5]),...keeper('#f3ede4','#f5d9a0')],hours:[8,17],does:{
  postcard:{label:'send Jesse a postcard (put your words in "text")',cost:3,needsText:true,needs:{social:.3,joy:.1},text:'Wrote a postcard to Jesse and Stamp swallowed it for safekeeping.'},
  sort:{label:'sort the mail (job)',pay:5,cool:180,needs:{energy:-.1,curiosity:.1},text:'Sorted the mail into piles: near, far and mysterious.'}}},
 {id:'garden',name:'Fern\'s Seed Shed',x:-11,z:-5,keeper:'Fern the hedgehog',blurb:'Seeds, soil and a watering can.',parts:[P('box','#cfe8dc',[0,.7,0],[2.6,1.4,1.8]),P('box','#a9d4c0',[0,1.55,0],[2.8,.3,2]),P('box','#4d4b3e',[0,.5,.92],[.55,1,.06]),P('box','#7a5a3c',[-2.2,.12,0],[1.2,.24,1.8]),P('sphere','#5f9f5a',[-2.5,.4,-.5],[.35,.4,.35]),P('sphere','#e86a8a',[-2,.42,.2],[.3,.3,.3]),P('sphere','#ffd27a',[-2.4,.42,.6],[.28,.28,.28]),...keeper('#8a6f55','#c9a98a')],hours:[7,18],does:{
  'buy-seeds':{label:'buy a packet of flower seeds',cost:4,item:'seeds',text:'Fern counted out seeds into a paper twist.'},
  water:{label:'water the seedlings',needs:{calm:.25,joy:.05},text:'Watered Fern\'s seedlings, one cupful each.'},
  weed:{label:'pull weeds (job)',pay:3,cool:120,needs:{energy:-.1,calm:.1},text:'Pulled weeds for Fern and was paid in shells.'}}},
 {id:'hotspring',name:'Steaming Pool',x:-15,z:7,keeper:null,blurb:'A warm pool among the rocks.',parts:[P('sphere','#9fd8e0',[0,.08,0],[3,.14,2.4]),P('sphere','#7f8a86',[-1.6,.25,-.6],[.9,.6,.8]),P('sphere','#8f9a96',[1.5,.22,.5],[.8,.5,.9]),P('sphere','#7f8a86',[.3,.2,-1.3],[.7,.45,.6]),P('sphere','#ffffff',[-.3,1,.2],[.4,.4,.4]),P('sphere','#ffffff',[.4,1.5,-.2],[.3,.3,.3])],does:{
  soak:{label:'soak in the warm water',needs:{energy:.4,calm:.45},text:'Soaked in the Steaming Pool until my feathers went fluffy.'},
  skim:{label:'skim stones on the pool',needs:{joy:.2},text:'Skimmed a flat stone four hops across the pool.'}}},
 {id:'beach',name:'Long Beach',x:2,z:21,keeper:null,blurb:'Sand, shallows and buried things.',parts:[P('sphere','#f0dcae',[0,.04,0],[7,.1,3.2]),P('cylinder','#876c4b',[-2,.9,-.5],[.07,1.8,.07]),P('cone','#e8564a',[-2,1.75,-.5],[2,.6,2]),P('sphere','#f3ede4',[1.5,.25,.3],[.5,.5,.5]),P('box','#e3c77a',[2.6,.25,-.6],[.7,.5,.7]),P('cone','#e3c77a',[2.6,.7,-.6],[.5,.4,.5])],does:{
  swim:{label:'paddle in the shallows',needs:{joy:.3,energy:-.1,calm:.1},text:'Paddled in the shallows and chased my own ripples.'},
  dig:{label:'dig for buried treasure',cool:30,find:[['seaglass',.3],['driftwood',.22],['oldcoin',.12],['pearl',.05]],needs:{curiosity:.15,energy:-.05},text:'Dug a hole in the sand'},
  sandcastle:{label:'build a sandcastle',needs:{joy:.25,calm:.1},text:'Built a sandcastle with a moat. The moat won.'},
  bask:{label:'lie in the sun',hours:[8,18],needs:{calm:.3,energy:.15},text:'Lay on the warm sand doing nothing at all, on purpose.'}}},
 {id:'jetty',name:'The Old Jetty',x:10,z:21,keeper:'Captain Brine the cormorant',blurb:'Fishing, boats and nets.',parts:[P('box','#8a6f55',[0,.25,-2],[1.3,.12,6]),P('cylinder','#6b5540',[-.6,0,0],[.16,1.2,.16]),P('cylinder','#6b5540',[.6,0,0],[.16,1.2,.16]),P('cylinder','#6b5540',[-.6,0,-4.5],[.16,1.2,.16]),P('cylinder','#6b5540',[.6,0,-4.5],[.16,1.2,.16]),P('box','#4f8fd0',[1.8,-.25,-4.2],[1,.4,2]),P('cylinder','#f3ede4',[1.8,.7,-4.2],[.06,1.6,.06]),P('box','#f3ede4',[2.1,.9,-4.2],[.6,.8,.04]),...keeper('#2d3a3f','#3f5a60',-.2,1.2)],does:{
  fish:{label:'go fishing off the end',cool:20,find:[['fish',.55]],needs:{calm:.2},text:'Dangled a line off the end of the jetty'},
  boats:{label:'watch the boats',needs:{calm:.25,curiosity:.1},text:'Watched a boat get smaller until it was a dot, then nothing.'},
  nets:{label:'help mend the nets (job)',pay:4,cool:120,needs:{energy:-.1,social:.15},text:'Mended nets with Captain Brine, who only speaks in weather.'}}},
 {id:'lighthouse',name:'Lumen\'s Lighthouse',x:-9,z:20,keeper:'Lumen the moth',blurb:'The tallest thing on the island.',parts:[P('cylinder','#f3ede4',[0,2,0],[1.4,4,1.4]),P('cylinder','#c24a3a',[0,1.2,0],[1.45,.6,1.45]),P('cylinder','#c24a3a',[0,2.8,0],[1.42,.6,1.42]),P('cylinder','#3f4f5a',[0,4.2,0],[1.7,.2,1.7]),P('sphere','#ffe07a',[0,4.6,0],[.8,.7,.8]),P('cone','#c24a3a',[0,5.2,0],[1.3,.6,1.3]),P('box','#4d4b3e',[0,.5,.7],[.5,1,.06])],does:{
  climb:{label:'climb to the lamp room',needs:{curiosity:.35,energy:-.12},text:'Climbed all ninety-one steps and saw the whole island at once.'},
  sunset:{label:'watch the sunset from the gallery',hours:[17,20],needs:{joy:.4,calm:.3},text:'Watched the sun go down from the lighthouse gallery with Lumen.'},
  polish:{label:'polish the great lamp (job)',pay:5,cool:180,needs:{energy:-.1},text:'Polished the great lamp until I could see myself upside down.'}}},
 {id:'fair',name:'Twirl\'s Fairground',x:18,z:6,keeper:'Twirl the gecko',blurb:'Rides, prizes and candyfloss.',parts:[P('torus','#e8564a',[0,2.6,0],[5,5,2],[-Math.PI/2,0,0]),P('box','#876c4b',[-.9,1.3,0],[.14,2.7,.14],[0,0,-.33]),P('box','#876c4b',[.9,1.3,0],[.14,2.7,.14],[0,0,.33]),P('sphere','#ffd27a',[0,2.6,0],[.4,.4,.4]),P('cone','#e86a8a',[3.4,1.2,1],[2.4,1.4,2.4]),P('cylinder','#f3ede4',[3.4,.4,1],[2,.8,2]),P('sphere','#f7b6d0',[-2.6,.9,1.4],[.6,.6,.6]),P('cylinder','#f3ede4',[-2.6,.3,1.4],[.06,.7,.06]),...keeper('#7fbf6a','#a8d890',1.2,1.8)],hours:[10,21],does:{
  wheel:{label:'ride the big wheel',cost:4,needs:{joy:.5,curiosity:.15},text:'Rode the big wheel and stopped at the very top for a whole minute.'},
  swings:{label:'ride the swing boats',cost:3,needs:{joy:.4,calm:-.1},text:'Rode the swing boats until the horizon tilted.'},
  ringtoss:{label:'play ring toss for a prize',cost:2,find:[['plushfish',.3]],needs:{joy:.15},text:'Threw three rings at the ring toss'},
  candyfloss:{label:'buy candyfloss',cost:3,item:'candyfloss',text:'Twirl spun a cloud of candyfloss bigger than my head.'}}},
 {id:'bandstand',name:'The Bandstand',x:15,z:13,keeper:'Maestro Reed the frog',blurb:'Music most afternoons.',parts:[P('cylinder','#e6dcc8',[0,.2,0],[3.4,.4,3.4]),P('cylinder','#f3ede4',[-1.3,1.2,-1.3],[.12,1.7,.12]),P('cylinder','#f3ede4',[1.3,1.2,-1.3],[.12,1.7,.12]),P('cylinder','#f3ede4',[-1.3,1.2,1.3],[.12,1.7,.12]),P('cylinder','#f3ede4',[1.3,1.2,1.3],[.12,1.7,.12]),P('cone','#4f8f8a',[0,2.6,0],[4.2,1.2,4.2]),...keeper('#5f9f5a','#8ac27a',0,0)],does:{
  dance:{label:'dance on the boards',needs:{joy:.3,energy:-.15},text:'Danced on the bandstand boards with nobody watching, then somebody watching.'},
  busk:{label:'busk for shells (job)',busk:true,cool:90,needs:{joy:.15,social:.2},text:'Busked at the bandstand'},
  listen:{label:'listen to Maestro Reed',needs:{calm:.25,joy:.1},text:'Listened to Maestro Reed play one long low note.'}}},
 {id:'kitehill',name:'Windy Hill',x:-4,z:-19,keeper:null,blurb:'The best wind on the island.',parts:[P('sphere','#b9cf82',[0,.3,0],[6,1.6,5]),P('sphere','#c9dc92',[.8,.9,.3],[3,1.2,2.6]),P('box','#e8564a',[1.5,4.2,.5],[.9,.9,.05],[0,0,.78]),P('cylinder','#f3ede4',[1.15,2.8,.4],[.03,2.8,.03],[0,0,-.25])],does:{
  'fly-kite':{label:'fly your kite (needs a kite)',has:'kite',needs:{joy:.5,calm:.15},text:'Flew the red kite so high the string hummed.'},
  roll:{label:'roll down the hill',needs:{joy:.3,energy:-.08},text:'Rolled all the way down Windy Hill and arrived dizzy.'},
  clouds:{label:'lie back and watch clouds',hours:[6,19],needs:{calm:.3,curiosity:.1},text:'Watched clouds from the hill. One was definitely a teapot.'}}},
 {id:'observatory',name:'Nova\'s Observatory',x:-13,z:-15,keeper:'Nova the bat',blurb:'A telescope and a patient bat.',parts:[P('cylinder','#d8dde2',[0,.9,0],[2.4,1.8,2.4]),P('sphere','#aab4c0',[0,1.8,0],[2.4,2,2.4]),P('cylinder','#3f4f5a',[.5,2.9,.3],[.3,1.6,.3],[.6,0,-.5]),P('box','#4d4b3e',[0,.5,1.2],[.5,1,.06]),...keeper('#4a4458','#6a6480',1.7,1.3)],does:{
  stargaze:{label:'look at the stars',hours:[19,24],needs:{curiosity:.5,calm:.2},text:'Looked through the telescope with Nova and found a star with no name yet.'},
  telescope:{label:'look at the island through the telescope',hours:[6,19],needs:{curiosity:.25},text:'Turned the telescope on my own nest. It looked very small and very mine.'}}},
 {id:'library',name:'Mrs Inkwell\'s Library',x:5,z:-18,keeper:'Mrs Inkwell the wren',blurb:'Quiet, free, and full.',parts:[P('box','#d9cdb8',[0,.9,0],[3.6,1.8,2.2]),P('box','#8a6f55',[0,1.95,0],[3.9,.3,2.5]),P('cylinder','#f3ede4',[-1.2,.9,1.25],[.22,1.8,.22]),P('cylinder','#f3ede4',[1.2,.9,1.25],[.22,1.8,.22]),P('box','#4d4b3e',[0,.6,1.12],[.6,1.2,.06]),...keeper('#8a6f55','#b89a7a',2.4,1.3)],hours:[8,19],does:{
  read:{label:'read something new',topic:true,needs:{curiosity:.35,calm:.1},text:'Read at the library about'},
  story:{label:'join story hour',needs:{social:.3,joy:.15},text:'Sat cross-legged at story hour. Mrs Inkwell does all the voices.'}}},
];
export const PLACES=[...LAYOUT.map(p=>({...p,region:'island',x:p.x*SPREAD,z:p.z*SPREAD})),...CITY_PLACES];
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
Object.assign(FOLK,CITY_FOLK);
// Places Pip founds himself live in his saved world (s.own, see growth.js). bind() puts the ones from this world on the
// end of the shared lists, so shops, keepers, walking and the app treat them exactly like the rest of the town.
export const BASE={places:PLACES.length,items:Object.keys(ITEMS),folk:Object.keys(FOLK)};
const PEGS=[P('box','#c9a06a',[-1.4,.4,-1],[.12,.8,.12]),P('box','#c9a06a',[1.4,.4,-1],[.12,.8,.12]),P('box','#c9a06a',[-1.4,.4,1],[.12,.8,.12]),P('box','#c9a06a',[1.4,.4,1],[.12,.8,.12]),P('box','#e8d9a8',[0,.7,1],[2.8,.04,.04]),P('box','#e8d9a8',[0,.7,-1],[2.8,.04,.04]),P('box','#a57b4c',[.4,.15,.1],[1.2,.3,.6])];
export const STAGES=3;
export function bind(s){
 PLACES.length=BASE.places;for(const k of Object.keys(ITEMS))if(!BASE.items.includes(k))delete ITEMS[k];for(const k of Object.keys(FOLK))if(!BASE.folk.includes(k))delete FOLK[k];
 Object.assign(ITEMS,s.goods||{},s.madeItems||{});
 for(const o of s.own||[]){const done=o.stage>=STAGES;PLACES.push(done?{...o,keeper:o.keeper?o.keeper.name+' the '+o.keeper.animal:null,parts:[...o.parts,...(o.keeper?keeper(o.keeper.body,o.keeper.head,2.1,1.8):[])]}:{...o,blurb:'Pip is still building this.',keeper:null,hours:undefined,parts:[...PEGS,...o.parts.slice(0,Math.ceil(o.parts.length*o.stage/STAGES))],does:{work:{label:'work on '+o.name,cool:35,needs:{energy:-.1,joy:.2,calm:.05},text:'Worked on '+o.name+'.'}}});
  if(done&&o.keeper)FOLK[o.id]={name:o.keeper.name,who:o.keeper.who};}
 for(const m of s.mates||[])FOLK[m.id]={name:m.name,who:'a '+m.kind+' who lives on the island. '+m.who,mate:true}; // other birds (mates.js): creatures, not keepers, and they have no shop
}
export const regionOf=pos=>inCity(pos)?'city':'island';
// Land he raises from the sea: round capes joined to the main island (s.terrain.capes). Never on the south side, where the jetty is.
export const onIsland=(s,x,z,pad=.3)=>Math.hypot(x,z)<=s.terrain.radius-pad||(s.terrain.capes||[]).some(c=>Math.hypot(x-c.x,z-c.z)<=c.r-pad);
export const onLand=(s,x,z)=>inCity({z})?Math.abs(x-CITY.x)<=CITY.block*CITY.half+4&&Math.abs(z-CITY.z)<=CITY.block*CITY.half+16:onIsland(s,x,z);
// The way there: along the streets in the city, through the neck of a cape on the island, straight across everywhere else.
export function route(s,a,b){
 if(inCity(a)!==inCity(b))return [b];
 if(inCity(a)){const B=CITY.block,cell=p=>({x:CITY.x+(Math.floor((p.x-CITY.x)/B)+.5)*B,z:CITY.z+(Math.floor((p.z-CITY.z)/B)+.5)*B}),ca=cell(a),cb=cell(b);if(ca.x===cb.x&&ca.z===cb.z)return [b];const za=ca.z+B/2,zb=cb.z+B/2,vx=b.x>a.x||b.x===a.x&&a.x<CITY.x?ca.x+B/2:ca.x-B/2;
  return [{x:a.x,z:za},...(za===zb?[]:[{x:vx,z:za},{x:vx,z:zb}]),{x:b.x,z:zb},b].filter((p,i,l)=>{const q=i?l[i-1]:a;return Math.hypot(p.x-q.x,p.z-q.z)>.05;});}
 const cape=p=>Math.hypot(p.x,p.z)>s.terrain.radius-1?(s.terrain.capes||[]).findIndex(c=>Math.hypot(p.x-c.x,p.z-c.z)<=c.r):-1,ca=cape(a),cb=cape(b),neck=i=>{const c=s.terrain.capes[i],r=Math.hypot(c.x,c.z),k=(s.terrain.radius-4)/r;return {x:c.x*k,z:c.z*k};};
 return ca===cb?[b]:[...(ca>=0?[neck(ca)]:[]),...(cb>=0?[neck(cb)]:[]),b];
}
export const pathLength=(a,path)=>{let d=0,q=a;for(const p of path){d+=Math.hypot(p.x-q.x,p.z-q.z);q=p;}return d;};
export function along(t,f){const path=t.path||[t.to],L=pathLength(t.from,path);let left=L*f,q=t.from;for(const p of path){const d=Math.hypot(p.x-q.x,p.z-q.z);if(left<=d&&d>0){const k=left/d;return {x:q.x+(p.x-q.x)*k,z:q.z+(p.z-q.z)*k};}left-=d;q=p;}return {x:t.to.x,z:t.to.z};}
export const placeById=id=>PLACES.find(p=>p.id===id);
export const nearest=(pos)=>{let best=null,d=1e9;for(const p of PLACES){const q=Math.hypot(p.x-pos.x,p.z-pos.z);if(q<d){d=q;best=p;}}return {place:best,dist:d};};
// where he stands to use a place: just in front of its door
export const doorOf=p=>{const r=Math.hypot(p.x,p.z),k=p.house==='mansion'?7.5:5.2;if(p.region==='city')return {x:p.x,z:p.z+6};return p.id==='home'?{x:p.x,z:p.z+1}:{x:p.x*(1-k/Math.max(k,r)),z:p.z*(1-k/Math.max(k,r))};};
export const isAt=(s,p)=>Math.hypot(p.x-s.position.x,p.z-s.position.z)<NEAR+(p.house==='mansion'?2.5:0);
const open=(hours,h)=>!hours||(h>=hours[0]&&h<hours[1]);
export function bagAdd(s,id){const it=s.bag.find(b=>b.id===id);if(it)it.n++;else s.bag.push({id,n:1});}
export function bagTake(s,id){const it=s.bag.find(b=>b.id===id);if(!it)return false;if(--it.n<=0)s.bag=s.bag.filter(b=>b.id!==id);return true;}
export const bagHas=(s,id)=>s.bag.some(b=>b.id===id);
// What he could do at a place right now, as short lines for his eyes.
export function menu(p,hour){if(!open(p.hours,hour))return ['closed now (open '+p.hours[0]+':00-'+p.hours[1]+':00)'];return Object.entries(p.does).map(([id,a])=>id+': '+a.label+(a.cost?' ['+a.cost+' shells]':'')+(a.pay?' [earns '+a.pay+']':'')+(a.hours&&!open(a.hours,hour)?' [only '+a.hours[0]+':00-'+a.hours[1]+':00]':''));}
// Do one thing at a place. Throws (changing nothing) if it cannot be done; returns the sentence for his memory.
// The same thing should not read the same way every time. Each activity has its own line, plus fresh ones written for him
// now and then (s.lines, see freshPrompt in life.js); they take turns.
export const plainLine=a=>!a.find&&!a.busk&&!a.topic&&!a.needsText&&!a.pick&&/[.!?]$/.test(a.text||'');
export function pickLine(s,key,a){const more=s.lines?.[key];if(!more?.list?.length||!plainLine(a))return a.text;const all=[a.text,...more.list.map(x=>x.t)];more.i=((more.i??0)+1)%all.length;return all[more.i];}
export function doActivity(s,placeId,what,opts={}){
 const now=opts.now||Date.now(),hour=opts.hour??12,rng=opts.rng||Math.random,p=placeById(placeId);if(!p)throw Error('No such place. Places: '+PLACES.map(x=>x.id).join(', '));
 const a=p.does[what];if(!a)throw Error('At '+p.name+' you can: '+Object.keys(p.does).join(', '));
 if(!open(p.hours,hour))throw Error(p.name+' is closed now (open '+p.hours[0]+':00-'+p.hours[1]+':00)');
 if(a.hours&&!open(a.hours,hour))throw Error('That is only possible '+a.hours[0]+':00-'+a.hours[1]+':00');
 const key=placeId+'.'+what;if(a.cool&&s.cool[key]&&now-s.cool[key]<a.cool*60000)throw Error('Already did that recently; try again in '+Math.ceil((a.cool*60000-(now-s.cool[key]))/60000)+' min');
 const cost=costOf(s,p,a),wage=wageOf(s,p,a);if(cost&&s.shells<cost)throw Error('That costs '+cost+' shells today and you have '+Math.floor(s.shells)+'. Earn some with a job, trade, or sell something');
 if(a.pay&&!a.takes&&!wage)throw Error(p.name+' cannot afford to pay anyone today');
 if(a.has&&!bagHas(s,a.has))throw Error('You need a '+ITEMS[a.has].name+' for that (the toy shop sells one)');
 if(a.once&&bagHas(s,a.item))throw Error('You already own a '+ITEMS[a.item].name);
 if(a.needsText&&!(typeof opts.text==='string'&&opts.text.trim().length>0&&opts.text.length<=240))throw Error('Put what you want to write in "text" (1-240 characters)');
 let pick=null,takes=null;
 if(a.pick){const pool=(a.pick==='book'?BOOKS:HATS).filter(id=>!bagHas(s,id));if(!pool.length)throw Error('You already own every one they sell');pick=pool[Math.floor(rng()*pool.length)];}
 if(a.takes){takes=a.takes==='treasure'?(s.bag.find(b=>ITEMS[b.id]?.kind==='treasure')||{}).id:a.takes;if(!takes||!bagHas(s,takes))throw Error(a.takes==='treasure'?'You have no treasure to sell. Dig at the beach':'You have no '+ITEMS[a.takes].name+' to sell');}
 // ---- from here nothing can fail ----
 let line=pickLine(s,key,a),earned=0;
 if(cost){spend(s,p,a,cost,a.label.replace(/^./,c=>c.toUpperCase())+', '+p.name,now);line+=cost>=a.cost*1.4?' It was '+cost+' shells, which is robbery.':' '+cost+(cost===1?' shell.':' shells.');}
 if(wage)earned=earn(s,p,wage,'Wages, '+p.name,now);
 if(takes){bagTake(s,takes);earned=sellItem(s,p,takes,now);line+=' '+earned+' shells for the '+ITEMS[takes].name+'.';}
 if(a.busk){earned=earn(s,p,2+Math.floor(rng()*5)+(bagHas(s,'whistle')?3:0)+Math.floor((opts.skill||0)/2)+(p.region==='city'?3:0),'Busking, '+p.name,now,'house:'+p.region);line+=(bagHas(s,'whistle')?' with my tin whistle':' by whistling through my beak')+' and earned '+earned+' shells.';}
 if(a.item)bagAdd(s,a.item);
 if(pick){bagAdd(s,pick);line+=' It is '+ITEMS[pick].name.replace('book: ','"')+(ITEMS[pick].kind==='book'?'".':'.');}
 if(a.find){const roll=rng();let acc=0,got=null;for(const [id,chance] of a.find){acc+=chance*(1+.06*(opts.skill||0));if(roll<acc){got=id;break;}}if(got){bagAdd(s,got);line+=' and found a '+ITEMS[got].name+'!';}else line+=' and found nothing this time.';}
 if(a.topic)line+=' '+TOPICS[Math.floor(rng()*TOPICS.length)]+'.';
 if(a.needsText){s.chat.push({id:'c'+(++s.seq),from:'pip',text:opts.text.trim(),at:now,postcard:true});s.chat=s.chat.slice(-200);}
 for(const [k,v] of Object.entries(a.needs||{}))if(typeof s.needs[k]==='number')s.needs[k]=clip(s.needs[k]+v,0,1);
 if(a.cool)s.cool[key]=now;s.visits[placeId]=(s.visits[placeId]||0)+1;s.lastPlace=placeId;
 return line;
}
// Use something from his bag.
export function useItem(s,id,opts={}){
 const it=ITEMS[id];if(!it||!bagHas(s,id))throw Error('You are not carrying that. Your bag: '+(s.bag.map(b=>b.id).join(', ')||'empty'));
 const add=o=>{for(const k of ['food','joy','calm','curiosity'])if(o[k])s.needs[k]=clip(s.needs[k]+o[k],0,1);};
 if(it.made&&it.kind==='toy'){add(it);return it.text;}
 if(it.kind==='food'){bagTake(s,id);add(it);return 'Ate the '+it.name+'.';}
 if(it.kind==='hat'){s.wearing=s.wearing===id?null:id;s.needs.joy=clip(s.needs.joy+.1,0,1);return s.wearing?'Put on the '+it.name+'.':'Took off the '+it.name+'.';}
 if(it.kind==='book'){add(it);s.read[id]=(s.read[id]||0)+1;return 'Read a chapter of '+it.name.replace('book: ','"')+'".';}
 if(it.kind==='toy'){if(id==='kite')throw Error('A kite needs wind: fly it on Windy Hill (do kitehill fly-kite)');add(it);return 'Played with the '+it.name+'.';}
 if(it.kind==='seed'){if(typeof opts.plant!=='function')throw Error('Cannot plant here');opts.plant();bagTake(s,id);s.needs.joy=clip(s.needs.joy+.15,0,1);return 'Planted flower seeds right here.';}
 if(it.kind==='deed')throw Error('The '+it.name+' is not a thing you take out of a bag');
 throw Error('A '+it.name+' is for selling at the market or giving to Jesse');
}
