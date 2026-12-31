'use strict';
/* 관절이 있는 도트 캐릭터.
   몸은 관절 자세(POSE)를 받아 도트 하나씩 찍고, 머리는 모션 시트에서 떼어 낸 방향별 그림(js/heads.js)을 얹는다.
   모든 동작이 같은 몸, 같은 머리, 같은 도트 크기를 쓰므로 동작이 바뀌어도 크기가 달라지지 않는다.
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
const BONE = { spine: 11.5, neck: 6.5, shoulder: 7.6, hip: 3.6, arm: 9, leg: 10.6, foot: 5.5, blade: 17 };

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

/* 색. 시트의 옷, 장식, 칼에서 뽑았다. 어두운 색부터 밝은 색 */
const SKINS = {
  noir: {
    line: '#060508', cloth: ['#141116', '#1f1b22', '#2a252d', '#38323c'], coat: ['#151217', '#1e1a20', '#272229', '#302b33'], legs: ['#131115', '#1e1c21', '#29262c', '#36333a'], vest: ['#0b090e', '#121016', '#1b1720', '#241e29'],
    lining: ['#3c0716', '#5e0a24', '#820e32', '#a41c44'], trim: ['#8d86a0', '#cfc8dc', '#ffffff'], glove: ['#100d14', '#1c1822', '#2b2633', '#3d3747'], blade: ['#c9b4cd', '#ecdcee', '#ffffff'], guard: ['#6e0a28', '#b01c3c', '#dc4a62'],
  },
  shade: {
    line: '#e0385c', cloth: ['#1c0812', '#2a0c1a', '#3a1022', '#4a162c'], coat: ['#200914', '#310e1e', '#421328', '#541a33'], legs: ['#1c0812', '#280c19', '#360f20', '#451428'], vest: ['#12050b', '#1a0810', '#240b17', '#2e0f1e'],
    lining: ['#6e0a28', '#8f1536', '#b01c3c', '#dc2a50'], trim: ['#8f1536', '#dc2a50', '#ff8c7a'], glove: ['#16060e', '#240a16', '#330e1f', '#43132a'], blade: ['#dc2a50', '#ff8c7a', '#ffe3e6'], guard: ['#6e0a28', '#b01c3c', '#ff6a6a'],
  },
};
const packed = (hex, a = 255) => { const n = parseInt(hex.slice(1), 16); return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
const HEAD_SIDE = ['S', 'D', 'F', 'D', 'S', 'U', 'B', 'U']; // 0도(오른쪽)부터 45도씩 시계 방향. 왼쪽을 볼 때는 좌우로 뒤집는다

// 머리를 기울여도 도트가 깨지지 않도록 네 배로 부드럽게 키워 두고 거기서 다시 찍는다.
function grown(head) {
  const { w, h, px } = head, at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : parseInt(px.substr((y * w + x) * 2, 2), 36));
  let W = w, H = h, cur = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cur[y * w + x] = at(x, y);
  for (let k = 0; k < 2; k++) {
    const src = cur, sw = W, sh = H, get = (x, y) => (x < 0 || y < 0 || x >= sw || y >= sh ? 0 : src[y * sw + x]);
    W *= 2; H *= 2; cur = new Uint8Array(W * H);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const p = get(x, y), a = get(x, y - 1), b = get(x + 1, y), c = get(x - 1, y), d = get(x, y + 1), i = y * 2 * W + x * 2;
      cur[i] = c === a && c !== d && a !== b ? a : p; cur[i + 1] = a === b && a !== c && b !== d ? b : p;
      cur[i + W] = d === c && d !== b && c !== a ? c : p; cur[i + W + 1] = b === d && b !== a && d !== c ? d : p;
    }
  }
  return { ...head, px: cur, raw: Uint8Array.from({ length: w * h }, (_, i) => at(i % w, (i / w) | 0)), W, H };
}

const RIG = { w: 150, h: 140, ox: 75, oy: 104 }; // 그리는 칸의 크기와 그 안에서 발밑이 놓이는 자리
const TILT = 0.5; // 몸을 내려다보는 비율. 바닥(DEPTH)보다 덜 눕혀야 앞뒤로 뻗은 팔다리가 길어 보이지 않는다
const STRANDS = 9, NODES = 4, LINK = 6.1; // 코트 자락: 허리를 두르는 가닥 수, 가닥의 마디 수, 마디 길이

