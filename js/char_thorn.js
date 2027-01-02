'use strict';
// Thorn: 독을 퍼뜨리고 무르익으면 거두는 사신. 낫은 상대를 안쪽으로 끌어당기고, 독은 가까운 상대에게 옮는다. 기술 이름과 수치는 임시다.

const THORN_COLORS = ['#d8fa94', '#8adf4a', '#fdfff2', '#3f9e36'];
// 가시가 솟아 hold 초 동안 버틴다
function thornAt(x, y, layer, { dir = 1, hold = 0 } = {}) {
  const l = Art.fx.thorn_spine.faces.S, n = Math.round(hold * 24); FX.light(x, y, 80, '#8adf4a', 0.2, 0.3);
  return FX.sprite([...l.slice(0, 8), ...Array(n).fill(l[8]), ...l.slice(8)], x, y, { dir, dur: (l.length + n) / 24, layer });
}
/* 사신의 시계추. H 매달린 높이, L 자루의 길이, wide 가장 많이 기울 때의 각도, hang 첫 움직임까지 걸리는 시간, T 한 번 지나가는 시간, n 지나가는 횟수, low 이보다 덜 기울었을 때만 맞는다 */
const TICK = { H: 124, L: 114, wide: 1.1, hang: 0.34, T: 0.6, n: 3, low: 0.84, out: 0.26 };
const tickAt = (t) => { // 시각 t 의 기울기와, 낫날이 향한 쪽(반 바퀴가 1). 끝에 닿을 때마다 날이 돌아선다
  const m = clamp((t - TICK.hang) / TICK.T, 0, TICK.n), k = Math.round(m), e = clamp((m - k) / 0.26 + 0.5, 0, 1);
  return { a: -TICK.wide * Math.cos(Math.PI * m), m, face: k > 0 && k < TICK.n ? k - 1 + e * e * (3 - 2 * e) : Math.min(TICK.n - 1, Math.floor(m)) };
};
function pendulum(p) {
  // 낫은 늘 화면의 좌우에 가까운 쪽으로 흔들린다. 옆을 보고 쓰면 앞뒤로, 위아래를 보고 쓰면 좌우로 오간다
  const at = p.ahead(80), look = { ...p.look }, ahead = Math.abs(look.x) >= Math.abs(look.y) - 0.01, side = ahead ? look : tilted(look, 90), flat = ahead ? tilted(look, 90) : look, out = ahead ? 0 : 0.34, { H, L, hang, T, n, low } = TICK, life = hang + T * n; Arena.keepIn(at, 12);
  const cap = new Actor(at.x, at.y), base = Arena.floor(at.x, at.y); let pass = -1, done = [];
  Sound.dark(); Sound.vine(); FX.light(at.x, at.y, 170, '#8adf4a', 0.5, 0.4); FX.play('thorn_soul', at.x, at.y, { layer: 'under', up: 70 });
  const zone = lay(p, { x: at.x, y: at.y, r: 1, life, wait: 99, each: (q) => {
    const { a, m } = tickAt(q.t), k = Math.min(n - 1, Math.floor(m)), go = k & 1 ? -1 : 1, last = k === n - 1, u = L * Math.sin(a); cap.x = at.x + side.x * u; cap.y = at.y + side.y * u; if (q.t < hang) return;
    if (k !== pass) { pass = k; done = []; Sound.swing(last ? 3 : 1); Sound.hiss(300, last ? 2600 : 1700, last ? 0.9 : 0.6, 0.34, 0.9); }
    if (Math.abs(a) > low) return; const spot = { x: cap.x, y: cap.y, z: 0 }, r = last ? 32 : 27, v = { x: side.x * go * (1 - out * 0.18) + look.x * out, y: side.y * go * (1 - out * 0.18) + look.y * out };
    const near = World.targets.filter((f) => f !== p && !done.includes(f) && f.exposed && f.z < 40 && groundDist(f, spot) < r + f.r);
    for (const f of strike(p, { at: spot, r, dir: v, skip: done, near: 0, venom: 3, gain: 0, ...(last ? { mult: 2.4, kb: 290, launch: 160, stop: 0.09, shake: 7, big: true } : { mult: 1.5, kb: 135, stun: 0.34, soft: true, stop: 0.05, shake: 3 }) })) { f.sick = World.time + 4; Sound.splat(); FX.play('thorn_splash', f.x, f.y + 1, { layer: 'under' }); }
    done.push(...near); // 피하거나 막은 상대도 이번에 지나간 낫에는 다시 맞지 않는다
  } });
  let t0 = 0, gone = false, low0 = -1; const on = (t) => { if (World.zones.includes(zone)) return true; if (!gone) { gone = true; t0 = t; for (const s of [0.5, 0.8, 1]) FX.debris(cap.x + (at.x - cap.x) * (1 - s), cap.y + (at.y - cap.y) * (1 - s), ['#3f9e36', '#8adf4a', '#14240e'], 4); } return t - t0 < TICK.out; };
  FX.brush('ground', life + TICK.out, (g, t) => { // 낫이 지나는 길과 낫의 그림자
    if (!on(t)) return false; cap.cover = Arena.covers(cap.x, cap.y, 100); const { a, m } = tickAt(t), k = gone ? 1 - (t - t0) / TICK.out : Math.min(1, t / 0.25), reach = L * Math.sin(low) * k, pt = (u, w) => { const c = Cam.project(at.x + side.x * u, at.y + side.y * u); return [c.x, c.y, w]; };
    const line = []; for (let i = -12; i <= 12; i++) { const c = pt((i / 12) * reach, 1 + 1.8 * (1 - Math.abs(i) / 12)); c[1] += Math.sin(i * 1.9) * 1.6; line.push(c); } dotPath(g, line, '#14240e', 2); dotPath(g, line, '#3f9e36', 0);
    const u = L * Math.sin(a), drop = H - L * Math.cos(a); g.globalAlpha = clamp(0.5 - drop / 160, 0.1, 0.5) * k; dotPath(g, [pt(u - 22, 3), pt(u, 9), pt(u + 22, 3)], '#05080a'); g.globalAlpha = 1;
    const w = Math.floor(m + 0.5); if (w !== low0 && Math.abs(a) < 0.3 && !gone) { low0 = w; FX.debris(cap.x, cap.y, ['#3f9e36', '#8adf4a', '#d8fa94'], 6); FX.light(cap.x, cap.y, 130, '#8adf4a', 0.25, 0.5); FX.dust(cap.x, cap.y, 2); }
  });
  FX.brush(cap, life + TICK.out, (g, t) => (on(t) ? drawTick(g, at, side, flat, base, t, gone ? (t - t0) / TICK.out : 0) : false));
}
// 매달린 낫을 그린다. 바닥 위의 실제 자리를 화면으로 옮겨 그리므로 어느 쪽을 보고 써도 맞게 기운다. fade: 사라지는 정도
function drawTick(g, at, side, look, base, t, fade) {
  const { H, L, hang } = TICK, { a, m, face } = tickAt(t), grow = easeOut(clamp((t - 0.06) / 0.22, 0, 1)), lift = fade * 46, top = H + lift, sway = t < hang ? Math.sin(t * 40) * 0.02 : 0;
  const pos = (an, r, along = 0, out = 0) => { // an 기울기, r 매달린 곳에서의 거리, along 지나가는 쪽으로, out 앞뒤로
    const s = Math.sin(an), c = Math.cos(an), u = s * r + c * along, p = Cam.raw(at.x + side.x * u + look.x * out, at.y + side.y * u + look.y * out, base + top - c * r + s * along); return [p.x, p.y]; };
  if (fade && ((t * 50) | 0) & 1) return; const th = a + sway, k = Math.cos(face * Math.PI), turn = Math.sin(face * Math.PI), N = 14, S = grow;
  // 위에서 내려온 덩굴 줄
  const rope = []; for (let i = 0; i <= 12; i++) { const q = i / 12, c = Cam.raw(at.x, at.y, base + top + 66 * (1 - q)); rope.push([c.x + Math.sin(q * 7 + t * 2) * 3 * (1 - q), c.y, 1.4 + q]); }
  for (let i = 0; i < 4; i++) { const l = rope.slice(i * 3, i * 3 + 4); g.globalAlpha = (i + 1) / 4; dotPath(g, l, '#14240e', 2); dotPath(g, l, '#3f7a2c', 0); } g.globalAlpha = 1;
  // 지나온 자리에 남는 빛
  const go = Math.sin(Math.PI * m); if (m > 0 && !fade && Math.abs(go) > 0.3) for (const [r, w, c] of [[L + 7, 8, '#205428'], [L + 6, 5.5, '#3f9e36'], [L + 6, 3, '#8adf4a'], [L + 8, 1.2, '#fdfff2'], [L - 9, 2, '#3f9e36']]) { const l = []; for (let i = 0; i <= 9; i++) { const q = tickAt(Math.max(hang, t - (i / 9) * 0.13)).a; l.push([...pos(q, r), w * (1 - i / 9)]); } dotPath(g, l, c); }
  // 자루: 휘어진 나무에 가시덩굴이 감겨 있다
  const pole = (dx, w) => { const l = []; for (let i = 0; i <= 8; i++) { const q = i / 8, c = pos(th, L * S * q, Math.sin(q * Math.PI) * 6 * k); l.push([c[0] + dx, c[1], w + q]); } return l; };
  dotPath(g, pole(0, 3), '#14240e', 2); dotPath(g, pole(0, 3), '#6a4e34'); dotPath(g, pole(-1, 1), '#a8885a');
  for (let i = 0; i < 26; i++) { const q = i / 26, w = q * 30; if (Math.cos(w) < -0.1) continue; const [x, y] = pos(th, L * S * q, Math.sin(q * Math.PI) * 6 * k + Math.sin(w) * 3.4); g.fillStyle = i % 5 ? '#3f9e36' : '#d8fa94'; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); }
  // 날: 자루 끝에서 지나가는 쪽으로 뻗어 끝이 위로 휘어 오른다
  const edge = (shift, w, tip = 0) => { const l = []; for (let i = 0; i <= N; i++) { const u = i / N, wide = 15 * (1 - u) ** 0.75 * Math.min(1, 0.2 + u * 5), r = (L + 7 * Math.sin(Math.min(1, u * 1.5) * Math.PI) - 34 * u * u + wide * shift) * S, d = (-9 + 76 * u + tip * u) * S; l.push([...pos(th, r, d * k, d * turn), Math.max(0.6, wide * w * S)]); } return l; };
  dotPath(g, edge(0, 1, 2), '#14240e', 3); dotPath(g, edge(0, 1), '#205428'); dotPath(g, edge(0.14, 0.72), '#3f9e36'); dotPath(g, edge(0.28, 0.44), '#8adf4a'); dotPath(g, edge(0.42, 0.16), '#fdfff2');
  const [bx, by] = pos(th, L * S); for (const [c, r] of [['#14240e', 6], ['#6a4e34', 4], ['#d8fa94', 2]]) { g.fillStyle = c; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); g.fillRect(Math.round(bx) - w, Math.round(by) + j, w * 2 + 1, 1); } } // 날을 묶은 매듭
}
castKit({
  id: 'thorn', name: 'Thorn', job: '사신 · 가시 낫', about: '낫은 상대를 끌어당깁니다. 독을 오래 쌓아 둘수록 수확할 때 크게 아프고, 그만큼 체력을 되찾습니다.',
  edge: '#77804f', ghost: '#3f9e36', glow: '#8adf4a', sparks: THORN_COLORS, cadence: [3.2, 5], hit: 'thorn_splash',
  // 맞은 자리: 휘어진 낫자국과 튀는 독
  hitFx(f, x, y, up, v, big) { const q = Cam.toView(v), a = Math.atan2(q.y, q.x) + rand(-0.5, 0.5) + 1.2; FX.cut(x, y, up, a, big ? 92 : 58, { w: big ? 8 : 5, dur: big ? 0.3 : 0.22, bow: 16, colors: ['#3f9e36', '#fdfff2'] }); if (big) { FX.cut(x, y, up, a + 1.5, 74, { w: 6, dur: 0.32, bow: -14, wait: 0.05, colors: ['#3f9e36', '#d8fa94'] }); FX.play('thorn_splash', f.x, f.y + 1, { layer: 'under' }); } FX.sparks(x, y, up, v, big ? 14 : 7, THORN_COLORS, 0.7); },
  names: { attack: '낫', skill1: '수확', skill2: '회전 낫', skill3: '사신의 시계추', ult: '가시 우리', dodge: '회피' },
  shout: '아무도|못 나가!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#0a1606', '#5cc81e', '#c4f65a', '#f2ffa0'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '낫을 크게 한 바퀴 돌립니다. 독에 걸린 상대는 남은 독을 한꺼번에 거두어 크게 아프고, Thorn은 체력을 되찾습니다.',
    skill2: '낫을 던집니다. 낫은 먼 곳에서 잠시 돌며 계속 갈아 내다가, 상대를 바깥쪽으로 쳐 날리고 손에 돌아옵니다.',
    skill3: '앞쪽 허공에 커다란 낫을 매답니다. 낫은 시계추처럼 세 번 오가며, 스친 상대를 지나가는 쪽으로 쳐 날리고 독을 묻힙니다. 마지막이 가장 셉니다.',
    ult: '둘레에 가시 울타리를 세워 5초 동안 상대를 가둡니다. Thorn만 드나들 수 있고, 마지막에 안쪽이 모두 가시로 뒤덮입니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['13 → 13.5 → 16.5 → 21', '공중 13.5', '독 0.6초마다 2'],
    skill1: ['14 ~ 40', '독이 없으면 14', '독이 있으면 19 + 남은 독 1초마다 4.2', '체력 18 회복'],
    skill2: ['49', '갈아 내기 6.5 × 6', '쳐 날리기 10', '독 0.6초마다 2'],
    skill3: ['54', '지날 때 15 × 2', '마지막 24', '독 0.6초마다 2'],
    ult: ['79', '솟을 때 10', '안에서 4 × 6', '마지막 45', '울타리에 닿으면 5'],
  },
  skills: { skill1: { mp: 20, cd: 6 }, skill2: { mp: 25, cd: 8 }, skill3: { mp: 25, cd: 9 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 66, w: 32 }, skill1: { r: 84 }, skill2: { x0: 0, x1: 180, w: 26 }, skill3: { at: 80, r: 84 }, ult: { r: 116 } },
  ai: [['ult', 0, 90, 0.2, 0.55], ['skill1', 0, 78, 0.5, 0.4], ['skill3', 40, 130, 0.07, 0.45, 40], ['skill2', 60, 170, 0.07, 0.5, 24], ['attack', 0, 60, 1, 0.48]],
  when: { skill1: (h, T) => T.venom > 1 },
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill3', 'skill1'],
  demo: { skill1: ['atk3', 'skill1'] },
  art() { // 빙글빙글 도는 낫. 여덟 각도를 미리 찍어 둔다
    const at = (u, v) => { const out = Math.hypot(u + 3, v + 5), cut = Math.hypot(u + 4.5, v - 1); if (v < 3 && u < 9 && out < 17 && cut > 15.5) return out > 15 ? '#fdfff2' : out > 13 ? '#d8fa94' : '#8adf4a'; if (Math.abs(u - 9) < 1.6 && v > -16 && v < 20) return u < 9 ? '#a8885a' : '#6a4e34'; if (Math.hypot(u - 9, v + 14) < 3) return '#8adf4a'; return null; };
    const frames = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU, c = Math.cos(a), s = Math.sin(a); return outlined(bake(52, 52, (x, y) => { const X = x - 25.5, Y = y - 25.5; return at(X * c + Y * s, -X * s + Y * c); }), '#14240e'); });
    Art.fx.thorn_scythe = { faces: { S: frames }, dur: 0.3 };
  },
  actions: {
    // 낫의 안쪽 날로 걸어 끌어당긴다
    atk1: { dur: 0.48, chain: 0.28, free: 0.36, ...beat('basic', 0.13, 0.48, 'heavy'), cues: [[0.05, (p) => { p.push(150); Sound.swing(0); }], [0.08, (p) => p.fx('thorn_reap', 12, { up: 4 })], [0.13, (p) => p.hitFront({ mult: 1.3, x0: -12, x1: 66, w: 32, kb: -50, venom: 1.4 })]] },
    atk2: { dur: 0.48, chain: 0.28, free: 0.36, ...beat('skill1', 0.13, 0.48, 'rise'), cues: [[0.05, (p) => { p.push(150); Sound.swing(1); }], [0.08, (p) => p.fx('thorn_reap', 12, { up: 4, flip: 27 })], [0.13, (p) => p.hitFront({ mult: 1.35, x0: -12, x1: 66, w: 32, kb: -50, venom: 1.4 })]] },
    atk3: { dur: 0.56, chain: 0.38, free: 0.46, ...beat('ult', 0.15, 0.56, 'heavy', { cut: [1, 1, 3, 3, 6, 7] }), cues: [[0.07, (p) => { p.push(200); Sound.swing(3); FX.dust(p.x, p.y, 2); }], [0.11, (p) => { p.fx('thorn_reap', 16, { up: 2 }); p.fx('thorn_reap', 8, { up: 14 }); }], [0.15, (p) => { Sound.splat(); p.hitFront({ mult: 1.65, x0: -12, x1: 72, w: 34, kb: -70, venom: 3, stop: 0.07, shake: 3 }); }]] },
    // 낫을 크게 한 바퀴 돌린다
    atk4: { dur: 0.78, chain: 0.6, free: 0.62, ...beat('skill1', 0.24, 0.78, 'spin', { turns: 1 }), cues: [[0.12, (p) => { p.push(200); Sound.swing(2); }], [0.19, (p) => { FX.play('thorn_spin', 0, 3, { follow: p, dir: p.dir, up: 4 }); FX.play('thorn_spin', 0, 3, { follow: p, dir: -p.dir, up: 14 }); p.fx('thorn_reap', 12, { up: 6 }); }], [0.24, (p) => { FX.ring(p.x, p.y, 76, '#3f9e36'); Sound.slam(); strike(p, { r: 72, mult: 2.1, kb: 220, launch: 140, venom: 3, stop: 0.12, shake: 6, big: true, gain: 6 }); }]] },
    airAtk: { dur: 0.46, chain: 0.46, free: 0.46, seq: [[0, 0.46, 'skill1', 3, 5, 1]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); Sound.swing(2); }], [0.09, (p) => { FX.play('thorn_spin', 0, 1, { follow: p, dir: p.dir, up: -6 }); p.fx('thorn_reap', 10, { up: -6 }); strike(p, { r: 58, mult: 1.35, kb: 120, launch: 70, venom: 1.5, stop: 0.06, shake: 3 }); }]] },
    dodge: SLIP,

    // 수확: 독에 걸린 상대에게서 남은 독을 한꺼번에 거둔다
    skill1: {
      dur: 0.98, chain: 0.76, free: 0.8, safe: true, seq: [[0, 0.34, 'skill1', 1, 2], [0.34, 0.66, 'skill1', 3, 5, 1], [0.66, 0.98, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.3, -9, 8, 0, -3], [0.38, 6, 3, 0, 4], [0.6, 3, 4, 0, 2], [0.98, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.charge(0.3); Sound.vine(); FX.ring(p.x, p.y, 84, '#3f9e36', { dur: 0.34, r0: 70, w: 3 }); FX.light(p.x, p.y, 150, '#8adf4a', 0.36, 0.4); }], [0.34, (p) => {
        Sound.swing(3); Sound.slam(); FX.play('thorn_spin', p.x, p.y + 4, { dir: p.dir, up: 4 }); ringOut(p, 6, 0, (x, y, v) => FX.aim('thorn_reap', { x: p.x, y: p.y, z: 0 }, v, 40, { layer: layerAt(v), up: 2 })); FX.ring(p.x, p.y, 92, '#8adf4a', { w: 7 });
        const ripe = World.targets.filter((f) => f !== p && f.exposed && groundDist(f, p) < 84 + f.r && f.z < 40 && (f.venom > 0 || (!f.kit && f.sick > World.time))); strike(p, { r: 84, skip: ripe, mult: 1.4, kb: 215, venom: 2.5, stop: 0.07, shake: 4, gain: 0 });
        for (const f of ripe) { const v = f.venom > 0 ? f.venom : 3, d = groundDist(f, p) || 1; if (f.safe > 0) { if (f.human) f.justDodge(p); continue; } strike(p, { only: [f], dir: { x: (f.x - p.x) / d, y: (f.y - p.y) / d }, mult: 1.9 + Math.min(5, v) * 0.42, kb: 260, launch: 150, stop: 0.13, shake: 7, big: true, gain: 0 }); f.venom = 0; f.sick = 0; FX.play('thorn_soul', f.x, f.y, { layer: 'over' }); FX.text('HARVEST', f.x, f.y, 84, '#d8fa94');
          for (let i = 0; i < 9; i++) { const k = i / 9; FX.after(0.18 + k * 0.16, () => FX.parts.push({ x: f.x + rand(-8, 8), y: f.y + rand(-8, 8), z: 36 + rand(-10, 14), vx: (p.x - f.x) * 2.6, vy: (p.y - f.y) * 2.6, vz: rand(-6, 20), g: 0, life: 0.38, t: 0, color: pick(THORN_COLORS), size: 3 })); } FX.after(0.5, () => p.heal(18)); }
      }]],
    },
    // 회전 낫: 먼 곳에서 돌며 갈아 내다가, 바깥쪽으로 쳐 날리고 돌아온다
    skill2: {
      dur: 0.62, chain: 0.4, free: 0.44, ...beat('skill2', 0.2, 0.62, 'throw', { cut: [0, 1, 2, 3, 4, 4] }),
      cues: [[0, () => Sound.swing(0)], [0.2, (p) => {
        Sound.swing(3); Sound.whip(); p.push(80); let hum = 0, flung = false; const away = { ...p.look };
        shoot(p, p.look, { fx: 'thorn_scythe', speed: 360, life: 3, r: 27, up: 24, ahead: 18, pierce: true, again: 0.2, back: true, stay: [0.36, 1.3], trail: THORN_COLORS, spec: { mult: 0.65, kb: 14, stun: 0.26, venom: 2, soft: true, stop: 0.02, shake: 1, gain: 0 },
          each: (s, dt) => {
            if (!flung && s.t > s.stay[1]) { flung = true; Sound.swing(3); Sound.slam(); FX.ring(s.x, s.y, 54, '#8adf4a', { dur: 0.28, w: 6 }); FX.aim('thorn_reap', { x: s.x, y: s.y, z: 0 }, away, 14, { layer: layerAt(away), up: 4 }); s.hitT = -1; s.hit = strike(p, { at: { x: s.x, y: s.y, z: 0 }, r: 42, dir: away, mult: 1, kb: 260, launch: 135, venom: 2, stop: 0.08, shake: 5, big: true, gain: 0 }); } // 돌아오기 직전에 바깥쪽으로 쳐 날린다
            if (Arena.edge(s.x, s.y) < 12 && s.t < s.stay[0]) s.stay[0] = s.t; if ((hum -= dt) <= 0) { hum = 0.15; Sound.hiss(900, 2600, 0.24, 0.12, 1.2); if (s.t > s.stay[0] && s.t < s.stay[1]) { FX.play('thorn_spin', s.x, s.y + 6, { dir: pick([-1, 1]), up: 0 }); FX.ring(s.x, s.y, 36, '#3f9e36', { dur: 0.2, r0: 20, w: 2 }); } } } });
      }]],
    },
    // 사신의 시계추: 허공에 매단 큰 낫이 앞을 세 번 오가며 가른다. 지나가는 쪽으로 쳐 날린다
    skill3: {
      dur: 0.66, chain: 0.44, free: 0.48, ...beat('skill3', 0.18, 0.66, 'throw'),
      cues: [[0, () => { Sound.vine(); Sound.charge(0.3); }], [0.18, (p) => pendulum(p)]],
    },

    /* 궁극기 가시 우리: 울타리 안에 상대를 가둔다. Thorn은 마음대로 드나들며 싸우고, 마지막에 안쪽이 가시로 뒤덮인다 */
    ult: {
      dur: 1.06, chain: 0.84, free: 0.88, safe: true, seq: [[0, 0.44, 'ult', 0, 2], [0.44, 0.66, 'ult', 3, 3], [0.66, 0.84, 'ult', 4, 5], [0.84, 1.06, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.38, -6, 0, 8, -2], [0.48, 11, 9, 0, 4], [0.76, 8, 7, 0, 3], [1.06, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(1.1); Sound.dark(); Sound.vine(); FX.text('THORN CAGE', p.x, p.y, -60, '#d8fa94', 2, 1.4); FX.light(p.x, p.y, 240, '#8adf4a', 1, 0.5); FX.ring(p.x, p.y, 116, '#8adf4a', { dur: 0.44, r0: 20, w: 4 }); }],
        [0.46, (p) => {
          const o = { x: p.x, y: p.y }, R = 116, LIFE = 5, N = 30, cage = { owner: p, x: o.x, y: o.y, r: R, inside: new Set(World.targets.filter((f) => f !== p && groundDist(f, p) < R)), hurtT: new Map() };
          cage.touch = (f) => { if ((cage.hurtT.get(f) || 0) > World.time || !f.exposed) return; cage.hurtT.set(f, World.time + 0.5); p.sting(f, 0.5, '#8adf4a'); if (f.kit) { f.venom = Math.max(f.venom, 2); f.venomBy = p; } Sound.vine(); }; World.cages.push(cage); Sound.slam(); p.jolt(8); FX.flash = 0.2;
          for (let i = 0; i < N; i++) { const a = (i / N) * TAU, x = o.x + Math.cos(a) * R, y = o.y + Math.sin(a) * R; if (Arena.edge(x, y) < 4) continue; FX.after((i % 6) * 0.03, () => { thornAt(x, y, new Actor(x, y), { dir: i & 1 ? 1 : -1, hold: LIFE - 0.4 }); if (i % 5 === 0) FX.play('thorn_vine', x, y, { dir: Math.cos(a) < 0 ? 1 : -1, layer: layerAt({ x: Math.cos(a), y: Math.sin(a) }) }); }); }
          strike(p, { r: R, mult: 1, kb: 0, stun: 0.5, venom: 4, stop: 0.07, shake: 5, gain: 0 });
          const vines = []; for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; vines.push([Math.cos(a), Math.sin(a), Math.sin(i * 1.9) * 3]); }
          FX.brush('ground', LIFE, (g, t) => { if (!World.cages.includes(cage)) return false; const pts = [...vines, vines[0]].map(([x, y, j], i) => { const c = Cam.project(o.x + x * (R + j), o.y + y * (R + j)); return [c.x, c.y, 3]; }); dotPath(g, pts, '#14240e', 2); dotPath(g, pts, '#3f7a2c', 0); });
          lay(p, { x: o.x, y: o.y, r: 1, life: LIFE, every: 0.8, wait: 0.8, keep: true, each: () => !p.dead || undefined,
            tick: () => { Sound.vine(); for (const f of cage.inside) if (f.exposed && groundDist(f, o) < R) { p.sting(f, 0.4, '#8adf4a'); if (f.kit) { f.venom = Math.max(f.venom, 2.5); f.venomBy = p; } f.sick = World.time + 3; } },
            end: () => {
              World.cages = World.cages.filter((c) => c !== cage); Sound.slam(); Sound.vine(); Sound.splat(); FX.shake = Math.max(FX.shake, 10); FX.ring(o.x, o.y, 20, '#8adf4a', { r0: R, dur: 0.3, w: 8 }); FX.light(o.x, o.y, 300, '#8adf4a', 0.7, 0.6);
              for (const [r, n] of [[94, 15], [62, 10], [30, 6], [0, 1]]) FX.after((94 - r) * 0.0016, () => ringOut({ ...o, look: p.look }, n, r, (x, y, v, i) => { if (Arena.edge(x, y) > 4) thornAt(x, y, layerAt(v), { dir: i & 1 ? 1 : -1 }); }, r));
              FX.after(0.12, () => strike(p, { at: { ...o, z: 0 }, r: R - 6, mult: 4.5, kb: 250, launch: 230, venom: 3, stop: 0.15, shake: 10, big: true, gain: 0 }));
            } });
        }]],
    },
  },
});
