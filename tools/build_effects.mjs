// 이펙트 원본을 게임용 시트로 바꾼다.
//   node tools/build_effects.mjs <pixelfx 저장소 폴더>
// pixelfx.io 이펙트는 저장소(https://github.com/patch-gg/pixelfx 를 받은 폴더)의 render.mjs 로 필요한 것만 그려서 쓴다. 공격과 스킬의 기운은 여기가 아니라 tools/build_magic.mjs 가 만든다.
// 프레임을 고르고, 반투명은 디더링으로 바꾸고, 필요하면 게임 색으로 다시 칠하고, 방향이 있는 이펙트는 다섯 방향 프레임을 만든다.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readPNG, writePNG } from './png.mjs';

const args = process.argv.slice(2), repo = args.find((d) => fs.existsSync(path.join(d, 'tools/render.mjs')));
if (!repo) { console.error('사용법: node tools/build_effects.mjs <pixelfx 저장소 폴더>'); process.exit(1); }
const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));

const MOON = ['#1a1230', '#40366a', '#6a65a0', '#aeb2dc', '#e6e8ff', '#ffffff'];
const BLOOD = ['#240813', '#5a0f2a', '#a81c40', '#e63a5e', '#ffb3b8', '#ffffff'];
const SMOKE = ['#2c2148', '#443668', '#5c4d86', '#7a6ba6', '#a294c8'];
const RED = { palette: ['#1a0508', '#3d0c20', '#7a1636', '#a81c40', '#dc2a50', '#ff6a6a', '#ffb3b8', '#ffffff'] }; // 원본 색 대신 넘기는 붉은 색
const COMBO = { id: 'ui/combo-counter', from: 1, to: 42, step: 2, fps: 17, min: 0.4 };

// from~to: 원본 프레임 범위, step: 건너뛰기, list: 프레임을 직접 고를 때, fps: 게임에서의 속도
// min: 이보다 옅은 빛 번짐은 버린다, gain: 어두운 원본의 밝기를 끌어올린다, opts: 원본에 넘기는 설정(글자, 색)
// below: 바닥에서 이 높이까지만 쓴다, at: 기준점을 앞으로 옮길 거리
// turn: 방향이 있는 이펙트. 발밑에서 본 회전 중심이고, flat 은 원본이 이미 바닥에 누운 만큼의 세로 비율
const LIST = [
  // 맞은 자리, 땅, 등장
  { name: 'claw', id: 'melee/claw-swipe', from: 1, to: 12, fps: 36, ramp: BLOOD, min: 0.35, turn: [0, -20] },
  { name: 'hit', id: 'impacts/hit-spark', from: 0, to: 13, fps: 36, ramp: MOON, min: 0.35, turn: [0, -26] },
  { name: 'blunt', id: 'impacts/blunt-hit', from: 0, to: 14, fps: 36, ramp: BLOOD, min: 0.35, },
  { name: 'land', id: 'impacts/heavy-landing', from: 0, to: 30, step: 2, fps: 30, ramp: SMOKE, gain: 1.6, min: 0.3 },
  { name: 'clock', id: 'arcane/time-stop', from: 4, to: 100, step: 4, fps: 26, min: 0.35 },
  { name: 'portal', id: 'spawn/spawn-portal', from: 0, to: 100, step: 4, fps: 28, ramp: BLOOD, min: 0.3 },
  { name: 'doom', id: 'shadow/dark-explosion', from: 0, to: 93, step: 3, fps: 32, ramp: BLOOD, min: 0.3 },
  // 화면 UI
  { name: 'levelup', id: 'ui/level-up', from: 4, to: 92, step: 2, fps: 19, min: 0.4 },
  { name: 'critui', id: 'ui/crit-number', from: 0, to: 40, step: 2, fps: 22, min: 0.4, opts: { ...RED, text: '', label: 'CRIT' } }, // 숫자는 비워 두고 게임에서 실제 피해를 쓴다
  { name: 'combo10', ...COMBO, opts: { ...RED, count: 10 } }, { name: 'combo20', ...COMBO, opts: { ...RED, count: 20 } }, { name: 'combo30', ...COMBO, opts: { ...RED, count: 30 } },
  { name: 'combo50', ...COMBO, opts: { ...RED, count: 50 } }, { name: 'combo100', ...COMBO, opts: { ...RED, count: 100 } },
  { name: 'alert', id: 'ui/exclamation', from: 0, to: 38, fps: 46, min: 0.4, opts: RED },
  { name: 'stunned', id: 'status/stunned', from: 0, to: 58, step: 2, fps: 24, ramp: MOON, min: 0.4 },
  { name: 'revive', id: 'spawn/respawn-beam', list: [8, 10, 11, 12, 14, 16, 18, 47, 49, 51, 53, 56, 59, 62], fps: 16, min: 0.4, opts: RED },
  { name: 'wipe', id: 'transitions/slash-wipe', from: 0, to: 51, fps: 42, min: 0.5, opts: { palette: RED.palette, sparks: ['#ffffff', '#ffb3b8', '#ff6a6a', '#dc2a50'] } },
];

