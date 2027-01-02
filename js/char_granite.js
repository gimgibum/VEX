'use strict';
// Granite: 목숨은 하나뿐이지만 체력이 두 배이고, 한 방이 무겁고, 잘 밀려나지 않는 바위 거인. 돌기둥을 솟구치고 넘어뜨리고, 상대를 집어 던진다. 수치는 임시다.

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
function thump(p, ahead, wide, { dur = 0.2, up = 21 } = {}) {
  const v = { ...p.look }, o = { x: p.x, y: p.y, z: p.z };
  FX.brush(layerAt(v), dur, (g, t, k) => {
    const d = ahead + easeOut(k) * 20, q = (1 - k) ** 1.3;
    for (const [grow, color, w] of [[0, '#5e5c6a', 7], [1, '#c4c2cc', 4], [2, '#ffffff', 2]]) { const pts = []; for (let i = 0; i <= 12; i++) { const a = (i / 12 - 0.5) * 2.1, c = Cam.project(o.x + v.x * (d + Math.cos(a) * 15 + grow - 15) - v.y * Math.sin(a) * wide, o.y + v.y * (d + Math.cos(a) * 15 + grow - 15) + v.x * Math.sin(a) * wide, o.z); pts.push([c.x, c.y - up, Math.max(0, w * q * Math.cos(a) ** 0.7)]); } dotPath(g, pts, color); }
  });
}
/* 커다란 모난 돌을 그 자리에서 도트로 그린다. 화면을 돌려도, 돌이 기울거나 굴러도 면마다 제대로 보인다.
   list: { o 밑면의 가운데 [x, y, z], a 기둥이 뻗은 쪽, l 길이, p 와 q 밑면의 두 반지름, jag 윗면 모서리마다의 높낮이, jag0 밑면의 것, from 무늬가 시작하는 자리, heat 달아오른 정도 } 바닥 아래(z < 0)는 그리지 않는다 */
