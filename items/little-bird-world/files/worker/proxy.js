export default {async fetch(request,env){const url=new URL(request.url);if(url.pathname.startsWith('/api/')){
 const route=url.pathname.slice(4);const allowed={'/snapshot':'GET','/message':'POST','/pause':'POST','/rename':'POST','/undo':'POST'};
 if(allowed[route]!==request.method)return Response.json({error:'Not found'},{status:404});
 if(request.method==='POST'&&request.headers.get('Origin')!==url.origin)return Response.json({error:'Invalid origin'},{status:403});
 if(!env.WORLD_URL||!env.WORLD_TOKEN)return Response.json({error:'World connection not configured'},{status:503});
 const raw=request.method==='POST'?await request.text():undefined;if(raw&&raw.length>2000)return Response.json({error:'Too large'},{status:413});
 try{const result=await fetch(env.WORLD_URL+route,{method:request.method,headers:{Authorization:'Bearer '+env.WORLD_TOKEN,'Content-Type':'application/json'},body:raw,signal:AbortSignal.timeout(20000)});return new Response(result.body,{status:result.status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});}catch{return Response.json({error:'World is temporarily unreachable. Your world is saved.'},{status:503});}
 }
 const path=url.pathname==='/'?'/index.html':url.pathname;const asset=ASSETS[path];if(!asset)return new Response('Not found',{status:404});const body=asset.binary?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body;return new Response(body,{headers:{'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'}});
}};
