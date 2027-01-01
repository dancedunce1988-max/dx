/* ================= 漢検対策モード（2026-12-31〜。8級〜2級） =================
   知識ドリルDX（kokugo_app.html）の中で動く。kokugo_app.htmlの関数・定数をそのまま使う：
   ・手書きの判定：kwsBuildKanjiData／kwsEvaluateCharacters／kwsProfile／kwsProfileSmall（漢字Questと同じ判定）
   ・効果音：kwsPlayCorrectSound／kwsPlayWrongSound
   ・復習：ReviewSystem（間隔反復。間違えた問題を5→15→30→60→100問後にもう一度出す）
   ・漢字Questのしくみ：間違い箱（3問以内に再出題・3個たまったら箱の中だけから出題・1回正解で消える）／
     一画目を表示（使うとダメージ半分）／5問連続正解で集中（ダメージ1.5倍）／ボスと戦う（敵の絵はMB_ENEMIES）／
     戦いのあとの「復習する」（間違えた問題を、全問正解するまで出し直す）
   級ごとの設定はKK_LEVELS（大問の並び・合格ライン・使う問題データ・記録の場所）。準2級・2級は kanken_p2_data.js（KANKEN_P2_DATA）・
   kanken_2_data.js（KANKEN_2_DATA）の問題に、下の級の問題も合わせて使う。
   データ：kanken3_data.js（KANKEN_LEVEL_CHARS・KANKEN3_DATA）。読み・部首・書き取りは
   kokugo_data.js／kanji_write_*のデータを、漢検の級でしぼって使う。
   記録：st.kanken3／st.kankenP2／st.kanken2（級ごと。hist＝問題ごとの記録とReviewSystemの段階／box＝分野ごとの間違い箱／
   recent＝分野ごとの直近の正誤／wins＝ボスを倒した回数／mocks＝模擬試験の結果）。
   ジャンルレベル（2026-12-31〜、教員の指示）：正解するたびに、その問題に合ったジャンルのレベルを＋1する
   （KK_GENRE_TABLE・kkGenreOf。分け方はメニューの「どのジャンルが上がる？」にも出す）。上げ方は文節斬り・返り点と同じく
   レベルアップの処理だけをその場で行う（st.lv[cat]++・totalLevelUps・10回ごとの挑戦チケット。kkLevelUp）。
   record()は呼ばない：本体の出題プールの解放や問題ごとの履歴（st.q）まで動かしてしまうため。まちがいでは下げない。
   当てずっぽう対策：その大問の直近の正答率が30％未満（10問以上答えたとき）のあいだは上げない（record()と同じ考え方）。
   手動解放モードにしているジャンルも上げない（record()と同じ）。 */

// 3級・4級の大問（本番の順。2026-12-31：漢字識別を加え、四字熟語を書き取り10問にした）
const KK_SECTIONS_3 = [
  { key:'yomi',   no:'一', name:'読み',           pts:1, full:30, mini:15, inst:'――線の漢字の読みを、ひらがなで書きなさい。' },
  { key:'douon',  no:'二', name:'同音・同訓異字', pts:2, full:15, mini:6,  inst:'――線のカタカナにあてはまる漢字を、ア〜オから一つ選びなさい。' },
  { key:'shiki',  no:'三', name:'漢字識別',       pts:2, full:5,  mini:3,  inst:'三つの□に共通して入る漢字を、ア〜コから一つ選んで、熟語を作りなさい。' },
  { key:'kousei', no:'四', name:'熟語の構成',     pts:2, full:10, mini:5,  inst:'熟語の構成のしかたを、ア〜オから一つ選びなさい。' },
  { key:'bushu',  no:'五', name:'部首',           pts:1, full:10, mini:5,  inst:'漢字の部首を選びなさい。' },
  { key:'taigi',  no:'六', name:'対義語・類義語', pts:2, full:10, mini:5,  inst:'下のひらがなを使って、対義語・類義語を漢字で書きなさい。' },
  { key:'okuri',  no:'七', name:'送りがな',       pts:2, full:5,  mini:3,  inst:'カタカナを、漢字一字と送りがな（ひらがな）に直しなさい。' },
  { key:'yoji',   no:'八', name:'四字熟語',       pts:2, full:10, mini:5,  inst:'カタカナを漢字二字に直して、四字熟語を完成させなさい。' },
  { key:'goji',   no:'九', name:'誤字訂正',       pts:2, full:5,  mini:3,  inst:'まちがって使われている漢字を見つけ、正しい漢字を書きなさい。' },
  { key:'kaki',   no:'十', name:'書き取り',       pts:2, full:20, mini:10, inst:'カタカナを漢字に直しなさい。' },
];
// 5級の大問（120問・200点）
const KK_SECTIONS_5 = [
  { key:'yomi',   no:'一', name:'読み',           pts:1, full:20, mini:10, inst:'――線の漢字の読みを、ひらがなで書きなさい。' },
  { key:'kakusu', no:'二', name:'筆順・画数',     pts:1, full:10, mini:6,  inst:'赤い画は何画目か、また総画数は何画か、数字で答えなさい。' },
  { key:'bushu',  no:'三', name:'部首と部首名',   pts:1, full:10, mini:6,  inst:'漢字の部首と部首名を選びなさい。' },
  { key:'okuri',  no:'四', name:'送りがな',       pts:2, full:5,  mini:3,  inst:'カタカナを、漢字一字と送りがな（ひらがな）に直しなさい。' },
  { key:'ontkun', no:'五', name:'音と訓',         pts:2, full:10, mini:5,  inst:'熟語の読みは、ア〜エのどの組み合わせになっているか選びなさい。' },
  { key:'yoji',   no:'六', name:'四字熟語',       pts:2, full:10, mini:5,  inst:'カタカナを漢字に直して、四字熟語を完成させなさい。' },
  { key:'taigi',  no:'七', name:'対義語・類義語', pts:2, full:10, mini:5,  inst:'下のひらがなを漢字に直して□に入れ、対義語・類義語を作りなさい。（ひらがなは一度だけ使う）' },
  { key:'saku',   no:'八', name:'熟語作り',       pts:2, full:5,  mini:3,  inst:'読みに合うように、□に入る漢字をア〜コから一つ選んで、熟語を作りなさい。' },
  { key:'kousei', no:'九', name:'熟語の構成',     pts:2, full:10, mini:5,  inst:'熟語の構成のしかたを、ア〜オから一つ選びなさい。' },
  { key:'douon',  no:'十', name:'同じ読みの漢字', pts:2, full:10, mini:6,  inst:'――線のカタカナを漢字に直しなさい。（同じ読みの2問1組）' },
  { key:'kaki',   no:'十一', name:'書き取り',     pts:2, full:20, mini:10, inst:'カタカナを漢字に直しなさい。' },
];
// 準2級・2級の大問（本番の順。同音・同訓異字は選ぶのではなく書く・同じ読みの2問1組。書き取りは25問）
// 2026年度第1回から、（二）は部首にかわって「音読みと訓読み」（一つの漢字の音読みと訓読みを両方答える・10問）になった
const KK_SECTIONS_HI = [
  { key:'yomi',   no:'一', name:'読み',           pts:1, full:30, mini:15, inst:'――線の漢字の読みを、ひらがなで書きなさい。' },
  { key:'onkun',  no:'二', name:'音読みと訓読み', pts:1, full:10, mini:5,  inst:'漢字の音読みをカタカナで、訓読みをひらがな（送りがなもつける）で書きなさい。' },
  { key:'kousei', no:'三', name:'熟語の構成',     pts:2, full:10, mini:5,  inst:'熟語の構成のしかたを、ア〜オから一つ選びなさい。' },
  { key:'yoji',   no:'四', name:'四字熟語',       pts:2, full:15, mini:7,  inst:'カタカナを漢字二字に直しなさい。／意味にあうものを選びなさい。' },
  { key:'taigi',  no:'五', name:'対義語・類義語', pts:2, full:10, mini:5,  inst:'下のひらがなを使って、対義語・類義語を漢字で書きなさい。' },
  { key:'douon',  no:'六', name:'同音・同訓異字', pts:2, full:10, mini:6,  inst:'――線のカタカナを漢字に直しなさい。（同じ読みの2問1組）' },
  { key:'goji',   no:'七', name:'誤字訂正',       pts:2, full:5,  mini:3,  inst:'まちがって使われている漢字を見つけ、正しい漢字を書きなさい。' },
  { key:'okuri',  no:'八', name:'送りがな',       pts:2, full:5,  mini:3,  inst:'カタカナを、漢字一字と送りがな（ひらがな）に直しなさい。' },
  { key:'kaki',   no:'九', name:'書き取り',       pts:2, full:25, mini:12, inst:'カタカナを漢字に直しなさい。' },
];
// 8級の大問（150点・検定時間40分・合格80％）。小学3年生が読めるように、指示はやさしい言葉で
const KK_SECTIONS_8 = [
  { key:'yomi',   no:'一', name:'読み',             pts:1, full:30, mini:15, inst:'――せんの漢字の読みがなを、ひらがなで書きましょう。' },
  { key:'kakusu', no:'二', name:'書き順（筆順）',   pts:1, full:10, mini:5,  inst:'赤いところは、何画目に書きますか。数字で答えましょう。' },
  { key:'taigi',  no:'三', name:'反対の意味のことば', pts:2, full:5, mini:3, inst:'上のことばと反対の意味のことばを、下のひらがなを使って漢字で書きましょう。' },
  { key:'bushu',  no:'四', name:'同じ部首の漢字',   pts:2, full:10, mini:5,  inst:'上の漢字と同じ部首の漢字を、ア〜エから一つえらびましょう。' },
  { key:'douon',  no:'五', name:'同じ読みの漢字',   pts:2, full:10, mini:6,  inst:'――せんのカタカナを漢字になおしましょう。（同じ読みの2問1組）' },
  { key:'okuri',  no:'六', name:'漢字と送りがな',   pts:2, full:5,  mini:3,  inst:'カタカナを、漢字一字と送りがな（ひらがな）になおしましょう。' },
  { key:'yomi2',  no:'七', name:'同じ漢字の読み',   pts:1, full:10, mini:6,  inst:'同じ漢字の、ちがう読み方です。――せんの読みがなを書きましょう。（2問1組）' },
  { key:'kaki',   no:'八', name:'書き取り',         pts:2, full:20, mini:10, inst:'カタカナを漢字になおしましょう。' },
];
// 7級の大問（200点・検定時間60分・合格70％）
const KK_SECTIONS_7 = [
  { key:'yomi',   no:'一', name:'読み',             pts:1, full:20, mini:10, inst:'――線の漢字の読みがなを、ひらがなで書きましょう。' },
  { key:'yomi2',  no:'二', name:'同じ漢字の読み',   pts:1, full:10, mini:6,  inst:'同じ漢字の、ちがう読み方です。――線の読みがなを書きましょう。（2問1組）' },
  { key:'erabi',  no:'三', name:'漢字えらび',       pts:2, full:10, mini:6,  inst:'――線のカタカナにあう漢字を、ア〜ウから一つえらびましょう。（同じ読みの2問1組）' },
  { key:'kakusu', no:'四', name:'筆順・画数',       pts:1, full:10, mini:6,  inst:'赤い画は何画目か、また総画数は何画か、数字で答えましょう。' },
  { key:'ontkun', no:'五', name:'音読み・訓読み',   pts:2, full:10, mini:5,  inst:'熟語の読みは、ア〜エのどの組み合わせになっていますか。' },
  { key:'taigi',  no:'六', name:'対義語',           pts:2, full:5,  mini:3,  inst:'上のことばと反対の意味のことば（対義語）になるように、下のひらがなを漢字に直して□に入れましょう。' },
  { key:'okuri',  no:'七', name:'漢字と送りがな',   pts:2, full:7,  mini:4,  inst:'カタカナを、漢字一字と送りがな（ひらがな）になおしましょう。' },
  { key:'bushu',  no:'八', name:'同じ部首の漢字',   pts:2, full:10, mini:5,  inst:'上の漢字と同じ部首の漢字を、ア〜エから一つえらびましょう。' },
  { key:'douon',  no:'九', name:'同じ読みの漢字',   pts:2, full:8,  mini:4,  inst:'――線のカタカナを漢字になおしましょう。（同じ読みの2問1組）' },
  { key:'saku',   no:'十', name:'熟語作り',         pts:2, full:10, mini:5,  inst:'読みに合うように、□に入る漢字をア〜コから一つえらんで、熟語を作りましょう。' },
  { key:'kaki',   no:'十一', name:'書き取り',       pts:2, full:20, mini:10, inst:'カタカナを漢字になおしましょう。' },
];
// 6級の大問（200点・検定時間60分・合格70％）
const KK_SECTIONS_6 = [
  { key:'yomi',   no:'一', name:'読み',             pts:1, full:20, mini:10, inst:'――線の漢字の読みを、ひらがなで書きなさい。' },
  { key:'kakusu', no:'二', name:'筆順・画数',       pts:1, full:10, mini:6,  inst:'赤い画は何画目か、また総画数は何画か、数字で答えなさい。' },
  { key:'bushu',  no:'三', name:'部首と部首名',     pts:1, full:10, mini:6,  inst:'漢字の部首と部首名を選びなさい。' },
  { key:'okuri',  no:'四', name:'送りがな',         pts:2, full:5,  mini:3,  inst:'カタカナを、漢字一字と送りがな（ひらがな）に直しなさい。' },
  { key:'ontkun', no:'五', name:'音と訓',           pts:2, full:10, mini:5,  inst:'熟語の読みは、ア〜エのどの組み合わせになっているか選びなさい。' },
  { key:'taigi',  no:'六', name:'対義語・類義語',   pts:2, full:10, mini:5,  inst:'下のひらがなを漢字に直して□に入れ、対義語・類義語を作りなさい。（ひらがなは一度だけ使う）' },
  { key:'douon',  no:'七', name:'同じ読みの漢字',   pts:2, full:9,  mini:5,  inst:'――線のカタカナを漢字に直しなさい。（同じ読みの組）' },
  { key:'saku',   no:'八', name:'熟語作り',         pts:2, full:6,  mini:3,  inst:'読みに合うように、□に入る漢字をア〜コから一つ選んで、熟語を作りなさい。' },
  { key:'sanji',  no:'九', name:'三字熟語',         pts:2, full:10, mini:5,  inst:'カタカナを漢字一字に直して、三字熟語を完成させなさい。' },
  { key:'kousei', no:'十', name:'熟語の構成',       pts:2, full:10, mini:5,  inst:'熟語の構成のしかたを、ア〜オから一つ選びなさい。' },
  { key:'kaki',   no:'十一', name:'書き取り',       pts:2, full:20, mini:10, inst:'カタカナを漢字に直しなさい。' },
];
/* 級ごとの設定。order＝その級までにふくまれる配当表の級（やさしい順）。
   tier：その級の字をふくむ問題＝3、一つ下の級の字＝4、それより下＝5（模試で「その級の字」を中心に出すのに使う） */
let KK_ITEMS = null;   // id → 問題（今の級のもの）
let KK_POOL = null;    // 分野 → 問題idの配列（練習で出すもの）
const KK_ALL_DATA = ['KANKEN_678_DATA', 'KANKEN_5_DATA', 'KANKEN_4_DATA', 'KANKEN3_DATA', 'KANKEN_P2_DATA', 'KANKEN_2_DATA', 'KANKEN_ADD_DATA', 'KANKEN_MOCK_ADD_DATA', 'KANKEN_MOCK_ADD2_DATA'];
/* max＝満点・mins＝検定時間（分。8〜10級は40分、7級より上は60分）・easy＝読み・書き取りで出さない「やさしすぎる字」の級
   （その級の受検者にとって、もう問われない字だけでできた言葉）・bname＝部首名も問う（5級・6級）・nakama＝同じ部首の漢字をえらぶ（7級・8級）・
   kakuOrder＝筆順（何画目）だけを問う（8級）・taiOne＝対義語・類義語は答えの一字を□に入れる（5〜7級。kanken_taigi_one.js）・taiOnly＝対義語だけ（7級・8級）・lowTier＝模試の読み・書き取りを、ほぼその級の字で出す */
const KK_LEVELS = {
  '8':  { key:'8',  name:'8級',  store:'kanken8',  sections:KK_SECTIONS_8,  pass:0.8, below:'9', max:150, mins:40, easy:[],
          nakama:true, kakuOrder:true, taiOnly:true, lowTier:true, kid:true,
          desc:'小学校3年生修了程度（440字）。150点満点・検定時間40分・合格のめやすは120点（80％）。' },
  '7':  { key:'7',  name:'7級',  store:'kanken7',  sections:KK_SECTIONS_7,  pass:0.7, below:'8', max:200, mins:60, easy:['10'],
          nakama:true, taiOnly:true, lowTier:true, kid:true, taiOne:true,
          desc:'小学校4年生修了程度（642字。都道府県名の字をふくむ）。200点満点・検定時間60分・合格のめやすは140点（70％）。' },
  '6':  { key:'6',  name:'6級',  store:'kanken6',  sections:KK_SECTIONS_6,  pass:0.7, below:'7', max:200, mins:60, easy:['10','9'],
          bname:true, lowTier:true, taiOne:true,
          desc:'小学校5年生修了程度（835字）。200点満点・検定時間60分・合格のめやすは140点（70％）。' },
  '5':  { key:'5',  name:'5級',  store:'kanken5',  sections:KK_SECTIONS_5,  pass:0.7, below:'6', max:200, mins:60, easy:['10','9'], bname:true, taiOne:true,
          desc:'小学校6年生修了程度（小学校で習う漢字1026字）。200点満点・検定時間60分・合格のめやすは140点（70％）。' },
  '4':  { key:'4',  name:'4級',  store:'kanken4',  sections:KK_SECTIONS_3,  pass:0.7, below:'5', max:200, mins:60, easy:['10','9','8'],
          desc:'中学校在学程度。200点満点・検定時間60分・合格のめやすは140点（70％）。' },
  '3':  { key:'3',  name:'3級',  store:'kanken3',  sections:KK_SECTIONS_3,  pass:0.7, below:'4', max:200, mins:60, easy:['10','9','8'],
          desc:'中学校卒業程度。200点満点・検定時間60分・合格のめやすは140点（70％）。' },
  'p2': { key:'p2', name:'準2級', store:'kankenP2', sections:KK_SECTIONS_HI, pass:0.7, below:'3', max:200, mins:60, easy:['10','9','8'],
          desc:'高校在学程度。200点満点・検定時間60分・合格のめやすは140点（70％）。同音・同訓異字は書いて答えます。' },
  '2':  { key:'2',  name:'2級',  store:'kanken2',  sections:KK_SECTIONS_HI, pass:0.8, below:'p2', max:200, mins:60, easy:['10','9','8'],
          desc:'高校卒業・大学・一般程度（常用漢字すべて）。200点満点・検定時間60分・合格のめやすは160点（80％）。' },
};
const KK_LV_TABS = ['8', '7', '6', '5', '4', '3', 'p2', '2'];
const KK_LV_ORDER = ['10','9','8','7','6','5','4','3','p2','2'];
let kkLv = '3';
let KK_SECTIONS = KK_SECTIONS_3;
let KK_SEC = {};
let KK_PASS_RATE = 0.7;            // 合格のめやす（3級・準2級は70％、2級は80％）
function kkCfg(){ return KK_LEVELS[kkLv]; }
// 級を切りかえる（大問の並び・配点・合格ライン・問題のプールを入れかえる）
function kkSetLevel(lv){
  if(!KK_LEVELS[lv]) lv = '3';
  if(lv !== kkLv || !Object.keys(KK_SEC).length){
    kkLv = lv;
    KK_SECTIONS = KK_LEVELS[lv].sections;
    KK_SEC = {}; KK_SECTIONS.forEach((x, i) => { x.idx = i; KK_SEC[x.key] = x; });
    KK_PASS_RATE = KK_LEVELS[lv].pass;
    KK_FULL_MAX = KK_LEVELS[lv].max || 200;
    KK_MOCK_MINUTES = kkMockMinutes(KK_LEVELS[lv]);
    KK_ITEMS = null; KK_POOL = null;
  }
}
let KK_FULL_MAX = 200;                     // 満点（8級は150点）
let KK_MOCK_MINUTES = { full:60, mini:30 };  // 本番の検定時間（8級は40分）。ミニは、点数の割合で時間も同じ割合にする（ペースの練習になるように）
function kkMockMinutes(cfg){
  const full = cfg.mins || 60;
  const pf = cfg.sections.reduce((a, x) => a + x.pts * x.full, 0), pm = cfg.sections.reduce((a, x) => a + x.pts * x.mini, 0);
  return { full, mini:Math.max(10, Math.round(full * pm / pf / 5) * 5) };
}
kkSetLevel('3');
const KK_KOUSEI_TYPES = [
  { k:'ア', t:'同じような意味の漢字を重ねたもの（例：岩石）' },
  { k:'イ', t:'反対または対応の意味を表す字を重ねたもの（例：高低）' },
  { k:'ウ', t:'上の字が下の字を修飾しているもの（例：洋画）' },
  { k:'エ', t:'下の字が上の字の目的語・補語になっているもの（例：着席）' },
  { k:'オ', t:'上の字が下の字の意味を打ち消しているもの（例：非常）' },
];
const KK_KANA = ['ア','イ','ウ','エ','オ','カ','キ','ク','ケ','コ'];
// 練習（分野別対策）：1回10問でボスと戦う
const KK_SESSION_LEN = 10;
const KK_BOSS_HP = 80;
const KK_DMG = 12;
const KK_FOCUS_COUNT = 5;          // 漢字Questと同じ：5問連続正解で集中（1.5倍）
const KK_FOCUS_MULT = 1.5;
const KK_HINT_MULT = 0.5;          // 漢字Questと同じ：一画目を表示した問題はダメージ半分
const KK_WB_GAP = 2;               // 漢字Questの間違い箱と同じ：答えた直後にn+1になるので、n+2＝3問目に出す
const KK_WB_ONLY = 3;              // 箱に3個たまったら、箱の中からしか出題しない
const KK_RECENT_N = 20;            // 分野ごとの推定得点に使う、直近の正誤の数
const KK_LV_GUARD_MIN = 10;        // 当てずっぽう対策：この数以上答えていて、
const KK_LV_GUARD_ACC = 0.3;       // 直近の正答率がこれ未満なら、ジャンルレベルを上げない

/* ---------- 漢検の大問 → 上がるジャンル ----------
   ・読み　　　　　　　→ 漢字の読み（kanji_yomi）
   ・同音・同訓異字　　→ 同音異字・同訓異字・誤字訂正（kanji_shiwake）
   ・部首　　　　　　　→ 部首（busyu）
   ・熟語の構成　　　　→ 熟語の構成（jukugo）
   ・四字熟語　　　　　→ 四字熟語（yoji）。書き取りの問題も意味の問題も、四字熟語を知っているかを問うものなので同じ
   ・対義語・類義語　　→ 対義語の問題は対義語（taigigo）、類義語の問題は類義語（ruigigo）に分ける
   ・送りがな　　　　　→ 送り仮名（okurigana）
   ・誤字訂正　　　　　→ 同音異字・同訓異字・誤字訂正（kanji_shiwake）
   ・書き取り　　　　　→ 問題の出どころの書き取りデータで分ける：小学校の漢字（kwe…）は「書く 小学校」（kws_elem）、
   　　　　　　　　　　　中学校の漢字（kwc…）は「書く 中学校」（kws_chugaku）、高校入試頻出（kw…）は「書く 入試200」（kws_exam） */