const carve = (() => {
  const RAMP = ['#18161f', '#25232d', '#34313d', '#47444f', '#5d5a67', '#7b7886', '#a3a1b0'].map(abgr), HOT = ['#26232e', '#b8401a', '#ff8a2a', '#ffe08a'].map(abgr), INK = abgr('#131119');
  let grain = null; const TW = 64, TH = 256;
  const weave = () => { // 무늬: 1 금, 2 달아오른 틈, 3 얼룩
    grain = new Uint8Array(TW * TH); const wave = (v, k) => Math.sin(v * 0.13 + k) * 3 + Math.sin(v * 0.41 + k * 2) * 1.6;
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
      const row = Math.floor((y + wave(x * 2, 1) * 0.5) / 26), d = (y + wave(x * 2, 1) * 0.5) - row * 26, joint = (row * 17 + 9) % TW, side = Math.min(Math.abs(x - joint - wave(y, row) * 0.4), Math.abs(((x + 32) % TW) - ((joint + 30) % TW) - wave(y, row + 3) * 0.4));
      const vein = (Math.abs(x - 30 - wave(y, 4) * 2.2) < 1.1 && Math.sin(y * 0.085 + 1) > -0.45) || (Math.abs(x - 52 - wave(y, 7) * 1.8) < 0.9 && Math.sin(y * 0.11 + 3) > 0.1); grain[y * TW + x] = vein ? 2 : d < 1.1 || side < 0.8 ? 1 : (x * 7 + y * 13 + ((x * y) >> 3)) % 23 < 2 ? 3 : 0;
    }
  };
  return (g, list, base = 0) => {
    if (!grain) weave(); const tris = [], eye = { ...Cam.toWorld(0, Cam.cp), z: Cam.sp };
    for (const s of list) {
      const n = s.box ? 4 : 6, wide = Math.hypot(...s.p), deep = Math.hypot(...s.q), rim = Array.from({ length: n }, (_, i) => (s.box ? [i === 0 || i === 3 ? 1 : -1, i < 2 ? 1 : -1] : [Math.cos((i / n) * TAU), Math.sin((i / n) * TAU)]));
      const at = ([c, k], h) => [0, 1, 2].map((i) => s.o[i] + s.p[i] * c + s.q[i] * k + s.a[i] * h), spot = ([x, y, z], u, v) => { const c = Cam.raw(x, y, z + base); return { x: c.x, y: c.y, d: c.d, z, u, v }; };
      const face = (pts, m) => { const l = Math.hypot(...m) || 1; if (m[0] * eye.x + m[1] * eye.y + m[2] * eye.z <= 0) return; const w = Cam.toView({ x: m[0] / l, y: m[1] / l }), lit = 2.7 - w.x * 1.35 + w.y * 0.35 + (m[2] / l) * 2.1; for (let i = 1; i < pts.length - 1; i++) tris.push([pts[0], pts[i], pts[i + 1], { lit, heat: s.heat ?? 1 }]); };
      const low = rim.map((_, i) => s.jag0?.[i] || 0), top = rim.map((_, i) => s.l + (s.jag?.[i] || 0)), from = s.from || 0;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = rim[i], B = rim[j], w = Math.hypot((A[0] - B[0]) * wide, (A[1] - B[1]) * deep), u = i * 23 + 8, m = [0, 1, 2].map((k) => (s.p[k] * (A[0] + B[0])) / (wide * wide) + (s.q[k] * (A[1] + B[1])) / (deep * deep)); face([spot(at(A, low[i]), u, from + s.l - low[i]), spot(at(B, low[j]), u + w, from + s.l - low[j]), spot(at(B, top[j]), u + w, from + s.l - top[j]), spot(at(A, top[i]), u, from + s.l - top[i])], m); }
      face(rim.map((r, i) => spot(at(r, top[i]), 52 + r[0] * wide, 90 + r[1] * deep)), s.a); face(rim.map((r, i) => spot(at(r, low[i]), 52 + r[0] * wide, 150 + r[1] * deep)), s.a.map((v) => -v));
    }
    paintMesh(g, tris, (u, v, { lit, heat }, x, y) => {
      const q = grain[(((v % TH) + TH) % TH) * TW + (((u % TW) + TW) % TW)]; return q === 2 && heat > 0 ? HOT[Math.min(3, heat)] : RAMP[clamp(Math.round(lit + (BAYER[(y & 3) * 4 + (x & 3)] - 0.5) * 0.45 - (q === 3 ? 0.55 : q === 1 ? 2.4 : 0)), 0, 6)];
    }, INK);
  };
})();
const JAGS = [[0, 7, -4, 9, 2, -6], [5, -3, 8, 1, -7, 4], [-5, 6, 0, -8, 5, 3], [4, -7, 3, 8, -2, -5]];

