// インタラクティブな図：部位をタップして構造・機能を見る／ラベルの表示切替／拡大縮小／
//   名前を答える（入力・選択肢）・機能を答える・位置を答える・順に並べる・構造と機能の対応
import { learnData } from './core.js';
import { C, $, $$, e, head, tabs, bindTabs, footer, bindProblems, record, scoreHTML, shuffle, conceptChips, problemButton, onStop, pref } from './kit.js';
import { normWord } from '../answer.js';
export const FILE_VERSION = '0.4.0';

const MODES = [['view', '見る'], ['name', '名前'], ['func', '機能'], ['place', '位置'], ['order', '順序'], ['match', '対応']];
const NS = 'http://www.w3.org/2000/svg';

export function render(view, key) {
  const L = learnData();
  const d = L.diagrams.find(x => x.id === key);
  if (!d) return list(view);
  const modes = MODES.filter(([m]) => m !== 'order' || d.orders.length);
  let mode = modes.some(([m]) => m === pref('dgMode')) ? pref('dgMode') : 'view';
  view.innerHTML = `<div class="fade-in">${head(d.title, '学ぶ · 図', e(d.desc), '#learn=dg', '図の一覧')}
    ${tabs('dgmode', modes, mode)}
    <div class="lr-grid2"><div>
      <div class="dg-tools" role="toolbar" aria-label="図の操作">
        <button class="btn small" id="zin" aria-label="拡大">＋</button><button class="btn small" id="zout" aria-label="縮小">−</button><button class="btn small" id="zfit">全体</button>
        <label class="dg-lbl"><input type="checkbox" id="lbl"> ラベルを表示</label>
      </div>
      <div class="dg dgv" id="dgv">${d.svg}</div>
      <p class="muted small dg-hint">ピンをタップ（キーボードは Tab と Enter）。2本指・ホイールで拡大、拡大中はドラッグで移動。</p>
    </div><div id="side" class="dg-side" aria-live="polite"></div></div>
    ${footer(d, { label: 'この図に関係する問題を解く' })}
  </div>`;
  bindProblems(view);
  const box = $('#dgv', view);
  const svg = box.querySelector('svg');
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', d.title);
  const zoom = makeZoom(svg, box);
  $('#zin', view).addEventListener('click', () => zoom.by(1.4));
  $('#zout', view).addEventListener('click', () => zoom.by(1 / 1.4));
  $('#zfit', view).addEventListener('click', () => zoom.reset());
  const lbl = $('#lbl', view);
  lbl.checked = !!pref('dgLabels');
  const side = $('#side', view);
  let pinState = {};   // i → class
  let pinText = (i) => String(i + 1);
  let onPin = null;
  function drawPins() {
    svg.querySelectorAll('.pin, .plab').forEach(n => n.remove());
    const show = lbl.checked && (mode === 'view' || mode === 'order');
    d.parts.forEach((p, i) => {
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', `pin ${pinState[i] || ''}`);
      g.dataset.i = i;
      g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
      g.setAttribute('aria-label', mode === 'view' ? `${i + 1}：${p.label}` : `${i + 1}番`);
      g.innerHTML = `${p.to ? `<path class="lead" d="M${p.x} ${p.y}L${p.to[0]} ${p.to[1]}"/><circle cx="${p.to[0]}" cy="${p.to[1]}" r="2.5" class="tip"/>` : ''}<circle cx="${p.x}" cy="${p.y}" r="11"/><text x="${p.x}" y="${p.y + 4}">${pinText(i)}</text>`;
      svg.appendChild(g);
      if (show) {
        const t = document.createElementNS(NS, 'g');
        const right = p.x < 300;
        t.setAttribute('class', 'plab');
        const tx = right ? p.x + 14 : p.x - 14;
        t.innerHTML = `<text x="${tx}" y="${p.y + 4}" text-anchor="${right ? 'start' : 'end'}">${e(p.label)}</text>`;
        svg.appendChild(t);
      }
      const act = () => { if (!zoom.moved()) onPin && onPin(i); };
      g.addEventListener('click', act);
      g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onPin && onPin(i); } });
    });
  }
  lbl.addEventListener('change', () => { pref('dgLabels', lbl.checked); drawPins(); });
  const run = (m) => { mode = m; pref('dgMode', m); pinState = {}; pinText = (i) => String(i + 1); onPin = null; ({ view: viewMode, name: nameMode, func: funcMode, place: placeMode, order: orderMode, match: matchMode })[m](); };
  bindTabs(view, 'dgmode', run);

  // ---------- 見る
  function viewMode() {
    let sel = -1;
    const show = () => {
      pinState = sel >= 0 ? { [sel]: 'sel' } : {};
      drawPins();
      if (sel < 0) { side.innerHTML = `<div class="lr-card"><h3>部位</h3><ol class="dg-legend">${d.parts.map((p, i) => `<li><button data-i="${i}"><b>${i + 1}</b> ${e(p.label)}</button></li>`).join('')}</ol></div>`; }
      else side.innerHTML = partCard(d.parts[sel], sel);
      $$('.dg-legend button', side).forEach(b => b.addEventListener('click', () => { sel = +b.dataset.i; show(); }));
      $('#pback', side)?.addEventListener('click', () => { sel = -1; show(); });
      bindProblems(side); C.math(side);
    };
    onPin = (i) => { sel = sel === i ? -1 : i; show(); };
    show();
  }
  function partCard(p, i) {
    const L2 = learnData();
    const c = p.concept && L2.cById[p.concept];
    return `<div class="lr-card fade-in"><div class="muted small">${i + 1} / ${d.parts.length}</div><h3>${e(p.label)}</h3>
      <dl class="lr-kv"><dt>構造</dt><dd>${e(p.struct)}</dd><dt>機能</dt><dd>${e(p.func)}</dd></dl>
      ${p.terms?.length ? `<p class="small muted">関連用語：${p.terms.map(e).join('、')}</p>` : ''}
      ${c ? `<p class="small">概念：</p>${conceptChips([c.id], { withLevel: true })}${problemButton(c.problems.slice(0, 8), 'この部位の概念の問題を解く')}` : ''}
      <button class="btn small" id="pback">部位の一覧へ</button></div>`;
  }

  // ---------- 名前を答える（入力。わからなければ選択肢）
  function nameMode() {
    const order = shuffle(d.parts.map((_, i) => i));
    let k = 0, score = 0, choices = false;
    const done = new Set();
    const step = () => {
      const cur = order[k];
      if (cur === undefined) return finish('name', score, d.parts.length);
      pinState = Object.fromEntries([...done].map(i => [i, 'ok']));
      pinState[cur] = 'sel';
      pinText = (i) => (done.has(i) ? '✓' : i === cur ? '?' : '');
      drawPins();
      const opts = shuffle([d.parts[cur].label, ...shuffle(d.parts.filter((_, i) => i !== cur).map(p => p.label)).slice(0, 3)]);
      side.innerHTML = `<div class="lr-card"><div class="muted small">${k + 1} / ${d.parts.length}</div><h3>「?」の部位の名前は？</h3>
        <form id="nf" class="lr-row"><input id="nin" class="search-input" autocomplete="off" aria-label="部位の名前" placeholder="名前を入力"><button class="btn primary">答える</button></form>
        ${choices ? `<div class="opts dg-opts">${opts.map(o => `<button class="chipbtn" data-w="${e(o)}">${e(o)}</button>`).join('')}</div>` : '<button class="btn small ghost" id="showc">選択肢を出す（得点は半分）</button>'}
        <div id="fb" class="dg-fb"></div></div>`;
      const answer = (w, viaChoice) => {
        const ok = normWord(w) === normWord(d.parts[cur].label);
        if (ok) { score += viaChoice ? 0.5 : (choices ? 0.5 : 1); done.add(cur); k++; choices = false; C.play('correct'); step(); flash(`✓ ${d.parts[cur].label}：${d.parts[cur].func}`); }
        else { C.play('wrong'); $('#fb', side).innerHTML = `<span class="lr-ng">ちがいます</span>${choices ? '' : '（選択肢を出すこともできます）'}`; }
      };
      $('#nf', side).addEventListener('submit', (ev) => { ev.preventDefault(); const w = $('#nin', side).value.trim(); if (w) answer(w, false); });
      $('#showc', side)?.addEventListener('click', () => { choices = true; step(); });
      $$('.dg-opts [data-w]', side).forEach(b => b.addEventListener('click', () => answer(b.dataset.w, true)));
      if (!choices) $('#nin', side).focus({ preventScroll: true });
    };
    const flash = (t) => { const f = document.createElement('p'); f.className = 'small dg-flash'; f.textContent = t; side.prepend(f); };
    onPin = null;
    step();
  }
  // ---------- 機能を答える
  function funcMode() {
    const order = shuffle(d.parts.map((_, i) => i));
    let k = 0, ok = 0;
    const step = () => {
      const cur = order[k];
      if (cur === undefined) return finish('func', ok, d.parts.length);
      pinState = { [cur]: 'sel' }; pinText = (i) => (i === cur ? '?' : ''); drawPins();
      const opts = shuffle([cur, ...shuffle(d.parts.map((_, i) => i).filter(i => i !== cur)).slice(0, 3)]);
      side.innerHTML = `<div class="lr-card"><div class="muted small">${k + 1} / ${d.parts.length}</div><h3>「?」の部位のはたらきは？</h3>
        <div class="dg-fopts">${opts.map(i => `<button class="btn block dg-fopt" data-i="${i}">${e(d.parts[i].func)}</button>`).join('')}</div><div id="fb" class="dg-fb"></div></div>`;
      let tried = false;
      $$('.dg-fopt', side).forEach(b => b.addEventListener('click', () => {
        if (+b.dataset.i === cur) { if (!tried) ok++; C.play('correct'); k++; step(); }
        else { tried = true; C.play('wrong'); b.classList.add('ng'); $('#fb', side).innerHTML = `<span class="lr-ng">ちがいます</span>：それは「${e(d.parts[+b.dataset.i].label)}」のはたらき`; }
      }));
    };
    step();
  }
  // ---------- 位置を答える
  function placeMode() {
    const order = shuffle(d.parts.map((_, i) => i));
    let k = 0, ok = 0, tried = false;
    const done = new Set();
    const step = () => {
      const cur = order[k];
      if (cur === undefined) return finish('place', ok, d.parts.length);
      pinState = Object.fromEntries([...done].map(i => [i, 'ok'])); pinText = (i) => (done.has(i) ? '✓' : ''); drawPins();
      side.innerHTML = `<div class="lr-card"><div class="muted small">${k + 1} / ${d.parts.length}</div><h3>「${e(d.parts[cur].label)}」はどこ？</h3><p class="muted small">図のピンをタップ</p><div id="fb" class="dg-fb"></div></div>`;
    };
    onPin = (i) => {
      const cur = order[k];
      if (cur === undefined || done.has(i)) return;
      if (i === cur) { if (!tried) ok++; tried = false; done.add(i); k++; C.play('correct'); step(); }
      else { tried = true; C.play('wrong'); pinState = { ...pinState, [i]: 'ng' }; drawPins(); $('#fb', side).innerHTML = `<span class="lr-ng">ちがいます</span>（それは ${e(d.parts[i].label)}）`; }
    };
    step();
  }
  // ---------- 順に並べる（ピンを順にタップ）
  function orderMode() {
    let oi = 0, seq = [], checked = false;
    const step = () => {
      const o = d.orders[oi];
      pinState = Object.fromEntries(seq.map(i => [i, checked ? (o.seq[seq.indexOf(i)] === i ? 'ok' : 'ng') : 'sel']));
      pinText = (i) => (seq.includes(i) ? String(seq.indexOf(i) + 1) : '');
      drawPins();
      const right = seq.filter((x, j) => x === o.seq[j]).length;
      side.innerHTML = `<div class="lr-card">${d.orders.length > 1 ? `<div class="lr-row">${d.orders.map((x, j) => `<button class="chipbtn ${j === oi ? 'on' : ''}" data-o="${j}">${e(x.title)}</button>`).join('')}</div>` : ''}
        <h3>${e(o.title)}</h3><p class="small">${o.seq.length}つの部位を、順にピンをタップして並べる。</p>
        <ol class="dg-seq">${seq.map(i => `<li>${e(d.parts[i].label)}</li>`).join('')}</ol>
        <div class="btn-row">${checked ? '<button class="btn primary" id="oag">もう一度</button>' : `<button class="btn primary" id="ock" ${seq.length === o.seq.length ? '' : 'disabled'}>判定</button><button class="btn ghost" id="ors">やり直す</button>`}</div>
        ${checked ? `${scoreHTML(right, o.seq.length, false)}<p class="small"><b>正しい順</b>：${o.seq.map(i => e(d.parts[i].label)).join(' → ')}</p><p class="small">${e(o.why)}</p>` : ''}</div>`;
      $$('[data-o]', side).forEach(b => b.addEventListener('click', () => { oi = +b.dataset.o; seq = []; checked = false; step(); }));
      $('#ors', side)?.addEventListener('click', () => { seq = []; step(); });
      $('#oag', side)?.addEventListener('click', () => { seq = []; checked = false; step(); });
      $('#ock', side)?.addEventListener('click', () => { checked = true; const r = seq.filter((x, j) => x === o.seq[j]).length; record(`dg/${d.id}/order${oi}`, r / o.seq.length); C.play(r === o.seq.length ? 'full' : 'part'); step(); });
    };
    onPin = (i) => { if (checked) return; const o = d.orders[oi]; if (seq.includes(i)) seq = seq.filter(x => x !== i); else if (seq.length < o.seq.length) seq.push(i); C.play('tap'); step(); };
    step();
  }
  // ---------- 構造と機能の対応（左の構造 → 右の機能）
  function matchMode() {
    const pick = shuffle(d.parts.map((_, i) => i)).slice(0, Math.min(5, d.parts.length));
    const right = shuffle(pick);
    let selL = null, pairs = {}, checked = false;
    pinState = {}; pinText = (i) => (pick.includes(i) ? String(pick.indexOf(i) + 1) : ''); drawPins();
    const step = () => {
      const nOk = pick.filter(i => pairs[i] === i).length;
      side.innerHTML = `<div class="lr-card"><h3>構造と機能を結ぶ</h3><p class="small muted">左の部位を選び、右のはたらきを選ぶ。</p>
        <div class="dg-match"><div>${pick.map((i, j) => `<button class="chipbtn ${selL === i ? 'on' : ''} ${checked ? (pairs[i] === i ? 'okc' : 'ngc') : pairs[i] != null ? 'used' : ''}" data-l="${i}"><b>${j + 1}</b> ${e(d.parts[i].label)}</button>`).join('')}</div>
        <div>${right.map(i => { const by = Object.keys(pairs).find(k => pairs[k] === i); return `<button class="btn block dg-fopt ${by != null ? 'used' : ''}" data-r="${i}">${by != null ? `<b>${pick.indexOf(+by) + 1}</b> ` : ''}${e(d.parts[i].func)}</button>`; }).join('')}</div></div>
        <div class="btn-row">${checked ? '<button class="btn primary" id="mag">もう一度</button>' : `<button class="btn primary" id="mck" ${Object.keys(pairs).length === pick.length ? '' : 'disabled'}>判定</button>`}</div>
        ${checked ? scoreHTML(nOk, pick.length, false) + (nOk < pick.length ? `<ul class="small">${pick.filter(i => pairs[i] !== i).map(i => `<li><b>${e(d.parts[i].label)}</b>：${e(d.parts[i].func)}</li>`).join('')}</ul>` : '') : ''}</div>`;
      $$('[data-l]', side).forEach(b => b.addEventListener('click', () => { if (checked) return; selL = +b.dataset.l; step(); }));
      $$('[data-r]', side).forEach(b => b.addEventListener('click', () => {
        if (checked || selL == null) return;
        const r = +b.dataset.r;
        for (const k of Object.keys(pairs)) if (pairs[k] === r) delete pairs[k];
        pairs[selL] = r; selL = null; C.play('tap'); step();
      }));
      $('#mck', side)?.addEventListener('click', () => { checked = true; const n = pick.filter(i => pairs[i] === i).length; record(`dg/${d.id}/match`, n / pick.length); C.play(n === pick.length ? 'full' : 'part'); step(); });
      $('#mag', side)?.addEventListener('click', () => matchMode());
    };
    step();
  }
  function finish(m, ok, n) {
    const best = record(`dg/${d.id}/${m}`, ok / n);
    C.play(ok >= n ? 'full' : 'part');
    pinState = {}; pinText = (i) => String(i + 1); drawPins();
    side.innerHTML = `<div class="lr-card">${scoreHTML(Math.round(ok * 10) / 10, n, best)}<div class="btn-row"><button class="btn primary" id="again">もう一度</button><button class="btn" id="toview">図を見て確かめる</button></div></div>`;
    $('#again', side).addEventListener('click', () => run(m));
    $('#toview', side).addEventListener('click', () => $('#dgmode button[data-t="view"]', view).click());
  }
  run(mode);
}

