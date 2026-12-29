/* 活用忍伝 ―変化ノ極意― の装備（忍具）の一覧（2026-12-13、katsuyo_ninpou.html から切り出し）。
   知識ドリルDX本体の「🎒 装備」→「忍具」でも同じ一覧を使うため、別ファイルにした。
   katsuyo_ninpou.html では TIER・TIER_VAL・EQ_DEF・EQUIP・GOLD_RARES の名前で使う（ページの中で別名をつけている）。
   ※ 装備を足す・数字を変えるときはここだけ直す（本体の管理者画面の ADMIN_NINPOU_EQUIP は名前の写しなので、足したらそちらも）。 */
var NINPOU_TIER, NINPOU_TIER_VAL, NINPOU_EQ_DEF, NINPOU_EQUIP, NINPOU_GOLD_RARES;
(function(){
  const TIER = [
    {name:"見習い", color:"#9aa3ad", lv:1,  price:40},
    {name:"下忍",   color:"#5fb36b", lv:4,  price:150},
    {name:"中忍",   color:"#4c86d9", lv:9,  price:600},
    {name:"上忍",   color:"#9a5bd1", lv:16, price:0},
    {name:"伝説",   color:"#e0a91b", lv:25, price:0},
  ];
  // 装備のステータス（主）。振り分けのポイント（Lvごとに＋3）より大きくなりすぎないようにした（バランス調整、2026-11-23）
  const TIER_VAL = [1, 3, 5, 8, 12];
  // [部位, 主なステータス, 副ステータス, [5段階の名前], [5段階の絵文字]]
  const EQ_DEF = [
    ["head",   "nin", "res", ["鉢巻","頭巾","鉢金","鎖頭巾","龍の兜"],             ["🎀","🧣","⛑️","⛓️","🐉"]],
    ["face",   "def", "res", ["布面","半頬","面頬","鬼面","影の面"],               ["😷","🎭","👺","👹","🌑"]],
    ["neck",   "res", "hp",  ["首巻","数珠","勾玉の首飾り","鈴の首飾り","天狗の数珠"], ["🧶","📿","🧿","🔔","💠"]],
    ["body",   "hp",  "def", ["野良着","忍装束","鎖帷子","黒影装束","天衣"],         ["👕","🥋","⛓️","🖤","✨"]],
    ["arm",    "def", "hp",  ["腕巻","籠手","鉄籠手","鎖籠手","鬼神の籠手"],         ["🎗️","🤛","🔩","⛓️","💪"]],
    ["hand",   "atk", "nin", ["手甲","革手甲","手甲鉤","鋼の手甲鉤","雷神の手甲"],     ["🧤","🥊","🦅","🔱","⚡"]],
    ["waist",  "hp",  "res", ["帯","忍び帯","道具帯","鎖帯","龍の帯"],             ["🎗️","🎌","🧰","⛓️","🐲"]],
    ["pants",  "def", "hp",  ["股引","忍袴","鎖袴","影袴","天狗袴"],              ["👖","👘","⛓️","🌘","🌀"]],
    ["legs",   "hp",  "def", ["脚絆","布の脛当て","脛当て","鉄の脛当て","風神の脛当て"], ["🦵","🧦","🛡️","🔩","🌪️"]],
    ["feet",   "nin", "res", ["草鞋","足袋","忍び足袋","水蜘蛛","韋駄天の足袋"],     ["👡","🧦","👟","🕸️","💨"]],
    ["weapon", "atk", "nin", ["苦無","手裏剣","忍び刀","鎖鎌","影打ちの刀"],       ["🔪","🌀","🗡️","⛓️","⚔️"]],
  ];
  const EQUIP = {};
  EQ_DEF.forEach(([slot, main, sub, names, icons]) => names.forEach((name, t) => {
    const st = {[main]:TIER_VAL[t]};
    if(t >= 1) st[sub] = Math.ceil(TIER_VAL[t] / 3);
    EQUIP[`${slot}${t}`] = {id:`${slot}${t}`, slot, tier:t, name, icon:icons[t], st, eff:{}, req:{lv:TIER[t].lv},
      src: t <= 1 ? ["shop"] : t <= 3 ? ["shop", "quest"] : ["quest"]};
  }));
  // 装飾品（2か所に着けられる。同じものを2つは着けられない）
  [
    ["acc_omamori", 0, "お守り",     "🧧", {res:1},          {guard:1}, ["shop"]],
    ["acc_suzu",    1, "鈴",         "🔔", {nin:3},          {time:3},  ["shop"]],
    ["acc_magatama",2, "勾玉",       "💚", {nin:3, atk:2},   {crit:5},  ["quest", "story"]],
    ["acc_makimono",2, "巻物入れ",   "🎒", {res:4},          {hint:2},  ["quest"]],
    ["acc_neko",    3, "招き猫",     "🐈", {nin:4, hp:4},    {ryo:30},  ["meet", "special"]],
    ["acc_hoju",    4, "龍の宝珠",   "🔮", {hp:6, atk:6},    {guard:1, crit:10}, ["dojo"]],
  ].forEach(([id, t, name, icon, st, eff, src]) => EQUIP[id] = {id, slot:"acc", tier:t, name, icon, st, eff, req:{lv:TIER[t].lv}, src});
  /* 秘宝（2026-11-23、教員の指示：特別な忍者は、あまり出ないアイテムを落とすなど特別感を）
     名のある忍・金色の野良忍者からしか手に入らない。店では買えない。売ると、同じ段階の装備の倍の値段。 */
  [
    // [id, 部位, 段階, 名前, 絵, ステータス, 効果]
    ["rare_hachimaki", "head",   1, "旋風の鉢巻",   "🌪️", {nin:5, res:3},          {time:3}],
    ["rare_hagoromo",  "body",   2, "月光の羽衣",   "🌙", {hp:9, res:6},           {guard:1}],
    ["rare_kasumi",    "face",   2, "霞の面",       "🌫️", {def:7, res:7},          {hint:2}],
    ["rare_kote",      "arm",    3, "岩砕きの籠手", "👊", {def:11, atk:6},         {crit:10}],
    ["rare_katana",    "weapon", 4, "黒風の忍び刀", "🌑", {atk:16, nin:8},         {crit:15}],
    ["rare_kinsuzu",   "acc",    2, "金の鈴",       "🛎️", {nin:4},                {ryo:50, time:2}],
    ["rare_tengu",     "acc",    3, "天狗の羽うちわ", "🍃", {nin:8, res:4},        {crit:8}],
    ["rare_kakuremino","acc",    3, "隠れ蓑の札",   "🍂", {def:4, res:4},          {guard:1}],
    ["rare_rashin",    "acc",    4, "海賊の羅針盤", "🧭", {atk:8, nin:8},          {ryo:40, crit:8}],
    ["rare_nanban",    "head",   4, "南蛮の帽子",   "👒", {nin:12, res:8},         {hint:2, time:3}],
  ].forEach(([id, slot, t, name, icon, st, eff]) => EQUIP[id] = {id, slot, tier:t, name, icon, st, eff, req:{lv:TIER[t].lv}, src:["special"], rare:true});
  const GOLD_RARES = ["rare_kinsuzu", "rare_tengu", "rare_kakuremino", "acc_neko"];   // 金色の野良忍者が落とす秘宝
  // 特別な効果・条件・手に入れ方
  // 道場の初勝利でだけもらえる品
  [
    ["dojo_tenugui", "head",  1, "道場の手ぬぐい", "🧻", {nin:3, def:2},  {time:2}],
    ["dojo_gi",      "body",  2, "道場着",         "🥋", {hp:7, def:4},   {guard:1}],
    ["dojo_kote",    "arm",   2, "師範代の籠手",   "🤜", {def:7, atk:3},  {crit:5}],
    ["legend_ougi",  "acc",   4, "初代の扇",       "🎐", {atk:12, nin:12, res:8}, {crit:20, time:3}],
  ].forEach(([id, slot, t, name, icon, st, eff]) => EQUIP[id] = {id, slot, tier:t, name, icon, st, eff, req:{lv:TIER[t].lv}, src:["dojo"]});
  // 魔境の主を初めて倒したときの秘宝
  EQUIP.makyo_hoju = {id:"makyo_hoju", slot:"acc", tier:4, name:"魔境の宝珠", icon:"🔮", st:{atk:12, nin:12, def:8, res:8}, eff:{crit:10, guard:1}, req:{lv:TIER[4].lv}, src:["makyo"], rare:true};
  Object.assign(EQUIP.waist2.eff, {hint:1});
  Object.assign(EQUIP.feet3.eff, {time:3});
  Object.assign(EQUIP.face4.eff, {guard:1});
  Object.assign(EQUIP.hand4.eff, {crit:10});
  Object.assign(EQUIP.weapon2.eff, {crit:3});
  EQUIP.weapon3.req.stat = {atk:15}; EQUIP.weapon4.req.stat = {atk:25};
  EQUIP.body3.req.stat = {hp:15};    EQUIP.body4.req.stat = {hp:25};
  EQUIP.arm4.req.stat = {def:20};    EQUIP.head4.req.stat = {nin:20};
  EQUIP.face4.src = ["dojo"]; EQUIP.neck4.src = ["meet"]; EQUIP.waist4.src = ["dojo"]; EQUIP.feet3.src = ["shop", "quest", "meet"];   // 店にも並ぶ（どの部位も、上忍までは店で買えるように）
  ["head0","arm0","neck0","legs0","waist0"].forEach(id => EQUIP[id].src = ["shop", "story"]);
  /* 裏アイテム「天狗の数珠」（2026-12-29）。もとは茶屋の「出会い」（準備中のまま消えた）でしか手に入らず、実際にはだれも持てなかった品。
     茶屋に来る旅の山伏（正体は天狗）に認められると手に入る、隠しの秘宝にした。手に入れ方は katsuyo_ninpou.html の「天狗の注文」。 */
  Object.assign(EQUIP.neck4, {rare:true, eff:{guard:1, hint:2}});
  NINPOU_TIER = TIER; NINPOU_TIER_VAL = TIER_VAL; NINPOU_EQ_DEF = EQ_DEF; NINPOU_EQUIP = EQUIP; NINPOU_GOLD_RARES = GOLD_RARES;
})();

