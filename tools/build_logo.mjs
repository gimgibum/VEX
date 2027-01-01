// 로고: 원본 그림(assets/source/logo.png)의 검은 바탕을 지우고 색 수를 줄여 게임용 도트 그림으로 만든다.
//   node tools/build_logo.mjs [가로 도트 수]
import { fileURLToPath } from 'node:url';
import { readPNG, writePNG } from './png.mjs';

const at = (p) => fileURLToPath(new URL('../assets/' + p, import.meta.url));
const src = readPNG(at('source/logo.png')), W = Number(process.argv[2]) || 340, H = Math.round((src.h * W) / src.w), R = src.w / W;
const INK = [11, 8, 18];
const PAL = ['ffffff', 'f3eefe', 'e2d8f8', 'cdbfee', 'b3a2dd', '8f7cc0', '66538f', '48376b', '33264f', '221937'].map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// 넓이 평균으로 줄인다. 잘린 그림의 가장자리에 남은 선은 버린다.
const px = Array.from({ length: W * H }, (_, i) => {
  const x0 = (i % W) * R, y0 = Math.floor(i / W) * R, sum = [0, 0, 0]; let n = 0;
  for (let y = Math.floor(y0); y < Math.min(src.h, y0 + R); y++) for (let x = Math.floor(x0); x < Math.min(src.w, x0 + R); x++) {
    const k = (Math.min(x + 1, x0 + R) - Math.max(x, x0)) * (Math.min(y + 1, y0 + R) - Math.max(y, y0)), o = (y * src.w + x) * 4, edge = x + y < 16 || y > src.h - 2 && Math.abs(x - 223) > 8;
    for (let c = 0; c < 3; c++) sum[c] += (edge ? 0 : src.data[o + c]) * k;
    n += k;
  }
  return sum.map((v) => v / n);
});
const light = (i) => px[i][0] * 0.3 + px[i][1] * 0.5 + px[i][2] * 0.2;

// 글자에서 가까운 곳은 어두워도 비우지 않아야 밝은 배경 위에서도 글자가 또렷하다
const near = new Uint8Array(W * H), reach = 2;
for (let i = 0; i < W * H; i++) if (light(i) > 110) for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
  const x = (i % W) + dx, y = Math.floor(i / W) + dy;
  if (dx * dx + dy * dy <= reach * reach + 1 && x >= 0 && y >= 0 && x < W && y < H) near[y * W + x] = 1;
}

// 글자 뒤의 나침반 무늬는 흐릿해서, 남길 만큼 이어진 곳만 골라 조금 밝힌다
const keep = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) {
  if (keep[i] || light(i) < 15) continue;
  const group = [i]; keep[i] = 1;
  for (let k = 0; k < group.length; k++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = (group[k] % W) + dx, y = Math.floor(group[k] / W) + dy, j = y * W + x;
    if (x >= 0 && y >= 0 && x < W && y < H && !keep[j] && light(j) >= 15) { keep[j] = 1; group.push(j); }
  }
  if (group.length < 14) for (const j of group) keep[j] = 2;
}

const data = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  const v = light(i), on = keep[i] === 1, d = (BAYER[(Math.floor(i / W) & 3) * 4 + ((i % W) & 3)] - 7.5) * (v > 110 ? 0.55 : 0.3), gain = v > 110 ? 1 : 1.35;
  if (!on && !near[i]) continue;
  let best = INK, err = 1e9;
  if (on && !(near[i] && v < 22)) for (const p of PAL) { const e = p.reduce((s, q, c) => s + (q - px[i][c] * gain - d) ** 2, 0); if (e < err) { err = e; best = p; } }
  data.set([...best, 255], i * 4);
}
writePNG(at('logo.png'), { w: W, h: H, data });
console.log(`logo.png ${W}x${H}`);
