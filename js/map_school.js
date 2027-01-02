'use strict';
// 학교: 철망을 두른 옥상과, 계단을 올라 들어가는 교실동. 철망은 세게 부딪히면 뚫리고, 열린 창문과 비상구로도 떨어진다

MAPS.push(sized((K, at) => {
  const X = 236 * K, Y0 = -206 * K, Y1 = 206 * K, FRONT = -46 * K, M = -104 * K, CY = (M + FRONT - 4) / 2, S = 2 * Math.round(256 * K), IY = Math.ceil(Y1) + 2, IN = 18, TOP = 76, CUT = IN + 13, GROUND = -190, /* M 교실과 복도 사이의 벽, CY 복도의 가운데, S 와 IY 바닥 무늬의 크기와 실내 무늬의 원점 */ yard = loopOf([[-X, Y0], [X, Y0], [X, Y1], [-X, Y1]]);
  const span = (x0, x1, y0, y1) => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2, hd: (y1 - y0) / 2 });
  // 벽: [놓인 자리, 바깥쪽 면]. 바깥쪽은 건물 겉의 무늬, 나머지는 실내의 무늬로 칠한다
  const walls = [
    ...[[-X, -157 * K], [-103 * K, 83 * K], [137 * K, X]].map(([a, b]) => [span(a, b, FRONT - 8, FRONT), 's']), // 앞벽. 사이가 비어 있는 두 곳이 현관이다
    ...[[-X, -150 * K], [-94 * K, 80 * K], [136 * K, X]].map(([a, b]) => [span(a, b, Y0, Y0 + 8), 'n']), // 뒷벽. 비어 있는 두 곳은 활짝 열린 창문
    [span(-X, -X + 8, Y0 + 8, M + 6), 'w'], [span(X - 8, X, Y0 + 8, M + 6), 'e'],
    ...[[8 - X, -214 * K], [-166 * K, -54 * K], [-6 * K, 106 * K], [154 * K, X - 8]].map(([a, b]) => [span(a, b, M - 4, M + 4), '']), // 교실과 복도 사이
    [span(20 * K - 4, 20 * K + 4, Y0 + 8, M - 4), ''], // 교실과 과학실 사이
  ];
  const sills = [span(-150 * K, -94 * K, Y0, Y0 + 8), span(80 * K, 136 * K, Y0, Y0 + 8), span(X - 8, X, M + 6, FRONT - 8)], doors = [-130 * K, 110 * K];
  const stairs = doors.flatMap((x) => [{ x, y: FRONT + 16, hw: 37 * K, hd: 16, h: 6, top: true }, { x, y: FRONT + 8, hw: 37 * K, hd: 8, h: 12, top: true }]);
  const desks = at([[-196, -168, 14, 9], [-112, -140, 14, 9], [-76, -140, 14, 9], [-36, -174, 20, 9], [186, -166, 26, 11], [56, -168, 22, 10], ...(K > 1 ? [[-112, -166, 14, 9], [-76, -166, 14, 9], [-196, -138, 14, 9], [-20, -138, 14, 9], [120, -152, 26, 11]] : [])]).map(([x, y, hw, hd]) => ({ x, y, hw, hd, h: IN + 13, top: true }));
  const benches = [{ x: -192 * K, y: 84 * K, hw: 36, hd: 8, turn: Math.PI / 2 }, { x: 192 * K, y: 84 * K, hw: 36, hd: 8, turn: Math.PI / 2 }, { x: -10 * K, y: FRONT + 14, hw: 36, hd: 7 }, ...(K > 1 ? [{ x: -192 * K, y: 24 * K, hw: 36, hd: 8, turn: Math.PI / 2 }, { x: 192 * K, y: 24 * K, hw: 36, hd: 8, turn: Math.PI / 2 }] : [])].map((b) => ({ ...b, h: 13, top: true }));
  const fences = [], ns = Math.round(5 * K), nf = Math.round(4 * K), ls = (Y1 - 2 - FRONT) / ns, lf = (X - 48 * K) / nf; for (let i = 0; i < ns; i++) for (const s of [-1, 1]) fences.push({ x: s * (X - 4), y: FRONT + ls * (i + 0.5), hw: ls / 2, turn: Math.PI / 2 }); for (let i = 0; i < nf; i++) for (const s of [-1, 1]) fences.push({ x: s * (48 * K + lf * (i + 0.5)), y: Y1 - 4, hw: lf / 2 }); // ns, nf 옆과 앞의 칸 수
  fences.forEach((f, i) => Object.assign(f, { hd: 2.5, h: 42, hc: 66, breaks: 130, part: 'mesh#' + i, ghost: 0.35 }));
  return {
    id: 'school', name: '학교', about: '옥상과 교실동을 오가며 싸웁니다. 철망에 세게 부딪히면 뚫리고, 열린 창문과 비상구로도 떨어집니다.',
    floors: [{ pts: yard, skirt: GROUND }], center: [0, 76], near: [0.62, 0.72], brink: 46,
    rooms: [{ x0: -X, y0: Y0, x1: X, y1: FRONT, cut: CUT, top: TOP + 8 }],
    blocks: [{ ...span(-X, X, Y0, FRONT), h: IN, top: true, slab: true, mask: false }, ...walls.map(([b]) => ({ ...b, z0: 0, h: TOP, hc: 240, wall: true, room: 0 })), ...sills.map((b) => ({ ...b, h: IN + 12, top: true, room: 0 })), ...stairs, ...desks, ...benches, ...fences],
    spawns: at([[-120, 60], [120, 60], [0, 158], [20, -78], [-190, -30], [190, -30], [-190, 160], [190, 160]]), chips: ['#d9d2c0', '#a9a294', '#7f7a72'], plain: ['#8f8a82', '#b5b3ac', '#2f8a58'],
    sea: { z: GROUND + 4, hit(o) { Arena.splash(o.x, o.y, GROUND, ['#d8c9a4', '#b09c74', '#8f7c58'], 40); Sound.slam(); } },
    look: { edge: 0.2, top: [0.86, 0.85, 0.86], side: [0.6, 0.62, 0.7], deep: [0.5, 0.64, 0.82], depth: 720, sky: [0.36, 0.6, 0.94], haze: [0.5, 0.7, 0.95], far: [640, 1900, 1, 0], sun: [-0.45, 0.5, 0.74], sunlight: [0.3, 0.27, 0.2] },
    lights: at([[-196, -78], [-20, -78], [180, -78], [-110, -150], [130, -150]]).map(([x, y]) => ({ x, y, z: IN + 44, r: 130, color: '#fff0d0', k: 0.34, seed: x, still: true })),
    air: { kind: 'glint', colors: ['#ffffff', '#ffd9e6'] },

    textures() {
      const cracks = new Set();
      for (let n = 0; n < 13 * K * K; n++) { let x = (hash(n, 1) - 0.5) * 420 * K, y = (-20 + hash(n, 2) * 210) * K, t = hash(n, 3) * TAU; for (let k = 0; k < 26 + hash(n, 4) * 30; k++) { cracks.add(Math.round(x) + ',' + Math.round(y)); t += (hash(n, k, 5) - 0.5) * 1.5; x += Math.cos(t); y += Math.sin(t); } }
      const court = bake(S, S, (px, py) => { // 옥상 바닥과 흰 선
        const x = px - S / 2 + 0.5, y = py - S / 2 + 0.5, e = Math.min(X - Math.abs(x), Y1 - y), cy = y - 84 * K, r = Math.hypot(x, cy), worn = blot(px, py, 8, S, 21) * 0.6 + blot(px, py, 4, S, 22) * 0.4 + (bayer(px, py) - 0.5) * 0.2;
        if (e < 8) return e < 1.5 ? '#e2e0da' : e > 6.8 ? '#6f6d70' : worn > 0.66 ? '#a9a6a3' : '#bdbab5';
        const line = (Math.abs(Math.abs(x) - 150 * K) < 1.7 && Math.abs(cy) < 80.5 * K + 1.5) || (Math.abs(Math.abs(cy) - 80.5 * K) < 1.7 && Math.abs(x) < 150 * K + 1) || (Math.abs(x) < 1.7 && Math.abs(cy) < 80 * K) || Math.abs(r - 34 * K) < 1.7; if (line && worn < 0.72) return worn > 0.6 ? '#d8d7d4' : '#f2f1ec';
        if (cracks.has(Math.round(x) + ',' + Math.round(y))) return '#66646a';
        const u = (x + S / 2) % 59, v = (y + S / 2) % 59; if (u < 1 || v < 1) return '#858389'; const t = worn * 0.55 + blot(px, py, 32, S, 23) * 0.5 + hash((x + S / 2) / 59 | 0, (y + S / 2) / 59 | 0, 4) * 0.16; return t > 0.74 ? '#8f8d92' : t > 0.55 ? '#9d9ba0' : t > 0.38 ? '#a9a7aa' : '#b6b4b5';
      });
      const inside = bake(S, Math.ceil(FRONT - Y0) + 32, (px, py) => { // 실내 바닥: 복도는 돌바닥, 교실은 마루, 과학실은 타일
        const x = px - S / 2 + 0.5, y = py - IY + 0.5, t = blot(px, py, 8, S, 24) * 0.6 + (bayer(px, py) - 0.5) * 0.2;
        const half = (FRONT - M) / 2 - 10.5; if (y > M) { if (Math.abs(y - CY) > half && Math.abs(y - CY) < half + 2) return '#7f9c8a'; return (px >> 5) + (py >> 5) & 1 ? (t > 0.4 ? '#cfc9b6' : '#dad4c2') : t > 0.4 ? '#c3bda9' : '#cec8b5'; }
        if (x < 20 * K) { const j = py / 8 | 0, c = (px + j * 37) % 64; if (py % 8 === 0 || c === 0) return '#7c5230'; return t + hash(j, (px + j * 37) / 64 | 0, 5) * 0.4 > 0.5 ? '#b07f4c' : '#c4925b'; }
        if (px % 24 === 0 || py % 24 === 0) return '#7fa39a'; return (px / 24 | 0) + (py / 24 | 0) & 1 ? '#b9d4cb' : t > 0.42 ? '#a3c3b9' : '#adccc2';
      });
      const plaster = (x, y, c) => { const t = blot(x, y, 16, 512, 25) * 0.6 + blot(x, y, 4, 512, 26) * 0.3 + (bayer(x, y) - 0.5) * 0.14; return t > 0.6 ? c[2] : t > 0.34 ? c[1] : c[0]; }, CREAM = ['#ece0c2', '#e0d3b2', '#d0c29f'];
      const pane = (u, v, w, h) => { if (u < 2 || v < 2 || u > w - 3 || v > h - 3) return '#eef0ee'; if (Math.abs(u - w / 2) < 1.2 || Math.abs(v - h * 0.42) < 1) return '#dfe3e2'; const s = (u + v) % 26; return s < 5 ? '#a8dcf2' : v < h * 0.42 ? '#5f9fc8' : '#4a86b4'; };
      const outer = bake(64, 64, (x, y) => (y < 2 ? '#b9ab88' : y > 54 ? (y === 55 ? '#8f8266' : '#a59877') : x > 8 && x < 56 && y > 11 && y < 42 ? (x < 11 || x > 53 || y < 14 || y > 39 ? '#8a7f68' : pane(x - 11, y - 14, 43, 26)) : plaster(x, y, CREAM)));
      const facade = bake(64, 64, (x, y) => (y < 5 ? (y === 0 ? '#f4ead0' : '#c8ba97') : x > 7 && x < 57 && y > 17 && y < 52 ? (x < 10 || x > 54 || y < 20 || y > 49 ? '#8a7f68' : pane(x - 10, y - 20, 45, 30)) : x < 3 ? '#cbbd99' : plaster(x, y, CREAM)));
      const other = bake(64, 64, (x, y) => (y < 4 ? '#c9ced6' : x > 7 && x < 57 && y > 17 && y < 52 ? (x < 10 || x > 54 || y < 20 || y > 49 ? '#9aa2ae' : pane(x - 10, y - 20, 45, 30)) : plaster(x, y, ['#f2f3f4', '#e6e8ea', '#d5d9dd'])));
      const inner = bake(64, 64, (x, y) => (y > 51 ? '#7a5a3a' : y > 33 ? (y < 35 ? '#5f8f78' : plaster(x, y, ['#8fc0a4', '#82b498', '#76a68b'])) : plaster(x, y, ['#f6efdc', '#ece4ce', '#ded5bc'])));
      const glassy = bake(64, 64, (x, y) => (y > 6 && y < 32 && x > 4 && x < 60 ? pane(x - 4, y - 6, 56, 26) : y > 51 ? '#7a5a3a' : y > 33 ? (y < 35 ? '#5f8f78' : plaster(x, y, ['#8fc0a4', '#82b498', '#76a68b'])) : plaster(x, y, ['#f6efdc', '#ece4ce', '#ded5bc'])));
      const mesh = bake(32, 48, (x, y) => (y < 3 ? (y ? '#2c8a58' : '#62c892') : y > 44 ? '#236b45' : (x + y) % 8 === 0 || (x - y + 80) % 8 === 0 ? '#3fae74' : null)), pole = bake(8, 48, (x, y) => (x < 2 ? '#62c892' : x > 5 ? '#1f6541' : '#2f9160'));
      const concrete = PAINT.rough(128, 128, [[0.36, '#8b898e'], [0.55, '#9b999c'], [9, '#aba9aa']], 27), cap = PAINT.rough(64, 64, [[0.4, '#c9bda0'], [9, '#ddd1b3']], 28), slats = PAINT.planks(64, 32, 8, ['#d98a4e', '#c07440', '#a35e32', '#5c321c'], 29), iron = PAINT.rough(16, 16, [[0.5, '#33313c'], [9, '#4a4856']], 30, [8, 4, 4]);
      const board = bake(96, 32, (x, y) => (x < 2 || y < 2 || x > 93 || y > 28 ? '#b98a56' : y > 26 ? '#8a6238' : (x > 12 && x < 52 && [8, 13, 18].includes(y) && hash(x >> 2, y) > 0.3) || (x > 62 && x < 84 && Math.abs(Math.hypot(x - 73, y - 13) - 7) < 0.7) ? '#dff0e4' : blot(x, y, 8, 96, 31) > 0.6 ? '#2f6a50' : '#275a45')), exit = bake(32, 16, (x, y) => (x < 1 || y < 1 || x > 30 || y > 14 ? '#ffffff' : (x > 5 && x < 9 && y > 2 && y < 6) || (y > 5 && y < 13 && Math.abs(x - 7 - (y - 6) * (y > 9 ? 0.9 : 0)) < 2) || (y === 8 && x > 3 && x < 12) || (x > 15 && x < 27 && (y === 7 || y === 8)) || (x > 22 && x < 27 && Math.abs(y - 7.5) < 27 - x) ? '#ffffff' : '#16a05a'));
      const lab = bake(64, 32, (x, y) => (y < 3 ? '#f4f6f6' : x % 32 < 1 ? '#6f8288' : x % 32 > 13 && x % 32 < 19 && y > 9 && y < 12 ? '#d9a441' : '#9fb4ba')), unit = bake(64, 32, (x, y) => (x % 32 > 3 && x % 32 < 29 && y > 5 && y < 27 ? (y % 4 < 2 ? '#3d4048' : '#9da3ac') : '#c3c8ce'));
      const ground = bake(512, 512, (px, py) => { const x = px - 256, y = py - 256, k = Math.hypot(x / 1.5, y), t = blot(px, py, 8, 512, 32) * 0.5 + blot(px, py, 32, 512, 33) * 0.5 + (bayer(px, py) - 0.5) * 0.14; if (k < 118) return Math.abs(k - 116) < 1.5 || Math.abs(k - 88) < 1 || Math.abs(k - 102) < 0.8 ? '#f4efe2' : k > 88 ? (t > 0.5 ? '#c0714a' : '#cc7d54') : t > 0.55 ? '#d6bd86' : '#e2cb96'; return t > 0.62 ? '#4f8f48' : t > 0.45 ? '#5fa152' : '#72b25c'; });
      return { court, inside, outer, facade, other, inner, glassy, mesh, pole, concrete, cap, slats, iron, board, exit, lab, unit, ground, leafy: PAINT.rough(64, 64, [[0.36, '#2f6e35'], [0.5, '#3f8a40'], [0.64, '#55a54b'], [9, '#7cc45c']], 34, [16, 8, 4]), block: bake(64, 64, (x, y) => (x % 16 > 3 && x % 16 < 13 && y % 16 > 4 && y % 16 < 12 ? '#9fb8d8' : '#c2d2e8')) };
    },
    build(m) {
      m.face('court', yard, 0, { uv: (x, y) => [x + S / 2, y + S / 2] }); m.face('inside', loopOf([[-X, Y0], [X, Y0], [X, FRONT], [-X, FRONT]]), IN, { uv: (x, y) => [x + S / 2, y + IY] });
      m.box({ x: 0, y: 0, hw: X, hd: Y1 }, GROUND, 0, { n: 'facade', e: 'facade', s: 'facade', w: 'facade' });
      m.box({ x: 0, y: (Y0 + FRONT) / 2, hw: X, hd: (FRONT - Y0) / 2 }, 0, IN, { n: 'cap', e: 'cap', s: 'cap', w: 'cap' }, { tint: [0.8, 0.78, 0.76] });
      // 벽. 낮춰 그릴 때 보이는 윗면을 따로 둔다
      for (const [b, out] of walls) { const t = { n: 'inner', e: 'inner', s: 'inner', w: 'inner', top: 'cap3' }; if (out) t[out] = 'outer'; else { t.n = 'glassy'; t.s = 'glassy'; } m.box(b, IN, TOP, Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v === 'cap3' ? v : v + 3]))); m.face('cap', rectOf(b), CUT, { uv: (x, y) => [x + 512, y + 512] }); }
      for (const b of sills) { m.box(b, IN, IN + 12, { n: 'inner', e: 'inner', s: 'inner', w: 'inner', top: 'cap' }); m.box(b, TOP - 12, TOP, { n: 'inner3', e: 'inner3', s: 'inner3', w: 'inner3', top: 'cap3' }); m.face('cap3', rectOf(b), TOP - 12); } // 열린 창문의 위아래
      for (const [a, b, y] of [[-157, -103, FRONT - 4], [83, 137, FRONT - 4], [-214, -166, M], [-54, -6, M], [106, 154, M]].map(([a, b, y]) => [a * K, b * K, y])) { const q = { x: (a + b) / 2, y, hw: (b - a) / 2, hd: 4 }; m.box(q, TOP - 16, TOP, { n: 'inner3', s: y > M ? 'outer3' : 'inner3', top: 'cap3' }); m.face('cap3', rectOf(q), TOP - 16); } // 문 위
      for (const s of stairs) m.box(s, 0, s.h, { n: 'concrete', e: 'concrete', s: 'concrete', w: 'concrete', top: 'concrete' }, { tint: [0.84, 0.83, 0.84], topTint: [1.16, 1.15, 1.12] });
      // 비상구, 칠판, 시계
      m.quad('exit3', [-X + 9, CY + 17, 62], [-X + 9, CY - 15, 62], [-X + 9, CY - 15, 74], [-X + 9, CY + 17, 74], [1, 0, 0], [0, 16, 32, 0], [1, 1, 1], 0.9); m.quad('exit3', [-X - 1, CY - 15, 62], [-X - 1, CY + 17, 62], [-X - 1, CY + 17, 74], [-X - 1, CY - 15, 74], [-1, 0, 0], [0, 16, 32, 0], [1, 1, 1], 0.9);
      m.quad('board', [-39 * K - 45, Y0 + 8.6, IN + 16], [-39 * K + 45, Y0 + 8.6, IN + 16], [-39 * K + 45, Y0 + 8.6, IN + 48], [-39 * K - 45, Y0 + 8.6, IN + 48], [0, 1, 0], [0, 32, 96, 0]);
      for (const [x, y, hw, hd] of desks.map((d) => [d.x, d.y, d.hw, d.hd])) {
        if (x > 24) { m.box({ x, y, hw, hd }, IN, IN + 13, { n: 'lab', e: 'lab', s: 'lab', w: 'lab', top: 'cap' }, { topTint: [1.1, 1.15, 1.2] }); for (let i = 0; i < 4; i++) m.prism('leafy', { x: x - hw + 9 + i * 9, y: y + (i & 1 ? 3 : -3), r: 2.4 }, IN + 13, IN + 19 + (i % 3) * 2, { n: 6, tint: [[1.6, 0.6, 1.8], [0.5, 1.4, 2.2], [1.9, 1.3, 0.5], [0.8, 1.7, 1]][i], glow: 0.3 }); continue; }
        m.box({ x, y, hw, hd }, IN + 10, IN + 13, 'slats'); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box({ x: x + u * (hw - 2), y: y + v * (hd - 2), hw: 1, hd: 1 }, IN, IN + 10, 'iron');
      }
      for (const b of benches) { const c = Math.cos(b.turn || 0), s = Math.sin(b.turn || 0); m.box(b, 9, 13, 'slats', { topUV: (x, y) => [(x - b.x) * c + (y - b.y) * s + 32, (y - b.y) * c - (x - b.x) * s + 8] }); for (const u of [-1, 1]) m.box({ ...b, x: b.x + c * u * (b.hw - 7), y: b.y + s * u * (b.hw - 7), hw: 3, hd: b.hd - 1 }, 0, 9, 'iron'); }
      for (const f of fences) { const c = Math.cos(f.turn || 0), s = Math.sin(f.turn || 0); m.sheet('mesh#' + f.part.split('#')[1], f.x, f.y, f.turn || 0, f.hw * 2, 0, f.h, [0, 0, f.hw * 2, 48], { n: [0, 0.5, 0.8] }); for (const u of [-1, 1]) m.box({ x: f.x + c * u * f.hw, y: f.y + s * u * f.hw, hw: 1.8, hd: 1.8 }, 0, f.h + 3, 'pole', { topTint: [1.3, 1.3, 1.3] }); }
      // 지붕과 그 위의 물건
      const roof = { x: 0, y: (Y0 + FRONT) / 2, hw: X + 5, hd: (FRONT - Y0) / 2 + 5 }; m.box(roof, TOP, TOP + 8, { n: 'roof4', e: 'roof4', s: 'roof4', w: 'roof4', top: 'roof4' }, { topTint: [1.06, 1.06, 1.08], tint: [0.94, 0.94, 0.98] });
      m.box({ x: 150 * K, y: -140 * K, hw: 26, hd: 16 }, TOP + 8, TOP + 30, { n: 'unit4', e: 'unit4', s: 'unit4', w: 'unit4', top: 'roof4' }, { topTint: [1.3, 1.3, 1.34] }); m.box({ x: 90 * K, y: -150 * K, hw: 20, hd: 14 }, TOP + 8, TOP + 26, { n: 'unit4', e: 'unit4', s: 'unit4', w: 'unit4', top: 'roof4' }, { topTint: [1.3, 1.3, 1.34] });
      m.prism('tank4', { x: -150 * K, y: -130 * K, r: 24 }, TOP + 14, TOP + 46, { n: 12, tint: [0.6, 0.85, 1.25], topTint: [0.8, 1.1, 1.5] });
      // 아래의 운동장과 나무, 이웃한 건물, 먼 도시
      { const E = 2200 * K; m.quad('ground', [-E, E, GROUND], [E, E, GROUND], [E, -E, GROUND], [-E, -E, GROUND], UP, [-1100 + 90, 1100 - 90, 1100 + 90, -1100 - 90]); }
      for (const [x, y, hw, hd, z] of at([[-470, -90, 110, 190, 34], [-420, -420, 190, 70, -30], [520, -330, 90, 130, -60]])) m.box({ x, y, hw: hw * K, hd: hd * K }, GROUND, z, { n: z > 0 ? 'otherx' : 'other', e: z > 0 ? 'otherx' : 'other', s: z > 0 ? 'otherx' : 'other', w: z > 0 ? 'otherx' : 'other', top: z > 0 ? 'concretex' : 'concrete' }, { topTint: [1.1, 1.1, 1.14] });
      for (let i = 0; i < 46 * K; i++) { const a = hash(i, 41) * TAU, r = (330 + hash(i, 42) * 420) * K, x = Math.cos(a) * r * 1.1, y = Math.sin(a) * r, q = 24 + hash(i, 43) * 22; if (x < -330 * K && y < 130 * K) continue; const ring = (k) => ringOf(8, (t, j) => q * k * (0.88 + hash(i, j, 44) * 0.24), i).map(([u, v]) => [u + x, v + y]), z = GROUND + 22; m.prism('slats', { x, y, r: 5 }, GROUND, z + 6, { n: 6, tint: [0.7, 0.55, 0.45], cap: false }); m.wall('leafy', ring(0.7), ring(1), z, z + q * 0.5, { tint: [0.72, 0.78, 0.74] }); m.wall('leafy', ring(1), ring(0.72), z + q * 0.5, z + q * 1.15); m.face('leafy', ring(0.72), z + q * 1.15, { tint: [1.2, 1.2, 1.1] }); }
      for (let i = 0; i < 46; i++) { const a = (i / 46) * TAU, r = (1050 + hash(i, 51) * 260) * K, h = (90 + hash(i, 52) * 260) * K; m.box({ x: Math.cos(a) * r, y: Math.sin(a) * r, hw: (44 + hash(i, 53) * 34) * K, hd: 40, turn: a + Math.PI / 2 }, GROUND, GROUND + h, 'blockx', { glow: 0.35 }); }
    },
    alias: { outer3: 'outer', inner3: 'inner', glassy3: 'glassy', cap3: 'cap', exit3: 'exit', roof4: 'concrete', unit4: 'unit', tank4: 'concrete', otherx: 'other', concretex: 'concrete', blockx: 'block' },
    kinds: { outer3: [3, 0], inner3: [3, 0], glassy3: [3, 0], cap3: [3, 0], exit3: [3, 0], roof4: [4, 0], unit4: [4, 0], tank4: [4, 0], otherx: 1, concretex: 1, blockx: 1 },
  };
}));
