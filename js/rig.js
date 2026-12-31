'use strict';
/* 움직이는 도트 캐릭터.
   여덟 방향 그림(js/body.js)을 머리, 몸통, 팔, 칼, 다리, 코트 자락으로 나눠 두고, 관절 자세(js/moves.js)에 맞춰 한 장으로 합친다.
   머리, 몸통, 다리, 자락은 원래 도트를 그대로 옮기기만 하고(늘이거나 돌리지 않는다), 팔과 칼과 신발만 돌린다.
   가만히 서 있으면 원래 그림 그대로이고, 모든 동작이 같은 그림에서 나오므로 크기와 그림체가 바뀌지 않는다.
   좌표: f 바라보는 앞, s 오른손 쪽, u 위. 단위는 도트이고 발밑이 0 이다. */

// 자세를 이루는 값들. 뼈의 길이는 여기에 없으므로 어떤 자세를 넣어도 몸의 비율은 그대로다.
const CHANNELS = [
  'hf', 'hs', 'hu', // 골반의 자리
  'lean', 'roll', // 몸통을 앞으로, 오른쪽으로 기울인 각도
  'py', 'cy', 'hy', // 골반, 가슴, 머리를 오른쪽으로 비튼 각도
  'tilt', // 머리를 더 숙이는 각도
  'yaw', // 몸 전체를 돌린 각도. 회전 베기에 쓴다
  'Rf', 'Rs', 'Ru', 'Lf', 'Ls', 'Lu', // 가슴에서 본 손의 자리
  'Rx', 'Ry', 'Rz', 'Lx', 'Ly', 'Lz', // 칼끝이 향하는 쪽
  'rf', 'rs', 'ru', 'rt', 'lf', 'ls', 'lu', 'lt', // 발의 자리와 발끝을 내린 각도
];
const CH = Object.fromEntries(CHANNELS.map((c, i) => [c, i]));
const GROUPS = { hip: ['hf', 'hs', 'hu'], R: ['Rf', 'Rs', 'Ru'], L: ['Lf', 'Ls', 'Lu'], Rd: ['Rx', 'Ry', 'Rz'], Ld: ['Lx', 'Ly', 'Lz'], r: ['rf', 'rs', 'ru', 'rt'], l: ['lf', 'ls', 'lu', 'lt'] };
const BONE = { spine: 11.5, neck: 6.5, shoulder: 8.4, hip: 4, arm: 8, leg: 10.6, foot: 5.5, blade: 16 };

// 자세 쓰기: put(out, { hip: [f, s, u], lean, R: [..], Rd: [..], r: [..] … })
function put(out, spec) {
  for (const k in spec) {
    if (GROUPS[k]) spec[k].forEach((v, i) => { out[CH[GROUPS[k][i]]] = v; });
    else out[CH[k]] = spec[k];
  }
  return out;
}

/* 열쇠 자세 사이를 끊김 없이 잇는다. 값마다 앞뒤 기울기를 맞춰(단조 3차 곡선) 멈칫거리거나 지나치지 않는다.
   keys: [[시각, 바뀌는 값들], …]. 적지 않은 값은 바로 앞 열쇠를 물려받는다. */
class Clip {
  constructor(keys, base) {
    this.t = keys.map((k) => k[0]); this.dur = this.t[this.t.length - 1];
    let last = base; this.v = keys.map(([, spec]) => (last = put(Float32Array.from(last), spec)));
    const n = keys.length, { t, v } = this;
    this.m = v.map(() => new Float32Array(CHANNELS.length));
    for (let c = 0; c < CHANNELS.length; c++) for (let i = 1; i < n - 1; i++) {
      const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i], d0 = (v[i][c] - v[i - 1][c]) / h0, d1 = (v[i + 1][c] - v[i][c]) / h1;
      this.m[i][c] = d0 * d1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
    }
  }
  sample(time, out) {
    const { t, v, m } = this, n = t.length;
    if (time <= t[0]) { out.set(v[0]); return out; }
    if (time >= t[n - 1]) { out.set(v[n - 1]); return out; }
    let i = 0; while (time >= t[i + 1]) i++;
    const h = t[i + 1] - t[i], k = (time - t[i]) / h, k2 = k * k, k3 = k2 * k;
    const a = 2 * k3 - 3 * k2 + 1, b = (k3 - 2 * k2 + k) * h, c = 3 * k2 - 2 * k3, d = (k3 - k2) * h;
    for (let j = 0; j < out.length; j++) out[j] = a * v[i][j] + b * m[i][j] + c * v[i + 1][j] + d * m[i + 1][j];
    return out;
  }
}

const packed = (hex, a = 255) => { const n = parseInt(hex.slice(1), 16); return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };

