'use strict';
// 맵 목록과, 맵들이 함께 쓰는 도구(무늬 굽기, 입체 조각 쌓기)
// 맵 하나는 js/map_이름.js 한 파일이다. 거기서 MAPS.push({ ... }) 로 아래 항목을 적는다.
//   id, name, about     이름과 고르는 화면의 설명
//   floors  디딜 수 있는 바닥의 목록 { pts: 둘레 [x, y] 목록, skirt: 옆면이 내려가는 깊이, taper: 아래로 갈수록 좁아지는 정도 }. 이 밖은 모두 떨어지는 곳이다
//   holes   바닥에 뚫린 둥근 구멍 { x, y, r }
//   blocks  부딪히는 것 { x, y, r } 또는 { x, y, hw, hd, turn } 와 높이 h
//           top: 위에 올라설 수 있다, wall: 공격을 막는 벽, hc: 그림보다 높게 막을 때의 높이, breaks: 세게 부딪히면 부서진다(part 는 함께 사라질 조각의 이름)
//           roams: 돌아다니는 것(봇의 길에서 뺀다), spring: 부딪히면 튕겨 내는 빠르기
//           z0 바닥에서 떠 있는 높이, mask: false 면 캐릭터를 가리지 않는다, ghost: 가려진 캐릭터를 지우는 정도(1 이면 완전히)
//   rooms   안에 들어갈 수 있는 건물 { x0, y0, x1, y1 }. 누가 들어가거나 가려지면 지붕을 걷고 앞쪽 벽을 낮춘다
//   pads    밟으면 튀어 오르는 자리 { x, y, r, vz }
//   spawns  시작 자리 여덟(넷까지는 앞의 넷을 쓴다), center 캐릭터 시범과 훈련장의 가운데, near 카메라가 캐릭터를 따라가는 정도 [x, y], brink 봇이 가장자리를 꺼리는 거리
//   gravity 중력의 세기(적지 않으면 1), tilt(t, run) 바닥이 기운 쪽과 정도 { x, y }
//   begin() 판마다 새로 만드는 상태 run. run.bombs 봇이 피할 자리 { x, y, r } 또는 { x, y, hw, hd }, run.gaps 지금 뚫려 있는 네모난 자리
//   slip    얼음 바닥의 미끄러운 정도(0~1), sea 떨어지면 닿는 높이와 그때 할 일, tick(dt) 매 순간 할 일
//   look    빛과 안개의 색, lights 늘 켜진 빛, air 떠다니는 것, textures 무늬, build 입체 모양

const MAPS = [];

/* ---------- 넓은 맵 ---------- */
// 여럿이 싸우면 맵을 넓힌다: 다섯부터 1.25배, 일곱부터 1.5배.
// 맵 파일은 MAPS.push(sized((K, at) => ({ ... }))) 로 적고, 그 안의 가로세로에는 모두 K 를 곱한다. at 은 [x, y, ...] 목록의 x, y 에 K 를 곱해 준다.
// 높이와, 상자나 계단 같은 물건의 크기는 넓어져도 그대로다(뛰어오르는 높이와 걸어 오르는 높이가 정해져 있다)
const roomy = (n) => (n > 6 ? 1.5 : n > 4 ? 1.25 : 1);
const sized = (make) => Object.assign(make(1, (l) => l), { make, size: 1, wide: {} });
// map 을 n 명이 싸울 크기로
function mapFor(map, n) {
  const K = roomy(n); if (K === 1 || !map.make) return map; if (map.wide[K]) return map.wide[K];
  const big = map.make(K, (l) => l.map(([x, y, ...rest]) => [x * K, y * K, ...rest])), far = big.look.far || [330, 620, 0.55, 1];
  return (map.wide[K] = Object.assign(big, { size: K, key: map.id + '@' + K, near: (big.near || [0.6, 0.6]).map((v) => 1 - (1 - v) / K), lights: (big.lights || []).map((l) => ({ ...l, r: l.r * (0.3 + 0.7 * K) })), look: { span: K, ...big.look, far: [far[0] * K, far[1] * K, far[2], far[3]] } }));
}
const hash = (i, j, k = 0) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
// 0~1 의 부드러운 얼룩. per 마다 되풀이된다
function blot(x, y, size, per, seed = 0) {
  const u = x / size, v = y / size, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, n = Math.round(per / size), at = (a, b) => hash(((a % n) + n) % n, ((b % n) + n) % n, seed), s = (t) => t * t * (3 - 2 * t);
  return lerp(lerp(at(i, j), at(i + 1, j), s(f)), lerp(at(i, j + 1), at(i + 1, j + 1), s(f)), s(g));
}
const shadeBy = (v, steps) => { for (const [at, c] of steps) if (v < at) return c; return steps.at(-1)[1]; }; // [[0.3, 색], [0.6, 색], …] 에서 v 에 맞는 색

