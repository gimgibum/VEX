// 기술 칸 그림을 만든다: node tools/build_icons.mjs
// 캐릭터 시트와 이펙트 시트에서 한 장면씩 골라 42x30 도트 한 칸에 모은다. 줄은 캐릭터, 칸은 공격, 스킬 1, 스킬 2, 스킬 3, 궁극기, 회피 차례다.
import { readFileSync } from 'node:fs';
import { readPNG, writePNG } from './png.mjs';

const root = new URL('..', import.meta.url), at = (p) => new URL(p, root), W = 42, H = 30;
const load = (file, name) => new Function(readFileSync(at(file), 'utf8') + ';return ' + name)();
const CAST = load('js/cast.js', 'CAST'), EFFECTS = load('js/effects.js', 'EFFECTS'), cache = new Map();
const png = (p) => { if (!cache.has(p)) cache.set(p, readPNG(at(p))); return cache.get(p); };

// fx: [이펙트, 프레임, 줄이는 배수, 칸에서 가운데가 올 자리 x, y, 방향]   man: [동작, 방향, 프레임, 발밑이 올 자리 x, y]
const fx = (name, n, k = 2, x = 21, y = 15, face = 'S') => ({ fx: name, n, k, x, y, face });
const man = (anim, n, x = 10, y = 53, dir = 0) => ({ man: anim, n, x, y, dir });
const dodge = [fx('smoke', 5, 1, 3, 22), man('dash', 1, 25, 41)];
// 시트에 없는 그림은 여기서 바로 찍는다. draw(dot) 에서 dot(x, y, 0xrrggbb)
const art = (draw) => ({ draw });
// 가운데가 굵고 양 끝이 뾰족한 칼금. bow: 휘는 정도
const cut = (x0, y0, x1, y1, w, edge, core = 0xffffff, bow = 0) => art((dot) => {
  const len = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  for (const [grow, c] of [[1, edge], [0, core]]) for (let i = 0; i <= len * 2; i++) { const t = i / len / 2, r = Math.sin(t * Math.PI) * w * 0.5 + grow * (Math.sin(t * Math.PI) > 0.1 ? 1 : 0), b = Math.sin(t * Math.PI) * bow, x = x0 + (x1 - x0) * t + nx * b, y = y0 + (y1 - y0) * t + ny * b; if (!grow && r < 0.25) continue; for (let j = -Math.ceil(r); j <= Math.ceil(r); j++) for (let k = -Math.ceil(r); k <= Math.ceil(r); k++) if (j * j + k * k <= r * r + 0.3) dot(Math.round(x + k), Math.round(y + j), c); }
});
const SUIT = { spade: [8, 28, 62, 127, 107, 8, 28], heart: [54, 127, 127, 62, 28, 8, 0], diamond: [8, 28, 62, 127, 62, 28, 8], club: [28, 28, 107, 127, 107, 8, 28] };
const card = (kind, cx, cy, w = 11, h = 15) => art((dot) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ex = Math.min(x, w - 1 - x), ey = Math.min(y, h - 1 - y), u = x - (w >> 1) + 3, v = y - (h >> 1) + 3; if (ex + ey < 1) continue; dot(cx - (w >> 1) + x, cy - (h >> 1) + y, !ex || !ey ? 0x3a1a30 : u >= 0 && u < 7 && v >= 0 && v < 7 && (SUIT[kind][v] >> u) & 1 ? (kind === 'heart' || kind === 'diamond' ? 0xe0305c : 0x3a2a4e) : 0xfffaf2); } });
// 카드 병정. 게임에서 그리는 함수를 그대로 가져다 창을 겨눈 옆모습을 찍는다
const soldierDot = (() => { const s = readFileSync(at('js/char_alice.js'), 'utf8').replace(/\r/g, ''), pick = (a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a))); return new Function(pick('const SUITS =', '\n') + pick('const SUIT_DOTS =', '\n') + pick('function soldierDot', '\nfunction callSquad') + ';return soldierDot')(); })();
const soldier = (kind, cx, feet, reach) => art((dot) => {
  const at = (x, y) => soldierDot(kind, 'S', 0, x - cx, y - feet), hex = (c) => parseInt(c.slice(1), 16);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = at(x, y); if (c) dot(x, y, hex(c)); else if (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1)) dot(x, y, 0x3a1a30); }
  const y = feet - 21, tip = cx + 16 + reach; for (let x = cx - 8; x < tip; x++) for (const [j, c] of [[-1, 0x3a1a30], [0, 0xffe9b0], [1, 0xd9a24a], [2, 0x3a1a30]]) dot(x, y + j, c);
  for (let j = -4; j <= 5; j++) for (let i = -1; i < 9; i++) { const r = Math.abs(j - 0.5) * 1.5 + Math.abs(i - 3) * (i < 3 ? 1.4 : 0.8); if (r < 5.6) dot(tip + i, y + j, r < 4 ? (j < 1 ? 0xffffff : 0xffc2da) : 0x3a1a30); }
  for (let j = -2; j < 4; j++) for (let i = 0; i < 6; i++) dot(cx + 3 + i, y + j, j === -2 || j === 3 || i === 0 || i === 5 ? 0x3a1a30 : j < 0 ? 0xffc2da : 0x8a6a86);
});
const petals = (...at) => art((dot) => { for (const [x, y, n] of at) ['.##..', '####.', '.####', '..##.'].forEach((r, j) => [...r].forEach((c, i) => c === '#' && dot(x + (n & 1 ? 4 - i : i), y + (n & 2 ? 3 - j : j), j < 2 ? 0xffd6ee : n & 1 ? 0xe97fc0 : 0xf7a6d6))); });
// 얼음 결정. 위는 길고 아래는 짧게 뾰족하다
const gem = (cx, cy, h = 9, w = 3.4) => art((dot) => { const wide = (y) => (y < -h * 0.25 ? (w * (y + h)) / (h * 0.75) : y > h * 0.45 ? (w * (h * 0.95 - y)) / (h * 0.5) : w); for (const e of [1, 0]) for (let y = -h - e; y <= h + e; y++) for (let x = -5; x <= 5; x++) { const r = Math.max(wide(y), e ? Math.max(wide(y - 1), wide(y + 1)) + 1 : 0); if (r < 0.4 || Math.abs(x) > r) continue; dot(cx + x, cy + y, e ? 0x14305e : x < -r * 0.3 ? 0xdff6ff : x < r * 0.35 ? 0xa8e2fb : 0x3c94e4); } });
const halo = (cx, cy, rx, ry) => art((dot) => { for (let a = 0; a < 90; a++) { const t = (a / 90) * Math.PI * 2; dot(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry, 0x88d0ff); dot(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry + 1, 0x2a5f9a); } });
const beam = (x0, y) => art((dot) => { for (let x = x0; x < W; x++) for (let j = -7; j <= 7; j++) { const q = Math.abs(j) + Math.sin(x * 0.7) * 0.7, r = Math.min(1, (x - x0) / 8); if (q < 7 * r) dot(x, y + j, q < 2 * r ? 0xffffff : q < 4 * r ? 0xffc4fa : q < 5.5 * r ? 0xff62f0 : 0x8a1fd0); } for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i, j); if (d < 8) dot(x0 + i, y + j, d < 4 ? 0xffffff : d < 6 ? 0xffc4fa : 0xff62f0); } });
const scythe = (cx, cy, turn) => art((dot) => { const c = Math.cos(turn), s = Math.sin(turn); for (const edge of [1, 0]) for (let Y = -20; Y <= 20; Y++) for (let X = -22; X <= 22; X++) { const u = X * c + Y * s, v = -X * s + Y * c, g = edge * 1.2, out = Math.hypot(u + 3, v + 5), hole = Math.hypot(u + 4.5, v - 1); const blade = v < 3 + g && u < 9 && out < 17 + g && hole > 15.5 - g, staff = Math.abs(u - 9) < 1.6 + g && v > -16 - g && v < 20; if (!blade && !staff) continue; dot(cx + X, cy + Y, edge ? 0x14240e : blade ? (out > 15 ? 0xfdfff2 : out > 13 ? 0xd8fa94 : 0x8adf4a) : 0xa8885a); } });
// 쇠사슬. 넓은 고리와 옆에서 본 고리가 번갈아 이어진다. pts: 지나는 점들
const chain = (...pts) => art((dot) => {
  const walk = []; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4); for (let k = 0; k < n; k++) walk.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]); }
  const links = []; for (let i = 0, k = 0; i + 1 < walk.length; i += 14, k++) { const a = walk[i], b = walk[Math.min(walk.length - 1, i + 4)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; links.push([a[0], a[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l, k & 1]); }
  for (const e of [1, 0]) for (const side of [1, 0]) for (const [cx, cy, ux, uy, flat] of links) if (flat === side) for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { // 넓은 고리는 가운데가 뚫려 있다
    const px = Math.round(cx) + x, py = Math.round(cy) + y, u = Math.abs((px - cx) * ux + (py - cy) * uy), v = (py - cy) * ux - (px - cx) * uy, d = flat ? Math.hypot(Math.max(0, u - 1.7), v) : Math.hypot(Math.max(0, u - 1), v);
    if (d > (flat ? 0.7 : 2.1) + e) continue; dot(px, py, e || (!flat && d < 0.8) ? 0x150b34 : v < -0.4 ? 0xf2f0ff : flat ? 0xa9a4cc : v > 1 ? 0x7d76a8 : 0xc9c5e6); }
});
const floor = (y0, y1) => art((dot) => { for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) if ((y - y0 > 1 && y1 - y > 2) || (x + y) & 1) dot(x, y, (x + y * 2) % 15 < 2 ? 0xffffff : (x + y * 2) % 15 < 6 ? 0xa9dcf7 : 0x78bfe8); });
// 허공에 열린 균열
const gate = (cx, cy, rx, ry) => art((dot) => { for (let y = -ry - 3; y <= ry + 3; y++) for (let x = -rx - 3; x <= rx + 3; x++) { const d = Math.hypot(x / rx, y / ry); if (d < 1.5) dot(cx + x, cy + y, d < 0.8 ? 0x0b0520 : d < 1.02 ? 0xf0e6ff : d < 1.25 ? 0xa274ff : 0x3a1e8a); } });
// 사슬 끝의 칼날. turn 향한 각도, n 길이, hook 뒤로 꺾인 미늘
const barb = (cx, cy, turn, n, hook = false) => art((dot) => { const c = Math.cos(turn), q = Math.sin(turn), at = (x, y) => { const u = (x * c + y * q) / n, v = (-x * q + y * c) / n; if (u > -0.6 && u < 0.7 && Math.abs(v) < (u < -0.1 ? 0.14 + (u + 0.6) * 0.34 : (0.7 - u) * 0.39)) return v < -0.02 ? 0xffffff : v < 0.08 ? 0xc9c0ec : 0x8d7fc4; if (hook) { const w = Math.abs(v), k = 0.18 - u; if (k > 0 && k < 0.95 && w > k * 0.55 - 0.02 && w < k * 0.55 + 0.17 * (1 - k * 0.8)) return v < 0 ? 0xf0e6ff : 0xa89ad6; } return 0; };
  for (const e of [1, 0]) for (let y = -n - 2; y <= n + 2; y++) for (let x = -n - 2; x <= n + 2; x++) { const col = at(x, y); if (col && !e) dot(cx + x, cy + y, col); else if (e && (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1))) dot(cx + x, cy + y, 0x150b34); } });
