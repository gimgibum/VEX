// 사람 모습이 아닌 두 캐릭터 Fang과 Granite의 시트를 만든다.
//   node tools/build_beasts.mjs <모션 묶음 폴더>      폴더에는 FANG/atlases, GRANITE/atlases 가 있어야 한다
// 여덟 방향이 모두 따로 그려져 있어 그대로 쓰고, 여기서는 게임에 맞게 손질만 한다:
//   - 동작마다 조금씩 다른 밝기를 서 있는 그림에 맞춘다
//   - 뛸 때 몸이 앞뒤로 튀지 않게 윗몸을 기준으로 자리를 맞춘다
//   - 다른 캐릭터들과 키가 비슷하도록 줄인다(SIZE)
//   - 걷는 그림은 한쪽 발만 딛고 있어서, 몸은 그대로 두고 그 그림의 발을 떼어 양발이 번갈아 딛게 다시 짠다
import path from 'node:path';
import { readPNG } from './png.mjs';
import { AX, AY, C, ROW, cell, mirror, pack, saveCast, trim, turned } from './sheet.mjs';
import { G, cycle, lum } from './steps.mjs';

const [, , src] = process.argv; if (!src) { console.error('사용법: node tools/build_beasts.mjs <모션 묶음 폴더>'); process.exit(1); }
const ACTS = { idle: 'idle', run: 'run', jump: 'jump', dash: 'dash', basic: 'basic', skill1: 'skill1', skill2: 'skill2', skill3: 'skill3', ult: 'ultimate' };
const USE = { idle: [0], walk: [0, 1, 2, 3, 4, 5, 6, 7], run: [0, 1, 2, 3, 4, 5, 6, 7], jump: [2, 3, 4, 5], dash: [1, 2, 3, 4, 5, 6] }, ALL = USE.run; // 동작마다 쓰는 장
const FLIP = { 3: 1, 4: 0, 5: 7 }; // 걷기의 왼쪽은 오른쪽을 뒤집는다
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rgb = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255], pack3 = (r, g, b) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
const shade = (v, k) => pack3(...rgb(v).map((c) => Math.round(c * k))), moved = (px, dx, dy) => { const out = new Uint32Array(C * C); for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const X = x - dx, Y = y - dy; if (X >= 0 && Y >= 0 && X < C && Y < C) out[y * C + x] = px[Y * C + X]; } return out; };

// 밝기: 그 동작의 모든 그림을 서 있는 그림과 같은 밝기 분포로 옮기는 곡선
const marks = (l) => { const s = l.map(lum).sort((a, b) => a - b); return [0, 0.05, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 0.97, 0.9999].map((p) => s[Math.floor(p * s.length)]); };
function tone(frames, B) {
  const A = marks(frames.flatMap((f) => [...f].filter(Boolean)));
  const curve = (v) => { let i = 0; while (i < A.length - 2 && v > A[i + 1]) i++; return A[i + 1] > A[i] ? B[i] + ((B[i + 1] - B[i]) * (v - A[i])) / (A[i + 1] - A[i]) : B[i + 1]; };
  return frames.map((f) => f.map((v) => { if (!v) return 0; const l = lum(v) || 1, m = curve(l); return pack3(...rgb(v).map((c) => clamp(Math.round(m <= l ? c * (m / l) : c + (m - l) * (0.5 + (0.5 * c) / l)), 0, 255))); }));
}
// 윗몸이 가장 잘 겹치는 자리를 찾는다: b 를 얼마나 옮기면 a 와 맞는지
function match(a, b, far = 30) {
  let best = 1e18, at = [0, 0];
  for (let dx = -far; dx <= far; dx++) for (let dy = -8; dy <= 8; dy++) { let e = 0; for (let y = 20; y < 62; y++) for (let x = 8; x < 120; x += 2) { const X = x - dx, Y = y - dy, p = a[y * C + x], q = X < 0 || X >= C ? 0 : b[Y * C + X]; if (p || q) e += p && q ? Math.abs(lum(p) - lum(q)) : 90; } if (e < best) { best = e; at = [dx, dy]; } }
  return at;
}
const middle = (px) => { let s = 0, n = 0; for (let i = 0; i < C * C; i++) if (px[i]) { s += i % C; n++; } return s / n; };

