// 数理・法則：式・変数と単位・導出（1段ずつ）・適用条件・値を動かすと即座に変わる計算とグラフ・計算例・関係する問題
import { learnData } from './core.js';
import { C, $, $$, e, head, footer, bindProblems, record } from './kit.js';
import * as M from './models.js';
import { plot } from './plot.js';
export const FILE_VERSION = '0.4.0';

const fx = (v, d = 3) => (Number.isFinite(v) ? (Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-2 && v !== 0) ? v.toExponential(2) : (+v.toPrecision(d)).toString()) : '—');
const range = (a, b, n = 200) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// 法則ごとの計算：P（スライダーの値）→ { out: [[名前, 値, 単位]], plot: plot() の引数 }
const CALC = {
  'michaelis-menten'(P) {
    const Smax = Math.max(10, P.Km * 8), app = M.apparent(P.Vmax, P.Km, P.I, P.Ki);
    const xs = range(0, Smax);
    return {
      out: [['[S] = Km での v₀', fx(M.mmInhib(P.Km, P.Vmax, P.Km, P.I, P.Ki)), 'µM/s'], ['見かけの Km（競合阻害）', fx(app.Km), 'mM'], ['Vmax', fx(app.Vmax), 'µM/s'], ['[S] = 5 mM での v₀', fx(M.mmInhib(5, P.Vmax, P.Km, P.I, P.Ki)), 'µM/s']],
      plot: { x: { label: '[S]（mM）', min: 0, max: Smax }, y: { label: 'v₀（µM/s）', min: 0, max: 20.5 },
        series: [{ pts: xs.map(x => [x, M.mm(x, P.Vmax, P.Km)]), label: '阻害剤なし' }, ...(P.I > 0 ? [{ pts: xs.map(x => [x, M.mmInhib(x, P.Vmax, P.Km, P.I, P.Ki)]), label: '競合阻害剤あり', dash: true }] : [])],
        hlines: [P.Vmax, P.Vmax / 2], marks: [{ x: app.Km, y: app.Vmax / 2, text: 'Km' }] },
    };
  },
  'lineweaver-burk'(P) {
    const [Ki, Kip] = [[1, Infinity], [1, 1], [Infinity, 1]][P.type] || [1, Infinity];
    const app = M.apparent(P.Vmax, P.Km, P.I, Ki, Kip);
    const line = (V, K) => range(-1 / K, 4, 60).map(x => [x, (K / V) * x + 1 / V]);
    return {
      out: [['阻害の型', ['競合', '非競合（純粋）', '不競合'][P.type], ''], ['見かけの Vmax', fx(app.Vmax), 'µM/s'], ['見かけの Km', fx(app.Km), 'mM'], ['縦軸の切片 1/Vmax', fx(1 / app.Vmax), 's/µM'], ['横軸の切片 −1/Km', fx(-1 / app.Km), 'mM⁻¹']],
      plot: { x: { label: '1/[S]（mM⁻¹）', min: -Math.max(1 / P.Km, 1 / app.Km) * 1.3, max: 4 }, y: { label: '1/v₀（s/µM）', min: 0, max: Math.max(0.4, (app.Km / app.Vmax) * 4 + 1 / app.Vmax) * 1.1 },
        series: [{ pts: line(P.Vmax, P.Km), label: '阻害剤なし' }, ...(P.I > 0 ? [{ pts: line(app.Vmax, app.Km), label: '阻害剤あり', dash: true }] : [])] },
    };
  },
  'henderson-hasselbalch'(P) {
    const xs = range(0, 14);
    const f = M.fracBase(P.pH, P.pKa);
    return {
      out: [['[A⁻]/[HA]', fx(10 ** (P.pH - P.pKa)), ''], ['電離している割合 [A⁻]/全体', fx(f * 100, 3), '%'], ['緩衝能が大きい範囲', `${fx(P.pKa - 1)} 〜 ${fx(P.pKa + 1)}`, 'pH']],
      plot: { x: { label: 'pH', min: 0, max: 14 }, y: { label: '電離型 A⁻ の割合', min: 0, max: 1 }, series: [{ pts: xs.map(x => [x, M.fracBase(x, P.pKa)]) }], vlines: [P.pKa], marks: [{ x: P.pH, y: f, text: `pH ${P.pH}` }] },
    };
  },
  nernst(P) {
    const z = P.z || 1, E = M.nernst(P.out, P.in, z, P.T);
    const xs = range(-2, 2.3, 100).map(l => 10 ** l);
    return {
      out: [['平衡電位', fx(E, 3), 'mV'], ['RT/F', fx(1000 * M.R * (P.T + 273.15) / M.F, 4), 'mV'], ['10 倍の濃度比あたり', fx(1000 * M.R * (P.T + 273.15) / (z * M.F) * Math.LN10, 3), 'mV']],
      plot: { x: { label: '[X]外 / [X]内', min: 0.01, max: 200, log: true }, y: { label: 'E（mV）', min: -200, max: 200 }, series: [{ pts: xs.map(r => [r, M.nernst(r, 1, z, P.T)]) }], hlines: [0], marks: [{ x: P.out / P.in, y: E, text: `${fx(E)} mV` }] },
    };
  },
  ghk(P) {
    const ions = { K: [P.Ko, 140], Na: [P.Nao, 12], Cl: [110, 10] };
    const V = M.ghk(ions, { PK: 1, PNa: P.PNa, PCl: P.PCl });
    const xs = range(-3, 1.3, 120).map(l => 10 ** l);
    return {
      out: [['膜電位 V_m', fx(V, 3), 'mV'], ['E_K', fx(M.nernst(P.Ko, 140), 3), 'mV'], ['E_Na', fx(M.nernst(P.Nao, 12), 3), 'mV'], ['E_Cl', fx(M.nernst(110, 10, -1), 3), 'mV']],
      plot: { x: { label: 'P_Na / P_K', min: 0.001, max: 20, log: true }, y: { label: 'V_m（mV）', min: -110, max: 70 },
        series: [{ pts: xs.map(r => [r, M.ghk(ions, { PK: 1, PNa: r, PCl: P.PCl })]) }], hlines: [M.nernst(P.Ko, 140), M.nernst(P.Nao, 12)], marks: [{ x: Math.max(0.001, P.PNa), y: V, text: '現在' }] },
    };
  },
  'hodgkin-huxley'(P) {
    const r = M.hhSim((t) => (t >= 1 && t < 1 + P.dur ? P.amp : 0), { tmax: 30, gNa: 120 * P.gNa, gK: 36 * P.gK, every: 5 });
    let spikes = 0; for (let i = 1; i < r.V.length; i++) if (r.V[i - 1] < 0 && r.V[i] >= 0) spikes++;
    return {
      out: [['活動電位の数（30 ms）', String(spikes), '回'], ['最大の膜電位', fx(Math.max(...r.V), 3), 'mV'], ['最小の膜電位', fx(Math.min(...r.V), 3), 'mV']],
      plot: { x: { label: '時間（ms）', min: 0, max: 30 }, y: { label: '膜電位（mV）', min: -90, max: 60 }, series: [{ pts: r.t.map((t, i) => [t, r.V[i]]), label: 'V' }], hlines: [0, -65], vlines: [1, 1 + P.dur] },
    };
  },
  'hardy-weinberg'(P) {
    const h = M.hardyWeinberg(P.p), xs = range(0, 1);
    return {
      out: [['AA（p²）', fx(h.AA), ''], ['Aa（2pq）', fx(h.Aa), ''], ['aa（q²）', fx(h.aa), ''], ['ヘテロ接合の最大', '0.5（p = 0.5）', '']],
      plot: { x: { label: 'p（A の頻度）', min: 0, max: 1 }, y: { label: '遺伝子型の頻度', min: 0, max: 1 },
        series: [{ pts: xs.map(p => [p, p * p]), label: 'AA' }, { pts: xs.map(p => [p, 2 * p * (1 - p)]), label: 'Aa' }, { pts: xs.map(p => [p, (1 - p) ** 2]), label: 'aa' }], vlines: [P.p] },
    };
  },
  'linkage-map'(P) {
    const xs = range(0, 0.499, 100);
    return {
      out: [['ホールデンの地図距離', fx(100 * M.haldane(P.r), 3), 'cM'], ['コサンビの地図距離', fx(100 * M.kosambi(P.r), 3), 'cM'], ['単純な換算（r × 100）', fx(100 * P.r, 3), 'cM']],
      plot: { x: { label: '組換え価 r', min: 0, max: 0.5 }, y: { label: '地図距離（cM）', min: 0, max: 200 },
        series: [{ pts: xs.map(r => [r, 100 * M.haldane(r)]), label: 'ホールデン' }, { pts: xs.map(r => [r, 100 * M.kosambi(r)]), label: 'コサンビ' }, { pts: xs.map(r => [r, 100 * r]), label: 'd = r', dash: true }], vlines: [P.r] },
    };
  },
  exponential(P) {
    const xs = range(0, 10);
    return {
      out: [['倍加時間（r > 0）・半減期（r < 0）', P.r ? fx(Math.LN2 / Math.abs(P.r), 3) : '∞', '時間'], ['10 時間後の N', fx(M.expGrowth(10, P.N0, P.r)), '個体']],
      plot: { x: { label: '時間', min: 0, max: 10 }, y: { label: 'N（対数目盛）', min: 0.1, max: 1e7, log: true }, series: [{ pts: xs.map(t => [t, M.expGrowth(t, P.N0, P.r)]) }] },
    };
  },
  logistic(P) {
    const tmax = Math.max(20, 3 * Math.log(Math.max(2, P.K / P.N0)) / P.r), xs = range(0, tmax);
    return {
      out: [['K/2 に達する時刻', P.N0 < P.K / 2 ? fx(Math.log((P.K - P.N0) / P.N0) / P.r, 3) : '—', '日'], ['最大の増加速度 rK/4', fx(P.r * P.K / 4, 3), '個体/日']],
      plot: { x: { label: '時間（日）', min: 0, max: tmax }, y: { label: 'N', min: 0, max: 2100 },
        series: [{ pts: xs.map(t => [t, M.logistic(t, P.N0, P.r, P.K)]), label: 'ロジスティック' }, { pts: xs.map(t => [t, M.expGrowth(t, P.N0, P.r)]), label: '指数増殖', dash: true }], hlines: [P.K, P.K / 2] },
    };
  },
  'lotka-volterra'(P) {
    const r = M.lotkaVolterra({ ...P, tmax: 40, every: 10 });
    const ymax = Math.max(...r.N, ...r.P) * 1.1;
    return {
      out: [['平衡点 N* = d/c', fx(P.d / P.c, 3), '個体'], ['平衡点 P* = a/b', fx(P.a / P.b, 3), '個体'], ['保存量 V の変化（数値誤差）', fx(Math.abs(M.lvInvariant(r.N.at(-1), r.P.at(-1), P) - M.lvInvariant(P.N0, P.P0, P)), 2), '']],
      plot: { x: { label: '時間', min: 0, max: 40 }, y: { label: '個体数', min: 0, max: ymax }, series: [{ pts: r.t.map((t, i) => [t, r.N[i]]), label: '被食者 N' }, { pts: r.t.map((t, i) => [t, r.P[i]]), label: '捕食者 P' }] },
      plot2: { id: 'ph', x: { label: '被食者 N', min: 0, max: Math.max(...r.N) * 1.1 }, y: { label: '捕食者 P', min: 0, max: Math.max(...r.P) * 1.1 }, series: [{ pts: r.N.map((n, i) => [n, r.P[i]]) }], marks: [{ x: P.d / P.c, y: P.a / P.b, text: '平衡点' }] },
    };
  },
};
export const LAW_CALC = CALC;

