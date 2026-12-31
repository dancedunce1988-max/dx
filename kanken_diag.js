/* ================= 漢検 実力診断（2026-12-31〜） =================
   「今何級くらいか」と「どのジャンルに課題があるか」を、級をまたいで判定する。設計：docs/kanken_shindan_design.md
   kanken_mode.js のあとに読む（kkBuild・kkMakeQ・kkMountQuestion・kkFinish・kkPhi・KK_LEVELS などをそのまま使う）。

   ・モデル（ラッシュモデル）：正解の確率 P = 1/(1+exp(-(θ + δ[ジャンル] − b[字の級] − d[ジャンル])))。
     選択式は当てずっぽうの分を足す：c + (1−c)P（c＝1/選択肢の数）。
     θ＝全体の漢字力、δ＝ジャンルごとのずれ（＋得意／−苦手）。b・d は下の KD_B・KD_GENRES の d（手で置いた初期値）。
   ・問題の「字の級」＝問題の言葉の中で、いちばん上の級の字（6級以下は「6」にまとめる）。
   ・材料：診断テスト（36問。答えに合わせて字の級を変える）＋ふだんの記録（全級の hist。30日で重み半分）
     ＋過去の診断テスト（同じく30日で重み半分）。
   ・推定：θ は格子上のEAP（事前分布は学年から決めた平均・標準偏差1.5）。δ は θ を固定して、事前分布 平均0・標準偏差0.7。
   ・判定：級ごとに本番の形（大問の配点・問題数、字の級はその級7割・一つ下の級3割）で予想得点を出し、
     θ の誤差と本番のぶれを合わせて「合格ライン以上をとる確率」を出す。60％以上が続く、いちばん上の級＝判定級。
   ・課題：次の目標の級で、ジャンルごとの「伸びしろ点」＝配点×問題数×(0.85−予想正答率) の大きい順。
   ・診断テストの答えは、分野別対策の記録（間違い箱・復習・ジャンルレベル）には入れない（テストとして独立させる）。
   記録：st.kankenDiag＝{ grade, tests:[{ t, grade, n, mins, items:[[問題のキー, 0/1], …], theta, se, level, target, pass }] }（最新20件） */

const KD_EXAM_LVS = ['8', '7', '6', '5', '4', '3', 'p2', '2'];        // 判定する級（やさしい順）
const KD_LVS = ['9', '8', '7', '6', '5', '4', '3', 'p2', '2'];        // 問題の字の級（9＝9級以下）
const KD_LV_NAME = { '9':'9級以下', '8':'8級', '7':'7級', '6':'6級', '5':'5級', '4':'4級', '3':'3級', 'p2':'準2級', '2':'2級' };
const KD_B = { '9':-5.0, '8':-4.0, '7':-3.0, '6':-2.0, '5':-1.0, '4':0.0, '3':1.0, 'p2':2.0, '2':3.0 };   // 字の級の難しさ（初期値）
const KD_GENRES = [   // d＝ジャンルそのものの難しさ（初期値）。power＝3つの力のどれに入るか
  { key:'yomi',   name:'読み',           d:-0.6, power:'read' },
  { key:'bushu',  name:'部首',           d:-0.3, power:'know' },
  { key:'kousei', name:'熟語の構成',     d: 0.0, power:'know' },
  { key:'okuri',  name:'送りがな',       d: 0.0, power:'write' },
  { key:'douon',  name:'同音・同訓異字', d: 0.2, power:'write' },
  { key:'taigi',  name:'対義語・類義語', d: 0.2, power:'know' },
  { key:'yoji',   name:'四字熟語',       d: 0.3, power:'know' },
  { key:'goji',   name:'誤字訂正',       d: 0.4, power:'write' },
  { key:'kaki',   name:'書き取り',       d: 0.5, power:'write' },
];
const KD_G = {}; KD_GENRES.forEach(g => KD_G[g.key] = g);
const KD_POWERS = [ { key:'read', name:'読む力', icon:'📖' }, { key:'write', name:'書く力', icon:'✍️' }, { key:'know', name:'ことばの知識', icon:'💡' } ];
// その級だけの大問は、近いジャンルの力で予想する
const KD_SEC_GENRE = { yomi:'yomi', onkun:'yomi', bushu:'bushu', kousei:'kousei', okuri:'okuri', douon:'douon', taigi:'taigi', yoji:'yoji', goji:'goji', kaki:'kaki',
  kakusu:'bushu', ontkun:'yomi', saku:'kousei', shiki:'kousei', yomi2:'yomi', erabi:'douon', sanji:'kousei' };
const KD_GRADES = [
  { k:'e3', name:'小学3年', lv:'8' }, { k:'e4', name:'小学4年', lv:'7' }, { k:'e5', name:'小学5年', lv:'6' }, { k:'e6', name:'小学6年', lv:'5' },
  { k:'c1', name:'中学1年', lv:'5' }, { k:'c2', name:'中学2年', lv:'4' }, { k:'c3', name:'中学3年', lv:'3' },
  { k:'h',  name:'高校生',  lv:'p2' }, { k:'',  name:'えらばない', lv:'4' },
];
const KD_PER_GENRE = 4;               // 診断テスト：1ジャンル4問（9ジャンルで36問。小学生は学年に合うジャンルだけ：kdGenresFor）
const KD_THETA_SD = 1.5;              // θ の事前分布の標準偏差
const KD_DELTA_SD = 0.7;              // δ の事前分布の標準偏差（数問の偶然で「苦手」と決めつけない）
const KD_HALF_LIFE = 30;              // ふだんの記録・過去のテストの重みが半分になる日数
const KD_ITEM_WMAX = 2;               // 同じ問題を何度も解いた分は、1問あたりの重みの合計をここまで
const KD_DAY_SD = 6;                  // 本番当日の調子のぶれ（点）
const KD_PASS_OK = 0.6;               // 判定級：合格可能性がこれ以上（既存のB判定以上）
const KD_GOAL_RATE = 0.85;            // 伸びしろ点の目標の正答率
const KD_MIN_W = 3.5;                 // ジャンルの判定に必要な重みの合計（これ未満は「データ不足」）
const KD_FEW_W = 8;                   // これ未満は、苦手の原因（字か形式か）までは言い切らない
const KD_GRID = Array.from({ length:101 }, (_, i) => -4 + i * 0.1);
const KD_DGRID = Array.from({ length:61 }, (_, i) => -3 + i * 0.1);

