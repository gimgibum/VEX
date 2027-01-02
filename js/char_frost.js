'use strict';
// Frost: 냉기를 쌓아 상대를 얼음덩이로 만들고, 바닥을 얼리고 벽을 세워 싸움터를 바꾼다. 기술 이름과 수치는 임시다.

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
castKit({
  id: 'frost', name: 'Frost', job: '빙결 검사 · 얼음 검', about: '찌를 때마다 냉기가 쌓이고, 네 번 쌓이면 얼어붙습니다. 얼음덩이가 된 상대를 깨뜨리면 크게 아픕니다.',
  edge: '#6f8fc0', ghost: '#3c94e4', glow: '#88d0ff', sparks: FROST_COLORS, cadence: [3.5, 5.3],
  names: { attack: '얼음 검', skill1: '빙판 활주', skill2: '서릿길', skill3: '빙벽', ult: '절대영도', dodge: '회피' },
  shout: '전부|얼어붙어라!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#04143a', '#2a8cff', '#9adcff', '#d8f6ff'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '얼음을 깔며 미끄러집니다. 이동 키로 방향을 틀 수 있고, 마지막에 회전하며 둘레를 벱니다. 다시 누르면 바로 회전합니다. 얼음길 위에서 Frost는 빨라지고 상대는 느려집니다.',
    skill2: '앞쪽으로 얼음 가시가 줄지어 솟습니다. 맞은 상대는 높이 뜨고 냉기가 쌓입니다.',
    skill3: '길을 막는 얼음벽을 세웁니다. 상대도 공격도 지나가지 못합니다. 다시 누르거나 4초가 지나면 깨지며 터집니다.',
    ult: '맵 바닥 전체를 얼립니다. 그 순간 뛰어오르지 못한 상대는 모두 얼음덩이가 됩니다. 직접 깨뜨리면 크게 아프고 멀리 날아갑니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['8.5 → 8.8 → 6 + 8.5 → 15', '공중 12', '냉기 4개면 얼고, 깨뜨리면 +16'],
    skill1: ['24', '스치며 9', '회전 베기 15'],
    skill2: ['20', '가시 20'],
    skill3: ['30', '솟을 때 11', '깨질 때 19'],
    ult: ['68', '얼릴 때 12', '직접 깨뜨리면 +56'],
  },
  skills: { skill1: { mp: 18, cd: 5 }, skill2: { mp: 30, cd: 7 }, skill3: { mp: 25, cd: 11 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 74, w: 15 }, skill1: { x0: 0, x1: 190, w: 22 }, skill2: { x0: 0, x1: 210, w: 20 }, skill3: { at: 58, r: 50 }, ult: { r: 200 } },
  ai: [['ult', 0, 190, 0.1, 0.75], ['skill3', 30, 90, 0.05, 0.45, 34], ['skill1', 60, 170, 0.07, 0.5, 20], ['skill2', 60, 195, 0.05, 0.6, 22], ['attack', 0, 68, 1, 0.44]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill3'],
  demo: { ult: ['ult', 'atk4'] },
  // 냉기가 네 번 쌓이면 얼어붙는다. 녹은 지 얼마 안 된 상대에게는 쌓이지 않는다
  onHit(f, spec, p) { if (spec.cold && !(f.thaw > 0) && f.state !== 'frozen' && tag(f, 'cold', spec.cold, 4, 6, p) >= 4) { f.freeze(p, 1.2, 1.6); FX.text('FROZEN', f.x, f.y, 84, '#d4f2ff'); } },
  art() { // 빙판 무늬. 끝의 두 장이 다 언 모습
    const pool = (w, h, k) => bake(w, h, (x, y) => { const u = (x / w - 0.5) * 2, v = (y / h - 0.5) * 2, r = Math.hypot(u, v) + Math.sin(Math.atan2(v, u) * 5 + w) * 0.07; if (r > k) return null; const e = (k - r) / k; if (e < 0.35 && e / 0.35 < bayer(x, y)) return null; const shine = Math.abs(u * 0.8 + v - 0.15) < 0.05 || Math.abs(u * 0.8 + v + 0.28) < 0.09; return shine ? '#f2fbff' : e > 0.5 + bayer(x, y) * 0.35 ? '#a9dcf7' : '#78bfe8'; });
    const block = (H, n) => { // 얼음벽 한 덩이: 앞면, 윗면, 옆면
      const W = 27, D = 10, front = (x, y) => { const q = (x * 0.9 + y * 0.55 + n * 17) % 41, k = y / H + (bayer(x, y) - 0.5) * 0.5; return x < 1 || y < 1 ? '#f4fdff' : q < 3 || (q > 6 && q < 7.5) ? '#e6f9ff' : Math.abs(x - 9 - n * 5 - Math.sin(y * 0.35 + n) * 3) < 0.7 && y > H * 0.3 ? '#3f86cf' : k > 0.86 ? '#4b9be0' : k > 0.45 ? '#7cc8f2' : '#a8e2fb'; };
      const img = outlined(bake(W + D + 2, H + D + 2, (X, Y) => { const x = X - 1, y = Y - 1; if (x >= 0 && x < W && y >= D && y < D + H) return front(x, y - D); if (y >= 0 && y < D && x >= D - y && x < W + D - y) return y < 2 ? '#ffffff' : '#d8f4ff'; if (x >= W && x < W + D && y >= D - (x - W) && y < D + H - (x - W)) return (y + x) % 13 < 2 ? '#5fa9e6' : '#2c6fc0'; return null; }), '#14305e');
      const ground = (k) => { const [c, g] = makeCanvas(img.width, img.height); g.drawImage(img, 0, Math.round((1 - k) * (H + D))); c.ax = (W >> 1) + 2; c.ay = img.height - 3; return c; };
      return [0.35, 0.8, 1.04, 1].map(ground);
    };
    Art.iceWall = [block(47, 0), block(54, 1), block(50, 2)];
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
      cues: [[0.08, (p) => { p.push(220); Sound.swing(2); }], [0.18, (p) => { Sound.ice(); Sound.slam(); const l = layerAt(p.look); for (const [a, s] of [[34, 0], [54, 9], [56, -9]]) { const at = p.ahead(a); spike(at.x - p.look.y * s, at.y + p.look.x * s, l, { dir: s < 0 ? -1 : 1 }); } p.hitFront({ mult: 1.5, x0: -10, x1: 76, w: 24, kb: 115, launch: 150, cold: 2, stop: 0.1, shake: 5, big: true, gain: 5 }); }]],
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
        strike(p, { r: 60, mult: 1.5, kb: 215, launch: 120, cold: 2, stop: 0.09, shake: 5, big: true, gain: 0 });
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
    // 빙벽: 상대와 공격을 막는 벽. 다시 누르면 바로 깨진다
    skill3: {
      dur: 0.66, chain: 0.44, free: 0.48, ...beat('skill3', 0.18, 0.66, 'cast'),
      cues: [[0, (p) => { Sound.charge(0.16); FX.light(p.x, p.y, 130, '#88d0ff', 0.3, 0.35); }], [0.18, (p) => {
        const v = { ...p.look }, at = p.ahead(58), posts = []; Sound.slam(); Sound.ice(); p.jolt(4);
        for (let i = -3; i <= 3; i++) { const x = at.x - v.y * i * 21 - v.x * Math.abs(i) * 4, y = at.y + v.x * i * 21 - v.y * Math.abs(i) * 4; if (Arena.edge(x, y) < 6) continue; const rise = Art.iceWall[(i + 3) % 3]; FX.dust(x, y); posts.push({ owner: p, x, y, r: 12, h: 70, art: FX.sprite([...rise, ...Array(100).fill(rise[3])], x, y, { layer: new Actor(x, y), dur: 104 / 22 }) }); }
        World.walls.push(...posts); strike(p, { at: { ...at, z: 0 }, dir: v, x0: -18, x1: 18, w: 74, mult: 1.1, kb: 150, stun: 0.5, cold: 2, stop: 0.07, shake: 4, gain: 0 });
        const z = lay(p, { x: at.x, y: at.y, r: 60, life: 4, keep: true, end: () => {
          World.walls = World.walls.filter((w) => !posts.includes(w)); Sound.crackle(); Sound.slam(); FX.shake = Math.max(FX.shake, 4); const hit = [];
          for (const w of posts) { w.art.t = w.art.dur; FX.play('frost_shatter', w.x, w.y, { dur: 0.6, dir: pick([-1, 1]) }); FX.debris(w.x, w.y, FROST_COLORS, 5); FX.light(w.x, w.y, 110, '#88d0ff', 0.3, 0.5); hit.push(...strike(p, { at: { x: w.x, y: w.y, z: 0 }, r: 44, skip: hit, mult: 1.9, kb: 250, launch: 130, cold: 2, big: true, gain: 0 })); }
        } });
        p.more = { name: 'skill3', t: 3.9, act: 'breakWall', wall: z, use: (h, T) => World.zones.includes(z) && groundDist(T, z) < 46 && rand() < 0.1 }; p.wall = z;
      }]],
    },
    breakWall: { dur: 0.4, chain: 0.24, free: 0.26, ...beat('skill3', 0.1, 0.4, 'cast', { cut: [2, 2, 3, 5, 6, 7] }), cues: [[0.08, (p) => { Sound.just(); if (World.zones.includes(p.wall)) p.wall.life = 0; }]] },

    /* 궁극기 절대영도: 냉기의 고리가 바닥 끝까지 퍼진다. 고리가 지나갈 때 땅에 선 상대는 모두 얼어붙고, 바닥은 한동안 빙판이 된다 */
    ult: {
      leap: [0.58, 420], dur: 1.5, chain: 1.24, free: 1.28, safe: true, seq: [[0, 0.42, 'ult', 0, 2], [0.42, 0.52, 'ult', 3, 3], [0.52, 0.58, 'ult', 4, 4], [0.58, 1.1, 'ult', 5, 5], [1.1, 1.5, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.3, -5, 0, 5, 0], [0.52, -7, 0, 12, -2], [0.6, 11, 9, 0, 4], [1, 8, 7, 0, 3], [1.5, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(1.6); Sound.dark(); Sound.charge(0.55); FX.text('ABSOLUTE ZERO', p.x, p.y, -60, '#d4f2ff', 2, 1.4); FX.light(p.x, p.y, 240, '#88d0ff', 1.4, 0.5); FX.play('frost_flakes', p.x, p.y, { up: -6, dur: 0.8 }); for (let i = 0; i < 46; i++) { const a = rand(TAU), r = rand(20, 210); FX.parts.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: rand(40, 150), vx: rand(-16, 16), vy: rand(-16, 16), vz: rand(-90, -50), g: 0, life: rand(0.6, 1.6), t: 0, color: pick(FROST_COLORS), size: pick([1, 2, 2]) }); } }],
        [0.58, (p) => {
          const o = { x: p.x, y: p.y }, touched = new Set(), SPEED = 420, spots = [[o.x, o.y, 1, 0]]; FX.flash = 0.35; Sound.slam(); Sound.ice(); Sound.crackle(); p.jolt(10); FX.play('frost_nova', o.x, o.y + 1, { layer: 'under', dur: 1.2 });
          for (let r = 46; r < 700; r += 46) { const n = Math.round(r / 11); for (let i = 0; i < n; i++) { const a = ((i + (r % 92 ? 0.5 : 0)) / n) * TAU, x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r; if (Arena.edge(x, y) > 20) spots.push([x, y, 1, r / SPEED]); } } iceFloor(spots, 6);
          for (const [r, n] of [[74, 9], [140, 14], [206, 20]]) FX.after(r / SPEED, () => { Sound.ice(); ringOut({ ...o, look: p.look }, n, r, (x, y, v, i) => { if (Arena.edge(x, y) > 6) spike(x, y, layerAt(v), { dir: i & 1 ? 1 : -1, hold: 0.25 }); }, r); });
          FX.ring(o.x, o.y, 430, '#3c94e4', { dur: 1, w: 12 }); FX.ring(o.x, o.y, 400, '#88d0ff', { dur: 1, w: 6 });
          lay(p, { x: o.x, y: o.y, r: 1, life: 6, follow: null, each: (z) => {
            const R = z.t * SPEED; for (const f of World.targets) {
              if (f.dead) continue; if (f.z < 8) slippery(p, f, z.t > 1); if (f === p || touched.has(f) || groundDist(f, o) > R || z.t > 1.7) continue; touched.add(f); if (f.z > 10 || !f.exposed) { if (f.mine) FX.text('SAFE', f.x, f.y, 70, '#d4f2ff'); continue; }
              f.thaw = 0; if (f.safe > 0) { if (f.human) f.justDodge(p); continue; } strike(p, { only: [f], mult: 1.2, kb: 0, stun: 0.3, stop: 0.03, gain: 0 }); f.thaw = 0; if (f.freeze(p, 2.8, 5.6)) FX.play('frost_flakes', f.x, f.y, { up: -10, dur: 0.6 });
            }
          } });
        }]],
    },
  },
});
