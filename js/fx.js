'use strict';
// 이펙트: 타격, 섬광, 먼지, 잔상, 피해 숫자, 빛, 화면 흔들림
// 자리는 모두 바닥 좌표(x, y)와 높이 z 로 적고, 그릴 때 카메라로 화면 자리를 구한다. up 은 그 자리에서 화면 위쪽으로 올리는 도트 수.

// 도트로 그리는 선. width 는 굵기, 또는 0~1 자리마다의 굵기를 주는 함수. from~to 는 그릴 구간
function dotLine(g, x0, y0, x1, y1, color, width = 1, from = 0, to = 1) {
  const dx = x1 - x0, dy = y1 - y0, n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy)))), flat = Math.abs(dx) >= Math.abs(dy), at = typeof width === 'function';
  g.fillStyle = color;
  for (let i = Math.ceil(n * from); i <= n * to; i++) {
    const s = i / n, w = Math.round(at ? width(s) : width); if (w < 1) continue;
    const x = Math.round(x0 + dx * s), y = Math.round(y0 + dy * s), o = w >> 1;
    if (flat) g.fillRect(x, y - o, 1, w); else g.fillRect(x - o, y, w, 1);
  }
}
// 점들을 차례로 잇는 도트 선. 점은 [x, y, 굵기]
function dotPath(g, pts, color, grow = 0) {
  g.fillStyle = color;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0, w0] = pts[i - 1], [x1, y1, w1] = pts[i], n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))), flat = Math.abs(x1 - x0) >= Math.abs(y1 - y0), solid = g.globalAlpha === 1;
    let X = 0, Y = 0, W = 0, a = 0, b = 0; // 나란히 이어지는 점은 긴 네모 하나로 묶어 그린다. 반투명할 때는 겹친 만큼 진해지므로 묶지 않는다
    for (let j = 0; j <= n; j++) {
      const s = j / n, w = j < n ? Math.round(lerp(w0, w1, s)) + grow : 0, x = Math.round(x0 + (x1 - x0) * s) - (w >> 1), y = Math.round(y0 + (y1 - y0) * s) - (w >> 1);
      if (W > 0 && w === W && (solid || w === 1) && (flat ? y === Y && x >= a - 1 && x <= b + 1 : x === X && y >= a - 1 && y <= b + 1)) { const v = flat ? x : y; if (v < a) a = v; else if (v > b) b = v; continue; }
      if (W > 0) { if (flat) g.fillRect(a, Y, b - a + W, W); else g.fillRect(X, a, W, b - a + W); } X = x; Y = y; W = w; a = b = flat ? x : y;
    }
  }
}

