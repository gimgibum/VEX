'use strict';
/* 움직이는 도트 캐릭터.
   여덟 방향 그림(js/body.js)을 머리, 몸통, 팔, 칼, 다리, 코트 자락으로 나눠 두고, 관절 자세(js/moves.js)에 맞춰 옮기고 돌려 한 장으로 합친다.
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
   기울여도 도트가 깨지지 않도록 네 배로 부드럽게 키워 두고(big) 거기서 다시 찍는다. 기울이지 않을 때는 원래 도트(raw)를 그대로 쓴다. */
const FILL = 50, EDGE = 100;
function grown({ x, y, w, h, px }, keepEdge) {
  const raw = Uint8Array.from({ length: w * h }, (_, i) => parseInt(px.substr(i * 2, 2), 36));
  let W = w, H = h, cur = raw.map((c) => (c < EDGE || keepEdge ? c : c > EDGE + FILL ? BODY.cloth + FILL : 0));
  for (let k = 0; k < 2; k++) {
    const src = cur, sw = W, sh = H, get = (a, b) => (a < 0 || b < 0 || a >= sw || b >= sh ? 0 : src[b * sw + a]);
    W *= 2; H *= 2; cur = new Uint8Array(W * H);
    for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) {
      const p = get(a, b), n = get(a, b - 1), e = get(a + 1, b), q = get(a - 1, b), s = get(a, b + 1), i = b * 2 * W + a * 2;
      cur[i] = q === n && q !== s && n !== e ? n : p; cur[i + 1] = n === e && n !== q && e !== s ? e : p;
      cur[i + W] = s === q && s !== e && q !== n ? q : p; cur[i + W + 1] = e === s && e !== n && s !== q ? s : p;
    }
  }
  return { x, y, w, h, raw, big: cur, W, H };
}

const RIG = { w: 150, h: 140, ox: 75, oy: 104 }; // 그리는 칸의 크기와 그 안에서 발밑이 놓이는 자리
const TILT = 0.5; // 몸을 내려다보는 비율. 바닥(DEPTH)보다 덜 눕혀야 앞뒤로 뻗은 팔다리가 길어 보이지 않는다
const STRANDS = 9, NODES = 4, LINK = 6.1; // 코트 자락: 허리를 두르는 가닥 수, 가닥의 마디 수, 마디 길이

