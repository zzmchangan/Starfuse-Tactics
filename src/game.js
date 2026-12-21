/* The game model uses grid coordinates throughout. No renderer or wall clock needed. */
(function (root) {
  'use strict';

  // id, name, role, health, attack, interval, reach, skill, description
  const roster = [
    ['knight', '圣骑士', '坦克', 540, 28, 1.1, 1.08, '圣光壁垒', '为自己和周围友军套盾，自身获得双倍护盾。'],
    ['archer', '神射', '射手', 206, 37, 0.74, 3.65, '追风连矢', '向目标连射三箭。提升攻速能更快攒满能量。'],
    ['healer', '圣愈师', '辅助', 230, 25, 1, 3.15, '治愈之泉', '治疗生命比例最低的两名队友，包括自己。'],
    ['blade', '剑仙', '刺客', 300, 46, 0.83, 1.1, '踏风斩', '开场突进敌方后排，满能量时重斩身边的敌人。'],
    ['fire', '炎术师', '法师', 219, 42, 1.14, 3.1, '陨火', '召唤火球，对目标及其周围敌人造成范围伤害。'],
    ['wild', '百变小子', '万能', 268, 25, 1, 1.15, '百变之力', '能与任意同星英雄合成。战斗中弹跳撞击并回复生命。'],
    ['orc', '斧兵', '战士', 389, 39, 1, 1.1, '重劈', '用战斧猛击最近的对手。'],
    ['hex', '巫师', '法师', 244, 42, 1.06, 3.4, '暗影弹', '发射一颗暗影弹，爆炸后伤害周围单位。'],
    ['chief', '蛮王', '首领', 920, 56, 1.12, 1.26, '裂地震击', '挥动巨锤猛击地面，伤害周围所有敌人。']
  ];
  const heroes = Object.fromEntries(roster.map(([id, name, role, hp, atk, interval, reach, skill, info], sprite) =>
    [id, {id, name, role, hp, atk, interval, reach, skill, info, sprite}]));
  const pool = ['knight', 'archer', 'healer', 'blade', 'fire'];
  const buffs = {
    haste: ['疾风祝福', '全队攻速提高 30%，更快积攒能量。', 'wind'],
    fury: ['战神之力', '全队攻击力提高 25%，同时增强治疗和伤害技能。', 'sword'],
    heart: ['生命之树', '全队最大生命提高 35%。', 'heart'],
    echo: ['奥术回响', '所有主动技能的伤害、护盾和治疗提高 50%。', 'magic'],
    volley: ['分裂箭矢', '远程普攻额外攻击另一个目标，造成 60% 伤害。', 'bow'],
    leech: ['嗜血之刃', '近战英雄回复所造成伤害的 24%。', 'drop'],
    chest: ['黄金宝箱', '立即获得 6 金币。此后每回合多获得 2 金币。', 'coin'],
    guard: ['前线壁垒', '站在我方最前一排的英雄开战时获得 55% 生命的护盾。', 'shield'],
    spark: ['先发制人', '我方全员开场就拥有 75 点能量。', 'bolt'],
    blessing: ['星辰共鸣', '二星及以上英雄的攻击和生命各提高 20%。', 'star']
  };
  // [hero, depth from bottom (x), lane from left (y), stars].
  const waves = [
    [['orc',6,1], ['orc',6,3], ['hex',8,2]],
    [['orc',5,1], ['orc',5,3], ['blade',7,4], ['hex',8,1], ['hex',8,3]],
    [['orc',6,1,2], ['orc',6,3,2], ['hex',8,2,2], ['hex',8,4], ['blade',8,0]],
    [['chief',6,2,2], ['orc',5,4,2], ['blade',6,0,2], ['hex',8,1,2], ['hex',8,3,2]],
    [['chief',6,2,3], ['orc',5,0,2], ['orc',5,4,2], ['hex',8,3,2], ['hex',8,1,2], ['blade',7,0,2]]
  ];
  const initial = [['knight',4,2], ['archer',2,1], ['archer',2,3], ['healer',1,2]];
  const limits = {time:180, prep:20, draft:8, waves:waves.length, capacity:9, stars:3, rows:10, lanes:5};
  const front = limits.rows/2-1;
  const mid = front+0.5;
  const prices = {summon:2, recruit:3, reroll:1, expand:4};
  const row = x => Math.max(0, Math.min(limits.rows-1,x));
  const lane = y => Math.max(0, Math.min(limits.lanes-1,y));
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const nearest = (u,others) => others.reduce((a,b) => distance(u,b)<distance(u,a) ? b : a);
  const canMerge = (a,b) => Boolean(a && b && a.uid !== b.uid && !a.team && !b.team &&
    a.star === b.star && a.star < limits.stars &&
    (a.id === b.id || a.id === 'wild' || b.id === 'wild'));
  const sellPrice = u => 2 ** (u.star-1);

  class Match {
    constructor(random = Math.random) {
      this.random = random;
      this.uid = 0;
      this.events = [];
      this.round = 1;
      this.hp = 3;
      this.gold = 10;
      this.capacity = 6;
      this.wins = 0;
      this.merges = 0;
      this.boons = [];
      this.army = initial.map(row => this.piece(...row));
      this.left = limits.time;
      this.started = false;
      this.speed = 1;
      this.prepare();
    }
    piece(id,x,y,star=1,team=0) { return {uid:++this.uid,id,x,y,star,team}; }
    emit(type, data={}) { this.events.push({type,...data}); }
    has(key) { return this.boons.includes(key); }
    pick(list) { return list[Math.floor(this.random()*list.length)]; }
    draw() { return this.random()<0.09 ? 'wild' : this.pick(pool); }
    prepare() {
      this.phase = 'prep';
      this.countdown = limits.prep;
      this.enemies = waves[this.round-1].map(([id,x,y,s]) => this.piece(id,x,y,s,1));
      this.shop = this.round === 1 ? ['blade','fire','knight'] : this.offers();
      this.emit('phase');
    }
    offers() {
      const choices = [...pool];
      if (this.random()<0.24) choices.push('wild');
      const result = [];
      if (choices.includes('wild')) result.push(choices.pop());
      while (result.length<3) result.push(choices.splice(Math.floor(this.random()*choices.length),1)[0]);
      return result;
    }
    at(x,y) { return this.army.find(u => u.x===x && u.y===y); }
    valid(x,y) { return Number.isInteger(x) && Number.isInteger(y) && x>=0 && x<=front && y>=0 && y<limits.lanes; }
    pay(amount) {
      if (this.phase!=='prep') return false;
      if (this.gold<amount) return this.reject('金币不足');
      this.started = true;
      this.gold -= amount;
      return true;
    }
    reject(message) { this.emit('notice',{message}); return false; }
    place(uid,x,y) {
      if (this.phase!=='prep' || !this.valid(x,y)) return false;
      const a = this.army.find(u => u.uid===uid);
      const b = this.at(x,y);
      if (!a || a===b) return false;
      this.started = true;
      if (canMerge(a,b)) {
        this.army.splice(this.army.indexOf(a),1);
        this.upgrade(b,a.id);
      } else {
        if (b) Object.assign(b,{x:a.x,y:a.y});
        Object.assign(a,{x,y});
        this.emit('place',{unit:a});
      }
      return true;
    }
    upgrade(target,id) {
      target.star++;
      if (target.id==='wild') target.id = id;
      this.merges++;
      this.emit('merge',{unit:target});
    }
    targetFor(id) {
      return this.army.find(u=>u.star===1 && u.id===id) ||
        this.army.find(u=>canMerge(u,{id,star:1}));
    }
    recruit(slot, cell) {
      if (this.phase!=='prep') return false;
      const blind = slot===undefined;
      const id = blind ? this.draw() : this.shop[slot];
      if (!id) return false;
      const full = this.army.length>=this.capacity;
      let target;
      if (cell) {
        if (!this.valid(cell.x,cell.y)) return this.reject('请放到下方我方半场');
        target = this.at(cell.x,cell.y);
        if (target && !canMerge(target,{id,star:1})) return this.reject('请选择空格或可合成的英雄');
      } else if (full && !blind) target = this.targetFor(id);
      if (full && !target) return this.reject('阵容已满，先合成、出售或扩编');
      if (!this.pay(blind ? prices.summon : prices.recruit)) return false;
      if (!blind) this.shop[slot] = null;
      if (target) {
        this.upgrade(target,id);
      } else {
        const melee = heroes[id].reach < 2;
        const cells = [];
        for (const x of melee ? [4,3,2,1,0] : [1,2,0,3,4]) {
          for (const y of [2,1,3,0,4]) if (!this.at(x,y)) cells.push({x,y});
        }
        // Favor the appropriate line and avoid obscuring other deployed pieces.
        const score = c => -Math.abs(c.x-(melee ? front : 1))*0.73 +
          Math.min(2.1,...this.army.map(u=>distance(u,c)));
        const pos = cell || cells.sort((a,b)=>score(b)-score(a))[0];
        const unit = this.piece(id,pos.x,pos.y);
        this.army.push(unit);
        this.emit('spawn',{unit});
      }
      return true;
    }
    sell(uid) {
      const i = this.army.findIndex(u=>u.uid===uid);
      if (this.phase!=='prep' || i<0) return false;
      if (this.army.length===1) return this.reject('至少保留一名英雄');
      this.started = true;
      this.gold += sellPrice(this.army[i]);
      this.army.splice(i,1);
      this.emit('sale');
      return true;
    }
    reroll() {
      if (!this.pay(prices.reroll)) return false;
      this.shop = this.offers();
      this.emit('shop');
      return true;
    }
    expand() {
      if (this.capacity>=limits.capacity) return this.reject('已达到 9 人上限');
      if (!this.pay(prices.expand)) return false;
      this.capacity++;
      this.emit('notice',{message:'上阵人数上限提升至 '+this.capacity});
      this.emit('shop');
      return true;
    }
    stats(u) {
      const base = heroes[u.id];
      const has = key => !u.team && this.has(key);
      const level = [0,1,2.18,4.8][u.star] * (has('blessing') && u.star>1 ? 1.2 : 1);
      const power = u.team ? [0,0.86,1.04,1.12,1.17,1.26][this.round] : 1;
      const max = Math.round(base.hp * level * power * (has('heart') ? 1.35 : 1));
      const atk = Math.round(base.atk * level * power * (has('fury') ? 1.25 : 1));
      return {max,atk,interval:base.interval/(has('haste') ? 1.3 : 1),reach:base.reach,
        skillPower:atk * (1+0.12*(u.star-1)) * (has('echo') ? 1.5 : 1)};
    }
    fight() {
      if (this.phase!=='prep') return false;
      this.started = true;
      this.phase = 'battle';
      this.elapsed = 0;
      this.pending = [];
      // Combat owns copies. Formations, including fallen units, persist between waves.
      this.units = [...this.army,...this.enemies].map(p => {
        const stats = this.stats(p);
        const guarded = !p.team && p.x===front && this.has('guard');
        return {...p,...stats,hp:stats.max,cd:0.25,damage:0,healing:0,
          energy:!p.team && this.has('spark') ? 75 : 0,
          shield:guarded ? Math.round(stats.max*0.55) : 0};
      });
      this.emit('phase');
      const before = this.units.map(u=>({...u}));
      for (const u of this.units.filter(p=>p.id==='blade')) {
        const foes = before.filter(p=>p.team!==u.team);
        const back = Math.max(...foes.map(p=>Math.abs(p.x-mid)));
        const t = nearest(u,foes.filter(p=>Math.abs(p.x-mid)===back));
        const old = {x:u.x,y:u.y};
        u.x = row(t.x+(u.team ? 0.6 : -0.6));
        u.y = lane(t.y+(t.y>2 ? -0.6 : 0.6));
        u.lock = t.uid;
        this.emit('dash',{unit:u,old});
      }
      return true;
    }
    heal(u,t,amount) {
      if (t.hp<=0) return;
      const value = Math.min(t.max-t.hp,Math.round(amount));
      if (!value) return;
      t.hp+=value;
      u.healing+=value;
      this.emit('heal',{unit:t,value});
    }
    hit(u,t,amount,skill=false) {
      if (t.hp<=0) return;
      const value = Math.round(amount);
      const absorbed = Math.min(t.shield,value);
      t.shield-=absorbed;
      const dealt = Math.min(t.hp,value-absorbed);
      t.hp-=dealt;
      u.damage+=dealt+absorbed;
      t.energy = Math.min(100,t.energy+Math.min(16,90*dealt/t.max));
      this.emit('hit',{unit:t,value:dealt,absorbed,skill});
      if (!u.team && u.reach<2 && this.has('leech')) this.heal(u,u,dealt*0.24);
      if (t.hp<=0) this.emit('fall',{unit:t});
    }
    shoot(u,t,amount,skill=false,delay=0,radius=0) {
      const flight = Math.max(0.12,distance(u,t)/12);
      this.pending.push({u,t,amount,skill,radius,time:this.elapsed+flight+delay});
      this.emit('bolt',{unit:u,target:t,flight,delay,skill});
    }
    attack(u,t,foes) {
      u.energy = Math.min(100,u.energy+25);
      u.cd = u.interval;
      this.emit('swing',{unit:u,target:t});
      if (u.reach<2) this.hit(u,t,u.atk);
      else {
        this.shoot(u,t,u.atk);
        if (!u.team && this.has('volley') && foes.length>1)
          this.shoot(u,nearest(u,foes.filter(p=>p!==t)),u.atk*0.6);
      }
    }
    cast(u,t,foes,friends) {
      u.energy = 0;
      u.cd = u.interval*0.72;
      const power = u.skillPower;
      this.emit('skill',{unit:u,target:t});
      switch (u.id) {
        case 'knight':
          for (const p of friends.filter(a=>distance(a,u)<2.15)) {
            p.shield+=Math.round(power*(p===u ? 5 : 2.5));
            this.emit('shield',{unit:p});
          }
          break;
        case 'healer':
          friends.sort((a,b)=>a.hp/a.max-b.hp/b.max).slice(0,2).forEach(p=>this.heal(u,p,power*4.6));
          break;
        case 'archer':
          for(let i=0;i<3;i++) this.shoot(u,t,power*1.15,true,i*0.105);
          break;
        case 'hex': case 'fire':
          this.shoot(u,t,power*(u.team ? 2 : 2.8),true,0,1.62);
          break;
        case 'chief': case 'blade':
          for (const p of foes.filter(a=>distance(a,u)<1.78))
            this.hit(u,p,power*(u.id==='blade' ? 2.7 : 2.15),true);
          break;
        case 'wild':
          this.hit(u,t,power*2,true);
          this.heal(u,u,power*2.2);
          break;
        default: this.hit(u,t,power*2.35,true);
      }
    }
    combat(dt) {
      const last = this.elapsed;
      this.elapsed+=dt;
      for (const shot of this.pending) {
        if (shot.time>this.elapsed) continue;
        const {u,t,amount,skill,radius} = shot;
        if (!radius) this.hit(u,t,amount,skill);
        else {
          this.emit('burst',{unit:t,source:u});
          for (const p of this.units) if (p.team!==u.team && distance(p,t)<=radius) this.hit(u,p,amount,true);
        }
      }
      this.pending = this.pending.filter(s=>s.time>this.elapsed);
      const alive = this.units.filter(u=>u.hp>0);
      for (const u of alive) {
        if (!u.hp) continue;
        u.cd -= dt;
        const foes = alive.filter(p=>p.team!==u.team && p.hp>0);
        if (!foes.length) break;
        const t = foes.find(p=>p.uid===u.lock) || nearest(u,foes);
        const d = distance(u,t);
        if (d>u.reach) {
          const step = Math.min(d-u.reach+0.03,dt*(u.id==='blade' ? 2.35 : 1.55));
          u.x += (t.x-u.x)*step/d;
          u.y += (t.y-u.y)*step/d;
        } else if (u.cd<=0) {
          const friends = alive.filter(p=>p.team===u.team && p.hp>0);
          const ready = u.energy>=100 && (u.id!=='healer' || friends.some(p=>p.hp<p.max));
          if (ready) this.cast(u,t,foes,friends);
          else this.attack(u,t,foes);
        }
      }
      // Separate colliding models while keeping them inside the playable squares.
      for (let i=0;i<alive.length;i++) for (let j=i+1;j<alive.length;j++) {
        const a=alive[i], b=alive[j], d=distance(a,b);
        if (d>=0.86) continue;
        const f = (0.86-d)*Math.min(0.5,dt*7);
        const x = d ? (a.x-b.x)*f/d : f;
        const y = d ? (a.y-b.y)*f/d : 0;
        a.x=row(a.x+x); a.y=lane(a.y+y);
        b.x=row(b.x-x); b.y=lane(b.y-y);
      }
      // Sudden death also ends duels between two sustain-heavy units.
      if (this.elapsed>=16 && Math.floor(last)<Math.floor(this.elapsed)) {
        for (const u of alive) if (u.hp>0) {
          u.hp = Math.max(0,u.hp-Math.ceil(u.max*0.25));
          if (!u.hp) this.emit('fall',{unit:u});
        }
      }
      const us = this.units.some(u=>!u.team && u.hp>0);
      const them = this.units.some(u=>u.team && u.hp>0);
      if (!us || !them) {
        this.lastWin = us;
        this.phase = 'result';
        this.countdown = 1.25;
        this.emit('result',{won:us});
      }
    }
    settle(won) {
      if (won) this.wins++;
      else this.hp--;
      this.lastWin = won;
      if (!this.hp) return this.end(false,'小队生命耗尽');
      if (this.round===limits.waves) return this.end(won,won ? '蛮王已被击退' : '未能击败蛮王');
      const interest = Math.min(2,Math.floor(this.gold/5));
      this.income = 5+interest+(this.has('chest') ? 2 : 0);
      this.gold += this.income;
      this.phase = 'draft';
      this.countdown = limits.draft;
      const options = Object.keys(buffs).filter(k=>!this.has(k) && !(this.round===4 && k==='chest'));
      this.choices = [];
      while (this.choices.length<3) this.choices.push(options.splice(Math.floor(this.random()*options.length),1)[0]);
      this.emit('phase');
    }
    choose(key) {
      if (this.phase!=='draft' || !this.choices.includes(key)) return false;
      this.boons.push(key);
      if (key==='chest') this.gold+=6;
      this.round++;
      this.prepare();
      return true;
    }
    end(won,reason) {
      this.phase = 'end';
      this.won = won;
      this.reason = reason;
      this.emit('phase');
    }
    // dt is unaccelerated time. Even at 2x, only combat simulation speeds up.
    tick(dt) {
      if (!this.started || this.phase==='end') return;
      this.left = Math.max(0,this.left-dt);
      if (this.left<=0) {
        if (this.phase==='result' && this.round===limits.waves) return this.settle(this.lastWin);
        return this.end(false,'三分钟已到');
      }
      if (this.phase==='battle') {
        let step = dt*this.speed;
        while (step>0 && this.phase==='battle') {
          const part = Math.min(1/60,step);
          this.combat(part);
          step-=part;
        }
      } else {
        this.countdown -= dt;
        if (this.countdown<=0) {
          if (this.phase==='prep') this.fight();
          else if (this.phase==='result') this.settle(this.lastWin);
          else this.choose(this.choices[0]);
        }
      }
    }
  }
  const api = {Match, heroes, buffs, canMerge, sellPrice, prices, limits};
  if (typeof module!=='undefined' && module.exports) module.exports = api;
  else root.Tactics = api;
})(globalThis);
