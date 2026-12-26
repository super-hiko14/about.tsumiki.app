const THEME_KEY = 'tsumiki_theme';
const DEFAULT_DOC_TITLE = document.title;

let blogPosts = [];
let blogCurrentTag = 'all';
let blogLoadError = '';
let helpCurrentCat = 'すべて';

function applyTheme(isDark) {
  document.body.classList.toggle('dark', isDark);
  document.body.classList.toggle('light', !isDark);
  const moonIcon = document.getElementById('moonIcon');
  const sunIcon = document.getElementById('sunIcon');
  if (moonIcon) moonIcon.style.display = isDark ? 'none' : '';
  if (sunIcon) sunIcon.style.display = isDark ? '' : 'none';
  const heroLogo = document.getElementById('heroLogo');
  if (heroLogo) {
    heroLogo.src = isDark
      ? 'https://tsumiki.app/tsumiki_logo_akarui.svg'
      : 'https://tsumiki.app/tsumiki_logo.svg';
  }
  const siteLogo = document.getElementById('siteLogo');
  if (siteLogo) {
    siteLogo.src = isDark
      ? 'https://tsumiki.app/tsumiki_logo_akarui.svg'
      : 'https://tsumiki.app/tsumiki_logo.svg';
  }
}

// Cookie をブロックしている Safari などでは localStorage にさわるだけで例外になる。
// ここで止まると、ブログ・変更履歴・ヘルプまで何も出なくなるので、読めないときは無いものとして続ける
function readStoredTheme() {
  try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; }
}

function initTheme() {
  const saved = readStoredTheme();
  if (saved === 'dark') {
    applyTheme(true);
  } else if (saved === 'light') {
    applyTheme(false);
  } else {
    applyTheme(false);
  }
}

function toggleTheme() {
  const isDark = !document.body.classList.contains('dark');
  applyTheme(isDark);
  try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch (e) { }
}

// タグの名前(posts.json で tagLabel を省略したときに使う)
const BLOG_TAG_LABELS = { update: 'アップデート', tips: '使い方', dev: '開発日誌' };
const BLOG_NEW_DAYS = 14;

function parseBlogDate(str) {
  const m = /^(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})/.exec(String(str || ''));
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}

function isBlogPostNew(post) {
  const d = parseBlogDate(post.date);
  if (!d) return false;
  const age = Date.now() - d.getTime();
  return age >= 0 && age < BLOG_NEW_DAYS * 86400000;
}

