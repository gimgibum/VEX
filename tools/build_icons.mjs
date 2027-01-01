// 일곱 캐릭터의 기술 칸 그림을 만든다: node tools/build_icons.mjs
// 캐릭터 시트와 이펙트 시트에서 한 장면씩 골라 42x30 도트 한 칸에 모은다. 줄은 캐릭터, 칸은 공격, 스킬 1, 스킬 2, 스킬 3, 궁극기, 회피 차례다.
import { readFileSync } from 'node:fs';
import { readPNG, writePNG } from './png.mjs';

const root = new URL('..', import.meta.url), at = (p) => new URL(p, root), W = 42, H = 30;
const load = (file, name) => new Function(readFileSync(at(file), 'utf8') + ';return ' + name)();
const CAST = load('js/cast.js', 'CAST'), EFFECTS = load('js/effects.js', 'EFFECTS'), cache = new Map();
const png = (p) => { if (!cache.has(p)) cache.set(p, readPNG(at(p))); return cache.get(p); };

// fx: [이펙트, 프레임, 줄이는 배수, 칸에서 가운데가 올 자리 x, y, 방향]   man: [동작, 방향, 프레임, 발밑이 올 자리 x, y]   line: [색, 점들]
const fx = (name, n, k = 2, x = 21, y = 15, face = 'S') => ({ fx: name, n, k, x, y, face });
const man = (anim, n, x = 10, y = 53, dir = 0) => ({ man: anim, n, x, y, dir });
const line = (...pts) => ({ pts });
const dodge = [fx('smoke', 5, 1, 3, 22), man('dash', 3, 17, 41)];
const ICONS = {
  yuri: [[man('basic', 3), fx('yuri_slash', 1, 2, 27)], [fx('yuri_arc', 1, 2, 9), fx('yuri_arc', 1, 2, 21), fx('yuri_arc', 1, 2, 33)], [man('dash', 3, 11, 42), fx('yuri_spin', 5, 2, 21, 22)], [man('idle', 0, 21, 53, 2), fx('yuri_spin', 4, 2, 21, 12), fx('yuri_spin', 5, 2, 21, 23)], [fx('yuri_twister', 3, 3)], dodge],
  nix: [[man('basic', 3), fx('nix_bolt', 2, 2, 31, 14)], [fx('nix_bolt', 2, 2, 28, 15), fx('nix_bolt', 2, 2, 25, 6, 'U'), fx('nix_bolt', 2, 2, 25, 24, 'D'), fx('nix_muzzle', 1, 2, 8, 15)], [man('skill2', 4, 9), fx('nix_orb', 5, 2, 31, 15)], [man('idle', 0, 21, 57, 2), fx('nix_shield', 6, 2, 25, 15)], [fx('nix_boom', 5, 2)], dodge],
  alice: [[man('basic', 3), fx('alice_card', 1, 1, 31, 14)], [fx('alice_card', 5, 1, 9, 21), fx('alice_card', 0, 1, 21, 13), fx('alice_card', 1, 1, 33, 8)], [man('idle', 0, 21, 53, 2), fx('alice_card', 1, 1, 6, 8), fx('alice_card', 3, 1, 36, 9), fx('alice_card', 6, 1, 7, 24), fx('alice_card', 2, 1, 36, 25)], [fx('alice_circle', 6, 2, 21, 21), fx('alice_card', 3, 1, 12, 9), fx('alice_card', 1, 1, 29, 7)], [fx('alice_light', 3, 2, 21, 12), fx('alice_card', 5, 1, 6, 9), fx('alice_card', 1, 1, 36, 19)], dodge],
  zero: [[man('basic', 3), fx('zero_slash', 1, 2, 27)], [fx('zero_arc', 1, 2, 14), fx('zero_arc', 2, 2, 28)], [fx('zero_cross', 6, 2)], [man('skill3', 2, 9), fx('zero_thrust', 4, 2, 28, 16)], [fx('zero_crash', 1, 2, 18, 14), fx('zero_cleave', 3, 2, 30, 15)], dodge],
  eva: [[man('basic', 3), line([14, 19], [20, 21], [27, 18], [33, 12]), fx('eva_crack', 1, 2, 34, 11)], [line([0, 25], [9, 26], [19, 21], [27, 13], [32, 9]), line([0, 20], [8, 20], [17, 16], [25, 11], [31, 9]), fx('eva_crack', 1, 2, 33, 9)], [man('idle', 0, 21, 53, 2), fx('eva_spin', 5, 2, 21, 20)], [fx('eva_circle', 6, 2)], [fx('eva_tendrils', 8, 2)], dodge],
  frost: [[man('basic', 3), fx('frost_slash', 1, 2, 27)], [fx('frost_cross', 6, 2)], [fx('frost_spike', 7, 3, 7, 20), fx('frost_spike', 7, 2, 18, 15), fx('frost_spike', 7, 2, 34, 15)], [fx('frost_spike', 7, 2, 7, 15), fx('frost_spike', 7, 2, 36, 15), fx('frost_shatter', 1, 2, 21, 18)], [fx('frost_nova', 7, 3, 21, 22), fx('frost_flakes', 5, 2, 21, 12)], dodge],
  thorn: [[man('basic', 3), fx('thorn_slash', 1, 2, 27)], [fx('thorn_cross', 6, 2)], [fx('thorn_spine', 7, 2, 8, 17), fx('thorn_spine', 7, 2, 21, 15), fx('thorn_spine', 7, 2, 34, 13)], [fx('thorn_splash', 2, 2, 21, 12), fx('thorn_puddle', 5, 2, 21, 22)], [fx('thorn_vine', 9, 2, 14, 14), fx('thorn_spine', 7, 2, 33, 15), fx('thorn_vine', 1, 2, 7, 15)], dodge],
};

const light = (d, i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
const ids = Object.keys(CAST), out = { w: W * 6, h: H * ids.length, data: Buffer.alloc(W * 6 * H * ids.length * 4) };
ids.forEach((id, row) => ICONS[id].forEach((layers, col) => {
  const put = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= W || y >= H) return; out.data.set([r, g, b, 255], ((row * H + y) * out.w + col * W + x) * 4); };
  const dot = (x, y, c) => put(x, y, (c >> 16) & 255, (c >> 8) & 255, c & 255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dot(x, y, y < H * 0.45 ? 0x211a26 : y < H * 0.75 ? 0x2e1722 : 0x43142a);
  for (const l of layers) {
    if (l.man) {
      const s = png(`assets/sprites/${id}.png`), [sx, sy, w, h, ax, ay] = CAST[id][l.man].slice((l.dir * (l.man === 'idle' ? 1 : 8) + l.n) * 6);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((sy + y) * s.w + sx + x) * 4; if (s.data[i + 3] > 127) put(l.x - ax + x, l.y - ay + y, s.data[i], s.data[i + 1], s.data[i + 2]); }
    } else if (l.pts) { // 채찍 줄: 검은 테두리 위에 보라색, 그 위에 흰 심
      for (const [dy, c] of [[-1, 0x150b34], [2, 0x150b34], [1, 0xa274ff], [0, 0xffffff]]) for (let k = 1; k < l.pts.length; k++) {
        const [x0, y0] = l.pts[k - 1], [x1, y1] = l.pts[k]; for (let x = x0; x <= x1; x++) dot(x, Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)) + dy, c);
      }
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
