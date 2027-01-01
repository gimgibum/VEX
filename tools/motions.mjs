// 평타, 스킬, 궁극기 동작 원화(original_part1.png, original_part2.png)를 게임 시트의 128×128 칸 그림으로 바꾼다. tools/build_cast.mjs 가 쓴다.
// 1) 그림에 섞여 있는 칼바람, 카드, 얼음 같은 이펙트를 지우고 몸과 손에 든 무기만 남긴다 (이펙트는 게임이 얹는다)
// 2) 머리와 키가 서 있는 그림과 맞도록 줄이고, 밝기를 걷는 그림에 맞춘다
import path from 'node:path';
import { readPNG } from './png.mjs';

export const ACTS = ['basic', 'skill1', 'skill2', 'skill3', 'ult'];
const C = 128, AX = 64, AY = 94, M = 90; // 칸, 발밑 기준점, 칸 밖으로 넘친 그림까지 담는 여유

// 원화를 줄이는 배율: [평타와 스킬 1, 2 / 스킬 3과 궁극기]
const SCALE = { YURI: [0.234, 0.233], NIX: [0.220, 0.211], ALICE: [0.223, 0.216], ZERO: [0.249, 0.228], EVA: [0.226, 0.234], FROST: [0.229, 0.218], THORN: [0.216, 0.209] };

const BIGGER = { ALICE: { ult2: 1.12, ult3: 1.12 } }; // 원화에서 다른 장보다 작게 그려진 장

const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
const any = () => true;
const cyan = (r, g, b) => b > 130 && b - r > 55;
const ice = (r, g, b) => b > 105 && b - r > 28;
const orb = (r, g, b) => ice(r, g, b) || lum(r, g, b) > 205;
const purple = (r, g, b) => b > 90 && Math.min(r, b) - g > 45;
const lilac = (r, g, b) => lum(r, g, b) > 95 && b - g > 30;
const pink = (r, g, b) => r > 150 && r - g > 45 && b > 70;
const star = (r, g, b) => (r > 130 && r - g > 40) || lum(r, g, b) > 205;
const glow = (r, g, b) => (g > 78 && g - b > 42) || lum(r, g, b) > 175;
const vine = (r, g, b) => g - r > 9;
const disc = (x, y, r) => Array.from({ length: 20 }, (_, i) => [x + Math.cos(i / 20 * 6.283) * r, y + Math.sin(i / 20 * 6.283) * r]);

/* 칸마다 손질할 것. 좌표는 원화 한 칸 안의 도트이다.
   cut: 잘라 낸다 / heal: 지우고 가장 가까운 남은 색으로 메운다 / ink: 어두운 외곽선 색으로 바꾼다 / blade: 칼날을 그린다 / paste: 다른 칸에서 옮겨 온다 / same: 다른 장을 대신 쓴다 */
