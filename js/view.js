'use strict';
// 3D 카메라와 WebGL 그리기. 맵은 여기서 입체로 그리고, 캐릭터와 이펙트는 같은 카메라로 자리를 구해 그 위에 도트로 그린다.
// 바닥 좌표: x 오른쪽, y 카메라 쪽, z 위. 카메라를 돌리면 화면의 오른쪽과 아래가 바닥의 다른 방향이 된다.

const View = { canvas: null, g: null, w: 480, h: 270, scale: 1, unit: 1 }; // w, h: 화면에 보이는 도트 수, scale: 도트 하나의 기기 픽셀, unit: CSS 픽셀
const snap = (v) => Math.round(v * View.scale) / View.scale; // 도트 그림은 기기 픽셀에 맞춰야 또렷하고, 카메라가 움직여도 떨리지 않는다

const Cam = {
  x: 0, y: 0, z: 0, yaw: 0, yawTo: 0, pitch: 0.66, zoom: 1, lift: 0, dist: 820,
  cy: 1, sy: 0, cp: 1, sp: 0,
  refresh() { this.cy = Math.cos(this.yaw); this.sy = Math.sin(this.yaw); this.cp = Math.cos(this.pitch); this.sp = Math.sin(this.pitch); },
  // 바닥 좌표 → 화면의 도트 좌표. d 는 카메라까지의 거리라서 클수록 뒤에 있다.
  project(x, y, z = 0) {
    const rx = x - this.x, ry = y - this.y, rz = z - this.z, t = ry * this.cy - rx * this.sy, d = this.dist - t * this.cp - rz * this.sp, k = (this.dist * this.zoom) / Math.max(40, d);
    return { x: View.w / 2 + (rx * this.cy + ry * this.sy) * k, y: View.h / 2 + this.lift + (t * this.sp - rz * this.cp) * k, d, k };
  },
  // 화면의 방향(오른쪽 a, 아래 b) ↔ 바닥의 방향
  toWorld(a, b) { return { x: a * this.cy - b * this.sy, y: a * this.sy + b * this.cy }; },
  toView(v) { return { x: v.x * this.cy + v.y * this.sy, y: v.y * this.cy - v.x * this.sy }; },
  // 화면의 도트 좌표가 가리키는, 높이 z 의 바닥 좌표
  ground(sx, sy, z = 0) {
    const a = sx - View.w / 2, b = sy - View.h / 2 - this.lift, F = this.dist * this.zoom, rz = z - this.z;
    const t = (b * (this.dist - rz * this.sp) + rz * this.cp * F) / (this.sp * F + b * this.cp), w = this.toWorld((a * (this.dist - t * this.cp - rz * this.sp)) / F, t);
    return { x: w.x + this.x, y: w.y + this.y };
  },
};

