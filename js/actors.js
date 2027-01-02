'use strict';
// 싸움의 규칙: 방향, 맞는 범위, 캐릭터의 움직임과 맞기, 낭떠러지, 목숨
// 캐릭터마다 다른 것(그림, 공격, 스킬)은 js/char_*.js 에, 봇의 판단은 js/bots.js 에 있다.

/* 화면에서 본 여덟 방향. face 는 그 방향의 그림(S 옆, D 앞쪽 대각선, F 앞, U 뒤쪽 대각선, B 뒤), dir 은 좌우 뒤집기 */
const DIRS = [['S', 1, 0], ['D', 1, 1], ['F', 0, 1], ['D', -1, 1], ['S', -1, 0], ['U', -1, -1], ['B', 0, -1], ['U', 1, -1]].map(([face, x, y]) => {
  const l = Math.hypot(x, y);
  return { face, x: x / l, y: y / l, dir: x };
});
const dirOf = (v) => DIRS[(Math.round((Math.atan2(v.y, v.x) / TAU) * 8) + 8) % 8];
// 가장 가까운 여덟 방향. 혼자 할 때는 화면에서 본 방향이고, 온라인에서는 모두 같아야 하므로 바닥의 방향이다(화면도 45도씩만 돌기 때문에 보기에는 같다)
const eight = (v) => { const d = dirOf(World.online ? v : Cam.toView(v)); return World.online ? { x: d.x, y: d.y } : Cam.toWorld(d.x, d.y); };
const spun = (v, n) => { const c = Math.cos(n * TAU / 8), s = Math.sin(n * TAU / 8); return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }; }; // v 에서 45도씩 n번 돈 방향

const RULES = { hp: 200, mp: 100, lives: 3, atk: 10, crit: 0.12, dodge: 1.5, breath: 0.5, lock: 10 }; // lock: 판이 시작하고 궁극기를 쓸 수 있을 때까지의 시간(초), dodge: 회피를 다시 쓸 때까지의 시간(초), breath: 평타 네 번을 다 친 뒤 다시 칠 수 있을 때까지의 시간
const SLOTS = ['#e6e8ff', '#ff6a5c', '#5cb8ff', '#ffc94d', '#86e06a', '#c792ff', '#ff94d2', '#4fe0cf']; // 자리마다 다른 색. 0번이 플레이어
const SKILL_KEYS = ['skill1', 'skill2', 'skill3', 'ult']; // 스킬 3은 없는 캐릭터도 있다

const World = {
  heroes: [], dummies: [], shots: [], zones: [], cages: [], player: null, training: false, time: 0, stop: 0, slow: 0,
  level: null, lives: RULES.lives, // 이번 판의 봇 세기(js/bots.js 의 LEVELS)와 목숨 수
  online: false, // 온라인 대전: 모두의 기기가 같은 싸움을 계산한다. 그래서 맞을 때의 멈칫거림과 느려짐이 온 세상이 아니라 그 일에 얽힌 캐릭터에게만 일어난다
  still: null, // { t, by } by 만 움직이고 나머지는 모두 멈춘다
  combo: 0, comboT: 0, comboDmg: 0, best: 0, total: 0, log: [],

  get targets() { return [...this.heroes, ...this.dummies]; },
  clear() { for (const k of ['heroes', 'dummies', 'shots', 'zones', 'cages']) this[k] = []; this.slow = this.stop = 0; this.still = null; },
  hitStop(t, who = []) { if (this.online) for (const o of who) o.jam = Math.max(o.jam, t); else this.stop = Math.max(this.stop, t); }, // 세게 맞으면 잠깐 멈칫한다
  lag(t, who) { if (!this.online) this.slow = Math.max(this.slow, t); else if (who?.kit) who.lull = Math.max(who.lull, t); }, // 완벽하게 피하거나 받아치면 상대가 느려진다
  record(dmg) {
    this.combo++; this.comboT = 1.8; this.comboDmg += dmg; this.total += dmg;
    this.best = Math.max(this.best, this.combo);
    this.log.push([this.time, dmg]);
  },
  dps() { // 최근 5초 평균
    while (this.log.length && this.time - this.log[0][0] > 5) this.log.shift();
    if (!this.log.length) return 0;
    return this.log.reduce((s, l) => s + l[1], 0) / Math.max(1, this.time - this.log[0][0]);
  },
  update(dt) {
    this.slow = Math.max(0, this.slow - dt);
    if ((this.comboT -= dt) <= 0) this.combo = this.comboDmg = 0;
    if (this.still && (this.still.t -= dt) <= 0) this.still = null;
    const slowed = this.slow > 0 ? dt * 0.22 : dt, pace = (o) => (this.still && this.still.by !== o ? 0 : this.online ? (o.lull > 0 ? dt * 0.22 : dt) : o.human ? dt : slowed);
    for (const h of this.heroes) { h.was = [h.x, h.y]; const k = h.jam > 0 ? 0 : pace(h); h.jam = Math.max(0, h.jam - dt); h.lull = Math.max(0, h.lull - dt); if (!k) continue; Sound.near = h.mine ? 1 : 0.4; h.update(k); }
    Sound.near = 1;
    for (const d of this.dummies) { const k = pace(d); if (k) d.update(k); }
    for (const list of [this.shots, this.zones]) for (let i = list.length - 1; i >= 0; i--) { const s = list[i]; Sound.near = s.owner.mine ? 1 : 0.4; const k = pace(s.owner); if (k && s.update(k)) list.splice(list.indexOf(s), 1); }
    Sound.near = 1;
    this.separate(); Arena.tick(slowed);
    for (const o of this.targets) Arena.settle(o);
    for (const h of this.heroes) h.edge(dt);
  },
  // 서로 겹치면 밀려난다. 돌진과 회피는 지나간다.
  separate() {
    for (const a of this.heroes) for (const b of this.targets) {
      if (a === b || !a.solid || !b.solid || (b.kit && a.slot > b.slot)) continue;
      const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy), k = Math.min(18 - d, 6);
      if (k <= 0) continue;
      const nx = d > 0.5 ? dx / d : 1, ny = d > 0.5 ? dy / d : 0, half = b.kit ? k / 2 : k;
      a.x += nx * half; a.y += ny * half;
      if (b.kit) { b.x -= nx * half; b.y -= ny * half; }
    }
  },
};

/* 때리는 범위는 바라보는 쪽 상자(앞으로 x0~x1, 양옆 w) 또는 원(r)이고, 그 안에 있는 상대만 맞는다. 맞은 상대의 목록을 돌려준다.
   at: 범위의 가운데를 몸이 아닌 다른 자리에 둘 때, dir: 바라보는 쪽 대신 쓸 방향, near: 이 거리 안에서 몸을 빼면 완벽 회피로 친다
   only: 이미 맞은 상대에게 뒤늦게 터지는 타격, skip: 이번에 이미 때린 상대, far: [거리, 배수] 그보다 멀리서 맞으면 더 아프다
   맞은 뒤의 일: chill 느려짐, venom 독, mute 스킬을 못 씀, 캐릭터마다 다른 것은 kit.onHit(맞은 상대, spec, 때린 쪽) */
