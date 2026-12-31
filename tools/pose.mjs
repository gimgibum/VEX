// 뒷모습 공격 그림 만들기. 시트에는 뒤를 보고 공격하는 그림이 없어서, 뒷모습 달리기 프레임의 팔과 칼을 지우고 새 자세로 다시 그린다.
// 좌표는 발밑이 (0, 0), 오른쪽과 아래쪽이 양수다. 각도는 도 단위이고 0 은 화면 오른쪽, 90 은 위쪽이다.
//   r, l    오른팔과 왼팔 [팔 각도, 칼 각도, 팔 길이]. 앞(화면 위쪽)으로 뻗은 팔은 몸 뒤에 가린다
//   squat   자세를 낮출 도트 수, lean 윗몸을 옆으로 기울일 도트 수
const INK = [0, 0, 0], SLEEVE = [[31, 27, 36], [44, 39, 50], [62, 56, 70]], METAL = [[142, 138, 153], [190, 186, 202]], BLADE = [[244, 242, 250], [201, 193, 214], [176, 64, 95]];
const rad = Math.PI / 180;

const inside = (poly, x, y) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c;
  }
  return c;
};

// 팔 하나와 칼. 도트 좌표 → 색
function limb([sx, sy], [arm, blade, len = 9]) {
  const px = new Map(), ca = Math.cos(arm * rad), sa = -Math.sin(arm * rad), hx = sx + ca * len, hy = sy + sa * len;
  const cb = Math.cos(blade * rad), sb = -Math.sin(blade * rad), L = 15;
  for (let y = Math.floor(sy - 28); y < sy + 28; y++) for (let x = Math.floor(sx - 28); x < sx + 28; x++) {
    const dx = x + 0.5 - hx, dy = y + 0.5 - hy, u = dx * cb + dy * sb - 1.5, v = -dx * sb + dy * cb;
    if (u >= 0 && u <= L && Math.abs(v) < 1.75 * (1 - (u / L) ** 4)) {
      px.set(x + ',' + y, u > 2.5 && u < L * 0.72 && Math.abs(v) < 0.7 ? BLADE[2] : v * (cb < 0 ? -1 : 1) > 0.6 ? BLADE[1] : BLADE[0]);
      continue;
    }
    const ax = x + 0.5 - sx, ay = y + 0.5 - sy, a = Math.max(0, Math.min(len, ax * ca + ay * sa)), ox = ax - ca * a, oy = ay - sa * a, d = Math.hypot(ox, oy);
    if (d > 2.7 - a * 0.07) continue;
    px.set(x + ',' + y, SLEEVE[oy < -0.9 ? 2 : oy < 0.9 ? 1 : 0]);
  }
  for (const [k, c] of [[0.55, METAL[0]], [0.95, METAL[1]]]) px.set(Math.floor(sx + ca * len * k) + ',' + Math.floor(sy + sa * len * k), c); // 소매의 징과 손목 장식
  return px;
}

export function pose(frame, { cutR, cutL, armR, armL, r, l, squat = 0, lean = 0 }) {
  const R = 44, W = R * 2, H = 100, G = 84, at = (x, y) => (y + G) * W + x + R; // 넉넉한 도화지에 옮긴다
  const body = new Array(W * H).fill(null);
  for (let y = 0; y < frame.h; y++) for (let x = 0; x < frame.w; x++) {
    const i = (y * frame.w + x) * 4;
    if (!frame.data[i + 3]) continue;
    let X = x - frame.ax, Y = y - frame.ay;
    if (inside(cutR, X + 0.5, Y + 0.5) || inside(cutL, X + 0.5, Y + 0.5)) continue;
    if (Y < -13) X += Math.round(lean * Math.min(1, (-13 - Y) / 20)), Y += squat; // 허리 아래 몇 줄을 접어 자세를 낮춘다
    else if (Y < -13 + squat) continue;
    body[at(X, Y)] = [...frame.data.subarray(i, i + 3)];
  }
  const solid = (g, i) => g[i] && g[i] !== INK && g[i][0] + g[i][1] + g[i][2] > 0, near = [1, -1, W, -W], round = [...near, W + 1, W - 1, 1 - W, -W - 1];
  for (let i = 0; i < body.length; i++) if (body[i] && !solid(body, i) && !round.some((d) => solid(body, i + d))) body[i] = null; // 지운 자리의 남은 외곽선
  for (let i = W; i < body.length - W; i++) if (!body[i] && near.some((d) => solid(body, i + d))) body[i] = INK;

  // 지운 칼에서 떨어져 남은 조각 없애기: 몸에 이어지지 않은 작은 덩어리는 버린다
  const seen = new Uint8Array(body.length);
  for (let i = 0; i < body.length; i++) if (body[i] && !seen[i]) {
    const part = [i]; seen[i] = 1;
    for (let k = 0; k < part.length; k++) for (const d of round) { const j = part[k] + d; if (body[j] && !seen[j]) { seen[j] = 1; part.push(j); } }
    if (part.length < 60) for (const j of part) body[j] = null;
  }

  const shift = (p) => [p[0] + lean * 0.6, p[1] + squat], out = body.slice();
  for (const [from, spec] of [[armL, l], [armR, r]]) {
    if (!spec) continue;
    const px = limb(shift(from), spec), a = ((spec[0] % 360) + 360) % 360, behind = a > 25 && a < 155, layer = new Map();
    for (const key of px.keys()) { const [x, y] = key.split(',').map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!px.has(x + dx + ',' + (y + dy))) layer.set(at(x + dx, y + dy), INK); }
    for (const [key, c] of px) { const [x, y] = key.split(',').map(Number); layer.set(at(x, y), c); }
    for (const [i, c] of layer) if (!behind || !body[i]) out[i] = c === INK && behind && out[i] ? out[i] : c;
  }

  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  out.forEach((c, i) => { if (c) { x0 = Math.min(x0, i % W); x1 = Math.max(x1, i % W); y0 = Math.min(y0, (i / W) | 0); y1 = Math.max(y1, (i / W) | 0); } });
  const w = x1 - x0 + 1, h = y1 - y0 + 1, data = Buffer.alloc(w * h * 4);
  out.forEach((c, i) => { if (c) data.set([...c, 255], ((((i / W) | 0) - y0) * w + (i % W) - x0) * 4); });
  return { w, h, data, ax: R - x0, ay: G - y0 };
}

export const mirror = (f) => {
  const data = Buffer.alloc(f.data.length);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) f.data.copy(data, (y * f.w + f.w - 1 - x) * 4, (y * f.w + x) * 4, (y * f.w + x + 1) * 4);
  return { ...f, data, ax: f.w - f.ax };
};
