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
    FX.aim('hit', f, out, -4, { z: hz });
    if (big && !spec.only && !behind) cutOn(f, 'cross', v); // 크게 맞으면 X 자로 갈라진다
    FX.sparks(f.x - push.x * 4, f.y + 1, 26 + hz, push, big ? 16 : 9, [COLOR.white, COLOR.moon, COLOR.silver, COLOR.crimson], big ? 1.3 : 1);
    FX.light(f.x, f.y, big ? 120 : 84, big ? COLOR.crimson : COLOR.violet, 0.16);
    if (crit) FX.crit(f, dmg); else FX.text(dmg, f.x, f.y, 62 + (f.z || 0), COLOR.white);
  }
  if (hits.length) {
    World.hitStop(spec.stop ?? 0.035);
    FX.shake = Math.max(FX.shake, spec.shake ?? 2);
    Sound.hit(spec.big);
  }
  return hits;
}
// 적의 몸 위에 칼자국을 남긴다. cross 는 X 자, claw 는 v 방향으로 한 줄
function cutOn(f, name, v) {
  if (name === 'cross') FX.streak(new Board(f, v, { art: 'cross', way: 'cross', split: 0, size: 0.75, up: 30, grow: 0.07, dur: 0.26 }));
  else FX.streak(new Ribbon(f, v, { art: 'frost', path: [[-40, -14, 46], [0, 0, 30], [40, 14, 12]], w: 7, dur: 0.26 }));
}
// 그 자리에 남는 그림. 기운이 솟거나 연기가 피어오른다
const leave = (at, v, spec) => FX.streak(new Board({ x: at.x, y: at.y, z: at.z || 0 }, v, spec));
// 바라보는 쪽에서 터지는 기운. 앞을 볼 때는 캐릭터를 가리지 않게 발밑에 둔다
const burst = (p, n, size, dur) => leave({ x: p.x + p.look.x * n, y: p.y + Math.min(0, p.look.y * n * DEPTH) }, p.look, { art: 'burst', size, split: 0.86, dur });
// 바라보는 쪽 허공을 X 자로 가른다
const rend = (p, n, size, dur) => FX.streak(new Board(p.ahead(n), p.look, { art: 'cross', way: 'cross', split: 0, size, up: 32 - Math.max(0, p.look.y) * 16, grow: 0.09, dur }));
const smoke = (p, dur = 0.5, size = 1.5) => leave(p, p.look, { art: 'smoke', way: 'drift', size, grow: 0.07, dur });

/* 행동 표. 몸의 움직임은 js/moves.js 의 같은 이름 CLIPS 에 있고, 여기에는 그 위에서 일어나는 일을 적는다.
   cues: [시각, 할 일], chain: 다음 공격으로 이을 수 있는 시각, free: 이동으로 풀 수 있는 시각
   glide: [시작, 끝, 바라보는 쪽으로 나아갈 거리]
   베기와 기운은 보내준 이펙트 그림을 js/slash.js 가 방향에 맞춰 그린다. 각도는 바라보는 앞이 0, 오른손 쪽이 +. */
