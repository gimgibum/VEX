'use strict';
// 플레이어, 훈련용 허수아비, 대련 상대(붉은 그림자)

const World = {
  player: null, foes: [], time: 0, stop: 0, slow: 0, sparring: false,
  combo: 0, comboT: 0, comboDmg: 0, best: 0, total: 0, log: [],

  hitStop(t) { this.stop = Math.max(this.stop, t); },
  record(dmg) {
    this.combo++; this.comboT = 1.8; this.comboDmg += dmg; this.total += dmg;
    this.best = Math.max(this.best, this.combo);
    Hud.milestone(this.combo);
    this.log.push([this.time, dmg]);
  },
  dps() { // 최근 5초 평균
    while (this.log.length && this.time - this.log[0][0] > 5) this.log.shift();
    if (!this.log.length) return 0;
    return this.log.reduce((s, l) => s + l[1], 0) / Math.max(1, this.time - this.log[0][0]);
  },
};

/* 여덟 방향. x, y 는 바닥에서의 방향, face 는 그 방향의 그림(S 옆, D 앞쪽 대각선, F 앞, U 뒤쪽 대각선, B 뒤), dir 은 좌우 뒤집기 */
const DIRS = [['S', 1, 0], ['D', 1, 1], ['F', 0, 1], ['D', -1, 1], ['S', -1, 0], ['U', -1, -1], ['B', 0, -1], ['U', 1, -1]].map(([face, x, y]) => {
  const l = Math.hypot(x, y);
  return { face, x: x / l, y: y / l, dir: x };
});
const dirOf = (x, y) => DIRS[(Math.round((Math.atan2(y, x) / TAU) * 8) + 8) % 8];
const spun = (v, n) => DIRS[(DIRS.indexOf(v) + n) & 7]; // v 에서 45도씩 n번 돈 방향

/* 때리는 범위는 바라보는 쪽 상자(앞으로 x0~x1, 양옆 w) 또는 원(r)이고, 그 안에 있는 적만 맞는다. 맞은 적의 목록을 돌려준다.
   only: 이미 맞은 적에게 뒤늦게 터지는 칼자국, skip: 이번에 이미 때린 적 */
function strike(p, spec) {
  const v = p.look, hits = [];
  for (const f of World.foes) {
    if (f.dead || (spec.only && !spec.only.includes(f)) || spec.skip?.includes(f)) continue;
    const gx = f.x - p.x, gy = (f.y - p.y) / DEPTH, dist = Math.hypot(gx, gy), along = gx * v.x + gy * v.y, across = Math.abs(gy * v.x - gx * v.y);
    if (!(spec.only || (spec.r ? dist < spec.r + f.r : along > spec.x0 - f.r && along < spec.x1 + f.r && across < spec.w + f.r))) continue;
    hits.push(f);
    const behind = f instanceof Shade && !spec.only && !spec.r && f.dir * v.x > 0.5 && f.dir * gx > 0; // 등 뒤를 노린 공격은 반드시 치명타
    const crit = behind || rand() < p.crit, big = spec.big || crit;
    const dmg = Math.round(p.atk * spec.mult * rand(0.9, 1.1) * (crit ? 1.7 : 1));
    if (behind) { FX.text('BACKSTAB', f.x, f.y, 112, COLOR.ember); cutOn(f, 'cross', v); }
    const push = spec.r && dist > 1 ? { x: gx / dist, y: gy / dist } : v; // 원은 바깥으로, 상자는 바라보는 쪽으로 밀린다
    f.hurt(dmg, push, spec);
    World.record(dmg);
    p.mp = Math.min(p.maxMp, p.mp + (spec.gain ?? 3));
    const hz = (f.z || 0) + rand(-7, 7), out = dirOf(push.x, push.y);
    FX.aim(crit ? 'crit' : 'hit', f, out, -4, { z: hz });
    if (big) FX.play('blunt', f.x, f.y + 1, { z: hz });
    FX.sparks(f.x - push.x * 4, f.y + 1, 26 + hz, push, big ? 16 : 9, [COLOR.white, COLOR.moon, COLOR.silver, COLOR.crimson], big ? 1.3 : 1);
    FX.light(f.x, f.y, big ? 120 : 84, big ? COLOR.crimson : COLOR.violet, 0.16);
    if (crit) FX.crit(f, dmg); else FX.text(dmg, f.x, f.y, 62 + (f.z || 0), COLOR.white);
  }
  if (hits.length) {
    World.hitStop(spec.stop ?? 0.055);
    FX.shake = Math.max(FX.shake, spec.shake ?? 2);
    Sound.hit(spec.big);
  }
  return hits;
}
// 적의 몸 위에 v 방향으로 칼자국을 남긴다. 이펙트의 가운데가 몸에 오도록 당겨서 그린다.
function cutOn(f, name, v) { FX.aim(name, f, v, name === 'cross' ? -54 : -28, { z: f.z || 0 }); }