// 가시 철구
const mace = (cx, cy, R) => art((dot) => { for (const e of [1, 0]) for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2, c = Math.cos(a), q = Math.sin(a); for (let d = R * 0.7; d <= R + 5.5; d += 0.5) { const w = (1 - (d - R * 0.7) / (R * 0.3 + 5.5)) * 2.6 + e; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, y) <= w) dot(Math.round(cx + c * d + x), Math.round(cy + q * d + y), e ? 0x150b34 : q < -0.2 ? 0xffffff : q < 0.5 ? 0xc9c0ec : 0x8d7fc4); } }
  for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) { const d = Math.hypot(x, y); if (d > R + 1) continue; const l = Math.sqrt(Math.max(0, 1 - (d / R) ** 2)) * 0.55 - (y / R) * 0.6 - (x / R) * 0.3; dot(cx + x, cy + y, d > R ? 0x150b34 : Math.abs(Math.sin(x * 0.7 + y * 0.45)) < 0.2 ? 0xa274ff : l > 0.78 ? 0xa89ad6 : l > 0.3 ? 0x6a5aa0 : l > -0.2 ? 0x40346c : 0x2a2050); }
  for (const [x, y] of [[-2, -2], [4, 1], [-1, 5]]) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) < 3) dot(cx + x + i, cy + y + j, Math.abs(i) + Math.abs(j) > 1 ? 0x150b34 : 0xf0e6ff); });
