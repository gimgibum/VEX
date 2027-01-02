'use strict';
// Granite: 목숨은 하나뿐이지만 체력이 많고, 한 방이 무겁고, 잘 밀려나지 않는 바위 거인. 땅에서 솟은 거대한 손으로 움켜쥐고, 땅속으로 파고들고, 맞은 만큼 달아오른다. 수치는 임시다.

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

/* 거신의 손: 앞쪽 땅에서 커다란 돌손이 솟아 그 자리의 상대를 움켜쥔다. 쥐고 있는 동안 상대는 움직이지 못하고, 마지막에 으스러뜨린다
   ahead 손이 솟는 자리, r 잡히는 반지름, omen 땅이 갈라지며 알리는 시간, rise 솟는 시간, hold 쥐고 있는 시간 */
const GRASP = { ahead: 88, r: 46, omen: 0.14, rise: 0.09, hold: 1.2, sink: 0.34 };
function grasp(p) {
  const v = { ...p.look }; let far = GRASP.ahead; while (far > 36 && Arena.edge(p.x + v.x * far, p.y + v.y * far) < 12) far -= 6; // 벼랑 너머에서는 솟지 않는다
  const o = { x: p.x + v.x * far, y: p.y + v.y * far }, base = Arena.floor(o.x, o.y), q = { t: 0, up: 0, shut: 0, crush: 0, end: 0, prey: [] };
  Sound.rock(); Sound.rumble(0.35); fissures(o, 58, 8, 1.9, (t) => t * 420, (t) => (t < 1.3 ? 0.75 + Math.sin(t * 14) * 0.2 : 1.5 - t), { start: 5 }); FX.light(o.x, o.y, 130, '#ff8a2a', 0.4, 0.4);
  lay(p, { x: o.x, y: o.y, r: 1, life: 4, each(z, dt) {
    q.t = z.t;
    if (!q.up) { if (p.name !== 'skill1') { q.end = -1; return false; } if (z.t < GRASP.omen) return undefined; q.up = z.t; Sound.slam(); Sound.crumble(); p.jolt(5); FX.debris(o.x, o.y, STONES, 14); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; FX.dust(o.x + Math.cos(a) * 42, o.y + Math.sin(a) * 42, 1); } return undefined; }
    if (!q.shut) { // 손가락이 오므라드는 순간 안에 있으면 잡힌다
      if (z.t < q.up + GRASP.rise) return undefined; q.shut = z.t; q.prey = strike(p, { at: { ...o, z: 0 }, r: GRASP.r, dir: v, mult: 0.4, kb: 1, stun: 0.3, stop: 0.05, shake: 4, gain: 3 }).filter((f) => f.tie(p, GRASP.hold + 0.3));
      Sound.rock(); if (q.prey.length) { Sound.slam(); if (!p.human) p.ctl.cd = Math.min(p.ctl.cd, 0.1); } else q.end = z.t + 0.2; return undefined;
    }
    q.prey = q.prey.filter((f) => f.state === 'bound' && !f.dead); q.prey.forEach((f, i) => { const k = 1 - Math.exp(-dt * 15), a = (i / q.prey.length) * TAU, w = q.prey.length > 1 ? 11 : 0, c = f.peg || f; c.x = lerp(c.x, o.x + Math.cos(a) * w, k); c.y = lerp(c.y, o.y + Math.sin(a) * w, k); }); // 손바닥 가운데로 모인다
    if (!q.end && (!q.prey.length || z.t > q.shut + GRASP.hold)) { q.end = z.t; if (q.prey.length) { q.crush = z.t; Sound.slam(); Sound.rock(); Sound.crumble(); p.jolt(7); FX.play('granite_crash', o.x, o.y + 2); FX.ring(o.x, o.y, 62, '#ffb04a', { dur: 0.3, w: 7, core: '#fff0c0' }); FX.light(o.x, o.y, 170, '#ff8a2a', 0.35, 0.6); FX.debris(o.x, o.y, STONES, 16); strike(p, { only: q.prey, dir: v, mult: 1, kb: 1, stop: 0.1, shake: 6, big: true, gain: 3 }); for (const f of q.prey) f.loose(); q.prey = []; } }
    return !(q.end > 0 && z.t > q.end + GRASP.sink);
  } });
  const a0 = Math.atan2(v.y, v.x), fingers = [[-1.08, 0.88], [-0.37, 1.06], [0.37, 1], [1.08, 0.84]].map(([a, k], i) => ({ a: a0 + a, n: [[31 * k, 10.5], [25 * k, 9.4], [20 * k, 8]], late: i * 0.014, seed: i })); fingers.push({ a: a0 + Math.PI + 0.5, n: [[27, 12], [25, 10]], late: 0.02, seed: 4, thumb: true });
  for (const f of fingers) Object.assign(f, { x: o.x + Math.cos(f.a) * 41, y: o.y + Math.sin(f.a) * 41 });
  const OPEN = [-0.3, -0.12, 0.2], SHUT = [0.12, 1.02, 1.95], near = Cam.toWorld(0, 1), side = (f) => (f.x - o.x) * near.x + (f.y - o.y) * near.y > 0;
  for (const front of [false, true]) { const body = new Actor(o.x + near.x * (front ? 15 : -15), o.y + near.y * (front ? 15 : -15)); if (front) body.cover = Arena.covers(o.x, o.y, 40);
    FX.brush(body, 4, (g) => {
      const { t } = q; if (q.end < 0 || (q.end && t > q.end + GRASP.sink - 0.02)) return false; if (!q.up) return undefined; const list = [], gone = q.end ? clamp((t - q.end) / GRASP.sink, 0, 1) : 0, hot = q.crush ? 3 : q.shut && q.prey.length ? 2 : 1;
      const grip = q.shut ? easeOut(clamp((t - q.shut) / 0.1, 0, 1)) * (q.crush || !q.prey.length ? 1.06 : 0.9 + Math.max(0, Math.sin((t - q.shut) * 9)) * 0.07) : 0;
      if (!front) { const l = 5 * easeOut(clamp((t - q.up) / 0.08, 0, 1)) * (1 - gone); if (l > 1) list.push({ o: [o.x, o.y, l - 14], a: [0, 0, 1], l: 14, p: [Math.cos(a0) * 34, Math.sin(a0) * 34, 0], q: [-Math.sin(a0) * 34, Math.cos(a0) * 34, 0], heat: hot }); } // 손바닥
      for (const f of fingers) {
        if (side(f) !== front) continue; const up = easeOut(clamp((t - q.up - f.late) / 0.1, 0, 1)), c = Math.cos(f.a), k = Math.sin(f.a), drop = (1 - up) * 80 + gone ** 1.7 * 84, shake = q.end && !q.crush ? 0 : Math.sin(t * 90 + f.seed * 2) * (q.prey.length ? 0.5 : 0); let x = f.x + c * shake, y = f.y + k * shake, h = -3 - drop, along = 0;
        f.n.forEach(([l, w], i) => { const j = f.thumb ? i * 1.4 : i, th = lerp(OPEN[Math.round(j)] ?? 0.2, (SHUT[Math.round(j)] ?? 1.95) * (f.thumb ? 0.72 : 1), grip), sn = Math.sin(th), cs = Math.cos(th), ax = [-c * sn, -k * sn, cs]; list.push({ o: [x, y, h], a: ax, l, p: [-k * w, c * w, 0], q: [-c * cs * w * 0.86, -k * cs * w * 0.86, -sn * w * 0.86], jag: JAGS[(f.seed + i) % 4].map((n) => n * (i === f.n.length - 1 ? 0.55 : 0.2)), from: along, heat: hot }); const m = l - 3; x += ax[0] * m; y += ax[1] * m; h += ax[2] * m; along += l; }); // 마디마다 안쪽으로 굽는다
      }
      if (list.length) carve(g, list, base);
    });
  }
}

