// 걷기, 뛰기, 대시와 서 있는 그림을 만든다. tools/build_cast.mjs 가 쓴다.
// Yuri는 받은 그림(초록 바탕, 여덟 방향 × 여덟 장)을 줄여서 쓴다.
// 다른 캐릭터는 걷는 원화가 없어서, 손질을 마친 평타 그림에서 다리만 떼어 내고 몸은 그대로 둔 채 다리를 새로 그려 넣는다.
// 몸 길이는 어느 장에서도 같다. 몸 전체가 도트 단위로 오르내리고, 머리카락과 옷자락과 팔만 조금 늦게 따라온다.
import { readPNG } from './png.mjs';
import { tint } from './motions.mjs';

export const G = 95; const C = 128; // 바닥 선(발바닥은 그 바로 위 줄까지), 칸의 크기
export const lum = (v) => 0.3 * (v & 255) + 0.59 * ((v >> 8) & 255) + 0.11 * ((v >> 16) & 255);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* 한 다리가 여덟 장 동안 지나는 길: [앞으로, 위로, 발끝이 들린 각도]. 다른 다리는 네 장 늦게 같은 길을 간다. hop: 몸이 오르내리는 도트 */
const GAIT = {
  run: { foot: [[8, 0, 14], [3.5, 0, 0], [-4, 0, -4], [-9, 2.5, -50], [-9.5, 6, -80], [-5, 7.5, -70], [3, 6.5, -25], [8.5, 4, 4]], hop: [0, -1, 0, 2, 0, -1, 0, 2] },
  walk: { foot: [[6, 0, 10], [3.2, 0, 0], [0, 0, 0], [-3.2, 0, 0], [-6, 0.8, -28], [-4, 3.2, -36], [0.5, 3, -12], [4.5, 1.8, 6]], hop: [-1, 0, 0, 0, -1, 0, 0, 0] },
  // 대시는 네 장이고 두 다리의 길을 따로 적는다: 몸을 낮추고 앞발을 멀리 뻗었다가 딛는다
  dash: { foot: [[6, 0.5, 0], [10, 2, 8], [10.5, 1.5, 12], [7.5, 0, 8]], back: [[-8.5, 0.5, -35], [-11, 2, -58], [-11, 3.5, -70], [-8, 5, -75]], hop: [-1, -1, -2, -2] },
};
const TURN = { 0: 0, 1: 45, 2: 90, 6: -90, 7: -45 }; // 게임의 방향 → 화면 오른쪽에서 보는 사람 쪽으로 돈 각도

function hemAt(line, x) { for (let i = 1; i < line.length; i++) if (x <= line[i][0]) { const [a, b] = line[i - 1], [c, d] = line[i]; return x <= a ? b : b + ((d - b) * (x - a)) / (c - a || 1); } return line.at(-1)[1]; }
const along = ([x0, y0, x1, y1, r], x, y) => { // 뿌리에서 끝까지 얼마나 왔는지(0~1). 줄기에서 멀어지면 0
  const dx = x1 - x0, dy = y1 - y0, t = ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy), u = clamp(t, 0, 1), far = Math.hypot(x - x0 - dx * u, y - y0 - dy * u);
  return t <= 0 ? 0 : clamp(t, 0, 1) * clamp((r + 3 - far) / 3, 0, 1);
};