// 뽑혀 나온 혼
const wisp = (cx, cy) => art((dot) => { const at = (x, y) => { const r = y < 0 ? 8 * Math.sqrt(Math.max(0, 1 - (y / 9) ** 2)) : 8 - y * 0.62, sway = Math.sin(y * 0.5) * Math.max(0, y) * 0.16; if (y < -9 || y > 12 || Math.abs(x - sway) > r) return 0; if (Math.hypot((x + 3) / 1.6, (y + 2) / 2.4) < 1 || Math.hypot((x - 3) / 1.6, (y + 2) / 2.4) < 1) return 0x2a1170; if (Math.hypot(x / 1.6, (y - 3.4) / 2) < 1) return 0x2a1170; const k = Math.abs(x - sway) / r; return k > 0.8 ? 0x8a58f6 : k > 0.55 || y > 6 ? 0xcdb0ff : 0xf7f2ff; };
  for (const e of [1, 0]) for (let y = -12; y <= 14; y++) for (let x = -12; x <= 12; x++) { const c = at(x, y); if (c && !e) dot(cx + x, cy + y, c); else if (e && !c && (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1))) dot(cx + x, cy + y, 0x6d3cea); } });
// 비스듬히 날아가는 로켓. turn: 머리가 향한 각도, n: 몸통 길이의 반, h: 몸통 굵기의 반
const rocket = (cx, cy, turn, n = 13, h = 5) => art((dot) => {
  const c = Math.cos(turn), s = Math.sin(turn), at = (x, y) => { const u = (x * c + y * s) / n, v = (-x * s + y * c) / h, w = Math.abs(v);
    if (u > 0.5 && u < 1.15) return w < Math.sqrt(1 - ((u - 0.5) / 0.65) ** 2) ? (v < -0.3 ? 0xffc4fa : v < 0.35 ? 0xff62f0 : 0xb82ce4) : 0;
    if (u > -0.85 && u <= 0.5 && w < 1) return u > 0.36 || u < -0.7 ? 0x3b2170 : u > 0 && u < 0.2 ? 0x7fdcff : v < -0.4 ? 0xffffff : v < 0.35 ? 0xdcd5ee : 0x8d83b8;
    if (u > -1.05 && u < -0.4 && w < 2.1 && w - 1 < (-0.4 - u) * 3) return v < 0 ? 0xff62f0 : 0x8a1fd0; return 0; };
  for (let i = 0; i < 90; i++) { const k = i / 90, d = n * (0.95 + k * 1.5), r = 6 * (1 - k) ** 0.7; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const q = Math.hypot(x, y); if (q < r) dot(cx - c * d + x, cy - s * d + y, q > r * 0.72 ? 0x8a1fd0 : q > r * 0.45 ? 0xff62f0 : 0xffe6fd); } }
  for (const e of [1, 0]) for (let y = -24; y <= 24; y++) for (let x = -24; x <= 24; x++) { if (e) { if (!at(x, y) && (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1))) dot(cx + x, cy + y, 0x1a0a30); } else if (at(x, y)) dot(cx + x, cy + y, at(x, y)); }
});
const night = art((dot) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dot(x, y, y > 24 - x * 0.42 ? 0x3a0a18 : 0x0b0812); });
const rift = art((dot) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x - 21) / 17, (y - 15) / 11); if (d < 1) dot(x, y, d > 0.88 ? 0xff3c3c : (x + y * 2) % 3 ? 0x4a0a16 : 0x8c1420); } }); // 벤 공간
// 여섯 모난 현무암 기둥. h: 바닥 위로 솟은 높이
const basalt = (cx, feet, h, R = 7, heat = 1) => art((dot) => { const k = 0.58, q0 = R * 0.866 * k, rim = (x) => Math.min(R * 0.866, (R - Math.abs(x)) * 1.732) * k, VEIN = heat > 1 ? 0xffe08a : 0xff8a2a;
  for (const e of [1, 0]) for (let x = -R - e; x <= R + e; x++) { const q = rim(Math.max(-R, Math.min(R, x))); for (let y = Math.floor(-h - q - e); y <= q + e; y++) { if (e) { dot(cx + x, feet + y, 0x131119); continue; } const d = y + h - q, f = x < -R / 2 ? 0 : x < R / 2 ? 1 : 2; if (y > q) continue;
    dot(cx + x, feet + y, y < -h + q ? (y < -h - q + 1.2 ? 0xd6d4e0 : 0x9a98a6) : Math.abs(x - Math.sin(d * 0.4 + cx) * R * 0.4) < 0.7 && Math.sin(d * 0.3 + cx) > -0.3 ? VEIN : Math.abs(Math.abs(x) - R / 2) < 0.6 ? 0x2c2a35 : [0x55535f, 0x62606e, 0x3a3844][f]); } } });