/* 행동 표. poses: [끝나는 시각, 프레임 번호]. 프레임 이름은 동작 이름 + 방향 + 번호이고 목록은 tools/build_sprites.mjs 의 MOTIONS 에 있다.
   베기와 회전은 모션 시트에 그려진 그대로이므로 몸 앞에 다른 이펙트를 덮지 않는다. pixelfx.io 이펙트는 바닥, 몸 뒤, 맞은 적에게만 쓴다.
   cues: [시각, 할 일], chain: 다음 공격으로 이을 수 있는 시각, free: 이동으로 풀 수 있는 시각
   glide: [시작, 끝, 바라보는 쪽으로 나아갈 거리], spin: [시작, 끝, 한 장 시간, 프레임 이름] */
const kick = (p, n) => FX.dust(p.x - p.look.x * 14, p.y - p.look.y * 9, n);
const ACTIONS = {
  atk1: {
    dur: 0.4, chain: 0.24, free: 0.3, poses: [[0.05, 0], [0.11, 1], [0.25, 2], [1, 3]],
    cues: [[0.05, (p) => { p.push(200); Sound.swing(0); }],
      [0.12, (p) => p.slash({ mult: 1, x0: -10, x1: 58, w: 18, kb: 70 })]],
  },
  atk2: {
    dur: 0.42, chain: 0.27, free: 0.32, poses: [[0.05, 0], [0.13, 1], [0.27, 2], [1, 3]],
    cues: [[0.04, (p) => { p.push(190); Sound.swing(1); }],
      [0.14, (p) => p.slash({ mult: 1.15, x0: -10, x1: 64, w: 21, kb: 80 })]],
  },
  atk3: {
    dur: 0.46, chain: 0.3, free: 0.35, poses: [[0.04, 0], [0.15, 1], [0.29, 2], [1, 3]],
    cues: [[0.03, (p) => { p.push(260); Sound.swing(3); kick(p, 2); }],
      [0.06, (p) => p.slash({ mult: 0.7, x0: -10, x1: 66, w: 21, kb: 40, stop: 0.04 })],
      [0.16, (p) => { Sound.swing(1); p.slash({ mult: 0.75, x0: -10, x1: 72, w: 21, kb: 120, stop: 0.06, shake: 3 }); }]],
  },
  atk4: {
    dur: 0.48, chain: 0.32, free: 0.37, poses: [[0.1, 0], [0.16, 1], [0.31, 2], [1, 3]],
    cues: [[0.02, (p) => { p.push(170); Sound.swing(0); }],
      [0.04, (p) => p.slash({ mult: 0.65, x0: -10, x1: 60, w: 20, kb: 30, stop: 0.04 })],
      [0.12, (p) => { p.push(260); kick(p, 2); }],
      [0.17, (p) => { Sound.swing(2); p.slash({ mult: 0.85, x0: -14, x1: 64, w: 21, kb: 110, stop: 0.06, shake: 3 }); }]],
  },
  atk5: {
    dur: 0.54, chain: 0.37, free: 0.42, poses: [[0.05, 0], [0.14, 1], [0.24, 2], [0.36, 3], [1, 4]],
    cues: [[0.03, (p) => { p.push(220); kick(p, 2); }],
      ...[0.06, 0.15, 0.25].map((t, n) => [t, (p) => { Sound.swing(n); p.slash({ mult: 0.6, x0: -10, x1: 66, w: 21, kb: n === 2 ? 110 : 30, stop: 0.035, shake: 2 + (n >> 1) }); }])],
  },
  // 마무리: 두 번 베고 몸을 낮춰 모았다가, 둘레를 터뜨리고 앞을 X 자로 가른다.
  atk6: {
    dur: 0.98, chain: 0.78, free: 0.78, poses: [[0.07, 0], [0.16, 1], [0.25, 2], [0.32, 3], [0.41, 4], [0.55, 5], [0.76, 6], [2, 7]],
    cues: [[0.05, (p) => { p.push(260); kick(p, 3); }],
      [0.08, (p) => { Sound.swing(1); p.slash({ mult: 0.7, x0: -10, x1: 66, w: 21, kb: 20, stop: 0.04 }); }],
      [0.17, (p) => { Sound.swing(2); p.slash({ mult: 0.7, x0: -10, x1: 66, w: 21, kb: 20, stop: 0.04 }); }],
      [0.42, (p) => {
        FX.play('ring', p.x, p.y + 2, { layer: 'ground' }); FX.light(p.x, p.y, 190, COLOR.crimson, 0.3, 0.45); Sound.slam();
        strike(p, { r: 74, mult: 0.9, kb: -40, stop: 0.05, shake: 4 });
      }],
      [0.56, (p) => {
        FX.debris(p.x, p.y, [COLOR.slate, COLOR.crimson], 10);
        FX.light(p.x, p.y, 210, COLOR.violet, 0.3, 0.45); Sound.swing(3);
        strike(p, { r: 78, mult: 2, kb: 240, launch: 130, stop: 0.11, shake: 6, big: true, gain: 6 });
      }]],
  },
  // 월영섬(대쉬 베기). 스킬 첫째 줄: 몸을 낮췄다가 바라보는 쪽으로 꿰뚫고 지나가며 베고, 그 길에서 맞은 적에게 뒤늦게 칼자국이 터진다.
  skill1: {
    dur: 0.98, chain: 0.74, free: 0.78, safe: true, pass: true, glide: [0.16, 0.28, 200],
    poses: [[0.05, 0], [0.13, 1], [0.18, 2], [0.28, 3], [0.38, 4], [0.47, 5], [0.57, 6], [0.76, 7], [2, 8]],
    cues: [[0, (p) => { FX.play('blink', p.x, p.y, { layer: 'under' }); FX.light(p.x, p.y, 110, COLOR.violet, 0.3, 0.3); FX.darken(0.8); }],
      [0.16, (p) => { FX.play('smoke', p.x, p.y, { layer: 'under' }); FX.dust(p.x, p.y, 3); Sound.flash(); FX.shake = 3; }],
      [0.285, (p) => {
        const gone = p.gone(); // 벽에 막히면 덜 나아간다
        FX.light(p.x, p.y, 190, COLOR.violet, 0.35, 0.4); Sound.swing(3);
        for (let i = 0; i < 3; i++) p.burst('thrust', (i / 2) * gone * 0.5 - gone, { dur: 0.3 + i * 0.05, layer: 'under' });
        const foes = strike(p, { x0: -gone - 8, x1: 40, w: 22, mult: 0.9, kb: 10, stop: 0.08, shake: 4, gain: 0 }), v = p.look;
        if (foes.length) for (let i = 0; i < 4; i++) FX.after(0.13 + i * 0.06, () => {
          for (const f of foes) if (!f.dead) cutOn(f, i & 1 ? 'cross' : 'claw', spun(v, [0, 4, 2, 0][i]));
          if (i === 3) FX.light(foes[0].x, foes[0].y, 190, COLOR.crimson, 0.45, 0.4);
          strike(p, i === 3
            ? { only: foes, mult: 1.7, kb: 190, launch: 90, stop: 0.09, shake: 6, big: true, gain: 0 }
            : { only: foes, mult: 0.5, kb: 10, stop: 0.02, shake: 2, gain: 0 });
        });
      }]],
  },
  // 흑야(회전 베기). 스킬 둘째 줄: 두 칼로 몰아치듯 돌며 가까운 적을 끌어들인 뒤, 마지막에 바라보는 쪽으로 붉은 기둥을 세워 날린다.
  skill2: {
    dur: 1.62, chain: 1.36, free: 1.4, safe: true, spin: [0.1, 0.98, 0.11, 'turn'],
    poses: [[0.1, 0], [0.98, 1], [1.18, 2], [1.36, 3], [2, 4]],
    cues: [[0, (p) => { FX.darken(1.3); Sound.dark(); FX.light(p.x, p.y, 200, COLOR.violet, 1.1, 0.3); FX.play('hole', 0, -1, { follow: p, z: -36, layer: 'under', fade: 0.12 }); }],
      ...[0.12, 0.33, 0.44, 0.55, 0.66, 0.77, 0.88].map((t, i) => [t, (p) => {
        Sound.swing(i % 3); FX.light(p.x, p.y, 130, COLOR.crimson, 0.2, 0.3); FX.dust(p.x, p.y);
        strike(p, { r: 68, mult: 0.48, kb: -90, stop: 0.03, shake: 3, gain: 0 });
      }]),
      [0.99, (p) => {
        FX.play('ring', p.x, p.y + 2, { layer: 'ground' });
        (p.look.y > 0.9 ? [100, 128] : [52, 80, 108]).forEach((n, i) => FX.after(i * 0.05, () => p.spike(n)));
        FX.light(p.x, p.y, 230, COLOR.crimson, 0.5, 0.5); FX.debris(p.x, p.y, [COLOR.crimson, COLOR.wine, COLOR.slate], 20);
        FX.flash = 0.35; Sound.slam();
        const near = strike(p, { r: 70, mult: 2.8, kb: 270, launch: 160, stop: 0.13, shake: 8, big: true, gain: 0 }); // 둘레
        strike(p, { x0: 0, x1: 116, w: 34, mult: 2.8, kb: 270, launch: 160, stop: 0.13, shake: 8, big: true, gain: 0, skip: near }); // 바라보는 쪽은 더 멀리
      }]],
  },
  /* 궁극기 혈월(BLOOD MOON). 시트의 마지막 줄을 그려진 순서대로 쓴다.
     발동: 붉은 회오리와 달, 돌진: 검붉은 잔상과 함께 바라보는 쪽으로 순간 이동, 회전, 폭발: 흰 기둥, 붉은 기둥, 큰 폭발, 마무리: 연기가 걷히고 기본 자세 */
  ult: {
    dur: 2.84, chain: 2.5, free: 2.56, safe: true, pass: true, glide: [0.54, 0.66, 120], spin: [0.82, 1.54, 0.09, 'storm'],
    poses: [[0.2, 0], [0.54, 1], [0.66, 2], [0.82, 3], [1.54, 4], [1.7, 5], [1.88, 6], [2.28, 7], [2.5, 8], [4, 9]],
    cues: [[0, (p) => {
      FX.darken(2.4); Sound.dark(); FX.shake = 3;
      FX.light(p.x, p.y, 230, COLOR.crimson, 1.4, 0.5); FX.text('BLOOD MOON', 0, 0, -60, COLOR.ember, 2, 1.4, p);
    }],
    [0.2, (p) => { FX.play('ring', p.x, p.y + 1, { layer: 'ground', dur: 0.4 }); FX.light(p.x, p.y, 240, COLOR.crimson, 0.4, 0.5); Sound.warn(); }],
    [0.54, (p) => { FX.play('blink', p.x, p.y, { layer: 'under' }); FX.dust(p.x, p.y, 4); Sound.flash(); FX.shake = 4; }],
    [0.665, (p) => {
      const gone = p.gone();
      for (let i = 0; i < 3; i++) p.burst('thrust', (i / 2) * gone * 0.5 - gone, { layer: 'under' });
      FX.light(p.x, p.y, 210, COLOR.crimson, 0.3, 0.5); Sound.slam();
      strike(p, { x0: -gone - 8, x1: 60, w: 26, mult: 1, kb: 20, stop: 0.07, shake: 5, gain: 0 });
    }],
    ...[0.83, 0.93, 1.03, 1.13, 1.23, 1.33, 1.43].map((t, i) => [t, (p) => {
      FX.light(p.x, p.y, 170, i & 1 ? COLOR.violet : COLOR.crimson, 0.22, 0.4); Sound.swing(i % 4); FX.dust(p.x, p.y);
      strike(p, { r: 78, mult: 0.6, kb: -80, stop: 0.025, shake: 3, gain: 0 });
    }]),
    [1.54, (p) => { FX.light(p.x, p.y, 220, COLOR.moon, 0.3, 0.5); FX.shake = 4; Sound.just(); }],
    [1.7, (p) => { FX.light(p.x, p.y, 240, COLOR.crimson, 0.3, 0.5); FX.shake = 5; Sound.warn(); }],
    [1.88, (p) => {
      // 폭발: 바라보는 쪽부터 양옆으로 기둥이 차례로 솟는다.
      FX.flash = 0.4; Sound.slam(); FX.play('slam', p.x, p.y + 1, { layer: 'under' }); FX.play('ring', p.x, p.y + 2, { layer: 'ground' });
      [0, 1, 7, 2, 6, 3, 5, 4].forEach((n, i) => {
        const v = spun(p.look, n), x = p.x + v.x * 96, y = p.y + v.y * 96 * DEPTH;
        FX.after(0.05 + i * 0.04, () => { FX.play(i & 1 ? 'pillar2' : 'pillar', x, y, { layer: v.y > 0 && v.x ? 'over' : 'under' }); FX.light(x, y, 120, i & 1 ? COLOR.violet : COLOR.crimson, 0.4, 0.5); if (!(i & 1)) Sound.slam(); });
      });
      FX.light(p.x, p.y, 300, COLOR.crimson, 0.9, 0.6); FX.debris(p.x, p.y, [COLOR.crimson, COLOR.violet, COLOR.wine, COLOR.slate], 34);
      strike(p, { r: 132, mult: 5, kb: 240, launch: 230, stop: 0.16, shake: 11, big: true, gain: 0 });
    }],
    [2.12, (p) => strike(p, { r: 132, mult: 2, kb: 120, launch: 120, stop: 0.06, shake: 7, big: true, gain: 0 })],
    [2.32, (p) => { for (const k of [-24, 0, 24]) FX.play('smoke', p.x + k, p.y - 2, { layer: 'under' }); }]],
  },
  // 공중 베기: 떨어지는 동안 한 번 쓸 수 있다.
  airAtk: {
    dur: 0.42, chain: 0.42, free: 0.42, poses: [[0.06, 0], [0.22, 1], [0.33, 2], [1, 3]],
    cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); Sound.swing(2); }],
      [0.08, (p) => {
        FX.light(p.x + p.look.x * 20, p.y + p.look.y * 14, 120, COLOR.violet, 0.22, 0.3);
        strike(p, { x0: -16, x1: 64, w: 21, mult: 1.3, kb: 110, launch: 60, stop: 0.06, shake: 3 });
      }]],
  },
  dodge: { dur: 0.36, chain: 0.22, free: 0.3, pass: true, poses: [[0.05, 0], [0.1, 1], [0.16, 2], [0.23, 3], [1, 4]], cues: [] },
};
const COMBO = 6; // 이어지는 기본 공격의 수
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