// 다리 두 개를 그린다. 다리는 허벅지, 종아리, 신발 세 토막이고, 무릎은 발 자리에 맞춰 굽는다
function legs(gait, k, turn, hip, o, tones) {
  const a = (turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), face = Math.abs(s), wide = o.wide ?? 2.4 + 1.1 * face, fat = 0.75 * face, L = o.leg ?? 6.3, parts = [], hop = gait.hop[k] + (o.rise || 0);
  const spot = (f, up, b) => [hip + f * c - b * s, G - 0.5 - up + (f * s + b * c) * 0.15, f * s + b * c]; // 앞으로, 위로, 오른쪽으로 → 화면 x, y, 가까운 정도
  for (const side of [1, -1]) {
    const [f, up, tip] = side > 0 ? gait.foot[k] : gait.back ? gait.back[k] : gait.foot[(k + 4) % 8], F = f * (o.stride ?? 1), t = (tip * Math.PI) / 180, ank = [F, up + 3.1], H = [0, L * 2 + 2.3 + hop * 0.6];
    let dx = ank[0] - H[0], dy = ank[1] - H[1], d = Math.hypot(dx, dy); const most = L * 2 * 0.995; if (d > most) { H[1] = ank[1] + Math.sqrt(Math.max(1, most * most - dx * dx)); dy = ank[1] - H[1]; d = Math.hypot(dx, dy); }
    const bend = Math.sqrt(Math.max(0, L * L - (d * d) / 4)), knee = [(H[0] + ank[0]) / 2 - (dy / d) * bend, (H[1] + ank[1]) / 2 + (dx / d) * bend];
    const turned = (u, v) => [ank[0] + u * Math.cos(t) - v * Math.sin(t), ank[1] + u * Math.sin(t) + v * Math.cos(t)], heel = turned(-0.9, -1.2 + fat), toe = turned((o.toe ?? 3.6) * (1 - face * 0.3), -1.5 + fat), b = side * wide;
    const P = [H, knee, ank, heel, toe].map(([u, v]) => spot(u, v, b)), near = b * c + F * s * 0.2, thick = o.thick ?? 1;
    parts.push({ near: near - 0.02, a: P[0], b: P[1], r0: 3.7 * thick, r1: 3.2 * thick, kind: 0, side }, { near: near + 0.01, a: P[1], b: P[2], r0: 3.1 * thick, r1: 2.6 * thick, kind: 0, side }, { near: near + 0.02, a: P[3], b: P[4], r0: 2.1 + fat, r1: 1.75 + fat, kind: 1, side });
  }
  const S = 5, tone = new Int8Array(C * C), who = new Int8Array(C * C), out = new Uint32Array(C * C);
  for (let y = 70; y < G; y++) for (let x = 30; x < 100; x++) {
    const hits = {}; let on = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const X = x + (i + 0.5) / S, Y = y + (j + 0.5) / S; let top = null, light = 0;
      for (const p of parts) { const dx = p.b[0] - p.a[0], dy = p.b[1] - p.a[1], u = clamp(((X - p.a[0]) * dx + (Y - p.a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), px = X - p.a[0] - dx * u, py = Y - p.a[1] - dy * u, r = p.r0 + (p.r1 - p.r0) * u; if (px * px + py * py <= r * r && (!top || p.near > top.near)) { top = p; light = (-px * 0.55 - py) / r; } }
      if (top) { on++; const key = top.side * 10 + top.kind; (hits[key] ||= [0, 0])[0]++; hits[key][1] += light; }
    }
    if (on < S * S * 0.5) continue;
    const [key, [n, l]] = Object.entries(hits).sort((p, q) => q[1][0] - p[1][0])[0], i = y * C + x, v = l / n; who[i] = +key > 0 ? 1 : -1; tone[i] = (Math.abs(+key) % 10 ? 4 : 0) + (v > 0.25 ? 3 : v > -0.45 ? 2 : 1);
  }
  const nearSide = parts.reduce((m, p) => (p.near > m.near ? p : m)).side, even = Math.abs(c) < 0.3;
  for (let y = 70; y < G; y++) for (let x = 30; x < 100; x++) { const i = y * C + x; if (!tone[i]) continue;
    const edge = [i - 1, i + 1, i - C, i + C].some((q) => !tone[q] && !(q === i - C && y < 80)) || [i - 1, i + 1].some((q) => tone[q] && who[q] !== who[i] && who[i] === nearSide), back = !even && who[i] !== nearSide; let v = edge ? 0 : tone[i] % 4; if (back && v > 1) v--;
    out[i] = tones[v]; }
  return out;
}

// 그림 한 장에서 다리를 떼고, 여덟 장의 걸음을 만든다. o.keep(색, x, y): 선 아래에서도 남길 도트, o.paint: 다리를 그리는 다른 방법
export function cycle(base, o, gait, d) {
  const turn = TURN[d], up = new Uint32Array(C * C), cutoff = []; for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const i = y * C + x; if (!base[i]) continue; if (y + 0.5 < hemAt(o.hem, x + 0.5) || o.keep?.(base[i], x, y)) up[i] = base[i]; else if (y > 87) cutoff.push(base[i]); }
  const byLight = cutoff.length ? cutoff.sort((p, q) => lum(p) - lum(q)) : [0], pick = (q) => byLight[Math.floor(q * (byLight.length - 1))], tones = o.tones || [pick(0.04), pick(0.35), pick(0.6), pick(0.8)];
  const frames = []; for (let k = 0; k < gait.foot.length; k++) {
    const hop = gait.hop[k] + (o.rise || 0), out = o.paint ? o.paint(gait, k, turn, hop) : legs(gait, k, turn, o.hip, o, tones), beat = (k / 4) * Math.PI * 2, arm = (k / 8) * Math.PI * 2, side = Math.round(-Math.sin((turn * Math.PI) / 180) * Math.sin(((k + 0.5) / 8) * Math.PI * 2) * 0.8); // 앞뒤로 볼 때는 딛는 발 쪽으로 몸이 실린다
    for (let y = 20; y < C; y++) for (let x = 0; x < C; x++) {
      const Y = y + hop, lean = Math.round((o.lean || 0) * clamp((84 - Y) / 18, 0, 1)), X = x - lean - side; let wx = 0, wy = 0;
      for (const q of o.tails || []) { const w = along(q, X, Y), [, , , , , ax, ay, lag = 0] = q; if (w) { const v = Math.sin(beat - lag - w * 1.4) * w; wx += ax * v; wy += ay * v; } }
      for (const q of o.arms || []) { const [, , , , , ax, ay, lag = 0, stiff] = q, w = stiff ? +(along(q, X, Y) > 0.02) : along(q, X, Y); if (w) { const v = Math.cos(arm - lag) * w; if (stiff) wx = wy = 0; wx += ax * v; wy += ay * v; if (stiff) break; } }
      const sx = Math.round(X - wx), sy = Math.round(Y - wy); if (sx < 0 || sy < 0 || sx >= C || sy >= C) continue; const v = up[sy * C + sx]; if (v) out[y * C + x] = v;
    }
    frames.push(out);
  }
  return frames;
}