// 쓰러지는 돌기둥. (x0, y0) 밑동에서 (x1, y1) 꼭대기까지, w: 굵기의 반
const pillar = (x0, y0, x1, y1, w) => art((dot) => { const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, at = (x, y) => { const a = (x - x0) * ux + (y - y0) * uy, c = (y - y0) * ux - (x - x0) * uy, top = L + (Math.abs(c + 1) < w * 0.5 ? 3 : 0) - Math.abs(c) * 0.4; if (Math.abs(c) > w || a < 0 || a > top) return 0;
    return a > top - 2 ? 0xbab8c6 : Math.abs(c - Math.sin(a * 0.35) * w * 0.35) < 0.7 && Math.sin(a * 0.28 + 1) > -0.4 ? 0xff8a2a : Math.abs(Math.abs(c) - w * 0.45) < 0.5 || (a % 11 < 1 && c < w * 0.4) ? 0x2c2a35 : c < -w * 0.45 ? 0x9a98a6 : c < w * 0.45 ? 0x6c6a78 : 0x3f3d49; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = at(x, y); if (c) dot(x, y, c); else if (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1)) dot(x, y, 0x131119); } });
// 오른쪽으로 말리는 꽃잎 파도
const surge = art((dot) => { const PINK = [0x7d2b78, 0xb94a9c, 0xe678ba, 0xf8a8d4, 0xffd3ea, 0xffffff], at = (x, y) => { const top = x <= 25 ? 29 - 26 * Math.sin((Math.PI / 2) * (x / 25)) ** 1.7 : 3 + ((x - 25) / 13) ** 2 * 12, hole = ((x - 38) / 9.5) ** 2 + ((y - 23) / 12) ** 2; if (x > 38.5 || y < top || hole < 1) return 0; const d = Math.min(y - top, (38.5 - x) * 0.9), s = Math.sin(x * 0.9 - y * 0.55) * 0.8; return PINK[Math.max(0, Math.min(5, Math.round(hole < 1.35 ? 0.6 + s * 0.5 : 5.2 - d * 0.28 + s)))]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = at(x, y); if (c) dot(x, y, c); else if (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1)) dot(x, y, 0x3c1040); } });
// 달빛 늑대. 게임에서 그리는 함수를 그대로 가져다 옆에서 본 모습을 찍는다. draw(m, 늑대 함수들), turn: 앞이 향한 각도, k: 크기
const wolf = (cx, cy, k, turn, draw) => art((dot) => {
  const s = readFileSync(at('js/char_fang.js'), 'utf8').replace(/\r/g, ''), code = s.slice(s.indexOf('/* 달빛으로 된 늑대'), s.indexOf('/* 늑대 떼.')), cp = 0.92, sp = 0.39, near = new Map();
  const Cam = { cp, sp, toWorld: (x, y) => ({ x, y }), toView: (v) => v, raw: (x, y, z) => ({ x: cx + x * k, y: cy + (y * sp - z * cp) * k, d: -(y * cp + z * sp) }) };
  const paintMesh = (g, tris, shade, ink) => {
    for (const [a, b, c, data] of tris) { const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (Math.abs(area) < 0.001) continue;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((x + 0.5 - a.x) * (c.y - a.y) - (y + 0.5 - a.y) * (c.x - a.x)) / area, j = ((b.x - a.x) * (y + 0.5 - a.y) - (b.y - a.y) * (x + 0.5 - a.x)) / area; if (i < 0 || j < 0 || i + j > 1) continue; const at = (n) => a[n] + (b[n] - a[n]) * i + (c[n] - a[n]) * j, d = at('d'), e = near.get(y * W + x); if (e && e[0] <= d) continue; const q = shade(Math.floor(at('u')), Math.floor(at('v')), data, x, y, at('k')); if (q) near.set(y * W + x, [d, q]); } }
    const put = (x, y, q) => dot(x, y, ((q & 255) << 16) | (q & 0xff00) | ((q >> 16) & 255)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = near.get(y * W + x); if (e) put(x, y, e[1]); else if (near.has(y * W + x + 1) || near.has(y * W + x - 1) || near.has((y + 1) * W + x) || near.has((y - 1) * W + x)) put(x, y, ink); }
  };
  const tool = { Cam, paintMesh, TAU: Math.PI * 2, clamp: (v, a, b) => Math.max(a, Math.min(b, v)), lerp: (a, b, t) => a + (b - a) * t, BAYER: [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16), abgr: (h) => { const v = parseInt(h.slice(1), 16); return (0xff000000 | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0; } };
  const c = Math.cos(turn), q = Math.sin(turn), [beast, body, head] = new Function(...Object.keys(tool), code + ';return [beast, wolfBody, wolfHead]')(...Object.values(tool)); beast(null, { o: [0, 0, 0], floor: -999, F: [c, 0, q], S: [0, 1, 0], U: [-q, 0, c], glow: 0.5 }, (m) => draw(m, body, head));
});
// 바위. 비스듬히 빛을 받는 모난 덩이
const rock = (cx, cy, R) => art((dot) => { const P = [[0, 0, 1], [0.8, 0.1, 0.6], [-0.7, 0.4, 0.6], [0.1, 0.85, 0.5], [-0.2, -0.85, 0.5], [0.65, -0.65, 0.4], [-0.8, -0.4, 0.45], [0.3, -0.25, 0.92], [-0.35, 0.2, 0.9]].map((v) => { const l = Math.hypot(...v); return v.map((q) => q / l); });
  for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) { const a = Math.atan2(y, x), r = R + Math.sin(a * 3 + 1) * 0.9, d = Math.hypot(x, y); if (d > r + 1) continue; if (d > r) { dot(cx + x, cy + y, 0x131119); continue; } const z = Math.sqrt(Math.max(0, 1 - (d / r) ** 2)), s = P.map((p, i) => [(p[0] * x) / r + (p[1] * y) / r + p[2] * z, i]).sort((p, q) => q[0] - p[0]), n = P[s[0][1]], l = -n[0] * 0.5 - n[1] * 0.72 + n[2] * 0.48;
    dot(cx + x, cy + y, s[0][0] - s[1][0] < 0.035 ? ((s[0][1] + s[1][1]) % 5 === 1 ? 0xff8a2a : 0x25232d) : l > 0.7 ? 0xbab8c6 : l > 0.4 ? 0x82808e : l > 0.05 ? 0x62606e : 0x464451); } });
