'use strict';
// 이펙트: 타격, 섬광, 먼지, 잔상, 피해 숫자, 빛, 화면 흔들림
// 자리는 모두 바닥 좌표(x, y)와 높이 z 로 적고, 그릴 때 카메라로 화면 자리를 구한다. up 은 그 자리에서 화면 위쪽으로 올리는 도트 수.

const FX = {
  sprites: [], parts: [], ghosts: [], texts: [], lights: [], later: [], whips: [],
  shake: 0, flash: 0, dark: 0, darkT: 0,

  clear() {
    for (const k of ['sprites', 'parts', 'ghosts', 'texts', 'lights', 'later', 'whips']) this[k].length = 0;
    this.shake = this.flash = this.dark = this.darkT = 0;
  },
  after(t, fn) { this.later.push({ t, fn }); },
  // layer: ground 바닥, under 모두의 뒤, over 모두의 앞. 인물을 주면 그 인물 바로 뒤에 그린다
  // loop: 한 바퀴에 걸리는 시간을 주면 dur 동안 되풀이한다, flip: 이 높이를 가운데로 위아래를 뒤집는다(올려 베기)
  sprite(frames, x, y, { z = 0, up = 0, dir = 1, dur = 0.24, layer = 'over', follow = null, fade = 0, loop = 0, flip = 0 } = {}) {
    const s = { frames, x, y, z, up, dir, dur, layer, follow, fade, loop, flip, t: 0 };
    this.sprites.push(s);
    return s;
  },
  // assets/effects 의 이펙트를 원래 속도로 재생한다.
  play(name, x, y, { face = 'S', ...o } = {}) { const e = Art.fx[name]; return this.sprite(e.faces[face] || e.faces.S, x, y, { dur: e.dur, ...o, loop: o.loop ? e.dur : 0 }); },
  // 방향이 있는 이펙트. v: 바닥에서의 방향, ahead: 그쪽으로 떨어진 거리. 화면에서 보이는 방향에 맞는 그림을 고른다
  aim(name, a, v, ahead = 0, o = {}) { const d = dirOf(Cam.toView(v)); return this.play(name, a.x + v.x * ahead, a.y + v.y * ahead, { z: a.z || 0, face: d.face, dir: d.dir || a.dir || 1, ...o }); },
  light(x, y, r, color, dur = 0.2, glow = 0.35) { this.lights.push({ x, y, r, color, dur, glow, t: 0 }); },
  dust(x, y, n = 1) {
    for (let i = 0; i < n; i++) this.sprite(pick(Art.dust), x + rand(-6, 6), y + rand(-3, 4), { dir: pick([-1, 1]), dur: rand(0.3, 0.5), layer: 'ground' });
  },
  sparks(x, y, z, d, n, colors, power = 1) { // d: 튀는 방향 { x, y }
    const base = Math.atan2(d.y, d.x);
    for (let i = 0; i < n; i++) {
      const a = base + rand(-0.6, 0.6), v = rand(50, 240) * power;
      this.parts.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rand(-0.4, 0.6) * v + rand(20, 80), g: 420, life: rand(0.2, 0.55), t: 0, color: pick(colors), streak: rand() < 0.55 });
    }
  },
  debris(x, y, colors, n) {
    for (let i = 0; i < n; i++) this.parts.push({ x: x + rand(-8, 8), y: y + rand(-5, 5), z: rand(8, 44), vx: rand(-90, 90), vy: rand(-60, 60), vz: rand(40, 190), g: 520, life: rand(0.6, 1.2), t: 0, color: pick(colors), size: pick([1, 2, 2, 3]), bounce: true });
  },
  ghost(a, tone, pose, life = 0.26, shift = 0) { const v = Cam.toWorld(shift, 0); this.ghosts.push({ x: a.x + v.x, y: a.y + v.y, z: a.z, dir: a.dir * (a.turn || 1), kit: a.kit, tone, pose, bend: a.bend, life, t: 0 }); },
  text(str, x, y, up, color, scale = 1, life = 0.75) { this.texts.push({ str: String(str), x, y, up, color, scale, life, t: 0, off: rand(-7, 7), vx: rand(-12, 12) }); },
  darken(t) { this.darkT = t; },

  update(dt) {
    const age = (list) => { for (let i = list.length - 1; i >= 0; i--) if ((list[i].t += dt) >= (list[i].dur ?? list[i].life)) list.splice(i, 1); };
    for (let i = this.later.length - 1; i >= 0; i--) {
      const l = this.later[i];
      if ((l.t -= dt) <= 0) { this.later.splice(i, 1); l.fn(); }
    }
    [this.sprites, this.ghosts, this.texts, this.lights, this.parts, this.whips].forEach(age);
    for (const p of this.parts) {
      const was = p.z;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt;
      if (p.z < 0 && was >= 0 && Arena.edge(p.x, p.y) > 0) { p.z = 0; p.vz = p.bounce ? -p.vz * 0.4 : 0; p.vx *= 0.5; p.vy *= 0.5; } // 벼랑 밖으로 나간 조각은 그대로 떨어진다
    }
    this.flash = Math.max(0, this.flash - dt * 6);
    this.darkT = Math.max(0, this.darkT - dt);
    this.dark = lerp(this.dark, this.darkT > 0 ? 1 : 0, 1 - Math.exp(-dt * 12));
  },

  drawSprites(g, layer) { for (const s of this.sprites) if (s.layer === layer) this.drawSprite(g, s); },
  drawSprite(g, s) {
    const n = s.frames.length, c = s.frames[s.loop ? ((s.t / s.loop) * n | 0) % n : Math.min(n - 1, ((s.t / s.dur) * n) | 0)], o = s.follow;
    const p = o ? Cam.project(o.x + s.x, o.y + s.y, o.z + s.z) : Cam.project(s.x, s.y, s.z);
    g.save(); g.translate(snap(p.x), snap(p.y) - Math.round(s.up)); if (s.dir < 0) g.scale(-1, 1);
    if (s.fade) g.globalAlpha = clamp(Math.ceil((Math.min(s.t, s.dur - s.t) / s.fade) * 4) / 4, 0, 1); // 나타나고 사라지는 데 걸리는 시간
    if (s.flip) { g.translate(0, -s.flip * 2); g.scale(1, -1); }
    drawPart(g, c, 0, 0);
    g.restore();
  },
  // 채찍: 손에서 뻗어 나가 휘어지다가 끝이 탁 펴지는 줄. len 만큼 뻗고, bow 는 휘는 쪽과 크기, colors 는 [테두리, 바깥, 가운데]
  whip(p, v, len, colors, { dur = 0.26, bow = 1, up = 24 } = {}) { this.whips.push({ p, v, len, colors, dur, bow, up, t: 0 }); },
  drawWhips(g, front) {
    for (const w of this.whips) {
      if ((Cam.toView(w.v).y >= -0.1) !== front) continue; // 뒤쪽으로 뻗는 채찍은 캐릭터 뒤에 그린다
      const k = w.t / w.dur, out = easeOut(Math.min(1, k / 0.42)), back = clamp((k - 0.62) / 0.38, 0, 1), from = back * back * 0.92, N = Math.ceil(w.len * 0.9), px = [];
      for (let i = Math.floor(N * from); i <= N * out; i++) {
        const s = i / N, sag = Math.sin(s * Math.PI) * w.bow * 30 * (1 - Math.min(1, k / 0.5)) + Math.sin(s * 9 - w.t * 46) * 4 * s * (1 - clamp(k / 0.6, 0, 1)), d = 8 + s * (w.len - 8);
        const q = Cam.project(w.p.x + w.v.x * d - w.v.y * sag, w.p.y + w.v.y * d + w.v.x * sag, w.p.z); px.push([Math.round(q.x), Math.round(q.y - w.up + Math.sin(s * Math.PI) * -6 * w.bow * (1 - k)), s]);
      }
      const shift = Cam.project(w.p.x, w.p.y, w.p.z), fx = snap(shift.x) - Math.round(shift.x), fy = snap(shift.y) - Math.round(shift.y); // 몸과 같은 만큼 어긋나게 해서 떨리지 않게 한다
      for (const [c, grow] of [[w.colors[0], 1], [w.colors[1], 0]]) { g.fillStyle = c; for (const [x, y, s] of px) { const r = (s < 0.45 ? 2 : 1) + grow; g.fillRect(x + fx - (r >> 1), y + fy - (r >> 1), r + (grow ? 1 : 0), r + (grow ? 1 : 0)); } }
      g.fillStyle = w.colors[2]; for (const [x, y, s] of px) if (s > out - 0.3) g.fillRect(x + fx, y + fy, 1, 1);
    }
  },
  drawGhosts(g) { for (const s of this.ghosts) { const p = Cam.project(s.x, s.y, s.z); drawFrame(g, s.kit, s.tone, s.pose, p.x, p.y, s.dir, { alpha: 0.55 * (1 - s.t / s.life), bend: s.bend }); } },
  drawParts(g) {
    for (const p of this.parts) {
      if (p.t > p.life * 0.7 && ((p.t * 40) | 0) & 1) continue;
      g.fillStyle = p.color;
      if (p.streak && p.z > 0) {
        const n = 5, k = 0.022 / n;
        for (let i = 0; i < n; i++) { const q = Cam.project(p.x - p.vx * k * i, p.y - p.vy * k * i, p.z - p.vz * k * i); g.fillRect(snap(q.x), snap(q.y), 1, 1); }
      } else { const q = Cam.project(p.x, p.y, p.z), s = p.size || 1; g.fillRect(snap(q.x), snap(q.y), s, s); }
    }
  },
  drawTexts(g) {
    for (const s of this.texts) {
      const p = s.t / s.life, pop = s.t < 0.05 ? 1 : 0, q = Cam.project(s.x, s.y, 0);
      if (p > 0.8 && ((s.t * 50) | 0) & 1) continue;
      drawText(g, s.str, q.x + s.off + s.vx * s.t, q.y - s.up - easeOut(p) * 22, s.color, { scale: s.scale + pop, align: 0.5 });
    }
  },
};
