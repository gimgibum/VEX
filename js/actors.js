'use strict';
// 플레이어, 훈련용 허수아비, 대련 상대(붉은 그림자)

const World = {
  player: null, foes: [], time: 0, stop: 0, slow: 0, sparring: false,
  combo: 0, comboT: 0, comboDmg: 0, best: 0, total: 0, log: [],

  hitStop(t) { this.stop = Math.max(this.stop, t); },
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
};

/* 앞쪽 상자(x0~x1, 깊이 dy) 또는 원(r) 안의 적을 때린다. */
function strike(p, spec) {
  let n = 0;
  for (const f of World.foes) {
    if (f.dead || (spec.only && !spec.only.includes(f))) continue;
    const dx = (f.x - p.x) * p.dir;
    const inside = spec.only || (spec.r ? groundDist(f, p) < spec.r + f.r : dx > spec.x0 - f.r && dx < spec.x1 + f.r && Math.abs(f.y - p.y) < spec.dy);
    if (!inside) continue;
    n++;
    const behind = f instanceof Shade && !spec.only && !spec.r && f.dir === p.dir; // 등 뒤를 노린 공격은 반드시 치명타
    const crit = behind || rand() < p.crit;
    const dmg = Math.round(p.atk * spec.mult * rand(0.9, 1.1) * (crit ? 1.7 : 1));
    if (behind) { FX.text('BACKSTAB', f.x, f.y, 88, COLOR.ember); FX.play('cross', f.x - p.dir * 22, f.y + 2, { dir: p.dir }); }
    const dir = spec.r ? Math.sign(f.x - p.x) || p.dir : p.dir;
    const big = spec.big || crit;
    f.hurt(dmg, dir, spec);
    World.record(dmg);
    p.mp = Math.min(p.maxMp, p.mp + (spec.gain ?? 3));
    const hx = f.x - dir * 4, hz = 26 + (f.z || 0) + rand(-7, 7);
    FX.sprite(big ? Art.bigBurst : pick(Art.bursts), hx, f.y + 1, { z: hz, dir, dur: big ? 0.2 : 0.12 });
    FX.play(crit ? 'crit' : 'hit', hx, f.y + 2, { z: hz - 18, dir });
    FX.sparks(hx, f.y + 1, hz, dir, big ? 16 : 9, [COLOR.white, COLOR.moon, COLOR.silver, COLOR.crimson], big ? 1.3 : 1);
    FX.light(f.x, f.y, big ? 120 : 84, big ? COLOR.crimson : COLOR.violet, 0.16);
    FX.text(dmg, f.x, f.y, 52 + (f.z || 0), crit ? COLOR.gold : COLOR.white, crit ? 2 : 1);
  }
  if (n) {
    World.hitStop(spec.stop ?? 0.055);
    FX.shake = Math.max(FX.shake, spec.shake ?? 2);
    Sound.hit(spec.big);
  }
  return n;
}

/* 행동 표. poses: [끝나는 시각, 포즈, 옵션], cues: [시각, 할 일]
   chain: 다음 공격으로 이을 수 있는 시각, free: 이동으로 풀 수 있는 시각 */
