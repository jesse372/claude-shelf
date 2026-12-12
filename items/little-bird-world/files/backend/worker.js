import {DurableObject} from 'cloudflare:workers';
import {initialWorld,advance,applyDecision,remember,observation,SYSTEM} from '../shared/world.js';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export class PipWorld extends DurableObject{
 constructor(ctx,env){super(ctx,env);ctx.blockConcurrencyWhile(async()=>{ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS world (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');if(!this.read())this.write({world:initialWorld(),lease:null,snapshots:[],lastAgent:null,lastError:null});});}
 read(){const row=this.ctx.storage.sql.exec('SELECT data FROM world WHERE id=1').toArray()[0];return row?JSON.parse(row.data):null;}
 write(data){this.ctx.storage.sql.exec('INSERT INTO world(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',JSON.stringify(data));}
 async request(path,method,body){const d=this.read(),s=d.world,now=Date.now();
  if(path==='/snapshot'){advance(s,now);return {world:s,health:{lastAgent:d.lastAgent,lastError:d.lastError,thinking:!!d.lease&&d.lease.expires>now,leaseExpires:d.lease?.expires||null},undoAvailable:d.snapshots.length>0};}
  if(path==='/lease'){
   d.lastAgent=now;if(s.paused){this.write(d);return {skip:'paused'};}if(d.lease&&d.lease.expires>now){this.write(d);return {skip:'busy'};}
   if(s.lastDecision&&now-s.lastDecision<240000){this.write(d);return {skip:'not due'};}
   advance(s,now);const seen=observation(s);d.lease={id:crypto.randomUUID(),expires:now+240000,messageIds:seen.messages.map(m=>m.id)};this.write(d);return {lease:d.lease.id,system:SYSTEM,prompt:JSON.stringify(seen)};
  }
  if(path==='/commit'){
   if(!d.lease||body.lease!==d.lease.id||d.lease.expires<now||s.paused)throw Error('Lease expired or cancelled');
   const before=structuredClone(s);const results=applyDecision(s,body.decision,now);d.snapshots.unshift(before);d.snapshots=d.snapshots.slice(0,10);const seen=Array.isArray(body.seenMessageIds)?body.seenMessageIds:[];s.messages=s.messages.filter(m=>!(d.lease.messageIds.includes(m.id)&&seen.includes(m.id)));d.lease=null;d.lastError=results.length&&!results.some(r=>r.ok)?'Pip’s proposed edits were rejected; he will see the feedback.':null;d.lastAgent=now;this.write(d);return {ok:true,revision:s.revision,results,lastDecision:s.lastDecision};
  }
  if(path==='/failure'){if(d.lease&&body.lease===d.lease.id){d.lease=null;d.lastError=String(body.error||'Local model did not answer').slice(0,180);d.lastAgent=now;this.write(d);}return {ok:true};}
  if(path==='/message'){if(typeof body.text!=='string'||!body.text.trim()||body.text.length>400)throw Error('Write a note of 1–400 characters');if(s.messages.length>=12)throw Error('Pip has enough notes to read for now');s.messages.push({id:crypto.randomUUID(),text:body.text.trim(),at:now});remember(s,'Visitor: '+body.text.trim(),'visitor',now);s.needs.social=Math.min(1,s.needs.social+.15);s.revision++;this.write(d);return {ok:true};}
  if(path==='/pause'){if(typeof body.paused!=='boolean')throw Error('Invalid pause');advance(s,now);if(s.travel){s.travel.duration=s.paused?s.travel.duration:Math.max(1,s.travel.duration-(now-s.travel.startedAt));s.travel.from={...s.position};s.travel.startedAt=now;}s.paused=body.paused;d.lease=null;s.updatedAt=now;s.revision++;this.write(d);return {ok:true,paused:s.paused};}
  if(path==='/rename'){if(typeof body.name!=='string'||!body.name.trim()||body.name.length>20)throw Error('Invalid name');s.name=body.name.trim();s.revision++;this.write(d);return {ok:true};}
  if(path==='/undo'){if(!d.snapshots.length)throw Error('No previous version yet');const prior=d.snapshots.shift();prior.revision=s.revision+1;prior.paused=true;prior.updatedAt=now;d.world=prior;d.lease=null;this.write(d);return {ok:true};}
  throw Error('Unknown endpoint');
 }
}
async function authorized(request,env){if(!env.WORLD_TOKEN)return false;const supplied=request.headers.get('Authorization')||'',expected='Bearer '+env.WORLD_TOKEN;const enc=new TextEncoder(),a=await crypto.subtle.digest('SHA-256',enc.encode(supplied)),b=await crypto.subtle.digest('SHA-256',enc.encode(expected));return crypto.subtle.timingSafeEqual(a,b);}
export default {async fetch(request,env){const path=new URL(request.url).pathname;if(path==='/health')return json({ok:true,service:'pip-world'});if(!await authorized(request,env))return json({error:'Unauthorized'},401);if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed'},405);if((path==='/snapshot')!==(request.method==='GET'))return json({error:'Method not allowed'},405);
 try{if(Number(request.headers.get('content-length'))>30000)return json({error:'Too large'},413);const raw=request.method==='POST'?await request.text():'';if(raw.length>30000)return json({error:'Too large'},413);const body=raw?JSON.parse(raw):{};const result=await env.WORLD.getByName('pip').request(path,request.method,body);return json(result);}catch(e){console.warn(JSON.stringify({event:'world_request_rejected',path,message:e.message}));return json({error:e.message},400);}
}};
