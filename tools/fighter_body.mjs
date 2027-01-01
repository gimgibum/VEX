// 격투가의 몸. 관절을 움직일 수 있는 입체 인형을 만들어 원하는 방향에서 본 모습을 도트로 찍는다.
// 한 인형을 모든 동작과 방향에 쓰므로 키, 팔다리 길이, 색이 프레임마다 달라지지 않는다.
// 좌표: x 앞, y 왼쪽(인물 기준), z 위. 1 이 게임의 1도트다.
import { HEADS, PAL } from './fighter_heads.mjs';

const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
// 재질마다 밝은 색부터 어두운 색
const TONES = {
  skin: ['fbd4b9', 'f0bda3', 'e5a990', 'd5937b'],
  top: ['4d4d52', '3d3d42', '2f2e33', '242225'],
  pants: ['5b5b61', '4d4d52', '3d3d42', '2f2e33'],
  boot: ['3d3d42', '2f2e33', '2f2e33', '242225'],
  glove: ['4d4d52', '3d3d42', '2f2e33', '242225'],
  belt: ['3d3d42', '242225', '242225', '151415'],
  buckle: ['e8e7e8', 'b5b2b7', '858189', '6e6b70'],
}, LINE = { skin: '745248', pants: '242225', def: '151415' }, OUT = hex('0b0a0d');
const RGB = Object.fromEntries(Object.entries(TONES).map(([k, v]) => [k, v.map(hex)])), LRGB = Object.fromEntries(Object.entries(LINE).map(([k, v]) => [k, hex(v)]));
const HEAD = Object.fromEntries(Object.entries(HEADS).map(([k, h]) => {
  const rows = h.rows.trim().split('\n');
  return [k, { ax: h.ax, ay: h.ay, w: rows[0].length, h: rows.length, px: rows.map((r) => [...r].map((c) => (c === '.' ? null : hex(PAL[c])))) }];
}));

const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: (a) => Math.hypot(...a), mix: (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: (a) => V.mul(a, 1 / (Math.hypot(...a) || 1)),
};
const rad = (d) => (d * Math.PI) / 180;
// 축의 열 벡터 [앞, 왼쪽, 위]
const rotZ = (d) => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [[c, s, 0], [-s, c, 0], [0, 0, 1]]; };
const rotY = (d) => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [[c, 0, -s], [0, 1, 0], [s, 0, c]]; }; // + 면 앞으로 숙인다
const rotX = (d) => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [[1, 0, 0], [0, c, s], [0, -s, c]]; }; // + 면 왼쪽이 올라간다
const app = (m, v) => [0, 1, 2].map((i) => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]);
const mulM = (a, b) => b.map((col) => app(a, col));

// 두 마디 팔다리. 목표가 멀면 조금 늘어난다(주먹이 뻗는 느낌).
function limb(from, to, l1, l2, pole, stretch = 1.2) {
  let d = V.sub(to, from), n = V.len(d) || 0.001;
  const max = (l1 + l2) * stretch;
  if (n > max) { to = V.add(from, V.mul(d, max / n)); d = V.sub(to, from); n = max; }
  const k = Math.max(1, n / (l1 + l2 - 0.05)); l1 *= k; l2 *= k;
  n = Math.max(n, Math.abs(l1 - l2) + 0.2);
  const u = V.norm(d), a = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let p = V.sub(pole, V.mul(u, V.dot(pole, u))); p = V.norm(V.len(p) < 0.01 ? [0, 0, -1] : p);
  return [V.add(V.add(from, V.mul(u, a)), V.mul(p, h)), to];
}

export const REST = {
  hip: [0, 0, 19.4], yaw: 0, pitch: 4, roll: 0, twist: 0, // 골반 자리, 몸 전체 방향, 숙임, 기울임, 가슴 비틀기
  lh: [12.5, 9.5, 27], rh: [5, -9, 34], le: [-0.2, 0.6, -1], re: [-0.5, -1, -0.8], // 손 위치와 팔꿈치가 향하는 쪽
  lf: [11, 7, 0], rf: [-10, -8, 0], lk: [0.8, 0.9, 0.2], rk: [0.5, -1, 0.2], lt: 0, rt: 0, // 발 위치, 무릎이 향하는 쪽, 발끝 들기(도)
  lfy: 20, rfy: -30, // 발이 벌어진 각도
  head: 0, tilt: 0, neck: [0, 0, 0], lie: 0, lift: 0, // 고개 돌리기, 갸웃, 머리 밀기, 누운 정도(0, 1, -1), 바닥에서 띄우기
  eyes: 1,
};