// 비슷한 색을 묶어 n 가지로 줄인다
function reduce(all, n) {
  const count = new Map(); for (const px of all) for (const v of px) if (v) count.set(v, (count.get(v) || 0) + 1);
  const size = (b) => { const r = [0, 1, 2].map((c) => { let lo = 255, hi = 0; for (const q of b) { lo = Math.min(lo, q.c[c]); hi = Math.max(hi, q.c[c]); } return hi - lo; }), c = r.indexOf(Math.max(...r)); return [r[c] * Math.sqrt(Math.sqrt(b.reduce((s, q) => s + q.n, 0))), c]; };
  let boxes = [[...count].map(([v, m]) => ({ v, n: m, c: rgb(v) }))].map((b) => ({ b, s: size(b) }));
  while (boxes.length < n) { boxes.sort((p, q) => q.s[0] - p.s[0]); const { b, s: [, c] } = boxes.shift(); b.sort((p, q) => p.c[c] - q.c[c]); const half = b.reduce((s, q) => s + q.n, 0) / 2; let i = 1; for (let s = b[0].n; i < b.length - 1 && s < half; i++) s += b[i].n; for (const part of [b.slice(0, i), b.slice(i)]) boxes.push({ b: part, s: size(part) }); }
  const to = new Map(); for (const { b } of boxes) { const m = b.reduce((s, q) => s + q.n, 0), v = pack3(...[0, 1, 2].map((c) => Math.round(b.reduce((s, q) => s + q.c[c] * q.n, 0) / m))); for (const q of b) to.set(q.v, v); }
  return (px) => px.map((v) => (v ? to.get(v) : 0));
}

// 발 한 짝을 떼어 온 그림. not(x, y): 네모 안에서 다른 발의 도트, pin: 정강이가 이어지는 자리
function piece(base, { box: [x0, y0, x1, y1], not, pin }) {
  const w = x1 - x0, h = y1 - y0, px = new Uint32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!not?.(x + x0, y + y0)) px[y * w + x] = base[(y + y0) * C + x + x0];
  return { px, w, h, cx: pin[0] - x0, cy: pin[1] - y0 };
}
// 몸에 이어지는 허벅지와 정강이를 굵은 줄기로 칠하고, 그 끝에 떼어 온 발을 붙인다
function puppet(base, o, k) {
  const foot = piece(base, o.foot), turnedFoot = new Map();
  const shaped = (deg, flip) => { const key = deg + (flip ? 'f' : ''); if (!turnedFoot.has(key)) { const r = turned(foot, deg, foot.cx, foot.cy), list = []; let low = 0; for (let i = 0; i < r.px.length; i++) if (r.px[i]) { const y = Math.floor(i / (r.R * 2)) - r.R, x = (i % (r.R * 2)) - r.R; list.push([flip ? -x : x, y, r.px[i]]); low = Math.max(low, y); } turnedFoot.set(key, { list, low }); } return turnedFoot.get(key); };
  return (gait, n, turn, hop) => {
    const a = (turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), side3 = Math.abs(c) > 0.3, out = new Uint32Array(C * C);
    const both = [1, -1].map((side) => { const [f, up, tip] = gait.foot[side > 0 ? n : (n + 4) % 8], F = f * k.stride, b = side * o.wide; return { side, F, up: up * k.lift, tip, b, near: b * c + F * s * 0.2 }; }).sort((p, q) => p.near - q.near);
    both.forEach((q, far) => {
      const dark = side3 && !far ? k.far : 1, shape = shaped(Math.round((q.tip * k.tip * c) / 6) * 6, !side3 && q.side !== (o.foot.side || 1)), bottom = Math.round(G - 1 - q.up + (q.F * s + q.b * c) * 0.13 - (side3 && !far ? 1 : 0));
      const ax = Math.round(o.hip + q.F * c - q.b * s), ay = bottom - shape.low, H = [o.hip - q.b * s * 0.7 + (side3 && !far ? 1.5 * c : 0), k.hipY - hop * 0.5 + (o.hipY || 0)], dx = ax - H[0], dy = ay - H[1], d = Math.hypot(dx, dy) || 1, bend = Math.sqrt(Math.max(0, k.leg * k.leg - (d * d) / 4)) * 0.8, kn = [(H[0] + ax) / 2 + (dy / d) * bend * c, (H[1] + ay) / 2 - (dx / d) * bend * c];
      const limb = [[H, kn, k.r[0], k.r[1]], [kn, [ax, ay], k.r[1], k.r[2]]], on = new Uint8Array(C * C);
      for (let y = 50; y < G; y++) for (let x = 20; x < 110; x++) {
        let best = 0, light = 0; for (const [p, r, r0, r1] of limb) { const ux = r[0] - p[0], uy = r[1] - p[1], u = clamp(((x + 0.5 - p[0]) * ux + (y + 0.5 - p[1]) * uy) / (ux * ux + uy * uy || 1), 0, 1), ex = x + 0.5 - p[0] - ux * u, ey = y + 0.5 - p[1] - uy * u, rr = r0 + (r1 - r0) * u, v = 1 - Math.hypot(ex, ey) / rr; if (v > best) { best = v; light = (-ex * 0.6 - ey * 0.5) / rr; } }
        if (best > 0) on[y * C + x] = light > 0.42 ? 4 : light > -0.05 ? 3 : light > -0.5 ? 2 : 1;
      }
      for (let i = C; i < C * C - C; i++) if (on[i]) { const edge = !on[i - 1] || !on[i + 1] || !on[i - C] || !on[i + C]; out[i] = shade(k.tones[edge ? 0 : on[i]], dark); }
      for (const [x, y, v] of shape.list) { const X = ax + x, Y = ay + y; if (X >= 0 && X < C && Y < C) out[Y * C + X] = shade(v, dark); }
    });
    return out;
  };
}