/* 걸을 때와 뛸 때의 몸. from: 몸을 가져올 그림 / hem: 이 선 아래의 다리를 떼어 낸다 [x, y] / hip: 골반의 가로 자리 / rise: 웅크린 그림을 세우는 도트 / lean: 앞으로 기울기
   tails: 늦게 따라오는 머리카락과 옷자락 [뿌리 x, y, 끝 x, y, 굵기, 좌우, 위아래, 늦기] / arms: 걸음마다 한 번 흔드는 팔 (같은 차례) */
const nix = {
  0: { from: 'basic0', hip: 65, hem: [[54.5, 91], [55, 88], [61, 86], [61.5, 85], [66.5, 85], [67, 80], [71.5, 80], [72, 85], [80, 85]] },
  1: { from: 'basic0', hip: 66, hem: [[62, 87.5], [63, 84], [65, 80], [73, 80], [73.5, 89], [82, 89]] },
  2: { from: 'basic0', hip: 65.3, hem: [[54, 88], [59.5, 88], [60, 80], [67, 80], [67.5, 88], [80, 88]] },
  7: { from: 'basic0', hip: 64.5, hem: [[60, 88], [62, 86], [65, 84], [67, 86.5], [80, 86.5]] },
  6: { from: 'basic0', hip: 64.5, hem: [[50, 89.5], [62, 89.5], [64, 88], [80, 89.5]] },
};
const aliceS = { hip: 64.7, wide: 2.9, thick: 0.9, hem: [[59.5, 89], [60, 83], [62, 81], [68, 81], [69.5, 83], [70, 89]] }, aliceN = { hip: 63.5, wide: 3, thick: 0.9, hem: [[57, 91], [58, 87], [63, 85.5], [68, 87], [69, 91]] };
const frostS = { from: 'basic7', hip: 64.3, hem: [[54, 99], [54.5, 89], [59, 87.5], [61, 83], [67, 83], [69, 87.5], [76, 89]] }, frostNE = { from: 'basic7', hip: 62.5, hem: [[50, 89], [56, 89], [60, 86.5], [66, 85.5], [70.5, 87], [71.5, 87], [72, 99]] };
const BODY = {
  NIX: {
    run: {
      0: { ...nix[0], lean: 2, tails: [[60, 60, 48, 76, 6, 1.2, 2], [60, 80, 51, 88, 4, 0.6, 1.6, 0.6]], arms: [[62, 74, 65, 84, 2, 2.6, 0], [70, 74, 75, 84, 2, -2.4, 0]] },
      1: { ...nix[1], lean: 1, tails: [[60, 60, 48, 76, 6, 1.2, 2], [62, 80, 56, 87, 4, 0.8, 1, 0.6]], arms: [[72, 74, 78, 87, 2, 2, 0], [60, 74, 61, 80, 2, -1, 0]] },
      2: { ...nix[2], tails: [[57, 62, 53, 75, 4, 1.4, 1], [60, 80, 57, 88, 3, 1, 0, 0.5], [68, 80, 72, 88, 3, -1, 0, 0.5]], arms: [[55, 72, 55, 85, 2, 0, 1.3], [74, 72, 75, 85, 2, 0, -1.3]] },
      7: { ...nix[7], lean: 1, tails: [[61, 58, 49, 74, 6, 1.2, 2], [60, 80, 54, 87, 4, 0.8, 1, 0.6]], arms: [[69, 72, 73, 84, 2, 2, 0]] },
      6: { ...nix[6], tails: [[66, 62, 66, 82, 5, 2, 0], [58, 82, 56, 90, 4, 1, 0, 0.5], [70, 82, 72, 90, 4, -1, 0, 0.5]], arms: [[54, 72, 52, 84, 2, 0, 1.3], [73, 72, 75, 84, 2, 0, -1.3]] },
    },
    walk: {
      0: { ...nix[0], tails: [[60, 62, 49, 78, 6, 1, 0.8]], arms: [[62, 74, 65, 84, 2, 1.8, 0], [70, 74, 75, 84, 2, -1.6, 0]] },
      1: { ...nix[1], tails: [[60, 62, 49, 78, 6, 1, 0.8]], arms: [[72, 74, 78, 87, 2, 1.5, 0]] },
      2: { ...nix[2], tails: [[57, 62, 53, 75, 4, 1, 0]], arms: [[55, 72, 55, 85, 2, 0, 1], [74, 72, 75, 85, 2, 0, -1]] },
      7: { ...nix[7], tails: [[61, 60, 50, 75, 6, 1, 0.8]], arms: [[69, 72, 73, 84, 2, 1.5, 0]] },
      6: { ...nix[6], tails: [[66, 62, 66, 82, 5, 1.2, 0]], arms: [[54, 72, 52, 84, 2, 0, 1], [73, 72, 75, 84, 2, 0, -1]] },
    },
  },
  ALICE: {
    run: {
      0: { from: 'basic5', hip: 62, hem: [[56, 87], [57, 85.5], [66, 85], [66.5, 80.5], [75, 80.5]], tails: [[60, 66, 47, 75, 7, 0.8, 2], [56, 80, 45, 82, 5, 0, 2, 0.5]], arms: [[67, 72, 78, 72, 4, 1.6, 1.4]] },
      1: { from: 'basic5', hip: 62, hem: [[54, 88], [56, 86], [62, 86], [62.5, 84], [65, 82], [75, 82]], tails: [[58, 66, 44, 74, 7, 0.8, 2], [56, 82, 45, 87, 5, 0.5, 1.6, 0.5]], arms: [[68, 73, 79, 77, 4, 1.4, 1.4]] },
      2: { from: 'basic0', ...aliceS, tails: [[56, 68, 52, 79, 4, 1.2, 1.2], [71, 68, 75, 79, 4, -1.2, 1.2], [58, 80, 56, 88, 4, 1.2, 0, 0.5], [70, 80, 73, 88, 4, -1.2, 0, 0.5]] },
      7: { from: 'basic5', hip: 60.5, hem: [[52, 88], [54, 85], [57, 84], [63, 85], [68, 83], [75, 83]], tails: [[60, 66, 46, 74, 7, 0.8, 2], [55, 80, 43, 83, 5, 0.3, 1.8, 0.5]], arms: [[68, 72, 80, 70, 4, 1.4, 1.4]] },
      6: { from: 'basic0', ...aliceN, tails: [[63, 66, 63, 82, 9, 1.6, 0], [58, 82, 55, 90, 4, 1.2, 0, 0.5], [68, 82, 72, 90, 4, -1.2, 0, 0.5]] },
    },
    walk: {
      0: { from: 'basic0', hip: 65, hem: [[55, 91], [56, 88], [60, 87], [66, 87], [67, 85.5], [76, 85.5]], tails: [[60, 66, 51, 78, 7, 1, 0.8]] },
      1: { from: 'basic0', hip: 62.5, hem: [[54.5, 91], [55, 88], [58, 87], [63, 87], [64, 85], [75, 85]], tails: [[58, 66, 47, 78, 7, 1, 0.8]] },
      2: { from: 'basic7', ...aliceS, tails: [[56, 68, 52, 79, 4, 1, 0], [71, 68, 75, 79, 4, -1, 0]] },
      7: { from: 'basic0', hip: 62.5, hem: [[54.5, 91], [55, 88], [58, 87], [66, 86.5], [75, 86.5]], tails: [[60, 66, 48, 76, 7, 1, 0.8]] },
      6: { from: 'basic7', ...aliceN, tails: [[63, 66, 63, 82, 9, 1, 0]] },
    },
  },
  ZERO: {
    run: {
      0: { from: 'basic1', hip: 64, rise: 4, hem: [[51, 99], [51.5, 86], [67, 86], [67.5, 79], [80, 79]], tails: [[60, 72, 44, 74, 4, 1, 2.4]] },
      1: { from: 'basic1', hip: 61, rise: 1, hem: [[46.5, 99], [47, 86], [60, 86], [62, 83], [64, 81], [80, 81]], tails: [[58, 68, 42, 76, 4, 1, 2.4]] },
      2: { from: 'basic1', hip: 63.5, rise: 1, hem: [[51, 87], [58.5, 87], [59, 84], [65.5, 84], [66, 87], [71.5, 87], [72, 89.5], [80, 90.5]], tails: [[57, 69, 49, 76, 4, 1.2, 2]] },
      7: { from: 'basic1', hip: 62, rise: 2, hem: [[47.5, 99], [48, 86], [57, 87], [63, 87.5], [64, 83], [80, 83]], tails: [[56, 69, 39, 74, 4, 1, 2.4]] },
      6: { from: 'basic1', hip: 63, rise: 2, hem: [[48, 87], [58, 87], [62, 86], [70, 87], [80, 86]], tails: [[58, 69, 45, 76, 4, 1, 2.2]] },
    },
    walk: {
      0: { from: 'basic7', hip: 62, hem: [[51, 99], [51.5, 84], [60, 86], [66, 85], [70, 83], [80, 83]], tails: [[56, 66, 52, 76, 3, 1.2, 0]], arms: [[61, 70, 61, 80, 3, 1.4, 0]] },
      1: { from: 'basic7', hip: 63, hem: [[51, 99], [51.5, 85], [62, 87], [62.5, 82], [78, 82]], tails: [[56, 68, 50, 77, 3, 1.2, 0]], arms: [[59, 70, 59, 80, 3, 1.2, 0]] },
      2: { from: 'basic7', hip: 63, hem: [[51, 87], [57.5, 87], [58, 83.5], [66, 83.5], [66.5, 87], [71.5, 87], [72, 99]], arms: [[54, 69, 54, 82, 3, 0, 1], [72, 69, 73, 80, 3, 0, -1]] },
      7: { from: 'basic7', hip: 63, hem: [[51, 99], [51.5, 86], [60, 86], [67, 86], [67.5, 80], [80, 80]], tails: [[57, 68, 50, 75, 3, 1.2, 0.6]] },
      6: { from: 'basic7', hip: 64, hem: [[51.5, 99], [52, 88], [76, 88]], tails: [[64, 70, 64, 82, 4, 1, 0]], arms: [[54, 69, 53, 82, 3, 0, 1], [73, 69, 74, 82, 3, 0, -1]] },
    },
  },
  EVA: {
    run: {
      0: { from: 'basic1', hip: 65, lean: 1, hem: [[53, 89], [55, 87.5], [60, 85.5], [64, 82], [66, 78.5], [78, 78.5]], tails: [[62, 80, 51, 87, 5, 0.6, 2], [54, 72, 46, 86, 5, 1, 1.6, 0.6]], arms: [[70, 71, 77, 77, 3, -2.4, 0.6]] },
      1: { from: 'basic1', hip: 63.5, lean: 1, hem: [[50.5, 99], [51, 89], [56, 87], [60, 84], [62, 81], [65, 81], [67, 86.5], [73, 88], [80, 88]], tails: [[61, 78, 51, 86, 5, 0.8, 1.6], [53, 76, 45, 89, 5, 1, 1.4, 0.6]], arms: [[70, 71, 75, 76, 3, -2, 0.6]] },
      2: { from: 'basic1', hip: 64.5, hem: [[53, 99], [53.5, 89], [59, 87], [62, 81], [67, 81], [70, 87], [76, 89]], tails: [[60, 78, 55, 88, 4, 1.3, 0.8], [68, 78, 75, 88, 4, -1.3, 0.8], [53, 72, 46, 88, 5, 1.2, 1, 0.6]], arms: [[70, 70, 73, 77, 3, 0, -1.3]] },
      7: { from: 'basic1', hip: 61.5, lean: 1, hem: [[54, 89], [58, 86], [62, 83], [65, 79.5], [76, 79.5]], tails: [[62, 78, 53, 87, 5, 0.6, 1.8], [54, 75, 47, 87, 5, 1, 1.4, 0.6]], arms: [[69, 73, 76, 71, 3, -1.4, 1.2]] },
      6: { from: 'basic1', hip: 63, hem: [[52, 89], [57, 87.5], [61, 82], [63, 79], [65, 82], [70, 87.5], [74, 89]], tails: [[59, 78, 54, 88, 4, 1.3, 0.8], [67, 78, 73, 88, 4, -1.3, 0.8], [72, 76, 81, 70, 6, 1, 1.4, 0.6]], arms: [[56, 72, 51, 80, 3, 0, 1.3]] },
    },
    walk: {
      0: { from: 'basic7', hip: 66, hem: [[56, 99], [56.5, 89], [59, 87.5], [63, 84], [66, 80.5], [76, 80.5]], tails: [[58, 78, 52, 92, 5, 1.2, 0]], arms: [[62, 70, 60, 79, 3, 1.4, 0], [71, 72, 73, 79, 2, -1.2, 0]] },
      1: { from: 'basic7', hip: 65.5, hem: [[56, 99], [56.5, 88], [60, 87.5], [62, 85], [64, 82], [68, 82], [69, 88.5], [80, 88.5]], tails: [[56, 78, 50, 92, 5, 1.2, 0]], arms: [[70, 71, 73, 80, 2, -1.2, 0]] },
      2: { from: 'basic7', hip: 64.5, hem: [[55.5, 99], [56, 88], [60, 87], [62, 82], [67, 82], [69, 87], [80, 88]], tails: [[55, 78, 51, 92, 5, 1.2, 0]], arms: [[56, 70, 55, 79, 3, 0, 1], [72, 70, 73, 79, 3, 0, -1]] },
      7: { from: 'basic7', hip: 62.5, hem: [[52.5, 99], [53, 89], [57, 87.5], [62, 84], [66, 80], [76, 80]], tails: [[54, 78, 49, 92, 5, 1.2, 0]] },
      6: { from: 'basic7', hip: 64, hem: [[55, 89], [58, 87.5], [61, 83], [63, 80], [65, 83], [69, 87.5], [72, 89], [73, 99]], tails: [[74, 79, 77, 92, 5, 1.2, 0]], arms: [[56, 70, 53, 80, 3, 0, 1], [72, 70, 74, 79, 3, 0, -1]] },
    },
  },
  FROST: {
    run: {
      0: { from: 'basic2', hip: 61, rise: 2, hem: [[50, 84], [52, 84], [54, 86], [57.5, 88.5], [60, 86], [63, 82.5], [66, 79.5], [80, 79.5]], tails: [[60, 68, 45, 71, 6, 0.6, 2.2], [56, 82, 53, 88, 5, 1, 1, 0.5]], arms: [[55, 75, 39, 82, 2.5, 0, 1, 0, 1]] },
      1: { from: 'basic2', hip: 62, rise: 1, hem: [[49, 84], [52, 83], [55, 86], [58.5, 88.5], [61, 85], [64, 81], [66, 79], [80, 79]], tails: [[60, 67, 44, 72, 6, 0.6, 2.2], [57, 82, 53, 87, 5, 1, 1, 0.5]], arms: [[54, 75, 36, 83, 2.5, 0, 1, 0, 1]] },
      2: { ...frostS, tails: [[55, 62, 51, 78, 4, 1.4, 1], [72, 62, 77, 78, 4, -1.4, 1], [59, 80, 56, 88, 4, 1.2, 0, 0.5], [69, 80, 74, 88, 4, -1.2, 0, 0.5]], arms: [[56, 78, 45, 95, 3, 0, 1, 0, 1]] },
      7: { ...frostNE, lean: 1, tails: [[59, 62, 46, 74, 6, 0.8, 2], [58, 80, 49, 88, 5, 0.8, 1.4, 0.5]], arms: [[70, 78, 81, 95, 3, 1, 0, 0, 1]] },
      6: { from: 'basic6', hip: 64, hem: [[50, 87], [60, 86], [64, 87.5], [68, 86], [73, 87], [74, 99]], tails: [[63, 64, 63, 76, 8, 1.8, 0], [58, 78, 53, 86, 4, 1.2, 0, 0.5]], arms: [[74, 76, 84, 91, 3, 0, 1, 0, 1]] },
    },
    walk: {
      0: { from: 'basic7', hip: 64.5, hem: [[56, 99], [56.5, 89], [60, 88], [64, 84], [68, 84], [69, 88.5], [76, 88.5]], tails: [[58, 64, 48, 78, 6, 1, 0.8]], arms: [[58, 79, 48, 95, 3, 1, 0, 0, 1]] },
      1: { from: 'basic7', hip: 66, hem: [[57, 99], [57.5, 88], [61, 88], [65, 83], [68, 83], [72, 87.5], [80, 87.5]], tails: [[60, 64, 50, 78, 6, 1, 0.8]], arms: [[59, 79, 48, 95, 3, 1, 0, 0, 1]] },
      2: { ...frostS, tails: [[55, 62, 51, 78, 4, 1, 0], [72, 62, 77, 78, 4, -1, 0]] },
      7: { ...frostNE, tails: [[59, 62, 47, 75, 6, 1, 0.8]] },
      6: { from: 'basic7', hip: 64, hem: [[50, 89.5], [60, 89.5], [64, 91], [68, 89.5], [73, 89.5], [74, 99]], tails: [[63, 64, 63, 76, 8, 1.2, 0]] },
    },
  },
  THORN: {
    run: {
      0: { from: 'basic1', hip: 64, rise: 3, hem: [[52, 92.5], [54, 89], [60, 89], [65, 88], [67, 84], [68, 80], [80, 80]], tails: [[62, 82, 48, 88, 6, 0.6, 2.2]] },
      1: { from: 'basic1', hip: 65, rise: 2, hem: [[54, 91], [55, 89], [62, 89.5], [66, 87], [69, 84], [72, 85.5], [80, 85.5]], tails: [[62, 82, 49, 87, 6, 0.6, 2]] },
      2: { from: 'basic1', hip: 65.5, rise: 1, hem: [[55, 91], [56, 88], [61, 86.5], [64, 82], [67, 82], [70, 87], [80, 89]], tails: [[60, 80, 53, 88, 5, 1.2, 1.2], [70, 80, 77, 88, 5, -1.2, 1.2]] },
      7: { from: 'basic1', hip: 66, rise: 2, hem: [[57, 89], [62, 87.5], [68, 85.5], [71, 83.5], [80, 85]], tails: [[65, 79, 52, 86, 6, 0.6, 2.2]] },
      6: { from: 'basic1', hip: 65, rise: 1, hem: [[54, 91], [57, 88], [62, 87], [66, 86], [70, 88], [76, 89]], tails: [[58, 80, 48, 87, 5, 1.2, 1.4], [70, 80, 74, 88, 5, -1.2, 1]] },
    },
    walk: {
      0: { from: 'basic7', hip: 68, hem: [[59, 93], [60, 90], [65, 89], [69, 86], [70, 81], [80, 81]], tails: [[64, 80, 57, 91, 5, 1.2, 0]] },
      1: { from: 'basic7', hip: 67.5, hem: [[60, 93], [61, 90.5], [65, 89], [67, 87], [70, 83], [72, 83], [73, 87.5], [80, 87.5]], tails: [[63, 80, 56, 91, 5, 1.2, 0]] },
      2: { from: 'basic7', hip: 66.5, hem: [[57.5, 99], [58, 90], [62, 89], [64, 84], [68, 84], [70, 89], [80, 90]], tails: [[72, 78, 75, 89, 4, -1.2, 0]] },
      7: { from: 'basic7', hip: 67.5, hem: [[58, 90.5], [64, 90], [68, 88], [70, 82], [80, 82]], tails: [[64, 78, 54, 89, 5, 1.2, 0.6]] },
      6: { from: 'basic7', hip: 63, hem: [[56, 92], [58, 90], [62, 87], [65, 87], [67.5, 90], [68.5, 90], [69, 99]], tails: [[58, 78, 54, 90, 5, 1.2, 0]] },
    },
  },
};

