'use strict';
// 프로스트: 얼음 검으로 상대를 느리게 하고 얼린다. 기술 이름과 수치는 임시다.

const FROST_COLORS = ['#d4f2ff', '#88d0ff', '#ffffff', '#3c94e4'];
// 얼음 가시 하나가 바닥에서 솟는다
const spike = (p, x, y, dir = 1, dur = 0.75) => { FX.play('frost_spike', x, y, { dir, dur, layer: layerAt({ x: x - p.x, y: y - p.y }) }); FX.light(x, y, 90, '#88d0ff', 0.2, 0.35); };
// 얼렸던 상대가 깨져 나온다
const shatter = (f) => { FX.play('frost_shatter', f.x, f.y, { dir: f.dir, dur: 0.6 }); Sound.crackle(); };
castKit({
  id: 'frost', name: '프로스트', job: '빙결 검사 · 얼음 검', about: '베인 상대를 느려지게 하고, 줄지어 솟는 얼음으로 띄우고 얼립니다.',
  edge: '#6f8fc0', ghost: '#3c94e4', glow: '#88d0ff', sparks: FROST_COLORS, cadence: [3.5, 5.3],
  names: { attack: '얼음 검', skill1: '쌍빙참', skill2: '서릿길', skill3: '빙벽', ult: '절대영도', dodge: '회피' },
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '앞으로 미끄러져 들어가며 두 번 벱니다. 맞은 상대는 느려집니다.',
    skill2: '앞쪽으로 얼음 가시가 줄지어 솟습니다. 맞은 상대는 높이 뜨고 느려집니다.',
    skill3: '바로 앞에 얼음벽을 세워 가까운 상대를 얼립니다. 잠시 뒤 벽이 깨지며 한 번 더 피해를 줍니다.',
    ult: '둘레의 상대를 모두 얼린 다음, 얼음 숲을 세웠다가 한꺼번에 깨뜨립니다.',
  },
  skills: { skill1: { mp: 25, cd: 5 }, skill2: { mp: 30, cd: 7 }, skill3: { mp: 30, cd: 11 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 60, w: 21 }, skill1: { x0: 0, x1: 120, w: 28 }, skill2: { x0: 0, x1: 210, w: 20 }, skill3: { at: 62, r: 54 }, ult: { r: 138 } },
  ai: [['ult', 0, 100, 0.3, 0.7], ['skill3', 20, 90, 0.1, 0.5, 34], ['skill1', 0, 110, 0.12, 0.5], ['skill2', 60, 195, 0.05, 0.6, 22], ['attack', 0, 54, 1, 0.44]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill3'],
  actions: {
    atk1: { dur: 0.38, chain: 0.21, free: 0.29, ...beat('basic', 0.08, 0.38), cues: [[0.03, (p) => { p.push(200); Sound.swing(0); }], [0.06, (p) => p.fx('frost_slash', -6)], [0.08, (p) => p.hitFront({ mult: 0.92, x0: -10, x1: 58, w: 20, kb: 70 })]] },
    atk2: { dur: 0.4, chain: 0.22, free: 0.3, ...beat('skill1', 0.09, 0.4, 'rise'), cues: [[0.03, (p) => { p.push(180); Sound.swing(1); }], [0.06, (p) => p.fx('frost_slash', -6, { flip: 27 })], [0.09, (p) => p.hitFront({ mult: 1, x0: -10, x1: 58, w: 20, kb: 80 })]] },
    atk3: { dur: 0.5, chain: 0.32, free: 0.4, ...beat('skill3', 0.11, 0.5, 'heavy'), cues: [[0.06, (p) => { p.push(260); Sound.swing(3); }], [0.07, (p) => p.fx('frost_cross', -28, { dur: 0.5 })], [0.13, (p) => p.hitFront({ mult: 1.35, x0: -10, x1: 64, w: 23, kb: 130, chill: 1, stop: 0.07, shake: 3 })]] },
    // 마무리: 내려 베며 얼음 조각을 쏘아 보낸다
    atk4: {
      dur: 0.72, chain: 0.56, free: 0.58, ...beat('skill2', 0.17, 0.72, 'heavy'),
      cues: [[0.08, (p) => { p.push(260); Sound.swing(2); }], [0.13, (p) => p.fx('frost_slash', 0)], [0.17, (p) => { Sound.ice(); p.hitFront({ mult: 1.3, x0: -10, x1: 60, w: 22, kb: 190, launch: 120, chill: 1.5, stop: 0.1, shake: 5, big: true, gain: 5 }); shoot(p, p.look, { fx: 'frost_lance', speed: 430, life: 0.38, r: 10, up: 22, ahead: 40, pierce: true, trail: FROST_COLORS, end: (s) => FX.play('frost_flakes', s.x, s.y, { up: -24, dur: 0.5 }), spec: { mult: 0.8, kb: 150, launch: 90, chill: 1.5, gain: 2 } }); }]],
    },
    airAtk: { dur: 0.46, chain: 0.46, free: 0.46, seq: [[0, 0.1, 'skill1', 1, 2], [0.1, 0.46, 'skill1', 3, 5]], sway: [[0, 0, 0, 0, 0], [0.08, -6, 0, 3, -3], [0.13, 9, 3, 0, 6], [0.46, 4, 1, 0, 3]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); Sound.swing(2); }], [0.1, (p) => { p.fx('frost_slash', -4, { up: -8 }); Sound.ice(); strike(p, { x0: -14, x1: 60, w: 23, mult: 1.35, kb: 120, launch: 70, chill: 1, stop: 0.06, shake: 3 }); }]] },
    dodge: SLIP,
    // 쌍빙참: 미끄러져 들어가며 두 번 벤다
    skill1: {
      dur: 0.84, chain: 0.62, free: 0.66, safe: true, halt: true, glide: [0.1, 0.24, 76], seq: [[0, 0.1, 'skill1', 1, 2], [0.1, 0.3, 'skill1', 3, 5], [0.3, 0.38, 'skill2', 1, 2], [0.38, 0.62, 'skill2', 3, 5], [0.62, 0.84, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.09, -6, 4, 0, -3], [0.2, 9, 3, 0, 6], [0.31, -4, 2, 2, 1], [0.4, 10, 4, 0, 9], [0.58, 7, 3, 0, 7], [0.84, 0, 0, 0, 0]],
      cues: [[0.08, (p) => { FX.dust(p.x, p.y, 3); Sound.ice(); }], [0.2, (p) => { p.fx('frost_slash', -2); Sound.swing(2); }], [0.23, (p) => p.hitFront({ mult: 0.9, x0: -30, x1: 62, w: 26, kb: 20, stun: 0.5, chill: 1.5, gain: 0 })], [0.34, (p) => { p.fx('frost_cross', -22, { dur: 0.62 }); Sound.swing(3); }],
        [0.42, (p) => { const at = p.ahead(38); FX.play('frost_flakes', at.x, at.y, { up: -20, dur: 0.6 }); FX.light(at.x, at.y, 170, '#88d0ff', 0.35, 0.5); Sound.crackle(); p.hitFront({ mult: 1.5, x0: -12, x1: 74, w: 28, kb: 190, launch: 130, chill: 2, stop: 0.11, shake: 6, big: true, gain: 0 }); }]],
    },
    // 서릿길: 앞쪽으로 얼음 가시가 차례로 솟는다
    skill2: {
      dur: 0.84, chain: 0.6, free: 0.64, ...beat('skill2', 0.22, 0.84, 'heavy'),
      cues: [[0, (p) => { Sound.charge(0.18); FX.light(p.x, p.y, 120, '#88d0ff', 0.24, 0.35); }], [0.22, (p) => {
        const v = { ...p.look }, from = { x: p.x, y: p.y }, hit = []; p.fx('frost_slash', 0); Sound.slam(); p.jolt(3);
        for (let i = 0; i < 6; i++) FX.after(i * 0.05, () => {
          const s = i & 1 ? 7 : -7, x = from.x + v.x * (34 + i * 33) - v.y * s, y = from.y + v.y * (34 + i * 33) + v.x * s; if (Arena.edge(x, y) < 2) return;
          spike(p, x, y, i & 1 ? 1 : -1); FX.dust(x, y, 2); Sound.ice(); hit.push(...strike(p, { at: { x, y, z: 0 }, dir: v, r: 23, mult: 2, kb: 70, launch: 190, chill: 2, skip: hit, stop: 0.05, shake: 4, big: true, gain: 0, near: 44 }));
        });
      }]],
    },
    // 빙벽: 앞을 가로막는 얼음이 솟아 가까운 상대를 얼리고, 잠시 뒤 함께 깨진다
    skill3: {
      dur: 0.8, chain: 0.56, free: 0.6, ...beat('skill3', 0.2, 0.8, 'cast'),
      cues: [[0, (p) => { Sound.charge(0.16); FX.light(p.x, p.y, 130, '#88d0ff', 0.3, 0.35); }], [0.2, (p) => {
        const v = { ...p.look }, at = p.ahead(62); Sound.slam(); Sound.ice(); p.jolt(4); FX.play('frost_ring', at.x, at.y, { layer: 'ground' });
        for (let i = -2; i <= 2; i++) { const x = at.x - v.y * i * 25 - v.x * Math.abs(i) * 7, y = at.y + v.x * i * 25 - v.y * Math.abs(i) * 7; FX.after(Math.abs(i) * 0.04, () => { if (Arena.edge(x, y) > 2) spike(p, x, y, i < 0 ? -1 : 1, 1.15); }); }
        const foes = strike(p, { at: { ...at, z: 0 }, dir: v, r: 56, mult: 1.2, kb: 10, stun: 0.95, chill: 2.6, stop: 0.08, shake: 5, gain: 0 });
        FX.after(0.84, () => { Sound.crackle(); FX.play('frost_flakes', at.x, at.y, { up: -24 }); strike(p, { at: { ...at, z: 0 }, r: 58, skip: foes, mult: 1.4, kb: 140, launch: 110, chill: 2, gain: 0 }); if (foes.length) { for (const f of foes) shatter(f); strike(p, { only: foes, dir: v, mult: 1.6, kb: 170, launch: 150, chill: 2, stop: 0.1, shake: 6, big: true, gain: 0 }); } });
      }]],
    },
    // 궁극기 절대영도: 둘레를 모두 얼리고, 얼음 숲이 솟았다가 한꺼번에 깨진다
    ult: {
      dur: 2.6, chain: 2.34, free: 2.4, safe: true, seq: [[0, 0.5, 'ult', 1, 2], [0.5, 1.1, 'ult', 3, 5, 2], [1.1, 1.8, 'skill3', 3, 3], [1.8, 1.92, 'skill1', 1, 2], [1.92, 2.3, 'skill1', 3, 5], [2.3, 2.6, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.44, 0, 7, 0, 0], [0.62, 0, 0, 12, 0], [1, 0, 0, 12, 0], [1.14, 0, 7, 0, 0], [1.7, 0, 6, 0, 0], [1.88, -7, 0, 4, -3], [1.94, 10, 5, 0, 7], [2.3, 7, 4, 0, 6], [2.6, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(2.1); Sound.dark(); Sound.charge(0.48); FX.play('frost_ring', p.x, p.y + 1, { layer: 'ground' }); FX.play('frost_flakes', p.x, p.y, { up: -10, dur: 0.9 }); FX.light(p.x, p.y, 240, '#88d0ff', 2, 0.5); FX.text('ABSOLUTE ZERO', p.x, p.y, -60, '#d4f2ff', 2, 1.4); }],
        [0.5, (p) => { Sound.ice(); Sound.slam(); FX.play('frost_nova', p.x, p.y + 1, { layer: 'under', dur: 1.9 }); FX.flash = 0.2; strike(p, { r: 136, mult: 1.2, kb: 0, stun: 1.5, chill: 3.5, stop: 0.1, shake: 6, gain: 0 }); }],
        ...[[0.66, 6, 58, 0], [0.84, 9, 92, 0.5], [1.02, 12, 124, 0]].map(([t, n, r, turn]) => [t, (p) => { Sound.ice(); p.jolt(4); ringOut(p, n, r, (x, y, v, i) => { if (Arena.edge(x, y) > 2) { FX.play('frost_spike', x, y, { dir: i & 1 ? 1 : -1, dur: 2.4 - t, layer: layerAt(v) }); FX.light(x, y, 80, '#88d0ff', 0.2, 0.3); } }, turn); strike(p, { r: 136, mult: 0.7, kb: 0, stun: 1.2, chill: 3, soft: true, stop: 0.03, shake: 3, gain: 0 }); }]),
        [1.93, (p) => {
          FX.flash = 0.4; Sound.slam(); Sound.crackle(); p.fx('frost_cross', -20); FX.play('frost_ring', p.x, p.y + 2, { layer: 'ground' });
          ringOut(p, 6, 80, (x, y, v, i) => { FX.play('frost_shatter', x, y, { dir: i & 1 ? 1 : -1, layer: layerAt(v), dur: 0.7 }); FX.play('frost_flakes', x, y, { up: -16, layer: layerAt(v) }); });
          FX.light(p.x, p.y, 300, '#d4f2ff', 0.8, 0.6); FX.debris(p.x, p.y, FROST_COLORS, 34); strike(p, { r: 140, mult: 4.2, kb: 220, launch: 220, chill: 2, stop: 0.17, shake: 12, big: true, gain: 0 });
        }]],
    },
  },
});
