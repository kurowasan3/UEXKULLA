// 学ぶ：概念・構造／生命現象／因果・システム／数理・法則／実験・解析／配列・研究 を概念データベースで結ぶ
//   #learn                 入口（6つの領域と、苦手な概念の次の一歩）
//   #learn=concepts        概念の一覧（科目ごと・理解度つき・前提のつながり）
//   #learn=concept/<ID>    概念のページ（定義・詳細・前提・関連・教材・問題・出典・学習経路）
//   #learn=weak            苦手な概念と前提の不足の分析
//   #learn=dg|anim|net|law|lab|data|seq[/<ID>]  各教材（js/learn/*.js を必要なときに読む）
import { loadLearn, learnData, conceptMastery, level, LEVEL_NAME, ancestors, dependents, weakness, pathForConcepts } from './core.js';
import { setCtx, C, $, $$, e, head, conceptChips, masteryChip, problemButton, bindProblems, sourcesHTML, stopAll, KIND_ROUTE, KIND_NAME } from './kit.js';
export const FILE_VERSION = '0.4.0';

const MODULES = { dg: './diagrams.js', anim: './anim.js', net: './causal.js', law: './laws.js', lab: './labs.js', data: './analysis.js', seq: './bioinfo.js' };
const ICONS = {
  node: '<circle cx="6" cy="7" r="2.5"/><circle cx="18" cy="7" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8 8l3 8M16 8l-3 8M8.5 7h7"/>',
  struct: '<circle cx="12" cy="12" r="8"/><circle cx="10" cy="11" r="3"/><path d="M15 15h2M16 8l1-1"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5 3.5-5 3.5z"/>',
  flow: '<rect x="3" y="4" width="7" height="5" rx="1.5"/><rect x="14" y="4" width="7" height="5" rx="1.5"/><rect x="8.5" y="15" width="7" height="5" rx="1.5"/><path d="M6.5 9v2.5h11V9M12 11.5V15"/>',
  law: '<path d="M4 19c4-1 5-13 8-13s4 8 8 7M4 4v16h16"/>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 15h9"/>',
  data: '<path d="M4 20V4M4 20h16"/><circle cx="8" cy="15" r="1.3"/><circle cx="12" cy="11" r="1.3"/><circle cx="16" cy="8" r="1.3"/><path d="M6 17l12-11"/>',
  seq: '<path d="M4 6h16M4 12h16M4 18h16"/><path d="M7 4v4M11 10v4M15 16v4M17 4v4"/>',
  paper: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h2"/>',
  graph: '<path d="M3 12h18M12 3v18M4 19c4-1 5-13 8-13s4 8 8 7"/>',
};
const icon = (k) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;

export async function renderLearn(view, arg, ctx) {
  setCtx(ctx);
  stopAll();
  let L = learnData();
  if (!L) {
    view.innerHTML = '<p class="muted" style="padding:40px 4px">学ぶのデータを読み込んでいます…</p>';
    try { L = await loadLearn(ctx.fetchJSON); } catch (err) { view.innerHTML = `<p class="muted" style="padding:40px 4px">学ぶのデータを読み込めませんでした（${e(err.message)}）。通信できる場所でもう一度開いてください。</p>`; return; }
  }
  const [page, ...rest] = String(arg || '').split('/');
  const key = rest.join('/') || null;
  if (MODULES[page]) {
    const mod = await import(MODULES[page]);
    mod.render(view, key);
  } else if (page === 'concepts') conceptList(view, key);
  else if (page === 'concept') conceptPage(view, key);
  else if (page === 'weak') weakPage(view);
  else if (page === 'paper') paperPage(view);
  else hub(view);
  C.math(view);
}
export function stopLearn() { stopAll(); }