const kick = (p, n) => FX.dust(p.x - p.look.x * 14, p.y - p.look.y * 9, n);
const ACTIONS = {
  atk1: {
    dur: 0.4, chain: 0.24, free: 0.3,
    cues: [[0.04, (p) => { p.push(200); Sound.swing(0); }],
      [0.075, (p) => p.arc({ from: 110, to: -100, r: 54, w: 24, tilt: 16, up: 29 })],
      [0.115, (p) => p.slash({ mult: 1, x0: -10, x1: 58, w: 18, kb: 70 })]],
  },
  atk2: {
    dur: 0.42, chain: 0.27, free: 0.32,
    cues: [[0.04, (p) => { p.push(190); Sound.swing(1); }],
      [0.08, (p) => p.arc({ from: -105, to: 105, r: 55, w: 24, tilt: 34, up: 30 })],
      [0.12, (p) => p.slash({ mult: 1.15, x0: -10, x1: 64, w: 21, kb: 80 })]],
  },
  atk3: {
    dur: 0.46, chain: 0.3, free: 0.35,
    cues: [[0.05, (p) => { p.push(260); Sound.swing(3); kick(p, 2); }],
      [0.085, (p) => p.ribbon({ art: 'ember', path: [[-18, 44, 60], [18, 38, 50], [40, 4, 30], [26, -44, 8]], w: 7, grow: 0.07, dur: 0.34 })],
      [0.12, (p) => { p.ribbon({ art: 'frost', path: [[-18, -44, 60], [18, -38, 50], [40, -4, 30], [26, 44, 8]], w: 8, grow: 0.07, dur: 0.32 }); p.slash({ mult: 0.7, x0: -10, x1: 66, w: 21, kb: 40, stop: 0.03 }); }],
      [0.17, (p) => { Sound.swing(1); rend(p, 40, 0.95, 0.28); p.slash({ mult: 0.75, x0: -10, x1: 72, w: 21, kb: 120, stop: 0.045, shake: 3 }); }]],
  },
  atk4: { // 한 바퀴 돌며 둘레를 벤다
    dur: 0.48, chain: 0.32, free: 0.37,
    cues: [[0.03, (p) => { p.push(200); Sound.swing(2); kick(p, 2); }],
      [0.085, (p) => { p.arc({ from: 100, to: -235, r: 58, w: 23, tilt: 6, up: 26, grow: 0.17, dur: 0.38 }); p.arc({ from: -80, to: -415, r: 48, w: 14, tilt: 6, up: 22, grow: 0.17, dur: 0.34, art: 'ember' }); }],
      [0.13, (p) => p.slash({ r: 58, mult: 0.7, kb: 30, stop: 0.03 })],
      [0.24, (p) => { Sound.swing(0); p.slash({ r: 60, mult: 0.85, kb: 110, stop: 0.045, shake: 3 }); }]],
  },
  atk5: {
    dur: 0.54, chain: 0.4, free: 0.44,
    cues: [[0.03, (p) => { p.push(220); kick(p, 2); }],
      ...[[0.055, { from: 95, to: -80, tilt: 34 }], [0.155, { from: -95, to: 95, tilt: -18 }], [0.255, { from: 80, to: -75, tilt: 62, r: 62, w: 22, art: 'crescent' }]].flatMap(([t, a], n) => [
        [t, (p) => { Sound.swing(n); p.push(150); p.arc({ r: 55, w: 15, up: 30, dur: 0.26, art: 'lance', ...a }); if (n === 2) p.ribbon({ art: 'pierce', path: [[14, 0, 27], [78, 0, 27]], w: 17, grow: 0.05, dur: 0.26 }); }],
        [t + 0.035, (p) => p.slash({ mult: 0.6, x0: -10, x1: 66, w: 21, kb: n === 2 ? 110 : 30, stop: 0.028, shake: 2 + (n >> 1) })]])],
  },
  // 마무리: 뛰어올라 내리찍어 둘레를 터뜨리고, 일어서며 앞을 X 자로 가른다.
  atk6: {
    dur: 0.98, chain: 0.78, free: 0.8,
    cues: [[0.08, (p) => { p.push(300); kick(p, 3); Sound.swing(1); }],
      [0.2, (p) => p.push(220)],
      [0.325, (p) => { Sound.swing(3); for (const k of [-1, 1]) p.arc({ from: 125, to: -28, r: 60, w: 18, tilt: 90 + k * 12, up: 26, ahead: 12, grow: 0.085, dur: 0.3, art: k > 0 ? 'crescent' : 'lance' }); }],
      [0.41, (p) => {
        const at = p.ahead(26);
        burst(p, 26, 2, 0.5); FX.light(p.x, p.y, 190, COLOR.violet, 0.3, 0.45); Sound.slam();
        FX.debris(at.x, at.y, [COLOR.slate, COLOR.crimson], 10);
        strike(p, { r: 74, mult: 1.6, kb: -40, stop: 0.06, shake: 5, big: true });
      }],
      [0.565, (p) => { Sound.swing(2); p.ribbon({ art: 'ember', path: [[-10, 56, 66], [26, 44, 54], [52, 4, 30], [36, -56, 4]], w: 9, dur: 0.36 }); p.ribbon({ art: 'frost', path: [[-10, -56, 66], [26, -44, 54], [52, -4, 30], [36, 56, 4]], w: 10, dur: 0.36 }); rend(p, 46, 1.45, 0.4); FX.light(p.x, p.y, 210, COLOR.crimson, 0.3, 0.45); }],
      [0.6, (p) => strike(p, { r: 78, mult: 2.6, kb: 240, launch: 130, stop: 0.08, shake: 6, big: true, gain: 6 })]],
  },
  // 월영섬(대쉬 베기). 몸을 낮췄다가 바라보는 쪽으로 꿰뚫고 지나가며 베고, 그 길에서 맞은 적에게 뒤늦게 칼자국이 터진다.
  skill1: {
    dur: 0.98, chain: 0.74, free: 0.78, safe: true, pass: true, glide: [0.16, 0.28, 200],
    cues: [[0, (p) => { leave(p, p.look, { art: 'aura', size: 1.15, split: 0.84, grow: 0.12, dur: 0.34 }); FX.light(p.x, p.y, 110, COLOR.violet, 0.3, 0.3); FX.darken(0.8); }],
      [0.16, (p) => { smoke(p, 0.6, 1.7); p.ribbon({ art: 'dash', path: [[-84, 0, 27], [-6, 0, 27]], w: 26, grow: 0.05, dur: 0.24 }); FX.dust(p.x, p.y, 3); Sound.flash(); FX.shake = 3; }],
      [0.285, (p) => {
        const gone = p.gone(), far = p.look.y > 0.5 ? -6 : 66; // 벽에 막히면 덜 나아간다. 앞으로 올 때는 찌르는 빛이 몸을 가리지 않게 등 뒤에서 끝난다
        FX.light(p.x, p.y, 190, COLOR.violet, 0.35, 0.4); Sound.swing(3);
        p.ribbon({ art: 'pierce', path: [[-gone - 16, 0, 26], [far, 0, 26]], w: 20, grow: 0.07, dur: 0.36, follow: false });
        p.ribbon({ art: 'ember', path: [[-gone * 0.9, 12, 40], [-gone * 0.45, -6, 26], [Math.min(44, far), 4, 18]], w: 7, grow: 0.09, dur: 0.42, follow: false });
        p.arc({ from: 110, to: -120, r: 62, w: 26, tilt: 12, up: 26, dur: 0.34 });
        const foes = strike(p, { x0: -gone - 8, x1: 40, w: 22, mult: 0.9, kb: 10, stop: 0.05, shake: 4, gain: 0 }), v = p.look;
        if (foes.length) for (let i = 0; i < 4; i++) FX.after(0.13 + i * 0.06, () => {
          for (const f of foes) if (!f.dead) cutOn(f, i & 1 ? 'cross' : 'claw', spun(v, [0, 4, 2, 0][i]));
          if (i === 3) FX.light(foes[0].x, foes[0].y, 190, COLOR.crimson, 0.45, 0.4);
          strike(p, i === 3
            ? { only: foes, mult: 1.7, kb: 190, launch: 90, stop: 0.07, shake: 6, big: true, gain: 0 }
            : { only: foes, mult: 0.5, kb: 10, stop: 0.015, shake: 2, gain: 0 });
        });
      }]],
  },
  // 흑야(회전 베기). 두 칼로 몰아치듯 돌며 가까운 적을 끌어들인 뒤, 뛰어올라 바라보는 쪽에 붉은 기운을 꽂아 날린다.
  skill2: {
    dur: 1.62, chain: 1.36, free: 1.4, safe: true,
    cues: [[0, (p) => { FX.darken(1.3); Sound.dark(); FX.light(p.x, p.y, 200, COLOR.violet, 1.1, 0.3); leave(p, p.look, { art: 'aura', size: 1.3, split: 0.84, dur: 0.4 }); }],
      [0.12, (p) => FX.streak(new Whirl(p, p.look, { r: 72, up: 15, spin: 13, dur: 0.96 }))],
      ...[0.16, 0.27, 0.38, 0.49, 0.6, 0.71, 0.82].map((t, i) => [t, (p) => {
        Sound.swing(i % 3); FX.light(p.x, p.y, 130, COLOR.crimson, 0.2, 0.3); FX.dust(p.x, p.y);
        p.sweep(i & 1 ? 'L' : 'R', -230, { r: 58, w: 15, tilt: i & 1 ? 12 : -10, up: 28 + i * 1.5, grow: 0.13, dur: 0.28, art: i & 1 ? 'frost' : 'ember' });
        strike(p, { r: 68, mult: 0.48, kb: -90, stop: 0.02, shake: 3, gain: 0 });
      }]),
      [0.99, (p) => { kick(p, 3); Sound.jump(); }],
      [1.1, (p) => { Sound.swing(3); for (const k of [-1, 1]) p.arc({ from: 125, to: -30, r: 60, w: 18, tilt: 90 + k * 10, up: 24, ahead: 8, grow: 0.07, dur: 0.28, art: k > 0 ? 'crescent' : 'lance' }); }],
      [1.16, (p) => {
        burst(p, 12, 2.1, 0.5);
        const front = p.look.y > 0.9; // 앞을 볼 때는 캐릭터를 가리지 않게 낮고 멀리 솟는다
        (front ? [58, 82, 106] : [30, 58, 86, 112]).forEach((n, i) => FX.after(i * 0.045, () => p.spike(n, front ? 0.5 + i * 0.12 : 1 - i * 0.06)));
        FX.light(p.x, p.y, 230, COLOR.crimson, 0.5, 0.5); FX.debris(p.x, p.y, [COLOR.crimson, COLOR.wine, COLOR.slate], 20);
        FX.flash = 0.35; Sound.slam();
        const near = strike(p, { r: 70, mult: 2.8, kb: 270, launch: 160, stop: 0.09, shake: 8, big: true, gain: 0 }); // 둘레
        strike(p, { x0: 0, x1: 116, w: 34, mult: 2.8, kb: 270, launch: 160, stop: 0.09, shake: 8, big: true, gain: 0, skip: near }); // 바라보는 쪽은 더 멀리
      }]],
  },
  /* 궁극기 혈월(BLOOD MOON).
     발동: 붉은 달이 뜬다, 돌진: 바라보는 쪽으로 꿰뚫고 X 자로 가른다, 회전: 돌며 떠오른다, 폭발: 칼을 꽂아 기운을 모아 터뜨린다 */
  ult: {
    dur: 2.84, chain: 2.5, free: 2.56, safe: true, pass: true, glide: [0.54, 0.66, 120],
    cues: [[0, (p) => {
      FX.darken(2.4); Sound.dark(); FX.shake = 3;
      FX.light(p.x, p.y, 230, COLOR.crimson, 1.4, 0.5); FX.text('BLOOD MOON', 0, 0, -60, COLOR.ember, 2, 1.4, p);
    }],
    [0.16, (p) => { FX.sprite([Art.moon], 0, -1, { z: 56, follow: p, layer: 'under', dur: 2.1, fade: 0.24 }); }],
    [0.1, (p) => FX.streak(new Board(p, p.look, { art: 'flame', way: 'burn', size: 1.7, grow: 0.25, dur: 0.46 }))],
    [0.3, (p) => { FX.light(p.x, p.y, 240, COLOR.crimson, 0.4, 0.5); Sound.warn(); leave(p, p.look, { art: 'aura', size: 2, split: 0.84, dur: 0.6 }); }],
    [0.54, (p) => { smoke(p, 0.6, 1.7); p.ribbon({ art: 'dash', path: [[-84, 0, 27], [-6, 0, 27]], w: 26, grow: 0.05, dur: 0.22 }); FX.dust(p.x, p.y, 4); Sound.flash(); FX.shake = 4; }],
    [0.665, (p) => {
      const gone = p.gone();
      p.ribbon({ art: 'pierce', path: [[-gone - 12, 0, 26], [p.look.y > 0.5 ? -6 : 62, 0, 26]], w: 19, grow: 0.06, dur: 0.36, follow: false });
      rend(p, 46, 1.8, 0.4);
      FX.light(p.x, p.y, 210, COLOR.crimson, 0.3, 0.5); Sound.slam();
      strike(p, { x0: -gone - 8, x1: 60, w: 26, mult: 1, kb: 20, stop: 0.05, shake: 5, gain: 0 });
    }],
    [0.82, (p) => FX.streak(new Whirl(p, p.look, { r: 84, up: 14, spin: 14, dur: 0.78 }))],
    ...[0.86, 0.95, 1.04, 1.13, 1.22, 1.31, 1.4].map((t, i) => [t, (p) => {
      FX.light(p.x, p.y, 170, i & 1 ? COLOR.violet : COLOR.crimson, 0.22, 0.4); Sound.swing(i % 4); FX.dust(p.x, p.y);
      p.sweep(i & 1 ? 'L' : 'R', -260, { r: 66, w: 17, tilt: i & 1 ? 15 : -12, up: 30 + i * 3, grow: 0.12, dur: 0.3, art: i & 1 ? 'frost' : 'ember' });
      strike(p, { r: 78, mult: 0.6, kb: -80, stop: 0.018, shake: 3, gain: 0 });
    }]),
    [1.56, (p) => { FX.light(p.x, p.y, 220, COLOR.moon, 0.3, 0.5); FX.shake = 4; Sound.just(); burst(p, 8, 2, 0.42); }],
    [1.7, (p) => { FX.light(p.x, p.y, 240, COLOR.crimson, 0.3, 0.5); FX.shake = 5; Sound.warn(); leave(p, p.look, { art: 'aura', size: 2.1, split: 0.84, dur: 0.36 }); }],
    [1.88, (p) => {
      // 폭발: 바라보는 쪽부터 양옆으로 기둥이 차례로 솟는다.
      FX.flash = 0.4; Sound.slam(); leave(p, p.look, { art: 'erupt', size: 2.9, split: 0.88, grow: 0.16, dur: 0.85 });
      p.arc({ from: 170, to: -190, r: 88, w: 30, tilt: 0, up: 16, ahead: 0, grow: 0.12, dur: 0.44 });
      [0, 1, 7, 2, 6, 3, 5, 4].forEach((n, i) => {
        const v = spun(p.look, n), x = p.x + v.x * 96, y = p.y + v.y * 96 * DEPTH;
        FX.after(0.05 + i * 0.04, () => { leave({ x, y }, v, { art: i & 1 ? 'aura' : 'erupt', size: 1.5, dur: 0.6 }); FX.light(x, y, 120, i & 1 ? COLOR.violet : COLOR.crimson, 0.4, 0.5); if (!(i & 1)) Sound.slam(); });
      });
      FX.light(p.x, p.y, 300, COLOR.crimson, 0.9, 0.6); FX.debris(p.x, p.y, [COLOR.crimson, COLOR.violet, COLOR.wine, COLOR.slate], 34);
      strike(p, { r: 132, mult: 5, kb: 240, launch: 230, stop: 0.1, shake: 11, big: true, gain: 0 });
    }],
    [2.12, (p) => strike(p, { r: 132, mult: 2, kb: 120, launch: 120, stop: 0.04, shake: 7, big: true, gain: 0 })],
    [2.32, (p) => { for (const k of [-26, 26]) leave({ x: p.x + k, y: p.y - 2 }, p.look, { art: 'smoke', way: 'drift', size: 1.6, dur: 0.55 }); }]],
  },
  // 공중 베기: 떨어지는 동안 한 번 쓸 수 있다.
  airAtk: {
    dur: 0.42, chain: 0.42, free: 0.42,
    cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); Sound.swing(2); }],
      [0.075, (p) => { for (const k of [-1, 1]) p.arc({ from: 115, to: -60, r: 56, w: 17, tilt: 90 + k * 14, up: 30, ahead: 6, grow: 0.08, dur: 0.28, art: k > 0 ? 'crescent' : 'lance' }); }],
      [0.11, (p) => {
        FX.light(p.x + p.look.x * 20, p.y + p.look.y * 14, 120, COLOR.violet, 0.22, 0.3);
        strike(p, { x0: -16, x1: 64, w: 21, mult: 1.3, kb: 110, launch: 60, stop: 0.045, shake: 3 });
      }]],
  },
  dodge: { dur: 0.36, chain: 0.22, free: 0.3, pass: true, cues: [] },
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
  // 바라보는 쪽을 앞으로 하는 초승달 베기. 캐릭터를 따라다닌다
  arc(spec) { FX.streak(new Arc(this, this.look, spec)); }
  ribbon(spec) { FX.streak(new Ribbon(this, this.look, spec)); }
  // 지금 칼이 있는 곳에서 이어서 span 도만큼 쓸고 간다
  sweep(hand, span, spec) {
    const { tip } = this.rig.J[hand], from = (Math.atan2(tip[1], tip[0]) - Math.atan2(this.look.y, this.look.x)) / RAD;
    this.arc({ from, to: from + span, ahead: 0, ...spec });
  }
  body(dt, key, goal, o) { this.rig.move(dt, this, key, goal, Math.atan2(this.look.y, this.look.x), o); }
}
const GOAL = Float32Array.from(STAND); // 동작에서 꺼낸 자세를 잠깐 담아 두는 곳