const ACTIONS = {
  atk1: {
    dur: 0.36, chain: 0.19, free: 0.27, poses: [[0.05, 'walk0', { lean: -7 }], [0.24, 'cut'], [1, 'walk1']],
    cues: [[0.03, (p) => { p.push(200); Sound.swing(0); }],
      [0.055, (p) => p.slash('cut1', 14, { mult: 1, x0: -8, x1: 80, dy: 28, kb: 70 })]],
  },
  atk2: {
    dur: 0.38, chain: 0.2, free: 0.29, poses: [[0.05, 'guard', { lean: 5 }], [0.27, 'rise', { lean: 3 }], [1, 'guard']],
    cues: [[0.03, (p) => { p.push(170); Sound.swing(1); }],
      [0.06, (p) => p.slash('cut2', 14, { mult: 1.15, x0: -8, x1: 80, dy: 30, kb: 80 })]],
  },
  atk3: {
    dur: 0.44, chain: 0.27, free: 0.33, poses: [[0.09, 'low'], [0.18, 'lunge', { lean: 4 }], [0.34, 'stab'], [1, 'walk1']],
    cues: [[0.085, (p) => { p.push(430); Sound.swing(3); FX.dust(p.x - p.dir * 14, p.y, 2); }],
      [0.1, (p) => {
        FX.play('pierce', p.dir * 6, 1, { z: 2, dir: p.dir, follow: p });
        p.slash('cut3', 22, { mult: 1.35, x0: -10, x1: 104, dy: 24, kb: 150, stop: 0.07, shake: 3 });
      }]],
  },
  atk4: {
    dur: 0.74, chain: 0.56, free: 0.56, air: [0.1, 0.31, 44],
    poses: [[0.1, 'low', { squash: 0.94 }], [0.22, 'rise', { lean: -5 }], [0.31, 'lunge', { lean: 9 }], [0.6, 'low'], [1, 'guard']],
    cues: [[0.1, (p) => { p.push(170); Sound.swing(2); FX.dust(p.x, p.y, 2); }],
      [0.25, (p) => FX.play('finish', p.x + p.dir * 24, p.y + 1, { dir: p.dir })],
      [0.31, (p) => {
        p.vx *= 0.2;
        const at = { x: p.x + p.dir * 30, y: p.y, dir: p.dir };
        FX.sprite(Art.shock, at.x, at.y, { dur: 0.42, layer: 'ground' });
        for (let i = 0; i < 7; i++) FX.spike(at.x + p.dir * (i * 11 - 8), at.y + (i % 2 ? 7 : -7) * (0.4 + i * 0.12), 24 + (i % 3) * 9, 8, p.dir * (4 + i * 2), i * 0.022);
        FX.play('land', at.x, at.y, { layer: 'under' }); FX.debris(at.x, at.y, [COLOR.slate, COLOR.dusk, COLOR.crimson], 14);
        FX.light(at.x, at.y, 168, COLOR.crimson, 0.4, 0.4);
        Sound.slam(); FX.shake = Math.max(FX.shake, 5);
        strike(p, { mult: 2.3, x0: -26, x1: 100, dy: 42, kb: 230, launch: 150, stop: 0.11, shake: 7, big: true, gain: 6 });
      }]],
  },
  // 월영섬: 자세를 낮췄다가 달빛처럼 가로지르고, 지나온 자리에 뒤늦게 칼자국이 터진다.
  skill1: {
    dur: 0.8, chain: 0.56, free: 0.62, safe: true, poses: [[0.16, 'low'], [0.27, 'lunge', { lean: 4 }], [0.56, 'stab'], [1, 'guard']],
    cues: [[0, (p) => { FX.sprite(Art.puffRing, p.x, p.y, { dur: 0.25, layer: 'ground' }); FX.play('smoke', p.x, p.y, { layer: 'under' }); FX.light(p.x, p.y, 110, COLOR.violet, 0.3, 0.3); FX.darken(0.6); }],
      [0.16, (p) => {
        const x0 = p.x, foes = World.foes.filter((f) => !f.dead && (f.x - p.x) * p.dir > -14 && (f.x - p.x) * p.dir < 226 && Math.abs(f.y - p.y) < 34);
        for (let i = 0; i < 7; i++) FX.ghost({ x: x0 + p.dir * i * 30, y: p.y, z: 0, dir: p.dir }, Art.ghost, 'lunge', { lean: 4 }, 0.22 + i * 0.05);
        p.x += p.dir * 205; Arena.clampInside(p);
        const mid = (x0 + p.x) / 2;
        FX.play('flash', mid, p.y + 1, { z: 27, dir: p.dir });
        FX.light(mid, p.y, 190, COLOR.violet, 0.35, 0.4);
        Sound.flash(); FX.shake = 4; p.vx = p.dir * 60;
        if (!foes.length) return;
        strike(p, { only: foes, mult: 0.7, kb: 10, stop: 0.09, gain: 0 });
        FX.after(0.22, () => { FX.play('scars', mid, p.y + 2, { z: 27, dir: p.dir }); FX.light(mid, p.y, 200, COLOR.crimson, 0.5, 0.4); Sound.flash(); });
        for (let i = 0; i < 5; i++) FX.after(0.24 + i * 0.055, () => strike(p, i === 4
          ? { only: foes, mult: 1.6, kb: 190, launch: 90, stop: 0.09, shake: 6, big: true, gain: 0 }
          : { only: foes, mult: 0.45, kb: 10, stop: 0.02, shake: 2, gain: 0 }));
      }]],
  },
  // 흑야: 주변이 어두워지고 칼날 폭풍처럼 회전한 뒤, 핏빛 고리와 가시가 터져 나온다.
  skill2: {
    dur: 1.4, chain: 1.2, free: 1.24, safe: true, air: [0.76, 0.94, 30], spin: [0.12, 0.76],
    poses: [[0.12, 'low'], [0.76, 'guard'], [0.94, 'rise', { lean: -4 }], [1.24, 'low'], [1.5, 'guard']],
    cues: [[0, (p) => { FX.darken(1.2); Sound.dark(); FX.light(p.x, p.y, 200, COLOR.crimson, 1.2, 0.22); FX.play('smoke', p.x, p.y, { layer: 'under' }); }],
      [0.1, (p) => FX.play('cyclone', p.x, p.y + 2, { dir: p.dir })],
      ...[0.16, 0.29, 0.42, 0.55, 0.68].map((t, i) => [t, (p) => {
        Sound.swing(i % 3); FX.light(p.x, p.y, 150, COLOR.violet, 0.2, 0.3);
        strike(p, { r: 90, mult: 0.55, kb: 20, stop: 0.03, shake: 3, gain: 0 });
      }]),
      [0.94, (p) => {
        for (let ring = 0; ring < 3; ring++) {
          const n = 7 + ring * 4, r = 34 + ring * 30;
          for (let i = 0; i < n; i++) { const a = ((i + ring * 0.5) / n) * TAU, c = Math.cos(a), s = Math.sin(a); FX.spike(p.x + c * r, p.y + s * r * DEPTH, 22 + ring * 7 + rand(8), 8, c * 13, ring * 0.05, 0.6); }
        }
        FX.play('nova', p.x, p.y); FX.sprite(Art.shock, p.x, p.y, { dur: 0.5, layer: 'ground' });
        FX.light(p.x, p.y, 240, COLOR.crimson, 0.5, 0.5); FX.debris(p.x, p.y, [COLOR.crimson, COLOR.wine, COLOR.slate], 26);
        FX.flash = 0.5; Sound.slam(); FX.shake = 8;
        strike(p, { r: 116, mult: 2.6, kb: 260, launch: 190, stop: 0.13, shake: 9, big: true, gain: 0 });
      }]],
  },
  // 공중 회전 베기: 떨어지는 동안 한 번 쓸 수 있다.
  airAtk: {
    dur: 0.4, chain: 0.4, free: 0.4, spin: [0.02, 0.3], spinPoses: ['airguard', 'backAir'], poses: [[0.3, 'airguard'], [1, 'fall']],
    cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); Sound.swing(2); }],
      [0.05, (p) => {
        FX.play('spin', 0, 1, { z: 2, dir: p.dir, follow: p }); FX.light(p.x, p.y, 120, COLOR.violet, 0.22, 0.3);
        strike(p, { r: 74, mult: 1.3, kb: 110, launch: 60, stop: 0.06, shake: 3 });
      }]],
  },
  // 앉아 찌르기: 낮은 자세로 쌍단검을 빠르게 찌른다.
  lowAtk: {
    dur: 0.46, chain: 0.34, free: 0.38, poses: [[0.05, 'crouch'], [0.09, 'low', { lean: 6 }], [0.13, 'crouch'], [0.17, 'low', { lean: 6 }], [0.21, 'crouch'], [0.36, 'low', { lean: 9 }], [1, 'crouch']],
    cues: [[0.03, (p) => FX.play('flurry', p.dir * 14, 6, { dir: p.dir, follow: p })],
      ...[0.05, 0.13, 0.22].map((t, i) => [t, (p) => { p.push(i === 2 ? 150 : 50); Sound.swing(i === 2 ? 3 : i); strike(p, { mult: i === 2 ? 0.8 : 0.4, x0: -8, x1: 82, dy: 26, kb: i === 2 ? 90 : 10, stop: i === 2 ? 0.06 : 0.025, gain: 1 }); }])],
  },
  dodge: {
    dur: 0.32, chain: 0.2, free: 0.28, poses: [[0.2, 'run1', { lean: 6 }], [1, 'crouch']],
    cues: [],
  },
};
const SKILLS = { skill1: { name: '월영섬', mp: 20, cd: 3 }, skill2: { name: '흑야', mp: 45, cd: 9 } };

