'use strict';
// 화면 위 정보: 체력, 마나, 경험치, 기술 칸, 연속 타격, 훈련 기록

const Hud = {
  hpLag: 1,

  bar(g, x, y, w, h, v, colors, lag = null) {
    g.fillStyle = COLOR.ink; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = '#2a2142'; g.fillRect(x, y, w, h);
    if (lag !== null) { g.fillStyle = COLOR.ember; g.fillRect(x, y, Math.round(w * clamp(lag, 0, 1)), h); }
    const f = Math.round(w * clamp(v, 0, 1));
    g.fillStyle = colors[1]; g.fillRect(x, y, f, h);
    g.fillStyle = colors[0]; g.fillRect(x, y, f, Math.max(1, h >> 1));
  },
  frame(g, x, y, w, h, line = '#6a5d94') {
    g.fillStyle = COLOR.ink; g.fillRect(x + 1, y, w - 2, h); g.fillRect(x, y + 1, w, h - 2);
    g.fillStyle = line; g.fillRect(x + 2, y + 1, w - 4, 1); g.fillRect(x + 2, y + h - 2, w - 4, 1); g.fillRect(x + 1, y + 2, 1, h - 4); g.fillRect(x + w - 2, y + 2, 1, h - 4);
    g.fillStyle = '#1c152c'; g.fillRect(x + 2, y + 2, w - 4, h - 4);
  },

  status(g, p, dt) {
    const x = 8, y = 8;
    this.hpLag = Math.max(p.hp / p.maxHp, this.hpLag - dt * 0.35);
    this.frame(g, x, y, 34, 34);
    g.fillStyle = '#33284f'; g.fillRect(x + 2, y + 2, 30, 30);
    g.save(); g.beginPath(); g.rect(x + 2, y + 2, 30, 30); g.clip();
    g.drawImage(Art.noir, 29, 3, 30, 30, x + 2, y + 4, 30, 30);
    g.restore();
    drawText(g, 'LV ' + p.lv, x + 39, y - 1, COLOR.moon);
    this.bar(g, x + 39, y + 10, 104, 7, p.hp / p.maxHp, ['#f0486a', '#b01c40'], this.hpLag);
    this.bar(g, x + 39, y + 21, 84, 4, p.mp / p.maxMp, ['#a99bff', '#6a58c8']);
    this.bar(g, x + 39, y + 29, 84, 1, p.exp / p.need, [COLOR.gold, COLOR.gold]);
    drawText(g, Math.ceil(p.hp) + '/' + p.maxHp, x + 143, y - 1, COLOR.silver, { align: 1 });
  },

  icon(g, kind, x, y) {
    const dot = (X, Y, w, h, c) => { g.fillStyle = c; g.fillRect(x + X, y + Y, w, h); };
    if (kind === 'attack') for (let i = 0; i < 13; i++) { const a = -1.9 + i * 0.21, r = 7.5; dot(Math.round(8 + Math.cos(a) * r), Math.round(9 + Math.sin(a) * r), i > 2 && i < 11 ? 2 : 1, i > 2 && i < 11 ? 2 : 1, i > 6 ? COLOR.white : COLOR.silver); }
    if (kind === 'skill1') { for (let i = 0; i < 16; i++) { const w = i > 3 && i < 12 ? 3 : 1; dot(1 + i, 13 - Math.round(i * 0.55) - (w >> 1), 1, w, i > 9 ? COLOR.white : COLOR.violet); } dot(3, 5, 5, 1, COLOR.crimson); dot(10, 14, 6, 1, COLOR.crimson); }
    if (kind === 'skill2') { for (const [X, h] of [[2, 6], [6, 11], [10, 14], [14, 8]]) for (let j = 0; j < h; j++) dot(X + (j > h / 2 ? 1 : 0), 16 - j, j > h * 0.6 ? 1 : 2, 1, j > h * 0.6 ? COLOR.ember : COLOR.crimson); }
    if (kind === 'dodge') for (let k = 0; k < 3; k++) for (let j = 0; j < 9; j++) dot(2 + k * 5 + 4 - Math.abs(j - 4), 5 + j, 2, 1, [COLOR.dusk, COLOR.slate, COLOR.moon][k]);
  },
  slots(g, p, vw, vh) {
    const k = (action) => Keys.show(action).toUpperCase();
    const list = [['attack', k('attack'), 0, 0, 0], ['skill1', k('skill1'), p.cd.skill1, SKILLS.skill1.cd, SKILLS.skill1.mp], ['skill2', k('skill2'), p.cd.skill2, SKILLS.skill2.cd, SKILLS.skill2.mp], ['dodge', k('dodge'), Math.max(0, p.dodgeCd), 0.5, 0]];
    let x = Math.round(vw / 2 - (list.length * 28 - 4) / 2);
    const y = vh - 40;
    for (const [kind, key, cd, max, mp] of list) {
      const poor = p.mp < mp;
      this.frame(g, x, y, 24, 24, cd > 0 || poor ? '#3a3056' : '#8d80bd');
      g.globalAlpha = poor ? 0.35 : 1; this.icon(g, kind, x + 3, y + 3); g.globalAlpha = 1;
      if (cd > 0) {
        const h = Math.ceil(20 * (cd / max));
        g.globalAlpha = 0.72; g.fillStyle = COLOR.ink; g.fillRect(x + 2, y + 2, 20, h); g.globalAlpha = 1;
        if (max > 1) drawText(g, Math.ceil(cd), x + 12, y + 8, COLOR.white, { align: 0.5 });
      }
      drawText(g, key, x + 12, y + 26, COLOR.silver, { align: 0.5 });
      x += 28;
    }
  },

  combo(g, vw, vh) {
    if (World.combo < 2 || World.comboT <= 0) return;
    if (World.comboT < 0.4 && ((World.comboT * 30) | 0) & 1) return;
    const x = vw - 14, y = Math.round(vh * 0.36), pop = World.comboT > 1.72 ? 1 : 0;
    drawText(g, World.combo, x, y - (pop ? 4 : 0), World.combo >= 20 ? COLOR.ember : COLOR.white, { scale: 3 + pop, align: 1 });
    drawText(g, 'HITS', x, y + 28, COLOR.crimson, { align: 1 });
    drawText(g, World.comboDmg, x, y + 39, COLOR.silver, { align: 1 });
  },
  record(g, vw) {
    [['DPS', Math.round(World.dps())], ['TOTAL', World.total], ['BEST', World.best]].forEach(([k, v], i) => {
      drawText(g, k, vw - 78, 8 + i * 11, COLOR.slate);
      drawText(g, v, vw - 8, 8 + i * 11, COLOR.moon, { align: 1 });
    });
  },
  foeBars(g, cam) {
    for (const f of World.foes) {
      if (f.dead || f.bar <= 0) continue;
      const w = f instanceof Shade ? 40 : 30;
      this.bar(g, Math.round(f.x - cam.x - w / 2), Math.round(f.y - f.z - cam.y - 64), w, 3, f.hp / f.max, f instanceof Shade ? [COLOR.ember, COLOR.crimson] : [COLOR.moon, COLOR.silver]);
    }
  },
  draw(g, vw, vh, cam, dt) {
    const p = World.player;
    this.foeBars(g, cam);
    this.status(g, p, dt);
    this.record(g, vw);
    this.combo(g, vw, vh);
    if (!document.body.classList.contains('touch')) this.slots(g, p, vw, vh);
  },
};
