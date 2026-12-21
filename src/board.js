(function () {
  'use strict';
  const {heroes,canMerge} = Tactics;
  const atlas = new Image();
  atlas.src = 'assets/units.png';
  const sprites = [
    [0,0,412,414],[428,0,378,414],[840,0,414,414],
    [0,418,415,406],[417,418,410,406],[848,466,382,358],
    [0,829,418,425],[418,830,397,424],[815,830,439,424]
  ];
  function path(c,pts) {
    c.beginPath();
    pts.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y));
    c.closePath();
  }
  function poly(c,pts,fill,edge,width=1) {
    path(c,pts);
    if(fill){ c.fillStyle=fill; c.fill(); }
    if(edge){ c.strokeStyle=edge; c.lineWidth=width; c.stroke(); }
  }
  function ellipse(c,x,y,w,h,color,stroke,width=1) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2);
    if(color){ c.fillStyle=color; c.fill(); }
    if(stroke){ c.lineWidth=width; c.strokeStyle=stroke; c.stroke(); }
  }
  function gradient(c,y,h,...stops) {
    const g=c.createLinearGradient(0,y,0,y+h);
    stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));
    return g;
  }
  function star(c,x,y,r) {
    const pts=[];
    for(let i=0;i<10;i++) {
      const a=i*Math.PI/5, l=i%2 ? r*0.56 : r;
      pts.push([x+Math.sin(a)*l,y-Math.cos(a)*l]);
    }
    poly(c,pts,gradient(c,y-r,2*r,'#ffffbe','#ffda27','#ff9100'),'#66360f',r*0.31);
    poly(c,pts,null,'#fff39a',r*0.11);
  }
  function sprite(c,id,x,y,h,mirror) {
    if(!atlas.naturalWidth) return;
    const [sx,sy,sw,sh]=sprites[heroes[id].sprite];
    const w=h*sw/sh;
    c.save(); c.translate(x,y); if(mirror) c.scale(-1,1);
    c.drawImage(atlas,sx,sy,sw,sh,-w/2,-h,w,h);
    c.restore();
  }
  function label(c,str,x,y,size,color='#fff',stroke='#1b2039') {
    c.font='1000 '+size+'px "Microsoft YaHei", sans-serif';
    c.textAlign='center'; c.textBaseline='middle';
    c.lineWidth=size*0.24; c.strokeStyle=stroke; c.strokeText(str,x,y);
    c.fillStyle=color; c.fillText(str,x,y);
  }
  const palette = {
    knight:'#65dfff',archer:'#c9ff74',healer:'#54ffc2',blade:'#8ef4ff',fire:'#ff9c37',
    wild:'#fcd3ff',orc:'#ffa55b',hex:'#e283ff',chief:'#ff6344'
  };
  class Board {
    constructor(canvas) {
      this.canvas=canvas;
      this.c=canvas.getContext('2d');
      this.land=document.createElement('canvas');
      this.effects=[];
      this.time=0;
      this.resize();
    }
    resize() {
      const box=this.canvas.getBoundingClientRect();
      const d=this.dpr=Math.min(2,window.devicePixelRatio || 1);
      this.canvas.width=this.land.width=Math.round(box.width*d);
      this.canvas.height=this.land.height=Math.round(box.height*d);
      this.cx=box.width/2;
      const top=document.querySelector('.banner').getBoundingClientRect().bottom-box.top;
      const bottom=document.querySelector('#above').getBoundingClientRect().top-box.top;
      const span=bottom-top;
      this.a=Math.min(box.width*0.163,span/8.55);
      this.b=Math.min(this.a*1.08,span/10.92);
      this.cy=top+span/2+this.a*0.064;
      this.terrain();
      this.redraw=true;
    }
    // Slight foreshortening: each row projects to a different width. The hit
    // test inverts the exact same projection, including the sloped sidelines.
    scale(row) { return 1+(4.5-row)*0.012; }
    project(row,lane) {
      return [this.cx+(lane-2)*this.a*this.scale(row),this.cy+(4.5-row)*this.b];
    }
    tile(x,y,margin=0) {
      const k=0.5-margin;
      return [this.project(x+k,y-k),this.project(x+k,y+k),this.project(x-k,y+k),this.project(x-k,y-k)];
    }
    pos(u) {
      const [x,y]=this.project(u.x,u.y);
      return {x,y:y+this.b*0.34};
    }
    cell(p) {
      const row=4.5-(p.y-this.cy)/this.b;
      const x=Math.round(row),y=Math.round(2+(p.x-this.cx)/(this.a*this.scale(row)));
      if(x<0||x>=Tactics.limits.rows||y<0||y>=Tactics.limits.lanes) return null;
      return {x,y};
    }
    point(e) {
      const r=this.canvas.getBoundingClientRect();
      return {x:e.clientX-r.left,y:e.clientY-r.top};
    }
    height(u) {
      const h={chief:1.17,wild:0.78,healer:0.96,orc:1.01,knight:1.06}[u.id]||1;
      return Math.min(this.a*0.855,this.b*0.91)*h*(1+(u.star-1)*0.062)*this.scale(u.x??3);
    }
    pick(p,units,except) {
      return units.filter(u=>u.uid!==except && u.hp!==0).map(u=>{
        const loc=this.pos(u),h=this.height(u);
        return {u,d:Math.hypot((p.x-loc.x)/(h*0.54),(p.y-loc.y+h*0.44)/(h*0.56))};
      }).filter(item=>item.d<1).sort((a,b)=>a.d-b.d)[0]?.u;
    }
    terrain() {
      const c=this.land.getContext('2d');
      c.scale(this.dpr,this.dpr);
      c.lineJoin='round';
      const {a,b,cy}=this;
      const base=(m,d=0)=>[this.project(9.5+m,-0.5-m),this.project(9.5+m,4.5+m),
        this.project(-0.5-m,4.5+m),this.project(-0.5-m,-0.5-m)].map(([x,y])=>[x,y+d]);
      c.save();
      c.shadowOffsetY=a*0.075*this.dpr; c.shadowBlur=a*0.21*this.dpr;
      c.shadowColor='#693107a8';
      poly(c,base(0.112,0.088*a),'#92542d','#683615',a*0.042);
      c.restore();
      poly(c,base(0.11,0.038*a),'#c28141','#80421c',a*0.028);
      poly(c,base(0.11),gradient(c,cy-5*b,b*10,'#c3894c','#f0b95e','#ffc566'),'#9e5821',a*0.022);
      poly(c,base(0.075),null,'#ffdf94',a*0.024);
      poly(c,base(0.02),'#a47753','#986742',a*0.035);
      let seed=731;
      const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
      for(let x=9;x>=0;x--) for(let y=0;y<5;y++) {
        const [s,t]=this.project(x,y);
        const light=(x+y)%2;
        const colors=x>=5 ? (light?['#ffdfc7','#fad1ba']:['#f2c1b3','#eeb2a4']) :
          (light?['#fff1d5','#f6ddbd']:['#ffdfb3','#f5c89f']);
        poly(c,this.tile(x,y,0.002),gradient(c,t-b/2,b,...colors),'#c39474',a*0.019);
        poly(c,this.tile(x,y,0.027),null,'#fff7df70',a*0.021);
        for(let k=0;k<12;k++) {
          ellipse(c,s+(rnd()-0.5)*a*0.8,t+(rnd()-0.5)*b*0.78,(0.01+rnd()*0.027)*a,0.016*a,k%2?'#7945190b':'#ffffff24');
        }
        if(rnd()<0.13) {
          poly(c,[[s-a*0.19,t+b*0.48],[s-a*0.12,t+b*0.36],[s-a*0.04,t+b*0.36],
            [s+a*0.04,t+b*0.26],[s-a*0.03,t+b*0.38],[s-a*0.11,t+b*0.39],[s-a*0.16,t+b*0.48]],'#81543928');
        }
      }
      c.save();
      c.setLineDash([a*0.14,a*0.092]);
      c.beginPath();c.moveTo(...this.project(4.5,-0.5));c.lineTo(...this.project(4.5,4.5));
      c.lineWidth=a*0.041;c.strokeStyle='#fff8df';c.stroke();c.restore();
      for (const lane of [-0.56,4.56]) {
        const [s,t]=this.project(4.5,lane);
        const w=a*0.115;
        poly(c,[[s,t-w*1.32],[s+w,t],[s,t+w*1.32],[s-w,t]],'#fff1a8','#a86225',a*0.024);
        poly(c,[[s,t-w*0.9],[s+w*0.67,t],[s-w*0.67,t]],'#e95332');
        poly(c,[[s,t+w*0.9],[s+w*0.67,t],[s-w*0.67,t]],'#3385de');
      }
    }
    event(e) {
      const {unit:u,type}=e;
      const t=this.time;
      if (type==='phase') { this.effects.length=0; return; }
      if (!u) return;
      if(type==='swing' || type==='skill') {
        const target=this.pos(e.target);
        const src=this.pos(u);
        u.action={t,dx:(target.x-src.x)/this.a,dy:(target.y-src.y)/this.b,skill:type==='skill'};
      }
      if(type==='place' || type==='spawn' || type==='merge') u.bounce=t;
      if(type==='hit') u.flash=t;
      const duration={hit:0.58,heal:0.72,fall:0.39,merge:0.94,spawn:0.5,skill:0.82,shield:0.7,
        dash:0.36,bolt:e.flight,burst:0.46}[type];
      if(duration) this.effects.push({...e,origin:{x:u.x,y:u.y},t:t+(e.delay||0),duration});
    }
    unit(c,u,p,fighting,alpha=1) {
      const {x,y}=p, a=this.a, h=this.height(u);
      const live=this.time;
      const act=u.action;
      const moving=fighting && u.cd<=0 && !this.resolved;
      const idle=Math.sin(live*2.6+u.uid)*0.013;
      const hop=moving ? Math.abs(Math.sin(live*13))*0.072 : 0;
      const strike=act ? Math.sin(Math.min(1,(live-act.t)/0.28)*Math.PI) : 0;
      const pop=u.bounce===undefined ? 0 : Math.sin(Math.min(1,(live-u.bounce)/0.33)*Math.PI);
      const shift=act ? Math.sign(act.dx)*strike*a*0.115 : 0;
      const elevation=hop+pop*0.17+(act?.skill ? strike*0.14 : 0);
      const enemy=!!u.team;
      c.save(); c.globalAlpha=alpha;
      ellipse(c,x,y,h*0.46,h*0.138,'#32233a40');
      ellipse(c,x,y-a*0.017,h*0.41,h*0.118,'#30223b69',enemy?'#e04c36':'#2081d7',a*0.027);
      const base=y-a*(0.028+elevation)+Math.sign(act?.dy||0)*strike*this.b*0.092;
      c.save();
      c.translate(x+shift,base); c.rotate(strike*(enemy ? -0.13 : 0.13));
      if(live-u.flash<0.09) c.filter='brightness(1.85)';
      sprite(c,u.id,0,0,h*(1+idle+pop*0.17),enemy);
      c.restore();
      if(u.shield>0) ellipse(c,x,base-h*0.5,h*0.54,h*0.55,'#68edff26','#d0feff',a*0.024);
      if(alpha===1) {
        const w=a*0.64, bh=a*(fighting ? 0.138 : 0.105);
        const lx=x-w/2,ly=y-h-a*0.159;
        c.fillStyle='#292238';
        c.beginPath(); c.roundRect(lx,ly,w,bh,a*0.039); c.fill();
        const bar=enemy ? ['#ffb195','#ff4a40','#d91821'] : ['#a0f9ff','#30b7ff','#1071e9'];
        c.fillStyle=gradient(c,ly+a*0.014,a*0.074,...bar);
        const health=fighting ? u.hp/u.max : 1;
        c.fillRect(lx+a*0.018,ly+a*0.018,(w-a*0.036)*health,a*0.067);
        if(fighting) {
          c.fillStyle='#ffda36'; c.fillRect(lx+a*0.018,ly+a*0.098,(w-a*0.036)*u.energy/100,a*0.018);
        }
        const size=a*0.096;
        for (let i=0;i<u.star;i++) star(c,lx+i*size*1.63,ly+bh*0.48,size);
      }
      c.restore();
    }
    effect(c,e) {
      const t=(this.time-e.t)/e.duration;
      if(t<0 || t>=1) return;
      const a=this.a, u=e.unit, origin=this.pos(e.origin),col=palette[(e.source||u).id];
      const x=origin.x,y=origin.y;
      c.save();
      c.globalAlpha=Math.min(1,(1-t)*3);
      switch(e.type) {
        case 'hit': case 'heal': {
          const good=e.type==='heal';
          const txt=good ? '+'+e.value : e.value ? '−'+e.value : '格挡';
          label(c,txt,x+a*(good ? 0.25 : -0.24),y-a*(0.78+t*0.78),a*(e.skill ? 0.31 : 0.23),good?'#9fff7b':e.skill?'#ffd836':'#fff');
          break;
        }
        case 'skill':
          label(c,heroes[u.id].skill,x,y-a*(1.34+t*0.26),a*0.22,col);
          if(u.reach<2) {
            ellipse(c,x,y,a*1.38*t,a*0.74*t,col+'42',col,a*0.041);
            c.beginPath(); c.ellipse(x,y-a*0.35,a*0.92,a*0.48,0,5*t,5*t+Math.PI);
            c.strokeStyle='#fffbdc'; c.lineWidth=a*0.077*(1-t); c.stroke();
          }
          break;
        case 'bolt': {
          const end=this.pos(e.target);
          const xx=x+(end.x-x)*t,yy=y+(end.y-y)*t-a*(0.48+0.2*Math.sin(t*Math.PI));
          c.strokeStyle=col; c.lineWidth=a*(e.skill ? 0.078 : 0.04);
          c.beginPath(); c.moveTo(xx+(x-end.x)*0.12,yy+(y-end.y)*0.12); c.lineTo(xx,yy); c.stroke();
          ellipse(c,xx,yy,a*0.072,a*0.072,'#ffffe1',col,a*0.04);
          break;
        }
        case 'dash': {
          const old=this.pos(e.old);
          c.strokeStyle='#d4ffff'; c.lineWidth=a*0.10*(1-t);
          c.beginPath(); c.moveTo(old.x,old.y-a*0.4); c.lineTo(x,y-a*0.4); c.stroke();
          break;
        }
        case 'fall':
          c.globalAlpha=1-t;
          sprite(c,u.id,x,y-a*t,a*(1-t),u.team);
          break;
        default: {
          const merge=e.type==='merge';
          const tone=merge ? '#ffe345' : col;
          const r=a*(0.4+t*(e.type==='burst' ? 1.5 : 0.5));
          ellipse(c,x,y,r,r*0.4,tone+'44',tone,a*0.045);
          for(let j=0;j<14;j++){
            const angle=j*2.4;
            const xx=x+Math.sin(angle)*(0.3+t)*a*0.68, yy=y-a*t*(1.25+Math.cos(angle)*0.66);
            star(c,xx,yy,a*0.068*(1-t));
          }
          if(merge) label(c,'升至 '+u.star+' 星',x,y-a*(1.24+t*0.3),a*0.24,'#ffec62','#753313');
        }
      }
      c.restore();
    }
    draw(game,ui,dt) {
      const c=this.c,a=this.a;
      this.resolved=game.phase==='result';
      const battle=game.phase==='battle'||this.resolved;
      this.time+=dt*(game.phase==='battle' ? game.speed : 1);
      c.clearRect(0,0,this.canvas.width,this.canvas.height);
      c.drawImage(this.land,0,0);
      c.save(); c.scale(this.dpr,this.dpr); c.lineJoin='round';
      const pieces=game.phase==='prep' ? [...game.army,...game.enemies] : [...game.units];
      const source=ui.drag?.active ? ui.drag.source : ui.selected;
      const marker=(u,fill,stroke)=>{
        poly(c,this.tile(u.x,u.y,0.034),fill,stroke,a*0.044);
      };
      if(game.phase==='prep') {
        if (source && !source.team) {
          for(let x=0;x<5;x++) for(let y=0;y<5;y++) marker({x,y},'#51bcff38','#fffce07d');
        }
        if (ui.hover && !ui.drag?.active) marker(ui.hover,'#ffffff36','#ffffffad');
        if(source && !source.team) {
          if (source.uid) marker(source,'#52dfff99','#f4ffff');
          for(const u of game.army) if (canMerge(source,u)) marker(u,'#ffdd4766','#fffa93');
        }
        if (ui.drag?.active && ui.drag.cell) {
          const dest=ui.drag.cell;
          const valid=game.valid(dest.x,dest.y);
          marker(dest,valid?'#61ff9a80':'#ff454594',valid?'#ecffc5':'#ff7668');
        }
      }
      pieces.sort((l,r)=>r.x-l.x);
      for (const u of pieces) {
        if(u.hp===0) continue;
        const dragging=ui.drag?.active && ui.drag.source.uid===u.uid;
        this.unit(c,u,this.pos(u),battle,dragging ? 0.24 : 1);
      }
      this.effects=this.effects.filter(e=>this.time<e.t+e.duration);
      for(const e of this.effects) this.effect(c,e);
      if(ui.drag?.active) {
        const {source,p}=ui.drag;
        sprite(c,source.id,p.x,p.y+a*0.22,this.height(source)*1.18,false);
      }
      c.restore();
    }
  }
  window.Board=Board;
})();
