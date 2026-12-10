// データ解析：表の編集（系列・行の追加と削除）・軸と単位・グラフ・回帰とパラメータ推定（標準誤差・R²・残差）・考察の問い
//   生存曲線（カプラン＝マイヤー）と、2 群の発現比較（log₂ 倍率・ウェルチの t 検定・BH 法・ボルケーノプロット）も扱う
import { learnData } from './core.js';
import { C, $, $$, e, head, footer, bindProblems, record, scoreHTML } from './kit.js';
import * as M from './models.js';
import { plot, COLORS } from './plot.js';
export const FILE_VERSION = '0.4.0';
const fx = (v, d = 4) => (Number.isFinite(v) ? (Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(2) : (+v.toPrecision(d)).toString()) : '—');

export function render(view, key) {
  const L = learnData();
  const ds0 = key === 'new' ? { id: 'new', title: '自分のデータ', concepts: [], sources: [], x: { label: 'x', unit: '' }, y: { label: 'y', unit: '' }, fit: 'linear', series: [{ name: '系列 1', pts: [[1, 2], [2, 4.1], [3, 5.9], [4, 8.2]] }], questions: [] }
    : L.datasets.find(x => x.id === key);
  if (!ds0) return list(view);
  if (ds0.kind === 'survival') return survival(view, ds0);
  if (ds0.kind === 'expr') return expr(view, ds0);
  const ds = JSON.parse(JSON.stringify(ds0));
  let fitKind = ds.fit || 'linear', logx = !!ds.logx, cur = 0, answers = {};
  view.innerHTML = `<div class="fade-in">${head(ds.title, '学ぶ · 実験・解析', 'セルを書き換えると、グラフと推定値がすぐに変わります。', '#learn=data', 'データの一覧')}
    <div class="lr-grid2"><div><div class="lr-plot" id="dplot"></div><div class="lr-plot" id="dres"></div></div><div>
      <div class="lr-card"><h3>軸と模型</h3>
        <div class="lr-row"><label>x：<input id="xl" class="search-input dshort" value="${e(ds.x.label)}" aria-label="x 軸の名前"></label><label>単位 <input id="xu" class="search-input dshort" value="${e(ds.x.unit)}" aria-label="x 軸の単位"></label></div>
        <div class="lr-row"><label>y：<input id="yl" class="search-input dshort" value="${e(ds.y.label)}" aria-label="y 軸の名前"></label><label>単位 <input id="yu" class="search-input dshort" value="${e(ds.y.unit)}" aria-label="y 軸の単位"></label></div>
        <label class="dg-lbl"><input type="checkbox" id="logx" ${logx ? 'checked' : ''}> x を log₁₀ に変換して当てはめる</label>
        <label class="lr-row">模型 <select id="fit" aria-label="当てはめる模型">${Object.entries(M.FITS).map(([k, f]) => `<option value="${k}" ${k === fitKind ? 'selected' : ''}>${e(f.name)}</option>`).join('')}</select></label>
      </div>
      <div class="lr-card"><h3>推定値</h3><div id="dfit"></div></div>
    </div></div>
    <div class="lr-card"><h3>データ</h3><div class="lr-row" id="dtabs"></div><div class="lr-scroll" id="dtable"></div>
      <div class="btn-row"><button class="btn small" id="addrow">＋ 行</button><button class="btn small" id="addser">＋ 系列</button><button class="btn small ghost" id="delser">この系列を消す</button><button class="btn small ghost" id="csv">CSV を書き出す</button></div></div>
    ${ds.questions.length ? `<div class="lr-card"><h3>考察</h3><div id="dq"></div></div>` : ''}
    ${ds.id !== 'new' ? footer(ds) : ''}
  </div>`;
  bindProblems(view);
  const X = (x) => (logx ? Math.log10(x) : x);
  const fits = () => ds.series.map(s => {
    const pts = s.pts.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && (!logx || x > 0));
    if (pts.length < M.FITS[fitKind].params.length + 1) return null;
    const xs = pts.map(p => X(p[0])), ys = pts.map(p => p[1]);
    try { return { ...M.fitLM(M.FITS[fitKind].f, xs, ys, M.guess(fitKind, xs, ys)), xs, ys }; } catch { return null; }
  });
  function draw() {
    const F = fits();
    const all = ds.series.flatMap(s => s.pts).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    const xsAll = all.map(p => X(p[0])).filter(Number.isFinite), ysAll = all.map(p => p[1]);
    const [x0, x1] = [Math.min(0, ...xsAll), Math.max(...xsAll) * 1.08 || 1], [y0, y1] = [Math.min(0, ...ysAll), Math.max(...ysAll) * 1.15 || 1];
    const xl = `${logx ? 'log₁₀ ' : ''}${ds.x.label}${ds.x.unit ? `（${ds.x.unit}）` : ''}`, yl = `${ds.y.label}${ds.y.unit ? `（${ds.y.unit}）` : ''}`;
    $('#dplot', view).innerHTML = plot({ id: 'd1', x: { label: xl, min: x0, max: x1 }, y: { label: yl, min: y0, max: y1 }, alt: ds.title,
      series: ds.series.flatMap((s, i) => [{ pts: s.pts.filter(([x]) => !logx || x > 0).map(([x, y]) => [X(x), y]), points: true, color: COLORS[i % COLORS.length], label: s.name },
        ...(F[i] ? [{ pts: Array.from({ length: 120 }, (_, k) => { const x = x0 + (x1 - x0) * k / 119; return [x, M.FITS[fitKind].f(x, F[i].p)]; }), color: COLORS[i % COLORS.length] }] : [])]) });
    const f = F[cur];
    $('#dres', view).innerHTML = f ? plot({ id: 'd2', h: 150, x: { label: xl, min: x0, max: x1 }, y: { label: '残差', min: -Math.max(...f.xs.map((x, k) => Math.abs(f.ys[k] - M.FITS[fitKind].f(x, f.p)))) * 1.3 - 1e-9, max: Math.max(...f.xs.map((x, k) => Math.abs(f.ys[k] - M.FITS[fitKind].f(x, f.p)))) * 1.3 + 1e-9 },
      series: [{ pts: f.xs.map((x, k) => [x, f.ys[k] - M.FITS[fitKind].f(x, f.p)]), points: true, color: COLORS[cur % COLORS.length] }], hlines: [0], alt: '残差' }) : '';
    $('#dfit', view).innerHTML = ds.series.map((s, i) => F[i] ? `<p class="small"><b style="color:${COLORS[i % COLORS.length]}">${e(s.name)}</b>：${M.FITS[fitKind].params.map((p, k) => `${p} = ${fx(F[i].p[k])} ± ${fx(F[i].se[k], 2)}`).join('、')}（R² = ${fx(F[i].r2, 4)}${fitKind === 'logistic' || fitKind === 'exp' ? `、倍加時間 ${fx(Math.LN2 / F[i].p[fitKind === 'logistic' ? 2 : 1], 3)}` : ''}${fitKind === 'linear' && /Ct/.test(ds.y.label) ? `、効率 ${fx((10 ** (-1 / F[i].p[1]) - 1) * 100, 3)}%` : ''}）</p>` : `<p class="small muted">${e(s.name)}：点が足りないか、模型が当てはまりません</p>`).join('') + '<p class="small muted">± は標準誤差（残差のばらつきから計算。点が少ないと大きい）。</p>';
  }
  function table() {
    $('#dtabs', view).innerHTML = ds.series.map((s, i) => `<button class="chipbtn ${i === cur ? 'on' : ''}" data-s="${i}">${e(s.name)}</button>`).join('');
    const s = ds.series[cur];
    $('#dtable', view).innerHTML = `<table class="lr-table"><thead><tr><th>${e(ds.x.label)}</th><th>${e(ds.y.label)}</th><th></th></tr></thead><tbody>${s.pts.map(([x, y], r) => `<tr><td><input data-r="${r}" data-c="0" inputmode="decimal" value="${x}" aria-label="${r + 1} 行目の x"></td><td><input data-r="${r}" data-c="1" inputmode="decimal" value="${y}" aria-label="${r + 1} 行目の y"></td><td><button class="btn small ghost" data-del="${r}" aria-label="${r + 1} 行目を消す">×</button></td></tr>`).join('')}</tbody></table>
      <label class="lr-row small">系列の名前 <input id="sname" class="search-input dshort" value="${e(s.name)}"></label>`;
    $$('#dtabs [data-s]', view).forEach(b => b.addEventListener('click', () => { cur = +b.dataset.s; table(); draw(); }));
    $$('#dtable input[data-r]', view).forEach(inp => inp.addEventListener('input', () => { const v = parseFloat(inp.value); s.pts[+inp.dataset.r][+inp.dataset.c] = Number.isFinite(v) ? v : NaN; draw(); }));
    $$('#dtable [data-del]', view).forEach(b => b.addEventListener('click', () => { s.pts.splice(+b.dataset.del, 1); table(); draw(); }));
    $('#sname', view).addEventListener('input', (ev) => { s.name = ev.target.value; draw(); $$('#dtabs [data-s]', view)[cur].textContent = s.name; });
  }
  $('#addrow', view).addEventListener('click', () => { const s = ds.series[cur]; const last = s.pts.at(-1) || [0, 0]; s.pts.push([last[0] + 1, NaN]); table(); draw(); });
  $('#addser', view).addEventListener('click', () => { ds.series.push({ name: `系列 ${ds.series.length + 1}`, pts: ds.series[cur].pts.map(([x]) => [x, NaN]) }); cur = ds.series.length - 1; table(); draw(); });
  $('#delser', view).addEventListener('click', () => { if (ds.series.length <= 1) return C.toast('系列は1つ以上必要です'); ds.series.splice(cur, 1); cur = 0; table(); draw(); });
  $('#csv', view).addEventListener('click', () => {
    const rows = ['series,x,y', ...ds.series.flatMap(s => s.pts.map(([x, y]) => `"${s.name.replace(/"/g, '""')}",${x},${y}`))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows], { type: 'text/csv' })); a.download = `${ds.id}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  for (const [id, set] of [['xl', (v) => (ds.x.label = v)], ['xu', (v) => (ds.x.unit = v)], ['yl', (v) => (ds.y.label = v)], ['yu', (v) => (ds.y.unit = v)]]) $(`#${id}`, view).addEventListener('input', (ev) => { set(ev.target.value); draw(); });
  $('#logx', view).addEventListener('change', (ev) => { logx = ev.target.checked; draw(); });
  $('#fit', view).addEventListener('change', (ev) => { fitKind = ev.target.value; draw(); });
  questions(view, ds, answers);
  table(); draw();
}
function questions(view, ds, answers) {
  const box = $('#dq', view);
  if (!box) return;
  const qs = ds.questions;
  const done = qs.every((_, i) => answers[i] != null);
  box.innerHTML = qs.map((q, i) => `<p><b>${i + 1}.</b> ${e(q.q)}</p><div class="dg-fopts">${q.opts.map((o, j) => `<button class="btn block dg-fopt ${answers[i] === j ? (j === q.ans ? 'okb' : 'ngb') : ''}" data-q="${i}" data-a="${j}" ${answers[i] != null ? 'disabled' : ''}>${e(o)}</button>`).join('')}</div>${answers[i] != null && answers[i] !== q.ans ? `<p class="small lr-ng">正しくは：${e(q.opts[q.ans])}</p>` : ''}`).join('') + (done ? scoreHTML(qs.filter((q, i) => answers[i] === q.ans).length, qs.length, false) : '');
  $$('[data-q]', box).forEach(b => b.addEventListener('click', () => {
    answers[+b.dataset.q] = +b.dataset.a;
    C.play(+b.dataset.a === qs[+b.dataset.q].ans ? 'correct' : 'wrong');
    if (qs.every((_, i) => answers[i] != null)) record(`datasets/${ds.id}/q`, qs.filter((q, i) => answers[i] === q.ans).length / qs.length);
    questions(view, ds, answers);
  }));
}
// ---------------------------------------------------------------- 生存曲線
function survival(view, ds) {
  const answers = {};
  const curves = ds.series.map(s => ({ name: s.name, km: M.kaplanMeier(s.times, s.events) }));
  const tmax = Math.max(...ds.series.flatMap(s => s.times)) * 1.05;
  const stepPts = (km) => { const out = []; km.forEach((p, i) => { if (i) out.push([p.t, km[i - 1].S]); out.push([p.t, p.S]); }); out.push([tmax, km.at(-1).S]); return out; };
  const median = (km) => (km.find(p => p.S <= 0.5) || {}).t;
  view.innerHTML = `<div class="fade-in">${head(ds.title, '学ぶ · 実験・解析', 'カプラン＝マイヤー法：死亡が起こるたびに、その時点で観察中の個体のうち生き残った割合を掛けていく。打ち切り（途中で観察が終わった個体）は、その時点まで「生きていた」として数える。', '#learn=data', 'データの一覧')}
    <div class="lr-plot">${plot({ id: 'km', x: { label: `${ds.x.label}（${ds.x.unit}）`, min: 0, max: tmax }, y: { label: '生存率', min: 0, max: 1.05 }, series: curves.map(c => ({ pts: stepPts(c.km), label: c.name })), hlines: [0.5], alt: '生存曲線' })}</div>
    <div class="lr-card"><table class="lr-table"><thead><tr><th>群</th><th>n</th><th>死亡</th><th>打ち切り</th><th>生存期間の中央値</th></tr></thead><tbody>${ds.series.map((s, i) => `<tr><td>${e(s.name)}</td><td>${s.times.length}</td><td>${s.events.filter(x => x).length}</td><td>${s.events.filter(x => !x).length}</td><td>${median(curves[i].km) ?? '未到達'}</td></tr>`).join('')}</tbody></table></div>
    <div class="lr-card"><h3>データ（時間, 1=死亡・0=打ち切り）</h3>${ds.series.map(s => `<p class="small"><b>${e(s.name)}</b>：${s.times.map((t, i) => `${t}${s.events[i] ? '' : '+'}`).join(', ')}</p>`).join('')}<p class="small muted">+ は打ち切り</p></div>
    <div class="lr-card"><h3>考察</h3><div id="dq"></div></div>${footer(ds)}</div>`;
  bindProblems(view);
  questions(view, ds, answers);
}
// ---------------------------------------------------------------- 発現量の比較
function expr(view, ds) {
  const answers = {};
  let thrQ = 0.05, thrFC = 1;
  const rows = M.diffExpr(ds.genes.map(([gene, a, b]) => ({ gene, a, b })));
  view.innerHTML = `<div class="fade-in">${head(ds.title, '学ぶ · 実験・解析', '対照（A）と処理（B）の各 3 反復の発現量から、log₂ 倍率とウェルチの t 検定の p 値を計算し、ベンジャミニ＝ホッホバーグ法で偽発見率（q）を制御する。', '#learn=data', 'データの一覧')}
    <div class="lr-card"><label class="lr-slider"><span>q の閾値</span><input type="range" id="tq" min="0.01" max="0.2" step="0.01" value="${thrQ}"><output id="oq">${thrQ}</output></label>
      <label class="lr-slider"><span>|log₂ 倍率| の閾値</span><input type="range" id="tf" min="0" max="2" step="0.1" value="${thrFC}"><output id="of">${thrFC}</output></label></div>
    <div class="lr-plot" id="vplot"></div><div class="lr-scroll" id="vtab"></div>
    <div class="lr-card"><h3>考察</h3><div id="dq"></div></div>${footer(ds)}</div>`;
  bindProblems(view);
  const draw = () => {
    const sig = (r) => r.q < thrQ && Math.abs(r.lfc) >= thrFC;
    $('#vplot', view).innerHTML = plot({ id: 'vol', x: { label: 'log₂ 倍率（B/A）', min: -3, max: 3 }, y: { label: '−log₁₀ p', min: 0, max: Math.max(...rows.map(r => -Math.log10(r.p))) * 1.15 },
      series: [{ pts: rows.filter(r => !sig(r)).map(r => [r.lfc, -Math.log10(r.p)]), points: true, color: '#9aa0aa', label: '変化なし' }, { pts: rows.filter(sig).map(r => [r.lfc, -Math.log10(r.p)]), points: true, color: '#d9483b', label: '有意に変化' }],
      vlines: [-thrFC, thrFC], marks: rows.filter(sig).map(r => ({ x: r.lfc, y: -Math.log10(r.p), text: r.gene, color: '#d9483b' })), alt: 'ボルケーノプロット' });
    $('#vtab', view).innerHTML = `<table class="lr-table"><thead><tr><th>遺伝子</th><th>log₂ 倍率</th><th>t</th><th>p</th><th>q（BH）</th><th>判定</th></tr></thead><tbody>${rows.map(r => `<tr><td>${e(r.gene)}</td><td>${fx(r.lfc, 3)}</td><td>${fx(r.t, 3)}</td><td>${fx(r.p, 3)}</td><td>${fx(r.q, 3)}</td><td>${sig(r) ? '<b class="lr-ng">変化</b>' : '—'}</td></tr>`).join('')}</tbody></table>`;
  };
  $('#tq', view).addEventListener('input', (ev) => { thrQ = +ev.target.value; $('#oq', view).textContent = thrQ; draw(); });
  $('#tf', view).addEventListener('input', (ev) => { thrFC = +ev.target.value; $('#of', view).textContent = thrFC; draw(); });
  draw(); questions(view, ds, answers);
}
function list(view) {
  const L = learnData();
  view.innerHTML = `<div class="fade-in">${head('データ解析', '学ぶ · 実験・解析', '実験データを表とグラフで見て、模型を当てはめてパラメータを推定します。自分のデータも入力できます（この画面の外には保存しません。CSV で書き出せます）。')}
    <div class="lr-mats">${L.datasets.map(d => `<a class="lr-mat" href="#learn=data/${e(d.id)}"><span class="lr-kind">${d.kind === 'survival' ? '生存解析' : d.kind === 'expr' ? '発現比較' : `回帰：${e(M.FITS[d.fit]?.name.split(' ')[0] || '')}`}</span><b>${e(d.title)}</b></a>`).join('')}
      <a class="lr-mat" href="#learn=data/new"><span class="lr-kind">自由に</span><b>自分のデータを入力する</b></a></div>
  </div>`;
}
