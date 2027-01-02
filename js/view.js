'use strict';
// 3D 카메라와 WebGL 그리기. 맵은 여기서 입체로 그리고, 캐릭터와 이펙트는 같은 카메라로 자리를 구해 그 위에 도트로 그린다.
// 바닥 좌표: x 오른쪽, y 카메라 쪽, z 위. 카메라를 돌리면 화면의 오른쪽과 아래가 바닥의 다른 방향이 된다.

const View = { canvas: null, g: null, w: 480, h: 270, scale: 1, unit: 1 }; // w, h: 화면에 보이는 도트 수, scale: 도트 하나의 기기 픽셀, unit: CSS 픽셀
const snap = (v) => Math.round(v * View.scale) / View.scale; // 도트 그림은 기기 픽셀에 맞춰야 또렷하고, 카메라가 움직여도 떨리지 않는다

const Cam = {
  x: 0, y: 0, z: 0, yaw: 0, yawTo: 0, pitch: 0.66, zoom: 1, lift: 0, dist: 820,
  cy: 1, sy: 0, cp: 1, sp: 0, roll: 0, // roll: 화면이 옆으로 기운 정도(흔들리는 배)
  refresh() { this.cy = Math.cos(this.yaw); this.sy = Math.sin(this.yaw); this.cp = Math.cos(this.pitch); this.sp = Math.sin(this.pitch); },
  // 바닥 좌표 → 화면의 도트 좌표. d 는 카메라까지의 거리라서 클수록 뒤에 있다. project 의 z 는 그 자리 바닥에서 잰 높이, raw 의 z 는 맵 전체에서 잰 높이다.
  project(x, y, z = 0) { return this.raw(x, y, z + Arena.floor(x, y)); },
  raw(x, y, z = 0) {
    const rx = x - this.x, ry = y - this.y, rz = z - this.z, t = ry * this.cy - rx * this.sy, d = this.dist - t * this.cp - rz * this.sp, k = (this.dist * this.zoom) / Math.max(40, d);
    const sx = (rx * this.cy + ry * this.sy) * k; return { x: View.w / 2 + sx, y: View.h / 2 + this.lift + (t * this.sp - rz * this.cp) * k + sx * this.roll, d, k };
  },
  // 화면의 방향(오른쪽 a, 아래 b) ↔ 바닥의 방향
  toWorld(a, b) { return { x: a * this.cy - b * this.sy, y: a * this.sy + b * this.cy }; },
  toView(v) { return { x: v.x * this.cy + v.y * this.sy, y: v.y * this.cy - v.x * this.sy }; },
  // 화면의 도트 좌표가 가리키는, 높이 z 의 바닥 좌표
  ground(sx, sy, z = 0) {
    const a = sx - View.w / 2, b = sy - View.h / 2 - this.lift - a * this.roll, F = this.dist * this.zoom, rz = z - this.z;
    const t = (b * (this.dist - rz * this.sp) + rz * this.cp * F) / (this.sp * F + b * this.cp), w = this.toWorld((a * (this.dist - t * this.cp - rz * this.sp)) / F, t);
    return { x: w.x + this.x, y: w.y + this.y };
  },
};

