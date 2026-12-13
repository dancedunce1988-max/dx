/* 叩け！文節だるま落とし の だるま（図鑑のカタログ）と絵（2026-12-13、daruma_otoshi.html から切り出し）。
   知識ドリルDX本体の「🎒 装備」でも、同じだるまの絵とデータを使うため、別ファイルにした。
   ※ daruma_otoshi.html の試作フォルダ版は、まだ中に持ったまま。 */
/* =========================================================================
   だるま図鑑：50問クリアごとに1体ずつ増える（全40体、1950問で全員）
   acc＝かざり　boom＝爆発の種類
   ※ここは「図鑑の並び（カタログ）」。仲間になる順番は、プレイヤーごとにランダム（SV.order、2026-11-06教員指示）。
     赤だるまは最初の1体、天下一だるまは最後の1体で固定。実際の順番の並びは下の DARUMAS（loadSave のあとで作る）。
     新しいだるまは、天下一だるまより前ならどこに足してもよい（既存セーブの順番には、まだの所へランダムに差しこまれる）。
   ========================================================================= */
const DARUMA_CAT=[
  {name:"赤だるま",    body:["#ff7a6e","#d32f2f","#8e1414"],mark:"福",mc:"#ffd54f",acc:"",       boom:"fire",   bn:"大爆発",       rv:["ふっかつ！","七転び八起き！","まだまだ！","不死身だるま！"]},
  {name:"雪だるま",    body:["#ffffff","#eceff1","#b0bec5"],mark:"雪",mc:"#64b5f6",acc:"cap",    boom:"snow",   bn:"雪げむり",     rv:["雪どけ ふっかつ！","さむい さむい…","こんこん ふっかつ"]},
  {name:"水だるま",    body:["#b3e5fc","#29b6f6","#01579b"],mark:"水",mc:"#e1f5fe",acc:"drops",  boom:"water",  bn:"大波しぶき",   rv:["ぷはっ！","水も したたる だるま","ざぶーん ふっかつ"]},
  {name:"桜だるま",    body:["#fce4ec","#f48fb1","#c2185b"],mark:"桜",mc:"#ffffff",acc:"sakura", boom:"sakura", bn:"花ふぶき",     rv:["また 咲きました","春は 何度でも来る","はらはら ふっかつ"]},
  {name:"若葉だるま",  body:["#c5e1a5","#7cb342","#33691e"],mark:"芽",mc:"#fff59d",acc:"sprout", boom:"leaf",   bn:"木の葉の竜巻", rv:["にょきっ！","すくすく ふっかつ","根っこは 無事です"]},
  {name:"黄金だるま",  body:["#fff8c4","#ffc107","#a67c00"],mark:"金",mc:"#fff8e1",acc:"shine",  boom:"gold",   bn:"小判の雨",     rv:["ちゃりーん！","お金持ち ふっかつ","黄金は くさらない"]},
  {name:"ねこだるま",  body:["#ffcc80","#fb8c00","#e65100"],mark:"猫",mc:"#fff3e0",acc:"cat",    boom:"cat",    bn:"にゃんこ大爆発", rv:["にゃっ！","ねこは 九つの命","ごろにゃん ふっかつ"]},
  {name:"青鬼だるま",  body:["#81d4fa","#0277bd","#01579b"],mark:"鬼",mc:"#ffeb3b",acc:"oni",    boom:"oni",    bn:"豆まき",       rv:["鬼は 外…じゃない！","痛かった…","福は 内！"]},
  {name:"忍者だるま",  body:["#78909c","#37474f","#102027"],mark:"忍",mc:"#cfd8dc",acc:"ninja",  boom:"ninja",  bn:"ドロン",       rv:["参上！","ニンニン！","影より 戻った"]},
  {name:"墨だるま",    body:["#ffffff","#e0e0e0","#9e9e9e"],mark:"墨",mc:"#111111",acc:"sumi",   boom:"sumi",   bn:"墨しぶき",     rv:["一筆入魂！","書き直し！","にじんで ふっかつ"]},
  {name:"花火だるま",  body:["#5c6bc0","#283593","#0d1442"],mark:"華",mc:"#ffd54f",acc:"stars",  boom:"hanabi", bn:"打ち上げ花火", rv:["かぎや〜！","夏は 終わらない","ヒュ〜 ドン！"]},
  {name:"氷だるま",    body:["#e0f7fa","#80deea","#0097a7"],mark:"氷",mc:"#ffffff",acc:"ice",    boom:"ice",    bn:"氷の大くだけ", rv:["カチコチ ふっかつ","ひんやり 再結晶","パキッ！"]},
  {name:"音楽だるま",  body:["#80cbc4","#00897b","#004d40"],mark:"♪",mc:"#ffffff",acc:"phones", boom:"music",  bn:"音符の大合唱", rv:["アンコール！","ノリノリ ふっかつ","次の曲 いきます"]},
  {name:"雷神だるま",  body:["#b39ddb","#5e35b1","#311b92"],mark:"雷",mc:"#ffeb3b",acc:"bolt",   boom:"thunder",bn:"かみなり",     rv:["ゴロゴロ ふっかつ","へそは 取らないよ","ピカッ！"]},
  {name:"ロボだるま",  body:["#f5f5f5","#9e9e9e","#424242"],mark:"鋼",mc:"#ffeb3b",acc:"robo",   boom:"robo",   bn:"ガシャーン分解", rv:["再起動 完了","システム 正常","ガシャン！ ふっかつ"]},
  {name:"おばけだるま",body:["#ffffff","#e3f2fd","#90caf9"],mark:"幽",mc:"#90a4ae",acc:"ghost",  boom:"ghost",  bn:"成仏しかける", rv:["うらめしや〜","まだ 成仏しないよ","ひゅ〜 どろどろ"]},
  {name:"ロケットだるま",body:["#ffffff","#e0e0e0","#9e9e9e"],mark:"発",mc:"#e53935",acc:"rocket",boom:"rocket", bn:"発射",         rv:["ただいま！","宇宙から 帰ってきた","着陸 成功！"]},
  {name:"宇宙だるま",  body:["#7e57c2","#311b92","#0a0033"],mark:"宙",mc:"#e1bee7",acc:"space",  boom:"space",  bn:"ブラックホール", rv:["時空を こえて ふっかつ","別の宇宙から来ました","ワープ 完了"]},
  {name:"虹だるま",    body:"rainbow",                       mark:"虹",mc:"#ffffff",acc:"",       boom:"rainbow",bn:"にじの波動",   rv:["七色 ふっかつ！","雨のあとには 虹","キラキラ〜"]},
  {name:"福の神だるま",body:["#fff59d","#fbc02d","#f57f17"],mark:"寿",mc:"#c62828",acc:"crown",  boom:"lucky",  bn:"福の大盤ぶるまい", rv:["福よ 来い！","めでたい めでたい","笑う門には 福来たる"]},
  {name:"金魚だるま",  body:["#ffccbc","#ff7043","#d84315"],mark:"魚",mc:"#ffffff",acc:"kingyo", boom:"kingyo", bn:"金魚すくい",   rv:["ちゃぷん ふっかつ","すいすい〜","ぷくぷく…"]},
  {name:"パンダだるま",body:["#ffffff","#eeeeee","#9e9e9e"],mark:"竹",mc:"#43a047",acc:"panda",  boom:"panda",  bn:"パンダころがり", rv:["ころころ ふっかつ","笹 おいしい","パンダは ねむい…"]},
  {name:"月見だるま",  body:["#ede7f6","#9575cd","#4527a0"],mark:"月",mc:"#fff59d",acc:"usagi",  boom:"usagi",  bn:"うさぎ大ジャンプ", rv:["ぴょん！","月から 帰ってきた","おだんご 食べたい"]},
  {name:"恐竜だるま",  body:["#c5e1a5","#43a047","#1b5e20"],mark:"竜",mc:"#fff59d",acc:"spikes", boom:"dino",   bn:"大ほうこう",   rv:["ガオッ！","一億年ぶりの ふっかつ","絶滅しないよ"]},
  {name:"天狗だるま",  body:["#ff8a80","#e53935","#7f0000"],mark:"天",mc:"#ffeb3b",acc:"tengu",  boom:"tengu",  bn:"天狗の大風",   rv:["風に乗って ふっかつ","修行が 足りぬ！","鼻が 高い！"]},
  {name:"すしだるま",  body:["#fffde7","#fff8e1","#d7ccc8"],mark:"鮨",mc:"#e64a19",acc:"sushi",  boom:"sushi",  bn:"お寿司の雨",   rv:["へい おまち！","ネタは 新鮮","おかわり！"]},
  {name:"風船だるま",  body:["#ffcdd2","#ec407a","#880e4f"],mark:"風",mc:"#ffffff",acc:"balloon",boom:"balloon",bn:"風船パーン",   rv:["ふくらんで ふっかつ","ぷうう〜","空気 補充 完了"]},
  {name:"流れ星だるま",body:["#9fa8da","#3949ab","#1a237e"],mark:"星",mc:"#fff59d",acc:"comet",  boom:"comet",  bn:"流星群",       rv:["願いごと 言えた？","キラーン ふっかつ","宇宙の かなたから"]},
  {name:"くす玉だるま",body:["#fff59d","#ffca28","#ff6f00"],mark:"祝",mc:"#c62828",acc:"kusu",   boom:"kusu",   bn:"くす玉パカッ", rv:["おめでとう ふっかつ","もう一回 割って！","パカッと 元通り"]},
  // ↓2026-11-06 追加の10体
  {name:"茶だるま",    body:["#d7ccc8","#8d6e63","#4e342e"],mark:"茶",mc:"#dcedc8",acc:"tea",    boom:"tea",    bn:"茶柱の大噴水", rv:["ほっと ひと息","茶柱が 立った！","おかわり いかが？"]},
  {name:"力士だるま",  body:["#ffe0b2","#ffb74d","#e65100"],mark:"力",mc:"#ffffff",acc:"sumo",   boom:"sumo",   bn:"どすこい四股", rv:["どすこい！","まだ 土俵に 残ってる！","はっけよい ふっかつ"]},
  {name:"ハチだるま",  body:["#fff59d","#fdd835","#f57f17"],mark:"蜂",mc:"#222222",acc:"bee",    boom:"bee",    bn:"ハチの大群",   rv:["ブーン ふっかつ","刺さないから 安心して","みつ 集めてきた"]},
  {name:"侍だるま",    body:["#ef9a9a","#b71c1c","#3e0000"],mark:"侍",mc:"#ffd54f",acc:"samurai",boom:"samurai",bn:"一刀両断",     rv:["拙者 ふっかつ！","まだまだ 修行中","ござる！"]},
  {name:"火山だるま",  body:["#a1887f","#5d4037","#3e2723"],mark:"噴",mc:"#ff9800",acc:"volcano",boom:"volcano",bn:"大噴火",       rv:["ゴゴゴ… ふっかつ","マグマは 熱い","休火山では ない！"]},
  {name:"タコだるま",  body:["#ffab91","#f4511e","#bf360c"],mark:"蛸",mc:"#ffffff",acc:"tako",   boom:"tako",   bn:"タコすみ発射", rv:["にゅるっと ふっかつ","足は 八本 ぜんぶ 無事","すみません…"]},
  {name:"ひまわりだるま",body:["#fff9c4","#ffee58","#f9a825"],mark:"陽",mc:"#6d4c41",acc:"himawari",boom:"himawari",bn:"太陽ばくはつ",rv:["お日さま 大好き","太陽の ほうを 向いて！","にっこり ふっかつ"]},
  {name:"かぼちゃだるま",body:["#ffb74d","#f57c00","#bf360c"],mark:"瓜",mc:"#3e2723",acc:"pumpkin",boom:"pumpkin",bn:"おばけパーティー",rv:["トリック ふっかつ！","お菓子 くれた？","ハッピー ハロウィン"]},
  {name:"ペンギンだるま",body:["#90a4ae","#37474f","#212121"],mark:"極",mc:"#ffffff",acc:"penguin",boom:"penguin",bn:"ペンギン大すべり",rv:["ペタペタ ふっかつ","南極から 来ました","すべって 帰ってきた"]},
  {name:"鶴だるま",    body:["#ffffff","#fafafa","#cfd8dc"],mark:"鶴",mc:"#c62828",acc:"tsuru",  boom:"tsuru",  bn:"千羽鶴",       rv:["鶴は 千年！","折り直して ふっかつ","めでたい めでたい"]},
  {name:"天下一だるま",body:["#fff176","#ff6f00","#b71c1c"],mark:"天",mc:"#fffde7",acc:"tenka",  boom:"tenka",  bn:"天下一の大爆発", rv:["天下一！","伝説は 終わらない","千九百五十問の 重み！"]},
].map((d,i)=>Object.assign(d,{key:i}));

