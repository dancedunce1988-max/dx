/* 天狗の弟子：むずかしい言葉に読み仮名（ふりがな）をつける（2026-12-28、教員の指示「序詞など、中学生にむずかしい漢字には、すべて読み仮名を」）
   画面に出た文字の中から、下の言葉を見つけて <ruby> にする。物語の文は typeText の中で、ほかの画面は MutationObserver で。
   漢文の巻物・縦書きの漢文・短冊の歌の本文には、つけない（返り点や送り仮名とまざらないように）。言葉を足すときは、ここに書く */
const RUBY_DICT={
  /* 文法・表現の用語 */
  '季語':'きご','傍線部':'ぼうせんぶ','傍線':'ぼうせん','枕詞':'まくらことば','序詞':'じょことば','掛詞':'かけことば','縁語':'えんご',
  '句切れ':'くぎれ','切れ字':'きれじ','体言止め':'たいげんどめ','体言':'たいげん','対句':'ついく','倒置':'とうち','詠嘆':'えいたん','推量':'すいりょう',
  '未然形':'みぜんけい','連用形':'れんようけい','終止形':'しゅうしけい','連体形':'れんたいけい','已然形':'いぜんけい','命令形':'めいれいけい',
  '係り結び':'かかりむすび','助動詞':'じょどうし','歴史的仮名遣い':'れきしてきかなづかい','余情':'よじょう','余韻':'よいん',
  '押韻':'おういん','五言絶句':'ごごんぜっく','七言絶句':'しちごんぜっく','五言律詩':'ごごんりっし','七言律詩':'しちごんりっし','絶句':'ぜっく','律詩':'りっし',
  '五言':'ごごん','七言':'しちごん','起承転結':'きしょうてんけつ','偶数句':'ぐうすうく','句読点':'くとうてん',
  '訓読文':'くんどくぶん','訓読':'くんどく','白文':'はくぶん','書き下し文':'かきくだしぶん','書き下し':'かきくだし','置き字':'おきじ','返り点':'かえりてん','送り仮名':'おくりがな',
  '尊敬語':'そんけいご','謙譲語':'けんじょうご','丁寧語':'ていねいご','敬称':'けいしょう',
  '勅撰和歌集':'ちょくせんわかしゅう','三大和歌集':'さんだいわかしゅう','勅撰':'ちょくせん','技巧的':'ぎこうてき','素朴':'そぼく','防人':'さきもり',
  '故事成語':'こじせいご','言霊':'ことだま','稜線':'りょうせん','五月雨':'さみだれ',
  /* 物語に出る、むずかしい漢字 */
  '常世山':'とこよやま','常世':'とこよ','颯':'はやて','玄道':'げんどう','千代丸':'ちよまる','時貞':'ときさだ',
  '護符':'ごふ','山伏':'やまぶし','祠':'ほこら','帝':'みかど','翁':'おきな','仇':'あだ','薪割り':'まきわり','薪':'まき','庵':'いおり','灯籠':'とうろう',
  '暁':'あかつき','今宵':'こよい','宵':'よい','苔':'こけ','罠':'わな','椀':'わん','紐':'ひも','嘆':'なげ','握り飯':'にぎりめし',
  /* 故事成語 */
  '矛盾':'むじゅん','蛇足':'だそく','五十歩百歩':'ごじっぽひゃっぽ','推敲':'すいこう','守株':'しゅしゅ','漁夫の利':'ぎょふのり','四面楚歌':'しめんそか',
  '杞憂':'きゆう','塞翁が馬':'さいおうがうま','虎穴':'こけつ','虎子':'こじ','温故知新':'おんこちしん','良薬':'りょうやく',
  /* 作品・人・場所 */
  '新古今和歌集':'しんこきんわかしゅう','古今和歌集':'こきんわかしゅう','拾遺和歌集':'しゅういわかしゅう','万葉集':'まんようしゅう','仮名序':'かなじょ',
  '竹取物語':'たけとりものがたり','伊勢物語':'いせものがたり','宇治拾遺物語':'うじしゅういものがたり','平家物語':'へいけものがたり','枕草子':'まくらのそうし','徒然草':'つれづれぐさ','方丈記':'ほうじょうき','おくのほそ道':'',
  '清少納言':'せいしょうなごん','兼好法師':'けんこうほうし','鴨長明':'かものちょうめい','紀貫之':'きのつらゆき','紀友則':'きのとものり',
  '在原業平':'ありわらのなりひら','在原行平':'ありわらのゆきひら','小野小町':'おののこまち','持統天皇':'じとうてんのう','柿本人麻呂':'かきのもとのひとまろ',
  '大伴家持':'おおとものやかもち','山上憶良':'やまのうえのおくら','藤原定家':'ふじわらのていか','西行':'さいぎょう',
  '松尾芭蕉':'まつおばしょう','芭蕉':'ばしょう','与謝蕪村':'よさぶそん','蕪村':'ぶそん','小林一茶':'こばやしいっさ','一茶':'いっさ','正岡子規':'まさおかしき','服部嵐雪':'はっとりらんせつ',
  '孟浩然':'もうこうねん','李白':'りはく','杜甫':'とほ','孔子':'こうし','孟子':'もうし','韓非子':'かんぴし','戦国策':'せんごくさく','賈島':'かとう','陶淵明':'とうえんめい','朱熹':'しゅき',
  '後漢書':'ごかんじょ','漢書':'かんじょ','史記':'しき','淮南子':'えなんじ','孔子家語':'こうしけご','項羽':'こうう','班超':'はんちょう','論語':'ろんご',
  '黄鶴楼':'こうかくろう','広陵':'こうりょう','揚州':'ようしゅう','長江':'ちょうこう','春暁':'しゅんぎょう','春望':'しゅんぼう','静夜思':'せいやし','偶成':'ぐうせい',
  '仁和寺':'にんなじ','石清水':'いわしみず','極楽寺':'ごくらくじ','香具山':'かぐやま','竜田川':'たつたがわ','最上川':'もがみがわ','平泉':'ひらいずみ','因幡':'いなば','苫屋':'とまや'
};
(function(){
  const keys=Object.keys(RUBY_DICT).filter(k=>RUBY_DICT[k]).sort((a,b)=>b.length-a.length);
  const RE=new RegExp(keys.map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g');
  const SKIP='ruby,rt,rp,script,style,textarea,input,svg,.kt,.kbPaper,.kbScroll,.kbCol,.bnVW,.bnV,.utTz,.utHang,.ksPaper,.ksCol,.noRuby,#name,.hbName,.hn';
  function rubyNode(root,skipSel){
    const tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>{ const v=n.nodeValue; if(!v||v.length<2) return NodeFilter.FILTER_REJECT; RE.lastIndex=0; if(!RE.test(v)) return NodeFilter.FILTER_REJECT;
      const p=n.parentElement; if(!p) return NodeFilter.FILTER_REJECT; if(p.closest(SKIP+(skipSel?','+skipSel:''))) return NodeFilter.FILTER_REJECT; return NodeFilter.FILTER_ACCEPT; }});
    const list=[]; while(tw.nextNode()) list.push(tw.currentNode);
    list.forEach(n=>{ const v=n.nodeValue, f=document.createDocumentFragment(); let last=0; RE.lastIndex=0; let m;
      while((m=RE.exec(v))){ const rd=RUBY_DICT[m[0]], af=v.slice(m.index+m[0].length); if(/^[（(]/.test(af) && af.slice(1).startsWith(rd)) continue; if(m.index>last) f.appendChild(document.createTextNode(v.slice(last,m.index))); const r=document.createElement('ruby'); r.textContent=m[0]; const rt=document.createElement('rt'); rt.textContent=rd; r.appendChild(rt); f.appendChild(r); last=m.index+m[0].length; }
      if(last<v.length) f.appendChild(document.createTextNode(v.slice(last))); n.parentNode.replaceChild(f,n); });
  }
  window.rubyNode=rubyNode;
  const st=document.createElement('style'); st.textContent='ruby rt{font-size:.5em;font-weight:normal;letter-spacing:0;opacity:.85}';
  document.head.appendChild(st);
  let q=new Set(), sched=false;
  const mo=new MutationObserver(ms=>{ ms.forEach(m=>{ if(m.type==='characterData') q.add(m.target.parentElement); else m.addedNodes.forEach(n=>q.add(n.nodeType===3?n.parentElement:n)); });
    if(!sched){ sched=true; requestAnimationFrame(()=>{ sched=false; const L=[...q]; q.clear(); L.forEach(n=>{ if(n&&n.isConnected&&!(n.closest&&n.closest('#text'))) rubyNode(n,'#text'); }); }); } });
  const start=()=>{ rubyNode(document.body,'#text'); mo.observe(document.body,{childList:true,subtree:true,characterData:true}); };
  if(document.body) start(); else addEventListener('DOMContentLoaded',start);
})();
