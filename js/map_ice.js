'use strict';
// 빙하: 차가운 바다에 떠 있는 미끄러운 얼음판. 양쪽에 올라설 수 있는 얼음 단이 있다

MAPS.push(sized((K, at) => {
  const J = (1 + K) / 2, S = 2 * Math.round(256 * K), B = Math.round(290 * K), sheet = rough(at([[-87, -167], [71, -172], [80, -148], [135, -140], [158, -108], [187, -98], [206, -60], [203, -14], [235, -8], [233, 26], [216, 50], [216, 72], [172, 98], [170, 116], [122, 120], [116, 158], [104, 166], [29, 184], [-50, 190], [-52, 162], [-108, 164], [-151, 104], [-206, 88], [-206, 68], [-186, 44], [-232, 38], [-237, 14], [-206, -36], [-193, -74], [-161, -106], [-97, -138]]), 20, 2.5, 7); // S 바닥 무늬의 크기, B 물가 무늬의 크기
  const steps = [{ x: -150, y: -34, hw: 34, hd: 24, h: 24, turn: 0.1, top: true }, { x: 148, y: -46, hw: 34, hd: 23, h: 24, turn: -0.12, top: true }, ...(K > 1 ? [{ x: -24, y: 66, hw: 28, hd: 22, h: 24, turn: 0.3, top: true }, { x: 36, y: -42, hw: 26, hd: 20, h: 24, turn: -0.2, top: true }] : [])].map((b) => ({ ...b, x: b.x * K, y: b.y * K, hw: b.hw * J, hd: b.hd * J })), SEA = -66;
  const cracks = [[[-30, -166], [-33, -140], [-14, -128], [-24, -112]], [[78, -150], [58, -118], [54, -96], [20, -80], [4, -62], [-38, -50]], [[-110, -38], [-74, -28], [-62, -4], [-44, 10], [-58, 30], [-104, 58], [-122, 72], [-130, 108]], [[-44, 10], [-20, 8]], [[70, -14], [98, 0], [104, 24], [88, 52], [44, 60], [22, 84], [-2, 96], [-34, 116], [-50, 160]], [[22, 84], [32, 118], [30, 180]], [[104, 24], [150, 40], [196, 30]]].map(at);
  const floes = Array.from({ length: 30 }, (_, i) => { const a = hash(i, 1) * TAU, r = 300 + hash(i, 2) * 520, q = 12 + hash(i, 3) * 52; return { x: Math.cos(a) * r, y: Math.sin(a) * r, q, n: 6 + (i % 3) }; });
  return {
    id: 'ice', name: '빙하', about: '바닥이 미끄러워 멈추고 돌아서는 데 시간이 걸립니다. 양쪽 얼음 단 위로 뛰어오를 수 있습니다.', slip: 0.72,
    floors: [{ pts: sheet, skirt: SEA, taper: 0.95 }], blocks: steps, spawns: at([[-70, 40], [80, 30], [10, -100], [20, 110], [-116, -76], [118, -82], [176, 20], [-152, 12]]), brink: 62, chips: ['#e6f5ff', '#9cc8f0', '#5d9bd8'], plain: ['#5d9bd8', '#cfe8fb', '#3f6fae'],
    sea: { z: SEA, hit(o) { Arena.splash(o.x, o.y, SEA, ['#e6f5ff', '#7fb4e8', '#2c57a8', '#ffffff'], 46); Sound.splat(); Sound.hiss(400, 2200, 0.3, 0.5, 0.7); } },
    look: { edge: 0.22, top: [0.86, 0.9, 0.98], side: [0.7, 0.8, 0.96], deep: [0.07, 0.22, 0.5], depth: 420, sky: [0.16, 0.3, 0.72], haze: [0.16, 0.3, 0.72], far: [520, 1700, 0.95, 0], sun: [0.4, 0.5, 0.77], sunlight: [0.2, 0.2, 0.2], ramp: ['#0b1d52', '#10296c', '#1a3c8c', '#4f82cc'], flow: [4, 2, -3, 3] },
    air: { kind: 'snow', colors: ['#ffffff', '#d6ecff'] },

    textures() {
      const d = distMap([sheet], -S / 2, -S / 2, S, S), lines = new Map();
      cracks.forEach((l, n) => l.slice(1).forEach((q, i) => { const p = l[i], len = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let k = 0; k <= len; k++) { const t = k / len, j = (blot(k + n * 40, i * 30, 8, 512, 9) - 0.5) * 11 * Math.sin(t * Math.PI), x = Math.round(lerp(p[0], q[0], t) - ((q[1] - p[1]) / len) * j), y = Math.round(lerp(p[1], q[1], t) + ((q[0] - p[0]) / len) * j); lines.set(x + ',' + y, 1); lines.set(x + ',' + (y + 1), 1); if (!lines.has(x + ',' + (y + 2))) lines.set(x + ',' + (y + 2), 2); } }));
      const ice = bake(S, S, (px, py) => {
        const x = px - S / 2, y = py - S / 2, e = d(x + 0.5, y + 0.5), k = lines.get(x + ',' + y); if (e < 1) return '#4d86c6'; if (k === 1) return '#4a7fc0'; if (e < 4) return '#ffffff'; if (k === 2) return '#f6fcff';
        const dust = (bayer(px, py) - 0.5) * 0.12, s = blot(px * 0.5, py, 8, S / 2, 11) * 0.55 + blot(px * 0.5, py, 4, S / 2, 12) * 0.3 + blot(px, py, 64, S, 13) * 0.35 + dust;
        const near = steps.some((b) => { const g = Math.hypot(Math.max(0, Math.abs(x - b.x - 10) - b.hw), Math.max(0, Math.abs(y - b.y - 2) - b.hd)); return g < 3; });
        return near ? '#93bfe8' : s > 0.76 ? '#f0f9ff' : s > 0.6 ? '#d8eefd' : s > 0.42 ? '#c4e1f9' : '#aed3f4';
      });
      const cliff = bake(128, 72, (x, y) => { const s = blot(x, y * 0.12, 4, 128, 14) * 0.6 + blot(x, y * 0.3, 16, 128, 15) * 0.5 - y / 150 + (bayer(x, y) - 0.5) * 0.08; return y < 3 ? '#ffffff' : s > 0.62 ? '#d6edff' : s > 0.47 ? '#a3cff5' : s > 0.34 ? '#74afe6' : s > 0.2 ? '#4f8ace' : '#3766ad'; });
      const snow = PAINT.rough(128, 128, [[0.38, '#b4d6f4'], [0.55, '#d4eafb'], [9, '#f2faff']], 16);
      const peak = bake(256, 128, (x, y) => { // 눈 덮인 산줄기
        const tops = [[40, 78], [96, 112], [150, 66], [204, 100], [250, 60]], ridge = Math.max(...tops.map(([c, h]) => h - Math.min(Math.abs(x - c), 256 - Math.abs(x - c)) * 1.15)) + (hash(x >> 2, 3) - 0.5) * 5, up = 127 - y; if (up > ridge) return null;
        const cap = blot(x, 7, 8, 256, 17) * 26 + 16, lit = blot(x * 1.0, y, 16, 256, 18) + (tops.some(([c]) => x < c && c - x < 40) ? 0.25 : -0.1) + (bayer(x, y) - 0.5) * 0.2; return ridge - up < cap ? (lit > 0.5 ? '#f4fbff' : '#bcd6f2') : lit > 0.6 ? '#5f78b8' : lit > 0.35 ? '#46599c' : '#34437f';
      });
      return { ice, cliff, snow, peak, sea: PAINT.ripple(), shore: PAINT.shore([sheet.map(([x, y]) => [x * 0.95, y * 0.95])], B) };
    },
    build(m) {
      const low = sheet.map(([x, y], i) => { const k = 0.95 - hash(i, 4) * 0.03; return [x * k, y * k]; });
      m.face('ice', sheet, 0, { uv: (x, y) => [x + S / 2, y + S / 2] }); m.wall('cliff', low, sheet, SEA - 4, 0);
      { const E = 1900 * K; m.quad('sea', [-E, E, SEA], [E, E, SEA], [E, -E, SEA], [-E, -E, SEA], UP, [-E, E, E, -E]); }
      m.quad('shore', [-B, B, SEA + 0.6], [B, B, SEA + 0.6], [B, -B, SEA + 0.6], [-B, -B, SEA + 0.6], UP, [0, B, B, 0], [0.75, 0.9, 1]);
      for (const b of steps) { const q = rectOf(b), t = rectOf(b, -1.5); m.wall('cliff', rectOf(b, 1.5), q, 0, b.h, { v: 30 }); m.face('snow', q, b.h, { uv: (x, y) => [x + 300, y + 300] }); m.face('snow', t, b.h + 0.4, { uv: (x, y) => [x + 340, y + 260], tint: [0.94, 0.97, 1] }); }
      m.grow(K, SEA, () => { floes.forEach((f, i) => { const ring = (k) => ringOf(f.n, (a, j) => f.q * k * (0.75 + hash(i, j, 6) * 0.45)).map(([x, y]) => [x + f.x, y * 0.8 + f.y]), a = ring(1), b = ring(0.94); m.wall('cliff', b, a, SEA - 2, SEA + 9, { v: 14 }); m.face('snow', a, SEA + 9, { uv: (x, y) => [x + 900, y + 900] }); });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, R = 1250; m.sheet('peak', Math.cos(a) * R, Math.sin(a) * R, a + Math.PI / 2, 690, SEA, 250 + hash(i, 8) * 130, [0, 0, 256, 128], { glow: 0.55 }); } });
    },
    kinds: { sea: 5, shore: 6 },
  };
}));
