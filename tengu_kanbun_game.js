/* 天狗の弟子：新しい修行「返り点わたり」（kaeri）と「歌の短冊」（uta）（2026-12-28〜、教員の指示）
   「中学校三年間の古文の学びを網羅する」「ゲーム性を損なわず、直感的に学べること。楽しくなければだめ。ギミックとデザインにもこだわる」
   ・返り点わたり … 縦書きの漢文の字を、読む順にタップ。言霊（光の玉）が字から字へ跳び、返るところでは朱の矢印が描かれる。
                    書き下し文が、となりに一字ずつ書きあがっていく。読めたら意味を選ぶ。中2は最後に「韻をたたけ」（漢詩の押韻）。
   ・歌の短冊   … 竹にさげた短冊の歌。句切れを「斬る」、季語・切れ字・枕詞・掛詞に朱の丸。季語は季節の扇を選ぶと、その季節が舞う。
   データは tengu_kanbun_data.js。本体（tengu_deshi.html）の関数（$・G・gHead・gResult・gameAns・later・shuffle・spr・esc・freshFirst・markSeen・numberize）を使う */

(function(){
const css=`
#kbField{position:relative;width:min(760px,96vw);min-height:100%;flex-shrink:0;display:flex;flex-direction:column;align-items:center;gap:6px;padding-bottom:8px}
.kbTop{display:flex;align-items:center;gap:8px;width:100%;max-width:640px;min-height:64px}
.kbTop img{width:58px;height:58px;object-fit:contain;flex:none;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
.kbSay{flex:1;background:#f6ecd4;color:#2a1c10;border-radius:12px;padding:8px 12px;font-size:14.5px;line-height:1.55;position:relative;box-shadow:0 2px 0 #b89a64}
.kbSay::before{content:"";position:absolute;left:-8px;top:50%;margin-top:-7px;border:7px solid transparent;border-right-color:#f6ecd4;border-left:0}
.kbSay b{color:#b3261e}
.kbSay.bad{animation:kbNo .35s}
.kbSay small{display:block;font-size:12px;color:#6b5236}
.kbMain{display:flex;flex-direction:row-reverse;align-items:flex-start;justify-content:center;gap:14px;min-height:0;width:100%;margin-top:4px}
.kbScroll{position:relative;display:flex;flex-direction:column;align-items:center}
.kbRod{width:calc(100% + 18px);height:12px;border-radius:6px;background:linear-gradient(#6b3f1e,#2e1a0b);box-shadow:0 2px 3px rgba(0,0,0,.5)}
.kbPaper{position:relative;display:flex;flex-direction:row-reverse;gap:6px;padding:14px 26px 14px 30px;background:
  radial-gradient(circle at 20% 30%,rgba(160,120,60,.10),transparent 40%),radial-gradient(circle at 80% 70%,rgba(160,120,60,.12),transparent 45%),
  repeating-linear-gradient(90deg,rgba(120,90,50,.05) 0 2px,transparent 2px 7px),linear-gradient(#f8f0dc,#efe1c0);
  box-shadow:inset 0 0 18px rgba(120,80,30,.35)}
.kbCol{display:flex;flex-direction:column;align-items:center}
.kt{position:relative;width:var(--s,56px);height:var(--s,56px);display:flex;align-items:center;justify-content:center;cursor:pointer;border-radius:8px;transition:background .2s,opacity .4s,transform .15s;-webkit-tap-highlight-color:transparent}
.kt b{font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho",serif;font-weight:600;font-size:calc(var(--s,56px)*.64);color:#1c140c;line-height:1}
.kt:hover{background:rgba(201,164,106,.25)}
.kt:active{transform:scale(.94)}
.kt .km{position:absolute;left:calc(var(--s,56px)*-.02);bottom:calc(var(--s,56px)*-.06);font-style:normal;font-size:calc(var(--s,56px)*.26);color:#c0392b;font-weight:bold;font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho",serif}
.kt .ko{position:absolute;right:calc(var(--s,56px)*-.2);top:46%;writing-mode:vertical-rl;font-style:normal;font-size:calc(var(--s,56px)*.21);color:#3d2a16;line-height:1;letter-spacing:-.05em}
.kt .kn{position:absolute;right:calc(var(--s,56px)*-.06);top:calc(var(--s,56px)*-.06);width:calc(var(--s,56px)*.34);height:calc(var(--s,56px)*.34);border-radius:50%;background:#c0392b;color:#fff;font-size:calc(var(--s,56px)*.2);font-weight:bold;display:none;align-items:center;justify-content:center;text-decoration:none;box-shadow:0 0 0 2px #f8f0dc}
.kt.rd .kn{display:flex;animation:kbStamp .3s ease-out}
.kt.rd b{color:#7a1f14}
.kt.pu{height:calc(var(--s,56px)*.5);cursor:default;pointer-events:none}
.kt.pu b{font-size:calc(var(--s,56px)*.4);transform:translate(28%,-28%)}
.kt.oki.gone b{opacity:.25}
.kt.oki.gone::after{content:"置き字";position:absolute;left:calc(var(--s,56px)*-.38);top:50%;transform:translateY(-50%);writing-mode:vertical-rl;font-size:11px;font-weight:bold;color:#a0702a;letter-spacing:.15em;background:rgba(248,240,220,.9);border-radius:4px;padding:2px 0}
.kt.bad{animation:kbShake .4s}
.kt.bad::before{content:"";position:absolute;inset:8%;border-radius:50%;background:radial-gradient(circle,rgba(20,10,5,.55),rgba(20,10,5,.15) 55%,transparent 70%);animation:kbBlot .8s ease-out forwards;pointer-events:none}
.kt.glow{animation:kbGlow 1s ease-in-out infinite alternate}
#kbSvg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
#kbSvg path{fill:none;stroke:#c0392b;stroke-width:2.6;stroke-linecap:round;stroke-dasharray:var(--len);stroke-dashoffset:var(--len);animation:kbDraw .45s ease-out forwards;filter:drop-shadow(0 0 2px rgba(192,57,43,.5))}
#kbSvg path.old{opacity:.35}
.kbOrb{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fffbe6,#ffd56b 45%,#ff9a2e 80%);box-shadow:0 0 12px 4px rgba(255,200,90,.75),0 0 30px 8px rgba(255,160,60,.35);transition:left .32s cubic-bezier(.3,1.4,.5,1),top .32s cubic-bezier(.3,1.4,.5,1);pointer-events:none;z-index:3}
.kbOrb.ret{animation:kbHop .32s ease-out}
.kbSide{display:flex;flex-direction:row-reverse;align-items:flex-start;gap:8px;min-width:0;align-self:stretch;padding-top:6px}
.kbSrc{writing-mode:vertical-rl;font-size:12px;color:#c9b48a;letter-spacing:.1em}
.kbKd{writing-mode:vertical-rl;min-height:0;max-height:100%;font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho",serif;font-size:clamp(18px,2.6vh,23px);color:#ffe9b0;letter-spacing:.06em;line-height:1.5;text-shadow:0 0 8px rgba(255,200,120,.35);border-right:1px dashed rgba(255,233,176,.35);padding-right:6px}
.kbKd span{animation:kbInk .5s ease-out both}
.kbKd .lbl{font-size:11px;color:#bba;letter-spacing:.2em;text-shadow:none;margin-left:4px}
.kbBot{width:min(640px,94vw);min-height:0}
.kbBot .choices{margin-top:6px}
.kbFude{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%) rotate(-8deg);font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho",serif;font-size:54px;font-weight:bold;color:#c0392b;border:5px solid #c0392b;border-radius:12px;padding:2px 14px;background:rgba(248,240,220,.85);animation:kbHanko .5s cubic-bezier(.2,1.6,.4,1) both,kbHankoOut .5s 1.1s ease-in forwards;pointer-events:none;z-index:5;letter-spacing:.1em}
.kbFude.v{writing-mode:vertical-rl;font-size:30px;padding:8px 2px;border-width:3px;border-radius:8px;letter-spacing:.1em;line-height:1.1}
.kbStreak{display:inline-block;margin-left:8px;padding:0 8px;border-radius:999px;background:linear-gradient(90deg,#ff7a2e,#ffd56b);color:#3a1a00;font-weight:bold;font-size:13px}
/* 韻をたたけ */
.ksBox{width:min(680px,96vw);display:flex;flex-direction:column;align-items:center;gap:8px}
.ksPaper{position:relative;display:flex;flex-direction:row-reverse;gap:clamp(8px,2vw,18px);padding:16px 22px 30px;border-radius:6px;background:linear-gradient(#f8f0dc,#efe1c0);box-shadow:inset 0 0 18px rgba(120,80,30,.35),0 6px 18px rgba(0,0,0,.5)}
.ksTitle{writing-mode:vertical-rl;font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho",serif;font-size:14px;color:#6b4a26;padding-left:6px;border-left:1px solid rgba(107,74,38,.3);letter-spacing:.08em;max-height:100%}
.ksTitle small{font-size:12px;color:#8a6a3a;margin-top:10px}
.ksCol{display:flex;flex-direction:column}
.kc{position:relative;width:var(--s,40px);height:var(--s,40px);display:flex;align-items:center;justify-content:center;font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho",serif;font-weight:600;font-size:calc(var(--s,40px)*.7);color:#1c140c;cursor:pointer;border-radius:50%;transition:background .2s}
.kc:hover{background:rgba(201,164,106,.25)}
.kc.bell{color:#fff;background:radial-gradient(circle,#ffd56b,#d4892a);box-shadow:0 0 14px rgba(255,190,80,.9);animation:kbStamp .35s}
.kc.bell::after{content:"";position:absolute;inset:-4px;border-radius:50%;border:2px solid #ffd56b;animation:ksRing 1.2s ease-out forwards}
.kc .on{position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:3px;font-size:11px;font-weight:bold;color:#7a4a10;white-space:nowrap;font-family:sans-serif;letter-spacing:0}
.kc .on em{font-style:normal;color:#c0392b}
.kc.no{color:#999}
.kc.no .on{color:#888}
.kc.bad{animation:kbShake .4s}
@keyframes kbShake{0%,100%{transform:none}25%{transform:translateX(-5px) rotate(-4deg)}75%{transform:translateX(5px) rotate(4deg)}}
@keyframes kbBlot{0%{transform:scale(.2);opacity:0}30%{opacity:1}100%{transform:scale(1.2);opacity:0}}
@keyframes kbGlow{from{box-shadow:0 0 0 0 rgba(255,200,90,0);background:rgba(255,213,107,.15)}to{box-shadow:0 0 14px 3px rgba(255,200,90,.85);background:rgba(255,213,107,.45)}}
@keyframes kbDraw{to{stroke-dashoffset:0}}
@keyframes kbStamp{0%{transform:scale(1.8);opacity:0}100%{transform:scale(1);opacity:1}}
@keyframes kbHop{0%{transform:scale(1)}50%{transform:scale(1.7)}100%{transform:scale(1)}}
@keyframes kbInk{from{opacity:0;filter:blur(3px)}to{opacity:1;filter:none}}
@keyframes kbHankoOut{to{opacity:0;visibility:hidden}}
@keyframes kbHanko{0%{transform:translate(-50%,-50%) rotate(-8deg) scale(2.4);opacity:0}100%{transform:translate(-50%,-50%) rotate(-8deg) scale(1);opacity:1}}
@keyframes kbNo{0%,100%{transform:none}30%{transform:translateX(-4px)}60%{transform:translateX(4px)}}
@keyframes ksRing{to{inset:-26px;opacity:0}}

/* 歌の短冊 */
#utField{position:relative;width:min(760px,96vw);height:100%;display:flex;flex-direction:column;align-items:center;gap:6px;padding-bottom:8px}
.utStage{position:relative;flex:1;min-height:0;width:100%;display:flex;align-items:flex-start;justify-content:center;overflow:hidden;border-radius:12px;
  background:radial-gradient(ellipse at 50% 0,rgba(255,240,200,.12),transparent 60%),linear-gradient(#1b2236,#11151f)}
.utStage.s春{background:radial-gradient(ellipse at 50% 0,rgba(255,190,210,.28),transparent 65%),linear-gradient(#2a2036,#15131f)}
.utStage.s夏{background:radial-gradient(ellipse at 50% 0,rgba(140,230,170,.22),transparent 65%),linear-gradient(#10261f,#0b1512)}
.utStage.s秋{background:radial-gradient(ellipse at 50% 0,rgba(255,150,70,.28),transparent 65%),linear-gradient(#2a1a10,#150d08)}
.utStage.s冬{background:radial-gradient(ellipse at 50% 0,rgba(200,220,255,.28),transparent 65%),linear-gradient(#18202e,#0d1118)}
.utStage{transition:background .8s}
.utBamboo{position:absolute;left:0;right:0;top:10px;height:12px;border-radius:6px;background:linear-gradient(#7fae5a,#3f6a2a);box-shadow:0 2px 4px rgba(0,0,0,.5)}
.utBamboo::before,.utBamboo::after{content:"";position:absolute;top:-1px;width:3px;height:14px;background:#2e4f1f}
.utBamboo::before{left:24%}.utBamboo::after{left:71%}
.utHang{position:relative;margin-top:16px;display:flex;flex-direction:column;align-items:center;transform-origin:50% 0;animation:utSway 4.5s ease-in-out infinite alternate}
.utHang .str{width:2px;height:16px;background:#d9c9a0}
.utTz{position:relative;writing-mode:vertical-rl;padding:18px 16px 18px 12px;border-radius:3px;
  background:radial-gradient(circle at 30% 20%,rgba(212,175,55,.35) 0 1.5px,transparent 2px) 0 0/22px 26px,radial-gradient(circle at 70% 60%,rgba(212,175,55,.3) 0 1px,transparent 1.5px) 0 0/17px 19px,linear-gradient(#fbf4e2,#f1e4c4);
  border:1px solid #cdb27a;box-shadow:0 8px 22px rgba(0,0,0,.55),inset 0 0 0 3px rgba(255,255,255,.4);
  font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho",serif;font-size:clamp(19px,2.9vh,26px);color:#1c140c;line-height:1.9;letter-spacing:.1em}
.utSrc{margin-top:8px;font-size:12px;color:#e8d9b0;letter-spacing:.08em;background:rgba(0,0,0,.35);padding:2px 10px;border-radius:999px}
.uc{position:relative;display:inline-block;cursor:pointer;border-radius:6px;transition:background .2s,color .3s;-webkit-tap-highlight-color:transparent}
.uc:hover{background:rgba(201,164,106,.3)}
.utRingO{position:absolute;z-index:3;box-sizing:border-box;border:3px solid #c0392b;border-radius:50%;animation:utRing .45s ease-out both;pointer-events:none}
.utRingO.hint{border-color:#d4a017;border-style:dashed}
.uc.bad{animation:kbShake .4s;color:#8a2b20}
.uc.lit{color:#b3261e}
.uc.tgt{text-decoration:underline;text-decoration-color:#c0392b;text-underline-offset:.3em;text-decoration-thickness:2px}
.uSeam{display:inline-block;inline-size:1.15em;block-size:1.5em;position:relative;cursor:pointer;vertical-align:middle;-webkit-tap-highlight-color:transparent}
.uSeam::before{content:"";position:absolute;left:12%;right:12%;top:50%;border-top:1.5px dotted rgba(120,80,30,.45)}
.uSeam:hover::before{border-top:2px dashed #c0392b}
.uSeam.cut{inline-size:1.9em}
.uSeam.cut::before{border:0;top:50%;height:3px;left:-30%;right:-30%;margin-top:-1px;background:linear-gradient(90deg,transparent,#fff,#fff,transparent);box-shadow:0 0 10px #fff,0 0 22px #9cf;animation:utSlash .35s ease-out both}
.uSeam.cut::after{content:"斬";position:absolute;left:100%;top:50%;transform:translateY(-50%);writing-mode:horizontal-tb;font-size:.5em;color:#c0392b;font-weight:bold}
.uSeam.bad{animation:kbShake .4s}
.uSeam.bad::before{border-top:2px solid #555}
.uSeam.hint::before{border-top:2px dashed #d4a017}
.uBr{display:block;inline-size:100%;block-size:0}
.utDbl{position:absolute;z-index:4;writing-mode:horizontal-tb;display:flex;flex-direction:column;gap:4px;pointer-events:none;animation:utPop .4s cubic-bezier(.2,1.5,.4,1) both}
.utDbl span{background:#c0392b;color:#fff;font-size:12.5px;font-weight:bold;padding:2px 8px;border-radius:10px;max-width:7.5em;line-height:1.35;box-shadow:0 2px 6px rgba(0,0,0,.4);font-family:sans-serif}
.utDbl span+span{background:#2a6bb3}
.utArrowTag{position:absolute;z-index:4;writing-mode:horizontal-tb;background:#fff7e0;color:#b3261e;border:2px solid #c0392b;border-radius:8px;font-size:13px;font-weight:bold;padding:2px 8px;white-space:nowrap;animation:utPop .4s cubic-bezier(.2,1.5,.4,1) both;pointer-events:none;font-family:sans-serif}
.utRip{position:absolute;z-index:3;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;border:2px solid #c0392b;animation:utRip 1.3s ease-out forwards;pointer-events:none}
.utP{position:absolute;top:-30px;z-index:2;pointer-events:none;font-size:22px;animation:utFall linear forwards}
.utNone{display:block;margin:8px auto 0}
.utFans{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:6px}
.utFans button{padding:10px 4px 8px;font-size:17px;font-weight:bold;border-radius:40px 40px 10px 10px;border:2px solid rgba(255,255,255,.25);color:#fff;cursor:pointer;font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho",serif}
.utFans button i{display:block;font-style:normal;font-size:22px}
.utFans .f春{background:linear-gradient(#e78fb0,#a8466e)}.utFans .f夏{background:linear-gradient(#4fb07a,#22663f)}.utFans .f秋{background:linear-gradient(#e0822e,#94420f)}.utFans .f冬{background:linear-gradient(#8fb2e0,#3d5f94)}
.utFans button.right{outline:3px solid #7fe29a}.utFans button.wrong{opacity:.5;outline:3px solid #ff8a7a}
@keyframes utSway{from{transform:rotate(-1.4deg)}to{transform:rotate(1.4deg)}}
@keyframes utRing{from{transform:scale(1.6);opacity:0}to{transform:none;opacity:1}} /* 傾けずに、字にぴったり（2026-12-29 教員の指示） */
@keyframes utSlash{from{transform:scaleX(0) rotate(-12deg);opacity:1}to{transform:scaleX(1) rotate(-12deg);opacity:1}}
@keyframes utPop{from{transform:scale(.3);opacity:0}to{transform:none;opacity:1}}
@keyframes utRip{to{width:150px;height:150px;margin:-75px 0 0 -75px;opacity:0}}
@keyframes utFall{to{transform:translate(var(--dx,40px),110vh) rotate(var(--r,360deg))}}
@media (max-width:560px){.kbPaper{padding:12px 18px 12px 22px}.kbSay{font-size:13.5px}.utFans button{font-size:15px}}
.sc-kaeri .gcArt{background:radial-gradient(circle at 70% 40%,rgba(255,200,90,.7),transparent 25%),linear-gradient(90deg,#c9a46a,#f3e3bc 20% 80%,#c9a46a)}
.sc-uta .gcArt{background:linear-gradient(#2a2036,#4a2a3e)}
`;
const st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
})();

