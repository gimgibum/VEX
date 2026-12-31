// 달리기 시트(1536x1024, 9열 6행, 검은 배경)에서 방향별 달리기 프레임을 골라 게임용 도트로 바꾼다.
// pitch 는 도트 하나로 줄일 원본 크기, head 는 머리 쪽 크기. 걷기 그림과 머리 크기를 맞추려고 머리를 조금 더 줄인다.
// 도트 격자가 고르지 않은 그림이라 격자를 찾는 대신 일정한 크기의 칸마다 대표색을 뽑는다.
// 검은 배경에 묻힌 외곽선은 지워진 뒤 1도트 검은 선으로 다시 두른다.

const ROWS = [[24, 164], [194, 334], [367, 504], [533, 664], [684, 825], [856, 994]]; // 행마다 위, 아래 경계
const COLS = [[50, 200], [205, 370], [380, 545], [550, 725], [730, 895], [896, 1070], [1071, 1230], [1231, 1390], [1391, 1536]];
const INK = 30; // 이보다 어두우면(r+g+b) 배경이나 외곽선으로 본다

// 방향별 달리기. '행-열' 뒤의 m 은 좌우로 뒤집으라는 뜻, lift 는 두 발이 뜬 높이, dx 는 발보다 머리가 앞으로 나간 정도.
// 옆과 대각선은 한 걸음, 앞과 뒤는 두 걸음이 한 바퀴다. 모두 오른쪽을 보게 맞춰 두고 왼쪽은 게임에서 뒤집어 그린다.
const RUN = {
  runS: { dx: 5, frames: ['4-6m', '4-4m', '3-7m', '3-6m', '3-5m', '5-4m'], lift: { 5: 3 } },
  runF: { dx: -1, frames: ['1-1m', '1-3', '1-2', '1-1', '1-3m', '1-2m'] },
  runB: { dx: -1, frames: ['2-1', '2-3', '2-4', '2-1m', '2-3m', '2-2'] },
  runD: { dx: 4, frames: ['6-7', '6-8', '6-3m', '6-4m', '6-5m', '6-6m'], lift: { 5: 2 } },
  runU: { dx: 3, frames: ['2-9', '2-6', '2-7', '2-8'], lift: { 3: 2 } },
};

export function runPoses(src, w, h, ax, ay) {
  const out = {};
  for (const [name, { dx, frames, lift = {} }] of Object.entries(RUN)) frames.forEach((id, n) => {
    out[name + n] = cutFrame(src, id.replace('m', ''), { pitch: 2.35, head: 2.8, w, h, ax, ay, dx, flip: id.endsWith('m'), lift: lift[n] || 0 });
  });
  return out;
}

function cutFrame(src, id, { pitch, head = pitch, w, h, ax, ay, flip = false, lift = 0, dx = 0 }) {
  const [r, c] = id.split('-').map((n) => n - 1), [y0, y1] = ROWS[r], [x0, x1] = COLS[c];
  const sum = (x, y) => { const i = (y * src.w + x) * 4; return src.data[i] + src.data[i + 1] + src.data[i + 2]; };
  const on = (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1 && sum(x, y) > INK;

  // 머리 가운데를 가로 기준으로, 가장 낮은 발을 바닥으로 삼는다.
  let top = y1, bottom = y0;
  for (let y = y0; y < y1; y++) { let n = 0; for (let x = x0; x < x1; x++) n += on(x, y); if (n > 3) { top = Math.min(top, y); bottom = y; } }
  let hl = x1, hr = x0;
  for (let y = top + 14; y < top + 40; y++) for (let x = x0; x < x1; x++) if (on(x, y) && on(x + 1, y) && on(x - 1, y)) { hl = Math.min(hl, x); hr = Math.max(hr, x); }
  const cx = (hl + hr) / 2;

  // 아래(발)에서 위(머리)로 올라가며 출력 줄마다 원본 위치와 도트 크기를 정한다. 머리 쪽은 head 크기로 부드럽게 바뀐다.
  const line = [];
  for (let y = ay - 2 - lift, v = bottom + 1; y >= 0; y--) {
    const t = Math.min(1, Math.max(0, (top + 62 - v) / 20)), k = pitch + (head - pitch) * t * t * (3 - 2 * t);
    v -= k; line[y] = [v, k];
  }

  const out = Buffer.alloc(w * h * 4), solid = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; line[y] && x < w; x++) {
    const u0 = x - ax - dx, [sy, size] = line[y];
    const sx = cx + (flip ? -u0 - 1 : u0) * size;
    const cols = []; let total = 0;
    for (let v = Math.ceil(sy); v < sy + size; v++) for (let u = Math.ceil(sx); u < sx + size; u++) {
      total++;
      if (on(u, v)) { const i = (v * src.w + u) * 4; cols.push([src.data[i], src.data[i + 1], src.data[i + 2]]); }
    }
    if (cols.length < total * 0.5) continue;
    let best = cols[0], bestD = Infinity;
    for (const a of cols) { let d = 0; for (const b of cols) d += Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); if (d < bestD) { bestD = d; best = a; } }
    solid[y * w + x] = 1; out.set([...best, 255], (y * w + x) * 4);
  }
  const near = (x, y, m) => (x > 0 && m[y * w + x - 1]) || (x < w - 1 && m[y * w + x + 1]) || (y > 0 && m[(y - 1) * w + x]) || (y < h - 1 && m[(y + 1) * w + x]);
  for (let i = 0; i < w * h; i++) if (solid[i] && !near(i % w, (i / w) | 0, solid)) { solid[i] = 0; out[i * 4 + 3] = 0; } // 외딴 점 제거
  const full = solid.slice();
  for (let i = 0; i < w * h; i++) if (!solid[i] && near(i % w, (i / w) | 0, solid)) { full[i] = 1; out.set([0, 0, 0, 255], i * 4); }
  // 몸 안쪽에 남은 작은 구멍은 그림자이므로 검게 채운다.
  const seen = full.slice();
  for (let s = 0; s < w * h; s++) {
    if (seen[s]) continue;
    const list = [s]; let edge = false; seen[s] = 1;
    for (let k = 0; k < list.length; k++) {
      const x = list[k] % w, y = (list[k] / w) | 0;
      if (!x || !y || x === w - 1 || y === h - 1) edge = true;
      for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (a >= 0 && b >= 0 && a < w && b < h && !seen[b * w + a]) { seen[b * w + a] = 1; list.push(b * w + a); }
    }
    if (!edge && list.length <= 14) for (const i of list) out.set([0, 0, 0, 255], i * 4);
  }
  return out;
}
