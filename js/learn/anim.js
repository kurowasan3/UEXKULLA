// 生命現象のアニメーション：再生・停止・コマ送り/戻し・速度・段階の解説・ラベル・関連する概念と法則・順に並べる
import { learnData } from './core.js';
import { C, $, $$, e, head, tabs, bindTabs, footer, bindProblems, record, scoreHTML, shuffle, onStop, pref } from './kit.js';
import { frame, ANIMS, VIEWBOX } from './animdraw.js';
export const FILE_VERSION = '0.4.0';

export function render(view, key) {
  const L = learnData();
  const a = L.anims.find(x => x.id === key);
  if (!a || !ANIMS[a.id]) return list(view);
  const n = a.stages.length;
  let T = 0, playing = false, speed = pref('animSpeed') || 1, raf = 0, last = 0;
  const DUR = 3.5;   // 1段階の秒数（×1）
  const laws = (a.laws || []).map(id => L.laws.find(x => x.id === id)).filter(Boolean);
  view.innerHTML = `<div class="fade-in">${head(a.title, '学ぶ · 生命現象', '', '#learn=anim', 'アニメーションの一覧')}
    ${tabs('amode', [['play', '見る'], ['order', '順に並べる']], 'play')}
    <div id="abody"></div>
    ${laws.length ? `<h2>関係する式</h2><div class="lr-chips">${laws.map(l => `<a class="lr-chip" href="#learn=law/${e(l.id)}">${e(l.title)}</a>`).join('')}</div>` : ''}
    ${footer(a)}
  </div>`;
  bindProblems(view);
  const body = $('#abody', view);
  const stop = () => { playing = false; cancelAnimationFrame(raf); };
  onStop(stop);
  function showPlay() {
    body.innerHTML = `<div class="anim-box ${pref('animLabels') === false ? 'nolab' : ''}" id="abox"><svg viewBox="${VIEWBOX}" id="asvg" role="img" aria-label="${e(a.title)}"></svg></div>
      <input type="range" id="aseek" min="0" max="${n}" step="0.01" value="0" aria-label="再生位置">
      <div class="anim-ctrl" role="toolbar" aria-label="再生の操作">
        <button class="btn small" id="aprev" aria-label="前の段階">⏮</button>
        <button class="btn primary" id="aplay" aria-label="再生">▶</button>
        <button class="btn small" id="anext" aria-label="次の段階">⏭</button>
        <select id="aspd" aria-label="再生速度">${[0.5, 1, 1.5, 2].map(v => `<option value="${v}" ${v === speed ? 'selected' : ''}>×${v}</option>`).join('')}</select>
        <label class="dg-lbl"><input type="checkbox" id="alab" ${pref('animLabels') === false ? '' : 'checked'}> ラベル</label>
      </div>
      <div class="panel anim-cap" id="acap" aria-live="polite"></div>
      <ol class="anim-stages" id="astages">${a.stages.map((s, i) => `<li><button data-i="${i}"><b>${i + 1}</b>${e(s.name)}</button></li>`).join('')}</ol>`;
    const svg = $('#asvg', body), cap = $('#acap', body), seek = $('#aseek', body);
    let shown = -1;
    const draw = () => {
      const s = Math.min(n - 1, Math.floor(T)), u = T >= n ? 1 : T - s;
      svg.innerHTML = frame(a.id, s, u);
      seek.value = T;
      if (s !== shown) {
        shown = s;
        const st = a.stages[s];
        cap.innerHTML = `<div class="anim-step">${s + 1} / ${n}　<b>${e(st.name)}</b></div><p>${e(st.text)}</p>${st.key ? `<p class="anim-key">要点：${e(st.key)}</p>` : ''}`;
        $$('#astages button', body).forEach(b => b.classList.toggle('on', +b.dataset.i === s));
      }
      $('#aplay', body).textContent = playing ? '⏸' : '▶';
      $('#aplay', body).setAttribute('aria-label', playing ? '一時停止' : '再生');
    };
    const tick = (now) => {
      if (!playing) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      T = Math.min(n, T + dt * speed / DUR);
      if (T >= n) { T = n; playing = false; record(`anims/${a.id}/watch`, 1); }
      draw();
      if (playing) raf = requestAnimationFrame(tick);
    };
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    $('#aplay', body).addEventListener('click', () => {
      if (playing) { stop(); draw(); return; }
      if (T >= n) T = 0;
      if (reduce) { T = Math.min(n - 1, Math.floor(T) + 1); draw(); return; }   // 動きを減らす設定ではコマ送り
      playing = true; last = performance.now(); raf = requestAnimationFrame(tick); draw();
    });
    $('#aprev', body).addEventListener('click', () => { stop(); T = Math.max(0, (T % 1 < 0.05 ? Math.floor(T) - 1 : Math.floor(T))); draw(); });
    $('#anext', body).addEventListener('click', () => { stop(); T = Math.min(n - 1, Math.floor(T) + 1); draw(); });
    $('#aspd', body).addEventListener('change', (ev) => { speed = +ev.target.value; pref('animSpeed', speed); });
    $('#alab', body).addEventListener('change', (ev) => { pref('animLabels', ev.target.checked); $('#abox', body).classList.toggle('nolab', !ev.target.checked); });
    seek.addEventListener('input', () => { stop(); T = +seek.value; draw(); });
    $$('#astages button', body).forEach(b => b.addEventListener('click', () => { stop(); T = +b.dataset.i; draw(); }));
    draw();
  }
  function showOrder() {
    stop();
    const right = a.stages.map((_, i) => i);
    let pool = shuffle(right), seq = [], checked = false;
    if (pool.every((x, i) => x === i)) pool.reverse();
    const draw = () => {
      const ok = seq.filter((x, k) => x === k).length;
      body.innerHTML = `<p class="sub">段階を、起こる順にタップして並べる。</p>
        <div class="anim-seq">${seq.length ? seq.map((i, k) => `<button class="chipbtn ${checked ? (i === k ? 'okc' : 'ngc') : 'on'}" data-un="${i}"><b>${k + 1}</b> ${e(a.stages[i].name)}</button>`).join('') : '<span class="muted small">ここに並びます</span>'}</div>
        <div class="opts anim-pool">${pool.filter(i => !seq.includes(i)).map(i => `<button class="chipbtn" data-i="${i}">${e(a.stages[i].name)}</button>`).join('')}</div>
        <div class="btn-row">${checked ? '<button class="btn primary" id="oagain">もう一度</button>' : `<button class="btn primary" id="ocheck" ${seq.length === n ? '' : 'disabled'}>判定</button><button class="btn ghost" id="oreset">並べ直す</button>`}</div>
        ${checked ? scoreHTML(ok, n, false) + (ok < n ? `<ol class="small">${a.stages.map(s => `<li>${e(s.name)}</li>`).join('')}</ol><p class="muted small">↑ 正しい順</p>` : '') : ''}`;
      $$('[data-i]', body).forEach(b => b.addEventListener('click', () => { if (checked) return; seq.push(+b.dataset.i); C.play('tap'); draw(); }));
      $$('[data-un]', body).forEach(b => b.addEventListener('click', () => { if (checked) return; seq = seq.filter(x => x !== +b.dataset.un); draw(); }));
      $('#oreset', body)?.addEventListener('click', () => { seq = []; draw(); });
      $('#oagain', body)?.addEventListener('click', () => { pool = shuffle(right); seq = []; checked = false; draw(); });
      $('#ocheck', body)?.addEventListener('click', () => { checked = true; const k = seq.filter((x, j) => x === j).length; record(`anims/${a.id}/order`, k / n); C.play(k === n ? 'full' : 'part'); draw(); });
    };
    draw();
  }
  bindTabs(view, 'amode', (m) => (m === 'play' ? showPlay() : showOrder()));
  showPlay();
}

function list(view) {
  const L = learnData();
  const groups = new Map();
  for (const a of L.anims) {
    const s = (C.fieldByKey(L.cById[a.concepts[0]].fields[0]) || {}).subject || 'その他';
    if (!groups.has(s)) groups.set(s, []); groups.get(s).push(a);
  }
  view.innerHTML = `<div class="fade-in">${head('生命現象のアニメーション', '学ぶ · 生命現象', '段階ごとに止めたり戻したりしながら、何がどの順に起こるかを確かめます。活動電位はホジキン＝ハクスリー方程式を解いた結果で動きます。')}
    ${[...groups].map(([s, as]) => `<h2>${e(s)}</h2><div class="lr-list-grid">${as.map(a => `<a class="lr-thumb" href="#learn=anim/${e(a.id)}"><div class="th anim-box" aria-hidden="true"><svg viewBox="${VIEWBOX}">${frame(a.id, Math.min(a.stages.length - 1, 2), 0.6)}</svg></div><b>${e(a.title)}</b><small>${a.stages.length}段階</small></a>`).join('')}</div>`).join('')}
  </div>`;
}
