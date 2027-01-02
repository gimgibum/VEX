'use strict';
// Eva: 허공의 균열에서 뻗는 사슬로 붙잡아 묶고 생명력을 빨아들이는 술사. 사슬은 게임에서 도트로 그리고, 나머지 이펙트는 pixelfx.io 것이다. 기술 이름과 수치는 임시다.

const EVA_COLORS = ['#dcc8ff', '#a274ff', '#ffffff', '#6d3cea'];
// 사슬이 나오는 균열의 화면 자리. 손에 붙지 않도록 몸에서 한 걸음 떨어진 허공에 열고, 위아래를 볼 때는 몸을 가리지 않게 옆으로 비켜 둔다
const gateOf = (p, v = p.look, far = 30) => {
  const w = Cam.toView(v), c = Cam.raw(p.x + v.x * far, p.y + v.y * far, Arena.floor(p.x, p.y) + p.z + 25);
  return [c.x + (w.x < -0.2 ? -1 : 1) * (1 - Math.abs(w.x)) * (w.y < 0 ? 24 : 18), c.y];
};
/* 사슬 고리. 넓은 쪽이 보이는 고리와 모로 선 고리를 번갈아 잇는다. 모든 기울기를 그림판 하나에 미리 그려 두고 오려 쓴다. 그림판이 하나여야 그래픽 카드가 수백 개를 한꺼번에 그린다
   가로: 기울기 16, 세로: 둘레의 빛, 모로 선 고리, 모로 선 고리(달아오름), 넓은 고리, 넓은 고리(달아오름) */
const LINKS = {}, LINK = 19, IRON = { ink: '#140a30', tones: ['#57498a', '#8d7fc4', '#c9c0ec', '#ffffff'] }, LIT = { ink: '#2c0f78', tones: ['#a274ff', '#cdb0ff', '#f0e6ff', '#ffffff'] };
function linkArt(size) {
  return LINKS[size] ||= (() => {
    const R = 9, [sheet, g] = makeCanvas(LINK * 16, LINK * 5), r = Math.round(5 * size); g.globalAlpha = 0.28; g.fillStyle = '#7d48f0'; g.fillRect(R - r, R - r + 2, r * 2 + 1, r * 2 - 3); g.fillRect(R - r + 2, R - r, r * 2 - 3, r * 2 + 1); g.globalAlpha = 1;
    for (let row = 1; row < 5; row++) for (let turn = 0; turn < 16; turn++) { g.setTransform(1, 0, 0, 1, turn * LINK, row * LINK); link(g, size, row > 2, turn, !(row & 1)); } // turn: 반 바퀴를 열여섯으로 나눈 기울기
    return sheet;
  })();
}
function link(g, size, flat, turn, lit) {
    const R = 9, a = (turn / 16) * Math.PI, ca = Math.cos(a), sa = Math.sin(a), { ink, tones } = lit ? LIT : IRON, half = (flat ? 2.5 : 2.9) * size, r = flat ? 2.5 * size : 0, w = flat ? 0.85 * Math.sqrt(size) : 0.9 * size;
    const d = (x, y) => { const u = x * ca + y * sa, v = y * ca - x * sa; return Math.abs(Math.hypot(Math.max(0, Math.abs(u) - half), v) - r) - w; }; // 고리의 살까지의 거리
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = d(x, y); if (q > 1) continue; const up = q > 0 ? 0 : clamp(Math.floor(2 + (d(x, y - 1) - d(x, y + 1)) * 0.9 - y * 0.22 - x * 0.1), 0, 3); g.fillStyle = q > 0 ? ink : tones[up]; g.fillRect(x + R, y + R, 1, 1); }
}
// 사슬 끝의 추: 마름모꼴 칼날
function drawBlade(g, x, y, dx, dy, size) {
  for (const [c, r, k] of [['#140a30', 4.4, 1.5], ['#8d7fc4', 3, 0], ['#ffffff', 1.2, -1]]) dotPath(g, [[x - dx * (2 + k), y - dy * (2 + k), 1], [x + dx * 2 * size, y + dy * 2 * size, r * size], [x + dx * (11 * size + k), y + dy * (11 * size + k), 1]], c);
}
/* 사슬을 그린다. pts: 균열에서 끝까지의 화면 점 [x, y]. 고리는 늘어나지 않고 끝에서부터 같은 간격으로 이어져, 길어지면 균열에서 풀려 나온다
   size 고리의 크기, tip 끝에 칼날을 단다, pulse: 0~1 자리에 흐르는 빛들, alpha 진하기, glow 둘레의 은은한 빛, hot 모든 고리가 달아오른다 */