/* ---------- 計算（画面なし） ---------- */
function kdSig(x){ return 1 / (1 + Math.exp(-x)); }
function kdProb(ability, L, g, c){ const p = kdSig(ability - KD_B[L] - KD_G[g].d); return (c || 0) + (1 - (c || 0)) * p; }
// 格子上の事後分布。obs＝[{ L, g, y(1/0), w, c }]。shift＝確率を計算するときに格子の値へ足すもの（δ のときは θ）
function kdPost(grid, mean, sd, obs, shift){
  const lp = grid.map(v => -0.5 * Math.pow((v - mean) / sd, 2));
  obs.forEach(o => {
    for(let i = 0; i < grid.length; i++){
      const p = kdProb(grid[i] + shift, o.L, o.g, o.c);
      lp[i] += o.w * Math.log(o.y ? Math.max(p, 1e-9) : Math.max(1 - p, 1e-9));
    }
  });
  const mx = Math.max(...lp);
  let wts = lp.map(x => Math.exp(x - mx));
  const s = wts.reduce((a, b) => a + b, 0);
  wts = wts.map(x => x / s);
  const m = grid.reduce((a, v, i) => a + v * wts[i], 0);
  const sdv = Math.sqrt(grid.reduce((a, v, i) => a + (v - m) * (v - m) * wts[i], 0));
  return { grid, wts, mean:m, sd:sdv };
}
// θ（全体）→ θ を固定して δ（ジャンルごと）
function kdEstimate(obs, priorMean){
  const post = kdPost(KD_GRID, priorMean, KD_THETA_SD, obs, 0);
  const delta = {};
  KD_GENRES.forEach(G => {
    const o = obs.filter(x => x.g === G.key);
    const w = o.reduce((a, x) => a + x.w, 0);
    const p = kdPost(KD_DGRID, 0, KD_DELTA_SD, o, post.mean);
    const pneg = KD_DGRID.reduce((a, v, i) => a + (v < 0 ? p.wts[i] : 0), 0);   // 苦手（δ＜0）である確率
    delta[G.key] = { v:p.mean, se:p.sd, w, pneg };
  });
  return { theta:post.mean, se:post.sd, post, delta, w:obs.reduce((a, x) => a + x.w, 0) };
}
// 本番の大問ごとの、当てずっぽうで当たる割合
function kdSecGuess(lv, key){
  switch(key){
    case 'bushu': case 'ontkun': return 1 / 4;
    case 'erabi': return 1 / 3;
    case 'kousei': return 1 / 5;
    case 'shiki': case 'saku': return 1 / 10;
    case 'douon': return (lv === '3' || lv === '4') ? 1 / 5 : 0;
  }
  return 0;
}
function kdBelow(lv){ return KK_LEVELS[lv].below; }
// その級の本番で：大問ごとの予想正答率・予想得点・合格可能性
function kdPredict(est, lv){
  const cfg = KK_LEVELS[lv], below = kdBelow(lv);
  const fmax = cfg.max || 200, line = fmax * cfg.pass - 0.5, daySd = KD_DAY_SD * fmax / 200; // 8級は150点満点
  const secsAt = theta => cfg.sections.map(s => {
    const g = KD_SEC_GENRE[s.key];
    const d = est.delta[g] ? est.delta[g].v : 0;
    const c = kdSecGuess(lv, s.key);
    const p = 0.7 * kdProb(theta + d, lv, g, c) + 0.3 * kdProb(theta + d, below, g, c);
    return { key:s.key, g, pts:s.pts, n:s.full, p };
  });
  let pass = 0;
  est.post.grid.forEach((t, i) => {
    const w = est.post.wts[i];
    if(w < 1e-5) return;
    const ss = secsAt(t);
    const m = ss.reduce((a, x) => a + x.pts * x.n * x.p, 0);
    const v = ss.reduce((a, x) => a + x.pts * x.pts * x.n * x.p * (1 - x.p), 0) + daySd * daySd;
    pass += w * kkPhi((m - line) / Math.sqrt(v));
  });
  const secs = secsAt(est.theta);
  return { lv, pass, score:secs.reduce((a, x) => a + x.pts * x.n * x.p, 0), secs };
}
function kdRank(p){ const pct = p * 100; return pct >= 80 ? 'A' : pct >= 60 ? 'B' : pct >= 40 ? 'C' : pct >= 20 ? 'D' : 'E'; }
function kdPct(p){ return Math.max(1, Math.min(99, Math.round(p * 100))); }
// 判定級・次の目標・課題・3つの力・ジャンルの印
function kdJudgeAll(est){
  const pred = {}, pass = {};
  KD_EXAM_LVS.forEach(l => { pred[l] = kdPredict(est, l); pass[l] = pred[l].pass; });
  let level = null;
  for(const l of KD_EXAM_LVS){ if(pass[l] >= KD_PASS_OK) level = l; else break; }
  const target = level == null ? KD_EXAM_LVS[0] : (KD_EXAM_LVS[KD_EXAM_LVS.indexOf(level) + 1] || null);
  const focus = target || '2';
  // ジャンルごと（focus の級の本番の形で）
  const byG = {};
  pred[focus].secs.forEach(s => {
    if(!KD_G[s.key]) return; // その級だけの大問は、課題の一覧には出さない（予想得点には入っている）
    const b = byG[s.g] || (byG[s.g] = { max:0, got:0 });
    b.max += s.pts * s.n; b.got += s.pts * s.n * s.p;
  });
  const genres = KD_GENRES.map(G => {
    const d = est.delta[G.key];
    const b = byG[G.key];
    const rate = b ? b.got / b.max : null;
    // 印：模擬受験者で確かめた基準（docs の8章）。テスト36問だけでは苦手の印はほとんどつかず、ふだんの記録が増えるとつく
    const mark = d.w < KD_MIN_W ? 'none' : (d.v < -0.4 && d.pneg >= 0.85) ? 'weak' : (d.v > 0.4 && d.pneg <= 0.15) ? 'strong' : 'ok';
    const gap = b ? Math.max(0, b.max * KD_GOAL_RATE - b.got) : 0;
    return { key:G.key, name:G.name, power:G.power, delta:d.v, se:d.se, w:d.w, pneg:d.pneg, mark, rate, max:b ? b.max : 0, gap };
  });
  const tasks = genres.filter(g => g.max > 0 && g.gap >= 1).sort((a, b) => b.gap - a.gap).slice(0, 3);
  const powers = KD_POWERS.map(P => {
    const gs = genres.filter(g => g.power === P.key && g.max > 0);
    const max = gs.reduce((a, g) => a + g.max, 0);
    return { key:P.key, name:P.name, icon:P.icon, rate: max ? gs.reduce((a, g) => a + g.rate * g.max, 0) / max : null };
  });
  return { pred, pass, level, target, focus, genres, tasks, powers };
}

