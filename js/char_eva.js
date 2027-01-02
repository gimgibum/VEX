'use strict';
// Eva: 어깨 위 허공에 연 균열에서 쇠사슬을 부리는 술사. 사슬로 꿰뚫고, 끌어오고, 철퇴를 돌리고, 혼을 뽑아낸다. 사슬과 철퇴는 게임에서 도트로 그리고, 나머지 이펙트는 pixelfx.io 것이다. 기술 이름과 수치는 임시다.

const EVA_COLORS = ['#dcc8ff', '#a274ff', '#ffffff', '#6d3cea'];
// 사슬이 나오는 균열. 손이나 몸에 붙지 않도록 어깨 위 뒤쪽 허공에 떠 있다. side: -1 왼쪽, 1 오른쪽, 0 머리 위. [x, y, 높이]
const gateAt = (p, side, v = p.look) => { const back = side ? 24 : 6; return [p.x - v.x * back - v.y * side * 23, p.y - v.y * back + v.x * side * 23, Arena.floor(p.x, p.y) + p.z + (side ? 54 : 68)]; };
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
/* 사슬 창: 어깨 위 균열에서 사슬이 곧게 튀어나와 찌르고 되감긴다. 뻗는 동안은 팽팽하고, 되감길 때만 늘어진다
   len 닿는 거리, side 어느 쪽 균열, turn 옆으로 벌리는 각도(도), tip 끝의 높이 */
