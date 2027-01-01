'use strict';
// 유리: 부채로 춤추듯 싸우는 무희. 기술 이름과 수치는 임시다.

const YURI_COLORS = ['#f0d8ff', '#cb94f4', '#ffffff', '#9455c8'];
const petals = (p, n) => FX.sparks(p.x, p.y, 30, p.look, n, YURI_COLORS, 0.5);
castKit({
  id: 'yuri', name: '유리', job: '무희 · 전투 부채', about: '부채 바람과 꽃잎으로 넓게 휘두르고, 춤추며 움직이는 동안에도 공격합니다.',
  edge: '#8a63ad', ghost: '#9455c8', glow: '#b47af0', sparks: YURI_COLORS, cadence: [3.6, 5.4],
  names: { attack: '부채', skill1: '꽃바람', skill2: '나비춤', skill3: '회전무', ult: '만개', dodge: '회피' },
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '부채를 크게 저어 바람 칼날 세 개를 부채꼴로 날립니다. 칼날은 상대를 뚫고 지나갑니다.',
    skill2: '돌면서 상대 사이를 빠져나가며 베고, 마지막에 크게 휘둘러 띄웁니다.',
    skill3: '도는 동안 걸어 다닐 수 있습니다. 둘레의 상대를 끌어들이며 베다가 마지막에 날려 보냅니다.',
    ult: '회오리를 일으켜 둘레의 상대를 끌어모은 다음, 꽃을 한꺼번에 터뜨려 멀리 날립니다.',
  },
  skills: { skill1: { mp: 20, cd: 4 }, skill2: { mp: 25, cd: 6 }, skill3: { mp: 35, cd: 10 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 58, w: 22 }, skill1: { fan: 30, x1: 170 }, skill2: { x0: 0, x1: 150, w: 26 }, skill3: { r: 62 }, ult: { r: 125 } },
  ai: [['ult', 0, 90, 0.3, 0.7], ['skill3', 0, 60, 0.35, 0.55], ['skill2', 50, 140, 0.05, 0.55], ['skill1', 60, 165, 0.06, 0.55], ['attack', 0, 54, 1, 0.44]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill2', 'skill3'],
  actions: {
    atk1: { dur: 0.36, chain: 0.19, free: 0.27, ...beat('basic', 0.08, 0.36), cues: [[0.03, (p) => { p.push(200); Sound.swing(0); }], [0.06, (p) => p.fx('yuri_slash', -6)], [0.08, (p) => p.hitFront({ mult: 0.95, x0: -10, x1: 58, w: 21, kb: 65 })]] },
    atk2: { dur: 0.38, chain: 0.2, free: 0.28, ...beat('skill1', 0.09, 0.38, 'rise'), cues: [[0.03, (p) => { p.push(190); Sound.swing(1); }], [0.06, (p) => p.fx('yuri_slash', -6, { flip: 27 })], [0.09, (p) => p.hitFront({ mult: 1, x0: -10, x1: 58, w: 21, kb: 70 })]] },
    // 한 바퀴 돌며 둘레를 벤다
    atk3: { dur: 0.46, chain: 0.3, free: 0.36, ...beat('skill3', 0.1, 0.46, 'spin', { turns: 1 }), cues: [[0.04, (p) => { p.push(240); Sound.swing(2); }], [0.08, (p) => { FX.play('yuri_spin', 0, 3, { follow: p, dir: p.dir, up: 6 }); petals(p, 6); }], [0.1, (p) => strike(p, { r: 58, mult: 1.2, kb: 90, stop: 0.06, shake: 3 })]] },
    // 부채를 빠르게 놀리다가 크게 펼친다
    atk4: {
      dur: 0.72, chain: 0.56, free: 0.56, seq: [[0, 0.1, 'basic', 1, 2], [0.1, 0.34, 'basic', 3, 5], [0.34, 0.52, 'skill1', 3, 5], [0.52, 0.72, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.08, -4, 2, 0, -2], [0.12, 5, 1, 0, 4], [0.2, 1, 1, 0, 2], [0.27, 5, 2, 0, 5], [0.34, -3, 2, 0, 2], [0.4, 9, 3, 0, 9], [0.54, 7, 3, 0, 8], [0.72, 0, 0, 0, 0]],
      cues: [[0.06, (p) => { p.push(260); p.fx('yuri_flurry', -4); Sound.swing(3); }], ...[0.1, 0.18, 0.26].map((t, i) => [t, (p) => { Sound.swing(i); p.hitFront({ mult: 0.45, x0: -8, x1: 66, w: 22, kb: 20, soft: true, stop: 0.02, gain: 1 }); }]),
        [0.4, (p) => { p.push(200); Sound.swing(3); petals(p, 16); p.hitFront({ mult: 1.7, x0: -10, x1: 78, w: 24, kb: 190, launch: 140, stop: 0.1, shake: 5, big: true, gain: 5 }); }]],
    },
    airAtk: { dur: 0.42, chain: 0.42, free: 0.42, seq: [[0, 0.42, 'skill3', 3, 5, 1.5]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 130); Sound.swing(2); }], [0.07, (p) => { FX.play('yuri_spin', 0, 1, { follow: p, dir: p.dir, up: -4 }); petals(p, 10); strike(p, { r: 56, mult: 1.25, kb: 110, launch: 60, stop: 0.06, shake: 3 }); }]] },
    dodge: SLIP,
    // 꽃바람: 부채를 크게 저어 바람 칼날 셋을 부채꼴로 날린다
    skill1: {
      dur: 0.56, chain: 0.4, free: 0.44, ...beat('skill1', 0.18, 0.56, 'heavy'),
      cues: [[0, (p) => { Sound.swing(0); FX.light(p.x, p.y, 110, '#b47af0', 0.3, 0.3); }], [0.16, (p) => { p.push(160); p.fx('yuri_slash', 0); Sound.swing(3); Sound.sparkle(); }],
        [0.19, (p) => { petals(p, 20); for (const a of [-26, 0, 26]) shoot(p, tilted(p.look, a), { fx: 'yuri_arc', speed: 300, life: 0.48, r: 15, up: 0, ahead: 8, pierce: true, trail: YURI_COLORS, spec: { mult: 1.1, kb: 110, gain: 0 } }); }]],
    },
    // 나비춤: 두 바퀴 돌며 상대 사이를 지나간다
    skill2: {
      dur: 0.78, chain: 0.6, free: 0.64, safe: true, pass: true, glide: [0.12, 0.46, 150], seq: [[0, 0.12, 'skill2', 1, 2], [0.12, 0.5, 'skill3', 3, 5, 2], [0.5, 0.64, 'skill2', 3, 5], [0.64, 0.78, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.1, -3, 5, 0, -2], [0.2, 0, 0, 7, 0], [0.42, 0, 0, 7, 0], [0.5, 8, 3, 0, 5], [0.62, 6, 3, 0, 4], [0.78, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.play('blink', p.x, p.y, { layer: 'under' }); Sound.sparkle(); }], [0.12, (p) => { FX.play('yuri_petals', 0, 1, { follow: p, loop: true, dur: 0.44, fade: 0.1 }); FX.dust(p.x, p.y, 3); }],
        ...[0.16, 0.27, 0.38].map((t, i) => [t, (p) => { Sound.swing(i); FX.play('yuri_spin', 0, 3, { follow: p, dir: i & 1 ? -1 : 1, up: 6 + i * 3 }); petals(p, 5); strike(p, { r: 50, mult: 0.6, kb: 40, soft: true, stop: 0.025, gain: 0 }); }]),
        [0.52, (p) => { p.fx('yuri_slash', -2); p.fx('yuri_slash', -2, { flip: 27 }); Sound.swing(3); FX.play('yuri_bloom', p.x, p.y, { up: 26, dur: 0.6 }); p.hitFront({ mult: 1.6, x0: -30, x1: 66, w: 28, kb: 170, launch: 130, stop: 0.09, shake: 5, big: true, gain: 0 }); }]],
    },
    // 회전무: 도는 동안 걸어 다닐 수 있다
    skill3: {
      dur: 1.5, chain: 1.3, free: 1.34, safe: true, steer: [0.12, 1.12, 110], seq: [[0, 0.12, 'skill3', 1, 2], [0.12, 1.16, 'skill3', 3, 5, 5], [1.16, 1.5, 'skill3', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.1, 0, 5, 0, 0], [0.2, 0, 0, 3, 0], [1.1, 0, 0, 3, 0], [1.2, 0, 4, 0, 0], [1.5, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.play('yuri_ring', p.x, p.y + 1, { layer: 'ground' }); Sound.sparkle(); FX.play('yuri_petals', 0, 1, { follow: p, loop: true, dur: 1.2, fade: 0.14 }); }],
        ...[0.18, 0.34, 0.5, 0.66, 0.82, 0.98].map((t, i) => [t, (p) => { Sound.swing(i % 3); FX.play('yuri_spin', 0, 4, { follow: p, dir: i & 1 ? -1 : 1, up: (i % 3) * 7 }); FX.light(p.x, p.y, 120, '#b47af0', 0.2, 0.3); petals(p, 3); strike(p, { r: 62, mult: 0.5, kb: -70, stun: 0.3, soft: true, stop: 0.025, shake: 2, gain: 0 }); }]),
        [1.14, (p) => { FX.play('yuri_bloom', p.x, p.y, { up: 24 }); FX.play('yuri_ring', p.x, p.y + 2, { layer: 'ground' }); Sound.swing(3); FX.light(p.x, p.y, 190, '#cb94f4', 0.4, 0.5); strike(p, { r: 74, mult: 1.9, kb: 200, launch: 150, stop: 0.1, shake: 6, big: true, gain: 0 }); }]],
    },
    // 궁극기 만개: 회오리를 일으켜 둘레를 끌어들이고, 꽃이 한꺼번에 터진다
    ult: {
      dur: 2.5, chain: 2.24, free: 2.3, safe: true, seq: [[0, 0.3, 'ult', 1, 2], [0.3, 1.86, 'ult', 3, 5, 8], [1.86, 2.2, 'skill1', 3, 5], [2.2, 2.5, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.26, 0, 7, 0, 0], [0.5, 0, 0, 14, 0], [1.6, 0, 0, 16, 0], [1.82, -4, 0, 20, 0], [1.9, 9, 5, 0, 0], [2.2, 5, 4, 0, 0], [2.5, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(2); Sound.dark(); Sound.charge(0.3); FX.play('yuri_ring', p.x, p.y + 1, { layer: 'ground' }); FX.light(p.x, p.y, 240, '#b47af0', 2, 0.5); FX.text('FULL BLOOM', p.x, p.y, -60, '#f0d8ff', 2, 1.4); }],
        [0.3, (p) => { FX.play('yuri_twister', 0, -2, { follow: { x: p.x, y: p.y, z: 0 }, layer: 'under', loop: true, dur: 1.56, fade: 0.2 }); FX.play('yuri_petals', 0, -1, { follow: p, layer: 'under', loop: true, dur: 1.56, fade: 0.14, up: 14 }); Sound.sparkle(); }],
        ...Array.from({ length: 9 }, (_, i) => [0.4 + i * 0.16, (p) => {
          Sound.swing(i % 4); FX.play('yuri_spin', p.x, p.y + 4, { dir: i & 1 ? -1 : 1, up: (i % 4) * 9 }); const v = tilted(p.look, i * 135); FX.aim('yuri_slash', p, v, 34, { layer: layerAt(v) });
          FX.light(p.x, p.y, 190, '#b47af0', 0.22, 0.35); petals(p, 6); strike(p, { r: 118, mult: 0.5, kb: -150, stun: 0.34, soft: true, stop: 0.02, shake: 2, gain: 0 });
        }]),
        [1.9, (p) => {
          FX.flash = 0.35; Sound.slam(); Sound.sparkle(); FX.play('yuri_bloom', p.x, p.y, { up: 26 }); FX.play('yuri_ring', p.x, p.y + 2, { layer: 'ground' });
          ringOut(p, 6, 78, (x, y, v, i) => FX.after(i * 0.035, () => FX.play('yuri_bloom', x, y, { up: 22, layer: layerAt(v) })));
          FX.light(p.x, p.y, 300, '#cb94f4', 0.8, 0.6); strike(p, { r: 130, mult: 5, kb: 240, launch: 230, stop: 0.16, shake: 11, big: true, gain: 0 });
        }]],
    },
  },
});
