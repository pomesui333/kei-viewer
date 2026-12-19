/*
 * モニターの顔をプログラムで描く(SVG)
 *  - 表情は「左目の形」を描き、右目は左右反転して使う
 *  - 表情が変わるときは、画面が横線につぶれてから新しい顔に広がる(ブラウン管風)
 *  - まばたき・目線(look)・画面の乱れ(glitch)
 */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var EYE_Y = 430, EYE_DX = 280, CX = 800, MOUTH_Y = 770;
  // 表示範囲。顔のパーツが画面いっぱいに見えるように余白を詰める(横向き / 縦向き)
  var VB_WIDE = '180 110 1240 800', VB_TALL = '270 60 1060 900';

  function rr(w, h, r) {
    return '<rect x="' + (-w / 2) + '" y="' + (-h / 2) + '" width="' + w + '" height="' + h + '" rx="' + r + '"/>';
  }

  function jitoEye(dir) {
    var o = dir * 45;
    return '<rect x="-150" y="-60" width="300" height="30" rx="6"/>' +
      '<path transform="translate(' + o + ',0)" d="M-95,-32 H95 V15 Q95,55 55,55 H-55 Q-95,55 -95,15 Z"/>';
  }

  // 目の形(左目・中心が 0,0)。番号は表情表の目の番号
  var EYE = {
    normal: rr(150, 300, 75),                                   // 1 通常目
    shut: rr(240, 46, 23),                                      // 2 閉じ目
    angry: '<path d="M-170,-90 C-70,-40 60,0 165,15 C120,110 -40,120 -120,40 C-160,0 -178,-50 -170,-90 Z"/>', // 3 怒り目
    // 4 じと目: 黒目(下の四角)が左に寄っていて、両目とも左を見る
    jito: jitoEye(-1),
    jitoR: jitoEye(1),   // 右目は左右反転して描くので、寄せる向きを逆にしておく
    chevron: '<path d="M-125,-100 L-90,-145 L130,-22 L130,22 L-90,145 L-125,100 L45,0 Z"/>' // 5 ＞＜目
  };
  // 照れの斜線(左目の外側の下)
  var BLUSH = (function () {
    var s = '';
    for (var i = 0; i < 4; i++) {
      var x = -235 + i * 42;
      s += '<path d="M' + x + ',215 l24,-60 h15 l-24,60 Z"/>';
    }
    return s;
  })();

  // 口(中心が 0,0)。記号は表情表の口の記号
  var MOUTH = {
    A: rr(220, 42, 10),                                           // 閉じ口
    B: rr(200, 140, 18),                                          // 開け口
    C: '<path d="M-85,35 Q0,-50 85,35 L60,44 Q0,-5 -60,44 Z"/>'   // 怒り口
  };

  // ！(目と口の代わりに画面の真ん中に出す)
  var EXCL = '<rect x="' + (CX - 58) + '" y="190" width="116" height="440" rx="52"/>' +
    '<rect x="' + (CX - 72) + '" y="690" width="144" height="110" rx="34"/>';
  var ZZZ = '<g class="zzz">' +
    '<text x="1180" y="330" font-size="110" font-weight="900" font-family="Arial, sans-serif">Z</text>' +
    '<text x="1265" y="255" font-size="84" font-weight="900" font-family="Arial, sans-serif">Z</text>' +
    '<text x="1330" y="200" font-size="60" font-weight="900" font-family="Arial, sans-serif">Z</text></g>';

  // 表情の定義(目-口 + 照れ / Z / ！)
  var FACES = {
    idle:      { eye: EYE.normal, mouth: MOUTH.A },                       // 1-A 待機
    blink:     { eye: EYE.shut, mouth: MOUTH.A },                         // 2-A まばたき
    sleep:     { eye: EYE.shut, mouth: MOUTH.A, extra: ZZZ, cls: 'dim' }, // 2-A + Z
    talk:      { eye: EYE.normal, mouth: MOUTH.B },                       // 1-B
    plain_shy: { eye: EYE.normal, blush: true, mouth: MOUTH.A },          // 1-A + 照れ
    smile_shy: { eye: EYE.shut, blush: true, mouth: MOUTH.B },            // 2-B + 照れ
    angry:     { eye: EYE.angry, mouth: MOUTH.B },                        // 3-B
    angry_c:   { eye: EYE.angry, mouth: MOUTH.C },                        // 3-C
    jito:      { eye: EYE.jito, eyeR: EYE.jitoR, mouth: MOUTH.A },                         // 4-A
    jito_shy:  { eye: EYE.jito, eyeR: EYE.jitoR, blush: true, mouth: MOUTH.A },            // 4-A + 照れ
    happy:     { eye: EYE.chevron, mouth: MOUTH.C, cls: 'pink' },         // 5-C(ピンクの画面)
    surprised: { eye: '', mouth: '', extra: EXCL },                       // ！
    glitch:    { eye: EYE.normal, mouth: MOUTH.A, cls: 'glitch' }
  };

  function el(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }

  /**
   * svg 要素の中に顔を作る
   * @returns 操作用のオブジェクト
   */
  function create(svg, opts) {
    opts = opts || {};
    svg.classList.add('kei-face');
    svg.setAttribute('viewBox', VB_WIDE);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.innerHTML = '';

    var gTilt = el('g', { class: 'f-tilt' });
    var gLook = el('g', { class: 'f-look' });
    var gSwap = el('g', { class: 'f-swap' });
    var gGhost = el('g', { class: 'f-ghost' });     // 乱れたときの色ずれ
    var gEyes = el('g', { class: 'f-eyes' });
    var gMouth = el('g', { class: 'f-mouth' });
    var gExtra = el('g', { class: 'f-extra' });
    gSwap.appendChild(gGhost);
    gSwap.appendChild(gEyes);
    gSwap.appendChild(gMouth);
    gSwap.appendChild(gExtra);
    gLook.appendChild(gSwap);
    gTilt.appendChild(gLook);
    svg.appendChild(gTilt);

    var current = null, swapTimer = null, blinkTimer = null;
    var look = { x: 0, y: 0, tx: 0, ty: 0 }, raf = null;

    function eyesSvg(f) {
      var l = f.eye + (f.blush ? BLUSH : '');
      var r = (f.eyeR || f.eye) + (f.blush ? BLUSH : '');
      return '<g transform="translate(' + (CX - EYE_DX) + ',' + EYE_Y + ')">' + l + '</g>' +
             '<g transform="translate(' + (CX + EYE_DX) + ',' + EYE_Y + ') scale(-1,1)">' + r + '</g>';
    }

    function draw(name) {
      var f = FACES[name] || FACES.idle;
      gEyes.innerHTML = eyesSvg(f);
      gMouth.innerHTML = !f.mouth ? '' : '<g transform="translate(' + CX + ',' + MOUTH_Y + ')">' + f.mouth + '</g>';
      gExtra.innerHTML = f.extra || '';
      gGhost.innerHTML = f.cls === 'glitch'
        ? '<g class="gh-a">' + eyesSvg(f) + '</g><g class="gh-b">' + eyesSvg(f) + '</g>'
        : '';
      svg.classList.remove('dim', 'glitch', 'pink');
      if (f.cls) svg.classList.add(f.cls);
    }

    /** 表情を変える。instant なら画面のつぶれる動きなしで切り替える */
    function set(name, instant) {
      if (name === current) return;
      var prev = current;
      current = name;
      clearTimeout(swapTimer);
      clearTimeout(blinkTimer);
      if (instant || prev == null || opts.noSwap) { gSwap.classList.remove('off'); draw(name); return; }
      gSwap.classList.add('off');
      swapTimer = setTimeout(function () {
        draw(current);
        gSwap.classList.remove('off');
      }, 85);
    }

    /** まばたき(目を閉じ目 2 に一瞬だけ変える) */
    function blink(ms) {
      var f = FACES[current] || FACES.idle;
      if (!f.eye) return;
      gEyes.innerHTML = eyesSvg({ eye: EYE.shut, blush: f.blush });
      clearTimeout(blinkTimer);
      blinkTimer = setTimeout(function () { draw(current); }, ms || 140);
    }

    /** 目線(-1〜1)。指を追いかける・きょろきょろする */
    function setLook(nx, ny) {
      look.tx = Math.max(-1, Math.min(1, nx || 0));
      look.ty = Math.max(-1, Math.min(1, ny || 0));
      if (!raf) raf = requestAnimationFrame(stepLook);
    }
    function stepLook() {
      look.x += (look.tx - look.x) * 0.22;
      look.y += (look.ty - look.y) * 0.22;
      gLook.setAttribute('transform', 'translate(' + (look.x * 110).toFixed(1) + ',' + (look.y * 70).toFixed(1) + ')');
      if (Math.abs(look.tx - look.x) > 0.002 || Math.abs(look.ty - look.y) > 0.002) raf = requestAnimationFrame(stepLook);
      else raf = null;
    }

    /** 画面を一瞬乱す */
    function glitch(ms) {
      var back = current;
      draw('glitch');
      svg.classList.add('jitter');
      setTimeout(function () {
        svg.classList.remove('jitter');
        if (current === back) draw(current);
      }, ms || 180);
    }

    /** 縦向き・横向きで、顔が大きく見えるように表示範囲を変える */
    function fit() {
      var r = svg.getBoundingClientRect();
      if (!r.width || !r.height) return;
      svg.setAttribute('viewBox', r.height > r.width * 0.9 ? VB_TALL : VB_WIDE);
    }

    return { set: set, blink: blink, look: setLook, glitch: glitch, fit: fit,
      get current() { return current; } };
  }

  window.KeiFace = { create: create, names: Object.keys(FACES) };
})();
