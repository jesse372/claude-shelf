import * as T from './vendor/three.module.js';
import {ACTIONS,PLACES,clock} from './brain.js';
export function createWorld(container,state){
 const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,alpha:false});
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;container.append(renderer.domElement);
 const camera=new T.OrthographicCamera(-12,12,10,-10,.1,100);let angle=.58,zoom=1,pointer=null;const target=new T.Vector3(0,0,0);
 const hemi=new T.HemisphereLight(0xdce9e0,0x314647,2.6);scene.add(hemi);const sun=new T.DirectionalLight(0xffd6a2,3.4);sun.position.set(-7,14,6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:1,far:40});sun.shadow.normalBias=.04;scene.add(sun);
 const mats=new Map();function mat(color){if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:1,flatShading:true}));return mats.get(color);}
 function mesh(geometry,color,x,y,z,parent=scene){const m=new T.Mesh(geometry,mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 const ball=(c,x,y,z,s=1,parent=scene)=>{const m=mesh(new T.IcosahedronGeometry(1,1),c,x,y,z,parent);m.scale.setScalar(s);return m;};
 const box=(c,x,y,z,w,h,d,parent=scene)=>mesh(new T.BoxGeometry(w,h,d),c,x,y,z,parent);
 const cyl=(c,x,y,z,r1,r2,h,n=8,parent=scene)=>mesh(new T.CylinderGeometry(r1,r2,h,n),c,x,y,z,parent);
 const ocean=mesh(new T.PlaneGeometry(200,200),0x1c4a53,0,-1.15,0);ocean.rotation.x=-Math.PI/2;ocean.receiveShadow=false;
 const island=cyl(0xa9ba73,0,-.14,0,6.65,6.75,.5,12);island.rotation.y=.12;
 cyl(0xe4cf9c,0,-.52,0,6.85,6.3,.55,12).rotation.y=.12;cyl(0x6e8880,0,-.91,0,6.3,5.65,.5,12).rotation.y=.12;
 const ripples=[];for(let i=0;i<4;i++){const m=new T.Mesh(new T.RingGeometry(7+i*1.15,7.025+i*1.15,90),new T.MeshBasicMaterial({color:0x88b5aa,transparent:true,opacity:.13-i*.025,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.y=-1.12+i*.001;scene.add(m);ripples.push(m);}
 function stone(x,z,s=.3,color=0x8a9c89){const m=ball(color,x,.08+s*.35,z,s);m.scale.y*=.65;m.rotation.set(.1,x,.3);return m;}
 let rng=42;function random(){rng=(rng*1664525+1013904223)>>>0;return rng/4294967296;}
 // Worn paths connect places; all geometry is original.
 for(const p of Object.values(PLACES)){const d=Math.hypot(p.x,p.z);for(let n=.5;n<d;n+=.4){const f=n/d;const m=cyl(0xc4c38a,p.x*f,.119,p.z*f,.34,.34,.012,7);m.scale.x=1.2;m.rotation.y=n;}}
 function tree(x,z,size=1){const g=new T.Group();g.position.set(x,.08,z);scene.add(g);const tr=cyl(0x806f4f,0,1*size,0,.14*size,.23*size,2*size,6,g);tr.rotation.z=-.06;for(const [dx,dy,dz,s,c] of [[-.5,2.1,0,.9,0x5d8761],[.45,2.4,.1,1.05,0x78a16b],[0,2.9,-.1,.9,0x8bae75],[.2,2.1,.6,.75,0x6e945e]])ball(c,dx*size,dy*size,dz*size,s*size,g);return g;}
 tree(-4.6,-2.8,1.25);tree(3.3,-3.8,1);tree(5,-.1,.65);tree(-4.9,.6,.65);tree(-.8,-4.8,.7);
 // A tiny shelter and a woven nest.
 box(0xbca17a,-3.8,.65,-2.45,1.4,1.15,1.05);const roof=cyl(0x506f5c,-3.8,1.5,-2.45,0,1.15,.8,4);roof.rotation.y=Math.PI/4;
 box(0x514c3a,-3.8,.5,-1.913,.53,.8,.03);box(0xe1c797,-3.8,.12,-1.65,1.05,.12,.45);
 const nest=mesh(new T.TorusGeometry(.48,.13,5,14),0xab8555,-3.5,.22,-2.1);nest.rotation.x=Math.PI/2;
 // Berry garden, fence and stepping stones.
 for(let i=0;i<3;i++){const bush=ball(0x578366,3.1+i*.6,.42,-2.5+Math.sin(i)*.25,.53);bush.scale.y=.85;for(let j=0;j<4;j++)ball(0xda987c,3.1+i*.6+(random()-.5)*.6,.65+random()*.25,-2.3+random()*.22,.085);}
 for(let i=0;i<4;i++)box(0xccb789,2.65+i*.5,.37,-3,.08,.6,.09);box(0xccb789,3.4,.45,-3,1.8,.07,.08);
 // Pond: a shallow blue pool edged with smooth stones.
 const pond=cyl(0x6bafb2,3.15,.13,2.6,1.25,1.25,.025,32);pond.scale.set(1.1,1,.78);
 for(let i=0;i<11;i++){const a=i/11*Math.PI*2;stone(3.15+Math.cos(a)*1.45,2.6+Math.sin(a)*1.07,.16+random()*.1);}
 const lily=cyl(0x8aab6c,3.8,.16,2.85,.27,.27,.02,12);ball(0xe9c4ae,3.8,.25,2.85,.12);
 for(let i=0;i<6;i++){const reed=cyl(0x6c916b,4.3+random()*.3,.45,2+random()*.4,.025,.03,.7,4);reed.rotation.z=(random()-.5)*.3;}
 // The workshop, complete with a canvas and little things to collect.
 box(0xb89565,-3.25,.62,2.7,1.6,.13,.8);for(const x of [-3.87,-2.63])for(const z of [2.42,2.98])box(0x896e4c,x,.33,z,.09,.6,.09);
 box(0x806648,-3.6,.8,3.45,.07,1.5,.07).rotation.z=.12;box(0x806648,-3.0,.8,3.45,.07,1.5,.07).rotation.z=-.12;
 box(0xe0d7af,-3.3,1.2,3.42,.72,.65,.07);box(0x88a58b,-3.3,1.2,3.465,.47,.35,.015).rotation.z=.2;
 cyl(0xab7555,-2.8,.81,2.65,.12,.1,.26,8);for(let i=0;i<4;i++)stone(-3.6+i*.18,2.7,.08,0xa8b4a6).position.y=.75;
 // Ferns, grass tufts, flowers and rocks around the rim.
 for(let i=0;i<56;i++){const a=random()*Math.PI*2,r=4.6+random()*1.8,x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.hypot(x-3,z-2.6)<1.8)continue;for(let j=0;j<3;j++){const g=mesh(new T.ConeGeometry(.07,.25+random()*.24,3),i%3?0x799661:0xb3bc78,x+(random()-.5)*.25,.24,z+(random()-.5)*.25);g.rotation.z=(random()-.5)*.6;}if(i%8===0){cyl(0x64865b,x,.35,z,.02,.02,.4,4);ball(0xf0d4a0,x,.55,z,.1);}}
 for(const [x,z,s] of [[-1.9,-5.2,.5],[1,-5,.4],[5.2,1.4,.36],[-5,2.8,.55],[-1,5.4,.3],[1.6,5,.38]])stone(x,z,s);
 // Bird: cream chest, blue-green wings, tiny orange feet and a curious crest.
 const bird=new T.Group();scene.add(bird);const body=new T.Group();bird.add(body);
 const belly=mesh(new T.SphereGeometry(.42,20,14),0xf3e5bf,0,.64,0,body);belly.scale.set(1,1.2,.9);
 const head=mesh(new T.SphereGeometry(.31,20,14),0xf5e7c6,0,1.03,.13,body);head.scale.set(1,.95,1);
 const wings=[];for(const sign of [-1,1]){const wing=mesh(new T.SphereGeometry(.23,12,8),0x5f9291,sign*.34,.68,-.01,body);wing.scale.set(.4,1.28,.9);wing.rotation.z=sign*-.24;wings.push(wing);const eye=mesh(new T.SphereGeometry(.045,12,8),0x283b37,sign*.17,1.085,.38,body);mesh(new T.SphereGeometry(.012,8,6),0xffffff,sign*.17-.009,1.098,.42,body);}
 const beak=mesh(new T.ConeGeometry(.095,.23,5),0xe3a064,0,.975,.47,body);beak.rotation.x=Math.PI/2;
 const feet=[];for(const sign of [-1,1]){cyl(0xcf9761,sign*.15,.17,.03,.025,.025,.25,5,bird);const f=box(0xdfaa70,sign*.15,.07,.12,.14,.055,.23,bird);feet.push(f);}
 for(let i=0;i<3;i++){const feather=mesh(new T.ConeGeometry(.06,.25,5),0x6b9b91,(i-1)*.07,1.34,.04,body);feather.rotation.x=-.3-i*.15;}
 const tail=mesh(new T.ConeGeometry(.15,.45,4),0x5f9291,0,.6,-.43,body);tail.rotation.x=-1;
 // Objects appear in the real scene when left by a visitor.
 const seeds=new T.Group();scene.add(seeds);for(let i=0;i<9;i++)ball(0xf1d58e,3.4+(random()-.5)*.5,.19,-1.7+(random()-.5)*.4,.035,seeds);
 const gifts=new T.Group();scene.add(gifts);for(let i=0;i<5;i++){const g=ball(0xc0d1c0,-2.65+i*.13,.76,2.9,.08,gifts);g.scale.y=.65;}
 // Atmosphere stays subtle; the world changes light through its own day.
 const clouds=[];for(const [x,z,sc] of [[-10,-11,1],[8,-12,.8],[12,7,.6]]){const g=new T.Group();g.position.set(x,5,z);scene.add(g);for(let i=0;i<4;i++){const c=ball(0xc4d8ce,i*.7,Math.sin(i)*.2,0,.7,g);c.scale.set(1.3,.4,.65);}g.scale.setScalar(sc);clouds.push(g);}
 const rainGeometry=new T.BufferGeometry(),rainPositions=new Float32Array(300*6);for(let i=0;i<rainPositions.length;i+=6){rainPositions[i]=rainPositions[i+3]=(random()-.5)*16;rainPositions[i+1]=random()*12;rainPositions[i+4]=rainPositions[i+1]-.24;rainPositions[i+2]=rainPositions[i+5]=(random()-.5)*16;}rainGeometry.setAttribute('position',new T.BufferAttribute(rainPositions,3));const rain=new T.LineSegments(rainGeometry,new T.LineBasicMaterial({color:0xc1d9dd,transparent:true,opacity:.4}));scene.add(rain);
 const fireflyGeo=new T.BufferGeometry();const fp=new Float32Array(60);for(let i=0;i<fp.length;i+=3){fp[i]=(random()-.5)*11;fp[i+1]=.7+random()*2;fp[i+2]=(random()-.5)*11;}fireflyGeo.setAttribute('position',new T.BufferAttribute(fp,3));const fireflies=new T.Points(fireflyGeo,new T.PointsMaterial({color:0xf3e5a5,size:.07,transparent:true}));scene.add(fireflies);
 function resize(){const w=innerWidth,h=innerHeight,aspect=w/h;renderer.setSize(w,h);const size=w<650?7.5/aspect:8.5;camera.left=-size*aspect;camera.right=size*aspect;camera.top=size;camera.bottom=-size;camera.zoom=zoom;camera.setViewOffset(w,h,w<650?0:-Math.min(w*.1,150),w<650?-h*.10:0,w,h);camera.updateProjectionMatrix();}
 function reset(){angle=.58;zoom=1;resize();}addEventListener('resize',resize);resize();
 const canvas=renderer.domElement;canvas.addEventListener('pointerdown',e=>{pointer={x:e.clientX,id:e.pointerId};canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(pointer&&pointer.id===e.pointerId){angle-=(e.clientX-pointer.x)*.007;pointer.x=e.clientX;}});canvas.addEventListener('pointerup',()=>pointer=null);canvas.addEventListener('pointercancel',()=>pointer=null);canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom-e.deltaY*.001,.75,1.75);resize();},{passive:false});
 addEventListener('keydown',e=>{if(/INPUT|TEXTAREA/.test(e.target.tagName)||document.querySelector('dialog[open]'))return;if(e.key==='r'||e.key==='R')reset();if(['+','=','-'].includes(e.key)){zoom=T.MathUtils.clamp(zoom+(e.key==='-'?-.1:.1),.75,1.75);resize();}});
 const label=document.querySelector('#pipLabel');let previous={...state.position};
 function render(t,dt){
  const hour=clock(state).hour,daylight=hour>=6&&hour<20,night=daylight?0:1;scene.background=new T.Color(night?0x102936:state.rain?0x294c54:0x2b5760);scene.fog=new T.Fog(scene.background,28,65);hemi.intensity=night?1.1:state.rain?1.7:2.6;sun.intensity=night?.35:state.rain?1.2:3.4;sun.color.set(night?0x9ebfe0:0xffd6a2);fireflies.visible=!!night;fireflies.rotation.y=t*.015;
  camera.position.set(Math.sin(angle)*20,17,Math.cos(angle)*20);camera.lookAt(target);
  const p=state.position;bird.position.set(p.x,.1,p.z);const dx=p.x-previous.x,dz=p.z-previous.z;const walking=state.phase==='walking'&&!state.paused&&!document.hidden;
  if(walking&&Math.hypot(dx,dz)>.0001)bird.rotation.y=Math.atan2(dx,dz);previous={...p};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const motion=!state.paused&&!document.hidden&&!reduced;
  body.position.y=motion?(walking?Math.abs(Math.sin(t*13))*.09:Math.sin(t*2.3)*.018):0;body.rotation.x=state.phase==='acting'&&state.action==='eat'&&motion?Math.sin(t*5)*.15:0;
  const sleeping=state.action==='sleep'&&state.phase==='acting';body.scale.y=sleeping?.83:1;body.position.y+=sleeping?-.1:0;
  wings.forEach((w,i)=>w.rotation.z=(i===0?-1:1)*(-.24+(state.action==='greet'&&state.phase==='acting'&&motion?Math.sin(t*7)*.3:0)));feet.forEach((f,i)=>f.position.z=.12+(walking&&motion?Math.sin(t*13+i*Math.PI)*.08:0));
  rain.visible=state.rain;if(state.rain&&motion){for(let i=1;i<rainPositions.length;i+=6){rainPositions[i]-=dt*6;if(rainPositions[i]<0)rainPositions[i]=12;rainPositions[i+3]=rainPositions[i]-.24;}rainGeometry.attributes.position.needsUpdate=true;}
  seeds.visible=state.items.seeds>0;gifts.children.forEach((g,i)=>g.visible=i<state.items.pebbles);ripples.forEach((r,i)=>{const k=1+Math.sin(t*.3+i)*.02;r.scale.set(k,k,1);});clouds.forEach((c,i)=>c.position.x+=motion?Math.sin(t*.05+i)*dt*.025:0);
  const screen=new T.Vector3(p.x,2,p.z).project(camera);label.style.left=`${(screen.x*.5+.5)*innerWidth}px`;label.style.top=`${(-screen.y*.5+.5)*innerHeight}px`;label.style.opacity=screen.z<1?'1':'0';renderer.render(scene,camera);
 }
 return {render,reset};
}