/* 거석 넘기기: 앞에서 커다란 돌기둥이 솟고, 내려치면 앞으로 넘어가며 그 줄을 깔아뭉갠다 */
const TOWER = { ahead: 36, R: 17, L: 158, rise: 0.24, fall: 0.3, w: 27 };
function raiseTower(p) {
  const v = { ...p.look }, o = p.ahead(TOWER.ahead), { R, L } = TOWER, side = { x: -v.y, y: v.x }, body = new Actor(o.x, o.y), q = (p.tower = { o, v, fell: -1, hit: -1, t: 0 }), base = Arena.floor(o.x, o.y);
  Sound.rock(); Sound.crumble(); FX.dust(o.x, o.y, 5); FX.debris(o.x, o.y, STONES, 10); fissures(o, 40, 7, 1, (t) => t * 320, (t) => 1.1 - t * 1.2, { start: 12 });
  const broken = []; let cold = 0; body.cover = Arena.covers(o.x, o.y, 40);
  FX.brush(body, 2.2, (g, t) => {
    if (q.hit >= 0) { // 부러진 토막들이 튀었다가 가라앉는다. 벼랑 너머의 것은 떨어진다
      const s = t - q.hit; if (!broken.length) for (let i = 0; i < 5; i++) { const at = (i + 0.5) * (L / 5) + R * 0.6; broken.push({ at, x: o.x + v.x * at, y: o.y + v.y * at, hop: 7 + i * 3, lean: fuzz(-0.22, 0.22), yaw: fuzz(-0.3, 0.3), out: fuzz(-5, 5), late: fuzz(0, 0.12), over: Arena.edge(o.x + v.x * at, o.y + v.y * at) < 2, base: Arena.floor(o.x + v.x * at, o.y + v.y * at) }); }
      if (s > 0.95) return false; const mid = o; body.x = mid.x + v.x * L * 0.45; body.y = mid.y + v.y * L * 0.45;
      const list = broken.filter((b) => !b.over || s < 0.6).map((b, i) => { const up = b.over ? 30 * s - 420 * s * s : Math.max(0, Math.sin(Math.min(1, s / 0.2) * Math.PI)) * b.hop - Math.max(0, s - 0.45 - b.late) ** 2 * 190, cy = Math.cos(b.yaw), sy = Math.sin(b.yaw), ax = [(v.x * cy + side.x * sy) * Math.cos(b.lean), (v.y * cy + side.y * sy) * Math.cos(b.lean), Math.sin(b.lean)], l = L / 5 - 3; return { o: [b.x + side.x * b.out * Math.min(1, s * 6) - (ax[0] * l) / 2, b.y + side.y * b.out * Math.min(1, s * 6) - (ax[1] * l) / 2, (b.over ? 200 : 0) + R * 0.82 + up + b.base - base], a: ax, l, p: [side.x * cy * R, side.y * cy * R, 0], q: [0, 0, R * 0.86], jag: JAGS[i % 4].map((n) => n * 0.7), jag0: JAGS[(i + 1) % 4].map((n) => n * 0.7), from: L - (i + 1) * (L / 5), heat: s < 0.25 ? 3 : s < 0.5 ? 2 : 1 }; });
      for (const b of list.filter((_, i) => broken[i].over)) { b.o[2] -= 200; carve(g, [{ ...b, o: [b.o[0], b.o[1], b.o[2] + 400] }], base - 400); } // 벼랑 너머로 떨어지는 토막은 바닥에서 잘리지 않는다
      carve(g, list.filter((_, i) => !broken[i].over), base); return;
    }
    const up = Math.min(1, t / TOWER.rise), h = L * (1 - (1 - up) ** 2.4); if (q.fell < 0) { if (p.tower !== q || p.name !== 'skill1') { cold ||= t; if (t - cold > 0.3) return false; } const H = cold ? h * (1 - ((t - cold) / 0.3) ** 2) : h, shake = up < 1 ? Math.sin(t * 110) * 1.2 : 0; if (H > 2) carve(g, [{ o: [o.x + side.x * shake, o.y + side.y * shake, H - L], a: [0, 0, 1], l: L, p: [side.x * R, side.y * R, 0], q: [v.x * R * 0.9, v.y * R * 0.9, 0], jag: JAGS[0], heat: 1 }], base); return; }
    const k = Math.min(1, (t - q.fell) / TOWER.fall), a = (Math.PI / 2) * k ** 2.1, c = Math.cos(a), s = Math.sin(a), edge = [o.x + v.x * R * 0.9, o.y + v.y * R * 0.9]; body.x = o.x + v.x * s * L * 0.45; body.y = o.y + v.y * s * L * 0.45;
    carve(g, [{ o: [edge[0] - v.x * R * 0.9 * c, edge[1] - v.y * R * 0.9 * c, R * 0.9 * s], a: [v.x * s, v.y * s, c], l: L, p: [side.x * R, side.y * R, 0], q: [v.x * R * 0.9 * c, v.y * R * 0.9 * c, -R * 0.9 * s], jag: JAGS[0], heat: 2 }], base);
  }).on = q;
  FX.after(0.07, () => { if (p.tower === q && p.name === 'skill1') strike(p, { at: { ...o, z: 0 }, r: 24, dir: v, mult: 0.4, kb: 1, stun: 0.7, stop: 0.04, shake: 3, gain: 0 }); });
  q.brush = FX.brushes.at(-1);
}
function tipTower(p) { // 기둥을 밀어 넘어뜨린다
  const q = p.tower; if (!q) return; const { o, v } = q, { L, R, w } = TOWER; q.fell = q.brush.t; Sound.slam(); Sound.rock(); p.jolt(5); thump(p, 30, 22); FX.sparks(o.x, o.y, 22, v, 10, GRANITE_COLORS, 0.9);
  FX.after(TOWER.fall, () => {
    q.hit = q.brush.t; if (p.tower === q) p.tower = null; Sound.slam(); Sound.crumble(); Sound.rumble(0.7); p.jolt(10);
    for (let i = 0; i < 7; i++) { const a = 14 + i * 25, x = o.x + v.x * a, y = o.y + v.y * a; if (Arena.edge(x, y) < 4) break; FX.dust(x, y, 2); FX.debris(x, y, STONES, 5); if (i & 1) FX.play('granite_crash', x, y + 1, { dir: i & 2 ? 1 : -1, layer: 'over' }); FX.light(x, y, 110, '#ff8a2a', 0.26, 0.35); }
    for (const d of [-1, 1]) for (let i = 0; i < 9; i++) { const a = i * 20, x = o.x + v.x * a - v.y * d * 15, y = o.y + v.y * a + v.x * d * 15; if (Arena.edge(x, y) > 4) FX.parts.push({ x, y, z: 2, vx: -v.y * d * fuzz(60, 190), vy: v.x * d * fuzz(60, 190), vz: fuzz(20, 90), g: 240, life: fuzz(0.3, 0.6), t: 0, color: some(['#8e8c9a', '#c4c2cc', '#5e5c6a']), size: some([2, 3, 3]) }); }
    fissures({ x: o.x + v.x * 10, y: o.y + v.y * 10 }, L, 3, 1.1, (t) => 40 + t * 900, (t) => 1.1 - t * 1.3, { dir: Math.atan2(v.y, v.x), fan: 0.16, start: 6 });
    strike(p, { at: { x: o.x, y: o.y, z: 0 }, dir: v, x0: -R, x1: L + 8, w, mult: 1.8, kb: 330, launch: 190, big: true, stop: 0.11, shake: 9, gain: 0 });
  });
}

