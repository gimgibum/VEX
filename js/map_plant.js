'use strict';
// 제철 공장: 쇳물 위의 철판 작업장. 컨베이어 벨트 둘이 서로 반대쪽으로 흘러 끝에서 쇳물로 떨어뜨리고, 벨트 위에서는 프레스가 내려찍는다

MAPS.push(sized((K, at) => {
  const X = 308 * K, D = 150 * K, SEA = -120, SPEED = 96, A = -74 * K, B = 74 * K, HALF = 34, C1 = 46 * K, C2 = 70 * K, C3 = 26 * K, TW = 2 * Math.round(320 * K), TH = 2 * Math.round(160 * K), /* C1~C3 안으로 파인 자리, TW, TH 바닥 무늬의 크기 */ HOT = ['#fff6c0', '#ffc43c', '#ff7a24', '#c8341a'];
  const deck = [[-X, -D], [-C2, -D], [-C1, -D + C3], [C1, -D + C3], [C2, -D], [X, -D], [X, D], [C2, D], [C1, D - C3], [-C1, D - C3], [-C2, D], [-X, D]];
  const belts = [{ y: A, v: SPEED }, { y: B, v: -SPEED }], presses = [[-118, A], [150, A], [-150, B], [118, B], ...(K > 1 ? [[16, A], [-16, B]] : [])].map(([x, y], i) => ({ x: x * K, y, hw: 33, hd: 31, i }));
  // 프레스를 받치는 기둥. 벨트 바깥쪽에 선다
  const posts = presses.flatMap((p) => [-1, 1].map((s) => ({ x: p.x + s * 40, y: p.y + Math.sign(p.y) * 46, hw: 5, hd: 6, h: 104, ghost: 0.7, pieces: [[[p.x + s * 40 - 5, p.y + Math.sign(p.y) * 46, 0], [p.x + s * 40 + 5, p.y + Math.sign(p.y) * 46, 0], [p.x + s * 40 - 5, p.y + Math.sign(p.y) * 46, 104], [p.x + s * 40 + 5, p.y + Math.sign(p.y) * 46, 104]]] })));
  const crates = at([[-14, 0, 24, 19, 24], [30, 6, 17, 15, 15], [-226, 2, 18, 20, 26], [232, -4, 22, 18, 22], ...(K > 1 ? [[-120, -10, 22, 17, 24], [134, 12, 22, 17, 24], [-206, -124, 20, 15, 22], [200, 124, 20, 15, 22]] : [])]).map(([x, y, hw, hd, h]) => ({ x, y, hw, hd, h, top: true })), drums = at([[-196, 20], [204, 18], [64, -14]]).map(([x, y]) => ({ x, y, r: 10, h: 24, top: true }));
  const TOP = 74, lit = (x, y, color, r, k, z = 70) => ({ x, y, z, r, color, k, seed: x + y });
  let heads = presses.map(() => 0); // 프레스 머리가 내려온 정도(0 위, 1 바닥)
  return {
    id: 'plant', name: '제철 공장', about: '컨베이어 벨트가 캐릭터를 쇳물 쪽으로 실어 나릅니다. 벨트에 붉은 네모가 뜨면 프레스가 내려찍으니 비키세요.',
    floors: [{ pts: deck, skirt: -46 }], blocks: [...posts, ...crates, ...drums], spawns: at(K > 1 ? [[-84, 14], [100, -12], [0, -34], [4, 36], [-240, -114], [-240, 114], [240, -114], [240, 114]] : [[-90, 8], [110, 4], [0, -46], [4, 46], [-240, -104], [-240, 104], [240, -104], [240, 104]]), center: [-90, 4], near: [0.9, 0.6], brink: 32, chips: ['#ffc43c', '#8a8694', '#4a4654'], plain: ['#a83a1c', '#5a5664', '#ffc43c'],
    sea: { z: SEA, hit(o) { Arena.splash(o.x, o.y, SEA, HOT, 56); FX.light(o.x, o.y, 180, '#ff8a30', 0.6, 0.9); Sound.hiss(600, 3200, 0.36, 1, 0.7); } },
    look: { edge: 0.8, top: [0.62, 0.58, 0.66], side: [0.5, 0.4, 0.42], deep: [0.55, 0.16, 0.05], depth: 260, ember: [1, 0.42, 0.12], sky: [0.09, 0.06, 0.09], haze: [0.14, 0.07, 0.08], far: [360, 900, 0.95, 0.5], sun: [-0.2, 0.4, 0.9], sunlight: [0.14, 0.13, 0.16], ramp: ['#d8481a', '#f5781e', '#ffb03c', '#fff0a8'], flow: [7, 2, -5, 3] },
    lights: [...at([[-230, -60, '#ffd8a0', 170, 0.7], [20, -70, '#ffd8a0', 170, 0.7], [230, 50, '#ffd8a0', 170, 0.7], [-40, 90, '#ffd8a0', 160, 0.6]]).map((l) => lit(...l)), lit(X + 20, A, '#ff7a24', 140, 1.1, -10), lit(-X - 20, B, '#ff7a24', 140, 1.1, -10), lit(0, -D - 10, '#ff7a24', 150, 0.9, -30), lit(0, D + 10, '#ff7a24', 150, 0.9, -30)], air: { kind: 'ember', colors: ['#ffc43c', '#ff7a24', '#5a4a50'] },
    begin() { heads = presses.map(() => 0); return { bombs: [], hits: presses.map((p, i) => ({ p, t: -1, wait: 3 + i * 1.3 })) }; },
    tick(dt, run) {
      for (const h of World.heroes) { if ((h.base || 0) > 0) continue; const b = belts.find((q) => Math.abs(h.y - q.y) < HALF && Math.abs(h.x) < X + 4); if (b) Arena.carry(h, b.v, 0, dt); }
      for (const q of run.hits) {
        if (q.t < 0) { if (Game.mode !== 'play' || Game.intro < 1 || (q.wait -= dt) > 0) continue; q.t = 0; q.bomb = { ...q.p }; run.bombs.push(q.bomb); const { p } = q; FX.brush('ground', 1.1, (g, t, k) => { const box = (s, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); for (const [x, y] of rectOf({ x: p.x, y: p.y, hw: p.hw * s, hd: p.hd * s })) { const z = Cam.raw(x, y, 0); g.lineTo(z.x, z.y); } g.fill(); g.globalAlpha = 1; }; box(1, '#ff2a2a', 0.22 + (((t * 9) | 0) & 1) * 0.14); box(k, '#ff5a24', 0.4); }); }
        const was = q.t; q.t += dt; heads[q.p.i] = q.t < 1 ? Math.sin(q.t * 40) * 0.012 : q.t < 1.1 ? (q.t - 1) * 10 : q.t < 1.5 ? 1 : Math.max(0, 1 - (q.t - 1.5) / 0.9);
        if (was < 1.08 && q.t >= 1.08) { // 쿵
          const { p } = q; run.bombs.splice(run.bombs.indexOf(q.bomb), 1); Arena.smack((f) => Arena.gap(p, f.x, f.y) < 7 && f.z < 60, (f) => { const d = Math.hypot(f.x - p.x, f.y - p.y) || 1; return { x: (f.x - p.x) / d, y: (f.y - p.y) / d }; }, { mult: 2.6, kb: 210, launch: 170 });
          const here = World.player && Math.hypot(World.player.x - p.x, World.player.y - p.y) < 220; Sound.near = here ? 0.8 : 0.3; Sound.slam(); Sound.hiss(900, 4200, 0.22, 0.5, 0.8); Sound.near = 1; if (here) FX.shake = Math.max(FX.shake, 3.5); FX.sparks(p.x - 30, p.y, 4, { x: -1, y: 0 }, 10, HOT, 1); FX.sparks(p.x + 30, p.y, 4, { x: 1, y: 0 }, 10, HOT, 1); for (const s of [-1, 1]) FX.dust(p.x + s * 30, p.y + 10, 3);
        }
        if (q.t > 2.4) { q.t = -1; q.wait = rand(2.4, 4.6); heads[q.p.i] = 0; }
      }
    },

    textures() {
      const W = TW, Hh = TH, floor = bake(W, Hh, (px, py) => {
        const x = px - W / 2 + 0.5, y = py - Hh / 2 + 0.5, e = Math.min(X - Math.abs(x), D - Math.abs(y), Math.abs(x) < C1 ? D - C3 - Math.abs(y) : 99, Math.abs(x) < C2 ? (D + (Math.abs(x) - C2) * (C3 / (C2 - C1)) - Math.abs(y)) * 0.7 + 1 : 99); if (e < 2) return '#a29eac'; const q = Math.min(Math.abs(y - A), Math.abs(y - B)) - HALF;
        if (e < 12 && e > 2) return (Math.floor((x + y + 999) / 9) & 1) && blot(px, py, 16, W, 241) < 0.66 ? '#e8b02c' : '#2c2934'; if (q > 0 && q < 9) return q < 1.5 || q > 7.5 ? '#2c2934' : (Math.floor((x + y + 999) / 8) & 1) ? '#e0a828' : '#35313e';
        const i = Math.floor((x + 999) / 48), j = Math.floor((y + 999) / 36), u = (x + 999) % 48, v = (y + 999) % 36; if (u < 1.2 || v < 1.2) return '#35313e'; if (u < 2.4 || v < 2.4) return '#8b8796'; if ((u < 7 || u > 42) && (v < 7 || v > 31) && u > 4 && v > 4 && u < 45 && v < 34) return '#3c3845';
        const t = hash(i, j, 242) * 0.4 + blot(px, py, 16, W, 243) * 0.5 + blot(px, py, 4, W, 244) * 0.2 + (bayer(px, py) - 0.5) * 0.14; return t > 0.8 ? '#7a5240' : t > 0.66 ? '#57535f' : t > 0.44 ? '#66626f' : t > 0.28 ? '#74707e' : '#827e8c';
      });
      const belt = bake(64, 68, (x, y) => { const e = Math.min(y, 67 - y); if (e < 3) return e === 1 ? '#b4b0be' : '#4a4654'; const k = (x + Math.abs(y - 33.5) * 0.7) % 32; if (x % 16 < 1) return '#1a181f'; return k < 7 && e > 12 ? (k < 1.5 ? '#ffe070' : '#e0a828') : x % 16 < 2 ? '#4f4b58' : blot(x, y, 8, 64, 245) > 0.55 ? '#2d2a34' : '#37333f'; });
      const side = bake(64, 46, (x, y) => (y < 3 ? '#c4c0ce' : y < 5 ? '#4a4654' : y > 42 ? '#23202a' : x % 32 < 3 ? (x % 32 === 0 ? '#8b8796' : '#4a4654') : (x % 32) % 8 === 5 && y % 9 === 4 ? '#a29eac' : blot(x, y, 8, 64, 246) > 0.6 ? '#6a4436' : '#575360')), steel = PAINT.rough(64, 64, [[0.4, '#5a5664'], [0.58, '#6e6a78'], [9, '#8a8694']], 247), dark = PAINT.rough(64, 64, [[0.4, '#1f1c26'], [0.6, '#2b2833'], [9, '#3a3644']], 248);
      const hazard = bake(32, 16, (x, y) => (y < 1 || y > 14 ? '#1f1c26' : (x + y) % 16 < 8 ? '#f0b42c' : '#26232d')), head = bake(66, 40, (x, y) => (y < 2 ? '#c4c0ce' : y > 30 ? ((x + y) % 16 < 8 ? '#f0b42c' : '#26232d') : x < 3 || x > 62 ? '#8a8694' : y > 8 && y < 22 && x > 14 && x < 52 ? (y % 5 < 2 ? '#3a3644' : '#8c3a2c') : blot(x, y, 8, 66, 249) > 0.55 ? '#a0402e' : '#bc4e38'));
      const crate = bake(48, 32, (x, y) => (Math.min(x, 47 - x, y, 31 - y) < 1 ? '#2c2934' : Math.min(x, 47 - x, y, 31 - y) < 3 ? '#a8a4b2' : x % 12 < 2 ? '#3f6a74' : y > 11 && y < 20 && x > 14 && x < 34 ? ((x + y) % 8 < 4 ? '#f0b42c' : '#26232d') : '#5a8e98')), drum = bake(32, 24, (x, y) => (y % 11 < 1 ? '#ffe0a0' : y % 11 > 9 ? '#7a5418' : x % 16 < 3 ? '#f4c04a' : x % 16 > 11 ? '#a87420' : '#dca030'));
      const wall = bake(256, 192, (x, y) => { const u = x % 64, v = y % 96; if (u < 6) return u < 1 ? '#5a5664' : '#35313e'; if (v > 20 && v < 62 && u > 12 && u < 58) return u % 15 < 2 || v % 14 < 2 ? '#1c1922' : hash(x >> 4, y >> 4, 250) > 0.6 ? '#ff9a3c' : hash(x >> 4, y >> 4, 251) > 0.5 ? '#7a3420' : '#3a1f20'; return v < 3 ? '#4a4654' : x % 8 < 1 ? '#1f1c26' : blot(x, y, 16, 256, 252) > 0.6 ? '#3a2a2e' : '#2b2833'; });
      const pipe = bake(32, 12, (x, y) => (x % 32 < 4 ? (y < 3 ? '#e8c8a8' : '#8a6a4c') : ['#c8c4d2', '#b4b0be', '#a29eac', '#8f8b99', '#7c7886', '#6a6674', '#5a5664', '#4a4654', '#3f3b48', '#35313e', '#2c2934', '#26232d'][y])), pour = bake(32, 64, (x, y) => { const e = Math.abs(x - 15.5), t = blot(x, y * 0.3, 4, 32, 253); return e > 12 + t * 3 ? null : e < 5 ? '#fffbe0' : t > 0.6 ? '#fff0a8' : t > 0.34 ? '#ffc43c' : '#ff8a24'; }), ladle = bake(64, 48, (x, y) => (y < 5 ? '#c4c0ce' : y % 16 < 2 ? '#8a8694' : blot(x, y, 8, 64, 254) > 0.56 ? '#4a4250' : '#5c5462')), glow = bake(8, 8, () => '#fff0a8');
      return { floor, belt, side, steel, dark, hazard, head, crate, drum, wall, pipe, pour, ladle, glow, sea: PAINT.ripple(), grate: bake(32, 32, (x, y) => (x % 8 < 2 || y % 8 < 2 ? (x % 8 === 0 || y % 8 === 0 ? '#8a8694' : '#5a5664') : '#15121a')) };
    },
    build(m) {
      m.face('floor', deck, 0, { uv: (x, y) => [x + TW / 2, y + TH / 2] }); m.wall('side', deck, deck, -46, 0); m.face('dark', deck, -46, { n: [0, 0, -1] });
      { const E = 1400 * K; m.quad('sea', [-E, E, SEA], [E, E, SEA], [E, -E, SEA], [-E, -E, SEA], UP, [-E, E, E, -E]); }
      for (const x of [-250, -90, 90, 250]) for (const y of [-120, 120]) m.prism('steel', { x: x * K, y: y * K, r: 13 }, SEA - 4, -46, { n: 8, tint: [0.9, 0.8, 0.8] });
      belts.forEach((b, i) => { m.decal('belt' + i, 0, b.y, X + 5, HALF, 0.6, i ? [X * 2 + 10, 0, 0, 68] : [0, 0, X * 2 + 10, 68]); for (const s of [-1, 1]) m.prism('steel', { x: s * (X + 2), y: b.y, hw: 6, hd: HALF - 1 }, -13, 0.4, { tint: [0.7, 0.7, 0.76] }); });
      for (const p of presses) {
        const s = Math.sign(p.y), y = p.y + s * 46; for (const k of [-1, 1]) { m.box({ x: p.x + k * 40, y, hw: 5, hd: 6 }, 0, 104, 'steel', { tint: [1.1, 1, 0.9] }); m.box({ x: p.x + k * 40, y, hw: 5.6, hd: 6.6 }, 4, 16, 'hazard'); }
        m.box({ x: p.x, y: p.y + s * 24, hw: 46, hd: 28 }, 98, 108, { n: 'head', s: 'head', e: 'steel', w: 'steel', top: 'steel' }, { topTint: [1.3, 0.7, 0.6] }); m.box({ x: p.x, y: p.y, hw: 12, hd: 12 }, 98, 114, 'steel');
        m.box({ x: p.x, y: p.y, hw: p.hw, hd: p.hd }, TOP, TOP + 14, { n: 'head#' + p.i, s: 'head#' + p.i, e: 'head#' + p.i, w: 'head#' + p.i, top: 'arm#' + p.i }); m.prism('arm#' + p.i, { x: p.x, y: p.y, r: 8 }, TOP + 14, TOP + 78, { n: 8, tint: [1.5, 1.5, 1.6] });
      }
      for (const b of crates) m.box(b, 0, b.h, 'crate', { topTint: [1.1, 1.1, 1.1] }); for (const b of drums) m.prism('drum', b, 0, b.h, { n: 10, top: 'steel', topTint: [1.5, 1.1, 0.6] });
      for (const [x, y] of at([[-150, 0], [150, 4]])) m.decal('grate', x, y, 32, 20, 0.5, [0, 0, 64, 40], { tint: [1, 0.8, 0.7] });
      // 공장 벽과 관, 쇳물을 붓는 통
      m.grow(K, SEA, () => { for (const [x, y, a, w] of [[0, -470, 0, 1500], [-760, 0, Math.PI / 2, 1100], [760, 0, Math.PI / 2, 1100], [0, 640, 0, 1500]]) m.sheet(y > 0 ? 'wallx' : 'wall', x, y, a, w, SEA, 300, [0, 0, w, 420], { glow: 0.4, n: [0, 0.8, 0.3] });
      for (const [y, z] of [[-456, 20], [-452, 60], [-448, -40]]) m.box({ x: 0, y, hw: 740, hd: 6 }, z, z + 12, 'pipe'); for (const x of [-420, -140, 180, 460]) m.prism('pipe', { x, y: -440, r: 12 }, SEA, 300, { n: 8, cap: false });
      for (const [x, y] of [[-430, -190], [430, -210], [20, -330]]) { const b = { x, y, r: 46 }; m.prism('ladle', b, 20, 74, { n: 10, grow1: 8 }); m.face('glow', outline(b, 1, 10), 74.5, { tint: [1, 0.8, 0.4], glow: 1 }); m.sheet('pour', x + (x < 0 ? 50 : x > 100 ? -50 : 0), y + (x === 20 ? 50 : 10), x === 20 ? 0 : 0.4, 26, SEA, 72, [0, 0, 32, 192], { glow: 1 }); m.box({ x, y, hw: 62, hd: 3 }, 84, 90, 'steel'); for (const s of [-1, 1]) m.box({ x: x + s * 56, y, hw: 2, hd: 2 }, 74, 300, 'steel'); } });
    },
    alias: { belt0: 'belt', belt1: 'belt', arm: 'steel', wallx: 'wall' }, kinds: { sea: 5, wallx: 1 },
    slide: { belt0: (t) => [-((t * SPEED) % 64), 0], belt1: (t) => [-((t * SPEED) % 64), 0], pour: (t) => [0, -((t * 150) % 64)] },
    move: { head: (t, i) => [0, 0, -heads[i] * (TOP - 1)], arm: (t, i) => [0, 0, -heads[i] * (TOP - 1)] },
  };
}));