export function render(view, key) {
  const L = learnData();
  const law = L.laws.find(x => x.id === key);
  if (!law || !CALC[law.id]) return list(view);
  const P = Object.fromEntries(law.params.map(p => [p.k, p.v]));
  const anims = (law.anims || []).map(id => L.anims.find(a => a.id === id)).filter(Boolean);
  const users = L.anims.filter(a => (a.laws || []).includes(law.id) && !anims.includes(a));
  view.innerHTML = `<div class="fade-in">${head(law.title, '学ぶ · 数理・法則', '', '#learn=law', '法則の一覧')}
    <div class="panel law-eq">$$${law.tex}$$</div>
    <h2>変数と単位</h2><table class="lr-table law-vars"><thead><tr><th>記号</th><th>意味</th><th>単位</th></tr></thead><tbody>${law.vars.map(v => `<tr><td>$${v.sym}$</td><td style="text-align:left">${e(v.name)}</td><td>${e(v.unit)}</td></tr>`).join('')}</tbody></table>
    <h2>値を動かす</h2><div class="lr-grid2"><div class="lr-card" id="lsl">${law.params.map(p => `<label class="lr-slider"><span>${e(p.label)}</span><input type="range" data-p="${p.k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${p.v}" aria-label="${e(p.label.replace(/\$/g, ''))}"><output data-o="${p.k}">${p.v}</output></label>`).join('')}
      <table class="lr-table" id="lout"></table></div><div><div class="lr-plot" id="lplot"></div><div class="lr-plot" id="lplot2"></div></div></div>
    <h2>導出</h2><ol class="law-der" id="lder">${law.derivation.map((d, i) => `<li class="${i ? 'hid' : ''}"><div>$$${d.tex}$$</div><p class="small">${e(d.text)}</p></li>`).join('')}</ol>
    ${law.derivation.length > 1 ? '<button class="btn small" id="lnext">次の段を見る</button> <button class="btn small ghost" id="lall">すべて見る</button>' : ''}
    <h2>適用条件</h2><ul class="law-cond">${law.conditions.map(c => `<li>${e(c)}</li>`).join('')}</ul>
    <h2>計算例</h2><div class="panel"><p>${e(law.example.q)}</p><details><summary>答え</summary><p>${e(law.example.a)}</p></details></div>
    ${[...anims, ...users].length ? `<h2>関係するアニメーション</h2><div class="lr-chips">${[...anims, ...users].map(a => `<a class="lr-chip" href="#learn=anim/${e(a.id)}">${e(a.title)}</a>`).join('')}</div>` : ''}
    ${footer(law, { label: 'この式を使う問題を解く' })}
  </div>`;
  bindProblems(view);
  const draw = () => {
    const r = CALC[law.id](P);
    $('#lout', view).innerHTML = r.out.map(([k, v, u]) => `<tr><th>${e(k)}</th><td>${e(v)} ${e(u)}</td></tr>`).join('');
    $('#lplot', view).innerHTML = plot({ id: 'l1', ...r.plot, alt: `${law.title}のグラフ` });
    $('#lplot2', view).innerHTML = r.plot2 ? plot({ ...r.plot2, alt: '相平面' }) : '';
  };
  $$('[data-p]', view).forEach(inp => inp.addEventListener('input', () => { P[inp.dataset.p] = +inp.value; $(`[data-o="${inp.dataset.p}"]`, view).textContent = inp.value; draw(); }));
  draw();
  let shown = 1;
  const der = $$('#lder li', view);
  $('#lnext', view)?.addEventListener('click', () => { if (shown < der.length) der[shown++].classList.remove('hid'); if (shown >= der.length) { $('#lnext', view).disabled = true; record(`laws/${law.id}/derive`, 1); } });
  $('#lall', view)?.addEventListener('click', () => { der.forEach(li => li.classList.remove('hid')); shown = der.length; $('#lnext', view).disabled = true; });
}
function list(view) {
  const L = learnData();
  const groups = new Map();
  for (const l of L.laws) { const s = (C.fieldByKey(L.cById[l.concepts[0]].fields[0]) || {}).subject || 'その他'; if (!groups.has(s)) groups.set(s, []); groups.get(s).push(l); }
  view.innerHTML = `<div class="fade-in">${head('法則・原理', '学ぶ · 数理・法則', '式の意味・単位・導出・適用条件を確かめ、値を動かしてグラフの変化を見ます。')}
    ${[...groups].map(([s, ls]) => `<h2>${e(s)}</h2><div class="lr-mats">${ls.map(l => `<a class="lr-mat" href="#learn=law/${e(l.id)}"><b>${e(l.title)}</b><span class="small law-mini">$${l.tex.split('\\;\\Rightarrow')[0].split(',\\quad')[0]}$</span></a>`).join('')}</div>`).join('')}
    <p class="small muted">自由に式を描くには <a href="#graph">グラフ</a>、計算の反復には <a href="#drill">計算トレーニング</a>。</p>
  </div>`;
}
