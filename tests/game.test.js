'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Match,limits,canMerge,heroes}=require('../src/game.js');

function seeded(seed=7) {
  return new Match(()=>((seed=seed*16807%2147483647)/2147483647));
}
function finishWave(g) {
  for(let i=0;i<1600 && ['battle','result'].includes(g.phase);i++) g.tick(1/60);
  assert.ok(['draft','end'].includes(g.phase));
}

test('5 × 10 棋盘限制我方落点，空位移动，异种交换，同种同星合并',()=>{
  const g=seeded();
  assert.equal(limits.lanes,5);
  assert.equal(limits.rows,10);
  const [knight,fox,second,healer]=g.army;
  assert.equal(g.place(knight.uid,5,2),false);
  assert.equal(g.place(knight.uid,0,5),false);
  assert.equal(g.place(knight.uid,1.2,1),false);
  assert.equal(g.started,false);
  assert.ok(g.place(knight.uid,0,0));
  assert.ok(g.place(healer.uid,0,0));
  assert.equal(g.at(1,2).id,'knight');
  assert.equal(g.at(0,0).id,'healer');
  const base=g.stats(fox);
  assert.ok(g.place(fox.uid,second.x,second.y));
  assert.equal(second.star,2);
  assert.equal(g.army.length,3);
  assert.ok(g.stats(second).max>base.max*2);
  assert.ok(g.stats(second).skillPower>base.skillPower*2);
  assert.equal(g.merges,1);
});

test('百变小子双向合成，星级不符和三星封顶时不会消耗',()=>{
  for(const reverse of [true,false]){
    const g=seeded();
    g.army=[g.piece('wild',0,0),g.piece('fire',2,2)];
    if(reverse)g.army.reverse();
    const [a,b]=g.army;
    assert.ok(g.place(a.uid,b.x,b.y));
    assert.equal(b.id,'fire');
    assert.equal(b.star,2);
    const wild=g.piece('wild',1,1);
    g.army.push(wild);
    assert.equal(canMerge(b,wild),false);
    wild.star=2;
    assert.ok(g.place(wild.uid,b.x,b.y));
    assert.equal(b.star,3);
    assert.equal(canMerge(b,g.piece('fire',0,0,3)),false);
    assert.equal(g.sell(b.uid),false);
  }
});

test('招募扣款、指定落点、满员直接合成和扩编',()=>{
  const g=seeded();
  assert.equal(g.recruit(1,{x:5,y:0}),false);
  assert.equal(g.recruit(1,{x:4,y:2}),false);
  assert.equal(g.gold,10);
  assert.ok(g.recruit(1,{x:0,y:0}));
  assert.equal(g.at(0,0).id,'fire');
  assert.equal(g.recruit(1),false);
  assert.equal(g.gold,7);
  assert.ok(g.recruit());
  assert.equal(g.army.length,6);
  assert.equal(g.recruit(),false);
  assert.equal(g.gold,5);
  assert.ok(g.recruit(2));
  assert.equal(g.at(4,2).star,2);
  assert.equal(g.army.length,6);
  assert.equal(g.gold,2);
  assert.equal(g.expand(),false);
  assert.ok(g.sell(g.at(4,2).uid));
  assert.ok(g.expand());
  assert.equal(g.capacity,7);
  assert.equal(g.gold,0);
  assert.equal(g.reroll(),false);
  g.gold=1;
  assert.ok(g.reroll());
  assert.equal(g.gold,0);
  assert.equal(new Set(g.shop).size,3);
});

test('开始前不耗时，准备和增益超时自动推进，战斗阵容独立且锁定',()=>{
  const g=seeded();
  g.tick(30);
  assert.equal(g.left,180);
  g.reroll();
  const start=JSON.stringify(g.army);
  g.tick(20);
  assert.equal(g.phase,'battle');
  assert.equal(g.recruit(),false);
  assert.equal(g.place(g.army[0].uid,2,0),false);
  assert.equal(g.sell(g.army[0].uid),false);
  finishWave(g);
  assert.equal(g.phase,'draft');
  assert.equal(g.lastWin,true);
  assert.equal(g.income,6);
  assert.equal(new Set(g.choices).size,3);
  const first=g.choices[0];
  assert.equal(g.choose('bad'),false);
  g.tick(8);
  assert.equal(g.phase,'prep');
  assert.equal(g.round,2);
  assert.deepEqual(g.boons,[first]);
  assert.equal(JSON.stringify(g.army),start);
});

