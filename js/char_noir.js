'use strict';
// Noir: 쌍단검을 쓰는 암살자. 그림은 assets/source 의 시트에서 잘라 쓴다(js/sprites.js).

/* 행동 표. poses: [끝나는 시각, 프레임], cues: [시각, 할 일].
   alt: 옆이 아닌 방향을 볼 때 poses 의 차례대로 대신 쓸 프레임. 방향마다 같은 캐릭터 시트의 그 방향 그림을 쓴다
   큰 이펙트는 p.fx(이름, 앞으로 떨어진 거리)로 겹치고, 바라보는 방향의 프레임이 나온다.
   chain: 다음 공격으로 이을 수 있는 시각, free: 이동으로 풀 수 있는 시각
   glide: [시작, 끝, 바라보는 쪽으로 나아갈 거리], spin: [시작, 끝, 한 장 시간, 프레임들] */
const NOIR_ACTIONS = {
  atk1: {
    dur: 0.38, chain: 0.21, free: 0.29, poses: [[0.06, 'slash1'], [0.15, 'slash3'], [0.25, 'slash2'], [1, 'slash1']],
    alt: {
      D: ['slash1', 'slash3', 'slash9', 'slash1'],
      F: ['spin2', 'slash1', 'aerial10', 'idleF'],
      U: ['walkU1', 'runU3', 'runU2', 'idleU'],
      B: ['walkB0', 'walkB1', 'runB2', 'idleB'],
    },
    cues: [[0.03, (p) => { p.push(200); Sound.swing(0); }],
      [0.06, (p) => p.fx('slash', -4)],
      [0.08, (p) => p.hitFront({ mult: 1, x0: -10, x1: 58, w: 18, kb: 70 })]],
  },
  atk2: {
    dur: 0.4, chain: 0.22, free: 0.3, poses: [[0.06, 'slash9'], [0.17, 'slash4'], [0.27, 'slash5'], [1, 'slash1']],
    alt: {
      D: ['spin2', 'slash9', 'slash5', 'slash1'],
      F: ['spin1', 'spin6', 'slash1', 'idleF'],
      U: ['runU2', 'runU1', 'runU3', 'idleU'],
      B: ['walkB1', 'runB0', 'runB3', 'idleB'],
    },
    cues: [[0.03, (p) => { p.push(170); Sound.swing(1); }],
      [0.06, (p) => p.fx('reap', 14, { up: 4 })],
      [0.08, (p) => p.hitFront({ mult: 1.15, x0: -10, x1: 58, w: 21, kb: 80 })]],
  },
  atk3: {
    dur: 0.46, chain: 0.29, free: 0.35, poses: [[0.09, 'spin2'], [0.23, 'slash6'], [0.34, 'slash7'], [1, 'slash9']],
    alt: {
      D: ['spin2', 'slash7', 'slash9', 'slash1'],
      F: ['spin2', 'spin4', 'spin6', 'idleF'],
      U: ['walkU3', 'runU3', 'runU1', 'idleU'],
      B: ['walkB0', 'runB4', 'runB1', 'idleB'],
    },
    cues: [[0.06, (p) => { p.push(300); Sound.swing(3); FX.dust(p.x - p.look.x * 14, p.y - p.look.y * 14, 2); }],
      [0.09, (p) => { p.fx('slash', 6, { up: 6 }); p.fx('claw', 14); }],
      [0.11, (p) => p.hitFront({ mult: 1.35, x0: -10, x1: 66, w: 21, kb: 150, stop: 0.07, shake: 3 })]],
  },
  // 마무리: 몸을 낮춰 파고들며 앞을 길게 벤다.
  atk4: {
    dur: 0.64, chain: 0.48, free: 0.48, poses: [[0.09, 'rush1'], [0.28, 'slash8'], [0.42, 'slash7'], [1, 'slash9']],
    alt: {
      D: ['rush2', 'runD4', 'slash9', 'slash1'],
      F: ['hit3', 'runF2', 'slash1', 'idleF'],
      U: ['runU0', 'runU3', 'runU2', 'idleU'],
      B: ['runB1', 'runB3', 'runB0', 'idleB'],
    },
    cues: [[0.07, (p) => { p.push(420); Sound.swing(2); FX.dust(p.x - p.look.x * 14, p.y - p.look.y * 14, 3); }],
      [0.11, (p) => p.fx('cleave', 6)],
      [0.13, (p) => {
        const n = 46, at = p.ahead(n);
        p.fx('thrust', -10, { up: -4 }); p.burst('crash', n);
        FX.debris(at.x, at.y, [COLOR.slate, COLOR.crimson], 8);
        p.hitFront({ mult: 2.2, x0: -12, x1: 84, w: 20, kb: 190, launch: 130, stop: 0.11, shake: 6, big: true, gain: 6 });
      }]],
  },
  // 월영섬(대쉬 베기): 몸을 낮췄다가 바라보는 쪽으로 꿰뚫고 지나가며 베고, 그 길에서 맞은 적에게 뒤늦게 칼자국이 터진다.
  skill1: {
    dur: 0.92, chain: 0.62, free: 0.68, safe: true, pass: true, glide: [0.16, 0.32, 200],
    poses: [[0.06, 'rush1'], [0.11, 'rush2'], [0.16, 'rush3'], [0.2, 'rush4'], [0.25, 'rush5'], [0.48, 'rush6'], [0.68, 'rush7'], [1, 'rush4']],
    alt: {
      D: ['rush1', 'rush2', 'rush2', 'runD0', 'runD4', 'runD4', 'slash9', 'slash1'],
      F: ['hit3', 'hit3', 'runF1', 'runF2', 'runF2', 'runF5', 'slash1', 'idleF'],
      U: ['runU0', 'runU0', 'runU2', 'runU3', 'runU3', 'runU3', 'runU2', 'idleU'],
      B: ['runB1', 'runB1', 'runB0', 'runB3', 'runB3', 'runB3', 'runB0', 'idleB'],
    },
    cues: [[0, (p) => { FX.play('blink', p.x, p.y, { layer: 'under' }); FX.light(p.x, p.y, 110, COLOR.violet, 0.3, 0.3); FX.darken(0.7); }],
      [0.16, (p) => { FX.play('smoke', p.x, p.y, { layer: 'under' }); FX.dust(p.x, p.y, 3); Sound.flash(); p.jolt(3); }],
      [0.325, (p) => {
        const gone = p.gone(), v = p.look; // 벽에 막히면 덜 나아간다
        FX.light(p.x, p.y, 190, COLOR.violet, 0.35, 0.4); Sound.swing(3);
        for (let i = 0; i < 3; i++) p.burst('thrust', ((i * 62 - 150) * gone) / 200, { up: i * 5 - 6, dur: 0.3 + i * 0.05 });
        const foes = strike(p, { x0: -gone - 8, x1: 24, w: 22, mult: 0.9, kb: 10, stop: 0.08, shake: 4, gain: 0 }); // 실제로 지나온 길에 있던 적만 맞는다
        if (foes.length) for (let i = 0; i < 4; i++) FX.after(0.1 + i * 0.06, () => {
          for (const f of foes) if (!f.dead) cutOn(f, ['claw', 'cross', 'claw', 'cross'][i], spun(v, [0, 4, 2, 0][i]));
          if (i === 3) FX.light(foes[0].x, foes[0].y, 190, COLOR.crimson, 0.45, 0.4);
          strike(p, i === 3
            ? { only: foes, mult: 2, kb: 270, launch: 130, stop: 0.09, shake: 6, big: true, gain: 0 }
            : { only: foes, mult: 0.5, kb: 10, stop: 0.02, shake: 2, gain: 0 });
        });
      }]],
  },
  // 흑야(회전 베기): 주변이 어두워지고 두 칼로 몰아치듯 돌며 적을 끌어들인 뒤, 마지막에 바라보는 쪽으로 크게 베어 날린다.
  skill2: {
    dur: 1.34, chain: 1.1, free: 1.14, safe: true, spin: [0.14, 0.88, 0.05, ['spin3', 'spin4', 'spin7', 'spin8', 'spin9']],
    poses: [[0.07, 'spin1'], [0.14, 'spin2'], [0.9, 'spin4'], [1.02, 'spin8'], [1.12, 'spin5'], [1.24, 'spin6'], [2, 'spin1']],
    alt: {
      D: ['spin1', 'spin2', 'spin4', 'spin8', 'spin5', 'slash9', 'slash1'],
      F: ['spin1', 'spin2', 'spin4', 'spin4', 'spin6', 'slash1', 'idleF'],
      U: ['idleU', 'walkU1', 'spin4', 'runU3', 'runU3', 'runU2', 'idleU'],
      B: ['idleB', 'walkB1', 'spin4', 'runB3', 'runB3', 'runB0', 'idleB'],
    },
    cues: [[0, (p) => { FX.darken(1.1); Sound.dark(); FX.light(p.x, p.y, 200, COLOR.violet, 1.1, 0.3); FX.play('hole', 0, -1, { follow: p, up: -36, layer: 'under', fade: 0.12 }); }],
      ...[0.17, 0.29, 0.41, 0.53, 0.65, 0.77].map((t, i) => [t, (p) => {
        Sound.swing(i % 3); FX.light(p.x, p.y, 130, COLOR.crimson, 0.2, 0.3); FX.dust(p.x, p.y);
        if (i % 3 === 2) FX.play('spin', p.x, p.y + 6, { dir: i & 1 ? -1 : 1, up: 10 }); else p.fx('reap', 4, { up: (i % 3) * 5 }, spun(p.look, i * 3)); // 돌 때마다 다른 방향을 벤다
        strike(p, { r: 66, mult: 0.55, kb: -90, stop: 0.03, shake: 3, gain: 0 });
      }]),
      [0.92, (p) => {
        FX.sprite(Art.shock, p.x, p.y, { dur: 0.45, layer: 'ground' });
        FX.play('doom', p.x, p.y, { layer: 'under' }); FX.play('ring', p.x, p.y + 2, { layer: 'ground' }); FX.play('spin', p.x, p.y + 4, { dir: p.dir }); FX.play('spin', p.x, p.y + 4, { dir: -p.dir, up: 16 });
        p.fx('cleave', 8); p.burst('thrust', 0); p.burst('crash', 56);
        FX.light(p.x, p.y, 230, COLOR.crimson, 0.5, 0.5); FX.debris(p.x, p.y, [COLOR.crimson, COLOR.wine, COLOR.slate], 20);
        FX.flash = 0.35; Sound.slam();
        const last = { mult: 2.8, kb: 280, launch: 160, stop: 0.13, shake: 8, big: true, gain: 0 }, near = strike(p, { r: 76, ...last }); // 둘레
        strike(p, { x0: 0, x1: 128, w: 34, ...last, skip: near }); // 바라보는 쪽은 더 멀리
      }]],
  },
  // 그림자 밟기: 그림자를 남기고 앞으로 빠져나간다. 다시 누르면 그림자가 있던 자리로 돌아가며, 두 자리를 함께 벤다.
  skill3: {
    dur: 0.46, chain: 0.28, free: 0.32, safe: true, pass: true, glide: [0.04, 0.16, 96],
    poses: [[0.05, 'rush1'], [0.17, 'dash8'], [0.3, 'dash7'], [1, 'slash1']],
    alt: { D: ['rush1', 'runD4', 'runD1', 'slash1'], F: ['hit3', 'runF2', 'runF5', 'idleF'], U: ['runU0', 'runU3', 'runU2', 'idleU'], B: ['runB1', 'runB3', 'runB0', 'idleB'] },
    cues: [[0.03, (p) => {
      const at = new Actor(p.x, p.y), pose = p.pose, dir = p.dir; Sound.dark(); Sound.flash(); FX.play('blink', p.x, p.y, { layer: 'under' }); FX.light(p.x, p.y, 120, COLOR.violet, 0.4, 0.4);
      const s = p.shade = { x: p.x, y: p.y, art: FX.play('shade', at.x, at.y, { layer: at, loop: true, dur: 3.5, fade: 0.1 }) };
      FX.brush('under', 3.5, (g, t) => { if (p.shade !== s) return false; const c = Cam.project(at.x, at.y); if (t > 2.9 && ((t * 16) | 0) & 1) return; drawFrame(g, p.kit, 'ghost', pose, c.x, c.y, dir, { alpha: 0.6 + Math.sin(t * 5) * 0.15 }); });
      p.more = { name: 'skill3', t: 3.5, act: 'swap', end: (q) => { q.shade = null; FX.play('smoke', at.x, at.y); }, use: (h, T) => groundDist(T, at) < 50 || h.hp < 60 };
    }], [0.17, (p) => { FX.play('smoke', p.x, p.y, { layer: 'under' }); FX.dust(p.x, p.y, 2); }]],
  },
  swap: {
    dur: 0.56, chain: 0.34, free: 0.4, safe: true, pass: true, spin: [0.06, 0.24, 0.05, ['spin3', 'spin4', 'spin7', 'spin8', 'spin9']], poses: [[0.07, 'spin1'], [0.24, 'spin4'], [0.4, 'spin6'], [1, 'slash1']],
    alt: { D: ['spin1', 'spin4', 'slash9', 'slash1'], F: ['spin1', 'spin4', 'spin6', 'idleF'], U: ['idleU', 'spin4', 'runU2', 'idleU'], B: ['idleB', 'spin4', 'runB0', 'idleB'] },
    cues: [[0, (p) => {
      const s = p.shade, old = { x: p.x, y: p.y, z: 0 }; p.shade = null; if (!s) return; s.art.t = s.art.dur; Sound.flash(); Sound.swing(3); FX.darken(0.3);
      for (const q of [old, s]) { FX.play('blink', q.x, q.y); FX.light(q.x, q.y, 150, COLOR.crimson, 0.3, 0.4); }
      const d = Math.hypot(s.x - old.x, s.y - old.y), a = Cam.project(old.x, old.y, 26), b = Cam.project(s.x, s.y, 26); if (d > 8) FX.brush('over', 0.22, (g, t, k) => { dotLine(g, a.x, a.y, b.x, b.y, '#6d5cc4', 5 * (1 - k), k * 0.7, 1); dotLine(g, a.x, a.y, b.x, b.y, '#ffffff', 2 * (1 - k), k * 0.7, 1); });
      p.x = s.x; p.y = s.y; p.z = 0; p.vx = p.vy = 0; p.calm = World.time + 0.3;
      const cut = (at, mult) => { FX.play('spin', at.x, at.y + 4, { dir: p.dir }); for (let i = 0; i < 3; i++) FX.aim('slash', at, tilted(p.look, i * 120), -2, { up: 4, layer: layerAt(tilted(p.look, i * 120)) }); strike(p, { at: { x: at.x, y: at.y, z: 0 }, r: 58, mult, kb: 240, launch: 125, stop: 0.08, shake: 5, big: true, gain: 0 }); };
      cut(p, 2); FX.after(0.07, () => { if (!p.dead) cut(old, 1.5); });
    }]],
  },
  /* 궁극기 혈월(BLOOD MOON). 원본 그림과 설명을 따른 다섯 단계다.
     발동: 붉은 잔상, 돌진: 검붉은 잔상과 함께 바라보는 쪽으로 순간 이동, 회전: 붉고 흰 거대한 초승달, 폭발: 보랏빛과 붉은 기둥, 마무리: 연기가 걷히고 기본 자세 */
  ult: {
    dur: 2.62, chain: 2.3, free: 2.36, safe: true, pass: true, glide: [0.42, 0.56, 110],
    spin: [0.56, 1.42, 0.072, ['ult4', 'ult5', 'ult6', 'ult7']],
    poses: [[0.2, 'ult1'], [0.42, 'ult2'], [0.56, 'ult3'], [1.62, 'ult8'], [1.98, 'ult9'], [2.18, 'ult10'], [2.38, 'ult12'], [2.5, 'ult14'], [3, 'ult13']],
    alt: {
      D: ['ult1', 'ult2', 'ult2', 'ult8', 'ult9', 'ult10', 'ult12', 'ult14', 'ult13'],
      F: ['ult1', 'hit3', 'runF2', 'ult8', 'ult9', 'ult10', 'ult12', 'ult13', 'ult13'],
      U: ['idleU', 'runU0', 'runU3', 'ult8', 'ult9', 'ult10', 'ult12', 'idleU', 'idleU'],
      B: ['idleB', 'runB1', 'runB3', 'ult8', 'ult9', 'ult10', 'ult12', 'idleB', 'idleB'],
    },
    cues: [[0, (p) => {
      FX.darken(2.2); Sound.dark(); p.jolt(3);
      FX.play('moon', 0, -2, { follow: { get x() { return p.x; }, get y() { return p.y; }, z: 0 }, up: 92, layer: 'under', dur: 2.3, fade: 0.2 });
      FX.light(p.x, p.y, 230, COLOR.crimson, 1.4, 0.5); FX.text('BLOOD MOON', p.x, p.y, -60, COLOR.ember, 2, 1.4);
      for (let i = 0; i < 6; i++) FX.after(i * 0.06, () => { for (const k of [-1, 1]) FX.ghost(p, 'ghostRed', p.pose, 0.3, k * (10 + i * 5)); });
    }],
    [0.2, (p) => { FX.play('ring', p.x, p.y + 1, { layer: 'ground', dur: 0.4 }); Sound.warn(); }],
    [0.42, (p) => { FX.play('blink', p.x, p.y, { layer: 'under' }); FX.dust(p.x, p.y, 4); Sound.flash(); p.jolt(4); }],
    [0.565, (p) => {
      const gone = p.gone();
      for (let i = 0; i < 3; i++) p.burst('thrust', ((i * 50 - 130) * gone) / 110, { up: i * 5 - 6 });
      strike(p, { x0: -gone - 8, x1: 36, w: 24, mult: 1, kb: 20, stop: 0.07, shake: 4, gain: 0 });
    }],
    ...[0.6, 0.72, 0.84, 0.96, 1.08, 1.2, 1.32].map((t, i) => [t, (p) => {
      p.fx('reap', 6, { up: (i % 3) * 7 }, spun(p.look, i * 3));
      if (i & 1) FX.play('spin', p.x + 6, p.y + 3, { dir: -1, up: 12, layer: 'under' }); else p.fx('slash', -4, { up: 4 }, spun(p.look, i * 3 + 4));
      FX.light(p.x, p.y, 170, i & 1 ? COLOR.violet : COLOR.crimson, 0.22, 0.4); Sound.swing(i % 4);
      strike(p, { r: 78, mult: 0.6, kb: -80, stop: 0.025, shake: 3, gain: 0 });
    }]),
    [1.42, (p) => { FX.play('hole', p.x, p.y - 1, { up: -30, layer: 'under', dur: 0.26, fade: 0.08 }); FX.light(p.x, p.y, 200, COLOR.moon, 0.25, 0.5); Sound.just(); }],
    [1.62, (p) => {
      // 폭발: 바라보는 쪽부터 둘레를 따라 기둥이 차례로 솟는다.
      FX.flash = 0.4; Sound.slam(); FX.play('slam', p.x, p.y + 1, { layer: 'under' }); FX.play('ring', p.x, p.y + 2, { layer: 'ground' });
      FX.sprite(Art.shock, p.x, p.y, { dur: 0.55, layer: 'ground' });
      for (let i = 0; i < 6; i++) {
        const turn = Math.atan2(p.look.y, p.look.x) + ([0, 1, 5, 2, 4, 3][i] / 6) * TAU, x = p.x + Math.cos(turn) * 84, y = p.y + Math.sin(turn) * 84, k = Cam.toView({ x: x - p.x, y: y - p.y }).y;
        FX.after(0.05 + i * 0.045, () => { FX.play(i & 1 ? 'pillar2' : 'pillar', x, y, { layer: k < 0 ? 'under' : 'over' }); FX.light(x, y, 120, i & 1 ? COLOR.violet : COLOR.crimson, 0.4, 0.5); if (!(i & 1)) Sound.slam(); });
      }
      FX.light(p.x, p.y, 300, COLOR.crimson, 0.9, 0.6); FX.debris(p.x, p.y, [COLOR.crimson, COLOR.violet, COLOR.wine, COLOR.slate], 34);
      strike(p, { r: 140, mult: 5, kb: 270, launch: 230, stop: 0.16, shake: 11, big: true, gain: 0 });
    }],
    [1.86, (p) => strike(p, { r: 140, mult: 2, kb: 270, launch: 130, stop: 0.06, shake: 7, big: true, gain: 0 })],
    [2.18, (p) => { for (const k of [-24, 0, 24]) FX.play('smoke', p.x + k, p.y - 2, { layer: 'under' }); }]],
  },
  // 공중 베기: 떨어지는 동안 한 번 쓸 수 있다.
  airAtk: {
    dur: 0.42, chain: 0.42, free: 0.42, poses: [[0.07, 'aerial5'], [0.2, 'aerial6'], [0.32, 'aerial8'], [1, 'aerial9']],
    alt: {
      D: ['aerial5', 'aerial6', 'aerial8', 'aerial9'],
      F: ['aerial5', 'aerial10', 'slash1', 'aerial10'],
      U: ['runU2', 'runU3', 'runU2', 'runU1'],
      B: ['runB1', 'runB5', 'runB4', 'runB1'],
    },
    cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); Sound.swing(2); }],
      [0.08, (p) => {
        FX.play('spin', 0, 1, { follow: p, dir: p.dir, up: -8 }); p.fx('claw', 14); FX.light(p.x + p.look.x * 20, p.y + p.look.y * 20, 120, COLOR.violet, 0.22, 0.3);
        strike(p, { x0: -16, x1: 60, w: 21, mult: 1.3, kb: 110, launch: 60, stop: 0.06, shake: 3 });
      }]],
  },
  dodge: {
    dur: 0.32, chain: 0.2, free: 0.28, pass: true, poses: [[0.05, 'dash9'], [0.11, 'dash2'], [0.22, 'dash8'], [1, 'dash7']],
    alt: {
      D: ['runD0', 'runD4', 'runD4', 'runD1'],
      F: ['runF1', 'runF2', 'runF2', 'runF5'],
      U: ['runU2', 'runU3', 'runU3', 'runU2'],
      B: ['runB0', 'runB3', 'runB3', 'runB0'],
    },
    cues: [],
  },
};

