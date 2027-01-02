'use strict';
// Nix: 총과 장비로 자리를 만드는 현상금 사냥꾼. 벽에 튕기는 원반, 직접 모는 로켓, 전자기 폭발, 돌려 가며 쓸어 내는 광선. 기술 이름과 수치는 임시다.

const NIX_COLORS = ['#ffc4fa', '#ff62f0', '#ffffff', '#b82ce4'], VOLT = ['#dffbff', '#7fdcff', '#ffffff', '#2f7dff'];
// 총알 한 발. side: 왼손과 오른손, deg: 튼 각도, from: 몸이 아닌 다른 자리에서 쏠 때
function bolt(p, { deg = 0, side = 0, mult = 0.6, kb = 40, life = 0.4, from = null, v = tilted(p.look, deg), ...spec } = {}) {
  const o = from || p, at = { x: o.x + v.x * 20 - v.y * side, y: o.y + v.y * 20 + v.x * side, z: o.z || 0, dir: p.dir };
  FX.aim('nix_muzzle', at, v, -2, { up: -4, layer: Cam.toView(v).y < -0.1 ? o : 'over' }); FX.light(at.x, at.y, 80, '#ff62f0', 0.1, 0.35); Sound.shot();
  return shoot(p, v, { fx: 'nix_bolt', speed: 560, life, r: 8, up: 24, side, ahead: 30, ...(from ? { x: from.x, y: from.y, z: 0 } : {}), spec: { mult, kb, gain: 2, ...spec } });
}
// 큰 탄. 맞거나 다 날아가면 터진다
function orb(p, { mult = 1.9, r = 40 } = {}) {
  Sound.shot(true); return shoot(p, p.look, { fx: 'nix_orb', speed: 330, life: 0.52, r: 12, up: 22, ahead: 24, trail: NIX_COLORS, end: (s) => {
    FX.play('nix_boom', s.x, s.y, { up: 24, dur: 0.5 }); FX.ring(s.x, s.y, r + 12, '#ff62f0'); FX.light(s.x, s.y, 190, '#ff62f0', 0.35, 0.6); Sound.slam();
    strike(p, { at: s, r, mult, kb: 215, launch: 130, stop: 0.08, shake: 5, big: true, gain: 4, near: r + 20 });
  }, spec: { mult: 0.4, kb: 60, gain: 0 } });
}
const KICK = [[0, 0, 0, 0, 0], [0.03, 2, 1, 0, 1], [0.07, -6, 0, 0, -4], [0.16, -2, 0, 0, -1]]; // 총을 쏠 때의 반동
// 광선이 닿는 거리. 기둥과 벽에서 막힌다
const beamLength = (p, v) => Arena.ray(p, p, v, 460, (p.base || 0) + (p.z || 0) + 20);
/* 조종 로켓. life 날아가는 시간, slow 처음 속력, fast 가장 빠른 속력, gain 빨라지는 정도, turn 1초에 돌릴 수 있는 각도, R 터지는 반지름 */
const ROCKET = { life: 2, slow: 120, fast: 300, gain: 170, turn: 3.7, R: 70 };
function launchRocket(p) {
  const act = p.act; let puff = 0, hum = 0;
  const s = shoot(p, p.look, { speed: ROCKET.slow, life: ROCKET.life, r: 13, up: 24, ahead: 26, draw(g) { drawRocket(g, this); }, spec: { mult: 0.5, kb: 60, gain: 2 },
    each: (q, dt) => {
      q.speed = Math.min(ROCKET.fast, q.speed + ROCKET.gain * dt); const T = p.ctl.target, want = p.act !== act || p.state !== 'free' ? null : T ? { x: T.x - q.x, y: T.y - q.y } : p.ctl.facing; // 사람은 이동 키로, 봇은 상대 쪽으로 몬다
      if (want) { const a = Math.atan2(q.v.y, q.v.x), d = ((Math.atan2(want.y, want.x) - a + Math.PI * 5) % TAU) - Math.PI, k = ROCKET.turn * (T ? 0.6 : 1) * dt, b = a + clamp(d, -k, k); q.v = { x: Math.cos(b), y: Math.sin(b) }; }
      if ((puff -= dt) <= 0) { puff = 0.025; FX.parts.push({ x: q.x - q.v.x * 20 + fuzz(-3, 3), y: q.y - q.v.y * 20 + fuzz(-3, 3), z: q.z + q.up + fuzz(-3, 3), vx: -q.v.x * 30, vy: -q.v.y * 30, vz: fuzz(4, 22), g: -14, life: fuzz(0.3, 0.7), t: 0, color: some(['#5f1698', '#3b2170', '#b82ce4', '#7a6ba6']), size: some([2, 3, 4]) }); }
      if ((hum -= dt) <= 0) { hum = 0.12; Sound.hiss(300 + q.speed * 2, 240, 0.2, 0.16, 1.1); FX.light(q.x, q.y, 90, '#ff62f0', 0.16, 0.3); }
      if (q.fire) q.life = 0;
    },
    end: (q) => {
      const at = { x: q.x, y: q.y, z: q.z }, R = ROCKET.R; FX.play('nix_blast', q.x, q.y, { layer: new Actor(q.x, q.y), fade: 0.1 }); FX.ring(q.x, q.y, R + 10, '#ff62f0', { dur: 0.36, w: 8 }); FX.light(q.x, q.y, 260, '#ff62f0', 0.5, 0.65); FX.debris(q.x, q.y, ['#3b2170', '#b82ce4', '#e9e4f5'], 9); FX.flash = Math.max(FX.flash, 0.12); Sound.slam(); Sound.crumble(); Sound.shot(true);
      strike(p, { at, r: R, mult: 2.7, kb: 290, launch: 165, stop: 0.11, shake: 8, big: true, gain: 4, near: R + 20 });
    } });
  p.rocket = s; p.more = { name: 'skill2', t: ROCKET.life, act: 'boom', wait: 0.9, use: (h, T) => groundDist(T, s) < 46 && rand() < 0.2 };
  lay(p, { x: p.x, y: p.y, r: 0, life: ROCKET.life + 0.2, wait: 99, follow: p, each: () => { if (World.shots.includes(s)) return; if (p.rocket === s) { p.rocket = null; if (p.more?.act === 'boom') p.more = null; if (p.act === act) p.t = Math.max(p.t, act.dur - 0.16); } return false; } }); // 로켓이 사라지면 조종도 끝난다
  FX.brush('ground', ROCKET.life + 0.1, (g, t) => { // 로켓의 그림자와, 지금 터지면 닿는 둘레
    if (!World.shots.includes(s)) return false; const c = Cam.project(s.x, s.y), N = 12; g.globalAlpha = 0.4; dotPath(g, [[c.x - s.v.x * 11, c.y - s.v.y * 7, 4], [c.x, c.y, 7], [c.x + s.v.x * 11, c.y + s.v.y * 7, 4]], '#05080a'); g.globalAlpha = 1;
    for (let i = 0; i < N; i++) { const l = []; for (let j = 0; j <= 3; j++) { const a = ((i + j * 0.16) / N) * TAU + t * 0.9, q = Cam.project(s.x + Math.cos(a) * ROCKET.R, s.y + Math.sin(a) * ROCKET.R); l.push([q.x, q.y, 1.6]); } dotPath(g, l, '#ff62f0'); }
  });
}
// 로켓은 스물네 방향을 미리 찍어 두고, 꽁무니의 불꽃은 그때그때 그린다
function drawRocket(g, s) {
  const v = Cam.toView(s.v), ax = v.x, ay = v.y * Cam.sp, l = Math.hypot(ax, ay), list = Art.fx.nix_rocket.faces.S, i = Math.round((Math.atan2(v.y, v.x) / TAU) * 24 + 24) % 24, p = Cam.project(s.x, s.y, s.z + s.lift), x = snap(p.x), y = snap(p.y) - s.up + Math.round(Math.sin(s.t * 30));
  const fire = (n, w) => { const o = []; for (let j = 0; j <= 5; j++) { const k = j / 5, d = 13 + n * k; o.push([x - ax * d + Math.sin(s.t * 60 + j * 2) * k * 1.5, y - ay * d + Math.cos(s.t * 50 + j) * k, Math.max(0.6, w * (1 - k) ** 0.7)]); } return o; }, n = 12 + s.speed * 0.07 + Math.sin(s.t * 70) * 4, jet = () => { dotPath(g, fire(n, 9), '#8a1fd0'); dotPath(g, fire(n * 0.8, 6.5), '#ff62f0'); dotPath(g, fire(n * 0.55, 4), '#ffc4fa'); dotPath(g, fire(n * 0.35, 2), '#ffffff'); };
  if (v.y >= 0) jet(); g.save(); g.translate(x, y); drawPart(g, list[i], 0, 0); g.restore(); if (v.y < 0) jet(); // 등을 보이고 날아갈 때는 불꽃이 몸통보다 앞에 있다
}
castKit({
  id: 'nix', name: 'Nix', job: '현상금 사냥꾼 · 쌍 블래스터', about: '멀리서 쏘고, 장비로 길을 막습니다. 원반은 벽에 튕길수록 아프고, 로켓은 직접 몰아서 터뜨립니다.',
  edge: '#9a7ab4', ghost: '#b82ce4', glow: '#ff62f0', sparks: NIX_COLORS, cadence: [3.6, 5.6],
  names: { attack: '사격', skill1: '도탄 원반', skill2: '조종 로켓', skill3: '전자기 폭발', ult: '과부하 광선', dodge: '회피' },
  shout: '출력 한계|돌파!', // 궁극기를 쓸 때 화면에 크게 뜨는 말
  cutTone: ['#140826', '#e01ad8', '#ff8af6', '#4fe8ff'], // 컷인의 색: 깊은 색, 본래 색, 밝은 색, 곁들이는 색
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '원반 세 개를 쏩니다. 맵 가장자리와 벽, 기둥에서 튕기고, 튕길 때마다 더 아파집니다. 맞은 상대는 날아갑니다.',
    skill2: '로켓을 쏘고 이동 키로 직접 몹니다. 부딪치거나 한 번 더 누르면 터져 둘레를 멀리 날립니다. 모는 동안에는 제자리에 서 있습니다.',
    skill3: '둘레의 총알, 함정, 장판을 모두 지우고 상대를 밀어냅니다. 맞은 상대는 2.5초 동안 스킬을 쓸 수 없습니다.',
    ult: '힘을 모은 다음 끝까지 닿는 광선을 2.4초 동안 쏩니다. 이동 키로 광선의 방향을 천천히 돌릴 수 있습니다.',
  },
  hits: { // 설명 아래에 적는 피해량. 첫째는 모두 맞았을 때의 합, 나머지는 나뉘어 들어가는 몫. 공격 수치를 바꾸면 함께 고친다
    attack: ['6 → 6 → 5 × 2 → 4 + 폭발 19', '공중 5 × 3'],
    skill1: ['한 장 10.5', '원반 세 장', '튕길 때마다 ×1.3 (다섯 번까지)'],
    skill2: ['32', '부딪칠 때 5', '폭발 27'],
    skill3: ['15', '2.5초 동안 스킬 봉인'],
    ult: ['84', '4 × 21', '0.1초마다 한 번'],
  },
  skills: { skill1: { mp: 20, cd: 5 }, skill2: { mp: 25, cd: 9 }, skill3: { mp: 30, cd: 12 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 210, w: 12 }, skill1: { fan: 24, x1: 210 }, skill2: { x0: 0, x1: 260, w: 14 }, skill3: { r: 92 }, ult: { x0: 0, x1: 330, w: 16 } },
  range: 130, // 봇이 지키려는 거리
  ai: [['ult', 30, 210, 0.08, 0.6, 30], ['skill3', 0, 80, 0.2, 0.4], ['skill2', 80, 260, 0.08, 0.4, 60], ['skill1', 40, 190, 0.08, 0.5], ['attack', 30, 195, 0.3, 0.44, 15]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill2'],
  gap: { skill1: 90, skill2: 150, ult: 110 },
  art() { // 로켓 스물네 방향. 화면에서 보이는 길이는 앞뒤로 날아갈 때 짧아진다
    const frames = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * TAU, c = Math.cos(a), s = Math.sin(a) * Math.sin(Cam.pitch), f = Math.hypot(c, s), ux = c / f, uy = s / f;
      return outlined(bake(48, 48, (X, Y) => {
        const x = X - 23.5, y = Y - 23.5, u = (x * ux + y * uy) / f, v = -x * uy + y * ux, w = Math.abs(v), up = y - u * f * uy; // up: 몸통의 가운데 줄보다 얼마나 아래인가
        if (u > 8 && u < 17) return w < 4.6 * Math.sqrt(1 - ((u - 8) / 9) ** 2) ? (up < -1.5 ? '#ffc4fa' : up < 1.5 ? '#ff62f0' : '#b82ce4') : null;
        if (u > -13 && u <= 8 && w < 4.6) return u > 5.4 ? '#3b2170' : u > 0 && u < 3 ? (up < 0 ? '#dffbff' : '#7fdcff') : u < -10.5 ? '#3b2170' : up < -2 ? '#ffffff' : up < 1.6 ? '#dcd5ee' : '#8d83b8';
        if (u > -16 && u < -6 && w < 9.5 && w - 4.4 < (-6 - u) * 1.1 && u > -16 + (w - 4.4) * 0.3) return v * (ux >= 0 ? 1 : -1) < 0 ? '#ff62f0' : '#8a1fd0';
        return null;
      }), '#1a0a30');
    });
    Art.fx.nix_rocket = { faces: { S: frames }, dur: 1 };
  },
  actions: {
    atk1: { dur: 0.3, chain: 0.18, free: 0.22, ...beat('basic', 0.06, 0.3, 'shot'), cues: [[0.06, (p) => bolt(p, { side: -4 })]] },
    atk2: { dur: 0.3, chain: 0.18, free: 0.22, ...beat('basic', 0.06, 0.3, 'shot'), cues: [[0.06, (p) => bolt(p, { side: 4 })]] },
    atk3: { dur: 0.36, chain: 0.24, free: 0.28, ...beat('skill1', 0.07, 0.36, 'shot'), cues: [[0.07, (p) => { bolt(p, { side: -6, mult: 0.5 }); bolt(p, { side: 6, mult: 0.5 }); }]] },
    // 모아 쏘기
    atk4: { dur: 0.72, chain: 0.56, free: 0.58, seq: [[0, 0.24, 'ult', 0, 2], [0.24, 0.5, 'ult', 3, 5], [0.5, 0.72, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.2, 4, 5, 0, 2], [0.25, -9, 1, 0, -8], [0.4, -4, 1, 0, -4], [0.72, 0, 0, 0, 0]], cues: [[0, (p) => { Sound.charge(0.2); FX.light(p.x, p.y, 120, '#ff62f0', 0.26, 0.4); FX.ring(p.x, p.y, 8, '#ff62f0', { r0: 42, dur: 0.24, w: 3 }); }], [0.24, (p) => { p.push(-170); orb(p); FX.dust(p.x, p.y, 2); }]] },
    // 공중에서 아래쪽으로 세 발
    airAtk: { dur: 0.42, chain: 0.42, free: 0.42, seq: [[0, 0.06, 'basic', 1, 2], [0.06, 0.42, 'basic', 3, 5]], sway: KICK, cues: [[0, (p) => { p.vz = Math.max(p.vz, 120); }], ...[0.07, 0.14, 0.21].map((t, i) => [t, (p) => bolt(p, { deg: [0, -12, 12][i], mult: 0.5, life: 0.34 })])] },
    dodge: SLIP,

    // 도탄 원반: 가장자리에서 튕겨 돌아오고, 튕길 때마다 더 아프다
    skill1: {
      goes: -16, dur: 0.56, chain: 0.38, free: 0.42, ...beat('skill1', 0.16, 0.56, 'shot'),
      cues: [[0, (p) => { Sound.charge(0.14); FX.light(p.x, p.y, 120, '#7fdcff', 0.2, 0.35); }], [0.16, (p) => {
        p.push(-120); p.jolt(3); Sound.shot(true);
        for (const d of [-16, 0, 16]) shoot(p, tilted(p.look, d), { fx: 'nix_disc', speed: 330, life: 2, r: 11, up: 20, ahead: 22, pierce: true, bounce: 5, trail: VOLT, spec: { mult: 1.05, kb: 220, launch: 105, gain: 0 },
          bounced: (s) => { s.spec.mult *= 1.3; s.hit = World.targets.filter((f) => f.state === 'tumble'); /* 날아가는 상대를 도로 끌고 오지 않는다 */ Sound.tone('triangle', 1500 + s.spec.mult * 300, 2600, 0.24, 0.1); FX.sparks(s.x, s.y, 22, s.v, 10, VOLT, 0.8); FX.light(s.x, s.y, 110, '#7fdcff', 0.2, 0.5); }, end: (s) => FX.sparks(s.x, s.y, 20, s.v, 8, VOLT, 0.5) });
      }]],
    },
    // 조종 로켓: 쏘아 놓고 이동 키로 몬다. 한 번 더 누르면 그 자리에서 터진다. 다른 행동을 하면 로켓은 가던 쪽으로 곧장 날아간다
    skill2: {
      track: true, goes: -8, dur: 2.4, chain: 0.5, free: 2.4, seq: [[0, 0.08, 'skill2', 0, 0], [0.08, 0.2, 'skill2', 1, 1], [0.2, 0.34, 'skill2', 2, 3], [0.34, 0.48, 'skill2', 4, 4], [0.48, 2.24, 'skill2', 5, 5], [2.24, 2.4, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.18, 3, 3, 0, 1], [0.24, -5, 2, 0, -4], [0.5, 2, 0, 0, 1], [2.2, 2, 0, 0, 1], [2.4, 0, 0, 0, 0]],
      lead: (h, d) => { const q = h.rocket; return !q || q.t < 0.35 ? { x: 0, y: 1 } : { x: d.x - q.x, y: d.y - q.y }; }, // 미리보기에서 로켓을 모는 쪽
      each(p) { const q = p.rocket; if (q && p.t > 0.4) p.turnTo({ x: q.x - p.x, y: q.y - p.y }); },
      cues: [[0, () => Sound.charge(0.2)], [0.22, (p) => { const at = p.ahead(18); Sound.shot(true); Sound.hiss(2400, 300, 0.5, 0.4, 0.8); p.push(-70); p.jolt(3); FX.play('smoke', at.x, at.y, { up: 14 }); FX.light(at.x, at.y, 150, '#ff62f0', 0.25, 0.5); launchRocket(p); }]],
    },
    boom: { dur: 0.34, chain: 0.2, free: 0.24, seq: [[0, 0.16, 'skill2', 5, 5], [0.16, 0.34, 'skill2', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.05, 5, 1, 0, 2], [0.34, 0, 0, 0, 0]], cues: [[0, (p) => { Sound.tone('square', 1800, 2400, 0.08, 0.1); if (p.rocket) p.rocket.fire = true; }]] },
    // 전자기 폭발: 총알과 장판을 지우고 스킬을 못 쓰게 한다
    skill3: {
      dur: 0.62, chain: 0.42, free: 0.46, safe: true, ...beat('skill3', 0.16, 0.62, 'cast', { cut: [1, 3, 4, 5, 6, 7] }),
      cues: [[0, (p) => { Sound.charge(0.15); FX.ring(p.x, p.y, 6, '#7fdcff', { r0: 90, dur: 0.16, w: 4 }); }], [0.16, (p) => {
        const R = 92; Sound.crackle(); Sound.slam(); Sound.shot(true); p.jolt(6); FX.play('nix_emp', p.x, p.y, { dur: 0.8 }); FX.ring(p.x, p.y, R + 14, '#2f7dff', { dur: 0.45, w: 8 }); FX.ring(p.x, p.y, R - 14, '#7fdcff', { dur: 0.35, w: 4 }); FX.light(p.x, p.y, 250, '#7fdcff', 0.5, 0.6); FX.flash = 0.2;
        for (const s of World.shots) if (s.owner !== p && groundDist(s, p) < R + 20) { s.life = 0; s.end = null; FX.sparks(s.x, s.y, s.up, s.v, 6, VOLT, 0.6); }
        for (const z of World.zones) if (z.owner !== p && !z.follow && groundDist(z, p) < R + (z.r || 0) * 0.5) { z.life = 0; if (!z.keep) z.end = null; z.every = 99; z.next = 99; }
        strike(p, { r: R, mult: 1.5, kb: 310, launch: 100, mute: 2.5, stop: 0.08, shake: 5, big: true, gain: 0 });
      }]],
    },
    /* 궁극기 과부하 광선: 이동 키 쪽으로 천천히 돌아가는 긴 광선. 움직이지 못하고 조금씩 뒤로 밀린다 */
    ult: {
      track: true, goes: -34, dur: 3.5, chain: 3.26, free: 3.3, safe: true, seq: [[0, 0.62, 'ult', 0, 2], [0.62, 3.06, 'ult', 3, 5, 0, 5], [3.06, 3.5, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.5, 5, 6, 0, 2], [0.66, -8, 2, 0, -5], [1.2, -6, 3, 0, -4], [3, -6, 3, 0, -4], [3.5, 0, 0, 0, 0]],
      each(p, dt) {
        if (p.t < 0.62 || p.t > 3.04) return;
        const want = p.ctl.facing; if (want) { const to = Math.atan2(want.y, want.x), d = ((to - p.beam + Math.PI * 5) % TAU) - Math.PI; p.beam += clamp(d, -1.35 * dt, 1.35 * dt); }
        const v = { x: Math.cos(p.beam), y: Math.sin(p.beam) }, len = beamLength(p, v); p.turnTo(v); p.x -= v.x * 12 * dt; p.y -= v.y * 12 * dt; p.beamLen = len;
        if ((p.beamT -= dt) <= 0) {
          p.beamT = 0.1; if (p.mine) FX.shake = Math.max(FX.shake, 2.4); Sound.hiss(700, 300, 0.26, 0.14, 1.4); Sound.tone('sawtooth', 150, 130, 0.14, 0.12);
          strike(p, { dir: v, x0: 8, x1: len, w: 11, mult: 0.4, kb: 110, stun: 0.24, soft: true, stop: 0.008, shake: 1.5, gain: 0 }); for (let d = 60; d < len; d += 90) FX.light(p.x + v.x * d, p.y + v.y * d, 120, '#ff62f0', 0.14, 0.4); const e = { x: p.x + v.x * len, y: p.y + v.y * len }; if (len < 400) FX.sparks(e.x, e.y, 24, { x: -v.x, y: -v.y }, 8, NIX_COLORS, 1);
        }
      },
      cues: [[0, (p) => { FX.darken(3); Sound.dark(); Sound.charge(0.6); FX.text('OVERLOAD', p.x, p.y, -60, '#ffc4fa', 2, 1.4); FX.light(p.x, p.y, 220, '#ff62f0', 0.7, 0.5); p.beam = Math.atan2(p.look.y, p.look.x); p.beamT = 0; const at = p.ahead(26); FX.play('nix_charge', at.x, at.y, { up: -24, dur: 0.62 }); for (let i = 0; i < 4; i++) FX.after(i * 0.13, () => FX.ring(at.x, at.y, 5, '#ff62f0', { r0: 60 - i * 6, dur: 0.2, w: 3 })); }],
        [0.62, (p) => {
          FX.flash = 0.25; Sound.shot(true); Sound.slam(); p.jolt(8); const act = p.act, paint = (front) => (g, t, k) => {
            if (p.act !== act) return false; const v = { x: Math.cos(p.beam), y: Math.sin(p.beam) }, q = Cam.toView(v); if ((q.y >= -0.1) !== front) return;
            const a = Cam.project(p.x + v.x * 22, p.y + v.y * 22, 24), b = Cam.project(p.x + v.x * p.beamLen, p.y + v.y * p.beamLen, 24), grow = Math.min(1, t / 0.07) * (k > 0.9 ? (1 - k) * 10 : 1), wob = (m, s0) => (s) => Math.max(1, (m + Math.sin(s * 40 - t * 60 + s0) * 1.6) * grow * Math.min(1, 0.35 + s * 9));
            g.globalAlpha = 0.35; dotLine(g, a.x, a.y, b.x, b.y, '#b82ce4', wob(27, 0)); g.globalAlpha = 1; dotLine(g, a.x, a.y, b.x, b.y, '#8a1fd0', wob(19, 1)); dotLine(g, a.x, a.y, b.x, b.y, '#ff62f0', wob(14, 2)); dotLine(g, a.x, a.y, b.x, b.y, '#ffc4fa', wob(8, 3)); dotLine(g, a.x, a.y, b.x, b.y, '#ffffff', wob(4, 4));
            const n = Math.hypot(b.x - a.x, b.y - a.y); for (let i = 0; i < 7; i++) { const s = (t * 2.2 + i / 7) % 1, x = a.x + (b.x - a.x) * s, y = a.y + (b.y - a.y) * s, r = 9 + 5 * Math.sin(i * 9 + t * 20); g.fillStyle = '#ffc4fa'; g.fillRect(Math.round(x - ((b.y - a.y) / n) * r), Math.round(y + ((b.x - a.x) / n) * r), 3, 1); } // 광선을 감고 도는 빛 조각
            for (const [c, r] of [['#ff62f0', 11], ['#ffc4fa', 8], ['#ffffff', 5]]) { const m = Math.round((r + Math.sin(t * 50) * 1.4) * grow); g.fillStyle = c; for (let j = -m; j <= m; j++) { const w = Math.round(Math.sqrt(m * m - j * j)); g.fillRect(Math.round(a.x) - w, Math.round(a.y) + j, w * 2 + 1, 1); } }
          };
          p.beamLen = beamLength(p, p.look); FX.brush('under', 2.44, paint(false)); FX.brush('over', 2.44, paint(true));
        }],
        [3.06, (p) => { FX.play('smoke', p.ahead(20).x, p.ahead(20).y, { up: 12 }); Sound.hiss(3000, 400, 0.5, 0.5, 0.8); }]],
    },
  },
});
