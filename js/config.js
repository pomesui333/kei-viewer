/*
 * ケイ ビューア 初期設定
 * ここは「初期値」です。展示先での調整は settings.html から行い、iPad の中に保存されます。
 * 設定画面の「初期値に戻す」を押すと、この内容に戻ります。
 */
window.KEI_DEFAULTS = {
  version: 1,

  // モニターの色(画面全体)と、目・口の色
  bgColor: '#8f9cf2',
  faceColor: '#e2fcff',
  scanlines: true,         // 横線(走査線)を出す

  // 音声トリガー。priority が小さいほど優先(複数の言葉が入っていたら1つだけ反応)
  triggers: [
    {
      id: 'angry', label: '怒り', priority: 1,
      words: ['ばか', '馬鹿', 'だめ', 'うるさい'],
      expression: 'angry', durationMs: 3500
    },
    {
      id: 'sad', label: '悲しい', priority: 2,
      words: ['嫌い', 'きらい', 'あっちいって'],
      expression: 'sad', durationMs: 4000
    },
    {
      id: 'praise', label: '褒め', priority: 3,
      words: ['かわいい', '可愛い', 'すき', '好き'],
      expression: 'happy_shy', durationMs: 3500
    },
    {
      id: 'question', label: '気遣い', priority: 4,
      words: ['どうしたの', '大丈夫', 'だいじょうぶ', '元気'],
      expression: 'curious', durationMs: 3500
    },
    {
      id: 'call', label: '呼びかけ', priority: 5,
      // 「系」「K」は普段の会話でも出やすいので初期値では外している(設定画面で追加できる)
      words: ['ケイ', 'けい', '敬', '慶', 'おーい'],
      expression: 'smile', durationMs: 3000
    }
  ],

  speech: {
    lang: 'ja-JP',
    useInterim: true,        // 話し終わる前の途中の文字でも反応する
    confidenceMin: 0.45,     // 確定時の確からしさがこれ未満なら捨てる(0 が返ってきたときは判定に使わない)
    cooldownMs: 1500,        // 同じ反応が続けて出ない時間
    restartDelayMs: 250,     // 認識が止まったあと再開するまでの待ち
    maxRestartFail: 3,       // 続けて失敗したら「タップで再開」を出す回数
    // 言葉の直後にこれが続いたら反応しない(「好きじゃない」など)
    negations: ['じゃない', 'じゃなく', 'じゃねえ', 'ではない', 'ではなく', 'でもない']
  },

  touch: {
    tapMaxMs: 350,           // これより短く押して離したらタップ
    tapMaxMovePx: 20,        // タップ・長押しとみなす移動量の上限
    petMinMovePx: 45,        // 頭の上でこれ以上動かしたら「なでる」
    holdMinMs: 750,          // 動かさずにこれ以上押したら「長押し」
    tapReturnMs: 2200,       // タップ反応から元に戻るまで
    releaseReturnMs: 2000,   // 指を離してから元に戻るまで
    angryTapCount: 4,        // 体をこの回数つつくと怒る
    angryTapWindowMs: 3000,  // ↑を数える時間
    angryReturnMs: 3500,
    tiltMaxDeg: 2,           // 指の位置に合わせて顔が傾く最大角度
    followEyes: true         // 押している間、目が指の方を見る
  },

  // 当たり判定(画面に対する % 。x,y は左上の位置)
  // 画面の端は iPad のシステム操作(上から通知・下からホーム)と重なるので少し空ける
  zones: {
    head: { x: 4, y: 4, w: 92, h: 22 },
    body: { x: 4, y: 26, w: 92, h: 68 }
  },

  idle: {
    sleepAfterMs: 60000,     // 何も起きないとこの時間で眠る(0 で眠らない)
    blinkMinMs: 2000,
    blinkMaxMs: 6000,
    blinkMs: 140,
    glitchEveryMs: 40000     // 通常のとき、ときどき画面が乱れる間隔(0 で乱れない)
  },

  display: {
    showDebugOnStart: false, // 起動時にデバッグパネルを出す
    tryFullscreen: true,     // スタート時に全画面表示を試す
    keepScreenOn: true       // 画面を点けたままにする(対応端末のみ)
  }
};

// 表情の一覧。設定画面のボタンやデバッグパネルに使う
// face: false は声の反応に選べない(まばたき・眠り・乱れ)
window.KEI_EXPRESSIONS = [
  { id: 'idle', label: '通常' },
  { id: 'happy_shy', label: '照れ笑い' },
  { id: 'smile', label: '笑顔' },
  { id: 'curious', label: '首かしげ' },
  { id: 'angry', label: '怒り' },
  { id: 'shy_pet', label: 'なでなで照れ' },
  { id: 'surprised', label: '驚き' },
  { id: 'stare', label: '見つめる' },
  { id: 'sad', label: '悲しい' },
  { id: 'blink', label: 'まばたき', face: false },
  { id: 'sleep', label: '眠り', face: false },
  { id: 'glitch', label: '画面の乱れ', face: false }
];