// 적의 몸 위에 v 방향으로 칼자국을 남긴다. 이펙트의 가운데가 몸에 오도록 당겨서 그린다.
function cutOn(f, name, v) { FX.aim(name, f, v, name === 'cross' ? -54 : -28); }

// 바라보는 방향별 프레임. walk, run: [이름, 프레임 수, 한 바퀴의 걸음 수], air: [올라갈 때, 내려올 때]
const NOIR_MOVES = {
  S: { idle: ['idleS0', 'idleS1'], walk: ['walkS', 4, 2], run: ['runS', 6, 1], air: ['aerial4', 'aerial9'], tell: 'rush2' },
  D: { idle: ['idleD'], walk: ['walkD', 4, 2], run: ['runD', 6, 1], air: ['aerial4', 'aerial9'], tell: 'rush2' },
  F: { idle: ['idleF'], walk: ['walkF', 4, 2], run: ['runF', 6, 2], air: ['aerial1', 'aerial10'], tell: 'hit3' },
  U: { idle: ['idleU'], walk: ['walkU', 4, 2], run: ['runU', 4, 1], air: ['runU3', 'runU1'], tell: 'runU0' },
  B: { idle: ['idleB'], walk: ['walkB', 4, 2], run: ['runB', 6, 2], air: ['runB5', 'runB1'], tell: 'runB1' },
};

