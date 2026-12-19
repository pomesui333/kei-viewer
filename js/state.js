/*
 * 表情の状態管理
 *  優先度1: touch    なでる・長押しの最中(音声では上書きしない)
 *  優先度2: reaction 音声・タップの一時的な反応(新しい反応で上書きし、戻るタイマーを延長)
 *  優先度3: idle     通常(まばたき・ときどき画面が乱れる)
 *  別枠   : sleep    しばらく何も起きないと眠る。声かタッチで画面が乱れて驚いて起きる
 */
(function () {
  var S, face, onChange = function () {};
  var mode = 'idle', expr = 'idle', touching = false;
  var returnTimer = null, sleepTimer = null, glitchTimer = null;
  var bounceEl;

  function init(settings, opts) {
    S = settings;
    face = opts.face;
    bounceEl = opts.bounce;
    onChange = opts.onChange || onChange;
    show('idle', false);
    scheduleBlink();
    scheduleGlitch();
    activity();
  }

  function show(name, bounce) {
    if (bounce && expr !== name) KeiFx.bounce(bounceEl);
    expr = name;
    face.set(name);
    document.body.classList.toggle('screen-sleep', name === 'sleep');
    onChange(mode, expr);
  }

  function clearReturn() { if (returnTimer) { clearTimeout(returnTimer); returnTimer = null; } }

  function toIdle() {
    clearReturn();
    mode = 'idle';
    show('idle', false);
    activity();
  }

  function scheduleReturn(ms) {
    clearReturn();
    returnTimer = setTimeout(function () {
      returnTimer = null;
      if (mode !== 'touch') toIdle();
    }, ms);
  }

  // 眠っていたら起こす(true を返したら、元の反応の代わりに驚きを出した)
  function wakeIfSleeping() {
    if (mode !== 'sleep') return false;
    mode = 'reaction';
    face.glitch(220);
    setTimeout(function () { if (mode === 'reaction') show('surprised', true); }, 230);
    scheduleReturn(S.touch.tapReturnMs + 230);
    return true;
  }

  /** 音声・タップの一時的な反応。なでる・長押し中は false を返して何もしない */
  function react(name, durationMs) {
    activity();
    if (mode === 'touch') return false;
    if (wakeIfSleeping()) return true;
    mode = 'reaction';
    show(name, true);
    scheduleReturn(durationMs);
    return true;
  }

  /** なでる・長押しの開始 */
  function beginTouch(name) {
    activity();
    clearReturn();
    mode = 'touch';
    show(name, true);
  }

  /** 指を離した。少し余韻を残してから戻る */
  function endTouch(ms) {
    if (mode !== 'touch') return;
    mode = 'reaction';
    scheduleReturn(ms);
    activity();
  }

  /** 指が画面に触れているか(目線のきょろきょろを止める) */
  function setTouching(v) { touching = v; }

  function isTouching() { return mode === 'touch'; }
  function isSleeping() { return mode === 'sleep'; }

  /** デバッグ用: 表情を直接出す */
  function force(name) {
    clearReturn();
    if (name === 'idle') { toIdle(); return; }
    if (name === 'sleep') { sleep(); return; }
    if (name === 'glitch') { face.glitch(400); return; }
    if (name === 'blink') { face.blink(S.idle.blinkMs * 3); return; }
    mode = 'reaction';
    show(name, true);
    scheduleReturn(4000);
  }

  // ---- 眠り ----
  function activity() {
    if (sleepTimer) clearTimeout(sleepTimer);
    sleepTimer = null;
    if (S && S.idle.sleepAfterMs > 0) {
      sleepTimer = setTimeout(function () {
        if (mode === 'idle') sleep();
        else activity();
      }, S.idle.sleepAfterMs);
    }
  }

  function sleep() {
    clearReturn();
    mode = 'sleep';
    face.look(0, 0);
    show('sleep', false);
  }

  // ---- まばたき・画面の乱れ(通常の表情のときだけ) ----
  function canIdleAnim() { return mode === 'idle' && expr === 'idle' && !touching; }

  function scheduleBlink() {
    var min = S.idle.blinkMinMs, max = Math.max(min, S.idle.blinkMaxMs);
    setTimeout(function () {
      if (mode === 'idle' || mode === 'reaction') {
        if (expr === 'idle' || expr === 'stare' || expr === 'surprised' || expr === 'sad') {
          face.blink(S.idle.blinkMs);
          // ときどき2回続けてまばたきする
          if (Math.random() < 0.2) setTimeout(function () { face.blink(S.idle.blinkMs); }, S.idle.blinkMs + 120);
        }
      }
      scheduleBlink();
    }, min + Math.random() * (max - min));
  }

  function scheduleGlitch() {
    if (!(S.idle.glitchEveryMs > 0)) return;
    glitchTimer = setTimeout(function () {
      if (canIdleAnim()) face.glitch(160);
      scheduleGlitch();
    }, S.idle.glitchEveryMs * (0.6 + Math.random() * 0.8));
  }

  window.KeiState = {
    init: init, react: react, beginTouch: beginTouch, endTouch: endTouch, setTouching: setTouching,
    isTouching: isTouching, isSleeping: isSleeping, wakeIfSleeping: wakeIfSleeping,
    force: force, activity: activity, sleep: sleep,
    get mode() { return mode; }, get expr() { return expr; }
  };
})();
