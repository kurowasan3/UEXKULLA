// 学ぶ：概念データベース・理解度・学習経路・記録の同期、数理モデル（js/learn/models.js）の数値の検証
import fs from 'node:fs';
import { setLearnData, conceptMastery, level, ancestors, weakness, pathForProblem, recordLearn, mergeLrec } from '../js/learn/core.js';
import { mergeState } from '../js/store.js';
let n = 0, failed = 0;
const ok = (c, msg) => { n++; if (!c) { failed++; console.log('✗', msg); } };
const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg}：${a} ≠ ${b}（許容 ${tol}）`);
export { ok, near };

const L = setLearnData(JSON.parse(fs.readFileSync(new URL('../data/learn.json', import.meta.url))));
ok(L.concepts.length >= 60, '概念が60以上');
ok(L.concepts.every(c => c.def && c.detail && c.fields.length), 'すべての概念に定義・詳細・分野');
ok(L.concepts.filter(c => c.problems.length).length >= 60, '問題と結びつく概念が60以上');
// 前提をさかのぼる
const anc = ancestors('action-potential', L, 3).map(a => a.id);
ok(anc.includes('resting-potential') && anc.includes('transport') && anc.includes('membrane'), '活動電位の前提に静止膜電位・膜輸送・生体膜');
// 理解度：問題の最後の結果だけを使う・古いほど軽い
const now = Date.UTC(2026, 11, 10);
const ap = L.cById['action-potential'];
const st = { log: [{ p: ap.problems[0], t: now - 1000, g: 'none' }, { p: ap.problems[1], t: now - 2000, g: 'none' }, { p: ap.problems[0], t: now - 5000, g: 'full' }] };
const M = conceptMastery(st, L, now);
ok(M['action-potential'].n === 2 && M['action-potential'].score === 0 && level(M['action-potential']) === 'weak', '最後の結果で苦手と判定');
ok(level(M['membrane']) === 'new', '結果のない概念は未学習');
const W = weakness(st, L, now);
const wa = W.find(w => w.id === 'action-potential');
ok(wa && wa.gaps.some(g => g.id === 'resting-potential'), '弱点の分析：前提の不足（静止膜電位）を見つける');
// 学習経路：前提の復習 → 概念 → 教材 → 類題（解いた問題は除く）
const path = pathForProblem(ap.problems[0], st, L, { now });
ok(path.length >= 3 && path[0].kind === 'concept', '学習経路は前提の復習から始まる');
const probs = path.find(s => s.kind === 'problems');
ok(probs && !probs.ids.includes(ap.problems[0]), '類題に元の問題を含めない');
// 学ぶの記録と同期
const s1 = {}; recordLearn(s1, 'dg/neuron/name', 0.5, 100); recordLearn(s1, 'dg/neuron/name', 0.9, 200);
ok(s1.lrec['dg/neuron/name'].best === 0.9 && s1.lrec['dg/neuron/name'].n === 2, '記録：最高点と回数');
const m = mergeLrec({ a: { best: 0.4, last: 0.4, n: 3, t: 50 } }, { a: { best: 0.8, last: 0.2, n: 1, t: 90 }, b: { best: 1, last: 1, n: 1, t: 10 } });
ok(m.a.best === 0.8 && m.a.last === 0.2 && m.a.n === 3 && m.a.t === 90 && m.b, '記録の合わせ方：新しい方の last・大きい方の best・多い方の n');
const merged = mergeState({ schema: 1, log: [], lrec: { x: { best: 1, last: 1, n: 1, t: 5 } } }, { schema: 1, log: [], lrec: { y: { best: 0.5, last: 0.5, n: 1, t: 6 } } });
ok(merged.lrec.x && merged.lrec.y, '同期（mergeState）で学ぶの記録を両方残す');

// 数理モデル（あれば）
if (fs.existsSync(new URL('../js/learn/models.js', import.meta.url))) {
  const T = await import('./learn_models.test.mjs');
  const r = await T.run();
  n += r.n; failed += r.failed;
}
console.log(failed ? `learn.test: ${failed} / ${n} 件失敗` : `learn.test: ${n} 件 OK`);
process.exit(failed ? 1 : 0);
