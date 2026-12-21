import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {effects} from '../fx/paladin-fx.mjs';
const {PI,sin,cos,min,max,abs}=Math,tau=PI*2;
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const canvas=$('#view'),scene=new T.Scene(),cam=new T.PerspectiveCamera(26,1,.07,65);
const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
gl.setPixelRatio(Math.min(devicePixelRatio,2));gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;
gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=.84;
const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(gl);
scene.environment=pmrem.fromScene(room,.021).texture;scene.environmentIntensity=.565;room.dispose();pmrem.dispose();
scene.add(new T.HemisphereLight(0xffefe3,0x98799e,.89));
function sun(c,intens,x,y,z){
 let l=new T.DirectionalLight(c,intens);l.position.set(x,y,z);scene.add(l);return l
}
const key=sun(0xffdbab,3.22,-4,6,3);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{near:.5,far:16,top:3.8,bottom:-3.8,left:-3.8,right:3.8});key.shadow.normalBias=.016;key.shadow.bias=-.00032;key.shadow.radius=3;
sun(0x96bfff,.9,4,3,2);sun(0xffad56,5.9,2,3,-4);
sun(0xffb971,1.1,-2,1,4);
const dais=new T.Group(),board=new T.Group(),env=new T.Group(),leafGroup=new T.Group();
scene.add(dais,board,env,leafGroup);board.visible=false;
function prop(parent,geo,c,m,r,x,y,z){
 const o=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,metalness:m,roughness:r}));parent.add(o);o.position.set(x,y,z);o.receiveShadow=true;return o
}
function ring(a,b,y,c,m=.45){let r=prop(dais,new T.RingGeometry(a,b,96),c,m,.45,0,y,0);r.rotation.x=-PI/2}
for(const [r,r2,h,y,c,m] of [[2.63,2.57,.2,-.35,0x493342,.22],[2.59,2.62,.05,-.226,0xc98436,.64],[2.49,2.46,.1,-.157,0x473742,.3],[2.55,2.53,.06,-.085,0xd59640,.62],[2.46,2.55,.052,-.028,0x986553,.24],[2.4,2.4,.03,-.015,0xb68a69,.14]])
 prop(dais,new T.CylinderGeometry(r,r2,h,96),c,m,.57,0,y,0);
