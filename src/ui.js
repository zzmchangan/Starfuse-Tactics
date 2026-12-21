(function () {
  'use strict';
  const {Match,heroes,prices,buffs,sellPrice,limits}=Tactics;
  const $=id=>document.getElementById(id);
  const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
  const portrait=id=>'<div class="portrait '+id+'"></div>';
  const price=n=>'<span class="price">'+icon('coin')+n+'</span>';
  const format=n=>[Math.floor(n/60),Math.floor(n%60)].map(v=>String(v).padStart(2,'0')).join(':');
  const board=new Board($('arena'));
  let game, modal, lastTick=performance.now(), remainder=0, toastTimer;
  const ui={selected:null,drag:null,hover:null};
  let sound=true, audio;
  const notes={
    place:[350],spawn:[392,659],merge:[523,659,784,1046],shop:[523,622],sale:[740,880],
    battle:[330,440,659],win:[523,659,784,1046],lose:[330,294,220],skill:[740,990],hit:[145]
  };
  let lastHit=0;
  function play(key) {
    if(!sound || !audio || !notes[key]) return;
    const t=audio.currentTime;
    if(key==='hit' && t-lastHit<0.092) return;
    if(key==='hit') lastHit=t;
    const length=key==='hit' ? 0.07 : 0.21;
    notes[key].forEach((f,i)=>{
      const osc=audio.createOscillator(),gain=audio.createGain(),start=t+i*0.085;
      osc.type=key==='hit'?'triangle':'sine';
      osc.frequency.setValueAtTime(f,start);
      if(key==='hit') osc.frequency.exponentialRampToValueAtTime(58,start+length);
      gain.gain.setValueAtTime(0.001,start);
      gain.gain.linearRampToValueAtTime(key==='skill'?0.023:0.07,start+0.009);
      gain.gain.exponentialRampToValueAtTime(0.001,start+length);
      osc.connect(gain); gain.connect(audio.destination); osc.start(start);osc.stop(start+length);
    });
  }
  function unlock() {
    if (!sound || !window.AudioContext) return;
    if(!audio) audio=new AudioContext();
    if(audio.state==='suspended') audio.resume();
  }
  function toast(message) {
    $('toast').textContent=message;
    $('toast').classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),1500);
  }
  function clock() {
    $('time').textContent=format(Math.ceil(game.left));
    $('time').classList.toggle('urgent',game.left<=30);
    if(game.phase==='prep' && game.started) {
      const value='立即开战<small>'+Math.ceil(game.countdown)+' 秒后自动</small>';
      if($('fightText').innerHTML!==value) $('fightText').innerHTML=value;
    }
    if($('draftTime')) $('draftTime').textContent=Math.ceil(game.countdown);
    if(game.phase==='battle' || game.phase==='result') {
      const leaders=game.units.filter(u=>!u.team).sort((a,b)=>b.damage-a.damage).slice(0,3);
      const max=Math.max(1,leaders[0]?.damage||0);
      const ranks=leaders.map(u=>'<div class="rank">'+portrait(u.id)+
        '<span><small>'+heroes[u.id].name+'</small>'+u.damage+'</span><div class="meter"><div style="width: '+
        Math.round(100*u.damage/max)+'%;"></div></div></div>').join('');
      if($('ranking').innerHTML!==ranks) $('ranking').innerHTML=ranks;
      $('hint').textContent=game.phase==='result' ? '回合结算' : game.elapsed>=15 ? '决战 · 全员持续失血' : '自动交战中';
    }
  }
  function render() {
    const prep=game.phase==='prep';
    $('hearts').innerHTML=[1,2,3].map(i=>'<svg class="'+(i>game.hp?'emptyHeart':'')+'"><use href="#heart"/></svg>').join('');
    $('hearts').ariaLabel='剩余 '+game.hp+' 点生命';
    $('round').innerHTML='第 <b>'+game.round+'</b> / '+limits.waves+' 回合';
    $('phase').textContent=({prep:'准备阶段',battle:'战斗阶段',result:'回合结算',draft:'选择增益',end:'战斗结算'})[game.phase];
    $('goldCount').textContent=game.gold;
    $('count').textContent=game.army.length+'/'+game.capacity;
    $('boons').innerHTML=icon('magic')+'增益 <b>'+game.boons.length+'</b>';
    $('shop').hidden=!prep;
    $('battle').hidden=prep;
    $('speed').textContent=game.speed+'× 速度';
    $('hint').innerHTML=prep ? icon('hand')+(ui.selected && !ui.selected.team ? '点选目标格移动或合成' : '拖动同名同星英雄合成') : '';
    if(prep) {
      $('offers').innerHTML=game.shop.map((id,i)=>{
        if (!id) return '<button class="sold" disabled>已招募</button>';
        const hero=heroes[id], ready=game.targetFor(id);
        const info=hero.name+' · '+hero.role+'　'+hero.info+'　'+(ready?'可合成 · ':'')+'点击招募或拖到棋盘';
        return '<button class="offer '+id+(game.gold<prices.recruit?' poor':'')+'" data-slot="'+i+'" title="'+info+'">'+
          portrait(id)+'<span class="info">'+hero.name+price(prices.recruit)+'</span>'+
          (ready?'<svg class="ready"><use href="#up"/></svg>':'')+'</button>';
      }).join('');
      for (const key of ['summon','expand','reroll']) $(key).classList.toggle('poor',game.gold<prices[key]);
      $('expand').disabled=game.capacity>=limits.capacity;
      $('expand').innerHTML=icon('people')+($('expand').disabled?'已满编':'扩编 '+price(prices.expand));
      $('fightText').textContent='开始战斗';
    }
    clock();
  }
  function clearSelection() {
    ui.selected=null;ui.hover=null;
    $('detail').hidden=true;
  }
  function inspect(u) {
    if(!u) {clearSelection();render();return;}
    const stats=game.stats(u),meta=heroes[u.id];
    ui.selected=u;
    const detail=$('detail');
    detail.hidden=false;
    detail.innerHTML='<button class="close" data-action="hide" aria-label="收起">×</button>'+
      '<h2>'+meta.name+' '+icon('star').repeat(u.star)+'</h2>'+
      '<div class="attributes">'+meta.role+' '+icon('heart')+stats.max+' '+icon('sword')+stats.atk+'</div>'+
      '<p><b>'+meta.skill+'</b>　'+meta.info+'</p>'+
      (u.team?'':'<button class="blue" data-action="sell">出售 '+price(sellPrice(u))+'</button>');
    render();
  }
  function panel(title,body,close=true) {
    $('overlay').hidden=false;
    $('dialog').innerHTML=(close?'<button class="close" data-action="close" aria-label="关闭">×</button>':'')+
      '<h1 id="dialogTitle">'+title+'</h1>'+body;
    $('dialog').scrollTop=0;
    $('dialog').querySelector('button')?.focus({preventScroll:true});
  }
  function showPhase() {
    modal=null;
    $('result').hidden=true;
    $('overlay').hidden=true;
    clearSelection();
    ui.drag=null;
    $('toast').classList.remove('visible');
    render();
    if(game.phase==='battle') play('battle');
    if(game.phase==='prep' && game.round===limits.waves) toast('最终波 · 击败蛮王！');
    if(game.phase==='draft') {
      const result=game.lastWin?'本回合胜利':'本回合失利 · 生命 −1';
      panel('选择增益','<p class="summary">'+result+'　'+icon('coin')+' +'+game.income+'</p>'+
        '<div class="choices">'+game.choices.map(k=>{
          const [name,info,art]=buffs[k];
          return '<button class="choice" data-key="'+k+'">'+icon(art)+'<b>'+name+'</b><span>'+info+'</span></button>';
        }).join('')+'</div><p class="subtle"><b id="draftTime">'+limits.draft+'</b> 秒后自动选择第一项</p>',false);
    } else if (game.phase==='end') {
      play(game.won?'win':'lose');
      panel(game.won?'远征胜利':'远征失败',
        '<div class="result">'+portrait(game.won?'archer':'chief')+'</div><p>'+game.reason+'</p>'+
        '<p class="summary">获胜 '+game.wins+' / '+limits.waves+' 波　合成 '+game.merges+' 次　用时 '+format(Math.ceil(limits.time-game.left))+'</p>'+
        '<button class="orange action" data-action="new">再来一局</button>',false);
    }
  }
  function events() {
    for(const e of game.events) {
      board.event(e);
      if(e.type==='phase') showPhase();
      else if(e.type==='result') {
        play(e.won?'win':'lose');
        $('result').hidden=false;
        $('result').classList.toggle('lost',!e.won);
        $('result').textContent=e.won ? '回合胜利' : '回合失利';
        $('phase').textContent='回合结算';
      }
      else if(e.type==='notice') toast(e.message);
      else play(e.type);
    }
    game.events.length=0;
  }
  function run(action) {
    const success=action();
    if(success) clearSelection();
    events();
    render();
  }
  function start() {
    game=new Match();
    board.time=0;
    remainder=0;
    lastTick=performance.now();
    events();
  }
  const help=[
    ['挑战目标','3 分钟内击败第 5 波蛮王。每次失利扣一颗心，生命耗尽、最终波失利或超时都会失败。'],
    ['布阵与升星','下方五行是我方区域，靠近中线的一行是前排。拖动英雄移动或交换，两个同名同星英雄合成，最高三星。百变小子能替代任意同星英雄。'],
    ['招募与经济','点击卡牌招募，或拖到空格、同星材料上。满员时点击可合成卡会直接升星。每波结算得 5 金币，每存 5 金币再得 1 利息，最多 2。'],
    ['自动战斗','首次操作后开始计时，每波有 20 秒准备。英雄优先攻击最近目标，能量满后自动施放技能，剑仙开场切后排。回合间选择一项增益，下一波全队恢复。']
  ];
  function openModal(kind) {
    if (game.phase==='end'||game.phase==='draft'||game.phase==='result') return;
    modal=kind;
    clearSelection();ui.drag=null;
    const resume='<button class="green action" data-action="close">'+icon('play')+'继续游戏</button>';
    const restart='<button class="blue action" data-action="restart">重新开始</button>';
    if(kind==='help') panel('玩法说明','<div class="rows">'+help.map(([key,content])=>'<p><b>'+key+'</b>'+content+'</p>').join('')+'</div>'+resume);
    if(kind==='boons') panel('本局增益',game.boons.length ? '<div class="rows">'+game.boons.map(k=>'<p><b>'+icon(buffs[k][2])+buffs[k][0]+'</b>'+buffs[k][1]+'</p>').join('')+'</div>'+resume : '<p>每波结束后，从三个随机增益中选择一个。<br>获得的效果会持续到本局结束。</p>'+resume);
    if(kind==='pause') panel('游戏暂停','<p class="summary">第 '+game.round+' 回合　剩余 '+format(Math.ceil(game.left))+'</p>'+resume+restart);
    if(kind==='restart') panel('重新开始？','<p>当前阵容和本局增益将会清空。</p><button class="orange action" data-action="new">确认重开</button>'+resume);
  }
  function close() {
    if(!modal) return;
    modal=null;$('overlay').hidden=true;
    lastTick=performance.now();
    render();
  }
  // Touch browsers may suppress the click just after a drag. Commit taps on
  // pointerup, and ignore the compatibility click when the browser sends one.
  let pressed=null, touchReleased=-Infinity;
  document.addEventListener('click',e=>{
    if (e.detail && (e.pointerType==='touch' || (!e.pointerType && performance.now()-touchReleased<450))) return;
    const btn=e.target.closest('button');
    if(e.target===$('overlay') && modal) return close();
    if(!btn || btn.disabled) return;
    const k=btn.dataset.key;
    if (k && game.phase==='draft') return run(()=>game.choose(k));
    const op=btn.dataset.action||btn.id;
    if (!$('overlay').hidden && !btn.closest('#dialog')) return;
    if (['help','boons','pause','restart'].includes(op)) return openModal(op);
    switch(op) {
      case 'close': close();break;
      case 'new': start();break;
      case 'hide': inspect(null);break;
      case 'audio':
        sound=!sound;
        btn.innerHTML=icon(sound?'sound':'mute');
        btn.ariaLabel=sound?'关闭音效':'开启音效';
        if(sound) {unlock();play('shop');}
        break;
      case 'reroll': run(()=>game.reroll());break;
      case 'expand': run(()=>game.expand());break;
      case 'summon': run(()=>game.recruit());break;
      case 'fight': run(()=>game.fight());break;
      case 'sell': run(()=>game.sell(ui.selected?.uid));break;
      case 'speed': game.speed=game.speed===1?2:1;render();break;
      default:
        if(btn.dataset.slot!==undefined && e.detail===0) run(()=>game.recruit(+btn.dataset.slot));
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.repeat) return;
    unlock();
    if(e.key==='Escape') {
      if(modal) close();
      else if(ui.selected) inspect(null);
      else openModal('pause');
    }
    if(e.code==='Space' && !$('overlay').hidden) return;
    if(e.code==='Space' && !e.target.closest('button') && game.phase==='prep') {
      e.preventDefault();run(()=>game.fight());
    }
  });
  const canvas=$('arena');
  function dropCell(p,source) {
    // The head of a large unit can extend beyond the square under its feet.
    const unit=board.pick(p,game.army,source.uid);
    return unit ? {x:unit.x,y:unit.y} : board.cell(p);
  }
  document.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    unlock();
    if(e.pointerType==='touch') {
      const button=e.target.closest('button');
      if((button && !button.matches('.offer')) || e.target===$('overlay')) {
        pressed={id:e.pointerId,target:button||e.target,x:e.clientX,y:e.clientY};
        return;
      }
    }
    if(modal || game.phase!=='prep') return;
    const offer=e.target.closest('.offer');
    if(!offer && e.target!==canvas) return;
    const p=board.point(e);
    const slot=offer ? +offer.dataset.slot : undefined;
    const coords=board.cell(p);
    const picked=board.pick(p,[...game.army,...game.enemies]) || (coords && game.at(coords.x,coords.y));
    const source=offer ? {id:game.shop[slot],star:1} : picked;
    if (!source || source.team) {
      if(!source && coords && ui.selected && !ui.selected.team && game.valid(coords.x,coords.y)) {
        run(()=>game.place(ui.selected.uid,coords.x,coords.y));
      } else inspect(source);
      return;
    }
    ui.drag={id:e.pointerId,origin:p,p,source,active:false,slot};
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  document.addEventListener('pointermove',e=>{
    if(!e.isPrimary||modal || game.phase!=='prep') return;
    const p=board.point(e);
    const drag=ui.drag;
    if(!drag) {
      ui.hover=e.target===canvas ? board.cell(p) : null;
      canvas.style.cursor=ui.hover && board.pick(p,[...game.army,...game.enemies])?'pointer':'default';
      return;
    }
    if(drag.id!==e.pointerId) return;
    if(!drag.active && Math.hypot(p.x-drag.origin.x,p.y-drag.origin.y)>6) {
      drag.active=true;clearSelection();canvas.style.cursor='grabbing';
    }
    drag.p=p;
    drag.cell=dropCell(p,drag.source);
  });
  document.addEventListener('pointerup',e=>{
    if (e.pointerType==='touch') touchReleased=performance.now();
    if (pressed && pressed.id===e.pointerId) {
      const {target,x,y}=pressed;
      pressed=null;
      if (target.isConnected && target.getClientRects().length && Math.hypot(e.clientX-x,e.clientY-y)<13) target.click();
      return;
    }
    const drag=ui.drag;
    if(!drag || drag.id!==e.pointerId) return;
    ui.drag=null;
    canvas.style.cursor='default';
    if(game.phase!=='prep' || modal) return;
    const {source,slot,active}=drag;
    if (!active) {
      if (slot!==undefined) return run(()=>game.recruit(slot));
      if (ui.selected && !ui.selected.team && ui.selected!==source) {
        return run(()=>game.place(ui.selected.uid,source.x,source.y));
      }
      return inspect(ui.selected===source ? null : source);
    }
    const cell=dropCell(board.point(e),source);
    if(!cell || !game.valid(cell.x,cell.y)) {
      toast('请放到下方我方半场');
      return;
    }
    if(slot!==undefined) run(()=>game.recruit(slot,cell));
    else run(()=>game.place(source.uid,cell.x,cell.y));
  });
  document.addEventListener('pointercancel',()=>{ui.drag=null;pressed=null;});
  window.addEventListener('resize',()=>{board.resize();ui.drag=null;});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && game.started && !modal && game.phase!=='end') {
      if(game.phase!=='draft') openModal('pause');
    }
    lastTick=performance.now();
  });
  let update=0;
  function frame(now) {
    const dt=Math.max(0,(now-lastTick)/1000);
    lastTick=now;
    const frozen=modal || document.hidden || game.phase==='end';
    if(!frozen) {
      remainder+=dt;
      while(remainder>=1/60) {
        game.tick(1/60);
        remainder-=1/60;
        if(game.phase==='end') {remainder=0;break;}
      }
      events();
      if(now-update>=100) { clock();update=now; }
    }
    if(!frozen || board.redraw) {
      board.draw(game,ui,frozen ? 0 : dt);
      board.redraw=false;
    }
    requestAnimationFrame(frame);
  }
  start();
  requestAnimationFrame(frame);
})();