/* 부위 그림. 도트 값은 색 번호에 FILL(가려진 곳을 채운 것), EDGE(바깥 검은 선)를 더한 것이다.
   머리와 몸통, 다리, 자락은 원래 도트를 그대로 찍고 줄 단위로만 옆으로 민다. 늘이거나 줄이지 않는다.
   크게 휘두르는 팔과 칼은 돌려야 하므로, 여덟 배로 매끈하게 키운 그림에서 도트마다 가장 많이 덮인 색을 골라 깨끗하게 다시 찍어 둔다(turnDots). */
const FILL = 50, EDGE = 100, LINE = 1, SPIN = 48; // LINE 은 검은 선의 색 번호. 한 바퀴를 48 칸(7.5도)으로 나눠 돌린다
const openDots = ({ x, y, w, h, px }) => ({ x, y, w, h, raw: Uint8Array.from({ length: w * h }, (_, i) => parseInt(px.substr(i * 2, 2), 36)) });
// 이어진 부위를 한 장으로 합친다. 진짜 도트가 채운 도트와 검은 선보다 먼저다
function joinDots(...parts) {
  const list = parts.map(openDots), x = Math.min(...list.map((p) => p.x)), y = Math.min(...list.map((p) => p.y)), w = Math.max(...list.map((p) => p.x + p.w)) - x, h = Math.max(...list.map((p) => p.y + p.h)) - y, raw = new Uint8Array(w * h);
  const rank = (c) => (!c ? 9 : c <= FILL ? 0 : c <= EDGE ? 1 : 2);
  for (const p of list) p.raw.forEach((c, i) => { const j = (p.y + ((i / p.w) | 0) - y) * w + p.x + (i % p.w) - x; if (rank(c) < rank(raw[j])) raw[j] = c; });
  return { x, y, w, h, raw };
}
// at 을 축으로 step 칸 돌린 그림. 축이 (0, 0) 이다. 칼(thin)은 원래 그림처럼 아래쪽에만 검은 선을 둔다
function turnDots(p, at, step, thin) {
  p.turns ??= [];
  if (p.turns[step]) return p.turns[step];
  if (!p.big) {
    let W = p.w, H = p.h, cur = p.raw.map((c) => (c > EDGE + FILL ? BODY.cloth : c > EDGE ? 0 : c > FILL ? c - FILL : c));
    for (let k = 0; k < 3; k++) {
      const src = cur, sw = W, sh = H, get = (a, b) => (a < 0 || b < 0 || a >= sw || b >= sh ? 0 : src[b * sw + a]);
      W *= 2; H *= 2; cur = new Uint8Array(W * H);
      for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) {
        const q = get(a, b), n = get(a, b - 1), e = get(a + 1, b), l = get(a - 1, b), s = get(a, b + 1), i = b * 2 * W + a * 2;
        cur[i] = l === n && l !== s && n !== e ? n : q; cur[i + 1] = n === e && n !== l && e !== s ? e : q;
        cur[i + W] = s === l && s !== e && l !== n ? l : q; cur[i + W + 1] = e === s && e !== n && s !== l ? s : q;
      }
    }
    Object.assign(p, { big: cur, W, H });
  }
  const ax = Math.floor(at[0]) + 0.5, ay = Math.floor(at[1]) + 0.5, ang = (step / SPIN) * TAU, c = Math.cos(ang), s = Math.sin(ang), N = 6;
  let r = 0; for (const [x, y] of [[p.x, p.y], [p.x + p.w, p.y], [p.x, p.y + p.h], [p.x + p.w, p.y + p.h]]) r = Math.max(r, Math.hypot(x - ax, y - ay)); r = Math.ceil(r) + 2;
  const w = r * 2 + 1, raw = new Uint8Array(w * w), seen = new Uint8Array(51);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    let all = 0; seen.fill(0);
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const dx = x - r + (a + 0.5) / N - 0.5, dy = y - r + (b + 0.5) / N - 0.5, gx = Math.floor((ax + dx * c + dy * s - p.x) * 8), gy = Math.floor((ay - dx * s + dy * c - p.y) * 8);
      if (gx < 0 || gy < 0 || gx >= p.W || gy >= p.H) continue; const v = p.big[gy * p.W + gx]; if (v) { seen[v]++; all++; }
    }
    if (all < N * N * (thin ? 0.58 : 0.5)) continue;
    let most = 0; for (let v = 1; v < 51; v++) { const q = seen[v] * (1 + v / 90); if (q > most) { most = q; raw[y * w + x] = v; } } // 밝은 색이 조금 더 잘 남는다
  }
  for (let i = w; i < raw.length - w; i++) if (!raw[i] && (thin ? [i - w] : [i - 1, i + 1, i - w, i + w]).some((j) => raw[j] && raw[j] < EDGE)) raw[i] = EDGE + LINE;
  return (p.turns[step] = { x: -r, y: -r, w, h: w, raw });
}