/* 삼각형을 재질별로 모은다. 꼭짓점 하나: 자리 3, 법선 3, 무늬 자리 2, 색 3, 스스로 빛나는 정도 1 */
class Mesh {
  constructor() { this.parts = {}; this.warp = null; } // warp: 꼭짓점을 옮겨 놓는 함수(map_base.js 의 grow)
  list(tex) { return (this.parts[tex] ||= []); }
  // 네 꼭짓점은 왼쪽 아래부터 돌아가며. uv: [u0, v0, u1, v1] (도트 단위)
  quad(tex, a, b, c, d, n, uv, tint = [1, 1, 1], glow = 0, tint2 = tint) {
    if (this.warp) [a, b, c, d] = [a, b, c, d].map(this.warp); const l = this.list(tex), [u0, v0, u1, v1] = uv, V = (p, u, v, t) => l.push(...p, ...n, u, v, ...t, glow);
    V(a, u0, v0, tint); V(b, u1, v0, tint); V(c, u1, v1, tint2); V(a, u0, v0, tint); V(c, u1, v1, tint2); V(d, u0, v1, tint2);
  }
  tri(tex, a, b, c, n, uvs, tint = [1, 1, 1], glow = 0) { const l = this.list(tex); (this.warp ? [a, b, c].map(this.warp) : [a, b, c]).forEach((p, i) => l.push(...p, ...n, ...uvs[i], ...tint, glow)); }
  // 둘레를 따라 선 기둥 모양의 벽. rim0, rim1: 아래와 위의 둘레 [x, y] 목록
  wall(tex, rim0, rim1, z0, z1, { v = z1 - z0, tint, tint2, glow = 0, inward = false, uscale = 1 } = {}) {
    let u = 0;
    for (let i = 0; i < rim0.length; i++) {
      const j = (i + 1) % rim0.length, a = rim0[i], b = rim0[j], c = rim1[j], d = rim1[i], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, k = inward ? -1 : 1, du = Math.round(Math.hypot(d[0] - c[0], d[1] - c[1]) * uscale);
      this.quad(tex, [...a, z0], [...b, z0], [...c, z1], [...d, z1], [(dy / len) * k, (-dx / len) * k, 0], [u, v, u + du, 0], tint, glow, tint2);
      u += du;
    }
  }
}
const ringOf = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + turn) / n) * TAU, q = typeof r === 'function' ? r(a, i) : r; return [Math.cos(a) * q, Math.sin(a) * q]; });

/* 화질. 화면이 자꾸 밀리면 3D 맵을 작게 그려 늘이고, 바닥 이펙트와 벽에 가린 캐릭터를 덧그리는 판도 작게 쓴다. 캐릭터와 글자는 그대로다. 싸움의 계산과는 상관이 없다
   size 맵을 몇 배 해상도로 그릴지, pad 덧그리는 판을 몇 분의 일로 줄일지(도트가 어긋나지 않게 화면 배율을 나누어 떨어뜨리는 수만 쓴다) */
const Quality = {
  LEVELS: [{ size: 1, pad: 2 }, { size: 0.75, pad: 2 }, { size: 0.55, pad: 3 }, { size: 0.4, pad: 6 }], MODES: { auto: '자동', high: '높음', mid: '보통', low: '낮음' }, mode: 'auto', level: 0, at: 0, n: 0, sum: 0, slow: 0, bad: 0, first: 0, rises: 0, off: false,
  get now() { return this.LEVELS[this.level]; },
  get pad() { const s = View.scale; let d = Math.min(s, this.now.pad); while (s % d) d--; return s / d; }, // 덧그리는 판에서 게임 도트 하나의 크기
  set(mode) { this.mode = Object.hasOwn(this.MODES, mode) ? mode : 'auto'; this.off = false; this.rises = 0; this.go({ auto: 0, high: 0, mid: 1, low: 3 }[this.mode]); },
  go(level) { this.bad = this.n = this.sum = this.slow = 0; if (level === this.level) return; this.level = level; if (GL.gl && View.w) GL.fit(); },
  // 한 장마다 얼마나 걸렸는지 본다. 3초 동안 다섯 장에 한 장 넘게 밀리면 한 단계 낮추고, 끝까지 낮춰도 그대로면 그리기 탓이 아니므로 되돌린다
  watch(now) {
    const dt = now - this.at; this.at = now; if (this.mode !== 'auto' || this.off || Game.mode !== 'play' || Game.intro < 1 || Cutin.on || Settings.open || dt <= 0 || dt > 250) return;
    this.n++; this.sum += dt; if (dt > 21) this.slow++; if (this.sum < 1500) return; const each = this.sum / this.n, late = this.slow / this.n > 0.2; this.n = this.sum = this.slow = 0; if (!late) { this.bad = 0; return; }
    if (++this.bad < 2) return; if (!this.level) this.first = each; if (this.level < this.LEVELS.length - 1) this.go(this.level + 1); else if (each > this.first * 0.9) { this.off = true; this.go(0); } else this.bad = 0;
  },
  again() { if (this.mode === 'auto' && this.level && !this.bad && this.rises < 2) { this.rises++; this.go(this.level - 1); } }, // 새 판이 시작될 때 한 단계 올려 본다. 두 번까지만 한다
};