/* 땅속 잠행: 땅속으로 뛰어들어 흙무더기를 일으키며 달린다. 그동안은 맞지도 떨어지지도 않고, 다시 누르거나 시간이 다 되면 솟구쳐 둘레를 띄운다 */
const DIG = { at: 0.24, life: 1.5, speed: 290, r: 62 };
function burrow(p) {
  const q = (p.dig = { x: p.x, y: p.y, far: 0, n: 0, hit: [] }), on = () => p.dig === q && p.name === 'skill2' && !p.dead; Sound.slam(); Sound.rock(); Sound.crumble(); p.jolt(4); FX.debris(p.x, p.y, STONES, 14); FX.dust(p.x, p.y, 4); FX.ring(p.x, p.y, 44, '#c4c2cc', { dur: 0.26, w: 6 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; column(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20, 12 + (i % 3) * 5, { kind: i, hold: 0.06, sink: 0.2, heat: 1 }); }
  p.more = { name: 'skill2', t: DIG.life, act: 'erupt', wait: 0.25, use: (h, T, d) => d < 40 || rand() < 0.004 };
  const body = new Actor(p.x, p.y), slabs = Array.from({ length: 7 }, (_, i) => ({ a: (i / 7) * TAU + fuzz(-0.15, 0.15), H: [20, 14, 17][i % 3] + fuzz(-2, 2), R: fuzz(6.5, 8.5), jag: JAGS[i % 4].map((n) => n * 0.5), from: i * 37 }));
  FX.brush(body, DIG.life + 0.5, (g, t) => { // 머리 위로 밀려 올라오는 돌 더미
    if (!on()) return false; body.x = p.x; body.y = p.y; const go = Math.min(1, Math.hypot(p.vx, p.vy) / 200);
    carve(g, slabs.map((s, i) => { const c = Math.cos(s.a), k = Math.sin(s.a), lean = 0.75 + Math.sin(t * 21 + i * 2.3) * 0.14, sn = Math.sin(lean), cs = Math.cos(lean), up = -4 + Math.sin(t * 26 + i * 1.9) * 3.5 * (0.35 + go), r = 7 + Math.sin(t * 17 + i) * 1.5; return { o: [p.x + c * r, p.y + k * r, up], a: [c * sn, k * sn, cs], l: s.H, p: [-k * s.R, c * s.R, 0], q: [c * cs * s.R * 0.7, k * cs * s.R * 0.7, -sn * s.R * 0.7], jag: s.jag, from: s.from, heat: 1 + ((t * 9 + i) & 1) }; }), p.base || 0);
  });
}
const JUT = [3, 1, 5, 0, 2, 4];
function tunnel(p, dt) { // 지나간 자리가 들썩인다
  const q = p.dig; if (!q) return; Arena.keepIn(p, 18); p.z = 0; p.padT = World.time + 0.4; if (p.ctl.mv.on) p.turnTo(p.ctl.facing);
  const d = Math.hypot(p.x - q.x, p.y - q.y); q.x = p.x; q.y = p.y; if (d < 30) q.far += d; if (q.far > 13) { q.far = 0; q.n++; const k = (q.n % 2 ? 1 : -1) * (4 + (q.n % 3) * 2.5); column(p.x - p.look.x * 9 - p.look.y * k, p.y - p.look.y * 9 + p.look.x * k, 7 + (q.n % 3) * 4, { kind: JUT[q.n % 6], rise: 0.05, hold: 0.16, sink: 0.3, heat: q.n % 4 ? 1 : 2 }); if (q.n % 3 === 0) { FX.dust(p.x, p.y, 1); Sound.near = p.mine ? 1 : 0.4; Sound.crumble(); Sound.near = 1; if (p.mine) FX.shake = Math.max(FX.shake, 1.5); } }
  const got = strike(p, { at: { x: p.x, y: p.y, z: 0 }, r: 20, skip: q.hit, mult: 0.25, kb: 30, stun: 0.5, stop: 0.03, shake: 2, gain: 2, near: 0 }); q.hit.push(...got); // 발밑을 지나가면 휘청인다
}
function erupt(p) { // 솟구쳐 나온다
  p.dig = null; p.more = null; p.safe = Math.max(p.safe, 0.1); Sound.slam(); Sound.rock(); Sound.crumble(); Sound.rumble(0.5); p.jolt(8);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; column(p.x + Math.cos(a) * 38, p.y + Math.sin(a) * 38, 24 + (i % 3) * 8, { kind: (i * 2) % 6, wait: (i % 3) * 0.015, hold: 0.16, sink: 0.3, heat: 2 }); } FX.ring(p.x, p.y, DIG.r + 14, '#ffb04a', { dur: 0.34, w: 8, core: '#fff0c0' }); FX.light(p.x, p.y, 200, '#ff8a2a', 0.4, 0.6); FX.debris(p.x, p.y, STONES, 22); FX.dust(p.x, p.y, 5); FX.play('granite_burst', p.x, p.y, { layer: 'under' }); fissures({ x: p.x, y: p.y }, 72, 9, 0.9, (t) => t * 600, (t) => 1.1 - t * 1.4, { start: 12 });
  strike(p, { r: DIG.r, mult: 0.8, kb: 65, launch: 235, stop: 0.1, shake: 8, big: true, gain: 3 });
}