const RIG = { w: 150, h: 140, ox: 75, oy: 104 }; // 그리는 칸의 크기와 그 안에서 발밑이 놓이는 자리
const TILT = 0.5; // 몸을 내려다보는 비율. 바닥(DEPTH)보다 덜 눕혀야 앞뒤로 뻗은 팔다리가 길어 보이지 않는다
const STRANDS = 9, NODES = 4, LINK = 6.1; // 코트 자락: 허리를 두르는 가닥 수, 가닥의 마디 수, 마디 길이

class Rig {
  static views = null;
  static load() { // 방향마다 부위 그림과, 서 있을 때의 관절 자리
    Rig.views = BODY.views.map((v) => ({
      ...v, head: openDots(v.head), torso: openDots(v.torso), arm: { R: joinDots(...v.arm.R), L: joinDots(...v.arm.L) }, blade: { R: openDots(v.blade.R), L: openDots(v.blade.L) },
      leg: { r: joinDots(v.leg.r[0], v.leg.r[1]), l: joinDots(v.leg.l[0], v.leg.l[1]) }, boot: { r: openDots(v.leg.r[2]), l: openDots(v.leg.l[2]) }, tails: v.tails.map((t) => ({ ...t, ...openDots(t) })),
    }));
    Rig.views.forEach((v, n) => {
      const r = new Rig(), a = { x: 0, y: 0, z: 0 }; r.yaw = (n * TAU) / 8;
      for (let i = 0; i < 240; i++) { r.solve(); r.sway(1 / 60, a); }
      v.rest = { J: r.J, cloth: r.cloth.map((q) => [q.x, q.y, q.u]) };
    });
  }
  constructor(skin = 'noir') {
    if (!Rig.views) { Rig.views = []; Rig.load(); }
    const n = RIG.w * RIG.h;
    this.px = new Uint32Array(n); this.own = new Uint8Array(n); this.soft = new Uint8Array(n); this.lay = new Uint8Array(n); this.list = new Int32Array(n); this.count = 0;
    this.line = packed(skin === 'shade' ? '#3c0a1a' : BODY.colors[0]); this.rim = skin === 'shade' ? packed('#e0385c') : 0;
    this.colors = [0, ...BODY.colors.map((c) => packed(skin === 'shade' ? Rig.dye(c) : c))];
    this.pose = Float32Array.from(STAND); this.goal = Float32Array.from(STAND); this.off = new Float32Array(CHANNELS.length);
    this.key = null; this.offT = 1; this.offDur = 0.1; this.yaw = 0; this.view = 0; this.face = 0;
    this.cloth = Array.from({ length: STRANDS * NODES }, () => ({ x: 0, y: 0, u: 0, px: 0, py: 0, pu: 0 })); this.at = null;
  }
  static dye(hex) { const n = parseInt(hex.slice(1), 16), v = ((n >> 16) * 0.4 + ((n >> 8) & 255) * 0.4 + (n & 255) * 0.2) / 255, h = (a) => Math.min(255, Math.round(a)).toString(16).padStart(2, '0'); return '#' + h(26 + v * 290) + h(5 + v * v * 200) + h(14 + v * v * 200); }

  /* 목표 자세로 움직인다. key 가 바뀌면 지금 자세와 새 자세의 차이를 blend 초 동안 줄여 나가므로 동작이 튀지 않는다.
     yaw: 바라보는 각도, a: 월드에서의 자리 */
  move(dt, a, key, goal, yaw, { blend = 0.1, turn = 20 } = {}) {
    this.goal.set(goal);
    if (key !== this.key) {
      if (this.key !== null) for (let i = 0; i < this.off.length; i++) this.off[i] = this.pose[i] - goal[i];
      const w = this.off; w[CH.yaw] = ((((w[CH.yaw] + 180) % 360) + 360) % 360) - 180;
      this.key = key; this.offT = 0; this.offDur = blend;
    }
    this.offT += dt;
    const p = Math.min(1, this.offT / this.offDur), k = 1 - p * p * (3 - 2 * p);
    for (let i = 0; i < this.pose.length; i++) this.pose[i] = goal[i] + this.off[i] * k;
    let d = (((yaw - this.yaw) % TAU) + TAU * 1.5) % TAU - Math.PI;
    this.yaw += d * (1 - Math.exp(-dt * turn)); if (Math.abs(d) < 0.02) this.yaw = yaw;
    this.solve(); this.sway(dt, a); this.dirty = true;
  }

