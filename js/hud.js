'use strict';
// 화면 위 정보: 체력, 마나, 경험치, 기술 칸, 연속 타격, 훈련 기록
// 모든 판은 칼날처럼 비스듬하게 자른다. 검정, 은색, 붉은색만 쓴다.

const SLOT = { w: 42, h: 30, kinds: ['attack', 'skill1', 'skill2', 'ult', 'dodge'] }; // 기술 칸 그림의 크기와 순서
const STEEL = '#8f8da6';
const HP = { x: 52, y: 19, w: 118 }; // 체력 막대의 자리
const MILESTONES = [10, 20, 30, 50, 100];
const makeIcon = (c) => { const [copy, g] = makeCanvas(c.width, c.height); g.drawImage(c, 0, 0); return copy; };

const Hud = {
  hpLag: 1, slots: [],

  // 비스듬한 판의 y번째 줄이 시작하는 자리
  slant: (y, h, cut) => Math.round(((h - 1 - y) / (h - 1)) * cut),
  plate(g, x, y, w, h, cut, fill) {
    g.fillStyle = fill;
    for (let j = 0; j < h; j++) g.fillRect(x + this.slant(j, h, cut), y + j, w - cut, 1);
  },
  // 칼날 모양 막대. 오른쪽 끝이 뾰족하다. colors: [윗날, 가운데, 아랫날]
  bar(g, x, y, w, h, v, colors, lag = 0) {
    const row = (j, k, c) => { const from = x + h - 1 - j, n = Math.round(Math.min(w - j * 2, w * clamp(k, 0, 1))) - (h - 1 - j); if (n > 0) { g.fillStyle = c; g.fillRect(from, y + j, n, 1); } };
    for (let j = -1; j <= h; j++) { g.fillStyle = COLOR.ink; g.fillRect(x + h - 2 - j, y + j, w - j - h + 3, 1); }
    for (let j = 0; j < h; j++) {
      row(j, 1, '#2b2733'); row(j, lag, COLOR.moon);
      row(j, v, colors[j === 0 ? 0 : j > h / 2 ? 2 : 1]);
    }
  },

  // 기술 칸: 컴퓨터에서는 왼쪽 아래에 세로로, 터치 기기에서는 버튼 위에 같은 그림을 쓴다.
  init() {
    const list = document.getElementById('slots');
    for (const kind of SLOT.kinds) {
      const row = document.createElement('div'), card = document.createElement('span'), key = document.createElement('kbd'), name = document.createElement('b');
      card.className = 'card'; card.dataset.slot = key.dataset.for = kind;
      name.textContent = { attack: '공격', ult: '혈월' }[kind] || Keys.name(kind);
      row.append(card, name, key); list.append(row);
      if (kind === 'ult') row.className = 'ult';
    }
    for (const box of document.querySelectorAll('[data-slot]')) {
      const { w, h } = SLOT, [c, g] = makeCanvas(w, h), [sx, sy, sw, sh] = SPRITES['icon_' + box.dataset.slot];
      for (let j = 0; j < h; j++) { g.fillStyle = j < h * 0.45 ? '#211a26' : j < h * 0.75 ? '#2e1722' : '#43142a'; g.fillRect(0, j, w, 1); }
      g.drawImage(Art.sheet, sx, sy, sw, sh, (w - sw) >> 1, (h - sh) >> 1, sw, sh);
      box.prepend(c); this.slots.push({ box, g, icon: makeIcon(c), fx: null });
    }
  },
  // 다시 쓸 수 있을 때까지 어둡게 덮이고 위에서부터 걷힌다. 마나가 모자라면 전체가 어둡다.
  cooldowns(p, dt) {
    for (const slot of this.slots) {
      const { box } = slot, kind = box.dataset.slot;
      this.flash(slot, dt);
      const def = SKILLS[kind], cd = def ? p.cd[kind] : kind === 'dodge' ? Math.max(0, p.dodgeCd) : 0;
      const v = cd > 0 ? Math.ceil((cd / (def ? def.cd : 0.5)) * 20) / 20 : def && p.mp < def.mp ? 1 : 0, count = def && cd > 0 ? Math.ceil(cd) : '';
      if (box.state === v + ':' + count) continue;
      if (def && slot.cd !== cd > 0) { if (slot.cd !== undefined) slot.fx = { name: cd > 0 ? 'claw' : 'hit', t: 0 }; slot.cd = cd > 0; } // 쓰면 칼자국, 다시 쓸 수 있으면 섬광
      box.state = v + ':' + count; box.style.setProperty('--wait', v); box.dataset.count = count; box.classList.toggle('off', v > 0);
    }
  },

  // 기술 칸 위에서 재생하는 이펙트
  flash(slot, dt) {
    if (!slot.fx) return;
    const { g, icon, fx } = slot, e = Art.fx[fx.name], c = e.faces.S[(fx.t * e.fps * 0.8) | 0], [cx, cy] = { claw: [28, -20], hit: [2, -26] }[fx.name];
    fx.t += dt; g.drawImage(icon, 0, 0);
    if (c) g.drawImage(c.img, c.x, c.y, c.w, c.h, (SLOT.w >> 1) - cx - c.ax, (SLOT.h >> 1) - cy - c.ay, c.w, c.h); else slot.fx = null;
  },

  status(g, p, dt) {
    const x = 8, y = 8, w = 46, h = 36;
    this.hpLag = Math.max(p.hp / p.maxHp, this.hpLag - dt * 0.35);
    // 초상: 비스듬히 자른 창
    this.plate(g, x - 1, y - 1, w + 2, h + 2, 12, COLOR.ink);
    this.plate(g, x, y, w, h, 12, '#33222e');
    g.save(); g.beginPath(); g.moveTo(x + 12, y); g.lineTo(x + w, y); g.lineTo(x + w - 12, y + h); g.lineTo(x, y + h); g.clip();
    drawFrame(g, Art.sheet, 'idleF0', x + 24, y + 3 + SPRITES.idleF0[5], 1);
    g.restore();
    g.fillStyle = STEEL; g.fillRect(x + 12, y, w - 12, 1);
    g.fillStyle = COLOR.crimson; g.fillRect(x, y + h - 1, w - 12, 1);
    for (let j = 0; j < h; j++) { g.fillStyle = j < h / 2 ? STEEL : COLOR.crimson; g.fillRect(x + this.slant(j, h, 12), y + j, 1, 1); }

    drawText(g, 'LV ' + p.lv, x + 52, y, COLOR.white);
    drawText(g, Math.ceil(p.hp) + '/' + p.maxHp, x + 154, y, COLOR.moon, { align: 1 });
    this.bar(g, HP.x, HP.y, HP.w, 7, p.hp / p.maxHp, ['#ff8a96', COLOR.crimson, '#8f1536'], this.hpLag);
    this.bar(g, x + 41, y + 22, 88, 4, p.mp / p.maxMp, [COLOR.white, '#c3c2d4', STEEL]);
    this.bar(g, x + 38, y + 30, 60, 2, p.exp / p.need, [COLOR.gold, COLOR.gold, COLOR.gold]);
  },

  // 화면에 고정된 이펙트: 맞으면 체력 막대가 깎인 자리에 섬광, 연속 타격이 고비를 넘으면 콤보 글자
  hurt(p) { FX.play('hit', HP.x + (HP.w * p.hp) / p.maxHp, HP.y + 29, { layer: 'ui', dir: -1 }); },
  milestone(n) {
    if (!MILESTONES.includes(n)) return;
    FX.sprites = FX.sprites.filter((s) => s.tag !== 'combo');
    const wide = View.w >= 380, side = document.body.classList.contains('touch') && View.w > View.h;
    FX.play('combo' + n, side ? View.w >> 1 : wide ? View.w - 108 : View.w >> 1, side ? View.h - 36 : Math.round(View.h * 0.34) + (wide ? 76 : -34), { layer: 'ui', tag: 'combo' });
    Sound.just();
  },

  combo(g, vw, vh) {
    if (World.combo < 2 || World.comboT <= 0) return;
    const side = document.body.classList.contains('touch') && vw > vh; // 가로로 든 휴대폰에서는 버튼을 피해 안쪽에 쓴다
    const x = side ? Math.round(vw * 0.64) : vw - 14, y = Math.round(vh * (side ? 0.2 : 0.34)), pop = World.comboT > 1.72 ? 1 : 0;
    drawText(g, World.combo, x, y - (pop ? 4 : 0), World.combo >= 20 ? COLOR.ember : COLOR.white, { scale: 3 + pop, align: 1 });
    // 이어 칠 수 있는 시간이 줄어드는 칼자국
    const n = Math.round(72 * clamp(World.comboT / 1.8, 0, 1));
    for (let i = 0; i < n; i++) { const t = i < 10 ? 1 : i > 50 ? 3 : 2; g.fillStyle = COLOR.crimson; g.fillRect(x + 4 - n + i, y + 32 - (i >> 4), 1, t); }
    drawText(g, 'HITS', x, y + 38, COLOR.crimson, { align: 1 });
    drawText(g, World.comboDmg, x - 30, y + 38, COLOR.moon, { align: 1 });
  },
  record(g, vw) {
    [['DPS', Math.round(World.dps())], ['TOTAL', World.total], ['BEST', World.best]].forEach(([k, v], i) => {
      const y = 8 + i * 13, x = vw - 92 + (2 - i) * 4;
      g.globalAlpha = 0.62; this.plate(g, x, y - 1, vw - x - 4, 11, 4, COLOR.ink); g.globalAlpha = 1;
      g.fillStyle = COLOR.crimson; for (let j = 0; j < 11; j++) g.fillRect(x + this.slant(j, 11, 4), y - 1 + j, 1, 1);
      drawText(g, k, x + 8, y, STEEL);
      drawText(g, v, vw - 11, y, COLOR.white, { align: 1 });
    });
  },
  foeBars(g, cam) {
    for (const f of World.foes) {
      if (f.dead || f.bar <= 0) continue;
      const w = f instanceof Shade ? 40 : 30;
      this.bar(g, Math.round(f.x - cam.x - w / 2), Math.round(f.y - f.z - cam.y - (f instanceof Shade ? 78 : 74)), w, 3, f.hp / f.max, f instanceof Shade ? [COLOR.ember, COLOR.crimson, COLOR.crimson] : [COLOR.white, '#c3c2d4', STEEL]);
    }
  },
  draw(g, vw, vh, cam, dt) {
    const p = World.player;
    this.foeBars(g, cam);
    this.status(g, p, dt);
    this.record(g, vw);
    this.combo(g, vw, vh);
    this.cooldowns(p, dt);
    FX.drawSprites(g, { x: 0, y: 0 }, 'ui');
  },
};