// 포즈 → 입체 도형 목록
function build(p) {
  const root = rotZ(p.yaw), hipR = mulM(root, rotX(p.roll * 0.5)), L = [];
  const spin = (v) => app(root, v);
  const hip = V.add(spin([p.hip[0], p.hip[1], 0]), [0, 0, p.hip[2]]);
  const spine = mulM(mulM(mulM(root, rotY(p.pitch)), rotX(p.roll)), rotZ(p.twist)), up = mulM(mulM(root, rotY(p.pitch)), rotX(p.roll))[2];
  const at = (m, o, v) => V.add(o, app(m, v));
  const waist = V.add(hip, V.mul(up, 3.5)), chest = V.add(hip, V.mul(up, 10)), neck = V.add(hip, V.mul(up, 15.6)), top = V.add(V.add(neck, V.mul(up, 2.6)), spin(p.neck));
  const cone = (group, mat, a, b, ra, rb, part, extra) => L.push({ kind: 'cone', group, mat, a, b, ra, rb, part, ...extra });
  const ell = (group, mat, c, m, r, part, extra) => L.push({ kind: 'ell', group, mat, c, m, r, part, ...extra });

  // 몸통: 가슴, 배, 골반
  ell('torso', 'torso', at(spine, chest, [0, 0, 1.2]), spine, [4.5, 7.1, 6.6], 'torso');
  ell('torso', 'torso', V.add(waist, V.mul(up, 2.2)), mulM(mulM(root, rotY(p.pitch * 0.7)), rotZ(p.twist * 0.5)), [4.1, 5.8, 6], 'torso');
  ell('pants', 'hips', V.add(hip, [0, 0, 0.6]), hipR, [4.6, 6, 4.6], 'hips');
  cone('neck', 'skin', V.add(neck, V.mul(up, -2)), V.add(top, V.mul(up, 2)), 3.1, 2.7, 'neck');

  for (const [s, hand, pole, k] of [[1, p.lh, p.le, 'L'], [-1, p.rh, p.re, 'R']]) {
    const sh = at(spine, neck, [0.2, s * 7, -2.2]), target = V.add(spin([hand[0], hand[1], 0]), [0, 0, hand[2]]);
    const [el, wr] = limb(sh, target, 8.4, 8.2, app(root, pole)), dir = V.norm(V.sub(wr, el)), fist = V.add(wr, V.mul(dir, 1.6));
    cone('arm' + k, 'skin', sh, el, 3.5, 2.9, 'up' + k);
    cone('arm' + k, 'fore', el, wr, 3, 2.5, 'fo' + k);
    L.push({ kind: 'cone', group: 'fist' + k, mat: 'fist', a: V.sub(fist, V.mul(dir, 0.9)), b: V.add(fist, V.mul(dir, 0.9)), ra: 3.5, rb: 3.4, part: 'fist' + k, dir, c: fist });
  }
  for (const [s, foot, knee, tip, turn, k] of [[1, p.lf, p.lk, p.lt, p.lfy, 'L'], [-1, p.rf, p.rk, p.rt, p.rfy, 'R']]) {
    const hj = at(hipR, hip, [0, s * 3.3, -1.2]), ground = V.add(spin([foot[0], foot[1], 0]), [0, 0, foot[2]]), fr = mulM(mulM(root, rotZ(turn)), rotY(-tip));
    const ankle = V.add(ground, app(fr, [-1.2, 0, 4.6]));
    const [kn, an] = limb(hj, ankle, 9.8, 9.2, app(root, knee), 1.04), sole = V.sub(an, app(fr, [-1.2, 0, 4.6]));
    cone('pants', 'pants', hj, kn, 4.3, 4.1, 'leg' + k);
    cone('pants', 'pants', kn, V.mix(kn, an, 0.56), 4.1, 3.9, 'leg' + k);
    cone('boot' + k, 'boot', V.mix(kn, an, 0.6), V.add(sole, app(fr, [-1.6, 0, 3])), 2.7, 2.9, 'boot' + k);
    cone('boot' + k, 'boot', V.add(sole, app(fr, [-2, 0, 2.6])), V.add(sole, app(fr, [5.4, 0, 2])), 2.6, 2, 'boot' + k);
  }
  return { L, head: { at: top, up }, hip, spine, chest, neck, root };
}

