'use strict';
// Eva: 마력 채찍으로 붙잡아 내던지고 생명력을 빨아들이는 술사. 채찍과 사슬은 게임에서 도트로 그리고, 나머지 이펙트는 pixelfx.io 것이다. 기술 이름과 수치는 임시다.

const EVA_COLORS = ['#dcc8ff', '#a274ff', '#ffffff', '#6d3cea'];
// 방향과 그림마다 채찍을 쥔 손의 자리: [앞으로(왼쪽을 볼 때는 뒤집는다), 위로]. 적지 않은 그림은 허리 앞으로 본다
const HANDS = {
  0: { basic3: [7, 23], basic4: [11, 22], basic5: [4, 19], skill10: [13, 21], skill11: [13, 21], skill12: [10, 25], skill13: [12, 37], skill14: [18, 24], skill15: [4, 14], skill31: [11, 21], skill32: [8, 33], skill33: [11, 44], skill34: [15, 41], skill35: [11, 37], ult4: [11, 27], ult5: [10, 26] },
  1: { basic3: [13, 22], basic4: [9, 23], basic5: [6, 14], skill10: [9, 21], skill11: [9, 16], skill12: [12, 25], skill13: [10, 31], skill14: [12, 23], skill15: [13, 10], skill31: [9, 24], skill32: [7, 35], skill33: [9, 42], skill34: [7, 37], skill35: [5, 31], ult4: [6, 24], ult5: [5, 24] },
  2: { basic3: [6, 23], basic4: [11, 20], basic5: [6, 23], skill10: [-8, 15], skill11: [-15, 13], skill12: [-15, 20], skill13: [-19, 29], skill14: [-4, 22], skill15: [-13, 18], skill31: [10, 26], skill32: [10, 41], skill33: [8, 41], skill34: [-14, 33], skill35: [13, 25], ult4: [13, 27], ult5: [11, 26] },
  6: { basic3: [13, 32], basic4: [12, 30], basic5: [16, 29], skill10: [9, 14], skill11: [13, 22], skill12: [13, 27], skill13: [16, 31], skill14: [11, 33], skill15: [12, 18], skill31: [7, 33], skill32: [8, 42], skill33: [8, 45], skill34: [10, 40], skill35: [9, 36], ult4: [13, 27], ult5: [13, 31] },
  7: { basic3: [11, 30], basic4: [11, 28], basic5: [11, 28], skill10: [9, 20], skill11: [11, 22], skill12: [10, 28], skill13: [12, 35], skill14: [17, 34], skill15: [14, 12], skill31: [10, 28], skill32: [7, 36], skill33: [12, 49], skill34: [15, 40], skill35: [11, 41], ult4: [9, 26], ult5: [8, 26] },
};
const handOf = (p) => { // 채찍을 쥔 손의 화면 자리
  const c = Cam.project(p.x, p.y, p.z), v = Cam.toView(p.look), [, anim, d, n] = /^(\D+\d?)(\d)(\d)$/.exec(p.pose || '') || [], left = d > 2 && d < 6, at = HANDS[left ? (12 - d) % 8 : d]?.[anim + n], b = p.bend || { lean: 0, x: 0, up: 0 };
  return at ? [c.x + (left ? -at[0] : at[0]) + b.x + (b.lean * at[1]) / 50, c.y - at[1] - b.up] : [c.x + v.x * 9, c.y - 25 + v.y * 4];
};
// 굵다가 끝으로 갈수록 가늘어지는 채찍. pts: 손에서 끝까지의 화면 점 [x, y], k: 밝기(1 이면 또렷하게, 작으면 잔상)
function drawWhip(g, pts, k = 1, thick = 6) {
  const n = pts.length - 1, at = (w, lo = 0) => pts.map(([x, y], i) => [x, y, Math.max(lo, w * (1 - i / n) ** 0.8)]);
  if (k < 1) { g.globalAlpha = k; dotPath(g, at(thick, 1), '#6d3cea', 1); g.globalAlpha = 1; return; }
  g.globalAlpha = 0.4; dotPath(g, at(thick, 1), '#6d3cea', 6); g.globalAlpha = 1;
  dotPath(g, at(thick, 1), '#150b34', 2); dotPath(g, at(thick, 1), '#7d48f0', 0); dotPath(g, at(thick * 0.55, 1).map(([x, y, w]) => [x, y - 1, w]), '#dcc8ff', 0);
  for (let i = 3; i < n; i += 3) { const [x, y] = pts[i], [u, v] = pts[i - 1], l = Math.hypot(x - u, y - v) || 1, s = i & 1 ? 1 : -1, nx = (-(y - v) / l) * s, ny = ((x - u) / l) * s, w = 2 + thick * 0.5 * (1 - i / n); dotLine(g, x + nx * w, y + ny * w, x + nx * (w + 3), y + ny * (w + 3), '#a274ff', 1); } // 가시
  const [tx, ty] = pts[n], [ux, uy] = pts[n - 1], l = Math.hypot(tx - ux, ty - uy) || 1, dx = (tx - ux) / l, dy = (ty - uy) / l; // 끝의 칼날
  for (const [c, r] of [['#150b34', 5], ['#a274ff', 4], ['#ffffff', 2]]) dotPath(g, [[tx - dx * 2, ty - dy * 2, r], [tx + dx * 8, ty + dy * 8, 1]], c);
}
/* 채찍을 휘두른다. len 길이, sweep: 이 각도(도)만큼 옆에서 휘둘러 들어온다, bow 휘는 정도. 지나간 자리에 잔상이 남아 부채처럼 보인다 */
function lash(p, v, len, { dur = 0.34, sweep = 60, bow = 1, crack = true, thick = 6 } = {}) {
  const N = 16, shape = (t) => {
    const k = clamp(t / dur, 0, 1), out = easeOut(Math.min(1, k / 0.38)), back = clamp((k - 0.6) / 0.4, 0, 1) ** 1.6, L = len * out * (1 - back * 0.94), turn = sweep * bow * (1 - easeOut(Math.min(1, k / 0.42))), pts = [], [hx, hy] = handOf(p), o = Cam.project(p.x, p.y, p.z + 25);
    for (let i = 0; i <= N; i++) { // 끝으로 갈수록 늦게 따라와서 S 자로 휘었다가 펴진다
      const s = i / N, lag = tilted(v, turn * (0.35 + s * 1.25) - Math.sin(s * 5 + t * 30) * 9 * s * (1 - Math.min(1, k / 0.45))), c = Cam.project(p.x + lag.x * (8 + s * (L - 8)), p.y + lag.y * (8 + s * (L - 8)), p.z + 25 + Math.sin(s * Math.PI) * 16 * (1 - out) * bow), e = Math.min(1, s * 5);
      pts.push([lerp(hx, c.x, e), lerp(hy, c.y, e)]);
    }
    return pts;
  };
  const b = FX.brush(Cam.toView(v).y < -0.1 ? 'under' : 'over', dur, (g, t) => { for (const [d, a] of [[0.075, 0.22], [0.05, 0.34], [0.025, 0.5]]) if (t > d && t < dur * 0.62) drawWhip(g, shape(t - d), a, thick * 0.8); drawWhip(g, shape(t), 1, thick); });
  Sound.whip();
  if (crack) FX.after(dur * 0.36, () => { const x = p.x + v.x * len, y = p.y + v.y * len; FX.play('eva_crack', x, y, { dir: Cam.toView(v).x < 0 ? -1 : 1, layer: layerAt(v), up: Math.max(0, p.z) - 2 }); FX.light(x, y, 110, '#a274ff', 0.16, 0.5); });
  return b;
}
// 두 화면 점을 잇는 쇠사슬. t 에 따라 빛이 b 에서 a 로 흐른다
function drawChain(g, ax, ay, bx, by, t, sag = 8) {
  const len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(len / 5)), at = (s) => [Math.round(ax + (bx - ax) * s), Math.round(ay + (by - ay) * s + Math.sin(s * Math.PI) * sag + Math.sin(s * 11 - t * 8) * 1.5)];
  for (let i = 0; i < n; i++) { const [x, y] = at((i + 0.5) / n), wide = i & 1; g.fillStyle = '#150b34'; g.fillRect(x - 3, y - 3, 7, wide ? 7 : 5); g.fillStyle = '#8a58f6'; if (wide) { g.fillRect(x - 2, y - 2, 5, 5); g.fillStyle = '#150b34'; g.fillRect(x, y, 1, 1); } else g.fillRect(x - 2, y - 1, 5, 2); g.fillStyle = '#dcc8ff'; g.fillRect(x - 1, y - (wide ? 2 : 1), 2, 1); }
  for (let j = 0; j < 3; j++) { const [x, y] = at(1 - ((t * 0.9 + j / 3) % 1)); g.fillStyle = '#a274ff'; g.fillRect(x - 3, y - 2, 7, 5); g.fillRect(x - 2, y - 3, 5, 7); g.fillStyle = '#ffffff'; g.fillRect(x - 1, y - 1, 3, 3); }
}
/* 팽이: 채찍에 감긴 상대가 풀려나며 제자리에서 돌고, 바라보던 쪽으로 미끄러진다. 부딪힌 상대는 날아가고, 힘이 다하면 비틀거리다 쓰러진다 */
const TOP = { wrap: 0.17, spin: 0.95, again: 0.8, whips: 2, speed: 215 }; // 감겨 있는 시간, 도는 시간, 다시 치면 적어도 더 도는 시간, 다시 칠 수 있는 횟수, 미끄러지는 속력
function spinTop(p, f) {
  const q = { f, v: { ...p.look }, speed: 0, a: Math.atan2(-Cam.toView(p.look).y, -Cam.toView(p.look).x), t: 0, end: TOP.wrap + TOP.spin, left: TOP.whips, bump: new Map(), tick: 0, path: [], over: false };
  const more = () => { if (q.left > 0) p.more = { name: 'skill1', t: q.end - q.t, act: 'whipTop', use: () => q.t > TOP.wrap + 0.45 && rand() < 0.012 }; };
  if (!strike(p, { only: [f], mult: 0.5, kb: 0, stun: 0.3, stop: 0.05, gain: 0 }).length) return false;
  const ok = f.hold(p, q.end, (o, k, t) => {
    const dt = t - q.t, was = q.t; q.t = t; f.grip.dur = q.end;
    if (t < TOP.wrap) { f.turnTo?.(Cam.toWorld(Math.cos(q.a), Math.sin(q.a))); f.show?.('hurt', 0.2); return; }
    if (was < TOP.wrap) { // 잡아채는 순간
      q.speed = TOP.speed; Sound.whip(); Sound.swing(1); p.jolt(4); more(); FX.sparks(f.x, f.y, 26, q.v, 14, EVA_COLORS, 1); FX.light(f.x, f.y, 130, '#a274ff', 0.3, 0.45);
      q.pool = FX.play('eva_whirl', 0, -1, { follow: f, layer: 'ground', loop: true, dur: 9, fade: 0.12 });
    }
    const left = q.end - t, tired = clamp(1 - left / 0.45, 0, 1); // 힘이 다해 가는 정도
    q.speed *= Math.exp(-1.15 * dt); q.a += lerp(31, 13, tired) * dt;
    f.x += q.v.x * q.speed * dt; f.y += q.v.y * q.speed * dt;
    for (const s of Arena.solids(p)) { if ((s.hc ?? s.h) <= (f.base || 0) + STAIR) continue; const d = Arena.gap(s, f.x, f.y), nx = Arena.gx, ny = Arena.gy, hit = q.v.x * nx + q.v.y * ny; if (d < 11) { f.x += nx * (11 - d); f.y += ny * (11 - d); if (hit < 0) { q.v = { x: q.v.x - 2 * hit * nx, y: q.v.y - 2 * hit * ny }; Sound.punch(false); FX.sparks(f.x, f.y, 20, q.v, 8, EVA_COLORS, 0.7); } } } // 기둥과 벽에서는 튕긴다
    if (Arena.edge(f.x, f.y) < -4) f.grip.dur = q.end = t; // 벼랑을 넘으면 돌던 채로 떨어진다
    f.turnTo?.(Cam.toWorld(Math.cos(q.a), Math.sin(q.a))); f.show?.('idle', 0); if (f.kit) f.bend = { lean: Math.sin(t * 15) * (2 + tired * 7), drop: 0, x: 0, up: 0 }; else f.sway = Math.sin(q.a) * 12;
    q.path.push([f.x, f.y, t]); while (t - q.path[0][2] > 0.5) q.path.shift();
    if ((q.tick += dt) > 0.3) { q.tick = 0; p.sting(f, 0.25, '#a274ff'); FX.dust(f.x, f.y); }
    for (const o of World.targets) { // 부딪힌 상대
      if (o === f || o === p || !o.exposed || Math.abs(o.z) > 30 || groundDist(o, f) > 34 || t < (q.bump.get(o) || 0)) continue;
      q.bump.set(o, t + 0.7); const d = groundDist(o, f) || 1, n = { x: (o.x - f.x) / d + q.v.x, y: (o.y - f.y) / d + q.v.y }, l = Math.hypot(n.x, n.y) || 1;
      if (strike(p, { only: [o], dir: { x: n.x / l, y: n.y / l }, mult: 1, kb: 240, launch: 120, stop: 0.07, shake: 5, big: true, gain: 0 }).length) { q.speed *= 0.8; FX.play('eva_crack', (o.x + f.x) / 2, (o.y + f.y) / 2, { up: 6 }); }
    }
  }, () => { // 쓰러진다
    q.over = true; if (q.pool) q.pool.dur = q.pool.t + 0.12; if (p.more?.act === 'whipTop') p.more = null;
    strike(p, { only: [f], dir: q.v, mult: 0.9, kb: 100, launch: 110, stop: 0.1, shake: 6, big: true, gain: 0 });
    FX.play('eva_boom', f.x, f.y, { up: 6, dur: 0.5 }); FX.play('eva_daze', 0, 1, { follow: f, up: -24, loop: true, dur: 1.5, fade: 0.1 }); Sound.slam();
  });
  if (!ok) return false;
  q.whip = (v) => { // 도는 팽이를 한 번 더 친다
    q.left--; q.v = { ...v }; q.speed = TOP.speed * 1.25; q.end = Math.max(q.end, q.t + TOP.again); q.bump.clear(); p.sting(f, 0.6, '#dcc8ff'); World.hitStop(0.05); p.jolt(4); more();
    FX.play('eva_crack', f.x, f.y, { dir: Cam.toView(v).x < 0 ? -1 : 1, up: 2 }); FX.sparks(f.x, f.y, 26, v, 14, EVA_COLORS, 1); FX.light(f.x, f.y, 130, '#a274ff', 0.25, 0.45);
  };
  p.top = q; Sound.vine();
  FX.light(f.x, f.y, 130, '#a274ff', 0.3, 0.4);
  FX.brush('over', TOP.wrap, (g) => { if (q.over || q.t >= TOP.wrap) return false; const [hx, hy] = handOf(p), [bx, by] = bodyAt(f, 24), pts = []; for (let i = 0; i <= 10; i++) { const s = i / 10; pts.push([lerp(hx, bx, s), lerp(hy, by, s) - Math.sin(s * Math.PI) * 6]); } drawWhip(g, pts, 1, 6); });
  // 몸을 감은 줄. 감겨 있을 때는 조여 있고, 돌 때는 풀리며 바람처럼 휘돈다. 뒤쪽 절반은 몸 뒤에 그린다
  const coils = (front) => (g) => {
    if (q.over || f.state !== 'held') return false; const c = Cam.project(f.x, f.y, f.z), loose = clamp((q.t - TOP.wrap) / 0.25, 0, 1), dim = clamp((q.end - q.t) / 0.4, 0.25, 1);
    for (let i = 0; i < 4; i++) {
      const up = 10 + i * 10, R = lerp(10, 15 + i * 2.5, loose), a0 = q.a * 1.15 + i * 1.7, span = lerp(TAU, 3.6 * dim, loose), pts = [];
      for (let j = 0; j <= 18; j++) { const s = j / 18, a = a0 - s * span, y = Math.sin(a); if (y > 0 !== front) { if (pts.length > 1) band(g, pts); pts.length = 0; continue; } pts.push([c.x + Math.cos(a) * R, c.y - up + y * R * 0.36, lerp(3, 3.4 * (1 - s), loose)]); }
      if (pts.length > 1) band(g, pts);
    }
  };
  const band = (g, pts) => { dotPath(g, pts.map(([x, y, w]) => [x, y, Math.max(1, w)]), '#150b34', 2); dotPath(g, pts.map(([x, y, w]) => [x, y, Math.max(1, w)]), '#a274ff'); dotPath(g, pts.map(([x, y, w]) => [x, y - 1, w * 0.5]), '#f0e6ff'); };
  FX.brush('over', 9, coils(true)); FX.brush('under', 9, coils(false));
  FX.brush('ground', 9, (g) => { if (q.over) return false; const l = q.path; if (l.length < 3) return; const pts = l.map(([x, y], i) => { const c = Cam.project(x, y); return [c.x, c.y, 1 + (i / l.length) * 5]; }); dotPath(g, pts, '#36198c', 2); dotPath(g, pts.map(([x, y, w]) => [x, y, w * 0.5]), '#a274ff'); }); // 지나온 자국
  return true;
}
// 손에서 상대의 몸까지 채찍을 휘둘러 친다
function whipTo(p, f) {
  if (!f) return; Sound.whip(); const act = p.act, side = pick([-1, 1]);
  FX.brush('over', 0.24, (g, t) => { if (p.act !== act) return false; const [hx, hy] = handOf(p), [bx, by] = bodyAt(f, 24), e = easeOut(Math.min(1, t / 0.08)), back = clamp((t - 0.13) / 0.11, 0, 1), L = e * (1 - back * 0.9), d = Math.hypot(bx - hx, by - hy), pts = []; for (let i = 0; i <= 14; i++) { const s = (i / 14) * L; pts.push([lerp(hx, bx, s), lerp(hy, by, s) - Math.sin(s * Math.PI) * side * d * 0.28 * (1 - e * 0.55)]); } drawWhip(g, pts, 1, 6); });
}
const bodyAt = (f, up = 26) => { const c = Cam.project(f.x, f.y, f.z); return [c.x, c.y - up]; };
castKit({
  id: 'eva', name: 'Eva', job: '술사 · 마력 채찍', about: '채찍 끝으로 맞힐수록 아픕니다. 상대를 채찍으로 감아 팽이처럼 돌리고, 사슬로 묶어 생명력을 빼앗습니다.',
  edge: '#7f6aa8', ghost: '#6d3cea', glow: '#a274ff', sparks: EVA_COLORS, cadence: [3.6, 5.4],
  names: { attack: '채찍', skill1: '팽이치기', skill2: '영혼 사슬', skill3: '그네 도약', ult: '심연의 손아귀', dodge: '회피' },
  shout: '심연이|널 부른다!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#0e0630', '#6a2cff', '#b892ff', '#e08cff'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '채찍으로 앞의 상대를 감아 잡아채 팽이처럼 돌립니다. 벼랑을 넘으면 그대로 떨어지고, 부딪힌 상대는 날아갑니다. 도는 동안 다시 누르면 바라보는 쪽으로 두 번까지 더 칠 수 있습니다.',
    skill2: '둘레의 상대에게 사슬을 겁니다. 4초 동안 느려지고 체력을 빼앗기며, Eva는 그만큼 회복합니다. 멀리 벗어나면 끊어집니다.',
    skill3: '채찍을 걸고 앞쪽 먼 곳까지 그네처럼 날아가 내려찍습니다. 내려설 자리에 바닥이 있는지 살피세요.',
    ult: '심연을 열어 둘레의 상대를 모두 공중으로 들어 올린 다음, 그때 바라보는 쪽으로 한꺼번에 내던집니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['7.2 → 7.5 → 11 → 15', '공중 11', '채찍 끝으로 맞히면 ×1.6 안팎'],
    skill1: ['23', '감을 때 5', '도는 동안 3 × 3', '쓰러질 때 9', '다시 칠 때마다 +6', '부딪힌 상대 10'],
    skill2: ['38', '걸 때 6', '빨아들이기 4 × 8', '체력 32 회복'],
    skill3: ['21', '내려찍기 21'],
    ult: ['74', '들어 올리며 8', '쥐어짜기 5 × 4', '내던지기 46', '체력 20 회복'],
  },
  skills: { skill1: { mp: 25, cd: 8 }, skill2: { mp: 30, cd: 11 }, skill3: { mp: 20, cd: 7 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 104, w: 16 }, skill1: { x0: 0, x1: 128, w: 16 }, skill2: { r: 120 }, skill3: { at: 150, r: 48 }, ult: { r: 150 } },
  range: 84,
  ai: [['ult', 0, 130, 0.25, 0.6], ['skill1', 0, 118, 0.14, 0.45, 18], ['skill2', 0, 110, 0.1, 0.5], ['skill3', 120, 185, 0.06, 0.5, 30], ['attack', 30, 100, 0.25, 0.48, 18]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill2'],
  onHit(f, spec, p, tip) { if (tip) { FX.text('TIP', f.x, f.y, 78, '#dcc8ff'); FX.play('eva_boom', f.x, f.y, { up: 20 + Math.max(0, f.z), dur: 0.4 }); } },
  actions: {
    atk1: { dur: 0.44, chain: 0.27, free: 0.34, ...beat('basic', 0.05, 0.42, 'throw', { cut: [2, 2, 3, 5, 6, 7] }), cues: [[0.03, (p) => p.push(90)], [0.04, (p) => lash(p, p.look, 100, { bow: 1 })], [0.15, (p) => p.hitFront({ mult: 0.72, x0: -6, x1: 104, w: 15, kb: 60, far: [66, 1.7] })]] },
    atk2: { dur: 0.44, chain: 0.27, free: 0.34, ...beat('skill1', 0.05, 0.42, 'throw', { cut: [3, 3, 4, 5, 6, 7] }), cues: [[0.03, (p) => p.push(90)], [0.04, (p) => lash(p, p.look, 100, { bow: -1 })], [0.15, (p) => p.hitFront({ mult: 0.75, x0: -6, x1: 104, w: 15, kb: 60, far: [66, 1.7] })]] },
    // 채찍을 머리 위로 한 바퀴 돌려 둘레를 쓸어 낸다
    atk3: {
      dur: 0.62, chain: 0.42, free: 0.5, ...beat('skill1', 0.16, 0.62, 'spin', { turns: 1, cut: [2, 2, 3, 5, 6, 7] }),
      cues: [[0.06, (p) => {
        Sound.whip(); const v0 = { ...p.look }, act = p.act, dur = 0.34, N = 14, shape = (t) => { const k = t / dur, pts = [], [hx, hy] = handOf(p); for (let i = 0; i <= N; i++) { const s = i / N, v = tilted(v0, -170 + 400 * easeOut(k) - s * 75), L = 92 * Math.sin(Math.min(1, k * 1.5) * 1.57) * (k > 0.8 ? 1 - (k - 0.8) * 4 : 1), c = Cam.project(p.x + v.x * L * s, p.y + v.y * L * s, p.z + 30), e = Math.min(1, s * 5); pts.push([lerp(hx, c.x, e), lerp(hy, c.y, e)]); } return pts; };
        FX.brush('over', dur, (g, t) => { for (const [d, a] of [[0.06, 0.2], [0.04, 0.32], [0.02, 0.46]]) if (t > d) drawWhip(g, shape(t - d), a, 5); drawWhip(g, shape(t), 1, 6); });
      }], [0.18, (p) => strike(p, { r: 84, mult: 1.1, kb: 110, stop: 0.06, shake: 3 })]],
    },
    atk4: { dur: 0.78, chain: 0.6, free: 0.62, ...beat('skill1', 0.17, 0.78, 'heavy', { cut: [2, 3, 5, 5, 6, 7] }), cues: [[0.12, (p) => p.push(130)], [0.14, (p) => { lash(p, p.look, 126, { bow: 1.5, sweep: 80, dur: 0.42, thick: 8 }); }], [0.3, (p) => { const at = p.ahead(118); FX.play('eva_boom', at.x, at.y, { layer: layerAt(p.look) }); FX.light(at.x, at.y, 170, '#a274ff', 0.3, 0.5); Sound.slam(); p.hitFront({ mult: 1.5, x0: -6, x1: 130, w: 19, kb: 180, launch: 130, far: [88, 1.6], stop: 0.11, shake: 6, big: true, gain: 6 }); }]] },
    airAtk: { dur: 0.46, chain: 0.46, free: 0.46, ...beat('basic', 0.05, 0.44, 'throw', { cut: [2, 2, 3, 5, 6, 7] }), cues: [[0, (p) => { p.vz = Math.max(p.vz, 130); }], [0.04, (p) => lash(p, p.look, 94)], [0.15, (p) => strike(p, { x0: -10, x1: 98, w: 17, mult: 1.1, kb: 100, launch: 60, far: [62, 1.5], stop: 0.06, shake: 3 })]] },
    dodge: SLIP,

    // 팽이치기: 휘감은 상대를 잡아채 팽이처럼 돌린다. 도는 동안 다시 누르면 채찍으로 쳐서 바라보는 쪽으로 몰 수 있다
    skill1: {
      dur: 0.84, chain: 0.56, free: 0.6, seq: [[0, 0.16, 'skill1', 0, 0], [0.16, 0.32, 'skill1', 1, 2], [0.32, 0.46, 'skill1', 3, 3], [0.46, 0.62, 'skill1', 5, 5], [0.62, 0.84, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.12, -8, 3, 0, -4], [0.18, 10, 3, 0, 8], [0.3, 10, 5, 0, 7], [0.42, -13, 4, 0, -9], [0.6, -8, 5, 0, -6], [0.84, 0, 0, 0, 0]],
      cues: [[0.08, (p) => { p.rope = lash(p, p.look, 126, { dur: 0.36, sweep: 36, crack: false }); }], [0.2, (p) => {
        const v = p.look, near = World.targets.filter((f) => { const dx = f.x - p.x, dy = f.y - p.y; return f !== p && f.exposed && dx * v.x + dy * v.y > -6 && dx * v.x + dy * v.y < 138 && Math.abs(dy * v.x - dx * v.y) < 17 + f.r; }).sort((a, b) => groundDist(a, p) - groundDist(b, p))[0];
        if (!near) { if (p.human) FX.text('MISS', p.x, p.y, 62, COLOR.silver); return; }
        if (spinTop(p, near)) { p.rope.t = p.rope.dur; World.hitStop(0.05); }
      }]],
    },
    whipTop: { dur: 0.46, chain: 0.26, free: 0.32, ...beat('skill1', 0.07, 0.46, 'throw', { cut: [3, 3, 4, 5, 6, 7] }), cues: [[0.03, (p) => whipTo(p, p.top?.f)], [0.11, (p) => { const q = p.top; if (!q || q.over) return; q.whip(p.look); }]] },

    // 영혼 사슬: 둘레의 상대와 사슬로 이어져 생명력을 빨아들인다. 상대는 느려지고, 멀리 벗어나면 끊어진다
    skill2: {
      dur: 0.66, chain: 0.44, free: 0.48, ...beat('skill2', 0.18, 0.66, 'cast', { cut: [0, 1, 2, 4, 5, 7] }),
      cues: [[0, (p) => { Sound.dark(); FX.play('eva_void', 0, 1, { follow: p, up: -12, layer: 'under', dur: 0.6, fade: 0.14 }); }], [0.18, (p) => {
        const foes = World.targets.filter((f) => f !== p && f.exposed && f.z < 40 && groundDist(f, p) < 122); Sound.vine(); FX.light(p.x, p.y, 190, '#a274ff', 0.4, 0.5); FX.ring(p.x, p.y, 122, '#6d3cea', { dur: 0.45, w: 6 });
        for (const f of foes) {
          if (f.safe > 0) { if (f.human) f.justDodge(); continue; }
          FX.play('eva_hands', f.x, f.y + 2, { layer: f, dur: 0.9 }); strike(p, { only: [f], mult: 0.6, kb: 0, stun: 0.3, gain: 0 }); let cutOff = false; const t0 = World.time;
          const z = lay(p, { x: f.x, y: f.y, r: 1, life: 4, every: 0.5, wait: 0.4,
            each: (q, dt) => { if (cutOff || p.dead || f.dead) return false; const d = groundDist(f, p); if (d > 185) { cutOff = true; Sound.crackle(); FX.text('BREAK', f.x, f.y, 62, COLOR.silver); FX.sparks((f.x + p.x) / 2, (f.y + p.y) / 2, 26, { x: 0, y: 1 }, 14, EVA_COLORS, 0.8); return false; } f.drag = 0.12; if (d > 96 && f.exposed) { const k = ((d - 96) * 0.5 * dt) / d; f.x += (p.x - f.x) * k; f.y += (p.y - f.y) * k; } q.x = f.x; q.y = f.y; },
            tick: () => { if (f.exposed) p.heal(p.sting(f, 0.35, '#a274ff')); } });
          FX.brush('over', 4, (g) => { if (z.t >= z.life || cutOff || f.dead || p.dead || !World.zones.includes(z)) return false; const [ax, ay] = handOf(p), [bx, by] = bodyAt(f, 24); drawChain(g, ax, ay, bx, by, World.time - t0); });
        }
        if (!foes.length && p.human) FX.text('MISS', p.x, p.y, 62, COLOR.silver);
      }]],
    },

    // 그네 도약: 허공에 채찍을 걸고 크게 날아가 내려찍는다
    skill3: {
      goes: 150, dur: 0.94, chain: 0.74, free: 0.78, pass: true, seq: [[0, 0.14, 'skill3', 0, 2], [0.14, 0.6, 'skill3', 3, 5], [0.6, 0.78, 'skill3', 6, 6], [0.78, 0.94, 'skill3', 7, 7]], sway: [[0, 0, 0, 0, 0], [0.12, -6, 5, 0, -3], [0.2, 9, 0, 0, 3], [0.5, -5, 0, 0, 0], [0.62, 12, 8, 0, 5], [0.78, 8, 6, 0, 4], [0.94, 0, 0, 0, 0]],
      each(p, dt) { if (p.t < 0.14 || p.t > 0.62 || !p.swing) return; const q = p.swing, k = clamp((p.t - 0.14) / 0.46, 0, 1); p.safe = 0.05; p.x = lerp(q.x, q.to.x, k); p.y = lerp(q.y, q.to.y, k); p.z = Math.sin(k * Math.PI) * 62; if ((p.ghostT -= dt) <= 0) { p.ghostT = 0.04; FX.ghost(p, 'ghost', p.pose, 0.22); } },
      cues: [[0.06, (p) => {
        const to = p.ahead(150); p.swing = { x: p.x, y: p.y, to }; Sound.whip(); const act = p.act, hook = { x: (p.x + to.x) / 2, y: (p.y + to.y) / 2 };
        FX.brush('over', 0.52, (g, t) => { if (p.act !== act) return false; const [hx, hy] = handOf(p), c = Cam.project(hook.x, hook.y, 128), e = Math.min(1, t / 0.08), pts = []; for (let i = 0; i <= 10; i++) { const s = i / 10; pts.push([lerp(hx, lerp(hx, c.x, e), s), lerp(hy, lerp(hy, c.y, e), s) + Math.sin(s * Math.PI) * 7]); } drawWhip(g, pts, 1, 5); });
        FX.after(0.08, () => FX.play('eva_void', hook.x, hook.y, { z: 104, up: -36, dur: 0.5, fade: 0.1 }));
      }], [0.14, (p) => { Sound.jump(); FX.dust(p.x, p.y, 3); }], [0.61, (p) => {
        p.z = 0; p.swing = null; if (Arena.edge(p.x, p.y) < -3) return; Sound.slam(); p.jolt(6); FX.play('eva_boom', p.x, p.y, { layer: 'under' }); FX.ring(p.x, p.y, 62, '#a274ff'); FX.light(p.x, p.y, 190, '#a274ff', 0.35, 0.5); FX.debris(p.x, p.y, ['#9c8fa3', '#61566d'], 10);
        strike(p, { r: 50, mult: 2.1, kb: 245, launch: 135, stop: 0.1, shake: 6, big: true, gain: 0 });
      }]],
    },

    /* 궁극기 심연의 손아귀: 머리 위에 심연을 열어 둘레의 상대를 들어 올리고, 그때 바라보는 쪽으로 한꺼번에 내던진다 */
    ult: {
      dur: 2.7, chain: 2.44, free: 2.5, safe: true, seq: [[0, 0.44, 'ult', 0, 2], [0.44, 1.96, 'ult', 3, 3], [1.96, 2.1, 'ult', 2, 2], [2.1, 2.46, 'ult', 4, 5], [2.46, 2.7, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.36, 0, 9, 0, 0], [0.5, -3, 0, 2, 0], [0.85, -3, 0, 7, 0], [1.2, -3, 0, 2, 0], [1.55, -3, 0, 7, 0], [1.9, -4, 0, 3, 0], [2.06, -10, 4, 0, -5], [2.14, 13, 7, 0, 10], [2.4, 9, 5, 0, 8], [2.7, 0, 0, 0, 0]],
      each(p) { if (p.t > 0.5 && p.t < 1.96) p.turnTo(p.ctl.facing); }, // 던질 쪽을 고른다
      cues: [[0, (p) => {
        FX.darken(2.3); Sound.dark(); Sound.charge(0.4); FX.text('ABYSS GRASP', p.x, p.y, -60, '#dcc8ff', 2, 1.3); FX.light(p.x, p.y, 260, '#6d3cea', 2, 0.5); p.caught = [];
        FX.play('eva_void', p.x, p.y, { z: 96, up: -40, layer: 'under', loop: true, dur: 2.2, fade: 0.24 });
        const r0 = 150, o = { x: p.x, y: p.y }; FX.brush('ground', 0.44, (g, t, k) => { const r = r0 * (1 - k * 0.15); for (let i = 0; i < 96; i++) { if (((i + t * 40) | 0) % 4 > 1) continue; const a = (i / 96) * TAU, c = Cam.project(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r); g.fillStyle = '#a274ff'; g.fillRect(Math.round(c.x) - 1, Math.round(c.y), 3, 2); } });
      }],
      [0.44, (p) => {
        const o = { x: p.x, y: p.y }; Sound.vine(); Sound.slam(); p.jolt(6);
        for (const f of World.targets) {
          if (f === p || !f.exposed || groundDist(f, p) > 156 || f.z > 60) continue; const a0 = Math.atan2(f.y - o.y, f.x - o.x), d0 = groundDist(f, p), r1 = 46; FX.play('eva_hands', f.x, f.y + 2, { layer: f, dur: 0.8 });
          strike(p, { only: [f], mult: 0.8, kb: 0, stun: 0.3, stop: 0.05, gain: 0 }); if (!f.hold(p, 1.9, (q, k, t) => { const e = easeOut(Math.min(1, t / 0.5)), a = a0 + t * t * 1.9; q.x = o.x + Math.cos(a) * lerp(d0, r1, e); q.y = o.y + Math.sin(a) * lerp(d0, r1, e); q.z = 74 * e + Math.sin(t * 7 + a0) * 5; })) continue;
          p.caught.push(f); const t0 = World.time; FX.brush('over', 1.9, (g) => { if (f.state !== 'held') return false; const c = Cam.project(o.x, o.y, 118), [bx, by] = bodyAt(f, 30); drawChain(g, c.x, c.y, bx, by, World.time - t0, 5); });
        }
      }],
      ...[0.8, 1.1, 1.4, 1.7].map((t) => [t, (p) => { for (const f of p.caught) { if (f.state !== 'held') continue; p.heal(p.sting(f, 0.5, '#a274ff')); FX.sparks(f.x, f.y, f.z + 26, { x: p.x - f.x, y: p.y - f.y }, 8, EVA_COLORS, 0.6); Sound.crackle(); } }]),
      [2.1, (p) => {
        FX.flash = 0.35; Sound.slam(); Sound.whip(); p.jolt(11); lash(p, p.look, 150, { thick: 9, dur: 0.4, sweep: 110 }); FX.light(p.x, p.y, 300, '#a274ff', 0.7, 0.6);
        for (const f of p.caught) if (f.state === 'held') { f.grip = null; f.x = p.x + p.look.x * 26 + rand(-8, 8); f.y = p.y + p.look.y * 26 + rand(-8, 8); f.state = 'hurt'; f.z = Math.min(f.z, 34); strike(p, { only: [f], dir: p.look, mult: 4.6, kb: 290, launch: 170, stop: 0.16, shake: 11, big: true, gain: 0 }); FX.play('eva_boom', f.x, f.y, { up: 24 }); if (!f.kit) f.throwOff(p.look.x * 220, p.look.y * 220, 150); }
        strike(p, { skip: p.caught, x0: 0, x1: 150, w: 26, mult: 2.6, kb: 270, launch: 160, big: true, gain: 0 }); // 끌려오지 않은 상대도 채찍에 맞는다
      }]],
    },
  },
});
