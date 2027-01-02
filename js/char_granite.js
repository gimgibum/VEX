'use strict';
// Granite: 목숨은 하나뿐이지만 체력이 두 배이고, 한 방이 무겁고, 잘 밀려나지 않는 바위 거인. 현무암 기둥과 땅울림을 쓴다. 수치는 임시다.

const GRANITE_COLORS = ['#ffc24a', '#8e8c9a', '#e2e0ea', '#ff7a1e'], STONES = ['#8e8c9a', '#5e5c6a', '#3a3844', '#ff8a2a'];
/* 여섯 모난 현무암 기둥. kind 굵기가 다른 여섯 가지, up 바닥 위로 솟은 높이, heat 갈라진 틈이 달아오른 정도(0~3) */
const BASALT = {}, basalt = (kind, up, heat = 1) => {
  up = Math.max(2, Math.round(up / 2) * 2);
  return BASALT[kind + ':' + up + ':' + heat] ||= (() => {
    const R = [9, 11, 8, 10, 12, 9][kind], k = 0.58, top = R * 0.866 * k, rim = (X) => Math.min(R * 0.866, (R - Math.abs(X)) * 1.732) * k, w = R * 2 + 3, LAVA = ['#26232e', '#b8401a', '#ff8a2a', '#ffe08a'][heat];
    const c = outlined(bake(w, Math.ceil(up + top * 2) + 3, (x, y) => {
      const X = x - R - 1, Y = y - 1 - top; if (Math.abs(X) > R) return null; const q = rim(X);
      if (Math.abs(Y) <= q) return Y < -q + 1.2 || X < -R * 0.72 ? '#bab8c6' : (x * 7 + y * 13 + kind * 5) % 11 < 2 ? '#73717f' : '#8b8997';
      if (Y < 0 || Y > up + q) return null;
      const face = X < -R / 2 ? 0 : X < R / 2 ? 1 : 2, d = Y - q, vein = Math.abs(X - Math.sin(d * 0.23 + kind * 2) * R * 0.45 - Math.sin(d * 0.71 + kind) * 1.4) < 0.75 && Math.sin(d * 0.19 + kind * 1.7) > -0.35;
      if (vein) return LAVA; if (Math.abs(Math.abs(X) - R / 2) < 0.55) return '#2c2a35'; if (((d + face * 5 + kind * 3) | 0) % 15 === 0) return '#35333f';
      return d < 1.6 ? ['#73717f', '#82808e', '#575563'][face] : d > up * 0.72 + bayer(x, y) * 8 ? ['#3d3b47', '#464451', '#2c2a35'][face] : ['#55535f', '#62606e', '#3a3844'][face];
    }), '#131119');
    c.ax = R + 1; c.ay = Math.round(1 + top + up); return c;
  })();
};
// 기둥 하나가 솟았다가 가라앉는다
function column(x, y, H, { kind = 0, wait = 0, rise = 0.09, hold = 0.14, sink = 0.24, heat = 2 } = {}) {
  if (Arena.edge(x, y) < 5) return; const body = new Actor(x, y), all = wait + rise + hold + sink; let up = false;
  FX.brush(body, all, (g, t) => {
    if ((t -= wait) < 0) return; if (!up) { up = true; body.cover = Arena.covers(x, y, 30); FX.debris(x, y, STONES, 2); }
    const h = H * (t < rise ? easeOut(t / rise) : t < rise + hold ? 1 + Math.sin(t * 90) * 0.02 : 1 - ((t - rise - hold) / sink) ** 1.6); if (h < 1) return;
    const c = Cam.project(x, y); drawPart(g, basalt(kind, h, heat), Math.round(c.x), Math.round(c.y));
  });
}
/* 땅에 가는 금. 가운데에서 여러 갈래로 뻗고, reach(t) 만큼 벌어지며 heat(t) 만큼 달아오른다. fan 을 주면 dir 쪽 그 각도 안으로만 뻗는다 */
function fissures(o, R, n, dur, reach, heat, { dir = 0, fan = Math.PI, start = 10 } = {}) {
  const lines = []; for (let i = 0; i < n; i++) {
    let a = dir + (fan < 3 ? lerp(-fan, fan, n > 1 ? i / (n - 1) : 0.5) : (i / n) * TAU) + fuzz(-0.12, 0.12), l = [[o.x + Math.cos(a) * start, o.y + Math.sin(a) * start, start]];
    for (let r = start; r < R;) { r += fuzz(11, 20); if (Arena.edge(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r) < 5) break; const b = (a += fuzz(-0.05, 0.05)) + fuzz(-1, 1) * Math.min(0.22, 9 / r); l.push([o.x + Math.cos(b) * r, o.y + Math.sin(b) * r, r]); if (fuzz() < 0.3 && r < R * 0.85) { const s = some([-1, 1]) * fuzz(0.5, 0.9), [x, y] = l.at(-1), n = fuzz(8, 13), e = n + fuzz(7, 12); lines.push([l.at(-1), [x + Math.cos(b + s) * n, y + Math.sin(b + s) * n, r + n], [x + Math.cos(b + s * 0.6) * e, y + Math.sin(b + s * 0.6) * e, r + e]]); } }
    lines.push(l);
  }
  return FX.brush('ground', dur, (g, t) => {
    const far = reach(t), q = heat(t), cold = clamp((dur - t) / 0.35, 0, 1);
    for (const l of lines) { const pts = []; for (const [x, y, r] of l) { if (r > far) break; const c = Cam.project(x, y); pts.push([c.x, c.y, Math.max(0.6, 5 * (1 - r / (R * 1.15))) * cold]); } if (pts.length < 2) continue;
      dotPath(g, pts, '#14121a', 2); if (q > 0.12) dotPath(g, pts, q > 0.6 ? '#ff7a1e' : '#a83a18'); if (q > 0.6) dotPath(g, pts.map(([x, y, w]) => [x, y, w * 0.45]), '#ffe08a'); }
  });
}
// 주먹 앞으로 밀려 나가는 두툼한 바람결
function thump(p, ahead, wide, { dur = 0.2, up = 27 } = {}) {
  const v = { ...p.look }, o = { x: p.x, y: p.y, z: p.z };
  FX.brush(layerAt(v), dur, (g, t, k) => {
    const d = ahead + easeOut(k) * 20, q = (1 - k) ** 1.3;
    for (const [grow, color, w] of [[0, '#5e5c6a', 7], [1, '#c4c2cc', 4], [2, '#ffffff', 2]]) { const pts = []; for (let i = 0; i <= 12; i++) { const a = (i / 12 - 0.5) * 2.1, c = Cam.project(o.x + v.x * (d + Math.cos(a) * 15 + grow - 15) - v.y * Math.sin(a) * wide, o.y + v.y * (d + Math.cos(a) * 15 + grow - 15) + v.x * Math.sin(a) * wide, o.z); pts.push([c.x, c.y - up, Math.max(0, w * q * Math.cos(a) ** 0.7)]); } dotPath(g, pts, color); }
  });
}
// 지각 강타: 앞쪽 땅이 부채꼴로 물결치며 솟는다. 땅에 서 있는 상대만 맞는다
const HEAVE = { rows: [30, 62, 94, 126], gap: 0.075, fan: 54 };
function heave(p) {
  const o = { x: p.x, y: p.y, z: 0 }, v = { ...p.look }, hit = [], cos = Math.cos((HEAVE.fan * Math.PI) / 180);
  fissures(o, 138, 7, 1.15, (t) => 20 + t * 430, (t) => 1.1 - t * 1.1, { dir: Math.atan2(v.y, v.x), fan: 0.9, start: 16 });
  HEAVE.rows.forEach((r, j) => FX.after(j * HEAVE.gap, () => {
    Sound.rock(); if (j === 1) Sound.crumble(); const n = 3 + j; for (let i = 0; i < n; i++) { const w = tilted(v, (i / (n - 1) - 0.5) * 2 * (HEAVE.fan - 8)); column(o.x + w.x * r, o.y + w.y * r, 15 + j * 3 + ((i * 5 + j * 3) % 4) * 3, { kind: (i * 2 + j) % 6, wait: ((i + j) % 3) * 0.012 }); }
    FX.light(o.x + v.x * r, o.y + v.y * r, 130, '#ff8a2a', 0.24, 0.45);
    for (const f of World.targets) {
      const dx = f.x - o.x, dy = f.y - o.y, d = Math.hypot(dx, dy) || 1; if (f === p || !f.exposed || hit.includes(f) || d > r + 22 || f.z > 20 || ((dx * v.x + dy * v.y) / d < cos && d > 24) || !Arena.sees(o, f)) continue;
      hit.push(f); strike(p, { only: [f], dir: { x: (dx / d + v.x) / 2, y: (dy / d + v.y) / 2 }, mult: 2.2, kb: 270, launch: 190, big: true, stop: 0.09, shake: 7, gain: 0 });
    }
  }));
}
/* 현무암 방패: hold 초까지 버틴다. 앞을 막는 기둥 다섯이 공격을 대신 맞고, 맞을 때마다 틈이 달아오른다 */
const SHIELD = { hold: 2.4, max: 4 };
function raiseWall(p) {
  const on = () => World.zones.includes(z) && p.name === 'skill2';
  const z = (p.ward = p.wall = lay(p, { x: p.x, y: p.y, r: 30, follow: p, life: 9, heat: 0, lit: 0, calm: -1, each: () => (p.name === 'skill2' && p.t < SHIELD.hold ? undefined : false),
    cover(h, from, spec) { // 뒤쪽에서 오는 공격은 막지 못한다
      const at = spec?.at || from, dx = at.x - h.x, dy = at.y - h.y; if (dx * h.look.x + dy * h.look.y < -0.25 * Math.hypot(dx, dy)) return false; if (this.t < this.calm) return true;
      this.calm = this.t + 0.14; this.heat = Math.min(SHIELD.max, this.heat + (spec?.big ? 2 : 1)); this.lit = this.t + 0.1; h.mp = Math.min(RULES.mp, h.mp + 3); const a = h.ahead(28);
      Sound.rock(); Sound.hit(false); FX.sparks(a.x, a.y, 26, h.look, 12, GRANITE_COLORS, 0.8); FX.debris(a.x, a.y, STONES, 4); FX.text('BLOCK', h.x, h.y, 84, '#ffc24a'); FX.light(a.x, a.y, 120, '#ff8a2a', 0.2, 0.5); h.jolt(2); return true;
    } }));
  Sound.rock(); Sound.slam(); FX.dust(p.x, p.y, 3); p.jolt(3);
  [-68, -34, 0, 34, 68].forEach((deg, i) => {
    const body = new Actor(p.x, p.y), H = [21, 27, 31, 28, 22][i], kind = [0, 3, 1, 5, 2][i];
    FX.brush(body, SHIELD.hold + 0.3, (g, t) => {
      if (!on()) return false; const w = tilted(p.look, deg), shake = z.t < z.lit ? ((t * 60) | 0) & 1 ? 1 : -1 : 0; body.x = p.x + w.x * 27; body.y = p.y + w.y * 27; if (Arena.edge(body.x, body.y) < 0) return;
      const c = Cam.project(body.x, body.y), img = basalt(kind, H * easeOut(Math.min(1, t / 0.14)), Math.min(3, z.heat)); drawPart(g, shake ? silhouette(img, '#ffe9c0') : img, Math.round(c.x) + shake, Math.round(c.y));
    });
  });
}
function burstWall(p) { // 막는 동안 쌓인 힘으로 기둥을 앞으로 터뜨린다
  const heat = p.wall?.heat || 0, v = { ...p.look }, o = { x: p.x, y: p.y }; p.wall = null; Sound.slam(); Sound.rock(); Sound.crumble(); p.jolt(4 + heat); thump(p, 40, 40, { dur: 0.26, up: 20 });
  for (let i = 0; i < 26 + heat * 6; i++) { const w = tilted(v, fuzz(-46, 46)), s = fuzz(140, 420); FX.parts.push({ x: o.x + w.x * 28, y: o.y + w.y * 28, z: fuzz(4, 30), vx: w.x * s, vy: w.y * s, vz: fuzz(20, 150), g: 480, life: fuzz(0.35, 0.8), t: 0, color: some(STONES), size: some([2, 3, 4, 5]), bounce: true }); }
  for (const a of heat > 1 ? [46, 84] : [50]) { const at = { x: o.x + v.x * a, y: o.y + v.y * a }; if (Arena.edge(at.x, at.y) > 0) FX.play('granite_crash', at.x, at.y, { layer: layerAt(v) }); }
  FX.light(o.x + v.x * 50, o.y + v.y * 50, 190, '#ff8a2a', 0.3, 0.3 + heat * 0.1);
  strike(p, { x0: -8, x1: 98, w: 44, mult: 0.9 + heat * 0.45, kb: 210 + heat * 30, launch: 110 + heat * 18, big: heat > 1, stop: 0.07 + heat * 0.01, shake: 4 + heat, gain: 0 });
}
/* 바위 투척: 굴러가는 바위 */
const boulderArt = () => (BASALT.rock ||= Array.from({ length: 16 }, (_, n) => {
  const a = (n / 16) * TAU, ca = Math.cos(a), sa = Math.sin(a), seeds = [[0, 0, 1], [0.8, 0.1, 0.6], [-0.7, 0.4, 0.6], [0.1, 0.85, 0.5], [-0.2, -0.85, 0.5], [0.65, -0.65, 0.4], [-0.8, -0.4, 0.45], [0.6, 0.7, 0.35], [-0.5, 0.8, 0.3], [0.3, -0.25, 0.92], [-0.35, 0.2, 0.9]].map((s) => { const l = Math.hypot(...s); return s.map((q) => q / l); });
  return outlined(bake(41, 41, (x, y) => {
    const X = x - 20, Y = y - 20, u = X * ca + Y * sa, v = Y * ca - X * sa, b = Math.atan2(v, u), R = 16.5 + Math.sin(b * 3 + 1) * 1.2 + Math.sin(b * 5 + 2) * 0.9, d = Math.hypot(u, v) / R; if (d > 1) return null;
    const w = Math.sqrt(1 - d * d), near = seeds.map((s, i) => [s[0] * (u / R) + s[1] * (v / R) + s[2] * w, i]).sort((p, q) => q[0] - p[0]), s = seeds[near[0][1]], gap = near[0][0] - near[1][0]; if (gap < 0.02) return (near[0][1] + near[1][1]) % 5 === 1 ? '#ff8a2a' : '#25232d';
    const nx = s[0] * ca - s[1] * sa, ny = s[0] * sa + s[1] * ca, l = -nx * 0.5 - ny * 0.72 + s[2] * 0.48 + (bayer(x, y) - 0.5) * 0.12; return l > 0.78 ? '#a6a4b2' : l > 0.5 ? '#82808e' : l > 0.18 ? '#62606e' : l > -0.18 ? '#464451' : '#2f2d38';
  }), '#131119');
}));
const putBoulder = (g, c, up, turn) => drawPart(g, boulderArt()[((Math.floor(turn) % 16) + 16) % 16], Math.round(c.x), Math.round(c.y - up));
function throwRock(p) {
  const v = { ...p.look }, spin = Cam.toView(v).x < -0.1 ? -1 : 1; let high = 52, vh = -20, land = false;
  Sound.swing(0); Sound.rock(); p.jolt(3);
  shoot(p, v, { speed: 350, life: 1.35, r: 19, up: 16 + high, ahead: 20, pierce: true, roll: 0, spec: { mult: 1.9, kb: 290, launch: 140, big: true, stop: 0.08, shake: 5, gain: 0 },
    draw(g) { const c = Cam.project(this.x, this.y, this.lift); g.globalAlpha = 0.35; dotPath(g, [[c.x - 13, c.y, 5], [c.x, c.y, 10], [c.x + 13, c.y, 5]], '#0a0612'); g.globalAlpha = 1; putBoulder(g, c, this.up, this.roll); },
    each(s, dt) {
      vh -= 900 * dt; high += vh * dt; if (high <= 0) { high = 0; if (!land || vh < -120) { Sound.rock(); Sound.slam(); FX.dust(s.x, s.y, 4); FX.debris(s.x, s.y, STONES, 6); FX.ring(s.x, s.y, 34, '#8e8c9a', { dur: 0.24, w: 4 }); if (p.mine) p.jolt(3); } vh = land ? 0 : 130; land = true; }
      if (land) s.speed = Math.max(90, s.speed - 210 * dt); s.up = 16 + high; s.roll += (s.speed * dt * 16 * spin) / (TAU * 16); // 구른 거리만큼 돈다
      if (land && high < 1 && fuzz() < dt * 30) FX.dust(s.x - v.x * 14, s.y - v.y * 14);
      if (Arena.edge(s.x, s.y) < -6) { s.over = true; s.life = s.t; } // 벼랑 너머로 굴러 떨어진다
    },
    end: (s) => {
      if (s.over) { const at = { x: s.x, y: s.y }; Sound.fall(); FX.brush('under', 1.1, (g, t) => putBoulder(g, Cam.raw(at.x + v.x * 90 * t, at.y + v.y * 90 * t, -260 * t * t), 16, s.roll + t * 20 * spin)); return; }
      Sound.slam(); Sound.crumble(); FX.play('granite_crash', s.x, s.y + 1); FX.debris(s.x, s.y, STONES, 18); FX.light(s.x, s.y, 170, '#ff8a2a', 0.3, 0.5); if (p.mine) p.jolt(5);
      strike(p, { at: { x: s.x, y: s.y, z: 0 }, r: 46, skip: s.hit, mult: 0.9, kb: 220, launch: 120, stop: 0.05, shake: 4, gain: 0 });
    } });
}
/* 대지 붕괴: 땅을 네 번 내려친다. R 그때마다 금이 간 땅의 반지름 */
const COLLAPSE = { at: [0.62, 1.04, 1.46, 2.08], R: [86, 122, 158, 190] };
function pound(p, n) {
  const o = p.quake, R = COLLAPSE.R[n], last = n === 3, low = (f) => f.z > 14; o.reach = R; o.heat = 1;
  Sound.slam(); Sound.rock(); Sound.rumble(last ? 1.1 : 0.4); p.jolt(last ? 14 : 6 + n); FX.ring(o.x, o.y, R + 10, '#ffb04a', { dur: last ? 0.5 : 0.34, w: last ? 12 : 7, core: '#fff0c0' }); FX.light(o.x, o.y, R * 1.8, '#ff8a2a', last ? 0.8 : 0.4, last ? 0.8 : 0.5); FX.play('granite_crash', p.x + p.look.x * 20, p.y + p.look.y * 20 + 2, { dir: n & 1 ? -1 : 1 });
  if (!last) {
    const c = 7 + n * 3; for (let i = 0; i < c; i++) { const a = ((i + n * 0.37) / c) * TAU, r = R - 12 - (i % 2) * 14; column(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, 14 + (i % 3) * 5, { kind: (i + n) % 6, wait: 0.04 + (i % 3) * 0.02, hold: 0.1 }); }
    for (const f of strike(p, { at: o, r: R, skip: World.targets.filter(low), mult: 0.9, kb: 20, stun: 0.2, stop: 0.04, shake: 4, gain: 0 })) f.drag = 0.7; return;
  }
  FX.flash = Math.max(FX.flash, 0.3); Sound.crumble(); Sound.hiss(700, 60, 1, 0.9, 0.5);
  for (const [r, c, H] of [[30, 5, 52], [74, 9, 44], [118, 13, 36], [162, 17, 28]]) for (let i = 0; i < c; i++) { const a = ((i + r * 0.013) / c) * TAU; column(o.x + Math.cos(a) * (r + (i % 2) * 12), o.y + Math.sin(a) * (r + (i % 2) * 12), H + ((i * 7) % 5) * 4, { kind: (i * 3 + (r | 0)) % 6, wait: r * 0.0009 + (i % 3) * 0.015, hold: 0.34, sink: 0.4, heat: 3 }); }
  ringOut({ ...o, look: p.look }, 4, 96, (x, y, v, i) => { if (Arena.edge(x, y) > 0) FX.after(i * 0.03, () => FX.play('granite_burst', x, y, { layer: layerAt(v), dir: i & 1 ? 1 : -1 })); }); FX.play('granite_burst', o.x, o.y, { layer: 'under' });
  strike(p, { at: o, r: R, skip: World.targets.filter(low), mult: 5, kb: 310, launch: 240, stop: 0.15, shake: 14, big: true, near: R, gain: 0 });
}
castKit({
  id: 'granite', name: 'Granite', job: '바위 거인 · 맨주먹', about: '목숨은 언제나 하나지만 체력이 400이고, 피해가 다른 캐릭터의 1.5배이며, 맞아도 덜 밀려납니다. 벼랑만은 조심하세요.',
  hp: 400, lives: 1, power: 1.5, heft: 0.4, r: 14, tall: 62, // heft 0.4: 넉백을 다른 캐릭터의 40%만 받는다
  edge: '#6c6a78', ghost: '#8e8c9a', glow: '#ff9a3a', sparks: GRANITE_COLORS, cadence: [2.9, 5.2], paces: 4, cheer: ['skill1', 3], face: ['idle20', 2, 46],
  hitFx(f, x, y, up, v, big) { FX.play('granite_hit', x, y, { up: up - 20 }); FX.debris(x, y, STONES, big ? 9 : 4); if (big) { FX.ring(f.x, f.y, 40, '#c4c2cc', { dur: 0.26, w: 5 }); Sound.rock(); } },
  names: { attack: '암석 주먹', skill1: '지각 강타', skill2: '현무암 방패', skill3: '바위 투척', ult: '대지 붕괴', dodge: '어깨 돌진' },
  shout: '대지여,|무너져라!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#1a0c08', '#ff5a12', '#ffb060', '#d8d4e0'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '두 주먹으로 땅을 내려쳐, 앞쪽 땅을 부채꼴로 물결치듯 솟구치게 합니다. 땅에 서 있던 상대는 높이 떠서 멀리 날아갑니다. 뛰어오르면 피할 수 있습니다.',
    skill2: '현무암 기둥을 세우고 2.4초까지 버팁니다. 앞과 옆에서 오는 공격은 모두 막고 밀려나지도 않습니다. 막을수록 달아올라, 다시 누르면 더 세게 터집니다. 등 뒤는 막지 못합니다.',
    skill3: '땅에서 바위를 뽑아 던집니다. 바위는 떨어진 뒤에도 굴러가며 부딪치는 상대를 모두 날리고, 멈추면 부서지며 둘레를 때립니다.',
    ult: '땅을 네 번 내려칩니다. 칠 때마다 금이 더 멀리 퍼지고, 네 번째에는 금이 간 땅이 통째로 솟구쳐 상대를 바깥으로 날립니다. 땅이 울리는 순간 뛰어오르면 피할 수 있습니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다 (1.5배까지 셈한 값)
    attack: ['16.5 → 17 → 21 → 30', '공중 21'],
    skill1: ['33'],
    skill2: ['13.5 ~ 40.5', '막지 않으면 13.5', '한 번 막을 때마다 +7 (네 번까지)'],
    skill3: ['28.5', '부딪칠 때 28.5', '부서질 때 둘레에 13.5'],
    ult: ['115.5', '내려치기 13.5 × 3', '마지막 75'],
  },
  skills: { skill1: { mp: 22, cd: 6 }, skill2: { mp: 20, cd: 9 }, skill3: { mp: 25, cd: 7 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 62, w: 26 }, skill1: { fan: HEAVE.fan, x1: 142 }, skill3: { x0: 0, x1: 240, w: 20 }, ult: { r: 158 } },
  ai: [['ult', 0, 130, 0.12, 0.6], ['skill1', 0, 118, 0.3, 0.45], ['skill3', 80, 230, 0.06, 0.45, 18], ['skill2', 0, 80, 0.03, 0.15], ['attack', 0, 58, 1, 0.48]],
  when: { skill2: 'guard' }, // 봇은 공격이 들어올 때도 쓴다
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill3'],
  art() { boulderArt(); for (const [heat, top] of [[0, 32], [1, 32], [2, 44], [3, 68]]) for (let k = 0; k < 6; k++) for (let up = 2; up <= top; up += 2) basalt(k, up, heat); }, // 싸우는 도중에 끊기지 않게 미리 찍어 둔다
  actions: {
    // 오른 주먹, 두 주먹, 밀쳐 내기, 땅 내려치기
    atk1: { dur: 0.46, chain: 0.27, free: 0.35, ...beat('basic', 0.14, 0.46, 'heavy', { cut: [1, 3, 4, 4, 5, 7] }), cues: [[0.07, (p) => { p.push(170); Sound.swing(0); }], [0.13, (p) => thump(p, 42, 17)], [0.14, (p) => p.hitFront({ mult: 1.1, x0: -10, x1: 62, w: 24, kb: 80, stop: 0.06, shake: 3 })]] },
    atk2: { dur: 0.46, chain: 0.27, free: 0.35, ...beat('skill3', 0.14, 0.46, 'heavy', { cut: [2, 2, 4, 4, 6, 7] }), cues: [[0.07, (p) => { p.push(170); Sound.swing(0); }], [0.13, (p) => thump(p, 42, 20)], [0.14, (p) => p.hitFront({ mult: 1.15, x0: -10, x1: 62, w: 26, kb: 80, stop: 0.06, shake: 3 })]] },
    atk3: { dur: 0.54, chain: 0.36, free: 0.44, ...beat('skill2', 0.18, 0.54, 'heavy', { cut: [1, 3, 4, 4, 5, 7] }), cues: [[0.1, (p) => { p.push(200); Sound.swing(1); }], [0.17, (p) => { thump(p, 36, 34, { dur: 0.24, up: 30 }); thump(p, 30, 30, { dur: 0.2, up: 20 }); }], [0.18, (p) => p.hitFront({ mult: 1.4, x0: -14, x1: 58, w: 40, kb: 130, stop: 0.08, shake: 4 })]] },
    atk4: {
      dur: 0.8, chain: 0.62, free: 0.64, seq: [[0, 0.16, 'skill1', 1, 2], [0.16, 0.25, 'skill1', 3, 3], [0.25, 0.36, 'skill1', 4, 4], [0.36, 0.58, 'skill1', 5, 5], [0.58, 0.8, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.2, -5, 0, 5, -2], [0.26, 9, 6, 0, 7], [0.5, 7, 5, 0, 6], [0.8, 0, 0, 0, 0]],
      cues: [[0.12, (p) => { p.push(190); Sound.swing(0); }], [0.25, (p) => { const a = p.ahead(38); Sound.slam(); Sound.rock(); fissures(a, 46, 6, 0.8, (t) => t * 500, (t) => 1.1 - t * 1.6, { start: 4 }); FX.play('granite_crash', a.x, a.y + 1, { layer: layerAt(p.look) }); FX.light(a.x, a.y, 130, '#ff8a2a', 0.25, 0.45); strike(p, { at: { ...a, z: p.z }, r: 46, dir: p.look, mult: 2, kb: 235, launch: 150, stop: 0.12, shake: 7, big: true, gain: 6 }); }]],
    },
    // 공중에서 몸째로 떨어져 내린다
    airAtk: {
      dur: 0.9, chain: 0.9, free: 0.9, seq: [[0, 0.14, 'skill1', 3, 3], [0.14, 0.9, 'skill1', 4, 4]],
      cues: [[0, (p) => { p.vz = Math.max(p.vz, 130); p.slammed = false; Sound.swing(0); }], [0.14, (p) => { p.vz = -460; Sound.swing(1); }]],
      each(p, dt) { if (p.t < 0.14 || p.slammed || p.z + p.vz * dt * 2 > 4 || Arena.edge(p.x, p.y) < 0) return; p.slammed = true; Sound.slam(); Sound.rock(); p.jolt(5); FX.ring(p.x, p.y, 58, '#c4c2cc', { dur: 0.3, w: 7 }); FX.debris(p.x, p.y, STONES, 10); fissures({ x: p.x, y: p.y }, 50, 7, 0.7, (t) => t * 500, (t) => 1 - t * 1.7, { start: 8 }); strike(p, { at: { x: p.x, y: p.y, z: 0 }, r: 52, mult: 1.4, kb: 170, launch: 110, stop: 0.08, shake: 5 }); },
    },
    dodge: RUSH,

    skill1: {
      dur: 0.94, chain: 0.72, free: 0.76, seq: [[0, 0.2, 'skill1', 1, 2], [0.2, 0.34, 'skill1', 3, 3], [0.34, 0.42, 'skill1', 4, 4], [0.42, 0.7, 'skill1', 5, 5], [0.7, 0.94, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.28, -8, 0, 7, -3], [0.35, 11, 8, 0, 7], [0.62, 9, 7, 0, 6], [0.94, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.growl(); Sound.charge(0.3); FX.light(p.x, p.y, 120, '#ff8a2a', 0.34, 0.3); }], [0.34, (p) => { Sound.slam(); Sound.rumble(0.5); p.jolt(8); const a = p.ahead(24); FX.play('granite_crash', a.x, a.y + 1, { layer: layerAt(p.look) }); heave(p); }]],
    },
    skill2: {
      dur: SHIELD.hold + 0.6, chain: SHIELD.hold + 0.36, free: SHIELD.hold + 0.4, guards: true, track: true, seq: [[0, 0.14, 'skill2', 1, 2], [0.14, SHIELD.hold, 'skill2', 3, 3], [SHIELD.hold, SHIELD.hold + 0.24, 'skill2', 4, 4], [SHIELD.hold + 0.24, SHIELD.hold + 0.6, 'skill2', 5, 7]],
      each(p) {
        const z = p.wall, T = !p.human && p.ctl.target; if (p.t < 0.2 || p.t >= SHIELD.hold || !z) return; p.turnTo(p.ctl.facing);
        if (p.t > 0.3 && (p.ctl.take('skill2') || (T && T.exposed && groundDist(T, p) < 84 && (z.heat >= 2 || p.t > 1.2)))) p.t = SHIELD.hold;
      },
      cues: [[0.1, raiseWall], [SHIELD.hold, burstWall]],
    },
    skill3: {
      dur: 1.04, chain: 0.8, free: 0.84, seq: [[0, 0.2, 'skill3', 1, 1], [0.2, 0.34, 'skill3', 2, 2], [0.34, 0.54, 'skill3', 3, 3], [0.54, 0.66, 'skill3', 4, 4], [0.66, 0.84, 'skill3', 5, 5], [0.84, 1.04, 'skill3', 6, 7]], each(p) { if (p.t < 0.48) p.turnTo(p.ctl.facing); }, track: true,
      cues: [[0.06, (p) => { Sound.crumble(); const a = p.ahead(22); FX.debris(a.x, a.y, STONES, 8); FX.dust(a.x, a.y, 3); fissures(a, 30, 6, 0.6, (t) => t * 300, (t) => 0.9 - t * 1.6, { start: 3 });
        FX.brush(layerAt(p.look), 0.48, (g, t) => { if (p.name !== 'skill3') return false; const k = clamp((t - 0.1) / 0.2, 0, 1), e = k * k * (3 - 2 * k), c = Cam.project(p.x + p.look.x * lerp(22, 4, e), p.y + p.look.y * lerp(22, 4, e), 0); if (t < 0.1) { g.save(); g.beginPath(); g.rect(c.x - 30, c.y - 60, 60, 64); g.clip(); putBoulder(g, c, 16 - (1 - t / 0.1) * 30, 0); g.restore(); } else putBoulder(g, c, lerp(16, 78, e), e * 3); }); }], [0.54, throwRock]],
    },

    /* 궁극기 대지 붕괴: 네 번 내려칠 때마다 금이 멀리 퍼지고, 마지막에 모두 솟구친다 */
    ult: {
      leap: [2.08, 2000], dur: 2.9, chain: 2.62, free: 2.66, safe: true, seq: [[0, 0.3, 'ult', 1, 1], [0.3, 0.46, 'ult', 2, 2], [0.46, 0.62, 'ult', 3, 3], [0.62, 0.7, 'ult', 4, 4], [0.7, 0.84, 'ult', 5, 5], [0.84, 1.04, 'ult', 2, 3], [1.04, 1.12, 'ult', 4, 4], [1.12, 1.26, 'ult', 5, 5], [1.26, 1.46, 'ult', 2, 3], [1.46, 1.54, 'ult', 4, 4], [1.54, 1.68, 'ult', 5, 5], [1.68, 1.84, 'ult', 2, 2], [1.84, 2.08, 'ult', 3, 3], [2.08, 2.16, 'ult', 4, 4], [2.16, 2.56, 'ult', 5, 5], [2.56, 2.9, 'ult', 6, 7]],
      cues: [[0, (p) => {
        FX.darken(2.6); Sound.dark(); Sound.rumble(0.6); Sound.charge(0.55); FX.text('CATACLYSM', p.x, p.y, -60, '#ffc24a', 2, 1.4); FX.light(p.x, p.y, 250, '#ff8a2a', 0.7, 0.5); p.quake = { x: p.x, y: p.y, z: 0, reach: 0, heat: 0 }; const o = p.quake; let far = 0, hot = 0, last = 0;
        fissures(o, COLLAPSE.R[3], 12, 3.7, (t) => { const dt = t - last; last = t; far = Math.max(far, lerp(far, o.reach, 1 - Math.exp(-dt * 16))); hot = lerp(hot, o.heat, 1 - Math.exp(-dt * 12)); o.heat = Math.max(t > 2.3 ? 0 : 0.5, o.heat - dt * 1.4); return far; }, () => hot, { start: 14 });
        for (let i = 0; i < 30; i++) { const a = fuzz(TAU), r = fuzz(20, 150); FX.parts.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: 1, vx: 0, vy: 0, vz: fuzz(20, 90), g: 30, life: fuzz(0.5, 1.5), t: 0, color: some(STONES), size: some([1, 2, 3]) }); } // 땅이 떨며 떠오르는 돌 부스러기
      }], ...COLLAPSE.at.map((t, n) => [t, (p) => pound(p, n)])],
    },
  },
});
