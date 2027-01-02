'use strict';
// Yuri: 바람을 부리며 춤추는 무희. 공격하는 동안에도 걸음이 멈추지 않고, 바람으로 상대를 원하는 곳으로 밀어낸다. 기술 이름과 수치는 임시다.

const YURI_COLORS = ['#f0d8ff', '#cb94f4', '#ffffff', '#9455c8'], BLOSSOM = ['#ffd6ee', '#f7a6d6', '#ffffff', '#cb94f4', '#e97fc0'];
const petals = (p, n) => FX.sparks(p.x, p.y, 30, p.look, n, BLOSSOM, 0.5);
// 바람에 실려 가는 꽃잎 한 장
const petal = (x, y, z, v, speed, life) => FX.parts.push({ x, y, z, vx: v.x * speed + rand(-14, 14), vy: v.y * speed + rand(-14, 14), vz: rand(-26, 16), g: 8, life, t: 0, color: pick(BLOSSOM), size: 2, leaf: pick(['small', 'small', 'big', 'pale']) });
// 부채가 일으킨 바람. 얇은 바람결 세 가닥이 far 까지 퍼져 나가며 꽃잎을 싣고 간다. half: 벌어진 각의 반(크면 한 바퀴)
function gust(p, far, half, up = 24, n = 5) {
  const a0 = Math.atan2(p.look.y, p.look.x), o = { x: p.x, y: p.y, z: p.z }, whole = half > 3, turn = fuzz(-0.3, 0.3);
  FX.brush(whole || Cam.toView(p.look).y >= -0.1 ? 'over' : p, 0.26, (g, t) => {
    const k = Math.min(1, t / 0.17), dim = 1 - clamp((t - 0.11) / 0.15, 0, 1); g.globalAlpha = 1;
    for (const [lag, wide, w, color] of [[0, 1, 3.4, '#f0d8ff'], [0.16, 0.82, 2.6, '#cb94f4'], [0.34, 0.6, 2, '#ffffff']]) {
      const q = clamp(k - lag * 0.5, 0, 1), r = lerp(30, far - lag * 46, easeOut(q)), h = whole ? 1.05 : half * wide, pts = []; if (q <= 0) continue;
      for (const s0 of whole ? [0, TAU / 3, (TAU * 2) / 3] : [0]) { pts.length = 0; for (let i = 0; i <= 12; i++) { const s = i / 12, a = a0 + turn + s0 + (whole ? t * 7 + lag * 2 : -turn) + lerp(-h, h, s), b = r * (1 - 0.1 * (2 * s - 1) ** 2), c = Cam.project(o.x + Math.cos(a) * b, o.y + Math.sin(a) * b, o.z + up + lag * 14), y = Math.sin(s * Math.PI) * w * dim; pts.push([c.x, c.y, y < 0.6 ? 0 : y]); } dotPath(g, pts, color); }
    }
  });
  for (let i = 0; i < n; i++) { const a = whole ? fuzz(0, TAU) : a0 + fuzz(-half, half), v = { x: Math.cos(a), y: Math.sin(a) }; FX.parts.push({ x: o.x + v.x * 26, y: o.y + v.y * 26, z: o.z + up + fuzz(-10, 12), vx: v.x * (far - 20) * 3.4, vy: v.y * (far - 20) * 3.4, vz: fuzz(-20, 16), g: 8, life: fuzz(0.24, 0.36), t: 0, color: some(BLOSSOM), size: 2, leaf: some(['small', 'small', 'pale']) }); }
}
/* 벚꽃 해일. go: 밀려 나가기 시작하는 시각, far: 나아가는 거리, half: 옆으로 반폭, carry: 상대를 싣고 가는 시간 */
const TIDE = { go: 0.54, speed: 300, far: 470, half: 132, back: 66, carry: 0.46 }, SEA = { n: 128, tile: null }, SHEEN = [-1.1, -0.1, 0.3, 0.9], TIDE_IN = ['#4a1450', '#7d2b78', '#b94a9c', '#e678ba', '#f8a8d4', '#ffd3ea', '#fff3fa'];
function petalSea() { // 꽃잎이 빼곡한 무늬. 0 은 잎과 잎 사이, 1 은 잎의 가장자리, 2 는 잎, 3 은 빛 받은 잎
  const { n } = SEA, q = (SEA.tile = new Uint8Array(n * n).fill(1)); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 330; i++) { const X = rnd() * n, Y = rnd() * n, a = Math.PI / 2 + (rnd() - 0.5) * 1.5, r = 5 + rnd() * 3.4, c = Math.cos(a), s = Math.sin(a), lit = rnd() < 0.3 ? 1 : 0; for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const u = (x * c + y * s) / r, v = (y * c - x * s) / r / 0.56, d = Math.hypot(u, v * (1.2 - u * 0.3)); if (d > 1 || (u > 0.6 && Math.abs(v) < 0.2)) continue; q[((Math.floor(Y) + y + n) % n) * n + ((Math.floor(X) + x + n) % n)] = d > 0.8 ? 0 : u < -0.15 ? 2 + lit : 1 + lit; } }
}
// 파도의 옆모습: [앞으로, 높이, 밝기]. 등에서 올라가 마루를 넘어 앞으로 얇게 말리고, 그 아래는 그늘진다
const CREST = [[-104, 0, 1.2], [-78, 12, 1.8], [-52, 31, 2.4], [-28, 58, 3], [-6, 84, 3.8], [18, 101, 4.8], [44, 101, 5.6], [66, 86, 6], [74, 66, 6], [60, 76, 2.2], [40, 80, 0.8], [22, 66, 0.9], [12, 42, 1.6], [14, 18, 2.5], [28, 0, 3.4]], LIP = 8;
function tide(p) {
  const v = { ...p.look }, side = { x: -v.y, y: v.x }, o = { x: p.x - v.x * TIDE.back, y: p.y - v.y * TIDE.back }, { half, speed, far, go } = TIDE, end = go + far / speed, N = 10, RAMP = TIDE_IN.map(abgr), LIT = Array.from({ length: (CREST.length - 1) * 8 + 1 }, (_, i) => { const j = i >> 3; return lerp(CREST[j][2], (CREST[j + 1] || CREST[j])[2], (i & 7) / 8); }), RIB = Array.from({ length: half * 2 + 3 }, (_, i) => Math.sin((i - half) * 0.19 + Math.sin((i - half) * 0.05) * 2) * 0.45), base = Arena.floor(p.x, p.y);
  const sq = (x) => x * x, head = (t) => speed * Math.max(0, t - go) + sq(Math.min(1, t / go)) * 14, swell = (t) => easeOut(Math.min(1, t / 0.46)) * (1 - sq(clamp((t - end) / 0.4, 0, 1))), lead = (c) => sq(c / half) * -34; // 가운데가 앞서고 양 끝이 처진다
  const tallAt = (c, t) => swell(t) * (1 - 0.34 * sq(sq(c / half))) * (0.95 + 0.07 * Math.sin(c * 0.045 + t * 6) + 0.05 * Math.sin(c * 0.13 - t * 9));
  Sound.hiss(300, 1500, 0.8, 1.2, 0.9); Sound.rumble(0.8);
  for (let i = 0; i < N; i++) { // 옆으로 나눈 조각마다 앞뒤를 따로 가려, 휩쓸린 상대가 파도 속에 있는 것처럼 보인다
    const cols = [0, 1, 2].map((j) => lerp(-half, half, (i + j / 2) / N)), mid = cols[1], body = new Actor(o.x, o.y);
    FX.brush(body, end + 0.42, (g, t) => {
      const h = head(t), roll = t * 190, thin = clamp((t - end) / 0.4, 0, 1); body.x = o.x + v.x * (h + lead(mid) + 4) + side.x * mid; body.y = o.y + v.y * (h + lead(mid) + 4) + side.y * mid; if (swell(t) < 0.03) return;
      const rows = cols.map((c) => { const T = tallAt(c, t), L = h + lead(c), S = 0.45 + 0.55 * Math.min(1, T), claw = 9 * Math.sin(c * 0.31 + Math.sin(t * 5) * 0.8) + 5 * Math.sin(c * 0.73 + t * 11); let arc = 0, F0 = 0, Z0 = 0; return CREST.map(([f, z], j) => { const lip = j > LIP - 3 && j < LIP + 2 ? 1 - Math.abs(j - LIP) / 3 : 0, F = f * S + lip * claw * T, Z = Math.max(0, z * T - lip * claw * 0.5); if (j) arc += Math.hypot(F - F0, Z - Z0); F0 = F; Z0 = Z; const w = Cam.raw(o.x + v.x * (L + F) + side.x * c, o.y + v.y * (L + F) + side.y * c, Z + base); return { x: w.x, y: w.y, d: w.d, z: Z, u: c, v: arc * 0.8 - roll, k: j }; }); });
      const tris = []; for (let r = 0; r < 2; r++) for (let j = 0; j < CREST.length - 1; j++) { const [A, B] = [rows[r], rows[r + 1]]; tris.push([A[j], B[j], B[j + 1]], [A[j], B[j + 1], A[j + 1]]); }
      tris.sort((a, b) => a[0].d + a[1].d + a[2].d - b[0].d - b[1].d - b[2].d); // 가까운 것부터 그려 가려질 점의 색은 셈하지 않는다
      paintMesh(g, tris, (u, w, _, x, y, k) => {
        const e = SEA.tile[((w & 127) << 7) | (u & 127)], r = BAYER[(y & 3) * 4 + (x & 3)], q = (u < 0 ? -u : u) - half * 0.8; let fray = thin > 0 ? thin * 1.5 - e * 0.1 : 0;
        if (k < 1.2) fray = Math.max(fray, 1 - k * 0.8); else if (k > LIP - 1.1 && k < LIP + 1.1) fray = Math.max(fray, 0.62 - Math.abs(k - LIP) * 0.3 - e * 0.18); if (q > 0) fray = Math.max(fray, (q / half) * 5.5 - e * 0.12); if (fray > r) return 0;
        const i = (LIT[(k * 8) | 0] + RIB[u + half + 1] + SHEEN[e] + (r - 0.5) * 0.45 + 0.5) | 0; return RAMP[i < 0 ? 0 : i > 6 ? 6 : i];
      }, 0);
    });
  }
  const taken = new Set(); let puff = 0, hush = 0;
  lay(p, { x: o.x, y: o.y, r: 1, life: end + 0.1, each(z, dt) {
    const t = z.t, h = head(t), big = swell(t); if ((puff -= dt) <= 0) { puff = 0.016; for (let i = 0; i < 4; i++) { const c = fuzz(-half, half), T = tallAt(c, t), f = h + lead(c) + fuzz(-20, 46), x = o.x + v.x * f + side.x * c, y = o.y + v.y * f + side.y * c; if (t < go && i < 2) { const a = fuzz(0, TAU), r = fuzz(90, 190); petal(x + Math.cos(a) * r, y + Math.sin(a) * r, fuzz(6, 90), { x: -Math.cos(a), y: -Math.sin(a) }, r / 0.45, 0.45); } else petal(x, y, fuzz(50, 108) * T, v, fuzz(t < go ? -40 : 240, t < go ? 40 : 430), fuzz(0.4, 0.9)); } }
    if (t > go && (hush -= dt) <= 0) { hush = 0.16; Sound.hiss(300, 1700, 0.5, 0.3, 0.8); const x = o.x + v.x * (h + 10), y = o.y + v.y * (h + 10); FX.light(x, y, 260, '#f394cb', 0.3, 0.4); for (const c of [-80, -30, 30, 80]) if (Arena.edge(x + side.x * c, y + side.y * c) > 4) FX.dust(x + side.x * c, y + side.y * c, 1); if (near2(o, v, h)) FX.shake = Math.max(FX.shake, 3); }
    if (t < go - 0.04 || t > end) return;
    for (const f of World.targets) {
      if (f === p || taken.has(f) || !f.exposed) continue; const dx = f.x - o.x, dy = f.y - o.y, c = dx * side.x + dy * side.y, a = dx * v.x + dy * v.y - h - lead(c); if (Math.abs(c) > half - 4 + f.r || a < -34 - f.r || a > 34 + f.r || f.z > 100 * big || Arena.edge(f.x, f.y) < -6) continue; taken.add(f);
      if (!strike(p, { only: [f], dir: v, mult: 1.2, kb: 1, stun: 0.4, stop: 0.04, shake: 4, gain: 0 }).length) continue; const c1 = clamp(c, -half * 0.8, half * 0.8), z0 = f.z; let n = 0, from = null;
      f.hold(p, Math.min(TIDE.carry * (0.55 + 0.45 * (f.kit?.heft || 1)), Math.max(0.12, end - t)), (w, k, s) => { const H = head(t + s) + lead(c1) + 2, x = o.x + v.x * H + side.x * c1, y = o.y + v.y * H + side.y * c1, e = Math.min(1, s / 0.16); from ||= { x: w.x, y: w.y }; w.x = lerp(from.x, x, e); w.y = lerp(from.y, y, e); w.z = lerp(z0, 44 + Math.sin(s * 9) * 9, Math.min(1, s / 0.22)); if (s > 0.085 * (n + 1) && n < 5) { n++; p.sting(w, 0.52, '#f7a6d6'); FX.sparks(w.x, w.y, 28, v, 5, BLOSSOM, 0.7); } },
        (w) => { Sound.slam(); FX.play('yuri_bloom', w.x, w.y, { up: 24 + w.z }); FX.sparks(w.x, w.y, 30 + w.z, v, 12, BLOSSOM, 0.9); strike(p, { only: [w], dir: v, mult: 5, kb: 115, launch: 200, stop: 0.1, shake: 8, big: true, gain: 0 }); });
    }
  } });
  FX.after(end, () => { const x = o.x + v.x * (head(end) + 10), y = o.y + v.y * (head(end) + 10); Sound.swing(3); for (let i = 0; i < 70; i++) { const c = fuzz(-half, half), a = fuzz(0, TAU); petal(x + side.x * c, y + side.y * c, fuzz(4, 90), { x: v.x * 0.8 + Math.cos(a), y: v.y * 0.8 + Math.sin(a) }, fuzz(40, 210), fuzz(0.5, 1.3)); } });
}
const near2 = (o, v, h) => World.player && Math.hypot(World.player.x - o.x - v.x * h, World.player.y - o.y - v.y * h) < 240; // 파도가 내 곁을 지날 때만 화면이 흔들린다
// 나비춤 한 걸음. n: 몇 번째 걸음인지
function danceStep(n) {
  const last = n === 3;
  return {
    dur: last ? 0.56 : 0.4, chain: last ? 0.42 : 0.26, free: last ? 0.46 : 0.3, safe: true, pass: true, glide: [0.03, 0.2, 104],
    seq: [[0, 0.22, 'skill2', n === 1 ? 1 : 3, n === 1 ? 3 : 5, [0, 0, -1, 1][n]], [0.22, last ? 0.56 : 0.4, 'skill2', last ? 5 : 6, 7]], sway: [[0, 0, 0, 0, 0], [0.1, 0, 0, 9, 0], [0.22, last ? 9 : 0, 3, 0, last ? 6 : 0], [last ? 0.56 : 0.4, 0, 0, 0, 0]],
    cues: [[0, (p) => { Sound.sparkle(); Sound.swing(n); FX.play('yuri_butterfly', p.x, p.y, { up: 26 + n * 6, dir: n & 1 ? 1 : -1, fade: 0.2 }); petals(p, 6); }],
      ...[0.06, 0.15].map((t) => [t, (p) => { FX.play('yuri_spin', 0, 3, { follow: p, dir: n & 1 ? 1 : -1, up: 4 + n * 4 }); petals(p, 5); p.graced = (t < 0.1 ? [] : p.graced || []).concat(strike(p, { r: 46, mult: 0.75, kb: 40, stun: 0.42, soft: true, stop: 0.03, gain: 0, skip: t < 0.1 ? [] : p.graced })); }]),
      last ? [0.24, (p) => { Sound.swing(3); Sound.sparkle(); FX.play('yuri_bloom', p.x, p.y, { up: 26 }); for (const k of [-1, 1]) FX.play('yuri_butterfly', p.x + k * 34, p.y, { up: 30, dir: k, fade: 0.2 }); FX.light(p.x, p.y, 190, '#cb94f4', 0.4, 0.5); strike(p, { r: 62, mult: 1.3, kb: 215, launch: 125, stop: 0.1, shake: 6, big: true, gain: 0 }); }]
        : [0.22, (p) => { p.more = { name: 'skill2', t: 1.1, act: 'dance' + (n + 1), use: (h, T, d) => d < 130 }; }]],
  };
}
castKit({
  id: 'yuri', name: 'Yuri', job: '무희 · 전투 부채', about: '공격하면서도 계속 걸을 수 있습니다. 바람으로 상대를 띄우고, 실어 나르고, 벼랑 쪽으로 밀어냅니다.',
  edge: '#8a63ad', ghost: '#9455c8', glow: '#b47af0', sparks: YURI_COLORS, cadence: [3.6, 5.4],
  names: { attack: '부채', skill1: '돌개바람', skill2: '나비춤', skill3: '하늘춤', ult: '벚꽃 해일', dodge: '회피' },
  shout: '흩날려라,|천 개의 꽃잎!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#1e0a2c', '#b03cea', '#e8acff', '#ffb0dc'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '서로 엇갈리며 나아가는 돌개바람 두 개를 일으킵니다. 닿은 상대는 바람에 실려 떠내려가다가 내던져지며, 벼랑 너머로도 실려 갑니다.',
    skill2: '나비처럼 미끄러지며 벱니다. 1초 안에 다시 누르면 세 번까지 이어지고, 걸음마다 방향을 바꿀 수 있습니다.',
    skill3: '2초 동안 하늘로 떠올라 바닥 공격을 피하며 떠다닙니다. 아래로 꽃잎 칼날이 쏟아지고, 내려앉으며 꽃이 터집니다. 벼랑 밖에서 내려앉으면 떨어집니다.',
    ult: '꽃잎을 모아 산더미 같은 해일을 일으켜 바라보는 쪽으로 밀어 보냅니다. 휩쓸린 상대는 꽃잎에 베이며 떠밀려 가다가, 파도가 부서질 때 크게 내던져집니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['9.5 → 10 → 12 → 4.5 × 3 + 15', '공중 12.5'],
    skill1: ['14, 두 번 실리면 28', '실려 가며 2.5 × 2', '내던질 때 9'],
    skill2: ['35.5', '한 걸음마다 7.5 (세 번)', '세 번째 끝에 13'],
    skill3: ['47', '꽃잎 4.2 × 8', '내려앉으며 13'],
    ult: ['87', '휩쓸릴 때 12', '떠밀려 가며 5 × 5', '내던질 때 50'],
  },
  skills: { skill1: { mp: 20, cd: 6 }, skill2: { mp: 25, cd: 8 }, skill3: { mp: 30, cd: 12 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 82, w: 25 }, skill1: { x0: 0, x1: 210, w: 42 }, skill2: { x0: 0, x1: 110, w: 30 }, skill3: { r: 44 }, ult: { x0: -30, x1: 330, w: 125 } },
  ai: [['ult', 20, 230, 0.12, 0.6, 90], ['skill3', 0, 90, 0.08, 0.5], ['skill2', 30, 120, 0.06, 0.45], ['skill1', 50, 180, 0.05, 0.5, 38], ['attack', 0, 74, 1, 0.44]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill2', 'skill3'],
  art() { // 팔랑이며 도는 꽃잎. 여덟 장이 한 바퀴
    const leaf = (r, [edge, mid, lit]) => Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * TAU, c = Math.cos(t), s = Math.sin(t), thin = 0.35 + 0.65 * Math.abs(Math.cos(t * 1.5)), n = r * 2 + 3, o = r + 1; return bake(n, n, (x, y) => { const u = (x - o) * c + (y - o) * s, v = (-(x - o) * s + (y - o) * c) / thin, d = Math.hypot(u * 0.72, v * (1.25 - u / r * 0.35)); return d > r * 0.74 ? null : u > r * 0.55 && Math.abs(v) < 0.8 ? null : d > r * 0.5 ? edge : u < 0 ? lit : mid; }); });
    Art.leaves = { small: leaf(3, ['#e97fc0', '#f7a6d6', '#ffd6ee']), big: leaf(5, ['#c760a4', '#f59ad0', '#ffe3f3']), pale: leaf(4, ['#cb94f4', '#f0d8ff', '#ffffff']) }; petalSea();
  },
  actions: {
    atk1: { dur: 0.36, chain: 0.19, free: 0.27, steer: [0.02, 0.36, 96], ...beat('basic', 0.08, 0.36), cues: [[0.03, () => Sound.swing(0)], [0.05, (p) => p.fx('yuri_slash', -6)], [0.08, (p) => { gust(p, 84, 0.5); p.hitFront({ mult: 0.95, x0: -10, x1: 82, w: 25, kb: 55 }); }]] },
    atk2: { dur: 0.38, chain: 0.2, free: 0.28, steer: [0.02, 0.38, 96], ...beat('skill1', 0.09, 0.38, 'rise'), cues: [[0.03, () => Sound.swing(1)], [0.06, (p) => p.fx('yuri_slash', -6, { flip: 27 })], [0.09, (p) => { gust(p, 84, 0.5, 30); p.hitFront({ mult: 1, x0: -10, x1: 82, w: 25, kb: 55 }); }]] },
    // 한 바퀴 돌며 둘레를 벤다
    atk3: { dur: 0.46, chain: 0.3, free: 0.36, steer: [0.02, 0.46, 110], ...beat('skill2', 0.1, 0.46, 'spin', { turns: 1 }), cues: [[0.04, () => Sound.swing(2)], [0.08, (p) => { FX.play('yuri_spin', 0, 3, { follow: p, dir: p.dir, up: 6 }); petals(p, 6); }], [0.1, (p) => { gust(p, 74, 4, 20, 9); strike(p, { r: 72, mult: 1.2, kb: 80, stop: 0.06, shake: 3 }); }]] },
    // 부채를 빠르게 놀리다가 크게 부쳐 밀어낸다
    atk4: {
      dur: 0.72, chain: 0.56, free: 0.56, steer: [0.02, 0.36, 90], seq: [[0, 0.1, 'basic', 1, 2], [0.1, 0.34, 'basic', 3, 5], [0.34, 0.52, 'ult', 3, 5], [0.52, 0.72, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.08, -4, 2, 0, -2], [0.12, 5, 1, 0, 4], [0.2, 1, 1, 0, 2], [0.27, 5, 2, 0, 5], [0.34, -3, 2, 0, 2], [0.4, 9, 3, 0, 9], [0.54, 7, 3, 0, 8], [0.72, 0, 0, 0, 0]],
      cues: [[0.06, (p) => { p.fx('yuri_flurry', -4); Sound.swing(3); }], ...[0.1, 0.18, 0.26].map((t, i) => [t, (p) => { Sound.swing(i); gust(p, 86, 0.4, 18 + i * 8, 3); p.hitFront({ mult: 0.45, x0: -8, x1: 84, w: 25, kb: 20, soft: true, stop: 0.02, gain: 1 }); }]),
        [0.4, (p) => { Sound.swing(3); for (let i = 0; i < 22; i++) { const v = tilted(p.look, rand(-22, 22)); petal(p.x, p.y, rand(8, 44), v, rand(120, 380), rand(0.3, 0.6)); } gust(p, 104, 0.62, 26, 0); p.hitFront({ mult: 1.5, x0: -10, x1: 100, w: 28, kb: 190, launch: 110, stop: 0.1, shake: 5, big: true, gain: 5 }); }]],
    },
    airAtk: { dur: 0.42, chain: 0.42, free: 0.42, seq: [[0, 0.42, 'skill3', 3, 5, 1]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 130); Sound.swing(2); }], [0.07, (p) => { FX.play('yuri_spin', 0, 1, { follow: p, dir: p.dir, up: -4 }); petals(p, 10); gust(p, 72, 4, 8, 7); strike(p, { r: 70, mult: 1.25, kb: 110, launch: 60, stop: 0.06, shake: 3 }); }]] },
    dodge: SLIP,

    // 돌개바람: 둘이 서로 엇갈리며 천천히 나아가고, 닿은 상대를 실어 나른다
    skill1: {
      dur: 0.6, chain: 0.42, free: 0.46, ...beat('skill1', 0.2, 0.6, 'heavy'),
      cues: [[0, (p) => { Sound.hiss(300, 1500, 0.5, 0.5, 0.8); FX.light(p.x, p.y, 110, '#b47af0', 0.3, 0.3); }], [0.2, (p) => {
        p.fx('yuri_slash', 0); Sound.swing(3); petals(p, 14);
        for (const turn of [-1, 1]) { const taken = new Set(), weave = (t) => turn * 30 * Math.cos(t * 2.5); shoot(p, p.look, { fx: 'yuri_twister', speed: 112, life: 2.3, r: 26, up: 0, ahead: 34, side: turn * 30, pierce: true,
          each(s, dt) {
            const go = weave(s.t) - weave(s.t - dt); s.x -= s.v.y * go; s.y += s.v.x * go;
            if (Arena.edge(s.x, s.y) < -24) s.life = Math.min(s.life, s.t); if (rand() < dt * 26) { const a = rand(TAU); petal(s.x + Math.cos(a) * 16, s.y + Math.sin(a) * 16, rand(0, 70), { x: -Math.sin(a), y: Math.cos(a) }, 90, 0.6); } if (((s.t * 3) | 0) !== (((s.t - dt) * 3) | 0)) Sound.hiss(500, 1400, 0.22, 0.34, 0.8);
            for (const f of World.targets) {
              if (f === p || taken.has(f) || !f.exposed || f.z > 40 || groundDist(f, s) > 24 + f.r) continue; taken.add(f); const a0 = Math.atan2(f.y - s.y, f.x - s.x); let n = 0;
              if (!f.hold(p, Math.max(0.45, Math.min(0.6, s.life - s.t)), (q, k, t) => { const a = a0 + t * 10; q.x = s.x + Math.cos(a) * 13; q.y = s.y + Math.sin(a) * 9; q.z = Math.min(34, t * 80) + Math.sin(t * 8) * 4; if (t > 0.3 * (n + 1)) { n++; p.sting(q, 0.25, '#cb94f4'); } }, (q) => strike(p, { only: [q], dir: s.v, mult: 0.9, kb: 55, launch: 115, stop: 0.05, big: true, gain: 0 }))) continue;
              Sound.swing(2); FX.light(f.x, f.y, 130, '#b47af0', 0.3, 0.4);
            }
          }, end: (s) => { FX.play('yuri_bloom', s.x, s.y, { up: 20, dur: 0.5 }); Sound.swing(1); } }); }
      }]],
    },
    // 나비춤: 다시 누르면 세 걸음까지 이어진다
    skill2: danceStep(1), dance2: danceStep(2), dance3: danceStep(3),
    // 하늘춤: 떠올라 바닥 공격을 피하며 움직인다
    skill3: {
      dur: 2.7, chain: 2.5, free: 2.54, pass: true, steer: [0.1, 2.05, 150], seq: [[0, 0.14, 'skill3', 0, 1], [0.14, 2.06, 'skill3', 2, 5, 0, 3], [2.06, 2.24, 'skill3', 5, 5], [2.24, 2.7, 'skill3', 6, 7]], sway: [[0, 0, 5, 0, 0], [0.2, 0, 0, 0, 0], [2.06, 0, 0, 0, 0], [2.26, 0, 7, 0, 0], [2.7, 0, 0, 0, 0]],
      each(p) { p.z = p.t < 2.06 ? easeOut(clamp((p.t - 0.06) / 0.3, 0, 1)) * 48 + Math.sin(p.t * 5) * 3 : Math.max(0, 48 * (1 - ((p.t - 2.06) / 0.18) * ((p.t - 2.06) / 0.18))); if (p.t > 0.2 && p.t < 2.1) petal(p.x + rand(-16, 16), p.y + rand(-10, 10), p.z + rand(0, 30), { x: 0, y: 0 }, 0, 0.7); },
      cues: [[0, (p) => { Sound.jump(); Sound.sparkle(); FX.ring(p.x, p.y, 46, '#cb94f4'); FX.play('yuri_bloom', p.x, p.y, { up: 6, layer: 'under', dur: 0.5 }); FX.play('yuri_petals', 0, 1, { follow: p, loop: true, dur: 2, fade: 0.2 }); }],
        ...Array.from({ length: 8 }, (_, i) => [0.38 + i * 0.21, (p) => { Sound.swing(i % 3); const at = { x: p.x, y: p.y, z: 0 }; FX.play('yuri_spin', at.x, at.y + 2, { dir: i & 1 ? -1 : 1, up: -14, layer: 'under' }); FX.ring(at.x, at.y, 42, '#9455c8', { dur: 0.22, r0: 24, w: 3 }); strike(p, { at, r: 40, mult: 0.42, kb: 30, soft: true, stop: 0.02, shake: 1, gain: 0 }); }]),
        [2.24, (p) => { p.z = 0; Sound.slam(); Sound.sparkle(); FX.play('yuri_bloom', p.x, p.y, { up: 20 }); FX.ring(p.x, p.y, 76, '#cb94f4'); FX.light(p.x, p.y, 200, '#cb94f4', 0.4, 0.5); petals(p, 16); strike(p, { r: 62, mult: 1.3, kb: 180, launch: 130, stop: 0.1, shake: 6, big: true, gain: 0 }); }]],
    },
    // 궁극기 벚꽃 해일: 등 뒤에 꽃잎을 모아 커다란 파도를 일으키고, 부채를 휘둘러 밀어 보낸다
    ult: {
      dur: 1.16, chain: 0.94, free: 0.98, safe: true, seq: [[0, 0.16, 'ult', 0, 1], [0.16, 0.62, 'ult', 2, 2], [0.62, 0.94, 'ult', 3, 5], [0.94, 1.16, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.3, -3, 0, 5, -2], [0.58, -6, 0, 8, -4], [0.7, 9, 3, 0, 9], [0.92, 7, 2, 0, 6], [1.16, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(1); Sound.dark(); Sound.sparkle(); FX.text('CHERRY TIDE', p.x, p.y, -60, '#ffd6ee', 2, 1.4); FX.light(p.x, p.y, 240, '#f7a6d6', 1, 0.5); FX.play('yuri_petals', p.x, p.y, { loop: true, dur: 0.9, fade: 0.14 }); }], [0.1, tide],
        [0.64, (p) => { FX.flash = Math.max(FX.flash, 0.2); Sound.slam(); Sound.swing(3); p.jolt(8); p.fx('yuri_slash', 4); FX.play('yuri_bloom', p.x, p.y, { up: 26 }); FX.ring(p.x, p.y, 120, '#f7a6d6', { dur: 0.4, w: 8 }); }]],
    },
  },
});
