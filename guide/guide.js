/* 使い方ガイドの中身。ガイドのページ(guide/)だけで読み込む
   1件 = { id, cat, title, lead, steps, tips, demo }
     steps : t = 手順の文 / s = 見本の中で押す部品(CSSセレクタ。「セレクタ >> 文字」で中の文字でも選べる)
             act = 押す以外の操作(['type','文字'] など) / ok = できたと見なす条件(書かなければ、押したら)
             s のない手順は、文だけ(見本では丸を付けない)
     demo  : set = 初期値から変える設定 / open = 見本を開いたときの場所 / speed = 時計の早回し / run = 動いているタイマー(何分前に始めたか)
   手順を直したら、tools/check-guide.js を動かすと、書いたとおりに操作できるか確かめられる */
(function () {
  'use strict';

  const SETTINGS = tab => [{ page: 'settings' }, ...(tab ? [{ tab }] : [])];
  const tabStep = name => ({ t: `<b>設定</b>(右上の歯車)の<b>「${name}」</b>を開く`, s: `.settings-tab >> ${name}` });
  const pageStep = (key, name) => ({ t: `メニューの<b>「${name}」</b>を開く`, s: `#mainMenu [data-page="${key}"], #mainMenu button >> ${name}`, ok: `see:#${key}Page.active` });
  const USE = { feature_music: 'true', feature_todo: 'true' };
  const CAL = { ...USE, menu_visibility: '{"timer":true,"stats":true,"list":true,"music":true,"todo":true,"calendar":true}' };

  const GUIDE = [
    // ───────────── はじめて ─────────────
    { id: 'start', cat: 'はじめて', title: '勉強時間をはかる', lead: 'まずはこれだけ覚えれば大丈夫です。押して、終わったらもう一回押す。以上!',
      steps: [
        { t: '<b>「勉強開始」</b>を押す', s: '#startBtn', ok: 'see:#endBtn', wait: 2600 },
        { t: '休むときは<b>「一時停止」</b>', s: '#pauseBtn', ok: 'set:studyPaused=true', wait: 1200 },
        { t: '続きをやるときは<b>「再開」</b>', s: '#pauseBtn', ok: 'set:studyPaused=false', wait: 2600 },
        { t: '終わったら<b>「終了」</b>。記録がついて、積み木が落ちてきます', s: '#endBtn', ok: 'see:#startBtn' }
      ],
      tips: ['はかっている途中でページを閉じても大丈夫。次に開いたとき、ちゃんと続きから出ます。', '見本の時計は、1秒で1分進む早回しです。本物はふつうに進みます。'],
      demo: { speed: 60 } },

    { id: 'group', cat: 'はじめて', title: '教科ごとに分ける(グループ)', lead: '「数学」「英語」のように名前をつけておくと、あとで教科ごとの合計が見られます。つけなくても記録はできます。',
      steps: [
        { t: 'タイマーの<b>「グループを選択」</b>を押す', s: '#timerGroupSelectBtn', ok: 'see:#timerGroupDropdownMenu.open, #timerGroupDropdownMenu.show, #timerGroupDropdownMenu.active' },
        { t: 'はじめての名前なら<b>「グループを追加」</b>', s: '#timerGroupDropdownMenu .timer-group-add-btn', ok: 'see:#textPromptOverlay.show' },
        { t: '名前を入れる', s: '#textPromptInput', act: ['type', '物理'], ok: 'val:#textPromptInput' },
        { t: '<b>「追加」</b>を押すと、そのグループが選ばれます', s: '#textPromptOk', ok: 'gone:#textPromptOverlay.show' },
        { t: 'あとは<b>「勉強開始」</b>。この記録は、選んだグループに入ります', s: '#startBtn', ok: 'see:#endBtn' }
      ],
      tips: ['グループは2つ以上いっしょに選べます。', '一覧から選ぶより文字で打ちたい人は、「設定 → タイマー」の「グループの入力方式」で「テキスト入力」にできます。'],
      demo: {} },

    { id: 'features', cat: 'はじめて', title: '音楽とToDoを使えるようにする', lead: '音楽とToDoは、<b>はじめはオフ</b>です。「どこにもないんだけど?」となったらここ!',
      steps: [
        tabStep('基本'),
        { t: '「使う機能」の<b>「音楽プレイヤー」</b>をオンにする', s: '#toggleMusic', ok: 'set:feature_music=true' },
        { t: '<b>「ToDo」</b>もオンにする(片方だけでもOK)', s: '#toggleTodo', ok: 'set:feature_todo=true' },
        { t: '上のメニューに出てくるので、押して開く', s: '#mainMenu button >> ToDo', ok: 'see:#todoPage.active' }
      ],
      tips: ['いらなくなったら同じ場所でオフにできます。中身は消えません。'],
      demo: { open: SETTINGS() } },

    { id: 'home', cat: 'はじめて', title: 'ホーム画面に追加して、アプリみたいに使う', lead: 'アドレスバーのない、ふつうのアプリみたいな見た目になります。インストールするものはありません。',
      steps: [
        { t: '<b>iPhone</b>: Safariでツミキappを開き、共有ボタンから<b>「ホーム画面に追加」</b>' },
        { t: '<b>Android</b>: Chromeでツミキappを開き、右上のメニューから<b>「ホーム画面に追加」</b>' },
        { t: '<b>PC</b>: ChromeやEdgeなら、アドレスバーの右に出るインストールのボタン' }
      ],
      tips: ['iPhoneでは、Safariで開いたときと、ホーム画面のツミキappで、<b>記録の置き場所が別々</b>です。先にホーム画面へ追加してから使い始めるのがおすすめ。もう記録がある人は<a href="#backup">エクスポート</a>したファイルを、ホーム画面のほうで<a href="#import">インポート</a>してください。'] },

    // ───────────── 記録 ─────────────
    { id: 'manual', cat: '記録', title: 'タイマーを押し忘れた(あとから記録を足す)', lead: 'めちゃくちゃ勉強したのにタイマーを押してなかった...ってとき。あとから足せます!',
      steps: [
        tabStep('記録'),
        { t: '<b>「記録の手動入力と編集」</b>をオンにする(最初の1回だけ)', s: '#toggleManualRecord', ok: 'set:manual_record_enabled=true' },
        pageStep('list', 'リスト'),
        { t: '<b>「記録を追加」</b>(スマホでは＋のボタン)を押す', s: '#manualAddBtn', ok: 'see:#manualRecordOverlay.show' },
        { t: '始めた時刻と終わった時刻を合わせる。数字を上下にずらすか、数字を押して打ち込めます', s: '#manualRecordStart', act: ['drum', 'm', -1, 20], ok: 'chg:#manualRecordStart' },
        { t: '<b>「保存」</b>を押す', s: '#manualRecordSave', ok: 'gone:#manualRecordOverlay.show' }
      ],
      tips: ['別の日の記録は、いちばん上の日付を押して選びます。', '同じ画面でグループ・一時停止・メモも入れられます。'],
      demo: { open: SETTINGS() } },

    { id: 'fixtime', cat: '記録', title: '押すのが遅れた・止め忘れた(時刻を直す)', lead: 'タイマーの下に出る小さなボタンで直せます。設定はいりません。',
      steps: [
        { t: '押すのが遅れたときは、はかっている途中で<b>「始まりの時刻を直す」</b>', s: '.session-fix-btn >> 始まりの時刻を直す', ok: 'see:#timeFixOverlay.show' },
        { t: '<b>「15分前」</b>などを押すか、数字をずらして合わせる', s: '#timeFixChips button >> 15分前', ok: 'chg:#timeFixInput' },
        { t: '<b>「保存」</b>', s: '#timeFixSave', ok: 'gone:#timeFixOverlay.show' },
        { t: '止め忘れたときは、まず<b>「終了」</b>を押す', s: '#endBtn', ok: 'see:#startBtn' },
        { t: 'すぐ下の<b>「終わりの時刻を直す」</b>を押す', s: '.session-fix-btn >> 終わりの時刻を直す', ok: 'see:#timeFixOverlay.show' },
        { t: '本当に終えた時刻に合わせて、<b>「保存」</b>', s: '#timeFixChips button >> 30分前', ok: 'chg:#timeFixInput' },
        { t: '合計が短くなりました!', s: '#timeFixSave', ok: 'gone:#timeFixOverlay.show' }
      ],
      tips: ['まちがえて「終了」を押したときは、となりの「このセッションを続ける」で続きからはかれます。', 'このボタンは終えた直後だけ出ます。あとから直すときは<a href="#edit">記録の編集</a>へ。'],
      demo: { run: 95 } },

    { id: 'edit', cat: '記録', title: '記録を直す(よけいに動いた時間を引く)', lead: 'お風呂の間ずっとタイマーが動いてた...。その時間を「一時停止」として足せば、勉強時間から引かれます。',
      steps: [
        pageStep('list', 'リスト'),
        { t: '直したい記録を押して選ぶ', s: '#historyList .history-item', ok: 'see:#listSelectionBar.active' },
        { t: '<b>「編集」</b>を押す(PCは、記録をダブルクリックでも開きます)', s: '#editRecordBtn', ok: 'see:#manualRecordOverlay.show' },
        { t: '<b>「一時停止を追加」</b>を押す', s: '.manual-pause-add', ok: 'see:#manualPauseEditor' },
        { t: '勉強していなかった時間に合わせる。「勉強した時間」がその場で変わります', s: '#manualPauseEnd', act: ['drum', 'm', 1, 10], ok: 'chg:#manualPauseEnd' },
        { t: '<b>「保存」</b>を押す', s: '#manualRecordSave', ok: 'gone:#manualRecordOverlay.show' }
      ],
      tips: ['「編集」が出ないときは、「設定 → 記録」の<b>「記録の手動入力と編集」</b>をオンにしてください。', '始まりと終わりの時刻、グループ、メモも同じ画面で直せます。'],
      demo: { set: { manual_record_enabled: 'true' } } },

    { id: 'move', cat: '記録', title: 'グループをまちがえた(別のグループへ移す)', lead: 'グループ名ミスったぁ...バナナにしちまったぁ☆....ってときもご安心ください。時間はそのままで、グループだけ変えられます。',
      steps: [
        pageStep('list', 'リスト'),
        { t: '記録を押して選ぶ', s: '#historyList .history-item', ok: 'see:#listSelectionBar.active' },
        { t: '<b>「編集」</b>を押す', s: '#editRecordBtn', ok: 'see:#manualRecordOverlay.show' },
        { t: '<b>「グループ」</b>の欄を押す', s: '#manualGroupBtn', ok: 'see:#manualGroupMenu.open' },
        { t: '正しいグループに印をつけて、まちがいの印を外す', s: '#manualGroupMenu label >> 理科', ok: 'click' },
        { t: '<b>「保存」</b>を押す', s: '#manualRecordSave', ok: 'gone:#manualRecordOverlay.show' }
      ],
      tips: ['「編集」が出ないときは、「設定 → 記録」の「記録の手動入力と編集」をオンに。', '名前そのものを変えたいときは<a href="#groups">グループの整理</a>がはやいです。ぜんぶの記録がまとめて変わります。'],
      demo: { set: { manual_record_enabled: 'true' } } },

    { id: 'memo', cat: '記録', title: 'やったことをメモに残す', lead: '「英単語50個」みたいな一言を、終えるときに書けます。リストに出て、検索でも探せます。',
      steps: [
        tabStep('タイマー'),
        { t: '<b>「終えるときに、やったことをメモする」</b>をオンにする', s: '#toggleSessionMemo', ok: 'set:session_memo_enabled=true' },
        pageStep('timer', 'タイマー'),
        { t: 'いつもどおり<b>「勉強開始」</b>', s: '#startBtn', ok: 'see:#endBtn', wait: 1500 },
        { t: '<b>「終了」</b>を押すと、メモの欄が出ます', s: '#endBtn', ok: 'see:#textPromptOverlay.show' },
        { t: 'やったことを書く', s: '#textPromptInput', act: ['type', '英単語 50個'], ok: 'val:#textPromptInput' },
        { t: '<b>「保存」</b>。書きたくない日は「メモしない」でOK', s: '#textPromptOk', ok: 'gone:#textPromptOverlay.show' }
      ],
      tips: ['あとから直すときは、リストで記録を選んで「メモ」か「編集」を押します。'],
      demo: { open: SETTINGS() } },

    { id: 'undo', cat: '記録', title: '記録を消す・元に戻す', lead: '消したあとに「あっ」となっても、<b>5分以内なら戻せます</b>。落ち着いて!',
      steps: [
        pageStep('list', 'リスト'),
        { t: '消したい記録を押して選ぶ(いくつでも)', s: '#historyList .history-item', ok: 'see:#listSelectionBar.active' },
        { t: '<b>ゴミ箱</b>のボタンを押す', s: '#deleteBtn', ok: 'see:#customConfirmOverlay.show' },
        { t: '<b>「了解」</b>で消えます', s: '#confirmOk', ok: 'see:#undoBar.show' },
        { t: 'まちがえたら、下に出る<b>「元に戻す」</b>', s: '#undoBarBtn', ok: 'gone:#undoBar.show' }
      ],
      tips: ['下のお知らせが消えていても、5分以内なら「設定 → その他」の「元に戻せる操作」から戻せます。インポートやToDoの削除も同じです。', 'PCは、選んで Delete で削除、Esc で選択を解除、Ctrl+A でぜんぶ選択できます。'],
      demo: {} },

    { id: 'find', cat: '記録', title: '記録を探す・並べかえる', lead: '日付・時刻・グループ・メモの文字で探せます。',
      steps: [
        pageStep('list', 'リスト'),
        { t: '検索の欄に、グループ名や日付を入れる', s: '#searchInput', act: ['type', '数学'], ok: 'val:#searchInput' },
        { t: '欄の右の×で、検索をやめる', s: '#listSearchClear', ok: 'empty:#searchInput' },
        { t: '<b>「新しい順」</b>を押すと、並べかえられます', s: '#sortSelect + * + .cs-hit, .cs-hit[aria-label^="並び替え"]', ok: 'see:#customSelectPopover.show' },
        { t: '<b>「時間が長い順」</b>を選ぶ', s: '#customSelectPopover button >> 時間が長い順', ok: 'gone:#customSelectPopover.show' }
      ],
      tips: ['となりの「すべてのグループ」で、1つの教科だけに絞れます。'],
      demo: {} },

    { id: 'stats', cat: '記録', title: '統計で見返す', lead: '総勉強時間、連続日数、グループごとの時間...。名前の通り、いろいろ見れます。',
      steps: [
        pageStep('stats', '統計'),
        { t: 'いちばん上は、その日の勉強。<b>左の矢印</b>で前の日へ', s: '#dailyTimelineSection button[aria-label="前の日"]' },
        { t: 'グラフの<b>「週・月・年・全期間」</b>を切り替える', s: '#statsGraphContainer button >> 週' },
        { t: '矢印で前の週や前の月へ。下のグループごとの時間もいっしょに変わります', s: '#statsGraphContainer button[aria-label="前の期間"]' }
      ],
      tips: ['グラフの棒や、いちばん下のカレンダーのマスを押すと、その日の勉強が上に出ます。', 'グラフの種類(棒・折れ線・面)や出す場所は「設定 → 記録」の「グラフ表示」で変えられます。'],
      demo: {} },

    { id: 'blocks', cat: '記録', title: '積み木を見る・みんなに見せる', lead: '30分の勉強で、積み木が1つ積まれます。ツミキappなので。',
      steps: [
        pageStep('stats', '統計'),
        { t: '<b>「積み木」</b>を押す', s: '#statsPage button >> 積み木', ok: 'see:#tsumikiOverlay.show' },
        { t: '山は左右にずらすと回せます。<b>「もういちど積む」</b>で最初から積みなおし', s: '#tsumikiOverlay button >> もういちど積む' },
        { t: '<b>「共有」</b>を押すと、画像ができます', s: '#tsumikiShareBtn', ok: 'see:#tsumikiShareOverlay.show' }
      ],
      tips: ['「画像を保存」して、XやMisskeyの投稿に添えてください。ハッシュタグは「#積む積み木」です。', '積み木の色は、グループごとに変わります。全部同じ色がいい人は「設定 → 記録」の「積み木をグループごとに色分け」をオフに。'],
      demo: {} },

    { id: 'week', cat: '記録', title: '今週のまとめと、自己ベスト', lead: '先週より増えた? いちばんがんばった日はいつ? がすぐ分かります。',
      steps: [
        pageStep('stats', '統計'),
        { t: '<b>「今週」</b>を押す', s: '#statsPage button >> 今週', ok: 'see:#weekOverlay.show' },
        { t: '左の矢印で、前の週も見られます', s: '#weekPrevBtn' },
        { t: '×で閉じる', s: '#weekOverlay .tsumiki-close', ok: 'gone:#weekOverlay.show' },
        { t: '<b>「自己ベスト」</b>を押す', s: '#statsPage button >> 自己ベスト', ok: 'see:#bestOverlay.show' }
      ],
      demo: {} },

    { id: 'recap', cat: '記録', title: '1年のふりかえり(12月1日〜1月15日だけ)', lead: '年末年始だけのお楽しみです。1年ぶんの積み木が、スクロールで積み上がっていきます。',
      steps: [
        pageStep('stats', '統計'),
        { t: '上のほうに出る<b>「ふりかえり」</b>を押す', s: '#statsPage button >> のふりかえり', ok: 'see:#recapOverlay.show' },
        { t: '下へスクロールしていく。最後に、1年を1枚の画像にまとめられます' }
      ],
      demo: { date: [12, 25] } },

    // ───────────── タイマー ─────────────
    { id: 'focus', cat: 'タイマー', title: 'フォーカスモード(集中と休憩を自動で切り替え)', lead: '25分やって5分休む、いわゆるポモドーロ。時間は自由に変えられます。',
      steps: [
        { t: 'タイマーの<b>「フォーカス」</b>を押す', s: '#toggleFocusModeMain button >> フォーカス', ok: 'set:focus_mode_enabled=true' },
        { t: '<b>「勉強開始」</b>。残り時間が減っていきます', s: '#startBtn', ok: 'see:#endBtn' },
        { t: '集中時間が終わると、音が鳴って自動で<b>休憩</b>になります(見本では、ちょっと待つと変わります)', s: '#focusPhaseLabel', act: ['wait'], ok: 'see:#focusPhaseLabel >> 休憩' }
      ],
      tips: ['時間は「設定 → タイマー」の「集中時間」「休憩時間」で。', 'フォーカスを使わない人は、同じ所の「フォーカスモード切替を表示」をオフにすると、切り替えごと隠せます。'],
      demo: { speed: 240 } },

    { id: 'autostop', cat: 'タイマー', title: '時間が来たら自動で止める', lead: '「30分だけ」と決めてやるときに。寝落ち対策にもどうぞ。',
      steps: [
        { t: '<b>時計のボタン</b>(自動停止)を押す', s: '#timerAutoStopPill', ok: 'see:#timerAutoStopPanelWrap button' },
        { t: '止まったときに<b>「一時停止」</b>にするか<b>「終了」</b>にするかを選ぶ', s: '#timerAutoStopPanelWrap button >> 終了', ok: 'set:auto_stop_action=end' },
        { t: '止めたい時間を選ぶ。好きな分数を入れて「セット」でもOK', s: '#timerAutoStopPanelWrap button >> 10分後' },
        { t: 'あとは<b>「勉強開始」</b>。残り時間が出ます', s: '#startBtn', ok: 'see:#endBtn' }
      ],
      tips: ['音楽のページにも同じボタンがあります。曲を聞きながら寝る人向け。', '並んでいる分数は「設定 → タイマー」の「自動停止のプリセット」で変えられます。'],
      demo: {} },

    { id: 'fullscreen', cat: 'タイマー', title: '時計を大きく出す', lead: '机にスマホを立てかけて使うときに。',
      steps: [
        { t: '時計の右上の<b>四角いマーク</b>を押す', s: '#fullscreenTimerBtn', ok: 'see:#fullscreenTimerOverlay' },
        { t: 'どこかを押すと元に戻ります', s: '#fullscreenTimerOverlay', ok: 'gone:#fullscreenTimerOverlay' }
      ],
      tips: ['はかっている間は、スマホの画面が勝手に暗くなりません(対応しているブラウザだけ)。いやな人は「設定 → タイマー」の「計測中は画面を消さない」をオフに。'],
      demo: {} },

    { id: 'goal', cat: 'タイマー', title: '1日の目標を決める', lead: 'タイマーの下に「今日どこまで来たか」が出ます。届かない日があっても大丈夫です。',
      steps: [
        tabStep('記録'),
        { t: '「1日の目標」の<b>「目標を決める」</b>をオンにする', s: '#toggleGoal', ok: 'set:goal_enabled=true' },
        { t: '＋と−で時間を合わせる(15分ずつ)', s: '#goalPlusBtn' },
        pageStep('timer', 'タイマー')
      ],
      tips: ['届いたら「ピロン♪」と鳴ります。音は「設定 → 通知」で消せます。'],
      demo: { open: SETTINGS() } },

    { id: 'board', cat: 'タイマー', title: '今週・今月の目標を大きく出す', lead: '「英単語帳を1周する」みたいな言葉の目標を、タイマーの上に出せます。',
      steps: [
        tabStep('記録'),
        { t: '「今週・今月の目標」の<b>「タイマーの上に大きく出す」</b>をオンにする', s: '#toggleGoalBoard', ok: 'set:goal_board_enabled=true' },
        pageStep('timer', 'タイマー'),
        { t: '<b>「今週の目標を決める」</b>を押す', s: '#timerGoalBoard button >> 今週の目標', ok: 'see:#textPromptOverlay.show' },
        { t: '目標を書く', s: '#textPromptInput', act: ['type', '英単語帳を1周する'], ok: 'val:#textPromptInput' },
        { t: '<b>「保存」</b>', s: '#textPromptOk', ok: 'gone:#textPromptOverlay.show' }
      ],
      tips: ['週(日曜から)や月が変わると空に戻るので、また新しく決められます。'],
      demo: { open: SETTINGS() } },

    { id: 'exam', cat: 'タイマー', title: '受験や試験までの日数を出す', lead: '「受験まで あと○日」をタイマーの下に出します。',
      steps: [
        tabStep('記録'),
        { t: '「受験カウントダウン」の<b>「受験までの日数を出す」</b>をオンにする', s: '#toggleExam', ok: 'set:exam_enabled=true' },
        { t: '日付のボタンを押して、カレンダーから日にちを選ぶ', s: '#examDateBtn', ok: 'see:#commonDatePicker.show' },
        { t: '名前の欄は「共通テスト」や「英検」にも変えられます' }
      ],
      demo: { open: SETTINGS() } },

    { id: 'mytext', cat: 'タイマー', title: 'タイマーの下に、好きな言葉を出す', lead: '推しの名言でも、自分へのツッコミでも。',
      steps: [
        { t: 'タイマーの下の文を押す(PCは、文の横の<b>鉛筆</b>)', s: '#sessionInfoWrap', act: ['call', 'openSessionInfoEditor'], ok: 'see:#sessionInfoWrap.editing' },
        { t: '好きな言葉を書く', s: '#sessionInfoEditorInput', act: ['type', '昨日の自分に勝つ'], ok: 'val:#sessionInfoEditorInput' },
        { t: '<b>「保存」</b>。空にして保存すると、元に戻ります', s: '#sessionInfoEditor button >> 保存', ok: 'gone:#sessionInfoWrap.editing' }
      ],
      tips: ['はかっている間も出したいときは「設定 → タイマー」の「自分で書いた文を、計測中も出す」をオンに。'],
      demo: { set: { session_info_custom_text: '' } } },

    // ───────────── ToDo ─────────────
    { id: 'todo', cat: 'ToDo', title: 'ToDoを足す・日付を決める', lead: '宿題でも買い物でも。<a href="#features">ToDoをオン</a>にしてから使います。',
      steps: [
        pageStep('todo', 'ToDo'),
        { t: 'やることを入れる。下にボタンが並びます', s: '#todoInput', act: ['type', '英検の申し込み'], ok: 'val:#todoInput' },
        { t: '日付を決めるなら<b>「日付なし」</b>を押す', s: '#todoAddOptionsList .todo-chip >> 日付なし', ok: 'see:#todoAddOptionsList .todo-date-quick-btn' },
        { t: '<b>「明日」</b>を押すか、カレンダーの日にちを押す', s: '#todoAddOptionsList .todo-date-quick-btn >> 明日' },
        { t: '<b>「追加」</b>を押す', s: '#todoAdd button >> 追加', ok: 'has:todos=英検の申し込み' },
        { t: '<b>「すべて」</b>にすると、明日からのぶんも見えます', s: '.todo-filter-btn >> すべて' }
      ],
      tips: ['日付は「1日・期間・締め切り・複数の日」から選べます。', '大事なものは「優先度: 通常」を押して「高」に。色は「設定 → ToDo」で変えられます。', '足したあとで変えるときは、右の設定ボタンから。'],
      demo: { set: USE } },

    { id: 'repeat', cat: 'ToDo', title: '毎日・毎週くり返すToDo', lead: 'チェックをつけても、次の日(次の週)になるとまた出てきます。逃げられません。',
      steps: [
        pageStep('todo', 'ToDo'),
        { t: 'やることを入れる', s: '#todoInput', act: ['type', '漢字を10個'], ok: 'val:#todoInput' },
        { t: '<b>「繰り返さない」</b>を押す', s: '#todoAddOptionsList .todo-chip >> 繰り返さない', ok: 'see:#todoAddOptionsList .todo-seg-btn >> 毎日' },
        { t: '<b>「毎日」</b>を選ぶ。毎週なら曜日、毎月なら日にちも選べます', s: '#todoAddOptionsList .todo-seg-btn >> 毎日' },
        { t: '<b>「追加」</b>を押す', s: '#todoAdd button >> 追加', ok: 'has:todos=漢字を10個' }
      ],
      demo: { set: USE } },

    { id: 'notify', cat: 'ToDo', title: '決めた時刻に知らせてもらう', lead: 'ToDoに時刻をつけると、その時刻に通知が来ます。',
      steps: [
        pageStep('todo', 'ToDo'),
        { t: 'やることを入れる', s: '#todoInput', act: ['type', '塾に行く'], ok: 'val:#todoInput' },
        { t: '<b>「時刻なし」</b>を押す', s: '#todoAddOptionsList .todo-chip >> 時刻なし', ok: 'see:#todoAddOptionsList button >> 時刻を決める' },
        { t: '<b>「時刻を決める」</b>を押して、数字を合わせる', s: '#todoAddOptionsList button >> 時刻を決める', ok: 'see:#todoAddOptionsList .time-drum' },
        { t: 'ブラウザが「通知を出していい?」と聞いてきたら、許可する(はじめての1回だけ)' },
        { t: '<b>「追加」</b>を押す', s: '#todoAdd button >> 追加', ok: 'has:todos=塾に行く' },
        { t: '来るか心配なら、<b>設定</b>(右上の歯車)を開いて...', s: '#settingsBtn', ok: 'see:#settingsPage.active' },
        { t: '<b>「通知」</b>を開き、「ブラウザ通知: 許可済み」になっているか見る', s: '.settings-tab >> 通知' }
      ],
      tips: ['ふつうは、ツミキappを開いている間に届きます。閉じていても欲しいときは、同じ画面の<b>「閉じていてもToDoを通知する」</b>をオンに。iPhoneは<a href="#home">ホーム画面に追加</a>したツミキappで使えます。', '「5分前」「30分前」のように早めに知らせることもできます。', '来ないときは「テスト通知を送る」で確かめられます。'],
      demo: { set: USE } },

    { id: 'calendar', cat: 'ToDo', title: 'カレンダーで予定を見る・メモを書く', lead: '日付を決めたToDoが、そのまま予定になります。日本の祝日も出ます。',
      steps: [
        tabStep('基本'),
        { t: '「メニューに出すページと並び順」の<b>「カレンダー」</b>をオンにする', s: '#menuOrderList .menu-order-item >> カレンダー', act: ['click', '.toggle-switch'], ok: 'has:menu_visibility="calendar":true' },
        pageStep('calendar', 'カレンダー'),
        { t: '日にちを押すと、その日の画面が開きます', s: '#calendarGrid .is-today, #calendarGrid .today, #calendarGrid [data-today]', ok: 'see:#calendarDayDialog.show' },
        { t: '<b>「メモ」</b>に一言書いておけます。ToDoもここから足せます', s: '#calendarDayMemo', act: ['type', '模試おつかれ!'], ok: 'has:calendar_memos=模試おつかれ' }
      ],
      tips: ['マスの色がこい日ほど、長く勉強した日です。', 'カレンダーは、ToDoの中の「カレンダー」からも見られます(メニューに出していないとき)。'],
      demo: { set: USE, open: SETTINGS() } },

    // ───────────── 暗記・教材 ─────────────
    { id: 'cards', cat: '暗記・教材', title: '暗記カードを作る', lead: '1枚ずつでも、まとめてドサッとでも作れます。',
      steps: [
        pageStep('stats', '統計'),
        { t: '<b>「暗記カード」</b>を押す', s: '#statsPage button >> 暗記カード', ok: 'see:#flashcardOverlay.show' },
        { t: '新しいデッキ(カードの束)の名前を入れる', s: '#fcNewGroupInput', act: ['type', '古文単語'], ok: 'val:#fcNewGroupInput' },
        { t: '<b>「追加」</b>を押す', s: '#fcBody .fcx-row-input button >> 追加', ok: 'has:flashcards=古文単語' },
        { t: 'できたデッキの<b>「＋ カード追加」</b>を押す', s: '#fcBody button >> カード追加', ok: 'see:#fcCardFormWrap button' },
        { t: '<b>「まとめて」</b>を選ぶ', s: '#fcCardFormWrap .todo-seg-btn >> まとめて', ok: 'see:#fcCardFormWrap textarea' },
        { t: '1行に1枚、<b>「問題 / 答え」</b>の形で書く', s: '#fcCardFormWrap textarea', act: ['type', 'あはれ / しみじみとした趣がある\nをかし / 趣がある\nいと / とても'], ok: 'val:#fcCardFormWrap textarea' },
        { t: '<b>「追加」</b>でできあがり!', s: '#fcCardFormWrap .primary', ok: 'has:flashcards=をかし' }
      ],
      tips: ['ExcelやQuizletからコピーして、そのまま貼り付けることもできます。', '「通常」なら画像もつけられます。「数式」は、毎回ちがう数の計算問題を出してくれます。'],
      demo: { set: { flashcards: '{"groups":[]}' } } },

    { id: 'study', cat: '暗記・教材', title: '暗記カードで覚える・クイズで試す', lead: 'めくって覚えたら、クイズで本当に覚えたか確かめましょう。',
      steps: [
        pageStep('stats', '統計'),
        { t: '<b>「暗記カード」</b>を押す', s: '#statsPage button >> 暗記カード', ok: 'see:#flashcardOverlay.show' },
        { t: 'デッキの<b>「学習」</b>を押す', s: '#fcBody .fcx-study-btn', ok: 'see:#fcViewerOverlay.show' },
        { t: 'カードを押してめくる', s: '#fcCardScene' },
        { t: '覚えていたら<b>「わかった」</b>、だめなら「まだ」', s: '#fcJudgeRow .known' },
        { t: '途中でも<b>「閉じる」</b>でやめられます', s: '#fcViewerCloseBtn', ok: 'gone:#fcViewerOverlay.show' },
        { t: 'デッキの名前を押して開く', s: '#fcBody .fcx-deck-main', ok: 'see:#fcBody button >> クイズ' },
        { t: '<b>「クイズ」</b>は、答えを打ち込むテストです', s: '#fcBody button >> クイズ', ok: 'see:#fcQuizInput' },
        { t: '答えを入れる', s: '#fcQuizInput', act: ['type', 'りんご'], ok: 'val:#fcQuizInput' },
        { t: '<b>「答え合わせ」</b>', s: '#fcQuizCheckBtn' }
      ],
      tips: ['大文字・小文字や、空白のちがいは気にしません。書き方がちがうだけなら「合っていたことにする」を押せます。', 'まちがえた問題だけ、もう一度できます。'],
      demo: {} },

    { id: 'books', cat: '暗記・教材', title: '教材の進みぐあいを記録する', lead: '問題集があと何ページか、いつ終わりそうかを出してくれます。',
      steps: [
        pageStep('stats', '統計'),
        { t: '<b>「教材」</b>を押す', s: '#statsPage button >> 教材', ok: 'see:#booksOverlay.show' },
        { t: '<b>「教材を追加」</b>を押す', s: '#booksBody .books-add', ok: 'see:#bookEditOverlay.show' },
        { t: '教材の名前を入れる', s: '#bookEditName', act: ['type', '化学の一問一答'], ok: 'val:#bookEditName' },
        { t: '全部でどれだけあるかを入れる(ページ・問・章・語から選べます)', s: '#bookEditTotal', act: ['type', '200'], ok: 'val:#bookEditTotal' },
        { t: '<b>「保存」</b>を押す', s: '#bookEditSave', ok: 'gone:#bookEditOverlay.show' },
        { t: '進んだら<b>「+10」</b>などを押すだけ', s: '#booksBody .book-step >> +10' }
      ],
      tips: ['「目標の日」を決めると、1日にどれだけ進めばいいかも出ます。'],
      demo: {} },

    // ───────────── 音楽 ─────────────
    { id: 'music', cat: '音楽', title: '手元の曲を流す', lead: '持っている曲のファイルをぶち込んで流せます。<a href="#features">音楽をオン</a>にしてから使います。',
      steps: [
        pageStep('music', '音楽'),
        { t: 'プレイリストの<b>「追加」</b>を押す', s: '#playlistAddBtn', ok: 'see:#playlistPopover.show' },
        { t: '<b>「ファイルを追加」</b>を押して、曲を選ぶ(見本では、見本の曲が入ります)', s: '#playlistPopover button >> ファイルを追加', ok: 'see:#playlist >> 見本の曲' },
        { t: '曲を押すと流れます', s: '#playlist .playlist-item' }
      ],
      tips: ['mp3・wav・flac・m4a・aac・ogg・webm・opus と、mp4・mov・m4v などの動画が使えます。', '「フォルダ内を一括追加」なら、まとめて入ります。', '曲はこの端末のブラウザの中だけに入ります。エクスポートには入りません。'],
      demo: { set: USE } },

    { id: 'youtube', cat: '音楽', title: 'YouTubeの音楽を流す', lead: 'なんと!! できます!!! はじめはオフなので、オンにしてから。',
      steps: [
        tabStep('音楽'),
        { t: '<b>「音楽にYoutube動画を追加」</b>をオンにする', s: '#toggleYoutubeVideo', ok: 'set:youtube_music_enabled=true' },
        { t: 'メニューの<b>「再生」</b>を開く(「音楽」の名前が、オンにするとこれに変わります)', s: '#mainMenu button >> 再生', ok: 'see:#musicPage.active' },
        { t: 'プレイリストの<b>「追加」</b>を押す', s: '#playlistAddBtn', ok: 'see:#playlistPopover.show' },
        { t: '<b>「YouTube動画を追加」</b>を押す', s: '#playlistPopover button >> YouTube動画を追加', ok: 'see:#textPromptOverlay.show' },
        { t: '動画のURLを貼り付ける', s: '#textPromptInput', act: ['type', 'https://youtu.be/jNQXAC9IVRw'], ok: 'val:#textPromptInput' },
        { t: '<b>「追加」</b>を押すと、曲の並びに入ります。あとは押すだけ!', s: '#textPromptOk', ok: 'has:music_playlists_v2=jNQXAC9IVRw' }
      ],
      tips: ['見本の中では、動画は流れません。本物では流れます。', '動画を流している間は、小さなプレイヤーがずっと出ます。YouTubeの決まりなので消せません。', '「設定 → 音楽」の音楽プレイヤーの設定が出てこないときは、先に<a href="#features">音楽をオン</a>に。'],
      demo: { set: USE, open: SETTINGS() } },

    { id: 'spotify', cat: '音楽', title: 'Spotifyをプレイリストに入れる', lead: '曲・アルバム・プレイリストのURLを、曲の並びに入れられます。',
      steps: [
        tabStep('音楽'),
        { t: '<b>「プレイリストにSpotifyを追加」</b>をオンにする', s: '#toggleSpotify', ok: 'set:spotify_enabled=true' },
        pageStep('music', '音楽'),
        { t: 'プレイリストの<b>「追加」</b>を押す', s: '#playlistAddBtn', ok: 'see:#playlistPopover.show' },
        { t: '<b>「Spotifyを追加」</b>を押して、URLを貼り付ける', s: '#playlistPopover button >> Spotifyを追加', ok: 'see:#textPromptOverlay.show' }
      ],
      tips: ['同じブラウザでSpotifyにログインしていると1曲まるごと、していないと30秒くらいの試聴になります。', '音量は、Spotifyの側で変えてください。'],
      demo: { set: USE, open: SETTINGS() } },

    { id: 'playlist', cat: '音楽', title: 'プレイリストを分ける・ループする', lead: '「作業用」「寝る前」みたいに分けられます。',
      steps: [
        pageStep('music', '音楽'),
        { t: '<b>「＋」</b>(新しいプレイリスト)を押す', s: '#playlistTabs .pl-tab-add', ok: 'see:#textPromptOverlay.show' },
        { t: '名前を入れる', s: '#textPromptInput', act: ['type', '作業用'], ok: 'val:#textPromptInput' },
        { t: '決めると、新しいプレイリストに切り替わります', s: '#textPromptOk', ok: 'gone:#textPromptOverlay.show' },
        { t: '<b>ループ</b>と<b>シャッフル</b>は、再生ボタンの両どなり', s: '#loopBtn', ok: 'set:music_loop=true' }
      ],
      tips: ['名前の変更・並べかえ・削除は、「…」のメニューから。', '曲の順番は、左のつまみを動かして変えられます。'],
      demo: { set: USE } },

    { id: 'mini', cat: '音楽', title: 'ミニプレイヤーの場所や大きさを変える', lead: 'ほかのページにいるときに出る、小さなプレイヤーです。じゃまなら動かすか、消してください。',
      steps: [
        tabStep('音楽'),
        { t: '<b>「ミニプレイヤーを表示」</b>で、出す・出さないを決める', s: '#toggleMiniPlayer', ok: 'set:mini_player_enabled=false' },
        { t: 'もう一度押すと、また出ます', s: '#toggleMiniPlayer', ok: 'set:mini_player_enabled=true' },
        { t: '<b>「ミニプレイヤーの最小モード」</b>なら、動画だけを小さく出します', s: '#toggleMiniPlayerMinimal', ok: 'set:mini_player_minimal=true' }
      ],
      tips: ['PCでは「ミニプレイヤーの位置」で四すみを選べます。「ミニプレイヤーの自由設置」をオンにすると、好きな場所に置けます。', 'スマホでは、いつも画面の下に出ます。下へすべらせると閉じます。'],
      demo: { set: USE, open: SETTINGS() } },

    // ───────────── カスタマイズ ─────────────
    { id: 'theme', cat: 'カスタマイズ', title: '色を変える・ダークモード', lead: '用意してあるのは7色。物足りない人は、自分で作れます。',
      steps: [
        { t: '右上の<b>月のボタン</b>で、ダークモードに', s: '.theme-toggle', ok: 'set:mode=dark' },
        { t: 'もう一度押すと、明るいほうに戻ります', s: '.theme-toggle', ok: 'set:mode=light' },
        { t: '<b>設定</b>(右上の歯車)の<b>「外観」</b>を開く', s: '.settings-tab >> 外観' },
        { t: '<b>「テーマカラー」</b>から好きな色を選ぶ', s: '.theme-options .theme-option >> パープル', act: ['key', 'Enter'], ok: 'set:theme=purple' },
        { t: '<b>「カスタム」</b>なら、色あいとこさを自分で決められます', s: '.theme-options .theme-option >> カスタム', act: ['key', 'Enter'], ok: 'set:theme=custom' },
        { t: '「色あい」を動かす。<b>「画像から色をとる」</b>もできます', s: '#themeCustomHue', act: ['range', '20'], ok: 'chg:#themeCustomHue' }
      ],
      demo: { open: SETTINGS() } },

    { id: 'font', cat: 'カスタマイズ', title: 'フォントを変える', lead: '日本語用が12種類、英語・数字用が5種類。ドット文字もあります。',
      steps: [
        tabStep('外観'),
        { t: '「フォント設定」の<b>日本語フォント</b>を押す', s: '#fontJaSelect ~ .cs-hit, .cs-hit[aria-label*="Zen Kaku"]', ok: 'see:#customSelectPopover.show' },
        { t: '好きなフォントを選ぶと、すぐ変わります', s: '#customSelectPopover button >> Zen Maru Gothic', ok: 'set:font_ja=Zen Maru Gothic' }
      ],
      demo: { open: SETTINGS() } },

    { id: 'background', cat: 'カスタマイズ', title: '好きな画像を背景にする', lead: '推しと勉強できます。画像はこの端末の中だけに保存されます。',
      steps: [
        tabStep('外観'),
        { t: '「背景」の<b>「背景に画像を使う」</b>をオンにする', s: '#toggleBgEnabled', ok: 'set:bg_enabled=true' },
        { t: '<b>「画像を選ぶ」</b>を押す(見本では、見本の絵が入ります)', s: '#bgPreview button >> 画像を選ぶ', ok: 'set:bg_has_image=true' },
        { t: '<b>「なじませる」</b>を動かして、文字の読みやすさを合わせる', s: '#bgVeilRange', act: ['range', '35'], ok: 'chg:#bgVeilRange' }
      ],
      tips: ['「色を画像に合わせる」がオンだと、ボタンの色も画像に合わせて変わります。', '<b>「積み木でひらく」</b>をオンにすると、勉強するほど背景が見えてきます。', '画像はバックアップには入りません。'],
      demo: { open: SETTINGS() } },

    { id: 'menu', cat: 'カスタマイズ', title: 'メニューの並びや場所を変える', lead: 'よく使うページを前に。スマホなら、下に置くと押しやすいです。',
      steps: [
        tabStep('基本'),
        { t: '「メニューに出すページと並び順」で、いらないページをオフにする', s: '#menuOrderList .menu-order-item >> リスト', act: ['click', '.toggle-switch'], ok: 'has:menu_visibility="list":false' },
        { t: '左のつまみを上下に動かすと、並べかえられます' },
        { t: '「位置」の<b>「下に固定」</b>を選ぶ', s: '#menuPositionSeg button >> 下に固定', ok: 'set:menu_mode=bottom' },
        { t: '「表示のしかた」で、<b>アイコン</b>だけにもできます', s: '#menuDisplaySeg button >> アイコン', ok: 'set:menu_display=icon' }
      ],
      tips: ['スマホでは、画面を左右にスワイプしてもページを切り替えられます。勝手に変わって困る人は、同じ所でオフにできます。'],
      demo: { set: USE, open: SETTINGS() } },

    { id: 'editor', cat: 'カスタマイズ', title: 'エディターモードで、いらない部品を消す', lead: '画面を見ながら、その場で消したり並べかえたりできます。自分の至高の環境をどうぞ。',
      steps: [
        tabStep('基本'),
        { t: '「エディターモード」の<b>「開始」</b>を押す', s: '#enterEditorModeBtn', ok: 'see:body.editor-mode' },
        pageStep('timer', 'タイマー'),
        { t: '点線の部品を押すと、その部品の設定が出ます', s: '#timerAutoStopPill', ok: 'see:#editorMiniMenu .emm-row, #editorMiniMenu button, #editorMiniMenu .toggle-switch' },
        { t: 'スイッチをオフにすると消えます。消した部品は、メニューのすぐ下に並ぶので、押せば戻ります', s: '#editorMiniMenu .toggle-switch' },
        { t: '終わったら<b>「完了」</b>', s: '#editorExitBar button >> 完了' }
      ],
      tips: ['タイマーの部品は、ドラッグで並べかえられます。スマホは長押ししてから動かします。', 'PCなら、エディターモードにしなくても、部品を右クリックすれば設定が出ます。'],
      demo: { open: SETTINGS() } },

    { id: 'css', cat: 'カスタマイズ', title: 'カスタムCSSで、見た目を好きに変える', lead: '上級者向け。CSSが書ける人は、だいたい何でもできます。',
      steps: [
        tabStep('外観'),
        { t: '<b>「カスタムCSSを使う」</b>をオンにする', s: '#toggleCustomCss', ok: 'set:custom_css_enabled=true' },
        { t: '欄にCSSを書くと、すぐ反映されます', s: '#customCssInput', act: ['type', '.timer { letter-spacing: .08em; color: #c98b9b; }'], ok: 'has:custom_css=letter-spacing' },
        { t: '見た目を確かめる', s: '#mainMenu button >> タイマー', ok: 'see:#timerPage.active' }
      ],
      tips: ['「画面から選ぶ」を使うと、変えたい部品の名前(セレクタ)を調べなくて済みます。', '表示がくずれたら、左下に出る「カスタムCSSをオフ」のボタンか、アドレスの最後に <b>?nocss</b> を付けて開けば戻せます。'],
      demo: { open: SETTINGS() } },

    { id: 'english', cat: 'カスタマイズ', title: '英語にする / Switch to English', lead: 'You can use Tsumiki app in English, too.',
      steps: [
        tabStep('基本'),
        { t: '「言語設定」の<b>「English」</b>を押す', s: '#settingsPage button >> English', ok: 'set:app_language=en' }
      ],
      tips: ['日本語に戻すときは、同じ場所の「日本語」を押してください。'],
      demo: { open: SETTINGS() } },

    // ───────────── データ ─────────────
    { id: 'backup', cat: 'データ', title: 'バックアップをとる(エクスポート)', lead: '記録はブラウザの中にあるので、ブラウザのデータを消すと<b>いっしょに消えます</b>。ときどきファイルに残しておくと安心です。',
      steps: [
        tabStep('その他'),
        { t: '<b>「データをエクスポート」</b>を押す', s: '#dataManagementSection button >> データをエクスポート', ok: 'see:#dataSelectOverlay.show' },
        { t: '入れるものを選んで<b>「了解」</b>。日付入りのファイルが保存されます(見本では、ファイルはできません)', s: '#dataSelectOkBtn', ok: 'gone:#dataSelectOverlay.show' }
      ],
      tips: ['手元の曲のファイルと、背景の画像は入りません。', '「記録を消えにくくする」の「有効にする」も押しておくと、空き容量が減ったときにブラウザが勝手に消すのを防げます。'],
      demo: { open: SETTINGS() } },

    { id: 'import', cat: 'データ', title: '別のスマホやPCへ移す(インポート)', lead: '<a href="#backup">エクスポート</a>したファイルを、移したい先で読み込みます。',
      steps: [
        { t: '移したい先でツミキappを開いて、<b>設定</b>(右上の歯車)の<b>「その他」</b>を開く', s: '.settings-tab >> その他' },
        { t: '<b>「データをインポート」</b>を押して、ファイルを選ぶ(見本では、見本のファイルが入ります)', s: '#dataManagementSection button >> データをインポート', ok: 'see:#importPlanOverlay.show' },
        { t: '<b>「足す」</b>か<b>「置きかえる」</b>を選んで、件数と合計時間を確かめたら、下のボタンを押す', s: '#importPlanOk', ok: 'see:#customConfirmOverlay.show' }
      ],
      tips: ['中身を見ながら直したり、2つのファイルを見くらべて合わせたりしたい人は、<a href="https://about.tsumiki.app/data/">データの編集ページ</a>へ。', '<b>「足す」</b>は、今あるものを残して、ファイルにしかないものを足します。同じ記録は1件のままで、重なった時間は2回数えません。', '<b>「置きかえる」</b>は、選んだ項目の今あるものを消して、ファイルのものにします。設定もまるごと移すときはこちら。', 'まちがえたときは、5分以内なら元に戻せます。'],
      demo: { set: { studyHistory: '[]', todos: '[]' }, open: SETTINGS() } },

    { id: 'qr', cat: 'データ', title: 'PCからスマホへ、QRコードで移す', lead: 'ファイルを送るのがめんどくさい人へ。データはQRコードの中に入っていて、サーバーには送られません。',
      steps: [
        { t: '<b>PC</b>で、<b>設定</b>(右上の歯車)の<b>「その他」</b>を開く', s: '.settings-tab >> その他' },
        { t: '<b>「スマホへ移す(QRコード)」</b>を押す', s: '#dataManagementSection button >> スマホへ移す', ok: 'see:#dataSelectOverlay.show' },
        { t: '移すものを選んで<b>「了解」</b>', s: '#dataSelectOkBtn', ok: 'see:#qrTransferOverlay.show' },
        { t: '<b>スマホ</b>のカメラでQRコードを読む。何枚かあるときは、「次へ」で順番に(見本のQRコードは読めないようにしてあります)' }
      ],
      tips: ['ホーム画面に追加したツミキappへ移すときは、スマホの「設定 → その他」の<b>「QRコードを読み取る」</b>を使ってください。', 'スマホに記録があるときは、「足す」か「置きかえる」かを選べます。'],
      demo: { open: SETTINGS() } },

    { id: 'groups', cat: 'データ', title: 'グループの名前・色を変える、まとめる', lead: '「英語」と「えいご」に分かれちゃった、を直せます。',
      steps: [
        tabStep('記録'),
        { t: '「グループ管理」で、<b>鉛筆</b>を押すと名前を変えられます', s: '#groupManageList .todo-icon-btn', ok: 'see:#groupRenameInput' },
        { t: '新しい名前を入れる', s: '#groupRenameInput', act: ['type', '英語(長文)'], ok: 'chg:#groupRenameInput' },
        { t: '<b>「保存」</b>。前の記録も、ぜんぶ新しい名前になります', s: '#groupManageList button >> 保存', ok: 'has:studyHistory=英語(長文)' },
        { t: 'まとめるときは<b>「選択」</b>を押す', s: '#groupSelectToggle', ok: 'see:#groupManageList .is-selectable' },
        { t: 'まとめたいグループを選んで、下の欄に新しい名前を入れ、「まとめる」', s: '#groupManageList .group-row >> 国語' }
      ],
      tips: ['左の丸を押すと、積み木やグラフの色を変えられます。', 'グループを消しても、記録は消えません。「未分類」になるだけです。'],
      demo: { open: SETTINGS() } },

    // ───────────── その他 ─────────────
    { id: 'search', cat: 'その他', title: '設定がどこにあるか分からない', lead: '設定が多すぎる自覚はあります。検索してください。',
      steps: [
        { t: '<b>設定</b>(右上の歯車)を開く', s: '#settingsBtn', ok: 'see:#settingsPage.active' },
        { t: 'いちばん上の<b>「設定を検索」</b>に、探したい言葉を入れる', s: '#settingsSearchInput', act: ['type', '音'], ok: 'val:#settingsSearchInput' }
      ],
      demo: {} },

    { id: 'tour', cat: 'その他', title: '最初に出た案内を、もう一度見る', lead: 'はじめて開いたときの、ボタンの紹介です。',
      steps: [
        tabStep('その他'),
        { t: '「ヘルプ」の<b>「使い方ガイドを再表示」</b>を押す', s: '#settingsPage button >> 使い方ガイドを再表示', ok: 'see:#tutorialBox' }
      ],
      demo: { open: SETTINGS() } }
  ];

  // ───────────── 見本に入れる、作りものの記録(今日から数えるので、いつ見ても自然に埋まる) ─────────────
  function sampleStore(now) {
    const T = new Date(now), pad = n => String(n).padStart(2, '0');
    const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const day = (n, h = 0, m = 0) => new Date(T.getFullYear(), T.getMonth(), T.getDate() + n, h, m);
    let seed = 20261226; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const list = [], names = ['数学', '英語', '国語', '理科', '社会'], w = [.3, .28, .16, .15, .11];
    const pick = () => { let x = rnd(); for (let i = 0; i < 5; i++) { x -= w[i]; if (x < 0) return names[i]; } return names[0]; };
    const add = (s, min, group, rest) => {
      const a = s.getTime(), iso = t => new Date(t).toISOString();
      list.push({ start: iso(a), end: iso(a + (min + (rest ? rest[1] : 0)) * 6e4), duration: min * 6e4, group, pauses: rest ? [{ start: iso(a + rest[0] * 6e4), end: iso(a + (rest[0] + rest[1]) * 6e4) }] : [] });
    };
    for (let n = -110; n <= -2; n++) {
      const off = day(n).getDay() % 6 === 0;
      if (rnd() < (n > -12 ? .04 : .3)) continue;
      let h = off ? 10 : 17, m = Math.floor(rnd() * 6) * 5;
      for (let i = 1 + Math.floor(rnd() * (off ? 3 : 2)); i > 0; i--) { const min = 25 + Math.floor(rnd() * 9) * 5; add(day(n, h, m), min, pick()); m += min + 20; h += Math.floor(m / 60); m %= 60; }
    }
    add(day(-1, 17, 10), 50, '英語'); add(day(-1, 18, 30), 65, '数学', [30, 10]); add(day(-1, 20, 15), 30, '社会');
    add(day(0, 9), 45, '数学'); add(day(0, 10, 5), 60, '英語', [25, 5]);
    list.sort((a, b) => (a.start < b.start ? 1 : -1));
    const on = n => ({ start: key(day(n)), end: null, dates: [] });
    const at = (time) => ({ time, weekdays: [], monthDay: 1 });
    const todos = [
      { text: '英単語を50個', repeat: 'daily', lastCompleted: null, repeatSchedule: at('21:00'), period: on(-3) },
      { text: '数学の宿題 p.42〜45', priority: 'high', period: on(0) },
      { text: '理科のノートまとめ', period: on(2) },
      { text: '模試', priority: 'high', repeatSchedule: at('09:30'), period: on(5) },
      { text: '漢字テストの範囲を見る', completed: true, completedAt: day(0, 8).toISOString(), period: on(0) }
    ].map((t, i) => ({ completed: false, id: 'demo' + i, repeat: 'none', priority: 'normal', createdAt: day(-3, 9).toISOString(), order: i, ...t }));
    const books = [
      { id: 'demo-b1', name: '英単語帳', unit: 'word', total: 1200, done: 480, deadline: key(day(45)), log: { [key(day(-1))]: 40, [key(day(0))]: 30 } },
      { id: 'demo-b2', name: '数学の問題集', unit: 'page', total: 160, done: 72, deadline: null, log: { [key(day(-2))]: 6 } }
    ].map(b => ({ createdAt: day(-30).toISOString(), finishedAt: null, ...b }));
    const deck = (id, name, rows, last) => ({ id, name, lastResult: last, cards: rows.map(([front, back], i) => ({ id: id + i, type: 'normal', front, back, flip: true })) });
    return {
      app_language: 'ja', tutorial_completed: 'true', tutorial_welcome_dismissed: 'true', feature_loading_anim: 'false',
      mode: 'light', theme: 'blue', last_valid_theme: 'blue', graph_enabled: 'true', graph_type: 'bar', graph_period: 'week', graph_location: 'stats',
      custom_groups: JSON.stringify(names),
      studyHistory: JSON.stringify(list), todos: JSON.stringify(todos), books: JSON.stringify(books),
      flashcards: JSON.stringify({ groups: [
        deck('fc1', '英単語', [['apple', 'りんご'], ['borrow', '借りる'], ['careful', '注意深い'], ['decide', '決める'], ['enough', '十分な']], { known: 4, total: 5 }),
        deck('fc2', '歴史の年号', [['大化の改新', '645年'], ['平安京に都を移す', '794年'], ['関ヶ原の戦い', '1600年']])
      ] }),
      calendar_memos: JSON.stringify({ [key(day(-1))]: '図書館で自習', [key(day(3))]: '図書館が休み' })
    };
  }

  // 1件ぶんの見本の設定を作る。dark は、このページの明るさに合わせるため
  function demoConfig(item, dark) {
    const d = item.demo || {}, today = new Date();
    // 見本の「いま」は、今日の夜7時40分(期間限定の画面だけ、その日にする)
    let base = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 19, 40);
    if (d.date) { base = new Date(today.getFullYear(), d.date[0] - 1, d.date[1], 19, 40); }
    const store = Object.assign(sampleStore(base.getTime()), { mode: dark ? 'dark' : 'light' }, d.set);
    if (d.run) {
      const s = base.getTime() - d.run * 6e4;
      Object.assign(store, { studyStartTime: new Date(s).toISOString(), studyRunningAnchor: String(s), studyPaused: 'false', studyPausedAccum: '0', studyPauseHistory: '[]' });
    }
    const steps = item.steps.map(({ t, ...s }, i) => ({ ...s, i })).filter(s => s.s);
    return { id: item.id, now: base.getTime(), store, speed: d.speed || 1, open: d.open || [], css: d.css || '', steps,
      sample: item.id === 'import' ? { version: 3, app: 'tsumiki-study', studyHistory: JSON.parse(sampleStore(base.getTime()).studyHistory), todos: JSON.parse(sampleStore(base.getTime()).todos) } : undefined };
  }

  window.TSUMIKI_GUIDE = { items: GUIDE, sampleStore, demoConfig };
  if (typeof module !== 'undefined' && module.exports) module.exports = window.TSUMIKI_GUIDE;
})();