// ---------------------------------------------------------------- 入口
function hub(view) {
  const L = learnData();
  const n = (k) => L[k].length;
  const W = weakness(C.state(), L).slice(0, 3);
  const card = (href, ic, title, desc, count = '') => `<a class="zk-card" href="${href}">${icon(ic)}<b>${e(title)}${count ? `<em class="zk-count">${e(count)}</em>` : ''}</b><span>${e(desc)}</span></a>`;
  view.innerHTML = `<div class="fade-in">
    <div class="kicker">UEXKULLA · 学ぶ</div>
    <h1>学ぶ</h1>
    <p class="sub">概念を中心に、構造・現象・因果・法則・実験・データ・論文をつないでいます。問題で間違えたら、その問題の「学習経路」からここへ来られます。</p>
    ${W.length ? `<section class="panel lr-next"><h2>次の一歩</h2>${W.map(w => `<a class="lr-next-row" href="#learn=concept/${e(w.id)}"><b>${e(L.cById[w.id].name)}</b>${masteryChip(w.id)}${w.gaps.length ? `<span class="muted small">前提：${w.gaps.map(g => e(L.cById[g.id].name)).join('、')}</span>` : ''}</a>`).join('')}<a class="small" href="#learn=weak">弱点の分析をすべて見る ›</a></section>` : ''}
    <h2 class="lr-area"><span>概念・構造</span></h2>
    <div class="zk-grid">${card('#learn=concepts', 'node', '概念マップ', '定義・前提・関連。理解度と次に学ぶこと', `${L.concepts.length}`)}${card('#learn=dg', 'struct', 'インタラクティブな図', '部位をタップして構造と機能を確かめ、名前・機能・位置を答える', `${n('diagrams')}枚`)}</div>
    <h2 class="lr-area"><span>生命現象</span></h2>
    <div class="zk-grid">${card('#learn=anim', 'play', 'アニメーション', '複製・転写・翻訳・分裂・代謝・活動電位を段階ごとに', `${n('anims')}本`)}</div>
    <h2 class="lr-area"><span>因果・システム</span></h2>
    <div class="zk-grid">${card('#learn=net', 'flow', '因果ネットワーク', '因子を増やす・減らす・ノックアウトして、下流の変化と理由を見る', `${n('nets')}`)}</div>
    <h2 class="lr-area"><span>数理・法則</span></h2>
    <div class="zk-grid">${card('#learn=law', 'law', '法則・原理', '式の意味・単位・導出・適用条件。値を動かしてグラフを見る', `${n('laws')}`)}${card('#graph', 'graph', 'グラフ', '式とスライダーで自由に描く')}${card('#drill', 'calc', '計算トレーニング', '希釈・確率・速度論などの計算の反復')}</div>
    <h2 class="lr-area"><span>実験・解析</span></h2>
    <div class="zk-grid">${card('#learn=lab', 'flask', '実験シミュレーター', '条件を決め、結果を予測してから実行し、解析して考察する', `${n('labs')}`)}${card('#learn=data', 'data', 'データ解析', '表とグラフ・系列の追加・回帰・パラメータ推定', `${n('datasets')}`)}</div>
    <h2 class="lr-area"><span>配列・研究</span></h2>
    <div class="zk-grid">${card('#learn=seq', 'seq', '配列解析と系統', '配列の表示・翻訳・アラインメント・BLAST の考え方・系統樹・発現データ', `${n('seqs')}`)}${card('#learn=paper', 'paper', '論文の図表を読む', '対照・統計・結果と考察・限界・代替仮説の演習')}</div>
  </div>`;
}