const FIX = {
  YURI: { skill2: { 4: [['heal', [[92, 190], [130, 194], [158, 188], [184, 174], [197, 160], [199, 149], [190, 143], [178, 139], [186, 132], [206, 140], [216, 158], [209, 176], [190, 192], [160, 207], [130, 210], [92, 206]], lilac]] } },
  NIX: {
    basic: { 3: [['cut', [[201, 95], [262, 95], [262, 170], [199, 170], [199, 132]]]] },
    skill1: { 2: [['heal', [[165, 80], [228, 80], [228, 170], [165, 170]], cyan, 3]] },
    skill2: { 2: [['cut', [[158, 184], [222, 184], [222, 246], [136, 246], [142, 222], [158, 212]]]] },
    skill3: { 2: [['heal', [[80, 90], [290, 90], [290, 200], [80, 200]], cyan, 3]], 3: [['heal', disc(227, 168, 17), any], ['heal', [[80, 90], [290, 90], [290, 215], [80, 215]], cyan, 3], ['heal', [[200, 140], [268, 140], [268, 205], [200, 205]], (r, g, b) => b > 75 && b - r > 18, 2]], 4: [['heal', [[80, 120], [310, 120], [310, 210], [80, 210]], cyan, 3]] },
    ult: { 2: 'same1', 3: [['cut', [[268, 60], [380, 60], [380, 200], [268, 200]]]], 4: [['cut', [[269, 60], [380, 60], [380, 200], [269, 200]]]], 5: [['cut', [[267, 60], [380, 60], [380, 200], [267, 200]]]] },
  },
  ALICE: {
    skill1: { 2: [['heal', [[134, 138], [159, 138], [159, 172], [157, 193], [113, 180], [113, 161], [134, 161]], pink, 3]] },
    skill2: { 4: 'same3', 5: [['heal', [[132, 0], [215, 0], [215, 50], [172, 64], [163, 64], [160, 54], [132, 50]], star, 2]] },
    ult: { 2: [['cut', [[90, 70], [126, 42], [140, 76], [146, 92], [136, 97], [131, 101], [118, 112]]]], 3: [['cut', [[78, 48], [114, 24], [128, 54], [136, 70], [128, 76], [122, 83], [104, 94]]]] },
  },
  ZERO: {
    basic: { 3: [['cut', [[163, 124], [185, 60], [300, 20], [300, 200], [166, 200], [166, 146]]], ['blade', [[163, 137], [200, 114], [240, 84]]]] },
    skill1: { 4: [['heal', [[126, 170], [174, 170], [174, 188], [126, 188]], star, 2], ['cut', [[172, 130], [262, 130], [262, 205], [172, 205]]], ['blade', [[166, 170], [205, 177], [246, 172]]]], 5: [['cut', [[176, 110], [320, 110], [320, 205], [176, 205]]], ['blade', [[173, 153], [215, 153], [262, 149]]]] },
    skill2: { 3: [['cut', [[134, 156], [178, 116], [262, 116], [262, 194], [156, 190], [148, 180], [134, 178]]], ['heal', [[112, 154], [138, 154], [138, 180], [112, 180]], star, 2], ['blade', [[112, 166], [180, 165], [226, 158]]]] },
    skill3: { 5: [['cut', [[245, 158], [275, 158], [275, 196], [245, 196]]]] },
    ult: { 1: [['heal', [[124, 162], [150, 170], [194, 186], [190, 200], [160, 200], [124, 182]], (r, g, b) => r > 140 && (r - g > 60 || lum(r, g, b) > 190), 2]], 4: [['cut', [[266, 100], [430, 100], [430, 205], [266, 205]]], ['blade', [[262, 156], [320, 156], [374, 149]]]] },
  },
  EVA: { // 채찍은 게임이 그리므로 뻗은 채찍만 지우고, 감아 쥔 채찍은 남긴다
    basic: { 3: [['cut', [[163, 128], [180, 112], [190, 86], [300, 86], [300, 200], [160, 200], [160, 145]]]], 4: [['cut', [[180, 110], [300, 110], [300, 215], [180, 215]]]], 5: [['cut', [[150, 132], [256, 130], [256, 222], [168, 222], [150, 168]]]] },
    skill1: { 0: [['cut', [[190, 120], [256, 120], [256, 215], [190, 215]]]], 1: [['cut', [[189, 105], [256, 105], [256, 215], [189, 215]]]], 2: [['cut', [[179, 102], [256, 102], [256, 212], [192, 212], [186, 190], [178, 140]]]], 3: [['cut', [[16, 110], [16, 10], [100, 6], [165, 10], [188, 50], [188, 66], [176, 66], [160, 44], [140, 33], [100, 31], [64, 42], [44, 66], [44, 110]]]], 5: [['cut', [[150, 160], [256, 160], [256, 245], [165, 245], [158, 205], [150, 192]]]] },
    skill2: { 3: 'same2', 4: [['heal', [[92, 12], [152, 12], [152, 40], [92, 40]], purple, 3]] },
    skill3: { 1: [['cut', [[241, 50], [310, 50], [310, 158], [246, 162], [241, 150]]]], 2: [['cut', [[233, 10], [345, 10], [345, 104], [238, 108], [231, 98]]]], 3: [['cut', [[243, -40], [345, -40], [345, 58], [247, 62], [241, 54]]]], 4: [['cut', [[261, -40], [345, -40], [345, 62], [267, 66], [260, 60]]]], 5: [['cut', [[234, -40], [310, -40], [310, 74], [249, 78], [238, 72]]]] },
  },
  FROST: {
    skill1: { 2: [['cut', [[176, 206], [220, 206], [220, 240], [176, 240]], ice]], 3: [['cut', [[30, 218], [88, 218], [88, 240], [30, 240]], ice], ['cut', [[122, 214], [220, 212], [220, 240], [122, 240]], ice]], 4: [['cut', [[6, 214], [56, 214], [56, 240], [6, 240]], ice], ['cut', [[222, 148], [264, 148], [264, 212], [240, 212], [232, 196], [222, 186]]]], 5: [['cut', [[6, 214], [62, 214], [62, 240], [6, 240]], ice]], 6: [['cut', [[14, 204], [70, 204], [70, 240], [14, 240]], ice], ['cut', [[180, 194], [236, 194], [236, 240], [180, 240]], ice]] },
    skill2: { 3: [['cut', [[181, 204], [226, 204], [226, 240], [181, 240]]]], 4: [['cut', [[144, 178], [240, 178], [240, 240], [144, 240]]]] },
    ult: { 1: [['heal', disc(254, 153, 25), orb, 2]], 2: [['cut', disc(257, 54, 25), orb]], 5: [['cut', [[40, 176], [82, 176], [102, 210], [115, 232], [115, 246], [40, 246]], ice], ['cut', [[239, 190], [262, 190], [262, 168], [330, 168], [330, 246], [257, 246], [256, 233]]], ['cut', [[40, 224], [205, 224], [205, 246], [40, 246]], ice]], 6: [['cut', [[50, 200], [98, 206], [102, 246], [50, 246]], ice], ['cut', [[281, 198], [330, 198], [330, 246], [281, 246]]], ['cut', [[60, 226], [244, 226], [244, 246], [60, 246]], ice]] },
  },
  THORN: {
    basic: { 2: 'same2 of skill1', 3: [['cut', [[118, 218], [180, 208], [190, 222], [190, 246], [118, 246]], glow], ['ink', [[130, 120], [256, 120], [256, 246], [130, 246]], (r, g, b) => g > 78 && g - b > 42 && lum(r, g, b) < 190]], 4: [['cut', [[80, 218], [146, 216], [166, 226], [170, 246], [80, 246]], glow], ['ink', [[140, 140], [256, 130], [256, 246], [140, 246]], (r, g, b) => g > 78 && g - b > 42 && lum(r, g, b) < 190]] },
    skill1: { 3: [['heal', [[74, 190], [130, 195], [190, 184], [230, 160], [218, 132], [262, 126], [262, 184], [215, 210], [130, 210], [74, 204]], glow, 3]], 4: [['heal', [[8, 166], [30, 180], [80, 198], [150, 200], [205, 184], [221, 158], [262, 146], [262, 200], [200, 222], [90, 222], [40, 208], [8, 188]], glow, 3]] },
    ult: { 3: [['cut', [[226, 222], [262, 226], [272, 205], [290, 160], [285, 100], [384, 100], [384, 250], [226, 250]]], ['paste', 'basic', 5, [[196, 190], [214, 180], [246, 200], [240, 242], [164, 242], [188, 222]], 68, 0]], 4: 'same5', 5: [['heal', [[50, 130], [320, 130], [320, 246], [50, 246]], vine, 2]] },
  },
};