function drawChain(g, pts, { size = 1, tip = false, pulse = null, alpha = 1, glow = true, hot = false } = {}) {
  const gap = 6.4 * size, out = [], n = pts.length - 1; let need = tip ? 3 * size : 0, len = 0; for (let i = n; i > 0; i--) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  for (let i = n, k = 0, run = 0; i > 0; i--) { const [x1, y1] = pts[i], [x0, y0] = pts[i - 1], l = Math.hypot(x0 - x1, y0 - y1); while (need <= run + l && l > 0) { const s = (need - run) / l; out.push([x1 + (x0 - x1) * s, y1 + (y0 - y1) * s, Math.atan2(y1 - y0, x1 - x0), k++, 1 - need / len]); need += gap; } run += l; }
  const R = 9, L = LINK, art = linkArt(size), put = (flat) => { for (const [x, y, a, k, s] of out) if ((k & 1) === (flat ? 1 : 0)) g.drawImage(art, (((Math.round((a / Math.PI) * 16) % 16) + 16) % 16) * L, ((flat ? 3 : 1) + (hot || (!!pulse && pulse.some((q) => Math.abs(q - s) * len < 5)) ? 1 : 0)) * L, L, L, Math.round(x) - R, Math.round(y) - R, L, L); };
  if (glow && alpha === 1) for (const [x, y] of out) g.drawImage(art, 0, 0, L, L, Math.round(x) - R, Math.round(y) - R, L, L);
  g.globalAlpha = alpha; put(true); put(false); if (tip && n) { const [x, y] = pts[n], [u, v] = pts[n - 1], l = Math.hypot(x - u, y - v) || 1; drawBlade(g, x, y, (x - u) / l, (y - v) / l, size); } g.globalAlpha = 1;
}
// 사슬이 드나드는 균열. (dx, dy) 쪽으로 열린 납작한 구멍이고, open(0~1)만큼 벌어진다
const GATES = {}, GATE = 31, SPIN = 20; // 크기와 방향마다 도는 모습 스무 장을 한 줄에 모은다. 한 장씩, 처음 쓸 때 그린다
function drawGate(g, x, y, dx, dy, open, t, size = 1) {
  if (open <= 0) return; const turn = ((Math.round((Math.atan2(dy, dx) / TAU) * 32) % 32) + 32) % 32, wide = Math.max(1, Math.round(9 * size * open)), R = (GATE - 1) / 2;
  const n = ((t * 9 * SPIN) / TAU | 0) % SPIN; g.drawImage(gateArt(wide, turn, n), n * GATE, 0, GATE, GATE, Math.round(x) - R, Math.round(y) - R, GATE, GATE);
}
function gateArt(A, turn, n) {
  const q = (GATES[A * 32 + turn] ||= { pad: makeCanvas(GATE * SPIN, GATE), done: 0 }), [c, g] = q.pad; if (q.done & (1 << n)) return c; q.done |= 1 << n;
  const to = (turn / 32) * TAU, ux = Math.cos(to), uy = Math.sin(to), B = Math.max(2.4, A * 0.467), R = (GATE - 1) / 2;
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    const u = (i * ux + j * uy) / B, v = (j * ux - i * uy) / A, e = Math.hypot(u, v); if (e > 1.5) continue; const a = Math.atan2(v, u) + (n / SPIN) * TAU, x = n * GATE + R, y = R;
    if (e > 1.18) { if (Math.sin(a * 3) < 0.55) continue; g.fillStyle = '#a274ff'; } else g.fillStyle = e > 0.98 ? '#6d3cea' : e > 0.74 ? (Math.sin(a * 2) > -0.2 ? '#f0e6ff' : '#a274ff') : '#0b0520'; g.fillRect(x + i, y + j, 1, 1);
  }
  return c;
}
/* 사슬을 휘두른다. len 길이, sweep: 이 각도(도)만큼 옆에서 휘둘러 들어온다, bow 휘는 정도. 끝의 칼날이 지나간 자리에 빛이 남는다 */
function lash(p, v, len, { dur = 0.34, sweep = 60, bow = 1, crack = true, size = 1 } = {}) {
  const N = 18, from = 30, shape = (t) => {
    const k = clamp(t / dur, 0, 1), out = easeOut(Math.min(1, k / 0.38)), back = clamp((k - 0.6) / 0.4, 0, 1) ** 1.6, L = from + (len - from) * out * (1 - back), turn = sweep * bow * (1 - easeOut(Math.min(1, k / 0.42))), pts = [], [gx, gy] = gateOf(p, v, from), h = Arena.floor(p.x, p.y) + p.z + 25, c0 = Cam.raw(p.x + v.x * from, p.y + v.y * from, h);
    for (let i = 0; i <= N; i++) { // 끝으로 갈수록 늦게 따라와서 S 자로 휘었다가 펴진다
      const s = i / N, lag = tilted(v, turn * s * 1.5 - Math.sin(s * 5 + t * 30) * 9 * s * (1 - Math.min(1, k / 0.45))), d = from + s * (L - from), c = Cam.raw(p.x + lag.x * d, p.y + lag.y * d, h + Math.sin(s * Math.PI) * 16 * (1 - out) * bow), e = (1 - s) ** 1.6;
      pts.push([c.x + (gx - c0.x) * e, c.y + (gy - c0.y) * e + Math.sin(s * Math.PI) * 3 * out]);
    }
    return pts;
  };
  const b = FX.brush(Cam.toView(v).y < -0.1 ? 'under' : 'over', dur, (g, t) => {
    const pts = shape(t), [x, y] = pts[0], [u, w] = pts[3], arc = []; if (t < dur * 0.62) { for (let i = 0; i <= 8; i++) { const q = t - (8 - i) * 0.011; if (q > 0.01) { const e = shape(q)[N]; arc.push([e[0], e[1], 1 + i * 0.34 * size]); } } if (arc.length > 1) { dotPath(g, arc, '#8a58f6', 1); dotPath(g, arc.map(([a, c, r]) => [a, c, r * 0.5]), '#ffffff'); } }
    drawGate(g, x, y, u - x, w - y, Math.min(1, t / 0.05 + 0.3, (dur - t) / 0.06), t, size); if (t < dur * 0.94) drawChain(g, pts, { size, tip: true });
  });
  Sound.whip();
  if (crack) FX.after(dur * 0.36, () => { const x = p.x + v.x * len, y = p.y + v.y * len; FX.play('eva_crack', x, y, { dir: Cam.toView(v).x < 0 ? -1 : 1, layer: layerAt(v), up: Math.max(0, p.z) - 2 }); FX.light(x, y, 110, '#a274ff', 0.16, 0.5); });
  return b;
}
// 두 화면 점 사이를 늘어진 사슬의 점들로 잇는다. to: 얼마나 뻗었는지(0~1)
const slack = (ax, ay, bx, by, sag, to = 1) => Array.from({ length: 15 }, (_, i) => { const s = (i / 14) * to; return [lerp(ax, bx, s), lerp(ay, by, s) + Math.sin(s * Math.PI) * sag]; });
// 몸에서 (bx, by) 쪽으로 떨어진 허공의 균열 자리. 사슬로 상대와 이어져 있을 때 쓴다
const gateTo = (p, bx, by, far = 27) => { const c = Cam.project(p.x, p.y, p.z), dx = bx - c.x, dy = by - (c.y - 24), l = Math.hypot(dx, dy) || 1, r = Math.min(far * (1 + 0.35 * Math.abs(dy / l)), l * 0.45); return [c.x + (dx / l) * r, c.y - 24 + (dy / l) * r]; };
/* 상대 둘레의 바닥에 균열이 열리고 사슬이 솟아 몸을 옭아맨다. 뒤쪽 것은 몸 뒤에 그린다
   tight: 묶여 있는 동안(state 가 bound) 팽팽하게 당겨 몸을 감고, 빼앗은 생명력이 빛이 되어 바닥으로 내려간다 */