// ---------------------------------------------------------------- 概念の一覧
function conceptList(view, filter) {
  const L = learnData();
  const M = conceptMastery(C.state(), L);
  const subj = (c) => (C.fieldByKey(c.fields[0]) || {}).subject || 'その他';
  const groups = new Map();
  for (const c of L.concepts) { const s = subj(c); if (!groups.has(s)) groups.set(s, []); groups.get(s).push(c); }
  const cnt = { good: 0, mid: 0, weak: 0, some: 0, new: 0 };
  L.concepts.forEach(c => cnt[level(M[c.id])]++);
  view.innerHTML = `<div class="fade-in">${head('概念マップ', '学ぶ · 概念・構造', '大学生物の中心となる概念と、その前提のつながり。理解度は、その概念の問題と学ぶの課題の結果から計算します（新しい結果ほど重い）。')}
    <div class="lr-levels">${['good', 'mid', 'weak', 'some', 'new'].map(k => `<span class="lv lv-${k}">${LEVEL_NAME[k]} ${cnt[k]}</span>`).join('')}</div>
    <input class="search-input lr-filter" id="cfilter" type="search" placeholder="概念を探す（例：活動電位、Km）" aria-label="概念を探す" value="${e(filter || '')}">
    <div id="clist">${[...groups].map(([s, cs]) => `<h2>${e(s)}</h2><div class="lr-clist">${cs.map(c => `<a class="lr-crow" href="#learn=concept/${e(c.id)}" data-q="${e((c.name + c.def + c.match.join(' ')).toLowerCase())}"><span><b>${e(c.name)}</b><small class="muted">${e(c.def)}</small></span>${masteryChip(c.id)}</a>`).join('')}</div>`).join('')}</div>
  </div>`;
  const f = $('#cfilter', view);
  const apply = () => { const q = f.value.trim().toLowerCase(); $$('.lr-crow', view).forEach(a => { a.hidden = !!q && !a.dataset.q.includes(q); }); $$('#clist h2', view).forEach(h => { const box = h.nextElementSibling; h.hidden = box && [...box.children].every(x => x.hidden); }); };
  f.addEventListener('input', apply); apply();
}

// ---------------------------------------------------------------- 概念のページ
function conceptPage(view, id) {
  const L = learnData();
  const c = L.cById[id];
  if (!c) return conceptList(view);
  const M = conceptMastery(C.state(), L);
  const m = M[id];
  const fieldNames = c.fields.map(k => C.fieldByKey(k)).filter(Boolean).map(f => `${f.subject}・${f.name}`);
  const mats = Object.entries(c.uses || {}).flatMap(([k, ids]) => ids.map(i => ({ k, it: L.byId(k, i) })).filter(x => x.it));
  const deps = dependents(id, L);
  const path = pathForConcepts([id], C.state(), L);
  view.innerHTML = `<div class="fade-in">${head(c.name, `概念 · ${fieldNames.join(' / ')}`, '', '#learn=concepts', '概念マップ')}
    <div class="lr-mastery">${masteryChip(id)}<span class="muted small">${m.n ? `関係する結果 ${m.n}件${m.score != null ? `・平均 ${Math.round(m.score * 100)}%` : ''}` : 'まだ結果がありません'}</span></div>
    <section class="panel lr-def"><p class="lr-defline"><b>定義</b>　${e(c.def)}</p><p>${e(c.detail)}</p></section>
    ${c.requires.length ? `<h2>前提となる概念</h2>${conceptChips(c.requires, { withLevel: true })}` : ''}
    ${deps.length ? `<h2>この概念を前提にする概念</h2>${conceptChips(deps)}` : ''}
    ${c.related?.length ? `<h2>関連する概念</h2>${conceptChips(c.related)}` : ''}
    ${mats.length ? `<h2>教材</h2><div class="lr-mats">${mats.map(({ k, it }) => `<a class="lr-mat" href="#learn=${KIND_ROUTE[k]}/${e(it.id)}"><span class="lr-kind">${e(KIND_NAME[k])}</span><b>${e(it.title)}</b></a>`).join('')}</div>` : ''}
    ${c.problems.length ? `<h2>問題</h2><p class="muted small">この概念に結びつく問題 ${c.problems.length}問（問題のタグ・テーマから自動で対応づけ）</p>${problemButton(c.problems.slice(0, 10), '問題を解く')}` : ''}
    <h2>学習経路</h2>${pathHTML(path)}
    ${sourcesHTML(c.sources)}
  </div>`;
  bindProblems(view);
  bindPath(view);
}
export function pathHTML(steps) {
  if (!steps.length) return '<p class="muted small">この概念に結びつく教材・問題はまだありません。</p>';
  return `<ol class="lr-path">${steps.map(s => s.kind === 'problems'
    ? `<li><button class="lr-step lr-pstep" data-ids="${s.ids.join(',')}"><b>${e(s.label)}</b><small>${e(s.why)}</small></button></li>`
    : `<li><a class="lr-step" href="${s.href}"><b>${e(s.label)}</b><small>${e(s.why)}</small></a></li>`).join('')}</ol>`;
}
export function bindPath(root) { $$('.lr-pstep', root).forEach(b => b.addEventListener('click', () => C.openIds(b.dataset.ids.split(',')))); }