const red = (v) => { const [r, g, b] = rgb(v); return r > 70 && r > g * 1.9 && r > b * 1.7; }; // 허리띠
const hex = (...l) => l.map((h) => pack3((h >> 16) & 255, (h >> 8) & 255, h & 255));
const STEP = [[6, 0, 10], [3.2, 0, 0], [0, 0, 0], [-3.2, 0, 0], [-6, 0.8, -28], [-4, 3.2, -36], [0.5, 3, -12], [4.5, 1.8, 6]]; // 한 발이 여덟 장 동안 지나는 길: 앞으로, 위로, 발끝이 들린 각도
/* 걷는 몸. from: 몸과 발을 가져올 걷기 그림의 번호 / hem: 이 선 아래의 다리를 떼어 낸다 / hip: 골반의 가로 자리, wide: 두 발의 간격의 반 / foot: 발 한 짝의 자리
   tails, arms: 늦게 따라오는 꼬리와 흔드는 팔 (tools/steps.mjs 의 cycle 을 본다) */
const BODY = {
  FANG: {
    legs: { stride: 1.25, lift: 1.3, tip: 0.8, far: 0.62, hipY: 68, leg: 10.5, r: [7, 5.6, 3], tones: hex(0x14121c, 0x24212f, 0x2f2c3f, 0x3b3850, 0x48455f) }, gait: { foot: STEP, hop: [-1, 0, 0, 0, -1, 0, 0, 0] }, keep: red,
    0: { from: 0, hip: 65, wide: 2, hem: [[38, 99], [39, 80], [46, 76.5], [50, 74.5], [55, 72], [60, 70], [70, 71], [80, 67], [81, 99]], foot: { box: [62, 83, 82, 95], pin: [66.5, 84] }, tails: [[56, 62, 34, 76, 8, 0.5, 1.8]], arms: [[78, 52, 88, 68, 5, 1.4, 0.4], [50, 44, 44, 54, 7, -1.2, 0.4]] },
    1: { from: 0, hip: 64.5, wide: 3.5, hem: [[44, 99], [45, 80], [52, 73], [58, 70], [65, 70], [72, 69.5], [81, 66], [82, 99]], foot: { box: [53, 82, 69, 95], not: (x, y) => x > 63 && y < 89, pin: [59.5, 84] }, tails: [[52, 62, 42, 76, 7, 0.6, 1.6]], arms: [[82, 54, 88, 70, 5, 1, 0.6]] },
    2: { from: 0, hip: 65.5, wide: 6, hem: [[44, 99], [45, 80], [51, 74], [54, 70.5], [62, 71], [70, 71], [79, 67], [80, 99]], foot: { box: [50, 80, 63, 94], pin: [56.5, 81] }, tails: [[52, 62, 42, 78, 7, 1.2, 0.8]], arms: [[84, 56, 84, 72, 6, 0, 1.2], [46, 44, 42, 58, 6, 0, -1.2]] },
    7: { from: 0, hip: 77, wide: 3.5, hem: [[63, 99], [64, 81], [67, 77], [70, 72], [76, 71], [90, 69], [91, 99]], foot: { box: [69, 83, 85, 95], pin: [73.5, 84.5] }, tails: [[70, 66, 48, 84, 8, 0.6, 1.8]], arms: [[92, 56, 100, 72, 5, 1, 0.6]] },
    6: { from: 0, hip: 61.5, wide: 5.5, hem: [[45, 99], [46, 70], [54, 71], [60, 72], [63, 71.5], [67, 73], [70, 76], [73, 80], [73.5, 99]], foot: { box: [48, 82, 64, 96], pin: [59, 83.5], side: -1 }, tails: [[64, 62, 78, 82, 8, 1.6, 0.6]], arms: [[44, 52, 37, 66, 5, 0, 1.2], [80, 46, 86, 58, 5, 0, -1.2]] },
  },
  GRANITE: {
    legs: { stride: 1, lift: 1.1, tip: 0.3, far: 0.66, hipY: 67, leg: 7.5, r: [8, 7.6, 7], tones: hex(0x17151b, 0x2b2932, 0x3d3a45, 0x504d59, 0x64616d) }, gait: { foot: STEP, hop: [-2, -1, 0, 0, -2, -1, 0, 0] },
    0: { from: 1, hip: 66, wide: 3, hem: [[39, 66], [44, 70.5], [50, 74.5], [55, 76.5], [62, 76], [67, 73], [71, 69], [76, 68], [80, 67], [84, 70], [85, 99]], foot: { box: [44, 77, 71, 96], not: (x, y) => x > 65 && y < 88, pin: [58, 80] }, arms: [[58, 50, 56, 76, 14, 1.8, 0], [84, 54, 96, 74, 9, -1.8, 0]] },
    1: { from: 0, hip: 66, wide: 6, hem: [[33, 70], [38, 75.5], [43, 78.5], [52, 77.5], [57, 74], [61, 68], [66, 69], [71, 70], [82, 68], [84, 72], [87, 76], [91, 78.5], [104, 80]], foot: { box: [37, 79, 62, 96], not: (x, y) => y < 79.5 && x < 52, pin: [52, 82] }, arms: [[46, 50, 44, 78, 13, 1.4, 0.6], [92, 54, 96, 77, 11, -1.4, 0.6]] },
    2: { from: 0, hip: 63.5, wide: 11, hem: [[30, 77], [35, 81], [40, 80.5], [45, 78], [48.5, 73], [50, 69], [60, 70], [63, 72.5], [67, 71], [77, 69], [79, 74], [83, 79.5], [89, 83], [102, 84]], foot: { box: [33, 82, 57, 96], pin: [48.5, 83] }, arms: [[38, 52, 38, 80, 12, 0, 1.6], [90, 52, 92, 82, 13, 0, -1.6]] },
    7: { from: 0, hip: 67, wide: 6, hem: [[34, 70], [38, 75], [50, 75], [56, 72], [60, 70], [70, 70], [78, 68], [82, 66], [86, 70], [92, 75], [97, 77.5], [104, 78]], foot: { box: [45, 75, 72, 96], not: (x, y) => x > 69 && y < 88, pin: [62, 78] }, arms: [[46, 50, 44, 74, 12, -1.4, 0.6], [90, 54, 98, 76, 11, 1.4, 0.6]] },
    6: { from: 0, hip: 64, wide: 10, hem: [[30, 71], [36, 75.5], [43, 74], [48, 70], [50, 67], [57, 68], [63, 71.5], [68, 69], [78, 67], [81, 70], [85, 74], [90, 75.5], [102, 72]], foot: { box: [64, 75, 86, 96], pin: [73.5, 77] }, arms: [[40, 50, 38, 74, 12, 0, 1.6], [88, 50, 91, 74, 12, 0, -1.6]] },
  },
};

