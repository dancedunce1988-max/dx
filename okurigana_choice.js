/* 送り仮名の問題を「正しい送り仮名を選ぶ」形にする（2026-12-31〜、教員の指示
   「もともとあった送り仮名の問題は、送り仮名を選ぶ問題のほうが良い」）。
   kokugo_data.js（Excelから自動生成）はそのままにして、読みこんだあとにここで形を変える（データを作り直しても、この変換はそのまま効く）。

   変える前：「鮮やか」を見せて、読み方（あざやか）を書かせる → 送り仮名がすでに見えているので、送り仮名の力をはかれない
   変えたあと：カタカナ「アザヤカ」を見せて、「鮮やか／鮮か／鮮ざやか／鮮」から正しいものを選ぶ

   ・変えるのは、漢字一字＋送り仮名の言葉（済む・慌てる・鮮やか…）と、「布を裁つ」のような短い句の最後の言葉、「戸惑い」。
     「比較する」「一斉に」「繊細だ」のような、送り仮名ではない「する・に・だ」がつく言葉や、送り仮名のない言葉（錯覚・丁寧…）は、
     これまでどおり読みを書く問題のまま
   ・まちがいの選択肢は、漢字が受け持つ読みを1字ずつずらして作る（送り仮名の付け方でいちばんまちがえやすいところ）
   ・「送り仮名の付け方」（内閣告示）で許されている書き方（行なう・表わす・断わる・起る・落す など）は、正解と区別できないので選択肢に出さない
   ・問題の記録（正解数・復習の時期）は問題文で決まるので、形を変えた問題は新しい問題として記録が始まる */
(function(){
  "use strict";
  var Q = window.QUESTION_DATA;
  if(!Q || !Q.cats || !Q.cats.okurigana) return;
  var KANJI = "[\u4e00-\u9fff\u3005]";
  var reWord = new RegExp("^(" + KANJI + ")([\u3041-\u3093]+)$");
  // 句の最後の言葉（読みは句全体の読みの最後の部分）
  var PHRASE = { "裁つ":"たつ", "掲げる":"かかげる", "富む":"とむ", "保つ":"たもつ", "繰る":"くる" };
  var SPECIAL = { "戸惑い":{ kanji:"戸惑", stem:"とまど", okuri:"い" } };
  // 「送り仮名の付け方」で許容されている書き方（正解とまぎらわしいので、まちがいの選択肢にしない）
  var KYOYO = ["表わす","著わす","現われる","行なう","断わる","賜わる","浮ぶ","生れる","押える","捕える","晴やか","積る","聞える","起る","落す","暮す","当る","終る","変る",
    "曇","届","願","晴","当り","代り","向い","狩","答","問","祭","群","憩"];
  var INSTR = "カタカナの部分を、漢字と送り仮名で書いたとき、正しいものを選んでください。";
  function kata(s){ return s.replace(/[\u3041-\u3096]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) + 0x60); }); }

  function choices(kanji, reading, k0){
    // k＝漢字が受け持つ読みの字数。k0が正解
    var opts = [], seen = {};
    function add(k){
      if(k < 0 || k > reading.length || seen[k]) return;
      var t = kanji + reading.slice(k);
      if(k !== k0 && KYOYO.indexOf(t) >= 0) return;
      seen[k] = true; opts.push({ k:k, t:t });
    }
    add(k0);
    // 近いずれから。送り仮名なし（k=読みの字数）は、名詞のように見えて許容とまぎれることがあるので後回し、漢字＋読み全部（k=0）は最後
    [k0 - 1, k0 + 1, k0 - 2, k0 + 2].forEach(function(k){ if(k > 0 && k < reading.length) add(k); });
    if(opts.length < 4 && k0 !== reading.length) add(reading.length);
    if(opts.length < 4) add(0);
    if(opts.length < 4) [k0 - 3, k0 + 3].forEach(function(k){ if(opts.length < 4 && k > 0 && k < reading.length) add(k); });
    if(opts.length < 3) return null;
    opts.sort(function(a, b){ return b.k - a.k; });
    return { c:opts.map(function(o){ return o.t; }), a:opts.map(function(o){ return o.k; }).indexOf(k0) };
  }

  var nChoice = 0;
  Q.cats.okurigana.items.forEach(function(it){
    if(!Array.isArray(it.ans) || !it.ans.length) return;
    var q = it.q, ans = it.ans[0], prefix = "", kanji, stem, okuri;
    var m = q.match(reWord), sp = SPECIAL[q];
    if(sp){ kanji = sp.kanji; stem = sp.stem; okuri = sp.okuri; }
    else if(m){
      kanji = m[1]; okuri = m[2];
      if(ans.slice(-okuri.length) !== okuri) return;
      stem = ans.slice(0, ans.length - okuri.length);
    }else{
      // 句：「布を裁つ」→ 最後の「裁つ」
      var key = Object.keys(PHRASE).filter(function(w){ return q.slice(-w.length) === w; })[0];
      if(!key || ans.slice(-PHRASE[key].length) !== PHRASE[key]) { it.instr = it.instr || "読み方を、ひらがなで書いてください。"; return; }
      prefix = q.slice(0, q.length - key.length);
      var mm = key.match(reWord); kanji = mm[1]; okuri = mm[2];
      stem = PHRASE[key].slice(0, PHRASE[key].length - okuri.length);
    }
    if(!stem){ return; }
    var reading = stem + okuri;
    var ch = choices(kanji, reading, stem.length);
    if(!ch) return;
    it.origQ = q;
    it.q = prefix + "《" + kata(reading) + "》";
    it.c = ch.c; it.a = ch.a;
    it.instr = INSTR;
    delete it.ans;
    nChoice++;
  });
  // 読みを書く問題のまま残したもの（する・だ・に のつく言葉、送り仮名のない言葉）は、指示文を「読み方」にする
  Q.cats.okurigana.items.forEach(function(it){ if(Array.isArray(it.ans) && !it.instr) it.instr = "読み方を、ひらがなで書いてください。"; });
  // 分野の名前と説明も、問題の形に合わせる
  Q.cats.okurigana.name = "送り仮名";
  Q.cats.okurigana.desc = "正しい送り仮名を選ぶ（送り仮名ではない「する・だ」がつく言葉などは、読み方を書く）";
  window.OKURIGANA_CHOICE_COUNT = nChoice;
})();