function bind(f, dur = 0.8, tight = false) {
  const R = tight ? 46 : 32, n = tight ? 6 : 4, legs = Array.from({ length: n }, (_, i) => { const a = tight ? 0.35 + (i * TAU) / n : [0.5, 2.5, 3.8, 5.6][i]; return { x: f.x + Math.cos(a) * R, y: f.y + Math.sin(a) * R, up: tight ? (Math.sin(a + Cam.yaw) > 0 ? 15 : 27) : [20, 32, 40, 26][i], late: i * 0.025, side: Math.cos(a) < 0 ? -1 : 1 }; }), floor = Arena.floor(f.x, f.y);
  for (const front of [false, true]) FX.brush(front ? 'over' : f, dur, (g, t) => {
    if (tight && f.state !== 'bound') return false; const [bx, by] = bodyAt(f, 0), jerk = tight ? Math.sin(t * 19) * 1.6 : 0, hot = tight && t > dur - 0.16;
    for (const q of legs) {
      const c = Cam.raw(q.x, q.y, floor), at = t - q.late; if (c.y >= by + 1 !== front || at <= 0) continue; const e = easeOut(Math.min(1, at / 0.12)) * (tight ? 1 : 1 - clamp((t - dur + 0.22) / 0.18, 0, 1) ** 2), ex = bx - q.side * (tight ? 4 : 7) + jerk, ey = by - q.up, pts = [], pull = tight ? easeOut(Math.min(1, at / 0.3)) : 0;
      for (let i = 0; i <= 12; i++) { const s = (i / 12) * e, u = 1 - s, mx = lerp(c.x + q.side * 6, (c.x + ex) / 2, pull), my = lerp(Math.min(c.y, ey) - 14, (c.y + ey) / 2 + 3, pull); pts.push([u * u * c.x + 2 * u * s * mx + s * s * ex, u * u * c.y + 2 * u * s * my + s * s * ey]); }
      drawGate(g, c.x, c.y, 0, -1, Math.min(1, at / 0.06, tight ? 1 : (dur - t) / 0.08), t, 0.8); if (e > 0.02) drawChain(g, pts, { hot, glow: !tight, size: tight ? 0.8 : 1, pulse: tight && t > 0.4 ? [1 - ((t * 1.5 + q.late * 9) % 1)] : null });
    }
    if (tight) for (let i = 0; i < 2; i++) { // 몸을 감은 고리
      const wind = easeOut(clamp((t - 0.06 - i * 0.05) / 0.2, 0, 1)); if (!wind) continue; const pts = []; for (let j = 0; j <= 10; j++) { const a = (front ? 0 : Math.PI) + (j / 10) * Math.PI * wind; pts.push([bx + jerk + Math.cos(a) * (13 - i), by - 13 - i * 10 + Math.sin(a) * 4 + Math.cos(a) * (i & 1 ? 4 : -4)]); } drawChain(g, pts, { size: 0.8, glow: false, hot });
    }
  });
}
/* 심연의 속박. r 번지는 반지름, spread 끝까지 번지는 시간, hold 묶어 두는 시간 */
const ABYSS = { r: 168, spread: 0.36, hold: 2.8 };
// 바닥에 놓인 사슬의 원과, 가운데에서 갈라져 나가는 금
function abyssFloor(o) {
  const cracks = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU + fuzz(-0.16, 0.16), l = []; for (let r = 12, b = a; r < ABYSS.r; r += fuzz(12, 24)) { l.push([o.x + Math.cos(b) * r, o.y + Math.sin(b) * r, r]); b = a + fuzz(-0.11, 0.11); } return l; }), end = 0.46 + ABYSS.spread + ABYSS.hold;
  FX.brush('ground', end, (g, t) => {
    const out = clamp((t - 0.46) / ABYSS.spread, 0, 1) * ABYSS.r, fade = clamp((end - t) / 0.3, 0, 1), R = ABYSS.r * easeOut(Math.min(1, t / 0.42)), pts = [];
    if (out > 12) for (const [c, w] of [['#2a1170', 3], [['#6d3cea', '#8a58f6', '#a274ff'][Math.round(1 + Math.sin(t * 9))], 1.2], ['#f0e6ff', 0.3]]) { g.globalAlpha = fade; for (const l of cracks) { const q = l.filter((c) => c[2] <= out).map(([x, y, r]) => { const c = Cam.project(x, y); return [c.x, c.y, Math.max(1, w * (1.5 - r / ABYSS.r))]; }); if (q.length > 1) dotPath(g, q, c); } }
    for (let i = 0; i <= 90; i++) { const a = (i / 90) * TAU + t * 0.5 - 1.2 * (1 - Math.min(1, t / 0.42)) ** 2, c = Cam.project(o.x + Math.cos(a) * R, o.y + Math.sin(a) * R); pts.push([c.x, c.y]); } drawChain(g, pts, { alpha: fade * (t < 0.46 + ABYSS.spread ? 0.99 : 0.6), hot: Math.abs(t - 0.46) < 0.08 });
  });
}
// 사슬이 가운데에서 바깥으로 차례로 솟았다가 바닥으로 되박힌다
function abyssBurst(o) {
  const all = [[44, 5], [88, 8], [132, 11], [160, 13]].flatMap(([r, n], k) => Array.from({ length: n }, (_, i) => { const a = ((i + (k & 1) / 2) / n) * TAU + fuzz(-0.12, 0.12), x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r; return { x, y, at: (r / ABYSS.r) * ABYSS.spread, tall: fuzz(44, 78), lean: Math.cos(a + Cam.yaw) * fuzz(10, 26) + fuzz(-5, 5) }; })).filter((q) => Arena.edge(q.x, q.y) > 4), life = 0.62, mid = Cam.project(o.x, o.y).y;
  for (const front of [false, true]) FX.brush(front ? 'over' : 'under', ABYSS.spread + life, (g, t) => {
    for (const q of all) {
      const u = (t - q.at) / life; if (u <= 0 || u >= 1) continue; const c = Cam.project(q.x, q.y); if (c.y > mid !== front) continue; const up = easeOut(Math.min(1, u / 0.26)), back = clamp((u - 0.5) / 0.5, 0, 1) ** 1.7, H = q.tall * up * (1 - back), pts = [];
      for (let i = 0; i <= 10; i++) { const s = i / 10; pts.push([c.x + q.lean * s * s * up + Math.sin(s * 4 + u * 9) * 4 * s * (1 - up * 0.5), c.y - H * s]); }
      drawGate(g, c.x, c.y, 0, -1, Math.min(1, u / 0.1, (1 - u) / 0.15), t, 0.9); if (H > 5) drawChain(g, pts, { tip: true, glow: false, hot: u < 0.14 });
    }
  });
  for (const [r, n] of [[60, 5], [110, 8], [155, 11]]) FX.after((r / ABYSS.r) * ABYSS.spread, () => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r; FX.debris(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, ['#9c8fa3', '#61566d', '#a274ff'], 2); } Sound.crackle(); FX.shake = Math.max(FX.shake, 4); });
}
// 솟은 사슬에 닿은 상대를 묶는다. 묶인 동안 생명력을 빼앗고, 끝나면 한 번 세게 조이고 부서진다
function shackle(p, f) {
  if (f.safe > 0) { if (f.human) f.justDodge(p); return; }
  strike(p, { only: [f], mult: 1, kb: 0, stun: 0.3, stop: 0.03, gain: 0 }); if (!f.tie(p, ABYSS.hold + 0.1)) return;
  bind(f, ABYSS.hold + 0.1, true); Sound.vine(); FX.light(f.x, f.y, 110, '#a274ff', 0.3, 0.5);
  lay(p, { x: f.x, y: f.y, r: 1, follow: f, life: ABYSS.hold, every: 0.45, wait: 0.45, each: () => f.state === 'bound',
    tick: () => { const n = p.sting(f, 0.5, '#a274ff'); if (!p.dead) p.heal(n); FX.sparks(f.x, f.y, 26, { x: 0, y: 1 }, 5, EVA_COLORS, 0.5); },
    end: () => { Sound.crackle(); Sound.slam(); strike(p, { only: [f], mult: 3.2, kb: 0, stop: 0.07, shake: 5, big: true, gain: 0 }); FX.play('eva_boom', f.x, f.y, { up: 20, dur: 0.45 }); FX.debris(f.x, f.y, ['#c9c0ec', '#8d7fc4', '#57498a', '#a274ff'], 14); f.loose(); } });
}
/* 팽이: 사슬에 감긴 상대가 풀려나며 제자리에서 돌고, 바라보던 쪽으로 미끄러진다. 부딪힌 상대는 날아가고, 힘이 다하면 비틀거리다 쓰러진다 */
const TOP = { wrap: 0.17, spin: 0.95, again: 0.8, whips: 2, speed: 215 }; // 감겨 있는 시간, 도는 시간, 다시 치면 적어도 더 도는 시간, 다시 칠 수 있는 횟수, 미끄러지는 속력
function spinTop(p, f) {
  const q = { f, v: { ...p.look }, speed: 0, a: Math.atan2(-p.look.y, -p.look.x), t: 0, end: TOP.wrap + TOP.spin, left: TOP.whips, bump: new Map(), tick: 0, path: [], over: false };
  const more = () => { if (q.left > 0) p.more = { name: 'skill1', t: q.end - q.t, act: 'whipTop', use: () => q.t > TOP.wrap + 0.45 && rand() < 0.012 }; };
  if (!strike(p, { only: [f], mult: 0.5, kb: 0, stun: 0.3, stop: 0.05, gain: 0 }).length) return false;
  const ok = f.hold(p, q.end, (o, k, t) => {
    const dt = t - q.t, was = q.t; q.t = t; f.grip.dur = q.end;
    if (t < TOP.wrap) { f.turnTo?.({ x: Math.cos(q.a), y: Math.sin(q.a) }); f.show?.('hurt', 0.2); return; }
    if (was < TOP.wrap) { // 잡아채는 순간
      q.speed = TOP.speed; Sound.whip(); Sound.swing(1); p.jolt(4); more(); FX.sparks(f.x, f.y, 26, q.v, 14, EVA_COLORS, 1); FX.light(f.x, f.y, 130, '#a274ff', 0.3, 0.45);
      q.pool = FX.play('eva_whirl', 0, -1, { follow: f, layer: 'ground', loop: true, dur: 9, fade: 0.12 });
    }
    const left = q.end - t, tired = clamp(1 - left / 0.45, 0, 1); // 힘이 다해 가는 정도
    q.speed *= Math.exp(-1.15 * dt); q.a += lerp(31, 13, tired) * dt;
    f.x += q.v.x * q.speed * dt; f.y += q.v.y * q.speed * dt;
    for (const s of Arena.blocks) { if ((s.hc ?? s.h) <= (f.base || 0) + STAIR) continue; const d = Arena.gap(s, f.x, f.y), nx = Arena.gx, ny = Arena.gy, hit = q.v.x * nx + q.v.y * ny; if (d < 11) { f.x += nx * (11 - d); f.y += ny * (11 - d); if (hit < 0) { q.v = { x: q.v.x - 2 * hit * nx, y: q.v.y - 2 * hit * ny }; Sound.punch(false); FX.sparks(f.x, f.y, 20, q.v, 8, EVA_COLORS, 0.7); } } } // 기둥과 벽에서는 튕긴다
    if (Arena.edge(f.x, f.y) < -4) f.grip.dur = q.end = t; // 벼랑을 넘으면 돌던 채로 떨어진다
    f.turnTo?.({ x: Math.cos(q.a), y: Math.sin(q.a) }); f.show?.('idle', 0); if (f.kit) f.bend = { lean: Math.sin(t * 15) * (2 + tired * 7), drop: 0, x: 0, up: 0 }; else f.sway = Math.sin(q.a) * 12;
    q.path.push([f.x, f.y, t]); while (t - q.path[0][2] > 0.5) q.path.shift();
    if ((q.tick += dt) > 0.3) { q.tick = 0; p.sting(f, 0.25, '#a274ff'); FX.dust(f.x, f.y); }
    for (const o of World.targets) { // 부딪힌 상대
      if (o === f || o === p || !o.exposed || Math.abs(o.z) > 30 || groundDist(o, f) > 34 || t < (q.bump.get(o) || 0)) continue;
      q.bump.set(o, t + 0.7); const d = groundDist(o, f) || 1, n = { x: (o.x - f.x) / d + q.v.x, y: (o.y - f.y) / d + q.v.y }, l = Math.hypot(n.x, n.y) || 1;
      if (strike(p, { only: [o], dir: { x: n.x / l, y: n.y / l }, mult: 1, kb: 240, launch: 120, stop: 0.07, shake: 5, big: true, gain: 0 }).length) { q.speed *= 0.8; FX.play('eva_crack', (o.x + f.x) / 2, (o.y + f.y) / 2, { up: 6 }); }
    }
  }, () => { // 쓰러진다
    q.over = true; if (q.pool) q.pool.dur = q.pool.t + 0.12; if (p.more?.act === 'whipTop') p.more = null;
    strike(p, { only: [f], dir: q.v, mult: 1.3, kb: 170, launch: 125, stop: 0.1, shake: 6, big: true, gain: 0 });
    FX.play('eva_boom', f.x, f.y, { up: 6, dur: 0.5 }); FX.play('eva_daze', 0, 1, { follow: f, up: -24, loop: true, dur: 1.5, fade: 0.1 }); Sound.slam();
  });
  if (!ok) return false;
  q.whip = (v) => { // 도는 팽이를 한 번 더 친다
    q.left--; q.v = { ...v }; q.speed = TOP.speed * 1.25; q.end = Math.max(q.end, q.t + TOP.again); q.bump.clear(); p.sting(f, 0.6, '#dcc8ff'); World.hitStop(0.05, [p]); p.jolt(4); more();
    FX.play('eva_crack', f.x, f.y, { dir: Cam.toView(v).x < 0 ? -1 : 1, up: 2 }); FX.sparks(f.x, f.y, 26, v, 14, EVA_COLORS, 1); FX.light(f.x, f.y, 130, '#a274ff', 0.25, 0.45);
  };
  p.top = q; Sound.vine();
  FX.light(f.x, f.y, 130, '#a274ff', 0.3, 0.4);
  FX.brush('over', TOP.wrap, (g, t) => { if (q.over || q.t >= TOP.wrap) return false; const [bx, by] = bodyAt(f, 24), [x, y] = gateTo(p, bx, by); drawGate(g, x, y, bx - x, by - y, 1, t); drawChain(g, slack(x, y, bx, by, -5)); });
  // 몸을 감은 사슬. 감겨 있을 때는 조여 있고, 돌 때는 풀리며 바람처럼 휘돈다. 뒤쪽 절반은 몸 뒤에 그린다
  const coils = (front) => (g) => {
    if (q.over || f.state !== 'held') return false; const c = Cam.project(f.x, f.y, f.z), loose = clamp((q.t - TOP.wrap) / 0.25, 0, 1), dim = clamp((q.end - q.t) / 0.4, 0.25, 1);
    for (let i = 0; i < 3; i++) {
      const up = 13 + i * 13, R = lerp(11, 17 + i * 3, loose), a0 = q.a * 1.15 + i * 1.7, span = lerp(TAU, 3.6 * dim, loose), pts = [];
      for (let j = 0; j <= 24; j++) { const a = a0 - (j / 24) * span, y = Math.sin(a); if (y > 0 !== front) { if (pts.length > 1) drawChain(g, pts, { size: 0.8 }); pts.length = 0; continue; } pts.push([c.x + Math.cos(a) * R, c.y - up + y * R * 0.36]); }
      if (pts.length > 1) drawChain(g, pts, { size: 0.8 });
    }
  };
  FX.brush('over', 9, coils(true)); FX.brush('under', 9, coils(false));
  FX.brush('ground', 9, (g) => { if (q.over) return false; const l = q.path; if (l.length < 3) return; const pts = l.map(([x, y], i) => { const c = Cam.project(x, y); return [c.x, c.y, 1 + (i / l.length) * 5]; }); dotPath(g, pts, '#36198c', 2); dotPath(g, pts.map(([x, y, w]) => [x, y, w * 0.5]), '#a274ff'); }); // 지나온 자국
  return true;
}
// 균열에서 상대의 몸까지 사슬을 휘둘러 친다
function whipTo(p, f) {
  if (!f) return; Sound.whip(); const act = p.act, side = pick([-1, 1]);
  FX.brush('over', 0.24, (g, t) => { if (p.act !== act) return false; const [bx, by] = bodyAt(f, 24), [x, y] = gateTo(p, bx, by), e = easeOut(Math.min(1, t / 0.08)), back = clamp((t - 0.13) / 0.11, 0, 1); drawGate(g, x, y, bx - x, by - y, Math.min(1, t / 0.04 + 0.3, (0.24 - t) / 0.05), t); drawChain(g, slack(x, y, bx, by, -side * Math.hypot(bx - x, by - y) * 0.28 * (1 - e * 0.55), e * (1 - back * 0.95)), { tip: true }); });
}
const bodyAt = (f, up = 26) => { const c = Cam.project(f.x, f.y, f.z); return [c.x, c.y - up]; };
castKit({
  id: 'eva', name: 'Eva', job: '술사 · 마력 사슬', about: '사슬 끝으로 맞힐수록 아픕니다. 상대를 사슬로 감아 팽이처럼 돌리고, 묶어 둔 채 생명력을 빼앗습니다.',
  edge: '#7f6aa8', ghost: '#6d3cea', glow: '#a274ff', sparks: EVA_COLORS, cadence: [3.6, 5.4],
  names: { attack: '사슬 채찍', skill1: '팽이치기', skill2: '영혼 사슬', skill3: '그네 도약', ult: '심연의 속박', dodge: '회피' },
  art() { for (const size of [0.8, 1, 1.3]) linkArt(size); for (const wide of [6, 7, 8, 9]) for (let n = 0; n < SPIN; n++) gateArt(wide, 24, n); }, // 싸우다 멈칫하지 않도록 사슬과 바닥의 균열은 미리 찍어 둔다
  shout: '심연이|널 부른다!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#0e0630', '#6a2cff', '#b892ff', '#e08cff'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '사슬로 앞의 상대를 감아 잡아채 팽이처럼 돌립니다. 벼랑을 넘으면 그대로 떨어지고, 부딪힌 상대는 날아갑니다. 도는 동안 다시 누르면 바라보는 쪽으로 두 번까지 더 칠 수 있습니다.',
    skill2: '둘레의 상대에게 사슬을 겁니다. 4초 동안 느려지고 체력을 빼앗기며, Eva는 그만큼 회복합니다. 멀리 벗어나면 끊어집니다.',
    skill3: '허공에 사슬을 걸고 앞쪽 먼 곳까지 그네처럼 날아가 내려찍습니다. 내려설 자리에 바닥이 있는지 살피세요.',
    ult: '바닥에서 사슬이 번져 솟아 넓은 둘레의 상대를 모두 2.8초 동안 묶습니다. 묶인 상대는 움직이지 못하고 체력을 빼앗기지만, 맞아도 밀려나지는 않습니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['8.2 → 8.5 → 13 → 17.5', '공중 11', '사슬 끝으로 맞히면 ×1.6 안팎'],
    skill1: ['27', '감을 때 5', '도는 동안 3 × 3', '쓰러질 때 13', '다시 칠 때마다 +6', '부딪힌 상대 10'],
    skill2: ['38', '걸 때 6', '빨아들이기 4 × 8', '체력 32 회복'],
    skill3: ['24', '내려찍기 24'],
    ult: ['72', '솟을 때 10', '조이기 5 × 6', '끝날 때 32', '체력 30 회복'],
  },
  skills: { skill1: { mp: 25, cd: 7 }, skill2: { mp: 30, cd: 10 }, skill3: { mp: 20, cd: 6 }, ult: { mp: 50, cd: 17 } },
  reach: { attack: { x0: 0, x1: 104, w: 16 }, skill1: { x0: 0, x1: 128, w: 16 }, skill2: { r: 120 }, skill3: { at: 150, r: 48 }, ult: { r: 168 } },
  range: 84,
  ai: [['ult', 0, 140, 0.25, 0.6], ['skill1', 0, 118, 0.14, 0.45, 18], ['skill2', 0, 110, 0.1, 0.5], ['skill3', 120, 185, 0.06, 0.5, 30], ['attack', 30, 100, 0.25, 0.48, 18]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill2'], demo: { ult: ['ult', 'atk4'] },
  onHit(f, spec, p, tip) { if (tip) { FX.text('TIP', f.x, f.y, 78, '#dcc8ff'); FX.play('eva_boom', f.x, f.y, { up: 20 + Math.max(0, f.z), dur: 0.4 }); } },
  actions: {
    atk1: { dur: 0.44, chain: 0.27, free: 0.34, ...beat('basic', 0.05, 0.42, 'throw', { cut: [2, 2, 3, 5, 6, 7] }), cues: [[0.03, (p) => p.push(90)], [0.04, (p) => lash(p, p.look, 100, { bow: 1 })], [0.15, (p) => p.hitFront({ mult: 0.82, x0: -6, x1: 104, w: 15, kb: 60, far: [66, 1.7] })]] },
    atk2: { dur: 0.44, chain: 0.27, free: 0.34, ...beat('skill1', 0.05, 0.42, 'throw', { cut: [3, 3, 4, 5, 6, 7] }), cues: [[0.03, (p) => p.push(90)], [0.04, (p) => lash(p, p.look, 100, { bow: -1 })], [0.15, (p) => p.hitFront({ mult: 0.85, x0: -6, x1: 104, w: 15, kb: 60, far: [66, 1.7] })]] },
    // 사슬을 한 바퀴 돌려 둘레를 쓸어 낸다
    atk3: {
      dur: 0.62, chain: 0.42, free: 0.5, ...beat('skill1', 0.16, 0.62, 'spin', { turns: 1, cut: [2, 2, 3, 5, 6, 7] }),
      cues: [[0.06, (p) => {
        Sound.whip(); const v0 = { ...p.look }, dur = 0.34, N = 20, shape = (t) => { const k = t / dur, pts = [], L = 94 * Math.sin(Math.min(1, k * 1.5) * 1.57) * (k > 0.8 ? 1 - (k - 0.8) * 3 : 1), h = Arena.floor(p.x, p.y) + p.z + 30; for (let i = 0; i <= N; i++) { const s = i / N, v = tilted(v0, -170 + 400 * easeOut(k) - s * 75), from = Math.min(L, 36 + 20 * Math.max(0, -Cam.toView(v).y) * (1 - s)), d = from + s * (L - from); pts.push(Cam.raw(p.x + v.x * d, p.y + v.y * d, h)); } return pts.map((c) => [c.x, c.y]); };
        for (const front of [true, false]) FX.brush(front ? 'over' : 'under', dur, (g, t) => { const pts = shape(t), [x, y] = pts[0], c = Cam.project(p.x, p.y, p.z + 30), arc = []; if (y >= c.y !== front) return; for (let i = 0; i <= 9; i++) { const q = t - (9 - i) * 0.011; if (q > 0.01) { const e = shape(q)[N]; arc.push([e[0], e[1], 1 + i * 0.34]); } } if (arc.length > 1) { dotPath(g, arc, '#8a58f6', 1); dotPath(g, arc.map(([a, b, r]) => [a, b, r * 0.5]), '#ffffff'); } drawGate(g, x, y, pts[3][0] - x, pts[3][1] - y, Math.min(1, t / 0.05 + 0.3, (dur - t) / 0.06), t); drawChain(g, pts, { tip: true }); }); // 균열도 몸 둘레를 함께 돈다
      }], [0.18, (p) => strike(p, { r: 84, mult: 1.3, kb: 110, stop: 0.06, shake: 3 })]],
    },
    atk4: { dur: 0.78, chain: 0.6, free: 0.62, ...beat('skill1', 0.17, 0.78, 'heavy', { cut: [2, 3, 5, 5, 6, 7] }), cues: [[0.12, (p) => p.push(130)], [0.14, (p) => { lash(p, p.look, 126, { bow: 1.5, sweep: 80, dur: 0.42, size: 1.3 }); }], [0.3, (p) => { const at = p.ahead(118); FX.play('eva_boom', at.x, at.y, { layer: layerAt(p.look) }); FX.light(at.x, at.y, 170, '#a274ff', 0.3, 0.5); Sound.slam(); p.hitFront({ mult: 1.75, x0: -6, x1: 130, w: 19, kb: 180, launch: 130, far: [88, 1.6], stop: 0.11, shake: 6, big: true, gain: 6 }); }]] },
    airAtk: { dur: 0.46, chain: 0.46, free: 0.46, ...beat('basic', 0.05, 0.44, 'throw', { cut: [2, 2, 3, 5, 6, 7] }), cues: [[0, (p) => { p.vz = Math.max(p.vz, 130); }], [0.04, (p) => lash(p, p.look, 94)], [0.15, (p) => strike(p, { x0: -10, x1: 98, w: 17, mult: 1.1, kb: 100, launch: 60, far: [62, 1.5], stop: 0.06, shake: 3 })]] },
    dodge: SLIP,

    // 팽이치기: 휘감은 상대를 잡아채 팽이처럼 돌린다. 도는 동안 다시 누르면 사슬로 쳐서 바라보는 쪽으로 몰 수 있다
    skill1: {
      dur: 0.84, chain: 0.56, free: 0.6, seq: [[0, 0.16, 'skill1', 0, 0], [0.16, 0.32, 'skill1', 1, 2], [0.32, 0.46, 'skill1', 3, 3], [0.46, 0.62, 'skill1', 5, 5], [0.62, 0.84, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.12, -8, 3, 0, -4], [0.18, 10, 3, 0, 8], [0.3, 10, 5, 0, 7], [0.42, -13, 4, 0, -9], [0.6, -8, 5, 0, -6], [0.84, 0, 0, 0, 0]],
      cues: [[0.08, (p) => { p.rope = lash(p, p.look, 126, { dur: 0.36, sweep: 36, crack: false }); }], [0.2, (p) => {
        const v = p.look, near = World.targets.filter((f) => { const dx = f.x - p.x, dy = f.y - p.y; return f !== p && f.exposed && dx * v.x + dy * v.y > -6 && dx * v.x + dy * v.y < 138 && Math.abs(dy * v.x - dx * v.y) < 17 + f.r; }).sort((a, b) => groundDist(a, p) - groundDist(b, p))[0];
        if (!near) { if (p.mine) FX.text('MISS', p.x, p.y, 62, COLOR.silver); return; }
        if (near.state === 'bound') { strike(p, { only: [near], mult: 1.4, kb: 0, stop: 0.06, shake: 3, gain: 0 }); FX.play('eva_crack', near.x, near.y, { up: 0 }); return; } // 묶여 있으면 감아 당기지 못하고 후려친다
        if (spinTop(p, near)) { p.rope.t = p.rope.dur; World.hitStop(0.05, [p]); }
      }]],
    },
    whipTop: { dur: 0.46, chain: 0.26, free: 0.32, ...beat('skill1', 0.07, 0.46, 'throw', { cut: [3, 3, 4, 5, 6, 7] }), cues: [[0.03, (p) => whipTo(p, p.top?.f)], [0.11, (p) => { const q = p.top; if (!q || q.over) return; q.whip(p.look); }]] },

    // 영혼 사슬: 둘레의 상대와 사슬로 이어져 생명력을 빨아들인다. 상대는 느려지고, 멀리 벗어나면 끊어진다
    skill2: {
      dur: 0.66, chain: 0.44, free: 0.48, ...beat('skill2', 0.18, 0.66, 'cast', { cut: [0, 1, 2, 4, 5, 7] }),
      cues: [[0, (p) => { Sound.dark(); FX.play('eva_void', 0, 1, { follow: p, up: 8, layer: 'under', dur: 0.6, fade: 0.14 }); }], [0.18, (p) => {
        const foes = World.targets.filter((f) => f !== p && f.exposed && f.z < 40 && groundDist(f, p) < 122); Sound.vine(); FX.light(p.x, p.y, 190, '#a274ff', 0.4, 0.5); FX.ring(p.x, p.y, 122, '#6d3cea', { dur: 0.45, w: 6 });
        for (const f of foes) {
          if (f.safe > 0) { if (f.human) f.justDodge(p); continue; }
          bind(f); strike(p, { only: [f], mult: 0.6, kb: 0, stun: 0.3, gain: 0 }); let cutOff = false; const t0 = World.time;
          const z = lay(p, { x: f.x, y: f.y, r: 1, life: 4, every: 0.5, wait: 0.4,
            each: (q, dt) => { if (cutOff || p.dead || f.dead) return false; const d = groundDist(f, p); if (d > 185) { cutOff = true; Sound.crackle(); FX.text('BREAK', f.x, f.y, 62, COLOR.silver); FX.sparks((f.x + p.x) / 2, (f.y + p.y) / 2, 26, { x: 0, y: 1 }, 14, EVA_COLORS, 0.8); return false; } f.drag = 0.12; if (d > 96 && f.exposed) { const k = ((d - 96) * 0.5 * dt) / d; f.x += (p.x - f.x) * k; f.y += (p.y - f.y) * k; } q.x = f.x; q.y = f.y; },
            tick: () => { if (f.exposed) p.heal(p.sting(f, 0.35, '#a274ff')); } });
          FX.brush('over', 4, (g) => { if (z.t >= z.life || cutOff || f.dead || p.dead || !World.zones.includes(z)) return false; const t = World.time - t0, [bx, by] = bodyAt(f, 24), [x, y] = gateTo(p, bx, by); drawGate(g, x, y, bx - x, by - y, Math.min(1, t / 0.1, (4 - t) / 0.2), t); drawChain(g, slack(x, y, bx, by, 7 + Math.sin(t * 3) * 2), { pulse: [0, 1].map((j) => 1 - ((t * 0.9 + j / 2) % 1)) }); }); // 빼앗은 생명력이 사슬을 타고 온다
        }
        if (!foes.length && p.mine) FX.text('MISS', p.x, p.y, 62, COLOR.silver);
      }]],
    },

    // 그네 도약: 허공에 사슬을 걸고 크게 날아가 내려찍는다
    skill3: {
      goes: 150, dur: 0.94, chain: 0.74, free: 0.78, pass: true, seq: [[0, 0.14, 'skill3', 0, 2], [0.14, 0.6, 'skill3', 3, 5], [0.6, 0.78, 'skill3', 6, 6], [0.78, 0.94, 'skill3', 7, 7]], sway: [[0, 0, 0, 0, 0], [0.12, -6, 5, 0, -3], [0.2, 9, 0, 0, 3], [0.5, -5, 0, 0, 0], [0.62, 12, 8, 0, 5], [0.78, 8, 6, 0, 4], [0.94, 0, 0, 0, 0]],
      each(p, dt) { if (p.t < 0.14 || p.t > 0.62 || !p.swing) return; const q = p.swing, k = clamp((p.t - 0.14) / 0.46, 0, 1); p.safe = 0.05; p.x = lerp(q.x, q.to.x, k); p.y = lerp(q.y, q.to.y, k); p.z = Math.sin(k * Math.PI) * 62; if ((p.ghostT -= dt) <= 0) { p.ghostT = 0.04; FX.ghost(p, 'ghost', p.pose, 0.22); } },
      cues: [[0.06, (p) => {
        const to = p.ahead(150); p.swing = { x: p.x, y: p.y, to }; Sound.whip(); const act = p.act, hook = { x: (p.x + to.x) / 2, y: (p.y + to.y) / 2 };
        FX.brush('over', 0.52, (g, t) => { if (p.act !== act) return false; const c = Cam.project(hook.x, hook.y, 128), [x, y] = gateTo(p, c.x, c.y); drawGate(g, x, y, c.x - x, c.y - y, Math.min(1, t / 0.05 + 0.3, (0.52 - t) / 0.06), t); drawChain(g, slack(x, y, c.x, c.y, 6, Math.min(1, t / 0.08))); });
        FX.after(0.08, () => FX.play('eva_void', hook.x, hook.y, { z: 104, up: -36, dur: 0.5, fade: 0.1 }));
      }], [0.14, (p) => { Sound.jump(); FX.dust(p.x, p.y, 3); }], [0.61, (p) => {
        p.z = 0; p.swing = null; if (Arena.edge(p.x, p.y) < -3) return; Sound.slam(); p.jolt(6); FX.play('eva_boom', p.x, p.y, { layer: 'under' }); FX.ring(p.x, p.y, 62, '#a274ff'); FX.light(p.x, p.y, 190, '#a274ff', 0.35, 0.5); FX.debris(p.x, p.y, ['#9c8fa3', '#61566d'], 10);
        strike(p, { r: 50, mult: 2.4, kb: 245, launch: 135, stop: 0.1, shake: 6, big: true, gain: 0 });
      }]],
    },

    /* 궁극기 심연의 속박: 바닥이 갈라지며 사슬이 가운데에서 바깥으로 번져 솟아, 닿은 상대를 모두 그 자리에 묶는다. 날려 보내지 않는다 */
    ult: {
      dur: 1.34, chain: 1.06, free: 1.1, safe: true, seq: [[0, 0.3, 'ult', 0, 2], [0.3, 0.46, 'ult', 3, 3], [0.46, 0.66, 'ult', 4, 5], [0.66, 1.02, 'ult', 5, 5], [1.02, 1.34, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.26, 0, 9, 0, 0], [0.42, -4, 0, 9, 0], [0.5, 8, 11, 0, 4], [0.9, 6, 8, 0, 3], [1.34, 0, 0, 0, 0]],
      cues: [[0, (p) => {
        FX.darken(1.5); Sound.dark(); Sound.charge(0.44); FX.text('ABYSS BIND', p.x, p.y, -60, '#dcc8ff', 2, 1.3); FX.light(p.x, p.y, 280, '#6d3cea', 1.6, 0.5); FX.play('eva_whirl', 0, -1, { follow: p, layer: 'ground', loop: true, dur: 1.1, fade: 0.2 }); abyssFloor({ x: p.x, y: p.y });
      }],
      [0.46, (p) => {
        const o = { x: p.x, y: p.y }, done = []; FX.flash = 0.25; Sound.vine(); Sound.slam(); Sound.whip(); p.jolt(10); FX.shake = Math.max(FX.shake, 8); FX.ring(p.x, p.y, ABYSS.r, '#a274ff', { dur: ABYSS.spread + 0.06, w: 8 }); FX.light(p.x, p.y, 320, '#a274ff', 0.6, 0.6); abyssBurst(o);
        lay(p, { ...o, r: 1, life: ABYSS.spread, each(z) { for (const f of World.targets) { if (f === p || done.includes(f) || !f.exposed || f.z > 90 || groundDist(f, o) > ABYSS.r * Math.min(1, z.t / ABYSS.spread)) continue; done.push(f); shackle(p, f); } } });
      }]],
    },
  },
});
