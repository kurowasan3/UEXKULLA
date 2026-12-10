// 因果関係・システム：符号つきネットワークの可視化／増減の予測／因子の操作（増やす・減らす・ノックアウト）と理由／定量模型
//   定性の伝播（矢印の符号の積）と、定量模型（微分方程式）は別のタブに分け、定量模型には仮定と限界を表示する
import { learnData } from './core.js';
import { C, $, $$, e, head, tabs, bindTabs, footer, bindProblems, record, scoreHTML, onStop, modelNote, pref } from './kit.js';
import { propagate, explainPath, goodwin, bergman } from './models.js';
import { plot } from './plot.js';
export const FILE_VERSION = '0.4.0';

const ARW = { 1: '↑', '-1': '↓', 0: '→', null: '？' };
const WORD = { 1: '増える', '-1': '減る', 0: '変わらない', null: '経路で食い違い、決まらない' };

export function netSVG(net, { marks = {}, hi = null, edgeOn = new Set(), dim = false, knock = [] } = {}) {
  const N = Object.fromEntries(net.nodes.map(nd => [nd.id, nd]));
  const maxC = Math.max(2, ...net.nodes.map(nd => nd.col));
  const W = 400, m = 8, gap = (W - 2 * m) / (maxC + 1), NW = Math.min(118, gap - 8);
  const NH = Math.max(...net.nodes.map(nd => nd.label.split('\n').length)) > 2 ? 48 : 40;
  const xy = (nd) => [m + gap * (nd.col + 0.5), 30 + nd.row * 52];
  const H = Math.max(...net.nodes.map(nd => xy(nd)[1])) + NH / 2 + 12;
  const clip = (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1; const t = Math.min(Math.abs((NW / 2 + 3) / (dx || 1e-9)), Math.abs((NH / 2 + 3) / (dy || 1e-9)), 0.5); return [x1 + dx * t, y1 + dy * t]; };
  const hits = (pts, skip) => net.nodes.some(nd => { if (skip.includes(nd.id)) return false; const [x, y] = xy(nd); return pts.some(([px, py]) => Math.abs(px - x) < NW / 2 + 4 && Math.abs(py - y) < NH / 2 + 4); });
  const edges = net.edges.map((ed, k) => {
    const [x1, y1] = xy(N[ed.from]), [x2, y2] = xy(N[ed.to]);
    const rev = net.edges.some(o => o.from === ed.to && o.to === ed.from);
    const [ax, ay] = clip(x1, y1, x2, y2), [bx, by] = clip(x2, y2, x1, y1);
    const mx = (ax + bx) / 2, my = (ay + by) / 2, L2 = Math.hypot(bx - ax, by - ay) || 1;
    const cands = (rev ? [46, 70, 100] : [0, 36, 60, 90, 120, 160]).flatMap(v => (v && !rev ? [v, -v] : [v]));
    let bestBad = Infinity, cx = mx, cy = my;
    for (const v of cands) {
      const qx = mx - (by - ay) / L2 * v, qy = my + (bx - ax) / L2 * v, pts = [];
      for (let i = 1; i < 16; i++) { const t = i / 16; pts.push([(1 - t) ** 2 * ax + 2 * t * (1 - t) * qx + t * t * bx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * qy + t * t * by]); }
      const bad = pts.filter(([px, py]) => px < 4 || px > W - 4 || py < 4 || py > H - 4).length * 3 + pts.filter(pp => hits([pp], [ed.from, ed.to])).length;
      if (bad < bestBad) { bestBad = bad; cx = qx; cy = qy; }
      if (!bad) break;
    }
    const lx = 0.25 * ax + 0.5 * cx + 0.25 * bx, ly = 0.25 * ay + 0.5 * cy + 0.25 * by;
    const on = edgeOn.has(k), off = knock.includes(ed.from) || knock.includes(ed.to);
    return `<g class="cedge ${ed.sign > 0 ? 'pos' : 'neg'} ${ed.fb ? 'fb' : ''} ${on ? 'on' : ''} ${(dim && !on) || off ? 'dim' : ''}">
      <path d="M${ax.toFixed(1)} ${ay.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}" marker-end="url(#cm${ed.sign > 0 ? 'p' : 'n'})"/>
      <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="8"/><text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}">${ed.sign > 0 ? '+' : '−'}</text></g>`;
  }).join('');
  const nodes = net.nodes.map(nd => {
    const [x, y] = xy(nd), lines = nd.label.split('\n'), mk = marks[nd.id], ko = knock.includes(nd.id);
    return `<g class="cnode ${hi === nd.id ? 'sel' : ''} ${mk ? 'm-' + mk.cls : ''} ${ko ? 'ko' : ''}" data-n="${e(nd.id)}" tabindex="0" role="button" aria-label="${e(nd.label.replace(/\n/g, ''))}${mk ? '：' + e(mk.say || mk.text) : ''}">
      <rect x="${x - NW / 2}" y="${y - NH / 2}" width="${NW}" height="${NH}" rx="9"/>
      ${lines.map((l, i) => `<text x="${x}" y="${(y + 4 + (i - (lines.length - 1) / 2) * 12.5).toFixed(1)}" class="${NW < 100 || lines.length > 1 ? 'sm' : ''}">${e(l)}</text>`).join('')}
      ${ko ? `<path d="M${x - NW / 2 + 4} ${y - NH / 2 + 4}L${x + NW / 2 - 4} ${y + NH / 2 - 4}" class="kox"/>` : ''}
      ${mk ? `<circle cx="${x + NW / 2 - 4}" cy="${y - NH / 2 + 2}" r="11" class="cbadge"/><text x="${x + NW / 2 - 4}" y="${y - NH / 2 + 7}" class="cbt">${mk.text}</text>` : ''}</g>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H.toFixed(0)}" class="cnet" role="group" aria-label="${e(net.title)}のネットワーク"><defs>
    <marker id="cmp" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="ahp"/></marker>
    <marker id="cmn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="ahn"/></marker></defs>${edges}${nodes}</svg>`;
}

export function render(view, key) {
  const L = learnData();
  const net = L.nets.find(x => x.id === key);
  if (!net) return list(view);
  const label = (id) => net.nodes.find(nd => nd.id === id).label.replace(/\n/g, '');
  const modes = [['predict', '予測する'], ['operate', '操作する'], ...(net.model ? [['model', '定量モデル']] : [])];
  const mode0 = modes.some(([m]) => m === pref('netMode')) ? pref('netMode') : 'predict';
  view.innerHTML = `<div class="fade-in">${head(net.title, '学ぶ · 因果・システム', e(net.desc), '#learn=net', 'ネットワークの一覧')}
    ${tabs('cmode', modes, mode0)}
    <div id="cbody"></div>
    <p class="muted small clegend"><span class="lg-pos">→ ＋</span> 増やす（促進）　<span class="lg-neg">→ −</span> 減らす（抑制）　<span class="lg-fb">┅</span> フィードバック　<span>╲</span> ノックアウト</p>
    <p class="muted small">「予測する」「操作する」は矢印の符号だけから増減の向きを決める定性的な推論です（量や時間は扱いません）。</p>
    ${footer(net, { label: 'このしくみの問題を解く' })}
  </div>`;
  bindProblems(view);
  const body = $('#cbody', view);
  // ---------- 予測（シナリオ → 増減を予想 → 答え合わせで変化を順に光らせる）
  function predict() {
    let sc = net.scenarios[0], guess = {}, checked = false, step = 0, timer = null;
    onStop(() => clearInterval(timer));
    const draw = () => {
      const pr = propagate(net, sc.start, sc.dir, { knock: sc.knock || [] });
      const { res, dist, via } = pr;
      const marks = { [sc.start]: { cls: 'start', text: ARW[sc.dir] } };
      for (const id of sc.ask) {
        if (!checked) marks[id] = { cls: guess[id] ? 'guess' : 'ask', text: guess[id] ? ARW[guess[id]] : '?' };
        else if (dist[id] <= step) marks[id] = { cls: guess[id] === res[id] ? 'ok' : 'ng', text: ARW[res[id]] };
        else marks[id] = { cls: 'guess', text: ARW[guess[id]] };
      }
      const on = new Set();
      if (checked) for (const [id, eds] of Object.entries(via)) if (dist[id] <= step) eds.forEach(ed => on.add(net.edges.indexOf(ed)));
      const all = sc.ask.every(id => guess[id]);
      const ok = sc.ask.filter(id => guess[id] === res[id]).length;
      const maxD = Math.max(...sc.ask.map(id => dist[id] ?? 0));
      body.innerHTML = `<div class="lr-row">${net.scenarios.map(x => `<button class="chipbtn ${x === sc ? 'on' : ''}" data-s="${e(x.id)}">${e(x.title)}</button>`).join('')}</div>
        <div class="panel"><b>${e(sc.title)}</b>：<span class="${sc.dir > 0 ? 'lg-pos' : 'lg-neg'}">${e(label(sc.start))} ${ARW[sc.dir]}</span><br>
          <span class="muted small">${checked ? '矢印をたどって、変化が伝わる順に表示しています。' : '「?」の四角をタップするたびに ↑ → ↓ → 未回答 と切り替わります。'}</span></div>
        <div class="cnet-wrap">${netSVG(net, { marks, edgeOn: on, dim: checked, knock: sc.knock || [] })}</div>
        <div class="btn-row">${checked ? '<button class="btn" id="cagain">やり直す</button>' : `<button class="btn primary" id="ccheck" ${all ? '' : 'disabled'}>答え合わせ</button>`}</div>
        <div id="cres">${checked && step >= maxD ? `${scoreHTML(ok, sc.ask.length, false)}<div class="panel"><p style="margin:0">${e(sc.explain)}</p>${reasonsHTML(pr, sc.ask, guess, res)}</div>` : ''}</div>`;
      $$('[data-s]', body).forEach(b => b.addEventListener('click', () => { clearInterval(timer); sc = net.scenarios.find(x => x.id === b.dataset.s); guess = {}; checked = false; draw(); }));
      if (!checked) $$('.cnode', body).forEach(g => {
        const act = () => { const id = g.dataset.n; if (!sc.ask.includes(id)) return; guess[id] = guess[id] === 1 ? -1 : guess[id] === -1 ? undefined : 1; C.play('tap'); draw(); };
        g.addEventListener('click', act); g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') act(); });
      });
      $('#ccheck', body)?.addEventListener('click', () => {
        checked = true; step = 0;
        record(`nets/${net.id}/${sc.id}`, ok / sc.ask.length);
        timer = setInterval(() => { step++; draw(); if (step >= maxD) { clearInterval(timer); C.play(ok === sc.ask.length ? 'full' : 'part'); } }, 600);
        draw();
      });
      $('#cagain', body)?.addEventListener('click', () => { clearInterval(timer); guess = {}; checked = false; draw(); });
    };
    draw();
  }
  function reasonsHTML(pr, ids, guess, res) {
    return `<ul class="clist2">${ids.map(id => {
      const path = explainPath(net, pr, id);
      const chain = path.map(ed => `${e(label(ed.from))} <span class="${ed.sign > 0 ? 'lg-pos' : 'lg-neg'}">${ed.sign > 0 ? '＋' : '−'}</span>→ ${e(label(ed.to))}${ed.note ? `<small class="muted">（${e(ed.note)}）</small>` : ''}`).join('<br>');
      const g = guess ? (guess[id] === res[id] ? '' : `（予想 ${ARW[guess[id]] || '—'}）`) : '';
      return `<li class="${guess ? (guess[id] === res[id] ? 'okc' : 'ngc') : ''}"><b>${e(label(id))}：${WORD[res[id]]}</b>${g}${chain ? `<div class="small">${chain}</div>` : ''}</li>`;
    }).join('')}</ul>`;
  }
  // ---------- 操作（好きな因子を増やす・減らす・ノックアウト。ほかの因子を前もってノックアウトしておける）
  function operate() {
    let sel = null, act = 1, knock = [];
    const draw = () => {
      let marks = {}, pr = null, html = '';
      if (sel) {
        const start = act === 'ko' ? -1 : act;
        pr = propagate(net, sel, start, { knock: knock.filter(k => k !== sel) });
        marks[sel] = { cls: 'start', text: act === 'ko' ? '×' : ARW[act], say: act === 'ko' ? 'ノックアウト' : WORD[act] };
        const changed = net.nodes.map(nd => nd.id).filter(id => id !== sel && id in pr.dist);
        changed.forEach(id => { marks[id] = { cls: pr.res[id] === null ? 'ng' : 'pass', text: ARW[pr.res[id]], say: WORD[pr.res[id]] }; });
        const ko = act === 'ko' ? [sel] : [];
        html = `<div class="panel"><b>${e(label(sel))}</b> を${act === 'ko' ? 'ノックアウトする（なくす）' : act > 0 ? '増やす' : '減らす'}と：${changed.length ? reasonsHTML(pr, changed.sort((a, b) => pr.dist[a] - pr.dist[b]), null, pr.res) : '<p class="muted small">下流に影響する因子はありません。</p>'}
          ${net.nodes.filter(nd => !(nd.id in pr.dist) && nd.id !== sel).length ? `<p class="small muted">影響しない：${net.nodes.filter(nd => !(nd.id in pr.dist) && nd.id !== sel).map(nd => e(label(nd.id))).join('、')}（経路がない・ノックアウトで途切れる）</p>` : ''}</div>`;
        void ko;
      }
      body.innerHTML = `<p class="sub">四角をタップして因子を選び、増やす・減らす・ノックアウトを選ぶ。前もってノックアウトしておく因子も選べます（二重変異の考え方）。</p>
        <div class="lr-row" role="group" aria-label="操作"><button class="chipbtn ${act === 1 ? 'on' : ''}" data-a="1">↑ 増やす</button><button class="chipbtn ${act === -1 ? 'on' : ''}" data-a="-1">↓ 減らす</button><button class="chipbtn ${act === 'ko' ? 'on' : ''}" data-a="ko">× ノックアウト</button></div>
        <details class="lr-ko"><summary>前もってノックアウトしておく因子（${knock.length}）</summary><div class="lr-row">${net.nodes.map(nd => `<label class="chipbtn"><input type="checkbox" data-k="${e(nd.id)}" ${knock.includes(nd.id) ? 'checked' : ''}> ${e(label(nd.id))}</label>`).join('')}</div></details>
        <div class="cnet-wrap">${netSVG(net, { marks, hi: sel, knock })}</div>${html}`;
      $$('[data-a]', body).forEach(b => b.addEventListener('click', () => { act = b.dataset.a === 'ko' ? 'ko' : +b.dataset.a; draw(); }));
      $$('[data-k]', body).forEach(c => c.addEventListener('change', () => { knock = $$('[data-k]', body).filter(x => x.checked).map(x => x.dataset.k); const open = true; draw(); if (open) $('.lr-ko', body).open = true; }));
      $$('.cnode', body).forEach(g => { const f = () => { sel = g.dataset.n; C.play('tap'); draw(); }; g.addEventListener('click', f); g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') f(); }); });
    };
    draw();
  }
  // ---------- 定量モデル
  function model() {
    const M = net.model;
    if (M.kind === 'goodwin') {
      const P = { n: 10, a: 10, b: 0.2, knock: null };
      const draw = () => {
        const r = goodwin({ ...P, tmax: 300, every: 20 });
        $('#gplot', body).innerHTML = plot({ id: 'gw', x: { label: '時間（無次元）', min: 0, max: 300 }, y: { label: '量（無次元）', min: 0, max: Math.max(0.5, ...r.z) * 1.1 },
          series: [{ pts: r.t.map((t, i) => [t, r.x[i]]), label: 'mRNA' }, { pts: r.t.map((t, i) => [t, r.y[i]]), label: 'タンパク質' }, { pts: r.t.map((t, i) => [t, r.z[i]]), label: '抑制因子' }] });
        const tail = r.x.slice(Math.floor(r.x.length * 0.6)), amp = Math.max(...tail) - Math.min(...tail);
        $('#gstat', body).innerHTML = amp > 0.2 * Math.max(...tail) ? '<span class="lr-ok">持続的に振動している</span>' : '<span class="muted">振動は減衰して一定値に落ち着く</span>';
      };
      body.innerHTML = `${modelNote(M.note)}<div class="lr-card"><div class="mono small">dx/dt = a/(1+zⁿ) − bx、dy/dt = x − by、dz/dt = y − bz</div>
        ${slider('n', 'ヒル係数 n', 1, 16, 1, P.n)}${slider('a', '最大の転写速度 a', 1, 50, 1, P.a)}${slider('b', '分解速度 b', 0.05, 1, 0.01, P.b)}
        <label class="dg-lbl"><input type="checkbox" id="gko"> 抑制因子をノックアウト（フィードバックを切る）</label>
        <div id="gstat" class="small"></div></div><div class="lr-plot" id="gplot"></div>
        <p class="small">考えてみよう：n を小さくすると、なぜ振動しなくなるのか。フィードバックを切ると mRNA はどうなるか。</p>`;
      bindSliders(body, P, draw);
      $('#gko', body).addEventListener('change', (ev) => { P.knock = ev.target.checked ? 'z' : null; draw(); });
      draw(); record(`nets/${net.id}/model`, 1);
    } else if (M.kind === 'bergman') {
      const P = { si: 1, p1: 0.03, amp: 80 };
      const draw = () => {
        const base = bergman({});
        const r = bergman({ p1: P.p1, p3: 1e-5 * P.si, I: (t) => 10 + P.amp * Math.exp(-t / 20) });
        $('#gplot', body).innerHTML = plot({ id: 'bg', x: { label: '時間（分）', min: 0, max: 180 }, y: { label: '血糖（mg/dL）', min: 60, max: 320 },
          series: [{ pts: r.t.map((t, i) => [t, r.G[i]]), label: '設定した条件' }, { pts: base.t.map((t, i) => [t, base.G[i]]), label: '健常の目安', dash: true, color: '#6b6f7a' }], hlines: [90] });
        const g120 = r.G[r.t.findIndex(t => t >= 120)];
        $('#gstat', body).innerHTML = `120 分後の血糖：<b>${g120.toFixed(0)} mg/dL</b>（健常の目安 ${base.G[base.t.findIndex(t => t >= 120)].toFixed(0)}）`;
      };
      body.innerHTML = `${modelNote(M.note)}<div class="lr-card"><div class="mono small">dG/dt = −(p₁ + X)G + p₁G_b、dX/dt = −p₂X + p₃(I − I_b)</div>
        ${slider('si', 'インスリン感受性（健常 = 1）', 0.1, 2, 0.05, P.si)}${slider('p1', 'グルコース効果 p₁（/分）', 0.005, 0.06, 0.001, P.p1)}${slider('amp', 'インスリン分泌の大きさ（µU/mL）', 0, 150, 5, P.amp)}
        <div id="gstat" class="small"></div></div><div class="lr-plot" id="gplot"></div>
        <p class="small">考えてみよう：インスリン分泌を 0 に近づける（1 型糖尿病に相当）のと、感受性を下げる（2 型糖尿病の抵抗性に相当）のとでは、曲線の戻り方がどう違うか。</p>`;
      bindSliders(body, P, draw); draw(); record(`nets/${net.id}/model`, 1);
    }
  }
  bindTabs(view, 'cmode', (m) => { pref('netMode', m); ({ predict, operate, model })[m](); });
  ({ predict, operate, model })[mode0]();
}
export function slider(k, label, min, max, step, v, unit = '') {
  return `<label class="lr-slider"><span>${label}</span><input type="range" data-p="${k}" min="${min}" max="${max}" step="${step}" value="${v}"><output data-o="${k}">${v}${unit}</output></label>`;
}
export function bindSliders(root, P, draw) {
  $$('[data-p]', root).forEach(inp => inp.addEventListener('input', () => { P[inp.dataset.p] = +inp.value; const o = $(`[data-o="${inp.dataset.p}"]`, root); if (o) o.textContent = inp.value; draw(); }));
}
function list(view) {
  const L = learnData();
  view.innerHTML = `<div class="fade-in">${head('因果ネットワーク', '学ぶ · 因果・システム', '遺伝子発現の制御・シグナル伝達・ホルモンのフィードバック・神経回路。因子を増やす・減らす・ノックアウトして、下流の変化とその理由をたどります。一部は微分方程式の定量モデルも動かせます。')}
    <div class="lr-mats">${L.nets.map(n => `<a class="lr-mat" href="#learn=net/${e(n.id)}"><span class="lr-kind">${n.model ? '定性＋定量モデル' : '定性'}・予測 ${n.scenarios.length}</span><b>${e(n.title)}</b><small class="muted">${e(n.desc)}</small></a>`).join('')}</div>
  </div>`;
}
