'use strict';
// 격투가: 맨주먹으로 싸운다. 그림은 tools/build_fighter.mjs 가 그린다(js/fighter.js). 스킬 이름과 수치는 임시다.

/* 행동 표. seq: [시작, 끝, 동작 이름, 되풀이 수] 를 이어 붙인다. 나머지 뜻은 js/char_noir.js 와 같다.
   때리는 시각은 그림에서 주먹이 다 뻗는 순간에 맞춰 두었다. */
const FIGHTER_ACTIONS = {
  // 왼손 잽
  atk1: {
    dur: 0.32, chain: 0.17, free: 0.24, seq: [[0, 0.32, 'atk1']],
    cues: [[0.02, (p) => { p.push(210); Sound.swing(0); }],
      [0.07, (p) => { p.fx('punch', -22, { up: 1, dur: 0.24 }); p.hitFront({ mult: 0.9, x0: -10, x1: 54, w: 18, kb: 60 }); }]],
  },
  // 오른손 스트레이트
  atk2: {
    dur: 0.34, chain: 0.19, free: 0.26, seq: [[0, 0.34, 'atk2']],
    cues: [[0.02, (p) => { p.push(230); Sound.swing(1); }],
      [0.08, (p) => { p.fx('punch', -16, { up: 1, dur: 0.26 }); p.hitFront({ mult: 1.1, x0: -10, x1: 58, w: 18, kb: 80 }); }]],
  },
  // 왼손 훅: 옆으로 넓다
  atk3: {
    dur: 0.42, chain: 0.26, free: 0.32, seq: [[0, 0.42, 'atk3']],
    cues: [[0.05, (p) => { p.push(250); Sound.swing(3); FX.dust(p.x - p.look.x * 14, p.y - p.look.y * 14, 2); }],
      [0.12, (p) => { const at = p.ahead(30); FX.play('thud', at.x, at.y, { up: 26, dir: p.dir }); p.hitFront({ mult: 1.35, x0: -10, x1: 54, w: 28, kb: 110, stop: 0.07, shake: 3 }); }]],
  },
  // 마무리 어퍼컷: 높이 띄운다
  atk4: {
    dur: 0.66, chain: 0.5, free: 0.52, seq: [[0, 0.66, 'atk4']],
    cues: [[0.09, (p) => { p.push(300); Sound.swing(2); FX.dust(p.x - p.look.x * 12, p.y - p.look.y * 12, 3); }],
      [0.17, (p) => {
        p.burst('upper', 20, { up: 2 });
        FX.light(p.x, p.y, 130, COLOR.violet, 0.25, 0.4);
        p.hitFront({ mult: 2.2, x0: -12, x1: 56, w: 24, kb: 150, launch: 220, stop: 0.12, shake: 6, big: true, gain: 6 });
      }]],
  },
  // 공중에서 내리꽂는 주먹
  airAtk: {
    dur: 0.42, chain: 0.42, free: 0.42, seq: [[0, 0.42, 'airAtk']],
    cues: [[0, (p) => { p.vz = Math.max(p.vz, 110); Sound.swing(2); }],
      [0.13, (p) => { p.vz = -160; p.fx('punch', -16, { up: -12, dur: 0.24 }); strike(p, { x0: -16, x1: 56, w: 24, mult: 1.4, kb: 130, launch: 80, stop: 0.07, shake: 4 }); }]],
  },
  dodge: { dur: 0.32, chain: 0.2, free: 0.28, pass: true, seq: [[0, 0.32, 'dodge']], cues: [] },

  // 돌진 정권: 허리까지 당겼다가 미끄러져 들어가며 내지른다. halt: 상대 앞에서 멈춰 선다.
  skill1: {
    dur: 0.86, chain: 0.6, free: 0.64, safe: true, pass: true, halt: true, glide: [0.2, 0.32, 130], seq: [[0, 0.86, 'skill1']],
    cues: [[0, (p) => { FX.play('ring', p.x, p.y + 1, { layer: 'ground', dur: 0.36 }); FX.light(p.x, p.y, 120, COLOR.violet, 0.3, 0.35); Sound.charge(0.2); }],
      [0.2, (p) => { FX.play('wave', p.x, p.y, { layer: 'ground' }); FX.dust(p.x, p.y, 4); Sound.flash(); p.jolt(3); }],
      [0.27, (p) => p.fx('punch', -10, { up: 0 })],
      [0.325, (p) => {
        const gone = p.gone(), at = p.ahead(36); // 벽이나 벼랑에 막히면 덜 나아간다
        p.burst('thrust', -46, { dur: 0.34 }); FX.play('thud', at.x, at.y, { up: 28, dir: p.dir }); FX.light(at.x, at.y, 190, COLOR.violet, 0.35, 0.5); Sound.swing(3);
        strike(p, { x0: -gone - 8, x1: 60, w: 22, mult: 2.9, kb: 250, launch: 110, stop: 0.13, shake: 7, big: true, gain: 0 });
      }]],
  },
  // 지진격: 뛰어올라 주먹으로 바닥을 내리친다. 둘레의 모두가 솟구친다.
  skill2: {
    dur: 1.08, chain: 0.84, free: 0.88, safe: true, seq: [[0, 1.08, 'skill2']],
    cues: [[0.08, (p) => { FX.dust(p.x, p.y, 4); FX.play('land', p.x, p.y, { layer: 'under' }); Sound.jump(); Sound.charge(0.3); }],
      [0.42, (p) => {
        const at = p.ahead(18);
        FX.play('quake', at.x, at.y); FX.play('wave', at.x, at.y + 1, { layer: 'ground' }); FX.sprite(Art.shock, at.x, at.y, { dur: 0.5, layer: 'ground' });
        FX.debris(at.x, at.y, ['#a399ad', '#786e85', '#453c52', COLOR.violet], 30); FX.dust(at.x, at.y, 6);
        FX.light(at.x, at.y, 240, COLOR.violet, 0.5, 0.6); FX.flash = 0.25; Sound.slam();
        strike(p, { r: 92, mult: 3, kb: 160, launch: 230, stop: 0.13, shake: 9, big: true, gain: 0 });
      }],
      [0.56, (p) => { for (let i = 0; i < 6; i++) { const v = spun(p.look, i * 8 / 6 + 0.5); FX.play('thud', p.x + v.x * 70, p.y + v.y * 70, { up: 0, layer: 'under' }); } }]],
  },
  /* 궁극기 백열난타: 기를 모으고, 좌우 주먹을 쉴 새 없이 꽂다가, 온 힘을 실은 한 방으로 날려 보낸다. */
  ult: {
    dur: 2.72, chain: 2.44, free: 2.48, safe: true, halt: true, glide: [0.46, 0.56, 46],
    seq: [[0, 0.5, 'ult1'], [0.5, 1.88, 'ult2', 6], [1.88, 2.72, 'ult3']],
    cues: [[0, (p) => {
      FX.darken(2.2); Sound.dark(); Sound.charge(0.45); p.jolt(3);
      FX.play('ring', p.x, p.y + 1, { layer: 'ground' }); FX.light(p.x, p.y, 230, COLOR.violet, 1.2, 0.5); FX.text('BURNING RUSH', p.x, p.y, -60, COLOR.moon, 2, 1.4);
    }],
    [0.3, (p) => { FX.play('wave', p.x, p.y + 1, { layer: 'ground' }); FX.play('smoke', p.x, p.y, { layer: 'under' }); }],
    ...Array.from({ length: 12 }, (_, i) => [0.53 + i * 0.115, (p) => {
      p.fx('punch', -24 + (i % 3) * 7, { up: [6, -5, 2, -9][i % 4], dur: 0.22 }); 
      FX.light(p.x + p.look.x * 40, p.y + p.look.y * 40, 130, i & 1 ? COLOR.violet : COLOR.crimson, 0.14, 0.4); p.push(24); Sound.swing(i % 3);
      strike(p, { x0: -14, x1: 76, w: 32, mult: 0.48, kb: 26, soft: true, stop: 0.022, shake: 2, gain: 0 });
    }]),
    [1.9, (p) => { FX.play('blink', p.x, p.y, { layer: 'under' }); Sound.charge(0.25); }],
    [2.19, (p) => {
      const at = p.ahead(44);
      FX.flash = 0.4; Sound.slam(); FX.play('clap', at.x, at.y, { layer: 'under' }); p.burst('punch', -6, { dur: 0.45 }); p.burst('thrust', 24, { dur: 0.5, up: 4 }); FX.play('quake', at.x, at.y);
      FX.light(at.x, at.y, 300, COLOR.violet, 0.8, 0.7); FX.debris(at.x, at.y, ['#a399ad', '#786e85', COLOR.violet, COLOR.moon], 30);
      strike(p, { x0: -16, x1: 116, w: 40, mult: 5.6, kb: 330, launch: 190, stop: 0.18, shake: 12, big: true, gain: 0 });
    }]],
  },
};