function strike(p, spec) {
  const v = spec.dir || p.look, o = spec.at || p, high = (o.z || 0) + (o.lift || 0) + Arena.floor(o.x, o.y), hits = [];
  for (const f of World.targets) {
    if (f === p || !(f.exposed || (spec.only && f.state === 'held')) || (spec.only && !spec.only.includes(f)) || spec.skip?.includes(f)) continue;
    const gx = f.x - o.x, gy = f.y - o.y, dist = Math.hypot(gx, gy), along = gx * v.x + gy * v.y, across = Math.abs(gy * v.x - gx * v.y);
    const inside = spec.only || (Math.abs(f.z + (f.base || 0) - high) < 40 && (spec.r ? dist < spec.r + f.r : along > spec.x0 - f.r && along < spec.x1 + f.r && across < spec.w + f.r));
    if (inside && !spec.only && !Arena.sees(o, f)) continue; // 벽 너머로는 맞지 않는다
    if (!inside) { if (f.human && f.dodging && dist < (spec.near ?? 120) && along > 0) f.justDodge(p); continue; } // 공격이 나오는 순간 몸을 빼도 완벽 회피다
    const behind = p.kit.backstab && f.kit && !spec.only && !spec.r && f.look.x * v.x + f.look.y * v.y > 0.6; // 등 뒤를 노린 공격은 반드시 치명타
    const tip = spec.far && along > spec.far[0], ice = f.state === 'frozen' ? f.deep : 0; // 얼어 있는 상대를 치면 얼음이 깨지며 더 아프다
    const crit = behind || rand() < RULES.crit, dmg = Math.round(RULES.atk * (p.kit.power || 1) * (p.human ? 1 : World.level.power) * (spec.mult * (tip ? spec.far[1] : 1) * (crit ? 1.6 : 1) + ice) * (f.plate > World.time ? HEART.soft : 1) * rand(0.9, 1.1)); // plate: 용암 심장이 뛰고 있는 동안
    const push = spec.r && !spec.dir && dist > 1 ? { x: gx / dist, y: gy / dist } : v; // 원은 바깥으로, 상자는 바라보는 쪽으로 밀린다
    if (!f.hurt(dmg, push, spec.pull ? { ...spec, kb: -Math.max(0, along - 34) * 9 } : spec, p)) { if (f.warded === World.time) hits.blocked = true; continue; } // pull: 앞까지 끌어온다
    hits.push(f); p.kit.onHit?.(f, spec, p, tip, dmg);
    if (spec.mute && f.kit) { f.mute = Math.max(f.mute, spec.mute); FX.text('SILENCE', f.x, f.y, 84, '#9fe8ff'); }
    if (p.mine) World.record(dmg);
    p.mp = Math.min(RULES.mp, p.mp + (spec.gain ?? 3));
    const big = spec.big || crit || tip || ice > 0, hx = f.x - push.x * 4, hy = f.y - push.y * 4 + 1, hz = 26 + Math.max(0, f.z) + rand(-7, 7), dir = Cam.toView(push).x < 0 ? -1 : 1;
    if (behind) { FX.text('BACKSTAB', f.x, f.y, 88, COLOR.ember); p.kit.mark?.(f, v); }
    if (p.kit.hitFx) p.kit.hitFx(f, hx, hy, hz, push, big, spec);
    else if (!spec.soft) FX.sprite(big ? burstOf(p.kit) : pick(Art.bursts), hx, hy, { up: hz, dir, dur: big ? 0.2 : 0.12 }); // soft: 연달아 치는 기술이 캐릭터를 가리지 않게
    if (crit || !p.kit.hitFx) FX.play(crit ? 'crit' : p.kit.hit, hx, hy, { up: hz - 18, dir });
    FX.sparks(hx, hy, hz, push, big ? 16 : spec.soft ? 4 : 9, p.kit.sparks, big ? 1.3 : 1);
    FX.light(f.x, f.y, big ? 130 : 90, p.kit.glow || (big ? COLOR.crimson : COLOR.violet), 0.16);
    FX.text(dmg, f.x, f.y, 56 + Math.max(0, f.z), f.mine ? COLOR.ember : crit ? COLOR.gold : COLOR.white, crit || f.mine ? 2 : 1);
  }
  if (hits.length) {
    p.landed = World.time;
    const near = p.mine || hits.some((f) => f.mine); if (near) { FX.shake = Math.max(FX.shake, spec.shake ?? 2); Sound.near = 1; }
    if (near || World.online) World.hitStop(spec.stop ?? 0.055, spec.at ? hits : [p, ...hits]); // 떨어져서 맞힌 공격은 맞은 쪽만 멈칫한다
    p.kit.hitSound(spec.big);
  }
  return hits;
}

const burstOf = (kit) => (kit.glow ? (kit.burst ||= bakeBurst(34, 12, [COLOR.white, kit.sparks[0], kit.sparks[3]], 6)) : Art.bigBurst); // 크게 맞았을 때의 불꽃은 때린 캐릭터의 색을 띤다

class Actor {
  constructor(x, y) { Object.assign(this, { x, y, z: 0, vx: 0, vy: 0, vz: 0, dir: 1, white: 0, r: 10, human: false, jam: 0, lull: 0 }); } // jam: 멈칫하는 시간, lull: 느려진 시간(온라인)
  get mine() { return this === World.player; } // 이 화면의 사람이 조종하는 캐릭터. human 은 누구든 사람이 조종하는 캐릭터
}

// 사람이 조종하는 자리. 화면의 방향을 바닥의 방향으로 바꿔 준다.
class Human {
  constructor() { Object.assign(this, { person: true, mv: { x: 0, y: 0, on: false }, run: false, want: null, wantT: 0 }); }
  update(dt) {
    const m = Input.move();
    this.mv = { ...Cam.toWorld(m.x, m.y), on: m.on }; this.run = Input.held.has('run');
    // 이동 입력이 가리키는 방향. 대각선으로 가다가 두 키를 조금 어긋나게 떼어도 대각선이 유지된다.
    const to = m.on ? dirOf(m) : null, w = this.want;
    this.wantT = to === w ? 0 : this.wantT + dt;
    if (!to || !w || !(w.x && w.y) || w.x * to.x + w.y * to.y < 0.7 || this.wantT > 0.07) { this.want = to; this.wantT = 0; }
  }
  get facing() { return this.want && Cam.toWorld(this.want.x, this.want.y); }
  take(a, t) { return Input.take(a, t); }
  held(a) { return Input.held.has(a); }
  // 공격 방향: 마우스로 누르면 커서 쪽, 아니면 누르고 있는 이동 방향, 둘 다 없으면 보고 있는 쪽. 상대의 위치는 보지 않는다.
  aim(h, basic) {
    if ((basic || Input.mouse) && Input.aim) {
      const p = Cam.project(h.x, h.y, h.z), d = dirOf({ x: Input.aim.x / View.unit - p.x, y: (Input.aim.y / View.unit - (p.y - 24)) / Cam.sp });
      return Cam.toWorld(d.x, d.y);
    }
    return this.facing;
  }
}

