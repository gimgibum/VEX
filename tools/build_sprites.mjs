// 원본 시트에서 게임에 쓸 그림을 뽑는다.
//   node tools/build_sprites.mjs
// 캐릭터의 몸은 js/rig.js 가 관절로 움직여 그리고, 머리는 noir_motion_sheet.png 의 서기 그림에서 방향별로 하나씩 떼어 모든 동작에 똑같이 쓴다.
//   js/heads.js              방향별 머리
//   assets/sprites/noir.png  기술 칸 그림과 붉은 달. 자리는 js/sprites.js 에 있다
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readPNG, writePNG } from './png.mjs';
import { cut } from './cut.mjs';
import { lift, mirror, trim } from './lift.mjs';
import { PLACES } from './motion.mjs';

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
const MOTION = readPNG(at('assets/source/noir_motion_sheet.png'));
const shot = (name, o) => { const [x0, x1, y0, y1, x, y, ...without] = PLACES[name]; return lift(MOTION, { box: [x0, x1, y0, y1], foot: [x, y], without, ...o }); };

/* ---------- 머리: [그림, 목 가운데 x, 목 y, 줄마다 남길 [시작 줄, 왼쪽, 오른쪽]] ---------- */
const HEADS = {
  F: ['i12', 22, 27, [[0, 0, 99], [25, 14, 31], [29, 18, 28]]],
  D: ['i15', 29, 27, [[0, 0, 99], [25, 20, 42], [29, 29, 41]]],
  S: ['i25', 24, 27, [[0, 0, 99], [26, 17, 38], [28, 29, 37], [30, 99, 0]]],
  U: ['i27', 24, 25, [[0, 0, 99], [25, 14, 36], [27, 99, 0]], true],
  B: ['i23', 30, 26, [[0, 0, 99], [25, 20, 38], [28, 99, 0]]],
};
const colors = ['transparent'], heads = {};
for (const [face, [name, ax, ay, rows, flip]] of Object.entries(HEADS)) {
  let f = shot(name, { plain: true });
  for (let y = 0; y < f.h; y++) {
    const [, l, r] = y > 29 ? [0, 99, 0] : rows.filter((q) => q[0] <= y).pop();
    for (let x = 0; x < f.w; x++) if (x < l || x > r || f.data[(y * f.w + x) * 4 + 3] < 128) f.data[(y * f.w + x) * 4 + 3] = 0;
  }
  f = trim({ ...f, ax, ay, mask: null }); if (flip) f = mirror(f);
  const px = [];
  for (let i = 0; i < f.w * f.h; i++) {
    if (!f.data[i * 4 + 3]) { px.push(0); continue; }
    const c = '#' + [0, 1, 2].map((e) => Math.min(255, Math.round(f.data[i * 4 + e] / 12) * 12).toString(16).padStart(2, '0')).join('');
    let n = colors.indexOf(c); if (n < 0) n = colors.push(c) - 1;
    px.push(n);
  }
  heads[face] = { w: f.w, h: f.h, ax: f.ax, ay: f.ay, rows: Array.from({ length: f.h }, (_, y) => px.slice(y * f.w, (y + 1) * f.w).map((n) => n.toString(36).padStart(2, '0')).join('')) };
}
writeFileSync(at('js/heads.js'), `'use strict';\n// tools/build_sprites.mjs 가 만든 파일입니다. 모션 시트에서 떼어 낸 방향별 머리. px 는 두 글자(36진수)가 한 도트의 색 번호\nconst HEADS = {\n  colors: ${JSON.stringify(colors)},\n${Object.entries(heads).map(([k, h]) => `  ${k}: { w: ${h.w}, h: ${h.h}, ax: ${h.ax}, ay: ${h.ay}, px:\n${h.rows.map((r) => `    '${r}'`).join(' +\n')} },`).join('\n')}\n};\n`);

/* ---------- 기술 칸 그림과 붉은 달 ---------- */
const frames = {}, icon = (x, y, pitch) => cut(MOTION, { x, y, pitch, head: (x[0] + x[1]) / 2, fx: true });
frames.icon_attack = icon([780, 912], [365, 462], 2.7); frames.icon_skill1 = icon([600, 742], [236, 322], 2.7); frames.icon_skill2 = icon([626, 788], [712, 800], 2.7);
frames.icon_dodge = icon([60, 159], [238, 322], 2.3); frames.icon_ult = icon([240, 392], [834, 960], 3.7);
{ // 달은 아래쪽이 머리에 가려져 있어서, 가린 자리만 바로 위 무늬를 접어 이어 붙인다
  const [x0, x1, y0, y1] = PLACES.u2, R = [61, 50], cx = 321, cy = 889, w = R[0] * 2 + 1, h = R[1] * 2 + 1, data = Buffer.alloc(w * h * 4);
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
console.log(sheet.w + 'x' + sheet.h, Object.keys(frames).length + '장, 머리 색', colors.length);