CHARS.fighter = {
  id: 'fighter', name: '격투가', job: '맨주먹 격투', about: '짧고 묵직한 주먹으로 띄우고, 벼랑 밖까지 날려 보냅니다.',
  src: 'assets/sprites/fighter.png', sprites: FIGHTER_SPRITES, edge: '#5d5a78', ghost: '#8b78e8',
  names: { attack: '주먹', skill1: '돌진 정권', skill2: '지진격', ult: '백열난타', dodge: '회피' },
  // [프레임, 칸 가운데에 올 자리(발밑에서 앞으로, 위로), 뒤에 깔 이펙트, 그 몇째 장, 이펙트를 놓을 자리]
  icons: { attack: ['atk2S3', 12, 34, 'thud', 4, 27, 32], skill1: ['skill1S6', 24, 29, 'punch', 5, -12, 29], skill2: ['skill2S9', 8, 20, 'quake', 6, 14, 0], ult: ['ult3S7', 24, 31, 'clap', 5, 34, 4], dodge: ['dodgeS3', -4, 28, 'smoke', 5, -18, 0] },
  skills: { skill1: { mp: 20, cd: 3 }, skill2: { mp: 40, cd: 9 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 56, w: 20 }, skill1: { x0: 0, x1: 190, w: 22 }, skill2: { r: 92 }, ult: { x0: 0, x1: 140, w: 38 } },
  actions: FIGHTER_ACTIONS, cadence: [4.4, 6], face: ['idleF0', 0, 44],
  hit: 'thud', dash: 'smoke', sparks: [COLOR.white, COLOR.moon, COLOR.violet, '#c9bcff'],
  hitSound: (big) => Sound.punch(big),

  pose(kind, h, k) {
    const f = ['tumble', 'down', 'getup'].includes(kind) ? 'S' : h.face.face, n = FIGHTER_FRAMES[kind];
    const at = { idle: (k / 1.1) % 1, walk: (k / 2) % 1, run: (k / 2) % 1, flail: (k * 1.8) % 1 }[kind] ?? Math.min(k, 0.999);
    return kind + f + ((at * n) | 0);
  },
  frame(a, h) {
    const [from, to, name, times = 1] = a.seq.find((q) => h.t < q[1]) || a.seq.at(-1), n = FIGHTER_FRAMES[name], k = clamp((h.t - from) / (to - from), 0, 0.999);
    return name + h.face.face + ((((k * times) % 1) * n) | 0);
  },
};
