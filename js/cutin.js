'use strict';
/* 궁극기 컷인: 궁극기를 쓰면 화면 가운데를 지나는 띠에 캐릭터와 외치는 말이 뜨고, 그 뒤의 게임 화면은 흐려진다. 조종하는 사람의 화면에만 나오고, 봇이 쓸 때는 나오지 않는다.
   그림은 assets/cutin/이름.webp (배경이 투명한 그림), 외치는 말은 js/char_*.js 의 shout (| 에서 줄을 바꾼다), 색은 cutTone [깊은 색, 본래 색, 밝은 색, 곁들이는 색].
   게임의 도트 화면과 따로, 기기의 본래 해상도로 그리는 캔버스 둘을 쓴다: #beam 은 WebGL 로 그리는 빛줄기, #cut 은 그 위의 캐릭터와 글자. 떠 있는 동안은 싸움이 멈춘다.
   온라인 대전에서는 남의 화면까지 멈출 수 없으므로, 화면 위쪽을 지나는 가는 띠(slim)로 짧게 뜨고 싸움은 그대로 이어진다. */
const Cutin = {
  get LEN() { return this.slim ? 1.05 : 1.3; }, // 떠 있는 시간(초)
  get slim() { return World.online; },
  on: null, made: null, gl: null, g: null,
  // 그림 안에서 얼굴의 자리(가로, 세로 비율)와 크기. top: 머리 위가 그림틀에 잘려 있어서 화면 위쪽에 붙인다
  FACE: {
    noir: { x: 0.635, y: 0.44 }, yuri: { x: 0.56, y: 0.42 }, nix: { x: 0.61, y: 0.45, size: 1.1, top: true }, alice: { x: 0.66, y: 0.47 },
    zero: { x: 0.63, y: 0.53, size: 1.06, top: true }, eva: { x: 0.61, y: 0.46, size: 1.04, top: true }, frost: { x: 0.58, y: 0.52 }, thorn: { x: 0.58, y: 0.52 },
    fang: { x: 0.64, y: 0.42, size: 1.05 }, granite: { x: 0.6, y: 0.44, size: 1.05 },
  },

  show(kit) {
    if (!kit.cut || !kit.shout) return;
    this.ready(kit); this.on = { kit, t: 0, said: 0, shake: 0 }; document.body.classList.add('cutin'); document.body.classList.toggle('slim', this.slim);
    Sound.cutin();
  },
  stop() { this.on = null; document.body.classList.remove('cutin'); },
  update(dt) {
    const q = this.on, { chars } = this.made; q.t += dt; q.shake = Math.max(0, q.shake - dt * 30);
    while (q.said < chars.length && q.t >= chars[q.said].at + 0.07) { const c = chars[q.said++]; q.shake = Math.max(q.shake, c.big ? 4 : 2); Sound.shout(c.big); }
    if (q.t >= this.LEN) this.stop();
  },

  // 캔버스 둘의 크기. 시작 화면(js/title.js)도 같은 캔버스를 쓴다
  size(W, H) {
    if (!this.g) { this.g = document.getElementById('cut').getContext('2d'); this.gl = this.light(document.getElementById('beam')); }
    for (const c of [this.g.canvas, this.gl?.canvas]) if (c) { c.width = W; c.height = H; }
  },
  // 미리 만들어 둔다. 화면 크기나 캐릭터가 바뀌면 다시 만든다
  ready(kit) {
    const cw = innerWidth, ch = innerHeight, { slim } = this, key = [kit.id, cw, ch, devicePixelRatio, slim].join(); if (this.made?.key === key || !kit.cut) return;
    const r = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (cw * ch))), W = Math.round(cw * r), H = Math.round(ch * r), flat = W > H, wide = flat && !slim, tone = kit.cutTone;
    this.size(W, H);
    // 빛줄기가 지나는 띠: 화면 높이의 절반쯤 되는 가운데, 온라인 대전은 위쪽의 가는 띠
    const slope = wide ? 0.1 : slim && flat ? 0.05 : slim ? 0.1 : 0.13, cy = H * (wide ? 0.48 : slim ? 0.235 : 0.44), half = wide ? Math.min(H * 0.22, W * 0.17) : Math.min(H * (slim ? 0.135 : 0.24), W * (slim ? 0.3 : 0.46)), unit = half * 2;
    const at = this.FACE[kit.id] || { x: 0.5, y: 0.45 }, tall = unit * (at.size || 1) * (slim ? 1.7 : wide ? 1.6 : 1.36), k = tall / kit.cut.height, iw = Math.ceil(kit.cut.width * k), ih = Math.ceil(tall);
    const fx = W * (wide ? 0.64 : flat ? 0.6 : slim ? 0.68 : 0.62), x = fx - iw * at.x, y = cy + half * (slim ? 0.1 : wide ? 0 : -0.16) - (fx - W / 2) * (slim ? 0 : slope) - ih * at.y, head = { x: fx, y: y + ih * at.y };
    this.made = { key, W, H, r, wide, slim, rim: 1, veil: 0, pop: at.top || slim ? 0 : unit * 0.5, tone, slope, cy, half, unit, x, y, iw, ih, head, ...this.cast(kit.cut, iw, ih, unit, tone), ...this.words(kit, tone, W, H, { wide, slim, flat, slope, cy, half }), ray: this.ray(unit, tone) };
    this.beams(0, 0, 0); this.paint(kit, 0.3); this.g.clearRect(0, 0, W, H); // 처음 뜰 때 끊기지 않게 한 번 그려 둔다
  },
  // 캐릭터: 쓸 크기로 줄인 그림, 둘레에 번지는 빛, 지나간 자리에 남는 그림자
  cast(img, w, h, unit, [deep, main, light]) {
    const [face, f] = makeCanvas(w, h); f.imageSmoothingEnabled = true; f.imageSmoothingQuality = 'high'; f.drawImage(img, 0, 0, w, h);
    const tint = (color) => silhouette(face, color), pad = Math.round(unit * 0.16), [halo, a] = makeCanvas(w + pad * 2, h + pad * 2), solid = tint(main);
    for (const [blur, color, n] of [[0.11, main, 1], [0.045, light, 1], [0.012, '#ffffff', 1]]) { a.shadowColor = color; a.shadowBlur = unit * blur; a.shadowOffsetX = w * 4; for (let i = 0; i < n; i++) a.drawImage(solid, pad - w * 4, pad); }
    // 뒤에서 오는 빛이 몸 가장자리에 맺힌다
    const [rim, e] = makeCanvas(w, h), s = unit * 0.006; e.drawImage(tint(light), 0, 0); e.globalCompositeOperation = 'destination-out'; e.shadowColor = '#000'; e.shadowBlur = unit * 0.01; e.shadowOffsetX = w * 4 - s; e.shadowOffsetY = s * 1.4; e.drawImage(solid, -w * 4, 0);
    f.globalCompositeOperation = 'lighter'; f.globalAlpha = 0.5; f.drawImage(rim, 0, 0);
    return { face, halo, pad, shade: solid, white: tint('#ffffff') };
  },
  // 앞을 스치는 빛줄기 하나. 꼬리는 가늘고 머리는 밝다
  ray(unit, [deep, main, light]) {
    const w = Math.round(unit * 1.1), h = Math.round(unit * 0.09), [c, g] = makeCanvas(w, h), m = h / 2;
    const lens = (t, x0, fill, blur, color) => { g.shadowColor = color; g.shadowBlur = blur; g.fillStyle = fill; g.beginPath(); g.moveTo(w * x0, m); g.quadraticCurveTo(w * 0.72, m - t, w * 0.93, m); g.quadraticCurveTo(w * 0.72, m + t, w * x0, m); g.fill(); };
    const fade = (color) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0.05, color + '00'); q.addColorStop(0.7, color + 'ff'); q.addColorStop(0.95, color + 'ff'); return q; };
    lens(h * 0.16, 0.04, fade(main), h * 0.3, main); lens(h * 0.1, 0.15, fade(light), h * 0.14, light); lens(h * 0.05, 0.3, fade('#ffffff'), 0, '#ffffff'); return c;
  },

  // 외치는 말을 한 글자씩 붓으로 쓴 것처럼 굽고 자리를 정한다
  words(kit, tone, W, H, { wide, slim, flat, slope, cy, half }) {
    const font = getComputedStyle(document.body).fontFamily, rows = kit.shout.split('|'), unit = (c) => (c === ' ' ? 0.36 : /[!?,.]/.test(c) ? 0.46 : 0.93), long = Math.max(...rows.map((l, i) => [...l].reduce((s, c) => s + unit(c), 0.4) + (i ? 0.6 : 0)));
    const size = Math.round(Math.min(half * (slim ? 0.52 : wide ? 0.46 : 0.35), (W * (wide ? 0.44 : slim ? (flat ? 0.4 : 0.56) : 0.9)) / long)), chars = []; let at = 0.24;
    const left = wide ? W * 0.1 : slim ? Math.max(W * 0.03, W * (flat ? 0.46 : 0.6) - long * size) : (W - long * size) / 2, top = slim ? cy + half * 0.34 - (rows.length - 1) * size * 0.55 : cy + half * (wide ? 0.84 : 1.02) + (W / 2 - left) * slope * 0.7 - (rows.length - 1) * size * 1.1; // 글자 가운데의 높이
    rows.forEach((l, i) => {
      let x = left + (i ? size * 0.6 : 0); const y = top + i * size * 1.1;
      [...l].forEach((c, n) => { const big = n === 0, s = Math.round(size * (big ? 1.26 : 0.95 + ((n * 7) % 3) * 0.05)), w = unit(c) * size * (big ? 1.2 : 1); if (c !== ' ') { chars.push({ img: this.glyph(c, s, tone, n + i * 9, font), x: x + w / 2, y: y - (x - left + w / 2) * slope * 0.62, at, big }); at += 0.026; } x += w; });
    });
    // 기술 이름
    const s = Math.round(size * 0.31), [, m] = makeCanvas(4, 4); m.font = `800 ${s}px ${font}`; const tw = m.measureText(kit.names.ult).width, pw = Math.ceil(tw + s * 3.4), ph = Math.ceil(s * 1.75), p = s, [tag, g] = makeCanvas(pw + p * 2, ph + p * 2), fill = g.createLinearGradient(p, 0, p + pw, 0);
    fill.addColorStop(0, tone[1]); fill.addColorStop(0.62, tone[1]); fill.addColorStop(1, tone[1] + '00'); g.beginPath(); for (const [x, y] of [[ph * 0.3, 0], [pw, 0], [pw - ph * 0.3, ph], [0, ph]]) g.lineTo(p + x, p + y); g.closePath(); g.fillStyle = fill; g.shadowColor = tone[1]; g.shadowBlur = s * 0.7; g.fill();
    g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.fillRect(p + ph * 0.3, p, pw * 0.5, Math.max(1, s * 0.07)); g.font = `800 ${s}px ${font}`; g.textBaseline = 'middle'; g.shadowColor = tone[0]; g.shadowBlur = s * 0.25; g.fillText(kit.names.ult, p + s * 0.95, p + ph * 0.54);
    return { chars, size, tag: { img: tag, x: left - p, y: top - size * 1.02 - ph - p } };
  },
  glyph(ch, size, [deep, main, light], seed, font) {
    const S = Math.ceil(size * 2.1), pose = (g) => { g.setTransform(1, -0.1 + (hash(1) - 0.5) * 0.07, -0.2, 1, S / 2, S / 2); g.font = `900 ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; }, hash = (n) => { const s = Math.sin(n * 91.7 + seed * 13.3) * 4375.5; return s - Math.floor(s); };
    const [c, g] = makeCanvas(S, S), [top, t] = makeCanvas(S, S), y = size * 0.04; pose(g); pose(t);
    g.shadowColor = main; g.shadowBlur = size * 0.42; g.strokeStyle = deep; g.lineWidth = size * 0.17; g.strokeText(ch, 0, y); g.shadowBlur = size * 0.16; g.strokeText(ch, 0, y); g.shadowBlur = 0; // 바깥으로 번지는 빛과 짙은 테
    g.strokeStyle = main; g.lineWidth = size * 0.07; g.strokeText(ch, 0, y); g.fillStyle = main; g.fillText(ch, 0, y);
    const q = t.createLinearGradient(0, -size * 0.45, 0, size * 0.5); q.addColorStop(0, '#ffffff'); q.addColorStop(0.55, '#ffffff'); q.addColorStop(1, light); t.fillStyle = q; t.fillText(ch, 0, y);
    t.globalCompositeOperation = 'destination-out'; // 붓이 마르며 갈라진 자국
    for (let i = 0; i < 4; i++) { const v = (hash(i + 5) - 0.35) * size * 0.8, u = (hash(i + 20) - 0.5) * size * 0.8, l = size * (0.3 + hash(i + 40) * 0.5), d = size * (0.008 + hash(i + 60) * 0.014); t.beginPath(); t.moveTo(u - l, v + l * 0.16); t.quadraticCurveTo(u, v - d, u + l, v - l * 0.16); t.quadraticCurveTo(u, v + d, u - l, v + l * 0.16); t.fill(); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(top, 0, 0); return c;
  },

  /* 빛줄기 셰이더. 점을 찍지 않고 선까지의 거리로 밝기를 재기 때문에 어느 해상도에서나 매끈하다. 밝은 곳은 색을 더해 가다 하얗게 타오른다 */
  light(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return null;
    const FS = `#version 300 es
      precision highp float;
      uniform vec2 size, mid, face; uniform vec4 view; // view: 시간, 열린 정도, 띠의 반 높이, 단위 길이
      uniform vec2 dir; uniform vec3 deep, tone, lite, side; uniform vec2 back; // back: 띠의 테두리가 늘 빛나는지, 띠 바깥을 어둡게 하는지
      out vec4 o;
      float h1(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fb(vec2 p) { return vn(p) * .55 + vn(p * 2.1 + 7.3) * .29 + vn(p * 4.3 + 3.1) * .16; }
      // 한 줄에 하나씩 달리는 빛: x 는 뜨거운 심, y 는 번지는 빛
      vec2 rays(float u, float v, float n, float speed, float seed, float some, float w0) {
        float y = v * n, id = floor(y); vec2 sum = vec2(0);
        for (float k = -1.; k <= 1.; k++) {
          float r = id + k + seed, a = h1(r), b = h1(r + 71.3), c = h1(r + 153.7); if (a > some) continue;
          float len = mix(.9, 2.6, b), x = fract(u / len - view.x * speed * (.6 + c) / len + a * 9.), tail = x * x * smoothstep(1., .9, x);
          float d = abs(y - (id + k + .5 + (c - .5) * .8)) / n, w = w0 * mix(.35, 1.6, b * b) * (.25 + .75 * x) * smoothstep(1.01, .86, x), thin = 1.2 / view.w; tail *= min(1., w / thin); w = max(w, thin); // 한 픽셀보다 가늘어지면 대신 흐려진다
          sum += vec2(exp(-d * d / (w * w)), (w * .9) / (d + w * 1.3) * exp(-d / (w * 13.))) * tail * (.5 + .5 * c);
        }
        return sum;
      }
      void main() {
        vec2 f = gl_FragCoord.xy, p = (f - mid) / view.w, q = (f - face) / view.w; vec2 nrm = vec2(-dir.y, dir.x);
        float t = view.x, u = dot(p, dir), v = dot(p, nrm), edge = view.z * view.y - abs((f - mid).y - (f - mid).x * dir.y / dir.x), px = view.w / 720.;
        // 바탕: 비단처럼 흐르는 빛
        float warp = fb(vec2(u * .9 - t * 1.1, v * 2.2)), a = fb(vec2(u * .75 - t * 2.6, v * 8. + warp * 2.4)), b = fb(vec2(u * 1.6 - t * 4.2 + 9., v * 17. + warp * 3.));
        float silk = pow(1. - abs(a * 2. - 1.), 5.), fine = pow(1. - abs(b * 2. - 1.), 9.), belt = exp(-pow(abs(v + .03 + (warp - .5) * .16) / .33, 2.4)), far = exp(-dot(q, q) * 2.2);
        vec3 c = deep * (.35 + .8 * warp) + tone * (.02 + .3 * a * a) * belt;
        c += tone * silk * (.1 + .85 * belt) + mix(tone, lite, .6) * fine * belt * .8;
        c += mix(tone, lite, .3) * far * (.3 + .3 * warp); // 캐릭터 뒤에서 터지는 빛
        // 달리는 빛줄기: 멀고 가는 것부터 가깝고 굵은 것까지
        vec2 r1 = rays(u, v, 26., 2.6, 3., .62, .0011), r2 = rays(u, v, 11., 3.6, 40., .6, .0024), r3 = rays(u + .3, v, 4.6, 4.8, 90., .6, .0052);
        c += lite * (r1.x * .9 + r1.y * .5) + mix(tone, side, .55) * r2.y * 1.5 + vec3(1.) * r2.x * 1.5 + tone * r3.y * 2.6 + side * r3.y * .5 + vec3(1.) * r3.x * 2.4;
        // 레이저 세 줄이 캐릭터의 위아래를 지난다
        for (float i = 0.; i < 3.; i++) { float big = i < 2. ? 1. : .45, cv = (i < 1. ? -.285 : i < 2. ? .27 : .395) + .006 * sin(u * 6. - t * 26. + i * 2.) + (fb(vec2(u * 2.2 - t * 6. + i * 31., i * 9.)) - .5) * .026, d = abs(v - cv), on = smoothstep(.0, .16, t - .03 - i * .05);
          float beat = .8 + .35 * fb(vec2(u * 7. - t * 24., i * 13.)), w = (.0032 + .0075 * pow(fb(vec2(u * 2.6 - t * 9., i * 17.)), 1.5)) * mix(.6, 1., big);
          c += (vec3(1.) * exp(-d * d / (w * w)) * 3.2 + mix(vec3(1.), lite, .7) * exp(-d / (w * 2.2)) * 1.1 + lite * .0085 / (d + .0075) * exp(-d * 8.) * 1.1 + tone * (exp(-d * 9.) * .75 + exp(-d * 26.) * .7)) * on * big * beat; }
        // 흩날리는 불티
        for (float i = 0.; i < 2.; i++) { vec2 g = vec2(u * (3.2 + i * 2.2) - t * (4. + i * 3.), v * (15. + i * 11.)), id = floor(g), l = fract(g) - .5; float s = h2(id + i * 50.); vec2 e = l - (vec2(h2(id + 3.7), h2(id + 9.1)) - .5) * .7; c += step(.72, s) * mix(lite, side, h2(id + 5.)) * exp(-(e.x * e.x * 30. + e.y * e.y * 190.)) * 1.6 * (.5 + .5 * sin(t * 30. + s * 60.)); }
        c *= mix(.62, 1., smoothstep(1.15, .25, length(p * vec2(size.y / size.x * 1.2, 1.)))); c += lite * exp(-t * 16.) * 1.4; // 가장자리는 어둡게, 처음에는 번쩍
        c = 1. - exp(-c * 1.5); c += (h2(f + t) - .5) / 255.;
        float in_ = smoothstep(0., 1.5, edge), rim = back.x + (1. - smoothstep(.96, 1., view.y)); rim = min(1., rim) * step(.002, view.y);
        vec3 hot = (vec3(1.) * exp(-edge * edge / (px * px * 7.)) + lite * exp(-abs(edge) / (px * 7.)) * .9 + tone * exp(-abs(edge) / (px * 26.)) * .7) * rim;
        o = vec4(min(c * in_ + hot, 1.), max(in_, max(back.y * .62 * view.y, min(1., max(hot.r, max(hot.g, hot.b))) * .6)));
      }`;
    const build = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, pg = gl.createProgram();
    gl.attachShader(pg, build(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }')); gl.attachShader(pg, build(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pg);
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) { console.warn('컷인 셰이더:', gl.getProgramInfoLog(pg)); return null; }
    gl.at = {}; for (const n of ['size', 'mid', 'face', 'view', 'dir', 'deep', 'tone', 'lite', 'side', 'back']) gl.at[n] = gl.getUniformLocation(pg, n);
    canvas.addEventListener('webglcontextlost', () => { this.gl = null; }); gl.useProgram(pg); gl.bindVertexArray(gl.createVertexArray()); return gl;
  },
  beams(t, open, out, m = this.made) {
    const { gl } = this; if (!gl) return; const u = gl.at, L = Math.hypot(1, m.slope), c = (n, v) => gl.uniform3f(u[n], ...rgb(v).map((q) => (q / 255) ** 1.6));
    gl.viewport(0, 0, m.W, m.H); gl.uniform2f(u.size, m.W, m.H); gl.uniform2f(u.mid, m.cx ?? m.W / 2, m.H - m.cy); gl.uniform2f(u.face, m.head.x, m.H - m.head.y); gl.uniform4f(u.view, t + out * 0.12, open, m.half, m.unit); gl.uniform2f(u.dir, 1 / L, m.slope / L); gl.uniform2f(u.back, m.rim ?? (m.wide ? 0 : 1), m.veil ?? (m.wide ? 0 : 1));
    m.tone.forEach((v, i) => c(['deep', 'tone', 'lite', 'side'][i], v));
    if (m === this.made) { const far = m.half + m.unit * 0.25 + (m.slope * m.W) / 2, low = Math.max(0, Math.floor(m.H - m.cy - far)); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, low, m.W, Math.min(m.H, Math.ceil(m.H - m.cy + far)) - low); } else gl.disable(gl.SCISSOR_TEST); // 컷인은 띠의 둘레만 계산한다. 나머지는 어차피 투명하다
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  },

  draw() {
    const q = this.on; if (!q) return; const { g } = View; if (!this.slim) q.blur ||= this.blur(); this.ready(q.kit);
    const t = q.t, out = clamp((t - this.LEN + 0.17) / 0.17, 0, 1), open = easeOut(clamp(t / 0.1, 0, 1)) * (1 - out ** 2);
    if (q.blur) { const k = 1.02 + t * 0.012, { w, h } = View; g.save(); g.globalAlpha = Math.min(1, open); g.imageSmoothingEnabled = true; g.drawImage(q.blur, (w - w * k) / 2, (h - h * k) / 2, w * k, h * k); g.globalAlpha *= 0.3; g.fillStyle = '#0b0812'; g.fillRect(0, 0, w, h); g.restore(); }
    q.full = !!q.blur && open === 1; this.beams(t, open, out); this.paint(q.kit, t, open, out, q.shake);
  },
  // 지금 게임 화면을 흐리게 만든 그림. 작게 줄였다가 차례로 키우면 부드럽게 번진다. 싸움이 멈춰 있으므로 한 번만 만든다
  blur() {
    const W = View.canvas.width, H = View.canvas.height, size = (n) => [Math.max(2, Math.round(W / n)), Math.max(2, Math.round(H / n))]; const soft = (n) => { const [c, g] = makeCanvas(...size(n)); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return [c, g]; }; let [from, g] = soft(3);
    for (const c of [GL.gl && GL.canvas, View.canvas]) if (c) g.drawImage(c, 0, 0, from.width, from.height);
    for (const n of [6, 12, 20, 12, 6, 3]) { const [c, q] = soft(n); q.drawImage(from, 0, 0, c.width, c.height); from = c; }
    return from;
  },
  paint(kit, t, open = 1, out = 0, shake = 0) {
    const { g, made: m } = this, { W, H, r, wide, tone, slope, cy, half, unit, face, halo, pad, shade, white, chars, tag, ray } = m, T = half * open;
    const jx = shake ? rand(-shake, shake) * r : 0, jy = shake ? rand(-shake, shake) * r : 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); if (open < 0.01) return;
    const slit = (pop) => { g.restore(); g.save(); g.beginPath(); for (const [x, s] of [[0, -1], [W, -1], [W, 1], [0, 1]]) g.lineTo(x, cy - (x - W / 2) * slope + T * s - (s < 0 ? pop * open : 0)); g.closePath(); g.clip(); }; // 빛줄기를 따라 열리고 닫히는 창. pop 만큼 위로 넘칠 수 있다
    g.save(); slit(0);
    if (!this.gl) { const q = g.createLinearGradient(0, cy - half, W * 0.3, cy + half); q.addColorStop(0, tone[0]); q.addColorStop(0.5, tone[1]); q.addColorStop(1, tone[0]); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    const streak = (i, n, band, alpha) => { const a = Math.abs(Math.sin(i * 12.9898 + n) * 43758.5453) % 1, b = Math.abs(Math.sin(i * 78.233 + n) * 12543.123) % 1, x = ((a + t * (1.5 + b * 1.3)) % 1) * (W + ray.width * 2) - ray.width * 1.5, y = cy - (x + ray.width / 2 - W / 2) * slope + band(b) * unit, s = 0.6 + a * 0.9; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha; g.translate(x + ray.width / 2, y); g.rotate(-Math.atan(slope)); g.scale(1, s); g.drawImage(ray, -ray.width / 2, -ray.height / 2); g.restore(); };
    if (!this.gl) for (let i = 0; i < 14; i++) streak(i, 1, (b) => b - 0.5, 0.8);
    // 캐릭터: 왼쪽 아래에서 튀어나와 천천히 밀려간다
    const into = 1 - easeOut(clamp((t - 0.05) / 0.2, 0, 1)), go = -into * unit * 0.62 + t * unit * 0.022 + out ** 2 * unit * 0.5, z = 1 + t * 0.022, w = m.iw * z, h = m.ih * z;
    const x = m.head.x - (m.head.x - m.x) * z + go + jx, y = m.head.y - (m.head.y - m.y) * z - go * slope + jy, put = (img, d, a) => { g.globalAlpha = a; g.drawImage(img, x - d, y + d * slope, w, h); };
    slit(m.pop); if (t > 0.05) {
      g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.85; g.drawImage(halo, x - pad * z, y - pad * z, halo.width * z, halo.height * z);
      const far = unit * (0.035 + into * 0.16); put(shade, far * 2, 0.3); put(shade, far, 0.5); g.globalCompositeOperation = 'source-over'; put(t < 0.13 ? white : face, 0, 1);
      if (t >= 0.13 && t < 0.3) { g.globalCompositeOperation = 'lighter'; put(white, 0, 0.9 * (1 - (t - 0.13) / 0.17) ** 2); }
    }
    slit(0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // 글자가 잘 읽히게 아래를 짙게 깔고, 그 위로 빛줄기가 스친다
    { const q = g.createLinearGradient(0, cy, 0, cy + half * 1.1), d = tone[0]; q.addColorStop(0, d + '00'); q.addColorStop(0.55, d + '66'); q.addColorStop(1, d + 'f0'); g.fillStyle = q; g.fillRect(0, cy, W, H - cy); }
    for (let i = 0; i < 6; i++) streak(i, 7, (b) => 0.27 + b * 0.3, 0.75);
    for (let i = 0; i < 2; i++) streak(i, 31, (b) => -0.5 + b * 0.12, 0.6);
    g.restore();
    // 기술 이름
    const e = easeOut(clamp((t - 0.2) / 0.12, 0, 1)) * (1 - out); if (e > 0) { g.globalAlpha = e; g.drawImage(tag.img, tag.x - (1 - e) * unit * 0.3, tag.y); g.globalAlpha = 1; }
    for (const c of chars) { // 글자: 크게 나타나 박히며 번쩍인다
      const p = (t - c.at) / 0.07; if (p < 0) continue; const s = p < 1 ? lerp(2.2, 1, p * p) : 1 + 0.06 * Math.max(0, 1 - (p - 1) * 0.5), S = c.img.width * s, a = (p < 1 ? 0.35 + p * 0.65 : 1) * (1 - out ** 2), X = c.x - S / 2 + (p < 2 ? jx : 0) + out * unit * 0.45, Y = c.y - S / 2 - out * unit * 0.45 * slope + (p < 2 ? jy : 0);
      g.globalAlpha = a; g.drawImage(c.img, X, Y, S, S); if (p >= 1 && p < 3.4) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * (1 - (p - 1) / 2.4) * 0.8; g.drawImage(c.img, X, Y, S, S); g.globalCompositeOperation = 'source-over'; }
    }
    g.globalAlpha = 1;
  },
};
