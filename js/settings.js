/*
 * 設定画面。編集中の内容は draft に持ち、「保存する」で iPad に保存する。
 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var draft = KeiStore.load();
  var face = KeiFace.create($('preview-face'));
  face.set('idle', true);
  // プレビューを枠に収まる 4:3 にする(古い Safari は CSS の cqw/cqh が効かず、下が切れて口が見えないため JS で決める)
  function sizePreview() {
    var box = $('preview-box'), pv = $('preview');
    var w = box.clientWidth * 0.94, h = box.clientHeight * 0.94;
    if (!w || !h) return;
    var pw = Math.min(w, h * 4 / 3);
    pv.style.width = pw + 'px';
    pv.style.height = (pw * 3 / 4) + 'px';
    face.fit();
  }
  sizePreview();
  window.addEventListener('resize', sizePreview);
  window.addEventListener('orientationchange', function () { setTimeout(sizePreview, 300); });
  window.addEventListener('load', sizePreview);
  var backTimer = null;
  // プレビューで表情を少し見せてから通常に戻す
  function preview(name) {
    face.set(name);
    clearTimeout(backTimer);
    backTimer = setTimeout(function () { face.set('idle'); }, 2500);
  }
  var dirty = false;

  function markDirty() { dirty = true; $('dirty').textContent = '未保存の変更があります'; }
  function markClean() { dirty = false; $('dirty').textContent = ''; }
  function msg(t) { $('msg').textContent = t; }

  function getPath(o, path) { return path.split('.').reduce(function (a, k) { return a[k]; }, o); }
  function setPath(o, path, v) {
    var ks = path.split('.'), last = ks.pop();
    ks.reduce(function (a, k) { return a[k]; }, o)[last] = v;
  }
  function splitWords(text) {
    return text.split(/[、,，\n]+/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'on') Object.keys(attrs.on).forEach(function (ev) { e.addEventListener(ev, attrs.on[ev]); });
      else e.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }

  // ---------- 数値・オンオフの項目 ----------
  // scale: 画面上の単位 → 保存値の倍率(秒で見せて ms で保存するなら 1000)
  var FIELDS = {
    'f-speech': [
      { path: 'speech.useInterim', label: '話し終わる前に反応する', type: 'bool', note: 'オフにすると誤反応は減りますが、反応が少し遅くなります' },
      { path: 'speech.confidenceMin', label: '聞き取りの確かさの下限', unit: '', step: 0.05, min: 0, max: 1, note: '0〜1。大きいほど雑音に反応しにくい(話し終わったときだけ使われます)' },
      { path: 'speech.cooldownMs', label: '同じ反応を続けて出さない時間', unit: '秒', scale: 1000, step: 0.1, min: 0 },
      { path: 'speech.maxRestartFail', label: '「タップで再開」を出すまでの失敗回数', unit: '回', step: 1, min: 1 }
    ],
    'f-touch': [
      { path: 'touch.tapMaxMs', label: 'タップとみなす押す時間', unit: '秒未満', scale: 1000, step: 0.05, min: 0.05 },
      { path: 'touch.tapMaxMovePx', label: 'タップ・長押しとみなす指の動き', unit: 'px未満', step: 1, min: 1 },
      { path: 'touch.petMinMovePx', label: 'スワイプとみなす指の動き', unit: 'px超', step: 1, min: 1 },
      { path: 'touch.holdMinMs', label: '長押しとみなす時間', unit: '秒以上', scale: 1000, step: 0.05, min: 0.1 },
      { path: 'touch.tapReturnMs', label: 'タップ反応の長さ', unit: '秒', scale: 1000, step: 0.1, min: 0.3 },
      { path: 'touch.releaseReturnMs', label: '指を離してから戻るまで', unit: '秒', scale: 1000, step: 0.1, min: 0 },
      { path: 'touch.rapidTapCount', label: '何回続けてタップすると「！」か', unit: '回', step: 1, min: 2 },
      { path: 'touch.rapidTapWindowMs', label: '↑を数える時間', unit: '秒', scale: 1000, step: 0.5, min: 0.5 },
      { path: 'touch.rapidReturnMs', label: '「！」の長さ', unit: '秒', scale: 1000, step: 0.1, min: 0.3 },
      { path: 'touch.tiltMaxDeg', label: '指に合わせて顔が傾く角度', unit: '度', step: 0.5, min: 0, max: 15 },
      { path: 'touch.followEyes', label: '押している間、目が指を追いかける', type: 'bool' }
    ],
    'f-zones': [
      { path: 'zones.head.x', label: '頭: 左端', unit: '%', step: 1, min: 0, max: 100, live: true },
      { path: 'zones.head.y', label: '頭: 上端', unit: '%', step: 1, min: 0, max: 100, live: true },
      { path: 'zones.head.w', label: '頭: 幅', unit: '%', step: 1, min: 1, max: 100, live: true },
      { path: 'zones.head.h', label: '頭: 高さ', unit: '%', step: 1, min: 1, max: 100, live: true },
      { path: 'zones.body.x', label: '顔・体: 左端', unit: '%', step: 1, min: 0, max: 100, live: true },
      { path: 'zones.body.y', label: '顔・体: 上端', unit: '%', step: 1, min: 0, max: 100, live: true },
      { path: 'zones.body.w', label: '顔・体: 幅', unit: '%', step: 1, min: 1, max: 100, live: true },
      { path: 'zones.body.h', label: '顔・体: 高さ', unit: '%', step: 1, min: 1, max: 100, live: true }
    ],
    'f-idle': [
      { path: 'idle.sleepAfterMs', label: '何もないと眠るまで', unit: '秒', scale: 1000, step: 5, min: 0, note: '0 にすると眠りません' },
      { path: 'idle.blinkMinMs', label: 'まばたきの間隔(短いとき)', unit: '秒', scale: 1000, step: 0.5, min: 0.5 },
      { path: 'idle.blinkMaxMs', label: 'まばたきの間隔(長いとき)', unit: '秒', scale: 1000, step: 0.5, min: 0.5 },
      { path: 'idle.blinkMs', label: '目を閉じている時間', unit: '秒', scale: 1000, step: 0.02, min: 0.04 },
      { path: 'idle.glitchEveryMs', label: 'ときどき画面が乱れる間隔', unit: '秒', scale: 1000, step: 5, min: 0, note: '0 にすると乱れません' }
    ],
    'f-display': [
      { path: 'display.keepScreenOn', label: '画面を点けたままにする', type: 'bool', note: '効かない iPad では、設定アプリの「画面表示と明るさ → 自動ロック」を「なし」にしてください' },
      { path: 'display.tryFullscreen', label: 'はじめるときに全画面にする', type: 'bool' },
      { path: 'display.showDebugOnStart', label: '最初からデバッグパネルを出す', type: 'bool', note: '展示中はオフ。左下の角を3秒長押しでも出せます' }
    ]
  };

  function round(v) { return Math.round(v * 1000) / 1000; }

  function buildFields() {
    Object.keys(FIELDS).forEach(function (boxId) {
      var box = $(boxId);
      box.innerHTML = '';
      FIELDS[boxId].forEach(function (f) {
        var input;
        if (f.type === 'bool') {
          input = el('input', { type: 'checkbox' });
          input.checked = !!getPath(draft, f.path);
          input.addEventListener('change', function () { setPath(draft, f.path, input.checked); markDirty(); });
        } else {
          var scale = f.scale || 1;
          input = el('input', { type: 'number', step: f.step, inputmode: 'decimal' });
          if (f.min != null) input.min = f.min;
          if (f.max != null) input.max = f.max;
          input.value = round(getPath(draft, f.path) / scale);
          input.addEventListener(f.live ? 'input' : 'change', function () {
            var v = parseFloat(input.value);
            if (isNaN(v)) return;
            if (f.min != null) v = Math.max(f.min, v);
            if (f.max != null) v = Math.min(f.max, v);
            setPath(draft, f.path, Math.round(v * scale * 1000) / 1000);
            markDirty();
            if (f.live) updatePreview();
          });
        }
        var id = 'fld-' + f.path.replace(/\./g, '-');
        input.id = id;
        box.appendChild(el('div', { class: 'field' }, [
          el('label', { for: id, text: f.label }),
          el('div', { class: 'val' }, [input, f.unit ? el('span', { text: f.unit }) : null]),
          f.note ? el('small', { text: f.note }) : null
        ]));
      });
    });
  }

  // ---------- 声への反応 ----------
  function buildTriggers() {
    var box = $('triggers');
    box.innerHTML = '';
    draft.triggers.forEach(function (t, idx) {
      var name = el('input', { type: 'text', value: t.label, 'aria-label': '反応の名前' });
      name.addEventListener('input', function () { t.label = name.value; markDirty(); });

      var del = el('button', { type: 'button', class: 'small danger', text: '削除' });
      del.addEventListener('click', function () {
        if (!confirm('「' + t.label + '」の反応を削除しますか?')) return;
        draft.triggers.splice(idx, 1);
        markDirty();
        buildTriggers();
      });

      var words = el('textarea', { rows: 2 });
      words.value = t.words.join('、');
      words.addEventListener('change', function () { t.words = splitWords(words.value); words.value = t.words.join('、'); markDirty(); });

      var radios = el('div', { class: 'radios' });
      KEI_EXPRESSIONS.forEach(function (ex) {
        if (ex.face === false) return;
        var r = el('input', { type: 'radio', name: 'expr-' + idx, value: ex.id });
        var lab = el('label', {}, [r, document.createTextNode(ex.label)]);
        if (t.expression === ex.id) { r.checked = true; lab.classList.add('on'); }
        r.addEventListener('change', function () {
          t.expression = ex.id;
          radios.querySelectorAll('label').forEach(function (l) { l.classList.remove('on'); });
          lab.classList.add('on');
          markDirty();
          preview(ex.id);
        });
        radios.appendChild(lab);
      });

      var dur = el('input', { type: 'number', step: 0.1, min: 0.5, value: round(t.durationMs / 1000), inputmode: 'decimal' });
      dur.addEventListener('change', function () { var v = parseFloat(dur.value); if (!isNaN(v)) { t.durationMs = Math.max(500, Math.round(v * 1000)); markDirty(); } });
      var prio = el('input', { type: 'number', step: 1, min: 1, value: t.priority, inputmode: 'numeric' });
      prio.addEventListener('change', function () { var v = parseInt(prio.value, 10); if (!isNaN(v)) { t.priority = v; markDirty(); } });

      box.appendChild(el('div', { class: 'card' }, [
        el('div', { class: 'title' }, [name, del]),
        el('div', { class: 'hint', text: '反応する言葉' }), words,
        el('div', { class: 'hint', text: '出す表情' }), radios,
        el('div', { class: 'trigger-row' }, [
          el('span', { text: '表示する時間(秒)' }), dur,
          el('span', { text: '優先(小さいほど優先)' }), prio
        ])
      ]));
    });
  }

  $('add-trigger').addEventListener('click', function () {
    var n = draft.triggers.length + 1;
    draft.triggers.push({ id: 'custom' + Date.now(), label: '新しい反応' + n, priority: n + 4, words: [], expression: 'talk', durationMs: 3000 });
    markDirty();
    buildTriggers();
    $('settings-pane').scrollTop = $('add-trigger').offsetTop;
  });

  // ---------- 画面の色 ----------
  var BG_SWATCHES = ['#8f9cf2', '#7f8ff0', '#a59cf0', '#78b8f0', '#7fd0c8', '#f09cc0', '#2a2f5a', '#14161f'];
  var FC_SWATCHES = ['#e2fcff', '#ffffff', '#fff4b0', '#ffd0ec', '#b8ffcf', '#7ff8ff'];
  function colorPicker(inputId, boxId, key, swatches) {
    var input = $(inputId);
    input.addEventListener('input', function () { draft[key] = input.value; markDirty(); updatePreview(); });
    swatches.forEach(function (col) {
      var b = el('button', { type: 'button', class: 'swatch', 'aria-label': col, title: col });
      b.style.background = col;
      b.addEventListener('click', function () { draft[key] = col; input.value = col; markDirty(); updatePreview(); });
      $(boxId).appendChild(b);
    });
  }
  function buildBg() {
    colorPicker('bg', 'bg-swatches', 'bgColor', BG_SWATCHES);
    colorPicker('fc', 'fc-swatches', 'faceColor', FC_SWATCHES);
    $('scanlines').addEventListener('change', function () { draft.scanlines = this.checked; markDirty(); });
  }

  // ---------- 否定 ----------
  function buildNeg() {
    $('negations').value = draft.speech.negations.join('、');
    $('negations').onchange = function () {
      draft.speech.negations = splitWords($('negations').value);
      $('negations').value = draft.speech.negations.join('、');
      markDirty();
    };
  }

  // ---------- プレビュー ----------
  function place(elm, z) { elm.style.left = z.x + '%'; elm.style.top = z.y + '%'; elm.style.width = z.w + '%'; elm.style.height = z.h + '%'; }
  function updatePreview() {
    document.documentElement.style.setProperty('--bg', draft.bgColor);
    document.documentElement.style.setProperty('--face', draft.faceColor);
    place($('pz-head'), draft.zones.head);
    place($('pz-body'), draft.zones.body);
  }

  // ---------- 操作 ----------
  function tryText() {
    var text = $('try-text').value;
    var hit = KeiMatch.detect(text, draft.triggers, draft.speech.negations);
    $('try-result').textContent = hit
      ? '→ ' + hit.trigger.label + '(「' + hit.word + '」で反応)'
      : '→ 反応なし';
    if (hit) preview(hit.trigger.expression);
  }
  $('try-btn').addEventListener('click', tryText);
  $('try-text').addEventListener('keydown', function (e) { if (e.key === 'Enter') tryText(); });

  $('save').addEventListener('click', function () {
    try {
      KeiStore.save(draft);
      markClean();
      msg('保存しました。本体に戻ると反映されます。');
    } catch (e) {
      msg('保存できませんでした: ' + e.message);
    }
  });

  $('reset').addEventListener('click', function () {
    if (!confirm('すべての設定を初期値に戻しますか?(保存した変更は消えます)')) return;
    KeiStore.reset();
    draft = KeiStore.load();
    renderAll();
    markClean();
    msg('初期値に戻しました。');
  });

  $('export').addEventListener('click', function () {
    var blob = new Blob([KeiStore.exportText(draft)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kei-settings.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    msg('書き出しました(保存前の変更も含みます)。');
  });

  $('import').addEventListener('change', function () {
    var file = this.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        draft = KeiStore.importText(reader.result);
        renderAll();
        markDirty();
        msg('読み込みました。よければ「保存する」を押してください。');
      } catch (e) {
        msg('読み込めませんでした: ' + e.message);
      }
    };
    reader.readAsText(file);
    this.value = '';
  });

  window.addEventListener('beforeunload', function (e) {
    if (dirty) { e.preventDefault(); e.returnValue = ''; }
  });

  function renderAll() {
    $('bg').value = draft.bgColor;
    $('fc').value = draft.faceColor;
    $('scanlines').checked = !!draft.scanlines;
    buildTriggers();
    buildNeg();
    buildFields();
    updatePreview();
  }

  buildBg();
  renderAll();
})();