const GL = {
  gl: null, canvas: null, batches: [], MAX: 20,

  init(canvas) {
    this.canvas = canvas;
    const gl = (this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }));
    if (!gl) return false;
    const VS = `#version 300 es
      precision highp float;
      layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 t; layout(location=3) in vec3 c; layout(location=4) in float g;
      uniform vec3 eye; uniform vec4 rot; uniform vec4 lens; uniform vec2 size; uniform vec2 slide; uniform vec3 move, spin; uniform float span;
      out vec3 P; out vec3 N; out vec2 T; out vec3 C; out float G;
      void main() {
        P = p; N = n; T = t + slide; C = c; G = g;
        if (spin.z != 0.) { mat2 m = mat2(cos(spin.z), sin(spin.z), -sin(spin.z), cos(spin.z)); P.xy = m * (P.xy - spin.xy) + spin.xy; N.xy = m * N.xy; } P += move;
        vec3 r = P - eye; float x = r.x * rot.x + r.y * rot.y, k = r.y * rot.x - r.x * rot.y, d = lens.x - k * rot.z - r.z * rot.w, F = lens.x * lens.y;
        float u = r.z * rot.z - k * rot.w, Z = 3000. * max(span, 1.);
        gl_Position = vec4(x * F * 2. / size.x, (u * F - x * F * lens.w - lens.z * d) * 2. / size.y, (d * (Z + 100.) - 2. * Z * 100.) / (Z - 100.), d);
      }`;
    const FS = `#version 300 es
      precision highp float;
      in vec3 P; in vec3 N; in vec2 T; in vec3 C; in float G;
      uniform sampler2D img; uniform vec2 dim; uniform vec4 lp[${this.MAX}]; uniform vec3 lc[${this.MAX}]; uniform int ln; uniform int kind;
      uniform vec2 toward; uniform vec3 topAmb, sideAmb, deep, ember, sunDir, sunCol, haze, ramp[4]; uniform vec4 far, room, flow; uniform float dark, time, depth, veil, cut, span;
      out vec4 o;
      // 도트 무늬를 크게 봐도 또렷하고, 비스듬히 봐도 지글거리지 않게 읽는다
      vec4 read(vec2 t) {
        vec2 s = floor(t + .5), w = max(fwidth(t), vec2(1e-4)), q = s + clamp((t - s) / w, -.5, .5);
        return textureGrad(img, q / dim, dFdx(t) / dim, dFdy(t) / dim);
      }
      float bayer(ivec2 v) { int x = v.x & 3, y = v.y & 3, a = x ^ y; return (float(((a & 1) << 3) | ((y & 1) << 2) | (a & 2) | ((y & 2) >> 1)) + .5) / 16.; }
      void main() {
        if (kind == 2) { // 안개: 두 겹의 얼룩이 서로 다르게 흐른다
          float a = texture(img, (T + vec2(time * 5., time * 2.)) / dim).r, b = texture(img, (T * 1.7 - vec2(time * 7., -time * 3.)) / dim).r;
          float m = smoothstep(.35, .95, a * .6 + b * .6) * G * smoothstep(345., 285., length(P.xy) / span); o = vec4(mix(C, vec3(.03, .015, .06), dark * .6), m); return;
        }
        if (kind == 5) { // 물, 용암, 구름: 두 겹의 물결이 엇갈려 흐르고, 네 단계의 색으로 나뉜다
          vec2 q = floor(T); float a = texture(img, (q + time * flow.xy) / dim).r, b = texture(img, (vec2(q.x * 1.13 + q.y * .31, q.y * 1.29 - q.x * .17) + time * flow.zw) / dim).r, m = a * .55 + b * .55 + (bayer(ivec2(q)) - .5) * .05;
          vec3 c = m < .44 ? ramp[0] : m < .6 ? ramp[1] : m < .74 ? ramp[2] : ramp[3]; c = mix(c, mix(ramp[0], ramp[1], .6), clamp(fwidth(T.y) * .6 - .7, 0., .8));
          c = mix(c * C, haze, smoothstep(far.x, far.y, length(P.xy)) * far.z); o = vec4(mix(c, vec3(.027, .016, .06), dark * .62), 1.); return;
        }
        if (kind == 6) { // 물가의 거품과 얕은 물
          vec2 q = floor(P.xy); float d = texture(img, T / dim).r * 64. + sin(q.x * .09 + time * 1.1) * 1.7 + sin(q.y * .11 - time * .9) * 1.7, b = bayer(ivec2(q)), w = 5.5 + 3. * sin(time * 1.3), v = 17. + 5. * sin(time * .8 + 1.);
          float gapy = sin(q.x * .21 + q.y * .17 + sin(q.y * .07) * 3.);
          vec3 c = C; if (!(d < 2.2 || (d < w && d > w - 2.6) || (abs(d - v) < 1.1 && gapy > -.1))) { if (d > 34. || b < d / 34.) discard; c = ramp[2]; }
          o = vec4(mix(c, vec3(.027, .016, .06), dark * .62), 1.); return;
        }
        if (kind == 3 && veil > bayer(ivec2(gl_FragCoord.xy) / 2) && P.z > cut) { vec2 q = P.xy - toward * 16.; if (q.x > room.x && q.x < room.z && q.y > room.y && q.y < room.w) discard; } // 방 앞쪽의 벽은 낮춘다
        if (kind == 4 && veil > bayer(ivec2(gl_FragCoord.xy) / 2)) discard; // 지붕
        if (kind == 1 && dot(P.xy, toward) > (70. + 110. * bayer(ivec2(floor(T)))) * span) discard; // 카메라 쪽 관중석은 걷어 내고 안을 보여 준다
        vec4 t = read(T);
        if (t.a < .5) discard;
        vec3 q = floor(P) + .5, n = normalize(N); // 빛도 도트 단위로 계산한다
        vec3 L = mix(sideAmb, topAmb, clamp(n.z, 0., 1.));
        float down = clamp(-P.z / depth, 0., 1.);
        L += sunCol * max(0., dot(n, sunDir));
        L += ember * (1. - max(n.z, 0.)) * smoothstep(0., .6, down) * 1.5;
        for (int i = 0; i < ln; i++) {
          vec3 d = lp[i].xyz - q; float l = length(d), f = max(0., 1. - l / lp[i].w);
          L += lc[i] * f * f * (.35 + .65 * max(0., dot(n, d / max(l, .001))));
        }
        float b = bayer(ivec2(floor(T)));
        L = floor(L * 9. + b) / 9.;
        vec3 c = t.rgb * C * L;
        c = mix(c, t.rgb * C, G);
        c = mix(c, deep, pow(down, .8));
        c = mix(c, haze, smoothstep(far.x, far.y, length(P.xy)) * far.z * (1. - G * far.w));
        c = mix(c, vec3(.027, .016, .06), dark * .62);
        o = vec4(c, 1.);
      }`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('셰이더 오류: ' + gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    this.u = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(pr, k))) });
    gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  },

  texture(canvas) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return { t, w: canvas.width, h: canvas.height };
  },

  // 맵의 입체 모양을 재질별로 묶어 올린다. 재질 이름 뒤의 # 은 같은 무늬를 쓰는 낱개 조각이라는 뜻이다(철망 한 칸처럼 따로 사라질 수 있다)
  // kinds: { 재질: 1 카메라 쪽을 걷어 냄, 2 안개, [3, 방] 낮출 수 있는 벽, [4, 방] 지붕, 5 물, 6 물가 }, slide: { 재질: (시각) => [u, v] } 움직이는 무늬, move: { 재질: (시각, # 뒤의 번호) => [x, y, z] } 움직이는 조각, spin: { 재질: (시각) => [가운데 x, 가운데 y, 각도] } 도는 조각
  load(mesh, list, map) {
    const gl = this.gl, tex = {}; for (const k in list) tex[k] = this.texture(list[k]);
    return Object.entries(mesh.parts).map(([name, data]) => {
      const vao = gl.createVertexArray(), buf = gl.createBuffer(), [base, part] = name.split('#'), [kind, room] = [map.kinds?.[base] || 0].flat();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      [3, 3, 2, 3, 1].reduce((at, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, at); return at + n * 4; }, 0);
      return { name, tex: tex[map.alias?.[base] || base], vao, buf, n: data.length / 12, kind, room, slide: map.slide?.[base], move: map.move?.[base], spin: map.spin?.[base], part: +part };
    }).sort((a, b) => (a.kind === 2) - (b.kind === 2));
  },

  free(scene) { const { gl } = this; for (const t of new Set(scene.map((b) => b.tex?.t))) gl.deleteTexture(t); for (const b of scene) { gl.deleteVertexArray(b.vao); gl.deleteBuffer(b.buf); } },

  fit() { this.resize(View.canvas.width, View.canvas.height); },
  resize(w, h) {
    const k = Math.min(1, 1200 / h) * Quality.now.size; // 아주 큰 화면에서는 조금 작게 그려 늘인다
    this.canvas.width = Math.round(w * k); this.canvas.height = Math.round(h * k);
  },

  draw(map, lights, time, dark, arena) {
    const { gl, u } = this, look = map.look, far = look.far || [330, 620, 0.55, 1], haze = look.haze || [0, 0, 0], sky = look.sky || look.deep;
    if (!gl) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(...sky.map((v) => v * (1 - dark * 0.5)), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(u.eye, Cam.x, Cam.y, Cam.z); gl.uniform4f(u.rot, Cam.cy, Cam.sy, Cam.cp, Cam.sp); gl.uniform4f(u.lens, Cam.dist, Cam.zoom, Cam.lift, Cam.roll); gl.uniform2f(u.size, View.w, View.h);
    gl.uniform2f(u.toward, -Cam.sy, Cam.cy); gl.uniform1f(u.time, time); gl.uniform1f(u.dark, dark); gl.uniform1f(u.depth, look.depth || 330); gl.uniform1f(u.span, look.span || 1);
    gl.uniform3fv(u.topAmb, look.top); gl.uniform3fv(u.sideAmb, look.side); gl.uniform3fv(u.deep, look.deep); gl.uniform3fv(u.ember, look.ember || [0, 0, 0]);
    gl.uniform3fv(u.haze, haze); gl.uniform4fv(u.far, far); gl.uniform3fv(u.sunDir, look.sun || [0, 0, 1]); gl.uniform3fv(u.sunCol, look.sunlight || [0, 0, 0]);
    gl.uniform3fv(u['ramp[0]'], (look.ramp || ['#000000', '#000000', '#000000', '#000000']).flatMap((c) => rgb(c).map((v) => v / 255))); gl.uniform4fv(u.flow, look.flow || [5, 2, -4, 3]);
    const n = Math.min(this.MAX, lights.length), lp = new Float32Array(this.MAX * 4), lc = new Float32Array(this.MAX * 3);
    for (let i = 0; i < n; i++) { const l = lights[i], c = rgb(l.color); lp.set([l.x, l.y, l.z ?? 26, l.r], i * 4); lc.set(c.map((v) => (v / 255) * l.k), i * 3); }
    gl.uniform4fv(u.lp, lp); gl.uniform3fv(u.lc, lc); gl.uniform1i(u.ln, n);
    for (const b of this.batches) {
      if (arena.gone.has(b.name)) continue;
      const t = b.tex, r = map.rooms?.[b.room];
      if (r) { gl.uniform4f(u.room, r.x0 + 8, r.y0 + 8, r.x1 - 8, r.y1 - 8); gl.uniform1f(u.veil, arena.veils[b.room]); gl.uniform1f(u.cut, r.cut); }
      if (b.kind === 2) { gl.enable(gl.BLEND); gl.depthMask(false); }
      gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform2f(u.dim, t.w, t.h); gl.uniform1i(u.kind, b.kind); gl.uniform2fv(u.slide, b.slide ? b.slide(time) : [0, 0]); gl.uniform3fv(u.move, b.move ? b.move(time, b.part) : [0, 0, 0]); gl.uniform3fv(u.spin, b.spin ? b.spin(time) : [0, 0, 0]);
      gl.bindVertexArray(b.vao); gl.drawArrays(gl.TRIANGLES, 0, b.n);
      if (b.kind === 2) { gl.disable(gl.BLEND); gl.depthMask(true); }
    }
  },
};