// 방향별 프레임. idle: 프레임 수, walk, run: [이름, 프레임 수, 한 바퀴의 걸음 수]
const MOVES = {
  S: { idle: 1, walk: ['walkS', 4, 2], run: ['runS', 6, 1] },
  D: { idle: 1, walk: ['walkD', 4, 2], run: ['runD', 6, 1] },
  F: { idle: 4, walk: ['walkF', 4, 2], run: ['runF', 6, 2] },
  U: { idle: 1, walk: ['walkU', 4, 2], run: ['runU', 4, 1] },
  B: { idle: 2, walk: ['walkB', 4, 2], run: ['runB', 6, 2] },
};

// 서 있는 모습. 그림이 여러 장이면 차례로 넘기고, 한 장이면 윗몸만 한 도트 오르내린다.
function stand(a, face) {
  const n = MOVES[face].idle, t = World.time % 2;
  a.pose = 'idle' + face + (n > 1 ? ((t / 2) * n) | 0 : 0); a.opt = { bob: n === 1 && t > 1.1 ? 1 : 0 };
}

class Player extends Actor {
  constructor(x, y) {
    super(x, y);
    Object.assign(this, { lv: 1, exp: 0, maxHp: 120, hp: 120, maxMp: 100, mp: 60, atk: 14, crit: 0.15 });
    Object.assign(this, { act: null, name: '', t: 0, cue: 0, step: 0, stepT: 0, stride: 0, dodgeCd: 0, safe: 0, hurtT: 0, downT: 0, ghostT: 0, look: DIRS[0], want: null, wantT: 0, from: { x, y }, landT: 0, air: false, airUsed: false, cd: { skill1: 0, skill2: 0, ult: 0 }, pose: 'idleS0', opt: {} });
  }
  get need() { return 60 + (this.lv - 1) * 45; }
  // 바라보는 쪽으로 내딛는다.
  push(v) { this.vx = this.look.x * v; this.vy = this.look.y * v * DEPTH; }
  ahead(n) { return { x: this.x + this.look.x * n, y: this.y + this.look.y * n * DEPTH }; }
  gone() { return groundDist(this, this.from); } // 돌진으로 실제 나아간 거리
  turnTo(v) { this.look = v; if (v.dir) this.dir = v.dir; }