ring(2.09,2.37,.003,0x374065,.42);ring(2.36,2.416,.007,0xffc360);ring(2.03,2.09,.007,0xeab258);ring(1.939,1.961,.006,0x845447);
for(let j=0;j<32;j++){
 const a=j*PI/16,g=new T.Group();dais.add(g);g.rotation.y=a;
 const d=prop(g,new T.OctahedronGeometry(1),0xe9ab4a,.5,.32,0,.006,2.23);
 d.scale.set(j%4?.047:.104,.027,j%4?.066:.137);
 if(j%4===0){let arrow=prop(g,new T.OctahedronGeometry(1),0xeebc76,.5,.35,0,.003,1.76);arrow.scale.set(.094,.012,.29)}
}
const tileSize=2.93;
for(let x=-3;x<=3;x++)for(let z=-2;z<=2;z++){
 const o=prop(board,new RoundedBoxGeometry(tileSize-.036,.25,tileSize-.036,1,.052),x||z?(x+z)%2===0?0xc28f77:0xe4b491:0xdeb678,.03,.88,tileSize*x,-.132,z*tileSize);
 if(!x&&!z)for(let s of [-1,1])for(let flip of [0,1]){
  const bar=prop(board,new T.BoxGeometry(2.773,.009,.029),0xffcc56,.48,.37,0,.002,0);bar.rotation.y=PI/2*flip;bar.position[flip?'x':'z']=s*1.391;
 }
}
function shadow(x,z,w,d,op){
 const c=document.createElement('canvas');c.width=c.height=96;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
 g.addColorStop(0,'rgba(22,6,23,1)');g.addColorStop(1,'rgba(32,4,12,0)');ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
 const o=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,opacity:op}));
 scene.add(o);o.rotation.x=-PI/2;o.position.set(x,.018,z);
}
shadow(0,0,2.65,1.87,.53);for(let x of [-.43,.43])shadow(x,.09,.84,.89,.74);
const leafShape=new T.Shape([[-.02,-1],[.04,-.44],[-.47,-.54],[-.92,-.02],[-.55,.01],[-.7,.51],[-.27,.39],[0,1.1],[.27,.39],[.74,.55],[.51,.02],[.93,-.04],[.47,-.55],[.06,-.44],[.03,-1]].map(p=>new T.Vector2(...p)));
const leafGeo=new T.ShapeGeometry(leafShape);const leaves=[];
for(let i=0;i<32;i++){
 const m=prop(leafGroup,leafGeo,[0xd13709,0xff8a00,0xcf3709,0xfeae12][i%4],.01,.59,0,0,0);m.material.side=T.DoubleSide;m.scale.setScalar(.055+.06*(sin(i*7)+1)/2);
 if(i<18){const r=1.6+.51*sin(i*3);m.position.set(r*sin(i*27),.025,r*cos(i*27));m.rotation.set(-1.57,.02,i*1.3);m.castShadow=true}
 else leaves.push(m);
}
const pointArr=[];for(let i=0;i<90;i++)pointArr.push(4*sin(127*i),2+2.7*cos(79*i),-1.77+2*sin(i*1831));
const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(pointArr,3));
const dust=new T.Points(pg,new T.PointsMaterial({size:.022,color:0xffdc70,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.78}));scene.add(dust);
const kit=window.KIT, sounds=Object.fromEntries(Object.entries(kit.audio).map(([k,b])=>[k,new Audio(b)]));
let time=0,clock=0,current,clip='Idle',star=1,lastTime=-1,sound=false,auto=true,angle='front',zoom=1,yaw=.325,pitch=.177,wantYaw=yaw,wantPitch=pitch,drift=0;
function setView(v){
 angle=v;board.visible=v==='board';dais.visible=!board.visible;
 wantYaw=({front:.325,back:PI+.31,board:PI,turn:yaw})[v]??yaw;
 wantYaw=yaw+Math.atan2(sin(wantYaw-yaw),cos(wantYaw-yaw));
 wantPitch=v==='board'?PI/3:.177;zoom=1;mark('.angle button','v',v)
}
function mark(sel,k,v){for(const b of $$(sel))b.classList.toggle('on',b.dataset[k]===String(v))}
function selectTier(t){
 if(current)current.scene.visible=false;star=t;current=models[t-1];current.scene.visible=true;
 mark('.tiers button','tier',t);$('#hp').textContent=Math.round(540*[0,1,2.18,4.8][t]);$('#atk').textContent=Math.round(28*[0,1,2.18,4.8][t]);
 play(clip)
}
function play(n){
 time=0;lastTime=-.1;clip=n;current.mixer.stopAllAction();
 const a=current.mixer.clipAction(current.animations.find(a=>a.name===n));a.setLoop(T.LoopOnce);a.clampWhenFinished=true;a.reset().play();current.action=a;
 mark('.tray button','name',n)
}
function tick(dt=0){
 if(!current)return;
 const length=current.action.getClip().duration;
 if(dt>0){
   clock+=dt;time+=dt;
   if(time>=length+(clip==='Fall'?.7:0)){time=0;lastTime=-.001;current.action.reset().play()}
   if(angle==='turn')wantYaw+=dt*.53;
   yaw+=(wantYaw-yaw)*(1-Math.exp(-dt*9));pitch+=(wantPitch-pitch)*(1-Math.exp(-dt*9));
 }
 const t=Math.min(time,length);
 current.action.time=t;current.mixer.update(0);current.fx(clip,t,clock);
 if(sound&&dt>0)for(const [when,key] of kit.events[clip]||[]){
   if(t>=when&&lastTime<when){let s=sounds[key];s.volume=.39;s.currentTime=0;s.play().catch(()=>{})}
 }
 lastTime=t;
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(w!==canvas.width/gl.getPixelRatio()||h!==canvas.height/gl.getPixelRatio())gl.setSize(w,h,false);
 cam.aspect=w/h;
 const k=T.MathUtils.smoothstep(pitch,.29,1.1),target=1.60-.74*k;
 const distance=(10.56+2.30*k)*Math.max(1,.91/cam.aspect)/zoom;
 cam.position.set(distance*sin(yaw)*cos(pitch),distance*sin(pitch)+target,distance*cos(yaw)*cos(pitch));
 cam.lookAt(0,target,0);cam.updateProjectionMatrix();
 leaves.forEach((leaf,i)=>{const z=clock*.54+i*23;leaf.position.set(3.12*sin(i*2.56)+.9*cos(z),5-((clock*.54+i*1.61)%5),-1.14+cos(i*18)*2.12);leaf.rotation.set(z,z*1.3,i+2.1*z)});
 dust.rotation.y=clock*.046;
 gl.render(scene,cam)
}
const svg=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
const controls=[
 ['Idle','待机','M4 17h16M7 15l1-7h8l1 7M8 10l4 2 4-2M12 8V4q1-2 4 0M3 20h18'],
 ['Walk','移动','M7 3h4v7l8 4q2 1 2 4H5v-5l2-3zM4 21h17M8 6h3M2 10h2'],
 ['Slash','普攻','M8 13L18 3l3-.5-.5 4-10 10M5 11l8 8M9 15l-6 6M3 19l2 2'],
 ['Block','格挡','M12 2l8 4v6q-1 6-8 10-7-4-8-10V6zM8 11l3 3 5-6'],
 ['Aegis','壁垒','M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5zM4 4l2 2M18 18l2 2'],
 ['Hit','受击','M12 2l2 7 7-3-4 7 5 5-8-1-2 5-3-6-7 2 5-6-4-6 7 3z'],
 ['Fall','战败','M5 4l14 16M19 4L5 20M3 15l6 6M15 21l6-6M3 3l4 1M21 3l-4 1'],
 ['Victory','胜利','M6 17L3 6l5 4 4-7 4 7 5-4-3 11zM6 20h12']
];
for(const [k,n,d] of controls){
 const b=document.createElement('button');b.dataset.name=k;b.innerHTML=svg(d)+n;b.onclick=()=>{setPause(false);play(k)};$('.tray').append(b)
}
function setPause(paused){auto=!paused;$('#pause').innerHTML=svg(auto?'M8 5v14M16 5v14':'M7 4l12 8-12 8z');$('#pause').title=auto?'暂停':'播放'}
function toggleSound(){sound=!sound;$('#sound').innerHTML=svg('M4 9h3l5-5v16l-5-5H4z '+(sound?'M16 9q3 3 0 6M19 6q6 6 0 12':'M16 10l5 5M16 15l5-5'));$('#sound').title=sound?'关闭音效':'开启音效'}
sound=true;toggleSound();setPause(false);$('#sound').onclick=toggleSound;$('#pause').onclick=()=>setPause(auto);$('#reset').onclick=()=>{setView('front');yaw=wantYaw;pitch=wantPitch};
$$('[data-v]').forEach(b=>b.onclick=()=>{setView(b.dataset.v);if(!auto){yaw=wantYaw;pitch=wantPitch}});
$$('[data-tier]').forEach(b=>b.onclick=()=>selectTier(+b.dataset.tier));
$('.skill').onclick=()=>{setPause(false);play('Aegis')};
const art={card:$('.splash img').src,avatar:$('.avatar').src,aegis:$('.skill img').src,turnaround:kit.turnaround};
$$('[data-art]').forEach(b=>b.onclick=()=>{
 $('dialog img').src=art[b.dataset.art];$('dialog b').textContent='圣骑士   /   '+({card:'卡面原画',avatar:'头像',aegis:'圣光壁垒',turnaround:'三视图'})[b.dataset.art];$('dialog').showModal()
});
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);let x=e.clientX,y=e.clientY;angle='manual';mark('.angle button','v',angle);
 canvas.onpointermove=m=>{wantYaw=yaw-=(m.clientX-x)*.009;wantPitch=pitch=T.MathUtils.clamp(pitch+(m.clientY-y)*.007,.045,1.41);x=m.clientX;y=m.clientY}
};
canvas.onlostpointercapture=()=>canvas.onpointermove=null;
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom-e.deltaY*.001,.78,1.85)};
const models=await Promise.all(kit.glb.map(async b=>{
 const g=await new GLTFLoader().parseAsync(Uint8Array.from(atob(b),v=>v.charCodeAt(0)).buffer,'');
 g.scene.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;n.frustumCulled=false}});
 const glow=document.createElement('canvas');glow.width=glow.height=64;
 const ctx=glow.getContext('2d'),flare=ctx.createRadialGradient(32,32,0,32,32,32);
 flare.addColorStop(0,'#ffab23');flare.addColorStop(.23,'#ff920b99');flare.addColorStop(1,'#ff720000');
 ctx.fillStyle=flare;ctx.fillRect(0,0,64,64);
 for(const s of [-1,1]){
   const light=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(glow),transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
   light.scale.set(.32,.255,1);light.position.set(.212*s,.469,.56);g.scene.getObjectByName('Head').add(light);
 }
 g.scene.visible=false;scene.add(g.scene);g.fx=effects(T,g.scene);g.mixer=new T.AnimationMixer(g.scene);return g;
}));
selectTier(1);tick(0);
let last=performance.now(),film=false;
function step(now){
 if(film)return;
 const dt=min(.064,(now-last)*.001);last=now;tick(auto?dt:0);requestAnimationFrame(step);
}
requestAnimationFrame(step);
// Frame-accurate offline capture and review.
window.frame=({pose='Idle',at=0,spin=.325,tilt=.177,tier=1,grid=false,stamp=at,size=1,clean=false,isolated=false})=>{
 film=true;document.body.classList.toggle('film',clean);
 if(tier!==star)selectTier(tier);if(clip!==pose)play(pose);time=at;clock=stamp;pitch=tilt;yaw=spin;zoom=size;board.visible=grid;dais.visible=!grid;
 if(isolated){
   for(const child of scene.children)if(!child.isLight&&child!==current.scene)child.visible=false;
   current.scene.visible=true;
 }
 current.action.paused=false;current.action.enabled=true;tick(0);return gl.info.render.triangles;
};
window.ready=true;
