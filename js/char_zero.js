'use strict';
// Zero: 한 칼의 때를 노리는 검객. 둥근 검기 대신 아주 얇은 칼금을 긋고, 벤 상대에게 칼금을 쌓아 두었다가 칼을 넣으며 한꺼번에 터뜨린다. 기술 이름과 수치는 임시다.

const ZERO_COLORS = ['#ffa088', '#ff3c3c', '#fff2ea', '#bc1624'], ZERO_EDGE = ['#ff3c3c', '#ffffff'];
const sees = (v) => { const q = Cam.toView(v); return Math.atan2(q.y * Cam.sp, q.x); }; // 바닥의 방향이 화면에서 보이는 각도
// 몸 앞을 긋는 칼금. turn: 바라보는 쪽에서 튼 각도(도), len 길이. 같은 자리에 옅은 선을 하나 더 그어 칼이 지나간 결을 남긴다
function slit(p, turn, len, { ahead = 40, up = 25, w = 3, bow = 9, dur = 0.24, wait = 0 } = {}) {
  const at = p.ahead(ahead), a = sees(p.look) + (turn * Math.PI) / 180, layer = layerAt(p.look); bow *= -Math.sign(turn); // 늘 앞쪽으로 휜다
  FX.cut(at.x, at.y, up, a, len, { w, bow, dur, wait, layer, z: p.z, colors: ZERO_EDGE }); FX.cut(at.x, at.y, up - 4, a + 0.06, len * 0.72, { w: 1, bow: bow * 1.7, dur: dur * 0.8, wait: wait + 0.03, layer, z: p.z, colors: ['#bc1624', '#ffa088'] });
}
const gashed = (f) => f.tags.cut?.n || 0; // 상대에게 쌓인 칼금
castKit({
  id: 'zero', name: 'Zero', job: '검객 · 카타나', about: '벨 때마다 상대에게 칼금이 쌓입니다. 때를 기다렸다가 칼을 넣으며 한꺼번에 터뜨립니다.',
  edge: '#8c4450', ghost: '#bc1624', glow: '#ff3c3c', sparks: ZERO_COLORS, cadence: [3.3, 5.2],
  names: { attack: '카타나', skill1: '받아치기', skill2: '차원참', skill3: '납도', ult: '일도양단', dodge: '회피' },
  shout: '단칼에|끝낸다!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#1a0406', '#f01c14', '#ff7448', '#ffc08a'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '0.6초 동안 칼을 들고 기다립니다. 그사이 공격을 받으면 피해 없이 상대의 등 뒤로 지나가며 베어, 서 있던 쪽으로 날립니다.',
    skill2: '칼을 한 번 뽑으면, 잠시 뒤 앞쪽 먼 곳이 수십 개의 칼금으로 베이고 바깥쪽으로 날아갑니다.',
    skill3: '칼집에 칼을 넣는 순간, 상대에게 쌓인 칼금이 모두 터집니다. 많이 쌓일수록 크게 아픕니다.',
    ult: '숨을 멈추고 칼을 쥡니다. 잠시 뒤 세상이 멈추고, 바라보는 쪽 맵 끝까지 단 한 번 벱니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['12 → 12.5 → 15 → 23', '공중 16', '벨 때마다 칼금 +1'],
    skill1: ['28', '칼금 +2'],
    skill2: ['42', '칼금 베기 5.6 × 5', '마지막 14'],
    skill3: ['12 ~ 41', '기본 5', '칼금 하나마다 +7.2 (다섯 개까지)'],
    ult: ['72 ~ 97', '한 번 베기 72', '칼금 하나마다 +5'],
  },
  skills: { skill1: { mp: 15, cd: 4.5 }, skill2: { mp: 25, cd: 6 }, skill3: { mp: 15, cd: 6 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 72, w: 20 }, skill2: { at: 112, r: 46 }, ult: { x0: 0, x1: 300, w: 16 } },
  ai: [['skill3', 0, 400, 0.5, 0.15], ['ult', 30, 200, 0.06, 0.5, 16], ['skill2', 70, 150, 0.08, 0.45, 30], ['attack', 0, 64, 1, 0.48]],
  when: { skill3: () => World.heroes.some((f) => gashed(f) >= 3), skill1: 'guard' }, // guard: 공격이 들어올 때 쓴다
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill2', 'skill3'],
  demo: { skill3: ['atk1', 'atk2', 'atk3', 'skill3'] }, gap: { skill3: 50 },
  // 맞은 상대에게 칼금을 새긴다
  onHit(f, spec, p, tip) { if (spec.cut) tag(f, 'cut', spec.cut, 5, 8, p); },
  // 맞은 자리도 둥근 불꽃 대신 짧은 칼금 하나로 보여 준다
  hitFx(f, x, y, up, push, big) { const a = sees(push) + pick([-1, 1]) * rand(0.5, 1); FX.cut(x, y, up, a, big ? 84 : 52, { w: big ? 4 : 2, dur: big ? 0.3 : 0.2, colors: ZERO_EDGE }); if (big) FX.cut(x, y, up, a + 1.5, 64, { w: 3, dur: 0.24, wait: 0.03, colors: ZERO_EDGE }); },
  actions: {
    // 얇고 긴 칼금을 엇갈려 긋는다
    atk1: { dur: 0.42, chain: 0.25, free: 0.32, ...beat('basic', 0.1, 0.42, 'heavy'), cues: [[0.04, (p) => { p.push(190); Sound.swing(2); }], [0.09, (p) => slit(p, 58, 86)], [0.1, (p) => p.hitFront({ mult: 1.2, x0: -10, x1: 70, w: 20, kb: 60, cut: 1 })]] },
    atk2: { dur: 0.44, chain: 0.26, free: 0.34, ...beat('skill2', 0.11, 0.44, 'rise'), cues: [[0.04, (p) => { p.push(190); Sound.swing(3); }], [0.1, (p) => slit(p, -58, 86)], [0.11, (p) => p.hitFront({ mult: 1.25, x0: -10, x1: 70, w: 20, kb: 60, cut: 1 })]] },
    // 두 선을 겹쳐 긋는다
    atk3: { dur: 0.5, chain: 0.33, free: 0.4, ...beat('skill1', 0.13, 0.5, 'heavy', { cut: [1, 2, 4, 5, 6, 7] }), cues: [[0.07, (p) => { p.push(260); Sound.swing(3); }], [0.11, (p) => { slit(p, 44, 96, { bow: 4 }); slit(p, -44, 96, { bow: 4, wait: 0.05 }); }], [0.13, (p) => p.hitFront({ mult: 1.5, x0: -10, x1: 76, w: 21, kb: 110, cut: 1, stop: 0.07, shake: 3 })]] },
    // 거합: 자세를 낮췄다가 한 걸음에 지나가며 길게 긋는다
    atk4: {
      dur: 0.8, chain: 0.62, free: 0.64, pass: true, halt: false, glide: [0.22, 0.28, 62], seq: [[0, 0.22, 'ult', 0, 3], [0.22, 0.54, 'ult', 4, 5], [0.54, 0.8, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.12, -7, 7, 0, -4], [0.21, -8, 8, 0, -5], [0.26, 12, 5, 0, 8], [0.46, 9, 4, 0, 6], [0.8, 0, 0, 0, 0]],
      cues: [[0.02, (p) => Sound.charge(0.18)], [0.22, (p) => { Sound.flash(); Sound.swing(3); FX.dust(p.x, p.y, 3); }], [0.285, (p) => {
        const v = p.look, mid = p.ahead(-20), gone = p.gone(); FX.cut(mid.x, mid.y, 24, sees(v), 190, { w: 4, dur: 0.34, colors: ZERO_EDGE, layer: 'over' }); FX.cut(mid.x, mid.y, 20, sees(v) + 0.03, 150, { w: 1, dur: 0.3, colors: ['#bc1624', '#ffa088'] });
        strike(p, { x0: -gone - 14, x1: 58, w: 21, mult: 2.3, kb: 170, launch: 120, cut: 1, stop: 0.13, shake: 6, big: true, gain: 6 });
      }]],
    },
    // 공중에서 아래로 내리긋는다
    airAtk: { dur: 0.5, chain: 0.5, free: 0.5, seq: [[0, 0.12, 'skill2', 1, 2], [0.12, 0.5, 'skill2', 3, 5]], sway: [[0, 0, 0, 0, 0], [0.1, -8, 0, 4, -3], [0.15, 11, 3, 0, 7], [0.5, 6, 2, 0, 4]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 110); Sound.swing(2); }], [0.13, (p) => { p.vz = -230; slit(p, 74, 96, { up: 18 }); strike(p, { x0: -14, x1: 66, w: 22, mult: 1.6, kb: 120, launch: 90, cut: 1, stop: 0.07, shake: 4 }); }]] },
    dodge: SLIP,

    // 받아치기: 칼을 들고 기다린다. 그동안 맞으면 counter 로 이어진다
    skill1: {
      dur: 0.82, chain: 0.74, free: 0.76, seq: [[0, 0.08, 'skill1', 1, 1], [0.08, 0.66, 'skill1', 2, 2], [0.66, 0.82, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.08, -5, 7, 0, -2], [0.6, -5, 7, 0, -2], [0.82, 0, 0, 0, 0]],
      parry: [0.03, 0.64],
      cues: [[0.02, (p) => {
        Sound.tone('triangle', 2100, 2000, 0.22, 0.4); FX.light(p.x, p.y, 110, '#ff3c3c', 0.6, 0.3);
        const act = p.act; FX.brush('over', 0.62, (g, t, k) => { // 칼날을 따라 빛이 흐른다
          if (p.act !== act) return false; const c = Cam.project(p.x, p.y, p.z), a = sees(p.look) + 1.1, ux = Math.cos(a) * 24, uy = Math.sin(a) * 24, x = c.x + Cam.toView(p.look).x * 11, y = c.y - 24;
          dotLine(g, x - ux, y - uy, x + ux, y + uy, '#bc1624', 3); dotLine(g, x - ux, y - uy, x + ux, y + uy, '#fff2ea', 1); const q = (t * 2.6) % 1; dotLine(g, x - ux + ux * 2 * q, y - uy + uy * 2 * q - 3, x - ux + ux * 2 * q, y - uy + uy * 2 * q + 4, '#ffffff', 3);
        });
      }]],
      parried(p, foe) {
        World.lag(0.55, foe); World.hitStop(0.09, [p, foe]); if (p.mine || foe.mine || !World.online) FX.shake = Math.max(FX.shake, 5); FX.play('zero_parry', p.x + p.look.x * 12, p.y + p.look.y * 12, { up: 6 }); FX.text('PARRY', p.x, p.y, 66, '#fff2ea', 2, 0.9); FX.light(p.x, p.y, 190, '#fff2ea', 0.4, 0.6); Sound.just(); Sound.hit(true);
        p.cd.skill1 = Math.min(p.cd.skill1, 2); p.safe = 0.5; const far = groundDist(p, foe); if (far < 260) p.turnTo({ x: foe.x - p.x, y: foe.y - p.y }); p.foe = far < 260 ? foe : null; p.start('counter');
      },
    },
    // 맞받아 벤다: 상대를 지나쳐 등 뒤에 선다
    counter: {
      dur: 0.66, chain: 0.44, free: 0.48, safe: true, pass: true, seq: [[0, 0.1, 'skill1', 3, 3], [0.1, 0.42, 'skill1', 4, 5], [0.42, 0.66, 'skill1', 6, 7]], sway: [[0, -6, 6, 0, -3], [0.1, 12, 5, 0, 7], [0.34, 9, 5, 0, 5], [0.66, 0, 0, 0, 0]],
      cues: [[0.1, (p) => {
        const f = p.foe, x0 = p.x, y0 = p.y; FX.ghost(p, 'ghost', p.pose, 0.3);
        if (f && !f.dead) { const d = groundDist(p, f) || 1, v = { x: (f.x - p.x) / d, y: (f.y - p.y) / d }; p.x = f.x + v.x * 34; p.y = f.y + v.y * 34; } else { const at = p.ahead(110); p.x = at.x; p.y = at.y; }
        Arena.keepIn(p, 8); const mx = (x0 + p.x) / 2, my = (y0 + p.y) / 2, v = { x: p.x - x0, y: p.y - y0 }, len = Math.hypot(v.x, v.y) || 1;
        for (let i = 1; i < 5; i++) FX.ghost({ ...p, x: lerp(x0, p.x, i / 5), y: lerp(y0, p.y, i / 5), turn: 1 }, 'ghost', p.pose, 0.2 + i * 0.03);
        Sound.flash(); Sound.swing(3); FX.cut(mx, my, 24, sees(v), len + 90, { w: 5, dur: 0.42, colors: ZERO_EDGE }); FX.dust(p.x, p.y, 3);
        const foes = World.targets.filter((o) => { if (o === p || !o.exposed) return false; const dx = o.x - x0, dy = o.y - y0, a = (dx * v.x + dy * v.y) / len; return a > -20 && a < len + 20 && Math.abs(dx * v.y - dy * v.x) / len < 30; });
        if (foes.length) strike(p, { only: foes, dir: { x: -v.x / len, y: -v.y / len }, mult: 2.8, kb: 250, launch: 120, cut: 2, stop: 0.12, shake: 6, big: true, gain: 8 });
      }]],
    },

    // 차원참: 한 번 뽑은 칼이 조금 뒤 먼 곳에서 수십 개의 칼금으로 나타난다
    skill2: {
      dur: 0.72, chain: 0.5, free: 0.54, seq: [[0, 0.14, 'skill2', 1, 2], [0.14, 0.46, 'skill2', 3, 5], [0.46, 0.72, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.12, -8, 6, 0, -3], [0.17, 9, 3, 0, 5], [0.4, 6, 2, 0, 3], [0.72, 0, 0, 0, 0]],
      cues: [[0, () => Sound.charge(0.12)], [0.14, (p) => {
        const at = { ...p.ahead(112), z: 0 }, R = 46, away = { ...p.look }; slit(p, 20, 74, { w: 2 }); Sound.flash();
        FX.brush('over', 0.34, (g, t, k) => { // 베일 자리가 어둡게 일그러진다
          const c = Cam.project(at.x, at.y, 24), r = R * easeOut(Math.min(1, k * 1.6)); g.fillStyle = '#10030a'; for (let y = -r; y <= r; y++) { const w = Math.sqrt(r * r - y * y); for (let x = -w; x <= w; x++) if (bayer((c.x + x) | 0, (c.y + y) | 0) < 0.2 + k * 0.3) g.fillRect(Math.round(c.x + x), Math.round(c.y + y), 1, 1); }
        });
        for (let i = 0; i < 16; i++) { const a = rand(TAU), r = rand(0, 20), x = at.x + Math.cos(a) * r, y = at.y + Math.sin(a) * r; FX.cut(x, y, 24 + rand(-16, 16), rand(-0.9, 0.9) + (i & 1 ? 0 : 1.2), rand(78, 126), { w: i % 4 ? 2 : 4, dur: 0.3, wait: 0.22 + i * 0.02, colors: i % 3 ? ZERO_EDGE : ['#bc1624', '#ffa088'] }); }
        for (let i = 0; i < 5; i++) FX.after(0.22 + i * 0.065, () => { Sound.swing(i % 4); FX.light(at.x, at.y, 150, '#ff3c3c', 0.16, 0.45); strike(p, { at, r: R, mult: 0.56, kb: 0, stun: 0.34, soft: true, stop: 0.02, shake: 2, gain: 0, cut: i === 0 ? 1 : 0, near: R + 20 }); });
        FX.after(0.6, () => { Sound.slam(); Sound.flash(); FX.cut(at.x, at.y, 24, sees(p.look) + 0.9, 190, { w: 6, dur: 0.34, colors: ZERO_EDGE }); FX.play('zero_shard', at.x, at.y, { dur: 0.6 }); FX.light(at.x, at.y, 200, '#fff2ea', 0.3, 0.6); strike(p, { at, r: R + 4, dir: away, mult: 1.4, kb: 255, launch: 130, stop: 0.1, shake: 6, big: true, cut: 1, gain: 0 }); });
      }]],
    },

    // 납도: 칼을 넣는 소리와 함께, 쌓인 칼금이 어디에 있든 모두 터진다
    skill3: {
      dur: 0.86, chain: 0.66, free: 0.7, seq: [[0, 0.44, 'skill3', 0, 3], [0.44, 0.66, 'skill3', 4, 5], [0.66, 0.86, 'skill3', 6, 7]], sway: [[0, 2, 2, 0, 0], [0.3, -3, 7, 0, 0], [0.42, -4, 9, 0, 0], [0.47, 0, 3, 0, 0], [0.86, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(0.5); Sound.hiss(1800, 5200, 0.25, 0.36, 3); FX.cut(0, 0, 20, sees(p.look) + 2.6, 46, { w: 2, dur: 0.44, follow: p, colors: ZERO_EDGE }); }],
        [0.44, (p) => {
          Sound.tone('square', 2600, 900, 0.35, 0.05); Sound.tone('triangle', 1800, 1750, 0.3, 0.3); FX.sparks(p.x, p.y, 18, p.look, 5, ZERO_COLORS, 0.5);
          const foes = World.targets.filter((f) => gashed(f) && f.tags.cut.by === p && (f.exposed || f.state === 'held')); if (!foes.length) { FX.text('...', p.x, p.y, 62, COLOR.silver); p.cd.skill3 = Math.min(p.cd.skill3, 1.5); return; }
          for (const f of foes) {
            const n = gashed(f); delete f.tags.cut;
            for (let i = 0; i < n * 2; i++) FX.cut(0, 0, 26 + rand(-12, 12), (i & 1 ? 0.8 : -0.8) + rand(-0.4, 0.4), rand(60, 84) + n * 7, { follow: f, w: 3, dur: 0.28, wait: i * 0.025, colors: ZERO_EDGE });
            FX.after(n * 0.05, () => { if (f.dead) return; Sound.slam(); Sound.flash(); FX.play('zero_shard', f.x, f.y, { up: Math.max(0, f.z), dur: 0.65 }); FX.light(f.x, f.y, 160 + n * 16, '#ff3c3c', 0.4, 0.6); strike(p, { only: [f], dir: { x: -f.look?.x || 0.1, y: -f.look?.y || 0 }, mult: 0.5 + n * 0.72, kb: n > 2 ? 250 : 160, launch: n > 2 ? 110 + n * 14 : 0, stun: 0.5, stop: 0.06 + n * 0.02, shake: 3 + n, big: n > 2, gain: 0 }); });
          }
        }]],
    },

    /* 궁극기 일도양단: 숨을 멈춘 뒤, 모두가 멈춘 사이 바라보는 쪽 끝까지 한 번 긋는다. 잠깐의 정적이 지나고 나서야 베인다 */
    ult: {
      dur: 2.3, chain: 2.06, free: 2.1, safe: true, seq: [[0, 0.52, 'ult', 0, 2], [0.52, 0.62, 'ult', 3, 3], [0.62, 1.1, 'ult', 4, 5], [1.1, 1.3, 'ult', 6, 7], [1.3, 1.9, 'skill3', 0, 4], [1.9, 2.3, 'skill3', 5, 7]], sway: [[0, 0, 0, 0, 0], [0.3, -6, 9, 0, -3], [0.6, -8, 11, 0, -5], [0.66, 12, 6, 0, 8], [1.44, 11, 6, 0, 8], [1.8, -3, 7, 0, 0], [2.3, 0, 0, 0, 0]],
      cues: [[0, (p) => {
        FX.darken(1.9); Sound.dark(); Sound.charge(0.55); FX.text('ONE CUT', p.x, p.y, -60, '#fff2ea', 2, 1.2); FX.light(p.x, p.y, 120, '#ff3c3c', 1, 0.4); FX.play('zero_flame', 0, 1, { follow: p, layer: 'under', loop: true, dur: 0.6, fade: 0.1 });
        const v = { ...p.look }, from = { x: p.x, y: p.y }; FX.brush('ground', 0.62, (g, t, k) => { const a = Cam.project(from.x - v.x * 20, from.y - v.y * 20), b = Cam.project(from.x + v.x * 460, from.y + v.y * 460); dotLine(g, a.x, a.y, b.x, b.y, '#7a1018', 1 + k * 9, 0, easeOut(Math.min(1, k * 1.5))); dotLine(g, a.x, a.y, b.x, b.y, '#ff3c3c', 1, 0, easeOut(Math.min(1, k * 1.5))); });
      }],
      [0.62, (p) => {
        const v = { ...p.look }, a = Cam.project(p.x - v.x * 60, p.y - v.y * 60, 24), b = Cam.project(p.x + v.x * 520, p.y + v.y * 520, 24), from = { x: p.x, y: p.y };
        World.still = { t: 0.82, by: p }; Sound.flash(); Sound.swing(3); p.cutLine = { from, v, foes: World.targets.filter((f) => { const dx = f.x - from.x, dy = f.y - from.y, s = dx * v.x + dy * v.y; return f !== p && !f.dead && s > -14 && Math.abs(dy * v.x - dx * v.y) < 17 + f.r; }) };
        FX.brush('under', 0.84, (g, t, k) => { g.globalAlpha = k > 0.9 ? 0.5 : 0.88; g.fillStyle = '#070206'; g.fillRect(0, 0, View.w, View.h); g.globalAlpha = 1; }); // 세상이 검게 멈춘다
        FX.brush('top', 0.84, (g, t, k) => { const to = Math.min(1, t / 0.07), w = t < 0.12 ? 12 - t * 60 : 4 - k * 2.6; dotLine(g, a.x, a.y, b.x, b.y, '#ff3c3c', (s) => (w + 3) * Math.min(1, s * 14), 0, to); dotLine(g, a.x, a.y, b.x, b.y, '#ffffff', (s) => w * Math.min(1, s * 14), 0, to); });
        const c = Cam.project(p.x, p.y, 24); FX.brush('top', 0.13, (g) => { const fr = Art.fx.zero_frame.faces.S; drawPart(g, fr[2], Math.round(c.x), Math.round(c.y)); }); p.jolt(5);
      }],
      [1.45, (p) => {
        const { from, v, foes } = p.cutLine, c = Cam.project(from.x, from.y, 24), d = Cam.project(from.x + v.x * 100, from.y + v.y * 100, 24);
        FX.flash = 0.5; Sound.slam(); Sound.crumble(); Sound.flash(); p.jolt(13); FX.split = { x: c.x, y: c.y, a: Math.atan2(d.y - c.y, d.x - c.x), t: 0, dur: 0.5, by: 18 };
        for (let i = 1; i < 9; i++) { const x = from.x + v.x * i * 46, y = from.y + v.y * i * 46; if (Arena.edge(x, y) < 0) break; FX.after(i * 0.02, () => { FX.debris(x, y, ['#ff3c3c', '#bc1624', '#61566d'], 7); FX.light(x, y, 130, '#ff3c3c', 0.5, 0.5); FX.dust(x, y, 2); }); }
        World.still = null; for (const f of foes) { const n = gashed(f); delete f.tags.cut; strike(p, { only: [f], dir: v, mult: 7.2 + n * 0.5, kb: 260, launch: 230, stop: 0.18, shake: 13, big: true, gain: 0 }); for (let i = 0; i < 3; i++) FX.cut(0, 0, 26, sees(v) + rand(-0.14, 0.14), 150, { follow: f, w: 5, dur: 0.4, wait: i * 0.05, colors: ZERO_EDGE }); FX.play('zero_shard', f.x, f.y, { dur: 0.7 }); }
      }]],
    },
  },
});