function spear(p, side, len, { dur = 0.3, size = 1, turn = 0, tip = 24 } = {}) {
  const v = tilted(p.look, turn), N = 10, out = 0.055, stay = 0.075, off = fuzz(0, 6);
  FX.brush(Cam.toView(v).y < -0.1 ? 'under' : 'over', dur, (g, t) => {
    const k = clamp((t - out - stay) / (dur - out - stay), 0, 1), to = easeOut(Math.min(1, t / out)) * (1 - k * k), [gx, gy, gz] = gateAt(p, side, v), h = Arena.floor(p.x, p.y) + p.z + tip, hum = t < 0.16 ? (1 - t / 0.16) * 2.4 : 0, pts = [];
    for (let i = 0; i <= N; i++) { const q = (i / N) * to, w = Math.sin(q * Math.PI), c = Cam.raw(lerp(gx, p.x + v.x * len, q), lerp(gy, p.y + v.y * len, q), lerp(gz, h, q) - w * 15 * k + Math.sin(q * 15 + t * 70 + off) * w * hum); pts.push([c.x, c.y]); }
    const [x, y] = pts[0], [a, b] = pts[N]; if (t < 0.12) { const w = (1 - t / 0.12) * 4.5 * size, l = [[...pts[3], 1], [...pts[8], w + 1], [a, b, 1]]; dotPath(g, l, '#8a58f6', 2); dotPath(g, l, '#f0e6ff'); } // 찌르는 순간의 빛
    drawGate(g, x, y, a - x, b - y, Math.min(1, t / 0.04 + 0.4, (dur - t) / 0.06), t, size); if (to > 0.06) drawChain(g, pts, { size, tip: true, hot: t < 0.1 });
  });
  Sound.whip();
}
// 찌른 끝에서 튀는 불꽃
const prick = (p, far, turn = 0, n = 7) => { const v = tilted(p.look, turn), x = p.x + v.x * far, y = p.y + v.y * far; FX.light(x, y, 90, '#a274ff', 0.14, 0.45); FX.sparks(x, y, 24 + Math.max(0, p.z), v, n, EVA_COLORS, 0.7); };
// 두 화면 점 사이를 늘어진 사슬의 점들로 잇는다. to: 얼마나 뻗었는지(0~1)
const slack = (ax, ay, bx, by, sag, to = 1) => Array.from({ length: 15 }, (_, i) => { const s = (i / 14) * to; return [lerp(ax, bx, s), lerp(ay, by, s) + Math.sin(s * Math.PI) * sag]; });
// 상대 둘레의 바닥에 균열이 열리고 사슬이 솟아 몸을 옭아맨다. 묶여 있는 동안(state 가 bound) 팽팽하게 당겨 몸을 감고, 빼앗은 생명력이 빛이 되어 바닥으로 내려간다. 뒤쪽 것은 몸 뒤에 그린다
function bind(f, dur) {
  const legs = Array.from({ length: 6 }, (_, i) => { const a = 0.35 + (i * TAU) / 6; return { x: f.x + Math.cos(a) * 46, y: f.y + Math.sin(a) * 46, up: Math.sin(a + Cam.yaw) > 0 ? 15 : 27, late: i * 0.025, side: Math.cos(a) < 0 ? -1 : 1 }; }), floor = Arena.floor(f.x, f.y);
  for (const front of [false, true]) FX.brush(front ? 'over' : f, dur, (g, t) => {
    if (f.state !== 'bound') return false; const [bx, by] = bodyAt(f, 0), jerk = Math.sin(t * 19) * 1.6, hot = t > dur - 0.16;
    for (const q of legs) {
      const c = Cam.raw(q.x, q.y, floor), at = t - q.late; if (c.y >= by + 1 !== front || at <= 0) continue; const e = easeOut(Math.min(1, at / 0.12)), ex = bx - q.side * 4 + jerk, ey = by - q.up, pts = [], pull = easeOut(Math.min(1, at / 0.3));
      for (let i = 0; i <= 12; i++) { const s = (i / 12) * e, u = 1 - s, mx = lerp(c.x + q.side * 6, (c.x + ex) / 2, pull), my = lerp(Math.min(c.y, ey) - 14, (c.y + ey) / 2 + 3, pull); pts.push([u * u * c.x + 2 * u * s * mx + s * s * ex, u * u * c.y + 2 * u * s * my + s * s * ey]); }
      drawGate(g, c.x, c.y, 0, -1, Math.min(1, at / 0.06), t, 0.8); if (e > 0.02) drawChain(g, pts, { hot, glow: false, size: 0.8, pulse: t > 0.4 ? [1 - ((t * 1.5 + q.late * 9) % 1)] : null });
    }
    for (let i = 0; i < 2; i++) { // 몸을 감은 고리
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
// 바닥의 균열에서 사슬이 솟았다가 되박힌다. all: { x, y, at 솟는 때, tall 높이, lean 기우는 정도 } 목록
function sprout(all, life, mid) {
  for (const front of [false, true]) FX.brush(front ? 'over' : 'under', Math.max(...all.map((q) => q.at)) + life, (g, t) => {
    for (const q of all) {
      const u = (t - q.at) / life; if (u <= 0 || u >= 1) continue; const c = Cam.project(q.x, q.y); if (c.y > mid() !== front) continue; const up = easeOut(Math.min(1, u / 0.26)), back = clamp((u - 0.5) / 0.5, 0, 1) ** 1.7, H = q.tall * up * (1 - back), pts = [];
      for (let i = 0; i <= 10; i++) { const s = i / 10; pts.push([c.x + q.lean * s * s * up + Math.sin(s * 4 + u * 9) * 4 * s * (1 - up * 0.5), c.y - H * s]); }
      drawGate(g, c.x, c.y, 0, -1, Math.min(1, u / 0.1, (1 - u) / 0.15), t, 0.9); if (H > 5) drawChain(g, pts, { tip: true, glow: false, hot: u < 0.14 });
    }
  });
}
// 사슬이 가운데에서 바깥으로 차례로 솟는다
function abyssBurst(o) {
  const mid = Cam.project(o.x, o.y).y; sprout([[44, 5], [88, 8], [132, 11], [160, 13]].flatMap(([r, n], k) => Array.from({ length: n }, (_, i) => { const a = ((i + (k & 1) / 2) / n) * TAU + fuzz(-0.12, 0.12), x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r; return { x, y, at: (r / ABYSS.r) * ABYSS.spread, tall: fuzz(44, 78), lean: Math.cos(a + Cam.yaw) * fuzz(10, 26) + fuzz(-5, 5) }; })).filter((q) => Arena.edge(q.x, q.y) > 4), 0.62, () => mid);
  for (const [r, n] of [[60, 5], [110, 8], [155, 11]]) FX.after((r / ABYSS.r) * ABYSS.spread, () => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r; FX.debris(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, ['#9c8fa3', '#61566d', '#a274ff'], 2); } Sound.crackle(); FX.shake = Math.max(FX.shake, 4); });
}
// 솟은 사슬에 닿은 상대를 묶는다. 묶인 동안 생명력을 빼앗고, 끝나면 한 번 세게 조이고 부서진다
function shackle(p, f) {
  if (f.safe > 0) { if (f.human) f.justDodge(p); return; }
  strike(p, { only: [f], mult: 1, kb: 0, stun: 0.3, stop: 0.03, gain: 0 }); if (!f.tie(p, ABYSS.hold + 0.1)) return;
  bind(f, ABYSS.hold + 0.1); Sound.vine(); FX.light(f.x, f.y, 110, '#a274ff', 0.3, 0.5);
  lay(p, { x: f.x, y: f.y, r: 1, follow: f, life: ABYSS.hold, every: 0.45, wait: 0.45, each: () => f.state === 'bound',
    tick: () => { const n = p.sting(f, 0.5, '#a274ff'); if (!p.dead) p.heal(n); FX.sparks(f.x, f.y, 26, { x: 0, y: 1 }, 5, EVA_COLORS, 0.5); },
    end: () => { Sound.crackle(); Sound.slam(); strike(p, { only: [f], mult: 3.2, kb: 0, stop: 0.07, shake: 5, big: true, gain: 0 }); FX.play('eva_boom', f.x, f.y, { up: 20, dur: 0.45 }); FX.debris(f.x, f.y, ['#c9c0ec', '#8d7fc4', '#57498a', '#a274ff'], 14); f.loose(); } });
}
/* 사슬 작살. 날아가다 상대에게 박히면 Eva 앞까지 끌어오며 생명력을 빼앗고, 기둥이나 상자에 박히면 거꾸로 Eva가 그리로 날아간다
   far 닿는 거리, speed 날아가는 속력, drag 끌어오는 시간, stop 끌려온 상대가 멈추는 자리 */
const HOOK = { far: 225, speed: 900, drag: 0.36, stop: 36, back: 0.16 };
function harpoon(p) {
  const v = { ...p.look }, o = { x: p.x, y: p.y }, act = p.act, high = Arena.floor(p.x, p.y) + p.z, q = (p.hook = { L: 14, mode: 'out', t: 0, from: 0, f: null, haul: null }), at = (d) => ({ x: o.x + v.x * d, y: o.y + v.y * d }), turn = (mode) => { q.mode = mode; q.from = q.t; };
  Sound.whip(); Sound.swing(2);
  lay(p, { x: p.x, y: p.y, r: 1, life: 1.6, each(z, dt) {
    q.t = z.t; if (q.mode === 'back') return z.t - q.from < HOOK.back; if (q.mode === 'haul') return !!q.haul; if (q.mode !== 'out') return;
    const step = HOOK.speed * dt; q.L += step; const c = at(q.L);
    const f = World.targets.filter((f) => { const dx = f.x - o.x, dy = f.y - o.y, a = dx * v.x + dy * v.y; return f !== p && f.exposed && Math.abs(f.z + (f.base || 0) - high) < 42 && a > q.L - step - f.r && a < q.L + f.r && Math.abs(dy * v.x - dx * v.y) < 16 + f.r; }).sort((a, b) => groundDist(a, o) - groundDist(b, o))[0];
    if (f && Arena.sees(o, f)) { snag(p, q, f, v, turn); return; }
    const wall = Arena.touch(z, c.x, c.y, high + 20, 2);
    if (wall) { Sound.punch(false); FX.sparks(c.x, c.y, 22, { x: -v.x, y: -v.y }, 12, ['#ffffff', '#ffd98a', '#c9c0ec'], 0.8); if (q.L > 62 && p.act === act) { const to = at(q.L - 20); q.haul = { x: p.x, y: p.y, to, t: 0, dur: Math.max(0.16, (q.L - 20) / 640) }; turn('haul'); Sound.jump(); FX.dust(p.x, p.y, 3); } else turn('back'); return; }
    if (q.L > HOOK.far) turn('back');
  } });
  let last = null; FX.brush(Cam.toView(v).y < -0.1 ? 'under' : 'over', 1.7, (g, t) => { // 사슬과 작살촉
    if (q.mode === 'back' && q.t - q.from > HOOK.back - 0.02) return false; if (q.mode === 'haul' && !q.haul) return false;
    const [gx, gy, gz] = gateAt(p, 1, v), a = Cam.raw(gx, gy, gz), c = at(q.L), tip = q.f ? (([x, y]) => ({ x, y }))(bodyAt(q.f, 22)) : Cam.raw(c.x, c.y, high + 22); if (q.mode !== 'back') last = tip; const k = q.mode === 'back' ? 1 - clamp((q.t - q.from) / HOOK.back, 0, 1) : 1, e = last || tip, bx = lerp(a.x, e.x, k), by = lerp(a.y, e.y, k), taut = q.f ? Math.sin(t * 60) * 1.5 : 0;
    drawGate(g, a.x, a.y, bx - a.x, by - a.y, Math.min(1, t / 0.05 + 0.4), t, 1.15); const pts = slack(a.x, a.y, bx, by, q.mode === 'back' ? 12 : taut); drawChain(g, pts, { size: 1.15, hot: t < 0.08, pulse: q.f ? [1 - ((t * 3.2) % 1), 1 - ((t * 3.2 + 0.5) % 1)] : null }); drawHook(g, pts);
  });
}
// 작살촉: 뒤로 꺾인 미늘이 달린 칼날
function drawHook(g, pts) {
  const [x, y] = pts.at(-1), [a, b] = pts.at(-2), l = Math.hypot(x - a, y - b) || 1, u = (x - a) / l, w = (y - b) / l; drawBlade(g, x - u * 3, y - w * 3, u, w, 1.25);
  for (const s of [-1, 1]) for (const [c, grow] of [['#140a30', 2], ['#c9c0ec', 0]]) dotPath(g, [[x + u * 3, y + w * 3, 2], [x - u * 3 - w * s * 6, y - w * 3 + u * s * 6, 2], [x - u * 8 - w * s * 7, y - w * 8 + u * s * 7, 1]], c, grow);
}
function snag(p, q, f, v, turn) { // 작살이 상대에게 박혔다
  if (!strike(p, { only: [f], dir: v, mult: 0.6, kb: 1, stun: 0.36, stop: 0.07, shake: 3, gain: 2 }).length) { turn('back'); return; }
  const from = { x: f.x, y: f.y, z: f.z }, to = { x: p.x + v.x * HOOK.stop, y: p.y + v.y * HOOK.stop }; let n = 0; q.L = groundDist(f, p); if (p.name === 'skill1') p.t = Math.max(p.t, 0.36); // 잡아채는 몸짓으로
  const ok = f.hold(p, HOOK.drag, (w, k, t) => { const e = k * k * (3 - 2 * k); w.x = lerp(from.x, to.x, e); w.y = lerp(from.y, to.y, e); w.z = lerp(from.z, 0, e) + Math.sin(k * Math.PI) * 15; if (t > 0.1 * (n + 1) && n < 3) { n++; const got = p.sting(w, 0.35, '#a274ff'); if (!p.dead) p.heal(got); FX.dust(w.x, w.y, 1); } },
    (w) => { q.f = null; turn('back'); q.L = HOOK.stop; Sound.punch(true); strike(p, { only: [w], dir: v, mult: 1, kb: 1, stun: 0.62, stop: 0.07, shake: 4, big: true, gain: 2 }); });
  if (!ok) { turn('back'); return; } q.f = f; turn('drag'); Sound.vine(); FX.light(f.x, f.y, 120, '#a274ff', 0.25, 0.5); FX.play('eva_crack', f.x, f.y, { dir: Cam.toView(v).x < 0 ? -1 : 1, up: Math.max(0, f.z) - 2 });
}
/* 철퇴. 머리 위 균열에 매달린 가시 철구가 둘레를 돈다. r 도는 반지름, life 도는 시간, w 도는 빠르기, hit 철구가 닿는 거리, fly 던져서 나아가는 거리 */
const MACE = { r: 84, life: 3.2, w: 5.2, hit: 20, fly: 220, speed: 560 }, BALL = { R: 11, n: 41, turns: 12, art: null };
function bakeBall() { // 돌아가는 모습 열두 장
  const spikes = []; for (let i = 0; i < 16; i++) { const y = 1 - ((i + 0.5) / 16) * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963; spikes.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  BALL.art = Array.from({ length: BALL.turns }, (_, n) => {
    const a = (n / BALL.turns) * TAU, c = Math.cos(a), s = Math.sin(a), { R } = BALL, o = (BALL.n - 1) / 2, dirs = spikes.map(([x, y, z]) => [x * c + z * s, y * 0.94 - (z * c - x * s) * 0.34, (z * c - x * s) * 0.94 + y * 0.34]).sort((p, q) => p[2] - q[2]), px = new Map();
    const put = (x, y, col) => px.set(y * 64 + x, col);
    const spike = ([dx, dy, dz]) => { for (const ink of [1, 0]) for (let i = 0; i <= 24; i++) { const k = i / 24, d = R * 0.78 + k * (R * 0.22 + 6), w = (1 - k) * 2.3 + (ink ? 1.1 : 0); for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, y) <= w) put(Math.round(o + dx * d + x), Math.round(o + dy * d + y), ink ? IRON.ink : IRON.tones[clamp(Math.round(0.9 + (dz * 0.8 - dy) * 1 - y * 0.3), 0, 3)]); } };
    for (const d of dirs) if (d[2] < -0.1) spike(d);
    for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) { const d = Math.hypot(x, y); if (d > R + 0.9) continue; const z = Math.sqrt(Math.max(0, R * R - d * d)) / R, l = z * 0.55 - (y / R) * 0.65 - (x / R) * 0.25, u = (x / R) * c - z * s, vein = Math.abs(Math.sin(u * 7 + (y / R) * 4)) < 0.16; put(x + o, y + o, d > R ? IRON.ink : vein ? (l > 0.2 ? '#cdb0ff' : '#a274ff') : l > 0.78 ? '#8d7fc4' : l > 0.3 ? '#57498a' : l > -0.25 ? '#352a5c' : '#221a40'); }
    for (const d of dirs) if (d[2] >= -0.1) spike(d);
    return bake(BALL.n, BALL.n, (x, y) => px.get(y * 64 + x) || null);
  });
}
function swingMace(p) {
  const q = (p.mace = { a: Math.atan2(p.look.y, p.look.x) - 1.4, R: 16, x: p.x, y: p.y, w: MACE.w, mode: 'turn', t: 0, again: new Map(), toss: null, spin: 0, d: 0, path: [] }); Sound.vine(); Sound.dark();
  const stop = () => { q.mode = 'down'; q.t = 0; if (p.more?.act === 'hurl') p.more = null; }, smash = (spec) => { // 철구에 닿은 상대
    for (const f of World.targets) { if (f === p || !f.exposed || f.z > 46 || groundDist(f, q) > MACE.hit + f.r || (q.again.get(f) || 0) > World.time || !Arena.sees(p, f)) continue; const d = groundDist(f, p) || 1, out = { x: (f.x - p.x) / d, y: (f.y - p.y) / d }, go = q.mode === 'fly' ? q.v : { x: out.x * 0.86 - out.y * 0.5, y: out.y * 0.86 + out.x * 0.5 }; q.again.set(f, World.time + (q.mode === 'fly' ? 9 : 0.6)); if (strike(p, { only: [f], dir: go, ...spec }).length) Sound.slam(); }
  };
  lay(p, { x: p.x, y: p.y, r: 1, life: 9, each(z, dt) {
    q.t += dt; q.spin += dt;
    if (q.mode === 'turn') {
      if (p.dead) { stop(); return false; }
      const was = q.a; q.R = 16 + (MACE.r - 16) * easeOut(Math.min(1, q.t / 0.4)); if (q.t > MACE.life && !q.toss) q.toss = { ...p.look }; if (q.toss) { q.w = Math.min(15, q.w + 50 * dt); if (p.more?.act === 'hurl') p.more = null; } q.a += q.w * dt; q.x = p.x + Math.cos(q.a) * q.R; q.y = p.y + Math.sin(q.a) * q.R;
      if (Math.floor(q.a / Math.PI) !== Math.floor(was / Math.PI)) Sound.swing(q.toss ? 3 : 1); smash({ mult: 0.8, kb: 215, launch: 80, stop: 0.05, shake: 3, gain: 1 });
      if (q.toss && q.t > 0.3) { const left = (((Math.atan2(q.toss.y, q.toss.x) - was) % TAU) + TAU) % TAU; if (left <= q.a - was) { q.mode = 'fly'; q.v = q.toss; q.again.clear(); q.x = p.x + q.v.x * q.R; q.y = p.y + q.v.y * q.R; Sound.whip(); Sound.swing(3); FX.light(q.x, q.y, 140, '#a274ff', 0.25, 0.5); } } // 던질 쪽에 이르면 놓아 보낸다
      return;
    }
    const step = MACE.speed * dt; q.x += q.v.x * step; q.y += q.v.y * step; q.d += step; smash({ mult: 2, kb: 320, launch: 140, stop: 0.1, shake: 6, big: true, gain: 2 });
    if (q.d < MACE.fly && !Arena.touch(z, q.x, q.y, Arena.floor(p.x, p.y) + 20, 8)) return;
    stop(); if (Arena.edge(q.x, q.y) > 0) { Sound.slam(); p.jolt(5); FX.ring(q.x, q.y, 50, '#a274ff', { dur: 0.3 }); FX.debris(q.x, q.y, ['#9c8fa3', '#61566d', '#8d7fc4'], 12); FX.dust(q.x, q.y, 4); strike(p, { at: { x: q.x, y: q.y, z: 0 }, r: 44, mult: 0.8, kb: 170, launch: 100, skip: [...q.again.keys()], shake: 4, big: true, gain: 0 }); } return false;
  } });
  const body = new Actor(q.x, q.y); FX.brush(body, 9, (g, t) => {
    body.x = q.x; body.y = q.y; const over = Arena.edge(q.x, q.y) > 0, gone = q.mode === 'down' ? (q.end ??= t, t - q.end) : 0; if (gone > 0.4) return false;
    const z = (q.mode === 'down' ? (over ? 9 : 9 - gone * gone * 900) : 20 + Math.sin(q.a) * 2) | 0, c = Cam.project(q.x, q.y, z); g.globalAlpha = gone > 0.2 ? 1 - (gone - 0.2) / 0.2 : 1;
    if (over) { const s = Cam.project(q.x, q.y); g.globalAlpha *= 0.4; g.fillStyle = '#0b0520'; for (let j = -3; j <= 3; j++) { const w = Math.round(Math.sqrt(1 - (j / 4) * (j / 4)) * 12); g.fillRect(Math.round(s.x) - w, Math.round(s.y) + j, w * 2 + 1, 1); } g.globalAlpha = gone > 0.2 ? 1 - (gone - 0.2) / 0.2 : 1; }
    if (!gone) { q.path.push([q.x, q.y]); if (q.path.length > 9) q.path.shift(); const fast = q.mode === 'fly' || q.w > 8; for (const [h, color] of fast ? [[12, '#6d3cea'], [20, '#f0e6ff'], [28, '#a274ff']] : [[14, '#6d3cea'], [26, '#a274ff']]) dotPath(g, q.path.map(([x, y], i) => { const s = Cam.project(x, y, h); return [s.x, s.y, 0.6 + (i / 9) * 1.6]; }), color); } // 바람을 가르는 줄
    if (!p.dead && q.mode !== 'down') { const [gx, gy, gz] = gateAt(p, 0), a = Cam.raw(gx, gy, gz); drawGate(g, a.x, a.y, c.x - a.x, c.y - a.y, Math.min(1, t / 0.1), t); drawChain(g, slack(a.x, a.y, c.x, c.y, q.mode === 'fly' ? 2 : 5), { size: 1.15 }); }
    g.drawImage(BALL.art[((q.spin * (q.mode === 'fly' || q.w > 8 ? 26 : 13)) | 0) % BALL.turns], Math.round(c.x) - (BALL.n >> 1), Math.round(c.y) - (BALL.n >> 1)); g.globalAlpha = 1;
  });
}
/* 영혼 강탈. 바닥으로 번진 사슬이 앞쪽 부채꼴의 상대를 꿰뚫고, 잡아채면 혼은 Eva에게 끌려오고 몸은 뒤로 날아간다 */
const SOUL = { far: 165, at: 0.3, rip: 0.47, fly: 0.44, heal: 15 }, SPOTS = [[42, 0], [78, -20], [82, 22], [118, 0], [122, -46], [126, 48], [156, -20], [160, 24]];
const inSoul = (p, v, f) => { const dx = f.x - p.x, dy = f.y - p.y, a = dx * v.x + dy * v.y; return a > -10 && a < SOUL.far + f.r && Math.abs(dy * v.x - dx * v.y) < 22 + Math.max(0, a) * 0.4 + f.r; };
function seep(p) { // 발밑에서 앞으로 갈라져 나가는 금
  const v = { ...p.look }, o = { x: p.x, y: p.y }, act = p.act, lines = SPOTS.map(([a, c]) => Array.from({ length: 9 }, (_, i) => { const s = i / 8, j = i && i < 8 ? fuzz(-7, 7) : 0; return [o.x + v.x * a * s - v.y * (c * s * s + j), o.y + v.y * a * s + v.x * (c * s * s + j)]; }));
  FX.brush('ground', 0.75, (g, t) => { if (t < SOUL.at && p.act !== act) return false; const n = Math.ceil(9 * easeOut(Math.min(1, t / SOUL.at))), dim = clamp((0.75 - t) / 0.2, 0, 1); g.globalAlpha = dim; for (const [color, w] of [['#2a1170', 4], ['#8a58f6', 2], ['#f0e6ff', 1]]) for (const l of lines) { const q = l.slice(0, n).map(([x, y], i) => { const c = Cam.project(x, y); return [c.x, c.y, Math.max(1, w * (1 - i / 12))]; }); if (q.length > 1) dotPath(g, q, color); } g.globalAlpha = 1; });
}
function pierce(f, until) { // 꿰뚫린 상대. 바닥의 세 균열에서 솟은 사슬이 가슴에 꽂혀 있다
  const legs = [[-30, 10], [30, 6], [4, -18]].map(([x, y]) => { const w = Cam.toWorld(x, y); return { x: f.x + w.x, y: f.y + w.y }; }), floor = Arena.floor(f.x, f.y);
  for (const front of [false, true]) FX.brush(front ? 'over' : f, until + 0.08, (g, t) => { const [bx, by] = bodyAt(f, 24), e = easeOut(Math.min(1, t / 0.06)), back = clamp((t - until) / 0.08, 0, 1); legs.forEach((q, i) => { if (i < 2 !== front) return; const c = Cam.raw(q.x, q.y, floor); drawGate(g, c.x, c.y, 0, -1, Math.min(1, t / 0.05) * (1 - back), t, 0.8); drawChain(g, slack(c.x, c.y, bx, by, 0, e * (1 - back)), { tip: t < 0.07, glow: false, hot: t < 0.07 }); }); });
}
function ripSoul(p, f) { // 혼을 뽑아낸다
  const s = { kit: f.kit, pose: f.pose, dir: f.dir * (f.turn || 1), x: f.x, y: f.y, z: f.z }, d = groundDist(f, p) || 1, away = { x: (f.x - p.x) / d, y: (f.y - p.y) / d };
  if (!strike(p, { only: [f], dir: away, mult: 1.9, kb: 300, launch: 150, stop: 0.09, shake: 6, big: true, gain: 0 }).length) return;
  FX.play('eva_boom', f.x, f.y, { up: 16 + Math.max(0, f.z), dur: 0.4 }); lay(p, { x: p.x, y: p.y, r: 1, life: SOUL.fly, each: () => !p.dead, end: () => { p.heal(SOUL.heal); Sound.sparkle(); FX.light(p.x, p.y, 120, '#a274ff', 0.3, 0.5); FX.sparks(p.x, p.y, 30, { x: 0, y: 1 }, 10, EVA_COLORS, 0.5); } });
  let spark = 0; FX.brush('over', SOUL.fly, (g, t, k) => {
    if (p.dead) return false; const e = k * k * (3 - 2 * k), x = lerp(s.x, p.x, e), y = lerp(s.y, p.y, e), c = Cam.project(x, y, lerp(s.z, 8, e) + Math.sin(k * Math.PI) * 26), [gx, gy, gz] = gateAt(p, 1), a = Cam.raw(gx, gy, gz), dim = k > 0.72 ? (1 - k) / 0.28 : 1;
    drawGate(g, a.x, a.y, c.x - a.x, c.y - 24 - a.y, Math.min(1, t / 0.05 + 0.4, (SOUL.fly - t) / 0.06), t); drawChain(g, slack(a.x, a.y, c.x, c.y - 24, 3), { pulse: [1 - ((t * 3) % 1)] });
    if (s.kit) { drawFrame(g, s.kit, 'base', s.pose, c.x, c.y, s.dir, { alpha: 0.6 * dim }); drawFrame(g, s.kit, 'flash', s.pose, c.x, c.y, s.dir, { alpha: 0.45 * dim }); } else { g.globalAlpha = dim; for (const [r, q] of [[11, '#6d3cea'], [8, '#a274ff'], [4, '#f0e6ff']]) { g.fillStyle = q; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); g.fillRect(Math.round(c.x) - w, Math.round(c.y - 24) + j, w * 2 + 1, 1); } } g.globalAlpha = 1; }
    if ((spark -= 1) <= 0) { spark = 2; FX.parts.push({ x, y, z: 26 + fuzz(-16, 16), vx: fuzz(-20, 20), vy: fuzz(-20, 20), vz: fuzz(10, 40), g: 0, life: fuzz(0.2, 0.4), t: 0, color: some(EVA_COLORS) }); }
  });
}
const bodyAt = (f, up = 26) => { const c = Cam.project(f.x, f.y, f.z); return [c.x, c.y - up]; };
castKit({
  id: 'eva', name: 'Eva', job: '술사 · 쇠사슬', about: '어깨 위 균열에서 쇠사슬을 쏘아 멀리서 찌릅니다. 상대를 작살로 끌어오고, 철퇴를 돌려 날리고, 혼을 뽑아 체력을 채웁니다.',
  edge: '#7f6aa8', ghost: '#6d3cea', glow: '#a274ff', sparks: EVA_COLORS, cadence: [3.6, 5.4],
  names: { attack: '사슬 창', skill1: '사슬 작살', skill2: '철퇴', skill3: '영혼 강탈', ult: '심연의 속박', dodge: '회피' },
  art() { for (const size of [0.8, 1, 1.3]) linkArt(size); for (const wide of [6, 7, 8, 9]) for (let n = 0; n < SPIN; n++) gateArt(wide, 24, n); bakeBall(); }, // 싸우다 멈칫하지 않도록 사슬과 바닥의 균열은 미리 찍어 둔다
  shout: '심연이|널 부른다!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#0e0630', '#6a2cff', '#b892ff', '#e08cff'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '작살을 멀리 쏩니다. 박힌 상대는 Eva 앞까지 끌려오며 체력을 빼앗깁니다. 벼랑 너머의 상대도 끌어옵니다. 기둥이나 상자에 박히면 거꾸로 Eva가 그리로 날아가 걷어찹니다.',
    skill2: '가시 철구가 3초 동안 둘레를 돌며 닿는 상대를 밖으로 날립니다. 도는 동안에도 걷고 공격할 수 있습니다. 다시 누르면 바라보는 쪽으로 세게 던집니다.',
    skill3: '땅으로 사슬을 보내 앞쪽 부채꼴의 상대를 꿰뚫고, 잡아채어 혼을 뽑아냅니다. 혼은 Eva에게 끌려와 체력이 되고, 몸은 뒤로 멀리 날아갑니다.',
    ult: '바닥에서 사슬이 번져 솟아 넓은 둘레의 상대를 모두 2.8초 동안 묶습니다. 묶인 상대는 움직이지 못하고 체력을 빼앗기지만, 맞아도 밀려나지는 않습니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['11.5 → 11.5 → 15 → 22', '공중 13'],
    skill1: ['26.5', '박힐 때 6', '끌려오며 3.5 × 3, 그만큼 회복', '다 끌려와 10', '날아가 걷어차면 13'],
    skill2: ['28부터', '돌며 닿을 때마다 8', '던지면 20', '떨어진 둘레 8'],
    skill3: ['24', '꿰뚫기 5', '혼을 뽑으며 19', '한 명마다 체력 15 회복'],
    ult: ['72', '솟을 때 10', '조이기 5 × 6', '끝날 때 32', '체력 30 회복'],
  },
  skills: { skill1: { mp: 20, cd: 7 }, skill2: { mp: 30, cd: 11 }, skill3: { mp: 30, cd: 9 }, ult: { mp: 50, cd: 17 } },
  reach: { attack: { x0: 0, x1: 110, w: 20 }, skill1: { x0: 0, x1: 225, w: 17 }, skill2: { r: 98 }, skill3: { x0: 0, x1: 165, w: 62 }, ult: { r: 168 } },
  range: 84,
  ai: [['ult', 0, 140, 0.25, 0.6], ['skill1', 70, 215, 0.14, 0.35, 18], ['skill3', 0, 150, 0.13, 0.4, 42], ['skill2', 0, 120, 0.12, 0.3], ['attack', 0, 104, 0.45, 0.4, 20]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill2', 'skill3'], demo: { ult: ['ult', 'atk4'] },
  actions: {
    atk1: { dur: 0.42, chain: 0.25, free: 0.32, ...beat('basic', 0.06, 0.42, 'throw', { cut: [2, 2, 3, 5, 6, 7] }), cues: [[0.03, (p) => p.push(60)], [0.05, (p) => spear(p, 1, 102)], [0.1, (p) => { prick(p, 100); p.hitFront({ mult: 1.15, x0: -6, x1: 108, w: 20, kb: 70 }); }]] },
    atk2: { dur: 0.42, chain: 0.25, free: 0.32, ...beat('skill1', 0.06, 0.42, 'throw', { cut: [0, 0, 1, 1, 6, 7] }), cues: [[0.03, (p) => p.push(60)], [0.05, (p) => spear(p, -1, 102)], [0.1, (p) => { prick(p, 100); p.hitFront({ mult: 1.15, x0: -6, x1: 108, w: 20, kb: 70 }); }]] },
    // 두 균열에서 한꺼번에 쏘아 앞에서 엇갈린다
    atk3: { dur: 0.52, chain: 0.34, free: 0.42, ...beat('skill2', 0.08, 0.52, 'cast', { cut: [0, 1, 2, 3, 5, 7] }), cues: [[0.03, (p) => p.push(60)], [0.06, (p) => { spear(p, 1, 106, { turn: -15, dur: 0.34 }); spear(p, -1, 106, { turn: 15, dur: 0.34 }); }], [0.11, (p) => { prick(p, 104, -15); prick(p, 104, 15); p.hitFront({ mult: 1.5, x0: -6, x1: 110, w: 32, kb: 90, stop: 0.06, shake: 3 }); }]] },
    // 머리 위에서 굵은 사슬이, 양옆에서 가는 사슬이 한 점을 꿰뚫는다
    atk4: { dur: 0.74, chain: 0.56, free: 0.6, seq: [[0, 0.2, 'skill2', 0, 2], [0.2, 0.5, 'ult', 5, 5], [0.5, 0.74, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.16, -6, 2, 0, -4], [0.22, 9, 3, 0, 7], [0.42, 7, 3, 0, 6], [0.74, 0, 0, 0, 0]], cues: [[0.06, (p) => { Sound.charge(0.14); FX.light(p.x, p.y, 120, '#a274ff', 0.2, 0.4); }], [0.17, (p) => { p.push(110); spear(p, 0, 132, { size: 1.3, dur: 0.44, tip: 22 }); for (const k of [-1, 1]) spear(p, k, 124, { dur: 0.38, tip: 20 }); }], [0.23, (p) => { const at = p.ahead(124); FX.play('eva_boom', at.x, at.y, { layer: layerAt(p.look), dur: 0.45 }); prick(p, 124, 0, 14); Sound.slam(); p.hitFront({ mult: 2.2, x0: -6, x1: 138, w: 26, kb: 235, launch: 140, stop: 0.11, shake: 6, big: true, gain: 6 }); }]] },
    airAtk: { dur: 0.46, chain: 0.46, free: 0.46, ...beat('basic', 0.05, 0.44, 'throw', { cut: [2, 2, 3, 5, 6, 7] }), cues: [[0, (p) => { p.vz = Math.max(p.vz, 130); }], [0.04, (p) => { for (const k of [-1, 1]) spear(p, k, 98, { turn: -k * 10, tip: 8, dur: 0.34 }); }], [0.1, (p) => { prick(p, 94); strike(p, { x0: -10, x1: 104, w: 25, mult: 1.3, kb: 130, launch: 70, stop: 0.06, shake: 3 }); }]] },
    dodge: SLIP,

    // 사슬 작살: 멀리 쏘아 상대를 끌어온다. 물건에 박히면 Eva가 날아간다
    skill1: {
      dur: 0.86, chain: 0.62, free: 0.66, pass: true, seq: [[0, 0.1, 'skill1', 0, 1], [0.1, 0.36, 'ult', 5, 5], [0.36, 0.48, 'skill1', 2, 2], [0.48, 0.66, 'skill1', 3, 3], [0.66, 0.86, 'skill1', 5, 7]], sway: [[0, 0, 0, 0, 0], [0.08, -6, 2, 0, -4], [0.14, 9, 2, 0, 7], [0.34, 7, 2, 0, 5], [0.48, -9, 4, 0, -7], [0.66, -5, 3, 0, -4], [0.86, 0, 0, 0, 0]],
      cues: [[0, (p) => { p.hook = null; }], [0.1, harpoon]],
      each(p, dt) {
        const m = p.hook?.haul; if (!m) return; m.t += dt; const k = clamp(m.t / m.dur, 0, 1); p.safe = 0.05; p.vx = p.vy = 0; p.x = lerp(m.x, m.to.x, k); p.y = lerp(m.y, m.to.y, k); p.z = Math.sin(k * Math.PI) * 30; p.t = 0.3; if ((p.ghostT -= dt) <= 0) { p.ghostT = 0.035; FX.ghost(p, 'ghost', p.pose, 0.22); }
        if (k < 1) return; p.hook.haul = null; p.z = 0; p.t = 0.5; if (Arena.edge(p.x, p.y) < -3) return; Sound.slam(); p.jolt(4); FX.dust(p.x, p.y, 4); FX.ring(p.x, p.y, 48, '#a274ff', { dur: 0.3 }); strike(p, { r: 48, mult: 1.3, kb: 190, launch: 100, stop: 0.08, shake: 5, big: true, gain: 2 });
      },
    },

    // 철퇴: 가시 철구를 둘레로 돌린다. 도는 동안 자유롭게 움직이고, 다시 누르면 바라보는 쪽으로 던진다
    skill2: {
      dur: 0.62, chain: 0.42, free: 0.46, ...beat('skill2', 0.16, 0.62, 'cast', { cut: [0, 1, 2, 4, 5, 7] }),
      cues: [[0, (p) => { Sound.charge(0.16); FX.light(p.x, p.y, 120, '#6d3cea', 0.25, 0.4); }], [0.16, (p) => {
        swingMace(p); FX.light(p.x, p.y, 170, '#a274ff', 0.35, 0.5); p.more = { name: 'skill2', t: MACE.life, act: 'hurl', wait: 1.3, use: (h, T, d) => d > 60 && d < 270 && rand() < 0.02 };
      }]],
    },
    hurl: { dur: 0.5, chain: 0.32, free: 0.38, ...beat('skill1', 0.1, 0.5, 'throw', { cut: [2, 2, 3, 5, 6, 7] }), cues: [[0.02, (p) => { if (p.mace?.mode === 'turn') p.mace.toss = { ...p.look }; Sound.whip(); }]] },

    // 영혼 강탈: 땅속으로 보낸 사슬이 앞의 상대들을 꿰뚫고 혼을 뽑아 온다
    skill3: {
      dur: 0.94, chain: 0.74, free: 0.78, seq: [[0, 0.3, 'skill3', 0, 0], [0.3, SOUL.rip, 'skill3', 0, 1], [SOUL.rip, 0.72, 'skill3', 2, 4], [0.72, 0.94, 'skill3', 5, 7]], sway: [[0, 0, 0, 0, 0], [0.1, 4, 4, 0, 0], [0.42, 6, 5, 0, 2], [SOUL.rip + 0.04, -8, 0, 12, -6], [0.62, -5, 0, 7, -4], [0.94, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.dark(); Sound.rumble(0.3); seep(p); FX.light(p.x, p.y, 150, '#6d3cea', 0.4, 0.5); }], [SOUL.at, (p) => {
        const v = p.look, all = SPOTS.map(([a, c]) => ({ x: p.x + v.x * a - v.y * c, y: p.y + v.y * a + v.x * c, at: a * 0.0006, tall: fuzz(34, 56), lean: fuzz(-9, 9) })).filter((q) => Arena.edge(q.x, q.y) > 4); if (all.length) sprout(all, 0.44, () => Cam.project(p.x, p.y).y); Sound.vine(); Sound.crackle(); p.jolt(4);
        p.prey = World.targets.filter((f) => f !== p && f.exposed && f.z < 46 && inSoul(p, v, f) && Arena.sees(p, f)).filter((f) => strike(p, { only: [f], mult: 0.5, kb: 1, stun: 0.4, stop: 0.04, gain: 2 }).length); for (const f of p.prey) pierce(f, SOUL.rip - SOUL.at);
      }], [SOUL.rip, (p) => { Sound.whip(); Sound.swing(3); for (const f of p.prey) if (f.exposed) { ripSoul(p, f); Sound.slam(); } if (!p.prey.length && p.mine) FX.text('MISS', p.x, p.y, 62, COLOR.silver); p.prey = []; }]],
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