// Yuri의 시트: 줄은 앞, 앞 오른쪽, 오른쪽, 뒤 오른쪽, 뒤, 뒤 왼쪽, 왼쪽, 앞 왼쪽. 칸은 디딤, 눌림, 밀기, 뜸이 두 번
const SHEET = { scale: 0.35, row: [2, 1, 0, 7, 6, 5, 4, 3], head: [67, 65.5, 64.5, 62.5, 61, 65.5, 64, 65.5] };
export function drawn(file, colours) { // colours: 밝기를 맞출 색들. 돌려주는 것은 방향마다 { walk0…, run0…, dash0… }
  const im = readPNG(file), cw = im.w / 8, ch = im.h / 8, t = 1 / SHEET.scale, at = (x, y) => { const i = (y * im.w + x) * 4, [r, g, b] = im.data.subarray(i, i + 3); return g > 110 && g - Math.max(r, b) > 50 ? null : [r, Math.min(g, (r + b) * 0.45), b]; }; // 초록 바탕을 빼고, 테두리에 번진 초록도 뺀다
  const small = {}; SHEET.row.forEach((row, d) => {
    const cells = Array.from({ length: 8 }, (_, k) => { const X = Math.round(k * cw), Y = Math.round(row * ch), px = []; let top = 1e9, low = 0; for (let y = 0; y < Math.floor(ch); y++) for (let x = 0; x < Math.floor(cw); x++) { const c = at(X + x, Y + y); px.push(c); if (c) { top = Math.min(top, y); low = Math.max(low, y); } }
      let n = 0, m = 0; const w = Math.floor(cw); for (let y = top; y < top + 14; y++) for (let x = 0; x < w; x++) if (px[y * w + x]) { n++; m += x + 0.5; } return { px, w, h: Math.floor(ch), low, mid: m / n }; });
    const ground = Math.max(...cells.map((c) => c.low)), mid = cells.reduce((a, c) => a + c.mid, 0) / 8;
    const shrink = (c, base) => { const out = new Float64Array(C * C * 4); for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const u0 = mid + (x - SHEET.head[d]) * t, v0 = base + 1 + (y - G) * t; let n = 0, all = 0; const sum = [0, 0, 0];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const u = Math.floor(u0 + ((i + 0.5) / 4) * t), v = Math.floor(v0 + ((j + 0.5) / 4) * t), p = u >= 0 && v >= 0 && u < c.w && v < c.h ? c.px[v * c.w + u] : null, f = (i === 1 || i === 2) && (j === 1 || j === 2) ? 4 : 1; all += f; if (!p) continue; n += f; for (let q = 0; q < 3; q++) sum[q] += p[q] * f; }
      if (n / all >= 0.5) out.set([...sum.map((q) => q / n), 1], (y * C + x) * 4); } return out; };
    cells.forEach((c, k) => { small[`${d}run${k}`] = shrink(c, ground); small[`${d}walk${k}`] = shrink(c, c.low); }); // 걸을 때는 몸이 뜨지 않게 발을 바닥에 붙인다
    [2, 3, 7, 0].forEach((k, i) => { small[`${d}dash${i}`] = shrink(cells[k], cells[k].low + (k % 4 === 3 ? 3 : 0)); });
  });
  const all = tint(small, colours, Object.keys(small).filter((k) => /run[0145]/.test(k))), out = SHEET.row.map(() => ({})); for (const [k, f] of Object.entries(all)) out[+k[0]][k.slice(1)] = f; // 밝기는 여덟 방향에 같은 곡선을 쓴다
  return out;
}

export function steps(NAME, moves, d) { // moves: 그 방향의 손질한 동작 그림들. 서기, 걷기, 뛰기, 대시
  const { walk, run } = BODY[NAME], out = { idle0: moves[walk[d].from] }; for (const [act, o, gait] of [['walk', walk[d], GAIT.walk], ['run', run[d], GAIT.run], ['dash', { ...run[d], lean: (run[d].lean || 0) + (d === 2 || d === 6 ? 0 : 2) }, GAIT.dash]]) cycle(moves[o.from], o, gait, d).forEach((f, k) => { out[act + k] = f; });
  return out;
}
