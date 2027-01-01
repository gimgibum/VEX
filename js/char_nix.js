'use strict';
// 닉스: 두 자루 에너지 총을 쏘는 현상금 사냥꾼. 기술 이름과 수치는 임시다.

const NIX_COLORS = ['#ffc4fa', '#ff62f0', '#ffffff', '#b82ce4'];
// 총알 한 발. side: 왼손과 오른손, deg: 튼 각도
function bolt(p, { deg = 0, side = 0, mult = 0.6, kb = 40, life = 0.4, ...spec } = {}) {
  const v = tilted(p.look, deg), at = { x: p.x + v.x * 20 - v.y * side, y: p.y + v.y * 20 + v.x * side, z: p.z, dir: p.dir };
  FX.aim('nix_muzzle', at, v, -2, { up: -4, layer: Cam.toView(v).y < -0.1 ? p : 'over' }); FX.light(at.x, at.y, 80, '#ff62f0', 0.1, 0.35); Sound.shot();
  shoot(p, v, { fx: 'nix_bolt', speed: 560, life, r: 7, side, ahead: 26, spec: { mult, kb, gain: 2, ...spec } });
}
// 터지는 큰 탄
function orb(p, { deg = 0, mult = 1.6, r = 40 } = {}) {
  const v = tilted(p.look, deg); Sound.shot(true); FX.light(p.x, p.y, 130, '#ff62f0', 0.2, 0.4);
  shoot(p, v, { fx: 'nix_orb', speed: 400, life: 0.5, r: 11, trail: NIX_COLORS, end: (s) => {
    FX.play('nix_boom', s.x, s.y, { up: 24, dur: 0.5 }); FX.play('nix_ring', s.x, s.y, { layer: 'ground', dur: 0.45 }); FX.light(s.x, s.y, 190, '#ff62f0', 0.35, 0.6); Sound.slam();
    strike(p, { at: s, r, mult, kb: 170, launch: 130, stop: 0.08, shake: 5, big: true, gain: 4, near: r + 20 });
  }, spec: { mult: 0.4, kb: 60, gain: 0 } });
}
const KICK = [[0, 0, 0, 0, 0], [0.03, 2, 1, 0, 1], [0.07, -6, 0, 0, -4], [0.16, -2, 0, 0, -1]]; // 총을 쏠 때의 반동
castKit({
  id: 'nix', name: '닉스', job: '현상금 사냥꾼 · 쌍 블래스터', about: '멀리서 에너지 탄을 쏩니다. 물러나면서도 쏠 수 있지만 한 발 한 발은 약합니다.',
  edge: '#9a7ab4', ghost: '#b82ce4', glow: '#ff62f0', sparks: NIX_COLORS, cadence: [3.6, 5.6],
  names: { attack: '사격', skill1: '부채 사격', skill2: '후퇴 사격', skill3: '방벽', ult: '전탄 발사', dodge: '회피' },
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '에너지 탄 다섯 발을 부채꼴로 쏘고 반동으로 물러납니다. 가까이에서 쏠수록 여러 발이 맞습니다.',
    skill2: '뒤로 미끄러지면서 다섯 발을 연달아 쏘고, 마지막에 큰 탄을 날립니다.',
    skill3: '1.7초 동안 방벽을 둘러 공격을 막습니다. 날아오는 것은 지우고, 다가온 상대는 밀어냅니다.',
    ult: '제자리에서 돌며 사방으로 탄을 쏟아낸 다음, 모은 힘을 터뜨려 둘레를 날립니다.',
  },
  skills: { skill1: { mp: 20, cd: 4 }, skill2: { mp: 25, cd: 6 }, skill3: { mp: 30, cd: 12 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 210, w: 12 }, skill1: { fan: 32, x1: 190 }, skill2: { x0: 0, x1: 200, w: 18 }, skill3: { r: 56 }, ult: { r: 190 } },
  range: 130, // 봇이 지키려는 거리
  ai: [['ult', 0, 150, 0.1, 0.7], ['skill3', 0, 54, 0.2, 0.4], ['skill2', 0, 110, 0.1, 0.5], ['skill1', 40, 165, 0.06, 0.55], ['attack', 30, 195, 0.3, 0.44, 15]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill2'],
  actions: {
    atk1: { dur: 0.3, chain: 0.18, free: 0.22, ...beat('basic', 0.06, 0.3, 'shot'), cues: [[0.06, (p) => bolt(p, { side: -4 })]] },
    atk2: { dur: 0.3, chain: 0.18, free: 0.22, ...beat('basic', 0.06, 0.3, 'shot'), cues: [[0.06, (p) => bolt(p, { side: 4 })]] },
    atk3: { dur: 0.36, chain: 0.24, free: 0.28, ...beat('skill1', 0.07, 0.36, 'shot'), cues: [[0.07, (p) => { bolt(p, { side: -6, mult: 0.5 }); bolt(p, { side: 6, mult: 0.5 }); }]] },
    // 모아 쏘기
    atk4: { dur: 0.72, chain: 0.56, free: 0.58, seq: [[0, 0.24, 'skill3', 1, 2], [0.24, 0.5, 'skill1', 3, 5], [0.5, 0.72, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.2, 4, 5, 0, 2], [0.25, -9, 1, 0, -8], [0.4, -4, 1, 0, -4], [0.72, 0, 0, 0, 0]], cues: [[0, (p) => { Sound.charge(0.2); FX.light(p.x, p.y, 120, '#ff62f0', 0.26, 0.4); FX.play('nix_ring', p.x, p.y, { layer: 'ground', dur: 0.3 }); }], [0.24, (p) => { p.push(-170); orb(p); FX.dust(p.x, p.y, 2); }]] },
    // 공중에서 아래쪽으로 세 발
    airAtk: { dur: 0.42, chain: 0.42, free: 0.42, seq: [[0, 0.06, 'basic', 1, 2], [0.06, 0.42, 'skill1', 3, 5]], sway: KICK, cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); }], ...[0.07, 0.14, 0.21].map((t, i) => [t, (p) => bolt(p, { deg: [0, -12, 12][i], mult: 0.5, life: 0.34 })])] },
    dodge: SLIP,
    skill1: {
      back: true, dur: 0.6, chain: 0.42, free: 0.46, ...beat('skill1', 0.18, 0.6, 'shot'),
      cues: [[0, (p) => { Sound.charge(0.16); FX.light(p.x, p.y, 120, '#ff62f0', 0.2, 0.35); }], [0.18, (p) => { p.push(-190); FX.dust(p.x, p.y, 3); p.jolt(3); for (const d of [-30, -15, 0, 15, 30]) bolt(p, { deg: d, mult: 0.9, kb: 120, life: 0.34, gain: 0 }); }]],
    },
    // 후퇴 사격: 미끄러져 물러나며 연달아 쏜다
    skill2: {
      back: true, dur: 0.86, chain: 0.66, free: 0.7, pass: true, glide: [0.06, 0.5, -110], seq: [[0, 0.06, 'skill2', 1, 2], [0.06, 0.62, 'skill2', 3, 5], [0.62, 0.86, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.06, -7, 5, 0, 0], [0.3, -8, 6, 0, 0], [0.5, -7, 5, 0, 0], [0.56, -11, 2, 0, -5], [0.86, 0, 0, 0, 0]],
      cues: [[0.02, (p) => { p.safe = 0.3; FX.play('smoke', p.x, p.y, { layer: 'under' }); FX.dust(p.x, p.y, 3); Sound.dodge(); }], ...[0.1, 0.18, 0.26, 0.34, 0.42].map((t, i) => [t, (p) => { bolt(p, { side: i & 1 ? 5 : -5, mult: 0.62, kb: 50, gain: 0 }); FX.dust(p.x, p.y); }]), [0.54, (p) => orb(p, { mult: 1.5 })]],
    },
    // 방벽: 둘레의 상대와 날아오는 것을 밀어낸다
    skill3: {
      dur: 0.5, chain: 0.34, free: 0.36, ...beat('skill3', 0.12, 0.5, 'cast'),
      cues: [[0.1, (p) => {
        FX.play('nix_shield', 0, 1, { follow: p, loop: true, dur: 1.7, fade: 0.16 }); FX.play('nix_ring', p.x, p.y, { layer: 'ground' }); Sound.just(); Sound.shot(true);
        lay(p, { follow: p, r: 54, life: 1.7, every: 0.28, guard: true, tick: () => { p.safe = Math.max(p.safe, 0.3); p.calm = World.time + 0.4; FX.light(p.x, p.y, 130, '#ff62f0', 0.3, 0.25); }, spec: { mult: 0.45, kb: 230, shake: 2 } });
      }]],
    },
    // 궁극기 전탄 발사: 제자리에서 돌며 사방으로 쏘고, 모은 힘을 터뜨린다
    ult: {
      dur: 2.3, chain: 2.06, free: 2.1, safe: true, seq: [[0, 0.3, 'ult', 1, 2], [0.3, 1.5, 'ult', 3, 5, 4], [1.5, 1.72, 'skill3', 1, 2], [1.72, 2.06, 'skill3', 3, 5], [2.06, 2.3, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.26, 0, 6, 0, 0], [0.5, 0, 0, 10, 0], [1.4, 0, 0, 12, 0], [1.66, 0, 8, 0, 0], [1.74, 0, 0, 6, 0], [2.3, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(2); Sound.dark(); Sound.charge(0.3); FX.play('nix_ring', p.x, p.y + 1, { layer: 'ground' }); FX.light(p.x, p.y, 240, '#ff62f0', 1.8, 0.5); FX.text('FULL BURST', p.x, p.y, -60, '#ffc4fa', 2, 1.4); }],
        ...Array.from({ length: 18 }, (_, i) => [0.32 + i * 0.062, (p) => { for (const q of [0, 120, 240]) bolt(p, { deg: i * 31 + q, mult: 0.8, kb: 70, life: 0.36, gain: 0, stop: 0.015 }); }]),
        [1.5, (p) => { FX.play('hole', p.x, p.y - 1, { up: -30, layer: 'under', dur: 0.3, fade: 0.08 }); Sound.charge(0.2); }],
        [1.72, (p) => {
          FX.flash = 0.35; Sound.slam(); Sound.shot(true); FX.play('nix_boom', p.x, p.y, { up: 26, layer: 'under' }); FX.play('nix_ring', p.x, p.y + 2, { layer: 'ground' });
          ringOut(p, 8, 84, (x, y, v, i) => FX.after(i * 0.02, () => FX.play('nix_boom', x, y, { up: 18, dur: 0.5, layer: layerAt(v) })));
          FX.light(p.x, p.y, 300, '#ff62f0', 0.8, 0.6); strike(p, { r: 126, mult: 3.6, kb: 260, launch: 200, stop: 0.16, shake: 10, big: true, gain: 0 });
        }]],
    },
  },
});