/* ---------- 둘레 ---------- */
const areaOf = (pts) => pts.reduce((s, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return s + x * v - u * y; }, 0) / 2;
const loopOf = (pts) => (areaOf(pts) < 0 ? [...pts].reverse() : pts); // 모든 둘레를 같은 방향으로 돈다
const rectOf = (b, grow = 0) => { const c = Math.cos(b.turn || 0), s = Math.sin(b.turn || 0), w = b.hw + grow, d = b.hd + grow; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [b.x + u * c - v * s, b.y + u * s + v * c]); };
const outline = (b, grow = 0, n = 8) => (b.r ? ringOf(n, b.r + grow, 0.5).map(([x, y]) => [x + b.x, y + b.y]) : rectOf(b, grow));
// 긴 변을 나누고 조금씩 흔들어 자연스러운 가장자리를 만든다
function rough(pts, step, amp, seed = 0) {
  const out = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), n = Math.max(1, Math.round(l / step)); for (let k = 0; k < n; k++) { const t = k / n, j = (hash(i, k, seed) - 0.5) * 2 * amp; out.push([p[0] + dx * t - (dy / l) * j, p[1] + dy * t + (dx / l) * j]); } });
  return loopOf(out);
}
// 둘레까지의 거리. 안쪽이 +. nx, ny 는 안쪽을 가리키는 방향
const Rim = { nx: 0, ny: 0 };
function rimDist(pts, x, y) {
  let best = Infinity, px = 0, py = 0, odd = false, sx = 0, sy = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const ax = pts[j][0], ay = pts[j][1], dx = pts[i][0] - ax, dy = pts[i][1] - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), ex = x - ax - dx * t, ey = y - ay - dy * t, d = ex * ex + ey * ey;
    if (d < best) { best = d; px = ax + dx * t; py = ay + dy * t; sx = -dy; sy = dx; }
    if ((ay > y) !== (pts[i][1] > y) && x < (dx * (y - ay)) / dy + ax) odd = !odd;
  }
  const d = Math.sqrt(best), k = odd ? 1 : -1;
  if (d > 1e-4) { Rim.nx = ((x - px) / d) * k; Rim.ny = ((y - py) / d) * k; } else { const l = Math.hypot(sx, sy) || 1; Rim.nx = sx / l; Rim.ny = sy / l; }
  return d * k;
}
// 둥글게 모인 둘레(가운데에서 모두 보이는 모양)에서는 이쪽이 훨씬 빠르다. 무늬를 구울 때 쓴다
function starDist(rim, x, y) {
  const n = rim.length, a = Math.atan2(y, x), g = Math.round((((a / TAU) * n) % n + n) % n) % n; let p = rim[g], q = rim[(g + 1) % n];
  for (const i of [g, (g + n - 1) % n, (g + 1) % n, (g + n - 2) % n]) { const u = rim[i], v = rim[(i + 1) % n]; if (u[0] * y - u[1] * x >= -1e-6 && x * v[1] - y * v[0] >= -1e-6) { p = u; q = v; break; } }
  const dx = q[0] - p[0], dy = q[1] - p[1]; return (dx * (y - p[1]) - dy * (x - p[0])) / Math.hypot(dx, dy);
}
// 둘레까지의 거리를 미리 재어 둔 표. 무늬를 구울 때 픽셀마다 다시 재지 않으려고 쓴다
function distMap(loops, x0, y0, w, h, cell = 4) {
  const W = Math.ceil(w / cell) + 2, H = Math.ceil(h / cell) + 2, d = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let b = -1e9; for (const l of loops) b = Math.max(b, rimDist(l, x0 + i * cell, y0 + j * cell)); d[j * W + i] = b; }
  return (x, y) => { const u = clamp((x - x0) / cell, 0, W - 1.001), v = clamp((y - y0) / cell, 0, H - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * W + i; return lerp(lerp(d[k], d[k + 1], f), lerp(d[k + W], d[k + W + 1], f), g); };
}