/* ===================== 返り点わたり ===================== */
const KB_KATA=s=>s.replace(/[\u3041-\u3096]/g,c=>String.fromCharCode(c.charCodeAt(0)+0x60));
function kbParse(t){ return t.trim().split(/\s+/).map(s=>{ if(s==='、'||s==='。') return {c:s,p:1,k:''};
  const m=/^(.)(?:\[([^\]]+)\])?(.*)$/u.exec(s); const y=m[3]; const o={c:m[1],k:m[2]||''};
  if(y==='#'){ o.oki=1; o.y=''; } else if(y.startsWith('=')){ o.y=y.slice(1); o.kana=1; } else o.y=y||m[1];
  o.ok=(!o.oki&&!o.kana&&o.y.startsWith(o.c))?KB_KATA(o.y.slice(1).replace(/[、。]/g,'')):'';
  return o; }); }
/* 読む順：返り点のない字は上から順に。レ点の字は、すぐ下の字を読んだあとに。一点の字を読んだら二点・三点へ返る */
function kbOrder(T){ const out=[], done=new Set();
  const isRe=t=>t&&t.k.includes('レ'), isRet=t=>t&&/[二三四中下]/.test(t.k);
  function read(i){ out.push(i); done.add(i);
    let j=i-1; while(j>=0&&T[j].p) j--;
    if(j>=0&&isRe(T[j])&&!done.has(j)) read(j);
    const k=T[i].k, chain=k.includes('一')?['二','三','四']:k.includes('上')?['中','下']:[];
    for(const mk of chain){ let f=-1; for(let q=i-1;q>=0;q--) if(!done.has(q)&&T[q].k.includes(mk)){ f=q; break; } if(f<0) break; read(f); } }
  T.forEach((t,i)=>{ if(t.p||t.oki||isRe(t)||isRet(t)||done.has(i)) return; read(i); });
  return out; }
