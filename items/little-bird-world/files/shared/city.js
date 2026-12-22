// Port Meridian, the mainland city (2026-12-22, Jesse: "give him a boat to go to the mainland where it's a huge city he can explore").
// Same shape of data as the island's places in town.js. It sits far out to sea in the same coordinates: a grid of streets,
// one place to a block, and tower blocks in between (drawn by app/public/scene.js from CITY).
const P=(shape,color,position,scale,rotation)=>({shape,color,position,scale,rotation:rotation||[0,0,0]});
export const CITY={x:0,z:430,block:24,half:4,name:'Port Meridian'}; // streets every 24, blocks from -4 to 3 each way
export const inCity=p=>p.z>200;
export const JETTY_END={x:20,z:56},QUAY={x:12,z:322};
const block=(i,j)=>({x:CITY.x+(i+.5)*CITY.block,z:CITY.z+(j+.5)*CITY.block});
const hall=(wall,roof,sign,w=3.4,h=2.4,d=2.4)=>[P('box',wall,[0,h/2,0],[w,h,d]),P('box',roof,[0,h+.12,0],[w+.3,.24,d+.3]),P('box','#33383f',[0,.6,d/2+.01],[.8,1.2,.06]),P('box',sign,[0,h-.35,d/2+.05],[w*.7,.42,.1]),P('box','#ffe9a8',[-w/2+.55,1.1,d/2+.02],[.6,.7,.05]),P('box','#ffe9a8',[w/2-.55,1.1,d/2+.02],[.6,.7,.05])];
const cols=(c,w,h,d)=>[-.4,-.14,.14,.4].map(k=>P('cylinder',c,[k*w,h/2,d],[.24,h,.24]));
const folk=(body,head,x=2.3,z=1.9)=>[P('sphere',body,[x,.32,z],[.5,.6,.5]),P('sphere',head,[x,.74,z+.05],[.36,.34,.36])];
const L=[
 {id:'quay',at:[0,-4],name:'Ferry Quay',keeper:'Bollard the gull',blurb:'Where his boat ties up. Cranes, crates and shouting.',parts:[P('box','#6d7780',[0,.1,0],[7,.2,4]),P('cylinder','#e0a030',[-2.4,2.4,-.6],[.25,4.8,.25]),P('box','#e0a030',[-1.1,4.7,-.6],[3.6,.22,.22]),P('box','#c24a3a',[.9,.5,-.7],[1.1,.8,.8]),P('box','#4f8fd0',[2.1,.5,-.7],[1.1,.8,.8]),P('box','#5f9f5a',[1.5,1.3,-.7],[1.1,.8,.8]),...folk('#e9eef0','#ffffff')],does:{
  ships:{label:'watch the big ships',needs:{curiosity:.25,calm:.1},text:'Watched a container ship as long as the island slide past.'},
  unload:{label:'unload crates (job)',pay:9,cool:150,needs:{energy:-.18},text:'Unloaded crates at the quay while Bollard shouted numbers.'}}},
 {id:'flats',at:[2,-3],name:'Kittiwake Flats',keeper:'Mrs Grebe the grebe',blurb:'One small room, eighth floor, if he pays the rent.',parts:[...hall('#c98f72','#7a4a3c','#f3e5bf',3,6.4,2.6),...[1.9,3,4.1,5.2].flatMap(y=>[-.9,0,.9].map(x=>P('box','#ffe07a',[x,y,1.33],[.5,.55,.05]))),...folk('#7a5a6a','#d8b0a0')],does:{
  nap:{label:'lie on the bed and listen to the traffic',needs:{energy:.35,calm:.1},text:'Lay on a bed eight floors up listening to the trams.'},
  roof:{label:'sit on the roof',needs:{calm:.25,joy:.1},text:'Sat on the roof of the Kittiwake Flats among the aerials.'}}},
 {id:'bank',at:[-1,-2],name:'Cormorant Savings Bank',keeper:'Mr Ledger the cormorant',blurb:'Savings, loans and a very quiet carpet.',hours:[9,17],parts:[...hall('#d9d4c4','#a89f88','#2f5d50',4.2,2.8,2.4),...cols('#efe9da',4,2.6,1.6),...folk('#26323a','#3d4f58')],does:{
  queue:{label:'stand in the queue and look rich',needs:{calm:.12,curiosity:.08},text:'Stood in the bank queue looking like a bird with investments.'}}},
 {id:'grandmarket',at:[1,-2],name:'The Grand Market',keeper:'Saffron the parrot',blurb:'Forty stalls under one iron roof. Goods come in by the crate.',hours:[6,19],parts:[P('box','#3f6f68',[0,2.6,0],[6,.2,4]),P('cone','#4f8f86',[0,3.2,0],[7,1.1,5]),...[-2.6,2.6].flatMap(x=>[-1.6,1.6].map(z=>P('cylinder','#2f5550',[x,1.3,z],[.18,2.6,.18]))),P('box','#e8564a',[-1.6,.5,.6],[1.4,.9,.9]),P('box','#ffd27a',[.1,.5,.6],[1.4,.9,.9]),P('box','#7fbf6a',[1.7,.5,.6],[1.4,.9,.9]),...folk('#e8803a','#46b06a',2.9,2)],does:{
  'buy-dumplings':{label:'buy a bag of dumplings',cost:4,item:'dumplings',text:'Saffron filled a bag with dumplings and refused to say what was in them.'},
  wander:{label:'wander the stalls',needs:{curiosity:.28,joy:.08},text:'Walked every aisle of the Grand Market and touched things he was told not to.'},
  haul:{label:'haul sacks (job)',pay:7,cool:120,needs:{energy:-.15},text:'Hauled sacks at the Grand Market from one end to the other end and back.'}}},
 {id:'museum',at:[-3,-2],name:'Museum of Everything',keeper:'Dr Ibis the ibis',blurb:'Bones, clocks, one whale.',hours:[9,18],parts:[...hall('#d8cbb0','#9c8a66','#7a4f8c',4.6,3,2.8),...cols('#efe4cc',4.4,2.8,1.8),P('cone','#c9b98f',[0,3.7,.2],[5,1.1,3]),...folk('#f3f0e8','#2a2a2a')],does:{
  whale:{label:'stand under the whale',cost:3,needs:{curiosity:.4,calm:.1},text:'Stood under the whale skeleton until he felt the correct size.'},
  clocks:{label:'visit the clock room',cost:3,needs:{curiosity:.35},text:'Went to the clock room. Ninety clocks and no two agree.'}}},
 {id:'gallery',at:[-2,-1],name:'The White Gallery',keeper:'Vesper the peacock',blurb:'Very white. Buys drawings if Vesper is in the mood.',hours:[10,19],parts:[...hall('#f6f6f4','#dcdcd8','#22252a',4,2.6,2.6),P('torus','#e8564a',[-2.7,1,1.6],[2,2,2],[-1.57,0,0]),...folk('#2f6fb0','#3fb0a0')],does:{
  look:{label:'look at the paintings',needs:{curiosity:.25,calm:.12},text:'Looked at a painting of a line for eleven minutes. Has views.'}}},
 {id:'concert',at:[2,0],name:'Meridian Concert Hall',keeper:'Madame Nocturne the nightingale',blurb:'Two thousand seats and a chandelier.',hours:[12,23],parts:[P('sphere','#e9e4da',[0,1.2,0],[5.4,4.4,4]),P('sphere','#d8d0c0',[1.6,1,.6],[3.4,3.2,3]),P('box','#33383f',[0,.7,1.95],[1.2,1.4,.2]),P('box','#ffe9a8',[0,1.7,1.95],[2.4,.4,.1]),...folk('#7a5540','#a07050')],does:{
  concert:{label:'hear the orchestra',hours:[17,23],cost:8,needs:{joy:.4,calm:.3},text:'Sat in the very top row while forty creatures played at once.'},
  rehearsal:{label:'sneak into a rehearsal',hours:[12,17],needs:{curiosity:.2,joy:.12},text:'Sneaked into a rehearsal. The oboe is having a difficult week.'}}},
 {id:'press',at:[-1,0],name:'The Daily Gull',keeper:'Inkblot the starling',blurb:'The city paper. Pays for words that fit.',hours:[7,22],parts:[...hall('#8f3f36','#5a2822','#f3ede4',3.6,3.6,2.4),P('box','#f3ede4',[-2.4,.4,1.5],[.7,.8,.5]),...folk('#2b2f44','#4a4f70')],does:{
  paper:{label:'read the paper',cost:1,needs:{curiosity:.25},text:'Read the Daily Gull from back to front, starting with the arguments.'},
  sell:{label:'sell papers on the corner (job)',pay:6,cool:120,needs:{energy:-.1,social:.15},text:'Sold papers on the corner by shouting headlines he had improved.'}}},
 {id:'university',at:[-4,0],name:'Meridian University',keeper:'Professor Auk the auk',blurb:'Lectures are free if you look like you belong.',hours:[8,18],parts:[...hall('#b0705a','#6a3f34','#e3c77a',4.4,2.6,2.6),P('box','#b0705a',[0,3.6,0],[1.1,2.2,1.1]),P('cone','#6a3f34',[0,5.2,0],[1.6,1.2,1.6]),P('sphere','#f3ede4',[0,4,.56],[.6,.6,.1]),...folk('#23282e','#f3f0e8')],does:{
  lecture:{label:'sit in on a lecture',needs:{curiosity:.35,energy:-.05},text:'Sat in on a lecture and nodded in the right places, mostly.'},
  argue:{label:'argue with students on the steps',needs:{social:.25,joy:.1},text:'Argued with students on the steps and won by staying longest.'}}},
 {id:'archive',at:[-3,1],name:'The Great Library',keeper:'Dewey the moth',blurb:'Nine floors. Nobody has been to the ninth.',hours:[8,21],parts:[...hall('#cfc3a4','#8a7a56','#3f4f6b',5,3.4,2.8),...cols('#efe4cc',4.6,3.2,1.8),...folk('#b8a888','#d8ccb0',2.8,2)],does:{
  stacks:{label:'get lost in the stacks',needs:{curiosity:.35,calm:.15},text:'Got lost on the sixth floor among books about doors.'}}},
 {id:'cinema',at:[0,1],name:'The Lantern Picture House',keeper:'Reel the bat',blurb:'Two screens, one of them working.',hours:[11,24],parts:[...hall('#7a2f3f','#4a1a26','#ffe07a',3.8,3.2,2.6),P('box','#ffe07a',[0,2.1,1.7],[3.4,.5,.9]),P('box','#e8564a',[0,4.4,.6],[.5,2,.5]),...folk('#3a3444','#5a5068')],does:{
  film:{label:'see a film',cost:6,needs:{joy:.4,curiosity:.2},text:'Saw a film about a submarine and held his breath for most of it.'},
  posters:{label:'study the posters',needs:{curiosity:.12},text:'Studied the posters and worked out every ending from the outside.'}}},
 {id:'noodles',at:[1,0],name:'Pepper\'s Noodle Bar',keeper:'Pepper the raccoon',blurb:'Six stools, steam, open late.',hours:[11,24],parts:[P('box','#c9402f',[0,.9,0],[3,1.8,1.8]),P('box','#7a241a',[0,1.95,.2],[3.5,.2,2.4]),P('sphere','#ffe07a',[-1.3,1.6,1.4],[.4,.5,.4]),P('sphere','#ffe07a',[1.3,1.6,1.4],[.4,.5,.4]),P('box','#e3c77a',[0,.7,1.1],[2.6,.12,.5]),...folk('#6a6a70','#3a3a40',2.1,1.4)],does:{
  bowl:{label:'eat a bowl of noodles',cost:6,needs:{food:.75,joy:.15,social:.08},text:'Ate noodles on a stool at Pepper\'s. Burned his beak. Went back in.'},
  dishes:{label:'do the dishes (job)',pay:7,cool:150,needs:{energy:-.12},text:'Washed a hundred bowls at Pepper\'s and was only told off twice.'}}},
 {id:'skytower',at:[0,-1],name:'Meridian Tower',keeper:'Otis the swift',blurb:'The tallest building there is. The lift hums.',hours:[9,23],parts:[P('box','#7f9fb8',[0,7,0],[3,14,3]),P('box','#9fc0d6',[0,16,0],[2.2,4,2.2]),P('cylinder','#d8dde2',[0,20,0],[.3,5,.3]),P('sphere','#ffe07a',[0,22.6,0],[.6,.6,.6]),P('box','#ffe9a8',[0,.8,1.52],[1.6,1.6,.06]),...folk('#3a3f48','#5a606c')],does:{
  up:{label:'ride the lift to the top',cost:5,needs:{curiosity:.45,joy:.25},text:'Rode the lift to the top of the tower and looked for his island. It was there. Very small.'}}},
 {id:'maker',at:[3,-1],name:'Rivet\'s Workshop',keeper:'Rivet the rat',blurb:'Cogs, springs and opinions about both.',hours:[8,20],parts:[P('box','#6a7078',[0,1.1,0],[4,2.2,2.8]),P('box','#e0a030',[0,2.35,0],[4.3,.3,3]),P('torus','#c0c6cc',[-1,1.5,1.5],[1.4,1.4,1.4],[-1.57,0,0]),P('box','#33383f',[1,.8,1.42],[1.4,1.6,.06]),...folk('#8a7a70','#a89a90')],does:{
  tinker:{label:'tinker at the spare bench',needs:{curiosity:.3,joy:.12},text:'Took a clock apart at Rivet\'s spare bench. Got most of it back in.'},
  sweep:{label:'sort the screws (job)',pay:8,cool:150,needs:{energy:-.12,calm:.05},text:'Sorted four thousand screws at Rivet\'s. Found one that is not a screw.'}}},
 {id:'arcade',at:[2,1],name:'Neon Arcade',keeper:'Joy the ferret',blurb:'Loud, dark, sticky, wonderful.',hours:[11,24],parts:[...hall('#3a2a5a','#241a3a','#ff5ea8',3.6,2.4,2.6),P('box','#5ef0cf',[-1.9,1.4,1.3],[.12,2,.12]),P('box','#5ef0cf',[1.9,1.4,1.3],[.12,2,.12]),...folk('#b08a60','#d0b088')],does:{
  play:{label:'play the machines',cost:3,needs:{joy:.4,calm:-.08},text:'Played a machine about a frog crossing a road. Took it personally.'},
  claw:{label:'try the claw machine',cost:2,find:[['plushfish',.18],['snowglobe',.12]],needs:{joy:.15},text:'Had a go on the claw machine'}}},
 {id:'jazz',at:[1,2],name:'The Blue Crow',keeper:'Blue the crow',blurb:'Downstairs. Opens late, shuts later.',hours:[18,24],parts:[...hall('#2a3a5a','#1a2438','#7fd0e8',3,2,2.4),P('box','#7fd0e8',[0,2.9,.6],[1.6,.7,.12]),...folk('#1c2230','#2c3448')],does:{
  listen:{label:'sit at the back and listen',cost:4,needs:{calm:.35,joy:.25,social:.1},text:'Sat at the back of the Blue Crow while Blue played something with no obvious end.'},
  sitin:{label:'sit in with the band (job)',busk:true,cool:240,needs:{joy:.3,social:.2,energy:-.1},text:'Sat in with the band at the Blue Crow'}}},
 {id:'stadium',at:[-4,-2],name:'Harbour Oval',keeper:'Coach Drake the duck',blurb:'Forty thousand seats and strong feelings.',hours:[9,22],parts:[P('torus','#d8dde2',[0,1.1,0],[7,7,6]),P('cylinder','#5fae5a',[0,.15,0],[4.4,.2,4.4]),...[[-3,-3],[3,-3],[-3,3],[3,3]].flatMap(([x,z])=>[P('cylinder','#8f9aa2',[x,2.6,z],[.16,5.2,.16]),P('box','#fff1c4',[x,5.3,z],[1,.5,.2])]),...folk('#4a6a3a','#2f7f5a',0,3.4)],does:{
  match:{label:'watch the match',hours:[14,22],cost:6,needs:{joy:.45,social:.25},text:'Watched the match at Harbour Oval and shouted advice nobody took.'},
  train:{label:'run laps with the team',hours:[9,14],needs:{energy:-.2,joy:.2,social:.1},text:'Ran laps with the team. Was lapped by all of them.'}}},
 {id:'station',at:[-2,-3],name:'Grand Central Station',keeper:'Whistle the vole',blurb:'Trains to places he has only heard of.',parts:[P('box','#b89a78',[0,1.4,0],[5.6,2.8,2.6]),P('cylinder','#8fb0b8',[0,2.8,0],[2.6,5.6,2.6],[0,0,1.5708]),P('sphere','#f3ede4',[0,2.2,1.4],[1,1,.12]),P('box','#33383f',[0,.7,1.32],[1.6,1.4,.06]),...folk('#6a5540','#8a7460',2.9,1.9)],does:{
  trains:{label:'watch the trains leave',needs:{curiosity:.25,calm:.12},text:'Watched the 4:15 leave for the mountains without him.'},
  tram:{label:'ride the tram all the way round',cost:2,needs:{joy:.2,curiosity:.2},text:'Rode the number 9 tram in a full circle and got off where he got on.'}}},
 {id:'store',at:[1,-3],name:'Halcyon Department Store',keeper:'Miss Halcyon the kingfisher',blurb:'Five floors. The top one is only lamps.',hours:[9,20],parts:[...hall('#e6dcc8','#b8a888','#2f6f8f',5,4,2.8),...[-1.6,-.5,.6,1.7].map(x=>P('box','#ffe9a8',[x,2.7,1.42],[.7,.8,.05])),...folk('#2f7fc0','#e8803a')],does:{
  'buy-globe':{label:'buy a snow globe of the city',cost:14,item:'snowglobe',once:true,text:'Bought a snow globe with the whole city in it.'},
  'buy-lamp':{label:'buy a small brass lamp',cost:22,item:'lamp',once:true,text:'Bought a small brass lamp from the fifth floor after refusing four.'},
  'buy-scarf':{label:'buy a red scarf',cost:18,item:'hat-scarf',once:true,text:'Bought a red scarf. Miss Halcyon said it was him. It is.'},
  escalator:{label:'ride the escalators',needs:{joy:.2},text:'Rode the escalators up five floors and down five floors, twice.'}}},
 {id:'cityhall',at:[-1,-3],name:'City Hall',keeper:'Mayor Bustard the bustard',blurb:'Steps, flags and forms.',hours:[9,17],parts:[...hall('#dfe3e4','#9aa6ac','#c9a040',4.6,2.8,2.6),...cols('#ffffff',4.4,2.6,1.7),P('sphere','#5f9f8f',[0,3.3,0],[2.4,2.2,2.4]),P('cylinder','#c9a040',[0,4.9,0],[.1,1.2,.1]),...folk('#8a7a5a','#d8ccb0',2.8,2)],does:{
  complain:{label:'file a complaint',needs:{calm:.15,joy:.12},text:'Filed a complaint at City Hall about the pigeons. There is a form for it.'},
  council:{label:'sit in on a council meeting',needs:{curiosity:.22,social:.1},text:'Sat in on a council meeting about a bench. It went to a vote.'}}},
 {id:'gardens',at:[3,1],name:'The Glass Gardens',keeper:'Orchid the lizard',blurb:'A jungle in a glass box.',hours:[7,20],parts:[P('sphere','#bfe8dc',[0,1,0],[6,5,4.4]),P('box','#e9f4f0',[0,.7,2.1],[1.3,1.4,.4]),P('sphere','#5f9f5a',[-3.4,.5,1.2],[1,1.1,1]),P('sphere','#e86a8a',[3.4,.4,1.2],[.8,.8,.8]),...folk('#6fae4a','#9fd06a',2.2,2.6)],does:{
  walk:{label:'walk through the jungle room',needs:{calm:.35,curiosity:.15},text:'Walked through the jungle room and was dripped on by something rare.'}}},
 {id:'laneway',at:[-2,1],name:'Paint Lane',keeper:'Stencil the gecko',blurb:'Every wall painted over every week.',parts:[P('box','#ff7e6b',[-2,1.3,-.4],[.3,2.6,3.4]),P('box','#7fd0e8',[2,1.3,-.4],[.3,2.6,3.4]),P('box','#ffd27a',[-1.84,1.6,-.2],[.05,1.2,1.4]),P('box','#b48ae8',[1.84,1.2,-.6],[.05,1.4,1.2]),P('sphere','#5ef0cf',[1.84,1.9,.5],[.05,.9,.9]),P('box','#33383f',[1,.4,-1.2],[.8,.8,.6]),...folk('#e8803a','#ffb347',0,1.4)],does:{
  walls:{label:'read the walls',needs:{curiosity:.25,joy:.1},text:'Read every wall on Paint Lane. One of them had answered another.'},
  busk:{label:'busk in the lane (job)',busk:true,cool:100,needs:{joy:.15,social:.2},text:'Busked in Paint Lane'}}},
 {id:'bridge',at:[3,-4],name:'The Long Bridge',keeper:null,blurb:'Best place in the city to stand still.',parts:[P('box','#8f9aa2',[0,.7,0],[9,.25,1.6]),P('box','#c24a3a',[-2.6,2.6,0],[.4,5,1.9]),P('box','#c24a3a',[2.6,2.6,0],[.4,5,1.9]),P('box','#c24a3a',[0,3,.8],[5,.08,.08]),P('box','#c24a3a',[0,3,-.8],[5,.08,.08])],does:{
  stand:{label:'stand in the middle and watch the lights',needs:{calm:.35,joy:.1},text:'Stood in the middle of the Long Bridge with everything going past.'}}},
];
export const CITY_PLACES=L.map(({at,...p})=>({...p,region:'city',...block(...at)}));
export const CITY_ITEMS={dumplings:{name:'bag of dumplings',kind:'food',food:.55,joy:.1},snowglobe:{name:'snow globe of the city',kind:'toy',joy:.2,calm:.1},lamp:{name:'small brass lamp',kind:'toy',calm:.25},'hat-scarf':{name:'red scarf',kind:'hat',color:'#d0402f',shape:'scarf'}};
export const CITY_FOLK={
 quay:{name:'Bollard',who:'a gull who runs the ferry quay. Shouts everything, including secrets. Thinks islanders are soft and is kind to them anyway.'},
 flats:{name:'Mrs Grebe',who:'a grebe who lets the rooms at Kittiwake Flats. Knows who came in at what time. Rent first, sympathy second, then soup.'},
 bank:{name:'Mr Ledger',who:'a cormorant who runs the savings bank. Dry, exact, privately fond of anyone who saves. Says interest as though it were a prayer.'},
 grandmarket:{name:'Saffron',who:'a parrot who runs the Grand Market. Knows every price in two towns by breakfast. Flatters buyers, insults sellers.'},
 museum:{name:'Dr Ibis',who:'an ibis who runs the museum. Distinguished on top, caught eating from bins at lunch. Knows a great deal about one whale.'},
 gallery:{name:'Vesper',who:'a peacock who runs the White Gallery. Hard to impress, says interesting as an insult, pays properly for a drawing that means it.'},
 concert:{name:'Madame Nocturne',who:'a nightingale who runs the concert hall. Regal, tired, once famous. Will listen to anybody play for exactly one minute.'},
 press:{name:'Inkblot',who:'a starling who edits the Daily Gull. Always on deadline, repeats other people, hunts for a story in everything you say.'},
 university:{name:'Professor Auk',who:'an auk who teaches at the university. Forgets names, remembers arguments. Delighted to be asked a question nobody has asked.'},
 archive:{name:'Dewey',who:'a moth who keeps the Great Library. Whispers, eats the odd page, knows where everything is except the ninth floor.'},
 cinema:{name:'Reel',who:'a bat who runs the picture house. Tells you the ending. Does not see the problem.'},
 noodles:{name:'Pepper',who:'a raccoon who runs the noodle bar. Up all night, hears everything after midnight, feeds people who are short and pretends it was a mistake.'},
 skytower:{name:'Otis',who:'a swift who runs the lift in Meridian Tower. Has never seen the point of stairs. Philosophical between floors.'},
 maker:{name:'Rivet',who:'a rat who runs the workshop. Brilliant with machines, rude about bad ones. Respects anything that works for an odd reason.'},
 arcade:{name:'Joy',who:'a ferret who runs the arcade. Cannot keep still, bets on everything, bad loser.'},
 jazz:{name:'Blue',who:'a crow who runs the Blue Crow. Says little and means it. Came to the city for one weekend, nine years ago.'},
 stadium:{name:'Coach Drake',who:'a duck who runs the team at Harbour Oval. Everything is a lesson about effort. Has not won since spring.'},
 station:{name:'Whistle',who:'a vole who runs the station. Obsessed with being on time. Has never been on a train.'},
 store:{name:'Miss Halcyon',who:'a kingfisher who runs the department store. Immaculate, quick, tells the truth about how things look on you.'},
 cityhall:{name:'Mayor Bustard',who:'a bustard who is the mayor. Large, slow, loves a ceremony. Actually fixes things if you ask three times.'},
 gardens:{name:'Orchid',who:'a lizard who keeps the Glass Gardens. Slow talker, sun-drunk, protective of a plant that has not flowered in twenty years.'},
 laneway:{name:'Stencil',who:'a gecko who paints Paint Lane at night. Denies it. Has paint on every toe.'},
};