/* ---------- 입체 조각 ---------- */
const UP = [0, 0, 1];
Object.assign(Mesh.prototype, {
  // fn 안에서 쌓는 조각을 (0, 0, z0) 을 가운데로 K 배 키운다. 통째로 멀어지고 커져도 되는 먼 풍경에 쓴다
  grow(K, z0, fn, up = K) { this.warp = K === 1 ? null : ([x, y, z]) => [x * K, y * K, z0 + (z - z0) * up]; try { fn(); } finally { this.warp = null; } },
  // 평평한 면. 오목한 둘레도 된다. uv(x, y) 로 무늬 자리를 정한다(적지 않으면 바닥 좌표 그대로)
  face(tex, pts, z, { uv = (x, y) => [x, y], tint, glow, n = UP } = {}) {
    const l = loopOf(pts), id = l.map((_, i) => i), at = typeof z === 'function' ? z : () => z;
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let guard = 0; id.length > 2 && guard < 4000; guard++) { // 귀를 하나씩 잘라 낸다
      const k = guard % id.length, a = l[id[(k + id.length - 1) % id.length]], b = l[id[k]], c = l[id[(k + 1) % id.length]];
      if (id.length > 3 && (cross(a, b, c) <= 0 || id.some((q) => { const p = l[q]; return p !== a && p !== b && p !== c && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0; }))) continue;
      this.tri(tex, [...a, at(...a)], [...b, at(...b)], [...c, at(...c)], n, [uv(...a), uv(...b), uv(...c)], tint, glow); id.splice(k, 1);
    }
  },
  // 기둥 모양: 옆면과 윗면. b 는 부딪히는 것과 같은 모양, grow 는 그보다 얼마나 크게 그릴지
  prism(tex, b, z0, z1, { top = tex, grow = 0, grow1 = grow, n = 8, tint, glow, topTint = tint, topGlow = glow, uscale, v, cap = true } = {}) {
    const a = loopOf(outline(b, grow, n)), c = loopOf(outline(b, grow1, n)); this.wall(tex, a, c, z0, z1, { tint, glow, uscale, v });
    if (cap) this.face(top, c, z1, { uv: (x, y) => [x - b.x + 64, y - b.y + 64], tint: topTint, glow: topGlow });
  },
  // 네모 상자. tex 는 무늬 하나, 또는 면마다 { n, e, s, w, top }. 무늬는 옆으로는 바닥 좌표, 아래로는 윗변에서 잰 길이에 맞춘다
  box(b, z0, z1, tex, { tint, glow, topTint = tint, topUV, shift = 0 } = {}) {
    const q = rectOf(b), c = Math.cos(b.turn || 0), s = Math.sin(b.turn || 0), t = typeof tex === 'string' ? { n: tex, e: tex, s: tex, w: tex, top: tex } : tex, along = [b.x * c + b.y * s, b.y * c - b.x * s];
    [['n', 0, -1, 0], ['e', 1, 0, 1], ['s', 0, 1, 0], ['w', -1, 0, 1]].forEach(([k, nx, ny, ax], i) => { if (!t[k]) return; const a = q[i], d = q[(i + 1) % 4], half = ax ? b.hd : b.hw, u = along[ax] - half + shift, flip = k === 'n' || k === 'e', h = z1 - z0; this.quad(t[k], [...a, z0], [...d, z0], [...d, z1], [...a, z1], [nx * c - ny * s, nx * s + ny * c, 0], flip ? [u, h, u + half * 2, 0] : [u + half * 2, h, u, 0], tint, glow); });
    if (t.top) this.face(t.top, q, z1, { uv: topUV || ((x, y) => [x + 512, y + 512]), tint: topTint, glow });
  },
  // 세운 판 하나. 가운데 (x, y), 방향 a(라디안)로 너비 w, 높이 z0~z1. 양쪽에서 다 보인다
  sheet(tex, x, y, a, w, z0, z1, uv, { tint, glow, n = [0, 0.7, 0.7] } = {}) { const c = (Math.cos(a) * w) / 2, s = (Math.sin(a) * w) / 2; this.quad(tex, [x - c, y - s, z0], [x + c, y + s, z0], [x + c, y + s, z1], [x - c, y - s, z1], n, [uv[0], uv[3], uv[2], uv[1]], tint, glow); },
  // 바닥에 눕힌 네모
  decal(tex, x, y, hw, hd, z, uv, { turn = 0, tint, glow } = {}) { const q = rectOf({ x, y, hw, hd, turn }); this.quad(tex, [...q[3], z], [...q[2], z], [...q[1], z], [...q[0], z], UP, [uv[0], uv[3], uv[2], uv[1]], tint, glow); },
});

