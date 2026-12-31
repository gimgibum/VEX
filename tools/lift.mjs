// 검은 배경의 모션 시트에서 한 프레임을 원본 도트 그대로 들어낸다. 크기도 색도 바꾸지 않는다.
// 몸은 불투명하게 두고 배경에 묻힌 검은 외곽선을 되살리며, 베기와 기운은 검은 배경만 투명하게 뺀다.
//   box     원본에서 자를 범위 [왼쪽, 오른쪽, 위, 아래]
//   foot    발밑 기준점의 원본 좌표 [x, y]
//   plain   이펙트 없이 몸만 그려진 그림. 어두운 도트는 모두 몸으로 본다
//   full    이 다각형 안은 검은 곳까지 불투명하게 둔다 (붉은 달)
//   without 이 다각형들 안의 그림은 뺀다 (옆 프레임에서 넘어온 조각 등)
const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export const inside = (poly, x, y) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};

export function lift(src, { box: [x0, x1, y0, y1], foot: [fx, fy], without = [], full = [], plain = false }) {
  const P = 3, w = x1 - x0 + P * 2, h = y1 - y0 + P * 2, n = w * h, rgb = new Array(n).fill(null);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (without.some((p) => inside(p, x + 0.5, y + 0.5))) continue;
    const i = (y * src.w + x) * 4, c = [src.data[i], src.data[i + 1], src.data[i + 2]];
    if (Math.max(...c) > 17) rgb[(y - y0 + P) * w + x - x0 + P] = c; // 이보다 어두우면 배경의 잡티
  }
  const grow = (mask, r) => { let m = mask; for (let k = 0; k < r; k++) { const o = m.slice(); for (let i = 0; i < n; i++) if (m[i]) for (const [a, b] of k & 1 ? near : near.slice(0, 4)) { const j = i + a + b * w; if (j >= 0 && j < n) o[j] = 1; } m = o; } return m; };
  const shrink = (mask, r) => grow(mask.map((v) => 1 - v), r).map((v) => 1 - v);
  const parts = (ok, ways = 8) => {
    const seen = new Uint8Array(n), out = [];
    for (let i = 0; i < n; i++) if (ok(i) && !seen[i]) {
      const list = [i]; seen[i] = 1;
      for (let k = 0; k < list.length; k++) for (const [a, b] of near.slice(0, ways)) { const j = list[k] + a + b * w; if (j >= 0 && j < n && !seen[j] && ok(j)) { seen[j] = 1; list.push(j); } }
      out.push(list);
    }
    return out;
  };

  // 몸: 색이 거의 없는 어두운 옷과 머리, 그리고 거기에 붙은 은색 장식과 얼굴
  const hue = (c) => Math.max(...c) - Math.min(...c), body = new Uint8Array(n);
  const cloth = (i) => { const c = rgb[i]; return c && Math.max(...c) < 112 && hue(c) < 9 + Math.max(...c) * 0.12; };
  const cloths = parts(cloth).filter((l) => l.length >= 12), put = (l) => { for (const i of l) body[i] = 1; };
  cloths.filter((l) => l.length >= 60).forEach(put);
  const big = grow(body, 6);
  cloths.filter((l) => l.length < 60 && l.filter((i) => big[i]).length > l.length / 2).forEach(put);
  const close = grow(body, 3);
  for (const list of parts((i) => rgb[i] && !body[i] && Math.max(...rgb[i]) > 90)) if (list.length < 160 && list.filter((i) => close[i]).length > list.length * 0.7) for (const i of list) body[i] = 1;
  // 보랏빛이 도는 어두운 옷은 몸에 둘러싸인 자리만 골라 넣는다. 같은 색의 기운은 몸 바깥에 있다.
  const wrap = shrink(grow(body, 11), 10);
  for (let i = 0; i < n; i++) if (wrap[i] && rgb[i] && Math.max(...rgb[i]) < 100 && hue(rgb[i]) < 34) body[i] = 1;
  if (plain) for (const list of parts((i) => rgb[i] && Math.max(...rgb[i]) > 20 && Math.max(...rgb[i]) < 112 && hue(rgb[i]) < 34)) if (list.length >= 6) put(list);
  // 몸 사이의 검은 선과 좁은 틈을 메우고, 바깥에 검은 외곽선을 한 줄 두른다.
  const solid = shrink(grow(body, 3), 3), rim = grow(solid, 1);

  const out = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    const c = rgb[i];
    if (solid[i] || full.some((p) => inside(p, (i % w) - P + x0 + 0.5, Math.floor(i / w) - P + y0 + 0.5)) || (rim[i] && (!c || Math.max(...c) < 60))) { out.set(c ? [...c, 255] : [6, 4, 8, 255], i * 4); continue; }
    if (!c) continue;
    const a = Math.min(1, (Math.max(...c) - 12) / 34); // 검은 배경과 섞인 가장자리는 그만큼 투명하게
    out.set([...c.map((v) => Math.min(255, Math.round(v / Math.max(a, 0.5)))), Math.round(a * 255)], i * 4);
  }
  // 눈가처럼 몸 안에 갇힌 작은 구멍은 그림자다.
  for (const list of parts((i) => out[i * 4 + 3] < 128, 4)) if (list.length <= 40 && list.filter((i) => rim[i]).length > list.length * 0.4) for (const i of list) out.set([6, 4, 8, 255], i * 4);
  for (const list of parts((i) => out[i * 4 + 3] > 40)) if (list.length < 4) for (const i of list) out[i * 4 + 3] = 0; // 외딴 점
  return trim({ w, h, data: out, ax: fx - x0 + P, ay: fy - y0 + P, mask: Uint8Array.from(rim, (v, i) => v && out[i * 4 + 3] > 0 ? 1 : 0) });
}

