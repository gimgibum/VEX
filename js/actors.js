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

/* 행동 표. poses: [끝나는 시각, 프레임, 옵션], cues: [시각, 할 일].
   작은 베기는 프레임에 함께 그려져 있고, 큰 이펙트는 p.fx(이름, 앞으로 떨어진 거리)로 겹친다.
   chain: 다음 공격으로 이을 수 있는 시각, free: 이동으로 풀 수 있는 시각
   air: [뜨는 시각, 닿는 시각, 높이], glide: [시작, 끝, 앞으로 나아갈 거리], spin: [시작, 끝, 한 장 시간, 프레임들] */
const ACTIONS = {
  atk1: {
    dur: 0.38, chain: 0.21, free: 0.29, poses: [[0.06, 'slash1'], [0.15, 'slash3'], [0.25, 'slash2'], [1, 'slash1']],
    cues: [[0.03, (p) => { p.push(200); Sound.swing(0); }],
      [0.06, (p) => p.fx('slash', -4)],
      [0.08, (p) => p.slash({ mult: 1, x0: -10, x1: 62, dy: 28, kb: 70 })]],
  },
  atk2: {
    dur: 0.4, chain: 0.22, free: 0.3, poses: [[0.06, 'slash9'], [0.17, 'slash4'], [0.27, 'slash5'], [1, 'slash1']],
    cues: [[0.03, (p) => { p.push(170); Sound.swing(1); }],
      [0.06, (p) => p.fx('reap', 14, { z: 4 })],
      [0.08, (p) => p.slash({ mult: 1.15, x0: -10, x1: 62, dy: 30, kb: 80 })]],
  },
  atk3: {
    dur: 0.46, chain: 0.29, free: 0.35, poses: [[0.09, 'spin2'], [0.23, 'slash6'], [0.34, 'slash7'], [1, 'slash9']],
    cues: [[0.06, (p) => { p.push(320); Sound.swing(3); FX.dust(p.x - p.dir * 14, p.y, 2); }],
      [0.09, (p) => { p.fx('slash', 6, { z: 6 }); p.fx('claw', 14); }],
      [0.11, (p) => p.slash({ mult: 1.35, x0: -10, x1: 70, dy: 34, kb: 150, stop: 0.07, shake: 3 })]],
  },
  // 마무리: 몸을 낮춰 파고들며 앞을 길게 벤다.
  atk4: {
    dur: 0.64, chain: 0.48, free: 0.48, poses: [[0.09, 'rush1'], [0.28, 'slash8'], [0.42, 'slash7'], [1, 'slash9']],
    cues: [[0.07, (p) => { p.push(430); Sound.swing(2); FX.dust(p.x - p.dir * 14, p.y, 3); }],
      [0.13, (p) => {
        p.fx('thrust', -10, { z: -4 }); FX.play('cleave', p.x + p.dir * 4, p.y + 2, { dir: p.dir });
        FX.debris(p.x + p.dir * 44, p.y, [COLOR.slate, COLOR.crimson], 8);
        p.slash({ mult: 2.2, x0: -12, x1: 88, dy: 36, kb: 240, launch: 130, stop: 0.11, shake: 6, big: true, gain: 6 });
      }]],
  },
  // 월영섬(대쉬 베기): 몸을 낮췄다가 적들을 뚫고 지나가며 베고, 지나온 자리에서 뒤늦게 칼자국이 터진다.
  skill1: {
    dur: 0.92, chain: 0.62, free: 0.68, safe: true, pass: true, glide: [0.16, 0.32, 200],
    poses: [[0.06, 'rush1'], [0.11, 'rush2'], [0.16, 'rush3'], [0.2, 'rush4'], [0.25, 'rush5'], [0.48, 'rush6'], [0.68, 'rush7'], [1, 'rush4']],
    cues: [[0, (p) => { FX.play('blink', p.x, p.y, { layer: 'under' }); FX.light(p.x, p.y, 110, COLOR.violet, 0.3, 0.3); FX.darken(0.7); }],
      [0.16, (p) => {
        p.marks = World.foes.filter((f) => !f.dead && (f.x - p.x) * p.dir > -14 && (f.x - p.x) * p.dir < 270 && Math.abs(f.y - p.y) < 34);
        FX.play('smoke', p.x, p.y, { layer: 'under' }); FX.dust(p.x, p.y, 3); Sound.flash(); FX.shake = 3;
      }],
      [0.26, (p) => {
        FX.light(p.x, p.y, 190, COLOR.violet, 0.35, 0.4); Sound.swing(3);
        for (let i = 0; i < 3; i++) FX.play('thrust', p.x + p.dir * (i * 62 - 150), p.y + 1 - i * 2, { dir: p.dir, z: i * 5 - 6, dur: 0.3 + i * 0.05 });
        const foes = p.marks;
        if (!foes.length) return;
        strike(p, { only: foes, mult: 0.9, kb: 10, stop: 0.08, shake: 4, gain: 0 });
        for (let i = 0; i < 4; i++) FX.after(0.16 + i * 0.06, () => {
          const side = i & 1 ? -1 : 1;
          for (const f of foes) if (!f.dead) FX.play(['claw', 'cross', 'claw', 'cross'][i], f.x - side * (i & 1 ? 22 : 28), f.y + 2, { z: f.z, dir: side });
          if (i === 3) FX.light(foes[0].x, foes[0].y, 190, COLOR.crimson, 0.45, 0.4);
          strike(p, i === 3
            ? { only: foes, mult: 1.7, kb: 190, launch: 90, stop: 0.09, shake: 6, big: true, gain: 0 }
            : { only: foes, mult: 0.5, kb: 10, stop: 0.02, shake: 2, gain: 0 });
        });
      }]],
  },
  // 흑야(회전 베기): 주변이 어두워지고 두 칼로 몰아치듯 돌며 적을 끌어들인 뒤, 마지막에 크게 베어 날린다.
  skill2: {
    dur: 1.34, chain: 1.1, free: 1.14, safe: true, spin: [0.14, 0.88, 0.05, ['spin3', 'spin4', 'spin7', 'spin8', 'spin9']],
    poses: [[0.07, 'spin1'], [0.14, 'spin2'], [0.9, 'spin4'], [1.02, 'spin8'], [1.12, 'spin5'], [1.24, 'spin6'], [2, 'spin1']],
    cues: [[0, (p) => { FX.darken(1.1); Sound.dark(); FX.light(p.x, p.y, 200, COLOR.violet, 1.1, 0.3); FX.play('hole', 0, -1, { follow: p, z: -36, layer: 'under', fade: 0.12 }); }],
      ...[0.17, 0.29, 0.41, 0.53, 0.65, 0.77].map((t, i) => [t, (p) => {
        Sound.swing(i % 3); FX.light(p.x, p.y, 130, COLOR.crimson, 0.2, 0.3); FX.dust(p.x, p.y);
        const side = i & 1 ? -1 : 1;
        FX.play(i % 3 === 2 ? 'spin' : 'reap', p.x, p.y + 6, { dir: side, z: (i % 3) * 5 });
        strike(p, { r: 66, mult: 0.55, kb: -90, stop: 0.03, shake: 3, gain: 0 });
      }]),
      [0.92, (p) => {
        FX.sprite(Art.shock, p.x, p.y, { dur: 0.45, layer: 'ground' });
        FX.play('doom', p.x, p.y, { layer: 'under' }); FX.play('ring', p.x, p.y + 2, { layer: 'ground' }); FX.play('spin', p.x, p.y + 4, { dir: p.dir }); FX.play('spin', p.x, p.y + 4, { dir: -p.dir, z: 16 });
        FX.light(p.x, p.y, 230, COLOR.crimson, 0.5, 0.5); FX.debris(p.x, p.y, [COLOR.crimson, COLOR.wine, COLOR.slate], 20);
        FX.flash = 0.35; Sound.slam();
        strike(p, { r: 92, mult: 2.8, kb: 270, launch: 160, stop: 0.13, shake: 8, big: true, gain: 0 });
      }]],
  },
  /* 궁극기 혈월(BLOOD MOON). 기범의 그림과 설명을 따른 다섯 단계다.
     발동: 붉은 잔상, 돌진: 검붉은 잔상과 함께 순간 이동, 회전: 붉고 흰 거대한 초승달, 폭발: 보랏빛과 붉은 기둥, 마무리: 연기가 걷히고 기본 자세 */
  ult: {
    dur: 2.62, chain: 2.3, free: 2.36, safe: true, pass: true, glide: [0.42, 0.56, (p) => (p.target ? clamp((p.target.x - p.x) * p.dir - 14, 0, 200) : 110)],
    spin: [0.56, 1.42, 0.072, ['ult4', 'ult5', 'ult6', 'ult7']],
    poses: [[0.2, 'ult1'], [0.42, 'ult2'], [0.56, 'ult3'], [1.62, 'ult8'], [1.98, 'ult9'], [2.18, 'ult10'], [2.38, 'ult12'], [2.5, 'ult14'], [3, 'ult13']],
    cues: [[0, (p) => {
      FX.darken(2.2); Sound.dark(); FX.shake = 3;
      FX.play('moon', 0, -2, { follow: { get x() { return p.x; }, get y() { return p.y; }, z: 0 }, z: 92, layer: 'under', dur: 2.3, fade: 0.2 });
      FX.light(p.x, p.y, 230, COLOR.crimson, 1.4, 0.5); FX.text('BLOOD MOON', p.x, p.y, -60, COLOR.ember, 2, 1.4);
      for (let i = 0; i < 6; i++) FX.after(i * 0.06, () => { for (const k of [-1, 1]) FX.ghost({ x: p.x + k * (10 + i * 5), y: p.y, z: 0, dir: p.dir }, Art.ghostRed, p.pose, {}, 0.3); });
    }],
    [0.2, (p) => { FX.play('ring', p.x, p.y + 1, { layer: 'ground', dur: 0.4 }); Sound.warn(); }],
    [0.42, (p) => { FX.play('blink', p.x, p.y, { layer: 'under' }); FX.dust(p.x, p.y, 4); Sound.flash(); FX.shake = 4; }],
    [0.54, (p) => {
      for (let i = 0; i < 3; i++) FX.play('thrust', p.x + p.dir * (i * 50 - 130), p.y + 1 - i * 2, { dir: p.dir, z: i * 5 - 6 });
      strike(p, { x0: -150, x1: 60, dy: 34, mult: 1, kb: 20, stop: 0.07, shake: 4, gain: 0 });
    }],
    ...[0.6, 0.72, 0.84, 0.96, 1.08, 1.2, 1.32].map((t, i) => [t, (p) => {
      const side = i & 1 ? -1 : 1;
      FX.play('reap', p.x, p.y + 8, { dir: side, z: (i % 3) * 7 }); FX.play(i & 1 ? 'spin' : 'slash', p.x - side * 6, p.y + 3, { dir: side, z: 4 + (i % 2) * 8, layer: 'under' });
      FX.light(p.x, p.y, 170, i & 1 ? COLOR.violet : COLOR.crimson, 0.22, 0.4); Sound.swing(i % 4);
      strike(p, { r: 78, mult: 0.6, kb: -80, stop: 0.025, shake: 3, gain: 0 });
    }]),
    [1.42, (p) => { FX.play('hole', p.x, p.y - 1, { z: -30, layer: 'under', dur: 0.26, fade: 0.08 }); FX.light(p.x, p.y, 200, COLOR.moon, 0.25, 0.5); Sound.just(); }],
    [1.62, (p) => {
      // 폭발: 한가운데에서 바깥으로 기둥이 차례로 솟는다.
      FX.flash = 0.4; Sound.slam(); FX.play('slam', p.x, p.y + 1, { layer: 'under' }); FX.play('ring', p.x, p.y + 2, { layer: 'ground' });
      FX.sprite(Art.shock, p.x, p.y, { dur: 0.55, layer: 'ground' });
      for (let i = 0; i < 6; i++) {
        const c = Math.cos((i / 6) * TAU), k = Math.sin((i / 6) * TAU), x = p.x + c * 84, y = p.y + k * 84 * DEPTH;
        FX.after(0.05 + i * 0.045, () => { FX.play(i & 1 ? 'pillar2' : 'pillar', x, y, { layer: k < 0 ? 'under' : 'over' }); FX.light(x, y, 120, i & 1 ? COLOR.violet : COLOR.crimson, 0.4, 0.5); if (!(i & 1)) Sound.slam(); });
      }
      FX.light(p.x, p.y, 300, COLOR.crimson, 0.9, 0.6); FX.debris(p.x, p.y, [COLOR.crimson, COLOR.violet, COLOR.wine, COLOR.slate], 34);
      strike(p, { r: 140, mult: 5, kb: 240, launch: 230, stop: 0.16, shake: 11, big: true, gain: 0 });
    }],
    [1.86, (p) => strike(p, { r: 140, mult: 2, kb: 120, launch: 120, stop: 0.06, shake: 7, big: true, gain: 0 })],
    [2.18, (p) => { for (const k of [-24, 0, 24]) FX.play('smoke', p.x + k, p.y - 2, { layer: 'under' }); }]],
  },
  // 공중 베기: 떨어지는 동안 한 번 쓸 수 있다.
  airAtk: {
    dur: 0.42, chain: 0.42, free: 0.42, poses: [[0.07, 'aerial5'], [0.2, 'aerial6'], [0.32, 'aerial8'], [1, 'aerial9']],
    cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); Sound.swing(2); }],
      [0.08, (p) => {
        FX.play('spin', 0, 4, { follow: p, dir: p.dir, z: -8 }); FX.light(p.x + p.dir * 20, p.y, 120, COLOR.violet, 0.22, 0.3);
        strike(p, { x0: -26, x1: 64, dy: 34, mult: 1.3, kb: 110, launch: 60, stop: 0.06, shake: 3 });
      }]],
  },
  dodge: {
    dur: 0.32, chain: 0.2, free: 0.28, pass: true, poses: [[0.05, 'dash9'], [0.11, 'dash2'], [0.22, 'dash8'], [1, 'dash7']],
    cues: [],
  },
};
const SKILLS = { skill1: { mp: 20, cd: 3 }, skill2: { mp: 40, cd: 9 }, ult: { mp: 60, cd: 20 } };

