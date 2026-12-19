/*
 * 認識した文字から、どの反応を出すかを決める(画面に依存しない部分)。
 * - 全角/半角・カタカナ/ひらがな・大文字/小文字をそろえ、記号と空白を除いて部分一致
 * - 言葉の直後に否定(「じゃない」など)が続くものは数えない
 * - 複数ヒットしたら priority が小さいものを1つだけ返す
 */
(function (root) {
  function toHiragana(s) {
    return s.replace(/[ァ-ヶ]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0x60);
    });
  }

  function normalize(s) {
    if (!s) return '';
    var t = String(s).normalize('NFKC').toLowerCase();
    t = toHiragana(t);
    // 記号と空白を消す。長音「ー」は「おーい」などで意味を持つので残す
    t = t.replace(/[\s　？！。、，．・〜~…「」『』（）()\[\]【】!?,.:;"'`－]+/g, '');
    return t;
  }

  function isNegated(text, end, negs) {
    var rest = text.slice(end);
    for (var i = 0; i < negs.length; i++) {
      if (negs[i] && rest.indexOf(negs[i]) === 0) return true;
    }
    return false;
  }

  // 否定されていない出現が1つでもあれば true
  function hasWord(text, word, negs) {
    if (!word) return false;
    var from = 0, idx;
    while ((idx = text.indexOf(word, from)) !== -1) {
      if (!isNegated(text, idx + word.length, negs)) return true;
      from = idx + 1;
    }
    return false;
  }

  /**
   * @param {string} raw 認識した文字
   * @param {Array} triggers 設定の triggers
   * @param {Array} negations 否定の言葉
   * @returns {{trigger:Object, word:string}|null}
   */
  function detect(raw, triggers, negations) {
    var text = normalize(raw);
    if (!text) return null;
    var negs = (negations || []).map(normalize);
    var best = null;
    (triggers || []).forEach(function (t) {
      for (var i = 0; i < t.words.length; i++) {
        var w = normalize(t.words[i]);
        if (hasWord(text, w, negs)) {
          if (!best || t.priority < best.trigger.priority) best = { trigger: t, word: t.words[i] };
          break;
        }
      }
    });
    return best;
  }

  var api = { normalize: normalize, detect: detect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KeiMatch = api;
})(this);
