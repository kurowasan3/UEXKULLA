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

// 図：部位の説明・ピンの位置（図の中・近すぎない）・順序の参照
for (const d of L.diagrams) {
  const vb = (d.svg.match(/viewBox="([^"]+)"/) || [])[1].split(/\s+/).map(Number);
  ok(d.parts.length >= 4, `図 ${d.id}：部位が4つ以上`);
  for (const p of d.parts) {
    ok(p.label && p.struct && p.func, `図 ${d.id}/${p.label}：名前・構造・機能`);
    ok(p.x >= vb[0] + 8 && p.x <= vb[0] + vb[2] - 8 && p.y >= vb[1] + 8 && p.y <= vb[1] + vb[3] - 8, `図 ${d.id}/${p.label}：ピンが図の中`);
    ok(!p.concept || L.cById[p.concept], `図 ${d.id}/${p.label}：概念 ${p.concept} がある`);
  }
  for (let i = 0; i < d.parts.length; i++) for (let j = i + 1; j < d.parts.length; j++) {
    const a = d.parts[i], b = d.parts[j];
    ok(Math.hypot(a.x - b.x, a.y - b.y) >= 22, `図 ${d.id}：ピン ${a.label} と ${b.label} が近すぎて押し分けられない`);
  }
  ok(new Set(d.parts.map(p => p.label)).size === d.parts.length, `図 ${d.id}：部位の名前が重複`);
  ok(new Set(d.parts.map(p => p.func)).size === d.parts.length, `図 ${d.id}：機能の説明が重複（機能の問題が成り立たない）`);
  for (const o of d.orders) ok(o.seq.every(id => d.parts.some(p => p.id === id)) && new Set(o.seq).size === o.seq.length, `図 ${d.id}：順序「${o.title}」の部位`);
}

// アニメーション：段階の数が描画と一致・すべての段階を NaN なしで描ける
{
  const { ANIMS, frame } = await import('../js/learn/animdraw.js');
  for (const a of L.anims) {
    ok(ANIMS[a.id] && ANIMS[a.id].n === a.stages.length, `アニメーション ${a.id}：段階の数（説明 ${a.stages.length}・描画 ${ANIMS[a.id]?.n}）`);
    if (!ANIMS[a.id]) continue;
    let bad = 0;
    for (let s = 0; s < a.stages.length; s++) for (const u of [0, 0.25, 0.5, 0.75, 1]) if (/NaN|undefined|Infinity/.test(frame(a.id, s, u))) bad++;
    ok(!bad, `アニメーション ${a.id}：NaN なしで描ける`);
    ok(a.stages.every(s => s.name && s.text), `アニメーション ${a.id}：段階の名前と説明`);
  }
}

// 因果：予測で聞く因子は始点からたどれ、増減が1つに決まる（経路で食い違うものを聞かない）
{
  const { propagate } = await import('../js/learn/models.js');
  for (const net of L.nets) {
    const ids = new Set(net.nodes.map(n => n.id));
    ok(net.edges.every(ed => ids.has(ed.from) && ids.has(ed.to) && (ed.sign === 1 || ed.sign === -1)), `因果 ${net.id}：矢印の両端と符号`);
    for (const sc of net.scenarios) {
      const pr = propagate(net, sc.start, sc.dir, { knock: sc.knock || [] });
      for (const id of sc.ask) ok(id in pr.dist && pr.res[id] !== null && pr.res[id] !== 0, `因果 ${net.id}/${sc.id}：${id} の増減が決まる`);
    }
  }
}

// 法則：計算があり、初期値で有限の値とグラフを返す。式・変数・導出・条件・例がそろう
{
  const { LAW_CALC } = await import('../js/learn/laws.js').catch(() => ({ LAW_CALC: null }));
  if (LAW_CALC) for (const law of L.laws) {
    ok(LAW_CALC[law.id], `法則 ${law.id}：計算がある`);
    if (!LAW_CALC[law.id]) continue;
    const P = Object.fromEntries(law.params.map(p => [p.k, p.v]));
    const r = LAW_CALC[law.id](P);
    ok(r.out.length && r.plot.series.every(s => s.pts.some(([x, y]) => Number.isFinite(x) && Number.isFinite(y))), `法則 ${law.id}：初期値で計算とグラフ`);
    ok(law.tex && law.vars.length && law.derivation.length && law.conditions.length && law.example.q && law.example.a, `法則 ${law.id}：式・変数・導出・条件・例`);
    // スライダーの端でも壊れない
    for (const p of law.params) for (const v of [p.min, p.max]) { const Q = { ...P, [p.k]: v }; try { LAW_CALC[law.id](Q); } catch (err) { ok(false, `法則 ${law.id}：${p.k} = ${v} で例外 ${err.message}`); } }
  }
}

