'use strict';
// Fang: 물어뜯고 할퀴며 빼앗은 피로 버티는 늑대 인간. 한 방은 조금 약하지만 맞힐 때마다 체력을 되찾는다. 수치는 임시다.

const FANG_COLORS = ['#ffffff', '#d3daf8', '#ffc24a', '#8a92cc'], GORE = ['#c81c34', '#ff5a66', '#ffc4c0', '#8f1228'];
const LEECH = { low: 0.35, more: 1.5, hunt: 1.6 }; // 체력이 low 아래면 more 배, 포효한 뒤에는 hunt 배로 더 빼앗는다
// 빼앗은 피가 방울져 Fang에게 날아온다
function drain(p, f, n) {
  const x = f.x, y = f.y; for (let i = 0; i < n; i++) { const life = fuzz(0.22, 0.4), a = { x: x + fuzz(-7, 7), y: y + fuzz(-5, 5), z: f.z + fuzz(18, 40) }; FX.parts.push({ ...a, vx: (p.x - a.x) / life, vy: (p.y - a.y) / life, vz: (p.z + 30 - a.z) / life + 80, g: 160 / life, life, t: 0, color: some(GORE), size: some([2, 2, 3]) }); }
}
/* 세 가닥 발톱 자국. 몸에서 r 만큼 떨어진 앞을 비스듬히 가로지른다. side 는 휘두르는 쪽, up 은 높이, tilt 는 처음과 끝의 높이 차이 */
function rake(p, side, { r = 40, from = -62, to = 58, up = 27, tilt = 13, dur = 0.26, size = 1, gap = 10, n = 3, v = p.look, at = p } = {}) {
  const u = { ...v };
  FX.brush(layerAt(u), dur, (g, t, k) => {
    const q = Math.min(1, t / 0.07), out = Math.max(0, (k - 0.25) / 0.75) ** 1.3;
    for (let i = 0; i < n; i++) {
      const late = Math.abs(i - (n - 1) / 2) * 0.1, head = easeOut(q) * (1 - late), tail = late * 0.8 + out * (1 - late); if (head - tail < 0.05) continue; const pts = [], N = 14; for (let j = 0; j <= N; j++) { const s = lerp(tail, head, j / N), w = tilted(u, side * lerp(from, to, s) + side * (i - 1) * 3), d = r + (i - (n - 1) / 2) * gap + Math.sin(s * Math.PI) * 7, c = Cam.project(at.x + w.x * d, at.y + w.y * d, at.z || 0); pts.push([c.x, c.y - up - lerp(tilt, -tilt, s) + (i - 1) * 2, size * 3.4 * (j / N) ** 0.8 * (1 - (j / N) ** 7) * (1 - k * 0.5)]); }
      dotPath(g, pts, '#3c3d74', 1.4); dotPath(g, pts, '#e4e9ff');
    }
  });
}
/* 질풍 발톱: 세 겹의 초승달 바람이 발톱 모양 그대로 날아간다. lean 은 기운 쪽 */
function drawGale(g) {
  const k = this.t / this.life, W = 15 + 15 * k, v = this.v, thin = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4, tall = Cam.toView({ x: -v.y, y: v.x }).y > 0 ? -12 : 12, at = (ahead, side, up) => { const c = Cam.project(this.x + v.x * ahead - v.y * side, this.y + v.y * ahead + v.x * side, this.z + this.lift); return [c.x, c.y - this.up - up]; };
  for (let i = 0; i < 3; i++) {
    const pts = []; for (let j = 0; j <= 12; j++) { const a = (j / 12 - 0.5) * 2.5; pts.push([...at(Math.cos(a) * 15 - i * 11 + Math.sin(a) * 9 * this.lean, Math.sin(a) * W * (1 - i * 0.14), Math.sin(a) * tall), 4 * thin * Math.cos(a * 0.62) ** 1.8]); }
    dotPath(g, pts, '#3c3d74', 1.4); dotPath(g, pts, '#b4bdec'); dotPath(g, pts.map(([x, y, w]) => [x, y, w * 0.45]), '#ffffff');
  }
  for (let i = 0; i < 4; i++) { const s = (i - 1.5) * W * 0.5, l = 20 + ((this.seed * 97 + i * 31 + this.t * 300) % 22), a = at(-18, s, (s / W) * tall), b = at(-18 - l, s, (s / W) * tall); dotLine(g, a[0], a[1], b[0], b[1], '#d3daf8', 1); }
}
const gale = (p, lean, spec) => { Sound.hiss(700, 4200, 0.7, 0.2, 1); shoot(p, p.look, { speed: 440, life: 0.42, r: 20, up: 25, ahead: 22, pierce: true, lean, draw: drawGale, trail: FANG_COLORS, spec: { leech: 0.3, gain: 2, ...spec } }); };