class Actor {
  constructor(x, y) { Object.assign(this, { x, y, z: 0, vx: 0, vy: 0, vz: 0, dir: 1, white: 0, r: 10 }); }
  physics(dt, friction = 9) {
    const k = Math.exp(-friction * dt);
    this.x += this.vx * dt; this.y += this.vy * dt; this.vx *= k; this.vy *= k;
    Arena.clampInside(this);
    this.white = Math.max(0, this.white - dt);
  }
}

// 바라보는 방향별 프레임. walk, run: [이름, 프레임 수, 한 바퀴의 걸음 수], air: [올라갈 때, 내려올 때]
const MOVES = {
  side: { idle: ['idleS0', 'idleS1'], walk: ['walkS', 4, 2], run: ['runS', 6, 1], air: ['aerial4', 'aerial9'] },
  diagF: { idle: ['idleD'], walk: ['walkD', 4, 2], run: ['runD', 6, 1], air: ['aerial4', 'aerial9'] },
  front: { idle: ['idleF'], walk: ['walkF', 4, 2], run: ['runF', 6, 2], air: ['aerial1', 'aerial10'] },
  back: { idle: ['idleB'], walk: ['walkB', 4, 2], run: ['runB', 6, 2], air: ['runB5', 'runB1'] },
  diagB: { idle: ['idleU'], walk: ['walkU', 4, 2], run: ['runU', 4, 1], air: ['runU3', 'runU1'] },
};

