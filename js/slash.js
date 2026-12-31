'use strict';
/* 공격과 스킬의 기운. 보내준 이펙트 그림(js/magic.js)을 방향과 시간에 맞춰 매 순간 다시 찍는다.
   띠 그림은 칼이 지나간 자리를 따라 휘고, 판 그림은 바닥에서 솟았다가 흩어지고, 소용돌이는 바닥에 누워 돈다.
   자리는 발밑을 0 으로 하는 바닥 좌표 [x, y, u]이고, 캐릭터보다 뒤로 가는 부분과 앞으로 나오는 부분을 나눠 그린다. */
const grain = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const RAD = Math.PI / 180;

// 그림을 색으로 풀어 둔다. 판은 캐릭터와 도트 굵기를 맞추려고 네 배로 부드럽게 키워 두고 거기서 다시 찍는다
function magic() {
  const colors = [0, ...MAGIC.colors.map((c) => packed(c))], open = (o) => Uint8Array.from(o.px, (c) => parseInt(c, 36)), all = { strips: {}, boards: {} };
  for (const k in MAGIC.strips) { const o = MAGIC.strips[k], px = open(o); all.strips[k] = (s, b) => (s < 0 || s >= 1 || b < 0 || b >= 1 ? 0 : colors[px[((b * o.h) | 0) * o.w + ((s * o.w) | 0)]]); }
  for (const k in MAGIC.boards) {
    const o = MAGIC.boards[k]; let W = o.w, H = o.h, cur = open(o);
    for (let n = 0; n < 2; n++) {
      const src = cur, w = W, h = H, get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]); W *= 2; H *= 2; cur = new Uint8Array(W * H);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = get(x, y), a = get(x, y - 1), b = get(x + 1, y), c = get(x - 1, y), d = get(x, y + 1), i = y * 2 * W + x * 2;
        cur[i] = c === a && c !== d && a !== b ? a : p; cur[i + 1] = a === b && a !== c && b !== d ? b : p; cur[i + W] = d === c && d !== b && c !== a ? c : p; cur[i + W + 1] = b === d && b !== a && d !== c ? d : p;
      }
    }
    const px = cur; all.boards[k] = { ...o, at: (x, y) => { x = Math.floor(x * 4); y = Math.floor(y * 4); return x < 0 || y < 0 || x >= W || y >= H ? 0 : colors[px[y * W + x]]; } };
  }
  const o = MAGIC.whirl, px = open(o); all.whirl = (a, r) => (r < 0 || r >= 1 ? 0 : colors[px[((r * o.h) | 0) * o.w + (((((a / TAU) % 1) + 1) % 1) * o.w | 0)]]);
  return all;
}

