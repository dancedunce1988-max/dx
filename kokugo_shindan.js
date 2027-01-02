/* 国語知識力診断（2027-01-01〜、教員の指示「漢字検定の『診断』の仕組みを参考にしながら、『国語知識力診断』を設計して」→「これでいきましょう」）
   設計：docs/kokugo_shindan_design.md。見た目の試作：国語知識力診断_試作/結果画面イメージ.html（github版の外）。
   ・知識ドリルDXのジャンルを「8つの力」にまとめ、いろいろなジャンルから出題して、力ごとの今の力（学年でいうとどのくらいか・ランク）を出す。
   ・お手軽診断・しっかり診断：漢字の3つの力は「見きわめ」（力の推定が定まるまで続ける）、ほかの5つの力は決まった問題数。
   ・正確診断（ver16.06〜）：25のジャンルを1つずつ、簡単な問題から始めて難しくしていき、レベルが見きわまってから次のジャンルへ（設計書 12章）。
   ・答えに合わせて難しさを変える（ラッシュモデル＋格子のEAP推定。漢検の実力診断 kanken_diag.js と同じ考え方）。
   ・ふだんのドリルの記録（st.q）も、軽い重みで判定に使う。
   ・ごほうびの経験値は出さない（教員の指示）。正解した分だけ、その問題のジャンルのレベルを上げる（漢検対策と同じく record() は呼ばず、
     レベルアップの処理だけ。診断中は正誤を見せないので、上がったことは結果画面でまとめて知らせる）。
   ・本体（kokugo_app.html）の CATS・loadStats・saveStats・qKey・markQuestionHtml・subInstructionHtml・kanbunBoxHtml・kanbunMiniHtml・
     normalizeAns・explHtml・setupChoiceKeys・notLearnedExcludedKeys・startQuiz などを使う。手書きは漢検対策（kanken_mode.js・kanken_diag.js）を借りる。
   記録：st.kshindan = { grade, opts:{koten,katsuyo}, results:[…最大30], lastQs:[…], seen:{キー:日付}, progress:null|{…}, types:[…] } */
