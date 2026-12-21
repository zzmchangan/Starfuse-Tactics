// Inject a THREE namespace and a loaded model. All local space, no game-state edits.
export function effects(T,model){
 const {PI,sin,cos}=Math, base=new T.Group(); model.add(base);
 const blend={transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false};
 const lit=(geo,color,group=base)=>{
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({...blend,color}));group.add(mesh);return mesh
 };
 const orb=new T.Mesh(new T.SphereGeometry(1,48,27),new T.ShaderMaterial({...blend,side:T.FrontSide,
   uniforms:{fade:{value:0},pulse:{value:0}},
   vertexShader:'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal);v=-p.xyz;gl_Position=projectionMatrix*p;}',
   fragmentShader:'varying vec3 n,v;uniform float fade,pulse; void main(){float f=1.-abs(dot(normalize(v),normalize(n)));float a=.035+pow(f,3.)*.92+.28*pow(max(0.,cos(f*25.-pulse)),16.)*f;gl_FragColor=vec4(1.,.62,.14,fade*a);}'
 })); base.add(orb);
 const rings=[0,1,2].map(j=>lit(new T.TorusGeometry(1,j===1?.013:.007,6,96),j===0?0xffcd38:0xffdf81));
 const ground=lit(new T.RingGeometry(.91,1,64),0xffbe1d);ground.rotation.x=-PI/2;ground.position.y=.027;
 const trail=lit(new T.RingGeometry(1.18,1.38,64,1,.1,1.76),0xffc96a);trail.position.set(-.18,1.3,.66);
 const sparks=Array.from({length:32},(_,i)=>lit(new T.OctahedronGeometry(1),i%3?0xffcb43:0xfff7c4));
 const anchor=model.getObjectByName('ShieldFX');
 const flare=lit(new T.SphereGeometry(.104,10,8),0xffec93,anchor);
 const star=[0,1,2,3].map((j)=>{let d=lit(new T.OctahedronGeometry(1),0xffcf55,anchor);d.rotation.z=PI/4*j;return d});
 const lamp=new T.PointLight(0xffa529,0,4.7);lamp.position.z=.45;anchor.add(lamp);
 return (clip,t,clock)=>{
   const aegis=clip==='Aegis', hit=['Slash','Hit','Block'].includes(clip),u=clip==='Victory',isSlash=clip==='Slash';
   let d=t-({Aegis:.54,Block:.29,Slash:.435,Hit:.105,Victory:.66}[clip]??100);
   let a=d>0&&d<1.27&&aegis?Math.min(d*6,1,(1.27-d)*2.4):0;
   let k=d>0&&d<.53&&(aegis||hit||u)?(1-d/.53)**2:0;
   const flash=aegis||clip==='Block'?k:0;
   lamp.intensity=flash*7+a*.7;flare.visible=flash>0;flare.scale.setScalar(.3+flash*2);
   star.forEach((p,i)=>{p.visible=flash>0;p.scale.set(.034,(i%2?.54:1)*flash,.024);p.position.z=.035});
   orb.visible=!!a;orb.position.y=1.48;orb.scale.setScalar(1.42+.49*Math.min(1,Math.max(0,d)*4.5));
   orb.material.uniforms.fade.value=a;orb.material.uniforms.pulse.value=clock*4;
   ground.visible=!!a;ground.scale.setScalar(.8+.91*(1-(1-a)**3));ground.material.opacity=a*.84;
   rings.forEach((r,j)=>{r.visible=!!a;r.scale.setScalar(orb.scale.x*.988);r.position.y=1.46;r.rotation.set(PI/2+.43*sin(2.2*clock+j*1.7),.55*cos(2.1*clock+j*1.7),0);r.material.opacity=a*(j===0?.79:.64)});
   trail.visible=isSlash&&d>-.14&&d<.2;trail.material.opacity=Math.max(0,1-Math.abs(d)/.19)*.7;
   trail.rotation.set(1.61,.26,.02-d*4,'YXZ');
   sparks.forEach((m,i)=>{
     m.visible=!!(k||a);if(!m.visible)return;
     let b=i*2.4,h=((i*13%32)/32+d*.78)%1;
     if(aegis||u){let r=1.83-.55*(2*h-1)**2; m.position.set(sin(b+d)*r,.12+h*3.5,cos(b+d)*r)}
     else{let j=(1-k)*(.32+(i%9)*.079);m.position.set((isSlash?-.21:.56)+sin(b)*j,1.38+cos(b)*j-d*d,isSlash?1.92:1.04);m.rotation.z=-b}
     let amount=(i%3+1)*.011*(k+a*.7);
     m.scale.set(amount,amount*3.5,amount);m.material.opacity=.93* Math.max(a,Math.sqrt(k));
   });
 };
}