const SIZE = { FANG: 0.82, GRANITE: 0.74 }, HEART = 30; // 받은 그림에 견준 크기, 도는 그림의 중심(받은 그림에서 발밑부터의 높이)
// 발밑을 붙박고 k 배로 줄인다. 섞어서 흐리게 하지 않고, 그 자리를 가장 넓게 덮은 비슷한 색들 가운데 하나를 고른다
function shrink(px, k) {
  const out = new Uint32Array(C * C);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const x0 = (x - AX) / k + AX, x1 = x0 + 1 / k, y0 = (y - AY) / k + AY, y1 = y0 + 1 / k, l = []; let on = 0; if (x0 < 0 || y0 < 0 || x1 > C || y1 > C) continue;
    for (let Y = Math.floor(y0); Y < y1; Y++) for (let X = Math.floor(x0); X < x1; X++) { const v = px[Y * C + X], a = (Math.min(x1, X + 1) - Math.max(x0, X)) * (Math.min(y1, Y + 1) - Math.max(y0, Y)); if (v && a > 0) { on += a; l.push([v, a, rgb(v)]); } }
    if (on < 0.5 / (k * k)) continue; let best = -1;
    for (const [v, , p] of l) { const near = l.reduce((s, [, a, q]) => s + a * Math.max(0, 1 - Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 60), 0); if (near > best) { best = near; out[y * C + x] = v; } }
  }
  return out;
}

