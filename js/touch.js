/*
 * タッチ判定(指・Apple Pencil)
 *  タップ  : 短く押して離す → 頭なら笑顔、体なら驚き(続けてつつくと怒る)
 *  なでる  : 頭の上で動かす → なでなで照れ
 *  長押し  : 動かさずに押し続ける → 見つめる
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
          KeiState.beginTouch('stare');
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

    if (!active.petting && !active.holding && active.zone === 'head' && active.dist > S.touch.petMinMovePx) {
      active.petting = true;
      KeiState.beginTouch('shy_pet');
      KeiApp.log('なでる');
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
    if (zone === 'head') {
      tapLog = [];
      KeiState.react('smile', S.touch.tapReturnMs);
      KeiApp.log('頭をタップ');
      return;
    }
    var now = performance.now();
    tapLog = tapLog.filter(function (t) { return now - t < S.touch.angryTapWindowMs; });
    tapLog.push(now);
    if (tapLog.length >= S.touch.angryTapCount) {
      tapLog = [];
      KeiState.react('angry', S.touch.angryReturnMs);
      KeiApp.log('つつきすぎて怒った');
    } else {
      KeiState.react('surprised', S.touch.tapReturnMs);
      KeiApp.log('体をタップ (' + tapLog.length + '/' + S.touch.angryTapCount + ')');
    }
  }

  window.KeiTouch = { init: init };
})();
