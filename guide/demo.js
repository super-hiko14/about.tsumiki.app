/* さわれる見本(動かすしくみ。ページの側の見せ方は page.js)
   ・公開中のツミキapp(https://tsumiki.app/)のページを読み込んで、カードの中の小さな枠で、そのまま動かす。
     だから見た目も文字も、いつも今のアプリと同じになる
   ・枠は sandbox="allow-scripts" だけ。tsumiki.app とは別の場所として動くので、読んでいる人の本当の記録には触れられない。
     保存先(localStorage・Cookie・IndexedDB)も、枠の中だけのにせものに差しかえる。閉じれば消える
   ・Google アナリティクス、通知サーバー、YouTube などへは、枠の中からはつながらない(下の CSP) */
(function () {
  'use strict';

  const APP_URL = 'https://tsumiki.app/';
  const CSP = [
    "default-src 'none'", "script-src 'unsafe-inline' https://tsumiki.app/data-merge.js", "style-src 'unsafe-inline' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com https://tsumiki.app data:', 'img-src https://tsumiki.app data: blob:',
    'media-src https://tsumiki.app data: blob:', 'connect-src https://about.tsumiki.app'
  ].join('; ');

  // ───────────── 枠の中で、アプリより先に動くもの ─────────────
  function shim(cfg) {
    const def = (o, k, d) => { try { Object.defineProperty(o, k, Object.assign({ configurable: true }, d)); } catch (e) { } };
    const memory = init => {
      const m = new Map(Object.entries(init || {}).map(([k, v]) => [k, String(v)]));
      return {
        getItem: k => (m.has(String(k)) ? m.get(String(k)) : null),
        setItem: (k, v) => { m.set(String(k), String(v)); },
        removeItem: k => { m.delete(String(k)); },
        clear: () => m.clear(),
        key: i => [...m.keys()][i] ?? null,
        get length() { return m.size; }
      };
    };
    const store = memory(cfg.store);
    def(window, 'localStorage', { value: store });
    def(window, 'sessionStorage', { value: memory() });
    def(document, 'cookie', { get: () => '', set: () => { } });

    // 時計: 見本の「いま」は、いつ開いても今日の同じ時刻。speed を上げると早回しになる
    const RealDate = Date, realStart = RealDate.now();
    let base = cfg.now, from = realStart, speed = cfg.speed || 1;
    const now = () => Math.round(base + (RealDate.now() - from) * speed);
    class DemoDate extends RealDate {
      constructor(...a) { if (a.length) super(...a); else super(now()); }
      static now() { return now(); }
    }
    window.Date = DemoDate;

    // IndexedDB(曲のファイル・画像・「元に戻す」)の、使う分だけのにせもの
    const dbs = {};
    const later = f => setTimeout(f, 0);
    const request = run => { const r = { result: undefined }; later(() => { r.result = run(); r.onsuccess && r.onsuccess({ target: r }); }); return r; };
    def(window, 'indexedDB', { value: {
      open(name) {
        const fresh = !dbs[name], stores = dbs[name] || (dbs[name] = {}), r = {};
        r.result = {
          objectStoreNames: { contains: s => s in stores },
          createObjectStore: (s, o) => { stores[s] = { key: (o && o.keyPath) || 'id', rows: new Map() }; return {}; },
          close() { },
          transaction() {
            const tx = { objectStore: s => {
              const t = stores[s] || (stores[s] = { key: 'id', rows: new Map() });
              return {
                put: v => request(() => { t.rows.set(v[t.key], v); return v[t.key]; }),
                get: k => request(() => t.rows.get(k)),
                getAll: () => request(() => [...t.rows.values()]),
                getAllKeys: () => request(() => [...t.rows.keys()]),
                delete: k => request(() => { t.rows.delete(k); }),
                clear: () => request(() => { t.rows.clear(); }),
                count: () => request(() => t.rows.size)
              };
            } };
            setTimeout(() => tx.oncomplete && tx.oncomplete({ target: tx }), 8);
            return tx;
          }
        };
        later(() => { if (fresh && r.onupgradeneeded) r.onupgradeneeded({ target: r }); if (r.onsuccess) r.onsuccess({ target: r }); });
        return r;
      },
      deleteDatabase: name => request(() => { delete dbs[name]; })
    } });

    // 通知の許可は、見本の中でだけ「許可した」ことにする。本当の通知は出さない
    function DemoNotification() { this.close = () => { }; }
    DemoNotification.permission = 'default';
    DemoNotification.requestPermission = () => { DemoNotification.permission = 'granted'; return Promise.resolve('granted'); };
    def(window, 'Notification', { value: DemoNotification, writable: true });
    const never = new Promise(() => { });
    def(navigator, 'serviceWorker', { value: { register: () => never, ready: never, getRegistration: () => Promise.resolve(undefined), addEventListener() { } } });
    def(navigator, 'storage', { value: { persisted: () => Promise.resolve(false), persist: () => Promise.resolve(true), estimate: () => Promise.resolve({}) } });
    def(navigator, 'wakeLock', { value: { request: () => Promise.resolve({ released: false, release: () => Promise.resolve(), addEventListener() { }, removeEventListener() { } }) } });
    def(navigator, 'vibrate', { value: () => false });
    window.open = () => null;

    // 見本が、まわりのページを勝手にスクロールさせたり、入力の場所を奪ったりしないように
    const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const kit = window.__demo = { cfg, store, calm, touched: false, setSpeed(n) { base = now(); from = RealDate.now(); speed = n; } };
    // スクロールは、ぜんぶここを通す。行き先を必ずページの中におさめて、1コマずつ自分で動かす。
    // (iPhone の Safari は、枠の中の「なめらかに上へ」を、ページの上のはしより先まで進めてしまい、上に空白ができて、固定した部品もいっしょにずれる)
    const native = window.scrollTo, elTo = Element.prototype.scrollTo, elBy = Element.prototype.scrollBy, glides = new Map();
    const root = () => document.scrollingElement || document.documentElement;
    const max = p => Math.max(0, p ? p.scrollHeight - p.clientHeight : root().scrollHeight - innerHeight);
    const y = p => (p ? p.scrollTop : window.scrollY), clamp = (v, p) => Math.min(max(p), Math.max(0, v));
    const put = (p, top) => { if (p) p.scrollTop = clamp(top, p); else native.call(window, window.scrollX, clamp(top, null)); };
    const scroll = kit.scroll = (p, to, smooth) => {
      glides.delete(p); to = clamp(to, p);
      if (Math.abs(to - y(p)) < 1.5) return;
      if (!smooth || calm) { put(p, to); return; }
      const g = { from: y(p), t: performance.now(), ms: Math.min(560, 260 + Math.abs(to - y(p)) * .35) }; glides.set(p, g);
      const tick = () => {
        if (glides.get(p) !== g) return;
        const k = Math.min(1, (performance.now() - g.t) / g.ms); put(p, g.from + (to - g.from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick); else glides.delete(p);
      };
      requestAnimationFrame(tick);
    };
    // 中身が急に短くなったときなど、はしの外に残っていたら戻す(指でさわっている間は、さわらない)
    let finger = -1e4;
    ['touchstart', 'touchmove', 'touchend', 'wheel', 'pointerdown'].forEach(t => window.addEventListener(t, e => { if (e.isTrusted) { finger = performance.now(); glides.clear(); } }, { capture: true, passive: true }));
    kit.outside = () => Math.max(0, -window.scrollY, window.scrollY - max(null));
    kit.tidy = () => { if (!glides.size && performance.now() - finger > 1500 && kit.outside() > 1) put(null, window.scrollY); };
    kit.gliding = () => glides.size > 0;
    const asked = a => (a[0] && typeof a[0] === 'object' ? { top: a[0].top, smooth: a[0].behavior === 'smooth' } : { top: a[1], smooth: false });
    window.scrollTo = window.scroll = (...a) => { const o = asked(a); if (o.top !== undefined) scroll(null, +o.top || 0, o.smooth); };
    window.scrollBy = (...a) => { const o = asked(a); if (o.top !== undefined) scroll(null, window.scrollY + (+o.top || 0), o.smooth); };
    Element.prototype.scrollTo = function (...a) { const o = asked(a); if (o.smooth && o.top !== undefined) scroll(this, +o.top || 0, true); else elTo.apply(this, a); };
    Element.prototype.scrollBy = function (...a) { const o = asked(a); if (o.smooth && o.top !== undefined) scroll(this, this.scrollTop + (+o.top || 0), true); else elBy.apply(this, a); };

    // 部品が見える所まで動かす。小さい箱の中なら箱を、そのあとページを。画面に固定した部品なら、ページは動かさない
    const around = el => { let box = null, fixed = false; for (let p = el; p && p !== document.body && p !== document.documentElement; p = p.parentElement) { const s = getComputedStyle(p); if (!box && p !== el && (s.overflowY === 'auto' || s.overflowY === 'scroll') && p.scrollHeight > p.clientHeight + 2) box = p; if (s.position === 'fixed') { fixed = true; break; } } return { box, fixed }; };
    kit.reveal = (el, smooth) => {
      const { box, fixed } = around(el), r = el.getBoundingClientRect(); let top = r.top;
      if (box) { const b = box.getBoundingClientRect(), to = clamp(box.scrollTop + r.top + r.height / 2 - b.top - b.height / 2, box); top -= to - box.scrollTop; scroll(box, to, smooth); }
      if (!fixed && (top < 70 || top + r.height > innerHeight - 40)) scroll(null, window.scrollY + top + r.height / 2 - innerHeight * .45, smooth);
    };
    Element.prototype.scrollIntoView = function (o) { kit.reveal(this, o && o.behavior === 'smooth'); };
    const focus = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function () { if (kit.touched) focus.call(this, { preventScroll: true }); };
    ['pointerdown', 'keydown'].forEach(t => window.addEventListener(t, e => { if (e.isTrusted) kit.touched = true; }, true));
    // お手本が曲を流す所は、読む人がさわるまで音を出さない
    const quiet = new Set(), playMedia = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (!kit.touched && !this.muted) { this.muted = true; quiet.add(this); } return playMedia.call(this); };
    ['pointerdown', 'keydown'].forEach(t => window.addEventListener(t, e => { if (e.isTrusted) { quiet.forEach(m => { m.muted = false; }); quiet.clear(); } }, true));
    // 外のページへのリンクは開かない
    window.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a) e.preventDefault(); }, true);
    // アプリが自分で読み直すとき(インポートのあとなど)は、中身を親に預けて、続きから開き直してもらう
    window.addEventListener('pagehide', () => { const s = {}; for (let i = 0; i < store.length; i++) s[store.key(i)] = store.getItem(store.key(i)); parent.postMessage({ demo: cfg.id, t: 'reload', store: s, step: kit.step || 0 }, '*'); });
  }

  // ───────────── 枠の中で、アプリのあとに動くもの ─────────────
  function kit() {
    const D = window.__demo, cfg = D.cfg, steps = cfg.steps || [];
    const send = m => parent.postMessage(Object.assign({ demo: cfg.id }, m), '*');
    const shown = el => { return !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    // 部品の探し方: 「CSSセレクタ」か「CSSセレクタ >> 中の文字」。見えているものを先に返す
    const find = q => {
      if (!q) return null;
      const [css, text] = q.split(' >> ');
      let list = [...document.querySelectorAll(css)];
      if (text) list = list.filter(el => el.textContent.replace(/\s+/g, '').includes(text.replace(/\s+/g, '')));
      return list.find(shown) || (D.lax ? list[0] : null) || null;
    };
    D.find = find; D.shown = shown;
    // できたかどうか: set:キー=値 / see:部品 / gone:部品 / on:部品(.active) / click(押したら)
    const met = s => {
      const ok = s.ok || 'click', i = ok.indexOf(':'), k = i < 0 ? ok : ok.slice(0, i), v = ok.slice(i + 1);
      if (k === 'click') return !!s.hit;
      if (k === 'set') { const [a, ...b] = v.split('='); return (D.store.getItem(a) || '') === b.join('='); }
      if (k === 'has') { const [a, ...b] = v.split('='); return (D.store.getItem(a) || '').includes(b.join('=')); }
      if (k === 'see') return !!find(v);
      if (k === 'gone') return !find(v);
      if (k === 'val') { const e = find(v); return !!e && e.value.trim() !== ''; }
      if (k === 'empty') { const e = find(v); return !e || e.value === ''; }
      if (k === 'chg') { const e = find(v); if (!e) return false; const now = e.dataset.value || e.value || ''; if (s.from === undefined) s.from = now; return now !== s.from; }
      return false;
    };
    D.step = cfg.step || 0;

    const css = document.createElement('style');
    css.textContent = `
      html { overflow-x: hidden; scrollbar-width: none; } html::-webkit-scrollbar { display: none; } * { scrollbar-width: thin; }
      body { align-items: flex-start !important; min-height: 100% !important; }
      .container { padding: 18px 14px 26px !important; }
      .container > h1 { display: none !important; }
      .current-clock { top: 14px !important; } .top-buttons { top: 14px !important; right: 14px !important; }
      #mainMenu { margin-top: 56px !important; margin-bottom: 20px !important; }
      #recapPillWrap, .footer-credit { display: none !important; }
      #qrTransferCanvas { filter: blur(5px); }
      #demoLayer { position: absolute; left: 0; top: 0; width: 0; height: 0; z-index: 2147483000; pointer-events: none; contain: layout size style; }
      #demoRing { position: absolute; left: 0; top: 0; pointer-events: none; box-shadow: 0 0 0 3px var(--primary-color-dark), 0 0 0 7px color-mix(in srgb, var(--primary-color) 30%, transparent); opacity: 0; transition: opacity .2s; }
      #demoRing.on { opacity: 1; animation: demoRing 1.8s ease-in-out infinite; }
      @keyframes demoRing { 50% { box-shadow: 0 0 0 3px var(--primary-color-dark), 0 0 0 12px color-mix(in srgb, var(--primary-color) 14%, transparent); } }
      #demoHand { position: absolute; left: 0; top: 0; pointer-events: none; opacity: 0; transition: opacity .25s; }
      #demoHand.on { opacity: 1; }
      #demoHand i { position: absolute; left: -17px; top: -17px; width: 34px; height: 34px; border-radius: 50%; }
      #demoHand .tip { background: color-mix(in srgb, var(--primary-color-dark) 72%, transparent); border: 3px solid #fff; box-shadow: 0 4px 14px rgba(30,40,55,.32); transition: transform .16s cubic-bezier(.2,.8,.2,1); }
      #demoHand.press .tip { transform: scale(.68); }
      #demoHand .wave { border: 3px solid var(--primary-color-dark); opacity: 0; }
      #demoHand.press .wave { animation: demoWave .55s cubic-bezier(.2,.8,.2,1); }
      @keyframes demoWave { from { opacity: .8; transform: scale(.6); } to { opacity: 0; transform: scale(2.3); } }
      @media (prefers-reduced-motion: reduce) { #demoRing, #demoRing.on { animation: none; transition: none; } #demoHand, #demoHand .tip { transition: none; } #demoHand.press .wave { animation: none; } }
      ${cfg.css || ''}`;
    document.head.appendChild(css);
    const ring = document.createElement('div'); ring.id = 'demoRing'; ring.setAttribute('aria-hidden', 'true');
    const hand = document.createElement('div'); hand.id = 'demoHand'; hand.setAttribute('aria-hidden', 'true'); hand.innerHTML = '<i class="wave"></i><i class="tip"></i>';
    const layer = document.createElement('div'); layer.id = 'demoLayer'; layer.setAttribute('aria-hidden', 'true'); layer.append(ring, hand);
    document.documentElement.append(layer);

    // 囲みと指は、毎コマ、部品の「いまの場所」を測って置きなおす。測るのは画面からではなく、囲みを置いている層からの距離。
    // だから、スクロールや画面の切りかわり、キーボードや向きの変化で部品が動いても、離れない
    const raf = window.requestAnimationFrame.bind(window), ease = k => 1 - Math.pow(1 - k, 3);
    const boxOf = el => (el.classList.contains('toggle-switch') ? el.closest('.toggle-item') || el : el);
    const spot = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2 + Math.min(r.width * .2, 56), y: r.top + Math.min(r.height / 2, 40) + Math.min(r.height * .14, 8) }; };
    const track = { ring: { el: null }, hand: { el: null } };
    let looping = false;
    // m.el へ、m.ms かけて寄っていく。行き先が動いても、最後はぴったり重なる
    const follow = (m, now, o) => {
      const to = {}; for (const k in now) to[k] = now[k] - (k === 'x' ? o.left : k === 'y' ? o.top : 0);
      const k = m.from && m.ms ? Math.min(1, (performance.now() - m.t) / m.ms) : 1, e = ease(k);
      const at = {}; for (const i in to) at[i] = k < 1 ? m.from[i] + (to[i] - m.from[i]) * e : to[i];
      return (m.at = at);
    };
    const aim = (m, el, ms) => { m.from = m.at || null; m.el = el; m.t = performance.now(); m.ms = D.calm ? 0 : ms; loop(); };
    const place = () => {
      const o = layer.getBoundingClientRect(), r = track.ring, h = track.hand;
      if (cfg.audit) D.worst = Math.max(D.worst || 0, Math.round(D.outside()));
      if (r.el) {
        const b = boxOf(r.el), c = b.getBoundingClientRect(), g = 3;
        if (c.width || c.height) { const p = follow(r, { x: c.left - g, y: c.top - g, w: c.width + g * 2, h: c.height + g * 2 }, o); ring.style.transform = `translate(${p.x}px, ${p.y}px)`; ring.style.width = p.w + 'px'; ring.style.height = p.h + 'px'; }
        ring.classList.toggle('on', !!(c.width || c.height));
      }
      if (h.el) { const c = h.el.getBoundingClientRect(); if (c.width || c.height) { const p = follow(h, spot(h.el), o); hand.style.transform = `translate(${p.x}px, ${p.y}px)`; } }
    };
    const loop = () => { if (looping) return; looping = true; const f = () => { if (!track.ring.el && !hand.classList.contains('on')) { looping = false; return; } place(); raf(f); }; raf(f); };
    // 次に押す所を囲む
    const drawRing = () => {
      const s = steps[D.step], el = s && find(s.s), r = track.ring;
      if (!el) { ring.classList.remove('on'); r.el = r.at = null; return; }
      if (r.el !== el) { aim(r, el, r.el ? 450 : 0); D.reveal(el, true); ring.style.borderRadius = Math.min(30, (parseFloat(getComputedStyle(boxOf(el)).borderRadius) || 14) + 3) + 'px'; }
      place();
    };
    D.check = () => {
      if (D.acting) return; // お手本が打っている途中で、次へ進まないように
      D.tidy();
      let moved = false;
      while (D.step < steps.length && met(steps[D.step])) { D.step++; moved = true; }
      if (moved) { send({ t: 'step', step: D.step }); if (D.step >= steps.length) D.finished = true; }
      drawRing();
    };
    const tap = e => { const s = steps[D.step]; if (!s) return; const el = find(s.s); if (el && (el === e.target || el.contains(e.target))) s.hit = true; };
    window.addEventListener('click', tap, true);

    // ファイルを選ぶ所では、見本のファイルを入れる(読む人のファイルは使わない)
    const wav = () => {
      const rate = 8000, notes = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047], len = notes.length * rate * .5, v = new DataView(new ArrayBuffer(44 + len * 2));
      [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]].forEach(([o, x]) => v.setUint32(o, x));
      v.setUint32(4, 36 + len * 2, true); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); v.setUint32(40, len * 2, true);
      for (let i = 0; i < len; i++) { const t = i % (rate * .5) / rate; v.setInt16(44 + i * 2, Math.sin(2 * Math.PI * notes[Math.floor(i / (rate * .5))] * t) * Math.exp(-5 * t) * 9000, true); }
      return new File([v.buffer], '見本の曲.wav', { type: 'audio/wav' });
    };
    const picture = () => new Promise(done => {
      const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 900; c.height = 1200;
      const g = x.createLinearGradient(0, 0, 0, 1200); g.addColorStop(0, '#f6d5c3'); g.addColorStop(.55, '#d9a7b5'); g.addColorStop(1, '#7f86ad'); x.fillStyle = g; x.fillRect(0, 0, 900, 1200);
      x.fillStyle = '#fff4e2'; x.beginPath(); x.arc(620, 420, 90, 0, 7); x.fill();
      [['#a98bab', 760, 90], ['#7d7aa3', 880, 70], ['#565d86', 1000, 50]].forEach(([col, y, h], k) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, 1200); for (let i = 0; i <= 900; i += 10) x.lineTo(i, y + Math.sin(i / (130 + k * 40) + k * 2) * h); x.lineTo(900, 1200); x.fill(); });
      c.toBlob(b => done(new File([b], '見本の絵.png', { type: 'image/png' })), 'image/png');
    });
    window.addEventListener('click', async e => {
      const f = e.target; if (!f || f.tagName !== 'INPUT' || f.type !== 'file') return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (f.id === 'importFile') window.runImportFlow(cfg.sample);
      else if (/^music/.test(f.id)) window.addMusicFile({ target: { files: [wav()], value: '' } });
      else if (f.id === 'bgFileInput') window.handleBgFile(await picture());
      else if (f.id === 'themeImageInput') window.onThemeImageChosen({ files: [await picture()], value: '' });
    }, true);

    const wait = ms => new Promise(r => setTimeout(r, ms));
    const pace = ms => wait(D.fast ? Math.min(ms, 300) : cfg.audit ? Math.min(ms, 120) : ms); // 見せるための間(自動の確認では短くする)
    // 押す場所: act に ['click','中の部品'] とあれば、その部品
    const target = (s, el) => (Array.isArray(s.act) && s.act[0] === 'click' && s.act[1] && el.querySelector(s.act[1])) || el;
    // 1つの操作をする(お手本・見本の最初の準備・自動の確認で、同じものを使う)
    D.act = async (s) => {
      const el = find(s.s); if (!el) return false;
      const [kind, val] = Array.isArray(s.act) ? s.act : [s.act || 'click'];
      if (kind === 'type') {
        const set = Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set;
        // 見せるときは、1文字ずつ打つ(長い文は、何文字かずつ)
        const part = D.fast || D.calm || !D.playing ? val.length : Math.max(1, Math.ceil(val.length / 16));
        for (let n = 0; n < val.length;) {
          n = Math.min(val.length, n + part); set.call(el, val.slice(0, n)); el.dispatchEvent(new Event('input', { bubbles: true }));
          if (n < val.length) { await wait(85); if (!D.playing) return false; }
        }
        el.dispatchEvent(new Event('change', { bubbles: true }));
        if (!s.ok) s.hit = true;
      } else if (kind === 'wait') { return true; }
      else if (kind === 'key') { el.dispatchEvent(new KeyboardEvent('keydown', { key: val, bubbles: true })); if (!s.ok) s.hit = true; }
      else if (kind === 'drum') { for (let i = 0; i < s.act[3]; i++) { window.stepTimeDrum(el, s.act[1], s.act[2]); await wait(D.fast ? 5 : 60); } }
      else if (kind === 'range') {
        const a = +el.value, b = +val, n = D.fast || D.calm || !D.playing ? 1 : 16;
        for (let i = 1; i <= n; i++) { el.value = String(a + (b - a) * i / n); el.dispatchEvent(new Event('input', { bubbles: true })); if (n > 1) { await wait(40); if (!D.playing) return false; } }
        el.dispatchEvent(new Event('change', { bubbles: true })); if (!s.ok) s.hit = true; }
      else if (kind === 'call') { window[val](); if (!s.ok) s.hit = true; }
      else { const c = target(s, el); c.click(); if (!s.ok) s.hit = true; }
      return true;
    };
    // 指を、その部品へ。字がかくれないように、まん中より少し右下。遠いほどゆっくり
    const moveTo = el => {
      const h = track.hand, o = layer.getBoundingClientRect(), p = spot(el);
      if (!h.at) h.at = { x: innerWidth / 2 - o.left, y: innerHeight - 60 - o.top };
      const ms = Math.round(Math.min(720, 300 + Math.hypot(p.x - o.left - h.at.x, p.y - o.top - h.at.y) * .9));
      const go = D.fast || D.calm ? 0 : cfg.audit ? 220 : ms; aim(h, el, go); return go;
    };
    // スクロールや、開きかけの画面が止まるまで待つ
    const settle = async el => { if (D.fast) return; for (let n = 0, last = null; n < 24; n++) { const t = Math.round(el.getBoundingClientRect().top); if (t === last && !D.gliding()) return; last = t; await wait(60); } };
    // 部品が見える所に来るまで。動かしているあいだに上の中身がふえて、また外へ出ることがあるので、出ていたらやり直す
    const seen = el => { const r = el.getBoundingClientRect(), mid = r.top + Math.min(r.height / 2, 40); return mid > 10 && mid < innerHeight - 10; };
    const bring = async el => { for (let n = 0; n < 4; n++) { D.reveal(el, true); await settle(el); if (D.fast || seen(el)) return; await wait(60); } };
    // 囲みと指が、部品に重なっているか(確かめるとき用)。ずれ = px
    D.measure = (s, el) => {
      const b = boxOf(find(s.s) || el).getBoundingClientRect(), r = ring.getBoundingClientRect(), t = target(s, el).getBoundingClientRect(), h = hand.getBoundingClientRect();
      return { step: s.i, ring: Math.round(Math.max(Math.abs(r.left + 3 - b.left), Math.abs(r.top + 3 - b.top), Math.abs(r.width - 6 - b.width), Math.abs(r.height - 6 - b.height))),
        hand: Math.round(Math.max(0, t.left - h.left, h.left - t.right, t.top - h.top, h.top - t.bottom)), outside: Math.round(D.outside()), hidden: b.bottom <= 0 || b.top >= innerHeight };
    };
    // 止めている間・画面の外にある間は、ここで待つ。やめたら false
    const go = async () => { while (D.paused && D.playing) await wait(80); return D.playing; };
    D.play = async () => {
      if (D.playing) return; D.playing = true; D.paused = false;
      track.hand.el = track.hand.at = null; hand.style.transform = `translate(${innerWidth / 2 - layer.getBoundingClientRect().left}px, ${innerHeight - 60 - layer.getBoundingClientRect().top}px)`;
      hand.classList.add('on'); loop(); drawRing(); D.audit = [];
      let ok = true;
      const run = async () => {
        for (let i = D.step; i < steps.length; i++) {
          const s = steps[i];
          if (D.step > i) continue;
          if (!await go()) return;
          let el = null; for (let n = 0; n < 40 && !(el = find(s.s)); n++) await wait(100);
          if (!el) { ok = false; return; }
          drawRing(); await pace(200); await bring(el);
          const ms = moveTo(target(s, el)); if (!D.fast) await wait(ms + (cfg.audit ? 60 : 180));
          if (!D.fast && !seen(find(s.s) || el)) { el = find(s.s) || el; await bring(el); await wait(moveTo(target(s, el)) + 60); }
          if (!await go()) return;
          el = find(s.s) || el;
          if (cfg.audit) D.audit.push(D.measure(s, el));
          hand.classList.remove('press'); void hand.offsetWidth; hand.classList.add('press'); await wait(130);
          D.acting = true; try { await D.act(s); } finally { D.acting = false; } setTimeout(() => hand.classList.remove('press'), D.fast ? 0 : 420);
          for (let n = 0; n < 60 && D.playing && !met(s); n++) await wait(100);
          if (!D.playing) return;
          if (!met(s)) { ok = false; return; }
          D.check(); await pace(s.wait || 900);
        }
      };
      await run();
      const took = !D.playing;
      hand.classList.remove('on'); D.playing = D.paused = false; track.hand.el = null; D.check(); send({ t: 'played', ok, took, audit: D.audit, worst: D.worst || 0 });
    };
    // お手本の途中でさわったら、そこから先は読む人の番
    ['pointerdown', 'keydown'].forEach(t => window.addEventListener(t, e => { if (e.isTrusted && D.playing) { D.playing = false; hand.classList.remove('on'); send({ t: 'took' }); } }, true));

    const boot = async () => {
      for (let n = 0; n < 200 && (document.getElementById('loadingOverlay') || !document.querySelector('.menu button')); n++) await wait(50);
      const lay = document.getElementById('loadingOverlay'); if (lay) lay.remove();
      if (!cfg.step) for (const o of cfg.open || []) {
        if (o.page) window.showPage(o.page);
        else if (o.tab) window.switchSettingsTab(o.tab);
        else if (o.at) { const e = find(o.at); if (e) D.reveal(e); }
        else if (o.s) { for (let n = 0; n < 20 && !find(o.s); n++) await wait(50); await D.act(o); }
        await wait(30);
      }
      if (cfg.at) { const e = find(cfg.at); if (e) D.reveal(e); }
      const missing = steps.length && !find(steps[D.step] && steps[D.step].s);
      D.ready = true; send({ t: 'ready', missing: !!missing });
      setInterval(D.check, 250); D.check();
    };
    window.addEventListener('message', e => {
      const m = e.data || {};
      if (m.t === 'play') { D.touched = false; if (D.playing) D.paused = false; else D.play(); }
      if (m.t === 'pause') { D.paused = true; }
      if (m.t === 'dark' && document.body.classList.contains('dark') !== m.on) window.toggleTheme();
    });
    boot();
  }

  // 読み込んだアプリのページに、上の2つをはさむ。確認用のスクリプトからも同じものを使う
  function build(html, cfg, base) {
    const json = o => JSON.stringify(o).replace(/</g, '\\u003c');
    const head = `<meta http-equiv="Content-Security-Policy" content="${cfg.csp || CSP}"><base href="${base || APP_URL}">` +
      `<script>(${shim})(${json(cfg)})<\/script>`;
    return html
      .replace(/<script async src="https:\/\/www\.googletagmanager\.com[^>]*><\/script>/, '')
      .replace(/<link rel="manifest"[^>]*>/, '')
      .replace(/<head>/, () => '<head>' + head)
      .replace(/<\/body>(?![\s\S]*<\/body>)/, () => `<script>(${kit})()<\/script></body>`);
  }

  let appText = null;
  function loadApp() {
    if (!appText) appText = fetch(window.TSUMIKI_DEMO_APP || APP_URL).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).catch(e => { appText = null; throw e; });
    return appText;
  }

  window.TsumikiDemo = { build, loadApp, CSP, APP_URL };
  if (typeof module !== 'undefined' && module.exports) module.exports = window.TsumikiDemo;
})();
