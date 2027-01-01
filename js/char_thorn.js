'use strict';
// 쏜: 가시 낫과 덩굴, 독을 쓰는 독술사. 독은 잠시 동안 체력을 조금씩 깎는다. 기술 이름과 수치는 임시다.

const THORN_COLORS = ['#d8fa94', '#8adf4a', '#fdfff2', '#3f9e36'];
castKit({
  id: 'thorn', name: '쏜', job: '독술사 · 가시 낫', about: '낫으로 넓게 베고 독을 묻힙니다. 덩굴과 독 웅덩이로 설 자리를 빼앗습니다.',
  edge: '#77804f', ghost: '#3f9e36', glow: '#8adf4a', sparks: THORN_COLORS, cadence: [3.2, 5],
  names: { attack: '낫', skill1: '쌍월참', skill2: '가시덩굴', skill3: '독 웅덩이', ult: '가시 정원', dodge: '회피' },
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '낫으로 앞쪽을 넓게 두 번 벱니다. 맞은 상대는 독에 걸려 체력이 조금씩 줄어듭니다.',
    skill2: '앞쪽으로 가시가 줄지어 솟습니다. 맞은 상대는 1초 동안 덩굴에 묶이고 독에 걸립니다.',
    skill3: '앞쪽 바닥에 5초 동안 독 웅덩이를 만듭니다. 안에 있는 상대는 피해를 입고 독에 걸립니다.',
    ult: '둘레에서 가시와 덩굴이 솟아 상대를 묶고 독에 걸리게 한 다음, 낫을 크게 돌려 날립니다.',
  },
  skills: { skill1: { mp: 20, cd: 5 }, skill2: { mp: 30, cd: 7 }, skill3: { mp: 30, cd: 11 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 62, w: 30 }, skill1: { x0: 0, x1: 96, w: 40 }, skill2: { x0: 0, x1: 206, w: 20 }, skill3: { at: 80, r: 46 }, ult: { r: 134 } },
  ai: [['ult', 0, 100, 0.3, 0.7], ['skill1', 0, 86, 0.12, 0.55], ['skill3', 40, 120, 0.06, 0.5, 30], ['skill2', 60, 195, 0.05, 0.6, 22], ['attack', 0, 56, 1, 0.48]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill2'],
  actions: {
    atk1: { dur: 0.46, chain: 0.27, free: 0.35, ...beat('basic', 0.12, 0.46, 'heavy'), cues: [[0.05, (p) => { p.push(190); Sound.swing(0); }], [0.07, (p) => p.fx('thorn_reap', 10, { up: 4 })], [0.12, (p) => p.hitFront({ mult: 1.1, x0: -12, x1: 60, w: 30, kb: 80 })]] },
    atk2: { dur: 0.46, chain: 0.27, free: 0.35, ...beat('skill1', 0.12, 0.46, 'rise'), cues: [[0.05, (p) => { p.push(190); Sound.swing(1); }], [0.07, (p) => p.fx('thorn_slash', 0, { flip: 27 })], [0.12, (p) => p.hitFront({ mult: 1.15, x0: -12, x1: 62, w: 24, kb: 80 })]] },
    atk3: { dur: 0.54, chain: 0.36, free: 0.44, ...beat('skill2', 0.14, 0.54, 'heavy'), cues: [[0.07, (p) => { p.push(260); Sound.swing(3); FX.dust(p.x, p.y, 2); }], [0.1, (p) => { p.fx('thorn_slash', 4, { up: 4 }); p.fx('thorn_reap', 14, { up: 2 }); }], [0.14, (p) => p.hitFront({ mult: 1.4, x0: -12, x1: 68, w: 32, kb: 130, venom: 2, stop: 0.07, shake: 3 })]] },
    // 낫을 크게 한 바퀴 돌린다
    atk4: { dur: 0.78, chain: 0.6, free: 0.62, ...beat('skill3', 0.24, 0.78, 'spin', { turns: 1 }), cues: [[0.12, (p) => { p.push(260); Sound.swing(2); }], [0.19, (p) => { FX.play('thorn_spin', 0, 3, { follow: p, dir: p.dir, up: 4 }); FX.play('thorn_spin', 0, 3, { follow: p, dir: -p.dir, up: 14 }); p.fx('thorn_reap', 12, { up: 6 }); }], [0.24, (p) => { FX.play('thorn_ring', p.x, p.y + 1, { layer: 'ground', dur: 0.45 }); Sound.slam(); strike(p, { r: 72, mult: 2.2, kb: 200, launch: 140, venom: 3, stop: 0.12, shake: 6, big: true, gain: 6 }); }]] },
    airAtk: { dur: 0.46, chain: 0.46, free: 0.46, seq: [[0, 0.46, 'skill3', 3, 5, 1]], cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); Sound.swing(2); }], [0.09, (p) => { FX.play('thorn_spin', 0, 1, { follow: p, dir: p.dir, up: -6 }); p.fx('thorn_reap', 10, { up: -6 }); strike(p, { r: 58, mult: 1.35, kb: 120, launch: 70, venom: 1.5, stop: 0.06, shake: 3 }); }]] },
    dodge: SLIP,
    // 쌍월참: 커다란 초승달을 두 번 겹쳐 벤다
    skill1: {
      dur: 0.9, chain: 0.68, free: 0.72, safe: true, seq: [[0, 0.16, 'skill1', 1, 2], [0.16, 0.34, 'skill1', 3, 5], [0.34, 0.44, 'skill3', 1, 2], [0.44, 0.68, 'skill3', 3, 5], [0.68, 0.9, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.14, -8, 5, 0, -4], [0.2, 10, 4, 0, 7], [0.36, -5, 1, 4, 1], [0.46, 12, 5, 0, 10], [0.64, 9, 4, 0, 9], [0.9, 0, 0, 0, 0]],
      cues: [[0.1, (p) => { p.push(300); Sound.swing(0); FX.dust(p.x, p.y, 2); }], [0.13, (p) => { p.fx('thorn_reap', 20, { up: 2 }); p.fx('thorn_slash', 8); }], [0.18, (p) => p.hitFront({ mult: 1.2, x0: -16, x1: 78, w: 40, kb: 20, stun: 0.5, venom: 3, gain: 0 })], [0.38, (p) => { p.push(300); p.fx('thorn_cross', -16, { dur: 0.6 }); p.fx('thorn_reap', 28, { up: 10 }); Sound.swing(3); }],
        [0.46, (p) => { const at = p.ahead(40); FX.play('thorn_splash', at.x, at.y, { layer: 'ground' }); FX.light(at.x, at.y, 170, '#8adf4a', 0.35, 0.5); Sound.splat(); p.hitFront({ mult: 2.1, x0: -16, x1: 90, w: 42, kb: 200, launch: 140, venom: 4, stop: 0.12, shake: 7, big: true, gain: 0 }); }]],
    },
    // 가시덩굴: 앞쪽으로 가시가 차례로 솟고, 끝에서 덩굴이 후려친다
    skill2: {
      dur: 0.86, chain: 0.62, free: 0.66, ...beat('skill2', 0.22, 0.86, 'heavy'),
      cues: [[0, (p) => { Sound.vine(); FX.light(p.x, p.y, 120, '#8adf4a', 0.24, 0.35); }], [0.22, (p) => {
        const v = { ...p.look }, from = { x: p.x, y: p.y }, hit = []; p.fx('thorn_reap', 8, { up: -4 }); Sound.slam(); p.jolt(3);
        for (let i = 0; i < 6; i++) FX.after(i * 0.055, () => {
          const s = i & 1 ? 8 : -8, x = from.x + v.x * (34 + i * 32) - v.y * s, y = from.y + v.y * (34 + i * 32) + v.x * s; if (Arena.edge(x, y) < 2) return;
          FX.play('thorn_spine', x, y, { dir: i & 1 ? 1 : -1, dur: 0.9, layer: layerAt(v) }); FX.dust(x, y, 2); FX.light(x, y, 90, '#8adf4a', 0.2, 0.3); Sound.vine();
          const got = strike(p, { at: { x, y, z: 0 }, dir: v, r: 24, mult: 1.7, kb: 40, stun: 1, venom: 3, skip: hit, stop: 0.05, shake: 4, gain: 0, near: 44 }); hit.push(...got); for (const f of got) FX.play('thorn_snare', 0, 2, { follow: f, dur: 1 });
        });
      }]],
    },
    // 독 웅덩이: 앞쪽에 한동안 남아 밟는 상대를 중독시킨다
    skill3: {
      dur: 0.68, chain: 0.46, free: 0.5, ...beat('skill3', 0.18, 0.68, 'throw'),
      cues: [[0, () => Sound.vine()], [0.18, (p) => {
        const at = p.ahead(80); Sound.splat(); FX.play('thorn_splash', at.x, at.y, { layer: 'under' }); FX.light(at.x, at.y, 150, '#8adf4a', 0.4, 0.4); strike(p, { at: { ...at, z: 0 }, r: 44, mult: 1, kb: 60, venom: 3, gain: 0, near: 64 });
        FX.after(0.16, () => FX.play('thorn_puddle', at.x, at.y + 4, { layer: 'ground', loop: true, dur: 5, fade: 0.2 }));
        lay(p, { x: at.x, y: at.y, r: 46, life: 5.1, wait: 0.5, every: 0.5, tick: (z) => FX.light(z.x, z.y, 110, '#8adf4a', 0.5, 0.25), spec: { mult: 0.35, kb: 0, stun: 0.12, venom: 3 } });
      }]],
    },
    // 궁극기 가시 정원: 둘레에서 가시와 덩굴이 솟아 모두를 묶고, 낫으로 한꺼번에 거둔다
    ult: {
      dur: 2.6, chain: 2.34, free: 2.4, safe: true, seq: [[0, 0.5, 'ult', 1, 2], [0.5, 1.2, 'ult', 3, 5, 1], [1.2, 1.76, 'ult', 1, 2], [1.76, 2.2, 'ult', 3, 5, 2], [2.2, 2.6, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.44, 0, 9, 0, 0], [0.6, 0, 0, 9, 0], [1, 0, 0, 6, 0], [1.3, 0, 7, 0, 0], [1.7, 0, 8, 0, 0], [1.82, 0, 0, 10, 0], [2.1, 0, 0, 4, 0], [2.3, 0, 4, 0, 0], [2.6, 0, 0, 0, 0]],
      cues: [[0, (p) => { FX.darken(2.1); Sound.dark(); Sound.vine(); FX.play('thorn_ring', p.x, p.y + 1, { layer: 'ground' }); FX.light(p.x, p.y, 240, '#8adf4a', 2, 0.5); FX.text('THORN GARDEN', p.x, p.y, -60, '#d8fa94', 2, 1.4); }],
        ...[[0.5, 6, 52, 0], [0.66, 9, 88, 0.5], [0.82, 12, 122, 0]].map(([t, n, r, turn], k) => [t, (p) => {
          Sound.vine(); Sound.slam(); p.jolt(4); ringOut(p, n, r, (x, y, v, i) => { if (Arena.edge(x, y) > 2) { FX.play('thorn_spine', x, y, { dir: i & 1 ? 1 : -1, dur: 2.3 - t, layer: layerAt(v) }); FX.light(x, y, 80, '#8adf4a', 0.2, 0.3); } }, turn);
          for (const f of strike(p, { r: 132, mult: 0.9, kb: -50, stun: 1.4, venom: 4, soft: true, stop: 0.04, shake: 3, gain: 0 })) if (!k) FX.play('thorn_snare', 0, 2, { follow: f, dur: 1.3 });
        }]),
        ...[1, 1.2, 1.4].map((t, i) => [t, (p) => { Sound.vine(); ringOut(p, 4, 64 + i * 14, (x, y, v) => FX.play('thorn_vine', x, y, { dir: Cam.toView(v).x < 0 ? 1 : -1, layer: layerAt(v), dur: 0.8 }), i * 0.33); FX.after(0.28, () => strike(p, { r: 132, mult: 0.6, kb: -40, stun: 0.8, venom: 4, soft: true, stop: 0.03, shake: 3, gain: 0 })); }]),
        [1.8, (p) => {
          FX.flash = 0.35; Sound.slam(); Sound.swing(3); Sound.splat(); FX.play('thorn_ring', p.x, p.y + 2, { layer: 'ground' }); for (const [d, u] of [[1, 2], [-1, 14], [1, 26]]) FX.play('thorn_spin', p.x, p.y + 4, { dir: d, up: u });
          ringOut(p, 8, 46, (x, y, v) => FX.aim('thorn_reap', { x: p.x, y: p.y, z: 0 }, v, 54, { layer: layerAt(v) })); ringOut(p, 5, 84, (x, y) => FX.play('thorn_splash', x, y, { layer: 'ground' }), 0.5);
          FX.light(p.x, p.y, 300, '#8adf4a', 0.8, 0.6); strike(p, { r: 136, mult: 4.4, kb: 240, launch: 210, venom: 5, stop: 0.17, shake: 12, big: true, gain: 0 });
        }]],
    },
  },
});
