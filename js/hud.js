'use strict';
// 화면 위 정보: 체력, 마나, 목숨, 상대들, 기술 칸, 연속 타격, 훈련 기록
// 모든 판은 칼날처럼 비스듬하게 자른다. 검정, 은색, 붉은색을 바탕으로 쓰고, 캐릭터마다 자리 색을 하나씩 더한다.

const SLOT = { w: 42, h: 30, kinds: ['attack', 'skill1', 'skill2', 'skill3', 'ult', 'dodge'] }; // 기술 칸 그림의 크기와 순서
const STEEL = '#8f8da6';

const Hud = {
  slots: [],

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
  // 남은 목숨
  pips(g, x, y, h, color) {
    const n = h.lives; for (let i = 0; i < (h.kit.lives || World.lives); i++) for (let j = 0; j < 5; j++) { g.fillStyle = COLOR.ink; g.fillRect(x + i * 8 + 3 - j, y + j, 6, 1); if (j && j < 4) { g.fillStyle = i < n ? color : '#2b2733'; g.fillRect(x + i * 8 + 4 - j, y + j, 4, 1); } }
    for (let i = 0; i < h.perch; i++) for (let j = 0; j < 4; j++) { const q = x + ((h.kit.lives || World.lives) + i) * 8 + 2; g.fillStyle = COLOR.ink; g.fillRect(q - j, y + j, 2 + j * 2, 2); g.fillStyle = '#9a98a6'; if (j) g.fillRect(q - j + 1, y + j, j * 2, 1); } // 떨어져도 되돌아올 수 있는 횟수
  },

  // 기술 칸: 컴퓨터에서는 왼쪽 아래에 세로로, 터치 기기에서는 버튼 위에 같은 그림을 쓴다. 캐릭터를 고를 때마다 다시 채운다.
  init(kit) {
    const list = document.getElementById('slots');
    list.replaceChildren(); this.slots = [];
    for (const kind of SLOT.kinds) {
      if (!kit.names[kind]) continue;
      const row = document.createElement('div'), card = document.createElement('span'), key = document.createElement('kbd'), name = document.createElement('b');
      card.className = 'card'; card.dataset.slot = key.dataset.for = kind;
      name.textContent = kit.names[kind];
      row.append(card, name, key); list.append(row);
      if (kind === 'ult') row.className = 'ult';
    }
    for (const box of document.querySelectorAll('[data-slot]')) {
      box.querySelector('canvas')?.remove(); box.hidden = !kit.names[box.dataset.slot]; if (box.hidden) continue;
      box.prepend(this.icon(kit, box.dataset.slot)); this.slots.push(box); box.state = '';
      const label = box.matches('button') && box.querySelector('b'); if (label) label.textContent = kit.names[box.dataset.slot].split(' ').at(-1);
    }
    Settings.refresh();
  },
  icon(kit, kind) {
    const { w, h } = SLOT, [c, g] = makeCanvas(w, h);
    const row = Number.isInteger(kit.icons) ? kit.icons : kit.icons[kind]; if (Number.isInteger(row)) { g.drawImage(Art.icons, SLOT.kinds.indexOf(kind) * w, row * h, w, h, 0, 0, w, h); return c; } // tools/build_icons.mjs 가 만든 그림
    const [sx, sy, sw, sh] = kit.sprites[kit.icons[kind][0]];
    for (let j = 0; j < h; j++) { g.fillStyle = j < h * 0.45 ? '#211a26' : j < h * 0.75 ? '#2e1722' : '#43142a'; g.fillRect(0, j, w, 1); }
    g.drawImage(kit.img, sx, sy, sw, sh, (w - sw) >> 1, (h - sh) >> 1, sw, sh);
    return c;
  },
  // 다시 쓸 수 있을 때까지 어둡게 덮이고 위에서부터 걷힌다. 마나가 모자라면 전체가 어둡다.
  cooldowns(p) {
    for (const box of this.slots) {
      const kind = box.dataset.slot, def = p.kit.skills[kind], cd = def ? p.cd[kind] : kind === 'dodge' ? Math.max(0, p.dodgeCd) : kind === 'attack' && p.name !== 'atk4' ? Math.max(0, p.tired) : 0, full = def ? def.cd : kind === 'dodge' ? RULES.dodge : RULES.breath;
      const again = p.more?.name === kind, v = again ? 0 : p.mute > 0 && def ? 1 : cd > 0 ? Math.ceil((cd / full) * 20) / 20 : def && p.mp < def.mp ? 1 : 0, count = !again && cd > 0 ? (def ? Math.ceil(cd) : cd.toFixed(1)) : '';
      box.classList.toggle('again', again); // 이어서 한 번 더 누를 수 있다
      if (box.state === v + ':' + count) continue;
      box.state = v + ':' + count; box.style.setProperty('--wait', v); box.dataset.count = count; box.classList.toggle('off', v > 0);
    }
  },

  // 비스듬히 자른 창 안의 얼굴
  portrait(g, h, x, y, w, ht, cut, edge, up = 0) { // up: 낮은 창에서는 눈이 보이도록 그만큼 올린다
    const [pose, cx, cy] = h.kit.face;
    this.plate(g, x - 1, y - 1, w + 2, ht + 2, cut, COLOR.ink);
    this.plate(g, x, y, w, ht, cut, '#33222e');
    g.save(); g.beginPath(); g.moveTo(x + cut, y); g.lineTo(x + w, y); g.lineTo(x + w - cut, y + ht); g.lineTo(x, y + ht); g.clip();
    drawFrame(g, h.kit, h.tone, pose, x + w / 2 - cx, y + ht / 2 + cy - up, 1, { alpha: h.state === 'out' ? 0.3 : 1 });
    g.restore();
    g.fillStyle = edge; g.fillRect(x + cut, y, w - cut, 1); g.fillRect(x, y + ht - 1, w - cut, 1);
    for (let j = 0; j < ht; j++) g.fillRect(x + this.slant(j, ht, cut), y + j, 1, 1);
  },
  // 사람의 이름. 도트 글꼴에 없는 글자가 많아 화면의 글꼴로 쓴다. y 는 글자가 놓이는 줄, max 보다 길면 눌러 쓴다
  name(g, text, x, y, color, align = 0, max = 90, size = 8) {
    g.font = `700 ${size}px ${(this.font ||= getComputedStyle(document.body).fontFamily)}`; g.textAlign = align ? 'center' : 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = 2.4; g.strokeStyle = COLOR.ink; g.strokeText(text, x, y, max); g.fillStyle = color; g.fillText(text, x, y, max); g.textAlign = 'left';
  },
  status(g, p) {
    const x = 8, y = 8, net = World.online;
    this.portrait(g, p, x, y, 46, 36, 12, STEEL);
    if (net) this.name(g, p.who, x + 52, y + 8, COLOR.white, 0, 66); else drawText(g, 'P1', x + 52, y, COLOR.white);
    drawText(g, Math.ceil(p.hp) + '/' + p.max, x + 154, y, COLOR.moon, { align: 1 });
    this.bar(g, x + 44, y + 11, 118, 7, p.hp / p.max, ['#ff8a96', COLOR.crimson, '#8f1536'], p.lag);
    this.bar(g, x + 41, y + 22, 88, 4, p.mp / RULES.mp, [COLOR.white, '#c3c2d4', STEEL]);
    if (!World.training) this.pips(g, x + 40, y + 30, p, COLOR.gold);
  },
  foes(g, vw) {
    const foes = World.heroes.filter((h) => h !== World.player), many = foes.length > 3; this.under = 8 + foes.length * (many ? 17 : 25); // under: 목록이 끝나는 높이
    if (many) foes.forEach((h, i) => { // 많으면 얇은 줄로
      const x = vw - 106, y = 7 + i * 17, c = SLOTS[h.slot], out = h.state === 'out', name = out ? STEEL : c; this.portrait(g, h, x, y, 22, 13, 4, c, 2);
      if (World.online) this.name(g, h.who, x + 26, y + 6, name, 0, 34, 7); else drawText(g, 'C' + h.slot, x + 25, y - 1, name);
      this.bar(g, x + 23, y + 9, 74, 3, h.hp / h.max, [c, c, c], h.lag); this.pips(g, vw - 9 - (h.kit.lives || World.lives) * 8, y + 1, h, COLOR.gold);
    });
    else foes.forEach((h, i) => {
      const x = vw - 112, y = 8 + i * 25, c = SLOTS[h.slot];
      this.portrait(g, h, x, y, 28, 20, 7, c);
      if (World.online) this.name(g, h.who, x + 32, y + 7, h.state === 'out' ? STEEL : c, 0, 72); else drawText(g, 'C' + h.slot, x + 31, y, h.state === 'out' ? STEEL : c);
      this.bar(g, x + 28, y + 9, 76, 4, h.hp / h.max, [c, c, c], h.lag);
      if (!World.training) this.pips(g, x + 27, y + 15, h, COLOR.gold);
    });
  },

  combo(g, vw, vh) {
    if (World.combo < 2 || World.comboT <= 0) return;
    const side = document.body.classList.contains('touch') && vw > vh; // 가로로 든 휴대폰에서는 버튼을 피해 안쪽에 쓴다
    const x = side ? Math.round(vw * 0.64) : vw - 14, y = Math.max(Math.round(vh * (side ? 0.2 : 0.38)), side ? 0 : this.under + 12), pop = World.comboT > 1.72 ? 1 : 0;
    drawText(g, World.combo, x, y - (pop ? 4 : 0), World.combo >= 20 ? COLOR.ember : COLOR.white, { scale: 3 + pop, align: 1 });
    // 이어 칠 수 있는 시간이 줄어드는 칼자국
    const n = Math.round(72 * clamp(World.comboT / 1.8, 0, 1));
    for (let i = 0; i < n; i++) { const t = i < 10 ? 1 : i > 50 ? 3 : 2; g.fillStyle = COLOR.crimson; g.fillRect(x + 4 - n + i, y + 32 - (i >> 4), 1, t); }
    drawText(g, 'HITS', x, y + 38, COLOR.crimson, { align: 1 });
    drawText(g, World.comboDmg, x - 30, y + 38, COLOR.moon, { align: 1 });
  },
  record(g, vw) { // 훈련 기록
    const top = 8 + (World.heroes.length - 1) * 25;
    [['DPS', Math.round(World.dps())], ['TOTAL', World.total], ['BEST', World.best]].forEach(([k, v], i) => {
      const y = top + i * 13, x = vw - 92 + (2 - i) * 4;
      g.globalAlpha = 0.62; this.plate(g, x, y - 1, vw - x - 4, 11, 4, COLOR.ink); g.globalAlpha = 1;
      g.fillStyle = COLOR.crimson; for (let j = 0; j < 11; j++) g.fillRect(x + this.slant(j, 11, 4), y - 1 + j, 1, 1);
      drawText(g, k, x + 8, y, STEEL);
      drawText(g, v, vw - 11, y, COLOR.white, { align: 1 });
    });
  },
  // 머리 위: 맞은 상대의 체력, 플레이어의 표시
  overhead(g) {
    for (const f of World.targets) {
      if (f.dead || f.state === 'drop' || f.z < -5) continue;
      const p = Cam.project(f.x, f.y, f.z), x = Math.round(p.x), y = Math.round(p.y) - (f.kit ? (f.kit.tall || 50) + 20 : 64);
      if (f.mine) { g.fillStyle = COLOR.ink; for (let j = 0; j < 5; j++) g.fillRect(x - 5 + j, y + j - 1, 11 - j * 2, 2); g.fillStyle = COLOR.gold; for (let j = 0; j < 4; j++) g.fillRect(x - 3 + j, y + j, 7 - j * 2, 1); continue; }
      if (World.online) this.name(g, f.who, x, y - (f.bar > 0 ? 4 : -2), SLOTS[f.slot], 1);
      if (f.bar > 0) { const c = f.kit ? SLOTS[f.slot] : null; this.bar(g, x - 17, y, 34, 3, f.hp / f.max, c ? [c, c, c] : [COLOR.white, '#c3c2d4', STEEL], f.kit ? f.lag : 0); }
    }
  },
  // 넓은 맵: 화면 밖에 있는 상대 쪽을 가리키는 작은 화살표
  beyond(g, vw, vh) {
    if (!(Arena.map.size > 1) || World.training) return;
    for (const f of World.heroes) {
      if (f === World.player || f.dead || f.state === 'out' || f.state === 'drop' || f.z < -5) continue; const p = Cam.project(f.x, f.y, f.z + 24); if (p.x > 0 && p.x < vw && p.y > 0 && p.y < vh) continue;
      const dx = p.x - vw / 2, dy = p.y - vh / 2, k = Math.min((vw / 2 - 12) / Math.max(1, Math.abs(dx)), (vh / 2 - 12) / Math.max(1, Math.abs(dy))), a = Math.atan2(dy, dx); let x = vw / 2 + dx * k, y = vh / 2 + dy * k;
      if (y < this.under + 8 && x > vw - 120) { if (dx * vh > -dy * vw) x = vw - 120; else y = this.under + 8; } if (y < 54 && x < 176) { if (-dx * vh > -dy * vw) y = 54; else x = 176; } // 체력 판과 상대 목록을 비켜 놓는다
      const tip = (r, q = 0) => [Math.round(x + Math.cos(a + q) * r) + 0.5, Math.round(y + Math.sin(a + q) * r) + 0.5]; for (const [r, c] of [[9, COLOR.ink], [6, SLOTS[f.slot]]]) { g.fillStyle = c; g.beginPath(); g.moveTo(...tip(r)); g.lineTo(...tip(r, 2.35)); g.lineTo(...tip(r * 0.3, Math.PI)); g.lineTo(...tip(r, -2.35)); g.closePath(); g.fill(); }
    }
  },
  // 온라인 대전: 기다리는 중이거나 지켜보는 중일 때의 알림
  notice(g, vw, vh) {
    const { loop } = Room, p = World.player, say = (text, y, size = 11) => this.name(g, text, vw / 2, y, COLOR.white, 1, vw - 20, size);
    if (loop?.waiting) say('모두가 준비되기를 기다리는 중입니다', vh * 0.3 + 48); else if (loop?.stall > 45) say('방장의 연결을 기다리는 중입니다', vh * 0.3);
    if (p.state === 'out' && !Game.end && Game.watch) say(`${Game.watch.who} 님을 지켜보는 중입니다. 공격을 누르면 다른 사람을 봅니다`, vh * 0.24, 9);
  },
  draw(g, vw, vh) {
    const p = World.player;
    this.overhead(g);
    this.status(g, p);
    this.foes(g, vw); this.beyond(g, vw, vh);
    if (World.training) this.record(g, vw);
    this.combo(g, vw, vh);
    this.cooldowns(p); if (World.online) this.notice(g, vw, vh);
  },
};