/* 상태: free 마음대로 움직임, held 붙잡힘, frozen 얼어붙음, hurt 움찔, tumble 날아감, down 누움, getup 일어남, fall 벼랑 아래로, gone 다시 나오기 전, drop 다시 나옴, out 탈락, win 승리 */
class Hero extends Actor {
  constructor(kit, slot, ctl, spawn) {
    super(spawn[0], spawn[1]);
    Object.assign(this, { kit, slot, ctl, human: !!ctl.person, hp: kit.hp || RULES.hp, mp: 60, lives: kit.lives || World.lives, r: kit.r || 10, kos: 0, place: 0, tone: slot ? SLOTS[slot] : 'base', lag: 1 });
    Object.assign(this, { state: 'free', st: 0, stun: 0, act: null, name: '', t: 0, cue: 0, step: 0, stepT: 0, stride: 0, dodgeCd: 0, tired: 0, safe: 0, ghostT: 0, soak: 0, perch: kit.perch ? kit.perch(World.lives) : 0, turn: 1, from: { x: this.x, y: this.y }, air: false, airUsed: false, cd: { skill1: 0, skill2: 0, skill3: 0, ult: 0 }, chill: 0, venom: 0, venomT: 0, venomBy: null, drag: 0, mute: 0, slick: 0, thaw: 0, deep: 0, tags: {}, more: null, ward: null, warded: -9, grip: null, bend: null, tell: null, juggle: 0, by: null, byT: 0, landed: -9, bar: 0, pose: '' });
    this.base = Arena.floor(this.x, this.y); this.turnTo(this.hub());
    this.show('idle', 0); kit.born?.(this);
  }
  get max() { return this.kit.hp || RULES.hp; } // 체력, 목숨, 피해의 배수(power), 밀려나는 정도(heft)는 캐릭터 파일에 적으면 그것을 따른다
  get dead() { return ['gone', 'out', 'fall'].includes(this.state); }
  get exposed() { return ['free', 'hurt', 'tumble', 'frozen', 'bound'].includes(this.state) && this.z > -5 && this.juggle < 14; }
  get solid() { return (this.state === 'free' || this.state === 'hurt') && !this.act?.pass && this.z < 30; }
  get dodging() { return this.name === 'dodge' && this.act && this.safe > 0; }
  get running() { return !this.act && this.ctl.run && this.ctl.mv.on; }

  to(state) { this.state = state; this.st = 0; }
  hub() { const [x, y] = Arena.map.center || [0, 0], d = Math.hypot(x - this.x, y - this.y) || 1; return { x: (x - this.x) / d, y: (y - this.y) / d }; } // 맵의 가운데 쪽
  // 바라보는 방향은 늘 화면의 여덟 방향 가운데 하나다.
  turnTo(v) { if (!v) return; this.look = eight(v); this.aspect(); }
  aspect() { const d = (this.face = dirOf(Cam.toView(this.look))); if (d.dir) this.dir = d.dir; } // 화면에서 어느 쪽 모습이 보이는지
  show(kind, k = 0) { this.bend = null; this.pose = this.kit.pose(kind, this, k); this.turn = 1; }

  push(v) { this.vx = this.look.x * v; this.vy = this.look.y * v; } // 바라보는 쪽으로 내딛는다
  ahead(n) { return { x: this.x + this.look.x * n, y: this.y + this.look.y * n }; }
  gone() { return groundDist(this, this.from); } // 돌진으로 실제 나아간 거리
  jolt(n) { if (this.mine || n > 6) FX.shake = Math.max(FX.shake, n); }
  // fx: 몸에 붙어 따라다니는 이펙트, burst: 그 자리에 남는 이펙트. 뒤쪽으로 나가는 것은 캐릭터 뒤에 그린다.
  fx(name, ahead, o, v = this.look) { FX.aim(name, { x: 0, y: 0, dir: this.dir }, v, ahead, { follow: this, layer: Cam.toView(v).y < -0.1 ? this : 'over', ...o }); }
  burst(name, ahead, o) { FX.aim(name, this, this.look, ahead, { layer: Cam.toView(this.look).y < -0.1 ? this : 'over', ...o }); }
  hitFront(spec) { const at = this.ahead(34); FX.light(at.x, at.y, 96, this.kit.glow || COLOR.violet, 0.18, 0.25); return strike(this, spec); }

  start(name) { this.act = this.kit.actions[name]; this.name = name; this.t = 0; this.cue = 0; this.turn = 1; this.tell = null; this.from = { x: this.x, y: this.y }; if (name === 'ult' && this.mine && Game.mode === 'play') Cutin.show(this.kit); }
  stopAct() { this.act = null; this.name = ''; this.turn = 1; }

  tryActions() {
    const { ctl } = this, a = this.act, isAtk = a && this.name.startsWith('atk');
    if (this.air) { // 공중에서는 공격 한 번과 회피. 회피에 이어 공격할 수도, 공격하다 회피할 수도 있다
      if (this.dodgeCd <= 0 && (!a || this.name === 'airAtk') && ctl.take('dodge')) { this.slip(); return; }
      if ((!a || (this.name === 'dodge' && this.t > a.chain)) && !this.airUsed && this.tired <= 0 && ctl.take('attack', 0.2)) { this.airUsed = true; this.turnTo(ctl.aim(this, true)); this.start('airAtk'); }
      return;
    }
    if ((!a || this.t > a.chain) && ctl.take('jump')) {
      this.stopAct(); this.air = true; this.airUsed = false; this.vz = 290;
      FX.dust(this.x, this.y, 2); Sound.jump();
      return;
    }
    if (this.dodgeCd <= 0 && (!a || isAtk || (this.name !== 'dodge' && this.t > a.chain)) && ctl.take('dodge')) { this.slip(); return; }
    for (const s of SKILL_KEYS) {
      if (!(!a || isAtk || this.t > a.chain) || !ctl.take(s)) continue;
      const def = this.kit.skills[s], more = this.more?.name === s ? this.more : null; if (!def) continue;
      if (this.mute > 0) { if (this.mine) { Sound.empty(); FX.text('SILENCE', this.x, this.y, 64, COLOR.silver); } continue; }
      if (more) { this.more = null; this.turnTo(ctl.aim(this, false)); this.vx = this.vy = 0; this.start(more.act); this.step = 0; return; } // 같은 스킬을 이어서 한 번 더
      if (this.cd[s] > 0 || this.mp < def.mp) { if (this.mine) { Sound.empty(); FX.text(this.cd[s] > 0 ? 'WAIT' : 'NO MP', this.x, this.y, 64, COLOR.silver); } continue; }
      this.mp -= def.mp; this.cd[s] = def.cd;
      this.turnTo(ctl.aim(this, false)); this.vx = this.vy = 0; this.start(s); this.step = 0;
      return;
    }
    if ((!a || (this.t >= a.chain && !a.calm)) && this.tired <= 0 && (ctl.take('attack', 0.3) || ctl.held('attack'))) {
      this.turnTo(ctl.aim(this, true));
      this.step = (isAtk || this.stepT > 0) && this.step < 4 ? this.step + 1 : 1;
      this.start('atk' + this.step);
    }
  }

  // 회피. 공중에서는 잠깐 떠 있는 채로 더 멀리 나아간다
  slip() {
    const { ctl } = this; this.turnTo(ctl.facing);
    const { x, y } = ctl.mv.on ? ctl.mv : this.look, l = Math.hypot(x, y) || 1;
    this.start('dodge');
    this.vx = (x / l) * 520; this.vy = (y / l) * 520; this.dodgeCd = RULES.dodge; this.safe = 0.26; this.ghostT = 0;
    if (this.air) this.vz = Math.max(0, this.vz) * 0.7; else FX.dust(this.x, this.y, 2);
    FX.play(this.kit.dash, this.x, this.y, { layer: 'under', up: this.air ? this.z : 0 });
    Sound.dodge();
  }