class Actor {
  constructor(x, y) { Object.assign(this, { x, y, z: 0, vx: 0, vy: 0, vz: 0, dir: 1, white: 0, r: 10 }); }
  physics(dt, friction = 9) {
    const k = Math.exp(-friction * dt);
    this.x += this.vx * dt; this.y += this.vy * dt; this.vx *= k; this.vy *= k;
    Arena.clampInside(this);
    this.white = Math.max(0, this.white - dt);
  }
}

// 바라보는 방향마다 [포즈 이름, 프레임 수, 한 바퀴의 걸음 수]
const RUN = { side: ['runS', 6, 1], front: ['runF', 6, 2], back: ['runB', 6, 2], diagF: ['runD', 6, 1], diagB: ['runU', 4, 1] };

class Player extends Actor {
  constructor(x, y) {
    super(x, y);
    Object.assign(this, { lv: 1, exp: 0, maxHp: 120, hp: 120, maxMp: 100, mp: 60, atk: 14, crit: 0.15 });
    Object.assign(this, { act: null, name: '', t: 0, cue: 0, step: 0, stepT: 0, stride: 0, dodgeCd: 0, safe: 0, hurtT: 0, downT: 0, ghostT: 0, face: 'side', air: false, airUsed: false, low: false, cd: { skill1: 0, skill2: 0 }, pose: 'idle0', opt: {} });
  }
  get need() { return 60 + (this.lv - 1) * 45; }
  push(v) { this.vx = this.dir * v; }

