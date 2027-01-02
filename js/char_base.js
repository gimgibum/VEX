'use strict';
// 캐릭터 목록과, 여덟 방향 시트(js/cast.js)를 쓰는 캐릭터들이 함께 쓰는 부분
// 캐릭터 하나는 js/char_이름.js 한 파일이다. 여기서는 그 시트에서 지금 보여 줄 그림을 고르고 몸을 기울인다.

const CHARS = {};

/* 행동 표(js/char_*.js)에서 몸의 움직임은 두 줄로 적는다.
   seq:  [시작, 끝, 동작, 첫 장, 끝 장, 도는 바퀴 수, 오가는 횟수] 를 이어 붙인다. 바퀴 수를 적으면 여덟 방향을 차례로 거치며 제자리에서 돌고, 횟수를 적으면 그 장들을 그만큼 오간다
   sway: [시각, 앞으로 기울기, 내려앉기, 떠오르기, 앞으로 내딛기] 사이는 부드럽게 이어진다 (단위는 도트)
   hard: 이 기술을 쓰는 동안에는 크게 날리는 공격이 아니면 움찔하지 않는다
   goes: 기술을 쓰면 몸이 나아가는 거리. 봇이 벼랑 앞에서 쓸지 말지 정할 때 본다. 적지 않으면 glide 의 거리로 본다 */
const SWAYS = { // 미리 당겼을 때, 치는 순간, 조금 지난 뒤
  slash: [[-4, 1, 0, -2], [7, 2, 0, 6], [5, 2, 0, 5]],
  heavy: [[-7, 4, 0, -4], [10, 4, 0, 9], [8, 4, 0, 8]],
  rise: [[2, 5, 0, -2], [-3, 0, 5, 5], [-2, 0, 2, 4]],
  shot: [[2, 1, 0, 1], [-6, 0, 0, -4], [-3, 0, 0, -2]],
  throw: [[-6, 1, 0, -3], [7, 2, 0, 5], [4, 1, 0, 3]],
  cast: [[1, 5, 0, 0], [-2, 0, 4, 0], [-1, 0, 2, 0]],
  spin: [[0, 3, 0, 0], [0, 0, 3, 0], [0, 0, 2, 0]],
};
// 한 번 치는 동작: hit 에 치는 그림이 나오도록 여덟 장을 나누고, 그 앞뒤로 몸을 흔든다. cut: [준비 첫 장, 끝 장, 치는 첫 장, 끝 장, 거두는 첫 장, 끝 장]
function beat(anim, hit, dur, sway = 'slash', { turns = 0, cut = [1, 2, 3, 5, 6, 7] } = {}) {
  const [a, b, c] = SWAYS[sway], rest = dur - hit, [p0, p1, h0, h1, r0, r1] = cut;
  return {
    seq: turns ? [[0, hit * 0.7, anim, p0, p1], [hit * 0.7, hit + rest * 0.6, anim, h0, h1, turns], [hit + rest * 0.6, dur, anim, r0, r1]] : [[0, hit, anim, p0, p1], [hit, hit + rest * 0.62, anim, h0, h1], [hit + rest * 0.62, dur, anim, r0, r1]],
    sway: [[0, 0, 0, 0, 0], [hit * 0.55, ...a], [hit, ...b], [hit + rest * 0.35, ...c], [dur, 0, 0, 0, 0]],
  };
}
// 평타와 스킬은 그림 자체가 몸을 쓰므로 기울이고 띄우는 것은 조금만 거든다
const MOVES = new Set(['basic', 'skill1', 'skill2', 'skill3', 'ult']), HELP = [0.4, 0.25, 0.6, 0.7];
const mix = (l, t) => { // sway 에서 시각 t 의 값
  let i = 0; while (i < l.length - 1 && l[i + 1][0] <= t) i++;
  const a = l[i], b = l[i + 1] || a, k = b === a ? 0 : clamp((t - a[0]) / (b[0] - a[0]), 0, 1), e = k * k * (3 - 2 * k);
  return [1, 2, 3, 4].map((n) => lerp(a[n], b[n], e));
};
// 앞으로 기울면 옆모습은 머리가 나가고, 앞모습은 머리가 내려오고, 뒷모습은 머리가 올라간다
const bent = ([lean, drop, hop, go], d) => { const f = DIRS[d]; return { lean: lean * f.x, drop: Math.max(0, drop + lean * f.y * 0.35), x: go * f.x, up: hop - go * f.y * 0.6 }; };