  update(dt) {
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    if (this.more && (this.more.t -= dt) <= 0) { const m = this.more; this.more = null; m.end?.(this); }
    this.tired = this.name === 'atk4' ? RULES.breath : this.tired - dt; // 마지막 타가 끝난 때부터 센다
    this.dodgeCd -= dt; this.safe -= dt; this.stepT -= dt; this.st += dt; this.bar -= dt; this.byT -= dt;
    this.white = Math.max(0, this.white - dt);
    this.lag = Math.max(this.hp / this.max, this.lag - dt * 0.35);
    if (this.state !== 'out') this.mp = Math.min(RULES.mp, this.mp + dt * 3);
    this.ctl.update(dt, this);
    this.ail(dt);
    this['in_' + this.state](dt);
  }
  // 걸린 상태: chill 느려짐, venom 독
  ail(dt) {
    if (this.dead || this.state === 'drop') { this.chill = this.venom = this.drag = this.mute = 0; this.tags = {}; if (this.more) { this.more.end?.(this); this.more = null; } return; }
    this.drag -= dt; this.slick -= dt; this.thaw -= dt; fadeTags(this, dt);
    if (this.mute > 0 && (this.mute -= dt) > 0 && !(this.jamT > World.time)) { this.jamT = World.time + Art.fx.nix_jam.dur; FX.play('nix_jam', 0, 1, { follow: this }); }
    const mark = (color, n) => { if (rand() < dt * n) FX.parts.push({ x: this.x + rand(-9, 9), y: this.y + rand(-4, 5), z: this.z + rand(6, 46), vx: 0, vy: 0, vz: rand(6, 26), g: 0, life: rand(0.3, 0.6), t: 0, color, size: pick([1, 1, 2]) }); };
    if (this.chill > 0) { this.chill -= dt; mark(pick(['#d4f2ff', '#88d0ff', '#ffffff']), 26); }
    if (this.venom > 0) {
      this.venom -= dt; mark(pick(['#8adf4a', '#d8fa94', '#3f9e36']), 26);
      if ((this.venomT -= dt) <= 0) { this.venomT = 0.6; if (this.hp > 2) { this.hp = Math.max(1, this.hp - 2); this.bar = Math.max(this.bar, 1.2); FX.text(2, this.x, this.y, 52 + this.z, '#8adf4a', 1, 0.6); } // 독만으로는 쓰러지지 않는다
        for (const f of World.heroes) if (f !== this && f !== this.venomBy && f.exposed && f.venom <= 0 && groundDist(f, this) < 40) { f.venom = Math.min(3, this.venom); f.venomBy = this.venomBy; f.venomT = 0.6; FX.sparks(f.x, f.y, 24, { x: f.x - this.x, y: f.y - this.y }, 8, ['#8adf4a', '#d8fa94'], 0.5); } } // 가까이 있으면 옮는다
    }
  }

  slide(dt, friction) {
    if (Arena.map.slip && this.z <= 0) friction *= 1 - Arena.map.slip * 0.8; // 얼음 바닥에서는 오래 미끄러진다
    const k = Math.exp(-friction * dt);
    this.x += this.vx * dt; this.y += this.vy * dt; this.vx *= k; this.vy *= k;
    if (this.z > -5) Arena.collide(this, this.state === 'tumble');
  }

  in_free(dt) {
    if (this.st > 0.9) this.juggle = 0;
    if (!this.act && !this.air && this.z > 0) { this.air = this.airUsed = true; this.vz = Math.min(this.vz, 0); } // 공중에서 기술이 끝나면 그대로 내려온다
    this.tryActions();
    if (this.air) this.fly(dt);
    if (this.state !== 'free') return;
    if (this.act) this.runAction(dt); else if (this.tell) this.windUp(dt); else this.locomotion(dt);
    this.slide(dt, this.air && this.name === 'dodge' ? 4.5 : this.act || this.tell ? 9 : 0);
  }

  runAction(dt) {
    const a = this.act;
    this.t += dt;
    while (this.cue < a.cues.length && this.t >= a.cues[this.cue][0]) { a.cues[this.cue++][1](this); if (this.act !== a) return; }
    this.turn = 1; this.bend = null; this.pose = this.kit.frame(a, this);
    if (a.steer && this.t > a.steer[0] && this.t < a.steer[1]) { const { mv } = this.ctl, k = 1 - Math.exp(-dt * 10); this.vx = lerp(this.vx, mv.x * a.steer[2], k); this.vy = lerp(this.vy, mv.y * a.steer[2], k); } // steer: [시작, 끝, 속력] 기술을 쓰면서 움직인다
    if (a.safe) this.safe = Math.max(this.safe, 0.05);
    a.each?.(this, dt); if (this.act !== a) return; // each: 기술을 쓰는 동안 매 순간 할 일
    const gliding = a.glide && this.t > a.glide[0] && this.t <= a.glide[1];
    const blocked = gliding && a.halt && World.targets.some((f) => { const dx = f.x - this.x, dy = f.y - this.y, far = dx * this.look.x + dy * this.look.y; return f !== this && f.exposed && far > -4 && far < 30 && Math.abs(dy * this.look.x - dx * this.look.y) < 22; });
    if (gliding && !blocked) { const k = (a.glide[2] * dt) / (a.glide[1] - a.glide[0]); this.x += this.look.x * k; this.y += this.look.y * k; }
    if (((this.name === 'dodge' && this.t < 0.22) || gliding) && (this.ghostT -= dt) <= 0) { this.ghostT = 0.033; FX.ghost(this, this.kit.trail?.(this.name) || 'ghost', this.pose); }
    if (this.t >= a.dur || (this.ctl.mv.on && this.t >= a.free)) { this.stepT = this.name.startsWith('atk') ? RULES.breath : Math.max(this.stepT, 0.3); this.stopAct(); } // 세 번만 치고 잠깐 멈춰도 콤보는 이어진다
  }

  // 봇의 공격 예고. 붉은 범위가 다 차면 공격이 나온다.
  windUp(dt) {
    const w = this.tell;
    w.t += dt; this.show('tell', clamp(w.t / 0.2, 0, 1));
    if (w.t < w.dur * 0.5) this.turnTo(this.ctl.facing);
    if (w.t >= w.dur) { this.tell = null; this.ctl.press(w.name); }
  }

  // 점프: 올라갔다가 내려오고, 닿으면 먼지를 일으킨다. 바닥이 없으면 그대로 떨어진다.
  fly(dt) {
    const hang = this.name === 'dodge' && this.t < 0.2; if (!hang) this.vz -= 900 * Arena.pull * dt; this.z += this.vz * (hang ? 0.3 : 1) * dt; // 공중에서 회피하는 동안은 떨어지지 않는다
    if (this.z > 0) return;
    this.air = false; const land = this.act?.land; if (this.name === 'airAtk') { this.padT = World.time + 0.6; this.stopAct(); } // 공격하며 내려온 발판은 잠시 튀기지 않는다. 바로 튀면 공중 공격을 끝없이 이어 칠 수 있다
    if (Arena.edge(this.x, this.y) < -3) { this.fallOff(); return; }
    this.z = this.vz = 0; if (land) this.start(land); // land: 공중 공격으로 내려서는 순간 이어지는 기술
    FX.play('land', this.x, this.y, { layer: 'under' }); Sound.land();
  }