/* ---------- 問題バンク（全級の問題を、字の級とジャンルつきで） ---------- */
const KD_CACHE = {};     // 級 → その級で組み立てた { items, pool, w2 }
let KD_BANK = null;      // { all:{キー→問題}, byGL:{ジャンル:{字の級:[問題]}} }
// 漢検対策モードの「今の級」を lv にする（組み立てた問題はとっておいて使い回す）
function kdUse(lv){
  kkSetLevel(lv);
  const c = KD_CACHE[lv];
  if(c){ KK_ITEMS = c.items; KK_POOL = c.pool; KK_WORDS2 = c.w2; return; }
  KK_ITEMS = null; KK_POOL = null;
  kkBuild();
  KD_CACHE[lv] = { items:KK_ITEMS, pool:KK_POOL, w2:KK_WORDS2 };
}
function kdUserLv(){ const st = loadStats(); return (st.kankenLv && KK_LEVELS[st.kankenLv]) ? st.kankenLv : '3'; }
function kdStrip(s){ return String(s || '').replace(/<[^>]+>/g, ''); }
// 問題の中で「答えるのに必要な言葉」
function kdTextOf(it){
  switch(it.sec){
    case 'yomi': case 'yoji': return it.word || '';
    case 'kaki': return it.target || '';
    case 'taigi': return (it.word || '') + (it.target || '');
    case 'okuri': case 'douon': return it.ansText || '';
    case 'goji': return (it.target || '') + String(it.ansText || '').split('→').pop();
    case 'bushu': return it.kanji || kdStrip(it.html);
    case 'kousei': return kdStrip(it.html);
  }
  return kdStrip(it.html) + (it.ansText || '');
}
// 問題の字の級（いちばん上の級の字。9級以下は「9」）
function kdLevelOfItem(it){
  let mx = KK_LV_ORDER.indexOf('9');
  for(const c of kdTextOf(it)){
    if(!kkIsKanji(c) || c === '々') continue;
    const i = KK_LV_ORDER.indexOf(kkLevelOf(c));
    if(i > mx) mx = i;
  }
  return KK_LV_ORDER[mx];
}
function kdGuessOf(it){ return it.type === 'choice' ? 1 / ((it.opts && it.opts.length > 1) ? it.opts.length : 4) : 0; }
function kdUsable(it){ return !!KD_G[it.sec] && !it.shiki && !it.saku && it.sub !== 'mean'; }
function kdBuildBank(){
  if(KD_BANK) return KD_BANK;
  const keep = kdUserLv();
  const all = {}, byG = {}, seen = new Set();
  KD_GENRES.forEach(g => { byG[g.key] = {}; KD_LVS.forEach(L => byG[g.key][L] = []); });
  KD_EXAM_LVS.forEach(lv => {
    kdUse(lv);
    Object.keys(KK_ITEMS).forEach(id => {
      const it = KK_ITEMS[id];
      if(!kdUsable(it)) return;
      // 同じ問題がいくつもの級に入っているときは、いちばん下の級で組み立てたもの（その級の本番の形）を使う
      const sig = it.sec + '|' + kdStrip(it.html || (it.goji && it.goji.s)) + '|' + (it.ansText || '') + '|' + (it.prompt || '');
      if(seen.has(sig)) return;
      seen.add(sig);
      const e = { key:lv + '|' + id, lv, id, g:it.sec, L:kdLevelOfItem(it), c:kdGuessOf(it) };
      all[e.key] = e;
      byG[e.g][e.L].push(e);
    });
  });
  kdUse(keep);
  KD_BANK = { all, byGL:byG };
  return KD_BANK;
}