class Player extends Actor {
  constructor(x, y) {
    super(x, y);
    Object.assign(this, { lv: 1, exp: 0, maxHp: 120, hp: 120, maxMp: 100, mp: 60, atk: 14, crit: 0.15 });
    Object.assign(this, { act: null, name: '', t: 0, cue: 0, step: 0, stepT: 0, stride: 0, dodgeCd: 0, safe: 0, hurtT: 0, downT: 0, ghostT: 0, turn: 1, face: 'side', air: false, airUsed: false, target: null, glide: 0, marks: [], cd: { skill1: 0, skill2: 0, ult: 0 }, pose: 'idleS0', opt: {} });
  }
  get need() { return 60 + (this.lv - 1) * 45; }
  // 앞으로 내딛는다. 노리는 적이 멀면 칼이 닿을 만큼 더 나아가고, 바로 앞이면 조금만 움직인다.
  push(v) {
    const gap = this.target ? (this.target.x - this.x) * this.dir : -1;
    this.vx = this.dir * (gap < 0 ? v : gap < 36 ? v * 0.3 : clamp((gap - 36) * 9, v * 0.5, 680));
  }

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

  // 몸에 붙어 따라다니는 이펙트. ahead: 앞쪽으로 떨어진 거리
  fx(name, ahead, opts) { FX.play(name, this.dir * ahead, 1, { follow: this, dir: this.dir, ...opts }); }