  gainExp(n) {
    this.exp += n;
    while (this.exp >= this.need) {
      this.exp -= this.need; this.lv++;
      this.maxHp += 12; this.hp = this.maxHp; this.maxMp += 4; this.mp = this.maxMp; this.atk += 3;
      FX.text('LEVEL UP', this.x, this.y, 66, COLOR.gold, 1, 1.4);
      FX.sprite(Art.shock, this.x, this.y, { dur: 0.6, layer: 'ground' });
      FX.light(this.x, this.y, 180, COLOR.gold, 0.7, 0.35);
      Sound.level();
    }
  }

  slash(name, ox, spec) {
    FX.play(name, this.dir * ox, 1, { dir: this.dir, follow: this });
    FX.light(this.x + this.dir * 34, this.y, 96, COLOR.violet, 0.18, 0.25);
    strike(this, spec);
  }

  start(name) {
    this.face = 'side';
    this.act = ACTIONS[name]; this.name = name; this.t = 0; this.cue = 0;
  }

  // 공격 방향 보정: 방향 입력이 없으면 가까운 적을 본다.
  aim(mv) {
    if (Input.aimX !== null) this.dir = Input.aimX * View.w < this.x - View.cam.x ? -1 : 1;
    else if (Math.abs(mv.x) > 0.2) this.dir = Math.sign(mv.x);
    let best = null, bestD = 130;
    for (const f of World.foes) {
      if (f.dead) continue;
      const d = groundDist(f, this), front = (f.x - this.x) * this.dir > -8;
      if (d < bestD && (front || (!mv.on && Input.aimX === null))) { best = f; bestD = d; }
    }
    if (!best) return;
    if (Math.abs(best.x - this.x) > 6) this.dir = Math.sign(best.x - this.x);
    this.vy += clamp((best.y + 1 - this.y) * 7, -150, 150);
  }

  tryActions(mv) {
    const a = this.act, isAtk = a && this.name.startsWith('atk');
    if (this.air) { // 공중에서는 회전 베기 한 번만
      if (!a && !this.airUsed && Input.take('attack', 0.2)) { this.airUsed = true; this.aim(mv); this.vy = 0; this.start('airAtk'); }
      return;
    }
    if ((!a || this.t > a.chain) && Input.take('jump')) {
      this.act = null; this.air = true; this.airUsed = false; this.vz = 290;
      FX.dust(this.x, this.y, 2); Sound.jump();
      return;
    }
    if (this.dodgeCd <= 0 && (!a || isAtk || (this.name !== 'dodge' && this.t > a.chain)) && Input.take('dodge')) {
      const x = mv.on ? mv.x : this.dir, y = mv.on ? mv.y : 0;
      if (Math.abs(x) > 0.1) this.dir = Math.sign(x);
      this.start('dodge');
      this.vx = x * 520; this.vy = y * 520 * DEPTH; this.dodgeCd = 0.5; this.safe = 0.26; this.ghostT = 0;
      FX.sprite(Art.puffRing, this.x, this.y, { dur: 0.24, layer: 'ground' }); FX.play('smoke', this.x, this.y); // 연막을 남기고 빠진다
      Sound.dodge();
      return;
    }
    for (const s of ['skill1', 'skill2']) {
      if (!(!a || isAtk || this.t > a.chain) || !Input.take(s)) continue;
      const def = SKILLS[s];
      if (this.cd[s] > 0 || this.mp < def.mp) { Sound.empty(); FX.text(this.cd[s] > 0 ? 'WAIT' : 'NO MP', this.x, this.y, 60, COLOR.silver); continue; }
      this.mp -= def.mp; this.cd[s] = def.cd;
      this.aim(mv); this.vx = 0; this.start(s); this.step = 0;
      return;
    }
    if ((!a || this.t >= a.chain) && (Input.take('attack', 0.3) || Input.held.has('attack'))) {
      this.aim(mv);
      if (Input.held.has('crouch')) { this.step = 0; this.start('lowAtk'); return; }
      this.step = (isAtk || this.stepT > 0) && this.step < 4 ? this.step + 1 : 1;
      this.start('atk' + this.step);
    }
  }

