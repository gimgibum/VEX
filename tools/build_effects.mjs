// 내보낸 이펙트(PNG 시트 + JSON)를 게임용 시트로 바꾼다. 두 곳의 형식이 같아서 한꺼번에 처리한다.
//   Leira PixelFX: "게임용 저장 (ZIP)" 으로 내보내 압축을 푼 폴더
//   pixelfx.io:    저장소에서 node tools/render.mjs melee/spin-slash --sheet 로 만든 records 폴더
// 사용법: node tools/build_effects.mjs <폴더> [폴더...]   (폴더에 없는 이펙트는 지금 시트를 그대로 둔다)
// 필요한 프레임만 고르고, 반투명은 디더링으로 바꾸고, 필요하면 게임 색으로 다시 칠한 뒤 빈 여백을 잘라 낸다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPNG, writePNG } from './png.mjs';

const roots = process.argv.slice(2);
if (!roots.length) { console.error('사용법: node tools/build_effects.mjs <내보낸 폴더 경로> [경로...]'); process.exit(1); }
const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));

const MOON = ['#1a1230', '#40366a', '#6a65a0', '#aeb2dc', '#e6e8ff', '#ffffff'];
const BLOOD = ['#240813', '#5a0f2a', '#a81c40', '#e63a5e', '#ffb3b8', '#ffffff'];
const EDGE = ['#2a0a18', '#7a1636', '#dc2a50', '#f3bccb', '#ffffff', '#ffffff']; // 캐릭터 시트의 베기와 같은 색: 흰 날, 붉은 꼬리
const REDMOON = ['#b01c3c', '#dc2a50', '#ff6a6a', '#ffb3b8', '#ffffff'];
// 기둥은 밝은 곳이 넓어서 단계를 잘게 나눠야 한가운데만 희게 남는다.
const COLUMN_RED = ['#240813', '#3d0c20', '#5a0f2a', '#7a1636', '#a81c40', '#c8244a', '#e63a5e', '#ff5f7a', '#ff93a2', '#ffe3e6'];
const COLUMN_VIOLET = ['#160d2b', '#251549', '#3b2170', '#4f2c96', '#6236b0', '#7440c4', '#8b55dc', '#a474f2', '#c4a0fa', '#f0e6ff'];
const SMOKE = ['#2c2148', '#443668', '#5c4d86', '#7a6ba6', '#a294c8'];

// from~to: 원본 프레임 범위, step: 건너뛰기, list: 프레임을 직접 고를 때, fps: 게임에서의 속도
// min: 이보다 옅은 빛 번짐은 버린다, gain: 어두운 원본의 밝기를 끌어올린다
const LIST = [
  { name: 'smoke', id: 'pfx-blasts/dym-cienia', from: 14, to: 104, step: 6, fps: 28, ramp: SMOKE, gain: 3.2 },
  // 여기부터 pixelfx.io
  { name: 'slash', id: 'melee/sword-slash', from: 1, to: 10, fps: 34, ramp: EDGE, min: 0.35 },
  { name: 'reap', id: 'melee/scythe-reap', list: [5, 6, 7, 8, 10, 12, 18, 23, 25, 27, 29, 31], fps: 44, ramp: EDGE, min: 0.35 },
  { name: 'spin', id: 'melee/spin-slash', from: 1, to: 15, fps: 40, ramp: EDGE, min: 0.35 },
  { name: 'claw', id: 'melee/claw-swipe', from: 1, to: 12, fps: 36, ramp: BLOOD, min: 0.35 },
  { name: 'thrust', id: 'melee/thrust', from: 1, to: 13, fps: 36, ramp: EDGE, min: 0.35 },
  { name: 'cleave', id: 'melee/heavy-cleave', from: 10, to: 23, fps: 34, ramp: BLOOD, min: 0.4 },
  { name: 'slam', id: 'impacts/ground-slam', from: 2, to: 38, step: 2, fps: 28, ramp: BLOOD, min: 0.4 },
  { name: 'ring', id: 'fire/fire-ring', from: 10, to: 50, step: 2, fps: 34, ramp: BLOOD, min: 0.4 },
  { name: 'hole', id: 'shadow/black-hole', from: 0, to: 46, step: 2, fps: 24, min: 0.35 },
  { name: 'moon', id: 'shadow/eclipse', from: 0, to: 58, step: 2, fps: 15, ramp: REDMOON, min: 0.45 },
  { name: 'pillar', id: 'fire/flame-pillar', list: [15, 17, 19, 21, 24, 28, 33, 40, 66, 70, 74, 80, 100, 118, 130], fps: 24, ramp: COLUMN_RED, min: 0.45 },
  { name: 'pillar2', id: 'fire/flame-pillar', list: [15, 17, 19, 21, 24, 28, 33, 40, 66, 70, 74, 80, 100, 118, 130], fps: 24, ramp: COLUMN_VIOLET, min: 0.45 },
  { name: 'blink', id: 'arcane/blink-out', from: 18, to: 32, fps: 32, min: 0.35 },
  { name: 'cross', id: 'melee/double-slash', from: 0, to: 21, fps: 34, ramp: EDGE, min: 0.35 },
  { name: 'hit', id: 'impacts/hit-spark', from: 0, to: 13, fps: 36, ramp: MOON, min: 0.35 },
  { name: 'crit', id: 'impacts/crit-hit', from: 0, to: 20, fps: 34, ramp: BLOOD, min: 0.35 },
  { name: 'land', id: 'impacts/heavy-landing', from: 0, to: 30, step: 2, fps: 30, ramp: SMOKE, gain: 1.6, min: 0.3 },
  { name: 'clock', id: 'arcane/time-stop', from: 4, to: 100, step: 4, fps: 26, min: 0.35 },
  { name: 'portal', id: 'spawn/spawn-portal', from: 0, to: 100, step: 4, fps: 28, ramp: BLOOD, min: 0.3 },
  { name: 'doom', id: 'shadow/dark-explosion', from: 0, to: 93, step: 3, fps: 32, ramp: BLOOD, min: 0.3 },
];

