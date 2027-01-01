// 여덟 방향 동작 시트 묶음(128×128 칸, 8열 8행)을 캐릭터마다 한 장(assets/sprites/이름.png)으로 모은다.
//   node tools/build_cast.mjs <여덟 방향 시트 폴더> <동작 원화 폴더>
// 첫 폴더에는 캐릭터마다 idle_8directions.png, atlases, body_only 가, 둘째 폴더에는 original_part1.png, original_part2.png 가 있어야 한다.
// 서기, 걷기, 달리기, 회피는 여덟 방향 시트를 그대로 쓴다. 평타, 스킬, 궁극기는 동작 원화(오른쪽을 보는 옆모습)를 tools/motions.mjs 로 손질해서
// 오른쪽과 대각선에 쓰고, 왼쪽은 뒤집어 쓴다. 원화가 없는 바로 위와 바로 아래만 여덟 방향 시트의 body_only 를 쓴다. 이펙트는 게임에서 얹는다.
// 날아가고 눕는 그림은 묶음에 없어서 서 있는 그림을 돌려서 만든다. 프레임 위치는 js/cast.js 로 나온다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readPNG, writePNG } from './png.mjs';
import { motions, ACTS as MOVES } from './motions.mjs';

const [, , src, art] = process.argv, at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
if (!art) { console.error('사용법: node tools/build_cast.mjs <여덟 방향 시트 폴더> <동작 원화 폴더>'); process.exit(1); }
const NAMES = ['YURI', 'NIX', 'ALICE', 'ZERO', 'EVA', 'FROST', 'THORN'];
const ROW = [2, 1, 0, 7, 6, 5, 4, 3]; // 게임의 방향 차례(오른쪽부터 시계 방향) → 시트의 행
const C = 128, AX = 64, AY = 94; // 한 칸의 크기와 발밑
const ACTS = [['idle', '', 1], ['walk', 'atlases', 8], ['run', 'atlases', 8], ['dash', 'body_only', 8], ['basic', 'body_only', 8], ['skill1', 'body_only', 8], ['skill2', 'body_only', 8], ['skill3', 'body_only', 8], ['ult', 'body_only', 8]];

// 한 칸을 색 번호 배열로. 발밑에 따로 떠 있는 작은 먼지 도트는 지운다(먼지는 게임에서 일으킨다).
function cell(img, col, row) {
  const px = new Uint32Array(C * C), view = new DataView(img.data.buffer, img.data.byteOffset);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const i = ((row * C + y) * img.w + col * C + x) * 4; if (img.data[i + 3] > 40) px[y * C + x] = (view.getUint32(i, true) | 0xff000000) >>> 0; }
  const seen = new Uint8Array(C * C), parts = [];
  for (let s = 0; s < C * C; s++) {
    if (!px[s] || seen[s]) continue;
    const list = [s]; seen[s] = 1;
    for (let k = 0; k < list.length; k++) { const x = list[k] % C, y = (list[k] / C) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, q = Y * C + X; if (X >= 0 && Y >= 0 && X < C && Y < C && px[q] && !seen[q]) { seen[q] = 1; list.push(q); } } }
    parts.push(list);
  }
  parts.sort((a, b) => b.length - a.length);
  for (const p of parts.slice(1)) if (p.length < 40 && p.every((q) => q / C >= AY - 9)) for (const q of p) px[q] = 0;
  return px;
}
const mirror = (px) => px.map((_, i) => px[i - (i % C) + C - 1 - (i % C)]);
function trim(px, W, H, ax, ay) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let i = 0; i < W * H; i++) if (px[i]) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) out.set(px.subarray((y0 + y) * W + x0, (y0 + y) * W + x0 + w), y * w);
  return { px: out, w, h, ax: ax - x0, ay: ay - y0 };
}
// 도트를 살려서 돌리기: 모서리를 이어 가며 여덟 배로 키운 다음 돌려서 다시 줄인다.
function twice({ px, w, h }) {
  const out = new Uint32Array(w * h * 4), P = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : px[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = P(x, y), b = P(x, y - 1), d = P(x - 1, y), f = P(x + 1, y), g = P(x, y + 1), k = y * 4 * w + x * 2, ok = b !== g && d !== f;
    out[k] = ok && d === b ? d : e; out[k + 1] = ok && b === f ? f : e; out[k + w * 2] = ok && d === g ? d : e; out[k + w * 2 + 1] = ok && g === f ? f : e;
  }
  return { px: out, w: w * 2, h: h * 2 };
}
function turned(f, deg, cx, cy) {
  let big = f; for (let i = 0; i < 3; i++) big = twice(big);
  const R = 48, out = new Uint32Array(R * R * 4), c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) { const X = x - R + 0.5, Y = y - R + 0.5, u = Math.floor((cx + X * c + Y * s) * 8), v = Math.floor((cy - X * s + Y * c) * 8); if (u >= 0 && v >= 0 && u < big.w && v < big.h) out[y * R * 2 + x] = big.px[v * big.w + u]; }
  return { px: out, R };
}

