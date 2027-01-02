'use strict';
// Yuri: 바람을 부리며 춤추는 무희. 공격하는 동안에도 걸음이 멈추지 않고, 바람으로 상대를 원하는 곳으로 밀어낸다. 기술 이름과 수치는 임시다.

const YURI_COLORS = ['#f0d8ff', '#cb94f4', '#ffffff', '#9455c8'], BLOSSOM = ['#ffd6ee', '#f7a6d6', '#ffffff', '#cb94f4', '#e97fc0'];
const petals = (p, n) => FX.sparks(p.x, p.y, 30, p.look, n, BLOSSOM, 0.5);
// 바람에 실려 가는 꽃잎 한 장
const petal = (x, y, z, v, speed, life) => FX.parts.push({ x, y, z, vx: v.x * speed + rand(-14, 14), vy: v.y * speed + rand(-14, 14), vz: rand(-26, 16), g: 8, life, t: 0, color: pick(BLOSSOM), size: 2, leaf: pick(['small', 'small', 'big', 'pale']) });
// 나비춤 한 걸음. n: 몇 번째 걸음인지
function danceStep(n) {
  const last = n === 3;
  return {
    dur: last ? 0.56 : 0.4, chain: last ? 0.42 : 0.26, free: last ? 0.46 : 0.3, safe: true, pass: true, glide: [0.03, 0.2, 104],
    seq: [[0, 0.22, 'skill2', n === 1 ? 1 : 3, n === 1 ? 3 : 5, [0, 0, -1, 1][n]], [0.22, last ? 0.56 : 0.4, 'skill2', last ? 5 : 6, 7]], sway: [[0, 0, 0, 0, 0], [0.1, 0, 0, 9, 0], [0.22, last ? 9 : 0, 3, 0, last ? 6 : 0], [last ? 0.56 : 0.4, 0, 0, 0, 0]],
    cues: [[0, (p) => { Sound.sparkle(); Sound.swing(n); FX.play('yuri_butterfly', p.x, p.y, { up: 26 + n * 6, dir: n & 1 ? 1 : -1, fade: 0.2 }); petals(p, 6); }],
      ...[0.06, 0.15].map((t) => [t, (p) => { FX.play('yuri_spin', 0, 3, { follow: p, dir: n & 1 ? 1 : -1, up: 4 + n * 4 }); petals(p, 5); p.graced = (t < 0.1 ? [] : p.graced || []).concat(strike(p, { r: 46, mult: 0.75, kb: 40, stun: 0.42, soft: true, stop: 0.03, gain: 0, skip: t < 0.1 ? [] : p.graced })); }]),
      last ? [0.24, (p) => { Sound.swing(3); Sound.sparkle(); FX.play('yuri_bloom', p.x, p.y, { up: 26 }); for (const k of [-1, 1]) FX.play('yuri_butterfly', p.x + k * 34, p.y, { up: 30, dir: k, fade: 0.2 }); FX.light(p.x, p.y, 190, '#cb94f4', 0.4, 0.5); strike(p, { r: 62, mult: 1.3, kb: 215, launch: 125, stop: 0.1, shake: 6, big: true, gain: 0 }); }]
        : [0.22, (p) => { p.more = { name: 'skill2', t: 1.1, act: 'dance' + (n + 1), use: (h, T, d) => d < 130 }; }]],
  };
}
castKit({
  id: 'yuri', name: 'Yuri', job: '무희 · 전투 부채', about: '공격하면서도 계속 걸을 수 있습니다. 바람으로 상대를 띄우고, 실어 나르고, 벼랑 쪽으로 밀어냅니다.',
  edge: '#8a63ad', ghost: '#9455c8', glow: '#b47af0', sparks: YURI_COLORS, cadence: [3.6, 5.4],
  names: { attack: '부채', skill1: '돌개바람', skill2: '나비춤', skill3: '하늘춤', ult: '벚꽃 폭풍', dodge: '회피' },
  shout: '흩날려라,|천 개의 꽃잎!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#1e0a2c', '#b03cea', '#e8acff', '#ffb0dc'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '느리게 나아가는 돌개바람을 일으킵니다. 닿은 상대는 바람에 실려 떠내려가다가 내던져지며, 벼랑 너머로도 실려 갑니다.',
    skill2: '나비처럼 미끄러지며 벱니다. 1초 안에 다시 누르면 세 번까지 이어지고, 걸음마다 방향을 바꿀 수 있습니다.',
    skill3: '2초 동안 하늘로 떠올라 바닥 공격을 피하며 떠다닙니다. 아래로 꽃잎 칼날이 쏟아지고, 내려앉으며 꽃이 터집니다. 벼랑 밖에서 내려앉으면 떨어집니다.',
    ult: '5초 동안 맵 전체에 벚꽃 바람이 붑니다. Yuri가 바라보는 쪽으로 모두가 벼랑 밖까지 밀려나며, 그동안 자유롭게 싸울 수 있습니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['9.5 → 10 → 12 → 4.5 × 3 + 16', '공중 12.5'],
    skill1: ['17', '실려 가며 3 × 2', '내던질 때 11'],
    skill2: ['35.5', '한 걸음마다 7.5 (세 번)', '세 번째 끝에 13'],
    skill3: ['49', '꽃잎 4.2 × 8', '내려앉으며 15'],
    ult: ['72', '바람 4 × 12', '그칠 때 24'],
  },
  skills: { skill1: { mp: 20, cd: 6 }, skill2: { mp: 25, cd: 7 }, skill3: { mp: 30, cd: 11 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 58, w: 22 }, skill1: { x0: 0, x1: 170, w: 26 }, skill2: { x0: 0, x1: 110, w: 30 }, skill3: { r: 44 }, ult: { r: 90 } },
  ai: [['ult', 0, 220, 0.08, 0.6], ['skill3', 0, 90, 0.08, 0.5], ['skill2', 30, 120, 0.06, 0.45], ['skill1', 50, 160, 0.05, 0.5, 26], ['attack', 0, 54, 1, 0.44]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill2', 'skill3'],
  art() { // 팔랑이며 도는 꽃잎. 여덟 장이 한 바퀴
    const leaf = (r, [edge, mid, lit]) => Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * TAU, c = Math.cos(t), s = Math.sin(t), thin = 0.35 + 0.65 * Math.abs(Math.cos(t * 1.5)), n = r * 2 + 3, o = r + 1; return bake(n, n, (x, y) => { const u = (x - o) * c + (y - o) * s, v = (-(x - o) * s + (y - o) * c) / thin, d = Math.hypot(u * 0.72, v * (1.25 - u / r * 0.35)); return d > r * 0.74 ? null : u > r * 0.55 && Math.abs(v) < 0.8 ? null : d > r * 0.5 ? edge : u < 0 ? lit : mid; }); });
    Art.leaves = { small: leaf(3, ['#e97fc0', '#f7a6d6', '#ffd6ee']), big: leaf(5, ['#c760a4', '#f59ad0', '#ffe3f3']), pale: leaf(4, ['#cb94f4', '#f0d8ff', '#ffffff']) };
  },
  actions: {
    atk1: { dur: 0.36, chain: 0.19, free: 0.27, steer: [0.02, 0.36, 96], ...beat('basic', 0.08, 0.36), cues: [[0.03, () => Sound.swing(0)], [0.06, (p) => p.fx('yuri_slash', -6)], [0.08, (p) => p.hitFront({ mult: 0.95, x0: -10, x1: 58, w: 21, kb: 55 })]] },
    atk2: { dur: 0.38, chain: 0.2, free: 0.28, steer: [0.02, 0.38, 96], ...beat('skill1', 0.09, 0.38, 'rise'), cues: [[0.03, () => Sound.swing(1)], [0.06, (p) => p.fx('yuri_slash', -6, { flip: 27 })], [0.09, (p) => p.hitFront({ mult: 1, x0: -10, x1: 58, w: 21, kb: 55 })]] },
    // 한 바퀴 돌며 둘레를 벤다
    atk3: { dur: 0.46, chain: 0.3, free: 0.36, steer: [0.02, 0.46, 110], ...beat('skill2', 0.1, 0.46, 'spin', { turns: 1 }), cues: [[0.04, () => Sound.swing(2)], [0.08, (p) => { FX.play('yuri_spin', 0, 3, { follow: p, dir: p.dir, up: 6 }); petals(p, 6); }], [0.1, (p) => strike(p, { r: 56, mult: 1.2, kb: 80, stop: 0.06, shake: 3 })]] },
    // 부채를 빠르게 놀리다가 크게 부쳐 밀어낸다
    atk4: {
      dur: 0.72, chain: 0.56, free: 0.56, steer: [0.02, 0.36, 90], seq: [[0, 0.1, 'basic', 1, 2], [0.1, 0.34, 'basic', 3, 5], [0.34, 0.52, 'ult', 3, 5], [0.52, 0.72, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.08, -4, 2, 0, -2], [0.12, 5, 1, 0, 4], [0.2, 1, 1, 0, 2], [0.27, 5, 2, 0, 5], [0.34, -3, 2, 0, 2], [0.4, 9, 3, 0, 9], [0.54, 7, 3, 0, 8], [0.72, 0, 0, 0, 0]],
      cues: [[0.06, (p) => { p.fx('yuri_flurry', -4); Sound.swing(3); }], ...[0.1, 0.18, 0.26].map((t, i) => [t, (p) => { Sound.swing(i); p.hitFront({ mult: 0.45, x0: -8, x1: 66, w: 22, kb: 20, soft: true, stop: 0.02, gain: 1 }); }]),
        [0.4, (p) => { Sound.swing(3); for (let i = 0; i < 22; i++) { const v = tilted(p.look, rand(-22, 22)); petal(p.x, p.y, rand(8, 44), v, rand(120, 330), rand(0.3, 0.6)); } p.hitFront({ mult: 1.6, x0: -10, x1: 78, w: 24, kb: 215, launch: 110, stop: 0.1, shake: 5, big: true, gain: 5 }); }]],
    },
    airAtk: { dur: 0.42, chain: 0.42, free: 0.42, seq: [[0, 0.42, 'skill3', 3, 5, 1]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 130); Sound.swing(2); }], [0.07, (p) => { FX.play('yuri_spin', 0, 1, { follow: p, dir: p.dir, up: -4 }); petals(p, 10); strike(p, { r: 56, mult: 1.25, kb: 110, launch: 60, stop: 0.06, shake: 3 }); }]] },
    dodge: SLIP,

    // 돌개바람: 천천히 나아가며 닿은 상대를 실어 나른다
    skill1: {
      dur: 0.6, chain: 0.42, free: 0.46, ...beat('skill1', 0.2, 0.6, 'heavy'),
      cues: [[0, (p) => { Sound.hiss(300, 1500, 0.5, 0.5, 0.8); FX.light(p.x, p.y, 110, '#b47af0', 0.3, 0.3); }], [0.2, (p) => {
        p.fx('yuri_slash', 0); Sound.swing(3); petals(p, 14); const taken = new Set();
        shoot(p, p.look, { fx: 'yuri_twister', speed: 112, life: 2.3, r: 26, up: 0, ahead: 34, pierce: true,
          each(s, dt) {
            if (Arena.edge(s.x, s.y) < -24) s.life = Math.min(s.life, s.t); if (rand() < dt * 26) { const a = rand(TAU); petal(s.x + Math.cos(a) * 16, s.y + Math.sin(a) * 16, rand(0, 70), { x: -Math.sin(a), y: Math.cos(a) }, 90, 0.6); } if (((s.t * 3) | 0) !== (((s.t - dt) * 3) | 0)) Sound.hiss(500, 1400, 0.22, 0.34, 0.8);
            for (const f of World.targets) {
              if (f === p || taken.has(f) || !f.exposed || f.z > 40 || groundDist(f, s) > 24 + f.r) continue; taken.add(f); const a0 = Math.atan2(f.y - s.y, f.x - s.x); let n = 0;
              if (!f.hold(p, Math.max(0.5, Math.min(0.7, s.life - s.t)), (q, k, t) => { const a = a0 + t * 10; q.x = s.x + Math.cos(a) * 13; q.y = s.y + Math.sin(a) * 9; q.z = Math.min(34, t * 80) + Math.sin(t * 8) * 4; if (t > 0.3 * (n + 1)) { n++; p.sting(q, 0.3, '#cb94f4'); } }, (q) => strike(p, { only: [q], dir: s.v, mult: 1.1, kb: 120, launch: 140, stop: 0.05, big: true, gain: 0 }))) continue;
              Sound.swing(2); FX.light(f.x, f.y, 130, '#b47af0', 0.3, 0.4);
            }
          }, end: (s) => { FX.play('yuri_bloom', s.x, s.y, { up: 20, dur: 0.5 }); Sound.swing(1); } });
      }]],
    },
    // 나비춤: 다시 누르면 세 걸음까지 이어진다
    skill2: danceStep(1), dance2: danceStep(2), dance3: danceStep(3),
    // 하늘춤: 떠올라 바닥 공격을 피하며 움직인다
    skill3: {
      dur: 2.7, chain: 2.5, free: 2.54, pass: true, steer: [0.1, 2.05, 150], seq: [[0, 0.14, 'skill3', 0, 1], [0.14, 2.06, 'skill3', 2, 5, 0, 3], [2.06, 2.24, 'skill3', 5, 5], [2.24, 2.7, 'skill3', 6, 7]], sway: [[0, 0, 5, 0, 0], [0.2, 0, 0, 0, 0], [2.06, 0, 0, 0, 0], [2.26, 0, 7, 0, 0], [2.7, 0, 0, 0, 0]],
      each(p) { p.z = p.t < 2.06 ? easeOut(clamp((p.t - 0.06) / 0.3, 0, 1)) * 48 + Math.sin(p.t * 5) * 3 : Math.max(0, 48 * (1 - ((p.t - 2.06) / 0.18) * ((p.t - 2.06) / 0.18))); if (p.t > 0.2 && p.t < 2.1) petal(p.x + rand(-16, 16), p.y + rand(-10, 10), p.z + rand(0, 30), { x: 0, y: 0 }, 0, 0.7); },
      cues: [[0, (p) => { Sound.jump(); Sound.sparkle(); FX.ring(p.x, p.y, 46, '#cb94f4'); FX.play('yuri_bloom', p.x, p.y, { up: 6, layer: 'under', dur: 0.5 }); FX.play('yuri_petals', 0, 1, { follow: p, loop: true, dur: 2, fade: 0.2 }); }],
        ...Array.from({ length: 8 }, (_, i) => [0.38 + i * 0.21, (p) => { Sound.swing(i % 3); const at = { x: p.x, y: p.y, z: 0 }; FX.play('yuri_spin', at.x, at.y + 2, { dir: i & 1 ? -1 : 1, up: -14, layer: 'under' }); FX.ring(at.x, at.y, 42, '#9455c8', { dur: 0.22, r0: 24, w: 3 }); strike(p, { at, r: 40, mult: 0.42, kb: 30, soft: true, stop: 0.02, shake: 1, gain: 0 }); }]),
        [2.24, (p) => { p.z = 0; Sound.slam(); Sound.sparkle(); FX.play('yuri_bloom', p.x, p.y, { up: 20 }); FX.ring(p.x, p.y, 76, '#cb94f4'); FX.light(p.x, p.y, 200, '#cb94f4', 0.4, 0.5); petals(p, 16); strike(p, { r: 62, mult: 1.5, kb: 215, launch: 130, stop: 0.1, shake: 6, big: true, gain: 0 }); }]],
    },
    // 궁극기 벚꽃 폭풍: 맵 전체에 바람이 분다. 바라보는 쪽을 바꾸면 바람도 따라 돈다
    ult: {
      dur: 0.96, chain: 0.74, free: 0.78, safe: true, seq: [[0, 0.44, 'ult', 0, 2], [0.44, 0.74, 'ult', 3, 5], [0.74, 0.96, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.26, 0, 7, 0, 0], [0.5, 0, 0, 10, 0], [0.74, 0, 3, 0, 0], [0.96, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(0.9); Sound.dark(); Sound.sparkle(); FX.text('CHERRY STORM', p.x, p.y, -60, '#ffd6ee', 2, 1.4); FX.light(p.x, p.y, 240, '#f7a6d6', 1, 0.5); FX.play('yuri_petals', p.x, p.y, { loop: true, dur: 0.9, fade: 0.14 }); }],
        [0.5, (p) => {
          FX.flash = 0.25; Sound.slam(); FX.ring(p.x, p.y, 230, '#f7a6d6', { dur: 0.7, w: 9 }); FX.play('yuri_bloom', p.x, p.y, { up: 26 }); const w = { ...p.look };
          lay(p, { x: p.x, y: p.y, r: 1, life: 5.4, every: 0.45, wait: 0.3,
            each(z, dt) {
              if (p.dead) return false; const k = 1 - Math.exp(-dt * 4); w.x = lerp(w.x, p.look.x, k); w.y = lerp(w.y, p.look.y, k);
              for (const f of World.targets) if (f !== p && f.exposed && !(f.safe > 0)) { const k = 58 * (f.kit?.heft || 1) * dt; f.x += w.x * k; f.y += w.y * k; f.rest = 0; f.blown = World.time + 0.1; }
              for (let i = 0; i < 5; i++) { const a = rand(TAU), r = Math.sqrt(rand()) * 230; petal(Cam.x + Math.cos(a) * r - w.x * 70, Cam.y + Math.sin(a) * r - w.y * 70, rand(4, 110), w, rand(190, 340), rand(0.6, 1.1)); }
              if ((z.tint = (z.tint || 0) - dt) <= 0) { z.tint = 0.5; FX.light(Cam.x, Cam.y, 420, '#e97fc0', 0.8, 0.22); }
              if (rand() < dt * 14) { const a = rand(TAU), r = rand(0, 190), x = Cam.x + Math.cos(a) * r, y = Cam.y + Math.sin(a) * r, h = rand(10, 90), v = { ...w }, n = rand(50, 110); FX.brush('over', 0.34, (g, t, q) => { const s = q * 130, A = Cam.project(x + v.x * s, y + v.y * s, h), B = Cam.project(x + v.x * (s + n), y + v.y * (s + n), h); dotLine(g, A.x, A.y, B.x, B.y, q < 0.5 ? '#ffe9f6' : '#cb94f4', 1, q * 0.6, 1); }); } // 바람결
            },
            tick(z) { Sound.hiss(400, 1500, 0.3, 0.5, 0.7); for (const f of World.targets) if (f !== p && f.exposed && f.z < 60) { p.sting(f, 0.36, '#f7a6d6'); FX.sparks(f.x, f.y, 28, w, 5, BLOSSOM, 0.7); } },
            end() { Sound.slam(); Sound.swing(3); FX.shake = Math.max(FX.shake, 7); for (const f of strike(p, { only: World.targets.filter((q) => q.z < 60), dir: { ...w }, mult: 2.4, kb: 170, launch: 130, stop: 0.1, shake: 8, big: true, gain: 0, near: 0 })) FX.play('yuri_bloom', f.x, f.y, { up: 24 }); } });
        }]],
    },
  },
});