class Player extends Actor {
  constructor(x, y) {
    super(x, y);
    Object.assign(this, { lv: 1, exp: 0, maxHp: 120, hp: 120, maxMp: 100, mp: 60, atk: 14, crit: 0.15 });
    Object.assign(this, { act: null, name: '', t: 0, cue: 0, step: 0, stepT: 0, stride: 0, dodgeCd: 0, safe: 0, hurtT: 0, downT: 0, ghostT: 0, look: DIRS[0], want: null, wantT: 0, from: { x, y }, landT: 0, blinkT: 0, air: false, airUsed: false, cd: { skill1: 0, skill2: 0, ult: 0 }, rig: new Rig('noir') });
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

  // 바라보는 쪽 바닥에서 붉은 기운이 솟는다.
  spike(ahead, k = 1) {
    const at = this.ahead(ahead);
    leave(at, this.look, { art: 'erupt', size: 1.45 * k, split: 0.9, grow: 0.1, dur: 0.55 }); FX.light(at.x, at.y, 110, COLOR.crimson, 0.3, 0.4);
  }

  slash(spec) {
    const at = this.ahead(34);
    FX.light(at.x, at.y, 96, COLOR.violet, 0.18, 0.25);
    strike(this, spec);
  }

  start(name) {
    this.act = ACTIONS[name]; this.name = name; this.t = 0; this.cue = 0; this.from = { x: this.x, y: this.y, n: (this.from.n || 0) + 1 };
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
      smoke(this, 0.45, 1.35); this.ribbon({ art: 'dash', path: [[-72, 0, 25], [-4, 0, 25]], w: 25, grow: 0.05, dur: 0.26 }); FX.dust(this.x, this.y, 2);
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
    this.dodgeCd -= dt; this.landT -= dt; this.safe -= dt; this.blinkT -= dt; this.stepT -= dt;
    this.mp = Math.min(this.maxMp, this.mp + dt * 3);
    const mv = Input.move();
    this.steer(mv, dt);

    if (this.downT > 0) {
      this.body(dt, 'down', CLIPS.down.sample(1.8 - this.downT, GOAL), { blend: 0.06 });
      if ((this.downT -= dt) <= 0) { this.hp = this.maxHp; this.safe = this.blinkT = 1.5; FX.play('revive', this.x, this.y + 1); FX.light(this.x, this.y, 140, COLOR.moon, 0.6); }
      this.physics(dt); return;
    }
    if (this.hurtT > 0) {
      this.body(dt, 'hurt', CLIPS.hurt.sample(0.28 - this.hurtT, GOAL), { blend: 0.05 }); this.hurtT -= dt;
      this.physics(dt); return;
    }

    this.tryActions(mv);
    if (this.air) this.fly(dt);
    if (this.act) this.runAction(dt, mv); else this.locomotion(dt, mv);
    if (this.act && !this.act.pass && World.foes.some((f) => { // 칼을 휘두르며 내딛다가 적의 몸에 닿으면 멈춘다. 겹쳐 서지 않는다
      const gx = f.x - this.x, gy = (f.y - this.y) / DEPTH; return !f.dead && Math.hypot(gx, gy) < 32 && gx * this.vx + (gy * this.vy) / DEPTH > 0;
    })) this.vx = this.vy = 0;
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
    this.body(dt, this.name + this.from.n, CLIPS[this.name].sample(this.t, GOAL), { blend: this.name === 'dodge' ? 0.05 : 0.08, turn: 34 });
    if (a.safe) this.safe = Math.max(this.safe, 0.05);
    if (!this.air) this.z = 0;
    const gliding = a.glide && this.t > a.glide[0] && this.t <= a.glide[1];
    if (gliding) { const k = (a.glide[2] * dt) / (a.glide[1] - a.glide[0]); this.x += this.look.x * k; this.y += this.look.y * k * DEPTH; Arena.clampInside(this); }
    if (((this.name === 'dodge' && this.t < 0.24) || gliding) && (this.ghostT -= dt) <= 0) { this.ghostT = 0.033; FX.ghost(this, this.name === 'ult' ? COLOR.crimson : '#6d5cc4'); }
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
    this.landT = 0.18; FX.play('land', this.x, this.y, { layer: 'under' }); Sound.land();
  }

  locomotion(dt, mv) {
    const fast = Input.held.has('run'), speed = fast ? 205 : 118;
    const k = 1 - Math.exp(-dt * (this.air ? 5 : mv.on ? 14 : 18));
    this.vx = lerp(this.vx, mv.x * speed, k); this.vy = lerp(this.vy, mv.y * speed * DEPTH, k);
    if (this.want) this.turnTo(this.want);
    if (this.air) { this.body(dt, 'air', GAIT.air(this.vz), { blend: 0.12, turn: 14 }); return; }
    // 실제 속도로 서기, 걷기, 달리기를 섞는다. 멈출 때도 발이 제자리를 찾으며 선다
    const v = Math.hypot(this.vx, this.vy / DEPTH), move = clamp(v / 100, 0, 1), rush = clamp((v - 125) / 65, 0, 1), before = (this.stride * 2) | 0;
    if (v < 6) this.stride = 0; else this.stride += dt * lerp(2.6, 2.75, rush) * Math.max(0.6, move); // stride 1 이 두 걸음
    const land = Math.max(0, this.landT / 0.18);
    this.body(dt, 'ground', GAIT.ground(World.time, this.stride, move, rush, Math.sin(land * Math.PI) * (1 - move * 0.5)), { blend: 0.16, turn: 14 });
    if (rush > 0.5 && ((this.stride * 2) | 0) !== before) FX.dust(this.x - this.look.x * 12, this.y - this.look.y * 6);
  }
  // 처음 화면에서 앞을 보고 숨을 쉰다
  pause(dt) { this.look = DIRS[2]; this.body(dt, 'ground', GAIT.ground(World.time, 0, 0, 0, 0)); }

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
    this.hp -= dmg; this.act = null; this.z = this.vz = 0; this.air = false; this.hurtT = 0.28; this.safe = this.blinkT = 0.8; this.white = 0.06;
    this.vx = dir * 210; World.combo = 0; World.comboDmg = 0;
    FX.text(dmg, this.x, this.y, 68, COLOR.ember, 1); FX.play('blunt', this.x, this.y + 1); Hud.hurt(this);
    FX.sparks(this.x, this.y, 26, { x: dir, y: 0 }, 10, [COLOR.crimson, COLOR.ember, COLOR.wine]);
    FX.shake = 5; World.hitStop(0.04); Sound.hurt();
    if (this.hp <= 0) { this.hp = 0; this.hurtT = 0; this.downT = 1.8; }
  }

