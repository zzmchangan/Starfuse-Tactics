// Starfuse Tactics • PAL-01. World Y up, +Z forward, anatomical right on -X.
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import fs from 'node:fs';
import path from 'node:path';
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.()}
};
const dir=path.resolve(process.argv[2] || '../model');fs.mkdirSync(dir,{recursive:true});
const {sin,cos,abs,PI,pow,sqrt}=Math, D=PI/180, tau=2*PI;
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const orient=(a,b,c)=>new T.Quaternion().setFromEuler(new T.Euler(a*D,b*D,c*D,'YXZ'));
const mat=(n,m,r,e=0)=>Object.assign(new T.MeshStandardMaterial({metalness:m,roughness:r,emissive:e,vertexColors:true}),{name:n});
const mats=[mat('Silver',.74,.27),mat('Sun_Gold',.68,.255),mat('Woven_and_Leather',.035,.76),mat('Amber_light',.09,.3,0xff7a00),mat('Sapphire',.32,.19)];
const S=[0,0xb3b5c3],H=[0,0xece5df],K=[0,0x55536a],B=[0,0x323042],G=[1,0xffb235],Y=[1,0xffd16a],O=[1,0xb86019],N=[2,0x15101b],L=[2,0x44292a],F=[2,0x253daa],P=[2,0x364ede],A=[2,0x131c65],X=[3,0xffea7f],J=[4,0x3359f5];
let roots, bones, points, child,batch,group,local,star;
const transform=(p=[0,0,0],r=[0,0,0])=>new T.Matrix4().compose(vec(...p),orient(...r),vec(1,1,1));
function rig(){
  roots=new T.Group();roots.name='Paladin';bones=[];points={};child={};batch=[];local=transform();
  function joint(n,parent,p){
    const b=new T.Bone();b.name=n;bones.push(b);points[n]=vec(...p);b.position.copy(points[n]);
    if(parent)b.position.sub(points[parent]);
    (child[parent]||roots).add(b);child[n]=b;
  }
  joint('Root',null,[0,0,0]);joint('Hips','Root',[0,1.16,0]);joint('Chest','Hips',[0,1.35,0]);
  joint('Head','Chest',[0,1.99,0]);joint('Plume','Head',[0,2.96,0]);
  joint('Cape','Chest',[0,1.89,-.235]);joint('Hem','Cape',[0,1.06,-.535]);
  for(const s of [-1,1]){
    const q=s<0?'R':'L';joint('Thigh_'+q,'Hips',[s*.295,1.07,0]);
    joint('Shin_'+q,'Thigh_'+q,[s*.375,.638,.065]);joint('Boot_'+q,'Shin_'+q,[s*.435,.225,-.018]);
    joint('Shoulder_'+q,'Chest',[s*.595,1.795,0]);
    joint('Arm_'+q,'Chest',[s*.595,1.795,0]);joint('Elbow_'+q,'Arm_'+q,[s*.779,1.423,.035]);
    joint('Hand_'+q,'Elbow_'+q,[s*.842,1.187,.307]);
  }
  joint('Sword','Hand_R',[-.842,1.187,.307]);joint('SwordTip','Sword',[0,-1.265,0].map((a,i)=>a+points.Sword.toArray()[i]));
  joint('Shield','Hand_L',[.842,1.187,.307]);joint('ShieldFX','Shield',[.842,1.307,.83]);
  joint('WardFX','Chest',[0,1.38,0]);
}
function on(n,fn,r=[0,0,0]){
  const [g,m]=[group,local];group=n;local=transform(points[n].toArray(),r);fn();group=g;local=m;
}
function offset(p,r,fn){const old=local;local=old.clone().multiply(transform(p,r));fn();local=old}
function mesh(geo,ink,shade=null){
  let g=geo.index?geo.toNonIndexed():geo;g.deleteAttribute('uv');g.clearGroups();
  if(!g.getAttribute('normal'))g.computeVertexNormals();
  const pos=g.getAttribute('position'),count=pos.count, c=new T.Color(ink[1]),rgb=[],j=[],w=[];
  for(let i=0;i<count;i++){
    const v=vec().fromBufferAttribute(pos,i);
    const f=shade?shade(v):1;const tint=c.clone().multiplyScalar(f);
    rgb.push(...tint.toArray());let k=0;
    if(group==='Cape')k=T.MathUtils.smoothstep(-v.y,.49,1.18);
    j.push(k===1?0:bones.indexOf(child[group]),k?bones.indexOf(child.Hem):0,0,0);w.push(1-k,k,0,0);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(j,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));g.applyMatrix4(local);
  batch.push({g,material:ink[0],part:group});
}
function ell(i,p,rad,rot=[0,0,0],nx=14,ny=9){
  offset(p,rot,()=>mesh(new T.SphereGeometry(1,nx,ny).scale(...rad),i,v=>.82+.18*v.y/rad[1]));
}
function box(i,p,size,r=.016,rot=[0,0,0]){
  offset(p,rot,()=>mesh(new RoundedBoxGeometry(...size,1,r),i));
}
function cylinder(i,x,y,z,rTop,rBase,h,rot=[0,0,0],div=14){
  offset([x,y,z],rot,()=>mesh(new T.CylinderGeometry(rTop,rBase,h,div),i,v=>.91+.17*v.y/h));
}
function face(i,verts,indices){
  let a=[];for(let k of indices)a.push(...verts[k]);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));mesh(g,i);
}
// Parametric quads. u runs from left to right, v from base to crown.
function sheet(i,uCount,vCount,fn,flip=false,shade=null,flat=false){
  const a=[],idx=[];
  for(let j=0;j<=vCount;j++)for(let k=0;k<=uCount;k++){
    a.push(...fn(k/uCount,j/vCount,k,j));if(!k||!j)continue;
    const r=j*(uCount+1)+k,b=r-uCount-1;idx.push(...(flip?[b-1,r,b,b-1,r-1,r]:[b-1,b,r,b-1,r,r-1]));
  }
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(idx);
  if(flat)g=g.toNonIndexed();
  else g=mergeVertices(g,.00001);
  g.computeVertexNormals();mesh(g,i,shade);
}
function lathe(i,levels,n=20){
  sheet(i,n,levels.length-1,(u,v,k,j)=>{
    const [y,x,z=x,d=0]=levels[j];return [x*sin(u*tau),y,z*cos(u*tau)+d]
  },false,v=>.68+.32*T.MathUtils.smoothstep(v.y,levels[0][0],levels.at(-1)[0]));
}
function line(i,coords,r=.018,div=6){
 const c=new T.CatmullRomCurve3(coords.map(p=>vec(...p)));
 mesh(new T.TubeGeometry(c,Math.max(4,(coords.length-1)*2),r,div,false),i);
}
function diamond(x,y,z,rx,ry,depth=0.05,m=J){
 const pts=[[x,y+ry,z],[x-rx,y,z],[x,y-ry,z],[x+rx,y,z],[x,y,z+depth]];
 for(let k=0;k<4;k++) face(m,pts,[k,(k+1)%4,4]);
}
function gem(x,y,z,w,h,amount=.04){
 diamond(x,y,z,w,h,amount,G);diamond(x,y,z+amount*.5,w*.74,h*.74,amount,star===3?[4,0x42ddff]:J);
}
function emblem(x,y,z,w,h,depth=.08){
 let p=[[0,h],[-w*.23,h*.19],[-w,0],[-w*.23,-h*.19],[0,-h],[w*.23,-h*.19],[w,0],[w*.23,h*.19]].map(([a,b])=>[x+a,y+b,z-depth*.42*abs(a)/w]);
 for(let k=0;k<8;k++)face(k%2?G:Y,[p[k],p[(k+1)%8],[x,y,z+depth]],[0,1,2]);
 gem(x,y,z+depth*.73,w*.247,h*.199,depth*.58);
}
function head(){
 on('Head',()=>{
  ell(B,[0,.411,0],[.483,.474,.467],[0,0,0],24,16);
  lathe(S,[[.037,.362,.33],[.108,.45,.435],[.408,.517,.501],[.54,.514,.51],[.639,.493,.495],[.754,.44,.453],[.851,.344,.353],[.92,.217,.232],[.951,.073,.08],[.953,.001]],32);
  // arched visor. Longitudinal planes meet along the ridge above the nose.
  function visor(t,y,d=0){return [t*(.447+.078*y),y,.608-abs(t)*.258+d]}
  const part=(i,rows,profile=0)=>{
    for(let s of [-1,1])sheet(i,6,rows.length-1,(u,v,k,j)=>{
      const [yy,delta,dd=0]=rows[j],t=u*s;
      let p=visor(t,yy+delta*u,dd);p[2]+=profile*(1-u*u);return p
    },s<0)
  };
  part(N,[[.319,.125,0],[.543,.12,0]],.005);
  // Brow flows into the rounded skull. Taper all three axes at the crown.
  for(const s of [-1,1]){
    const brow=(u,v,j)=>{
      const fall=[0,.02,.11,.32,.56,.81][j], y=[.511,.558,.668,.783,.879,.923][j];
      const side=u*(1-fall),f=[.626,.632,.581,.481,.336,.18][j];
      return [s*side*(.447+.078*y),y+.127*side*(1-v),f-(.256-.13*v)*side];
    };
    sheet(S,12,5,(u,v,k,j)=>brow(u,v,j),s<0);
    sheet(S,3,5,(u,v,k,j)=>{
      let [x,y,z]=brow(1,v,j);
      return [x*(1-.08*u),y-.047*u,z-.29*u]
    },s<0);
    line(Y,[[s*.468,.449,.405],[s*.465,.283,.382],[s*.447,.161,.317],[s*.41,.102,.18]],.012);
  }
  part(G,[[.461,.148,.018],[.478,.147,.052],[.53,.134,.046],[.538,.134,.02]]);
  part(S,[[.001,.158,-.035],[.056,.139,.001],[.337,.111,.043],[.36,.111,.038]]);
  part(H,[[.001,.158,-.033],[.016,.152,-.006],[.049,.14,.007]]);
  for(let s of [-1,1]){
    // Bridge the mask across the temples and tuck the chin return into the neck.
    for(const [paint,rows] of [[S,[[.159,.315],[.195,.35],[.447,.393],[.47,.386]]],
      [K,[[.465,.385],[.623,.371]]]]){
      sheet(paint,3,rows.length-1,(u,v,k,j)=>{
        const [y,z]=rows[j];return [s*((.447+.078*y)*(1-u)+.46*u+.018*sin(PI*u)),y-(.047*u),z*(1-u)-.032*u];
      },s<0);
    }
    sheet(K,4,1,(u,v)=>[s*.451*u,.001+.159*u+.053*v,(.573-.258*u)*(1-v)],s<0);
    for(let u of [.285,.595]){
      const slit=(i,x1,x2,y1,y2,d)=>sheet(i,1,1,(x,y)=>visor(s*(x1+x*(x2-x1)),.125+u*.131+y1+y*(y2-y1),d+.030*y),s<0);
      slit(H,u-.077,u+.077,-.008,.178,.019);slit(N,u-.060,u+.060,.003,.175,.023);
    }
    ell(X,[s*.205,.465,.514],[.093,.042,.036],[0,s*28,s*22],12,7);
    ell([3,0xfff7cd],[s*.201,.468,.53],[.056,.031,.027],[0,s*28,s*22],10,6);
    line(G,[[s*.445,.166,.325],[s*.443,.298,.366],[s*.475,.43,.385],[s*.493,.625,.377]],.025);
    line(G,[[s*.485,.62,.376],[s*.52,.561,.075],[s*.453,.51,-.26],[s*.293,.48,-.425],[0,.467,-.5]],.032);
    line(G,[[s*.44,.473,.349],[s*.511,.459,.228],[s*.522,.503,.093]],.029);
    cylinder(G,s*.51,.482,.078,.126,.124,.058,[0,0,90]);
    cylinder(S,s*.555,.482,.078,.092,.113,.046,[0,0,-90*s]);
    cylinder(Y,s*.48,.615,.403,.03,.04,.02,[90,0,0],8);
  }
  line(G,[[0,.519,.649],[0,.642,.614],[0,.777,.474],[0,.894,.288],[0,.933,.06],[0,.852,-.293],[0,.68,-.454],[0,.472,-.498]],.035,8);
  offset([0,.731,.535],[-39,0,0],()=>gem(0,0,0,.117,.143,.056));
  cylinder(O,0,.945,0,.122,.147,.092);cylinder(G,0,.99,0,.124,.139,.077);
  cylinder(Y,0,1.026,0,.157,.146,.041);
 });
 on('Plume',()=>{
   const c=new T.CatmullRomCurve3([[0,.02,0],[-.018,.267,-.156],[.025,.377,-.47],[.115,.31,-.732],[.163,.049,-.927],[.19,-.239,-.981],[.27,-.384,-1.068],[.348,-.344,-1.227]].map(a=>vec(...a)));
   const r=[.101,.219,.29,.271,.225,.16,.092,.006];
   sheet(P,40,28,(u,v)=>{
      const t=v*7,j=Math.min(6,Math.floor(t)),rad=(r[j]+(r[j+1]-r[j])*(t-j));
      const a=tau*u+v*1.04,pt=c.getPoint(v),tan=c.getTangent(v),up=vec(1,0,0).cross(tan).normalize(),side=tan.clone().cross(up).normalize(),b=rad*(1+.067*cos(9*tau*u)+.026*cos(5*tau*u));
      return pt.addScaledVector(up,b*cos(a)).addScaledVector(side,b*1.05*sin(a)).toArray();
   },false,v=>.55+.52*T.MathUtils.smoothstep(v.y,-.4,.52));
   for(let s of [-1,1]){
     const cr=new T.CatmullRomCurve3([[s*.04,.04,-.02],[s*.17,.287,-.29],[s*.252+.085,.25,-.675],[s*.216+.144,.046,-.894],[s*.18+.19,-.127,-1.017],[s*.146+.23,-.12,-1.14]].map(a=>vec(...a)));
     sheet(s<0?F:P,8,14,(u,v)=>{
       const t=cr.getTangent(v),a=vec(1,0,0).cross(t).normalize(),b=t.clone().cross(a),r=.004+sin(v*PI)*.114;
       return cr.getPoint(v).addScaledVector(a,cos(u*tau)*r).addScaledVector(b,sin(u*tau)*r).toArray()
     })
   }
 });
}
function body(){
 on('Chest',()=>{
   lathe(S,[[-.116,.365,.262],[.015,.407,.31],[.237,.549,.371],[.384,.636,.407],[.515,.56,.336],[.645,.361,.3]]);
   lathe(K,[[.46,.513,.36],[.487,.58,.394],[.61,.409,.354],[.72,.339,.293]]);
   line(K,[[-.424,.555,-.223],[-.276,.52,-.426],[0,.507,-.459],[.276,.52,-.426],[.424,.555,-.223]],.058);
   line(G,[[-.424,.53,-.247],[-.276,.49,-.469],[0,.471,-.492],[.276,.49,-.469],[.424,.53,-.247]],.018);
   for(let s of [-1,1]){
     line(H,[[0,.431,.416],[s*.237,.512,.373],[s*.509,.615,.173]],.031);
     line(G,[[0,.059,.34],[s*.179,.114,.33],[s*.407,.14,.179]],.012);
     ell(F,[s*.39,.322,.32],[.074,.153,.04],[0,0,10*s],9,7);
     cylinder(O,s*.38,.445,.337,.117,.125,.053,[90,0,0]);
     ell(Y,[s*.38,.445,.366],[.101,.098,.048]);
   }
   if(star>=2)emblem(0,.28,.406,.117,.117,.024);
 });
 on('Hips',()=>{
   ell(N,[0,-.121,0],[.44,.249,.299]);
   lathe(L,[[-.065,.442,.322],[-.024,.468,.34],[.105,.462,.332],[.132,.427,.308]]);
   for(let y of [-.038,.1])lathe(O,[[y,.469,.344],[y+.021,.469,.34]]);
   box(G,[0,.019,.356],[.288,.211,.071],.022);
   box(L,[0,.019,.394],[.189,.127,.021]);box(Y,[.077,.022,.412],[.112,.027,.031]);
   for(let s of [-1,1]){
     offset([s*.365,-.205,0],[0,0,s*15],()=>{
       lathe(S,[[-.186,.245,.31],[-.023,.207,.301],[.126,.17,.262],[.184,.12,.228]],14);
       lathe(G,[[-.193,.24,.319],[-.158,.251,.32]],14);
       lathe(H,[[-.018,.223,.309],[.003,.214,.301]],14)
     });
   }
   const flap=(i,scale,d)=>sheet(i,6,4,(u,v)=>{
     let a=2*u-1;return [a*.227*scale,-.719*scale+abs(a)*.17+v*(.65*scale-.165*abs(a)),.428-v*.105+.021*cos(6*a)+d];
   });flap(G,1,0);flap(F,.867,.016);
 });
 for(const s of [-1,1]){
   const q=s<0?'R':'L';
   on('Thigh_'+q,()=>{
     ell(L,[s*.04,-.187,.03],[.194,.33,.201],[0,0,12*s]);
     cylinder(K,s*.075,-.3,.04,.201,.198,.087,[0,0,11*s]);
   });
   on('Shin_'+q,()=>{
     cylinder(S,s*.034,-.222,-.05,.175,.16,.435,[11,0,8*s]);
     cylinder(G,s*.055,-.339,-.055,.183,.178,.048,[10,0,6*s]);
     ell(G,[0,-.022,.093],[.219,.194,.15],[0,0,0],10,6);
     offset([0,.005,.116],[0,0,0],()=>mesh(new T.IcosahedronGeometry(1,0).scale(.235,.225,.183),S));
   });
   on('Boot_'+q,()=>offset([0,0,0],[0,s*12,0],()=>{
      box(L,[0,-.174,.08],[.30,.094,.458],.042);
      ell(S,[0,-.091,.114],[.197,.175,.305]);
      lathe(G,[[-.215,.183,.262,.1],[-.194,.199,.297,.117],[-.146,.201,.299,.116]],16);
      line(G,[[-.158,-.069,.274],[-.116,.014,.251],[0,.052,.227],[.116,.014,.251],[.158,-.069,.274]],.02);
   }));
   on('Arm_'+q,()=>{
     ell(L,[s*.123,-.255,0],[.171,.272,.191],[0,0,22*s]);
     for(let h of [-.288,-.207])cylinder(B,s*.117,h,0,.198,.185,.065,[0,0,20*s]);
   });
   on('Shoulder_'+q,()=>{
     offset([s*.025,.008,0],[0,0,-24*s],()=>{
       ell(K,[0,-.076,0],[.326,.24,.34]);
       lathe(S,[[-.213,.324,.32],[-.069,.282,.278],[.053,.226,.253]]);
       lathe(H,[[-.21,.335,.33],[-.175,.324,.319]]);
       lathe(S,[[-.087,.362,.395],[.015,.338,.361],[.139,.287,.292],[.222,.192,.222],[.252,.094,.139],[.265,.021,.017],[.266,.0001,.0001]]);
       lathe(G,[[-.111,.355,.385],[-.09,.381,.402],[-.048,.371,.399],[-.032,.342,.376]]);
       lathe(H,[[.115,.307,.323],[.135,.303,.314]]);
       if(star>=2)lathe(G,[[.165,.277,.281],[.2,.241,.256],[.214,.229,.245]]);
       if(star===3){
         for(let a=0;a<3;a++)offset([s*(.176+.076*a),.151-.05*a,-.055],[0,0,-s*(35+12*a)],()=>{
          cylinder(a===0?Y:G,0,.113,0,.006,.078,.246-.039*a,[0,0,0],5);
         });
       }
     });
   });
   on('Elbow_'+q,()=>offset([s*.031,-.119,.124],[-47,0,11*s],()=>{
      cylinder(S,0,0,0,.204,.156,.279);cylinder(G,0,.102,0,.213,.205,.044);
      cylinder(H,0,-.133,0,.153,.172,.048);
   }));
   on('Hand_'+q,()=>{
     ell(K,[0,0,0],[.158,.142,.151]);for(let j=-1;j<=1;j++)ell(S,[s*.018,j*.063,.098],[.126,.044,.068],[0,0,0],8,5);
     ell(K,[-s*.084,.082,.097],[.076,.073,.087],[0,0,0],9,6);
   });
 }
}
function cape(){
  on('Cape',()=>{
   function cloth(u,v){
     return [u*(.48+.433*v)+.091*v*v,-v*(1.572-.076*abs(u)+.035*cos(7*u)),-.139-.60*v+.105*u*u+(.015+.052*v)*sin(11*u+.37*v)];
   }
   // Back faces outward. The regular grid and blended hem joint keep trim aligned.
   for(let inv of [false,true])sheet(inv?A:F,28,10,(u,v)=>{
      let p=cloth(2*u-1,v);p[2]+=inv?.012:0;return p
   },inv,v=>.87+.13*cos(16*v.x));
   sheet(G,28,1,(u,v)=>{const p=cloth(u*2-1,.938+.042*v);p[2]-=.008;return p});
   for(let s of [-1,1])sheet(Y,1,12,(u,v)=>{const p=cloth((s>0?.958:-1)+.042*u,v*.98);p[2]-=.012;return p});
   // Project the same four-point badge onto the folded cloth.
   function badge(cx,cy,w,h){
     const corners=[[0,-h],[w*.19,-h*.17],[w,0],[w*.19,h*.17],[0,h],[-w*.19,h*.17],[-w,0],[-w*.19,-h*.17]];
     for(let k=0;k<8;k++){
        const a=corners[k],b=corners[(k+1)%8];
        sheet(k%2?Y:G,4,7,(u,v)=>{
          const p=cloth(cx+(a[0]*(1-u)+b[0]*u)*(.001+.999*v),cy+(a[1]*(1-u)+b[1]*u)*(.001+.999*v));
          p[2]-=.033+.024*(1-v);return p
        },true);
     }
   }
   badge(0,.46,.495,.311);
   for(let s of [-1,1])badge(.76*s,.923,.115,.097);
  });
}
function weapon(){
  on('Sword',()=>{
    cylinder(L,0,.009,0,.05,.052,.459);
    cylinder(G,0,.236,0,.063,.048,.078);
    ell(Y,[0,.294,0],[.076,.068,.076],[0,0,0],8,6);
    box(G,[0,-.213,0],[.491,.089,.121],.02);
    for(let s of [-1,1])cylinder(G,s*.223,-.204,0,.077,.052,.116,[0,0,-s*15],5);
    gem(0,-.237,.075,.109,.133,.049);
    gem(0,-.237,-.082,.095,.093,.014);
    for(let t of [1,-1]){
      const v=[[-.146,-.243,0],[0,-.243,.074*t],[.146,-.243,0],[-.113,-.998,0],[0,-1.044,.059*t],[.113,-.998,0],[0,-1.265,0]];
      const panel=(i,ids)=>face(i,v,t===1?ids:ids.reverse());
      panel(t===1?H:S,[0,3,4,0,4,1,3,6,4]);panel(star===3?[0,0x9bdfff]:S,[1,4,5,1,5,2,4,6,5]);
    }
    if(star>=2){diamond(0,-.463,.079,.034,.112,.009,star===3?X:G);diamond(0,-.633,.079,.019,.036,.006,G)}
  });
  on('Shield',()=>{
    box(L,[0,0,.116],[.176,.309,.138],.031);
    function curve(u,v,fac,dep){
      const a=2*u-1;
      let w=.002+.558*(sin(v*1.69)**.8);
      return [a*fac*w,.064+fac*(-.891+v*(1.784-.315*abs(a))),.466-.154*abs(a)*w/.56*fac+dep];
    }
    const shell=(i,f,d,inv=false)=>sheet(i,2,14,(u,v)=>curve(u,v,f,d),inv);
    shell(B,1,-.172,true);shell(O,1,-.04);shell(Y,.975,-.011);shell(F,.848,.001);
    for(let u of [0,1]){
     line(Y,Array.from({length:12},(_,j)=>curve(u,j/11,.955,-.004)),.012);
     line(O,Array.from({length:12},(_,j)=>curve(u,j/11,.854,.005)),.014);
     line(G,[curve(u,1,.966,-.005),curve(.5,1,.966,-.005)],.015);
     line(O,[curve(u,1,.853,.004),curve(.5,1,.853,.004)],.014);
    }
    for(let s of [0,1]){
      sheet(O,1,14,(u,v)=>curve(s,v,1,-.172+.133*u),s===1);
      sheet(G,1,14,(u,v)=>curve(s,v,1-.025*u,-.04+.031*u),s===1);
      sheet(G,1,14,(u,v)=>curve(s,v,.977-.129*u,-.011+.012*u),s===1);
    }
    sheet(G,2,2,(u,v)=>curve(u,1,1,-.172+.132*v),true);
    sheet(Y,2,2,(u,v)=>curve(u,1,1-.025*v,-.04+.029*v),true);
    sheet(G,2,2,(u,v)=>curve(u,1,.975-.127*v,-.011+.012*v),true);
    // Raised, hand-cut fold running down the long axis.
    emblem(0,.159,.491,.381,.586,.113);
    if(star>=2)for(let s of [-1,1]){
     ell(Y,[s*.458,.55,.335],[.034,.034,.024],[0,0,0],9,6);
     diamond(s*.295,.379,.404,.045,.074,.027,star===3?X:G)
    }
    if(star===3){diamond(0,-.502,.48,.057,.101,.019,X);diamond(0,.82,.47,.05,.068,.012,X)}
  });
}
// Event times are in seconds. Clips share a neutral combat stance and local axes.
const neutral={Sword:[-37,0,-28],Shield:[0,15,-4]};
const clips={
 Idle:[2.4,[[0,{}],[.5,{Chest:[-2,1,-1],Head:[-1,-5,1],Arm_R:[-3,0,-2],Elbow_L:[-4,0,0],Plume:[-4,4,2],Cape:[3,1,-1],Hem:[4,1,1]}],[1,{}]]],
 Walk:[.8,[[0,{}],[1,{}]]],
 Slash:[1.1,[[0,{}],[.26,{Hips:[5,-24,0],Chest:[-5,-23,-9],Head:[-6,40,4],Arm_R:[-57,0,-39],Elbow_R:[-11,0,0],Sword:[-61,-10,-9],Arm_L:[-15,0,3],Shield:[-4,13,-3],Cape:[8,13,-2],Plume:[-11,17,-13]}],[.44,{Hips:[9,12,-3],Chest:[6,18,7],Head:[-9,-20,0],Arm_R:[-71,4,1],Elbow_R:[2,0,-8],Sword:[-9,0,11],Arm_L:[-4,0,16],Shield:[-7,7,-2],Cape:[16,-23,10],Plume:[8,-25,8]}],[.59,{Hips:[8,20,0],Chest:[9,16,6],Head:[-12,-17,0],Arm_R:[-54,15,22],Elbow_R:[0,0,1],Sword:[11,12,11],Arm_L:[0,0,22],Cape:[21,4,0],Hem:[11,-9,0]}],[.83,{Chest:[5,2,1],Arm_R:[-21,0,7],Sword:[-11,0,-23],Cape:[-1,2,-1],Plume:[-6,8,1]}],[1,{}]]],
 Block:[.94,[[0,{}],[.218,{Chest:[5,-22,-4],Head:[-9,16,0],Arm_L:[-23,4,-22],Elbow_L:[0,-7,-7],Shield:[14,24,24],Sword:[-54,0,-35]}],[.345,{Chest:[-4,-20,-3],Head:[4,22,0],Arm_L:[-19,0,-18],Shield:[17,16,21],Sword:[-43,0,-32],Plume:[-16,11,2]}],[.66,{Chest:[4,-18,-4],Head:[-6,14,0],Arm_L:[-26,0,-18],Shield:[24,14,17],Plume:[4,2,1]}],[1,{}]]],
 Aegis:[1.92,[[0,{}],[.19,{Hips:[8,0,0],Chest:[10,7,2],Head:[6,0,0],Arm_R:[-12,0,-7],Sword:[-34,0,-23],Elbow_L:[11,0,0],Shield:[-23,16,1],Cape:[9,-3,2]}],[.36,{Hips:[-4,0,0],Chest:[-5,-17,-8],Head:[-8,12,3],Arm_L:[-41,3,-6],Elbow_L:[-9,0,2],Shield:[37,14,0],Arm_R:[-23,0,-27],Sword:[-19,0,-42],Plume:[-19,-9,4],Cape:[18,5,4],Hem:[23,5,4]}],[.54,{Chest:[-4,-11,-4],Head:[-3,5,0],Arm_L:[-36,3,-8],Shield:[29,4,8],Arm_R:[-23,0,-23],Sword:[-28,0,-41],Plume:[6,3,0],Cape:[23,4,1],Hem:[13,1,1]}],[.81,{Chest:[2,-5,0],Head:[4,2,1],Arm_L:[-21,0,-2],Shield:[18,15,3],Arm_R:[-8,0,-5],Cape:[5,6,1],Hem:[-4,5,2]}],[1,{}]]],
 Hit:[.48,[[0,{}],[.23,{Chest:[-14,8,11],Head:[-12,7,6],Arm_R:[-13,0,-17],Arm_L:[-15,0,5],Plume:[23,5,9],Cape:[14,-2,2]}],[.62,{Chest:[5,-2,-2],Head:[1,0,-7],Plume:[-16,2,-2]}],[1,{}]]],
 Victory:[2.1,[[0,{}],[.16,{Chest:[6,0,1],Head:[4,0,0],Arm_R:[-13,0,-7]}],[.33,{Chest:[-5,-6,6],Arm_R:[-118,0,-33],Elbow_R:[-4,0,0],Sword:[-45,0,8],Head:[-16,-9,-4],Plume:[-10,7,1],Cape:[17,0,0]}],[.67,{Chest:[-1,3,2],Arm_R:[-112,0,-36],Elbow_R:[-6,0,0],Sword:[-43,0,4],Head:[-8,22,-4],Plume:[5,-8,1],Cape:[5,0,0]}],[.87,{Chest:[0,0,0],Arm_R:[-57,0,-45],Sword:[-32,0,-19]}],[1,{}]]],
 Fall:[1.36,[[0,{}],[.2,{Chest:[-10,5,9],Head:[-8,0,2],Arm_L:[-8,0,14],Arm_R:[-14,0,-10]}],[.54,{Hips:[-8,0,0],Chest:[15,0,4],Head:[6,6,2],Arm_R:[-36,0,-15],Elbow_L:[-29,0,-4],Shield:[28,11,-7],Sword:[-24,0,-42],Cape:[23,0,0]}],[1,{Hips:[-6,0,0],Chest:[27,4,2],Head:[21,2,1],Arm_R:[-44,0,-21],Sword:[-20,0,-45],Arm_L:[-24,0,11],Shield:[22,6,-10],Plume:[17,4,0],Cape:[46,6,0],Hem:[31,-2,1]}]]]
};
function animate(name,[length,keys]){
 const tracks=[],times=[],data={},frames=Math.ceil(length*(name==='Walk'?60:30));
 const add=(key,value)=>{(data[key]??=[]).push(...value.toArray())};
 for(let i=0;i<=frames;i++){
    const f=i/frames;times.push(f*length);
    const n=Math.max(1,keys.findIndex(k=>k[0]>=f)),[a,A]=keys[n-1],[b,B]=keys[n],t=T.MathUtils.smoothstep(f,a,b);
    const pose={};
    for(const k of new Set([...Object.keys(neutral),...Object.keys(A),...Object.keys(B)])){
      const left=A[k]||neutral[k]||[0,0,0],right=B[k]||neutral[k]||[0,0,0];
      pose[k]=left.map((q,index)=>T.MathUtils.lerp(q,right[index],t));
    }
    let y=0,breath=0;
    if(name==='Idle')breath=.023*(1-cos(tau*f))*.5;
    if(name==='Walk'){
       const w=sin(tau*f),k=cos(tau*f);
       // Project the support leg onto Y to keep the sole on the ground.
       y=-.845*(1-cos(28*k*D));
       pose.Chest=[5,9*k,4*w];pose.Head=[-4,-7*k,-2*w];pose.Plume=[5*k,9*w,0];pose.Cape=[12+5*w,6*k,0];pose.Hem=[9*k,0,4*w];
       for(const [q,s] of [['L',1],['R',-1]]){
         const lift=Math.max(0,s*w);pose['Thigh_'+q]=[28*k*s-31*lift,0,0];pose['Shin_'+q]=[51*lift,0,0];pose['Boot_'+q]=[-28*k*s-20*lift,0,0];
         const t1=pose['Thigh_'+q][0]*D,t2=t1+51*lift*D;
         const dy=.845+y-.432*cos(t1)-.065*sin(t1)-.413*cos(t2)+.083*sin(t2);
         const correction=.115*lift*lift-dy;
         add('Boot_'+q+'.position',child['Boot_'+q].position.clone().add(vec(0,correction*cos(t2),-correction*sin(t2))));
         pose['Arm_'+q]=[-14*k*s-5,0,0];
       }
    }
    if(name==='Fall'){
       const k=T.MathUtils.smoothstep(f,.19,.66);y=-.401*k;
       for(const q of ['L','R']){pose['Thigh_'+q]=[-53*k,0,0];pose['Shin_'+q]=[131*k,0,0];pose['Boot_'+q]=[-61*k,0,0]}
    }
    if(name==='Aegis')breath=-.047*Math.max(0,sin(Math.min(1,f/.36)*PI));
    // Root is fixed to the cell. In stationary clips the pelvis may twist
    // independently, while a compensating thigh transform keeps both feet planted.
    if(name==='Aegis'||name==='Slash'){
      const inv=orient(...(pose.Hips||[0,0,0])).invert();
      for(const side of ['L','R']){
        const key='Thigh_'+side;
        add(key+'.position',child[key].position.clone().applyQuaternion(inv));
        const e=new T.Euler().setFromQuaternion(inv,'YXZ');pose[key]=[e.x/D,e.y/D,e.z/D];
      }
    }
    for(const side of ['L','R']){
     const [x,y,z]=pose['Arm_'+side]||[0,0,0];pose['Shoulder_'+side]=[.2*x,.25*y,z*.42];
    }
    add('Hips.position',child.Hips.position.clone().add(vec(0,y,0)));
    if(name==='Idle'||name==='Aegis')add('Chest.position',child.Chest.position.clone().add(vec(0,breath,0)));
    for(const j of bones)if(j.name!=='Root')add(j.name+'.quaternion',orient(...(pose[j.name]||[0,0,0])));
 }
 for(const [key,samples] of Object.entries(data)){
   const rot=key.endsWith('quaternion'),stride=rot?4:3;
   const constant=samples.every((v,j)=>v===samples[j%stride]);
   if(constant&&rot&&samples[3]===1)continue;
   const C=rot?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
   tracks.push(new C(key,constant?[0,length]:times,constant?samples.slice(0,stride*2):samples));
 }
 return new T.AnimationClip(name,length,tracks);
}
// Bake short-range ambient occlusion in bind-pose vertex colours, without textures.
function occlusion(){
 const rays=Array.from({length:48},(_,j)=>{
   const y=(j+.5)/24-1,r=sqrt(1-y*y);return vec(r*cos(j*2.39996),y,r*sin(j*2.39996))
 });
 const geo=batch.map(({g,part})=>{
   const shape=g.clone();
   if(neutral[part]){
     const pivot=points[part].clone();
     shape.translate(-pivot.x,-pivot.y,-pivot.z).applyQuaternion(orient(...neutral[part])).translate(...pivot.toArray())
   }
   return shape;
 });
 const union=mergeGeometries(geo),tree=new MeshBVH(union),cache=new Map(),ray=new T.Ray();
 for(let j=0;j<batch.length;j++){
   const {g,material,part}=batch[j],a=geo[j].attributes;if(material===3)continue;
   const color=g.attributes.color;
   for(let i=0;i<color.count;i++){
    const p=vec().fromBufferAttribute(a.position,i),normal=vec().fromBufferAttribute(a.normal,i).normalize();
    const key=[...p.toArray(),...normal.toArray()].map(v=>Math.round(v*1400)).join(',');
    let intensity=cache.get(key);
    if(intensity===undefined){
      let occ=0,total=0;
      ray.origin.copy(p).addScaledVector(normal,.011);
      for(const d of rays){
        const w=normal.dot(d);if(w<=0)continue;
        total+=w;ray.direction.copy(d);
        const hit=tree.raycastFirst(ray,T.DoubleSide,.002,.46);
        if(hit)occ+=w*pow(1-hit.distance/.46,1.2)
      }
      intensity=Math.max(.158,1-1.1*occ/Math.max(.1,total));
      intensity*=.86+.135*normal.y;
      if(part==='Shield')intensity*=.93+.2*p.y/2;
      cache.set(key,intensity)
    }
    color.setXYZ(i,Math.min(1,color.getX(i)*intensity),Math.min(1,color.getY(i)*intensity),Math.min(1,color.getZ(i)*intensity));
   }
 }
}
function pack(group,skinned,only){
 const pieces=batch.filter(a=>!only||a.part===only);
 const byMat=mats.map((_,j)=>pieces.filter(a=>a.material===j).map(a=>a.g)).filter(m=>m.length);
 let triangles=0;
 for(const groupGeo of byMat){
   const ink=pieces.find(p=>p.g===groupGeo[0]).material;
   let g=mergeVertices(mergeGeometries(groupGeo),.00003);
   const valid=[],indices=g.getIndex().array;
   for(let j=0;j<indices.length;j+=3){
     const a=indices[j],b=indices[j+1],c=indices[j+2];
     if(a!==b&&b!==c&&c!==a)valid.push(a,b,c);
   }
   g.setIndex(valid);
   if(!skinned){g.deleteAttribute('skinIndex');g.deleteAttribute('skinWeight');g.translate(...points[only].clone().negate().toArray())}
   let mesh;
   if(skinned){
     mesh=new T.SkinnedMesh(g,mats[ink]);group.add(mesh);group.updateMatrixWorld(true);mesh.bind(new T.Skeleton(bones));
   }else{mesh=new T.Mesh(g,mats[ink]);group.add(mesh)}
   mesh.name=(only||'Paladin')+'_'+mats[ink].name;triangles+=g.index.count/3;
 }
 return triangles;
}
async function write(model,filename,animations=[]){
 const scene=new T.Scene();
 if(animations.length)scene.add(...model.children.slice());else scene.add(model);
 const glb=await new GLTFExporter().parseAsync(scene,{binary:true,animations,trs:true});
 fs.writeFileSync(path.join(dir,filename+'.glb'),Buffer.from(glb));return glb.byteLength;
}
const summary=[];
for(star=1;star<=3;star++){
 rig();head();body();cape();weapon();occlusion();
 const tris=pack(roots,true);
 if(star===1)for(const part of ['Sword','Shield']){
    const prop=new T.Group();prop.name=part;const triangles=pack(prop,false,part);
    summary.push({model:part,triangles,bytes:await write(prop,part.toLowerCase())})
 }
 const animations=Object.entries(clips).map(([name,c])=>animate(name,c));
 // Pose the hand sockets after binding so the default pose matches frame zero.
 for(const p of Object.keys(neutral))child[p].quaternion.copy(orient(...neutral[p]));
 roots.updateMatrixWorld(true);
 const name='paladin-'+star;
 const bytes=await write(roots,name,animations);
 summary.push({model:name,triangles:tris,bytes,bones:bones.length,clips:animations.map(a=>[a.name,a.duration])});
}
fs.writeFileSync(path.join(dir,'index.json'),JSON.stringify(summary,null,2));
console.table(summary.map(({clips,...a})=>a));
