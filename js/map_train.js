'use strict';
// 화물열차: 사막을 달리는 세 칸의 평판차. 가운데 칸의 컨테이너 안으로 들어갈 수 있다. 떨어지면 뒤로 휩쓸려 간다

MAPS.push(sized((K, at) => {
  const D = Math.round(68 * K), LOW = -64, V = 560, LOOP = 640, cars = [[-334, -130], [-104, 104], [130, 334]].map((c) => c.map((v) => v * K)), L = { x: 440 * K, y: 0, hw: 96 * K, hd: 60 * K }; // L 기관차
  const car = ([a, b]) => ({ x: (a + b) / 2, y: 0, hw: (b - a) / 2, hd: D }), links = [-117, 117].map((x) => ({ x: x * K, y: 0, hw: 48 * K, hd: 21 * K }));
  const H = 60, shell = [{ x: 0, y: -36 * K, hw: 70 * K, hd: 3 }, { x: -46 * K, y: 36 * K, hw: 24 * K, hd: 3 }, { x: 46 * K, y: 36 * K, hw: 24 * K, hd: 3 }]; // 컨테이너의 벽. 양 끝과 앞쪽 옆문이 열려 있다
  const crates = at([[-272, -36, 27, 22, 24, 0], [-217, -39, 20, 20, 44, 0], [166, -42, 18, 17, 22, 0], [296, -40, 20, 19, 24, 0], ...(K > 1 ? [[-238, 16, 22, 18, 24, 0], [250, -18, 20, 18, 24, 0]] : [])]).map(([x, y, hw, hd, h]) => ({ x, y, hw, hd, h, top: true })), cargo = { x: 228 * K, y: 36 * K, hw: 46, hd: 20, h: 27, top: true }, drums = at([[-176, 44], [-196, 50], [-306, 46]]).map(([x, y]) => ({ x, y, r: 10, h: 24, top: true }));
  return {
    id: 'train', name: '화물열차', about: '달리는 열차 위의 길고 좁은 싸움터. 칸 사이와 양옆이 모두 낭떠러지이고, 컨테이너 안으로 숨을 수 있습니다.',
    floors: [...cars.map((c) => ({ pts: rectOf(car(c)), skirt: -16, mid: [car(c).x, 0] })), ...links.map((b) => ({ pts: rectOf(b), skirt: -12, mid: [b.x, 0] }))],
    rooms: [{ x0: -70 * K, y0: -36 * K - 3, x1: 70 * K, y1: 36 * K + 3, cut: 13, top: H + 3 }],
    blocks: [...shell.map((b) => ({ ...b, h: H, hc: 260, wall: true, room: 0 })), ...crates, cargo, ...drums, { ...L, h: 78, hc: 300, wall: true, mask: false }],
    spawns: at([K > 1 ? [-180, 10] : [-210, 22], K > 1 ? [190, 4] : [214, -14], [-30, 54], [30, -54], [290, 24], [-290, 8], [-62, -12], [62, 12]]), center: [-230, 16], near: [0.94, 0.55], brink: 24, chips: ['#c98447', '#8f5730', '#5f3a22'], plain: ['#3a3644', '#8a6a50', '#c0562f'],
    sea: { z: LOW + 2, hit(o) { Arena.splash(o.x, o.y, LOW, ['#f0c28a', '#c98a52', '#94603a'], 20); for (let i = 0; i < 34; i++) FX.parts.push({ x: o.x + rand(-8, 8), y: o.y + rand(-8, 8), z: LOW + rand(2, 24), vx: -rand(260, 560), vy: rand(-50, 50), vz: rand(10, 150), g: 380, life: rand(0.4, 0.9), t: 0, color: pick(['#f0c28a', '#c98a52', '#94603a']), size: pick([1, 2, 3]), deep: true }); Sound.slam(); } },
    look: { edge: 0.45, top: [0.84, 0.72, 0.72], side: [0.58, 0.44, 0.5], deep: [0.5, 0.26, 0.26], depth: 420, sky: [0.98, 0.62, 0.42], haze: [0.96, 0.58, 0.42], far: [520, 1500, 1, 0], sun: [-0.6, 0.5, 0.62], sunlight: [0.42, 0.28, 0.14] },
    lights: [{ x: 0, y: 0, z: 50, r: 120, color: '#ffd9a0', k: 0.5, seed: 1, still: true }],
    air: { kind: 'wind', colors: ['#fff0d8', '#f4b67e'] },

    textures() {
      const wood = PAINT.planks(128, 68, 17, ['#b07f54', '#99693f', '#7f5432', '#4a301f'], 41), deck = bake(128, D * 2, ((d) => (x, y) => { const e = Math.min(y, D * 2 - 1 - y), k = ((y % 68) * 128 + x) * 4; return e < 2 ? '#f0c14a' : e < 6 ? ((x + y) >> 3 & 1 ? '#2f2a30' : '#e0a93a') : e < 8 ? '#3a2c26' : '#' + [0, 1, 2].map((i) => d.data[k + i].toString(16).padStart(2, '0')).join(''); })(wood.getContext('2d').getImageData(0, 0, 128, 68)));
      const side = bake(64, 16, (x, y) => (y < 2 ? '#f0c14a' : y > 13 ? '#2a2730' : x % 64 < 3 ? '#6a6674' : x % 16 === 8 && y === 7 ? '#8d8998' : '#4b4856')), steel = PAINT.rough(64, 64, [[0.4, '#2b2833'], [0.6, '#383441'], [9, '#464250']], 42);
      const wheel = bake(32, 32, (x, y) => { const r = Math.hypot(x - 15.5, y - 15.5); return r > 15.5 ? null : r > 13 ? '#8f8b9a' : r > 11 ? '#3a3642' : r < 3.5 ? '#b0acba' : (Math.abs(x - 15.5) < 1.5 || Math.abs(y - 15.5) < 1.5 ? '#6f6b7a' : '#4a4653'); });
      const rib = (a, b, c) => bake(64, 64, (x, y) => { const v = x % 8, t = blot(x, y, 16, 64, 43) + (bayer(x, y) - 0.5) * 0.2; if (y < 4 || y > 59) return y === 0 || y === 60 ? a : c; if (t > 0.86) return '#8a5436'; return v < 1 ? c : v < 4 ? a : v < 5 ? c : b; });
      const plate = bake(64, 64, (x, y) => (x % 32 < 1 || y % 32 < 1 ? '#35313d' : (x + y) % 8 < 2 && (x - y + 64) % 8 < 2 ? '#8b8796' : '#6c6876'));
      const crate = bake(64, 32, (x, y) => { const u = x % 32, e = Math.min(u, 31 - u, y, 31 - y); return e < 1 ? '#5f3a22' : e < 4 ? (e === 1 ? '#dba268' : '#c08148') : Math.abs(u - y) < 3 ? (Math.abs(u - y) === 2 ? '#7a4c2c' : '#c98c52') : y % 7 === 0 ? '#74482a' : blot(x, y * 3, 8, 64, 44) > 0.55 ? '#9a6338' : '#a97042'; });
      const tarp = bake(64, 64, (x, y) => { const t = blot(x, y, 16, 64, 45) * 0.7 + blot(x, y, 8, 64, 46) * 0.3 + (bayer(x, y) - 0.5) * 0.12; return x % 32 < 2 ? '#e9dfc4' : t > 0.6 ? '#4f8a76' : t > 0.42 ? '#427665' : '#345f53'; }), drum = bake(32, 32, (x, y) => (y % 11 < 1 ? '#f2b0a0' : y % 11 > 9 ? '#6e2420' : x % 16 < 3 ? '#e0664c' : x % 16 > 11 ? '#8f3128' : '#bf4636'));
      const loco = bake(192, 80, (x, y) => { // 기관차의 옆면
        if (y > 74) return '#2a2730'; if (y > 46 && y < 56) return (x + y) % 24 < 12 ? '#f2c34a' : '#2f2a34'; if (y < 3) return '#f4a07a';
        if (x > 12 && x < 46 && y > 9 && y < 34) return x < 14 || x > 44 || y < 11 || y > 32 ? '#5a211c' : (x + y) % 20 < 4 ? '#fff0cf' : '#ffd08a'; if (x > 60 && x < 180 && y > 12 && y < 40 && x % 30 > 4 && x % 30 < 28) return y % 5 < 2 ? '#5a211c' : '#9c3a2c';
        return blot(x, y, 16, 192, 47) + (bayer(x, y) - 0.5) * 0.2 > 0.6 ? '#b3452f' : '#c8553a'; });
      const back = bake(128, 80, (x, y) => (y > 74 ? '#2a2730' : y > 46 && y < 56 ? (x + y) % 24 < 12 ? '#f2c34a' : '#2f2a34' : y < 3 ? '#f4a07a' : ((x > 16 && x < 50) || (x > 78 && x < 112)) && y > 9 && y < 32 ? ((x + y) % 20 < 4 ? '#fff0cf' : '#ffd08a') : Math.hypot(Math.abs(x - 63.5) - 44, y - 64) < 5 ? '#ff5a3c' : '#c04e36'));
      const S = 256, sand = bake(S, S, (x, y) => { const t = blot(x * 0.5, y, 32, S / 2, 48) * 0.5 + blot(x, y, 8, S, 49) * 0.35 + blot(x, y, 4, S, 50) * 0.2 + (bayer(x, y) - 0.5) * 0.12; const k = hash(x >> 2, y >> 2, 51); return k > 0.988 ? '#7f8a4a' : t > 0.66 ? '#a8633c' : t > 0.5 ? '#c07a48' : t > 0.36 ? '#d08c55' : '#dd9d64'; });
      const track = bake(64, 136, (x, y) => { const q = Math.abs(Math.abs(y - 67.5) - 30); if (q < 3) return q < 1 ? '#f2e4dc' : '#8c7f86'; if (Math.abs(y - 67.5) < 46 && x % 22 < 9) return x % 22 === 0 ? '#a2714a' : y % 7 === 0 ? '#5a3b28' : '#7a5236'; const e = Math.min(y, 135 - y); if (e < 10 && bayer(x, y) > e / 10) return null; return hash(x >> 1, y >> 1, 52) > 0.6 ? '#9d8478' : hash(x >> 1, y >> 1, 53) > 0.5 ? '#7d675f' : '#8b746a'; });
      const mesa = bake(256, 96, (x, y) => { const tops = [[40, 52, 74], [118, 30, 48], [196, 44, 88]], h = Math.max(...tops.map(([c, w, t]) => { const d = Math.min(Math.abs(x - c), 256 - Math.abs(x - c)); return d < w ? t - (d > w * 0.72 ? (d - w * 0.72) * 2.6 : 0) + (hash(x >> 3, c) - 0.5) * 4 : 0; }), 10 + blot(x, 3, 32, 256, 54) * 14), up = 95 - y; if (up > h) return null; const t = blot(x * 2, 5, 8, 512, 55) * 0.6 + (((up / 9) | 0) % 3) * 0.16 + (bayer(x, y) - 0.5) * 0.14; return h - up < 3 ? '#f0a06a' : t > 0.6 ? '#a8503c' : t > 0.38 ? '#bd6247' : '#d07a52'; });
      const plant = bake(32, 48, (x, y) => { const on = (u0, u1, v0, v1) => x >= u0 && x <= u1 && y >= v0 && y <= v1, body = on(13, 19, 4, 47) || on(4, 8, 14, 27) || on(4, 14, 23, 28) || on(24, 28, 9, 24) || on(18, 28, 20, 25); if (!body) return null; return x % 4 === 1 ? '#3c5f35' : x > 16 && x < 20 ? '#4a7340' : '#6b9a52'; });
      return { deck, side, steel, wheel, ribA: rib('#d4793a', '#b9602c', '#7f3c1e'), ribB: rib('#5f9aa8', '#4a8292', '#2e5966'), plate, crate, tarp, drum, loco, back, sand, track, mesa, plant };
    },
    build(m) {
      for (const c of cars) {
        const b = car(c), g = { ...b, hd: 40 * K }; m.face('deck', rectOf(b), 0, { uv: (x, y) => [x - b.x + 256, y + D] }); m.box(b, -16, 0, { n: 'side', e: 'side', s: 'side', w: 'side' }, { shift: -b.x }); m.box({ ...g, hw: b.hw - 8 }, -34, -16, { n: 'steel', e: 'steel', s: 'steel', w: 'steel' }, { tint: [0.8, 0.8, 0.84] });
        for (const s of [-1, 1]) for (const x of [-b.hw + 24, -b.hw + 58, b.hw - 58, b.hw - 24]) { const X = b.x + x, y = s * 42 * K; m.quad('wheel', [X - 15, y, LOW + 1], [X + 15, y, LOW + 1], [X + 15, y, LOW + 31], [X - 15, y, LOW + 31], [0, s, 0], [0, 32, 32, 0]); }
      }
      for (const b of links) { m.box(b, -7, 0, 'plate'); m.box({ ...b, hd: 6, hw: 30 * K }, -24, -7, 'steel'); }
      // 컨테이너
      for (const b of shell) { m.box(b, 0, H, { n: 'ribA3', e: 'ribA3', s: 'ribA3', w: 'ribA3', top: 'ribA3' }); m.face('steel', rectOf(b), 13, { tint: [2.2, 1.5, 1.1] }); }
      m.box({ x: 0, y: 36 * K, hw: 22 * K, hd: 3 }, H - 12, H, 'ribA3'); m.box({ x: 0, y: 0, hw: 70 * K + 1, hd: 36 * K + 4 }, H, H + 3, 'ribA4', { topTint: [1.1, 1.08, 1.05] });
      for (const s of [-1, 1]) for (const k of [-1, 1]) m.box({ x: s * (70 * K + 10), y: k * (36 * K + 7), hw: 13, hd: 1.5, turn: s * k * 0.55 }, 0, H - 4, 'ribA', { tint: [0.9, 0.9, 0.9] }); // 열려 있는 문짝
      // 짐
      for (const b of crates) { const n = Math.max(1, Math.round(b.h / 23)), h = b.h / n; for (let i = 0; i < n; i++) m.box(b, i * h, (i + 1) * h, { n: 'crate', e: 'crate', s: 'crate', w: 'crate', top: 'crate' }, { topTint: [1.1, 1.06, 1] }); }
      { const a = rectOf(cargo), t = rectOf(cargo, -5); m.wall('tarp', a, a, 0, 18); m.wall('tarp', a, t, 18, 27, { tint: [1.1, 1.1, 1.1] }); m.face('tarp', t, 27, { tint: [1.16, 1.16, 1.12] }); }
      for (const b of drums) m.prism('drum', b, 0, b.h, { n: 10, top: 'steel', topTint: [2.1, 1.1, 1] });
      // 기관차
      m.grow(K, LOW, () => { const L = { x: 440, y: 0, hw: 96, hd: 58 }; m.box(L, -10, 78, { n: 'locox', s: 'locox', e: 'backx', w: 'backx' }, { shift: -L.x + 96 }); m.box({ ...L, hd: 60 }, 78, 82, { n: 'steelx', e: 'steelx', s: 'steelx', w: 'steelx', top: 'platex' }, { topTint: [1.1, 0.8, 0.75] }); m.box({ x: 400, y: 0, hw: 34, hd: 40 }, 82, 92, 'steelx', { tint: [1.4, 1.1, 1.1] }); m.box({ x: 486, y: 0, hw: 20, hd: 30 }, 82, 96, 'steelx', { tint: [1.5, 1.2, 1.2] }); m.box({ ...L, hw: 90, hd: 40 }, LOW, -10, { n: 'steelx', s: 'steelx', w: 'steelx' }, { tint: [0.7, 0.7, 0.7] }); }, 1 + (K - 1) * 0.4);
      // 땅, 철길, 지나가는 풍경
      { const E = 2000 * K; m.quad('sand', [-E, E, LOW], [E, E, LOW], [E, -E, LOW], [-E, -E, LOW], UP, [-E, E, E, -E]); m.decal('track', 0, 0, E, 68 * K, LOW + 0.6, [0, 0, E * 2, 136]); }
      for (let k = -3; k <= (K > 1 ? 5 : 4); k++) {
        const X = k * LOOP;
        for (const [x, y] of [[40, -210 * K], [360, -210 * K]]) { m.prism('crate9', { x: X + x, y, r: 4 }, LOW, LOW + 150, { n: 6, tint: [0.62, 0.52, 0.5], cap: false }); m.box({ x: X + x, y, hw: 3, hd: 26 }, LOW + 130, LOW + 136, 'crate9', { tint: [0.6, 0.5, 0.48] }); for (const s of [-20, 20]) for (let i = 0; i < 4; i++) { const a = i / 4, b = (i + 1) / 4, sag = (t) => LOW + 136 - Math.sin(t * Math.PI) * 16, q = (t) => X + x + t * 320; m.quad('steel9', [q(a), y + s, sag(a)], [q(b), y + s, sag(b)], [q(b), y + s, sag(b) + 1.6], [q(a), y + s, sag(a) + 1.6], [0, 1, 0], [0, 2, 8, 0]); } }
        for (let i = 0; i < 9; i++) { const x = X + hash(i, 61) * LOOP, near = i < 4, y = (near ? 150 + hash(i, 62) * 260 : -270 - hash(i, 62) * 520) * K, q = 0.8 + hash(i, 63) * 0.7; if (i % 3 === 1) { const r = 12 + hash(i, 64) * 16, ring = (k) => ringOf(7, (a, j) => r * k * (0.8 + hash(i, j, 65) * 0.3), i).map(([u, v]) => [u + x, v + y]); m.wall('sand9', ring(1.1), ring(0.7), LOW, LOW + r, { tint: [0.84, 0.7, 0.68] }); m.face('sand9', ring(0.7), LOW + r, { tint: [1.05, 0.95, 0.9] }); } else { m.sheet('plant9', x, y, 0.3, 32 * q, LOW, LOW + 48 * q, [0, 0, 32, 48]); m.sheet('plant9', x, y, 1.87, 32 * q, LOW, LOW + 48 * q, [0, 0, 32, 48]); } }
      }
      m.grow(K, LOW, () => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, R = 1180; m.sheet('mesa', Math.cos(a) * R, Math.sin(a) * R, a + Math.PI / 2, 640, LOW, LOW + 190 + hash(i, 66) * 70, [0, 0, 256, 96], { glow: 0.4 }); } });
    },
    alias: { ribA3: 'ribA', ribA4: 'ribA', locox: 'loco', backx: 'back', steelx: 'steel', platex: 'plate', crate9: 'crate', steel9: 'steel', sand9: 'sand', plant9: 'plant' },
    kinds: { ribA3: [3, 0], ribA4: [4, 0], locox: 1, backx: 1, steelx: 1, platex: 1 },
    slide: { sand: (t) => [(t * V) % 256, 0], track: (t) => [(t * V) % 704, 0], wheel: () => [0, 0] },
    move: Object.fromEntries(['crate9', 'steel9', 'sand9', 'plant9'].map((k) => [k, (t) => [-((t * V) % LOOP), 0, 0]])),
  };
}));