/* ---------- 判定の材料（ふだんの記録＋過去の診断テスト） ---------- */
function kdRecency(t, now){ return Math.pow(0.5, Math.max(0, (now - (t || now)) / 864e5) / KD_HALF_LIFE); }
function kdHistObs(st, now){
  const out = [];
  KD_EXAM_LVS.forEach(lv => {
    const k = st[KK_LEVELS[lv].store];
    if(!k || !k.hist || !KD_CACHE[lv]) return;
    const items = KD_CACHE[lv].items;
    Object.keys(k.hist).forEach(id => {
      const h = k.hist[id], it = items[id];
      if(!it || !h || !h.t || !KD_G[it.sec] || it.shiki || it.saku) return;
      const L = kdLevelOfItem(it), c = kdGuessOf(it);
      const per = Math.min(1, KD_ITEM_WMAX / h.t) * kdRecency(h.last, now);
      const ok = Math.min(h.c || 0, h.t);
      if(ok) out.push({ L, g:it.sec, y:1, w:per * ok, c, src:'hist' });
      if(h.t - ok) out.push({ L, g:it.sec, y:0, w:per * (h.t - ok), c, src:'hist' });
    });
  });
  return out;
}
function kdTestObs(st, now){
  const out = [], bank = kdBuildBank();
  ((st.kankenDiag && st.kankenDiag.tests) || []).forEach(T => {
    const r = kdRecency(T.t, now);
    (T.items || []).forEach(([key, y]) => { const e = bank.all[key]; if(e) out.push({ L:e.L, g:e.g, y:y ? 1 : 0, w:r, c:e.c, src:'test' }); });
  });
  return out;
}
function kdDiag(st){
  if(!st.kankenDiag || typeof st.kankenDiag !== 'object') st.kankenDiag = {};
  if(!Array.isArray(st.kankenDiag.tests)) st.kankenDiag.tests = [];
  return st.kankenDiag;
}
function kdPriorMean(grade){ const g = KD_GRADES.find(x => x.k === (grade || '')) || KD_GRADES[KD_GRADES.length - 1]; return KD_B[g.lv] + 0.5; }
// 今の判定（すべての材料から）
function kdCurrent(){
  kdBuildBank();
  const st = loadStats(), D = kdDiag(st), now = Date.now();
  const hist = kdHistObs(st, now), test = kdTestObs(st, now);
  const obs = hist.concat(test);
  const est = kdEstimate(obs, kdPriorMean(D.grade));
  const nG = KD_GENRES.filter(g => est.delta[g.key].w >= 2).length;
  return { est, obs, nHist:hist.length ? Math.round(hist.reduce((a, o) => a + o.w, 0)) : 0, nHistRaw:kdHistCount(st),
    nTests:D.tests.length, last:D.tests[D.tests.length - 1] || null, ready: est.w >= 15 && nG >= 5 };
}
function kdHistCount(st){
  let n = 0;
  KD_EXAM_LVS.forEach(lv => { const k = st[KK_LEVELS[lv].store]; if(k && k.hist) Object.keys(k.hist).forEach(id => n += (k.hist[id].t || 0)); });
  return n;
}

/* ---------- 診断テストの出題（答えに合わせて字の級を変える） ---------- */
// T＝{ prior, obs, picked:[問題], used:Set, avoid:Set, order }。次の問題を返す（なければ null）
/* 出すジャンル：学年をえらんだときは、その学年のめやすの級と一つ上の級の本番に出るジャンルだけ
   （小学3年生に誤字訂正や四字熟語を出しても、つまずくだけで判定の役に立たないため）。えらばないときは全ジャンル */
function kdGenresFor(grade){
  const bank = kdBuildBank();
  const g = KD_GRADES.find(x => x.k === (grade || ''));
  let keys = null;
  if(g && g.k){
    const i = KD_EXAM_LVS.indexOf(g.lv);
    keys = new Set();
    KD_EXAM_LVS.slice(i, i + 2).forEach(lv => KK_LEVELS[lv].sections.forEach(s => { if(KD_G[s.key]) keys.add(s.key); }));
  }
  return KD_GENRES.filter(x => (!keys || keys.has(x.key)) && KD_LVS.some(L => bank.byGL[x.key][L].length));
}
function kdPickItem(T, rnd){
  rnd = rnd || Math.random;
  const bank = kdBuildBank();
  const genres = kdGenresFor(T.grade);
  const total = genres.length * KD_PER_GENRE;
  const i = T.picked.length;
  if(i >= total) return null;
  const per = genres.length;
  if(i % per === 0){ T.order = genres.map(g => g.key); for(let a = T.order.length - 1; a > 0; a--){ const b = Math.floor(rnd() * (a + 1)); [T.order[a], T.order[b]] = [T.order[b], T.order[a]]; } }
  const g = T.order[i % per];
  const theta = kdPost(KD_GRID, T.prior, KD_THETA_SD, T.obs, 0).mean;
  // 正解の確率がほぼ50％になる字の級（その子についていちばん情報が多い）。最初の1周は誤差が大きいので±1級ゆらす
  let order = KD_LVS.slice().sort((a, b) => Math.abs(KD_B[a] + KD_G[g].d - theta) - Math.abs(KD_B[b] + KD_G[g].d - theta));
  if(i < per){
    const bi = KD_LVS.indexOf(order[0]);
    const j = Math.max(0, Math.min(KD_LVS.length - 1, bi + Math.floor(rnd() * 3) - 1));
    order = [KD_LVS[j]].concat(order.filter(L => L !== KD_LVS[j]));
  }
  for(const L of order){
    let c = bank.byGL[g][L].filter(e => !T.used.has(e.key) && !T.avoid.has(e.key));
    if(!c.length) c = bank.byGL[g][L].filter(e => !T.used.has(e.key));
    if(!c.length) continue;
    const e = c[Math.floor(rnd() * c.length)];
    T.used.add(e.key); T.picked.push(e);
    return e;
  }
  return null;
}
function kdTotal(grade){ return kdGenresFor(grade).length * KD_PER_GENRE; }