// 갈라진 틈으로 용암이 비치는 돌 심장
const lavaHeart = (cx, cy) => art((dot) => { const W = [5, 8, 10, 11, 12, 13, 13, 13, 13, 13, 12, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], top = (x) => (Math.abs(x) < 1.5 ? 4 : Math.abs(x) < 3 ? 2 : 0), inside = (x, y) => y >= 0 && y < W.length && Math.abs(x) <= W[y] && y >= top(x) && !(y < 2 && Math.abs(x) < 3);
  for (let y = -6; y <= 30; y++) for (let x = -20; x <= 20; x++) { const q = inside(x, y), e = !q && (inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1)), far = Math.hypot(x, y - 10); if (e) { dot(cx + x, cy + y, 0x131119); continue; } if (!q) { if (far < 19 && (x + y) & 1) dot(cx + x, cy + y, far < 16 ? 0x8c2a10 : 0x5a1a14); continue; }
    const c = Math.min(Math.abs(x + Math.sin(y * 0.6) * 1.8 - 0.5), y > 5 ? Math.abs(y - 12 - x * 0.55 - Math.sin(x * 0.9)) + (x > 0 ? 9 : 0) : 9, Math.abs(y - 7 + x * 0.35 + Math.sin(x * 0.7)) + (x < 0 ? 9 : 0)), l = -x * 0.05 - (y - 9) * 0.06; dot(cx + x, cy + y, c < 0.7 ? 0xffe08a : c < 1.5 ? 0xff8a2a : c < 2.1 ? 0xa8280c : l > 0.55 ? 0xbab8c6 : l > 0.15 ? 0x8b8997 : l > -0.25 ? 0x62606e : 0x45434f); } });