const KK_GENRE_TABLE = [
  { sec:'yomi',   label:'読み',               cats:['kanji_yomi'] },
  { sec:'yomi2',  label:'同じ漢字の読み',     cats:['kanji_yomi'] },
  { sec:'ontkun', label:'音と訓',             cats:['kanji_yomi'] },
  { sec:'erabi',  label:'漢字えらび',         cats:['kanji_shiwake'] },
  { sec:'sanji',  label:'三字熟語',           cats:['jukugo'] },
  { sec:'kakusu', label:'筆順・画数',         cats:['kws_elem'] },
  { sec:'shiki',  label:'漢字識別',           cats:['jukugo'] },
  { sec:'saku',   label:'熟語作り',           cats:['jukugo'] },
  { sec:'douon',  label:'同音・同訓異字',     cats:['kanji_shiwake'] },
  { sec:'bushu',  label:'部首',               cats:['busyu'] },
  { sec:'onkun',  label:'音読みと訓読み',     cats:['kanji_yomi'] },
  { sec:'kousei', label:'熟語の構成',         cats:['jukugo'] },
  { sec:'yoji',   label:'四字熟語（書き・意味）', cats:['yoji'] },
  { sec:'taigi',  label:'対義語・類義語',     cats:['taigigo','ruigigo'], note:'対義語の問題は「対義語」、類義語の問題は「類義語」' },
  { sec:'okuri',  label:'送りがな',           cats:['okurigana'] },
  { sec:'goji',   label:'誤字訂正',           cats:['kanji_shiwake'] },
  { sec:'kaki',   label:'書き取り',           cats:['kws_elem','kws_chugaku','kws_exam'], note:'小学校で習う漢字は「書く 小学校」、中学校の漢字は「書く 中学校」、高校入試頻出の言葉は「書く 入試200」' },
];
const KK_GENRE_NAME = { kws_exam:'書く 入試200', kws_elem:'書く 小学校', kws_chugaku:'書く 中学校' };
function kkGenreOf(it){
  switch(it.sec){
    case 'yomi': case 'yomi2': case 'ontkun': case 'onkun': return 'kanji_yomi';
    case 'erabi': return 'kanji_shiwake';
    case 'sanji': return 'jukugo';
    case 'kakusu': return 'kws_elem';
    case 'shiki': case 'saku': return 'jukugo';
    case 'douon': return 'kanji_shiwake';
    case 'bushu': return 'busyu';
    case 'kousei': return 'jukugo';
    case 'yoji': return 'yoji';
    case 'taigi': return it.tt === '対' ? 'taigigo' : 'ruigigo';
    case 'okuri': return 'okurigana';
    case 'goji': return 'kanji_shiwake';
    case 'kaki':
      if(!it.srcId) return null;
      if(it.srcId.indexOf('kwe') === 0) return 'kws_elem';
      if(it.srcId.indexOf('kwc') === 0) return 'kws_chugaku';
      return 'kws_exam';
  }
  return null;
}
function kkGenreName(cat){ return KK_GENRE_NAME[cat] || (typeof CATS !== 'undefined' && CATS[cat] && CATS[cat].name) || cat; }
// レベルアップの処理だけを行う（record()の中のレベルアップと同じ：st.lv・totalLevelUps・10回ごとの挑戦チケット）。保存は呼び出し側
function kkLevelUp(st, cat){
  if(!cat || !st.lv || typeof st.lv[cat] !== 'number') return { ok:false, reason:'none' };
  if(typeof isManualUnlock === 'function' && isManualUnlock(st, cat)) return { ok:false, reason:'manual', cat };
  if(st.lv[cat] >= MAX_CAT_LV) return { ok:false, reason:'max', cat };
  const before = titleOf(st.lv[cat]);
  st.lv[cat]++;
  st.totalLevelUps = (st.totalLevelUps || 0) + 1;
  let ticket = false;
  if(st.totalLevelUps % 10 === 0){ st.bossTickets = (st.bossTickets || 0) + 1; ticket = true; }
  const after = titleOf(st.lv[cat]);
  return { ok:true, cat, lv:st.lv[cat], evolved: after.name !== before.name ? after : null, ticket };
}
// その場で知らせる（画面上部に少しのあいだ出す）
function kkLvToast(lr){
  if(!lr || !lr.ok) return;
  const el = document.createElement('div');
  el.className = 'kk-lvtoast';
  el.innerHTML = `📈 ジャンル「${kkEsc(kkGenreName(lr.cat))}」<b>Lv.${lr.lv}</b> にUP！`
    + (lr.evolved ? `<br>${lr.evolved.icon || '🎉'} 称号が「${kkEsc(lr.evolved.name)}」に！` : '')
    + (lr.ticket ? '<br>🎫 挑戦チケットを1枚ゲット' : '');
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}
// 練習・復習で答えたとき：上の知らせ＋答えの説明の下にも1行
function kkLvNote(lr){
  if(!lr) return;
  const fb = document.getElementById('kkFeedback');
  if(lr.ok){
    kkLvToast(lr);
    if(fb) fb.insertAdjacentHTML('beforeend', `<div class="kk-lvline">📈 ジャンル「${kkEsc(kkGenreName(lr.cat))}」が <b>Lv.${lr.lv}</b> に上がった！${lr.evolved ? `　${lr.evolved.icon || '🎉'} 称号「${kkEsc(lr.evolved.name)}」` : ''}</div>`);
  }else if(fb && lr.reason === 'guard'){
    fb.insertAdjacentHTML('beforeend', `<div class="kk-lvline kk-lvline-off">正答率が低いあいだは、ジャンルのレベルは上がりません。1問ずつ、よく考えて答えよう。</div>`);
  }else if(fb && lr.reason === 'manual'){
    fb.insertAdjacentHTML('beforeend', `<div class="kk-lvline kk-lvline-off">「${kkEsc(kkGenreName(lr.cat))}」は手動解放モードなので、レベルは上がりません。</div>`);
  }
}
// 何回か分のレベルアップをまとめて知らせる文（結果画面用）
function kkGainsHtml(g){
  const keys = Object.keys(g.up || {});
  let html = '';
  if(keys.length){
    html += `<div class="kk-gains"><div class="kk-gains-h">📈 ジャンルレベルUP！</div>${keys.map(c => `<span>「${kkEsc(kkGenreName(c))}」<b>＋${g.up[c]}</b>（Lv.${g.lv[c]}）</span>`).join('')}`
      + (g.evolved && g.evolved.length ? `<div>${g.evolved.map(e => `${e.icon || '🎉'} 「${kkEsc(kkGenreName(e.cat))}」の称号が「${kkEsc(e.name)}」に！`).join('<br>')}</div>` : '')
      + (g.tickets ? `<div>🎫 挑戦チケット ＋${g.tickets}枚</div>` : '') + `</div>`;
  }
  const blocked = [];
  if(g.guard && g.guard.length) blocked.push(`正答率が低いあいだは上がりません（${[...new Set(g.guard)].map(s => KK_SEC[s].name).join('・')}）`);
  if(g.manual && g.manual.length) blocked.push(`手動解放モードのジャンルは上がりません（${[...new Set(g.manual)].map(kkGenreName).join('・')}）`);
  if(!keys.length && !blocked.length) html += `<div class="kk-gains kk-gains-none">正解すると、問題に合ったジャンルのレベルが上がります。</div>`;
  if(blocked.length) html += `<div class="kk-gains kk-gains-none">${blocked.join('<br>')}</div>`;
  return html;
}
function kkNewGains(){ return { up:{}, lv:{}, evolved:[], tickets:0, guard:[], manual:[] }; }
function kkAddGain(g, lr, sec){
  if(!g || !lr) return;
  if(lr.ok){
    g.up[lr.cat] = (g.up[lr.cat] || 0) + 1; g.lv[lr.cat] = lr.lv;
    if(lr.evolved) g.evolved.push({ cat:lr.cat, name:lr.evolved.name, icon:lr.evolved.icon });
    if(lr.ticket) g.tickets++;
  }else if(lr.reason === 'guard') g.guard.push(sec);
  else if(lr.reason === 'manual') g.manual.push(lr.cat);
}

