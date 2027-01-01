// 격투가의 모든 동작을 다섯 방향으로 찍어 한 장(assets/sprites/fighter.png)에 모은다. 왼쪽은 게임에서 뒤집는다.
//   node tools/build_fighter.mjs
// 몸은 fighter_body.mjs, 머리 그림은 fighter_heads.mjs, 동작은 fighter_moves.mjs 에 있다. 프레임 위치는 js/fighter.js 로 나온다.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writePNG } from './png.mjs';
import { shoot, REST } from './fighter_body.mjs';
import { MOVES } from './fighter_moves.mjs';

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
export const FACES = { S: 0, D: 45, F: 90, U: -45, B: -90 };
const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k), SNAP = ['eyes', 'lie', 'head'];
export function poseAt(m, t) {
  if (m.fn) return { ...REST, ...m.fn(t) };
  const ks = m.keys; let i = ks.findIndex((k) => k[0] > t); if (i < 0) i = ks.length - 1; i = Math.max(1, i);
  const [t0, a0] = ks[i - 1], [t1, b0] = ks[i], u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))), k = u * u * (3 - 2 * u), a = { ...REST, ...a0 }, b = { ...REST, ...b0 };
  return Object.fromEntries(Object.keys(REST).map((n) => [n, SNAP.includes(n) ? (k < 0.5 ? a[n] : b[n]) : mix(a[n], b[n], k)]));
}
export const poses = (m) => Array.from({ length: m.n }, (_, i) => poseAt(m, m.loop ? i / m.n : m.n > 1 ? i / (m.n - 1) : 0));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const frames = {}, count = {};
  for (const [name, m] of Object.entries(MOVES)) {
    count[name] = m.n;
    poses(m).forEach((p, i) => { for (const f of m.side ? ['S'] : Object.keys(FACES)) frames[name + f + i] = shoot(p, FACES[f]); });
  }
  // 프레임마다 게임에서 외곽선을 두를 자리를 1도트씩 남기고, 같은 그림은 한 번만 넣는다.
  const W = 2048, place = {}, seen = new Map();
  let x = 0, y = 0, rowH = 0;
  for (const [name, f] of Object.entries(frames).sort((a, b) => b[1].h - a[1].h)) {
    const key = f.w + ':' + f.data.toString('base64'), same = seen.get(key);
    if (same) { place[name] = [...place[same].slice(0, 4), f.ax + 1, f.ay + 1]; continue; }
    seen.set(key, name);
    if (x + f.w + 2 > W) { x = 0; y += rowH; rowH = 0; }
    place[name] = [x, y, f.w + 2, f.h + 2, f.ax + 1, f.ay + 1]; x += f.w + 2; rowH = Math.max(rowH, f.h + 2);
  }
  const H = y + rowH, data = Buffer.alloc(W * H * 4);
  for (const name of seen.values()) { const f = frames[name], [px, py] = place[name]; for (let j = 0; j < f.h; j++) f.data.copy(data, ((py + 1 + j) * W + px + 1) * 4, j * f.w * 4, (j + 1) * f.w * 4); }
  writePNG(at('assets/sprites/fighter.png'), { w: W, h: H, data });
  writeFileSync(at('js/fighter.js'), `'use strict';\n// tools/build_fighter.mjs 가 만든 파일입니다. 이름(동작, 방향, 번호): [x, y, 너비, 높이, 발밑 기준점 x, y]\nconst FIGHTER_FRAMES = ${JSON.stringify(count)};\nconst FIGHTER_SPRITES = {\n${Object.keys(frames).map((n) => `  ${n}: [${place[n].join(', ')}],`).join('\n')}\n};\n`);
  console.log(W + 'x' + H, Object.keys(frames).length + '프레임');
}