const coneSDF = (p, q) => {
  const ba = V.sub(q.b, q.a), l2 = V.dot(ba, ba) || 1e-6, pa = V.sub(p, q.a), t = Math.min(1, Math.max(0, V.dot(pa, ba) / l2)), d = [pa[0] - ba[0] * t, pa[1] - ba[1] * t, pa[2] - ba[2] * t];
  return Math.hypot(d[0], d[1], d[2]) - (q.ra + (q.rb - q.ra) * t);
};
const ellSDF = (p, q) => {
  const d = V.sub(p, q.c), l = [V.dot(d, q.m[0]) / q.r[0], V.dot(d, q.m[1]) / q.r[1], V.dot(d, q.m[2]) / q.r[2]], n = Math.hypot(...l);
  return (n - 1) * Math.min(...q.r);
};
const sdf = (p, q) => (q.kind === 'cone' ? coneSDF(p, q) : ellSDF(p, q));
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// 재질을 자리에 따라 나눈다: 민소매의 목둘레, 허리띠와 버클, 손목 붕대, 손가락
function material(q, p, b) {
  if (q.mat === 'torso') {
    const d = V.sub(p, b.neck), f = V.dot(d, b.spine[0]), l = V.dot(d, b.spine[1]), u = V.dot(d, b.spine[2]);
    if (u > -2.2 - (f > 0 ? 1.1 : -1.2) + Math.max(0, Math.abs(l) - 1.8) * 1.6 && Math.abs(l) < 3.8) return 'skin';
    if (Math.abs(l) > 6.3 && u > -5) return 'skin';
    const w = V.dot(V.sub(p, b.hip), b.root[2]); // 허리띠
    if (w < 5.6) return w < 3.2 ? 'pants' : V.dot(V.sub(p, b.hip), b.spine[0]) > 2.4 && Math.abs(l) < 1.7 && w > 3.8 ? 'buckle' : 'belt';
    return 'top';
  }
  if (q.mat === 'hips') {
    const u = p[2] - b.hip[2], l = V.dot(V.sub(p, b.hip), b.root[1]);
    return u < 3.2 ? 'pants' : V.dot(V.sub(p, b.hip), b.root[0]) > 2.4 && Math.abs(l) < 1.7 && u > 3.8 ? 'buckle' : 'belt';
  }
  if (q.mat === 'fore') { const ba = V.sub(q.b, q.a), t = V.dot(V.sub(p, q.a), ba) / V.dot(ba, ba); return t > 0.5 ? 'glove' : 'skin'; }
  if (q.mat === 'fist') { const d = V.sub(p, q.c), t = V.dot(d, q.dir); return t > 0.9 && t < 2.7 ? 'skin' : 'glove'; }
  return q.mat;
}

const TILT = rad(17), CP = Math.cos(TILT), SP = Math.sin(TILT); // 인물은 살짝만 내려다본다
const LIGHT = V.norm([-0.42, 0.5, 0.78]); // 화면 기준: 오른쪽, 보는 쪽, 위
const FACE = [['S', 1], ['D', 1], ['F', 1], ['D', -1], ['S', -1], ['U', -1], ['B', 1], ['U', 1]];

