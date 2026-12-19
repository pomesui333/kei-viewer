/*
 * 音声認識(Web Speech API)
 *  - 途中の文字でも判定して反応を早くする
 *  - 同じ発話では同じ反応を1回だけ出す / 同じ反応は cooldownMs の間出さない
 *  - 止まったら自動で再開。続けて失敗したら「タップで再開」を出す
 */
(function () {
  var S, rec = null, wanted = false, running = false;
  var failCount = 0, sessionStart = 0, sessionHadResult = false;
  var fired = {};          // 発話ごとに出した反応 { 'index': {triggerId:true} }
  var lastFire = {};       // 反応ごとの最後の時刻
  var cb = {};

  var Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;

  function supported() { return !!Ctor; }

  function isStandalone() {
    return window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  /**
   * @param settings 設定
   * @param callbacks { status(kind, text), interim(text), hit(trigger, word, text), needTap(message) }
   */
  function init(settings, callbacks) {
    S = settings;
    cb = callbacks;
  }

  function build() {
    rec = new Ctor();
    rec.lang = S.speech.lang;
    rec.continuous = true;
    rec.interimResults = !!S.speech.useInterim;
    rec.maxAlternatives = 1;

    rec.onstart = function () {
      running = true;
      sessionStart = Date.now();
      sessionHadResult = false;
      fired = {};
      cb.status('on', '聞き取り中');
    };

    rec.onresult = function (e) {
      sessionHadResult = true;
      failCount = 0;
      var interimText = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var r = e.results[i];
        var alt = r[0];
        var text = alt.transcript;
        interimText += text;
        if (r.isFinal) {
          // Safari は confidence が 0 になることがあるので、0 のときは判定に使わない
          if (alt.confidence > 0 && alt.confidence < S.speech.confidenceMin) {
            cb.interim(text + '  (小さい/不確か: 無視)');
            continue;
          }
        } else if (!S.speech.useInterim) {
          continue;
        }
        check(text, i);
      }
      cb.interim(interimText);
    };

    rec.onerror = function (e) {
      // no-speech(無音)・aborted(自分で止めた)は失敗として数えない
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      failCount++;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        if (isStandalone()) {
          stopAuto('ホーム画面から開くとマイクが使えないことがあります。Safari で開いてください');
        } else if (failCount >= S.speech.maxRestartFail) {
          stopAuto('マイクが使えません。設定でマイクを許可してから、タップで再開してください');
        } else {
          cb.status('err', 'マイク不可: ' + e.error);
        }
        return;
      }
      cb.status('err', 'エラー: ' + e.error);
    };

    rec.onend = function () {
      running = false;
      // 3秒以上続いた・何か聞き取れたなら正常終了として失敗回数をリセット
      if (sessionHadResult || Date.now() - sessionStart > 3000) failCount = 0;
      if (!wanted) { cb.status('off', '停止中'); return; }
      if (failCount >= S.speech.maxRestartFail) {
        stopAuto('音声認識が止まりました。タップで再開してください');
        return;
      }
      cb.status('wait', '再開中…');
      setTimeout(function () { if (wanted && !running) startNow(); }, S.speech.restartDelayMs);
    };
  }

  function startNow() {
    if (!rec) build();
    try {
      rec.start();
    } catch (err) {
      // すでに動いている(InvalidStateError)ならそのまま
      if (err && err.name === 'InvalidStateError') return;
      failCount++;
      if (failCount >= S.speech.maxRestartFail) stopAuto('音声認識を開始できません。タップで再開してください');
      else setTimeout(function () { if (wanted && !running) startNow(); }, 1000);
    }
  }

  /** タップを起点に呼ぶこと(iPad の制約) */
  function start() {
    if (!supported()) { cb.status('na', '音声認識に非対応(タッチのみ)'); return false; }
    wanted = true;
    failCount = 0;
    startNow();
    return true;
  }

  function stop() {
    wanted = false;
    if (rec) try { rec.abort(); } catch (e) { /* 止まっている */ }
  }

  function stopAuto(message) {
    wanted = false;
    cb.status('err', '停止中');
    cb.needTap(message);
  }

  function check(text, index) {
    var hit = KeiMatch.detect(text, S.triggers, S.speech.negations);
    if (!hit) return;
    var key = String(index);
    fired[key] = fired[key] || {};
    if (fired[key][hit.trigger.id]) return; // 同じ発話で同じ反応は1回だけ
    var now = Date.now();
    if (lastFire[hit.trigger.id] && now - lastFire[hit.trigger.id] < S.speech.cooldownMs) return;
    fired[key][hit.trigger.id] = true;
    lastFire[hit.trigger.id] = now;
    cb.hit(hit.trigger, hit.word, text);
  }

  window.KeiSpeech = { init: init, start: start, stop: stop, supported: supported, isStandalone: isStandalone };
})();