// 소리의 고리
const wave = (cx, cy, r, c = 0xd3daf8) => art((dot) => { for (let i = 0; i < 200; i++) { const a = (i / 200) * Math.PI * 2, q = r + Math.sin(a * 12) * 0.8; dot(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.72, c); dot(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.72 + 1, 0x3c3d74); } });
const RED = 0xdc2a50, CLAW = 0x3c3d74, LAVA = 0xc8481a, LILY = 0x6d3cea, VINE = 0x3f9e36;
const ICONS = {
  yuri: [[man('basic', 3, 12, 52), fx('yuri_slash', 1, 2, 27)], [fx('yuri_twister', 2, 3, 11, 14), fx('yuri_twister', 6, 3, 31, 16)], [fx('yuri_butterfly', 10, 2, 13, 17), fx('yuri_butterfly', 12, 2, 32, 9), petals([27, 22, 0], [4, 4, 1], [36, 24, 3])], [man('idle', 0, 21, 49, 2), fx('yuri_petals', 12, 2, 21, 13), fx('yuri_spin', 6, 3, 21, 27)], [surge, petals([3, 3, 0], [12, 2, 1], [30, 1, 2], [33, 20, 3], [37, 26, 1])], dodge],
  nix: [[man('basic', 3, 15, 49), fx('nix_bolt', 2, 2, 31, 14)], [fx('nix_disc', 1, 2, 9, 21), fx('nix_disc', 3, 2, 31, 21), fx('nix_disc', 5, 2, 22, 9)], [rocket(24, 13, -0.5)], [man('idle', 0, 21, 57, 2), fx('nix_emp', 9, 3, 21, 15)], [beam(11, 15)], dodge],
  alice: [[man('basic', 3, 13, 46), fx('alice_card', 1, 1, 31, 14)], [card('club', 8, 18), card('diamond', 17, 13), card('spade', 26, 13), card('heart', 35, 18)], [fx('alice_poof', 4, 2, 11, 20), fx('alice_poof', 6, 3, 34, 9), card('spade', 23, 14, 13, 19)], [fx('alice_circle', 6, 2, 16, 27), soldier('spade', 30, 41, 4), soldier('club', 20, 43, 6), soldier('heart', 9, 45, 8)], [card('heart', 7, 15, 13, 23), card('heart', 21, 13, 13, 23), card('heart', 35, 15, 13, 23)], dodge],
  zero: [[man('basic', 3), cut(20, 4, 40, 25, 3, RED)], [man('skill1', 2, 9), fx('zero_parry', 3, 3, 26, 14), cut(16, 26, 36, 3, 3, RED)], [man('ult', 2, 9), cut(25, 1, 25, 29, 4, RED, 0xffffff, -12), cut(20, 4, 20, 26, 1, RED, 0xffa088, -10), cut(15, 7, 15, 23, 1, RED, 0xffa088, -8)], [man('basic', 4, 8), cut(16, 27, 33, 4, 2, RED), cut(20, 4, 39, 24, 3, RED), cut(17, 12, 41, 9, 2, RED), cut(24, 28, 38, 11, 2, RED), cut(29, 2, 31, 28, 2, RED)], [night, rift, cut(-4, 8, 46, 21, 2, RED), cut(8, 32, 27, -3, 2, RED), cut(-4, 27, 46, 5, 2, RED), cut(37, 32, 24, -3, 2, RED)], dodge],
  eva: [[gate(6, 7, 4, 7), chain([7, 7], [29, 18]), barb(34, 20.5, 0.45, 9), cut(12, 14, 39, 27, 1.4, LILY), cut(16, 4, 38, 14, 1.4, LILY)], [chain([0, 3], [20, 13]), barb(31, 18.5, 0.45, 14, true)], [cut(5, 26, 38, 22, 2, LILY, 0xa274ff, 9), chain([0, 2], [17, 11]), mace(25, 15, 8)], [chain([6, 30], [15, 19]), chain([36, 30], [27, 19]), chain([21, 31], [21, 22]), wisp(21, 11)], [chain(...Array.from({ length: 25 }, (_, i) => [21 + Math.cos((i / 24) * Math.PI * 2) * 17, 22 + Math.sin((i / 24) * Math.PI * 2) * 6])), chain([7, 22], [3, 1]), chain([14, 27], [13, 7]), chain([28, 27], [29, 7]), chain([35, 22], [39, 1]), man('idle', 0, 21, 50, 2), chain([7, 24], [14, 28], [28, 28], [35, 24])], dodge],
  frost: [[man('basic', 3, 16, 41), fx('frost_thrust', 4, 3, 29, 15)], [floor(15, 30), cut(-2, 27, 38, 20, 3, 0x3c94e4, 0xffffff, 6), cut(4, 30, 42, 25, 2, 0x3c94e4, 0xffffff, 5), man('dash', 1, 26, 39)], [fx('frost_spike', 7, 3, 7, 20), fx('frost_spike', 7, 2, 18, 15), fx('frost_spike', 7, 2, 34, 15)], [halo(21, 20, 17, 7), man('idle', 0, 21, 44, 2), gem(5, 16), gem(37, 16), gem(21, 23, 7)], [floor(17, 30), fx('frost_spike', 7, 2, 5, 14), fx('frost_spike', 7, 2, 37, 14), fx('frost_flakes', 5, 2, 21, 12)], dodge],
  thorn: [[man('basic', 3, 17, 44), fx('thorn_reap', 5, 2, 27, 16)], [cut(20, 29, 3, 2, 6, VINE, 0xd8fa94, 9), cut(22, 1, 39, 28, 6, VINE, 0xd8fa94, 9), fx('thorn_soul', 6, 2, 21, 15)], [fx('thorn_spin', 5, 2, 21, 22), scythe(19, 17, 0.55)], [fx('thorn_skull', 2, 2, 6, 5), fx('thorn_skull', 7, 2, 37, 5), fx('thorn_skull', 4, 1, 21, -3)], [0, 1, 2, 3, 4].map((i) => fx('thorn_spine', 7, 2, 4 + i * 8.5, [15, 12, 11, 12, 15][i])).concat(cut(-2, 27, 44, 27, 3, 0x14240e, VINE, -3)), dodge],
  fang: [[man('basic', 4, -19, 51), cut(22, 1, 35, 27, 2.4, CLAW, 0xffffff, -5), cut(28, 0, 40, 24, 2.4, CLAW, 0xffffff, -5), cut(17, 5, 29, 29, 2.4, CLAW, 0xffffff, -5)], [cut(0, 6, 15, 6, 1, CLAW, 0xb4bdec), cut(0, 22, 12, 22, 1, CLAW, 0xb4bdec), wolf(4, 21, 0.42, 0.1, (m, body) => body(m, { run: 3.4, gape: 0.4 })), wolf(19, 29, 0.72, 0.08, (m, body) => body(m, { run: 1.1, gape: 0.6 }))], [man('skill2', 1, 21, 29), ...[[4, 24, 9, 1, -6], [12, 29, 4, 12, -5], [38, 5, 33, 28, -6], [30, 1, 39, 17, -5]].map(([a, b, c, d, e]) => cut(a, b, c, d, 2.2, CLAW, 0xffffff, e))], [...[-10, 0, 10].map((d) => cut(7 + d, 0, 31 + d, 30, 2.6, 0x6e0f20, 0xff5a66)), ...[-10, 0, 10].map((d) => cut(35 + d, 0, 11 + d, 30, 3.2, 0x6e0f20, 0xffffff))], [fx('fang_moon', 4, 3, 31, 9), wolf(13, 35, 0.47, 0.95, (m, body, head) => head(m, { open: 0.8 }))], [fx('smoke', 5, 1, 3, 22), man('dash', 1, -8, 39)]],
  granite: [[man('basic', 4, -11, 52), cut(33, 6, 33, 29, 3, 0x5e5c6a, 0xffffff, -5)], [cut(0, 29, 42, 29, 3, LAVA, 0xffe08a), pillar(13, 25, 4, 14, 3.4), pillar(15, 18, 12, 4, 3), pillar(21, 17, 21, 0, 3.2), pillar(27, 18, 30, 3, 3), pillar(31, 23, 38, 11, 2.9), pillar(21, 32, 21, 15, 9.5)], [cut(0, 27, 42, 27, 3, LAVA, 0xffe08a), man('ult', 3, 21, 48), basalt(2, 30, 4, 5, 2), basalt(10, 32, 5, 5), basalt(18, 34, 5, 6, 2), basalt(27, 34, 6, 6), basalt(37, 32, 5, 6, 2)], [lavaHeart(21, 3)], [...[[-6, 9, 2], [3, 32, -2], [14, -4, 1], [30, 34, 2], [47, 24, -2], [45, 4, 2]].map(([x, y, b]) => cut(21, 17, x, y, 3.4, LAVA, 0xffe08a, b)), basalt(7, 24, 9, 4, 2), basalt(36, 27, 10, 4, 2), basalt(30, 11, 7, 4, 2), basalt(21, 23, 14, 8, 2)], [fx('smoke', 5, 1, 3, 22), man('dash', 1, 2, 41)]],
  noir: [[], [], [], [{ pose: 'idleF', x: 11, y: 53, ghost: 0x4a3c96 }, { pose: 'idleF', x: 30, y: 53 }, cut(2, 27, 40, 17, 3, RED)], [], []], // 나머지 그림은 원본 시트에 있다
};

