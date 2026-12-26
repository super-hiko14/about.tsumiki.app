// ── データの編集ページ ──
// ツミキappから書き出した JSON を1つか2つ開いて、直して、アプリに取り込める JSON として保存する。
// ･全部このページの中だけで動く。どこにも送らず、ブラウザにも残さない。もとのファイルも変えない
// ･直していない所と、知らない項目は、読み込んだときのまま書き出す
// ･「同じ記録か」「重なりをどう引くか」の決まりは、アプリと同じ data-merge.js(TsumikiMerge)だけが持つ。
//   手で1件ずつ足すときも、全部足すときも、必ずそこを通す
// 部品は parts.js、設定の一覧は settings.js、ことばは words.js
(function () {
  'use strict';
  const app = document.getElementById('dataApp');
  if (!app) return;
  const M = window.TsumikiMerge, P = window.DataParts, CAT = window.TsumikiSettings;
  const lang = P ? P.lang : 'ja', W = (window.TsumikiEditorWords || {})[lang] || {}, LI = lang === 'en' ? 1 : 0;
  const t = (k, o) => String(W[k] ?? k).replace(/\{(\w)\}/g, (m, x) => (o && o[x] !== undefined ? o[x] : m));
  if (lang === 'en') {
    const EN = { lead: 'A dedicated editor for the data you export from Tsumiki.<br>Open two files side by side to bring them together.', theme: 'Toggle theme' };
    document.documentElement.lang = 'en';
    document.querySelectorAll('[data-i18n]').forEach(el => { if (EN[el.dataset.i18n]) el.innerHTML = EN[el.dataset.i18n]; });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => { if (EN[el.dataset.i18nAria]) el.setAttribute('aria-label', EN[el.dataset.i18nAria]); });
  }
  if (!M || !P || !CAT) { app.innerHTML = `<div class="d-card"><p>${W.noScript || 'JSON'}</p></div>`; return; }

  // ── 小道具 ──
  const { esc, pad, dayKey, parseDay, formatDate, svg } = P;
  const MIN = 60000, SHOW = 120, DAYMS = 86400000;
  const $ = (id) => document.getElementById(id);
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const other = (s) => (s === 'a' ? 'b' : 'a');
  const clock = (ms) => { const d = new Date(ms); return `${d.getHours()}:${pad(d.getMinutes())}`; };
  const weekday = (d) => d.toLocaleDateString(lang === 'en' ? 'en-US' : 'ja-JP', { weekday: 'short' });
  const dur = (ms) => { const n = Math.round(ms / MIN), h = Math.floor(n / 60), m = n % 60; return lang === 'en' ? (h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`) : (h ? (m ? `${h}時間${m}分` : `${h}時間`) : `${m}分`); };
  const durHtml = (ms) => { const n = Math.round(ms / MIN), h = Math.floor(n / 60), m = n % 60, u = lang === 'en' ? ['h', 'm'] : ['時間', '分']; return (h ? `<b>${h}</b>${u[0]}` : '') + (m || !h ? `<b>${m}</b>${u[1]}` : ''); };
  const sum = (list) => list.reduce((n, r) => n + (Number(r && r.duration) || 0), 0);
  const iso = (ms) => new Date(ms).toISOString();
  const newId = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : M.newId());
  const cleanName = (s) => String(s).replace(/[,、\s]+/g, ' ').trim();
  const put = (list, i, v) => (i >= 0 ? list.map((x, n) => (n === i ? v : x)) : list.concat([v]));
  const drop = (list, idx) => { const s = new Set(idx); return list.filter((_, n) => !s.has(n)); };
  const tryJson = (v, d) => { if (typeof v !== 'string') return v ?? d; try { return JSON.parse(v) ?? d; } catch (e) { return d; } };
  const day10 = (v) => String(v || '').split('T')[0] || null;
  const ICON = {
    undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'), redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/>', 'd-search-icon'), plus: P.icons.PLUS, cross: P.icons.CROSS,
    trash: svg('<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 13h9l1-13"/>'), left: svg('<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>'), right: svg('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'),
    chevL: svg('<polyline points="15 18 9 12 15 6"/>'), chevR: svg('<polyline points="9 18 15 12 9 6"/>'), check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), swap: svg('<path d="M7 4 3 8l4 4"/><path d="M3 8h14"/><path d="m17 12 4 4-4 4"/><path d="M21 16H7"/>'),
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/></svg>',
    grip: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></g></svg>',
    cal: svg('<rect x="4" y="5" width="16" height="15" rx="4"/><path d="M4 10h16M9 3v4M15 3v4"/>'), repeat: svg('<path d="M17 2.5l3 3-3 3"/><path d="M4 11.5v-1a5 5 0 0 1 5-5h11"/><path d="M7 21.5l-3-3 3-3"/><path d="M20 12.5v1a5 5 0 0 1-5 5H4"/>'), clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'), bell: svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>')
  };
  const SECS = [
    ['records', '<path d="M5.5 19.5v-5M12 19.5V9M18.5 19.5v-12"/>'], ['groups', '<path d="M4 12.5V5a1 1 0 0 1 1-1h7.5L20 11.5 12.5 19z"/><circle cx="8.3" cy="8.3" r="1.2"/>'],
    ['todos', '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.5 2.5 5-5.2"/>'], ['calendar', '<rect x="4" y="5" width="16" height="15" rx="4"/><path d="M4 10h16M9 3v4M15 3v4"/>'],
    ['cards', '<rect x="4" y="8" width="13" height="11" rx="3"/><path d="M8 5h9a3 3 0 0 1 3 3v7"/>'], ['books', '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 0 7.5 21H19v-3"/>'],
    ['music', '<path d="M9 18V5.5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16.5" r="2.5"/>'], ['settings', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>']
  ];

  // ══ 開いているファイル(a: 左･主役 / b: 右･もう1つ) ══
  // steps: 直すたびに1つ増える中身の並び。a と b をいっしょに持つので、元に戻す･やり直すは2つまとめて行き来する
  const files = { a: null, b: null }; // { name, raw, base, saved }
  let steps = [], at = -1;
  const ui = {
    sec: 'records', q: '', group: '', month: '', sort: 'new', show: SHOW, mode: 'manual', diff: false, sel: { side: 'a', ids: new Set() }, deck: { a: 0, b: 0 }, list: { a: 0, b: 0 },
    set: 'general', rest: false, drawer: false, day: null, flash: null, include: {}, choices: {}, open: new Set(), scroll: 0
  };
  const cur = (s) => (at >= 0 ? steps[at][s] : null);
  const two = () => !!files.b;
  const wideQ = window.matchMedia('(min-width: 760px)');
  const wide = () => wideQ.matches;
  const dirty = (s) => !!files[s] && cur(s) !== files[s].saved;
  const anyDirty = () => dirty('a') || dirty('b');

  // side の中身を変えて、1つ進める。label は「変えた所の一覧」と下のお知らせに出す
  function commit(side, change, label, quiet) {
    const next = { ...steps[at], label };
    next[side] = { ...next[side], ...change };
    steps = steps.slice(0, at + 1).concat(next);
    at++;
    ui.sel.ids.clear();
    render();
    if (!quiet) P.notice(label, () => go(at - 1, true));
  }

  function go(n, say) {
    if (n < 0 || n >= steps.length || n === at) return;
    const back = n < at;
    at = n;
    ui.sel.ids.clear();
    render();
    if (say) P.notice(t(back ? 'undone' : 'redone'));
  }

  function parseFile(text) {
    let raw;
    try { raw = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) { return null; }
    const c = M.readExport(raw);
    if (!c) return null;
    const settings = {};
    // 記録やグループなど、別の画面で直すものは設定に入れない。昔の形(外側に theme などがあるもの)もここで読む
    if (isObj(raw.settings)) Object.keys(raw.settings).forEach(k => { if (!M.CONTENT_SETTING_KEYS.includes(k)) settings[k] = raw.settings[k]; });
    ['theme', 'mode', 'font_ja', 'font_en'].forEach(k => { if (!(k in settings) && typeof raw[k] === 'string') settings[k] = raw[k]; });
    return { raw, base: { ...c, settings, images: isObj(raw.flashcardImages) ? raw.flashcardImages : {} } };
  }

  // 開いて、side に置く。a を開き直すと、はじめから。b は、いまの a と「変えた所」を残したまま並べる
  function place(got, name, side) {
    files[side] = { name, raw: got.raw, base: got.base, saved: got.base };
    if (side === 'a') { steps = [{ a: got.base, b: files.b ? cur('b') : null, label: t('start0') }]; at = 0; } else steps.forEach(s => { s.b = got.base; });
    ui.sel.ids.clear();
    ui.deck[side] = 0;
    ui.list[side] = 0;
    ui.show = SHOW;
    ui.choices = {};
    ui.open.clear();
    if (side === 'a') Object.assign(ui, { q: '', group: '', month: '', day: null });
    if (side === 'b' && !wide()) ui.drawer = true;
  }

  async function openFiles(list, side) {
    const got = [];
    for (const f of [...list].slice(0, 2)) {
      const g = f && parseFile(await f.text().catch(() => ''));
      if (g) got.push([g, f.name]); else if (f) P.notice(t('badJson'));
    }
    if (!got.length) return;
    let to = side || (files.a ? null : 'a');
    if (!to) {
      // 1つ開いているところへ、もう1つ置かれた
      to = two() || got.length > 1 ? 'a' : await askWhere(got[0][1]);
      if (!to) return;
    }
    if ((dirty(to) || (to === 'a' && got.length > 1 && anyDirty())) && !(await P.confirm(t('leave'), { ok: t('leaveOk'), cancel: t('stay') }))) return;
    place(got[0][0], got[0][1], to);
    if (got[1]) place(got[1][0], got[1][1], 'b');
    render();
    window.scrollTo(0, 0);
  }

  const askWhere = (name) => new Promise(resolve => {
    let side = null;
    P.dialog(t('whichTitle'), `<p class="d-message">${esc(name)}</p><div class="d-choices"><button type="button" class="d-btn main" data-w="b">${esc(t('whichSide'))}</button><button type="button" class="d-btn" data-w="a">${esc(t('whichReplace'))}</button></div>`, {
      cls: 'small', ok: false, onClose: () => resolve(side),
      ready: (d) => d.box.addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (b) { side = b.dataset.w; d.close(); } })
    });
  });

  async function closeSide(side) {
    if (dirty(side) && !(await P.confirm(t('leave'), { ok: t('leaveOk'), cancel: t('stay') }))) return;
    if (side === 'a' && !two()) { files.a = null; steps = []; at = -1; } else {
      if (side === 'a') swap(true);
      const now = cur('a');
      files.b = null;
      // b だけが変わった所は、もう意味がないので抜く
      steps = steps.map(s => ({ ...s, b: null })).filter((s, i, l) => !i || s.a !== l[i - 1].a);
      at = Math.max(0, steps.findIndex(s => s.a === now));
      Object.assign(ui, { drawer: false, mode: 'manual', diff: false });
    }
    ui.sel.ids.clear();
    render();
  }

  function swap(quiet) {
    [files.a, files.b] = [files.b, files.a];
    steps = steps.map(s => ({ ...s, a: s.b, b: s.a }));
    [ui.deck.a, ui.deck.b, ui.list.a, ui.list.b] = [ui.deck.b, ui.deck.a, ui.list.b, ui.list.a];
    ui.sel.ids.clear();
    ui.choices = {};
    if (!quiet) render();
  }

  function buildOutput(side) {
    const { raw, base } = files[side], now = cur(side);
    if (now === base) return raw;
    const out = M.writeExport(raw, base, now);
    const touched = {};
    Object.keys(now.settings).forEach(k => { if (now.settings[k] !== base.settings[k]) touched[k] = now.settings[k]; });
    Object.keys(base.settings).forEach(k => { if (!(k in now.settings)) touched[k] = null; });
    Object.keys(base.goals).forEach(k => { if (!(k in now.goals)) touched[k] = null; });
    if (Object.keys(touched).length) {
      out.settings = { ...(isObj(out.settings) ? out.settings : {}) };
      Object.keys(touched).forEach(k => { if (touched[k] === null) { delete out.settings[k]; if (k in out) delete out[k]; } else out.settings[k] = touched[k]; });
    }
    if (now.images !== base.images) out.flashcardImages = now.images;
    return out;
  }

  function save(side) {
    const f = files[side], url = URL.createObjectURL(new Blob([JSON.stringify(buildOutput(side), null, 2)], { type: 'application/json' })), a = document.createElement('a');
    a.href = url;
    a.download = `${f.name.replace(/\.json$/i, '').replace(/( ?\(\d+\))+$/, '').replace(/_edited$/, '')}_edited.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    f.saved = cur(side);
    render();
    backSteps(a.download);
  }

  function backSteps(name) {
    P.hideNotice();
    P.dialog(t(name ? 'savedTitle' : 'howBack'), `${name ? `<p class="d-message file">${esc(name)}</p><div class="d-label">${esc(t('savedSteps'))}</div>` : ''}<ol class="d-steps"><li>${esc(t('back1'))}</li><li>${esc(t('back2'))}</li><li>${esc(t('back3'))}</li></ol><p class="d-note">${esc(t('savedNote'))}</p>`, { cancel: false, ok: t('close') });
  }

  function showHistory() {
    const list = steps.map((s, i) => `<button type="button" class="pl-pop-item" data-n="${i}" aria-selected="${i === at}"><span class="pl-pop-label">${i ? `${i}. ` : ''}${esc(s.label)}</span>${i === at ? `<small>${esc(t('now'))}</small>` : ''}</button>`).reverse().join('');
    P.dialog(t('historyTitle'), `<p class="d-note">${esc(t('historyNote'))}</p><div class="d-list-box">${list}</div>`, {
      cancel: t('close'), ok: false,
      ready: (d) => d.box.addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b) { d.close(); go(Number(b.dataset.n)); } })
    });
  }

  // ══ 2つのファイルの見くらべ ══
  // relation(side): side の1つ1つが、もう1つのファイルから見てどうか。{ k: 'same' | 'new' | 'differ' | 'overlap' | 'covered' | 'fix' | 'bad' }
  let relCache = {};
  const KEYOF = (x) => { const { order, id, ...rest } = x; return M.canon(rest); };
  function relation(side) {
    const mine = cur(other(side)), theirs = cur(side), hit = relCache[side];
    if (hit && hit.mine === mine && hit.theirs === theirs) return hit.out;
    const res = M.merge(mine, theirs, { playlistName: 'Playlist' }), rv = new Map(res.review.map(it => [it.key, it])), S = { k: 'same' }, N = { k: 'new' };
    const taker = (list) => { const m = new Map(); list.forEach(x => { const k = KEYOF(x); m.set(k, (m.get(k) || 0) + 1); }); return (x) => { const k = KEYOF(x), n = m.get(k) || 0; if (n) m.set(k, n - 1); return n > 0; }; };
    const starts = new Set(mine.history.map(r => Date.parse(r && r.start)));
    const history = theirs.history.map((r, i) => { const it = rv.get(`history:${i}`); if (it) return { k: it.kind, it }; const s = Date.parse(r && r.start); return Number.isFinite(s) ? (starts.has(s) ? S : N) : { k: 'bad' }; });
    const isNewTodo = taker(res.content.todos.slice(mine.todos.length)), changedTodo = new Set();
    res.content.todos.slice(0, mine.todos.length).forEach((x, i) => { if (x !== mine.todos[i]) { changedTodo.add(String(x.id)); changedTodo.add(`t:${x.text}`); } });
    const todos = theirs.todos.map((x, i) => (!isObj(x) ? { k: 'bad' } : rv.has(`todos:${i}`) ? { k: 'differ', it: rv.get(`todos:${i}`) } : isNewTodo(x) ? N : changedTodo.has(String(x.id)) || changedTodo.has(`t:${x.text}`) ? { k: 'fix' } : S));
    const isNewBook = taker(res.content.books.slice(mine.books.length)), changedBook = new Set();
    res.content.books.slice(0, mine.books.length).forEach((x, i) => { if (x !== mine.books[i]) { changedBook.add(String(x.id)); changedBook.add(`t:${x.name}`); } });
    const books = theirs.books.map((x, i) => (!isObj(x) ? { k: 'bad' } : rv.has(`books:${i}`) ? { k: 'differ', it: rv.get(`books:${i}`) } : isNewBook(x) ? N : changedBook.has(String(x.id)) || changedBook.has(`t:${x.name}`) ? { k: 'fix' } : S));
    const memos = {};
    Object.keys(theirs.memos).forEach(d => { memos[d] = rv.has(`memos:${d}`) ? { k: 'differ' } : !mine.memos[d] ? N : res.content.memos[d] !== mine.memos[d] ? { k: 'fix' } : S; });
    const have = new Set(groupNames(mine)), groups = {};
    groupNames(theirs).forEach(g => { groups[g] = have.has(g) ? S : N; });
    const cards = theirs.cards.groups.map((g, gi) => {
      if (!isObj(g)) return [];
      const list = Array.isArray(g.cards) ? g.cards : [], same = (x) => isObj(x) && ((g.id != null && String(x.id) === String(g.id)) || String(x.name).trim() === String(g.name).trim());
      const was = mine.cards.groups.find(same), is = res.content.cards.groups.find(same), fresh = taker(is && Array.isArray(is.cards) ? is.cards.slice(was && Array.isArray(was.cards) ? was.cards.length : 0) : []);
      let n = -1;
      return list.map(c => { if (!isObj(c)) return { k: 'bad' }; n++; const it = rv.get(`cards:${gi}:${n}`); return it ? { k: 'differ', it } : fresh(c) ? N : S; });
    });
    const music = theirs.music.map(p => { const was = isObj(p) && mine.music.find(x => isObj(x) && ((p.id && x.id === p.id) || (p.name && x.name === p.name))), ids = new Set(((was && was.tracks) || []).map(x => x && x.youtubeId)); return ((p && p.tracks) || []).map(x => (x && ids.has(x.youtubeId) ? S : N)); });
    const out = { history, todos, books, memos, groups, cards, music };
    relCache[side] = { mine, theirs, out };
    return out;
  }

  // side のうち選んだもの(ids)を、もう1つへ足す。before: 並びのあるものを、どれの前に入れるか
  function addItems(side, sec, ids, before) {
    const to = other(side), src = cur(side), dst = cur(to), rel = relation(side), has = new Set(ids);
    if (sec === 'settings') { copySettings(side, ids); return; }
    const sub = { history: [], todos: [], groups: [], colors: src.colors, memos: {}, cards: { groups: [] }, books: [], goals: {}, music: [] }, choices = {};
    if (sec === 'records') {
      const used = new Set();
      // もう両方にある記録もいっしょに渡す(全部足すときと、重なりの数え方を同じにするため)
      src.history.forEach((r, i) => {
        if (has.has(i)) { choices[`history:${sub.history.length}`] = true; M.groupsOf(r).forEach(g => used.add(g)); } else if (rel.history[i].k !== 'same') return;
        sub.history.push(r);
      });
      sub.groups = src.groups.filter(g => used.has(g.trim()));
    } else if (sec === 'todos') { src.todos.forEach((x, i) => { if (has.has(i)) { choices[`todos:${sub.todos.length}`] = true; sub.todos.push(x); } }); } else if (sec === 'books') { src.books.forEach((x, i) => { if (has.has(i)) { choices[`books:${sub.books.length}`] = true; sub.books.push(x); } }); } else if (sec === 'groups') sub.groups = [...has]; else if (sec === 'calendar') has.forEach(d => { sub.memos[d] = src.memos[d]; choices[`memos:${d}`] = true; }); else if (sec === 'cards') {
      const deck = deckOf(src, side), list = deck.cards.filter((_, i) => has.has(i));
      sub.cards.groups.push({ ...deck, cards: list });
      list.forEach((_, i) => { choices[`cards:0:${i}`] = true; });
    } else if (sec === 'music') { const p = listOf(src, side); sub.music.push({ ...p, tracks: p.tracks.filter((_, i) => has.has(i)) }); }
    const res = M.merge(dst, sub, { choices, playlistName: 'Playlist' }), name = { records: 'history', calendar: 'memos' }[sec] || sec, r = res.report[name], content = res.content;
    if (!r.added && !r.changed && !r.decks) { P.notice(t(res.review.some(it => it.kind === 'covered') ? 'nothingCovered' : 'nothingSame')); return; }
    const images = { ...dst.images };
    let more = false;
    res.images.forEach(id => { if (src.images[id] && !images[id]) { images[id] = src.images[id]; more = true; } });
    if (more) content.images = images;
    if (before !== undefined && (sec === 'todos' || sec === 'books')) {
      const list = sec === 'todos' ? sortedTodos(content.todos).map(o => o.x) : content.books, fresh = content[sec].slice(dst[sec].length), rest = list.filter(x => !fresh.includes(x)), n = before === null ? rest.length : rest.findIndex(x => x === dst[sec][before] || (isObj(x) && isObj(dst[sec][before]) && x.id === dst[sec][before].id));
      const next = rest.slice(0, n < 0 ? rest.length : n).concat(fresh, rest.slice(n < 0 ? rest.length : n));
      if (sec === 'books') content.books = next; else content.todos = content.todos.map(x => { const o = next.indexOf(x); return isObj(x) && x.order !== o && o >= 0 ? { ...x, order: o } : x; });
    }
    const cut = res.review.filter(it => it.kind === 'overlap' && it.on).reduce((n, it) => n + it.cut, 0);
    const n = r.added || r.decks || 0, label = n ? (cut >= MIN ? t('addedCut', { n, t: dur(cut) }) : t('addedN', { n })) : t(res.review.some(it => it.kind === 'differ' && it.on) ? 'replacedN' : 'fixedN', { n: r.changed });
    if (sec === 'cards') { const d = deckOf(src, side), i = content.cards.groups.findIndex(g => isObj(g) && ((d.id != null && String(g.id) === String(d.id)) || g.name === d.name)); if (i >= 0) ui.deck[to] = i; }
    // 足したものを、しばらく光らせる
    const keys = sec === 'records' ? [...has].map(i => `s${Date.parse(src.history[i].start)}`) : sec === 'todos' || sec === 'books' || sec === 'cards' ? [] : [...has].map(String);
    ui.flash = { side: to, keys: new Set(keys), fresh: sec === 'todos' ? new Set(content.todos.slice(dst.todos.length).map(x => x.text)) : sec === 'books' ? new Set(content.books.map(x => x && x.name).filter(x => src.books.some((y, i) => has.has(i) && y.name === x))) : sec === 'cards' ? new Set(deckOf(src, side).cards.filter((_, i) => has.has(i)).map(x => x.front)) : new Set() };
    ui.knows = true;
    commit(to, content, label);
  }

  // ── グループ ──
  function groupNames(c) {
    const set = new Set(c.groups.map(g => g.trim()));
    c.history.forEach(r => M.groupsOf(r).forEach(g => set.add(g)));
    return [...set].sort((a, b) => a.localeCompare(b, 'ja'));
  }
  const groupColor = (c, g) => (/^#[0-9a-f]{6}$/i.test(c.colors[g] || '') ? c.colors[g].toLowerCase() : ['#9db4c8', '#a8c9a8', '#d9b4a0', '#b8a8c9', '#d9a8b4', '#a0c9c9', '#cfc39a', '#a8b0d9', '#c9a8a0', '#b9c9a0'][Math.max(0, c.groups.indexOf(g)) % 10]);
  function setGroups(rec, names) {
    const out = { ...rec, group: [...new Set(names)].join(', ') };
    delete out.groups;
    return out;
  }
  // 記録だけのファイルには、グループの一覧を新しく作らない(取り込んだ端末の一覧を、少ないもので置きかえてしまうため)
  function withGroups(side, names) {
    const c = cur(side), raw = files[side].raw, own = c.groups.length || (isObj(raw.settings) && 'custom_groups' in raw.settings), add = names.filter(n => n && !c.groups.includes(n));
    return own && add.length ? c.groups.concat(add) : c.groups;
  }
  function renameGroups(side, from, to, label) {
    const c = cur(side), colors = { ...c.colors }, color = colors[to] || from.map(n => colors[n]).find(Boolean);
    const history = c.history.map(r => { const g = M.groupsOf(r); return g.some(x => from.includes(x)) ? setGroups(r, g.map(x => (from.includes(x) ? to : x)).filter(Boolean)) : r; });
    from.forEach(n => { delete colors[n]; });
    if (to && color) colors[to] = color;
    const listed = c.groups.some(g => from.includes(g.trim())), rest = c.groups.filter(g => !from.includes(g.trim()));
    commit(side, { history, colors, groups: !listed ? withGroups(side, to ? [to] : []) : to && !rest.includes(to) ? rest.concat(to) : rest }, label);
  }

  // ══ 描く ══
  function render() {
    const y = window.scrollY, active = document.activeElement, focus = active && app.contains(active) ? active.dataset.f || active.id : '';
    document.body.classList.toggle('data-open', !!files.a);
    document.body.classList.toggle('data-two', two());
    if (!files.a) { renderStart(); return; }
    if (!two() || wide()) ui.drawer = false;
    const w = two() && wide();
    app.innerHTML = barHtml(w) + `<div class="d-tabs" role="tablist">${SECS.map(([k, ic]) => `<button type="button" class="d-tab${ui.sec === k && ui.mode === 'manual' ? ' active' : ''}" role="tab" aria-selected="${ui.sec === k && ui.mode === 'manual'}" data-act="tab" data-v="${k}" data-f="tab-${k}">${svg(ic)}<span>${esc(t(k))}</span></button>`).join('')}</div>`
      + `<div id="dBody">${bodyHtml(w)}</div>` + (two() && !w ? drawerHtml() : '');
    afterBody();
    renderSel();
    window.scrollTo(0, y);
    if (focus) { const el = app.querySelector(`[data-f="${CSS.escape(focus)}"], #${CSS.escape(focus)}`); if (el) el.focus({ preventScroll: true }); }
  }

  function renderStart() {
    app.innerHTML = `<div class="d-card d-drop" id="dataDrop"><button type="button" class="hero-btn" data-act="pick" data-side="">${esc(t('pick'))}</button><p>${esc(t('dropHint'))}</p><p>${esc(t('privacy'))}</p></div>`
      + `<div class="d-card"><h2>${esc(t('howTitle'))}</h2><ol class="d-steps"><li>${esc(t('how1'))}</li><li>${esc(t('how2'))}</li><li>${esc(t('how3'))}</li></ol></div>`;
    renderSel();
  }

  const state = (s) => (dirty(s) ? (two() ? t('unsaved') : t('changes', { n: at })) : cur(s) !== files[s].base ? t('savedState') : t('noChanges'));
  const iconBtn = (act, ic, label, extra) => `<button type="button" class="d-icon" data-act="${act}" data-f="${act}" aria-label="${esc(label)}" ${extra || ''}>${ic}</button>`;
  const undoBtns = () => iconBtn('undo', ICON.undo, t('undo'), at > 0 ? '' : 'disabled') + iconBtn('redo', ICON.redo, t('redo'), at < steps.length - 1 ? '' : 'disabled');
  const fileHead = (s) => `<button type="button" class="d-file" data-act="fileMenu" data-side="${s}" data-f="file-${s}" aria-haspopup="true" aria-expanded="false" aria-label="${esc(`${files[s].name} ${t('fileMenu')}`)}"><span>${esc(files[s].name)}</span><small>${esc(state(s))}</small></button>`;
  const saveBtn = (s) => `<button type="button" class="d-btn${dirty(s) ? ' main' : ''}" data-act="save" data-side="${s}" data-f="save-${s}">${esc(t('save'))}</button>`;
  const modeSeg = () => P.seg('mode', t('howAdd'), ui.mode, [['manual', t('manual')], ['all', t('all')]]);
  const diffBtn = () => `<button type="button" class="d-chip" data-act="diff" data-f="diff" aria-pressed="${ui.diff}">${esc(t('onlyDiff'))}</button>`;

  function barHtml(w) {
    if (!two()) return `<div class="d-bar">${fileHead('a')}${undoBtns()}${saveBtn('a')}</div><button type="button" class="d-open2" data-act="pick" data-side="b" data-f="open2">${ICON.plus}<span>${esc(t('open2Long'))}</span></button>`;
    if (w) return `<div class="d-bar two"><div class="d-bar-mid">${undoBtns()}${modeSeg()}${ui.mode === 'manual' ? diffBtn() : ''}${iconBtn('swap', ICON.swap, t('swap'))}</div><div class="d-bar-files"><div class="d-bar-file">${fileHead('a')}${saveBtn('a')}</div><div class="d-bar-file">${fileHead('b')}${saveBtn('b')}</div></div></div>`;
    return `<div class="d-bar">${fileHead('a')}${undoBtns()}${saveBtn('a')}</div><div class="d-mode">${modeSeg()}${iconBtn('swap', ICON.swap, t('swap'))}</div>`;
  }

  function bodyHtml(w) {
    if (two() && ui.mode === 'all') return joinHtml();
    return toolsHtml() + (w ? hintHtml() + twoHtml() : `<div class="d-pane" data-side="a" data-zone="a">${paneHtml('a')}</div>`);
  }

  // 足し方の説明は、1度足すまでのあいだだけ
  const hintHtml = () => (ui.knows ? '' : `<p class="d-hint">${esc(t(ui.sec === 'settings' ? 'setHint' : wide() ? 'dragHint' : 'dragHintTouch'))}</p>`);
  function twoHtml() {
    if (ui.sec === 'records' && (ui.sort === 'new' || ui.sort === 'old')) return alignedHtml();
    if (ui.sec === 'settings') return settingsHtml(true);
    return `<div class="d-two">${['a', 'b'].map(s => `<div class="d-pane" data-side="${s}" data-zone="${s}">${paneHtml(s)}</div>`).join('')}</div>`;
  }

  const paneHtml = (s) => ({ records: recordsHtml, groups: groupsHtml, todos: todosHtml, calendar: calendarHtml, cards: cardsHtml, books: booksHtml, music: musicHtml, settings: () => settingsHtml(false, s) })[ui.sec](s);

  function drawerHtml() {
    return `<button type="button" class="d-edge" data-act="drawer" data-f="edge" data-zone="b" aria-expanded="${ui.drawer}" aria-label="${esc(t(ui.drawer ? 'closeOther' : 'openOther'))}">${ICON.chevL}</button>`
      + `<div class="d-scrim${ui.drawer ? ' show' : ''}" data-act="drawer"></div><aside class="d-drawer${ui.drawer ? ' show' : ''}" aria-label="${esc(files.b.name)}"${ui.drawer ? '' : ' inert'}>`
      + `<div class="d-drawer-head">${fileHead('b')}${saveBtn('b')}${iconBtn('drawer', ICON.chevR, t('closeOther'))}</div><div class="d-drawer-tools">${diffBtn()}</div><div class="d-drawer-body" id="dDrawer">${hintHtml()}<div class="d-pane" data-side="b" data-zone="b">${ui.mode === 'all' ? '' : paneHtml('b')}</div></div></aside>`;
  }

  // 描いたあとに動かすもの(カレンダーなど)
  function afterBody() {
    const dr = $('dDrawer');
    if (dr) { dr.scrollTop = ui.scroll; dr.addEventListener('scroll', () => { ui.scroll = dr.scrollTop; }, { passive: true }); }
    app.querySelectorAll('[data-cal]').forEach(mountMonth);
    app.querySelectorAll('textarea.d-input').forEach(P.grow);
    app.querySelectorAll('.pale-picker[data-theme-custom]').forEach(el => { const [h, s] = el.querySelectorAll('input'); P.setPaleTracks(h, s, Number(h.value), Number(s.value)); });
    if (ui.flash) {
      const f = ui.flash;
      ui.flash = null;
      const first = [...app.querySelectorAll(`[data-side="${f.side}"] [data-key]`)].filter(el => f.keys.has(el.dataset.key) || f.fresh.has(el.dataset.key)).map(el => { el.classList.add('is-new'); return el; })[0];
      if (first) { const r = first.getBoundingClientRect(); if (r.bottom < 80 || r.top > innerHeight - 80) first.scrollIntoView({ block: 'center' }); }
    }
  }

  function renderBody() {
    const y = window.scrollY, box = $('dBody');
    box.innerHTML = bodyHtml(two() && wide());
    const pane = app.querySelector('.d-drawer .d-pane');
    if (pane && ui.mode === 'manual') pane.innerHTML = paneHtml('b');
    afterBody();
    renderSel();
    window.scrollTo(0, y);
  }

  // ── 一覧の部品 ──
  const empty = (k) => `<div class="d-empty">${esc(t(k || 'none'))}</div>`;
  const rowKey = (side, key) => `data-side="${side}" data-key="${esc(key)}"`;
  const picked = (side, id) => ui.sel.side === side && ui.sel.ids.has(id);
  const check = (side, id, label) => `<label class="d-pick"><input type="checkbox" class="d-check" data-pick="${esc(id)}" data-side="${side}"${picked(side, id) ? ' checked' : ''} aria-label="${esc(`${t('pickOne')}: ${label}`)}"></label>`;
  const gripBtn = (side, id) => `<button type="button" class="d-grip" data-handle data-f="grip-${side}-${esc(id)}" aria-label="${esc(t('move'))}">${ICON.grip}</button>`;
  const trashBtn = (side, id, act) => `<button type="button" class="d-mini" data-act="${act}" data-side="${side}" data-id="${esc(id)}" aria-label="${esc(t('del'))}">${ICON.trash}</button>`;
  // もう1つのファイルとのちがい。side が左なら右向き、右なら左向きの矢印
  function linkHtml(side, id, st) {
    if (!two() || !st) return ['', ''];
    const chip = st.k === 'differ' ? t('stDiffer') : st.k === 'overlap' ? t('stOverlap', { t: dur(st.it.cut) }) : st.k === 'covered' ? t('stCovered') : st.k === 'fix' ? t('stFix') : '';
    const arrow = st.k === 'same' ? `<span class="d-both" title="" aria-label="${esc(t('stSame'))}" role="img">${ICON.check}</span>` : st.k === 'covered' || st.k === 'bad' ? '<span class="d-both"></span>'
      : `<button type="button" class="d-send" data-act="send" data-side="${side}" data-id="${esc(id)}" aria-label="${esc(t(side === 'a' ? 'toRight' : 'toLeft'))}">${side === 'a' ? ICON.right : ICON.left}</button>`;
    return [arrow, chip ? `<span class="d-status ${st.k}">${esc(chip)}</span>` : ''];
  }
  // 1行ぶん。o: { key, st, main, right, check, grip, edit, cls, label }
  function row(side, id, o) {
    const [arrow, chip] = linkHtml(side, id, o.st), on = picked(side, id);
    return `<div class="d-row${on ? ' selected' : ''}${o.st && o.st.k === 'same' ? ' same' : ''}${o.cls ? ' ' + o.cls : ''}" data-drag data-id="${esc(id)}" ${rowKey(side, o.key ?? id)}>${side === 'b' ? arrow : ''}${o.lead || ''}`
      + `<button type="button" class="d-row-main" data-act="edit" data-side="${side}" data-id="${esc(id)}" data-f="edit-${side}-${esc(id)}">${o.main}${chip}</button>${o.right || ''}${o.check === false ? '' : check(side, id, o.label || '')}${o.grip ? gripBtn(side, id) : ''}${side === 'a' && wide() ? arrow : ''}</div>`;
  }
  const hideSame = (st) => two() && ui.diff && st && st.k === 'same';
  const addBtn = (side, act, k) => `<button type="button" class="d-btn" data-act="${act}" data-side="${side}">${ICON.plus}<span>${esc(t(k))}</span></button>`;

  // ── 上の道具(探す･しぼる) ──
  function toolsHtml() {
    if (ui.sec !== 'records') return '';
    const cs = ['a', 'b'].map(cur).filter(Boolean), names = [...new Set(cs.flatMap(groupNames))].sort((a, b) => a.localeCompare(b, 'ja'));
    const months = [...new Set(cs.flatMap(c => c.history.map(monthOf)).filter(Boolean))].sort().reverse();
    if (ui.group && ui.group !== '\u0000' && !names.includes(ui.group)) ui.group = '';
    if (ui.month && !months.includes(ui.month)) ui.month = '';
    const again = (k) => (v) => { ui[k] = v; ui.show = SHOW; ui.sel.ids.clear(); renderBody(); };
    return `<div class="d-tools"><div class="d-search"><label>${ICON.search}<input type="text" id="dataQ" data-f="q" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(t('search'))}" aria-label="${esc(t('search'))}" value="${esc(ui.q)}"></label><button type="button" class="d-clear" data-act="clearQ" aria-label="${esc(t('clear'))}"${ui.q ? '' : ' hidden'}>${ICON.cross}</button></div>${two() && wide() ? '' : iconBtn('addRecord', ICON.plus, t('addRecord'), 'data-side="a"')}</div>`
      + `<div class="d-filters">${P.select('fGroup', t('group'), ui.group, [['', t('allGroups')], ...names.map(g => [g, g]), ['\u0000', t('noGroup')]], again('group'))}`
      + `${P.select('fMonth', t('date'), ui.month, [['', t('allMonths')], ...months.map(m => [m, P.monthLabel(Number(m.slice(0, 4)), Number(m.slice(5)) - 1)])], again('month'))}`
      + `${P.select('fSort', t('sort'), ui.sort, [['new', t('sNew')], ['old', t('sOld')], ['long', t('sLong')], ['short', t('sShort')]], again('sort'))}</div>`;
  }

  // ── 記録 ──
  const meta = new WeakMap(); // 記録 → { s, month, hay }(1回だけ計算する)
  function metaOf(r) {
    if (!isObj(r)) return { s: NaN, month: '', hay: '' };
    let m = meta.get(r);
    if (!m) {
      const s = Date.parse(r.start), d = new Date(s), e = Date.parse(r.end), ok = Number.isFinite(s);
      m = { s, day: ok ? dayKey(d) : '', month: ok ? dayKey(d).slice(0, 7) : '', hay: [M.groupsOf(r).join(' '), r.memo || '', ok ? `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${d.getMonth() + 1}/${d.getDate()} ${dayKey(d)} ${clock(s)} ${Number.isFinite(e) ? clock(e) : ''}` : ''].join(' ').toLowerCase() };
      meta.set(r, m);
    }
    return m;
  }
  const monthOf = (r) => metaOf(r).month;

  // しぼって並べた記録 [{ i, r, s, day }]
  function filtered(side) {
    const words = ui.q.trim().toLowerCase().split(/\s+/).filter(Boolean), rel = two() && ui.diff ? relation(side).history : null;
    const list = [];
    cur(side).history.forEach((r, i) => {
      const m = metaOf(r);
      if (ui.month && m.month !== ui.month) return;
      if (ui.group) { const g = M.groupsOf(r); if (ui.group === '\u0000' ? g.length : !g.includes(ui.group)) return; }
      if (words.length && !words.every(w => m.hay.includes(w))) return;
      if (rel && rel[i].k === 'same') return;
      list.push({ i, r, s: m.s, day: m.day });
    });
    const by = { new: (a, b) => b.s - a.s, old: (a, b) => a.s - b.s, long: (a, b) => (b.r.duration || 0) - (a.r.duration || 0), short: (a, b) => (a.r.duration || 0) - (b.r.duration || 0) }[ui.sort];
    return list.sort((a, b) => (Number.isFinite(b.s) - Number.isFinite(a.s)) || by(a, b) || a.i - b.i);
  }

  function recordHtml(side, x, rel, withDay) {
    const { r, i } = x, info = M.readRecord(r), st = rel && rel[i];
    if (!info) return `<div class="d-row bad" ${rowKey(side, `x${i}`)} data-id="${i}"><span class="d-row-main"><span class="d-line">${esc(t('badDate'))}</span></span>${trashBtn(side, i, 'delOne')}</div>`;
    const sameDay = dayKey(new Date(info.s)) === dayKey(new Date(info.e)), groups = M.groupsOf(r), paused = info.pauses ? 0 : Math.max(0, info.e - info.s - info.net);
    const main = `<span class="d-line">${withDay ? `<span class="d-when">${esc(formatDate(new Date(info.s)))}</span>` : ''}<span class="d-time">${clock(info.s)}<i>–</i>${sameDay ? '' : esc(`${new Date(info.e).getMonth() + 1}/${new Date(info.e).getDate()} `)}${clock(info.e)}</span><span class="d-dur">${durHtml(info.d)}</span>${groups.map(g => `<span class="d-badge">${esc(g)}</span>`).join('')}${paused >= MIN ? `<span class="d-pause">${esc(t('pauses'))} ${esc(dur(paused))}</span>` : ''}</span>${r.memo ? `<span class="d-memo">${esc(r.memo)}</span>` : ''}`;
    return row(side, i, { key: `s${info.s}`, st, main, label: `${formatDate(new Date(info.s))} ${clock(info.s)}` });
  }

  const hitLine = (list) => `<span>${esc(t('hit', { n: list.length.toLocaleString(), t: dur(sum(list.map(x => x.r))) }))}</span>`;
  const dayHead = (side, day, list) => {
    if (!day) return `<div class="d-day"><span>${esc(t('badDate'))}</span></div>`;
    const d = parseDay(day), all = list.length && list.every(x => picked(side, x.i));
    return `<div class="d-day"><span>${esc(formatDate(d))}<small>${esc(weekday(d))}</small></span>${list.length ? `<span class="d-day-r"><small>${esc(t('dayTotal', { t: dur(sum(list.map(x => x.r))) }))}</small><label class="d-pick"><input type="checkbox" class="d-check" data-pickday="${day}" data-side="${side}"${all ? ' checked' : ''} aria-label="${esc(`${t('pickDay')}: ${formatDate(d)}`)}"></label></span>` : ''}</div>`;
  };
  const byDays = (list) => { const m = new Map(); list.forEach(x => { if (!m.has(x.day)) m.set(x.day, []); m.get(x.day).push(x); }); return m; };
  const moreBtn = (n) => (n > 0 ? `<button type="button" class="d-btn d-more" data-act="more">${esc(t('more', { n: n.toLocaleString() }))}</button>` : '');

  function recordsHtml(side) {
    const list = filtered(side), rel = two() ? relation(side).history : null, shown = list.slice(0, ui.show);
    if (!list.length) return empty(cur(side).history.length ? 'noHit' : 'none');
    let html = `<div class="d-count">${hitLine(list)}</div>`;
    if (ui.sort === 'new' || ui.sort === 'old') {
      const full = byDays(list);
      byDays(shown).forEach((rows, day) => { html += dayHead(side, day, full.get(day)) + rows.map(x => recordHtml(side, x, rel)).join(''); });
    } else html += shown.map(x => recordHtml(side, x, rel, true)).join('');
    return html + moreBtn(list.length - shown.length);
  }

  // 2つを、同じ日どうしが横に並ぶように置く
  function alignedHtml() {
    const lists = { a: filtered('a'), b: filtered('b') }, days = { a: byDays(lists.a), b: byDays(lists.b) }, rel = { a: relation('a').history, b: relation('b').history };
    const all = [...new Set([...days.a.keys(), ...days.b.keys()])].sort((x, y) => (!x) - (!y) || (ui.sort === 'new' ? (x < y ? 1 : -1) : (x < y ? -1 : 1)));
    const head = `<div class="d-two heads">${['a', 'b'].map(s => `<div class="d-count">${hitLine(lists[s])}${addBtn(s, 'addRecord', 'addRecord')}</div>`).join('')}</div>`;
    let html = '', n = 0, left = 0;
    all.forEach(day => {
      const A = days.a.get(day) || [], B = days.b.get(day) || [];
      if (n >= ui.show) { left += A.length + B.length; return; }
      n += A.length + B.length;
      // 同じ記録(同じ始まり、または重なっているもの)どうしだけを、同じ高さにそろえる。あいだは、それぞれ上からつめる
      const mate = new Map(), byRec = new Map(A.map((x, i) => [x.r, i])), byStart = new Map(A.map((x, i) => [x.s, i]));
      let last = -1;
      B.forEach((x, j) => { const st = rel.b[x.i], i = st.it && byRec.has(st.it.mine) ? byRec.get(st.it.mine) : byStart.get(x.s); if (i > last) { mate.set(j, i); last = i; } });
      const cells = [];
      let ai = 0, bi = 0;
      const push = (i, j) => { if (i > ai || j > bi) cells.push([A.slice(ai, i), B.slice(bi, j)]); ai = i; bi = j; };
      mate.forEach((i, j) => { push(i, j); push(i + 1, j + 1); });
      push(A.length, B.length);
      const cell = (side, list) => `<div class="d-cell" data-side="${side}" data-zone="${side}">${list.map(x => recordHtml(side, x, rel[side])).join('') || '<div class="d-gap"></div>'}</div>`;
      html += `<div class="d-two day"><div class="d-cell" data-side="a" data-zone="a">${dayHead('a', day, A)}</div><div class="d-cell" data-side="b" data-zone="b">${dayHead('b', day, B)}</div>${cells.map(c => cell('a', c[0]) + cell('b', c[1])).join('')}</div>`;
    });
    return `<div class="d-aligned">${head}${html || empty('noHit')}</div>${moreBtn(left)}`;
  }

  // ── グループ ──
  function groupsHtml(side) {
    const c = cur(side), use = new Map(), rel = two() ? relation(side).groups : null;
    c.history.forEach(r => M.groupsOf(r).forEach(g => { const u = use.get(g) || [0, 0]; u[0]++; u[1] += Number(r.duration) || 0; use.set(g, u); }));
    const names = groupNames(c).filter(g => !rel || !hideSame(rel[g]));
    return `<div class="d-pane-tools">${addBtn(side, 'addGroup', 'addGroup')}</div>` + (names.map(g => {
      const u = use.get(g);
      return row(side, g, { st: rel && rel[g], label: g, lead: `<button type="button" class="d-color" style="--c:${groupColor(c, g)}" data-act="color" data-side="${side}" data-id="${esc(g)}" data-f="color-${side}-${esc(g)}" aria-haspopup="true" aria-expanded="false" aria-label="${esc(`${g} ${t('color')}`)}"></button>`, main: `<span class="d-name">${esc(g)}</span><span class="d-sub">${esc(u ? t('groupMeta', { n: u[0], t: dur(u[1]) }) : t('groupNoRec'))}</span>` });
    }).join('') || empty(rel && ui.diff ? 'noHit' : 'none')) + (names.length > 1 ? `<p class="d-hint">${esc(t('groupHint'))}</p>` : '');
  }

  // ── ToDo ──
  const REPEAT = { none: 'rNone', daily: 'rDaily', weekly: 'rWeekly', monthly: 'rMonthly' };
  const repeats = (x) => !!x.repeat && x.repeat !== 'none';
  const sortedTodos = (list) => list.map((x, i) => ({ x, i })).filter(o => isObj(o.x)).sort((a, b) => (Number(a.x.order) || 0) - (Number(b.x.order) || 0) || a.i - b.i);
  const shortDay = (v) => { const d = parseDay(v); return d ? (d.getFullYear() === new Date().getFullYear() ? `${d.getMonth() + 1}/${d.getDate()}` : `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`) : ''; };
  function periodText(p, rep) {
    const s = day10(p.start), e = day10(p.end), out = [];
    if (s && e && s !== e) out.push(`${shortDay(s)} – ${shortDay(e)}`); else if (s) out.push(rep && !e ? t('from', { d: shortDay(s) }) : shortDay(s)); else if (e) out.push(t('until', { d: shortDay(e) }));
    const many = Array.isArray(p.dates) ? p.dates.map(day10).sort() : [];
    if (many.length) out.push(many.slice(0, 3).map(shortDay).join(', ') + (many.length > 3 ? ` +${many.length - 3}` : ''));
    return out.join(', ');
  }
  const scheduleOf = (x) => (isObj(x.repeatSchedule) ? x.repeatSchedule : {});
  function todoInfo(x) {
    const out = [], s = scheduleOf(x), d = periodText(isObj(x.period) ? x.period : {}, repeats(x));
    if (d) out.push(ICON.cal + esc(d));
    if (repeats(x)) out.push(ICON.repeat + esc([t(REPEAT[x.repeat] || 'repeat'), x.repeat === 'weekly' && Array.isArray(s.weekdays) ? [1, 2, 3, 4, 5, 6, 0].filter(n => s.weekdays.includes(n)).map(n => P.weekdays[n]).join('･') : x.repeat === 'monthly' && s.monthDay ? t('dayN', { d: s.monthDay }) : ''].filter(Boolean).join(' ')));
    if (s.time) out.push((x.notify === false ? ICON.clock : ICON.bell) + esc(s.time));
    return out.length ? `<span class="d-info">${out.map(v => `<span>${v}</span>`).join('')}</span>` : '';
  }
  function todosHtml(side) {
    const c = cur(side), rel = two() ? relation(side).todos : null, list = sortedTodos(c.todos).filter(o => !rel || !hideSame(rel[o.i])), todo = list.filter(o => !o.x.completed || repeats(o.x)), done = list.filter(o => o.x.completed && !repeats(o.x));
    const one = ({ x, i }, fin) => row(side, i, { key: x.text, st: rel && rel[i], cls: fin ? 'done' : '', check: false, grip: !fin, label: x.text, lead: `<label class="d-pick lead"><input type="checkbox" class="d-check" data-done="${i}" data-side="${side}"${x.completed ? ' checked' : ''} aria-label="${esc(`${t('done')}: ${x.text}`)}"></label>`, main: `<span class="d-name">${esc(x.text)}<i class="d-dot ${esc(x.priority || 'normal')}" style="--c:${prioColor(c, x.priority)}"></i></span>${todoInfo(x)}`, right: trashBtn(side, i, 'delOne') });
    return `<form class="d-add" data-add="todo" data-side="${side}"><input type="text" class="d-input" maxlength="500" autocomplete="off" enterkeyhint="done" placeholder="${esc(t('todoPh'))}" aria-label="${esc(t('todoPh'))}" data-f="newtodo-${side}"><button type="submit" class="d-btn main">${esc(t('add'))}</button></form>`
      + (todo.map(o => one(o)).join('') || (done.length ? '' : empty(rel && ui.diff ? 'noHit' : 'none')))
      + (done.length ? `<div class="d-day"><span>${esc(t('doneList', { n: done.length }))}</span><button type="button" class="d-text" data-act="clearDone" data-side="${side}">${esc(t('clearDone'))}</button></div>${done.map(o => one(o, true)).join('')}` : '');
  }
  const PRIO = { high: '#e74c3c', normal: '#3498db', low: '#95a5a6' };
  const prioColor = (c, p) => { const o = tryJson(c.settings.todo_priority_colors, {}); return (isObj(o) && /^#[0-9a-f]{6}$/i.test(o[p || 'normal'] || '') && o[p || 'normal']) || PRIO[p || 'normal'] || PRIO.normal; };

  // ── カレンダー ──
  const memoDays = (c) => Object.keys(c.memos).filter(k => typeof c.memos[k] === 'string' && c.memos[k].trim()).sort().reverse();
  function calendarHtml(side) {
    const c = cur(side), rel = two() ? relation(side).memos : null, list = memoDays(c).filter(k => !rel || !hideSame(rel[k]));
    return (two() && (wide() || side === 'b') ? '' : `<div class="d-month" data-cal="${side}"></div>`)
      + `<div class="d-day"><span>${esc(t('memosHead'))}</span>${addBtn(side, 'addMemo', 'addMemo')}</div>`
      + (list.map(k => row(side, k, { st: rel && rel[k], check: false, label: k, main: `<span class="d-line"><span class="d-when">${esc(parseDay(k) ? `${formatDate(parseDay(k))} ${weekday(parseDay(k))}` : k)}</span></span><span class="d-memo big">${esc(c.memos[k])}</span>`, right: trashBtn(side, k, 'delOne') })).join('') || empty(rel && ui.diff ? 'noHit' : 'none'));
  }
  function todoOn(x, d) {
    const key = dayKey(d), p = isObj(x.period) ? x.period : {}, s = day10(p.start), e = day10(p.end), many = Array.isArray(p.dates) ? p.dates.map(day10) : [];
    if (!repeats(x)) return many.includes(key) || (s || e ? key >= (s || e) && key <= (e || s) : false);
    if ((s && key < s) || (e && key > e)) return false;
    const r = scheduleOf(x);
    return x.repeat === 'daily' || (x.repeat === 'weekly' ? (Array.isArray(r.weekdays) ? r.weekdays.includes(d.getDay()) : true) : Number(r.monthDay) === d.getDate());
  }
  function mountMonth(el) {
    const side = el.dataset.cal, c = cur(side), ms = {}, today = dayKey(new Date());
    c.history.forEach(r => { const d = metaOf(r).day; if (d) ms[d] = (ms[d] || 0) + (Number(r.duration) || 0); });
    const plans = c.todos.filter(x => isObj(x) && !repeats(x));
    el.innerHTML = `<div class="date-picker-month-selector"><button type="button" class="calendar-nav-btn" data-m="-1" aria-label="${esc(t('prevDay'))}">${ICON.chevL}</button><div class="date-picker-month-year" aria-live="polite"></div><button type="button" class="calendar-nav-btn" data-m="1" aria-label="${esc(t('nextDay2'))}">${ICON.chevR}</button></div><div class="d-cal-host"></div>`;
    const label = el.querySelector('.date-picker-month-year'), last = Object.keys(ms).sort().pop(), initial = ui.day || (last && last < today ? parseDay(last) : new Date());
    label.textContent = P.monthLabel(initial.getFullYear(), initial.getMonth());
    const sc = P.scroller({
      host: el.querySelector('.d-cal-host'), dayClass: 'calendar-day', headerClass: 'calendar-day-header', visibleRows: 6, initial,
      buildDay: (d) => {
        const k = dayKey(d), n = ms[k] || 0, ev = plans.filter(x => todoOn(x, d)), memo = c.memos[k];
        return { cls: k === today ? ['today'] : [], attrs: ` role="button" aria-label="${esc(formatDate(d))}"${n ? ` style="--cal-intensity:${Math.min(20 + n / 3600000 * 15, 85)}%"` : ''}`, html: `<div class="calendar-day-number">${d.getDate()}</div>${ev.slice(0, 1).map(x => `<span class="d-cal-ev">${esc(x.text)}</span>`).join('')}${memo ? `<span class="d-cal-memo">${esc(memo)}</span>` : ''}` };
      },
      onSelect: (d) => editDay(side, dayKey(d)),
      onMonthChange: (y, m) => { label.textContent = P.monthLabel(y, m); ui.day = new Date(y, m, 1); }
    });
    el.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => sc.stepMonth(Number(b.dataset.m))));
  }

  // ── 暗記カード ──
  const decks = (c) => c.cards.groups.map((g, i) => ({ g, i })).filter(o => isObj(o.g));
  function deckOf(c, side) {
    const l = decks(c), hit = l.find(o => o.i === ui.deck[side]) || l[0];
    if (hit) ui.deck[side] = hit.i;
    return hit ? { ...hit.g, cards: Array.isArray(hit.g.cards) ? hit.g.cards : [] } : null;
  }
  function cardsHtml(side) {
    const c = cur(side), deck = deckOf(c, side), rel = two() && deck ? relation(side).cards[ui.deck[side]] : null;
    if (!deck) return `<div class="d-pane-tools">${addBtn(side, 'addDeck', 'addDeck')}</div>${empty()}`;
    const img = (id) => { const v = typeof id === 'string' && c.images[id]; return typeof v === 'string' && /^data:image\//.test(v) ? `<img class="d-thumb" src="${esc(v)}" alt="">` : ''; };
    const list = deck.cards.map((k, i) => ({ k, i })).filter(o => isObj(o.k) && !(rel && hideSame(rel[o.i])));
    return `<div class="d-pane-tools">${P.select(`deck-${side}`, t('deck'), String(ui.deck[side]), decks(c).map(d => [String(d.i), String(d.g.name || '□'), t('cardsN', { n: (d.g.cards || []).length })]), v => { ui.deck[side] = Number(v); ui.sel.ids.clear(); renderBody(); })}${iconBtn('deckMenu', ICON.more, t('renameDeck'), `data-side="${side}" aria-haspopup="true" aria-expanded="false"`)}${addBtn(side, 'addCard', 'addCard')}</div>`
      + (list.map(({ k, i }) => row(side, i, { key: k.front || String(i), st: rel && rel[i], label: k.front || '', main: `<span class="d-name">${esc(k.type === 'math' || k.formula ? t('formula') : k.front || '□')}</span><span class="d-sub">${esc([k.back, (k.frontImage || k.backImage) && !img(k.frontImage) ? t('image') : ''].filter(Boolean).join(' ・ '))}</span>${img(k.frontImage)}` })).join('') || empty(rel && ui.diff ? 'noHit' : 'none'));
  }

  // ── 教材 ──
  const UNITS = ['page', 'problem', 'chapter', 'word'], unitOf = (b) => t('u_' + (UNITS.includes(b.unit) ? b.unit : 'page'));
  function booksHtml(side) {
    const c = cur(side), rel = two() ? relation(side).books : null;
    return `<div class="d-pane-tools">${addBtn(side, 'addBook', 'addBook')}</div>` + (c.books.map((b, i) => {
      if (!isObj(b) || (rel && hideSame(rel[i]))) return '';
      const n = Number(b.done) || 0, all = Number(b.total) || 0;
      return row(side, i, { key: b.name, st: rel && rel[i], check: false, grip: c.books.length > 1, label: b.name, main: `<span class="d-name">${esc(b.name)}</span><span class="d-sub">${esc(`${n} / ${all} ${unitOf(b)}${b.deadline ? ` ・ ${t('deadline')} ${shortDay(b.deadline)}` : ''}`)}</span><span class="d-prog"><i style="width:${all ? Math.min(100, n / all * 100) : 0}%"></i></span>`, right: trashBtn(side, i, 'delOne') });
    }).join('') || empty(rel && ui.diff ? 'noHit' : 'none'));
  }

  // ── 音楽 ──
  function listOf(c, side) {
    const l = c.music.map((p, i) => ({ p, i })).filter(o => isObj(o.p)), hit = l.find(o => o.i === ui.list[side]) || l[0];
    if (hit) ui.list[side] = hit.i;
    return hit ? { ...hit.p, tracks: Array.isArray(hit.p.tracks) ? hit.p.tracks : [] } : null;
  }
  function musicHtml(side) {
    const c = cur(side), p = listOf(c, side), rel = two() && p ? relation(side).music[ui.list[side]] : null, note = `<p class="d-hint">${esc(t('musicNote'))}</p>`;
    if (!p) return `<div class="d-pane-tools">${addBtn(side, 'addList', 'addList')}</div>${empty()}`;
    return `<div class="d-pane-tools">${P.select(`list-${side}`, t('playlist'), String(ui.list[side]), c.music.map((x, i) => [String(i), String((x && x.name) || t('playlist')), t('tracksN', { n: ((x && x.tracks) || []).length })]), v => { ui.list[side] = Number(v); renderBody(); })}${iconBtn('listMenu', ICON.more, t('renameList'), `data-side="${side}" aria-haspopup="true" aria-expanded="false"`)}${addBtn(side, 'addTrack', 'addTrack')}</div>`
      + (p.tracks.map((x, i) => (!isObj(x) || (rel && hideSame(rel[i])) ? '' : row(side, i, { st: rel && rel[i], check: false, grip: p.tracks.length > 1, label: x.title, main: `<span class="d-name">${esc(x.title || x.youtubeId || '')}</span>`, right: trashBtn(side, i, 'delOne') }))).join('') || empty(rel && ui.diff ? 'noHit' : 'none')) + note;
  }

  // ══ 設定 ══
  const GOAL_KEYS = ['goal_enabled', 'goal_minutes', 'exam_enabled', 'exam_date', 'exam_name', 'goal_board_week', 'goal_board_month'];
  const WITH = { theme: ['theme', 'theme_custom', 'last_valid_theme'], menu_position: ['menu_mode', 'menu_fixed'], menu_order: ['menu_order', 'menu_visibility', 'menu_break_enabled'] };
  const HIDDEN = new Set([...Object.values(WITH).flat(), 'calendar_events']);
  const getSet = (c, k) => { const v = GOAL_KEYS.includes(k) ? c.goals[k] : c.settings[k]; return v === undefined || v === null ? undefined : typeof v === 'string' ? v : JSON.stringify(v); };
  function setSet(side, change, k) {
    const c = cur(side), goals = { ...c.goals }, settings = { ...c.settings };
    Object.keys(change).forEach(x => { const o = GOAL_KEYS.includes(x) ? goals : settings; if (change[x] === null) delete o[x]; else o[x] = change[x]; });
    const it = CAT.items[k];
    commit(side, { goals, settings }, t('lSetting', { k: it ? it.l[LI] : k }));
  }
  const MENU = ['timer', 'stats', 'list', 'music', 'todo', 'calendar'], BREAK = '__menu_break__';
  function menuState(c) {
    const saved = tryJson(getSet(c, 'menu_order'), null), order = [];
    (Array.isArray(saved) && saved.length ? saved : MENU).forEach(k => { if (k === BREAK) { if (order.length && order[order.length - 1] !== BREAK) order.push(k); } else if (MENU.includes(k) && !order.includes(k)) order.push(k); });
    MENU.forEach(k => { if (!order.includes(k)) order.push(k); });
    const v = tryJson(getSet(c, 'menu_visibility'), null), feat = (k) => getSet(c, `feature_${k}`) === 'true', vis = {};
    MENU.forEach(k => { vis[k] = k === 'calendar' ? !!(v && v.calendar) : k === 'music' || k === 'todo' ? feat(k) && (v ? !!v[k] : true) : !v || v[k] !== false; });
    return { order, vis };
  }
  const boardText = (v) => { const o = tryJson(v, null); return isObj(o) ? String(o.text || '') : ''; };
  // 見くらべ用の値(保存されていないものは、はじめの値)
  function valueOf(c, k) {
    if (k === 'menu_position') return getSet(c, 'menu_mode') === 'bottom' ? 'bottom' : getSet(c, 'menu_fixed') === 'true' ? 'fixed' : 'normal';
    if (k === 'menu_order') return JSON.stringify(menuState(c));
    if (k === 'theme') { const v = getSet(c, 'theme') || 'blue'; return v === 'custom' ? `custom:${getSet(c, 'theme_custom') || '210,50'}` : v; }
    const it = CAT.items[k], v = getSet(c, k);
    if (it && it.t === 'board') return boardText(v);
    if (it && it.t === 'toggle') return v === undefined || v === '' ? String(it.d) : String(v === 'true');
    return v === undefined || (v === '' && it && it.t !== 'select') ? String(it ? it.d : '') : v;
  }
  function control(side, k) {
    const it = CAT.items[k], c = cur(side), v = valueOf(c, k), name = it.l[LI], at0 = `data-side="${side}" data-k="${k}"`, f = `data-f="set-${side}-${k}"`;
    if (it.t === 'toggle') return `<button type="button" role="switch" class="d-switch${v === 'true' ? ' active' : ''}" aria-checked="${v === 'true'}" aria-label="${esc(name)}" data-act="setToggle" ${at0} ${f}><i></i></button>`;
    if (it.t === 'seg') return P.seg(`set|${side}|${k}`, name, v, it.o.map(o => [o[0], o[1 + LI]]));
    if (it.t === 'select') return P.select(`set-${side}-${k}`, name, v, it.o.map(o => [o[0], o[1 + LI]]), x => setSet(side, { [k]: x }, k));
    if (it.t === 'num') return `<div class="d-stepper"><button type="button" data-act="setStep" data-n="-1" ${at0} data-f="m-${side}-${k}" aria-label="${esc(name)} −">−</button><label><input type="text" inputmode="numeric" maxlength="4" value="${esc(v)}" data-num ${at0} aria-label="${esc(name)}"><span>${esc(it.u[LI])}</span></label><button type="button" data-act="setStep" data-n="1" ${at0} data-f="p-${side}-${k}" aria-label="${esc(name)} ＋">＋</button></div>`;
    if (it.t === 'text' || it.t === 'board') return `<input type="text" class="d-input" maxlength="${it.max}" value="${esc(v)}" data-text ${at0} ${f} aria-label="${esc(name)}">`;
    if (it.t === 'area') return `<textarea class="d-input code" maxlength="${it.max}" spellcheck="false" data-text ${at0} ${f} aria-label="${esc(name)}">${esc(v)}</textarea>`;
    if (it.t === 'date') return `<button type="button" class="d-btn" data-act="setDate" ${at0} ${f}>${esc(parseDay(v) ? formatDate(parseDay(v)) : t('noDeadline'))}</button>`;
    if (it.t === 'presets') { const l = v.split(','); return `<div class="d-presets">${[0, 1, 2, 3].map(i => `<input type="text" class="d-input" inputmode="numeric" maxlength="3" value="${esc((l[i] || '').trim())}" data-preset ${at0} aria-label="${esc(`${name} ${i + 1}`)}">`).join('')}</div>`; }
    if (it.t === 'theme') {
      const now = getSet(c, 'theme') || 'blue', [h, s] = (getSet(c, 'theme_custom') || '210,50').split(',').map(Number), col = { blue: ['#9db4c8', '#8ba4b8', '#7a95ab'], green: ['#a8c9a8', '#96b996', '#88ab88'], purple: ['#b8a8c9', '#a896b9', '#9a88ab'], orange: ['#d9b4a0', '#c9a490', '#b99480'], pink: ['#d9a8b4', '#c996a4', '#b98896'], teal: ['#a0c9c9', '#90b9b9', '#80abab'], white: ['#ededed', '#dadada', '#101010'], custom: [P.paleHex(h || 0, s || 0), P.paleHex(h || 0, Math.min(100, (s || 0) + 15)), P.paleHex(h || 0, Math.min(100, (s || 0) + 30))] };
      return `<div class="d-themes" role="radiogroup" aria-label="${esc(name)}">${Object.keys(col).map(x => `<button type="button" role="radio" aria-checked="${x === now}" class="d-theme${x === now ? ' active' : ''}" data-act="setTheme" data-v="${x}" data-side="${side}" data-f="th-${side}-${x}"><span>${col[x].map(y => `<i style="background:${y}"></i>`).join('')}</span>${esc(t('theme_' + x))}</button>`).join('')}</div>`
        + (now === 'custom' ? `<div class="pale-picker" data-theme-custom data-side="${side}"><input type="range" class="pale-range" min="0" max="359" value="${h || 0}" aria-label="${esc(t('color'))}"><input type="range" class="pale-range" min="0" max="100" value="${s || 0}" aria-label="${esc(t('color'))}"></div>` : '');
    }
    if (it.t === 'prio') return `<div class="d-prios">${['high', 'normal', 'low'].map(p => `<span><button type="button" class="d-color" style="--c:${prioColor(c, p)}" data-act="setPrio" data-v="${p}" data-side="${side}" data-f="pr-${side}-${p}" aria-haspopup="true" aria-expanded="false" aria-label="${esc(`${t('priority')} ${t({ high: 'pHigh', normal: 'pNormal', low: 'pLow' }[p])}`)}"></button>${esc(t({ high: 'pHigh', normal: 'pNormal', low: 'pLow' }[p]))}</span>`).join('')}${getSet(c, k) ? `<button type="button" class="d-text" data-act="setReset" ${at0}>${esc(t('priorityReset'))}</button>` : ''}</div>`;
    if (it.t === 'menu') {
      const m = menuState(c);
      return `<div class="d-menu-list">${m.order.map((x, i) => `<div class="d-menu-row${x === BREAK ? ' break' : ''}" data-drag="menu" data-id="${i}" ${rowKey(side, `m${i}`)}>${gripBtn(side, `m${i}`)}<span>${esc(x === BREAK ? t('lineBreak') : t('mn_' + x))}</span>${x === BREAK ? `<button type="button" class="d-mini" data-act="menuBreakDel" data-side="${side}" data-id="${i}" aria-label="${esc(t('del'))}">${ICON.trash}</button>` : `<button type="button" role="switch" class="d-switch${m.vis[x] ? ' active' : ''}" aria-checked="${m.vis[x]}" data-act="menuVis" data-v="${x}" data-side="${side}" data-f="mv-${side}-${x}" aria-label="${esc(`${t('mn_' + x)}: ${t('showIt')}`)}"><i></i></button>`}</div>`).join('')}<button type="button" class="d-text" data-act="menuBreak" data-side="${side}">${esc(t('addBreak'))}</button></div>`;
    }
    return '';
  }
  const BLOCK = ['seg', 'select', 'text', 'board', 'area', 'theme', 'prio', 'menu', 'presets'];
  const setRow = (side, k) => `<div class="d-set${BLOCK.includes(CAT.items[k].t) ? ' block' : ''}"><span>${esc(CAT.items[k].l[LI])}</span>${control(side, k)}</div>`;
  const restKeys = (c) => Object.keys(c.settings).filter(k => !CAT.items[k] && !HIDDEN.has(k)).sort();
  const copyBtn = (side, k) => `<button type="button" class="d-send" data-act="send" data-side="${side}" data-id="${esc(k)}" aria-label="${esc(`${t('copySetting')}: ${CAT.items[k] ? CAT.items[k].l[LI] : k}`)}">${side === 'a' ? ICON.right : ICON.left}</button>`;
  function settingsHtml(both, side) {
    const tab = CAT.tabs.find(x => x.key === ui.set) || CAT.tabs[0], differ = (k) => two() && valueOf(cur('a'), k) !== valueOf(cur('b'), k), sides = both ? ['a', 'b'] : [side];
    let html = `<div class="d-subtabs" role="tablist">${CAT.tabs.map(x => { const n = two() ? x.groups.flatMap(g => g.keys).filter(differ).length : 0; return `<button type="button" role="tab" class="d-chip" aria-selected="${x === tab}" aria-pressed="${x === tab}" data-act="setTab" data-v="${x.key}" data-f="st-${sides[0]}-${x.key}">${esc(x.l[LI])}${n ? `<b>${n}</b>` : ''}</button>`; }).join('')}</div>`;
    tab.groups.forEach(g => {
      const keys = g.keys.filter(k => !(two() && ui.diff && !differ(k)));
      if (!keys.length) return;
      html += `<div class="d-setcard"><h3>${esc(g.l[LI])}</h3>` + keys.map(k => {
        const d = differ(k);
        if (both) return `<div class="d-set2${d ? ' differ' : ''}">${setRow('a', k)}<div class="d-set-mid">${d ? copyBtn('a', k) + copyBtn('b', k) : `<span class="d-both" role="img" aria-label="${esc(t('stSame'))}">${ICON.check}</span>`}</div>${setRow('b', k)}</div>`;
        return two() && side === 'b' ? `<div class="d-set1${d ? ' differ' : ''}">${d ? copyBtn('b', k) : `<span class="d-both" role="img" aria-label="${esc(t('stSame'))}">${ICON.check}</span>`}${setRow('b', k)}</div>` : setRow(side, k);
      }).join('') + (g.keys.includes('bg_enabled') ? `<p class="d-hint">${esc(t('noImage'))}</p>` : '') + '</div>';
    });
    if (tab.key === 'other') {
      const names = [...new Set(sides.flatMap(s => restKeys(cur(s))))].sort().filter(k => !(two() && ui.diff && !differ(k)));
      html += `<div class="d-setcard"><h3>${esc(t('rest'))}</h3><p class="d-hint">${esc(t('restNote'))}</p>` + names.map(k => {
        const cell = (s) => { const v = getSet(cur(s), k); return `<button type="button" class="d-rest" data-act="editKey" data-side="${s}" data-id="${esc(k)}" data-f="rest-${s}-${esc(k)}"><b>${esc(k)}</b><span>${esc(v === undefined ? t('empty') : v.slice(0, 120))}</span></button>`; }, d = differ(k);
        if (both) return `<div class="d-set2${d ? ' differ' : ''}">${cell('a')}<div class="d-set-mid">${d ? copyBtn('a', k) + copyBtn('b', k) : `<span class="d-both">${ICON.check}</span>`}</div>${cell('b')}</div>`;
        return two() && side === 'b' ? `<div class="d-set1${d ? ' differ' : ''}">${d ? copyBtn('b', k) : `<span class="d-both">${ICON.check}</span>`}${cell('b')}</div>` : cell(side);
      }).join('') + `<div class="d-pane-tools">${sides.map(s => addBtn(s, 'addKey', 'addKey')).join('')}</div></div>`;
    }
    return `<div class="d-settings">${html}</div>`;
  }
  function copySettings(side, ids) {
    const from = cur(side), change = {};
    ids.forEach(k => (WITH[k] || [k]).forEach(x => { const v = getSet(from, x); change[x] = v === undefined ? null : v; }));
    const to = other(side), c = cur(to), goals = { ...c.goals }, settings = { ...c.settings };
    Object.keys(change).forEach(x => { const o = GOAL_KEYS.includes(x) ? goals : settings; if (change[x] === null) delete o[x]; else o[x] = change[x]; });
    // はじめの値のままの項目は、保存されていないことがある。そのときは、はじめの値を書いてうつす
    ids.forEach(k => { const it = CAT.items[k]; if (it && !WITH[k] && change[k] === null && it.d !== '' && it.t !== 'board') (GOAL_KEYS.includes(k) ? goals : settings)[k] = String(it.d); });
    commit(to, { goals, settings }, t('lSettingCopy'));
  }

  // ══ 全部足す(b → a) ══
  const joinRes = () => M.merge(cur('a'), cur('b'), { choices: ui.choices, include: ui.include, playlistName: 'Playlist' });
  function itemText(it, v) {
    if (it.section === 'history') { const r = M.readRecord(v); return r ? `${formatDate(new Date(r.s))} ${clock(r.s)}–${clock(r.e)} ${M.groupsOf(v).join(', ') || t('noGroup')} (${dur(r.d)})${v.memo ? ' ' + v.memo : ''}` : '?'; }
    if (it.section === 'todos') return [v.text, periodText(isObj(v.period) ? v.period : {}, repeats(v))].filter(Boolean).join(' ');
    if (it.section === 'memos') return `${it.day} ${v}`;
    if (it.section === 'cards') return v.card ? `${v.deck}: ${v.card.front || '□'} / ${v.card.back || ''}` : v.deck;
    if (it.section === 'books') return `${v.name} ${Number(v.done) || 0}/${Number(v.total) || 0}`;
    return String(v);
  }
  function joinHtml() {
    const res = joinRes(), names = { a: files.a.name, b: files.b.name };
    let n = 0, any = 0;
    const rows = M.SECTIONS.map(k => {
      const r = res.report[k], on = ui.include[k] !== false, some = r.added + r.changed + (r.decks || 0);
      any += some;
      if (on) n += some;
      if (!some && !r.same) return '';
      return `<label class="d-join-row${on ? '' : ' off'}">${some ? `<input type="checkbox" class="d-check" data-include="${k}"${on ? ' checked' : ''}>` : `<span class="d-both">${ICON.check}</span>`}<span>${esc(t('n_' + k))}</span><small>${esc([r.added || r.decks ? t('plus', { n: r.added || r.decks }) : '', r.changed ? t('fix', { n: r.changed }) : '', r.same ? t('have', { n: r.same }) : ''].filter(Boolean).join(' ・ '))}</small></label>`;
    }).join('');
    const diff = res.totalAfter - res.totalBefore;
    let html = `<div class="d-card d-join"><h2>${esc(t('joinTitle', names))}</h2><p>${esc(t('joinDesc', names))}</p><div class="d-total"><span>${esc(t('sTime'))}</span><span>${esc(dur(res.totalBefore))} → ${esc(dur(res.totalAfter))}${diff >= MIN ? ` (+${esc(dur(diff))})` : ''}</span></div>${rows}`;
    ['overlap', 'differ', 'covered'].forEach(kind => {
      const items = res.review.filter(it => it.kind === kind);
      if (!items.length) return;
      const open = ui.open.has(kind), box = (attr, on, body) => (kind === 'covered' ? `<div class="d-rv"><span>${body}</span></div>` : `<label class="d-rv"><input type="checkbox" class="d-check" ${attr}${on ? ' checked' : ''}><span>${body}</span></label>`);
      html += `<div class="d-review"><button type="button" class="d-review-head" data-act="review" data-v="${kind}" data-f="rv-${kind}" aria-expanded="${open}"><span>${esc(t('rv_' + kind, { n: items.length }))}</span></button>${open ? `<div><p>${esc(t('rv_' + kind + 'Note', names))}</p>`
        + (kind !== 'covered' && items.length > 1 ? box(`data-joinall="${kind}"`, items.every(it => it.on), esc(t('allOf'))) : '')
        + items.slice(0, 200).map(it => box(`data-join="${esc(it.key)}"`, it.on, esc(itemText(it, it.theirs)) + (kind === 'overlap' ? `<em>${esc(t('part', { t: dur(it.left + it.cut), u: dur(it.left) }))}</em>` : '') + (it.mine ? `<em>${esc(t('nowIs', { x: itemText(it, it.mine) }))}</em>` : ''))).join('') + '</div>' : ''}</div>`;
    });
    if (res.unreadable) html += `<p>${esc(t('unreadable', { n: res.unreadable }))}</p>`;
    if (!n) html += `<p class="d-join-none">${esc(t(any ? 'joinNone' : 'joinNothing'))}</p>`;
    return html + `<button type="button" class="d-btn main d-join-go" data-act="joinGo"${n ? '' : ' disabled'}>${esc(t('joinGo'))}</button><p class="d-note">${esc(t('jSettings'))}</p></div>`;
  }
  function joinGo() {
    const res = joinRes(), images = { ...cur('a').images }, from = cur('b').images;
    let more = false;
    res.images.forEach(id => { if (from[id] && !images[id]) { images[id] = from[id]; more = true; } });
    ui.mode = 'manual';
    ui.choices = {};
    ui.include = {};
    commit('a', { ...res.content, images: more ? images : cur('a').images }, t('lJoin'));
    window.scrollTo(0, 0);
  }

  // ══ 直す小窓 ══
  const block = (label, body) => `<div class="d-block">${label ? `<span class="d-label">${esc(label)}</span>` : ''}${body}</div>`;
  const input = (name, value, o) => `<input type="text" class="d-input" name="${name}" value="${esc(value ?? '')}" maxlength="${(o && o.max) || 60}" autocomplete="off" placeholder="${esc((o && o.ph) || '')}" aria-label="${esc((o && o.label) || '')}"${o && o.num ? ' inputmode="numeric" data-digits' : ''}${o && o.focus ? ' data-focus' : ''}>`;
  const area = (name, value, o) => `<textarea class="d-input" name="${name}" rows="${(o && o.rows) || 2}" maxlength="${(o && o.max) || 200}" placeholder="${esc((o && o.ph) || '')}" aria-label="${esc((o && o.label) || '')}"${o && o.focus ? ' data-focus' : ''}>${esc(value ?? '')}</textarea>`;
  const val = (d, name) => d.q(`[name="${name}"]`).value.trim();
  const delLink = (label, run) => ({ label, danger: true, run: (d) => { d.close(); run(); } });

  // ── 記録(本体の「記録を編集」と同じ: 日付・始め〜終わり・一時停止・グループ・メモ) ──
  function editRecord(side, index, onDay) {
    const c = cur(side), orig = index >= 0 ? c.history[index] : null, r = orig ? M.readRecord(orig) : null;
    let s0, e0;
    if (r) { s0 = r.s; e0 = r.e > r.s ? r.e : r.s + Math.max(MIN, r.d); } else {
      e0 = Date.now() - Date.now() % MIN;
      s0 = e0 - 60 * MIN;
      if (onDay) { const d = parseDay(onDay); s0 = d.getTime() + 19 * 3600000; e0 = s0 + 3600000; }
    }
    const st = { date: dayKey(new Date(s0)), groups: new Set(r ? M.groupsOf(orig) : ui.group && ui.group !== '\u0000' ? [ui.group] : []), pauses: [], sel: -1, touched: false, slack: 0 };
    if (r && Array.isArray(orig.pauses)) st.pauses = orig.pauses.map(p => [Math.max(r.s, Date.parse(p && p.start)), Math.min(r.e, Date.parse(p && p.end))]).filter(p => p[1] > p[0]).sort((x, y) => x[0] - y[0]).map(p => ({ at: p[0], len: p[1] - p[0] }));
    if (r) st.slack = Math.max(0, e0 - s0 - r.d - st.pauses.reduce((n, p) => n + p.len, 0)); // フォーカスの休憩など、一時停止に残っていない分
    // ドラムの時刻を、from から24時間のうちの時刻に直す(日付をまたいでもよい)
    const fromDrum = (el, from) => { const base = from - from % MIN, b = new Date(base), n = b.getHours() * 60 + b.getMinutes(); return base + (((P.drumMinutes(P.getDrum(el)) - n) % P.dayMinutes + P.dayMinutes) % P.dayMinutes) * MIN; };
    const times = (d) => {
      const day = parseDay(st.date), m = P.drumMinutes(P.getDrum(d.q('#rStart')));
      let s = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(m / 60), m % 60).getTime();
      if (r && r.s - r.s % MIN === s) s = r.s; // 触っていない時刻は、秒まで元のまま
      let e = fromDrum(d.q('#rEnd'), s);
      if (r && e0 - e0 % MIN === e) e = e0;
      return { s, e };
    };
    const read = (d) => {
      const { s, e } = times(d), total = e - s, same = r && s === r.s && e === r.e && !st.touched;
      if (same) return { s, e, d: r.d, paused: st.pauses.reduce((n, p) => n + p.len, 0), same };
      if (total < MIN) return { s, e, err: t('errZero') };
      const list = st.pauses.slice().sort((x, y) => x.at - y.at), paused = list.reduce((n, p) => n + p.len, 0);
      let prev = s;
      for (const p of list) {
        if (p.len < MIN && st.touched) return { s, e, err: t('errPauseZero') };
        if (p.at <= s || p.at + p.len >= e) return { s, e, err: t('errPauseRange') };
        if (p.at < prev) return { s, e, err: t('errPauseOverlap') };
        prev = p.at + p.len;
      }
      let n = total - paused - st.slack;
      if (n < MIN) n = total - paused;
      if (n < MIN) return { s, e, err: t('errZero') };
      if (e > Date.now() + MIN) return { s, e, err: t('errFuture') };
      return { s, e, d: n, paused, list };
    };
    const refresh = (d) => {
      const x = read(d);
      d.q('[data-date]').textContent = `${formatDate(parseDay(st.date))} ${weekday(parseDay(st.date))}`;
      let line = x.d === undefined ? '' : t('sum', { t: dur(x.d) }) + (x.paused >= MIN ? t('sumPause', { t: dur(x.paused) }) : '');
      if (dayKey(new Date(x.s)) !== dayKey(new Date(x.e))) line += `${line ? '\n' : ''}${t('nextDay', { e: `${formatDate(new Date(x.e))} ${clock(x.e)}` })}`;
      const hit = c.history.find((h, i) => { if (i === index) return false; const m = metaOf(h); return m.s < x.e && Date.parse(h && h.end) > x.s + 1000; });
      if (hit) line += `${line ? '\n' : ''}${t('clash', { t: `${clock(metaOf(hit).s)}–${clock(Date.parse(hit.end))}` })}`;
      d.q('.d-sum').textContent = line;
      d.error(x.err);
      d.setOk(!x.err);
    };
    const drawPauses = (d) => {
      const order = st.pauses.map((p, i) => i).sort((x, y) => st.pauses[x].at - st.pauses[y].at);
      d.q('.manual-pause-list').innerHTML = order.map(i => `<span class="manual-pause-chip" aria-current="${i === st.sel}"><button type="button" class="manual-pause-pick" data-p="${i}" aria-expanded="${i === st.sel}">${clock(st.pauses[i].at)} – ${clock(st.pauses[i].at + st.pauses[i].len)}</button><button type="button" class="manual-pause-del" data-pd="${i}" aria-label="${esc(t('pauseDel'))}">${ICON.cross}</button></span>`).join('') + `<button type="button" class="manual-pause-add" data-pa>${esc(t('pauseAdd'))}</button>`;
      const p = st.pauses[st.sel], ed = d.q('.manual-pause-editor');
      ed.hidden = !p;
      if (p) { P.setDrum(d.q('#pStart'), clock(p.at)); P.setDrum(d.q('#pEnd'), clock(p.at + p.len)); }
    };
    P.dialog(t(orig ? 'editRecord' : 'newRecord'),
      '<button type="button" class="d-date" data-date></button>'
      + block(t('time'), `<div class="manual-range">${P.drum('rStart', clock(s0), t('start'))}<span class="manual-range-sep" aria-hidden="true">〜</span>${P.drum('rEnd', clock(e0), t('end'))}</div><div class="d-sum" aria-live="polite"></div>`)
      + block(t('pauses'), `<div class="manual-pause-list"></div><div class="manual-pause-editor" hidden><div class="manual-range">${P.drum('pStart', '0:00', t('pStart'))}<span class="manual-range-sep" aria-hidden="true">〜</span>${P.drum('pEnd', '0:00', t('pEnd'))}</div></div>`)
      + block(t('group'), P.groupButton()) + block(t('memo'), area('memo', orig && orig.memo, { ph: t('memoPh'), label: t('memo') })), {
        ok: t(orig ? 'ok' : 'add'), extra: orig ? [delLink(t('delRecord'), () => removeRecords(side, [index]))] : [],
        onOk: (d) => {
          const x = read(d);
          if (x.err) return x.err;
          const names = [...st.groups], rec = setGroups({ ...(orig || {}) }, names), memo = val(d, 'memo').slice(0, 200);
          if (!x.same) Object.assign(rec, { start: iso(x.s), end: iso(x.e), duration: x.d, pauses: x.list.map(p => ({ start: iso(p.at), end: iso(p.at + p.len) })) });
          if (memo) rec.memo = memo; else delete rec.memo;
          if (orig && x.same && M.canon(rec) === M.canon(setGroups(orig, M.groupsOf(orig)))) return ''; // 何も変えていない
          const history = c.history.filter((_, i) => i !== index);
          let n = history.findIndex(h => Date.parse(h && h.start) <= x.s);
          if (n < 0) n = history.length;
          history.splice(n, 0, rec);
          ui.flash = { side, keys: new Set([`s${x.s}`]), fresh: new Set() };
          commit(side, { history, groups: withGroups(side, names) }, t(orig ? 'lRecordEdit' : 'lRecordAdd'));
          return '';
        },
        ready: (d) => {
          P.mountDrums(d.box);
          P.bindGroupButton(d.q('[data-groups]'), groupNames(c), st.groups, d.touch);
          drawPauses(d);
          refresh(d);
          d.q('[data-date]').addEventListener('click', () => P.pickDate(st.date, (key) => {
            const days = Math.round((parseDay(key) - parseDay(st.date)) / DAYMS);
            st.pauses.forEach(p => { const x = new Date(p.at); x.setDate(x.getDate() + days); p.at = x.getTime(); });
            if (days && st.pauses.length) st.touched = true;
            st.date = key;
            d.touch();
            drawPauses(d);
            refresh(d);
          }));
          d.box.addEventListener('timedrumchange', (e) => {
            const p = st.pauses[st.sel];
            if (p && (e.target.id === 'pStart' || e.target.id === 'pEnd')) {
              p.at = fromDrum(d.q('#pStart'), times(d).s);
              p.len = fromDrum(d.q('#pEnd'), p.at) - p.at;
              st.touched = true;
              const chip = d.q(`[data-p="${st.sel}"]`);
              if (chip) chip.textContent = `${clock(p.at)} – ${clock(p.at + p.len)}`;
            }
            refresh(d);
          });
          d.box.addEventListener('click', (e) => {
            const pick = e.target.closest('[data-p]'), del = e.target.closest('[data-pd]'), add = e.target.closest('[data-pa]');
            if (pick) st.sel = st.sel === Number(pick.dataset.p) ? -1 : Number(pick.dataset.p); else if (del) { st.pauses.splice(Number(del.dataset.pd), 1); st.sel = -1; st.touched = true; } else if (add) {
              const { s, e: end } = times(d), from = st.pauses.reduce((n, p) => Math.max(n, p.at + p.len), s), room = end - from, len = Math.max(MIN, Math.min(10 * MIN, Math.floor(room / 3 / MIN) * MIN));
              st.pauses.push({ at: Math.ceil((from + (room - len) / 2) / MIN) * MIN, len });
              st.sel = st.pauses.length - 1;
              st.touched = true;
            } else return;
            d.touch();
            drawPauses(d);
            refresh(d);
          });
        }
      });
  }
  function removeRecords(side, list) {
    const gone = new Set(list);
    commit(side, { history: cur(side).history.filter((_, i) => !gone.has(i)) }, t('lDel', { n: gone.size }));
  }
  function groupsFor(side, ids) {
    const c = cur(side), set = new Set(ids), lists = [...set].map(i => M.groupsOf(c.history[i])), chosen = new Set(lists.length ? lists[0].filter(g => lists.every(l => l.includes(g))) : []);
    P.dialog(t('lGroupSet', { n: set.size }).replace(/を変えました$/, ''), '<div class="d-groups inline"></div>', {
      cls: 'small', ready: (d) => P.groupList(d.q('.d-groups'), groupNames(c), chosen, d.touch),
      onOk: () => { const names = [...chosen]; commit(side, { history: c.history.map((r, i) => (set.has(i) && isObj(r) ? setGroups(r, names) : r)), groups: withGroups(side, names) }, t('lGroupSet', { n: set.size })); }
    });
  }

  // ── グループ ──
  function editGroup(side, old) {
    P.dialog(t('renameGroup'), input('name', old, { label: t('name'), focus: true }) + `<p class="d-note">${esc(t('joinNote'))}</p>`, {
      extra: [{ label: t('seeRecords'), run: (d) => { d.close(); Object.assign(ui, { sec: 'records', group: old, month: '', q: '', show: SHOW }); render(); window.scrollTo(0, 0); } }, delLink(t('delGroup'), () => renameGroups(side, [old], '', t('lGroupDel')))],
      onOk: (d) => { const name = cleanName(val(d, 'name')); if (!name) return t('errName'); if (name !== old) renameGroups(side, [old], name, t('lGroupEdit')); return ''; }
    });
  }
  function mergeGroups(side, from) {
    P.dialog(t('mergeGroups'), `<p class="d-message">${esc(t('mergeText', { g: from.join(lang === 'en' ? ', ' : '、') }))}</p>${block(t('mergeInto'), input('name', from[from.length - 1], { label: t('mergeInto'), focus: true }))}`, {
      onOk: (d) => { const name = cleanName(val(d, 'name')); if (!name) return t('errName'); renameGroups(side, from, name, t('lGroupMerge')); return ''; }
    });
  }
  function addGroup(side) {
    P.dialog(t('addGroup'), input('name', '', { label: t('name'), focus: true }), {
      ok: t('add'), onOk: (d) => { const name = cleanName(val(d, 'name')), c = cur(side); if (!name) return t('errName'); if (groupNames(c).includes(name)) return t('errSame'); ui.flash = { side, keys: new Set([name]), fresh: new Set() }; commit(side, { groups: c.groups.concat(name) }, t('lGroupAdd')); return ''; }
    });
  }
  function colorOf(side, g, btn) {
    const set = (hex) => ({ colors: { ...cur(side).colors, [g]: hex } });
    P.openPalette(btn, groupColor(cur(side), g), (hex) => btn.style.setProperty('--c', hex), (hex) => { P.closePop(); commit(side, set(hex), t('lColor')); });
  }

  // ── ToDo ──
  function editTodo(side, i, onDay) {
    const c = cur(side), o = i >= 0 ? c.todos[i] : null, p = o && isObj(o.period) ? o.period : {}, sch = o ? scheduleOf(o) : {}, st = { start: onDay || day10(p.start), end: onDay ? onDay : day10(p.end), dates: Array.isArray(p.dates) ? p.dates.map(day10) : [], time: sch.time || null, days: new Set(Array.isArray(sch.weekdays) ? sch.weekdays : []), monthDay: Number(sch.monthDay) || 0 };
    if (st.start && st.start === st.end) st.end = null;
    const repeat0 = (o && o.repeat) || 'none', base = () => parseDay(st.start) || new Date();
    P.dialog(t(o ? 'editTodo' : 'addTodo'), area('text', o && o.text, { max: 500, rows: 1, label: t('text'), ph: t('todoPh'), focus: !o })
      + block(t('dates'), '<button type="button" class="d-select wide" data-dates aria-haspopup="dialog"><span></span></button>')
      + block(t('repeat'), P.seg('repeat', t('repeat'), repeat0, Object.keys(REPEAT).map(k => [k, t(REPEAT[k])])) + '<div class="d-rep"></div>')
      + block(t('time'), '<div class="d-timebox"></div>')
      + block(t('priority'), P.seg('priority', t('priority'), (o && o.priority) || 'normal', [['high', t('pHigh'), prioColor(c, 'high')], ['normal', t('pNormal'), prioColor(c, 'normal')], ['low', t('pLow'), prioColor(c, 'low')]])), {
      ok: t(o ? 'ok' : 'add'), extra: o ? [delLink(t('delTodo'), () => commit(side, { todos: drop(c.todos, [i]) }, t('lDel', { n: 1 })))] : [],
      ready: (d) => {
        const rep = () => d.q('[data-seg="repeat"]').dataset.value;
        const drawDates = () => { d.q('[data-dates] span').textContent = periodText(st, rep() !== 'none') || t('noDates'); };
        const drawRep = () => {
          const v = rep();
          if (v === 'weekly' && !st.days.size) st.days.add(base().getDay());
          if (v === 'monthly' && !st.monthDay) st.monthDay = base().getDate();
          d.q('.d-rep').innerHTML = v === 'weekly' ? `<div class="repeat-weekday-chips" role="group" aria-label="${esc(t('weekday'))}">${[1, 2, 3, 4, 5, 6, 0].map(n => `<button type="button" class="repeat-weekday-chip${st.days.has(n) ? ' active' : ''}" aria-pressed="${st.days.has(n)}" data-wd="${n}">${esc(P.weekdays[n])}</button>`).join('')}</div>` : v === 'monthly' ? P.select('todoMonthDay', t('monthDay'), String(st.monthDay), Array.from({ length: 31 }, (_, n) => [String(n + 1), t('dayN', { d: n + 1 })]), x => { st.monthDay = Number(x); d.touch(); }) : '';
          drawDates();
        };
        const drawTime = () => {
          const box = d.q('.d-timebox');
          box.innerHTML = st.time ? `${P.drum('todoTime', st.time, t('time'))}<div><label class="d-inline"><input type="checkbox" class="d-check" name="notify"${!o || o.notify !== false ? ' checked' : ''}><span>${esc(t('notify'))}</span></label><button type="button" class="d-text" data-notime>${esc(t('noTime'))}</button></div>` : `<button type="button" class="d-btn" data-time>${esc(t('setTime'))}</button>`;
          P.mountDrums(box);
        };
        drawRep();
        drawTime();
        d.box.addEventListener('segchange', (e) => { if (e.target.dataset.seg === 'repeat') drawRep(); });
        d.box.addEventListener('timedrumchange', () => { st.time = P.getDrum(d.q('#todoTime')); });
        d.box.addEventListener('click', (e) => {
          const wd = e.target.closest('[data-wd]');
          if (wd) { const n = Number(wd.dataset.wd); if (!st.days.delete(n)) st.days.add(n); d.touch(); drawRep(); } else if (e.target.closest('[data-time]')) { const n = new Date(Date.now() + 3600000); st.time = `${pad(n.getHours())}:00`; d.touch(); drawTime(); } else if (e.target.closest('[data-notime]')) { st.time = null; d.touch(); drawTime(); } else if (e.target.closest('[data-dates]')) pickDates(st, rep() !== 'none', () => { d.touch(); drawDates(); });
        });
      },
      onOk: (d) => {
        const text = val(d, 'text');
        if (!text) return t('errText');
        const repeat = d.q('[data-seg="repeat"]').dataset.value, priority = d.q('[data-seg="priority"]').dataset.value;
        let { start, end } = st;
        if (start && end && start > end) [start, end] = [end, start];
        if (start && !end && repeat === 'none' && !(o && day10(p.start) === start && !p.end)) end = start;
        const was = o || { completed: false, id: newId(), createdAt: new Date().toISOString(), order: c.todos.reduce((m, x) => Math.max(m, Number(x && x.order) || 0), -1) + 1 };
        const next = { ...was, text, repeat, priority, period: { ...p, start: start === day10(p.start) ? p.start ?? null : start, end: end === day10(p.end) ? p.end ?? null : end, dates: M.canon(st.dates) === M.canon((p.dates || []).map(day10)) ? p.dates || [] : st.dates } };
        if (st.time || repeat !== 'none' || (o && o.repeatSchedule)) next.repeatSchedule = { ...sch, weekdays: st.days.size ? [...st.days] : [base().getDay()], monthDay: st.monthDay || base().getDate(), time: st.time };
        const bell = d.q('[name="notify"]');
        if (bell && !bell.checked) next.notify = false; else delete next.notify;
        if (repeat !== 'none' && repeat0 === 'none') next.lastCompleted = next.completed ? new Date().toISOString() : null;
        if (o && M.canon(next) === M.canon(o)) return '';
        ui.flash = { side, keys: new Set(), fresh: new Set([text]) };
        commit(side, { todos: put(c.todos, o ? i : -1, next) }, t(o ? 'lTodoEdit' : 'lTodoAdd'));
        return '';
      }
    });
  }
  // ToDo の日付: 1日・期間・締め切り・複数の日(本体の日付の決め方と同じ)
  function pickDates(st, rep, done) {
    const x = { start: st.start, end: st.end, dates: st.dates.slice() };
    let mode = x.dates.length && !rep ? 'multi' : x.end && !x.start ? 'until' : x.end ? 'range' : 'day', sc = null;
    const modes = rep ? [['day', t('mFrom')], ['range', t('mRange')], ['until', t('mUntilR')]] : [['day', t('mDay')], ['range', t('mRange')], ['until', t('mUntil')], ['multi', t('mMulti')]];
    P.dialog(t('dates'), `${P.seg('dmode', t('dates'), mode, modes)}<p class="d-note" data-hint></p><div class="d-quick">${[[0, 'today'], [1, 'tomorrow'], [7, 'week1']].map(q => `<button type="button" class="d-chip" data-q="${q[0]}">${esc(t(q[1]))}</button>`).join('')}</div><div class="d-cal"></div><div class="d-sum" aria-live="polite"></div>`, {
      cls: 'date', extra: [{ label: t('clearDates'), run: (d) => { Object.assign(st, { start: null, end: null, dates: [] }); d.close(); done(); } }],
      onOk: () => { Object.assign(st, x); done(); },
      ready: (d) => {
        const show = () => { d.q('[data-hint]').textContent = t({ day: 'hDay', range: 'hRange', until: 'hUntil', multi: 'hMulti' }[mode]); d.q('.d-sum').textContent = periodText(x, rep) || t('noDates'); if (sc) sc.refresh(); };
        const pick = (k) => {
          if (mode === 'day') Object.assign(x, { start: x.start === k && !x.end ? null : k, end: null, dates: [] }); else if (mode === 'until') Object.assign(x, { start: null, end: x.end === k ? null : k, dates: [] }); else if (mode === 'multi') { Object.assign(x, { start: null, end: null }); const n = x.dates.indexOf(k); if (n >= 0) x.dates.splice(n, 1); else x.dates.push(k); } else { x.dates = []; if (!x.start || x.end) Object.assign(x, { start: k, end: null }); else if (k < x.start) Object.assign(x, { start: k, end: x.start }); else if (k > x.start) x.end = k; }
          d.touch();
          show();
        };
        sc = P.mountCalendar(d.q('.d-cal'), parseDay(x.start || x.end || x.dates[0]) || new Date(), k => (k === x.start || k === x.end || x.dates.includes(k) ? 'selected' : x.start && x.end && k > x.start && k < x.end ? 'range-selected' : ''), pick, 5);
        show();
        d.box.addEventListener('segchange', (e) => { mode = e.target.dataset.value; show(); });
        d.box.addEventListener('click', (e) => { const q = e.target.closest('[data-q]'); if (q) { const n = new Date(); pick(dayKey(new Date(n.getFullYear(), n.getMonth(), n.getDate() + Number(q.dataset.q)))); } });
      }
    });
  }
  function quickTodo(side, text) {
    const c = cur(side), order = c.todos.reduce((m, x) => Math.max(m, Number(x && x.order) || 0), -1) + 1;
    ui.flash = { side, keys: new Set(), fresh: new Set([text]) };
    commit(side, { todos: c.todos.concat({ text, completed: false, id: newId(), repeat: 'none', priority: 'normal', createdAt: new Date().toISOString(), order, period: { start: null, end: null, dates: [] } }) }, t('lTodoAdd'));
    const f = app.querySelector(`[data-f="newtodo-${side}"]`);
    if (f) f.focus({ preventScroll: true });
  }

  // ── メモと、カレンダーの1日 ──
  function setMemo(side, from, day, text) {
    const c = cur(side), memos = { ...c.memos };
    if (from) delete memos[from];
    if (text) memos[day] = memos[day] && memos[day] !== text ? `${memos[day]} / ${text}`.slice(0, 100) : text; else delete memos[day];
    if (M.canon(memos) === M.canon(c.memos)) return;
    ui.flash = { side, keys: new Set([day]), fresh: new Set() };
    commit(side, { memos }, t('lMemo'));
  }
  function editMemo(side, key) {
    const c = cur(side);
    let day = key || dayKey(new Date());
    const known = !key || parseDay(key);
    P.dialog(t(key ? 'editMemo' : 'addMemo'), `<button type="button" class="d-date" data-date></button>${input('text', key ? c.memos[key] : '', { max: 100, label: t('memo'), focus: true })}<p class="d-note" data-n></p>`, {
      extra: key ? [delLink(t('delMemo'), () => setMemo(side, key, key, ''))] : [],
      ready: (d) => {
        const show = () => { d.q('[data-date]').textContent = known ? `${formatDate(parseDay(day))} ${weekday(parseDay(day))}` : key; d.q('[data-n]').textContent = day !== key && c.memos[day] ? t('memoJoin') : ''; };
        show();
        d.q('[data-date]').addEventListener('click', () => P.pickDate(day, (k) => { day = k; d.touch(); show(); }));
      },
      onOk: (d) => { const text = val(d, 'text'); if (!text) return t('errText'); setMemo(side, key, day, text); return ''; }
    });
  }
  function editDay(side, key) {
    const c = cur(side), d0 = parseDay(key), recs = c.history.map((r, i) => ({ r, i })).filter(o => metaOf(o.r).day === key).sort((x, y) => metaOf(x.r).s - metaOf(y.r).s), todos = c.todos.map((x, i) => ({ x, i })).filter(o => isObj(o.x) && todoOn(o.x, d0)), hol = P.holiday(d0);
    P.dialog(`${formatDate(d0)} ${weekday(d0)}`, `${hol ? `<p class="d-hol">${esc(hol)}</p>` : ''}${block(t('dayMemo'), input('text', c.memos[key] || '', { max: 100, label: t('dayMemo') }))}`
      + block('ToDo', todos.map(o => `<button type="button" class="d-line-btn" data-td="${o.i}">${esc(o.x.text)}${todoInfo(o.x)}</button>`).join('') + `<button type="button" class="d-text" data-new="todo">${esc(t('addTodo'))}</button>`)
      + block(`${t('dayRecords')}${recs.length ? ` ・ ${dur(sum(recs.map(o => o.r)))}` : ''}`, recs.map(o => `<button type="button" class="d-line-btn" data-rec="${o.i}">${clock(metaOf(o.r).s)} – ${clock(Date.parse(o.r.end))}<small>${esc([dur(o.r.duration || 0), M.groupsOf(o.r).join(', ')].filter(Boolean).join(' ・ '))}</small></button>`).join('') + `<button type="button" class="d-text" data-new="rec">${esc(t('addRecord'))}</button>`), {
      onOk: (d) => { setMemo(side, key, key, val(d, 'text')); },
      ready: (d) => d.box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-td], [data-rec], [data-new]');
        if (!b) return;
        d.close();
        if (b.dataset.td) editTodo(side, Number(b.dataset.td)); else if (b.dataset.rec) editRecord(side, Number(b.dataset.rec)); else if (b.dataset.new === 'todo') editTodo(side, -1, key); else editRecord(side, -1, key);
      })
    });
  }

  // ── カード ──
  const setDeck = (c, i, change) => ({ cards: { ...c.cards, groups: c.cards.groups.map((g, n) => (n === i ? { ...g, ...change } : g)) } });
  function nameDialog(title, value, onOk, extra) {
    P.dialog(title, input('name', value, { label: t('name'), focus: true }), { ok: t(value ? 'ok' : 'add'), extra: extra || [], onOk: (d) => { const n = val(d, 'name'); if (!n) return t('errName'); return onOk(n) || ''; } });
  }
  const addDeck = (side) => nameDialog(t('addDeck'), '', (name) => { const c = cur(side); ui.deck[side] = c.cards.groups.length; commit(side, { cards: { ...c.cards, groups: c.cards.groups.concat({ id: M.newId(), name, cards: [] }) } }, t('lDeckAdd')); });
  const renameDeck = (side) => { const c = cur(side), i = ui.deck[side]; nameDialog(t('renameDeck'), c.cards.groups[i].name, (name) => { if (name !== c.cards.groups[i].name) commit(side, setDeck(c, i, { name }), t('lDeck')); }); };
  function editCard(side, i) {
    const c = cur(side), n = ui.deck[side], cards = deckOf(c, side).cards, k = i >= 0 ? cards[i] : null, math = !!k && (k.type === 'math' || !!k.formula);
    const saveCard = (d) => {
      const front = val(d, 'front'), back = val(d, 'back');
      if (!front && !(k && k.frontImage)) return t('errText');
      const next = { ...(k || { id: M.newId(), type: 'normal' }), front, back, flip: !!back || !!(k && k.backImage) }, now = cur(side);
      if (k && M.canon(next) === M.canon(k)) return '';
      ui.flash = { side, keys: new Set(), fresh: new Set([front]) };
      commit(side, setDeck(now, n, { cards: put(now.cards.groups[n].cards || [], i, next) }), t(k ? 'lCard' : 'lCardAdd'));
      return '';
    };
    P.dialog(t(k ? 'editCard' : 'addCard'), math ? `<p class="d-message">${esc(t('formulaNote'))}</p>` : block(t('front'), area('front', k && k.front, { max: 500, label: t('front'), focus: true })) + block(t('back'), area('back', k && k.back, { max: 500, label: t('back') })), {
      ok: math ? false : t(k ? 'ok' : 'add'), cancel: math ? t('close') : undefined, onOk: saveCard,
      extra: k ? [delLink(t('delCard'), () => commit(side, setDeck(c, n, { cards: drop(cards, [i]) }), t('lDel', { n: 1 })))] : [{ label: t('addNext'), run: (d) => { const err = saveCard(d); if (err) { d.error(err); return; } d.q('[name="front"]').value = ''; d.q('[name="back"]').value = ''; d.q('[name="front"]').focus(); } }]
    });
  }

  // ── 教材 ──
  function editBook(side, i) {
    const c = cur(side), b = i >= 0 ? c.books[i] : null, line = (label, body) => `<div class="d-set"><span>${esc(label)}</span><div class="d-field">${body}</div></div>`;
    let deadline = b ? day10(b.deadline) : null;
    P.dialog(t(b ? 'editBook' : 'addBook'), input('name', b && b.name, { ph: t('bookPh'), label: t('name'), focus: !b }) + block(t('unit'), P.seg('unit', t('unit'), (b && b.unit) || 'page', UNITS.map(u => [u, t('u_' + u)])))
      + line(t('total'), `${input('total', b ? b.total : '', { num: true, max: 5, label: t('total') })}<small data-u></small>`) + line(t('doneN'), `${input('done', b ? Number(b.done) || 0 : 0, { num: true, max: 5, label: t('doneN') })}<small data-u></small>`) + line(t('deadline'), '<button type="button" class="d-btn" data-date></button>'), {
      ok: t(b ? 'ok' : 'add'), extra: b ? [delLink(t('delBook'), () => commit(side, { books: drop(c.books, [i]) }, t('lDel', { n: 1 })))] : [],
      ready: (d) => {
        const show = () => { d.q('[data-date]').textContent = deadline ? formatDate(parseDay(deadline)) : t('noDeadline'); d.box.querySelectorAll('[data-u]').forEach(x => { x.textContent = t('u_' + d.q('[data-seg="unit"]').dataset.value); }); };
        show();
        d.box.addEventListener('segchange', show);
        d.q('[data-date]').addEventListener('click', () => P.pickDate(deadline, (k) => { deadline = k; d.touch(); show(); }, true));
      },
      onOk: (d) => {
        const name = val(d, 'name'), total = parseInt(val(d, 'total'), 10), done = parseInt(val(d, 'done'), 10) || 0;
        if (!name) return t('errName');
        if (!(total >= 1)) return t('errNumber');
        if (done > total) return t('errDone');
        const now = new Date().toISOString(), next = { ...(b || { id: M.newId(), createdAt: now, log: {} }), name, unit: d.q('[data-seg="unit"]').dataset.value, total, done, deadline: b && day10(b.deadline) === deadline ? b.deadline ?? null : deadline, finishedAt: done >= total ? (b && b.finishedAt) || now : null };
        if (b && M.canon(next) === M.canon({ finishedAt: null, deadline: null, ...b })) return '';
        ui.flash = { side, keys: new Set([name]), fresh: new Set() };
        commit(side, { books: put(c.books, i, next) }, t(b ? 'lBook' : 'lBookAdd'));
        return '';
      }
    });
  }

  // ── 音楽 ──
  const setTracks = (c, i, change) => ({ music: c.music.map((p, n) => (n === i ? { ...p, ...change } : p)) });
  const ytId = (v) => { const m = /(?:youtube\.com\/(?:watch\?(?:[^#&]*&)*v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(v); return m ? m[1] : /^[\w-]{11}$/.test(v) ? v : null; };
  const addList = (side) => nameDialog(t('addList'), '', (name) => { const c = cur(side); ui.list[side] = c.music.length; commit(side, { music: c.music.concat({ id: 'pl_' + M.newId(), name, tracks: [] }) }, t('lList')); });
  function editTrack(side, i) {
    const c = cur(side), n = ui.list[side], tracks = listOf(c, side).tracks, x = i >= 0 ? tracks[i] : null;
    P.dialog(t(x ? 'editTrack' : 'addTrack'), block(t('trackUrl'), input('url', x ? `https://youtu.be/${x.youtubeId || ''}` : '', { max: 200, label: t('trackUrl'), focus: !x })) + block(t('trackTitle'), input('title', x && x.title, { max: 200, label: t('trackTitle') })), {
      ok: t(x ? 'ok' : 'add'), extra: x ? [delLink(t('delTrack'), () => commit(side, setTracks(c, n, { tracks: drop(tracks, [i]) }), t('lDel', { n: 1 })))] : [],
      onOk: (d) => {
        const id = ytId(val(d, 'url'));
        if (!id) return t('errUrl');
        if (tracks.some((y, j) => j !== i && y && y.youtubeId === id)) return t('errDup');
        commit(side, setTracks(c, n, { tracks: put(tracks, i, { ...(x || {}), title: val(d, 'title') || `YouTube: ${id}`, youtubeId: id }) }), t(x ? 'lTrack' : 'lTrackAdd'));
        return '';
      }
    });
  }

  // ── そのほかの設定 ──
  function editKey(side, key) {
    const c = cur(side), old = key ? getSet(c, key) : undefined, json = /^\s*[[{]/.test(old || '');
    P.dialog(key || t('addKey'), (key ? '' : block(t('keyName'), input('key', '', { max: 80, label: t('keyName'), focus: true }))) + block(t('keyValue'), area('value', old, { max: 1000000, rows: 3, label: t('keyValue') })), {
      extra: old !== undefined ? [delLink(t('delKey'), () => setSet(side, { [key]: null }, key))] : [],
      onOk: (d) => {
        const k = key || val(d, 'key'), v = d.q('[name="value"]').value;
        if (!k) return t('errName');
        if (!key && (CAT.items[k] || HIDDEN.has(k) || M.CONTENT_SETTING_KEYS.includes(k) || getSet(c, k) !== undefined)) return t('errSame');
        if (json) { try { JSON.parse(v); } catch (e) { return t('errJson'); } }
        if (v !== old) setSet(side, { [k]: v }, k);
        return '';
      }
    });
  }

  // ══ 選んだときに下に出る帯 ══
  const selBox = document.createElement('div');
  selBox.className = 'd-sel';
  document.body.appendChild(selBox);
  function renderSel() {
    const { side, ids } = ui.sel, n = ids.size;
    selBox.classList.toggle('show', n > 0);
    document.body.classList.toggle('data-sel', n > 0);
    if (!n) { selBox.inert = true; return; }
    selBox.inert = false;
    const b = (act, label, cls) => `<button type="button" class="d-btn${cls ? ' ' + cls : ''}" data-act="${act}">${esc(t(label))}</button>`, rec = ui.sec === 'records';
    selBox.innerHTML = `<div class="d-sel-top">${iconBtn('unpick', ICON.cross, t('unpick'))}<div aria-live="polite">${esc(t('picked', { n }))}${rec ? `<small>${esc(t('dayTotal', { t: dur(sum([...ids].map(i => cur(side).history[i]))) }))}</small>` : ''}</div>${b('pickAll', 'pickAll')}${iconBtn('delPicked', ICON.trash, t('del'))}</div>`
      + `<div class="d-sel-more">${n === 1 ? b('editPicked', 'edit') : ''}${rec ? b('groupPicked', 'setGroup') : ''}${ui.sec === 'groups' && n > 1 ? b('mergePicked', 'mergeGroups') : ''}${two() ? b('sendPicked', wide() ? (side === 'a' ? 'toRight' : 'toLeft') : 'toOther', 'main') : ''}</div>`;
  }
  function pick(side, id, on, range) {
    P.hideNotice();
    if (ui.sel.side !== side) { ui.sel.ids.clear(); app.querySelectorAll('[data-pick], [data-pickday]').forEach(x => { if (x.dataset.side !== side) x.checked = false; }); app.querySelectorAll('.d-row.selected').forEach(x => x.classList.remove('selected')); }
    ui.sel.side = side;
    const list = range || [id];
    list.forEach(x => { if (on) ui.sel.ids.add(x); else ui.sel.ids.delete(x); });
    // 一覧は作り直さず、印だけ合わせる
    app.querySelectorAll(`[data-pick][data-side="${side}"]`).forEach(x => { const v = ui.sel.ids.has(idOf(x.dataset.pick)); x.checked = v; x.closest('.d-row').classList.toggle('selected', v); });
    if (ui.sec === 'records') { const days = byDays(filtered(side)); app.querySelectorAll(`[data-pickday][data-side="${side}"]`).forEach(x => { x.checked = days.get(x.dataset.pickday).every(o => ui.sel.ids.has(o.i)); }); }
    renderSel();
  }
  // 番号で見分けるもの(記録・カードなど)は数に、名前で見分けるもの(グループ・メモ・設定)は文字のまま
  const idOf = (v) => (['groups', 'calendar', 'settings'].includes(ui.sec) ? String(v) : Number(v));
  const allIds = (side) => (ui.sec === 'records' ? filtered(side).map(x => x.i) : [...app.querySelectorAll(`[data-pick][data-side="${side}"]`)].map(x => idOf(x.dataset.pick)));

  function removeItems(side, ids) {
    const c = cur(side), n = ids.length, label = t('lDel', { n });
    if (ui.sec === 'records') removeRecords(side, ids);
    else if (ui.sec === 'groups') renameGroups(side, ids, '', t('lGroupDel'));
    else if (ui.sec === 'todos') commit(side, { todos: drop(c.todos, ids) }, label);
    else if (ui.sec === 'calendar') { const memos = { ...c.memos }; ids.forEach(k => delete memos[k]); commit(side, { memos }, label); } else if (ui.sec === 'cards') commit(side, setDeck(c, ui.deck[side], { cards: drop(deckOf(c, side).cards, ids) }), label);
    else if (ui.sec === 'books') commit(side, { books: drop(c.books, ids) }, label);
    else if (ui.sec === 'music') commit(side, setTracks(c, ui.list[side], { tracks: drop(listOf(c, side).tracks, ids) }), label);
  }
  function editItem(side, id) {
    ({ records: editRecord, groups: editGroup, todos: editTodo, calendar: editMemo, cards: editCard, books: editBook, music: editTrack })[ui.sec](side, idOf(id));
  }

  // 並べ替え: id を before の前へ(before が null なら最後へ)
  function moveItem(side, id, before, kind) {
    const c = cur(side), reorder = (list) => { const x = list[id], rest = list.filter((_, i) => i !== id), n = before === null ? rest.length : rest.indexOf(list[before]); rest.splice(n < 0 ? rest.length : n, 0, x); return rest; };
    if (kind === 'menu') { const m = menuState(c); setSet(side, { menu_order: JSON.stringify(reorder(m.order)) }, 'menu_order'); return; }
    if (ui.sec === 'todos') {
      const list = sortedTodos(c.todos).map(o => o.i), rest = list.filter(i => i !== id), n = before === null ? rest.filter(i => !(c.todos[i].completed && !repeats(c.todos[i]))).length : rest.indexOf(before);
      rest.splice(n < 0 ? rest.length : n, 0, id);
      commit(side, { todos: c.todos.map((x, i) => { const o = rest.indexOf(i); return isObj(x) && o >= 0 && x.order !== o ? { ...x, order: o } : x; }) }, t('lMove'));
    } else if (ui.sec === 'books') commit(side, { books: reorder(c.books) }, t('lMove')); else if (ui.sec === 'music') commit(side, setTracks(c, ui.list[side], { tracks: reorder(listOf(c, side).tracks) }), t('lMove')); else if (ui.sec === 'cards') commit(side, setDeck(c, ui.deck[side], { cards: reorder(deckOf(c, side).cards) }), t('lMove'));
  }
  const SORTABLE = new Set(['todos', 'books', 'music', 'cards']);

  // ══ つかんで動かす ══
  // マウスは動かし始めたらすぐ。指は長押し(つまみ ⠿ ならすぐ)。長押しの前に動いたら、ふつうのスクロール
  let drag = null, eatClick = false;
  const dock = document.createElement('div');
  dock.className = 'd-dock'; dock.setAttribute('aria-hidden', 'true'); // ドラッグ専用
  document.body.appendChild(dock);

  document.addEventListener('pointerdown', (e) => {
    if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = e.target.closest('[data-drag]'), handle = e.target.closest('[data-handle]');
    if (!el || !app.contains(el) || (!handle && e.target.closest('input, textarea, .d-pick, .d-send, .d-mini, .d-color, .d-switch, [data-drag="menu"]'))) return;
    drag = { el, handle, id: e.pointerId, touch: e.pointerType !== 'mouse', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, on: false, menu: el.dataset.drag === 'menu', side: el.dataset.side };
    if (drag.touch && !handle) drag.timer = setTimeout(beginDrag, 300);
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.on) { moveDrag(); return; }
    const far = Math.hypot(drag.x - drag.x0, drag.y - drag.y0);
    if (drag.touch && !drag.handle) { if (far > 10) endDrag(); } else if (far > 5) beginDrag();
  });
  window.addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.id) endDrag(drag.on); });
  window.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) endDrag(); });
  document.addEventListener('touchmove', (e) => { if (drag && drag.on) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', (e) => { if (drag && drag.touch) e.preventDefault(); });
  document.addEventListener('dragstart', (e) => { if (app.contains(e.target)) e.preventDefault(); });
  document.addEventListener('click', (e) => { if (eatClick) { eatClick = false; e.preventDefault(); e.stopPropagation(); } }, true);

  function beginDrag() {
    const d = drag, id = d.menu ? Number(d.el.dataset.id) : idOf(d.el.dataset.id), c = cur(d.side);
    clearTimeout(d.timer);
    d.on = true;
    d.ids = !d.menu && picked(d.side, id) ? [...ui.sel.ids] : [id];
    d.drawer = !!d.el.closest('.d-drawer');
    P.closePop();
    P.hideNotice();
    if (navigator.vibrate && d.touch) navigator.vibrate(12);
    const r = d.el.getBoundingClientRect(), g = d.el.cloneNode(true);
    g.removeAttribute('data-drag');
    g.className += ' d-ghost';
    g.style.width = `${r.width}px`;
    if (d.ids.length > 1) g.insertAdjacentHTML('beforeend', `<b class="d-ghost-n">${d.ids.length}</b>`);
    document.body.appendChild(g);
    Object.assign(d, { ghost: g, dx: d.x0 - r.left, dy: d.y0 - r.top });
    d.el.classList.add('is-lifted');
    document.body.classList.add('is-dragging');
    // 下に、はなせる所を出す: 記録はグループ、カードは別のデッキ、どれもゴミ箱
    if (!d.menu && !d.drawer) {
      const pills = ui.sec === 'records' ? groupNames(c).slice(0, 14).map(n => [`g:${n}`, n, groupColor(c, n)]) : ui.sec === 'cards' ? decks(c).filter(o => o.i !== ui.deck[d.side]).slice(0, 12).map(o => [`d:${o.i}`, o.g.name]) : [];
      dock.innerHTML = `${pills.length ? `<span>${esc(t(ui.sec === 'cards' ? 'deckDock' : 'groupDock'))}</span>` : ''}${pills.map(([v, l, col]) => `<div class="d-dock-pill" data-dock="${esc(v)}">${col ? `<i style="background:${col}"></i>` : ''}${esc(l)}</div>`).join('')}<div class="d-dock-pill trash" data-dock="trash">${ICON.trash}${esc(t('trashDock'))}</div>`;
      dock.classList.add('show');
    }
    if (d.drawer) { app.querySelector('.d-drawer').classList.add('peek'); app.querySelector('.d-scrim').classList.remove('show'); const p = app.querySelector('#dBody'); p.classList.add('is-target'); p.dataset.drop = t('dropHere'); }
    moveDrag();
    d.raf = requestAnimationFrame(autoScroll);
  }

  // いま、どこの上にいるか
  function hitTest() {
    const d = drag, el = document.elementFromPoint(d.x, d.y);
    if (!el) return null;
    const pill = el.closest('[data-dock]');
    if (pill) return { type: 'dock', el: pill, v: pill.dataset.dock };
    const over = el.closest('[data-drag]'), inSame = over && over.dataset.side === d.side && app.contains(over);
    if (d.menu) { if (!inSame || over.dataset.drag !== 'menu') return null; return line(over); }
    let side = null;
    const zone = el.closest('[data-zone]');
    if (zone) side = zone.dataset.zone; else if (two() && wide() && app.contains(el)) { const r = app.getBoundingClientRect(); side = d.x < r.left + r.width / 2 ? 'a' : 'b'; }
    if (d.drawer && !el.closest('.d-drawer')) side = 'a';
    if (two() && side && side !== d.side) {
      const o = over && over.dataset.side === side && (ui.sec === 'todos' || ui.sec === 'books') ? line(over) : null;
      return { type: 'send', side, line: o, el: zone && zone.classList.contains('d-edge') ? zone : null };
    }
    if (inSame && over !== d.el && ui.sec === 'groups') return { type: 'join', el: over, v: over.dataset.id };
    if (inSame && SORTABLE.has(ui.sec) && d.ids.length === 1 && !over.classList.contains('done')) return line(over);
    return null;
  }
  function line(over) {
    const r = over.getBoundingClientRect(), after = drag.y > r.top + r.height / 2;
    return { type: 'order', el: over, after };
  }
  function moveDrag() {
    const d = drag;
    d.ghost.style.transform = `translate(${d.x - d.dx}px, ${d.y - d.dy}px) scale(1.02)`;
    const h = hitTest();
    document.querySelectorAll('.ins-before, .ins-after, .is-over').forEach(x => x.classList.remove('ins-before', 'ins-after', 'is-over'));
    app.classList.toggle('over-a', !!h && h.type === 'send' && h.side === 'a');
    app.classList.toggle('over-b', !!h && h.type === 'send' && h.side === 'b');
    const ln = h && (h.type === 'order' ? h : h.line);
    if (ln) ln.el.classList.add(ln.after ? 'ins-after' : 'ins-before');
    if (h && h.el && h.type !== 'order') h.el.classList.add('is-over');
    d.hit = h;
  }
  // 上下の端に近づいたら、少しずつ送る
  function autoScroll() {
    if (!drag || !drag.on) return;
    const box = drag.drawer && app.querySelector('.d-drawer:not(.peek) .d-drawer-body'), edge = 70, bottom = innerHeight - (dock.classList.contains('show') ? dock.offsetHeight : 0), v = drag.y < 110 ? -(110 - drag.y) / 7 : drag.y > bottom - edge && drag.y < bottom ? (drag.y - bottom + edge) / 5 : 0;
    if (v) { if (box) box.scrollTop += v; else window.scrollBy(0, v); moveDrag(); }
    drag.raf = requestAnimationFrame(autoScroll);
  }
  function endDrag(apply) {
    const d = drag;
    if (!d) return;
    drag = null;
    clearTimeout(d.timer);
    if (!d.on) return;
    cancelAnimationFrame(d.raf);
    eatClick = true;
    setTimeout(() => { eatClick = false; }, 60);
    d.ghost.remove();
    d.el.classList.remove('is-lifted');
    dock.classList.remove('show');
    document.body.classList.remove('is-dragging');
    app.classList.remove('over-a', 'over-b');
    document.querySelectorAll('.ins-before, .ins-after, .is-over').forEach(x => x.classList.remove('ins-before', 'ins-after', 'is-over'));
    const body = $('dBody');
    if (body) body.classList.remove('is-target');
    if (d.drawer) { const dr = app.querySelector('.d-drawer'); if (dr) dr.classList.remove('peek'); ui.drawer = !(apply && d.hit && d.hit.type === 'send'); if (ui.drawer) app.querySelector('.d-scrim').classList.add('show'); }
    const h = apply && d.hit;
    if (!h) return;
    // 「この前に入れる」に直す(下半分なら、次の行の前)
    const beforeOf = (ln) => { if (!ln.after) return Number(ln.el.dataset.id); let n = ln.el.nextElementSibling; while (n && !n.matches('[data-drag]')) n = n.nextElementSibling; return n && !n.classList.contains('done') ? Number(n.dataset.id) : null; };
    if (h.type === 'send') addItems(d.side, ui.sec, d.ids, h.line ? beforeOf(h.line) : undefined);
    else if (h.type === 'order') { const b = beforeOf(h); if (b !== d.ids[0] && h.el !== d.el) moveItem(d.side, d.ids[0], b, d.menu ? 'menu' : ''); } else if (h.type === 'join') mergeGroups(d.side, [...new Set([...d.ids, h.v])]);
    else if (h.type === 'dock' && h.v === 'trash') removeItems(d.side, d.ids);
    else if (h.type === 'dock' && h.v.startsWith('g:')) { const g = h.v.slice(2), set = new Set(d.ids), c = cur(d.side); commit(d.side, { history: c.history.map((r, i) => (set.has(i) && isObj(r) ? setGroups(r, [g]) : r)), groups: withGroups(d.side, [g]) }, t('lGroupSet', { n: set.size })); } else if (h.type === 'dock') {
      const c = cur(d.side), from = ui.deck[d.side], to = Number(h.v.slice(2)), all = deckOf(c, d.side).cards, set = new Set(d.ids);
      commit(d.side, { cards: { ...c.cards, groups: c.cards.groups.map((g, i) => (i === from ? { ...g, cards: all.filter((_, n) => !set.has(n)) } : i === to ? { ...g, cards: (g.cards || []).concat(all.filter((_, n) => set.has(n))) } : g)) } }, t('lDeckMove', { n: set.size }));
    }
  }

  // ══ 押したとき ══
  let pickSide = null;
  function choose(side) { pickSide = side || null; const f = $('dataFile'); f.multiple = !side; f.click(); }
  const weekKey = () => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return dayKey(d); };
  const ACT = {
    pick: (b) => choose(b.dataset.side), undo: () => go(at - 1, true), redo: () => go(at + 1, true), save: (b) => save(b.dataset.side), swap: () => swap(), diff: () => { ui.diff = !ui.diff; ui.show = SHOW; render(); },
    fileMenu: (b) => { const s = b.dataset.side; P.menu(b, [{ label: t('replaceFile'), run: () => choose(s) }, two() ? { label: t('swap'), run: () => swap() } : { label: t('open2Long'), run: () => choose('b') }, { label: t('history'), run: showHistory, disabled: steps.length < 2 }, { label: t('howBack'), run: () => backSteps() }, { label: t('closeFile'), run: () => closeSide(s) }]); },
    tab: (b) => { Object.assign(ui, { sec: b.dataset.v, show: SHOW, mode: 'manual', scroll: 0 }); ui.sel.ids.clear(); render(); },
    drawer: () => { ui.drawer = !ui.drawer; const open = ui.drawer, dr = app.querySelector('.d-drawer'); dr.classList.toggle('show', open); dr.inert = !open; app.querySelector('.d-scrim').classList.toggle('show', open); const edge = app.querySelector('.d-edge'); edge.setAttribute('aria-expanded', String(open)); edge.setAttribute('aria-label', t(open ? 'closeOther' : 'openOther')); if (open) dr.querySelector('button').focus({ preventScroll: true }); else edge.focus({ preventScroll: true }); },
    clearQ: () => { ui.q = ''; ui.show = SHOW; renderBody(); $('dataQ').focus(); }, more: () => { ui.show += SHOW * 2; renderBody(); },
    send: (b) => addItems(b.dataset.side, ui.sec, [idOf(b.dataset.id)]), edit: (b) => editItem(b.dataset.side, b.dataset.id), delOne: (b) => removeItems(b.dataset.side, [idOf(b.dataset.id)]),
    color: (b) => colorOf(b.dataset.side, b.dataset.id, b), addRecord: (b) => editRecord(b.dataset.side, -1), addGroup: (b) => addGroup(b.dataset.side), addMemo: (b) => editMemo(b.dataset.side, ''), addDeck: (b) => addDeck(b.dataset.side), addCard: (b) => editCard(b.dataset.side, -1), addBook: (b) => editBook(b.dataset.side, -1), addList: (b) => addList(b.dataset.side), addTrack: (b) => editTrack(b.dataset.side, -1),
    clearDone: (b) => { const s = b.dataset.side, c = cur(s); removeItems(s, c.todos.map((x, i) => (isObj(x) && x.completed && !repeats(x) ? i : -1)).filter(i => i >= 0)); },
    deckMenu: (b) => { const s = b.dataset.side, c = cur(s), i = ui.deck[s]; P.menu(b, [{ label: t('renameDeck'), run: () => renameDeck(s) }, { label: t('addDeck'), run: () => addDeck(s) }, { label: t('delDeck'), danger: true, run: () => commit(s, { cards: { ...c.cards, groups: drop(c.cards.groups, [i]) } }, t('lDeck')) }]); },
    listMenu: (b) => { const s = b.dataset.side, c = cur(s), i = ui.list[s]; P.menu(b, [{ label: t('renameList'), run: () => nameDialog(t('renameList'), c.music[i].name, (name) => { commit(s, setTracks(c, i, { name }), t('lList')); }) }, { label: t('addList'), run: () => addList(s) }, { label: t('delList'), danger: true, run: () => commit(s, { music: drop(c.music, [i]) }, t('lList')) }]); },
    unpick: () => { ui.sel.ids.clear(); renderBody(); }, pickAll: () => pick(ui.sel.side, null, true, allIds(ui.sel.side)), delPicked: () => removeItems(ui.sel.side, [...ui.sel.ids]), editPicked: () => editItem(ui.sel.side, [...ui.sel.ids][0]), groupPicked: () => groupsFor(ui.sel.side, [...ui.sel.ids]), mergePicked: () => mergeGroups(ui.sel.side, [...ui.sel.ids]), sendPicked: () => addItems(ui.sel.side, ui.sec, [...ui.sel.ids]),
    review: (b) => { const k = b.dataset.v; if (!ui.open.delete(k)) ui.open.add(k); renderBody(); app.querySelector(`[data-f="rv-${k}"]`).focus({ preventScroll: true }); }, joinGo,
    setTab: (b) => { ui.set = b.dataset.v; renderBody(); const n = app.querySelector(`[data-f="${b.dataset.f}"]`); if (n) n.focus({ preventScroll: true }); },
    setToggle: (b) => { const { side, k } = b.dataset; setSet(side, { [k]: String(valueOf(cur(side), k) !== 'true') }, k); },
    setStep: (b) => { const { side, k, n } = b.dataset, it = CAT.items[k], v = Number(valueOf(cur(side), k)) || 0; setSet(side, { [k]: String(Math.max(it.min, Math.min(it.max, (n > 0 ? Math.floor(v / it.step) : Math.ceil(v / it.step)) * it.step + n * it.step))) }, k); },
    setDate: (b) => { const { side, k } = b.dataset; P.pickDate(valueOf(cur(side), k) || null, (d) => setSet(side, { [k]: d }, k), true); },
    setTheme: (b) => { const { side, v } = b.dataset; setSet(side, { theme: v, last_valid_theme: v }, 'theme'); },
    setPrio: (b) => { const { side, v } = b.dataset, c = cur(side), all = (hex) => JSON.stringify({ high: prioColor(c, 'high'), normal: prioColor(c, 'normal'), low: prioColor(c, 'low'), [v]: hex }); P.openPalette(b, prioColor(c, v), (hex) => b.style.setProperty('--c', hex), (hex) => { P.closePop(); setSet(side, { todo_priority_colors: all(hex) }, 'todo_priority_colors'); }); },
    setReset: (b) => setSet(b.dataset.side, { [b.dataset.k]: null }, b.dataset.k),
    menuVis: (b) => { const { side, v } = b.dataset, m = menuState(cur(side)), on = !m.vis[v], vis = { ...m.vis, [v]: on }; if (!MENU.some(k => vis[k])) return; setSet(side, { menu_visibility: JSON.stringify(vis), ...(on && (v === 'music' || v === 'todo') ? { [`feature_${v}`]: 'true' } : {}) }, 'menu_order'); },
    menuBreak: (b) => { const s = b.dataset.side, o = menuState(cur(s)).order; o.splice(Math.ceil(o.length / 2), 0, BREAK); setSet(s, { menu_order: JSON.stringify(o.filter((x, i) => x !== BREAK || o[i - 1] !== BREAK)), menu_break_enabled: 'true' }, 'menu_order'); },
    menuBreakDel: (b) => { const s = b.dataset.side, o = drop(menuState(cur(s)).order, [Number(b.dataset.id)]); setSet(s, { menu_order: JSON.stringify(o), ...(o.includes(BREAK) ? {} : { menu_break_enabled: 'false' }) }, 'menu_order'); },
    editKey: (b) => editKey(b.dataset.side, b.dataset.id), addKey: (b) => editKey(b.dataset.side, '')
  };
  [app, selBox].forEach(root => root.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled && ACT[b.dataset.act]) ACT[b.dataset.act](b); }));

  let lastPick = null;
  app.addEventListener('click', (e) => { if (e.target.matches('[data-pick]')) lastPick = { ...(lastPick || {}), shift: e.shiftKey }; });
  app.addEventListener('change', (e) => {
    const el = e.target, d = el.dataset, s = d.side;
    if (!files.a) return;
    if (d.pick !== undefined) {
      const id = idOf(d.pick), p = lastPick;
      // Shift を押しながらなら、前に選んだ所からまとめて
      if (p && p.shift && p.side === s && p.id !== undefined) { const l = [...app.querySelectorAll(`[data-pick][data-side="${s}"]`)].map(x => idOf(x.dataset.pick)), i = l.indexOf(p.id), j = l.indexOf(id); pick(s, id, el.checked, i >= 0 ? l.slice(Math.min(i, j), Math.max(i, j) + 1) : [id]); } else pick(s, id, el.checked);
      lastPick = { side: s, id };
    } else if (d.pickday !== undefined) pick(s, null, el.checked, (byDays(filtered(s)).get(d.pickday) || []).map(x => x.i));
    else if (d.done !== undefined) { const i = Number(d.done), c = cur(s), x = c.todos[i], now = new Date().toISOString(); commit(s, { todos: put(c.todos, i, { ...x, completed: el.checked, completedAt: el.checked ? now : null, ...(repeats(x) ? { lastCompleted: el.checked ? now : null } : {}) }) }, t('lTodoDone')); } else if (d.include) { ui.include[d.include] = el.checked; renderBody(); } else if (d.join) { ui.choices[d.join] = el.checked; renderBody(); } else if (d.joinall) { joinRes().review.filter(it => it.kind === d.joinall).forEach(it => { ui.choices[it.key] = el.checked; }); renderBody(); } else if (d.text !== undefined) {
      const v = el.value.trim();
      if (CAT.items[d.k].t === 'board') { const month = d.k === 'goal_board_month'; setSet(s, { [d.k]: v ? JSON.stringify({ key: month ? dayKey(new Date()).slice(0, 7) : weekKey(), text: v }) : null }, d.k); } else setSet(s, { [d.k]: v || null }, d.k);
    } else if (d.num !== undefined) { const it = CAT.items[d.k], n = parseInt(el.value.normalize('NFKC'), 10); if (Number.isFinite(n)) setSet(s, { [d.k]: String(Math.max(it.min, Math.min(it.max, n))) }, d.k); else el.value = valueOf(cur(s), d.k); } else if (d.preset !== undefined) {
      const l = [...el.parentElement.children].map(x => parseInt(x.value.normalize('NFKC'), 10)).filter(n => n > 0 && n <= 999);
      setSet(s, { [d.k]: l.length ? l.join(',') : null }, d.k);
    } else if (el.closest('[data-theme-custom]')) { const [h, v] = el.parentElement.querySelectorAll('input'); setSet(el.parentElement.dataset.side, { theme: 'custom', theme_custom: `${h.value},${v.value}`, last_valid_theme: 'custom' }, 'theme'); }
  });
  app.addEventListener('segchange', (e) => {
    const { seg, value } = e.target.dataset;
    if (seg === 'mode') { ui.mode = value; ui.drawer = false; ui.sel.ids.clear(); render(); window.scrollTo(0, 0); } else if (seg.startsWith('set|')) {
      const [, s, k] = seg.split('|');
      setSet(s, k === 'menu_position' ? { menu_fixed: String(value === 'fixed'), menu_mode: value === 'bottom' ? 'bottom' : 'normal' } : { [k]: value }, k);
    }
  });
  app.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target, i = f.querySelector('input'), v = i.value.trim();
    if (f.dataset.add === 'todo' && v) quickTodo(f.dataset.side, v); else i.focus();
  });

  // 探すときは、入力欄はそのままで一覧だけ描き直す(変換の途中で欄が作り直されないように)
  let qTimer = 0;
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.digits !== undefined && !e.isComposing) el.value = el.value.normalize('NFKC').replace(/\D/g, '');
    if (el.closest && el.closest('[data-theme-custom]')) { const [h, v] = el.parentElement.querySelectorAll('input'); P.setPaleTracks(h, v, Number(h.value), Number(v.value)); }
    if (el.id !== 'dataQ') return;
    ui.q = el.value;
    clearTimeout(qTimer);
    qTimer = setTimeout(() => {
      ui.show = SHOW;
      ui.sel.ids.clear();
      el.closest('.d-search').querySelector('.d-clear').hidden = !ui.q;
      const box = $('dBody'), w = two() && wide();
      [...box.children].forEach(x => { if (!x.matches('.d-tools, .d-filters, .d-hint')) x.remove(); });
      box.insertAdjacentHTML('beforeend', w ? twoHtml() : `<div class="d-pane" data-side="a" data-zone="a">${paneHtml('a')}</div>`);
      const pane = app.querySelector('.d-drawer .d-pane');
      if (pane) pane.innerHTML = paneHtml('b');
      renderSel();
    }, cur('a').history.length > 5000 ? 160 : 40);
  });

  $('dataFile').addEventListener('change', (e) => { const list = [...e.target.files]; e.target.value = ''; if (list.length) openFiles(list, pickSide); });
  document.addEventListener('dragover', (e) => { if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); document.body.classList.add('file-over'); });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('file-over'); });
  document.addEventListener('drop', (e) => {
    document.body.classList.remove('file-over');
    if (!e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault();
    const zone = two() && e.target.closest && e.target.closest('[data-zone]');
    openFiles(e.dataTransfer.files, zone ? zone.dataset.zone : null);
  });

  // キー: 元に戻す・やり直す・保存、並べ替え、選んでいるあいだの Esc・Delete・Ctrl+A
  document.addEventListener('keydown', (e) => {
    if (!files.a) return;
    if (e.key === 'Escape' && drag && drag.on) { e.preventDefault(); endDrag(false); return; }
    if (P.busy()) return;
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox', k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
    const grip = e.target.closest && e.target.closest('.d-grip');
    if (grip && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const el = grip.closest('[data-drag]'), menu = el.dataset.drag === 'menu', side = el.dataset.side, sib = (x, d) => { let n = x && x[d]; while (n && !n.matches('[data-drag]')) n = n[d]; return n && !n.classList.contains('done') ? n : null; };
      const up = e.key === 'ArrowUp', near = sib(el, up ? 'previousElementSibling' : 'nextElementSibling');
      if (!near) return;
      const target = up ? near : sib(near, 'nextElementSibling'), pos = [...el.parentElement.querySelectorAll(':scope > [data-drag]')].indexOf(near);
      moveItem(side, Number(el.dataset.id), target ? Number(target.dataset.id) : null, menu ? 'menu' : '');
      const rows = [...app.querySelectorAll(menu ? `[data-drag="menu"][data-side="${side}"]` : `.d-pane[data-side="${side}"] > [data-drag]`)];
      if (rows[pos]) rows[pos].querySelector('.d-grip').focus();
      return;
    }
    if (cmd && k === 's') { e.preventDefault(); save(ui.drawer ? 'b' : 'a'); return; }
    if (typing) return;
    if (cmd && k === 'z') { e.preventDefault(); go(at + (e.shiftKey ? 1 : -1), true); } else if (cmd && k === 'y') { e.preventDefault(); go(at + 1, true); } else if (e.key === 'Escape' && ui.drawer) ACT.drawer();
    else if (ui.sel.ids.size) {
      if (e.key === 'Escape') { e.preventDefault(); ACT.unpick(); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); ACT.delPicked(); } else if (cmd && k === 'a') { e.preventDefault(); ACT.pickAll(); }
    }
  });

  // 保存していないまま離れようとしたとき。ページの中のリンクは自分の小窓で聞く。
  // タブを閉じる･読み直すときだけは、ブラウザの決まりでブラウザ自身の確認しか出せない
  let leaving = false;
  document.addEventListener('click', async (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || !anyDirty() || a.target === '_blank' || a.hasAttribute('download') || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    if (await P.confirm(t('leave'), { ok: t('leaveOk'), cancel: t('stay') })) { leaving = true; location.href = a.href; }
  });
  window.addEventListener('beforeunload', (e) => { if (anyDirty() && !leaving) { e.preventDefault(); e.returnValue = ''; } });
  wideQ.addEventListener('change', () => { if (files.a) render(); });

  render();
})();
