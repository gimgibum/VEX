'use strict';
// 화면 위 정보: 체력, 마나, 경험치, 기술 칸, 연속 타격, 훈련 기록
// 모든 판은 칼날처럼 비스듬하게 자른다. 검정, 은색, 붉은색만 쓴다.

const SLOT = { w: 42, h: 30, cut: 10 }; // 기술 칸: 너비, 높이, 기울어진 폭
const STEEL = '#8f8da6';

const Hud = {
  hpLag: 1, cards: {},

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

  // 기술 칸 그림은 한 번만 만들어 두고 화면 아래 칸과 터치 버튼이 함께 쓴다.
  init() {
    for (const kind of ['attack', 'skill1', 'skill2', 'skill3', 'dodge']) {
      const { w, h, cut } = SLOT, [c, g] = makeCanvas(w, h), [sx, sy, sw, sh] = SPRITES['icon_' + kind];
      g.drawImage(Art.sheet, sx, sy, sw, sh, (w - sw) >> 1, (h - sh) >> 1, sw, sh);
      g.globalCompositeOperation = 'destination-over'; // 그림 뒤에 어두운 붉은 바탕
      for (let j = 0; j < h; j++) { g.fillStyle = j < h * 0.45 ? '#211a26' : j < h * 0.75 ? '#2e1722' : '#43142a'; g.fillRect(0, j, w, 1); }
      g.globalCompositeOperation = 'destination-in';
      const [mask, m] = makeCanvas(w, h); this.plate(m, 0, 0, w, h, cut, '#fff'); g.drawImage(mask, 0, 0);
      this.cards[kind] = c;
    }
    for (const b of document.querySelectorAll('#buttons [data-act]')) {
      const card = this.cards[b.dataset.act];
      if (card) { const [c, g] = makeCanvas(SLOT.w, SLOT.h); g.drawImage(card, 0, 0); b.prepend(c); }
    }
  },

  status(g, p, dt) {
    const x = 8, y = 8, w = 46, h = 36;
    this.hpLag = Math.max(p.hp / p.maxHp, this.hpLag - dt * 0.35);
    // 초상: 비스듬히 자른 창
    this.plate(g, x - 1, y - 1, w + 2, h + 2, 12, COLOR.ink);
    this.plate(g, x, y, w, h, 12, '#33222e');
    g.save(); g.beginPath(); g.moveTo(x + 12, y); g.lineTo(x + w, y); g.lineTo(x + w - 12, y + h); g.lineTo(x, y + h); g.clip();
    drawFrame(g, Art.sheet, 'idleF', x + 24, y + 3 + SPRITES.idleF[5], 1);
    g.restore();
    g.fillStyle = STEEL; g.fillRect(x + 12, y, w - 12, 1);
    g.fillStyle = COLOR.crimson; g.fillRect(x, y + h - 1, w - 12, 1);
    for (let j = 0; j < h; j++) { g.fillStyle = j < h / 2 ? STEEL : COLOR.crimson; g.fillRect(x + this.slant(j, h, 12), y + j, 1, 1); }

    drawText(g, 'LV ' + p.lv, x + 52, y, COLOR.white);
    drawText(g, Math.ceil(p.hp) + '/' + p.maxHp, x + 154, y, COLOR.moon, { align: 1 });
    this.bar(g, x + 44, y + 11, 118, 7, p.hp / p.maxHp, ['#ff8a96', COLOR.crimson, '#8f1536'], this.hpLag);
    this.bar(g, x + 41, y + 22, 88, 4, p.mp / p.maxMp, [COLOR.white, '#c3c2d4', STEEL]);
    this.bar(g, x + 38, y + 30, 60, 2, p.exp / p.need, [COLOR.gold, COLOR.gold, COLOR.gold]);
  },

  // 기술 칸: 다시 쓸 수 있을 때까지 어둡게 덮이고 위에서부터 걷힌다.
  slotList(p) {
    return ['attack', 'skill1', 'skill2', 'skill3', 'dodge'].map((kind) => {
      const def = SKILLS[kind], max = def ? def.cd : 0.5, cd = def ? p.cd[kind] : kind === 'dodge' ? Math.max(0, p.dodgeCd) : 0;
      return { kind, cd, wait: clamp(cd / max, 0, 1), poor: !!def && p.mp < def.mp, count: def && cd > 0 ? Math.ceil(cd) : 0 };
    });
  },
  slots(g, p, vw, vh) {
    const { w, h, cut } = SLOT, step = w - cut + 5, list = this.slotList(p), y = vh - 46;
    let x = Math.round((vw - step * list.length - cut + 5) / 2);
    for (const { kind, wait, poor, count } of list) {
      const ready = !wait && !poor;
      this.plate(g, x - 2, y - 2, w + 4, h + 4, cut + 1, COLOR.ink);
      this.plate(g, x - 1, y - 1, w + 2, h + 2, cut, ready ? STEEL : '#4b4757');
      g.fillStyle = ready ? COLOR.crimson : '#4b4757'; g.fillRect(x - 1, y + h, w - cut + 2, 1);
      g.drawImage(this.cards[kind], x, y);
      if (!ready) {
        const n = wait ? Math.ceil(h * wait) : h;
        g.globalAlpha = 0.72; g.fillStyle = COLOR.ink;
        for (let j = h - n; j < h; j++) g.fillRect(x + this.slant(j, h, cut), y + j, w - cut, 1);
        g.globalAlpha = 1;
      }
      if (count) drawText(g, count, x + w / 2 + 1, y + 11, COLOR.white, { align: 0.5 });
      drawText(g, Keys.show(kind).toUpperCase(), x + (w - cut) / 2, y + h + 4, ready ? COLOR.white : STEEL, { align: 0.5 });
      x += step;
    }
  },
  // 터치 버튼에도 같은 상태를 보여 준다.
  touchSlots(p) {
    for (const { kind, wait, poor, count } of this.slotList(p)) {
      const b = document.querySelector(`#buttons [data-act="${kind}"]`), v = wait ? Math.ceil(wait * 20) / 20 : poor ? 1 : 0, key = v + ':' + count;
      if (b.state === key) continue;
      b.state = key; b.style.setProperty('--wait', v); b.dataset.count = count || '';
    }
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
      this.bar(g, Math.round(f.x - cam.x - w / 2), Math.round(f.y - f.z - cam.y - 64), w, 3, f.hp / f.max, f instanceof Shade ? [COLOR.ember, COLOR.crimson, COLOR.crimson] : [COLOR.white, '#c3c2d4', STEEL]);
    }
  },
  draw(g, vw, vh, cam, dt) {
    const p = World.player;
    this.foeBars(g, cam);
    this.status(g, p, dt);
    this.record(g, vw);
    this.combo(g, vw, vh);
    if (document.body.classList.contains('touch')) this.touchSlots(p); else this.slots(g, p, vw, vh);
  },
};
