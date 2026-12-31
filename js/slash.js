'use strict';
/* 베기와 솟구치는 기운. 그림을 붙이지 않고 매 순간 도트로 찍어서, 칼을 따라 자라고 얇아지다가 흩어진다.
   자리는 발밑을 0 으로 하는 바닥 좌표 [x, y, u]이고, 캐릭터보다 뒤로 가는 부분과 앞으로 나오는 부분을 나눠 그린다.
   색은 모션 시트의 베기에서 뽑았다: 흰 날, 연보라 그림자, 붉은 꼬리. */
const TONES = {
  white: ['#ffffff', '#efe2f2', '#d3bdd9', '#a78bb4', '#6b4f7e'],
  red: ['#ff6a7e', '#dc2a50', '#a5143c', '#820a32', '#4c0a22'],
  violet: ['#ffffff', '#dccbf6', '#b093dd', '#7d5cb4', '#4a3478'],
};
const grain = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const RAD = Math.PI / 180;

class Streak {
  static tones = null;
  // o: 자리를 잡아 줄 상대 { x, y, z }. follow 면 따라다니고, 아니면 그 자리에 남는다
  // side, top, low: 발밑에서 옆, 위, 아래로 그림이 미치는 거리
  constructor(o, v, { side, top, low, follow = true, dur }) {
    if (!Streak.tones) { Streak.tones = {}; for (const k in TONES) Streak.tones[k] = TONES[k].map((c) => packed(c)); }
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
   w 두께, tilt 오른쪽을 들어 올린 각도, up 높이, ahead 앞으로 나간 거리, grow 다 그어지는 시간, dur 사라질 때까지 */
class Arc extends Streak {
  constructor(o, v, spec) {
    super(o, v, { side: spec.r + (spec.ahead ?? 4) + 3, top: spec.r + (spec.up ?? 30) + 6, low: Math.max(16, spec.r + (spec.ahead ?? 4) - (spec.up ?? 30) + 6), follow: spec.follow, dur: spec.dur || 0.26 });
    Object.assign(this, { w: 16, tilt: 20, up: 30, ahead: 4, grow: 0.075, tone: 'white', seed: Math.random() * 99 }, spec); this.dur = spec.dur || 0.26;
    // 보는 방향에 따라 베는 면이 화면에서 선처럼 얇아지면, 납작하지 않게 보일 때까지만 더 기울인다
    const open = (deg) => Math.abs(DEPTH * Math.cos(deg * RAD) - this.F[0] * Math.sin(deg * RAD));
    for (let d = 0, t = this.tilt, way = Math.sign(t) || 1; d < 50; d++) { const q = [t + d * way, t - d * way].find((v) => open(v) > 0.34); if (q !== undefined) { this.tilt = q; break; } }
  }
  paint() {
    const C = Streak.tones[this.tone], k = clamp(this.t / this.grow, 0, 1), out = clamp((this.t - this.grow) / (this.dur - this.grow), 0, 1), span = this.to - this.from;
    const head = this.from + span * (1 - (1 - k) ** 2.2), tail = this.from + span * 0.55 * out * out, N = Math.max(10, Math.ceil(Math.abs(head - tail) / 7)), ct = Math.cos(this.tilt * RAD), st = Math.sin(this.tilt * RAD);
    const mid = this.spot(this.ahead, 0, 0), at = (a, r, s, b) => { const f = Math.cos(a * RAD) * r, q = Math.sin(a * RAD) * r, p = this.spot(f, q * ct, q * st); return [p[0] + mid[0], p[1] + mid[1], p[2] + this.up, s, b]; };
    const shade = (s, b) => {
      if (b > 1 - out * 0.8) return 0; // 안쪽부터 얇아진다
      const lane = Math.floor(b * 6), n = grain(lane + this.seed, Math.floor(s * 9 + lane * 0.37));
      if (out > 0.15 && n < (out - 0.15) * 1.25) return 0; // 결을 따라 끊어지며 흩어진다
      let c = b < 0.16 ? 0 : b < 0.46 ? 1 : b < 0.74 ? 2 : 3; if (s < 0.4 && b > 0.1) c++; if (s < 0.16) c++; if (n > 0.86 && c < 3) c++;
      return C[Math.min(4, c)];
    };
    let prev = null;
    for (let i = 0; i <= N; i++) {
      const s = i / N, a = tail + (head - tail) * s, w = this.w * 1.72 * s ** 0.85 * (1 - s) ** 0.42, cur = [at(a, this.r, s, 0), at(a, this.r - Math.max(0.6, w), s, 1)];
      if (prev) { this.tri(prev[0], cur[0], cur[1], shade); this.tri(prev[0], cur[1], prev[1], shade); }
      prev = cur;
    }
  }
}

/* 곧게 가르는 칼자국. a 에서 b 까지([앞, 오른쪽, 위]) */
class Cut extends Streak {
  constructor(o, v, spec) {
    super(o, v, { ...[spec.a, spec.b].reduce((m, q) => { const l = Math.hypot(q[0], q[1]) + 12; return { side: Math.max(m.side, l), top: Math.max(m.top, l * DEPTH + q[2]), low: Math.max(m.low, l * DEPTH) }; }, { side: 0, top: 0, low: 0 }), follow: spec.follow, dur: spec.dur || 0.26 });
    Object.assign(this, { w: 8, grow: 0.05, tone: 'white', seed: Math.random() * 99 }, spec); this.dur = spec.dur || 0.26;
  }
  paint() {
    const C = Streak.tones[this.tone], k = clamp(this.t / this.grow, 0, 1), out = clamp((this.t - this.grow) / (this.dur - this.grow), 0, 1), A = this.spot(...this.a), B = this.spot(...this.b), e = 1 - (1 - k) ** 2;
    const sx = B[0] - A[0], sy = (B[1] - A[1]) * DEPTH - (B[2] - A[2]), m = Math.hypot(sx, sy) || 1, nx = -sy / m, ny = sx / m, N = 22, w = this.w * (1 - out ** 1.5);
    const shade = (s, b) => {
      const n = grain(Math.floor(b * 5) + this.seed, Math.floor(s * 14)); if (out > 0.3 && n < (out - 0.3) * 1.2) return 0;
      const q = Math.abs(b * 2 - 1); return C[q < 0.35 ? 0 : q < 0.62 ? 1 : q < 0.84 ? 2 : 3];
    };
    let prev = null;
    for (let i = 0; i <= N; i++) {
      const s = i / N, at = out * 0.35 + s * (e - out * 0.35), h = Math.max(0.5, w * Math.sin(Math.PI * s) ** 0.8), p = [0, 1, 2].map((j) => A[j] + (B[j] - A[j]) * at);
      const cur = [[p[0] + nx * h, p[1], p[2] - ny * h, s, 0], [p[0] - nx * h, p[1], p[2] + ny * h, s, 1]];
      if (prev) { this.tri(prev[0], cur[0], cur[1], shade); this.tri(prev[0], cur[1], prev[1], shade); }
      prev = cur;
    }
  }
}

/* 바닥에서 솟구치는 뾰족한 기운. n 개, r 퍼지는 거리, h 높이, tones 번갈아 쓸 색 */
class Spikes extends Streak {
  constructor(o, v, { n = 12, r = 50, h = 50, w = 6, tones = ['white', 'red'], arc = 360, dur = 0.5, follow = false, core = 0 }) {
    super(o, v, { side: r * 1.15 + w + 4, top: Math.max(core, h * 1.3) * 1.15 + r * DEPTH * 0.6 + 6, low: r * DEPTH * 1.15 + 8, follow, dur });
    this.list = Array.from({ length: n }, (_, i) => {
      const a = ((i + rand(0.1, 0.9)) / n - 0.5) * arc * RAD, back = 0.5 - 0.5 * Math.cos(a), k = rand(0.65, 1.1), [x, y] = this.spot(Math.cos(a), Math.sin(a), 0), low = y > 0 ? 1 - 0.55 * y : 1; // 앞쪽은 낮게 솟아 캐릭터를 가리지 않는다
      return { x: x * r * k * (1 - back * 0.1), y: y * r * k, h: h * k * low, w: w * rand(0.7, 1.2), x0: x * 9, y0: y * 9, tone: Streak.tones[tones[i % tones.length]], at: rand(0, 0.12), seed: rand(99) };
    });
    if (core) this.list.push({ x: 0, y: -2, h: core, w: w * 1.5, x0: 0, y0: -2, tone: Streak.tones[tones[0]], at: 0, seed: rand(99) });
    this.list.sort((a, b) => a.y - b.y);
  }
  paint(p) {
    for (const q of this.list) {
      const k = clamp((p - q.at) / 0.16, 0, 1), out = clamp((p - 0.42 - q.at) / 0.46, 0, 1); if (!k || out >= 1) continue;
      const e = 1 - (1 - k) ** 3, tip = [q.x0 + (q.x - q.x0) * e, q.y0 + (q.y - q.y0) * e, q.h * e * (1 + out * 0.12)], w = q.w * (1 - out * 0.5), foot = [q.x0 + (q.x - q.x0) * 0.12 + (tip[0] - q.x0) * out * 0.4, q.y0 + (q.y - q.y0) * 0.12, tip[2] * out * 0.4];
      const shade = (s, b) => { if (out && grain(Math.floor(b * 4) + q.seed, Math.floor(s * 10)) < out * 1.1) return 0; const c = (b < 0.42 ? (s > 0.5 ? 0 : 1) : b < 0.7 ? 2 : 3) + (s < 0.18 ? 1 : 0); return q.tone[Math.min(4, c)]; };
      this.tri([foot[0] - w, foot[1], foot[2], 0, 0], [foot[0] + w, foot[1], foot[2], 0, 1], [...tip, 1, 0.5], shade);
    }
  }
}