/* ---------- 小さな道具 ---------- */
function kkEsc(s){ return (typeof esc === 'function') ? esc(s) : String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;'); }
function kkShuffleSeed(a, seed){ a = a.slice(); let x = (seed >>> 0) || 1; for(let i = a.length - 1; i > 0; i--){ x = (x * 1103515245 + 12345) >>> 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function kkShuffle(a){ a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function kkSample(a, n){ return kkShuffle(a).slice(0, n); }
function kkHash(s){ let h = 5381; for(let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function kkHira(s){ return String(s || '').replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)); }
function kkNormYomi(s){ return kkHira(s).replace(/[\s　・、。]/g, ''); }
function kkIsKanji(c){ return /[\u4e00-\u9fff々]/.test(c); }
// 《カタカナ》の部分に下線を引く（問題文の表示用）
function kkMarkHtml(s){ return kkEsc(s).replace(/《(.+?)》/g, '<u class="kk-tg">$1</u>'); }

/* ---------- 漢検の級 ---------- */
let KK_LEVEL = null; // 字 → '10'〜'3'・'p2'・'2'
function kkLevelOf(c){
  if(!KK_LEVEL){
    KK_LEVEL = {};
    const src = window.KANKEN_LEVEL_CHARS || {};
    Object.keys(src).forEach(lv => { for(const c of src[lv]) KK_LEVEL[c] = lv; });
  }
  return KK_LEVEL[c];
}
const KK_UPTO3 = new Set(['10','9','8','7','6','5','4','3']);
function kkWithin3(word){ return [...word].filter(kkIsKanji).every(c => c === '々' || KK_UPTO3.has(kkLevelOf(c))); }
// その級までの字だけでできているか
function kkWithinLv(word, lv){
  const max = KK_LV_ORDER.indexOf(lv);
  return [...word].filter(kkIsKanji).every(c => { if(c === '々') return true; const l = kkLevelOf(c); return l != null && KK_LV_ORDER.indexOf(l) <= max; });
}
// 今の級から見た、ことばの段階（3＝その級の字をふくむ／4＝一つ下の級の字をふくむ／5＝それより下）
function kkTierOf(word){
  const c = kkCfg();
  return kkHasLevel(word, c.key) ? 3 : kkHasLevel(word, c.below) ? 4 : 5;
}
function kkHasLevel(word, lv){ return [...word].some(c => kkLevelOf(c) === lv); }
function kkAllEasy(word){ const e = kkCfg().easy || ['10','9','8']; return e.length > 0 && [...word].filter(kkIsKanji).every(c => e.includes(kkLevelOf(c))); }

/* ---------- 手書き：字ごとの筆順データ（小学校1026字＋中学校1110字ぶん）から、どんな言葉でも組み立てる ---------- */
let KK_STROKES = null;
function kkStrokeMap(){
  if(KK_STROKES) return KK_STROKES;
  KK_STROKES = {};
  [window.KANJI_WRITE_ELEM_STROKE_DATA, window.KANJI_WRITE_CHUGAKU_STROKE_DATA, window.KANJI_WRITE_STROKE_DATA].forEach(src => {
    if(!src) return;
    Object.keys(src).forEach(id => {
      const e = src[id];
      const ks = [...e.kanji];
      if(ks.length !== e.chars.length) return;
      ks.forEach((c, i) => { if(!KK_STROKES[c]) KK_STROKES[c] = e.chars[i]; });
    });
  });
  return KK_STROKES;
}
function kkCanWrite(word){ const m = kkStrokeMap(); return [...word].every(c => !!m[c]); }
const kkKdataCache = {};
function kkKdata(word){
  if(kkKdataCache[word]) return kkKdataCache[word];
  if(!kwsHiddenSvgEl){
    kwsHiddenSvgEl = document.createElementNS(KWS_NS, 'svg');
    kwsHiddenSvgEl.setAttribute('width', '0');
    kwsHiddenSvgEl.setAttribute('height', '0');
    kwsHiddenSvgEl.style.position = 'absolute';
    kwsHiddenSvgEl.style.visibility = 'hidden';
    document.body.appendChild(kwsHiddenSvgEl);
  }
  const m = kkStrokeMap();
  const raw = { w: { kanji: word, chars: [...word].map(c => m[c]) } };
  kkKdataCache[word] = kwsBuildKanjiData(raw).w;
  return kkKdataCache[word];
}

/* ---------- 問題の組み立て（はじめて開いたときに1回だけ） ---------- */
// 四字熟語の一言知識（kanken_yoji_notes.js。なぜその字を使うのか・由来）
// 例文（kanken_reibun.js）：ことばの意味がわからない学習者のために、使い方を一文で見せる
function kkReibunWords(it){
  const id = it.id || '', m = id.match(/^(k|ok|s3|jw|jm):(.+)$/);
  if(m) return [m[2]];
  if(id.startsWith('t:') && it.word) return [it.word, id.slice(2 + it.word.length)];
  return it.word ? [it.word] : [];
}
function kkReibunHtml(it){
  const R = window.KANKEN_REIBUN || {}, Y = window.KANKEN_YOJI_YOMI || {};
  let h = '';
  const yw = it.sec === 'yoji' && it.word;
  if(yw && Y[yw]) h += `<div class="kk-rei"><span class="kk-rei-h">読み</span>${kkEsc(yw)}（${kkEsc(Y[yw])}）</div>`;
  kkReibunWords(it).forEach(w => {
    const s = R[w]; if(!s) return;
    h += `<div class="kk-rei"><span class="kk-rei-h">📝 例文</span>${kkEsc(s).split(kkEsc(w)).join(`<b>${kkEsc(w)}</b>`)}</div>`;
  });
  return h;
}
function kkYojiYomiHtml(w){ const y = (window.KANKEN_YOJI_YOMI || {})[w]; return y ? `<div class="kk-yoji-yomi">${kkEsc(y)}</div>` : ''; }
function kkYojiNote(w){ const n = (window.KANKEN_YOJI_NOTES || {})[w]; return n ? '\n💡 ' + n : ''; }
function kkBuild(){
  if(KK_ITEMS) return;
  KK_ITEMS = {}; KK_POOL = {};
  KK_SECTIONS.forEach(s => KK_POOL[s.key] = []);
  const add = it => { if(KK_ITEMS[it.id] || !KK_POOL[it.sec]) return; KK_ITEMS[it.id] = it; KK_POOL[it.sec].push(it.id); };
  const QD = (window.QUESTION_DATA && window.QUESTION_DATA.cats) || {};
  const cfg = kkCfg(), lv = cfg.key;
  const within = w => kkWithinLv(w, lv);
  const has = k => !!KK_SEC[k];
  // 使う問題データ：その級のもの → ほかの級のもの（その級までの字だけでできた問題を使う）。
  // 段階（tier）は問題の中の字で決める：その級の字をふくむ＝3、一つ下の級の字＝4、それより下＝5
  const ownName = { '8':'KANKEN_678_DATA', '7':'KANKEN_678_DATA', '6':'KANKEN_678_DATA', '5':'KANKEN_5_DATA', '4':'KANKEN_4_DATA', '3':'KANKEN3_DATA', 'p2':'KANKEN_P2_DATA', '2':'KANKEN_2_DATA' }[lv];
  const sets = [ownName].concat(KK_ALL_DATA.filter(n => n !== ownName)).map(n => window[n] || {});
  const choiceDouon = KK_SEC.douon && KK_SEC.douon.inst.indexOf('ア〜オ') >= 0; // 3級・4級：5択の3問1組
  const words2 = new Set(); // 漢字識別・熟語作りに使う二字熟語
  const word2 = w => { if(w && w.length === 2 && [...w].every(c => kkIsKanji(c) && c !== '々') && within(w)) words2.add(w); };
  const yomiOf = {};       // 二字熟語 → 読み（熟語作り用）
  const kakiWords = new Set(); // 書き取りの例文に出てくる二字熟語（よく使う言葉として、漢字識別・熟語作りで先に使う）

  // （一）読み：既存の「漢字の読み」から、その級までの字だけでできた言葉（2級は kanken_2_data.js の読みも）
  const seenYomi = new Set();
  sets.forEach(X => (X.yomi || []).forEach(y => {
    if(!within(y.s)) return;
    const m = y.s.match(/［(.+?)］/); if(!m) return;
    word2(m[1]);
    add({ id:'yy:' + kkHash(y.s), sec:'yomi', type:'yomi', tier:kkTierOf(m[1]), word:m[1], ans:y.ans,
      html: kkEsc(y.s).replace(/［(.+?)］/, '<u class="kk-tg">$1</u>') });
  }));
  // 読みの追加（kanken_yomi_add.js）：まだなかった音訓と、特別な読み（高校で習う読み・熟字訓）。lvの級より上だけで出し、その級ではその級の問題（tier 3）として扱う
  ((window.KANKEN_YOMI_ADD_DATA || {}).yomi || []).forEach(y => {
    if(y.lv && KK_LV_ORDER.indexOf(lv) < KK_LV_ORDER.indexOf(y.lv)) return;
    if(!within(y.s)) return;
    const m = y.s.match(/［(.+?)］/); if(!m) return;
    word2(m[1]);
    const T = y.lv ? (y.lv === lv ? 3 : y.lv === cfg.below ? 4 : 5) : kkTierOf(m[1]);
    add({ id:'ya:' + kkHash(y.s), sec:'yomi', type:'yomi', tier:Math.min(T, kkTierOf(m[1])), word:m[1], ans:y.ans,
      html: kkEsc(y.s).replace(/［(.+?)］/, '<u class="kk-tg">$1</u>') });
  });
  ((QD.kanji_yomi && QD.kanji_yomi.items) || []).forEach(q => {
    const m = q.q.match(/\[(.+?)\]/);
    if(!m || !q.ans || !q.ans.length) return;
    const w = m[1];
    if(!within(w)) return;
    word2(w);
    if(w.length === 2 && !yomiOf[w] && /^[ぁ-ん]+$/.test(q.ans[0])) yomiOf[w] = q.ans[0];
    if(kkAllEasy(w)) return;
    if(seenYomi.has(q.q)) return; seenYomi.add(q.q);
    add({ id:'y:' + kkHash(q.q), sec:'yomi', type:'yomi', tier:kkTierOf(w), word:w, ans:q.ans,
      html: kkEsc(q.q).replace(/\[(.+?)\]/, '<u class="kk-tg">$1</u>') });
  });

  // 同音・同訓異字
  sets.forEach((X, si) => (X.douon || []).forEach((g, gi) => {
    const grp = `${si}:${gi}`;
    if(choiceDouon){
      // 3級・4級：5択の組（選択肢もその級までの字）
      if(!g.opts || !within(g.opts.join(''))) return;
      g.qs.forEach((q, qi) => { if(within(q.s + q.w)) add({ id:`d:${si}:${gi}:${qi}`, sec:'douon', type:'choice', group:grp, mock:true, tier:kkTierOf(q.a),
        html: kkMarkHtml(q.s), opts:g.opts.slice(), a:g.opts.indexOf(q.a), labels:'kana',
        ansText:`${q.a}（${q.w}）`, e:q.e || '' }); });
    }else{
      // 5級・準2級・2級：カタカナを漢字一字で書く。同じ読みの組ごとにまとめる
      g.qs.forEach((q, qi) => {
        if(!kkCanWrite(q.a) || !within(q.s + q.w)) return;
        const others = g.qs.filter(o => o !== q).map(o => o.a);
        add({ id:`dw:${si}:${gi}:${qi}`, sec:'douon', type:'write', group:grp, mock:true, tier:kkTierOf(q.a),
          target:q.a, html: kkMarkHtml(q.s), prompt:'カタカナにあてはまる漢字一字を書こう',
          ansText:`${q.a}（${q.w}）`, e:(q.e ? q.e + '　' : '') + (others.length ? `同じ読みの「${others.join('・')}」とまちがえないように。` : '') });
      });
    }
  }));
  // 本番で選んで答える級（3級・4級）だけ：ほかの級は本番が「書いて答える」形なので、形のちがう問題は出さない
  if(choiceDouon) ((QD.kanji_shiwake && QD.kanji_shiwake.items) || []).forEach(q => {
    if(q.tag !== 'douon' && q.tag !== 'doukun') return;
    if(!q.c.every(within) || !within(q.q)) return;
    add({ id:'ds:' + kkHash(q.q), sec:'douon', type:'choice', tier:5, html: kkEsc(q.q).replace(/【(.+?)】/, '<u class="kk-tg">$1</u>'),
      opts:q.c.slice(), a:q.a, shuffle:true, ansText:q.c[q.a], e:q.e });
  });

  // 音読みと訓読み（準2級・2級）：その級までの字で、常用漢字表に音読みも訓読みもある字
  if(has('onkun')) ((window.KANKEN_ONKUN_DATA || {}).onkun || []).forEach(r => {
    const [k, on, kun] = r.split('|');
    if(!within(k)) return;
    const ons = on.split('、'), kuns = kun.split('、');
    const main = a => a.filter(x => x.indexOf('*') < 0), clean = x => x.replace(/\*/g, '');
    const showOn = main(ons).concat(ons.filter(x => x.indexOf('*') >= 0)).map(clean), showKun = main(kuns).concat(kuns.filter(x => x.indexOf('*') >= 0)).map(clean);
    add({ id:'on:' + k, sec:'onkun', type:'onkun', tier:kkTierOf(k), kanji:k,
      on:showOn, kun:showKun.map(x => x.replace(/[（）]/g, '')),
      html:`<span class="kk-big">${kkEsc(k)}</span>`,
      ansText:`音：${showOn.join('・')}　訓：${showKun.join('・')}`,
      e:`「${k}」の音読みは「${main(ons).map(clean).join('・')}」、訓読みは「${main(kuns).map(clean).join('・')}」。${/（/.test(kun) ? '（ ）の中は送りがな。' : ''}音読みは熟語の中で、訓読みは一語で使われることが多い。` });
  });

  // 部首：本番と同じく、部首の「形」を4つから選ぶ（5級は部首名も選ぶ）
  const names = [];
  sets.forEach(X => [].concat(X.bushu || [], X.bushu3 || []).forEach(b => { if(within(b.k) && names.indexOf(b.n) < 0) names.push(b.n); }));
  // 7級・8級：「同じ部首の漢字」をえらぶ（本番の形）。部首の形が同じ字を一つ、ちがう字を三つ
  if(cfg.nakama){
    const rowsB = []; const seenB = new Set();
    sets.forEach(X => [].concat(X.bushu || [], X.bushu3 || []).forEach(b => { if(within(b.k) && !seenB.has(b.k)){ seenB.add(b.k); rowsB.push(b); } }));
    const byShape = {}; rowsB.forEach(b => (byShape[b.b] = byShape[b.b] || []).push(b));
    rowsB.forEach(b => {
      const mates = byShape[b.b].filter(x => x.k !== b.k);
      if(!mates.length || b.k === b.b) return;
      // 正解は、その級か一つ下の級の字を先に（習ったばかりの字で考えられるように）
      const mate = mates.slice().sort((x, y) => (kkHashNum(b.k + x.k) % 7) - (kkHashNum(b.k + y.k) % 7))[0];
      const others = rowsB.filter(x => x.b !== b.b && x.k !== x.b);
      const dis = []; for(const x of kkShuffleSeed(others, kkHashNum(b.k))){ if(dis.length >= 3) break; if(!dis.includes(x.k)) dis.push(x.k); }
      if(dis.length < 3) return;
      add({ id:'bm:' + b.k, sec:'bushu', type:'choice', tier:kkTierOf(b.k), kanji:b.k, labels:'kana',
        html:`<span class="kk-big">${kkEsc(b.k)}</span>`, prompt:'この漢字と同じ部首の漢字は？',
        opts:[mate.k].concat(dis), a:0, shuffle:true, ansText:`${mate.k}（部首は「${b.b}」・${b.n}）`,
        e:`「${b.k}」と「${mate.k}」は、どちらも部首が「${b.b}」（${b.n}）。` + (byShape[b.b].length > 2 ? `ほかに「${byShape[b.b].filter(x => x.k !== b.k && x.k !== mate.k).slice(0, 4).map(x => x.k).join('・')}」も同じなかま。` : '') });
    });
  }
  if(!cfg.nakama) sets.forEach(X => [].concat(X.bushu || [], X.bushu3 || []).forEach(b => {
    if(!within(b.k)) return;
    const tier = kkTierOf(b.k);
    add({ id:'bs:' + b.k, sec:'bushu', type:'choice', tier, shape:true, kanji:b.k,
      html:`<span class="kk-big">${kkEsc(b.k)}</span>`, prompt:'この漢字の部首は？（形を選ぶ）',
      opts:[b.b].concat(b.d), a:0, shuffle:true, ansText:`${b.b}（${b.n}）`, e:`「${b.k}」の部首は「${b.b}」。部首名は「${b.n}」。` });
    if(cfg.bname){
      const others = kkSample(names.filter(n => n !== b.n && n.split('（')[0] !== b.n.split('（')[0]), 3);
      add({ id:'bn:' + b.k, sec:'bushu', type:'choice', tier, bname:true, kanji:b.k,
        html:`<span class="kk-big">${kkEsc(b.k)}</span>`, prompt:`この漢字の部首「${b.b}」の部首名は？`,
        opts:[b.n].concat(others), a:0, shuffle:true, ansText:b.n, e:`「${b.k}」の部首は「${b.b}」。部首名は「${b.n}」。` });
    }
  }));
  // 既存の「部首」（部首名を選ぶ）：部首名を問う級（5級・6級）の練習だけで出る（4級より上は本番で部首名を問わない）
  if(cfg.bname) ((QD.busyu && QD.busyu.items) || []).forEach(q => {
    if(!within(q.q) || KK_LV_ORDER.indexOf(kkLevelOf(q.q)) < KK_LV_ORDER.indexOf(cfg.below)) return;
    add({ id:'b:' + kkHash(q.q + q.c[q.a]), sec:'bushu', type:'choice', tier:kkTierOf(q.q), bname:true,
      html:`<span class="kk-big">${kkEsc(q.q)}</span>`, prompt:'この漢字の部首（の読み）は？',
      opts:q.c.slice(), a:q.a, shuffle:true, ansText:q.c[q.a], e:q.e });
  });

  const meanYoji = lv === 'p2' || lv === '2';
  sets.forEach(X => {
    // 熟語の構成
    (X.kousei || []).forEach(q => { word2(q.w); if(within(q.w)) add({ id:'k:' + q.w, sec:'kousei', type:'choice', ktype:q.t, tier:kkTierOf(q.w),
      html:`<span class="kk-big">${kkEsc(q.w)}</span>`, opts:KK_KOUSEI_TYPES.map(t => t.t), a:'アイウエオ'.indexOf(q.t),
      labels:'kana', ansText:`${q.t}　${KK_KOUSEI_TYPES['アイウエオ'.indexOf(q.t)].t}`, e:q.e }); });

    // 四字熟語：カタカナ二字の書き取り＋意味（意味の問題は練習で。準2級・2級は模試にも出る）
    (X.yoji || []).filter(y => within(y.w) && kkCanWrite(y.half ? y.w.slice(2) : y.w.slice(0, 2))).forEach(y => {
      const target = y.half ? y.w.slice(2) : y.w.slice(0, 2);
      const shown = y.half ? kkEsc(y.w.slice(0, 2)) + `<u class="kk-tg">${kkEsc(y.k)}</u>` : `<u class="kk-tg">${kkEsc(y.k)}</u>` + kkEsc(y.w.slice(2));
      const T = kkTierOf(y.w);
      add({ id:'jw:' + y.w, sec:'yoji', type:'write', sub:'write', target, word:y.w, tier:T,
        html:`<span class="kk-big kk-yoji">${shown}</span>`, prompt:'カタカナの部分を漢字二字で書こう',
        ansText:y.w, e:`${y.w}：${y.m}` + kkYojiNote(y.w) });
      // 意味の問題は、本番で意味を問う準2級・2級だけ
      if(meanYoji) add({ id:'jm:' + y.w, sec:'yoji', type:'choice', sub:'mean', word:y.w, tier:T,
        html:`<span class="kk-big">${kkEsc(y.w)}</span>${kkYojiYomiHtml(y.w)}`, prompt:'この四字熟語の意味は？',
        mean:y.m, ansText:y.m, e:kkYojiNote(y.w).replace(/^\n/, '') });
    });

    // 対義語・類義語
    (X.taigi || []).filter(t => within(t.w + t.a) && kkCanWrite(t.a) && !(cfg.taiOnly && t.t !== '対') && !(t.o && !cfg.kid)).forEach(t => { word2(t.w); word2(t.a); add({ id:'t:' + t.w + t.a, sec:'taigi', type:'write', tt:t.t,
      target:t.a, yomi:t.o ? `${t.y}（${t.o}）` : t.y, word:t.w, tier:kkTierOf(t.w + t.a),
      // 送りがなのつくことば（8級・7級の「反対の意味のことば」：軽い⇔重い）は、漢字だけを書く
      html:`<span class="kk-big">${kkEsc(t.w)}</span><span class="kk-tt">${t.t === '対' ? (cfg.kid ? '⇔ 反対の意味' : '⇔ 対義語') : '＝ 類義語'}</span>` + (t.o ? `<div class="kk-sub">（　　）${kkEsc(t.o)}　← 漢字だけを書こう</div>` : ''),
      ansText:`${t.a}${t.o || ''}（${t.y}${t.o || ''}）`, e:`「${t.w}」の${t.t === '対' ? (cfg.kid ? '反対の意味のことば' : '対義語（反対の意味）') : '類義語（似た意味）'}は「${t.a}${t.o || ''}」。` });
      // 5〜7級：本番は答えの一字が書いてあり、□の一字だけを書く（語群のひらがなも□の字の読み）
      const one = cfg.taiOne && !t.o && (window.KANKEN_TAIGI_ONE || {})[t.w + '|' + t.a];
      const it = KK_ITEMS['t:' + t.w + t.a];
      if(one && it && it.sec === 'taigi' && !it.one){
        const A = [...t.a], pos = one[0];
        it.one = true; it.target = A[pos]; it.yomi = one[1]; it.tier = kkTierOf(A[pos]);
        const shown = A.map((c, i) => i === pos ? '<span class="kk-blank">□</span>' : kkEsc(c)).join('');
        it.html = `<span class="kk-big">${kkEsc(t.w)}</span><span class="kk-tt">${t.t === '対' ? (cfg.kid ? '⇔ 反対の意味' : '⇔ 対義語') : '＝ 類義語'}</span><span class="kk-big">${shown}</span>`;
        it.e = `「${t.w}」の${t.t === '対' ? (cfg.kid ? '反対の意味のことば' : '対義語（反対の意味）') : '類義語（似た意味）'}は「${t.a}」。□に入るのは「${A[pos]}」（${one[1]}）。`;
      }
    });

    // 送りがな：漢字一字を書いて、送りがなを選ぶ
    (X.okuri || []).forEach(o => {
      const kanji = o.a.slice(0, o.a.length - o.t.length);
      if(!kkCanWrite(kanji) || !within(o.s + o.a)) return;
      const m = o.s.match(/《(.+?)》/);
      const reading = kkHira(m ? m[1] : '');
      const stem = reading.slice(0, reading.length - o.t.length);
      // まちがいの選択肢：送りがなを1字多く送ったもの・1字少なく送ったもの
      const opts = [o.t];
      if(stem.length >= 2) opts.push(stem.slice(-1) + o.t);
      if(o.t.length >= 2) opts.push(o.t.slice(1));
      else if(stem.length >= 3) opts.push(stem.slice(-2) + o.t);
      add({ id:'o:' + o.a, sec:'okuri', type:'write', target:kanji, okuri:{ ans:o.t, opts:kkShuffle(opts) }, tier:kkTierOf(o.a),
        html:kkMarkHtml(o.s), ansText:o.a, e:`「${o.a}」と書く。送りがなは「${o.t}」。` });
    });

    // 誤字訂正：まちがった字をタップしてから、正しい字を書く
    (X.goji || []).forEach(g => {
      if(!kkCanWrite(g.a) || !within(g.s.replace(g.x, g.a))) return;
      add({ id:'g:' + kkHash(g.s), sec:'goji', type:'write', target:g.a, goji:{ s:g.s, x:g.x }, tier:kkTierOf(g.a),
        html:'', ansText:`${g.x} → ${g.a}（${g.w}）`, e:`「${g.x}」はまちがい。正しくは「${g.w}」。` });
    });

    // 音と訓（5級）
    (X.ontkun || []).forEach(o => {
      if(!within(o.w)) return;
      add({ id:'ok:' + o.w, sec:'ontkun', type:'choice', tier:kkTierOf(o.w), labels:'kana',
        html:`<span class="kk-big">${kkEsc(o.w)}</span>`, prompt:'この熟語の読みの組み合わせは？',
        opts:KK_ONKUN.slice(), a:'アイウエ'.indexOf(o.t), ansText:`${o.t}　${KK_ONKUN['アイウエ'.indexOf(o.t)]}（${o.y}）`,
        e:`「${o.w}」は「${o.y}」と読む。${KK_ONKUN['アイウエ'.indexOf(o.t)]}の組み合わせ。` });
    });
  });

  // 同じ漢字の読み（7級・8級）：同じ字の音読みと訓読みを2問1組で読む
  sets.forEach(X => (X.yomi2 || []).forEach(g => {
    if(!g.qs.every(q => within(q.s))) return;
    g.qs.forEach((q, qi) => {
      const w = q.s.match(/\[(.+?)\]/)[1];
      const other = g.qs[1 - qi];
      add({ id:`y2:${g.c}:${qi}`, sec:'yomi2', type:'yomi', group:'y2:' + g.c, tier:kkTierOf(g.c), word:w, ans:[q.a],
        html: kkEsc(q.s).replace(/\[(.+?)\]/, '<u class="kk-tg">$1</u>'), prompt:`「${g.c}」の読み方は？`,
        ansText:q.a, e:`「${g.c}」は「${w}」では「${q.a}」、「${other.s.match(/\[(.+?)\]/)[1]}」では「${other.a}」と読む。` });
    });
  }));
  // 漢字えらび（7級）：同じ読みの三つの字から選ぶ（2問1組で、選択肢は同じ）
  sets.forEach((X, si) => (X.erabi || []).forEach((g, gi) => {
    if(!within(g.opts.join('') + g.qs.map(q => q.s + q.w).join(''))) return;
    g.qs.forEach((q, qi) => add({ id:`er:${si}:${gi}:${qi}`, sec:'erabi', type:'choice', group:`er:${si}:${gi}`, mock:true, tier:kkTierOf(q.a),
      html:kkMarkHtml(q.s), opts:g.opts.slice(), a:g.opts.indexOf(q.a), labels:'kana',
      ansText:`${q.a}（${q.w}）`, e:`「${q.w}」と書く。同じ読みの「${g.opts.filter(o => o !== q.a).join('・')}」とまちがえないように。` }));
  }));
  // 三字熟語（6級）：カタカナの一字を書く
  sets.forEach(X => (X.sanji || []).forEach(t => {
    const c = t.w[t.i];
    if(!within(t.w) || !kkCanWrite(c)) return;
    const shown = [...t.w].map((x, i) => i === t.i ? `<u class="kk-tg">${kkEsc(t.k)}</u>` : kkEsc(x)).join('');
    add({ id:'s3:' + t.w, sec:'sanji', type:'write', target:c, word:t.w, tier:kkTierOf(t.w),
      html:`<span class="kk-big">${shown}</span>`, prompt:'カタカナの部分を漢字一字で書こう', ansText:t.w, e:`「${t.w}」。` });
  }));

  // （九）書き取り：既存の書き取りの例文（小学校・中学校・高校入試）から、その級までの字の言葉
  const ST = Object.assign({}, window.KANJI_WRITE_STROKE_DATA || {}, window.KANJI_WRITE_ELEM_STROKE_DATA || {}, window.KANJI_WRITE_CHUGAKU_STROKE_DATA || {});
  const sentences = [].concat(window.KANJI_WRITE_ELEM_DATA || [], window.KANJI_WRITE_CHUGAKU_DATA || [], (window.KANJI_WRITE_DATA && window.KANJI_WRITE_DATA.ranked) || []);
  const seenKaki = new Set();
  sentences.forEach(it => {
    const s = ST[it.id];
    if(!s || !it.sentence || !/《.+?》/.test(it.sentence)) return;
    const target = s.kanji;
    if(![...target].every(kkIsKanji) || target.length > 3) return;
    if(!within(target)) return;
    word2(target);
    if(target.length === 2) kakiWords.add(target);
    const m = it.sentence.match(/《(.+?)》/);
    if(target.length === 2 && !yomiOf[target]) yomiOf[target] = kkHira(m[1]);
    if(kkAllEasy(target) || !kkCanWrite(target)) return;
    if(seenKaki.has(target)) return; seenKaki.add(target);
    add({ id:'w:' + it.id, sec:'kaki', type:'write', tier:kkTierOf(target), target, srcId:it.id,
      html:kkMarkHtml(it.sentence), ansText:`${target}（${kkHira(m[1])}）`, e:it.wordMeaning || '' });
  });

  // 書き取りの追加（kanken_yomi_add.js）：これまでの例文になかったその級の字
  ((window.KANKEN_YOMI_ADD_DATA || {}).kaki || []).forEach(k => {
    const target = k.a, m = k.s.match(/《(.+?)》/);
    if(!m || seenKaki.has(target) || !within(target) || kkAllEasy(target) || !kkCanWrite(target)) return;
    seenKaki.add(target); word2(target);
    add({ id:'wa:' + target, sec:'kaki', type:'write', tier:kkTierOf(target), target,
      html:kkMarkHtml(k.s), ansText:`${target}（${kkHira(m[1])}）`, e:'' });
  });
  // 対義語・類義語で、同じ言葉に正しい答えが二つ以上あるもの（過去⇔未来・将来など）：もう一方の答えの読みは、ひらがなの一覧に出さない
  KK_TAIGI_ALT = {};
  KK_POOL.taigi && KK_POOL.taigi.forEach(id => { const it = KK_ITEMS[id]; const k = it.word + '|' + it.tt; (KK_TAIGI_ALT[k] = KK_TAIGI_ALT[k] || new Set()).add(it.yomi); });
  // 漢字識別（3級・4級）：三つの二字熟語の□に共通して入る字。熟語は、このアプリの問題に出てくる言葉から
  KK_WORDS2 = words2;
  if(has('shiki')){
    const byChar = {};
    words2.forEach(w => [...w].forEach((c, i) => { (byChar[c] = byChar[c] || []).push({ w, i }); }));
    const levelChars = [lv, cfg.below].map(l => (window.KANKEN_LEVEL_CHARS || {})[l] || '').join('');
    [...levelChars].forEach(c => {
      const list = (byChar[c] || []).filter(x => x.w[1 - x.i] !== c);
      // 同じ字と組む熟語は1つだけ・やさしい字と組むものを先に（ことばが分かりやすいように）
      const pick = []; const seenO = new Set();
      list.slice().sort((a, b) => (kakiWords.has(a.w) ? 0 : 1) - (kakiWords.has(b.w) ? 0 : 1) || KK_LV_ORDER.indexOf(kkLevelOf(a.w[1 - a.i])) - KK_LV_ORDER.indexOf(kkLevelOf(b.w[1 - b.i])) || (a.w < b.w ? -1 : 1))
        .forEach(x => { const o = x.w[1 - x.i]; if(pick.length < 3 && !seenO.has(o)){ seenO.add(o); pick.push(x); } });
      if(pick.length < 3) return;
      const cues = pick.map(x => x.i === 0 ? '□' + x.w[1] : x.w[0] + '□');
      add({ id:'sk:' + c, sec:'shiki', type:'choice', tier:kkTierOf(c), labels:'kana', shiki:{ a:c, cues },
        html:`<span class="kk-big kk-cues">${cues.map(kkEsc).join('　')}</span>`, prompt:'三つの□に共通して入る漢字は？',
        opts:[c], a:0, ansText:`${c}（${pick.map(x => x.w).join('・')}）`, e:`「${pick.map(x => x.w).join('」「')}」になる。` });
    });
  }
  // 熟語作り（5級）：読みに合うように、□に入る字を選ぶ
  if(has('saku')){
    Object.keys(yomiOf).forEach(w => {
      if(!words2.has(w) || !kakiWords.has(w)) return;
      const i = [...w].findIndex(c => kkLevelOf(c) === lv);
      if(i < 0) return;
      const c = w[i];
      const shown = i === 0 ? '□' + w[1] : w[0] + '□';
      add({ id:'js:' + w, sec:'saku', type:'choice', tier:3, labels:'kana', saku:{ a:c, w },
        html:`<span class="kk-big">${kkEsc(shown)}</span><div class="kk-sub">読み：${kkEsc(yomiOf[w])}</div>`, prompt:'□に入る漢字は？',
        opts:[c], a:0, ansText:`${c}（${w}：${yomiOf[w]}）`, e:`「${w}（${yomiOf[w]}）」。` });
    });
  }
  // 筆順・画数（5級）：赤い画が何画目か／総画数（筆順データの画の数で答え合わせ）
  if(has('kakusu')){
    const m = kkStrokeMap();
    const chars = [...((window.KANKEN_LEVEL_CHARS || {})[lv] || '')].concat([...((window.KANKEN_LEVEL_CHARS || {})[cfg.below] || '')]);
    chars.forEach(c => {
      const st = m[c]; if(!st || st.length < 3) return;
      const n = st.length;
      const k = 2 + (kkHashNum(c) % (n - 2)); // 2画目〜最後の画（1画目は出さない）
      const tier = kkTierOf(c);
      add({ id:'kn:' + c, sec:'kakusu', type:'num', tier, kanji:c, kaku:{ c, hl:k - 1 }, num:k,
        prompt:'赤い画は、何画目？', ansText:`${k}画目（総画数 ${n}画）`, e:`「${c}」は全部で${n}画。赤い画は${k}画目に書く。` });
      if(!cfg.kakuOrder) add({ id:'kt:' + c, sec:'kakusu', type:'num', tier, kanji:c, kaku:{ c, hl:-1 }, num:n,
        prompt:'総画数は、何画？', ansText:`${n}画`, e:`「${c}」の総画数は${n}画。` });
    });
  }
}
let KK_WORDS2 = new Set();
let KK_TAIGI_ALT = {};
function kkTaigiAlt(it){ const s = KK_TAIGI_ALT[it.word + '|' + it.tt]; return s ? [...s].filter(y => y !== it.yomi) : []; }
const KK_ONKUN = ['音と音', '音と訓', '訓と訓', '訓と音'];
function kkHashNum(s){ let h = 5381; for(let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h >>> 0; }
// 漢字識別・熟語作りのまちがいの選択肢：その級（と一つ下の級）の字のうち、□に入れても言葉にならない字
function kkDistractors(it, n, avoid){
  const cfg = kkCfg();
  const pool = [cfg.key, cfg.below].map(l => (window.KANKEN_LEVEL_CHARS || {})[l] || '').join('');
  const out = [];
  for(const c of kkShuffle([...pool])){
    if(out.length >= n) break;
    if(avoid && avoid.has(c)) continue;
    if(!kkFitsBad(it, c)) out.push(c);
  }
  return out;
}
// その字を入れると、正解と同じように言葉になってしまうか
function kkFitsBad(it, c){
  if(it.shiki){ if(c === it.shiki.a) return true; return it.shiki.cues.filter(q => KK_WORDS2.has(q.replace('□', c))).length >= 2; }
  if(it.saku){ if(c === it.saku.a) return true; const w = it.saku.w, i = w.indexOf(it.saku.a); return KK_WORDS2.has(i === 0 ? c + w[1] : w[0] + c); }
  return false;
}

/* ---------- 記録 ---------- */
function kkStore(st){
  const key = kkCfg().store; // st.kanken3／st.kankenP2／st.kanken2（級ごとに別の記録）
  if(!st[key] || typeof st[key] !== 'object') st[key] = {};
  const k = st[key];
  ['hist','box','recent','wins'].forEach(x => { if(!k[x] || typeof k[x] !== 'object') k[x] = {}; });
  if(!Array.isArray(k.mocks)) k.mocks = [];
  if(typeof k.bestCombo !== 'number') k.bestCombo = 0;
  return k;
}
function kkBoxOf(k, sec){
  let b = k.box[sec];
  if(!b || typeof b !== 'object') b = k.box[sec] = {};
  if(typeof b.n !== 'number') b.n = 0;
  if(!b.items || typeof b.items !== 'object') b.items = {};
  return b;
}
// 1問答えたことを記録する（練習・模試・復習のどれからも）。hint＝ヒントを使って正解（間違い箱からは出さない）
function kkRecord(id, correct, hint){
  const it = KK_ITEMS[id];
  if(!it) return null;
  const st = loadStats();
  const k = kkStore(st);
  if(!k.hist[id]) k.hist[id] = { t:0, c:0, sec:it.sec };
  const h = k.hist[id];
  h.t++; if(correct) h.c++;
  h.last = Date.now();
  // 間隔反復（アプリ全体の「復習」と同じReviewSystem）。itemLv＝diffLv＝1にして、間違えたらすぐ復習に登録する
  try{ ReviewSystem.onAnswer(k.hist, id, correct && !hint, 1, 1); }catch(e){}
  // 漢字Questの間違い箱
  const box = kkBoxOf(k, it.sec);
  box.n++;
  if(!correct) box.items[id] = { due: box.n + KK_WB_GAP };
  else if(!hint) delete box.items[id];
  else box.items[id] = { due: box.n + KK_WB_GAP + 3 }; // ヒントつきの正解は、少しあとにもう一度
  // 分野ごとの直近の正誤（推定得点用）
  const r = Array.isArray(k.recent[it.sec]) ? k.recent[it.sec] : (k.recent[it.sec] = []);
  r.push(correct && !hint ? 1 : 0);
  while(r.length > KK_RECENT_N) r.shift();
  // ジャンルレベル：正解したら、その問題に合ったジャンルを＋1（当てずっぽうが続いているあいだは上げない）
  let lr = null;
  if(correct){
    const acc = r.reduce((a, b) => a + b, 0) / r.length;
    if(r.length >= KK_LV_GUARD_MIN && acc < KK_LV_GUARD_ACC) lr = { ok:false, reason:'guard' };
    else lr = kkLevelUp(st, kkGenreOf(it));
  }
  saveStats(st);
  return lr;
}

/* ---------- 練習の出題（漢字Questの間違い箱 → 復習の時期 → まだ解いていない問題・苦手な問題） ---------- */
function kkPickNext(scope, avoidId){
  const st = loadStats();
  const k = kkStore(st);
  const secs = scope === 'mix' ? KK_SECTIONS.map(s => s.key) : [scope];
  const pool = [].concat(...secs.map(s => kkPracticePool(s)));
  if(!pool.length) return null;
  const inScope = new Set(pool);
  // ① 間違い箱：時期が来たもの
  const boxIds = [];
  secs.forEach(s => {
    const b = kkBoxOf(k, s);
    Object.keys(b.items).forEach(id => { if(inScope.has(id)) boxIds.push({ id, due:b.items[id].due || 0, n:b.n }); });
  });
  const due = boxIds.filter(x => x.id !== avoidId && x.due <= x.n).sort((a, b) => (a.due - a.n) - (b.due - b.n));
  if(due.length) return { id:due[0].id, why:'box' };
  // ② 箱に3個以上たまっていたら、箱の中から
  if(boxIds.length >= KK_WB_ONLY){
    let c = boxIds.filter(x => x.id !== avoidId);
    if(!c.length) c = boxIds;
    return { id:c[Math.floor(Math.random() * c.length)].id, why:'box' };
  }
  // ③ 間隔反復の復習の時期が来たもの
  const sub = {};
  Object.keys(k.hist).forEach(id => { if(inScope.has(id)) sub[id] = k.hist[id]; });
  const dueKey = ReviewSystem.getDueKey(sub, avoidId);
  if(dueKey && KK_ITEMS[dueKey]) return { id:dueKey, why:'review', stage:sub[dueKey].reviewStage };
  // ④ ふつうの出題：まだ解いていない問題を多めに、よく間違える問題も出やすく（箱の中の問題は時期が来るまで出さない）
  // 直前と同じ言葉（四字熟語の「書き」と「意味」など）は続けて出さない
  const avoidWord = avoidId && KK_ITEMS[avoidId] ? KK_ITEMS[avoidId].word : null;
  let cand = pool.filter(id => id !== avoidId && !boxIds.some(x => x.id === id) && !(avoidWord && KK_ITEMS[id].word === avoidWord));
  if(!cand.length) cand = pool.filter(id => id !== avoidId);
  if(!cand.length) cand = pool;
  const w = cand.map(id => {
    const h = k.hist[id];
    if(!h || !h.t) return 3;
    return Math.max(0.05, Math.min(8, Math.pow(0.75, h.c) * Math.pow(1.5, h.t - h.c)));
  });
  let tot = w.reduce((a, b) => a + b, 0), r = Math.random() * tot;
  for(let i = 0; i < cand.length; i++){ r -= w[i]; if(r <= 0) return { id:cand[i], why:'new' }; }
  return { id:cand[cand.length - 1], why:'new' };
}

/* ---------- 1問ぶんの「出し方」をつくる（選択肢の並べかえなど。同じ問題でも出すたびに作り直す） ---------- */
function kkMakeQ(id, opts){
  const it = KK_ITEMS[id];
  const q = { id, it, sec:it.sec };
  if(it.type === 'choice'){
    let list;
    if(it.shiki || it.saku){
      list = kkShuffle([{ t:it.opts[0], ok:true }].concat(kkDistractors(it, 4).map(t => ({ t, ok:false }))));
    }else if(it.sub === 'mean'){
      const others = kkSample(KK_POOL.yoji.filter(x => KK_ITEMS[x].sub === 'mean' && x !== id).map(x => KK_ITEMS[x].mean), 3);
      list = kkShuffle([{ t:it.mean, ok:true }].concat(others.map(t => ({ t, ok:false }))));
    }else{
      list = it.opts.map((t, i) => ({ t, ok:i === it.a }));
      if(it.shuffle) list = kkShuffle(list);
    }
    if(opts && opts.fixedOpts) list = opts.fixedOpts;
    q.choices = list;
  }
  if(it.sec === 'taigi'){
    // 練習：答え＋同じ種類（対義語／類義語）の読み4つ。模試：その10問の読みをまとめた一覧（opts.bank）
    const alt = kkTaigiAlt(it);
    q.bank = (opts && opts.bank) || kkShuffle([it.yomi].concat(kkSample([...new Set(KK_POOL.taigi.filter(x => x !== id && KK_ITEMS[x].tt === it.tt && KK_ITEMS[x].word !== it.word).map(x => KK_ITEMS[x].yomi))].filter(y => y !== it.yomi && !alt.includes(y)), 4)));
  }
  return q;
}

/* ================= 画面：メニュー ================= */
// 級のタブを押したとき（最後に選んだ級を覚えておく）
function kkPickLevel(lv){
  if(!KK_LEVELS[lv]) return;
  const st = loadStats(); st.kankenLv = lv; saveStats(st);
  kkSetLevel(lv);
  kkShowMenu();
}
function kkShowMenu(){
  kkStopTimer();
  kkInjectCss();
  { const st0 = loadStats(); if(st0.kankenLv && KK_LEVELS[st0.kankenLv]) kkSetLevel(st0.kankenLv); }
  kkBuild();
  kkSession = null; kkMock = null; kkRedo = null;
  const st = loadStats();
  const k = kkStore(st);
  const est = kkPracticeEstimate(k);
  const last = k.mocks[k.mocks.length - 1];
  let judgeHtml = '';
  if(last){
    const j = kkJudge(kkJudgeScore(last), k.mocks);
    judgeHtml = `<div class="kk-judge-mini">
      <div>最新の模擬試験（${kkDateStr(last.date)}・${last.kind === 'full' ? '本番形式' : 'ミニ'}）</div>
      <div><b class="kk-rank kk-rank-${j.rank}">${j.rank}判定</b> 合格可能性 <b>${j.pct}%</b>　<span class="kk-sub">${last.kind === 'full' ? last.score + '／' + KK_FULL_MAX + '点' : last.score + '／' + last.max + '点（' + KK_FULL_MAX + '点換算 ' + last.scaled + '点）'}${last.judge != null && last.judge !== last.scaled ? `・前に解いた問題のぶんをおきかえた得点 ${last.judge}点で判定` : ''}</span></div>
    </div>`;
  }else{
    judgeHtml = `<div class="kk-judge-mini kk-sub">模擬試験を受けると、ここに合格可能性の判定が出ます。</div>`;
  }
  const cfg = kkCfg();
  const estHtml = est.ready
    ? `<div class="kk-est">分野別対策の正答率から見た推定得点：<b>${est.score}</b>／${KK_FULL_MAX}点（合格ライン${Math.round(KK_FULL_MAX * KK_PASS_RATE)}点）</div>`
    : `<div class="kk-est kk-sub">分野別対策で、どの分野も5問以上答えると、推定得点が出ます（あと${est.missing}分野）。</div>`;
  const totalBox = KK_SECTIONS.reduce((s, x) => s + Object.keys(kkBoxOf(k, x.key).items).length, 0);
  const tiles = KK_SECTIONS.map(s => {
    const r = k.recent[s.key] || [];
    const acc = r.length ? Math.round(r.reduce((a, b) => a + b, 0) / r.length * 100) : null;
    const nBox = Object.keys(kkBoxOf(k, s.key).items).length;
    const nPool = kkPracticePool(s.key).length;
    const mastered = kkPracticePool(s.key).filter(id => { const h = k.hist[id]; return h && h.c > 0 && !(h.reviewStage > 0 && h.reviewStage < 6) && !kkBoxOf(k, s.key).items[id]; }).length;
    const wins = k.wins[s.key] || 0;
    const boss = kkBossFor(s.key);
    const img = mbEnemySpriteSrc(boss, 'pose1');
    return `<div class="kk-tile" onclick="kkStartPractice('${s.key}')">
      <div class="kk-tile-head"><span class="kk-no">（${s.no}）</span>${kkEsc(s.name)}<span class="kk-pts">${s.full}問・${s.full * s.pts}点</span></div>
      <div class="kk-tile-body">
        ${img ? `<img class="kk-tile-boss" src="${img}" alt="">` : `<span class="kk-tile-boss kk-emoji">${boss.icon || '👾'}</span>`}
        <div class="kk-tile-meta">
          <div>直近の正答率 <b>${acc == null ? '—' : acc + '%'}</b></div>
          <div class="kk-bar"><i style="width:${Math.round(mastered / Math.max(1, nPool) * 100)}%"></i></div>
          <div class="kk-sub">定着 ${mastered}／${nPool}問${nBox ? `・<span class="kk-boxn">間違い箱 ${nBox}</span>` : ''}${wins ? `・🏅×${wins}` : ''}</div>
        </div>
      </div>
    </div>`;
  }).join('');
  const hist = k.mocks.slice(-5).reverse().map(m => {
    const j = kkJudge(kkJudgeScore(m), null);
    const fr = m.fresh && m.seen && m.seen[1] ? `<span class="kk-sub">（${m.judge != null && m.judge !== m.scaled ? `判定に使った得点 ${m.judge}・` : ''}初めて見た問題${m.fresh[1] ? Math.round(m.fresh[0] / m.fresh[1] * 100) + '％' : 'なし'}・前に解いた問題${Math.round(m.seen[0] / m.seen[1] * 100)}％）</span>` : '';
    return `<li>${kkDateStr(m.date)} ${kkClockStr(m.date)}終了　${m.kind === 'full' ? '本番形式' : 'ミニ'}　<b>${m.scaled}</b>／${KK_FULL_MAX}（換算）　<span class="kk-rank kk-rank-${j.rank}">${j.rank}</span>${fr}</li>`;
  }).join('');
  const fl = kkFreshMocksLeft(k.hist);
  const freshHtml = !fl ? '' : fl.left > 0
    ? `<div class="kk-sub">🆕 初めて見る問題だけで受けられる本番形式の模試：あと約<b>${fl.left}</b>回（問題がいちばん少ない「${kkEsc(fl.worst.name)}」で数えています）</div>`
    : `<div class="kk-sub">🔁 「${kkEsc(fl.worst.name)}」は、模試専用の問題をすべて解きました。これからの模試のこの大問は、前に解いてから時間がたった問題も出ます（判定は、初めて見た問題の正答率をもとに出します）。</div>`;
  screen.innerHTML = `
    ${typeof kdMenuCard === 'function' ? kdMenuCard() : ''}
    <div class="card kk-hero">
      <div class="kk-levels">${KK_LV_TABS.map(l => `<span class="kk-lv ${l === kkLv ? 'on' : 'pick'}" onclick="kkPickLevel('${l}')">${KK_LEVELS[l].name}</span>`).join('')}</div>
      <h2 class="kk-title">🏅 漢検対策　${cfg.name}</h2>
      <p class="kk-sub">${kkEsc(cfg.desc)}</p>
      ${judgeHtml}
      ${estHtml}
    </div>
    <div class="card">
      <h3 class="section" style="margin-top:0">📝 模擬試験</h3>
      <p class="kk-sub">本番と同じ${KK_SECTIONS.length}の大問の形で出題します。採点のあとで、合格可能性を判定します。手書きの問題は、書き終わったら「決定」を押してください（答え合わせは最後にまとめて）。</p>
      <div class="btn-row">
        <button class="btn" onclick="kkStartMock('full')">本番形式（${KK_FULL_MAX}点・${KK_MOCK_MINUTES.full}分）</button>
        <button class="btn secondary" onclick="kkStartMock('mini')">ミニ模試（約${Math.round(KK_SECTIONS.reduce((a, x) => a + x.pts * x.mini, 0) / 10) * 10}点・${KK_MOCK_MINUTES.mini}分）</button>
      </div>
      ${freshHtml}
      ${hist ? `<ul class="kk-hist">${hist}</ul>` : ''}
    </div>
    <div class="card">
      <h3 class="section" style="margin-top:0">⚔️ 分野別対策</h3>
      <p class="kk-sub">正解すると、問題に合ったジャンル（漢字の読み・部首など）のレベルが上がります。1回10問で、その分野の番人と戦います。正解でダメージ、5問連続正解で集中（1.5倍）。間違えた問題は「間違い箱」に入り、3問以内にもう一度出ます。正解しても、しばらくたってから復習として出ます。</p>
      ${totalBox ? `<button class="btn secondary kk-mixbtn" onclick="kkStartPractice('mix')">🔥 苦手ミックス（間違い箱 ${totalBox}問・復習の時期の問題から）</button>` : ''}
      <div class="kk-grid">${tiles}</div>
      <details class="kk-map"><summary>📈 正解すると、どのジャンルのレベルが上がる？</summary>
        <table>${KK_GENRE_TABLE.filter(g => KK_SEC[g.sec]).map(g => `<tr><td>（${KK_SEC[g.sec].no}）${kkEsc(g.label)}</td><td>${g.cats.map(c => `「${kkEsc(kkGenreName(c))}」`).join('／')}${g.note ? `<div class="kk-sub">${kkEsc(g.note)}</div>` : ''}</td></tr>`).join('')}</table>
        <div class="kk-sub">分野別対策・復習・模擬試験のどれでも、1問正解するごとに＋1。まちがえても下がりません（正答率がとても低いあいだは上がりません）。</div>
      </details>
    </div>
    <div class="btn-row"><button class="btn secondary" onclick="showHome()">ホームへ</button></div>`;
  window.scrollTo(0, 0);
}
function kkDateStr(t){ const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; }
function kkClockStr(t){ const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; }
function kkBossFor(sec){
  const list = (typeof MB_ALL_RECRUITABLE !== 'undefined' && MB_ALL_RECRUITABLE.length) ? MB_ALL_RECRUITABLE : [{ id:'x', name:'漢検の番人', icon:'👾' }];
  if(sec === 'mix') return list[list.length - 1];
  return list[KK_SEC[sec].idx % list.length];
}
// 分野別対策の直近の正答率から、200点満点の推定得点を出す
function kkPracticeEstimate(k){
  let score = 0, missing = 0;
  KK_SECTIONS.forEach(s => {
    const r = k.recent[s.key] || [];
    if(r.length < 5){ missing++; return; }
    score += r.reduce((a, b) => a + b, 0) / r.length * s.full * s.pts;
  });
  return { ready: missing === 0, missing, score: Math.round(score) };
}

/* ================= 合格可能性の判定 =================
   1回の模試の得点は、問題との相性などで本番とずれる。そのずれ（標準偏差）を本番形式で約12点、
   ミニ模試で約17点とみて、「本番で140点以上とれる確率」を正規分布で見積もる。
   模試を2回以上受けていれば、最近3回の重みつき平均（新しいほど重い）を使い、ずれも小さくなる
   （ただし本番当日の調子もあるので、8点より小さくはしない）。 */
function kkPhi(z){ // 標準正規分布の累積分布関数
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
function kkJudge(scaled, mocks){
  let est = scaled, sigma = 12 * KK_FULL_MAX / 200, n = 1;  // ずれの大きさは満点に比例（8級は150点）
  if(mocks && mocks.length >= 2){
    const recent = mocks.slice(-3).reverse(); // 新しい順
    const ws = [3, 2, 1].slice(0, recent.length);
    const wsum = ws.reduce((a, b) => a + b, 0);
    est = recent.reduce((s, m, i) => s + kkJudgeScore(m) * ws[i], 0) / wsum;
    const s2 = recent.reduce((s, m, i) => s + Math.pow(ws[i] / wsum, 2) * Math.pow((m.kind === 'full' ? 12 : 17) * KK_FULL_MAX / 200, 2), 0);
    sigma = Math.max(8 * KK_FULL_MAX / 200, Math.sqrt(s2));
    n = recent.length;
  }else if(mocks && mocks.length === 1){
    sigma = (mocks[0].kind === 'full' ? 12 : 17) * KK_FULL_MAX / 200;
  }
  const p = kkPhi((est - (KK_FULL_MAX * KK_PASS_RATE - 0.5)) / sigma);
  const pct = Math.max(1, Math.min(99, Math.round(p * 100 / 5) * 5 || 1));
  const rank = pct >= 80 ? 'A' : pct >= 60 ? 'B' : pct >= 40 ? 'C' : pct >= 20 ? 'D' : 'E';
  return { pct, rank, est: Math.round(est), n };
}
const KK_RANK_TEXT = {
  A: '合格圏です。今の力を保ちつつ、まちがえた問題をつぶしておきましょう。',
  B: '合格の可能性が高いです。弱い分野をもう一押しすれば安心です。',
  C: '合格ラインの近くです。配点の大きい「書き取り」「四字熟語」「同音・同訓異字」を中心に固めましょう。',
  D: 'もう少しです。分野別対策で、正答率の低い分野から順に取り組みましょう。',
  E: 'まずは分野別対策で基本を固めましょう。読み・書き取りから始めるのがおすすめです。',
};

/* ================= 1問の表示（練習・模試・復習で共通） =================
   ctx.mode：'practice'（その場で正誤と解説）／'mock'（正誤は最後まで見せない）／'redo'（復習）
   ctx.onAnswer(result)：答えが決まったら呼ぶ。result＝{correct, hint, given, thumbs} */
let kkQ = null;       // 今表示している問題（kkMakeQの結果）
let kkCtx = null;
let kkW = null;       // 手書きの状態
function kkQuestionHtml(q, ctx){
  const it = q.it, sec = KK_SEC[it.sec];
  let body = '';
  const prompt = it.prompt ? `<div class="kk-prompt">${kkEsc(it.prompt)}</div>` : '';
  if(it.type === 'num'){
    body = `<div class="kk-qtext kk-kaku">${kkKakuSvg(it.kaku.c, it.kaku.hl)}</div>${prompt}
      <div class="ans-row"><input id="kkNumIn" class="ans-input" inputmode="numeric" autocomplete="off" placeholder="数字で" onkeydown="if(event.key==='Enter'&&!event.isComposing)kkSubmitNum()">
      <button class="btn inline" onclick="kkSubmitNum()">${ctx.mode === 'mock' ? '決定' : '答える'}</button></div>`;
  }else if(it.type === 'yomi'){
    body = `<div class="kk-qtext">${it.html}</div>
      <div class="ans-row"><input id="kkYomiIn" class="ans-input" autocomplete="off" autocapitalize="off" placeholder="ひらがなで" onkeydown="if(event.key==='Enter'&&!event.isComposing)kkSubmitYomi()">
      <button class="btn inline" onclick="kkSubmitYomi()">${ctx.mode === 'mock' ? '決定' : '答える'}</button></div>`;
  }else if(it.type === 'onkun'){
    body = `<div class="kk-qtext">${it.html}</div>
      <div class="ans-row kk-onkun"><label>音読み<input id="kkOnIn" class="ans-input" autocomplete="off" autocapitalize="off" placeholder="カタカナで" onkeydown="if(event.key==='Enter'&&!event.isComposing){event.preventDefault();kkOnEnter();}"></label>
      <label>訓読み<input id="kkKunIn" class="ans-input" autocomplete="off" autocapitalize="off" placeholder="ひらがな（送りがなも）" onkeydown="if(event.key==='Enter'&&!event.isComposing){event.preventDefault();kkSubmitOnkun();}"></label>
      <button class="btn inline" onclick="kkSubmitOnkun()">${ctx.mode === 'mock' ? '決定' : '答える'}</button></div>`;
  }else if(it.type === 'choice'){
    const lab = i => it.labels === 'kana' ? KK_KANA[i] : String(i + 1);
    body = `<div class="kk-qtext">${it.html}</div>${prompt}
      <div class="choices kk-choices${it.sec === 'douon' && it.labels === 'kana' ? ' kk-choices-row' : ''}${it.shape || it.shiki || it.saku ? ' kk-choices-row kk-shape' : ''}">
      ${q.choices.map((c, i) => `<button class="choice" id="kkCh${i}" onclick="kkSubmitChoice(${i})"><span class="choice-num">${lab(i)}</span>${kkEsc(c.t)}${it.labels === 'kana' ? kkKeyHint(i) : ''}</button>`).join('')}
      </div>`;
  }else{
    let pre = '';
    if(it.goji){
      pre = `<div class="kk-prompt">まちがっている字をタップしよう</div><div class="kk-goji" id="kkGoji">${[...it.goji.s].map((c, i) => kkIsKanji(c) ? `<span class="kk-gc" data-i="${i}" onclick="kkTapGoji(${i})">${kkEsc(c)}</span>` : `<span>${kkEsc(c)}</span>`).join('')}</div>`;
    }else{
      pre = `<div class="kk-qtext">${it.html}</div>${prompt}`;
    }
    if(q.bank){
      pre += `<div class="kk-bank">${q.bank.map(y => `<span>${kkEsc(y)}</span>`).join('')}</div>`;
    }
    const gbar = it.goji ? `<div class="kk-gojibar"><span class="kk-prompt" id="kkGojiMsg"></span><button class="btn secondary kk-gback" id="kkGojiBack" onclick="kkGojiBack()">◀ 字を選びなおす</button></div>` : '';
    body = pre + `<div id="kkWriteArea" ${it.goji ? 'style="display:none"' : ''}>${gbar}${kkWriterHtml(ctx)}</div><div id="kkOkuriArea"></div>`;
  }
  return `<div class="kk-q">
    <div class="kk-qhead"><span class="kk-secname">（${sec.no}）${kkEsc(sec.name)}</span>${ctx.tag || ''}</div>
    ${ctx.mode === 'mock' ? `<div class="kk-inst">${kkEsc(sec.inst)}</div>` : ''}
    ${body}
    <div id="kkFeedback" class="feedback"></div>
  </div>`;
}
function kkMountQuestion(q, ctx, el){
  kkQ = q; kkCtx = ctx; kkW = null;
  el.innerHTML = kkQuestionHtml(q, ctx);
  if(q.it.type === 'write' && !q.it.goji) kkWriterStart();
  const inp = document.getElementById('kkYomiIn') || document.getElementById('kkNumIn') || document.getElementById('kkOnIn');
  kkKeySel = null; kkTapNextAt = 0;
  // 読み・画数：どの場面でも、はじめから入力欄にカーソルを入れておく（2027-01〜、教員の指示「予めキーボードを打てば入力できるように」）
  if(inp) setTimeout(() => { try{ inp.focus(); }catch(e){} }, 50);
}
// 模試の「とばす」・実力診断の「わからない」（何も入れずにEnterを押したとき用）
function kkSkipBtn(){ const b = document.getElementById('kkSkipBtn'); return b && b.offsetParent && !b.disabled ? b : null; }
// パソコンでは、ア〜オの選択肢・送りがなの選択肢に、押す数字キーを小さく出す
function kkKeyHint(i){ return kkFinePointer() ? `<kbd class="kk-kbd">${i === 9 ? 0 : i + 1}</kbd>` : ''; }
/* ---------- パソコンのキーボード操作（2026-12-31〜、教員の指示「パソコン版では、漢字を書く問題以外はキーボードでできるように」） ----------
   選ぶ問題・送りがな：数字キー（1〜9、10番目は0）か←→↑↓で選び、Enterで答える（本体の4択と同じ）
   誤字訂正の「まちがっている字」：←→（または数字キー）で選んでEnter。読み・画数：入力欄でEnter（これまでどおり）
   書く問題：Enterで「決定」、BackSpaceで「一画戻す」。答えたあと：Enter（またはスペース）で「次へ」。その場で練習：Enterで決定、Escでとじる */
let kkKeySel = null, kkTapNextAt = 0;
function kkFinePointer(){ try{ return matchMedia('(pointer:fine)').matches; }catch(e){ return false; } }
function kkKeyNum(k){ if(k >= '1' && k <= '9' && k.length === 1) return +k - 1; if(k === '0') return 9; return null; }
function kkKeyMove(list, k){
  const d = (k === 'ArrowRight' || k === 'ArrowDown') ? 1 : (k === 'ArrowLeft' || k === 'ArrowUp') ? -1 : 0;
  if(!d) return null;
  return kkKeySel == null ? (d > 0 ? 0 : list.length - 1) : (kkKeySel + d + list.length) % list.length;
}
function kkOnKey(e){
  if(e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  const drill = document.getElementById('kkDrill');
  if(drill){
    if(k === 'Escape'){ e.preventDefault(); kkDrillClose(); return; }
    if(k === 'Enter'){
      const b = drill.querySelector('#kkDJudge') || drill.querySelector('.btn');
      if(b && !b.disabled){ e.preventDefault(); b.click(); }
    }else if(k === 'Backspace' && kkD && kkD.stage !== 'see'){ e.preventDefault(); kkDrillUndo(); }
    return;
  }
  if(!kkQ || !document.querySelector('.kk-q')) return;
  const t = e.target;
  // 読み・画数の問題で、ほかの所を押して入力欄からカーソルが外れていても、キーを打てばそのまま入力欄に入る
  const inp = document.getElementById('kkYomiIn') || document.getElementById('kkNumIn') || document.getElementById('kkOnIn');
  if(inp && !inp.disabled && !kkQ.answered && document.activeElement !== inp && !(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'))
     && (k.length === 1 || k === 'Process' || k === 'Backspace' || k === 'Enter')){
    if(k === 'Enter'){ e.preventDefault(); kkSubmitAny(); return; }
    inp.focus(); return;   // preventDefaultしない：打った字はそのまま入力欄に入る
  }
  if(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;   // 入力欄はそのまま
  if(t && t.tagName === 'BUTTON' && (k === 'Enter' || k === ' ')) return;   // カーソルのあるボタンは、そのボタンが押される
  if(!kkQ.answered && kkQ.it.goji && kkQ.gojiPicked != null && k === 'Escape'){ e.preventDefault(); kkGojiBack(); return; }
  if(!kkQ.answered){
    const it = kkQ.it;
    const okuri = [...document.querySelectorAll('.kk-okuri .choice')];
    const list = okuri.length ? okuri : it.type === 'choice' ? [...document.querySelectorAll('.kk-choices .choice')] : null;
    if(list){
      if(list.every(b => b.disabled)) return;
      let n = kkKeyNum(k);
      if(n == null) n = kkKeyMove(list, k);
      if(n != null && n < list.length){ e.preventDefault(); kkKeySel = n; list.forEach((b, j) => b.classList.toggle('selected', j === n)); return; }
      if(k === 'Enter' && kkKeySel != null && list[kkKeySel] && !list[kkKeySel].disabled){ e.preventDefault(); const b = list[kkKeySel]; kkKeySel = null; b.click(); return; }
      if(k === 'Enter' && kkKeySel == null && !okuri.length){ const sb = kkSkipBtn(); if(sb){ e.preventDefault(); sb.click(); } }   // 何も選ばずにEnter：模試はとばす・診断はわからない
      return;
    }
    if(it.goji && kkQ.gojiPicked == null){
      const cs = [...document.querySelectorAll('#kkGoji .kk-gc')];
      if(!cs.length) return;
      let n = kkKeyNum(k);
      if(n == null) n = kkKeyMove(cs, k);
      if(n != null && n < cs.length){ e.preventDefault(); kkKeySel = n; cs.forEach((c, j) => c.classList.toggle('kk-ksel', j === n)); return; }
      if(k === 'Enter' && kkKeySel != null && cs[kkKeySel]){ e.preventDefault(); const i = +cs[kkKeySel].dataset.i; kkKeySel = null; kkTapGoji(i); }
      return;
    }
    if(it.type === 'write' && kkW){
      if(k === 'Enter'){ e.preventDefault(); kkWriterCommit(); }
      else if(k === 'Backspace'){ e.preventDefault(); kkUndo(); }
    }
    return;
  }
  if(k === 'Enter' || k === ' '){
    if(kkW && kkW.retry){ if(k === 'Enter'){ e.preventDefault(); kkWriterCommit(); } return; }   // 書き直し中のEnterは「決定」
    const b = kkVisibleNext();
    if(b){ e.preventDefault(); b.click(); }
  }
}
document.addEventListener('keydown', kkOnKey);
/* 正解したあとは、画面のどこをタップしても「次へ」（ボタン・リンク・入力欄の上は、それぞれの働きのまま）。
   書き終えて指を離したときのタップで飛ばないよう、答えてから少し待つ */
document.addEventListener('click', e => {
  if(!kkTapNextAt || Date.now() - kkTapNextAt < 400) return;
  if(!kkQ || !kkQ.answered || !document.querySelector('.kk-q') || document.getElementById('kkDrill')) return;
  if(e.target.closest && e.target.closest('button, a, input, textarea, select, label, summary')) return;
  if(kkW && kkW.retry) return;
  const b = kkVisibleNext();
  if(b){ kkTapNextAt = 0; b.click(); }
});
// 見えている「次へ」：答えたところの「次へ」（#kkWNext）か、下の「次へ」
function kkVisibleNext(){
  for(const id of ['kkWNext', 'kkNextBtn']){ const b = document.getElementById(id); if(b && b.offsetParent && !b.disabled) return b; }
  return null;
}
// 筆順データの線で字をかく（hl＝赤くする画の番号。-1なら全部黒）
function kkKakuSvg(c, hl){
  const st = kkStrokeMap()[c] || [];
  return `<svg class="kk-kakusvg" viewBox="0 0 109 109" width="150" height="150"><rect x="1" y="1" width="107" height="107" fill="#fff" stroke="#ccc"/>`
    + st.map((d, i) => `<path d="${d}" fill="none" stroke="${i === hl ? '#e0322b' : '#222'}" stroke-width="${i === hl ? 4.2 : 3.4}" stroke-linecap="round" stroke-linejoin="round"/>`).join('') + `</svg>`;
}
function kkSubmitNum(){
  if(!kkQ || kkQ.answered) return;
  const inp = document.getElementById('kkNumIn');
  const v = String(inp.value || '').replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xFEE0)).replace(/[^0-9]/g, '');
  if(!v){ const sb = kkSkipBtn(); if(sb && !String(inp.value || '').trim()){ sb.click(); return; } inp.focus(); return; }
  inp.disabled = true;
  kkFinish({ correct: +v === kkQ.it.num, given: v });
}
function kkSubmitAny(){ if(document.getElementById('kkYomiIn')) kkSubmitYomi(); else if(document.getElementById('kkNumIn')) kkSubmitNum(); else if(document.getElementById('kkOnIn')) kkSubmitOnkun(); }
// 音読みと訓読み：音読みの欄でEnter → 訓読みの欄へ（どちらも空ならとばす）
function kkOnEnter(){
  const on = document.getElementById('kkOnIn'), kun = document.getElementById('kkKunIn');
  if(!on.value.trim() && !kun.value.trim()){ const sb = kkSkipBtn(); if(sb){ sb.click(); return; } }
  kun.focus();
}
// 音読み・訓読みの両方が合っていて正解（ひらがな・カタカナどちらで打ってもよい。訓読みは送りがなまで）
function kkSubmitOnkun(){
  if(!kkQ || kkQ.answered) return;
  const on = document.getElementById('kkOnIn'), kun = document.getElementById('kkKunIn');
  const a = kkNormYomi(on.value), b = kkNormYomi(kun.value);
  if(!a && !b){ const sb = kkSkipBtn(); if(sb){ sb.click(); return; } on.focus(); return; }
  if(!a){ on.focus(); return; }
  if(!b){ kun.focus(); return; }
  const it = kkQ.it;
  const okOn = it.on.some(x => kkNormYomi(x) === a), okKun = it.kun.some(x => kkNormYomi(x) === b);
  on.disabled = kun.disabled = true;
  if(kkCtx.mode !== 'mock'){ on.classList.add(okOn ? 'kk-ok' : 'kk-ng'); kun.classList.add(okKun ? 'kk-ok' : 'kk-ng'); }
  kkFinish({ correct: okOn && okKun, given:`音：${on.value.trim()}　訓：${kun.value.trim()}` });
}
function kkSubmitYomi(){
  if(!kkQ || kkQ.answered) return;
  const inp = document.getElementById('kkYomiIn');
  const v = kkNormYomi(inp.value);
  if(!v){ const sb = kkSkipBtn(); if(sb){ sb.click(); return; } inp.focus(); return; }
  const ok = kkQ.it.ans.some(a => kkNormYomi(a) === v);
  inp.disabled = true;
  kkFinish({ correct:ok, given:inp.value.trim() });
}
function kkSubmitChoice(i){
  if(!kkQ || kkQ.answered) return;
  const ok = !!kkQ.choices[i].ok;
  if(kkCtx.mode === 'mock'){
    document.querySelectorAll('.kk-choices .choice').forEach((b, j) => b.classList.toggle('selected', j === i));
  }else{
    document.querySelectorAll('.kk-choices .choice').forEach((b, j) => {
      b.disabled = true;
      if(kkQ.choices[j].ok) b.classList.add('correct');
      else if(j === i) b.classList.add('wrong');
      else b.classList.add('dim');
    });
  }
  kkFinish({ correct:ok, given:kkQ.choices[i].t });
}
// 誤字訂正：字をタップすると直す画面を出す（まちがって触ったときのために「◀ 字を選びなおす」でもどれる）。
// 正しい字を選んだかどうかは、書いて「決定」を押したときにまとめて判定する
function kkTapGoji(i){
  if(!kkQ || kkQ.answered || kkQ.gojiPicked != null) return;
  const c = kkQ.it.goji.s[i];
  kkQ.gojiPicked = i;
  kkQ.gojiOk = (c === kkQ.it.goji.x);
  document.querySelectorAll('#kkGoji .kk-gc').forEach(el => { el.classList.toggle('on', +el.dataset.i === i); el.classList.remove('kk-ksel'); });
  document.getElementById('kkGoji').classList.add('kk-picked');
  const area = document.getElementById('kkWriteArea');
  area.style.display = '';
  document.getElementById('kkGojiMsg').textContent = `「${c}」を正しい字に直そう`;
  const bk = document.getElementById('kkGojiBack'); if(bk) bk.style.display = '';
  if(kkW && kkCanvas && kkCanvas === document.getElementById('kkCanvas')) kkGojiResetWriter();
  else kkWriterStart();
  kkKeySel = null;
}
function kkGojiResetWriter(){
  Object.assign(kkW, { ci:0, strokes:[], cur:[], drawing:false, pass:[], thumbs:[], hint:{}, hintUsed:false, busy:false, reveal:false, retry:false });
  kkSetWStatus('');
  kkSetWBtns('write');
  kkWriterProg(); kkRender();
}
function kkGojiBack(){
  if(!kkQ || kkQ.answered || kkQ.gojiPicked == null || !kkQ.it.goji) return;
  kkQ.gojiPicked = null; kkQ.gojiOk = false;
  document.querySelectorAll('#kkGoji .kk-gc').forEach(el => el.classList.remove('on'));
  document.getElementById('kkGoji').classList.remove('kk-picked');
  if(kkW) kkGojiResetWriter();
  document.getElementById('kkWriteArea').style.display = 'none';
}

/* ---------- 手書き（漢字Questの書くマスと同じ判定。1字ずつ書く） ---------- */
let kkCanvas = null, kkCtx2d = null;
function kkWriterHtml(ctx){
  return `<div class="kk-wprog" id="kkWProg"></div>
    <div class="kk-stage-wrap">
      <div class="kws-stage kk-stage" id="kkStage">
        <canvas id="kkCanvas"></canvas>
        <button class="kws-cornerBtn kws-cornerBtn--undo kk-undo" onclick="kkUndo()">一画戻す</button>
        ${ctx.mode === 'mock' ? '' : '<button class="kws-cornerBtn mb-hint-btn kk-hintbtn" id="kkHintBtn" onclick="kkHint()">一画目を表示</button>'}
      </div>
    </div>
    <div class="btn-row kk-wbtns" id="kkWBtns">${kkWBtnsHtml('write', ctx)}</div>
    <div class="kb-status kk-wstatus" id="kkWStatus"></div>`;
}
/* 書くマスの下のボタン（2027-01〜、教員の指示「機能しないボタンを置かない・まちがえたら近くのボタンが変わる」）。
   状態ごとに、その時に押せるボタンだけを出す：
   write＝書いている（決定・書き直す・わからない）／okuri＝送りがなを選んでいる（なし）／
   ok＝正解した（次へ。ヒントを使ったときは練習するも）／ng＝まちがえた・わからない（次へ・書き直す・練習する）／
   retry＝まちがえたあと書き直している（決定・練習する・次へ。書き直して正解しても記録はまちがいのまま、ジャンルレベルも上がらない） */
function kkWBtnsHtml(state, ctx, nextLabel){
  ctx = ctx || kkCtx || {};
  const mock = ctx.mode === 'mock';
  const nl = kkEsc(nextLabel || (document.getElementById('kkNextBtn') || {}).textContent || '次へ');
  const drill = `<button class="btn secondary kk-dkbtn" onclick="kkDrillOpen()">✍️ 練習する</button>`;
  switch(state){
    case 'write': return `${kkW && kkW.ci > 0 ? `<button class="btn secondary" onclick="kkPrevChar()">◀ ${kkW.ci}字目にもどる</button>` : ''}<button class="btn" id="kkWJudge" onclick="kkWriterCommit()">決定</button>
      <button class="btn secondary" onclick="kkWriterClear()">書き直す</button>
      ${mock ? '' : '<button class="btn secondary kk-dkbtn" onclick="kkDontKnowWrite()">🤔 わからない</button>'}`;
    case 'okuri': return '';
    case 'ok': return `<button class="btn" id="kkWNext" onclick="kkWNext()">${nl}</button>${kkW && kkW.hintUsed ? drill : ''}`;
    case 'ng': return `<button class="btn" id="kkWNext" onclick="kkWNext()">${nl}</button>
      ${kkW && kkW.reveal ? '<button class="btn secondary" onclick="kkWRetry()">書き直す</button>' : ''}${drill}`;
    case 'retry': return `<button class="btn" id="kkWJudge" onclick="kkWriterCommit()">決定</button>${drill}
      <button class="btn secondary" id="kkWNext" onclick="kkWNext()">${nl}</button>`;
  }
  return '';
}
function kkSetWBtns(state, nextLabel){
  const el = document.getElementById('kkWBtns'); if(!el) return;
  el.innerHTML = kkWBtnsHtml(state, kkCtx, nextLabel);
  el.style.display = el.innerHTML.trim() ? '' : 'none';
  const st = document.getElementById('kkStage');
  // 答えが決まったあと（書き直し中をのぞく）は、マスの角のボタン（一画戻す・一画目を表示）もかくす
  if(st) st.classList.toggle('kk-done', state === 'ok' || state === 'ng');
  const b = document.getElementById('kkWNext') || document.getElementById('kkWJudge');
  if(b && (state === 'ok' || state === 'ng')) setTimeout(() => { try{ b.focus({ preventScroll:true }); b.scrollIntoView({ block:'nearest', behavior:'smooth' }); }catch(e){} }, 30);
}
function kkWNext(){ const b = document.getElementById('kkNextBtn'); if(b) b.click(); }
// まちがえたあとに書き直す：まちがえた字から、正しい形を消して書き直す（記録は変えない）
function kkWRetry(){
  if(!kkW) return;
  kkW.retry = true; kkW.busy = false; kkW.reveal = false; kkW.strokes = []; kkW.cur = [];
  kkSetWStatus(`${[...kkW.target].length > 1 ? (kkW.ci + 1) + '字目を' : ''}もう一度書いてみよう（書き直しで正解しても、記録はまちがいのまま・レベルは上がりません）`);
  kkSetWBtns('retry');
  kkWriterProg(); kkRender();
}
function kkWriterStart(){
  const it = kkQ.it;
  kkW = { target:it.target, kdata:kkKdata(it.target), ci:0, strokes:[], cur:[], drawing:false, pass:[], thumbs:[], hint:{}, hintUsed:false, busy:false, reveal:false };
  kkCanvas = document.getElementById('kkCanvas');
  kkCtx2d = kkCanvas.getContext('2d');
  kkCanvas.width = KWS_CHAR_CELL_PX; kkCanvas.height = KWS_CHAR_CELL_PX;
  const stage = document.getElementById('kkStage');
  stage.style.width = 'min(calc(100vw - 148px), 300px)';
  stage.style.aspectRatio = '1 / 1';
  kkCanvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    if(!kkW || kkW.busy) return;
    kkCanvas.setPointerCapture(e.pointerId);
    kkW.drawing = true; kkW.cur = [kkToPx(e)]; kkRender();
  });
  kkCanvas.addEventListener('pointermove', e => { if(!kkW || !kkW.drawing) return; kkW.cur.push(kkToPx(e)); kkRender(); });
  kkCanvas.addEventListener('pointerup', () => { if(!kkW || !kkW.drawing) return; kkW.drawing = false; if(kkW.cur.length >= 2) kkW.strokes.push(kkW.cur); kkW.cur = []; kkRender(); });
  kkCanvas.addEventListener('pointercancel', () => { if(!kkW) return; kkW.drawing = false; kkW.cur = []; kkRender(); });
  kkWriterProg();
  kkRender();
}
function kkToPx(e){ const r = kkCanvas.getBoundingClientRect(); return { x:(e.clientX - r.left) * (kkCanvas.width / r.width), y:(e.clientY - r.top) * (kkCanvas.height / r.height) }; }
function kkWriterProg(){
  const el = document.getElementById('kkWProg');
  if(!el || !kkW) return;
  const n = [...kkW.target].length;
  el.innerHTML = n > 1 ? [...Array(n)].map((_, i) => {
    if(i < kkW.ci) return `<span class="kk-wdone" title="${i + 1}字目にもどる" onclick="kkGoChar(${i})">${kkW.thumbs[i] ? `<img src="${kkW.thumbs[i]}" alt="">` : ''}${kkCtx && kkCtx.mode === 'mock' ? '' : '<b>○</b>'}</span>`;
    return `<span class="${i === kkW.ci ? 'cur' : ''}">${i + 1}</span>`;
  }).join('') + `<em>${kkW.ci + 1}字目を書こう（全${n}字）</em>` : '';
}
function kkRender(){
  if(!kkCtx2d || !kkW) return;
  const c = kkCtx2d, P = KWS_CHAR_CELL_PX;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, P, P);
  c.save(); c.strokeStyle = '#cfcfcf'; c.lineWidth = 1; c.setLineDash([5, 5]);
  c.strokeRect(1, 1, P - 2, P - 2);
  c.beginPath(); c.moveTo(P / 2, 0); c.lineTo(P / 2, P); c.moveTo(0, P / 2); c.lineTo(P, P / 2); c.stroke(); c.restore();
  const kd = kkW.kdata, ci = kkW.ci;
  const drawTarget = (color, onlyFirst) => {
    const start = kd.firstStrokeIndices[ci];
    const end = onlyFirst ? start + 1 : (ci + 1 < kd.charCount ? kd.firstStrokeIndices[ci + 1] : kd.strokes.length);
    c.save(); c.translate(0, -ci * P); c.strokeStyle = color; c.lineWidth = KWS_REVEAL_WIDTH_PX; c.lineCap = 'round'; c.lineJoin = 'round';
    for(let i = start; i < end; i++) c.stroke(kd.strokes[i].path2D);
    c.restore();
  };
  if(kkW.reveal) drawTarget('rgba(46,125,50,.45)', false);
  else if(kkW.hint[ci]) drawTarget('rgba(230,120,40,.55)', true);
  c.save(); c.strokeStyle = '#3b6fd1'; c.lineWidth = KWS_INK_WIDTH_PX; c.lineCap = 'round'; c.lineJoin = 'round';
  kkW.strokes.concat([kkW.cur]).forEach(p => {
    if(p.length < 2) return;
    c.beginPath(); c.moveTo(p[0].x, p[0].y); for(let i = 1; i < p.length; i++) c.lineTo(p[i].x, p[i].y); c.stroke();
  });
  c.restore();
}
function kkUndo(){ if(!kkW || kkW.busy || kkW.drawing) return; kkW.strokes.pop(); kkRender(); }
function kkWriterClear(){ if(!kkW || kkW.busy) return; kkW.strokes = []; kkW.cur = []; kkSetWStatus(''); kkRender(); }
function kkHint(){
  if(!kkW || kkW.busy) return;
  kkW.hint[kkW.ci] = true; kkW.hintUsed = true;
  const b = document.getElementById('kkHintBtn'); if(b) b.disabled = true;
  kkSetWStatus('一画目を表示（正解しても、ダメージは半分）');
  kkRender();
}
function kkSetWStatus(t, cls){ const el = document.getElementById('kkWStatus'); if(el){ el.textContent = t; el.className = 'kb-status kk-wstatus' + (cls ? ' ' + cls : ''); } }
function kkThumb(){
  try{
    const t = document.createElement('canvas'); t.width = 72; t.height = 72;
    const g = t.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 72, 72);
    g.drawImage(kkCanvas, 0, 0, 72, 72);
    return t.toDataURL('image/png');
  }catch(e){ return ''; }
}
function kkJudgeCurrentChar(){
  const kd = kkW.kdata, ci = kkW.ci;
  if(!kkW.strokes.length) return false;
  const prev = kwsCtx;
  kwsCtx = kkCtx2d;
  let ok = false;
  try{
    const logical = kkW.strokes.map(s => ci ? s.map(p => ({ x:p.x, y:p.y + ci * KWS_CHAR_CELL_PX })) : s);
    const r = kwsEvaluateCharacters(kd, logical, kwsProfile, kwsProfileSmall);
    ok = !!(r[ci] && r[ci].passCore);
  }catch(e){ ok = false; }
  kwsCtx = prev;
  return ok;
}
/* 2字以上の言葉（2027-01〜、教員の指示「正解していると勝手に2文字目に進むのではなく、丸付けをして、マルなら進む」）：
   練習・復習では、1字書くごとに「決定」で丸つけをし、○なら次の字のマスに進む（×ならその場で答えが決まる）。
   模試・実力診断は途中で正誤を見せないので、「決定」で次の字へ進むだけ */
function kkGoNextChar(){
  kwsPlayCorrectSound();
  kkSetWStatus(`○ ${kkW.ci + 1}字目 正解！ つぎは${kkW.ci + 2}字目`, 'ok');
  kkMoveChar(kkW.ci + 1);
}
/* 前の字にもどる（2027-01〜、教員の指示「1文字目を書いた後、2文字目を考えているときに1文字目に戻ることもできるように。
   まちがって次を押した場合に戻れなくて困る」）。書いた線は字ごとに取っておき、もどったときも、また進んだときも、そのまま続きから直せる。
   もどった字は、もう一度「決定」で丸つけ（模試は記録）し直す */
function kkMoveChar(to){
  const W = kkW; if(!W) return;
  W.saved = W.saved || {};
  W.saved[W.ci] = W.strokes.slice();
  W.ci = to; W.strokes = (W.saved[to] || []).slice(); W.cur = [];
  if(W.pass) W.pass.length = Math.min(W.pass.length, to);
  kkWriterProg(); kkRender();
  const b = document.getElementById('kkHintBtn'); if(b) b.disabled = !!W.hint[to];
  kkSetWBtns('write');
}
function kkGoChar(i){
  if(!kkW || kkW.busy || kkW.retry || kkW.drawing || !kkQ || kkQ.answered || i >= kkW.ci) return;
  kkSetWStatus(`${i + 1}字目を書き直そう（書き直したら「決定」）`);
  kkMoveChar(i);
}
function kkPrevChar(){ if(kkW) kkGoChar(kkW.ci - 1); }
function kkWriterCommit(){
  if(!kkW || kkW.busy || !kkQ) return;
  if(kkW.retry){ kkRetryCommit(); return; }
  if(kkQ.answered) return;
  const mock = kkCtx.mode === 'mock';
  if(!kkW.strokes.length && !mock){ kkSetWStatus('まず書いてから「決定」を押そう', 'ng'); return; }
  if(kkQ.it.goji && !kkQ.gojiOk && !mock){
    // 練習：まちがっていない字を直そうとした → どの字がまちがいかを見せて不正解
    const g = kkQ.it.goji, xi = g.s.indexOf(g.x);
    const el = document.querySelector(`#kkGoji .kk-gc[data-i="${xi}"]`);
    if(el) el.classList.add('x');
    kkW.thumbs[kkW.ci] = kkThumb(); kkW.pass[kkW.ci] = false;
    kkFinish({ correct:false, thumbs:kkW.thumbs.slice(), given:`「${g.s[kkQ.gojiPicked]}」を選んだ` });
    return;
  }
  const ok = kkJudgeCurrentChar();
  kkW.thumbs[kkW.ci] = kkThumb();
  kkW.pass[kkW.ci] = ok;
  const n = [...kkW.target].length;
  const last = kkW.ci >= n - 1;
  if(!mock){
    if(!ok){
      // 漢字Questと同じ：まちがえたら、その場で正しい形を重ねて見せる
      kkW.busy = true; kkW.reveal = true; kkRender();
      kwsPlayWrongSound();
      kkSetWStatus('× 正しい形と違うようです（緑が正しい形）', 'ng');
      kkFinish({ correct:false, hint:kkW.hintUsed, thumbs:kkW.thumbs.slice() });
      return;
    }
    if(!last){ kkGoNextChar(); return; }
    kkW.busy = true;
    if(kkQ.it.okuri){ kkSetWStatus('○ 漢字は正解！ つぎに送りがなを選ぼう', 'ok'); kwsPlayCorrectSound(); kkSetWBtns('okuri'); kkShowOkuri(); return; }
    kkSetWStatus('');
    kkFinish({ correct:true, hint:kkW.hintUsed, thumbs:kkW.thumbs.slice() });
    return;
  }
  // 模試：その場では正誤を見せず、次の字・次の問題へ
  if(!last){
    kkSetWStatus('');
    kkMoveChar(kkW.ci + 1);
    return;
  }
  kkW.busy = true;
  if(kkQ.it.okuri){ kkShowOkuri(); return; }
  kkFinish({ correct:kkW.pass.every(Boolean) && (!kkQ.it.goji || kkQ.gojiOk), thumbs:kkW.thumbs.slice(),
    given: kkQ.it.goji && kkQ.gojiPicked != null ? `「${kkQ.it.goji.s[kkQ.gojiPicked]}」を選んだ` : '' });
}
// 書き直し：丸つけだけをして、記録（間違い箱・復習・ジャンルレベル）には何も入れない
function kkRetryCommit(){
  if(!kkW.strokes.length){ kkSetWStatus('まず書いてから「決定」を押そう', 'ng'); return; }
  const ok = kkJudgeCurrentChar();
  const last = kkW.ci >= [...kkW.target].length - 1;
  if(!ok){
    kkW.busy = true; kkW.reveal = true; kkRender(); kwsPlayWrongSound();
    kkSetWStatus('× まだ正しい形と違うようです（緑が正しい形）。「練習する」で書き順から確かめよう', 'ng');
    kkW.retry = false; kkSetWBtns('ng');
    return;
  }
  kkW.thumbs[kkW.ci] = kkThumb();
  if(!last){ kkGoNextChar(); return; }
  kwsPlayCorrectSound();
  kkW.busy = true; kkW.retry = false; kkW.ci = [...kkW.target].length; kkWriterProg(); kkW.ci--;
  kkSetWStatus('○ 書き直して正解！（記録はまちがいのまま・レベルは上がりません。間違い箱から、もう一度出ます）', 'ok');
  kkSetWBtns('ok');
}
/* ---------- その場で練習（2026-12-31〜、教員の指示「書き取りの練習中に、わからない漢字はその場で練習できる仕組み」） ----------
   分野別対策・復習の手書きの問題で、「わからない」を押したとき／まちがえたときに、答えの字を1字ずつ練習する。
   ①書き順を見る（筆順データの画を順に描くアニメーション。画の番号つき）→ ②なぞる（うすい手本の上に書く）→
   ③見ないで書く（2回正解で次の字へ）。②③は漢字Questと同じ手書きの判定（kwsEvaluateCharacters）。
   まちがえたら正しい形（緑）を重ねて見せ、同じ段階をやり直す。
   問題の記録は、ふつうにまちがえたときと同じ（間違い箱に入るので、3問以内にもう一度出る＝練習した字をすぐ思い出す） */
const KK_DRILL_RECALL = 2;          // ③見ないで書く：この回数正解したら次の字へ
let kkD = null, kkDCanvas = null, kkDCtx = null;
// 「わからない」：正しい形を見せて不正解にし、そのまま練習を開く
function kkDontKnowWrite(){
  if(!kkQ || kkQ.answered || !kkW || kkW.busy) return;
  kkW.busy = true; kkW.reveal = true; kkRender();
  kkSetWStatus('正しい形（緑）を見て、練習しよう', 'ng');
  kkQ.dontKnow = true;
  kkFinish({ correct:false, hint:kkW.hintUsed, given:'わからない', thumbs:kkW.thumbs.slice() });
  setTimeout(kkDrillOpen, 350);
}
function kkDrillOpen(){
  if(!kkQ || kkQ.it.type !== 'write') return;
  const it = kkQ.it;
  const chars = [...it.target].filter(c => kkStrokeMap()[c]);
  if(!chars.length) return;
  kkDrillCss();
  kkD = { it, chars, ci:0, stage:'see', ok:0, done:{}, strokes:[], cur:[], drawing:false, reveal:false, busy:false };
  const ov = document.createElement('div');
  ov.id = 'kkDrill'; ov.className = 'kk-drill-ov';
  document.body.appendChild(ov);
  document.body.classList.add('kk-drill-lock');
  kkDrillShow();
}
function kkDrillClose(){
  const ov = document.getElementById('kkDrill');
  if(ov) ov.remove();
  document.body.classList.remove('kk-drill-lock');
  kkD = null; kkDCanvas = null; kkDCtx = null;
  const b = document.getElementById('kkWNext') || document.getElementById('kkNextBtn');
  if(b){ b.scrollIntoView({ block:'center' }); setTimeout(() => { try{ b.focus(); }catch(e){} }, 30); }
}
// 筆順のアニメーション（画を順に描く。画の番号は書きはじめの位置に）
function kkDrillSvg(c, anim){
  const st = kkStrokeMap()[c] || [];
  const nums = st.map((d, i) => {
    const m = String(d).match(/^\s*[Mm]\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/);
    return m ? `<text x="${(+m[1] - 4).toFixed(1)}" y="${(+m[2] - 3).toFixed(1)}" class="kk-dnum" style="${anim ? `animation-delay:${(i * 0.7).toFixed(2)}s` : 'opacity:1'}">${i + 1}</text>` : '';
  }).join('');
  return `<svg class="kk-dsvg" viewBox="0 0 109 109"><rect x="1" y="1" width="107" height="107" fill="#fff" stroke="#ccc"/>
    <path d="M54.5 1V108M1 54.5H108" stroke="#e3e3e3" stroke-dasharray="3 3"/>
    ${st.map(d => `<path d="${d}" fill="none" stroke="#e6e6e6" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
    ${st.map((d, i) => `<path d="${d}" pathLength="1" class="kk-dstroke" style="${anim ? `animation-delay:${(i * 0.7).toFixed(2)}s` : 'stroke-dashoffset:0;opacity:1;animation:none'}" fill="none" stroke="#222" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
    ${nums}</svg>`;
}
function kkDrillShow(){
  const D = kkD, ov = document.getElementById('kkDrill');
  if(!D || !ov) return;
  const c = D.chars[D.ci], it = D.it;
  const n = (kkStrokeMap()[c] || []).length;
  const steps = [['see', '①書き順を見る'], ['trace', '②なぞる'], ['recall', `③見ないで書く（${KK_DRILL_RECALL}回）`]];
  const si = steps.findIndex(x => x[0] === D.stage);
  const head = `<div class="kk-dhead"><b>✍️ その場で練習</b><button class="kk-quit" onclick="kkDrillClose()">とじる</button></div>
    <div class="kk-dword">${D.chars.length > 1 ? D.chars.map((x, i) => `<button class="kk-dch ${i === D.ci ? 'on' : D.done[i] ? 'done' : ''}" onclick="kkDrillChar(${i})" aria-label="「${kkEsc(x)}」を練習">${kkEsc(x)}${D.done[i] ? '<i>○</i>' : ''}</button>`).join('') : ''}
      <div class="kk-sub">${kkEsc(it.ansText || it.target)}${it.e ? '　' + kkEsc(it.e) : ''}</div></div>
    <div class="kk-dsteps">${steps.map((x, i) => `<button class="kk-dst ${i === si ? 'on' : ''}" onclick="kkDrillGo('${x[0]}')">${x[1]}</button>`).join('')}</div>
    <div class="kk-dtip">${D.chars.length > 1 ? '字や' : ''}練習のしかたは、タップして自由に選べます</div>`;
  let body;
  if(D.stage === 'see'){
    body = `<div class="kk-dsee">${kkDrillSvg(c, true)}</div>
      <div class="kk-prompt">「${kkEsc(c)}」は全部で <b>${n}画</b>。書き順をよく見よう（指で空に書いてみよう）</div>
      <div class="btn-row"><button class="btn" onclick="kkDrillGo('trace')">なぞってみる</button><button class="btn secondary" onclick="kkDrillShow()">もう一度見る</button></div>`;
  }else{
    const tr = D.stage === 'trace';
    body = `<div class="kk-prompt">${tr ? `うすい字を、書き順どおりになぞろう` : `見ないで「${kkEsc(c)}」を書こう　<b>${D.ok}／${KK_DRILL_RECALL}</b>`}</div>
      <div class="kk-stage-wrap"><div class="kws-stage kk-stage" id="kkDStage"><canvas id="kkDCanvas"></canvas>
        <button class="kws-cornerBtn kws-cornerBtn--undo kk-undo" onclick="kkDrillUndo()">一画戻す</button></div></div>
      <div class="btn-row kk-wbtns"><button class="btn" id="kkDJudge" onclick="kkDrillJudge()">決定</button><button class="btn secondary" onclick="kkDrillClear()">書き直す</button>
        <button class="btn secondary" onclick="kkDrillGo('see')">書き順を見る</button></div>
      <div class="kb-status kk-wstatus" id="kkDStatus"></div>`;
  }
  ov.innerHTML = `<div class="kk-drill card">${head}${body}</div>`;
  if(D.stage !== 'see') kkDrillCanvas();
}
function kkDrillChar(i){ if(!kkD || i === kkD.ci && kkD.stage === 'see') return; kkD.ci = i; kkDrillGo('see'); }
function kkDrillGo(stage){ if(!kkD) return; kkD.stage = stage; kkD.strokes = []; kkD.cur = []; kkD.reveal = false; kkD.busy = false; if(stage !== 'recall') kkD.ok = 0; kkDrillShow(); }
function kkDrillCanvas(){
  const D = kkD;
  D.kd = kkKdata(D.chars[D.ci]);
  kkDCanvas = document.getElementById('kkDCanvas');
  kkDCtx = kkDCanvas.getContext('2d');
  kkDCanvas.width = KWS_CHAR_CELL_PX; kkDCanvas.height = KWS_CHAR_CELL_PX;
  const stage = document.getElementById('kkDStage');
  stage.style.width = 'min(calc(100vw - 120px), 300px)';
  stage.style.aspectRatio = '1 / 1';
  const px = e => { const r = kkDCanvas.getBoundingClientRect(); return { x:(e.clientX - r.left) * (kkDCanvas.width / r.width), y:(e.clientY - r.top) * (kkDCanvas.height / r.height) }; };
  kkDCanvas.addEventListener('pointerdown', e => { e.preventDefault(); if(!kkD || kkD.busy) return; kkDCanvas.setPointerCapture(e.pointerId); kkD.drawing = true; kkD.cur = [px(e)]; kkDrillRender(); });
  kkDCanvas.addEventListener('pointermove', e => { if(!kkD || !kkD.drawing) return; kkD.cur.push(px(e)); kkDrillRender(); });
  kkDCanvas.addEventListener('pointerup', () => { if(!kkD || !kkD.drawing) return; kkD.drawing = false; if(kkD.cur.length >= 2) kkD.strokes.push(kkD.cur); kkD.cur = []; kkDrillRender(); });
  kkDCanvas.addEventListener('pointercancel', () => { if(!kkD) return; kkD.drawing = false; kkD.cur = []; kkDrillRender(); });
  kkDrillRender();
}
function kkDrillRender(){
  const D = kkD, c = kkDCtx;
  if(!D || !c) return;
  const P = KWS_CHAR_CELL_PX;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, P, P);
  c.save(); c.strokeStyle = '#cfcfcf'; c.lineWidth = 1; c.setLineDash([5, 5]);
  c.strokeRect(1, 1, P - 2, P - 2);
  c.beginPath(); c.moveTo(P / 2, 0); c.lineTo(P / 2, P); c.moveTo(0, P / 2); c.lineTo(P, P / 2); c.stroke(); c.restore();
  const model = color => { c.save(); c.strokeStyle = color; c.lineWidth = KWS_REVEAL_WIDTH_PX; c.lineCap = 'round'; c.lineJoin = 'round'; D.kd.strokes.forEach(s => c.stroke(s.path2D)); c.restore(); };
  if(D.stage === 'trace') model('rgba(0,0,0,.13)');
  if(D.reveal) model('rgba(46,125,50,.45)');
  c.save(); c.strokeStyle = '#3b6fd1'; c.lineWidth = KWS_INK_WIDTH_PX; c.lineCap = 'round'; c.lineJoin = 'round';
  D.strokes.concat([D.cur]).forEach(p => {
    if(p.length < 2) return;
    c.beginPath(); c.moveTo(p[0].x, p[0].y); for(let i = 1; i < p.length; i++) c.lineTo(p[i].x, p[i].y); c.stroke();
  });
  c.restore();
}
function kkDrillUndo(){ if(!kkD || kkD.busy || kkD.drawing) return; kkD.strokes.pop(); kkDrillRender(); }
function kkDrillClear(){ if(!kkD) return; kkD.strokes = []; kkD.cur = []; kkD.reveal = false; kkD.busy = false; kkDrillStatus(''); kkDrillRender(); }
function kkDrillStatus(t, cls){ const el = document.getElementById('kkDStatus'); if(el){ el.textContent = t; el.className = 'kb-status kk-wstatus' + (cls ? ' ' + cls : ''); } }
function kkDrillJudge(){
  const D = kkD;
  if(!D || D.busy) return;
  if(!D.strokes.length){ kkDrillStatus('まず書いてから「決定」を押そう', 'ng'); return; }
  let ok = false;
  const prev = kwsCtx; kwsCtx = kkDCtx;
  try{ const r = kwsEvaluateCharacters(D.kd, D.strokes, kwsProfile, kwsProfileSmall); ok = !!(r[0] && r[0].passCore); }catch(e){ ok = false; }
  kwsCtx = prev;
  D.busy = true;
  if(!ok){
    kwsPlayWrongSound();
    D.reveal = true; kkDrillRender();
    kkDrillStatus('× 正しい形（緑）とくらべてみよう。もう一度！', 'ng');
    setTimeout(() => { if(kkD === D){ D.strokes = []; D.reveal = false; D.busy = false; kkDrillRender(); } }, 1400);
    return;
  }
  kwsPlayCorrectSound();
  if(D.stage === 'trace'){
    kkDrillStatus('○ じょうず！ 次は見ないで書こう', 'ok');
    setTimeout(() => { if(kkD === D) kkDrillGo('recall'); }, 700);
    return;
  }
  D.ok++;
  if(D.ok < KK_DRILL_RECALL){
    kkDrillStatus(`○ 正解！ あと${KK_DRILL_RECALL - D.ok}回`, 'ok');
    setTimeout(() => { if(kkD === D){ D.strokes = []; D.busy = false; kkDrillShow(); } }, 700);
    return;
  }
  // この字は練習おわり → 次の字／おわり
  if(D.ci + 1 < D.chars.length){
    D.done[D.ci] = true;
    kkDrillStatus(`○ 「${D.chars[D.ci]}」はばっちり！ 次の字へ`, 'ok');
    setTimeout(() => { if(kkD === D){ D.ci++; kkDrillGo('see'); } }, 800);
    return;
  }
  setTimeout(() => {
    if(kkD !== D) return;
    const ov = document.getElementById('kkDrill');
    ov.innerHTML = `<div class="kk-drill card"><div class="kk-dhead"><b>✍️ その場で練習</b></div>
      <div class="kk-ddone">🎉 「${kkEsc(D.it.target)}」の練習ができた！</div>
      <p class="kk-sub" style="text-align:center">この問題は「間違い箱」に入っているので、すぐにもう一度出ます。今度は思い出して書こう。</p>
      <div class="btn-row" style="justify-content:center"><button class="btn" onclick="kkDrillClose()">もとの問題にもどる</button><button class="btn secondary" onclick="kkD.ci=0;kkDrillGo('see')">もう一度練習する</button></div></div>`;
  }, 700);
}
function kkDrillCss(){
  if(document.getElementById('kkDrillCss')) return;
  const s = document.createElement('style');
  s.id = 'kkDrillCss';
  s.textContent = `
  body.kk-drill-lock{overflow:hidden;}
  .kk-drill-ov{position:fixed;inset:0;z-index:9000;background:rgba(20,22,40,.55);display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:16px 10px;}
  .kk-drill{width:100%;max-width:520px;margin:0;}
  .kk-dhead{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;}
  .kk-dhead .kk-quit{color:var(--ink);}
  .kk-dword{text-align:center;margin:4px 0 8px;}
  .kk-dword .kk-dch{position:relative;display:inline-block;font:inherit;font-size:1.6rem;width:1.9em;margin:0 3px;padding:2px 0;background:#fff;border:1px solid var(--line);border-bottom:3px solid var(--line);border-radius:8px;color:#999;cursor:pointer;}
  .kk-dword .kk-dch i{position:absolute;top:-6px;right:-6px;font-style:normal;font-size:.7rem;background:var(--accent2);color:#fff;border-radius:99px;width:1.4em;height:1.4em;line-height:1.4em;}
  .kk-dword .kk-dch.on{color:var(--ink);border-color:var(--accent2);font-weight:bold;}
  .kk-dword .kk-dch.done{color:var(--accent2);}
  .kk-dsteps{display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin:6px 0 10px;font-size:.78rem;}
  .kk-dsteps .kk-dst{font:inherit;font-size:.82rem;background:#fff;border:1px solid var(--line);border-radius:99px;padding:6px 10px;color:var(--sub);cursor:pointer;}
  .kk-dsteps .kk-dst.on{background:var(--accent2);border-color:var(--accent2);color:#fff;font-weight:bold;}
  .kk-dsteps .kk-dst.done{color:var(--accent2);border-color:var(--accent2);}
  .kk-dtip{text-align:center;font-size:.75rem;color:var(--sub);margin:-4px 0 8px;}
  .kk-dsee{display:flex;justify-content:center;}
  .kk-dsvg{width:min(70vw,260px);height:auto;}
  .kk-dstroke{stroke-dasharray:1;stroke-dashoffset:1;opacity:0;animation:kkDraw .55s ease forwards;}
  @keyframes kkDraw{0%{opacity:1;stroke-dashoffset:1;}100%{opacity:1;stroke-dashoffset:0;}}
  .kk-dnum{font-size:6.5px;fill:#e0322b;font-weight:bold;opacity:0;animation:kkNum .1s forwards;}
  @keyframes kkNum{to{opacity:1;}}
  .kk-ddone{font-size:1.25rem;font-weight:bold;text-align:center;margin:18px 0 8px;}
  .kk-drillrow{margin-top:8px;}
  .kk-dkbtn{font-size:.85rem;}`;
  document.head.appendChild(s);
}

// 送りがなを選ぶ（漢字を書いたあと）
function kkShowOkuri(){
  const it = kkQ.it, area = document.getElementById('kkOkuriArea');
  kkKeySel = null;
  const j = document.getElementById('kkWJudge'); if(j) j.disabled = true;
  area.innerHTML = `<div class="kk-prompt">送りがなを選ぼう：<b>${kkEsc(it.target)}</b>＋？</div>
    <div class="kk-okuri">${it.okuri.opts.map((o, i) => `<button class="choice" onclick="kkPickOkuri(${i})">${kkEsc(it.target)}<b>${kkEsc(o)}</b>${kkKeyHint(i)}</button>`).join('')}</div>`;
}
function kkPickOkuri(i){
  if(!kkQ || kkQ.answered) return;
  const it = kkQ.it, o = it.okuri.opts[i], okO = o === it.okuri.ans;
  const btns = document.querySelectorAll('.kk-okuri .choice');
  btns.forEach((b, j) => { b.disabled = true; if(kkCtx.mode === 'mock') b.classList.toggle('selected', j === i); else if(it.okuri.opts[j] === it.okuri.ans) b.classList.add('correct'); else if(j === i) b.classList.add('wrong'); });
  const okK = kkW ? kkW.pass.every(Boolean) : false;
  kkFinish({ correct:okK && okO, hint:kkW && kkW.hintUsed, thumbs:kkW ? kkW.thumbs.slice() : [], given:`送りがな「${o}」` });
}

// 答えが決まった（全モード共通の後始末）
function kkFinish(res){
  if(!kkQ || kkQ.answered) return;
  kkQ.answered = true;
  const mock = kkCtx.mode === 'mock';
  if(!mock){
    if(res.correct) kwsPlayCorrectSound(); else if(!(kkW && kkW.reveal)) kwsPlayWrongSound();
    const it = kkQ.it;
    const fb = document.getElementById('kkFeedback');
    const verdict = res.correct ? (res.hint ? '○ 正解（ヒントあり）' : '○ 正解！') : '× 残念…';
    const big = (it.type === 'write') ? `<div class="kk-reveal">正しくは <b>${kkEsc(it.okuri ? it.ansText : it.target)}</b></div>` : '';
    fb.className = 'feedback show ' + (res.correct ? 'ok' : 'ng');
    fb.innerHTML = `<div class="verdict">${verdict}</div>${big}<div>正解：${kkEsc(it.ansText || (it.ans ? it.ans.join('／') : ''))}</div>${it.e ? `<div class="kk-expl">${kkEsc(it.e).replace(/\n/g, '<br>')}</div>` : ''}${kkReibunHtml(it)}`;
  }
  kkCtx.onAnswer(res);
  // 選ぶ・読みを入れる・数を入れる問題（練習・復習）：下までスクロールしなくていいように、答えたところに「次へ」を出す
  // （読み・数は「答える」ボタンが「次へ」に変わる。選ぶ問題は選択肢のすぐ下に出す）
  if(!mock && kkQ.it.type !== 'write'){
    const row = document.getElementById('kkNextRow'), nb = document.getElementById('kkNextBtn');
    if(row && nb){
      const label = nb.textContent;
      row.style.display = 'none';
      const inl = document.querySelector('.kk-q .ans-row .btn.inline');
      let btn;
      if(inl){ inl.outerHTML = `<button class="btn inline" id="kkWNext" onclick="kkWNext()">${kkEsc(label)}</button>`; }
      else{
        const ch = document.querySelector('.kk-q .kk-choices');
        if(ch) ch.insertAdjacentHTML('afterend', `<div class="btn-row kk-wbtns" id="kkWBtns"><button class="btn" id="kkWNext" onclick="kkWNext()">${kkEsc(label)}</button></div>`);
      }
      btn = document.getElementById('kkWNext');
      if(btn) setTimeout(() => { try{ btn.focus({ preventScroll:true }); btn.scrollIntoView({ block:'nearest', behavior:'smooth' }); }catch(e){} }, 30);
      else row.style.display = '';
    }
  }
  // 手書きの問題（練習・復習）：下の「次へ」はかくし、書くマスのすぐ下のボタンを「次へ」などに変える
  if(!mock && kkQ.it.type === 'write'){
    const row = document.getElementById('kkNextRow'), nb = document.getElementById('kkNextBtn');
    const label = nb ? nb.textContent : '次へ';
    if(row) row.style.display = 'none';
    // 書くマスが出ていないとき（誤字訂正で字を選ぶ前に終わったときなど）は、ボタンの列を答えのすぐ下に移す
    const wa = document.getElementById('kkWriteArea'), wb = document.getElementById('kkWBtns');
    if(!wb) document.getElementById('kkFeedback').insertAdjacentHTML('afterend', '<div class="btn-row kk-wbtns" id="kkWBtns"></div>');
    else if(wa && wa.style.display === 'none' && wa.contains(wb)) document.getElementById('kkFeedback').after(wb);
    kkSetWBtns(res.correct && !res.hint ? 'ok' : (res.correct ? 'ok' : 'ng'), label);
  }
  kkTapNextAt = (!mock && res.correct) ? Date.now() : 0;
  const gb = document.getElementById('kkGojiBack'); if(gb) gb.style.display = 'none';
}

/* ================= 分野別対策（10問でボスと戦う） ================= */
let kkSession = null;
function kkStartPractice(scope){
  kkInjectCss(); kkBuild();
  if(scope !== 'mix' && !KK_POOL[scope].length){ alert('この分野の問題データを読み込めませんでした'); return; }
  kkSession = { scope, n:0, hp:KK_BOSS_HP, combo:0, results:[], last:null, boss:kkBossFor(scope), gains:kkNewGains() };
  kkPracticeNext();
}
function kkPracticeNext(){
  const s = kkSession;
  if(!s) return;
  if(s.n >= KK_SESSION_LEN || s.hp <= 0){ kkPracticeEnd(); return; }
  const pick = kkPickNext(s.scope, s.last);
  if(!pick){ kkShowMenu(); return; }
  s.last = pick.id; s.n++;
  const q = kkMakeQ(pick.id);
  const tag = pick.why === 'box' ? '<span class="kk-tag kk-tag-box">📦 間違い箱</span>' : pick.why === 'review' ? `<span class="kk-tag kk-tag-rv">🔁 復習（段階${pick.stage || 1}）</span>` : '';
  const title = s.scope === 'mix' ? '苦手ミックス' : `（${KK_SEC[s.scope].no}）${KK_SEC[s.scope].name}`;
  screen.innerHTML = `
    <div class="kk-battle">
      <div class="kk-bhead"><span>⚔️ ${kkEsc(title)}　${s.n}／${KK_SESSION_LEN}問</span><button class="kk-quit" onclick="kkConfirmQuit()">やめる</button></div>
      ${kkBossBarHtml()}
    </div>
    <div class="card" id="kkQCard"></div>
    <div id="kkNextRow" class="btn-row" style="display:none"><button class="btn" id="kkNextBtn" onclick="kkPracticeNext()">次へ</button></div>`;
  kkMountQuestion(q, { mode:'practice', tag, onAnswer:kkPracticeAnswered }, document.getElementById('kkQCard'));
  window.scrollTo(0, 0);
}
function kkBossBarHtml(pose){
  const s = kkSession, b = s.boss;
  const img = mbEnemySpriteSrc(b, pose || (s.hp <= 0 ? 'defeat' : 'pose1'));
  const focus = s.combo >= KK_FOCUS_COUNT;
  return `<div class="kk-boss" id="kkBoss">
    <div class="kk-boss-img">${img ? `<img id="kkBossImg" src="${img}" alt="">` : `<span class="kk-emoji">${b.icon || '👾'}</span>`}</div>
    <div class="kk-boss-info">
      <div class="kk-boss-name">${kkEsc(b.name || '番人')}<span class="kk-sub">（${s.scope === 'mix' ? '苦手の番人' : KK_SEC[s.scope].name + 'の番人'}）</span></div>
      <div class="kk-hp"><i id="kkHpFill" style="width:${Math.max(0, s.hp) / KK_BOSS_HP * 100}%"></i></div>
      <div class="kk-combo" id="kkCombo">${s.combo ? `${s.combo}連続正解` : ''}${focus ? '　🔥集中（ダメージ1.5倍）' : ''}</div>
    </div>
  </div>`;
}
function kkPracticeAnswered(res){
  const s = kkSession;
  const lr = kkRecord(kkQ.id, res.correct, res.hint);
  kkAddGain(s.gains, lr, kkQ.it.sec);
  kkLvNote(lr);
  s.results.push({ id:kkQ.id, correct:res.correct, hint:!!res.hint });
  let dmg = 0;
  if(res.correct){
    s.combo++;
    dmg = KK_DMG * (s.combo > KK_FOCUS_COUNT ? KK_FOCUS_MULT : 1) * (res.hint ? KK_HINT_MULT : 1);
    s.hp -= dmg;
    const st = loadStats(); const k = kkStore(st);
    if(s.combo > k.bestCombo){ k.bestCombo = s.combo; saveStats(st); }
  }else{
    s.combo = 0;
  }
  // ボスの表示を更新（当たった／外した）
  const boss = document.getElementById('kkBoss');
  if(boss){
    boss.outerHTML = kkBossBarHtml(res.correct ? (s.hp <= 0 ? 'defeat' : 'defense') : 'attack');
    const nb = document.getElementById('kkBoss');
    if(nb){
      nb.classList.add(res.correct ? 'kk-hit' : 'kk-miss');
      if(dmg){ const d = document.createElement('div'); d.className = 'kk-dmg'; d.textContent = `-${Math.round(dmg)}`; nb.appendChild(d); }
    }
  }
  if(s.hp <= 0){
    const st = loadStats(); const k = kkStore(st);
    k.wins[s.scope] = (k.wins[s.scope] || 0) + 1; saveStats(st);
  }
  const row = document.getElementById('kkNextRow');
  if(row){
    row.style.display = '';
    const b = document.getElementById('kkNextBtn');
    b.textContent = (s.hp <= 0 || s.n >= KK_SESSION_LEN) ? '結果を見る' : '次へ';
    setTimeout(() => { try{ b.focus(); }catch(e){} }, 30);
  }
}
function kkConfirmQuit(){
  if(confirm('ここでやめて、漢検対策のメニューに戻りますか？')) kkShowMenu();
}
function kkPracticeEnd(){
  const s = kkSession;
  const okN = s.results.filter(r => r.correct).length;
  const wrong = s.results.filter(r => !r.correct || r.hint);
  const won = s.hp <= 0;
  const title = s.scope === 'mix' ? '苦手ミックス' : `（${KK_SEC[s.scope].no}）${KK_SEC[s.scope].name}`;
  screen.innerHTML = `
    <div class="kk-battle">
      ${kkBossBarHtml(won ? 'defeat' : 'pose2')}
      <div class="kk-bresult">${won ? `🎉 ${kkEsc(s.boss.name || '番人')}を倒した！` : `${kkEsc(s.boss.name || '番人')}は去っていった…（あと${Math.ceil(s.hp)}）`}</div>
    </div>
    <div class="card">
      <h3 class="section" style="margin-top:0">${kkEsc(title)}　${okN}／${s.results.length}問 正解</h3>
      ${kkGainsHtml(s.gains)}
      ${wrong.length ? `<p>まちがえた問題（ヒントを使った問題をふくむ）は「間違い箱」に入り、3問以内にもう一度出ます（ヒントなしで正解すると箱から出ます）。しばらくたってからも、復習として出ます。</p>
        <ul class="kk-wlist">${wrong.map(r => kkWrongLi(r.id)).join('')}</ul>` : '<p>全問正解！ この調子！</p>'}
      <div class="btn-row">
        ${wrong.length ? `<button class="btn" onclick="kkStartRedo()">📝 復習する（全問正解するまで）</button>` : ''}
        <button class="btn ${wrong.length ? 'secondary' : ''}" onclick="kkStartPractice('${s.scope}')">もう一戦</button>
        <button class="btn secondary" onclick="kkShowMenu()">メニューへ</button>
      </div>
    </div>
    ${kkRightCardHtml(s.results.filter(r => r.correct && !r.hint).map(r => ({ id:r.id })), true)}`;
  kkRedoPending = wrong.map(r => r.id);
  window.scrollTo(0, 0);
}
function kkGivenHtml(r){
  if(!r) return '（答えていない）';
  const th = (r.thumbs || []).map(t => t ? `<img class="kk-thumb" src="${t}" alt="">` : '').join('');
  return th + (r.given ? (th ? ' ' : '') + kkEsc(r.given) : '') || '（白紙）';
}
// 結果の一覧の1問（まちがえた問題・正解した問題のどちらにも使う）。id のかわりに問題そのもの（実力診断）も受けつける
function kkWrongLi(id, given, tag){
  const it = typeof id === 'object' ? id : KK_ITEMS[id]; if(!it) return '';
  let q = '';
  if(it.type === 'yomi' || it.type === 'onkun') q = `${it.html}`;
  else if(it.goji) q = kkEsc(it.goji.s);
  else q = it.html;
  const secName = tag || (KK_SEC[it.sec] ? KK_SEC[it.sec].name : '');
  return `<li><span class="kk-wsec">${kkEsc(secName)}</span> ${q}${given ? `<div class="kk-sub">あなたの答え：${given}</div>` : ''}<div class="kk-wans">正解：${kkEsc(it.ansText || (it.ans ? it.ans.join('／') : ''))}</div>${kkExplHtml(it)}</li>`;
}
// 解説（答えたときに出るものと同じ：説明・例文・四字熟語の読みや一言知識）。たたんでおき、押すと開く
function kkExplHtml(it){
  const body = (it.e ? `<div class="kk-expl">${kkEsc(it.e).replace(/\n/g, '<br>')}</div>` : '') + kkReibunHtml(it);
  return body ? `<details class="kk-expd"><summary>📖 解説を見る</summary>${body}</details>` : '';
}
// 正解した問題の一覧（たたんでおく）。canRedo のときは解きなおすボタンつき
let kkRightPending = [];
function kkRightCardHtml(items, canRedo){
  if(!items.length) return '';
  kkRightPending = canRedo ? items.map(x => x.id) : [];
  return `<div class="card"><details class="kk-rightlist"><summary>⭕ 正解した問題（${items.length}問）を見る</summary>
    <ul class="kk-wlist kk-oklist">${items.map(x => kkWrongLi(x.it || x.id, x.given, x.tag)).join('')}</ul>
    ${canRedo ? `<div class="btn-row"><button class="btn secondary" onclick="kkStartRedo(kkRightPending)">🔁 正解した問題も解きなおす（${items.length}問）</button></div>` : ''}</details></div>`;
}

/* ---------- 復習する（漢字Questの「強敵への道」と同じ：まちがえたら最後に積み直し、全部正解するまで） ---------- */
let kkRedo = null, kkRedoPending = [];
function kkStartRedo(ids){
  const list = (ids || kkRedoPending || []).filter(id => KK_ITEMS[id]);
  if(!list.length){ kkShowMenu(); return; }
  kkRedo = { queue:list.slice(), total:list.length, done:0, gains:kkNewGains() };
  kkRedoNext();
}
function kkRedoNext(){
  const r = kkRedo;
  if(!r) return;
  if(!r.queue.length){
    screen.innerHTML = `<div class="card"><h3 class="section" style="margin-top:0">🎉 復習おつかれさま！</h3>
      <p>${r.total}問を、すべて正解できました。</p>
      ${kkGainsHtml(r.gains)}
      <div class="btn-row"><button class="btn" onclick="kkShowMenu()">メニューへ</button></div></div>`;
    kkRedo = null;
    return;
  }
  const id = r.queue.shift();
  screen.innerHTML = `
    <div class="kk-bhead kk-redohead"><span>📝 復習　のこり ${r.queue.length + 1}問</span><button class="kk-quit" onclick="kkConfirmQuit()">やめる</button></div>
    <div class="card" id="kkQCard"></div>
    <div id="kkNextRow" class="btn-row" style="display:none"><button class="btn" id="kkNextBtn" onclick="kkRedoNext()">次へ</button></div>`;
  kkMountQuestion(kkMakeQ(id), { mode:'redo', onAnswer:res => {
    const lr = kkRecord(id, res.correct, res.hint);
    kkAddGain(r.gains, lr, KK_ITEMS[id].sec);
    kkLvNote(lr);
    if(!res.correct || res.hint) r.queue.push(id); else r.done++;
    document.getElementById('kkNextRow').style.display = '';
  } }, document.getElementById('kkQCard'));
  window.scrollTo(0, 0);
}

/* ================= 模擬試験 ================= */
let kkMock = null;
let kkTimerHandle = null;
function kkStopTimer(){ if(kkTimerHandle){ clearInterval(kkTimerHandle); kkTimerHandle = null; } }
// その級の字の問題（tier 3）を rate の割合で、残りを下の級の問題から（足りなければ、もう一方から補う）
function kkPickTier(ids, n, rate){
  const I = KK_ITEMS;
  // 残りは、一つ下の級の問題（tier 4）を先に、足りなければもっと下の級から
  const top = kkShuffle(ids.filter(id => I[id].tier === 3));
  const rest = kkShuffle(ids.filter(id => I[id].tier === 4)).concat(kkShuffle(ids.filter(id => I[id].tier > 4 || I[id].tier == null)));
  let nt = Math.min(top.length, Math.round(n * rate));
  let nr = Math.min(rest.length, n - nt);
  nt = Math.min(top.length, n - nr);
  return kkShuffle(top.slice(0, nt).concat(rest.slice(0, nr)));
}
// 模試の問題を、本番の大問の順に選ぶ（級ごとの形は KK_SECTIONS の並びと、各大問の出し方で決まる）
/* ---------- 模試専用の問題（2026-12-31〜、教員の指示）：
   練習でくり返した問題が模試に出ると、判定が実力より高く出る。そこで各分野の問題の一部を「模試専用」に取っておき、練習には出さない。
   模試は、①模試専用でまだ解いていない問題 → ②（足りなければ）まだ一度も解いていない問題 → ③（それでも足りなければ）全部、の順に出す。
   組で出す問題（同音異字の組・部首と部首名・画数と筆順・四字熟語の書きと意味など）は、組ごと分ける。どの問題が模試専用かは毎回同じ */
const KK_SPLIT = new WeakMap(); // KK_POOL → { practice:{分野:ids}, hold:Set }
function kkHoldKey(it){
  if(it.group != null) return 'g:' + it.group;
  if(it.kanji) return 'c:' + it.kanji;
  if(it.sec === 'yoji' || it.sec === 'taigi') return 'w:' + it.word;
  return it.id;
}
function kkSplitMock(){
  if(!KK_POOL || KK_SPLIT.has(KK_POOL)) return KK_SPLIT.get(KK_POOL);
  const practice = {}, hold = new Set();
  KK_SECTIONS.forEach(sec => {
    const ids = KK_POOL[sec.key] || [];
    const N = ids.length, cntFull = (KK_SEC[sec.key] && KK_SEC[sec.key].full) || 0;
    // 本番形式の模試10回ぶん（分野の問題の4割まで）を模試専用にする（段階や組の都合で余る分を見こむ）。練習を全部終えても、模試を9回ほどは初めて見る問題で受けられる
    // （2027-01-01、6回ぶん→10回ぶん。教員の指示「模試は思った以上に何回もやりたくなる」）
    const target = Math.min(Math.max(Math.ceil(N * 0.2), cntFull * 10), Math.floor(N * 0.4));
    const byKey = {};
    ids.forEach(id => { const k = kkHoldKey(KK_ITEMS[id]); (byKey[k] = byKey[k] || []).push(id); });
    // 模試は段階（tier）や種類（熟語の構成のア〜オなど）ごとに決まった数を出すので、その組ごとに同じ割合で取っておく
    const strata = {};
    Object.keys(byKey).forEach(k => { const it = KK_ITEMS[byKey[k][0]]; const st = (it.tier || 0) + '|' + (it.ktype || it.tt || it.sub || ''); (strata[st] = strata[st] || []).push(k); });
    const frac = N ? target / N : 0;
    Object.keys(strata).forEach(st => {
      const keys = strata[st].sort((a, b) => { const x = kkHash(kkLv + '|' + a), y = kkHash(kkLv + '|' + b); return x < y ? -1 : x > y ? 1 : 0; });
      const size = keys.reduce((t, k) => t + byKey[k].length, 0), want = Math.round(size * frac);
      let n = 0;
      for(const k of keys){ if(n >= want) break; byKey[k].forEach(id => hold.add(id)); n += byKey[k].length; }
    });
    practice[sec.key] = ids.filter(id => !hold.has(id));
    if(!practice[sec.key].length){ practice[sec.key] = ids.slice(); ids.forEach(id => hold.delete(id)); }
  });
  const r = { practice, hold };
  KK_SPLIT.set(KK_POOL, r);
  return r;
}
// 練習・苦手ミックスで出す問題（模試専用をのぞく）
function kkPracticePool(key){ const r = kkSplitMock(); return (r && r.practice[key]) || KK_POOL[key] || []; }
// 初めて見る問題がなくなった分野：前に答えてから時間がたっている問題（の半分）から出す。最近の模試で見た問題は出さない（答えを覚えたまま解くことにならないように）
function kkOldestHalf(all, hist, need){
  const age = id => (hist[id] && hist[id].last) || 0;
  const sorted = all.slice().sort((x, y) => age(x) - age(y));
  const take = new Set(sorted.slice(0, Math.max(need * 2, Math.ceil(all.length / 2))));
  // 組で出す大問（同音異字・同じ字の読み など）は、組ごとそろえる
  const gs = new Set([...take].map(id => KK_ITEMS[id].group).filter(Boolean));
  all.forEach(id => { const g = KK_ITEMS[id].group; if(g && gs.has(g)) take.add(id); });
  return all.filter(id => take.has(id));
}
function kkMockPick(kind){
  kkSplitMock();
  const hold = KK_SPLIT.get(KK_POOL).hold, hist = kkStore(loadStats()).hist;
  const full = {};
  let qs = [];
  for(let round = 0; round < 3; round++){
    const P = {};
    KK_SECTIONS.forEach(sec => {
      const cnt = KK_SEC[sec.key][kind], need = Math.max(cnt * 2, 10);
      const all = KK_POOL[sec.key] || [];
      const fresh = all.filter(id => !hist[id]);
      const a = fresh.filter(id => hold.has(id));
      // 模試専用の初めて見る問題 → 初めて見る問題 → 初めて見る問題＋前に答えてから時間がたっている問題 の順
      P[sec.key] = full[sec.key] ? all : a.length >= Math.max(Math.ceil(cnt * 1.3), 6) ? a : fresh.length >= need ? fresh
        : fresh.concat(kkOldestHalf(all.filter(id => hist[id]), hist, need - fresh.length));
    });
    qs = kkMockPickFrom(kind, P);
    // 問題数が足りない分野があれば、その分野は全部の問題から選びなおす
    const got = {}; qs.forEach(q => { const k = KK_ITEMS[q.id].sec; got[k] = (got[k] || 0) + 1; });
    const short = KK_SECTIONS.filter(sec => (got[sec.key] || 0) < KK_SEC[sec.key][kind] && !full[sec.key]);
    if(!short.length) break;
    short.forEach(sec => full[sec.key] = true);
  }
  return qs;
}
/* 模試の問題どうしが重ならないようにするための「かぎ」：言葉（w）と、答えにかかわる字（k）。
   本番は一回の試験で同じ言葉・同じ字をくり返さない（ある問題がほかの問題の答えのヒントにならない）ので、模試もそれに合わせる。
   ただし、本番でも同じ字で組になっている大問（5・6級の画数と何画目、部首と部首名、準2級・2級の四字熟語の書きと意味、同音異字の組 など）は、その大問の中ではそのまま */
function kkMockKeys(it){
  if(it._mk) return it._mk;
  const isK = c => /[\u4e00-\u9fff\u3005]/.test(c);
  const w = new Set(), k = new Set();
  const addW = t => { if(t && [...String(t)].filter(isK).length >= 2) w.add(String(t)); };
  addW(it.word); addW(it.target);
  const m = String(it.ansText || '').match(/（([^）]+)）/);
  if(m && it.sec !== 'kousei' && it.sec !== 'bushu') m[1].split('・').forEach(addW);
  if(it.okuri) w.add(String(it.ansText));
  if(it.sec === 'kousei') addW(String(it.id).slice(2));
  let ks = '';
  if(it.type === 'yomi') ks = it.word;
  else if(it.type === 'write') ks = it.sec === 'taigi' ? (it.target || '') + (it.word || '') : it.target;
  else if(it.kanji) ks = it.kanji;
  else if(it.sec === 'kousei') ks = String(it.id).slice(2);
  else if((it.sec === 'shiki' || it.sec === 'saku') && it.opts) ks = it.opts[0];
  else if(it.sec === 'douon') ks = String(it.ansText || '')[0];
  else ks = it.word || '';
  [...String(ks || '')].filter(isK).forEach(c => k.add(c));
  return (it._mk = { w, k });
}
// 大問の中でも重ならないようにする（組で出す大問・対義語〈別にそろえ方を決めている〉はのぞく）
const KK_MOCK_SOLO = new Set(['yomi', 'kaki', 'goji', 'okuri', 'kousei', 'ontkun', 'sanji', 'onkun']);
function kkMockPickFrom(kind, P0){
  const I = KK_ITEMS, lv = kkLv;
  let P = P0;
  const used = { w:new Set(), k:new Set() };
  const clash = (it, U) => { const x = kkMockKeys(it); for(const t of x.w) if(U.w.has(t)) return true; for(const c of x.k) if(U.k.has(c)) return true; return false; };
  const note = (it, U) => { const x = kkMockKeys(it); x.w.forEach(t => U.w.add(t)); x.k.forEach(c => U.k.add(c)); };
  const sameKind = (a, b) => a.ktype === b.ktype && a.a === b.a && a.sub === b.sub && ((a.tier || 5) <= 4) === ((b.tier || 5) <= 4);
  const n = key => KK_SEC[key][kind];
  const qs = [];
  const push = (ids, opts) => ids.forEach(id => qs.push(kkMakeQ(id, opts)));
  // 選択肢ア〜コを共通にして出す大問（漢字識別・熟語作り）
  const shared = (key, cnt) => {
    const ids = [];
    const used = new Set();
    kkPickTier(P[key], cnt * 3, 0.7).forEach(id => { const a = I[id].opts[0]; if(ids.length < cnt && !used.has(a)){ used.add(a); ids.push(id); } });
    // まちがいの選択肢は、どの問題の□に入れても言葉にならない字
    const its = ids.map(id => I[id]);
    const pool = kkShuffle([...[kkCfg().key, kkCfg().below].map(l => (window.KANKEN_LEVEL_CHARS || {})[l] || '').join('')]);
    const dis = [];
    for(const c of pool){ if(dis.length >= 10 - ids.length) break; if(!used.has(c) && !its.some(it => kkFitsBad(it, c))) dis.push(c); }
    const opts = kkShuffle([...used].concat(dis));
    ids.forEach(id => { const q = kkMakeQ(id); q.choices = opts.map(t => ({ t, ok:t === I[id].opts[0] })); q.labelsAll = true; qs.push(q); });
  };
  KK_SECTIONS.forEach(sec => {
    const key = sec.key, cnt = n(key);
    const before = qs.length;
    const run = () => { switch(key){
      // 6〜8級：本番の読み・書き取りは、ほぼその級の字をふくむ言葉なので、模試もそれに合わせる
      case 'yomi': push(kkPickTier(P.yomi, cnt, kkCfg().lowTier ? 0.9 : 0.65)); break;
      case 'yomi2': case 'erabi': {
        // 2問1組（同じ字・同じ読み）で出す
        const gIds = {};
        P[key].forEach(id => (gIds[I[id].group] = gIds[I[id].group] || []).push(id));
        const gs = kkShuffle(Object.keys(gIds).filter(g => gIds[g].length >= 2));
        const top = gs.filter(g => gIds[g].some(id => I[id].tier === 3)), rest = gs.filter(g => !top.includes(g));
        top.concat(rest).slice(0, Math.ceil(cnt / 2)).forEach(g => push(gIds[g].slice(0, 2)));
        break;
      }
      case 'douon': {
        const gIds = {};
        P.douon.filter(id => I[id].mock).forEach(id => (gIds[I[id].group] = gIds[I[id].group] || []).push(id));
        const per = I[KK_POOL.douon.find(id => I[id].mock)] && I[KK_POOL.douon.find(id => I[id].mock)].type === 'choice' ? 3 : 2;
        const gs = Object.keys(gIds).filter(g => gIds[g].length >= per);
        const ng = Math.floor(cnt / per);
        const tierG = g => Math.min(...gIds[g].map(id => I[id].tier || 5));
        const topG = kkShuffle(gs.filter(g => tierG(g) === 3));
        const restG = kkShuffle(gs.filter(g => tierG(g) === 4)).concat(kkShuffle(gs.filter(g => tierG(g) > 4)));
        const pickG = topG.slice(0, Math.round(ng * 0.7));
        pickG.push(...restG.slice(0, ng - pickG.length));
        if(pickG.length < ng) pickG.push(...topG.filter(g => !pickG.includes(g)).slice(0, ng - pickG.length));
        pickG.forEach(g => {
          const ids = kkSample(gIds[g], per);
          if(per === 3){
            const order = kkShuffle(I[ids[0]].opts.map((t, i) => i));
            ids.forEach(id => { const q = kkMakeQ(id); q.choices = order.map(i => ({ t:I[id].opts[i], ok:i === I[id].a })); qs.push(q); });
          }else push(ids);
        });
        // 6級は9問：組の数で割り切れないぶんは、ほかの組から1問足す
        const extra = cnt - pickG.length * per;
        if(extra > 0) push(kkSample(P.douon.filter(id => I[id].mock && !pickG.includes(I[id].group)), extra));
        break;
      }
      case 'shiki': case 'saku': shared(key, cnt); break;
      case 'bushu':
        if(kkCfg().nakama) push(kkPickTier(P.bushu, cnt, 0.7));
        else if(kkCfg().bname){
          // 5級・6級：一つの字について、部首（形）と部首名を続けて出す
          const ks = kkPickTier(P.bushu.filter(id => I[id].shape && P.bushu.includes('bn:' + I[id].kanji)), Math.ceil(cnt / 2), 0.7);
          ks.forEach(id => push([id, 'bn:' + I[id].kanji]));
        }else push(kkPickTier(P.bushu.filter(id => I[id].shape), cnt, 0.7));
        break;
      case 'kakusu': {
        if(kkCfg().kakuOrder){ push(kkPickTier(P.kakusu, cnt, 0.7)); break; } // 8級：筆順（何画目）だけ
        const cs = kkPickTier(P.kakusu.filter(id => id.indexOf('kn:') === 0), Math.ceil(cnt / 2), 0.7);
        cs.forEach(id => push([id, 'kt:' + I[id].kanji]));
        break;
      }
      case 'kousei': {
        const ks = [];
        for(let i = 0; ks.length < cnt && i < 200; i++){
          const t = 'アイウエオ'[i % 5];
          const c = kkPickTier(P.kousei.filter(id => I[id].ktype === t && !ks.includes(id)), 1, 0.65)[0];
          if(c) ks.push(c);
        }
        push(kkShuffle(ks));
        break;
      }
      case 'ontkun': {
        const ks = [];
        for(let i = 0; ks.length < cnt && i < 100; i++){
          const c = kkPickTier(P.ontkun.filter(id => I[id].a === i % 4 && !ks.includes(id)), 1, 0.65)[0];
          if(c) ks.push(c);
        }
        push(kkShuffle(ks));
        break;
      }
      case 'yoji': {
        // 3級以下は書き取りだけ。準2級・2級は書き取り10問（ミニ5問）＋意味
        const hi = lv === 'p2' || lv === '2';
        const nyw = hi ? (kind === 'full' ? 10 : 5) : cnt;
        const yw = kkPickTier(P.yoji.filter(id => I[id].sub === 'write'), nyw, 0.6);
        push(yw);
        if(cnt > nyw) push(kkSample(yw, cnt - nyw).map(id => 'jm:' + I[id].word));
        break;
      }
      case 'taigi': {
        const ntA = kkCfg().taiOnly ? cnt : Math.ceil(cnt / 2);   // 7級・8級は対義語だけ
        // 同じ言葉を2回出さない・ほかの問題の別の正解の読みが一覧に入らないようにする（答えが一つに決まるように）
        const okSet = list => { const ws = new Set(), ys = new Set(list.map(id => I[id].yomi)); return list.every(id => { if(ws.has(I[id].word)) return false; ws.add(I[id].word); return !kkTaigiAlt(I[id]).some(y => ys.has(y)); }); };
        let tA, tR, tries = 0;
        do{ tA = kkPickTier(P.taigi.filter(id => I[id].tt === '対'), ntA, 0.6); tR = kkPickTier(P.taigi.filter(id => I[id].tt === '類'), cnt - ntA, 0.6); }while(!okSet(tA.concat(tR)) && ++tries < 100);
        if(P !== P0 && !okSet(tA.concat(tR))) break;   // ほかの大問と重ならない問題だけではそろわない：もとの問題からえらびなおす
        const bank = tA.concat(tR).map(id => I[id].yomi).sort();
        push(tA.concat(tR), { bank });
        break;
      }
      case 'kaki': {
        const n34 = Math.round(cnt * (kkCfg().lowTier ? 0.9 : 0.6));
        push(kkShuffle(kkPickTier(P.kaki.filter(id => I[id].tier <= 4), n34, 0.5).concat(kkSample(P.kaki.filter(id => I[id].tier === 5), cnt - n34))));
        break;
      }
      default: push(kkPickTier(P[key], cnt, 0.6));
    } };
    // まず、前の大問と重ならない問題だけで選ぶ。足りなければ、もとの問題から選ぶ
    P = Object.assign({}, P0, { [key]:(P0[key] || []).filter(id => !clash(I[id], used)) });
    run();
    if(qs.length - before < cnt){ qs.length = before; P = P0; run(); }
    P = P0;
    if(KK_MOCK_SOLO.has(key)){
      const U = { w:new Set(used.w), k:new Set(used.k) };
      for(let j = before; j < qs.length; j++){
        const it = qs[j].it;
        if(clash(it, U)){
          const taken = new Set(qs.slice(before).map(q => q.it.id));
          const alt = kkShuffle((P0[key] || []).filter(id => !taken.has(id) && !clash(I[id], U) && sameKind(I[id], it)));
          const pick = alt.find(id => I[id].tier === it.tier) || alt[0];
          if(pick) qs[j] = kkMakeQ(pick);
        }
        note(qs[j].it, U);
      }
    }
    qs.slice(before).forEach(q => note(q.it, used));
  });
  return qs;
}
/* 時間の使い方の目安：大問ごとの1問あたりの重さ（選ぶ問題は軽く、書く問題は重く）で制限時間の85％を分け、
   残りの15％を見直しにあてる。本番で時間が足りなくなるのを防ぎ、ペースをつかむための表示。 */
const KK_SEC_SECONDS = { yomi:15, yomi2:15, kakusu:20, bushu:20, onkun:25, ontkun:20, erabi:15, saku:20, shiki:30, kousei:25,
  douon:40, okuri:40, taigi:45, sanji:35, yoji:45, goji:50, kaki:45 };
function kkTimePlan(qs, mins){
  const cnt = {}; qs.forEach(q => cnt[q.sec] = (cnt[q.sec] || 0) + 1);
  const raw = KK_SECTIONS.map(x => (cnt[x.key] || 0) * (KK_SEC_SECONDS[x.key] || 30));
  const tot = raw.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  const rows = KK_SECTIONS.map((x, i) => { if(!cnt[x.key]) return ''; const m = mins * 0.85 * raw[i] / tot; acc += m;
    return `<tr><td>（${x.no}）${kkEsc(x.name)}</td><td>${cnt[x.key]}問</td><td>約${Math.max(1, Math.round(m))}分</td><td class="kk-sub">開始から${Math.round(acc)}分まで</td></tr>`; }).join('');
  return `<details class="kk-plan"><summary>⏱ 時間の使い方の目安（見直しに約${Math.round(mins * 0.15)}分のこす）</summary><table>${rows}</table>
    <div class="kk-sub">読みや選ぶ問題はテンポよく。書き取りなど書く問題に時間をのこしておこう。</div></details>`;
}
function kkStartMock(kind){
  kkInjectCss(); kkBuild();
  const mins = KK_MOCK_MINUTES[kind];
  const qs = kkMockPick(kind);
  const max = qs.reduce((s, q) => s + KK_SEC[q.sec].pts, 0);
  screen.innerHTML = `<div class="card">
    <h3 class="section" style="margin-top:0">📝 漢検${kkCfg().name} 模擬試験（${kind === 'full' ? '本番形式' : 'ミニ'}）</h3>
    <ul class="kk-rules">
      <li>問題数 ${qs.length}問・${max}点満点・制限時間 <b>${mins}分</b></li>
      <li>（一）${KK_SECTIONS[0].name} 〜（${KK_SECTIONS[KK_SECTIONS.length - 1].no}）${KK_SECTIONS[KK_SECTIONS.length - 1].name} の順に出ます。わからない問題は「とばす」で後回しにできます。</li>
      <li>答え合わせは最後にまとめて行います（本番と同じく、途中では正誤は出ません）。</li>
      <li>手書きの問題は1字ずつ書いて「決定」。書かずに「決定」すると、その字は×になります。</li>
      <li>時間になると、そこまでの答えで自動的に採点します。</li>
      ${(() => { const h = kkStore(loadStats()).hist, seen = qs.filter(q => h[q.id]).length;
        return `<li>問題は、分野別対策には出ない<b>模試専用の問題</b>から先に出します（初めて見る問題で力をはかるため）。${seen ? `今回、前に解いたことのある問題：${seen}問。` : '今回はすべて初めて見る問題です。'}</li>`; })()}
    </ul>
    ${kkTimePlan(qs, mins)}
    <div class="btn-row"><button class="btn" id="kkMockGo">はじめる</button><button class="btn secondary" onclick="kkShowMenu()">もどる</button></div>
  </div>`;
  document.getElementById('kkMockGo').onclick = () => {
    // 始める時点で、前に解いたことのある問題かどうかを覚えておく（採点で「初めて見た問題」と分けて数える）
    const h0 = kkStore(loadStats()).hist;
    kkMock = { kind, qs, max, idx:0, res:{}, skipped:[], start:Date.now(), deadline:Date.now() + mins * 60000, limit:mins * 60, review:false,
      seen:qs.map(q => !!h0[q.id]) };
    kkStopTimer();
    kkTimerHandle = setInterval(kkMockTick, 500);
    kkMockShow();
  };
  if(kkFinePointer()) setTimeout(() => { try{ document.getElementById('kkMockGo').focus(); }catch(e){} }, 30);   // パソコンはEnterで始められる
  window.scrollTo(0, 0);
}
function kkMockTick(){
  const el = document.getElementById('kkMockTimer');
  // 模試の画面から（ホームへ などで）はなれたら、その模試は中断あつかいにする
  if(!kkMock || !el){ kkMock = null; kkStopTimer(); return; }
  const remain = kkMock.deadline - Date.now();
  if(remain <= 0){ kkStopTimer(); alert('時間です。ここまでの答えで採点します。'); kkMockGrade(); return; }
  const m = Math.floor(remain / 60000), sec = Math.floor(remain % 60000 / 1000);
  el.textContent = `残り ${m}:${String(sec).padStart(2, '0')}`;
  el.classList.toggle('warn', remain < 5 * 60000);
}
function kkMockShow(){
  const M = kkMock;
  const q = M.qs[M.idx];
  const sec = KK_SEC[q.sec];
  const secQs = M.qs.filter(x => x.sec === q.sec);
  const inSec = secQs.indexOf(q) + 1;
  const answered = Object.keys(M.res).length;
  /* 2027-01〜（教員の指示「模試系の問題について、上のところに問題番号を書くようにして、あとでまたその問題に戻れるように」）：
     上に「第◯問」を出し、「問題一覧」から番号を押すと、その問題にもどれる（答えた問題・とばした問題・まだの問題を色で分ける）。
     答えた問題にもどったときは、前の答えをそのまま残し、もう一度答えたときだけ入れかわる */
  if(M.far == null || M.idx > M.far) M.far = M.idx;
  const prev = M.res[M.idx];
  screen.innerHTML = `
    <div class="kk-mockbar">
      <b class="kk-qno">第${M.idx + 1}問</b>
      <span>（${sec.no}）${kkEsc(sec.name)} ${inSec}／${secQs.length}</span>
      <span class="kk-sub">答えた数 ${answered}／${M.qs.length}</span>
      <span id="kkMockTimer" class="kk-timer"></span>
      <button class="kk-quit" onclick="kkMockQuit()">中断</button>
    </div>
    <div class="kk-mockprog"><i style="width:${answered / M.qs.length * 100}%"></i></div>
    <details class="kk-qnav"${M.navOpen ? ' open' : ''} ontoggle="kkMock && (kkMock.navOpen = this.open)"><summary>📋 問題一覧（番号を押すと、その問題にもどれる）</summary>${kkMockNavHtml()}</details>
    ${prev ? `<div class="kk-prevans">この問題は答えずみです（あなたの答え：${kkGivenHtml(prev)}）。もう一度答えると、答えが入れかわります。</div>` : ''}
    <div class="card" id="kkQCard"></div>
    <div class="btn-row kk-mocknav">
      ${kkFinePointer() ? '<span class="kk-keyguide">⌨️ 数字キーで選んでEnter／何も入れずにEnterで「とばす」</span>' : ''}<button class="btn secondary" id="kkSkipBtn" onclick="kkMockSkip()">とばす</button>
      ${M.review ? '<button class="btn secondary" onclick="kkMockFinishConfirm()">採点へ</button>' : ''}
    </div>`;
  q.answered = false; q.gojiPicked = null; q.gojiOk = false; q.dontKnow = false;   // 一覧からもどって答えなおせるように、前に答えたときの印を消す（記録 M.res は答えなおすまで残る）
  kkMountQuestion(q, { mode:'mock', onAnswer:kkMockAnswered }, document.getElementById('kkQCard'));
  kkMockTick();
  window.scrollTo(0, 0);
}
function kkMockNavHtml(){
  const M = kkMock;
  let html = '', curSec = null;
  M.qs.forEach((q, i) => {
    if(q.sec !== curSec){ if(curSec != null) html += '</div>'; curSec = q.sec; html += `<div class="kk-qnav-sec"><span class="kk-qnav-name">（${KK_SEC[q.sec].no}）${kkEsc(KK_SEC[q.sec].name)}</span>`; }
    const cls = i === M.idx ? 'cur' : M.res[i] ? 'done' : M.skipped.includes(i) ? 'skip' : '';
    html += `<button class="kk-qn ${cls}" onclick="kkMockJump(${i})">${i + 1}</button>`;
  });
  return html + (curSec != null ? '</div>' : '') + `<div class="kk-qnav-key"><span class="kk-qn done">　</span>答えた　<span class="kk-qn skip">　</span>とばした　<span class="kk-qn">　</span>まだ</div>`;
}
function kkMockJump(i){
  const M = kkMock;
  if(!M || i === M.idx || i < 0 || i >= M.qs.length) return;
  // いま開いていた問題に答えていなければ、「とばした問題」に入れておく
  if(!M.res[M.idx] && !M.skipped.includes(M.idx)) M.skipped.push(M.idx);
  M.idx = i;
  kkMockShow();
}
function kkMockAnswered(res){
  const M = kkMock;
  M.res[M.idx] = res;
  M.skipped = M.skipped.filter(i => i !== M.idx);
  // 選択式は、選んだ印が見えるように一呼吸おいてから次へ
  setTimeout(kkMockAdvance, kkQ && kkQ.it.type === 'choice' ? 280 : 120);
}
function kkMockSkip(){
  const M = kkMock;
  if(!M.res[M.idx] && !M.skipped.includes(M.idx)) M.skipped.push(M.idx);
  kkMockAdvance();
}
function kkMockAdvance(){
  const M = kkMock;
  if(!M) return;
  // 一覧から前の問題にもどって答えたときは、もといた問題（いちばん先まで進んだところ）に帰る
  if(!M.review){
    if(M.far != null && M.idx < M.far && !M.res[M.far]){ M.idx = M.far; kkMockShow(); return; }
    const nxt = Math.max(M.idx, M.far || 0) + 1;
    if(nxt < M.qs.length){ M.idx = nxt; kkMockShow(); return; }
  }
  M.review = true;
  const rest = M.skipped.filter(i => !M.res[i]);
  if(!rest.length){ kkMockFinishConfirm(); return; }
  const after = rest.filter(i => i > M.idx);
  M.idx = after.length ? after[0] : rest[0];
  kkMockShowSkippedNotice(rest.length);
}
function kkMockShowSkippedNotice(n){
  const M = kkMock;
  if(M.noticeShown){ kkMockShow(); return; }
  M.noticeShown = true;
  screen.innerHTML = `<div class="card">
    <h3 class="section" style="margin-top:0">とばした問題が ${n}問 あります</h3>
    <p>時間が残っていれば、もどって解きましょう。（「採点へ」でいつでも採点できます）</p>
    <div class="kk-mockbar"><span id="kkMockTimer" class="kk-timer"></span></div>
    <div class="btn-row"><button class="btn" id="kkMockBack" onclick="kkMockShow()">とばした問題を解く</button><button class="btn secondary" onclick="kkMockFinishConfirm()">採点へ</button></div>
  </div>`;
  if(kkFinePointer()) setTimeout(() => { try{ document.getElementById('kkMockBack').focus(); }catch(e){} }, 30);
  kkMockTick();
}
function kkMockFinishConfirm(){
  const M = kkMock;
  const un = M.qs.length - Object.keys(M.res).length;
  if(un > 0 && !confirm(`まだ答えていない問題が${un}問あります（0点になります）。採点しますか？`)){
    const rest = M.skipped.filter(i => !M.res[i]);
    if(rest.length) M.idx = rest[0];
    kkMockShow();
    return;
  }
  kkMockGrade();
}
function kkMockQuit(){
  if(confirm('模擬試験を中断しますか？（記録は残りません）')){ kkMock = null; kkStopTimer(); kkShowMenu(); }
}
/* ---------- 初めて見た問題と、前に解いた問題（2027-01-01〜、教員の指示「模試を何回もやると問題を丸暗記してしまう」） ----------
   前に解いた問題は、答えを覚えていて解けることがある。そこで採点を「初めて見た問題」「前に解いた問題」に分けて見せ、
   判定には、前に解いた問題の得点を、同じ大問の初めて見た問題の正答率におきかえた得点（rec.judge）を使う。
   大問ごとにおきかえるのは、大問によって難しさがちがう（書き取りは読みより正答率が低い など）ため。
   その大問に初めて見た問題がなければ、そのままの得点を使う（おきかえられない） */
function kkMockFreshSplit(M){
  if(!M.seen) return null;   // この仕組みより前に始めた模試
  const fresh = [0, 0], seen = [0, 0], by = {};
  M.qs.forEach((q, i) => {
    const p = KK_SEC[q.sec].pts, ok = !!(M.res[i] && M.res[i].correct);
    const b = by[q.sec] = by[q.sec] || { f:[0, 0], s:[0, 0] };
    const t = M.seen[i] ? b.s : b.f, T = M.seen[i] ? seen : fresh;
    t[1] += p; T[1] += p; if(ok){ t[0] += p; T[0] += p; }
  });
  if(!seen[1]) return { fresh, seen, judge:null };
  let pts = 0, fixed = true;
  Object.keys(by).forEach(key => {
    const b = by[key];
    if(!b.s[1]){ pts += b.f[0]; return; }
    if(b.f[1]){ pts += b.f[0] + b.s[1] * b.f[0] / b.f[1]; }
    else { pts += b.s[0]; fixed = false; }
  });
  return { fresh, seen, judge:Math.round(pts / M.max * KK_FULL_MAX), partial:!fixed };
}
// 判定に使う得点（前に解いた問題のぶんをおきかえた得点があれば、そちら）
function kkJudgeScore(m){ return m && m.judge != null ? m.judge : m.scaled; }
function kkFreshBoxHtml(rec){
  if(!rec.fresh) return '';
  const [fg, fm] = rec.fresh, [sg, sm] = rec.seen;
  if(!sm) return `<div class="kk-fresh">🆕 今回はすべて初めて見る問題でした（${fg}／${fm}点）。この得点をそのまま判定に使っています。</div>`;
  const fr = fm ? Math.round(fg / fm * 100) : null, sr = Math.round(sg / sm * 100);
  const memo = fr != null && sm >= 10 && sr - fr >= 15;
  return `<div class="kk-fresh">
    <div><b>🆕 初めて見た問題</b>　${fm ? `${fg}／${fm}点（${fr}％）` : 'なし'}</div>
    <div><b>🔁 前に解いた問題</b>　${sg}／${sm}点（${sr}％）</div>
    ${rec.judge != null && rec.judge !== rec.scaled ? `<div class="kk-sub">判定は、前に解いた問題の得点を、同じ大問の初めて見た問題の正答率におきかえた <b>${rec.judge}点</b>（${KK_FULL_MAX}点満点に換算）で出しています。答えを覚えていて解けた分で、判定が高く出すぎないようにするためです。${rec.partial ? '（初めて見た問題がなかった大問は、そのままの得点です）' : ''}</div>` : ''}
    ${memo ? `<div class="kk-memo">⚠️ 前に解いた問題だけ正答率が高くなっています。答えを「覚えている」だけかもしれません。まちがえた問題は、答えを見るだけでなく、同じ字を使った別の言葉も書けるか確かめよう。</div>` : ''}
  </div>`;
}
// 初めて見る問題（模試専用でまだ解いていない問題）だけで、本番形式をあと何回受けられるか（いちばん少ない大問で数える）
function kkFreshMocksLeft(hist){
  const r = kkSplitMock(); if(!r) return null;
  let left = Infinity, worst = null;
  KK_SECTIONS.forEach(sec => {
    const cnt = KK_SEC[sec.key].full; if(!cnt) return;
    const a = (KK_POOL[sec.key] || []).filter(id => r.hold.has(id) && !hist[id]).length;
    const need = Math.max(Math.ceil(cnt * 1.3), 6);   // kkMockPick で「模試専用の初めて見る問題」から選ぶのに要る数
    const n = a < need ? 0 : Math.floor((a - need) / cnt) + 1;
    if(n < left){ left = n; worst = sec; }
  });
  return { left:left === Infinity ? 0 : left, worst };
}
function kkMinSec(t){
  t = Math.max(0, Math.round(t || 0));
  const m = Math.floor(t / 60), s = t % 60;
  return m ? `${m}分${s ? s + '秒' : ''}` : `${s}秒`;
}
function kkMockGrade(){
  const M = kkMock;
  if(!M) return;
  kkStopTimer();
  const secs = {};
  KK_SECTIONS.forEach(s => secs[s.key] = [0, 0]);
  const wrong = [];
  const gains = kkNewGains();
  M.qs.forEach((q, i) => {
    const r = M.res[i];
    const p = KK_SEC[q.sec].pts;
    secs[q.sec][1] += p;
    if(r && r.correct) secs[q.sec][0] += p;
    else wrong.push({ q, r });
    // 模試の結果も、間違い箱・復習の記録に入れる（答えた問題だけ）
    if(r) kkAddGain(gains, kkRecord(q.id, r.correct, false), q.sec);
  });
  const score = KK_SECTIONS.reduce((s, x) => s + secs[x.key][0], 0);
  const scaled = Math.round(score / M.max * KK_FULL_MAX);
  const fs = kkMockFreshSplit(M);
  const st = loadStats(); const k = kkStore(st);
  const endAt = Math.min(Date.now(), M.deadline);
  let elapsed = Math.max(0, Math.round((endAt - M.start) / 1000));          // かかった時間（秒）
  const limit = M.limit || Math.round((M.deadline - M.start) / 1000);
  elapsed = Math.min(elapsed, limit);                    // 制限時間（秒）
  const rec = { date:Date.now(), kind:M.kind, score, max:M.max, scaled, secs, mins:Math.round(elapsed / 60), elapsed, limit };
  if(fs){ rec.fresh = fs.fresh; rec.seen = fs.seen; rec.judge = fs.judge; }
  k.mocks.push(rec);
  if(k.mocks.length > 30) k.mocks = k.mocks.slice(-30);
  saveStats(st);
  const jNow = kkJudge(kkJudgeScore(rec), null);
  const jAll = kkJudge(kkJudgeScore(rec), k.mocks);
  kkRedoPending = wrong.map(w => w.q.id);
  const rows = KK_SECTIONS.map(s => {
    const [g, m] = secs[s.key];
    const rate = m ? g / m : 0;
    return `<tr class="${rate < KK_PASS_RATE ? 'kk-low' : ''}"><td>（${s.no}）${kkEsc(s.name)}</td><td class="kk-num">${g}／${m}</td>
      <td><div class="kk-bar kk-bar-sec"><i style="width:${rate * 100}%"></i><b style="left:${KK_PASS_RATE * 100}%"></b></div></td></tr>`;
  }).join('');
  const weak = KK_SECTIONS.map(s => ({ s, rate: secs[s.key][1] ? secs[s.key][0] / secs[s.key][1] : 1, lost: secs[s.key][1] - secs[s.key][0] }))
    .filter(x => x.rate < 0.8).sort((a, b) => b.lost - a.lost).slice(0, 3);
  const passLine = Math.round(M.max * KK_PASS_RATE);
  const hist = k.mocks.slice(-8);
  const graph = hist.length >= 2 ? `<div class="kk-graph">${hist.map(m => `<div class="kk-gcol"><i style="height:${Math.round(m.scaled / KK_FULL_MAX * 90)}px" class="${m.scaled >= KK_FULL_MAX * KK_PASS_RATE ? 'ok' : ''}"></i><span>${m.scaled}</span></div>`).join('')}<b class="kk-gline" style="bottom:${18 + Math.round(KK_PASS_RATE * 90)}px"></b><em class="kk-glabel" style="bottom:${20 + Math.round(KK_PASS_RATE * 90)}px">合格ライン</em></div>` : '';
  screen.innerHTML = `
    <div class="card kk-result">
      <h3 class="section" style="margin-top:0">📝 模擬試験の結果（${M.kind === 'full' ? '本番形式' : 'ミニ'}）</h3>
      <div class="kk-score"><b>${score}</b><span>／${M.max}点</span></div>
      ${M.kind === 'full' ? '' : `<div class="kk-sub" style="text-align:center">${KK_FULL_MAX}点満点に換算すると <b>${scaled}点</b></div>`}
      <div class="kk-sub" style="text-align:center">合格のめやす：${passLine}点（${Math.round(KK_PASS_RATE * 100)}％）</div>
      <div class="kk-timebox">🕒 終了時刻 <b>${(d => `${d.getMonth() + 1}月${d.getDate()}日（${'日月火水木金土'[d.getDay()]}）`)(new Date(rec.date))} ${kkClockStr(rec.date)}</b>
        ${elapsed >= limit - 1 ? '<em>時間切れで採点</em>' : ''}</div>
      <div class="kk-verdict kk-rank-bg-${jAll.rank}">
        <div class="kk-rankbig">${jAll.rank}判定</div>
        <div>合格可能性 <b class="kk-pct">${jAll.pct}%</b></div>
        <div class="kk-sub">${jAll.n >= 2 ? `最近${jAll.n}回の模試（新しいほど重く）から見た推定 ${jAll.est}点で判定。今回の得点だけなら ${jNow.pct}%。` : '今回の得点から判定（模試を何回か受けると、判定がより確かになります）。'}</div>
        <div class="kk-advice">${KK_RANK_TEXT[jAll.rank]}</div>
      </div>
      ${kkFreshBoxHtml(rec)}
      ${kkGainsHtml(gains)}
      ${graph}
      <table class="kk-table">${rows}</table>
      <div class="kk-sub">棒の縦線は合格のめやす（70％）。赤い行は70％に届かなかった分野です。</div>
      ${weak.length ? `<h4 class="kk-h4">優先して取り組みたい分野</h4><div class="btn-row">${weak.map(w => `<button class="btn secondary" onclick="kkStartPractice('${w.s.key}')">⚔️ ${kkEsc(w.s.name)}（−${w.lost}点）</button>`).join('')}</div>` : ''}
      <div class="btn-row">
        ${wrong.length ? `<button class="btn" onclick="kkStartRedo()">📝 まちがえた問題を復習する（${wrong.length}問）</button>` : ''}
        <button class="btn secondary" onclick="kkShowMenu()">メニューへ</button>
      </div>
      <p class="kk-sub" style="margin-top:10px">※ 判定は、この模試の得点から見積もった目安です。手書きの判定は、本番の採点（とめ・はね・はらいまで見る）とは少しちがいます。まちがえた問題は「間違い箱」に入り、分野別対策でもう一度出ます。</p>
    </div>
    ${wrong.length ? `<div class="card"><h4 class="kk-h4" style="margin-top:0">まちがえた問題・答えていない問題（${wrong.length}問）</h4>
      <ul class="kk-wlist">${wrong.map(w => kkWrongLi(w.q.id, kkGivenHtml(w.r))).join('')}</ul></div>` : ''}
    ${kkRightCardHtml(M.qs.map((q, i) => ({ q, r:M.res[i] })).filter(x => x.r && x.r.correct).map(x => ({ id:x.q.id, given:kkGivenHtml(x.r) })), true)}`;
  kkMock = null;
  window.scrollTo(0, 0);
}

/* ================= 見た目 ================= */
let kkCssDone = false;
function kkInjectCss(){
  if(kkCssDone) return; kkCssDone = true;
  const css = `
  .kk-hero{background:linear-gradient(135deg,#fff7e6,#fff);border-left:5px solid #b8860b;}
  .kk-title{font-size:1.25rem;margin:4px 0;}
  .kk-sub{color:var(--sub);font-size:.82rem;}
  .kk-levels{display:flex;flex-wrap:wrap;gap:6px;}
  .kk-lv{font-size:.75rem;border-radius:99px;padding:2px 10px;border:1px solid var(--line);}
  .kk-lv.on{background:#b8860b;color:#fff;border-color:#b8860b;font-weight:bold;}
  .kk-lv.off{color:#bbb;}
  .kk-levels .kk-lv{font-size:.9rem;padding:5px 12px;cursor:pointer;white-space:nowrap;}
  .kk-lv.pick{background:#fff8e6;color:#8a6508;border-color:#e2c27a;}
  .kk-lv.pick:hover{background:#fdecc0;}
  .kk-fresh{margin:10px 0;padding:10px 12px;background:#f4f8ff;border:1px solid #c9d8f2;border-radius:10px;font-size:.9rem;}
  .kk-fresh .kk-memo{margin-top:6px;padding:6px 8px;background:#fff6e0;border-radius:8px;font-size:.85rem;}
  .kk-judge-mini{margin-top:10px;padding:10px 12px;background:#fff;border:1px solid var(--line);border-radius:10px;font-size:.9rem;}
  .kk-est{margin-top:8px;font-size:.88rem;}
  .kk-rank{display:inline-block;min-width:2.2em;text-align:center;border-radius:6px;padding:0 6px;color:#fff;font-weight:bold;}
  .kk-rank-A{background:#2e7d32}.kk-rank-B{background:#2c6e63}.kk-rank-C{background:#b8860b}.kk-rank-D{background:#d35400}.kk-rank-E{background:#c0392b}
  .kk-hist{margin:10px 0 0 1.2em;font-size:.85rem;}
  .kk-mixbtn{margin:6px 0 10px;width:100%;}
  .kk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:10px;margin-top:8px;}
  .kk-tile{border:1px solid var(--line);border-radius:12px;padding:10px;cursor:pointer;background:#fff;transition:transform .1s;}
  .kk-tile:hover{transform:translateY(-2px);box-shadow:0 4px 10px rgba(0,0,0,.08);}
  .kk-tile-head{font-weight:bold;font-size:.92rem;display:flex;align-items:baseline;gap:2px;flex-wrap:wrap;}
  .kk-no{color:#b8860b;}
  .kk-pts{margin-left:auto;font-weight:normal;font-size:.72rem;color:var(--sub);}
  .kk-tile-body{display:flex;gap:8px;align-items:center;margin-top:6px;}
  .kk-tile-boss{width:46px;height:46px;object-fit:contain;flex-shrink:0;}
  .kk-emoji{font-size:2rem;display:inline-flex;align-items:center;justify-content:center;}
  .kk-tile-meta{flex:1;font-size:.8rem;}
  .kk-bar{height:7px;background:#eee;border-radius:99px;overflow:hidden;position:relative;margin:3px 0;}
  .kk-bar i{display:block;height:100%;background:var(--accent2);}
  .kk-boxn{color:var(--accent);font-weight:bold;}
  .kk-battle{background:linear-gradient(180deg,#2b2140,#3d2f5a);color:#fff;border-radius:14px;padding:10px 12px;margin-bottom:12px;}
  .kk-bhead{display:flex;justify-content:space-between;align-items:center;font-size:.85rem;}
  .kk-redohead{background:#eef6f4;border-radius:10px;padding:8px 12px;margin-bottom:10px;color:var(--ink);}
  .kk-quit{background:none;border:1px solid currentColor;color:inherit;border-radius:8px;padding:2px 10px;font-size:.78rem;cursor:pointer;opacity:.8;}
  .kk-boss{display:flex;gap:12px;align-items:center;position:relative;margin-top:6px;}
  .kk-boss-img img{width:88px;height:88px;object-fit:contain;}
  .kk-boss-info{flex:1;}
  .kk-boss-name{font-weight:bold;}
  .kk-boss .kk-sub{color:#cbbfe6;}
  .kk-hp{height:12px;background:rgba(255,255,255,.2);border-radius:99px;overflow:hidden;margin:6px 0 4px;}
  .kk-hp i{display:block;height:100%;background:linear-gradient(90deg,#e74c3c,#f1c40f);transition:width .4s;}
  .kk-combo{font-size:.8rem;color:#ffd27a;min-height:1.2em;}
  .kk-hit .kk-boss-img{animation:kkShake .35s;}
  .kk-miss{animation:kkFlash .45s;}
  @keyframes kkShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
  @keyframes kkFlash{0%{background:rgba(231,76,60,.5)}100%{background:transparent}}
  .kk-dmg{position:absolute;left:30px;top:0;font-weight:bold;font-size:1.4rem;color:#ffeb3b;text-shadow:0 2px 4px #000;animation:kkUp .9s forwards;pointer-events:none;}
  @keyframes kkUp{0%{opacity:0;transform:translateY(10px)}20%{opacity:1}100%{opacity:0;transform:translateY(-30px)}}
  .kk-bresult{text-align:center;font-weight:bold;margin-top:8px;}
  .kk-qhead{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:.78rem;color:var(--accent2);letter-spacing:.05em;margin-bottom:6px;}
  .kk-secname{font-weight:bold;}
  .kk-tag{font-size:.72rem;border-radius:99px;padding:1px 8px;}
  .kk-tag-box{background:#fdecea;color:var(--accent);}
  .kk-plan{margin:8px 0;font-size:14px;} .kk-plan table{border-collapse:collapse;margin:6px 0;} .kk-plan td{padding:2px 8px;border-bottom:1px solid #eee;white-space:nowrap;} .kk-plan td:first-child{white-space:normal;}
  .kk-tag-rv{background:#fff4d6;color:#8a6200;}
  .kk-inst{font-size:.82rem;color:var(--sub);border-left:3px solid #b8860b;padding-left:8px;margin-bottom:10px;}
  .kk-qtext{font-size:1.15rem;line-height:2;margin:6px 0 10px;}
  .kk-tg{text-decoration:none;border-bottom:2px solid var(--accent);font-weight:bold;padding:0 1px;}
  .kk-big{font-size:2rem;letter-spacing:.12em;font-family:"UD デジタル教科書体 N-R","BIZ UDPMincho","Yu Mincho",serif;}
  .kk-yoji .kk-tg{font-family:inherit;}
  .kk-tt{display:inline-block;margin-left:10px;font-size:.9rem;color:var(--sub);vertical-align:middle;}
  .kk-prompt{font-size:.9rem;color:var(--sub);margin:4px 0 8px;}
  .kk-choices-row{flex-direction:row;flex-wrap:wrap;}
  .kk-choices-row .choice{flex:1 1 70px;text-align:center;font-size:1.3rem;}
  .kk-bank{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px;padding:8px;border:1px dashed var(--line);border-radius:8px;}
  .kk-bank span{font-size:.85rem;background:var(--bg);border-radius:6px;padding:2px 8px;}
  .kk-goji{font-size:1.2rem;line-height:2.2;margin:6px 0 10px;}
  .kk-gc{cursor:pointer;border-radius:4px;padding:1px;}
  .kk-gc:hover{background:#eef6f4;}
  .kk-gc.on{background:#ffe08a;outline:2px solid #b8860b;}
  .kk-gc.kk-ksel{outline:2px dashed var(--accent2);background:#eef6f4;}
  .kk-gc.x{background:#fdecea;outline:2px solid var(--ng);}
  .kk-goji.kk-picked .kk-gc{cursor:default;}
  .kk-goji.kk-picked .kk-gc:hover{background:none;}
  .kk-goji.kk-picked .kk-gc.on{background:#ffe08a;}
  .kk-gojibar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;}
  .kk-gojibar .kk-prompt{margin:0;}
  .kk-blank{display:inline-block;color:var(--accent,#c0392b);}
  .kk-onkun{flex-wrap:wrap;gap:8px;align-items:flex-end;}
  .kk-onkun label{display:flex;flex-direction:column;font-size:.85em;color:var(--sub,#666);gap:2px;flex:1 1 9em;}
  .kk-onkun .ans-input.kk-ok{border-color:#2e9d4f;background:#eefaf1;}
  .kk-onkun .ans-input.kk-ng{border-color:#d33;background:#fdeeee;}
  .kk-gback{font-size:.85rem;padding:6px 10px;}
  .kk-stage-wrap{display:flex;justify-content:center;padding:0 44px;}
  .kk-stage .kk-undo{left:auto;right:100%;top:0;}
  .kk-stage .kk-hintbtn{left:100%;top:0;}
  .kk-hintbtn:disabled{opacity:.45;}
  .kk-wbtns{justify-content:center;}
  .kk-rei{margin-top:8px;padding:8px 10px;background:rgba(255,255,255,.7);border-radius:8px;font-size:.95rem;line-height:1.6;color:#333;}
  .kk-rei-h{display:inline-block;margin-right:6px;padding:0 6px;border-radius:6px;background:#2d6e64;color:#fff;font-size:.78rem;vertical-align:1px;}
  .kk-yoji-yomi{font-size:1rem;color:#666;letter-spacing:.15em;margin-top:2px;}
  .kk-stage.kk-done .kk-undo,.kk-stage.kk-done .kk-hintbtn{display:none;}
  .kk-wdone{position:relative;display:inline-block;cursor:pointer;}
  .kk-wdone b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#e0322b;font-size:2.4em;font-weight:normal;opacity:.75;pointer-events:none;}
  .kk-wstatus{text-align:center;min-height:1.4em;margin-top:6px;color:var(--sub);}
  .kk-wstatus.ng{color:var(--ng);font-weight:bold;}
  .kk-wstatus.ok{color:var(--ok);font-weight:bold;}
  .kk-wprog{display:flex;justify-content:center;gap:6px;align-items:center;margin-bottom:6px;font-size:.8rem;color:var(--sub);flex-wrap:wrap;}
  .kk-wprog span,.kk-wprog img{width:30px;height:30px;border:1px solid var(--line);border-radius:6px;display:inline-flex;align-items:center;justify-content:center;background:#fff;}
  .kk-wprog span.cur{border-color:var(--accent2);color:var(--accent2);font-weight:bold;}
  .kk-wprog em{font-style:normal;margin-left:4px;}
  .kk-okuri{display:flex;gap:8px;flex-wrap:wrap;}
  .kk-okuri .choice{flex:1 1 90px;text-align:center;font-size:1.2rem;}
  .kk-reveal{font-size:1rem;margin:4px 0;}
  .kk-reveal b{font-size:2rem;color:var(--accent);letter-spacing:.08em;font-family:"UD デジタル教科書体 N-R","BIZ UDPMincho","Yu Mincho",serif;vertical-align:middle;}
  .kk-expl{margin-top:6px;font-size:.86rem;color:#444;}
  .kk-mockbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:.86rem;margin-bottom:4px;}
  .kk-mockbar .kk-quit{color:var(--sub);margin-left:auto;}
  .kk-timer{font-weight:bold;color:var(--accent2);font-variant-numeric:tabular-nums;}
  .kk-timer.warn{color:var(--ng);}
  .kk-mockprog{height:5px;background:#eee;border-radius:99px;overflow:hidden;margin-bottom:10px;}
  .kk-mockprog i{display:block;height:100%;background:#b8860b;}
  .kk-mocknav{justify-content:flex-end;align-items:center;}
  .kk-keyguide{font-size:.75rem;color:var(--sub);margin-right:auto;}
  .kk-kbd{display:inline-block;margin-left:6px;min-width:1.3em;padding:0 3px;border:1px solid #ccc;border-bottom-width:2px;border-radius:4px;font-size:.7rem;color:#888;font-family:inherit;line-height:1.3;vertical-align:middle;background:#fafafa;}
  .kk-qno{font-size:1.05rem;color:var(--accent2);}
  .kk-qnav{margin:4px 0 8px;font-size:.84rem;}
  .kk-qnav summary{cursor:pointer;color:var(--sub);padding:2px 0;}
  .kk-qnav-sec{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:6px 0;}
  .kk-qnav-name{width:100%;font-size:.78rem;color:var(--sub);}
  .kk-qn{min-width:2.2em;height:2em;border:1px solid var(--line);border-radius:6px;background:#fff;color:var(--ink);font-size:.8rem;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0 4px;}
  .kk-qn.done{background:#e3f1ee;border-color:var(--accent2);}
  .kk-qn.skip{background:#fff1d6;border-color:#d9a441;}
  .kk-qn.cur{outline:2px solid var(--accent2);font-weight:bold;}
  .kk-qnav-key{display:flex;gap:4px;align-items:center;flex-wrap:wrap;margin-top:4px;font-size:.75rem;color:var(--sub);}
  .kk-qnav-key .kk-qn{min-width:1.4em;height:1.2em;cursor:default;}
  .kk-prevans{font-size:.85rem;background:#fff8e1;border:1px solid #f0d78c;border-radius:8px;padding:6px 10px;margin-bottom:8px;}
  .kk-prevans .kk-thumb{width:28px;height:28px;vertical-align:middle;}
  .kk-rules{margin:6px 0 4px 1.2em;font-size:.9rem;}
  .kk-score{text-align:center;margin:6px 0;}
  .kk-timebox{text-align:center;margin:6px auto 8px;padding:6px 10px;max-width:420px;background:#f3f7fb;border:1px solid #d6e2ee;border-radius:10px;font-size:.95rem;}
  .kk-timebox b{font-size:1.25rem;color:var(--accent2);margin:0 2px;}
  .kk-timebox span{color:var(--sub);font-size:.85rem;}
  .kk-timebox em{display:block;font-style:normal;font-size:.78rem;color:var(--sub);}
  .kk-score b{font-size:3rem;color:var(--accent2);}
  .kk-verdict{text-align:center;border-radius:12px;padding:12px;margin:12px 0;color:#fff;}
  .kk-verdict .kk-sub{color:rgba(255,255,255,.85);}
  .kk-rank-bg-A{background:linear-gradient(135deg,#2e7d32,#43a047)}.kk-rank-bg-B{background:linear-gradient(135deg,#2c6e63,#3d8f81)}.kk-rank-bg-C{background:linear-gradient(135deg,#b8860b,#d4a017)}.kk-rank-bg-D{background:linear-gradient(135deg,#d35400,#e67e22)}.kk-rank-bg-E{background:linear-gradient(135deg,#c0392b,#e74c3c)}
  .kk-rankbig{font-size:2rem;font-weight:bold;letter-spacing:.1em;}
  .kk-pct{font-size:1.6rem;}
  .kk-advice{margin-top:6px;font-size:.9rem;}
  .kk-table{width:100%;border-collapse:collapse;font-size:.86rem;margin-top:8px;}
  .kk-table td{padding:4px 2px;border-bottom:1px solid var(--line);}
  .kk-table .kk-num{white-space:nowrap;text-align:right;padding-right:8px;}
  .kk-table tr.kk-low td:first-child{color:var(--ng);font-weight:bold;}
  .kk-bar-sec{height:10px;min-width:80px;}
  .kk-bar-sec b{position:absolute;top:0;bottom:0;width:2px;background:#333;}
  .kk-graph{position:relative;display:flex;gap:6px;align-items:flex-end;height:112px;padding:0 4px;margin:10px 0 6px;}
  .kk-gcol{flex:1;max-width:60px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;font-size:.7rem;}
  .kk-gcol i{display:block;width:70%;background:#c9a24a;border-radius:4px 4px 0 0;}
  .kk-gcol i.ok{background:var(--accent2);}
  .kk-gcol span{height:18px;line-height:18px;}
  .kk-glabel{position:absolute;right:0;font-size:.65rem;color:var(--ng);font-style:normal;}
  .kk-gline{position:absolute;left:0;right:0;border-top:2px dashed var(--ng);}
  .kk-h4{margin:12px 0 6px;font-size:.95rem;}
  .kk-wlist{list-style:none;padding:0;margin:8px 0;}
  .kk-wlist li{border-bottom:1px solid var(--line);padding:8px 0;font-size:.9rem;line-height:1.8;}
  .kk-wlist .kk-big{font-size:1.3rem;}
  .kk-expd{margin-top:2px;}
  .kk-expd summary{cursor:pointer;color:var(--accent2);font-size:.85rem;}
  .kk-expd .kk-expl{margin:4px 0;}
  .kk-rightlist>summary{cursor:pointer;font-weight:bold;color:var(--accent2);padding:2px 0;}
  .kk-wsec{display:inline-block;font-size:.7rem;background:var(--bg);border-radius:6px;padding:0 6px;margin-right:4px;color:var(--sub);}
  .kk-wans{color:var(--ok);font-weight:bold;}
  .kk-choices.kk-shape .choice{font-size:1.7rem;flex:1 1 60px;min-width:0;}
  .kk-kaku{text-align:center;}
  .kk-kakusvg{display:inline-block;}
  .kk-cues{letter-spacing:.08em;}
  .kk-lvtoast{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:60;pointer-events:none;text-align:center;
    background:linear-gradient(135deg,#1a7a3a,#2e9a52);color:#fff;font-size:.95rem;padding:9px 20px;border-radius:18px;box-shadow:0 4px 14px rgba(0,0,0,.25);
    animation:kkLvPop 2.4s ease forwards;white-space:nowrap;}
  .kk-lvtoast b{color:#fff59d;font-size:1.1em;}
  @keyframes kkLvPop{0%{opacity:0;transform:translate(-50%,-16px)}10%{opacity:1;transform:translate(-50%,0)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-8px)}}
  .kk-lvline{margin-top:8px;padding-top:6px;border-top:1px dashed rgba(0,0,0,.15);color:#1a7a3a;font-size:.9rem;}
  .kk-lvline-off{color:var(--sub);}
  .kk-gains{background:#e9f8ec;border:1px solid #9bd3a8;border-radius:10px;padding:8px 12px;margin:10px 0;font-size:.9rem;color:#1a5a2a;line-height:1.9;}
  .kk-gains span{display:inline-block;margin-right:10px;}
  .kk-gains b{font-size:1.1em;}
  .kk-gains-h{font-weight:bold;}
  .kk-gains-none{background:var(--bg);border-color:var(--line);color:var(--sub);font-size:.82rem;}
  .kk-map{margin-top:12px;font-size:.88rem;}
  .kk-map summary{cursor:pointer;color:var(--accent2);font-weight:bold;}
  .kk-map table{width:100%;border-collapse:collapse;margin:6px 0;}
  .kk-map td{border-bottom:1px solid var(--line);padding:4px 2px;vertical-align:top;}
  .kk-map td:first-child{white-space:nowrap;padding-right:8px;}
  .kk-thumb{width:36px;height:36px;border:1px solid var(--line);border-radius:4px;vertical-align:middle;margin-right:2px;}
  `;
  const el = document.createElement('style');
  el.textContent = css;
  document.head.appendChild(el);
}