class Rig {
  static views = null;
  static load() { // 방향마다 부위 그림과, 서 있을 때의 관절 자리
    Rig.views = BODY.views.map((v) => ({
      ...v, head: grown(v.head, true), torso: grown(v.torso), arm: { R: v.arm.R.map((p) => grown(p)), L: v.arm.L.map((p) => grown(p)) }, blade: { R: grown(v.blade.R), L: grown(v.blade.L) },
      leg: { r: v.leg.r.map((p) => grown(p)), l: v.leg.l.map((p) => grown(p)) }, tails: v.tails.map((t) => ({ ...t, ...grown(t) })),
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
    this.line = packed(skin === 'shade' ? '#3c0a1a' : BODY.line); this.rim = skin === 'shade' ? packed('#e0385c') : 0;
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
  // 원래 도트 그대로 옮겨 찍는다
  stamp(p, dx, dy) { for (let y = 0, i = 0; y < p.h; y++) for (let x = 0; x < p.w; x++, i++) if (p.raw[i]) this.plot(p.x + x + dx, p.y + y + dy, p.raw[i]); }
  // 그림의 뼈 a-b 를 화면의 A-B 에 맞춘다. turn 을 주면 그 각도로 돌리기만 한다
  bone(p, a, b, A, B, turn = null) {
    const ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1, X = B[0] - A[0], Y = B[1] - A[1], L = Math.hypot(X, Y);
    let ang = turn ?? Math.atan2(Y, X) - Math.atan2(ey, ex); ang = Math.atan2(Math.sin(ang), Math.cos(ang));
    const k = turn === null ? clamp(L / l, 0.3, 1.3) : 1;
    if (Math.abs(ang) < 0.07 && Math.abs(k - 1) < 0.09) { const u = turn === null ? 0.5 : 0; this.stamp(p, Math.round(A[0] - a[0] + (B[0] - b[0] - A[0] + a[0]) * u), Math.round(A[1] - a[1] + (B[1] - b[1] - A[1] + a[1]) * u)); return false; }
    ang = Math.round(ang / 0.0873) * 0.0873; // 5도 단위로만 돌려서 도트가 자잘하게 떨리지 않는다
    const ox = a[0] + Math.round(A[0] - a[0]), oy = a[1] + Math.round(A[1] - a[1]), c = Math.cos(ang), s = Math.sin(ang), tx = ex / l, ty = ey / l, len = l * k;
    let r = 0; for (const [x, y] of [[p.x, p.y], [p.x + p.w, p.y], [p.x, p.y + p.h], [p.x + p.w, p.y + p.h]]) r = Math.max(r, Math.hypot(x - a[0], y - a[1])); r = Math.ceil(r * Math.max(1, k)) + 1;
    for (let y = Math.floor(oy - r); y <= oy + r; y++) for (let x = Math.floor(ox - r); x <= ox + r; x++) {
      const dx = x + 0.5 - ox, dy = y + 0.5 - oy, qx = dx * c + dy * s, qy = -dx * s + dy * c; let t = qx * tx + qy * ty; const n = -qx * ty + qy * tx;
      t = t < 0 ? t : t > len ? t - len + l : t / k; // 뼈의 길이만 줄이고 양 끝의 둥근 곳은 그대로 둔다
      const gx = Math.floor((a[0] + t * tx - n * ty - p.x) * 4), gy = Math.floor((a[1] + t * ty + n * tx - p.y) * 4);
      if (gx < 0 || gy < 0 || gx >= p.W || gy >= p.H) continue;
      const v = p.big[gy * p.W + gx]; if (v) this.plot(x, y, v);
    }
    return true;
  }
  // 띠를 휘게 한다. from, to: 마디의 자리 [[x, y], …]
  ribbon(p, from, to) {
    let wide = 0; const end = from.length - 1, [ax, ay] = from[0], ex = from[end][0] - ax, ey = from[end][1] - ay, l = Math.hypot(ex, ey), nx = -ey / l, ny = ex / l;
    for (const [x, y] of [[p.x, p.y], [p.x + p.w, p.y], [p.x, p.y + p.h], [p.x + p.w, p.y + p.h]]) wide = Math.max(wide, Math.abs((x - ax) * nx + (y - ay) * ny)); wide += 1;
    const side = to.map((_, i) => { const [a, b] = [to[Math.max(0, i - 1)], to[Math.min(end, i + 1)]], x = b[0] - a[0], y = b[1] - a[1], m = Math.hypot(x, y) || 1; return [-y / m, x / m]; });
    const row = (pts, dir, i, d) => [pts[i][0] + dir[0] * d, pts[i][1] + dir[1] * d], more = [[from[0][0] - (ex / l) * 4, from[0][1] - (ey / l) * 4], [from[end][0] + (ex / l) * 4, from[end][1] + (ey / l) * 4]];
    const F = [more[0], ...from, more[1]], T = [[to[0][0] + side[0][1] * -4, to[0][1] + side[0][0] * 4], ...to, [to[end][0] + side[end][1] * 4, to[end][1] - side[end][0] * 4]], S = [side[0], ...side, side[end]];
    for (let i = 0; i < F.length - 1; i++) {
      const q = [[F, [nx, ny], i, wide], [F, [nx, ny], i, -wide], [F, [nx, ny], i + 1, wide], [F, [nx, ny], i + 1, -wide]].map((v) => row(...v)), r = [[T, S[i], i, wide], [T, S[i], i, -wide], [T, S[i + 1], i + 1, wide], [T, S[i + 1], i + 1, -wide]].map((v) => row(...v));
      this.patch(p, [q[0], q[1], q[3]], [r[0], r[1], r[3]]); this.patch(p, [q[0], q[3], q[2]], [r[0], r[3], r[2]]);
    }
  }
  patch(p, f, t) {
    const [a, b, c] = t, area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(area) < 0.05) return;
    const x0 = Math.floor(Math.min(a[0], b[0], c[0])), x1 = Math.ceil(Math.max(a[0], b[0], c[0])), y0 = Math.floor(Math.min(a[1], b[1], c[1])), y1 = Math.ceil(Math.max(a[1], b[1], c[1]));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + 0.5, Y = y + 0.5, u = ((b[0] - X) * (c[1] - Y) - (b[1] - Y) * (c[0] - X)) / area, v = ((c[0] - X) * (a[1] - Y) - (c[1] - Y) * (a[0] - X)) / area, w = 1 - u - v; if (u < -0.001 || v < -0.001 || w < -0.001) continue;
      const gx = Math.floor((f[0][0] * u + f[1][0] * v + f[2][0] * w - p.x) * 4), gy = Math.floor((f[0][1] * u + f[1][1] * v + f[2][1] * w - p.y) * 4); if (gx < 0 || gy < 0 || gx >= p.W || gy >= p.H) continue;
      const q = p.big[gy * p.W + gx]; if (q) this.plot(x, y, q);
    }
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
    const n = (this.view = this.pick(J.yaw + p[CH.cy] * 0.6 * deg, this.view)), f = (this.face = this.pick(J.yaw + (p[CH.hy] + p[CH.cy] * 0.3) * deg, this.face)), V = Rig.views[n], rest = V.rest.J, ox = RIG.ox - V.foot[0], oy = RIG.oy - V.foot[1];
    const flat = (q) => [q[0], q[1] * TILT - q[2]], less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], plus = (a, b) => [a[0] + b[0], a[1] + b[1]];
    const put2 = (q) => [q[0] + ox, q[1] + oy], shift = (now, was) => flat(less(now, was));
    // 그림에서의 자리 + 자세가 움직인 만큼
    const add = (img, now, was) => put2(plus(img, shift(now, was)));
    // 뼈 하나. 쉬는 자세에 가까우면 그림의 뼈를 따르고, 멀어질수록 자세의 뼈를 따른다
    const limb = (from, a, b, now, was) => { const w = clamp(1 - Math.hypot(now[0] - was[0], now[1] - was[1], now[2] - was[2]) / (Math.hypot(...was) * 0.8), 0, 1), N = flat(now), R = flat(was); return [from[0] + N[0] + (b[0] - a[0] - R[0]) * w, from[1] + N[1] + (b[1] - a[1] - R[1]) * w]; };
    const hip = add(V.spine[0], J.hip, rest.hip), chest = add(V.spine[1], J.chest, rest.chest), neck = add(V.neck, J.head, rest.head);
    // 코트 자락
    const node = (list, turn, j) => { const s = clamp((turn - 52) / 32, 0, STRANDS - 1), i = Math.min(STRANDS - 2, s | 0), t = s - i, k = Math.min(NODES - 2, j | 0), m = j - k, at = (a, b) => { const q = list[a * NODES + b]; return q.length ? q : [q.x, q.y, q.u]; }, A = at(i, k), B = at(i + 1, k), C = at(i, k + 1), D = at(i + 1, k + 1); return A.map((v, e) => (v * (1 - t) + B[e] * t) * (1 - m) + (C[e] * (1 - t) + D[e] * t) * m); };
    const hang = shift(J.hip, rest.hip)[0], drag = n & 3 ? 0.25 : 0.8; // 옆모습에서는 뒤로 날리는 것이 더 잘 보이게 한다
    const tail = (t) => {
      const [a, b] = t.at, from = [0, 1, 2, 3].map((i) => [a[0] + ((b[0] - a[0]) * i) / 3, a[1] + ((b[1] - a[1]) * i) / 3]), top = V.spine[0][1] - 1, low = Math.max(b[1], top + 14);
      const move = from.map((q) => { const j = clamp(((q[1] - top) / (low - top)) * 3, 0, 2.99); const d = shift(node(cloth, t.turn, j), node(V.rest.cloth, t.turn, j)); d[0] += (d[0] - hang) * drag; return d; }), mean = [0, 1].map((k) => move.reduce((s, m) => s + m[k], 0) / 4);
      // 보는 쪽으로 펄럭일 때 그림이 짧게 눌리지 않도록 마디 길이를 지킨다
      const to = [plus(from[0], move[0])], long = Math.hypot(b[0] - a[0], b[1] - a[1]) / 3;
      for (let i = 1; i < 4; i++) { const q = plus(from[i], move[i]), o = plus(from[i - 1], move[i - 1]), x = q[0] - o[0] + (b[0] - a[0]) * 0.12, y = q[1] - o[1] + (b[1] - a[1]) * 0.12, l = Math.hypot(x, y) || 1, k = clamp(l, long * 0.86, long * 1.2) / l; to.push([to[i - 1][0] + x * k, to[i - 1][1] + y * k]); }
      const bent = move.some((m) => Math.hypot(m[0] - mean[0], m[1] - mean[1]) > 1.1);
      if (bent) this.ribbon(t, from, to.map(put2)); else this.stamp({ ...t, x: t.x }, Math.round(mean[0] + ox), Math.round(mean[1] + oy));
      this.merge(5, bent, true, [[...put2(plus(a, move[0])), 4.5]], [2, 3, 4, 5]);
    };
    // 그림 좌표를 화면 좌표로 옮긴 부위
    const seg = (part, a, b, A, B, turn) => this.bone({ ...part, x: part.x + ox, y: part.y + oy }, put2(a), put2(b), A, B, turn);
    // 팔과 칼의 자리를 먼저 정해 앞뒤를 가린다
    const arms = ['R', 'L'].map((k) => {
      const A = J[k], O = rest[k], at = V.at[k], bt = V.at[k + 'B'], ghost = V.at[k + 'src'] || V.at[k + 'Bsrc'];
      const sh = add(at[0], A.sh, O.sh), el = limb(sh, at[0], at[1], less(A.el, A.sh), less(O.el, O.sh)), wr = limb(el, at[1], at[2], less(A.wr, A.el), less(O.wr, O.el));
      const now = less(A.tip, A.wr), was = less(O.tip, O.wr), near = clamp(1 - Math.hypot(now[0] - was[0], now[1] - was[1], now[2] - was[2]) / 12, 0, 1), dir = flat(A.bd), grip = [wr[0] + (bt[0][0] - at[2][0]) * near + dir[0] * 2.4 * (1 - near), wr[1] + (bt[0][1] - at[2][1]) * near + dir[1] * 2.4 * (1 - near)], tip = limb(grip, bt[0], bt[1], now, was);
      const far = Math.hypot(el[0] - at[1][0] - ox, el[1] - at[1][1] - oy) + Math.hypot(wr[0] - at[2][0] - ox, wr[1] - at[2][1] - oy);
      return { k, at, bt, ghost, sh, el, wr, grip, tip, far, front: (A.el[1] + A.wr[1]) / 2 - J.chest[1] > -1.6, sword: (A.wr[1] + A.tip[1]) / 2 - J.chest[1] > -1.6, high: A.wr[2] > J.chest[2] + 4 && A.wr[1] > J.chest[1] + 1 };
    });
    const sword = (a) => { const s = V.at[a.k + 'Bsrc'] || a.bt; if (V.at[a.k + 'Bsrc'] && a.far < 6) return; const m = seg(V.blade[a.k], s[0], s[1], a.grip, a.tip); this.merge(a.k === 'R' ? 8 : 9, m, true); };
    const arm = (a) => {
      const s = V.at[a.k + 'src'] || a.at; if (V.at[a.k + 'src'] && a.far < 6) return;
      const m = seg(V.arm[a.k][0], s[0], s[1], a.sh, a.el), q = seg(V.arm[a.k][1], s[1], s[2], a.el, a.wr); this.merge(a.k === 'R' ? 6 : 7, m || q, a.far > 5, [[...a.sh, 4.2]], a.far > 5 ? [4] : [1, 2, 3, 4, 5]);
    };
    const leg = (k) => {
      const A = J[k === 'r' ? 'R' : 'L'], O = rest[k === 'r' ? 'R' : 'L'], at = V.at[k], hj = add(at[0], A.hj, O.hj), kn = add(at[1], A.kn, O.kn), an = add(at[2], A.an, O.an), turn = p[CH[k + 't']] * deg * Math.cos(J.yaw);
      const m = seg(V.leg[k][0], at[0], at[1], hj, kn), q = seg(V.leg[k][1], at[1], at[2], kn, an), r = seg(V.leg[k][2], at[2], at[3], an, plus(an, [at[3][0] - at[2][0], at[3][1] - at[2][1]]), turn);
      const far = Math.hypot(...shift(A.an, O.an)) + Math.hypot(...shift(A.kn, O.kn)) > 3; this.merge(k === 'r' ? 2 : 3, m || q || r, far, [[...hj, 5]], far ? [] : [2, 3, 5]);
    };
    for (const a of arms) if (!a.sword) sword(a);
    for (const a of arms) if (!a.front) arm(a);
    for (const t of V.tails) if (!t.over) tail(t);
    for (const k of J.R.an[1] + J.R.kn[1] < J.L.an[1] + J.L.kn[1] ? ['r', 'l'] : ['l', 'r']) leg(k);
    this.merge(4, seg(V.torso, V.spine[0], V.spine[1], hip, chest), true, [[...hip, 8.5]], [2, 3, 5]);
    for (const t of V.tails) if (t.over) tail(t);
    for (const a of arms) if (a.sword && !a.high) sword(a);
    for (const a of arms) if (a.front && !a.high) arm(a);
    // 머리. 화면에서 보이는 만큼만 기울인다
    const lean = (p[CH.lean] * 0.55 + p[CH.tilt]) * deg, roll = p[CH.roll] * 0.6 * deg, tip = Math.cos(J.yaw) * lean - Math.sin(J.yaw) * roll, F = Rig.views[f], hx = RIG.ox - F.foot[0], hy = RIG.oy - F.foot[1], at = [F.neck[0] + hx, F.neck[1] + hy];
    neck[1] += Math.abs(Math.sin(J.yaw)) * Math.max(0, lean - 0.1) * 4;
    this.bone({ ...F.head, x: F.head.x + hx, y: F.head.y + hy }, at, [at[0], at[1] + 1], neck, neck, Math.abs(tip) < 0.09 ? 0 : tip); this.merge(1, false);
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