  update(dt) {
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    this.dodgeCd -= dt; this.safe -= dt; this.stepT -= dt;
    this.mp = Math.min(this.maxMp, this.mp + dt * 3);
    const mv = Input.move();

    if (this.downT > 0) {
      this.pose = 'crouch'; this.opt = { squash: 0.88 };
      if ((this.downT -= dt) <= 0) { this.hp = this.maxHp; this.safe = 1.5; FX.light(this.x, this.y, 140, COLOR.moon, 0.6); }
      this.physics(dt); return;
    }
    if (this.hurtT > 0) {
      this.hurtT -= dt; this.pose = 'walk0'; this.opt = { lean: -10 };
      this.physics(dt); return;
    }

    this.tryActions(mv);
    if (this.air) this.fly(dt);
    if (this.act) this.runAction(dt, mv); else this.locomotion(dt, mv);
    this.physics(dt, this.act ? 9 : 0);

    // 적과 겹치지 않게 살짝 밀어낸다.
    if (this.name !== 'dodge' || !this.act) for (const f of World.foes) {
      const dx = this.x - f.x, dy = (this.y - f.y) / DEPTH, d = Math.hypot(dx, dy);
      if (!f.dead && d < 20) this.x += (Math.sign(dx) || -this.dir) * (20 - d) * Math.min(1, dt * 18);
    }
  }

  runAction(dt, mv) {
    const a = this.act;
    this.t += dt;
    while (this.cue < a.cues.length && this.t >= a.cues[this.cue][0]) { a.cues[this.cue++][1](this); if (this.act !== a) return; }
    const p = a.poses.find((q) => this.t < q[0]) || a.poses[a.poses.length - 1];
    this.pose = p[1]; this.opt = p[2] || {};
    if (a.spin && this.t > a.spin[0] && this.t < a.spin[1]) { // 앞모습과 뒷모습을 번갈아 보여 회전시킨다
      const k = ((this.t - a.spin[0]) / 0.045) | 0;
      this.pose = (a.spinPoses || ['guard', 'back0'])[k & 1]; this.opt = {}; this.dir = k & 2 ? -1 : 1;
    }
    if (a.safe) this.safe = Math.max(this.safe, 0.05);
    if (!this.air) this.z = 0;
    if (a.air) { const u = (this.t - a.air[0]) / (a.air[1] - a.air[0]); if (u > 0 && u < 1) this.z = a.air[2] * 4 * u * (1 - u) ** 0.7 * 0.62; }
    if (this.name === 'dodge' && this.t < 0.22 && (this.ghostT -= dt) <= 0) { this.ghostT = 0.035; FX.ghost(this, Art.ghost, this.pose, this.opt); }
    if (this.t >= a.dur || (mv.on && this.t >= a.free)) {
      this.stepT = 0.3; this.act = null; if (!this.air) this.z = 0;
    }
  }

  // 점프: 올라갔다가 내려오고, 닿으면 먼지를 일으킨다.
  fly(dt) {
    this.vz -= 900 * dt; this.z += this.vz * dt;
    if (this.z > 0) return;
    this.z = this.vz = 0; this.air = false;
    if (this.name === 'airAtk') this.act = null;
    FX.play('land', this.x, this.y, { layer: 'under' }); Sound.land();
  }

