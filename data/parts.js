// ── データの編集ページの部品 ──
// 時刻のドラム・カレンダー・選ぶ欄・グループの一覧・色・小窓。どれもツミキapp本体と同じ形と動き。
// ブラウザが用意している日付や時刻の欄・選択メニュー・確認の小窓は使わない
// (「本体から」と書いてある所は、本体の index.html の同じ名前の関数をそのまま持ってきたもの)
(function () {
  'use strict';
  const currentLanguage = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'ja';
  const WORDS = {
    ja: {
      year: '年', month: '月', weekday_sun: '日', weekday_mon: '月', weekday_tue: '火', weekday_wed: '水', weekday_thu: '木', weekday_fri: '金', weekday_sat: '土',
      manualHours: '時間', manualMinutes: '分', timeDrumHour: '時', timeDrumMinute: '分', pickDate: '日付を選択', close: '閉じる', prevMonth: '前の月', nextMonth: '次の月', noDate: 'なしにする',
      cancel: 'キャンセル', ok: '決定', undo: '元に戻す', confirm: '確認', findGroup: 'グループを探す', addNamed: '「{g}」を追加', addGroup: 'グループを追加', newGroup: '新しいグループの名前', add: '追加', noHit: '見つかりません', noGroups: 'グループはまだありません',
      hue: '色あい', tone: 'こさ', choose: 'グループを選ぶ'
    },
    en: {
      year: '', month: '', weekday_sun: 'Sun', weekday_mon: 'Mon', weekday_tue: 'Tue', weekday_wed: 'Wed', weekday_thu: 'Thu', weekday_fri: 'Fri', weekday_sat: 'Sat',
      manualHours: 'h', manualMinutes: 'min', timeDrumHour: 'Hour', timeDrumMinute: 'Minute', pickDate: 'Pick a date', close: 'Close', prevMonth: 'Previous month', nextMonth: 'Next month', noDate: 'Clear',
      cancel: 'Cancel', ok: 'OK', undo: 'Undo', confirm: 'Confirm', findGroup: 'Find a group', addNamed: 'Add "{g}"', addGroup: 'Add a group', newGroup: 'New group name', add: 'Add', noHit: 'No matches', noGroups: 'No groups yet',
      hue: 'Hue', tone: 'Depth', choose: 'Choose groups'
    }
  };
  const getText = (k) => WORDS[currentLanguage][k] ?? k;
  const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const manualPad = (n) => String(n).padStart(2, '0');
  const toLocalDateKey = (d) => `${d.getFullYear()}-${manualPad(d.getMonth() + 1)}-${manualPad(d.getDate())}`;
  const parseLocalDate = (v) => { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(v || '')); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const REPEAT_WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const prefersReducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const formatDate = (d) => (currentLanguage === 'ja' ? `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日` : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }));
  const formatCalendarMonthLabel = (y, m) => (currentLanguage === 'ja' ? `${y}年${m + 1}月` : new Date(y, m, 1).toLocaleDateString('en-US', { year: 'numeric', month: 'long' }));
  const svg = (d, cls) => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const LEFT = svg('<polyline points="15 18 9 12 15 6"/>'), RIGHT = svg('<polyline points="9 18 15 12 9 6"/>'), CROSS = svg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'), PLUS = svg('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>');
  const CHECK = svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'cs-check');

  // ── 本体から: 時刻のドラム ──
  const TIME_DRUM_STEP_PX = 26;   // この長さずらすごとに数字が1つ進む
  const TIME_DRUM_MAX = 24 * 60;

  function parseTimeDrumValue(value) {
      const m = /^(\d{1,2}):(\d{1,2})$/.exec(String(value || ''));
      if (!m) return 0;
      return Math.min(23, parseInt(m[1], 10)) * 60 + Math.min(59, parseInt(m[2], 10));
  }

  function formatTimeDrumValue(total) {
      return `${manualPad(Math.floor(total / 60))}:${manualPad(total % 60)}`;
  }

  function timeDrumEl(target) {
      return typeof target === 'string' ? document.getElementById(target) : target;
  }

  function getTimeDrum(target) {
      const el = timeDrumEl(target);
      return el ? formatTimeDrumValue(parseTimeDrumValue(el.dataset.value)) : '';
  }

  // 時刻は 23:59 の次が 0:00(分をまたぐと時も動く)。長さ(duration)は 0:00〜23:59 の端で止まる
  function timeDrumStepTotal(el, total, part, step) {
      const next = total + step * (part === 'h' ? 60 : 1);
      if (el.dataset.mode === 'duration') return (next < 0 || next >= TIME_DRUM_MAX) ? total : next;
      return ((next % TIME_DRUM_MAX) + TIME_DRUM_MAX) % TIME_DRUM_MAX;
  }

  // 時刻の分だけ2桁にそろえる(9:05)
  function timeDrumPartText(el, part, total) {
      const n = part === 'h' ? Math.floor(total / 60) : total % 60;
      return part === 'm' && el.dataset.mode !== 'duration' ? manualPad(n) : String(n);
  }

  // skipInput: いま打っている入力欄(途中で書きかえると打てなくなるので触らない)
  function renderTimeDrum(el, skipInput) {
      const duration = el.dataset.mode === 'duration';
      if (!el.querySelector('.time-drum-col')) {
          const col = part => `<div class="time-drum-col" data-part="${part}">`
              + `<button type="button" class="time-drum-adj" data-step="-1" tabindex="-1" aria-hidden="true"></button>`
              + `<input type="text" class="time-drum-num" inputmode="numeric" maxlength="2" autocomplete="off" role="spinbutton" aria-valuemin="0" aria-valuemax="${part === 'h' ? 23 : 59}">`
              + `<span class="time-drum-val" aria-hidden="true"></span>`
              + `<button type="button" class="time-drum-adj" data-step="1" tabindex="-1" aria-hidden="true"></button></div>`;
          el.innerHTML = duration
              ? `${col('h')}<span class="time-drum-unit" data-unit="h"></span>${col('m')}<span class="time-drum-unit" data-unit="m"></span>`
              : `${col('h')}<span class="time-drum-sep" aria-hidden="true">:</span>${col('m')}`;
          el.setAttribute('role', 'group');
          bindTimeDrum(el);
      }
      const total = parseTimeDrumValue(el.dataset.value);
      el.querySelectorAll('.time-drum-col').forEach(col => {
          const part = col.dataset.part;
          const input = col.querySelector('.time-drum-num');
          if (input !== skipInput) input.value = timeDrumPartText(el, part, total);
          // 見える数字はこちら。入力欄の文字は見せない(iPhone で、ずらしたあとに入力欄の文字が消えることがある)
          col.querySelector('.time-drum-val').textContent = timeDrumPartText(el, part, total);
          input.setAttribute('aria-valuenow', part === 'h' ? Math.floor(total / 60) : total % 60);
          input.setAttribute('aria-label', getText(duration
              ? (part === 'h' ? 'manualHours' : 'manualMinutes')
              : (part === 'h' ? 'timeDrumHour' : 'timeDrumMinute')));
          col.querySelectorAll('.time-drum-adj').forEach(btn => {
              const next = timeDrumStepTotal(el, total, part, Number(btn.dataset.step));
              btn.textContent = next === total ? '' : timeDrumPartText(el, part, next);
          });
      });
      el.querySelectorAll('.time-drum-unit').forEach(u => {
          u.textContent = getText(u.dataset.unit === 'h' ? 'manualHours' : 'manualMinutes');
      });
  }

  function setTimeDrum(target, value, notify) {
      const el = timeDrumEl(target);
      if (!el) return;
      const next = formatTimeDrumValue(parseTimeDrumValue(value));
      const changed = el.dataset.value !== next;
      el.dataset.value = next;
      renderTimeDrum(el);
      if (notify && changed) el.dispatchEvent(new CustomEvent('timedrumchange', { bubbles: true }));
  }

  // 書き出したばかりの HTML の中のドラムを使えるようにする
  function mountTimeDrums(root) {
      if (!root) return;
      root.querySelectorAll('.time-drum').forEach(el => renderTimeDrum(el));
  }

  function stepTimeDrum(el, part, step) {
      const total = parseTimeDrumValue(el.dataset.value);
      const next = timeDrumStepTotal(el, total, part, step);
      if (next === total) return false;
      el.dataset.value = formatTimeDrumValue(next);
      renderTimeDrum(el);
      el.dispatchEvent(new CustomEvent('timedrumchange', { bubbles: true }));
      return true;
  }

  // 数字が1つ流れる小さな動き
  function tickTimeDrum(col, step) {
      if (prefersReducedMotion() || typeof col.animate !== 'function') return;
      Array.from(col.children).forEach(child => {
          child.animate([{ transform: `translateY(${step * 10}px)` }, { transform: 'translateY(0)' }],
              { duration: 140, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
      });
  }

  function bindTimeDrum(el) {
      let drag = null;
      let wheelAcc = 0;
      let glide = null;      // 指をはなしたあとの、はずみの動き
      let lastPointerType = 'mouse';

      const stopHold = () => {
          if (drag && drag.hold) { clearTimeout(drag.hold); drag.hold = null; }
      };

      const stopGlide = () => {
          if (!glide) return;
          cancelAnimationFrame(glide.raf);
          settle(glide.d.col);
          glide = null;
      };

      const settle = col => {
          col.classList.add('is-settling');
          col.style.setProperty('--drum-shift', '0px');
          setTimeout(() => col.classList.remove('is-settling'), 180);
      };

      // d.startY からの動き dy に合わせて、数字を進めて列をずらす。端で止まったら false
      const applyDrag = (d, y) => {
          const dy = y - d.startY;
          // 上へずらすと下の数字(次の値)が真ん中に来る
          const want = Math.round(-dy / TIME_DRUM_STEP_PX);
          let stuck = false;
          while (d.applied !== want) {
              const dir = want > d.applied ? 1 : -1;
              if (!stepTimeDrum(el, d.part, dir)) { stuck = true; break; }
              d.applied += dir;
          }
          if (stuck) {
              // 端で止まったら、そこを新しい始まりにする(戻すときにすぐ動くように)
              d.startY = y + d.applied * TIME_DRUM_STEP_PX;
          }
          const shift = stuck ? 0 : dy + d.applied * TIME_DRUM_STEP_PX;
          d.col.classList.remove('is-settling');
          d.col.style.setProperty('--drum-shift', `${shift.toFixed(1)}px`);
          return !stuck;
      };

      el.addEventListener('pointerdown', e => {
          const col = e.target.closest('.time-drum-col');
          if (!col || (e.pointerType === 'mouse' && e.button !== 0)) return;
          lastPointerType = e.pointerType || 'mouse';
          stopGlide();
          drag = { col, part: col.dataset.part, id: e.pointerId, startY: e.clientY, applied: 0, moved: false, held: false, hold: null, target: e.target, lastY: e.clientY, lastT: e.timeStamp, v: 0 };
          try { col.setPointerCapture(e.pointerId); } catch (err) { }
          const adj = e.target.closest('.time-drum-adj');
          if (adj) {
              // 前後の数字を押しつづけると、続けて進む
              const step = Number(adj.dataset.step);
              const repeat = () => {
                  if (!drag) return;
                  drag.held = true;
                  if (stepTimeDrum(el, drag.part, step)) tickTimeDrum(col, step);
                  drag.hold = setTimeout(repeat, 80);
              };
              drag.hold = setTimeout(repeat, 420);
          }
      });

      // マウスのとき: まだ選んでいない数字の上で押しても、ずらし終わるまでは入力欄に入らない。
      // 指のとき(iPhone など)は、軽く押したときの入り方を端末にまかせる(自分で focus するとキーボードが出ないことがある)
      el.addEventListener('mousedown', e => {
          if (lastPointerType !== 'mouse') return;
          const num = e.target.closest('.time-drum-num');
          if (num && document.activeElement !== num) e.preventDefault();
      });

      // 押しつづけたときに出る「コピー」などの吹き出しや、文字の選択を出さない
      el.addEventListener('contextmenu', e => {
          if (lastPointerType !== 'mouse') e.preventDefault();
      });

      el.addEventListener('pointermove', e => {
          if (!drag || e.pointerId !== drag.id) return;
          const dy = e.clientY - drag.startY;
          if (!drag.moved && Math.abs(dy) < 6) return;
          if (!drag.moved) {
              drag.moved = true;
              // ずらし始めたら、入力欄から出てキーボードをしまう(指のとき)
              const active = document.activeElement;
              if (lastPointerType !== 'mouse' && active && el.contains(active) && active.blur) active.blur();
          }
          stopHold();
          const dt = e.timeStamp - drag.lastT;
          if (dt > 0) {
              const v = (e.clientY - drag.lastY) / dt;
              drag.v = drag.v * 0.4 + v * 0.6;
              drag.lastY = e.clientY;
              drag.lastT = e.timeStamp;
          }
          applyDrag(drag, e.clientY);
      });

      const finish = e => {
          if (!drag || e.pointerId !== drag.id) return;
          const d = drag;
          stopHold();
          drag = null;
          if (d.moved) {
              // はじいたときは、だんだん遅くなりながら進む(分を 0 から 45 へ、のような遠い値に行きやすく)
              const fresh = e.timeStamp - d.lastT < 80;
              if (e.type === 'pointerup' && fresh && Math.abs(d.v) > 0.35 && !prefersReducedMotion()) {
                  let y = e.clientY;
                  let v = Math.max(-3, Math.min(3, d.v));
                  let last = performance.now();
                  const frame = now => {
                      const dt = Math.min(40, now - last);
                      last = now;
                      y += v * dt;
                      v *= Math.pow(0.996, dt);
                      const ok = applyDrag(d, y);
                      if (!ok || Math.abs(v) < 0.04) {
                          glide = null;
                          settle(d.col);
                          return;
                      }
                      glide.raf = requestAnimationFrame(frame);
                  };
                  glide = { d, raf: requestAnimationFrame(frame) };
                  return;
              }
              settle(d.col);
              return;
          }
          if (e.type !== 'pointerup') return;
          const adj = d.target.closest('.time-drum-adj');
          if (adj) {
              const step = Number(adj.dataset.step);
              if (!d.held && stepTimeDrum(el, d.part, step)) tickTimeDrum(d.col, step);
              return;
          }
          if (lastPointerType !== 'mouse') return;
          const num = d.target.closest('.time-drum-num');
          if (num && document.activeElement !== num) {
              num.focus();
              num.select();
          }
      };
      el.addEventListener('pointerup', finish);
      el.addEventListener('pointercancel', finish);

      el.addEventListener('wheel', e => {
          const col = e.target.closest('.time-drum-col');
          if (!col) return;
          e.preventDefault();
          // マウスのホイールは1目盛りで1つ。トラックパッドの細かい動きはためてから1つ進める
          const delta = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
          let steps;
          if (Math.abs(delta) >= 80) {
              steps = delta > 0 ? 1 : -1;
              wheelAcc = 0;
          } else {
              wheelAcc += delta;
              steps = Math.trunc(wheelAcc / 40);
              wheelAcc -= steps * 40;
          }
          if (!steps) return;
          const dir = steps > 0 ? 1 : -1;
          for (let i = 0; i < Math.min(3, Math.abs(steps)); i++) {
              if (!stepTimeDrum(el, col.dataset.part, dir)) break;
          }
          tickTimeDrum(col, dir);
      }, { passive: false });

      // 「9:05」のような時刻を貼りつけたら、時と分の両方に入れる
      el.addEventListener('paste', e => {
          const text = (e.clipboardData && e.clipboardData.getData('text')) || '';
          const m = /^\s*(\d{1,2})\s*[::.]\s*(\d{1,2})\s*$/.exec(text);
          if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return;
          e.preventDefault();
          setTimeDrum(el, `${m[1]}:${m[2]}`, true);
      });

      el.addEventListener('keydown', e => {
          const num = e.target.closest('.time-drum-num');
          if (!num) return;
          const col = num.closest('.time-drum-col');
          // 並びに合わせる: ↓で下の数字(次の値)、↑で上の数字(前の値)
          const steps = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 };
          if (steps[e.key]) {
              e.preventDefault();
              const dir = steps[e.key] > 0 ? 1 : -1;
              for (let i = 0; i < Math.abs(steps[e.key]); i++) {
                  if (!stepTimeDrum(el, col.dataset.part, dir)) break;
              }
              tickTimeDrum(col, dir);
              num.dataset.fresh = '1';
              selectTimeDrumInput(num);
          } else if ((e.key === ':' || e.key === 'ArrowRight') && col.dataset.part === 'h'
              && (e.key === ':' || num.selectionStart === num.value.length)) {
              e.preventDefault();
              const next = el.querySelector('.time-drum-col[data-part="m"] .time-drum-num');
              if (next) { next.focus(); next.select(); }
          } else if (e.key === 'ArrowLeft' && col.dataset.part === 'm' && num.selectionEnd === 0) {
              e.preventDefault();
              const prev = el.querySelector('.time-drum-col[data-part="h"] .time-drum-num');
              if (prev) { prev.focus(); prev.select(); }
          }
      });

      // 打った数字を値にする。fresh: その欄に入ってから最初の1文字(前の数字は消して打ち直す)
      const commitTyped = (num, digits) => {
          const part = num.closest('.time-drum-col').dataset.part;
          const max = part === 'h' ? 23 : 59;
          digits = digits.replace(/\D/g, '').slice(-2);
          // 23時･59分を超える打ち方をしたら、いま打った数字から打ち直しとみなす
          if (digits !== '' && parseInt(digits, 10) > max) digits = digits.slice(-1);
          num.value = digits;
          const n = digits === '' ? 0 : parseInt(digits, 10);
          const total = parseTimeDrumValue(el.dataset.value);
          const next = part === 'h' ? n * 60 + total % 60 : Math.floor(total / 60) * 60 + n;
          if (next !== total) {
              el.dataset.value = formatTimeDrumValue(next);
              el.dispatchEvent(new CustomEvent('timedrumchange', { bubbles: true }));
          }
          renderTimeDrum(el, num);
          // 時を打ち終えたら分へ
          if (part === 'h' && (digits.length === 2 || n > 2)) {
              const m = el.querySelector('.time-drum-col[data-part="m"] .time-drum-num');
              if (m) { m.focus(); selectTimeDrumInput(m); }
          }
      };

      // iPhone では select() が効かず、2桁うまっていると次の数字が入らない。
      // そこで文字の出し入れは自分で行う(入ってから最初に打った数字は、前の数字と置きかえる)
      el.addEventListener('beforeinput', e => {
          const num = e.target.closest && e.target.closest('.time-drum-num');
          if (!num || e.isComposing) return;
          const type = e.inputType || '';
          if (type === 'insertText' || type === 'insertReplacementText') {
              e.preventDefault();
              const typed = String(e.data || '').normalize('NFKC').replace(/\D/g, '');
              if (!typed) return;
              const fresh = num.dataset.fresh === '1' || num.value.length >= 2;
              num.dataset.fresh = '0';
              commitTyped(num, (fresh ? '' : num.value) + typed);
          } else if (type.indexOf('delete') === 0) {
              e.preventDefault();
              num.dataset.fresh = '0';
              commitTyped(num, num.value.slice(0, -1));
          }
      });

      // beforeinput を止められない入れ方(変換の確定･古いブラウザ)のときの受け皿
      el.addEventListener('input', e => {
          const num = e.target.closest('.time-drum-num');
          if (!num || e.isComposing) return;
          num.dataset.fresh = '0';
          commitTyped(num, num.value.normalize('NFKC'));
      });

      el.addEventListener('focusin', e => {
          const num = e.target.closest('.time-drum-num');
          if (!num) return;
          num.dataset.fresh = '1';
          selectTimeDrumInput(num);
      });

      // 入力欄を出たら、きれいな形(05 など)に直す
      el.addEventListener('focusout', () => renderTimeDrum(el));
  }

  // 全部を選んだ状態にする(iPhone ではすぐには効かないので、少しあとにも試す)
  function selectTimeDrumInput(num) {
      const run = () => {
          if (document.activeElement !== num) return;
          try { num.setSelectionRange(0, num.value.length); } catch (err) { }
      };
      run();
      setTimeout(run, 0);
  }

  // ── 本体から: 日本の祝日 ──
  const JP_HOLIDAY_NAMES = {
      newYear: ['元日', "New Year's Day"],
      comingOfAge: ['成人の日', 'Coming of Age Day'],
      foundation: ['建国記念の日', 'National Foundation Day'],
      emperor: ['天皇誕生日', "Emperor's Birthday"],
      vernal: ['春分の日', 'Vernal Equinox Day'],
      showa: ['昭和の日', 'Showa Day'],
      constitution: ['憲法記念日', 'Constitution Day'],
      greenery: ['みどりの日', 'Greenery Day'],
      children: ['こどもの日', "Children's Day"],
      marine: ['海の日', 'Marine Day'],
      mountain: ['山の日', 'Mountain Day'],
      aged: ['敬老の日', 'Respect for the Aged Day'],
      autumnal: ['秋分の日', 'Autumnal Equinox Day'],
      sports: ['スポーツの日', 'Sports Day'],
      health: ['体育の日', 'Health and Sports Day'],
      culture: ['文化の日', 'Culture Day'],
      labor: ['勤労感謝の日', 'Labor Thanksgiving Day'],
      enthronement: ['即位の日', 'Enthronement Day'],
      enthronementCeremony: ['即位礼正殿の儀', 'Enthronement Ceremony'],
      substitute: ['振替休日', 'Substitute Holiday'],
      citizens: ['国民の休日', "Citizens' Holiday"]
  };
  const jpHolidayCache = new Map();

  // その月の第n月曜日(month は 0〜11)
  function nthMondayOfMonth(year, month, n) {
      return 1 + (8 - new Date(year, month, 1).getDay()) % 7 + (n - 1) * 7;
  }

  // その年の祝日を { 月*100+日: 種類 } にまとめる
  function buildJpHolidays(y) {
      const map = new Map();
      if (y < 1980 || y > 2099) return map;
      const add = (m, d, key) => map.set(m * 100 + d, key);
      const k = y - 1980;
      const leap = Math.floor(k / 4);
      add(1, 1, 'newYear');
      add(1, y >= 2000 ? nthMondayOfMonth(y, 0, 2) : 15, 'comingOfAge');
      add(2, 11, 'foundation');
      if (y >= 2020) add(2, 23, 'emperor');
      add(3, Math.floor(20.8431 + 0.242194 * k - leap), 'vernal');
      add(4, 29, y >= 2007 ? 'showa' : y >= 1989 ? 'greenery' : 'emperor');
      add(5, 3, 'constitution');
      if (y >= 2007) add(5, 4, 'greenery');
      add(5, 5, 'children');
      if (y === 2020) add(7, 23, 'marine');
      else if (y === 2021) add(7, 22, 'marine');
      else if (y >= 2003) add(7, nthMondayOfMonth(y, 6, 3), 'marine');
      else if (y >= 1996) add(7, 20, 'marine');
      if (y === 2020) add(8, 10, 'mountain');
      else if (y === 2021) add(8, 8, 'mountain');
      else if (y >= 2016) add(8, 11, 'mountain');
      add(9, y >= 2003 ? nthMondayOfMonth(y, 8, 3) : 15, 'aged');
      add(9, Math.floor(23.2488 + 0.242194 * k - leap), 'autumnal');
      if (y === 2020) add(7, 24, 'sports');
      else if (y === 2021) add(7, 23, 'sports');
      else if (y >= 2022) add(10, nthMondayOfMonth(y, 9, 2), 'sports');
      else add(10, y >= 2000 ? nthMondayOfMonth(y, 9, 2) : 10, 'health');
      add(11, 3, 'culture');
      add(11, 23, 'labor');
      if (y >= 1989 && y <= 2018) add(12, 23, 'emperor');
      if (y === 2019) { add(5, 1, 'enthronement'); add(10, 22, 'enthronementCeremony'); }

      const keyOf = d => (d.getMonth() + 1) * 100 + d.getDate();
      const holidays = [...map.keys()].map(v => new Date(y, Math.floor(v / 100) - 1, v % 100));
      // 国民の休日: 祝日と祝日にはさまれた日(日曜をのぞく)
      if (y >= 1986) {
          for (const d of holidays) {
              // 日曜の祝日の翌日は振替休日になる(下で付ける)
              if (d.getDay() === 0) continue;
              const mid = new Date(y, d.getMonth(), d.getDate() + 1);
              const next = new Date(y, d.getMonth(), d.getDate() + 2);
              if (next.getFullYear() === y && map.has(keyOf(next)) && !map.has(keyOf(mid)) && mid.getDay() !== 0) add(mid.getMonth() + 1, mid.getDate(), 'citizens');
          }
      }
      // 振替休日: 祝日が日曜なら、そのあとの最初の祝日でない日(2006年までは翌月曜だけ)
      for (const d of holidays) {
          if (d.getDay() !== 0) continue;
          const sub = new Date(y, d.getMonth(), d.getDate() + 1);
          if (y >= 2007) while (map.has(keyOf(sub))) sub.setDate(sub.getDate() + 1);
          else if (map.has(keyOf(sub))) continue;
          if (sub.getFullYear() === y) add(sub.getMonth() + 1, sub.getDate(), 'substitute');
      }
      return map;
  }

  function getJpHolidayKey(date) {
      const y = date.getFullYear();
      if (!jpHolidayCache.has(y)) jpHolidayCache.set(y, buildJpHolidays(y));
      return jpHolidayCache.get(y).get((date.getMonth() + 1) * 100 + date.getDate()) || null;
  }

  function getHolidayName(date) {
      const key = getJpHolidayKey(date);
      return key ? JP_HOLIDAY_NAMES[key][currentLanguage === 'ja' ? 0 : 1] : '';
  }

  // ── 本体から: 週ごとに縦に動くカレンダー ──
  const WCAL_CHUNK_WEEKS = 26;

  function wcalWeekStart(date) {
      const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      d.setDate(d.getDate() - d.getDay());
      return d;
  }

  function wcalAddDays(date, n) {
      return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
  }

  function wcalMonthTag(date) {
      return currentLanguage === 'ja'
          ? `${date.getMonth() + 1}${getText('month')}`
          : date.toLocaleDateString('en-US', { month: 'short' });
  }

  function createWeekScroller(opts) {
      const host = opts.host;
      const visibleRows = opts.visibleRows || 6;
      const sc = {
          host,
          first: null,       // 描画している最初の週(日曜)
          weeks: 0,
          focusKey: '',
          sized: false,
          pendingDate: opts.initial || new Date()
      };

      const weekdays = REPEAT_WEEKDAY_KEYS.map(k => `<div class="${opts.headerClass}${k === 'sun' ? ' wcal-sun' : k === 'sat' ? ' wcal-sat' : ''}">${getText('weekday_' + k)}</div>`).join('');
      host.innerHTML = `<div class="wcal"><div class="wcal-weekdays">${weekdays}</div><div class="wcal-scroll" tabindex="0"><div class="wcal-body"></div></div></div>`;
      const scroll = host.querySelector('.wcal-scroll');
      const body = host.querySelector('.wcal-body');

      function dayHtml(date) {
          const d = opts.buildDay(date) || {};
          const cls = [opts.dayClass, 'wcal-day'].concat(d.cls || []);
          // 日曜･祝日は赤、土曜は青で見せる。祝日名は(ほかに説明がなければ)ツールチップにも出す
          const holiday = getHolidayName(date);
          if (holiday) cls.push('wcal-holiday');
          if (date.getDay() === 0) cls.push('wcal-sun');
          else if (date.getDay() === 6) cls.push('wcal-sat');
          let attrs = d.attrs || '';
          if (holiday && !/\stitle=/.test(attrs)) attrs += ` title="${escapeHtml(holiday)}"`;
          let tag = '';
          if (date.getDate() === 1) {
              cls.push('wcal-month-start');
              tag = `<span class="wcal-month-tag">${wcalMonthTag(date)}</span>`;
          }
          const ym = `${date.getFullYear()}-${date.getMonth()}`;
          return `<div class="${cls.join(' ')}" data-date="${toLocalDateKey(date)}" data-ym="${ym}"${attrs}>${tag}${d.html || ''}</div>`;
      }

      function weekHtml(start) {
          let html = `<div class="wcal-week" data-start="${toLocalDateKey(start)}">`;
          for (let i = 0; i < 7; i++) html += dayHtml(wcalAddDays(start, i));
          return html + '</div>';
      }

      function rangeHtml(start, count) {
          let html = '';
          for (let w = 0; w < count; w++) html += weekHtml(wcalAddDays(start, w * 7));
          return html;
      }

      // date の月を中心に描き直す
      function build(date) {
          const anchor = wcalWeekStart(new Date(date.getFullYear(), date.getMonth(), 1));
          sc.first = wcalAddDays(anchor, -WCAL_CHUNK_WEEKS * 7);
          sc.weeks = WCAL_CHUNK_WEEKS * 2 + 1;
          body.innerHTML = rangeHtml(sc.first, sc.weeks);
          sc.focusKey = '';
      }

      function rowFor(date) {
          return body.querySelector(`.wcal-week[data-start="${toLocalDateKey(wcalWeekStart(date))}"]`);
      }

      // 表示する高さ = 1行の高さ × 行数(セルは正方形なので幅に合わせて変わる)
      function measure() {
          const row = body.querySelector('.wcal-week');
          if (!row || !host.offsetParent) return false;
          const rowH = row.getBoundingClientRect().height;
          if (rowH < 2) return false;
          const gap = parseFloat(getComputedStyle(body).rowGap) || 0;
          scroll.style.height = `${Math.round(rowH * visibleRows + gap * (visibleRows - 1) + 14)}px`;
          sc.sized = true;
          return true;
      }

      function scrollToDate(date, smooth) {
          if (!sc.sized && !measure()) { sc.pendingDate = date; return; }
          let row = rowFor(new Date(date.getFullYear(), date.getMonth(), 1));
          if (!row) {
              build(date);
              row = rowFor(new Date(date.getFullYear(), date.getMonth(), 1));
          }
          const top = row.offsetTop - body.offsetTop;
          if (smooth && !prefersReducedMotion()) scroll.scrollTo({ top, behavior: 'smooth' });
          else scroll.scrollTop = top;
          sc.pendingDate = null;
          updateFocus();
      }

      // 見ている月 = 表示範囲の真ん中の週の木曜日の月
      function getFocusDate() {
          const rows = body.children;
          if (!rows.length) return sc.pendingDate || new Date();
          const mid = scroll.scrollTop + scroll.clientHeight / 2;
          let target = rows[0];
          for (let i = 0; i < rows.length; i++) {
              const r = rows[i];
              if (r.offsetTop - body.offsetTop <= mid) target = r; else break;
          }
          return wcalAddDays(parseLocalDate(target.dataset.start), 4);
      }

      function updateFocus() {
          const f = getFocusDate();
          sc.viewDate = f; // 幅が変わったとき、この月に戻すために覚えておく
          const key = `${f.getFullYear()}-${f.getMonth()}`;
          if (key === sc.focusKey) return;
          sc.focusKey = key;
          body.querySelectorAll('.wcal-day').forEach(el => el.classList.toggle('wcal-dim', el.dataset.ym !== key));
          if (opts.onMonthChange) opts.onMonthChange(f.getFullYear(), f.getMonth());
      }

      // 上下の端に近づいたら週を足す(上に足すときは見た目の位置がずれないよう調整)
      function extendIfNeeded() {
          const edge = scroll.clientHeight * 0.6;
          if (scroll.scrollTop < edge) {
              const before = scroll.scrollHeight;
              const beforeTop = scroll.scrollTop;
              const start = wcalAddDays(sc.first, -WCAL_CHUNK_WEEKS * 7);
              body.insertAdjacentHTML('afterbegin', rangeHtml(start, WCAL_CHUNK_WEEKS));
              sc.first = start;
              sc.weeks += WCAL_CHUNK_WEEKS;
              // スクロールスナップがブラウザ側で位置を合わせ直すことがあるので、足し算ではなく値を直接決める
              scroll.scrollTop = beforeTop + (scroll.scrollHeight - before);
              sc.focusKey = '';
          } else if (scroll.scrollTop + scroll.clientHeight > scroll.scrollHeight - edge) {
              body.insertAdjacentHTML('beforeend', rangeHtml(wcalAddDays(sc.first, sc.weeks * 7), WCAL_CHUNK_WEEKS));
              sc.weeks += WCAL_CHUNK_WEEKS;
              sc.focusKey = '';
          }
      }

      let ticking = false;
      scroll.addEventListener('scroll', () => {
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(() => {
              ticking = false;
              extendIfNeeded();
              updateFocus();
          });
      });
      // マウスホイールは1目盛りで1週(タスクバーのカレンダーと同じ)。トラックパッドの細かいスクロールはそのまま
      let wheelTarget = null;
      let wheelTimer = null;
      scroll.addEventListener('wheel', (e) => {
          if (e.ctrlKey || e.deltaY === 0) return;
          const notch = e.deltaMode === 1 || Math.abs(e.deltaY) >= 50;
          if (!notch) return;
          const rows = body.children;
          if (rows.length < 2) return;
          e.preventDefault();
          const step = rows[1].offsetTop - rows[0].offsetTop;
          const base = wheelTarget !== null ? wheelTarget : scroll.scrollTop;
          const pad = rows[0].offsetTop - body.offsetTop;
          const next = Math.round((base - pad) / step + Math.sign(e.deltaY)) * step + pad;
          wheelTarget = Math.max(0, Math.min(next, scroll.scrollHeight - scroll.clientHeight));
          scroll.scrollTo({ top: wheelTarget, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
          clearTimeout(wheelTimer);
          wheelTimer = setTimeout(() => { wheelTarget = null; }, 350);
      }, { passive: false });

      body.addEventListener('click', (e) => {
          const cell = e.target.closest('.wcal-day');
          if (cell && opts.onSelect) opts.onSelect(parseLocalDate(cell.dataset.date));
      });

      // 中身(ToDoや選択状態)だけ描き直す。スクロール位置はそのまま
      sc.refresh = function () {
          const top = scroll.scrollTop;
          body.innerHTML = rangeHtml(sc.first, sc.weeks);
          sc.focusKey = '';
          if (!sc.sized && measure() && sc.pendingDate) { scrollToDate(sc.pendingDate, false); return; }
          scroll.scrollTop = top;
          updateFocus();
      };
      sc.scrollToMonth = function (y, m, smooth) { scrollToDate(new Date(y, m, 1), smooth); };
      // 矢印で1か月ずつ動かす。なめらかに動いている途中に続けて押されても、押した回数ぶん進める
      let navTarget = null;
      let navTimer = 0;
      sc.stepMonth = function (delta) {
          const base = navTarget || getFocusDate();
          navTarget = new Date(base.getFullYear(), base.getMonth() + delta, 1);
          clearTimeout(navTimer);
          navTimer = setTimeout(() => { navTarget = null; }, 700);
          scrollToDate(navTarget, true);
      };
      sc.getFocusDate = getFocusDate;
      sc.isAttached = () => host.contains(scroll);

      build(sc.pendingDate);
      scrollToDate(sc.pendingDate, false);
      if (window.ResizeObserver) {
          new ResizeObserver(() => {
              // 幅が変わるとマスの大きさが変わり、同じスクロール位置でも別の週が真ん中に来る。
              // いまの位置から月を数え直すとずれるので、変わる前に見ていた月を使う
              const f = sc.sized ? (sc.viewDate || getFocusDate()) : sc.pendingDate;
              if (measure() && f) scrollToDate(f, false);
          }).observe(host);
      }
      return sc;
  }

  // ── 本体から: 淡い色 ──
  function hsvToRgb(h, s, v) {
      const sat = s / 100;
      const val = v / 100;
      const c = val * sat;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = val - c;
      let r = 0, g = 0, b = 0;
      if (h < 60) { r = c; g = x; b = 0; }
      else if (h < 120) { r = x; g = c; b = 0; }
      else if (h < 180) { r = 0; g = c; b = x; }
      else if (h < 240) { r = 0; g = x; b = c; }
      else if (h < 300) { r = x; g = 0; b = c; }
      else { r = c; g = 0; b = x; }
      return {
          r: Math.round((r + m) * 255),
          g: Math.round((g + m) * 255),
          b: Math.round((b + m) * 255)
      };
  }

  function rgbToHex(r, g, b) {
      return `#${[r, g, b].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  }

  function hexToHsv(hex) {
      const rgb = hexToRgb(hex);
      if (!rgb) return { h: 0, s: 100, v: 100 };
      const r = rgb.r / 255;
      const g = rgb.g / 255;
      const b = rgb.b / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const d = max - min;
      let h = 0;
      if (d !== 0) {
          if (max === r) h = 60 * (((g - b) / d + 6) % 6);
          else if (max === g) h = 60 * ((b - r) / d + 2);
          else h = 60 * ((r - g) / d + 4);
      }
      const s = max === 0 ? 0 : (d / max) * 100;
      const v = max * 100;
      return { h: Math.round(h), s: Math.round(s), v: Math.round(v) };
  }

  function hexToRgb(hex) {
      const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
      return m ? { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) } : null;
  }

  function paleHex(h, t) {
      const rgb = hsvToRgb(((h % 360) + 360) % 360, 12 + 0.36 * t, 86 - 0.12 * t);
      return rgbToHex(rgb.r, rgb.g, rgb.b);
  }

  // 今の色にいちばん近い つまみの位置
  function paleFromHex(hex) {
      const hsv = hexToHsv(hex);
      return { h: Math.round(hsv.h) % 360, t: Math.max(0, Math.min(100, Math.round((hsv.s - 12) / 0.36))) };
  }

  // つまみのレールに、選べる色をそのまま並べる
  function paleTrack(colorAt, from, to) {
      const stops = [];
      for (let i = 0; i <= 12; i++) stops.push(colorAt(from + (to - from) * i / 12));
      return 'linear-gradient(to right, ' + stops.join(', ') + ')';
  }

  function setPaleTracks(hueInput, toneInput, h, t) {
      if (hueInput) hueInput.style.setProperty('--track', paleTrack(x => paleHex(x, t), 0, 360));
      if (toneInput) toneInput.style.setProperty('--track', paleTrack(x => paleHex(h, x), 0, 100));
  }

  // ── 小窓(重ねられる)。Esc とうしろを押すと、いちばん上だけ閉じる ──
  const layers = [];
  const page = () => document.querySelector('.wrapper');
  function syncLayers() {
    const open = layers.length > 0, root = document.documentElement;
    if (open && !root.classList.contains('d-locked')) root.style.setProperty('--d-bar', `${window.innerWidth - root.clientWidth}px`);
    root.classList.toggle('d-locked', open);
    // うしろは、押せも読み上げもしないように
    [page(), document.querySelector('.top-buttons'), ...layers.slice(0, -1).map(l => l.el)].forEach(el => { if (el) el.inert = open; });
    if (open) layers[layers.length - 1].el.inert = false;
  }

  // body は HTML。onOk は、だめなときに理由の文を返す(閉じない)。opts: { ok, cancel, icon, onOk, extra: [{ label, danger, run }], ready, wide, onClose }
  function dialog(title, body, opts) {
    const el = document.createElement('div');
    el.className = 'd-overlay';
    const id = `dlg${Date.now()}${layers.length}`;
    el.innerHTML = `<form class="d-dialog${opts.cls ? ' ' + opts.cls : ''}" role="dialog" aria-modal="true" aria-labelledby="${id}" novalidate tabindex="-1">`
      + `<div class="d-title" id="${id}">${escapeHtml(title)}</div><div class="d-body">${body}</div>`
      + `<div class="d-foot"><div class="d-err" role="alert"></div><div class="d-btns">${opts.cancel === false ? '' : `<button type="button" class="d-btn line" data-x="close">${escapeHtml(opts.cancel || getText('cancel'))}</button>`}`
      + `${opts.ok === false ? '' : `<button type="submit" class="d-btn main">${escapeHtml(opts.ok || getText('ok'))}</button>`}</div>`
      + (opts.extra || []).map((x, i) => `<button type="button" class="d-link${x.danger ? ' danger' : ''}" data-extra="${i}">${escapeHtml(x.label)}</button>`).join('') + '</div></form>';
    document.body.appendChild(el);
    const box = el.firstChild, back = document.activeElement;
    let changed = false, done = false;
    const api = {
      el, box,
      q: (sel) => box.querySelector(sel),
      error: (text) => { box.querySelector('.d-err').textContent = text || ''; },
      setOk: (on) => { const b = box.querySelector('.d-btn.main'); if (b) b.disabled = !on; },
      touch: () => { changed = true; },
      close: (value) => {
        if (done) return;
        done = true;
        closePop();
        layers.splice(layers.indexOf(layer), 1);
        syncLayers();
        el.classList.add('is-closing');
        setTimeout(() => el.remove(), prefersReducedMotion() ? 0 : 160);
        if (back && back.isConnected && back !== document.body) back.focus({ preventScroll: true });
        if (opts.onClose) opts.onClose(value);
      }
    };
    const layer = { el, close: api.close };
    layers.push(layer);
    syncLayers();
    const submit = () => {
      const err = opts.onOk ? opts.onOk(api) : '';
      if (typeof err === 'string' && err) { api.error(err); return; }
      if (err !== false) api.close(true);
    };
    box.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    box.addEventListener('input', () => { changed = true; api.error(''); });
    box.addEventListener('timedrumchange', () => { changed = true; });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-x], [data-extra]');
      if (!b) return;
      if (b.dataset.x) api.close(false);
      else opts.extra[b.dataset.extra].run(api);
    });
    // 直しかけのときは、うしろを押しても閉じない(うっかり消えないように)
    el.addEventListener('pointerdown', (e) => { if (e.target === el && !changed) { e.preventDefault(); api.close(false); } });
    box.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); }
    });
    box.querySelectorAll('textarea').forEach(grow);
    box.addEventListener('input', (e) => { if (e.target.tagName === 'TEXTAREA') grow(e.target); });
    if (opts.ready) opts.ready(api);
    const first = box.querySelector('[data-focus]');
    if (first) { first.focus(); if (first.select && first.value) first.select(); } else box.focus({ preventScroll: true });
    return api;
  }

  // 書いた量に合わせて、欄の高さをのばす
  function grow(el) {
    el.style.height = 'auto';
    el.style.height = `${Math.min(260, el.scrollHeight + 4)}px`;
  }

  const confirmBox = (text, opts) => new Promise(resolve => {
    dialog((opts && opts.title) || getText('confirm'), `<p class="d-message">${escapeHtml(text)}</p>`, { cls: 'small', ok: opts && opts.ok, cancel: opts && opts.cancel, onClose: (v) => resolve(!!v) });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.isComposing) return;
    if (pop) { e.preventDefault(); e.stopImmediatePropagation(); closePop(true); } else if (layers.length) { e.preventDefault(); e.stopImmediatePropagation(); layers[layers.length - 1].close(false); }
  }, true);

  // 画面のキーボードが出たら、見えている広さに小窓を合わせる
  if (window.visualViewport) {
    const fit = () => {
      document.documentElement.style.setProperty('--d-h', `${Math.round(visualViewport.height)}px`);
      document.documentElement.style.setProperty('--d-top', `${Math.round(visualViewport.offsetTop)}px`);
    };
    visualViewport.addEventListener('resize', fit);
    visualViewport.addEventListener('scroll', fit);
    fit();
  }

  // ── 押した所から出る一覧(選ぶ欄・グループ・色で共通) ──
  let pop = null; // { el, anchor }
  function closePop(refocus) {
    if (!pop) return;
    const { el, anchor } = pop;
    pop = null;
    el.classList.remove('show');
    setTimeout(() => el.remove(), prefersReducedMotion() ? 0 : 180);
    anchor.setAttribute('aria-expanded', 'false');
    if (refocus && anchor.isConnected) anchor.focus({ preventScroll: true });
  }

  function openPop(anchor, el, opts) {
    closePop();
    el.classList.add('d-pop');
    document.body.appendChild(el);
    pop = { el, anchor };
    anchor.setAttribute('aria-expanded', 'true');
    placePop(opts);
    void el.offsetWidth;
    el.classList.add('show');
  }

  // すぐ下に出す。入らなければ上に
  function placePop(opts) {
    const { el, anchor } = pop, r = anchor.getBoundingClientRect(), edge = 12, gap = 6, max = (opts && opts.max) || 360;
    if (opts && opts.fit) { el.style.width = `${r.width}px`; } else if (!(opts && opts.free)) el.style.minWidth = `${Math.max(180, Math.round(r.width))}px`;
    const h = Math.min(el.scrollHeight + 2, max), below = innerHeight - r.bottom - gap - edge, above = r.top - gap - edge;
    const up = h > below && above > below, room = Math.max(120, Math.min(max, up ? above : below));
    el.style.maxHeight = `${room}px`;
    el.style.left = `${Math.min(innerWidth - el.offsetWidth - edge, Math.max(edge, r.left))}px`;
    if (up) { el.style.bottom = `${innerHeight - r.top + gap}px`; el.style.top = 'auto'; } else { el.style.top = `${r.bottom + gap}px`; el.style.bottom = 'auto'; }
    el.classList.toggle('above', up);
  }
  document.addEventListener('pointerdown', (e) => { if (pop && !pop.el.contains(e.target) && !pop.anchor.contains(e.target)) closePop(); }, true);
  window.addEventListener('scroll', (e) => { if (pop && !(e.target.nodeType === 1 && pop.el.contains(e.target)) && !pop.el.contains(document.activeElement)) closePop(); }, true);
  window.addEventListener('resize', () => { if (pop && !pop.el.contains(document.activeElement)) closePop(); });

  // ── 選ぶ欄 ──
  const selects = new Map(); // id → { options: [[値, 見える名前]], value, onChange, label }
  function select(id, label, value, options, onChange) {
    selects.set(id, { options, value, onChange, label });
    const now = options.find(o => o[0] === value) || options[0];
    return `<button type="button" class="d-select" id="${id}" data-select="${id}" aria-haspopup="listbox" aria-expanded="false" aria-label="${escapeHtml(`${label}: ${now ? now[1] : ''}`)}"><span>${escapeHtml(now ? now[1] : '')}</span></button>`;
  }

  function openSelect(btn, byKey) {
    if (pop && pop.anchor === btn) { closePop(); return; }
    const s = selects.get(btn.dataset.select);
    const el = document.createElement('div');
    el.className = 'cs-pop';
    el.setAttribute('role', 'listbox');
    el.setAttribute('aria-label', s.label);
    el.innerHTML = s.options.map(([v, l, note], i) => `<button type="button" role="option" class="pl-pop-item" data-i="${i}" aria-selected="${v === s.value}" tabindex="-1"><span class="pl-pop-label">${escapeHtml(l)}</span>${note ? `<small>${escapeHtml(note)}</small>` : ''}${CHECK}</button>`).join('');
    openPop(btn, el);
    const items = [...el.children], on = el.querySelector('[aria-selected="true"]') || items[0];
    if (on) el.scrollTop = on.offsetTop - el.clientHeight / 2 + on.offsetHeight / 2;
    el.addEventListener('click', (e) => {
      const it = e.target.closest('.pl-pop-item');
      if (!it) return;
      const [v, l] = s.options[it.dataset.i];
      closePop(true);
      if (v === s.value) return;
      s.value = v;
      btn.firstChild.textContent = l;
      btn.setAttribute('aria-label', `${s.label}: ${l}`);
      s.onChange(v);
    });
    el.addEventListener('keydown', (e) => {
      const at = items.indexOf(document.activeElement);
      const to = { ArrowDown: Math.min(items.length - 1, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: items.length - 1 }[e.key];
      if (e.key === 'Tab') closePop();
      else if (to !== undefined) { e.preventDefault(); items[to].focus(); }
    });
    if (byKey && on) on.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-select]'); if (b) openSelect(b, e.detail === 0); });
  document.addEventListener('keydown', (e) => {
    const b = e.target.closest && e.target.closest('[data-select]');
    if (b && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); openSelect(b, true); }
  });

  // ── 押すと出るメニュー。items: [{ label, run, danger, disabled }] ──
  function menu(btn, items) {
    if (pop && pop.anchor === btn) { closePop(); return; }
    const el = document.createElement('div');
    el.className = 'cs-pop menu';
    el.setAttribute('role', 'menu');
    el.innerHTML = items.map((it, i) => `<button type="button" role="menuitem" class="pl-pop-item${it.danger ? ' danger' : ''}" data-i="${i}"${it.disabled ? ' disabled' : ''}><span class="pl-pop-label">${escapeHtml(it.label)}</span></button>`).join('');
    el.addEventListener('click', (e) => { const b = e.target.closest('.pl-pop-item'); if (b) { closePop(true); items[b.dataset.i].run(); } });
    el.addEventListener('keydown', (e) => {
      const list = [...el.children].filter(x => !x.disabled), at = list.indexOf(document.activeElement), to = { ArrowDown: Math.min(list.length - 1, at + 1), ArrowUp: Math.max(0, at - 1) }[e.key];
      if (to !== undefined) { e.preventDefault(); list[to].focus(); }
    });
    openPop(btn, el);
    const first = el.querySelector('.pl-pop-item:not(:disabled)');
    if (first) first.focus({ preventScroll: true });
  }

  // ── 並んだボタンから1つ選ぶ ──
  const seg = (name, label, value, options) => `<div class="d-seg" role="radiogroup" aria-label="${escapeHtml(label)}" data-seg="${name}" data-value="${escapeHtml(value)}">${options.map(([v, l, dot]) => `<button type="button" role="radio" class="d-seg-btn${v === value ? ' active' : ''}" aria-checked="${v === value}" data-v="${escapeHtml(v)}">${dot ? `<i style="background:${dot}"></i>` : ''}${escapeHtml(l)}</button>`).join('')}</div>`;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.d-seg-btn');
    if (!b) return;
    const box = b.parentElement;
    if (box.dataset.value === b.dataset.v) return;
    box.dataset.value = b.dataset.v;
    [...box.children].forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-checked', String(x === b)); });
    box.dispatchEvent(new CustomEvent('segchange', { bubbles: true }));
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });

  // ── 日付 ──
  const monthNav = (id) => `<div class="date-picker-month-selector"><button type="button" class="calendar-nav-btn" data-month="-1" aria-label="${getText('prevMonth')}">${LEFT}</button><div class="date-picker-month-year" aria-live="polite"></div><button type="button" class="calendar-nav-btn" data-month="1" aria-label="${getText('nextMonth')}">${RIGHT}</button></div><div class="wcal-picker"></div>`;
  // root の中に月の見出しとカレンダーを作る。state(key) → 'selected' | 'range-selected' | ''
  function mountCalendar(root, initial, state, onPick, rows) {
    root.innerHTML = monthNav();
    const label = root.querySelector('.date-picker-month-year'), today = toLocalDateKey(new Date());
    label.textContent = formatCalendarMonthLabel(initial.getFullYear(), initial.getMonth());
    const sc = createWeekScroller({
      host: root.querySelector('.wcal-picker'), dayClass: 'date-picker-day', headerClass: 'date-picker-day-header', visibleRows: rows || 6, initial,
      buildDay: (date) => {
        const key = toLocalDateKey(date), st = state(key);
        return { cls: [key === today ? 'today' : '', st].filter(Boolean), attrs: ` role="button" tabindex="-1" aria-label="${escapeHtml(formatDate(date))}"${st === 'selected' ? ' aria-current="date"' : ''}`, html: String(date.getDate()) };
      },
      onSelect: (date) => onPick(toLocalDateKey(date)),
      onMonthChange: (y, m) => { label.textContent = formatCalendarMonthLabel(y, m); }
    });
    root.querySelectorAll('[data-month]').forEach(b => b.addEventListener('click', () => sc.stepMonth(Number(b.dataset.month))));
    // 矢印キーで日を動かして、Enter で決める
    const box = root.querySelector('.wcal-scroll');
    let at = null;
    box.addEventListener('keydown', (e) => {
      const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (at) onPick(toLocalDateKey(at)); return; }
      if (!n) return;
      e.preventDefault();
      at = at ? wcalAddDays(at, n) : new Date(initial);
      if (!box.querySelector(`[data-date="${toLocalDateKey(at)}"]`)) sc.scrollToMonth(at.getFullYear(), at.getMonth(), false);
      const f = sc.getFocusDate();
      if (f.getMonth() !== at.getMonth() || f.getFullYear() !== at.getFullYear()) sc.scrollToMonth(at.getFullYear(), at.getMonth(), true);
      box.querySelectorAll('.is-at').forEach(x => x.classList.remove('is-at'));
      const cell = box.querySelector(`[data-date="${toLocalDateKey(at)}"]`);
      if (cell) cell.classList.add('is-at');
    });
    return sc;
  }

  // 日付を1つ選ぶ小窓。押したらすぐ決まる。none: 「なしにする」も出す
  function pickDate(value, onPick, none) {
    const d = dialog(getText('pickDate'), '<div class="d-cal"></div>', {
      cls: 'date', cancel: getText('close'), ok: false,
      extra: none && value ? [{ label: getText('noDate'), run: (x) => { x.close(); onPick(null); } }] : [],
      ready: (x) => mountCalendar(x.q('.d-cal'), parseLocalDate(value) || new Date(), key => (key === value ? 'selected' : ''), (key) => { x.close(); onPick(key); })
    });
    d.q('.wcal-scroll').focus({ preventScroll: true });
  }

  // ── グループ: 押すと一覧が出て、いくつでも選べる。8つより多ければ探せる ──
  function groupList(box, all, chosen, onChange) {
    let q = '';
    const many = all.length > 8;
    box.innerHTML = (many ? `<div class="d-group-search"><input type="text" class="d-input" inputmode="search" enterkeyhint="done" autocomplete="off" placeholder="${getText('findGroup')}" aria-label="${getText('findGroup')}"></div>` : '')
      + `<div class="d-group-items"></div><div class="dropdown-divider"></div><div class="d-group-new"><button type="button" class="move-group-add-btn">${PLUS}<span></span></button></div>`;
    const list = box.querySelector('.d-group-items'), add = box.querySelector('.move-group-add-btn'), input = box.querySelector('input');
    const clean = (s) => String(s).replace(/[,、\s]+/g, ' ').trim();
    const draw = () => {
      const k = q.trim().toLowerCase(), hit = all.filter(g => !k || g.toLowerCase().includes(k));
      list.innerHTML = hit.map(g => `<label class="move-group-dropdown-item"><input type="checkbox" class="d-check" data-g="${escapeHtml(g)}"${chosen.has(g) ? ' checked' : ''}><span>${escapeHtml(g)}</span></label>`).join('') || `<div class="d-group-none">${getText(k ? 'noHit' : 'noGroups')}</div>`;
      add.dataset.name = k && !all.some(g => g.toLowerCase() === k) ? clean(q) : '';
      add.querySelector('span').textContent = add.dataset.name ? getText('addNamed').replace('{g}', add.dataset.name) : getText('addGroup');
    };
    const put = (name) => {
      const g = clean(name);
      if (!g) return;
      if (!all.includes(g)) all.push(g);
      chosen.add(g);
      q = '';
      if (input) input.value = '';
      draw();
      onChange();
    };
    list.addEventListener('change', (e) => { const g = e.target.dataset.g; if (e.target.checked) chosen.add(g); else chosen.delete(g); onChange(); });
    // 新しい名前は、その場で打てる
    add.addEventListener('click', () => {
      if (add.dataset.name) { put(add.dataset.name); return; }
      const row = box.querySelector('.d-group-new');
      row.innerHTML = `<input type="text" class="d-input" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="${getText('newGroup')}" aria-label="${getText('newGroup')}"><button type="button" class="d-btn main">${getText('add')}</button>`;
      const f = row.firstChild;
      const go = () => { put(f.value); row.replaceChildren(add); };
      f.focus();
      row.scrollIntoView({ block: 'nearest' });
      row.lastChild.addEventListener('click', go);
      f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); go(); } });
    });
    if (input) {
      input.addEventListener('input', () => { q = input.value; draw(); });
      input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        e.stopPropagation();
        const same = all.find(g => g.toLowerCase() === q.trim().toLowerCase());
        if (q.trim()) put(same || q);
      });
    }
    draw();
  }

  const groupText = (chosen) => [...chosen].join(', ');
  const groupButton = () => `<button type="button" class="d-select wide" data-groups aria-haspopup="true" aria-expanded="false"><span></span></button>`;
  function bindGroupButton(btn, all, chosen, onChange) {
    const show = () => { btn.firstChild.textContent = groupText(chosen) || getText('choose'); btn.classList.toggle('empty', !chosen.size); if (onChange) onChange(); };
    btn.addEventListener('click', () => {
      if (pop && pop.anchor === btn) { closePop(); return; }
      const el = document.createElement('div');
      el.className = 'd-groups';
      groupList(el, all, chosen, show);
      openPop(btn, el, { fit: true, max: 300 });
    });
    show();
  }

  // ── グループの色(本体と同じ10色と、色あい・こさの2本) ──
  const COLORS = ['#9db4c8', '#a8c9a8', '#d9b4a0', '#b8a8c9', '#d9a8b4', '#a0c9c9', '#cfc39a', '#a8b0d9', '#c9a8a0', '#b9c9a0'];
  function openPalette(btn, current, onPreview, onDone) {
    if (pop && pop.anchor === btn) { closePop(); return; }
    const el = document.createElement('div'), start = paleFromHex(current || COLORS[0]);
    el.className = 'group-color-pop';
    el.innerHTML = COLORS.map(c => `<button type="button" class="group-color-swatch${c === String(current).toLowerCase() ? ' is-current' : ''}" style="--c:${c}" data-color="${c}" aria-label="${c}"></button>`).join('')
      + `<div class="pale-picker"><input type="range" class="pale-range" min="0" max="359" value="${start.h}" aria-label="${getText('hue')}"><input type="range" class="pale-range" min="0" max="100" value="${start.t}" aria-label="${getText('tone')}"></div>`;
    const [hue, tone] = el.querySelectorAll('.pale-range');
    const mix = () => paleHex(Number(hue.value), Number(tone.value)).toLowerCase();
    setPaleTracks(hue, tone, start.h, start.t);
    el.addEventListener('input', () => { setPaleTracks(hue, tone, Number(hue.value), Number(tone.value)); onPreview(mix()); });
    el.addEventListener('change', () => onDone(mix()));
    el.addEventListener('click', (e) => { const s = e.target.closest('.group-color-swatch'); if (s) { closePop(true); onDone(s.dataset.color); } });
    openPop(btn, el, { free: true });
  }

  // ── 下に出るお知らせ(「元に戻す」つき) ──
  let barTimer = 0;
  function notice(text, onUndo) {
    let el = document.getElementById('dataToast');
    el.innerHTML = `<span class="undo-bar-text">${escapeHtml(text)}</span>${onUndo ? `<button type="button" class="d-btn main">${getText('undo')}</button>` : ''}<button type="button" class="undo-bar-close" aria-label="${getText('close')}">${CROSS}</button>`;
    const hide = () => { clearTimeout(barTimer); el.classList.remove('show'); };
    el.lastChild.onclick = hide;
    if (onUndo) el.children[1].onclick = () => { hide(); onUndo(); };
    el.classList.add('show');
    clearTimeout(barTimer);
    barTimer = setTimeout(hide, onUndo ? 7000 : 5000);
  }
  const hideNotice = () => { clearTimeout(barTimer); document.getElementById('dataToast').classList.remove('show'); };

  window.DataParts = {
    lang: currentLanguage, esc: escapeHtml, pad: manualPad, dayKey: toLocalDateKey, parseDay: parseLocalDate, formatDate, svg, icons: { CROSS, PLUS },
    drum: (id, value, label) => `<div class="time-drum" id="${id}" data-mode="time" data-value="${value}" aria-label="${escapeHtml(label)}"></div>`,
    mountDrums: mountTimeDrums, getDrum: getTimeDrum, setDrum: setTimeDrum, drumMinutes: parseTimeDrumValue, dayMinutes: TIME_DRUM_MAX,
    dialog, confirm: confirmBox, select, menu, grow, scroller: createWeekScroller, holiday: getHolidayName, seg, pickDate, mountCalendar, monthLabel: formatCalendarMonthLabel, paleHex, paleFromHex, setPaleTracks, groupList, groupButton, bindGroupButton, openPalette, notice, hideNotice, closePop,
    busy: () => layers.length > 0 || !!pop, weekdays: REPEAT_WEEKDAY_KEYS.map(k => getText('weekday_' + k))
  };
})();
