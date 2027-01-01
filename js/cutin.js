'use strict';
/* 궁극기 컷인: 궁극기를 쓰면 얼굴과 외치는 말이 화면 가득 뜬다. 조종하는 사람의 화면에만 나오고, 봇이 쓸 때는 나오지 않는다.
   얼굴은 assets/cutin/이름.png, 외치는 말은 js/char_*.js 의 shout (| 에서 줄을 바꾼다), 색은 cutTone [어두운 색, 본래 색, 밝은 색, 가장 밝은 색] 이고 적지 않으면 캐릭터의 기술 색을 쓴다.
   떠 있는 동안은 싸움이 멈춘다. */
const Cutin = {
  LEN: 1.25, RUN: 300, RISE: 120, // 떠 있는 시간(초), 빗금이 되풀이되는 간격(도트)
  on: null, made: null,

  show(kit) {
    if (!kit.cut || !kit.shout) return;
    this.ready(kit); this.on = { kit, t: 0, said: 0, shake: 0 }; document.body.classList.add('cutin');
    Sound.cutin();
  },
  stop() { this.on = null; document.body.classList.remove('cutin'); },
  update(dt) {
    const q = this.on, { chars } = this.made; q.t += dt; q.shake = Math.max(0, q.shake - dt * 30);
    while (q.said < chars.length && q.t >= chars[q.said].at + 0.07) { const c = chars[q.said++]; q.shake = Math.max(q.shake, c.big ? 4 : 2); Sound.shout(c.big); }
    if (q.t >= this.LEN) this.stop();
  },

  // 그림을 미리 만들어 둔다. 화면 크기나 캐릭터가 바뀌면 다시 만든다
  ready(kit) {
    const key = [kit.id, View.w, View.h].join(); if (this.made?.key === key || !kit.cut) return;
    const k = Math.max(1, Math.floor((View.h / 428) * 0.85)), w = Math.ceil(View.w / k), h = Math.ceil(View.h / k), tone = kit.cutTone || [mixed(kit.ghost, COLOR.ink, 0.62), kit.ghost, kit.glow, kit.sparks[0]];
    this.made = { key, k, tone, back: this.streaks(w, h, tone), lines: this.streaks(w, h, tone, true), shade: silhouette(kit.cut, tone[2]), white: silhouette(kit.cut, COLOR.white), ...this.words(kit, tone) };
  },
  /* 비스듬히 흐르는 빗금 무늬. (RUN, -RISE) 만큼 옮기면 처음과 이어져서 끝없이 흐른다. only: 빈 바탕에 흰 줄만 */
  streaks(w, h, [deep, main, light, pale], only = false) {
    const L = Math.hypot(this.RUN, this.RISE), cx = this.RUN / L, cy = this.RISE / L, mid = (w / 2) * cy + (h / 2) * cx, half = (h / 2) * cx + 20, hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); };
    const rows = new Map(), row = (r) => { // 한 줄의 성질
      let q = rows.get(r); if (q) return q; const a = hash(r), b = hash(r + 500), c = hash(r + 900);
      rows.set(r, (q = { wob: (a - 0.5) * 0.24, amp: 0.05 + b * 0.16, ph: c * TAU, from: hash(r + 70) * L, len: L * (0.08 + 0.5 * hash(r + 210) ** 2), kind: hash(r + 333), lit: hash(r + 777) })); return q;
    };
    const dark = mixed(deep, COLOR.ink, 0.55), ink = COLOR.ink;
    return bake(w + this.RUN, h + this.RISE, (x, y) => {
      const u = x * cx - y * cy, v = x * cy + y * cx, q = row(Math.floor(v / 2)), at = (((u - q.from) % L) + L) % L, run = at < q.len;
      if (only) return q.lit > 0.93 && run && (at > q.len * 0.3 || (Math.floor(v) & 1)) ? (q.lit > 0.965 ? '#ffffff' : pale) : null;
      const V = (v - mid) / half + q.wob * 0.7 + Math.sin((u / L) * TAU * 2 + q.ph) * q.amp; // 찢긴 듯 들쭉날쭉한 경계
      if (V < -0.72) return run && q.kind > 0.8 ? deep : ink;
      if (V < -0.5) return run && q.kind > 0.45 ? main : run ? deep : dark;
      if (V < -0.4) return q.kind > 0.3 ? '#ffffff' : pale;
      if (V < 0.42) return run ? (q.kind > 0.86 ? pale : q.kind > 0.62 ? light : q.kind < 0.3 ? deep : main) : bayer(x, y) < 0.5 - V * 0.5 ? main : mixed(main, deep, 0.5);
      if (V < 0.54) return q.kind > 0.25 ? '#ffffff' : light;
      if (V < 0.74) return run ? deep : dark;
      return run && q.kind > 0.86 ? main : ink;
    });
  },
  // 외치는 말을 한 글자씩 붓으로 쓴 것처럼 굽고 자리를 정한다
  words(kit, tone) {
    const rows = kit.shout.split('|'), wide = View.w > View.h, unit = (c) => (c === ' ' ? 0.38 : /[!?,.]/.test(c) ? 0.5 : 0.94), long = Math.max(...rows.map((l, i) => [...l].reduce((s, c) => s + unit(c), 0.5) + (i ? 0.6 : 0)));
    const size = Math.round(Math.min(wide ? 66 : 104, (View.w * (wide ? 0.58 : 0.9)) / long, (View.h * 0.5) / (rows.length * 1.15))), chars = [], slope = -0.1; let at = 0.24;
    const left = wide ? View.w * 0.04 : (View.w - long * size) / 2, top = wide ? View.h * 0.66 - (rows.length - 2) * size * 0.5 : View.h * 0.2;
    rows.forEach((l, i) => {
      let x = left + (i ? size * 0.6 : 0); const y = top + i * size * 1.12;
      [...l].forEach((c, n) => { const big = n === 0, s = Math.round(size * (big ? 1.24 : 0.94 + ((n * 7) % 3) * 0.05)), w = unit(c) * size * (big ? 1.2 : 1); if (c !== ' ') { chars.push({ img: this.glyph(c, s, tone, n + i * 9), x: x + w / 2, y: y + (x - left + w / 2) * slope, at, big }); at += 0.026; } x += w; });
    });
    const [c, g] = makeCanvas(160, 26); g.font = `800 15px ${getComputedStyle(document.body).fontFamily}`; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(kit.names.ult, 3, 13); const px = g.getImageData(0, 0, 160, 26).data, tw = Math.ceil(g.measureText(kit.names.ult).width) + 6;
    return { chars, tag: { img: bake(tw, 26, (x, y) => (px[(y * 160 + x) * 4 + 3] > 110 ? '#ffffff' : null)), x: left + 4, y: top - size * 0.95 - 16 } };
  },
  glyph(ch, size, [deep, main, light, pale], seed) {
    const S = Math.ceil(size * 1.5), [c, g] = makeCanvas(S, S), jag = (n) => { const s = Math.sin(n * 91.7 + seed * 13.3) * 4375.5; return s - Math.floor(s) - 0.5; };
    g.setTransform(1, -0.1 + jag(1) * 0.08, -0.2, 1, S / 2, S / 2); g.font = `900 ${size}px ${getComputedStyle(document.body).fontFamily}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(ch, 0, size * 0.04);
    const d = g.getImageData(0, 0, S, S).data, on = new Uint8Array(S * S), get = (x, y) => x >= 0 && y >= 0 && x < S && y < S && on[y * S + x];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { // 가장자리를 거칠게 찢는다
      const X = Math.round(x + jag((y >> 1) + 3) * size * 0.028), Y = Math.round(y + jag((x >> 1) + 70) * size * 0.028); on[y * S + x] = X >= 0 && Y >= 0 && X < S && Y < S && d[(Y * S + X) * 4 + 3] > 120 ? 1 : 0;
    }
    const near = (x, y, r) => { for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (u * u + v * v <= r * r + 1 && get(x + u, y + v)) return true; return false; }, r = Math.max(2, Math.round(size / 18));
    return bake(S, S, (x, y) => {
      if (get(x, y)) { const k = (y - S / 2) / size + 0.5 + (bayer(x, y) - 0.5) * 0.16, dry = jag(((x * 0.35 + y) | 0) + 200) > 0.44 && k > 0.6; return dry ? main : k < 0.46 ? '#ffffff' : k < 0.78 ? pale : light; } // 아래로 갈수록 색이 짙고, 붓이 마른 자국이 남는다
      return near(x, y, r) ? COLOR.ink : near(x, y, r + 2) ? deep : null;
    });
  },

  draw(g, w, h) {
    const q = this.on; if (!q) return; this.ready(q.kit);
    const { k, back, lines, shade, white, chars, tag, tone } = this.made, { kit, t } = q, out = clamp((t - this.LEN + 0.17) / 0.17, 0, 1), open = easeOut(clamp(t / 0.1, 0, 1)) * (1 - out ** 2), slope = -this.RISE / this.RUN, T = (h / 2 + (w / 2) * -slope + 6) * open;
    const jx = q.shake ? Math.round(rand(-q.shake, q.shake)) : 0, jy = q.shake ? Math.round(rand(-q.shake, q.shake)) : 0;
    g.save(); g.beginPath(); for (const [x, s] of [[-4, -1], [w + 4, -1], [w + 4, 1], [-4, 1]]) g.lineTo(x, h / 2 + (x - w / 2) * slope + T * s); g.closePath(); g.clip(); // 빗금을 따라 열리고 닫히는 창
    const flow = (img, speed) => { const s = (t * speed) % 1; g.drawImage(img, Math.round((-1 + s) * this.RUN) * k, Math.round(-s * this.RISE) * k, img.width * k, img.height * k); };
    flow(back, 1.6); flow(lines, 4.3);
    // 얼굴: 왼쪽 아래에서 튀어나와 천천히 밀려간다
    const img = kit.cut, size = (460 * k) / img.height, iw = img.width * size, ih = img.height * size, into = 1 - easeOut(clamp((t - 0.05) / 0.2, 0, 1)), go = -into * 320 * k + t * 10 * k + out ** 2 * 200;
    const x = Math.round((w > h ? w * 0.645 : w * 0.52) - iw * 0.52 + go) + jx, y = Math.round((h >= ih ? h - ih : Math.max(h - ih, h * 0.48 - 233 * k)) + 8 * k + go * slope) + jy;
    if (size < 1) g.imageSmoothingEnabled = true;
    if (t > 0.05) { for (const [d, a] of [[30, 0.35], [14, 0.7]]) { g.globalAlpha = a; g.drawImage(shade, x - Math.round(d * k * (1 + into * 3)), y - Math.round(d * k * slope * (1 + into * 3)), iw, ih); } g.globalAlpha = 1; g.drawImage(t < 0.15 ? white : img, x, y, iw, ih); }
    g.imageSmoothingEnabled = false;
    if (t < 0.06 || (t > 0.13 && t < 0.16)) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); }
    // 기술 이름
    const e = easeOut(clamp((t - 0.2) / 0.12, 0, 1)); if (e > 0) { const tw = tag.img.width + 24, tx = Math.round(tag.x - (1 - e) * 200), ty = Math.round(tag.y); Hud.plate(g, tx - 2, ty - 1, tw + 4, 24, 9, COLOR.ink); Hud.plate(g, tx, ty + 1, tw, 20, 8, tone[1]); g.drawImage(tag.img, tx + 12, ty - 2); }
    for (const c of chars) { // 글자: 크게 나타나 박힌다
      const p = (t - c.at) / 0.07; if (p < 0) continue; const s = p < 1 ? lerp(2.4, 1, p * p) : 1, W = c.img.width * s, sh = p < 2 ? jx : 0; g.globalAlpha = p < 1 ? 0.4 + p * 0.6 : 1;
      g.drawImage(c.img, Math.round(c.x - W / 2) + sh + Math.round(out * 260), Math.round(c.y - W / 2 + out * 260 * slope) + (p < 2 ? jy : 0), Math.round(W), Math.round(W));
    }
    g.globalAlpha = 1; g.restore();
    if (T > 1 && (open < 0.98 || out)) for (const s of [-1, 1]) dotLine(g, -4, h / 2 - (w / 2 + 4) * slope + T * s, w + 4, h / 2 + (w / 2 + 4) * slope + T * s, '#ffffff', 3);
  },
};
function mixed(a, b, k) { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v * (1 - k) + B[i] * k).toString(16).padStart(2, '0')).join(''); }
