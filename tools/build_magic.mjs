// 이펙트 그림(assets/source/noir_effect_sheet.png, 64x64 칸 16개)에서 기운만 떼어 js/magic.js 로 적는다. 캐릭터는 지우고 가려진 곳을 메운다.
//   node tools/build_magic.mjs
// 띠(strips): 휘거나 늘여서 방향에 맞춰 쓰는 그림. 가로가 꼬리에서 머리까지, 세로가 바깥에서 안쪽
// 판(boards): 세워서 쓰는 그림. ax, ay 는 바닥에 닿는 자리. 소용돌이(whirl): 가로가 각도, 세로가 중심에서의 거리(절반부터 끝까지)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readPNG } from './png.mjs';

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
const sheet = readPNG(at('assets/source/noir_effect_sheet.png')), CELL = 64;
const cell = (row, col) => (x, y) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= CELL || y >= CELL) return null; const i = ((row * CELL + y) * sheet.w + col * CELL + x) * 4; return sheet.data[i + 3] ? [sheet.data[i], sheet.data[i + 1], sheet.data[i + 2]] : null; };
const inside = (area, x, y) => { let c = false; for (let i = 0, j = area.length - 1; i < area.length; j = i++) { const [a, b] = area[i], [p, q] = area[j]; if (b > y !== q > y && x < ((p - a) * (y - b)) / (q - b) + a) c = !c; } return c; };
const lum = (c) => (c[0] * 0.4 + c[1] * 0.4 + c[2] * 0.2), warm = (c) => c[0] - c[1];
const along = (pts, t) => { // 꺾은선 위의 자리와 방향
  const len = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), all = len.reduce((a, b) => a + b); let d = t * all, i = 0; while (i < len.length - 1 && d > len[i]) d -= len[i++];
  const k = d / len[i], [a, b] = [pts[i], pts[i + 1]]; return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, nx: -(b[1] - a[1]) / len[i], ny: (b[0] - a[0]) / len[i] };
};
const grid = (w, h, fn) => ({ w, h, px: Array.from({ length: w * h }, (_, i) => fn(i % w, (i / w) | 0)) });
// 두 곡선 사이를 편다
const between = (get, outer, inner, w, h) => grid(w, h, (i, j) => { const a = along(outer, (i + 0.5) / w), b = along(inner, (i + 0.5) / w), k = (j + 0.5) / h; return get(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k); });
// 곡선을 따라 양옆 half 만큼 편다
const follow = (get, path, half, w, h) => grid(w, h, (i, j) => { const p = along(path, (i + 0.5) / w), q = ((j + 0.5) / h * 2 - 1) * half((i + 0.5) / w); return get(p.x + p.nx * q, p.y + p.ny * q); });
const board = (get, ax, ay) => ({ ...grid(CELL, CELL, (x, y) => get(x + 0.5, y + 0.5)), ax, ay });
// 캐릭터가 있던 자리를 위아래 기운으로 메운다
const healed = (get, hole) => (x, y) => {
  if (!inside(hole, x, y)) return get(x, y);
  let u = y, d = y; while (u > 0 && inside(hole, x, u)) u--; while (d < CELL && inside(hole, x, d)) d++;
  const top = get(x, u - 1), low = get(x, d + 1), k = (y - u) / (d - u), n = Math.sin(x * 12.9 + Math.floor(y / 3) * 78.2) * 0.22; return (k + n < 0.62 ? top : low) || (k > 0.5 ? low : null);
};

