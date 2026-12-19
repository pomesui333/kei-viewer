/*
 * 全体をつなぐ処理(起動画面・画像の読み込み・デバッグパネル・画面を点けたままにする)
 */
(function () {
  var S = KeiStore.load();
  var $ = function (id) { return document.getElementById(id); };
  var logLines = [];

  window.KeiApp = { settings: S, log: log, face: null };

  function log(msg) {
    var t = new Date();
    var hh = ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) + ':' + ('0' + t.getSeconds()).slice(-2);
    logLines.unshift(hh + '  ' + msg);
    logLines = logLines.slice(0, 6);
    var el = $('dbg-log');
    if (el) el.textContent = logLines.join('\n');
  }

  // ---------- 見た目の設定 ----------
  document.documentElement.style.setProperty('--bg', S.bgColor);
  document.documentElement.style.setProperty('--face', S.faceColor);
  document.body.classList.toggle('scanlines', !!S.scanlines);
  var theme = document.querySelector('meta[name="theme-color"]');
  if (theme) theme.setAttribute('content', S.bgColor);

  function placeZone(el, z) {
    el.style.left = z.x + '%';
    el.style.top = z.y + '%';
    el.style.width = z.w + '%';
    el.style.height = z.h + '%';
  }
  placeZone($('zone-head'), S.zones.head);
  placeZone($('zone-body'), S.zones.body);

  // ---------- 顔(モニター) ----------
  var face = KeiFace.create($('face'));
  KeiApp.face = face;
  face.fit();
  window.addEventListener('resize', function () { face.fit(); });

  // デバッグパネルを出している間は、顔をパネルの上の空いた所に縮めて、口まで見えるようにする
  function layoutDebug() {
    var c = $('chara');
    if (document.body.classList.contains('debug')) {
      c.style.top = ($('status').getBoundingClientRect().bottom + 4) + 'px';
      c.style.bottom = (window.innerHeight - $('debug').getBoundingClientRect().top + 4) + 'px';
    } else {
      c.style.top = '';
      c.style.bottom = '';
    }
    face.fit();
  }
  new MutationObserver(layoutDebug).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  if (window.ResizeObserver) new ResizeObserver(layoutDebug).observe($('debug'));
  window.addEventListener('resize', layoutDebug);
  var startBtn = $('start-btn');
  KeiState.init(S, { face: face, bounce: $('bounce'), onChange: onExprChange });

  function onExprChange(mode, expr) {
    var b = document.querySelector('#dbg-expr button.on');
    if (b) b.classList.remove('on');
    var nb = document.querySelector('#dbg-expr button[data-expr="' + expr + '"]');
    if (nb) nb.classList.add('on');
  }

  // ---------- 演出・タッチ・音声 ----------
  KeiFx.init({ chara: $('chara'), tilt: $('tilt') });
  KeiTouch.init(S, [$('zone-head'), $('zone-body')]);

  function handleHit(trigger, word, text) {
    var ok = KeiState.react(trigger.expression, trigger.durationMs);
    if (!ok) { log('「' + word + '」→ ' + trigger.label + '(なでている途中なので無視)'); return; }
    log('「' + word + '」→ ' + trigger.label + (text ? '  [' + text + ']' : ''));
  }

  KeiSpeech.init(S, {
    status: function (kind, text) {
      $('mic-dot').dataset.kind = kind;
      $('mic-text').textContent = text;
      if (startStep === 'fs') {
        if (kind === 'on') $('start-note').textContent = 'マイクの準備ができました。押すと全画面で始まります。';
        else if (kind === 'err' || kind === 'na') $('start-note').textContent = 'マイクが使えません(' + text + ')。押すとタッチだけで始まります。';
      }
    },
    interim: function (text) { $('interim').textContent = text; },
    hit: handleHit,
    needTap: function (msg) {
      $('retap-msg').textContent = msg;
      $('retap').hidden = false;
      log(msg);
    }
  });

  $('retap').addEventListener('click', function () {
    $('retap').hidden = true;
    KeiSpeech.start();
  });

  // ---------- 起動 ----------
  // 全画面にするとマイクの許可の確認が隠れて押せないため、
  // 1回目のタップでマイクを許可してもらい、2回目のタップで全画面にする
  var startStep = 'mic';
  function canFullscreen() {
    var el = document.documentElement;
    return S.display.tryFullscreen && !KeiSpeech.isStandalone() &&
      !!(el.requestFullscreen || el.webkitRequestFullscreen) &&
      !(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function begin() {
    $('start').classList.add('hide');
    if (S.display.showDebugOnStart) document.body.classList.add('debug');
    KeiState.activity();
  }
  startBtn.addEventListener('click', function () {
    if (startStep === 'mic') {
      KeiSpeech.start();          // タップの中で呼ぶ(iPad の制約)
      if (S.display.keepScreenOn) keepScreenOn();
      if (!canFullscreen()) { startStep = 'done'; begin(); return; }
      startStep = 'fs';
      startBtn.textContent = '全画面ではじめる';
      $('start-note').textContent = 'マイクの許可を聞かれたら「許可」を選んで、もう一度押してください。';
      return;
    }
    if (startStep === 'fs') {
      startStep = 'done';
      tryFullscreen();
      begin();
    }
  });

  function tryFullscreen() {
    var el = document.documentElement;
    var fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!fn || KeiSpeech.isStandalone()) return;
    try {
      var p = fn.call(el);
      if (p && p.catch) p.catch(function () {});
    } catch (e) { /* 非対応 */ }
  }

  // 画面を点けたままにする(iPadOS 16.4 以降の Safari)
  var wakeLock = null;
  function keepScreenOn() {
    if (!('wakeLock' in navigator)) { log('この端末は「画面を点けたまま」に非対応。自動ロックを「なし」にしてください'); return; }
    navigator.wakeLock.request('screen').then(function (lock) {
      wakeLock = lock;
      lock.addEventListener('release', function () { wakeLock = null; });
    }).catch(function (e) { log('画面を点けたままにできません: ' + e.message); });
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && S.display.keepScreenOn && !wakeLock && $('start').classList.contains('hide')) keepScreenOn();
  });

  // 背景をタッチしても起きる
  $('app').addEventListener('pointerdown', function (e) {
    if (e.target.closest('.zone, #debug, #retap, #start, #secret')) return;
    KeiState.activity();
    if (KeiState.isSleeping()) KeiState.wakeIfSleeping();
  });

  // ---------- デバッグパネル ----------
  S.triggers.slice().sort(function (a, b) { return a.priority - b.priority; }).forEach(function (t) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = (t.words[0] || t.label) + '(' + t.label + ')';
    b.addEventListener('click', function () { handleHit(t, t.words[0] || t.label, '疑似'); });
    $('dbg-voice').appendChild(b);
  });
  KEI_EXPRESSIONS.forEach(function (ex) {
    var b = document.createElement('button');
    b.type = 'button';
    b.dataset.expr = ex.id;
    b.textContent = ex.label;
    b.addEventListener('click', function () { KeiState.force(ex.id); });
    $('dbg-expr').appendChild(b);
  });
  $('dbg-sleep').addEventListener('click', function () { KeiState.sleep(); });
  $('dbg-zones').addEventListener('click', function () {
    this.classList.toggle('on', document.body.classList.toggle('show-zones'));
  });
  $('dbg-mic').addEventListener('click', function () { $('retap').hidden = true; KeiSpeech.stop(); setTimeout(KeiSpeech.start, 300); });
  $('dbg-close').addEventListener('click', function () { document.body.classList.remove('debug'); });

  // 左下の角を3秒長押しでデバッグパネルを出す/隠す
  var secretTimer = null;
  var secret = $('secret');
  secret.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    secret.classList.add('pressing');
    secretTimer = setTimeout(function () {
      document.body.classList.toggle('debug');
      secret.classList.remove('pressing');
    }, 3000);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
    secret.addEventListener(ev, function () { clearTimeout(secretTimer); secret.classList.remove('pressing'); });
  });

  // 開発用: URL に ?debug を付けると最初から出す
  if (/[?&]debug\b/.test(location.search)) document.body.classList.add('debug');

  if (!KeiSpeech.supported()) {
    $('start-note').textContent = 'このブラウザは音声認識に対応していません(タッチだけで動きます)。iPad の Safari で開いてください。';
  }
})();