  draw(g, cam) {
    g.globalAlpha = this.blinkT > 0 && this.hurtT <= 0 && this.downT <= 0 && ((World.time * 16) | 0) & 1 ? 0.45 : 1;
    this.rig.draw(g, this.x - cam.x, this.y - this.z - cam.y, this.white > 0 ? COLOR.white : null);
    g.globalAlpha = 1;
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
    leave(this, DIRS[0], { art: 'burst', size: 1.8, dur: 0.45 });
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
    Object.assign(this, { hp: 340, max: 340, exp: 55, power: 18, state: 'spawn', t: 0, cd: 1, poise: 0, bar: 0, dead: false, stride: 0, look: DIRS[4], rig: new Rig('shade'), dash: false, hit: false });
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
      for (let i = 0; i < 5; i++) FX.ghost({ x: this.x + i * v.x * 5, y: this.y + i * v.y * 3, z: i * 5, rig: this.rig }, COLOR.crimson, 0.3 + i * 0.09);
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
    const act = (name, t, blend = 0.1) => this.body(dt, name + this.state, CLIPS[name].sample(t, GOAL), { blend });
    this.look = this.dir > 0 ? DIRS[0] : DIRS[4];
    switch (this.state) {
      case 'spawn': this.body(dt, 'spawn', GUARD); if (this.t > 0.6) this.set('walk'); break;
      case 'stun': act('hurt', Math.min(this.t, 0.14), 0.05); if (this.t > this.stun && this.z <= 0) { this.set('walk'); this.cd = Math.min(this.cd, 0.5); } break;
      case 'walk': {
        face();
        const tx = p.x - this.dir * 50, wait = this.cd > 0.2;
        const gx = tx - this.x, gy = dy, d = Math.hypot(gx, gy / DEPTH), v = wait ? 46 : 92;
        const on = d > 6; this.vx = lerp(this.vx, on ? (gx / d) * v : 0, 0.2); this.vy = lerp(this.vy, on ? (gy / d) * v : 0, 0.2);
        const s = Math.hypot(this.vx, this.vy / DEPTH), back = this.vx * this.dir < 0 ? -1 : 1; this.stride += dt * back * (0.6 + s * 0.017);
        this.body(dt, 'walk', GAIT.ground(World.time, this.stride, clamp(s / 90, 0, 1), 0, 0.25), { blend: 0.2, turn: 12 });
        if (p.downT > 0) break;
        if (this.cd <= 0 && Math.abs(dy) < 16 && Math.abs(dx) < 74) { this.warn(false); }
        else if (this.cd <= 0 && Math.abs(dy) < 12 && Math.abs(dx) < 190 && this.t > 0.8) this.warn(true);
        break;
      }
      case 'ready':
        if (this.dash) act('skill1', Math.min(this.t * 0.23, 0.14), 0.16); else act('warn', this.t, 0.16); this.vx *= 0.8; this.vy *= 0.8;
        if (this.t < 0.25) face();
        if (this.t > (this.dash ? 0.62 : 0.5)) {
          this.set('swing'); this.hit = false; this.vx = this.dir * (this.dash ? 900 : 230);
          if (!this.dash) this.arc({ from: 105, to: -95, r: 62, w: 25, tilt: 14, up: 28 });
          FX.light(this.x + this.dir * 40, this.y, 120, COLOR.crimson, 0.25, 0.4); Sound.swing(0);
          if (groundDist(p, this) < (this.dash ? 230 : 120)) p.justDodge();
        }
        break;
      case 'swing': {
        if (this.dash) act('skill1', 0.16 + this.t * 0.9, 0.06); else act('atk1', 0.06 + this.t, 0.06);
        if (this.dash && this.t < 0.14 && (this.ghostT = (this.ghostT || 0) - dt) <= 0) { this.ghostT = 0.033; FX.ghost(this, COLOR.crimson, 0.2); }
        if (this.dash && this.t >= 0.12 && this.t - dt < 0.12) this.arc({ from: 105, to: -110, r: 58, w: 24, tilt: 12, up: 26 });
        const reach = (p.x - this.x) * this.dir;
        if (!this.hit && this.t < 0.14 && reach > -24 && reach < (this.dash ? 44 : 74) && Math.abs(dy) < 24 && p.z < 20) { this.hit = true; p.hurt(Math.round(this.power * rand(0.9, 1.1)), this.dir); }
        if (this.t > 0.26) { this.set('recover'); this.cd = rand(1, 1.8); this.poise = 0; }
        break;
      }
      case 'recover': this.body(dt, 'recover', GUARD, { blend: 0.4 }); if (this.t > 0.65) this.set('walk'); break;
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
    this.rig.draw(g, this.x - cam.x, this.y - this.z - cam.y, this.white > 0 ? COLOR.white : blink ? COLOR.crimson : null);
  }
}
