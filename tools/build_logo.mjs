// 로고: 원본 그림(assets/source/logo.png)의 둘레에 남은 흰 부스러기를 떼어 내고, 가장자리를 매끈하게 다듬어 assets/logo.png 로 줄인다. 네온 빛은 게임이 그린다(js/title.js).
//   node tools/build_logo.mjs [가로 픽셀 수]
import { fileURLToPath } from 'node:url';
import { readPNG, writePNG } from './png.mjs';

const at = (p) => fileURLToPath(new URL('../assets/' + p, import.meta.url));
const { w, h, data: px } = readPNG(at('source/logo.png')), N = w * h, light = (i) => px[i * 4] * 0.3 + px[i * 4 + 1] * 0.5 + px[i * 4 + 2] * 0.2;

// 바깥에서부터 번져 들어가며 짙은 테두리에 닿을 때까지 지운다. 테두리 안쪽의 흰 글자에는 닿지 않는다
const out = new Uint8Array(N), queue = []; for (let i = 0; i < N; i++) if (px[i * 4 + 3] < 24) { out[i] = 1; queue.push(i); }
for (let k = 0; k < queue.length; k++) { const i = queue[k], x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < N && !out[j] && (px[j * 4 + 3] < 200 || light(j) > 74)) { out[j] = 1; queue.push(j); } }

// 가장자리의 들쭉날쭉한 것을 편다: 모양을 흐렸다가 절반을 경계로 다시 자른다
const blur = (src, r) => { let a = Float32Array.from(src); for (let n = 0; n < 2; n++) for (const [step, len, lines, next] of [[1, w, h, w], [w, h, w, 1]]) { const b = new Float32Array(N); for (let l = 0; l < lines; l++) { let sum = 0; const s = l * next, v = (q) => (q >= 0 && q < len ? a[s + q * step] : 0); for (let q = -r; q < len; q++) { sum += v(q + r) - v(q - r - 1); if (q >= 0) b[s + q * step] = sum / (2 * r + 1); } } a = b; } return a; };
const shape = blur(Float32Array.from(out, (v) => 1 - v), 2), mask = Float32Array.from(shape, (v) => Math.min(1, Math.max(0, (v - 0.5) * 2.4 + 0.3)));

// 글자가 꽉 차게 자르고 넓이 평균으로 줄인다. 반쯤 비치는 가장자리의 색은 테두리의 색으로 둔다
let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let i = 0; i < N; i++) if (mask[i] > 0.5) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
x0 -= 2; y0 -= 2; x1 += 2; y1 += 2; const W = Number(process.argv[2]) || 1200, R = (x1 - x0) / W, H = Math.round((y1 - y0) / R), data = Buffer.alloc(W * H * 4), INK = [27, 30, 37];
for (let i = 0; i < W * H; i++) {
  const u = x0 + (i % W) * R, v = y0 + Math.floor(i / W) * R, sum = [0, 0, 0]; let a = 0, n = 0;
  for (let y = Math.floor(v); y < v + R; y++) for (let x = Math.floor(u); x < u + R; x++) {
    const k = (Math.min(x + 1, u + R) - Math.max(x, u)) * (Math.min(y + 1, v + R) - Math.max(y, v)), o = y * w + x, m = k * mask[o]; n += k; a += m; for (let c = 0; c < 3; c++) sum[c] += (out[o] ? INK[c] : px[o * 4 + c]) * m;
  }
  if (a > 0) data.set([...sum.map((s) => Math.round(s / a)), Math.round((a / n) * 255)], i * 4);
}
writePNG(at('logo.png'), { w: W, h: H, data });
console.log(`logo.png ${W}x${H}`);