/* ================= 画面 ================= */
let kdT = null;          // 診断テストの状態
let kdLastResult = null; // 直前のテストの「まちがえた問題」
// 漢検対策のメニューに出すカード（記録を読むだけ。重い計算はしない）
function kdMenuCard(){
  let last = null;
  try{ const D = (loadStats().kankenDiag || {}); last = (D.tests || [])[(D.tests || []).length - 1] || null; }catch(e){}
  const sum = last
    ? `<div class="kd-mini">前回の診断（${kkDateStr(last.t)}）：<b>${last.level ? KD_LV_NAME[last.level] + ' 合格レベル' : KD_LV_NAME[KD_EXAM_LVS[0]] + 'をめざして練習中'}</b>${last.target ? `　次の目標 ${KD_LV_NAME[last.target]}（合格可能性 ${kdPct(last.pass[last.target])}%）` : ''}</div>`
    : `<div class="kd-mini kk-sub">24〜36問（約10〜15分）で、今の級と、課題のあるジャンルを判定します。</div>`;
  return `<div class="card kd-card">
    <h3 class="section" style="margin-top:0">🧭 実力診断：今、何級くらい？</h3>
    ${sum}
    <div class="btn-row">
      <button class="btn" onclick="kdShowStart()">診断テストを受ける</button>
      <button class="btn secondary" onclick="kdShowTop()">くわしい結果を見る</button>
    </div>
  </div>`;
}
function kdLoading(msg, fn){
  kkInjectCss(); kdInjectCss();
  screen.innerHTML = `<div class="card"><p>⏳ ${kkEsc(msg)}</p></div>`;
  setTimeout(() => { try{ fn(); }catch(e){ console.error(e); screen.innerHTML = `<div class="card"><p>実力診断を準備できませんでした。</p><div class="btn-row"><button class="btn secondary" onclick="kdBack()">もどる</button></div></div>`; } }, 30);
}
function kdBack(){ kdT = null; kdUse(kdUserLv()); kkShowMenu(); }

// 診断の結果画面（今の判定）
function kdShowTop(){
  kdLoading('問題を準備しています…', () => {
    const cur = kdCurrent();
    kdUse(kdUserLv());
    if(!cur.ready){
      screen.innerHTML = `<div class="card kd-hero">
        <h2 class="kk-title">🧭 漢検 実力診断</h2>
        <p>まだ判定できるだけの答えがありません${cur.nHistRaw ? `（ふだんの記録 ${cur.nHistRaw}問）` : ''}。</p>
        <p class="kk-sub">診断テスト（24〜36問・約10〜15分）を受けると、今の級と、課題のあるジャンルがわかります。</p>
        <div class="btn-row"><button class="btn" onclick="kdShowStart()">診断テストを受ける</button><button class="btn secondary" onclick="kdBack()">もどる</button></div>
      </div>`;
      window.scrollTo(0, 0);
      return;
    }
    kdRenderResult(cur, null);
  });
}

function kdShowStart(){
  kkInjectCss(); kdInjectCss();
  const st = loadStats(), D = kdDiag(st);
  screen.innerHTML = `<div class="card">
    <h3 class="section" style="margin-top:0">🧭 実力診断テスト</h3>
    <ul class="kk-rules">
      <li>読み・書き取り・部首などのジャンルから4問ずつ。学年をえらぶと、その学年に合うジャンルだけを出します（小学3年生は6ジャンル・<b>24問</b>・約10分／中学生以上は9ジャンル・<b>36問</b>・約15分）。</li>
      <li>8級〜2級の問題がまざって出ます。答えに合わせて、問題のむずかしさが変わります（むずかしい問題が出たら、力がついている証拠）。</li>
      <li>答え合わせは最後にまとめて行います。わからないときは「わからない」を押してください（当てずっぽうより正確に判定できます）。</li>
      <li>手書きの問題は1字ずつ書いて「決定」。</li>
    </ul>
    <div class="kd-grade"><span>学年（はじめの問題のむずかしさに使います）：</span>
      ${KD_GRADES.map(g => `<label><input type="radio" name="kdGrade" value="${g.k}" ${g.k === (D.grade || '') ? 'checked' : ''}> ${g.name}</label>`).join('')}
    </div>
    <div class="btn-row"><button class="btn" id="kdBeginBtn" onclick="kdBegin()">はじめる</button><button class="btn secondary" onclick="kdBack()">もどる</button></div>
  </div>`;
  if(kkFinePointer()) setTimeout(() => { try{ document.getElementById('kdBeginBtn').focus(); }catch(e){} }, 30);   // パソコンはEnterで始められる
  window.scrollTo(0, 0);
}
function kdBegin(){
  const r = document.querySelector('input[name="kdGrade"]:checked');
  const grade = r ? r.value : '';
  const st = loadStats(), D = kdDiag(st);
  D.grade = grade; saveStats(st);
  kdLoading('問題を準備しています…', () => {
    kdBuildBank();
    const avoid = new Set();
    D.tests.slice(-2).forEach(T => (T.items || []).forEach(([k]) => avoid.add(k)));
    kdT = { grade, prior:kdPriorMean(grade), obs:[], picked:[], used:new Set(), avoid, order:null, res:[], wrong:[], right:[], start:Date.now(), total:kdTotal(grade) };
    kdNext();
  });
}
function kdNext(){
  const T = kdT;
  if(!T) return;
  const e = kdPickItem(T);
  if(!e){ kdFinishTest(); return; }
  kdUse(e.lv);
  const q = kkMakeQ(e.id);
  T.cur = { e, q };
  const n = T.picked.length;
  screen.innerHTML = `
    <div class="kk-mockbar">
      <span>🧭 実力診断　${n}／${T.total}</span>
      <button class="kk-quit" onclick="kdQuit()">中断</button>
    </div>
    <div class="kk-mockprog"><i style="width:${(n - 1) / T.total * 100}%"></i></div>
    <div class="card" id="kkQCard"></div>
    <div class="btn-row kk-mocknav">${kkFinePointer() ? '<span class="kk-keyguide">⌨️ 数字キーで選んでEnter／何も入れずにEnterで「わからない」</span>' : ''}<button class="btn secondary" id="kkSkipBtn" onclick="kdDontKnow()">わからない</button></div>`;
  kkMountQuestion(q, { mode:'mock', onAnswer:kdAnswered }, document.getElementById('kkQCard'));
  // 診断では級ごとの大問番号は出さず、ジャンル名だけ
  const h = document.querySelector('#kkQCard .kk-secname'); if(h) h.textContent = KD_G[e.g].name;
  window.scrollTo(0, 0);
}
function kdDontKnow(){
  if(!kkQ || kkQ.answered || !kdT) return;
  kkFinish({ correct:false, given:'わからない' });
}
function kdAnswered(res){
  const T = kdT;
  if(!T || !T.cur) return;
  const { e, q } = T.cur;
  const c = q.choices ? 1 / q.choices.length : e.c;
  const y = res.correct ? 1 : 0;
  T.obs.push({ L:e.L, g:e.g, y, w:1, c });
  T.res.push([e.key, y]);
  // 結果で見直せるように、問題そのものを取っておく（診断は級をまたいで出すので、id ではなく問題を持つ）
  (y ? T.right : T.wrongIt = T.wrongIt || []).push({ it:q.it, given:res.given ? kkEsc(res.given) : '', tag:`${KD_G[e.g].name}・${KD_LV_NAME[e.L]}` });
  if(!y){
    const it = q.it;
    T.wrong.push({ g:e.g, L:e.L, q:kdStrip(it.goji ? it.goji.s : it.html) || kdStrip(it.prompt), a:it.ansText || (it.ans ? it.ans.join('／') : ''), given:res.given || '' });
  }
  T.cur = null;
  setTimeout(kdNext, kkQ && kkQ.it.type === 'choice' ? 250 : 100);
}
function kdQuit(){
  if(confirm('実力診断を中断しますか？（記録は残りません）')) kdBack();
}
function kdFinishTest(){
  const T = kdT;
  kdT = null;
  const st = loadStats(), D = kdDiag(st);
  const rec = { t:Date.now(), grade:T.grade, n:T.res.length, mins:Math.round((Date.now() - T.start) / 60000), items:T.res };
  D.tests.push(rec);
  saveStats(st);
  kdLoading('判定しています…', () => {
    const cur = kdCurrent();
    const J = kdJudgeAll(cur.est);
    // 判定の要約もテストの記録に残す（メニューのカード・前回からの変化に使う）
    const st2 = loadStats(), D2 = kdDiag(st2), last = D2.tests[D2.tests.length - 1];
    if(last && last.t === rec.t){
      last.theta = +cur.est.theta.toFixed(3); last.se = +cur.est.se.toFixed(3);
      last.level = J.level; last.target = J.target;
      last.pass = {}; KD_EXAM_LVS.forEach(l => last.pass[l] = +J.pass[l].toFixed(3));
      last.score = T.res.filter(x => x[1]).length;
    }
    if(D2.tests.length > 20) D2.tests = D2.tests.slice(-20);
    saveStats(st2);
    kdUse(kdUserLv());
    kdLastResult = { t:rec.t, wrong:T.wrong, wrongIt:T.wrongIt || [], right:T.right, score:rec.score != null ? rec.score : T.res.filter(x => x[1]).length, n:T.res.length };
    kdRenderResult(cur, kdLastResult, J);
  });
}