function kbPool(it){ const lv=it.g.lv||1; return KAERI_Q.filter(q=>q.lv===lv); }
function kbSay(html,bad){ const s=$('kbSay'); if(!s) return; s.innerHTML=html; s.classList.remove('bad'); if(bad){ void s.offsetWidth; s.classList.add('bad'); } }
function gKaeri(it){
  const key=q=>'kaeri:'+q.t, N=Math.min(it.g.n||5, kbPool(it).length), qs=freshFirst(kbPool(it),key).slice(0,N); qs.forEach(q=>markSeen(key(q)));
  /* やさしい文から順に（返り点の数と字数で）。はじめの一文で「できた」と思えるように */
  const hard=q=>{ const T=kbParse(q.t); return T.filter(t=>t.k).length*2+T.filter(t=>t.oki).length+T.filter(t=>!t.p).length/3; }; qs.sort((a,b)=>hard(a)-hard(b));
  const B=$('gBody'); G.score=0; G.q=0; G.fude=0; G.imi=0; G.streak=0; G.inn=null;
  /* 一文ごとに「読む順をたたく」か「意味を選ぶ」のどちらか一つ（2026-12-29〜、教員の指示「毎回両方はつらい」）。
     ランダムだが、半分ずつになるように並べる。G.rd＝読む順の点（一筆＝1、つまずき＝0.5） */
  const modes=shuffle(qs.map((q,k)=>k%2?'imi':'order')); G.nOrd=modes.filter(m=>m==='order').length; G.nImi=N-G.nOrd; G.rd=0;
  const firstTime=!(SV.howSeen&&SV.howSeen['kaeri:tut']);
  const head=()=>gHead(it.title,'一文 '+Math.min(G.q+1,N)+' / '+N+(G.streak>=2?'<span class="kbStreak">一筆 '+G.streak+'連</span>':''));
  function sentence(){
    if(G.q>=N){ if((it.g.lv||1)===2&&typeof KANSHI!=='undefined') return inn(); return finish(); }
    const q=qs[G.q], imiOnly=modes[G.q]==='imi'; head();
    kbBoard(q,{ head, assist:G.assist||G.hint, autoGlow:G.hint&&!G.free&&!imiOnly, imiOnly, meaning:imiOnly,
      afterRead: imiOnly?null:'意味：'+esc(q.m),
      say0: imiOnly ? null : firstTime&&!G.firstOrd ? '縦に読むのじゃ。<b>読む順に</b>字をたたけ。返り点のない字は、上から順。<small>レ点＝下の一字を読んでから返る　一・二点＝「一」まで読んでから「二」へ返る</small>' : null,
      onRead:(perfect)=>{ G.firstOrd=1; gameAns(perfect); G.rd+=perfect?1:.5; if(perfect){ G.fude++; G.streak++; } else G.streak=0; head(); },
      onMiss:()=>{ G.streak=0; head(); },
      onImi:(ok)=>{ gameAns(ok); if(ok) G.imi++; },
      nextLabel:()=>G.q+1>=N?'しめくくり':'次の文へ', onNext:()=>{ G.q++; sentence(); } });
  }
  /* 中2の大詰め：韻をたたけ */
  function inn(){
    const key2=p=>'kanshi:'+p.t, poem=freshFirst(KANSHI,key2)[0]; markSeen(key2(poem)); const need=poem.r.length; let got=0, miss=0;
    G.inn={ok:false}; gHead(it.title,'大詰め：韻をたたけ');
    const len=poem.L[0].length, availH=Math.max(220,Math.min(innerHeight*.5,480)), s=Math.max(30,Math.min(46,Math.floor(availH/len)));
    B.innerHTML='<div class="ksBox"><div class="kbTop"><img id="kbImg" src="'+spr('ub06_pose1')+'"><div class="kbSay" id="kbSay"></div></div>'+
      '<div class="ksPaper" style="--s:'+s+'px"><div class="ksTitle">'+esc(poem.t)+'<small>'+esc(poem.a)+'</small></div>'+poem.L.map((l,r)=>'<div class="ksCol">'+[...l].map((c,k)=>'<div class="kc" data-r="'+r+'" data-k="'+k+'">'+esc(c)+'</div>').join('')+'</div>').join('')+'</div><div class="kbBot" id="kbBot"></div></div>';
    kbSay('漢詩は、句の終はりの<b>響き</b>をそろへる。これを<b>押韻</b>という。<br>この「'+esc(poem.f)+'」で、韻をふむ字は <b>'+need+'つ</b>。たたいて、鳴らしてみよ。');
    const common=(()=>{ const ons=poem.r.map(r=>poem.on[r]); let k=0; for(;k<5;k++){ const c=ons.map(o=>o[o.length-1-k]); if(c.some(x=>!x)||c.some(x=>x!==c[0])) break; } return k; })();
    const onHtml=(o,hit)=>hit&&common?esc(o.slice(0,o.length-common))+'<em>'+esc(o.slice(-common))+'</em>':esc(o);
    $('kbBot').innerHTML='';
    B.querySelectorAll('.kc').forEach(el=>el.onclick=()=>{
      if(G.inn.ok||el.classList.contains('bell')||el.classList.contains('no')) return;
      const r=+el.dataset.r, k=+el.dataset.k, last=k===poem.L[r].length-1;
      if(last&&poem.r.includes(r)){ el.classList.add('bell'); el.insertAdjacentHTML('beforeend','<span class="on">'+onHtml(poem.on[r],true)+'</span>'); got++;
        kbSay(got<need?'<b>りん</b>……と鳴った。あと <b>'+(need-got)+'つ</b>。':'響きがそろうた！');
        if(got>=need){ G.inn.ok=true; const ok=miss===0; gameAns(ok); if(ok) G.score++;
          const form=poem.f, rule=form.includes('律')?'律詩（八句）は偶数句の終わりで韻をふむ。':form.startsWith('七')?'七言は、第一句と偶数句の終わりで韻をふむ。':'五言は、偶数句の終わりで韻をふむ（第一句もふむことがある）。';
          later(()=>{ kbSay('<b>押韻</b>じゃ。「'+poem.r.map(r=>esc(poem.on[r])).join('・')+'」――響きがそろうておろう。<small>'+esc(form)+'：'+rule+'</small>');
            $('kbBot').innerHTML='<button class="gBtn" id="kbNext" style="display:block;margin:10px auto 0">しめくくり</button>'; $('kbNext').onclick=finish; },500); }
        return; }
      miss++; el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad');
      if(last){ el.classList.add('no'); el.insertAdjacentHTML('beforeend','<span class="on">'+onHtml(poem.on[r]||'',false)+'</span>'); kbSay('「'+esc(el.textContent.slice(0,1))+'」は響きがちがう。この句は、韻をふまぬ。',true); }
      else kbSay('韻は、<b>句の終わり</b>の字でふむのじゃ。',true);
    });
  }
  function finish(){
    const tot=N+(G.inn?1:0), sc=G.rd+G.imi+(G.inn&&G.score?1:0);
    gResult(sc>=Math.ceil(tot*(G.assist?.5:.6)), (G.nOrd?'一筆で読めた文 '+G.fude+' / '+G.nOrd:'')+(G.nImi?'　意味 '+G.imi+' / '+G.nImi:'')+(G.inn?'　押韻 '+(G.score?'○':'△'):''), gKaeri);
  }
  if(!SV.howSeen) SV.howSeen={}; SV.howSeen['kaeri:tut']=1;
  sentence();
}