class Streak {
  static art = null; // magic() 의 결과
  // o: 자리를 잡아 줄 상대 { x, y, z }. follow 면 따라다니고, 아니면 그 자리에 남는다
  // side, top, low: 발밑에서 옆, 위, 아래로 그림이 미치는 거리
  constructor(o, v, { side, top, low, follow = true, dur }) {
    this.o = follow ? o : { x: o.x, y: o.y, z: o.z || 0 }; const l = Math.hypot(v.x, v.y) || 1;
    this.F = [v.x / l, v.y / l]; this.w2 = Math.ceil(side); this.top = Math.ceil(top); this.h = Math.ceil(top + low); this.dur = dur; this.t = 0; this.last = -1;
  }
  // 앞 f, 오른쪽 s, 위 u 를 바닥 좌표로
  spot(f, s, u) { return [f * this.F[0] - s * this.F[1], f * this.F[1] + s * this.F[0], u]; }
  begin() {
    const w = this.w2 * 2, { h } = this;
    this.layers ??= [0, 1].map(() => { const [c, g] = makeCanvas(w, h), img = g.createImageData(w, h); return { c, g, img, px: new Uint32Array(img.data.buffer) }; });
    for (const l of this.layers) l.px.fill(0);
  }
  // 꼭짓점: [x, y, u, a, b]. a, b 는 색을 정하는 데 쓰는 값. shade(a, b) 가 0 을 돌려주면 비워 둔다
  tri(p, q, r, shade) {
    const W = this.w2 * 2, H = this.h, ox = this.w2, oy = this.top, P = [p, q, r].map((e) => [ox + e[0], oy + e[1] * DEPTH - e[2]]);
    const area = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0]); if (Math.abs(area) < 0.02) return;
    const x0 = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0]))), y0 = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + 0.5, Y = y + 0.5, w0 = ((P[1][0] - X) * (P[2][1] - Y) - (P[1][1] - Y) * (P[2][0] - X)) / area, w1 = ((P[2][0] - X) * (P[0][1] - Y) - (P[2][1] - Y) * (P[0][0] - X)) / area, w2 = 1 - w0 - w1;
      if (w0 < -0.01 || w1 < -0.01 || w2 < -0.01) continue;
      const c = shade(p[3] * w0 + q[3] * w1 + r[3] * w2, p[4] * w0 + q[4] * w1 + r[4] * w2); if (!c) continue;
      this.layers[p[1] * w0 + q[1] * w1 + r[1] * w2 > 0.5 ? 1 : 0].px[y * W + x] = c;
    }
  }
  draw(g, cam, front) {
    if (this.last !== this.t) { this.last = this.t; this.begin(); this.paint(clamp(this.t / this.dur, 0, 1)); for (const l of this.layers) l.g.putImageData(l.img, 0, 0); }
    g.drawImage(this.layers[front ? 1 : 0].c, Math.round(this.o.x - cam.x) - this.w2, Math.round(this.o.y - (this.o.z || 0) - cam.y) - this.top);
  }
}

/* 초승달 베기. from 에서 to 까지(앞이 0도, 오른손 쪽이 +) 반지름 r 로 쓸고 지나간다.
   w 두께, tilt 오른쪽을 들어 올린 각도, up 높이, ahead 앞으로 나간 거리, grow 다 그어지는 시간, dur 사라질 때까지, art 띠 그림 */
class Arc extends Streak {
  constructor(o, v, spec) {
    super(o, v, { side: spec.r + (spec.ahead ?? 4) + 3, top: spec.r + (spec.up ?? 30) + 6, low: Math.max(16, spec.r + (spec.ahead ?? 4) - (spec.up ?? 30) + 6), follow: spec.follow, dur: spec.dur || 0.28 });
    Object.assign(this, { w: 24, tilt: 20, up: 30, ahead: 4, grow: 0.075, art: 'crescent', seed: Math.random() * 99 }, spec); this.dur = spec.dur || 0.28;
    // 보는 방향에 따라 베는 면이 화면에서 선처럼 얇아지면, 납작하지 않게 보일 때까지만 더 기울인다
    const open = (deg) => Math.abs(DEPTH * Math.cos(deg * RAD) - this.F[0] * Math.sin(deg * RAD));
    for (let d = 0, t = this.tilt, way = Math.sign(t) || 1; d < 60; d++) { const q = [t + d * way, t - d * way].find((v) => open(v) > 0.47); if (q !== undefined) { this.tilt = q; break; } }
  }
  paint() {
    const tex = Streak.art.strips[this.art], k = clamp(this.t / this.grow, 0, 1), out = clamp((this.t - this.grow) / (this.dur - this.grow), 0, 1), span = this.to - this.from;
    const head = this.from + span * (1 - (1 - k) ** 2.2), tail = this.from + span * 0.5 * out * out, N = Math.max(10, Math.ceil(Math.abs(head - tail) / 7)), ct = Math.cos(this.tilt * RAD), st = Math.sin(this.tilt * RAD);
    const mid = this.spot(this.ahead, 0, 0), at = (a, r, s, b) => { const f = Math.cos(a * RAD) * r, q = Math.sin(a * RAD) * r, p = this.spot(f, q * ct, q * st); return [p[0] + mid[0], p[1] + mid[1], p[2] + this.up, s, b]; };
    const shade = (s, b) => {
      if (b > 1 - out * 0.75) return 0; // 안쪽부터 얇아진다
      const lane = Math.floor(b * 7), n = grain(lane + this.seed, Math.floor(s * 11 + lane * 0.37));
      if (out > 0.2 && n < (out - 0.2) * 1.3) return 0; // 결을 따라 끊어지며 흩어진다
      return tex(s, b);
    };
    let prev = null;
    for (let i = 0; i <= N; i++) {
      const s = i / N, a = tail + (head - tail) * s, w = this.w * 1.45 * s ** 0.7 * (1 - s) ** 0.3, q = Math.min(s, 0.999), cur = [at(a, this.r, q, 0), at(a, this.r - Math.max(0.6, w), q, 0.999)];
      if (prev) { this.tri(prev[0], cur[0], cur[1], shade); this.tri(prev[0], cur[1], prev[1], shade); }
      prev = cur;
    }
  }
}