const readSheet = (dir) => {
  for (const e of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true, recursive: true }) : []) {
    if (!e.name.endsWith('.json')) continue;
    const from = e.parentPath ?? e.path, j = JSON.parse(fs.readFileSync(path.join(from, e.name), 'utf8'));
    if (j.meta?.pixelfx) return { j, img: readPNG(path.join(from, j.meta.image)) };
  }
};
function load(fx) {
  const out = path.join(repo, 'records', 'noir', fx.name);
  if (!fs.existsSync(out)) execFileSync('node', ['tools/render.mjs', fx.id, '--sheet', '--no-actor', '--out', out, ...(fx.opts ? ['--opts', JSON.stringify(fx.opts)] : [])], { cwd: repo });
  return readSheet(out);
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// 방향별 프레임. 화면은 바닥을 비스듬히 내려다보므로 돌린 뒤 세로로 눌러, 보이는 길이를 실제 닿는 거리에 맞춘다.
// 도트가 깨지지 않게 한 도트를 아홉 곳에서 살펴 가장 많은 색을 고른다.
const FACES = { S: 0, D: 45, F: 90, U: -45, B: -90 }, SQUASH = 0.72;
function turned(src, w, h, cx, cy, deg, flat) {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180), R = Math.ceil(Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy) / flat)) + 2;
  const out = new Uint32Array((R * 2) ** 2), px = new Uint32Array(src.buffer, src.byteOffset, w * h);
  for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) {
    const votes = new Map();
    for (let k = 0; k < 9; k++) {
      const X = x - R + (k % 3) / 3 + 1 / 6, Y = (y - R + ((k / 3) | 0) / 3 + 1 / 6) / SQUASH, u = Math.floor(cx + X * c + Y * s), v = Math.floor(cy + (-X * s + Y * c) * flat);
      const q = u >= 0 && v >= 0 && u < w && v < h ? px[v * w + u] : 0;
      votes.set(q, (votes.get(q) || 0) + (q ? 1.15 : 1)); // 가는 선이 끊기지 않게 그림 쪽에 조금 더 무게를 둔다
    }
    out[y * R * 2 + x] = [...votes].sort((a, b) => b[1] - a[1])[0][0];
  }
  return { data: Buffer.from(out.buffer), w: R * 2, h: R * 2, ax: R, ay: R };
}

const meta = {};
for (const fx of LIST) {
  const found = load(fx);
  if (!found) throw new Error('이펙트를 그리지 못했습니다: ' + fx.id);
  const { j, img } = found, m = j.meta.pixelfx, [px, py] = m.pivot, [fw, fh] = m.frameSize, ramp = fx.ramp?.map(hex), idx = fx.list ? [...fx.list] : [];
  if (!fx.list) for (let n = fx.from; n <= Math.min(fx.to, m.frames - 1); n += fx.step || 1) idx.push(n);
  const frames = idx.map((n) => {
    const f = j.frames[n].frame, out = Buffer.from(new ArrayBuffer(fw * fh * 4));
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      if (y < py - (fx.below ?? 999)) continue;
      const i = ((f.y + y) * img.w + f.x + x) * 4, a = img.data[i + 3] / 255;
      if (a < (fx.min ?? 0.06) || a < BAYER[(y & 3) * 4 + (x & 3)] * 0.95) continue;
      let c = [img.data[i], img.data[i + 1], img.data[i + 2]];
      if (ramp) c = ramp[Math.min(ramp.length - 1, Math.floor(((c[0] * 0.35 + c[1] * 0.45 + c[2] * 0.2) / 255) * (fx.gain ?? 1) * ramp.length))];
      out.set([...c, 255], (y * fw + x) * 4);
    }
    return { data: out, w: fw, h: fh };
  });
  // 방향마다 빈 여백을 잘라 한 덩어리로 놓고, 덩어리를 위아래로 쌓는다.
  const blocks = Object.entries(fx.turn ? FACES : { S: 0 }).map(([face, deg]) => {
    const cx = px + (fx.turn?.[0] ?? 0), cy = py + (fx.turn?.[1] ?? 0);
    const list = deg ? frames.map((f) => turned(f.data, fw, fh, cx, cy, deg, fx.flat ?? 1)) : frames, { w: W, h: H } = list[0];
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (const f of list) for (let i = 3; i < f.data.length; i += 4) if (f.data[i]) { const x = (i >> 2) % W, y = ((i >> 2) / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, cols = Math.min(idx.length, Math.floor(2000 / w));
    return { face, list, W, x0, y0, w, h, cols, rows: Math.ceil(idx.length / cols), ax: (deg ? list[0].ax - (fx.turn[0]) : px + (fx.at ?? 0)) - x0, ay: (deg ? list[0].ay - fx.turn[1] : py) - y0 };
  });
  const sheet = { w: Math.max(...blocks.map((b) => b.w * b.cols)), h: blocks.reduce((s, b) => s + b.h * b.rows, 0) };
  sheet.data = Buffer.alloc(sheet.w * sheet.h * 4);
  let top = 0;
  const faces = {};
  for (const b of blocks) {
    b.list.forEach((f, k) => { for (let y = 0; y < b.h; y++) f.data.copy(sheet.data, ((top + ((k / b.cols) | 0) * b.h + y) * sheet.w + (k % b.cols) * b.w) * 4, ((b.y0 + y) * b.W + b.x0) * 4, ((b.y0 + y) * b.W + b.x0 + b.w) * 4); });
    faces[b.face] = [top, b.w, b.h, b.ax, b.ay, b.cols];
    top += b.h * b.rows;
  }
  const src = `assets/effects/${fx.name}.png`;
  writePNG(at(src), sheet);
  meta[fx.name] = { src, n: idx.length, fps: fx.fps, faces };
  console.log(fx.name.padEnd(9), Object.values(faces).map((f) => f[1] + 'x' + f[2]).join(' '), idx.length + '장', (fs.statSync(at(src)).size / 1024).toFixed(0) + 'KB');
}
fs.writeFileSync(at('js/effects.js'), `'use strict';\n// tools/build_effects.mjs 가 만든 파일입니다. 원본과 라이선스: assets/effects/LICENSE-pixelfx.txt\n// n: 프레임 수, faces: 방향별 [시트에서의 y, 너비, 높이, 기준점 x, y, 한 줄에 놓인 수]\nconst EFFECTS = {\n${Object.entries(meta).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}\n};\n`);
