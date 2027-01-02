'use strict';
// 새 버전 살피기: 게임을 새로 올린 뒤에도 브라우저에 남은 예전 파일로 열리는 일을 막는다
/* index.html 이 부르는 파일마다 내용에서 만든 표시(?v=)가 붙어 있어 바뀐 파일은 반드시 새로 받는다(tools/stamp.mjs).
   남은 걱정은 index.html 자체가 예전 것일 때뿐이라, 서버의 index.html 을 저장된 것 없이 받아 표시를 견준다.
   막 열었을 때 다르면 바로 새 것으로 다시 열고, 이미 하고 있었으면 메뉴에 알림 단추를 띄운다 */
const Fresh = {
  KEY: 'vex.fresh', EVERY: 120, now: document.querySelector('meta[name="build"]')?.content || '', used: false,
  get art() { return this.now.split('-')[1] || ''; },
  init() {
    if (!/^https?:$/.test(location.protocol) || !this.now) return;
    if (/[?&]v=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { this.used = true; }, { once: true, capture: true });
    this.look(); setInterval(() => { if (!document.hidden && !this.busy()) this.look(); }, this.EVERY * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !this.busy()) this.look(); });
  },
  busy: () => document.body.classList.contains('play'),
  async look() {
    if (this.next || this.asking) return; this.asking = true;
    try { const r = await fetch('index.html?t=' + Date.now(), { cache: 'no-store' }), m = r.ok && /<meta name="build" content="([\w-]+)">/.exec(await r.text()); if (m && m[1] !== this.now) this.found(m[1]); } catch { /* 인터넷이 끊겼으면 다음에 다시 살핀다 */ }
    this.asking = false;
  },
  found(next) {
    this.next = next; let last = 0; try { last = +sessionStorage.getItem(this.KEY) || 0; } catch { /* 저장소를 쓸 수 없다 */ }
    if (!this.used && performance.now() < 15000 && Date.now() - last > 60000) { this.go(); return; } // 계속 다시 열리는 일이 없도록 1분에 한 번만
    const show = () => { const b = document.getElementById('fresh'); b.hidden = false; b.onclick = () => this.go(); }; if (document.readyState === 'loading') addEventListener('DOMContentLoaded', show); else show();
  },
  go() { try { sessionStorage.setItem(this.KEY, Date.now()); } catch { /* 저장소를 쓸 수 없다 */ } location.replace(location.pathname + '?v=' + this.next + location.hash); },
};
Fresh.init();