/* 길을 따라 흐르는 띠. path: 지나갈 자리들([앞, 오른쪽, 위]), w 두께의 절반, slide 면 그림 전체가 길을 따라 미끄러진다 */
class Ribbon extends Streak {
  constructor(o, v, spec) {
    super(o, v, { ...spec.path.reduce((m, q) => { const l = Math.hypot(q[0], q[1]) + (spec.w || 8) + 6; return { side: Math.max(m.side, l), top: Math.max(m.top, l * DEPTH + q[2]), low: Math.max(m.low, l * DEPTH) }; }, { side: 0, top: 0, low: 0 }), follow: spec.follow, dur: spec.dur || 0.28 });
    Object.assign(this, { w: 8, grow: 0.06, art: 'pierce', flip: false, seed: Math.random() * 99 }, spec); this.dur = spec.dur || 0.28;
  }
  at(t) { // 자리들을 부드럽게 잇는 곡선
    const p = this.path, n = p.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, x | 0), k = x - i, [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(n, i + 2)]];
    return this.spot(...[0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k * k * k)));
  }
  paint() {
    const tex = Streak.art.strips[this.art], k = clamp(this.t / this.grow, 0, 1), e = 1 - (1 - k) ** 2, out = clamp((this.t - this.grow) / (this.dur - this.grow), 0, 1), N = 30, tail = out * 0.45, w = this.w * (1 - 0.5 * out ** 1.5);
    const shade = (s, b) => (out > 0.25 && grain(Math.floor(b * 6) + this.seed, Math.floor(s * 14)) < (out - 0.25) * 1.35 ? 0 : tex(s, this.flip ? 0.999 - b : b));
    let prev = null;
    for (let i = 0; i <= N; i++) {
      const s = i / N, t = tail + s * (e - tail), p = this.at(t), q = this.at(t + 0.01), r = this.at(t - 0.01), x = q[0] - r[0], y = (q[1] - r[1]) * DEPTH - (q[2] - r[2]), m = Math.hypot(x, y) || 1, nx = -y / m, ny = x / m, g = Math.min(s, 0.999);
      const cur = [[p[0] - nx * w, p[1], p[2] + ny * w, g, 0], [p[0] + nx * w, p[1], p[2] - ny * w, g, 0.999]];
      if (prev) { this.tri(prev[0], cur[0], cur[1], shade); this.tri(prev[0], cur[1], prev[1], shade); }
      prev = cur;
    }
  }
}

/* 세워 두는 그림. way: rise 바닥에서 솟는다, cross 두 획을 차례로 긋는다, drift 피어올라 흩어진다, burn 계속 일렁인다
   size 크기 배율, up 바닥에서 띄운 높이, split 이 높이(그림의 세로 0~1)보다 아래는 캐릭터 앞에 그린다. 0 이면 모두 앞, 2 면 모두 뒤 */