/* 巻物の一文：読む順にたたく → 書き下し文ができる →（o.meaning!==false なら）意味を選ぶ。本番と練習で使う */
function kbBoard(q,o){
  const B=$('gBody'), T=kbParse(q.t), ord=kbOrder(T); let pos=0, miss=0, stepMiss=0, maxRead=-1, prev=-1; G.kbCur={T,ord};
  /* 字の大きさと段組み：縦一列に入りきらなければ、右から左へ段を分ける */
  /* できるだけ縦一列で（となりの列とくっついて読みにくいので。2026-12-29〜、教員の指示）。一列で字が小さくなりすぎるときだけ二列にし、列のあいだを広く空ける */
  const units=T.reduce((a,t)=>a+(t.p?.5:1),0), availH=Math.max(260,Math.min(innerHeight*.62,620))-28;
  let cols=1, s=58; for(;;){ s=Math.min(58,Math.floor(availH/Math.ceil(units/cols))); if(s>=32||cols>=3) break; cols++; }
  const per=Math.ceil(units/cols), colsHtml=[]; let cur=[], u=0;
  T.forEach((t,i)=>{ const w=t.p?.5:1; if(u+w>per+.01&&cur.length&&!t.p){ colsHtml.push(cur); cur=[]; u=0; } cur.push(i); u+=w; }); if(cur.length) colsHtml.push(cur);
  const tile=i=>{ const t=T[i]; if(t.p) return '<div class="kt pu"><b>'+t.c+'</b></div>';
    return '<div class="kt'+(t.oki?' oki':'')+'" data-i="'+i+'"><b>'+esc(t.c)+'</b>'+(t.k?'<i class="km">'+esc(t.k)+'</i>':'')+(t.ok?'<i class="ko">'+esc(t.ok)+'</i>':'')+'<s class="kn"></s></div>'; };
  B.innerHTML='<div id="kbField" style="--s:'+s+'px">'+(o.top||'')+'<div class="kbTop"><img id="kbImg" src="'+spr('ub06_pose2')+'"><div class="kbSay" id="kbSay"></div></div>'+
    '<div class="kbMain"><div class="kbScroll"><i class="kbRod"></i><div class="kbPaper" id="kbPaper"'+(cols>1?' style="gap:'+Math.max(22,Math.round(s*.75))+'px"':'')+'>'+colsHtml.map(c=>'<div class="kbCol">'+c.map(tile).join('')+'</div>').join('')+'<svg id="kbSvg"></svg><i class="kbOrb" id="kbOrb" style="display:none"></i></div><i class="kbRod"></i></div>'+
    '<div class="kbSide"><div class="kbSrc">'+esc(q.src||'')+'</div><div class="kbKd" id="kbKd"><span class="lbl">書き下し文</span></div></div></div><div class="kbBot" id="kbBot"></div>'+(o.foot||'')+'</div>';
  kbSay(o.say0||pick(['返り点を見よ。どこから読む？','さあ、読む順にたたけ。','言霊を、正しき順に渡らせよ。']));
  if(o.bind) o.bind();
  const paper=$('kbPaper'), orb=$('kbOrb'), svg=$('kbSvg');
  const ctr=i=>{ const r=paper.querySelector('.kt[data-i="'+i+'"]').getBoundingClientRect(), p=paper.getBoundingClientRect(); return {x:r.left-p.left+r.width/2, y:r.top-p.top+r.height/2, l:r.left-p.left, w:r.width, h:r.height}; };
  const glowNext=()=>{ paper.querySelectorAll('.kt.glow').forEach(e=>e.classList.remove('glow')); const e=paper.querySelector('.kt[data-i="'+ord[pos]+'"]'); if(e) e.classList.add('glow'); };
  function arrow(a,b){ /* 返るときは、字の左に朱の矢印 */
    const A=ctr(a), Bc=ctr(b), x1=A.l+4, y1=A.y, x2=Bc.l+4, y2=Bc.y+Bc.h*.18, bend=Math.min(34,18+Math.abs(y1-y2)*.12);
    const d='M'+x1+' '+y1+' C'+(Math.min(x1,x2)-bend)+' '+y1+' '+(Math.min(x1,x2)-bend)+' '+y2+' '+x2+' '+y2+' m-1 0 l7 -5 m-7 5 l7 4';
    svg.querySelectorAll('path').forEach(p=>p.classList.add('old'));
    const ns='http://www.w3.org/2000/svg', p=document.createElementNS(ns,'path'); p.setAttribute('d',d); svg.appendChild(p); const L=Math.ceil(p.getTotalLength()); p.style.setProperty('--len',L); }
  function moveOrb(i,ret){ const c=ctr(i); orb.style.display=''; orb.style.left=(c.x+c.w*.42)+'px'; orb.style.top=c.y+'px'; orb.classList.remove('ret'); if(ret){ void orb.offsetWidth; orb.classList.add('ret'); } }
  function hintFor(i){ const t=T[i], e=T[ord[pos]];
    if(t.oki) return '「<b>'+esc(t.c)+'</b>」は<b>置き字</b>。読まずに、とばすのじゃ。';
    if(t.k.includes('レ')) return '「<b>'+esc(t.c)+'</b>」には<b>レ点</b>。すぐ下の字を先に読んでから、返るのじゃ。';
    if(/[二三]/.test(t.k)) return '「<b>'+esc(t.c)+'</b>」には<b>'+t.k[0]+'点</b>。「'+(t.k[0]==='二'?'一':'二')+'」のついた字まで読んでから、返る。';
    if(e&&ord[pos]<i&&(e.k.includes('レ')||/[二三]/.test(e.k))) return '下へ行きすぎじゃ。今読んだ字の<b>上</b>に、返り点はないか？';
    return '返り点のない字は、<b>上から順に</b>読む。次は、どこじゃ？'; }
  paper.querySelectorAll('.kt[data-i]').forEach(el=>el.onclick=()=>{
    if(pos>=ord.length||el.classList.contains('rd')) return;
    const i=+el.dataset.i;
    if(i!==ord[pos]){ miss++; stepMiss++; el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); kbSay(hintFor(i),true); $('kbImg').src=spr('ub06_attack');
      if(stepMiss>=(o.assist?1:2)) glowNext(); if(o.onMiss) o.onMiss(); return; }
    stepMiss=0; paper.querySelectorAll('.kt.glow').forEach(e=>e.classList.remove('glow'));
    const ret=prev>=0&&i<prev; if(ret) arrow(prev,i);
    el.classList.add('rd'); el.querySelector('.kn').textContent=pos+1; moveOrb(i,ret); $('kbImg').src=spr('ub06_pose2');
    if(i>maxRead){ maxRead=i; T.forEach((t,j)=>{ if(t.oki&&j<maxRead){ const o2=paper.querySelector('.kt[data-i="'+j+'"]'); if(o2&&!o2.classList.contains('gone')){ o2.classList.add('gone'); } } }); }
    $('kbKd').insertAdjacentHTML('beforeend','<span>'+esc(T[i].y)+'</span>');
    if(ret) kbSay(pick(['うむ、<b>返った</b>。','そうじゃ、ここで返る。','見事に返った。']));
    else if(pos>0&&!miss) kbSay(pick(['よし。','うむ。','その調子。']));
    prev=i; pos++;
    if(pos>=ord.length) later(done,450);
  });
  function nextBtn(){ $('kbBot').insertAdjacentHTML('beforeend','<button class="gBtn" id="kbNext" style="display:block;margin:10px auto 0">'+o.nextLabel()+'</button>'); $('kbNext').onclick=o.onNext; reveal(); }
  function reveal(){ setTimeout(()=>{ const b=$('kbBot'); if(b) b.scrollIntoView({block:'nearest',behavior:'smooth'}); },60); }
  function done(){
    T.forEach((t,j)=>{ if(t.oki){ const o2=paper.querySelector('.kt[data-i="'+j+'"]'); if(o2) o2.classList.add('gone'); } });
    const perfect=miss===0; if(o.onRead) o.onRead(perfect,miss);
    /* 一筆の判：巻物の右の余白に、縦の小さな判で（字や書き下し文に重ならないように） */
    if(perfect){ const sc=paper.parentNode.getBoundingClientRect(), ff=$('kbField').getBoundingClientRect(), room=ff.right-sc.right;
      const x=room>=52?sc.right-ff.left+room/2:sc.right-ff.left-4; $('kbField').insertAdjacentHTML('beforeend','<div class="kbFude v" style="top:'+(sc.top-ff.top+Math.min(110,sc.height*.3))+'px;left:'+x+'px">一筆</div>'); }
    $('kbImg').src=spr(perfect?'ub06_pose1':'ub06_pose2');
    if(o.meaning===false){ kbSay((perfect?'<b>一筆</b>で読めた！':'読めた。'+(miss?'（つまずき '+miss+'）':''))+(o.afterRead?'<small>'+o.afterRead+'</small>':'')); later(()=>{ const f=$('kbField')&&$('kbField').querySelector('.kbFude'); if(f) f.remove(); },1200); nextBtn(); return; }
    kbSay(perfect?'<b>一筆</b>で読みきった！　……して、意味は？':'読めた。'+(miss?'（つまずき '+miss+'）':'')+'　……して、意味は？');
    askImi();
  }
  function askImi(){
    const ch=shuffle([q.m].concat(q.x));
    $('kbBot').innerHTML='<div class="choices yomu">'+ch.map(m=>'<button>'+esc(m)+'</button>').join('')+'</div>';
    const bs=$('kbBot').querySelectorAll('button'); numberize(bs); reveal();
    bs.forEach((b,k)=>b.onclick=()=>{ if(b.disabled) return; const ok=ch[k]===q.m; bs.forEach((x,j)=>{ x.disabled=true; if(ch[j]===q.m) x.classList.add('right'); }); if(!ok) b.classList.add('wrong');
      if(o.onImi) o.onImi(ok,ch[k]); const f=$('kbField').querySelector('.kbFude'); if(f) f.remove();
      kbSay((ok?'<b>○</b> そのとおり。':'<b>×</b> 意味は「'+esc(q.m)+'」じゃ。')+(q.note?'<small>'+esc(q.note)+'</small>':'')+(!ok&&o.imiWhy?'<small>'+o.imiWhy+'</small>':''), !ok);
      nextBtn(); });
  }
  if(o.imiOnly){ /* 読む順はたたかない。書き下し文を見せて、意味だけを選ぶ */
    paper.querySelectorAll('.kt[data-i]').forEach(el=>{ el.onclick=null; el.style.cursor='default'; });
    ord.forEach(i=>$('kbKd').insertAdjacentHTML('beforeend','<span>'+esc(T[i].y)+'</span>'));
    T.forEach((t,j)=>{ if(t.oki){ const o2=paper.querySelector('.kt[data-i="'+j+'"]'); if(o2) o2.classList.add('gone'); } });
    kbSay(o.say0||pick(['書き下すと、こうなる。<b>意味</b>は、どれじゃ？','この文の<b>意味</b>を、選べ。','書き下し文を読んで、<b>意味</b>を答えよ。']));
    askImi();
  }
  if(o.autoGlow) later(glowNext,2500);
}