(function(){
"use strict";

/* ---------- 8つの力 ---------- */
const KS_AXES = [
  { k:'read',  ic:'📖', nm:'漢字を読む力',       c:'#e4572e', cats:['kanji_yomi'] },
  { k:'write', ic:'✍️', nm:'漢字を書く力',       c:'#c0392b', cats:['okurigana'], hand:true },
  { k:'shiku', ic:'🧩', nm:'漢字のしくみ',       c:'#e67e22', cats:['busyu', 'jukugo', 'kanji_shiwake'] },
  { k:'goi',   ic:'💬', nm:'語彙力',             c:'#27ae60', cats:['goi', 'taigigo', 'ruigigo'] },
  { k:'koji',  ic:'🐉', nm:'ことわざ・故事の力', c:'#16a085', cats:['yoji', 'kotowaza', 'kanyoku', 'koji'] },
  { k:'keigo', ic:'🎩', nm:'敬語・表現の力',     c:'#34495e', cats:['keigo', 'hyougen', 'inbun'] },
  { k:'bunpo', ic:'⚙️', nm:'文法の力',           c:'#2e6fb7', cats:['hinshi', 'katsuyo', 'doushi_katsuyo', 'shikibetsu', 'setsuzokushi', 'bunsetsu_kankei'] },
  { k:'koten', ic:'🏯', nm:'古典の力',           c:'#8e44ad', cats:['kobun', 'kanazukai', 'kanbun', 'kigo'] },   // 古文常識は出さない（2027-01-01 教員の指示。進化の分岐からも外した）
];
const KS_AX = {}; KS_AXES.forEach((a, i) => { a.i = i; KS_AX[a.k] = a; });
// スタート画面の切りかえ（外すと、そのジャンルを出さない。古典は「未計測」になる）
const KS_OPTS = [
  { k:'koten',   nm:'古典をふくむ', note:'古文・漢文など', cats:['kobun', 'kanazukai', 'kanbun', 'kigo', 'kanbun_yj', 'kanbun_kt'] },
  { k:'katsuyo', nm:'活用をふくむ', note:'動詞・形容詞などの活用',   cats:['katsuyo', 'doushi_katsuyo'] },
];
// ミニゲーム形式などの問題の、ジャンルの名前と特訓先（CATS にないもの）
const KS_CAT_LABEL = { kanbun_yj:'読む順タップ（漢文）', kanbun_kt:'返り点をつける（漢文）' };
const KS_POS10 = ['名詞', '動詞', '形容詞', '形容動詞', '副詞', '連体詞', '接続詞', '感動詞', '助動詞', '助詞'];
const KS_KEIGO3 = [['S', '尊敬語'], ['K', '謙譲語'], ['T', '丁寧語']];
const KS_CAT_LAST = ['kanbun'];     // 漢文の4択は、読む順・返り点を出したあと（教員の指示）
const KS_MG_WANT = { quick:1, full:2 };   // 1つの力で、ミニゲーム形式の問題をいくつ出すか（その形式がある力だけ）
/* 2027-01-01 再設計（教員の指示）：
   ・「簡単な診断の方でも、漢字の書きは必要です。必ず入れること」→ お手軽診断でも手書きを出す（書く力は 手書き2＋送り仮名1）。
   ・「選択肢を読んで感じなどで類推すれば、簡単に分かる問題が散見されます」→ ksGuessable で、正解だけが問題文と字を共有する・正解だけ長い 4択を出さない。
     品詞は10品詞から、敬語の種類は3つから選ぶ形にして、選択肢からの当て推量をなくす。
   ・「漢文の問題については、読み順タップなどを入れることが望ましい。返り点を付ける問題もつけるべき」→ 読む順タップ・返り点をつける（KT_PROBLEMS）。漢文の4択は後回し。
   ・「ミニゲームなどを使うことで、ようやく測れる力もあるはず」→ ミニゲームの操作を小問にした（品詞でGO!＝10品詞、炎狼ラン＝尊敬・謙譲・丁寧、
     文節だるま落とし＝字の間をタップして文節に区切る、竹林わたり・返り点＝読む順／返り点）。データは kokugo_shindan_mg_data.js（開発ツール/make_shindan_mg_data.js で作る）。
   ・「『古典を含む』『活用を含む』かどうかについては、選択できるように（習っていない場合、太刀打ちできないため）」→ スタート画面の切りかえ（st.kshindan.opts）。 */
/* 2027-01-01 追加（教員の指示）：「故事成語など（他のジャンルも）選択肢が、問題文の言葉から容易に想像・推定できるものが多い。
   もっと紛らわしいもの（高校入試レベル）に作り変えて」「複数正解が発生しないように」
   → 故事成語・ことわざ・慣用句・四字熟語・語彙・対義語・類義語・古文は、選択肢を作り直した（または今のままで十分紛らわしいと確かめた）
     4択（ks:1）だけを出す。同じ字・同じ話の要素を含む別の語句の意味、字面どおりの誤読、古語の現代語の意味などをまぜてある。
     データは 開発ツール/国語力診断_選択肢改訂データ.js、反映は 開発ツール/国語力診断_選択肢改訂ツール.js（もとのジャンルの問題も同じに変わる）。
     慣用句の穴うめ（「顔を（　）」など）は、紛らわしい語を入れると別の慣用句として正しくなってしまうので、診断には出さない。 */
const KS_CURATED = ['koji', 'kotowaza', 'kanyoku', 'yoji', 'goi', 'taigigo', 'ruigigo', 'kobun'];
const KS_COURSE = {
  quick:{ name:'お手軽診断', icon:'⚡', per:3, hand:true, input:'read',    // 読みだけは入力（短い答えなので、選ぶより正確に測れる）
    units:[ { id:'x_read', ax:'read', min:5, max:9, sd:0.75 }, { id:'x_write', ax:'write', min:5, max:9, sd:0.75 }, { id:'x_shiku', ax:'shiku', min:6, max:9, sd:0.75 } ] },
  full: { name:'しっかり診断', icon:'🔍', per:8, hand:true, input:'all', prog:'progress',
    units:[ { id:'x_read', ax:'read', min:8, max:14, sd:0.6 }, { id:'x_write', ax:'write', min:8, max:14, sd:0.6 }, { id:'x_shiku', ax:'shiku', min:9, max:16, sd:0.6 } ] },
  precise:{ name:'正確診断', icon:'🎯', per:0, hand:true, input:'all', prog:'progressP', units:[] },   // units は KS_UNITS
};
/* ---------- 見きわめ（1つのジャンルを、力の推定が定まるまで続ける。設計書 12章） ----------
   ・はじめは見立てより KS_U_START だけ易しい問題から。正解するごとに KS_U_STEP ずつ難しくする（上りの段階）。
   ・はじめてまちがえたら、見立ての少し下（正解の確率が6割くらい）の問題で、境目をくり返し確かめる。
   ・次の全部を満たしたら終わり：① min問以上 ② 推定の誤差が sd 以下 ③ 正解も不正解もある（境目をまたいでいる）。
     問題バンクの一番上（下）をこえたときは「以上（以下）」として終わる。max 問で打ち切り。 */
const KS_U_START = 1.5, KS_U_STEP = 0.7, KS_U_AIM = 0.4, KS_U_PRIOR = 1.3;
const KS_U_DEF = { min:8, max:20, sd:0.6 }, KS_U_KANJI = { min:10, max:24, sd:0.5 };   // 漢字の読み書きは、よりくわしく
const KS_UNITS = [
  { id:'kanji_yomi', ax:'read',  nm:'漢字の読み', cats:['kanji_yomi'], ...KS_U_KANJI },
  { id:'hand',       ax:'write', nm:'漢字の書き（手書き）', hand:true, ...KS_U_KANJI },
  { id:'okurigana',  ax:'write', nm:'送り仮名', cats:['okurigana'] },
  { id:'busyu',      ax:'shiku', nm:'部首', cats:['busyu'] },
  { id:'jukugo',     ax:'shiku', nm:'熟語の構成', cats:['jukugo'] },
  { id:'kanji_shiwake', ax:'shiku', nm:'同音・同訓・誤字', cats:['kanji_shiwake'] },
  { id:'goi',        ax:'goi',   nm:'言葉の意味', cats:['goi'] },
  { id:'taigigo',    ax:'goi',   nm:'対義語', cats:['taigigo'] },
  { id:'ruigigo',    ax:'goi',   nm:'類義語', cats:['ruigigo'] },
  { id:'yoji',       ax:'koji',  nm:'四字熟語', cats:['yoji'] },
  { id:'kotowaza',   ax:'koji',  nm:'ことわざ', cats:['kotowaza'] },
  { id:'kanyoku',    ax:'koji',  nm:'慣用句', cats:['kanyoku'] },
  { id:'koji',       ax:'koji',  nm:'故事成語', cats:['koji'] },
  { id:'keigo',      ax:'keigo', nm:'敬語', cats:['keigo'] },
  { id:'hyougen',    ax:'keigo', nm:'表現技法', cats:['hyougen'] },
  { id:'inbun',      ax:'keigo', nm:'韻文のきまり', cats:['inbun'] },
  { id:'hinshi',     ax:'bunpo', nm:'品詞', cats:['hinshi'] },
  { id:'bunsetsu_kankei', ax:'bunpo', nm:'文節・文の成分', cats:['bunsetsu_kankei'] },
  { id:'setsuzokushi', ax:'bunpo', nm:'接続詞', cats:['setsuzokushi'] },
  { id:'katsuyo',    ax:'bunpo', nm:'活用', cats:['katsuyo', 'doushi_katsuyo'] },
  { id:'shikibetsu', ax:'bunpo', nm:'識別', cats:['shikibetsu'] },
  { id:'kobun',      ax:'koten', nm:'古文の言葉', cats:['kobun'] },
  { id:'kanazukai',  ax:'koten', nm:'歴史的仮名遣い', cats:['kanazukai'] },
  { id:'kanbun',     ax:'koten', nm:'漢文', cats:['kanbun', 'kanbun_yj', 'kanbun_kt'] },
  { id:'kigo',       ax:'koten', nm:'季語', cats:['kigo'] },
].map(u => ({ ...KS_U_DEF, ...u }));
KS_COURSE.precise.units = KS_UNITS;
// 正確診断の「はじめの易しい問題」：選択肢を作り直した問題（ks:1）は中2以上が中心で、易しい側が測れないので、小学校〜中1の問題だけ、もとの4択も使う。
// 選択肢から類推しやすいことがあるので、当たりやすさ（c）を高くみて、正解しても力を高く見つもりすぎないようにする。ほかの2つのコースには出さない。
const KS_EASY_C = 0.4, KS_EASY_MAXGRADE = 3;
const KS_GRADES = [
  { g:'e',  nm:'小学生',   v:-1.5 },
  { g:'1',  nm:'中学1年',  v:-0.5 },
  { g:'2',  nm:'中学2年',  v:0.5 },
  { g:'3',  nm:'中学3年',  v:1.5 },
  { g:'h',  nm:'高校生以上', v:2.5 },
];
/* 問題の難しさ（目盛り）。手で置いた初期値。クラスのデータで直す前提（設計書 8章）
   問題データの grade：1小学校中学年・2小学校高学年・3中1・4中2・5中3・6高校以上（GRADE_LABELS と同じ） */
const KS_GRADE_B = { 1:-2.0, 2:-1.2, 3:-0.5, 4:0.5, 5:1.5, 6:2.5 };
const KS_NO_GRADE_B = 0.5;          // grade のない問題は中2の基準
const KS_LV_SPAN = 1.2;             // ジャンルの中の lv の最小〜最大を、−0.6〜＋0.6 に割り当てる
const KS_CAT_D = {};                // ジャンルそのものの難しさ（初期値は0）
const KS_HAND_B = { '10':-2.8, '9':-2.5, '8':-2.1, '7':-1.8, '6':-1.5, '5':-1.0, '4':0.0, '3':1.0, 'p2':2.0, '2':3.0 };   // 手書き：答えの字のいちばん上の漢検の級
const KS_HAND_D = 0.3;              // 手書きは選ぶより少し難しい
const KS_REC_W = 0.3, KS_REC_ITEM_MAX = 2, KS_REC_AXIS_MAX = 4;   // ふだんの記録の重み（1問あたり最大0.6、1つの力あたり合計4まで）
const KS_GRID = []; for(let x = -4; x <= 5.0001; x += 0.1) KS_GRID.push(Math.round(x * 10) / 10);
const KS_MIN = -2, KS_MAX = 3.2;    // 表示の目盛り
const KS_LVL = [-1.5, -0.5, 0.5, 1.5, 2.5], KS_LVN = ['小学校', '中1', '中2', '中3', '入試'];

/* ---------- タイプ名（いちばん高い力 × 一点とがり／バランス） ---------- */
const KS_TYPES = {
  read:  [['kanji_meki', '漢字の目利き', 'むずかしい漢字もすらすら読める人。本や新聞の言葉が、どんどん自分のものになる。'], ['moji_mori', '文字の守り人', '漢字を読む力を土台に、どの力もバランスよく育っている人。']],
  write: [['fude', '筆の達人', '漢字を正しく書く力がとくに強い人。ていねいな一画一画が、確かな力になっている。'], ['ikkaku', '一画入魂の書き手', '書く力を中心に、全体がよくそろっている人。']],
  shiku: [['bushu_tantei', '部首の探偵', '漢字の組み立てを見ぬく力がとくに強い人。知らない漢字も、部首から意味を推理できる。'], ['kanji_sekkei', '漢字の設計士', '漢字のしくみを軸に、バランスよく力がついている人。']],
  goi:   [['kotonoha_meki', '言の葉の目利き', '言葉の意味をとらえる力がとくに強い人。本や会話から、新しい言葉をどんどん吸収できる。'], ['kotoba_shushu', 'ことばの収集家', '語彙を中心に、どの力もまんべんなく集めている人。']],
  koji:  [['koji_katari', '故事の語り部', 'ことわざや故事成語にとくにくわしい人。昔の人の知恵を、自分の言葉で使いこなせる。'], ['chiebukuro', '知恵袋', 'ことわざ・故事の力を中心に、バランスのよい人。']],
  keigo: [['shitateya', 'ことばの仕立て屋', '敬語や表現の力がとくに強い人。場面に合わせて、言葉をぴったりに仕立てられる。'], ['reisetsu', '礼節の使者', '敬語・表現を軸に、力がよくそろっている人。']],
  bunpo: [['bunpo_kikan', '文法の機関士', '文のしくみを見ぬく力がとくに強い人。言葉のはたらきを、機械のように正確に分けられる。'], ['bun_kenchiku', '文の建築家', '文法を土台に、バランスよく力を組み上げている人。']],
  koten: [['koten_tabi', '時をかける古典の旅人', '古典の力がとくに強い人。昔の言葉の世界を、自由に旅することができる。'], ['inishie', 'いにしえの案内人', '古典を中心に、どの力もバランスよく育っている人。']],
};
const KS_TYPE_KENJA = ['kenja', '国語の賢者', '8つの力が、すべて中3（Aランク）以上。国語のどんな問題にも立ち向かえる、まさに賢者。'];

/* ---------- 記録 ---------- */
function ksStore(st){
  if(!st.kshindan || typeof st.kshindan !== 'object') st.kshindan = {};
  const k = st.kshindan;
  if(!Array.isArray(k.results)) k.results = [];
  if(!Array.isArray(k.lastQs)) k.lastQs = [];
  if(!k.seen || typeof k.seen !== 'object') k.seen = {};
  if(!Array.isArray(k.types)) k.types = [];
  if(k.progress === undefined) k.progress = null;
  if(k.progressP === undefined) k.progressP = null;                 // 正確診断の続き（しっかり診断の続きとは別に持つ）
  if(!Array.isArray(k.pscope)) k.pscope = KS_AXES.map(a => a.k);    // 正確診断で測る力
  if(!k.opts || typeof k.opts !== 'object') k.opts = {};
  KS_OPTS.forEach(o => { if(typeof k.opts[o.k] !== 'boolean') k.opts[o.k] = true; });
  return k;
}
function ksToday(){ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function ksE(s){ return (typeof esc === 'function') ? esc(s) : String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
function ksShuffle(a){ a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function ksFine(){ try{ return matchMedia('(pointer:fine)').matches; }catch(e){ return false; } }

/* ---------- 問題バンク ---------- */
let KS_BANK = null;   // { byAxis:{k:[e]}, byKey:{key:e} }   e = { key, cat, it, b, c, kind:'choice'|'input'|'hand', ax }
function ksLvNorm(cat, lv){
  // 識別・文の成分の lv は 11・12・21… の番号なので、十の位を段階として読みかえる
  if((cat === 'shikibetsu' || cat === 'bunsetsu_kankei') && lv >= 10) return Math.floor(lv / 10);
  return lv;
}
/* 選択肢から類推できてしまう4択を見つける（教員の指示「選択肢を読んで感じなどで類推すれば、簡単に分かる問題が散見されます」）
   ① 正解だけが、問題文と同じ漢字をふくむ（例：「協力」の意味 →「力を合わせて…」、「歩く」の類義語 →「歩む」）
      ・そのジャンルの問題文に共通して出てくる字（「次の文で使われている表現技法」の「法」など）は数えない
      ・「名詞・副詞…」のように決まった選択肢の組は、その言葉がまるごと問題文にあるときだけ（「春雨」→「春」）
   ② 正解だけがとびぬけて長い（決まった選択肢の組はのぞく） */
function ksStrip(s){ return String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/\[[^\]]*\]/g, ''); }
function ksKanjiSet(s){ return new Set([...ksStrip(s)].filter(ch => /[\u4e00-\u9fff々]/.test(ch))); }
function ksGuessCtx(items){
  const df = {}, sets = {}; let n = 0;
  items.forEach(it => {
    if(!it || !it.q) return; n++;
    ksKanjiSet(it.q).forEach(ch => df[ch] = (df[ch] || 0) + 1);
    if(Array.isArray(it.c)){ const k = it.c.slice().sort().join('|'); sets[k] = (sets[k] || 0) + 1; }
  });
  const common = new Set(Object.keys(df).filter(ch => n >= 8 && df[ch] / n > 0.2));
  return { common, sets };
}
function ksGuessable(it, ctx){
  const c = it.c, a = it.a;
  const fixedSet = (ctx.sets[c.slice().sort().join('|')] || 0) >= 5;
  const qk = new Set([...ksKanjiSet(it.q)].filter(ch => !ctx.common.has(ch)));
  if(fixedSet){
    const q = ksStrip(it.q);
    const inQ = c.map(x => !!ksStrip(x) && q.indexOf(ksStrip(x)) >= 0);
    return inQ[a] && inQ.every((v, i) => i === a || !v);
  }
  const sh = c.map(x => [...ksKanjiSet(x)].filter(ch => qk.has(ch)).length);
  if(sh[a] > 0 && sh.every((v, i) => i === a || v === 0)) return true;
  const L = c.map(x => ksStrip(x).length), mo = Math.max(...L.filter((_, i) => i !== a));
  return L[a] >= mo + 4 && L[a] >= mo * 1.35;
}
// 漢文（読む順・返り点）の難しさ：使う返り点と字数から
function ksKtB(p, kind){
  const marks = p.chars.map(c => c.mark).filter(Boolean);
  let b = marks.some(m => /[上下三]|レ./.test(m) && m !== 'レ') ? 1.6 : marks.some(m => m === '一' || m === '二') ? 0.6 : marks.filter(m => m === 'レ').length >= 2 ? -0.2 : -0.7;
  b += Math.max(0, p.chars.length - 3) * 0.08;
  return b + (kind === 'kt' ? 0.4 : 0);
}
function ksBuildBank(){
  if(KS_BANK) return KS_BANK;
  const byAxis = {}, byKey = {};
  let nGuess = 0, nCurSkip = 0, nEasy = 0;
  const add = e => { byAxis[e.ax].push(e); byKey[e.key] = e; };
  KS_AXES.forEach(a => {
    byAxis[a.k] = [];
    a.cats.forEach(cat => {
      const C = (typeof CATS !== 'undefined') && CATS[cat];
      if(!C || !Array.isArray(C.items)) return;
      const lvs = C.items.map(it => ksLvNorm(cat, +it.lv || 1));
      const lo = Math.min(...lvs), hi = Math.max(...lvs);
      const ctx = ksGuessCtx(C.items);
      C.items.forEach(it => {
        if(!it || !it.q) return;
        const isChoice = Array.isArray(it.c) && typeof it.a === 'number' && it.c.length >= 2;
        const isInput = !isChoice && Array.isArray(it.ans) && it.ans.length > 0;
        if(!isChoice && !isInput) return;
        if(String(it.q).replace(/<[^>]+>/g, '').length > 200) return;                 // 長い本文を読む問題は時間がかかるので出さない
        const lvN = ksLvNorm(cat, +it.lv || 1);
        const base = KS_GRADE_B[it.grade] !== undefined ? KS_GRADE_B[it.grade] : KS_NO_GRADE_B;
        const b = base + (hi > lo ? ((lvN - lo) / (hi - lo) - 0.5) * KS_LV_SPAN : 0) + (KS_CAT_D[cat] || 0);
        let kind = isChoice ? 'choice' : 'input', c = isChoice ? 1 / it.c.length : 0, ans = null, easy = false;
        if(isChoice){
          // 品詞：10品詞から選ぶ（品詞でGO!と同じ）。敬語の種類：尊敬・謙譲・丁寧から選ぶ（炎狼ランと同じ）
          if(cat === 'hinshi' && it.c.every(x => KS_POS10.includes(x))){ kind = 'pos10'; c = 0.1; ans = it.c[it.a]; }
          else if(cat === 'keigo' && it.c.every(x => /^(尊敬語|謙譲語|丁寧語|美化語)$/.test(x)) && /^(尊敬語|謙譲語|丁寧語)$/.test(it.c[it.a])){ kind = 'keigo3'; c = 1 / 3; ans = it.c[it.a]; }
          else if(KS_CURATED.includes(cat) && !it.ks){   // このジャンルの4択は、選択肢を作り直した問題（ks:1）だけ
            // （正確診断の易しい問題だけ例外。慣用句の穴うめは答えが1つに決まらないことがあるので、ここでも出さない）
            if(!(it.grade <= KS_EASY_MAXGRADE) || ksGuessable(it, ctx) || (cat === 'kanyoku' && /（[\s　]*）/.test(it.q))){ nCurSkip++; return; }
            easy = true; c = KS_EASY_C; nEasy++;
          }
          else if(ksGuessable(it, ctx)){ nGuess++; return; }
        }
        add({ key:qKey(cat, it.q), cat, it, b, c, cRec:isChoice ? 1 / it.c.length : 0, kind, ans, ax:a.k, easy });
      });
    });
  });
  // ミニゲーム形式の問題
  const M = window.KS_MG_DATA || {};
  (M.hinshi || []).forEach(x => {
    if(!KS_POS10.includes(x.a)) return;
    const hard = { 名詞:-1.0, 動詞:-0.8, 形容詞:-0.5, 形容動詞:0.2, 副詞:0.3, 連体詞:0.6, 接続詞:0.2, 感動詞:0.0, 助動詞:1.3, 助詞:1.3 }[x.a];
    add({ key:'mg:hs:' + x.s, cat:'hinshi', it:{ q:x.s, e:x.e, base:x.base }, b:hard + (x.e ? 0.4 : 0), c:0.1, kind:'pos10', ans:x.a, ax:'bunpo', mg:'品詞でGO!' });
  });
  (M.keigo || []).forEach(x => {
    const nm = (KS_KEIGO3.find(y => y[0] === x.a) || [])[1]; if(!nm) return;
    add({ key:'mg:kg:' + x.w, cat:'keigo', it:{ q:x.w, pre:x.pre, e:x.e }, b:[-1.2, -1.2, -0.2, 0.6][x.lv] || 0, c:1 / 3, kind:'keigo3', ans:nm, ax:'keigo', mg:'炎狼ラン' });
  });
  (M.bunsetsu || []).forEach(x => {
    add({ key:'mg:bs:' + x.s, cat:'bunsetsu_kankei', it:{ q:x.s.replace(/\//g, ''), parts:x.s.split('/') }, b:[-1.2, -1.2, -0.4, 0.4][x.lv] || 0, c:0, kind:'bunsetsu', ax:'bunpo', mg:'文節だるま落とし' });
  });
  if(typeof KT_PROBLEMS !== 'undefined' && Array.isArray(KT_PROBLEMS)){
    KT_PROBLEMS.forEach(p => {
      if(!p || !Array.isArray(p.chars) || !Array.isArray(p.order)) return;
      add({ key:qKey('kanbun_yj', '読順:' + p.white), cat:'kanbun_yj', it:{ q:p.white, p, e:p.note }, b:ksKtB(p, 'yj'), c:0, kind:'yj', ax:'koten', mg:'読む順タップ' });
      add({ key:qKey('kanbun_kt', '返点:' + p.white), cat:'kanbun_kt', it:{ q:p.white, p, e:p.note }, b:ksKtB(p, 'kt'), c:0, kind:'kt', ax:'koten', mg:'返り点をつける' });
    });
  }
  KS_BANK = { byAxis, byKey, hand:null, nGuess, nCurSkip, nEasy };
  return KS_BANK;
}
// 手書き（しっかり診断の「漢字を書く力」）：漢検対策の書き取りの問題（2級までのすべての字）を借りる
function ksHandReady(){ return typeof kkMountQuestion === 'function' && typeof kdUse === 'function' && typeof kkMakeQ === 'function'; }
function ksHandBank(){
  const B = ksBuildBank();
  if(B.hand) return B.hand;
  B.hand = [];
  if(!ksHandReady()) return B.hand;
  const prev = typeof kkLv !== 'undefined' ? kkLv : null;
  try{
    if(typeof kkInjectCss === 'function') kkInjectCss();
    kdUse('2');
    (KK_POOL.kaki || []).forEach(id => {
      const it = KK_ITEMS[id];
      if(!it || !it.target) return;
      let top = -1;
      [...it.target].forEach(ch => { const L = kkLevelOf(ch); const i = KK_LV_ORDER.indexOf(L); if(i > top) top = i; });
      const L = KK_LV_ORDER[top] || '6';
      const b = (KS_HAND_B[L] !== undefined ? KS_HAND_B[L] : -1.5) + KS_HAND_D;
      const e = { key:'kk:' + id, kkId:id, cat:(typeof kkGenreOf === 'function' ? kkGenreOf(it) : null) || 'kws_exam', it, b, c:0, kind:'hand', ax:'write' };
      B.hand.push(e); B.byKey[e.key] = e;
    });
  }catch(err){ console.warn('kokugo_shindan: hand bank', err); }
  if(prev) ksRestoreKK(prev);
  return B.hand;
}
function ksRestoreKK(lv){ try{ if(lv && typeof kdUse === 'function') kdUse(lv); }catch(e){} }

// 出さないジャンル：「出題設定」で未習にしたもの ＋ スタート画面で外したもの（古典・活用）
function ksExcluded(st, opts){
  const ex = typeof notLearnedExcludedKeys === 'function' ? notLearnedExcludedKeys(st).slice() : [];
  KS_OPTS.forEach(o => { if(opts && opts[o.k] === false) o.cats.forEach(c => { if(!ex.includes(c)) ex.push(c); }); });
  return ex;
}

/* ---------- 推定（格子のEAP） ---------- */
function ksP(a, e){ return e.c + (1 - e.c) / (1 + Math.exp(-(a - e.b))); }
function ksPost(prior, sd, ans, extraLL){
  const lp = KS_GRID.map((x, i) => {
    let s = -0.5 * Math.pow((x - prior) / sd, 2) + (extraLL ? extraLL[i] : 0);
    for(const r of ans){ const p = Math.min(0.999, Math.max(0.001, ksP(x, r.e))); s += (r.w || 1) * (r.ok ? Math.log(p) : Math.log(1 - p)); }
    return s;
  });
  const m = Math.max(...lp);
  const w = lp.map(v => Math.exp(v - m)), tot = w.reduce((s, v) => s + v, 0);
  const mean = KS_GRID.reduce((s, x, i) => s + x * w[i], 0) / tot;
  const sdv = Math.sqrt(KS_GRID.reduce((s, x, i) => s + (x - mean) * (x - mean) * w[i], 0) / tot);
  return { mean, sd:sdv };
}
// ふだんの記録（st.q）を、力ごとの「尤度」の配列にしておく
function ksRecordLL(st, excluded){
  const B = ksBuildBank();
  const LL = {}, N = {};
  KS_AXES.forEach(a => { LL[a.k] = KS_GRID.map(() => 0); N[a.k] = 0; });
  const items = {};   // 力 → [{e, w, pc}]
  Object.keys(st.q || {}).forEach(key => {
    const r = st.q[key], e = B.byKey[key];
    if(!e || e.easy || !r || !r.t || excluded.includes(e.cat)) return;
    const w = Math.min(r.t, KS_REC_ITEM_MAX) * KS_REC_W;
    (items[e.ax] = items[e.ax] || []).push({ e:{ b:e.b, c:e.cRec != null ? e.cRec : e.c }, w, pc:r.c / r.t });   // ふだんは4択で解いているので、その当たりやすさで
  });
  KS_AXES.forEach(a => {
    const list = items[a.k] || [];
    const tot = list.reduce((s, x) => s + x.w, 0);
    const scale = tot > KS_REC_AXIS_MAX ? KS_REC_AXIS_MAX / tot : 1;
    N[a.k] = list.length;
    list.forEach(({ e, w, pc }) => {
      const ww = w * scale;
      KS_GRID.forEach((x, i) => { const p = Math.min(0.999, Math.max(0.001, ksP(x, e))); LL[a.k][i] += ww * (pc * Math.log(p) + (1 - pc) * Math.log(1 - p)); });
    });
  });
  return { LL, N };
}
/* 見きわめ（T.units の1つ）の今の推定。土台は、ほかのジャンルの答えから見た全体の力（はじめは学年・前回の結果） */
function ksUnitSpec(T, id){ return KS_COURSE[T.kind].units.find(u => u.id === id); }
function ksUnitPool(T, u){
  const pc = T.pc = T.pc || {};
  return pc[u.id] = pc[u.id] || ksAxisPool(u.ax, T.excluded, T.kind).filter(e => u.hand ? e.kind === 'hand' : u.cats ? (e.kind !== 'hand' && u.cats.includes(e.cat)) : true);
}
function ksUnitState(T, u){
  const ans = T.ans.filter(r => r.u === u.id), oth = T.ans.filter(r => r.u !== u.id);
  const prior = oth.length ? ksPost(T.start, 1.5, oth).mean : T.start;
  const p = ksPost(prior, KS_U_PRIOR, ans);
  const bs = ksUnitPool(T, u).map(e => e.b).sort((a, b) => a - b);
  const lo = bs[Math.floor(bs.length * 0.03)], hi = bs[Math.ceil(bs.length * 0.97) - 1];
  const n = ans.length, nOk = ans.filter(r => r.ok).length, last = ans.slice(-3);
  let edge = '';
  if(p.mean > hi + 0.4 && last.every(r => r.ok)) edge = 'hi';
  else if(p.mean < lo - 0.4 && last.every(r => !r.ok)) edge = 'lo';
  const fixed = p.sd <= u.sd && nOk > 0 && nOk < n;
  const done = n >= u.max || (n >= u.min && (fixed || !!edge)) || !ksUnitPool(T, u).some(e => !T.used.has(e.key));
  const info = s => 1 / (s * s);
  const q = Math.max(0, Math.min(1, (info(p.sd) - info(KS_U_PRIOR)) / (info(u.sd) - info(KS_U_PRIOR))));
  return { v:p.mean, sd:p.sd, n, ok:nOk, edge, prior, done, lo, hi, fixed, prog:done ? 1 : Math.min(0.96, Math.max(n / u.max, Math.min(q, n / u.min))) };
}
function ksEstimatePrecise(T){
  // 力 ＝ 見きわめたジャンルの平均、全体 ＝ 測った力の平均（ジャンルの問題数の多い少ないに左右されないように）
  const axes = {}, avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  KS_AXES.forEach(a => {
    const us = KS_UNITS.filter(u => u.ax === a.k && T.udone[u.id]).map(u => T.udone[u.id]);
    axes[a.k] = us.length ? { v:avg(us.map(x => x.v)), sd:Math.sqrt(us.reduce((s, x) => s + x.sd * x.sd, 0)) / us.length, n:us.reduce((s, x) => s + x.n, 0), nrec:0 } : { v:null, sd:1.5, n:0, nrec:0 };
  });
  const m = KS_AXES.map(a => axes[a.k]).filter(x => x.v != null);
  return { theta:m.length ? avg(m.map(x => x.v)) : T.start, se:m.length ? Math.sqrt(m.reduce((s, x) => s + x.sd * x.sd, 0)) / m.length : 1.5, axes };
}
function ksEstimate(T){
  if(T.kind === 'precise') return ksEstimatePrecise(T);
  const all = T.ans.filter(r => !r.skipE);
  const allLL = KS_GRID.map((x, i) => KS_AXES.reduce((s, a) => s + T.rec.LL[a.k][i], 0));
  const th = ksPost(T.start, 1.5, all, allLL);
  const axes = {};
  KS_AXES.forEach(a => {
    const ans = all.filter(r => r.e.ax === a.k);
    const measured = !T.off.includes(a.k) && (ans.length > 0 || T.rec.N[a.k] > 0);
    const p = ksPost(th.mean, 0.8, ans, T.rec.LL[a.k]);
    axes[a.k] = { v:measured ? p.mean : null, sd:p.sd, n:ans.length, nrec:T.rec.N[a.k] };
  });
  return { theta:th.mean, se:th.sd, axes };
}

/* ---------- 表示の読みかえ ---------- */
const ksRank = v => v == null ? '―' : v >= 3 ? 'SS' : v >= 2 ? 'S' : v >= 1 ? 'A' : v >= 0 ? 'B' : v >= -1 ? 'C' : 'D';
function ksGradeText(v){
  if(v == null) return '未計測';
  if(v >= 3) return '入試のさらに上';
  if(v >= 2) return '入試レベル';
  const t = [[-1, '小学校'], [0, '中1'], [1, '中2'], [2, '中3']].find(([x]) => v < x);
  if(t[1] === '小学校') return v < -2 ? '小学校の中学年くらい' : '小学校の高学年くらい';
  return t[1] + (v < t[0] - 0.5 ? ' の前半' : ' の後半') + 'くらい';
}
// みじかい学年の言い方（ジャンルごとの表で「中1後半〜中2前半」のように使う）
function ksGradeShort(v){
  if(v >= 3) return '入試の上'; if(v >= 2) return '入試レベル'; if(v < -2) return '小学校中学年'; if(v < -1) return '小学校高学年';
  return ['中1', '中2', '中3'][Math.floor(v) + 1] + (v - Math.floor(v) < 0.5 ? '前半' : '後半');
}
function ksStars(sd){ const n = sd < 0.5 ? 4 : sd < 0.66 ? 3 : sd < 0.85 ? 2 : 1; return '★'.repeat(n) + '<s>' + '★'.repeat(4 - n) + '</s>'; }
const ksPos = v => Math.max(0, Math.min(100, (v - KS_MIN) / (KS_MAX - KS_MIN) * 100));
const ksPower = th => Math.max(0, Math.min(999, Math.round(500 + 120 * th)));
function ksGradeV(g){ const x = KS_GRADES.find(y => y.g === g); return x ? x.v : 0.5; }
function ksDateStr(t){ const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日（${'日月火水木金土'[d.getDay()]}）${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; }

/* ---------- スタート画面 ---------- */
let ksT = null;   // 進行中の診断
function ksShowStart(){
  ksInjectCss();
  ksT = null;
  if(typeof clearChoiceKeys === 'function') clearChoiceKeys();
  const st = loadStats(), k = ksStore(st);
  const g = k.grade || '';
  const last = k.results[k.results.length - 1];
  const banner = (window.MB_MENU_TITLE_IMAGES || {}).kokugoshindan;
  screen.innerHTML = `
    <div class="ks-start">
      ${banner ? `<img class="ks-banner" src="${banner}" alt="国語知識力診断">` : '<h2>🔮 国語知識力診断</h2>'}
      <div class="card ks-hero">
        <div class="ks-hero-t">ことのはが、あなたの「8つの力」を読み取ります</div>
        <div class="ks-gems">${KS_AXES.map(a => `<span class="ks-gem" style="--c:${a.c}" title="${ksE(a.nm)}"></span>`).join('')}</div>
        <div class="ks-axnames">${KS_AXES.map(a => `<span>${a.ic}${ksE(a.nm)}</span>`).join('')}</div>
      </div>
      ${['full', 'precise'].map(kd => { const P = k[KS_COURSE[kd].prog]; return P ? `<div class="card ks-resume"><b>${KS_COURSE[kd].icon} ${KS_COURSE[kd].name}の続きがあります</b>（${kd === 'precise' ? `${P.ui || 0}／${P.units.length}ジャンル` : `${P.ans.length}問`}まで）
        <div class="btn-row"><button class="btn" onclick="ksResume('${kd}')">続きから受ける</button><button class="btn secondary" onclick="ksDropProgress('${kd}')">続きを消す</button></div></div>` : ''; }).join('')}
      <div class="card">
        <div class="ks-step">① あなたの学年は？ <span class="note">（問題の出発点を決めます）</span></div>
        <div class="ks-grades">${KS_GRADES.map(x => `<button class="ks-gbtn${x.g === g ? ' on' : ''}" onclick="ksPickGrade('${x.g}')">${x.nm}</button>`).join('')}</div>
        <div class="ks-step" style="margin-top:12px">② 習ったものをえらぼう <span class="note">（まだ習っていないものは外してね）</span></div>
        <div class="ks-opts">${KS_OPTS.map(o => `<label class="ks-opt${k.opts[o.k] ? ' on' : ''}"><input type="checkbox" ${k.opts[o.k] ? 'checked' : ''} onchange="ksSetOpt('${o.k}',this.checked)"><b>${ksE(o.nm)}</b><span class="note">${ksE(o.note)}</span></label>`).join('')}</div>
        <div class="ks-step" style="margin-top:12px">③ コースをえらぼう</div>
        <div class="ks-courses">
          <div class="ks-course quick" onclick="ksBegin('quick')" tabindex="0" id="ksQuickBtn"><b>⚡ お手軽診断</b><div>約${ksExpect('quick')}問・約12分（手書きもあり）</div><div class="ks-cm">漢字はしっかりめ、ほかはざっくり！</div><i>⚡</i></div>
          <div class="ks-course full" onclick="ksBegin('full')" tabindex="0"><b>🔍 しっかり診断</b><div>約${ksExpect('full')}問・約30分（手書きもあり）</div><div class="ks-cm">途中でやめても続きから。8つの力をくわしく</div><i>🔍</i></div>
          <div class="ks-course precise" onclick="ksShowPrecise()" tabindex="0"><b>🎯 正確診断</b><div>${KS_UNITS.length}ジャンルを1つずつ（1ジャンル 約5分）</div><div class="ks-cm">簡単な問題からだんだん難しく。レベルが見きわまってから次のジャンルへ。何日かに分けてOK、測る力もえらべます</div><i>🎯</i></div>
        </div>
        <p class="note">診断中は正解・不正解を出しません（本当の力を測るため）。わからない問題は「わからない」を押そう（当てずっぽうより、正確に測れます）。正解した分だけ、そのジャンルのレベルが上がります。${ksFine() ? '<br>⌨️ 数字キーで選んでEnter／何も選ばずにEnterで「わからない」' : ''}</p>
      </div>
      ${last ? `<div class="card ks-last" onclick="ksShowResult(${k.results.length - 1})">
        <svg viewBox="-110 -110 220 220" width="96" height="96">${ksRadarInner(last, null, 80, false, ksGradeV(last.grade))}</svg>
        <div><div class="note">前回の診断（${ksE(ksDateStr(last.date))}終了・${KS_COURSE[last.kind] ? KS_COURSE[last.kind].name : ''}）</div>
          <div class="ks-last-p">${ksIsPartial(last) ? `🎯 ${Object.keys(last.units || {}).length}ジャンルを見きわめ` : `国語知識力 ${last.power}`}</div>
          ${ksIsPartial(last) ? '' : `<div>タイプ：<b>${ksE(ksTypeOf(last).nm)}</b></div>`}
          <div class="note">▶ 押すと、その結果をもう一度見られます</div></div></div>` : ''}
      ${k.results.length >= 2 ? `<div class="btn-row"><button class="btn secondary" onclick="ksShowHistory()">📈 これまでの診断</button></div>` : ''}
      <div class="btn-row"><button class="btn secondary" onclick="showHome()">ホームへ</button></div>
    </div>`;
  window.scrollTo(0, 0);
}
function ksPickGrade(g){
  const st = loadStats(); ksStore(st).grade = g; saveStats(st);
  document.querySelectorAll('.ks-gbtn').forEach(b => b.classList.toggle('on', b.getAttribute('onclick').indexOf(`'${g}'`) >= 0));
}
function ksSetOpt(key, on){
  const st = loadStats(); ksStore(st).opts[key] = !!on; saveStats(st);
  document.querySelectorAll('.ks-opt').forEach(l => { const i = l.querySelector('input'); l.classList.toggle('on', !!(i && i.checked)); });
}
function ksDropProgress(kind){
  const C = KS_COURSE[kind] && KS_COURSE[kind].prog ? KS_COURSE[kind] : KS_COURSE.full;
  if(!confirm(`${C.name}の続きを消しますか？（ここまでの答えは消えます）`)) return;
  const st = loadStats(); ksStore(st)[C.prog] = null; saveStats(st); ksShowStart();
}
// だいたいの問題数（見きわめは人によって変わるので、めやす）
function ksUnitExp(u){ return Math.round(u.min + (u.max - u.min) * 0.65); }
function ksExpect(kind){ const C = KS_COURSE[kind]; return C.units.reduce((s, u) => s + ksUnitExp(u), 0) + C.per * (KS_AXES.length - new Set(C.units.map(u => u.ax)).size); }

/* ---------- 正確診断：測る力をえらぶ ---------- */
function ksPreciseUnits(k, excluded){
  const T = { kind:'precise', excluded };
  return KS_UNITS.filter(u => k.pscope.includes(u.ax) && ksUnitPool(T, u).length >= u.min);
}
function ksShowPrecise(){
  const st = loadStats(), k = ksStore(st);
  if(!k.grade){ alert('はじめに、①であなたの学年をえらんでください。'); return; }
  const all = Object.assign({}, k, { pscope:KS_AXES.map(a => a.k) });
  const av = ksPreciseUnits(all, ksExcluded(st, k.opts)), us = av.filter(u => k.pscope.includes(u.ax));
  const q = us.reduce((s, u) => s + ksUnitExp(u), 0);
  const isKanji = us.length && us.every(u => ['read', 'write', 'shiku'].includes(u.ax));
  screen.innerHTML = `
    <div class="card">
      <h3 style="margin-top:0">🎯 正確診断</h3>
      <ol class="ks-how">
        <li><b>1つのジャンルを、簡単な問題から</b>始めます。正解すると、だんだん難しくなります。</li>
        <li>まちがえ始めたら、<b>その境目のあたりをくり返し確かめます</b>。</li>
        <li>「このくらいのレベル」と<b>見きわまったら、次のジャンルへ</b>進みます。だから、問題数は人によってちがいます。</li>
      </ol>
      <div class="ks-step">測る力をえらぼう</div>
      <div class="btn-row"><button class="btn secondary" onclick="ksSetScope('all')">ぜんぶ</button><button class="btn secondary" onclick="ksSetScope('kanji')">漢字だけ</button><button class="btn secondary" onclick="ksSetScope('none')">ぜんぶ外す</button></div>
      <div class="ks-scope">${KS_AXES.map(a => { const g = av.filter(u => u.ax === a.k), on = k.pscope.includes(a.k) && g.length; return `<label class="ks-opt${on ? ' on' : ''}${g.length ? '' : ' off'}"><input type="checkbox" ${on ? 'checked' : ''} ${g.length ? '' : 'disabled'} onchange="ksSetScope('${a.k}')"><span><b>${a.ic} ${ksE(a.nm)}</b><br><span class="note">${g.length ? g.map(u => ksE(u.nm)).join('・') : '「習ったもの」で外しているか、出せる問題がありません'}</span></span></label>`; }).join('')}</div>
      <p style="text-align:center"><b>${us.length}ジャンル・約${q}問・約${Math.max(1, Math.round(q / 3 / 5) * 5)}分</b><br><span class="note">1問ごとに自動で保存。いつでも中断して、続きから受けられます。${isKanji ? '' : '1日に3〜5ジャンルずつがおすすめです。'}</span></p>
      <div class="btn-row"><button class="btn" ${us.length ? '' : 'disabled'} onclick="ksBegin('precise')">▶ 正確診断をはじめる</button><button class="btn secondary" onclick="ksShowStart()">もどる</button></div>
    </div>`;
  window.scrollTo(0, 0);
}
function ksSetScope(x){
  const st = loadStats(), k = ksStore(st);
  if(x === 'all') k.pscope = KS_AXES.map(a => a.k);
  else if(x === 'none') k.pscope = [];
  else if(x === 'kanji') k.pscope = ['read', 'write', 'shiku'];
  else k.pscope = k.pscope.includes(x) ? k.pscope.filter(y => y !== x) : k.pscope.concat(x);
  const y = window.scrollY; saveStats(st); ksShowPrecise(); window.scrollTo(0, y);
}

/* ---------- 診断の開始 ---------- */
function ksBegin(kind){
  const st = loadStats(), k = ksStore(st);
  if(!k.grade){ alert('はじめに、①であなたの学年をえらんでください。'); return; }
  const pk = KS_COURSE[kind].prog;
  if(pk && k[pk] && !confirm(`${KS_COURSE[kind].name}の続きがあります。はじめからやり直しますか？（続きは消えます）`)) return;
  ksBuildBank();
  const opts = Object.assign({}, k.opts);
  const excluded = ksExcluded(st, opts);
  const last = k.results[k.results.length - 1];
  const start = last ? Math.max(-2, Math.min(3, last.theta)) : ksGradeV(k.grade);
  const C = KS_COURSE[kind];
  const off = KS_AXES.filter(a => ksAxisPool(a.k, excluded, kind).length === 0).map(a => a.k);
  const units = kind === 'precise' ? ksPreciseUnits(k, excluded) : C.units.filter(u => !off.includes(u.ax));
  if(kind === 'precise' && !units.length) return;
  const live = KS_AXES.filter(a => !off.includes(a.k) && !units.some(u => u.ax === a.k)).map(a => a.k);
  const order = [];
  for(let r = 0; r < C.per; r++) order.push(...ksShuffle(live));
  ksT = { kind, grade:k.grade, opts, start, excluded, off, order, units:units.map(u => u.id), ui:0, udone:{}, total:0, ans:[], used:new Set(),
          rec:ksRecordLL(kind === 'precise' ? {} : st, excluded),   // 正確診断は、ふだんの記録（覚えた問題）を入れず、この診断の答えだけで決める
          seen:k.seen, t0:Date.now(), lvups:{}, lvBlocked:0, mid:false, prevTheta:last ? last.theta : null };
  if(pk){ k[pk] = ksProgressOf(ksT); saveStats(st); }
  ksNext();
}
function ksAxisPool(ax, excluded, kind){
  const B = ksBuildBank();
  const C = KS_COURSE[kind];
  let list = (B.byAxis[ax] || []).filter(e => !excluded.includes(e.cat) && (!e.easy || kind === 'precise'));
  if(C.input !== 'all') list = list.filter(e => e.kind !== 'input' || (C.input === 'read' && e.ax === 'read'));   // お手軽は、入力で答えるのは読みだけ
  if(ax === 'write' && C.hand && ksHandReady()) list = list.concat(ksHandBank().filter(e => !excluded.includes(e.cat)));
  return list;
}
function ksProgressOf(T){
  return { kind:T.kind, grade:T.grade, opts:T.opts, start:T.start, off:T.off, order:T.order, units:T.units, ui:T.ui, udone:T.udone, total:T.total, t0:T.t0, mid:T.mid, prevTheta:T.prevTheta,
           lvups:T.lvups, ans:T.ans.map(r => ({ key:r.e.key, ok:r.ok, given:r.given, dk:!!r.dk, u:r.u })) };
}
function ksSaveProgress(){
  const pk = ksT && KS_COURSE[ksT.kind].prog; if(!pk) return;
  const st = loadStats(); ksStore(st)[pk] = ksProgressOf(ksT); saveStats(st);
}
function ksResume(kind){
  const st = loadStats(), k = ksStore(st), P = k[(KS_COURSE[kind] || KS_COURSE.full).prog];
  if(!P){ ksShowStart(); return; }
  const B = ksBuildBank();
  ksHandBank();
  const opts = P.opts || {};
  const excluded = ksExcluded(st, opts);
  const ans = P.ans.map(r => B.byKey[r.key] ? { e:B.byKey[r.key], ok:r.ok, given:r.given, dk:r.dk, u:r.u } : null).filter(Boolean);
  ksT = { kind:P.kind, grade:P.grade, opts, start:P.start, excluded, off:P.off || [], order:P.order,
          units:(P.units || []).filter(id => KS_COURSE[P.kind].units.some(u => u.id === id)), ui:P.ui || 0, udone:P.udone || {}, total:P.total, ans, used:new Set(ans.map(r => r.e.key)),
          rec:ksRecordLL(P.kind === 'precise' ? {} : st, excluded), seen:k.seen, t0:P.t0 || Date.now(), lvups:P.lvups || {}, lvBlocked:0, mid:!!P.mid, prevTheta:P.prevTheta };
  ksNext();
}

/* ---------- 問題を選ぶ ---------- */
// 同じ漢字・同じ言葉を2回聞かない（読みで見た字を書かせると、答えを見せたことになる）
function ksWordOf(e){
  if(e.kind === 'hand') return String(e.it.target || '');
  if(e.cat === 'kanji_yomi'){ const m = /\[([^\]]+)\]/.exec(e.it.q); return m ? m[1] : ''; }
  return '';
}
function ksUnitPick(T, u, s, st){
  const ans = T.ans.filter(r => r.u === u.id);
  const words = new Set(T.ans.map(r => ksWordOf(r.e)).filter(Boolean));
  let pool = ksUnitPool(T, u).filter(e => !T.used.has(e.key));
  const nw = pool.filter(e => !words.has(ksWordOf(e))); if(nw.length) pool = nw;
  if(!pool.length) return null;
  if(!u.cats && !u.hand && u.ax === 'write'){     // 書く力：手書き3問に、送り仮名1問
    const want = ans.length % 4 === 3 ? pool.filter(e => e.kind !== 'hand') : pool.filter(e => e.kind === 'hand');
    if(want.length) pool = want;
  }
  const up = !ans.some(r => !r.ok);               // まだ一度もまちがえていない ＝ 上りの段階
  const first = s.prior - (T.kind === 'precise' ? KS_U_START : 1);
  let target;
  if(!ans.length) target = Math.max(s.lo, Math.min(s.hi, first));
  else if(up) target = ans[ans.length - 1].e.b + KS_U_STEP;
  else target = s.v - KS_U_AIM;
  // 難しさに段差のあるジャンルで、同じ段にとどまらないように：はじめの1問は必ず易しい側から。
  // 上りの段階は1問ごとに、そのあとは同じ結果が3問続いたら、（あれば）必ず上の段・下の段へ動く
  const l3 = ans.slice(-3), bs = l3.map(r => r.e.b);
  let step = null;
  if(!ans.length) step = e => e.b <= target + 0.2;
  else if(up) step = e => e.b > ans[ans.length - 1].e.b + 0.2;
  else if(l3.length === 3 && l3.every(r => r.ok)) step = e => e.b > Math.max(...bs) + 0.2;
  else if(l3.length === 3 && l3.every(r => !r.ok)) step = e => e.b < Math.min(...bs) - 0.2;
  if(step){ const q = pool.filter(step); if(q.length) pool = q; }
  const grp = e => e.cat + '/' + (e.kind === 'hand' ? 'h' : e.mg ? e.kind : ''), cnt = {};
  ans.forEach(r => { const g = grp(r.e); cnt[g] = (cnt[g] || 0) + 1; });
  const mn = Math.min(...[...new Set(pool.map(grp))].map(g => cnt[g] || 0));
  const lastA = ans.slice(-3).map(r => r.e.ans).filter(Boolean);
  const near = pool.map(e => ({ e, d:Math.abs(e.b - target) + Math.random() * 0.15
      + ((cnt[grp(e)] || 0) - mn) * (u.cats ? 0.25 : 0.5)                                       // 出し方・ジャンルがかたよらないように
      + (e.ans ? lastA.filter(x => x === e.ans).length * 0.4 : 0)                               // 品詞などで、同じ答えを続けない
      + (T.seen[e.key] || (st.q && st.q[e.key] && (st.q[e.key].k || 0) >= 3) ? 1.2 : 0) }))     // 前に見た問題・覚えている問題は後回し（ver16.07で0.6→1.2。難しさが大きくずれない限り、初めて見る問題を出す）
    .sort((a, b) => a.d - b.d).slice(0, 6).filter((x, i, l) => x.d <= l[0].d + 0.3);
  return near[Math.floor(Math.random() * near.length)].e;
}
function ksLapN(T){ return T.ans.filter(r => !r.u).length; }
function ksExpectTotal(T){
  const n = T.units.reduce((s, id, i) => { const u = ksUnitSpec(T, id), a = T.ans.filter(r => r.u === id).length; return s + (i < T.ui ? a : Math.max(a + 1, ksUnitExp(u))); }, 0);
  return n + T.order.length;
}
function ksPick(ax){
  const T = ksT;
  const st = loadStats();
  let pool = ksAxisPool(ax, T.excluded, T.kind).filter(e => !T.used.has(e.key));
  if(!pool.length) return null;
  // しっかり診断の「書く力」：手書きと送り仮名を交互に
  if(ax === 'write'){
    const nHand = T.ans.filter(r => r.e.kind === 'hand').length, nW = T.ans.filter(r => r.e.ax === 'write').length;
    const hand = pool.filter(e => e.kind === 'hand'), other = pool.filter(e => e.kind !== 'hand');
    if(hand.length && other.length) pool = (nHand <= nW - nHand) ? hand : other;
  }
  // ミニゲーム形式の問題を、1つの力で KS_MG_WANT 問まで（その力の2問目から）。古典では、読む順と返り点を1問ずつ
  const axAns = T.ans.filter(r => r.e.ax === ax);
  const mgPool = pool.filter(e => e.mg);
  const mgUsed = axAns.filter(r => r.e.mg);
  if(mgPool.length && mgUsed.length < (KS_MG_WANT[T.kind] || 1) && axAns.length >= 1){
    pool = mgPool;
    const kinds = mgUsed.map(r => r.e.kind), freshK = pool.filter(e => !kinds.includes(e.kind));
    if(freshK.length) pool = freshK;
  }else if(mgPool.length && mgUsed.length >= (KS_MG_WANT[T.kind] || 1)){
    const rest = pool.filter(e => !e.mg); if(rest.length) pool = rest;
  }
  // 同じ力の中で、まだ出していないジャンルを先に（漢文の4択は最後）
  const usedCats = axAns.map(r => r.e.cat);
  let fresh = pool.filter(e => !usedCats.includes(e.cat));
  const notLast = fresh.filter(e => !KS_CAT_LAST.includes(e.cat));
  if(notLast.length) fresh = notLast;
  if(fresh.length) pool = fresh;
  // 前回の診断で出した問題・ふだん3回続けて正解している問題は、なるべく避ける
  const avoid = e => T.seen[e.key] || (st.q && st.q[e.key] && (st.q[e.key].k || 0) >= 3);
  const notSeen = pool.filter(e => !avoid(e));
  if(notSeen.length >= 6) pool = notSeen;
  // 同じ診断の中で、同じ言葉（漢字の読み・書きの語）を別の問題でくり返さない
  { const words = new Set(T.ans.map(r => ksWordOf(r.e)).filter(Boolean)); const nw = pool.filter(e => !words.has(ksWordOf(e))); if(nw.length) pool = nw; }
  // いまの見立てにいちばん近い難しさ（正解の確率がほぼ半分）。はじめの1周は少しばらす
  const est = ksEstimate(T);
  let target = est.axes[ax].v != null ? est.axes[ax].v : est.theta;
  if(axAns.length === 0) target += (Math.random() - 0.5);
  const near = pool.map(e => ({ e, d:Math.abs(e.b - target) + Math.random() * 0.15 })).sort((a, b) => a.d - b.d).slice(0, 6);
  return near[Math.floor(Math.random() * near.length)].e;
}

/* ---------- 出題 ---------- */
function ksNext(){
  const T = ksT;
  if(!T) return;
  const n = T.ans.length;
  let e = null, unit = null, us = null;
  if(T.ui < T.units.length){                      // 見きわめ：推定が定まるまで、同じジャンルを続ける
    unit = ksUnitSpec(T, T.units[T.ui]);
    us = ksUnitState(T, unit);
    if(!us.done) e = ksUnitPick(T, unit, us, loadStats());
    if(!e){
      T.udone[unit.id] = { v:us.v, sd:us.sd, n:us.n, ok:us.ok, edge:us.edge, fixed:us.fixed, lo:us.lo, hi:us.hi };
      T.ui++; ksSaveProgress();
      if(T.kind === 'precise' && T.ui < T.units.length) ksUnitReport(unit); else ksNext();
      return;
    }
  }else{
    const ln = ksLapN(T);
    if(T.kind === 'full' && !T.mid && ln >= Math.floor(T.order.length / 2) && ln < T.order.length){ ksMidReport(); return; }
    if(ln >= T.order.length){ ksFinish(); return; }
    e = ksPick(T.order[ln]);
    if(!e){ T.order.splice(ln, 1); ksNext(); return; }
  }
  T.total = ksExpectTotal(T);
  T.cur = e; T.curU = unit ? unit.id : undefined; T.shownAt = Date.now();
  T.used.add(e.key);
  const A = KS_AX[e.ax];
  const C = KS_COURSE[T.kind];
  const gems = KS_AXES.map(a => {
    const need = T.order.filter(x => x === a.k).length;
    const got = T.ans.filter(r => r.e.ax === a.k).length;
    const ids = T.units.filter(id => ksUnitSpec(T, id).ax === a.k);
    const p = ids.length ? ids.reduce((s, id) => s + (T.udone[id] ? 1 : unit && unit.id === id ? us.prog : 0), 0) / ids.length : need ? got / need : 0;
    return `<span class="ks-pgem${a.k === e.ax ? ' cur' : ''}${T.off.includes(a.k) ? ' off' : ''}" style="--c:${a.c};--p:${Math.round(p * 100)}%" title="${ksE(a.nm)}"><i></i></span>`;
  }).join('');
  const catName = e.kind === 'hand' ? '書き取り（手書き）' : e.mg ? e.mg : ksCatLabel(e.cat);
  screen.innerHTML = `
    <div class="ks-bar"><span>${C.icon} ${C.name}　${T.kind === 'precise' ? `ジャンル <b>${T.ui + 1}</b>／${T.units.length}　${us.n + 1}問目` : `<b>${n + 1}</b>問目${T.ui < T.units.length ? `（全部で約${T.total}問）` : `／${T.total}`}`}</span><button class="ks-quit" onclick="ksQuit()">中断</button></div>
    <div class="ks-prog"><i style="width:${n / T.total * 100}%"></i></div>
    <div class="ks-pgems">${gems}</div>
    ${unit ? `<div class="ks-meter"><span>見きわめ</span><div><i style="width:${Math.round(us.prog * 100)}%;background:${A.c}"></i></div><span>${ksE(unit.nm || A.nm)}</span></div>` : ''}
    <div class="card ks-qcard" id="ksQ">
      <div class="q-category"><span style="color:${A.c};font-weight:bold">${A.ic} ${ksE(A.nm)}</span><span class="note">　${ksE(catName)}</span></div>
      <div id="ksBody"></div>
    </div>
    <div class="btn-row ks-nav">${ksFine() && e.kind !== 'hand' ? '<span class="ks-keyguide">⌨️ 数字キーで選んでEnter／何も選ばずにEnterで「わからない」</span>' : ''}<button class="btn secondary" id="ksDkBtn" onclick="ksDontKnow()">わからない</button></div>`;
  const body = document.getElementById('ksBody');
  const it = e.it;
  if(e.kind === 'hand'){
    if(typeof kkInjectCss === 'function') kkInjectCss();
    kdUse('2');   // 手書きの問題は、2級までのすべての字で組み立てた漢検対策の問題から（答えたあと、元の級にもどす）
    const q = kkMakeQ(e.kkId);
    kkMountQuestion(q, { mode:'mock', onAnswer:res => ksAnswered(!!res.correct && !res.hint, res.given || '（手書き）') }, body);
    const h = body.querySelector('.kk-secname'); if(h) h.textContent = '書き取り';
  }else if(e.kind === 'input'){
    if(typeof clearChoiceKeys === 'function') clearChoiceKeys();
    body.innerHTML = `${subInstructionHtml(e.cat, it)}${kanbunBoxHtml(it.kb)}
      <div class="q-text">${typeof questionTextHtml === 'function' ? questionTextHtml(it) : markQuestionHtml(it.q)}</div>
      <div class="ans-row"><input type="text" id="ksIn" class="ans-input" placeholder="${ksE(it.ansPlaceholder || 'ひらがなで入力')}" autocomplete="off" autocapitalize="off"
        onkeydown="if(event.key==='Enter'&&!event.isComposing){event.preventDefault();ksSubmitInput();}">
      <button class="btn inline" onclick="ksSubmitInput()">決定</button></div>`;
    setTimeout(() => { const el = document.getElementById('ksIn'); if(el) try{ el.focus(); }catch(x){} }, 30);
  }else if(e.kind === 'pos10' || e.kind === 'keigo3'){
    ksRenderLabels(e, body);
  }else if(e.kind === 'bunsetsu'){
    T.cuts = new Set(); ksRenderBunsetsu();
  }else if(e.kind === 'yj'){
    T.taps = []; ksRenderYj();
  }else if(e.kind === 'kt'){
    T.kmarks = e.it.p.chars.map(() => ''); T.kpick = null; ksRenderKt();
  }else{
    T.order2 = ksShuffle(it.c.map((_, i) => i));
    body.innerHTML = `${subInstructionHtml(e.cat, it)}${kanbunBoxHtml(it.kb)}
      <div class="q-text">${typeof questionTextHtml === 'function' ? questionTextHtml(it) : markQuestionHtml(it.q)}</div>
      <div class="choices${typeof choicesClass === 'function' ? choicesClass(it) : ''}">
        ${T.order2.map((oi, pos) => `<button class="choice" onclick="ksChoose(${oi})"><span class="choice-num">${pos + 1}</span>${typeof choiceLabelHtml === 'function' ? choiceLabelHtml(it, oi) : ksE(it.c[oi])}</button>`).join('')}
      </div>`;
    if(typeof setupChoiceKeys === 'function') setupChoiceKeys(pos => ksChoose(T.order2[pos]), it.c.length);
  }
  window.scrollTo(0, 0);
}
/* ---------- ミニゲーム形式などの問題 ---------- */
const KS_PUNCT = /[、。，．！？!?」』）)]/;
// 【　】や［　］の部分に印をつける
function ksMarkBr(s){ return ksE(s).replace(/【([^】]*)】|\[([^\]]*)\]/g, (m, a, b) => `<mark class="tech-mark">${a != null ? a : b}</mark>`); }
// 品詞（10品詞）・敬語の種類（3つ）：決まったボタンから選ぶ
function ksLabelsOf(e){ return e.kind === 'pos10' ? KS_POS10 : KS_KEIGO3.map(x => x[1]); }
function ksRenderLabels(e, body){
  const it = e.it, L = ksLabelsOf(e);
  let head;
  if(e.mg === '品詞でGO!') head = `<div class="ks-inst">【　】の言葉の品詞は、どれ？</div><div class="q-text">${ksMarkBr(it.q)}</div>`;
  else if(e.mg === '炎狼ラン') head = `<div class="ks-inst">${/\[/.test(it.q) ? '［　］の言葉は' : 'この言葉は'}、尊敬語・謙譲語・丁寧語のどれ？</div>${it.pre ? `<div class="note">${ksE(it.pre)}</div>` : ''}<div class="q-text">${ksMarkBr(it.q)}</div>`;
  else head = `${subInstructionHtml(e.cat, it)}${kanbunBoxHtml(it.kb)}<div class="q-text">${typeof questionTextHtml === 'function' ? questionTextHtml(it) : markQuestionHtml(it.q)}</div>`;
  body.innerHTML = `${head}<div class="choices ks-labels ${e.kind}">${L.map((x, i) => `<button class="choice" onclick="ksChooseLabel(${i})"><span class="choice-num">${i < 9 ? i + 1 : 0}</span>${ksE(x)}</button>`).join('')}</div>`;
  if(typeof setupChoiceKeys === 'function') setupChoiceKeys(pos => ksChooseLabel(pos), L.length);
}
function ksChooseLabel(i){
  const T = ksT; if(!T || !T.cur || T.busy || (T.cur.kind !== 'pos10' && T.cur.kind !== 'keigo3')) return;
  const v = ksLabelsOf(T.cur)[i]; if(v == null) return;
  ksAnswered(v === T.cur.ans, v);
}
// 文節に区切る（文節だるま落とし）：字と字の間をタップ
function ksRenderBunsetsu(){
  const T = ksT, e = T.cur, chars = [...e.it.q];
  const body = document.getElementById('ksBody'); if(!body) return;
  body.innerHTML = `<div class="ks-inst">文節に区切ろう。区切るところ（字と字の間）をタップしてね。</div>
    <div class="ks-bs ks-vt">${chars.map((ch, i) => {
      // 「、」「。」などの前には区切りを置かない（前の字といっしょに折り返す）
      const punctNext = i < chars.length - 1 && KS_PUNCT.test(chars[i + 1]);
      const gap = i < chars.length - 1 && !punctNext ? `<button class="ks-bs-gap${T.cuts.has(i) ? ' on' : ''}" onclick="ksBsTap(${i})" aria-label="ここで区切る"><i></i></button>` : '';
      return (KS_PUNCT.test(ch) ? '' : '<span class="ks-bs-u">') + `<span class="ks-bs-ch">${ksE(ch)}</span>` + (punctNext ? '' : '</span>') + gap;
    }).join('')}</div>
    <div class="btn-row"><button class="btn" onclick="ksSubmitBunsetsu()">決定</button></div>`;
}
function ksBsTap(i){ const T = ksT; if(!T || !T.cur || T.busy) return; T.cuts.has(i) ? T.cuts.delete(i) : T.cuts.add(i); ksRenderBunsetsu(); }
function ksSubmitBunsetsu(){
  const T = ksT; if(!T || !T.cur || T.busy || T.cur.kind !== 'bunsetsu') return;
  if(!T.cuts.size){ ksDontKnow(); return; }
  const parts = T.cur.it.parts, right = new Set(); let n = 0;
  parts.slice(0, -1).forEach(x => { n += [...x].length; right.add(n - 1); });
  const ok = right.size === T.cuts.size && [...T.cuts].every(i => right.has(i));
  const chars = [...T.cur.it.q];
  ksAnswered(ok, chars.map((ch, i) => ch + (T.cuts.has(i) ? '／' : '')).join(''));
}
// 漢文の字を縦に並べる（返り点は左下、送り仮名は右下）。mode：'yj' 返り点つき・字をタップ ／ 'kt' 返り点の枠をタップ ／ 'show' 見るだけ
function ksKbHtml(p, mode, T){
  const num = {}; if(mode === 'yj') (T.taps || []).forEach((ci, j) => num[ci] = j + 1);
  return `<div class="ks-kb">${p.chars.map((c, i) => {
    const mk = mode === 'kt' ? T.kmarks[i] : (c.mark || '');
    const markHtml = mode === 'kt'
      ? `<button class="ks-kslot${mk ? ' on' : ''}" onclick="ksKtSlot(${i})" aria-label="返り点の枠">${mk ? ktMarkInner(mk) : ''}</button>`
      : (mk ? `<span class="ks-kmark">${ktMarkInner(mk)}</span>` : '');
    const inner = `<span class="ks-kch">${ksE(c.ch)}</span>${c.okuri ? `<span class="ks-kok">${ksE(c.okuri)}</span>` : ''}${markHtml}${num[i] ? `<span class="ks-knum">${num[i]}</span>` : ''}`;
    return mode === 'yj' ? `<button class="ks-kc tap${num[i] ? ' on' : ''}" onclick="ksYjTap(${i})">${inner}</button>` : `<div class="ks-kc">${inner}</div>`;
  }).join('')}</div>`;
}
function ksRenderYj(){
  const T = ksT, p = T.cur.it.p;
  const body = document.getElementById('ksBody'); if(!body) return;
  body.innerHTML = `<div class="ks-inst">返り点と送り仮名にしたがって、読む順に字をタップしよう。</div>
    ${ksKbHtml(p, 'yj', T)}
    <div class="btn-row"><button class="btn secondary" onclick="ksYjUndo()">1つもどす</button><button class="btn" onclick="ksSubmitYj()">決定</button></div>`;
}
function ksYjTap(i){ const T = ksT; if(!T || !T.cur || T.busy) return; if(T.taps.includes(i)) return; T.taps.push(i); ksRenderYj(); }
function ksYjUndo(){ const T = ksT; if(!T || !T.cur || T.busy) return; T.taps.pop(); ksRenderYj(); }
function ksSubmitYj(){
  const T = ksT; if(!T || !T.cur || T.busy || T.cur.kind !== 'yj') return;
  if(!T.taps.length){ ksDontKnow(); return; }
  const p = T.cur.it.p;
  const ok = T.taps.length === p.order.length && T.taps.every((ci, j) => ci === p.order[j]);
  ksAnswered(ok, T.taps.map(ci => p.chars[ci].ch).join('→'));
}
function ksKtPalette(p){
  const base = (typeof KT_BASELINE_MARKS !== 'undefined' ? KT_BASELINE_MARKS : ['レ', '一', '二']).concat(p.extra || []);
  const pal = []; base.forEach(m => { if(!pal.includes(m)) pal.push(m); });
  if(!pal.includes('一レ')) pal.push('一レ');                       // 答えのヒントにならないよう、「一レ」はいつも出す
  if(pal.includes('上') && !pal.includes('上レ')) pal.push('上レ');
  return pal;
}
function ksRenderKt(){
  const T = ksT, p = T.cur.it.p;
  const body = document.getElementById('ksBody'); if(!body) return;
  const kd = typeof ktRuby === 'function' ? ktRuby(p.kudashi) : ksE(p.kudashi);
  body.innerHTML = `<div class="ks-inst">書き下し文のとおりに読めるように、返り点をつけよう。<br><span class="note">記号をえらんでから、字の左下の枠をタップ（もう一度タップで消える）</span></div>
    <div class="ks-kd">書き下し文：<b>${kd}</b></div>
    <div class="ks-ktwrap">${ksKbHtml(p, 'kt', T)}
      <div class="ks-kpal">${ksKtPalette(p).map(m => `<button class="ks-kchip${T.kpick === m ? ' on' : ''}" onclick="ksKtPick('${m}')">${ktMarkInner(m)}</button>`).join('')}</div></div>
    <div class="btn-row"><button class="btn" onclick="ksSubmitKt()">決定</button></div>`;
}
function ksKtPick(m){ const T = ksT; if(!T || !T.cur || T.busy) return; T.kpick = T.kpick === m ? null : m; ksRenderKt(); }
function ksKtSlot(i){
  const T = ksT; if(!T || !T.cur || T.busy) return;
  if(T.kmarks[i] && (!T.kpick || T.kmarks[i] === T.kpick)) T.kmarks[i] = '';
  else if(T.kpick) T.kmarks[i] = T.kpick;
  ksRenderKt();
}
function ksSubmitKt(){
  const T = ksT; if(!T || !T.cur || T.busy || T.cur.kind !== 'kt') return;
  if(!T.kmarks.some(Boolean)){ ksDontKnow(); return; }
  const p = T.cur.it.p;
  const ok = p.chars.every((c, i) => (c.mark || '') === (T.kmarks[i] || ''));
  ksAnswered(ok, p.chars.map((c, i) => c.ch + (T.kmarks[i] ? '〔' + T.kmarks[i] + '〕' : '')).join(''));
}
function ksChoose(oi){
  const T = ksT; if(!T || !T.cur || T.cur.kind !== 'choice' || T.busy) return;
  ksAnswered(oi === T.cur.it.a, T.cur.it.c[oi]);
}
function ksSubmitInput(){
  const T = ksT; if(!T || !T.cur || T.busy) return;
  const el = document.getElementById('ksIn'); if(!el) return;
  const raw = el.value, v = normalizeAns(raw);
  if(!v){ ksDontKnow(); return; }
  ksAnswered(T.cur.it.ans.map(normalizeAns).includes(v), raw);
}
function ksDontKnow(){
  const T = ksT; if(!T || !T.cur || T.busy) return;
  if(T.cur.kind === 'hand'){ if(typeof kkFinish === 'function' && kkQ && !kkQ.answered) kkFinish({ correct:false, given:'わからない' }); return; }
  ksAnswered(false, 'わからない', true);
}
function ksAnswered(ok, given, dk){
  const T = ksT; if(!T || !T.cur || T.busy) return;
  T.busy = true;
  if(typeof clearChoiceKeys === 'function') clearChoiceKeys();
  const e = T.cur;
  T.ans.push({ e, ok, given:String(given == null ? '' : given), dk:!!dk, u:T.curU });
  // 正解した分だけ、その問題のジャンルのレベルを上げる（当てずっぽう対策：10問以上答えて正答率30％未満のあいだは上げない）
  if(ok){
    const nOk = T.ans.filter(r => r.ok).length;
    if(T.ans.length >= 10 && nOk / T.ans.length < 0.3) T.lvBlocked++;
    else ksLevelUp(e.cat, T);
  }
  // 前回の診断で出した問題として覚えておく（多くなりすぎないように、2000件まで）
  const st = loadStats(), k = ksStore(st);
  k.seen[e.key] = ksToday();
  const keys = Object.keys(k.seen); if(keys.length > 2000) keys.sort((a, b) => k.seen[a] < k.seen[b] ? -1 : 1).slice(0, keys.length - 2000).forEach(x => delete k.seen[x]);
  if(KS_COURSE[T.kind].prog) k[KS_COURSE[T.kind].prog] = ksProgressOf(T);
  saveStats(st);
  T.seen = k.seen;
  if(e.kind === 'hand') ksRestoreKK((loadStats().kankenLv) || '3');
  // 結晶がキラッと光ってから次へ
  const g = document.querySelector('.ks-pgem.cur'); if(g){ g.classList.add('flash'); if(!T.curU) g.style.setProperty('--p', Math.min(100, (T.ans.filter(r => r.e.ax === e.ax).length / T.order.filter(x => x === e.ax).length) * 100) + '%'); }
  document.querySelectorAll('#ksQ .choice, #ksQ .ks-bs-gap, #ksQ .ks-kc.tap, #ksQ .ks-kslot, #ksQ .ks-kchip, #ksQ .btn').forEach(b => b.disabled = true);
  setTimeout(() => { T.busy = false; T.cur = null; ksNext(); }, e.kind === 'hand' ? 350 : 260);
}
function ksLevelUp(cat, T){
  if(!cat) return;
  const st = loadStats();
  let r = null;
  if(typeof kkLevelUp === 'function') r = kkLevelUp(st, cat);
  else if(st.lv && typeof st.lv[cat] === 'number' && st.lv[cat] < MAX_CAT_LV && !(typeof isManualUnlock === 'function' && isManualUnlock(st, cat))){
    st.lv[cat]++; st.totalLevelUps = (st.totalLevelUps || 0) + 1;
    if(st.totalLevelUps % 10 === 0) st.bossTickets = (st.bossTickets || 0) + 1;
    r = { ok:true, cat, lv:st.lv[cat] };
  }
  if(r && r.ok){ T.lvups[cat] = (T.lvups[cat] || 0) + 1; saveStats(st); }
}
function ksQuit(){
  const T = ksT; if(!T) return;
  const msg = KS_COURSE[T.kind].prog ? '診断を中断しますか？（ここまでの答えは残り、あとで続きから受けられます）' : '診断を中断しますか？（お手軽診断は記録が残りません。上がったジャンルのレベルはそのままです）';
  if(!confirm(msg)) return;
  ksSaveProgress();
  if(T.cur && T.cur.kind === 'hand') ksRestoreKK((loadStats().kankenLv) || '3');
  ksT = null;
  ksShowStart();
}

/* ---------- 正確診断：1つのジャンルを見きわめたら、そのレベルを見せて次へ ---------- */
function ksUnitLevelText(x){ return ksE(ksGradeText(x.edge === 'hi' ? x.hi : x.edge === 'lo' ? x.lo : x.v).replace(/くらい$/, '')) + (x.edge === 'hi' ? ' 以上' : x.edge === 'lo' ? ' 以下' : 'くらい'); }
function ksUnitReport(u){
  const T = ksT, x = T.udone[u.id], A = KS_AX[u.ax], nx = ksUnitSpec(T, T.units[T.ui]);
  T.cur = null;
  screen.innerHTML = `
    <div class="ks-bar"><span>🎯 正確診断　<b>${T.ui}</b>／${T.units.length}ジャンル</span></div>
    <div class="card ks-mid" style="text-align:center">
      <div class="note">${A.ic} ${ksE(A.nm)}</div>
      <h3 style="margin:4px 0">${ksE(u.nm)}：見きわめ完了！</h3>
      <div class="ks-ulv" style="color:${A.c}">${ksUnitLevelText(x)}</div>
      <div class="note">${x.n}問で判定　確かさ <span class="ks-stars">${ksStars(x.sd)}</span></div>
      <p>次のジャンル：<b>${KS_AX[nx.ax].ic} ${ksE(nx.nm)}</b>（また簡単な問題から始まります）</p>
      <div class="btn-row"><button class="btn" id="ksUGo" onclick="ksNext()">▶ 次のジャンルへ</button><button class="btn secondary" onclick="ksQuit()">ここで休む（続きはあとで）</button></div>
      <div class="btn-row"><button class="btn secondary" onclick="ksFinishEarly()">ここまでのジャンルだけで結果を見る</button></div>
    </div>`;
  if(ksFine()) setTimeout(() => { const b = document.getElementById('ksUGo'); if(b) b.focus(); }, 30);
  window.scrollTo(0, 0);
}
function ksFinishEarly(){
  const T = ksT; if(!T || T.kind !== 'precise' || !T.ui) return;
  if(!confirm('ここまでのジャンルだけで結果を出しますか？（残りのジャンルの続きはなくなります）')) return;
  T.units = T.units.slice(0, T.ui); ksFinish();
}

/* ---------- 中間発表（しっかり診断の半分） ---------- */
function ksMidReport(){
  const T = ksT; T.mid = true; ksSaveProgress();
  const est = ksEstimate(T);
  const r = { axes:est.axes, grade:T.grade };
  screen.innerHTML = `
    <div class="card ks-mid">
      <h3 style="margin-top:0">🔮 中間発表（${T.ans.length}／${T.total}問）</h3>
      <p>ここまでの答えから見た、いまの「ことのはステータス」です。後半で、もっと確かになります！</p>
      <div class="ks-radar-wrap"><svg class="ks-radar" viewBox="-210 -175 420 350">${ksRadarInner(r, null, 120, true, ksGradeV(T.grade))}</svg></div>
      <div class="btn-row"><button class="btn" id="ksMidGo" onclick="ksNext()">▶ 後半へ進む</button><button class="btn secondary" onclick="ksQuit()">ここで休む（続きはあとで）</button></div>
    </div>`;
  if(ksFine()) setTimeout(() => { const b = document.getElementById('ksMidGo'); if(b) b.focus(); }, 30);
  window.scrollTo(0, 0);
}

/* ---------- 結果 ---------- */
// 正確診断で一部の力だけを測った結果（国語知識力・タイプは、8つの力がそろわないので出さない）
function ksIsPartial(res){ return !!res.partial; }
// 比べる相手：測った力がちがう結果どうしを比べない
function ksPrevOf(R, idx){
  const r = R[idx], has = (x, k) => x.axes[k] && x.axes[k].v != null;
  for(let i = idx - 1; i >= 0; i--) if(KS_AXES.every(a => !has(r, a.k) || has(R[i], a.k)) && (ksIsPartial(r) || !ksIsPartial(R[i]))) return R[i];
  return null;
}
function ksTypeOf(res){
  if(ksIsPartial(res)) return { id:'none', nm:'はかり中', desc:'8つの力をぜんぶ測ると、あなたのタイプがわかります。' };
  const ax = KS_AXES.filter(a => res.axes[a.k] && res.axes[a.k].v != null);
  if(!ax.length) return { id:'none', nm:'はかり中', desc:'' };
  if(ax.length === KS_AXES.length && ax.every(a => res.axes[a.k].v >= 1)) return { id:KS_TYPE_KENJA[0], nm:KS_TYPE_KENJA[1], desc:KS_TYPE_KENJA[2] };
  const vals = ax.map(a => res.axes[a.k].v);
  const top = ax.slice().sort((a, b) => res.axes[b.k].v - res.axes[a.k].v)[0];
  const spread = Math.max(...vals) - Math.min(...vals);
  const t = KS_TYPES[top.k][spread >= 1.2 ? 0 : 1];
  return { id:t[0], nm:t[1], desc:t[2], top:top.k };
}
function ksFinish(){
  const T = ksT; if(!T) return;
  const est = ksEstimate(T);
  const cats = {};
  T.ans.forEach(r => { const c = cats[r.e.cat] = cats[r.e.cat] || [0, 0]; c[1]++; if(r.ok) c[0]++; });
  const res = { date:Date.now(), kind:T.kind, grade:T.grade, opts:T.opts, theta:est.theta, se:est.se, power:ksPower(est.theta), axes:est.axes, cats, lvups:T.lvups, n:T.ans.length };
  if(T.kind === 'precise'){ res.units = T.udone; res.partial = KS_AXES.some(a => !T.off.includes(a.k) && est.axes[a.k].v == null); }
  res.type = ksTypeOf(res).id;
  const st = loadStats(), k = ksStore(st);
  const isNewType = res.type !== 'none' && !k.types.includes(res.type);
  if(isNewType) k.types.push(res.type);
  k.results.push(res);
  if(k.results.length > 30) k.results = k.results.slice(-30);
  k.lastQs = T.ans.map(r => ({ key:r.e.key, ok:r.ok, given:r.given, dk:r.dk }));
  if(KS_COURSE[T.kind].prog) k[KS_COURSE[T.kind].prog] = null;
  saveStats(st);
  ksT = null;
  ksShowScan(() => ksShowResult(k.results.length - 1, { fresh:true, newType:isNewType }));
}
function ksShowScan(then){
  ksInjectCss();
  screen.innerHTML = `
    <div class="card ks-scan" onclick="this.dataset.skip=1">
      <div class="ks-orbit">${KS_AXES.map((a, i) => { const t = i / 8 * Math.PI * 2; return `<span class="ks-gem" style="--c:${a.c};transform:translate(${(Math.cos(t) * 90).toFixed(1)}px,${(Math.sin(t) * 90).toFixed(1)}px) rotate(45deg)"></span>`; }).join('')}</div>
      <p>ことのはが、あなたの力を読み取っています…</p>
      <p class="note" style="color:#aab">8つの力の結晶を、ならべています</p>
    </div>`;
  window.scrollTo(0, 0);
  const el = screen.querySelector('.ks-scan');
  let done = false; const go = () => { if(done) return; done = true; then(); };
  el.addEventListener('click', go);
  setTimeout(go, 2200);
}
function ksPoint(i, r){ const t = -Math.PI / 2 + i / 8 * Math.PI * 2; return [Math.cos(t) * r, Math.sin(t) * r]; }
function ksROf(v, R){ return Math.max(0.04, (v - KS_MIN) / (KS_MAX - KS_MIN)) * R; }
function ksPoly(vals, R){ return vals.map((v, i) => ksPoint(i, ksROf(v, R)).map(n => n.toFixed(1)).join(',')).join(' '); }
function ksRadarInner(res, prev, R, labels, myG){
  const val = a => (res.axes[a.k] && res.axes[a.k].v != null) ? res.axes[a.k].v : KS_MIN;
  let s = `<defs><radialGradient id="ksGradNow"><stop offset="0" stop-color="#f7d794" stop-opacity=".85"/><stop offset="1" stop-color="#a55eea" stop-opacity=".55"/></radialGradient></defs>`;
  const myRing = KS_LVL.reduce((b, x) => Math.abs(x - myG) < Math.abs(b - myG) ? x : b, KS_LVL[0]);
  KS_LVL.slice().reverse().forEach((lv, j) => { s += `<polygon points="${ksPoly(KS_AXES.map(() => lv), R)}" fill="${j % 2 ? '#faf6ee' : '#fff'}" stroke="#e3dac8" stroke-width="1"/>`; });
  s += `<polygon points="${ksPoly(KS_AXES.map(() => KS_MAX), R)}" fill="none" stroke="#e3dac8" stroke-dasharray="3 3"/>`;
  KS_AXES.forEach((a, i) => { const [x, y] = ksPoint(i, R); s += `<line x1="0" y1="0" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e3dac8"/>`; });
  if(labels) KS_LVL.forEach((lv, j) => { const [x, y] = ksPoint(0, ksROf(lv, R)); s += `<text x="${(x + 4).toFixed(1)}" y="${(y - 2).toFixed(1)}" font-size="9" fill="${lv === myRing ? '#b8860b' : '#a89f8e'}" font-weight="${lv === myRing ? 'bold' : 'normal'}">${KS_LVN[j]}</text>`; });
  if(prev) s += `<polygon points="${ksPoly(KS_AXES.map(a => (prev.axes[a.k] && prev.axes[a.k].v != null) ? prev.axes[a.k].v : KS_MIN), R)}" fill="none" stroke="#8a8a8a" stroke-width="1.5" stroke-dasharray="4 3"/>`;
  s += `<polygon class="ks-now" points="${ksPoly(KS_AXES.map(val), R)}" fill="url(#ksGradNow)" stroke="#6c3483" stroke-width="2.5" stroke-linejoin="round"/>`;
  s += `<polygon points="${ksPoly(KS_AXES.map(() => myRing), R)}" fill="none" stroke="#d4a017" stroke-width="2.2" stroke-dasharray="6 4"/>`;
  KS_AXES.forEach((a, i) => {
    const m = res.axes[a.k] && res.axes[a.k].v != null;
    const [x, y] = ksPoint(i, ksROf(val(a), R));
    if(m) s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${labels ? 5 : 3}" fill="${a.c}" stroke="#fff" stroke-width="1.5"/>`;
    if(labels){
      const [lx, ly] = ksPoint(i, R + 32);
      const up = m && prev && prev.axes[a.k] && prev.axes[a.k].v != null && res.axes[a.k].v - prev.axes[a.k].v >= 0.25;
      s += `<g class="ks-axlabel" onclick="ksJumpCard('${a.k}')"><text x="${lx.toFixed(1)}" y="${(ly - 5).toFixed(1)}" text-anchor="middle" font-size="18">${a.ic}</text>
        <text x="${lx.toFixed(1)}" y="${(ly + 11).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="bold" fill="${m ? '#333' : '#aaa'}">${ksE(a.nm)}${up ? ' ⬆' : ''}</text>
        <text x="${lx.toFixed(1)}" y="${(ly + 25).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="900" fill="${m ? a.c : '#aaa'}">${m ? ksRank(res.axes[a.k].v) : '未計測'}</text></g>`;
    }
  });
  return s;
}
function ksJumpCard(k){ const el = document.getElementById('ks-ac-' + k); if(el) el.scrollIntoView({ behavior:'smooth', block:'center' }); }
// 「伸びしろ」のとび先：その力の中で、いちばん正答の少なかったジャンル
function ksWeakCat(res, ax, qs){
  const A = KS_AX[ax];
  if(res.units){ const us = KS_UNITS.filter(u => u.ax === ax && res.units[u.id]).sort((a, b) => res.units[a.id].v - res.units[b.id].v); if(us.length) return ksUnitTrain(us[0]); }
  const B = ksBuildBank();
  const cnt = {};
  (qs || []).forEach(q => { const e = B.byKey[q.key]; if(e && e.ax === ax){ const c = e.kind === 'hand' ? '__hand' : e.cat; const x = cnt[c] = cnt[c] || [0, 0]; x[1]++; if(q.ok) x[0]++; } });
  const st = loadStats();
  const excluded = typeof notLearnedExcludedKeys === 'function' ? notLearnedExcludedKeys(st) : [];
  const cands = Object.keys(cnt).filter(c => c === '__hand' || !excluded.includes(c));
  if(cands.length){
    cands.sort((a, b) => (cnt[a][0] / cnt[a][1]) - (cnt[b][0] / cnt[b][1]) || cnt[b][1] - cnt[a][1]);
    return cands[0];
  }
  return A.cats.find(c => !excluded.includes(c) && CATS[c]) || null;
}
function ksUnitTrain(u){ return u.hand ? '__hand' : u.id === 'kanbun' ? 'kanbun_yj' : u.cats[0]; }
function ksCatLabel(c){ return c === '__hand' ? '書き取り（手書き）' : KS_CAT_LABEL[c] || ((typeof CATS !== 'undefined' && CATS[c] && CATS[c].name) || (typeof kkGenreName === 'function' ? kkGenreName(c) : c)); }
function ksGoTrain(c){
  if(c === '__hand'){ if(typeof startKanjiWriteStroke === 'function') startKanjiWriteStroke('exam'); return; }
  if(c === 'kanbun_kt' && typeof ktStart === 'function'){ ktStart(); return; }
  if(c === 'kanbun_yj' && typeof yjStart === 'function'){ yjStart(); return; }
  if(typeof startQuiz === 'function') startQuiz(c);
}
function ksComment(res, prev){
  const ax = KS_AXES.filter(a => res.axes[a.k] && res.axes[a.k].v != null);
  if(!ax.length) return 'また挑戦してね！';
  const sorted = ax.slice().sort((a, b) => res.axes[b.k].v - res.axes[a.k].v);
  const best = sorted[0], weak = sorted[sorted.length - 1];
  let first = '';
  if(prev){
    const gains = ax.filter(a => prev.axes[a.k] && prev.axes[a.k].v != null).map(a => ({ a, d:res.axes[a.k].v - prev.axes[a.k].v })).sort((x, y) => y.d - x.d);
    if(gains.length && gains[0].d >= 0.3) first = `${gains[0].a.nm.replace(/の力$|力$/, '')}の力が、前よりぐんと伸びたね！`;
  }
  if(!first) first = res.axes[best.k].v >= ksGradeV(res.grade) + 0.5 ? `${best.nm}は、学年のめやすを超えているよ！` : `${best.nm}が、いちばんの得意だね。`;
  const second = weak !== best ? `次は${weak.nm.replace(/の力$|力$/, '')}もいっしょにきたえよう。` : 'この調子で、いろいろなジャンルに挑戦しよう。';
  return first + ' ' + second;
}
function ksShowResult(idx, opt){
  ksInjectCss();
  opt = opt || {};
  const st = loadStats(), k = ksStore(st);
  const res = k.results[idx];
  if(!res){ ksShowStart(); return; }
  const prev = ksPrevOf(k.results, idx), part = ksIsPartial(res);
  const isLast = idx === k.results.length - 1;
  const qs = isLast ? k.lastQs : [];
  const myG = ksGradeV(res.grade);
  const type = ksTypeOf(res);
  const measured = KS_AXES.filter(a => res.axes[a.k] && res.axes[a.k].v != null);
  const sorted = measured.slice().sort((a, b) => res.axes[a.k].v - res.axes[b.k].v);
  const weak = sorted.slice(0, Math.min(2, Math.max(0, sorted.length - 1)));
  const best = sorted[sorted.length - 1];
  const gName = (KS_GRADES.find(x => x.g === res.grade) || {}).nm || '';
  const lvTxt = Object.keys(res.lvups || {}).map(c => `${ksE(ksCatLabel(c))} ＋${res.lvups[c]}`).join('、');
  const B = ksBuildBank();
  if(qs.some(q => q.key.indexOf('kk:') === 0)) ksHandBank();
  screen.innerHTML = `
    <div class="card ks-res-hero">
      ${Array.from({ length:14 }, (_, i) => `<i class="ks-spark" style="left:${(i * 53) % 100}%;top:${20 + (i * 37) % 70}%;animation-delay:${((i * 0.31) % 2.2).toFixed(2)}s"></i>`).join('')}
      <div class="ks-lbl">${part ? '🎯 正確診断（えらんだ力だけ）' : '国語知識力'}</div>
      ${part ? `<div class="ks-tname" style="margin:8px 0">${Object.keys(res.units || {}).length}ジャンルを見きわめました</div>` : `<div class="ks-power" id="ksPw">${opt.fresh ? 0 : res.power}</div>`}
      ${part ? '' : prev ? `<span class="ks-delta ${res.power >= prev.power ? '' : 'down'}">前回より ${res.power >= prev.power ? '＋' : '−'}${Math.abs(res.power - prev.power)} ${res.power >= prev.power ? '⬆' : '⬇'}</span>` : '<span class="ks-delta">はじめての診断</span>'}
      <div class="ks-type${opt.fresh && !part ? '' : ' show'}" id="ksType">
        ${part ? '' : `<div class="ks-hsub">あなたは…</div>
        <div class="ks-tname">『<span>${ksE(type.nm)}</span>』タイプ${opt.newType ? ' <em>NEW!</em>' : ''}</div>`}
        <div class="ks-hsub2">${ksE(type.desc)}</div>
      </div>
      <div class="ks-kotonoha"><div class="ks-face">🐲</div><div class="ks-bubble">${ksE(ksComment(res, prev))}</div></div>
    </div>

    <div class="card">
      <h3 class="ks-sec" style="margin-top:0">🔮 ことのはステータス</h3>
      <div class="ks-radar-wrap"><svg class="ks-radar" viewBox="-215 -180 430 360">${ksRadarInner(res, prev, 120, true, myG)}</svg></div>
      <div class="ks-legend"><span><i style="background:linear-gradient(90deg,#f7d794,#a55eea)"></i>今回</span>${prev ? '<span><i style="border:1.5px dashed #888;height:6px"></i>前回</span>' : ''}<span><i style="background:#d4a017;height:3px"></i>あなたの学年（${ksE(gName)}）のめやす</span></div>
      <p class="note" style="text-align:center">金色の線より外に出ている力は、学年のめやすを超えています。力の名前を押すと、くわしいカードへ。</p>
    </div>

    ${weak.length || best ? `<h3 class="ks-sec">🌱 いちばんの伸びしろ ／ ⭐ 得意</h3>
    <div class="ks-grow">${weak.map(a => { const c = ksWeakCat(res, a.k, qs); return `
      <div class="ks-gc"><div class="ks-h">伸びしろ</div><div class="ks-t">${a.ic} ${ksE(a.nm)}（${ksRank(res.axes[a.k].v)}）</div>
        <div>${c ? `とくに「<b>${ksE(ksCatLabel(c))}</b>」をきたえると、全体の力がぐっと上がります。` : 'いろいろな問題に挑戦して、力をのばそう。'}</div>
        ${c ? `<button class="btn ks-train" onclick="ksGoTrain('${c}')">⚔️ ${ksE(ksCatLabel(c))}を特訓する</button>` : ''}</div>`; }).join('')}</div>
    ${best ? `<div class="ks-gc best"><div class="ks-h">得意</div><div class="ks-t">${best.ic} ${ksE(best.nm)}（${ksRank(res.axes[best.k].v)}）　${ksE(ksGradeText(res.axes[best.k].v))}</div>
      <div>${res.axes[best.k].v >= myG + 0.5 ? '学年のめやすを大きく超えています。' : 'あなたの中で、いちばん強い力です。'}この力は、ほかの力を伸ばす土台になります。</div></div>` : ''}` : ''}

    ${res.units ? ksUnitTableHtml(res, myG) : ''}
    <h3 class="ks-sec">📋 8つの力のくわしい結果</h3>
    <div class="ks-abil">${KS_AXES.map(a => ksCardHtml(a, res, prev, myG, qs, B)).join('')}</div>

    ${lvTxt ? `<div class="card ks-lvbox">📈 正解した分、ジャンルのレベルが上がりました：${lvTxt}</div>` : ''}

    <div class="card" style="text-align:center">
      <button class="btn" onclick="ksPrintResult(${idx})">📄 PDFにする</button>
      ${qs.length ? `<button class="btn secondary" onclick="ksShowReview()">📝 答えた問題をふりかえる（${qs.length}問）</button>` : ''}
      ${k.results.length >= 2 ? '<button class="btn secondary" onclick="ksShowHistory()">📈 これまでの診断</button>' : ''}
      <button class="btn" onclick="ksShowStart()">診断のメニューへ</button>
      <p class="note">「PDFにする」は、印刷の画面で送り先を「PDFに保存」にしてください。<br>終了：${ksE(ksDateStr(res.date))}　${ksE(KS_COURSE[res.kind] ? KS_COURSE[res.kind].name : '')}（${res.n || 0}問）<br>
        ※ 学年は、今のところのめやすです。${res.kind === 'precise' ? 'この診断の答えだけで判定しています。' : 'ふだんのドリルの記録も、少しだけ判定に入っています。'}</p>
    </div>
    <div class="btn-row"><button class="btn secondary" onclick="showHome()">ホームへ</button></div>`;
  window.scrollTo(0, 0);
  // 演出：数がかけ上がる → タイプ発表 → カードが順に出て、ものさしがのびる → レーダーの面が広がる
  const pw = document.getElementById('ksPw');
  if(opt.fresh && pw){
    const t0 = performance.now();
    const step = t => { const kx = Math.min(1, (t - t0) / 1400); pw.textContent = Math.round(res.power * (1 - Math.pow(1 - kx, 3))); if(kx < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    setTimeout(() => { const el = document.getElementById('ksType'); if(el) el.classList.add('show'); }, 1500);
  }
  document.querySelectorAll('.ks-ac').forEach((c, i) => setTimeout(() => {
    c.classList.add('show');
    const f = c.querySelector('.ks-fill'), m = c.querySelector('.ks-me');
    if(f) f.style.width = f.dataset.w + '%';
    if(m) m.style.left = m.dataset.l + '%';
  }, (opt.fresh ? 600 : 50) + i * (opt.fresh ? 120 : 30)));
  const now = document.querySelector('.ks-radar .ks-now');
  if(now && now.animate && opt.fresh) now.animate([{ transform:'scale(0)', opacity:0 }, { transform:'scale(1)', opacity:1 }], { duration:1100, easing:'cubic-bezier(.2,1.3,.4,1)' });
}
// 正確診断：ジャンルごとのレベルの表（幅 ＝ 約8割の確かさで、この中に入る）
function ksUnitTableHtml(res, myG){
  const band = x => { const a = Math.max(KS_MIN - 1, x.v - 1.28 * x.sd), b = Math.min(KS_MAX + 1, x.v + 1.28 * x.sd); const s = ksGradeShort(a), t = ksGradeShort(b); return [a, b, s === t ? s : s + '〜' + t]; };
  return `<h3 class="ks-sec">🎯 ジャンルごとの見きわめ</h3>
    <div class="card ks-ut">${KS_AXES.map(a => { const us = KS_UNITS.filter(u => u.ax === a.k && res.units[u.id]); return us.length ? `
      <div class="ks-uth" style="color:${a.c}">${a.ic} ${ksE(a.nm)}</div>${us.map(u => { const x = res.units[u.id], b = band(x); return `
      <div class="ks-ur" style="--c:${a.c}"><div class="ks-ur1"><b>${ksE(u.nm)}</b><span class="ks-uv">${ksUnitLevelText(x)}</span></div>
        <div class="ks-ubar"><i class="bd" style="left:${ksPos(b[0])}%;width:${Math.max(2, ksPos(b[1]) - ksPos(b[0]))}%"></i><i class="my" style="left:${ksPos(myG)}%"></i><i class="pt" style="left:${ksPos(x.v)}%"></i></div>
        <div class="ks-ur2"><span class="note">${x.edge ? 'このジャンルの問題で測れる範囲の' + (x.edge === 'hi' ? '上' : '下') + 'です' : '幅：' + b[2]}　${x.ok}／${x.n}問正解${!x.edge && !x.fixed ? '　（問題数の上限で終えたので、少しあいまいです）' : ''}</span><button class="ks-ubtn" onclick="ksGoTrain('${ksUnitTrain(u)}')">特訓</button></div></div>`; }).join('')}` : ''; }).join('')}
      <p class="note">● が今のレベル、色の帯は「約8割の確かさで、この中に入る」幅、金の線は自分の学年のめやす。正解の数は、力に合わせて難しさが変わるので、だれでも半分〜7割くらいになります。くらべるのはレベルのほうです。</p></div>`;
}
function ksCardHtml(a, res, prev, myG, qs, B){
  const x = res.axes[a.k];
  if(!x || x.v == null){
    return `<div class="ks-ac off" id="ks-ac-${a.k}" style="--c:#bbb"><div class="ks-top"><span class="ks-ic">${a.ic}</span><span class="ks-nm">${ksE(a.nm)}</span><span class="ks-medal r-none">―</span></div>
      <div class="note">未計測です。${a.k === 'koten' && res.opts && res.opts.koten === false ? '今回は「古典をふくむ」を外して受けました。' : ksIsPartial(res) ? '今回は、この力を測っていません。' : '「出題設定」で、まだ習っていないことになっているジャンルだけの力です。'}</div></div>`;
  }
  const r = ksRank(x.v);
  const p = prev && prev.axes[a.k] && prev.axes[a.k].v != null ? prev.axes[a.k].v : null;
  const ch = p == null ? '' : Math.abs(x.v - p) < 0.25 ? '前回とほぼ同じ' : x.v > p ? '<span class="ks-up">前回から ⬆</span>' : '<span class="ks-down">前回から ⬇</span>';
  const rel = x.v >= myG + 0.5 ? '学年のめやすより上' : x.v >= myG - 0.5 ? '学年のめやすくらい' : 'あと少しで学年のめやす';
  // ジャンルごとの正答（今回の診断で出た分）
  const cnt = {};
  (qs || []).forEach(q => { const e = B.byKey[q.key]; if(e && e.ax === a.k){ const c = e.kind === 'hand' ? '__hand' : e.cat; const y = cnt[c] = cnt[c] || [0, 0]; y[1]++; if(q.ok) y[0]++; } });
  if(!qs || !qs.length) Object.keys(res.cats || {}).forEach(c => { if(a.cats.includes(c)) cnt[c] = res.cats[c]; });
  const rows = Object.keys(cnt).map(c => `<tr><td>${ksE(ksCatLabel(c))}</td><td style="text-align:right">${cnt[c][0]}／${cnt[c][1]}</td></tr>`).join('');
  const myRing = KS_LVL.reduce((b, y) => Math.abs(y - myG) < Math.abs(b - myG) ? y : b, KS_LVL[0]);
  return `
    <div class="ks-ac" id="ks-ac-${a.k}" style="--c:${a.c}">
      <div class="ks-top"><span class="ks-ic">${a.ic}</span><span class="ks-nm">${ksE(a.nm)}</span><span class="ks-medal r-${r}">${r}</span></div>
      <div class="ks-grade"><b>${ksE(ksGradeText(x.v))}</b>　<span class="note">${rel}</span></div>
      <div class="ks-ruler"><div class="ks-rbar"></div><div class="ks-fill" data-w="${ksPos(x.v)}"></div><div class="ks-me" data-l="${ksPos(x.v)}"></div><div class="ks-mine" style="left:${ksPos(myG)}%">▼</div></div>
      <div class="ks-ticks">${KS_LVN.map((n, j) => `<span class="${KS_LVL[j] === myRing ? 'my' : ''}" style="left:${Math.min(94, Math.max(6, ksPos(KS_LVL[j])))}%">${n}</span>`).join('')}</div>
      <div class="ks-foot"><span>確かさ <span class="ks-stars">${ksStars(x.sd)}</span></span><span>${ch}</span></div>
      ${x.sd >= 0.85 ? '<div class="note">もう少し問題を解くと、はっきりします。</div>' : ''}
      ${rows ? `<details><summary>ジャンルごとの正答（今回の診断）</summary><table>${rows}</table></details>` : ''}
    </div>`;
}

/* ---------- 結果をPDFにする（ver16.07、教員の指示）----------
   A4たて1枚の「結果シート」を組み、印刷の画面を開く（送り先で「PDFに保存」を選ぶ）。ライブラリを使わないので、zip版でも動く。
   何ができていて何ができていないかを、①8つの力の表 ②できていること／まだできていないこと ③ジャンルごとの正答 ④まちがえた問題 の順にまとめる。
   入りきらないときは、全体を縮めて必ず1枚に収める。 */
function ksPlain(s){ return String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/[《》]/g, '').replace(/\s*\n\s*/g, ' ').trim(); }
function ksCut(s, n){ s = ksPlain(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function ksQAOf(e){
  const it = e.it;
  if(e.kind === 'hand') return { q:ksPlain(it.html || it.word || ''), a:it.ansText || it.target || '' };
  if(e.kind === 'bunsetsu') return { q:'文節に区切る：' + it.q, a:it.parts.join('／') };
  if(e.kind === 'yj') return { q:'読む順：' + it.p.white, a:it.p.kudashi.replace(/\([^)]*\)/g, '') };
  if(e.kind === 'kt') return { q:'返り点をつける：' + it.p.kudashi.replace(/\([^)]*\)/g, ''), a:it.p.chars.map(c => c.ch + (c.mark ? '〔' + c.mark + '〕' : '')).join('') };
  if(e.kind === 'pos10' || e.kind === 'keigo3') return { q:(it.pre ? it.pre + ' ' : '') + it.q, a:e.ans };
  const sub = ksPlain(it.s || '').replace(/[。．]$/, '');   // 問題文が短い（「宰」だけなど）ときは、指示の文もそえる
  return { q:(ksPlain(it.q).length <= 12 && sub ? ksCut(sub, 18) + '：' : '') + it.q, a:e.kind === 'choice' ? it.c[it.a] : (it.ans || []).join('／') };
}
function ksPrintResult(idx){
  ksInjectCss();
  const st = loadStats(), k = ksStore(st);
  if(idx == null) idx = k.results.length - 1;
  const res = k.results[idx]; if(!res) return;
  const prev = ksPrevOf(k.results, idx), part = ksIsPartial(res);
  const qs = idx === k.results.length - 1 ? (k.lastQs || []) : [];
  const B = ksBuildBank();
  if(qs.some(q => q.key.indexOf('kk:') === 0)) ksHandBank();
  const myG = ksGradeV(res.grade);
  const gName = (KS_GRADES.find(x => x.g === res.grade) || {}).nm || '';
  const C = KS_COURSE[res.kind] || { name:'', icon:'' };
  const type = ksTypeOf(res);
  const axOfCat = c => (KS_AXES.find(a => a.cats.includes(c)) || {}).k || (c === '__hand' || /^kws|^kk/.test(c) ? 'write' : null);
  // ジャンルごとの正答（今回の診断の1問ずつの記録があればそれから。前の結果は、ジャンルごとの数だけ）
  const cat = {}, wrong = [];
  if(qs.length){
    qs.forEach(q => {
      const e = B.byKey[q.key]; if(!e) return;
      const c = e.kind === 'hand' ? '__hand' : e.cat;
      const x = cat[c] = cat[c] || { ok:0, n:0, ax:e.ax }; x.n++; if(q.ok) x.ok++;
      if(!q.ok) wrong.push({ e, q });
    });
  }else Object.keys(res.cats || {}).forEach(c => { cat[c] = { ok:res.cats[c][0], n:res.cats[c][1], ax:axOfCat(c) }; });
  const rate = x => x.n ? x.ok / x.n : 0;
  const mark = x => x.n === 0 ? '' : rate(x) >= 0.8 ? '◎' : rate(x) >= 0.6 ? '○' : rate(x) >= 0.4 ? '△' : '×';
  const catKeys = Object.keys(cat).sort((a, b) => KS_AXES.findIndex(x => x.k === cat[a].ax) - KS_AXES.findIndex(x => x.k === cat[b].ax) || rate(cat[b]) - rate(cat[a]));
  // 8つの力の表
  const axRows = KS_AXES.map(a => {
    const x = res.axes[a.k];
    if(!x || x.v == null) return `<tr class="off"><td class="nm"><span style="color:${a.c}">${a.ic}</span> ${ksE(a.nm)}</td><td colspan="6" class="note">未計測</td></tr>`;
    const p = prev && prev.axes[a.k] && prev.axes[a.k].v != null ? prev.axes[a.k].v : null;
    const d = x.v - myG;
    const rel = d >= 0.5 ? '<b class="up">◎ めやすより上</b>' : d >= -0.5 ? '○ めやすくらい' : d >= -1.5 ? '<b class="dn">△ めやすより少し下</b>' : '<b class="dn">× めやすより下</b>';
    const ch = p == null ? '―' : Math.abs(x.v - p) < 0.25 ? 'ほぼ同じ' : x.v > p ? '<b class="up">⬆ のびた</b>' : '<b class="dn">⬇ 下がった</b>';
    const n = Object.keys(cat).filter(c => cat[c].ax === a.k).reduce((s, c) => [s[0] + cat[c].ok, s[1] + cat[c].n], [0, 0]);
    return `<tr><td class="nm"><span style="color:${a.c}">${a.ic}</span> ${ksE(a.nm)}</td><td class="rk">${ksRank(x.v)}</td>
      <td>${ksE(ksGradeText(x.v))}<div class="bar"><i style="width:${ksPos(x.v)}%;background:${a.c}"></i><u style="left:${ksPos(myG)}%"></u></div></td>
      <td>${rel}</td><td>${ch}</td><td class="st">${ksStars(x.sd)}</td><td class="num">${n[1] ? `${n[0]}／${n[1]}` : '―'}</td></tr>`;
  }).join('');
  // できていること／まだできていないこと
  const measured = KS_AXES.filter(a => res.axes[a.k] && res.axes[a.k].v != null);
  const goodAx = measured.filter(a => res.axes[a.k].v >= myG + 0.5), weakAx = measured.filter(a => res.axes[a.k].v < myG - 0.5);
  const goodCat = catKeys.filter(c => cat[c].n >= 2 && rate(cat[c]) >= 0.75 || cat[c].n === 1 && cat[c].ok === 1);
  const weakCat = catKeys.filter(c => cat[c].n >= 1 && rate(cat[c]) < 0.5).sort((a, b) => rate(cat[a]) - rate(cat[b]) || cat[b].n - cat[a].n);
  const catTag = c => `<span class="tag">${ksE(ksCatLabel(c))} <small>${cat[c].ok}/${cat[c].n}</small></span>`;
  const sortedAx = measured.slice().sort((a, b) => res.axes[a.k].v - res.axes[b.k].v);
  const next = sortedAx.slice(0, Math.min(2, Math.max(0, sortedAx.length - 1))).map(a => { const c = ksWeakCat(res, a.k, qs); return c ? `${a.ic} ${ksE(a.nm)} → 「${ksE(ksCatLabel(c))}」` : ''; }).filter(Boolean);
  // 正確診断：ジャンルごとの見きわめ
  const units = res.units ? KS_UNITS.filter(u => res.units[u.id]).map(u => { const x = res.units[u.id], a = KS_AX[u.ax]; const d = x.v - myG;
    return `<div class="kp-ur"><span class="cn" style="border-left:4px solid ${a.c}">${ksE(u.nm)}</span><span class="lv">${ksUnitLevelText(x)}<span class="bar"><i style="width:${ksPos(x.v)}%;background:${a.c}"></i><u style="left:${ksPos(myG)}%"></u></span></span><span>${d >= 0.5 ? '<b class="up">◎ 上</b>' : d >= -0.5 ? '○ くらい' : d >= -1.5 ? '<b class="dn">△ 少し下</b>' : '<b class="dn">× 下</b>'}</span><span class="num">${x.ok}／${x.n}</span></div>`; }).join('') : '';
  const WMAX = 26;
  const wrongHtml = wrong.slice(0, WMAX).map(({ e, q }) => { const qa = ksQAOf(e); const A = KS_AX[e.ax] || {};
    return `<li><span class="wc" style="color:${A.c || '#555'}">${ksE(e.kind === 'hand' ? '書き取り' : e.mg || ksCatLabel(e.cat))}</span> ${ksE(ksCut(qa.q, 38))}<br><span class="wa">正解：<b>${ksE(ksCut(qa.a, 30))}</b>　${q.dk ? 'わからない' : 'あなた：' + ksE(ksCut(q.given, 18))}</span></li>`; }).join('');
  const radar = ksRadarInner(res, prev, 120, true, myG).replace(/ksGradNow/g, 'ksGradPr').replace(/ onclick="[^"]*"/g, '');
  const ver = ((document.querySelector('.ver-tag') || {}).textContent || '').trim();
  const html = `<div class="kp-sheet">
    <div class="kp-head"><div><b>国語知識力診断　結果シート</b>　${C.icon} ${ksE(C.name)}（${res.n || 0}問）</div>
      <div><span>受けた日：${ksE(ksDateStr(res.date))}　学年：${ksE(gName)}</span><span>名前（　　　　　　　　　　　　）</span></div></div>
    <div class="kp-top">
      <svg class="kp-radar" viewBox="-215 -180 430 360">${radar}</svg>
      <div class="kp-sum">
        ${part ? `<div class="kp-big">🎯 ${Object.keys(res.units || {}).length}ジャンルを見きわめ</div>` : `<div class="kp-big">国語知識力 <span>${res.power}</span>${prev ? `<small>（前回より ${res.power >= prev.power ? '＋' : '−'}${Math.abs(res.power - prev.power)}）</small>` : '<small>（はじめての診断）</small>'}</div>
        <div>全体の力：<b>${ksE(ksGradeText(res.theta))}</b></div>
        <div>タイプ：<b>『${ksE(type.nm)}』</b> <span class="note">${ksE(type.desc)}</span></div>`}
        <div class="kp-cmt">🐲 ${ksE(ksComment(res, prev))}</div>
        <div class="kp-leg"><i class="g"></i>金の点線＝あなたの学年（${ksE(gName)}）のめやす　${prev ? '<i class="p"></i>灰色の点線＝前回' : ''}</div>
      </div>
    </div>
    <h4>① 8つの力</h4>
    <table class="kp-t"><tr><th>力</th><th>ランク</th><th>今の力（学年でいうと）</th><th>学年のめやすと比べて</th><th>前回から</th><th>確かさ</th><th>今回の正答</th></tr>${axRows}</table>
    <div class="kp-two">
      <div class="kp-box ok"><h4>✅ できていること</h4>
        ${goodAx.length ? `<div>学年のめやすより上の力：<b>${goodAx.map(a => a.ic + ksE(a.nm)).join('、')}</b></div>` : ''}
        ${goodCat.length ? `<div>よく正解したジャンル：${goodCat.map(catTag).join('')}</div>` : ''}
        ${!goodAx.length && !goodCat.length ? '<div class="note">今回は、はっきり「できている」と言えるジャンルはまだありません。</div>' : ''}</div>
      <div class="kp-box ng"><h4>🔺 まだできていないこと</h4>
        ${weakAx.length ? `<div>学年のめやすに届いていない力：<b>${weakAx.map(a => a.ic + ksE(a.nm)).join('、')}</b></div>` : ''}
        ${weakCat.length ? `<div>正解が半分未満のジャンル：${weakCat.map(catTag).join('')}</div>` : ''}
        ${!weakAx.length && !weakCat.length ? '<div class="note">今回は、大きな苦手は見つかりませんでした。</div>' : ''}
        ${next.length ? `<div class="kp-next">次にきたえるとよい：${next.join('　')}</div>` : ''}</div>
    </div>
    ${units ? `<h4>② ジャンルごとの見きわめ（正確診断）　<span class="note">学年のめやすと比べて　◎上　○くらい　△少し下　×下　／正答の数</span></h4><div class="kp-units">${units}</div>` : `
    <h4>② ジャンルごとの正答（今回の診断）　<span class="note">◎8割以上　○6割以上　△4割以上　×4割未満</span></h4>
    ${catKeys.length ? `<div class="kp-cats">${catKeys.map(c => { const x = cat[c], a = KS_AX[x.ax] || { c:'#888' }; return `<div class="kp-c"><span class="mk">${mark(x)}</span><span class="cn" style="border-left:4px solid ${a.c}">${ksE(ksCatLabel(c))}</span><span class="num">${x.ok}／${x.n}</span><span class="bar"><i style="width:${Math.round(rate(x) * 100)}%;background:${a.c}"></i></span></div>`; }).join('')}</div>` : '<div class="note">ジャンルごとの記録はありません。</div>'}`}
    ${!qs.length ? '<div class="note" style="margin-top:4px">※ 前の診断の結果なので、1問ずつの記録（まちがえた問題）はのっていません。</div>' : ''}
    ${qs.length ? `<h4>③ まちがえた・わからなかった問題（${wrong.length}問${wrong.length > WMAX ? `のうち${WMAX}問` : ''}）</h4>
    ${wrong.length ? `<ol class="kp-w">${wrongHtml}</ol>` : '<div class="note">ありません。すべて正解！</div>'}` : ''}
    <div class="kp-foot">ランク：SS 入試のさらに上／S 入試レベル／A 中3／B 中2／C 中1／D 小学校。確かさの★が多いほど、判定がはっきりしています。
      力に合わせて問題の難しさが変わるので、正答の数より「今の力」で比べてください。${res.kind === 'precise' ? 'この診断の答えだけで判定しています。' : 'ふだんのドリルの記録も、少しだけ判定に入っています。'}　知識ドリルDX ${ksE(ver)}</div>
  </div>`;
  let el = document.getElementById('ksPrint');
  if(!el){ el = document.createElement('div'); el.id = 'ksPrint'; document.body.appendChild(el); }
  el.innerHTML = html;
  // 1枚に収まるように縮める（A4たて・余白8mm ＝ 194×281mm）
  el.classList.add('measure');
  const sh = el.querySelector('.kp-sheet');
  const maxH = (281 * 96 / 25.4) * 0.97;   // 少しゆとりをもたせる
  for(const f of [1, 0.95, 0.9, 0.86, 0.82, 0.78, 0.74, 0.7, 0.66, 0.62, 0.58, 0.54, 0.5]){   // 文字の大きさを少しずつ小さくして、1枚に収まる大きさをさがす
    sh.style.setProperty('--f', f);
    if(sh.scrollHeight <= maxH) break;
  }
  el.classList.remove('measure');
  const title = document.title, d = new Date(res.date);
  document.title = `国語知識力診断_${C.name}_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const back = () => { document.title = title; window.removeEventListener('afterprint', back); };
  window.addEventListener('afterprint', back);
  setTimeout(() => { window.print(); setTimeout(back, 1500); }, 60);
}

/* ---------- ふりかえり ---------- */
function ksShowReview(){
  const st = loadStats(), k = ksStore(st);
  const B = ksBuildBank();
  if(k.lastQs.some(q => q.key.indexOf('kk:') === 0)) ksHandBank();
  const rowHtml = (q, i) => {
    const e = B.byKey[q.key]; if(!e) return '';
    const it = e.it, A = KS_AX[e.ax];
    let qHtml, ans;
    if(e.kind === 'hand'){ qHtml = it.html || ksE(it.word || ''); ans = it.ansText || it.target; }
    else if(e.kind === 'pos10' || e.kind === 'keigo3'){ qHtml = (it.pre ? ksE(it.pre) + ' ' : '') + (e.mg ? ksMarkBr(it.q) : markQuestionHtml(it.q)); ans = e.ans; }
    else if(e.kind === 'bunsetsu'){ qHtml = '文節に区切る：' + ksE(it.q); ans = it.parts.join('／'); }
    else if(e.kind === 'yj'){ qHtml = '読む順：' + ksKbHtml(it.p, 'show'); ans = it.p.order.map(ci => it.p.chars[ci].ch).join('→') + '（' + it.p.kudashi.replace(/\([^)]*\)/g, '') + '）'; }
    else if(e.kind === 'kt'){ qHtml = '返り点をつける：' + ksE(it.p.kudashi.replace(/\([^)]*\)/g, '')); ans = it.p.chars.map(c => c.ch + (c.mark ? '〔' + c.mark + '〕' : '')).join(''); }
    else{ qHtml = markQuestionHtml(it.q); ans = e.kind === 'choice' ? it.c[it.a] : it.ans.join('／'); }
    const ex = it.e ? (typeof explHtml === 'function' && e.kind !== 'hand' && !e.mg ? explHtml(it.e) : ksE(it.e)) : '';
    return `<li class="${q.ok ? 'ok' : 'ng'}"><div class="ks-rvh"><b>${q.ok ? '○' : '×'}</b> ${i + 1}．<span style="color:${A.c}">${A.ic}</span> <span class="note">${ksE(e.kind === 'hand' ? '書き取り（手書き）' : e.mg || ksCatLabel(e.cat))}</span></div>
      <div class="ks-rvq">${qHtml}</div>
      <div class="ks-rva">正解：<b>${ksE(ans)}</b>${q.ok ? '' : `　あなたの答え：${ksE(q.given || '')}`}</div>
      ${ex ? `<details><summary>解説</summary><div class="ks-rve">${ex}</div></details>` : ''}</li>`;
  };
  const ng = k.lastQs.map((q, i) => [q, i]).filter(([q]) => !q.ok), ok = k.lastQs.map((q, i) => [q, i]).filter(([q]) => q.ok);
  screen.innerHTML = `
    <div class="card"><h3 style="margin-top:0">📝 答えた問題のふりかえり</h3>
      <h4>まちがえた問題・わからなかった問題（${ng.length}問）</h4><ul class="ks-rv">${ng.map(([q, i]) => rowHtml(q, i)).join('') || '<li>ありません。すごい！</li>'}</ul>
      <details><summary>正解した問題（${ok.length}問）</summary><ul class="ks-rv">${ok.map(([q, i]) => rowHtml(q, i)).join('')}</ul></details>
      <div class="btn-row"><button class="btn" onclick="ksShowResult(${k.results.length - 1})">結果にもどる</button></div></div>`;
  window.scrollTo(0, 0);
}

/* ---------- これまでの診断 ---------- */
function ksShowHistory(){
  ksInjectCss();
  const st = loadStats(), k = ksStore(st);
  const all = k.results, R = all.filter(r => !ksIsPartial(r));
  const W = 320, H = 120, n = R.length;
  const xs = i => n <= 1 ? W / 2 : 20 + i * (W - 40) / (n - 1);
  const lo = Math.min(...R.map(r => r.power)) - 30, hi = Math.max(...R.map(r => r.power)) + 30;
  const ys = p => H - 18 - (p - lo) / Math.max(1, hi - lo) * (H - 36);
  const line = R.map((r, i) => `${xs(i).toFixed(1)},${ys(r.power).toFixed(1)}`).join(' ');
  screen.innerHTML = `
    <div class="card"><h3 style="margin-top:0">📈 これまでの診断</h3>
      <svg viewBox="0 0 ${W} ${H}" class="ks-hist"><polyline points="${line}" fill="none" stroke="#6c3483" stroke-width="2.5"/>
        ${R.map((r, i) => `<circle cx="${xs(i).toFixed(1)}" cy="${ys(r.power).toFixed(1)}" r="4" fill="${{ full:'#2980b9', precise:'#8e44ad' }[r.kind] || '#e67e22'}"/><text x="${xs(i).toFixed(1)}" y="${(ys(r.power) - 8).toFixed(1)}" font-size="10" text-anchor="middle">${r.power}</text>`).join('')}</svg>
      <p class="note">● オレンジ：お手軽診断　● 青：しっかり診断　● 紫：正確診断（8つの力をぜんぶ測ったもの）</p>
      <ul class="ks-hlist">${all.slice().reverse().map((r, j) => { const i = all.length - 1 - j; return `<li onclick="ksShowResult(${i})">${ksE(ksDateStr(r.date))}終了　${ksE(KS_COURSE[r.kind] ? KS_COURSE[r.kind].name : '')}　${ksIsPartial(r) ? `${Object.keys(r.units || {}).length}ジャンルだけ` : `<b>${r.power}</b>　${ksE(ksTypeOf(r).nm)}`}</li>`; }).join('')}</ul>
      <p class="note">集めたタイプ：${k.types.length}／17</p>
      <div class="btn-row"><button class="btn" onclick="ksShowStart()">診断のメニューへ</button></div></div>`;
  window.scrollTo(0, 0);
}

/* ---------- キーボード：何も選ばずにEnterで「わからない」（数字キーで選ぶのは本体の setupChoiceKeys） ---------- */
document.addEventListener('keydown', e => {
  if(!ksT || !ksT.cur || ksT.busy || e.defaultPrevented || e.isComposing) return;
  if(!document.getElementById('ksQ')) return;
  if(e.key === '0' && ksT.cur.kind === 'pos10' && typeof selectChoiceVisual === 'function'){ e.preventDefault(); selectChoiceVisual(9); return; }   // 10個目（助詞）は0キー
  if(e.key !== 'Enter') return;
  if(document.querySelector('.kk-q')) return;                 // 手書きの問題は漢検対策のキー操作にまかせる
  const t = e.target;
  if(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON')) return;
  if(['choice', 'pos10', 'keigo3'].includes(ksT.cur.kind) && (typeof choiceKeySelected === 'undefined' || choiceKeySelected === null)){ e.preventDefault(); ksDontKnow(); }
});

/* ---------- 見た目 ---------- */
let ksCssDone = false;
function ksInjectCss(){
  if(ksCssDone) return; ksCssDone = true;
  const s = document.createElement('style');
  s.textContent = `
  .ks-course.precise{background:linear-gradient(135deg,#8e44ad,#3b2f6b);grid-column:1/-1;}
  .ks-how{margin:6px 0 12px;padding-left:1.4em;line-height:1.7;} .ks-scope{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 12px;} .ks-opt.off{opacity:.5;}
  .ks-meter{display:flex;align-items:center;gap:8px;font-size:.78rem;color:var(--sub);margin:2px 0 8px;} .ks-meter>div{flex:1;height:8px;background:#e7e0d2;border-radius:99px;overflow:hidden;} .ks-meter i{display:block;height:100%;border-radius:99px;transition:width .3s;}
  .ks-ulv{font-size:1.6rem;font-weight:900;margin:8px 0;}
  .ks-uth{font-weight:bold;margin:12px 0 4px;} .ks-ur{border-top:1px dashed var(--line);padding:7px 0;} .ks-ur1,.ks-ur2{display:flex;justify-content:space-between;align-items:center;gap:8px;} .ks-uv{font-weight:bold;color:var(--c);}
  .ks-ubar{position:relative;height:10px;background:#eee8dc;border-radius:99px;margin:6px 0;} .ks-ubar i{position:absolute;top:0;height:100%;} .ks-ubar .bd{background:var(--c);opacity:.35;border-radius:99px;} .ks-ubar .my{width:3px;margin-left:-1px;top:-3px;height:16px;background:#d4a017;} .ks-ubar .pt{width:14px;height:14px;top:-2px;margin-left:-7px;border-radius:50%;background:var(--c);border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4);}
  .ks-ubtn{font:inherit;font-size:.8rem;padding:3px 12px;border-radius:99px;border:1px solid var(--c);color:var(--c);background:#fff;cursor:pointer;white-space:nowrap;}
  .ks-banner{display:block;width:100%;height:auto;border-radius:14px;margin-bottom:12px;}
  .ks-hero{background:linear-gradient(160deg,#1f2a5c,#3b2f6b 55%,#6b3f7a);color:#fff;border:none;text-align:center;}
  .ks-hero-t{font-size:.85rem;color:#dfe3ff;}
  .ks-gems{display:flex;justify-content:center;gap:10px;margin:12px 0 8px;flex-wrap:wrap;}
  .ks-gem{display:inline-block;width:26px;height:26px;transform:rotate(45deg);border-radius:6px;background:var(--c);box-shadow:0 0 12px rgba(255,255,255,.45) inset,0 0 10px var(--c);animation:ksTw 2.4s infinite;}
  .ks-gem:nth-child(2n){animation-delay:.6s}.ks-gem:nth-child(3n){animation-delay:1.2s}
  @keyframes ksTw{0%,100%{filter:brightness(1)}50%{filter:brightness(1.6)}}
  .ks-axnames{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 10px;font-size:.75rem;color:#dfe3ff;}
  .ks-step{font-weight:bold;margin-bottom:6px;}
  .ks-grades{display:flex;flex-wrap:wrap;gap:6px;}
  .ks-gbtn{font:inherit;padding:7px 12px;border-radius:99px;border:1px solid var(--line);background:#fff;cursor:pointer;}
  .ks-gbtn.on{background:#3b2f6b;color:#fff;border-color:#3b2f6b;font-weight:bold;}
  .ks-courses{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
  .ks-course{border-radius:16px;padding:14px;cursor:pointer;color:#fff;position:relative;overflow:hidden;transition:transform .15s;font-size:.85rem;}
  .ks-course:hover{transform:translateY(-3px);}
  .ks-course b{font-size:1.2rem;display:block;margin-bottom:2px;}
  .ks-course .ks-cm{opacity:.9;margin-top:4px;}
  .ks-course i{position:absolute;right:8px;bottom:-12px;font-size:3.8rem;opacity:.22;font-style:normal;}
  .ks-course.quick{background:linear-gradient(135deg,#f39c12,#e74c3c);}
  .ks-course.full{background:linear-gradient(135deg,#2980b9,#6c3483);}
  .ks-resume{border:2px solid #2980b9;background:#eef6fc;}
  .ks-last{display:flex;gap:12px;align-items:center;cursor:pointer;}
  .ks-last-p{font-size:1.25rem;font-weight:900;}
  .ks-bar{display:flex;justify-content:space-between;align-items:center;background:#2b2140;color:#fff;border-radius:12px;padding:8px 12px;}
  .ks-quit{background:none;border:1px solid currentColor;color:inherit;border-radius:8px;padding:2px 10px;font-size:.78rem;cursor:pointer;opacity:.8;}
  .ks-prog{height:6px;background:#e7e0d2;border-radius:99px;margin:6px 0;overflow:hidden;}
  .ks-prog i{display:block;height:100%;background:linear-gradient(90deg,#a55eea,#f1c40f);transition:width .3s;}
  .ks-pgems{display:flex;justify-content:center;gap:10px;margin:8px 0 10px;}
  .ks-pgem{position:relative;width:22px;height:22px;transform:rotate(45deg);border-radius:5px;border:2px solid var(--c);background:#fff;overflow:hidden;}
  .ks-pgem i{position:absolute;left:0;right:0;bottom:0;height:var(--p);background:var(--c);transition:height .35s;}
  .ks-pgem.cur{box-shadow:0 0 0 3px rgba(0,0,0,.08),0 0 10px var(--c);}
  .ks-pgem.off{opacity:.25;}
  .ks-pgem.flash{animation:ksFlash .35s;}
  @keyframes ksFlash{0%{filter:brightness(1)}50%{filter:brightness(2.2);transform:rotate(45deg) scale(1.25)}100%{filter:brightness(1)}}
  .ks-nav{align-items:center;}
  .ks-keyguide{font-size:.75rem;color:var(--sub);margin-right:auto;}
  .ks-scan{text-align:center;padding:30px 10px;background:radial-gradient(circle at 50% 40%,#3b2f6b,#141a3a);color:#fff;border:none;min-height:320px;overflow:hidden;cursor:pointer;}
  .ks-orbit{position:relative;width:220px;height:220px;margin:10px auto;animation:ksSpin 3s linear infinite;}
  .ks-orbit .ks-gem{position:absolute;left:97px;top:97px;}
  @keyframes ksSpin{to{transform:rotate(360deg)}}
  .ks-res-hero{background:linear-gradient(160deg,#1f2a5c,#3b2f6b 60%,#7a3f6b);color:#fff;border:none;text-align:center;position:relative;overflow:hidden;}
  .ks-lbl{font-size:.85rem;letter-spacing:.2em;opacity:.85;}
  .ks-power{font-size:4rem;font-weight:900;line-height:1;margin:6px 0;background:linear-gradient(180deg,#fff6c8,#f1c40f 60%,#d48806);-webkit-background-clip:text;background-clip:text;color:transparent;}
  .ks-delta{display:inline-block;background:rgba(46,204,113,.25);color:#b8ffcf;border-radius:99px;padding:2px 12px;font-weight:bold;font-size:.9rem;}
  .ks-delta.down{background:rgba(231,76,60,.25);color:#ffd0c8;}
  .ks-type{margin-top:14px;opacity:0;transform:scale(.8);transition:all .6s cubic-bezier(.2,1.6,.4,1);}
  .ks-type.show{opacity:1;transform:scale(1);}
  .ks-hsub{font-size:.8rem;color:#cfd6ff;} .ks-hsub2{font-size:.8rem;color:#e6e0ff;margin-top:4px;}
  .ks-tname{font-size:1.5rem;font-weight:900;}
  .ks-tname span{background:linear-gradient(90deg,#fff,#ffe08a);-webkit-background-clip:text;background-clip:text;color:transparent;}
  .ks-tname em{font-size:.75rem;background:#e74c3c;color:#fff;border-radius:99px;padding:1px 8px;font-style:normal;vertical-align:middle;}
  .ks-spark{position:absolute;width:6px;height:6px;background:#fff;border-radius:50%;opacity:0;animation:ksSpk 2.2s infinite;}
  @keyframes ksSpk{0%{opacity:0;transform:scale(.2)}30%{opacity:1}100%{opacity:0;transform:translateY(-40px) scale(1.2)}}
  .ks-kotonoha{display:flex;gap:10px;align-items:center;justify-content:center;margin-top:14px;}
  .ks-face{font-size:2.3rem;}
  .ks-bubble{background:#fff;color:#333;border-radius:14px;padding:8px 12px;font-size:.9rem;position:relative;max-width:440px;text-align:left;}
  .ks-bubble:before{content:"";position:absolute;left:-8px;top:50%;margin-top:-6px;border:6px solid transparent;border-right-color:#fff;border-left:0;}
  .ks-sec{margin:18px 4px 8px;font-size:1.05rem;}
  .ks-radar-wrap{display:flex;justify-content:center;}
  svg.ks-radar{width:100%;max-width:500px;height:auto;overflow:visible;}
  .ks-axlabel{cursor:pointer;}
  .ks-legend{display:flex;gap:14px;justify-content:center;font-size:.8rem;color:var(--sub);flex-wrap:wrap;}
  .ks-legend i{display:inline-block;width:18px;height:8px;border-radius:4px;vertical-align:middle;margin-right:4px;}
  .ks-grow{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
  .ks-gc{border-radius:14px;padding:14px;background:linear-gradient(135deg,#fff8e6,#fff);border:2px dashed #e2b84a;}
  .ks-gc.best{margin-top:10px;background:linear-gradient(135deg,#eafaf0,#fff);border:2px solid #7fd3a0;}
  .ks-h{font-size:.8rem;color:var(--sub);} .ks-t{font-weight:bold;font-size:1.05rem;margin:4px 0;}
  .ks-train{margin-top:8px;}
  .ks-abil{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
  .ks-ac{background:#fff;border:1px solid var(--line);border-left:6px solid var(--c);border-radius:14px;padding:12px;opacity:0;transform:translateY(10px);transition:all .5s;}
  .ks-ac.show{opacity:1;transform:none;}
  .ks-ac.off{background:#f4f4f4;}
  .ks-top{display:flex;align-items:center;gap:8px;}
  .ks-ic{font-size:1.4rem;} .ks-nm{font-weight:bold;flex:1;}
  .ks-medal{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;font-weight:900;font-size:1.15rem;color:#fff;box-shadow:0 2px 6px rgba(0,0,0,.25),inset 0 0 0 3px rgba(255,255,255,.5);}
  .r-SS{background:radial-gradient(circle at 30% 30%,#fff3b0,#e0a800 60%,#a87400);}
  .r-S{background:radial-gradient(circle at 30% 30%,#fff,#b8c2cc 55%,#7d8b99);color:#333;}
  .r-A{background:radial-gradient(circle at 30% 30%,#ffd0a8,#d9822b 60%,#9c5312);}
  .r-B{background:radial-gradient(circle at 30% 30%,#c9f1d8,#2e9e5b 60%,#1d6b3c);}
  .r-C{background:radial-gradient(circle at 30% 30%,#cfe3ff,#3d7bd9 60%,#24539c);}
  .r-D{background:radial-gradient(circle at 30% 30%,#eee,#9a9a9a 60%,#6d6d6d);}
  .r-none{background:#ccc;}
  .ks-grade{font-size:.9rem;margin:6px 0 2px;} .ks-grade b{font-size:1.02rem;}
  .ks-ruler{position:relative;height:26px;margin:6px 2px 2px;}
  .ks-rbar{position:absolute;left:0;right:0;top:10px;height:6px;border-radius:3px;background:linear-gradient(90deg,#ddd,#cfe3ff,#c9f1d8,#ffd0a8,#fff3b0);}
  .ks-fill{position:absolute;left:0;top:10px;height:6px;border-radius:3px;background:var(--c);width:0;transition:width 1.2s cubic-bezier(.2,.8,.2,1);}
  .ks-me{position:absolute;top:4px;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:#fff;border:4px solid var(--c);left:0;transition:left 1.2s cubic-bezier(.2,.8,.2,1);}
  .ks-mine{position:absolute;top:-4px;margin-left:-6px;color:#d4a017;font-size:.8rem;}
  .ks-ticks{position:relative;height:14px;font-size:.66rem;color:var(--sub);}
  .ks-ticks span{position:absolute;transform:translateX(-50%);white-space:nowrap;} .ks-ticks span.my{color:#b8860b;font-weight:bold;}
  .ks-foot{display:flex;justify-content:space-between;font-size:.78rem;color:var(--sub);margin-top:4px;}
  .ks-stars{color:#e0a800;letter-spacing:1px;} .ks-stars s{color:#ddd;text-decoration:none;}
  .ks-up{color:#1e9c55;font-weight:bold;} .ks-down{color:#c0392b;font-weight:bold;}
  .ks-ac details{margin-top:6px;font-size:.8rem;} .ks-ac details table{width:100%;border-collapse:collapse;margin-top:4px;} .ks-ac details td{padding:2px 4px;border-bottom:1px dashed var(--line);}
  .ks-lvbox{background:#f1f8ff;border-color:#bcd8f5;font-size:.9rem;}
  .ks-rv{list-style:none;padding:0;margin:6px 0;} .ks-rv li{border:1px solid var(--line);border-left:5px solid #c0392b;border-radius:10px;padding:8px 10px;margin-bottom:8px;background:#fff;}
  .ks-rv li.ok{border-left-color:#27ae60;} .ks-rvq{margin:4px 0;} .ks-rva{font-size:.88rem;} .ks-rve{font-size:.85rem;color:var(--sub);margin-top:4px;}
  svg.ks-hist{width:100%;max-width:520px;height:auto;display:block;margin:0 auto;}
  .ks-hlist{padding-left:1.2em;font-size:.9rem;} .ks-hlist li{cursor:pointer;margin:4px 0;}
  .ks-mid .btn-row{justify-content:center;}
  .ks-opts{display:flex;flex-wrap:wrap;gap:8px;}
  .ks-opt{display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:12px;border:1px solid var(--line);background:#fff;cursor:pointer;}
  .ks-opt.on{border-color:#3b2f6b;background:#f1edfa;}
  .ks-opt .note{margin-left:2px;}
  .ks-inst{font-weight:bold;margin:2px 0 8px;}
  .ks-labels.pos10{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;}
  .ks-labels.keigo3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
  .ks-labels .choice{justify-content:center;text-align:center;}
  .ks-bs{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;font-size:1.6rem;line-height:1;margin:14px 0;row-gap:12px;}
  .ks-bs-ch{padding:4px 0;} .ks-bs-u{white-space:nowrap;display:inline-flex;align-items:center;}
  .ks-bs-gap{width:22px;height:46px;border:none;background:none;cursor:pointer;position:relative;padding:0;}
  .ks-bs-gap i{position:absolute;left:50%;top:6px;bottom:6px;width:2px;margin-left:-1px;background:#ddd;border-radius:2px;}
  .ks-bs-gap:hover i{background:#aab;}
  .ks-bs-gap.on i{width:4px;margin-left:-2px;top:0;bottom:0;background:#c0392b;}
  /* 縦書き（ver16.07、教員の指示）：字は上から下へ、長い文は左の行へ折り返す。区切りの線は横向き */
  .ks-bs.ks-vt{writing-mode:vertical-rl;flex-direction:row;max-height:min(58vh,30rem);width:fit-content;max-width:100%;margin:14px auto;align-content:flex-start;justify-content:flex-start;row-gap:18px;column-gap:0;font-size:1.55rem;}
  .ks-vt .ks-bs-ch{padding:0 4px;} .ks-vt .ks-bs-u{display:inline-flex;}
  .ks-vt .ks-bs-gap{width:48px;height:18px;}
  .ks-vt .ks-bs-gap i{left:6px;right:6px;top:50%;bottom:auto;width:auto;height:2px;margin:-1px 0 0 0;}
  .ks-vt .ks-bs-gap.on i{left:0;right:0;width:auto;height:4px;margin:-2px 0 0 0;}
  .ks-kb{display:flex;flex-direction:column;align-items:center;gap:4px;margin:10px auto;}
  .ks-kc{position:relative;width:4.4rem;height:3.6rem;display:flex;align-items:center;justify-content:center;border:none;background:none;font:inherit;padding:0;}
  .ks-kc.tap{cursor:pointer;border:1px dashed #ccc;border-radius:10px;background:#fff;}
  .ks-kc.tap.on{background:#fff4d6;border-color:#e0a800;}
  .ks-kch{font-size:2rem;font-family:serif;}
  .ks-kok{position:absolute;left:calc(50% + 1.05rem);top:1.55rem;font-size:.7rem;line-height:1;writing-mode:vertical-rl;color:#333;}
  .ks-kmark{position:absolute;left:.35rem;bottom:.05rem;font-size:.85rem;color:#c0392b;font-weight:bold;}
  .ks-kslot{position:absolute;left:.1rem;bottom:0;width:1.5rem;height:1.5rem;border:1.5px dashed #c0392b;border-radius:5px;background:#fff;color:#c0392b;font-weight:bold;font-size:.8rem;cursor:pointer;padding:0;line-height:1;}
  .ks-kslot.on{border-style:solid;background:#fdecea;}
  .ks-knum{position:absolute;left:-.55rem;top:-.35rem;background:#e0a800;color:#fff;border-radius:50%;width:1.3rem;height:1.3rem;font-size:.75rem;display:grid;place-items:center;font-weight:bold;}
  .ks-kd{text-align:center;margin:4px 0;}
  .ks-ktwrap{display:flex;justify-content:center;align-items:flex-start;gap:18px;}
  .ks-kpal{display:flex;flex-direction:column;gap:6px;margin-top:10px;}
  .ks-kchip{min-width:2.6rem;height:2.4rem;border:2px solid #c0392b;border-radius:10px;background:#fff;color:#c0392b;font-weight:bold;font-size:1rem;cursor:pointer;}
  .ks-kchip.on{background:#c0392b;color:#fff;}
  .ks-rvq .ks-kb{flex-direction:row;justify-content:flex-start;margin:4px 0;} .ks-rvq .ks-kc{width:3rem;height:2.6rem;} .ks-rvq .ks-kch{font-size:1.4rem;}
  @media (max-width:560px){
    .ks-courses,.ks-grow,.ks-abil,.ks-scope{grid-template-columns:1fr;}
    svg.ks-radar{max-width:none;} .ks-power{font-size:3.3rem;} .ks-tname{font-size:1.25rem;}
    .ks-pgems{gap:7px;} .ks-pgem{width:18px;height:18px;}
    .ks-labels.pos10{grid-template-columns:repeat(2,1fr);}
  }
  /* 結果シート（PDF）。画面ではかくし、印刷のときだけ出す */
  #ksPrint{display:none;}
  #ksPrint.measure{display:block;position:absolute;left:-10000px;top:0;width:194mm;}
  @page{size:A4 portrait;margin:8mm;}
  @media print{
    body > *:not(#ksPrint){display:none !important;}
    body{background:#fff !important;margin:0;padding:0;}
    #ksPrint{display:block;width:194mm;}
  }
  .kp-sheet{--f:1;font-family:"Yu Gothic","YuGothic","Hiragino Sans","Meiryo",sans-serif;font-size:calc(9.2pt * var(--f));line-height:1.4;color:#222;width:194mm;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  .kp-sheet h4{font-size:1.141em;margin:7px 0 3px;padding:1px 6px;border-left:5px solid #6c3483;background:#f4eefa;}
  .kp-sheet .note{color:#666;font-size:0.87em;font-weight:normal;}
  .kp-head{display:flex;flex-direction:column;border-bottom:2.5px solid #6c3483;padding-bottom:3px;gap:1px;} .kp-head > div:last-child{display:flex;justify-content:space-between;}
  .kp-head b{font-size:1.467em;color:#4a235a;}
  .kp-top{display:flex;gap:10px;align-items:center;margin-top:4px;}
  .kp-radar{width:calc(74mm * var(--f));height:calc(62mm * var(--f));flex:0 0 auto;}
  .kp-sum{flex:1;display:flex;flex-direction:column;gap:3px;}
  .kp-big{font-size:1.304em;font-weight:bold;} .kp-big span{font-size:1.83em;color:#6c3483;margin:0 4px;} .kp-big small{font-size:.75em;color:#555;}
  .kp-cmt{background:#fbf7e9;border-radius:6px;padding:4px 7px;}
  .kp-leg{font-size:0.87em;color:#555;} .kp-leg i{display:inline-block;width:18px;height:0;border-top:2px dashed #d4a017;vertical-align:middle;margin-right:3px;} .kp-leg i.p{border-top-color:#888;margin-left:6px;}
  .kp-t{width:100%;border-collapse:collapse;font-size:0.957em;}
  .kp-t th{background:#efe9f5;font-weight:bold;font-size:0.87em;padding:2px 3px;border:1px solid #d9cfe6;}
  .kp-t td{padding:2px 4px;border:1px solid #e2dcea;vertical-align:middle;}
  .kp-t td.nm{white-space:nowrap;font-weight:bold;} .kp-t td.num{text-align:center;white-space:nowrap;} .kp-t td.st{white-space:nowrap;color:#d4a017;} .kp-t td.st s{color:#ddd;text-decoration:none;}
  .kp-t td.rk{text-align:center;font-weight:900;font-size:1.141em;color:#4a235a;} .kp-t tr.off td{color:#aaa;}
  .kp-t .bar,.kp-c .bar{position:relative;display:block;height:5px;background:#eee;border-radius:3px;margin-top:2px;overflow:visible;}
  .kp-t .bar i,.kp-c .bar i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;}
  .kp-t .bar u{position:absolute;top:-2px;bottom:-2px;width:2px;background:#d4a017;}
  .kp-sheet .up{color:#1e8449;} .kp-sheet .dn{color:#c0392b;}
  .kp-two{display:flex;gap:6px;margin-top:6px;} .kp-box{flex:1;border:1.5px solid;border-radius:7px;padding:3px 7px 5px;}
  .kp-box h4{margin:2px 0 3px;border:none;background:none;padding:0;}
  .kp-box.ok{border-color:#58a06f;background:#f3faf5;} .kp-box.ng{border-color:#d9825b;background:#fdf5f0;}
  .kp-box > div{margin:2px 0;}
  .kp-sheet .tag{display:inline-block;border:1px solid #ccc;background:#fff;border-radius:10px;padding:0 6px;margin:1px 2px;font-size:0.902em;} .kp-sheet .tag small{color:#777;}
  .kp-next{font-weight:bold;color:#a04000;}
  .kp-cats{display:grid;grid-template-columns:repeat(3,1fr);gap:2px 10px;}
  .kp-c{display:grid;grid-template-columns:1.3em 1fr auto 18mm;align-items:center;gap:4px;font-size:0.924em;border-bottom:1px dotted #ddd;padding:1px 0;}
  .kp-c .mk{font-weight:900;text-align:center;} .kp-c .cn{padding-left:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;} .kp-c .bar{margin:0;}
  .kp-w{columns:2;column-gap:8mm;margin:2px 0 0;padding-left:2.2em;font-size:0.891em;}
  .kp-w li{break-inside:avoid;margin-bottom:2px;} .kp-w .wc{font-weight:bold;font-size:0.826em;} .kp-w .wa{color:#444;}
  .kp-units{display:grid;grid-template-columns:1fr 1fr;gap:1px 10px;}
  .kp-ur{display:grid;grid-template-columns:9em 1fr 5.2em 3.4em;align-items:center;gap:5px;font-size:.92em;border-bottom:1px dotted #ddd;padding:1px 0;}
  .kp-ur .cn{padding-left:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:bold;} .kp-ur .num{text-align:right;white-space:nowrap;}
  .kp-ur .lv{font-size:.9em;white-space:nowrap;} .kp-ur .bar{position:relative;display:block;height:4px;background:#eee;border-radius:3px;margin-top:1px;}
  .kp-ur .bar i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;} .kp-ur .bar u{position:absolute;top:-2px;bottom:-2px;width:2px;background:#d4a017;}
  .kp-foot{margin-top:6px;border-top:1px solid #ccc;padding-top:3px;font-size:0.815em;color:#666;}`;
  document.head.appendChild(s);
}

/* 本体から呼ぶもの */
window.ksCurrent = () => (ksT && ksT.cur) ? { kind:ksT.cur.kind, b:ksT.cur.b, ax:ksT.cur.ax, cat:ksT.cur.cat, a:ksT.cur.it.a, ans:ksT.cur.kind === 'input' ? ksT.cur.it.ans : ksT.cur.ans, parts:ksT.cur.it.parts, p:ksT.cur.it.p } : null;
window.ksBankInfo = () => { const B = ksBuildBank(); const o = { nGuess:B.nGuess, nCurSkip:B.nCurSkip, nEasy:B.nEasy }; KS_AXES.forEach(a => { o[a.k] = {}; B.byAxis[a.k].forEach(e => { const k = e.mg || e.kind; o[a.k][k] = (o[a.k][k] || 0) + 1; }); }); return o; };   // 動作確認用（今の問題の情報を読むだけ）
Object.assign(window, { ksShowStart, ksPickGrade, ksDropProgress, ksBegin, ksResume, ksChoose, ksSubmitInput, ksDontKnow, ksQuit,
  ksNext, ksShowResult, ksShowReview, ksShowHistory, ksPrintResult, ksJumpCard, ksGoTrain, KS_AXES,
  ksShowPrecise, ksSetScope, ksFinishEarly,
  ksSetOpt, ksChooseLabel, ksBsTap, ksSubmitBunsetsu, ksYjTap, ksYjUndo, ksSubmitYj, ksKtPick, ksKtSlot, ksSubmitKt });
})();