// 포즈를 angle 방향(0 오른쪽, 90 보는 쪽)에서 찍는다. 기준점은 바닥의 (0, 0) 자리.
export function shoot(pose, angle) {
  const p = { ...REST, ...pose }, b = build(p), W = 96, H = 100, AX = 48, AY = 80, N = 3;
  const a = rad(angle), fx = Math.cos(a), fy = Math.sin(a);
  // 인물 좌표 → 화면 좌표 [오른쪽, 보는 쪽, 위]
  const world = (v) => [v[0] * fx + v[1] * fy, v[0] * fy - v[1] * fx, v[2]], local = (v) => [v[0] * fx + v[1] * fy, v[0] * fy - v[1] * fx, v[2]];
  const ray = [0, CP, SP], lit = local(LIGHT), dir = local(ray); // 표면에서 카메라 쪽
  const flat = (v) => { const w = world(v); return [w[0], -w[2] * CP + w[1] * SP, w[1] * CP + w[2] * SP]; }; // 화면 x, y, 앞뒤
  const boxes = b.L.map((q) => { const c = (q.kind === 'cone' ? [[q.a, q.ra], [q.b, q.rb]] : [[q.c, Math.max(...q.r)]]).map(([v, r]) => [...flat(v), r]); return [Math.min(...c.map((v) => v[0] - v[3])), Math.max(...c.map((v) => v[0] + v[3])), Math.min(...c.map((v) => v[1] - v[3])), Math.max(...c.map((v) => v[1] + v[3])), Math.max(...c.map((v) => v[2] + v[3])), Math.min(...c.map((v) => v[2] - v[3]))].map((v, i) => v + [-1, 1, -1, 1, 1, -1][i]); });
  const origin = (sx, sy, t) => { // 화면 (sx, sy), 앞뒤 t → 인물 좌표
    const wy = sy * SP + t * CP, wz = -sy * CP + t * SP; return [sx * fx + wy * fy, sx * fy - wy * fx, wz];
  };
  const px = Array(W * H).fill(null);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x - AX, Y = y - AY, near = b.L.filter((_, i) => { const c = boxes[i]; return X + 1 > c[0] && X < c[1] && Y + 1 > c[2] && Y < c[3]; });
    if (!near.length) continue;
    const groups = new Map(); for (const q of near) groups.set(q.group, [...(groups.get(q.group) || []), q]);
    const lists = [...groups.values()], t0 = Math.max(...near.map((q) => boxes[b.L.indexOf(q)][4])), t1 = Math.min(...near.map((q) => boxes[b.L.indexOf(q)][5]));
    const field = (v, list) => { let d = 99; for (const q of list) d = d === 99 ? sdf(v, q) : smin(d, sdf(v, q), list[0].group === 'pants' ? 2.2 : list[0].group === 'torso' ? 3 : 0.8); return d; };
    const votes = new Map(); let hits = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const sx = X + (i + 0.5) / N, sy = Y + (j + 0.5) / N; let t = t0, hit = null;
      for (let k = 0; k < 40 && t > t1; k++) {
        const v = origin(sx, sy, t); let d = 99, g = null;
        for (const l of lists) { const e = field(v, l); if (e < d) { d = e; g = l; } }
        if (d < 0.06) { hit = [v, g]; break; }
        t -= Math.max(0.05, d * 0.9);
      }
      if (!hit) continue;
      hits++;
      const [v, g] = hit, e = 0.15, n = V.norm([0, 1, 2].map((c) => { const u = [...v], w = [...v]; u[c] += e; w[c] -= e; return field(u, g) - field(w, g); }));
      const q = g.reduce((m, c) => (sdf(v, c) < sdf(v, m) ? c : m)), mat = material(q, v, b);
      let k = V.dot(n, lit);
      if (mat === 'pants') { const ba = q.kind === 'cone' ? V.sub(q.b, q.a) : [0, 0, 1], s = q.kind === 'cone' ? V.dot(V.sub(v, q.a), ba) / V.len(ba) : v[2]; k += Math.sin(s * 1.15 + V.dot(v, b.root[1]) * 0.9) * 0.2; }
      if (mat === 'top') k += Math.sin(V.dot(V.sub(v, b.hip), b.spine[2]) * 0.9 + V.dot(v, b.spine[1]) * 0.5) * 0.12;
      const under = V.dot(V.sub(v, b.neck), b.spine[2]); // 턱 아래 그늘
      if ((q.part === 'neck' || (q.part === 'torso' && mat === 'skin')) && under > -4) k -= 0.5;
      const cut = mat === 'skin' ? [0.5, 0.16, -0.25] : mat === 'pants' ? [0.86, 0.42, -0.02] : [0.9, 0.38, -0.1];
      const tone = k > cut[0] ? 0 : k > cut[1] ? 1 : k > cut[2] ? 2 : 3, key = mat + tone + q.part, o = votes.get(key) || { n: 0, mat, tone, part: q.part, t: 0 };
      o.n++; o.t += t; votes.set(key, o);
    }
    if (hits < N * N * 0.5) continue;
    const win = [...votes.values()].reduce((m, c) => (c.n > m.n ? c : m));
    px[y * W + x] = { mat: win.mat, tone: win.tone, part: win.part, t: win.t / win.n };
  }

  // 혼자 튀는 명암 점을 이웃에 맞춘다.
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : px[y * W + x]), side = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = at(x, y); if (!c) continue;
    const same = side.map(([i, j]) => at(x + i, y + j)).filter((q) => q && q.mat === c.mat);
    if (same.length >= 3 && !same.some((q) => q.tone === c.tone)) c.tone = same[0].tone;
  }
  const out = new Uint8Array(W * H * 4), depth = new Float32Array(W * H).fill(-99), put = (x, y, c, t) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; out.set([c[0], c[1], c[2], 255], i * 4); depth[i] = t; };
  // 겹친 부위 사이의 안쪽 선
  const kin = (m, n) => m === n || (m.slice(-1) === n.slice(-1) && ['up', 'fo', 'fi'].includes(m.slice(0, 2)) && ['up', 'fo', 'fi'].includes(n.slice(0, 2))) || (/leg|hips/.test(m) && /hips/.test(n)) || (/hips/.test(m) && /leg|torso/.test(n)) || (m === 'torso' && n === 'hips') || (/neck|torso/.test(m) && /neck|torso/.test(n)) || (/boot/.test(m) && /boot/.test(n) && m === n) || (/^up/.test(n) && m === 'torso');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = at(x, y); if (!c) continue;
    const edge = side.some(([i, j]) => { const q = at(x + i, y + j); return q && q.t > c.t + (kin(c.part, q.part) ? 5 : 1.2) && (q.part !== c.part || q.t > c.t + 6); });
    put(x, y, edge ? LRGB[c.mat] || LRGB.def : RGB[c.mat][c.tone], c.t);
  }

  // 머리: 방향에 맞는 도트를 목 자리에 얹는다. 앞으로 나온 팔은 머리를 가린다.
  const turn = ((Math.round((angle - p.yaw - p.head) / 45) % 8) + 8) % 8, [face, flip] = FACE[turn], h = HEAD[face], [nx, ny, nt] = flat(b.head.at);
  const cx = Math.round(nx) + AX, cy = Math.round(ny) + AY, body = out.slice(), solid = (i) => body[i * 4 + 3] > 0;
  for (let j = 0; j < h.h; j++) for (let i = 0; i < h.w; i++) {
    let c = h.px[j][i]; if (!c) continue;
    if (!p.eyes && face !== 'B' && face !== 'U') c = blink(h, face, i, j) || c;
    let u = (flip > 0 ? i - h.ax : h.ax - i), v = j - h.ay;
    u += Math.round((-v / 24) * p.tilt); // 갸웃할 때는 줄마다 밀어 도트를 지킨다
    if (p.lie) [u, v] = p.lie > 0 ? [-v, u] : [v, -u];
    const X = cx + u, Y = cy + v, q = Y * W + X;
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    if (solid(q) && depth[q] > nt + 2.5) continue;
    out.set([...c, 255], q * 4);
  }
  // 바깥 외곽선
  const full = out.slice();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (full[i * 4 + 3]) continue;
    if (side.some(([m, n]) => { const X = x + m, Y = y + n; return X >= 0 && Y >= 0 && X < W && Y < H && solid(Y * W + X) && full[(Y * W + X) * 4 + 3]; })) out.set([...OUT, 255], i * 4);
  }
  // 빈 테두리를 잘라 낸다.
  let l = W, r = -1, t = H, m = -1;
  for (let i = 0; i < W * H; i++) if (out[i * 4 + 3]) { l = Math.min(l, i % W); r = Math.max(r, i % W); t = Math.min(t, (i / W) | 0); m = Math.max(m, (i / W) | 0); }
  const w = r - l + 1, hh = m - t + 1, data = Buffer.alloc(w * hh * 4);
  for (let y = 0; y < hh; y++) data.set(out.subarray(((y + t) * W + l) * 4, ((y + t) * W + r + 1) * 4), y * w * 4);
  return { w, h: hh, data, ax: AX - l, ay: AY - t + Math.round(p.lift) };
}
// 눈을 감은 얼굴: 눈동자 자리를 살색으로, 아랫줄에 감은 선을 긋는다.
const EYE = new Set(['a96acf', 'b787d6', '402c4d', 'fefefe'].map((c) => hex(c).join()));
function blink(h, face, i, j) {
  const c = h.px[j][i].join(); if (j < 17 || !EYE.has(c)) return null;
  const below = h.px[j + 1]?.[i]?.join(); return EYE.has(below) ? hex('fbd4b9') : hex('56332b');
}