/* 협곡 압착: 양옆에서 돌벽이 솟아 그 사이의 상대를 가운데로 몰아 으깬다 */
const CLAMP = { ahead: 68, half: 42, wide: 60, shut: 15, from: 0.3, to: 0.44 };
function clampWalls(p) {
  const v = { ...p.look }, s = { x: -v.y, y: v.x }, o = { x: p.x + v.x * CLAMP.ahead, y: p.y + v.y * CLAMP.ahead }, base = Arena.floor(o.x, o.y), q = (p.clamp = { shut: false, broke: false }); Sound.rock(); Sound.crumble(); p.jolt(4);
  const gapAt = (t) => { const k = clamp((t - CLAMP.from) / (CLAMP.to - CLAMP.from), 0, 1); return lerp(CLAMP.wide, CLAMP.shut, k * k); }, on = () => p.clamp === q && p.name === 'skill2';
  for (const d of [-1, 1]) { for (const a of [-28, 0, 28]) { const x = o.x + v.x * a + s.x * d * CLAMP.wide, y = o.y + v.y * a + s.y * d * CLAMP.wide; if (Arena.edge(x, y) > 2) { FX.dust(x, y, 2); FX.debris(x, y, STONES, 4); } } }
  for (const d of [-1, 1]) {
    const body = new Actor(o.x + s.x * d * CLAMP.wide, o.y + s.y * d * CLAMP.wide), spots = [-27, 0, 27].map((a, i) => ({ a, H: [46, 58, 42][(i + (d > 0 ? 1 : 0)) % 3], R: [14, 15, 14][i], jag: JAGS[(i + (d > 0 ? 2 : 0)) % 4].map((n) => n * 0.7), ok: true, x: 0, y: 0 })); let drop = 0;
    FX.brush(body, 1.5, (g, t) => {
      if (!drop && (q.broke || (!q.shut && !on()))) drop = t; if (drop && t - drop > 0.34) return false; const gap = gapAt(t), sink = drop ? ((t - drop) / 0.34) ** 1.5 : 0, hot = q.shut ? 3 : 1, shake = t < 0.16 ? Math.sin(t * 120 + d) * 1.3 : 0; body.x = o.x + s.x * d * gap; body.y = o.y + s.y * d * gap;
      carve(g, spots.map((c, i) => { const x = body.x + v.x * (c.a + shake), y = body.y + v.y * (c.a + shake), H = c.H * easeOut(clamp((t - i * 0.02) / 0.16, 0, 1)) * (1 - sink); return { o: [x, y, H - c.H], a: [0, 0, 1], l: c.H, p: [v.x * c.R, v.y * c.R, 0], q: [s.x * c.R * 0.9, s.y * c.R * 0.9, 0], jag: c.jag, from: i * 40, heat: hot, x, y }; }).filter((c) => Arena.edge(c.x, c.y) > 2), base);
    });
  }
  const along = (f) => (f.x - o.x) * v.x + (f.y - o.y) * v.y, across = (f) => (f.x - o.x) * s.x + (f.y - o.y) * s.y;
  lay(p, { x: o.x, y: o.y, r: 1, life: 1, each(z) { // 벽이 다가오면 그 사이의 상대가 밀린다
    if (!on()) return false; if (z.t < CLAMP.from) return undefined; const gap = gapAt(z.t), room = Math.max(0, gap - 14);
    for (const f of World.targets) { const a = along(f), c = across(f); if (f === p || !f.exposed || f.safe > 0 || ['bound', 'frozen'].includes(f.state) || f.z > 40 || Math.abs(a) > CLAMP.half || Math.abs(c) > gap + 8 || Math.abs(c) <= room) continue; const k = Math.sign(c) * room - c; f.x += s.x * k; f.y += s.y * k; }
    if (z.t < CLAMP.to) return undefined; q.shut = true; Sound.slam(); Sound.rock(); p.jolt(7);
    for (const a of [-26, 0, 26]) { const x = o.x + v.x * a, y = o.y + v.y * a; if (Arena.edge(x, y) > 0) { FX.play('granite_crash', x, y + 2); FX.debris(x, y, STONES, 7); } } FX.ring(o.x, o.y, 62, '#ffb04a', { dur: 0.3, w: 7, core: '#fff0c0' }); FX.light(o.x, o.y, 190, '#ff8a2a', 0.35, 0.6);
    const got = strike(p, { at: { ...o, z: 0 }, dir: v, x0: -CLAMP.half, x1: CLAMP.half, w: 28, mult: 0.9, kb: 1, stun: 1.25, big: true, stop: 0.1, shake: 6, gain: 4 }); if (got.length && !p.human) p.ctl.cd = Math.min(p.ctl.cd, 0.1); // 봇은 으깬 상대를 바로 노린다
    FX.after(0.42, () => { q.broke = true; Sound.crumble(); for (const d of [-1, 1]) for (const a of [-27, 0, 27]) { const x = o.x + v.x * a + s.x * d * 15, y = o.y + v.y * a + s.y * d * 15; if (Arena.edge(x, y) > 0) { for (let i = 0; i < 5; i++) FX.debris(x + fuzz(-14, 14), y + fuzz(-14, 14), STONES, 1); FX.dust(x, y, 1); } } }); return false;
  } });
}