  gainExp(n) {
    this.exp += n;
    while (this.exp >= this.need) {
      this.exp -= this.need; this.lv++;
      this.maxHp += 12; this.hp = this.maxHp; this.maxMp += 4; this.mp = this.maxMp; this.atk += 3;
      FX.play('levelup', 0, 1, { follow: this });
      FX.light(this.x, this.y, 180, COLOR.gold, 0.7, 0.35);
      Sound.level();
    }
  }

  // 그 자리에 남는 이펙트. 뒤쪽으로 나가는 것은 캐릭터 뒤에 그린다.
  burst(name, ahead, o) { FX.aim(name, this, this.look, ahead, { layer: this.look.y < 0 ? this : 'over', ...o }); }

  // 시트에 그려진 붉은 기둥을 바라보는 쪽 바닥에 세운다.
  spike(ahead) {
    const at = this.ahead(ahead);
    FX.sprite([Art.spike], at.x, at.y, { dir: this.dir, dur: 0.34, fade: 0.1, layer: this.look.y > 0 ? 'over' : 'under' }); FX.play('crash', at.x, at.y, { layer: 'under' }); FX.light(at.x, at.y, 110, COLOR.crimson, 0.3, 0.4);
  }

  slash(spec) {
    const at = this.ahead(34);
    FX.light(at.x, at.y, 96, COLOR.violet, 0.18, 0.25);
    strike(this, spec);
  }