class Rig {
  static heads = null;
  constructor(skin = 'noir') {
    if (!Rig.heads) { Rig.heads = {}; for (const f of ['F', 'D', 'S', 'U', 'B']) Rig.heads[f] = grown(HEADS[f]); }
    const n = RIG.w * RIG.h;
    this.px = new Uint32Array(n); this.z = new Float32Array(n); this.id = new Uint8Array(n);
    this.skin = {}; for (const [k, v] of Object.entries(SKINS[skin])) this.skin[k] = Array.isArray(v) ? v.map((c) => packed(c)) : packed(v);
    const dim = (c) => { const n = parseInt(c.slice(1), 16); return (n >> 16) + ((n >> 8) & 255) + (n & 255) < 42; }; // 머리의 검은 선도 몸과 같은 색으로
    this.headColors = HEADS.colors.map((c) => (c === 'transparent' ? 0 : dim(c) ? packed(SKINS.noir.line) : packed(skin === 'shade' ? Rig.dye(c) : c)));
    this.pose = Float32Array.from(STAND); this.goal = Float32Array.from(STAND); this.off = new Float32Array(CHANNELS.length);
    this.key = null; this.offT = 1; this.offDur = 0.1; this.yaw = 0;
    this.cloth = Array.from({ length: STRANDS * NODES }, () => ({ x: 0, y: 0, u: 0, px: 0, py: 0, pu: 0 })); this.at = null;
  }
  static dye(hex) { const n = parseInt(hex.slice(1), 16), v = ((n >> 16) * 0.4 + ((n >> 8) & 255) * 0.4 + (n & 255) * 0.2) / 255, h = (a) => Math.min(255, Math.round(a)).toString(16).padStart(2, '0'); return '#' + h(28 + v * 230) + h(8 + v * v * 170) + h(18 + v * v * 170); }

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

