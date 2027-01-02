'use strict';
// Fang: 물어뜯고 할퀴며 빼앗은 피로 버티는 늑대 인간. 한 방은 조금 약하지만 맞힐 때마다 체력을 되찾는다. 수치는 임시다.

const FANG_COLORS = ['#ffffff', '#d3daf8', '#ffc24a', '#8a92cc'], GORE = ['#c81c34', '#ff5a66', '#ffc4c0', '#8f1228'];
const LEECH = { low: 0.35, more: 1.5 }; // 체력이 low 아래면 more 배로 더 빼앗는다
// 빼앗은 피가 방울져 Fang에게 날아온다
function drain(p, f, n) {
  const x = f.x, y = f.y; for (let i = 0; i < n; i++) { const life = fuzz(0.22, 0.4), a = { x: x + fuzz(-7, 7), y: y + fuzz(-5, 5), z: f.z + fuzz(18, 40) }; FX.parts.push({ ...a, vx: (p.x - a.x) / life, vy: (p.y - a.y) / life, vz: (p.z + 30 - a.z) / life + 80, g: 160 / life, life, t: 0, color: some(GORE), size: some([2, 2, 3]) }); }
}
/* 세 가닥 발톱 자국. 몸에서 r 만큼 떨어진 앞을 비스듬히 가로지른다. side 는 휘두르는 쪽, up 은 높이, tilt 는 처음과 끝의 높이 차이 */
function rake(p, side, { r = 37, from = -62, to = 58, up = 23, tilt = 11, dur = 0.26, size = 1, gap = 10, n = 3, v = p.look, at = p } = {}) {
  const u = { ...v };
  FX.brush(layerAt(u), dur, (g, t, k) => {
    const q = Math.min(1, t / 0.07), out = Math.max(0, (k - 0.25) / 0.75) ** 1.3;
    for (let i = 0; i < n; i++) {
      const late = Math.abs(i - (n - 1) / 2) * 0.1, head = easeOut(q) * (1 - late), tail = late * 0.8 + out * (1 - late); if (head - tail < 0.05) continue; const pts = [], N = 14; for (let j = 0; j <= N; j++) { const s = lerp(tail, head, j / N), w = tilted(u, side * lerp(from, to, s) + side * (i - 1) * 3), d = r + (i - (n - 1) / 2) * gap + Math.sin(s * Math.PI) * 7, c = Cam.project(at.x + w.x * d, at.y + w.y * d, at.z || 0); pts.push([c.x, c.y - up - lerp(tilt, -tilt, s) + (i - 1) * 2, size * 3.4 * (j / N) ** 0.8 * (1 - (j / N) ** 7) * (1 - k * 0.5)]); }
      dotPath(g, pts, '#3c3d74', 1.4); dotPath(g, pts, '#e4e9ff');
    }
  });
}
/* 달빛으로 된 늑대. 몸을 고리(ring)를 이은 통과 뿔로 짜고, 그 자리에서 도트로 칠한다. 화면을 돌려도 어느 쪽에서든 제 모습으로 보인다.
   자리는 늑대를 기준으로 [앞, 옆, 위]. at: { o 세계의 자리 [x, y, z], F 앞, S 옆, U 위, floor 바닥의 높이, glow 더 밝게 } */