const meta = {};
for (const NAME of NAMES) {
  const id = NAME.toLowerCase(), frames = [], index = {};
  const put = (key, f) => { (index[key] ||= []).push(f); frames.push(f); };
  const still = {}, walk = []; { const img = readPNG(path.join(src, NAME, 'atlases/walk_8directions.png')); for (let k = 0; k < 8; k++) for (const v of cell(img, k, ROW[0])) if (v) walk.push([v & 255, (v >> 8) & 255, (v >> 16) & 255]); }
  const side = motions(art, NAME, walk);
  for (const [act, dir, n] of ACTS) {
    const img = readPNG(path.join(src, NAME, dir, (act === 'ult' ? 'ultimate' : act) + '_8directions.png'));
    for (let d = 0; d < 8; d++) for (let k = 0; k < n; k++) { const px = act === 'idle' ? cell(img, ROW[d], 0) : !MOVES.includes(act) || d % 4 === 2 ? cell(img, k, ROW[d]) : d > 2 && d < 6 ? mirror(side[act + k]) : side[act + k], f = trim(px, C, C, AX, AY); if (act === 'idle') still[d] = f; put(act, f); }
  }
  // 도는 그림 열두 장씩(30도마다 시계 반대 방향), 오른쪽을 볼 때와 왼쪽을 볼 때. 기준점은 몸 한가운데에서 26도트 아래
  for (const [d, way] of [[0, -1], [4, 1]]) for (let k = 0; k < 12; k++) { const f = still[d], r = turned(f, way * k * 30, f.ax, f.ay - 25); put('rot', trim(r.px, r.R * 2, r.R * 2, r.R, r.R + 26)); }
  for (const k of [3, 15]) { const f = index.rot[k]; put('down', { ...f, ay: f.h - 3 }); } // 누운 그림은 등이 바닥에 닿는다

  // 같은 그림은 한 번만 넣고, 외곽선을 두를 자리를 1도트씩 남긴다
  const W = 1024, kinds = new Map();
  for (const f of frames) { const h = crypto.createHash('md5').update(Buffer.from(f.px.buffer)).update(`${f.w}`).digest('hex'); f.key = h; if (!kinds.has(h)) kinds.set(h, f); }
  let x = 0, y = 0, rowH = 0; const place = new Map();
  for (const [h, f] of [...kinds].sort((a, b) => b[1].h - a[1].h || b[1].w - a[1].w)) { if (x + f.w + 2 > W) { x = 0; y += rowH; rowH = 0; } place.set(h, [x, y]); x += f.w + 2; rowH = Math.max(rowH, f.h + 2); }
  const H = y + rowH, data = Buffer.alloc(W * H * 4), out = new DataView(data.buffer, data.byteOffset);
  for (const [h, f] of kinds) { const [X, Y] = place.get(h); for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) if (f.px[j * f.w + i]) out.setUint32(((Y + 1 + j) * W + X + 1 + i) * 4, f.px[j * f.w + i], true); }
  const file = `assets/sprites/${id}.png`;
  writePNG(at(file), { w: W, h: H, data });
  meta[id] = Object.fromEntries(Object.entries(index).map(([k, l]) => [k, l.flatMap((f) => { const [X, Y] = place.get(f.key); return [X, Y, f.w + 2, f.h + 2, f.ax + 1, f.ay + 1]; })]));
  console.log(NAME.padEnd(6), frames.length + '장', '고유 ' + kinds.size, W + 'x' + H, (fs.statSync(at(file)).size / 1024).toFixed(0) + 'KB');
}
fs.writeFileSync(at('js/cast.js'), `'use strict';\n// tools/build_cast.mjs 가 만든 파일입니다. 동작마다 방향(오른쪽부터 시계 방향으로 여덟)과 프레임 차례로 [x, y, 너비, 높이, 발밑 기준점 x, y] 를 이어 적었습니다.\nconst CAST = {\n${Object.entries(meta).map(([id, m]) => `  ${id}: {\n${Object.entries(m).map(([k, v]) => `    ${k}: [${v.join(',')}],`).join('\n')}\n  },`).join('\n')}\n};\n`);