  /* 자세에서 관절의 자리를 구한다. 결과는 발밑을 0 으로 하는 바닥 좌표 [x 오른쪽, y 보는 사람 쪽, u 위] */
  solve() {
    const p = this.pose, rad = Math.PI / 180, yaw = this.yaw + p[CH.yaw] * rad;
    const basis = (deg) => { const t = yaw + deg * rad, c = Math.cos(t), s = Math.sin(t); return (f, r, u) => [f * c - r * s, f * s + r * c, u]; };
    const body = basis(0), pel = basis(p[CH.py]), che = basis(p[CH.cy]);
    const add = (q, v) => [q[0] + v[0], q[1] + v[1], q[2] + v[2]];
    const J = (this.J = { yaw, body, pel, che }), lean = p[CH.lean] * rad, roll = p[CH.roll] * rad;
    J.hip = body(p[CH.hf], p[CH.hs], p[CH.hu]);
    const sp = [Math.sin(lean) * Math.cos(roll), Math.sin(roll), Math.cos(lean) * Math.cos(roll)];
    J.spine = body(...sp); J.sp = sp;
    J.chest = add(J.hip, body(sp[0] * BONE.spine, sp[1] * BONE.spine, sp[2] * BONE.spine));
    const n = lean * 0.6; // 목은 몸통보다 덜 숙인다
    J.head = add(J.chest, body(Math.sin(n) * BONE.neck, sp[1] * BONE.neck, Math.cos(n) * BONE.neck));
    const side = (k) => { const q = che(sp[2] * 0, k * BONE.shoulder * Math.cos(roll), 0.5); q[2] -= k * Math.sin(roll) * BONE.shoulder; return add(J.chest, q); };
    const bend = (from, to, len, pole) => { // 두 마디 관절. 닿지 않으면 그 방향으로 뻗는다
      let d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], l = Math.hypot(...d) || 0.01; const max = len * 2 - 0.2;
      if (l > max) { d = d.map((v) => (v * max) / l); l = max; }
      const end = add(from, d), dot = (d[0] * pole[0] + d[1] * pole[1] + d[2] * pole[2]) / (l * l), q = [pole[0] - d[0] * dot, pole[1] - d[1] * dot, pole[2] - d[2] * dot], m = Math.hypot(...q) || 1, h = Math.sqrt(Math.max(0, len * len - (l * l) / 4));
      return [from.map((v, i) => v + d[i] / 2 + (q[i] / m) * h), end];
    };
    for (const [n, k, H, X, F] of [['R', 1, CH.Rf, CH.Rx, CH.rf], ['L', -1, CH.Lf, CH.Lx, CH.lf]]) {
      const sh = side(k), hand = add(J.chest, body(p[H], p[H + 1], p[H + 2])), [el, wr] = bend(sh, hand, BONE.arm, body(-0.8, k * 0.7, -0.6));
      const m = Math.hypot(p[X], p[X + 1], p[X + 2]) || 1, bd = body(p[X] / m, p[X + 1] / m, p[X + 2] / m);
      const hj = add(J.hip, pel(0, k * BONE.hip, 0)), toe = p[F + 3] * rad, foot = body(p[F], p[F + 1], p[F + 2] + 2.6), [kn, an] = bend(hj, foot, BONE.leg, body(1, k * 0.25, 0.1));
      J[n] = { sh, el, wr, tip: add(wr, bd.map((v) => v * BONE.blade)), bd, hj, kn, an, toe: add(an, body(Math.cos(toe) * BONE.foot * 0.8, k * 0.9, -Math.sin(toe) * BONE.foot * 0.8 - 0.8)) };
    }
  }

  /* 코트 자락. 마디마다 무게와 바람을 받아 몸의 움직임보다 한 박자 늦게 따라온다. */
  sway(dt, a) {
    const { J, cloth } = this, ax = a.x, ay = a.y / DEPTH, z = a.z || 0, first = !this.at, dx = first ? 0 : ax - this.at[0], dy = first ? 0 : ay - this.at[1], du = first ? 0 : clamp(z - this.at[2], -5, 5), jump = Math.hypot(dx, dy), gust = Math.min(jump, 4); this.beat = (this.beat || 0) + dt;
    this.at = [ax, ay, z];
    const lx = J.spine[0], ly = J.spine[1], slow = jump > 7 ? 1 - 7 / jump : 0; // 순간 이동에 가까운 돌진에서는 자락도 함께 옮긴다
    const legs = [[J.R.hj, J.R.kn], [J.L.hj, J.L.kn], [J.R.kn, J.R.an], [J.L.kn, J.L.an]], ground = 1 - z;
    for (let i = 0; i < STRANDS; i++) {
      const t = ((52 + (i * 256) / (STRANDS - 1)) * Math.PI) / 180, w = J.pel(Math.cos(t) * 4.6, Math.sin(t) * 6.2, 2.6); // 앞은 열려 있다
      const wx = J.hip[0] + lx * 2.6 + w[0], wy = J.hip[1] + ly * 2.6 + w[1], wu = J.hip[2] + w[2], out = J.pel(Math.cos(t), Math.sin(t), 0);
      let up = { x: wx, y: wy, u: wu };
      for (let j = 0; j < NODES; j++) {
        const c = cloth[i * NODES + j], flare = j * 3.1 - 1, rx = wx + out[0] * flare - lx * j * 1.2, ry = wy + out[1] * flare - ly * j * 1.2, ru = wu - j * 4.7;
        if (first || j === 0) { c.x = c.px = j ? rx : wx; c.y = c.py = j ? ry : wy; c.u = c.pu = j ? ru : wu; up = c; continue; }
        // 몸이 나아간 만큼 뒤로 밀린다
        c.x -= dx * (1 - slow); c.y -= dy * (1 - slow); c.px -= dx * (1 - slow); c.py -= dy * (1 - slow); c.u -= du * 0.6; c.pu -= du * 0.6;
        const vx = (c.x - c.px) * 0.8, vy = (c.y - c.py) * 0.8, vu = (c.u - c.pu) * 0.84;
        c.px = c.x; c.py = c.y; c.pu = c.u;
        c.x += vx + (rx - c.x) * 0.085; c.y += vy + (ry - c.y) * 0.085; c.u += vu + (ru - c.u) * 0.045 - 0.08 + gust * (0.05 * j + Math.sin(this.beat * 26 + i * 0.8 - j * 1.4) * 0.07); // 빠를수록 들리고 펄럭인다
        for (const [p, q] of legs) { // 다리를 뚫지 않는다
          const ex = q[0] - p[0], ey = q[1] - p[1], eu = q[2] - p[2], k = clamp(((c.x - p[0]) * ex + (c.y - p[1]) * ey + (c.u - p[2]) * eu) / (ex * ex + ey * ey + eu * eu || 1), 0, 1);
          const qx = c.x - p[0] - ex * k, qy = c.y - p[1] - ey * k, l = Math.hypot(qx, qy), near = Math.abs(c.u - p[2] - eu * k) < 4 && l < 4.4;
          if (near) { const m = l || 1; c.x += (qx / m) * (4.4 - l) * 0.6; c.y += (qy / m) * (4.4 - l) * 0.6; }
        }
        const ex = c.x - up.x, ey = c.y - up.y, eu = c.u - up.u, l = Math.hypot(ex, ey, eu) || 1, k = l > LINK ? LINK / l : l < 3.6 ? 3.6 / l : 1;
        c.x = up.x + ex * k; c.y = up.y + ey * k; c.u = Math.max(ground, up.u + eu * k);
        up = c;
      }
    }
    for (let j = 1; j < NODES; j++) for (let i = 1; i < STRANDS; i++) { // 옆 가닥과 벌어지지 않게 당긴다
      const a1 = cloth[(i - 1) * NODES + j], b = cloth[i * NODES + j], ex = b.x - a1.x, ey = b.y - a1.y, eu = b.u - a1.u, l = Math.hypot(ex, ey, eu), max = 3.4 + j * 1.7;
      if (l > max) { const k = ((l - max) / l) * 0.5; a1.x += ex * k; a1.y += ey * k; a1.u += eu * k; b.x -= ex * k; b.y -= ey * k; b.u -= eu * k; }
    }
  }

  /* ---------- 부위 붙이기 ---------- */
  // 지금 붙이는 부위에 도트 하나. 바깥 검은 선은 이미 찍힌 도트를 덮지 않는다
  plot(x, y, c) {
    if (x < 0 || y < 0 || x >= RIG.w || y >= RIG.h) return;
    const i = y * RIG.w + x, o = this.lay[i]; if (!o) this.list[this.count++] = i; else if (c >= EDGE && o < EDGE) return; else if (c > FILL && o <= FILL) return;
    this.lay[i] = c;
  }
  // 원래 도트 그대로 옮겨 찍는다. slide(y): 화면의 그 줄을 옆으로 더 미는 도트 수, top: 이 줄보다 위는 찍지 않는다
  stamp(p, dx, dy, slide = null, top = -1e9) {
    for (let y = 0, i = 0; y < p.h; y++) {
      const Y = p.y + y + dy, s = slide ? Math.round(slide(Y)) : 0;
      for (let x = 0; x < p.w; x++, i++) if (p.raw[i] && Y >= top) this.plot(p.x + x + dx + s, Y, p.raw[i]);
    }
  }
  // 축 at 을 화면의 to 에 놓고 turn 만큼 돌려 찍는다. 조금만 도는 것은 원래 도트 그대로 둔다
  spin(p, at, to, turn, thin = false) {
    const step = ((Math.round((turn / TAU) * SPIN) % SPIN) + SPIN) % SPIN;
    if (!step) { this.stamp(p, Math.round(to[0] - at[0]), Math.round(to[1] - at[1])); return false; }
    this.stamp(turnDots(p, at, step, thin), Math.floor(to[0]), Math.floor(to[1])); return true;
  }
  /* 찍어 둔 부위를 합친다. moved 면 바깥에 검은 선을 새로 두르고, cross 면 다른 부위 위에도 두른다.
     keep: 채운 도트가 덮지 않을 부위. joints: [[x, y, r], …] 다른 부위와 이어지는 자리. 여기에는 선을 긋지 않는다 */
  merge(id, moved, cross, joints = [], keep = []) {
    const { px, own, soft, lay, list, count, colors, line } = this, W = RIG.w, H = RIG.h;
    for (let k = 0; k < count; k++) {
      const i = list[k], c = lay[i], s = c > EDGE + FILL || (c > FILL && c <= EDGE);
      if (s && own[i] && !soft[i] && keep.includes(own[i])) continue;
      px[i] = colors[c % 50 || 50]; own[i] = id; soft[i] = s ? 1 : 0;
    }
    if (moved) for (let k = 0; k < count; k++) {
      const i = list[k]; if (lay[i] >= EDGE) continue; const x = i % W, y = (i / W) | 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + a, Y = y + b, j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || lay[j]) continue;
        if (own[j] && own[j] !== 255 && (!cross || own[j] === 1)) continue;
        if (joints.some(([p, q, r]) => (X - p) ** 2 + (Y - q) ** 2 < r * r)) continue;
        px[j] = line; own[j] = own[j] && own[j] !== 255 ? own[j] : 255; soft[j] = 1;
      }
    }
    for (let k = 0; k < count; k++) lay[list[k]] = 0; this.count = 0;
  }
  // 각도에 맞는 그림의 번호. 경계에서 두 그림을 오가지 않도록 지금 그림을 조금 더 붙든다
  pick(turn, now) { const q = (((turn / TAU) * 8) % 8 + 8) % 8; let d = Math.abs(q - now); d = Math.min(d, 8 - d); return d < 0.58 ? now : Math.round(q) & 7; }

  render() {
    const { J, cloth, pose: p } = this, deg = Math.PI / 180;
    this.px.fill(0); this.own.fill(0); this.soft.fill(0); this.count = 0;
    const n = (this.view = this.pick(J.yaw + p[CH.cy] * 0.3 * deg, this.view)), f = (this.face = this.pick(J.yaw + (p[CH.hy] + p[CH.cy] * 0.3) * deg, this.face)), V = Rig.views[n], O = V.rest.J, ox = Math.round(RIG.ox - V.foot[0]), oy = Math.round(RIG.oy - V.foot[1]);
    const flat = (q) => [q[0], q[1] * TILT - q[2]], less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], soft = (v, max) => max * Math.tanh(v / max), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    // 자세가 원래 서 있는 그림에서 화면으로 얼마나 움직였는가. a 에서 본 b
    const moved = (a, b, c, d) => { const u = flat(less(a, b)), v = flat(less(c, d)); return [u[0] - v[0], u[1] - v[1]]; };
    const turned = (now, was, least) => { const u = flat(now), v = flat(was), l = Math.hypot(...u) || 0.01, m = Math.hypot(...v) || 0.01, k = Math.max(0, least - l) / m; return wrap(Math.atan2(u[1] + v[1] * k, u[0] + v[0] * k) - Math.atan2(v[1], v[0])); };
    const swing = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    // 몸통. 골반에서 목까지 줄마다 조금씩 밀어 기울기를 나타낸다
    const zero = [0, 0, 0], hipD = moved(J.hip, zero, O.hip, zero), chestD = moved(J.chest, J.hip, O.chest, O.hip), headD = moved(J.head, J.chest, O.head, O.chest);
    const hx = soft(hipD[0], 14), hy = Math.round(hipD[1] > 0 ? soft(hipD[1], 9) : hipD[1]), cy = Math.round(soft(chestD[1], chestD[1] > 0 ? 4 : 1.5)), lean = soft(chestD[0] + headD[0], 8), by = hy + cy;
    const waist = V.spine[0][1] + oy + by, collar = V.neck[1] + oy + by, tilt = (y) => hx + lean * clamp((waist - y) / (waist - collar), -0.2, 1.1);
    const torso = () => { this.stamp(V.torso, ox, oy + by, tilt); this.merge(4, true, true, [[V.spine[0][0] + ox + hx, waist, 8.5]], [2, 3, 5]); };
    // 코트 자락
    const node = (list, turn, j) => { const s = clamp((turn - 52) / 32, 0, STRANDS - 1), i = Math.min(STRANDS - 2, s | 0), t = s - i, k = Math.min(NODES - 2, j | 0), m = j - k, at = (a, b) => { const q = list[a * NODES + b]; return q.length ? q : [q.x, q.y, q.u]; }, A = at(i, k), B = at(i + 1, k), C = at(i, k + 1), D = at(i + 1, k + 1); return A.map((v, e) => (v * (1 - t) + B[e] * t) * (1 - m) + (C[e] * (1 - t) + D[e] * t) * m); };
    const tail = (t) => { // 허리에 붙은 채 끝으로 갈수록 더 밀린다. 길이와 무늬는 원래 그대로다
      const [a, b] = t.at, end = clamp(((b[1] - V.spine[0][1]) / 14) * 3, 1, 2.99), y0 = a[1] + oy + by, long = b[1] - a[1], move = moved(node(cloth, t.turn, end), node(cloth, t.turn, 0), node(V.rest.cloth, t.turn, end), node(V.rest.cloth, t.turn, 0));
      const d = soft(move[0], t.over ? 6 : 9), up = t.over ? 0 : Math.round(soft(Math.min(0, move[1]), 3));
      this.stamp(t, ox, oy + by + up, (y) => { const k = clamp((y - y0) / long, 0, 1.15); return tilt(y) + d * k * (0.45 + 0.55 * k); }, t.over ? undefined : y0 - 4);
      this.merge(5, Math.abs(d) > 1.5, true, [[a[0] + ox + hx, y0, 4.5]], [2, 3, 4, 5]);
    };
    // 팔과 칼. 앞뒤를 먼저 가린다
    const arms = ['R', 'L'].map((k) => {
      const A = J[k], B = O[k], at = V.at[k], src = V.at[k + 'src'] || at, bs = V.at[k + 'Bsrc'] || V.at[k + 'B'], s = moved(A.sh, J.chest, B.sh, O.chest), sh = [at[0][0] + ox + tilt(at[0][1] + oy + by) + soft(s[0], 3), at[0][1] + oy + by + soft(s[1], 2)];
      const turn = turned(less(A.wr, A.sh), less(B.wr, B.sh), 6), arm = flat(less(A.wr, A.sh)), l = Math.hypot(...arm) || 1, near = Math.max(0, 0.55 - Math.hypot(...flat(A.bd)));
      const dir = flat(A.bd), was = flat(B.bd), side = Math.sign(at[0][0] - V.spine[1][0]) || 1, sword = (A.wr[1] + A.tip[1]) / 2 - J.chest[1] > -1.6; let edge = wrap(Math.atan2(dir[1] + (arm[1] / l) * near, dir[0] + (arm[0] / l) * near) - Math.atan2(was[1], was[0]));
      if (!sword && edge * side > 0.15 && edge * side < 1.4) edge = side * (0.15 + Math.max(0, edge * side - 0.9) * 2.5); // 뒤쪽 칼이 다리 사이로 삐져나오지 않게 한다
      const hold = V.at[k + 'src'] ? bs[0] : V.at[k + 'B'][0], hand = swing([src[2][0] - src[0][0], src[2][1] - src[0][1]], turn), g = [hold[0] - src[2][0], hold[1] - src[2][1]], g1 = swing(g, turn), g2 = swing(g, edge), bent = Math.min(1.2, Math.abs(turn) + Math.abs(edge)) + Math.min(1, Math.abs(wrap(edge - turn))) * 1.2, tip = Math.atan2(was[1], was[0]) + edge; // 손목이 꺾이면 손과 칼 사이가 뜨지 않게 당긴다
      const grip = [sh[0] + hand[0] + (g1[0] + g2[0]) / 2 - Math.cos(tip) * bent, sh[1] + hand[1] + (g1[1] + g2[1]) / 2 - Math.sin(tip) * bent];
      return { k, src, bs, sh, turn, grip, edge, hidden: Math.abs(turn) < 0.3, front: (A.el[1] + A.wr[1]) / 2 - J.chest[1] > -1.6, sword, high: A.wr[2] > J.chest[2] + 4 && A.wr[1] > J.chest[1] + 1 };
    });
    const sword = (a) => { if (V.at[a.k + 'Bsrc'] && a.hidden) return; this.spin(V.blade[a.k], a.bs[0], a.grip, a.edge, true); this.merge(a.k === 'R' ? 8 : 9, false); };
    const arm = (a) => { if (V.at[a.k + 'src'] && a.hidden) return; const m = this.spin(V.arm[a.k], a.src[0], a.sh, a.turn); this.merge(a.k === 'R' ? 6 : 7, false, false, m ? [[...a.sh, 4.2]] : [], m ? [4] : [1, 2, 3, 4, 5]); };
    // 다리. 원래 다리를 발의 자리로 옮기고 골반까지 줄마다 밀어 잇는다. 몸이 낮아지면 허벅지가 몸통 뒤로 들어간다
    const leg = (k) => {
      const A = J[k === 'r' ? 'R' : 'L'], B = O[k === 'r' ? 'R' : 'L'], at = V.at[k], a = moved(A.an, zero, B.an, zero), kn = moved(A.kn, zero, B.kn, zero), h = moved(A.hj, J.hip, B.hj, O.hip);
      const ay = Math.round(clamp(a[1] > 0 ? soft(a[1], 2) : a[1], hy - 12, hy + 2)), y0 = at[0][1] + oy + by, y2 = at[2][1] + oy + ay, y1 = (y0 + y2) / 2, x0 = hx + soft(h[0], 2), reach = Math.max(4, y2 - y0) * 0.72, x2 = x0 + reach * Math.tanh((a[0] - x0) / reach), x1 = (x0 + x2) / 2 + clamp(kn[0] - (x0 + x2) / 2, -3, 3);
      const slide = (y) => (y <= y1 ? lerp(x0, x1, clamp((y - y0) / Math.max(1, y1 - y0), 0, 1)) : lerp(x1, x2, clamp((y - y1) / Math.max(1, y2 - y1), 0, 1)));
      this.stamp(V.leg[k], ox, oy + ay, slide, y0 - 3); const r = this.spin(V.boot[k], at[2], [at[2][0] + ox + Math.round(x2), at[2][1] + oy + ay], p[CH[k + 't']] * deg * Math.cos(J.yaw) * 0.55);
      const far = Math.hypot(...a) > 1.5; this.merge(k === 'r' ? 2 : 3, far || r, far, [[at[0][0] + ox + x0, y0, 5]], far ? [] : [2, 3, 5]);
    };
    for (const a of arms) if (!a.sword) sword(a);
    for (const a of arms) if (!a.front) arm(a);
    for (const t of V.tails) if (!t.over) tail(t);
    for (const k of J.R.an[1] + J.R.kn[1] < J.L.an[1] + J.L.kn[1] ? ['r', 'l'] : ['l', 'r']) leg(k);
    torso();
    for (const t of V.tails) if (t.over) tail(t);
    for (const a of arms) if (a.sword && !a.high) sword(a);
    for (const a of arms) if (a.front && !a.high) arm(a);
    // 머리는 언제나 원래 그림 그대로다. 자리만 옮긴다
    const F = Rig.views[f]; this.stamp(F.head, Math.round(V.neck[0] + ox + hx + lean - F.neck[0]), Math.round(V.neck[1] + oy + by + soft(headD[1], 2) - F.neck[1])); this.merge(1, false);
    for (const a of arms) if (a.sword && a.high) sword(a);
    for (const a of arms) if (a.front && a.high) arm(a);
    if (this.rim) { const { own, px } = this, W = RIG.w, out = []; for (let i = W; i < own.length - W; i++) if (!own[i] && (own[i - 1] || own[i + 1] || own[i - W] || own[i + W])) out.push(i); for (const i of out) px[i] = this.rim; }
    this.dirty = false;
  }

  canvas() {
    if (!this.c) { [this.c, this.g] = makeCanvas(RIG.w, RIG.h); this.img = this.g.createImageData(RIG.w, RIG.h); this.data = new Uint32Array(this.img.data.buffer); }
    if (this.dirty) { this.render(); this.data.set(this.px); this.g.putImageData(this.img, 0, 0); }
    return this.c;
  }
  // (x, y)는 화면에서 발밑 자리
  draw(g, x, y, color) {
    const c = this.canvas(); g.drawImage(color ? this.solid(color) : c, Math.round(x) - RIG.ox, Math.round(y) - RIG.oy);
  }
  // 한 색으로 채운 모습. 맞았을 때의 번쩍임과 잔상에 쓴다
  solid(color, to) {
    const src = this.canvas(), [c, g] = to || (this.mono ??= makeCanvas(RIG.w, RIG.h));
    g.globalCompositeOperation = 'copy'; g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, RIG.w, RIG.h);
    return c;
  }
}