const beast = (() => {
  const FUR = ['#0e0d22', '#1b1a38', '#2c2b56', '#45457c', '#7c81bc', '#c4cbf6', '#ffffff'].map(abgr), PALE = ['#5f6196', '#8a90c8', '#b0b7e6', '#d3daf8', '#eef1ff', '#ffffff', '#ffffff'].map(abgr), BONE = ['#8d86b4', '#cfcbe8', '#fffdf2'].map(abgr), GUM = ['#3a0a1c', '#6e1226', '#a8203a'].map(abgr), LIT = ['#ffc24a', '#fff3c0'].map(abgr), INK = abgr('#0a0820');
  let tris, at, eye;
  const spot = ([f, s, u], n, k) => { // n: 그 자리의 바깥쪽
    const { o, F, S, U, floor } = at, x = o[0] + F[0] * f + S[0] * s + U[0] * u, y = o[1] + F[1] * f + S[1] * s + U[1] * u, z = o[2] + F[2] * f + S[2] * s + U[2] * u, c = Cam.raw(x, y, z), m = [0, 1, 2].map((i) => F[i] * n[0] + S[i] * n[1] + U[i] * n[2]), l = Math.hypot(...m) || 1, w = Cam.toView({ x: m[0] / l, y: m[1] / l });
    return { x: c.x, y: c.y, d: c.d, z: z - floor, u: (1 - Math.abs(m[0] * eye.x + m[1] * eye.y + m[2] * eye.z) / l) * 100, v: (0.5 - w.x * 0.3 + (m[2] / l) * 0.5) * 100, k };
  };
  const api = {
    // rings: { c 가운데, a 와 b 두 반지름, k 짙기 }, n 모서리 수, cap: 위나 아래를 평평하게 자를 높이. 잘린 자리는 입안이다. pale: 이 높이(-1~1) 아래는 흰 털
    loft(rings, n = 8, cap = 0, pale = -2) {
      const rows = rings.map(({ c, a, b, k = 1 }) => Array.from({ length: n }, (_, i) => { const q = (i / n) * TAU, x = Math.cos(q), raw = Math.sin(q), y = cap < 0 ? Math.max(cap, raw) : cap > 0 ? Math.min(cap, raw) : raw, A = Math.hypot(...a) || 1, B = Math.hypot(...b) || 1; return { flat: y !== raw, p: spot([0, 1, 2].map((j) => c[j] + a[j] * x + b[j] * y), [0, 1, 2].map((j) => (a[j] * x) / (A * A) + (b[j] * raw) / (B * B)), k) }; }));
      for (let r = 1; r < rows.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = rows[r - 1][i], B = rows[r - 1][j], C = rows[r][j], D = rows[r][i], data = (A.flat || B.flat) && (C.flat || D.flat) ? 1 : Math.sin(((i + 0.5) / n) * TAU) < pale ? 4 : 0; tris.push([A.p, B.p, C.p, data], [A.p, C.p, D.p, data]); }
      for (const [row, ring] of [[rows[0], rings[0]], [rows.at(-1), rings.at(-1)]]) { const m = spot(ring.c, [1, 0, 0], ring.k ?? 1); for (let i = 0; i < n; i++) tris.push([m, row[i].p, row[(i + 1) % n].p, pale > 0 ? 4 : 0]); }
    },
    // 뿔: c 밑면의 가운데, a 와 b 두 반지름, tip 끝. kind 0 털 1 입안 2 이빨 3 눈 4 흰 털
    horn(c, a, b, tip, kind = 0, k = 1, end = k) {
      const rim = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, y]) => spot([0, 1, 2].map((j) => c[j] + a[j] * x + b[j] * y), [0, 1, 2].map((j) => a[j] * x + b[j] * y), k)), t = spot(tip, [0, 1, 2].map((j) => tip[j] - c[j]), end); for (let i = 0; i < 4; i++) tris.push([rim[i], rim[(i + 1) % 4], t, kind]);
    },
  };
  return (g, where, build) => {
    tris = []; at = where; eye = { ...Cam.toWorld(0, Cam.cp), z: Cam.sp }; build(api);
    paintMesh(g, tris, (u, v, kind, x, y, k) => {
      const b = BAYER[(y & 3) * 4 + (x & 3)]; if (k < 1 && b > k) return 0; if (kind === 3) return LIT[v > 55 ? 1 : 0];
      if (kind && kind < 4) return (kind === 1 ? GUM : BONE)[clamp(Math.round(v / 50 + (b - 0.5) * 0.7), 0, 2)];
      return (kind ? PALE : FUR)[clamp(Math.round((u / 100) * (u / 100) * (u / 100) * 4 + v / 40 - 0.2 + (at.glow || 0) + (b - 0.5) * 0.7), 0, 6)];
    }, INK);
  };
})();
const ring = (f, u, w, h, k) => ({ c: [f, 0, u], a: [0, w, 0], b: [0, 0, h], k });
/* 달리는 늑대. run: 네 발의 걸음, rear: 앞발을 들고 일어선 정도, gape: 벌린 입, k: 짙기 */
function wolfBody(m, { run = 0, rear = 0, gape = 0.35, k = 1, shake = 0 }) {
  const arch = Math.sin(run) * 1.6 * (1 - rear);
  m.loft([ring(-17, 17, 1.6, 2, k), ring(-14, 17.5, 4, 5, k), ring(-7, 16.5 + arch, 4.4, 5.2, k), ring(1, 17 + arch, 5.6, 7, k), ring(8, 19, 5.8, 7.6, k), ring(13, 22.5, 4.6, 6, k), ring(17, 25.5, 4.4, 4.8, k), ring(21, 26.5, 4, 4, k)], 8, 0, -0.5);
  const s = shake * 2.4; m.loft([{ c: [18, s * 0.4, 26.5], a: [0, 4.2, 0], b: [0, 0, 4.2], k }, { c: [22.5, s * 0.8, 26.3], a: [0, 3.3, 0], b: [0, 0, 3.2], k }, { c: [26, s, 25.4], a: [0, 2.1, 0], b: [0, 0, 2.1], k }, { c: [31.5, s * 1.3, 24.6], a: [0, 1.5, 0], b: [0, 0, 1.6], k }], 6, -0.5, 0.3);
  const j = gape, J = (l, w, h) => ({ c: [21 + Math.cos(j) * l, s * (0.8 + l * 0.05), 23.6 - Math.sin(j) * l], a: [0, w, 0], b: [Math.sin(j) * h, 0, Math.cos(j) * h], k }); m.loft([J(0, 2.4, 1.6), J(5, 1.7, 1.2), J(9, 1, 0.8)], 6, 0.4, 2);
  for (const d of [-1, 1]) {
    m.horn([18, d * 2.7 + s * 0.4, 29.5], [1.9, 0, 0], [0, 1.3, 0], [15.5, d * 4.2 + s * 0.4, 37], 0, k); m.horn([24.6, d * 2.3 + s * 0.8, 27.4], [1.5, 0, 0.3], [0, 0.3, 0.9], [25, d * 3.1 + s * 0.8, 27.6], 3, 1); // 귀와 눈
    m.horn([29.5, d * 1.1 + s * 1.2, 24], [0.8, 0, 0], [0, 0.5, 0], [29.7, d * 1.2 + s * 1.2, 21], 2, 1);
    for (const [f, u, l] of [[12, 27, 8], [7, 26, 9], [14, 20, 7], [2, 24, 7]]) m.horn([f, d * 2.4, u], [2.6, 0, 0], [0, 1.6, 1.6], [f - l, d * 4.6, u + 3.4], 0, k); // 갈기
    const leg = (f, u, a, bend, L, w) => { const x = f + Math.sin(a) * L, y = u - Math.cos(a) * L, c = a - bend, X = x + Math.sin(c) * L, Y = y - Math.cos(c) * L, o = d * 3.6; m.loft([{ c: [f, o, u], a: [0, w, 0], b: [w * 1.5, 0, 0], k }, { c: [x, o, y], a: [0, w * 0.62, 0], b: [w * 0.75, 0, 0], k }, { c: [X, o, Y], a: [0, w * 0.5, 0], b: [w * 0.55, 0, 0], k: k * 0.75 }, { c: [X + 2.2, o, Y - 0.8], a: [0, w * 0.6, 0], b: [w * 0.8, 0, 0], k: k * 0.6 }], 5, 0, f > 0 ? -2 : -2); };
    const ph = run + (d > 0 ? 0.7 : 0), q = lerp(Math.sin(ph) * 1.05 + 0.1, 1.25, rear); leg(9, 15, q, lerp(0.5 + Math.cos(ph) * 0.55, 0.3, rear), 8.2, 2.3);
    const r = ph + 2.5, e = lerp(Math.sin(r) * 0.95 + 0.25, 0.35, rear); leg(-12, 15.5, e, lerp(0.75 + Math.cos(r) * 0.5, 0.8, rear), 8.4, 2.7);
  }
  const wag = Math.sin(run + 1) * 2.5; m.loft([{ c: [-15, 0, 19], a: [0, 1.6, 0], b: [0, 0, 1.6], k }, { c: [-21, wag * 0.3, 21.5], a: [0, 2.3, 0], b: [0, 0, 2.5], k }, { c: [-27, wag * 0.7, 22], a: [0, 2, 0], b: [0, 0, 2.1], k: k * 0.8 }, { c: [-34, wag, 20], a: [0, 0.4, 0], b: [0, 0, 0.4], k: k * 0.3 }], 6);
}
const facing = (x, y, z, v, tip = 0, size = 1) => { const c = Math.cos(tip) * size, s = Math.sin(tip) * size; return { o: [x, y, z], floor: z, F: [v.x * c, v.y * c, s], S: [-v.y * size, v.x * size, 0], U: [-v.x * s, -v.y * s, c] }; }; // tip: 앞을 들어 올린 각도
/* 거대한 늑대의 머리. 턱은 코 쪽이 앞이고, open 은 벌린 각도 */
function wolfHead(m, { open = 0.5, k = 1, neck = 1 }) {
  const up = open * 0.42, c = Math.cos(up), s = Math.sin(up), T = (f, u) => [f * c - u * s, f * s + u * c], R = (f, u, w, h, q = k) => { const [x, y] = T(f, u); return { c: [x, 0, y], a: [0, w, 0], b: [-s * h, 0, c * h], k: q }; }, P = (f, d, u) => { const [x, y] = T(f, u); return [x, d, y]; }, V = (f, u) => { const [x, y] = T(f, u); return [x, 0, y]; };
  m.loft([ring(-78, -6, 36, 36, neck * 0.15), ring(-56, -4, 36, 37, neck * 0.55), ring(-32, -1, 32, 34, k), ring(-12, 2, 27, 28, k), ring(4, 3, 21, 20, k)], 10);
  m.loft([R(-8, 6, 27, 25), R(5, 9, 27, 22.5), R(14, 10, 23, 18), R(21, 7, 17, 13.5), R(32, 4.5, 13.4, 11.4), R(44, 3.6, 11.6, 10.6), R(53, 3.6, 9.6, 9.4), R(57, 4.6, 5, 6)], 12, -0.42, 0.28);
  const dn = -open * 0.7, C = Math.cos(dn), Z = Math.sin(dn), D = (f, u) => [-2 + f * C - u * Z, -5.5 + f * Z + u * C], J = (f, u, w, h) => { const [x, y] = D(f, u); return { c: [x, 0, y], a: [0, w, 0], b: [-Z * h, 0, C * h], k }; }, Q = (f, d, u) => { const [x, y] = D(f, u); return [x, d, y]; }, W = (f, u) => { const [x, y] = D(f, u); return [x, 0, y]; };
  m.loft([J(-6, -5, 23, 13), J(10, -4, 17, 10.5), J(24, -2.4, 12.4, 8.6), J(38, -1, 9.6, 7), J(47, 0, 7, 5.4), J(51, 1, 2.6, 2.4)], 10, 0.42, 2);
  for (const d of [-1, 1]) {
    for (const [f, w, l] of [[20, 14, 6], [26, 13, 7.5], [32, 12, 8], [38, 11, 6.5], [46, 9.6, 18], [52, 7, 7]]) m.horn(P(f, d * w, -1), [l > 12 ? 3.8 : 2.8, 0, 0], [0, 2, 0], P(f - 1, d * (w - 0.6), -1 - l), 2);
    for (const [f, w, l] of [[14, 14, 6], [20, 12.6, 7], [26, 11, 7], [32, 9.8, 6], [41, 8, 15], [46, 6, 6]]) m.horn(Q(f, d * w, 1.5), [l > 12 ? 3.4 : 2.6, 0, 0], [0, 1.8, 0], Q(f - 1, d * w, 1.5 + l), 2);
    m.horn(P(13, d * 18, 15), [6.6, 0, -2.4], [0.6, d * 1.4, 3.2], P(15, d * 22, 15.6), 3); m.horn(P(8, d * 15, 24), [13, 0, -5], [0, 4, 3.4], P(27, d * 13, 14), 0, k); // 눈과 눈썹뼈
    m.horn(P(-6, d * 15, 24), [14, 0, 3], [0, 7.5, 0], P(-15, d * 24, 60), 0, k); m.horn(P(-1.5, d * 16.5, 27), [8.5, 0, 2], [0, 4, 0], P(-9, d * 23, 51), 1, k); // 귀
    m.loft([{ c: P(54, 0, 8.6), a: [0, 5.4, 0], b: [-s * 3.6, 0, c * 3.6] }, { c: P(59.5, 0, 8), a: [0, 3.6, 0], b: [-s * 2.6, 0, c * 2.6] }].map((q) => ({ ...q, k })), 6); // 코
    for (const [f, a, l, w] of [[2, -0.15, 24, 8], [0, -0.55, 26, 8], [-4, 0.2, 26, 8], [-5, -0.95, 24, 8]]) { const x = Math.cos(a), y = Math.sin(a); m.horn([f, d * x * 25, y * 24 + 3], [w, 0, 0], [0, -y * 5, x * 5], [f - l, d * x * 39, y * 36 - 1], 4, k); } // 볼의 흰 털
    for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) { const a = -1.35 + (i + (row & 1) * 0.5) * 0.43, f = -14 - row * 17, l = 22 + ((i * 7 + row * 5) % 9), x = Math.cos(a), y = Math.sin(a), r = 28 + row * 2.5; m.horn([f, d * x * r, y * r + 2], [7, 0, 0], [0, -y * 5, x * 5], [f - l, d * x * (r + 11), y * (r + 11) + 1], a < -0.75 ? 4 : 0, k * (row ? 0.95 : 1), k * (row > 1 ? 0.2 : 0.7)); } // 갈기
  }
  const [tx, ty] = D(6, 2), [ux, uy] = D(44, 6 + open * 5); m.loft([{ c: [tx, 0, ty], a: [0, 7, 0], b: [0, 0, 2.4] }, { c: W(25, 5), a: [0, 7, 0], b: [0, 0, 2.2] }, { c: [ux, 0, uy], a: [0, 3.4, 0], b: [0, 0, 1.4] }].map((r) => ({ ...r, k })), 6, 1e-9);
}