  start(name) {
    this.act = ACTIONS[name]; this.name = name; this.t = 0; this.cue = 0; this.from = { x: this.x, y: this.y };
  }

  // 공격 방향: 마우스로 누르면 커서 쪽, 아니면 누르고 있는 이동 방향, 둘 다 없으면 보고 있는 쪽. 적의 위치는 보지 않는다.
  aim(mouse) {
    if (mouse && Input.aim) this.turnTo(dirOf(Input.aim.x / View.unit + View.cam.x - this.x, (Input.aim.y / View.unit + View.cam.y - (this.y - this.z - 24)) / DEPTH));
    else if (this.want) this.turnTo(this.want);
  }
  // 이동 입력이 가리키는 방향. 대각선으로 가다가 두 키를 조금 어긋나게 떼어도 대각선이 유지된다.
  steer(mv, dt) {
    const to = mv.on ? dirOf(mv.x, mv.y) : null, w = this.want;
    this.wantT = to === w ? 0 : this.wantT + dt;
    if (!to || !w || !(w.x && w.y) || w.x * to.x + w.y * to.y < 0.7 || this.wantT > 0.07) { this.want = to; this.wantT = 0; }
  }

  tryActions(mv) {
    const a = this.act, isAtk = a && this.name.startsWith('atk');
    if (this.air) { // 공중에서는 베기 한 번만
      if (!a && !this.airUsed && Input.take('attack', 0.2)) { this.airUsed = true; this.aim(true); this.start('airAtk'); }
      return;
    }
    if ((!a || this.t > a.chain) && Input.take('jump')) {
      this.act = null; this.air = true; this.airUsed = false; this.vz = 290;
      FX.dust(this.x, this.y, 2); Sound.jump();
      return;
    }
    if (this.dodgeCd <= 0 && (!a || isAtk || (this.name !== 'dodge' && this.t > a.chain)) && Input.take('dodge')) {
      if (this.want) this.turnTo(this.want);
      const { x, y } = mv.on ? mv : this.look;
      this.start('dodge');
      this.vx = x * 520; this.vy = y * 520 * DEPTH; this.dodgeCd = 0.5; this.safe = 0.26; this.ghostT = 0;
      FX.play('blink', this.x, this.y, { layer: 'under' }); FX.dust(this.x, this.y, 2);
      Sound.dodge();
      return;
    }
    for (const s in SKILLS) {
      if (!(!a || isAtk || this.t > a.chain) || !Input.take(s)) continue;
      const def = SKILLS[s];
      if (this.cd[s] > 0 || this.mp < def.mp) { Sound.empty(); FX.text(this.cd[s] > 0 ? 'WAIT' : 'NO MP', this.x, this.y, 72, COLOR.silver); continue; }
      this.mp -= def.mp; this.cd[s] = def.cd;
      this.aim(Input.mouse); this.vx = this.vy = 0; this.start(s); this.step = 0;
      return;
    }
    if ((!a || this.t >= a.chain) && (Input.take('attack', 0.3) || Input.held.has('attack'))) {
      this.aim(true);
      this.step = (isAtk || this.stepT > 0) && this.step < COMBO ? this.step + 1 : 1;
      this.start('atk' + this.step);
    }
  }

