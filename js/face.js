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

  // 目の形(左目・中心が 0,0)
  var EYE = {
    tall: rr(150, 300, 75),
    lid: '<rect x="-150" y="-125" width="300" height="30" rx="6"/>' +
         '<path d="M-95,-75 H95 V10 A95,95 0 0 1 -95,10 Z"/>',
    square: rr(250, 260, 60),
    arch: '<path d="M-175,55 Q0,-200 175,55 L132,64 Q0,-95 -132,64 Z"/>',
    blade: '<path d="M-170,-90 C-70,-40 60,0 165,15 C120,110 -40,120 -120,40 C-160,0 -178,-50 -170,-90 Z"/>',
    wide: rr(240, 140, 70),
    closed: '<path d="M-175,-30 Q0,175 175,-30 L138,-42 Q0,92 -138,-42 Z"/>',
    tallShort: '<g transform="translate(0,25)">' + rr(150, 210, 75) + '</g>'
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

  // 口(中心が 0,0)
  var MOUTH = {
    bar: rr(220, 42, 10),
    barShort: rr(180, 36, 10),
    box: rr(220, 140, 18),
    boxSmall: rr(170, 125, 16),
    bowl: '<path d="M-95,-30 H95 A95,75 0 0 1 -95,-30 Z"/>',
    bowlSmall: '<path d="M-70,-22 H70 A70,55 0 0 1 -70,-22 Z"/>',
    small: rr(110, 60, 24),
    ring: '<circle r="42" fill="none" stroke-width="24"/>',
    frown: '<path d="M-75,30 Q0,-45 75,30 L52,38 Q0,-2 -52,38 Z"/>'
  };

  var TEAR = '<g class="tear" transform="translate(' + (CX + EYE_DX + 110) + ',' + (EYE_Y + 120) + ')">' +
    '<path d="M0,-45 C25,-10 35,10 35,25 A35,35 0 0 1 -35,25 C-35,10 -25,-10 0,-45 Z"/></g>';
  var QMARK = '<text class="qmark" x="1235" y="290" font-size="210" font-weight="900" ' +
    'font-family="Arial Rounded MT Bold, Arial, sans-serif" transform="rotate(14 1235 220)">?</text>';
  var ZZZ = '<g class="zzz">' +
    '<text x="1180" y="330" font-size="110" font-weight="900" font-family="Arial, sans-serif">Z</text>' +
    '<text x="1265" y="255" font-size="84" font-weight="900" font-family="Arial, sans-serif">Z</text>' +
    '<text x="1330" y="200" font-size="60" font-weight="900" font-family="Arial, sans-serif">Z</text></g>';

  // 表情の定義
  var FACES = {
    idle:      { eye: EYE.tall, mouth: MOUTH.bar },
    blink:     { eye: EYE.tall, mouth: MOUTH.bar, closed: true },
    stare:     { eye: EYE.lid, mouth: MOUTH.bar },
    surprised: { eye: EYE.square, mouth: MOUTH.box },
    smile:     { eye: EYE.arch, mouth: MOUTH.bowl },
    happy_shy: { eye: EYE.lid, blush: true, mouth: MOUTH.barShort },
    shy_pet:   { eye: EYE.arch, blush: true, mouth: MOUTH.bowlSmall },
    angry:     { eye: EYE.blade, mouth: MOUTH.boxSmall },
    sad:       { eye: EYE.wide, mouth: MOUTH.small, extra: TEAR },
    curious:   { eye: EYE.tall, eyeR: EYE.tallShort, mouth: MOUTH.ring, extra: QMARK, cls: 'tilted' },
    sleep:     { eye: EYE.closed, mouth: MOUTH.frown, extra: ZZZ, cls: 'dim' },
    glitch:    { eye: EYE.tall, mouth: MOUTH.bar, cls: 'glitch' }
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

    var current = null, swapTimer = null;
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
      gEyes.classList.toggle('closed', !!f.closed);
      gMouth.innerHTML = '<g transform="translate(' + CX + ',' + MOUTH_Y + ')">' + f.mouth + '</g>';
      gExtra.innerHTML = f.extra || '';
      gGhost.innerHTML = f.cls === 'glitch'
        ? '<g class="gh-a">' + eyesSvg(f) + '</g><g class="gh-b">' + eyesSvg(f) + '</g>'
        : '';
      svg.classList.remove('tilted', 'dim', 'glitch');
      if (f.cls) svg.classList.add(f.cls);
    }

    /** 表情を変える。instant なら画面のつぶれる動きなしで切り替える */
    function set(name, instant) {
      if (name === current) return;
      var prev = current;
      current = name;
      clearTimeout(swapTimer);
      if (instant || prev == null || opts.noSwap) { gSwap.classList.remove('off'); draw(name); return; }
      gSwap.classList.add('off');
      swapTimer = setTimeout(function () {
        draw(current);
        gSwap.classList.remove('off');
      }, 85);
    }

    /** まばたき */
    function blink(ms) {
      gEyes.classList.add('closed');
      setTimeout(function () {
        var f = FACES[current] || FACES.idle;
        if (!f.closed) gEyes.classList.remove('closed');
      }, ms || 140);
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
