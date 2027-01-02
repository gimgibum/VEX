'use strict';
// Zero: 한 칼의 때를 노리는 검객. 둥근 검기 대신 아주 얇은 칼금을 긋고, 벤 상대에게 칼금을 쌓아 두었다가 칼을 넣으며 한꺼번에 터뜨린다. 기술 이름과 수치는 임시다.

const ZERO_COLORS = ['#ffa088', '#ff3c3c', '#fff2ea', '#bc1624'], ZERO_EDGE = ['#ff3c3c', '#ffffff'];
const sees = (v) => { const q = Cam.toView(v); return Math.atan2(q.y * Cam.sp, q.x); }; // 바닥의 방향이 화면에서 보이는 각도
// 몸 앞을 긋는 칼금. turn: 바라보는 쪽에서 튼 각도(도), len 길이. 같은 자리에 옅은 선을 하나 더 그어 칼이 지나간 결을 남긴다
function slit(p, turn, len, { ahead = 40, up = 25, w = 3, bow = 9, dur = 0.24, wait = 0 } = {}) {
  const at = p.ahead(ahead), a = sees(p.look) + (turn * Math.PI) / 180, layer = layerAt(p.look); bow *= -Math.sign(turn); // 늘 앞쪽으로 휜다
  FX.cut(at.x, at.y, up, a, len, { w, bow, dur, wait, layer, z: p.z, colors: ZERO_EDGE }); FX.cut(at.x, at.y, up - 4, a + 0.06, len * 0.72, { w: 1, bow: bow * 1.7, dur: dur * 0.8, wait: wait + 0.03, layer, z: p.z, colors: ['#bc1624', '#ffa088'] });
}
const gashed = (f) => f.tags.cut?.n || 0; // 상대에게 쌓인 칼금
const edgeAlong = (a, b, t) => { if (t > 0) Sound.tone('triangle', a, b, t, 0.3); };

/* 튕겨내기: 칼과 공격이 부딪친 자리에서 불꽃이 사방으로 튄다 */
function clang(p, v) {
  const x = p.x + v.x * 15, y = p.y + v.y * 15, up = 28 + p.z; Sound.tone('square', 3200, 2500, 0.3, 0.07); Sound.tone('triangle', 2640, 2600, 0.6, 0.55); Sound.tone('triangle', 3960, 3900, 0.3, 0.4); Sound.hiss(7000, 2400, 0.7, 0.16, 2);
  FX.play('zero_parry', x, y, { up: 6 }); FX.light(x, y, 230, '#fff2ea', 0.45, 0.8); FX.ring(x, y, 74, '#ff3c3c', { dur: 0.32, w: 5 });
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + fuzz(-0.2, 0.2), r = fuzz(16, 30); FX.cut(x, y, up - Math.sin(a) * r, a, fuzz(30, 74), { w: i % 3 ? 2 : 4, dur: fuzz(0.14, 0.26), colors: ZERO_EDGE }); }
  for (let i = 0; i < 46; i++) { const a = fuzz(TAU), q = fuzz(70, 330); FX.parts.push({ x, y, z: up - 4, vx: Math.cos(a) * q, vy: Math.sin(a) * q, vz: fuzz(-30, 210), g: 520, life: fuzz(0.2, 0.6), t: 0, color: some(['#ffffff', '#fff2ea', '#ffc08a', '#ff3c3c']), streak: true }); }
}
// 멀리서 온 공격은 칼바람으로 되돌려 준다
function drawReturn(g) {
  const c = Cam.project(this.x, this.y, this.z + this.lift), a = sees(this.v), ux = Math.cos(a), uy = Math.sin(a), k = Math.min(1, this.t / 0.08), pts = [];
  for (let i = -8; i <= 8; i++) { const q = i / 8, b = (1 - q * q) * 15; pts.push([c.x - uy * q * 26 * k + ux * b, c.y - this.up + ux * q * 20 * k + uy * b, 5 * (1 - Math.abs(q)) + 0.6]); }
  dotPath(g, pts, '#ff3c3c', 2); dotPath(g, pts, '#ffffff', 0);
}

