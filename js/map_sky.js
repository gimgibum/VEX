'use strict';
// 하늘섬: 구름 위에 떠 있는 네 개의 섬과 그 사이의 다리. 바람이 솟는 자리를 밟으면 다른 섬까지 날아간다

MAPS.push(sized((K, at) => {
  const isle = (x, y, r, seed, n = 30) => rough(ringOf(n, (a, i) => r * (0.94 + hash(i >> 1, seed) * 0.12), seed).map(([u, v]) => [x + u * 1.06, y + v]), 16, 2, seed), CLOUD = -270, J = (1 + K) / 2, W = 2 * Math.round(384 * K), Hh = 2 * Math.round(256 * K), ox = W / 2, oy = Hh / 2 + Math.round(60 * K); // W, Hh 바닥 무늬의 크기와 그 안의 원점
  const isles = [{ x: 0, y: 28, r: 128, s: 1 }, { x: -252, y: 4, r: 80, s: 2 }, { x: 252, y: -4, r: 80, s: 3 }, { x: 0, y: -196, r: 72, s: 4 }].map((q) => ({ x: q.x * K, y: q.y * K, r: q.r * K, s: q.s })).map((q) => ({ ...q, pts: isle(q.x, q.y, q.r, q.s, Math.round(15 * K) * 2) }));
  const bridges = [{ x: -152, y: 14, hw: 62, hd: 23, turn: 0.1 }, { x: 152, y: 10, hw: 62, hd: 23, turn: -0.1 }, { x: 0, y: -118, hw: 50, hd: 23, turn: Math.PI / 2 }].map((b) => ({ ...b, x: b.x * K, y: b.y * K, hw: b.hw * K, hd: b.hd * J }));
  const pillars = at([[-74, -34, 62], [74, -34, 44], [-78, 92, 30], [80, 90, 66], ...(K > 1 ? [[-16, -42, 38], [22, 134, 54], [-282, 44, 50], [286, 24, 34]] : [])]).map(([x, y, h]) => ({ x, y, r: 10, h })), fallen = { x: 262 * K, y: -40 * K, hw: 34, hd: 9, turn: 0.3, h: 17, top: true }, altar = { x: 0, y: -238 * K, hw: 28, hd: 14, h: 22, top: true }, trees = at([[-48, -214, 46], [48, -216, 40], ...(K > 1 ? [[-216, -46, 44], [56, 118, 42]] : [])]), stone = { x: -286 * K, y: -28 * K, r: 19, h: 24, top: true };
  const pads = at([[-246, 42], [250, 42], [0, 110], ...(K > 1 ? [[0, -170]] : [])]).map(([x, y]) => ({ x, y, r: 18, vz: 480 * Math.sqrt(K), color: '#7ff0e0' }));
  return {
    id: 'sky', name: '하늘섬', about: '구름 위의 네 섬이 다리로 이어져 있습니다. 바람이 솟는 자리를 밟으면 높이 떠올라 섬 사이를 건널 수 있습니다.',
    floors: [...isles.map((q) => ({ pts: q.pts, skirt: -130, taper: 0.45, mid: [q.x, q.y] })), ...bridges.map((b) => ({ pts: rectOf(b), skirt: -8, mid: [b.x, b.y] }))],
    blocks: [...pillars, fallen, altar, stone, ...trees.map(([x, y, h]) => ({ x, y, r: 6, h: h + 40, ghost: 0.7, pieces: [[-20, 0, 20].flatMap((u) => [[x + u, y - 12, h], [x + u, y + 16, h], [x + u * 0.8, y, h + 24]]), [[x - 4, y, 0], [x + 4, y, 0], [x - 4, y, h], [x + 4, y, h]]] }))], pads, spawns: at([[-250, -4], [250, 4], [-50, 40], [50, 20], [-16, -200], [-20, -60], [16, 84], [44, -48]]), center: [0, 34], near: [0.88, 0.82], brink: 21, chips: ['#e8e2d4', '#b8b0a4', '#8d867e'], plain: ['#8a6a4c', '#79b85a', '#e8f6ff'],
    sea: { z: CLOUD, hit(o) { Arena.splash(o.x, o.y, CLOUD, ['#ffffff', '#e4f4ff', '#b9def7'], 40); Sound.hiss(300, 1400, 0.3, 0.6, 0.5); } },
    look: { edge: 0.15, top: [0.9, 0.92, 0.94], side: [0.6, 0.64, 0.76], deep: [0.6, 0.78, 0.95], depth: 520, sky: [0.46, 0.74, 0.96], haze: [0.62, 0.83, 0.98], far: [560, 1700, 1, 0], sun: [-0.45, 0.5, 0.74], sunlight: [0.26, 0.23, 0.14], ramp: ['#9dcdf0', '#c0e1f8', '#e6f5ff', '#ffffff'], flow: [9, 2, -5, 3] },
    air: { kind: 'glint', colors: ['#ffffff', '#d8fff4'] },

    textures() {
      const d = distMap(isles.map((q) => q.pts), -ox, -oy, W, Hh);
      const grass = bake(W, Hh, (px, py) => {
        const x = px - ox + 0.5, y = py - oy + 0.5, e = d(x, y); if (e < 1.5) return '#3f7a34'; if (e < 4) return '#a9e070';
        const t = blot(px, py, 32, 256, 71) * 0.5 + blot(px, py, 8, 256, 72) * 0.35 + blot(px, py, 4, 256, 73) * 0.2 + (bayer(px, py) - 0.5) * 0.12, cy = y - 34 * K, r = Math.hypot(x, cy), worn = blot(px, py, 8, 256, 74);
        const tile = (u, v, n) => (((u % n) + n) % n < 1 || ((v % n) + n) % n < 1 ? '#8f897c' : hash(Math.floor(u / n), Math.floor(v / n), 75) + worn * 0.5 > 0.9 ? '#c9c2b2' : '#dbd5c6');
        if (r < 58 && worn < 0.74) { if (r > 55 || (r > 36 && r < 38)) return '#8f897c'; const a = (Math.atan2(cy, x) / TAU) * (r > 37 ? 16 : 8); if (((a % 1) + 1) % 1 < (r > 37 ? 16 : 8) / (TAU * r)) return '#8f897c'; if (r < 14) return r > 12 ? '#8f897c' : '#5fc8b8'; return hash(Math.floor(a), r > 37 ? 1 : 0, 76) > 0.5 ? '#cfc8b8' : '#ddd7c8'; }
        if (e > 8 && worn < 0.66 && ((Math.abs(y - 14 * K) < 15 && Math.abs(x) > 50 && Math.abs(x) < 270 * K) || (Math.abs(x) < 15 && cy < -54 && y > -196 * K))) return tile(x + 1000, y + 1000, 14);
        const f = hash(px >> 1, py >> 1, 77); if (f > 0.994 && e > 10) return f > 0.998 ? '#ffffff' : f > 0.996 ? '#ffd76a' : '#ff9ac0';
        return t > 0.66 ? '#4f9a3f' : t > 0.5 ? '#63b04a' : t > 0.36 ? '#78c257' : '#8dd066';
      });
      const turf = bake(64, 24, (x, y) => { const h = 7 + hash(x >> 1, 78) * 9; return y < 2 ? '#a9e070' : y < h ? (y > h - 2 ? '#35702f' : '#56a344') : blot(x, y, 8, 64, 79) > 0.5 ? '#8a6240' : '#9c7048'; });
      const rock = bake(128, 128, (x, y) => { const s = blot(x, y * 0.35, 8, 128, 80) * 0.5 + blot(x, y, 16, 128, 81) * 0.35 + blot(x, y, 4, 128, 82) * 0.25 + (bayer(x, y) - 0.5) * 0.1; return s > 0.7 ? '#b89a80' : s > 0.54 ? '#a08268' : s > 0.42 ? '#846851' : '#67503f'; });
      const marble = bake(64, 64, (x, y) => { const v = x % 8; return y % 32 < 2 ? '#a39c90' : v < 1 ? '#a8a194' : v < 3 ? '#f4efe4' : blot(x, y, 8, 64, 83) > 0.66 ? '#c9c2b2' : '#e2dccf'; }), slab = PAINT.brick(64, 64, 32, 16, ['#f0ebdf', '#ddd6c8', '#c7bfb0', '#958d80'], 84);
      const water = bake(64, 64, (x, y) => { const t = blot(x, y * 0.25, 4, 64, 85); return t > 0.62 ? '#ffffff' : t > 0.44 ? '#c8efff' : t > 0.3 ? '#8fd6f8' : '#6cc0ee'; }), gust = bake(48, 48, (x, y) => { const u = x - 23.5, v = y - 23.5, r = Math.hypot(u, v), a = Math.atan2(v, u) / TAU; if (r > 23) return null; const k = (((a * 3 + r * 0.07) % 1) + 1) % 1; return r > 21 ? '#ffffff' : k < 0.28 ? '#ffffff' : k < 0.4 ? '#a8f4e8' : bayer(x, y) < 0.25 ? '#5cc9ba' : null; });
      const leaf = PAINT.rough(64, 64, [[0.38, '#e77fa8'], [0.54, '#f39dbd'], [0.68, '#fbbdd2'], [9, '#ffe0ea']], 86, [16, 8, 4]), bark = PAINT.rough(16, 32, [[0.5, '#6b4632'], [9, '#86593e']], 87, [8, 4, 4], 0.25);
      return { grass, turf, rock, marble, slab, water, gust, leaf, bark, cloud: PAINT.noise(), deck: PAINT.planks(64, 64, 11, ['#d49a5c', '#bb7f45', '#9e6637', '#5c3a20'], 88), rope: bake(16, 16, (x, y) => (y < 3 ? ((x + y) % 4 < 2 ? '#e8d3a0' : '#b0935c') : x % 16 < 3 ? '#8a5a34' : null)) };
    },
    build(m) {
      const rock = (q, pts, tex, k0, deep, seed, tint) => { const at = (k, j) => pts.map(([x, y], i) => { const s = k * (0.92 + hash(i >> 1, j, seed) * 0.16); return [q.x + (x - q.x) * s, q.y + (y - q.y) * s]; }), a = at(0.86, 1), b = at(0.56, 2), c = at(0.14, 3); m.wall(tex + 'turf', pts.map(([x, y]) => [q.x + (x - q.x) * 0.97, q.y + (y - q.y) * 0.97]), pts, k0 - 20, k0, { v: 24, tint }); m.wall(tex + 'rock', a, pts.map(([x, y]) => [q.x + (x - q.x) * 0.97, q.y + (y - q.y) * 0.97]), k0 - deep * 0.3, k0 - 20, { tint }); m.wall(tex + 'rock', b, a, k0 - deep * 0.66, k0 - deep * 0.3, { tint }); m.wall(tex + 'rock', c, b, k0 - deep, k0 - deep * 0.66, { tint }); };
      isles.forEach((q) => { m.face('grass', q.pts, 0, { uv: (x, y) => [x + ox, y + oy] }); rock(q, q.pts, '', 0, q.r * 1.45, q.s); });
      for (const b of bridges) { const c = Math.cos(b.turn), s = Math.sin(b.turn); m.face('deck', rectOf(b), 0.8, { uv: (x, y) => [(y - b.y) * c - (x - b.x) * s + 32, (x - b.x) * c + (y - b.y) * s + 128] }); m.wall('deck', rectOf(b), rectOf(b), -6, 0.8, { tint: [0.7, 0.66, 0.66] }); for (const k of [-1, 1]) m.sheet('rope', b.x - s * k * b.hd, b.y + c * k * b.hd, b.turn, b.hw * 2 - 10, 0, 11, [0, 0, b.hw * 2 - 10, 16]); }
      for (const p of pillars) { m.prism('slab', { ...p, r: 13 }, 0, 5); m.prism('marble', { ...p, r: 9 }, 5, p.h - 5, { n: 10 }); m.prism('slab', { ...p, r: 12.5 }, p.h - 5, p.h, { topTint: [1.1, 1.1, 1.08] }); }
      { const c = Math.cos(fallen.turn), s = Math.sin(fallen.turn), n = 10; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, P = (t, u) => [fallen.x + c * u - s * Math.cos(t) * 9, fallen.y + s * u + c * Math.cos(t) * 9, 8.5 + Math.sin(t) * 9], mid = (a + b) / 2; m.quad('marble', P(a, -fallen.hw), P(a, fallen.hw), P(b, fallen.hw), P(b, -fallen.hw), [-s * Math.cos(mid), c * Math.cos(mid), Math.sin(mid)], [i * 6, 0, i * 6 + 6, 64]); for (const u of [-1, 1]) m.tri('slab', [fallen.x + c * u * fallen.hw, fallen.y + s * u * fallen.hw, 8.5], P(a, u * fallen.hw), P(b, u * fallen.hw), [c * u, s * u, 0], [[16, 8], [10, 4], [22, 12]]); } }
      m.box({ ...altar, hw: altar.hw + 6, hd: altar.hd + 6 }, 0, 4, 'slab'); m.box(altar, 4, altar.h, 'slab', { topTint: [1.1, 1.1, 1.08] });
      { const ring = (k) => ringOf(7, (a, i) => stone.r * k * (0.92 + hash(i, 89) * 0.14), 1).map(([u, v]) => [u + stone.x, v + stone.y]); m.wall('rock', ring(1.1), ring(0.84), 0, stone.h); m.face('rock', ring(0.84), stone.h, { uv: (x, y) => [x + 600, y + 600], tint: [1.2, 1.2, 1.2] }); }
      for (const p of pads) m.decal('gust', p.x, p.y, p.r + 3, p.r + 3, 0.6, [0, 0, 48, 48], { glow: 0.6 });
      // 벚나무(뒤쪽 섬의 양옆), 떨어지는 물줄기
      for (const [x, y, h] of trees) { m.prism('bark', { x, y, r: 4 }, 0, h, { n: 6, grow1: -1.5, cap: false }); for (const [u, v, w, r] of [[0, 0, 0, 24], [-15, 6, -6, 15], [14, 5, -4, 16]]) { const ring = (k) => ringOf(8, (a, i) => r * k * (0.9 + hash(i, x, 90) * 0.2), 0.3).map(([a, b]) => [a + x + u, b * 0.9 + y + v]); m.wall('leaf', ring(0.65), ring(1), h + w - 4, h + w + 6, { tint: [0.84, 0.8, 0.9] }); m.wall('leaf', ring(1), ring(0.66), h + w + 6, h + w + 19); m.face('leaf', ring(0.66), h + w + 19, { tint: [1.1, 1.1, 1.1] }); } }
      const fall = (x, y, a, w, z0, z1) => m.sheet('water', x, y, a, w, z0, z1, [0, 0, w, z1 - z0], { glow: 0.5 }); fall(-310 * K, 46 * K, 2.2, 20, CLOUD, -1); fall(300 * K, 58 * K, 0.9, 16, CLOUD, -1);
      { const E = 2000 * K; m.quad('cloud', [-E, E, CLOUD], [E, E, CLOUD], [E, -E, CLOUD], [-E, -E, CLOUD], UP, [-E / 2, E / 2, E / 2, -E / 2]); }
      // 멀리 떠 있는 섬들
      m.grow(K, CLOUD, () => { for (let i = 0; i < 16; i++) { const a = hash(i, 91) * TAU, r = 480 + hash(i, 92) * 620, q = { x: Math.cos(a) * r, y: Math.sin(a) * r }, size = 28 + hash(i, 93) * 54, z = -150 + hash(i, 94) * 190, pts = isle(q.x, q.y, size, i + 20, 14); m.face('xgreen', pts, z, { uv: (x, y) => [x + 900, y + 900], tint: [0.5, 1.05, 0.5] }); rock(q, pts, 'x', z, size * 1.3, i + 20); if (i % 3 === 0) m.sheet('xwater', q.x, q.y + size * 0.96, 0, 14, CLOUD, z, [0, 0, 14, z - CLOUD], { glow: 0.5 }); } });
    },
    alias: { xturf: 'turf', xrock: 'rock', xwater: 'water', xgreen: 'leaf' }, kinds: { cloud: 5, xturf: 1, xrock: 1, xwater: 1, xgreen: 1 },
    slide: { water: (t) => [0, -((t * 150) % 64)], xwater: (t) => [0, -((t * 150) % 64)] },
    begin: () => ({ puff: 0 }),
    tick(dt, run) { if ((run.puff -= dt) > 0) return; run.puff = 0.09; for (const p of pads) { const a = rand(TAU), r = rand(4, p.r); FX.parts.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: 1, vx: 0, vy: 0, vz: rand(50, 110), g: 0, life: rand(0.4, 0.8), t: 0, color: pick(['#ffffff', '#a8f4e8']), size: 1 }); } },
  };
}));