export function trim({ w, h, data, ax, ay, mask }) {
  let l = w, r = -1, t = h, b = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 8) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  const W = r - l + 1, H = b - t + 1, out = Buffer.alloc(W * H * 4), m = mask && new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    data.copy(out, y * W * 4, ((y + t) * w + l) * 4, ((y + t) * w + r + 1) * 4);
    if (m) m.set(mask.subarray((y + t) * w + l, (y + t) * w + r + 1), y * W);
  }
  return { w: W, h: H, data: out, ax: ax - l, ay: ay - t, mask: m };
}

// 한 그림을 몸(칼 포함)과 이펙트로 나눈다. 크게 이어진 베기와 그 둘레의 조각이 이펙트다.
export function split(f, size = 130) {
  const { w, h, data, mask } = f, n = w * h, seen = new Uint8Array(n), body = Buffer.from(data), fx = Buffer.alloc(n * 4);
  const free = (i) => data[i * 4 + 3] > 8 && !mask[i];
  const close = (list, big) => list.some((i) => { const x = i % w, y = (i / w) | 0; for (let b = -9; b <= 9; b++) for (let a = -9; a <= 9; a++) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h && big[i + a + b * w]) return true; return false; });
  const small = [], big = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (free(i) && !seen[i]) {
    const list = [i]; seen[i] = 1;
    for (let k = 0; k < list.length; k++) for (const [a, b] of near) { const x = (list[k] % w) + a, y = ((list[k] / w) | 0) + b, j = y * w + x; if (x >= 0 && y >= 0 && x < w && y < h && !seen[j] && free(j)) { seen[j] = 1; list.push(j); } }
    if (list.length >= size) for (const j of list) big[j] = 1; else small.push(list);
  }
  for (const list of small) if (!close(list, mask) && close(list, big)) for (const j of list) big[j] = 1;
  for (let j = 0; j < n; j++) if (big[j]) { data.copy(fx, j * 4, j * 4, j * 4 + 4); body.fill(0, j * 4, j * 4 + 4); }
  return { body: trim({ ...f, data: body }), fx: trim({ ...f, data: fx, mask: undefined }) };
}

// 이펙트를 가슴 높이를 중심으로 돌린다. flat 은 바닥에 누운 만큼 세로를 줄이는 비율, out 은 그 방향으로 더 내보낼 도트 수다.
export function turn(f, degrees, flat, out0 = 0) {
  const up = Math.round(f.ay - f.h / 2); // 베기의 가운데가 정확히 그 방향에 오도록 원래 높이를 빼고 돌린다
  const a = (degrees * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), R = Math.ceil(Math.hypot(Math.max(f.ax, f.w - f.ax), Math.max(f.ay, f.h - f.ay)) + Math.abs(up)), W = R * 2, out = Buffer.alloc(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const cols = [];
    for (const v of [0.2, 0.5, 0.8]) for (const u of [0.2, 0.5, 0.8]) {
      const px = x + u - R, py = (y + v - R) / flat, sx = Math.floor(px * c + py * s + f.ax), sy = Math.floor(-px * s + py * c + f.ay - up);
      if (sx < 0 || sy < 0 || sx >= f.w || sy >= f.h) continue;
      const i = (sy * f.w + sx) * 4; if (f.data[i + 3] > 40) cols.push([f.data[i], f.data[i + 1], f.data[i + 2], f.data[i + 3]]);
    }
    if (cols.length < 5) continue;
    const far = (p) => cols.reduce((n, q) => n + Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]), 0);
    out.set(cols.reduce((best, p) => (far(p) < far(best) ? p : best)), (y * W + x) * 4);
  }
  return trim({ w: W, h: W, data: out, ax: Math.round(R - c * out0), ay: Math.round(R + 32 - s * out0 * flat) });
}

// 발밑 기준점을 맞춰 여러 그림을 차례로 겹친다.
export function stack(...list) {
  const l = Math.max(...list.map((f) => f.ax)), t = Math.max(...list.map((f) => f.ay)), w = l + Math.max(...list.map((f) => f.w - f.ax)), h = t + Math.max(...list.map((f) => f.h - f.ay)), data = Buffer.alloc(w * h * 4);
  for (const f of list) for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const i = (y * f.w + x) * 4, a = f.data[i + 3] / 255; if (!a) continue;
    const o = ((y + t - f.ay) * w + x + l - f.ax) * 4, b = data[o + 3] / 255, k = a + b * (1 - a);
    for (let c = 0; c < 3; c++) data[o + c] = Math.round((f.data[i + c] * a + data[o + c] * b * (1 - a)) / k);
    data[o + 3] = Math.round(k * 255);
  }
  return trim({ w, h, data, ax: l, ay: t });
}

export function mirror(f) {
  const data = Buffer.alloc(f.data.length), mask = f.mask && new Uint8Array(f.mask.length);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const i = y * f.w + x, j = y * f.w + f.w - 1 - x; f.data.copy(data, j * 4, i * 4, i * 4 + 4); if (mask) mask[j] = f.mask[i]; }
  return { ...f, data, mask, ax: f.w - 1 - f.ax };
}