  locomotion(dt, mv) {
    this.low = !this.air && Input.held.has('crouch');
    const fast = !this.low && Input.held.has('run'), speed = this.low ? 62 : fast ? 205 : 118;
    const k = 1 - Math.exp(-dt * (this.air ? 5 : mv.on ? 14 : 18));
    this.vx = lerp(this.vx, mv.x * speed, k); this.vy = lerp(this.vy, mv.y * speed * DEPTH, k);
    this.opt = {};
    const back = this.face === 'back' || this.face === 'diagB', side = this.face === 'side' || this.face === 'diagF', diag = this.face.startsWith('diag');
    if (this.air) {
      if (Math.abs(mv.x) > 0.15) this.dir = Math.sign(mv.x);
      this.pose = side ? (this.vz > -40 ? 'leap' : 'fall') : back ? 'backAir' : 'frontAir';
      this.bob = 0;
      return;
    }
    if (this.low && !mv.on) { this.stride = 0; this.pose = back ? 'squatB' : this.face === 'front' ? 'squatF' : 'crouch'; this.opt = World.time % 1.5 < 0.85 ? {} : { squash: 0.97 }; return; }
    if (!mv.on) { this.stride = 0; this.pose = diag ? this.face : (back ? 'back' : 'idle') + (World.time % 1.5 < 0.85 ? 0 : 1); if (diag && World.time % 1.5 >= 0.85) this.opt = { squash: 0.985 }; return; }
    // 여덟 방향: 옆, 앞, 뒤, 대각선 앞(diagF), 대각선 뒤(diagB). 왼쪽은 좌우로 뒤집어 그린다.
    const ax = Math.abs(mv.x), ay = Math.abs(mv.y);
    this.face = ax > ay * 2.4 ? 'side' : ay > ax * 2.4 ? (mv.y < 0 ? 'back' : 'front') : mv.y < 0 ? 'diagB' : 'diagF';
    if (Math.abs(mv.x) > 0.15) this.dir = Math.sign(mv.x);
    const before = this.stride | 0;
    if (fast) { // 달리기는 stride 1 이 한 걸음
      this.stride += dt * 3.8;
      const [name, frames, steps] = RUN[this.face], n = ((this.stride / steps) % 1) * frames | 0;
      this.pose = name + n; this.bob = 0;
      if ((this.stride | 0) !== before) FX.dust(this.x - this.dir * 12, this.y);
      return;
    }
    this.stride += dt * (this.low ? 6 : 7.5);
    const i = (this.stride | 0) % 4;
    if (this.low) {
      this.pose = (side ? ['sneak0', 'crouch', 'sneak1', 'crouch'] : back ? ['squatBL', 'squatB', 'squatBR', 'squatB'] : ['squatFL', 'squatF', 'squatFR', 'squatF'])[i];
      this.bob = 0;
      return;
    }
    if (diag) { this.pose = this.face + ['A', '', 'B', ''][i]; }
    else if (this.face !== 'side') this.pose = (this.face === 'back' ? ['backL', 'back0', 'backR', 'back0'] : ['frontL', 'idle0', 'frontR', 'idle0'])[i];
    else { this.pose = ['walk0', 'walk1', 'walk0', 'idle1'][i]; this.opt = i === 3 ? { lean: 2 } : {}; }
    this.bob = i & 1;
  }

  // 공격이 나오는 순간에 회피 중이었다면 적이 잠시 느려지고 마나를 얻는다.
  justDodge() {
    if (this.name !== 'dodge' || !this.act || World.slow > 0) return;
    World.slow = 0.9; this.mp = Math.min(this.maxMp, this.mp + 20); this.dodgeCd = 0;
    FX.text('JUST', this.x, this.y, 62, COLOR.moon, 2, 0.9); FX.play('clock', this.x, this.y + 14, { layer: 'under' }); FX.light(this.x, this.y, 170, COLOR.moon, 0.6, 0.3); FX.darken(0.6);
    Sound.just();
  }

  hurt(dmg, dir) {
    if (this.downT > 0) return;
    if (this.safe > 0) {
      this.justDodge();
      return;
    }
    this.hp -= dmg; this.act = null; this.z = this.vz = 0; this.air = false; this.hurtT = 0.28; this.safe = 0.8; this.white = 0.09;
    this.vx = dir * 210; World.combo = 0; World.comboDmg = 0;
    FX.text(dmg, this.x, this.y, 56, COLOR.ember, 1); FX.sprite(Art.redBurst, this.x, this.y + 1, { z: 26, dir, dur: 0.18 });
    FX.sparks(this.x, this.y, 26, dir, 10, [COLOR.crimson, COLOR.ember, COLOR.wine]);
    FX.shake = 5; World.hitStop(0.07); Sound.hurt();
    if (this.hp <= 0) { this.hp = 0; this.hurtT = 0; this.downT = 1.8; }
  }

  draw(g, cam) {
    if (this.safe > 0 && !this.act && this.hurtT <= 0 && this.downT <= 0 && ((World.time * 24) | 0) & 1) return;
    const lift = !this.act && this.bob && (Math.abs(this.vx) + Math.abs(this.vy) > 20) ? 1 : 0;
    drawFrame(g, this.white > 0 ? Art.flash : Art.noir, this.pose, this.x - cam.x, this.y - this.z - lift - cam.y, this.dir, this.opt);
  }
}

