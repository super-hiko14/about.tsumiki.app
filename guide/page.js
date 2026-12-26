/* 使い方ガイドのページ: 一覧・検索・カテゴリと、見本の見せ方(動きはぜんぶここと guide.css)
   ・項目を開くと、見本が画面に入ったところで、お手本が1回だけ自動で動く。さわると止まって、続きは読む人の番
   ・動かすのは一度に1つだけ(スマホでも重くならないように)
   ・端末で「視差効果を減らす」にしている人には、自動で動かさず、ふわっとする動きもつけない */
(function () {
  'use strict';

  const { build, loadApp } = window.TsumikiDemo, GUIDE = window.TSUMIKI_GUIDE;
  const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const isDark = () => document.body.classList.contains('dark');
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  const $ = id => document.getElementById(id);
  const plain = h => String(h).replace(/<[^>]*>/g, '');

  // ───────────── 見本 ─────────────
  // m.run: 'wait'(これから自動で動く) / 'play'(お手本の途中) / 'pause'(止めた) / 'me'(読む人の番) / 'end'
  let live = null;
  const say = (m, t) => { if (m.frame.contentWindow) m.frame.contentWindow.postMessage({ t }, '*'); };

  function start(host, item, { keep, auto } = {}) {
    if (live && live.host !== host) stop(live);
    const cfg = GUIDE.demoConfig(item, isDark());
    if (keep) Object.assign(cfg, { store: Object.assign({}, keep.store, { mode: isDark() ? 'dark' : 'light' }), step: keep.step });
    const view = host.querySelector('.demo-view'), frame = document.createElement('iframe');
    view.querySelectorAll('iframe').forEach(f => f.remove());
    if (live) clearTimeout(live.timer);
    host.dataset.state = 'loading';
    const me = live = { host, item, cfg, frame, step: cfg.step || 0, run: auto ? 'wait' : 'me', seen: live && live.host === host ? live.seen : true };
    show(me, true);
    me.timer = setTimeout(() => { if (live === me && host.dataset.state === 'loading') host.dataset.state = 'failed'; }, 25000);
    loadApp().then(html => {
      if (live !== me) return;
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.title = `「${plain(item.title)}」の見本`;
      frame.srcdoc = build(html, cfg, window.TSUMIKI_DEMO_BASE);
      view.appendChild(frame);
    }).catch(() => { if (live === me) host.dataset.state = 'failed'; });
  }

  function stop(m) {
    clearTimeout(m.timer); m.frame.remove(); m.host.dataset.state = 'off';
    if (live === m) live = null;
  }

  // お手本を動かす・止める。画面の外にあるあいだは、待っている
  function drive(m) {
    if (m.host.dataset.state !== 'ready') return;
    const on = m.seen && !document.hidden;
    if (m.run === 'wait' && on) { m.run = 'play'; setTimeout(() => { if (live === m && m.run === 'play') say(m, 'play'); }, 500); buttons(m); }
    else if (m.run === 'play') say(m, on ? 'play' : 'pause');
  }

  function buttons(m) {
    const b = m.host.querySelector('[data-do="play"]'), end = m.step >= m.cfg.steps.length;
    b.textContent = m.run === 'play' || m.run === 'wait' ? '止める' : m.run === 'pause' || (m.run === 'me' && m.step && !end) ? '続きを見る' : end ? 'もう一度見る' : 'お手本を見る';
    m.host.classList.toggle('playing', m.run === 'play' || m.run === 'wait');
    m.host.querySelector('.demo-bar').setAttribute('aria-live', m.run === 'play' ? 'off' : 'polite');
  }

  // 手順の「いまここ」・積み木・枠の上の一言を合わせる
  function show(m, fresh) {
    const steps = m.cfg.steps, cur = steps[m.step], card = m.host.closest('.guide-card'), end = m.step >= steps.length, lis = [...card.querySelectorAll('.guide-steps > li')];
    lis.forEach((li, i) => {
      li.classList.toggle('now', !!cur && cur.i === i);
      li.classList.toggle('done', end || (!!cur && i < cur.i));
    });
    glide(card, cur ? lis[cur.i] : null);
    const row = m.host.querySelector('.demo-blocks');
    if (row.children.length !== steps.length) row.innerHTML = steps.map(() => '<i></i>').join('');
    [...row.children].forEach((b, i) => b.classList.toggle('on', i < m.step));
    row.classList.toggle('fin', end);
    const count = m.host.querySelector('.demo-count'), now = m.host.querySelector('.demo-now');
    count.textContent = end ? 'できた!' : `${m.step + 1} / ${steps.length}`;
    const text = end ? (m.run === 'play' ? 'こんどは「自分でやってみる」でどうぞ' : 'これでおしまい。あとは自由にさわってみてください') : m.item.steps[cur.i].t.replace(/<\/?a[^>]*>/g, '');
    if (now.innerHTML !== text) { now.innerHTML = text; if (!fresh) move(now, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 260); }
    buttons(m);
  }

  // 「いまここ」の色の帯が、手順から手順へすべっていく
  function glide(card, li) {
    const bar = card.querySelector('.guide-now'); if (!bar) return;
    bar.classList.toggle('on', !!li);
    if (li) { bar.style.height = li.offsetHeight + 'px'; bar.style.transform = `translateY(${li.offsetTop}px)`; }
  }

  function move(el, frames, duration, o) {
    if (calm() || !el.animate) return null;
    return el.animate(frames, Object.assign({ duration, easing: EASE }, o));
  }

  window.addEventListener('message', e => {
    const m = live, d = e.data;
    if (!m || !d || e.source !== m.frame.contentWindow || d.demo !== m.item.id) return;
    if (d.t === 'ready') { clearTimeout(m.timer); m.host.dataset.state = 'ready'; drive(m); }
    if (d.t === 'step') { m.step = d.step; if (m.step >= m.cfg.steps.length && m.run === 'me') m.run = 'end'; show(m); }
    if (d.t === 'took') { m.run = 'me'; buttons(m); }
    if (d.t === 'played') { if (!d.took) m.run = d.ok ? 'end' : 'me'; buttons(m); }
    // インポートのあとなど、アプリが自分で読み直すとき。続きから開き直す
    if (d.t === 'reload') start(m.host, m.item, { keep: { store: d.store, step: d.step }, auto: m.run === 'play' && d.step < m.cfg.steps.length });
  });

  function mount(host, item) {
    host.innerHTML = `
      <div class="demo-bar" aria-live="polite"><span class="demo-count"></span><span class="demo-now"></span></div>
      <div class="demo-blocks" aria-hidden="true"></div>
      <div class="demo-view">
        <div class="demo-msg demo-wait"><i></i><i></i><i></i><span>見本を読み込んでいます</span></div>
        <div class="demo-msg demo-fail">見本を出せませんでした。<br>手順は、このまま本物で試せます。</div>
        <div class="demo-msg demo-off"><button type="button" class="demo-btn" data-do="again">見本を動かす</button></div>
      </div>
      <div class="demo-tools">
        <button type="button" class="demo-btn main" data-do="play">お手本を見る</button>
        <button type="button" class="demo-btn" data-do="again">自分でやってみる</button>
      </div>
      <p class="demo-note">途中でさわってもOK。あなたの記録や設定は変わりません。</p>`;
    host.addEventListener('click', e => {
      const b = e.target.closest('[data-do]'); if (!b) return;
      if (b.dataset.do === 'again') { start(host, item); return; }
      const m = live && live.host === host ? live : null;
      if (!m || host.dataset.state === 'failed' || m.step >= m.cfg.steps.length) { start(host, item, { auto: true }); return; }
      m.seen = true;
      if (m.run === 'play' || m.run === 'wait') { m.run = 'pause'; say(m, 'pause'); buttons(m); }
      else { m.run = 'wait'; drive(m); buttons(m); }
    });
    if (window.IntersectionObserver) new IntersectionObserver(es => {
      const m = live && live.host === host ? live : null; if (!m) return;
      m.seen = es[es.length - 1].intersectionRatio >= .45; drive(m);
    }, { threshold: [0, .45, .9] }).observe(host.querySelector('.demo-view'));
    // 通信量を節約する設定のときは、押すまで読み込まない
    const save = navigator.connection && navigator.connection.saveData;
    if (save) host.dataset.state = 'off'; else begin(host, item);
  }
  // 開いたとき: 見えるようになったら、お手本が動きだす
  function begin(host, item) { start(host, item, { auto: !calm() }); if (window.IntersectionObserver && live) { const r = host.querySelector('.demo-view').getBoundingClientRect(); live.seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) >= r.height * .45; } }

  new MutationObserver(() => { if (live && live.frame.contentWindow) live.frame.contentWindow.postMessage({ t: 'dark', on: isDark() }, '*'); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => { if (live) drive(live); });
  window.addEventListener('resize', () => { if (live) { const c = live.host.closest('.guide-card'); glide(c, c.querySelector('.guide-steps > li.now')); } });

  // ───────────── 一覧 ─────────────
  const list = $('guideList'), tabs = $('guideTabs'), box = $('guideSearch');
  const cards = () => [...list.querySelectorAll('.guide-card')];

  list.innerHTML = GUIDE.items.map(it => `
    <section class="guide-card" id="guide-${it.id}" data-id="${it.id}">
      <h2 class="guide-head"><button type="button" aria-expanded="false" aria-controls="guide-body-${it.id}">
        <span class="qa-cat">${it.cat}</span><span class="guide-title">${it.title}</span>
        <svg class="guide-chevron" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
      </button></h2>
      <div class="guide-fold" id="guide-body-${it.id}" hidden></div>
    </section>`).join('');

  function toggle(card, open) {
    const btn = card.querySelector('.guide-head button'), fold = card.querySelector('.guide-fold'), was = card.classList.contains('open');
    if (open === undefined) open = !was;
    if (open === was) return;
    btn.setAttribute('aria-expanded', open); card.classList.toggle('open', open);
    if (card.fold) { card.fold.onfinish = null; card.fold.cancel(); card.fold = null; }
    card.classList.add('moving');
    if (!open) {
      const done = () => { fold.hidden = true; card.fold = null; card.classList.remove('moving'); if (live && card.contains(live.host)) stop(live); };
      card.fold = move(fold, [{ height: fold.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], 240);
      if (card.fold) card.fold.onfinish = done; else done();
      return;
    }
    fold.hidden = false;
    const it = GUIDE.items.find(i => i.id === card.dataset.id), first = !fold.firstChild;
    if (first) fold.innerHTML = `
      <div class="guide-body${it.demo ? '' : ' no-demo'}">
        <p class="guide-lead">${it.lead}</p>
        ${it.demo ? '<div class="demo"></div>' : ''}
        <div class="guide-text">
          <div class="guide-track">${it.demo ? '<div class="guide-now" aria-hidden="true"></div>' : ''}<ol class="guide-steps">${it.steps.map(s => `<li><span>${s.t}</span></li>`).join('')}</ol></div>
          ${it.tips ? `<ul class="guide-tips">${it.tips.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}
        </div>
      </div>`;
    const host = fold.querySelector('.demo');
    if (host) { if (first) mount(host, it); else if (!(live && live.host === host)) begin(host, it); }
    card.fold = move(fold, [{ height: '0px' }, { height: fold.scrollHeight + 'px' }], 360);
    const done = () => { card.fold = null; card.classList.remove('moving'); if (live && card.contains(live.host)) drive(live); };
    if (card.fold) card.fold.onfinish = done; else done();
    [...fold.querySelectorAll('.guide-lead, .demo, .guide-steps > li, .guide-tips')].forEach((el, i) => move(el, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 380, { delay: 60 + i * 35, fill: 'backwards' }));
  }

  // ───────────── 検索とカテゴリ ─────────────
  let cat = 'すべて';
  tabs.innerHTML = ['すべて', ...new Set(GUIDE.items.map(i => i.cat))].map(c => `<button type="button" class="cat-tab${c === cat ? ' active' : ''}" data-cat="${c}" aria-pressed="${c === cat}">${c}</button>`).join('');
  const mark = (t, q) => window.helpHighlight ? window.helpHighlight(t, q) : t;

  function filter(rise) {
    const q = box.value.trim().toLowerCase(); let n = 0;
    cards().forEach((card, i) => {
      const it = GUIDE.items[i], text = plain([it.title, it.lead, ...it.steps.map(s => s.t), ...(it.tips || [])].join(' ')).toLowerCase();
      const on = (cat === 'すべて' || it.cat === cat) && (!q || text.includes(q));
      if (!on && !card.hidden && live && card.contains(live.host)) toggle(card, false);
      card.hidden = !on; card.querySelector('.guide-title').innerHTML = mark(it.title, q);
      if (on && rise && n < 9) move(card, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 320, { delay: n * 28, fill: 'backwards' });
      if (on) n++;
    });
    $('guideEmpty').hidden = n > 0;
  }
  function pick(c) {
    cat = c;
    tabs.querySelectorAll('.cat-tab').forEach(b => { const on = b.dataset.cat === c; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    filter(true);
  }

  function openHash() {
    const id = decodeURIComponent(location.hash.slice(1)), card = id && $('guide-' + id);
    if (!card) return;
    if (card.hidden) { box.value = ''; pick('すべて'); }
    toggle(card, true);
    card.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
  }

  list.addEventListener('click', e => { const b = e.target.closest('.guide-head button'); if (b) toggle(b.closest('.guide-card')); });
  tabs.addEventListener('click', e => { const b = e.target.closest('.cat-tab'); if (b) pick(b.dataset.cat); });
  box.addEventListener('input', () => filter(false));
  window.addEventListener('hashchange', openHash);
  // いま開いている所への同じリンクを、もう一度押したとき
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && location.hash === a.getAttribute('href')) openHash(); });
  filter(true);
  openHash();
})();
