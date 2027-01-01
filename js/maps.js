'use strict';
// 맵 목록. 맵을 더 만들려면 MAPS 에 같은 모양의 항목을 하나 더한다.
//   rim    바닥의 가장자리 [x, y] 목록(가운데에서 모두 보이는 모양). 이 밖은 낭떠러지다
//   posts  부딪히는 기둥 { x, y, r, h }, flames 불꽃 { x, y, z }, spawns 시작 자리
//   look   빛과 어둠의 색, lights 늘 켜진 빛, build 입체 모양과 무늬

const hash = (i, j, k = 0) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
// 0~1 의 부드러운 얼룩. per 마다 되풀이된다
function blot(x, y, size, per, seed = 0) {
  const u = x / size, v = y / size, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, n = Math.round(per / size), at = (a, b) => hash(((a % n) + n) % n, ((b % n) + n) % n, seed), s = (t) => t * t * (3 - 2 * t);
  return lerp(lerp(at(i, j), at(i + 1, j), s(f)), lerp(at(i, j + 1), at(i + 1, j + 1), s(f)), s(g));
}

const MAPS = [(() => {
  const N = 72, near = (a, b, w) => { const d = Math.abs(((a - b + 540) % 360) - 180); return d < w ? 1 - d / w : 0; };
  // 둥근 바닥의 세 곳이 무너져 내려 안쪽으로 파여 있다
  const rim = ringOf(N, (a, i) => { const g = (a / TAU) * 360; return 214 - 46 * near(g, 22, 15) ** 0.6 - 36 * near(g, 168, 12) ** 0.6 - 40 * near(g, 262, 13) ** 0.6 - ((near(g, 22, 20) || near(g, 168, 17) || near(g, 262, 18)) ? hash(i, 3) * 9 : hash(i, 7) * 1.5); });
  const posts = [45, 135, 225, 315].map((g) => { const a = (g / 360) * TAU; return { x: Math.cos(a) * 178, y: Math.sin(a) * 178, r: 11, h: 34 }; });
  return {
    id: 'abyss', name: '나락 투기장', rim, posts,
    flames: posts.map((p, i) => ({ x: p.x, y: p.y, z: p.h + 5, seed: i * 0.37 })),
    spawns: [[-92, 46], [92, -46], [70, 78], [-70, -78]],
    look: { top: [0.5, 0.47, 0.62], side: [0.27, 0.25, 0.4], deep: [0.052, 0.03, 0.085], ember: [0.85, 0.24, 0.16] },
    lights: posts.map((p, i) => ({ x: p.x, y: p.y, z: p.h + 26, r: 250, color: '#ff9a4a', k: 0.95, seed: i * 1.7 })),

    textures() {
      // 바닥: 겹겹의 둥근 돌판, 가운데에는 X 문장
      const S = 512, cracks = new Map();
      for (let n = 0; n < 26; n++) { // 금: 가장자리에서 안쪽으로 구불구불 뻗는다
        let a = hash(n, 1) * TAU, r = n < 16 ? 205 : 60 + hash(n, 9) * 120, x = Math.cos(a) * r, y = Math.sin(a) * r, t = a + Math.PI + (hash(n, 2) - 0.5);
        for (let k = 0, len = 18 + hash(n, 4) * 46; k < len; k++) { cracks.set(Math.round(x) + ',' + Math.round(y), 1); if (k < len * 0.4) cracks.set(Math.round(x + 1) + ',' + Math.round(y), 1); t += (hash(n, k, 5) - 0.5) * 1.1; x += Math.cos(t); y += Math.sin(t); }
      }
      const P = { a: '#8b8296', b: '#7c7389', c: '#978ea1', line: '#3d354a', lit: '#aba2b4', shade: '#665d74', crack: '#332c40', gold: '#c79a5a', gold2: '#8a6437', red: '#a82a46', red2: '#7c1e36', core: '#4c4259', rim: '#b9b0c2' };
      const rings = [[58, 1], [64, 0], [104, 16, 0], [146, 24, 0.5], [190, 32, 0], [240, 40, 0.5]]; // [바깥 반지름, 나눈 수, 어긋남]
      const floor = bake(S, S, (px, py) => {
        const x = px - S / 2 + 0.5, y = py - S / 2 + 0.5, r = Math.hypot(x, y), a = Math.atan2(y, x), e = Arena.edgeOf(rim, x, y);
        if (e < -3) return P.shade;
        if (cracks.has(Math.round(x) + ',' + Math.round(y))) return P.crack;
        if (e < 2) return P.rim;
        const worn = blot(px, py, 32, S, 3) * 0.6 + blot(px, py, 8, S, 4) * 0.4, dust = worn + (bayer(px, py) - 0.5) * 0.25;
        if (r < 58) { // 문장
          if (r > 55.5) return P.line;
          const u = Math.abs(x), v = Math.abs(y), cut = Math.abs(u - v) / 1.414, arm = Math.max(u, v);
          if (arm < 41 && cut < 2 + arm * 0.16 && !(cut > 0.9 + arm * 0.16)) return dust > 0.66 ? P.red2 : P.red;
          if (arm < 42 && cut < 3.4 + arm * 0.16) return P.line;
          if (r > 48 && r < 52) return dust > 0.72 ? P.gold2 : P.gold;
          return dust > 0.62 ? P.shade : P.core;
        }
        if (r < 64) return r > 62.5 ? P.line : dust > 0.7 ? P.gold2 : P.gold;
        if (e > 17 && e < 21 && dust < 0.62) return dust < 0.4 ? P.red : P.red2; // 가장자리를 알리는 붉은 선
        const k = rings.findIndex((q) => r < q[0]), [out, n, off] = rings[k], inr = rings[k - 1][0], f = (((a / TAU) * n + off) % n + n) % n, i = Math.floor(f), arc = ((f - i) * TAU * r) / n, arcEnd = (TAU * r) / n - arc;
        if (r - inr < 1.3 || arc < 1.3) return P.line;
        if (r - inr < 2.5 || (arc < 2.5 && Math.cos(a) > 0)) return P.lit;
        if (out - r < 1.2 || arcEnd < 1.2) return P.shade;
        const tone = hash(i, k, 2) * 0.7 + dust * 0.6;
        return tone > 0.95 ? P.shade : tone > 0.62 ? P.b : tone > 0.28 ? P.a : P.c;
      });
      const brick = (w, h, bw, bh, pal, seed) => bake(w, h, (x, y) => {
        const j = Math.floor(y / bh), q = (x + (j & 1 ? bw / 2 : 0)) % w, i = Math.floor(q / bw), u = q % bw, v = y % bh;
        if (u < 1 || v < 1) return pal[3]; if (v < 2) return pal[0];
        const t = hash(i, j, seed) * 0.6 + blot(x, y, 8, w, seed) * 0.5 + (bayer(x, y) - 0.5) * 0.15;
        return t > 0.75 ? pal[2] : t > 0.35 ? pal[1] : pal[0];
      });
      const rock = bake(128, 128, (x, y) => { // 벼랑: 세로로 갈라진 바위
        const s = blot(x, y * 0.25, 8, 128, 11) * 0.5 + blot(x, y, 16, 128, 12) * 0.35 + blot(x, y, 4, 128, 13) * 0.25 + (bayer(x, y) - 0.5) * 0.1;
        return s > 0.72 ? '#9c8fa3' : s > 0.56 ? '#7e7288' : s > 0.42 ? '#61566d' : s > 0.33 ? '#483e55' : '#2e2739';
      });
      // 관중: 두 장을 번갈아 보여 들썩이게 한다
      const cloth = ['#5b3a4d', '#3f4264', '#6a4a3c', '#3c5150', '#5a5468', '#7a3040', '#4a3b63', '#6b6354'], face = ['#c79a80', '#a87a62', '#d8b096', '#8a6250'], hair = ['#2a2230', '#4b3328', '#6e5a48', '#3a3a46'];
      const crowd = bake(264, 64, (x, y) => {
        const fr = y >> 5, v = y & 31, i = (x / 12) | 0, u = x - i * 12 + 0.5, wild = hash(i, 5), up = wild > 0.4 && (hash(i, 6) > 0.5) === (fr === 1) ? 2 : 0, h = 7 + Math.floor(hash(i, 2) * 4) - up, c = cloth[(hash(i, 1) * 8) | 0], skin = face[(hash(i, 4) * 4) | 0], k = Math.abs(u - 6);
        if (wild > 0.74 && up && v >= h - 6 && v < h + 9) { const arm = 4.6 + (h + 9 - v) * 0.06; if (Math.abs(k - arm) < 0.9) return v < h - 3 ? skin : c; } // 두 팔을 든 사람
        if (v >= h && v < h + 7) { const r = v - h; if (k < (r === 0 || r === 6 ? 2 : 3.2)) return r < 2 || (r < 5 && k > 2.2 && hash(i, 7) > 0.4) ? hair[(hash(i, 3) * 4) | 0] : r === 4 && k > 0.8 && k < 2 ? '#2a1a24' : skin; }
        if (v < h + 7) return null;
        const r = v - h - 7, half = r === 0 ? 3 : r === 1 ? 4.6 : 5.4;
        if (k > half) return r > 6 ? '#17111f' : null;
        if (r > 9 + hash(i, 9) * 3) return '#17111f'; // 앞자리 난간에 가린 아래쪽
        return k > 4 && r > 2 ? '#241b2c' : r > 6 && bayer(x, y) < 0.5 ? '#2c2235' : k < 0.6 && hash(i, 10) > 0.5 ? skin : c;
      });
      // 뒷벽: 아치와 그 안의 어둠
      const arch = bake(64, 96, (x, y) => {
        const u = Math.abs(x - 31.5), inArch = u < 17 && y > 30 && (y > 47 || Math.hypot(u, y - 47) < 17), edge = u < 21 && y > 26 && (y > 47 || Math.hypot(u, y - 47) < 21);
        if (inArch) return bayer(x, y) < (y - 50) / 90 ? '#2b2036' : '#150f1e';
        if (edge) return ((y / 7) | 0) % 2 ? '#a093a8' : '#8b7f95';
        if (y < 8) return y < 2 ? '#b3a8bb' : y > 6 ? '#3b3348' : '#8b7f95';
        const j = (y / 9) | 0, q = (x + (j & 1 ? 8 : 0)) % 64, k = q % 16, v = y % 9;
        return k < 1 || v < 1 ? '#3f364c' : hash((q / 16) | 0, j, 8) > 0.5 ? '#74697f' : '#685d74';
      });
      const banner = bake(32, 80, (x, y) => {
        if (y > 66 + Math.abs(x - 15.5) * 0.75) return null;
        if (x < 2 || x > 29 || y < 3) return '#c79a5a';
        const u = Math.abs(x - 15.5), v = Math.abs(y - 32);
        if (Math.max(u, v) < 10 && Math.abs(u - v) < 2.6) return '#f0e4ea';
        return bayer(x, y) < (Math.sin(x * 0.5) + 1) * 0.35 ? '#7c1e36' : '#a82a46';
      });
      const chain = bake(16, 8, (x, y) => { const a = Math.hypot((x - 4) / 4.6, (y - 3.5) / 3.4), b = x > 7 && x < 16 && y > 2 && y < 5; return a < 1 && a > 0.5 ? (y < 4 ? '#a79fb6' : '#5f566f') : b ? (y === 3 ? '#8d849d' : '#544b64') : null; });
      const torch = bake(16, 16, (x, y) => { const k = x >> 3, u = (x & 7) - 3.5 + (k ? 0.6 : -0.4) * (y < 6), w = y < 10 ? (y + 1) * 0.33 : 3.6 - (y - 10) * 0.35; return Math.abs(u) < w ? (Math.abs(u) < w * 0.45 && y > 6 ? '#fff0b8' : Math.abs(u) < w * 0.75 ? '#ffb347' : '#e8582a') : null; });
      const mist = bake(128, 128, (x, y) => { const v = Math.round((blot(x, y, 32, 128, 21) * 0.6 + blot(x, y, 16, 128, 22) * 0.4) * 255).toString(16).padStart(2, '0'); return '#' + v + v + v; });
      return { floor, rock, brick: brick(64, 64, 16, 8, ['#a399ad', '#8a8096', '#786e85', '#453c52'], 5), seat: brick(64, 32, 32, 16, ['#8b8197', '#776d83', '#6a6077', '#40384c'], 6), crowd, arch, banner, chain, torch, mist };
    },

    build(m) {
      const up = [0, 0, 1], C = 256;
      for (let i = 0; i < N; i++) { const a = rim[i], b = rim[(i + 1) % N]; m.tri('floor', [0, 0, 0], [...a, 0], [...b, 0], up, [[C, C], [a[0] + C, a[1] + C], [b[0] + C, b[1] + C]]); }
      // 바닥판의 옆면과 그 아래로 끝없이 내려가는 바위기둥
      const inset = (k, j) => rim.map(([x, y], i) => { const q = k - hash(i, j) * 0.05; return [x * q, y * q]; }), r1 = inset(0.97, 1), r2 = inset(0.9, 2), r3 = inset(0.84, 3);
      m.wall('brick', rim, rim, -16, 0); m.wall('rock', r1, rim, -40, -16, { v: 24 }); m.wall('rock', r2, r1, -170, -40, { v: 130 }); m.wall('rock', r3, r2, -460, -170, { v: 290 });
      // 화로 기둥
      for (const p of posts) {
        const at = (r, n = 8) => ringOf(n, r, 0.5).map(([x, y]) => [x + p.x, y + p.y]), cap = (r, z, t) => { const q = at(r); q.forEach((a, i) => { const b = q[(i + 1) % 8]; m.tri('slab', [p.x, p.y, z], [...a, z], [...b, z], up, [[16, 8], [16 + a[0] - p.x, 8 + a[1] - p.y], [16 + b[0] - p.x, 8 + b[1] - p.y]], t); }); };
        m.wall('brick', at(13), at(13), 0, 5); cap(13, 5); m.wall('brick', at(9.5), at(9), 5, p.h - 5); m.wall('brick', at(9), at(13), p.h - 5, p.h); m.wall('slab', at(13), at(13), p.h, p.h + 4, { tint: [0.45, 0.38, 0.42] }); cap(12.9, p.h + 3.5, [1.5, 0.7, 0.35]);
      }
      // 낭떠러지를 둘러싼 관중석: 안쪽 벽, 계단식 자리와 관중, 아치 벽, 횃불과 깃발
      const K = 60, R0 = 345, tiers = 4, warm = [1.25, 1.02, 0.9];
      const ring = (r) => ringOf(K, r, 0.5);
      m.wall('rock2', ring(R0), ring(R0), -460, -34, { inward: true, v: 426 }); m.wall('brick2', ring(R0), ring(R0), -34, -6, { inward: true });
      for (let k = 0; k < tiers; k++) {
        const r = R0 + k * 27, z = -6 + k * 17, a = ring(r), b = ring(r + 27), tint = [0.8 + k * 0.12, 0.76 + k * 0.1, 0.8 + k * 0.08];
        a.forEach((p, i) => { const q = a[(i + 1) % K], s = b[(i + 1) % K], t = b[i]; m.quad('seat', [...p, z], [...q, z], [...s, z], [...t, z], up, [0, 27, 32, 0], tint); });
        m.wall('seat', b, b, z, z + 17, { inward: true, tint });
        m.wall('crowd', ring(r + 15), ring(r + 15), z, z + 32, { inward: true, v: 32, tint: [1, 0.94, 0.96], glow: 0.5 });
      }
      const Rb = R0 + tiers * 27, zb = -6 + tiers * 17;
      m.wall('arch', ring(Rb), ring(Rb), zb, zb + 96, { inward: true, v: 96, tint: warm, uscale: 64 / Math.round((TAU * Rb) / K) * 1.0 });
      for (let i = 0; i < K; i++) {
        const a = ((i + 0.5) / K) * TAU, c = Math.cos(a), s = Math.sin(a), face = (w, r, z0, z1, tex, uv, glow) => { const x = c * r, y = s * r; m.quad(tex, [x + s * w, y - c * w, z0], [x - s * w, y + c * w, z0], [x - s * w, y + c * w, z1], [x + s * w, y - c * w, z1], [-c, -s, 0], uv, [1, 1, 1], glow); };
        if (i % 5 === 2) face(16, Rb - 2, zb + 8, zb + 88, 'banner', [0, 80, 32, 0], 0.25); else if (i % 5 === 0) face(7, Rb - 4, zb + 56, zb + 76, 'torch', [0, 16, 8, 0], 1);
      }
      // 기둥과 관중석을 잇는 쇠사슬
      posts.forEach((p) => {
        const a = Math.atan2(p.y, p.x), c = Math.cos(a), s = Math.sin(a), n = 14, from = 200, to = R0 + 2, at = (i) => { const t = i / n, r = lerp(from, to, t); return [c * r, s * r, lerp(-8, -14, t) - Math.sin(t * Math.PI) * 22]; };
        for (let i = 0; i < n; i++) {
          const q = at(i), w = at(i + 1), l = Math.hypot(w[0] - q[0], w[1] - q[1], w[2] - q[2]), u = i * 11;
          m.quad('chain', [q[0], q[1], q[2] - 4], [w[0], w[1], w[2] - 4], [w[0], w[1], w[2] + 4], [q[0], q[1], q[2] + 4], up, [u, 8, u + l, 0]);
          m.quad('chain', [q[0] + s * 4, q[1] - c * 4, q[2]], [w[0] + s * 4, w[1] - c * 4, w[2]], [w[0] - s * 4, w[1] + c * 4, w[2]], [q[0] - s * 4, q[1] + c * 4, q[2]], up, [u + 8, 8, u + 8 + l, 0]);
        }
      });
      // 안개 세 겹. 깊을수록 붉다
      [[-330, [0.72, 0.2, 0.13], 0.95], [-215, [0.4, 0.12, 0.26], 0.6], [-115, [0.27, 0.2, 0.42], 0.36]].forEach(([z, tint, k]) => { const R = 345; m.quad('mist', [-R, -R, z], [R, -R, z], [R, R, z], [-R, R, z], up, [-R, -R, R, R], tint, k); });
    },
    // 같은 무늬를 쓰지만 카메라 쪽을 걷어 내야 하는 것은 이름을 따로 둔다
    alias: { rock2: 'rock', brick2: 'brick', slab: 'seat' },
    kinds: { rock2: 1, brick2: 1, seat: 1, crowd: 1, arch: 1, banner: 1, torch: 1, mist: 2 },
    slide: { crowd: (t) => [0, (t * 2.6) % 2 < 1 ? 0 : 32], torch: (t) => [(t * 7) % 2 < 1 ? 0 : 8, 0] },
  };
})()];

