'use strict';
// Frost: 냉기를 쌓아 상대를 얼음덩이로 만들고, 바닥을 얼리고 얼음 결정으로 공격을 막는다. 기술 이름과 수치는 임시다.

const FROST_COLORS = ['#d4f2ff', '#88d0ff', '#ffffff', '#3c94e4'];
// 얼음 가시 하나가 바닥에서 솟는다. hold: 솟은 채로 버티는 시간
function spike(x, y, layer, { dir = 1, hold = 0 } = {}) {
  const l = Art.fx.frost_spike.faces.S, up = l.slice(0, 8), down = l.slice(8), n = Math.round(hold * 24);
  FX.light(x, y, 90, '#88d0ff', 0.2, 0.35); return FX.sprite([...up, ...Array(n).fill(l[7]), ...down], x, y, { dir, dur: (l.length + n) / 24, layer });
}
// 바닥에 낀 얼음. spots: [x, y, 크기, 시작 시각] 목록
const iceFloor = (spots, dur) => FX.brush('ground', dur, (g, t) => {
  for (const [x, y, big, at] of spots) { const q = t - at, left = dur - t; if (q < 0) continue; const c = Cam.project(x, y), img = Art.ice[q < 0.06 || left < 0.15 ? 0 : q < 0.12 || left < 0.3 ? 1 : 2 + big]; g.drawImage(img, Math.round(c.x) - (img.width >> 1), Math.round(c.y) - (img.height >> 1)); if (Math.sin(t * 3 + x) > 0.97) { g.fillStyle = '#ffffff'; g.fillRect(Math.round(c.x) + ((x * 7) | 0) % 9, Math.round(c.y) - 2, 3, 1); g.fillRect(Math.round(c.x) + ((x * 7) | 0) % 9 + 1, Math.round(c.y) - 3, 1, 3); } }
});
// 얼음 위에서는 Frost는 빨라지고 상대는 느려진다
const slippery = (p, f, near) => { if (f === p) p.slick = 0.15; else if (f.kit && near) f.chill = Math.max(f.chill, 0.15); };
const SKATE = 0.96; // 미끄러지다가 돌기 시작하는 시각
// 제자리에서 도는 칼이 그리는 고리. 앞쪽 절반은 몸 앞에, 뒤쪽 절반은 몸 뒤에 그린다
function twirl(p, dur = 0.42, R = 54) {
  const a0 = Math.atan2(Cam.toView(p.look).y, Cam.toView(p.look).x) - 1.6, half = (front) => (g, t) => {
    const c = Cam.project(p.x, p.y, p.z), k = t / dur, head = a0 + easeOut(Math.min(1, k * 1.15)) * 10.5, span = 3.9 * Math.min(1, k * 4) * (1 - Math.max(0, k - 0.55) / 0.45), r = R * (0.75 + 0.25 * easeOut(k)); if (span < 0.1) return;
    for (const [col, w, lag] of [['#3c94e4', 11, 0], ['#88d0ff', 7, 0.05], ['#ffffff', 3.4, 0.1]]) { let pts = []; for (let i = 0; i <= 34; i++) { const s = i / 34, a = head - lag - s * span, y = Math.sin(a); if (y >= 0 !== front) { if (pts.length > 1) dotPath(g, pts, col); pts = []; continue; } pts.push([c.x + Math.cos(a) * r, c.y - 20 + y * r * 0.5, w * (1 - s) ** 0.8]); } if (pts.length > 1) dotPath(g, pts, col); }
  };
  FX.brush('over', dur, half(true)); FX.brush('under', dur, half(false));
}
/* 서리 수호의 얼음 결정. n: 결정의 수, life: 도는 시간 */
const WARD = { n: 3, life: 5 }, GEMS = {}, ZERO = 155; // ZERO: 절대영도가 퍼지는 거리
function gemArt(turn, spin) { // 여섯 모난 기둥 꼴. turn: 뾰족한 끝이 가리키는 쪽(0~31), spin: 제자리에서 돈 정도(0~5)
  return GEMS[turn + ':' + spin] ||= (() => {
    const R = 14, n = R * 2 + 1, [c, g] = makeCanvas(n, n), a = (turn / 32) * TAU, ca = Math.cos(a), sa = Math.sin(a), W = 4.6, wide = (u) => (u > 2 ? W * (1 - (u - 2) / 11) : u < -4 ? W * (1 + (u + 4) / 6.5) : W);
    const tone = (x, y) => { // 그 점의 색. 결정 밖이면 null
      const u = x * ca + y * sa, v = y * ca - x * sa, w = wide(u); if (w < 0.4 || Math.abs(v) > w) return null; const at = (Math.asin(clamp(v / w, -1, 1)) * 180) / Math.PI - spin * 10, k = Math.floor(at / 60), side = (((k * 60 + 30 + spin * 10 + (ca < -0.01 ? 45 : -45) * (ca < -0.01 ? 1 : -1)) * Math.PI) / 180), b = Math.cos(side) + (u > 2 ? 0.16 : u < -4 ? -0.22 : 0), q = at - k * 60;
      return (q < 9 && w > 2) ? '#f4fdff' : b > 0.86 ? '#dff6ff' : b > 0.5 ? '#a8e2fb' : b > 0.1 ? '#6bb9ee' : '#3a82d0';
    };
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = tone(x, y) || ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => tone(x + i, y + j)) ? '#14305e' : null); if (q) { g.fillStyle = q; g.fillRect(x + R, y + R, 1, 1); } }
    return c;
  })();
}
const gemHalo = () => (GEMS.halo ||= (() => { const s = silhouette(gemArt(24, 0), '#88d0ff'), [c, g] = makeCanvas(41, 41); for (const [r, a] of [[5, 0.05], [3, 0.07], [1.6, 0.1]]) { g.globalAlpha = a; for (let i = 0; i < 12; i++) g.drawImage(s, 6 + Math.round(Math.cos((i / 12) * TAU) * r), 6 + Math.round(Math.sin((i / 12) * TAU) * r)); } return c; })()); // 결정을 감싸는 빛
const putGem = (g, x, y, turn, spin, glow = true) => { x = Math.round(x); y = Math.round(y); if (glow) g.drawImage(gemHalo(), x - 20, y - 20); g.drawImage(gemArt(((turn % 32) + 32) % 32, ((spin % 6) + 6) % 6), x - 14, y - 14); };
// 둘레를 도는 결정 하나의 자리. x, y 는 화면, wx, wy 는 바닥
function gemAt(p, z, i) {
  const a = z.a + (i * TAU) / WARD.n, e = easeOut(Math.min(1, z.t / 0.28)), R = lerp(8, 33, e), wx = p.x + Math.cos(a) * R, wy = p.y + Math.sin(a) * R, c = Cam.raw(wx, wy, Arena.floor(p.x, p.y) + p.z + lerp(-12, 24, e) + Math.sin(z.t * 3 + i * 2) * 2);
  return { x: c.x, y: c.y, wx, wy, front: Cam.toView({ x: Math.cos(a), y: Math.sin(a) }).y >= 0 };
}
// 결정과, 이웃한 결정 사이에 낀 얇은 얼음막, 발밑의 눈꽃 무늬
function drawWard(p, z) {
  const on = () => World.zones.includes(z) && !p.dead, dim = () => (z.life - z.t < 0.9 && ((z.t * 16) | 0) & 1 ? 0.35 : 1);
  for (const front of [false, true]) FX.brush(front ? 'over' : p, WARD.life + 1.5, (g, t) => {
    if (!on()) return false; const at = z.gems.map((_, i) => gemAt(p, z, i)), hit = z.t < z.calm ? 1 : 0;
    const mid = (at.reduce((q, c) => q + c.y, 0) * 2) / WARD.n, film = new Path2D(), shine = new Path2D(), rim = new Path2D();
    for (let i = 0; i < WARD.n; i++) {
      const a = at[i], b = at[(i + 1) % WARD.n]; if (!z.gems[i] || !z.gems[(i + 1) % WARD.n] || (a.y + b.y > mid) !== front) continue;
      const [l, r] = a.x < b.x ? [a, b] : [b, a], n = Math.round(r.x - l.x); for (let k = 0; k <= n; k++) { const x = Math.round(l.x) + k, y = Math.round(lerp(l.y, r.y, n ? k / n : 0)); ((((x + y - p.x) * 0.6 + t * 46) % 46 + 46) % 46 < 3 ? shine : film).rect(x, y - 9, 1, 19); rim.rect(x, y - 10, 1, 1); rim.rect(x, y + 10, 1, 1); }
    }
    for (const [path, color, alpha] of [[film, hit ? '#ffffff' : '#88d0ff', 0.2 + hit * 0.3], [shine, '#ffffff', 0.55], [rim, '#d4f2ff', 0.6]]) { g.globalAlpha = alpha * dim(); g.fillStyle = color; g.fill(path); } g.globalAlpha = 1;
    at.forEach((c, i) => { if (z.gems[i] && c.front === front && dim() === 1) putGem(g, c.x, c.y, 24, Math.floor(t * 9 + i)); });
  });
  FX.brush('ground', WARD.life + 1.5, (g, t) => {
    if (!on()) return false; const R = 34 * easeOut(Math.min(1, z.t / 0.28)), arm = new Path2D(), twig = new Path2D(), dots = (path, a0, r0, a1, r1) => { const o = Cam.project(p.x + Math.cos(a0) * r0, p.y + Math.sin(a0) * r0), e = Cam.project(p.x + Math.cos(a1) * r1, p.y + Math.sin(a1) * r1), n = Math.max(1, Math.round(Math.max(Math.abs(e.x - o.x), Math.abs(e.y - o.y)))); for (let k = 0; k <= n; k++) path.rect(Math.round(lerp(o.x, e.x, k / n)), Math.round(lerp(o.y, e.y, k / n)), 1, 1); }; g.globalAlpha = 0.55 * dim() * (p.z > 2 ? 0.4 : 1);
    for (let i = 0; i < 6; i++) { if (!z.gems[Math.floor((i * WARD.n) / 6)]) continue; const a = z.a + (i * TAU) / 6; dots(arm, a, 7, a, R); for (const r of [0.45, 0.72]) for (const s of [-1, 1]) dots(twig, a, R * r, a + s * 0.24, R * (r + 0.2)); } g.fillStyle = '#88d0ff'; g.fill(arm); g.fillStyle = '#d4f2ff'; g.fill(twig); g.globalAlpha = 1;
  });
}
// 날아가는 결정. pixelfx 의 얼음 빛줄기 끝에 결정을 얹는다
function drawShard(g) { Shot.prototype.draw.call(this, g); const c = Cam.project(this.x, this.y, this.z + this.lift), v = Cam.toView(this.v); putGem(g, c.x, c.y - this.up, Math.round((Math.atan2(v.y * Cam.sp, v.x) / TAU) * 32), Math.floor(this.t * 30), false); }
// 절대영도가 퍼질 자리를 바닥에 미리 그린다. 금이 그어지듯 테두리가 이어지고, 눈금이 안쪽으로 돈다
function coldRim(p, dur) {
  const o = { x: p.x, y: p.y }; FX.brush('ground', dur, (g, t) => {
    const on = Math.min(1, t / 0.24), N = 96, l = []; for (let i = 0; i <= N * on; i++) { const a = (i / N) * TAU, c = Cam.project(o.x + Math.cos(a) * ZERO, o.y + Math.sin(a) * ZERO); l.push([c.x, c.y, 2]); } if (l.length > 1) { dotPath(g, l, '#16457e', 2); dotPath(g, l, ((t * 14) | 0) & 1 ? '#d4f2ff' : '#88d0ff'); }
    for (let i = 0; i < 24 * on; i++) { const a = (i / 24) * TAU + t * 0.5, q = ZERO - 8 - 16 * ((t * 2.4 + i * 0.37) % 1), b = Cam.project(o.x + Math.cos(a) * q, o.y + Math.sin(a) * q), e = Cam.project(o.x + Math.cos(a) * (q - 9), o.y + Math.sin(a) * (q - 9)); dotLine(g, b.x, b.y, e.x, e.y, '#88d0ff', 1); }
  });
}
castKit({
  id: 'frost', name: 'Frost', job: '빙결 검사 · 얼음 검', about: '찌를 때마다 냉기가 쌓이고, 네 번 쌓이면 얼어붙습니다. 얼음덩이가 된 상대를 깨뜨리면 크게 아픕니다.',
  edge: '#6f8fc0', ghost: '#3c94e4', glow: '#88d0ff', sparks: FROST_COLORS, cadence: [3.5, 5.3],
  names: { attack: '얼음 검', skill1: '빙판 활주', skill2: '서릿길', skill3: '서리 수호', ult: '절대영도', dodge: '회피' },
  shout: '전부|얼어붙어라!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#04143a', '#2a8cff', '#9adcff', '#d8f6ff'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '얼음을 깔며 미끄러집니다. 이동 키로 방향을 틀 수 있고, 마지막에 회전하며 둘레를 벱니다. 다시 누르면 바로 회전합니다. 얼음길 위에서 Frost는 빨라지고 상대는 느려집니다.',
    skill2: '앞쪽으로 얼음 가시가 줄지어 솟습니다. 맞은 상대는 높이 뜨고 냉기가 쌓입니다.',
    skill3: '얼음 결정 셋이 5초 동안 몸을 돌며 공격을 대신 맞습니다. 센 공격에는 둘씩 깨집니다. 다시 누르면 남은 결정이 바라보는 쪽으로 날아갑니다.',
    ult: '둘레의 바닥을 넓게 얼립니다. 얼음이 퍼질 때 원 안에서 뛰어오르지 못한 상대는 모두 얼음덩이가 됩니다. 직접 깨뜨리면 크게 아프고 멀리 날아갑니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['8.5 → 8.8 → 6 + 8.5 → 13.5', '공중 12', '냉기 4개면 얼고, 깨뜨리면 +16'],
    skill1: ['22', '스치며 9', '회전 베기 13'],
    skill2: ['20', '가시 20'],
    skill3: ['20', '펼칠 때 6', '결정 3 × 2', '마지막 8', '얼음을 깨면 +16'],
    ult: ['68', '얼릴 때 12', '직접 깨뜨리면 +56'],
  },
  skills: { skill1: { mp: 20, cd: 6 }, skill2: { mp: 30, cd: 7 }, skill3: { mp: 30, cd: 15 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 74, w: 15 }, skill1: { x0: 0, x1: 190, w: 22 }, skill2: { x0: 0, x1: 210, w: 20 }, skill3: { r: 50 }, ult: { r: ZERO } },
  ai: [['ult', 0, 125, 0.12, 0.75], ['skill3', 0, 120, 0.06, 0.4], ['skill1', 60, 170, 0.07, 0.5, 20], ['skill2', 60, 195, 0.05, 0.6, 22], ['attack', 0, 68, 1, 0.44]],
  when: { skill3: 'guard' }, // 봇은 공격이 들어올 때도 쓴다
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill3'],
  demo: { ult: ['ult', 'atk4'] },
  // 냉기가 네 번 쌓이면 얼어붙는다. 녹은 지 얼마 안 된 상대에게는 쌓이지 않는다
  onHit(f, spec, p) { if (spec.cold && !(f.thaw > 0) && f.state !== 'frozen' && tag(f, 'cold', spec.cold, 4, 6, p) >= 4) { f.freeze(p, 1.2, 1.6); FX.text('FROZEN', f.x, f.y, 84, '#d4f2ff'); } },
  art() { // 빙판 무늬. 끝의 두 장이 다 언 모습
    const pool = (w, h, k) => bake(w, h, (x, y) => { const u = (x / w - 0.5) * 2, v = (y / h - 0.5) * 2, r = Math.hypot(u, v) + Math.sin(Math.atan2(v, u) * 5 + w) * 0.07; if (r > k) return null; const e = (k - r) / k; if (e < 0.35 && e / 0.35 < bayer(x, y)) return null; const shine = Math.abs(u * 0.8 + v - 0.15) < 0.05 || Math.abs(u * 0.8 + v + 0.28) < 0.09; return shine ? '#f2fbff' : e > 0.5 + bayer(x, y) * 0.35 ? '#a9dcf7' : '#78bfe8'; });
    Art.ice = [pool(46, 26, 0.45), pool(54, 32, 0.72), pool(60, 36, 0.95), pool(92, 54, 0.95)];
  },
  actions: {
    // 짧고 빠르게 찌른다
    atk1: { dur: 0.34, chain: 0.19, free: 0.26, ...beat('basic', 0.08, 0.34), cues: [[0.03, (p) => { p.push(150); Sound.swing(2); }], [0.05, (p) => p.fx('frost_thrust', -4)], [0.08, (p) => p.hitFront({ mult: 0.85, x0: -8, x1: 76, w: 13, kb: 45, cold: 1 })]] },
    atk2: { dur: 0.34, chain: 0.19, free: 0.26, ...beat('skill1', 0.08, 0.34, 'slash', { cut: [2, 2, 4, 5, 6, 7] }), cues: [[0.03, (p) => { p.push(150); Sound.swing(3); }], [0.05, (p) => p.fx('frost_thrust', -4, { up: 5 })], [0.08, (p) => p.hitFront({ mult: 0.88, x0: -8, x1: 76, w: 13, kb: 45, cold: 1 })]] },
    // 두 번 잇달아 찌른다
    atk3: { dur: 0.5, chain: 0.34, free: 0.4, ...beat('basic', 0.11, 0.5, 'heavy'), cues: [[0.05, (p) => { p.push(200); Sound.swing(2); }], [0.07, (p) => p.fx('frost_thrust', 0, { up: -3 })], [0.1, (p) => p.hitFront({ mult: 0.6, x0: -8, x1: 82, w: 14, kb: 20, soft: true, stop: 0.03 })], [0.17, (p) => { p.fx('frost_thrust', 4, { up: 6 }); Sound.ice(); }], [0.2, (p) => p.hitFront({ mult: 0.85, x0: -8, x1: 84, w: 14, kb: 90, cold: 1, stop: 0.07, shake: 3 })]] },
    // 마무리: 땅을 찔러 바로 앞에 얼음 가시를 세운다
    atk4: {
      dur: 0.72, chain: 0.56, free: 0.58, ...beat('skill2', 0.18, 0.72, 'heavy', { cut: [0, 1, 2, 3, 6, 7] }),
      cues: [[0.08, (p) => { p.push(220); Sound.swing(2); }], [0.18, (p) => { Sound.ice(); Sound.slam(); const l = layerAt(p.look); for (const [a, s] of [[34, 0], [54, 9], [56, -9]]) { const at = p.ahead(a); spike(at.x - p.look.y * s, at.y + p.look.x * s, l, { dir: s < 0 ? -1 : 1 }); } p.hitFront({ mult: 1.35, x0: -10, x1: 76, w: 24, kb: 100, launch: 150, cold: 2, stop: 0.1, shake: 5, big: true, gain: 5 }); }]],
    },
    airAtk: { dur: 0.46, chain: 0.46, free: 0.46, seq: [[0, 0.1, 'ult', 3, 3], [0.1, 0.46, 'ult', 4, 4]], sway: [[0, 0, 0, 0, 0], [0.08, -6, 0, 3, -3], [0.13, 9, 3, 0, 6], [0.46, 4, 1, 0, 3]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); Sound.swing(2); }], [0.1, (p) => { Sound.ice(); shoot(p, p.look, { fx: 'frost_lance', speed: 430, life: 0.34, r: 10, up: 22, ahead: 26, trail: FROST_COLORS, end: (s) => FX.play('frost_flakes', s.x, s.y, { up: -24, dur: 0.5 }), spec: { mult: 1.2, kb: 90, launch: 50, cold: 1, gain: 2 } }); }]] },
    dodge: SLIP,

    /* 빙판 활주: 스케이트를 타듯 이동 키로 방향을 틀며 미끄러진다. 지나간 길은 얼어붙고, 스친 상대는 베인다. 마지막에는(또는 다시 누르면) 제자리에서 돌며 둘레를 벤다 */
    skill1: {
      goes: 92, dur: 1.5, chain: 1.26, free: 1.3, pass: true, track: true, seq: [[0, 0.1, 'skill1', 1, 2], [0.1, SKATE, 'dash', 1, 2, 0, 1.5], [SKATE, SKATE + 0.36, 'skill1', 4, 4, 1.5], [SKATE + 0.36, 1.5, 'skill1', 5, 7]],
      each(p, dt) {
        const q = p.skate; if (!q || p.t < 0.1 || p.t >= SKATE) return;
        const near = !p.human && p.ctl.target, close = near && near.exposed && groundDist(near, p) < 42;
        if (p.t > 0.3 && (p.ctl.take('skill1') || close)) { p.t = SKATE; return; }
        const m = p.ctl.mv, a = Math.atan2(q.v.y, q.v.x); let d = m.x || m.y ? Math.atan2(m.y, m.x) - a : 0; d = ((d + Math.PI * 3) % TAU) - Math.PI; // 누른 쪽으로 천천히 돈다
        const w = clamp(d, -4.2 * dt, 4.2 * dt), v = (q.v = { x: Math.cos(a + w), y: Math.sin(a + w) }), go = 300 * Math.min(1, (p.t - 0.06) / 0.1, 0.45 + (SKATE - p.t) * 4) * dt; q.w = lerp(q.w, w / dt / 4.2, 1 - Math.exp(-dt * 12));
        p.x += v.x * go; p.y += v.y * go; p.turnTo(v); p.pose = p.pose.replace(/\d(\d)$/, DIRS.indexOf(p.face) + '$1');
        const side = Cam.toView({ x: -v.y, y: v.x }); p.bend = { lean: side.x * q.w * 9, drop: 0, x: 0, up: 0 }; // 도는 안쪽으로 몸을 기울인다
        if (p.t < 0.5) p.safe = Math.max(p.safe, 0.05);
        if ((q.far += go) > 17 && Arena.edge(p.x, p.y) > 12) { q.far = 0; q.ice.push([p.x, p.y, 0, q.zone.t]); if (q.ice.length % 3 === 0) Sound.skate(); }
        q.path.push([p.x, p.y]); if (rand() < dt * 50) FX.parts.push({ x: p.x - v.x * 8, y: p.y - v.y * 8, z: 2, vx: -v.x * rand(20, 90) - v.y * q.w * 120, vy: -v.y * rand(20, 90) + v.x * q.w * 120, vz: rand(30, 110), g: 420, life: rand(0.2, 0.5), t: 0, color: pick(FROST_COLORS), size: pick([1, 2]) }); // 튀는 얼음 가루
        if ((p.ghostT -= dt) <= 0) { p.ghostT = 0.05; FX.ghost(p, 'ghost', p.pose, 0.22); }
        const hit = World.targets.filter((f) => f !== p && f.exposed && !q.hit.includes(f) && groundDist(f, p) < 30 && Math.abs(f.z - p.z) < 30);
        for (const f of hit) { q.hit.push(f); const s = Math.sign(v.x * (f.y - p.y) - v.y * (f.x - p.x)) || 1; if (strike(p, { only: [f], dir: { x: v.x * 0.5 - v.y * s, y: v.y * 0.5 + v.x * s }, mult: 0.9, kb: 110, stun: 0.5, cold: 1, stop: 0.04, shake: 3, gain: 0 }).length) { Sound.swing(3); FX.cut(f.x, f.y, 26, Math.atan2(Cam.toView(v).y * 0.6, Cam.toView(v).x), 62, { w: 3, colors: ['#3c94e4', '#ffffff'] }); } }
      },
      cues: [[0.08, (p) => {
        Sound.ice(); Sound.dodge(); const ice = [[p.x, p.y, 0, 0.02]], q = (p.skate = { v: { ...p.look }, w: 0, far: 0, hit: [], ice, path: [[p.x, p.y]] }), seen = new Map(); iceFloor(ice, 5.2);
        FX.brush('ground', 5, (g, t) => { if (t > 4.6 && ((t * 20) | 0) & 1) return; const l = q.path.map(([x, y]) => { const c = Cam.project(x, y); return [c.x, c.y, 1]; }); for (const o of [-2, 2]) dotPath(g, l.map(([x, y, w]) => [x, y + o, w]), o < 0 ? '#3c94e4' : '#ffffff'); }); // 날이 그은 두 줄
        q.zone = lay(p, { x: p.x, y: p.y, r: 30, life: 5, each: (z) => { for (const f of World.targets) { if (f.z > 6 || f.dead) continue; const on = ice.some(([x, y, , at]) => z.t > at && Math.hypot(f.x - x, f.y - y) < 25); if (!on) continue; slippery(p, f, true); if (f !== p && f.exposed && z.t > (seen.get(f) ?? 0.9) && !(f.thaw > 0) && f.state !== 'frozen') { seen.set(f, z.t + 0.9); p.kit.onHit(f, { cold: 1 }, p); } } } });
      }], [SKATE, (p) => { Sound.swing(3); Sound.skate(); FX.play('frost_storm', 0, 1, { follow: p, dur: 0.5, fade: 0.1 }); twirl(p); }],
      [SKATE + 0.08, (p) => {
        Sound.ice(); FX.ring(p.x, p.y, 66, '#88d0ff', { dur: 0.36, w: 7 }); FX.play('frost_flakes', p.x, p.y, { up: -4, dur: 0.6, layer: 'under' }); ringOut(p, 10, 44, (x, y, v) => FX.sparks(x, y, 18, v, 2, FROST_COLORS, 0.8));
        strike(p, { r: 60, mult: 1.3, kb: 190, launch: 120, cold: 2, stop: 0.09, shake: 5, big: true, gain: 0 });
      }]],
    },
    // 서릿길: 앞쪽으로 얼음 가시가 차례로 솟는다
    skill2: {
      dur: 0.84, chain: 0.6, free: 0.64, ...beat('skill2', 0.22, 0.84, 'heavy', { cut: [0, 1, 2, 5, 6, 7] }),
      cues: [[0, (p) => { Sound.charge(0.18); FX.light(p.x, p.y, 120, '#88d0ff', 0.24, 0.35); }], [0.22, (p) => {
        const v = { ...p.look }, from = { x: p.x, y: p.y }, hit = []; Sound.slam(); p.jolt(3);
        for (let i = 0; i < 6; i++) FX.after(i * 0.05, () => {
          const s = i & 1 ? 7 : -7, x = from.x + v.x * (34 + i * 33) - v.y * s, y = from.y + v.y * (34 + i * 33) + v.x * s; if (Arena.edge(x, y) < 2) return;
          spike(x, y, layerAt(v), { dir: i & 1 ? 1 : -1 }); FX.dust(x, y, 2); Sound.ice(); hit.push(...strike(p, { at: { x, y, z: 0 }, dir: v, r: 23, mult: 2, kb: 190, launch: 190, cold: 2, skip: hit, stop: 0.05, shake: 4, big: true, gain: 0, near: 44 }));
        });
      }]],
    },
    // 서리 수호: 얼음 결정 셋이 몸 둘레를 돌며 공격을 대신 맞는다. 다시 누르면 남은 결정이 바라보는 쪽으로 차례로 날아간다
    skill3: {
      dur: 0.6, chain: 0.4, free: 0.44, guards: true, ...beat('skill3', 0.18, 0.6, 'cast'),
      cues: [[0, (p) => { Sound.charge(0.16); FX.light(p.x, p.y, 130, '#88d0ff', 0.3, 0.35); }], [0.16, (p) => {
        Sound.ice(); Sound.skate(); p.jolt(3); FX.ring(p.x, p.y, 58, '#88d0ff', { dur: 0.34, w: 6 }); FX.play('frost_flakes', p.x, p.y, { up: -4, dur: 0.7, layer: 'under' }); FX.light(p.x, p.y, 170, '#88d0ff', 0.4, 0.5);
        strike(p, { r: 50, mult: 0.6, kb: 170, cold: 1, stop: 0.04, shake: 3, gain: 0 });
        const z = (p.ward = lay(p, { x: p.x, y: p.y, r: 30, follow: p, life: WARD.life, a: rand(TAU), gems: Array(WARD.n).fill(true), calm: 0, each: (q, dt) => { q.a += dt * 1.9; },
          cover(h, from, spec) { // 맞는 순간 때린 쪽에 가까운 결정이 대신 깨진다. 센 공격에는 둘이 깨진다
            if (this.t < this.calm) return true; if (!this.gems.includes(true)) return false; this.calm = this.t + 0.22; const to = Math.atan2(from.y - h.y, from.x - h.x), off = (i) => Math.abs(((this.a + (i * TAU) / WARD.n - to) % TAU + TAU * 1.5) % TAU - Math.PI);
            for (let k = spec?.big ? 2 : 1; k > 0 && this.gems.includes(true); k--) { const i = this.gems.reduce((m, on, j) => (on && (m < 0 || off(j) < off(m)) ? j : m), -1), c = gemAt(h, this, i); this.gems[i] = false; FX.play('frost_hit', c.wx, c.wy, { up: 6, dur: 0.4 }); FX.debris(c.wx, c.wy, FROST_COLORS, 7); }
            Sound.crackle(); Sound.ice(); FX.text('BLOCK', h.x, h.y, 78, '#d4f2ff'); FX.light(h.x, h.y, 120, '#88d0ff', 0.2, 0.5); h.mp = Math.min(RULES.mp, h.mp + 3);
            if (groundDist(from, h) < 95) { if (from.kit) from.chill = Math.max(from.chill, 1.2); } if (!this.gems.includes(true)) this.life = 0; return true;
          },
          end: (q) => { if (p.more?.act === 'shards') p.more = null; q.gems.forEach((on, i) => { if (!on) return; const c = gemAt(p, q, i); FX.debris(c.wx, c.wy, FROST_COLORS, 4); }); if (q.gems.includes(true)) { Sound.crackle(); FX.play('frost_flakes', p.x, p.y, { up: -4, dur: 0.6, layer: 'under' }); } } }));
        drawWard(p, z); p.more = { name: 'skill3', t: WARD.life - 0.1, act: 'shards', wait: 1.9, use: (h, T, d) => z.t > 0.8 && d < 200 && rand() < (z.t > WARD.life - 1.6 ? 0.12 : 0.012) };
      }]],
    },
    // 남은 결정을 하나씩 쏜다. 쏘는 동안 방향을 바꿀 수 있고, 마지막 결정은 크게 날려 보낸다
    shards: {
      dur: 0.74, chain: 0.56, free: 0.6, ...beat('skill3', 0.1, 0.74, 'cast', { cut: [2, 2, 3, 5, 6, 7] }), each(p) { if (p.t > 0.06 && p.t < 0.5) p.turnTo(p.ctl.facing); },
      cues: [[0.08, (p) => {
        const z = p.ward; if (!World.zones.includes(z)) return; const n = z.gems.filter(Boolean).length; z.life = Math.max(z.life, z.t + 1);
        for (let j = 0; j < n; j++) FX.after(j * 0.07, () => {
          if (!World.zones.includes(z) || p.state !== 'free') return; const i = z.gems.indexOf(true), v = { ...p.look }, last = z.gems.filter(Boolean).length === 1; if (i < 0) return; const c = gemAt(p, z, i); z.gems[i] = false; if (last) z.life = 0;
          Sound.swing(2); if (last) { Sound.ice(); p.jolt(4); } const a = [c.x, c.y], side = last ? 0 : [-10, 10, -4, 6, 0][j % 5], s = shoot(p, v, { fx: 'frost_lance', speed: 560, life: 0.4, r: last ? 13 : 10, up: 24, ahead: 26, side, trail: FROST_COLORS, draw: drawShard, end: (q) => { FX.play(last ? 'frost_shatter' : 'frost_hit', q.x, q.y, { up: last ? 0 : 6, dur: last ? 0.5 : 0.35 }); }, spec: last ? { mult: 0.8, kb: 225, launch: 130, cold: 2, big: true, stop: 0.08, shake: 5, gain: 0 } : { mult: 0.3, kb: 30, cold: 1, soft: true, gain: 0 } });
          FX.brush('over', 0.1, (g, t, k) => { const e = Cam.project(s.x, s.y, s.z + s.lift); dotLine(g, a[0], a[1], e.x, e.y - s.up, '#88d0ff', 3 * (1 - k)); dotLine(g, a[0], a[1], e.x, e.y - s.up, '#ffffff', 1, k); }); // 돌던 자리에서 튀어 나간 자국
        });
      }]],
    },

    /* 궁극기 절대영도: 냉기의 고리가 둘레로 퍼진다. 퍼질 자리는 기를 모으는 동안 바닥에 보인다. 고리가 지나갈 때 땅에 선 상대는 모두 얼어붙고, 바닥은 한동안 빙판이 된다 */
    ult: {
      leap: [0.58, 420], dur: 1.5, chain: 1.24, free: 1.28, safe: true, seq: [[0, 0.42, 'ult', 0, 2], [0.42, 0.52, 'ult', 3, 3], [0.52, 0.58, 'ult', 4, 4], [0.58, 1.1, 'ult', 5, 5], [1.1, 1.5, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.3, -5, 0, 5, 0], [0.52, -7, 0, 12, -2], [0.6, 11, 9, 0, 4], [1, 8, 7, 0, 3], [1.5, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(1.6); Sound.dark(); Sound.charge(0.55); FX.text('ABSOLUTE ZERO', p.x, p.y, -60, '#d4f2ff', 2, 1.4); FX.light(p.x, p.y, 240, '#88d0ff', 1.4, 0.5); FX.play('frost_flakes', p.x, p.y, { up: -6, dur: 0.8 }); coldRim(p, 0.58); for (let i = 0; i < 46; i++) { const a = rand(TAU), r = rand(20, 210); FX.parts.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: rand(40, 150), vx: rand(-16, 16), vy: rand(-16, 16), vz: rand(-90, -50), g: 0, life: rand(0.6, 1.6), t: 0, color: pick(FROST_COLORS), size: pick([1, 2, 2]) }); } }],
        [0.58, (p) => {
          const o = { x: p.x, y: p.y }, touched = new Set(), SPEED = 420, spots = [[o.x, o.y, 1, 0]]; FX.flash = 0.35; Sound.slam(); Sound.ice(); Sound.crackle(); p.jolt(10); FX.play('frost_nova', o.x, o.y + 1, { layer: 'under', dur: 1.2 });
          for (let r = 46; r < ZERO; r += 46) { const n = Math.round(r / 11); for (let i = 0; i < n; i++) { const a = ((i + (r % 92 ? 0.5 : 0)) / n) * TAU, x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r; if (Arena.edge(x, y) > 20) spots.push([x, y, 1, r / SPEED]); } } iceFloor(spots, 6);
          for (const [r, n] of [[60, 8], [104, 12], [ZERO - 9, 17]]) FX.after(r / SPEED, () => { Sound.ice(); ringOut({ ...o, look: p.look }, n, r, (x, y, v, i) => { if (Arena.edge(x, y) > 6) spike(x, y, layerAt(v), { dir: i & 1 ? 1 : -1, hold: 0.25 }); }, r); });
          FX.ring(o.x, o.y, ZERO + 6, '#3c94e4', { dur: 0.6, w: 12 }); FX.ring(o.x, o.y, ZERO - 6, '#88d0ff', { dur: 0.6, w: 6 });
          lay(p, { x: o.x, y: o.y, r: 1, life: 6, follow: null, each: (z) => {
            const R = Math.min(ZERO, z.t * SPEED); for (const f of World.targets) {
              if (f.dead) continue; if (f.z < 8 && groundDist(f, o) < ZERO) slippery(p, f, z.t > 1); if (f === p || touched.has(f) || groundDist(f, o) > R || z.t > 0.62) continue; touched.add(f); if (f.z > 10 || !f.exposed) { if (f.mine) FX.text('SAFE', f.x, f.y, 70, '#d4f2ff'); continue; }
              f.thaw = 0; if (f.safe > 0) { if (f.human) f.justDodge(p); continue; } strike(p, { only: [f], mult: 1.2, kb: 0, stun: 0.3, stop: 0.03, gain: 0 }); f.thaw = 0; if (f.freeze(p, 2.8, 5.6)) FX.play('frost_flakes', f.x, f.y, { up: -10, dur: 0.6 });
            }
          } });
        }]],
    },
  },
});