class Board extends Streak {
  constructor(o, v, spec) {
    const a = MAGIC.boards[spec.art], size = spec.size || 1.55, up = spec.up || 0;
    super(o, v, { side: 36 * size, top: a.ay * size * 1.12 + up + 4, low: Math.max(4, (a.h - a.ay) * size - up + 4), follow: spec.follow, dur: spec.dur || 0.5 });
    Object.assign(this, { way: 'rise', split: 2, grow: 0.12, mirror: Math.random() < 0.5, seed: Math.random() * 99 }, spec, { size, up }); this.dur = spec.dur || 0.5;
  }
  paint() {
    const a = Streak.art.boards[this.art], { size, way, seed } = this, W = this.w2 * 2, H = this.h, k = clamp(this.t / this.grow, 0, 1), e = 1 - (1 - k) ** 3, left = this.dur - this.t, fade = way === 'burn' ? 0.25 : this.dur - this.grow - 0.06, out = clamp(1 - left / fade, 0, 1), beat = Math.floor(this.t * 15);
    const sx = way === 'rise' ? 0.55 + 0.45 * e : way === 'drift' ? 0.7 + 0.3 * e + out * 0.25 : 1, sy = way === 'rise' ? (0.2 + 0.8 * e) * (1 - out * 0.12) : way === 'burn' ? 0.5 + 0.5 * e : 1, lift = way === 'drift' ? out * 10 : 0, base = this.top - this.up;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let u = (x + 0.5 - this.w2) / size / sx; const v = (y + 0.5 - base + lift) / size / sy + a.ay; if (v < 0 || v >= a.h) continue;
      const high = clamp(1 - v / a.ay, 0, 1); if (way !== 'cross') u += Math.sin(v * 0.42 + beat * 1.9 + seed) * (way === 'burn' ? 2.2 : 1.1) * high; // 위로 갈수록 일렁인다
      if (this.mirror) u = -u; const c = a.at(u + a.ax, v); if (!c) continue;
      if (way === 'cross') { // 획마다 긋는 시각이 다르다
        const q = v - a.ay, p = Math.abs(u - q) < Math.abs(u + q) ? [(u + q) / 62, u - q, 0] : [(q - u) / 62, u + q, 0.35], t = clamp(k * 1.45 - p[2], 0, 1); if (p[0] + 0.5 > t || Math.abs(p[1]) > 14 * (1 - out)) continue;
        if (out > 0.4 && grain(Math.floor(u / 3) + seed, Math.floor(v / 3)) < (out - 0.4) * 1.3) continue;
      } else if (out > 0.05 && grain(Math.floor((x - this.w2) / 3) + seed, Math.floor((y - base + lift) / 4)) < out * 1.25 - 0.2 + high * out * 0.4) continue;
      this.layers[v / a.h > this.split ? 1 : 0].px[y * W + x] = c;
    }
  }
}

/* 바닥에 누워 도는 소용돌이. r 반지름, up 높이, spin 1초에 도는 각도(라디안) */
class Whirl extends Streak {
  constructor(o, v, spec) {
    super(o, v, { side: spec.r + 3, top: spec.r * DEPTH + (spec.up || 0) + 3, low: Math.max(4, spec.r * DEPTH - (spec.up || 0) + 3), follow: spec.follow, dur: spec.dur || 1 });
    Object.assign(this, { up: 12, spin: 14, grow: 0.22, seed: Math.random() * 99 }, spec); this.dur = spec.dur || 1;
  }
  paint() {
    const tex = Streak.art.whirl, W = this.w2 * 2, H = this.h, k = clamp(this.t / this.grow, 0, 1), out = clamp(1 - (this.dur - this.t) / 0.28, 0, 1), R = this.r * (0.35 + 0.65 * (1 - (1 - k) ** 2)) * (1 + out * 0.15), turn = this.t * this.spin, base = this.top - this.up;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x + 0.5 - this.w2) / R, dy = (y + 0.5 - base) / (R * DEPTH), r = Math.hypot(dx, dy); if (r < 0.5 || r >= 1) continue;
      const a = Math.atan2(dy, dx) + turn, c = tex(a, (r - 0.5) * 2); if (!c || (out && grain(Math.floor(a * 9) + this.seed, Math.floor(r * 12)) < out * 1.2)) continue;
      this.layers[dy > 0 ? 1 : 0].px[y * W + x] = c;
    }
  }
}
