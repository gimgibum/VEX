'use strict';
// Alice: 운과 속임수로 싸우는 마술사. 네 가지 무늬마다 효과가 다르고, 다음에 나올 무늬가 머리 위에 보인다. 카드 그림은 직접 찍었다. 기술 이름과 수치는 임시다.

const ALICE_COLORS = ['#ffd8e6', '#ff90be', '#fffaf2', '#e2528e'];
const card = (p, deg, o = {}, spec = {}) => shoot(p, tilted(p.look, deg), { fx: 'alice_card', speed: 400, life: 0.46, r: 9, up: 23, trail: ALICE_COLORS, end: (s, hit) => FX.play('alice_pop', s.x, s.y, { up: hit ? 6 : -4, dur: hit ? 0.4 : 0.26 }), ...o, spec: { mult: 0.82, kb: 50, gain: 3, ...spec } });

/* 무늬: spade 꿰뚫기, heart 회복, diamond 폭발, club 번개 */
const SUITS = ['spade', 'heart', 'diamond', 'club'], SUIT_INK = { spade: '#3a2a4e', heart: '#e0305c', diamond: '#e0305c', club: '#3a2a4e' };
const SUIT_SHAPE = { // u, v: -1~1, v 는 아래쪽이 +
  heart: (u, v) => { const x = u * 1.22, y = 0.22 - v * 1.15; return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0; },
  diamond: (u, v) => Math.abs(u) * 1.3 + Math.abs(v) <= 1,
  spade: (u, v) => SUIT_SHAPE.heart(u, -v * 1.12 - 0.16) || (v > 0.2 && Math.abs(u) < 0.1 + (v - 0.2) * 0.42),
  club: (u, v) => Math.hypot(u, v + 0.48) < 0.44 || Math.hypot(Math.abs(u) - 0.47, v - 0.12) < 0.44 || (Math.abs(u) < 0.13 + Math.max(0, v - 0.2) * 0.36 && v > -0.3),
};
// 작은 카드의 무늬는 7x7 도트로 직접 찍는다
const SUIT_DOTS = { spade: [8, 28, 62, 127, 107, 8, 28], heart: [54, 127, 127, 62, 28, 8, 0], diamond: [8, 28, 62, 127, 62, 28, 8], club: [28, 28, 107, 127, 107, 8, 28] };
const suitDot = (kind, x, y, cx, cy, r) => Math.abs(x - cx) <= r && Math.abs(y - cy) <= r && SUIT_SHAPE[kind]((x - cx) / (r + 0.3), (y - cy) / (r + 0.3));
// 무늬가 그려진 카드 한 장. w, h 는 도트
const suitCard = (kind, w, h) => bake(w, h, (x, y) => {
  const ex = Math.min(x, w - 1 - x), ey = Math.min(y, h - 1 - y); if (ex + ey < 2) return null; if (ex === 0 || ey === 0) return '#3a1a30';
  const cx = (w - 1) / 2, cy = (h - 1) / 2, big = w > 20;
  if (!kind) return ex < 3 || ey < 3 ? '#fffaf2' : (x + y) % 6 === 0 || (x - y + 60) % 6 === 0 ? '#ffd8e6' : '#e2528e'; // 뒷면
  if (big ? suitDot(kind, x, y, cx, cy, 9) : (SUIT_DOTS[kind][y - cy + 3] >> (x - cx + 3)) & 1 && Math.abs(x - cx) < 4) return SUIT_INK[kind];
  if (big && (suitDot(kind, x, y, 5, 6, 2) || suitDot(kind, w - 1 - x, h - 1 - y, 5, 6, 2))) return SUIT_INK[kind];
  return ex === 1 || ey === 1 ? '#ffd8e6' : '#fffaf2';
});
const nextSuit = (p) => { if (p.deck?.length) return p.deck[0]; const l = shuffled(SUITS); return (p.deck = l)[0]; }; // 네 장을 섞어 차례로 쓴다
const spot = (x, y) => ({ x, y, z: 0 });
// 무늬마다의 효과. 스킬 1은 카드가 닿은 자리에서, 궁극기는 몸 둘레에서 나온다
const boomAt = (p, x, y, r, mult, o = {}) => { FX.play('alice_fire', x, y, { dur: 0.8 }); FX.ring(x, y, r + 10, '#ff9a4a'); FX.light(x, y, 210, '#ff9a4a', 0.4, 0.6); FX.debris(x, y, ['#ff9a4a', '#ffd8a0', '#6a4c4c'], 12); Sound.slam(); return strike(p, { at: spot(x, y), r, mult, kb: 240, launch: 150, stop: 0.1, shake: 6, big: true, gain: 0, ...o }); };
const boltAt = (p, x, y, r, mult, o = {}) => { FX.play('alice_thunder', x, y); FX.ring(x, y, r, '#7fdcff', { dur: 0.3 }); FX.light(x, y, 230, '#dffbff', 0.3, 0.7); FX.flash = Math.max(FX.flash, 0.16); Sound.crackle(); Sound.slam(); return strike(p, { at: spot(x, y), r, mult, kb: 150, stun: 1.1, stop: 0.08, shake: 5, big: true, gain: 0, ...o }); };
/* 카드 병정. n 병정의 수, gap 병정 사이의 거리, up 카드에서 일어나는 데 걸리는 시간, go 돌격을 시작하는 시각, end 마지막으로 찌르는 시각, fast 달리는 속력, slow 상대를 밀고 갈 때의 속력 */
const SQUAD = { n: 5, gap: 27, up: 0.26, go: 0.42, end: 1.24, fast: 230, slow: 92, cell: [40, 50, 19, 47] };
const SQUAD_FACES = ['S', 'D', 'F', 'U', 'B'];
// 병정 한 명의 도트. face: 보이는 쪽, i: 달리는 그림 네 장과 서 있는 그림 한 장, (x, y): 두 발 사이에서 잰 자리
function soldierDot(kind, face, i, x, y) {
  const back = face === 'U' || face === 'B', flat = face === 'F' || face === 'B', run = i < 4, half = { S: 5, D: 6, F: 7, U: 6, B: 7 }[face], Y = y + (run && i & 1 ? 2 : 0), hx = { S: 2, D: 1, F: 0, U: -1, B: 0 }[face];
  const lean = run && !flat ? Math.round(Math.max(0, -Y - 9) * (face === 'S' ? 0.24 : 0.16)) : 0, X = x - lean; // 달릴 때는 앞으로 숙인다
  if (y >= -10) for (const q of [1, -1]) { // 다리: 앞쪽 다리를 먼저 본다
    const k = (y + 10) / 9, swing = run ? [5, 1, -5, -1][i] * q : q * 1.6, lift = run ? (flat ? [q > 0 ? 4 : 0, 2, q > 0 ? 0 : 4, 2][i] : [0, q > 0 ? 0 : 3, 0, q > 0 ? 3 : 0][i]) : 0, lx = flat ? q * 3.5 : q * 0.8 + swing * k, foot = -1 - lift; if (y > foot) continue;
    const boot = y > foot - 4, w = boot ? 2.1 : 1.6, toe = boot && y > foot - 2 && !flat ? 1.4 : 0; if (x - lx > -w - 0.2 && x - lx < w + toe) return boot ? (y === foot - 3 ? '#ffd98a' : x - lx < 0 ? '#5a2848' : '#3c1a34') : q > 0 || flat ? '#4a3448' : '#2e1e2e';
  }
  const Xh = X - hx, r = Math.hypot(Xh, (Y + 32) * 0.96); // 투구와 깃털
  if (r < 5.7 && Y < -26) {
    const cx = face === 'F' ? 0 : face === 'D' ? 2 : 4; if (!back && Y >= -32 && Y <= -31 && Xh > (flat ? -4 : face === 'D' ? -3 : 0)) return (face === 'F' ? Math.abs(Xh) === 2 : face === 'D' ? Xh === 0 || Xh === 4 : Xh === 3) ? '#ffc2da' : '#160a14'; // 눈구멍과 눈빛
    if (!back && Y > -31 && Math.abs(Xh - cx) < 0.6) return '#8a6a86'; if (Y === -35 && r < 5.2) return '#ffd98a'; return Xh + (Y + 32) * 0.7 < -3.4 ? '#8a6a86' : Xh > 2.6 ? '#2a1a2a' : '#4c3650';
  }
  { const t = (-37 - Y) / 6, bx = flat ? 0 : back && face !== 'U' ? 0 : -t * t * 5 - 1, w = flat ? 2.6 - t * 0.8 : 3 - t * 0.9; if (Y <= -37 && Y >= -43 && Math.abs(Xh - bx) < w) return Xh - bx < -0.4 ? '#ff90be' : '#c43a76'; if (!flat && Xh < -4 && Xh > -9 && Y > -41 + (-4 - Xh) * 0.5 && Y < -35 + (-4 - Xh) * 1.5) return Xh < -6 ? '#c43a76' : '#e2528e'; }
  if (Y > -28 && Y <= -9 && Math.abs(X) <= half) { // 몸통은 카드 한 장
    const ex = half - Math.abs(X), ey = Math.min(Y + 27, -9 - Y); if (ex + ey < 1) return null; if (!flat && X <= -half + 1) return X === -half ? '#8c5a76' : '#d9a8be'; if (!ex || !ey) return '#ffe6ee';
    if (back) return ex < 2 || ey < 2 ? '#fff6f0' : (X + Y + 60) % 4 === 0 || (X - Y + 60) % 4 === 0 ? '#ffc2da' : '#c43a76';
    const mid = lean && Math.round(9 * (face === 'S' ? 0.24 : 0.16)), u = Math.round((x - mid - (flat ? 0 : 1)) * { S: 1.4, D: 1.15, F: 1 }[face]), v = Y + 18; if (Math.abs(u) < 4 && Math.abs(v) < 4 && (SUIT_DOTS[kind][v + 3] >> (u + 3)) & 1) return SUIT_INK[kind];
    return Y > -14 || X > half - 2 ? '#f3dfe4' : '#fffaf2';
  }
  return null;
}
function callSquad(p) {
  const { n, gap, up, go, end, fast, slow, cell: [W, H, AX, AY] } = SQUAD, v = { ...p.look }, o = p.ahead(34), side = { x: -v.y, y: v.x }, next = new Map(); let far = 0, held = 0, step = 0;
  const men = Array.from({ length: n }, (_, i) => { const l = i - (n - 1) / 2, m = new Actor(o.x + side.x * l * gap - v.x * Math.abs(l) * 11, o.y + side.y * l * gap - v.y * Math.abs(l) * 11); return Object.assign(m, { at: Math.abs(l) * 0.05, suit: SUITS[i % 4], ok: Arena.edge(m.x, m.y) > 3 && !Arena.touch(p, m.x, m.y, Arena.floor(m.x, m.y) + STAIR, 4), i }); });
  const puff = (m, big) => { if (!m.ok) return; m.ok = false; FX.play(big ? 'alice_burst' : 'alice_poof', m.x, m.y, { layer: new Actor(m.x, m.y), up: big ? -6 : 0, dur: big ? 0.5 : 0.4 }); for (let i = 0; i < 5; i++) FX.parts.push({ x: m.x, y: m.y, z: fuzz(14, 34), vx: fuzz(-70, 70), vy: fuzz(-50, 50), vz: fuzz(60, 190), g: 420, life: fuzz(0.5, 0.9), t: 0, color: some(['#fffaf2', '#ff90be', SUIT_INK[m.suit]]), size: some([2, 3, 4]) }); };
  FX.play('alice_circle', o.x, o.y, { layer: 'ground', dur: 0.7, fade: 0.12 }); FX.light(o.x, o.y, 190, '#ffd8e6', 0.5, 0.45); Sound.card(); Sound.sparkle();
  const zone = lay(p, { x: o.x, y: o.y, r: 1, life: end, wait: 99,
    each: (q, dt) => {
      if (q.t < go) return; const row = held > World.time ? slow : fast, sp = row * Math.min(1, (q.t - go) / 0.12); far += sp * dt;
      if ((step -= dt) <= 0) { step = 0.13; Sound.tone('square', 120, 90, 0.05, 0.12); for (const m of men) if (m.ok && m.i % 2 === 0) FX.dust(m.x, m.y, 1); }
      for (const m of men) { if (!m.ok) continue; m.x += v.x * sp * dt; m.y += v.y * sp * dt; if (Arena.edge(m.x, m.y) < 4 || Arena.touch(p, m.x, m.y, Arena.floor(m.x, m.y) + STAIR, 5)) puff(m); } // 바닥이 끝나거나 벽에 막히면 카드로 흩어진다
      for (const f of World.targets) {
        if (f === p || !f.exposed || f.z > 20 || !men.some((m) => m.ok && Math.hypot(f.x - m.x - v.x * 12, f.y - m.y - v.y * 12) < 15 + f.r && Math.abs((f.base || 0) - Arena.floor(m.x, m.y)) < 30)) continue;
        if ((next.get(f) ?? 0) <= World.time) { const first = !next.has(f); next.set(f, World.time + 0.24); if (!strike(p, { only: [f], dir: v, mult: first ? 0.9 : 0.35, kb: slow, stun: 0.34, soft: !first, stop: first ? 0.05 : 0, shake: first ? 3 : 1, gain: 0 }).length) { next.set(f, World.time + 9); continue; } }
        if (next.get(f) < World.time + 1 && ['hurt', 'free'].includes(f.state)) { held = World.time + 0.1; f.vx = v.x * slow; f.vy = v.y * slow; } // 창끝에 걸린 상대를 밀고 간다
      }
    },
    end: () => { // 마지막으로 함께 찌르고 카드로 흩어진다
      const done = []; Sound.swing(3); Sound.slam(); Sound.card(); for (const m of men) if (m.ok) { FX.light(m.x, m.y, 110, '#ffd8e6', 0.25, 0.4); done.push(...strike(p, { at: { x: m.x + v.x * 16, y: m.y + v.y * 16, z: 0 }, r: 24, dir: v, skip: done, mult: 1.6, kb: 215, launch: 140, stop: 0.09, shake: 7, big: true, near: 50, gain: 0 })); puff(m, true); }
    } });
  const on = () => World.zones.includes(zone);
  FX.brush('ground', end, (g, t) => { if (!on()) return false; for (const m of men) if (m.ok && t > m.at) { const c = Cam.project(m.x, m.y), k = Math.min(1, (t - m.at) / up); g.globalAlpha = 0.34; dotPath(g, [[c.x - 7 * k, c.y, 2], [c.x, c.y, 6 * k + 1], [c.x + 7 * k, c.y, 2]], '#1a0814'); g.globalAlpha = 1; } });
  for (const m of men) FX.brush(m, end, (g, t) => {
    if (!on()) { puff(m); return false; } if (!m.ok || t < m.at) return; m.cover = Arena.covers(m.x, m.y, 40);
    const d = dirOf(Cam.toView(v)), row = SQUAD_FACES.indexOf(d.face), rise = clamp((t - m.at) / up, 0, 1), h = Math.round(H * easeOut(rise)), run = t > go, i = run ? ((t * 15 + m.i) | 0) % 4 : 4, c = Cam.project(m.x, m.y, rise < 1 ? 0 : run ? 0 : Math.max(0, Math.sin((t - m.at - up) / 0.12 * Math.PI)) * 3), x = snap(c.x), y = snap(c.y);
    const low = easeOut(clamp((t - go + 0.12) / 0.14, 0, 1)), jab = t > end - 0.09 ? 10 : 0, spear = () => { // 창: 세워 들고 있다가 앞으로 겨눈다
      if (rise < 0.6) return; const hand = [m.x + side.x * 8 + v.x * 3, m.y + side.y * 8 + v.y * 3, 18], tip = (r, z) => { const q = Cam.project(hand[0] + v.x * (r * low + jab), hand[1] + v.y * (r * low + jab), 0), z0 = hand[2]; return { x: q.x, y: q.y - (z0 + z * (1 - low)) * Cam.cp * q.k }; }, a = tip(-12, -13), b = tip(27, 30);
      dotPath(g, [[a.x, a.y, 2], [b.x, b.y, 2]], '#3a1a30', 2); dotPath(g, [[a.x, a.y, 2], [b.x, b.y, 2]], '#ffd98a'); const s = Art.fx.alice_tips[m.suit]; g.drawImage(s, Math.round(b.x) - 5, Math.round(b.y) - 5); const e = tip(3, 2); g.fillStyle = '#3a1a30'; g.fillRect(Math.round(e.x) - 3, Math.round(e.y) - 3, 6, 6); g.fillStyle = '#8a6a86'; g.fillRect(Math.round(e.x) - 2, Math.round(e.y) - 2, 4, 4); g.fillStyle = '#ffc2da'; g.fillRect(Math.round(e.x) - 2, Math.round(e.y) - 2, 2, 2);
    }, far = Cam.toView(side).y < -0.1 || Cam.toView(v).y < -0.5;
    if (far) spear(); g.save(); g.translate(x, y); if (d.dir < 0) g.scale(-1, 1); if (h > 0) g.drawImage(Art.fx.alice_squad[m.suit], i * W, row * H, W, h, -AX, -AY + (rise < 1 ? H - h : 0) - (rise < 1 ? H - AY : 0), W, h); g.restore(); if (!far) spear();
    if (rise < 1) { const k = Math.round(11 * (1 - rise * 0.4)); g.fillStyle = '#ffffff'; g.fillRect(Math.round(x) - k, Math.round(y) - 1, k * 2, 2); } // 카드에서 솟는 빛
  });
}
const healUp = (p, n) => { p.heal(n); Sound.just(); for (let i = 0; i < 4; i++) FX.after(i * 0.07, () => FX.play('alice_heart', p.x + rand(-20, 20), p.y + rand(-8, 8), { up: 20 + i * 9 })); };
castKit({
  id: 'alice', name: 'Alice', job: '마술사 · 마법 카드', about: '머리 위에 다음에 뽑을 카드가 보입니다. 무늬에 따라 꿰뚫고, 회복하고, 터지고, 번개가 칩니다.',
  edge: '#b07a92', ghost: '#e2528e', glow: '#ff90be', sparks: ALICE_COLORS, cadence: [3.6, 5.4], hit: 'alice_pop',
  names: { attack: '카드', skill1: '카드 뽑기', skill2: '바꿔치기', skill3: '카드 병정', ult: '운명의 세 장', dodge: '회피' },
  shout: '자, 운명을|뽑아 볼까?', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#2a0620', '#f03a98', '#ffa2d0', '#ffd98a'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '머리 위에 보이는 카드를 던집니다. 스페이드는 꿰뚫고, 하트는 체력을 채우고, 다이아는 폭발하고, 클로버는 번개를 부릅니다.',
    skill2: '카드를 던지고 그 자리로 순간 이동합니다. 카드가 벼랑 밖으로 나가면 함께 떨어집니다. 원래 있던 자리에는 곧 터지는 가짜 카드가 남습니다.',
    skill3: '바닥의 카드에서 창을 든 병정 다섯이 일어나 돌격합니다. 부딪친 상대를 밀고 가다가 마지막에 찔러 날립니다. 뛰어넘을 수 있습니다.',
    ult: '커다란 카드 세 장을 뽑아 나온 무늬의 효과를 모두 일으킵니다. 세 장이 같으면 대박이 터집니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['8 → 8 → 6 × 2 → 6 × 5', '공중 6 × 3'],
    skill1: ['무늬마다 다름', '♠ 10 × 3', '♥ 12, 체력 24 회복', '♦ 3 + 폭발 23', '♣ 3 + 번개 17'],
    skill2: ['30', '카드 8', '가짜 카드 폭발 22'],
    skill3: ['32 안팎', '부딪칠 때 9', '밀고 가는 동안 3.5씩', '마지막 찌르기 16'],
    ult: ['무늬마다 다름', '♠ 20', '♥ 15, 체력 28 회복', '♦ 27', '♣ 21', '세 장이 같으면 ×1.7'],
  },
  skills: { skill1: { mp: 18, cd: 3.5 }, skill2: { mp: 25, cd: 7 }, skill3: { mp: 25, cd: 7 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 180, w: 13 }, skill1: { x0: 0, x1: 180, w: 20 }, skill2: { x0: 0, x1: 170, w: 14 }, skill3: { x0: 20, x1: 200, w: 62 }, ult: { r: 130 } },
  range: 110,
  ai: [['ult', 0, 120, 0.1, 0.65], ['skill2', 0, 70, 0.07, 0.35], ['skill3', 40, 180, 0.07, 0.42, 50], ['skill1', 30, 165, 0.1, 0.5, 18], ['attack', 20, 170, 0.3, 0.44, 16]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill1', 'skill2'],
  demo: { skill1: ['skill1'] }, gap: { skill1: 90, skill2: 90 },
  art() {
    this.cards = Object.fromEntries([...SUITS, ''].map((k) => [k, { small: suitCard(k, 11, 15), big: suitCard(k, 29, 41) }]));
    const dots = (k) => suitCard(k, 15, 21).getContext('2d').getImageData(0, 0, 15, 21).data, back = dots('');
    const spin = (k) => { const front = k ? dots(k) : back; return Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * TAU, w = Math.cos(t), c = Math.cos(t * 0.5 + 0.5), s = Math.sin(t * 0.5 + 0.5), d = w < 0 ? back : front; return bake(27, 27, (x, y) => { const X = x - 13, Y = y - 13, u = Math.round((X * c + Y * s) / Math.max(0.16, Math.abs(w)) + 7), v = Math.round(-X * s + Y * c + 10), q = (v * 15 + u) * 4; return u < 0 || v < 0 || u > 14 || v > 20 || d[q + 3] < 128 ? null : '#' + [d[q], d[q + 1], d[q + 2]].map((n) => n.toString(16).padStart(2, '0')).join(''); }); }); }; // 빙글빙글 날아가는 카드
    const [W, H, AX, AY] = SQUAD.cell; Art.fx.alice_squad = Object.fromEntries(SUITS.map((k) => [k, outlined(bake(W * 5, H * 5, (x, y) => soldierDot(k, SQUAD_FACES[(y / H) | 0], (x / W) | 0, (x % W) - AX, (y % H) - AY + 1)), '#3a1a30')])); // 병정: 가로로 달리는 네 장과 서 있는 한 장, 세로로 보이는 쪽
    Art.fx.alice_tips = Object.fromEntries(SUITS.map((k) => [k, outlined(bake(11, 11, (x, y) => (Math.abs(x - 5) < 4 && Math.abs(y - 5) < 4 && (SUIT_DOTS[k][y - 2] >> (x - 2)) & 1 ? (y < 5 ? '#ffffff' : '#ffc2da') : null)), '#3a1a30')])); // 창끝
    for (const k of [...SUITS, '']) Art.fx['alice_' + (k ? 'of_' + k : 'joker')] = { faces: { S: spin(k) }, dur: 0.36 };
  },
  born: nextSuit, // 나올 때부터 다음 카드가 정해져 있다
  over(g, p, x, y) { if (p.state === 'out' || (p.name === 'ult' && p.act)) return; const c = this.cards[p.deck?.[0]]?.small; if (c) g.drawImage(c, x + (p.mine ? 9 : 22), y - 13 + Math.round(Math.sin(World.time * 3) * 1)); },
  actions: {
    atk1: { dur: 0.32, chain: 0.19, free: 0.24, ...beat('basic', 0.08, 0.32, 'throw'), cues: [[0.07, (p) => { Sound.card(); card(p, 0); }]] },
    atk2: { dur: 0.32, chain: 0.19, free: 0.24, ...beat('skill1', 0.08, 0.32, 'throw', { cut: [3, 3, 4, 5, 6, 7] }), cues: [[0.07, (p) => { Sound.card(); card(p, 0, { side: 4 }); }]] },
    atk3: { dur: 0.38, chain: 0.25, free: 0.3, ...beat('basic', 0.09, 0.38, 'throw'), cues: [[0.08, (p) => { Sound.card(); card(p, -7, {}, { mult: 0.6 }); card(p, 7, {}, { mult: 0.6 }); }]] },
    // 한 바퀴 돌며 다섯 장을 펼쳐 던진다
    atk4: { dur: 0.64, chain: 0.5, free: 0.5, ...beat('ult', 0.22, 0.64, 'throw', { cut: [1, 2, 4, 5, 6, 7] }), cues: [[0.04, () => Sound.sparkle()], [0.24, (p) => { p.push(150); Sound.card(); Sound.swing(2); FX.play('alice_pop', p.ahead(18).x, p.ahead(18).y, { up: 4 }); for (const d of [-24, -12, 0, 12, 24]) card(p, d, {}, { mult: 0.62, kb: 190, launch: 110, big: true, stop: 0.04, gain: 2 }); }]] },
    airAtk: { dur: 0.42, chain: 0.42, free: 0.42, ...beat('skill1', 0.1, 0.42, 'throw', { cut: [3, 3, 4, 5, 6, 6] }), cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); }], [0.1, (p) => { Sound.card(); for (const d of [-16, 0, 16]) card(p, d, { life: 0.36 }, { mult: 0.6 }); }]] },
    dodge: SLIP,

    // 카드 뽑기: 무늬마다 다른 일이 일어난다
    skill1: {
      dur: 0.56, chain: 0.38, free: 0.42, ...beat('skill1', 0.18, 0.56, 'throw', { cut: [0, 3, 4, 5, 6, 7] }),
      cues: [[0, (p) => { const kind = nextSuit(p); p.deck.shift(); nextSuit(p); p.drawn = kind; Sound.sparkle(); const c = p.kit.cards[kind].big; FX.brush('over', 0.42, (g, t, k) => { const q = Cam.project(p.x, p.y, p.z), up = 84 + easeOut(k) * 10; if (k > 0.8 && ((t * 50) | 0) & 1) return; const w = Math.max(1, Math.round(c.width * Math.abs(Math.cos(Math.min(1, k * 2.4) * Math.PI * 1)))); g.drawImage(c, Math.round(q.x) - (w >> 1), Math.round(q.y - up) - (c.height >> 1), w, c.height); }); }],
        [0.18, (p) => {
          const kind = p.drawn, face = { fx: 'alice_of_' + kind }; Sound.card(); Sound.swing(3); p.push(-60);
          if (kind === 'spade') for (let i = 0; i < 3; i++) FX.after(i * 0.07, () => { Sound.card(); card(p, (i - 1) * 4, { ...face, speed: 620, life: 0.42, pierce: true, r: 11, trail: ['#3a2a4e', '#8b78e8', '#ffffff'] }, { mult: 1, kb: 150, launch: i === 2 ? 120 : 0, gain: 0 }); });
          else if (kind === 'heart') card(p, 0, { ...face, speed: 360, life: 0.5, r: 12, trail: ['#ff6a8a', '#ffd8e6'], end: (s, hit) => { FX.play('alice_heart', s.x, s.y, { up: 14 }); healUp(p, hit ? 24 : 10); } }, { mult: 1.2, kb: 240, launch: 120, gain: 0 });
          else if (kind === 'diamond') card(p, 0, { ...face, speed: 360, life: 0.42, r: 12, trail: ['#ff9a4a', '#ffd8a0'], end: (s) => boomAt(p, s.x, s.y, 50, 2.3, { near: 70 }) }, { mult: 0.3, kb: 10, gain: 0 });
          else card(p, 0, { ...face, speed: 400, life: 0.3, r: 12, trail: ['#7fdcff', '#dffbff'], end: (s) => { const { x, y } = s; FX.ring(x, y, 40, '#7fdcff', { dur: 0.26, r0: 44, w: 3 }); FX.after(0.22, () => { if (!p.dead) boltAt(p, x, y, 44, 1.7, { near: 64 }); }); } }, { mult: 0.3, kb: 0, stun: 0.34, gain: 0 });
        }]],
    },
    // 바꿔치기: 던진 카드가 있는 자리로 옮겨 가고, 있던 자리에는 터지는 가짜가 남는다
    skill2: {
      goes: 177, dur: 0.74, chain: 0.56, free: 0.6, ...beat('skill2', 0.12, 0.74, 'throw', { cut: [1, 1, 2, 4, 5, 7] }),
      cues: [[0.1, (p) => {
        Sound.card(); const old = { x: p.x, y: p.y }, act = p.act;
        card(p, 0, { fx: 'alice_joker', speed: 480, life: 0.34, r: 12, end: (s, hit) => {
          if (p.act !== act) return; const to = { x: s.x + (hit ? s.v.x * 26 : 0), y: s.y + (hit ? s.v.y * 26 : 0) }; if (hit) Arena.keepIn(to, 6);
          FX.play('alice_poof', p.x, p.y); p.x = to.x; p.y = to.y; p.vx = p.vy = 0; p.safe = 0.4; p.calm = World.time + 0.5; FX.play('alice_poof', p.x, p.y); Sound.just(); if (hit) p.turnTo({ x: -s.v.x, y: -s.v.y });
          const c = p.kit.cards[''].big, doll = new Actor(old.x, old.y); let gone = false; // 가짜 카드가 빙글 돌다가 터진다
          FX.brush('over', 0.62, (g, t, k) => { if (gone) return false; const q = Cam.project(doll.x, doll.y), w = Math.max(1, Math.round(c.width * Math.abs(Math.cos(t * 13)))), y = Math.round(q.y - 48 - Math.sin(k * Math.PI) * 6); if (k > 0.6 && ((t * 24) | 0) & 1) { g.fillStyle = '#ffffff'; g.fillRect(Math.round(q.x) - (w >> 1), y, w, c.height); } else g.drawImage(c, Math.round(q.x) - (w >> 1), y, w, c.height); });
          FX.after(0.6, () => { gone = true; if (p.dead) return; Sound.card(); FX.play('alice_burst', doll.x, doll.y, { up: -4 }); FX.ring(doll.x, doll.y, 64, '#ff90be'); FX.light(doll.x, doll.y, 200, '#ffd8e6', 0.4, 0.5); Sound.slam(); strike(p, { at: spot(doll.x, doll.y), r: 52, mult: 2.2, kb: 240, launch: 160, stop: 0.1, shake: 6, big: true, gain: 0, near: 70 }); });
        } }, { mult: 0.8, kb: 0, stun: 0.5, gain: 0 });
      }]],
    },
    // 카드 병정: 바닥에 놓은 카드에서 병정들이 일어나 창을 겨누고 돌격한다
    skill3: {
      leap: [0.62, 200], dur: 0.74, chain: 0.5, free: 0.54, seq: [[0, 0.08, 'skill3', 0, 1], [0.08, 0.16, 'skill3', 2, 2], [0.16, 0.36, 'skill3', 3, 4], [0.36, 0.46, 'skill3', 5, 5], [0.46, 0.66, 'skill3', 6, 6], [0.66, 0.74, 'skill3', 7, 7]], sway: [[0, 0, 0, 0, 0], [0.12, 2, 4, 0, 0], [0.34, 2, 4, 0, 0], [0.5, 8, 1, 0, 4], [0.74, 0, 0, 0, 0]],
      cues: [[0, () => Sound.card()], [0.18, (p) => callSquad(p)], [0.5, () => { for (const [i, h] of [660, 880, 990].entries()) FX.after(i * 0.07, () => Sound.tone('square', h, h, 0.09, 0.07)); }]],
    },

    /* 궁극기 운명의 세 장: 머리 위에서 카드 세 장이 돌다가 하나씩 멈추고, 나온 무늬의 효과가 차례로 일어난다 */
    ult: {
      dur: 2.9, chain: 2.66, free: 2.7, safe: true, seq: [[0, 0.3, 'ult', 0, 2], [0.3, 1.4, 'ult', 3, 3], [1.4, 1.6, 'ult', 2, 2], [1.6, 2.5, 'ult', 4, 5, 0, 3], [2.5, 2.9, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.26, 0, 5, 0, 0], [0.5, -3, 0, 2, 0], [0.92, -3, 0, 7, 0], [1.34, -3, 0, 2, 0], [1.54, -5, 5, 0, -2], [1.62, 4, 0, 4, 2], [2.5, 0, 0, 0, 0]],
      cues: [[0, (p) => {
        FX.darken(2.2); Sound.dark(); Sound.sparkle(); FX.text('FATE DRAW', p.x, p.y, -60, '#ffd8e6', 2, 1.4); FX.light(p.x, p.y, 240, '#ff90be', 2, 0.5); FX.play('alice_circle', p.x, p.y + 1, { layer: 'ground', loop: true, dur: 2.5, fade: 0.2 });
        const luck = rand() < 0.16 ? pick(SUITS) : null; p.fate = [0, 1, 2].map(() => luck || pick(SUITS)); const stops = [0.62, 0.95, 1.28], act = p.act, kit = p.kit, fate = p.fate;
        FX.brush('over', 2.5, (g, t) => { // 도는 카드 세 장
          if (p.act !== act) return false; const c = Cam.project(p.x, p.y, 0), rise = easeOut(Math.min(1, t / 0.3)), out = clamp((t - 2.2) / 0.3, 0, 1);
          for (let i = 0; i < 3; i++) {
            const done = t > stops[i], spin = done ? 1 : Math.cos(t * 26 + i), kind = done ? fate[i] : spin < 0 ? '' : SUITS[((t * 9 + i) | 0) % 4], img = kit.cards[kind].big, w = Math.max(1, Math.round(img.width * Math.abs(spin))), pop = done ? Math.max(0, 1 - (t - stops[i]) / 0.14) : 0, x = Math.round(c.x + (i - 1) * 38 * rise), y = Math.round(c.y - 66 - 44 * rise - pop * 8 + Math.sin(t * 4 + i) * 2);
            if (out && ((t * 50) | 0) & 1) continue; if (done && t < stops[i] + 0.07) { g.fillStyle = '#ffffff'; g.fillRect(x - (w >> 1) - 1, y - (img.height >> 1) - 1, w + 2, img.height + 2); } else g.drawImage(img, x - (w >> 1), y - (img.height >> 1), w, img.height);
          }
        });
      }],
      ...[0.62, 0.95, 1.28].map((t, i) => [t, (p) => { Sound.card(); Sound.tone('triangle', 900 + i * 260, 920 + i * 260, 0.4, 0.22); p.jolt(3); }]),
      [1.44, (p) => { if (p.fate.every((k) => k === p.fate[0])) { p.jackpot = true; FX.text('JACKPOT', p.x, p.y, 40, COLOR.gold, 3, 1.4); Sound.win(); for (const k of [-90, 0, 90]) FX.play('alice_confetti', p.x + k, p.y + 10, { dur: 1.5 }); } else p.jackpot = false; }],
      ...[0, 1, 2].map((i) => [1.6 + i * 0.28, (p) => {
        const kind = p.fate[i], k = p.jackpot ? 1.7 : 1, all = (spec) => strike(p, { r: 132, stop: 0.07, shake: 7, big: true, gain: 0, ...spec, mult: spec.mult * k, ...(i === 2 && { kb: 270, launch: 170 }) }); FX.flash = 0.2; p.jolt(7);
        if (kind === 'spade') { Sound.card(); Sound.swing(3); Sound.flash(); for (let j = 0; j < 18; j++) shoot(p, tilted(p.look, j * 20 + i * 7), { fx: 'alice_of_spade', speed: 480, life: 0.44, r: 10, up: 23, ahead: 10, pierce: true, trail: ['#3a2a4e', '#8b78e8', '#ffffff'], spec: { mult: 0.3, kb: 40, soft: true, gain: 0 } }); all({ mult: 2, kb: 120, stun: 0.5 }); }
        else if (kind === 'heart') { healUp(p, 28 * k); FX.ring(p.x, p.y, 140, '#ff6a8a', { dur: 0.5, w: 9 }); ringOut(p, 8, 70, (x, y, v) => FX.play('alice_heart', x, y, { up: 10, layer: layerAt(v) })); all({ mult: 1.5, kb: 210, launch: 80 }); }
        else if (kind === 'diamond') { ringOut(p, 5, 78, (x, y, v, j) => FX.after(j * 0.04, () => { FX.play('alice_fire', x, y, { layer: layerAt(v) }); FX.light(x, y, 170, '#ff9a4a', 0.4, 0.6); }), i * 0.3); FX.ring(p.x, p.y, 146, '#ff9a4a', { dur: 0.45, w: 9 }); Sound.slam(); all({ mult: 2.7, kb: 190, launch: 170 }); }
        else { ringOut(p, 4, 88, (x, y, v, j) => FX.after(j * 0.05, () => { FX.play('alice_thunder', x, y, { layer: layerAt(v) }); FX.light(x, y, 190, '#dffbff', 0.25, 0.6); }), i * 0.4); FX.ring(p.x, p.y, 140, '#7fdcff', { dur: 0.3, w: 7 }); Sound.crackle(); Sound.slam(); all({ mult: 2.1, kb: 0, stun: 1 }); }
      }])],
    },
  },
});