const slash = cell(0, 3), dash = cell(1, 0), ribbon = cell(1, 1), pierce = cell(1, 2), stab = cell(2, 0), erupt = cell(2, 1), vortex = cell(2, 2), aura = cell(2, 3), spear = cell(3, 0), dusk = cell(3, 1), cross = cell(3, 2), flame = cell(3, 3);
const glow = (get, min = 18, bright = 150) => (x, y) => { const c = get(x, y); return c && (warm(c) > min || lum(c) > bright) ? c : null; }; // 옷의 회색을 뺀 기운만
const bright = (c, k) => c && c.map((v) => Math.min(255, Math.round(v * k)));
// 보랏빛 불꽃: 몸이 가린 가운데는 한 가지 보라로 채우고 어두운 방에서도 보이게 조금 밝힌다
const purple = (x, y) => { const c = flame(x, y); return c && c[2] > c[1] + 22 && c[2] > c[0] * 0.92 && c[0] > 55 && c[0] < 135 ? c : null; };
const veil = (x, y) => {
  const body = y > 17 && y < 46 && x > 23 && x < 42, c = body ? null : purple(x, y); if (c) return bright(c, 1.35);
  let l = false, r = false; for (let a = x; a > 0; a--) l ||= !!purple(a, Math.min(y, 50)); for (let a = x; a < CELL; a++) r ||= !!purple(a, Math.min(y, 50));
  return l && r && (y < 50 || Math.abs(x - 32) < 20 - ((y - 50) / 10) ** 2 * 14) ? [66, 40, 78] : null;
};
// 연기: 위의 먹구름이 아래로 가늘어지며 말린다. 몸에 잘린 자리에는 보라 테두리를 두른다
const PLUME = [[12, 21], [15, 15], [19, 10.5], [34.5, 10.5], [35, 15.5], [41, 17.5], [50, 19], [51, 24], [45, 25.5], [39, 25.5], [34, 28], [30, 32], [25, 36.5], [19, 40.5], [15.5, 44], [18, 48], [15, 52], [8, 58], [3, 47], [3.5, 40], [10, 33], [17, 26.5], [21, 25.5], [20, 21]];
const puff = (x, y) => {
  if (!inside(PLUME, x, y)) return null; const c = dusk(x, y); if (!c) return null;
  if (lum(c) < 40 && [[1, 0], [-1, 0], [0, 1], [1, 1]].some(([a, b]) => !inside(PLUME, x + a, y + b) || !dusk(x + a, y + b))) return [86, 58, 100];
  return lum(c) < 16 ? [22, 14, 32] : c;
};
// 바닥에서 터지는 기운: 다리가 있던 자리를 검은 기운으로 메운다
const pop = (x, y) => { const top = 38.5 + Math.abs(Math.sin(x * 1.7)) * 3 + ((x - 34) / 14) ** 2 * 3; if (y < top) return Math.abs(x - 34) > 13 && y > 36 ? stab(x, y) : null; return x > 24 && x < 38 && y < 47 ? (y < top + 1.2 ? [70, 44, 84] : [8, 5, 14]) : stab(x, y); };