/* 거합: 오래 참을수록 멀리, 세게 벤다. 보는 쪽으로 펼친 부채꼴 */
const IAI = { wait: 0.12, full: 0.95, r: 92, more: 92, half: 1.02 }, iaiR = (k) => IAI.r + IAI.more * k;
const inFan = (p, R) => World.targets.filter((f) => { if (f === p || !f.exposed) return false; const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy); return d < R + f.r && Math.abs(f.z + (f.base || 0) - p.z - (p.base || 0)) < 40 && (d < 28 || dx * p.look.x + dy * p.look.y > d * 0.5) && Arena.sees(p, f); });
const arcOf = (o, a0, r, z, from = -1, to = 1, N = 34) => Array.from({ length: N + 1 }, (_, i) => { const s = lerp(from, to, i / N), a = a0 + s * IAI.half, c = Cam.project(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, z); return [c.x, c.y, s]; });
function hush(p) { // 칼자루를 쥐고 때를 기다리는 동안 바닥에 닿을 거리가 보인다
  const act = p.act; FX.brush('ground', IAI.full + 1, (g, t) => {
    if (p.act !== act) return false; const k = p.held, a0 = Math.atan2(p.look.y, p.look.x), R = iaiR(k) * easeOut(Math.min(1, t / 0.15)), l = arcOf(p, a0, R, 0), c = Cam.project(p.x, p.y), hot = k >= 1 && ((t * 16) | 0) & 1;
    dotPath(g, l.map(([x, y]) => [x, y, 1 + k * 1.4]), hot ? '#ffffff' : '#ff3c3c', 0); for (const q of [l[0], l.at(-1)]) dotLine(g, lerp(c.x, q[0], 0.25), lerp(c.y, q[1], 0.25), q[0], q[1], '#8c1420', 1);
  });
  FX.brush('over', IAI.full + 1, (g, t) => { // 칼자루에 빛이 모인다
    if (p.act !== act) return false; const k = p.held, c = Cam.project(p.x, p.y, p.z), v = Cam.toView(p.look), x = Math.round(c.x + v.x * 5), y = Math.round(c.y - 17), r = k >= 1 ? 10 + (((t * 30) | 0) & 1) * 4 : 2 + k * 6; if (k >= 1 || ((t * 24) | 0) & 1) { dotLine(g, x - r, y, x + r, y, '#ff3c3c', 1); dotLine(g, x, y - r, x, y + r, '#ff3c3c', 1); dotLine(g, x - r / 2, y, x + r / 2, y, '#ffffff', 1); dotLine(g, x, y - r / 2, x, y + r / 2, '#ffffff', 1); }
  });
}
function fanCut(p, k) {
  const o = { x: p.x, y: p.y }, z = p.z + 21, a0 = Math.atan2(p.look.y, p.look.x), R = iaiR(k), turn = p.sweep = -(p.sweep || 1), N = 16 + Math.round(k * 16), lines = Array.from({ length: N }, () => { const r = fuzz(0.34, 0.98), at = fuzz(-0.96, 0.5); return { r, at, to: Math.min(1, at + fuzz(0.3, 0.9)), c: some(['#ff3c3c', '#bc1624', '#ffa088', '#ffffff']), wait: (1 - r) * 0.05 }; });
  FX.brush('over', 0.36 + k * 0.12, (g, t, q) => {
    const head = Math.min(1, t / 0.05), fade = q < 0.3 ? 1 : 1 - (q - 0.3) / 0.7, blink = q > 0.75 && ((t * 60) | 0) & 1; if (blink) return;
    for (const l of lines) { const e = Math.min(1, Math.max(0, t - l.wait) / 0.09); if (!e || q > 0.3 + l.r * 0.5) continue; dotPath(g, arcOf(o, a0, R * l.r, z, l.at * turn, lerp(l.at, l.to, e) * turn, 12).map(([x, y]) => [x, y, 1]), l.c, 0); } // 칼바람의 결
    const pts = arcOf(o, a0, R, z, -turn, lerp(-1, 1, head) * turn).map(([x, y, s]) => [x, y, (3 + k * 5) * fade * Math.sqrt(Math.max(0, 1 - s * s))]); dotPath(g, pts, '#ff3c3c', 3); dotPath(g, pts, '#ffffff', 0);
  });
  const at = p.ahead(R * 0.55); FX.light(at.x, at.y, R * 1.3, '#ff3c3c', 0.24, 0.5);
}

// 난참: 눈앞에 얇은 칼금을 마구 긋는다
function flurry(p, n) {
  for (let i = 0; i < 3; i++) { const q = fuzz(22, 78), w = fuzz(-20, 20), x = p.x + p.look.x * q - p.look.y * w, y = p.y + p.look.y * q + p.look.x * w; FX.cut(x, y, fuzz(12, 38), fuzz(0.3, 1.15) * ((n + i) & 1 ? 1 : -1) + sees(p.look), fuzz(54, 112), { w: i ? 2 : 4, dur: fuzz(0.12, 0.2), wait: i * 0.018, bow: fuzz(-6, 6), z: p.z, colors: i === 1 ? ['#bc1624', '#ffa088'] : ZERO_EDGE }); }
  Sound.swing(n % 4); const at = p.ahead(50); FX.light(at.x, at.y, 120, '#ff3c3c', 0.12, 0.4);
}

