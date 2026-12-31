'use strict';
// 이펙트: 섬광, 먼지, 잔상, 피해 숫자, 빛, 화면 흔들림

const FX = {
  sprites: [], streaks: [], parts: [], ghosts: [], texts: [], lights: [], later: [],
  shake: 0, flash: 0, dark: 0, darkT: 0,

  clear() {
    for (const k of ['sprites', 'streaks', 'parts', 'ghosts', 'texts', 'lights', 'later']) this[k].length = 0;
    this.shake = this.flash = this.dark = this.darkT = 0;
  },
  after(t, fn) { this.later.push({ t, fn }); },
  // layer: ground 바닥, under 모두의 뒤, over 모두의 앞, top 글자와 같은 층, ui 화면에 고정, 그 밖에 이 이펙트보다 앞에 있어야 할 인물을 주면 그 인물 바로 뒤에 그린다
  sprite(frames, x, y, { z = 0, dir = 1, dur = 0.24, layer = 'over', follow = null, fade = 0, tag, label } = {}) {
    this.sprites.push({ frames, x, y, z, dir, dur, layer, follow, fade, tag, label, t: 0 });
  },
  // assets/effects 의 이펙트를 원래 속도로 재생한다. face: 방향별 프레임, cut: 앞에서부터 이 시간만큼만 재생
  play(name, x, y, { face = 'S', cut, ...o } = {}) {
    const e = Art.fx[name], all = e.faces[face] || e.faces.S, frames = cut ? all.slice(0, Math.ceil(cut * e.fps)) : all;
    this.sprite(frames, x, y, { dur: frames.length / e.fps, ...o });
  },
  // 방향이 있는 이펙트. v: 여덟 방향 중 하나(DIRS), ahead: 그쪽으로 떨어진 거리
  aim(name, a, v, ahead = 0, o = {}) { this.play(name, a.x + v.x * ahead, a.y + v.y * ahead * DEPTH + 1, { face: v.face, dir: v.dir || a.dir, ...o }); },
  // 치명타: 맞은 자리에 별 모양 판이 뜨고 그 위에 실제 피해를 쓴다. 같은 적에게는 하나만 띄운다.
  crit(f, dmg) {
    this.sprites = this.sprites.filter((s) => s.tag !== f);
    this.play('critui', f.x, f.y, { z: 102 + (f.z || 0), layer: 'top', tag: f, label: dmg });
  },
  streak(s) { this.streaks.push(s); }, // js/slash.js 의 베기와 솟구침
  light(x, y, r, color, dur = 0.2, glow = 0.35) { this.lights.push({ x, y, r, color, dur, glow, t: 0 }); },
  dust(x, y, n = 1) {
    for (let i = 0; i < n; i++) this.sprite(pick(Art.dust), x + rand(-6, 6), y + rand(-2, 3), { dir: pick([-1, 1]), dur: rand(0.3, 0.5), layer: 'ground' });
  },
  sparks(x, y, z, d, n, colors, power = 1) { // d: 튀는 방향 { x, y }
    const base = Math.atan2(d.y, d.x);
    for (let i = 0; i < n; i++) {
      const a = base + rand(-0.6, 0.6), v = rand(50, 240) * power;
      this.parts.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * DEPTH, vz: rand(-0.4, 0.6) * v + rand(20, 80), g: 420, life: rand(0.2, 0.55), t: 0, color: pick(colors), streak: rand() < 0.55 });
    }
  },
  debris(x, y, colors, n) {
    for (let i = 0; i < n; i++) this.parts.push({ x: x + rand(-8, 8), y: y + rand(-3, 3), z: rand(8, 44), vx: rand(-90, 90), vy: rand(-40, 40), vz: rand(40, 190), g: 520, life: rand(0.6, 1.2), t: 0, color: pick(colors), size: pick([1, 2, 2, 3]), bounce: true });
  },
  // 지금 모습 그대로 한 색으로 남는 잔상
  ghost(a, color, life = 0.26) { this.ghosts.push({ x: a.x, y: a.y, z: a.z, c: a.rig.solid(color, makeCanvas(RIG.w, RIG.h)), life, t: 0 }); },
  text(str, x, y, z, color, scale = 1, life = 0.75, follow = null) { this.texts.push({ str: String(str), x: x + (follow ? 0 : rand(-7, 7)), y, z, color, scale, life, follow, t: 0, vx: follow ? 0 : rand(-12, 12) }); },
  darken(t) { this.darkT = t; },

  update(dt) {
    const age = (list) => { for (let i = list.length - 1; i >= 0; i--) if ((list[i].t += dt) >= (list[i].dur ?? list[i].life)) list.splice(i, 1); };
    for (let i = this.later.length - 1; i >= 0; i--) {
      const l = this.later[i];
      if ((l.t -= dt) <= 0) { this.later.splice(i, 1); l.fn(); }
    }
    [this.sprites, this.streaks, this.ghosts, this.texts, this.lights, this.parts].forEach(age);
    for (const p of this.parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt;
      if (p.z < 0) { p.z = 0; p.vz = p.bounce ? -p.vz * 0.4 : 0; p.vx *= 0.5; p.vy *= 0.5; }
    }
    this.flash = Math.max(0, this.flash - dt * 6);
    this.darkT = Math.max(0, this.darkT - dt);
    this.dark = lerp(this.dark, this.darkT > 0 ? 1 : 0, 1 - Math.exp(-dt * 12));
  },

  drawSprites(g, cam, layer) { for (const s of this.sprites) if (s.layer === layer) this.drawSprite(g, cam, s); },
  drawSprite(g, cam, s) {
    const c = s.frames[Math.min(s.frames.length - 1, ((s.t / s.dur) * s.frames.length) | 0)];
    const o = s.follow, x = Math.round((o ? o.x : 0) + s.x - cam.x), y = Math.round((o ? o.y - o.z : 0) + s.y - s.z - cam.y);
    g.save(); g.translate(x, y); if (s.dir < 0) g.scale(-1, 1);
    if (s.fade) g.globalAlpha = clamp(Math.ceil((Math.min(s.t, s.dur - s.t) / s.fade) * 4) / 4, 0, 1); // 나타나고 사라지는 데 걸리는 시간
    g.drawImage(c.img, c.x, c.y, c.w, c.h, -c.ax, -c.ay, c.w, c.h);
    g.restore();
    if (s.label !== undefined && s.t > 0.05 && s.t < s.dur * 0.72) drawText(g, s.label, x, y - 5, COLOR.white, { scale: 2, align: 0.5 });
  },
  drawGhosts(g, cam) {
    for (const s of this.ghosts) { g.globalAlpha = 0.5 * (1 - s.t / s.life); g.drawImage(s.c, Math.round(s.x - cam.x) - RIG.ox, Math.round(s.y - s.z - cam.y) - RIG.oy); }
    g.globalAlpha = 1;
  },
  drawParts(g, cam) {
    for (const p of this.parts) {
      if (p.t > p.life * 0.7 && ((p.t * 40) | 0) & 1) continue;
      g.fillStyle = p.color;
      const x = p.x - cam.x, y = p.y - p.z - cam.y, s = p.size || 1;
      if (p.streak && p.z > 0) {
        const n = 5, k = 0.022 / n;
        for (let i = 0; i < n; i++) g.fillRect(Math.round(x - p.vx * k * i), Math.round(y + p.vz * k * i), 1, 1);
      } else g.fillRect(Math.round(x), Math.round(y), s, s);
    }
  },
  drawTexts(g, cam) {
    for (const s of this.texts) {
      const p = s.t / s.life, pop = s.t < 0.05 ? 1 : 0;
      if (p > 0.8 && ((s.t * 50) | 0) & 1) continue;
      const o = s.follow || { x: 0, y: 0 };
      drawText(g, s.str, o.x + s.x + s.vx * s.t - cam.x, o.y + s.y - s.z - easeOut(p) * 22 - cam.y, s.color, { scale: s.scale + pop, align: 0.5 });
    }
  },
};