/* 야수 도약. from~land 동안 far 만큼 뛰어오르고, 내려선 자리의 상대를 덮쳐 문다 */
const POUNCE = { from: 0.16, land: 0.56, far: 150, high: 52, grab: 46, hold: 0.74, bites: [0.14, 0.32, 0.5] };
function pounce(p) {
  p.z = 0; if (Arena.edge(p.x, p.y) < -3) { p.fallOff(); return; }
  const at = { ...p.ahead(10), z: 0 }, near = World.targets.filter((f) => f !== p && f.exposed && f.z < 40 && groundDist(f, at) < POUNCE.grab + f.r && Arena.sees(p, f)).sort((a, b) => groundDist(a, at) - groundDist(b, at)), f = near[0]; // 내려선 발밑에서 가장 가까운 상대
  Sound.slam(); FX.dust(p.x, p.y, 4); p.jolt(5); FX.ring(p.x, p.y, 44, '#b4bdec', { dur: 0.26, w: 5 }); rake(p, 1, { up: 18 }); rake(p, -1, { up: 18, r: 44 });
  const look = { ...p.look }, held = f && f.hold(p, POUNCE.hold, (o) => { o.x = lerp(o.x, p.x + look.x * 17, 0.35); o.y = lerp(o.y, p.y + look.y * 17, 0.35); o.z = Math.max(0, o.z * 0.6); o.show?.('down'); }, (o) => { // 다 물고 나면 걷어찬다
    Sound.slam(); Sound.swing(2); rake(p, 1, { size: 1.5, r: 36, dur: 0.32 }); strike(p, { only: [o], dir: look, mult: 1.3, kb: 300, launch: 150, leech: 0.4, big: true, stop: 0.1, shake: 6, gain: 0 });
  });
  strike(p, { at, r: POUNCE.grab, skip: held ? [f] : [], mult: 1.1, kb: 190, launch: 100, leech: 0.3, stop: 0.06, shake: 4, gain: 0 });
  if (!held) return; Arena.keepIn(p, 6); p.prey = f; p.start('maul');
}
const gnaw = (p) => {
  const f = p.prey; if (!f || f.grip?.by !== p) return; Sound.bite(); p.jolt(3); const n = p.sting(f, 0.75, '#ff5a66'); p.heal(n); drain(p, f, 7);
  FX.play('fang_blood', f.x, f.y, { dur: 0.36, up: -12 }); FX.sparks(f.x, f.y, 14, { x: -p.look.x, y: -p.look.y }, 9, GORE, 0.7); FX.light(f.x, f.y, 100, '#ff3b4e', 0.16, 0.45);
};
/* 월식 광란. 가운데(q)를 도는 일곱 꼭짓점을 별 모양으로 오가며 할퀸 다음, 달에서 떨어져 내려찍는다 */
const RAMPAGE = { from: 0.62, step: 0.15, n: 7, R: 104, slam: 2.06, r: 114 }, LEAPT = RAMPAGE.from + RAMPAGE.step * RAMPAGE.n;
const starAt = (q, i) => { if (i < 0) return { x: q.x, y: q.y }; const a = q.a + i * 3 * (TAU / 7); return { x: q.x + Math.cos(a) * RAMPAGE.R, y: q.y + Math.sin(a) * RAMPAGE.R }; };
function lunge(p, q, i) {
  const a = starAt(q, i - 1), b = starAt(q, i), dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy), v = { x: dx / l, y: dy / l };
  p.look = v; p.aspect(); Sound.swing(1 + (i % 3)); Sound.hiss(600, 3800, 0.5, 0.14, 1);
  const cuts = []; for (const s of [-7, 0, 7]) { let run = null; for (let j = 0; j <= 16; j++) { const u = j / 16, x = a.x + dx * u - v.y * s, y = a.y + dy * u + v.x * s; if (Arena.edge(x, y) < 3) { run = null; continue; } if (!run) cuts.push((run = [])); run.push([x, y, 3.2 * Math.sin(Math.PI * clamp(u, 0.04, 0.96)) ** 0.6, u]); } }
  FX.brush('ground', SCAR_TIME, (g, t, k) => { const to = t / 0.1, w = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4; for (const run of cuts) { const pts = []; for (const [x, y, q, u] of run) { if (u > to) break; const c = Cam.project(x, y); pts.push([c.x, c.y, q * w]); } if (pts.length < 2) continue; dotPath(g, pts, '#1c0a12', 2); dotPath(g, pts, k < 0.35 ? '#ffe9b0' : '#d8742a'); } }); // 바닥에 남는 발톱 자국이 별을 이룬다. 벼랑 너머에는 남지 않는다
  FX.brush('over', 0.24, (g, t, k) => { for (const s of [-8, 0, 8]) { const pts = [], to = Math.min(1, t / 0.1), from = Math.max(0, (k - 0.35) / 0.65); for (let j = 0; j <= 8; j++) { const u = lerp(from, to, j / 8), c = Cam.project(a.x + dx * u - v.y * s, a.y + dy * u + v.x * s, 24); pts.push([c.x, c.y + s * 0.6, 4 * Math.sin(Math.PI * clamp(j / 8, 0.05, 0.95))]); } dotPath(g, pts, '#3c3d74', 2); dotPath(g, pts, '#ffffff'); } });
  const foes = World.targets.filter((f) => { const s = clamp(((f.x - a.x) * dx + (f.y - a.y) * dy) / (l * l), 0, 1); return f !== p && f.exposed && f.z < 60 && Math.hypot(f.x - a.x - dx * s, f.y - a.y - dy * s) < 30 + f.r; });
  for (const f of foes) { if (f.safe > 0) { if (f.human) f.justDodge(p); continue; } strike(p, { only: [f], dir: v, mult: 0.55, kb: 26, stun: 0.3, leech: 0.35, soft: true, stop: 0.02, shake: 2, gain: 0 }); }
}
const SCAR_TIME = 1.7;
castKit({
  id: 'fang', name: 'Fang', job: '늑대 인간 · 발톱', about: '평타를 맞힐 때마다 준 피해의 40%만큼 체력을 되찾고, 체력이 35% 아래면 그 1.5배를 되찾습니다. 대신 피해는 다른 캐릭터의 80%입니다.',
  power: 0.8, r: 11, tall: 58, // power: 모든 피해의 배수
  edge: '#8a92cc', ghost: '#8a92cc', glow: '#c8d0ff', sparks: FANG_COLORS, cadence: [3.5, 6.2], paces: 4, cheer: ['skill3', 4], face: ['idle20', 4, 45],
  onHit(f, spec, p, tip, dmg) { if (!spec.leech || p.dead) return; const k = spec.leech * (p.hp < p.max * LEECH.low ? LEECH.more : 1) * (p.hunt > World.time ? LEECH.hunt : 1); p.heal(Math.max(1, dmg * k)); drain(p, f, spec.soft ? 3 : 5); },
  // 맞은 자리: 나란한 발톱 자국 세 줄
  hitFx(f, x, y, up, v, big, spec) { const q = Cam.toView(v), a = (q.x < 0 ? -1 : 1) * fuzz(0.5, 0.95), len = big ? 50 : 32; for (const i of [-1, 0, 1]) { const o = Cam.toWorld(i * 6, 0); FX.cut(x + o.x, y + o.y, up - i * 6 * Math.sign(a), a, len * (i ? 0.8 : 1), { w: big ? 3 : 2, dur: big ? 0.28 : 0.2, bow: 3, wait: (i + 1) * 0.015, colors: ['#8f1228', '#fff4ee'] }); } if (!spec.soft) FX.play('fang_hit', x, y, { up: up - 18, dir: q.x < 0 ? -1 : 1 }); FX.sparks(x, y, up, v, big ? 12 : 5, GORE, 0.8); },
  names: { attack: '발톱 베기', skill1: '질풍 발톱', skill2: '야수 도약', skill3: '야수의 포효', ult: '월식 광란', dodge: '야수 돌진' },
  shout: '달이 삼킨 밤,|사냥이다!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#0c0a24', '#e88a12', '#ffd070', '#ff5a66'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '허공을 두 번 할퀴어 발톱 모양의 바람을 연달아 날립니다. 바람은 상대를 꿰뚫고 지나가며, 둘째 바람에 맞으면 날아갑니다. 준 피해의 30%를 회복합니다.',
    skill2: '앞으로 높이 뛰어 덮칩니다. 발밑에 깔린 상대는 세 번 물어뜯고 걷어차며, 문 만큼 그대로 회복합니다. 내려설 자리에 바닥이 있는지 살피세요.',
    skill3: '울부짖어 둘레의 상대를 밀어내고 2.2초 동안 느리게 합니다. 그 뒤 6초 동안 Fang은 더 빨라지고, 체력을 1.6배로 빼앗습니다.',
    ult: '월식이 뜨면 별 모양으로 날뛰며 둘레를 할퀴고, 달에서 떨어져 내려찍어 모두 날립니다. 날뛰는 동안 이동 키로 자리를 옮길 수 있고, 준 피해의 35%를 회복합니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다 (0.8배까지 셈한 값)
    attack: ['7 → 7 → 9.5 → 13.5', '공중 9.5', '준 피해의 40% 회복'],
    skill1: ['20', '첫째 바람 9', '둘째 바람 11', '체력 6 회복'],
    skill2: ['28.5', '물어뜯기 6 × 3', '걷어차기 10.5', '체력 22 회복', '물지 못하면 9'],
    skill3: ['5', '6초 동안 피흡 ×1.6'],
    ult: ['53 안팎', '할퀴기 4.4 × 7', '내려찍기 22.5', '체력 18 안팎 회복'],
  },
  skills: { skill1: { mp: 18, cd: 5 }, skill2: { mp: 25, cd: 8 }, skill3: { mp: 30, cd: 14 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 60, w: 28 }, skill1: { x0: 0, x1: 190, w: 24 }, skill2: { at: 150, r: 46 }, skill3: { r: 108 }, ult: { r: RAMPAGE.r } },
  ai: [['ult', 0, 105, 0.2, 0.55], ['skill3', 0, 96, 0.05, 0.4], ['skill2', 105, 178, 0.14, 0.4, 24], ['skill1', 40, 170, 0.08, 0.4, 20], ['attack', 0, 58, 1, 0.42]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill2'],
  gap: { skill2: 150 },
  actions: {
    // 오른 발톱, 왼 발톱, 길게 긋기, 뛰어들며 양손
    atk1: { dur: 0.36, chain: 0.2, free: 0.28, ...beat('basic', 0.09, 0.36, 'slash', { cut: [2, 3, 4, 4, 5, 7] }), cues: [[0.03, (p) => { p.push(190); Sound.swing(2); }], [0.07, (p) => rake(p, 1)], [0.09, (p) => p.hitFront({ mult: 0.88, x0: -10, x1: 58, w: 28, kb: 46, leech: 0.4 })]] },
    atk2: { dur: 0.36, chain: 0.2, free: 0.28, ...beat('skill1', 0.09, 0.36, 'slash', { cut: [1, 1, 2, 2, 3, 3] }), cues: [[0.03, (p) => { p.push(190); Sound.swing(3); }], [0.07, (p) => rake(p, -1)], [0.09, (p) => p.hitFront({ mult: 0.88, x0: -10, x1: 58, w: 28, kb: 46, leech: 0.4 })]] },
    atk3: { dur: 0.44, chain: 0.27, free: 0.35, ...beat('skill1', 0.12, 0.44, 'rise', { cut: [4, 4, 5, 5, 6, 7] }), cues: [[0.04, (p) => { p.push(230); Sound.swing(2); }], [0.1, (p) => rake(p, 1, { r: 44, from: -80, to: 74, tilt: -18, size: 1.15, dur: 0.3 })], [0.12, (p) => p.hitFront({ mult: 1.18, x0: -10, x1: 64, w: 32, kb: 70, leech: 0.4, stop: 0.07, shake: 3 })]] },
    atk4: {
      dur: 0.68, chain: 0.5, free: 0.54, seq: [[0, 0.1, 'skill2', 1, 1], [0.1, 0.2, 'skill2', 2, 2], [0.2, 0.34, 'skill2', 3, 3], [0.34, 0.46, 'skill2', 5, 5], [0.46, 0.68, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.08, -4, 4, 0, -3], [0.16, 2, 0, 14, 3], [0.22, 9, 0, 8, 8], [0.36, 5, 5, 0, 5], [0.68, 0, 0, 0, 0]],
      cues: [[0.08, (p) => { p.push(330); Sound.swing(1); Sound.growl(); }], [0.19, (p) => { rake(p, 1, { r: 42, size: 1.3, dur: 0.32 }); rake(p, -1, { r: 42, size: 1.3, dur: 0.32 }); }], [0.21, (p) => p.hitFront({ mult: 1.7, x0: -12, x1: 66, w: 34, kb: 195, launch: 130, leech: 0.4, stop: 0.11, shake: 5, big: true, gain: 6 })]],
    },
    // 공중에서 비스듬히 내리꽂는다
    airAtk: { dur: 0.46, chain: 0.46, free: 0.46, seq: [[0, 0.1, 'ult', 4, 4], [0.1, 0.46, 'ult', 5, 5]], sway: [[0, 0, 0, 0, 0], [0.08, -5, 0, 3, -3], [0.14, 8, 2, 0, 6], [0.46, 4, 1, 0, 3]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 110); Sound.swing(2); }], [0.1, (p) => { p.push(240); p.vz = Math.min(p.vz, -90); rake(p, 1, { up: 22, size: 1.2 }); p.hitFront({ mult: 1.18, x0: -12, x1: 62, w: 32, kb: 130, launch: 80, leech: 0.4, stop: 0.06, shake: 3 }); }]] },
    dodge: RUSH,

    skill1: {
      dur: 0.72, chain: 0.5, free: 0.54, seq: [[0, 0.12, 'skill1', 1, 1], [0.12, 0.24, 'skill1', 2, 2], [0.24, 0.33, 'skill1', 3, 4], [0.33, 0.48, 'skill1', 5, 5], [0.48, 0.72, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.08, -4, 4, 0, -3], [0.13, 7, 1, 0, 5], [0.28, -3, 2, 0, 0], [0.34, 9, 1, 2, 8], [0.72, 0, 0, 0, 0]],
      cues: [[0, () => Sound.growl()], [0.1, (p) => { p.push(50); Sound.swing(2); rake(p, 1, { size: 1.2 }); }], [0.13, (p) => gale(p, 1, { mult: 1.1, kb: 34, stun: 0.42, stop: 0.04, shake: 2 })], [0.31, (p) => { p.push(70); Sound.swing(3); rake(p, -1, { size: 1.4 }); }], [0.34, (p) => { p.jolt(3); gale(p, -1, { mult: 1.35, kb: 215, launch: 110, big: true, stop: 0.08, shake: 4 }); }]],
    },
    skill2: {
      dur: 0.96, chain: 0.76, free: 0.8, pass: true, glide: [POUNCE.from, POUNCE.land, POUNCE.far], seq: [[0, POUNCE.from, 'skill2', 1, 1], [POUNCE.from, 0.3, 'skill2', 2, 2], [0.3, 0.46, 'skill2', 3, 3], [0.46, POUNCE.land, 'skill2', 4, 4], [POUNCE.land, 0.72, 'skill2', 5, 5], [0.72, 0.96, 'skill2', 6, 7]],
      each(p) { const k = (p.t - POUNCE.from) / (POUNCE.land - POUNCE.from); if (k > 0 && k < 1) p.z = Math.max(1, Math.sin(k * Math.PI) * POUNCE.high); },
      cues: [[0, (p) => { Sound.growl(); FX.light(p.x, p.y, 110, '#c8d0ff', 0.2, 0.3); }], [POUNCE.from, (p) => { Sound.jump(); Sound.swing(0); FX.dust(p.x, p.y, 4); }], [POUNCE.land, pounce]],
    },
    // 깔고 앉아 물어뜯는다
    maul: {
      dur: 1.04, chain: 0.86, free: 0.9, safe: true, seq: [[0, 0.1, 'ult', 6, 6], [0.1, 0.2, 'ult', 0, 0], [0.2, 0.28, 'ult', 6, 6], [0.28, 0.38, 'ult', 0, 0], [0.38, 0.46, 'ult', 6, 6], [0.46, 0.6, 'ult', 0, 0], [0.6, 0.72, 'skill1', 1, 1], [0.72, 0.84, 'skill1', 5, 5], [0.84, 1.04, 'skill1', 6, 7]],
      sway: [[0, 0, 0, 0, 0], [0.1, -6, 0, 3, -3], [0.15, 11, 5, 0, 6], [0.28, -6, 0, 3, -3], [0.33, 11, 5, 0, 6], [0.46, -6, 0, 4, -4], [0.51, 12, 6, 0, 7], [0.66, -5, 3, 0, -4], [0.75, 9, 1, 0, 8], [1.04, 0, 0, 0, 0]], cues: POUNCE.bites.map((t) => [t, gnaw]),
    },
    skill3: {
      dur: 1.02, chain: 0.8, free: 0.84, seq: [[0, 0.28, 'skill3', 1, 2], [0.28, 0.36, 'skill3', 3, 3], [0.36, 0.78, 'skill3', 4, 4], [0.78, 0.86, 'skill3', 5, 5], [0.86, 1.02, 'skill3', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.24, 4, 7, 0, 0], [0.36, -4, 0, 4, -2], [0.76, -3, 0, 3, -1], [1.02, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.growl(); FX.light(p.x, p.y, 120, '#c8d0ff', 0.3, 0.3); }], [0.32, (p) => {
        Sound.howl(); p.jolt(6); for (let i = 0; i < 4; i++) FX.after(i * 0.1, () => { if (p.name === 'skill3') howlRing(p, 118 - i * 8, i); }); FX.light(p.x, p.y, 260, '#c8d0ff', 0.5, 0.55);
        for (const f of strike(p, { r: 108, mult: 0.6, kb: 250, stun: 0.55, leech: 0.5, stop: 0.05, shake: 4, gain: 0 })) { f.drag = 2.2; if (f.kit) FX.text('FEAR', f.x, f.y, 84, '#ff5a66'); }
        p.hunt = World.time + 6; if (p.hunger) p.hunger.life = 0; let puff = 0; p.hunger = lay(p, { x: p.x, y: p.y, r: 1, follow: p, life: 6, each: (z, dt) => { // 사냥하는 동안: 빨라지고, 붉은 기운이 몸에서 피어오른다
          p.slick = Math.max(p.slick, 0.1); if ((puff -= dt) > 0) return; puff = 0.07; FX.parts.push({ x: p.x + fuzz(-12, 12), y: p.y + fuzz(-5, 5), z: p.z + fuzz(6, 50), vx: 0, vy: 0, vz: fuzz(20, 60), g: 0, life: fuzz(0.25, 0.5), t: 0, color: some(GORE), size: some([1, 2, 2]) }); if (Math.hypot(p.vx, p.vy) > 90 && !p.act) FX.ghost(p, 'ghost', p.pose, 0.2);
        } });
      }]],
    },

    /* 궁극기 월식 광란: 별 모양으로 오가며 할퀴고, 달에서 떨어져 내려찍는다 */
    ult: {
      dur: 2.66, chain: 2.4, free: 2.44, safe: true, pass: true, track: true,
      seq: [[0, 0.3, 'ult', 0, 0], [0.3, 0.4, 'skill3', 3, 3], [0.4, RAMPAGE.from, 'skill3', 4, 4], ...Array.from({ length: RAMPAGE.n }, (_, i) => [RAMPAGE.from + RAMPAGE.step * i, RAMPAGE.from + RAMPAGE.step * (i + 1), ...[['dash', 2, 2], ['ult', 5, 5], ['skill2', 3, 3], ['dash', 3, 3]][i % 4]]), [LEAPT, LEAPT + 0.12, 'ult', 3, 3], [LEAPT + 0.12, 1.94, 'ult', 4, 4], [1.94, RAMPAGE.slam, 'ult', 5, 5], [RAMPAGE.slam, 2.4, 'ult', 6, 6], [2.4, 2.66, 'ult', 7, 7]],
      each(p, dt) {
        const q = p.eye, t = p.t - RAMPAGE.from; if (!q || t < 0 || p.t >= RAMPAGE.slam) return; const m = p.ctl.mv; q.x += m.x * 95 * dt; q.y += m.y * 95 * dt; Arena.keepIn(q, 16); p.vx = p.vy = 0;
        if (p.t < LEAPT) { const i = Math.min(RAMPAGE.n - 1, Math.floor(t / RAMPAGE.step)), k = easeOut(Math.min(1, (t / RAMPAGE.step - i) * 1.25)), a = starAt(q, i - 1), b = starAt(q, i); if (i !== q.i) { q.i = i; lunge(p, q, i); } p.x = lerp(a.x, b.x, k); p.y = lerp(a.y, b.y, k); p.z = 5 + Math.sin(k * Math.PI) * 14; }
        else { const k = (p.t - LEAPT) / (RAMPAGE.slam - LEAPT), a = starAt(q, RAMPAGE.n - 1); if (q.i !== 99) { q.i = 99; Sound.jump(); Sound.growl(); p.look = eight({ x: q.x - a.x, y: q.y - a.y }); p.aspect(); } p.x = lerp(a.x, q.x, Math.min(1, k * 1.5)); p.y = lerp(a.y, q.y, Math.min(1, k * 1.5)); p.z = k < 0.62 ? 8 + 118 * easeOut(k / 0.62) : Math.max(1, 126 * (1 - ((k - 0.62) / 0.38) ** 2)); }
        if ((p.ghostT -= dt) <= 0) { p.ghostT = 0.025; FX.ghost(p, 'ghost', p.pose, 0.22); }
      },
      cues: [[0, (p) => {
        const q = (p.eye = { x: p.x, y: p.y, a: Math.atan2(p.look.y, p.look.x), i: -1 }); FX.darken(2.3); Sound.dark(); Sound.growl(); FX.text('LUNAR FRENZY', p.x, p.y, -60, '#ffd070', 2, 1.4); FX.light(p.x, p.y, 260, '#ffc24a', 0.7, 0.45);
        FX.play('fang_moon', 0, 0, { follow: { get x() { return q.x; }, get y() { return q.y; }, z: 0 }, layer: 'under', up: 168, loop: true, dur: 2.3, fade: 0.25 });
      }], [0.32, (p) => { Sound.howl(); p.jolt(5); howlRing(p, 120, 0); FX.after(0.1, () => howlRing(p, 110, 1)); }], [RAMPAGE.slam, (p) => {
        const q = p.eye; p.z = 0; p.x = q.x; p.y = q.y; Arena.keepIn(p, 8); Sound.slam(); Sound.swing(3); Sound.bite(); FX.flash = Math.max(FX.flash, 0.25); p.jolt(12); FX.dust(p.x, p.y, 6); FX.ring(p.x, p.y, RAMPAGE.r + 12, '#ffc24a', { dur: 0.46, w: 10 }); FX.light(p.x, p.y, 300, '#ffc24a', 0.6, 0.6);
        for (let i = 0; i < 6; i++) { const v = tilted(p.look, i * 60); rake(p, i & 1 ? 1 : -1, { v, at: { x: p.x, y: p.y, z: 0 }, r: 62, from: -34, to: 34, up: 12, tilt: 8, size: 1.7, gap: 12, dur: 0.42 }); } FX.debris(p.x, p.y, ['#5e5c6a', '#3a3844', '#d8742a'], 16);
        strike(p, { r: RAMPAGE.r, mult: 2.8, kb: 225, launch: 170, leech: 0.35, big: true, stop: 0.14, shake: 11, gain: 0 });
      }]],
    },
  },
});
// 포효가 퍼지는 고리. 바닥이 아니라 입 높이에서, 떨리는 굵기로 퍼진다
function howlRing(p, R, n) {
  const o = { x: p.x, y: p.y, z: p.z }; FX.brush('under', 0.46, (g, t, k) => {
    const r = lerp(26, R, easeOut(k)), pts = [], N = 48; for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, d = r + Math.sin(a * 14 + t * 60) * 2.4, c = Cam.project(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, o.z); pts.push([c.x, c.y - 34 * (1 - k * 0.6), Math.max(0.6, 3.4 * (1 - k))]); }
    dotPath(g, pts, '#3c3d74', 2); dotPath(g, pts, '#d3daf8');
  });
}
