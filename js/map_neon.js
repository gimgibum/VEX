'use strict';
// 네온 옥상: 밤의 도시 위 철판 옥상. 난간이 끊긴 곳과 앞쪽으로 떨어지고, 빛나는 발판을 밟으면 튀어 오른다

MAPS.push(sized((K, at) => {
  const W = 236 * K, D = 166 * K, C = 54 * K, deck = loopOf([[-W + C, -D], [W - C, -D], [W, -D + C], [W, D - C], [W - C, D], [-W + C, D], [-W, D - C], [-W, -D + C]]), TW = 2 * Math.round(256 * K), TH = 2 * Math.round(192 * K); // C 깎은 모서리, TW, TH 바닥 무늬의 크기
  const PINK = '#ff3ce0', CYAN = '#25e6ff', lo = 0.9;
  // 난간 [x, y, 길이의 반, 각도]. 이어지지 않은 곳이 떨어지는 자리다
  const rails = [[-104 * K, -D + 4, 62 * K, 0], [104 * K, -D + 4, 62 * K, 0], [-W + 4, -40 * K, 48 * K, Math.PI / 2], [-W + 4, 72 * K, 34 * K, Math.PI / 2], [W - 4, -40 * K, 48 * K, Math.PI / 2], [W - 4, 72 * K, 34 * K, Math.PI / 2]];
  const vents = at([[-98, -84, 26, 17], [102, 74, 26, 17], ...(K > 1 ? [[-34, 62, 17, 26], [40, -58, 17, 26]] : [])]).map(([x, y, hw, hd]) => ({ x, y, hw, hd, h: 25 })), pads = at([[-150, 62], [150, -62], ...(K > 1 ? [[2, 0]] : [])]).map(([x, y], i) => ({ x, y, r: 19, vz: 430, color: i & 1 ? PINK : CYAN }));
  // 둘레의 빌딩 [x, y, 너비의 반, 깊이의 반, 꼭대기, 무늬]
  const towers = []; for (let i = 0; i < 120 * K; i++) { const a = hash(i, 1) * TAU, r = (330 + hash(i, 2) * 700) * K, hw = 26 + hash(i, 3) * 34, hd = 26 + hash(i, 4) * 34, x = Math.cos(a) * r * 1.15, y = Math.sin(a) * r; if (towers.some((t) => Math.abs(t[0] - x) < t[2] + hw + 12 && Math.abs(t[1] - y) < t[3] + hd + 12)) continue; towers.push([x, y, hw, hd, r < 480 * K ? -250 + hash(i, 5) * 210 : -190 + hash(i, 5) * 330, i % 3]); }
  const lit = (x, y, color, r = 150, k = 0.8) => ({ x, y, z: 12, r, color, k, seed: x, still: true });
  return {
    id: 'neon', name: '네온 옥상', about: '빛나는 발판을 밟으면 높이 튀어 오릅니다. 난간이 끊긴 곳으로 떨어지니 조심하세요.',
    floors: [{ pts: deck, skirt: -520 }], blocks: [...vents.map((b) => ({ ...b, top: true })), ...rails.map(([x, y, hw, turn]) => ({ x, y, hw, hd: 2.5, turn, h: 19, mask: false }))], pads,
    spawns: at([[-70, 20], [70, -20], [0, -110], [0, 112], [-176, -110], [176, 110], [-190, 92], [190, -92]]), chips: [CYAN, PINK, '#8b84a0'], plain: ['#241a3c', '#5f5876', '#ff3ce0'],
    look: { edge: 0.7, top: [0.6, 0.54, 0.74], side: [0.4, 0.33, 0.56], deep: [0.13, 0.03, 0.24], depth: 560, sky: [0.3, 0.06, 0.38], haze: [0.3, 0.06, 0.38], far: [420, 1300, 0.9, 0.3], sun: [-0.4, 0.5, 0.77], sunlight: [0.1, 0.08, 0.16] },
    lights: [...at([[-210, 0, CYAN], [210, 0, PINK], [0, -160, PINK, 170], [-120, 168, CYAN, 140], [0, 172, PINK, 150], [120, 168, CYAN, 140]]).map((l) => lit(...l)), ...pads.map((p) => lit(p.x, p.y, p.color, 90, 1))],
    air: { kind: 'glint', colors: [PINK, CYAN] },

    textures() {
      const w = TW, h = TH, cells = 52;
      const plate = bake(w, h, (px, py) => {
        const x = px - w / 2 + 0.5, y = py - h / 2 + 0.5, i = Math.floor((x + 26) / cells), j = Math.floor((y + 26) / cells), u = ((x + 26) % cells + cells) % cells, v = ((y + 26) % cells + cells) % cells;
        const e = Math.min(W - Math.abs(x), D - Math.abs(y), (W + D - C - Math.abs(x) - Math.abs(y)) * 0.7071); if (e < 2) return '#8d86a6'; if (e < 11) return e > 9.5 ? '#2a243c' : (Math.floor((x + y) / 9) & 1) && blot(px, py, 16, w, 2) < 0.62 ? '#4a4363' : '#6c6586';
        if (u < 1.2 || v < 1.2) return '#2f2944'; if (u < 2.4 || v < 2.4) return '#8a83a4';
        if ((u > 5 && u < 8 || u > cells - 7 && u < cells - 4) && (v > 5 && v < 8 || v > cells - 7 && v < cells - 4)) return '#37304e';
        const t = hash(i, j, 3) * 0.45 + blot(px, py, 16, w, 4) * 0.45 + blot(px, py, 4, w, 5) * 0.2 + (bayer(px, py) - 0.5) * 0.14; return t > 0.74 ? '#564f6e' : t > 0.48 ? '#665f80' : t > 0.28 ? '#736c8d' : '#7f7899';
      });
      const win = (seed, on, rate) => bake(96, 128, (x, y) => { const i = (x / 12) | 0, j = (y / 10) | 0, u = x % 12, v = y % 10; if (u > 2 && u < 10 && v > 2 && v < 7) { const q = hash(i, j, seed); return q > rate ? on[(hash(i, j, seed + 1) * on.length) | 0] : q > rate - 0.2 ? '#2c2150' : '#1a1336'; } return v === 0 ? '#241a42' : bayer(x, y) < 0.3 ? '#171030' : '#1d1539'; });
      const lip = bake(128, 40, (x, y) => (y < 3 ? '#a59ebd' : y < 5 ? '#3a3352' : y > 36 ? '#1b1530' : x % 64 < 2 ? '#2f2946' : x % 64 > 6 && x % 64 < 9 && y % 12 > 6 && y % 12 < 9 ? '#2a2440' : blot(x, y, 8, 128, 6) + (bayer(x, y) - 0.5) * 0.2 > 0.55 ? '#5b5473' : '#4e4766'));
      const truss = bake(64, 64, (x, y) => (x < 5 || y < 5 || Math.abs(x - y) < 4 || Math.abs(x + y - 64) < 4 ? (x < 1 || y < 1 || Math.abs(x - y) === 3 ? '#6a6286' : '#413a5c') : '#120c22'));
      const rail = bake(32, 24, (x, y) => (y < 3 ? (y === 0 ? '#e2def0' : '#a9a3c0') : y > 11 && y < 14 ? '#8a84a2' : x % 32 < 3 ? (x % 32 === 0 ? '#c8c3da' : '#8a84a2') : null));
      const vent = bake(64, 32, (x, y) => (x % 32 > 4 && x % 32 < 28 && y > 6 && y < 26 ? (y % 4 < 2 ? '#1d1730' : '#8d86a6') : y < 2 || x % 32 < 1 ? '#b9b3cd' : '#6f6889')), fan = bake(64, 64, (x, y) => { const u = x - 31.5, v = y - 31.5, r = Math.hypot(u, v), a = Math.atan2(v, u); return r > 15 ? (Math.abs(u) > 24 || Math.abs(v) > 16 ? '#a29bb8' : '#7d7695') : r > 13.5 ? '#2b2440' : r < 3 ? '#a59ebd' : ((a * 4) / TAU + r * 0.02 + 8) % 1 < 0.5 ? '#3a3352' : '#1d1730'; });
      const tube = bake(8, 8, (x, y) => (y > 1 && y < 6 ? '#ffffff' : '#c8c8d8')), pad = bake(48, 48, (x, y) => { const u = x - 23.5, v = y - 23.5, r = Math.hypot(u, v), up = Math.abs(u) * 0.9 - v; return r > 23 ? null : r > 20 ? '#ffffff' : r > 17.5 ? '#3a3458' : Math.abs(u) < 11 && ((up > -7 && up < -2) || (up > 2 && up < 7)) ? '#ffffff' : bayer(x, y) < 0.35 ? '#8f8ab0' : '#4c4670'; });
      const road = bake(256, 16, (x, y) => { const k = hash((x / 9) | 0, y >> 3, 7); if (y % 8 > 2 && y % 8 < 6 && x % 9 < 3 && k > 0.45) return '#ffffff'; return null; });
      const word = textImage('VEX', '#ffffff', null), sign = bake(word.width + 4, 11, ((d) => (x, y) => { const k = x >= 2 && y >= 1 && x - 2 < word.width && y - 1 < 9 ? d.data[((y - 1) * word.width + x - 2) * 4 + 3] : 0; return k ? '#ffffff' : x === 0 || y === 0 || x === word.width + 3 || y === 10 ? '#8d8aa8' : '#1a1230'; })(word.getContext('2d').getImageData(0, 0, word.width, 9)));
      return { plate, win0: win(1, ['#25e6ff', '#8ff4ff', '#25e6ff', '#ffd9f8'], 0.66), win1: win(2, ['#ff3ce0', '#ff8cf0', '#c43cff'], 0.7), win2: win(3, ['#ffcf7a', '#25e6ff', '#ff3ce0', '#fff0c0'], 0.74), lip, truss, rail, vent, fan, tube, pad, road, sign, roof: PAINT.rough(64, 64, [[0.4, '#1d1638'], [0.6, '#271e49'], [9, '#33285c']], 8) };
    },
    build(m) {
      const c = (hex) => rgb(hex).map((v) => v / 255), under = deck.map(([x, y]) => [x * 0.93, y * 0.9]);
      m.face('plate', deck, 0, { uv: (x, y) => [x + TW / 2, y + TH / 2] }); m.wall('lip', deck, deck, -40, 0); m.wall('truss', under, under, -104, -40, { v: 64 }); m.wall('win0', under.map(([x, y]) => [x * 0.96, y * 0.95]), under.map(([x, y]) => [x * 0.96, y * 0.95]), -700, -104, { v: 596, glow: 0.55 });
      m.face('roof', deck, -40, { n: [0, 0, -1] });
      // 앞뒤와 옆면의 네온 줄
      const strip = (x, y, half, turn, z, color, grow = 1.6) => m.wall('tube', rectOf({ x, y, hw: half, hd: grow, turn }), rectOf({ x, y, hw: half, hd: grow, turn }), z, z + 5, { tint: c(color), glow: 1 });
      for (const s of [-1, 1]) { strip(-134 * K, s * (D + 1), 30 * K, 0, -24, CYAN); strip(0, s * (D + 1), 38 * K, 0, -24, PINK); strip(134 * K, s * (D + 1), 30 * K, 0, -24, CYAN); strip(s * (W + 1), 0, 44 * K, Math.PI / 2, -24, s < 0 ? CYAN : PINK); }
      for (const [x, y, s] of [[1, 1, -1], [1, -1, 1], [-1, 1, 1], [-1, -1, -1]]) strip(x * (W - C / 2 + 1), y * (D - C / 2 + 1), 26 * K, s * Math.PI / 4, -20, PINK);
      for (const [x, y, color] of [[0, -D + 5, PINK], [-W + 5, 22 * K, CYAN], [W - 5, 22 * K, PINK]]) m.decal('tube', x, y, x ? 2 : 30 * K, x ? 11 * K : 2, 0.5, [0, 2, 8, 6], { tint: c(color), glow: 1 }); // 끊긴 자리의 바닥 불빛
      for (const [x, y, hw, turn] of rails) m.sheet('rail', x, y, turn, hw * 2, 0, 24, [0, 0, hw * 2, 24], { n: [0, 0.3, 0.9] });
      for (const b of vents) { m.wall('vent', rectOf(b), rectOf(b), 0, b.h, { v: 32 }); m.decal('fan', b.x, b.y, b.hw, b.hd, b.h, [32 - b.hw, 32 - b.hd, 32 + b.hw, 32 + b.hd]); }
      for (const p of pads) m.decal('pad', p.x, p.y, p.r + 2, p.r + 2, 0.5, [0, 0, 48, 48], { tint: c(p.color), glow: 0.85 });
      for (const [x, y, hw, hd, z, t] of towers) { const b = { x, y, hw, hd }, q = rectOf(b), tall = z > 40 ? 'x' : ''; m.wall('win' + t + tall, q, q, -760, z, { glow: 0.8 }); m.face('roof' + tall, q, z, { tint: [1.3, 1.2, 1.5], glow: 0.35 }); if (hash(x, y) > 0.55) { const s = { x, y, hw: hw * 0.5, hd: hd * 0.5 }; m.prism('roof' + tall, s, z, z + 16, { tint: [1.6, 1.4, 1.9], glow: 0.35 }); } if (hash(x, y, 2) > 0.45) m.wall('tube' + tall, rectOf(b, 1), rectOf(b, 1), z - 7, z - 3, { tint: c(t === 1 ? PINK : CYAN), glow: 1 }); }
      // 아래로 지나는 차들의 불빛
      for (const [x, y, turn, z, color] of at([[0, -300, 0, -170, CYAN], [0, 292, 0, -260, PINK], [-330, 0, Math.PI / 2, -210, PINK], [338, 0, Math.PI / 2, -150, CYAN], [0, -460, 0, -90, PINK]])) m.decal('road', x, y, 1100 * K, 8, z, [0, 0, 2200 * K, 16], { turn, tint: c(color), glow: 1 });
      m.sheet('signx', 0, -560 * K, 0, 330 * K, 40, 40 + 150 * K, [0, 0, 23, 11], { tint: c(PINK), glow: 1 });
    },
    alias: { win0x: 'win0', win1x: 'win1', win2x: 'win2', roofx: 'roof', tubex: 'tube', signx: 'sign' }, kinds: { win0x: 1, win1x: 1, win2x: 1, roofx: 1, tubex: 1, signx: 1 },
    slide: { road: (t) => [-t * 90, 0] },
  };
}));