const meta = {};
for (const NAME of ['FANG', 'GRANITE']) {
  const id = NAME.toLowerCase(), index = {}, put = (key, f) => (index[key] ||= []).push(f), kit = BODY[NAME], sheet = (act) => readPNG(path.join(src, NAME, 'atlases', `${act}_8directions.png`)), cells = {};
  for (const [act, file] of Object.entries({ ...ACTS, walk: 'walk' })) { const s = sheet(file); cells[act] = Array.from({ length: 64 }, (_, i) => cell(s, i % 8, ROW[i >> 3])); }
  const want = marks(cells.idle.flatMap((f) => [...f].filter(Boolean))); for (const act in cells) if (act !== 'idle') cells[act] = tone(cells[act], want);
  const moves = Array.from({ length: 8 }, () => ({}));
  for (const act in ACTS) for (let d = 0; d < 8; d++) {
    let l = cells[act].slice(d * 8, d * 8 + 8);
    if (act === 'run') { // 첫 장에 맞춰 모두 같은 자리에 놓고, 몸의 오르내림도 줄인다
      const at = l.map((f, n) => (n ? match(l[0], f) : [0, 0])), high = at.reduce((s, q) => s + q[1], 0) / 8, mid = l.reduce((s, f, n) => s + middle(f) + at[n][0], 0) / 8, x = AX + Math.cos((d * Math.PI) / 4) * 2 - mid;
      l = l.map((f, n) => moved(f, Math.round(at[n][0] + x), Math.round(Math.min(0, (at[n][1] - high) * 0.6))));
    }
    (USE[act] || ALL).forEach((n, k) => { moves[d][act + k] = l[n]; });
  }
  for (const d of [0, 1, 2, 6, 7]) {
    const o = kit[d], base = cells.walk[d * 8 + o.from]; const paint = puppet(base, o, kit.legs), still = moves[d].idle0;
    const l = cycle(base, { ...o, paint, keep: kit.keep && ((v, x, y) => kit.keep(v) && y < 82) }, kit.gait, d), [dx] = match(still, l[2]);
    l.forEach((f, k) => { moves[d]['walk' + k] = moved(f, dx, 0); });
  }
  for (const d in FLIP) for (let k = 0; k < 8; k++) moves[d]['walk' + k] = mirror(moves[FLIP[d]]['walk' + k]);
  const few = reduce(moves.flatMap((m) => Object.values(m)), 60), still = {}; for (const m of moves) for (const k in m) m[k] = few(shrink(m[k], SIZE[NAME]));
  for (const act of ['idle', 'walk', 'run', 'jump', 'dash', 'basic', 'skill1', 'skill2', 'skill3', 'ult']) for (let d = 0; d < 8; d++) for (let k = 0; k < (USE[act] || ALL).length; k++) { const f = trim(moves[d][act + k], C, C, AX, AY); if (act === 'idle' && !k) still[d] = f; put(act, f); }
  for (const [d, way] of [[0, -1], [4, 1]]) for (let k = 0; k < 12; k++) { const f = still[d], up = Math.round(HEART * SIZE[NAME]), r = turned(f, way * k * 30, f.ax, f.ay - up); put('rot', trim(r.px, r.R * 2, r.R * 2, r.R, r.R + up + 1)); } // 도는 그림
  for (const k of [3, 15]) { const f = index.rot[k]; put('down', { ...f, ay: f.h - 3 }); } // 누운 그림
  meta[id] = pack(id, index);
}
saveCast(meta);
