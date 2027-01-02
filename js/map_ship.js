'use strict';
// 해적선: 달밤의 바다를 가르는 배. 큰 파도가 오면 갑판이 옆으로 기울어 모두 낮은 쪽으로 미끄러진다. 뒤쪽 선장실 안으로 들어갈 수 있다

MAPS.push(sized((K, at) => {
  const SEA = -62, H = 56, half = at([[-292, 74], [-150, 97], [70, 101], [190, 84], [262, 46], [306, 0]]), B = Math.round(340 * K), hull = [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [x, -y])], low = hull.map(([x, y]) => [x * 0.95 - 4, y * 0.8]);
  // 난간: 둘레의 i 번째 변에서 a~b 만큼. 이어지지 않은 곳으로 떨어진다
  const rail = (i, a, b) => { const p = hull[i], q = hull[(i + 1) % hull.length], X = (t) => lerp(p[0], q[0], t), Y = (t) => lerp(p[1], q[1], t), k = 0.985; return { x: X((a + b) / 2) * k, y: Y((a + b) / 2) * k, hw: (Math.hypot(q[0] - p[0], q[1] - p[1]) * (b - a)) / 2, hd: 2.5, turn: Math.atan2(q[1] - p[1], q[0] - p[0]), h: 17, mask: false }; };
  const rails = [rail(0, 0.05, 1), rail(1, 0, 0.26), rail(1, 0.56, 0.8), rail(2, 0.3, 1), rail(3, 0.1, 0.9), rail(6, 0.1, 0.9), rail(7, 0, 0.7), rail(8, 0.2, 0.44), rail(8, 0.74, 1), rail(9, 0, 0.95)];
  const X0 = -284 * K, X1 = -196 * K, Y = 62 * K, shell = [{ x: X0, y: 0, hw: 3, hd: Y }, { x: (X0 + X1) / 2, y: -Y, hw: 44 * K + 3, hd: 3 }, { x: (X0 + X1) / 2, y: Y, hw: 44 * K + 3, hd: 3 }, { x: X1, y: 0, hw: 3, hd: 15 * K }, { x: X1, y: -55 * K, hw: 3, hd: 9 * K }, { x: X1, y: 55 * K, hw: 3, hd: 9 * K }]; // 선장실의 벽. 갑판 쪽에 문이 둘이다
  const sailAt = (x, w, z0, z1) => { const out = []; for (let i = 0; i <= 6; i++) { const s = (i / 6 - 0.5) * 2, c = Math.cos(1.2), n = Math.sin(1.2); out.push([x + c * s * w + Math.cos(s * 1.4) * 17 * K, n * s * w, z0], [x + c * s * w * 0.92 + Math.cos(s * 1.4) * 4 * K, n * s * w * 0.92, z1]); } return out; };
  const masts = [[6, 9, 262, 96, 128, 224], [176, 7, 216, 70, 118, 192]].map(([x, r, ...l]) => [x * K, r * (1 + K) / 2, ...l.map((v) => v * K)]).map(([x, r, h, w, z0, z1]) => ({ x, y: 0, r, h, ghost: 0.75, w, z0s: z0, z1s: z1, pieces: [[[x - r, 0, 0], [x + r, 0, 0], [x - r, 0, z0], [x + r, 0, z0]], sailAt(x, w, z0, z1)] }));
  const crates = at([[-120, -70, 19, 18, 24], [-82, -76, 15, 14, 15], [96, 64, 20, 18, 24], [122, -66, 17, 16, 20], ...(K > 1 ? [[-66, 6, 19, 18, 24], [90, -16, 20, 17, 20], [-96, 42, 15, 14, 15]] : [])]).map(([x, y, hw, hd, h]) => ({ x, y, hw, hd, h, top: true })), barrels = at([[-134, 74], [-112, 80], [66, 78], [222, -34], [232, 24]]).map(([x, y]) => ({ x, y, r: 10, h: 23, top: true }));
  const guns = [[-36, -82, -1], [44, -86, -1], [-30, 82, 1], ...(K > 1 ? [[4, -86, -1], [20, 88, 1]] : [])].map(([x, y, s]) => [x * K, y + s * 100 * (K - 1), s]).map(([x, y, s]) => ({ x, y, hw: 9, hd: 15, h: 14, top: true, s })), chest = { x: -262 * K, y: -36 * K, hw: 12, hd: 17, h: 17, top: true }, table = { x: -258 * K, y: 30 * K, hw: 14, hd: 20, h: 15, top: true };
  const lamps = [[X1 + 6, -30 * K, 46], [X1 + 6, 30 * K, 46], [6 * K, 7 + 5 * K, 62], [176 * K, 6 + 4 * K, 56], [286 * K, 0, 34], [X0 - 8, 0, 70]];
  return {
    id: 'ship', name: '해적선', about: '큰 파도가 오면 갑판이 기울어 모두 낮은 쪽으로 미끄러집니다. 난간이 끊긴 곳을 조심하세요. 선장실 안으로 들어갈 수 있습니다.',
    floors: [{ pts: hull, skirt: SEA, taper: 0.84 }], rooms: [{ x0: X0 - 3, y0: -Y - 3, x1: X1 + 3, y1: Y + 3, cut: 13, top: H + 3 }],
    blocks: [...rails, ...shell.map((b) => ({ ...b, h: H, hc: 260, wall: true, room: 0 })), ...masts, ...crates, ...barrels, ...guns, chest, table],
    spawns: at([[-90, 30], [110, -20], [-20, -50], [60, 34], [-226, 16], [240, 0], [-156, -40], [172, 44]].map(([x, y]) => (K > 1 && x === -90 ? [-60, 54] : K > 1 && x === 110 ? [126, -30] : [x, y]))), center: [30, 46], near: [0.9, 0.6], brink: 34, chips: ['#a9744a', '#7a4f31', '#4d3020'], plain: ['#3a2a30', '#8a5f40', '#e8c060'],
    sea: { z: SEA, hit(o) { Arena.splash(o.x, o.y, SEA, ['#e8f6ff', '#8fd0e8', '#3f86a8'], 46); Sound.hiss(300, 2200, 0.4, 0.7, 0.6); Sound.splat(); } },
    look: { edge: 0.8, top: [0.58, 0.62, 0.84], side: [0.36, 0.38, 0.58], deep: [0.05, 0.13, 0.24], depth: 190, sky: [0.07, 0.11, 0.25], haze: [0.1, 0.18, 0.34], far: [380, 1250, 1, 0.5], sun: [0.35, -0.3, 0.88], sunlight: [0.2, 0.24, 0.34], ramp: ['#10304e', '#184568', '#2a6a8c', '#9fd8e8'], flow: [-46, 3, -28, -4] },
    lights: lamps.map(([x, y, z], i) => ({ x, y, z, r: i === 5 ? 120 : 148, color: '#ffb45a', k: 1, seed: i })), air: { kind: 'glint', colors: ['#bfe8ff', '#ffd890'] },
    begin: () => ({ wait: 6, lean: 0, side: 1, t: -1 }),
    // 기운 쪽과 정도. 잔잔할 때도 조금씩 흔들린다
    tilt: (t, run) => ({ x: Math.sin(t * 0.8) * 0.014, y: Math.sin(t * 1.1 + 1) * 0.012 + (run?.lean || 0) * 0.17 }),
    tick(dt, run) {
      if (Game.mode !== 'play' || Game.intro < 1) return;
      if (run.t < 0) { if ((run.wait -= dt) > 0) return; run.t = 0; run.side = pick([-1, 1]); Sound.hiss(120, 700, 0.5, 1.4, 0.5); for (let i = 0; i < 7; i++) FX.after(0.5 + i * 0.09, () => Arena.splash((-240 + i * 82) * K, -run.side * (101 * K + 17), SEA + 20, ['#e8f6ff', '#8fd0e8', '#3f86a8'], 16)); }
      run.t += dt; const s = (v) => v * v * (3 - 2 * v); run.lean = run.side * (run.t < 1 ? s(run.t) : run.t < 2.5 ? 1 : s(clamp(3.5 - run.t, 0, 1))); if (run.t > 3.5) { run.t = -1; run.lean = 0; run.wait = rand(7, 11); return; }
      for (const h of World.heroes) { const on = Arena.carry(h, 0, run.lean * 90, dt); if (on && rand() < dt * 9 && Math.abs(run.lean) > 0.5) FX.dust(h.x, h.y - run.side * 8); }
    },

    textures() {
      const deck = PAINT.planks(256, 96, 12, ['#b98a5c', '#a07248', '#835a38', '#4c3222'], 201), plank = PAINT.planks(128, 64, 11, ['#8a5a3c', '#724730', '#583524', '#2f1c16'], 202);
      const side = ((d) => bake(128, 66, (x, y) => { if (y < 3) return y ? '#c89a3c' : '#f4d878'; if (y < 6) return '#5a3a22'; if (y > 15 && y < 29 && x % 64 > 24 && x % 64 < 40) return y < 17 || y > 27 || x % 64 < 26 || x % 64 > 38 ? '#c89a3c' : '#17101a'; if (y > 32 && y < 36) return y === 33 ? '#e0b54e' : '#9a6f2a'; const k = ((y % 64) * 128 + x) * 4; return '#' + [0, 1, 2].map((i) => d.data[k + i].toString(16).padStart(2, '0')).join(''); }))(plank.getContext('2d').getImageData(0, 0, 128, 64));
      const wall = bake(64, 56, (x, y) => { if (y < 4) return y < 1 ? '#f4d878' : '#b98a34'; if (y > 51) return '#3a241c'; const u = x % 11; if (u < 1) return '#3f271e'; return u === 1 ? '#a86c48' : blot(x, y * 0.3, 8, 64, 203) + (bayer(x, y) - 0.5) * 0.2 > 0.55 ? '#744830' : '#88563a'; });
      const glass = bake(32, 32, (x, y) => (x < 2 || y < 2 || x > 29 || y > 29 ? '#c89a3c' : Math.abs(x - y) % 10 < 1 || Math.abs(x + y - 31) % 10 < 1 ? '#8a5f2a' : (x + y) % 32 < 7 ? '#fff0b8' : '#ffc45e'));
      const sail = bake(96, 96, (x, y) => { const t = blot(x, y, 16, 96, 204) * 0.6 + blot(x, y * 3, 8, 288, 205) * 0.4 + (bayer(x, y) - 0.5) * 0.14; if (x % 24 === 0) return '#8d879c'; const u = x - 47.5, v = y - 44, head = Math.hypot(u, (v + 10) * 1.12) < 24 || (Math.abs(u) < 14 && v > 4 && v < 21), eye = Math.hypot(Math.abs(u) - 10, v + 7) < 6, nose = Math.abs(u) < 2.5 - (4 - v) * 0.2 && v > -1 && v < 5, teeth = v > 11 && v < 21 && Math.round(u + 20.5) % 6 === 0, arm = (s) => { const a = u * 0.94 + (v - 30) * 0.34 * s, b = (v - 30) * 0.94 - u * 0.34 * s; return (Math.abs(b) < 3 && Math.abs(a) < 36) || Math.hypot(Math.abs(a) - 36, Math.abs(b) - 3.5) < 4.5; }; if (head && !(eye || nose || teeth)) return '#2a2034'; if (!head && v > 10 && (arm(1) || arm(-1))) return '#2a2034'; return t > 0.62 ? '#b9b3c6' : t > 0.4 ? '#d4cfdd' : '#ebe7f0'; });
      const mast = bake(16, 64, (x, y) => (y % 32 < 3 ? '#3a2a24' : x % 16 < 3 ? '#a87a50' : x % 16 > 11 ? '#573723' : '#7e5638')), barrel = bake(32, 24, (x, y) => ((y > 3 && y < 7) || (y > 16 && y < 20) ? (y === 4 || y === 17 ? '#a8a4b4' : '#5f5a6c') : x % 8 < 1 ? '#4a2d1e' : x % 8 === 1 ? '#b57c4e' : '#8e5d3a'));
      const crate = bake(64, 32, (x, y) => { const u = x % 32, e = Math.min(u, 31 - u, y, 31 - y); return e < 1 ? '#4a2d1e' : e < 4 ? (e === 1 ? '#c08a58' : '#a06c42') : Math.abs(u - y) < 3 || Math.abs(u + y - 31) < 3 ? '#a8754a' : y % 7 === 0 ? '#55351f' : '#84583a'; });
      const rope = bake(32, 20, (x, y) => (y < 4 ? (y === 0 ? '#c8925c' : '#8e5d3a') : x % 32 > 2 && x % 32 < 8 ? (x % 32 === 3 ? '#b07a4c' : '#6f4630') : null)), iron = PAINT.rough(32, 32, [[0.4, '#26232e'], [0.6, '#383442'], [9, '#555064']], 206, [16, 8, 4]), gold = PAINT.rough(32, 32, [[0.4, '#fff0a0'], [0.56, '#f4c844'], [0.7, '#d09a28'], [9, '#9a6a1c']], 207, [8, 4, 4]);
      const map = bake(40, 28, (x, y) => (x < 2 || y < 2 || x > 37 || y > 25 ? '#a8844c' : Math.hypot(x - 29, y - 9) < 3 && (Math.abs(x - 29) === Math.abs(y - 9)) ? '#d8322a' : blot(x, y, 8, 40, 208) > 0.6 ? '#c9a468' : (x + y * 2) % 13 === 0 && x < 27 ? '#8a5f34' : '#e8cf98'));
      const grate = bake(32, 32, (x, y) => (x % 8 < 3 || y % 8 < 3 ? (x % 8 === 0 || y % 8 === 0 ? '#8a5f3e' : '#6a442c') : '#160f18')), rug = bake(64, 96, (x, y) => { const e = Math.min(x, 63 - x, y, 95 - y); return e < 2 ? '#e8c060' : e < 6 ? '#6a1a2a' : e < 8 ? '#e8c060' : Math.abs(x - 31.5) * 1.5 + Math.abs(y - 47.5) < 30 ? '#b02c3c' : '#8a2234'; });
      const moon = bake(96, 96, (x, y) => { const r = Math.hypot(x - 47.5, y - 47.5); return r > 46 ? null : blot(x, y, 16, 96, 209) > 0.62 ? '#dfe4f4' : r > 43 ? '#f4f0dc' : '#fffbe8'; }), foam = bake(128, 32, (x, y) => { const e = Math.abs(y - 15.5) / 16, t = blot(x, y * 2, 8, 128, 210); return t * (1 - e) > 0.42 ? '#dff4ff' : t * (1 - e) > 0.34 && bayer(x, y) < 0.5 ? '#7fc0d8' : null; });
      const rock = bake(192, 64, (x, y) => { const h = Math.max(...[[40, 34, 40], [110, 52, 58], [160, 26, 30]].map(([c, w, t]) => t * Math.max(0, 1 - (Math.abs(x - c) / w) ** 1.6))) + (hash(x >> 2, 211) - 0.5) * 4, up = 63 - y; return up > h ? null : h - up < 2 ? '#2c4a6e' : '#16294a'; });
      return { deck, plank, side, wall, glass, sail, mast, barrel, crate, rope, iron, gold, map, grate, rug, moon, foam, rock, sea: PAINT.ripple(), shore: PAINT.shore([low], B), lamp: bake(8, 8, (x, y) => (x > 1 && x < 6 && y > 1 && y < 6 ? '#fff4c0' : '#ffb03c')) };
    },
    build(m) {
      m.face('deck', hull, 0, { uv: (x, y) => [x + 768, y + 192] }); m.wall('side', low, hull, SEA - 4, 0, { tint: [1, 0.96, 0.98] }); m.wall('plank', hull.map(([x, y]) => [x * 0.985, y * 0.975]), hull.map(([x, y]) => [x * 0.985, y * 0.975]), 0, 3, { inward: true });
      { const E = 1700 * K; m.quad('sea', [-E, E, SEA], [E, E, SEA], [E, -E, SEA], [-E, -E, SEA], UP, [-E, E, E, -E]); }
      m.grow(K, SEA, () => { for (const s of [-1, 1]) for (const [x0, y0, x1, y1, w] of [[-286, 70, -760, 190, 24], [200, 96, -286, 150, 9]]) { const L = Math.hypot(x1 - x0, y1 - y0), nx = (y1 - y0) / L, ny = -(x1 - x0) / L; m.quad('foam', [x1 - nx * w, s * (y1 - ny * w), SEA + 0.6], [x0 - nx * w * 0.5, s * (y0 - ny * w * 0.5), SEA + 0.6], [x0 + nx * w * 0.5, s * (y0 + ny * w * 0.5), SEA + 0.6], [x1 + nx * w, s * (y1 + ny * w), SEA + 0.6], UP, [-L, 32, 0, 0]); } }); // 배가 가른 물결
      m.quad('shore', [-B, B, SEA + 0.5], [B, B, SEA + 0.5], [B, -B, SEA + 0.5], [-B, -B, SEA + 0.5], UP, [0, B, B, 0], [0.86, 0.96, 1]);
      for (const b of rails) { m.sheet('rope', b.x, b.y, b.turn, b.hw * 2, 0, 18, [0, 0, b.hw * 2, 20], { n: [0, 0.3, 0.9] }); m.box({ ...b, hw: b.hw, hd: 2.4 }, 16, 19, 'plank', { tint: [1.5, 1.4, 1.3] }); }
      m.box({ x: 306 * K + 26, y: 0, hw: 44, hd: 3 }, 10, 15, 'mast', { tint: [1.1, 1, 1] }); m.prism('gold', { x: 306 * K, y: 0, r: 7 }, 2, 20, { n: 8 }); // 뱃머리
      // 선장실
      const wx = -218 * K; for (const b of shell) m.box(b, 0, H, 'wall3'); for (const b of shell) m.face('iron', rectOf(b), 13, { tint: [2.4, 1.6, 1.2] });
      for (const y of [-30.5, 30.5]) m.box({ x: X1, y: y * K, hw: 3, hd: 15.5 * K }, H - 11, H, 'wall3'); m.box({ x: (X0 + X1) / 2, y: 0, hw: 44 * K + 7, hd: Y + 6 }, H, H + 4, 'roof4', { topTint: [1.1, 1.1, 1.1] });
      for (const s of [-1, 1]) for (const x of [-262 * K, -218 * K]) m.sheet('glass3', x, s * (Y + 3.4), 0, 24, 18, 42, [0, 0, 32, 32], { glow: 0.75, n: [0, s, 0] }); m.sheet('glass3', X1 + 3.4, 0, Math.PI / 2, 20, 20, 42, [0, 0, 32, 32], { glow: 0.75, n: [1, 0, 0] });
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) m.box({ x: (-280 + i * 21) * K, y: s * (Y + 2), hw: 2, hd: 2 }, H + 4, H + 16, 'roof4', { tint: [1.3, 1.2, 1.1] }); for (const s of [-1, 1]) m.box({ x: -238 * K, y: s * (Y + 2), hw: 44 * K + 2, hd: 2.4 }, H + 16, H + 19, 'roof4', { tint: [1.4, 1.3, 1.2] });
      m.prism('roof4', { x: wx - 4, y: 0, r: 4 }, H + 4, H + 18, { n: 6 }); { const ring = (r) => ringOf(12, r).map(([a, b]) => [wx, a, H + 24 + b]), a = ring(13), b = ring(10); for (let i = 0; i < 12; i++) { const j = (i + 1) % 12; m.quad('roof4', a[i], a[j], b[j], b[i], [0.7, 0, 0.7], [0, 4, 6, 0], [1.6, 1.4, 1.2]); } for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI, c = Math.cos(t), s = Math.sin(t), q = 17; m.quad('roof4', [wx + 0.4, -c * q - s, H + 24 - s * q + c], [wx + 0.4, c * q - s, H + 24 + s * q + c], [wx + 0.4, c * q + s, H + 24 + s * q - c], [wx + 0.4, -c * q + s, H + 24 - s * q - c], [0.7, 0, 0.7], [0, 3, 34, 0], [1.6, 1.4, 1.2]); } } // 키
      m.decal('rug', -238 * K, 0, 26 * K, 34 * K, 0.5, [0, 0, 64, 96]); m.box(chest, 0, 12, { n: 'crate', e: 'crate', s: 'crate', w: 'crate' }, { tint: [1.1, 0.9, 0.8] }); m.box({ ...chest, hw: 11, hd: 16 }, 12, 17, 'gold', { glow: 0.35 }); m.box(table, 11, 15, 'plank', { tint: [1.5, 1.4, 1.3] }); m.box({ ...table, hw: 9, hd: 15 }, 0, 11, 'plank'); m.decal('map', table.x, table.y, 11, 16, 15.4, [0, 0, 40, 28], { glow: 0.25 });
      // 돛대와 돛
      for (const b of masts) {
        m.prism('mast', b, 0, b.h, { n: 8, grow: 0, grow1: -b.r * 0.35 }); m.prism('iron', { ...b, r: b.r + 2 }, 0, 6, { n: 8 }); const q = sailAt(b.x, b.w, b.z0s, b.z1s);
        for (let i = 0; i < 6; i++) { const [a, d, c, e] = [q[i * 2], q[i * 2 + 1], q[i * 2 + 2], q[i * 2 + 3]]; m.quad('sail', a, c, e, d, [0.5, 0.4, 0.75], [i * 16, 96, i * 16 + 16, 0], undefined, 0.16); }
        for (const [z, w] of [[b.z1s + 1, b.w * 0.95], [b.z0s - 2, b.w]]) m.box({ x: b.x + 2, y: 0, hw: w, hd: 2.4 * K, turn: 1.2 }, z, z + 4, 'mast');
        m.prism('plank', { ...b, r: b.r + 8 }, b.z1s + 10, b.z1s + 20, { n: 8 }); m.sheet('flag', b.x - 17, 0, 0.2, 34, b.h - 18, b.h, [0, 0, 34, 18], { tint: [0.9, 0.2, 0.25], glow: 0.3 });
      }
      for (const b of crates) m.box(b, 0, b.h, 'crate', { topTint: [1.15, 1.1, 1.06] }); for (const b of barrels) m.prism('barrel', b, 0, b.h, { n: 10, top: 'plank', topTint: [1.3, 1.2, 1.1] });
      for (const b of guns) { m.box({ ...b, hw: 8, hd: 12 }, 0, 7, 'plank', { tint: [1.2, 1.1, 1] }); m.box({ x: b.x, y: b.y + b.s * 7, hw: 4.5, hd: 17 }, 6, 14, 'iron', { tint: [0.8, 0.78, 0.8] }); }
      m.decal('grate', 92 * K, K > 1 ? 30 * K : 0, 26, 20, 0.5, [0, 0, 64, 48]); for (const [x, y, z] of lamps) { m.box({ x, y, hw: 3, hd: 3 }, z - 5, z + 4, 'lamp', { glow: 1 }); m.box({ x, y, hw: 4, hd: 4 }, z + 4, z + 6, 'iron'); }
      // 달과 먼 섬
      m.grow(K, SEA, () => { m.sheet('moon', 330, -1180, 0, 230, 250, 480, [0, 0, 96, 96], { glow: 1 }); for (const [x, y, w, h] of [[-760, -900, 620, 190], [760, -980, 500, 150], [-1150, 120, 480, 150], [1180, 300, 560, 170], [200, 1150, 600, 120]]) m.sheet('rock', x, y, Math.atan2(y, x) + Math.PI / 2, w, SEA, SEA + h, [0, 0, 192, 64], { glow: 0.9 }); });
    },
    alias: { wall3: 'wall', roof4: 'plank', glass3: 'glass', flag: 'rug' }, kinds: { sea: 5, shore: 6, wall3: [3, 0], roof4: [4, 0], glass3: [3, 0] },
    slide: { foam: (t) => [(t * 120) % 128, 0] },
  };
}));
