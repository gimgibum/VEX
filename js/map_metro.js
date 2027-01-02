'use strict';
// 지하철역: 승강장 둘 사이로 선로가 지난다. 선로에 내려가 있으면 열차에 치여 터널 밖으로 날아간다. 양 끝과 앞쪽은 공사 중이라 끊겨 있다

MAPS.push((() => {
  const X = 320, TOP = -150, END = 142, T = 50, H = 24, LEN = 900, V = 1050; // 선로는 y -T~T, 승강장의 높이는 H, 열차의 길이와 빠르기
  const span = (x0, x1, y0, y1) => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2, hd: (y1 - y0) / 2 });
  const back = { ...span(-X, X, TOP, -T), h: H, top: true, slab: true, mask: false }, front = { ...span(-X, X, T, END), h: H, top: true, slab: true, mask: false };
  const steps = []; for (const [x, s] of [[-214, -1], [196, -1], [-176, 1], [224, 1]]) for (let i = 0; i < 3; i++) steps.push({ x, y: s * (T - 7 - i * 14), hw: 19, hd: 7, h: H - 6 * (i + 1), top: true, mask: false }); // 선로에서 승강장으로 오르는 계단
  const pillars = [-210, -70, 70, 210].map((x) => ({ x, y: -112, r: 10, h: 130, ghost: 0.7 })), seats = [[-140, -122], [140, -122]].map(([x, y]) => ({ x, y, hw: 34, hd: 8, h: H + 11, top: true })), vends = [[-10, -136], [22, -136]].map(([x, y], i) => ({ x, y, hw: 14, hd: 10, h: H + 48, i })), bins = [[-262, -128], [262, -128], [-60, 122]].map(([x, y]) => ({ x, y, r: 9, h: H + 20, top: true }));
  const cones = [[-286, 112], [-150, 128], [118, 128], [288, 110]], boxes = [{ x: 60, y: 112, hw: 22, hd: 15, h: H + 20, top: true }, { x: 92, y: 118, hw: 11, hd: 11, h: H + 13, top: true }];
  // 달리는 열차. 지나가지 않을 때는 먼 곳에 세워 둔다
  const car = { x: 99999, y: 0, hw: 0, hd: 40, h: 78, hc: 86, roams: true, ghost: 0.85, get pieces() { const a = clamp(this.x - LEN / 2, -520, 520), b = clamp(this.x + LEN / 2, -520, 520); return [[-40, 40].flatMap((y) => [a, b].flatMap((x) => [[x, y, 0], [x, y, 78]]))]; } };
  const lit = (x, y) => ({ x, y, z: 116, r: 190, color: '#dff0ff', k: 0.85, seed: x, still: true });
  return {
    id: 'metro', name: '지하철역', about: '선로 위에 있으면 지나가는 열차에 치여 날아갑니다. 경고등이 켜지면 승강장으로 올라가세요. 양 끝과 앞쪽은 낭떠러지입니다.',
    floors: [{ pts: rectOf(span(-X, X, TOP, END)), skirt: -420 }], blocks: [back, front, ...steps, { x: 0, y: TOP - 2, hw: X, hd: 6, h: 190, mask: false }, ...pillars, ...seats, ...vends, ...bins, ...boxes, car],
    spawns: [[-120, -84], [120, -84], [-90, 92], [150, 84], [-270, -100], [270, -100], [-250, 96], [270, 96]], center: [-120, 92], near: [0.88, 0.6], brink: 26, chips: ['#e8ecf2', '#a8b0bc', '#6c7482'], plain: ['#2a2e38', '#8a92a0', '#f0c83c'],
    look: { edge: 0.75, top: [0.72, 0.75, 0.82], side: [0.5, 0.53, 0.62], deep: [0.02, 0.03, 0.06], depth: 210, sky: [0.03, 0.04, 0.08], haze: [0.03, 0.04, 0.08], far: [330, 760, 1, 0.3], sun: [0.1, 0.4, 0.9], sunlight: [0.1, 0.1, 0.12] },
    lights: [lit(-220, -70), lit(0, -80), lit(220, -70), lit(-120, 92), lit(130, 92), { x: 6, y: -118, z: 60, r: 80, color: '#58d8ff', k: 0.8, seed: 2, still: true }], air: { kind: 'glint', colors: ['#c8d4e4', '#8fa0b8'] },
    begin() { car.x = 99999; car.hw = 0; return { wait: 9, t: -1, dir: 1, bombs: [] }; },
    tick(dt, run) {
      if (run.t < 0) { if (Game.mode !== 'play' || Game.intro < 1 || (run.wait -= dt) > 0) return; run.t = 0; run.dir = pick([-1, 1]); run.bombs = [{ x: 0, y: 0, hw: X, hd: T - 8, base: 12 }]; Sound.warn(); Sound.tone('square', 660, 660, 0.14, 0.16); FX.after(0.22, () => Sound.tone('square', 520, 520, 0.14, 0.24)); FX.after(1.2, () => Sound.hiss(200, 900, 0.5, 1.3, 0.6)); FX.after(1.5, () => { Sound.tone('sawtooth', 330, 320, 0.12, 0.6); Sound.tone('sawtooth', 415, 400, 0.12, 0.6); });
        FX.brush('ground', 2.1, (g, t) => { const q = rectOf({ x: 0, y: 0, hw: X, hd: T - 9 }).map(([x, y]) => Cam.raw(x, y, 0)); g.save(); g.beginPath(); g.rect(0, 0, View.w, View.h); const near = Cam.cy > 0 ? front : back, l = loopOf(hull([0, H].flatMap((z) => rectOf(near).map(([x, y]) => { const c = Cam.raw(x, y, z); return [c.x, c.y]; })))); l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip('evenodd'); // 앞쪽 승강장에 가려지는 부분은 빼고 칠한다
          g.globalAlpha = ((t * 5) | 0) & 1 ? 0.16 : 0.34; g.fillStyle = '#ff3c30'; g.beginPath(); for (const p of q) g.lineTo(p.x, p.y); g.fill(); g.restore(); }); }
      run.t += dt; if (run.t < 2) return;
      car.hw = LEN / 2; car.x = run.dir * ((run.t - 2) * V - X - LEN / 2 - 160); FX.shake = Math.max(FX.shake, 1.6);
      Arena.smack((f) => (f.base || 0) + Math.max(0, f.z) < 74 && Math.abs(f.y) < 48 && Math.abs(f.x - car.x) < car.hw + 8, (f) => { const s = f.y > 0 ? 0.3 : -0.3; return { x: run.dir * 0.954, y: s }; }, { mult: 3, kb: 470, launch: 250, rest: 1.5 });
      if (run.dir * car.x > X + LEN / 2 + 260) { car.x = 99999; car.hw = 0; run.t = -1; run.wait = rand(9, 14); run.bombs = []; }
    },

    textures() {
      const tile = bake(128, 128, (x, y) => { const u = x % 32, v = y % 32; if (u < 1 || v < 1) return '#8f97a5'; if (u < 2 || v < 2) return '#eef2f8'; const t = hash(x >> 5, y >> 5, 221) * 0.5 + blot(x, y, 16, 128, 222) * 0.4 + blot(x, y, 4, 128, 223) * 0.2 + (bayer(x, y) - 0.5) * 0.1; return t > 0.78 ? '#aab2c0' : t > 0.5 ? '#bcc4d0' : t > 0.28 ? '#cad1dc' : '#d8dee8'; });
      const dots = bake(32, 16, (x, y) => { const d = Math.hypot((x % 8) - 3.5, (y % 8) - 3.5); return y < 1 || y > 14 ? '#b88a1a' : d < 2.2 ? (d < 1.2 ? '#fff0a0' : '#ffdc50') : '#e8b428'; }), lip = bake(64, 24, (x, y) => (y < 2 ? '#f2f5fa' : y < 5 ? '#e8b428' : y < 7 ? '#3a404c' : x % 32 < 1 ? '#4a505e' : blot(x, y, 8, 64, 224) > 0.55 ? '#757d8c' : '#868e9e'));
      const bed = bake(128, 100, (x, y) => { const q = Math.abs(Math.abs(y - 49.5) - 24); if (q < 2.5) return q < 1 ? '#f4f6fa' : '#8b93a4'; if (q < 4) return '#2a2e38'; if (Math.abs(y - 49.5) < 36 && x % 21 < 9) return x % 21 === 0 ? '#8a7a70' : blot(x, y * 2, 8, 128, 225) > 0.5 ? '#5a4c46' : '#6c5c54'; const k = hash(x >> 1, y >> 1, 226); return k > 0.72 ? '#7a8090' : k > 0.4 ? '#5c6270' : k > 0.15 ? '#484d5a' : '#353a46'; });
      const wall = bake(128, 160, (x, y) => { if (y < 6) return y < 2 ? '#e8ecf4' : '#8b93a4'; if (y > 62 && y < 74) return y === 63 || y === 73 ? '#0f5a8c' : '#2a9ad8'; const u = x % 16, j = (y / 10) | 0, w = (x + (j & 1 ? 8 : 0)) % 16; if (y % 10 < 1 || w < 1) return '#a4acba'; if (y % 10 < 2) return '#ffffff'; return hash(((x + (j & 1 ? 8 : 0)) / 16) | 0, j, 227) > 0.86 ? '#cfd6e0' : '#e2e7ee'; });
      const cliff = bake(128, 128, (x, y) => { if (y < 10) return y < 2 ? '#a8b0be' : '#6e7686'; if (y < 13) return '#2c313c'; const t = blot(x, y, 16, 128, 228) * 0.6 + blot(x, y, 4, 128, 229) * 0.4 + (bayer(x, y) - 0.5) * 0.14; if (x % 37 < 2 && y < 60 && t > 0.3) return '#a05a3c'; return t > 0.62 ? '#3a3f4b' : t > 0.42 ? '#4b515f' : '#5c6372'; });
      const word = textImage('VEX', '#12384c', null), sign = bake(160, 32, ((d) => (x, y) => { if (y < 2 || y > 29 || x < 2 || x > 157) return '#8b93a4'; if (y > 22) return '#2a9ad8'; const u = (x - 80 + word.width) >> 1, v = (y - 3) >> 1, k = u >= 0 && v >= 0 && u < word.width && v < 9 ? d.data[(v * word.width + u) * 4 + 3] : 0; return k ? '#12384c' : '#f6f9fc'; })(word.getContext('2d').getImageData(0, 0, word.width, 9)));
      const train = bake(180, 78, (x, y) => { // 열차 한 칸의 옆면
        if (y < 5) return y < 1 ? '#f8fafc' : '#aeb6c4'; if (y > 70) return '#1e222a'; if (x < 2 || x > 177) return '#3a404c'; if (y > 46 && y < 54) return y === 47 ? '#8fe0ff' : '#2a9ad8'; if (y > 53 && y < 57) return '#0f5a8c';
        for (const c of [30, 90, 150]) { if (Math.abs(x - c) < 13 && y > 11) { if (Math.abs(x - c) < 1) return '#4a505e'; if (Math.abs(x - c) > 11) return '#8b93a4'; if (y > 16 && y < 40 && Math.abs(Math.abs(x - c) - 6) < 4) return (x + y) % 22 < 4 ? '#ffffff' : '#ffe9a8'; return y > 46 && y < 54 ? '#2a9ad8' : '#cdd4de'; } }
        for (const c of [60, 120]) if (Math.abs(x - c) < 15 && y > 15 && y < 39) return Math.abs(x - c) > 13 || y < 17 || y > 37 ? '#6c7482' : (x + y) % 26 < 5 ? '#ffffff' : '#ffe9a8'; return blot(x, y, 16, 180, 230) > 0.6 ? '#dde3ea' : '#edf1f5'; });
      const nose = bake(80, 78, (x, y) => { const u = Math.abs(x - 39.5); if (y < 5) return '#aeb6c4'; if (y > 70) return '#1e222a'; if (y > 10 && y < 40 && u < 33) return u > 31 || y < 12 || y > 38 || u < 1 ? '#3a404c' : (x + y) % 30 < 6 ? '#8fc8e8' : '#1c3a54'; if (Math.hypot(u - 28, y - 60) < 6) return Math.hypot(u - 28, y - 60) < 4 ? '#ffffff' : '#ffe070'; return y > 44 && y < 54 ? '#2a9ad8' : '#edf1f5'; });
      const roof = bake(64, 80, (x, y) => (x % 64 < 1 ? '#6c7482' : y < 4 || y > 75 ? '#8b93a4' : Math.abs(y - 39.5) < 12 && x % 32 > 5 && x % 32 < 27 ? (x % 4 < 2 ? '#7a8290' : '#9aa2b0') : '#b6bec9')), steel = PAINT.rough(64, 64, [[0.4, '#7c8494'], [0.6, '#98a0ae'], [9, '#b4bcc8']], 231);
      const vendA = (main, lite, seed) => bake(28, 48, (x, y) => { if (x < 1 || x > 26 || y < 2) return '#f4f6fa'; if (y < 7) return lite; if (y < 31 && x < 20 && x > 2) { const u = (x - 3) % 5, v = (y - 8) % 8; return v > 5 ? '#d8f4ff' : u < 3 ? ['#ff5a4c', '#ffc43c', '#4cd07a', '#5a8cff', '#ffffff'][(hash((x / 5) | 0, (y / 8) | 0, seed) * 5) | 0] : '#eafaff'; } if (x > 21 && y > 12 && y < 22) return y % 4 < 2 ? '#2a2e38' : '#c8d0dc'; if (y > 35 && y < 42 && x > 3 && x < 20) return '#1e222a'; return main; });
      const ad = (seed, a, b, c) => bake(56, 40, (x, y) => { if (x < 2 || y < 2 || x > 53 || y > 37) return '#3a404c'; const r = Math.hypot(x - 18 - seed * 6, y - 20); return r < 11 ? c : r < 13 ? '#ffffff' : (x + y * 2) % 30 < 15 ? a : b; }), seat = bake(68, 16, (x, y) => (x % 17 < 1 ? '#5c6270' : y < 2 ? '#8fe0ff' : '#2a86c0')), cone = bake(16, 20, (x, y) => { const u = Math.abs(x - 7.5); return y > 16 ? '#e0481c' : u > 1 + y * 0.32 ? null : y > 6 && y < 11 ? '#ffffff' : u < 1.5 ? '#ff9a5a' : '#f4622c'; }), tape = bake(32, 6, (x, y) => ((x + y) % 16 < 8 ? '#ffd23c' : '#23262e'));
      const pipe = bake(32, 8, (x, y) => ['#e8c8b0', '#c86a3c', '#b4562c', '#a04a26', '#8a3e20', '#6e3018', '#54240f', '#54240f'][y]), dark = bake(64, 64, (x, y) => (Math.hypot(x - 31.5, y - 31.5) > 31 ? '#4b515f' : '#05070c'));
      return { tile, dots, lip, bed, wall, cliff, sign, train, nose, roof, steel, vendA: vendA('#d8322a', '#ffb0a0', 1), vendB: vendA('#2a66c8', '#a0d0ff', 2), adA: ad(0, '#ff8ab0', '#ff6a9c', '#fff0b0'), adB: ad(2, '#3ac0a8', '#2aa890', '#ffd23c'), adC: ad(1, '#7a6af0', '#6454dc', '#ff8ab0'), seat, cone, tape, pipe, dark };
    },
    build(m) {
      const uv = { topUV: (x, y) => [x + 512, y + 512] }; m.quad('bed', [-X, T, 0], [X, T, 0], [X, -T, 0], [-X, -T, 0], UP, [-X + 384, 100, X + 384, 0]);
      for (const [b, s] of [[back, 1], [front, -1]]) { m.face('tile', rectOf(b), H, { uv: (x, y) => [x + 512, y + 512] }); m.sheet('lip', 0, b.y + s * b.hd, 0, X * 2, 0, H, [0, 0, X * 2, 24], { n: [0, s, 0] }); m.decal('dots', 0, s * -(T + 13), X, 8, H + 0.4, [0, 0, X * 2, 16]); }
      for (const b of steps) m.box(b, 0, b.h, { n: 'steel', e: 'steel', s: 'steel', w: 'steel', top: 'steel' }, { topTint: [1.1, 1.1, 1.1] });
      // 앞과 양옆의 끊긴 자리
      m.sheet('cliff', 0, END, 0, X * 2, -420, H, [0, 0, X * 2, 444], { n: [0, 1, 0] }); for (const s of [-1, 1]) { for (const b of [back, front]) m.sheet('cliff', s * X, b.y, Math.PI / 2, b.hd * 2, -420, H, [0, 0, b.hd * 2, 444], { n: [s, 0, 0] }); m.sheet('cliff', s * X, 0, Math.PI / 2, T * 2, -420, 0, [0, 24, T * 2, 444], { n: [s, 0, 0] }); }
      for (let i = 0; i < 26; i++) { const x = -X + 14 + hash(i, 232) * (X * 2 - 28); m.box({ x, y: END + 3, hw: 1, hd: 1 + hash(i, 233) * 6 }, H - 10 - hash(i, 234) * 12, H - 8 - hash(i, 234) * 12, 'pipe'); } // 드러난 철근
      for (const [y, z] of [[1, -60], [1, -90]]) m.box({ x: 0, y: END + 8 * y, hw: X, hd: 5 }, z, z + 10, 'pipe');
      for (const s of [-1, 1]) { for (let x = -260; x <= 260; x += 130) m.box({ x, y: END - 5, hw: 2, hd: 2 }, H, H + 15, 'steel'); } for (const [a, b] of [[-260, -130], [130, 260]]) m.sheet('tape', (a + b) / 2, END - 5, 0, b - a, H + 9, H + 15, [0, 0, b - a, 6], { glow: 0.4 });
      for (const [x, y] of cones) { m.sheet('cone', x, y, 0.3, 16, H, H + 20, [0, 0, 16, 20]); m.sheet('cone', x, y, 1.87, 16, H, H + 20, [0, 0, 16, 20]); }
      // 뒤쪽 벽
      m.sheet('wall', 0, TOP + 4, 0, X * 2, H, H + 160, [0, 0, X * 2, 160], { n: [0, 1, 0] }); m.box({ x: 0, y: TOP - 6, hw: X, hd: 10 }, H + 160, H + 168, 'steel'); for (const s of [-1, 1]) m.box({ x: s * (X + 2), y: TOP - 2, hw: 4, hd: 10 }, -420, H + 168, 'cliff');
      for (const x of [-178, 176]) m.sheet('sign', x, TOP + 5.2, 0, 160, H + 92, H + 124, [0, 0, 160, 32], { n: [0, 1, 0], glow: 0.55 }); [['adA', -270], ['adB', -84], ['adC', 84], ['adB', 274]].forEach(([k, x]) => m.sheet(k, x, TOP + 5.4, 0, 56, H + 22, H + 62, [0, 0, 56, 40], { n: [0, 1, 0], glow: 0.5 }));
      for (const b of pillars) { m.prism('steel', { ...b, r: 10 }, H, H + 106, { n: 8, tint: [1.15, 1.18, 1.24] }); m.prism('tape', { ...b, r: 10.6 }, H + 14, H + 20, { n: 8, cap: false }); m.prism('steel', { ...b, r: 13 }, H, H + 4, { n: 8 }); m.box({ x: b.x, y: b.y + 20, hw: 5, hd: 40 }, H + 106, H + 112, 'steel'); m.box({ x: b.x, y: b.y + 44, hw: 34, hd: 3 }, H + 101, H + 105, 'steel', { tint: [3, 3, 3], glow: 1 }); }
      for (const b of seats) { m.box({ ...b, hd: 7 }, H + 7, H + 11, 'seat', { topTint: [1.2, 1.2, 1.2] }); m.box({ ...b, hd: 1.5, y: b.y - 7 }, H + 11, H + 23, 'seat'); for (const s of [-1, 1]) m.box({ x: b.x + s * 26, y: b.y, hw: 2, hd: 6 }, H, H + 7, 'steel'); }
      for (const b of vends) { const k = b.i ? 'vendB' : 'vendA'; m.sheet(k, b.x, b.y + b.hd, 0, b.hw * 2, H, H + 48, [0, 0, 28, 48], { n: [0, 1, 0], glow: 0.8 }); m.box(b, H, H + 48, { n: 'steel', e: 'steel', w: 'steel', top: 'steel' }, { tint: b.i ? [0.3, 0.6, 1.2] : [1.3, 0.4, 0.36] }); }
      for (const b of bins) { m.prism('steel', b, H, b.h, { n: 10, tint: [0.7, 0.74, 0.8], topTint: [0.3, 0.32, 0.36] }); m.prism('tape', { ...b, r: b.r + 0.5 }, b.h - 6, b.h - 2, { n: 10, cap: false, tint: [0.7, 1.1, 2] }); }
      for (const b of boxes) m.box(b, H, b.h, 'pipe', { tint: [1.1, 1.2, 1.3], topTint: [1.5, 1.6, 1.6] });
      for (const s of [-1, 1]) m.sheet('dark', s * 700, 0, Math.PI / 2, 190, -30, 160, [0, 0, 64, 64], { glow: 1 });
      // 열차: 다섯 칸
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 180, b = { x, y: 0, hw: 88, hd: 39 }; for (const s of [-1, 1]) m.sheet('train', x, s * 39, 0, 176, 3, 78, s > 0 ? [2, 0, 178, 78] : [178, 0, 2, 78], { n: [0, s, 0], glow: 0.35 }); m.box(b, 76, 79, { n: 'trainroof', e: 'trainroof', s: 'trainroof', w: 'trainroof', top: 'trainroof' }); m.box({ ...b, hd: 30 }, 79, 83, 'trainroof', { tint: [0.8, 0.82, 0.86] }); }
      for (const s of [-1, 1]) m.sheet('trainnose', s * 448, 0, Math.PI / 2, 78, 3, 78, [0, 0, 80, 78], { n: [s, 0, 0], glow: 0.5 });
      for (let i = 0; i < 4; i++) m.box({ x: (i - 1.5) * 180, y: 0, hw: 3, hd: 30 }, 6, 70, 'trainroof', { tint: [0.3, 0.32, 0.36] });
    },
    alias: { trainnose: 'nose', trainroof: 'roof' }, move: { train: () => [car.x, 0, 0], trainnose: () => [car.x, 0, 0], trainroof: () => [car.x, 0, 0] },
  };
})());