/* ===================== 歌の短冊 ===================== */
const UT_KINDS={kire:'句切れ', kigo:'季語', kireji:'切れ字', makura:'枕詞', kake:'掛詞'};
const UT_ASK={
  kire:['句切れは、どこじゃ？　意味の<b>切れ目</b>を、斬れ！','句と句のあいだをたたく。切れ目がなければ「句切れなし」。'],
  kigo:['この句の<b>季語</b>は？　見つけて、丸をつけよ。','季節を感じる言葉をさがす。'],
  kireji:['<b>切れ字</b>は、どれじゃ？','「や」「かな」「けり」……感動の中心を示す言葉。'],
  makura:['<b>枕詞</b>は、どれじゃ？','決まった言葉を引き出す、五音の飾り言葉。'],
  kake:['<b>掛詞</b>は、どれじゃ？','一つの音に、二つの意味が重なる言葉。'] };
const UT_SEASON={春:'🌸',夏:'🍃',秋:'🍁',冬:'❄️'};
function utKinds(it){ const t=it.g.tags||['waka','haiku']; const k=[]; if(t.includes('waka')) k.push('kire','makura','kake'); if(t.includes('haiku')) k.push('kigo','kireji'); return k.length?k:['kire','kigo','kireji','makura','kake']; }
function utSay(html,bad){ kbSay(html,bad); }
function gUta(it){
  const key=q=>'uta:'+q.k+':'+q.p.join(''), N=it.g.n||6, kinds=utKinds(it);
  const by=kinds.map(k=>freshFirst(UTA_Q.filter(q=>q.k===k),key)).filter(a=>a.length), qs=[];
  for(let r=0; qs.length<N && by.some(a=>a.length); r++) shuffle(by).forEach(a=>{ if(a.length&&qs.length<N) qs.push(a.shift()); });
  qs.forEach(q=>markSeen(key(q)));
  const B=$('gBody'); G.score=0; G.q=0;
  const head=()=>gHead(it.title,(G.q+1)+' / '+qs.length+'　見事 '+G.score);
  function ask(){
    if(G.q>=qs.length) return gResult(G.score>=Math.ceil(qs.length*(G.assist?.5:.6)), qs.length+'首のうち '+G.score+'首 見事！', gUta);
    const q=qs[G.q], waka=q.p.join('').length>20; head(); let done=false;
    let body=''; const colEm=[0];
    if(q.k==='kire'){ body=q.p.map((c,i)=>{ colEm[colEm.length-1]+=c.length; let h='<span class="uc" data-i="'+i+'">'+esc(c)+'</span>';
        if(i<q.p.length-1){ h+='<span class="uSeam" data-s="'+i+'"></span>'; if(i===2&&waka){ h+='<span class="uBr"></span>'; colEm.push(0); } else colEm[colEm.length-1]+=1.9; } return h; }).join(''); }
    else { /* 和歌は、上の句と下の句で段を分ける（字数のおよそ半分のところ） */
      const tot=q.p.join('').length; let n=0, br=false;
      body=q.p.map((c,i)=>{ n+=c.length; colEm[colEm.length-1]+=c.length; let h='<span class="uc" data-i="'+i+'">'+esc(c)+'</span>'; if(waka&&!br&&n>=tot/2&&i<q.p.length-1){ br=true; h+='<span class="uBr"></span>'; colEm.push(0); } return h; }).join(''); }
    B.innerHTML='<div id="utField"><div class="kbTop"><img id="kbImg" src="'+spr('ub06_pose2')+'"><div class="kbSay" id="kbSay"></div></div>'+
      '<div class="utStage" id="utStage"><i class="utBamboo"></i><div class="utHang"><i class="str"></i><div class="utTz" id="utTz">'+body+'</div><div class="utSrc">'+esc(q.src)+'</div></div></div>'+
      '<div class="kbBot" id="kbBot">'+(q.k==='kire'?'<button class="gBtn sub utNone" id="utNone">句切れなし</button>':'')+'</div></div>';
    utSay(UT_ASK[q.k][0]+'<small>'+UT_ASK[q.k][1]+'</small>');
    const tz=$('utTz'), stage=$('utStage');
    /* 字の大きさ：いちばん長い段が、舞台の高さにおさまるように。答えのあとに解説が出て舞台がせまくなったら、もう一度合わせる */
    const marks=[], hang=tz.parentNode;
    function fit(){ const maxEm=Math.max(...colEm)*1.1+1.6, room=stage.clientHeight-16-16-30-12; tz.style.fontSize=Math.max(13,Math.min(waka?27:32,Math.floor(room/maxEm)))+'px'; place(); }
    function place(){ const H=hang.getBoundingClientRect(), S=stage.getBoundingClientRect(), T=tz.getBoundingClientRect();
      marks.forEach(m=>{ const r=m.t.getBoundingClientRect();
        if(m.ring){ /* 短冊はゆれている（回転）ので、画面上の位置ではなく、短冊の中の位置（offset）で丸をつける。丸も短冊と一緒にゆれるので、字にぴったり重なる */
          const f=parseFloat(tz.style.fontSize)||24, w=f*1.5; let x=0, y=0, e=m.t; while(e&&e!==hang){ x+=e.offsetLeft; y+=e.offsetTop; e=e.offsetParent; }
          if(e!==hang){ x=r.left-H.left; y=r.top-H.top; } const cx=x+m.t.offsetWidth/2;
          Object.assign(m.d.style,{left:(cx-w/2)+'px',top:(y-f*.3)+'px',width:w+'px',height:(m.t.offsetHeight+f*.6)+'px'}); }
        else { const dw=m.d.offsetWidth, sw=stage.clientWidth, R=T.right-S.left+8, L=T.left-S.left-dw-8, right=r.left+r.width/2>T.left+T.width/2;
          let x=right?(R+dw<=sw-2?R:(L>=2?L:R)):(L>=2?L:R); x=Math.max(2,Math.min(sw-dw-2,x)); m.d.style.left=x+'px'; m.d.style.top=Math.max(4,r.top-S.top+r.height/2-m.d.offsetHeight/2)+'px'; } }); }
    function ringAt(el,hint){ if(el.dataset.rung) return; el.dataset.rung=1; const d=document.createElement('i'); d.className='utRingO'+(hint?' hint':''); hang.appendChild(d); marks.push({d,t:el,ring:1}); place(); }
    fit();
    const rel=el=>{ const r=el.getBoundingClientRect(), s=stage.getBoundingClientRect(); return {x:r.left-s.left, y:r.top-s.top, w:r.width, h:r.height}; };
    const chunk=i=>tz.querySelector('.uc[data-i="'+i+'"]');
    function wrongFx(el){ el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); $('kbImg').src=spr('ub06_attack'); }
    function petals(season){ stage.className='utStage s'+season; const e=UT_SEASON[season]; for(let k=0;k<16;k++){ const p=document.createElement('i'); p.className='utP'; p.textContent=e; p.style.left=(Math.random()*100)+'%'; p.style.animationDuration=(2.6+Math.random()*2.4)+'s'; p.style.animationDelay=(Math.random()*1.2)+'s'; p.style.setProperty('--dx',(Math.random()*120-60)+'px'); p.style.setProperty('--r',(Math.random()*720-360)+'deg'); p.style.fontSize=(14+Math.random()*14)+'px'; stage.appendChild(p); setTimeout(()=>p.remove(),6000); } }
    function ripple(el){ const c=rel(el); for(let k=0;k<3;k++){ const r=document.createElement('i'); r.className='utRip'; r.style.left=(c.x+c.w/2)+'px'; r.style.top=(c.y+c.h/2)+'px'; r.style.animationDelay=(k*.25)+'s'; stage.appendChild(r); setTimeout(()=>r.remove(),2200); } }
    function tagAt(el,cls,html){ const d=document.createElement('div'); d.className=cls; d.innerHTML=html; stage.appendChild(d); marks.push({d,t:el}); place(); }
    function reveal(){ /* 答えを見せる（まちがえたときも、正解のときも） */
      if(q.k==='kire'){ (q.a.length?q.a:[]).forEach(s=>{ const e=tz.querySelector('.uSeam[data-s="'+s+'"]'); if(e) e.classList.add('cut'); }); }
      else q.a.forEach(i=>{ const e=chunk(i); if(e) ringAt(e,true); });
      if(q.k==='makura'&&q.to!=null){ const t=chunk(q.to); t.classList.add('tgt'); tagAt(chunk(q.a[0]),'utArrowTag','→「'+esc(q.tw||'')+'」を引き出す'); }
      if(q.k==='kake'&&q.dbl) q.a.forEach(i=>{ const d=q.dbl[i]; if(d) tagAt(chunk(i),'utDbl','<span>'+esc(d[0])+'</span><span>'+esc(d[1])+'</span>'); });
      if(q.k==='kireji') q.a.forEach(i=>ripple(chunk(i)));
    }
    function after(ok,extra){
      done=true; gameAns(ok); if(ok) G.score++; head(); $('kbImg').src=spr(ok?'ub06_pose1':'ub06_pose2');
      const nm=q.k==='kire'?(q.a.length?['初句','二句','三句','四句'].filter((x,i)=>q.a.includes(i)).join('・')+'切れ':'句切れなし'):'';
      $('kbBot').innerHTML='<div class="bnExp"><div class="res '+(ok?'ok':'ng')+'">'+(ok?'○ 見事！':'× おしい')+(nm?'　'+nm:'')+(extra||'')+'</div>'+
        '<p class="prW"><b>📖 訳</b>　'+esc(q.y)+'</p><p class="prW"><b>💡</b>　'+esc(q.e)+'</p></div><button class="gBtn" id="utNext" style="display:block;margin:10px auto 0">'+(G.q+1>=qs.length?'しめくくり':'次の短冊へ')+'</button>';
      $('utNext').onclick=()=>{ G.q++; ask(); };
      fit();
    }
    if(q.k==='kire'){
      const judge=s=>{ if(done) return; const ok=s<0?!q.a.length:q.a.includes(s);
        if(s>=0){ const e=tz.querySelector('.uSeam[data-s="'+s+'"]'); if(ok){ e.classList.add('cut'); } else wrongFx(e); } else if(!ok) wrongFx($('utNone'));
        if($('utNone')) $('utNone').disabled=true;
        utSay(ok?(q.a.length?'<b>斬れた！</b>　そこで意味が切れる。':'<b>そのとおり。</b>　最後まで一続きの歌じゃ。'):'<b>違う！</b>　'+(q.a.length?'意味の切れ目は、別のところじゃ。':'この歌は、途中で切れぬ。'),!ok);
        later(()=>{ reveal(); after(ok); }, ok?500:700); };
      tz.querySelectorAll('.uSeam').forEach(e=>e.onclick=()=>judge(+e.dataset.s));
      tz.querySelectorAll('.uc').forEach(e=>e.onclick=()=>{ if(!done) utSay('句の<b>あいだ</b>（点線）をたたくのじゃ。'); });
      $('utNone').onclick=()=>judge(-1);
      if(G.hint&&!G.free) utSay(UT_ASK.kire[0]+'<small>ヒント：「けり」「らし」「ず」など、文が言い切られているところをさがせ。</small>');
      return;
    }
    tz.querySelectorAll('.uc').forEach(e=>e.onclick=()=>{
      if(done||tz.dataset.got) return; const i=+e.dataset.i, ok=q.a.includes(i); tz.dataset.got=1;
      if(ok){ e.classList.add('lit'); ringAt(e); if(q.k==='kireji') ripple(e); }
      else { wrongFx(e); }
      if(q.k==='kigo'){ /* 季語は、季節の扇も選ぶ */
        utSay((ok?'<b>うむ、季語じゃ。</b>':'<b>違う！</b>　季語は「'+esc(q.p[q.a[0]])+'」。')+'　……して、季節は？',!ok);
        later(()=>{ if(!ok) reveal();
          $('kbBot').innerHTML='<div class="utFans choices">'+Object.keys(UT_SEASON).map(sn=>'<button class="f'+sn+'" data-s="'+sn+'"><i>'+UT_SEASON[sn]+'</i>'+sn+'</button>').join('')+'</div>';
          const fs=$('kbBot').querySelectorAll('button'); numberize(fs);
          fs.forEach(b=>b.onclick=()=>{ if(b.disabled) return; const sOk=b.dataset.s===q.s; fs.forEach(x=>{ x.disabled=true; if(x.dataset.s===q.s) x.classList.add('right'); }); if(!sOk) b.classList.add('wrong');
            petals(q.s); utSay(sOk?'<b>'+q.s+'</b>じゃ。季節が見えたであろう。':'季節は<b>'+q.s+'</b>じゃ。',!sOk);
            later(()=>after(ok&&sOk,'　季語「'+esc(q.p[q.a[0]])+'」＝'+q.s),700); }); }, ok?350:600);
        return; }
      const nm=UT_KINDS[q.k];
      utSay(ok?'<b>見事！</b>　それが'+nm+'じゃ。':'<b>違う！</b>　'+nm+'は、ほかにある。',!ok);
      later(()=>{ reveal(); after(ok); }, ok?450:700);
    });
    if(G.hint&&!G.free){ const h={kigo:'ヒント：生き物・植物・天気・行事など、季節のものをさがせ。',kireji:'ヒント：「や」「かな」「けり」。',makura:'ヒント：歌のはじめの五音を見よ。',kake:'ヒント：ひらがなで書かれた言葉があやしい。'}[q.k]; if(h) utSay(UT_ASK[q.k][0]+'<small>'+h+'</small>'); }
  }
  ask();
}