// 実験：既定の条件で結果と解析が有限の値になる。予測の正解・考察の正解が選択肢の中
{
  const { LABS, rng } = await import('../js/learn/labs.js');
  for (const lab of L.labs) {
    const S = LABS[lab.sim];
    ok(S, `実験 ${lab.id}：模型 ${lab.sim} がある`);
    if (!S) continue;
    const P = { ...Object.fromEntries(S.params.map(p => [p.k, p.v])), ...(lab.preset || {}) };
    const d = S.run(P, rng(7));
    ok(d.length >= 5 && d.every(r => r.slice(0, 2).every(v => v === null || typeof v === 'string' || Number.isFinite(v))), `実験 ${lab.id}：結果が有限の値`);
    const a = S.analyze(d, P);
    ok(a.rows.length && a.rows.every(r => r[1] !== undefined), `実験 ${lab.id}：解析`);
    const pq = S.predict(P);
    ok(pq.ans >= 0 && pq.ans < pq.opts.length && S.discuss.every(q => q.ans >= 0 && q.ans < q.opts.length), `実験 ${lab.id}：予測と考察の正解`);
    ok(S.note && S.note.real, `実験 ${lab.id}：実際の実験との違いを書いている`);
  }
  // 解析が真の値を回復する（ばらつき 0）
  const K = LABS.kinetics, d0 = K.run({ E: 5, inh: 0, I: 0, noise: 0 }, rng(1)), a0 = K.analyze(d0);
  near(a0.fit.p[0], 10, 1e-3, '実験（酵素）：ばらつき 0 で Vmax = kcat·E を回復'); near(a0.fit.p[1], 1.5, 1e-3, '実験（酵素）：Km を回復');
  const Q = LABS.pcr, dq = Q.run({ E: 100, thr: 10, noise: 0 }, rng(1)), slope = (dq[4][1] - dq[0][1]) / (2 - 6);
  near(slope, -3.32, 0.05, '実験（qPCR）：効率 100% で傾き −3.32');
  const G = LABS.gel, dg = G.run({ pct: 1, V: 100, min: 40 }, rng(3)), ag = G.analyze(dg);
  ok(ag.est.every((v, i) => Math.abs(v / G.unknown[i] - 1) < 0.15), `実験（電気泳動）：検量線で試料の大きさを 15% 以内で推定（${ag.est.map(v => v.toFixed(0))}）`);
}
// データ解析：既定の模型で当てはめると、問いの正解と合う値になる
{
  const M = await import('../js/learn/models.js');
  const D = Object.fromEntries(L.datasets.map(d => [d.id, d]));
  const fitOf = (d, i, kind = d.fit, lx = false) => { const xs = d.series[i].pts.map(p => (lx ? Math.log10(p[0]) : p[0])), ys = d.series[i].pts.map(p => p[1]); return M.fitLM(M.FITS[kind].f, xs, ys, M.guess(kind, xs, ys)); };
  const e0 = fitOf(D.enzyme, 0), e1 = fitOf(D.enzyme, 1);
  ok(Math.abs(e1.p[0] / e0.p[0] - 1) < 0.1 && e1.p[1] > 2 * e0.p[1], `データ（酵素）：阻害剤で Km だけ大きい（競合阻害）Vmax ${e0.p[0].toFixed(2)}/${e1.p[0].toFixed(2)} Km ${e0.p[1].toFixed(2)}/${e1.p[1].toFixed(2)}`);
  const gr = fitOf(D.growth, 0); ok(Math.abs(Math.LN2 / gr.p[2] * 60 - 60) < 15, `データ（増殖）：倍加時間が約 60 分（${(Math.LN2 / gr.p[2] * 60).toFixed(0)} 分）`);
  const qp = fitOf(D.qpcr, 0); near((10 ** (-1 / qp.p[1]) - 1) * 100, 97, 2, 'データ（qPCR）：効率 約 97%');
  const hi = D.membrane.series[0].pts.filter(p => p[0] >= 20), lr = M.linreg(hi.map(p => Math.log10(p[0])), hi.map(p => p[1]));
  near(lr.b, 60, 5, 'データ（膜電位）：高 K⁺ 側の傾き 約 60 mV/10 倍');
  const po = fitOf(D.population, 0); near(po.p[0], 385, 15, 'データ（個体群）：K ≈ 385');
}

// 配列：教材の DNA を翻訳すると、併記したタンパク質の先頭と一致（HBB）。仮想配列から近隣結合法で作った木の分かれ方
{
  const M = await import('../js/learn/models.js');
  const sq = L.seqs.find(s => s.id === 'seq'), al = L.seqs.find(s => s.id === 'align'), ph = L.seqs.find(s => s.id === 'phylo');
  ok(al.protein[0].seq.startsWith(M.translate(sq.dna[0].seq)), 'HBB のコード配列の翻訳が β グロビンの先頭と一致');
  ok(M.translate(sq.dna[1].seq)[6] === 'V' && M.translate(sq.dna[0].seq)[6] === 'E', '鎌状赤血球症の変異：第 6 コドン（開始の Met を含めて 7 番目）E → V');
  const names = ph.aligned.map(a => a.name), D = ph.aligned.map(a => ph.aligned.map(b => M.jc(M.pdist(a.seq, b.seq))));
  const cl = M.clades(M.nj(names, D).tree);
  ok(cl.includes('種A,種B') || cl.includes('種C,種D,種E'), `近隣結合法が仮想配列の木を回復（${cl}）`);
  ok(cl.includes('種C,種D') || cl.includes('種A,種B,種E'), '近隣結合法：C と D がまとまる');
}

// 上の帯（アプリ名）は高さにノッチの余白を含める（含めないとホーム画面のアプリで帯が二重に高くなり、× や戻るを隠す）
{
  const css = fs.readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  const rule = css.slice(css.indexOf('body::before {'), css.indexOf('}', css.indexOf('body::before {')));
  ok(/box-sizing:\s*border-box/.test(rule) && /padding:\s*env\(safe-area-inset-top\)/.test(rule), '上の帯：box-sizing: border-box でノッチの余白を高さに含める');
}

// 数理モデル（あれば）
if (fs.existsSync(new URL('../js/learn/models.js', import.meta.url))) {
  const T = await import('./learn_models.test.mjs');
  const r = await T.run();
  n += r.n; failed += r.failed;
}
console.log(failed ? `learn.test: ${failed} / ${n} 件失敗` : `learn.test: ${n} 件 OK`);
process.exit(failed ? 1 : 0);