/* ================= ことのはに装備したときの効果（忍具、2026-12-13〜） =================
   ・忍者のステータスを、ことのはのステータスに置きかえて ×1.25（切り上げ）
       体力→❤️HP　攻撃→⚔️攻撃力　守り→🛡️防御力　忍術→💨素早さ　結界→🍀運
   ・特別な効果（会心・守り札・時間・煙玉・両）も、ことのはのステータスに置きかえて足す
       会心率＋n%→🍀運＋n/2　ダメージ無効→🛡️防御力＋3　制限時間＋n秒→💨素早さ＋n　煙玉＋n→🍀運＋2n　報酬の両＋n%→🍀運＋n/10
   ・段階が上の忍具ほど強い：見習い＋2／下忍＋6／中忍＋10／上忍＋14／伝説＋20（ふつうの品、特別な効果がつくとその分ふえる）。
     秘宝・道場の品・魔境の宝珠はさらに強く、いちばん強い「魔境の宝珠」で合計＋58（お土産の最大＋54と同じくらい）。 */
var NINPOU_KOTO_MAP = {hp:"hp", atk:"atk", def:"def", nin:"spd", res:"luck"};
var NINPOU_KOTO_MULT = 1.25;
var NINPOU_KOTO_EFF = {crit:n => ({luck:Math.ceil(n / 2)}), guard:n => ({def:3 * n}), time:n => ({spd:n}), hint:n => ({luck:2 * n}), ryo:n => ({luck:Math.ceil(n / 10)})};
function ninpouKotoBonus(it){
  const b = {};
  if(!it) return b;
  const add = (k, v) => { if(k && v > 0) b[k] = (b[k] || 0) + v; };
  Object.keys(it.st || {}).forEach(s => add(NINPOU_KOTO_MAP[s], Math.ceil((it.st[s] || 0) * NINPOU_KOTO_MULT)));
  Object.keys(it.eff || {}).forEach(e => { const f = NINPOU_KOTO_EFF[e]; if(f && it.eff[e] > 0){ const r = f(it.eff[e]); for(const k in r) add(k, r[k]); } });
  return b;
}
var NINPOU_KOTO_LABEL = {hp:"❤️HP", atk:"⚔️攻撃力", def:"🛡️防御力", spd:"💨素早さ", luck:"🍀運"};
function ninpouKotoText(it){
  const b = ninpouKotoBonus(it);
  return ["hp","atk","def","spd","luck"].filter(k => b[k]).sort((x, y) => b[y] - b[x]).map(k => NINPOU_KOTO_LABEL[k] + " +" + b[k]).join("　");
}