  update(dt) {
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    this.dodgeCd -= dt; this.landT -= dt; this.safe -= dt; this.stepT -= dt;
    this.mp = Math.min(this.maxMp, this.mp + dt * 3);
    const mv = Input.move();
    this.steer(mv, dt);

    if (this.downT > 0) {
      this.opt = {};
      this.pose = this.downT > 1.65 ? 'hit4' : this.downT > 1.5 || this.downT < 0.3 ? 'hit8' : 'hit9';
      if ((this.downT -= dt) <= 0) { this.hp = this.maxHp; this.safe = 1.5; FX.play('revive', this.x, this.y + 1); FX.light(this.x, this.y, 140, COLOR.moon, 0.6); }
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

    // 적은 뚫고 지나갈 수 없다. 겹치면 밀려난다. 돌진과 회피는 지나간다.
    if (!this.act?.pass && this.z < 30) for (const f of World.foes) {
      const dx = this.x - f.x, dy = (this.y - f.y) / DEPTH, d = Math.hypot(dx, dy), k = Math.min(20 - d, 8);
      if (f.dead || k <= 0) continue;
      const [nx, ny] = d > 0.5 ? [dx / d, dy / d] : [-this.look.x, -this.look.y];
      this.x += nx * k; this.y += ny * k * DEPTH;
    }
  }

  runAction(dt, mv) {
    const a = this.act;
    this.t += dt;
    while (this.cue < a.cues.length && this.t >= a.cues[this.cue][0]) { a.cues[this.cue++][1](this); if (this.act !== a) return; }
    const p = a.poses.find((q) => this.t < q[0]) || a.poses[a.poses.length - 1];
    this.pose = this.name + this.look.face + p[1]; this.opt = {};
    if (a.spin && this.t > a.spin[0] && this.t < a.spin[1]) this.pose = a.spin[3] + ((((this.t - a.spin[0]) / a.spin[2]) | 0) % 8);
    if (a.safe) this.safe = Math.max(this.safe, 0.05);
    if (!this.air) this.z = 0;
    const gliding = a.glide && this.t > a.glide[0] && this.t <= a.glide[1];
    if (gliding) { const k = (a.glide[2] * dt) / (a.glide[1] - a.glide[0]); this.x += this.look.x * k; this.y += this.look.y * k * DEPTH; Arena.clampInside(this); }
    if (((this.name === 'dodge' && this.t < 0.24) || gliding) && (this.ghostT -= dt) <= 0) { this.ghostT = 0.033; FX.ghost(this, this.name === 'ult' ? Art.ghostRed : Art.ghost, this.pose, this.opt); }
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
    this.landT = 0.12; FX.play('land', this.x, this.y, { layer: 'under' }); Sound.land();
  }

  locomotion(dt, mv) {
    const fast = Input.held.has('run'), speed = fast ? 205 : 118;
    const k = 1 - Math.exp(-dt * (this.air ? 5 : mv.on ? 14 : 18));
    this.vx = lerp(this.vx, mv.x * speed, k); this.vy = lerp(this.vy, mv.y * speed * DEPTH, k);
    this.opt = {};
    if (this.want) this.turnTo(this.want);
    const { face } = this.look;
    if (this.air) { this.pose = 'air' + face + (this.vz > 0 ? 0 : 1); return; }
    if (!mv.on) {
      this.stride = 0; stand(this, face);
      if (this.landT > 0 && 'SD'.includes(face)) { this.pose = 'land'; this.opt = {}; }
      return;
    }
    const [name, frames, steps] = MOVES[face][fast ? 'run' : 'walk'], before = this.stride | 0;
    this.stride += dt * (fast ? 3.8 : 3.4); // stride 1 이 한 걸음
    this.pose = name + ((((this.stride / steps) % 1) * frames) | 0);
    if (fast && (this.stride | 0) !== before) FX.dust(this.x - this.look.x * 12, this.y - this.look.y * 6);
  }

  // 공격이 나오는 순간에 회피 중이었다면 적이 잠시 느려지고 마나를 얻는다.
  justDodge() {
    if (this.name !== 'dodge' || !this.act || World.slow > 0) return;
    World.slow = 0.9; this.mp = Math.min(this.maxMp, this.mp + 20); this.dodgeCd = 0;
    FX.text('JUST', this.x, this.y, 74, COLOR.moon, 2, 0.9); FX.play('clock', this.x, this.y + 14, { layer: 'under' }); FX.light(this.x, this.y, 170, COLOR.moon, 0.6, 0.3); FX.darken(0.6);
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
    FX.text(dmg, this.x, this.y, 68, COLOR.ember, 1); FX.play('blunt', this.x, this.y + 1); Hud.hurt(this);
    FX.sparks(this.x, this.y, 26, { x: dir, y: 0 }, 10, [COLOR.crimson, COLOR.ember, COLOR.wine]);
    FX.shake = 5; World.hitStop(0.07); Sound.hurt();
    if (this.hp <= 0) { this.hp = 0; this.hurtT = 0; this.downT = 1.8; }
  }

  draw(g, cam) {
    if (this.safe > 0 && !this.act && this.hurtT <= 0 && this.downT <= 0 && ((World.time * 24) | 0) & 1) return;
    drawFrame(g, this.white > 0 ? Art.flash : Art.sheet, this.pose, this.x - cam.x, this.y - this.z - cam.y, this.dir, this.opt);
  }
}

class Dummy extends Actor {
  constructor(x, y, armor) {
    super(x, y);
    Object.assign(this, { armor, hp: armor ? 520 : 260, max: armor ? 520 : 260, exp: armor ? 40 : 22, home: { x, y }, sway: 0, swayV: 0, bar: 0, dead: false, back: 0 });
  }
  hurt(dmg, v, spec) {
    this.hp -= dmg; this.white = 0.07; this.bar = 3;
    this.swayV += (Math.abs(v.x) > 0.3 ? v.x : pick([-0.5, 0.5])) * (spec.big ? 190 : 110) * (this.armor ? 0.6 : 1);
    if (spec.launch) this.vz = spec.launch * (this.armor ? 0.5 : 0.8);
    if (rand() < 0.7) FX.debris(this.x, this.y, [COLOR.gold, '#b59d9b', '#917a86'], 3);
    if (this.hp <= 0) this.crumble();
  }
  crumble() {
    this.dead = true; this.back = 2.4;
    FX.debris(this.x, this.y, [COLOR.gold, '#d6c0b4', '#b59d9b', '#6a4c4c', '#4a3440'], 38); FX.dust(this.x, this.y, 5);
    FX.play('slam', this.x, this.y, { layer: 'under', cut: 0.45 });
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
    for (let r = 0; r < img.height; r += 2) g.drawImage(img, 0, r, img.width, 2, x - 22 + Math.round((this.sway * Math.max(0, 64 - r)) / 58), y - 65 + r, img.width, 2);
  }
}

/* 대련 상대: 다가와서 예고 후 벤다. 멀면 돌진한다. */
class Shade extends Actor {
  constructor(x, y) {
    super(x, y);
    Object.assign(this, { hp: 340, max: 340, exp: 55, power: 18, state: 'spawn', t: 0, cd: 1, poise: 0, bar: 0, dead: false, stride: 0, pose: 'atk1S3', opt: {}, dash: false, hit: false });
    FX.light(x, y, 150, COLOR.crimson, 0.7, 0.5);
    FX.play('portal', x, y + 2, { layer: 'under' });
  }
  set(s) { this.state = s; this.t = 0; }
  warn(dash) { this.dash = dash; this.set('ready'); Sound.warn(); FX.play('alert', 0, 1, { follow: this, z: 14, dur: dash ? 0.62 : 0.5 }); } // 머리 위 느낌표가 뜨고 붉은 범위가 차오른다
  hurt(dmg, v, spec) {
    this.hp -= dmg; this.white = 0.07; this.bar = 4; this.poise++;
    if (this.hp <= 0) {
      this.dead = true; this.gone = 3;
      FX.debris(this.x, this.y, [COLOR.crimson, COLOR.wine, COLOR.ember, '#1a0812'], 40); FX.light(this.x, this.y, 190, COLOR.crimson, 0.6, 0.5); FX.play('doom', this.x, this.y, { layer: 'under' });
      for (let i = 0; i < 5; i++) FX.ghost({ x: this.x + i * v.x * 5, y: this.y + i * v.y * 3, z: i * 5, dir: this.dir }, Art.ghostRed, this.pose, {}, 0.3 + i * 0.09);
      Sound.crumble(); World.player.gainExp(this.exp); return;
    }
    if (spec.big || this.poise >= 3 || this.state === 'recover' || this.state === 'walk') { // 자세가 무너지면 끊긴다
      this.poise = 0; this.vx = v.x * (spec.kb || 60); this.vy = v.y * (spec.kb || 60) * DEPTH; this.set('stun'); this.stun = spec.big ? 0.7 : 0.26;
      if (spec.big) FX.play('stunned', 0, 2, { follow: this, z: 12, cut: 0.7 });
      if (spec.launch) this.vz = spec.launch;
    }
  }
  update(dt, p) {
    if (this.dead) { this.gone -= dt; return; }
    this.t += dt; this.bar -= dt; this.cd -= dt;
    const dx = p.x - this.x, dy = p.y - this.y, face = () => { if (Math.abs(dx) > 4) this.dir = Math.sign(dx); };
    this.opt = {};
    switch (this.state) {
      case 'spawn': this.pose = 'atk1S3'; if (this.t > 0.6) this.set('walk'); break;
      case 'stun': this.pose = 'hit4'; if (this.t > this.stun && this.z <= 0) { this.set('walk'); this.cd = Math.min(this.cd, 0.5); } break;
      case 'walk': {
        face();
        const tx = p.x - this.dir * 50, wait = this.cd > 0.2;
        const gx = tx - this.x, gy = dy, d = Math.hypot(gx, gy / DEPTH), v = wait ? 46 : 92;
        if (d > 6) { this.vx = lerp(this.vx, (gx / d) * v, 0.2); this.vy = lerp(this.vy, (gy / d) * v, 0.2); this.stride += dt * v * 0.06; this.pose = 'walkS' + ((this.stride | 0) % 4); }
        else stand(this, 'S');
        if (p.downT > 0) break;
        if (this.cd <= 0 && Math.abs(dy) < 16 && Math.abs(dx) < 74) { this.warn(false); }
        else if (this.cd <= 0 && Math.abs(dy) < 12 && Math.abs(dx) < 190 && this.t > 0.8) this.warn(true);
        break;
      }
      case 'ready':
        this.pose = this.dash ? 'skill1S0' : 'atk1S1'; this.vx *= 0.8; this.vy *= 0.8;
        if (this.t < 0.25) face();
        if (this.t > (this.dash ? 0.62 : 0.5)) {
          this.set('swing'); this.hit = false; this.vx = this.dir * (this.dash ? 900 : 230);
          if (this.dash) for (const k of [0, 60]) FX.play('thrust', this.x + this.dir * k, this.y + 1, { dir: this.dir });
          FX.light(this.x + this.dir * 40, this.y, 120, COLOR.crimson, 0.25, 0.4); Sound.swing(0);
          if (groundDist(p, this) < (this.dash ? 230 : 120)) p.justDodge();
        }
        break;
      case 'swing': {
        this.pose = this.dash ? (this.t < 0.12 ? 'skill1S3' : 'skill1S4') : this.t < 0.16 ? 'atk3S1' : 'atk3S2';
        if (this.dash && this.t < 0.14) FX.ghost(this, Art.ghostRed, 'skill1S3', {}, 0.2);
        const reach = (p.x - this.x) * this.dir;
        if (!this.hit && this.t < 0.14 && reach > -24 && reach < (this.dash ? 44 : 74) && Math.abs(dy) < 24 && p.z < 20) { this.hit = true; p.hurt(Math.round(this.power * rand(0.9, 1.1)), this.dir); }
        if (this.t > 0.26) { this.set('recover'); this.cd = rand(1, 1.8); this.poise = 0; }
        break;
      }
      case 'recover': this.pose = 'atk1S3'; if (this.t > 0.65) this.set('walk'); break;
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
