// 実験シミュレーター：目的 → 条件 → 予測 → 実行 → 結果 → 解析 → 考察
//   結果は js/learn/models.js の模型に、測定のばらつき（乱数）を加えたもの。実際の実験との違いは各実験の note に書く
import { learnData } from './core.js';
import { C, $, $$, e, head, footer, bindProblems, record, scoreHTML, modelNote } from './kit.js';
import * as M from './models.js';
import { plot } from './plot.js';
export const FILE_VERSION = '0.4.0';

// 再現できる乱数（実験の「回」ごとに種を変える）
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r) => { const u = Math.max(1e-12, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const fx = (v, d = 3) => (Number.isFinite(v) ? (+v.toPrecision(d)).toString() : '—');
const STEPS = ['目的', '条件', '予測', '実行', '結果', '解析', '考察'];

// ---------------------------------------------------------------- 実験の定義（模型・条件・解析・考察）
// 各実験：params（条件）、predict（予測の選択肢と、条件から決まる正解）、run（データ）、table・plot（結果）、analyze（解析）、discuss（考察の問い）
export const LABS = {
  kinetics: {
    params: [{ k: 'E', label: '酵素濃度（nM）', min: 1, max: 20, step: 1, v: 5 }, { k: 'inh', label: '阻害剤（0 なし・1 競合・2 非競合）', min: 0, max: 2, step: 1, v: 0 }, { k: 'I', label: '阻害剤の濃度（mM）', min: 0, max: 5, step: 0.5, v: 2 }, { k: 'noise', label: '測定のばらつき（%）', min: 0, max: 15, step: 1, v: 5 }],
    truth: (P) => ({ kcat: 2, Km: 1.5, Ki: 1 }),   // kcat：µM/s/nM（Vmax = kcat·[E]）
    predict: (P) => ({ q: P.inh ? `阻害剤（${['', '競合', '非競合'][P.inh]}）を加えると、阻害剤なしと比べて Vmax と Km はどうなる？` : '酵素濃度を 2 倍にすると Vmax と Km はどうなる？',
      opts: ['Vmax だけ変わる', 'Km だけ変わる', '両方変わる', 'どちらも変わらない'], ans: P.inh === 1 ? 1 : 0 }),
    run(P, r) {
      const t = this.truth(P), S = [0.25, 0.5, 1, 2, 4, 8, 16];
      const Ki = P.inh === 1 ? t.Ki : Infinity, Kip = P.inh === 2 ? t.Ki : Infinity, I = P.inh ? P.I : 0;
      return S.map(s => { const v = M.mmInhib(s, t.kcat * P.E, t.Km, I, Ki, Kip); return [s, Math.max(0, v * (1 + P.noise / 100 * gauss(r)))]; });
    },
    cols: ['[S]（mM）', 'v₀（µM/s）'],
    plotRes: (d, P, fit) => ({ x: { label: '[S]（mM）', min: 0, max: 17 }, y: { label: 'v₀（µM/s）', min: 0, max: Math.max(...d.map(p => p[1])) * 1.25 },
      series: [{ pts: d, points: true, label: '測定値' }, ...(fit ? [{ pts: Array.from({ length: 120 }, (_, i) => { const x = i / 7; return [x, M.mm(x, fit.p[0], fit.p[1])]; }), label: '非線形回帰' }] : [])] }),
    analyze(d) {
      const xs = d.map(p => p[0]), ys = d.map(p => p[1]);
      const fit = M.fitLM(M.FITS.mm.f, xs, ys, M.guess('mm', xs, ys));
      const lb = M.linreg(xs.map(x => 1 / x), ys.map(y => 1 / Math.max(y, 1e-9)));
      return { fit, rows: [['非線形回帰 Vmax', `${fx(fit.p[0])} ± ${fx(fit.se[0], 2)}`, 'µM/s'], ['非線形回帰 Km', `${fx(fit.p[1])} ± ${fx(fit.se[1], 2)}`, 'mM'], ['両逆数プロット Vmax（1/切片）', fx(1 / lb.a), 'µM/s'], ['両逆数プロット Km（傾き/切片）', fx(lb.b / lb.a), 'mM'], ['R²（非線形）', fx(fit.r2, 4), '']],
        plot2: { x: { label: '1/[S]（mM⁻¹）', min: -1, max: 4.2 }, y: { label: '1/v₀（s/µM）', min: 0, max: Math.max(...ys.map(y => 1 / Math.max(y, 1e-9))) * 1.2 }, series: [{ pts: xs.map((x, i) => [1 / x, 1 / ys[i]]), points: true }, { pts: [[-1 / Math.max(1e-6, lb.b / lb.a), 0], [4.2, lb.a + lb.b * 4.2]] }] } };
    },
    discuss: [
      { q: '両逆数プロットから求めた値が非線形回帰とずれやすいのはなぜか。', opts: ['低い [S] の点（1/[S] が大きい点）の誤差が逆数で拡大され、直線の傾きを大きく動かすから', '両逆数プロットは MM の式と別の模型だから', '非線形回帰は外れ値を無視するから', 'ずれることはない'], ans: 0 },
      { q: '酵素濃度を 2 倍にすると、kcat（回転数）は？', opts: ['変わらない（Vmax が 2 倍になる）', '2 倍になる', '半分になる', 'Km と同じだけ変わる'], ans: 0 },
    ],
    note: { assume: 'ミカエリス＝メンテンの式（定常状態・初速度）に、各点で独立な正規分布の相対誤差を加えた。', range: '[S] は 0.25〜16 mM の 7 点。', real: '実際には基質の溶解度・生成物阻害・酵素の失活・ピペットの系統誤差・測定時間の長さによる初速度のずれなどが加わる。' },
  },
  ph: {
    params: [{ k: 'pKa1', label: '活性に必要な残基 1 の pKa（脱プロトン化型が要る）', min: 3, max: 8, step: 0.1, v: 5 }, { k: 'pKa2', label: '残基 2 の pKa（プロトン化型が要る）', min: 6, max: 11, step: 0.1, v: 8 }, { k: 'noise', label: '測定のばらつき（%）', min: 0, max: 15, step: 1, v: 4 }],
    predict: (P) => ({ q: '最適 pH はおよそどこになる？', opts: ['2 つの pKa の中間', '小さい方の pKa', '大きい方の pKa', 'pH 7（中性）'], ans: 0 }),
    run(P, r) { const out = []; for (let pH = 3; pH <= 11.01; pH += 0.5) out.push([+pH.toFixed(1), Math.max(0, 100 * M.pHActivity(pH, P.pKa1, P.pKa2) / M.pHActivity((P.pKa1 + P.pKa2) / 2, P.pKa1, P.pKa2) * (1 + P.noise / 100 * gauss(r)))]); return out; },
    cols: ['pH', '相対活性（%）'],
    plotRes: (d) => ({ x: { label: 'pH', min: 3, max: 11 }, y: { label: '相対活性（%）', min: 0, max: 120 }, series: [{ pts: d, points: true, label: '測定値' }] }),
    analyze(d, P) {
      const best = d.reduce((a, b) => (b[1] > a[1] ? b : a));
      const half = d.filter(p => p[1] >= 50).map(p => p[0]);
      return { rows: [['最も活性が高かった pH', fx(best[0]), ''], ['活性が半分以上の範囲', half.length ? `${half[0]} 〜 ${half.at(-1)}` : '—', 'pH'], ['模型の最適 pH（(pKa1+pKa2)/2）', fx((P.pKa1 + P.pKa2) / 2), '']],
        plot2: { x: { label: 'pH', min: 3, max: 11 }, y: { label: '活性型の割合', min: 0, max: 1 }, series: [{ pts: Array.from({ length: 81 }, (_, i) => { const x = 3 + i / 10; return [x, M.fracBase(x, P.pKa1)]; }), label: '残基1が脱プロトン化' }, { pts: Array.from({ length: 81 }, (_, i) => { const x = 3 + i / 10; return [x, 1 - M.fracBase(x, P.pKa2)]; }), label: '残基2がプロトン化' }] } };
    },
    discuss: [
      { q: '曲線が鐘形になる理由は？', opts: ['低 pH 側では残基1がプロトン化して働かず、高 pH 側では残基2が脱プロトン化して働かないから', '高 pH で酵素がすぐに変性するから', '基質の溶解度が pH で変わるから', 'pH は反応速度に影響しない'], ans: 0 },
      { q: 'この測定だけで「残基の pKa」を確定できない理由として適切なものは？', opts: ['基質の電離や酵素の構造変化も pH で変わり、見かけの pKa に混ざるから', 'pH を 0.5 刻みでしか測っていないから', '活性が 100% を超えるから', '確定できる'], ans: 0 },
    ],
    note: { assume: '活性には残基 1 の脱プロトン化型と残基 2 のプロトン化型が同時に要り、それぞれヘンダーソン＝ハッセルバルヒの式に従う（ディクソンの考え方）。', range: 'pH 3〜11。酵素は変性しないとする。', real: '実際には極端な pH での不可逆な変性・緩衝液の種類（イオン強度）・基質の電離も効く。' },
  },
  temp: {
    params: [{ k: 'Tm', label: '酵素の変性温度 Tm（℃）', min: 40, max: 80, step: 1, v: 55 }, { k: 'tmin', label: '測定（反応）の時間（分）', min: 1, max: 60, step: 1, v: 5 }, { k: 'noise', label: '測定のばらつき（%）', min: 0, max: 15, step: 1, v: 4 }],
    predict: (P) => ({ q: '測定時間を長くすると、見かけの最適温度は？', opts: ['低くなる', '高くなる', '変わらない', '消える'], ans: 0 }),
    run(P, r) { const out = []; for (let T = 5; T <= 80; T += 5) out.push([T, Math.max(0, 100 * M.tempActivity(T, { Tm: P.Tm, tmin: P.tmin }) * (1 + P.noise / 100 * gauss(r)))]); return out; },
    cols: ['温度（℃）', '相対活性（25 ℃ = 100）'],
    plotRes: (d) => ({ x: { label: '温度（℃）', min: 0, max: 80 }, y: { label: '相対活性', min: 0, max: Math.max(...d.map(p => p[1])) * 1.2 }, series: [{ pts: d, points: true, label: '測定値' }] }),
    analyze(d, P) {
      const best = d.reduce((a, b) => (b[1] > a[1] ? b : a));
      const low = d.filter(p => p[0] <= 30 && p[1] > 0);
      const ar = M.linreg(low.map(p => 1 / (p[0] + 273.15)), low.map(p => Math.log(p[1])));
      return { rows: [['見かけの最適温度', fx(best[0]), '℃'], ['低温側のアレニウスプロットの傾きから Ea', fx(-ar.b * M.R / 1000), 'kJ/mol'], ['Q10（20→30 ℃、模型）', fx(M.tempActivity(30, P) / M.tempActivity(20, P)), '']],
        plot2: { x: { label: '1/T（1/K）', min: 0.00325, max: 0.0036 }, y: { label: 'ln（活性）', min: Math.min(...low.map(p => Math.log(p[1]))) - 0.5, max: Math.max(...low.map(p => Math.log(p[1]))) + 0.5 }, series: [{ pts: low.map(p => [1 / (p[0] + 273.15), Math.log(p[1])]), points: true }, { pts: [[0.00325, ar.a + ar.b * 0.00325], [0.0036, ar.a + ar.b * 0.0036]] }] } };
    },
    discuss: [
      { q: '最適温度より高い温度で活性が急に下がる主な理由は？', opts: ['熱変性で活性のある構造の割合が減り、時間とともに不可逆に失活するから', '基質が分解されるから', '活性化エネルギーが大きくなるから', '水の粘性が上がるから'], ans: 0 },
      { q: '「最適温度」は酵素に固有の定数と言えるか。', opts: ['言えない。測定時間や条件で変わる見かけの値', '言える。酵素ごとに決まった値', '温度計の精度で決まる', 'Tm と常に等しい'], ans: 0 },
    ],
    note: { assume: '触媒の速さはアレニウスの式（Ea 50 kJ/mol）、変性は 2 状態の可逆な平衡（Tm で半分）、加えて測定時間のあいだの不可逆な失活（Daniel & Danson 2010 の考え方を簡略化）。', range: '5〜80 ℃。', real: '実際の酵素は中間状態をとり、基質の結合（Km）も温度で変わる。好熱菌の酵素は大きく異なる。' },
  },
  gel: {
    params: [{ k: 'pct', label: 'アガロース濃度（%）', min: 0.5, max: 2, step: 0.1, v: 1 }, { k: 'V', label: '電圧（V）', min: 50, max: 150, step: 10, v: 100 }, { k: 'min', label: '泳動時間（分）', min: 10, max: 90, step: 5, v: 40 }],
    unknown: [3200, 1300, 600],
    ladder: [10000, 5000, 3000, 2000, 1500, 1000, 700, 500, 300, 100],
    predict: () => ({ q: 'アガロース濃度を上げると、小さい断片（100〜500 bp）の分離は？', opts: ['よくなる（差が広がる）', '悪くなる', '変わらない', '泳動しなくなる'], ans: 0 }),
    run(P, r) { return [...this.ladder.map(b => ['M', b, M.gelDistance(b, { pct: P.pct, V: P.V, minutes: P.min }) + 0.3 * gauss(r)]), ...this.unknown.map(b => ['試料', null, M.gelDistance(b, { pct: P.pct, V: P.V, minutes: P.min }) + 0.3 * gauss(r)])]; },
    cols: ['レーン', '大きさ（bp）', '移動距離（mm）'],
    plotRes: (d) => ({ x: { label: '移動距離（mm）', min: 0, max: Math.max(...d.map(p => p[2])) * 1.1 }, y: { label: '大きさ（bp, 対数）', min: 50, max: 20000, log: true }, series: [{ pts: d.filter(p => p[1]).map(p => [p[2], p[1]]), points: true, label: 'マーカー' }] }),
    gelSVG(d) {
      const maxd = Math.max(80, ...d.map(p => p[2]));
      const y = (mm) => 20 + mm / maxd * 220;
      return `<svg viewBox="0 0 180 260" class="gelsvg" role="img" aria-label="ゲルの像"><rect x="10" y="10" width="160" height="240" rx="6" class="gbg"/><rect x="30" y="14" width="40" height="6" class="well"/><rect x="110" y="14" width="40" height="6" class="well"/>${d.map(p => `<rect x="${p[0] === 'M' ? 30 : 110}" y="${y(p[2]).toFixed(1)}" width="40" height="3.5" rx="1.5" class="band"/>`).join('')}<text x="50" y="256" class="gl">M</text><text x="130" y="256" class="gl">試料</text></svg>`;
    },
    analyze(d) {
      const m = d.filter(p => p[1] && p[2] > 5 && p[2] < 200);
      const lr = M.linreg(m.map(p => p[2]), m.map(p => Math.log10(p[1])));
      const est = d.filter(p => !p[1]).map(p => 10 ** (lr.a + lr.b * p[2]));
      return { est, rows: [['検量線 log₁₀(bp) = a + b·距離', `a = ${fx(lr.a, 4)}, b = ${fx(lr.b, 3)}`, ''], ['R²', fx(lr.r2, 4), ''], ...est.map((v, i) => [`試料のバンド ${i + 1} の推定`, fx(v, 3), 'bp'])],
        plot2: { x: { label: '移動距離（mm）', min: 0, max: Math.max(...d.map(p => p[2])) * 1.1 }, y: { label: '大きさ（bp, 対数）', min: 50, max: 20000, log: true }, series: [{ pts: m.map(p => [p[2], p[1]]), points: true, label: 'マーカー' }, { pts: Array.from({ length: 50 }, (_, i) => { const x = 2 + i * 2; return [x, 10 ** (lr.a + lr.b * x)]; }), label: '検量線' }], marks: d.filter(p => !p[1]).map((p, i) => ({ x: p[2], y: est[i], text: `${fx(est[i], 2)}` })) } };
    },
    discuss: [
      { q: '検量線を「距離 vs log(大きさ)」で引く理由は？', opts: ['一定の範囲で移動距離が大きさの対数にほぼ比例して減るから', '大きさに比例して距離が減るから', 'マーカーの数が少ないから', '電圧が一定だから'], ans: 0 },
      { q: 'マーカーの範囲の外（例えば 15 kb）の大きさを推定してよいか。', opts: ['よくない。直線関係が成り立つ範囲の外では誤差が大きい（外挿になる）', 'よい。検量線を延ばせばよい', '電圧を上げればよい', 'R² が 1 に近ければよい'], ans: 0 },
    ],
    note: { assume: '移動距離 ≈ a − b·log₁₀(長さ)（濃度で b が変わる）に 0.3 mm のばらつきを加えた半経験的な模型。', range: '直鎖状の二本鎖 DNA、約 100〜10,000 bp。', real: '環状・超らせんのプラスミドは同じ長さの直鎖と違う位置に泳動する。長い断片は電圧が高いと分離が悪くなり、パルスフィールド電気泳動が必要になる。' },
  },
  pcr: {
    params: [{ k: 'E', label: '増幅効率（%）', min: 70, max: 100, step: 1, v: 95 }, { k: 'thr', label: '閾値（log₁₀ コピー）', min: 8, max: 11, step: 0.1, v: 10 }, { k: 'noise', label: 'Ct のばらつき（サイクル）', min: 0, max: 0.5, step: 0.05, v: 0.15 }],
    predict: () => ({ q: '鋳型を 10 倍に薄めるごとに、Ct はおよそいくつ遅れる？（効率 100% のとき）', opts: ['約 3.3', '約 1', '約 10', '変わらない'], ans: 0 }),
    run(P, r) {
      const copies = [1e6, 1e5, 1e4, 1e3, 1e2];
      return copies.map(N0 => { const curve = M.pcrCurve(N0, { E: P.E / 100, cycles: 45, Nmax: 1e12 }); return [N0, (M.ct(curve, 10 ** P.thr) ?? NaN) + P.noise * gauss(r), curve]; });
    },
    cols: ['初期コピー数', 'Ct'],
    plotRes: (d) => ({ x: { label: 'サイクル', min: 0, max: 45 }, y: { label: '産物（コピー, 対数）', min: 1e2, max: 1e13, log: true }, series: d.map(([N0, , c]) => ({ pts: c.map((v, i) => [i, v]), label: `${N0.toExponential(0)}` })) }),
    analyze(d, P) {
      const lr = M.linreg(d.map(p => Math.log10(p[0])), d.map(p => p[1]));
      const eff = 10 ** (-1 / lr.b) - 1;
      return { rows: [['検量線の傾き（Ct / log₁₀ コピー）', fx(lr.b, 3), ''], ['傾きから求めた増幅効率', fx(eff * 100, 3), '%'], ['設定した効率', fx(P.E), '%'], ['R²', fx(lr.r2, 4), '']],
        plot2: { x: { label: 'log₁₀（初期コピー数）', min: 1.5, max: 6.5 }, y: { label: 'Ct', min: 5, max: 40 }, series: [{ pts: d.map(p => [Math.log10(p[0]), p[1]]), points: true }, { pts: [[1.5, lr.a + lr.b * 1.5], [6.5, lr.a + lr.b * 6.5]] }] } };
    },
    discuss: [
      { q: '効率 100% のとき検量線の傾きが約 −3.32 になる理由は？', opts: ['1 サイクルで 2 倍なので、10 倍の違いを埋めるのに log₂10 ≈ 3.32 サイクルかかるから', '40 サイクルを 12 で割った値だから', '蛍光色素の性質だから', '閾値が 10 だから'], ans: 0 },
      { q: 'ΔΔCt 法（2^−ΔΔCt）を使う前に確かめるべきことは？', opts: ['標的遺伝子と参照遺伝子の増幅効率がほぼ等しく 100% に近いこと', 'Ct が 40 以上であること', '鋳型を薄めていないこと', 'プラトーの高さがそろっていること'], ans: 0 },
    ],
    note: { assume: '毎サイクル効率 E で増え、産物が上限に近づくと頭打ち（ロジスティック）。蛍光は産物量に比例。Ct に正規分布のばらつき。', range: '初期 10²〜10⁶ コピー、45 サイクル。', real: '実際にはプライマーダイマー・非特異的増幅（融解曲線で確かめる）・阻害物質・逆転写の効率などで Ct がずれる。' },
  },
  patch: {
    params: [{ k: 'mode', label: '記録（0 電位固定・1 静止電位の測定）', min: 0, max: 1, step: 1, v: 0 }, { k: 'ttx', label: 'TTX（Na⁺ チャネル阻害、0/1）', min: 0, max: 1, step: 1, v: 0 }, { k: 'tea', label: 'TEA（K⁺ チャネル阻害、0/1）', min: 0, max: 1, step: 1, v: 0 }, { k: 'Ko', label: '細胞外 K⁺（mM、静止電位の測定）', min: 2, max: 100, step: 1, v: 4 }],
    predict: (P) => (P.mode ? { q: '細胞外の K⁺ を 10 倍にすると、静止膜電位は？', opts: ['数十 mV 脱分極する（高 K⁺ では 10 倍で約 60 mV）', '過分極する', '変わらない', 'Na⁺ の平衡電位に一致する'], ans: 0 }
      : { q: '電位を −65 mV から 0 mV に固定したとき、最初に流れる電流は？', opts: ['内向きの Na⁺ 電流（負）', '外向きの K⁺ 電流（正）', '電流は流れない', '容量電流だけ'], ans: P.ttx ? 1 : 0 }),
    run(P, r) {
      if (P.mode) return [2, 4, 10, 20, 40, 80, 100].map(k => [k, M.ghk({ K: [k, 140], Na: [145, 12], Cl: [110, 10] }, { PK: 1, PNa: 0.04, PCl: 0.45 }) + 0.8 * gauss(r)]);
      return [-80, -60, -40, -20, 0, 20, 40, 60].map(V => { const c = M.hhClamp(V, { block: { Na: !!P.ttx, K: !!P.tea }, tmax: 8 }); return [V, Math.min(...c.INa) + 5 * gauss(r), c.IK.at(-1) + 5 * gauss(r), c]; });
    },
    cols: ['膜電位（mV）', 'ピークの内向き電流（µA/cm²）', '定常の外向き電流（µA/cm²）'],
    colsRest: ['細胞外 K⁺（mM）', '静止膜電位（mV）'],
    plotRes(d, P) {
      if (P.mode) return { x: { label: '細胞外 K⁺（mM, 対数）', min: 1, max: 150, log: true }, y: { label: '静止膜電位（mV）', min: -110, max: 10 }, series: [{ pts: d, points: true, label: '測定値' }, { pts: Array.from({ length: 60 }, (_, i) => { const k = 10 ** (0.2 + i / 30); return [k, M.nernst(k, 140)]; }), label: 'E_K（ネルンスト）', dash: true }] };
      const c0 = d.find(p => p[0] === 0)[3];
      return { x: { label: '時間（ms）', min: 0, max: 8 }, y: { label: '電流（µA/cm²）', min: -1500, max: 1200 }, series: [{ pts: c0.t.map((t, i) => [t, c0.I[i]]), label: '0 mV への電位固定' }] };
    },
    analyze(d, P) {
      if (P.mode) {
        const hi = d.filter(p => p[0] >= 20), lr = M.linreg(hi.map(p => Math.log10(p[0])), hi.map(p => p[1]));
        return { rows: [['高 K⁺ 域の傾き（mV / 10 倍）', fx(lr.b, 3), 'mV'], ['ネルンストの理論値（37 ℃）', '61.5', 'mV'], ['4 mM での静止電位', fx(d.find(p => p[0] === 4)?.[1]), 'mV']] };
      }
      const rev = (() => { for (let i = 1; i < d.length; i++) if (d[i - 1][1] < 0 && d[i][1] >= 0) return d[i - 1][0] + (d[i][0] - d[i - 1][0]) * (-d[i - 1][1]) / (d[i][1] - d[i - 1][1]); return null; })();
      return { rows: [['Na⁺ 電流が最大の電位', fx(d.reduce((a, b) => (b[1] < a[1] ? b : a))[0]), 'mV'], ['Na⁺ 電流の逆転電位（I–V の 0 交差）', rev == null ? '—（電流なし）' : fx(rev), 'mV'], ['模型の E_Na', '+50', 'mV']],
        plot2: { x: { label: '膜電位（mV）', min: -90, max: 70 }, y: { label: '電流（µA/cm²）', min: Math.min(-100, ...d.map(p => p[1])) * 1.1, max: Math.max(100, ...d.map(p => p[2])) * 1.1 }, series: [{ pts: d.map(p => [p[0], p[1]]), points: true, label: 'ピーク内向き（Na⁺）' }, { pts: d.map(p => [p[0], p[2]]), points: true, label: '定常外向き（K⁺）' }], hlines: [0] } };
    },
    discuss: [
      { q: 'TTX を加えると 0 mV の電位固定で何が変わる？', opts: ['早い内向き電流が消え、遅い外向き電流だけが残る', '外向き電流が消える', '両方が消える', '何も変わらない'], ans: 0 },
      { q: '低い細胞外 K⁺ で静止電位が E_K より脱分極側にずれる理由は？', opts: ['Na⁺ の透過性もあり、K⁺ の寄与が小さくなるとその影響が目立つから（GHK の式）', 'ポンプが止まるから', '測定誤差だけで説明できる', 'K⁺ の価数が変わるから'], ans: 0 },
    ],
    note: { assume: '電位固定はホジキン＝ハクスリー模型（ヤリイカ巨大軸索の値）、静止電位は GHK の式（P_Na/P_K = 0.04）に、測定のばらつきを加えた。', range: '空間固定が完全な膜。直列抵抗・容量電流・漏れの差し引きは理想的に処理済み。', real: '実際のパッチクランプでは直列抵抗による電位の誤差、電極の補償、細胞の種類によるチャネルの違い、温度の影響がある。' },
  },
};

export function render(view, key) {
  const L = learnData();
  const lab = L.labs.find(x => x.id === key);
  if (!lab || !LABS[lab.sim]) return list(view);
  const S = LABS[lab.sim];
  const P = Object.fromEntries(S.params.map(p => [p.k, p.v]));
  Object.assign(P, lab.preset || {});
  let step = 0, pred = null, data = null, ana = null, seed = 1, answers = {};
  view.innerHTML = `<div class="fade-in">${head(lab.title, '学ぶ · 実験・解析', '', '#learn=lab', '実験の一覧')}
    <div class="lr-steps" id="lsteps"></div><div id="lbody"></div>${footer(lab, { label: 'この実験に関係する問題を解く' })}</div>`;
  bindProblems(view);
  const body = $('#lbody', view);
  const go = (s) => { step = s; draw(); window.scrollTo(0, Math.min(window.scrollY, view.offsetTop)); };
  const nav = (back, next, nextLabel = '次へ', disabled = false) => `<div class="btn-row">${back ? `<button class="btn" data-go="${step - 1}">戻る</button>` : ''}${next ? `<button class="btn primary" data-go="${step + 1}" ${disabled ? 'disabled' : ''}>${nextLabel}</button>` : ''}</div>`;
  function draw() {
    $('#lsteps', view).innerHTML = STEPS.map((s, i) => `<span class="${i === step ? 'on' : i < step ? 'done' : ''}">${i + 1} ${s}</span>`).join('');
    const pq = S.predict(P);
    if (step === 0) body.innerHTML = `<div class="lr-card"><h3>目的</h3><p>${e(lab.purpose)}</p><h3>方法の要点</h3><p>${e(lab.method)}</p></div>${modelNote(S.note)}${nav(false, true, '条件を決める')}`;
    if (step === 1) body.innerHTML = `<div class="lr-card"><h3>実験条件</h3>${S.params.map(p => `<label class="lr-slider"><span>${e(p.label)}</span><input type="range" data-p="${p.k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${P[p.k]}"><output data-o="${p.k}">${P[p.k]}</output></label>`).join('')}</div>${nav(true, true, '結果を予測する')}`;
    if (step === 2) body.innerHTML = `<div class="lr-pred"><h3>予測</h3><p>${e(pq.q)}</p><div class="dg-fopts">${pq.opts.map((o, i) => `<button class="btn block dg-fopt ${pred === i ? 'on' : ''}" data-pr="${i}">${e(o)}</button>`).join('')}</div><p class="small muted">実行する前に、自分の予測を決めておく（あとで照らし合わせる）。</p></div>${nav(true, true, '実行する', pred == null)}`;
    if (step === 3) { data = S.run(P, rng(seed++)); ana = null; step = 4; record(`labs/${lab.id}/run`, 1); return draw(); }
    if (step === 4) {
      const cols = P.mode && S.colsRest ? S.colsRest : S.cols;
      body.innerHTML = `<div class="lr-card"><h3>結果</h3><p class="small">予測：<b>${e(pq.opts[pred])}</b>　→ ${pred === pq.ans ? '<span class="lr-ok">予測どおり</span>' : `<span class="lr-ng">予測と違う</span>（正しくは「${e(pq.opts[pq.ans])}」）`}</p>
        ${S.gelSVG ? `<div class="gelbox">${S.gelSVG(data)}</div>` : ''}<div class="lr-plot">${plot({ id: 'r1', ...S.plotRes(data, P), alt: '結果のグラフ' })}</div>
        <div class="lr-scroll"><table class="lr-table"><thead><tr>${cols.map(c => `<th>${e(c)}</th>`).join('')}</tr></thead><tbody>${data.map(row => `<tr>${row.slice(0, cols.length).map(v => `<td>${typeof v === 'number' ? fx(v, 4) : e(v ?? '?')}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
        <div class="btn-row"><button class="btn" id="again">同じ条件でもう一度（ばらつきを見る）</button><button class="btn" data-go="1">条件を変える</button><button class="btn primary" data-go="5">解析する</button></div>`;
      record(`labs/${lab.id}/predict`, pred === pq.ans ? 1 : 0);
    }
    if (step === 5) {
      ana = S.analyze(data, P);
      body.innerHTML = `<div class="lr-card"><h3>解析</h3><table class="lr-table">${ana.rows.map(([k, v, u]) => `<tr><th>${e(k)}</th><td>${e(v)} ${e(u)}</td></tr>`).join('')}</table>
        ${ana.plot2 ? `<div class="lr-plot">${plot({ id: 'r2', ...ana.plot2, alt: '解析のグラフ' })}</div>` : ''}${S.plotRes && ana.fit ? `<div class="lr-plot">${plot({ id: 'r3', ...S.plotRes(data, P, ana.fit), alt: '回帰曲線' })}</div>` : ''}</div>${nav(true, true, '考察する')}`;
    }
    if (step === 6) {
      const qs = S.discuss;
      const done = qs.every((_, i) => answers[i] != null);
      const okN = qs.filter((q, i) => answers[i] === q.ans).length;
      body.innerHTML = `<div class="lr-card"><h3>考察</h3>${qs.map((q, i) => `<div class="lab-q"><p><b>${i + 1}.</b> ${e(q.q)}</p><div class="dg-fopts">${q.opts.map((o, j) => `<button class="btn block dg-fopt ${answers[i] === j ? (j === q.ans ? 'okb' : 'ngb') : ''}" data-q="${i}" data-a="${j}" ${answers[i] != null ? 'disabled' : ''}>${e(o)}</button>`).join('')}</div>${answers[i] != null && answers[i] !== q.ans ? `<p class="small lr-ng">正しくは：${e(q.opts[q.ans])}</p>` : ''}</div>`).join('')}
        ${done ? scoreHTML(okN, qs.length, false) : ''}</div>
        <div class="lr-card"><h3>シミュレーションと実際の実験の違い</h3><p class="small">${e(S.note.real)}</p></div>
        <div class="btn-row"><button class="btn" data-go="1">条件を変えてもう一度</button><button class="btn" data-go="0">最初から</button></div>`;
      if (done) record(`labs/${lab.id}/discuss`, okN / qs.length);
    }
    $$('[data-go]', body).forEach(b => b.addEventListener('click', () => go(+b.dataset.go)));
    $$('[data-p]', body).forEach(inp => inp.addEventListener('input', () => { P[inp.dataset.p] = +inp.value; $(`[data-o="${inp.dataset.p}"]`, body).textContent = inp.value; pred = null; }));
    $$('[data-pr]', body).forEach(b => b.addEventListener('click', () => { pred = +b.dataset.pr; draw(); }));
    $$('[data-q]', body).forEach(b => b.addEventListener('click', () => { answers[+b.dataset.q] = +b.dataset.a; C.play(+b.dataset.a === S.discuss[+b.dataset.q].ans ? 'correct' : 'wrong'); draw(); }));
    $('#again', body)?.addEventListener('click', () => go(3));
  }
  draw();
}
function list(view) {
  const L = learnData();
  view.innerHTML = `<div class="fade-in">${head('実験シミュレーター', '学ぶ · 実験・解析', '目的を確かめ、条件を決め、結果を予測してから実行します。結果は模型に測定のばらつきを加えたもので、実際の実験との違いは各実験に書いてあります。')}
    <div class="lr-mats">${L.labs.map(l => `<a class="lr-mat" href="#learn=lab/${e(l.id)}"><span class="lr-kind">実験</span><b>${e(l.title)}</b><small class="muted">${e(l.purpose)}</small></a>`).join('')}</div>
    <p class="small"><a href="#learn=data">データ解析</a>では、自分の表のデータで回帰とパラメータ推定ができます。</p>
  </div>`;
}
