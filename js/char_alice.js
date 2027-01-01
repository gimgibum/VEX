'use strict';
// 앨리스: 마법 카드를 던지는 마술사. 카드는 pixelfx.io 에 없어서 직접 찍었다. 기술 이름과 수치는 임시다.

const ALICE_COLORS = ['#ffd8e6', '#ff90be', '#fffaf2', '#e2528e'];
const card = (p, deg, o = {}, spec = {}) => shoot(p, tilted(p.look, deg), { fx: 'alice_card', speed: 400, life: 0.46, r: 9, up: 23, trail: ALICE_COLORS, end: (s, hit) => FX.play('alice_pop', s.x, s.y, { up: hit ? 6 : -4, dur: hit ? 0.4 : 0.26 }), ...o, spec: { mult: 0.75, kb: 50, gain: 3, ...spec } });
castKit({
  id: 'alice', name: '앨리스', job: '마술사 · 마법 카드', about: '카드를 던지고, 돌려받고, 몸에 두릅니다. 바닥에 함정도 깔아 둡니다.',
  edge: '#b07a92', ghost: '#e2528e', glow: '#ff90be', sparks: ALICE_COLORS, cadence: [3.6, 5.4],
  names: { attack: '카드', skill1: '돌아오는 카드', skill2: '카드 호위', skill3: '카드 함정', ult: '와일드 카드', dodge: '회피' },
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '카드 다섯 장을 부채꼴로 던집니다. 상대를 뚫고 갔다가 손으로 돌아오며 한 번 더 벱니다.',
    skill2: '카드 여섯 장이 3초 동안 몸 둘레를 돌며 닿는 상대를 베고, 끝나면 사방으로 날아갑니다.',
    skill3: '앞쪽 바닥에 마법진을 깝니다. 0.5초 뒤 카드가 솟구쳐 그 위에 있는 상대를 높이 띄웁니다.',
    ult: '카드를 두 겹으로 돌리며 별을 쏟아내고, 마지막에 빛기둥을 세워 둘레를 날립니다.',
  },
  skills: { skill1: { mp: 20, cd: 4 }, skill2: { mp: 30, cd: 11 }, skill3: { mp: 30, cd: 8 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 180, w: 13 }, skill1: { fan: 36, x1: 150 }, skill2: { r: 52 }, skill3: { at: 84, r: 50 }, ult: { r: 128 } },
  range: 110,
  ai: [['ult', 0, 110, 0.2, 0.7], ['skill2', 0, 90, 0.12, 0.45], ['skill3', 50, 120, 0.06, 0.5, 30], ['skill1', 40, 140, 0.06, 0.55], ['attack', 20, 170, 0.3, 0.44, 16]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill2'],
  actions: {
    atk1: { dur: 0.32, chain: 0.19, free: 0.24, ...beat('basic', 0.08, 0.32, 'throw'), cues: [[0.07, (p) => { Sound.card(); card(p, 0); }]] },
    atk2: { dur: 0.32, chain: 0.19, free: 0.24, ...beat('skill1', 0.08, 0.32, 'throw'), cues: [[0.07, (p) => { Sound.card(); card(p, 0, { side: 4 }); }]] },
    atk3: { dur: 0.38, chain: 0.25, free: 0.3, ...beat('basic', 0.09, 0.38, 'throw'), cues: [[0.08, (p) => { Sound.card(); card(p, -7, {}, { mult: 0.6 }); card(p, 7, {}, { mult: 0.6 }); }]] },
    // 한 바퀴 돌며 다섯 장을 펼쳐 던진다
    atk4: { dur: 0.64, chain: 0.5, free: 0.5, ...beat('skill3', 0.22, 0.64, 'throw', { turns: 1 }), cues: [[0.04, () => Sound.sparkle()], [0.24, (p) => { p.push(150); Sound.card(); Sound.swing(2); FX.play('alice_pop', p.ahead(18).x, p.ahead(18).y, { up: 4 }); for (const d of [-24, -12, 0, 12, 24]) card(p, d, {}, { mult: 0.65, kb: 190, launch: 110, big: true, stop: 0.04, gain: 2 }); }]] },
    airAtk: { dur: 0.42, chain: 0.42, free: 0.42, ...beat('skill1', 0.1, 0.42, 'throw'), cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); }], [0.1, (p) => { Sound.card(); for (const d of [-16, 0, 16]) card(p, d, { life: 0.36 }, { mult: 0.6 }); }]] },
    dodge: SLIP,
    // 돌아오는 카드: 뚫고 지나갔다가 손으로 돌아오며 한 번 더 벤다
    skill1: {
      dur: 0.56, chain: 0.4, free: 0.44, ...beat('skill1', 0.18, 0.56, 'throw'),
      cues: [[0, (p) => { Sound.sparkle(); FX.play('alice_pop', p.x, p.y, { up: -4, layer: 'under' }); }], [0.18, (p) => { Sound.card(); Sound.swing(3); for (const d of [-34, -17, 0, 17, 34]) card(p, d, { speed: 340, life: 1.3, back: true, pierce: true, r: 10 }, { mult: 0.62, kb: 60, gain: 0 }); }]],
    },
    // 카드 호위: 여섯 장이 몸 둘레를 돌다가 사방으로 날아간다
    skill2: {
      dur: 0.52, chain: 0.34, free: 0.36, ...beat('skill2', 0.14, 0.52, 'cast'),
      cues: [[0, (p) => { Sound.sparkle(); FX.play('alice_circle', 0, 1, { follow: p, layer: 'ground', dur: 0.9, fade: 0.14 }); }], [0.12, (p) => {
        Sound.card(); FX.light(p.x, p.y, 140, '#ff90be', 0.5, 0.35);
        for (let i = 0; i < 6; i++) card(p, 0, { orbit: { r: 44, a: (i / 6) * TAU, w: 4.6 }, life: 3, pierce: true, again: 0.45, r: 11, end: (s) => { if (p.dead) return; const v = { x: (s.x - p.x) / 44, y: (s.y - p.y) / 44 }; if (!i) Sound.card(); shoot(p, v, { fx: 'alice_card', speed: 380, life: 0.4, r: 9, up: 23, ahead: 40, trail: ALICE_COLORS, end: (q) => FX.play('alice_pop', q.x, q.y, { up: 2, dur: 0.3 }), spec: { mult: 0.9, kb: 130, gain: 0 } }); } }, { mult: 0.45, kb: 90, soft: true, gain: 0 });
      }]],
    },
    // 카드 함정: 앞쪽 바닥에 마법진을 깔고, 카드가 한꺼번에 솟구친다
    skill3: {
      dur: 0.66, chain: 0.46, free: 0.5, ...beat('skill3', 0.16, 0.66, 'cast'),
      cues: [[0.1, (p) => {
        const at = p.ahead(84); Sound.sparkle(); FX.play('alice_circle', at.x, at.y, { layer: 'ground', dur: 0.66, fade: 0.1 }); FX.light(at.x, at.y, 120, '#ff90be', 0.5, 0.35);
        FX.after(0.5, () => {
          if (p.dead) return;
          Sound.slam(); Sound.card(); FX.play('alice_burst', at.x, at.y, { up: -4 }); FX.play('alice_ring', at.x, at.y, { layer: 'ground' }); FX.light(at.x, at.y, 200, '#ffd8e6', 0.4, 0.5); FX.debris(at.x, at.y, ALICE_COLORS, 16);
          for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; FX.parts.push({ x: at.x, y: at.y, z: 4, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, vz: rand(170, 240), g: 420, life: 0.9, t: 0, color: pick(['#fffaf2', '#ff90be']), size: 4 }); }
          strike(p, { at, r: 50, mult: 2.6, kb: 90, launch: 230, stop: 0.1, shake: 6, big: true, gain: 0, near: 70 });
        });
      }]],
    },
    // 궁극기 와일드 카드: 카드가 크게 돌고, 별이 쏟아지고, 빛기둥이 솟는다
    ult: {
      dur: 2.6, chain: 2.34, free: 2.4, safe: true, seq: [[0, 0.3, 'ult', 1, 2], [0.3, 1.7, 'ult', 3, 5, 3], [1.7, 1.9, 'skill3', 1, 2], [1.9, 2.3, 'skill3', 3, 5], [2.3, 2.6, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.26, 0, 6, 0, 0], [0.55, 0, 0, 13, 0], [1.6, 0, 0, 15, 0], [1.84, 0, 6, 2, 0], [1.92, 0, 0, 7, 0], [2.3, 0, 0, 0, 0]],
      cues: [[0, (p) => {
        FX.darken(2.1); Sound.dark(); Sound.sparkle(); FX.play('alice_ring', p.x, p.y + 1, { layer: 'ground' }); FX.light(p.x, p.y, 240, '#ff90be', 2, 0.5); FX.text('WILD CARD', p.x, p.y, -60, '#ffd8e6', 2, 1.4);
        FX.play('alice_circle', p.x, p.y + 1, { layer: 'ground', loop: true, dur: 2.2, fade: 0.2 });
        for (const [n, r, w] of [[7, 54, 3.4], [11, 104, -2.4]]) for (let i = 0; i < n; i++) shoot(p, p.look, { fx: 'alice_card', orbit: { r, a: (i / n) * TAU, w }, life: 1.84, pierce: true, again: 0.3, r: 12, up: 23, trail: ALICE_COLORS, spec: { mult: 0.34, kb: -40, stun: 0.34, soft: true, stop: 0.012, shake: 1, gain: 0 } });
      }],
      ...[0.4, 0.66, 0.92, 1.18, 1.44].map((t, i) => [t, (p) => { const v = tilted(p.look, i * 144), x = p.x + v.x * 62, y = p.y + v.y * 62; FX.play('alice_stars', x, y, { layer: layerAt(v) }); FX.after(0.4, () => { Sound.sparkle(); FX.light(x, y, 130, '#ffd8e6', 0.3, 0.4); strike(p, { at: { x, y, z: 0 }, r: 60, mult: 0.8, kb: 30, stun: 0.5, soft: true, stop: 0.03, shake: 3, gain: 0 }); }); }]),
      [1.92, (p) => {
        FX.flash = 0.35; Sound.slam(); Sound.just(); FX.play('alice_burst', p.x, p.y, { up: -4 }); FX.play('alice_ring', p.x, p.y + 2, { layer: 'ground' });
        ringOut(p, 5, 84, (x, y, v, i) => FX.after(i * 0.05, () => FX.play('alice_light', x, y, { layer: layerAt(v) })), 0.5);
        FX.light(p.x, p.y, 300, '#ffd8e6', 0.9, 0.6); strike(p, { r: 130, mult: 4.4, kb: 200, launch: 240, stop: 0.16, shake: 11, big: true, gain: 0 });
      }]],
    },
  },
});
