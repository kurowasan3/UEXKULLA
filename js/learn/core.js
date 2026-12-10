// 学ぶの中心：概念データベースの読み込み・概念の理解度・弱点の分析・学習経路（画面を持たない。node でもテストできる）
//   理解度は既存の記録（state.log：問題の解答）と学ぶの記録（state.lrec：図のクイズ・並べかえ・実験の考察など）から毎回計算する。
//   記録の形式は増やすだけ（state.lrec を足した）。
export const FILE_VERSION = '0.4.0';

export const GRADE_SCORE = { full: 1, hint: 0.7, part: 0.5, none: 0 };
const DAY = 86400000;
export const TAU_DAYS = 45;          // 古い結果ほど軽くする時定数（日）
export const MIN_EVIDENCE = 2;       // 理解度を出すのに要る結果の数（問題・課題の数）

let L = null, loading = null;
export function learnData() { return L; }
export function setLearnData(d) { L = index(d); return L; }
export function loadLearn(fetchJSON) {
  if (L) return Promise.resolve(L);
  if (!loading) loading = fetchJSON('data/learn.json').then(d => setLearnData(d)).catch(e => { loading = null; throw e; });
  return loading;
}
function index(d) {
  d.cById = Object.fromEntries(d.concepts.map(c => [c.id, c]));
  for (const k of ['diagrams', 'anims', 'nets', 'laws', 'labs', 'datasets', 'seqs']) d[k] = d[k] || [];
  d.byId = (kind, id) => d[kind].find(x => x.id === id) || null;
  return d;
}

// ---------------------------------------------------------------- 理解度
// 概念ごとに、関係する問題・課題の「最後の結果」を、古いほど軽くして平均する。
//   問題：同じ問題を何度解いても最後の結果だけ（以前の誤りで今の理解を低く見すぎない）
//   課題（lrec）：教材のキー（'dg/cell' など）ごとの最後の得点
export function conceptMastery(state, data = L, now = Date.now()) {
  const last = new Map();
  for (const r of state.log || []) { const o = last.get(r.p); if (!o || r.t >= o.t) last.set(r.p, r); }
  const lrec = state.lrec || {};
  const out = {};
  for (const c of data.concepts) {
    let sw = 0, ss = 0, n = 0, wrong = 0, lastT = 0;
    const add = (score, t) => { const w = Math.exp(-Math.max(0, now - t) / (TAU_DAYS * DAY)); sw += w; ss += w * score; n++; lastT = Math.max(lastT, t); if (score < 0.5) wrong++; };
    for (const pid of c.problems) { const r = last.get(pid); if (r && r.g in GRADE_SCORE) add(GRADE_SCORE[r.g], r.t); }
    for (const [kind, ids] of Object.entries(c.uses || {})) for (const id of ids) {
      for (const [key, rec] of Object.entries(lrec)) if (key === `${kind}/${id}` || key.startsWith(`${kind}/${id}/`)) add(rec.last ?? rec.best ?? 0, rec.t || 0);
    }
    out[c.id] = { n, score: sw ? ss / sw : null, wrong, last: lastT, known: n >= MIN_EVIDENCE };
  }
  return out;
}
export function level(m) {
  if (!m || !m.n) return 'new';
  if (!m.known) return 'some';
  return m.score >= 0.8 ? 'good' : m.score >= 0.5 ? 'mid' : 'weak';
}
export const LEVEL_NAME = { new: '未学習', some: '評価中', good: '定着', mid: '学習中', weak: '苦手' };

// 前提をさかのぼる（近いものから。深さ depth まで）
export function ancestors(cid, data = L, depth = 3) {
  const out = [], seen = new Set([cid]);
  let front = [cid];
  for (let d = 1; d <= depth && front.length; d++) {
    const next = [];
    for (const u of front) for (const v of (data.cById[u]?.requires || [])) if (!seen.has(v)) { seen.add(v); out.push({ id: v, depth: d }); next.push(v); }
    front = next;
  }
  return out;
}
// この概念を前提にする概念（次に学べるもの）
export function dependents(cid, data = L) { return data.concepts.filter(c => (c.requires || []).includes(cid)).map(c => c.id); }

// 弱点の分析：理解度が低い概念と、その前提で「未学習・苦手」のもの
export function weakness(state, data = L, now = Date.now()) {
  const M = conceptMastery(state, data, now);
  const weak = data.concepts.filter(c => M[c.id].known && M[c.id].score < 0.6);
  return weak.map(c => {
    const gaps = ancestors(c.id, data, 2).filter(a => ['new', 'weak', 'some'].includes(level(M[a.id])));
    return { id: c.id, m: M[c.id], gaps: gaps.map(g => ({ id: g.id, level: level(M[g.id]) })), priority: priority(c, M[c.id], now) };
  }).sort((a, b) => b.priority - a.priority);
}
// 復習の優先度：理解度の低さ × 問題の多さ（よく問われる概念ほど高い）× 最後に触れてからの日数（最大 30 日で頭打ち）
export function priority(c, m, now = Date.now()) {
  const low = 1 - (m.score ?? 0.5);
  const weight = Math.log2(2 + (c.problems || []).length);
  const days = m.last ? Math.min(30, (now - m.last) / DAY) : 30;
  return Math.round(low * weight * (0.5 + days / 30) * 100) / 100;
}

