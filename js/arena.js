'use strict';
// 훈련장: 보랏빛 마름모 타일 바닥. 어두운 바닥과 밝은 바닥을 따로 구워 두고,
// 빛이 닿는 곳만 디더링 마스크로 밝은 바닥을 드러낸다.

const TILE = { w: 72, h: 48 };
const Arena = {
  hw: 500, hh: 285, pad: 60, wall: 30, // 반너비, 반높이, 여백, 옆면 두께
  bounds: { x: 446, y: 238 },          // 캐릭터가 설 수 있는 범위
  lamps: [[-430, -226], [-150, -238], [150, -238], [430, -226], [-430, 232], [430, 232]].map(([x, y], i) => ({ x, y, seed: i * 1.7 })),
  base: null, lit: null, mask: null, mg: null,

  bake() {
    const { hw, hh, pad, wall } = this;
    const w = (hw + pad) * 2, h = (hh + pad) * 2 + wall;
    const hash = (i, j, k = 0) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
    const tileAt = (x, y) => {
      const u = x / TILE.w + y / TILE.h, v = x / TILE.w - y / TILE.h;
      const i = Math.floor(u), j = Math.floor(v);
      const cx = ((i + j + 1) / 2) * TILE.w, cy = ((i - j) / 2) * TILE.h;
      return { i, j, fu: u - i, fv: v - j, inside: Math.abs(cx) < hw - 30 && Math.abs(cy) < hh - 20 };
    };
    // 흠집: 훈련하며 남은 칼자국
    const scars = Array.from({ length: 46 }, (_, n) => {
      const a = (hash(n, 1) - 0.5) * 1.5, len = 8 + hash(n, 2) * 26;
      return { x: (hash(n, 3) - 0.5) * hw * 1.7, y: (hash(n, 4) - 0.5) * hh * 1.7, c: Math.cos(a), s: Math.sin(a) * DEPTH, len };
    });
    const scarMap = new Set();
    for (const s of scars) for (let t = 0; t < s.len; t++) scarMap.add(Math.round(s.x + s.c * t) + ',' + Math.round(s.y + s.s * t));

    // 중앙 문양: 두 겹의 고리와 초승달
    const emblem = (x, y) => {
      const d = Math.hypot(x, y / DEPTH);
      if (d > 118) return false;
      if ((d > 113 && d < 116) || (d > 104 && d < 105.5)) return true;
      if (d > 105 && d < 113) { const a = ((Math.atan2(y / DEPTH, x) / TAU) * 24 + 24) % 1; return a < 0.12; }
      return d < 62 && Math.hypot(x - 24, y / DEPTH + 10) > 54;
    };

    const make = (pal, lit) => bake(w, h, (px, py) => {
      const x = px - w / 2, y = py - (hh + pad);
      const t = tileAt(x, y);
      if (t.inside) {
        const line = t.fu < 0.03 || t.fv < 0.03;
        if (scarMap.has(x + ',' + y)) return pal.scar;
        if (emblem(x, y)) return line ? pal.line : pal.mark;
        if (line) return pal.line;
        const edge = t.fu < 0.062 || t.fv < 0.062;
        const tone = hash(t.i, t.j);
        if (tone > 0.9 && bayer(px, py) < 0.3) return pal.b;
        if (edge && (t.i + t.j) & 1) return pal.hi;
        return (t.i + t.j) & 1 ? pal.b : pal.a;
      }
      for (let k = 1; k <= wall; k++) {
        if (!tileAt(x, y - k).inside) continue;
        if (k < 3) return pal.rim;
        return bayer(px, py) < (k - 6) / wall ? null : k < 10 ? pal.side0 : pal.side1;
      }
      return null;
    });
    this.base = make({ a: '#221a34', b: '#2b2142', hi: '#30264a', line: '#43344f', mark: '#3a2d58', scar: '#1d1630', rim: '#5a4a72', side0: '#191226', side1: '#130d1e' });
    this.lit = make({ a: '#3f3358', b: '#4d3f69', hi: '#584976', line: '#94748f', mark: '#6a5992', scar: '#352950', rim: '#a893c0', side0: '#2a2040', side1: '#1d1530' });
  },

  resize(w, h) { [this.mask, this.mg] = makeCanvas(w, h); },

  draw(g, cam, lights, time) {
    const { hw, hh, pad } = this, vw = this.mask.width, vh = this.mask.height;
    const ox = Math.round(-hw - pad - cam.x), oy = Math.round(-hh - pad - cam.y);
    g.drawImage(this.base, ox, oy);
    const mg = this.mg;
    mg.globalCompositeOperation = 'source-over';
    mg.clearRect(0, 0, vw, vh);
    // 디더링 무늬가 바닥에 붙어 있도록 빛의 위치를 4픽셀 격자에 맞춘다.
    const place = (l, img) => [Math.round(l.x / 4) * 4 - cam.x - img.width / 2, Math.round(l.y / 4) * 4 - cam.y - img.height / 2];
    for (const l of lights) { const d = disc(l.r); mg.drawImage(d, ...place(l, d)); }
    mg.globalCompositeOperation = 'source-in';
    mg.drawImage(this.lit, ox, oy);
    g.drawImage(this.mask, 0, 0);
    g.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (!l.color) continue;
      const d = disc(l.r * 0.9, l.color);
      g.globalAlpha = l.glow ?? 0.2;
      g.drawImage(d, ...place(l, d));
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },

  drawLamp(g, l, cam, time) {
    const x = l.x - cam.x, y = l.y - cam.y, f = Math.sin(time * 9 + l.seed * 5) > 0.2 ? 1 : 0;
    shadow(g, x, y, 9);
    g.drawImage(Art.lamp, x - 10, y - 55);
    g.fillStyle = COLOR.violet; g.fillRect(x - 3, y - 46, 6, 8);
    g.fillStyle = COLOR.moon; g.fillRect(x - 2, y - 45 - f, 4, 6);
    g.fillStyle = COLOR.white; g.fillRect(x - 1, y - 43, 2, 3);
  },

  clampInside(o, m = 0) {
    o.x = clamp(o.x, -this.bounds.x + m, this.bounds.x - m);
    o.y = clamp(o.y, -this.bounds.y + m, this.bounds.y - m);
  },
};

function shadow(g, x, y, r) {
  g.fillStyle = '#0d0816';
  g.globalAlpha = 0.72;
  const h = Math.max(2, Math.round(r * 0.36));
  for (let j = -h; j <= h; j++) {
    const w = Math.round(r * Math.sqrt(1 - (j / (h + 0.5)) ** 2));
    g.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2, 1);
  }
  g.globalAlpha = 1;
}