/* 삼각형을 재질별로 모은다. 꼭짓점 하나: 자리 3, 법선 3, 무늬 자리 2, 색 3, 스스로 빛나는 정도 1 */
class Mesh {
  constructor() { this.parts = {}; }
  list(tex) { return (this.parts[tex] ||= []); }
  // 네 꼭짓점은 왼쪽 아래부터 돌아가며. uv: [u0, v0, u1, v1] (도트 단위)
  quad(tex, a, b, c, d, n, uv, tint = [1, 1, 1], glow = 0, tint2 = tint) {
    const l = this.list(tex), [u0, v0, u1, v1] = uv, V = (p, u, v, t) => l.push(...p, ...n, u, v, ...t, glow);
    V(a, u0, v0, tint); V(b, u1, v0, tint); V(c, u1, v1, tint2); V(a, u0, v0, tint); V(c, u1, v1, tint2); V(d, u0, v1, tint2);
  }
  tri(tex, a, b, c, n, uvs, tint = [1, 1, 1], glow = 0) { const l = this.list(tex); [a, b, c].forEach((p, i) => l.push(...p, ...n, ...uvs[i], ...tint, glow)); }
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

const GL = {
  gl: null, canvas: null, tex: {}, batches: [], lights: [], MAX: 20,

  init(canvas) {
    this.canvas = canvas;
    const gl = (this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }));
    if (!gl) return false;
    const VS = `#version 300 es
      precision highp float;
      layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 t; layout(location=3) in vec3 c; layout(location=4) in float g;
      uniform vec3 eye; uniform vec4 rot; uniform vec4 lens; uniform vec2 size; uniform vec2 slide;
      out vec3 P; out vec3 N; out vec2 T; out vec3 C; out float G;
      void main() {
        P = p; N = n; T = t + slide; C = c; G = g;
        vec3 r = p - eye; float x = r.x * rot.x + r.y * rot.y, k = r.y * rot.x - r.x * rot.y, d = lens.x - k * rot.z - r.z * rot.w, F = lens.x * lens.y;
        float u = r.z * rot.z - k * rot.w;
        gl_Position = vec4(x * F * 2. / size.x, (u * F - lens.z * d) * 2. / size.y, (d * 3100. - 2. * 3000. * 100.) / 2900., d);
      }`;
    const FS = `#version 300 es
      precision highp float;
      in vec3 P; in vec3 N; in vec2 T; in vec3 C; in float G;
      uniform sampler2D img; uniform vec2 dim; uniform vec4 lp[${this.MAX}]; uniform vec3 lc[${this.MAX}]; uniform int ln; uniform int kind;
      uniform vec2 toward; uniform vec3 topAmb, sideAmb, deep, ember; uniform float dark, time;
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
          float m = smoothstep(.35, .95, a * .6 + b * .6) * G * smoothstep(345., 285., length(P.xy)); o = vec4(mix(C, vec3(.03, .015, .06), dark * .6), m); return;
        }
        if (kind == 1 && dot(P.xy, toward) > 70. + 110. * bayer(ivec2(floor(T)))) discard; // 카메라 쪽 관중석은 걷어 내고 안을 보여 준다
        vec4 t = read(T);
        if (t.a < .5) discard;
        vec3 q = floor(P) + .5, n = normalize(N); // 빛도 도트 단위로 계산한다
        vec3 L = mix(sideAmb, topAmb, clamp(n.z, 0., 1.));
        float down = clamp(-P.z / 330., 0., 1.);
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
        c *= 1. - smoothstep(330., 620., length(P.xy)) * .55 * (1. - G);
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

  texture(name, canvas, smooth = false) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.tex[name] = { t, w: canvas.width, h: canvas.height, smooth };
  },

  // kinds: { 재질: 1 관중석(카메라 쪽을 걷어 냄), 2 안개 }, slide: { 재질: (시각) => [u, v] } 움직이는 무늬
  load(mesh, kinds = {}, slide = {}) {
    const gl = this.gl;
    for (const b of this.batches) { gl.deleteVertexArray(b.vao); gl.deleteBuffer(b.buf); }
    this.batches = Object.entries(mesh.parts).map(([tex, list]) => {
      const vao = gl.createVertexArray(), buf = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
      [3, 3, 2, 3, 1].reduce((at, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, at); return at + n * 4; }, 0);
      return { tex, vao, buf, n: list.length / 12, kind: kinds[tex] || 0, slide: slide[tex] };
    }).sort((a, b) => a.kind === 2 ? 1 : b.kind === 2 ? -1 : 0);
  },

  resize(w, h) {
    const k = Math.min(1, 1200 / h); // 아주 큰 화면에서는 조금 작게 그려 늘인다
    this.canvas.width = Math.round(w * k); this.canvas.height = Math.round(h * k);
  },

  draw(look, lights, time, dark) {
    const { gl, u } = this;
    if (!gl) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(...look.deep.map((v) => v * (1 - dark * 0.5)), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(u.eye, Cam.x, Cam.y, Cam.z); gl.uniform4f(u.rot, Cam.cy, Cam.sy, Cam.cp, Cam.sp); gl.uniform4f(u.lens, Cam.dist, Cam.zoom, Cam.lift, 0); gl.uniform2f(u.size, View.w, View.h);
    gl.uniform2f(u.toward, -Cam.sy, Cam.cy); gl.uniform1f(u.time, time); gl.uniform1f(u.dark, dark);
    gl.uniform3fv(u.topAmb, look.top); gl.uniform3fv(u.sideAmb, look.side); gl.uniform3fv(u.deep, look.deep); gl.uniform3fv(u.ember, look.ember);
    const n = Math.min(this.MAX, lights.length), lp = new Float32Array(this.MAX * 4), lc = new Float32Array(this.MAX * 3);
    for (let i = 0; i < n; i++) { const l = lights[i], c = rgb(l.color); lp.set([l.x, l.y, l.z ?? 26, l.r], i * 4); lc.set(c.map((v) => (v / 255) * l.k), i * 3); }
    gl.uniform4fv(u.lp, lp); gl.uniform3fv(u.lc, lc); gl.uniform1i(u.ln, n);
    for (const b of this.batches) {
      const t = this.tex[b.tex];
      if (b.kind === 2) { gl.enable(gl.BLEND); gl.depthMask(false); }
      gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform2f(u.dim, t.w, t.h); gl.uniform1i(u.kind, b.kind); gl.uniform2fv(u.slide, b.slide ? b.slide(time) : [0, 0]);
      gl.bindVertexArray(b.vao); gl.drawArrays(gl.TRIANGLES, 0, b.n);
      if (b.kind === 2) { gl.disable(gl.BLEND); gl.depthMask(true); }
    }
  },
};
