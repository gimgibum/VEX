'use strict';
// 모래섬: 얕은 바다에 둘러싸인 섬. 야자수와 바위가 있고, 나무다리가 바다 쪽으로 뻗어 있다

MAPS.push(sized((K, at) => {
  const S = 2 * Math.round(256 * K), B = Math.round(290 * K), isle = rough(at([[-124, -166], [-98, -192], [-39, -206], [33, -212], [52, -203], [101, -190], [111, -171], [144, -155], [173, -139], [189, -107], [196, -75], [175, -50], [181, -32], [205, -21], [220, 0], [225, 37], [212, 75], [189, 102], [181, 123], [190, 157], [170, 185], [137, 189], [108, 192], [85, 208], [55, 214], [33, 189], [16, 176], [3, 182], [-33, 198], [-65, 192], [-88, 176], [-91, 150], [-114, 134], [-170, 91], [-205, 67], [-218, 37], [-209, 7], [-189, -16], [-183, -32], [-196, -48], [-221, -54], [-223, -80], [-199, -112], [-176, -139]]), 14, 2.2, 4); // S 바닥 무늬의 크기, B 물가 무늬의 크기
  const pier = { x: -172 * K, y: 134 * K, hw: 76 * K, hd: 29 * (1 + K) / 2, turn: Math.atan2(81, -65) }, SEA = -20;
  const palms = [{ x: -152, y: -112, lean: 0.5, h: 84 }, { x: 126, y: -142, lean: 2.6, h: 78 }, { x: 166, y: 62, lean: -0.5, h: 82 }, ...(K > 1 ? [{ x: -44, y: 62, lean: 1.2, h: 80 }, { x: 52, y: -66, lean: -2, h: 86 }, { x: 20, y: 168, lean: 0.4, h: 78 }] : [])].map((p) => ({ ...p, x: p.x * K, y: p.y * K })), rocks = [...at([[-82, -150, 23, 27, 7], [163, -101, 18, 22, 7], [128, 128, 24, 27, 7], ...(K > 1 ? [[40, 30, 23, 26, 7], [-164, 30, 20, 24, 7]] : [])]), [-82 * K - 30, -150 * K + 12, 11, 13, 6], [128 * K - 30, 128 * K + 15, 13, 14, 6], ...(K > 1 ? [[40 * K - 28, 30 * K + 12, 12, 13, 6]] : [])];
  // 야자수의 모양. 줄기는 휘어 있고 잎은 여덟 갈래로 늘어진다
  const trunk = (p, t) => { const b = 16 * t * t; return [p.x + Math.cos(p.lean) * b, p.y + Math.sin(p.lean) * b, p.h * t]; };
  const leaves = (p) => { const [x, y, z] = trunk(p, 1); return Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + p.lean, long = 0.88 + hash(i, p.h) * 0.26, c = Math.cos(a), s = Math.sin(a); return [[0, 2, 5], [13, 8, 8], [27, 6, 9], [39, -5, 7], [47, -19, 2]].map(([r, up, w]) => ({ at: [x + c * r * long, y + s * r * long, z + up], side: [-s * w, c * w] })); }); };
  const posts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const c = Math.cos(pier.turn), s = Math.sin(pier.turn), a = u * (pier.hw - 4), b = v * (pier.hd - 1); return [pier.x + a * c - b * s, pier.y + a * s + b * c, u]; });
  return {
    id: 'sand', name: '모래섬', about: '바다로 둘러싸인 섬. 바위 위에 올라설 수 있고, 좁은 나무다리 위에서는 밀려나기 쉽습니다.',
    floors: [{ pts: isle, skirt: SEA }, { pts: rectOf(pier), skirt: SEA, mid: [pier.x, pier.y] }],
    blocks: [
      ...palms.map((p) => ({ x: p.x, y: p.y, r: 7, h: p.h, ghost: 0.75, pieces: [[0, 0.5, 1].flatMap((t) => { const [x, y, z] = trunk(p, t); return [[x - 5, y, z], [x + 5, y, z], [x, y - 5, z], [x, y + 5, z]]; }), ...leaves(p).map((l) => l.flatMap(({ at: [x, y, z], side: [u, v] }) => [[x - u, y - v, z], [x + u, y + v, z]]))] })),
      ...rocks.map(([x, y, r, h]) => ({ x, y, r, h, top: true })),
      ...posts.filter((p) => p[2] > 0).map(([x, y]) => ({ x, y, r: 5, h: 15 })),
    ],
    spawns: at([[-96, -20], [98, 20], [10, -120], [0, 112], K > 1 ? [150, 96] : [140, 80], [104, -104], [-108, 88], [4, -10]]), brink: 40, chips: ['#c98f45', '#a8733a', '#8d929f'], plain: ['#a8733a', '#f5cd78', '#8a5a2c'],
    sea: { z: SEA, hit(o) { Arena.splash(o.x, o.y, SEA, ['#e8fffb', '#5fe3e0', '#27c3cc', '#ffffff'], 46); Sound.splat(); Sound.hiss(500, 2600, 0.3, 0.5, 0.7); } },
    look: { edge: 0.22, top: [0.94, 0.9, 0.84], side: [0.56, 0.52, 0.56], deep: [0.03, 0.42, 0.56], sky: [0.5, 0.82, 0.92], haze: [0.5, 0.82, 0.92], far: [520, 1500, 1, 0], sun: [-0.5, 0.45, 0.74], sunlight: [0.3, 0.26, 0.16], ramp: ['#0b86b0', '#129cc0', '#25bccb', '#7beae6'], flow: [7, 3, -6, 4] },
    air: { kind: 'glint', colors: ['#ffffff', '#fff3c8'] },

    textures() {
      const d = distMap([isle], -S / 2, -S / 2, S, S), shade = [...palms.map((p) => [p.x + 26, p.y - 14, 40, 22]), ...rocks.map(([x, y, r]) => [x + r * 0.5, y - r * 0.1, r * 1.35, r * 1.05])];
      const sand = bake(S, S, (px, py) => {
        const x = px - S / 2 + 0.5, y = py - S / 2 + 0.5, e = d(x, y); if (e < 1.4) return '#8a5a2c'; if (e < 3.4) return '#ffe9a8';
        const dust = (bayer(px, py) - 0.5) * 0.14, big = blot(px, py, 64, S, 2), spot = blot(px * 0.55, py, 8, S * 0.55, 3) * 0.62 + blot(px * 0.7, py, 4, S * 0.7, 4) * 0.38; // 옆으로 길쭉한 얼룩이 군데군데 모여 있다
        const dark = shade.some(([a, b, w, h]) => ((x - a) / w) ** 2 + ((y - b) / h) ** 2 < 1);
        const tone = spot + big * 0.34 + dust > 0.86 ? 0 : spot + dust > 0.6 && big > 0.42 ? 1 : blot(px, py, 16, S, 5) + dust > 0.62 ? 2 : e < 15 && blot(px, py, 8, S, 6) + dust > 0.5 ? 1 : 3;
        return dark ? ['#c98a4e', '#cf9f58', '#d4a75e', '#cfa259'][tone] : ['#f2aa62', '#f6c171', '#fbdb8e', '#f7cf7c'][tone];
      });
      const bank = bake(64, 24, (x, y) => { const s = blot(x, y * 0.3, 4, 64, 7) * 0.7 + blot(x, y, 8, 64, 8) * 0.3; return y < 2 ? '#8a5a2c' : y > 19 ? '#6e4a2c' : s > 0.62 ? '#d9a355' : s > 0.4 ? '#c08843' : '#99683a'; });
      const stone = bake(128, 128, (x, y) => { const s = blot(x, y, 16, 128, 9) * 0.6 + blot(x, y, 4, 128, 10) * 0.35 + (bayer(x, y) - 0.5) * 0.1; return s > 0.62 ? '#b9bcc8' : s > 0.45 ? '#9da1ae' : s > 0.33 ? '#838795' : '#6a6d7c'; });
      const bark = bake(32, 16, (x, y) => { const v = (y + ((x >> 3) & 1)) % 8; return v === 0 ? '#5f3a20' : v === 1 ? '#b98049' : hash(x >> 1, y >> 2, 3) > 0.7 ? '#8a5730' : '#a06a3a'; });
      const leaf = bake(64, 16, (x, y) => { const v = Math.abs(y - 7.5), cut = x % 6 < 2 ? 2.5 : 0; if (v > 7.5 - cut - (x > 52 ? (x - 52) * 0.5 : 0)) return null; return v < 1 ? '#a4e85a' : v > 5.5 - cut || (x + y) % 6 < 1 ? '#1d6a34' : y < 7.5 ? '#4cbf4a' : '#2f9a42'; });
      const grass = bake(32, 16, (x, y) => { const h = 6 + hash(x >> 1, 3) * 9 - Math.abs(x - 15.5) * 0.32; return 15 - y < h ? (15 - y > h - 2 ? '#8fdc55' : hash(x >> 1, 5) > 0.5 ? '#3f9f3f' : '#2c7f3a') : null; });
      return { sand, bank, stone, bark, leaf, grass, deck: PAINT.planks(64, 64, 10, ['#c98447', '#b06e38', '#96592c', '#57301a'], 5), wood: PAINT.rough(32, 32, [[0.35, '#6b3f22'], [0.55, '#8a542c'], [9, '#a4683a']], 6, [8, 4, 4], 0.25), sea: PAINT.ripple(), shore: PAINT.shore([isle], B) };
    },
    build(m) {
      m.face('sand', isle, 0, { uv: (x, y) => [x + S / 2, y + S / 2] }); m.wall('bank', isle, isle, SEA - 3, 0);
      { const E = 1700 * K; m.quad('sea', [-E, E, SEA], [E, E, SEA], [E, -E, SEA], [-E, -E, SEA], UP, [-E, E, E, -E]); }
      m.quad('shore', [-B, B, SEA + 0.5], [B, B, SEA + 0.5], [B, -B, SEA + 0.5], [-B, -B, SEA + 0.5], UP, [0, B, B, 0], [0.9, 1, 0.98]);
      // 나무다리
      const c = Math.cos(pier.turn), s = Math.sin(pier.turn), deck = rectOf({ ...pier, x: pier.x + c * 13, y: pier.y + s * 13, hw: pier.hw - 13 }), on = (x, y) => { const dx = x - pier.x, dy = y - pier.y; return [dy * c - dx * s + 32, dx * c + dy * s + 90]; };
      m.face('deck', deck, 0.6, { uv: on }); m.wall('wood', deck, deck, -6, 0.6);
      for (const [x, y, u] of posts) m.prism('wood', { x, y, r: 5 }, SEA - 4, u > 0 ? 15 : 0, { topTint: [1.25, 1.2, 1.1] });
      // 바위: 아래가 넓고 위가 평평한 돌
      for (const [x, y, r, h, n] of rocks) { const ring = (k, z) => ringOf(n, (a, i) => r * k * (0.93 + hash(i, r) * 0.14), hash(r, h)).map(([u, v]) => [u + x, v + y]), a = ring(1.16, 0), b = ring(1.04, h * 0.6), t = ring(0.86, h); m.wall('stone', a, b, 0, h * 0.6, { tint: [0.8, 0.8, 0.86] }); m.wall('stone', b, t, h * 0.6, h, { tint: [0.95, 0.95, 1] }); m.face('stone', t, h, { uv: (u, v) => [u + 300, v + 300], tint: [1.12, 1.12, 1.14] }); }
      for (const p of palms) {
        const at = (t, r) => { const [x, y, z] = trunk(p, t); return [ringOf(6, r).map(([u, v]) => [u + x, v + y]), z]; };
        for (let i = 0; i < 6; i++) { const [a, z0] = at(i / 6, 7 - i * 0.45), [b, z1] = at((i + 1) / 6, 6.4 - i * 0.45); m.wall('bark', a, b, z0, z1); }
        for (const l of leaves(p)) for (let i = 0; i < 4; i++) { const a = l[i], b = l[i + 1], P = (q, k) => [q.at[0] + q.side[0] * k, q.at[1] + q.side[1] * k, q.at[2] - Math.abs(k) * 2]; m.quad('leaf', P(a, -1), P(b, -1), P(b, 1), P(a, 1), [0, 0, 1], [i * 16, 0, i * 16 + 16, 16], i > 2 ? [0.85, 0.9, 0.8] : [1, 1, 1]); }
        const [x, y, z] = trunk(p, 1); for (const [u, v] of [[5, 4], [-5, 3], [0, -6]]) m.prism('bark', { x: x + u, y: y + v, r: 3.6 }, z - 7, z, { n: 6, tint: [0.65, 0.5, 0.42] });
        for (const [u, v, a] of [[0, 6, 0.2], [-9, 2, 0.9], [9, 3, -0.7], [2, -6, 0.1]]) m.sheet('grass', p.x + u, p.y + v, a, 26, 0, 13, [0, 0, 32, 16]);
      }
    },
    kinds: { sea: 5, shore: 6 },
  };
}));