function castKit(o) {
  const sheet = CAST[o.id], sprites = {};
  for (const [anim, l] of Object.entries(sheet)) {
    const n = l.length / 6, per = anim === 'rot' || anim === 'down' ? 0 : n / 8;
    for (let i = 0; i < n; i++) sprites[anim + (per ? `${(i / per) | 0}${i % per}` : i)] = l.slice(i * 6, i * 6 + 6);
  }
  const calm = [0, 0, 0, 0], hops = 'jump00' in sprites, loop = (anim, d, k) => anim + d + ((((k % 1) + 1) % 1 * 8) | 0); // 걷기와 뛰기는 두 걸음이 여덟 장이다
  return CHARS[o.id] = {
    src: `assets/sprites/${o.id}.png`, sprites, sided: true, icons: Object.keys(CAST).indexOf(o.id), cadence: [4, 5.8], face: ['idle20', 0, 38], paces: 2, cheer: ['basic', 3], hit: o.id + '_hit', dash: 'smoke',
    hitSound: (big) => Sound.hit(big), ...o,

    pose(kind, h, k) {
      const d = DIRS.indexOf(h.face), left = h.dir < 0;
      let b = calm, name = 'idle' + d + 0;
      if (kind === 'idle') b = [0, 0.6 - Math.cos(k * 3.4) * 0.6, 0, 0]; // 숨을 쉰다
      else if (kind === 'walk') name = loop('walk', d, k / 2); // 걷고 뛰는 그림은 몸을 기울이지 않고 그대로 쓴다
      else if (kind === 'run') name = loop('run', d, k / this.paces); // paces: 뛰는 그림 여덟 장에 든 걸음 수
      else if (kind === 'rise') name = hops ? 'jump' + d + (k > 0.55 ? 0 : 1) : 'run' + d + 3;
      else if (kind === 'fall') name = hops ? 'jump' + d + (k > 0.7 ? 3 : 2) : 'run' + d + 7;
      else if (kind === 'tell') { name = 'basic' + d + (k < 0.5 ? 1 : 2); b = [-6 * k, 4 * k, 0, -2 * k]; }
      else if (kind === 'hurt') { const e = (1 - k) ** 1.4; name = 'basic' + d + 0; b = [-11 * e, 3 * e, 0, -3 * e]; }
      else if (kind === 'tumble') { h.bend = { lean: 0, drop: 0, x: 0, up: -13 * k }; return 'rot' + ((left ? 12 : 0) + 1 + Math.round(k * 2)); }
      else if (kind === 'flail') return 'rot' + ((left ? 12 : 0) + (((k * 13) | 0) % 12));
      else if (kind === 'down') return 'down' + (left ? 1 : 0);
      else if (kind === 'getup') {
        if (k < 0.24) return 'down' + (left ? 1 : 0);
        if (k < 0.5) { h.bend = { lean: 0, drop: 0, x: 0, up: k < 0.37 ? -10 : -5 }; return 'rot' + ((left ? 12 : 0) + (k < 0.37 ? 2 : 1)); }
        b = [-5 * (1 - k) * 2, 12 * (1 - k), 0, 0];
      } else if (kind === 'win') { const t = World.time * 5.2, up = Math.abs(Math.sin(t)); name = k < 1 ? 'idle' + d + 0 : this.cheer[0] + d + this.cheer[1]; b = [0, k < 1 ? 0 : 2 - Math.min(2, up * 4), k < 1 ? 0 : up * 9, 0]; }
      h.bend = bent(b, d);
      return name;
    },
    frame(a, h) {
      const [from, to, anim, f0, f1, turns = 0, laps = 0] = a.seq.find((q) => h.t < q[1]) || a.seq.at(-1), k = clamp((h.t - from) / (to - from), 0, 0.999);
      const d = DIRS.indexOf(h.face), move = MOVES.has(anim), n = f1 - f0 + 1;
      const at = (((d + Math.floor(k * turns * 8)) % 8) + 8) % 8; let i = Math.floor(k * n);
      if (laps && n > 1) { i = Math.floor(((k * laps) % 1) * (n * 2 - 2)); if (i >= n) i = n * 2 - 2 - i; }
      const sway = a.sway && mix(a.sway, h.t);
      h.bend = sway ? bent(move ? sway.map((v, j) => v * HELP[j]) : sway, turns ? d : at) : null;
      return anim + at + (f0 + i);
    },
  };
}
// 회피: 몸을 낮추고 미끄러진다
const SLIP = { dur: 0.32, chain: 0.2, free: 0.28, pass: true, seq: [[0, 0.25, 'dash', 0, 2], [0.25, 0.32, 'dash', 3, 3]], cues: [] };
const RUSH = { ...SLIP, seq: [[0, 0.23, 'dash', 0, 3], [0.23, 0.32, 'dash', 4, 5]] }; // 돌진하는 그림이 여섯 장인 캐릭터의 회피
// 이펙트 하나를 그 자리에서 사방으로 놓는다
const ringOut = (p, n, r, fn, turn = 0) => { for (let i = 0; i < n; i++) { const v = tilted(p.look, ((i + turn) / n) * 360); fn(p.x + v.x * r, p.y + v.y * r, v, i); } };
const layerAt = (v) => (Cam.toView(v).y < 0 ? 'under' : 'over'); // 몸보다 뒤에 놓이는 것은 뒤에 그린다