const FX = {
  sprites: [], parts: [], ghosts: [], texts: [], lights: [], later: [], brushes: [],
  shake: 0, flash: 0, dark: 0, darkT: 0, split: null,

  clear() {
    for (const k of ['sprites', 'parts', 'ghosts', 'texts', 'lights', 'later', 'brushes']) this[k].length = 0;
    this.shake = this.flash = this.dark = this.darkT = 0; this.split = null;
  },
  after(t, fn) { this.later.push({ t, fn }); },
  // layer: ground 바닥, under 모두의 뒤, over 모두의 앞. 인물을 주면 그 인물 바로 뒤에 그린다
  // loop: 한 바퀴에 걸리는 시간을 주면 dur 동안 되풀이한다, flip: 이 높이를 가운데로 위아래를 뒤집는다(올려 베기)
  sprite(frames, x, y, { z = 0, up = 0, dir = 1, dur = 0.24, layer = 'over', follow = null, fade = 0, loop = 0, flip = 0 } = {}) {
    const s = { frames, x, y, z, up, dir, dur, layer, follow, fade, loop, flip, t: 0 };
    this.sprites.push(s);
    return s;
  },
  // assets/effects 의 이펙트를 원래 속도로 재생한다.
  play(name, x, y, { face = 'S', ...o } = {}) { const e = Art.fx[name]; return this.sprite(e.faces[face] || e.faces.S, x, y, { dur: e.dur, ...o, loop: o.loop ? e.dur : 0 }); },
  // 방향이 있는 이펙트. v: 바닥에서의 방향, ahead: 그쪽으로 떨어진 거리. 화면에서 보이는 방향에 맞는 그림을 고른다. 뒤집어 그릴 때는 위아래가 반대인 그림을 골라야 제 방향이 된다
  aim(name, a, v, ahead = 0, o = {}) { const d = dirOf(Cam.toView(v)); return this.play(name, a.x + v.x * ahead, a.y + v.y * ahead, { z: a.z || 0, face: o.flip ? { D: 'U', U: 'D', F: 'B', B: 'F' }[d.face] || d.face : d.face, dir: d.dir || a.dir || 1, ...o }); },
  light(x, y, r, color, dur = 0.2, glow = 0.35) { this.lights.push({ x, y, r, color, dur, glow, t: 0 }); },
  dust(x, y, n = 1) {
    for (let i = 0; i < n; i++) this.sprite(some(Art.dust), x + fuzz(-6, 6), y + fuzz(-3, 4), { dir: some([-1, 1]), dur: fuzz(0.3, 0.5), layer: 'ground' });
  },
  sparks(x, y, z, d, n, colors, power = 1) { // d: 튀는 방향 { x, y }
    const base = Math.atan2(d.y, d.x);
    for (let i = 0; i < n; i++) {
      const a = base + fuzz(-0.6, 0.6), v = fuzz(50, 240) * power;
      this.parts.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: fuzz(-0.4, 0.6) * v + fuzz(20, 80), g: 420, life: fuzz(0.2, 0.55), t: 0, color: some(colors), streak: fuzz() < 0.55 });
    }
  },
  debris(x, y, colors, n) {
    for (let i = 0; i < n; i++) this.parts.push({ x: x + fuzz(-8, 8), y: y + fuzz(-5, 5), z: fuzz(8, 44), vx: fuzz(-90, 90), vy: fuzz(-60, 60), vz: fuzz(40, 190), g: 520, life: fuzz(0.6, 1.2), t: 0, color: some(colors), size: some([1, 2, 2, 3]), bounce: true });
  },
  ghost(a, tone, pose, life = 0.26, shift = 0) { const v = Cam.toWorld(shift, 0); this.ghosts.push({ x: a.x + v.x, y: a.y + v.y, z: a.z, dir: a.dir * (a.turn || 1), kit: a.kit, tone, pose, bend: a.bend, roll: a.act?.tumble?.(a) || 0, life, t: 0 }); },
  text(str, x, y, up, color, scale = 1, life = 0.75) { this.texts.push({ str: String(str), x, y, up, color, scale, life, t: 0, off: fuzz(-7, 7), vx: fuzz(-12, 12) }); },
  darken(t) { this.darkT = t; },
  // 게임에서 직접 그리는 이펙트(칼금, 사슬, 광선). fn(g, 지난 시간, 0~1 진행). fn 이 false 를 돌려주면 거기서 끝난다. layer 는 sprite 와 같다
  brush(layer, dur, fn) { const b = { layer, dur, fn, t: 0 }; this.brushes.push(b); return b; },
  drawBrushes(g, layer) { for (const b of this.brushes) if (b.layer === layer && b.fn(g, b.t, b.t / b.dur) === false) b.t = b.dur; },
  // 바닥에 퍼져 나가는 고리. r0 에서 r 까지 커지며 가늘어진다
  ring(x, y, r, color, { r0 = 6, dur = 0.4, w = 5, core = '#ffffff', layer = 'ground' } = {}) {
    return this.brush(layer, dur, (g, t, k) => {
      const q = lerp(r0, r, easeOut(k)), N = Math.max(20, Math.round(q / 2.5)), pts = []; for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, c = Cam.project(x + Math.cos(a) * q, y + Math.sin(a) * q); pts.push([c.x, c.y, Math.max(1, w * (1 - k))]); }
      dotPath(g, pts, color, 1); if (k < 0.7) dotPath(g, pts.map(([a, b, c]) => [a, b, Math.max(1, c * 0.4)]), core, 0);
    });
  },
  // 아주 얇은 칼금. 화면에서 a 각도로 len 만큼 그어졌다가 가늘어지며 사라진다. bow: 휘는 정도, colors: [날, 가운데]
  cut(x, y, up, a, len, { w = 3, dur = 0.26, bow = 0, colors = ['#dc2a50', '#ffffff'], layer = 'over', z = 0, follow = null, wait = 0 } = {}) {
    const ux = Math.cos(a), uy = Math.sin(a);
    return this.brush(layer, dur + wait, (g, t) => {
      if ((t -= wait) < 0) return;
      const c = follow ? Cam.project(follow.x + x, follow.y + y, follow.z + z) : Cam.project(x, y, z), k = t / dur, to = Math.min(1, t / 0.045), thin = k < 0.25 ? 1 : 1 - (k - 0.25) / 0.75, N = Math.ceil(len / 6), pts = [];
      for (let i = 0; i <= N * to; i++) { const s = i / N, q = (s - 0.5) * len, b = bow * (1 - (2 * s - 1) ** 2); pts.push([c.x + ux * q - uy * b, c.y - up + uy * q + ux * b, w * thin * Math.min(1, 2.6 * (1 - Math.abs(2 * s - 1)) ** 0.8)]); }
      if (k > 0.8 && ((t * 60) | 0) & 1) return;
      dotPath(g, pts, colors[0], 2); if (thin > 0.25) dotPath(g, pts, colors[1], 0);
    });
  },

  update(dt) {
    const age = (list) => { for (let i = list.length - 1; i >= 0; i--) if ((list[i].t += dt) >= (list[i].dur ?? list[i].life)) list.splice(i, 1); };
    for (let i = this.later.length - 1; i >= 0; i--) {
      const l = this.later[i];
      if ((l.t -= dt) <= 0) { this.later.splice(i, 1); l.fn(); }
    }
    [this.sprites, this.ghosts, this.texts, this.lights, this.parts, this.brushes].forEach(age);
    if (this.split && (this.split.t += dt) > this.split.dur) this.split = null;
    for (const p of this.parts) {
      const was = p.z;
      p.base ??= p.deep ? 0 : Arena.floor(p.x, p.y); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt;
      if (p.z < 0 && was >= 0 && !p.deep && Arena.edge(p.x, p.y) > 0) { p.z = 0; p.vz = p.bounce ? -p.vz * 0.4 : 0; p.vx *= 0.5; p.vy *= 0.5; } // 벼랑 밖으로 나간 조각은 그대로 떨어진다
    }
    this.flash = Math.max(0, this.flash - dt * 6);
    this.darkT = Math.max(0, this.darkT - dt);
    this.dark = lerp(this.dark, this.darkT > 0 ? 1 : 0, 1 - Math.exp(-dt * 12));
  },

  drawSprites(g, layer) { for (const s of this.sprites) if (s.layer === layer) this.drawSprite(g, s); },
  drawSprite(g, s) {
    const n = s.frames.length, c = s.frames[s.loop ? ((s.t / s.loop) * n | 0) % n : Math.min(n - 1, ((s.t / s.dur) * n) | 0)], o = s.follow;
    const p = o ? Cam.project(o.x + s.x, o.y + s.y, o.z + s.z) : Cam.project(s.x, s.y, s.z);
    g.save(); g.translate(snap(p.x), snap(p.y) - Math.round(s.up)); if (s.dir < 0) g.scale(-1, 1);
    if (s.fade) g.globalAlpha = clamp(Math.ceil((Math.min(s.t, s.dur - s.t) / s.fade) * 4) / 4, 0, 1); // 나타나고 사라지는 데 걸리는 시간
    if (s.flip) { g.translate(0, -s.flip * 2); g.scale(1, -1); }
    drawPart(g, c, 0, 0);
    g.restore();
  },
  // 화면이 유리처럼 깨져 조각마다 어긋난다. split: { x, y 깨지는 가운데, lines 금이 지나는 점과 각도 { x, y, a } 들, t, dur, by 벌어지는 도트 수 }
  shards(q) {
    let list = [[[0, 0], [View.w, 0], [View.w, View.h], [0, View.h]]];
    for (const l of q.lines) { // 금마다 조각을 둘로 가른다
      const nx = -Math.sin(l.a), ny = Math.cos(l.a), side = ([x, y]) => (x - l.x) * nx + (y - l.y) * ny, next = [];
      for (const poly of list) for (const s of [-1, 1]) {
        const out = []; poly.forEach((p, i) => { const r = poly[(i + 1) % poly.length], d = side(p) * s, e = side(r) * s; if (d >= 0) out.push(p); if ((d > 0 && e < 0) || (d < 0 && e > 0)) { const k = d / (d - e); out.push([lerp(p[0], r[0], k), lerp(p[1], r[1], k)]); } });
        if (out.length > 2) next.push(out);
      }
      list = next;
    }
    return list.map((poly) => { const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length, d = Math.hypot(cx - q.x, cy - q.y) || 1, k = fuzz(0.55, 1.3); return { poly, cx, cy, dx: ((cx - q.x) / d) * k, dy: ((cy - q.y) / d) * k, turn: fuzz(-0.05, 0.05) }; });
  },
  drawSplit(g, scene) {
    const q = this.split; if (!q) return;
    const { canvas, scale } = View, v = q.t / q.dur, open = v < 0.72 ? easeOut(v / 0.72) : 1 - ((v - 0.72) / 0.28) ** 2; q.parts ||= this.shards(q);
    if (this.copy?.[0].width !== canvas.width || this.copy[0].height !== canvas.height) this.copy = makeCanvas(canvas.width, canvas.height);
    const [c, k] = this.copy; k.drawImage(scene, 0, 0, c.width, c.height); k.drawImage(canvas, 0, 0);
    g.save(); g.fillStyle = '#1c0408'; g.fillRect(0, 0, View.w, View.h); g.lineJoin = 'round';
    for (const s of q.parts) {
      g.save(); g.translate(s.cx + s.dx * open * q.by, s.cy + s.dy * open * q.by); g.rotate(s.turn * open); g.translate(-s.cx, -s.cy);
      g.beginPath(); s.poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.save(); g.clip(); g.drawImage(c, 0, 0, c.width / scale, c.height / scale); g.restore();
      g.globalAlpha = Math.min(1, open * 1.6); g.strokeStyle = '#ff3c3c'; g.lineWidth = 2.4; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.stroke(); g.restore();
    }
    g.restore();
  },
  drawGhosts(g) { for (const s of this.ghosts) { const p = Cam.project(s.x, s.y, s.z); drawFrame(g, s.kit, s.tone, s.pose, p.x, p.y, s.dir, { alpha: 0.55 * (1 - s.t / s.life), bend: s.bend, roll: s.roll }); } },
  drawParts(g) {
    for (const p of this.parts) {
      const up = p.base ?? 0; if (p.leaf) { const c = Cam.raw(p.x, p.y, p.z + up), l = Art.leaves[p.leaf]; if (p.life - p.t > 0.12 || ((p.t * 40) | 0) & 1) drawPart(g, l[((p.t * 11 + p.x) | 0) & 7], Math.round(c.x), Math.round(c.y)); continue; } // 나부끼는 꽃잎
      if (p.t > p.life * 0.7 && ((p.t * 40) | 0) & 1) continue;
      g.fillStyle = p.color;
      if (p.streak && p.z > 0) {
        const n = 5, k = 0.022 / n;
        for (let i = 0; i < n; i++) { const q = Cam.raw(p.x - p.vx * k * i, p.y - p.vy * k * i, p.z - p.vz * k * i + up); g.fillRect(snap(q.x), snap(q.y), 1, 1); }
      } else { const q = Cam.raw(p.x, p.y, p.z + up), s = p.size || 1; g.fillRect(snap(q.x), snap(q.y), s, s); }
    }
  },
  drawTexts(g) {
    for (const s of this.texts) {
      const p = s.t / s.life, pop = s.t < 0.05 ? 1 : 0, q = Cam.project(s.x, s.y, 0);
      if (p > 0.8 && ((s.t * 50) | 0) & 1) continue;
      drawText(g, s.str, q.x + s.off + s.vx * s.t, q.y - s.up - easeOut(p) * 22, s.color, { scale: s.scale + pop, align: 0.5 });
    }
  },
};