// 拡大縮小：viewBox を動かす（ホイール・2本指・ボタン、拡大中はドラッグで移動）
function makeZoom(svg, box) {
  const vb0 = svg.viewBox.baseVal;
  const base = { x: vb0.x, y: vb0.y, w: vb0.width, h: vb0.height };
  let v = { ...base }, moved = false;
  const apply = () => svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
  const clampV = () => {
    v.w = Math.min(base.w, Math.max(base.w / 6, v.w)); v.h = v.w * base.h / base.w;
    v.x = Math.min(base.x + base.w - v.w, Math.max(base.x, v.x)); v.y = Math.min(base.y + base.h - v.h, Math.max(base.y, v.y));
  };
  const zoomAt = (f, fx = 0.5, fy = 0.5) => { const cx = v.x + v.w * fx, cy = v.y + v.h * fy; v.w /= f; v.h /= f; v.x = cx - v.w * fx; v.y = cy - v.h * fy; clampV(); apply(); };
  const rel = (ev) => { const r = svg.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height]; };
  box.addEventListener('wheel', (ev) => { if (!ev.ctrlKey && Math.abs(ev.deltaY) < 1) return; ev.preventDefault(); const [fx, fy] = rel(ev); zoomAt(ev.deltaY < 0 ? 1.15 : 1 / 1.15, fx, fy); }, { passive: false });
  const ptrs = new Map();
  let start = null;
  box.addEventListener('pointerdown', (ev) => { ptrs.set(ev.pointerId, [ev.clientX, ev.clientY]); moved = false; start = { v: { ...v }, p: [ev.clientX, ev.clientY], d: null }; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; start.d = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  box.addEventListener('pointermove', (ev) => {
    if (!ptrs.has(ev.pointerId) || !start) return;
    ptrs.set(ev.pointerId, [ev.clientX, ev.clientY]);
    const r = svg.getBoundingClientRect();
    if (ptrs.size === 2 && start.d) {
      const [a, b] = [...ptrs.values()];
      const f = Math.hypot(a[0] - b[0], a[1] - b[1]) / start.d;
      v = { ...start.v }; zoomAt(f, ((a[0] + b[0]) / 2 - r.left) / r.width, ((a[1] + b[1]) / 2 - r.top) / r.height); moved = true; return;
    }
    const dx = ev.clientX - start.p[0], dy = ev.clientY - start.p[1];
    if (Math.hypot(dx, dy) > 5 && v.w < base.w) {
      moved = true;
      v.x = start.v.x - dx * v.w / r.width; v.y = start.v.y - dy * v.h / r.height; clampV(); apply();
      box.setPointerCapture?.(ev.pointerId);
    }
  });
  const up = (ev) => { ptrs.delete(ev.pointerId); if (!ptrs.size) setTimeout(() => { moved = false; }, 0); };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  onStop(() => ptrs.clear());
  return { by: (f) => zoomAt(f), reset: () => { v = { ...base }; apply(); }, moved: () => moved };
}

function list(view) {
  const L = learnData();
  const best = C.state().lrec || {};
  const groups = new Map();
  for (const d of L.diagrams) {
    const s = (C.fieldByKey(L.cById[d.concepts[0]].fields[0]) || {}).subject || 'その他';
    if (!groups.has(s)) groups.set(s, []); groups.get(s).push(d);
  }
  const tried = (d) => Object.keys(best).filter(k => k.startsWith(`dg/${d.id}/`)).length;
  view.innerHTML = `<div class="fade-in">${head('インタラクティブな図', '学ぶ · 概念・構造', '部位をタップして構造と機能を確かめ、ラベルを隠して名前・機能・位置を答え、過程の順に並べます。')}
    ${[...groups].map(([s, ds]) => `<h2>${e(s)}</h2><div class="lr-list-grid">${ds.map(d => `<a class="lr-thumb" href="#learn=dg/${e(d.id)}"><div class="dg th" aria-hidden="true">${d.svg}</div><b>${e(d.title)}</b><small>${d.parts.length}か所${d.orders.length ? '・順序' : ''}${tried(d) ? '・挑戦済み' : ''}</small></a>`).join('')}</div>`).join('')}
  </div>`;
}
