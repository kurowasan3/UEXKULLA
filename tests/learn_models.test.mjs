// js/learn/models.js の数値を、解析解・教科書の値・原著の例と照合する（tests/learn.test.mjs から呼ぶ）
import * as M from '../js/learn/models.js';
export async function run() {
  let n = 0, failed = 0;
  const ok = (c, msg) => { n++; if (!c) { failed++; console.log('✗', msg); } };
  const near = (a, b, tol, msg) => ok(Number.isFinite(a) && Math.abs(a - b) <= tol, `${msg}：${a} と ${b}（許容 ${tol}）`);
  // 膜電位
  near(M.nernst(4, 140, 1, 37), -95.03, 0.05, 'ネルンスト K⁺（4/140 mM, 37℃）');
  near(M.nernst(2, 0.0001, 2, 37), 132.4, 0.3, 'ネルンスト Ca²⁺（2 mM / 0.1 µM）');
  near(M.ghk({ K: [4, 140], Na: [145, 12], Cl: [110, 10] }, { PK: 1, PNa: 0, PCl: 0 }), M.nernst(4, 140), 1e-9, 'GHK で K⁺ だけ通すとネルンストに一致');
  const vr = M.ghk({ K: [4, 140], Na: [145, 12], Cl: [110, 10] }, { PK: 1, PNa: 0.04, PCl: 0.45 });
  ok(vr < -60 && vr > -80, `GHK の静止電位が −60〜−80 mV（${vr.toFixed(1)}）`);
  // ホジキン＝ハクスリー
  const rest = M.hhSim(() => 0, { tmax: 20 });
  near(rest.V[rest.V.length - 1], -65, 0.3, 'HH：刺激なしで静止電位にとどまる');
  const ap = M.hhSim(t => (t >= 1 && t < 2 ? 10 : 0), { tmax: 15 });
  const peak = Math.max(...ap.V);
  ok(peak > 30 && peak < M.HH.ENa, `HH：10 µA/cm² 1 ms で活動電位（頂点 ${peak.toFixed(1)} mV が +30〜ENa）`);
  ok(Math.min(...ap.V.slice(ap.V.indexOf(peak))) < -70, 'HH：後過分極（−70 mV より下がる）');
  const sub = M.hhSim(t => (t >= 1 && t < 2 ? 2 : 0), { tmax: 15 });
  ok(Math.max(...sub.V) < -50, 'HH：2 µA/cm² 1 ms では閾値に届かない');
  const rep = M.hhSim(() => 10, { tmax: 200, every: 2 });
  let spikes = 0; for (let i = 1; i < rep.V.length; i++) if (rep.V[i - 1] < 0 && rep.V[i] >= 0) spikes++;
  ok(spikes >= 11 && spikes <= 16, `HH：10 µA/cm² の持続刺激で繰り返し発火（200 ms で ${spikes} 回、約 70 Hz）`);
  const cl = M.hhClamp(0);
  ok(Math.min(...cl.INa) < -500 && cl.IK[cl.IK.length - 1] > 500, 'HH 電位固定（0 mV）：早い内向き Na⁺ 電流と遅い外向き K⁺ 電流');
  const cs = M.hhSteady(-65);
  near(cs.m, 0.0529, 0.001, 'HH 定常値 m∞(−65)'); near(cs.h, 0.5961, 0.001, 'HH 定常値 h∞(−65)'); near(cs.n, 0.3177, 0.001, 'HH 定常値 n∞(−65)');
  // 酵素
  near(M.mm(2, 10, 2), 5, 1e-12, 'MM：[S] = Km で Vmax/2');
  near(M.apparent(10, 2, 1, 1).Km, 4, 1e-12, '競合阻害：見かけの Km = Km(1+[I]/Ki)');
  near(M.apparent(10, 2, 1, Infinity, 1).Vmax, 5, 1e-12, '不競合阻害：Vmax/(1+[I]/Ki′)');
  near(M.apparent(10, 2, 1, Infinity, 1).Km, 1, 1e-12, '不競合阻害：Km/(1+[I]/Ki′)');
  let best = 0, bpH = 0; for (let pH = 4; pH <= 10; pH += 0.01) { const a = M.pHActivity(pH, 5, 8); if (a > best) { best = a; bpH = pH; } }
  near(bpH, 6.5, 0.02, 'pH 依存性：最適 pH = (pKa1 + pKa2)/2');
  let bt = 0, bT = 0; for (let T = 0; T <= 80; T += 0.1) { const a = M.tempActivity(T); if (a > bt) { bt = a; bT = T; } }
  ok(bT > 35 && bT < 55, `温度依存性：中温性の既定値で最適温度が 35〜55 ℃（${bT.toFixed(1)}）`);
  near(M.tempActivity(35) / M.tempActivity(25), Math.exp(-50e3 / M.R * (1 / 308.15 - 1 / 298.15)), 0.08, '低温側はアレニウスの式に近い（Q10 ≈ 1.9）');
  // 酸塩基・遺伝
  near(M.fracBase(4.76, 4.76), 0.5, 1e-12, 'HH の式：pH = pKa で半分が電離');
  near(M.hhPH(6.1, 24, 1.2), 7.401, 0.001, '血液の pH（HCO₃⁻ 24 mM・CO₂ 1.2 mM）');
  const hw = M.hardyWeinberg(0.3); near(hw.AA, 0.09, 1e-12, 'HW p²'); near(hw.Aa, 0.42, 1e-12, 'HW 2pq'); near(hw.aa, 0.49, 1e-12, 'HW q²');
  const t1 = M.hwTest(9, 42, 49); near(t1.chi2, 0, 1e-9, 'HW の χ²：期待どおりなら 0'); near(t1.pval, 1, 1e-6, 'HW の χ²：p = 1');
  near(M.haldane(0.2), 0.2554, 1e-4, 'ホールデン：r = 0.2 → 25.5 cM'); near(M.haldaneInv(M.haldane(0.3)), 0.3, 1e-12, 'ホールデンの逆');
  ok(M.haldane(0.1) > 0.1 && M.kosambi(0.1) > 0.1 && M.kosambi(0.2) < M.haldane(0.2), '地図関数は組換え価より大きい・コサンビはホールデンより小さい');
  // 個体群
  near(M.logistic(Math.log(99) / 0.5, 10, 0.5, 1000), 500, 1e-9, 'ロジスティック：t = ln((K−N₀)/N₀)/r で K/2');
  const lvp = { a: 1, b: 0.1, c: 0.075, d: 1.5 };
  const lv = M.lotkaVolterra({ ...lvp, N0: 10, P0: 5, tmax: 30 });
  const I0 = M.lvInvariant(10, 5, lvp), I1 = M.lvInvariant(lv.N.at(-1), lv.P.at(-1), lvp);
  near(I1, I0, 1e-6 * Math.abs(I0) + 1e-6, 'ロトカ＝ヴォルテラ：保存量が一定（RK4 の精度）');
  // 系の模型
  const g10 = M.goodwin({ n: 10, tmax: 400 }), g4 = M.goodwin({ n: 4, tmax: 400 });
  const amp = (xs) => { const h = xs.slice(Math.floor(xs.length * 0.6)); return Math.max(...h) - Math.min(...h); };
  ok(amp(g10.x) > 0.5 * Math.max(...g10.x.slice(-200)) && amp(g4.x) < 0.01 * Math.max(...g4.x.slice(-200)), `グッドウィン：n=10 で持続振動・n=4 で減衰（振幅 ${amp(g10.x).toFixed(2)} / ${amp(g4.x).toFixed(3)}）`);
  const bg = M.bergman({});
  ok(bg.G.at(-1) < 120 && bg.G.at(-1) > 70, `バーグマン：血糖が基礎値の近くへ戻る（${bg.G.at(-1).toFixed(0)} mg/dL）`);
  // PCR
  const c1 = M.pcrCurve(1000, { E: 1 }), c2 = M.pcrCurve(100, { E: 1 });
  near(c1[5], 32000 * (1 - 0), 32000 * 1e-6, 'PCR：効率 100% の初期は 2^c 倍');
  near(M.ct(c2, 1e9) - M.ct(c1, 1e9), Math.log2(10), 0.05, 'PCR：鋳型が 1/10 なら Ct は約 3.32 遅れる');
  near(M.ddct({ tgtT: 22, refT: 18, tgtC: 25, refC: 18 }), 8, 1e-12, 'ΔΔCt：2^3 = 8 倍');
  ok(M.gelDistance(500) > M.gelDistance(5000), '電気泳動：短い断片ほど遠くへ');
  // 回帰
  const lr = M.linreg([0, 1, 2, 3], [1, 3, 5, 7]); near(lr.b, 2, 1e-12, '直線回帰の傾き'); near(lr.r2, 1, 1e-12, 'R²');
  const xs = [0.5, 1, 2, 4, 8, 16], ys = xs.map(x => M.mm(x, 12, 3));
  const f = M.fitLM(M.FITS.mm.f, xs, ys, M.guess('mm', xs, ys));
  near(f.p[0], 12, 1e-3, 'LM 法で MM の Vmax を推定'); near(f.p[1], 3, 1e-3, 'LM 法で MM の Km を推定');
  const lx = [0, 1, 2, 3, 4, 5, 6, 7, 8], ly = lx.map(x => M.logistic(x, 5, 1.1, 100));
  const fl = M.fitLM(M.FITS.logistic.f, lx, ly, M.guess('logistic', lx, ly));
  near(fl.p[0], 100, 0.01, 'LM 法でロジスティックの K'); near(fl.p[2], 1.1, 1e-3, 'LM 法でロジスティックの r');
  // 統計
  near(M.tPvalue(2.228, 10), 0.05, 0.001, 't 分布（自由度 10, t = 2.228）の両側 p = 0.05');
  near(M.chi2Sf(3.841, 1), 0.05, 0.0005, 'χ²（自由度 1, 3.841）の上側 0.05');
  near(M.chi2Sf(11.07, 5), 0.05, 0.0005, 'χ²（自由度 5, 11.07）の上側 0.05');
  const q = M.bh([0.01, 0.04, 0.03, 0.005]); ok(q.map(x => +x.toFixed(4)).join() === '0.02,0.04,0.04,0.02', `BH 法（${q}）`);
  const km = M.kaplanMeier([1, 2, 2, 3], [1, 1, 0, 1]); ok(km.map(x => +x.S.toFixed(4)).join() === '1,0.75,0.5,0', `カプラン＝マイヤー（${km.map(x => x.S)}）`);
  const w = M.welch([1, 2, 3, 4, 5], [2, 3, 4, 5, 6]); near(w.t, -1, 1e-12, 'ウェルチの t'); near(w.df, 8, 1e-9, 'ウェルチの自由度');
  // 配列
  ok(M.translate('ATGGCCTAA') === 'MA*', '翻訳'); ok(M.revcomp('ATGC') === 'GCAT', '相補鎖'); near(M.gc('GGCCAT'), 4 / 6, 1e-12, 'GC 含量');
  ok(M.orfs('CC' + 'ATG' + 'GCT'.repeat(40) + 'TAA' + 'GG', 30)[0].aa.length === 41, 'ORF を見つける');
  ok(M.align('GATTACA', 'GCATGCU', { match: 1, mismatch: -1, gap: -1 }).score === 0, 'ニードルマン＝ウンシュ（GATTACA / GCATGCU の得点 0）');
  const sw = M.align('TGTTACGG', 'GGTTGACTA', { match: 3, mismatch: -3, gap: -2, local: true });
  ok(sw.score === 13 && sw.a === 'GTT-AC' && sw.b === 'GTTGAC', `スミス＝ウォーターマン（得点 13、${sw.a}/${sw.b}）`);
  ok(M.blosum62('W', 'W') === 11 && M.blosum62('A', 'R') === -1, 'BLOSUM62');
  const hsp = M.blastLike('AAACGTACGTTTT', 'GGGACGTACGTGG', { w: 4 });
  ok(hsp.length && hsp[0].len >= 8, 'BLAST の考え方：種を伸ばして HSP');
  ok(M.evalue(30, 100, 1e6) < M.evalue(20, 100, 1e6), 'E 値は得点が高いほど小さい');
  near(M.jc(0.1), 0.10732, 1e-4, 'ジュークス＝カンター補正');
  const names = ['a', 'b', 'c', 'd', 'e'];
  const DU = [[0, 17, 21, 31, 23], [17, 0, 30, 34, 21], [21, 30, 0, 28, 39], [31, 34, 28, 0, 43], [23, 21, 39, 43, 0]];
  const up = M.upgma(names, DU); const cu = M.clades(up.tree);
  ok(cu.includes('a,b') && cu.includes('a,b,e') && cu.includes('c,d') && up.steps[0].d === 17, `UPGMA（Wikipedia の例：((a,b),e),(c,d)）${cu}`);
  const DN = [[0, 5, 9, 9, 8], [5, 0, 10, 10, 9], [9, 10, 0, 8, 7], [9, 10, 8, 0, 3], [8, 9, 7, 3, 0]];
  const nj = M.nj(names, DN);
  ok(nj.steps[0].join.join() === 'a,b' && Math.abs(nj.steps[0].li - 2) < 1e-9 && Math.abs(nj.steps[0].lj - 3) < 1e-9, '近隣結合法（Wikipedia の例：最初に a・b、枝 2 と 3）');
  // 因果の伝播
  const net = { nodes: [{ id: 'A' }, { id: 'B' }, { id: 'C' }, { id: 'D' }], edges: [{ from: 'A', to: 'B', sign: 1 }, { from: 'B', to: 'C', sign: -1 }, { from: 'A', to: 'D', sign: -1 }, { from: 'D', to: 'C', sign: 1 }] };
  const pr = M.propagate(net, 'A', 1);
  ok(pr.res.B === 1 && pr.res.C === -1 && pr.res.D === -1, '因果：符号の積で伝わる');
  const ko = M.propagate(net, 'A', 1, { knock: ['B'] });
  ok(ko.res.B === 0 && ko.res.C === -1, 'ノックアウトした因子の先へは伝わらない（C は D 経由）');
  return { n, failed };
}
