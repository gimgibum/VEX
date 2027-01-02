'use strict';
// 화산: 용암 위에 뜬 검은 바위판. 바닥에 구멍이 두 개 뚫려 있고, 가끔 불덩이가 떨어진다

MAPS.push(sized((K, at) => {
  const SEA = -30, S = 2 * Math.round(256 * K), B = Math.round(290 * K), rock = rough(ringOf(Math.round(26 * K), (a, i) => 206 * K * (0.9 + hash(i, 101) * 0.16)).map(([x, y]) => [x * 1.12, y * 0.96]), 17, 3.4, 102), holes = at([[-98, -62, 29], [108, 58, 31], ...(K > 1 ? [[-16, 116, 27], [26, -104, 26]] : [])]).map(([x, y, r]) => ({ x, y, r: r * (1 + K) / 2 })); // S 바닥 무늬의 크기, B 물가 무늬의 크기
  const columns = at([[-150, 60, 20, 24], [-122, 82, 15, 12], [146, -74, 21, 40], [112, -92, 17, 22], [-6, -150, 19, 24], ...(K > 1 ? [[-26, 22, 20, 24], [-6, 32, 15, 12], [74, 130, 19, 24], [-176, -44, 18, 22]] : [])]).map(([x, y, r, h]) => ({ x, y, r, h, top: true })), FIRE = ['#fff0a8', '#ffb03c', '#ff5a24', '#b8261c'];
  // 불덩이 하나. 1.4초 동안 떨어질 자리를 붉게 알린 뒤 떨어진다
  const drop = (run, x, y) => {
    const b = { x, y, r: 46, t: 1.4 }, dur = b.t, at = (q, n = 36) => Array.from({ length: n + 1 }, (_, i) => Cam.project(x + Math.cos((i / n) * TAU) * q, y + Math.sin((i / n) * TAU) * q)); run.bombs.push(b);
    FX.brush('ground', dur, (g, t, k) => { const fill = (q, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); at(q).forEach((p) => g.lineTo(p.x, p.y)); g.fill(); g.globalAlpha = 1; }; fill(b.r, '#ff2a2a', 0.2 + (((t * 8) | 0) & 1) * 0.1); fill(b.r * k, '#ff5a24', 0.34); dotPath(g, at(b.r).map((p) => [p.x, p.y, 2]), '#ff3c30', 0); });
    FX.brush('top', dur, (g, t) => { const left = dur - t; if (left > 0.5) return; const p = Cam.project(x, y, left * 760 + 8); for (let i = 7; i >= 0; i--) { const q = 11 - i, c = FIRE[Math.min(3, i >> 1)]; g.fillStyle = c; g.fillRect(Math.round(p.x - q + Math.sin(t * 60 + i) * 2), Math.round(p.y - q - i * 8), q * 2, q * 2); } g.fillStyle = '#4a2018'; g.fillRect(Math.round(p.x) - 6, Math.round(p.y) - 6, 12, 12); g.fillStyle = '#ffdc70'; g.fillRect(Math.round(p.x) - 3, Math.round(p.y) - 1, 5, 4); });
  };
  const burst = (b) => { Arena.blast(b.x, b.y, b.r); FX.ring(b.x, b.y, b.r * 1.25, '#ff5a24', { dur: 0.4, w: 7, core: '#fff0a8' }); FX.light(b.x, b.y, 190, '#ff7a30', 0.5, 0.9); FX.debris(b.x, b.y, [...FIRE, '#3a3038'], 30); FX.shake = Math.max(FX.shake, 4); Sound.slam(); };
  return {
    id: 'lava', name: '화산', about: '바닥에 용암 구멍이 뚫려 있습니다. 가끔 불덩이가 떨어지니, 바닥에 붉은 원이 보이면 피하세요.',
    floors: [{ pts: rock, skirt: SEA, taper: 0.97 }], holes, blocks: columns, spawns: at([[-60, 70], [60, -70], [150, 20], [-170, -10], [-84, -138], K > 1 ? [110, 122] : [72, 146], [40, 36], [-36, -32]]), center: [0, 6], brink: 42, chips: ['#5a4c54', '#3a3038', '#ff7a30'], plain: ['#8f2a18', '#4a3f48', '#ff7a30'],
    sea: { z: SEA, hit(o) { Arena.splash(o.x, o.y, SEA, FIRE, 50); FX.light(o.x, o.y, 170, '#ff7a30', 0.6, 0.8); Sound.hiss(500, 3000, 0.34, 0.9, 0.7); } },
    look: { edge: 0.8, top: [0.8, 0.72, 0.78], side: [0.5, 0.36, 0.4], deep: [0.7, 0.16, 0.06], depth: 90, ember: [0.9, 0.3, 0.1], sky: [0.2, 0.05, 0.08], haze: [0.3, 0.07, 0.07], far: [460, 1300, 0.94, 0.4], sun: [0.3, 0.3, 0.9], sunlight: [0.12, 0.08, 0.08], ramp: ['#8f1d18', '#cf3a1a', '#f27a28', '#ffd67a'], flow: [5, 3, -4, 2] },
    lights: [...holes.map((h, i) => ({ ...h, z: 8, r: 130, color: '#ff6a24', k: 1.15, seed: i })), ...[0.3, 1.5, 2.6, 3.9, 5.2].map((a) => ({ x: Math.cos(a) * 232 * K, y: Math.sin(a) * 200 * K, z: 0, r: 150, color: '#ff5a1e', k: 0.9, seed: a }))],
    air: { kind: 'ember', colors: ['#ffb03c', '#ff5a24', '#5a3a40'] },
    begin: () => ({ bombs: [], wait: 7 }),
    tick(dt, run) {
      for (const b of run.bombs) if ((b.t -= dt) <= 0) burst(b); run.bombs = run.bombs.filter((b) => b.t > 0);
      if (Game.mode !== 'play' || World.training || Game.intro < 1 || (run.wait -= dt) > 0) return; run.wait = rand(5, 8);
      const live = World.heroes.filter((h) => !h.dead && !['gone', 'out', 'fall', 'drop'].includes(h.state)); if (live.length < 2) return;
      for (let i = 0, n = (rand() < 0.4 ? 3 : 2) + (K > 1 ? 1 : 0); i < n; i++) for (let k = 0; k < 8; k++) { const h = pick(live), x = h.x + rand(-80, 80), y = h.y + rand(-80, 80); if (Arena.edge(x, y) < 22 || Arena.floor(x, y) > 0 || run.bombs.some((b) => Math.hypot(b.x - x, b.y - y) < 80)) continue; drop(run, x, y); break; }
    },

    textures() {
      const d = distMap([rock], -S / 2, -S / 2, S, S), veins = new Map(), some = holes.length * 6;
      for (let n = 0; n < some + 10 * K; n++) { const h = n < some ? holes[n % holes.length] : null; let a = hash(n, 103) * TAU, x = h ? h.x + Math.cos(a) * h.r : Math.cos(a) * 205 * 1.1 * K, y = h ? h.y + Math.sin(a) * h.r : Math.sin(a) * 196 * K, t = h ? a : a + Math.PI; const len = 26 + hash(n, 104) * 54; for (let k = 0; k < len; k++) { const hot = k < len * 0.62 ? 1 : 2; veins.set(Math.round(x) + ',' + Math.round(y), hot); if (k < len * 0.4) veins.set(Math.round(x + 1) + ',' + Math.round(y), 1); t += (hash(n, k, 105) - 0.5) * 1.3; x += Math.cos(t); y += Math.sin(t); } }
      const G = Math.ceil(S / 68) + 3, cells = Array.from({ length: (G * 2 + 1) ** 2 }, (_, n) => { const i = (n % (G * 2 + 1)) - G, j = Math.floor(n / (G * 2 + 1)) - G; return [(i + hash(i, j, 106) * 0.9) * 34, (j + hash(i, j, 107) * 0.9) * 34, hash(i, j, 108)]; });
      const floor = bake(S, S, (px, py) => {
        const x = px - S / 2 + 0.5, y = py - S / 2 + 0.5, e = d(x, y); if (e < -4) return '#2b2229'; for (const h of holes) { const r = Math.hypot(x - h.x, y - h.y) - h.r + (blot(px, py, 8, S, 109) - 0.5) * 3; if (r < 0) return null; if (r < 2.5) return '#ffb03c'; if (r < 5) return '#d8401e'; if (r < 8 && bayer(px, py) > 0.4) return '#7a2a20'; }
        if (e < 2) return '#8a747a'; const v = veins.get(Math.round(x) + ',' + Math.round(y)); if (v) return v === 1 ? '#ff8a30' : '#a8341e'; if (veins.get(Math.round(x - 1) + ',' + Math.round(y)) === 1 || veins.get(Math.round(x) + ',' + Math.round(y - 1)) === 1) return '#5a2620';
        let a = 1e9, b = 1e9, tone = 0; const I = Math.floor(x / 34), T = Math.floor(y / 34); for (let w = 0; w < 25; w++) { const c = cells[(T + ((w / 5) | 0) - 2 + G) * (G * 2 + 1) + I + (w % 5) - 2 + G], q = (c[0] - x) ** 2 + (c[1] - y) ** 2; if (q < a) { b = a; a = q; tone = c[2]; } else if (q < b) b = q; } // 거북등처럼 갈라진 현무암
        const gap = Math.sqrt(b) - Math.sqrt(a), t = tone * 0.55 + blot(px, py, 8, S, 110) * 0.35 + blot(px, py, 4, S, 111) * 0.2 + (bayer(px, py) - 0.5) * 0.14; if (gap < 1.6) return '#2b2229'; if (gap < 3.2) return '#7d6b74'; return t > 0.74 ? '#473b44' : t > 0.5 ? '#54474f' : t > 0.3 ? '#61535b' : '#6e5f67';
      });
      const wall = bake(64, 64, (x, y) => { const s = blot(x, y * 0.3, 8, 64, 112) * 0.6 + blot(x, y, 4, 64, 113) * 0.4 + (bayer(x, y) - 0.5) * 0.12; return x % 11 < 1 ? '#241c22' : s > 0.62 ? '#75646c' : s > 0.42 ? '#5a4c54' : '#40343c'; }), top = PAINT.rough(64, 64, [[0.38, '#5e5058'], [0.56, '#6f6068'], [9, '#80707a']], 114);
      const peak = bake(256, 128, (x, y) => { const tops = [[34, 60, 26], [110, 118, 20], [190, 76, 24]], ridge = Math.max(...tops.map(([c, h, f]) => h - Math.max(0, Math.min(Math.abs(x - c), 256 - Math.abs(x - c)) - f * 0.4) * 1.25)) + (hash(x >> 2, 115) - 0.5) * 6, up = 127 - y; if (up > ridge) return null; const mid = Math.abs(x - 110 - Math.sin(up * 0.13) * 5); if (mid < 2.4 + (118 - up) * 0.02 && up > 20) return mid < 1.2 ? '#ffc04a' : '#f0501e'; if (ridge - up < 3 && Math.abs(x - 110) < 12) return '#ffb03c'; const t = blot(x, y, 16, 256, 116) + (bayer(x, y) - 0.5) * 0.2; return t > 0.58 ? '#3a1f2a' : t > 0.36 ? '#2c1722' : '#21111b'; });
      return { floor, wall, top, peak, sea: PAINT.ripple(), shore: PAINT.shore([rock.map(([x, y]) => [x * 0.97, y * 0.97])], B) };
    },
    build(m) {
      const low = rock.map(([x, y]) => [x * 0.97, y * 0.97]); m.face('floor', rock, 0, { uv: (x, y) => [x + S / 2, y + S / 2] }); m.wall('wall', low, rock, SEA - 3, 0);
      for (const h of holes) { const ring = ringOf(20, h.r + 3).map(([x, y]) => [x + h.x, y + h.y]); m.wall('wall', ring, ring, SEA - 2, -0.5, { inward: true, tint: [1.5, 0.9, 0.8] }); }
      { const E = 1700 * K; m.quad('sea', [-E, E, SEA], [E, E, SEA], [E, -E, SEA], [-E, -E, SEA], UP, [-E, E, E, -E]); }
      for (const c of columns) { const ring = (k) => ringOf(6, c.r * k, hash(c.x, c.y)).map(([x, y]) => [x + c.x, y + c.y]); m.wall('wall', ring(1.06), ring(1), 0, c.h, { tint: [1.1, 1.05, 1.1] }); m.face('top', ring(1), c.h); m.face('top', ring(0.8), c.h + 0.4, { uv: (x, y) => [x + 300, y + 300], tint: [1.16, 1.14, 1.16] }); }
      m.grow(K, SEA, () => { for (let i = 0; i < 26; i++) { const a = hash(i, 117) * TAU, r = 300 + hash(i, 118) * 520, q = 12 + hash(i, 119) * 36, h = 8 + hash(i, 120) * 26, ring = (k) => ringOf(7, (t, j) => q * k * (0.8 + hash(i, j, 121) * 0.35)).map(([x, y]) => [x + Math.cos(a) * r, y * 0.85 + Math.sin(a) * r]); m.wall('wallx', ring(1.1), ring(0.9), SEA - 2, SEA + h); m.face('topx', ring(0.9), SEA + h, { tint: [0.8, 0.76, 0.8] }); }
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.2, R = 1020; m.sheet('peak', Math.cos(a) * R, Math.sin(a) * R, a + Math.PI / 2, 660, SEA, 210 + hash(i, 122) * 120, [0, 0, 256, 128], { glow: 0.8 }); } });
    },
    alias: { wallx: 'wall', topx: 'top' }, kinds: { sea: 5, wallx: 1, topx: 1 },
  };
}));