// 結果の表示
function kdRenderResult(cur, fresh, J){
  J = J || kdJudgeAll(cur.est);
  const est = cur.est;
  const verdict = J.level
    ? `あなたの今の力：<b class="kd-lv">${KD_LV_NAME[J.level]}</b> 合格レベル`
    : `あなたの今の力：<b class="kd-lv">5級</b> をめざして練習中`;
  const tg = J.target
    ? `次の目標：<b>${KD_LV_NAME[J.target]}</b>（合格可能性 <b>${kdPct(J.pass[J.target])}%</b>・<span class="kk-rank kk-rank-${kdRank(J.pass[J.target])}">${kdRank(J.pass[J.target])}判定</span>）`
    : `2級も合格レベルです。ここからは、まちがえた問題をつぶして、確実にしましょう。`;
  const ladder = KD_EXAM_LVS.slice().reverse().map(l => {
    const p = J.pass[l], pct = kdPct(p), rk = kdRank(p);
    const tag = l === J.level ? '<span class="kd-tag">判定級</span>' : l === J.target ? '<span class="kd-tag kd-tag-next">次の目標</span>' : '';
    return `<div class="kd-row${l === J.level ? ' kd-on' : ''}"><span class="kd-lname">${KD_LV_NAME[l]}</span>
      <span class="kd-lbar"><i class="kd-r${rk}" style="width:${pct}%"></i></span>
      <span class="kd-lpct">${pct}%</span><span class="kk-rank kk-rank-${rk}">${rk}</span><span class="kd-tagslot">${tag}</span></div>`;
  }).join('');
  const src = [];
  if(cur.nTests) src.push(`診断テスト ${cur.nTests}回`);
  if(cur.nHistRaw) src.push(`ふだんの記録 ${cur.nHistRaw}問`);
  const fname = KD_LV_NAME[J.focus];
  const markHtml = g => g.mark === 'weak' ? '<span class="kd-mk kd-weak">🔴 苦手</span>' : g.mark === 'strong' ? '<span class="kd-mk kd-strong">🟢 得意</span>' : g.mark === 'none' ? '<span class="kd-mk kd-none">⚪ データ不足</span>' : '';
  const cause = g => {
    if(g.mark === 'weak') return `下の級の字でも落としやすく、<b>形式・解き方</b>に課題がありそうです。分野別対策で、この分野の問題の解き方に慣れましょう。`;
    if(g.mark === 'none' || g.w < KD_FEW_W) return `配点が大きいので、のばすと点数に効きます。まだ答えが少ないので、原因（${fname}の字を覚えていないのか、形式が苦手なのか）までは見分けられません。この分野を10問ほど解くと見分けられます。`;
    return `この分野が特に苦手というより、<b>${fname}の字そのもの</b>がまだ定着していないのが主な原因です。${fname}の字を使った問題を重ねて練習しましょう。`;
  };
  const tasks = J.tasks.length ? J.tasks.map((g, i) => `<div class="kd-task">
      <div class="kd-task-h"><b>${i + 1}. ${kkEsc(g.name)}</b>${markHtml(g)}<span class="kd-gap">伸びしろ ＋${Math.round(g.gap)}点</span></div>
      <div class="kk-sub">予想正答率 ${Math.round(g.rate * 100)}%（目標 ${Math.round(KD_GOAL_RATE * 100)}%・この分野は${g.max}点ぶん）</div>
      <div class="kd-cause">${cause(g)}</div>
      ${KK_LEVELS[J.focus].sections.some(s => s.key === g.key) ? `<button class="btn secondary kd-go" onclick="kdGoPractice('${J.focus}','${g.key}')">⚔️ ${fname}の「${kkEsc(g.name)}」を練習する</button>` : ''}
    </div>`).join('')
    : `<p>どの分野も目標の正答率に届いています。模擬試験で本番の形に慣れておきましょう。</p>`;
  const powers = J.powers.map(P => `<div class="kd-prow"><span class="kd-pname">${P.icon} ${P.name}</span>
      <span class="kd-lbar"><i style="width:${P.rate == null ? 0 : Math.round(P.rate * 100)}%"></i><b style="left:${Math.round(KK_LEVELS[J.focus].pass * 100)}%"></b></span>
      <span class="kd-lpct">${P.rate == null ? '—' : Math.round(P.rate * 100) + '%'}</span></div>`).join('');
  const gtable = J.genres.map(g => `<tr><td>${kkEsc(g.name)}</td><td>${markHtml(g) || '<span class="kk-sub">ふつう</span>'}</td>
      <td class="kk-num">${g.rate == null ? '—' : Math.round(g.rate * 100) + '%'}</td><td class="kk-num">${Math.round(g.w)}</td></tr>`).join('');
  // ジャンル×字の級の表（実際の正答率。重みつき）
  const cell = {};
  cur.obs.forEach(o => { const k = o.g + '|' + o.L; const c = cell[k] || (cell[k] = { w:0, y:0 }); c.w += o.w; c.y += o.w * o.y; });
  const heat = `<table class="kd-heat"><tr><th></th>${KD_LVS.map(L => `<th>${L === '9' ? '9級↓' : KD_LV_NAME[L].replace('級', '')}</th>`).join('')}</tr>
    ${KD_GENRES.map(G => `<tr><th>${kkEsc(G.name)}</th>${KD_LVS.map(L => { const c = cell[G.key + '|' + L]; if(!c || c.w < 0.5) return '<td class="kd-h0">—</td>'; const r = c.y / c.w; return `<td style="background:hsl(${Math.round(r * 120)},65%,${c.w < 2 ? 88 : 78}%)">${Math.round(r * 100)}%<small>${Math.round(c.w)}</small></td>`; }).join('')}</tr>`).join('')}</table>`;
  // 前回からの変化
  const st = loadStats(), tests = kdDiag(st).tests.filter(T => T.pass);
  const histList = tests.slice(-6).reverse().map(T => `<li>${kkDateStr(T.t)}　${T.level ? KD_LV_NAME[T.level] + ' 合格レベル' : KD_LV_NAME[KD_EXAM_LVS[0]] + 'をめざして練習中'}${T.target ? `　→ ${KD_LV_NAME[T.target]} ${kdPct(T.pass[T.target])}%` : ''}${T.score != null ? `　<span class="kk-sub">（${T.score}／${T.n}問正解）</span>` : ''}</li>`).join('');
  const wrongOld = fresh && fresh.wrong.length ? `<details class="kd-wrong"><summary>まちがえた問題と正解（${fresh.wrong.length}問）</summary><ul>${fresh.wrong.map(w => `<li><span class="kk-sub">${kkEsc(KD_G[w.g].name)}・${KD_LV_NAME[w.L]}</span><br>${kkEsc(w.q)}<br>正解：<b>${kkEsc(w.a)}</b>${w.given ? `　<span class="kk-sub">あなたの答え：${kkEsc(w.given)}</span>` : ''}</li>`).join('')}</ul></details>` : '';
  // 見直し：まちがえた問題・正解した問題を、解説つきで（解説は「📖 解説を見る」で開く）
  const wrong = fresh && fresh.wrongIt && fresh.wrongIt.length
    ? `<details class="kd-wrong"><summary>まちがえた問題と正解（${fresh.wrongIt.length}問）</summary><ul class="kk-wlist">${fresh.wrongIt.map(x => kkWrongLi(x.it, x.given, x.tag)).join('')}</ul></details>`
    : wrongOld;
  const right = fresh && fresh.right && fresh.right.length
    ? `<details class="kd-wrong"><summary>⭕ 正解した問題（${fresh.right.length}問）</summary><ul class="kk-wlist kk-oklist">${fresh.right.map(x => kkWrongLi(x.it, x.given, x.tag)).join('')}</ul></details>` : '';
  screen.innerHTML = `
    <div class="card kd-hero">
      <h2 class="kk-title">🧭 漢検 実力診断の結果</h2>
      ${fresh ? `<div class="kk-sub">今回のテスト：${fresh.n}問中 ${fresh.score}問正解</div>` : ''}
      <div class="kd-verdict">${verdict}</div>
      <div class="kd-next">${tg}</div>
      <div class="kd-ladder">${ladder}</div>
      <div class="kk-sub">級ごとの「本番で合格ラインをこえる確率」です。誤差の目安：±${(est.se / (KD_B['3'] - KD_B['4'])).toFixed(1)}級${est.se > 0.45 ? '（問題をもう少し解くと、はっきりします）' : ''}。<br>判定のもと：${src.join('＋') || '—'}（新しい答えほど重く数えています）</div>
    </div>
    <div class="card">
      <h3 class="section" style="margin-top:0">📌 課題（${fname}の本番で、あと何点のばせるか）</h3>
      ${tasks}
    </div>
    <div class="card">
      <h3 class="section" style="margin-top:0">📊 3つの力（${fname}の問題での予想正答率）</h3>
      ${powers}
      <div class="kk-sub">縦の線は合格ライン（${Math.round(KK_LEVELS[J.focus].pass * 100)}%）。</div>
    </div>
    <div class="card">
      <h3 class="section" style="margin-top:0">🗂 ジャンル別</h3>
      <table class="kd-gt"><tr><th>ジャンル</th><th>得意・苦手</th><th>${fname}の予想</th><th>答えた数</th></tr>${gtable}</table>
      <div class="kk-sub">「得意・苦手」は、全体の力とくらべてのものです。「答えた数」は新しい答えほど重く数えた数です。</div>
      <details class="kd-hd"><summary>ジャンル×字の級の正答率（実際の答えから）</summary>${heat}
        <div class="kk-sub">同じジャンルで、下の級の字でも落としている → 形式・解き方の課題。どのジャンルでも上の級の字で落としている → その級の字をまだ覚えていない。</div></details>
      ${wrong}
      ${right}
    </div>
    ${histList ? `<div class="card"><h3 class="section" style="margin-top:0">🕒 これまでの診断</h3><ul class="kk-hist">${histList}</ul></div>` : ''}
    <div class="btn-row">
      <button class="btn" onclick="kdShowStart()">${cur.nTests ? 'もう一度診断テストを受ける' : '診断テストを受ける'}</button>
      <button class="btn secondary" onclick="kdCopy()">結果を文字でコピー</button>
      <button class="btn secondary" onclick="kdBack()">漢検対策へもどる</button>
    </div>`;
  kdCopyText = kdSummaryText(J, cur);
  window.scrollTo(0, 0);
}
let kdCopyText = '';
function kdSummaryText(J, cur){
  const d = new Date();
  const lines = [`【漢検 実力診断】${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`,
    `判定級：${J.level ? KD_LV_NAME[J.level] + ' 合格レベル' : KD_LV_NAME[KD_EXAM_LVS[0]] + 'をめざして練習中'}`,
    J.target ? `次の目標：${KD_LV_NAME[J.target]}（合格可能性 ${kdPct(J.pass[J.target])}%・${kdRank(J.pass[J.target])}判定）` : '次の目標：なし（2級も合格レベル）',
    `級ごとの合格可能性：${KD_EXAM_LVS.map(l => `${KD_LV_NAME[l]} ${kdPct(J.pass[l])}%`).join('／')}`,
    `課題：${J.tasks.map(g => `${g.name}（＋${Math.round(g.gap)}点）`).join('、') || 'なし'}`,
    `苦手：${J.genres.filter(g => g.mark === 'weak').map(g => g.name).join('、') || 'なし'}　得意：${J.genres.filter(g => g.mark === 'strong').map(g => g.name).join('、') || 'なし'}`,
    `漢字力θ ${cur.est.theta.toFixed(2)}（±${cur.est.se.toFixed(2)}）`];
  return lines.join('\n');
}
function kdCopy(){
  const t = kdCopyText;
  const ok = () => alert('結果をコピーしました。');
  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, () => prompt('この文をコピーしてください', t));
  else prompt('この文をコピーしてください', t);
}
// 課題の分野の、分野別対策へ（その級に切りかえて）
function kdGoPractice(lv, sec){
  const st = loadStats(); st.kankenLv = lv; saveStats(st);
  kdUse(lv);
  kkStartPractice(sec);
}