function stripTags(html) {
  return String(html || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

// posts.json の1記事を、表示に使う形にそろえる(省略できる項目をここで埋める)
function normalizeBlogPost(p) {
  const post = Object.assign({}, p);
  post.tagLabel = post.tagLabel || BLOG_TAG_LABELS[post.tag] || 'お知らせ';
  if (!post.excerpt) {
    // 本文の最初の段落から作る(記事の中では本文と重なるので出さない)
    const html = getBlogBodyHtml(post);
    const firstP = /<p[^>]*>([\s\S]*?)<\/p>/.exec(html);
    const text = stripTags(firstP ? firstP[1] : html);
    post.autoExcerpt = true;
    post.excerpt = text.length > 80 ? text.slice(0, 80) + '…' : text;
  }
  return post;
}

function renderBlogPosts(tag) {
  const grid = document.getElementById('blogGrid');
  if (!grid) return;
  if (blogLoadError) {
    grid.innerHTML = `<div class="empty-state">${blogLoadError}</div>`;
    return;
  }
  const filtered = tag === 'all' ? blogPosts : blogPosts.filter(p => p.tag === tag);
  if (filtered.length === 0) {
    grid.innerHTML = '<div class="empty-state">記事がまだありません。<br>近日公開予定です。</div>';
    return;
  }
  grid.innerHTML = filtered.map((p, i) => {
    const postIndex = blogPosts.indexOf(p);
    return `
      <div class="blog-entry" id="post-${i}">
        <div class="blog-header" data-post-index="${postIndex}">
          <div class="blog-head-main">
            <div class="blog-meta">
              ${isBlogPostNew(p) ? '<span class="blog-new">NEW</span>' : ''}
              <span class="blog-tag">${p.tagLabel}</span>
              <span class="blog-date">${p.date || ''}</span>
            </div>
            <div class="blog-title">${p.title}</div>
            <div class="blog-excerpt">${p.excerpt || ''}</div>
          </div>
          <button class="blog-read-btn" aria-label="${stripTags(p.title)} を読む">
            読む
            <svg viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// 記事のないタグは隠し、あるタグには件数を出す
function updateBlogTagFilter() {
  const tagFilter = document.getElementById('tagFilter');
  if (!tagFilter) return;
  tagFilter.querySelectorAll('.nav-pill[data-tag]').forEach(btn => {
    const tag = btn.getAttribute('data-tag');
    const n = tag === 'all' ? blogPosts.length : blogPosts.filter(p => p.tag === tag).length;
    if (tag !== 'all') btn.hidden = n === 0;
    let count = btn.querySelector('.tag-count');
    if (!count) {
      count = document.createElement('span');
      count.className = 'tag-count';
      btn.appendChild(count);
    }
    count.textContent = n;
  });
}

// 本文の行の中: **太字** / [文字](URL) / `コード`
function blogInline(text) {
  return String(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
      const external = /^https?:\/\//.test(url) && !/^https?:\/\/(about\.)?tsumiki\.app/.test(url);
      return `<a href="${url}"${external ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
    });
}

// "body" を HTML にする。空行で段落を分ける
//   ## 見出し / ### 小見出し / - 箇条書き / 1. 番号 / > 引用 / ![説明](画像のURL)
function blogMarkdownToHtml(src) {
  const blocks = String(src || '').replace(/\r\n?/g, '\n').split(/\n{2,}/);
  return blocks.map(block => {
    const lines = block.split('\n').filter(l => l.trim() !== '');
    if (!lines.length) return '';
    const first = lines[0].trim();
    if (/^###\s+/.test(first)) return `<h4>${blogInline(first.replace(/^###\s+/, ''))}</h4>`;
    if (/^##\s+/.test(first)) return `<h3>${blogInline(first.replace(/^##\s+/, ''))}</h3>`;
    const img = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(first);
    if (img && lines.length === 1) {
      return `<figure><img src="${img[2]}" alt="${img[1]}" loading="lazy">${img[1] ? `<figcaption>${img[1]}</figcaption>` : ''}</figure>`;
    }
    if (lines.every(l => /^\s*[-・]\s+/.test(l))) {
      return '<ul>' + lines.map(l => `<li>${blogInline(l.replace(/^\s*[-・]\s+/, ''))}</li>`).join('') + '</ul>';
    }
    if (lines.every(l => /^\s*\d+[.)]\s+/.test(l))) {
      return '<ol>' + lines.map(l => `<li>${blogInline(l.replace(/^\s*\d+[.)]\s+/, ''))}</li>`).join('') + '</ol>';
    }
    if (lines.every(l => /^\s*>\s?/.test(l))) {
      return `<blockquote>${lines.map(l => blogInline(l.replace(/^\s*>\s?/, ''))).join('<br>')}</blockquote>`;
    }
    const isFootnote = /^([¹²³⁴⁵⁶⁷⁸⁹†‡§]|\*\s)/.test(first);
    return `<p${isFootnote ? ' class="footnote"' : ''}>${lines.map(blogInline).join('<br>')}</p>`;
  }).join('');
}

function getBlogBodyHtml(post) {
  if (post.contentHtml) return post.contentHtml;
  if (typeof post.body === 'string') return blogMarkdownToHtml(post.body);
  if (Array.isArray(post.body)) return blogMarkdownToHtml(post.body.join('\n'));
  return (post.content || []).map(line => {
    const isFootnote = /^([¹²³⁴⁵⁶⁷⁸⁹†‡§]|\*\s)/.test(line);
    return `<p${isFootnote ? ' class="footnote"' : ''}>${line}</p>`;
  }).join('');
}

function resolveBlogPostByParam(param) {
  const normalized = (param || '').trim();
  if (!normalized) return null;
  const byId = blogPosts.find(p => {
    if (!p.id) return false;
    const idStr = String(p.id);
    return idStr === normalized || idStr.replace(/^0+/, '') === normalized;
  });
  if (byId) return { post: byId, index: blogPosts.indexOf(byId) };
  if (/^\d+$/.test(normalized)) {
    const index = Number(normalized) - 1;
    if (index >= 0 && index < blogPosts.length) {
      return { post: blogPosts[index], index };
    }
  }
  return null;
}

function updateBlogQueryParam(value) {
  const url = new URL(location.href);
  if (value) {
    url.searchParams.set('post', value);
  } else {
    url.searchParams.delete('post');
  }
  history.replaceState(null, '', url.toString());
}

const _origOpenBlogModal = typeof openBlogModal === 'function' ? openBlogModal : null;
function openBlogModal(post, index, updateUrl) {
  const modal = document.getElementById('blogModal');
  if (!modal) return;
 
  const tag    = document.getElementById('blogModalTag');
  const date   = document.getElementById('blogModalDate');
  const title  = document.getElementById('blogModalTitle');
  const excerpt = document.getElementById('blogModalExcerpt');
  const body   = document.getElementById('blogModalBody');
  const closeBtn = modal.querySelector('.blog-modal-close');
 
  if (tag)    tag.textContent    = post.tagLabel || '';
  if (date)   date.textContent   = post.date || '';
  if (title)  title.textContent  = post.title || '';
  if (excerpt) {
    excerpt.textContent = post.autoExcerpt ? '' : (post.excerpt || '');
    excerpt.hidden = !excerpt.textContent;
  }
  if (body)   body.innerHTML     = getBlogBodyHtml(post);
 
  // 戻るボタンにアイコンを追加（初回のみ）
  if (closeBtn && !closeBtn.querySelector('svg')) {
    modal.querySelectorAll('.blog-modal-close').forEach(btn => { btn.innerHTML =
      `<svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
       </svg>一覧へ戻る`; });
  }
 
  renderBlogModalNav(index);
  if (post.title) document.title = `${stripTags(post.title)} — Blog — ツミキapp`;
 
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  modal.scrollTop = 0;
 
  if (updateUrl) {
    const postParam = post.id ? String(post.id) : String(index + 1);
    updateBlogQueryParam(postParam);
  }
}


// 記事の下の「前の記事 / 次の記事」(一覧と同じ、新しい順)
function renderBlogModalNav(index) {
  const nav = document.getElementById('blogModalNav');
  if (!nav) return;
  const newer = blogPosts[index - 1];
  const older = blogPosts[index + 1];
  const btn = (post, i, cls, label) => post
    ? `<button type="button" class="blog-nav-btn ${cls}" data-post-index="${i}"><span class="blog-nav-label">${label}</span><span class="blog-nav-title">${post.title}</span></button>`
    : '';
  nav.innerHTML = btn(older, index + 1, 'prev', '← 前の記事') + btn(newer, index - 1, 'next', '次の記事 →');
  nav.hidden = !newer && !older;
}

function closeBlogModal(updateUrl) {
  const modal = document.getElementById('blogModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  document.title = DEFAULT_DOC_TITLE;
  if (updateUrl) updateBlogQueryParam('');
}

function openBlogModalFromQuery() {
  const param = new URLSearchParams(location.search).get('post');
  if (!param) return;
  const result = resolveBlogPostByParam(param);
  if (result) openBlogModal(result.post, result.index, false);
}

function toggleBlogPost(i) {
  const entry = document.getElementById(`post-${i}`);
  if (entry) entry.classList.toggle('open');
}

function filterBlogTag(tag, btn) {
  blogCurrentTag = tag;
  document.querySelectorAll('#tagFilter .nav-pill').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderBlogPosts(tag);
}

async function initBlog() {
  const grid = document.getElementById('blogGrid');
  if (!grid) return;
  grid.innerHTML = '<div class="empty-state">読み込み中...</div>';
  try {
    const postsUrl = new URL('posts.json', location.href).toString();
    const res = await fetch(postsUrl, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    // 日付の新しい順に並べ、省略された項目を埋める
    blogPosts = (Array.isArray(data) ? data : (data.posts || []))
      .filter(p => p && p.title && !p.draft)
      .map(normalizeBlogPost)
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    blogLoadError = '';
  } catch (err) {
    blogPosts = [];
    blogLoadError = 'posts.json の読み込みに失敗しました。URLを確認してください。';
  }
  updateBlogTagFilter();
  renderBlogPosts(blogCurrentTag);
  openBlogModalFromQuery();
}

function bindBlogEvents() {
  const tagFilter = document.getElementById('tagFilter');
  if (tagFilter) {
    tagFilter.addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-pill[data-tag]');
      if (!btn) return;
      filterBlogTag(btn.getAttribute('data-tag'), btn);
    });
  }

  const grid = document.getElementById('blogGrid');
  if (grid) {
    grid.addEventListener('click', (e) => {
      const header = e.target.closest('.blog-header');
      if (!header) return;
      const postIndex = Number(header.getAttribute('data-post-index'));
      if (!Number.isNaN(postIndex) && blogPosts[postIndex]) {
        openBlogModal(blogPosts[postIndex], postIndex, true);
      }
    });
  }

  const modal = document.getElementById('blogModal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      const closer = e.target.closest('[data-modal-close="true"]');
      if (closer) { closeBlogModal(true); return; }
      const navBtn = e.target.closest('.blog-nav-btn');
      if (navBtn) {
        const i = Number(navBtn.getAttribute('data-post-index'));
        if (blogPosts[i]) openBlogModal(blogPosts[i], i, true);
        return;
      }
      const copyBtn = e.target.closest('#blogCopyLink');
      if (copyBtn && navigator.clipboard) {
        navigator.clipboard.writeText(location.href).then(() => {
          const label = copyBtn.querySelector('span');
          if (!label) return;
          label.textContent = 'コピーしました';
          clearTimeout(copyBtn._t);
          copyBtn._t = setTimeout(() => { label.textContent = 'リンクをコピー'; }, 1800);
        });
      }
    });
    document.addEventListener('keydown', (e) => {
      // 記事を開いていないときの Esc で、URL の ?post= やタイトルを書きかえない
      if (e.key === 'Escape' && modal.classList.contains('open')) closeBlogModal(true);
    });
  }
}

let CHANGELOG_VERSIONS = [];

function changelogBadgeClass(type) {
  return type === 'major' ? 'badge-major' : type === 'minor' ? 'badge-minor' : 'badge-patch';
}
function changelogBadgeLabel(type) {
  return type === 'major' ? 'Major' : type === 'minor' ? 'Minor' : 'Patch';
}
function changelogTagClass(tag) {
  return 'tag-' + tag;
}
function changelogTagLabel(tag) {
  return { add:'追加', fix:'修正', change:'変更', remove:'削除' }[tag] || tag;
}

// v1.21.0A のように末尾に英字が付いた版は、元の版(v1.21.0)と1枚のカードにまとめる
function changelogBaseVersion(version) {
  const m = /^(v\d+(?:\.\d+)+)[A-Z]+$/.exec(version);
  return m ? m[1] : version;
}

function changelogGroups() {
  const groups = [];
  const byBase = {};
  CHANGELOG_VERSIONS.forEach(v => {
    const base = changelogBaseVersion(v.version);
    if (!byBase[base]) {
      byBase[base] = { base, versions: [] };
      groups.push(byBase[base]);
    }
    byBase[base].versions.push(v);
  });
  // カードの中は古い順(元の版 → A → B …)に並べる
  groups.forEach(g => g.versions.reverse());
  return groups;
}

// 1項目: 端的な1行。説明(note)があるものだけ、押すと開く折りたたみにする
function changelogItemHtml(item, noteOpen) {
  if (!item.tag) {
    // タグのない行: 「---」は区切り線、それ以外はメモ
    return item.text === '---'
      ? '<div class="cl-divider" role="separator"></div>'
      : `<p class="cl-memo">${item.text}</p>`;
  }
  const tag = `<span class="cl-tag ${changelogTagClass(item.tag)}">${changelogTagLabel(item.tag)}</span>`;
  if (!item.note) {
    return `
        <div class="cl-item">
          ${tag}
          <span class="cl-item-text">${item.text}</span>
        </div>`;
  }
  return `
        <div class="cl-item cl-item-${item.tag}">
          ${tag}
          <details class="cl-more"${noteOpen ? ' open' : ''}>
            <summary><span class="cl-item-text">${item.text}</span><span class="cl-more-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg></span></summary>
            <div class="cl-note"><div class="cl-note-body">${item.note}</div></div>
          </details>
        </div>`;
}

function changelogItemsHtml(v) {
  return `
    <p class="cl-summary">${v.summary}</p>
    <div class="cl-items">
      ${v.items.map(item => changelogItemHtml(item)).join('')}
    </div>`;
}

// ── 絞り込み(キーワード・種類) ──
const CL_FILTER = { q: '', tag: '' };

function clPlain(html) {
  const d = document.createElement('div');
  d.innerHTML = html || '';
  return (d.textContent || '').toLowerCase();
}

function clNormalizeQuery(q) {
  return (q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
}

// すべての言葉を含むものだけ(スペースで区切ると AND)
function clMatches(text, words) {
  return words.every(w => text.includes(w));
}

// 説明(note)の中の言葉でも見つかるように
function clItemMatches(item, words, tag) {
  if (tag && item.tag !== tag) return false;
  if (!item.tag && (tag || words.length)) return false;
  return !words.length || clMatches(clPlain(item.text) + ' ' + clPlain(item.note), words);
}

// 1行には無く、説明にだけある言葉で見つかったときは、説明を開いて見せる
function clNoteHit(item, words) {
  return !!(words.length && item.note && !clMatches(clPlain(item.text), words));
}

// 見つかった言葉に印を付ける(リンクなどの HTML は壊さないよう、文字の部分だけを見る)
function clHighlight(root, words) {
  if (!words.length) return;
  const re = new RegExp('(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(node => {
    if (!re.test(node.nodeValue)) return;
    re.lastIndex = 0;
    const frag = document.createDocumentFragment();
    node.nodeValue.split(re).forEach((part, i) => {
      if (!part) return;
      if (i % 2 === 1) {
        const m = document.createElement('mark');
        m.className = 'cl-mark';
        m.textContent = part;
        frag.appendChild(m);
      } else {
        frag.appendChild(document.createTextNode(part));
      }
    });
    node.parentNode.replaceChild(frag, node);
  });
}

function renderChangelogFiltered(tl) {
  const words = clNormalizeQuery(CL_FILTER.q);
  const tag = CL_FILTER.tag;
  let hitCount = 0;
  let versionCount = 0;
  const html = changelogGroups().map((g, i) => {
    const hits = g.versions.map(v => {
      const items = v.items.filter(item => clItemMatches(item, words, tag));
      const summaryHit = !tag && words.length && clMatches(clPlain(v.summary), words);
      return { v, items, summaryHit };
    }).filter(h => h.items.length || h.summaryHit);
    if (!hits.length) return '';
    versionCount += hits.length;
    hitCount += hits.reduce((n, h) => n + h.items.length, 0);
    const latest = g.versions[g.versions.length - 1];
    const main = g.versions.find(v => v.version === g.base) || g.versions[0];
    const sub = g.versions.length > 1 ? `<span class="cl-version-sub">〜${latest.version === g.base ? '' : latest.version.slice(g.base.length)}</span>` : '';
    return `
    <div class="cl-entry cl-filtered open" id="entry-${i}">
      <div class="cl-header" data-index="${i}">
        <span class="cl-version">${g.base}${sub}</span>
        <span class="cl-badge ${changelogBadgeClass(main.type)}">${changelogBadgeLabel(main.type)}</span>
        <span class="cl-date">${latest.date}</span>
        <svg class="cl-chevron" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
      <div class="cl-body">
        ${hits.map(h => `
        <div class="cl-hit-version">
          ${g.versions.length > 1 ? `<div class="cl-subhead"><span>${h.v.version}</span><span class="cl-subhead-date">${h.v.date}</span></div>` : ''}
          ${h.summaryHit ? `<p class="cl-summary">${h.v.summary}</p>` : '<div style="height:16px"></div>'}
          <div class="cl-items">
            ${h.items.map(item => changelogItemHtml(item, clNoteHit(item, words))).join('')}
          </div>
        </div>`).join('')}
      </div>
    </div>`;
  }).join('');
  tl.innerHTML = html || `<div class="cl-empty">見つかりませんでした。<br>ほかの言葉や、「すべて」で探してみてください。</div>`;
  tl.querySelectorAll('.cl-item-text, .cl-note, .cl-summary').forEach(el => clHighlight(el, words));
  const result = document.getElementById('clResult');
  if (result) result.textContent = html ? `${versionCount}つの版で ${hitCount}件 見つかりました` : '';
}

function updateChangelogTagCounts() {
  const words = clNormalizeQuery(CL_FILTER.q);
  document.querySelectorAll('.cl-tag-btn[data-tag]').forEach(btn => {
    const t = btn.getAttribute('data-tag');
    const c = btn.querySelector('.cl-tag-count');
    if (!c || !t) return;
    let n = 0;
    CHANGELOG_VERSIONS.forEach(v => v.items.forEach(item => { if (clItemMatches(item, words, t)) n++; }));
    c.textContent = CHANGELOG_VERSIONS.length ? String(n) : '';
  });
}

// 今の絞り込みを URL に残す(そのまま共有できるように)
function syncChangelogUrl() {
  try {
    const url = new URL(location.href);
    if (CL_FILTER.q.trim()) url.searchParams.set('q', CL_FILTER.q.trim()); else url.searchParams.delete('q');
    if (CL_FILTER.tag) url.searchParams.set('tag', CL_FILTER.tag); else url.searchParams.delete('tag');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  } catch (e) { }
}

function bindChangelogFilter() {
  const input = document.getElementById('clSearch');
  const tags = document.getElementById('clTagFilter');
  if (!input || !tags) return;
  const clear = document.getElementById('clSearchClear');
  try {
    const params = new URLSearchParams(location.search);
    CL_FILTER.q = params.get('q') || '';
    const t = params.get('tag') || '';
    CL_FILTER.tag = ['add', 'change', 'fix', 'remove'].includes(t) ? t : '';
  } catch (e) { }
  input.value = CL_FILTER.q;
  const syncTagButtons = () => tags.querySelectorAll('.cl-tag-btn').forEach(b => {
    const on = b.getAttribute('data-tag') === CL_FILTER.tag;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
  });
  syncTagButtons();
  if (clear) clear.hidden = !CL_FILTER.q;
  let timer = null;
  input.addEventListener('input', () => {
    if (clear) clear.hidden = !input.value;
    clearTimeout(timer);
    timer = setTimeout(() => { CL_FILTER.q = input.value; renderChangelog(); syncChangelogUrl(); }, 150);
  });
  input.addEventListener('keydown', e => { if (e.key === 'Escape' && input.value) { input.value = ''; input.dispatchEvent(new Event('input')); } });
  if (clear) clear.addEventListener('click', () => { input.value = ''; input.dispatchEvent(new Event('input')); input.focus(); });
  tags.addEventListener('click', e => {
    const btn = e.target.closest('.cl-tag-btn');
    if (!btn) return;
    const t = btn.getAttribute('data-tag');
    // 選んでいる種類をもう一度押したら「すべて」に戻す
    CL_FILTER.tag = CL_FILTER.tag === t ? '' : t;
    syncTagButtons();
    renderChangelog();
    syncChangelogUrl();
  });
}

function renderChangelog() {
  const tl = document.getElementById('timeline');
  if (!tl) return;
  updateChangelogTagCounts();
  if (CL_FILTER.q.trim() || CL_FILTER.tag) {
    renderChangelogFiltered(tl);
    return;
  }
  const result = document.getElementById('clResult');
  if (result) result.textContent = '';
  tl.innerHTML = changelogGroups().map((g, i) => {
    const list = g.versions;
    const latest = list[list.length - 1];
    const main = list.find(v => v.version === g.base) || list[0];
    const open = list.some(v => v.open);
    if (list.length === 1) {
      return `
    <div class="cl-entry${open ? ' open' : ''}" id="entry-${i}">
      <div class="cl-header" data-index="${i}">
        <span class="cl-version">${main.version}</span>
        <span class="cl-badge ${changelogBadgeClass(main.type)}">${changelogBadgeLabel(main.type)}</span>
        <span class="cl-date">${main.date}</span>
        <svg class="cl-chevron" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
      <div class="cl-body">${changelogItemsHtml(main)}
      </div>
    </div>`;
    }
    const subLabel = v => v.version === g.base ? g.base.replace(/^v/, '') : v.version.slice(g.base.length);
    const last = list.length - 1;
    return `
    <div class="cl-entry cl-group${open ? ' open' : ''}" id="entry-${i}">
      <div class="cl-header" data-index="${i}">
        <span class="cl-version">${g.base}<span class="cl-version-sub">〜${subLabel(latest)}</span></span>
        <span class="cl-badge ${changelogBadgeClass(main.type)}">${changelogBadgeLabel(main.type)}</span>
        <span class="cl-date">${latest.date}</span>
        <svg class="cl-chevron" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
      <div class="cl-body">
        <div class="cl-subtabs" role="tablist">
          ${list.map((v, j) => `<button type="button" class="cl-subtab${j === last ? ' active' : ''}" role="tab" aria-selected="${j === last}" data-index="${i}" data-sub="${j}">${subLabel(v)}</button>`).join('')}
        </div>
        ${list.map((v, j) => `
        <div class="cl-subpanel" data-sub="${j}"${j === last ? '' : ' hidden'}>
          <div class="cl-subhead"><span>${v.version}</span><span class="cl-subhead-date">${v.date}</span></div>
          ${changelogItemsHtml(v)}
        </div>`).join('')}
      </div>
    </div>`;
  }).join('');
}

function bindChangelogEvents() {
  const timeline = document.getElementById('timeline');
  if (!timeline) return;
  timeline.addEventListener('click', (e) => {
    const more = e.target.closest('.cl-more > summary');
    if (more) {
      // 説明の中のリンクなどはそのまま。1行を押したら説明を開け閉めする
      e.preventDefault();
      toggleChangelogNote(more.parentElement);
      return;
    }
    const tab = e.target.closest('.cl-subtab');
    if (tab) {
      const entry = document.getElementById(`entry-${tab.getAttribute('data-index')}`);
      if (!entry) return;
      const sub = tab.getAttribute('data-sub');
      entry.querySelectorAll('.cl-subtab').forEach(t => {
        const on = t === tab;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on);
      });
      entry.querySelectorAll('.cl-subpanel').forEach(p => { p.hidden = p.getAttribute('data-sub') !== sub; });
      return;
    }
    const header = e.target.closest('.cl-header');
    if (!header) return;
    const index = header.getAttribute('data-index');
    const entry = document.getElementById(`entry-${index}`);
    if (entry) toggleChangelogEntry(entry);
  });
}

// 項目の説明を、高さを伸び縮みさせて開け閉めする
function toggleChangelogNote(details) {
  const note = details.querySelector('.cl-note');
  const opening = !details.open;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (note && note._anim) { note._anim.cancel(); note._anim = null; }
  if (!note || typeof note.animate !== 'function' || reduce) {
    details.open = opening;
    return;
  }
  if (opening) details.open = true;
  const h = note.getBoundingClientRect().height + 'px';
  details.classList.toggle('closing', !opening);
  note.style.overflow = 'hidden';
  const frames = opening
    ? [{ height: '0px', opacity: 0 }, { height: h, opacity: 1 }]
    : [{ height: h, opacity: 1 }, { height: '0px', opacity: 0 }];
  const anim = note.animate(frames, { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  note._anim = anim;
  anim.onfinish = () => {
    if (note._anim !== anim) return;
    note._anim = null;
    note.style.overflow = '';
    details.classList.remove('closing');
    if (!opening) details.open = false;
  };
}

// カードの中身を、高さを伸び縮みさせて開け閉めする
function toggleChangelogEntry(entry) {
  const body = entry.querySelector('.cl-body');
  const opening = !entry.classList.contains('open');
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!body || typeof body.animate !== 'function' || reduce) {
    entry.classList.toggle('open', opening);
    return;
  }
  // 途中で押し直しても、今見えている高さから続ける
  const cs = getComputedStyle(body);
  const from = { height: cs.display === 'none' ? '0px' : body.getBoundingClientRect().height + 'px', paddingBottom: cs.display === 'none' ? '0px' : cs.paddingBottom, opacity: cs.display === 'none' ? 0 : cs.opacity };
  if (body._anim) body._anim.cancel();
  entry.classList.toggle('open', opening);
  entry.classList.toggle('closing', !opening);
  const full = getComputedStyle(body).paddingBottom;
  const to = opening
    ? { height: body.getBoundingClientRect().height + 'px', paddingBottom: full, opacity: 1 }
    : { height: '0px', paddingBottom: '0px', opacity: 0 };
  body.style.overflow = 'hidden';
  const anim = body.animate([from, to], { duration: 280, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  body._anim = anim;
  anim.onfinish = () => {
    if (body._anim !== anim) return;
    body._anim = null;
    entry.classList.remove('closing');
    body.style.overflow = '';
  };
}

function bindThemeButton() {
  const toggle = document.getElementById('themeToggle');
  if (!toggle) return;
  toggle.addEventListener('click', toggleTheme);
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  bindThemeButton();
  bindBlogEvents();
  bindChangelogEvents();
  bindChangelogFilter();
  initBlog();
  initHelp();
  var scriptTag = document.querySelector('script[src*="script.js"]');
  var changelogUrl = scriptTag
    ? scriptTag.src.replace(/\/script\.js(\?.*)?$/, '/changelog.json')
    : '/changelog.json';
  fetch(changelogUrl)
    .then(r => r.json())
    .then(data => {
      CHANGELOG_VERSIONS = data;
      renderChangelog();
      renderHomeNewsUpdate();
    })
    .catch(() => renderChangelog());
  initHomeNewsBlog(scriptTag ? scriptTag.src.replace(/\/script\.js(\?.*)?$/, '/blog/posts.json') : '/blog/posts.json');
});

// ── トップの「お知らせ」: 最新のアップデートとブログを自動で出す ──
function setHomeNews(el, title, date, href) {
  if (!el) return;
  const t = el.querySelector('.news-title');
  if (t) t.innerHTML = title;
  if (date) {
    let d = el.querySelector('.news-date');
    if (!d) {
      d = document.createElement('span');
      d.className = 'news-date';
      el.insertBefore(d, el.querySelector('.news-arrow'));
    }
    d.textContent = date;
  }
  if (href) el.href = href;
}

function renderHomeNewsUpdate() {
  const el = document.getElementById('homeNewsUpdate');
  const v = CHANGELOG_VERSIONS[0];
  if (!el || !v) return;
  setHomeNews(el, `${v.version} — ${String(v.summary || '').replace(/^概要[:：]\s*/, '')}`, v.date);
}

async function initHomeNewsBlog(url) {
  const el = document.getElementById('homeNewsBlog');
  if (!el) return;
  try {
    const res = await fetch(url, { cache: 'no-store' });
    const data = await res.json();
    const post = (Array.isArray(data) ? data : (data.posts || []))
      .filter(p => p && p.title && !p.draft)
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
    if (!post) return;
    const param = post.id ? String(post.id) : '';
    setHomeNews(el, post.title, post.date, param ? `https://about.tsumiki.app/blog/?post=${encodeURIComponent(param)}` : null);
  } catch (e) { /* 読み込めなければ「ブログを見る」のまま */ }
}

const HELP_QA = [
  {cat:'タイマー', q:'大前提、どうやって使うの?', a:'まず最初にアクセスしたときに大きい00:00:00と色々なnavや入力欄、フォーカスモードのON/OFF、テーマカラー色のタイマースタートボタンが目立つでしょう。タイマースタートボタンを押しスタートすると中央で目立っている00:00:00がストップウォッチとして動き始めます。動いている間は一時停止ボタンと終了ボタンが出るので、そこから休んだり終わったりできます。「グループを選択」で教科の名前をつけておくと、後のメモになります。フォーカスモードをONにすると、集中時間と休憩時間を自動で切り替えることができます。テーマカラーは設定から変えられます。'},
  {cat:'タイマー', q:'大前提、どうやって使うの? Part2', a:'統計ボタンを開くと総勉強時間、連続日数、総セッション数、グループごとの総勉強時間などが見れます。名前の通りですね!!!!!!リストを開くと今までの記録がずらっと見れます。グループ名で絞り込んだり、記録を削除したりもできます。グループ名ミスったぁ...バナナにしちまったぁ☆....ってときもご安心ください。記録カードを選択して「編集」からグループを変えられます(記録時間はそのままです)。「編集」が出ないときは「設定 → 記録」の「記録の手動入力と編集」をONにしてください。ほかにもリストでは絞り込み以外にも並び替えなどまあまああります。'},
  {cat:'タイマー', q:'タイマーを閉じてしまっても大丈夫?', a:'大丈夫です。開始時刻をブラウザに保存しているため、再度開くと経過時間が自動で復元されます。一時停止したまま閉じたときは、止まったままで待っています。'},
  {cat:'タイマー', q:'フォーカスモードって何?', a:'ポモドーロテクニックをベースにした機能です。集中時間が終わると自動で休憩に切り替わり、<span class="text-link tuuti">通知音</span>でお知らせします。時間は「設定 → タイマー」で変更できます。'},
  {cat:'タイマー', q:'グループ名を入れるとどうなる?', a:'統計画面やリスト画面でグループ別に記録を絞り込んだり集計できます。入力しなくても記録は保存されます。'},
  {cat:'データ', q:'データはどこに保存される?', a:'ブラウザの中(ローカルストレージとIndexedDB)に保存されます。記録やToDoの中身がサーバーに送られることはありません。ただし「設定 → 通知」の「閉じていてもToDoを通知する」をONにしたときだけ、通知する時刻(ToDoの文字は送りません)を通知サーバーに預けます。ブラウザのデータ消去で消えるため、定期的なエクスポートをおすすめします。また、より良くするために Google アナリティクスで、開いたページや使った機能の回数など使われ方だけを匿名で集計しています(記録の中身は送りません)。'},
  {cat:'データ', q:'別のデバイスにデータを移したい', a:'「設定 → その他」の「データをエクスポート」でJSONファイルを保存し、移行先で「データをインポート」を選んで読み込むとデータを引き継げます。移行先に今あるものへ「足す」か、「置きかえる」かを選べます(5分以内なら元に戻せます)。PCからスマホへは「スマホへ移す(QRコード)」でQRコードを出して、スマホで読み取るだけでも移せます(データはQRコードの中に入っていて、サーバーには送られません)。'},
  {cat:'データ', q:'誤って履歴を削除してしまった', a:'消してから5分以内なら、画面の下に出る「元に戻す」か、「設定 → その他」の「元に戻せる操作」から戻せます。それより前に消したものは戻せないので、定期的にエクスポートしてバックアップを取っておくことをおすすめします。'},
  {cat:'データ', q:'あとからグループ名を変更したい', a:'「設定 → 記録」に「グループ管理」があります。グループ名を一括で変えたり、まとめたり、削除したりできます。グループを削除しても記録自体は消えず、グループなし(未分類)の状態になります。'},
  {cat:'音楽', q:'音楽ってなに?', a:'その名の通り音楽を再生できます。はじめはOFFなので「設定 → 基本」の「使う機能」でONにしてください。手元に保存した曲のファイルをぶち込んで、プレイリストを作って流せます。フリー素材でもサウンドトラックでもどうぞ。YouTubeの動画も、設定でONにすれば流せるようになりました(下の質問へ)。'},
  {cat:'音楽', q:'<a href="https://youtube.com" class="text-link">YouTube</a>の音楽は追加できる?', a:'なんと!!対応しました!!! デフォルトだとOFFなので「設定 → 音楽」の「音楽にYoutube動画を追加」をONにしてくださいね(音楽そのものがOFFの人は、先に「設定 → 基本」の「使う機能」でONに)。'},
  {cat:'音楽', q:'音楽が再生できない/途中で止まる', a:'対応フォーマットはmp3 / wav / flac / m4a / aac / ogg / webm / opus と、mp4 / mov / m4v などの動画ファイルです。ページを更新して止まったときは、画面をどこかタップすると続きから流れます(「設定 → 音楽」の「更新後に画面タップで音楽を自動再開」。はじめからONです)。私の経験ではどこかの誰かさんがCDからPCに取り込んだものをmp4にしている人を見たことがあります^^ 誰でしょうね?(今はmp4も流せます)'},
  {cat:'音楽', q:'更新したら曲がなくなった', a:'IndexedDBに自動保存されますが、ブラウザのデータ消去やプライベートモードでは消えます。一部のブラウザ設定によっても保存できない場合があります。'},
  {cat:'ToDo', q:'ToDoってなに?', a:'簡単に言うとやることリストです。チェックマークを付けて完了したなどを手軽にできるリストですね。勉強のタスク管理に使ったり、今日やることを書いておいたり、何かのリストを作るのに使えます。はじめはOFFなので「設定 → 基本」の「使う機能」でONにしてください。'},
  {cat:'ToDo', q:'ToDoはリロードしても消えない?', a:'ローカルストレージに保存されるため、リロード後も残ります。ただしブラウザのデータ消去で消えます。'},
  {cat:'ToDo', q:'日付や締め切りを決めたい', a:'タスクを入力すると出てくる「日付なし」のボタンから、「1日・期間・締め切り・複数の日」を選んで、その場のカレンダーを押すだけで決まります。「今日」「明日」「1週間後」のボタンでもすぐ選べます。カレンダーには日本の祝日も出ます(「設定 → ToDo」でオフにもできます)。'},
  {cat:'ToDo', q:'毎日リセットされるタスクを作りたい', a:'タスク追加時に「繰り返さない」のボタンを押して「毎日」に設定すると、翌日の0時以降に自動で未完了に戻ります。曜日を選んで毎週、日にちを選んで毎月にもできます。時刻を決めておけば、その時刻に通知でもお知らせします。'},
  {cat:'ToDo', q:'予定を入れたい / カレンダーで見たい', a:'日付を決めたToDoが予定になり、カレンダーのマスに名前が出ます。時刻はToDoの「時刻」で入れられます。「設定 → 基本 → メニュー」でカレンダーのページを出すと、今日の予定とこれからの予定をまとめて見られます。'},
  {cat:'カスタマイズ', q:'テーマカラーを変えたい', a:'「設定 → 外観」の「テーマカラー」から7色を選べます。「カスタム」なら色あいとこさを選んで好きな色にでき、画像から色をとることもできます。ダークモードとも組み合わせられます。'},
  {cat:'カスタマイズ', q:'フォントを変えたい', a:'「設定 → 外観」の「フォント設定」から、日本語用(12種類)と英数字用(5種類)を個別に設定できます。'},
  {cat:'カスタマイズ', q:'音楽やToDoを非表示にしたい', a:'「設定 → 基本」の「使う機能」で、音楽プレイヤーとToDoをそれぞれON/OFFできます。OFFにするとメニューから消えます(中のデータは残ります)。はじめはどちらもOFFです。'},
  {cat:'カスタマイズ', q:'設定項目でいろいろ非表示に出来るけど...なんで?', a:'やっぱりカスタマイズ性が豊富ってかなり大事だと思います。そこから邪魔なものは非表示、でもこれは欲しいから表示...みたいなのをやっていくわくわくかんだってありますし。自分の至高の環境でする勉強以上に楽しいものはないです!!!!'},
  {cat:'その他', q:'何でツミキapp?', a:'勉強を積んでいく...「ツミキ」、じゃないですか...? まあ響きが好きだったのもありますね。ハッシュタグは「#積む積み木」です。あと普通に「ツミキ」ではなく「ツミキapp」にしたかといいますと商標権が怖いというのと.appドメイン折角とってやったんだし使ってやろうという魂胆です。'},
  {cat:'その他', q:'ロゴを使いたい', a:'こちらです!<br><a href="https://about.tsumiki.app/brand/" class="text-link">BRAND</a><br>ライセンスはCC BY 4.0です。詳しくはBRANDページをご覧ください'},
  {cat:'その他', q:'変更履歴が見たい', a:'変更履歴なら<a href="https://about.tsumiki.app/changelog" class="text-link">このサイトのCHANGELOG</a>にほぼ記載しています。'},
  {cat:'その他', q:'広告導入の予定は?', a:'広告とかは絶対にないです。このツールの所持者が私である限りないです。ですが寄付サイトだけ立ち上げてそこらへんに目立たない位置にポツンと寄付してほしいみたいなことは書くかもですね...。'},
  {cat:'その他', q:'誰が作ったの?', a:'この僕、「Super Hiko14」が作りました。誇りに思ってます...!'},
  {cat:'その他', q:'何で作ったの?', a:'何で作ったんでしょうね? 友達に頼まれたから? 自分のため? ですが僕やみんなの役に立っているので結果オーライです!!!!!!'},
  {cat:'その他', q:'何で勉強時間管理サイトであるツミキappなのにゲーム特化のDiscordや多様なSNS、YouTubeやXなどもやっているの?', a:'...。......。<br>...勉強には...息抜きは...必須です...。'},
  {cat:'その他', q:'何で最初青い画面が出てくるの?', a:'読み込みです。サイトアクセス時に一瞬初期値の青色が表示されたのち、いろいろ読み込まれテーマカラーが適用されローディングアニメーションが流れます。'},
  {cat:'その他', q:'気持ちがつらいときに相談できる所はある?', a:'「設定 → その他」の「相談窓口を見る」から、電話やチャットで相談できる窓口の一覧を開けます。名前を言わずに相談できます。'},
  {cat:'その他', q:'お問い合わせはどこに?', a:'<a href="https://about.tsumiki.app/contact/" class="text-link">お問い合わせフォーム</a>か、<a href="mailto:info@tsumiki.app" class="text-link">info@tsumiki.app</a>までどうぞ。アプリの「設定 → その他」の「お問い合わせ」からも開けます。分からない細かい点や、バグなどを発見した場合はぜひ気軽にご連絡ください。'},
  {cat:'その他', q:'にゃにゃにゃあにゃにゃにゃあ?あにゃにゃにゃにゃにゃあああ????<br>(追加予定はある?あとなんで最後毎回猫なの????)', a:'にゃああああああああああ!にゃああああああああああああああああ!!!!!<br>(あるううううううう!猫好きだからだよおおおおおおおおおおおお!!!!!)'},
];

function helpHighlight(text, q) {
  if (!q) return text;
  const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')})`, 'gi');
  // タグの中(href や class)には印を入れない。入れるとリンクが壊れる
  return text.split(/(<[^>]*>)/).map(part => part.startsWith('<') ? part : part.replace(re, '<mark>$1</mark>')).join('');
}

// 検索は、タグを除いた見えている文字だけで探す(「class」などでタグの中に一致しないように)
function helpPlainText(html) {
  return String(html).replace(/<[^>]*>/g, '').toLowerCase();
}

function renderHelp() {
  const searchBox = document.getElementById('searchBox');
  const list = document.getElementById('qaList');
  if (!searchBox || !list) return;
  const q = searchBox.value.trim().toLowerCase();
  const filtered = HELP_QA.filter(item => {
    const catOk = helpCurrentCat === 'すべて' || item.cat === helpCurrentCat;
    const qOk = !q || helpPlainText(item.q).includes(q) || helpPlainText(item.a).includes(q);
    return catOk && qOk;
  });

  if (!filtered.length) {
    list.innerHTML = '<div class="empty">該当する質問が見つかりませんでした。<br>別のキーワードで試してみてください。</div>';
    return;
  }

  list.innerHTML = filtered.map(item => `
    <div class="qa-card">
      <span class="qa-cat">${item.cat}</span>
      <div class="qa-q">${helpHighlight(item.q, q)}</div>
      <hr class="qa-divider">
      <div class="qa-a">${helpHighlight(item.a, q)}</div>
    </div>
  `).join('');
}

function buildHelpTabs() {
  const tabs = document.getElementById('catTabs');
  if (!tabs) return;
  const cats = ['すべて', ...new Set(HELP_QA.map(q => q.cat))];
  tabs.innerHTML = cats.map(c =>
    `<button class="cat-tab${c==='すべて'?' active':''}" data-cat="${c}">${c}</button>`
  ).join('');
}

function bindHelpEvents() {
  const tabs = document.getElementById('catTabs');
  if (tabs) {
    tabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.cat-tab');
      if (!btn) return;
      helpCurrentCat = btn.getAttribute('data-cat');
      tabs.querySelectorAll('.cat-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderHelp();
    });
  }

  const searchBox = document.getElementById('searchBox');
  if (searchBox) {
    searchBox.addEventListener('input', renderHelp);
  }
}

function initHelp() {
  const list = document.getElementById('qaList');
  if (!list) return;
  buildHelpTabs();
  bindHelpEvents();
  renderHelp();
}

// 通知音: 質問は検索のたびに作り直すので、押された所で見分ける
document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('qaList')) return; // 通知音はヘルプページにだけある
  let audio = null;
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.tuuti')) return;
    audio = audio || new Audio('tuuti.wav');
    audio.currentTime = 0;
    audio.play().catch(error => {
      console.error("音声の再生に失敗しました:", error);
    });
  });
});