  locomotion(dt) {
    const { mv } = this.ctl, fast = this.running, speed = (fast ? 205 : 118) * (this.chill > 0 || this.drag > 0 ? 0.55 : this.slick > 0 ? 1.35 : 1), k = 1 - Math.exp(-dt * (this.air ? 5 : (mv.on ? 14 : 18) * (1 - (Arena.map.slip || 0))));
    this.vx = lerp(this.vx, mv.x * speed, k); this.vy = lerp(this.vy, mv.y * speed, k);
    this.turnTo(this.ctl.facing);
    if (this.air) { this.show(this.vz > 0 ? 'rise' : 'fall', clamp(Math.abs(this.vz) / 200, 0, 1)); return; }
    if (!mv.on) { this.stride = 0; this.show('idle', World.time + this.slot * 0.4); return; }
    const before = this.stride | 0;
    this.stride += dt * this.kit.cadence[fast ? 1 : 0]; // stride 1 이 한 걸음
    this.show(fast ? 'run' : 'walk', this.stride);
    if (fast && (this.stride | 0) !== before) FX.dust(this.x - this.look.x * 12, this.y - this.look.y * 9);
  }

  // 공격이 나오는 순간에 회피 중이었다면 상대들이 잠시 느려지고 마나를 얻는다.
  justDodge(by) {
    if (!this.dodging || World.slow > 0 || this.justT > World.time) return;
    World.lag(0.9, by); this.justT = World.time + (World.online ? 0.9 : 0); this.mp = Math.min(RULES.mp, this.mp + 20); this.dodgeCd = 0;
    FX.text('JUST', this.x, this.y, 62, COLOR.moon, 2, 0.9); FX.play('clock', this.x, this.y + 14, { layer: 'under' }); FX.light(this.x, this.y, 170, COLOR.moon, 0.6, 0.3); if (this.mine) FX.darken(0.6);
    Sound.just();
  }

  // 맞았으면 true. 크게 맞거나 기본 공격을 여러 번 이어 맞으면 날아가 눕고, 누워 있는 동안은 맞지 않는다.
  hurt(dmg, v, spec, from) {
    if (this.safe > 0) { if (this.human) this.justDodge(from); return false; }
    if (from && this.act?.parry && this.t > this.act.parry[0] && this.t < this.act.parry[1] && from !== this) { this.act.parried(this, from); return false; } // 받아치기
    if (this.shielded(from, spec)) return false;
    const ice = this.state === 'frozen'; if (ice) this.melt(true);
    const stout = this.plate > World.time; if (stout) this.soak += Math.min(this.hp, dmg); // 용암 심장: 잃은 체력을 세어 둔다
    this.hp = Math.max(0, this.hp - dmg); this.white = 0.07; this.bar = 3; this.by = from; this.byT = 5;
    if (this.state === 'bound' && this.hp > 0) { this.juggle++; this.ache(spec, from); return true; } // 묶여 있으면 맞아도 밀려나지 않는다
    if ((stout || this.act?.hard) && this.hp > 0 && !spec.launch && !spec.big && !(spec.kb < 0)) { this.ache(spec, from); return true; } // hard: 이 기술을 쓰는 동안에는 가벼운 공격에 움찔하지 않는다
    this.stopAct(); this.tell = this.grip = null; this.step = 0; this.air = false;
    if (spec.gain === undefined || spec.gain) this.juggle++;
    const k = ice && !(spec.kb < 0) ? Math.max(200, (spec.kb || 0) * 1.4) : spec.kb || 60, launched = spec.launch || ice || this.hp <= 0 || this.juggle >= 7 || this.z > 0 || this.state === 'tumble';
    const heft = (this.kit.heft || 1) * (stout ? 0.35 : 1), lift = (1 + heft) / 2; this.vx = v.x * k * heft; this.vy = v.y * k * heft; // heft: 무거운 캐릭터는 덜 밀리고 덜 뜬다
    if (k > 0) this.turnTo({ x: -v.x, y: -v.y }); // 때린 쪽을 보며 뒤로 밀린다
    if (launched) { this.vz = Math.max((spec.launch || 0) * lift, this.hp <= 0 ? 170 : 90 * lift); if (this.hp <= 0) { this.vx *= 1.3; this.vy *= 1.3; } this.to('tumble'); }
    else { this.stun = spec.stun ?? (spec.big ? 0.5 : 0.32); this.to('hurt'); }
    this.ache(spec, from); return true;
  }
  // 맞은 뒤에 남는 것
  ache(spec, from) {
    if (spec.chill) this.chill = Math.max(this.chill, spec.chill);
    if (spec.venom) { this.venom = Math.max(this.venom, spec.venom); this.venomT = Math.min(this.venomT, 0.6); this.venomBy = from; }
    if (this.mine) { World.combo = World.comboDmg = 0; FX.shake = Math.max(FX.shake, 5); Sound.near = 1; Sound.hurt(); }
  }
  // 몸을 지키는 것(ward: cover 를 가진 Zone)이 대신 맞았으면 true
  shielded(from, spec) { if (!from || from === this || !World.zones.includes(this.ward) || !this.ward.cover(this, from, spec)) return false; this.warded = World.time; return true; }
  in_hurt(dt) { this.slide(dt, 9); if (this.st >= this.stun) { this.to('free'); return; } this.show('hurt', clamp(this.st / this.stun, 0, 1)); }

  // 상대를 움찔하게 하지 않고 체력만 깎는다. 이것만으로는 쓰러지지 않는다
  sting(f, mult, color) {
    if (f.dead || f.safe > 0) return 0; const n = Math.max(1, Math.round(RULES.atk * (this.kit.power || 1) * (this.human ? 1 : World.level.power) * mult)); f.hp = Math.max(1, f.hp - n); f.bar = Math.max(f.bar, 1.5);
    if (f.kit) { f.by = this; f.byT = 5; } if (this.mine) World.record(n); FX.text(n, f.x, f.y, 52 + Math.max(0, f.z), color, 1, 0.6); return n;
  }
  heal(n) { const was = this.hp; this.hp = Math.min(this.max, this.hp + Math.round(n)); if (this.hp > was) FX.text('+' + (this.hp - was), this.x, this.y, 60 + Math.max(0, this.z), '#7dffb0', 1, 0.8); }

  // 붙잡힘: move(자신, 0~1, 지난 시간)가 자리를 정하고, 다 되면 done(자신)이 놓아준다
  hold(by, dur, move, done) {
    if (!this.exposed || this.safe > 0) { if (this.human) this.justDodge(by); return false; }
    if (this.state === 'bound' || this.shielded(by)) return false; // 사슬에 묶여 있으면 끌려가지 않는다
    this.stopAct(); this.tell = null; this.air = false; this.vx = this.vy = this.vz = 0; this.by = by; this.byT = 5; this.grip = { by, dur, move, done, t: 0 }; this.to('held'); return true;
  }
  in_held(dt) { this.show('tumble', clamp(0.4 + Math.sin(this.st * 9) * 0.25, 0, 1)); gripped(this, dt); }
  throwOff(vx, vy, vz) { const k = this.kit.heft || 1; this.grip = null; this.vx = vx * k; this.vy = vy * k; this.vz = vz; this.z = Math.max(1, this.z); this.to('tumble'); }