// ---------------------------------------------------------------- 学習経路
// 問題（または概念）から：前提の不足 → 構造（図）→ 現象（アニメーション）→ 法則 → 因果 → 実験・データ → 類題
const STEP_KINDS = [
  ['diagrams', 'dg', '図で構造を確かめる'],
  ['anims', 'anim', 'アニメーションで過程を見る'],
  ['laws', 'law', '式を確かめ、値を動かす'],
  ['nets', 'net', '因果のつながりを予測する'],
  ['labs', 'lab', '実験で確かめる'],
  ['datasets', 'data', 'データを解析する'],
  ['seqs', 'seq', '配列で確かめる'],
];
export function pathForConcepts(cids, state, data = L, { exclude = [], now = Date.now() } = {}) {
  const M = conceptMastery(state, data, now);
  const steps = [], seen = new Set();
  const push = (s) => { const k = s.href; if (!seen.has(k)) { seen.add(k); steps.push(s); } };
  // 1. 前提の不足（未学習・苦手・評価中を、近い前提から最大2つ）
  for (const cid of cids) {
    for (const a of ancestors(cid, data, 2)) {
      const lv = level(M[a.id]);
      if (lv === 'good' || lv === 'mid') continue;
      if (steps.filter(s => s.kind === 'concept').length >= 2) break;
      push({ kind: 'concept', id: a.id, href: `#learn=concept/${a.id}`, label: `前提を復習：${data.cById[a.id].name}`, why: lv === 'weak' ? '前提の理解度が低い' : '前提をまだ確かめていない' });
    }
  }
  // 2. その概念のページ（定義と詳細）
  for (const cid of cids) push({ kind: 'concept', id: cid, href: `#learn=concept/${cid}`, label: `概念を確認：${data.cById[cid].name}`, why: '定義と要点' });
  // 3. 教材（種類ごとに1つずつ）
  for (const [k, route, label] of STEP_KINDS) {
    for (const cid of cids) {
      const id = (data.cById[cid].uses || {})[k]?.[0];
      if (id) { const it = data.byId(k, id); push({ kind: route, id, href: `#learn=${route}/${id}`, label: `${label}：${it ? it.title : id}`, why: data.cById[cid].name }); break; }
    }
  }
  // 4. 類題（その概念の問題で、まだ解いていない・最後に間違えたものを優先。最大3問）
  const lastG = new Map();
  for (const r of state.log || []) lastG.set(r.p, r.g);
  const cand = [];
  for (const cid of cids) for (const pid of data.cById[cid].problems) {
    if (exclude.includes(pid) || cand.includes(pid)) continue;
    cand.push(pid);
  }
  const rank = (pid) => (!lastG.has(pid) ? 0 : lastG.get(pid) === 'full' ? 2 : 1);
  const picks = cand.sort((a, b) => rank(a) - rank(b)).slice(0, 3);
  if (picks.length) push({ kind: 'problems', ids: picks, href: `#ids=${picks.join(',')}`, label: `類題を解く（${picks.length}問）`, why: '同じ概念の問題' });
  return steps;
}
export function pathForProblem(pid, state, data = L, opts = {}) {
  const cids = (data.byProblem[pid] || []).slice(0, 2);
  if (!cids.length) return [];
  return pathForConcepts(cids, state, data, { ...opts, exclude: [pid] });
}

// ---------------------------------------------------------------- 学ぶの記録
// state.lrec['dg/cell/name'] = { best: 0〜1, last: 0〜1, n: 回数, t: 時刻 }
export function recordLearn(state, key, score, now = Date.now()) {
  const r = state.lrec || (state.lrec = {});
  const o = r[key] || { best: 0, n: 0 };
  const s = Math.max(0, Math.min(1, Math.round(score * 1000) / 1000));
  r[key] = { best: Math.max(o.best || 0, s), last: s, n: (o.n || 0) + 1, t: now };
  return s > (o.best || 0);
}
// 同期：キーごとに新しい方の last、best は大きい方、n は多い方
export function mergeLrec(a, b) {
  const out = { ...(b || {}) };
  for (const [k, v] of Object.entries(a || {})) {
    const o = out[k];
    if (!o) { out[k] = v; continue; }
    const newer = (v.t || 0) >= (o.t || 0) ? v : o;
    out[k] = { best: Math.max(v.best || 0, o.best || 0), last: newer.last ?? newer.best, n: Math.max(v.n || 0, o.n || 0), t: Math.max(v.t || 0, o.t || 0) };
  }
  return out;
}
