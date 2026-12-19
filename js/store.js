/*
 * 設定の読み書き。初期値(config.js)に、iPad に保存した変更を重ねて使う。
 */
(function () {
  var KEY = 'kei-viewer-settings-v1';

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }

  // 初期値の形に合わせて、保存値のうち型が合うものだけを重ねる(古い設定や壊れた値で止まらないように)
  function merge(base, over) {
    if (!isObj(over)) return base;
    Object.keys(base).forEach(function (k) {
      if (!(k in over)) return;
      var b = base[k], v = over[k];
      if (isObj(b)) base[k] = merge(b, v);
      else if (Array.isArray(b)) { if (Array.isArray(v)) base[k] = v; }
      else if (typeof b === typeof v) base[k] = v;
    });
    return base;
  }

  function normalizeTriggers(list) {
    return list.filter(function (t) { return t && t.id; }).map(function (t) {
      return {
        id: String(t.id),
        label: String(t.label || t.id),
        priority: Number(t.priority) || 9,
        words: Array.isArray(t.words) ? t.words.map(String).filter(Boolean) : [],
        expression: String(t.expression || 'idle'),
        durationMs: Number(t.durationMs) || 3000
      };
    });
  }

  function load() {
    var s = clone(window.KEI_DEFAULTS);
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) merge(s, JSON.parse(raw));
    } catch (e) { /* 壊れていたら初期値で動かす */ }
    s.triggers = normalizeTriggers(s.triggers);
    return s;
  }

  function save(s) {
    localStorage.setItem(KEY, JSON.stringify(s));
  }

  function reset() {
    localStorage.removeItem(KEY);
  }

  // 書き出し用の文字列 / 読み込み(初期値の形に合わせてから返す)
  function exportText(s) {
    return JSON.stringify({ app: 'kei-viewer', settings: s }, null, 2);
  }
  function importText(text) {
    var o = JSON.parse(text);
    var src = o && o.app === 'kei-viewer' ? o.settings : o;
    if (!isObj(src)) throw new Error('設定の形式が違います');
    var s = merge(clone(window.KEI_DEFAULTS), src);
    s.triggers = normalizeTriggers(s.triggers);
    return s;
  }

  window.KeiStore = { KEY: KEY, load: load, save: save, reset: reset, exportText: exportText, importText: importText };
})();