class Dummy extends Actor {
  constructor(x, y, armor) {
    super(x, y);
    Object.assign(this, { armor, hp: armor ? 520 : 260, max: armor ? 520 : 260, exp: armor ? 40 : 22, home: { x, y }, sway: 0, swayV: 0, bar: 0, dead: false, back: 0 });
  }
  hurt(dmg, dir, spec) {
    this.hp -= dmg; this.white = 0.07; this.bar = 3;
    this.swayV += dir * (spec.big ? 190 : 110) * (this.armor ? 0.6 : 1);
    if (spec.launch) this.vz = spec.launch * (this.armor ? 0.5 : 0.8);
    if (rand() < 0.7) FX.debris(this.x, this.y, [COLOR.gold, '#b59d9b', '#917a86'], 3);
    if (this.hp <= 0) this.crumble();
  }
  crumble() {
    this.dead = true; this.back = 2.4;
    FX.debris(this.x, this.y, [COLOR.gold, '#d6c0b4', '#b59d9b', '#6a4c4c', '#4a3440'], 38); FX.dust(this.x, this.y, 5);
    FX.sprite(Art.shock, this.x, this.y, { dur: 0.4, layer: 'ground' });
    Sound.crumble(); World.player.gainExp(this.exp);
  }
  update(dt) {
    this.white = Math.max(0, this.white - dt); this.bar -= dt;
    if (this.dead) {
      if ((this.back -= dt) <= 0) { this.dead = false; this.hp = this.max; this.z = 150; this.vz = 0; this.sway = this.swayV = 0; }
      return;
    }
    this.swayV += (-this.sway * 210 - this.swayV * 7) * dt;
    this.sway = clamp(this.sway + this.swayV * dt, -16, 16);
    if (this.z > 0 || this.vz > 0) {
      this.vz -= 620 * dt; this.z += this.vz * dt;
      if (this.z <= 0) { this.z = 0; this.vz = 0; FX.dust(this.x, this.y, 2); }
    }
  }
  draw(g, cam) {
    if (this.dead) return;
    const img = this.white > 0 ? Art.dummyFlash : this.armor ? Art.dummyArmor : Art.dummy;
    const x = Math.round(this.x - cam.x), y = Math.round(this.y - this.z - cam.y);
    for (let r = 0; r < img.height; r += 2) g.drawImage(img, 0, r, img.width, 2, x - 22 + Math.round((this.sway * Math.max(0, 54 - r)) / 48), y - 55 + r, img.width, 2);
  }
}

