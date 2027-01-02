'use strict';
/* 시작 화면: 천천히 도는 3D 맵 위로 빛줄기가 비스듬히 갈라지고, 그 안에서 캐릭터가 한 명씩 나타난다. 캐릭터가 바뀔 때마다 뒤의 맵도 바뀐다.
   아래에 늘어놓은 얼굴을 누르면 그 캐릭터가 바로 나와 머물고, 한 번 더 누르면 다시 차례로 돈다.
   빛줄기와 캐릭터 그림은 궁극기 컷인(js/cutin.js)의 것을 함께 쓴다 */
const Title = {
  STAY: 4.6, // 한 명이 머무는 시간(초)
  n: 0, t: 0, list: null, maps: null, made: null, next: null, ready: false,
  to: 1, end: 4.6, held: false, hot: -1, // to: 다음에 나올 캐릭터, end: 바뀌는 시각, held: 눌러서 고른 캐릭터라 머물러 있다, hot: 커서가 놓인 얼굴

  first() { this.maps = shuffled(MAPS); this.list = shuffled(Object.values(CHARS).filter((k) => k.cut)); return this.maps[0]; },
  // 다시 시작 화면으로 돌아왔을 때. 머물던 캐릭터는 그대로 둔다
  again() { this.t = 0; this.ready = false; this.turn(this.n); },
  turn(n) { this.n = n; this.t = 0; this.to = (n + 1) % this.list.length; this.end = this.held ? Infinity : this.STAY; this.next = null; },

  /* ---- 얼굴을 눌러 고르기 ---- */
  get leaving() { return this.t >= this.end - 0.3; },
  get shown() { return this.leaving ? this.to : this.n; }, // 나와 있거나 막 나오는 캐릭터
  pick(i) {
    Sound.unlock(); Sound.swing(1);
    if (i === this.shown) { this.held = !this.held; if (!this.leaving) { this.end = this.held ? Infinity : this.t + this.STAY; this.to = (this.n + 1) % this.list.length; this.next = null; } return; }
    this.held = true; this.to = i; this.next = this.build(this.list[i]); if (!this.leaving) this.end = this.t + 0.3; // 이미 물러나는 중이면 나올 캐릭터만 바꾼다
  },
  step(n) { const l = this.list.length; this.pick((this.shown + n + l) % l); },
  // 화면의 (x, y) 에 있는 얼굴의 번호, 없으면 -1. 손가락으로도 누르기 쉽게 위아래를 조금 넉넉하게 본다
  at(x, y) {
    const m = this.made; if (!m) return -1; x *= m.r; y *= m.r;
    return m.faces.findIndex((f) => { const v = (y - f.y) / f.h, left = f.x + f.cut * (1 - clamp(v, 0, 1)); return v > -0.3 && v < 1.25 && x > left - f.w * 0.06 && x < left + f.w * 1.06; });
  },
  hover(x, y) { this.hot = this.at(x, y); View.canvas.style.cursor = this.hot < 0 ? '' : 'pointer'; },

  stop() { this.hot = -1; View.canvas.style.cursor = ''; if (!this.made) return; const { g } = Cutin; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; this.made = this.next = null; Cutin.made = null; },

  // 캐릭터 한 명의 그림을 화면 크기에 맞춰 만든다
  build(kit) {
    const cw = innerWidth, ch = innerHeight, r = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (cw * ch))), W = Math.round(cw * r), H = Math.round(ch * r), wide = W > H, tone = kit.cutTone, at = Cutin.FACE[kit.id] || { x: 0.5, y: 0.45 };
    const slope = wide ? 1.75 : 0.42, L = Math.hypot(1, slope), thick = wide ? Math.min(H * 0.29, W * 0.2) : Math.min(H * 0.16, W * 0.36), cx = wide ? W * 0.715 : W / 2, cy = wide ? H / 2 : H * 0.43; // 빛이 지나는 띠: 가로 화면은 오른쪽에 가파르게, 세로 화면은 가운데에 눕혀서
    const tall = wide ? Math.min(H * 1.02, W * 0.62) : Math.min(H * 0.58, W * 1.12), k = tall / kit.cut.height, iw = Math.ceil(kit.cut.width * k), ih = Math.ceil(tall), x = cx - iw * (wide ? 0.54 : 0.52), y = wide ? H - ih + 2 : H * 0.72 - ih;
    const m = { key: [cw, ch, devicePixelRatio].join(), kit, W, H, r, wide, tone, slope, cx, cy, half: thick * L, unit: thick / 0.31, x, y, iw, ih, head: { x: cx, y: wide ? H * 0.42 : cy }, L, thick, ...Cutin.cast(kit.cut, iw, ih, tall, tone) };
    Object.assign(m, this.word(m), this.logo(m)); m.faces = this.faces(m); return m;
  },
  // 띠를 따라 눕혀 쓴 커다란 이름
  word({ kit, unit, tone }) {
    const s = Math.round(unit * 0.5), font = `900 ${s}px ${getComputedStyle(document.body).fontFamily}`, [, q] = makeCanvas(4, 4); q.font = font; const text = kit.name.toUpperCase(), w = Math.ceil(q.measureText(text).width + s * 0.5), [name, g] = makeCanvas(w, Math.ceil(s * 1.2));
    g.font = font; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.fillStyle = tone[2] + '38'; g.fillText(text, s * 0.2, s * 0.62); g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1.5, s * 0.012); g.strokeText(text, s * 0.2, s * 0.62); return { name };
  },
  // 로고와 그 둘레의 네온. 로고는 그대로 두고, 테두리 바깥을 따라가는 빛나는 관과 거기서 번지는 빛만 캐릭터의 색으로 더한다
  logo({ W, H, wide, tone }) {
    const L = Art.logo, w = Math.round(wide ? Math.min(W * 0.44, H * 1.05) : W * 0.86), h = Math.round((w * L.height) / L.width), pad = Math.round(h * 0.75), fit = () => { const [c, g] = makeCanvas(w + pad * 2, h + pad * 2); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return [c, g]; };
    if (this.tube?.w !== w) { // 관의 모양: 로고를 조금 부풀린 것에서 덜 부풀린 것을 뺀다
      const [flat, f] = fit(), grow = (g, r) => { for (let i = 0; i < 40; i++) g.drawImage(flat, Math.cos((i / 40) * TAU) * r, Math.sin((i / 40) * TAU) * r); }, [line, a] = fit(), [core, b] = fit(), [cut, c] = fit(); f.drawImage(L, pad, pad, w, h);
      grow(a, h * 0.056); grow(c, h * 0.02); a.globalCompositeOperation = 'destination-out'; a.drawImage(cut, 0, 0); // 색이 있는 관
      const [thin, e] = fit(); grow(b, h * 0.046); grow(e, h * 0.03); b.globalCompositeOperation = 'destination-out'; b.drawImage(thin, 0, 0); // 하얗게 타는 심
      this.tube = { w, flat, line, core };
    }
    const { flat, line, core } = this.tube, [neon, g] = fit(), [sign, q] = fit(), far = (w + pad * 2) * 2, glow = (img, blur, color, n = 1) => { g.shadowColor = color; g.shadowBlur = h * blur; g.shadowOffsetX = far; for (let i = 0; i < n; i++) g.drawImage(img, -far, 0); g.shadowColor = 'transparent'; };
    glow(flat, 0.7, tone[1], 2); glow(line, 0.34, tone[1], 2); glow(line, 0.12, tone[1], 2); g.drawImage(silhouette(line, tone[1]), 0, 0); glow(core, 0.05, tone[2], 2); g.drawImage(silhouette(core, '#ffffff'), 0, 0);
    q.drawImage(L, pad, pad, w, h);
    return { neon, sign, pad, lw: w, lh: h, lx: wide ? Math.max(W * 0.05, W * 0.27 - w / 2) : (W - w) / 2, ly: wide ? H * 0.4 - h / 2 : H * 0.085 };
  },
  // 아래에 늘어놓는 여덟 얼굴. [어두운 그림, 밝은 그림]
  faces({ W, H, wide, lw, lx }) {
    const n = this.list.length, all = wide ? Math.min(lw * 1.02, W * 0.5) : W * 0.9, gap = all * 0.012, w = (all - gap * (n - 1)) / n, h = Math.min(w * 1.25, H * 0.15), cut = w * 0.22, x0 = wide ? lx + lw / 2 - all / 2 : (W - all) / 2, y = wide ? H * 0.66 : H * 0.76;
    return this.list.map((kit, i) => {
      const at = Cutin.FACE[kit.id] || { x: 0.5, y: 0.45 }, [c, g] = makeCanvas(Math.ceil(w + cut), Math.ceil(h)), s = (w * 2.5) / kit.cut.width, q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, kit.cutTone[0]); q.addColorStop(1, kit.cutTone[1]);
      g.beginPath(); for (const [a, b] of [[cut, 0], [w + cut, 0], [w, h], [0, h]]) g.lineTo(a, b); g.closePath(); g.clip(); g.fillStyle = q; g.fillRect(0, 0, w + cut, h); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(kit.cut, (w + cut) / 2 - kit.cut.width * s * at.x, h * 0.5 - kit.cut.height * s * at.y, kit.cut.width * s, kit.cut.height * s);
      return { kit, img: c, x: x0 + i * (w + gap) - cut / 2, y, w, h, cut, on: 0 };
    });
  },

  draw(dt) {
    if (!this.list?.length) return; const key = [innerWidth, innerHeight, devicePixelRatio].join();
    if (this.made?.key !== key) { this.made = this.build(this.list[this.n]); this.next = null; Cutin.size(this.made.W, this.made.H); }
    this.t += dt; if (!this.next && (this.leaving || (this.t > 1.2 && !this.held))) this.next = this.build(this.list[this.to]); // 다음 캐릭터는 미리 만들어 둔다
    if (this.t > 1.3 && !this.ready) this.ready = Arena.warm(this.maps[1], 6); // 다음 맵도 조금씩 구워 둔다. 다 되지 않았으면 이번에는 맵을 그대로 둔다
    if (this.t >= this.end && this.next) { // 띠가 닫힌 사이에 맵을 바꾼다
      const on = this.made.faces.map((f) => f.on); this.made = this.next; this.turn(this.to); this.made.faces.forEach((f, i) => { f.on = on[i]; });
      if (this.ready) { this.maps.push(this.maps.shift()); Arena.load(this.maps[0]); Game.last = performance.now(); } this.ready = false;
    }
    const m = this.made, { t } = this, out = clamp((t - this.end + 0.3) / 0.28, 0, 1), into = 1 - easeOut(clamp((t - 0.06) / 0.34, 0, 1)), open = easeOut(clamp(t / 0.16, 0, 1)) * (1 - out * out);
    Cutin.beams(t < 0.3 ? t : 0.3 + (t - 0.3) * 0.34, Math.min(open, 0.955), 0, m); this.paint(m, t, dt, { open, out, into });
  },
  paint(m, t, dt, { open, out, into }) {
    const { g } = Cutin, { W, H, wide, tone, slope, cx, cy, half, unit, L, face, halo, pad, shade, white } = m, a = -Math.atan(slope), lit = clamp(t / 0.6, 0, 1);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
    // 맵을 바꿀 때 어두워졌다 밝아진다. 로고와 글자 뒤는 늘 조금 어둡다
    const q = wide ? g.createLinearGradient(0, 0, W * 0.62, 0) : g.createLinearGradient(0, H, 0, 0); for (const [s, v] of wide ? [[0, 'b8'], [0.55, '80'], [1, '00']] : [[0, 'f0'], [0.3, 'a0'], [0.6, '00'], [0.8, '00'], [1, '70']]) q.addColorStop(s, '#0b0812' + v);
    const band = () => { g.beginPath(); for (const [x, s] of [[0, -1], [W, -1], [W, 1], [0, 1]]) g.lineTo(x, cy - (x - cx) * slope + half * open * s); g.closePath(); };
    const veil = Math.max(out, 1 - lit); g.save(); if (Cutin.gl) { g.beginPath(); g.rect(0, 0, W, H); g.moveTo(0, cy + cx * slope - half * open); for (const [x, s] of [[W, -1], [W, 1], [0, 1]]) g.lineTo(x, cy - (x - cx) * slope + half * open * s); g.closePath(); g.clip('evenodd'); } // 띠 안쪽은 비워 둔다
    g.fillStyle = q; g.fillRect(0, 0, W, H); if (veil > 0) { g.globalAlpha = veil; g.fillStyle = '#0b0812'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; } g.restore();
    if (open > 0.01) {
      g.save(); band(); g.clip();
      if (!Cutin.gl) { const c = g.createLinearGradient(cx - half * 0.5, 0, cx + half * 0.5, 0); c.addColorStop(0, tone[0]); c.addColorStop(0.5, tone[1]); c.addColorStop(1, tone[0]); g.fillStyle = c; g.fillRect(0, 0, W, H); }
      g.translate(cx, cy); g.rotate(a); g.globalAlpha = 0.5 * lit; const n = m.name, go = (t * unit * 0.05) % n.width; g.globalCompositeOperation = 'lighter'; // 띠를 따라 흐르는 이름
      for (let i = -2; i < 3; i++) g.drawImage(n, i * n.width + go, wide ? -m.thick * 0.98 : -m.thick * 0.95); g.restore();
    }
    // 캐릭터
    const drift = (t < this.STAY ? t - 2 : this.STAY - 2 + Math.sin((t - this.STAY) * 0.6) / 0.6) * unit * 0.008, // 오래 머물 때는 천천히 오간다
      far = into * unit * 0.5 + out * out * unit * -0.5, x = m.x + (far + drift) / L, y = m.y - (wide ? 0 : ((far + drift) * slope) / L), show = (t > 0.06 ? 1 : 0) * (1 - out);
    if (show > 0) {
      const put = (img, d, v) => { g.globalAlpha = v * show; g.drawImage(img, x + d, y - (wide ? 0 : d * slope), m.iw, m.ih); };
      g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 * show; g.drawImage(halo, x - pad, y - pad); g.globalCompositeOperation = 'source-over';
      const d = unit * (0.03 + into * 0.14); put(shade, d * 2, 0.22); put(shade, d, 0.4); put(t < 0.16 ? white : face, 0, 1);
      if (t >= 0.16 && t < 0.42) { g.globalCompositeOperation = 'lighter'; put(white, 0, 0.9 * (1 - (t - 0.16) / 0.26) ** 2); g.globalCompositeOperation = 'source-over'; }
    }
    g.globalAlpha = 1; if (!wide) { const c = g.createLinearGradient(0, H * 0.56, 0, H * 0.75); c.addColorStop(0, '#0b081200'); c.addColorStop(1, '#0b0812f0'); g.fillStyle = c; g.fillRect(0, H * 0.56, W, H * 0.44); }
    // 로고: 캐릭터가 바뀌면 네온이 한 번 깜박이고 켜져서 숨 쉬듯 밝아진다
    const nx = Math.round(m.lx - m.pad), ny = Math.round(m.ly - m.pad), on = t < 0.08 ? 0.15 : t < 0.14 ? 0.9 : t < 0.24 ? 0.3 : clamp(0.6 + (t - 0.24) * 2, 0, 1); g.globalAlpha = on; g.drawImage(m.neon, nx, ny); g.globalCompositeOperation = 'lighter'; g.globalAlpha = on * (0.2 + 0.14 * Math.sin(t * 2.4)); g.drawImage(m.neon, nx, ny); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(m.sign, nx, ny);
    // 얼굴 여덟: 지금 나온 캐릭터가 밝다
    for (const [i, f] of m.faces.entries()) {
      const here = i === this.shown; f.on += ((here ? 1 : i === this.hot ? 0.45 : 0) - f.on) * (1 - Math.exp(-dt * 12)); const up = f.on * f.h * 0.1, sx = Math.round(f.x), sy = Math.round(f.y - up);
      g.beginPath(); for (const [u, v] of [[f.cut, 0], [f.w + f.cut, 0], [f.w, f.h], [0, f.h]]) g.lineTo(sx + u, sy + v); g.closePath(); g.fillStyle = '#0b0812'; g.fill(); g.globalAlpha = 0.5 + 0.5 * f.on; g.drawImage(f.img, sx, sy); g.globalAlpha = 1; g.lineWidth = Math.max(1, unit * (0.0016 + f.on * 0.0026)); g.strokeStyle = f.on > 0.5 ? '#ffffff' : '#8f8da6'; g.stroke();
      if (here && !out) { g.globalAlpha = f.on; g.fillStyle = f.kit.cutTone[1]; g.fillRect(sx, sy + f.h + unit * 0.008, f.w * (this.held ? 1 : clamp(1 - (this.end - t) / this.STAY, 0, 1)), Math.max(2, unit * 0.006)); g.globalAlpha = 1; }
    }
    // 이름과 하는 일
    if (wide) { const c = g.createRadialGradient(W, H, 0, W, H, H * 0.42); c.addColorStop(0, '#0b0812e0'); c.addColorStop(0.45, '#0b0812a0'); c.addColorStop(1, '#0b081200'); g.fillStyle = c; g.fillRect(W - H * 0.42, H * 0.58, H * 0.42, H * 0.42); }
    const s = Math.round(Math.max(unit * 0.03, 13 * m.r)), e = (1 - into) * (1 - out); g.font = `800 ${s * 1.5}px ${this.font ||= getComputedStyle(document.body).fontFamily}`; g.textAlign = wide ? 'right' : 'center'; g.textBaseline = 'alphabetic'; g.globalAlpha = e; g.shadowColor = '#000'; g.shadowBlur = s * 0.5; g.fillStyle = '#ffffff';
    const tx = wide ? W - s * 2 : W / 2, ty = wide ? H - s * 3.2 : H * 0.735; g.fillText(m.kit.name, tx, ty - (wide ? 0 : s * 0.2)); g.font = `600 ${s * 0.95}px ${this.font}`; g.fillStyle = tone[2]; if (wide) g.fillText(m.kit.job, tx, ty + s * 1.5); g.shadowBlur = 0; g.globalAlpha = 1; g.textAlign = 'left';
  },
};
