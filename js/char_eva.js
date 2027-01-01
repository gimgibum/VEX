'use strict';
// 이브: 마력 채찍으로 멀찍이서 낚아채는 술사. 채찍 줄은 게임에서 도트로 그리고, 끝이 터지는 이펙트는 pixelfx.io 것이다. 기술 이름과 수치는 임시다.

const EVA_COLORS = ['#dcc8ff', '#a274ff', '#ffffff', '#6d3cea'], EVA_LINE = ['#150b34', '#a274ff', '#ffffff'];
// 채찍을 v 쪽으로 len 만큼 뻗는다. 끝에서 탁 터진다
function lash(p, v, len, { bow = 1, dur = 0.26, crack = true } = {}) {
  FX.whip(p, v, len, EVA_LINE, { bow, dur }); Sound.whip();
  if (crack) FX.after(dur * 0.36, () => { const x = p.x + v.x * len, y = p.y + v.y * len; FX.play('eva_crack', x, y, { dir: Cam.toView(v).x < 0 ? -1 : 1, layer: layerAt(v), up: Math.max(0, p.z) - 2 }); FX.light(x, y, 90, '#a274ff', 0.14, 0.4); });
}
castKit({
  id: 'eva', name: '이브', job: '술사 · 마력 채찍', about: '긴 채찍으로 거리를 두고 싸웁니다. 멀리 있는 상대를 끌어오고, 묶고, 마력진에 가둡니다.',
  edge: '#7f6aa8', ghost: '#6d3cea', glow: '#a274ff', sparks: EVA_COLORS, cadence: [3.6, 5.4],
  names: { attack: '채찍', skill1: '낚아채기', skill2: '휘감기', skill3: '마력진', ult: '채찍 폭풍', dodge: '회피' },
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '채찍을 멀리 뻗어, 맞은 상대를 코앞까지 끌어옵니다.',
    skill2: '채찍을 둘레로 휘둘러 상대를 끌어당긴 다음 잠시 묶어 둡니다.',
    skill3: '앞쪽 바닥에 3.5초 동안 마법진을 펼칩니다. 안에 있는 상대는 느려지고 계속 피해를 입습니다.',
    ult: '사방을 채찍으로 쉴 새 없이 후려친 다음, 여덟 갈래로 한꺼번에 내리쳐 날립니다.',
  },
  skills: { skill1: { mp: 20, cd: 5 }, skill2: { mp: 30, cd: 9 }, skill3: { mp: 35, cd: 11 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 92, w: 14 }, skill1: { x0: 0, x1: 172, w: 15 }, skill2: { r: 84 }, skill3: { at: 90, r: 56 }, ult: { r: 128 } },
  range: 78,
  ai: [['ult', 0, 110, 0.25, 0.7], ['skill2', 0, 80, 0.2, 0.55], ['skill3', 55, 130, 0.05, 0.55, 34], ['skill1', 80, 168, 0.06, 0.5, 16], ['attack', 0, 88, 0.2, 0.5, 16]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill2'],
  actions: {
    atk1: { dur: 0.42, chain: 0.26, free: 0.33, ...beat('basic', 0.1, 0.4, 'throw'), cues: [[0.03, (p) => p.push(120)], [0.05, (p) => lash(p, p.look, 88, { bow: 1 })], [0.13, (p) => p.hitFront({ mult: 0.7, x0: -6, x1: 92, w: 13, kb: 60 })]] },
    atk2: { dur: 0.42, chain: 0.26, free: 0.33, ...beat('skill1', 0.1, 0.4, 'throw'), cues: [[0.03, (p) => p.push(120)], [0.05, (p) => lash(p, p.look, 88, { bow: -1 })], [0.13, (p) => p.hitFront({ mult: 0.74, x0: -6, x1: 92, w: 13, kb: 60 })]] },
    // 몸을 돌리며 둘레를 후려친다
    atk3: { dur: 0.52, chain: 0.34, free: 0.42, ...beat('skill2', 0.14, 0.52, 'spin', { turns: 1 }), cues: [[0.08, (p) => { Sound.whip(); FX.play('eva_spin', 0, 3, { follow: p, dir: p.dir, up: 8 }); for (let i = 0; i < 5; i++) FX.after(i * 0.03, () => FX.whip(p, tilted(p.look, -140 + i * 70), 62, EVA_LINE, { bow: 0.7, dur: 0.16 })); }], [0.14, (p) => strike(p, { r: 66, mult: 1.05, kb: 110, stop: 0.06, shake: 3 })]] },
    atk4: { dur: 0.74, chain: 0.58, free: 0.6, ...beat('skill1', 0.22, 0.74, 'heavy'), cues: [[0.12, (p) => p.push(160)], [0.16, (p) => { lash(p, p.look, 112, { bow: 1.3, dur: 0.32 }); lash(p, p.look, 112, { bow: -1.3, dur: 0.32, crack: false }); }], [0.28, (p) => { const at = p.ahead(104); FX.play('eva_ring', at.x, at.y, { layer: 'ground', dur: 0.4 }); Sound.slam(); p.hitFront({ mult: 1.7, x0: -6, x1: 118, w: 18, kb: 210, launch: 130, stop: 0.11, shake: 6, big: true, gain: 6 }); }]] },
    airAtk: { dur: 0.44, chain: 0.44, free: 0.44, ...beat('skill1', 0.1, 0.44, 'throw'), cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); }], [0.05, (p) => lash(p, p.look, 84)], [0.13, (p) => strike(p, { x0: -10, x1: 88, w: 16, mult: 1.25, kb: 110, launch: 60, stop: 0.06, shake: 3 })]] },
    dodge: SLIP,
    // 낚아채기: 멀리 뻗어 맞은 상대를 코앞까지 끌어온다
    skill1: {
      dur: 0.72, chain: 0.5, free: 0.56, seq: [[0, 0.16, 'skill1', 1, 2], [0.16, 0.36, 'skill1', 3, 5], [0.36, 0.56, 'skill2', 3, 5], [0.56, 0.72, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.13, -8, 3, 0, -4], [0.2, 10, 3, 0, 8], [0.34, 9, 3, 0, 7], [0.44, -9, 4, 0, -6], [0.72, 0, 0, 0, 0]],
      cues: [[0, (p) => { Sound.charge(0.14); FX.light(p.x, p.y, 110, '#a274ff', 0.2, 0.35); }], [0.14, (p) => lash(p, p.look, 166, { bow: 0.9, dur: 0.44 })],
        [0.26, (p) => { const foes = strike(p, { x0: 0, x1: 172, w: 14, mult: 1.5, pull: true, stun: 0.62, stop: 0.07, shake: 4, gain: 0 }); for (const f of foes) { FX.play('eva_ring', f.x, f.y, { layer: 'ground', dur: 0.4 }); FX.play('eva_spin', 0, 2, { follow: f, up: 10, dur: 0.3 }); } if (foes.length) Sound.vine(); }]],
    },
    // 휘감기: 둘레를 채찍으로 감아 묶는다
    skill2: {
      dur: 0.94, chain: 0.72, free: 0.76, safe: true, seq: [[0, 0.16, 'skill2', 1, 2], [0.16, 0.66, 'skill2', 3, 5, 2], [0.66, 0.94, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.14, 0, 6, 0, 0], [0.3, 0, 0, 5, 0], [0.56, 0, 0, 5, 0], [0.68, 0, 4, 0, 0], [0.94, 0, 0, 0, 0]],
      cues: [[0.04, (p) => { FX.play('eva_circle', 0, 1, { follow: p, layer: 'ground', dur: 0.8, fade: 0.12 }); Sound.sparkle(); }],
        ...Array.from({ length: 9 }, (_, i) => [0.16 + i * 0.05, (p) => { FX.whip(p, tilted(p.look, i * 80), 84, EVA_LINE, { bow: 0.9, dur: 0.2 }); if (i % 3 === 0) { Sound.whip(); FX.play('eva_spin', 0, 3, { follow: p, dir: i & 1 ? -1 : 1, up: 4 + i }); } }]),
        ...[0.22, 0.38].map((t) => [t, (p) => strike(p, { r: 86, mult: 0.6, kb: -60, stun: 0.4, soft: true, stop: 0.03, shake: 2, gain: 0 })]),
        [0.58, (p) => { Sound.slam(); Sound.whip(); FX.play('eva_ring', p.x, p.y + 2, { layer: 'ground' }); FX.light(p.x, p.y, 200, '#a274ff', 0.4, 0.45); for (const f of strike(p, { r: 90, mult: 1.3, kb: -50, stun: 0.8, stop: 0.09, shake: 5, gain: 0 })) FX.play('eva_circle', 0, 1, { follow: f, layer: 'ground', dur: 1, fade: 0.15 }); }]],
    },
    // 마력진: 앞쪽에 마법진을 펼친다. 안에 있으면 느려지고, 그림자가 솟아 계속 때린다
    skill3: {
      dur: 0.66, chain: 0.46, free: 0.5, ...beat('skill3', 0.18, 0.66, 'cast'),
      cues: [[0, (p) => { Sound.sparkle(); FX.light(p.x, p.y, 120, '#a274ff', 0.3, 0.35); }], [0.18, (p) => {
        const at = p.ahead(90); Sound.dark(); FX.play('eva_ring', at.x, at.y, { layer: 'ground' });
        for (const k of [0, 1]) FX.play('eva_circle', at.x + k, at.y + k, { layer: 'ground', loop: true, dur: 3.6, fade: 0.2 });
        lay(p, { x: at.x, y: at.y, r: 56, life: 3.5, wait: 0.25, every: 0.5, tick: (z) => { const a = rand(TAU), q = rand(8, 34); if (!(Math.round(z.next * 2) % 2)) { FX.play('eva_tendrils', z.x + Math.cos(a) * q, z.y + Math.sin(a) * q, { layer: 'under', dur: 0.9 }); Sound.vine(); } FX.light(z.x, z.y, 130, '#a274ff', 0.4, 0.3); }, spec: { mult: 0.45, kb: 0, stun: 0.2, chill: 0.9 } });
      }]],
    },
    // 궁극기 채찍 폭풍: 머리 위에 문양을 새기고, 사방을 채찍으로 내리친다
    ult: {
      dur: 2.6, chain: 2.34, free: 2.4, safe: true, seq: [[0, 0.5, 'ult', 1, 2], [0.5, 1.8, 'ult', 3, 5, 6], [1.8, 1.96, 'skill1', 1, 2], [1.96, 2.3, 'skill1', 3, 5], [2.3, 2.6, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.4, 0, 7, 0, 0], [0.6, 0, 0, 9, 0], [1.7, 0, 0, 11, 0], [1.9, -9, 4, 0, -4], [1.98, 11, 6, 0, 7], [2.3, 7, 5, 0, 6], [2.6, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(2.1); Sound.dark(); Sound.charge(0.45); FX.play('eva_sigil', p.x, p.y, { up: 46, layer: 'under', dur: 2 }); FX.play('eva_circle', p.x, p.y + 1, { layer: 'ground', loop: true, dur: 2.2, fade: 0.2 }); FX.light(p.x, p.y, 240, '#a274ff', 2, 0.5); FX.text('WHIP STORM', p.x, p.y, -60, '#dcc8ff', 2, 1.4); }],
        ...Array.from({ length: 20 }, (_, i) => [0.5 + i * 0.065, (p) => {
          for (const q of [0, 90, 180, 270]) FX.whip(p, tilted(p.look, i * 29 + q), 118 - (i % 3) * 12, EVA_LINE, { bow: i & 1 ? 1 : -1, dur: 0.22 });
          if (i % 3 === 0) { Sound.whip(); const v = tilted(p.look, i * 29); FX.play('eva_crack', p.x + v.x * 112, p.y + v.y * 112, { layer: layerAt(v), up: -2 }); FX.light(p.x, p.y, 190, '#a274ff', 0.2, 0.35); strike(p, { r: 122, mult: 0.5, kb: -70, stun: 0.36, soft: true, stop: 0.02, shake: 2, gain: 0 }); }
        }]),
        [0.7, (p) => ringOut(p, 4, 82, (x, y, v, i) => FX.after(i * 0.12, () => { Sound.vine(); FX.play('eva_tendrils', x, y, { layer: layerAt(v), dur: 1.1 }); }), 0.5)],
        [1.97, (p) => {
          FX.flash = 0.35; Sound.slam(); Sound.whip(); FX.play('doom', p.x, p.y, { layer: 'under' }); FX.play('eva_ring', p.x, p.y + 2, { layer: 'ground' });
          ringOut(p, 8, 1, (x, y, v) => lash(p, v, 126, { dur: 0.36 })); FX.light(p.x, p.y, 300, '#a274ff', 0.8, 0.6);
          strike(p, { r: 132, mult: 4, kb: 230, launch: 210, stop: 0.16, shake: 11, big: true, gain: 0 });
        }]],
    },
  },
});