let svgUid=0;
function accSVG(a,d){
  const mid=Array.isArray(d.body)?d.body[1]:"#e91e63";
  switch(a){
    case "cap":return {front:`<path d="M20 30 Q60 -22 100 30 Q60 16 20 30z" fill="#e53935"/><rect x="18" y="22" width="84" height="11" rx="5.5" fill="#fff"/><circle cx="60" cy="-2" r="9" fill="#fff"/>`};
    case "drops":return {front:`<circle cx="20" cy="70" r="5" fill="#fff" opacity=".55"/><circle cx="98" cy="64" r="4" fill="#fff" opacity=".55"/><circle cx="104" cy="78" r="3" fill="#fff" opacity=".5"/>
      <path d="M8 90 q13 -8 26 0 t26 0 t26 0 t26 0" stroke="#e1f5fe" stroke-width="4" fill="none" opacity=".8"/>`};
    case "sakura":return {front:[0,72,144,216,288].map(r=>`<ellipse cx="88" cy="10" rx="6" ry="10" fill="#f8bbd0" stroke="#ec407a" stroke-width="1.5" transform="rotate(${r} 88 18)"/>`).join("")+`<circle cx="88" cy="18" r="4" fill="#ffeb3b"/>`};
    case "sprout":return {front:`<path d="M60 14 Q58 4 60 -6" stroke="#558b2f" stroke-width="4" fill="none"/><ellipse cx="50" cy="-6" rx="11" ry="6" fill="#8bc34a" transform="rotate(-25 50 -6)"/><ellipse cx="70" cy="-9" rx="11" ry="6" fill="#7cb342" transform="rotate(25 70 -9)"/>`};
    case "shine":return {front:[[18,40,6],[100,34,8],[96,86,5],[26,88,4]].map(([x,y,s])=>`<path d="M${x} ${y-s} L${x+s/3} ${y-s/3} L${x+s} ${y} L${x+s/3} ${y+s/3} L${x} ${y+s} L${x-s/3} ${y+s/3} L${x-s} ${y} L${x-s/3} ${y-s/3}z" fill="#fff"/>`).join("")};
    case "cat":return {back:`<path d="M14 34 L14 -6 L46 16z" fill="${mid}" stroke="#bf360c" stroke-width="2"/><path d="M106 34 L106 -6 L74 16z" fill="${mid}" stroke="#bf360c" stroke-width="2"/>
      <path d="M20 26 L20 4 L38 16z" fill="#ffab91"/><path d="M100 26 L100 4 L82 16z" fill="#ffab91"/>`,
      front:`<path d="M28 62 L6 58 M28 66 L6 68 M92 62 L114 58 M92 66 L114 68" stroke="#5d4037" stroke-width="2"/>`};
    case "oni":return {back:`<path d="M36 22 L26 -14 L50 14z" fill="#ffeb3b" stroke="#c49000" stroke-width="2"/><path d="M84 22 L94 -14 L70 14z" fill="#ffeb3b" stroke="#c49000" stroke-width="2"/>`,
      front:`<path d="M50 69 l3 8 l3 -8z M64 69 l3 8 l3 -8z" fill="#fff" stroke="#999" stroke-width=".8"/><path d="M8 86 l14 -6 M10 96 l14 -4 M112 86 l-14 -6 M110 96 l-14 -4" stroke="#ffeb3b" stroke-width="4"/>`};
    case "ninja":return {front:`<path d="M24 58 Q60 50 96 58 Q90 82 60 82 Q30 82 24 58z" fill="#263238"/><rect x="18" y="16" width="84" height="12" rx="4" fill="#1a237e"/>
      <rect x="48" y="15" width="24" height="14" rx="3" fill="#b0bec5" stroke="#546e7a" stroke-width="1.5"/><path d="M102 22 l14 -6 l-4 14z" fill="#1a237e"/>`};
    case "sumi":return {front:`<path d="M6 82 q30 -14 60 -2 t50 -6" stroke="#111" stroke-width="7" fill="none" opacity=".85" stroke-linecap="round"/><circle cx="100" cy="30" r="5" fill="#111" opacity=".8"/><circle cx="108" cy="40" r="2.5" fill="#111" opacity=".8"/>`};
    case "stars":return {front:[[16,40,"#ffd54f"],[104,30,"#ff8a80"],[100,84,"#80d8ff"],[20,84,"#b9f6ca"],[86,96,"#ffd54f"]].map(([x,y,c])=>`<circle cx="${x}" cy="${y}" r="3" fill="${c}"/><path d="M${x-7} ${y} h14 M${x} ${y-7} v14" stroke="${c}" stroke-width="1.5"/>`).join("")};
    case "ice":return {front:`<path d="M16 46 l8 -8 M20 36 v14 M13 43 h14" stroke="#fff" stroke-width="2.5"/><path d="M98 80 l8 -8 M102 70 v14 M95 77 h14" stroke="#fff" stroke-width="2.5"/>
      <path d="M78 20 l10 -6 l2 10z" fill="#fff" opacity=".6"/>`};
    case "phones":return {back:`<path d="M6 50 Q60 -40 114 50" stroke="#37474f" stroke-width="8" fill="none"/>`,
      front:`<rect x="-2" y="38" width="16" height="30" rx="7" fill="#e91e63" stroke="#880e4f" stroke-width="2"/><rect x="106" y="38" width="16" height="30" rx="7" fill="#e91e63" stroke="#880e4f" stroke-width="2"/>`};
    case "bolt":return {front:`<path d="M10 44 l10 -4 l-4 12 l10 -4 l-12 18 l3 -12 l-9 3z" fill="#ffeb3b" stroke="#f57f17" stroke-width="1.5"/>
      <path d="M110 44 l-10 -4 l4 12 l-10 -4 l12 18 l-3 -12 l9 3z" fill="#ffeb3b" stroke="#f57f17" stroke-width="1.5"/>`,
      back:`<circle cx="60" cy="8" r="40" fill="none" stroke="#ff7043" stroke-width="6" stroke-dasharray="10 8" opacity=".85"/>`};
    case "robo":return {back:`<line x1="60" y1="14" x2="60" y2="-8" stroke="#555" stroke-width="4"/><circle cx="60" cy="-11" r="6" fill="#f44336"/>`,
      front:[[12,60],[108,60],[24,92],[96,92],[60,104]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.2" fill="#616161" stroke="#212121"/>`).join("")};
    case "ghost":return {front:`<path d="M46 20 L60 -2 L74 20z" fill="#fff" stroke="#90a4ae" stroke-width="2"/>`};
    case "rocket":return {back:`<path d="M10 66 L-8 106 L24 98z" fill="#1565c0"/><path d="M110 66 L128 106 L96 98z" fill="#1565c0"/>`,
      front:`<path d="M6 86 Q60 104 114 86" stroke="#e53935" stroke-width="8" fill="none"/>`};
    case "space":return {front:[[18,40],[104,36],[94,90],[26,90],[84,100],[40,100]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.8" fill="#fff"/>`).join("")+
      `<ellipse cx="60" cy="52" rx="68" ry="62" fill="rgba(200,230,255,.13)" stroke="#b3e5fc" stroke-width="4"/><path d="M14 30 Q24 4 52 -4" stroke="#fff" stroke-width="5" fill="none" opacity=".7" stroke-linecap="round"/>`};
    case "crown":return {front:`<path d="M34 22 L34 -2 L47 12 L60 -8 L73 12 L86 -2 L86 22z" fill="#ffd54f" stroke="#c49000" stroke-width="2"/><circle cx="60" cy="10" r="4" fill="#e53935"/><circle cx="44" cy="15" r="3" fill="#1e88e5"/><circle cx="76" cy="15" r="3" fill="#43a047"/>`};
    case "kingyo":return {back:`<path d="M60 16 Q36 -18 24 -6 Q40 6 60 16 Q84 -18 96 -6 Q80 6 60 16z" fill="#ff8a65" stroke="#d84315" stroke-width="2"/>`,
      front:`<circle cx="104" cy="30" r="5" fill="none" stroke="#81d4fa" stroke-width="2"/><circle cx="112" cy="16" r="3.5" fill="none" stroke="#81d4fa" stroke-width="2"/><path d="M14 86 q10 6 20 0 M86 86 q10 6 20 0" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>`};
    case "panda":return {back:`<circle cx="22" cy="16" r="14" fill="#222"/><circle cx="98" cy="16" r="14" fill="#222"/>`,
      under:`<ellipse cx="42" cy="48" rx="13" ry="10" fill="#222" transform="rotate(-25 42 48)"/><ellipse cx="78" cy="48" rx="13" ry="10" fill="#222" transform="rotate(25 78 48)"/>`,
      front:`<path d="M100 70 L112 40" stroke="#558b2f" stroke-width="4"/><ellipse cx="112" cy="40" rx="9" ry="4" fill="#7cb342" transform="rotate(-50 112 40)"/>`};
    case "usagi":return {back:`<ellipse cx="42" cy="-6" rx="9" ry="26" fill="#fff" stroke="#b39ddb" stroke-width="2" transform="rotate(-12 42 -6)"/><ellipse cx="42" cy="-4" rx="4" ry="18" fill="#f8bbd0" transform="rotate(-12 42 -4)"/>
      <ellipse cx="78" cy="-6" rx="9" ry="26" fill="#fff" stroke="#b39ddb" stroke-width="2" transform="rotate(12 78 -6)"/><ellipse cx="78" cy="-4" rx="4" ry="18" fill="#f8bbd0" transform="rotate(12 78 -4)"/>`,
      front:`<path d="M104 30 a12 12 0 1 1 -6 -18 a9 9 0 1 0 6 18z" fill="#fff59d"/>`};
    case "spikes":return {back:[20,36,52,68,84,100].map((x,i)=>`<path d="M${x-9} ${i===0||i===5?30:16} L${x} ${i===0||i===5?10:-6} L${x+9} ${i===0||i===5?30:16}z" fill="#ff7043" stroke="#bf360c" stroke-width="1.5"/>`).join(""),
      front:`<path d="M51 70 l3 6 l3 -6z M63 70 l3 6 l3 -6z" fill="#fff"/>`};
    case "tengu":return {back:`<path d="M48 16 L60 -4 L72 16z" fill="#222"/><path d="M8 50 Q-8 30 6 20 Q10 36 18 44z M112 50 Q128 30 114 20 Q110 36 102 44z" fill="#8d6e63"/>`,
      front:`<path d="M55 52 Q62 48 66 54 L86 76 Q84 82 78 80z" fill="#d32f2f" stroke="#7f0000" stroke-width="2"/>`};
    case "sushi":return {back:`<path d="M10 30 Q60 -14 110 30 Q60 14 10 30z" fill="#ff8a65" stroke="#e64a19" stroke-width="2"/><path d="M30 18 q8 -6 14 2 M54 10 q8 -6 14 2 M78 14 q8 -4 14 4" stroke="#fff" stroke-width="3" fill="none"/>`,
      front:`<rect x="52" y="84" width="16" height="22" fill="#263238" rx="2"/>`};
    case "balloon":return {back:`<path d="M10 40 Q-4 60 -6 90" stroke="#999" stroke-width="1.5" fill="none"/><ellipse cx="10" cy="26" rx="11" ry="14" fill="#64b5f6"/>
      <path d="M110 40 Q124 60 126 90" stroke="#999" stroke-width="1.5" fill="none"/><ellipse cx="110" cy="26" rx="11" ry="14" fill="#ffd54f"/>`,
      front:`<ellipse cx="34" cy="28" rx="9" ry="5" fill="#fff" opacity=".55" transform="rotate(-30 34 28)"/>`};
    case "comet":return {back:`<path d="M-6 -10 L56 8" stroke="#fff59d" stroke-width="8" stroke-linecap="round" opacity=".6"/>`,
      front:`<path d="M60 -6 l5 11 l12 1 l-9 8 l3 12 l-11 -6 l-11 6 l3 -12 l-9 -8 l12 -1z" fill="#ffeb3b" stroke="#f9a825" stroke-width="1.5"/>`};
    case "kusu":return {back:`<path d="M60 14 L60 -14" stroke="#c62828" stroke-width="3"/><circle cx="60" cy="-16" r="4" fill="#c62828"/>`,
      front:`<path d="M60 14 L60 106" stroke="#bf360c" stroke-width="2" stroke-dasharray="5 4" opacity=".7"/><path d="M60 106 l-6 14 M60 106 l0 15 M60 106 l6 14" stroke="#e53935" stroke-width="3"/>`};
    case "tea":return {back:[44,60,76].map((x,i)=>`<path d="M${x} ${12-i%2*4} q-9 -9 0 -17 t0 -17" stroke="#eceff1" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85"/>`).join(""),
      front:`<path d="M95 68 h24 l-3 24 q-9 5 -18 0z" fill="#689f38" stroke="#33691e" stroke-width="2"/><ellipse cx="107" cy="68" rx="12" ry="3.5" fill="#aed581"/><line x1="107" y1="62" x2="107" y2="70" stroke="#c5e1a5" stroke-width="2"/>`};
    case "sumo":return {back:`<ellipse cx="60" cy="14" rx="15" ry="7" fill="#222"/><path d="M58 10 Q56 -8 70 -14 Q76 -10 70 -4 Q64 0 66 10z" fill="#222"/><rect x="54" y="6" width="12" height="5" fill="#fff"/>`,
      front:`<path d="M6 64 Q60 82 114 64 L113 72 Q60 90 7 72z" fill="#5d4037" stroke="#3e2723" stroke-width="1.5"/><path d="M5 58 q-4 6 0 12 M115 58 q4 6 0 12" stroke="#c62828" stroke-width="4" fill="none" stroke-linecap="round"/>`};
    case "bee":return {back:`<ellipse cx="2" cy="30" rx="18" ry="11" fill="#e3f2fd" opacity=".9" stroke="#90caf9" stroke-width="2" transform="rotate(-25 2 30)"/><ellipse cx="118" cy="30" rx="18" ry="11" fill="#e3f2fd" opacity=".9" stroke="#90caf9" stroke-width="2" transform="rotate(25 118 30)"/>
      <path d="M48 16 Q42 -2 32 -10 M72 16 Q78 -2 88 -10" stroke="#222" stroke-width="3" fill="none"/><circle cx="32" cy="-10" r="4.5" fill="#222"/><circle cx="88" cy="-10" r="4.5" fill="#222"/>`,
      front:`<path d="M9 74 Q60 88 111 74" stroke="#222" stroke-width="6" fill="none"/><path d="M5 66 Q10 72 14 74 M115 66 Q110 72 106 74" stroke="#222" stroke-width="6" fill="none" stroke-linecap="round"/>`};
    case "samurai":return {back:`<path d="M60 16 L28 -18 L38 -20 L60 8 L82 -20 L92 -18z" fill="#ffd54f" stroke="#c49000" stroke-width="2"/>`,
      front:`<path d="M14 30 Q60 -12 106 30 Q60 18 14 30z" fill="#37474f" stroke="#212121" stroke-width="2"/><circle cx="60" cy="16" r="5" fill="#ffd54f" stroke="#c49000"/>
      <path d="M100 102 L122 36" stroke="#eceff1" stroke-width="4" stroke-linecap="round"/><path d="M97 110 L101 98" stroke="#3e2723" stroke-width="7"/><path d="M94 99 l12 3" stroke="#ffd54f" stroke-width="3"/>`};
    case "volcano":return {back:`<circle cx="54" cy="-6" r="8" fill="#9e9e9e" opacity=".7"/><circle cx="66" cy="-16" r="10" fill="#bdbdbd" opacity=".6"/><circle cx="56" cy="-22" r="6" fill="#bdbdbd" opacity=".5"/>`,
      front:`<path d="M38 22 L46 6 L74 6 L82 22 Q60 14 38 22z" fill="#3e2723"/><ellipse cx="60" cy="7" rx="13" ry="3.5" fill="#ff6f00"/>
      <path d="M48 10 q-4 10 -2 18 q4 -4 3 -18z M72 10 q5 12 2 20 q-4 -6 -2 -20z" fill="#ff9800"/><path d="M14 40 q4 10 0 18 q-4 -8 0 -18z M106 40 q4 10 0 18 q-4 -8 0 -18z" fill="#ff6f00" opacity=".85"/>`};
    case "tako":return {back:[14,34,86,106].map((x,i)=>`<path d="M${x} 92 q${i<2?-12:12} 10 ${i<2?-4:4} 22" stroke="${mid}" stroke-width="9" fill="none" stroke-linecap="round"/>`).join(""),
      front:`<rect x="16" y="19" width="88" height="9" rx="4" fill="#fff" stroke="#e0e0e0"/><path d="M102 22 l14 -10 l-1 14z M102 24 l15 4 l-9 8z" fill="#fff" stroke="#e0e0e0"/>`+[24,40,56,72,88].map(x=>`<circle cx="${x}" cy="100" r="2.5" fill="#ffccbc"/>`).join("")};
    case "himawari":return {back:Array.from({length:13},(_,i)=>-108+i*18).map(r=>`<ellipse cx="60" cy="0" rx="9" ry="16" fill="#ffca28" stroke="#f9a825" stroke-width="1.5" transform="rotate(${r} 60 56)"/>`).join(""),
      front:[[22,86],[30,94],[90,94],[98,86],[60,104]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2" fill="#6d4c41"/>`).join("")};
    case "pumpkin":return {back:`<path d="M56 16 Q54 0 62 -8 L69 -4 Q62 4 65 16z" fill="#558b2f"/><path d="M66 2 Q84 -10 94 2 Q80 8 66 2z" fill="#7cb342"/>`,
      front:`<path d="M28 22 Q12 60 28 102 M92 22 Q108 60 92 102" stroke="#bf360c" stroke-width="3" fill="none" opacity=".55"/><path d="M104 16 l6 -4 l2 4 l4 -4 l2 6 l-7 2 z" fill="#4a148c"/>`};
    case "penguin":return {back:`<ellipse cx="0" cy="62" rx="9" ry="24" fill="#263238" transform="rotate(25 0 62)"/><ellipse cx="120" cy="62" rx="9" ry="24" fill="#263238" transform="rotate(-25 120 62)"/>`,
      front:`<path d="M52 59 L68 59 L60 67z" fill="#ffb300" stroke="#e65100" stroke-width="1.2"/><ellipse cx="40" cy="108" rx="13" ry="5" fill="#ffb300"/><ellipse cx="80" cy="108" rx="13" ry="5" fill="#ffb300"/>`};
    case "tsuru":return {back:`<path d="M14 52 Q-14 26 -8 2 Q8 26 24 40z" fill="#fff" stroke="#b0bec5" stroke-width="2"/><path d="M-8 2 Q-6 12 0 18 L4 10z" fill="#222"/>
      <path d="M106 52 Q134 26 128 2 Q112 26 96 40z" fill="#fff" stroke="#b0bec5" stroke-width="2"/><path d="M128 2 Q126 12 120 18 L116 10z" fill="#222"/>`,
      front:`<ellipse cx="60" cy="18" rx="12" ry="6" fill="#e53935"/><path d="M42 6 L60 -2 L78 6 L60 11z" fill="#ef5350" stroke="#b71c1c" stroke-width="1"/><path d="M60 -2 L60 11 L78 6z" fill="#e53935"/><path d="M50 5 L38 -16 L42 -17 L56 3z" fill="#ef5350" stroke="#b71c1c" stroke-width="1"/><path d="M38 -16 L32 -12 L40 -13z" fill="#b71c1c"/><path d="M70 5 L84 -14 L80 -16 L64 3z" fill="#ef5350" stroke="#b71c1c" stroke-width="1"/>`};
    case "tenka":return {back:`<circle cx="60" cy="52" r="64" fill="none" stroke="#ffd54f" stroke-width="7" opacity=".9"/><circle cx="60" cy="52" r="70" fill="none" stroke="#fff59d" stroke-width="3" opacity=".7"/>`,
      front:accSVG("crown",d).front+accSVG("shine",d).front};
  }
  return {};
}
function darumaSVG(d){
  const u="dg"+(++svgUid),a=accSVG(d.acc,d);
  const grad=d.body==="rainbow"
    ?`<linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1">${["#ff5252","#ffab40","#ffeb3b","#69f0ae","#40c4ff","#536dfe","#e040fb"].map((c,i)=>`<stop offset="${i/6}" stop-color="${c}"/>`).join("")}</linearGradient>`
    :`<radialGradient id="${u}" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="${d.body[0]}"/><stop offset=".55" stop-color="${d.body[1]}"/><stop offset="1" stop-color="${d.body[2]}"/></radialGradient>`;
  return `<svg viewBox="-10 -24 140 134" width="100%" height="100%"><defs>${grad}</defs>${a.back||""}
 <g opacity="${d.acc==="ghost"?.82:1}"><ellipse cx="60" cy="60" rx="57" ry="47" fill="url(#${u})" stroke="rgba(0,0,0,.18)" stroke-width="1.5"/>
 <ellipse cx="60" cy="50" rx="37" ry="30" fill="#fff4e0"/></g>${a.under||""}
 <path d="M30 34 q10 -10 22 -2" stroke="#222" stroke-width="7" fill="none" stroke-linecap="round"/>
 <path d="M90 34 q-10 -10 -22 -2" stroke="#222" stroke-width="7" fill="none" stroke-linecap="round"/>
 <g class="f-nor"><circle cx="43" cy="47" r="8" fill="#fff" stroke="#222" stroke-width="2"/><circle cx="43" cy="47" r="4.5" fill="#222"/>
   <circle cx="77" cy="47" r="8" fill="#fff" stroke="#222" stroke-width="2"/><circle cx="77" cy="47" r="4.5" fill="#222"/>
   <path d="M50 66 q10 6 20 0" stroke="#333" stroke-width="3" fill="none" stroke-linecap="round"/></g>
 <g class="f-sur"><circle cx="43" cy="46" r="10" fill="#fff" stroke="#222" stroke-width="2"/><circle cx="43" cy="46" r="2.5" fill="#222"/>
   <circle cx="77" cy="46" r="10" fill="#fff" stroke="#222" stroke-width="2"/><circle cx="77" cy="46" r="2.5" fill="#222"/>
   <ellipse cx="60" cy="68" rx="6" ry="7" fill="#7a1010"/></g>
 <g class="f-joy"><path d="M35 49 q8 -10 16 0" stroke="#222" stroke-width="4" fill="none" stroke-linecap="round"/>
   <path d="M69 49 q8 -10 16 0" stroke="#222" stroke-width="4" fill="none" stroke-linecap="round"/>
   <path d="M48 62 q12 14 24 0 z" fill="#7a1010"/><circle cx="34" cy="60" r="5" fill="#ff8a80" opacity=".7"/><circle cx="86" cy="60" r="5" fill="#ff8a80" opacity=".7"/></g>
 <path d="M44 58 q-8 6 -14 2 M76 58 q8 6 14 2" stroke="#555" stroke-width="2.5" fill="none" stroke-linecap="round"/>
 <text x="60" y="99" text-anchor="middle" font-size="17" font-weight="900" fill="${d.mc}" font-family="serif">${d.mark}</text>
 ${a.front||""}</svg>`;
}

/* ===== ことのはの装備としてのだるま（2026-12-13 教員の指示） =====
   ・だるまごとに、上がるステータスと量が少しずつちがう（DARUMA_EQUIP、名前で引く）。合計はどれも 14〜24 くらい。
   ・天下一だるま（いちばん最後に来る）だけは、全部が +6。
   ・お土産（最大 +54）と同時につけても、称号のボーナス（中央値 約260）より小さい
   ・（なかよしLvの案は、これまでの記録がないので取りやめた） */
const DARUMA_UNLOCK_STEP=50;                 // だるま落としの UNLOCK_STEP と同じ（50問ごとに1体）
const DARUMA_EQUIP={
  "赤だるま":{hp:14},            "若葉だるま":{hp:12,luck:4},     "力士だるま":{hp:18,atk:4},    "パンダだるま":{hp:16},
  "鶴だるま":{hp:15,luck:5},     "茶だるま":{hp:12,def:4},        "ひまわりだるま":{hp:14,luck:4},
  "侍だるま":{atk:18},           "雷神だるま":{atk:16,spd:4},     "火山だるま":{atk:20},         "恐竜だるま":{atk:16,hp:4},
  "青鬼だるま":{atk:14,def:4},   "天狗だるま":{atk:12,spd:8},     "ハチだるま":{atk:12,spd:6},   "花火だるま":{atk:14,luck:4},
  "ロボだるま":{def:20},         "氷だるま":{def:16},             "墨だるま":{def:12,atk:4},     "タコだるま":{def:14,hp:4},
  "雪だるま":{def:12,hp:6},
  "忍者だるま":{spd:18},         "風船だるま":{spd:12,luck:4},    "流れ星だるま":{spd:14,luck:6},"ロケットだるま":{spd:20},
  "水だるま":{spd:12,def:4},     "ねこだるま":{spd:14,luck:4},    "宇宙だるま":{spd:16,def:4},   "音楽だるま":{spd:12,luck:6},
  "ペンギンだるま":{spd:12,def:6},
  "黄金だるま":{luck:20},        "福の神だるま":{luck:18,hp:4},   "桜だるま":{luck:12,hp:4},     "くす玉だるま":{luck:14,atk:4},
  "虹だるま":{luck:16,spd:4},    "月見だるま":{luck:12,spd:6},    "おばけだるま":{luck:12,spd:4},"かぼちゃだるま":{luck:12,def:4},
  "すしだるま":{luck:12,hp:6},   "金魚だるま":{luck:14,spd:4},
  "天下一だるま":{hp:6,atk:6,def:6,spd:6,luck:6},
};
function darumaEquipBonus(d){return Object.assign({},DARUMA_EQUIP[d.name]||{hp:10});}
const DARUMA_STAT_LABEL={hp:"❤️HP",atk:"⚔️攻撃力",def:"🛡️防御力",spd:"💨素早さ",luck:"🍀運"};
function darumaBonusText(d){const b=darumaEquipBonus(d);const ks=["hp","atk","def","spd","luck"].filter(k=>b[k]).sort((x,y)=>b[y]-b[x]);
 if(ks.length===5&&ks.every(k=>b[k]===b.hp))return "🌟ぜんぶ +"+b.hp;return ks.map(k=>DARUMA_STAT_LABEL[k]+" +"+b[k]).join("　");}