CHARS.noir = {
  id: 'noir', name: 'Noir', job: '쌍단검 암살자', about: '빠르게 파고들어 베고, 등 뒤를 노리면 반드시 치명타가 됩니다.',
  src: 'assets/sprites/noir.png', sprites: SPRITES, edge: '#61558f', ghost: '#6d5cc4',
  names: { attack: '쌍단검', skill1: '월영섬', skill2: '흑야', skill3: '그림자 밟기', ult: '혈월', dodge: '회피' },
  shout: '붉은 달 아래|스러져라!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#1c0410', '#d01236', '#ff6478', '#ff9a8a'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '앞으로 순식간에 파고들며 지나온 길을 벱니다. 맞은 상대에게는 칼자국이 세 번 터지고, 마지막에 크게 날아갑니다.',
    skill2: '빠르게 돌며 둘레의 상대를 끌어들이고, 마지막에 바라보는 쪽으로 크게 베어 날립니다.',
    skill3: '그림자를 남기고 앞으로 빠져나갑니다. 3.5초 안에 다시 누르면 그림자 자리로 돌아가며, 떠난 자리와 돌아간 자리를 함께 벱니다.',
    ult: '앞으로 파고들어 둘레를 몰아치듯 벤 다음, 붉은 기둥을 터뜨려 모두 날려 보냅니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['10 → 11.5 → 13.5 → 22', '공중 13', '등 뒤에서 베면 반드시 치명타 ×1.6'],
    skill1: ['44', '지나가며 9', '칼자국 5 × 3', '마지막 20'],
    skill2: ['61', '회전 5.5 × 6', '마지막 28'],
    skill3: ['35', '돌아간 자리 20', '떠난 자리 15'],
    ult: ['122', '파고들며 10', '회전 6 × 7', '폭발 50', '마무리 20'],
  },
  icons: { attack: ['icon_attack'], skill1: ['icon_skill1'], skill2: ['icon_skill2'], skill3: 9, ult: ['icon_ult'], dodge: ['icon_dodge'] },
  skills: { skill1: { mp: 20, cd: 3 }, skill2: { mp: 40, cd: 9 }, skill3: { mp: 20, cd: 9 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 62, w: 20 }, skill1: { x0: 0, x1: 222, w: 22 }, skill2: { r: 78 }, skill3: { x0: 0, x1: 110, w: 20 }, ult: { r: 140 } },
  ai: [['ult', 0, 74, 0.3, 0.7], ['skill2', 0, 64, 0.45, 0.6], ['skill1', 62, 165, 0.06, 0.62], ['skill3', 0, 110, 0.05, 0.35], ['attack', 0, 52, 1, 0.44]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill3', 'skill2'],
  actions: NOIR_ACTIONS, cadence: [3.4, 3.8], backstab: true, face: ['idleF', 0, 37],
  hit: 'hit', dash: 'blink', sparks: [COLOR.white, COLOR.moon, COLOR.silver, COLOR.crimson],
  trail: (act) => (act === 'ult' ? 'ghostRed' : 'ghost'),
  hitSound: (big) => Sound.hit(big),
  mark: (f, v) => cutOn(f, 'cross', v),

  pose(kind, h, k) {
    const f = h.face.face, m = NOIR_MOVES[f];
    switch (kind) {
      case 'idle': return m.idle[k % 1.5 < 0.85 ? 0 : 1] || m.idle[0];
      case 'walk': case 'run': { const [name, n, steps] = m[kind]; return name + ((((k / steps) % 1) * n) | 0); }
      case 'rise': return m.air[0];
      case 'fall': return m.air[1];
      case 'tell': return k < 0.5 && f === 'S' ? 'rush1' : m.tell;
      case 'hurt': return k < 0.4 ? 'hit4' : 'hit3';
      case 'tumble': return k < 0.55 ? 'hit4' : 'hit8';
      case 'down': return 'hit9';
      case 'getup': return k < 0.35 ? 'hit8' : k < 0.75 ? 'rush1' : 'hit3';
      case 'flail': return ['aerial10', 'aerial1', 'aerial9', 'aerial1'][((k * 10) | 0) % 4];
      case 'win': return k < 0.5 ? 'ult14' : 'ult13';
    }
    return 'idleF';
  },
  frame(a, h) {
    const i = a.poses.findIndex((q) => h.t < q[0]), k = i < 0 ? a.poses.length - 1 : i;
    if (a.spin && h.t > a.spin[0] && h.t < a.spin[1]) { // 좌우로 번갈아 뒤집어 회전시킨다
      const n = ((h.t - a.spin[0]) / a.spin[2]) | 0, list = a.spin[3];
      h.turn = n & 1 ? -1 : 1;
      return list[n % list.length];
    }
    return a.alt[h.face.face]?.[k] || a.poses[k][1];
  },
};
