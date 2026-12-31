// 한 도트가 3~5픽셀로 들쭉날쭉하게 그려진 그림을 도트 하나가 한 픽셀인 그림으로 되돌린다.
const lum = (d, i) => Math.pow((d[i] * 0.4 + d[i + 1] * 0.4 + d[i + 2] * 0.2) / 255, 0.5) * 255;
const curve = (v) => Math.pow(v / 255, 0.55) * 255, back = (v) => Math.round(Math.pow(v / 255, 1 / 0.55) * 255);
const gap = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

// 어두운 배경(푸른 기가 도는 회색)을 원래 크기에서 번져 가며 찾는다. 다리 사이처럼 갇힌 곳은 넓을 때만 지운다
function background(s) {
  const { w, h, data: d } = s, n = w * h, like = new Uint8Array(n), out = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const m = [0, 0, 0]; let c = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = (Y * w + X) * 4; m[0] += d[q]; m[1] += d[q + 1]; m[2] += d[q + 2]; c++; }
    const [r, g, b] = m.map((v) => v / c), q = (y * w + x) * 4;
    like[y * w + x] = g >= r + 0.6 && b >= g && r > 12 && r < 22 && g < 25 && b < 29 && d[q] > 10 && d[q] <= d[q + 1] + 1 ? 1 : 0;
  }
  const spill = (start) => { const st = [start], all = []; while (st.length) { const i = st.pop(); if (out[i] || !like[i]) continue; out[i] = 1; all.push(i); const x = i % w; if (x) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (i >= w) st.push(i - w); if (i < n - w) st.push(i + w); } return all; };
  spill(0);
  for (let i = 0; i < n; i++) if (like[i] && !out[i]) { const all = spill(i); if (all.length <= 60) for (const k of all) { out[k] = 0; like[k] = 0; } }
  return out;
}

// 색이 바뀌는 자리에 맞춰 칸의 경계를 고른다. 칸은 3~5픽셀, 평균 4픽셀
function lines(s, vertical, [X0, X1, Y0, Y1]) {
  const [a0, a1, b0, b1] = vertical ? [Y0, Y1, X0, X1] : [X0, X1, Y0, Y1], v = [], at = (x, y) => lum(s.data, (y * s.w + x) * 4);
  for (let a = a0; a < a1; a++) { let t = 0; for (let b = b0; b < b1; b++) { const d = vertical ? Math.abs(at(b, a) - at(b, a - 1)) : Math.abs(at(a, b) - at(a - 1, b)); if (d > 7) t += Math.min(d, 70); } v.push(t); }
  const N = v.length, avg = v.reduce((a, b) => a + b) / N, best = new Float64Array(N).fill(-1e9), from = new Int32Array(N).fill(-1);
  for (let i = 0; i < 5; i++) best[i] = v[i];
  for (let i = 3; i < N; i++) for (const g of [3, 4, 5]) { if (i < g) continue; const c = best[i - g] + v[i] - avg * 0.35 * (g - 4) ** 2; if (c > best[i]) { best[i] = c; from[i] = i - g; } }
  let e = N - 1; for (let i = N - 5; i < N; i++) if (best[i] > best[e]) e = i;
  const r = []; while (e >= 0) { r.push(e + a0); e = from[e]; }
  return r.reverse();
}

// boxes: 그림마다 [왼쪽, 오른쪽, 위, 아래]. colors 가지 색으로 정리해 { colors, views: [{ w, h, px }] } 를 돌려준다. px 는 색 번호 + 1, 빈칸은 0
export function readDots(s, boxes, count) {
  const out = background(s), views = boxes.map((box) => {
    const gx = lines(s, false, box), gy = lines(s, true, box), w = gx.length - 1, h = gy.length - 1, px = Array(w * h).fill(null);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const all = [], wide = gx[x + 1] - gx[x], tall = gy[y + 1] - gy[y]; let empty = 0;
      for (let b = gy[y]; b < gy[y + 1]; b++) for (let a = gx[x]; a < gx[x + 1]; a++) empty += out[b * s.w + a] ? 1 : 0;
      if (empty / (wide * tall) > 0.5) continue;
      for (let b = gy[y] + (tall > 4 ? 1 : 0); b < gy[y + 1] - (tall > 3 ? 1 : 0); b++) for (let a = gx[x] + (wide > 4 ? 1 : 0); a < gx[x + 1] - (wide > 3 ? 1 : 0); a++) { const i = (b * s.w + a) * 4; all.push([s.data[i], s.data[i + 1], s.data[i + 2]]); }
      let m = 1e9; for (const p of all) { let t = 0; for (const q of all) t += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]); if (t < m) { m = t; px[y * w + x] = p; } }
    }
    for (let k = 0; k < 3; k++) { // 검은 테두리 바깥에 묻은 배경색을 벗긴다
      const off = [];
      px.forEach((p, i) => { if (!p) return; const x = i % w, l = (p[0] + p[1] + p[2]) / 3; if ((x === 0 || x === w - 1 || i < w || i >= w * (h - 1) || !px[i - 1] || !px[i + 1] || !px[i - w] || !px[i + w]) && l > 9.5 && l < 23 && Math.max(...p) - Math.min(...p) < 9) off.push(i); });
      for (const i of off) px[i] = null;
    }
    const label = new Int32Array(w * h).fill(-1), sizes = []; // 떨어진 점을 버린다
    px.forEach((p, i) => { if (!p || label[i] >= 0) return; const st = [i]; label[i] = sizes.length; let n = 0; while (st.length) { const k = st.pop(), x = k % w, y = (k / w) | 0; n++; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const X = x + a, Y = y + b, j = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && px[j] && label[j] < 0) { label[j] = sizes.length; st.push(j); } } } sizes.push(n); });
    const main = sizes.indexOf(Math.max(...sizes)); px.forEach((p, i) => { if (label[i] !== main) px[i] = null; });
    const xs = [], ys = []; px.forEach((p, i) => { if (p) { xs.push(i % w); ys.push((i / w) | 0); } });
    const x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0 + 1, H = Math.max(...ys) - y0 + 1;
    return { w: W, h: H, px: Array.from({ length: W * H }, (_, i) => px[(((i / W) | 0) + y0) * w + (i % W) + x0]) };
  });
  // 색 정리(k-평균). 어두운 색끼리도 구별되도록 밝기를 편 공간에서 한다
  const pts = views.flatMap((v) => v.px.filter(Boolean).map((p) => p.map(curve)));
  let mid = [pts[0]]; const far = pts.map((p) => gap(p, pts[0]));
  while (mid.length < count) { let m = 0; for (let i = 1; i < pts.length; i++) if (far[i] > far[m]) m = i; mid.push(pts[m]); pts.forEach((p, i) => { far[i] = Math.min(far[i], gap(p, pts[m])); }); }
  const near = (p) => { let b = 0, m = 1e9; mid.forEach((c, i) => { const d = gap(p, c); if (d < m) { m = d; b = i; } }); return b; };
  for (let k = 0; k < 25; k++) { const sum = mid.map(() => [0, 0, 0, 0]); for (const p of pts) { const q = sum[near(p)]; q[0] += p[0]; q[1] += p[1]; q[2] += p[2]; q[3]++; } mid = mid.map((c, i) => (sum[i][3] ? sum[i].slice(0, 3).map((v) => v / sum[i][3]) : c)); }
  mid.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
  return { colors: mid.map((c) => c.map(back)), views: views.map((v) => ({ ...v, px: v.px.map((p) => (p ? near(p.map(curve)) + 1 : 0)) })) };
}