/* ===================== 文法道場の漢文を、縦書きで（2026-12-28、教員の指示「横書きだと返り点の感じが伝わらない」） =====================
   漢文・漢詩・論語の問題文を、巻物の紙に縦書きで出す。
   x.v があれば字ごとの指定：字のあとに ^レ（返り点・左下）、_ヲ（送り仮名・右下）、!（傍線）。空白で区切る。先頭が「=」なら、ただの縦書きの文。
   x.v がなければ s を使う：「／」で句ごとに行を変え、《》は傍線、（…）は読みとして左に小さく */
(function(){
  const st=document.createElement('style'); st.textContent=`
.bnVW{display:flex;justify-content:center;margin:6px 0 2px}
.bnV{writing-mode:vertical-rl;font:28px/1.7 "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho",serif;color:#1e1208;letter-spacing:.08em;max-height:min(46vh,330px);padding:4px 10px 4px 14px;background:repeating-linear-gradient(to left,transparent 0 1.7em,rgba(122,74,26,.18) 1.7em calc(1.7em + 1px))}
.bnV.tk{writing-mode:horizontal-tb;display:flex;flex-direction:column;align-items:center;max-height:none;padding:6px 26px 8px;background:none;border-left:1px solid rgba(122,74,26,.25);border-right:1px solid rgba(122,74,26,.25)}
.bnV .vk{position:relative;width:46px;height:46px;display:flex;align-items:center;justify-content:center;font-size:32px;line-height:1;font-weight:600}
.bnV .vk.hl{text-decoration:none}.bnV .vk.hl::after{content:"";position:absolute;right:-4px;top:4px;bottom:4px;border-right:3px solid #c0392b}
.bnV .vm{position:absolute;left:-3px;bottom:-4px;font-style:normal;font-size:14px;line-height:1;color:#c0392b;font-weight:bold}
.bnV .vo{position:absolute;right:-9px;top:50%;font-style:normal;font-size:11.5px;line-height:1;color:#3d2a16;writing-mode:vertical-rl;letter-spacing:-.05em}
.bnV u,.bnV .hl{text-decoration:underline;text-decoration-color:#c0392b;text-decoration-thickness:2px;text-underline-position:right;text-underline-offset:3px}
.bnV .vl{display:block}
.bnV .vy{display:block;font-size:.58em;color:#5a3a1a;margin-right:.6em}
.bnVLab{font:11px sans-serif;color:#7a4a1a;text-align:center;letter-spacing:.1em;margin-top:2px}`;
  document.head.appendChild(st);
})();
function bnSentHtml(x){
  const def=()=>esc(x.s).replace(/《(.+?)》/,'<u>$1</u>');
  if(!x||x.h||!['kanbun','kanshi','rongo'].includes(x.t)) return def();
  if(x.v && x.v[0]!=='='){
    const tk=x.v.split(' ').map(w=>{ const m=w.match(/^(.)(!?)(?:\^([^_]+))?(?:_(.+))?$/)||[0,w[0]];
      return '<span class="vk'+(m[2]?' hl':'')+'">'+esc(m[1])+(m[3]?'<i class="vm">'+esc(m[3])+'</i>':'')+(m[4]?'<i class="vo">'+esc(m[4])+'</i>':'')+'</span>'; }).join('');
    return '<div class="bnVW"><div class="bnV tk">'+tk+'</div></div>';
  }
  let src=x.v?x.v.slice(1):x.s, yomi='';
  const ym=src.match(/^(.*?)（(.+)）$/); if(ym){ src=ym[1]; yomi=ym[2]; }
  /* 《》は行をまたぐことがあるので、字ごとに傍線の有無を決めてから、行に分ける */
  let on=false; const lines=[[]];
  for(const ch of src){ if(ch==='《'){ on=true; continue; } if(ch==='》'){ on=false; continue; } if(ch==='／'){ lines.push([]); continue; } lines[lines.length-1].push([ch,on]); }
  const html=lines.map(L=>'<span class="vl">'+L.map(([c,h])=>h?'<span class="hl">'+esc(c)+'</span>':esc(c)).join('')+'</span>').join('')+(yomi?'<span class="vy">'+esc(yomi)+'</span>':'');
  const fs=lines.length>6?21:lines.length>4?24:28;
  return '<div class="bnVW"><div class="bnV" style="font-size:'+fs+'px">'+html+'</div></div>';
}