function kdInjectCss(){
  if(document.getElementById('kdCss')) return;
  const s = document.createElement('style');
  s.id = 'kdCss';
  s.textContent = `
  .kd-card .kd-mini{margin:4px 0 8px;}
  .kd-verdict{font-size:1.15rem;margin:10px 0 4px;}
  .kd-verdict .kd-lv{font-size:1.5rem;color:var(--accent2);}
  .kd-next{margin-bottom:10px;}
  .kd-ladder{margin:8px 0;}
  .kd-row,.kd-prow{display:flex;align-items:center;gap:8px;margin:5px 0;font-size:.9rem;}
  .kd-row.kd-on{font-weight:bold;}
  .kd-lname{width:4.5em;flex:none;}
  .kd-pname{width:8.5em;flex:none;}
  .kd-lbar{flex:1;height:14px;background:rgba(127,127,127,.18);border-radius:99px;overflow:hidden;position:relative;}
  .kd-lbar i{display:block;height:100%;background:var(--accent2);border-radius:99px;}
  .kd-lbar i.kd-rA{background:#27ae60;} .kd-lbar i.kd-rB{background:#7cb342;} .kd-lbar i.kd-rC{background:#f1c40f;} .kd-lbar i.kd-rD{background:#e67e22;} .kd-lbar i.kd-rE{background:#e74c3c;}
  .kd-lbar b{position:absolute;top:-2px;bottom:-2px;width:2px;background:#c0392b;}
  .kd-lpct{width:3em;text-align:right;flex:none;}
  .kd-tagslot{width:5.2em;flex:none;}
  .kd-tag{font-size:.72rem;white-space:nowrap;background:var(--accent2);color:#fff;border-radius:99px;padding:1px 8px;}
  .kd-tag-next{background:#e67e22;}
  .kd-task{border:1px solid rgba(127,127,127,.25);border-radius:10px;padding:10px 12px;margin:8px 0;}
  .kd-task-h{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
  .kd-gap{margin-left:auto;font-weight:bold;color:#e67e22;}
  .kd-cause{margin:6px 0;font-size:.9rem;}
  .kd-go{margin-top:4px;}
  .kd-mk{font-size:.78rem;}
  .kd-gt,.kd-heat{border-collapse:collapse;width:100%;font-size:.85rem;}
  .kd-gt td,.kd-gt th{padding:4px 6px;border-bottom:1px solid rgba(127,127,127,.2);text-align:left;}
  .kd-heat{margin-top:6px;font-size:.75rem;}
  .kd-heat th,.kd-heat td{padding:3px 2px;text-align:center;border:1px solid rgba(127,127,127,.2);}
  .kd-heat td{color:#222;}
  .kd-heat td small{display:block;font-size:.62rem;opacity:.7;}
  .kd-heat .kd-h0{color:#aaa;}
  .kd-hd,.kd-wrong{margin-top:10px;}
  .kd-wrong li{margin:6px 0;}
  .kd-grade{margin:10px 0;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;}
  .kd-grade label{white-space:nowrap;}`;
  document.head.appendChild(s);
}