/* 늑대 떼. 달빛 늑대 세 마리가 차례로 달려 나가고, 처음 만난 상대에게 매달려 hold 초 동안 물어뜯는다 */
const PACK = { speed: 330, life: 0.72, hold: 0.92, gnaw: 0.24, max: 3 };
function drawWolf(g) { const k = Math.min(1, this.t / 0.1, (this.life - this.t) / 0.12), x = this.x, y = this.y; beast(g, { ...facing(x, y, this.base + this.lift + this.z + Math.abs(Math.sin(this.t * 11 + this.seed * 6)) * 4, this.v, Math.sin(this.t * 22 + this.seed * 6) * 0.1, 0.92), floor: this.base, glow: 0.9 }, (m) => wolfBody(m, { run: this.t * 22 + this.seed * 6, k })); }
function wolf(p, side, deg) {
  const v = tilted(p.look, deg); Sound.growl(); Sound.hiss(500, 2600, 0.5, 0.2, 1); moonPuff({ x: p.x + v.x * 20 - v.y * side, y: p.y + v.y * 20 + v.x * side, z: p.z }, 7);
  shoot(p, v, { speed: PACK.speed, life: PACK.life, r: 17, up: 16, ahead: 20, side, draw: drawWolf, spec: { wolf: true, mult: 0.35, kb: 20, stun: 0.34, leech: 0.6, stop: 0.03, shake: 2, gain: 2 }, each(s, dt) {
    if (Arena.edge(s.x, s.y) < 3) s.life = 0; // 벼랑 끝에서 흩어진다
    if ((s.puff = (s.puff || 0) - dt) <= 0) { s.puff = 0.03; FX.parts.push({ x: s.x - s.v.x * 14 + fuzz(-5, 5), y: s.y - s.v.y * 14 + fuzz(-4, 4), z: s.z + s.lift + fuzz(4, 22), vx: -s.v.x * 40, vy: -s.v.y * 40, vz: fuzz(5, 30), g: 0, life: fuzz(0.15, 0.4), t: 0, color: some(FANG_COLORS), size: some([1, 1, 2]) }); }
  }, end(s, hit) { if (!hit) moonPuff({ x: s.x, y: s.y, z: s.z }, 9); } });
}
const moonPuff = (o, n) => { for (let i = 0; i < n; i++) FX.parts.push({ x: o.x + fuzz(-9, 9), y: o.y + fuzz(-7, 7), z: (o.z || 0) + fuzz(3, 26), vx: fuzz(-40, 40), vy: fuzz(-40, 40), vz: fuzz(10, 70), g: 40, life: fuzz(0.2, 0.5), t: 0, color: some(FANG_COLORS), size: some([1, 2, 2]) }); };
// 상대에게 매달린 늑대. 매달린 동안 상대는 느려지고, 물 때마다 Fang이 회복한다
function cling(p, f, v) {
  const n = World.zones.filter((z) => z.bites === f && z.owner === p).length, a = tilted({ x: -v.x, y: -v.y }, [0, 115, -115][n % 3]); let left = PACK.max, shake = 0;
  const mine = () => f.grip?.by === p; const z = lay(p, { x: f.x, y: f.y, r: 1, life: PACK.hold, wait: PACK.gnaw, every: PACK.gnaw, bites: f, each: (q, dt) => { if (p.dead || f.dead || f.state === 'gone' || f.state === 'drop') return false; q.x = f.x; q.y = f.y; f.drag = Math.max(f.drag || 0, 0.15); shake = Math.max(0, shake - dt * 6); }, tick: () => { if (left-- <= 0) return; shake = 1; Sound.bite(); const d = p.sting(f, 0.24, '#ff5a66'); if (d) { p.heal(d * 0.6); drain(p, f, 3); } FX.sparks(f.x, f.y, 16, a, 4, GORE, 0.5); },
    end: () => { if (f.dead || mine()) return; moonPuff({ x: f.x + a.x * 16, y: f.y + a.y * 16, z: f.z }, 10); strike(p, { only: [f], dir: { x: a.x, y: a.y }, mult: 0.35, kb: 105, stun: 0.3, leech: 0.6, soft: true, stop: 0.03, shake: 2, gain: 1 }); } });
  const b = FX.brush(f, PACK.hold, (g, t, k) => { if (!World.zones.includes(z)) return false; const x = f.x + a.x * 25, y = f.y + a.y * 25, s = Math.sin(t * 55) * shake; beast(g, { ...facing(x, y, Arena.floor(f.x, f.y) + Math.max(0, f.z), { x: -a.x, y: -a.y }, 0.52 + shake * 0.08, 0.92), glow: 0.9 }, (m) => wolfBody(m, { run: 1.2, rear: 1, gape: 0.18 + shake * 0.2, shake: s, k: Math.min(1, (1 - k) / 0.12) })); });
}

