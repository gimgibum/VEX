// 검은 배경의 시트에서 한 프레임을 잘라 게임용 도트로 줄인다.
// 그림의 도트 격자가 고르지 않아서 pitch 크기의 칸마다 대표색 하나를 뽑는다.
// 검은 배경에 묻힌 몸의 외곽선은 1도트 검은 선으로 다시 두르고, 베기나 속도선 같은 이펙트에는 두르지 않는다.
//   x, y    원본에서 자를 범위
//   head    머리 가운데 x. 없으면 스스로 찾는다. 기준점은 여기서 dx 도트 뒤다.
//   ground  원본의 바닥선 y. 없거나 0 이면 가장 낮은 발을 바닥으로 삼는다.
//   lift    바닥에서 띄울 도트 수, flip 좌우 뒤집기, fx 이펙트가 함께 그려진 프레임
const INK = 30; // 이보다 어두우면(r+g+b) 배경이나 외곽선으로 본다

export function cut(src, { x: [x0, x1], y: [y0, y1], pitch, head, ground, dx = 0, lift = 0, flip = false, fx = false }) {
  const rgb = (x, y) => { const i = (y * src.w + x) * 4; return [src.data[i], src.data[i + 1], src.data[i + 2]]; };
  const on = (x, y) => { if (x < x0 || x >= x1 || y < y0 || y >= y1) return false; const c = rgb(x, y); return c[0] + c[1] + c[2] > INK; };

  let top = y1, bottom = y0;
  for (let y = y0; y < y1; y++) { let n = 0; for (let x = x0; x < x1; x++) n += on(x, y); if (n > 3) { top = Math.min(top, y); bottom = y; } }
  if (head === undefined) {
    let l = x1, r = x0;
    for (let y = top + 14; y < top + 40; y++) for (let x = x0; x < x1; x++) if (on(x, y) && on(x + 1, y) && on(x - 1, y)) { l = Math.min(l, x); r = Math.max(r, x); }
    head = (l + r) / 2;
  }
  const base = ground || bottom + 1;

  // 기준점(0, 0)은 발밑. 위로 음수, 앞쪽(오른쪽)으로 양수다.
  const W = Math.ceil((x1 - x0) / pitch) + 6, H = Math.ceil((y1 - y0) / pitch) + 6;
  const left = Math.floor((flip ? head - x1 : x0 - head) / pitch) - 2, up = Math.floor((y0 - base) / pitch) - 2;
  const cell = (cx, cy) => {
    const u0 = head + (flip ? -(cx + left) - 1 : cx + left) * pitch, v0 = base + (cy + up) * pitch, cols = [];
    let total = 0;
    for (let v = Math.ceil(v0); v < v0 + pitch; v++) for (let u = Math.ceil(u0); u < u0 + pitch; u++) { total++; if (on(u, v)) cols.push(rgb(u, v)); }
    if (cols.length < total * 0.5 || !total) return null;
    const far = (a) => cols.reduce((s, b) => s + Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]), 0);
    return cols.reduce((best, a) => (far(a) < far(best) ? a : best));
  };
  const px = Array.from({ length: W * H }, (_, i) => cell(i % W, (i / W) | 0));
  const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : px[y * W + x]);
  const side = [[1, 0], [-1, 0], [0, 1], [0, -1]], around = [...side, [1, 1], [1, -1], [-1, 1], [-1, -1]];

  // 이펙트 도트: 크게 이어진 흰색과 붉은색, 그리고 가늘고 긴 속도선
  const effect = new Uint8Array(W * H);
  const flood = (start, ok, step) => {
    const list = [start], seen = new Set(list);
    for (let k = 0; k < list.length; k++) for (const [a, b] of step) {
      const x = (list[k] % W) + a, y = ((list[k] / W) | 0) + b, j = y * W + x;
      if (x >= 0 && y >= 0 && x < W && y < H && !seen.has(j) && ok(j)) { seen.add(j); list.push(j); }
    }
    return list;
  };
  for (let i = 0, seen = new Uint8Array(W * H); i < W * H; i++) if (px[i] && !seen[i]) { // 외딴 점 제거
    const list = flood(i, (j) => px[j], around);
    for (const j of list) { seen[j] = 1; if (list.length < 5) px[j] = null; }
  }
  if (fx) {
    const bright = (i) => px[i] && (Math.max(...px[i]) > 120 || (px[i][0] > 55 && px[i][0] > px[i][1] * 1.9)), done = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) if (!done[i] && bright(i)) {
      const list = flood(i, bright, around);
      for (const j of list) { done[j] = 1; if (list.length >= 70) effect[j] = 1; }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!get(x, y)) continue;
      let v = 1, h = 1;
      for (let k = 1; get(x, y - k); k++) v++; for (let k = 1; get(x, y + k); k++) v++;
      for (let k = 1; get(x - k, y); k++) h++; for (let k = 1; get(x + k, y); k++) h++;
      if (v <= 2 && h >= 5) effect[y * W + x] = 1;
    }
  }

  const out = Buffer.alloc(W * H * 4), filled = new Uint8Array(W * H);
  px.forEach((c, i) => {
    const x = i % W, y = (i / W) | 0;
    if (c) out.set([...c, 255], i * 4);
    else if (side.some(([a, b]) => get(x + a, y + b) && !effect[(y + b) * W + x + a])) out.set([0, 0, 0, 255], i * 4);
    filled[i] = out[i * 4 + 3] ? 1 : 0;
  });
  // 몸 안쪽에 남은 작은 구멍은 그림자이므로 검게 채운다.
  for (let i = 0, seen = filled.slice(); i < W * H; i++) {
    if (seen[i]) continue;
    const list = flood(i, (j) => !filled[j], side);
    for (const j of list) seen[j] = 1;
    if (list.length <= 14 && !list.some((j) => around.some(([a, b]) => effect[j + a + b * W]))) for (const j of list) out.set([0, 0, 0, 255], j * 4);
  }

  // 빈 테두리를 잘라 낸다.
  let l = W, r = 0, t = H, b = 0;
  for (let i = 0; i < W * H; i++) if (out[i * 4 + 3]) { l = Math.min(l, i % W); r = Math.max(r, i % W); t = Math.min(t, (i / W) | 0); b = Math.max(b, (i / W) | 0); }
  const w = r - l + 1, h = b - t + 1, data = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) out.copy(data, y * w * 4, ((y + t) * W + l) * 4, ((y + t) * W + r + 1) * 4);
  return { w, h, data, ax: -left - l - dx, ay: -up - t + lift };
}