  // 묶임: t 초 동안 그 자리에서 움직이지 못한다. 그동안 맞아도 밀려나지 않고, 풀리면 잠깐 맞지 않는다
  tie(by, t) {
    if (this.safe > 0) { if (this.human) this.justDodge(by); return false; }
    if (!this.exposed || this.hp <= 0 || Arena.edge(this.x, this.y) < 0 || this.shielded(by)) return false;
    this.stopAct(); this.tell = null; this.air = false; this.vx = this.vy = this.vz = 0; this.by = by; this.byT = 5; this.stun = t; this.peg = { x: this.x, y: this.y }; this.to('bound'); return true;
  }
  loose() { if (this.state !== 'bound') return; this.to('free'); this.juggle = 0; this.safe = 0.5; }
  in_bound(dt) {
    this.x = this.peg.x; this.y = this.peg.y; this.z = Math.max(0, this.z - 420 * dt); this.show('hurt', 0.25); this.bend = { lean: Math.sin(this.st * 19) * 2.4 * (0.4 + 0.6 * Math.max(0, Math.sin(this.st * 3.4))), drop: 3, x: 0, up: 0 };
    if (this.st >= this.stun) this.loose();
  }

  // 얼어붙음: t 초 동안 움직이지 못한다. deep 은 그동안 맞으면 더해지는 피해의 배수
  freeze(by, t, deep = 1.5) {
    if (!this.exposed || this.safe > 0 || this.thaw > 0 || this.state === 'frozen' || this.shielded(by)) return false;
    this.stopAct(); this.tell = null; this.air = false; this.vx = this.vy = this.vz = 0; this.by = by; this.byT = 5; this.stun = t; this.deep = deep; this.tags = {}; this.show('hurt', 0.2); this.to('frozen');
    FX.light(this.x, this.y, 130, '#88d0ff', 0.4, 0.5); Sound.ice(); return true;
  }
  melt(hit) { this.thaw = 3.5; this.deep = 0; FX.play('frost_shatter', this.x, this.y, { dir: this.dir, up: this.z, dur: hit ? 0.6 : 0.4 }); Sound.crackle(); }
  in_frozen(dt) {
    this.slide(dt, 5); if (this.z > 0) { this.vz -= 900 * Arena.pull * dt; this.z = Math.max(0, this.z + this.vz * dt); }
    if (this.st >= this.stun) { this.melt(false); this.to('free'); }
  }

  in_tumble(dt) {
    this.vz -= 620 * Arena.pull * dt; this.z += this.vz * dt; this.slide(dt, this.z > 0 ? 1.1 : 6);
    this.show('tumble', clamp(0.5 - this.vz / 260, 0, 1));
    if (this.z > 0) return;
    if (Arena.edge(this.x, this.y) < -3) { this.fallOff(); return; }
    this.z = this.vz = 0; this.to('down'); this.show('down'); FX.dust(this.x, this.y, 3); Sound.land();
  }
  in_down(dt) {
    this.slide(dt, 7); this.show('down');
    if (this.hp <= 0) { if (this.st > 1) { FX.play('smoke', this.x, this.y, { layer: 'over' }); FX.light(this.x, this.y, 150, COLOR.crimson, 0.4, 0.4); this.lose(); } }
    else if (this.st > 0.42) this.to('getup');
  }
  in_getup(dt) {
    this.slide(dt, 9); this.show('getup', clamp(this.st / 0.42, 0, 1));
    if (this.st > 0.42) { this.safe = 0.35; this.juggle = 0; this.to('free'); }
  }

  /* ---- 낭떠러지 ---- */
  // 걷기, 달리기, 회피, 점프, 스킬 모두 가장자리를 넘으면 떨어진다. 평타를 칠 때만 가장자리에서 멈춘다.
  // 봇은 걷다가 떨어지지는 않지만, 스킬을 잘못 쓰거나 바람에 밀리면(blown) 떨어진다
  get careful() { return this.state === 'getup' || this.state === 'win' || (this.state === 'free' && !this.air && (this.act ? this.name.startsWith('atk') : !this.human && !(this.blown > World.time))); }
  edge(dt) {
    if (this.z > 0 || ['fall', 'gone', 'out', 'drop', 'held'].includes(this.state)) return;
    const e = Arena.edge(this.x, this.y);
    if (this.careful && e > -20) { if (e < 4) Arena.keepIn(this, 4); return; }
    if (e >= -3) return;
    const [x, y] = this.was || [this.x, this.y], go = Math.hypot(this.x - x, this.y - y) / dt; // 돌진하던 기세는 떨어질 때도 이어진다
    if (go > Math.hypot(this.vx, this.vy)) { this.vx = (this.x - x) / dt; this.vy = (this.y - y) / dt; }
    this.fallOff();
  }
  fallOff() {
    this.stopAct(); this.tell = null; this.air = false; this.to('fall'); this.vz = Math.min(this.vz, -30); this.z += this.base || 0; this.base = 0;
    const k = Math.min(1, 170 / (Math.hypot(this.vx, this.vy) || 1)); this.vx *= k; this.vy *= k;
    Arena.keepOut(this, 9);
    if (!this.perch) FX.text('RING OUT', this.x, this.y, 30, this.slot ? SLOTS[this.slot] : COLOR.ember, 2, 1.2);
    Sound.near = this.mine ? 1 : 0.7; Sound.fall();
  }
  in_fall(dt) {
    this.vz -= 620 * Arena.pull * dt; this.z += this.vz * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.vx *= Math.exp(-1.5 * dt); this.vy *= Math.exp(-1.5 * dt);
    Arena.keepOut(this, 9); this.show('flail', this.st);
    if (this.perch > 0 && this.z < -70) { this.perch--; this.kit.climb(this); return; } // 떨어지다가 되돌아온다
    const sea = Arena.map.sea; if (sea && this.z < sea.z) { sea.hit(this); this.lose(); } else if (this.z < -520) this.lose();
  }

  lose() {
    this.hp = 0;
    if (this.byT > 0 && this.by && this.by !== this) this.by.kos++;
    if (!World.training) this.lives--;
    this.to(this.lives > 0 ? 'gone' : 'out');
    if (this.state === 'out') Game.fighterOut(this);
  }
  in_gone() { if (this.st > 1.1) this.revive(); }
  in_drop() {
    this.show('idle', World.time); this.z = 0;
    if (this.st > 0.45) { this.to('free'); this.safe = 1.8; }
  }
  revive() {
    const others = World.heroes.filter((h) => h !== this && !h.dead), room = (s) => Math.min(999, ...others.map((h) => Math.hypot(h.x - s[0], h.y - s[1])));
    const spot = [...Arena.map.spawns].sort((a, b) => room(b) - room(a))[0];
    Object.assign(this, { x: spot[0], y: spot[1], z: 0, base: Arena.floor(...spot), vx: 0, vy: 0, vz: 0, hp: this.max, lag: 1, mp: Math.max(40, this.mp), juggle: 0, chill: 0, venom: 0, grip: null, by: null, safe: 0, white: 0 });
    this.turnTo(this.hub()); this.to('drop');
    FX.play('drop', this.x, this.y + 1); FX.play('ring', this.x, this.y + 1, { layer: 'ground' }); FX.light(this.x, this.y, 180, COLOR.moon, 0.6, 0.5); Sound.just();
  }
  in_out() {}
  in_win(dt) { this.slide(dt, 9); this.face = DIRS[2]; this.show('win', clamp(this.st / 0.6, 0, 1)); }