const light = (d, i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
const SPRITES = load('js/sprites.js', 'SPRITES'), ids = [...Object.keys(CAST), 'noir'], out = { w: W * 6, h: H * ids.length, data: Buffer.alloc(W * 6 * H * ids.length * 4) };
ids.forEach((id, row) => ICONS[id].forEach((layers, col) => {
  const put = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= W || y >= H) return; out.data.set([r, g, b, 255], ((row * H + y) * out.w + col * W + x) * 4); };
  const dot = (x, y, c) => put(x, y, (c >> 16) & 255, (c >> 8) & 255, c & 255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dot(x, y, y < H * 0.45 ? 0x211a26 : y < H * 0.75 ? 0x2e1722 : 0x43142a);
  for (const l of layers) {
    if (l.draw) l.draw((x, y, c) => dot(Math.round(x), Math.round(y), c));
    else if (l.pose) {
      const s = png('assets/sprites/noir.png'), [sx, sy, w, h, ax, ay] = SPRITES[l.pose];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((sy + y) * s.w + sx + x) * 4; if (s.data[i + 3] > 127) { if (l.ghost) dot(l.x - ax + x, l.y - ay + y, l.ghost); else put(l.x - ax + x, l.y - ay + y, s.data[i], s.data[i + 1], s.data[i + 2]); } }
    } else if (l.man) {
      const s = png(`assets/sprites/${id}.png`), [sx, sy, w, h, ax, ay] = CAST[id][l.man].slice((l.dir * (CAST[id][l.man].length / 48) + l.n) * 6);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((sy + y) * s.w + sx + x) * 4; if (s.data[i + 3] > 127) put(l.x - ax + x, l.y - ay + y, s.data[i], s.data[i + 1], s.data[i + 2]); }
    } else {
      const e = EFFECTS[l.fx], s = png(e.src), [top, w, h, , , cols] = e.faces[l.face], sx = (l.n % cols) * w, sy = top + Math.floor(l.n / cols) * h;
      let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (s.data[((sy + y) * s.w + sx + x) * 4 + 3] > 127) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const k = l.k, ox = Math.round(l.x - (x1 - x0 + 1) / k / 2), oy = Math.round(l.y - (y1 - y0 + 1) / k / 2);
      for (let y = 0; y * k <= y1 - y0; y++) for (let x = 0; x * k <= x1 - x0; x++) { // k x k 도트에서 가장 밝은 색을 남긴다
        let best = -1, n = 0, lum = -1;
        for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const px = x0 + x * k + i, py = y0 + y * k + j; if (px > x1 || py > y1) continue; const q = ((sy + py) * s.w + sx + px) * 4; if (s.data[q + 3] < 128) continue; n++; if (light(s.data, q) > lum) { lum = light(s.data, q); best = q; } }
        if (best >= 0 && (n * 2 >= k * k || lum > 170)) put(ox + x, oy + y, s.data[best], s.data[best + 1], s.data[best + 2]);
      }
    }
  }
}));
writePNG(at('assets/sprites/icons.png'), out);
console.log('assets/sprites/icons.png', out.w, out.h);
