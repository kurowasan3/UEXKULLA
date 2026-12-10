// 学ぶの画面で共通に使う部品（見出し・タブ・概念のチップ・問題のボタン・出典・記録）
import { learnData, conceptMastery, level, LEVEL_NAME, recordLearn } from './core.js';
export const FILE_VERSION = '0.4.0';

export let C = null;   // アプリから渡される道具（esc・math・state・save・openIds・toast・play・FIELDS・fieldByKey…）
export function setCtx(ctx) { C = ctx; }
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const e = (s) => C.esc(s ?? '');
export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 画面を離れるときに止めるもの（アニメーション・タイマー）
let stoppers = [];
export const onStop = (fn) => stoppers.push(fn);
export function stopAll() { stoppers.forEach(f => { try { f(); } catch { /* 無視 */ } }); stoppers = []; }

export const AREAS = {
  concept: { name: '概念・構造', icon: 'node' },
  life: { name: '生命現象', icon: 'play' },
  system: { name: '因果・システム', icon: 'flow' },
  law: { name: '数理・法則', icon: 'law' },
  lab: { name: '実験・解析', icon: 'flask' },
  research: { name: '配列・研究', icon: 'seq' },
};
export const KIND_ROUTE = { diagrams: 'dg', anims: 'anim', nets: 'net', laws: 'law', labs: 'lab', datasets: 'data', seqs: 'seq' };
export const KIND_NAME = { diagrams: '図', anims: 'アニメーション', nets: '因果・システム', laws: '法則', labs: '実験', datasets: 'データ解析', seqs: '配列' };

export function head(title, kicker, sub = '', back = '#learn', backLabel = '学ぶ') {
  return `<a class="back" href="${back}">‹ ${e(backLabel)}</a><div class="kicker">${e(kicker)}</div><h1>${e(title)}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}`;
}
export function tabs(id, items, cur) {
  return `<div class="segment lr-tabs" id="${id}" role="tablist">${items.map(([k, label]) => `<button role="tab" aria-selected="${k === cur}" data-t="${k}" class="${k === cur ? 'on' : ''}">${e(label)}</button>`).join('')}</div>`;
}
export function bindTabs(root, id, fn) {
  $$(`#${id} button`, root).forEach(b => b.addEventListener('click', () => {
    $$(`#${id} button`, root).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    fn(b.dataset.t);
  }));
}
export function masteryChip(cid) {
  const M = conceptMastery(C.state(), learnData());
  const lv = level(M[cid]);
  return `<span class="lv lv-${lv}" title="理解度：${LEVEL_NAME[lv]}${M[cid].n ? `（結果 ${M[cid].n}件）` : ''}">${LEVEL_NAME[lv]}</span>`;
}
export function conceptChips(cids, { withLevel = false } = {}) {
  const L = learnData();
  return `<div class="lr-chips">${cids.filter(id => L.cById[id]).map(id => `<a class="lr-chip" href="#learn=concept/${e(id)}">${e(L.cById[id].name)}${withLevel ? masteryChip(id) : ''}</a>`).join('')}</div>`;
}
export function problemButton(ids, label = 'この内容の問題を解く') {
  ids = [...new Set(ids)].filter(id => C.entryById(id));
  if (!ids.length) return '';
  return `<button class="btn primary block lr-prob" data-ids="${ids.join(',')}">${e(label)}（${ids.length}問）</button>`;
}
export function bindProblems(root) { $$('.lr-prob', root).forEach(b => b.addEventListener('click', () => C.openIds(b.dataset.ids.split(',')))); }
// 教材の下に置く「関係する概念・問題・出典」
export function footer(item, { label = 'この内容の問題を解く' } = {}) {
  const L = learnData();
  const ids = [...(item.problems || []), ...(item.concepts || []).flatMap(c => L.cById[c]?.problems || [])];
  return `<section class="lr-foot">
    ${item.concepts?.length ? `<h2>関係する概念</h2>${conceptChips(item.concepts, { withLevel: true })}` : ''}
    ${problemButton(ids.slice(0, 12), label)}
    ${sourcesHTML(item.sources)}
  </section>`;
}
export function sourcesHTML(ids) {
  const L = learnData();
  const ss = (ids || []).map(id => L.sources.find(s => s.id === id)).filter(Boolean);
  if (!ss.length) return '';
  return `<details class="lr-src"><summary>出典・参考</summary><ul>${ss.map(s => `<li>${e(s.cite)}${s.url ? ` <a href="${e(s.url)}" target="_blank" rel="noopener">リンク</a>` : ''}</li>`).join('')}</ul></details>`;
}
export function record(key, score) { const best = recordLearn(C.state(), key, score); C.save(); return best; }
export function scoreHTML(ok, n, isBest) {
  const pct = Math.round(ok / n * 100);
  return `<div class="result ${pct >= 80 ? 'ok' : 'ng'} fade-in" role="status"><b>${ok} / ${n}（${pct}%）</b>${isBest ? '<small>　自己ベスト</small>' : ''}</div>`;
}
// 定量モデルの注意書き（仮定・適用範囲・実際との違い）
export function modelNote(note) {
  if (!note) return '';
  return `<details class="lr-model" open><summary>このモデルの仮定と限界</summary>${note.assume ? `<p><b>仮定</b>：${e(note.assume)}</p>` : ''}${note.range ? `<p><b>適用範囲</b>：${e(note.range)}</p>` : ''}${note.real ? `<p><b>実際との違い</b>：${e(note.real)}</p>` : ''}</details>`;
}
// 画面の好み（タブ・表示の切替など）は端末だけに置く（同期する記録には入れない）
export function pref(k, v) {
  try {
    if (v === undefined) { const s = localStorage.getItem('uexkulla-learn-' + k); return s == null ? null : JSON.parse(s); }
    localStorage.setItem('uexkulla-learn-' + k, JSON.stringify(v));
  } catch { /* 保存できない環境では覚えない */ }
  return v;
}