/* 송곳니 바퀴. 몸을 말고 구르며 발톱이 세로로 돈다 */
const WHEEL = { from: 0.15, to: 0.75, far: 184, turn: 3.6, every: 0.1, land: 0.84 };
function drawWheel(p) {
  const R = 33; FX.brush(p, WHEEL.to - WHEEL.from + 0.06, (g, t, k) => {
    if (p.name !== 'skill2') return false; const v = p.look, s = { x: -v.y, y: v.x }, turn = t * 31, H = p.z + 25, fade = Math.min(1, t / 0.06, (1 - k) / 0.12);
    for (const d of [-1, 0, 1]) for (const half of [0, Math.PI]) {
      const pts = [], N = 13, r = R + (d ? -3 : 2); for (let j = 0; j <= N; j++) { const a = turn + half + d * 0.22 - (1 - j / N) * 2.3, c = Cam.project(p.x + v.x * Math.sin(a) * r + s.x * d * 9, p.y + v.y * Math.sin(a) * r + s.y * d * 9, Math.max(0, H + Math.cos(a) * r)); pts.push([c.x, c.y, (d ? 3.2 : 4.2) * fade * (j / N) * (1 - (j / N) ** 9)]); }
      dotPath(g, pts, '#2c2b56', 1.6); dotPath(g, pts, '#c8d0ff'); dotPath(g, pts.map(([x, y, w]) => [x, y, w * 0.4]), '#ffffff');
    }
  });
}
function groove(p) { // 지나간 바닥에 남는 세 줄
  let at = null; const v = { ...p.look }, a = { x: p.x, y: p.y }; if (Arena.edge(p.x, p.y) < 6) return;
  FX.brush('ground', 1.3, (g, t, k) => { const w = (k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5) * 2.4; for (const s of [-9, 0, 9]) { const q = Cam.project(a.x - v.x * 19 - v.y * s, a.y - v.y * 19 + v.x * s), e = Cam.project(a.x + v.x * 19 - v.y * s, a.y + v.y * 19 + v.x * s), m = [(q.x + e.x) / 2, (q.y + e.y) / 2, w]; dotPath(g, [[q.x, q.y, 0.4], m, [e.x, e.y, 0.4]], '#170d1c', 1.6); dotPath(g, [[q.x, q.y, 0.4], m, [e.x, e.y, 0.4]], k < 0.09 ? '#d3daf8' : '#4a3c5a'); } });
}
function maulBy(p) { // 구르는 동안 닿은 상대를 앞으로 몰고 간다
  const o = { ...p.ahead(8), z: p.z }; groove(p); Sound.swing(1 + ((p.t * 20) | 0) % 3); FX.debris(p.x - p.look.x * 14, p.y - p.look.y * 14, ['#5e5c6a', '#3a3844', '#8a92cc'], 3);
  strike(p, { at: o, r: 32, dir: { ...p.look }, mult: 0.32, kb: 320, stun: 0.3, leech: 0.45, soft: true, stop: 0.015, shake: 2, gain: 1, near: 60 });
}