/* 용암 심장: 몸의 갈라진 틈으로 용암이 흐른다. 그동안 덜 아프고 잘 밀려나지 않으며, 끝날 때 잃은 체력의 절반을 되찾는다
   life 이어지는 시간, soft 받는 피해의 배수, back 되찾는 몫, r 끝날 때 터지는 반지름 */
const HEART = { life: 5, soft: 0.6, back: 0.5, r: 64 };
function ignite(p) {
  const until = (p.plate = World.time + HEART.life); let x = p.x, y = p.y, far = 0, beat = 0; p.soak = 0;
  Sound.rock(); Sound.charge(0.4); p.jolt(4); FX.ring(p.x, p.y, 54, '#ffb04a', { dur: 0.35, w: 6, core: '#fff0c0' }); FX.light(p.x, p.y, 190, '#ff8a2a', 0.6, 0.7); fissures({ x: p.x, y: p.y }, 52, 8, 1, (t) => t * 400, (t) => 1.2 - t * 1.3, { start: 7 });
  lay(p, { x: p.x, y: p.y, r: 1, life: HEART.life + 1, each(z, dt) {
    if (p.plate !== until || p.dead || ['fall', 'drop', 'out'].includes(p.state)) return false; far += Math.hypot(p.x - x, p.y - y); x = p.x; y = p.y; if (far > 26 && p.z < 4) { far = 0; fissures({ x, y }, 15, 4, 0.9, () => 99, (t) => 1 - t * 1.5, { start: 3 }); } // 디딘 자리마다 바닥이 달아오른다
    if ((beat += dt) > 0.55) { beat = 0; FX.light(p.x, p.y, 120, '#ff7a1e', 0.35, 0.4); for (let i = 0; i < 4; i++) FX.parts.push({ x: p.x + fuzz(-12, 12), y: p.y + fuzz(-5, 5), z: p.z + fuzz(8, 46), vx: fuzz(-12, 12), vy: fuzz(-12, 12), vz: fuzz(24, 70), g: -20, life: fuzz(0.4, 0.8), t: 0, color: some(['#ff8a2a', '#ffe08a', '#ff5a12']), size: some([1, 1, 2]) }); }
    if (World.time < until) return undefined; p.plate = 0; const n = Math.round(p.soak * HEART.back); if (n > 0) p.heal(n); p.soak = 0;
    Sound.slam(); Sound.rock(); p.jolt(5); FX.ring(p.x, p.y, HEART.r, '#ff8a2a', { dur: 0.32, w: 8, core: '#ffe08a' }); FX.light(p.x, p.y, 200, '#ff8a2a', 0.45, 0.7); FX.sparks(p.x, p.y, 26, { x: 0, y: 0 }, 22, ['#ffe08a', '#ff8a2a', '#ff5a12'], 1.1); fissures({ x: p.x, y: p.y }, 60, 9, 0.8, (t) => t * 600, (t) => 1.1 - t * 1.5, { start: 6 }); strike(p, { r: HEART.r, mult: 0.8, kb: 50, stun: 0.4, stop: 0.05, shake: 4, gain: 0 }); return false;
  } });
}
// 몸에 흐르는 용암 줄기. 맞을수록 밝아지고, 심장처럼 두 번씩 뛴다
const MAGMA = { w: 120, h: 104, foot: 88, art: null, pad: null };
function bakeMagma() {
  const line = (x, y) => { let best = 9; for (const [a, b, c, d] of [[0.17, 3.1, 0.9, 1.7], [0.13, 3.8, 2.6, 0.4], [0.21, 2.6, 4.4, 3.3]]) { const u = (((x + Math.sin(y * a + c) * b + Math.sin(y * 0.43 + d) * 1.5) % 23) + 23 + c * 3) % 23; best = Math.min(best, Math.abs(u - 11) + (Math.sin(y * 0.19 + c * 2 + Math.floor(x / 23)) > 0.35 ? 9 : 0)); } return best; };
  MAGMA.art = [1, 2, 3].map((heat) => bake(MAGMA.w, MAGMA.h, (x, y) => { const up = MAGMA.foot - y, d = line(x, y) - (heat - 1) * 0.35, face = up > 34 && up < 52 && Math.abs(x - 60) < 11; if (face || up > 54) return null; return d < 0.7 ? (heat > 2 ? '#fff0c0' : heat > 1 ? '#ffe08a' : '#ffb04a') : d < 1.5 ? (heat > 1 ? '#ff8a2a' : '#e85a14') : d < 2.1 && bayer(x, y) < 0.3 + heat * 0.15 ? '#a8280c' : null; }));
  MAGMA.pad = makeCanvas(MAGMA.w, MAGMA.h);
}
function magma(g, h, c) {
  const left = h.plate - World.time; if (!(left > 0) || h.pose === undefined) return; const [sx, sy, sw, sh, ax, ay] = h.kit.sprites[h.pose], [pad, e] = MAGMA.pad, heat = h.soak > 110 ? 2 : h.soak > 45 ? 1 : 0, k = (World.time * 1.7) % 1, lub = Math.max(0, 1 - k / 0.16) + Math.max(0, 1 - Math.abs(k - 0.26) / 0.12) * 0.7;
  e.globalCompositeOperation = 'source-over'; e.clearRect(0, 0, MAGMA.w, MAGMA.h); e.drawImage(h.kit.tone('base'), sx, sy, sw, sh, (MAGMA.w >> 1) - ax, MAGMA.foot - ay, sw, sh); e.globalCompositeOperation = 'source-in'; e.drawImage(MAGMA.art[heat], 0, 0);
  MAGMA.kit ||= { sided: true, sprites: { on: [0, 0, MAGMA.w, MAGMA.h, MAGMA.w >> 1, MAGMA.foot] }, tone: () => pad }; drawFrame(g, MAGMA.kit, '', 'on', c.x, c.y, 1, { bend: h.bend, alpha: Math.min(1, 0.62 + lub * 0.4) * (left < 0.6 ? 0.5 + (((left * 20) | 0) & 1) * 0.5 : 1) });
}
/* 벼랑 딛기: 맵 밖으로 떨어지면 낭떠러지에서 돌기둥이 솟아 맵 안으로 밀어 올린다. 판마다 정해진 횟수만큼만 된다 */
const LEDGE = { hurt: 100, rise: 0.5, L: 260, R: 19 };
function climb(p) {
  const a = { x: p.x, y: p.y, z: p.z }; Arena.edge(p.x, p.y); const v = { x: Arena.inX, y: Arena.inY }, b = { x: p.x, y: p.y }; for (let i = 0; i < 40 && Arena.edge(b.x, b.y) < 46; i++) { b.x += Arena.inX * 6; b.y += Arena.inY * 6; } const top = Arena.floor(b.x, b.y), high = top + 84, q = { off: 0, z: a.z };
  p.vx = p.vy = p.vz = 0; p.by = null; p.byT = 0; p.hp = Math.max(1, p.hp - LEDGE.hurt); p.bar = 3; p.grip = { by: p, dur: LEDGE.rise, t: 0, move(f, k, t) { const u = Math.min(1, t / 0.3), w = clamp((t - 0.22) / (LEDGE.rise - 0.22), 0, 1); f.turnTo(v); f.show('rise', w ? 0.2 : 0.9); f.z = lerp(a.z, high, easeOut(u)); f.x = lerp(a.x, b.x, w); f.y = lerp(a.y, b.y, w); if (!w) q.z = f.z; else if (!q.off) { q.off = t; Sound.jump(); Sound.slam(); } },
    done(f) { f.base = top; f.z = high - top; f.to('free'); f.air = f.airUsed = true; f.vz = -240; f.safe = 1.2; f.juggle = 0; f.calm = World.time + 0.4; } }; p.to('held');
  Sound.rock(); Sound.crumble(); Sound.rumble(0.6); p.jolt(7); FX.light(a.x, a.y, 160, '#ff8a2a', 0.5, 0.5); FX.text('-' + LEDGE.hurt, p.x, p.y, 60, COLOR.ember, 2, 0.9);
  const body = new Actor(a.x, a.y); FX.brush(body, 1.2, (g, t) => { const s = q.off ? Math.max(0, t - q.off) : 0, z = q.z - s * s * 900; if (s > 0.7) return false; const w = Math.sin(t * 90) * 1.2; carve(g, [{ o: [a.x + w, a.y, z - LEDGE.L + 900], a: [0, 0, 1], l: LEDGE.L, p: [-v.y * LEDGE.R, v.x * LEDGE.R, 0], q: [v.x * LEDGE.R, v.y * LEDGE.R, 0], jag: JAGS[1].map((n) => n * 0.5), heat: 2 }], -900); });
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
  strike(p, { at: o, r: R, skip: World.targets.filter(low), mult: 5, kb: 210, launch: 210, stop: 0.15, shake: 14, big: true, near: R, gain: 0 });
}
castKit({
  id: 'granite', name: 'Granite', job: '바위 거인 · 맨주먹', about: '목숨은 언제나 하나지만 체력이 400이고 피해가 1.5배입니다. 덜 밀려나고, 주먹과 스킬을 쓰는 동안 가벼운 공격에 움찔하지 않습니다. 떨어지면 체력 100을 잃고 돌기둥을 딛고 돌아옵니다(목숨 3개인 판에서 두 번).',
  hp: 400, lives: 1, power: 1.5, heft: 0.3, r: 12, tall: 54, // heft 0.3: 넉백을 다른 캐릭터의 30%만 받는다
  edge: '#6c6a78', ghost: '#8e8c9a', glow: '#ff9a3a', sparks: GRANITE_COLORS, cadence: [2.9, 5.2], paces: 4, cheer: ['skill1', 3], face: ['idle20', 1, 35],
  hitFx(f, x, y, up, v, big) { FX.play('granite_hit', x, y, { up: up - 20 }); FX.debris(x, y, STONES, big ? 9 : 4); if (big) { FX.ring(f.x, f.y, 40, '#c4c2cc', { dur: 0.26, w: 5 }); Sound.rock(); } },
  names: { attack: '암석 주먹', skill1: '거신의 손', skill2: '땅속 잠행', skill3: '용암 심장', ult: '대지 붕괴', dodge: '어깨 돌진' },
  shout: '대지여,|무너져라!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#1a0c08', '#ff5a12', '#ffb060', '#d8d4e0'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '앞쪽 땅에서 거대한 돌손이 솟아 그 자리의 상대를 움켜쥡니다. 잡힌 상대는 1.2초 동안 움직이지 못하고, 마지막에 으스러집니다. 땅이 갈라질 때 비키거나 뛰면 피할 수 있습니다.',
    skill2: '땅속으로 뛰어들어 최대 1.5초 동안 빠르게 달립니다. 땅속에서는 맞지도 떨어지지도 않고, 지나간 자리의 상대는 휘청입니다. 다시 누르면 솟구치며 둘레의 상대를 높이 띄웁니다.',
    skill3: '5초 동안 몸에 용암이 흐릅니다. 받는 피해가 40% 줄고, 가벼운 공격에 움찔하지 않고, 거의 밀려나지 않습니다. 끝나면 그동안 잃은 체력의 절반을 되찾고 둘레의 상대를 뿌리칩니다.',
    ult: '땅을 네 번 내려칩니다. 칠 때마다 금이 더 멀리 퍼지고, 네 번째에는 금이 간 땅이 통째로 솟구쳐 상대를 바깥으로 날립니다. 땅이 울리는 순간 뛰어오르면 피할 수 있습니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다 (1.5배까지 셈한 값)
    attack: ['16.5 → 17 → 21 → 30', '공중 21'],
    skill1: ['21', '움켜쥘 때 6', '으스러뜨릴 때 15', '1.2초 멈춤'],
    skill2: ['15.5', '밑으로 지나갈 때 3.5', '솟구칠 때 12'],
    skill3: ['12', '끝날 때', '받는 피해 -40% (5초)', '그동안 잃은 체력의 50% 회복'],
    ult: ['115.5', '내려치기 13.5 × 3', '마지막 75'],
  },
  skills: { skill1: { mp: 24, cd: 8 }, skill2: { mp: 20, cd: 8 }, skill3: { mp: 18, cd: 13 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 60, w: 26 }, skill1: { x0: GRASP.ahead - GRASP.r, x1: GRASP.ahead + GRASP.r, w: GRASP.r }, skill2: { r: DIG.r }, skill3: { r: 30 }, ult: { r: 158 } },
  ai: [['ult', 0, 130, 0.12, 0.6], ['skill3', 0, 150, 0.05, 0.12], ['skill1', 44, 132, 0.2, 0.14, 40], ['skill2', 90, 330, 0.05, 0.2], ['attack', 0, 58, 1, 0.46]],
  when: { skill3: (h) => h.hp < h.max * 0.9 },
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill2', 'erupt'],
  gap: { skill1: 88, skill2: 90, skill3: 40 },
  veil: magma, climb, perch: (lives) => Math.min(2, lives - 1), // 판의 목숨이 하나면 한 번도 안 되고, 둘이면 한 번, 셋부터 두 번
  art() { bakeMagma(); for (const [heat, top] of [[0, 32], [1, 32], [2, 44], [3, 68]]) for (let k = 0; k < 6; k++) for (let up = 2; up <= top; up += 2) basalt(k, up, heat); }, // 싸우는 도중에 끊기지 않게 미리 찍어 둔다
  actions: {
    // 오른 주먹, 두 주먹, 밀쳐 내기, 땅 내려치기
    atk1: { hard: true, dur: 0.46, chain: 0.27, free: 0.35, ...beat('basic', 0.14, 0.46, 'heavy', { cut: [1, 3, 4, 4, 5, 7] }), cues: [[0.07, (p) => { p.push(170); Sound.swing(0); }], [0.13, (p) => thump(p, 36, 16)], [0.14, (p) => p.hitFront({ mult: 1.1, x0: -10, x1: 62, w: 24, kb: 55, stop: 0.06, shake: 3 })]] },
    atk2: { hard: true, dur: 0.46, chain: 0.27, free: 0.35, ...beat('skill3', 0.14, 0.46, 'heavy', { cut: [2, 2, 4, 4, 6, 7] }), cues: [[0.07, (p) => { p.push(170); Sound.swing(0); }], [0.13, (p) => thump(p, 36, 18)], [0.14, (p) => p.hitFront({ mult: 1.15, x0: -10, x1: 62, w: 26, kb: 55, stop: 0.06, shake: 3 })]] },
    atk3: { hard: true, dur: 0.54, chain: 0.36, free: 0.44, ...beat('skill2', 0.18, 0.54, 'heavy', { cut: [1, 3, 4, 4, 5, 7] }), cues: [[0.1, (p) => { p.push(200); Sound.swing(1); }], [0.17, (p) => { thump(p, 32, 30, { dur: 0.24, up: 24 }); thump(p, 26, 27, { dur: 0.2, up: 15 }); }], [0.18, (p) => p.hitFront({ mult: 1.4, x0: -14, x1: 58, w: 40, kb: 95, stop: 0.08, shake: 4 })]] },
    atk4: {
      hard: true, dur: 0.8, chain: 0.62, free: 0.64, seq: [[0, 0.16, 'skill1', 1, 2], [0.16, 0.25, 'skill1', 3, 3], [0.25, 0.36, 'skill1', 4, 4], [0.36, 0.58, 'skill1', 5, 5], [0.58, 0.8, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.2, -5, 0, 5, -2], [0.26, 9, 6, 0, 7], [0.5, 7, 5, 0, 6], [0.8, 0, 0, 0, 0]],
      cues: [[0.12, (p) => { p.push(190); Sound.swing(0); }], [0.25, (p) => { const a = p.ahead(38); Sound.slam(); Sound.rock(); fissures(a, 46, 6, 0.8, (t) => t * 500, (t) => 1.1 - t * 1.6, { start: 4 }); FX.play('granite_crash', a.x, a.y + 1, { layer: layerAt(p.look) }); FX.light(a.x, a.y, 130, '#ff8a2a', 0.25, 0.45); strike(p, { at: { ...a, z: p.z }, r: 46, dir: p.look, mult: 2, kb: 160, launch: 120, stop: 0.12, shake: 7, big: true, gain: 6 }); }]],
    },
    // 공중에서 몸째로 떨어져 내린다. 발밑이 낭떠러지면 바닥이 나올 때까지 그대로 날아간다
    airAtk: {
      dur: 1.2, chain: 1.2, free: 1.2, land: 'crash', seq: [[0, 0.1, 'skill1', 2, 2], [0.1, 1.2, 'skill1', 3, 3]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 130); p.dives = false; Sound.swing(0); }]],
      each(p) { if (p.t < 0.14 || p.dives || Arena.edge(p.x, p.y) < 4) return; p.dives = true; p.vz = Math.min(p.vz, -460); Sound.swing(1); },
    },
    // 내려서는 순간 바닥을 친다. 몸을 일으킬 때까지 다음 동작을 못 한다
    crash: {
      dur: 0.56, chain: 0.44, free: 0.46, seq: [[0, 0.07, 'skill1', 4, 4], [0.07, 0.32, 'skill1', 5, 5], [0.32, 0.56, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.05, 0, 9, 0, 0], [0.14, 0, 4, 0, 0], [0.22, 0, 6, 0, 0], [0.56, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.slam(); Sound.rock(); p.jolt(5); FX.ring(p.x, p.y, 58, '#c4c2cc', { dur: 0.3, w: 7 }); FX.dust(p.x, p.y, 4); FX.debris(p.x, p.y, STONES, 10); fissures({ x: p.x, y: p.y }, 50, 7, 0.7, (t) => t * 500, (t) => 1 - t * 1.7, { start: 8 }); strike(p, { at: { x: p.x, y: p.y, z: 0 }, r: 52, mult: 1.4, kb: 120, launch: 95, stop: 0.08, shake: 5 }); }]],
    },
    dodge: RUSH,

    // 거신의 손: 주먹을 땅에 박으면 앞쪽에서 돌손이 솟는다
    skill1: {
      hard: true, dur: 0.78, chain: 0.54, free: 0.58, seq: [[0, 0.07, 'skill1', 2, 2], [0.07, 0.15, 'skill1', 3, 3], [0.15, 0.2, 'skill1', 4, 4], [0.2, 0.56, 'skill1', 5, 5], [0.56, 0.78, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.1, -6, 0, 5, -3], [0.17, 9, 7, 0, 6], [0.34, 8, 7, 0, 5], [0.42, 4, 4, 0, 1], [0.78, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.growl(); FX.light(p.x, p.y, 110, '#ff8a2a', 0.3, 0.3); }], [0.16, (p) => { const a = p.ahead(24); Sound.slam(); p.jolt(3); FX.debris(a.x, a.y, STONES, 6); FX.dust(a.x, a.y, 2); grasp(p); }]],
    },
    // 땅속 잠행: 머리부터 땅속으로 뛰어든다
    skill2: {
      dur: DIG.at + DIG.life + 0.1, chain: 9, free: 9, calm: true, pass: true, steer: [DIG.at, 9, DIG.speed], hide: (p) => p.t > DIG.at, seq: [[0, 0.08, 'ult', 2, 2], [0.08, 0.17, 'ult', 3, 3], [0.17, 9, 'ult', 4, 4]], sway: [[0, 0, 4, 0, 0], [0.07, 0, 0, 10, 0], [0.13, 2, 0, 20, 0], [0.18, 6, 2, 12, 2], [DIG.at, 9, 14, 0, 4], [9, 9, 14, 0, 4]],
      cues: [[0, (p) => { p.dig = null; Sound.growl(); Sound.swing(0); }], [DIG.at, burrow]],
      each(p, dt) { if (p.t < DIG.at || !p.dig) return; p.safe = Math.max(p.safe, 0.05); tunnel(p, dt); if (p.t > DIG.at + 0.25 && p.more && p.ctl.take('skill2')) { p.more = null; p.start('erupt'); } else if (p.t > DIG.at + DIG.life) p.start('erupt'); },
    },
    erupt: {
      hard: true, dur: 0.66, chain: 0.44, free: 0.5, seq: [[0, 0.2, 'ult', 3, 3], [0.2, 0.28, 'ult', 4, 4], [0.28, 0.5, 'ult', 5, 5], [0.5, 0.66, 'ult', 6, 7]], sway: [[0, 0, 0, 6, 0], [0.08, 0, 0, 30, 0], [0.16, 0, 0, 26, 0], [0.26, 0, 6, 0, 0], [0.4, 0, 4, 0, 0], [0.66, 0, 0, 0, 0]],
      cues: [[0, erupt], [0.27, (p) => { Sound.slam(); p.jolt(3); FX.dust(p.x, p.y, 3); }]],
    },
    // 용암 심장: 두 주먹을 맞부딪쳐 몸속의 불을 깨운다
    skill3: {
      hard: true, dur: 0.56, chain: 0.34, free: 0.38, seq: [[0, 0.1, 'skill2', 1, 1], [0.1, 0.18, 'skill2', 2, 2], [0.18, 0.38, 'skill2', 3, 3], [0.38, 0.56, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.1, -4, 2, 3, 0], [0.18, 3, 3, 0, 2], [0.34, -3, 0, 4, 0], [0.56, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.growl(); FX.light(p.x, p.y, 110, '#ff8a2a', 0.3, 0.3); }], [0.16, (p) => { Sound.slam(); ignite(p); }]],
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