/* 차원참: 모두가 멈춘 사이 넓은 둘레에 칼금이 쌓이고, 칼을 넣는 순간 그 금을 따라 화면이 깨진다 */
const RIFT = { ahead: 104, r: 108, from: 0.52, to: 1.5 };
function tear(p, at) {
  const c0 = Cam.project(at.x, at.y, 20), M = 60, [sheet, pen] = makeCanvas(Math.ceil(View.w) + M * 2, Math.ceil(View.h) + M * 2), cuts = [], base = fuzz(TAU);
  const big = Array.from({ length: 6 }, (_, i) => { const a = base + (i * 5 * TAU) / 12 + fuzz(-0.16, 0.16), off = fuzz(-62, 62); return { x: c0.x - Math.sin(a) * off, y: c0.y + Math.cos(a) * off * 0.8, a, len: 1700, w: 7, t: 0.05 + i * 0.115 }; });
  for (let i = 0; i < 46; i++) { const a = fuzz(TAU), r = RIFT.r * Math.sqrt(fuzz()), c = Cam.project(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, fuzz(0, 46)); cuts.push({ x: c.x, y: c.y, a: fuzz(TAU), len: fuzz(56, 190), w: i % 5 ? 3 : 5, t: 0.03 + (i / 46) * 0.72 }); }
  const line = (g, q, ox, oy, w, edge, core) => { const ux = (Math.cos(q.a) * q.len) / 2, uy = (Math.sin(q.a) * q.len) / 2, x0 = q.x + ox, y0 = q.y + oy, taper = q.len > 999 ? w : (s) => w * Math.min(1, 3 * (1 - Math.abs(2 * s - 1))); dotLine(g, x0 - ux, y0 - uy, x0 + ux, y0 + uy, edge, typeof taper === 'number' ? taper + 2 : (s) => taper(s) + 1.4); if (core) dotLine(g, x0 - ux, y0 - uy, x0 + ux, y0 + uy, core, taper); };
  const rim = Array.from({ length: 73 }, (_, i) => { const a = (i / 72) * TAU, c = Cam.project(at.x + Math.cos(a) * RIFT.r, at.y + Math.sin(a) * RIFT.r); return [c.x, c.y, 2]; }), xs = rim.map((q) => q[0]), ys = rim.map((q) => q[1]), rx = (Math.max(...xs) - Math.min(...xs)) / 2, ry = (Math.max(...ys) - Math.min(...ys)) / 2, left = Math.min(...xs), high = Math.min(...ys);
  const [pool, ink] = makeCanvas(Math.ceil(rx * 2), Math.ceil(ry * 2)); const img = ink.createImageData(pool.width, pool.height), dots = new Uint32Array(img.data.buffer), [RED, DIM] = ['#8c1420', '#3a0812'].map(abgr); for (let y = 0, i = 0; y < pool.height; y++) for (let x = 0; x < pool.width; x++, i++) { const u = (x - rx) / rx, v = (y - ry) / ry, d = Math.sqrt(u * u + v * v); if (d < 1 && bayer(x, y) < 0.12 + d * d * 0.7) dots[i] = d > 0.8 && bayer(x + 2, y + 1) < (d - 0.8) * 4 ? RED : DIM; } ink.putImageData(img, 0, 0);
  const moved = () => { const c = Cam.project(at.x, at.y, 20); return [Math.round(c.x - c0.x), Math.round(c.y - c0.y)]; }, life = RIFT.to - RIFT.from;
  FX.brush('under', life, (g, t) => { const [ox, oy] = moved(); g.globalAlpha = 0.9; g.fillStyle = '#070206'; g.fillRect(0, 0, View.w, View.h); g.globalAlpha = 1; g.drawImage(pool, Math.round(left) + ox, Math.round(high) + oy); dotPath(g, rim.map(([x, y, w]) => [x + ox, y + oy, w]), '#ff3c3c', 0); for (const q of p.flits) { q.age = t - q.t; if (q.age >= 0 && q.age < 0.34) { const c = Cam.project(q.x, q.y); drawFrame(g, p.kit, 'ghost', q.pose, c.x, c.y, q.dir, { alpha: 0.85 * (1 - q.age / 0.34) }); } } });
  FX.brush('top', life, (g, t) => {
    const [ox, oy] = moved(), all = [...cuts, ...big]; for (const q of all) if (!q.done && t > q.t + 0.09) { q.done = true; line(pen, q, M, M, 1, '#a01826', '#ffd8cc'); }
    g.drawImage(sheet, ox - M, oy - M); for (const q of all) { const k = (t - q.t) / 0.09; if (k >= 0 && !q.done) line(g, q, ox, oy, 1 + q.w * (1 - k), '#ff3c3c', '#ffffff'); }
  });
  return () => { const [ox, oy] = moved(); return { x: c0.x + ox, y: c0.y + oy, lines: big.map((q) => ({ x: q.x + ox, y: q.y + oy, a: q.a })), t: 0, dur: 0.72, by: 13 }; };
}
castKit({
  id: 'zero', name: 'Zero', job: '검객 · 카타나', about: '벨 때마다 상대에게 칼금이 쌓입니다. 공격을 튕겨 내 빈틈을 만들고, 쌓인 칼금을 한꺼번에 터뜨립니다.',
  edge: '#8c4450', ghost: '#bc1624', glow: '#ff3c3c', sparks: ZERO_COLORS, cadence: [3.3, 5.2],
  names: { attack: '카타나', skill1: '튕겨내기', skill2: '거합', skill3: '난참', ult: '차원참', dodge: '회피' },
  shout: '공간째로|베어 주지!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#1a0406', '#f01c14', '#ff7448', '#ffc08a'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '날아드는 공격을 칼로 튕겨 냅니다. 성공하면 피해 없이 가까운 상대를 비틀거리게 하고, 먼 상대에게는 칼바람을 돌려보냅니다. 이어서 한 번 더 누르면 단칼에 베어 날립니다.',
    skill2: '칼자루를 쥐고 때를 기다립니다. 다시 누르면 앞을 부채꼴로 넓게 벱니다. 오래 기다릴수록 멀리 닿고 크게 아픕니다.',
    skill3: '걸으면서 눈앞을 쉴 새 없이 벱니다. 마지막 십자 베기가 쌓인 칼금을 모두 터뜨립니다.',
    ult: '세상을 멈추고 앞쪽 넓은 공간을 수없이 벱니다. 칼을 넣는 순간 공간이 깨지며 안에 있던 상대가 모두 베입니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['12 → 12.5 → 15 → 23', '공중 16', '벨 때마다 칼금 +1'],
    skill1: ['12 + 33', '튕겨 내기 12', '칼바람 22', '이어 베기 33'],
    skill2: ['18 ~ 44', '기다린 만큼', '칼금 +1 (끝까지 기다리면 +2)'],
    skill3: ['39 ~ 64', '베기 3.3 × 8', '십자 베기 13', '칼금 하나마다 +5 (다섯 개까지)'],
    ult: ['55 ~ 75', '칼금 베기 2.6 × 9', '공간 깨기 32', '칼금 하나마다 +4'],
  },
  skills: { skill1: { mp: 10, cd: 6 }, skill2: { mp: 20, cd: 7 }, skill3: { mp: 25, cd: 10 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 72, w: 20 }, skill2: { x0: 0, x1: 128, w: 56 }, skill3: { x0: 0, x1: 88, w: 32 }, ult: { at: RIFT.ahead, r: RIFT.r } },
  ai: [['ult', 10, 205, 0.08, 0.4, 70], ['skill3', 0, 66, 0.2, 0.36, 20], ['skill2', 50, 150, 0.08, 0.3, 50], ['attack', 0, 64, 1, 0.46]],
  when: { skill1: 'guard' }, // guard: 공격이 들어올 때 쓴다
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill2', 'skill3'],
  demo: { skill3: ['atk1', 'atk2', 'atk3', 'skill3'] }, gap: { skill3: 50 },
  // 맞은 상대에게 칼금을 새긴다
  onHit(f, spec, p, tip) { if (spec.cut) tag(f, 'cut', spec.cut, 5, 8, p); },
  // 맞은 자리도 둥근 불꽃 대신 짧은 칼금 하나로 보여 준다
  hitFx(f, x, y, up, push, big) { const a = sees(push) + pick([-1, 1]) * rand(0.5, 1); FX.cut(x, y, up, a, big ? 84 : 52, { w: big ? 4 : 2, dur: big ? 0.3 : 0.2, colors: ZERO_EDGE }); if (big) FX.cut(x, y, up, a + 1.5, 64, { w: 3, dur: 0.24, wait: 0.03, colors: ZERO_EDGE }); },
  actions: {
    // 얇고 긴 칼금을 엇갈려 긋는다
    atk1: { dur: 0.42, chain: 0.25, free: 0.32, ...beat('basic', 0.1, 0.42, 'heavy'), cues: [[0.04, (p) => { p.push(190); Sound.swing(2); }], [0.09, (p) => slit(p, 58, 86)], [0.1, (p) => p.hitFront({ mult: 1.2, x0: -10, x1: 70, w: 20, kb: 60, cut: 1 })]] },
    atk2: { dur: 0.44, chain: 0.26, free: 0.34, ...beat('skill2', 0.11, 0.44, 'rise'), cues: [[0.04, (p) => { p.push(190); Sound.swing(3); }], [0.1, (p) => slit(p, -58, 86)], [0.11, (p) => p.hitFront({ mult: 1.25, x0: -10, x1: 70, w: 20, kb: 60, cut: 1 })]] },
    // 두 선을 겹쳐 긋는다
    atk3: { dur: 0.5, chain: 0.33, free: 0.4, ...beat('skill1', 0.13, 0.5, 'heavy', { cut: [1, 2, 4, 5, 6, 7] }), cues: [[0.07, (p) => { p.push(260); Sound.swing(3); }], [0.11, (p) => { slit(p, 44, 96, { bow: 4 }); slit(p, -44, 96, { bow: 4, wait: 0.05 }); }], [0.13, (p) => p.hitFront({ mult: 1.5, x0: -10, x1: 76, w: 21, kb: 110, cut: 1, stop: 0.07, shake: 3 })]] },
    // 거합: 자세를 낮췄다가 한 걸음에 지나가며 길게 긋는다
    atk4: {
      dur: 0.8, chain: 0.62, free: 0.64, pass: true, halt: false, glide: [0.22, 0.28, 62], seq: [[0, 0.22, 'ult', 0, 3], [0.22, 0.54, 'ult', 4, 5], [0.54, 0.8, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.12, -7, 7, 0, -4], [0.21, -8, 8, 0, -5], [0.26, 12, 5, 0, 8], [0.46, 9, 4, 0, 6], [0.8, 0, 0, 0, 0]],
      cues: [[0.02, (p) => Sound.charge(0.18)], [0.22, (p) => { Sound.flash(); Sound.swing(3); FX.dust(p.x, p.y, 3); }], [0.285, (p) => {
        const v = p.look, mid = p.ahead(-20), gone = p.gone(); FX.cut(mid.x, mid.y, 24, sees(v), 190, { w: 4, dur: 0.34, colors: ZERO_EDGE, layer: 'over' }); FX.cut(mid.x, mid.y, 20, sees(v) + 0.03, 150, { w: 1, dur: 0.3, colors: ['#bc1624', '#ffa088'] });
        strike(p, { x0: -gone - 14, x1: 58, w: 21, mult: 2.3, kb: 170, launch: 120, cut: 1, stop: 0.13, shake: 6, big: true, gain: 6 });
      }]],
    },
    // 공중에서 아래로 내리긋는다
    airAtk: { dur: 0.5, chain: 0.5, free: 0.5, seq: [[0, 0.12, 'skill2', 1, 2], [0.12, 0.5, 'skill2', 3, 5]], sway: [[0, 0, 0, 0, 0], [0.1, -8, 0, 4, -3], [0.15, 11, 3, 0, 7], [0.5, 6, 2, 0, 4]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 110); Sound.swing(2); }], [0.13, (p) => { if (Arena.edge(p.x, p.y) > 4) p.vz = -230; slit(p, 74, 96, { up: 18 }); strike(p, { x0: -14, x1: 66, w: 22, mult: 1.6, kb: 120, launch: 90, cut: 1, stop: 0.07, shake: 4 }); }]] },
    dodge: SLIP,

    // 튕겨내기: 칼을 세우고 기다린다. 그동안 맞으면 clash 로 이어지고, 한 번 더 누르면 riposte
    skill1: {
      dur: 0.64, chain: 0.54, free: 0.56, seq: [[0, 0.05, 'skill1', 1, 1], [0.05, 0.48, 'skill1', 2, 2], [0.48, 0.64, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.06, -4, 6, 0, -2], [0.46, -4, 6, 0, -2], [0.64, 0, 0, 0, 0]],
      parry: [0.02, 0.48],
      cues: [[0.01, (p) => {
        edgeAlong(2100, 2000, 0.22); FX.light(p.x, p.y, 110, '#ff3c3c', 0.5, 0.3);
        const act = p.act; FX.brush('over', 0.47, (g, t) => { // 칼날을 따라 빛이 흐른다
          if (p.act !== act) return false; const c = Cam.project(p.x, p.y, p.z), a = sees(p.look) + 1.1, ux = Math.cos(a) * 24, uy = Math.sin(a) * 24, x = c.x + Cam.toView(p.look).x * 11, y = c.y - 24;
          dotLine(g, x - ux, y - uy, x + ux, y + uy, '#bc1624', 3); dotLine(g, x - ux, y - uy, x + ux, y + uy, '#fff2ea', 1); const q = (t * 3.2) % 1; dotLine(g, x - ux + ux * 2 * q, y - uy + uy * 2 * q - 3, x - ux + ux * 2 * q, y - uy + uy * 2 * q + 4, '#ffffff', 3);
        });
      }]],
      parried(p, foe) {
        const d = groundDist(p, foe); if (d < 320) p.turnTo({ x: foe.x - p.x, y: foe.y - p.y }); const v = { ...p.look };
        World.lag(0.5, foe); World.hitStop(0.12, [p, foe]); if (p.mine || foe.mine || !World.online) FX.shake = Math.max(FX.shake, 7); clang(p, v); FX.text('PARRY', p.x, p.y, 66, '#fff2ea', 2, 0.9);
        p.safe = Math.max(p.safe, 0.5); p.cd.skill1 = Math.min(p.cd.skill1, 1.5); p.mp = Math.min(RULES.mp, p.mp + 12); p.push(-90); p.start('clash');
        FX.after(0.01, () => { if (p.dead) return; strike(p, { at: { x: p.x, y: p.y, z: p.z }, r: 76, mult: 1.2, kb: 70, stun: 1.05, big: true, stop: 0.02, shake: 2, cut: 1, gain: 0 }); }); // 칼을 튕긴 힘에 둘레의 상대가 비틀거린다
        if (d > 84) shoot(p, d < 320 ? { x: (foe.x - p.x) / d, y: (foe.y - p.y) / d } : v, { speed: 540, life: 0.56, r: 16, up: 24, ahead: 18, draw: drawReturn, trail: ['#ff3c3c', '#ffa088'], spec: { mult: 2.2, kb: 150, stun: 0.6, big: true, cut: 1, gain: 0 } });
        p.more = { name: 'skill1', t: 1.5, act: 'riposte', wait: 0.35, use: (h, T, far) => far < 120 && rand() < 0.2 };
      },
    },
    clash: { dur: 0.36, chain: 0.1, free: 0.2, seq: [[0, 0.1, 'skill1', 3, 3], [0.1, 0.36, 'skill1', 2, 1]], sway: [[0, -9, 2, 0, -8], [0.12, -6, 4, 0, -4], [0.36, 0, 0, 0, 0]], cues: [] },
    // 이어 베기: 크게 내디디며 세로로 가른다. 땅까지 금이 간다
    riposte: {
      dur: 0.74, chain: 0.5, free: 0.54, safe: true, pass: true, glide: [0.1, 0.16, 46], seq: [[0, 0.1, 'skill1', 3, 3], [0.1, 0.44, 'basic', 4, 5], [0.44, 0.74, 'basic', 6, 7]], sway: [[0, -8, 0, 5, -5], [0.09, -10, 0, 7, -7], [0.15, 13, 6, 0, 10], [0.42, 9, 5, 0, 7], [0.74, 0, 0, 0, 0]],
      cues: [[0, () => Sound.charge(0.08)], [0.155, (p) => {
        const v = { ...p.look }, o = { x: p.x, y: p.y }, at = p.ahead(44); Sound.flash(); Sound.slam(); p.jolt(8); FX.cut(at.x, at.y, 46, Math.PI / 2 + Cam.toView(v).x * 0.16, 176, { w: 9, bow: Cam.toView(v).x * 14, dur: 0.36, colors: ZERO_EDGE }); FX.cut(at.x, at.y, 44, Math.PI / 2 + Cam.toView(v).x * 0.3, 120, { w: 2, dur: 0.3, wait: 0.03, colors: ['#bc1624', '#ffa088'] });
        const l = []; for (let r = 8; r < 176; r += 11) { const w = r < 20 ? 0 : fuzz(-5, 5), x = o.x + v.x * r - v.y * w, y = o.y + v.y * r + v.x * w; if (Arena.edge(x, y) < 4) break; l.push([x, y]); } // 땅에 난 금
        FX.brush('ground', 0.9, (g, t, k) => { const n = Math.ceil(l.length * Math.min(1, t / 0.09)), pts = l.slice(0, n).map(([x, y], i) => { const c = Cam.project(x, y); return [c.x, c.y, Math.max(1, (5 - (i / l.length) * 3.4) * (1 - k * 0.7))]; }); dotPath(g, pts, '#1a0406', 3); dotPath(g, pts, k < 0.5 ? '#ff3c3c' : '#8c1420', 0); if (k < 0.25) dotPath(g, pts.map(([x, y]) => [x, y, 1]), '#ffffff', 0); });
        l.forEach(([x, y], i) => { if (i % 3 === 1) FX.after(i * 0.006, () => { FX.debris(x, y, ['#ff3c3c', '#61566d', '#3a2a36'], 4); FX.dust(x, y, 1); }); });
        strike(p, { x0: -50, x1: 118, w: 27, mult: 3.3, kb: 220, launch: 150, cut: 2, stop: 0.15, shake: 8, big: true, gain: 8 });
      }]],
    },

    // 거합: 칼자루를 쥐고 기다린다. 다시 누르거나 끝까지 참으면 draw. 회피와 점프로 그만둘 수 있다
    skill2: {
      calm: true, dur: 1.5, chain: 0.1, free: 9, steer: [0.12, 1.5, 44], seq: [[0, 0.12, 'ult', 0, 1], [0.12, 1.5, 'ult', 2, 2]], sway: [[0, 0, 0, 0, 0], [0.14, -5, 8, 0, -3], [0.95, -8, 11, 0, -5], [1.5, -8, 11, 0, -5]],
      each(p) {
        if (p.ctl.facing) p.turnTo(p.ctl.facing); const was = p.held; p.held = clamp((p.t - IAI.wait) / (IAI.full - IAI.wait), 0, 1); if (p.t > IAI.wait) p.more = { name: 'skill2', t: 0.06, act: 'draw', wait: 0.7, use: (h, T, d) => d < iaiR(h.held) * 0.85 && rand() < 0.04 + h.held * 0.1 };
        if (was < 1 && p.held >= 1) { edgeAlong(2800, 2780, 0.34); FX.light(p.x, p.y, 150, '#ff3c3c', 0.3, 0.6); FX.sparks(p.x, p.y, 18, p.look, 10, ZERO_COLORS, 0.5); } if (p.t > 1.36) { p.more = null; p.start('draw'); }
      },
      cues: [[0, (p) => { p.held = 0; Sound.charge(0.8); hush(p); }]],
    },
    draw: {
      dur: 0.56, chain: 0.34, free: 0.38, seq: [[0, 0.04, 'ult', 3, 3], [0.04, 0.34, 'ult', 4, 5], [0.34, 0.56, 'ult', 6, 7]], sway: [[0, -8, 10, 0, -5], [0.05, 12, 5, 0, 8], [0.3, 8, 4, 0, 5], [0.56, 0, 0, 0, 0]],
      cues: [[0.01, (p) => { const k = p.held || 0; p.push(120 + k * 90); Sound.swing(3); if (k > 0.4) Sound.flash(); fanCut(p, k); FX.dust(p.x, p.y, 2); }], [0.06, (p) => {
        const k = p.held || 0, full = k >= 1, R = iaiR(k); p.held = 0; if (full) { Sound.slam(); p.jolt(7); }
        const foes = inFan(p, R); if (foes.length) strike(p, { only: foes, mult: 1.8 + k * 2.6, kb: 150 + k * 130, launch: full ? 140 : 0, stun: 0.45, cut: full ? 2 : 1, stop: 0.06 + k * 0.08, shake: 3 + k * 5, big: k > 0.5, gain: 4 });
      }]],
    },

    // 난참: 걸으며 여덟 번 긋고, 십자로 크게 베면서 쌓인 칼금을 터뜨린다
    skill3: {
      dur: 1.34, chain: 1.14, free: 1.16, steer: [0.08, 0.86, 74], seq: [[0, 0.1, 'skill2', 1, 2], ...Array.from({ length: 8 }, (_, i) => [0.1 + i * 0.09, 0.19 + i * 0.09, ['basic', 'skill2', 'skill1'][i % 3], ...[[3, 4], [3, 4], [3, 4]][i % 3]]), [0.82, 0.92, 'ult', 2, 3], [0.92, 1.14, 'ult', 4, 5], [1.14, 1.34, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.1, 6, 3, 0, 4], [0.82, 6, 3, 0, 4], [0.9, -7, 7, 0, -4], [0.96, 12, 5, 0, 8], [1.14, 8, 4, 0, 5], [1.34, 0, 0, 0, 0]],
      each(p) { if (p.t < 0.84 && p.ctl.facing) p.turnTo(p.ctl.facing); },
      cues: [[0, () => Sound.charge(0.1)], ...Array.from({ length: 8 }, (_, i) => [0.13 + i * 0.09, (p) => { flurry(p, i); if (i & 1) FX.ghost(p, 'ghost', p.pose, 0.18, fuzz(-9, 9)); strike(p, { x0: -12, x1: 84, w: 32, mult: 0.33, kb: 26, stun: 0.34, soft: true, stop: 0.012, shake: 1.5, gain: 1 }); }]),
        [0.95, (p) => {
          const at = p.ahead(52), a = sees(p.look); Sound.flash(); Sound.slam(); p.push(150); for (const q of [0.72, -0.72]) { FX.cut(at.x, at.y, 24, a + q, 178, { w: 7, dur: 0.38, wait: q < 0 ? 0.05 : 0, colors: ZERO_EDGE }); FX.cut(at.x, at.y, 20, a + q + 0.05, 130, { w: 1, dur: 0.32, wait: q < 0 ? 0.06 : 0.02, colors: ['#bc1624', '#ffa088'] }); } FX.light(at.x, at.y, 190, '#fff2ea', 0.28, 0.6);
          const foes = World.targets.filter((f) => { const dx = f.x - p.x, dy = f.y - p.y, s = dx * p.look.x + dy * p.look.y; return f !== p && f.exposed && s > -14 - f.r && s < 98 + f.r && Math.abs(dy * p.look.x - dx * p.look.y) < 36 + f.r && Math.abs(f.z + (f.base || 0) - p.z - (p.base || 0)) < 40 && Arena.sees(p, f); });
          for (const f of foes) { const n = gashed(f); delete f.tags.cut; for (let i = 0; i < n * 2; i++) FX.cut(0, 0, 26 + fuzz(-12, 12), (i & 1 ? 0.8 : -0.8) + fuzz(-0.4, 0.4), fuzz(60, 84) + n * 7, { follow: f, w: 3, dur: 0.28, wait: 0.03 + i * 0.02, colors: ZERO_EDGE }); if (n) FX.play('zero_shard', f.x, f.y, { up: Math.max(0, f.z), dur: 0.6 }); strike(p, { only: [f], mult: 1.3 + n * 0.5, kb: 230 + n * 8, launch: 120 + n * 10, stop: 0.08 + n * 0.015, shake: 5 + n, big: true, gain: 2 }); }
        }]],
    },

    /* 궁극기 차원참: 넓은 공간을 통째로 벤다 */
    ult: {
      dur: 2.3, chain: 2.06, free: 2.1, safe: true, seq: [[0, 0.44, 'ult', 0, 2], [0.44, 0.52, 'ult', 3, 3], [0.52, 1, 'ult', 4, 5], [1, 1.5, 'skill3', 0, 4], [1.5, 2, 'skill3', 5, 6], [2, 2.3, 'skill3', 7, 7]], sway: [[0, 0, 0, 0, 0], [0.3, -6, 9, 0, -3], [0.5, -8, 11, 0, -5], [0.56, 12, 6, 0, 8], [0.96, 11, 6, 0, 8], [1.3, -3, 7, 0, 0], [1.5, -4, 9, 0, 0], [2.3, 0, 0, 0, 0]],
      cues: [[0, (p) => {
        const at = p.rift = { ...p.ahead(RIFT.ahead), z: 0 }; FX.darken(1.5); Sound.dark(); Sound.charge(0.48); FX.text('DIMENSION CUT', p.x, p.y, -60, '#fff2ea', 2, 1.3); FX.light(at.x, at.y, RIFT.r * 1.3, '#ff3c3c', 0.6, 0.4); FX.play('zero_flame', 0, 1, { follow: p, layer: 'under', loop: true, dur: 0.5, fade: 0.1 });
        FX.brush('ground', RIFT.from, (g, t, k) => { const r = RIFT.r * easeOut(Math.min(1, k * 1.8)), pts = Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * TAU, c = Cam.project(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r); return [c.x, c.y, 2 + k * 2]; }); dotPath(g, pts, '#8c1420', 2); dotPath(g, pts.map(([x, y]) => [x, y, 1]), '#ff3c3c', 0); });
      }],
      [RIFT.from, (p) => {
        const at = p.rift; World.still = { t: 1.3, by: p }; Sound.flash(); Sound.swing(3); p.jolt(7); p.flits = []; p.shatter = tear(p, at); slit(p, 20, 96, { w: 5 });
        p.caught = World.targets.filter((f) => f !== p && f.exposed && groundDist(f, at) < RIFT.r + f.r);
      }],
      ...Array.from({ length: 9 }, (_, i) => [0.6 + i * 0.08, (p) => {
        const a = (i * 2.4) + 1, r = RIFT.r * (0.25 + 0.7 * ((i * 0.37) % 1)), x = p.rift.x + Math.cos(a) * r, y = p.rift.y + Math.sin(a) * r; p.flits.push({ x, y, t: p.t - RIFT.from, dir: i & 1 ? 1 : -1, pose: p.pose }); Sound.swing(i % 4); if (i % 3 === 0) Sound.flash();
        const foes = p.caught.filter((f) => f.exposed); if (foes.length) strike(p, { only: foes, mult: 0.26, kb: 0, stun: 0.9, soft: true, stop: 0, shake: 2, gain: 0 });
      }]),
      [1.44, () => edgeAlong(2600, 900, 0.5)],
      [RIFT.to, (p) => {
        const at = p.rift, v = { ...p.look }; World.still = null; FX.split = p.shatter(); p.shatter = null; FX.flash = 0.6; Sound.slam(); Sound.crumble(); Sound.crackle(); Sound.flash(); p.jolt(13); FX.light(at.x, at.y, RIFT.r * 1.8, '#fff2ea', 0.4, 0.8);
        for (let i = 0; i < 70; i++) { const a = fuzz(TAU), r = RIFT.r * Math.sqrt(fuzz()), q = fuzz(30, 190); FX.parts.push({ x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r, z: fuzz(6, 70), vx: Math.cos(a) * q, vy: Math.sin(a) * q, vz: fuzz(10, 210), g: 420, life: fuzz(0.5, 1.1), t: 0, color: some(['#ffffff', '#fff2ea', '#ffa088', '#ff3c3c', '#bc1624']), size: some([1, 2, 2, 3]) }); } // 깨진 공간의 조각
        for (const f of p.caught) { if (!f.exposed) continue; const n = gashed(f); delete f.tags.cut; strike(p, { only: [f], dir: v, mult: 3.2 + n * 0.4, kb: 150, launch: 140, stop: 0.16, shake: 13, big: true, gain: 0 }); FX.play('zero_shard', f.x, f.y, { dur: 0.7 }); }
        p.caught = null;
      }]],
    },
  },
});