/* 핏빛 발톱. 맞은 상대는 BLEED.life 초 동안 피를 흘리고, 흘린 만큼 Fang이 회복한다 */
const BLEED = { life: 5, every: 0.5, mult: 0.2 };
function bleed(p, f) {
  for (const z of World.zones) if (z.gore === f && z.owner === p) z.life = 0; const drops = []; let wet = 0;
  lay(p, { x: f.x, y: f.y, r: 1, gore: f, life: BLEED.life, wait: BLEED.every, every: BLEED.every, each: (q, dt) => {
    if (p.dead || f.dead || f.state === 'gone' || f.state === 'drop') return false; q.x = f.x; q.y = f.y; p.slick = Math.max(p.slick, 0.1);
    if ((wet -= dt) <= 0) { wet = 0.07; FX.parts.push({ x: f.x + fuzz(-8, 8), y: f.y + fuzz(-5, 5), z: Math.max(0, f.z) + fuzz(18, 42), vx: fuzz(-14, 14), vy: fuzz(-14, 14), vz: 0, g: 330, life: fuzz(0.3, 0.5), t: 0, color: some(GORE), size: some([1, 2, 2]) }); if (f.z < 4 && Arena.edge(f.x, f.y) > 6) { drops.push([f.x + fuzz(-7, 7), f.y + fuzz(-4, 4), fuzz(1, 3.4), q.t]); if (drops.length > 46) drops.shift(); } }
  }, tick: () => { const d = p.sting(f, BLEED.mult, '#ff3b4e'); if (!d) return; p.heal(d); drain(p, f, 3); } });
  FX.brush('ground', BLEED.life + 1, (g, t) => { for (const [x, y, r, at] of drops) { const old = t - at; if (old > 2.2) continue; const c = Cam.project(x, y), w = Math.round(r * (old > 1.6 ? (2.2 - old) / 0.6 : 1)); if (w < 1) continue; g.fillStyle = old < 0.25 ? '#c81c34' : '#6e1020'; g.fillRect(snap(c.x) - w, snap(c.y), w * 2, Math.max(1, w - 1)); g.fillRect(snap(c.x) - w + 1, snap(c.y) - 1, Math.max(1, w * 2 - 2), 1); } });
}
// 앞의 허공을 찢는 큰 발톱 자국. 어느 쪽을 보든 화면에서 엇갈린 두 줄기로 보인다. side: 긋는 쪽
function gash(p, side) {
  const v = { ...p.look }, o = { x: p.x + v.x * 60, y: p.y + v.y * 60, z: p.z }, L = Math.hypot(0.66, 1), e = [(side * 0.66) / L, 1 / L], n = [e[1], -e[0]];
  FX.brush(layerAt(v), 0.44, (g, t, k) => {
    const to = easeOut(Math.min(1, t / 0.08)), from = Math.max(0, (k - 0.45) / 0.55), c = Cam.project(o.x, o.y, o.z); for (const i of [-1, 0, 1]) {
      const pts = [], N = 14, len = i ? 47 : 58; for (let j = 0; j <= N; j++) { const u = lerp(from, to, j / N), a = (u * 2 - 1) * len, b = i * 15 - side * (1 - (u * 2 - 1) * (u * 2 - 1)) * 9; pts.push([c.x + e[0] * a + n[0] * b, c.y - 30 + e[1] * a + n[1] * b, (i ? 5 : 6.8) * Math.sin(Math.PI * clamp(j / N, 0.03, 0.97)) ** 0.8 * (1 - k * 0.55)]); }
      dotPath(g, pts, '#2a0410', 2.4); dotPath(g, pts, k < 0.3 ? '#ff5a66' : '#c81c34'); dotPath(g, pts.map(([x, y, w]) => [x, y, w * (k < 0.3 ? 0.55 : 0.3)]), k < 0.3 ? '#ffffff' : '#ffc4c0');
    }
  });
}
function trench(p) { // 바닥에 패여 붉게 빛나는 세 줄
  const v = { ...p.look }, o = { x: p.x, y: p.y }; FX.brush('ground', 1.9, (g, t, k) => { const to = Math.min(1, t / 0.12), w = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45; for (const i of [-1, 0, 1]) { const pts = []; for (let j = 0; j <= 12; j++) { const u = (j / 12) * to, d = 26 + u * (i ? 78 : 92), s = i * (11 + u * 13), x = o.x + v.x * d - v.y * s, y = o.y + v.y * d + v.x * s; if (Arena.edge(x, y) < 3) break; const c = Cam.project(x, y); pts.push([c.x, c.y, 4.2 * w * Math.sin(Math.PI * clamp(j / 12, 0.06, 0.94)) ** 0.6]); } if (pts.length < 2) continue; dotPath(g, pts, '#14060c', 1.8); dotPath(g, pts.map(([x, y, q]) => [x, y, q * 0.6]), k < 0.2 ? '#ff8a84' : k < 0.5 ? '#c81c34' : '#6e1020'); } });
}

