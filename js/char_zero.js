'use strict';
// 제로: 한 번에 크게 베는 사무라이. 기술 이름과 수치는 임시다.

const ZERO_COLORS = ['#ffa088', '#ff3c3c', '#fff2ea', '#bc1624'];
castKit({
  id: 'zero', name: '제로', job: '사무라이 · 카타나', about: '느리지만 한 칼이 무겁습니다. 숨을 멈추고 긴 거리를 한 번에 벱니다.',
  edge: '#8c4450', ghost: '#bc1624', glow: '#ff3c3c', sparks: ZERO_COLORS, cadence: [3.3, 5.2],
  names: { attack: '카타나', skill1: '참월', skill2: '십자베기', skill3: '발도', ult: '혈풍난무', dodge: '회피' },
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '카타나를 크게 휘둘러 붉은 초승달을 날립니다. 초승달은 상대를 뚫고 지나갑니다.',
    skill2: '앞으로 파고들며 두 번 벱니다. 두 번째에 맞은 상대는 크게 날아갑니다.',
    skill3: '숨을 고른 다음 앞쪽 긴 줄을 단번에 벱니다. 맞은 상대는 잠시 뒤 한 번 더 베입니다.',
    ult: '몰아치듯 베며 초승달을 사방으로 날리고, 마지막에 둘레를 통째로 벱니다.',
  },
  skills: { skill1: { mp: 20, cd: 4 }, skill2: { mp: 25, cd: 6 }, skill3: { mp: 35, cd: 9 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 64, w: 22 }, skill1: { x0: 0, x1: 180, w: 24 }, skill2: { x0: 0, x1: 120, w: 30 }, skill3: { x0: 0, x1: 200, w: 18 }, ult: { r: 130 } },
  ai: [['ult', 0, 90, 0.3, 0.7], ['skill3', 50, 185, 0.05, 0.7, 20], ['skill2', 0, 105, 0.12, 0.55], ['skill1', 60, 170, 0.06, 0.55, 24], ['attack', 0, 58, 1, 0.48]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill2', 'skill3'],
  actions: {
    atk1: { dur: 0.42, chain: 0.25, free: 0.32, ...beat('basic', 0.1, 0.42, 'heavy'), cues: [[0.04, (p) => { p.push(200); Sound.swing(0); }], [0.07, (p) => p.fx('zero_slash', -2)], [0.1, (p) => p.hitFront({ mult: 1.2, x0: -10, x1: 64, w: 21, kb: 80 })]] },
    atk2: { dur: 0.44, chain: 0.26, free: 0.34, ...beat('skill1', 0.11, 0.44, 'rise'), cues: [[0.04, (p) => { p.push(200); Sound.swing(1); }], [0.08, (p) => p.fx('zero_slash', -2, { flip: 27 })], [0.11, (p) => p.hitFront({ mult: 1.3, x0: -10, x1: 64, w: 21, kb: 90 })]] },
    atk3: { dur: 0.52, chain: 0.34, free: 0.42, ...beat('skill3', 0.13, 0.52, 'heavy'), cues: [[0.07, (p) => { p.push(320); Sound.swing(3); FX.dust(p.x - p.look.x * 14, p.y - p.look.y * 14, 2); }], [0.11, (p) => p.fx('zero_thrust', -14)], [0.13, (p) => p.hitFront({ mult: 1.5, x0: -10, x1: 84, w: 17, kb: 150, stop: 0.07, shake: 3 })]] },
    // 머리 위에서 내려친다
    atk4: {
      dur: 0.78, chain: 0.6, free: 0.62, seq: [[0, 0.18, 'skill2', 1, 2], [0.18, 0.5, 'skill2', 3, 5], [0.5, 0.78, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.14, -8, 0, 7, -4], [0.19, 12, 6, 0, 9], [0.4, 9, 5, 0, 8], [0.78, 0, 0, 0, 0]],
      cues: [[0.1, (p) => { p.push(380); Sound.swing(2); }], [0.17, (p) => p.fx('zero_cleave', 4)], [0.2, (p) => { const at = p.ahead(48); p.burst('zero_crash', 46); FX.debris(at.x, at.y, [COLOR.slate, '#bc1624'], 10); Sound.slam(); p.hitFront({ mult: 2.6, x0: -12, x1: 86, w: 22, kb: 220, launch: 140, stop: 0.13, shake: 7, big: true, gain: 6 }); }]],
    },
    // 공중에서 내려찍는다
    airAtk: { dur: 0.5, chain: 0.5, free: 0.5, seq: [[0, 0.12, 'skill2', 1, 2], [0.12, 0.5, 'skill2', 3, 5]], sway: [[0, 0, 0, 0, 0], [0.1, -8, 0, 4, -3], [0.15, 11, 3, 0, 7], [0.5, 6, 2, 0, 4]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 110); Sound.swing(2); }], [0.13, (p) => { p.vz = -230; p.fx('zero_cleave', 2, { up: -4 }); strike(p, { x0: -14, x1: 62, w: 23, mult: 1.6, kb: 140, launch: 90, stop: 0.07, shake: 4 }); }]] },
    dodge: SLIP,
    // 참월: 크게 휘둘러 붉은 초승달을 날린다
    skill1: {
      dur: 0.68, chain: 0.5, free: 0.54, ...beat('skill1', 0.22, 0.68, 'heavy'),
      cues: [[0, (p) => { Sound.charge(0.2); FX.light(p.x, p.y, 120, '#ff3c3c', 0.24, 0.35); }], [0.2, (p) => { p.push(240); p.fx('zero_slash', 2); Sound.swing(3); FX.dust(p.x, p.y, 3); }],
        [0.22, (p) => { Sound.flash(); p.hitFront({ mult: 1, x0: -10, x1: 40, w: 22, kb: 60, gain: 0 }); for (const [u, l] of [[0, 0.44], [7, 0.44]]) shoot(p, p.look, { fx: 'zero_arc', speed: 380, life: l, r: u ? 4 : 20, up: u, ahead: 12 - u, pierce: true, trail: ZERO_COLORS, spec: u ? { mult: 0, kb: 0, gain: 0, only: [] } : { mult: 1.9, kb: 170, launch: 70, stop: 0.06, shake: 4, gain: 0 } }); }]],
    },
    // 십자베기: 파고들며 두 번 베고, 겹친 자리가 터진다
    skill2: {
      dur: 0.86, chain: 0.64, free: 0.68, safe: true, halt: true, glide: [0.1, 0.22, 74], seq: [[0, 0.1, 'skill2', 1, 2], [0.1, 0.28, 'skill2', 3, 5], [0.28, 0.36, 'skill1', 1, 2], [0.36, 0.62, 'skill1', 3, 5], [0.62, 0.86, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.09, -7, 5, 0, -3], [0.2, 9, 3, 0, 5], [0.3, -4, 1, 2, 2], [0.38, 11, 4, 0, 9], [0.56, 8, 4, 0, 8], [0.86, 0, 0, 0, 0]],
      cues: [[0.08, (p) => { FX.dust(p.x, p.y, 3); Sound.flash(); }], [0.18, (p) => p.fx('zero_cross', -26, { dur: 0.7 })], [0.22, (p) => { Sound.swing(2); p.hitFront({ mult: 1, x0: -30, x1: 62, w: 28, kb: 20, stun: 0.5, gain: 0 }); }],
        [0.36, (p) => { Sound.swing(3); FX.light(p.ahead(34).x, p.ahead(34).y, 180, '#ff3c3c', 0.35, 0.5); p.hitFront({ mult: 2.2, x0: -12, x1: 74, w: 30, kb: 220, launch: 140, stop: 0.12, shake: 7, big: true, gain: 0 }); }]],
    },
    // 발도: 칼집에 넣고 숨을 멈췄다가, 앞쪽 긴 줄을 단번에 벤다
    skill3: {
      dur: 1.06, chain: 0.84, free: 0.88, seq: [[0, 0.4, 'skill3', 1, 2], [0.4, 0.76, 'skill3', 3, 5], [0.76, 1.06, 'skill3', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.16, -4, 7, 0, -3], [0.38, -5, 8, 0, -4], [0.42, 12, 4, 0, 11], [0.7, 9, 4, 0, 10], [1.06, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(0.6); Sound.charge(0.36); FX.play('zero_ring', p.x, p.y + 1, { layer: 'ground', dur: 0.4 }); FX.light(p.x, p.y, 150, '#ff3c3c', 0.4, 0.4); p.safe = 0.44; }],
        [0.4, (p) => {
          Sound.flash(); Sound.swing(3); FX.flash = 0.22; p.push(260); FX.dust(p.x, p.y, 4);
          for (let i = 0; i < 4; i++) FX.after(i * 0.018, () => p.burst('zero_thrust', -20 + i * 52, { up: [0, 4, -3, 2][i], dur: 0.32 + i * 0.04 }));
          p.fx('zero_slash', 0); const at = p.ahead(100); FX.light(at.x, at.y, 240, '#ff3c3c', 0.4, 0.5);
          const foes = strike(p, { x0: -14, x1: 204, w: 17, mult: 1, kb: 0, stun: 0.5, stop: 0.1, shake: 4, gain: 0 }), v = p.look;
          if (foes.length) FX.after(0.24, () => { for (const f of foes) if (!f.dead) { FX.aim('zero_cross', f, v, -54); FX.light(f.x, f.y, 150, '#ff3c3c', 0.35, 0.5); } FX.after(0.07, () => strike(p, { only: foes, dir: v, mult: 2.9, kb: 230, launch: 130, stop: 0.14, shake: 8, big: true, gain: 0 })); });
        }]],
    },
    // 궁극기 혈풍난무: 사방으로 초승달을 날리며 베고, 마지막에 둘레를 통째로 벤다
    ult: {
      dur: 2.56, chain: 2.3, free: 2.36, safe: true, seq: [[0, 0.44, 'skill3', 1, 2], [0.44, 1.6, 'ult', 3, 5, 5], [1.6, 1.86, 'skill2', 1, 2], [1.86, 2.2, 'skill2', 3, 5], [2.2, 2.56, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.2, -4, 8, 0, -2], [0.42, -4, 8, 0, -2], [0.6, 0, 0, 5, 0], [1.5, 0, 0, 7, 0], [1.8, -9, 0, 15, -4], [1.88, 11, 7, 0, 7], [2.2, 8, 5, 0, 6], [2.56, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(2.1); Sound.dark(); Sound.charge(0.42); FX.play('zero_ring', p.x, p.y + 1, { layer: 'ground' }); FX.light(p.x, p.y, 240, '#ff3c3c', 2, 0.5); FX.text('BLOOD GALE', p.x, p.y, -60, '#ffa088', 2, 1.4); }],
        ...Array.from({ length: 8 }, (_, i) => [0.46 + i * 0.14, (p) => {
          Sound.swing(i % 4); FX.light(p.x, p.y, 180, '#ff3c3c', 0.2, 0.4); FX.dust(p.x, p.y);
          for (const q of [0, 180]) { const v = tilted(p.look, i * 135 + q); FX.aim('zero_slash', p, v, 14, { layer: layerAt(v), flip: i & 1 ? 27 : 0 }); shoot(p, v, { fx: 'zero_arc', speed: 400, life: 0.32, r: 18, up: 0, ahead: 20, pierce: true, trail: ZERO_COLORS, spec: { mult: 0.55, kb: 30, stun: 0.4, soft: true, stop: 0.015, gain: 0 } }); }
          if (i & 1) FX.play('zero_spin', p.x, p.y + 4, { up: 8 }); strike(p, { r: 70, mult: 0.5, kb: -60, stun: 0.4, soft: true, stop: 0.02, shake: 2, gain: 0 });
        }]),
        [1.86, (p) => {
          FX.flash = 0.4; Sound.slam(); Sound.flash(); p.fx('zero_cleave', 6); p.burst('zero_crash', 50); FX.play('slam', p.x, p.y + 1, { layer: 'under' }); FX.play('zero_ring', p.x, p.y + 2, { layer: 'ground' });
          ringOut(p, 6, 50, (x, y, v) => FX.aim('zero_thrust', { x: p.x, y: p.y, z: 0 }, v, 20, { layer: layerAt(v), dur: 0.45 }));
          FX.light(p.x, p.y, 300, '#ff3c3c', 0.8, 0.6); FX.debris(p.x, p.y, ['#bc1624', '#610b16', COLOR.slate], 30); strike(p, { r: 132, mult: 5.4, kb: 260, launch: 200, stop: 0.17, shake: 12, big: true, gain: 0 });
        }]],
    },
  },
});