const out = {
  strips: {
    crescent: between(slash, [[1.5, 23.5], [4, 17], [8.5, 11.5], [14.5, 7.5], [22, 4.6], [30, 3.2], [40, 3.6], [47, 4.6], [54, 7.5], [58.8, 11.5], [59.9, 17], [57.8, 23], [53, 28.6], [47, 33.4], [40.5, 38]], [[9, 29], [10, 23], [14, 18], [19, 16], [25, 14.5], [31, 14], [37, 14], [41, 14.5], [43, 15.5], [44, 17], [44, 20], [42.5, 23], [40, 26], [38.5, 30], [38.6, 37]], 96, 20),
    ember: follow(glow(ribbon), [[36, 2.5], [30, 5.5], [24, 10.5], [20.5, 15], [19.5, 20], [22, 25], [28, 30.5], [34, 35.5], [42, 40.5], [50, 45.5], [56, 48.5], [62.5, 51.5]], () => 3.5, 80, 8),
    frost: follow(glow(ribbon, 40, 90), [[27, 60], [30, 57.5], [35, 53.2], [41, 49.4], [47, 45.8], [52, 42.4], [57, 38.4], [60.6, 34], [61.6, 30], [59, 26.5]], (t) => 2.5 + 2.6 * Math.sin(Math.PI * t), 64, 9),
    lance: follow(spear, [[38.5, 4.5], [42, 8.8], [45.5, 13.5], [49.5, 19.5], [52.5, 26], [54.2, 33], [54.2, 40], [55.5, 46], [57.5, 51]], (t) => 2 + 6.2 * Math.max(0, (t - 0.45) / 0.55) ** 1.1, 64, 16),
    pierce: grid(28, 23, (i, j) => { const x = i + 36.5, y = j + 23.5, c = pierce(x, y); if (!c || (x < 47 && y < 33)) return null; return lum(c) > 105 || (lum(c) < 14 && y > 31 && y < 40 && x > 40) ? c : null; }),
    dash: grid(28, 34, (i, j) => { const x = i + 4.5, y = j + 17.5, a = dash(x, y), b = pierce(x + 2, y); for (const c of [a, b]) if (c && (warm(c) > 13 || (lum(c) < 10 && x < 22)) && lum(c) < 130) return c; return null; }),
  },
  boards: {
    cross: board(cross, 32, 33),
    erupt: board(healed(erupt, [[24, 25], [28, 20], [31, 17.5], [41, 17.5], [46, 22], [46, 27], [42.5, 35], [37.5, 40], [38.5, 46], [42.5, 53], [40, 57], [35.5, 48.5], [28, 49], [24, 43], [20, 40], [21, 35], [25, 33]]), 32, 58),
    aura: board(healed(aura, [[34, 26.5], [41, 29], [45, 35], [43.5, 40], [45, 48], [47, 54], [40, 56.5], [28, 57], [22, 55], [20, 50], [20.5, 43], [24, 38], [25, 32], [29, 28]]), 33, 55),
    burst: board(pop, 34, 58),
    smoke: board(puff, 27, 58),
    flame: board(veil, 32, 60),
  },
  whirl: grid(160, 34, (i, j) => { const a = (i / 160) * Math.PI * 2; const r = 0.5 + (0.5 * (j + 0.5)) / 34, c = vortex(33 + Math.cos(a) * 31.5 * r, 31.2 + Math.sin(a) * 27.6 * r); return c || (r < 0.9 ? [4, 3, 8] : null); }),
};

// 색 정리(k-평균)
const curve = (v) => Math.pow(v / 255, 0.6) * 255, back = (v) => Math.round(Math.pow(v / 255, 1 / 0.6) * 255), gap = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const all = [...Object.values(out.strips), ...Object.values(out.boards), out.whirl], pts = all.flatMap((o) => o.px.filter(Boolean).map((c) => c.map(curve))), COUNT = 28;
let mid = [pts[0]]; const far = pts.map((p) => gap(p, pts[0]));
while (mid.length < COUNT) { let m = 0; for (let i = 1; i < pts.length; i++) if (far[i] > far[m]) m = i; mid.push(pts[m]); pts.forEach((p, i) => { far[i] = Math.min(far[i], gap(p, pts[m])); }); }
const near = (p) => { let b = 0, m = 1e9; mid.forEach((c, i) => { const d = gap(p, c); if (d < m) { m = d; b = i; } }); return b; };
for (let k = 0; k < 20; k++) { const sum = mid.map(() => [0, 0, 0, 0]); for (const p of pts) { const q = sum[near(p)]; q[0] += p[0]; q[1] += p[1]; q[2] += p[2]; q[3]++; } mid = mid.map((c, i) => (sum[i][3] ? sum[i].slice(0, 3).map((v) => v / sum[i][3]) : c)); }
mid.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
const code = (o) => ({ ...o, px: o.px.map((c) => (c ? near(c.map(curve)) + 1 : 0).toString(36)).join('') });
const map = (o) => Object.entries(o).map(([k, v]) => `    ${k}: ${JSON.stringify(code(v))}`).join(',\n');
const hex = mid.map((c) => '#' + c.map((v) => back(v).toString(16).padStart(2, '0')).join(''));
writeFileSync(at('js/magic.js'), `'use strict';\n// tools/build_magic.mjs 가 만든 파일입니다. 보내준 이펙트 그림에서 떼어 낸 기운. px 는 한 글자(36진수)가 한 도트의 색 번호, 0 은 빈칸\nconst MAGIC = {\n  colors: ${JSON.stringify(hex)},\n  strips: {\n${map(out.strips)},\n  },\n  boards: {\n${map(out.boards)},\n  },\n  whirl: ${JSON.stringify(code(out.whirl))},\n};\n`);
console.log('색', hex.length, all.map((o) => o.w + 'x' + o.h).join(' '));