/* 지금 맵의 바닥, 가장자리, 기둥 */
const Arena = {
  map: null,

  // 가장자리까지의 거리. 안쪽이 +, 낭떠러지 쪽이 -
  sector(rim, x, y) { // 가운데에서 본 방향의 가장자리 선분
    const n = rim.length, a = Math.atan2(y, x), g = Math.round((((a / TAU) * n) % n + n) % n) % n;
    for (const i of [g, (g + n - 1) % n, (g + 1) % n, (g + n - 2) % n]) { const p = rim[i], q = rim[(i + 1) % n]; if (p[0] * y - p[1] * x >= -1e-6 && x * q[1] - y * q[0] >= -1e-6) return [p, q]; }
    return [rim[g], rim[(g + 1) % n]];
  },
  edgeOf(rim, x, y) { const [p, q] = this.sector(rim, x, y), dx = q[0] - p[0], dy = q[1] - p[1]; return (dx * (y - p[1]) - dy * (x - p[0])) / Math.hypot(dx, dy); },
  edge(x, y) { return this.edgeOf(this.map.rim, x, y); },
  inside(o) { return this.edge(o.x, o.y) > 0; },
  shift(o, by) { const [p, q] = this.sector(this.map.rim, o.x, o.y), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); o.x -= (dy / l) * by; o.y += (dx / l) * by; },
  keepIn(o, m = 5) { for (let i = 0; i < 2; i++) { const e = this.edge(o.x, o.y); if (e < m) this.shift(o, m - e); } },
  keepOut(o, m = 9) { const e = this.edge(o.x, o.y); if (e > -m) this.shift(o, -m - e); },
  // 부딪히는 것: 기둥과, 다른 사람이 세운 벽
  solids(o) { return World.walls.length ? [...this.map.posts, ...World.walls.filter((w) => w.owner !== o)] : this.map.posts; },
  // 가장자리에서 안쪽을 가리키는 방향
  inward(x, y) { const [p, q] = this.sector(this.map.rim, x, y), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return { x: -dy / l, y: dx / l }; },
  // 기둥에 부딪힌다. 날아가던 중이면 튕긴다
  collide(o, bounce = false) {
    for (const c of World.cages) { // 가시 우리: 안에 있던 상대는 못 나가고 밖에 있던 상대는 못 들어온다. 세운 쪽은 지나다닌다
      if (c.owner === o) continue;
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy) || 1, inner = c.inside.has(o), k = inner ? d - (c.r - 12) : c.r + 12 - d;
      if (k <= 0 || (!inner && d < c.r - 30)) continue;
      const s = inner ? -1 : 1, nx = (dx / d) * s, ny = (dy / d) * s, v = o.vx * nx + o.vy * ny;
      o.x += nx * k; o.y += ny * k; if (v < 0) { o.vx -= nx * v * 1.3; o.vy -= ny * v * 1.3; } c.touch?.(o);
    }
    for (const p of this.solids(o)) {
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1, k = p.r + 9 - d;
      if (k <= 0 || (o.z || 0) > p.h) continue;
      const nx = dx / d, ny = dy / d, v = o.vx * nx + o.vy * ny;
      o.x += nx * k; o.y += ny * k;
      if (v < 0) { const e = bounce ? 1.5 : 1; o.vx -= nx * v * e; o.vy -= ny * v * e; if (bounce && v < -90) { FX.debris(p.x + nx * p.r, p.y + ny * p.r, ['#9c8fa3', '#61566d', '#483e55'], 8); FX.shake = Math.max(FX.shake, 3); Sound.land(); } }
    }
  },

  load(map) {
    this.map = map;
    if (!GL.gl) return;
    const list = map.textures(), m = new Mesh();
    for (const k in list) GL.texture(k, list[k]);
    for (const k in map.alias) GL.tex[k] = GL.tex[map.alias[k]];
    map.build(m);
    GL.load(m, map.kinds, map.slide);
  },

  draw(g, time, dark) {
    const { map } = this, lights = [];
    for (const l of map.lights) { const f = 1 + Math.sin(time * 9 + l.seed * 5) * 0.05 + Math.sin(time * 23 + l.seed) * 0.04; lights.push({ ...l, r: l.r * f, k: l.k * f }); }
    for (const l of FX.lights) { const k = 1 - l.t / l.dur; lights.push({ x: l.x, y: l.y, r: l.r * (0.6 + 0.5 * k), color: l.color, k: l.glow * k * 3 }); }
    if (GL.gl) { GL.draw(map.look, lights, time, dark); return; }
    // WebGL 을 쓸 수 없는 브라우저: 바닥만 평평하게 칠한다
    const path = (z) => { g.beginPath(); for (const [x, y] of map.rim) { const p = Cam.project(x, y, z); g.lineTo(p.x, p.y); } g.closePath(); };
    g.fillStyle = COLOR.ink; g.fillRect(0, 0, View.w, View.h);
    g.fillStyle = '#2a2338'; for (let z = -60; z < 0; z += 6) { path(z); g.fill(); }
    g.fillStyle = '#5a5168'; path(0); g.fill(); g.strokeStyle = '#a82a46'; g.lineWidth = 2; g.stroke();
  },

  clipFloor(g) { g.beginPath(); for (const [x, y] of this.map.rim) { const p = Cam.project(x, y); g.lineTo(p.x, p.y); } g.clip(); },
  // 벼랑 너머로 떨어진 것을 가리는 바닥판의 모양을 지운다
  erase(g) {
    if (!GL.gl) return;
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    const { rim } = this.map, top = rim.map(([x, y]) => Cam.project(x, y, 0)), low = rim.map(([x, y]) => Cam.project(x * 0.86, y * 0.86, -460));
    g.beginPath(); for (const p of top) g.lineTo(p.x, p.y); g.fill();
    for (let i = 0; i < rim.length; i++) { const j = (i + 1) % rim.length; g.beginPath(); for (const p of [top[i], top[j], low[j], low[i]]) g.lineTo(p.x, p.y); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  },
  // 앞에 선 기둥에 가린 부분을 잘라 낸다. 돌려준 값이 참이면 다 그린 뒤 g.restore() 를 부른다
  hide(g, at) {
    const over = this.map.posts.filter((p) => { const q = Cam.project(p.x, p.y, 0); return q.d < at.d - 2 && Math.abs(q.x - at.x) < 90 && q.y > at.y - 20; });
    if (!over.length) return false;
    g.save(); g.beginPath(); g.rect(-50, -50, View.w + 100, View.h + 100);
    for (const p of over) {
      const pts = []; for (const [r, z] of [[13, 0], [13, 5], [13, p.h - 1], [13, p.h + 4]]) for (const [x, y] of ringOf(8, r, 0.5)) { const q = Cam.project(p.x + x, p.y + y, z); pts.push([q.x, q.y]); }
      hull(pts).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    }
    g.clip('evenodd');
    return true;
  },
};
function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) <= (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0])) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(pts), ...half([...pts].reverse())];
}