  /* ---------- 도트 찍기 ---------- */
  cap(a, b, ra, rb, tones, id, bias = 0) { // 굵기가 변하는 원통. 왼쪽 위에서 빛이 온다
    const { w, h, ox, oy } = RIG, { px, z } = this, ax = ox + a[0], ay = oy + a[1] * TILT - a[2], bx = ox + b[0], by = oy + b[1] * TILT - b[2];
    const ad = a[1] * 0.75 + a[2] * 0.3 + bias, bd = b[1] * 0.75 + b[2] * 0.3 + bias, ex = bx - ax, ey = by - ay, ll = ex * ex + ey * ey || 1e-6, r = Math.max(ra, rb);
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + r)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = clamp(((x + 0.5 - ax) * ex + (y + 0.5 - ay) * ey) / ll, 0, 1), dx = x + 0.5 - ax - ex * t, dy = y + 0.5 - ay - ey * t, R = ra + (rb - ra) * t, q = R * R - dx * dx - dy * dy;
      if (q < 0) continue;
      const dz = Math.sqrt(q), d = ad + (bd - ad) * t + dz, i = y * w + x;
      if (d <= z[i]) continue;
      const l = (-0.5 * dx - 0.6 * dy + 0.55 * dz) / R;
      z[i] = d; this.id[i] = id; px[i] = tones[l > 0.8 ? 3 : l > 0.42 ? 2 : l > -0.12 ? 1 : 0];
    }
  }
  dot(x, y, d, c, id) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= RIG.w || y >= RIG.h) return;
    const i = y * RIG.w + x; if (d < this.z[i]) return;
    this.z[i] = d; this.px[i] = c; if (id) this.id[i] = id;
  }
  // 한 도트 굵기의 선. 옷의 장식에 쓴다. bias 만큼 앞에 있는 것으로 보고 가려지는지를 가린다
  line(a, b, color, bias = 1.5, id = 0, wide = 0) {
    const { ox, oy } = RIG, ax = ox + a[0], ay = oy + a[1] * TILT - a[2], bx = ox + b[0], by = oy + b[1] * TILT - b[2], n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))) || 1;
    const ad = a[1] * 0.75 + a[2] * 0.3 + bias, bd = b[1] * 0.75 + b[2] * 0.3 + bias, steep = Math.abs(by - ay) > Math.abs(bx - ax);
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, d = ad + (bd - ad) * t, c = typeof color === 'function' ? color(t) : color;
      if (!c) continue;
      this.dot(x, y, d, c, id); if (wide) this.dot(steep ? x + 1 : x, steep ? y : y + 1, d, c, id);
    }
  }
  tri(a, b, c, front, back, id) {
    const { w, h, ox, oy } = RIG, P = [a, b, c].map((q) => [ox + q.x, oy + q.y * TILT - q.u, q.y * 0.75 + q.u * 0.3]);
    const area = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0]);
    if (Math.abs(area) < 0.05) return;
    // 면이 향한 쪽에 따라 밝기를 정한다
    const nx = (b.y - a.y) * (c.u - a.u) - (b.u - a.u) * (c.y - a.y), nu = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), ny = (b.u - a.u) * (c.x - a.x) - (b.x - a.x) * (c.u - a.u), m = Math.hypot(nx, ny, nu) || 1;
    const out = area > 0, s = out ? 1 : -1, tones = out ? front : back, l = ((-0.55 * nx + 0.5 * ny + 0.6 * nu) / m) * s, tone = tones[l > 0.72 ? 3 : l > 0.3 ? 2 : l > -0.25 ? 1 : 0];
    const x0 = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0]))), x1 = Math.min(w - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0]))), y0 = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + 0.5, Y = y + 0.5;
      const w0 = ((P[1][0] - X) * (P[2][1] - Y) - (P[1][1] - Y) * (P[2][0] - X)) / area, w1 = ((P[2][0] - X) * (P[0][1] - Y) - (P[2][1] - Y) * (P[0][0] - X)) / area, w2 = 1 - w0 - w1;
      if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue;
      const d = P[0][2] * w0 + P[1][2] * w1 + P[2][2] * w2, i = y * w + x;
      if (d <= this.z[i]) continue;
      this.z[i] = d; this.px[i] = tone; this.id[i] = id;
    }
  }
  head(J) {
    const p = this.pose, turn = J.yaw + ((p[CH.hy] + p[CH.cy] * 0.25) * Math.PI) / 180, n = ((Math.round((turn / TAU) * 8) % 8) + 8) % 8, H = Rig.heads[HEAD_SIDE[n]], flip = n === 3 || n === 4 || n === 5;
    // 화면에서 보이는 만큼만 기울인다
    const lean = ((p[CH.lean] * 0.55 + p[CH.tilt]) * Math.PI) / 180, roll = ((p[CH.roll] * 0.6) * Math.PI) / 180, tip = Math.cos(J.yaw) * lean - Math.sin(J.yaw) * roll;
    const ang = Math.round(tip / 0.12) * 0.12; // 7도 단위로만 기울여서 머리 도트가 자잘하게 떨리지 않는다
    const { w, h, ox, oy } = RIG, cx = Math.round(ox + J.head[0]), cy = Math.round(oy + J.head[1] * TILT - J.head[2] + Math.abs(Math.sin(J.yaw)) * lean * 5), d = J.head[1] * 0.75 + J.head[2] * 0.3 + 7;
    const c = Math.cos(ang), s = Math.sin(ang), R = 34, w0 = H.w;
    for (let y = Math.max(0, cy - R); y < Math.min(h, cy + R); y++) for (let x = Math.max(0, cx - R); x < Math.min(w, cx + R); x++) {
      const ux = x + 0.5 - cx, uy = y + 0.5 - cy;
      let sx = ux * c + uy * s; const sy = -ux * s + uy * c; if (flip) sx = -sx;
      const gx = Math.floor((sx + H.ax) * 4), gy = Math.floor((sy + H.ay) * 4);
      if (gx < 0 || gy < 0 || gx >= H.W || gy >= H.H) continue;
      const k = ang ? H.px[gy * H.W + gx] : H.raw[(gy >> 2) * w0 + (gx >> 2)], i = y * w + x; if (!k || d < this.z[i]) continue;
      this.z[i] = d; this.px[i] = this.headColors[k]; this.id[i] = 1;
    }
  }
  weapon(A, id) {
    const S = this.skin, { wr, bd } = A, q = (l) => [wr[0] + bd[0] * l, wr[1] + bd[1] * l, wr[2] + bd[2] * l];
    this.line(q(-3), q(1), S.glove[3], 2.4, id);
    this.line(q(1), q(5), (t) => S.guard[t < 0.5 ? 1 : 2], 2.6, id, 1);
    this.line(q(4), q(BONE.blade - 5), (t) => S.blade[t < 0.3 ? 0 : 1], 2.6, id, 1);
    this.line(q(3), q(BONE.blade), S.blade[2], 2.7, id);
  }

  render() {
    const S = this.skin, { J, cloth, px, z, id } = this, { w, h } = RIG;
    px.fill(0); z.fill(-1e9); id.fill(0);
    const at = (q, f, s, u) => { const v = J.che(f, s, u); return [q[0] + v[0], q[1] + v[1], q[2] + v[2]]; }, mid = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    // 다리
    for (const [A, n] of [[J.R, 2], [J.L, 3]]) {
      this.cap(A.hj, A.kn, 4.1, 3.4, S.legs, n); this.cap(A.kn, A.an, 3.4, 2.7, S.legs, n); this.cap(A.an, A.toe, 2.7, 2.2, S.glove, n);
    }
    // 몸통. 두 기둥이라 몸을 돌리면 너비가 저절로 달라진다
    const low = (k) => { const v = J.pel(0, k * 2.8, 0.6); return [J.hip[0] + v[0], J.hip[1] + v[1], J.hip[2] + v[2]]; };
    for (const k of [-1, 1]) { this.cap(at(J.chest, 0, k * 4.2, -0.5), low(k), 4.4, 3.9, S.cloth, 4); }
    this.cap(at(J.chest, 1.4, 0, -0.5), mid(J.hip, J.chest, 0.1), 4.2, 3.6, S.vest, 4, 0.6);
    this.cap(J.chest, mid(J.chest, J.head, 0.9), 3.6, 3.4, S.vest, 4);
    // 코트 자락. 바깥은 검고 안감은 붉다
    const c = (i, j) => cloth[i * NODES + j];
    for (let i = 1; i < STRANDS; i++) for (let j = 1; j < NODES; j++) {
      this.tri(c(i - 1, j - 1), c(i, j - 1), c(i, j), S.lining, S.coat, 5); this.tri(c(i - 1, j - 1), c(i, j), c(i - 1, j), S.lining, S.coat, 5);
    }
    const v = (q) => [q.x, q.y, q.u];
    for (const i of [0, STRANDS - 1]) for (let j = 1; j < NODES; j++) this.line(v(c(i, j - 1)), v(c(i, j)), S.trim[j === 1 ? 2 : j === 2 ? 1 : 0], 1);
    const under = (q) => [q.x, q.y, q.u - 1.2]; // 자락 끝에 붉은 안감이 비친다
    for (const i of [1, 2, STRANDS - 2, STRANDS - 1]) this.line(under(c(i - 1, 3)), under(c(i, 3)), S.lining[i % 7 === 1 ? 2 : 1], -0.5, 5, 1);
    const m = STRANDS >> 1; this.line(v(c(m, 1)).map((q, k) => (q + v(c(m, 2))[k]) / 2), v(c(m, 3)), S.line, 0.8); // 뒤트임
    // 옷깃, 어깨, 허리띠의 은색 장식
    const chest = J.chest, belt = (f, s) => { const q = J.pel(f, s, 2.2); return [J.hip[0] + q[0] + J.spine[0] * 2, J.hip[1] + q[1] + J.spine[1] * 2, J.hip[2] + q[2]]; };
    for (const k of [-1, 1]) {
      const a = at(chest, 1, k * 7.4, 4), b = at(chest, 4.6, k * 4.4, 1.6), d = at(chest, 5, k * 3, -4);
      this.line(a, b, S.trim[1], 1.4, 0, 1); this.line(at(chest, 1.6, k * 6.6, 4), b, S.trim[2], 1.6); this.line(b, d, S.trim[1], 1.4); this.line(at(chest, 4.8, k * 2.2, 0.6), at(chest, 5, k * 1.8, -5), S.line, 1.2);
      this.line(at(chest, -3.4, k * 5, 4), at(chest, -1, k * 8.4, 2.4), S.trim[1], 1.4, 0, 1); this.line(at(chest, -3.4, k * 6, 4.6), at(chest, 0.4, k * 8.4, 3.4), S.trim[2], 1.5);
    }
    this.line(belt(4.6, -2.4), belt(4.6, 2.4), S.trim[2], 1.6, 0, 1);
    for (let k = 0; k < 10; k++) { const t0 = (70 + k * 22) * (Math.PI / 180), t1 = t0 + 22 * (Math.PI / 180); this.line(belt(Math.cos(t0) * 4.8, Math.sin(t0) * 6.6), belt(Math.cos(t1) * 4.8, Math.sin(t1) * 6.6), S.vest[0], 1.2); }
    // 팔과 칼
    for (const [A, n] of [[J.R, 6], [J.L, 7]]) {
      this.cap(A.sh, A.el, 3.5, 2.9, S.cloth, n); this.cap(A.el, A.wr, 2.9, 2.3, S.cloth, n);
      this.cap(A.wr, A.wr, 2.4, 2.4, S.glove, n, 0.4);
      const cuff = mid(A.el, A.wr, 0.72); const ring = J.body(0, n === 6 ? 2 : -2, 0); this.line([cuff[0] - ring[0], cuff[1] - ring[1], cuff[2]], [cuff[0] + ring[0], cuff[1] + ring[1], cuff[2]], S.trim[1], 2.6);
      this.weapon(A, n + 2);
    }
    this.head(J);
    // 부위가 겹치는 곳의 뒤쪽에 검은 선, 바깥에 테두리 한 줄
    const { line } = S, out = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, me = id[i];
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const j = Y * w + X, him = id[j];
        if (!him) continue;
        if (!me) { out.push(i, line); break; }
        if (him !== me && me !== 1 && him !== 1 && z[j] - z[i] > 1.1 && !(me > 7)) { out.push(i, line); break; }
      }
    }
    for (let k = 0; k < out.length; k += 2) px[out[k]] = out[k + 1];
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
