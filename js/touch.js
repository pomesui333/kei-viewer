/*
 * タッチ判定(指・Apple Pencil)
 *  タップ    : 1回 → 怒り(3-B)、続けてタップ → ！
 *  スワイプ  : 指を動かす → じと目照れ(4-A) か 照れ笑い(2-B) をランダムに
 *  長押し    : 動かさずに押し続ける → じと目(4-A)
 */
(function () {
  var S, active = null, tapLog = [];

  function init(settings, zones) {
    S = settings;
    zones.forEach(function (el) {
      el.addEventListener('pointerdown', onDown);
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onCancel);
      el.addEventListener('lostpointercapture', onCancel);
    });
  }

  function onDown(e) {
    if (active) return; // 2本目以降の指は無視
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* 古い端末 */ }
    var zone = e.currentTarget.dataset.zone;
    active = {
      id: e.pointerId, zone: zone, t0: performance.now(),
      x: e.clientX, y: e.clientY, dist: 0,
      petting: false, holding: false,
      holdTimer: setTimeout(function () {
        if (active && !active.petting && active.dist < S.touch.tapMaxMovePx) {
          active.holding = true;
          KeiState.beginTouch('jito');
          KeiApp.log('長押し');
        }
      }, S.touch.holdMinMs)
    };
    KeiState.activity();
    KeiState.setTouching(true);
    KeiFx.tilt(e.clientX, e.clientY);
  }

  function onMove(e) {
    if (!active || e.pointerId !== active.id) return;
    e.preventDefault();
    var d = Math.hypot(e.clientX - active.x, e.clientY - active.y);
    active.dist += d;
    active.x = e.clientX;
    active.y = e.clientY;
    KeiFx.tilt(e.clientX, e.clientY);

    if (active.dist >= S.touch.tapMaxMovePx) clearTimeout(active.holdTimer);

    if (!active.petting && !active.holding && active.dist > S.touch.petMinMovePx) {
      active.petting = true;
      KeiState.beginTouch(Math.random() < 0.5 ? 'jito_shy' : 'smile_shy');
      KeiApp.log('スワイプ');
    }
  }

  function onUp(e) {
    if (!active || e.pointerId !== active.id) return;
    var a = active;
    finish();
    if (a.petting || a.holding) {
      KeiState.endTouch(S.touch.releaseReturnMs);
      return;
    }
    var dt = performance.now() - a.t0;
    if (dt < S.touch.tapMaxMs && a.dist < S.touch.tapMaxMovePx) tap(a.zone, e.clientX, e.clientY);
  }

  function onCancel(e) {
    if (!active || e.pointerId !== active.id) return;
    var a = active;
    finish();
    if (a.petting || a.holding) KeiState.endTouch(S.touch.releaseReturnMs);
  }

  function finish() {
    clearTimeout(active.holdTimer);
    active = null;
    KeiState.setTouching(false);
    KeiFx.tilt(null);
  }

  function tap(zone, x, y) {
    if (KeiState.isSleeping()) { KeiState.wakeIfSleeping(); return; }
    var now = performance.now();
    tapLog = tapLog.filter(function (t) { return now - t < S.touch.rapidTapWindowMs; });
    tapLog.push(now);
    if (tapLog.length >= S.touch.rapidTapCount) {
      tapLog = [];
      KeiState.react('surprised', S.touch.rapidReturnMs);
      KeiApp.log('連続タップ → ！');
    } else {
      KeiState.react('angry', S.touch.tapReturnMs);
      KeiApp.log('タップ (' + tapLog.length + '/' + S.touch.rapidTapCount + ')');
    }
  }

  window.KeiTouch = { init: init };
})();
