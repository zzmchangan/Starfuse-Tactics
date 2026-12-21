// Deterministic PCM synthesis. No sampled audio or external sound libraries.
import fs from 'node:fs';import path from 'node:path';
const out=process.argv[2]||'../audio';fs.mkdirSync(out,{recursive:true});
let seed=33071;
const wave=(freq,t)=>Math.sin(6.283185*freq*t);
const sig=(t,a)=>Math.exp(-Math.max(0,t)*a);
function sound(name,len,fn){
 const rate=32000,n=Math.round(len*rate),wav=Buffer.alloc(44+n*2);
 wav.write('RIFF');wav.writeUInt32LE(n*2+36,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
 for(let [p,v] of [[20,1],[22,1],[32,2],[34,16]])wav.writeUInt16LE(v,p);
 wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.write('data',36);wav.writeUInt32LE(n*2,40);
 let lp=0;
 for(let i=0;i<n;i++){
  const t=i/rate,noise=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1;
  lp+=.21*(noise-lp);
  const y=fn(t,noise,lp)*Math.min(1,t*380,(len-t)*30);
  wav.writeInt16LE(Math.round(Math.tanh(y)*25300),44+i*2);
 }
 fs.writeFileSync(path.join(out,name+'.wav'),wav);
}
const bell=(t,f)=>t<0?0:(wave(f,t)+.38*wave(f*2.004,t)+.13*wave(f*4.13,t))*sig(t,3)*Math.min(1,t*70);
sound('aegis',2.0,(t,n,l)=>.44*bell(t,523.25)+.39*bell(t-.05,784)+.35*bell(t-.122,1046.5)+.3*bell(t-.218,1318.5)+.69*l*sig(t,7)+.4*wave(130.8,t)*sig(t,4));
sound('slash',.43,(t,n,l)=>l*2.4*Math.exp(-145*(t-.13)**2)+sig(t,10)*.27*wave(755-1270*t,t));
sound('block',.74,(t,n,l)=>l*1.8*sig(t,33)+wave(194,t)*sig(t,16)+.44*bell(t,1442)+.21*bell(t,2125));
sound('hit',.37,(t,n,l)=>(2*l+.45*n)*sig(t,22)+.71*wave(146-202*t,t)*sig(t,16));
sound('step',.22,(t,n,l)=>1.08*l*sig(t,23)+.6*wave(87,t)*sig(t,25)+.13*bell(t,1885)*sig(t,20));
sound('victory',1.72,(t,n,l)=>[392,523.25,659,784,1046.5].reduce((y,f,i)=>y+.31*bell(t-i*.101,f),0));