const exportsById = new Map();
roots.forEach(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.json')) {
      const j = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (j.meta?.pixelfx) exportsById.set(j.meta.pixelfx.id + '#' + [...exportsById.keys()].filter((k) => k.startsWith(j.meta.pixelfx.id + '#')).length, { dir, j });
    }
  }
});

// 색 변형으로 내보내도 id 는 기본 변형으로 적히므로, 실제 색을 보고 구분한다.
function find(id) {
  const [set, name] = id.split('/');
  const family = name.startsWith('seria-trzech') ? 'seria-trzech' : name;
  for (const [key, e] of exportsById) {
    if (!key.includes(family)) continue;
    const img = (e.img ??= readPNG(path.join(e.dir, e.j.meta.image)));
    if (family !== name) {
      let r = 0, b = 0;
      for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] > 200) { r += img.data[i]; b += img.data[i + 2]; }
      if ((set === 'pfx-blood') !== (r > b * 1.4)) continue;
    }
    return e;
  }
  return null;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const meta = {}, saved = fs.existsSync(at('js/effects.js')) ? new Function(fs.readFileSync(at('js/effects.js'), 'utf8') + 'return EFFECTS')() : {};
for (const fx of LIST) {
  const found = find(fx.id);
  if (!found) {
    if (!saved[fx.name]) throw new Error('내보낸 이펙트를 찾지 못했습니다: ' + fx.id);
    meta[fx.name] = saved[fx.name];
    continue;
  }
  const { j, img } = found, m = j.meta.pixelfx, [fw, fh] = m.frameSize;
  const ramp = fx.ramp?.map(hex), idx = fx.list ? [...fx.list] : [];
  if (!fx.list) for (let n = fx.from; n <= Math.min(fx.to, m.frames - 1); n += fx.step || 1) idx.push(n);
  let x0 = fw, y0 = fh, x1 = -1, y1 = -1;
  const frames = idx.map((n) => {
    const f = j.frames[n].frame, out = Buffer.alloc(fw * fh * 4);
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const i = ((f.y + y) * img.w + f.x + x) * 4, a = img.data[i + 3] / 255;
      if (a < (fx.min ?? 0.06) || a < BAYER[(y & 3) * 4 + (x & 3)] * 0.95) continue;
      let c = [img.data[i], img.data[i + 1], img.data[i + 2]];
      if (ramp) {
        const l = (c[0] * 0.35 + c[1] * 0.45 + c[2] * 0.2) / 255 * (fx.gain ?? 1);
        c = ramp[Math.min(ramp.length - 1, Math.floor(l * ramp.length))];
      }
      out.set([...c, 255], (y * fw + x) * 4);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return out;
  });
  const w = x1 - x0 + 1, h = y1 - y0 + 1, cols = Math.min(idx.length, Math.floor(2000 / w)), rows = Math.ceil(idx.length / cols);
  const sheet = { w: w * cols, h: h * rows, data: Buffer.alloc(w * cols * h * rows * 4) };
  frames.forEach((buf, k) => {
    for (let y = 0; y < h; y++) buf.copy(sheet.data, ((Math.floor(k / cols) * h + y) * sheet.w + (k % cols) * w) * 4, ((y0 + y) * fw + x0) * 4, ((y0 + y) * fw + x0 + w) * 4);
  });
  writePNG(at(`assets/effects/${fx.name}.png`), sheet);
  meta[fx.name] = { src: `assets/effects/${fx.name}.png`, w, h, ax: m.pivot[0] - x0, ay: m.pivot[1] - y0, cols, n: idx.length, fps: fx.fps };
  console.log(fx.name.padEnd(8), `${w}x${h}`, idx.length + '장', (fs.statSync(at(`assets/effects/${fx.name}.png`)).size / 1024).toFixed(0) + 'KB');
}
fs.writeFileSync(at('js/effects.js'), `'use strict';\n// tools/build_effects.mjs 가 만든 파일입니다. 원본과 라이선스: assets/effects/LICENSE-*.txt\nconst EFFECTS = ${JSON.stringify(meta, null, 2)};\n`);