const inside = (poly, x, y) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) on = !on; } return on; };
function pieces(on, W, H) { // 이어진 덩어리들, 큰 것부터
  const seen = new Uint8Array(W * H), out = [];
  for (let s = 0; s < W * H; s++) {
    if (!on[s] || seen[s]) continue;
    const l = [s]; seen[s] = 1;
    for (let k = 0; k < l.length; k++) { const x = l[k] % W, y = (l[k] / W) | 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j, q = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && on[q] && !seen[q]) { seen[q] = 1; l.push(q); } } }
    out.push(l);
  }
  return out.sort((a, b) => b.length - a.length);
}

export function motions(dir, NAME, walk) { // walk: 밝기를 맞출 옛 그림의 색들 [[r,g,b],…]
  const sheets = [1, 2].map((n) => { const im = readPNG(path.join(dir, NAME, `original_part${n}.png`)), on = new Uint8Array(im.w * im.h); for (let i = 0; i < on.length; i++) on[i] = im.data[i * 4 + 3] > 127 ? 1 : 0; return { ...im, on, rows: n === 1 ? 6 : 4, list: pieces(on, im.w, im.h) }; });
  const cells = {};
  for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) { // 칸마다 가장 큰 덩어리(몸). 옆 칸으로 넘친 칼끝도 같이 온다
    const S = sheets[r < 3 ? 0 : 1], cw = S.w / 4, ch = S.h / S.rows, i = (r < 3 ? r : r - 3) * 8 + c, X0 = (i % 4) * cw, Y0 = ((i / 4) | 0) * ch, W = cw + M * 2, H = ch + M * 2, px = new Int32Array(W * H).fill(-1);
    const home = (l) => { let n = 0; for (let k = 0; k < l.length; k += 7) { const x = l[k] % S.w, y = (l[k] / S.w) | 0; if (x >= X0 && x < X0 + cw && y >= Y0 && y < Y0 + ch) n += 7; } return n; };
    let body = null, most = 0; for (const l of S.list.slice(0, 60)) { const n = home(l); if (n > most && n > l.length / 2) { most = n; body = l; } }
    for (const q of body) { const x = (q % S.w) - X0 + M, y = ((q / S.w) | 0) - Y0 + M; if (x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = (S.data[q * 4] << 16) | (S.data[q * 4 + 1] << 8) | S.data[q * 4 + 2]; }
    cells[ACTS[r] + c] = { px, W, H, cw, ch, part: r < 3 ? 0 : 1, row: `${r < 3 ? 0 : 1}:${(i / 4) | 0}` };
  }
  const rgb = (v) => [v >> 16, (v >> 8) & 255, v & 255], raw = Object.fromEntries(Object.entries(cells).map(([k, c]) => [k, c.px.slice()]));
  const each = (cell, poly, fn) => { const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]); for (let y = Math.max(-M, Math.floor(Math.min(...ys))); y < Math.min(cell.ch + M, Math.ceil(Math.max(...ys))); y++) for (let x = Math.max(-M, Math.floor(Math.min(...xs))); x < Math.min(cell.cw + M, Math.ceil(Math.max(...xs))); x++) if (inside(poly, x + 0.5, y + 0.5)) fn((y + M) * cell.W + x + M, x, y); };
  const OPS = {
    cut(cell, poly, want = any) { each(cell, poly, (q) => { if (cell.px[q] >= 0 && want(...rgb(cell.px[q]))) cell.px[q] = -1; }); },
    ink(cell, poly, want) { each(cell, poly, (q) => { if (cell.px[q] >= 0 && want(...rgb(cell.px[q]))) cell.px[q] = 0x1b1a12; }); },
    heal(cell, poly, want = any, grow = 2) {
      const { px, W, H } = cell, gone = new Uint8Array(W * H); each(cell, poly, (q) => { if (px[q] >= 0 && want(...rgb(px[q]))) gone[q] = 1; });
      for (let n = 0; n < grow; n++) { const add = []; for (let q = W; q < W * H - W; q++) if (!gone[q] && px[q] >= 0 && (gone[q - 1] || gone[q + 1] || gone[q - W] || gone[q + W])) add.push(q); for (const q of add) gone[q] = 1; }
      for (let left = true; left;) { left = false; const set = []; for (let q = W; q < W * H - W; q++) if (gone[q]) { const l = [q - 1, q + 1, q - W, q + W].filter((k) => !gone[k]); if (l.length) { const v = l.map((k) => px[k]); set.push([q, v.find((a, i) => v.indexOf(a) !== i) ?? (v.includes(-1) && v.length < 3 ? -1 : v.find((a) => a >= 0) ?? -1)]); left = true; } } for (const [q, v] of set) { px[q] = v; gone[q] = 0; } }
    },
    blade(cell, pts) { // 칼날: 어두운 테두리, 밝은 날, 등 쪽은 조금 어둡게. 끝으로 갈수록 가늘다
      const { px, W } = cell, path2 = []; for (let i = 0; i <= 200; i++) { const t = i / 200, [a, b, c] = pts, u = 1 - t; path2.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], Math.min(1, (1 - t) * 7)]); }
      for (const [rad, col, dy] of [[5.6, 0x1a1118, 0], [3.1, 0x8d6e74, 1], [2.6, 0xf1e6dd, -0.8]]) for (const [x, y, k] of path2) { const R = Math.max(rad === 5.6 ? 2.4 : 0.9, rad * k); for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const X = Math.round(x + i), Y = Math.round(y + j + dy); if ((X - x) ** 2 + (Y - y - dy) ** 2 <= R * R) px[(Y + M) * W + X + M] = col; } }
    },
    paste(cell, act, k, poly, dx, dy) { const from = cells[act + k]; each(from, poly, (q, x, y) => { const v = raw[act + k][q]; if (v >= 0) cell.px[(y + dy + M) * cell.W + x + dx + M] = v; }); },
  };
  const fix = FIX[NAME] || {};
  for (const act of ACTS) for (const [k, ops] of Object.entries(fix[act] || {})) if (typeof ops !== 'string') for (const [op, ...a] of ops) OPS[op](cells[act + k], ...a);
  for (const c of Object.values(cells)) { const on = new Uint8Array(c.W * c.H); for (let i = 0; i < on.length; i++) on[i] = c.px[i] >= 0 ? 1 : 0; const [body] = pieces(on, c.W, c.H), keep = new Int32Array(c.px.length).fill(-1); let low = 0; for (const q of body) { keep[q] = c.px[q]; low = Math.max(low, (q / c.W) | 0); } c.px = keep; c.low = low - M; }
  for (const act of ACTS) for (const [k, ops] of Object.entries(fix[act] || {})) if (typeof ops === 'string') { const [, n, other = act] = ops.match(/^same(\d)(?: of (\w+))?$/); cells[act + k] = cells[other + n]; }

  // 바닥: 원화의 같은 줄에서 가장 낮은 발. 거기서 조금 떨어진 것은 발을 딛은 것으로, 많이 떨어진 것은 뛴 것으로 본다
  const floor = {}; for (const c of Object.values(cells)) floor[c.row] = Math.max(floor[c.row] || 0, c.low);
  const small = {};
  for (const [key, c] of Object.entries(cells)) { // 넓이 평균으로 줄인다
    const t = 1 / SCALE[NAME][c.part] / (BIGGER[NAME]?.[key] || 1), base = (floor[c.row] - c.low < 11 ? c.low : floor[c.row]) + 1, out = new Float64Array(C * C * 4);
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const u0 = c.cw / 2 + (x - AX) * t, v0 = base + (y - AY - 1) * t; let n = 0, r = 0, g = 0, b = 0;
      for (let v = Math.floor(v0); v < v0 + t; v++) for (let u = Math.floor(u0); u < u0 + t; u++) { const X = u + M, Y = v + M, p = X >= 0 && Y >= 0 && X < c.W && Y < c.H ? c.px[Y * c.W + X] : -1; if (p < 0) continue; const f = (Math.min(v + 1, v0 + t) - Math.max(v, v0)) * (Math.min(u + 1, u0 + t) - Math.max(u, u0)), [R, G, B] = rgb(p); n += f; r += R * f; g += G * f; b += B * f; }
      if (n / (t * t) >= 0.5) out.set([r / n, g / n, b / n, 1], (y * C + x) * 4);
    }
    small[key] = out;
  }
  // 밝기: 새 그림(평타의 선 자세)과 옛 그림의 밝기 분포를 맞추는 곡선
  const marks = (l) => { l.sort((a, b) => a - b); return [0, 0.05, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 0.97, 0.9999].map((p) => l[Math.floor(p * l.length)]); };
  const mine = []; for (const k of [0, 1, 6, 7]) { const f = small['basic' + k]; for (let i = 0; i < f.length; i += 4) if (f[i + 3]) mine.push(lum(f[i], f[i + 1], f[i + 2])); }
  const A = marks(mine), B = marks(walk.map((c) => lum(...c)));
  const curve = (v) => { let i = 0; while (i < A.length - 2 && v > A[i + 1]) i++; return A[i + 1] > A[i] ? B[i] + ((B[i + 1] - B[i]) * (v - A[i])) / (A[i + 1] - A[i]) : B[i + 1]; };
  const done = {};
  for (const [key, f] of Object.entries(small)) {
    const px = new Uint32Array(C * C);
    for (let i = 0; i < C * C; i++) { if (!f[i * 4 + 3]) continue; const l = lum(f[i * 4], f[i * 4 + 1], f[i * 4 + 2]) || 1, m = curve(l), c = [0, 1, 2].map((j) => Math.max(0, Math.min(255, Math.round((m <= l ? f[i * 4 + j] * (m / l) : f[i * 4 + j] + m - l) / 4) * 4))); px[i] = (0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0; }
    done[key] = px;
  }
  return done;
}