/* 궁극기 달을 삼키는 늑대. 가운데(q)의 바닥에서 거대한 늑대가 솟아 둘레를 통째로 물고, 달까지 삼킨 뒤 터진다 */
const DEVOUR = { ahead: 116, r: 94, walk: 110, from: 0.34, snap: 0.92, bites: [1.14, 1.36, 1.58], moon: 1.86, end: 2.08, up: 30, gulp: 46 };
function drawDevour(p, q) {
  // 바닥에 드리운 월식: 검은 해와 금빛 테
  FX.brush('ground', DEVOUR.end + 0.2, (g, t, k) => {
    if (q.off) { q.off += 1; if (q.off > 14) return false; } const grow = easeOut(Math.min(1, t / 0.4)) * (t > DEVOUR.end ? Math.max(0, 1 - (t - DEVOUR.end) / 0.2) : 1), edge = (r, wob) => Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU, d = r + (wob ? Math.sin(a * 9 + t * 7) * wob : 0), c = Cam.project(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d); return [c.x, c.y]; }), R = DEVOUR.r * grow; if (R < 4) return;
    g.fillStyle = '#06040ecc'; g.beginPath(); for (const [x, y] of edge(R)) g.lineTo(snap(x), snap(y)); g.fill();
    dotPath(g, edge(R + 2, 2.4).map(([x, y]) => [x, y, 3.2]), '#8a3a08', 2); dotPath(g, edge(R + 1, 1.4).map(([x, y]) => [x, y, 2.6]), '#ffc24a'); dotPath(g, edge(R).map(([x, y]) => [x, y, 1]), '#fff3c0');
  });
  const swing = (v) => Math.sin(v) * 1; FX.brush('over', DEVOUR.end, (g, t) => {
    if (q.off || t < DEVOUR.snap - 0.3) return; const S = 1.22, rise = easeOut(clamp((t - DEVOUR.snap + 0.3) / 0.3, 0, 1)), lift = clamp((t - DEVOUR.moon + 0.24) / 0.22, 0, 1), gulp = lift * lift * (3 - 2 * lift), last = DEVOUR.bites.reduce((m, b) => (t >= b ? t - b : m), t >= DEVOUR.snap ? t - DEVOUR.snap : 9), shut = Math.max(0, 1 - last / 0.1);
    const open = t < DEVOUR.snap - 0.06 ? 1.5 : t < DEVOUR.snap ? 1.5 * ((DEVOUR.snap - t) / 0.06) : t > DEVOUR.moon - 0.26 && t < DEVOUR.moon ? 0.95 * Math.min(1, (t - DEVOUR.moon + 0.26) / 0.12) * Math.min(1, (DEVOUR.moon - t) / 0.05 + 0.1) : last > 0.1 && last < 0.22 && t < DEVOUR.moon - 0.3 ? 0.34 * Math.sin(((last - 0.1) / 0.12) * Math.PI) : 0.02;
    const sway = Math.sin(last * 42) * 0.13 * Math.max(0, 1 - last / 0.3), lean = lerp(0.3, 0.12, gulp) + sway, w = Cam.toWorld(1, 0), d = Cam.toWorld(0, 1), c = Math.sin(lean) * S, s = Math.cos(lean) * S, base = Arena.floor(q.x, q.y), z = base + lerp(-118, 12, rise) + gulp * DEVOUR.gulp - shut * 5; // 늘 옆모습이 보이게 화면에 맞춰 선다
    beast(g, { o: [q.x - w.x * 22, q.y - w.y * 22, z], floor: base, F: [w.x * c, w.y * c, s], S: [d.x * S, d.y * S, 0], U: [-w.x * s, -w.y * s, c], glow: 0.15 + shut * 0.8 }, (m) => wolfHead(m, { open, k: Math.min(1, (DEVOUR.end - t) / 0.08 + 0.2) }));
  });
}
function devour(p, q) { // 턱이 닫힌다
  Sound.slam(); Sound.bite(); Sound.crumble(); p.jolt(11); FX.flash = Math.max(FX.flash, 0.2); FX.ring(q.x, q.y, DEVOUR.r + 14, '#d3daf8', { dur: 0.36, w: 8 }); FX.debris(q.x, q.y, ['#5e5c6a', '#3a3844', '#8a92cc'], 18); FX.light(q.x, q.y, 260, '#c8d0ff', 0.4, 0.5); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; FX.dust(q.x + Math.cos(a) * DEVOUR.r * 0.8, q.y + Math.sin(a) * DEVOUR.r * 0.8, 1); }
  q.prey = []; for (const f of World.targets) {
    if (f === p || !f.exposed || f.z > 90 || groundDist(f, q) > DEVOUR.r + f.r || Math.abs(Arena.floor(f.x, f.y) - Arena.floor(q.x, q.y)) > 50) continue; const d = groundDist(f, q), v = d > 6 ? { x: (f.x - q.x) / d, y: (f.y - q.y) / d } : { ...p.look }, n = q.prey.length, from = { x: f.x, y: f.y, z: f.z };
    if (f.hold(p, DEVOUR.end - DEVOUR.snap + 0.2, (o, _, t) => { const k = Math.min(1, t / 0.2), up = DEVOUR.up + (n % 3) * 7 + clamp((t - 0.7) / 0.22, 0, 1) * DEVOUR.gulp; o.x = lerp(from.x, q.x + v.x * 9, k); o.y = lerp(from.y, q.y + v.y * 9, k); o.z = lerp(from.z, up, k); o.show?.('down'); })) { q.prey.push({ f, v }); crunch(p, f, 1.1); }
    else strike(p, { only: [f], dir: v, mult: 1.1, kb: 220, launch: 140, leech: 0.5, stop: 0.05, shake: 4, gain: 0 });
  }
}
function crunch(p, f, mult) { const d = p.sting(f, mult, '#ff5a66'); if (!d) return; p.heal(d * 0.5); drain(p, f, 6); FX.sparks(f.x, f.y, 20 + f.z, { x: fuzz(-1, 1), y: fuzz(-1, 1) }, 10, GORE, 0.9); }
function spitOut(p, q) { // 달빛과 피로 터지며 삼킨 상대를 사방으로 날린다
  q.off = 1; Sound.slam(); Sound.crackle(); Sound.howl(); FX.flash = Math.max(FX.flash, 0.3); p.jolt(13); FX.ring(q.x, q.y, DEVOUR.r + 30, '#ffc24a', { dur: 0.5, w: 11 }); FX.light(q.x, q.y, 320, '#ffc24a', 0.7, 0.65);
  for (let i = 0; i < 120; i++) { const a = fuzz(TAU), s = fuzz(40, 270); FX.parts.push({ x: q.x + Math.cos(a) * 14, y: q.y + Math.sin(a) * 14, z: fuzz(20, 130), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: fuzz(-30, 190), g: 330, life: fuzz(0.35, 0.95), t: 0, color: some(i % 3 ? FANG_COLORS : GORE), size: some([2, 2, 3, 4]), streak: i % 4 === 0 }); }
  for (const { f, v } of q.prey || []) { if (f.grip?.by !== p) continue; strike(p, { only: [f], dir: v, mult: 2.9, kb: 235, launch: 130, leech: 0.5, big: true, stop: 0.12, shake: 10, gain: 0 }); }
}
castKit({
  id: 'fang', name: 'Fang', job: '늑대 인간 · 발톱', about: '평타를 맞힐 때마다 준 피해의 45%만큼 체력을 되찾고, 체력이 35% 아래면 그 1.5배를 되찾습니다. 대신 피해는 다른 캐릭터의 90%입니다.',
  power: 0.9, tall: 52, // power: 모든 피해의 배수
  edge: '#8a92cc', ghost: '#8a92cc', glow: '#c8d0ff', sparks: FANG_COLORS, cadence: [3.5, 6.2], paces: 4, cheer: ['skill3', 4], face: ['idle20', 3, 37],
  onHit(f, spec, p, tip, dmg) { if (spec.wolf) cling(p, f, { ...spec.dir }); if (spec.bleed) bleed(p, f); if (!spec.leech || p.dead) return; const k = spec.leech * (p.hp < p.max * LEECH.low ? LEECH.more : 1); p.heal(Math.max(1, dmg * k)); drain(p, f, spec.soft ? 3 : 5); },
  // 맞은 자리: 나란한 발톱 자국 세 줄
  hitFx(f, x, y, up, v, big, spec) { const q = Cam.toView(v), a = (q.x < 0 ? -1 : 1) * fuzz(0.5, 0.95), len = big ? 50 : 32; for (const i of [-1, 0, 1]) { const o = Cam.toWorld(i * 6, 0); FX.cut(x + o.x, y + o.y, up - i * 6 * Math.sign(a), a, len * (i ? 0.8 : 1), { w: big ? 3 : 2, dur: big ? 0.28 : 0.2, bow: 3, wait: (i + 1) * 0.015, colors: ['#8f1228', '#fff4ee'] }); } if (!spec.soft) FX.play('fang_hit', x, y, { up: up - 18, dir: q.x < 0 ? -1 : 1 }); FX.sparks(x, y, up, v, big ? 12 : 5, GORE, 0.8); },
  names: { attack: '발톱 베기', skill1: '늑대 떼', skill2: '송곳니 바퀴', skill3: '핏빛 발톱', ult: '달을 삼키는 늑대', dodge: '야수 돌진' },
  shout: '달까지|삼켜 주마!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#0c0a24', '#e88a12', '#ffd070', '#ff5a66'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '달빛 늑대 세 마리를 앞으로 풉니다. 늑대는 처음 만난 상대에게 매달려 1초쯤 느리게 하며 물어뜯고, 준 피해의 60%를 Fang에게 돌려줍니다.',
    skill2: '몸을 말고 굴러가며 닿는 상대를 몰고 가다, 마지막에 크게 할퀴어 날립니다. 구르는 동안 이동 키로 방향을 틉니다. 벼랑 밖으로 구르지 않게 조심하세요.',
    skill3: '크게 두 번 할큅니다. 맞은 상대는 5초 동안 피를 흘리고, 흘린 만큼 Fang이 회복합니다. 피 흘리는 상대가 있으면 Fang이 더 빨라집니다.',
    ult: '앞쪽 바닥의 월식에서 거대한 늑대가 솟아 안에 있는 상대를 모두 삼킵니다. 물어뜯고 달까지 삼킨 뒤 터지며 사방으로 날립니다. 솟기 전에는 이동 키로 자리를 옮깁니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다 (0.9배까지 셈한 값)
    attack: ['8 → 8 → 10.5 → 15.5', '공중 10.5', '준 피해의 45% 회복'],
    skill1: ['36', '늑대 한 마리 12', '준 피해의 60% 회복'],
    skill2: ['29', '구르기 2.9 × 6', '할퀴기 11.5', '준 피해의 45% 회복'],
    skill3: ['36', '할퀴기 6 + 10.5', '출혈 2 × 10', '출혈은 그대로 회복'],
    ult: ['55 안팎', '삼키기 10', '물어뜯기 6 × 3', '터지기 26', '준 피해의 절반 회복'],
  },
  skills: { skill1: { mp: 20, cd: 7 }, skill2: { mp: 24, cd: 8 }, skill3: { mp: 26, cd: 10 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 60, w: 28 }, skill1: { x0: 0, x1: 250, w: 46 }, skill2: { x0: 0, x1: 250, w: 32 }, skill3: { x0: 0, x1: 104, w: 44 }, ult: { at: DEVOUR.ahead, r: DEVOUR.r } },
  ai: [['ult', 30, 200, 0.2, 0.55], ['skill3', 0, 88, 0.16, 0.34], ['skill2', 50, 190, 0.1, 0.4, 24], ['skill1', 60, 220, 0.12, 0.42, 30], ['attack', 0, 58, 1, 0.42]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill3', 'skill2'],
  gap: { skill2: WHEEL.far + 20 },
  actions: {
    // 오른 발톱, 왼 발톱, 길게 긋기, 뛰어들며 양손
    atk1: { dur: 0.36, chain: 0.2, free: 0.28, ...beat('basic', 0.09, 0.36, 'slash', { cut: [2, 3, 4, 4, 5, 7] }), cues: [[0.03, (p) => { p.push(190); Sound.swing(2); }], [0.07, (p) => rake(p, 1)], [0.09, (p) => p.hitFront({ mult: 0.88, x0: -10, x1: 58, w: 28, kb: 46, leech: 0.45 })]] },
    atk2: { dur: 0.36, chain: 0.2, free: 0.28, ...beat('skill1', 0.09, 0.36, 'slash', { cut: [1, 1, 2, 2, 3, 3] }), cues: [[0.03, (p) => { p.push(190); Sound.swing(3); }], [0.07, (p) => rake(p, -1)], [0.09, (p) => p.hitFront({ mult: 0.88, x0: -10, x1: 58, w: 28, kb: 46, leech: 0.45 })]] },
    atk3: { dur: 0.44, chain: 0.27, free: 0.35, ...beat('skill1', 0.12, 0.44, 'rise', { cut: [4, 4, 5, 5, 6, 7] }), cues: [[0.04, (p) => { p.push(230); Sound.swing(2); }], [0.1, (p) => rake(p, 1, { r: 44, from: -80, to: 74, tilt: -18, size: 1.15, dur: 0.3 })], [0.12, (p) => p.hitFront({ mult: 1.18, x0: -10, x1: 64, w: 32, kb: 70, leech: 0.45, stop: 0.07, shake: 3 })]] },
    atk4: {
      dur: 0.68, chain: 0.5, free: 0.54, seq: [[0, 0.1, 'skill2', 1, 1], [0.1, 0.2, 'skill2', 2, 2], [0.2, 0.34, 'skill2', 3, 3], [0.34, 0.46, 'skill2', 5, 5], [0.46, 0.68, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.08, -4, 4, 0, -3], [0.16, 2, 0, 14, 3], [0.22, 9, 0, 8, 8], [0.36, 5, 5, 0, 5], [0.68, 0, 0, 0, 0]],
      cues: [[0.08, (p) => { p.push(330); Sound.swing(1); Sound.growl(); }], [0.19, (p) => { rake(p, 1, { r: 42, size: 1.3, dur: 0.32 }); rake(p, -1, { r: 42, size: 1.3, dur: 0.32 }); }], [0.21, (p) => p.hitFront({ mult: 1.7, x0: -12, x1: 66, w: 34, kb: 195, launch: 130, leech: 0.45, stop: 0.11, shake: 5, big: true, gain: 6 })]],
    },
    // 공중에서 비스듬히 내리꽂는다
    airAtk: { dur: 0.46, chain: 0.46, free: 0.46, seq: [[0, 0.1, 'ult', 4, 4], [0.1, 0.46, 'ult', 5, 5]], sway: [[0, 0, 0, 0, 0], [0.08, -5, 0, 3, -3], [0.14, 8, 2, 0, 6], [0.46, 4, 1, 0, 3]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 110); Sound.swing(2); }], [0.1, (p) => { p.push(240); p.vz = Math.min(p.vz, -90); rake(p, 1, { up: 22, size: 1.2 }); p.hitFront({ mult: 1.18, x0: -12, x1: 62, w: 32, kb: 130, launch: 80, leech: 0.45, stop: 0.06, shake: 3 }); }]] },
    dodge: RUSH,

    // 울부짖어 늑대 떼를 부른다
    skill1: {
      dur: 0.76, chain: 0.5, free: 0.56, seq: [[0, 0.12, 'skill3', 1, 2], [0.12, 0.18, 'skill3', 3, 3], [0.18, 0.5, 'skill3', 4, 4], [0.5, 0.58, 'skill3', 5, 5], [0.58, 0.76, 'skill3', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.11, 3, 6, 0, 0], [0.18, -3, 0, 3, -2], [0.48, -2, 0, 2, -1], [0.76, 0, 0, 0, 0]],
      cues: [[0, (p) => FX.light(p.x, p.y, 130, '#c8d0ff', 0.3, 0.35)], [0.13, (p) => { Sound.howl(); p.jolt(3); howlRing(p, 70, 0); wolf(p, 0, 0); }], [0.22, (p) => wolf(p, -22, -5)], [0.3, (p) => wolf(p, 22, 5)]],
    },
    skill2: {
      dur: 1.14, chain: 0.96, free: 1, hard: true, pass: true, glide: [WHEEL.from, WHEEL.to, WHEEL.far],
      tumble(p) { if (p.t < WHEEL.from || p.t > WHEEL.to) return 0; const v = Cam.toView(p.look), n = (((p.t - WHEEL.from) / 0.05) | 0) % 4; return Math.abs(v.x) < 0.35 ? (n & 2 ? 2 : 0) : v.x > 0 ? n : -n; }, // 옆으로 구르면 90도씩, 앞뒤로 구르면 반 바퀴씩
      seq: [[0, WHEEL.from, 'skill2', 1, 1], [WHEEL.from, WHEEL.to, 'skill2', 1, 1], [WHEEL.to, WHEEL.land, 'ult', 4, 4], [WHEEL.land, 0.98, 'skill2', 5, 5], [0.98, 1.14, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.12, -6, 5, 0, -2], [WHEEL.from, 0, 0, 0, 0], [WHEEL.to, 0, 0, 8, 0], [0.8, 0, 0, 12, 2], [WHEEL.land, 6, 4, 0, 6], [1.14, 0, 0, 0, 0]],
      each(p, dt) { // 구르는 동안 누른 쪽으로 천천히 휜다
        if (p.t < WHEEL.from || p.t > WHEEL.to) return; const m = p.ctl.mv; if (m.on) { const turn = clamp(Math.atan2(p.look.x * m.y - p.look.y * m.x, p.look.x * m.x + p.look.y * m.y), -WHEEL.turn * dt, WHEEL.turn * dt), c = Math.cos(turn), s = Math.sin(turn); p.look = { x: p.look.x * c - p.look.y * s, y: p.look.x * s + p.look.y * c }; p.aspect(); }
        if ((p.ghostT -= dt) <= 0) { p.ghostT = 0.05; moonPuff({ x: p.x - p.look.x * 16, y: p.y - p.look.y * 16, z: 0 }, 2); }
      },
      cues: [[0, (p) => { Sound.growl(); FX.light(p.x, p.y, 110, '#c8d0ff', 0.2, 0.3); }], [WHEEL.from, (p) => { Sound.jump(); Sound.swing(0); FX.dust(p.x, p.y, 4); drawWheel(p); }], ...Array.from({ length: 6 }, (_, i) => [WHEEL.from + 0.05 + i * WHEEL.every, maulBy]), [WHEEL.land, (p) => {
        Sound.slam(); Sound.swing(3); p.jolt(5); FX.dust(p.x, p.y, 4); FX.ring(p.x, p.y, 54, '#b4bdec', { dur: 0.26, w: 5 }); rake(p, 1, { r: 42, size: 1.6, dur: 0.34 }); rake(p, -1, { r: 42, size: 1.6, dur: 0.34 });
        strike(p, { at: { ...p.ahead(6), z: 0 }, r: 60, dir: { ...p.look }, mult: 1.28, kb: 235, launch: 140, leech: 0.45, big: true, stop: 0.1, shake: 6, gain: 0 });
      }]],
    },
    skill3: {
      dur: 0.84, chain: 0.6, free: 0.66, hard: true, seq: [[0, 0.17, 'skill1', 1, 1], [0.17, 0.28, 'skill1', 2, 2], [0.28, 0.35, 'skill1', 3, 4], [0.35, 0.56, 'skill1', 5, 5], [0.56, 0.84, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.14, -7, 6, 0, -4], [0.19, 10, 2, 0, 7], [0.32, -4, 3, 0, -2], [0.37, 12, 1, 4, 9], [0.84, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.growl(); FX.light(p.x, p.y, 120, '#ff3b4e', 0.25, 0.3); }], [0.16, (p) => { p.push(150); Sound.swing(0); gash(p, 1); }], [0.19, (p) => p.hitFront({ mult: 0.68, x0: -10, x1: 100, w: 42, kb: 20, stun: 0.45, leech: 0.45, stop: 0.05, shake: 4 })], [0.33, (p) => { p.push(190); Sound.swing(1); gash(p, -1); trench(p); }], [0.36, (p) => {
        Sound.slam(); Sound.splat(); p.jolt(7); const a = p.ahead(58); FX.light(a.x, a.y, 190, '#ff3b4e', 0.35, 0.5); FX.debris(a.x, a.y, ['#5e5c6a', '#3a3844', '#8f1228'], 10);
        for (const f of p.hitFront({ mult: 1.17, x0: -10, x1: 104, w: 44, kb: 165, stun: 0.5, leech: 0.45, bleed: true, big: true, stop: 0.11, shake: 6 })) FX.sparks(f.x, f.y, 26, p.look, 26, GORE, 1.2);
      }]],
    },

    /* 궁극기 달을 삼키는 늑대: 앞발로 땅을 짚어 늑대를 부르고, 함께 일어서며 울부짖는다 */
    ult: {
      dur: 2.56, chain: 2.3, free: 2.34, safe: true, track: true,
      seq: [[0, 0.14, 'skill3', 1, 2], [0.14, 0.34, 'ult', 4, 4], [0.34, DEVOUR.snap - 0.08, 'ult', 6, 6], [DEVOUR.snap - 0.08, DEVOUR.snap + 0.04, 'skill3', 1, 2], [DEVOUR.snap + 0.04, DEVOUR.snap + 0.12, 'skill3', 3, 3], [DEVOUR.snap + 0.12, DEVOUR.end, 'skill3', 4, 4], [DEVOUR.end, 2.3, 'skill3', 5, 5], [2.3, 2.56, 'skill3', 6, 7]],
      sway: [[0, 0, 0, 0, 0], [0.14, -3, 4, 0, -2], [0.24, 0, 0, 26, 0], [0.34, 3, 5, 0, 4], [0.5, 0, 2, 0, 2], [DEVOUR.snap - 0.1, 2, 6, 0, 3], [DEVOUR.snap + 0.1, -4, 0, 5, -3], [1.3, -2, 1, 0, -1], [DEVOUR.moon - 0.2, -1, 4, 0, 1], [DEVOUR.moon, -5, 0, 5, -4], [DEVOUR.end, 0, 0, 0, 0], [2.56, 0, 0, 0, 0]],
      each(p, dt) { const q = p.feast; if (!q || p.t > DEVOUR.snap - 0.08) return; const m = p.ctl.mv; q.x += m.x * DEVOUR.walk * dt; q.y += m.y * DEVOUR.walk * dt; Arena.keepIn(q, 20); },
      cues: [[0, (p) => {
        const q = (p.feast = { ...p.ahead(DEVOUR.ahead), z: 0 }); Arena.keepIn(q, 20); FX.darken(2.2); Sound.dark(); Sound.growl(); FX.text('MOON EATER', p.x, p.y, -60, '#ffd070', 2, 1.4); FX.light(p.x, p.y, 260, '#ffc24a', 0.7, 0.45); drawDevour(p, q);
        q.moon = FX.play('fang_moon', 0, 0, { follow: { get x() { return q.x; }, get y() { return q.y; }, z: 0 }, layer: 'under', up: 148, loop: true, dur: DEVOUR.moon, fade: 0.04 });
      }], [0.34, (p) => { const q = p.feast; Sound.slam(); Sound.rumble(0.55); p.jolt(6); FX.dust(p.x, p.y, 4); FX.ring(p.x, p.y, 50, '#ffc24a', { dur: 0.3, w: 5 }); for (let i = 0; i < 6; i++) FX.after(0.08 * i, () => { const a = fuzz(TAU), r = fuzz(DEVOUR.r); if (Arena.edge(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r) > 4) FX.debris(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, ['#5e5c6a', '#3a3844', '#ffc24a'], 4); }); }],
      [DEVOUR.snap, (p) => { Sound.howl(); devour(p, p.feast); }], ...DEVOUR.bites.map((t) => [t, (p) => { const q = p.feast; Sound.bite(); p.jolt(5); FX.light(q.x, q.y, 170, '#ff3b4e', 0.2, 0.45); for (const { f } of q.prey) if (f.grip?.by === p) crunch(p, f, 0.66); }]),
      [DEVOUR.moon, (p) => { const q = p.feast; Sound.bite(); Sound.slam(); FX.flash = Math.max(FX.flash, 0.22); p.jolt(8); FX.light(q.x, q.y, 300, '#ffc24a', 0.3, 0.6); for (let i = 0; i < 40; i++) { const a = fuzz(TAU), s = fuzz(30, 200); FX.parts.push({ x: q.x, y: q.y, z: 148 + fuzz(-14, 14), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: fuzz(-60, 90), g: 260, life: fuzz(0.3, 0.8), t: 0, color: some(['#ffc24a', '#fff3c0', '#ff8a2a']), size: some([2, 2, 3]) }); } }],
      [DEVOUR.end, (p) => spitOut(p, p.feast)]],
    },
  },
});
// 포효가 퍼지는 고리. 바닥이 아니라 입 높이에서, 떨리는 굵기로 퍼진다
function howlRing(p, R, n) {
  const o = { x: p.x, y: p.y, z: p.z }; FX.brush('under', 0.46, (g, t, k) => {
    const r = lerp(26, R, easeOut(k)), pts = [], N = 48; for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, d = r + Math.sin(a * 14 + t * 60) * 0.8, c = Cam.project(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, o.z); pts.push([c.x, c.y - 34 * (1 - k * 0.6), Math.max(0.5, 2.6 * (1 - k))]); }
    dotPath(g, pts, '#3c3d74', 2); dotPath(g, pts, '#d3daf8');
  });
}
