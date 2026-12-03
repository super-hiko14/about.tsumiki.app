// ── お問い合わせ: カテゴリを選んで、内容の前に「[カテゴリ]」を付けて送る ──
// 送り先は super-hiko14.com と同じ API(Vercel)。reCAPTCHA v3 で守っている
(function () {
  const API = 'https://sub.super-hiko14.com/api/contact';
  const SITE_KEY = '6LfsiZgsAAAAANQMq3doqNAMje_TpSltoO4JiI9T';
  const MAIL = 'info@tsumiki.app';
  const DRAFT_KEY = 'tsumiki_contact_draft';
  const MAX = 4500;

  const params = new URLSearchParams(location.search);
  const lang = params.get('lang') === 'en' ? 'en' : 'ja';
  const fromApp = params.get('from') === 'app';

  // 送る文の [カテゴリ] は、受け取る側が読みやすいようにいつも日本語
  const CATS = [
    { id: 'feature', sent: '機能の追加・改善のリクエスト',
      ja: { label: '機能の追加・改善のリクエスト', hint: '「こんな機能がほしい」「ここがこうだと使いやすい」など、思いついたままでどうぞ。' },
      en: { label: 'Feature request', hint: 'Something you wish the app could do, or something that could work better. Rough ideas are welcome.' },
      icon: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>' },
    { id: 'bug', sent: '不具合(バグ)の報告',
      ja: { label: '不具合(バグ)の報告', hint: '「どの画面で・何をしたら・どうなったか」を書いてもらえると、早く直せます。' },
      en: { label: 'Bug report', hint: 'Which screen, what you did, and what happened. That helps us fix it faster.' },
      icon: '<rect x="8" y="6" width="8" height="14" rx="4"/><path d="M19 7l-3 2"/><path d="M5 7l3 2"/><path d="M19 19l-3-2"/><path d="M5 19l3-2"/><path d="M20 13h-4"/><path d="M4 13h4"/><path d="M10 4l1 2"/><path d="M14 4l-1 2"/>' },
    { id: 'howto', sent: '使い方・困ったとき',
      ja: { label: '使い方・困ったとき', hint: 'やりたいことや、困っていることを教えてください。<a href="https://about.tsumiki.app/help/">HELP</a> にも答えがあるかもしれません。' },
      en: { label: 'How to use / Need help', hint: 'Tell us what you want to do or what is in your way. The <a href="https://about.tsumiki.app/help/">HELP</a> page may already have the answer.' },
      icon: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>' },
    { id: 'data', sent: 'データの保存・引き継ぎ',
      ja: { label: 'データの保存・引き継ぎ', hint: 'どの端末からどの端末へ移したいか、何が消えた・残っていないか などを書いてください。' },
      en: { label: 'Saving / moving data', hint: 'Which device you are moving from and to, or what went missing.' },
      icon: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>' },
    { id: 'feedback', sent: '感想・応援',
      ja: { label: '感想・応援', hint: 'ひとことでもうれしいです。' },
      en: { label: 'Feedback / Cheers', hint: 'Even a single line makes our day.' },
      icon: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.3l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>' },
    { id: 'other', sent: 'その他',
      ja: { label: 'その他', hint: 'なんでもどうぞ。' },
      en: { label: 'Other', hint: 'Anything else.' },
      icon: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>' }
  ];

  const T = {
    ja: {
      errCat: 'どれにあたるか選んでください(迷ったら「その他」で大丈夫です)',
      errMsg: '内容を入れてください',
      errEmail: 'メールアドレスを入れてください',
      errEmailBad: 'メールアドレスの形を確かめてください',
      sending: '送信中…',
      errSend: '送れませんでした。時間をおいてもう一度試すか、<a href="{mail}">メールで送る</a>こともできます。',
      errNet: 'ネットにつながっていないようです。つながってからもう一度送ってください。',
      noName: '(名前なし)',
      envApp: 'アプリから',
      screen: '画面'
    },
    en: {
      errCat: 'Pick the one that fits (when unsure, "Other" is fine)',
      errMsg: 'Write your message',
      errEmail: 'Enter your email address',
      errEmailBad: 'Check the email address',
      sending: 'Sending…',
      errSend: 'Could not send. Try again later, or <a href="{mail}">send it by email</a>.',
      errNet: 'You seem to be offline. Send it again once you are connected.',
      noName: '(no name)',
      envApp: 'from the app',
      screen: 'screen'
    }
  };
  const EN_TEXT = {
    theme: 'Toggle theme',
    lead: 'Features you want, bugs you found, questions, or just a quick note.<br>Anything about Tsumiki app is welcome.',
    catLabel: 'What is it about?',
    msgLabel: 'Message',
    envLabel: 'Also send my device info (helps us find the cause)',
    emailLabel: 'Email address',
    emailHint: 'Used only to reply to you.',
    nameLabel: 'Name / nickname',
    optional: 'optional',
    send: 'Send',
    privacy: 'By sending, you agree to the <a href="https://super-hiko14.com/privacypolicy" target="_blank" rel="noopener">Privacy Policy</a>.',
    doneTitle: 'Sent',
    doneText: 'Thank you! We read every message.<br>If it needs a reply, we will get back to you by email.',
    backToApp: 'Back to Tsumiki app',
    again: 'Send another'
  };
  const t = (k) => T[lang][k];

  const $ = (id) => document.getElementById(id);
  const form = $('contactForm');
  if (!form) return;
  const cats = $('contactCats'), msg = $('contactMessage'), email = $('contactEmail'), nameInput = $('contactName');
  const hint = $('contactHint'), count = $('contactCount'), statusEl = $('contactStatus');
  const envWrap = $('contactEnvWrap'), envCheck = $('contactEnv'), envPreview = $('contactEnvPreview');
  const submit = $('contactSubmit'), done = $('contactDone');
  let current = '';
  let appVersion = '';

  // 英語
  if (lang === 'en') {
    document.documentElement.lang = 'en';
    document.querySelectorAll('[data-i18n]').forEach(el => { const v = EN_TEXT[el.dataset.i18n]; if (v) el.innerHTML = v; });
    document.querySelectorAll('[data-i18n-html]').forEach(el => { const v = EN_TEXT[el.dataset.i18nHtml]; if (v) el.innerHTML = v; });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => { const v = EN_TEXT[el.dataset.i18nAria]; if (v) el.setAttribute('aria-label', v); });
  }
  count.textContent = `0 / ${MAX}`;

  // カテゴリのボタン
  cats.innerHTML = CATS.map(c => `
    <button type="button" class="contact-cat" role="radio" aria-checked="false" data-cat="${c.id}">
      <svg viewBox="0 0 24 24" aria-hidden="true">${c.icon}</svg>
      <span>${c[lang].label}</span>
    </button>`).join('');

  function selectCat(id, focus) {
    const c = CATS.find(x => x.id === id);
    if (!c) return;
    current = id;
    cats.querySelectorAll('.contact-cat').forEach(b => {
      const on = b.dataset.cat === id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    hint.innerHTML = c[lang].hint;
    envWrap.hidden = id !== 'bug' && id !== 'data';
    showError('catError', '');
    if (focus) cats.querySelector(`[data-cat="${id}"]`).focus();
    saveDraft();
  }
  cats.addEventListener('click', e => {
    const b = e.target.closest('.contact-cat');
    if (b) selectCat(b.dataset.cat);
  });
  // ラジオらしく矢印キーで動かせるように
  cats.addEventListener('keydown', e => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const i = Math.max(0, CATS.findIndex(c => c.id === current));
    const next = CATS[(i + keys[e.key] + CATS.length) % CATS.length];
    selectCat(next.id, true);
  });
  cats.querySelectorAll('.contact-cat').forEach((b, i) => { b.tabIndex = i === 0 ? 0 : -1; });

  // 使っている環境(不具合・データのときだけ。何を送るかはそのまま見せる)
  function envText() {
    const ua = navigator.userAgent;
    const os = /iPhone/.test(ua) ? 'iPhone'
      : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad'
      : /Android/.test(ua) ? 'Android'
      : /Windows/.test(ua) ? 'Windows'
      : /Mac OS X/.test(ua) ? 'Mac'
      : /CrOS/.test(ua) ? 'ChromeOS'
      : /Linux/.test(ua) ? 'Linux' : '?';
    const m = ua.match(/(Edg|OPR|SamsungBrowser|Firefox|FxiOS|CriOS|Chrome|Version)\/(\d+)/);
    const names = { Edg: 'Edge', OPR: 'Opera', SamsungBrowser: 'Samsung Internet', FxiOS: 'Firefox', CriOS: 'Chrome', Version: 'Safari' };
    const browser = m ? `${names[m[1]] || m[1]} ${m[2]}` : '?';
    const parts = [
      `ツミキapp ${appVersion || '?'}`,
      os, browser,
      `${t('screen')} ${screen.width}×${screen.height}`
    ];
    if (fromApp) parts.push(t('envApp'));
    return parts.join(' / ');
  }
  function renderEnv() { envPreview.textContent = envText(); envPreview.classList.toggle('off', !envCheck.checked); }
  envCheck.addEventListener('change', renderEnv);
  fetch('../changelog.json').then(r => r.json()).then(d => { if (d && d[0]) appVersion = d[0].version; renderEnv(); }).catch(renderEnv);
  renderEnv();

  // 文字数と、入力欄の高さ
  function onMsg() {
    count.textContent = `${msg.value.length} / ${MAX}`;
    count.classList.toggle('near', msg.value.length > MAX * 0.9);
    if (msg.value.trim()) showError('msgError', '');
    saveDraft();
  }
  msg.addEventListener('input', onMsg);
  email.addEventListener('input', () => { if (email.value.trim()) showError('emailError', ''); saveDraft(); });
  nameInput.addEventListener('input', saveDraft);

  // 書きかけを残しておく(閉じてしまっても消えない)
  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ cat: current, msg: msg.value, email: email.value, name: nameInput.value }));
    } catch (e) { }
  }
  function loadDraft() {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (!d) return;
      msg.value = d.msg || ''; email.value = d.email || ''; nameInput.value = d.name || '';
      if (d.cat) selectCat(d.cat);
    } catch (e) { }
  }
  loadDraft();
  // ?cat=bug のように、カテゴリを決めて開くこともできる
  if (params.get('cat')) selectCat(params.get('cat'));
  if (!current) hint.innerHTML = lang === 'en' ? 'Pick a topic above first.' : 'まず上から、近いものを選んでください。';
  onMsg();

  function showError(id, text) {
    const el = $(id);
    el.textContent = text;
    el.hidden = !text;
  }

  function buildMessage() {
    const c = CATS.find(x => x.id === current);
    let body = `[${c.sent}]\n${msg.value.trim()}`;
    if (!envWrap.hidden && envCheck.checked) body += `\n\n――――\n環境: ${envText()}`;
    body += `\n\n――――\n送信元: about.tsumiki.app/contact${fromApp ? '(アプリから)' : ''}`;
    return body;
  }

  function mailtoHref() {
    const c = CATS.find(x => x.id === current);
    return `mailto:${MAIL}?subject=${encodeURIComponent('[' + (c ? c.sent : 'お問い合わせ') + '] ツミキapp')}&body=${encodeURIComponent(current ? buildMessage() : msg.value)}`;
  }

  function validate() {
    let first = null;
    if (!current) { showError('catError', t('errCat')); first = first || cats.querySelector('.contact-cat'); }
    if (!msg.value.trim()) { showError('msgError', t('errMsg')); first = first || msg; }
    const e = email.value.trim();
    if (!e) { showError('emailError', t('errEmail')); first = first || email; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { showError('emailError', t('errEmailBad')); first = first || email; }
    else showError('emailError', '');
    if (first) first.focus();
    return !first;
  }

  function setStatus(html, kind) {
    statusEl.innerHTML = html;
    statusEl.className = 'contact-status' + (kind ? ' ' + kind : '');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setStatus('');
    if (!validate()) return;
    if (!navigator.onLine) { setStatus(t('errNet'), 'error'); return; }
    submit.disabled = true;
    const label = submit.querySelector('span');
    const orig = label.textContent;
    label.textContent = t('sending');
    try {
      if (!window.grecaptcha) throw new Error('recaptcha');
      await new Promise(r => grecaptcha.ready(r));
      const recaptchaToken = await grecaptcha.execute(SITE_KEY, { action: 'contact' });
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.value.trim(),
          name: nameInput.value.trim() || t('noName'),
          message: buildMessage(),
          recaptchaToken
        })
      });
      if (!res.ok) throw new Error('status ' + res.status);
      try { localStorage.removeItem(DRAFT_KEY); } catch (err) { }
      form.hidden = true;
      done.hidden = false;
      done.focus();
      window.scrollTo({ top: done.getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' });
    } catch (err) {
      setStatus(t('errSend').replace('{mail}', mailtoHref()), 'error');
    } finally {
      submit.disabled = false;
      label.textContent = orig;
    }
  });

  $('contactAgain').addEventListener('click', () => {
    msg.value = ''; current = '';
    cats.querySelectorAll('.contact-cat').forEach((b, i) => { b.classList.remove('active'); b.setAttribute('aria-checked', 'false'); b.tabIndex = i === 0 ? 0 : -1; });
    hint.innerHTML = lang === 'en' ? 'Pick a topic above first.' : 'まず上から、近いものを選んでください。';
    envWrap.hidden = true;
    onMsg();
    done.hidden = true;
    form.hidden = false;
    cats.querySelector('.contact-cat').focus();
  });
})();