  draw(g) {
    if (this.state === 'gone' || this.state === 'out' || (this.state === 'drop' && this.st < 0.25)) return;
    if (this.state === 'free' && this.safe > 0 && !this.act && !(this.calm > World.time) && ((World.time * 24) | 0) & 1) return;
    if (this.act?.hide?.(this)) return; // hide: 땅속에 들어가 있는 동안
    const p = Cam.project(this.x, this.y, this.z), blink = this.tell && ((this.tell.t * 16) | 0) & 1;
    drawFrame(g, this.kit, this.white > 0 ? 'flash' : blink ? '#ff2a48' : this.tone, this.pose, p.x, p.y, this.dir * this.turn, { bend: this.bend, roll: this.act?.tumble?.(this) || 0, alpha: this.z < -260 ? clamp(1 - (-this.z - 260) / 240, 0, 1) : 1 });
    this.kit.veil?.(g, this, p); // veil: 몸 위에 덧그리는 것
    if (this.state === 'frozen') iceBlock(g, this, p);
  }
}

// 붙잡힌 상대를 붙잡은 쪽이 정한 자리로 옮긴다
function gripped(f, dt) {
  const q = f.grip; if (!q) { f.throwOff(0, 0, 0); return; }
  q.t += dt; q.move(f, Math.min(1, q.t / q.dur), q.t);
  if (f.grip !== q || q.t < q.dur) return;
  f.grip = null; q.done?.(f); if (f.state === 'held') f.throwOff(0, 0, 0);
}
function iceBlock(g, f, p) { const l = Art.fx.frost_block.faces.S; drawPart(g, l[Math.min(4, (f.st * 26) | 0)], snap(p.x), snap(p.y) + 1); }
// 상대에게 쌓이는 표시. Zero의 칼금, Frost의 냉기. 다 사라질 때까지의 시간은 새로 쌓일 때마다 다시 찬다
function tag(f, kind, n, max, life, by) { const q = (f.tags[kind] ||= { n: 0 }); q.n = Math.min(max, q.n + n); q.t = life; q.by = by; return q.n; }
function fadeTags(f, dt) { for (const k in f.tags) if ((f.tags[k].t -= dt) <= 0) delete f.tags[k]; }

/* 날아가는 것: 총알, 카드, 검기.
   v 방향, speed 속력, life 날아가는 시간, r 맞는 반지름, fx 그림, up 떠 있는 높이, pierce 맞혀도 계속 간다, again 같은 상대를 다시 맞힐 때까지의 시간
   back 절반쯤 가서 돌아온다, stay [시작, 끝] 그동안 제자리에 머문다, bounce 가장자리와 기둥에서 튕기는 횟수, each(shot, dt) 매 순간 할 일, orbit { r, a, w } 몸 둘레를 돈다, end(shot, hit) 사라질 때 할 일, trail 지나간 자리에 남길 도트의 색 */
class Shot {
  constructor(owner, o) {
    Object.assign(this, { owner, x: owner.x, y: owner.y, z: Math.max(0, owner.z), t: 0, r: 8, up: 24, side: 0, ahead: 14, hit: [], hitT: 0, trailT: 0 }, o);
    this.at0 = this.z; this.lift = 0; this.base = Arena.floor(owner.x, owner.y); this.x += this.v.x * this.ahead - this.v.y * this.side; this.y += this.v.y * this.ahead + this.v.x * this.side;
    this.seed = rand();
  }
  update(dt) {
    const o = this.owner;
    this.t += dt;
    if (this.orbit) {
      const q = this.orbit, R = q.r * easeOut(clamp(this.t / 0.3, 0, 1)); q.a += q.w * dt;
      if (o.dead) return true;
      this.v = { x: -Math.sin(q.a) * Math.sign(q.w), y: Math.cos(q.a) * Math.sign(q.w) }; this.x = o.x + Math.cos(q.a) * R; this.y = o.y + Math.sin(q.a) * R; this.z = o.z;
    } else {
      if (this.back && this.t > (this.stay ? this.stay[1] : this.life * 0.45)) { // 손으로 돌아온다
        if (!this.home) { this.home = true; this.hit = []; }
        const dx = o.x - this.x, dy = o.y - this.y, d = Math.hypot(dx, dy) || 1, k = 1 - Math.exp(-dt * 7);
        if (d < 16) return true;
        this.v = { x: lerp(this.v.x, dx / d, k), y: lerp(this.v.y, dy / d, k) };
      }
      if (!(this.stay && this.t > this.stay[0] && this.t < this.stay[1])) { this.x += this.v.x * this.speed * dt; this.y += this.v.y * this.speed * dt; }
      if (this.bounce > 0) this.ricochet();
      this.z = this.at0 * clamp(1 - this.t / 0.22, 0, 1); // 공중에서 쏘면 바닥 쪽으로 내려간다
    }
    const g = Arena.floor(this.x, this.y); this.lift += this.base - g; this.base = g; this.lift = Math.abs(this.lift) < dt * 90 ? 0 : this.lift - Math.sign(this.lift) * dt * 90; // 높은 단을 넘나들 때 부드럽게 오르내린다
    if (this.again && (this.hitT += dt) > this.again) { this.hitT = 0; this.hit = []; }
    this.each?.(this, dt);
    if (this.trail && (this.trailT -= dt) <= 0) { this.trailT = 0.02; FX.parts.push({ x: this.x + rand(-3, 3), y: this.y + rand(-3, 3), z: this.z + this.up + rand(-3, 3), vx: 0, vy: 0, vz: rand(-14, 4), g: 10, life: rand(0.15, 0.4), t: 0, color: pick(this.trail) }); }
    const got = !this.spec ? [] : strike(o, { stop: 0.03, shake: 1.5, ...this.spec, at: this, dir: this.v, r: this.r, near: this.r + 20, skip: this.hit });
    this.hit.push(...got);
    const wall = !(this.bounce > 0) && !this.back && Arena.touch(o, this.x, this.y, this.tall, 3);
    if (((got.length || got.blocked) && !this.pierce) || (wall && !this.orbit) || this.t > this.life) { this.end?.(this, got.length > 0); if (wall && !got.length) FX.play(o.kit.hit, this.x, this.y, { up: this.up - 18 }); return true; }
    return false;
  }
  get tall() { return this.base + this.lift + this.z + 16; } // 이보다 낮은 것은 넘어간다
  // 가장자리나 기둥에 닿으면 튕겨 나온다
  ricochet() {
    let n = null; if (Arena.touch(this.owner, this.x, this.y, this.tall, 5)) n = { x: Arena.gx, y: Arena.gy }; else if (Arena.edge(this.x, this.y) < 5) n = { x: Arena.inX, y: Arena.inY };
    const k = n && this.v.x * n.x + this.v.y * n.y; if (!n || k >= 0) return;
    this.v = { x: this.v.x - 2 * k * n.x, y: this.v.y - 2 * k * n.y }; this.bounce--; this.hit = []; this.bounced?.(this);
  }
  draw(g) {
    const d = dirOf(Cam.toView(this.v)), e = Art.fx[this.fx], list = e.faces[d.face] || e.faces.S, p = Cam.project(this.x, this.y, this.z + this.lift), c = list[(((this.t / e.dur + this.seed) * list.length) | 0) % list.length];
    g.save(); g.translate(snap(p.x), snap(p.y) - this.up); if (d.dir < 0) g.scale(-1, 1);
    if (this.life - this.t < 0.08 && !this.back) g.globalAlpha = 0.5;
    drawPart(g, c, 0, 0); g.restore();
  }
}
const shoot = (p, v, o) => { const s = new Shot(p, { v, ...o }); World.shots.push(s); return s; };
const tilted = (v, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }; }; // v 에서 deg 도만큼 튼 방향

