// 원본 시트(1536x1024, 4x2 포즈)를 게임용 도트 해상도로 줄여 한 줄짜리 스프라이트 시트를 만든다.
//   node tools/build_sprites.mjs
// 원본은 도트 하나가 약 5.33px 로 확대되어 있고 포즈마다 격자 위치가 조금씩 달라서,
// 포즈별로 격자 위상을 찾은 뒤 칸마다 대표색 하나를 뽑는다.
import { fileURLToPath } from 'node:url';
import { readPNG, writePNG } from './png.mjs';
import { extraPoses } from './poses.mjs';
import { runPoses } from './run_poses.mjs';

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
const src = readPNG(at('assets/source/noir_sheet.png'));

const PITCH = 1536 / 288;          // 원본에서 도트 하나의 크기
const CELL = { w: 384, h: 512 };   // 원본에서 포즈 한 칸
const OUT = { w: 80, h: 64, ax: 46, ay: 60 }; // 출력 프레임 크기와 발밑 기준점
// 포즈별 기준점(원본 칸 안의 좌표): 벨트 버클 x, 발바닥 y
const POSES = [
  { name: 'idle0',  ax: 222, ay: 461 },
  { name: 'idle1',  ax: 222, ay: 459 },
  { name: 'walk0',  ax: 217, ay: 461 },
  { name: 'walk1',  ax: 221, ay: 461 },
  { name: 'run0',   ax: 222, ay: 382 },
  { name: 'run1',   ax: 231, ay: 377 },
  { name: 'crouch', ax: 217, ay: 376 },
  { name: 'stance', ax: 220, ay: 376 },
];

const px = (x, y) => (y * src.w + x) * 4;
const lum = (x, y) => {
  const i = px(x, y);
  return src.data[i + 3] < 128 ? 330 : src.data[i] + src.data[i + 1] + src.data[i + 2];
};

function phase(cx, cy, axis) {
  const len = axis === 'x' ? CELL.w : CELL.h, other = axis === 'x' ? CELL.h : CELL.w;
  let re = 0, im = 0;
  for (let i = 1; i < len; i++) {
    let e = 0;
    for (let j = 0; j < other; j++) {
      const d = axis === 'x'
        ? lum(cx + i, cy + j) - lum(cx + i - 1, cy + j)
        : lum(cx + j, cy + i) - lum(cx + j, cy + i - 1);
      e += Math.min(120, Math.abs(d));
    }
    const t = (2 * Math.PI * i) / PITCH;
    re += e * Math.cos(t); im += e * Math.sin(t);
  }
  return ((Math.atan2(im, re) / (2 * Math.PI)) * PITCH + PITCH) % PITCH;
}

const sheet = { w: OUT.w * POSES.length, h: OUT.h, data: Buffer.alloc(OUT.w * POSES.length * OUT.h * 4) };

POSES.forEach((pose, n) => {
  const cx = (n % 4) * CELL.w, cy = Math.floor(n / 4) * CELL.h;
  const ox = phase(cx, cy, 'x'), oy = phase(cx, cy, 'y');
  const gx = Math.round((pose.ax - ox) / PITCH), gy = Math.round((pose.ay - oy) / PITCH);
  for (let y = 0; y < OUT.h; y++) for (let x = 0; x < OUT.w; x++) {
    const sx = cx + ox + (x - OUT.ax + gx) * PITCH, sy = cy + oy + (y - OUT.ay + gy) * PITCH;
    const cols = []; let total = 0;
    for (let v = Math.ceil(sy + 0.6); v < sy + PITCH - 0.6; v++) for (let u = Math.ceil(sx + 0.6); u < sx + PITCH - 0.6; u++) {
      if (u < cx || v < cy || u >= cx + CELL.w || v >= cy + CELL.h) continue;
      total++;
      const i = px(u, v);
      if (src.data[i + 3] >= 140) cols.push([src.data[i], src.data[i + 1], src.data[i + 2]]);
    }
    if (!total || cols.length < total * 0.5) continue;
    let best = cols[0], bestD = Infinity;
    for (const a of cols) {
      let d = 0;
      for (const b of cols) d += Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
      if (d < bestD) { bestD = d; best = a; }
    }
    const o = (y * sheet.w + n * OUT.w + x) * 4;
    sheet.data.set([...best, 255], o);
  }
});

// 외따로 떨어진 점 제거
const alpha = (x, y) => x >= 0 && y >= 0 && x < sheet.w && y < sheet.h && sheet.data[(y * sheet.w + x) * 4 + 3];
for (let y = 0; y < sheet.h; y++) for (let x = 0; x < sheet.w; x++) {
  let n = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && alpha(x + i, y + j)) n++;
  if (alpha(x, y) && n < 2) sheet.data[(y * sheet.w + x) * 4 + 3] = 0;
}

// 직접 찍은 포즈를 뒤에 이어 붙인다.
const base = Object.fromEntries(POSES.map((p, n) => {
  const buf = Buffer.alloc(OUT.w * OUT.h * 4);
  for (let y = 0; y < OUT.h; y++) sheet.data.copy(buf, y * OUT.w * 4, (y * sheet.w + n * OUT.w) * 4, (y * sheet.w + (n + 1) * OUT.w) * 4);
  return [p.name, buf];
}));
const all = { ...base };
for (const [name, frame] of Object.entries(extraPoses(base, OUT.w, OUT.h))) all[name] = frame.data;
Object.assign(all, runPoses(readPNG(at('assets/source/noir_run_sheet.png')), OUT.w, OUT.h, OUT.ax, OUT.ay));
const names = Object.keys(all);
const full = { w: OUT.w * names.length, h: OUT.h, data: Buffer.alloc(OUT.w * names.length * OUT.h * 4) };
names.forEach((name, n) => {
  for (let y = 0; y < OUT.h; y++) all[name].copy(full.data, (y * full.w + n * OUT.w) * 4, y * OUT.w * 4, (y + 1) * OUT.w * 4);
});

writePNG(at('assets/sprites/noir.png'), full);
console.log('assets/sprites/noir.png', full.w + 'x' + full.h, names.join(' '));