/* 세모들을 게임의 도트 크기로 그린다. 앞뒤 가림도 점마다 따진다. 큰 돌과 꽃잎 파도가 쓴다
   tris: [꼭짓점 a, b, c, 그대로 넘길 값] 목록, 꼭짓점은 { x, y 화면, d 가까움, z 높이, u, v 무늬 자리, k 더 넘길 값 }. z 가 0 보다 낮은 곳은 그리지 않는다
   shade(u, v, 값, x, y, k): 그 점의 색(0xAABBGGRR). 0 이면 비운다. ink: 테두리 색 */
const paintMesh = (() => {
  let size = 0, color, edge, near, canvas, pen;
  return (g, tris, shade, ink) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const t of tris) for (let i = 0; i < 3; i++) { const c = t[i]; x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y); }
    if (!tris.length) return; x0 = Math.floor(x0) - 2; y0 = Math.floor(y0) - 2; const W = Math.ceil(x1) + 3 - x0, H = Math.ceil(y1) + 3 - y0; if (W > 720 || H > 720) return;
    if (W * H > size) { size = Math.max(W * H, 384 * 288); color = new Uint32Array(size); edge = new Uint32Array(size); near = new Float32Array(size); } color.fill(0, 0, W * H); near.fill(1e9, 0, W * H);
    for (const [a, b, c, data] of tris) {
      const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (Math.abs(area) < 0.01) continue;
      const Y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y) - y0 - 0.51)), Y1 = Math.min(H - 1, Math.floor(Math.max(a.y, b.y, c.y) - y0 - 0.49)), ak = a.k || 0, bk = (b.k || 0) - ak, ck = (c.k || 0) - ak;
      const di = (c.y - a.y) / area, dj = -(b.y - a.y) / area, zi = b.z - a.z, zj = c.z - a.z, ei = b.d - a.d, ej = c.d - a.d, ui = b.u - a.u, uj = c.u - a.u, vi = b.v - a.v, vj = c.v - a.v;
      for (let y = Y0; y <= Y1; y++) { // 줄마다 세모 안에 드는 구간만 지나간다
        const py = y + y0 + 0.5, i0 = ((x0 + 0.5 - a.x) * (c.y - a.y) - (py - a.y) * (c.x - a.x)) / area, j0 = ((b.x - a.x) * (py - a.y) - (b.y - a.y) * (x0 + 0.5 - a.x)) / area; let X0 = 0, X1 = W - 1;
        for (const [f, d] of [[i0, di], [j0, dj], [1 - i0 - j0, -di - dj]]) { if (d > 1e-9) X0 = Math.max(X0, Math.ceil((-0.001 - f) / d)); else if (d < -1e-9) X1 = Math.min(X1, Math.floor((-0.001 - f) / d)); else if (f < -0.001) X1 = -1; }
        for (let x = X0, i = i0 + di * X0, j = j0 + dj * X0, k = y * W + X0; x <= X1; x++, k++, i += di, j += dj) {
          if (a.z + zi * i + zj * j < 0) continue; const d = a.d + ei * i + ej * j; if (d >= near[k]) continue;
          const q = shade(Math.floor(a.u + ui * i + uj * j), Math.floor(a.v + vi * i + vj * j), data, x + x0, y + y0, ak + bk * i + ck * j); if (q) { near[k] = d; color[k] = q; }
        }
      }
    }
    if (!canvas || canvas.width < W || canvas.height < H) [canvas, pen] = makeCanvas(Math.max(W, canvas?.width || 384), Math.max(H, canvas?.height || 288));
    if (ink) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; edge[k] = color[k] || ((x && color[k - 1]) || (x < W - 1 && color[k + 1]) || (y && color[k - W]) || (y < H - 1 && color[k + W]) ? ink : 0); } }
    const img = new ImageData(new Uint8ClampedArray((ink ? edge : color).buffer, 0, W * H * 4), W, H);
    pen.putImageData(img, 0, 0); g.drawImage(canvas, 0, 0, W, H, x0, y0, W, H);
  };
})();
const abgr = (h) => { const v = parseInt(h.slice(1), 16); return (0xff000000 | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0; };
