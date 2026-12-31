// 기술 칸 그림과 붉은 달을 뽑아 assets/sprites/noir.png 를 만든다. 자리는 js/sprites.js 에 적는다.
//   node tools/build_sprites.mjs
// 캐릭터는 tools/build_body.mjs, 공격과 스킬의 기운은 tools/build_magic.mjs 가 만든다.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readPNG, writePNG } from './png.mjs';

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
const frames = {};

// 기술 칸: 이펙트 그림(64x64 칸 16개)의 한 칸을 42x30 으로 줄여 쓴다. [줄, 칸, 위에서 자를 줄]
const EFFECT = readPNG(at('assets/source/noir_effect_sheet.png'));
const ICONS = { attack: [0, 3, 3], skill1: [1, 2, 13], skill2: [2, 2, 9], ult: [2, 1, 18], dodge: [1, 0, 12] };
for (const [name, [row, col, top]] of Object.entries(ICONS)) {
  const w = 42, h = 30, k = 64 / w, data = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // 줄인 한 도트에 들어오는 도트 가운데 가장 눈에 띄는 것을 고른다
    let best = null, score = -1, empty = 0;
    for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++) {
      const X = Math.floor((x + (u + 0.5) / 3) * k), Y = top + Math.floor((y + (v + 0.5) / 3) * k), i = ((row * 64 + Y) * EFFECT.w + col * 64 + X) * 4;
      if (Y > 63 || !EFFECT.data[i + 3]) { empty++; continue; }
      const s = EFFECT.data[i] * 0.5 + EFFECT.data[i + 1] * 0.4 + EFFECT.data[i + 2] * 0.1 + (u === 1 && v === 1 ? 24 : 0); if (s > score) { score = s; best = i; }
    }
    if (best !== null && empty < 6) data.set([0, 1, 2].map((e) => Math.round(255 * (EFFECT.data[best + e] / 255) ** 0.8)).concat(255), (y * w + x) * 4); // 칸이 작아서 어두운 색이 뭉개지지 않게 조금 밝힌다
  }
  frames['icon_' + name] = { w, h, data, ax: w >> 1, ay: h };
}

{ // 붉은 달은 모션 시트에서 가져온다. 아래쪽이 머리에 가려져 있어서, 가린 자리만 바로 위 무늬를 접어 이어 붙인다
  const MOTION = readPNG(at('assets/source/noir_motion_sheet.png')), [x0, x1, y0, y1] = [211, 394, 832, 1010], R = [61, 50], cx = 321, cy = 889, w = R[0] * 2 + 1, h = R[1] * 2 + 1, data = Buffer.alloc(w * h * 4);
  const read = (x, y) => { const i = (y * MOTION.w + x) * 4; return [MOTION.data[i], MOTION.data[i + 1], MOTION.data[i + 2]]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x - R[0]) / R[0], v = (y - R[1]) / R[1]; if (u * u + v * v > 1) continue;
    const X = cx - R[0] + x, Y = cy - R[1] + y, hidden = Y > 917 && X > 286 && X < 360;
    const c = X < x0 || X >= x1 || Y < y0 || Y >= y1 ? [0, 0, 0] : hidden ? read(X, 917 * 2 - Y) : read(X, Y);
    data.set([Math.max(c[0], 14), Math.max(c[1], 5), Math.max(c[2], 12), 255], (y * w + x) * 4);
  }
  frames.moon = { w, h, data, ax: R[0], ay: R[1] };
}

const W = 256, place = {};
let x = 0, y = 0, rowH = 0;
for (const [n, f] of Object.entries(frames)) {
  if (x + f.w + 2 > W) { x = 0; y += rowH; rowH = 0; }
  place[n] = [x + 1, y + 1, f.w, f.h, f.ax, f.ay]; x += f.w + 2; rowH = Math.max(rowH, f.h + 2);
}
const sheet = { w: W, h: y + rowH, data: Buffer.alloc(W * (y + rowH) * 4) };
for (const [n, f] of Object.entries(frames)) for (let j = 0; j < f.h; j++) f.data.copy(sheet.data, ((place[n][1] + j) * W + place[n][0]) * 4, j * f.w * 4, (j + 1) * f.w * 4);
writePNG(at('assets/sprites/noir.png'), sheet);
writeFileSync(at('js/sprites.js'), `'use strict';\n// tools/build_sprites.mjs 가 만든 파일입니다. 이름: [x, y, 너비, 높이, 기준점 x, y]\nconst SPRITES = {\n${Object.entries(place).map(([n, p]) => `  ${n}: [${p.join(', ')}],`).join('\n')}\n};\n`);
console.log(sheet.w + 'x' + sheet.h, Object.keys(frames).length + '장');
