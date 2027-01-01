'use strict';
// Eva: 마력 채찍으로 붙잡아 내던지고 생명력을 빨아들이는 술사. 채찍과 사슬은 게임에서 도트로 그리고, 나머지 이펙트는 pixelfx.io 것이다. 기술 이름과 수치는 임시다.

const EVA_COLORS = ['#dcc8ff', '#a274ff', '#ffffff', '#6d3cea'];
// 방향과 그림마다 채찍을 쥔 손의 자리: [앞으로(왼쪽을 볼 때는 뒤집는다), 위로]. 적지 않은 그림은 허리 앞으로 본다
const HANDS = {
  0: { basic3: [7, 23], basic4: [11, 22], basic5: [4, 19], skill10: [13, 21], skill11: [13, 21], skill12: [10, 25], skill13: [12, 37], skill14: [18, 24], skill15: [4, 14], skill31: [11, 21], skill32: [8, 33], skill33: [11, 44], skill34: [15, 41], skill35: [11, 37], ult4: [11, 27], ult5: [10, 26] },
  1: { basic3: [13, 22], basic4: [9, 23], basic5: [6, 14], skill10: [9, 21], skill11: [9, 16], skill12: [12, 25], skill13: [10, 31], skill14: [12, 23], skill15: [13, 10], skill31: [9, 24], skill32: [7, 35], skill33: [9, 42], skill34: [7, 37], skill35: [5, 31], ult4: [6, 24], ult5: [5, 24] },
  2: { basic3: [6, 23], basic4: [11, 20], basic5: [6, 23], skill10: [-8, 15], skill11: [-15, 13], skill12: [-15, 20], skill13: [-19, 29], skill14: [-4, 22], skill15: [-13, 18], skill31: [10, 26], skill32: [10, 41], skill33: [8, 41], skill34: [-14, 33], skill35: [13, 25], ult4: [13, 27], ult5: [11, 26] },
  6: { basic3: [13, 32], basic4: [12, 30], basic5: [16, 29], skill10: [9, 14], skill11: [13, 22], skill12: [13, 27], skill13: [16, 31], skill14: [11, 33], skill15: [12, 18], skill31: [7, 33], skill32: [8, 42], skill33: [8, 45], skill34: [10, 40], skill35: [9, 36], ult4: [13, 27], ult5: [13, 31] },
  7: { basic3: [11, 30], basic4: [11, 28], basic5: [11, 28], skill10: [9, 20], skill11: [11, 22], skill12: [10, 28], skill13: [12, 35], skill14: [17, 34], skill15: [14, 12], skill31: [10, 28], skill32: [7, 36], skill33: [12, 49], skill34: [15, 40], skill35: [11, 41], ult4: [9, 26], ult5: [8, 26] },
};
const handOf = (p) => { // 채찍을 쥔 손의 화면 자리
  const c = Cam.project(p.x, p.y, p.z), v = Cam.toView(p.look), [, anim, d, n] = /^(\D+\d?)(\d)(\d)$/.exec(p.pose || '') || [], left = d > 2 && d < 6, at = HANDS[left ? (12 - d) % 8 : d]?.[anim + n], b = p.bend || { lean: 0, x: 0, up: 0 };
  return at ? [c.x + (left ? -at[0] : at[0]) + b.x + (b.lean * at[1]) / 50, c.y - at[1] - b.up] : [c.x + v.x * 9, c.y - 25 + v.y * 4];
};
// 굵다가 끝으로 갈수록 가늘어지는 채찍. pts: 손에서 끝까지의 화면 점 [x, y], k: 밝기(1 이면 또렷하게, 작으면 잔상)
function drawWhip(g, pts, k = 1, thick = 6) {
  const n = pts.length - 1, at = (w, lo = 0) => pts.map(([x, y], i) => [x, y, Math.max(lo, w * (1 - i / n) ** 0.8)]);
  if (k < 1) { g.globalAlpha = k; dotPath(g, at(thick, 1), '#6d3cea', 1); g.globalAlpha = 1; return; }
  g.globalAlpha = 0.4; dotPath(g, at(thick, 1), '#6d3cea', 6); g.globalAlpha = 1;
  dotPath(g, at(thick, 1), '#150b34', 2); dotPath(g, at(thick, 1), '#7d48f0', 0); dotPath(g, at(thick * 0.55, 1).map(([x, y, w]) => [x, y - 1, w]), '#dcc8ff', 0);
  for (let i = 3; i < n; i += 3) { const [x, y] = pts[i], [u, v] = pts[i - 1], l = Math.hypot(x - u, y - v) || 1, s = i & 1 ? 1 : -1, nx = (-(y - v) / l) * s, ny = ((x - u) / l) * s, w = 2 + thick * 0.5 * (1 - i / n); dotLine(g, x + nx * w, y + ny * w, x + nx * (w + 3), y + ny * (w + 3), '#a274ff', 1); } // 가시
  const [tx, ty] = pts[n], [ux, uy] = pts[n - 1], l = Math.hypot(tx - ux, ty - uy) || 1, dx = (tx - ux) / l, dy = (ty - uy) / l; // 끝의 칼날
  for (const [c, r] of [['#150b34', 5], ['#a274ff', 4], ['#ffffff', 2]]) dotPath(g, [[tx - dx * 2, ty - dy * 2, r], [tx + dx * 8, ty + dy * 8, 1]], c);
}
/* 채찍을 휘두른다. len 길이, sweep: 이 각도(도)만큼 옆에서 휘둘러 들어온다, bow 휘는 정도. 지나간 자리에 잔상이 남아 부채처럼 보인다 */
function lash(p, v, len, { dur = 0.34, sweep = 60, bow = 1, crack = true, thick = 6 } = {}) {
  const N = 16, shape = (t) => {
    const k = clamp(t / dur, 0, 1), out = easeOut(Math.min(1, k / 0.38)), back = clamp((k - 0.6) / 0.4, 0, 1) ** 1.6, L = len * out * (1 - back * 0.94), turn = sweep * bow * (1 - easeOut(Math.min(1, k / 0.42))), pts = [], [hx, hy] = handOf(p), o = Cam.project(p.x, p.y, p.z + 25);
    for (let i = 0; i <= N; i++) { // 끝으로 갈수록 늦게 따라와서 S 자로 휘었다가 펴진다
      const s = i / N, lag = tilted(v, turn * (0.35 + s * 1.25) - Math.sin(s * 5 + t * 30) * 9 * s * (1 - Math.min(1, k / 0.45))), c = Cam.project(p.x + lag.x * (8 + s * (L - 8)), p.y + lag.y * (8 + s * (L - 8)), p.z + 25 + Math.sin(s * Math.PI) * 16 * (1 - out) * bow), e = Math.min(1, s * 5);
      pts.push([lerp(hx, c.x, e), lerp(hy, c.y, e)]);
    }
    return pts;
  };
  const b = FX.brush(Cam.toView(v).y < -0.1 ? 'under' : 'over', dur, (g, t) => { for (const [d, a] of [[0.075, 0.22], [0.05, 0.34], [0.025, 0.5]]) if (t > d && t < dur * 0.62) drawWhip(g, shape(t - d), a, thick * 0.8); drawWhip(g, shape(t), 1, thick); });
  Sound.whip();
  if (crack) FX.after(dur * 0.36, () => { const x = p.x + v.x * len, y = p.y + v.y * len; FX.play('eva_crack', x, y, { dir: Cam.toView(v).x < 0 ? -1 : 1, layer: layerAt(v), up: Math.max(0, p.z) - 2 }); FX.light(x, y, 110, '#a274ff', 0.16, 0.5); });
  return b;
}
// 두 화면 점을 잇는 쇠사슬. t 에 따라 빛이 b 에서 a 로 흐른다
function drawChain(g, ax, ay, bx, by, t, sag = 8) {
  const len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(len / 5)), at = (s) => [Math.round(ax + (bx - ax) * s), Math.round(ay + (by - ay) * s + Math.sin(s * Math.PI) * sag + Math.sin(s * 11 - t * 8) * 1.5)];
  for (let i = 0; i < n; i++) { const [x, y] = at((i + 0.5) / n), wide = i & 1; g.fillStyle = '#150b34'; g.fillRect(x - 3, y - 3, 7, wide ? 7 : 5); g.fillStyle = '#8a58f6'; if (wide) { g.fillRect(x - 2, y - 2, 5, 5); g.fillStyle = '#150b34'; g.fillRect(x, y, 1, 1); } else g.fillRect(x - 2, y - 1, 5, 2); g.fillStyle = '#dcc8ff'; g.fillRect(x - 1, y - (wide ? 2 : 1), 2, 1); }
  for (let j = 0; j < 3; j++) { const [x, y] = at(1 - ((t * 0.9 + j / 3) % 1)); g.fillStyle = '#a274ff'; g.fillRect(x - 3, y - 2, 7, 5); g.fillRect(x - 2, y - 3, 5, 7); g.fillStyle = '#ffffff'; g.fillRect(x - 1, y - 1, 3, 3); }
}
const bodyAt = (f, up = 26) => { const c = Cam.project(f.x, f.y, f.z); return [c.x, c.y - up]; };
castKit({
  id: 'eva', name: 'Eva', job: '술사 · 마력 채찍', about: '채찍 끝으로 맞힐수록 아픕니다. 상대를 붙잡아 내던지고, 사슬로 묶어 생명력을 빼앗습니다.',
  edge: '#7f6aa8', ghost: '#6d3cea', glow: '#a274ff', sparks: EVA_COLORS, cadence: [3.6, 5.4],
  names: { attack: '채찍', skill1: '메치기', skill2: '영혼 사슬', skill3: '그네 도약', ult: '심연의 손아귀', dodge: '회피' },
  tips: { // 캐릭터 선택 화면에서 스킬을 눌렀을 때 나오는 설명
    skill1: '채찍으로 앞의 상대를 휘감아 머리 위로 넘겨 등 뒤에 내리꽂습니다. 떨어지는 자리에 있던 상대도 함께 맞습니다.',
    skill2: '둘레의 상대에게 사슬을 겁니다. 4초 동안 느려지고 체력을 빼앗기며, Eva는 그만큼 회복합니다. 멀리 벗어나면 끊어집니다.',
    skill3: '채찍을 걸고 앞쪽 먼 곳까지 그네처럼 날아가 내려찍습니다.',
    ult: '심연을 열어 둘레의 상대를 모두 공중으로 들어 올린 다음, 그때 바라보는 쪽으로 한꺼번에 내던집니다.',
  },
  skills: { skill1: { mp: 20, cd: 6 }, skill2: { mp: 30, cd: 11 }, skill3: { mp: 20, cd: 7 }, ult: { mp: 60, cd: 20 } },
  reach: { attack: { x0: 0, x1: 104, w: 16 }, skill1: { x0: 0, x1: 128, w: 16 }, skill2: { r: 120 }, skill3: { at: 150, r: 48 }, ult: { r: 150 } },
  range: 84,
  ai: [['ult', 0, 130, 0.25, 0.6], ['skill1', 0, 118, 0.14, 0.45, 18], ['skill2', 0, 110, 0.1, 0.5], ['skill3', 120, 185, 0.06, 0.5, 30], ['attack', 30, 100, 0.25, 0.48, 18]],
  show: ['atk1', 'atk2', 'atk3', 'atk4', 'skill1', 'skill2'],
  onHit(f, spec, p, tip) { if (tip) { FX.text('TIP', f.x, f.y, 78, '#dcc8ff'); FX.play('eva_boom', f.x, f.y, { up: 20 + Math.max(0, f.z), dur: 0.4 }); } },
  actions: {
    atk1: { dur: 0.44, chain: 0.27, free: 0.34, ...beat('basic', 0.05, 0.42, 'throw', { cut: [2, 2, 3, 5, 6, 7] }), cues: [[0.03, (p) => p.push(90)], [0.04, (p) => lash(p, p.look, 100, { bow: 1 })], [0.15, (p) => p.hitFront({ mult: 0.72, x0: -6, x1: 104, w: 15, kb: 60, far: [66, 1.7] })]] },
    atk2: { dur: 0.44, chain: 0.27, free: 0.34, ...beat('skill1', 0.05, 0.42, 'throw', { cut: [3, 3, 4, 5, 6, 7] }), cues: [[0.03, (p) => p.push(90)], [0.04, (p) => lash(p, p.look, 100, { bow: -1 })], [0.15, (p) => p.hitFront({ mult: 0.75, x0: -6, x1: 104, w: 15, kb: 60, far: [66, 1.7] })]] },
    // 채찍을 머리 위로 한 바퀴 돌려 둘레를 쓸어 낸다
    atk3: {
      dur: 0.62, chain: 0.42, free: 0.5, ...beat('skill1', 0.16, 0.62, 'spin', { turns: 1, cut: [2, 2, 3, 5, 6, 7] }),
      cues: [[0.06, (p) => {
        Sound.whip(); const v0 = { ...p.look }, act = p.act, dur = 0.34, N = 14, shape = (t) => { const k = t / dur, pts = [], [hx, hy] = handOf(p); for (let i = 0; i <= N; i++) { const s = i / N, v = tilted(v0, -170 + 400 * easeOut(k) - s * 75), L = 92 * Math.sin(Math.min(1, k * 1.5) * 1.57) * (k > 0.8 ? 1 - (k - 0.8) * 4 : 1), c = Cam.project(p.x + v.x * L * s, p.y + v.y * L * s, p.z + 30), e = Math.min(1, s * 5); pts.push([lerp(hx, c.x, e), lerp(hy, c.y, e)]); } return pts; };
        FX.brush('over', dur, (g, t) => { for (const [d, a] of [[0.06, 0.2], [0.04, 0.32], [0.02, 0.46]]) if (t > d) drawWhip(g, shape(t - d), a, 5); drawWhip(g, shape(t), 1, 6); });
      }], [0.18, (p) => strike(p, { r: 84, mult: 1.1, kb: 110, stop: 0.06, shake: 3 })]],
    },
    atk4: { dur: 0.78, chain: 0.6, free: 0.62, ...beat('skill1', 0.17, 0.78, 'heavy', { cut: [2, 3, 5, 5, 6, 7] }), cues: [[0.12, (p) => p.push(130)], [0.14, (p) => { lash(p, p.look, 126, { bow: 1.5, sweep: 80, dur: 0.42, thick: 8 }); }], [0.3, (p) => { const at = p.ahead(118); FX.play('eva_boom', at.x, at.y, { layer: layerAt(p.look) }); FX.light(at.x, at.y, 170, '#a274ff', 0.3, 0.5); Sound.slam(); p.hitFront({ mult: 1.5, x0: -6, x1: 130, w: 19, kb: 180, launch: 130, far: [88, 1.6], stop: 0.11, shake: 6, big: true, gain: 6 }); }]] },
    airAtk: { dur: 0.46, chain: 0.46, free: 0.46, ...beat('basic', 0.05, 0.44, 'throw', { cut: [2, 2, 3, 5, 6, 7] }), cues: [[0, (p) => { p.vz = Math.max(p.vz, 130); }], [0.04, (p) => lash(p, p.look, 94)], [0.15, (p) => strike(p, { x0: -10, x1: 98, w: 17, mult: 1.1, kb: 100, launch: 60, far: [62, 1.5], stop: 0.06, shake: 3 })]] },
    dodge: SLIP,

    // 메치기: 휘감은 상대를 머리 위로 넘겨 등 뒤에 꽂는다. 던진 상대로 다른 상대까지 친다
    skill1: {
      dur: 1.06, chain: 0.84, free: 0.88, seq: [[0, 0.16, 'skill1', 0, 0], [0.16, 0.34, 'skill1', 1, 2], [0.34, 0.5, 'skill1', 3, 3], [0.5, 0.58, 'skill1', 4, 4], [0.58, 0.84, 'skill1', 5, 5], [0.84, 1.06, 'skill1', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.12, -8, 3, 0, -4], [0.18, 10, 3, 0, 8], [0.34, 10, 5, 0, 7], [0.5, -4, 0, 4, 0], [0.68, -13, 8, 0, -7], [0.84, -10, 7, 0, -6], [1.06, 0, 0, 0, 0]],
      cues: [[0.08, (p) => { p.rope = lash(p, p.look, 126, { dur: 0.36, sweep: 36, crack: false }); }], [0.2, (p) => {
        const v = { ...p.look }, near = World.targets.filter((f) => { const dx = f.x - p.x, dy = f.y - p.y; return f !== p && f.exposed && dx * v.x + dy * v.y > -6 && dx * v.x + dy * v.y < 138 && Math.abs(dy * v.x - dx * v.y) < 17 + f.r; }).sort((a, b) => groundDist(a, p) - groundDist(b, p))[0];
        if (!near) { if (p.human) FX.text('MISS', p.x, p.y, 62, COLOR.silver); return; }
        const d0 = Math.max(30, groundDist(near, p)), y0 = (near.y - p.y) * v.x - (near.x - p.x) * v.y, side = tilted(v, 90), o = { x: p.x, y: p.y };
        const ok = near.hold(p, 0.5, (f, k) => { // 포물선을 그리며 넘어간다
          const e = k * k * (3 - 2 * k), a = Math.PI * e, r = lerp(d0, 76, e); f.x = o.x + v.x * Math.cos(a) * r + side.x * y0 * (1 - e); f.y = o.y + v.y * Math.cos(a) * r + side.y * y0 * (1 - e); f.z = Math.sin(a) * 84;
        }, (f) => {
          f.z = 1; Sound.slam(); Sound.crumble(); p.jolt(9); FX.play('eva_boom', f.x, f.y); FX.play('land', f.x, f.y, { layer: 'under' }); FX.ring(f.x, f.y, 62, '#a274ff'); FX.debris(f.x, f.y, ['#9c8fa3', '#61566d', '#6d3cea'], 16); FX.light(f.x, f.y, 190, '#a274ff', 0.4, 0.6);
          const at = { x: f.x, y: f.y, z: 0 }, back = { x: -v.x, y: -v.y }; strike(p, { only: [f], dir: back, mult: 2.4, kb: 70, launch: 110, stop: 0.14, shake: 9, big: true, gain: 0 }); strike(p, { at, r: 46, skip: [f], mult: 1.5, kb: 170, launch: 120, big: true, gain: 0 });
        });
        if (!ok) return;
        p.rope.t = p.rope.dur; Sound.vine(); World.hitStop(0.05); FX.light(near.x, near.y, 130, '#a274ff', 0.3, 0.4);
        FX.brush('over', 0.54, (g, t) => { if (near.state !== 'held') return false; const [hx, hy] = handOf(p), [bx, by] = bodyAt(near, 24), pts = []; for (let i = 0; i <= 10; i++) { const s = i / 10; pts.push([lerp(hx, bx, s), lerp(hy, by, s) - Math.sin(s * Math.PI) * 10]); } drawWhip(g, pts, 1, 6); for (let i = 0; i < 3; i++) dotLine(g, bx - 9, by - 6 + i * 6, bx + 9, by - 3 + i * 6, i & 1 ? '#dcc8ff' : '#a274ff', 2); });
      }]],
    },

    // 영혼 사슬: 둘레의 상대와 사슬로 이어져 생명력을 빨아들인다. 상대는 느려지고, 멀리 벗어나면 끊어진다
    skill2: {
      dur: 0.66, chain: 0.44, free: 0.48, ...beat('skill2', 0.18, 0.66, 'cast', { cut: [0, 1, 2, 4, 5, 7] }),
      cues: [[0, (p) => { Sound.dark(); FX.play('eva_void', 0, 1, { follow: p, up: -12, layer: 'under', dur: 0.6, fade: 0.14 }); }], [0.18, (p) => {
        const foes = World.targets.filter((f) => f !== p && f.exposed && f.z < 40 && groundDist(f, p) < 122); Sound.vine(); FX.light(p.x, p.y, 190, '#a274ff', 0.4, 0.5); FX.ring(p.x, p.y, 122, '#6d3cea', { dur: 0.45, w: 6 });
        for (const f of foes) {
          if (f.safe > 0) { if (f.human) f.justDodge(); continue; }
          FX.play('eva_hands', f.x, f.y + 2, { layer: f, dur: 0.9 }); strike(p, { only: [f], mult: 0.6, kb: 0, stun: 0.3, gain: 0 }); let cutOff = false; const t0 = World.time;
          const z = lay(p, { x: f.x, y: f.y, r: 1, life: 4, every: 0.5, wait: 0.4,
            each: (q, dt) => { if (cutOff || p.dead || f.dead) return false; const d = groundDist(f, p); if (d > 185) { cutOff = true; Sound.crackle(); FX.text('BREAK', f.x, f.y, 62, COLOR.silver); FX.sparks((f.x + p.x) / 2, (f.y + p.y) / 2, 26, { x: 0, y: 1 }, 14, EVA_COLORS, 0.8); return false; } f.drag = 0.12; if (d > 96 && f.exposed) { const k = ((d - 96) * 0.5 * dt) / d; f.x += (p.x - f.x) * k; f.y += (p.y - f.y) * k; } q.x = f.x; q.y = f.y; },
            tick: () => { if (f.exposed) p.heal(p.sting(f, 0.35, '#a274ff')); } });
          FX.brush('over', 4, (g) => { if (z.t >= z.life || cutOff || f.dead || p.dead || !World.zones.includes(z)) return false; const [ax, ay] = handOf(p), [bx, by] = bodyAt(f, 24); drawChain(g, ax, ay, bx, by, World.time - t0); });
        }
        if (!foes.length && p.human) FX.text('MISS', p.x, p.y, 62, COLOR.silver);
      }]],
    },

    // 그네 도약: 허공에 채찍을 걸고 크게 날아가 내려찍는다
    skill3: {
      dur: 0.94, chain: 0.74, free: 0.78, pass: true, seq: [[0, 0.14, 'skill3', 0, 2], [0.14, 0.6, 'skill3', 3, 5], [0.6, 0.78, 'skill3', 6, 6], [0.78, 0.94, 'skill3', 7, 7]], sway: [[0, 0, 0, 0, 0], [0.12, -6, 5, 0, -3], [0.2, 9, 0, 0, 3], [0.5, -5, 0, 0, 0], [0.62, 12, 8, 0, 5], [0.78, 8, 6, 0, 4], [0.94, 0, 0, 0, 0]],
      each(p, dt) { if (p.t < 0.14 || p.t > 0.62 || !p.swing) return; const q = p.swing, k = clamp((p.t - 0.14) / 0.46, 0, 1); p.safe = 0.05; p.x = lerp(q.x, q.to.x, k); p.y = lerp(q.y, q.to.y, k); p.z = Math.sin(k * Math.PI) * 62; if ((p.ghostT -= dt) <= 0) { p.ghostT = 0.04; FX.ghost(p, 'ghost', p.pose, 0.22); } },
      cues: [[0.06, (p) => {
        const to = p.ahead(150); Arena.keepIn(to, 10); p.swing = { x: p.x, y: p.y, to }; Sound.whip(); const act = p.act, hook = { x: (p.x + to.x) / 2, y: (p.y + to.y) / 2 };
        FX.brush('over', 0.52, (g, t) => { if (p.act !== act) return false; const [hx, hy] = handOf(p), c = Cam.project(hook.x, hook.y, 128), e = Math.min(1, t / 0.08), pts = []; for (let i = 0; i <= 10; i++) { const s = i / 10; pts.push([lerp(hx, lerp(hx, c.x, e), s), lerp(hy, lerp(hy, c.y, e), s) + Math.sin(s * Math.PI) * 7]); } drawWhip(g, pts, 1, 5); });
        FX.after(0.08, () => FX.play('eva_void', hook.x, hook.y, { z: 104, up: -36, dur: 0.5, fade: 0.1 }));
      }], [0.14, (p) => { Sound.jump(); FX.dust(p.x, p.y, 3); }], [0.61, (p) => {
        p.z = 0; p.swing = null; Sound.slam(); p.jolt(6); FX.play('eva_boom', p.x, p.y, { layer: 'under' }); FX.ring(p.x, p.y, 62, '#a274ff'); FX.light(p.x, p.y, 190, '#a274ff', 0.35, 0.5); FX.debris(p.x, p.y, ['#9c8fa3', '#61566d'], 10);
        strike(p, { r: 50, mult: 2.1, kb: 150, launch: 130, stop: 0.1, shake: 6, big: true, gain: 0 });
      }]],
    },

    /* 궁극기 심연의 손아귀: 머리 위에 심연을 열어 둘레의 상대를 들어 올리고, 그때 바라보는 쪽으로 한꺼번에 내던진다 */
    ult: {
      dur: 2.7, chain: 2.44, free: 2.5, safe: true, seq: [[0, 0.44, 'ult', 0, 2], [0.44, 1.96, 'ult', 3, 3], [1.96, 2.1, 'ult', 2, 2], [2.1, 2.46, 'ult', 4, 5], [2.46, 2.7, 'ult', 6, 7]], sway: [[0, 0, 0, 0, 0], [0.36, 0, 9, 0, 0], [0.5, -3, 0, 2, 0], [0.85, -3, 0, 7, 0], [1.2, -3, 0, 2, 0], [1.55, -3, 0, 7, 0], [1.9, -4, 0, 3, 0], [2.06, -10, 4, 0, -5], [2.14, 13, 7, 0, 10], [2.4, 9, 5, 0, 8], [2.7, 0, 0, 0, 0]],
      each(p) { if (p.t > 0.5 && p.t < 1.96) p.turnTo(p.ctl.facing); }, // 던질 쪽을 고른다
      cues: [[0, (p) => {
        FX.darken(2.3); Sound.dark(); Sound.charge(0.4); FX.text('ABYSS GRASP', p.x, p.y, -60, '#dcc8ff', 2, 1.3); FX.light(p.x, p.y, 260, '#6d3cea', 2, 0.5); p.caught = [];
        FX.play('eva_void', p.x, p.y, { z: 96, up: -40, layer: 'under', loop: true, dur: 2.2, fade: 0.24 });
        const r0 = 150, o = { x: p.x, y: p.y }; FX.brush('ground', 0.44, (g, t, k) => { const r = r0 * (1 - k * 0.15); for (let i = 0; i < 96; i++) { if (((i + t * 40) | 0) % 4 > 1) continue; const a = (i / 96) * TAU, c = Cam.project(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r); g.fillStyle = '#a274ff'; g.fillRect(Math.round(c.x) - 1, Math.round(c.y), 3, 2); } });
      }],
      [0.44, (p) => {
        const o = { x: p.x, y: p.y }; Sound.vine(); Sound.slam(); p.jolt(6);
        for (const f of World.targets) {
          if (f === p || !f.exposed || groundDist(f, p) > 156 || f.z > 60) continue; const a0 = Math.atan2(f.y - o.y, f.x - o.x), d0 = groundDist(f, p), r1 = 46; FX.play('eva_hands', f.x, f.y + 2, { layer: f, dur: 0.8 });
          strike(p, { only: [f], mult: 0.8, kb: 0, stun: 0.3, stop: 0.05, gain: 0 }); if (!f.hold(p, 1.9, (q, k, t) => { const e = easeOut(Math.min(1, t / 0.5)), a = a0 + t * t * 1.9; q.x = o.x + Math.cos(a) * lerp(d0, r1, e); q.y = o.y + Math.sin(a) * lerp(d0, r1, e); q.z = 74 * e + Math.sin(t * 7 + a0) * 5; })) continue;
          p.caught.push(f); const t0 = World.time; FX.brush('over', 1.9, (g) => { if (f.state !== 'held') return false; const c = Cam.project(o.x, o.y, 118), [bx, by] = bodyAt(f, 30); drawChain(g, c.x, c.y, bx, by, World.time - t0, 5); });
        }
      }],
      ...[0.8, 1.1, 1.4, 1.7].map((t) => [t, (p) => { for (const f of p.caught) { if (f.state !== 'held') continue; p.heal(p.sting(f, 0.5, '#a274ff')); FX.sparks(f.x, f.y, f.z + 26, { x: p.x - f.x, y: p.y - f.y }, 8, EVA_COLORS, 0.6); Sound.crackle(); } }]),
      [2.1, (p) => {
        FX.flash = 0.35; Sound.slam(); Sound.whip(); p.jolt(11); lash(p, p.look, 150, { thick: 9, dur: 0.4, sweep: 110 }); FX.light(p.x, p.y, 300, '#a274ff', 0.7, 0.6);
        for (const f of p.caught) if (f.state === 'held') { f.grip = null; f.x = p.x + p.look.x * 26 + rand(-8, 8); f.y = p.y + p.look.y * 26 + rand(-8, 8); f.state = 'hurt'; f.z = Math.min(f.z, 34); strike(p, { only: [f], dir: p.look, mult: 4.6, kb: 250, launch: 170, stop: 0.16, shake: 11, big: true, gain: 0 }); FX.play('eva_boom', f.x, f.y, { up: 24 }); if (!f.kit) f.throwOff(p.look.x * 220, p.look.y * 220, 150); }
        strike(p, { skip: p.caught, x0: 0, x1: 150, w: 26, mult: 2.6, kb: 240, launch: 160, big: true, gain: 0 }); // 끌려오지 않은 상대도 채찍에 맞는다
      }]],
    },
  },
});
