// 곡선으로 그린 그림을 도트로 찍는 작은 붓. tools/build_cutin.mjs 가 쓴다. 가장자리를 흐리지 않고 한 도트씩 또렷하게 채운다.
const hex = (c) => { const n = parseInt(c.slice(1), 16); return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
export const mixed = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

// 점 [x, y] 을 부드럽게 잇는다. 셋째 자리에 1 을 적은 점은 뾰족한 모서리가 된다
export function curve(pts, closed = true) {
  const n = pts.length, out = [], at = (i) => pts[((i % n) + n) % n];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p1 = at(i), p2 = at(i + 1), p0 = p1[2] || (!closed && i === 0) ? p1 : at(i - 1), p3 = p2[2] || (!closed && i === n - 2) ? p2 : at(i + 2), N = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.2));
    for (let j = 0; j < N; j++) { const t = j / N, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3))); }
  }
  if (!closed) out.push(pts[n - 1].slice(0, 2));
  return out;
}

export class Ink {
  constructor(w, h, scale = 2, m = [1, 0, 0, 1, 0, 0], [dx, dy] = [0, 0]) { Object.assign(this, { dx, dy, w: w * scale, h: h * scale, s: scale, m, px: new Uint32Array(w * scale * h * scale) }); }
  // 같은 크기의 빈 종이
  sheet() { return new Ink(this.w / this.s, this.h / this.s, this.s, this.m); }
  // dx, dy: 모든 자리를 이만큼 옮긴다(왼쪽과 위쪽 여백)
  // 지금부터 그리는 것을 (x, y) 를 가운데로 돌리고 키우고 옮긴다
  place(x, y, deg = 0, k = 1, ky = k) { const a = (deg * Math.PI) / 180; this.m = [Math.cos(a) * k, Math.sin(a) * k, -Math.sin(a) * ky, Math.cos(a) * ky, x + this.dx, y + this.dy]; return this; }
  to([x, y]) { const [a, b, c, d, e, f] = this.m; return [(a * x + c * y + e) * this.s, (b * x + d * y + f) * this.s]; }
  // 닫힌 곡선 안쪽의 도트. 돌려주는 것은 1 과 0 의 판
  area(pts) {
    const q = curve(pts).map((p) => this.to(p)), on = new Uint8Array(this.w * this.h), ys = q.map((p) => p[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(this.h - 1, Math.ceil(Math.max(...ys))); y++) {
      const c = y + 0.5, xs = []; for (let i = 0; i < q.length; i++) { const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % q.length]; if (y0 <= c !== y1 <= c) xs.push([x0 + ((c - y0) / (y1 - y0)) * (x1 - x0), y1 > y0 ? 1 : -1]); }
      xs.sort((a, b) => a[0] - b[0]); let w = 0; for (let i = 0; i < xs.length - 1; i++) { w += xs[i][1]; if (!w) continue; for (let x = Math.max(0, Math.ceil(xs[i][0] - 0.5)); x < Math.min(this.w, xs[i + 1][0] - 0.5); x++) on[y * this.w + x] = 1; }
    }
    return on;
  }
  // color: 색, 또는 (x, y) 를 받아 색을 돌려주는 함수(그림 전체에서의 도트 자리)
  put(on, color, clip) { const flat = typeof color === 'string' ? hex(color) : 0; for (let i = 0; i < on.length; i++) if (on[i] && (!clip || clip[i])) { if (flat) this.px[i] = flat; else { const c = color(i % this.w, (i / this.w) | 0); if (c) this.px[i] = hex(c); } } return on; }
  fill(pts, color, clip) { return this.put(this.area(pts), color, clip); }
  // 붓 자국. 굵기는 [처음, 가운데, 끝] (그림 단위)
  line(pts, color, w = 1, clip) {
    const q = curve(pts, false), t = Array.isArray(w) ? w : [w, w, w], k = Math.hypot(this.m[0], this.m[1]) * this.s, c = hex(color), n = q.length - 1;
    q.forEach((p, i) => {
      const a = i / n, wide = (a < 0.5 ? t[0] + (t[1] - t[0]) * a * 2 : t[1] + (t[2] - t[1]) * (a * 2 - 1)) * k, [X, Y] = this.to(p), r = wide / 2; if (wide < 0.35) return;
      const next = this.to(q[Math.min(n, i + 1)]), steps = Math.max(1, Math.ceil(Math.hypot(next[0] - X, next[1] - Y)));
      for (let s = 0; s < steps; s++) { const cx = X + ((next[0] - X) * s) / steps, cy = Y + ((next[1] - Y) * s) / steps; for (let y = Math.round(cy - r); y <= cy + r; y++) for (let x = Math.round(cx - r); x <= cx + r; x++) { if (x < 0 || y < 0 || x >= this.w || y >= this.h || (x + 0.0 - cx) ** 2 + (y + 0.0 - cy) ** 2 > r * r + 0.3) continue; const j = y * this.w + x; if (!clip || clip[j]) this.px[j] = c; } }
    });
  }
  // 모양 하나: 바탕, 그 안의 그늘과 빛, 테두리
  shape(pts, color, { edge, w = 1.1, in: list = [], clip } = {}) { const on = this.fill(pts, color, clip); for (const [q, c] of list) this.fill(q, c, on); if (edge) this.line([...pts, pts[0]], edge, w, clip); return on; }
  get mask() { return Uint8Array.from(this.px, (v) => (v ? 1 : 0)); }
  // 그려진 것 둘레에 테두리를 두른다
  rim(color, r = 1) {
    const on = this.mask, c = hex(color), R = Math.ceil(r);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const i = y * this.w + x; if (on[i]) continue; loop: for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const X = x + u, Y = y + v; if (u * u + v * v <= r * r + 0.5 && X >= 0 && Y >= 0 && X < this.w && Y < this.h && on[Y * this.w + X]) { this.px[i] = c; break loop; } } }
    return this;
  }
  lay(o) { for (let i = 0; i < this.px.length; i++) if (o.px[i]) this.px[i] = o.px[i]; return this; }
  // 이미 그려진 것 위에만 색을 덮어 어둡게 하거나 밝게 한다
  tint(on, color, k) { const q = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)); for (let i = 0; i < on.length; i++) if (on[i] && this.px[i]) { const v = this.px[i], m = [v & 255, (v >> 8) & 255, (v >> 16) & 255].map((a, j) => Math.round(a * (1 - k) + q[j] * k)); this.px[i] = ((255 << 24) | (m[2] << 16) | (m[1] << 8) | m[0]) >>> 0; } }
  get data() { return Buffer.from(this.px.buffer); }
}
