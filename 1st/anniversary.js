// ===== ツミキapp 1周年ページ =====
// 積み木はアプリ(tsumiki.app の drawTsumikiStack)と同じ描き方: 低い解像度で描いて、整数倍に拡大してドットに見せる
(() => {
  'use strict';

  const body = document.body;
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const U = 6;   // タイルの半分の幅(アプリと同じ)
  const H = 6;   // 1段の高さ(アプリと同じ)
  const DROP_MS = 260; // 1個が落ちるのにかかる時間(アプリと同じ)

  // ---------- 色 ----------
  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  const probeCtx = probe.getContext('2d', { willReadFrequently: true });

  function cssColorToHsl(raw) {
    probeCtx.clearRect(0, 0, 1, 1);
    probeCtx.fillStyle = '#9db4c8';
    probeCtx.fillStyle = raw;
    probeCtx.fillRect(0, 0, 1, 1);
    const [r8, g8, b8] = probeCtx.getImageData(0, 0, 1, 1).data;
    const r = r8 / 255, g = g8 / 255, b = b8 / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h, s: s * 100, l: l * 100 };
  }

  function isDark() { return body.classList.contains('dark'); }

  function themeHsl() {
    const raw = getComputedStyle(body).getPropertyValue(isDark() ? '--primary-color-dark' : '--primary-color').trim() || '#9db4c8';
    return cssColorToHsl(raw);
  }

  // 決まった並びの乱数(毎回同じ形・同じ色むらにする)
  function seededRand(seed) {
    let t = seed >>> 0;
    return () => {
      t += 0x6D2B79F5;
      let x = Math.imul(t ^ (t >>> 15), 1 | t);
      x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 上面(明)/左を向いた面(中)/右を向いた面(暗)の3色で立体に見せる(アプリと同じ)
  function paintCube(ctx, cx, cy, tint, c) {
    const hue = c.h + (tint - 0.5) * 16;
    const sat = c.s < 4 ? 0 : Math.min(85, Math.max(20, c.s * 0.9 + (tint - 0.5) * 8));
    const lig = Math.min(78, Math.max(26, c.l + (tint - 0.5) * 10));
    ctx.fillStyle = `hsl(${hue}, ${sat}%, ${Math.min(92, lig + 13)}%)`;
    ctx.beginPath();
    ctx.moveTo(cx, cy - U / 2); ctx.lineTo(cx + U, cy); ctx.lineTo(cx, cy + U / 2); ctx.lineTo(cx - U, cy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = `hsl(${hue}, ${sat}%, ${lig}%)`;
    ctx.beginPath();
    ctx.moveTo(cx - U, cy); ctx.lineTo(cx, cy + U / 2); ctx.lineTo(cx, cy + U / 2 + H); ctx.lineTo(cx - U, cy + H);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = `hsl(${hue}, ${sat}%, ${Math.max(14, lig - 15)}%)`;
    ctx.beginPath();
    ctx.moveTo(cx + U, cy); ctx.lineTo(cx, cy + U / 2); ctx.lineTo(cx, cy + U / 2 + H); ctx.lineTo(cx + U, cy + H);
    ctx.closePath(); ctx.fill();
    // 上面のドットのハイライト
    ctx.fillStyle = `hsl(${hue}, ${sat}%, ${Math.min(96, lig + 24)}%)`;
    ctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 1, 2, 1);
  }

  // ---------- 積み木の山 ----------
  // blocks: { x, y, z, tint, order }  order = 落ちてくる順
  // plate:  土台にするマスの範囲 { x0, x1, z0, z1 }
  function createStack(canvas, blocks, plate, opts = {}) {
    const ctx = canvas.getContext('2d');
    const headroom = opts.headroom || 0;
    const pad = 2;

    const proj = (x, z, y) => ({ sx: (x - z) * U, sy: (x + z) * (U / 2) - y * H });
    const corner = (x, z) => ({ sx: (x - z) * U, sy: (x + z) * (U / 2) + H });

    // 描く範囲を測る
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const grow = (x, y) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); };
    for (const b of blocks) {
      const p = proj(b.x, b.z, b.y);
      grow(p.sx - U, p.sy - U / 2);
      grow(p.sx + U, p.sy + U / 2 + H);
    }
    const plateCorners = [
      corner(plate.x0 - 0.5, plate.z0 - 0.5), corner(plate.x1 + 0.5, plate.z0 - 0.5),
      corner(plate.x1 + 0.5, plate.z1 + 0.5), corner(plate.x0 - 0.5, plate.z1 + 0.5)
    ];
    for (const c of plateCorners) grow(c.sx, c.sy);

    const iw = Math.ceil(maxX - minX) + pad * 2;
    const ih = Math.ceil(maxY - minY) + pad * 2 + headroom;
    const ox = Math.round(pad - minX);
    const oy = Math.round(pad + headroom - minY);
    canvas.width = iw;
    canvas.height = ih;

    // 奥→手前、下→上の順に描くと正しく重なる
    const sorted = blocks.slice().sort((a, b) => (a.x + a.z) - (b.x + b.z) || a.y - b.y);
    const dropStart = new Map(); // block → 落ち始める時刻(ms)
    let stagger = 0;
    let startAt = 0, raf = 0, playing = false;
    let empty = false; // 落とす前(土台だけ)
    let landed = blocks.length;

    function drawPlate(base) {
      const gl = isDark() ? base.l * 0.45 : Math.min(94, base.l + 26);
      ctx.fillStyle = `hsla(${base.h}, ${base.s * 0.5}%, ${gl}%, 0.35)`;
      ctx.beginPath();
      plateCorners.forEach((c, i) => {
        const X = ox + c.sx, Y = oy + c.sy;
        if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
      });
      ctx.closePath();
      ctx.fill();
    }

    const drawCube = (cx, cy, tint, c) => paintCube(ctx, cx, cy, tint, c);

    // t: 再生を始めてからの時間(ms)。null なら全部積み終えた形
    function render(t) {
      const base = themeHsl();
      ctx.clearRect(0, 0, iw, ih);
      drawPlate(base);
      let count = 0;
      for (const b of sorted) {
        const p = proj(b.x, b.z, b.y);
        const tx = ox + p.sx;
        const ty = oy + p.sy;
        let y = ty;
        if (t != null) {
          const s = dropStart.has(b) ? dropStart.get(b) : Infinity;
          if (t < s) continue;
          const k = Math.min(1, (t - s) / DROP_MS);
          // 画面の上の外から、だんだん速く落ちてくる
          const fromY = -(U / 2 + H);
          y = Math.round(fromY + (ty - fromY) * k * k);
          if (k >= 1) count++;
        } else {
          count++;
        }
        drawCube(tx, y, b.tint, base);
      }
      landed = count;
      if (opts.onProgress) opts.onProgress(count, blocks.length);
    }

    function frame(now) {
      const t = now - startAt;
      render(t);
      if (t < stagger * (blocks.length - 1) + DROP_MS + 16) {
        raf = requestAnimationFrame(frame);
      } else {
        playing = false;
        render(null);
      }
    }

    function play(delay = 0) {
      cancelAnimationFrame(raf);
      empty = false;
      if (reduceMotion) { render(null); return; }
      stagger = opts.stagger ? opts.stagger(blocks.length) : 90;
      const byOrder = blocks.slice().sort((a, b) => a.order - b.order);
      byOrder.forEach((b, i) => dropStart.set(b, i * stagger));
      playing = true;
      render(-1); // 土台だけ
      startAt = performance.now() + delay;
      raf = requestAnimationFrame(frame);
    }

    // CSS の大きさ: 1ドットが画面の整数個のピクセルになるように
    function fit(maxW, maxH, k) {
      const dpr = window.devicePixelRatio || 1;
      const scale = k || Math.max(1, Math.floor(Math.min(maxW * dpr / iw, maxH * dpr / ih)));
      canvas.style.width = (iw * scale / dpr) + 'px';
      canvas.style.height = (ih * scale / dpr) + 'px';
      return scale;
    }

    function redraw() { if (!playing) render(empty ? -1 : null); }

    function size() { return { iw, ih }; }

    return { play, fit, redraw, size, get landed() { return landed; }, get playing() { return playing; }, showEmpty: () => { empty = true; render(-1); } };
  }

  // アプリと同じ置き方: 中央寄りに、低いマスから積む
  function pileBlocks(count, seed) {
    const W = Math.max(3, Math.min(14, Math.ceil(Math.cbrt(count * 2.2))));
    const rand = seededRand(seed);
    const heights = Array.from({ length: W }, () => new Array(W).fill(0));
    const blocks = [];
    for (let i = 0; i < count; i++) {
      let best = null;
      for (let k = 0; k < 3; k++) {
        const x = Math.min(W - 1, Math.floor((rand() + rand()) / 2 * W));
        const z = Math.min(W - 1, Math.floor((rand() + rand()) / 2 * W));
        if (!best || heights[x][z] < heights[best.x][best.z]) best = { x, z };
      }
      blocks.push({ x: best.x, z: best.z, y: heights[best.x][best.z]++, tint: rand(), order: i });
    }
    return { blocks, plate: { x0: 0, x1: W - 1, z0: 0, z1: W - 1 } };
  }

  // ---------- 最初の画面: 積み木の「1」 ----------
  const ONE = [
    '.X.',
    'XX.',
    '.X.',
    '.X.',
    'XXX'
  ];
  function oneBlocks() {
    const rand = seededRand(20251130);
    const blocks = [];
    const rows = ONE.length;
    ONE.forEach((row, r) => {
      const y = rows - 1 - r;
      [...row].forEach((ch, x) => {
        if (ch !== 'X') return;
        for (let z = 0; z < 2; z++) blocks.push({ x, y, z, tint: rand() });
      });
    });
    // 下の段から、奥から順に落とす
    blocks.slice().sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x).forEach((b, i) => { b.order = i; });
    return blocks;
  }

  const heroCanvas = document.getElementById('anHeroCanvas');
  const heroStage = heroCanvas && heroCanvas.parentElement;
  let hero = null;
  if (heroCanvas) {
    hero = createStack(heroCanvas, oneBlocks(), { x0: -1, x1: 3, z0: -1, z1: 2 }, { headroom: 20, stagger: () => 85 });
    const fitHero = () => hero.fit(Math.min(heroStage.clientWidth, 340), heroStage.clientHeight);
    fitHero();
    hero.play(350);
    heroCanvas.addEventListener('click', () => hero.play());
    const replay = document.getElementById('anReplay');
    if (replay) replay.addEventListener('click', () => hero.play());
    window.addEventListener('resize', fitHero);
  }

  // ---------- 1.0.0 と、いま: 機能の数だけ積み木 ----------
  const piles = [];
  function setupPiles() {
    const thenCanvas = document.getElementById('anPileThen');
    const nowCanvas = document.getElementById('anPileNow');
    if (!thenCanvas || !nowCanvas) return;
    const countOf = (key) => document.querySelectorAll(`[data-chips="${key}"] .an-chip`).length;
    const label = (key) => document.querySelector(`[data-chip-count="${key}"]`);
    const make = (canvas, key, seed) => {
      const n = countOf(key);
      const { blocks, plate } = pileBlocks(n, seed);
      const out = label(key);
      const stack = createStack(canvas, blocks, plate, {
        stagger: (count) => Math.min(110, 1300 / count),
        onProgress: (c) => { if (out) out.textContent = c; }
      });
      return stack;
    };
    const thenStack = make(thenCanvas, 'then', 1130);
    const nowStack = make(nowCanvas, 'now', 20260707);
    piles.push(thenStack, nowStack);

    // 2つを同じ倍率で並べて、増えたぶんがそのまま見えるように
    const fitPiles = () => {
      const box = nowCanvas.parentElement;
      const k = nowStack.fit(box.clientWidth, box.clientHeight);
      thenStack.fit(0, 0, k);
    };
    fitPiles();
    window.addEventListener('resize', fitPiles);

    if (reduceMotion || !('IntersectionObserver' in window)) {
      thenStack.redraw();
      nowStack.redraw();
      return;
    }
    thenStack.showEmpty();
    nowStack.showEmpty();
    // それぞれ見えたときに積む(スマホでは上下に並ぶので、別々に)
    const byCanvas = new Map([[thenCanvas, thenStack], [nowCanvas, nowStack]]);
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        byCanvas.get(e.target).play(120);
      });
    }, { threshold: 0.6 });
    byCanvas.forEach((_, canvas) => io.observe(canvas));
  }
  setupPiles();

  // ---------- あゆみの目印: 1個ずつのドットの積み木 ----------
  const markerRand = seededRand(41);
  const markers = [...document.querySelectorAll('canvas.an-cube')].map(canvas => ({
    canvas, tint: markerRand(), big: !!canvas.closest('.is-goal')
  }));
  function drawMarkers() {
    const base = themeHsl();
    const dpr = window.devicePixelRatio || 1;
    markers.forEach(m => {
      const iw = 2 * U, ih = U + H;
      if (m.canvas.width !== iw) { m.canvas.width = iw; m.canvas.height = ih; }
      const ctx = m.canvas.getContext('2d');
      ctx.clearRect(0, 0, iw, ih);
      paintCube(ctx, U, U / 2, m.tint, base);
      // 1ドットが画面の整数個のピクセルになる大きさ(ふつうは24px、1周年は36pxくらい)
      const k = Math.max(1, Math.round((m.big ? 3 : 2) * dpr));
      m.canvas.style.width = (iw * k / dpr) + 'px';
      m.canvas.style.height = (ih * k / dpr) + 'px';
    });
  }
  drawMarkers();

  // ---------- テーマの色 ----------
  function redrawAll() {
    if (hero) hero.redraw();
    piles.forEach(p => p.redraw());
    drawMarkers();
  }
  document.querySelectorAll('[data-theme-pick]').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.themePick;
      if (name === 'blue') delete body.dataset.theme; else body.dataset.theme = name;
      document.querySelectorAll('[data-theme-pick]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      redrawAll();
    });
  });

  // ライト/ダークが切り替わったら、色とロゴを合わせる(切り替えは ../script.js)
  const logo = document.getElementById('anLogo');
  function syncLogo() {
    if (logo) logo.src = isDark() ? 'https://tsumiki.app/tsumiki_logo_akarui.svg' : 'https://tsumiki.app/tsumiki_logo.svg';
  }
  syncLogo();
  new MutationObserver(() => { syncLogo(); redrawAll(); }).observe(body, { attributes: true, attributeFilter: ['class'] });

  // ---------- あゆみ: 画面に入ったら積み木が落ちてきて、カードが出る ----------
  if (!reduceMotion && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js-reveal');
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.an-item').forEach(el => io.observe(el));
  }

  // ---------- 数字: 画面に入ったら数えあげる ----------
  const counters = document.querySelectorAll('[data-count]');
  if (!reduceMotion && 'IntersectionObserver' in window && counters.length) {
    counters.forEach(el => { el.textContent = '0'; });
    const run = (el) => {
      const to = Number(el.dataset.count);
      const dur = 700;
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - k, 3);
        el.textContent = String(Math.round(to * e));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const io = new IntersectionObserver((entries) => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      counters.forEach(run);
    }, { threshold: 0.4 });
    io.observe(document.querySelector('.an-stats'));
  }
})();
