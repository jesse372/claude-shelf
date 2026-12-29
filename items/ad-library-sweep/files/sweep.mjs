// Read-only sweep of Meta's public Ad Library (no login). Long-running ads = likely profitable.
// Usage: ./launch.sh adlib 9377 ; node sweep.mjs ; python3 parse.py   (edit JOBS below, or pass JOBS as JSON in the environment)
import { connect } from "./cdp.mjs";
import fs from "fs";
const MAXDATE = process.env.MAXDATE || new Date(Date.now()-60*864e5).toISOString().slice(0,10);   // only ads that started on/before this (60+ days)
const JOBS = (process.env.JOBS ? JSON.parse(process.env.JOBS) : [
  ["AU","wedding photographer perth"],["AU","wedding photography perth"],["AU","wedding videographer perth"],
  ["AU","perth wedding"],["AU","wedding photographer"],["AU","wedding videographer"],["AU","wedding photography"],
  ["AU","wedding photo and film"],["AU","wedding film"],
  ["US","wedding photographer"],["US","wedding videographer"],["US","wedding photography packages"],
  ["GB","wedding photographer"],["GB","wedding videographer"],["NZ","wedding photographer"],["CA","wedding photographer"],
]);
const c = await connect({ port: 9377, device: null });
await c.send("Emulation.setDeviceMetricsOverride",{width:1400,height:1200,deviceScaleFactor:1,mobile:false});
const grab = `(() => {
  const out=[]; const seen=new Set();
  const ids=[...document.querySelectorAll('span,div')].filter(e=>e.childElementCount===0 && /^Library ID: \\d+/.test(e.textContent));
  for(const s of ids){
    let n=s; let card=null;
    for(let i=0;i<14&&n.parentElement;i++){ n=n.parentElement;
      const cnt=(n.parentElement?.innerText.match(/Library ID: /g)||[]).length;
      if(cnt>1){card=n;break;} }
    if(!card) card=n;
    const id=s.textContent.match(/\\d+/)[0]; if(seen.has(id)) continue; seen.add(id);
    const v=card.querySelector('video');
    const imgs=[...card.querySelectorAll('img')].map(i=>i.src).filter(u=>!/s60x60|p50x50|emoji/.test(u));
    const links=[...card.querySelectorAll('a[href]')].map(a=>a.href).filter(h=>/l\\.facebook\\.com|instagram\\.com|fb\\.me|m\\.me/.test(h)).slice(0,2);
    out.push({id,text:card.innerText,video:!!v,poster:v?v.poster:null,video_src:v?v.src:null,img:imgs.slice(0,3),nimg:imgs.length,links});
  }
  return out; })()`;
for (const [country,q] of JOBS) {
  const url=`https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${country}&q=${encodeURIComponent(q)}&search_type=keyword_unordered&media_type=all&start_date[min]=&start_date[max]=${MAXDATE}&sort_data[mode]=total_impressions&sort_data[direction]=desc`;
  try { await c.goto(url, 7000); } catch(e){ console.log(country,q,"FAIL",e.message); continue; }
  let last=0, same=0;
  for(let i=0;i<45;i++){
    await c.ev(`window.scrollTo(0,document.body.scrollHeight)`); await c.wait(1800);
    const n=await c.ev(`(document.body.innerText.match(/Library ID: /g)||[]).length`);
    if(n===last){ if(++same>=3) break; } else same=0; last=n; if(n>=160) break;
  }
  const total=await c.ev(`(document.body.innerText.match(/~?[\\d,]+\\+? results?/)||[''])[0]`);
  const ads=await c.ev(grab);
  fs.writeFileSync(`data/${country}-${q.replace(/ /g,'_')}.json`, JSON.stringify({country,q,total,fetched:new Date().toISOString(),ads},null,1));
  console.log(country,q,"|",total,"| got",ads.length);
}
c.close();