  slash(spec) {
    FX.light(this.x + this.dir * 34, this.y, 96, COLOR.violet, 0.18, 0.25);
    strike(this, spec);
  }

  start(name) {
    this.face = 'side';
    this.act = ACTIONS[name]; this.name = name; this.t = 0; this.cue = 0; this.turn = 1;
    const go = this.act.glide?.[2]; this.glide = typeof go === 'function' ? go(this) : go;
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
    this.target = best;
    if (!best) return;
    if (Math.abs(best.x - this.x) > 6) this.dir = Math.sign(best.x - this.x);
    this.vy += clamp((best.y + 1 - this.y) * 7, -150, 150);
  }

  tryActions(mv) {
    const a = this.act, isAtk = a && this.name.startsWith('atk');
    if (this.air) { // 공중에서는 베기 한 번만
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
      FX.play('blink', this.x, this.y, { layer: 'under' }); FX.dust(this.x, this.y, 2);
      Sound.dodge();
      return;
    }
    for (const s in SKILLS) {
      if (!(!a || isAtk || this.t > a.chain) || !Input.take(s)) continue;
      const def = SKILLS[s];
      if (this.cd[s] > 0 || this.mp < def.mp) { Sound.empty(); FX.text(this.cd[s] > 0 ? 'WAIT' : 'NO MP', this.x, this.y, 60, COLOR.silver); continue; }
      this.mp -= def.mp; this.cd[s] = def.cd;
      this.aim(mv); this.vx = 0; this.start(s); this.step = 0;
      return;
    }
    if ((!a || this.t >= a.chain) && (Input.take('attack', 0.3) || Input.held.has('attack'))) {
      this.aim(mv);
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
      this.opt = {};
      this.pose = this.downT > 1.65 ? 'hit4' : this.downT > 1.5 || this.downT < 0.3 ? 'hit8' : 'hit9';
      if ((this.downT -= dt) <= 0) { this.hp = this.maxHp; this.safe = 1.5; FX.light(this.x, this.y, 140, COLOR.moon, 0.6); }
      this.physics(dt); return;
    }
    if (this.hurtT > 0) {
      this.hurtT -= dt; this.pose = this.hurtT > 0.18 ? 'hit3' : 'hit4'; this.opt = {};
      this.physics(dt); return;
    }

    this.tryActions(mv);
    if (this.air) this.fly(dt);
    if (this.act) this.runAction(dt, mv); else this.locomotion(dt, mv);
    this.physics(dt, this.act ? 9 : 0);

    // 적과 겹치지 않게 살짝 밀어낸다.
    if (!this.act?.pass) for (const f of World.foes) {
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
    if (a.spin && this.t > a.spin[0] && this.t < a.spin[1]) { // 좌우로 번갈아 뒤집어 회전시킨다
      const k = ((this.t - a.spin[0]) / a.spin[2]) | 0, list = a.spin[3];
      this.pose = list[k % list.length]; this.opt = {}; this.turn = k & 1 ? -1 : 1;
    } else this.turn = 1;
    if (a.safe) this.safe = Math.max(this.safe, 0.05);
    if (!this.air) this.z = 0;
    if (a.air) { const u = (this.t - a.air[0]) / (a.air[1] - a.air[0]); if (u > 0 && u < 1) this.z = a.air[2] * 4 * u * (1 - u) ** 0.7 * 0.62; }
    const gliding = a.glide && this.t > a.glide[0] && this.t <= a.glide[1];
    if (gliding) { this.x += (this.dir * this.glide * dt) / (a.glide[1] - a.glide[0]); Arena.clampInside(this); }
    if (((this.name === 'dodge' && this.t < 0.22) || gliding) && (this.ghostT -= dt) <= 0) { this.ghostT = 0.033; FX.ghost(this, this.name === 'ult' ? Art.ghostRed : Art.ghost, this.pose, this.opt); }
    if (this.t >= a.dur || (mv.on && this.t >= a.free)) {
      this.stepT = 0.3; this.act = null; this.turn = 1; if (!this.air) this.z = 0;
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
    const fast = Input.held.has('run'), speed = fast ? 205 : 118;
    const k = 1 - Math.exp(-dt * (this.air ? 5 : mv.on ? 14 : 18));
    this.vx = lerp(this.vx, mv.x * speed, k); this.vy = lerp(this.vy, mv.y * speed * DEPTH, k);
    this.opt = {};
    if (Math.abs(mv.x) > 0.15) this.dir = Math.sign(mv.x);
    if (this.air) { this.pose = MOVES[this.face].air[this.vz > 0 ? 0 : 1]; return; }
    if (!mv.on) {
      const { idle } = MOVES[this.face], breath = World.time % 1.5 < 0.85 ? 0 : 1;
      this.stride = 0; this.pose = idle[breath] || idle[0];
      if (breath && !idle[1]) this.opt = { squash: 0.98 };
      return;
    }
    // 여덟 방향: 옆, 앞, 뒤, 대각선 앞(diagF), 대각선 뒤(diagB). 왼쪽은 좌우로 뒤집어 그린다.
    const ax = Math.abs(mv.x), ay = Math.abs(mv.y);
    this.face = ax > ay * 2.4 ? 'side' : ay > ax * 2.4 ? (mv.y < 0 ? 'back' : 'front') : mv.y < 0 ? 'diagB' : 'diagF';
    const [name, frames, steps] = MOVES[this.face][fast ? 'run' : 'walk'], before = this.stride | 0;
    this.stride += dt * (fast ? 3.8 : 3.4); // stride 1 이 한 걸음
    this.pose = name + ((((this.stride / steps) % 1) * frames) | 0);
    if (fast && (this.stride | 0) !== before) FX.dust(this.x - this.dir * 12, this.y);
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
    this.hp -= dmg; this.act = null; this.turn = 1; this.z = this.vz = 0; this.air = false; this.hurtT = 0.28; this.safe = 0.8; this.white = 0.09;
    this.vx = dir * 210; World.combo = 0; World.comboDmg = 0;
    FX.text(dmg, this.x, this.y, 56, COLOR.ember, 1); FX.sprite(Art.redBurst, this.x, this.y + 1, { z: 26, dir, dur: 0.18 });
    FX.sparks(this.x, this.y, 26, dir, 10, [COLOR.crimson, COLOR.ember, COLOR.wine]);
    FX.shake = 5; World.hitStop(0.07); Sound.hurt();
    if (this.hp <= 0) { this.hp = 0; this.hurtT = 0; this.downT = 1.8; }
  }

  draw(g, cam) {
    if (this.safe > 0 && !this.act && this.hurtT <= 0 && this.downT <= 0 && ((World.time * 24) | 0) & 1) return;
    drawFrame(g, this.white > 0 ? Art.flash : Art.noir, this.pose, this.x - cam.x, this.y - this.z - cam.y, this.dir * this.turn, this.opt);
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
    Object.assign(this, { hp: 340, max: 340, exp: 55, power: 18, state: 'spawn', t: 0, cd: 1, poise: 0, bar: 0, dead: false, stride: 0, pose: 'rush1', opt: {}, dash: false, hit: false });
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
      case 'spawn': this.pose = 'rush1'; if (this.t > 0.6) this.set('walk'); break;
      case 'stun': this.pose = 'hit4'; if (this.t > this.stun && this.z <= 0) { this.set('walk'); this.cd = Math.min(this.cd, 0.5); } break;
      case 'walk': {
        face();
        const tx = p.x - this.dir * 50, wait = this.cd > 0.2;
        const gx = tx - this.x, gy = dy, d = Math.hypot(gx, gy / DEPTH), v = wait ? 46 : 92;
        if (d > 6) { this.vx = lerp(this.vx, (gx / d) * v, 0.2); this.vy = lerp(this.vy, (gy / d) * v, 0.2); this.stride += dt * v * 0.06; this.pose = 'walkS' + ((this.stride | 0) % 4); }
        else this.pose = World.time % 1 < 0.5 ? 'idleS0' : 'idleS1';
        if (p.downT > 0) break;
        if (this.cd <= 0 && Math.abs(dy) < 16 && Math.abs(dx) < 74) { this.dash = false; this.set('ready'); Sound.warn(); }
        else if (this.cd <= 0 && Math.abs(dy) < 12 && Math.abs(dx) < 190 && this.t > 0.8) { this.dash = true; this.set('ready'); Sound.warn(); }
        break;
      }
      case 'ready':
        this.pose = 'rush2'; this.vx *= 0.8; this.vy *= 0.8;
        if (this.t < 0.25) face();
        if (this.t > (this.dash ? 0.62 : 0.5)) {
          this.set('swing'); this.hit = false; this.vx = this.dir * (this.dash ? 900 : 230);
          if (this.dash) FX.sprite(Art.redline, this.x + this.dir * 90, this.y + 1, { z: 25, dir: this.dir, dur: 0.3 });
          FX.light(this.x + this.dir * 40, this.y, 120, COLOR.crimson, 0.25, 0.4); Sound.swing(0);
          if (groundDist(p, this) < (this.dash ? 230 : 120)) p.justDodge();
        }
        break;
      case 'swing': {
        this.pose = this.dash ? (this.t < 0.12 ? 'rush5' : 'rush6') : this.t < 0.16 ? 'slash6' : 'slash7';
        if (this.dash && this.t < 0.14) FX.ghost(this, Art.ghostRed, 'rush5', {}, 0.2);
        const reach = (p.x - this.x) * this.dir;
        if (!this.hit && this.t < 0.14 && reach > -24 && reach < (this.dash ? 44 : 74) && Math.abs(dy) < 24 && p.z < 20) { this.hit = true; p.hurt(Math.round(this.power * rand(0.9, 1.1)), this.dir); }
        if (this.t > 0.26) { this.set('recover'); this.cd = rand(1, 1.8); this.poise = 0; }
        break;
      }
      case 'recover': this.pose = 'slash9'; if (this.t > 0.65) this.set('walk'); break;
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