// ---------------------------------------------------------------- 弱点の分析
function weakPage(view) {
  const L = learnData();
  const W = weakness(C.state(), L);
  const M = conceptMastery(C.state(), L);
  const untried = L.concepts.filter(c => !M[c.id].n && c.problems.length).sort((a, b) => b.problems.length - a.problems.length).slice(0, 6);
  view.innerHTML = `<div class="fade-in">${head('弱点の分析', '学ぶ · 概念・構造', '間違えた問題・課題から、理解度の低い概念を探し、その前提に不足がないかを調べます。上ほど復習の優先度が高い（理解度の低さ × よく問われる度合い × 最後に触れてからの日数）。')}
    ${W.length ? W.map(w => `<section class="panel lr-weak"><div class="lr-weak-h"><a href="#learn=concept/${e(w.id)}"><b>${e(L.cById[w.id].name)}</b></a>${masteryChip(w.id)}<span class="muted small">優先度 ${w.priority}</span></div>
      ${w.gaps.length ? `<p class="small">前提の不足かもしれないもの：${w.gaps.map(g => `<a href="#learn=concept/${e(g.id)}">${e(L.cById[g.id].name)}</a>（${LEVEL_NAME[g.level]}）`).join('、')}</p>` : '<p class="small muted">前提の概念は確かめられています。この概念そのものを復習しましょう。</p>'}
      ${pathHTML(pathForConcepts([w.id], C.state(), L).slice(0, 5))}</section>`).join('')
      : '<p class="muted">理解度の低い概念はまだ見つかっていません（理解度は、1つの概念に結果が2件以上そろうと出ます）。</p>'}
    ${untried.length ? `<h2>まだ手をつけていない、よく問われる概念</h2>${conceptChips(untried.map(c => c.id))}` : ''}
  </div>`;
  bindPath(view);
}

// ---------------------------------------------------------------- 論文の図表を読む
function paperPage(view) {
  const L = learnData();
  const ids = (L.concepts.find(c => c.id === 'experimental-design') || { problems: [] }).problems;
  const own = C.paperProblems ? C.paperProblems() : [];
  const all = [...new Set([...own, ...ids])];
  view.innerHTML = `<div class="fade-in">${head('論文の図表を読む', '学ぶ · 配列・研究', '論文の図表や実験データを読み解く演習です。問題演習と同じ記録・復習に入ります。')}
    <section class="panel"><h2>読むときの観点</h2><ol class="lr-check">
      <li><b>問い</b>：何を確かめる実験か。独立変数（操作したもの）と従属変数（測ったもの）は何か</li>
      <li><b>対照</b>：陰性対照・陽性対照はあるか。比べているのは処理の違いだけか（交絡はないか）</li>
      <li><b>反復と統計</b>：n は何（細胞・個体・独立な実験）か。誤差棒は SD か SEM か信頼区間か。検定と多重比較の補正は適切か</li>
      <li><b>結果と考察</b>：観察された事実（結果）と、そこから導いた解釈（考察）を分ける</li>
      <li><b>限界と代替仮説</b>：ほかの説明はないか。一般化できる範囲（細胞株・モデル生物・条件）はどこまでか</li>
    </ol></section>
    ${problemButton(own, '論文読解の問題を解く')}
    ${problemButton(ids.filter(i => !own.includes(i)).slice(0, 12), '実験計画・統計の問題を解く')}
    <p class="muted small">関係する概念：</p>${conceptChips(['experimental-design', 'stats', 'omics'])}
  </div>`;
  bindProblems(view);
}