/* 집어 던지기: 앞의 상대를 머리 위로 들어 올려, 보는 쪽으로 내던진다. 날아가는 상대에 부딪친 이들도 함께 날아간다 */
const TOSS = { at: 0.15, far: 58, w: 26, hold: 0.56 };
function grab(p) {
  const v = p.look, near = World.targets.filter((f) => { const dx = f.x - p.x, dy = f.y - p.y, a = dx * v.x + dy * v.y; return f !== p && f.exposed && f.z < 40 && a > -12 && a < TOSS.far + f.r && Math.abs(dy * v.x - dx * v.y) < TOSS.w + f.r && Arena.sees(p, f); }).sort((a, b) => groundDist(a, p) - groundDist(b, p));
  const f = near.find((f) => f.hold(p, TOSS.hold, (o, k, t) => {
    if (p.name !== 'toss') { o.throwOff(0, 0, 40); return; } const e = easeOut(Math.min(1, t / 0.2)); o.x = lerp(o.x, p.x - p.look.x * 3, e); o.y = lerp(o.y, p.y - p.look.y * 3, e); o.z = Math.max(o.z, 52 * e);
  }, (o) => hurl(p, o)));
  Sound.swing(0); if (!f) { p.cd.skill3 *= 0.5; const a = p.ahead(30); FX.dust(a.x, a.y, 2); return; } // 허공을 잡으면 절반만 기다린다
  Sound.hit(true); Sound.growl(); p.jolt(4); FX.sparks(f.x, f.y, 24, v, 12, GRANITE_COLORS, 0.8); FX.ring(f.x, f.y, 30, '#c4c2cc', { dur: 0.2, w: 4 }); p.start('toss');
}
function hurl(p, o) {
  const v = { ...p.look }, hit = [p, o]; o.x = p.x + v.x * 14; o.y = p.y + v.y * 14; o.z = Math.max(o.z, 46); Sound.swing(0); Sound.slam(); p.jolt(6); thump(p, 34, 24, { dur: 0.26, up: 44 }); FX.dust(p.x, p.y, 3);
  strike(p, { only: [o], dir: v, mult: 1.9, kb: 450, launch: 120, big: true, stop: 0.08, shake: 6, gain: 0 });
  lay(p, { x: o.x, y: o.y, r: 1, life: 1.6, puff: 0, each(z, dt) {
    if (o.dead) return false; const fly = o.z > 3 && !['down', 'getup'].includes(o.state);
    if (fly) { if ((z.puff -= dt) <= 0) { z.puff = 0.03; FX.parts.push({ x: o.x + fuzz(-6, 6), y: o.y + fuzz(-4, 4), z: o.z + fuzz(4, 26), vx: -v.x * 40, vy: -v.y * 40, vz: fuzz(-10, 20), g: 60, life: fuzz(0.2, 0.45), t: 0, color: some(STONES), size: some([2, 2, 3]) }); }
      for (const f of World.targets) if (!hit.includes(f) && f.exposed && groundDist(f, o) < 24 + f.r && Math.abs(f.z - o.z) < 46) { hit.push(f); strike(p, { only: [f], dir: v, mult: 1.2, kb: 280, launch: 150, big: true, stop: 0.07, shake: 5, gain: 0 }); }
      return undefined; }
    if (Arena.edge(o.x, o.y) < 2) return false; Sound.slam(); Sound.rock(); p.jolt(4); FX.play('granite_crash', o.x, o.y + 2); FX.debris(o.x, o.y, STONES, 12); FX.ring(o.x, o.y, 50, '#c4c2cc', { dur: 0.28, w: 6 }); fissures({ x: o.x, y: o.y }, 46, 7, 0.7, (t) => t * 480, (t) => 1 - t * 1.7, { start: 6 });
    strike(p, { at: { x: o.x, y: o.y, z: 0 }, r: 46, skip: hit, mult: 0.9, kb: 190, launch: 110, stop: 0.05, shake: 4, gain: 0 }); return false;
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
  id: 'granite', name: 'Granite', job: '바위 거인 · 맨주먹', about: '목숨은 언제나 하나지만 체력이 500이고, 피해가 다른 캐릭터의 1.5배이며, 맞아도 덜 밀려나고, 스킬을 쓰는 동안에는 가벼운 공격에 움찔하지 않습니다.',
  hp: 500, lives: 1, power: 1.5, heft: 0.3, r: 12, tall: 54, // heft 0.3: 넉백을 다른 캐릭터의 30%만 받는다
  edge: '#6c6a78', ghost: '#8e8c9a', glow: '#ff9a3a', sparks: GRANITE_COLORS, cadence: [2.9, 5.2], paces: 4, cheer: ['skill1', 3], face: ['idle20', 1, 35],
  hitFx(f, x, y, up, v, big) { FX.play('granite_hit', x, y, { up: up - 20 }); FX.debris(x, y, STONES, big ? 9 : 4); if (big) { FX.ring(f.x, f.y, 40, '#c4c2cc', { dur: 0.26, w: 5 }); Sound.rock(); } },
  names: { attack: '암석 주먹', skill1: '거석 넘기기', skill2: '협곡 압착', skill3: '집어 던지기', ult: '대지 붕괴', dodge: '어깨 돌진' },
  shout: '대지여,|무너져라!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#1a0c08', '#ff5a12', '#ffb060', '#d8d4e0'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '앞에 커다란 돌기둥을 솟구친 다음 내려쳐 앞으로 쓰러뜨립니다. 솟을 때 부딪치면 멈칫하고, 기둥이 넘어간 줄에 있던 상대는 모두 멀리 날아갑니다. 옆으로 비키면 피할 수 있습니다.',
    skill2: '앞쪽 양옆에서 돌벽이 솟아 가운데로 부딪칩니다. 사이에 있던 상대는 한곳으로 몰려 1.2초쯤 움직이지 못합니다. 그사이에 집어 던지거나 기둥을 쓰러뜨리세요.',
    skill3: '바로 앞의 상대를 머리 위로 들어 올렸다가 내던집니다. 들고 있는 동안 이동 키로 던질 쪽을 고를 수 있고, 날아가는 상대에 부딪친 이들도 날아갑니다. 잡지 못하면 절반만 기다리면 됩니다.',
    ult: '땅을 네 번 내려칩니다. 칠 때마다 금이 더 멀리 퍼지고, 네 번째에는 금이 간 땅이 통째로 솟구쳐 상대를 바깥으로 날립니다. 땅이 울리는 순간 뛰어오르면 피할 수 있습니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다 (1.5배까지 셈한 값)
    attack: ['16.5 → 17 → 21 → 30', '공중 21'],
    skill1: ['33', '기둥이 솟을 때 6', '쓰러질 때 27'],
    skill2: ['13.5', '1.2초쯤 멈춤'],
    skill3: ['28.5', '날아가다 부딪친 상대 18', '떨어진 자리 둘레 13.5'],
    ult: ['115.5', '내려치기 13.5 × 3', '마지막 75'],
  },
  skills: { skill1: { mp: 24, cd: 7 }, skill2: { mp: 20, cd: 9 }, skill3: { mp: 20, cd: 8 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 60, w: 26 }, skill1: { x0: 20, x1: TOWER.ahead + TOWER.L + 8, w: TOWER.w }, skill2: { x0: CLAMP.ahead - CLAMP.half, x1: CLAMP.ahead + CLAMP.half, w: 48 }, skill3: { x0: 0, x1: TOSS.far, w: TOSS.w }, ult: { r: 158 } },
  ai: [['ult', 0, 130, 0.12, 0.6], ['skill3', 0, 56, 0.22, 0.34, 26], ['skill1', 40, 180, 0.08, 0.45, 22], ['skill2', 30, 108, 0.1, 0.4, 34], ['attack', 0, 58, 1, 0.46]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill3'],
  gap: { skill1: 110, skill2: 68, skill3: 34 },
  art() { for (const [heat, top] of [[0, 32], [1, 32], [2, 44], [3, 68]]) for (let k = 0; k < 6; k++) for (let up = 2; up <= top; up += 2) basalt(k, up, heat); }, // 싸우는 도중에 끊기지 않게 미리 찍어 둔다
  actions: {
    // 오른 주먹, 두 주먹, 밀쳐 내기, 땅 내려치기
    atk1: { dur: 0.46, chain: 0.27, free: 0.35, ...beat('basic', 0.14, 0.46, 'heavy', { cut: [1, 3, 4, 4, 5, 7] }), cues: [[0.07, (p) => { p.push(170); Sound.swing(0); }], [0.13, (p) => thump(p, 36, 16)], [0.14, (p) => p.hitFront({ mult: 1.1, x0: -10, x1: 62, w: 24, kb: 80, stop: 0.06, shake: 3 })]] },
    atk2: { dur: 0.46, chain: 0.27, free: 0.35, ...beat('skill3', 0.14, 0.46, 'heavy', { cut: [2, 2, 4, 4, 6, 7] }), cues: [[0.07, (p) => { p.push(170); Sound.swing(0); }], [0.13, (p) => thump(p, 36, 18)], [0.14, (p) => p.hitFront({ mult: 1.15, x0: -10, x1: 62, w: 26, kb: 80, stop: 0.06, shake: 3 })]] },
    atk3: { dur: 0.54, chain: 0.36, free: 0.44, ...beat('skill2', 0.18, 0.54, 'heavy', { cut: [1, 3, 4, 4, 5, 7] }), cues: [[0.1, (p) => { p.push(200); Sound.swing(1); }], [0.17, (p) => { thump(p, 32, 30, { dur: 0.24, up: 24 }); thump(p, 26, 27, { dur: 0.2, up: 15 }); }], [0.18, (p) => p.hitFront({ mult: 1.4, x0: -14, x1: 58, w: 40, kb: 130, stop: 0.08, shake: 4 })]] },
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
      hard: true, dur: 1, chain: 0.78, free: 0.82, seq: [[0, 0.16, 'skill1', 1, 1], [0.16, 0.26, 'skill1', 2, 2], [0.26, 0.42, 'skill1', 3, 3], [0.42, 0.5, 'skill1', 4, 4], [0.5, 0.76, 'skill1', 5, 5], [0.76, 1, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.1, 3, 5, 0, 0], [0.36, -8, 0, 6, -3], [0.43, 11, 7, 0, 8], [0.68, 9, 6, 0, 6], [1, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.growl(); Sound.charge(0.3); FX.light(p.x, p.y, 120, '#ff8a2a', 0.34, 0.3); }], [0.1, raiseTower], [0.42, tipTower]],
    },
    skill2: {
      hard: true, dur: 0.92, chain: 0.62, free: 0.66, seq: [[0, 0.1, 'skill2', 1, 1], [0.1, 0.38, 'skill2', 4, 4], [0.38, 0.46, 'skill2', 2, 2], [0.46, 0.7, 'skill2', 3, 3], [0.7, 0.92, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.12, -4, 2, 3, 0], [0.36, -6, 0, 4, -2], [0.48, 7, 5, 0, 4], [0.66, 6, 4, 0, 3], [0.92, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.growl(); FX.light(p.x, p.y, 110, '#ff8a2a', 0.3, 0.3); }], [0.06, clampWalls]],
    },
    skill3: {
      hard: true, dur: 0.66, chain: 0.5, free: 0.54, seq: [[0, 0.08, 'skill2', 4, 4], [0.08, 0.34, 'skill3', 1, 1], [0.34, 0.66, 'skill3', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.07, -5, 0, 2, -4], [0.15, 11, 4, 0, 12], [0.32, 8, 4, 0, 9], [0.66, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.growl(); p.push(150); }], [TOSS.at, grab]],
    },
    // 들어 올려 던진다
    toss: {
      hard: true, dur: 1.04, chain: 0.78, free: 0.82, seq: [[0, 0.08, 'skill3', 1, 1], [0.08, 0.16, 'skill3', 2, 2], [0.16, 0.54, 'skill3', 3, 3], [0.54, 0.66, 'skill3', 4, 4], [0.66, 0.84, 'skill3', 5, 5], [0.84, 1.04, 'skill3', 6, 7]], sway: [[0, 6, 7, 0, 4], [0.18, -3, 0, 4, -2], [0.48, -8, 0, 2, -5], [0.57, 11, 4, 0, 11], [0.78, 8, 3, 0, 8], [1.04, 0, 0, 0, 0]],
      each(p) { if (p.t > 0.5) return; if (p.human) p.turnTo(p.ctl.facing); else if (Arena.edge(p.x, p.y) < 230) { const v = Arena.inward(p.x, p.y); p.turnTo({ x: -v.x, y: -v.y }); } }, cues: [], // 봇은 가까운 벼랑 쪽으로 던진다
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