/* ===================== 返り点わたりの練習（2026-12-28、教員の指示） =====================
   いろいろな問題をランダムに：短い文で読む順をたたく（レ点・一二点・置き字）／本番と同じ文（読む順＋意味）／故事成語・訓読のきまり などの問い。
   同じ種類が続かないようにまぜ、まちがえた問題は少しあとにもう一度。問題の数は決めず、いつでもやめられる（ジャンルレベルは変えない） */
const KB_KIND={1:'レ点',2:'一・二点',3:'置き字',r:'本番の文',q:'きまり'};
const KB_RULE={1:'<b>レ点</b>：すぐ<b>下の一字</b>を先に読んでから、一字<b>上へ返る</b>。',2:'<b>一・二点</b>：<b>二</b>の字はとばし、<b>一</b>の字まで読んだら<b>二</b>へ返る。',3:'<b>置き字</b>（而・於 など）は<b>読まない</b>。返り点が重なっても、ひとつずつたどる。'};
function pracKaeri(it){
  const t={n:0,ok:0}, tags=(it.g.tags||['kanbun']).filter(x=>BUNPO_POINTS[x]);
  const all=()=>[].concat(KAERI_DRILL.map(q=>({k:q.st,q})), kbPool(it).map(q=>({k:'r',q})), BUNPO_Q.filter(q=>tags.includes(q.t)).map(q=>({k:q.kb?'o':'q',q})));
  /* 同じ種類（レ点・一二点…）が続かないように並べる */
  const mix=list=>{ list=shuffle(list); const out=[]; while(list.length){ const last=out.length?out[out.length-1].k:null; let i=list.findIndex(x=>x.k!==last); if(i<0) i=0; out.push(list.splice(i,1)[0]); } return out; };
  let queue=mix(all()), lastK=null; const seenK={};
  const head=()=>gHead(it.title,'📖 練習　'+pracTally(t));
  const stop=()=>{ $('prStop').onclick=()=>pracStop(it,t); };
  const again=x=>{ let at=Math.min(3,queue.length); while(at<queue.length&&queue[at].k===x.k) at++; queue.splice(at,0,x); };
  function go(){
    if(!queue.length) queue=mix(all());
    if(queue[0].k===lastK&&queue.length>1){ const i=queue.findIndex(x=>x.k!==lastK); if(i>0) queue.unshift(queue.splice(i,1)[0]); }
    const x=queue.shift(), q=x.q; lastK=x.k; head();
    const first=!seenK[x.k]; seenK[x.k]=1;
    if(x.k==='q') return bunpo(x);
    if(x.k==='o') return kbOrderQ(q,{ head, foot:pracStopBtn(), bind:stop, onRead:(perfect)=>{ t.n++; if(perfect) t.ok++; else again(x); head(); }, onNext:go });
    const drill=x.k!=='r', imiOnly=!drill&&Math.random()<.5; /* 本番の文は、本番と同じく「読む順」か「意味」のどちらか */
    kbBoard(drill?Object.assign({src:'練習 ― '+KB_KIND[x.k]},q):q, { head, foot:pracStopBtn(), bind:stop,
      say0: drill ? (first?KB_RULE[x.k]+'<small>読む順に、字をたたけ。</small>':pick(['読む順に、字をたたけ。','返り点を見よ。どこから読む？'])) : imiOnly ? null : (first?'本番と同じ文じゃ。読む順にたたけ。':null),
      meaning:imiOnly, imiOnly, afterRead:drill?'書き下し文「'+esc(q.kd)+'」<br>'+esc(q.w):imiOnly?null:'意味：'+esc(q.m),
      onRead:(perfect)=>{ t.n++; if(perfect) t.ok++; else again(x); head(); },
      onImi:(ok)=>{ t.n++; if(ok) t.ok++; else again(x); head(); },
      nextLabel:()=>'次へ', onNext:go });
  }
  function bunpo(x0){
    const x=x0.q, B=$('gBody'), order=shuffle(x.c.map((c,k)=>k)), P=BUNPO_POINTS[x.t];
    B.innerHTML='<div class="bnBox"><div class="bnTop"><img src="'+spr('ub06_pose2')+'"><div class="bnScroll"><span class="bnTag">'+esc(P.name+'　…'+P.m)+'</span><br>'+bnSentHtml(x)+'</div></div>'+
      '<div class="bnQ">'+esc(x.qq||'傍線部の意味は？')+'</div><div class="choices">'+order.map(k=>'<button data-i="'+k+'">'+esc(x.c[k])+'</button>').join('')+'</div><div id="bnOut"></div>'+pracStopBtn()+'</div>';
    stop(); const bs=B.querySelectorAll('.choices button'); numberize(bs);
    bs.forEach(b=>b.onclick=()=>{ if(b.disabled) return; const ok=+b.dataset.i===0; t.n++; if(ok) t.ok++; else again(x0);
      bs.forEach(bb=>{ bb.disabled=true; if(+bb.dataset.i===0) bb.classList.add('right'); }); if(!ok) b.classList.add('wrong');
      $('bnOut').innerHTML='<div class="bnExp"><div class="res '+(ok?'ok':'ng')+'">'+(ok?'○ そのとおり':'× 正しくは「'+esc(x.c[0])+'」')+'</div>'+esc(x.e)+(!ok?'<p class="prW"><b>📌 '+esc(P.name)+'</b>　'+esc(P.m)+'</p><p class="prW" style="opacity:.8">あとで、もう一度出るぞ。</p>':'')+'</div><button class="gBtn" id="bNext">次へ</button>';
      head(); $('bNext').onclick=go; });
  }
  go();
}
(function(){ const st=document.createElement('style'); st.textContent=`
.kpSteps{display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin:2px 0 6px;font:12px sans-serif}
.kpSteps span{padding:2px 8px;border-radius:999px;border:1px solid #5a4a30;color:#9a8a70;background:rgba(0,0,0,.25)}
.kpSteps span.done{color:#a8e0b0;border-color:#4a7a52}
.kpSteps span.cur{color:#1b1712;background:#e8c06a;border-color:#e8c06a;font-weight:bold}`; document.head.appendChild(st); })();

/* 文法道場の「どの順に読む？」は、選ぶのではなく、巻物で読む順をたたく（2026-12-28、教員の指示） */
function kbOrderQ(x,o){
  const P=BUNPO_POINTS[x.t];
  kbBoard({t:x.kb, src:P?P.name:'漢文の訓読'}, Object.assign({ meaning:false, say0:esc(x.qq||'どの順に読む？')+'<small>読む順に、字をたたけ。</small>',
    afterRead:'書き下し文「'+esc(x.kd||'')+'」<br>'+esc(x.e||''), nextLabel:()=>'次へ' }, o));
}