/* 대련 상대: 다가와서 예고 후 벤다. 멀면 돌진한다. */
class Shade extends Actor {
  constructor(x, y) {
    super(x, y);
    Object.assign(this, { hp: 340, max: 340, exp: 55, power: 18, state: 'spawn', t: 0, cd: 1, poise: 0, bar: 0, dead: false, stride: 0, pose: 'crouch', opt: {}, dash: false, hit: false });
    FX.light(x, y, 150, COLOR.crimson, 0.7, 0.5);
    FX.play('portal', x, y + 2, { layer: 'under' });
  }
  set(s) { this.state = s; this.t = 0; }
  hurt(dmg, dir, spec) {
    this.hp -= dmg; this.white = 0.07; this.bar = 4; this.poise++;
    if (this.hp <= 0) {
      this.dead = true; this.gone = 3;
      FX.debris(this.x, this.y, [COLOR.crimson, COLOR.wine, COLOR.ember, '#1a0812'], 40); FX.light(this.x, this.y, 190, COLOR.crimson, 0.6, 0.5); FX.play('doom', this.x, this.y, { layer: 'under' });
      for (let i = 0; i < 5; i++) FX.ghost({ x: this.x + i * dir * 5, y: this.y, z: i * 5, dir: this.dir }, Art.ghostRed, this.pose, {}, 0.3 + i * 0.09);
      Sound.crumble(); World.player.gainExp(this.exp); return;
    }
    if (spec.big || this.poise >= 3 || this.state === 'recover' || this.state === 'walk') { // 자세가 무너지면 끊긴다
      this.poise = 0; this.vx = dir * (spec.kb || 60); this.set('stun'); this.stun = spec.big ? 0.6 : 0.26; if (spec.launch) this.vz = spec.launch;
    }
  }
  update(dt, p) {
    if (this.dead) { this.gone -= dt; return; }
    this.t += dt; this.bar -= dt; this.cd -= dt;
    const dx = p.x - this.x, dy = p.y - this.y, face = () => { if (Math.abs(dx) > 4) this.dir = Math.sign(dx); };
    this.opt = {};
    switch (this.state) {
      case 'spawn': this.pose = 'crouch'; if (this.t > 0.6) this.set('walk'); break;
      case 'stun': this.pose = 'walk0'; this.opt = { lean: -10 }; if (this.t > this.stun && this.z <= 0) { this.set('walk'); this.cd = Math.min(this.cd, 0.5); } break;
      case 'walk': {
        face();
        const tx = p.x - this.dir * 50, wait = this.cd > 0.2;
        const gx = tx - this.x, gy = dy, d = Math.hypot(gx, gy / DEPTH), v = wait ? 46 : 92;
        if (d > 6) { this.vx = lerp(this.vx, (gx / d) * v, 0.2); this.vy = lerp(this.vy, (gy / d) * v, 0.2); this.stride += dt * v * 0.075; this.pose = ['walk0', 'walk1', 'walk0', 'idle1'][(this.stride | 0) % 4]; }
        else this.pose = World.time % 1 < 0.5 ? 'idle0' : 'idle1';
        if (p.downT > 0) break;
        if (this.cd <= 0 && Math.abs(dy) < 16 && Math.abs(dx) < 74) { this.dash = false; this.set('ready'); Sound.warn(); }
        else if (this.cd <= 0 && Math.abs(dy) < 12 && Math.abs(dx) < 190 && this.t > 0.8) { this.dash = true; this.set('ready'); Sound.warn(); }
        break;
      }
      case 'ready':
        this.pose = 'low'; this.vx *= 0.8; this.vy *= 0.8;
        if (this.t < 0.25) face();
        if (this.t > (this.dash ? 0.62 : 0.5)) {
          this.set('swing'); this.hit = false; this.vx = this.dir * (this.dash ? 900 : 230);
          FX.sprite(this.dash ? Art.redline : Art.redcut, this.x + this.dir * (this.dash ? 90 : 24), this.y + 1, { z: 25, dir: this.dir, dur: this.dash ? 0.3 : 0.22 });
          FX.light(this.x + this.dir * 40, this.y, 120, COLOR.crimson, 0.25, 0.4); Sound.swing(0);
          if (groundDist(p, this) < (this.dash ? 230 : 120)) p.justDodge();
        }
        break;
      case 'swing': {
        this.pose = 'lunge';
        if (this.dash && this.t < 0.14) FX.ghost(this, Art.ghostRed, 'lunge', {}, 0.2);
        const reach = (p.x - this.x) * this.dir;
        if (!this.hit && this.t < 0.14 && reach > -24 && reach < (this.dash ? 44 : 74) && Math.abs(dy) < 24 && p.z < 20) { this.hit = true; p.hurt(Math.round(this.power * rand(0.9, 1.1)), this.dir); }
        if (this.t > 0.26) { this.set('recover'); this.cd = rand(1, 1.8); this.poise = 0; }
        break;
      }
      case 'recover': this.pose = 'stance'; if (this.t > 0.65) this.set('walk'); break;
    }
    if (this.z > 0 || this.vz > 0) { this.vz -= 620 * dt; this.z = Math.max(0, this.z + this.vz * dt); if (!this.z) { this.vz = 0; FX.dust(this.x, this.y, 2); } }
    this.physics(dt, this.state === 'walk' ? 0 : 9);
  }
  drawGround(g, cam) { // 공격 예고 범위
    if (this.dead || this.state !== 'ready') return;
    const p = clamp(this.t / (this.dash ? 0.62 : 0.5), 0, 1), len = this.dash ? 190 : 84, y = Math.round(this.y - cam.y), x = Math.round(this.x - cam.x);
    for (let i = 0; i < len; i++) {
      const w = Math.round(17 * Math.sqrt(1 - ((i / len) * 2 - 1) ** 6)), X = x + this.dir * i, on = i < len * p;
      g.fillStyle = COLOR.crimson;
      g.fillRect(X, y - w, 1, 1); g.fillRect(X, y + w, 1, 1);
      if (on) for (let j = -w + 1; j < w; j++) if (((X + Math.round(cam.x)) + (j + y + Math.round(cam.y))) % 2 === 0) g.fillRect(X, y + j, 1, 1);
    }
  }
  draw(g, cam) {
    if (this.dead) return;
    const blink = this.state === 'ready' && ((this.t * 16) | 0) & 1;
    drawFrame(g, this.white > 0 ? Art.flash : blink ? Art.ghostRed : Art.shade, this.pose, this.x - cam.x, this.y - this.z - cam.y, this.dir, this.opt);
  }
}
