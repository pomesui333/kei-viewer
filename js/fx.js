/*
 * 演出: 跳ねる動き・傾き
 */
(function () {
  var charaEl, tiltEl;

  function init(opts) {
    charaEl = opts.chara;
    tiltEl = opts.tilt;
  }

  /** 表情が変わったときに少し跳ねる */
  function bounce(el) {
    if (!el) return;
    el.classList.remove('bounce');
    void el.offsetWidth; // アニメーションを最初からやり直す
    el.classList.add('bounce');
  }

  /** 指の位置に合わせて少し傾け、目で指を追う。x が null なら元に戻す */
  function tilt(x, y) {
    if (!tiltEl || !charaEl) return;
    var face = KeiApp.face;
    if (x == null) {
      tiltEl.style.transform = '';
      if (face) face.look(0, 0);
      return;
    }
    var r = charaEl.getBoundingClientRect();
    var nx = Math.max(-1, Math.min(1, (x - (r.left + r.width / 2)) / (r.width / 2)));
    var ny = Math.max(-1, Math.min(1, (y - (r.top + r.height / 2)) / (r.height / 2)));
    var max = KeiApp.settings.touch.tiltMaxDeg;
    tiltEl.style.transform = 'rotate(' + (nx * max).toFixed(2) + 'deg)';
    if (face && KeiApp.settings.touch.followEyes) face.look(nx, ny);
  }

  window.KeiFx = { init: init, bounce: bounce, tilt: tilt };
})();