/* ---------- 여러 맵이 쓰는 무늬 ---------- */
const PAINT = {
  // 벽돌. pal: [밝은, 가운데, 어두운, 줄눈]
  brick: (w, h, bw, bh, pal, seed) => bake(w, h, (x, y) => {
    const j = Math.floor(y / bh), q = (x + (j & 1 ? bw / 2 : 0)) % w, i = Math.floor(q / bw), u = q % bw, v = y % bh;
    if (u < 1 || v < 1) return pal[3]; if (v < 2) return pal[0];
    const t = hash(i, j, seed) * 0.6 + blot(x, y, 8, w, seed) * 0.5 + (bayer(x, y) - 0.5) * 0.15;
    return t > 0.75 ? pal[2] : t > 0.35 ? pal[1] : pal[0];
  }),
  // 얼룩진 면. steps 는 shadeBy 의 단계
  rough: (w, h, steps, seed, [a, b, c] = [16, 8, 4], stretch = 1) => bake(w, h, (x, y) => shadeBy(blot(x, y * stretch, a, w, seed) * 0.5 + blot(x, y * stretch, b, w, seed + 1) * 0.3 + blot(x, y, c, w, seed + 2) * 0.25 + (bayer(x, y) - 0.5) * 0.12, steps)),
  // 널빤지. pal: [밝은, 가운데, 어두운, 틈]
  planks: (w, h, size, pal, seed) => bake(w, h, (x, y) => { const j = Math.floor(y / size), v = y % size, cut = Math.floor(hash(j, seed) * w), u = (x - cut + w) % w; if (v === 0 || u === 0) return pal[3]; if ((u === 3 || u === w - 3) && (v === 2 || v === size - 2)) return pal[3]; const t = blot(x, y * 4, 16, w * 4, seed + j) * 0.7 + hash(j, seed, 3) * 0.4; return v === 1 ? pal[0] : t > 0.72 ? pal[2] : t > 0.35 ? pal[1] : pal[0]; }),
  noise: () => bake(128, 128, (x, y) => { const v = Math.round((blot(x, y, 32, 128, 21) * 0.6 + blot(x, y, 16, 128, 22) * 0.4) * 255).toString(16).padStart(2, '0'); return '#' + v + v + v; }),
  ripple: () => bake(128, 128, (x, y) => { const v = Math.round((blot(x * 0.5, y * 2, 16, 64, 31) * 0.55 + blot(x * 0.5, y * 2, 8, 64, 32) * 0.45) * 255).toString(16).padStart(2, '0'); return '#' + v + v + v; }), // 옆으로 길쭉한 물결
  // 물가의 거품을 그릴 때 쓰는, 둘레까지의 거리(64 까지). 한 칸이 땅의 두 칸이다
  shore: (loops, size) => { const d = distMap(loops, -size, -size, size * 2, size * 2, 6); return bake(size, size, (x, y) => { const v = Math.round(clamp(-d(x * 2 - size + 1, y * 2 - size + 1) / 64, 0, 1) * 255).toString(16).padStart(2, '0'); return '#' + v + v + v; }); },
};