test('剑仙开场锁定后排，前排吃盾，星级和增益可叠加',()=>{
  const g=seeded();
  g.recruit(0);
  const tank=g.army[0],base=g.stats(tank);
  g.boons=['haste','heart','fury','guard','spark','echo'];
  g.fight();
  const knight=g.units[0];
  assert.equal(knight.shield,Math.round(knight.max*0.55));
  assert.equal(g.units[1].shield,0);
  assert.equal(knight.energy,75);
  assert.ok(knight.interval<base.interval);
  assert.ok(knight.max>base.max && knight.atk>base.atk);
  assert.equal(knight.skillPower,knight.atk*1.5);
  const blade=g.units.find(u=>u.id==='blade');
  assert.equal(g.units.find(t=>t.uid===blade.lock).id,'hex');
  assert.ok(blade.x>=7);
});

test('神射分裂箭、辅助治疗、近战吸血和经济增益生效',()=>{
  const g=seeded();
  g.boons=['volley','leech'];
  g.fight();
  const [tank,fox,,healer]=g.units;
  const foes=g.units.filter(t=>t.team);
  g.attack(fox,foes[0],foes);
  assert.equal(g.pending.length,2);
  assert.notEqual(g.pending[0].t,g.pending[1].t);
  tank.hp-=200;
  g.hit(tank,foes[0],100);
  assert.equal(tank.hp,tank.max-176);
  g.cast(healer,foes[0],foes,[tank,healer]);
  assert.equal(healer.healing,115);
  g.settle(true);
  g.choices=['chest','spark','echo'];
  const before=g.gold;
  assert.ok(g.choose('chest'));
  assert.equal(g.gold,before+6);
  g.fight();
  g.settle(true);
  assert.equal(g.income,9);
});

test('交战按二倍推进，三分钟按真实游戏时间结算，最终击杀优先于结算动画',()=>{
  const g=seeded();
  g.fight();
  g.speed=2;
  g.tick(1);
  assert.ok(Math.abs(g.elapsed-2)<0.001);
  assert.equal(g.left,179);
  g.left=0.1;
  g.tick(0.11);
  assert.equal(g.phase,'end');
  assert.equal(g.won,false);
  const last=seeded();
  last.round=limits.waves;
  last.prepare();
  last.fight();
  last.left=0.1;
  last.units.filter(u=>u.team).forEach(u=>u.hp=0);
  last.tick(1/60);
  last.tick(0.2);
  assert.equal(last.won,true);
});

test('失利耗尽三颗心会终止，最后一波失利也会终止',()=>{
  const g=seeded();
  for(let i=0;i<3;i++) {
    g.fight();
    g.units.filter(u=>!u.team).forEach(u=>u.hp=0);
    finishWave(g);
    if(i<2)g.choose(g.choices[0]);
  }
  assert.equal(g.hp,0);
  assert.equal(g.phase,'end');
  assert.equal(g.won,false);
  const last=seeded();
  last.round=limits.waves;
  last.prepare();
  last.fight();
  last.settle(false);
  assert.equal(last.won,false);
  assert.equal(last.hp,2);
});

test('多局端到端推演，经济、棋盘坐标、生命值和结算保持有效',()=>{
  let victories=0;
  const abilities=new Set();
  for(let i=1;i<=30;i++) {
    const g=seeded(i*137);
    for(let wave=1;wave<=5;wave++) {
      for(let n=0;n<30;n++) {
        const a=g.army.find(p=>g.army.some(q=>canMerge(p,q)));
        if(a) {
          const b=g.army.find(p=>canMerge(p,a));
          g.place(a.uid,b.x,b.y);
        } else {
          const slot=g.shop.findIndex(id=>id && g.targetFor(id));
          if (slot>=0 && g.gold>=3) g.recruit(slot);
          else if(!g.recruit()) break;
        }
      }
      assert.ok(g.gold>=0 && g.army.length<=g.capacity);
      assert.equal(g.round,wave);
      assert.equal(new Set(g.army.map(p=>p.x+','+p.y)).size,g.army.length);
      g.fight();
      finishWave(g);
      for(const p of g.units) {
        assert.ok(p.x>=0 && p.x<=9 && p.y>=0 && p.y<=4);
        assert.ok(p.hp>=0 && p.hp<=p.max);
        assert.ok(heroes[p.id]);
      }
      for(const e of g.events) if(e.type==='skill') abilities.add(e.unit.id);
      g.events=[];
      if(g.phase==='end') break;
      assert.ok(g.choices.every(k=>!g.has(k)));
      g.choose(g.choices[0]);
    }
    assert.equal(g.phase,'end');
    if(g.won)victories++;
  }
  assert.ok(victories>0);
  assert.ok(abilities.has('archer') && abilities.has('knight') && abilities.has('chief'));
});
