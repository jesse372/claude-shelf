/* Beer Buddies v2: painted cartoon characters for the "New" TV style.

   Every character is a set of painted frames (buddies/chars/<name>-<frame>.webp, made
   by editing one base painting so the frames line up). Each one has a repertoire of
   actions: frame sequences played with a soft cross-fade, plus smooth motion (walking,
   skating, hops, sway, squash) on every screen refresh. A director keeps them busy:
   wandering to new spots, switching acts with random timing, and now and then doing
   things together (the dancer joins the guitarist, a party moment, a toast).

   Plain ES5 and DOM transforms (GPU-composited) for Fire TV's old Chromium.
     BeerBuddies.start(stageEl, colors, { zone: "floor" | "ledge" })
     BeerBuddies.stop()                                                        */
(function(){
  "use strict";

  var CAST = window.BEER_CAST || {};
  var BASE = (function(){
    var s = document.querySelector('script[src*="characters.js"]');
    return s ? s.getAttribute("src").replace(/characters\.js.*$/, "") : "";
  })() + "buddies/chars/";

  function rnd(a, b){ return a + Math.random() * (b - a); }
  function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function has(c, f){ return !!(CAST[c] && CAST[c].frames[f]); }
  /* frames trickle in after the board starts (Fire TV: decoding ~240 pictures at once stalled it),
     and a move is only picked once all its pictures have arrived */
  var LOADED = {}, LOADQ = [], QP = {}, flying = 0;      /* QP: each queued picture's turn, lowest first */
  function ready(c, f){ return has(c, f) && !!LOADED[c + "-" + f]; }
  function want(c, f, first, turn){
    var k = c + "-" + f, p = first ? -1 : turn == null ? 50 : turn, i; if(!has(c, f) || LOADED[k] === 1 || LOADED[k] === 0) return;
    if(QP[k] != null){ if(QP[k] <= p && !first) return; LOADQ.splice(LOADQ.indexOf(k), 1); }
    QP[k] = p;
    if(first) LOADQ.unshift(k);
    else { for(i = LOADQ.length; i > 0 && QP[LOADQ[i - 1]] > p; i--){} LOADQ.splice(i, 0, k); }
    pumpSoon();
  }
  /* several at once (one at a time left the crew standing still for minutes, Jesse 12-17): six while
     everyone is getting their first few moves, then two, so a Fire TV isn't kept busy in the background */
  var pumpT = null;
  function pumpSoon(){ if(!pumpT) pumpT = setTimeout(function(){ pumpT = null; pump(); }, 0); }
  function pump(){
    while(LOADQ.length && flying < (QP[LOADQ[0]] < 6 ? 6 : 2)) fetchOne(LOADQ.shift());
  }
  function fetchOne(k){
    var i = k.indexOf("-"), im = new Image(), calm = QP[k] >= 6;
    delete QP[k]; LOADED[k] = 0; flying++;               /* 0 = on its way, 1 = here */
    im.onload = im.onerror = function(){ LOADED[k] = 1; setTimeout(function(){ flying--; pump(); }, calm ? 40 : 0); };
    im.src = src(k.slice(0, i), k.slice(i + 1));
  }
  function src(c, f){ return BASE + c + "-" + f + ".webp?v=" + (CAST[c] ? CAST[c].v : 1); }
  function keys(o){ var k, out = []; for(k in o) if(o.hasOwnProperty(k)) out.push(k); return out; }

  /* ------------------------------------------------------------ repertoires ---
     seq: frames in order (looped for the action's duration), fps, travel speed in
     character-heights per second, bob/sway/hop amounts, effects and lines to say.
     shuffle: pick frames at random instead of in order. */
  var WALK = ["walk1", "walk2", "walk3", "walk4"];
  var ACTS = {
    guitar: {
      zone: "floor",
      play: { w: 5, dur: [9, 16], fps: 5, bob: 0.02, sway: 3, fx: "notes",
              seq: ["base", "play2", "base", "play2", "play3", "play2", "base", "play2", "sing", "sing", "play2", "base",
                    "play2", "base", "rock", "rock", "play2", "base", "play2", "play3"],
              say: ["Hit it!", "One more song!", "This one's for the brewers!", "Wonderwall?", "Ale-elujah!"] },
      walk: { w: 3, seq: WALK, fps: 6.5, travel: 0.6, bob: 0.006, cut: true },
      sitfloor: { w: 3, dur: [7, 12], fps: 1.6, seq: ["sitfloor1", "sitfloor2", "sitfloor3", "sitfloor2", "sitfloor1", "sitfloor4"], fx: "notes", bob: 0.004, sway: 2 },
      airjump:  { w: 2, dur: [2.6, 2.6], fps: 3.4, once: true, seq: ["airjump1", "airjump2", "airjump3", "airjump4", "airjump4", "base"], hopOn: "airjump3", hop: 0.3, say: ["ROCK ON!", "Encore!"] },
      burp:     { w: 2, dur: [3.4, 3.4], fps: 2, once: true, seq: ["burp1", "burp2", "burp3", "burp3", "burp4", "base"], say: ["Pardon me!", "Better out than in!"] },
      bow:  { w: 1, dur: [2.6, 2.6], fps: 2.5, once: true, seq: ["base", "bow", "bow", "bow", "base"], say: ["Thank you!", "You've been great!"] }
      , tune:  { w: 3, dur: [3.8, 3.8], fps: 1.5, once: true, seq: ["tune1", "tune2", "tune3", "tune4", "base"], say: ["Bit flat...", "Perfect."] },
      crowd: { w: 2, dur: [3.8, 3.8], fps: 1.4, once: true, seq: ["crowd1", "crowd2", "crowd3", "crowd4", "base"], say: ["Make some noise!", "I can't hear you!"] }
    },
    chef: {
      zone: "floor",
      grill: { w: 6, grill: true, dur: [10, 16], fps: 3.2, fx: "smoke", bob: 0.01, sway: 1.5,
               seq: ["base", "base", "flip1", "flip2", "base", "shimmy", "base", "taste", "hot", "base", "flip1", "flip2", "base"],
               say: ["Snags are on!", "Who wants a snag?", "Burnt is a flavour!", "Nearly done...", "Sausage sizzle!"] },
      wave:  { w: 2, grill: true, dur: [2.4, 3.2], fps: 2, seq: ["wave", "base", "wave"], fx: "smoke", say: ["Oi oi!", "G'day!", "Grab a snag!"] },
      dance: { w: 1, grill: true, dur: [3, 4.5], fps: 3, seq: ["shimmy", "base", "shimmy", "base"], bob: 0.03, sway: 5, fx: "smoke" },
      /* away from the barbecue (it stays where it is) */
      leave: { w: 2, grill: true, special: true },
      walk:  { w: 3, away: true, seq: WALK, fps: 6.5, travel: 0.55, bob: 0.006, cut: true },
      eat:   { w: 3, away: true, dur: [4, 6], fps: 1.6, seq: ["eat1", "eat2", "eat3", "eat2", "eat3", "eat4"], say: ["Mmm, snag!", "Chef's kiss!"] },
      jig:   { w: 2, away: true, dur: [3, 5], fps: 4, seq: ["jig1", "jig2", "jig3", "jig4"], bob: 0.02, sway: 4 },
      stretch: { w: 2, away: true, dur: [3.6, 3.6], fps: 1.3, once: true, seq: ["stretch1", "stretch2", "stretch3", "stretch4"] },
      tongs:   { w: 3, away: true, dur: [3.2, 3.2], fps: 1.6, once: true, seq: ["tongs1", "tongs2", "tongs3", "tongs4"], say: ["Clack clack!", "Still got it."] },
      idle:  { w: 1, away: true, dur: [1.4, 3], fps: 1, seq: ["nogrill"], turn: true, bob: 0.006 },
      back:  { w: 0.3, away: true, special: true }
    },
    skater: {
      zone: "floor",
      ride:  { w: 6, fps: 6, travel: 1.25, cross: true, fx: "dust",
               seq: ["push1", "push2", "push1", "push2", "base", "base", "crouch", "ollie", "ollie", "land", "base", "trick", "trick", "base"],
               hopOn: "ollie", hop: 0.32, say: ["Radical!", "Watch this!", "Hop on!", "Yeeew!"] },
      chill: { w: 2, dur: [2.5, 4], fps: 2, seq: ["base", "trick", "base"], bob: 0.015, sway: 2 },
      walk:  { w: 2, seq: WALK, fps: 6.5, travel: 0.6, bob: 0.006, cut: true },
      kickflip: { w: 3, dur: [2.4, 2.4], fps: 5, once: true, seq: ["kickflip1", "kickflip2", "kickflip3", "kickflip3", "kickflip4", "kickflip4", "base"],
                  hopOn: "kickflip3", hop: 0.3, fx: "dust", say: ["Kickflip!", "Sick!"] },
      sitboard: { w: 2, dur: [5, 8], fps: 1.2, seq: ["sitboard1", "sitboard2", "sitboard1", "sitboard3", "sitboard4"] }
      , spinboard: { w: 3, dur: [3.4, 3.4], fps: 1.6, once: true, seq: ["spinboard1", "spinboard2", "spinboard3", "spinboard4", "base"], say: ["Easy.", "Ta-da!"] },
      airguitar: { w: 2, dur: [3.2, 3.2], fps: 2, once: true, seq: ["airguitar1", "airguitar2", "airguitar3", "airguitar4", "base"], hopOn: "airguitar3", hop: 0.12 }
    },
    cowboy: {
      zone: "floor",
      lasso: { w: 5, dur: [6, 10], fps: 6, seq: ["lasso1", "lasso2", "lasso1", "lasso2", "lasso1", "lasso2", "lasso1", "lasso2",
                                                 "lasso3", "lasso3", "base", "tip", "tip", "base"],
               say: ["Yee-haw!", "Giddy up!", "Rodeo time!", "Howdy partner!"] },
      walk:  { w: 4, seq: WALK, fps: 6, travel: 0.5, bob: 0.006, sway: 2, cut: true },
      bronco:    { w: 3, dur: [4, 6], fps: 4, seq: ["bronco1", "bronco2", "bronco3", "bronco2", "bronco4", "bronco2"], hopOn: "bronco3", hop: 0.18, say: ["Yee-haw!", "Whoa there!", "Ride 'em!"] },
      linedance: { w: 3, dur: [5, 8], fps: 3, seq: ["linedance1", "linedance2", "linedance3", "linedance4"], fx: "notes", bob: 0.01 },
      guns:      { w: 2, dur: [2.8, 2.8], fps: 2.2, once: true, seq: ["guns1", "guns2", "guns3", "guns4", "base"], say: ["Draw!", "Pew pew!", "Fastest tap in the west."] },
      hattrick:  { w: 3, dur: [3.2, 3.2], fps: 1.6, once: true, seq: ["hattrick1", "hattrick2", "hattrick3", "hattrick4", "base"], say: ["Still got it.", "Yee-haw!"] },
      heelclick: { w: 2, dur: [2.6, 2.6], fps: 2, once: true, seq: ["heelclick1", "heelclick2", "heelclick3", "heelclick4", "base"], hopOn: "heelclick2", hop: 0.22, say: ["Yeehaw!", "Woo-ee!"] },
      tip:   { w: 2, dur: [2.2, 3], fps: 2, seq: ["tip", "tip", "base"], say: ["Howdy!", "Ma'am.", "Evenin'."] }
    },
    dancer: {
      zone: "floor",
      dance: { w: 6, dur: [7, 13], fps: 3.6, shuffle: ["d1", "d2", "d3", "d4", "d5", "d6", "base"], bob: 0.035, sway: 6,
               hopOn: "d5", hop: 0.16, fx: "notes", say: ["Woo!", "Party!", "Feel the hops!", "Dance floor's open!"] },
      walk:  { w: 4, seq: WALK, fps: 7, travel: 0.65, bob: 0.006, cut: true },
      moonwalk: { w: 3, dur: [3, 4], fps: 3, seq: ["moonwalk1", "moonwalk2", "moonwalk3", "moonwalk4"], sway: 3, say: ["Hee-hee!", "Smooth."] },
      robot:    { w: 3, dur: [4, 7], fps: 2.2, seq: ["robot1", "robot2", "robot3", "robot4"], say: ["Beep boop.", "Does not compute."] },
      floss:    { w: 3, dur: [3, 3], fps: 3.2, seq: ["floss1", "floss2", "floss3", "floss4", "floss1", "floss2", "floss3", "floss4"], bob: 0.02 },
      disco:    { w: 3, dur: [3.6, 3.6], fps: 1.8, once: true, seq: ["disco1", "disco2", "disco3", "disco2", "disco4", "base"], fx: "notes", say: ["Staying alive!", "Disco!"] },
      spin:     { w: 2, dur: [3, 3], fps: 3, once: true, seq: ["spin1", "spin2", "spin3", "spin2", "spin3", "spin4", "base"], say: ["Ta-da!", "Foam spin!"] }
    },
    stout: {
      zone: "floor",
      walk:   { w: 5, seq: WALK, fps: 6, travel: 0.5, bob: 0.006, cut: true },
      mop:    { w: 3, dur: [5, 8], fps: 2.4, seq: ["mop1", "mop2", "mop3", "mop2", "mop1", "mop4"], say: ["Who spilled that?", "Clean-up on tap three!"] },
      joke:   { w: 3, dur: [4.4, 4.4], fps: 1.6, once: true, seq: ["joke1", "joke2", "joke3", "joke4", "joke4", "base"],
                say: ["What's a beer's favourite game? Hops-scotch!", "I'm not drunk, I'm hop-timistic!", "Knock knock! Ale who?", "Why was the stout calm? It was well-balanced!"] },
      nap:    { w: 1, dur: [6, 10], fps: 1, seq: ["nap1", "nap2", "nap3", "nap2", "nap4"], fx: "zzz" },
      cheers: { w: 3, dur: [2.6, 3.4], fps: 2, seq: ["base", "cheers", "cheers", "sip", "base"], fx: "foam",
                say: ["Cheers!", "Sláinte!", "Bottoms up!", "To the brewers!"] },
      laugh:  { w: 2, dur: [2.5, 3.5], fps: 3, seq: ["laugh", "base", "laugh", "laugh", "base"], bob: 0.03, say: ["Ha! Classic!", "Stop it!"] },
      wave:   { w: 2, dur: [2, 3], fps: 2, seq: ["wave", "base", "wave"], say: ["G'day!", "Oi oi!"] },
      yawn:   { w: 1, dur: [3, 3.6], fps: 1.6, seq: ["yawn", "yawn", "base"] }
      , airdrums: { w: 3, dur: [3, 3], fps: 3, seq: ["airdrums1", "airdrums3", "airdrums1", "airdrums3", "airdrums2", "airdrums1", "airdrums3", "airdrums4"], bob: 0.02, say: ["Ba-dum-tss!", "Drum solo!"] },
      shine:    { w: 2, dur: [3.8, 3.8], fps: 1.4, once: true, seq: ["shine1", "shine2", "shine2", "shine3", "shine4"], say: ["Lookin' good.", "Sparkling."] }
    },
    sitter: {
      zone: "ledge",
      kick:   { w: 5, dur: [5, 9], fps: 3.2, seq: ["kick1", "kick2"], bob: 0.008 },
      sip:    { w: 3, dur: [2.6, 3.4], fps: 1.6, seq: ["base", "sip", "sip", "base"] },
      cheers: { w: 2, dur: [2.4, 3], fps: 2, seq: ["cheers", "cheers", "base"], fx: "foam", say: ["Cheers!", "Up here!", "Bottoms up!"] },
      point:  { w: 2, dur: [2.4, 3.2], fps: 2.4, seq: ["point", "kick1", "point"], say: ["Ha! Look at him!", "Nice moves!", "Nailed it!"] },
      doze:   { w: 1, dur: [6, 9], fps: 1, seq: ["doze"], fx: "zzz" },
      paper:  { w: 3, dur: [6, 10], fps: 1.2, seq: ["paper1", "paper1", "paper2", "paper1", "paper3", "paper4"], say: ["Ooh, a new IPA!", "Says here beer is good."] },
      popcorn:{ w: 3, dur: [4, 7], fps: 2, seq: ["popcorn1", "popcorn2", "popcorn3", "popcorn1", "popcorn2", "popcorn3", "popcorn1", "popcorn4"] }
      , clap:   { w: 2, dur: [3, 3], fps: 2, once: true, seq: ["clap1", "clap2", "clap3", "clap4", "base"], say: ["Woo!", "Encore!"] },
      crossword:{ w: 2, dur: [4.4, 4.4], fps: 1.2, once: true, seq: ["crossword1", "crossword2", "crossword3", "crossword4", "base"], say: ["Seven letters, 'hoppy'...", "Got it!"] }
    },
    fisher: {
      zone: "ledge",
      fish: { w: 6, dur: [9, 15], fps: 2.2, seq: ["base", "wait", "wait", "base", "wait", "wait", "bite", "reel", "reel", "bite", "reel", "catch", "catch", "base"],
              say: ["Got one!", "Hop catch!", "Too small!", "Nibble nibble...", "The big one!"] },
      yawn: { w: 1, dur: [3, 3.6], fps: 1.4, seq: ["wait", "yawn", "yawn", "wait"] },
      sandwich: { w: 2, dur: [5, 8], fps: 1.4, seq: ["sandwich1", "sandwich2", "sandwich3", "sandwich2", "sandwich3", "sandwich4"] },
      cast:     { w: 2, dur: [2.6, 2.6], fps: 2.4, once: true, seq: ["cast1", "cast2", "cast3", "cast4", "base"] }
      , untangle: { w: 2, dur: [4, 4], fps: 1.3, once: true, seq: ["untangle1", "untangle2", "untangle3", "untangle4", "base"], say: ["Who tied this?", "Sorted!"] },
      bait:     { w: 2, dur: [4, 4], fps: 1.3, once: true, seq: ["bait1", "bait2", "bait3", "bait4", "base"], say: ["For luck.", "Come on, big fella."] }
    }
  };
  /* ---- the DARK style: five characters in fixed spots, lots of different actions each.
     sheet(prefix, frame order) -> ["swig1", "swig2", ...]; every act is a 4-frame painted sheet. */
  function S(p, order){ var out = [], i; for(i = 0; i < order.length; i++) out.push(order[i] === 0 ? "base" : typeof order[i] === "string" ? order[i] : p + order[i]); return out; }
  /* a painted frame followed by its in-between: strum1, strumb1, strum2, strumb2 ... */
  function IB(p, order){ var out = [], i; for(i = 0; i < order.length; i++){ out.push(p + order[i]); out.push(p + "b" + order[i]); } return out; }
  var IDLE = { w: 1.5, dur: [2, 4], fps: 1, seq: ["base"], bob: 0.006, sway: 1 };
  ACTS.dbottle = { zone: "dledge", fixed: true, slot: 0.17, scale: 0.86, idle: IDLE,
    swig:    { w: 4, dur: [4, 4], fps: 1.6, once: true, seq: S("swig", [1, 2, 2, 3, 4, 4, 0]) },
    toast:   { w: 3, dur: [3.8, 3.8], fps: 1.8, once: true, seq: S("toast", [1, 2, 2, 3, 4, 4, 0]), fx: "foam", say: ["Cheers!", "To the brewers!", "Bottoms up!", "Oi! Up here!"] },
    kick:    { w: 3, dur: [4, 7], fps: 2.4, seq: S("kick", [1, 2, 1, 2, 3, 3, 4]), say: ["Ha! Look at him!", "Nice moves, mate!"] },
    doze:    { w: 1, dur: [5, 5], fps: 1, once: true, seq: S("doze", [1, 2, 3, 3, 3, 4, 0]), fx: "zzz" },
    balance: { w: 1, dur: [4.4, 4.4], fps: 1.6, once: true, seq: S("balance", [1, 1, 2, 2, 3, 4, 4, 0]), say: ["Watch this!", "Nailed it!"] } };
  ACTS.dcowboy = { zone: "dledge", fixed: true, slot: 0.84, scale: 1.0, idle: IDLE,
    thumbs:  { w: 3, dur: [3.6, 3.6], fps: 1.6, once: true, seq: S("thumbs", [1, 1, 2, 3, 3, 4, 0]), say: ["Howdy!", "Lookin' good, partner.", "Fine brew."] },
    chew:    { w: 4, dur: [4, 8], fps: 2.6, seq: IB("chew", [1, 2, 1, 2, 3, 4]) },
    harmonica:{ w: 3, dur: [5, 8], fps: 2.2, seq: S("harmonica", [1, 2, 1, 2, 3, 3, 1, 2, 4]), fx: "notes" },
    lasso:   { w: 2, dur: [4, 6], fps: 3, seq: S("lasso", [1, 2, 3, 2, 3, 4]), say: ["Yee-haw!", "Giddy up!"] },
    doze:    { w: 1, dur: [5.6, 5.6], fps: 1, once: true, seq: S("doze", [1, 2, 2, 2, 3, 4, 0]), fx: "zzz" } };
  ACTS.dguitar = { zone: "dfloor", fixed: true, slot: 0.12, scale: 0.8, idle: IDLE,
    /* 8-frame cycles (painted in-betweens "strumb1-4"), the most-seen moves, so they flow (Jesse 12-13) */
    strum:   { w: 5, dur: [6, 11], fps: 4.8, seq: IB("strum", [1, 2, 1, 2, 3, 4]), fx: "notes" },
    shred:   { w: 3, dur: [4, 6], fps: 4.5, seq: S("shred", [1, 2, 1, 2, 3, 3, 4, 4]), fx: "notes", say: ["ROCK ON!", "Shred it!", "Encore!"] },
    sing:    { w: 3, dur: [5, 8], fps: 1.8, seq: S("sing", [1, 2, 2, 3, 1, 4]), fx: "notes", say: ["This one's for the brewers!", "Sing along!"] },
    shades:  { w: 2, dur: [3.6, 3.6], fps: 1.5, once: true, seq: S("shades", [1, 2, 2, 3, 4, 0]), say: ["Hey there.", "Too cool."] },
    snap:    { w: 1, dur: [4, 4], fps: 1.6, once: true, seq: S("snap", [1, 1, 2, 3, 3, 4, 0]), say: ["TWANG!", "...unplugged set it is."] } };
  ACTS.dchef = { zone: "dfloor", fixed: true, slot: 0.4, scale: 1.02, idle: { w: 1, dur: [2, 4], fps: 1, seq: ["base"], fx: "smoke", bob: 0.006 },
    flip:    { w: 4, dur: [3.4, 3.4], fps: 2.2, once: true, seq: S("flip", [1, 2, 2, 3, 4, 0]), fx: "smoke", say: ["Burgers up!", "Watch the flip!"] },
    sizzle:  { w: 4, dur: [5, 8], fps: 3.4, seq: IB("sizzle", [1, 2, 3, 4]), fx: "smoke", say: ["Sizzle sizzle!", "Nearly done...", "Who wants a burger?"] },
    taste:   { w: 2, dur: [4, 4], fps: 1.6, once: true, seq: S("taste", [1, 2, 3, 3, 4, 0]), fx: "smoke", say: ["HOT HOT HOT!", "Chef's kiss!"] },
    dance:   { w: 2, dur: [4, 6], fps: 2.6, seq: S("dance", [1, 2, 3, 2, 4]), fx: "smoke" },
    flare:   { w: 1, dur: [5, 5], fps: 1.4, once: true, seq: S("flare", [1, 2, 2, 3, 3, 4, 0]), fxOn: { flare2: "flame", flare3: "soot" }, say: ["AAARGH!", "Extra crispy!"] } };
  ACTS.dlounge = { zone: "dfloor", fixed: true, slot: 0.86, scale: 0.82, idle: { w: 3, dur: [3, 6], fps: 1, seq: ["base"], bob: 0.004 },
    sip:     { w: 4, dur: [4, 4], fps: 1.4, once: true, seq: S("sip", [1, 2, 2, 3, 4, 0]) },
    laugh:   { w: 3, dur: [3.4, 3.4], fps: 2, once: true, seq: S("laugh", [1, 2, 3, 2, 3, 4, 0]), say: ["Ha! Classic!", "Stop it!"] },
    selfie:  { w: 2, dur: [4, 4], fps: 1.4, once: true, seq: S("selfie", [1, 2, 2, 3, 4, 0]), say: ["#MadLad", "Say cheese!"] },
    snooze:  { w: 2, dur: [6, 6], fps: 1, once: true, seq: S("snooze", [1, 2, 3, 2, 3, 4, 0]), fx: "zzz" },
    tip:     { w: 1, dur: [4.2, 4.2], fps: 1.5, once: true, seq: S("tip", [1, 2, 3, 3, 3, 4, 0]), fxOn: { tip3: "stars" }, say: ["Whoa!", "I'm good. I'm good."] } };

  ACTS.dbottle.peanut2 = { w: 3, dur: [3.8, 3.8], fps: 1.6, once: true, seq: S("peanut", [1, 2, 3, 3, 4, 0]), say: ["Nailed it!", "Bar snacks!"] };
  ACTS.dbottle.tune2 = { w: 3, dur: [4.3, 4.3], fps: 1.4, once: true, seq: S("tune", [1, 2, 2, 3, 4, 0]) };
  ACTS.dbottle.wave2 = { w: 3, dur: [3.1, 3.1], fps: 1.6, once: true, seq: S("wave", [1, 2, 3, 4, 0]), say: ["Oi! Over here!", "G'day!"] };
  ACTS.dbottle.phone2 = { w: 3, dur: [4.0, 4.0], fps: 1.5, once: true, seq: S("phone", [1, 2, 3, 3, 4, 0]), say: ["Ha! Look at this!"] };
  ACTS.dbottle.yawn2 = { w: 3, dur: [4.2, 4.2], fps: 1.2, once: true, seq: S("yawn", [1, 2, 3, 4, 0]) };
  ACTS.dcowboy.whittle2 = { w: 3, dur: [4.6, 4.6], fps: 1.3, once: true, seq: S("whittle", [1, 2, 2, 3, 4, 0]), say: ["Made ya a little somethin'."] };
  ACTS.dcowboy.coin2 = { w: 3, dur: [2.8, 2.8], fps: 1.8, once: true, seq: S("coin", [1, 2, 3, 4, 0]), say: ["Heads. Drinks on you."] };
  ACTS.dcowboy.scout2 = { w: 3, dur: [3.6, 3.6], fps: 1.4, once: true, seq: S("scout", [1, 2, 3, 4, 0]), say: ["Well I'll be..."] };
  ACTS.dcowboy.boots2 = { w: 3, dur: [3.2, 3.2], fps: 2.2, once: true, seq: S("boots", [1, 2, 1, 2, 3, 4, 0]) };
  ACTS.dcowboy.tip2 = { w: 3, dur: [3.8, 3.8], fps: 1.3, once: true, seq: S("tip", [1, 2, 3, 4, 0]), say: ["Evenin'.", "Howdy."] };
  ACTS.dguitar.pick2 = { w: 3, dur: [4.0, 4.0], fps: 1.5, once: true, seq: S("pick", [1, 2, 2, 3, 4, 0]), say: ["Where'd it go?", "Found it!"] };
  ACTS.dguitar.ballad2 = { w: 3, dur: [5.8, 5.8], fps: 1.2, once: true, seq: S("ballad", [1, 2, 1, 2, 3, 4, 0]), say: ["This one's slow..."] };
  ACTS.dguitar.drum2 = { w: 3, dur: [2.7, 2.7], fps: 2.6, once: true, seq: S("drum", [1, 2, 1, 2, 3, 4, 0]) };
  ACTS.dguitar.request2 = { w: 3, dur: [3.3, 3.3], fps: 1.5, once: true, seq: S("request", [1, 2, 3, 4, 0]), say: ["Not Wonderwall.", "Okay, okay!"] };
  ACTS.dguitar.tune2 = { w: 3, dur: [3.6, 3.6], fps: 1.4, once: true, seq: S("tune", [1, 2, 3, 4, 0]), say: ["Bit flat...", "Perfect."] };
  ACTS.dchef.sauce2 = { w: 3, fx: "smoke", dur: [3.3, 3.3], fps: 1.5, once: true, seq: S("sauce", [1, 2, 3, 4, 0]), say: ["Oops!", "Extra sauce!"] };
  ACTS.dchef.juggle2 = { w: 3, fx: "smoke", dur: [3.2, 3.2], fps: 2.2, once: true, seq: S("juggle", [1, 2, 3, 2, 3, 4, 0]), say: ["Watch this!", "Ta-da!"] };
  ACTS.dchef.smoke2 = { w: 3, fx: "smoke", dur: [3.1, 3.1], fps: 1.6, once: true, seq: S("smoke", [1, 2, 3, 4, 0]), say: ["*cough*", "Smoky!"] };
  ACTS.dchef.stack2 = { w: 3, fx: "smoke", dur: [4.3, 4.3], fps: 1.4, once: true, seq: S("stack", [1, 2, 3, 3, 4, 0]), say: ["The MadLad Tower!", "Steady..."] };
  ACTS.dchef.photo2 = { w: 3, fx: "smoke", dur: [3.3, 3.3], fps: 1.5, once: true, seq: S("photo", [1, 2, 3, 4, 0]), say: ["For the 'gram.", "#MadLad"] };
  ACTS.dlounge.shades2 = { w: 3, dur: [3.6, 3.6], fps: 1.4, once: true, seq: S("shades", [1, 2, 3, 4, 0]) };
  ACTS.dlounge.toast2 = { w: 3, dur: [4.0, 4.0], fps: 1.5, once: true, seq: S("toast", [1, 2, 3, 3, 4, 0]), say: ["Cheers!", "To the brewers!"] };
  ACTS.dlounge.mag2 = { w: 3, dur: [4.2, 4.2], fps: 1.2, once: true, seq: S("mag", [1, 2, 3, 4, 0]), say: ["Ha!"] };
  ACTS.dlounge.fan2 = { w: 3, dur: [3.6, 3.6], fps: 1.4, once: true, seq: S("fan", [1, 2, 3, 4, 0]), say: ["Phew, hot one."] };
  ACTS.dlounge.wave2 = { w: 3, dur: [3.3, 3.3], fps: 1.5, once: true, seq: S("wave", [1, 2, 3, 4, 0]), say: ["Hey there.", "Lookin' good."] };
  /* ---- CELTS DOLBY: five fixed-spot Celtic characters, 4-frame painted sheets like Dark ---- */
  ACTS.cwarrior = { zone: "cledge", fixed: true, slot: 0.15, scale: 0.95, idle: IDLE,
    roar:  { w: 4, dur: [3.4, 3.4], fps: 1.6, once: true, seq: S("roar", [1, 2, 2, 3, 4, 0]), say: ["FOR MADLAD!", "AAARGH!", "Who wants a fight?", "Och aye!", "Come at me!"] },
    flex:  { w: 3, dur: [3.6, 3.6], fps: 1.4, once: true, seq: S("flex", [1, 2, 3, 4, 0]), say: ["Look at these guns!", "Brewed strong."] },
    horn:  { w: 4, dur: [3.8, 3.8], fps: 1.4, once: true, seq: S("horn", [1, 2, 2, 3, 4, 0]), fx: "foam", say: ["SLÁINTE!", "Fill it up!"] },
    beard: { w: 2, dur: [3.6, 3.6], fps: 1.3, once: true, seq: S("beard", [1, 2, 3, 4, 0]) } };
  ACTS.cghost = { zone: "cledge", fixed: true, slot: 0.86, scale: 0.9, idle: { w: 1.5, dur: [2, 4], fps: 1, seq: ["base"], bob: 0.03, sway: 4 },
    boo:    { w: 4, dur: [3.2, 3.2], fps: 1.6, once: true, seq: S("boo", [1, 2, 3, 4, 0]), say: ["BOO!", "Ooooh!", "Did I scare ye?", "Spooky!"] },
    swirl:  { w: 3, dur: [3, 3], fps: 2, once: true, seq: S("swirl", [1, 2, 3, 4, 0]), sway: 8 },
    laugh:  { w: 3, dur: [3, 3], fps: 1.8, once: true, seq: S("laugh", [1, 2, 3, 4, 0]), say: ["Mwahaha!", "Ha! Classic!"] },
    vanish: { w: 2, dur: [3.6, 3.6], fps: 1.3, once: true, seq: S("vanish", [1, 2, 3, 4, 0]), say: ["Now you see me..."] } };
  ACTS.cwizard = { zone: "cfloor", fixed: true, slot: 0.12, scale: 0.92, idle: IDLE,
    cast:   { w: 4, dur: [3.4, 3.4], fps: 1.6, once: true, seq: S("cast", [1, 2, 3, 3, 4, 0]), fxOn: { cast2: "stars" }, say: ["Hoppus maximus!", "Abra-ca-brewski!", "Malt-o-magic!", "Behold!"] },
    beard:  { w: 3, dur: [3.6, 3.6], fps: 1.3, once: true, seq: S("beard", [1, 2, 3, 4, 0]), say: ["Not again..."] },
    sneeze: { w: 2, dur: [3.2, 3.2], fps: 1.6, once: true, seq: S("sneeze", [1, 2, 3, 4, 0]), say: ["ACHOO!", "Bless me."] },
    read:   { w: 3, dur: [3.8, 3.8], fps: 1.2, once: true, seq: S("read", [1, 2, 3, 4, 0]), say: ["Ye olde recipe...", "Add more hops."] } };
  ACTS.cboar = { zone: "cfloor", fixed: true, slot: 0.4, scale: 0.8, idle: { w: 1.5, dur: [2, 4], fps: 1, seq: ["base"], bob: 0.01 },
    snort:  { w: 4, dur: [3, 3], fps: 1.8, once: true, seq: S("snort", [1, 2, 3, 4, 0]), fx: "dust" },
    sniff:  { w: 3, dur: [3.6, 3.6], fps: 1.4, once: true, seq: S("sniff", [1, 2, 3, 4, 0]), fx: "dust" },
    roll:   { w: 2, dur: [3.4, 3.4], fps: 1.4, once: true, seq: S("roll", [1, 2, 3, 4, 0]) },
    squeal: { w: 2, dur: [2.8, 2.8], fps: 1.8, once: true, seq: S("squeal", [1, 2, 3, 4, 0]), say: ["SQUEEE!", "Oink!"] } };
  ACTS.cmaiden = { zone: "cfloor", fixed: true, slot: 0.86, scale: 0.92, idle: IDLE,
    cry:     { w: 4, dur: [3.2, 3.2], fps: 1.6, once: true, seq: S("cry", [1, 2, 3, 4, 0]), say: ["CHARGE!", "For the clan!", "Shields up!", "Try me!"] },
    twirl:   { w: 3, dur: [3, 3], fps: 1.8, once: true, seq: S("twirl", [1, 2, 3, 4, 0]) },
    sharpen: { w: 2, dur: [3.6, 3.6], fps: 1.3, once: true, seq: S("sharpen", [1, 2, 3, 4, 0]), say: ["Ouch."] },
    horn:    { w: 3, dur: [3.8, 3.8], fps: 1.4, once: true, seq: S("horn", [1, 2, 3, 4, 0]), fx: "foam", say: ["SLÁINTE!", "To the clan!"] } };
  /* ---- factory worlds (beer-buddies-art/world.py -> buddies/worlds.js): fishing, Hell, Christmas, ... ----
     Each world brings its own five fixed-spot characters; nothing here changes per world. */
  function A4(p, w, fps, say, extra, order){ order = order || [1, 2, 3, 4, 0]; var a = { w: w, fps: fps, once: true, seq: S(p, order) }; a.dur = [order.length / fps, order.length / fps]; if(say && say.length) a.say = say; for(var k in extra || {}) a[k] = extra[k]; return a; }
  var WORLDS = window.BEER_WORLDS || {}, WORLD_OF = {};
  (function(){
    for(var wid in WORLDS) if(WORLDS.hasOwnProperty(wid)){
      var wd = WORLDS[wid];
      (wd.cast || []).forEach(function(c){
        var a = { zone: wd.z + c.where, fixed: true, slot: c.slot, scale: c.scale || 0.92, idle: IDLE };
        (c.moves || []).forEach(function(m){ a[m.id] = A4(m.id, m.w != null ? m.w : 2, m.fps || 1.5, m.say, m.fx ? { fx: m.fx, gap: m.gap, variants: m.variants, write: m.write } : m.cut ? { cut: true } : null, m.seq); });
        ACTS[c.id] = a; WORLD_OF[c.id] = wid;
      });
    }
  })();
  /* in-between frames (Jesse 12-13 "smoother"): wherever a painted halfway pose "<move>b<n>" exists
     (halfway from pose n to n+1; b4 = from 4 back to 1), slot it in and speed the frame rate up to
     match, so the move takes the same time but flows instead of jumping between four poses */
  (function(){
    for(var ch in ACTS) if(ACTS.hasOwnProperty(ch) && ACTS[ch].fixed && CAST[ch]) for(var k in ACTS[ch]){
      var a = ACTS[ch][k]; if(!a || !a.seq || a.ib) continue;
      var out = [], i, m, m2;
      for(i = 0; i < a.seq.length; i++){
        out.push(a.seq[i]);
        m = /^([a-z]+)(\d)$/.exec(a.seq[i]); m2 = i + 1 < a.seq.length ? /^([a-z]+)(\d)$/.exec(a.seq[i + 1]) : null;
        if(!m || /b$/.test(m[1]) || !m2 || m2[1] !== m[1]) continue;
        var n = +m[2], n2 = +m2[2];
        if((n2 === n + 1 || (n === 4 && n2 === 1)) && has(ch, m[1] + "b" + n)) out.push(m[1] + "b" + n);
      }
      if(out.length > a.seq.length){ a.fps = a.fps * out.length / a.seq.length; a.seq = out; }
      /* computer in-betweens (interp/tween_all.py): a halfway frame "tw_<a>_<b>" between every pair the move
         steps through, so it moves through the positions instead of fading between paintings (Jesse 12-13) */
      var tw = [], j, nx;
      for(j = 0; j < a.seq.length; j++){
        tw.push(a.seq[j]);
        nx = j + 1 < a.seq.length ? a.seq[j + 1] : (a.once ? null : a.seq[0]);
        if(nx && nx !== a.seq[j] && has(ch, "tw_" + a.seq[j] + "_" + nx)) tw.push("tw_" + a.seq[j] + "_" + nx);
      }
      if(tw.length > a.seq.length){ a.fps = a.fps * tw.length / a.seq.length; a.seq = tw; }
      a.ib = true;
    }
  })();
  /* the chef only leaves his barbecue once he has frames without it (it stays where it is) */
  ACTS.chef.anchored = !(CAST.chef && CAST.chef.frames.nogrill && CAST.chef.grill && CAST.chef.frames.walk1);

  /* every floor character can stop and look the other way for a moment */
  (function(){ for(var k in ACTS) if(ACTS.hasOwnProperty(k) && ACTS[k].zone === "floor" && k !== "chef")
    ACTS[k].pause = { w: 1, dur: [1.2, 2.6], fps: 1, seq: ["base"], turn: 0.35, bob: 0.008 }; })();
  function walkReady(c){ return ready(c, "walk1") && ready(c, "walk2") && ready(c, "walk3") && ready(c, "walk4"); }
  function moveAct(b){
    var r = b.rep;
    if(b.name === "chef") return (!r.anchored && !b.atGrill && walkReady("chef")) ? "walk" : null;
    return r.walk && walkReady(b.name) ? "walk" : r.ride ? "ride" : r.walk ? "walk" : null;
  }
  /* an act can only be picked when its painted frames exist */
  function usable(b, k){
    var a = b.rep[k]; if(!a || !a.w) return false;
    if(a.gap && b.t - (b.gapAt != null ? b.gapAt : -a.gap / 2) < a.gap) return false;      /* a special: at most once every gap seconds */
    if(b.name === "chef"){
      if(b.rep.anchored){ if(!a.grill || a.special) return false; }
      else if(b.atGrill ? !a.grill : !a.away) return false;
      if(k === "back" || k === "leave") return true;
    }
    var fr = a.shuffle || a.seq || [], i, got = 0;
    for(i = 0; i < fr.length; i++) if(ready(b.name, fr[i])) got++;
    return a.shuffle ? got >= 2 : got === fr.length;
  }

  /* ------------------------------------------------------------ gags ---
     Scripted funny moments. Each step: frame(s) f for t seconds; optional fps (cycle
     frames), fx at the start, a line to say, a hop (height in char-heights), a move
     (char-heights, + = the way it faces), a lean/fall angle rot, and wob (drunk sway).
     react: other characters (by name) who respond with an act when it lands. */
  var GAGS = {
    flare: { who: "chef", needsGrill: true, react: { stout: "laugh", sitter: "point", dancer: "walk" }, steps: [
      { f: ["base", "flip1"], t: 1.4, fps: 3 },
      { f: "flip2", t: 0.35, fx: "flame" },
      { f: "scared", t: 1.3, hop: 0.28, say: ["AAARGH!", "WHOA!", "MY FOAM!"] },
      { f: "singed", t: 3.2, fx: "soot", say: ["...I meant to do that.", "Extra crispy!", "Who turned the gas up?"] },
      { f: "base", t: 0.8 } ] },
    drunk: { who: "stout", react: { sitter: "point", chef: "wave" }, steps: [
      { f: "tipsy", t: 2.4, wob: 9, say: ["*hic*"] },
      { f: ["tipsy", "base"], t: 1.6, fps: 2, wob: 12, say: ["One more... *hic*"] },
      { f: "stagger", t: 1.2, move: 0.35, wob: 16 },
      { f: "fall", t: 3.6, fx: "thud", hop: 0.12 },
      { f: "fall", t: 0.1, fx: "stars" },
      { f: "dazed", t: 3, fx: "stars", say: ["Who moved the floor?", "I'm fine. Totally fine.", "Pretty stars..."] },
      { f: "base", t: 1 } ] },
    wipeout: { who: "skater", react: { cowboy: "tip", sitter: "point" }, steps: [
      { f: ["push1", "push2"], t: 1.4, fps: 6, move: 1.6 },
      { f: "crouch", t: 0.3, move: 0.3 },
      { f: "wipeout", t: 0.8, hop: 0.45, move: 0.7, say: ["WHOOOA!"] },
      { f: "crashed", t: 0.1, fx: "thud" },
      { f: "crashed", t: 3, fx: "stars", say: ["Nailed it.", "Totally meant that.", "Ow."] },
      { f: "base", t: 0.8 } ] },
    snap: { who: "guitar", react: { dancer: "dance" }, steps: [
      { f: ["base", "play2"], t: 2.4, fps: 5, fx: "notes" },
      { f: "play3", t: 0.3 },
      { f: "snap", t: 2.4, hop: 0.1, say: ["TWANG!", "*SPROING*"] },
      { f: "base", t: 1.2, say: ["...unplugged set it is."] } ] },
    slip: { who: "dancer", react: { stout: "laugh", sitter: "point" }, steps: [
      { f: ["d1", "d2", "d3"], t: 2.2, fps: 3.6, fx: "notes" },
      { f: "slip", t: 0.9, hop: 0.3, move: 0.3, say: ["WHOOPS!"] },
      { f: "slip", t: 0.1, fx: "thud" },
      { f: "base", t: 1.8, say: ["I'm OK!", "Totally choreographed."] } ] },
    tangle: { who: "cowboy", react: { skater: "chill", sitter: "point" }, steps: [
      { f: ["lasso1", "lasso2"], t: 2.2, fps: 6, say: ["Watch this, partner!"] },
      { f: "tangled", t: 0.1, fx: "thud" },
      { f: "tangled", t: 3.4, hop: 0.06, say: ["Nobody saw that.", "Little help here?"] },
      { f: "base", t: 1 } ] },
    startle: { who: "sitter", react: { fisher: "yawn" }, steps: [
      { f: "doze", t: 3.6, fx: "zzz" },
      { f: "startle", t: 1.3, hop: 0.12, say: ["WHOA!", "I'm awake!"] },
      { f: "base", t: 1.4, say: ["...that was close."] } ] },
    ladder: { who: "stout", enters: true, react: { sitter: "point", guitar: "play" }, steps: [
      { f: ["carry1", "carry2", "carry3", "carry4"], fps: 6, cut: true, walkTo: "spot", t: 99, say: ["Hold my beer...", "Make way!", "Ladder coming through!"] },
      { f: "base", t: 1.0, ladder: "raise" },
      { f: ["climb1", "climb2", "climb3", "climb4"], fps: 3.4, cut: true, t: 4.6, climb: 1 },
      { f: ["top1", "top1", "top2", "top2", "top3", "top4"], fps: 1.6, t: 3.8, climb: 1, say: ["Best seat in the house!", "I can see the brewery from here!", "Who ordered a tall one?", "Top shelf!"] },
      { f: ["climb4", "climb3", "climb2", "climb1"], fps: 3.4, cut: true, t: 3.6, climb: 0 },
      { f: "base", t: 1.0, ladder: "lower" },
      { f: ["carry1", "carry2", "carry3", "carry4"], fps: 6, cut: true, walkTo: "off", t: 99 } ] },
    boot: { who: "fisher", react: { sitter: "point" }, steps: [
      { f: "wait", t: 2.4 },
      { f: ["bite", "reel"], t: 1.8, fps: 3, say: ["Big one!"] },
      { f: "boot", t: 3, say: ["...a boot.", "Not again.", "Size nine?"] },
      { f: "base", t: 1 } ] }
  };

  /* ------------------------------------------------------------ a character --- */
  function Buddy(world, name, x){
    this.w = world; this.name = name; this.rep = ACTS[name];
    this.x = x; this.y = 0; this.dir = 1; this.t = rnd(0, 9);
    this.act = null; this.actT = 0; this.frame = ""; this.lastAct = ""; this.to = x;
    var m = CAST[name]; this.aspect = m ? m.w / m.h : 1;
    var el = this.el = document.createElement("div"); el.className = "bb2";
    var sh = this.sh = document.createElement("div"); sh.className = "bb2-sh";
    var inner = this.inner = document.createElement("div"); inner.className = "bb2-in";
    this.imgs = [document.createElement("img"), document.createElement("img")];
    this.imgs[0].alt = this.imgs[1].alt = ""; this.top = 0;
    inner.appendChild(this.imgs[0]); inner.appendChild(this.imgs[1]);
    if(world.zone === "floor") el.appendChild(sh);
    el.appendChild(inner); world.stage.appendChild(el);
    this.size();
    this.show("base", true);
  }
  Buddy.prototype.size = function(){
    var m = CAST[this.name] || { w: 300, h: 300 }, k = this.w.charH * (this.rep.scale || 1) / (m.base_h || m.h);
    var ch = m.h * k, wd = m.w * k, foot = (m.foot || 0) * k, ax = (m.ax != null ? m.ax : m.w / 2) * k;
    this.h = this.w.charH * (this.rep.scale || 1); this.wd = wd; this.k = k;
    this.inner.style.width = wd + "px"; this.inner.style.height = ch + "px";
    this.inner.style.marginLeft = (-ax) + "px"; this.inner.style.marginTop = (-(ch - foot)) + "px";
    this.inner.style.transformOrigin = this.inner.style.webkitTransformOrigin = ax.toFixed(1) + "px " + (ch - foot).toFixed(1) + "px";
    if(this.prop){ var ps = this.prop.firstChild.style; ps.width = wd + "px"; ps.height = ch + "px"; ps.marginLeft = (-ax) + "px"; ps.marginTop = (-(ch - foot)) + "px"; }
    this.sh.style.width = (wd * 0.55) + "px"; this.sh.style.marginLeft = (-wd * 0.275) + "px";
  };
  /* cross-fade to a new painted frame: the hidden layer takes the new picture and
     fades up over the old one, then the old one drops away */
  Buddy.prototype.show = function(f, instant, cut){
    if(!has(this.name, f)) f = "base";
    if(f === this.frame) return;
    this.frame = f;
    if(this.xf) this.endFade();                       /* finish any blend still running */
    var next = this.imgs[1 - this.top], cur = this.imgs[this.top];
    next.src = src(this.name, f);
    next.style.zIndex = 2; cur.style.zIndex = 1;
    if(instant){ next.style.opacity = 1; cur.style.opacity = 0; }
    else {
      /* blend inside the animation loop (not a browser transition), so it stays in step on any TV.
         The blend always finishes before the next frame is due (fast acts used to be cut mid-fade,
         which read as flicker); walk cycles get a very short blend instead of a hard cut. */
      var fr = (this.a && this.a.fps) || 3, d = Math.min(0.5, 0.65 / fr);
      if(cut) d = Math.min(0.07, 0.4 / fr);
      next.style.opacity = 0; this.xf = { next: next, cur: cur, t: 0, d: d };
      this.popT = 0;                                  /* and give the new pose a soft settle */
    }
    this.top = 1 - this.top;
  };
  Buddy.prototype.endFade = function(){ var x = this.xf; x.next.style.opacity = 1; x.cur.style.opacity = 0; this.xf = null; };
  Buddy.prototype.stepFade = function(dt){
    if(this.popT != null) this.popT += dt;
    var x = this.xf; if(!x) return;
    x.t += dt; var u = Math.min(1, x.t / x.d);
    x.next.style.opacity = (u * u * (3 - 2 * u)).toFixed(3);
    if(u >= 1) this.endFade();
  };
  /* the settle after a pose change: a quick squash that eases out */
  Buddy.prototype.settle = function(){
    if(this.popT == null || this.popT > 0.3 || (this.a && this.a.fps > 2.6)) return 1;
    return 1 + 0.03 * Math.sin(Math.PI * this.popT / 0.3);
  };

  /* the time of day sets the mood: sleepy late at night, a party from Friday 5 pm */
  var SLEEPY = /doze|snooze|nap|yawn/, LIVELY = /dance|shred|drum|toast|floss|disco|jig|airguitar|heelclick|crowd|cheers|bronco|linedance|juggle|boots/;
  function moodOf(k){
    var d = new Date(), h = d.getHours(), wd = d.getDay();
    var late = h >= 22 || h < 6, party = (wd === 5 && h >= 17) || (wd === 6 && h >= 12) || (wd === 0 && h >= 12 && h < 19);
    if(SLEEPY.test(k)) return late ? 3 : party ? 0.3 : 1;
    if(LIVELY.test(k)) return party ? 2.2 : late ? 0.6 : 1;
    return 1;
  }
  Buddy.prototype.choose = function(){
    var rep = this.rep, names = [], total = 0, k, i, r, hist = this.hist || (this.hist = []), seen = this.seen || (this.seen = {}), n = 0;
    for(k in rep) if(rep.hasOwnProperty(k) && usable(this, k)) n++;
    var keep = Math.max(3, Math.min(6, n - 2));         /* remember most of what it just did */
    for(k in rep) if(rep.hasOwnProperty(k) && usable(this, k)){
      if(hist.indexOf(k) !== -1 && k !== "walk") continue;
      /* flatter odds (the old favourites hogged the screen), boosted for acts not seen in a while */
      var wgt = k === "walk" || k === "back" || k === "leave" ? rep[k].w : (1 + rep[k].w * 0.35) * (1 + Math.min(2, (this.t - (seen[k] != null ? seen[k] : -999)) / 60));
      wgt *= moodOf(k);
      if(k === "back") wgt += Math.min(6, Math.max(0, (this.awayFor || 0) - 20) / 10);     /* the longer he's away, the likelier he heads back */
      names.push(k); total += wgt; rep[k]._w = wgt;
    }
    if(!names.length){ for(k in rep) if(rep.hasOwnProperty(k) && usable(this, k)){ names.push(k); total += rep[k].w; rep[k]._w = rep[k].w; } }
    if(!names.length) return;
    r = Math.random() * total;
    for(i = 0; i < names.length; i++){ r -= rep[names[i]]._w; if(r <= 0) break; }
    var pickd = names[Math.min(i, names.length - 1)];
    for(k in rep) if(rep.hasOwnProperty(k) && rep[k].gap && usable(this, k)) pickd = k;      /* a special that has come round again goes next */
    hist.push(pickd); while(hist.length > keep) hist.shift(); seen[pickd] = this.t;
    this.begin(pickd);
  };

  /* a one-off scripted outing (Jesse 12-14): visit a mate, smoko in the corner, fetch a ladder... built from the
     same steps as the Bar gags. Ends with onEnd (e.g. back in the slot, facing the painted way). */
  Buddy.prototype.outing = function(steps, spot, onEnd){
    var g = { steps: steps, dyn: true, onEnd: onEnd };
    this.act = "gag:outing"; this.a = { gag: g, fps: 3 }; this.g = g; this.si = -1; this.sT = 0; this.actT = 0;
    this.lastAct = this.act; this.rot = 0; this.climbFrom = 0; this.gagSpot = spot; this.roaming = true; this.pend = null;
    if(this.prop && this.name !== "chef" && this.rep.fixed){ this.w.placeProp(this); this.prop.style.display = ""; this.propOut = true; }
    this.nextStep();
  };
  Buddy.prototype.gag = function(name){
    var g = GAGS[name]; if(!g) return;
    this.act = "gag:" + name; this.a = { gag: g, fps: 3 }; this.g = g; this.si = -1; this.sT = 0; this.actT = 0;
    this.lastAct = this.act; this.rot = 0; this.climbFrom = 0;
    var W = this.w.W; this.gagSpot = pick([0.22, 0.3, 0.7, 0.78]) * W;
    this.nextStep();
  };
  Buddy.prototype.nextStep = function(){
    this.si++; this.sT = 0; this.fT = 0; this.idx = 0; this.climbFrom = this.y;
    var st = this.g.steps[this.si]; if(!st) return false;
    this.a.fps = st.fps || 2;
    if(st.fx) this.w.fx(st.fx, this);
    if(st.say) this.w.say(this, pick(st.say), st.keep);
    if(st.meet) st.meet(this);
    this.show(typeof st.f === "string" ? st.f : st.f[0]);
    if(this.si === 2 && this.g.react) this.w.react(this.g.react, this);
    return true;
  };
  Buddy.prototype.begin = function(name, opts){
    var a = this.rep[name]; if(!a) return;
    if(a.variants && !(opts && opts.exact)){               /* a special with several versions: any one that's painted in, not the last one again */
      var me = this, vs = a.variants.filter(function(v){ var q = me.rep[v] && me.rep[v].seq, ok = !!q; for(var i = 0; q && i < q.length; i++) if(!ready(me.name, q[i])){ want(me.name, q[i], true); ok = false; } return ok && (v !== me.lastVar || v === a.variants[0]); });
      if(vs.length){ this.lastVar = pick(vs); this.begin(this.lastVar, { exact: true }); this.gapAt = this.t; return; }
    }
    if(this.g) return;                     /* never cut a gag short */
    /* hungover / hot / sad are painted standing and without the prop: get up first, leave the boat or jetty where it is, sit back
       down after (Jesse's board 12-21: the jetty vanished under the wader). The Hell roaster's hot pose is painted in his seat. */
    if(this.rep.fixed && this.rep.slot != null && /^_(hung|hot|sad)$/.test(name) && !(this.name === "hroast" && name === "_hot")){
      var up = seqIf(this.name, "stand");
      if(this.prop || up){
        var ms = [];
        if(up) ms.push({ f: up, fps: 3, t: 1.4 });
        ms.push({ f: a.seq, fps: a.fps, t: rnd(a.dur[0], a.dur[1]) });
        if(up) ms.push({ f: up.slice().reverse(), fps: 3, t: 1.4 });
        this.outing(ms, this.x, function(me){ me.x = me.rep.slot * me.w.W; me.dir = 1; me.fc = 1; me.show("base"); });
        return;
      }
    }
    if(name === "leave"){
      /* step away from the barbecue: it stays exactly where it is */
      this.atGrill = false; this.awayFor = 0; this.w.grillShown(true);
      this.show("nogrill", true);
      this.begin("walk"); return;
    }
    this.returning = false;
    if(name === "back"){ this.begin("walk", { to: this.w.grillX }); this.returning = true; return; }
    this.act = name; this.a = a; this.actT = 0; if(a.gap) this.gapAt = this.t; this.lastAct = name; this.idx = 0; this.fT = 0;
    this.fxT = 0.3; this.said = false;
    this.dur = a.dur ? rnd(a.dur[0], a.dur[1]) : 99;
    this.stepLen = 0; if(!a.travel) this.spd = 0;
    /* looping acts stop after about one and a half rounds, so nobody repeats the same moves for long */
    if(a.dur && !a.once && !a.travel && !this.rep.fixed && name !== "_smoko"){
      var cyc = (a.seq || a.shuffle || [0]).length / (a.fps || 3);
      this.dur = Math.min(this.dur, Math.max(2.6, cyc * 1.05));
    }
    if(a.travel){
      var W = this.w.W, m = this.wd * 0.5 + 10;
      if(opts && opts.to != null) this.to = opts.off ? opts.to : clamp(opts.to, m, W - m);
      else if(a.cross) this.to = this.x < W / 2 ? rnd(W * 0.72, W - m) : rnd(m, W * 0.28);
      else {
        /* head for the emptiest spot on the bar, so they spread out instead of piling up */
        var best = this.x, bestGap = -1, c, k2, gap, o;
        for(var tries = 0; tries < 14; tries++){
          c = rnd(m, W - m); if(Math.abs(c - this.x) < W * 0.12) continue;
          gap = 1e9;
          for(k2 = 0; k2 < this.w.buddies.length; k2++){
            o = this.w.buddies[k2]; if(o === this) continue;
            gap = Math.min(gap, Math.abs(c - o.x), Math.abs(c - (o.a && o.a.travel ? o.to : o.x)));
          }
          if(gap > bestGap){ bestGap = gap; best = c; }
        }
        this.to = best;
      }
      this.dir = this.to >= this.x ? 1 : -1;
    }
    if(a.turn && Math.random() < (a.turn === true ? 1 : a.turn) && !(this.name === "chef" && this.atGrill) && !this.rep.fixed) this.dir = -this.dir;
    this.sayLater = a.say && (a.fx === "pee" || a.fx === "donut" || Math.random() < 0.55) ? rnd(0.4, 1.6) : -1;
  };

  /* coming on and going off: walk in from an edge, walk out past the nearest edge */
  Buddy.prototype.enter = function(gagName){
    var W = this.w.W, side = Math.random() < 0.5 ? -1 : 1;
    this.away = false; this.leaving = false; this.g = null; this.act = null;
    this.el.style.display = ""; this.el.style.opacity = 1;
    if(this.w.zone === "ledge"){ this.pop = { t: 0, dir: 1 }; return; }
    this.x = side < 0 ? -this.wd * 0.7 : W + this.wd * 0.7; this.dir = -side; this.fc = this.dir; this.spd = 0;
    if(gagName){ this.gag(gagName); return; }
    var mv = moveAct(this);
    if(mv) this.begin(mv); else { this.goAway(); this.awayT = 3; }      /* can't walk on yet: try again shortly */
  };
  Buddy.prototype.exit = function(){
    if(this.g || this.away || this.leaving) return;
    if(this.w.zone === "ledge"){ this.leaving = true; this.pop = { t: 0, dir: -1 }; return; }
    var mv = moveAct(this); if(!mv) return;
    var W = this.w.W, side = this.x < W / 2 ? -1 : 1;
    this.leaving = true; this.act = null;
    this.begin(mv, { to: side < 0 ? -this.wd * 0.8 : W + this.wd * 0.8, off: true });
  };
  Buddy.prototype.goAway = function(){
    this.away = true; this.leaving = false; this.act = null; this.g = null;
    this.el.style.display = "none"; this.awayT = rnd(10, 45);
  };

  /* turning round: the sprite squeezes through edge-on over ~0.2s (a cartoon turn) instead of
     snapping to its mirror image */
  Buddy.prototype.facing = function(dt){
    var want = this.dir < 0 ? -1 : 1;
    if(this.fc == null || (this.rep.fixed && !this.roaming)) this.fc = want;
    var s = dt * 10;
    this.fc = this.fc < want ? Math.min(want, this.fc + s) : Math.max(want, this.fc - s);
    var m = Math.abs(this.fc); m = m * m * (3 - 2 * m);
    return (this.fc < 0 ? -1 : 1) * Math.max(0.05, m);
  };
  /* walking speed eases up from a standstill and slows into the stop */
  Buddy.prototype.stride = function(vmax, dist, dt){
    var acc = vmax / 0.4;
    this.spd = Math.min(vmax, (this.spd || 0) + acc * dt);
    return Math.max(vmax * 0.18, Math.min(this.spd, Math.sqrt(2 * acc * Math.abs(dist)))) * dt;
  };
  /* sway and bob amounts glide between acts instead of jumping */
  Buddy.prototype.ease = function(key, want, dt){
    var v = this[key]; if(v == null) v = want;
    v += (want - v) * Math.min(1, dt * 3.5); this[key] = v; return v;
  };
  Buddy.prototype.tickGag = function(dt){
    var st = this.g.steps[this.si], H = this.h, flip = this.dir < 0 ? -1 : 1;
    this.sT += dt; this.fT += dt;
    if(typeof st.f !== "string" && st.fps && this.fT >= 1 / st.fps){ this.fT = 0; this.idx++; this.show(st.f[this.idx % st.f.length], false, st.cut); }
    var u = Math.min(1, this.sT / st.t), arrived = false;
    if(st.walkTo){
      var W2 = this.w.W, tx = st.walkTo === "off" ? (this.x < W2 / 2 ? -this.wd * 0.8 : W2 + this.wd * 0.8) : st.walkTo === "home" ? (this.rep.slot || 0.5) * W2 : this.gagSpot;
      if(st.walkTo === "off" && this.offTo == null) this.offTo = tx;
      if(st.walkTo === "off") tx = this.offTo;
      var dd = tx - this.x;
      if(Math.abs(dd) > 1) this.dir = dd > 0 ? 1 : -1; flip = this.dir;
      /* turn round on the spot first, then walk (never backwards) */
      var vv = this.fc != null && this.fc * this.dir < 0.6 ? (this.spd = 0) : st.walkTo === "off" ? 0.42 * H * dt : this.stride(0.42 * H, dd, dt);
      if(Math.abs(dd) <= vv){ this.x = tx; arrived = true; } else this.x += this.dir * vv;
    }
    if(st.ladder) this.w.ladder(this, st.ladder, u);
    if(st.move){
      var m = this.w.W, nx = this.x + st.move * H * flip * dt / st.t;
      this.x = clamp(nx, this.wd * 0.5, m - this.wd * 0.5);
    }
    var hop = st.hop ? st.hop * H * Math.sin(u * Math.PI) : 0;
    var wob = st.wob ? st.wob * Math.sin(this.t * 3.1) : 0;
    if(st.climb != null){
      var cu = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      this.y = this.climbFrom + (st.climb * this.w.climbH - this.climbFrom) * cu + 2 * Math.abs(Math.sin(this.t * 9));
    } else this.y = hop;
    var lean = wob, sq = (1 + 0.014 * Math.sin(this.t * 6)) * this.settle(), fs = this.facing(dt);
    this.el.style.transform = this.el.style.webkitTransform = "translate3d(" + this.x.toFixed(1) + "px," + (this.w.floor - this.y).toFixed(1) + "px,0)";
    if(this.carry) this.w.placeCarry(this);
    this.inner.style.transform = this.inner.style.webkitTransform =
      "rotate(" + (lean * flip).toFixed(2) + "deg) scale(" + (fs * (2 - sq)).toFixed(3) + "," + sq.toFixed(3) + ")";
    this.sh.style.transform = this.sh.style.webkitTransform = "translate3d(0," + this.y.toFixed(1) + "px,0) scale(" + Math.max(0.4, 1 - this.y / H * 1.6).toFixed(2) + ",1)";
    if((st.until ? st.until(this) : (this.sT >= st.t || (st.walkTo && arrived))) && !this.nextStep()){
      var gone = this.g.enters, done = this.g.onEnd; this.g = null; this.act = null; this.offTo = null; if(this.w.ladder) this.w.ladder(this, "lower", 1);
      if(done){ this.roaming = false; done(this); }
      if(this.propOut){ var me = this, pe = this.prop; this.propOut = false;
        setTimeout(function(){ if(!me.propOut) pe.style.display = "none"; }, 900); }   /* base (with its prop) has faded in first */
      if(gone) this.goAway();
    }
  };

  Buddy.prototype.tick = function(dt){
    this.t += dt;
    if(this.pend){ this.pend.t -= dt; if(this.pend.t <= 0){ var pa = this.pend.act; var late = this.pend.tries; this.pend = null;
      if(late > 0 && !free(this)){ this.pend = { act: pa, t: 0.5, tries: late - 1 }; }                 /* mid-move at a funeral: join in when done */
      else if(free(this)){ this.begin(pa); (this.hist || (this.hist = [])).push(pa); } } }
    this.stepFade(dt);
    if(this.pop){
      /* on the beam: rise up from behind it, or sink down behind it */
      var pp = this.pop; pp.t += dt; var pu = Math.min(1, pp.t / 0.7), vis = pp.dir > 0 ? pu : 1 - pu;
      this.el.style.opacity = vis.toFixed(2);
      this.el.style.transform = this.el.style.webkitTransform = "translate3d(" + this.x.toFixed(1) + "px," + (this.w.floor + (1 - vis) * this.h * 0.5).toFixed(1) + "px,0)";
      if(pu >= 1){ this.pop = null; if(pp.dir < 0){ this.goAway(); return; } }
      else return;
    }
    if(this.g){ this.tickGag(dt); return; }
    if(!this.act) this.choose();
    if(!this.act || !this.a){                        /* pictures still arriving: stand in place for now */
      this.el.style.transform = this.el.style.webkitTransform = "translate3d(" + this.x.toFixed(1) + "px," + this.w.floor.toFixed(1) + "px,0)";
      var f0 = this.dir < 0 ? -1 : 1; this.inner.style.transform = this.inner.style.webkitTransform = "scale(" + f0 + ",1)";
      return;
    }
    var a = this.a, vmax = a.travel ? a.travel * this.h : 0;
    this.actT += dt; this.fT += dt * (a.travel ? Math.max(0.45, (this.spd || 0) / vmax) : 1);
    /* next painted frame: loops hold each pose a slightly different time, so they never tick like a metronome */
    var step = this.stepLen || 1 / (a.fps || 3);
    if(this.fT >= step){
      this.fT -= step; if(this.fT > step) this.fT = 0;
      this.stepLen = (a.once || a.cut) ? 1 / (a.fps || 3) : rnd(0.8, 1.25) / (a.fps || 3);
      if(a.shuffle){ var f, guard = 0; do { f = pick(a.shuffle); } while(f === this.frame && ++guard < 5); this.show(f); }
      else { this.idx++; if(a.once && this.idx >= a.seq.length) this.idx = a.seq.length - 1;
             var nf = a.seq[this.idx % a.seq.length]; if(a.fxOn && a.fxOn[nf] && nf !== this.frame) this.w.fx(a.fxOn[nf], this); this.show(nf, false, a.cut); }
    }
    /* travel */
    var done = false, H = this.h;
    if(a.travel){
      var d = this.to - this.x;
      if(Math.abs(d) > 1) this.dir = d > 0 ? 1 : -1;      /* never walks backwards, whatever turned it */
      var turning = this.fc != null && this.fc * this.dir < 0.6;
      var v = turning ? 0 : this.leaving ? vmax * dt : this.stride(vmax, d, dt);
      if(turning) this.spd = 0;
      if(Math.abs(d) <= v){ this.x = this.to; done = true; } else this.x += (d > 0 ? 1 : -1) * v;
    } else if(this.actT >= this.dur) done = true;
    /* motion: bob on the frame beat, sway, squash and stretch, hops */
    var beat = this.t * Math.PI * (a.fps || 3);
    /* walking bounces on each step; everything else breathes smoothly */
    var bA = this.ease("bA", a.bob || 0.012, dt), sA = this.ease("sA", a.sway || 1.2, dt);
    var ph = this.ph || (this.ph = rnd(0, 6));
    var bob = this.rep.fixed ? bA * H * Math.pow(Math.sin(this.t * 1.25 + ph), 2)
            : bA * H * (a.travel ? Math.abs(Math.sin(beat)) : Math.pow(Math.sin(beat * 0.5), 2));
    var hop = 0;
    if(a.hop && this.frame === a.hopOn){ this.hopT = (this.hopT || 0) + dt; hop = a.hop * H * Math.sin(Math.min(1, this.hopT / 0.45) * Math.PI); }
    else this.hopT = 0;
    var sway = sA * Math.sin(this.t * 1.7 + (this.ph || (this.ph = rnd(0, 6))));
    var sq = (this.rep.fixed ? 1 + 0.012 * Math.sin(this.t * 2.3 + ph) : 1 + 0.016 * Math.sin(beat * 2)) * this.settle();
    this.y = bob + hop;
    /* effects and lines */
    if(a.fx){ this.fxT -= dt; if(this.fxT <= 0){ this.fxT = a.fx === "smoke" ? 0.2 : a.fx === "dust" ? 0.14 : a.fx === "zzz" ? 1.1 : a.fx === "foam" ? 0.08 : a.fx === "pee" ? 0.1 : 0.55; this.w.fx(a.fx, this); } }
    if(this.sayLater >= 0 && this.actT >= this.sayLater && !this.said){ this.said = true; this.w.say(this, pick(a.say), a.fx === "pee"); }
    var flip = this.dir < 0 ? -1 : 1;
    this.el.style.transform = this.el.style.webkitTransform = "translate3d(" + this.x.toFixed(1) + "px," + (this.w.floor - this.y).toFixed(1) + "px,0)";
    this.inner.style.transform = this.inner.style.webkitTransform =
      "rotate(" + (sway * flip).toFixed(2) + "deg) scale(" + (this.facing(dt) * (2 - sq)).toFixed(3) + "," + sq.toFixed(3) + ")";
    this.sh.style.transform = this.sh.style.webkitTransform = "translate3d(0," + this.y.toFixed(1) + "px,0) scale(" + Math.max(0.4, 1 - this.y / H * 1.6).toFixed(2) + ",1)";
    if(this.name === "chef" && !this.atGrill) this.awayFor = (this.awayFor || 0) + dt;
    if(done){
      this.act = null;
      if(this.leaving){ this.goAway(); return; }
      if(this.returning){
        /* back at the barbecue: pick the tongs up again */
        this.returning = false; this.atGrill = true; this.dir = 1; this.x = this.w.grillX;
        this.w.grillShown(false); this.show("base", true); this.begin("grill"); return;
      }
      this.w.after(this);
    }
  };

  /* ------------------------------------------------------------ the stage --- */
  function World(stage, opts){
    this.stage = stage; this.zone = (opts && opts.zone) || "floor";
    this.buddies = []; this.parts = []; this.party = rnd(120, 240);
    this.gagT = this.zone === "floor" ? rnd(14, 24) : rnd(45, 70); this.deck = [];
    this.target = this.rollTarget(); this.targetT = rnd(35, 80); this.dirT = 1.5; this.churnT = rnd(18, 35);
    this.measure();
  }
  World.prototype.measure = function(){
    this.W = this.stage.clientWidth || 1280; this.H = this.stage.clientHeight || 200;
    var fixedZone = /^[a-z](floor|ledge)$/.test(this.zone), ledge = /ledge$/.test(this.zone);
    this.charH = ledge ? this.H * (fixedZone ? 1.15 : 1.0) : this.H * 0.9;
    this.floor = ledge ? this.H * (fixedZone ? 1.25 : 1.5) : this.H * (fixedZone ? 0.84 : 0.94);
    /* how far up the ladder goes: from the bar to the top of the beer list (about 25% down the screen) */
    var r = this.stage.getBoundingClientRect ? this.stage.getBoundingClientRect() : { top: 0 };
    this.climbH = Math.max(this.H, r.top + this.floor - (window.innerHeight || 1080) * 0.245);
    for(var i = 0; i < this.buddies.length; i++){
      var b = this.buddies[i]; b.size();
      /* fixed-spot characters keep their spot when the screen changes size (a phone turned sideways
         left the cowboy sitting under the sign) */
      if(b.rep.fixed && b.rep.slot != null) b.x = b.rep.slot * this.W;
      if(b.propOut) this.placeProp(b);
    }
  };
  World.prototype.rollTarget = function(){
    return this.zone === "ledge" ? pick([1, 1, 2, 2, 2, 0]) : pick([2, 3, 3, 4, 4, 2, 3]);
  };
  World.prototype.visible = function(){ var n = 0; for(var i = 0; i < this.buddies.length; i++) if(!this.buddies[i].away) n++; return n; };
  World.prototype.here = function(){ var out = [], i; for(i = 0; i < this.buddies.length; i++){ var b = this.buddies[i]; if(!b.away && !b.leaving) out.push(b); } return out; };
  /* keep 2-4 on the bar (0-2 on the beam): bring someone on or send someone off, at random */
  World.prototype.direct = function(dt){
    var i, here = this.here();
    this.targetT -= dt; if(this.targetT <= 0){ this.targetT = rnd(35, 80); this.target = this.rollTarget(); }
    for(i = 0; i < this.buddies.length; i++) if(this.buddies[i].away) this.buddies[i].awayT -= dt;
    this.churnT -= dt;
    this.dirT -= dt; if(this.dirT > 0) return; this.dirT = rnd(1.2, 3);
    if(here.length < this.target || (this.churnT <= 0 && here.length <= this.target)){
      var ready = [];
      /* only someone who can actually walk on (walk pictures arrived) - otherwise they'd sit just off-screen */
      for(i = 0; i < this.buddies.length; i++) if(this.buddies[i].away && this.buddies[i].awayT <= 0 && (this.zone === "ledge" || moveAct(this.buddies[i]))) ready.push(this.buddies[i]);
      if(ready.length && this.visible() < (this.zone === "ledge" ? 2 : 4)){ pick(ready).enter(); if(this.churnT <= 0 && here.length >= this.target) this.sendOff(); return; }
    }
    if(here.length > this.target || this.churnT <= 0){ this.sendOff(); }
  };
  World.prototype.sendOff = function(){
    var c = [], here = this.here(), i;
    for(i = 0; i < here.length; i++) if(!here[i].g && !(here[i].a && here[i].a.travel) && moveAct(here[i])) c.push(here[i]);
    if(c.length){ pick(c).exit(); this.churnT = rnd(18, 40); }
  };
  /* the ladder for the ladder gag: one per stage, drawn behind the climber */
  World.prototype.ladder = function(b, mode, u){
    if(!this.lad){
      var L = this.lad = document.createElement("div"); L.className = "bb2-ladder";
      var im = document.createElement("img"); im.alt = ""; im.src = BASE.replace(/chars\/$/, "") + "ladder.webp";
      im.onerror = function(){ L.className += " drawn"; im.style.display = "none"; };
      L.appendChild(im); this.stage.insertBefore(L, this.stage.firstChild);
    }
    var L2 = this.lad, h = this.climbH + b.h * 0.25, w = Math.max(26, b.wd * 0.32);
    var ang = mode === "raise" ? -90 * (1 - (u < 1 ? u * u * (3 - 2 * u) : 1)) : -90 * (u * u * (3 - 2 * u));
    L2.style.display = "block";
    L2.style.width = w + "px"; L2.style.height = h + "px"; L2.style.marginLeft = (-w / 2) + "px"; L2.style.marginTop = (-h) + "px";
    L2.style.transform = L2.style.webkitTransform = "translate3d(" + b.x.toFixed(1) + "px," + this.floor.toFixed(1) + "px,0) rotate(" + (ang * b.dir).toFixed(1) + "deg)";
    if(mode === "lower" && u >= 1) L2.style.display = "none";
  };
  World.prototype.makeProp = function(b){
    var g = document.createElement("div"); g.className = "bb2 bb2-prop";
    var gi = document.createElement("div"); gi.className = "bb2-in";
    var im = document.createElement("img"); im.alt = ""; im.src = BASE + "prop-" + b.name + ".webp?v=" + CAST[b.name].v; im.style.opacity = 1;
    gi.appendChild(im); g.appendChild(gi); this.stage.insertBefore(g, this.stage.firstChild);
    g.style.display = "none"; b.prop = g; b.size();
  };
  World.prototype.placeProp = function(b){
    if(!b.prop) return;
    b.prop.style.transform = b.prop.style.webkitTransform = "translate3d(" + (b.rep.slot * this.W).toFixed(1) + "px," + this.floor.toFixed(1) + "px,0)";
  };
  World.prototype.grillShown = function(on){ if(this.grill) this.grill.style.display = on ? "" : "none"; };
  /* a while after the board starts: make the stream's drawing surface and fetch the snowman's and the judges' pictures, so nothing new happens at showtime */
  World.prototype.readyPee = function(){
    var w = this, i, b, k, q, n;
    for(i = 0; i < w.buddies.length; i++){ b = w.buddies[i];
      if(b.rep.pee) peeCanvas(w, b.h);
      if(b.rep.donut) donutReady(w, b);
      for(k in b.rep) if(/^(pee|judge)/.test(k)){ q = b.rep[k].seq || []; for(n = 0; n < q.length; n++) want(b.name, q[n]); } }
  };
  World.prototype.castFixed = function(){
    for(var k in ACTS) if(ACTS.hasOwnProperty(k) && ACTS[k].zone === this.zone && CAST[k]){
      var b = new Buddy(this, k, ACTS[k].slot * this.W); b.dir = 1; b.t = rnd(0, 20); this.buddies.push(b);
      if(b.rep.fixed && b.rep.slot != null && CAST[k].prop) this.makeProp(b);   /* the boat / cauldron / grill stays put on outings */
    }
  };
  World.prototype.cast = function(){
    if(/^[a-z](floor|ledge)$/.test(this.zone)){ if(!this.buddies.length) this.castFixed(); return; }
    var want = [], k, i;
    for(k in ACTS) if(ACTS.hasOwnProperty(k) && ACTS[k].zone === this.zone && CAST[k]) want.push(k);
    if(this.buddies.length) return;
    var W = this.W;
    if(this.zone === "ledge"){
      for(i = 0; i < want.length; i++) this.buddies.push(new Buddy(this, want[i], (i % 2 ? rnd(0.79, 0.85) : rnd(0.14, 0.2)) * W));
    } else {
      var spots = [0.1, 0.27, 0.6, 0.75, 0.9], j = 0;
      for(i = 0; i < want.length; i++){
        var x = want[i] === "chef" ? 0.4 : spots[j++ % spots.length];
        this.buddies.push(new Buddy(this, want[i], x * W));
      }
    }
    for(i = 0; i < this.buddies.length; i++){ var b = this.buddies[i]; b.dir = b.x > W / 2 ? -1 : 1; b.t = rnd(0, 20); }
    var chef = this.get("chef");
    if(chef){
      chef.atGrill = true; chef.dir = 1; this.grillX = chef.x;
      if(!chef.rep.anchored){
        /* the grill on its own, drawn exactly where the chef's painted grill sits */
        var g = this.grill = document.createElement("div"); g.className = "bb2 bb2-prop";
        var gi = document.createElement("div"); gi.className = "bb2-in";
        var im = document.createElement("img"); im.alt = ""; im.src = BASE + "prop-grill.webp?v=" + CAST.chef.v; im.style.opacity = 1;
        gi.appendChild(im); g.appendChild(gi); this.stage.insertBefore(g, this.stage.firstChild);
        chef.prop = g; chef.size();
        g.style.transform = g.style.webkitTransform = "translate3d(" + this.grillX.toFixed(1) + "px," + this.floor.toFixed(1) + "px,0)";
        g.style.display = "none";
      }
    }
    /* painted-prop characters (Dark chef's grill, the boat, the cauldron...): the prop alone, left at the
       slot while they're off on an outing, so props never vanish or walk off with them (Jesse 12-14) */
    for(i = 0; i < this.buddies.length; i++){
      var pb = this.buddies[i];
      if(pb.name !== "chef" && pb.rep.fixed && pb.rep.slot != null && CAST[pb.name] && CAST[pb.name].prop) this.makeProp(pb);
    }
    /* only some start on screen; the rest turn up later */
    /* the chef is always at his barbecue; of the rest, only some start on screen */
    var order = this.buddies.slice().sort(function(a, b){ return (b.rep.anchored ? 1 : 0) - (a.rep.anchored ? 1 : 0) || Math.random() - 0.5; });
    for(i = 0; i < order.length; i++){
      if(order[i].rep.anchored){ order[i].dir = 1; continue; }
      if(i >= this.target){ order[i].goAway(); order[i].awayT = rnd(4, 40); }
    }
  };
  /* has it done this act in its last few turns? (scripted reactions respect the no-repeat memory too) */
  function recent(b, act){ var h = b.hist || [], i; for(i = Math.max(0, h.length - 3); i < h.length; i++) if(h[i] === act) return true; return false; }
  /* when one finishes, sometimes another reacts, so they seem to notice each other */
  /* Dark (Jesse 12-13): when one finishes something, a neighbour or two reacts with a pose they
     already have: applause after a song, laughing at the chef's flare, toasting each other back */
  var SONG = [["dlounge", "toast2"], ["dbottle", "toast"], ["dcowboy", "boots2"], ["dchef", "dance"], ["dlounge", "wave2"], ["dcowboy", "thumbs"]];
  var DREACT = {
    "dguitar:strum": SONG, "dguitar:shred": SONG, "dguitar:sing": SONG, "dguitar:ballad2": SONG, "dguitar:request2": SONG,
    "dguitar:snap": [["dlounge", "laugh"], ["dbottle", "kick"]],
    "dchef:flare": [["dlounge", "laugh"], ["dbottle", "kick"], ["dcowboy", "scout2"]],
    "dchef:juggle2": [["dcowboy", "thumbs"], ["dlounge", "wave2"], ["dbottle", "wave2"]],
    "dchef:stack2": [["dcowboy", "scout2"], ["dbottle", "wave2"]],
    "dchef:smoke2": [["dlounge", "laugh"]],
    "dbottle:toast": [["dlounge", "toast2"], ["dcowboy", "thumbs"]],
    "dlounge:toast2": [["dbottle", "toast"]],
    "dlounge:selfie": [["dbottle", "wave2"], ["dcowboy", "tip2"]],
    "dlounge:tip": [["dbottle", "kick"], ["dguitar", "shades"]],
    "dcowboy:tip2": [["dlounge", "wave2"]],
    "dcowboy:harmonica": [["dguitar", "drum2"], ["dbottle", "tune2"]],
    "dbottle:balance": [["dcowboy", "thumbs"], ["dlounge", "laugh"]],
    "dbottle:tune2": [["dcowboy", "boots2"]],
    "cwarrior:roar": [["cboar", "squeal"], ["cmaiden", "cry"], ["cghost", "laugh"]],
    "cwarrior:horn": [["cmaiden", "horn"]], "cmaiden:horn": [["cwarrior", "horn"]],
    "cghost:boo": [["cboar", "squeal"], ["cwizard", "sneeze"], ["cwarrior", "roar"]],
    "cwizard:cast": [["cghost", "swirl"], ["cboar", "squeal"], ["cmaiden", "twirl"]],
    "cwizard:sneeze": [["cghost", "laugh"], ["cwarrior", "flex"]],
    "cboar:roll": [["cghost", "laugh"]], "cmaiden:cry": [["cwarrior", "roar"]]
  };
  function anyone(name){ for(var i = 0; i < worlds.length; i++){ var b = worlds[i].get(name); if(b) return b; } return null; }
  /* can this one drop what it's doing to react? (never mid-gag, never mid-story) */
  function free(b){ return b && !b.g && !b.away && (!b.a || !b.a.once || b.actT > b.dur * 0.8 || b.act === "idle"); }
  function darkReact(b){
    var list = DREACT[b.name + ":" + b.lastAct]; if(!list || Math.random() > 0.75) return;
    var order = list.slice().sort(function(){ return Math.random() - 0.5; }), n = Math.random() < 0.4 ? 2 : 1, used = {};
    for(var i = 0; i < order.length && n > 0; i++){
      var r = anyone(order[i][0]), act = order[i][1];
      if(!r || r === b || used[r.name] || !free(r) || !usable(r, act) || recent(r, act)) continue;
      used[r.name] = 1; n--;
      r.pend = { act: act, t: rnd(0.15, 0.9) };            /* a beat later, like they noticed */
    }
  }
  World.prototype.after = function(b){
    var g;
    if(b.rep.fixed){ darkReact(b); return; }
    if(b.name === "guitar" && b.lastAct === "walk" && !recent(b, "play") && Math.random() < 0.55){ b.begin("play"); (b.hist || (b.hist = [])).push("play"); this.join("dancer", b); return; }
    if(b.name === "guitar" && b.lastAct === "play" && !recent(b, "bow") && Math.random() < 0.4){ b.begin("bow"); var s = this.get("stout"); if(s && !s.away && !s.leaving && s.act !== "walk") s.begin("cheers"); return; }
    if(b.name === "skater" && b.lastAct === "ride" && Math.random() < 0.45){ b.exit(); return; }
    if(b.name === "skater" && Math.random() < 0.3){ var c = this.get("cowboy"); if(c && !c.away && !c.leaving && c.act !== "walk") c.begin("tip"); }
    if(b.name === "dancer" && Math.random() < 0.25){ g = this.get("guitar"); if(g && !g.away && g.act !== "walk"){ b.begin("walk", { to: g.x + (g.x > this.W / 2 ? -1 : 1) * g.wd * 1.1 }); b.joinThen = "dance"; return; } }
  };
  World.prototype.join = function(name, near){
    var d = this.get(name); if(!d || d.away || d.leaving || d.g || d.act === "walk" || d.act === "ride") return;
    var side = near.x > this.W / 2 ? -1 : 1;
    d.begin("walk", { to: near.x + side * near.wd * 1.15 });
    d.joinThen = "dance";
  };
  /* the next gag: a shuffled deck, so every gag comes round before any repeats */
  World.prototype.runGag = function(){
    if(!this.deck.length){
      for(var k in GAGS) if(GAGS.hasOwnProperty(k)){
        var b = this.get(GAGS[k].who), ok = !!b;
        if(ok) for(var i = 0; i < GAGS[k].steps.length; i++){
          var f = GAGS[k].steps[i].f, fl = typeof f === "string" ? [f] : f;
          for(var q = 0; q < fl.length; q++) if(!ready(b.name, fl[q])) ok = false;     /* every painted frame must have arrived */
        }
        if(ok) this.deck.push(k);
      }
      for(var j = this.deck.length - 1; j > 0; j--){ var r = Math.floor(Math.random() * (j + 1)), t = this.deck[j]; this.deck[j] = this.deck[r]; this.deck[r] = t; }
      if(!this.deck.length) return;
    }
    for(var tries = 0; tries < this.deck.length; tries++){
      var name = this.deck.shift(), G = GAGS[name], who = this.get(G.who);
      if(who && !who.g && !who.leaving && (!who.away || G.enters) && !(who.a && who.a.travel && !who.away) && !(G.needsGrill && !who.atGrill)){
        if(who.away){ if(this.visible() >= 4){ this.deck.push(name); continue; } who.enter(name); }
        else if(G.enters){ this.deck.push(name); continue; } else who.gag(name);
        return;
      }
      this.deck.push(name);
    }
    this.gagT = 6;                         /* nobody free for a gag: try again shortly */
  };
  /* everyone nearby (on either stage) reacts to a gag */
  World.prototype.react = function(map, src){
    for(var w = 0; w < worlds.length; w++) for(var n in map) if(map.hasOwnProperty(n)){
      var b = worlds[w].get(n);
      if(b && b !== src && !b.g && !b.away && !b.leaving && b.act !== "ride" && !(b.name === "chef" && !b.atGrill)){
        if(map[n] === "walk"){ if(!(b.a && b.a.travel) && moveAct(b)) b.begin(moveAct(b), { to: src.x + (src.x > b.x ? -1 : 1) * src.wd * 1.2 }); continue; }
        b.begin(map[n]);
        if(b.rep[map[n]] && worlds[w] === this && !b.rep.anchored && !(b.a && b.a.travel)) b.dir = src.x > b.x ? 1 : -1;
      }
    }
  };
  World.prototype.get = function(n){ for(var i = 0; i < this.buddies.length; i++) if(this.buddies[i].name === n) return this.buddies[i]; return null; };

  /* speech bubbles + effects are plain DOM moved with transforms */
  var BEERS = [];
  var BEERLINES = ["That {b} is going fast!", "Who's trying the {b}?", "Another {b}, please!", "{b}? Yes please.",
                   "Cheers to the {b}!", "Have you tried the {b}?", "{b} for me!", "Mmm, {b}..."];
  var CELTLINES = ["A wee dram of the {b}?", "Pour me a {b}, lad!", "The {b} is braw!", "Who's for a {b}?", "{b}! Sláinte!",
                   "By the old gods, that {b}!", "Another {b} for the clan!"];
  function beerLine(b){
    if(!BEERS.length) return null;
    var wl = b && WORLD_OF[b.name] && WORLDS[WORLD_OF[b.name]].beerlines, set = wl && wl.length && Math.random() < 0.6 ? wl : (b && /^c(warrior|ghost|wizard|boar|maiden)$/.test(b.name) ? CELTLINES : BEERLINES);
    return pick(set).replace("{b}", pick(BEERS));
  }
  var SHOW = 0;
  World.prototype.say = function(b, text, keep){
    if(!keep && Date.now() < SHOW) return;
    if(smokoT > 0 && !smokoTalk) return;                /* smoko: only the moaning in the huddle */
    if(!keep && text && text.charAt(0) !== "*") text = moodLine(text);
    /* now and then they talk about what's actually on tap */
    if(!keep && text && text.charAt(0) !== "*" && BEERS.length && b.name !== "cboar" && Math.random() < 0.28) text = beerLine(b) || text;
    var d = document.createElement("div"); d.className = "bb2-say"; d.textContent = text;
    this.stage.appendChild(d);
    this.parts.push({ el: d, t: 0, life: 2.6, follow: b, kind: "say" });
  };
  var PEE = { x: 0.312, y: 0.162 };      /* carrot tip, in character heights from his middle / the floor */
  /* The snowman's stream (Jesse 12-25: "a clean stream and drops"): drawn on one small canvas. Every bit of liquid follows
     its own arc from the carrot tip, at the pressure it left with, so the arc grows, wavers and dribbles out like the real
     thing; past halfway down it breaks into drops, with a little splash and a pool of melted yellow snow. */
  function hash(n){ var v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }
  /* one drawing surface, made when the board starts and kept (a Fire TV went black for a moment when it was created mid-show);
     willReadFrequently keeps it off the graphics chip */
  function peeCanvas(w, H){
    if(w.peeC && w.peeC.H === H && w.peeC.el.parentNode === w.stage) return w.peeC;
    if(w.peeC && w.peeC.el.parentNode) w.peeC.el.parentNode.removeChild(w.peeC.el);
    var c = document.createElement("canvas"); c.width = Math.round(H * 3.3); c.height = Math.round(H * 1.12); c.className = "bb2-fx";
    c.style.zIndex = 4; w.stage.appendChild(c);
    var g = null; try { g = c.getContext("2d", { willReadFrequently: true }); } catch(e){} if(!g) g = c.getContext("2d");
    g.clearRect(0, 0, c.width, c.height);
    return (w.peeC = { el: c, g: g, H: H });
  }
  function peeStart(w, b){
    var a = b.a, i, H = b.h, C = peeCanvas(w, H), segs = [], cur = null, p;
    for(i = 0; i < a.seq.length; i++){                     /* he's going whenever a "going" pose is up; the shake stops it */
      if(/^(pee[23]|peelid\d|peesip\d|peehnd[12])$/.test(a.seq[i])){ if(!cur) segs.push(cur = [i / a.fps + 0.2 - b.actT, 0]); cur[1] = (i + 1) / a.fps - b.actT; }
      else cur = null;
    }
    segs = segs.filter(function(q){ return q[1] - q[0] > 1.2; });          /* the pause after shaking is not another go */
    p = { el: C.el, g: C.g, keep: true, kind: "stream", b: b, act: a, x: b.x, t: 0, H: H, segs: segs, on: segs[0][0], off: segs[segs.length - 1][1], big: a.big || 1 };
    if(a.write) { p.text = pick(a.write); p.wOn = p.on + 0.7; p.wOff = p.off - 1.5; }
    p.life = p.off + (p.text ? 18 : 9); return p;
  }
  function seg(p, t){ for(var i = 0; i < p.segs.length; i++) if(t > p.segs[i][0] && t < p.segs[i][1]) return p.segs[i]; return null; }
  var PG = 3.2, TX = 0.62, TW = 1.95;                      /* gravity; where the writing starts and how long it is, in character heights from the tip */
  function peeLand(f){ return (0.8 * f + Math.sqrt(0.64 * f * f + 2 * PG * PEE.y)) / PG; }
  function peeReach(f){ return 0.66 * f * peeLand(f); }
  /* how far through the writing the stream is at landing time t, 0..1 */
  function wrote(p, t){ return Math.max(0, Math.min(1, (t - p.wOn) / (p.wOff - p.wOn))); }
  /* how hard it's flowing: quick start, a slight waver, then fading with two last spurts */
  function peeFlow(p, t){
    var q = seg(p, t); if(!q) return 0;
    var s = t - q[0], e = q[1] - t, f = Math.min(1, s / 0.45), k; f = f * (2 - f);
    if(p.text && t > p.wOn - 0.5 && t < p.wOff){           /* aiming: just enough push to land on the next letter, with a wiggle for the pen */
      var want = TX + TW * wrote(p, t) + 0.035 * Math.sin(t * 13), lo = 0.2, hi = 4;
      for(k = 0; k < 14; k++){ var m = (lo + hi) / 2; if(peeReach(m) < want) lo = m; else hi = m; }
      return lo;
    }
    if(e < 1.3) f *= e > 0.75 ? 0.35 + 0.65 * (e - 0.75) / 0.55 : e > 0.55 ? 0 : e > 0.32 ? 0.5 : e > 0.2 ? 0 : 0.3;
    return f * (1 + 0.035 * Math.sin(t * 5.1) + 0.02 * Math.sin(t * 11.3));
  }
  function peeDraw(p){
    var H = p.H, g = p.g, t = p.t, fl = H * 1.0, x0 = H * 0.06, y0 = fl - H * PEE.y, G = PG, i, a, f, q, r, k, tau;
    g.clearRect(0, 0, p.el.width, p.el.height);
    function at(f, a){ return [x0 + H * 0.66 * f * a, y0 + H * (-0.8 * f * a + G * a * a / 2)]; }
    function drop(x, y, r, vx, vy){        /* a drop stretched along the way it's falling, with a glint */
      var m = Math.min(1.7, 1 + Math.sqrt(vx * vx + vy * vy) * 0.35);
      g.save(); g.translate(x, y); g.rotate(Math.atan2(vy, vx)); g.scale(m, 1 / Math.sqrt(m));
      g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fillStyle = "rgba(236,172,16,.95)"; g.fill();
      g.beginPath(); g.arc(r * 0.05, -r * 0.12, r * 0.72, 0, 6.3); g.fillStyle = "rgba(255,218,70,.95)"; g.fill();
      g.beginPath(); g.arc(r * 0.2, -r * 0.35, r * 0.26, 0, 6.3); g.fillStyle = "rgba(255,252,225,.95)"; g.fill(); g.restore();
    }
    var L1 = peeLand(1), end = at(1, L1), fade = Math.min(1, (p.life - t) / 3), wetT = 0, wet, steamX, steamA;
    for(i = 0; i < p.segs.length; i++) wetT += Math.max(0, Math.min(t - L1, p.segs[i][1]) - p.segs[i][0]);
    wet = Math.min(1, wetT / 5) * (p.text ? 0.12 : 1) ; steamX = end[0]; steamA = Math.min(1, wetT / 2) * fade;
    if(wet > 0 && !p.text){                /* the pool: keeps spreading the longer he goes */
      var rw = H * (0.05 + 0.17 * Math.sqrt(Math.min(wetT / 5, 1) + Math.max(0, wetT - 5) / 5 * 0.9)), rh = rw * 0.17, px = end[0] - H * 0.01, py = fl + H * 0.012;
      if(rh > H * 0.055) rh = H * 0.055;
      g.save(); g.globalAlpha = Math.min(1, wetT * 2.4) * fade; g.translate(px + Math.max(0, rw - H * 0.3) * 0.7, py); g.scale(1, rh / rw);
      q = g.createRadialGradient(0, 0, 0, 0, 0, rw);
      q.addColorStop(0, "rgba(246,190,28,.92)"); q.addColorStop(0.6, "rgba(252,208,58,.85)"); q.addColorStop(0.85, "rgba(255,230,130,.6)"); q.addColorStop(1, "rgba(255,244,200,0)");
      g.fillStyle = q; g.beginPath(); g.arc(0, 0, rw, 0, 6.3); g.fill();
      if(g.ellipse){ g.beginPath(); g.ellipse(-rw * 0.25, -rw * 0.3, rw * 0.38, rw * 0.13, 0, 0, 6.3); g.fillStyle = "rgba(255,253,230,.55)"; g.fill(); }
      if(peeFlow(p, t - L1) > 0.1) for(k = 0; k < 2; k++){ var rp = (t * 1.6 + k / 2) % 1; g.beginPath(); g.arc(0, 0, rw * (0.15 + 0.6 * rp), 0, 6.3); g.lineWidth = H * 0.012; g.strokeStyle = "rgba(255,250,215," + (0.5 * (1 - rp)).toFixed(2) + ")"; g.stroke(); }
      g.restore();
    }
    if(p.text && t > p.wOn){               /* the writing: a strip of snow, melted yellow letter by letter where it lands */
      var u = wrote(p, t - 0.1), wx = x0 + H * TX, ww = H * TW, fs;
      g.save(); g.globalAlpha = fade * Math.min(1, (t - p.wOn) * 3);
      g.translate(wx + ww / 2, fl - H * 0.005); g.scale(1, 0.105); q = g.createRadialGradient(0, 0, ww * 0.3, 0, 0, ww * 0.58);
      q.addColorStop(0, "rgba(250,252,255,.96)"); q.addColorStop(0.75, "rgba(232,240,252,.92)"); q.addColorStop(1, "rgba(232,240,252,0)");
      g.fillStyle = q; g.beginPath(); g.arc(0, 0, ww * 0.58, 0, 6.3); g.fill(); g.restore();
      g.save(); g.globalAlpha = fade; g.beginPath(); g.rect(wx - H * 0.05, 0, ww * u + H * 0.07, p.el.height); g.clip();
      fs = H * 0.27; g.font = fs + "px 'Permanent Marker',cursive"; k = Math.min(1.25, ww / Math.max(1, g.measureText(p.text).width));
      g.translate(wx, fl + H * 0.045); g.transform(k, 0, -0.18, 0.62, 0, 0); g.textBaseline = "alphabetic";
      g.lineJoin = "round"; g.lineWidth = fs * 0.2; g.strokeStyle = "rgba(255,214,40,.95)"; g.strokeText(p.text, 0, 0);
      g.fillStyle = "rgb(168,96,0)"; g.fillText(p.text, 0, 0); g.restore();
      steamX = wx + ww * u * 0.6;
    }
    if(steamA > 0.05) for(k = 0; k < 5; k++){      /* it's warm, and it's cold out */
      var sp = (t * 0.32 + k * 0.2) % 1, sr = H * (0.035 + 0.075 * sp), sxx = steamX + H * ((hash(k) - 0.5) * 0.3 + 0.05 * Math.sin(t * 1.4 + k * 2)), syy = fl - H * (0.02 + 0.42 * sp);
      q = g.createRadialGradient(sxx, syy, 0, sxx, syy, sr); q.addColorStop(0, "rgba(255,255,255," + (0.26 * steamA * Math.sin(Math.PI * sp)).toFixed(3) + ")"); q.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = q; g.beginPath(); g.arc(sxx, syy, sr, 0, 6.3); g.fill(); }
    if(t < p.on || t > p.off + 2) return;
    /* the unbroken part: a tapering ribbon, smooth edges, a light line along the top */
    var pts = [], N = 26, brk = 0.62, fn = peeFlow(p, t), Lm = Math.max(L1, peeLand(fn));
    for(i = 0; i <= N; i++){ a = i / N * Lm * brk; f = peeFlow(p, t - a); if(f < 0.12){ pts.push(null); continue; }
      q = at(f, a); r = H * 0.0185 * (0.75 + 0.25 * Math.min(1.3, f)) * (1 - 0.38 * i / N) * (1 + 0.1 * Math.sin(i * 0.9 - t * 22)); pts.push([q[0], q[1], r]); }
    function ribbon(w, dy, col){
      g.strokeStyle = col; g.lineCap = "round";
      for(var i = 1; i < pts.length; i++){ var A = pts[i - 1], B = pts[i]; if(!A || !B) continue;
        g.lineWidth = Math.max(0.6, (A[2] + B[2]) * w); g.beginPath(); g.moveTo(A[0], A[1] + A[2] * dy); g.lineTo(B[0], B[1] + B[2] * dy); g.stroke(); }
    }
    ribbon(1, 0, "rgb(232,166,14)"); ribbon(0.68, -0.14, "rgb(255,214,62)"); ribbon(0.2, -0.45, "rgb(255,249,214)");
    /* then it beads into drops; each one keeps its own size and falls the whole way */
    var rate = 30, k0 = Math.ceil((t - Lm * 1.1) * rate), k1 = Math.floor((t - Lm * brk * 0.9) * rate);
    for(k = k0; k <= k1; k++){ tau = k / rate; f = peeFlow(p, tau); if(f < 0.12) continue; a = t - tau; if(a > peeLand(f)) continue;
      q = at(f, a); r = H * (0.0105 + 0.007 * hash(k)); drop(q[0] + (hash(k + 9) - 0.5) * H * 0.012, q[1], r, 0.66 * f, -0.8 * f + G * a); }
    /* splash */
    for(k = Math.ceil((t - 0.4) * 22); k <= t * 22; k++){ tau = k / 22; f = peeFlow(p, tau - Lm); if(f < 0.12) continue; a = t - tau;
      var lx = at(f, peeLand(f))[0], sx = (hash(k * 3) - 0.42) * 0.5, sy = 0.3 + 0.35 * hash(k * 5), yy = -sy * a + G * a * a / 2; if(yy > 0) continue;
      drop(lx + H * sx * a, fl + H * yy, H * (0.0055 + 0.0045 * hash(k * 7)), sx, -sy + G * a); }
    /* the last few drips off the end as he shakes it */
    for(i = 0; i < p.segs.length; i++) for(k = 0; k < 4; k++){ a = t - (p.segs[i][1] + 0.12 + k * 0.23); if(a < 0) continue; var dx = (k % 2 ? 0.16 : 0.3) * a, dy = -0.25 * a + G * a * a / 2; if(dy > PEE.y) continue;
      drop(x0 + H * dx, y0 + H * dy, H * 0.013, k % 2 ? 0.16 : 0.3, -0.25 + G * a); }
  }
  /* the others notice: shock, disgust, laughing, and a score out of ten when he's done (painted "judge" sheets) */
  var HECKLE = { xsanta: ["Naughty list. Straight on it.", "Put it away, you filthy animal!", "I've got to walk through that!"],
    xreindeer: ["Mate. I EAT snow.", "Watch the bloody hooves!", "And they say I've got a red nose."],
    xelf: ["I'm not fucking cleaning that.", "That's going in the staff report.", "Not on the presents!"],
    xjumper: ["Better out than in!", "Get in there, son!", "Mum, don't look."] };
  var STILL = ["Is he STILL going?!", "How many did he have?!", "Someone time this.", "Fucking hell, mate."];
  var SCORES = { xsanta: ["2. Coal for you."], xreindeer: ["Solid 8. Good arc."], xelf: ["9! Lost a point for splashing."], xjumper: ["10! Beautiful technique."] };
  function audience(b, p){
    var c = crew().filter(function(m){ return m !== b && !m.away && !m.g && !m.guest && m.rep.judge; }), i, k, talk = [];
    p.watch = [];
    for(i = c.length - 1; i >= 0; i--){ var okj = true; for(k = 1; k <= 4; k++) if(!ready(c[i].name, "judge" + k)){ want(c[i].name, "judge" + k, true); okj = false; } if(!okj) c.splice(i, 1); }
    c.sort(function(){ return Math.random() - 0.5; });
    for(i = 0; i < c.length; i++){
      var m = c[i], a = m.rep.judge, start = p.on + 0.5 + 0.3 * i, score = p.off + 0.7 + 0.45 * i, n = Math.max(8, Math.round((score - start) * 2)), sq = [], f = 1;
      for(k = 0; k < n; k++){ f = k < 3 ? 1 : k < 6 ? 2 : Math.floor((k - 6) / 4) % 3 === 1 ? 2 : 3; sq.push("judge" + f); }
      for(k = 0; k < 8; k++) sq.push("judge4"); sq.push("base");
      a.seq = sq; a.fps = 2; a.once = true; a.dur = [sq.length / 2, sq.length / 2];
      p.watch.push({ m: m, a: a, t: start, end: start + sq.length / 2 });
      talk.push({ m: m, t: start + 0.8 + i * 2.1, s: HECKLE[m.name] });
    }
    p.talk = talk.filter(function(x){ return x.t < p.off - 0.4; }).slice(0, p.off - p.on > 9 ? 4 : 2);
    if(p.off - p.on > 13) for(i = 0; i < 2 && c.length; i++) p.talk.push({ m: pick(c), t: p.on + 9.6 + i * 3.2, s: STILL });
    if(c.length){ i = pick(c); p.talk.push({ m: i, t: p.off + 2.6, s: SCORES[i.name] }); }
  }
  /* ---- the panel van's donuts (Australia Day). ~30 painted headings (buddies/spin.js, made by vandonut_build.py), driven by the
     clock and not by a frame count: the position moves on every screen refresh, and between two paintings the van is stretched and
     tilted to the exact angle it should be at, so it turns instead of ticking round. Angles: 0 = facing right, 90 = at you, 270 = away. */
  var DON = { rev: 1.6, up: 1.8, laps: 5, lap: 2, down: 2.2, E: 0.34, R: 0.72, flat: 0.22, drift: 26, shift: 0.5, puffs: 36 };
  DON.cruise = DON.laps * DON.lap - (DON.up + DON.down) / 2;
  DON.end = DON.rev + DON.up + DON.cruise + DON.down;
  function smooth(u){ return u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u); }
  function smoothInt(u){ return u <= 0 ? 0 : u >= 1 ? 0.5 + (u - 1) : u * u * u - u * u * u * u / 2; }      /* distance covered while speeding up */
  function donutReady(w, b){
    var S = (window.BEER_SPIN || {})[b.name], D = w.don, i;
    if(!S) return null;
    if(!D){
      D = w.don = { S: S, pics: [], got: 0, puffs: [] };
      var c = D.el = document.createElement("canvas"); c.width = S.w; c.height = S.h; c.className = "bb2-fx";
      c.style.cssText = "z-index:3;opacity:0;will-change:transform,opacity;-webkit-transform-origin:0 0;transform-origin:0 0";
      try { D.g = c.getContext("2d", { willReadFrequently: true }); } catch(e){} if(!D.g) D.g = c.getContext("2d");
      var sh = D.sh = document.createElement("div"); sh.className = "bb2-fx";
      sh.style.cssText = "z-index:1;opacity:0;width:200px;height:60px;margin:-30px 0 0 -100px;border-radius:50%;will-change:transform,opacity;background:radial-gradient(closest-side,rgba(40,10,0,.6),rgba(40,10,0,.42) 60%,rgba(40,10,0,0))";
      w.stage.appendChild(sh); w.stage.appendChild(c);
      for(i = 0; i < DON.puffs; i++){
        var pf = document.createElement("img"); pf.alt = ""; pf.className = "bb2-fx"; pf.src = BASE.replace(/chars\/$/, "") + "puff" + (i % 3) + ".webp?v=" + S.v;
        pf.style.cssText = "width:200px;height:200px;margin:-100px 0 0 -100px;opacity:0;will-change:transform,opacity"; w.stage.appendChild(pf);
        D.puffs.push({ el: pf, t: 9, life: 1 });
      }
      S.a.forEach(function(_, n){
        var im = new Image(); im.onload = function(){
          var ok = function(p){ D.pics[n] = p; D.got++; };
          if(window.createImageBitmap) createImageBitmap(im).then(ok, function(){ ok(im); }); else ok(im);
        }; im.src = BASE + b.name + "-spin" + n + ".webp?v=" + S.v;
      });
    }
    return D.got === S.a.length ? D : null;
  }
  /* a = the exact heading. The table (one row a degree) says which painting to show and the stretch and tilt that put it on the
     smooth outline; between degrees it slides, so the hand-over from one painting to the next has no jump. */
  function donutDraw(D, a){
    var M = D.S.m, i = Math.floor(a) % 360, u = a - Math.floor(a), p = M[i], q = M[(i + 1) % 360], o = [0], n;
    if(q[0] !== p[0]) q = p;
    for(n = 1; n < 6; n++) o.push(p[n] + (q[n] - p[n]) * u);
    if(p[0] !== D.on){ D.on = p[0]; D.g.clearRect(0, 0, D.S.w, D.S.h); D.g.drawImage(D.pics[p[0]], 0, 0); }
    return o;
  }
  function donutStart(w, b){
    var D = donutReady(w, b); if(!D) return null;
    return { kind: "donut", el: D.el, D: D, keep: true, b: b, act: b.a, x0: b.x, t: 0, life: DON.end + 2.6, puffT: 0, pn: 0, fade: 1 };
  }
  function donutTick(w, p, dt){
    var D = p.D, S = D.S, b = p.b, H = b.h, q = H / 320 * 1.48 / 1.2, r = Math.PI / 180, t = p.t, i, f;
    if(b.a !== p.act && !p.cut && t < DON.end) p.cut = t;                    /* called away mid-skid: fade back to the parked van */
    var run = !p.cut && t < DON.end;
    if(run) { SHOW = Date.now() + 1500; roamT = Math.max(roamT, 15); groupT = Math.max(groupT, 15); }
    var t1 = t - DON.rev, om = 360 / DON.lap, turn = 0, on = 0;
    if(t1 > 0){
      turn = om * (DON.up * smoothInt(Math.min(1, t1 / DON.up)) + clamp(t1 - DON.up, 0, DON.cruise));
      var t2 = t1 - DON.up - DON.cruise;
      if(t2 > 0) turn += om * DON.down * (0.5 - smoothInt(1 - Math.min(1, t2 / DON.down)));
      on = t2 > 0 ? 1 - smooth(t2 / DON.down) : smooth(t1 / DON.up);
    }
    var wide = smooth(t1 / (DON.up * 1.5)) * (1 - smooth((t1 - DON.up - DON.cruise + 1) / (DON.down + 1)));     /* the circle opens out and closes again */
    var R = DON.R * H * wide, x = p.x0 + DON.shift * H * wide + R * Math.sin(turn * r), y = w.floor - R * DON.flat * (1 - Math.cos(turn * r));
    var far = (1 - Math.cos(turn * r)) / 2, sc = q * (1 - 0.17 * far * wide), head = ((-(turn + DON.drift * on)) % 360 + 360) % 360;
    var rev = run && t < DON.rev + 0.5 ? smooth(t / 0.5) * (1 - smooth((t - DON.rev) / 0.5)) : 0;
    var jx = rev * Math.sin(t * 61) * H * 0.004, jy = rev * Math.abs(Math.sin(t * 47)) * H * 0.006;
    /* swap with the parked painting: in quickly at the start, out again once it has stopped */
    var vis = p.cut ? Math.max(0, 1 - (t - p.cut) / 0.3) : t < 0.25 ? t / 0.25 : 1 - clamp((t - DON.end) / 0.3, 0, 1);
    if(p.cut){ if(p.last){ x = p.last[0]; y = p.last[1]; head = p.last[2]; sc = p.last[3]; } } else p.last = [x, y, head, sc];
    f = donutDraw(D, head);
    var ox = x + jx + sc * (f[4] - S.cx), oy = y - jy + sc * (f[5] - S.cy - S.foot);
    D.el.style.transform = D.el.style.webkitTransform = "matrix(" + (sc * f[1]).toFixed(4) + "," + (sc * f[2]).toFixed(4) + ",0," + (sc * f[3]).toFixed(4) + "," + ox.toFixed(2) + "," + oy.toFixed(2) + ")";
    D.el.style.opacity = vis.toFixed(3);
    b.inner.style.opacity = vis >= 1 ? 0 : 1;                 /* the parked van stays solid underneath while the other fades, so he never goes see-through */
    var wd = S.len * Math.abs(Math.cos(head * r)) + S.side * Math.abs(Math.sin(head * r)), gy = y - sc * S.foot;
    D.sh.style.transform = D.sh.style.webkitTransform = "translate3d(" + x.toFixed(1) + "px," + (gy + sc * 14).toFixed(1) + "px,0) scale(" + (wd * sc / 200 * 1.02).toFixed(3) + "," + ((S.side * Math.abs(Math.cos(head * r)) + S.len * Math.abs(Math.sin(head * r))) * 0.4 * sc / 60).toFixed(3) + ")";
    D.sh.style.opacity = (vis * Math.max(on, rev * 0.6)).toFixed(3);
    if(run) b.x = x; else b.x = p.x0;                      /* so a speech bubble rides along with him */
    /* tyre smoke off the back wheels: pours out behind the van when the tail is further away, in front when it's nearer */
    var hot = run ? Math.max(rev, on) : 0; p.puffT -= dt;
    if(hot > 0.15 && p.puffT <= 0){
      p.puffT = 0.052; var P = D.puffs[p.pn % D.puffs.length], sd = p.pn++ % 2 ? 1 : -1, c = Math.cos(head * r), s = Math.sin(head * r);
      P.t = 0; P.life = rnd(1.3, 1.9); P.x = x + sc * (-c * S.len * 0.3 - s * sd * S.side * 0.36); P.y = gy + sc * DON.E * (-s * S.len * 0.3 + c * sd * S.side * 0.36) - H * 0.02;
      P.vx = -c * H * rnd(0.3, 0.6); P.vy = -s * H * 0.12 - H * rnd(0.03, 0.12); P.s = H * rnd(0.24, 0.34) / 200; P.g = H * rnd(0.62, 0.95) / 200; P.rot = rnd(-40, 40); P.vr = rnd(-30, 30); P.a = 0.5 + 0.4 * hot;
      P.el.style.zIndex = s > 0.05 ? 2 : 4;
    }
    for(i = 0; i < D.puffs.length; i++){
      var P2 = D.puffs[i]; if(P2.t >= P2.life) continue;
      P2.t += dt; var u = Math.min(1, P2.t / P2.life), dr = Math.exp(-1.8 * dt); P2.vx *= dr; P2.vy = P2.vy * dr - H * 0.05 * dt;
      P2.x += P2.vx * dt; P2.y += P2.vy * dt;
      var z = P2.s + (P2.g - P2.s) * (1 - (1 - u) * (1 - u));
      P2.el.style.transform = P2.el.style.webkitTransform = "translate3d(" + P2.x.toFixed(1) + "px," + (P2.y - z * 60).toFixed(1) + "px,0) rotate(" + (P2.rot + P2.vr * P2.t).toFixed(1) + "deg) scale(" + z.toFixed(3) + ")";
      P2.el.style.opacity = (u >= 1 ? 0 : P2.a * Math.min(1, u / 0.08) * (1 - smooth((u - 0.35) / 0.65))).toFixed(3);
    }
  }
  function donutEnd(p){ var D = p.D, i; D.el.style.opacity = 0; D.sh.style.opacity = 0; p.b.inner.style.opacity = 1; p.b.x = p.x0; p.b.donut = null;
    for(i = 0; i < D.puffs.length; i++){ D.puffs[i].t = 9; D.puffs[i].life = 1; D.puffs[i].el.style.opacity = 0; } }
  World.prototype.fx = function(kind, b){
    var d = document.createElement("div"), H = b.h, p = { el: d, t: 0, kind: kind };
    if(kind === "notes"){ d.className = "bb2-fx note"; d.textContent = pick(["♪", "♫", "♬"]);
      p.x = b.x + b.dir * b.wd * rnd(0.1, 0.4); p.y = this.floor - H * rnd(0.75, 0.95); p.vx = rnd(-14, 14); p.vy = -H * 0.32; p.life = 2.2; }
    else if(kind === "smoke"){ d.className = "bb2-fx smoke";
      p.x = b.x + b.dir * b.wd * 0.3 + rnd(-8, 8); p.y = this.floor - H * 0.5; p.vx = rnd(-6, 12); p.vy = -H * 0.24; p.life = 2.4; p.grow = 2.6; }
    else if(kind === "dust"){ d.className = "bb2-fx dust";
      p.x = b.x - b.dir * b.wd * 0.3; p.y = this.floor - 4; p.vx = -b.dir * rnd(20, 50); p.vy = -rnd(6, 20); p.life = 0.8; p.grow = 1.8; }
    else if(kind === "zzz"){ d.className = "bb2-fx zzz"; d.textContent = "z";
      p.x = b.x + b.wd * 0.2; p.y = this.floor - H * 0.85; p.vx = 14; p.vy = -H * 0.18; p.life = 2.4; p.grow = 1.8; }
    else if(kind === "flame"){
      /* a fireball off the grill: a flash plus a column of flame blobs */
      var gx = b.x + b.dir * b.wd * 0.3, gy = this.floor - H * 0.5;
      var fl = document.createElement("div"); fl.className = "bb2-fx flash"; this.stage.appendChild(fl);
      this.parts.push({ el: fl, t: 0, life: 0.9, x: gx, y: gy, vx: 0, vy: 0, grow: 3 });
      for(var q = 0; q < 14; q++){
        var e = document.createElement("div"); e.className = "bb2-fx flame"; this.stage.appendChild(e);
        this.parts.push({ el: e, t: 0, life: rnd(0.7, 1.3), x: gx + rnd(-18, 18), y: gy, vx: rnd(-30, 30), vy: -H * rnd(0.9, 1.8), grow: rnd(1.6, 2.8) });
      }
      return;
    }
    else if(kind === "soot"){ for(var s2 = 0; s2 < 5; s2++){ var so = document.createElement("div"); so.className = "bb2-fx smoke soot"; this.stage.appendChild(so);
        this.parts.push({ el: so, t: -s2 * 0.4, life: 2.6, x: b.x + rnd(-10, 10), y: this.floor - H * 1.0, vx: rnd(-8, 8), vy: -H * 0.2, grow: 2.2 }); } return; }
    else if(kind === "thud"){ for(var s3 = 0; s3 < 8; s3++){ var du = document.createElement("div"); du.className = "bb2-fx dust"; this.stage.appendChild(du);
        this.parts.push({ el: du, t: 0, life: 0.8, x: b.x + rnd(-b.wd * 0.4, b.wd * 0.4), y: this.floor - 6, vx: rnd(-70, 70), vy: -rnd(10, 40), grow: 2.2 }); } return; }
    else if(kind === "stars"){
      for(var s4 = 0; s4 < 3; s4++){ var st = document.createElement("div"); st.className = "bb2-fx star"; st.textContent = "\u2605"; this.stage.appendChild(st);
        this.parts.push({ el: st, t: 0, life: 3.2, orbit: b, ph: s4 * 2.09, kind: "orbit" }); }
      return;
    }
    else if(kind === "pee"){
      if(b.peeing && b.peeing.act === b.a && b.actT >= b.peeLast){ b.peeLast = b.actT; return; }      /* one per performance */
      b.peeLast = b.actT;
      for(var pi = this.parts.length - 1; pi >= 0; pi--) if(this.parts[pi].kind === "stream") this.parts.splice(pi, 1);
      b.peeing = peeStart(this, b); this.parts.push(b.peeing); audience(b, b.peeing); return;
    }
    else if(kind === "donut"){
      if(b.donut || b.actT > 1){ return; }                                  /* one per performance */
      b.donut = donutStart(this, b); if(b.donut) this.parts.push(b.donut); else b.actT = b.dur; return;      /* pictures still coming: next time */
    }
    else if(kind === "foam"){ if(b.frame !== "cheers") return; d.className = "bb2-fx foam";
      p.x = b.x + b.dir * b.wd * 0.25; p.y = this.floor - b.y - H * 0.95; p.vx = rnd(-60, 60); p.vy = -rnd(60, 140); p.g = 320; p.life = 1.1; }
    else return;
    this.stage.appendChild(d); this.parts.push(p);
  };
  World.prototype.tickParts = function(dt){
    for(var i = this.parts.length - 1; i >= 0; i--){
      var p = this.parts[i]; p.t += dt;
      var a = 1 - p.t / p.life;
      if(p.kind === "donut"){ if(a <= 0){ donutEnd(p); this.parts.splice(i, 1); } else donutTick(this, p, dt); continue; }
      if(a <= 0){ if(p.keep) p.g.clearRect(0, 0, p.el.width, p.el.height); else if(p.el.parentNode) p.el.parentNode.removeChild(p.el); this.parts.splice(i, 1); continue; }
      if(p.kind === "say"){
        var b = p.follow, pop = Math.min(1, p.t / 0.18);
        /* Dark floor: beside the head, not above it, so a bubble never covers the bottom beer card */
        var bx = b.x, by = this.floor - b.y - b.h * 1.0, ax = "-50%";
        if(this.zone === "dfloor" || this.zone === "cfloor" || this.zone === "ofloor"){ var side = b.x > this.W * 0.6 ? -1 : 1; bx = b.x + side * b.wd * 0.32; by = this.floor - b.y - b.h * 0.72; ax = side > 0 ? "0%" : "-100%"; }
        p.el.style.transform = p.el.style.webkitTransform = "translate3d(" + bx.toFixed(1) + "px," + by.toFixed(1) + "px,0) translate(" + ax + ",-100%) scale(" + (0.6 + 0.4 * pop).toFixed(2) + ")";
        p.el.style.opacity = Math.min(1, a * 5).toFixed(2);
        continue;
      }
      if(p.kind === "stream"){
        var pb = p.b;
        if(pb.a !== p.act && p.t < p.off){ p.segs = [[p.on, p.t]]; p.off = p.t; p.life = Math.min(p.life, p.t + 6); p.talk = []; p.watch = []; }          /* called away mid-flow */
        SHOW = p.t < p.off + 5 && p.t < p.life ? Date.now() + 1500 : 0;       /* nobody wanders off or changes the subject mid-show */
        if(SHOW){ roamT = Math.max(roamT, 15); groupT = Math.max(groupT, 15); }
        for(var wi = 0; wi < (p.watch || []).length; wi++){ var wt = p.watch[wi], wm = wt.m;
          if(p.t < wt.t || p.t > wt.end - 0.3 || wm.a === wt.a || wm.g || wm.away) continue;
          wm.pend = null; wm.begin("judge"); wm.actT = p.t - wt.t; wm.idx = Math.min(wt.a.seq.length - 1, Math.floor(wm.actT * wt.a.fps)); wm.show(wt.a.seq[wm.idx]); }
        for(var ti = (p.talk || []).length - 1; ti >= 0; ti--) if(p.t >= p.talk[ti].t){ var tk = p.talk.splice(ti, 1)[0]; if(tk.s && !tk.m.away) tk.m.w.say(tk.m, pick(tk.s), true); }
        if(p.t > p.life - 0.1) p.g.clearRect(0, 0, p.el.width, p.el.height); else peeDraw(p);
        p.el.style.transform = p.el.style.webkitTransform = "translate3d(" + (p.x + p.H * (PEE.x - 0.06)).toFixed(1) + "px," + (this.floor - p.H).toFixed(1) + "px,0)";
        continue;
      }
      if(p.kind === "orbit"){
        var ob = p.orbit, ang = p.t * 4.2 + p.ph;
        /* round the head: up top when standing, off to the side when lying down */
        var hx = ob.x + Math.cos(ang) * ob.wd * 0.32, hy = this.floor - ob.y - ob.h * (ob.frame === "fall" || ob.frame === "crashed" ? 0.45 : 0.92) + Math.sin(ang) * ob.h * 0.06;
        p.el.style.transform = p.el.style.webkitTransform = "translate3d(" + hx.toFixed(1) + "px," + hy.toFixed(1) + "px,0) scale(" + (0.85 + 0.25 * Math.sin(ang)).toFixed(2) + ")";
        p.el.style.opacity = Math.min(1, a * 3).toFixed(2);
        continue;
      }
      if(p.g) p.vy += p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      var sc = p.grow ? 1 + (p.grow - 1) * (p.t / p.life) : 1;
      p.el.style.transform = p.el.style.webkitTransform = "translate3d(" + (p.x + Math.sin(p.t * 3) * 6).toFixed(1) + "px," + p.y.toFixed(1) + "px,0) scale(" + sc.toFixed(2) + ")";
      p.el.style.opacity = Math.min(1, a * 2).toFixed(2);
    }
  };
  World.prototype.tick = function(dt){
    var i;
    for(i = 0; i < this.buddies.length; i++){
      var b = this.buddies[i];
      /* a dancer who walked over to the guitarist starts dancing on arrival */
      if(b.away) continue;
      if(b.joinThen && b.act === null){ var j = b.joinThen; b.joinThen = null; if(!recent(b, j)){ b.begin(j); (b.hist || (b.hist = [])).push(j); var g = this.get("guitar"); if(g) b.dir = g.x > b.x ? 1 : -1; } }
      b.tick(dt);
    }
    if((this.zone === "floor" || this.zone === "ledge") && !smokoNow()) this.direct(dt);
    /* a gag every 40-70 seconds */
    this.gagT -= dt;
    if(this.gagT <= 0 && (this.zone === "floor" || this.zone === "ledge") && !smokoNow()){ this.gagT = this.zone === "floor" ? rnd(40, 70) : rnd(70, 110); this.runGag(); }
    /* every minute or so: a party moment, everyone does their liveliest bit at once */
    this.party -= dt;
    var hereNow = this.here();
    if(this.party <= 0 && this.zone === "floor" && hereNow.length){
      this.party = rnd(240, 420);
      for(i = 0; i < hereNow.length; i++){
        var c = hereNow[i], r = c.rep, best = c.name === "chef" ? (c.atGrill ? "dance" : (usable(c, "jig") ? "jig" : null)) :
              r.dance ? "dance" : r.play ? "play" : r.lasso ? "lasso" : r.cheers ? "cheers" : null;
        if(best && !(c.a && c.a.travel) && !c.g) c.begin(best);
      }
      this.say(hereNow[0], pick(["Party time!", "Everybody dance!", "Last drinks? Never!"]));
    }
    this.tickParts(dt);
  };

  /* ------------------------------------------------------------ the loop --- */
  var worlds = [], raf = null, last = 0;
  /* every 10-15 minutes the whole Dark crew does something together (rare on purpose, so it's
     an event); a new beer on the board gets a cheer within seconds */
  var GROUPS = {
    toast:     { acts: { dbottle: "toast", dlounge: "toast2", dcowboy: "thumbs", dguitar: "request2", dchef: "flip",
                          cwarrior: "horn", cmaiden: "horn", cghost: "laugh", cwizard: "cast", cboar: "snort" },
                 lines: ["Cheers to the brewers!", "To MadLad!", "Bottoms up, everyone!"] },
    singalong: { acts: { dguitar: "ballad2", dbottle: "tune2", dcowboy: "harmonica", dchef: "dance", dlounge: "wave2" },
                 lines: ["Everybody sing!", "One more chorus!"], fx: "notes" },
    flare:     { acts: { dchef: "flare" }, lines: [] },
    battle:    { acts: { cwarrior: "roar", cmaiden: "cry", cboar: "snort", cghost: "boo", cwizard: "cast" },
                 lines: ["FOR THE CLAN!", "CHARGE!", "FOR MADLAD!", "FREEDOM... and beer!"] },
    feast:     { acts: { cwarrior: "horn", cmaiden: "horn", cboar: "sniff", cghost: "laugh", cwizard: "read" },
                 lines: ["To the feast!", "Sláinte mhath!"] }
  };
  (function(){ for(var wid in WORLDS) if(WORLDS.hasOwnProperty(wid)){ var g = WORLDS[wid].groups || {};
    for(var gn in g) if(g.hasOwnProperty(gn)){ var key = GROUPS[gn] ? gn + "_" + wid : gn; GROUPS[key] = { acts: g[gn].acts || {}, lines: g[gn].lines || [] }; } } })();
  var groupT = rnd(240, 420), newBeers = [], newT = 0, lastGroup = "";
  function crew(){ var o = [], i, j; for(i = 0; i < worlds.length; i++) for(j = 0; j < worlds[i].buddies.length; j++) if(worlds[i].buddies[j].rep.fixed && !worlds[i].buddies[j].guest) o.push(worlds[i].buddies[j]); return o; }
  function group(name, line){
    var G = GROUPS[name], c = crew(), i, k = 0, sayer = null;
    for(i = 0; i < c.length; i++){
      var b = c[i], act = G.acts[b.name];
      if(!act || b.g || !usable(b, act)) continue;
      b.pend = { act: act, t: 0.1 + 0.25 * k++ };           /* a quick ripple along the bar, not all at once */
      if(G.fx) b.w.fx(G.fx, b);
      if(!sayer || Math.random() < 0.4) sayer = b;
    }
    var text = line || (G.lines.length ? pick(G.lines) : null);
    if(sayer && text) sayer.w.say(sayer, text, true);
    lastGroup = name;
  }
  /* ---------- outings (Jesse 12-14): get up, walk over to a mate, chat / clink, walk back ---------- */
  function seqIf(c, p){ return ready(c, p + "1") ? S(p, [1, 2, 3, 4]) : null; }
  function canRoam(b){ return !b.guest && !b._ko && b.rep.fixed && /floor$/.test(b.w.zone) && walkReady(b.name) && !b.g && !b.away; }
  var REACT = ["toast", "toast2", "cheers", "horn", "laugh", "thumbs", "wave2", "hoho", "sip", "clink", "jingle", "whoop", "pop", "crowd", "cry", "relax", "drink"];
  function reactTo(mate){
    var ok = REACT.filter(function(k){ return mate.rep[k] && usable(mate, k); });
    if(ok.length && !mate.g){ var k = pick(ok); mate.pend = null; mate.begin(k); (mate.hist || (mate.hist = [])).push(k); }   /* drops what it's doing */
  }
  var HELLO = ["G'day mate!", "How's it going?", "Oi oi!", "Cheers, legend!", "Another round?", "Missed ya!"];
  function visit(b, mate){
    var W = b.w.W, side = mate.x > b.x ? -1 : 1;
    var spot = Math.max(b.wd * 0.4, Math.min(W - b.wd * 0.4, mate.x + side * (mate.wd * 0.42 + b.wd * 0.3)));
    var stand = seqIf(b.name, "stand"), chat = seqIf(b.name, "chat"), tog = seqIf(b.name, "together"), clink = seqIf(b.name, "clink");
    var st = [];
    if(stand) st.push({ f: stand, fps: 3, t: 1.4 });
    st.push({ f: WALK, fps: 6.5, cut: true, walkTo: "spot", t: 99 });
    var meet = function(){ reactTo(mate); };
    if(chat) st.push({ f: chat, fps: 1.6, t: 2.6, say: HELLO, meet: meet });
    if(tog) st.push({ f: tog, fps: 1.8, t: 2.4, say: ["Up top!", "Yeah!"], meet: chat ? null : meet });
    if(clink) st.push({ f: clink, fps: 1.5, t: 2.8, say: ["Cheers!", "To us!", "Bottoms up!"], meet: (chat || tog) ? null : meet });
    if(st.length === (stand ? 2 : 1)) st.push({ f: "base", t: 2.4, say: HELLO, meet: meet });
    st.push({ f: WALK, fps: 6.5, cut: true, walkTo: "home", t: 99 });
    if(stand) st.push({ f: stand.slice().reverse(), fps: 3, t: 1.4 });
    b.outing(st, spot, function(me){ me.x = (me.rep.slot || 0.5) * me.w.W; me.dir = 1; me.fc = 1; me.show("base"); });
  }
  /* LADDER (Jesse 12-14: like Bar's, and props are fetched from OFF-SCREEN): get up, walk off empty-handed, come back
     carrying the ladder, put it up against the beer list, climb, celebrate, climb down, carry it back off, walk home */
  function canLadder(b){ return canRoam(b) && ready(b.name, "carry1") && ready(b.name, "climb1") && ready(b.name, "top1"); }
  function ladderOuting(b){
    var W = b.w.W, stand = seqIf(b.name, "stand"), carry = S("carry", [1, 2, 3, 4]), climb = S("climb", [1, 2, 3, 4]);
    var still = "walk1", st = [];
    if(stand) st.push({ f: stand, fps: 3, t: 1.4 });
    st.push({ f: WALK, fps: 6.5, cut: true, walkTo: "off", t: 99, say: ["Back in a sec!", "Hang on..."] });
    st.push({ f: carry, fps: 6, cut: true, walkTo: "spot", t: 99, say: ["Ladder coming through!", "Make way!", "Hold my beer..."] });
    st.push({ f: still, t: 1.0, ladder: "raise" });
    st.push({ f: climb, fps: 3.4, cut: true, t: 4.6, climb: 1 });
    st.push({ f: S("top", [1, 1, 2, 2, 3, 4]), fps: 1.6, t: 3.8, climb: 1, say: ["Best seat in the house!", "I can see the brewery from here!", "Who ordered the view?"] });
    st.push({ f: climb.slice().reverse(), fps: 3.4, cut: true, t: 3.6, climb: 0 });
    st.push({ f: still, t: 1.0, ladder: "lower" });
    st.push({ f: carry, fps: 6, cut: true, walkTo: "off", t: 99 });
    st.push({ f: WALK, fps: 6.5, cut: true, walkTo: "home", t: 99 });
    if(stand) st.push({ f: stand.slice().reverse(), fps: 3, t: 1.4 });
    var spot = pick([0.3, 0.36, 0.64, 0.7]) * W;
    b.outing(st, spot, function(me){ me.x = (me.rep.slot || 0.5) * me.w.W; me.dir = 1; me.fc = 1; me.offTo = null; me.show("base"); });
  }
  function roaming(){ var c = crew(); for(var i = 0; i < c.length; i++) if(c[i].roaming) return true; return false; }
  var roamT = rnd(45, 90);

  /* ---------- SMOKO (Jesse 12-14): 10:30 AM and 5:30 PM (the TV's clock) everyone goes to the corner, worn out,
     has a cigarette and whinges about the job, then trudges back ---------- */
  var SMOKE_LINES = ["I fucking hate this job.", "Is it knock-off yet? Fuck me.", "Can't wait to get the fuck home.",
    "Who the fuck drinks this much on a weekday?", "Same shit, different day.", "One more shift and I'm fucking done.",
    "My feet are fucking killing me.", "If one more prick asks for a taster...", "Fuck this place.", "Five more minutes. Fuck it."];
  var WORLD_SMOKE = { c: ["By the gods, this fucking job.", "Fuck this castle."], h: ["Even Satan gets a fucking smoko.", "Hot as fuck in here."],
                      x: ["Fuck the elves, I'm going home.", "Ho ho fucking ho."], f: ["Fuck fishing, mate.", "Not one fucking bite all day."],
                      o: ["Fuck me dead, it's hot.", "Not here to fuck spiders."] };
  var SMOKO_SECS = 210, smokoT = 0, smokoSay = 0, smokoKey = "";
  function smokoDue(){
    var d = new Date(), m = d.getHours() * 60 + d.getMinutes();
    var slot = (m >= 630 && m < 634) ? "am" : (m >= 1050 && m < 1054) ? "pm" : "";
    return slot ? d.toDateString() + slot : "";
  }
  function allBuddies(){ var o = [], i, j; for(i = 0; i < worlds.length; i++) for(j = 0; j < worlds[i].buddies.length; j++) o.push(worlds[i].buddies[j]); return o; }
  function startSmoko(){
    smokoT = SMOKO_SECS; smokoSay = 4; smokoK = 0;
    allBuddies().forEach(joinSmoko);
  }
  var smokoK = 0, smokoTalk = false, smokoSaid = [];
  function joinSmoko(b){
      if(b.away || b.g || b.guest || b._smk === smokoKey) return;
      /* smoke/walk frames not loaded yet: fetch them first, join on a later tick (shelf crew kept doing tricks) */
      var need = [], fs = ["smoke1", "smoke2", "smoke3", "smoke4", "walk1", "walk2", "walk3", "walk4", "stand1", "stand2", "stand3", "stand4", "noprop"];
      for(var q = 0; q < fs.length; q++) if(has(b.name, fs[q]) && !ready(b.name, fs[q])) need.push(fs[q]);
      if(need.length && smokoT > SMOKO_SECS - 60){ for(q = need.length - 1; q >= 0; q--) want(b.name, need[q], true); return; }
      b._smk = smokoKey; var k = smokoK;
      var smoke = ready(b.name, "smoke1") ? S("smoke", [1, 2, 3, 4, 3, 2]) : [b.prop ? (ready(b.name, "stand4") ? "stand4" : ready(b.name, "noprop") ? "noprop" : "base") : "base"];
      var walker = /floor$/.test(b.w.zone) && walkReady(b.name) && !(b.name === "chef" && b.atGrill) && !(b.rep.fixed && !b.rep.slot);
      if(walker){
        var W = b.w.W, spot = Math.max(b.wd * 0.6, W * 0.07) + W * 0.08 * k; smokoK++;
        var stand = b.rep.fixed ? seqIf(b.name, "stand") : null, st = [];
        if(stand) st.push({ f: stand, fps: 3, t: 1.4 });
        st.push({ f: WALK, fps: 5, cut: true, walkTo: "spot", t: 99 });
        st.push({ f: smoke, fps: 0.9, t: Math.max(20, smokoT - 30) });
        st.push({ f: WALK, fps: 4.5, cut: true, walkTo: b.rep.fixed ? "home" : "spot", t: 99 });
        if(stand) st.push({ f: stand.slice().reverse(), fps: 3, t: 1.4 });
        b.outing(st, spot, function(me){
          if(me.rep.fixed){ me.x = (me.rep.slot || 0.5) * me.w.W; me.dir = 1; me.fc = 1; me.show("base"); }
        });
        if(!b.rep.fixed){ b.g.steps[b.g.steps.length - 1].walkTo = "off"; b.g.enters = true; }   /* the Bar crew wander off back to work */
      } else if(smoke.length > 1){
        b.rep._smoko = b.rep._smoko || { w: 0, fps: 0.9, seq: smoke, dur: [SMOKO_SECS - 20, SMOKO_SECS - 20] };
        b.g = null; b.begin("_smoko");
      }
  }
  function tickSmoko(dt){
    var due = smokoDue();
    if(due && due !== smokoKey){ smokoKey = due; startSmoko(); }
    if(smokoT <= 0) return false;
    smokoT -= dt; smokoSay -= dt;
    /* anyone busy with a gag when the whistle went joins as soon as they're free */
    if(smokoT > SMOKO_SECS - 90) allBuddies().forEach(joinSmoko);
    /* nobody whinges until the whole crew has shuffled into the huddle, and only smokers talk */
    var bsAll = allBuddies(), walking = bsAll.some(function(b){ return b.g && b.g.dyn && b.g.steps[b.si] && b.g.steps[b.si].walkTo === "spot"; });
    if(walking) smokoSay = Math.max(smokoSay, 1.5);
    if(!walking && smokoSay <= 0 && smokoT < SMOKO_SECS - 40 && smokoT > 40 && lostAtSmoko()){ smokoSay = 9; return true; }
    if(smokoSay <= 0 && smokoT > 25){
      smokoSay = rnd(5, 9);
      var bs = bsAll.filter(function(b){ return !b.away && ((b.g && b.g.dyn && b.g.steps[b.si] && !b.g.steps[b.si].walkTo) || b.act === "_smoko"); });
      if(bs.length){ var b = pick(bs), z = /^[a-z](floor|ledge)$/.test(b.w.zone) ? b.w.zone.charAt(0) : "", extra = WORLD_SMOKE[z] || [];
        var pool = (Math.random() < 0.3 && extra.length ? extra : SMOKE_LINES).filter(function(l){ return smokoSaid.indexOf(l) === -1; });
        var line = pick(pool.length ? pool : SMOKE_LINES); smokoSaid.push(line); if(smokoSaid.length > 8) smokoSaid.shift();
        smokoTalk = true; b.w.say(b, line, true); smokoTalk = false; }
    }
    return true;
  }
  function smokoNow(){ return smokoT > 0; }

  /* ================= LIFE (Jesse 12-14 "do them all"): the board lives through the day =================
     1 beer events: a new beer = a keg wheeled in from off-screen with its name on it; a beer taken off = a little funeral
     2 the working day: stroll in at opening, Monday hangovers, Friday/Saturday night party, knock-off at closing
     3 real weather (Open-Meteo, no key): hot days, rain + a bucket under the drip
     4 a running gag: someone loses something in the morning, searches all day, it turns up at smoko
     5 crossovers: now and then a character from another style wanders through, lost
   New painted moves (yawn, search, hung, hot, sad) and kit (keg/bucket) switch on by themselves once they exist. */
  var LIFE = { open: 7, close: 22, closed: false, knocked: false, lat: -31.55, lon: 115.63, wx: null, wxT: 0,
               goneBeers: [], kegT: 0, guestT: rnd(1800, 5400), lost: null, lostT: rnd(600, 1500), moodT: 0, drip: null };
  /* ?allday=1: a preview that never closes (Jesse looking at the styles at night) */
  if(/[?&]allday=1\b/.test(location.search)){ LIFE.allday = true; LIFE.open = 0; LIFE.close = 0; }
  var KIT = {};                                           /* kit-keg-dark.webp etc: which exist */
  function kitStyle(w){ var z = /^([a-z])(floor|ledge)$/.exec(w.zone); var m = { d: "dark", c: "dolby", f: "fish", h: "hell", x: "xmas", o: "straya" };
    return z && m[z[1]] ? m[z[1]] : "dark"; }
  function kit(name, style){
    var k = name + "-" + style;
    if(KIT[k] == null){ KIT[k] = false; var im = new Image(); im.onload = function(){ KIT[k] = im.src; };
      im.onerror = function(){ if(style !== "dark") kit(name, "dark"); }; im.src = BASE + "kit-" + name + "-" + style + ".webp?v=" + (window.BB_KIT_V || 1); }
    return KIT[k] || (style !== "dark" && KIT[name + "-dark"]) || null;
  }
  function nowH(){ var d = new Date(); return d.getHours() + d.getMinutes() / 60; }
  function isClosed(){
    if(LIFE.shutTill){ if(Date.now() < LIFE.shutTill) return true; LIFE.shutTill = 0; }      /* playing the day on command */
    var h = nowH(), o = LIFE.open, c = LIFE.close; if(o === c) return false;
    var dow = new Date().getDay(); if((dow === 5 || dow === 6) && o < c) c = 24;      /* Friday + Saturday: open till midnight (Jesse 12-14) */
    return o < c ? (h < o || h >= c) : (h >= c && h < o); }
  function dayMood(){
    var d = new Date(), dow = d.getDay(), h = nowH(), wx = LIFE.wx || {};
    return { hung: dow === 1 && h < 14, party: (dow === 5 || dow === 6) && h >= 17, hot: wx.t != null && wx.t >= 34,
             rain: !!wx.rain, cold: wx.t != null && wx.t <= 10 };
  }
  var LINES = {
    hung: ["Never again.", "Shh. Too fucking loud.", "Who let me have the last one?", "My head is fucked.", "Water. Need water.", "Kill me now."],
    party: ["It's Friday, ya bastards!", "Shots? Shots.", "Turn it up!", "Big night, boys.", "Who's shout is it?"],
    hot: ["Hot as fuck today.", "I'm fucking melting.", "Who turned the sun up?", "Beer's the only cold thing here.", "Easterly's a bastard today."],
    rain: ["Bloody rain.", "Roof's leaking again.", "Who's got a bucket?", "Perfect pub weather, this."],
    cold: ["Fuck it's cold.", "Brass monkeys today.", "Someone shut the door."],
    morning: ["Morning.", "Who's got coffee?", "Here we go again.", "Ugh. Morning.", "Back to it."],
    bye: ["That's me. See ya.", "Knock-off! Fuck yes.", "Lights off on your way out.", "Night, ya muppets.", "Home time."],
    keg: ["Fresh keg coming through!", "Make way, new beer!", "Mind your toes!"],
    rip: ["Pour one out for {b}.", "{b}. Gone too soon.", "Rest easy, {b}.", "{b} is dead. Long live the next one.", "Blown. Gone. Fuck."],
    seen: ["Has anyone seen {i}?", "Where the fuck is {i}?", "I had {i} a minute ago...", "Right, who took {i}?"],
    nope: ["Nope.", "Check your pocket, dickhead.", "Not again.", "Haven't touched it.", "Have you tried looking?"],
    guest: ["Wrong pub, sorry.", "...where am I?", "This isn't the bottle shop.", "Don't mind me."],
    huh: ["Who the fuck was that?", "...", "Did you see that?", "Not again."]
  };
  var ITEMS = { d: ["my lighter", "the bottle opener", "my sunnies"], c: ["my sword", "the mead horn", "my helmet"], f: ["my sinkers", "the bait", "my lucky lure"],
                h: ["my pitchfork", "the fire extinguisher", "my soul"], x: ["the reindeer", "the naughty list", "my hat"], "": ["my phone", "the remote", "my keys"] };
  var PLACES = ["in the fridge", "on your head", "in your back pocket", "in the keg room", "in the dunny", "right there, you muppet"];
  function fill(t, k, v){ return String(t).split("{" + k + "}").join(v); }
  function zl(b){ var z = /^([a-z])(floor|ledge)$/.exec(b.w.zone); return z ? z[1] : ""; }
  function walkers(){ return crew().filter(function(b){ return b.rep.fixed && /floor$/.test(b.w.zone) && walkReady(b.name) && !b.guest; }); }
  /* every new painted mood move becomes an act with no weight; the day switches the weight on */
  var MOODS = { hung: { fps: 1.1, seq: [1, 2, 3, 4, 3, 2], dur: [6, 10] }, hot: { fps: 1.4, seq: [1, 2, 3, 4, 3, 2], dur: [5, 9] },
                yawn: { fps: 1.6, seq: [1, 2, 3, 4], dur: [3, 4] }, sad: { fps: 1, seq: [1, 2, 3, 4], dur: [5, 8] }, search: { fps: 2, seq: [1, 2, 3, 4, 3, 2], dur: [4, 6] } };
  function moods(b){
    for(var k in MOODS) if(MOODS.hasOwnProperty(k) && has(b.name, k + "1") && !b.rep["_" + k]){
      var M = MOODS[k]; b.rep["_" + k] = { w: 0, fps: M.fps, seq: S(k, M.seq), dur: M.dur };
    }
  }
  function moodTick(){
    var m = dayMood(), all = allBuddies(), i, r;
    for(i = 0; i < all.length; i++){ moods(all[i]); r = all[i].rep;
      if(r._hung) r._hung.w = m.hung ? 6 : 0;
      if(r._hot) r._hot.w = m.hot ? 4 : 0; }
    /* the party: everything comes round quicker */
    if(m.party){ groupT = Math.min(groupT, rnd(150, 300)); roamT = Math.min(roamT, rnd(30, 80)); }
    if(m.hung) roamT = Math.max(roamT, rnd(120, 240));
  }
  function moodLine(text){
    var m = dayMood(), o = [];
    if(m.hung) o.push("hung"); if(m.party) o.push("party"); if(m.hot) o.push("hot"); if(m.rain) o.push("rain"); if(m.cold) o.push("cold");
    if(!o.length || Math.random() > 0.3) return text;
    return pick(LINES[pick(o)]);
  }
  function fetchWeather(){
    try {
      var x = new XMLHttpRequest();
      x.open("GET", "https://api.open-meteo.com/v1/forecast?latitude=" + LIFE.lat + "&longitude=" + LIFE.lon + "&current=temperature_2m,precipitation,weather_code", true);
      x.timeout = 15000;
      x.onload = function(){ try { var c = JSON.parse(x.responseText).current; var wc = c.weather_code;
        LIFE.wx = { t: c.temperature_2m, rain: (c.precipitation || 0) > 0.1 || (wc >= 51 && wc <= 67) || (wc >= 80 && wc <= 82) || wc >= 95 }; } catch(e){} };
      x.send();
    } catch(e){}
  }
  /* something carried (keg on a trolley, bucket) rides in front of whoever has it */
  function carryEl(b, src, label){
    var g = document.createElement("div"); g.className = "bb2 bb2-kit";
    var im = document.createElement("img"); im.alt = ""; im.src = src; g.appendChild(im);
    if(label){ var t = document.createElement("div"); t.className = "bb2-kitlabel"; t.textContent = label; g.appendChild(t); }
    b.w.stage.appendChild(g); return g;
  }
  World.prototype.placeCarry = function(b){
    var c = b.carry; if(!c) return;
    var h = b.h * (c.h || 0.55), x, rot = 0, bob = 0;
    if(c.roll){
      /* a keg on its side, rolled along in front of whoever is pushing it, rocking as it goes (Jesse 12-15) */
      var w = c.el.offsetWidth || h * 1.25;
      x = c.at != null ? c.at : b.x + b.dir * (b.wd * 0.26 + w * 0.5);
      if(c.at == null){ rot = Math.sin(x * 0.045) * 3.5; bob = -Math.abs(Math.sin(x * 0.09)) * h * 0.05; }
      c.el.style.height = h.toFixed(1) + "px"; c.el.style.marginLeft = (-w * 0.5).toFixed(1) + "px"; c.el.style.marginTop = (-h).toFixed(1) + "px";
      c.el.style.transform = c.el.style.webkitTransform = "translate3d(" + x.toFixed(1) + "px," + (this.floor + bob).toFixed(1) + "px,0) rotate(" + rot.toFixed(2) + "deg)";
      return;
    }
    x = c.at != null ? c.at : b.x + b.dir * b.wd * 0.42;
    c.el.style.height = h.toFixed(1) + "px"; c.el.style.marginLeft = (-h * 0.4).toFixed(1) + "px"; c.el.style.marginTop = (-h).toFixed(1) + "px";
    c.el.style.transform = c.el.style.webkitTransform = "translate3d(" + x.toFixed(1) + "px," + this.floor.toFixed(1) + "px,0)";
    /* handles towards whoever is pushing it; the chalked name never mirrors */
    var flip = c.at != null ? c.flip : b.dir < 0; if(c.at == null) c.flip = flip;
    if(c.lastFlip !== flip){ c.lastFlip = flip; var im = c.el.firstChild; im.style.transform = im.style.webkitTransform = flip ? "scaleX(-1)" : "";
      c.el.className = "bb2 bb2-kit" + (flip ? " flip" : ""); }
  };
  function dropCarry(b){ if(b.carry){ var e = b.carry.el; if(e.parentNode) e.parentNode.removeChild(e); b.carry = null; } }
  /* walk off, come back with the thing, park it at a spot, (do the bit), take it back off, walk home */
  function fetchOuting(b, src, label, spot, mid, onEnd, h, opt){
    opt = opt || {}; var CW = opt.walk || WALK;
    var stand = seqIf(b.name, "stand"), st = [];
    if(stand) st.push({ f: stand, fps: 3, t: 1.4 });
    st.push({ f: WALK, fps: 6.5, cut: true, walkTo: "off", t: 99 });
    st.push({ f: CW, fps: 5.5, cut: true, walkTo: "spot", t: 99, say: LINES.keg, meet: opt.push ? null : function(me){ me.carry = { el: carryEl(me, src, label), h: h || 0.55, roll: !!opt.roll };
      if(opt.roll) me.carry.el.className += " roll"; me.w.placeCarry(me); } });
    st.push({ f: ["walk1"], t: 0.6, meet: function(me){ if(me.carry){ var c = me.carry, w = c.el.offsetWidth || 0;
      c.at = c.roll ? me.x + me.dir * (me.wd * 0.26 + w * 0.5) : me.x + me.dir * me.wd * 0.42; me.w.placeCarry(me); } } });
    for(var i = 0; i < mid.length; i++){ var m = mid[i];
      if(opt.push){ m = { f: ["push1"], fps: 0.5, t: m.t, say: m.say, keep: m.keep, meet: m.meet }; }   /* parked: keeps hold of the trolley */
      st.push(m); }
    st.push({ f: CW, fps: 5.5, cut: true, walkTo: "off", t: 99, meet: function(me){ if(me.carry) me.carry.at = null; } });
    st.push({ f: WALK, fps: 6.5, cut: true, walkTo: "home", t: 99, meet: function(me){ dropCarry(me); } });
    if(stand) st.push({ f: stand.slice().reverse(), fps: 3, t: 1.4 });
    b.outing(st, spot, function(me){ dropCarry(me); me.x = (me.rep.slot || 0.5) * me.w.W; me.dir = 1; me.fc = 1; me.show("base"); if(onEnd) onEnd(me); });
  }
  function moodSeq(b, k, fallback){ return ready(b.name, k + "1") ? S(k, MOODS[k].seq) : [fallback || "base"]; }
  function kegRun(beer, rip){
    var ws = walkers().filter(function(b){ return !b.g && !b.away; }); if(!ws.length) return false;
    var b = pick(ws), st = kitStyle(b.w), push = ready(b.name, "push1") && ready(b.name, "push4");   /* painted pushing a keg trolley, hands on the handles */
    /* hands on the trolley handles needs painted pushing poses; until then the keg is rolled in on its side (Jesse 12-15) */
    var src = push ? "painted" : (kit("kegroll", st) || null), roll = !push;
    if(!src){                                              /* no keg painted yet: the old cheer, or a quiet send-off */
      if(rip){ var c = crew(); if(c.length){ var s = pick(c); s.w.say(s, fill(pick(LINES.rip), "b", beer), true); } }
      else group("toast", "New on tap: " + beer + "!");
      return true;
    }
    var mid = rip ? [{ f: moodSeq(b, "sad"), fps: 1, t: 6, say: [fill(pick(LINES.rip), "b", beer)], keep: true,
                       meet: function(){ crew().forEach(function(m){ moods(m); if(m !== b && !m.g && m.rep._sad && ready(m.name, "sad1") && ready(m.name, "sad4")) m.pend = { act: "_sad", t: rnd(0.2, 1.5), tries: 16 }; }); } }]
                  : [{ f: ["walk1"], t: 1.2, meet: function(){ group("toast", "New on tap: " + beer + "!"); } }, { f: ["walk1"], t: 4 }];
    if(rip) crew().forEach(function(m){ for(var q = 4; q >= 1; q--) want(m.name, "sad" + q, true); });      /* loaded by the time the keg is in */
    fetchOuting(b, src, null, rnd(0.35, 0.6) * b.w.W, mid, null, roll ? 0.42 : 0.78, { roll: roll, push: push, walk: push ? S("push", [1, 2, 3, 4]) : null });
    return true;
  }
  function bucketRun(){
    var ws = walkers().filter(function(b){ return !b.g && !b.away; }); if(!ws.length) return;
    var b = pick(ws), src = kit("bucket", kitStyle(b.w)); if(!src) return;
    var spot = rnd(0.25, 0.75) * b.w.W;
    fetchOuting(b, src, null, spot, [{ f: ["walk1"], t: 1, say: ["Roof's leaking again.", "Fucking roof."], keep: true,
      meet: function(me){ var w = me.w, el = carryEl(me, src, null); LIFE.drip = { w: w, el: el, x: me.carry.at, t: 0 };
        el.style.height = (me.h * 0.3).toFixed(1) + "px"; el.style.marginLeft = (-me.h * 0.12).toFixed(1) + "px"; el.style.marginTop = (-me.h * 0.3).toFixed(1) + "px";
        el.style.transform = el.style.webkitTransform = "translate3d(" + me.carry.at.toFixed(1) + "px," + w.floor.toFixed(1) + "px,0)";
        dropCarry(me); } }], null, 0.3);
  }
  function dripTick(dt){
    var d = LIFE.drip; if(!d) return;
    d.t -= dt;
    if(d.t <= 0){ d.t = rnd(1.2, 2.6);
      var drop = document.createElement("div"); drop.className = "bb2-drip"; d.w.stage.appendChild(drop);
      drop.style.left = d.x.toFixed(0) + "px"; setTimeout(function(){ if(drop.parentNode) drop.parentNode.removeChild(drop); }, 1300); }
    if(!dayMood().rain){ var e = d.el; LIFE.drip = null; setTimeout(function(){ if(e.parentNode) e.parentNode.removeChild(e); }, 500); }
  }
  /* ---- the working day ---- */
  function knockOff(quiet){
    LIFE.knocked = true;
    walkers().forEach(function(b, i){
      if(b.g) return;                                       /* busy: they'll be caught next minute */
      var stand = seqIf(b.name, "stand"), st = [];
      st.push({ f: ["base"], t: quiet ? 0.1 : rnd(0.5, 8) + i * 3 });
      if(stand) st.push({ f: stand, fps: 3, t: 1.4 });
      if(!quiet) st.push({ f: moodSeq(b, "yawn", stand ? stand[3] : "base"), fps: 1.6, t: 2.6, say: LINES.bye, keep: true });
      st.push({ f: WALK, fps: 4.5, cut: true, walkTo: "off", t: 99 });
      st.push({ f: ["walk1"], t: 1, until: function(me){ return !isClosed() && Date.now() > (me._arr || 0); } });
      st.push({ f: WALK, fps: 4.5, cut: true, walkTo: "home", t: 99, say: LINES.morning.concat(dayMood().hung ? LINES.hung : []), keep: true });
      if(ready(b.name, "yawn1")) st.push({ f: S("yawn", [1, 2, 3, 4]), fps: 1.6, t: 2.6 });
      if(stand) st.push({ f: stand.slice().reverse(), fps: 3, t: 1.4 });
      b.outing(st, b.x, function(me){ me.x = (me.rep.slot || 0.5) * me.w.W; me.dir = 1; me.fc = 1; me.show("base"); me._ko = false; });
      b._ko = true;
    });
  }
  function dayTick(dt){
    var closed = isClosed();
    if(closed && !LIFE.closed){ LIFE.closed = true; knockOff(LIFE.started !== true); }
    else if(closed){ if(walkers().some(function(b){ return !b.g && !b._ko; })) knockOff(true); }
    if(!closed && LIFE.closed){ LIFE.closed = false; LIFE.knocked = false; var k = 0;
      walkers().forEach(function(b){ b._arr = Date.now() + 1000 * (k++ * rnd(6, 20)); }); }
    LIFE.started = true;
    return closed;
  }
  /* ---- the running gag ---- */
  function lostTick(dt){
    var today = new Date().toDateString(), L = LIFE.lost;
    if(!L || L.day !== today){
      try { L = JSON.parse(localStorage.getItem("bb.lost") || "null"); } catch(e){ L = null; }
      if(!L || L.day !== today){ var h = nowH(); L = null;
        if(h >= 11 && h < 16 && Math.random() < dt / 1800){ var ws = walkers(); if(ws.length){ var b = pick(ws), its = ITEMS[zl(b)] || ITEMS[""];
          L = { day: today, who: b.name, item: pick(its), found: false, at: Date.now() }; } } }
      LIFE.lost = L; if(L) try { localStorage.setItem("bb.lost", JSON.stringify(L)); } catch(e){}
      if(!L) return;
    }
    if(L.found || smokoNow() || roaming()) return;
    LIFE.lostT -= dt; if(LIFE.lostT > 0) return;
    LIFE.lostT = rnd(1200, 2400);
    var who = anyone(L.who); if(!who || !canRoam(who)){ LIFE.lostT = 5; return; }      /* busy: ask again as soon as they're free */
    var stand = seqIf(who.name, "stand"), st = [];
    if(stand) st.push({ f: stand, fps: 3, t: 1.4 });
    st.push({ f: WALK, fps: 5, cut: true, walkTo: "spot", t: 99 });
    st.push({ f: moodSeq(who, "search"), fps: 2, t: 5, say: [fill(pick(LINES.seen), "i", L.item)], keep: true,
              meet: function(me){ setTimeout(function(){ var c = crew().filter(function(m){ return m !== me && !m.away; }); if(c.length){ var m = pick(c); smokoTalk = true; m.w.say(m, pick(LINES.nope), true); smokoTalk = false; } }, 2600); } });
    st.push({ f: WALK, fps: 4.5, cut: true, walkTo: "home", t: 99 });
    if(stand) st.push({ f: stand.slice().reverse(), fps: 3, t: 1.4 });
    who.outing(st, rnd(0.2, 0.8) * who.w.W, function(me){ me.x = (me.rep.slot || 0.5) * me.w.W; me.dir = 1; me.fc = 1; me.show("base"); });
  }
  /* at smoko, once everyone is in the huddle: it turns up */
  function lostAtSmoko(){
    var L = LIFE.lost; if(!L || L.found || Date.now() - L.at < 60000) return false;
    var c = crew().filter(function(m){ return m.name !== L.who && !m.away; }), who = anyone(L.who);
    if(!c.length || !who) return false;
    var f = pick(c); L.found = true; try { localStorage.setItem("bb.lost", JSON.stringify(L)); } catch(e){}
    smokoTalk = true; f.w.say(f, "Oi. Found " + L.item.replace(/^my /, "your ") + ". It was " + pick(PLACES) + ".", true); smokoTalk = false;
    setTimeout(function(){ smokoTalk = true; who.w.say(who, pick(["...you're fucking kidding me.", "...", "Every. Fucking. Time."]), true); smokoTalk = false; }, 3200);
    return true;
  }
  /* ---- crossovers ---- */
  function guestTick(dt){
    LIFE.guestT -= dt; if(LIFE.guestT > 0 || smokoNow() || roaming()) return;
    LIFE.guestT = rnd(7200, 14400);
    var w = null, i; for(i = 0; i < worlds.length; i++) if(/^[a-z]floor$/.test(worlds[i].zone)) { w = worlds[i]; break; }
    if(!w) return;
    var here = {}; worlds.forEach(function(x){ x.buddies.forEach(function(b){ here[b.name] = 1; }); });
    var pool = []; for(var c in CAST) if(CAST.hasOwnProperty(c) && ACTS[c] && !here[c] && /floor$/.test(ACTS[c].zone || "") && has(c, "walk1") && has(c, "walk4")) pool.push(c);
    if(!pool.length) return;
    var name = pick(pool); want(name, "base", true); for(i = 4; i >= 1; i--) want(name, "walk" + i, true);
    LIFE.guestWait = { name: name, w: w, t: 60 };
  }
  function guestStart(dt){
    var G = LIFE.guestWait; if(!G) return;
    G.t -= dt; if(G.t <= 0){ LIFE.guestWait = null; return; }
    if(!walkReady(G.name) || !ready(G.name, "base") || smokoNow()) return;
    LIFE.guestWait = null;
    var w = G.w, b = new Buddy(w, G.name, -200); b.guest = true; w.buddies.push(b); b.x = -b.wd; b.dir = 1; b.fc = 1;
    b.outing([{ f: WALK, fps: 5, cut: true, walkTo: "spot", t: 99 },
              { f: ["base"], t: 4.5, say: LINES.guest, keep: true, meet: function(me){ setTimeout(function(){ var c = crew().filter(function(m){ return !m.away && m !== me; });
                  if(c.length){ var m = pick(c); m.w.say(m, pick(LINES.huh), true); } }, 2500); } },
              { f: WALK, fps: 5, cut: true, walkTo: "off", t: 99 }],
      w.W * 0.58, function(me){ var i = w.buddies.indexOf(me); if(i !== -1) w.buddies.splice(i, 1); if(me.el.parentNode) me.el.parentNode.removeChild(me.el); });
  }
  function lifeTick(dt){
    if(!LIFE.kitAsked){ LIFE.kitAsked = true; worlds.forEach(function(w){ kit("keg", kitStyle(w)); kit("kegroll", kitStyle(w)); kit("bucket", kitStyle(w)); }); }
    LIFE.moodT -= dt; if(LIFE.moodT <= 0){ LIFE.moodT = 60; moodTick(); }
    LIFE.wxT -= dt; if(LIFE.wxT <= 0){ LIFE.wxT = 1800; fetchWeather(); }
    dripTick(dt);
    if(dayTick(dt)) return true;
    if(smokoNow()) return false;
    guestStart(dt);
    if(roaming()) return false;
    if(LIFE.goneBeers.length || newBeers.length){ LIFE.kegT -= dt;
      if(LIFE.kegT <= 0){ LIFE.kegT = 6;                 /* wait for someone free; then the next one 40 s later */
        if(LIFE.goneBeers.length){ if(kegRun(LIFE.goneBeers[0], true)){ LIFE.goneBeers.shift(); LIFE.kegT = 40; } }
        else if(kegRun(newBeers[0], false)){ newBeers.shift(); LIFE.kegT = 40; } }
      return true; }
    if(dayMood().rain && !LIFE.drip && Math.random() < dt / 600) bucketRun();
    lostTick(dt);
    guestTick(dt);
    return false;
  }
  function scene(dt){
    if(lifeTick(dt)) return;                            /* closed, or a keg / funeral on the go */
    if(tickSmoko(dt)) return;                           /* nothing else happens during smoko */
    if(!crew().length) return;
    roamT -= dt;
    if(roamT <= 0){
      roamT = rnd(60, 150);
      if(!roaming()){
        var c = crew(), who = c.filter(canRoam);
        if(who.length){
          var climbers = who.filter(canLadder);
          if(climbers.length && Math.random() < 0.3){ ladderOuting(pick(climbers)); return; }
          var b = pick(who), mates = c.filter(function(m){ return m !== b && !m.g && !m.roaming && /floor$/.test(m.w.zone); });
          if(!mates.length) mates = c.filter(function(m){ return m !== b && !m.g; });
          if(mates.length) visit(b, pick(mates));
        }
      }
    }
    groupT -= dt;
    if(groupT <= 0){
      groupT = rnd(600, 900);
      var c = crew(), ok = [], g, i, n;
      for(g in GROUPS) if(GROUPS.hasOwnProperty(g)){ n = 0; for(i = 0; i < c.length; i++) if(GROUPS[g].acts[c[i].name]) n++; if(n >= Math.min(3, c.length) || (g === "flare" && n)) ok.push(g); }
      if(ok.indexOf("toast") !== -1) ok.push("toast");     /* the toast is the classic, a bit more often */
      if(ok.length) group(pick(ok));
    }
  }
  var reqFrame = window.requestAnimationFrame || window.webkitRequestAnimationFrame || function(f){ return setTimeout(function(){ f(Date.now()); }, 16); };
  var cancelFrame = window.cancelAnimationFrame || window.webkitCancelAnimationFrame || clearTimeout;
  /* fetch only the characters this board actually shows (a Fire TV has little memory to spare) */
  var preloaded = {};
  /* queue this zone's pictures in turns shared by BOTH zones (floor and shelf): resting poses, then one
     quick move each, then walks, then another move each and so on, so nobody waits for somebody else */
  function preload(zone){
    if(preloaded[zone]) return; preloaded[zone] = true;
    var cs = [], c, f, lists = {}, more = true, i;
    for(c in CAST) if(CAST.hasOwnProperty(c) && ACTS[c] && ACTS[c].zone === zone) cs.push(c);
    for(i = cs.length - 1; i >= 0; i--){ want(cs[i], "base", true); if(cs[i] === "chef") want("chef", "nogrill", true); }
    for(i = 0; i < cs.length; i++) for(var w = 1; w <= 4; w++) want(cs[i], "walk" + w, false, ACTS[cs[i]].fixed ? 3 : 0);
    /* whole moves at a time, characters taking turns, so everyone has something to do within seconds */
    for(i = 0; i < cs.length; i++){
      var r = ACTS[cs[i]], acts = [], k;
      for(k in r) if(r.hasOwnProperty(k) && r[k] && (r[k].seq || r[k].shuffle)) acts.push(r[k].seq || r[k].shuffle);
      acts.sort(function(){ return Math.random() - 0.5; });
      /* the first one is the quickest to fetch: something to do straight away */
      var cost = function(a){ var n = 0, s = {}; for(var z = 0; z < a.length; z++) if(a[z] !== "base" && !s[a[z]]){ s[a[z]] = 1; n++; } return n || 99; }, b0 = 0;
      for(var z0 = 1; z0 < acts.length; z0++) if(cost(acts[z0]) < cost(acts[b0])) b0 = z0;
      if(b0) acts.unshift(acts.splice(b0, 1)[0]);
      var rest = []; for(f in CAST[cs[i]].frames) if(CAST[cs[i]].frames.hasOwnProperty(f)) rest.push([f]);
      lists[cs[i]] = acts.concat(rest);
    }
    for(var turn = 1; more; turn++){ more = false; for(i = 0; i < cs.length; i++){ var l = lists[cs[i]]; if(l.length){ var grp = l.shift(); for(var q = 0; q < grp.length; q++) want(cs[i], grp[q], false, turn); more = true; } } }
  }
  function frame(){
    raf = reqFrame(frame);
    /* the page clock, not the frame timestamp: identical on a TV, and it keeps test recordings honest */
    var now = window.performance && performance.now ? performance.now() : Date.now();
    if(!last) last = now;
    var raw = (now - last) / 1000;
    /* a TV that can't hold ~50fps for a few seconds drops to an even 30: steady beats jittery */
    slowAvg = slowAvg * 0.97 + raw * 0.03;
    if(!half && slowAvg > 0.021) half = true;
    else if(half && slowAvg < 0.0125) half = false;
    if(half && raw < 0.03) return;                       /* wait for the next 30fps slot */
    var dt = Math.min(0.06, raw); last = now;
    if(document.hidden || dt <= 0) return;
    for(var i = 0; i < worlds.length; i++) worlds[i].tick(dt);
    scene(dt);
  }
  var slowAvg = 0.016, half = false;
  function onResize(){ for(var i = 0; i < worlds.length; i++) worlds[i].measure(); }
  function find(stage){ for(var i = 0; i < worlds.length; i++) if(worlds[i].stage === stage) return worlds[i]; return null; }

  window.BeerBuddies = {
    start: function(stage, colors, opts){
      if(!stage || find(stage)) return;
      preload((opts && opts.zone) || "floor");
      var W = new World(stage, opts); worlds.push(W); W.cast(); setTimeout(function(){ if(worlds.indexOf(W) !== -1) W.readyPee(); }, 20000);
      if(!raf){ last = 0; raf = reqFrame(frame); window.addEventListener("resize", onResize); }
    },
    stop: function(){
      if(raf) cancelFrame(raf); raf = null; window.removeEventListener("resize", onResize);
      for(var i = 0; i < worlds.length; i++){ var s = worlds[i].stage; while(s.firstChild) s.removeChild(s.firstChild); }
      worlds = [];
      /* another style is next: its pictures must not queue behind what was left of this one */
      LOADQ = []; QP = {}; preloaded = {};
      LIFE.kitAsked = false;                             /* and it needs its own keg */
    },
    running: function(){ return worlds.length > 0; },
    /* for testing: what everyone is doing right now */
    peek: function(){ var o = [], i, j, b; for(i = 0; i < worlds.length; i++) for(j = 0; j < worlds[i].buddies.length; j++){ b = worlds[i].buddies[j]; o.push([b.name, b.away ? "-" : (b.act || "?"), b.frame, Math.round(b.x), b.g || (b.a && b.a.travel) ? (b.fc != null ? (b.fc < 0 ? -1 : 1) : b.dir) : 0, +(b.fc || 0).toFixed(2), b.dir, Math.round(b.to || 0), +(b.spd || 0).toFixed(1), !!b.leaving, !!b.returning]); } return o; },
    /* for testing: drive time by hand (recording) and force an act */
    manual: function(on){ if(on && raf){ cancelFrame(raf); raf = null; } },
    step: function(dt){ for(var i = 0; i < worlds.length; i++) worlds[i].tick(dt); scene(dt); },
    /* the board passes in what's on tap: used in speech bubbles, and a new beer gets a cheer */
    beers: function(names){
      var clean = [], i, n;
      for(i = 0; i < (names || []).length; i++){ n = String(names[i] || "").trim(); if(n && n.length <= 22) clean.push(n); }
      BEERS = clean;
      var prev = null; try { prev = JSON.parse(localStorage.getItem("bb.beers") || "null"); } catch(e){}
      try { localStorage.setItem("bb.beers", JSON.stringify(clean)); } catch(e){}
      if(prev && prev.length) for(i = 0; i < clean.length; i++) if(prev.indexOf(clean[i]) === -1 && newBeers.indexOf(clean[i]) === -1) newBeers.push(clean[i]);
      if(prev && prev.length && clean.length) for(i = 0; i < prev.length; i++) if(clean.indexOf(prev[i]) === -1 && LIFE.goneBeers.indexOf(prev[i]) === -1) LIFE.goneBeers.push(prev[i]);
      if(LIFE.goneBeers.length + newBeers.length > 4){ LIFE.goneBeers = LIFE.goneBeers.slice(0, 2); newBeers = newBeers.slice(0, 2); }   /* a whole new list: just a couple */
      if(newBeers.length && newT <= 0) newT = 4;
    },
    group: function(name){ group(name); },
    act: function(name, act, version){
      var b = anyone(name); if(!b || !ACTS[name] || !ACTS[name][act] || b.away || b.g) return false;
      var v = version && ACTS[name][act + version] ? act + version : act, q = ACTS[name][v].seq, ok = true; for(var i = 0; i < q.length; i++) if(!ready(name, q[i])){ ok = false; want(name, q[i], true); }
      if(ok){ b.begin(v, version ? { exact: true } : null); b.gapAt = b.t;
        (ACTS[name][act].variants || []).forEach(function(o){ var s = ACTS[name][o] && ACTS[name][o].seq; if(s) s.forEach(function(f){ want(name, f); }); }); }   /* fetch the other versions ready for the next press */
      return ok; },
    smoko: function(){ smokoKey = "test" + Date.now(); startSmoko(); },
    /* the working day + the rest of LIFE: hours from the board's dim settings; test hooks */
    hours: function(open, close){ if(LIFE.allday) return; if(open != null && !isNaN(open)) LIFE.open = +open; if(close != null && !isNaN(close)) LIFE.close = +close; },
    where: function(lat, lon){ LIFE.lat = lat; LIFE.lon = lon; LIFE.wxT = 0; },
    weather: function(w){ LIFE.wx = w; LIFE.moodT = 0; },
    keg: function(beer, rip){ return kegRun(beer, rip); },
    /* the whole crew knocks off, then strolls back in as if it's opening time */
    day: function(secs){ LIFE.shutTill = Date.now() + (secs || 35) * 1000; },
    ladderAny: function(){ var ws = walkers().filter(canLadder); if(!ws.length || smokoNow() || roaming()) return false; ladderOuting(pick(ws)); return true; },
    /* play a delivery (or a send-off) on command, in turn, without touching the beer list */
    delivery: function(beer, rip){ if(beer){ (rip ? LIFE.goneBeers : newBeers).unshift(beer); LIFE.kegT = 0; } },
    bucket: function(){ bucketRun(); },
    knock: function(){ LIFE.closed = true; knockOff(false); },
    reopen: function(){ LIFE.closed = false; walkers().forEach(function(b, k){ b._arr = Date.now() + k * 4000; }); LIFE.open = 0; LIFE.close = 0; },
    guest: function(name){ LIFE.guestT = 0; guestTick(0); if(name && LIFE.guestWait){ LIFE.guestWait.name = name; want(name, "base", true); for(var i = 4; i >= 1; i--) want(name, "walk" + i, true); } return LIFE.guestWait && LIFE.guestWait.name; },
    lose: function(){ var ws = walkers(); if(!ws.length) return null; var b = ws[0]; LIFE.lost = { day: new Date().toDateString(), who: b.name, item: pick(ITEMS[zl(b)] || ITEMS[""]), found: false, at: Date.now() - 120000 }; LIFE.lostT = 0; return LIFE.lost; },
    life: function(){ return { open: LIFE.open, close: LIFE.close, closed: isClosed(), wx: LIFE.wx, mood: dayMood(), lost: LIFE.lost, gone: LIFE.goneBeers, kit: KIT }; },
    ladder: function(name){ var b = anyone(name); if(b && canLadder(b)){ ladderOuting(b); return true; } return false; },
    visit: function(name, mate){ var b = anyone(name), m = anyone(mate); if(b && m && canRoam(b)) visit(b, m); return !!(b && m && canRoam(b)); },
    say: function(name, text){ var b = anyone(name); if(b) b.w.say(b, text, true); },
    lastGroup: function(){ return lastGroup; },
    force: function(name, act){ for(var i = 0; i < worlds.length; i++){ var b = worlds[i].get(name); if(b){ if(GAGS[act]){ if(b.away) b.enter(act); else b.gag(act); } else { if(b.away) b.enter(); b.begin(act); } } } }
  };
})();