// 바닥에 남아 일정한 사이를 두고 때리는 자리. follow 를 주면 그 인물을 따라다닌다. tick: 때릴 때마다 할 일, each(zone, dt): 매 순간 할 일(false 를 돌려주면 끝난다), guard: 안에 들어온 상대의 총알을 지운다
class Zone {
  constructor(owner, o) { Object.assign(this, { owner, t: 0, next: o.wait || 0, every: 0.5, z: 0 }, o); }
  update(dt) {
    const o = this.owner; this.t += dt; if (this.each?.(this, dt) === false) return true;
    if (this.follow) { if (this.follow.dead) return true; this.x = this.follow.x; this.y = this.follow.y; this.z = this.follow.z; }
    if (this.guard) for (const s of World.shots) if (s.owner !== o && !s.orbit && groundDist(s, this) < this.r + 6) { s.life = 0; FX.play(o.kit.hit, s.x, s.y, { up: s.up - 18 }); }
    if (this.t >= this.next) { this.next += this.every; this.tick?.(this); if (this.spec) strike(o, { soft: true, stop: 0.015, shake: 1, gain: 0, ...this.spec, at: this, r: this.r, near: 0 }); }
    if (this.t < this.life) return false;
    this.end?.(this);
    return true;
  }
}
const lay = (p, o) => { const z = new Zone(p, o); World.zones.push(z); return z; };

class Dummy extends Actor {
  constructor(x, y, armor) {
    super(x, y);
    Object.assign(this, { home: [x, y], state: 'free', st: 0, tags: {}, grip: null, deep: 0, rest: 0, armor, hp: armor ? 360 : 180, max: armor ? 360 : 180, dead: false, sway: 0, swayV: 0, bar: 0, back: 0 });
  }
  get exposed() { return !this.dead && this.state !== 'held'; }
  get solid() { return !this.dead && this.z < 30 && this.state !== 'held'; }
  hold(by, dur, move, done) { if (!this.exposed || this.state === 'bound') return false; this.vx = this.vy = this.vz = 0; this.grip = { by, dur, move, done, t: 0 }; this.state = 'held'; return true; }
  tie(by, t) { if (!this.exposed) return false; this.vx = this.vy = this.vz = 0; this.state = 'bound'; this.st = 0; this.stun = t; return true; }
  loose() { if (this.state === 'bound') this.state = 'free'; }
  throwOff(vx, vy, vz) { this.grip = null; this.state = 'free'; this.vx = vx; this.vy = vy; this.vz = vz; this.z = Math.max(1, this.z); this.rest = 0; }
  freeze(by, t, deep = 1.5) { if (!this.exposed || this.state === 'frozen') return false; this.state = 'frozen'; this.st = 0; this.stun = t; this.deep = deep; this.tags = {}; Sound.ice(); return true; }
  melt(hit) { this.state = 'free'; this.deep = 0; FX.play('frost_shatter', this.x, this.y, { up: this.z, dur: hit ? 0.6 : 0.4 }); Sound.crackle(); }
  hurt(dmg, v, spec) {
    if (this.state === 'frozen') this.melt(true); if (this.state === 'held') { this.grip = null; this.state = 'free'; }
    this.hp -= dmg; this.white = 0.07; this.bar = 3;
    const side = Cam.toView(v).x;
    this.swayV += (Math.abs(side) > 0.3 ? side : pick([-0.5, 0.5])) * (spec.big ? 190 : 110) * (this.armor ? 0.6 : 1);
    if (spec.launch && this.state !== 'bound') this.vz = spec.launch * (this.armor ? 0.5 : 0.8);
    if (rand() < 0.7) FX.debris(this.x, this.y, [COLOR.gold, '#b59d9b', '#917a86'], 3);
    if (this.hp <= 0) this.crumble();
    return true;
  }
  crumble() {
    this.dead = true; this.back = 2.4; this.state = 'free'; this.grip = null; this.tags = {};
    FX.debris(this.x, this.y, [COLOR.gold, '#d6c0b4', '#b59d9b', '#6a4c4c', '#4a3440'], 38); FX.dust(this.x, this.y, 5);
    FX.sprite(Art.shock, this.x, this.y, { dur: 0.4, layer: 'ground' });
    Sound.crumble();
  }
  update(dt) {
    this.white = Math.max(0, this.white - dt); this.bar -= dt;
    if (this.dead) {
      if ((this.back -= dt) <= 0) { this.dead = false; this.hp = this.max; [this.x, this.y] = this.home; this.z = 150; this.vx = this.vy = this.vz = 0; this.sway = this.swayV = 0; }
      return;
    }
    this.st += dt; fadeTags(this, dt);
    if (this.state === 'held') { gripped(this, dt); return; }
    if (this.state === 'frozen' && this.st > this.stun) this.melt(false);
    if (this.state === 'bound') { this.z = Math.max(0, this.z - 420 * dt); this.vx = this.vy = this.vz = 0; if (this.st > this.stun) this.loose(); }
    this.x += this.vx * dt; this.y += this.vy * dt; const k = Math.exp(-(this.z > 0 ? 1.1 : 6) * dt); this.vx *= k; this.vy *= k;
    if (this.z <= 0 && Arena.edge(this.x, this.y) < -3) { this.crumble(); return; }
    if (this.z <= 0 && this.state === 'free' && (this.rest += dt) > 1) { const q = 1 - Math.exp(-dt * 5); this.x = lerp(this.x, this.home[0], q); this.y = lerp(this.y, this.home[1], q); } // 옮겨진 허수아비는 제자리로 돌아간다
    this.swayV += (-this.sway * 210 - this.swayV * 7) * dt;
    this.sway = clamp(this.sway + this.swayV * dt, -16, 16);
    if (this.z > 0 || this.vz > 0) {
      this.vz -= 620 * Arena.pull * dt; this.z += this.vz * dt;
      if (this.z <= 0) { this.z = 0; this.vz = 0; FX.dust(this.x, this.y, 2); }
    }
  }
  draw(g) {
    if (this.dead) return;
    const img = this.white > 0 ? Art.dummyFlash : this.armor ? Art.dummyArmor : Art.dummy, p = Cam.project(this.x, this.y, this.z), x = snap(p.x), y = snap(p.y);
    for (let r = 0; r < img.height; r += 2) g.drawImage(img, 0, r, img.width, 2, x - 22 + Math.round((this.sway * Math.max(0, 54 - r)) / 48), y - 55 + r, img.width, 2);
    if (this.state === 'frozen') iceBlock(g, this, p);
  }
}
