// 여덟 방향 시트에서 캐릭터 한 장을 만드는 데 함께 쓰는 부분. tools/build_cast.mjs 와 tools/build_beasts.mjs 가 쓴다.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { writePNG } from './png.mjs';

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
export const C = 128, AX = 64, AY = 94; // 한 칸의 크기와 발밑
export const ROW = [2, 1, 0, 7, 6, 5, 4, 3]; // 게임의 방향 차례(오른쪽부터 시계 방향) → 시트의 행

// 한 칸을 색 번호 배열로. 발밑에 따로 떠 있는 작은 먼지 도트는 지운다(먼지는 게임에서 일으킨다).
export function cell(img, col, row) {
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
export const mirror = (px) => px.map((_, i) => px[i - (i % C) + C - 1 - (i % C)]);
export function trim(px, W, H, ax, ay) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let i = 0; i < W * H; i++) if (px[i]) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) out.set(px.subarray((y0 + y) * W + x0, (y0 + y) * W + x0 + w), y * w);
  return { px: out, w, h, ax: ax - x0, ay: ay - y0 };
}
// 도트를 살려서 돌리기: 모서리를 이어 가며 여덟 배로 키운 다음 돌려서 다시 줄인다.
export function twice({ px, w, h }) {
  const out = new Uint32Array(w * h * 4), P = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : px[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = P(x, y), b = P(x, y - 1), d = P(x - 1, y), f = P(x + 1, y), g = P(x, y + 1), k = y * 4 * w + x * 2, ok = b !== g && d !== f;
    out[k] = ok && d === b ? d : e; out[k + 1] = ok && b === f ? f : e; out[k + w * 2] = ok && d === g ? d : e; out[k + w * 2 + 1] = ok && g === f ? f : e;
  }
  return { px: out, w: w * 2, h: h * 2 };
}
export function turned(f, deg, cx, cy) {
  let big = f; for (let i = 0; i < 3; i++) big = twice(big);
  const R = 48, out = new Uint32Array(R * R * 4), c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) { const X = x - R + 0.5, Y = y - R + 0.5, u = Math.floor((cx + X * c + Y * s) * 8), v = Math.floor((cy - X * s + Y * c) * 8); if (u >= 0 && v >= 0 && u < big.w && v < big.h) out[y * R * 2 + x] = big.px[v * big.w + u]; }
  return { px: out, R };
}

// 모은 그림을 assets/sprites/이름.png 한 장에 담고, 프레임 위치를 돌려준다. index: { 동작: [그림, …] }
export function pack(id, index) {
  const frames = Object.values(index).flat();
  // 같은 그림은 한 번만 넣고, 외곽선을 두를 자리를 1도트씩 남긴다
  const W = 1024, kinds = new Map();
  for (const f of frames) { const h = crypto.createHash('md5').update(Buffer.from(f.px.buffer)).update(`${f.w}`).digest('hex'); f.key = h; if (!kinds.has(h)) kinds.set(h, f); }
  let x = 0, y = 0, rowH = 0; const place = new Map();
  for (const [h, f] of [...kinds].sort((a, b) => b[1].h - a[1].h || b[1].w - a[1].w)) { if (x + f.w + 2 > W) { x = 0; y += rowH; rowH = 0; } place.set(h, [x, y]); x += f.w + 2; rowH = Math.max(rowH, f.h + 2); }
  const H = y + rowH, data = Buffer.alloc(W * H * 4), out = new DataView(data.buffer, data.byteOffset);
  for (const [h, f] of kinds) { const [X, Y] = place.get(h); for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) if (f.px[j * f.w + i]) out.setUint32(((Y + 1 + j) * W + X + 1 + i) * 4, f.px[j * f.w + i], true); }
  const file = `assets/sprites/${id}.png`;
  writePNG(at(file), { w: W, h: H, data });
  console.log(id.padEnd(8), frames.length + '장', '고유 ' + kinds.size, W + 'x' + H, (fs.statSync(at(file)).size / 1024).toFixed(0) + 'KB');
  return Object.fromEntries(Object.entries(index).map(([k, l]) => [k, l.flatMap((f) => { const [X, Y] = place.get(f.key); return [X, Y, f.w + 2, f.h + 2, f.ax + 1, f.ay + 1]; })]));
}

// 프레임 위치를 js/cast.js 에 적는다. 이번에 만들지 않은 캐릭터의 줄은 그대로 둔다
export function saveCast(meta) {
  const file = at('js/cast.js'), old = fs.existsSync(file) ? new Function(fs.readFileSync(file, 'utf8') + ';return CAST')() : {};
  fs.writeFileSync(file, `'use strict';\n// tools/build_cast.mjs 와 tools/build_beasts.mjs 가 만든 파일입니다. 동작마다 방향(오른쪽부터 시계 방향으로 여덟)과 프레임 차례로 [x, y, 너비, 높이, 발밑 기준점 x, y] 를 이어 적었습니다.\nconst CAST = {\n${Object.entries({ ...old, ...meta }).map(([id, m]) => `  ${id}: {\n${Object.entries(m).map(([k, v]) => `    ${k}: [${v.join(',')}],`).join('\n')}\n  },`).join('\n')}\n};\n`);
}
