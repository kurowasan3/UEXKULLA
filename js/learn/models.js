// 学ぶの数理モデル（純粋関数。画面から独立させ、tests/learn_models.test.mjs で既知の値と照合する）
//   単位は各関数の説明のとおり。定量モデルの仮定と適用範囲は、使う画面の「このモデルの仮定と限界」に書く。
export const FILE_VERSION = '0.4.0';

export const R = 8.314462618;      // 気体定数 J/(mol K)
export const F = 96485.33212;      // ファラデー定数 C/mol
export const NA = 6.02214076e23;

// ---------------------------------------------------------------- 数値計算
// 4次のルンゲ＝クッタ法。f(t, y) → dy/dt（配列）。戻り値 { t: [...], y: [[...], ...] }
export function rk4(f, y0, t0, t1, dt, every = 1) {
  const ts = [t0], ys = [y0.slice()];
  let y = y0.slice(), t = t0;
  const n = Math.round((t1 - t0) / dt);
  for (let i = 1; i <= n; i++) {
    const k1 = f(t, y);
    const k2 = f(t + dt / 2, y.map((v, j) => v + dt / 2 * k1[j]));
    const k3 = f(t + dt / 2, y.map((v, j) => v + dt / 2 * k2[j]));
    const k4 = f(t + dt, y.map((v, j) => v + dt * k3[j]));
    y = y.map((v, j) => v + dt / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    t = t0 + i * dt;
    if (i % every === 0 || i === n) { ts.push(t); ys.push(y.slice()); }
  }
  return { t: ts, y: ys };
}

// ---------------------------------------------------------------- 酵素反応
// ミカエリス＝メンテン：v = Vmax [S] / (Km + [S])
export const mm = (S, Vmax, Km) => Vmax * S / (Km + S);
// 可逆阻害（混合型の一般形）：v = Vmax [S] / (αKm + α′[S])、α = 1 + [I]/Ki、α′ = 1 + [I]/Ki′
//   競合：Ki′ = ∞、不競合：Ki = ∞、非競合（純粋）：Ki = Ki′
export function mmInhib(S, Vmax, Km, I = 0, Ki = Infinity, Kip = Infinity) {
  const a = 1 + I / Ki, ap = 1 + I / Kip;
  return Vmax * S / (a * Km + ap * S);
}
// 見かけの Km・Vmax
export function apparent(Vmax, Km, I, Ki = Infinity, Kip = Infinity) {
  const a = 1 + I / Ki, ap = 1 + I / Kip;
  return { Vmax: Vmax / ap, Km: Km * a / ap };
}
// pH 依存性（活性に必要な2つの残基：一般酸の型 pKa1 が脱プロトン化、pKa2 がプロトン化している割合）
export const pHActivity = (pH, pKa1, pKa2) => 1 / (1 + 10 ** (pKa1 - pH) + 10 ** (pH - pKa2));
// 温度依存性：アレニウスの式で速くなる触媒 × 天然型の割合（2状態の可逆な変性、Tm で半分）× 測定時間で平均した不可逆失活の生存率
//   T は ℃。25 ℃ を基準にした相対値。既定値は中温性の酵素の目安（Daniel & Danson 2010 の考え方を簡略化）
export function tempActivity(Tc, { Ea = 50e3, Tm = 55, dHd = 300e3, EaIn = 250e3, kIn40 = 0.005, tmin = 5 } = {}) {
  const T = Tc + 273.15, Tref = 298.15, TmK = Tm + 273.15;
  const kcat = Math.exp(-Ea / R * (1 / T - 1 / Tref));
  const native = 1 / (1 + Math.exp(dHd / R * (1 / TmK - 1 / T)));
  const kin = kIn40 * Math.exp(-EaIn / R * (1 / T - 1 / 313.15));          // 1/分
  const surv = kin * tmin > 1e-9 ? (1 - Math.exp(-kin * tmin)) / (kin * tmin) : 1;
  return kcat * native * surv;
}

// ---------------------------------------------------------------- 酸塩基
// ヘンダーソン＝ハッセルバルヒ：pH = pKa + log10([A⁻]/[HA])。A⁻ の割合
export const fracBase = (pH, pKa) => 1 / (1 + 10 ** (pKa - pH));
export const hhPH = (pKa, A, HA) => pKa + Math.log10(A / HA);

// ---------------------------------------------------------------- 膜電位
// ネルンストの式：E = (RT/zF) ln(外/内)。T は ℃。戻り値 mV
export const nernst = (out, inn, z = 1, Tc = 37) => 1000 * R * (Tc + 273.15) / (z * F) * Math.log(out / inn);
// ゴールドマン＝ホジキン＝カッツ（1価の K⁺・Na⁺・Cl⁻）。P は相対透過性。戻り値 mV
export function ghk({ K: [Ko, Ki], Na: [Nao, Nai], Cl: [Clo, Cli] }, { PK = 1, PNa = 0.04, PCl = 0.45 } = {}, Tc = 37) {
  const num = PK * Ko + PNa * Nao + PCl * Cli, den = PK * Ki + PNa * Nai + PCl * Clo;
  return 1000 * R * (Tc + 273.15) / F * Math.log(num / den);
}

// ホジキン＝ハクスリー（1952。静止電位 −65 mV の現代の符号）。単位：mV・ms・µA/cm²・mS/cm²・µF/cm²
export const HH = { C: 1, gNa: 120, gK: 36, gL: 0.3, ENa: 50, EK: -77, EL: -54.387 };
const vtrap = (x, y) => (Math.abs(x / y) < 1e-6 ? y * (1 - x / y / 2) : x / (Math.exp(x / y) - 1));
export const hhRates = (V) => ({
  am: 0.1 * vtrap(-(V + 40), 10), bm: 4 * Math.exp(-(V + 65) / 18),
  ah: 0.07 * Math.exp(-(V + 65) / 20), bh: 1 / (1 + Math.exp(-(V + 35) / 10)),
  an: 0.01 * vtrap(-(V + 55), 10), bn: 0.125 * Math.exp(-(V + 65) / 80),
});
export function hhSteady(V) { const r = hhRates(V); return { m: r.am / (r.am + r.bm), h: r.ah / (r.ah + r.bh), n: r.an / (r.an + r.bn) }; }
// I(t) の刺激で膜電位を計算（電流固定）。p で定数を上書き。戻り値 { t, V, m, h, n, gNa, gK, INa, IK }
export function hhSim(Ifn, { tmax = 20, dt = 0.01, V0 = -65, every = 5, ...p } = {}) {
  const P = { ...HH, ...p };
  const s0 = hhSteady(V0);
  const f = (t, [V, m, h, n]) => {
    const r = hhRates(V);
    const INa = P.gNa * m ** 3 * h * (V - P.ENa), IK = P.gK * n ** 4 * (V - P.EK), IL = P.gL * (V - P.EL);
    return [(Ifn(t) - INa - IK - IL) / P.C, r.am * (1 - m) - r.bm * m, r.ah * (1 - h) - r.bh * h, r.an * (1 - n) - r.bn * n];
  };
  const sol = rk4(f, [V0, s0.m, s0.h, s0.n], 0, tmax, dt, every);
  const out = { t: sol.t, V: [], m: [], h: [], n: [], gNa: [], gK: [], INa: [], IK: [] };
  for (const [V, m, h, n] of sol.y) {
    out.V.push(V); out.m.push(m); out.h.push(h); out.n.push(n);
    out.gNa.push(P.gNa * m ** 3 * h); out.gK.push(P.gK * n ** 4);
    out.INa.push(P.gNa * m ** 3 * h * (V - P.ENa)); out.IK.push(P.gK * n ** 4 * (V - P.EK));
  }
  return out;
}
// 電位固定（パッチクランプの全細胞記録の模型）：保持電位 Vh から Vc に跳ばしたときの Na⁺・K⁺ 電流。戻り値 µA/cm²
export function hhClamp(Vc, { Vh = -65, tmax = 10, dt = 0.01, every = 5, block = {} } = {}) {
  const P = { ...HH, gNa: block.Na ? 0 : HH.gNa, gK: block.K ? 0 : HH.gK };
  const s0 = hhSteady(Vh), r = hhRates(Vc);
  const sol = rk4((t, [m, h, n]) => [r.am * (1 - m) - r.bm * m, r.ah * (1 - h) - r.bh * h, r.an * (1 - n) - r.bn * n], [s0.m, s0.h, s0.n], 0, tmax, dt, every);
  const INa = sol.y.map(([m, h]) => P.gNa * m ** 3 * h * (Vc - P.ENa));
  const IK = sol.y.map(([, , n]) => P.gK * n ** 4 * (Vc - P.EK));
  return { t: sol.t, INa, IK, I: INa.map((x, i) => x + IK[i] + P.gL * (Vc - P.EL)) };
}

// ---------------------------------------------------------------- 遺伝
export const hardyWeinberg = (p) => ({ AA: p * p, Aa: 2 * p * (1 - p), aa: (1 - p) ** 2 });
// 遺伝子型の数から対立遺伝子頻度と χ² 適合度（自由度 1）
export function hwTest(nAA, nAa, naa) {
  const N = nAA + nAa + naa, p = (2 * nAA + nAa) / (2 * N);
  const e = hardyWeinberg(p);
  const exp = [e.AA * N, e.Aa * N, e.aa * N], obs = [nAA, nAa, naa];
  const chi2 = obs.reduce((s, o, i) => s + (o - exp[i]) ** 2 / exp[i], 0);
  return { p, q: 1 - p, exp, chi2, pval: chi2Sf(chi2, 1) };
}
// 地図関数：組換え価 r（0〜0.5）→ 地図距離 d（モルガン）
export const haldane = (r) => -0.5 * Math.log(1 - 2 * r);
export const haldaneInv = (d) => 0.5 * (1 - Math.exp(-2 * d));
export const kosambi = (r) => 0.25 * Math.log((1 + 2 * r) / (1 - 2 * r));

// ---------------------------------------------------------------- 個体群
export const expGrowth = (t, N0, r) => N0 * Math.exp(r * t);
export const logistic = (t, N0, r, K) => K / (1 + (K - N0) / N0 * Math.exp(-r * t));
// ロトカ＝ヴォルテラ（捕食者–被食者）：dN/dt = aN − bNP、dP/dt = cNP − dP
export function lotkaVolterra({ a, b, c, d, N0, P0, tmax = 50, dt = 0.01, every = 10 }) {
  const s = rk4((t, [N, P]) => [a * N - b * N * P, c * N * P - d * P], [N0, P0], 0, tmax, dt, every);
  return { t: s.t, N: s.y.map(v => v[0]), P: s.y.map(v => v[1]) };
}
// 保存量 V = cN − d ln N + bP − a ln P（解の上で一定）
export const lvInvariant = (N, P, { a, b, c, d }) => c * N - d * Math.log(N) + b * P - a * Math.log(P);

// ---------------------------------------------------------------- 系の模型（因果の定量版）
// グッドウィン模型：mRNA x → タンパク質 y → 抑制因子 z ─┤ x。dx/dt = a/(1+z^n) − bx、dy/dt = x − by、dz/dt = y − bz
export function goodwin({ a = 10, b = 0.2, n = 10, tmax = 200, x0 = [0.1, 0.1, 0.1], dt = 0.05, every = 10, knock = null }) {
  const s = rk4((t, [x, y, z]) => {
    const zz = knock === 'z' ? 0 : z;
    return [knock === 'x' ? -b * x : a / (1 + zz ** n) - b * x, knock === 'y' ? -b * y : x - b * y, y - b * z];
  }, x0, 0, tmax, dt, every);
  return { t: s.t, x: s.y.map(v => v[0]), y: s.y.map(v => v[1]), z: s.y.map(v => v[2]) };
}
// バーグマンのミニマルモデル（静注糖負荷試験の血糖・インスリン作用）：
//   dG/dt = −(p1 + X) G + p1 Gb、dX/dt = −p2 X + p3 (I − Ib)、I(t) は与える。G：mg/dL、時間：分
export function bergman({ Gb = 90, Ib = 10, p1 = 0.03, p2 = 0.02, p3 = 1e-5, G0 = 290, I = (t) => 10 + 80 * Math.exp(-t / 20), tmax = 180, dt = 0.1, every = 10 }) {
  const s = rk4((t, [G, X]) => [-(p1 + X) * G + p1 * Gb, -p2 * X + p3 * (I(t) - Ib)], [G0, 0], 0, tmax, dt, every);
  return { t: s.t, G: s.y.map(v => v[0]), X: s.y.map(v => v[1]), I: s.t.map(I) };
}

// ---------------------------------------------------------------- 定性的な因果の伝播（FLORA と同じ考え方）
// 符号つきの有向グラフで、始点の増減が最短経路の符号の積として伝わる。同じ距離で食い違えば null（決まらない）。
// knock：ノックアウトした因子（その先へは伝わらない。その因子自身は「なくなる」= −1 とする）
export function propagate(net, start, sign, { knock = [] } = {}) {
  const out = {};
  for (const ed of net.edges) (out[ed.from] = out[ed.from] || []).push(ed);
  const val = { [start]: sign }, dist = { [start]: 0 }, via = {};
  const q = [start];
  while (q.length) {
    const a = q.shift();
    if (val[a] === null || (knock.includes(a) && a !== start)) continue;
    for (const ed of out[a] || []) {
      const b = ed.to;
      if (b === start || knock.includes(b)) continue;
      const v = val[a] * ed.sign;
      if (!(b in dist)) { dist[b] = dist[a] + 1; val[b] = v; via[b] = [ed]; q.push(b); }
      else if (dist[b] === dist[a] + 1) { if (val[b] !== v) val[b] = null; else via[b].push(ed); }
    }
  }
  const res = {};
  for (const nd of net.nodes) res[nd.id] = nd.id in val ? val[nd.id] : 0;
  return { res, dist, via };
}
// ある因子に至った理由（始点からの矢印の列）
export function explainPath(net, prop, target) {
  const path = [];
  let cur = target, guard = 0;
  while (cur in prop.via && guard++ < 50) { const ed = prop.via[cur][0]; path.unshift(ed); cur = ed.from; }
  return path;
}

// ---------------------------------------------------------------- PCR・電気泳動
// PCR：毎サイクル効率 E（0〜1）で増え、プライマー・酵素の枯渇で頭打ち（ロジスティック）。N0：初期コピー数
export function pcrCurve(N0, { E = 0.95, cycles = 40, Nmax = 1e12 } = {}) {
  const out = [N0];
  let N = N0;
  for (let c = 1; c <= cycles; c++) { N = N + E * N * (1 - N / Nmax); out.push(N); }
  return out;
}
// 蛍光が閾値を超えるサイクル（線形補間）
export function ct(curve, thr) {
  for (let i = 1; i < curve.length; i++) if (curve[i] >= thr && curve[i - 1] < thr) return i - 1 + (Math.log(thr) - Math.log(curve[i - 1])) / (Math.log(curve[i]) - Math.log(curve[i - 1]));
  return null;
}
// ΔΔCt 法：相対発現量 = 2^−ΔΔCt（効率 100% を仮定）
export const ddct = ({ tgtT, refT, tgtC, refC }) => 2 ** -((tgtT - refT) - (tgtC - refC));
// アガロースゲル電気泳動：移動距離（mm）≈ a − b log10(長さ)（範囲内でほぼ直線）。濃度が高いほど b が大きく小さい断片を分けやすい
export function gelDistance(bp, { pct = 1.0, V = 100, minutes = 40 } = {}) {
  // 半経験的：距離 ∝ (L0 − log10 bp)。濃度が高いほど傾きが大きく（小さい断片の分離がよく）、全体は遅くなる
  const speed = (V / 100) * (minutes / 40) / pct ** 0.7;
  const B = 18 * pct, L0 = 4.3 + 0.5 / pct;
  return Math.min(110, Math.max(1, speed * B * (L0 - Math.log10(bp))));
}

// ---------------------------------------------------------------- 回帰とパラメータ推定
export function linreg(xs, ys) {
  const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); syy += (ys[i] - my) ** 2; }
  const b = sxy / sxx, a = my - b * mx;
  const sse = ys.reduce((s, y, i) => s + (y - a - b * xs[i]) ** 2, 0);
  const s2 = n > 2 ? sse / (n - 2) : NaN;
  return { a, b, r2: 1 - sse / syy, seB: Math.sqrt(s2 / sxx), seA: Math.sqrt(s2 * (1 / n + mx * mx / sxx)), n };
}
// レーベンバーグ＝マーカート法による非線形最小二乗。f(x, p) → y。戻り値 { p, se, sse, r2, iter }
export function fitLM(f, xs, ys, p0, { iters = 200, lambda = 1e-3 } = {}) {
  let p = p0.slice(), lam = lambda;
  const resid = (q) => ys.map((y, i) => y - f(xs[i], q));
  const sse = (q) => resid(q).reduce((s, r) => s + r * r, 0);
  let cur = sse(p), it = 0;
  const jac = (q) => xs.map((x) => q.map((v, j) => { const h = Math.max(1e-8, Math.abs(v) * 1e-6); const qp = q.slice(); qp[j] = v + h; return (f(x, qp) - f(x, q)) / h; }));
  for (; it < iters; it++) {
    const J = jac(p), r = resid(p), k = p.length;
    const A = Array.from({ length: k }, (_, a) => Array.from({ length: k }, (_, b) => J.reduce((s, row) => s + row[a] * row[b], 0)));
    const g = Array.from({ length: k }, (_, a) => J.reduce((s, row, i) => s + row[a] * r[i], 0));
    let improved = false;
    for (let tries = 0; tries < 20; tries++) {
      const M = A.map((row, a) => row.map((v, b) => v + (a === b ? lam * (v || 1) : 0)));
      const dp = solve(M, g);
      if (!dp) { lam *= 10; continue; }
      const np = p.map((v, j) => v + dp[j]);
      const ns = sse(np);
      if (ns < cur) { p = np; lam = Math.max(1e-12, lam / 10); improved = Math.abs(cur - ns) > 1e-14 * (1 + cur); cur = ns; break; }
      lam *= 10;
    }
    if (!improved) break;
  }
  const J = jac(p), k = p.length, n = xs.length;
  const A = Array.from({ length: k }, (_, a) => Array.from({ length: k }, (_, b) => J.reduce((s, row) => s + row[a] * row[b], 0)));
  const inv = invert(A);
  const s2 = n > k ? cur / (n - k) : NaN;
  const my = ys.reduce((a, b) => a + b, 0) / n, syy = ys.reduce((s, y) => s + (y - my) ** 2, 0);
  return { p, se: inv ? inv.map((row, j) => Math.sqrt(Math.max(0, row[j] * s2))) : p.map(() => NaN), sse: cur, r2: 1 - cur / syy, iter: it };
}
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-300) return null;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
function invert(A) {
  const n = A.length, cols = [];
  for (let j = 0; j < n; j++) { const e = Array(n).fill(0); e[j] = 1; const c = solve(A, e); if (!c) return null; cols.push(c); }
  return A.map((_, i) => cols.map(c => c[i]));
}
// よく使う模型（データ解析で選べるもの）
export const FITS = {
  linear: { name: '直線 y = a + bx', params: ['a', 'b'], f: (x, [a, b]) => a + b * x },
  exp: { name: '指数 y = y₀ e^{rx}', params: ['y₀', 'r'], f: (x, [y0, r]) => y0 * Math.exp(r * x) },
  logistic: { name: 'ロジスティック y = K/(1+((K−y₀)/y₀)e^{−rx})', params: ['K', 'y₀', 'r'], f: (x, [K, y0, r]) => K / (1 + (K - y0) / y0 * Math.exp(-r * x)) },
  mm: { name: 'ミカエリス＝メンテン y = Vmax x/(Km + x)', params: ['Vmax', 'Km'], f: (x, [V, K]) => V * x / (K + x) },
  hill: { name: 'ヒル y = Ymax xⁿ/(K₅₀ⁿ + xⁿ)', params: ['Ymax', 'K₅₀', 'n'], f: (x, [Y, K, n]) => Y * x ** n / (K ** n + x ** n) },
  decay: { name: '指数減衰 y = y₀ e^{−kx}', params: ['y₀', 'k'], f: (x, [y0, k]) => y0 * Math.exp(-k * x) },
};
// 初期値の目安（データから）
export function guess(kind, xs, ys) {
  const ymax = Math.max(...ys), ymin = Math.min(...ys), xmid = xs[ys.findIndex(y => y >= (ymax + ymin) / 2)] ?? xs[Math.floor(xs.length / 2)];
  const lr = linreg(xs, ys.map(y => Math.log(Math.max(y, 1e-12))));
  switch (kind) {
    case 'linear': { const r = linreg(xs, ys); return [r.a, r.b]; }
    case 'exp': return [Math.exp(lr.a), lr.b];
    case 'decay': return [Math.exp(lr.a), -lr.b];
    case 'logistic': {
      // 早い時期（K/2 未満）の対数の傾きを r の初期値に
      const early = xs.map((x, i) => [x, ys[i]]).filter(([, y]) => y > 0 && y < ymax / 2);
      const r0 = early.length >= 2 ? linreg(early.map(p => p[0]), early.map(p => Math.log(p[1]))).b : 4 / (Math.max(...xs) - Math.min(...xs) || 1);
      return [ymax * 1.05, Math.max(ys[0] > 0 ? ys[0] : ymax / 100, 1e-9), Math.max(1e-3, r0)];
    }
    case 'mm': return [ymax * 1.2, xmid || 1];
    case 'hill': return [ymax * 1.05, xmid || 1, 2];
    default: return [1, 1];
  }
}

// ---------------------------------------------------------------- 統計
// 対数ガンマ（ランチョス近似）・正則化不完全ベータ関数（連分数）
export function lgamma(x) {
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
export function betainc(x, a, b) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  const cf = (x, a, b) => {
    let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < 1e-300) d = 1e-300; d = 1 / d; let h = d;
    for (let m = 1; m <= 300; m++) {
      const m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d;
      const del = d * c; h *= del;
      if (Math.abs(del - 1) < 3e-14) break;
    }
    return h;
  };
  return x < (a + 1) / (a + b + 2) ? bt * cf(x, a, b) / a : 1 - bt * cf(1 - x, b, a) / b;
}
// t 分布の両側 p 値
export const tPvalue = (t, df) => betainc(df / (df + t * t), df / 2, 0.5);
// χ² 分布の上側確率（正則化不完全ガンマ）
export function chi2Sf(x, k) {
  const a = k / 2, z = x / 2;
  if (z <= 0) return 1;
  if (z < a + 1) { let sum = 1 / a, term = sum; for (let n = 1; n < 500; n++) { term *= z / (a + n); sum += term; if (term < sum * 1e-15) break; } return 1 - sum * Math.exp(-z + a * Math.log(z) - lgamma(a)); }
  let b = z + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-15) break; }
  return Math.exp(-z + a * Math.log(z) - lgamma(a)) * h;
}
export const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
export const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); };
// ウェルチの t 検定
export function welch(a, b) {
  const va = sd(a) ** 2 / a.length, vb = sd(b) ** 2 / b.length;
  const t = (mean(a) - mean(b)) / Math.sqrt(va + vb);
  const df = (va + vb) ** 2 / (va * va / (a.length - 1) + vb * vb / (b.length - 1));
  return { t, df, p: tPvalue(Math.abs(t), df) };
}
// ベンジャミニ＝ホッホバーグ法（調整済み p 値 q）
export function bh(ps) {
  const n = ps.length, idx = ps.map((p, i) => [p, i]).sort((x, y) => x[0] - y[0]);
  const q = Array(n);
  let prev = 1;
  for (let k = n - 1; k >= 0; k--) { const [p, i] = idx[k]; prev = Math.min(prev, p * n / (k + 1)); q[i] = prev; }
  return q;
}
// カプラン＝マイヤー：times と events（1=死亡・0=打ち切り）→ 階段の点
export function kaplanMeier(times, events) {
  const d = times.map((t, i) => [t, events[i]]).sort((a, b) => a[0] - b[0]);
  let S = 1, atRisk = d.length;
  const out = [{ t: 0, S: 1 }];
  let i = 0;
  while (i < d.length) {
    const t = d[i][0];
    let deaths = 0, n = 0;
    while (i < d.length && d[i][0] === t) { deaths += d[i][1]; n++; i++; }
    if (deaths) { S *= 1 - deaths / atRisk; out.push({ t, S }); }
    atRisk -= n;
  }
  return out;
}

// ---------------------------------------------------------------- 配列
export const CODON = (() => {
  const b = 'TCAG', aa = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG';
  const m = {};
  let k = 0;
  for (const x of b) for (const y of b) for (const z of b) m[x + y + z] = aa[k++];
  return m;
})();
export const revcomp = (s) => s.toUpperCase().split('').reverse().map(c => ({ A: 'T', T: 'A', G: 'C', C: 'G', U: 'A', N: 'N' }[c] || 'N')).join('');
export const gc = (s) => { const t = s.toUpperCase().replace(/[^ACGTU]/g, ''); return t.length ? (t.match(/[GC]/g) || []).length / t.length : 0; };
export function translate(dna, frame = 0) {
  const s = dna.toUpperCase().replace(/U/g, 'T').replace(/[^ACGT]/g, '');
  let out = '';
  for (let i = frame; i + 3 <= s.length; i += 3) out += CODON[s.slice(i, i + 3)] || 'X';
  return out;
}
// 読み枠（ORF）：ATG から終止コドンまで。最短 minAA アミノ酸
export function orfs(dna, minAA = 30) {
  const s = dna.toUpperCase().replace(/[^ACGT]/g, ''), out = [];
  for (const [strand, seq] of [['+', s], ['−', revcomp(s)]]) for (let f = 0; f < 3; f++) {
    const p = translate(seq, f);
    let start = -1;
    for (let i = 0; i < p.length; i++) {
      if (start < 0 && p[i] === 'M') start = i;
      if (start >= 0 && p[i] === '*') { if (i - start >= minAA) out.push({ strand, frame: f + 1, start: f + 3 * start + 1, end: f + 3 * i + 3, aa: p.slice(start, i) }); start = -1; }
    }
  }
  return out.sort((a, b) => b.aa.length - a.aa.length);
}
// BLOSUM62（20 アミノ酸）
const B62AA = 'ARNDCQEGHILKMFPSTWYV';
const B62 = [
  [4, -1, -2, -2, 0, -1, -1, 0, -2, -1, -1, -1, -1, -2, -1, 1, 0, -3, -2, 0], [-1, 5, 0, -2, -3, 1, 0, -2, 0, -3, -2, 2, -1, -3, -2, -1, -1, -3, -2, -3],
  [-2, 0, 6, 1, -3, 0, 0, 0, 1, -3, -3, 0, -2, -3, -2, 1, 0, -4, -2, -3], [-2, -2, 1, 6, -3, 0, 2, -1, -1, -3, -4, -1, -3, -3, -1, 0, -1, -4, -3, -3],
  [0, -3, -3, -3, 9, -3, -4, -3, -3, -1, -1, -3, -1, -2, -3, -1, -1, -2, -2, -1], [-1, 1, 0, 0, -3, 5, 2, -2, 0, -3, -2, 1, 0, -3, -1, 0, -1, -2, -1, -2],
  [-1, 0, 0, 2, -4, 2, 5, -2, 0, -3, -3, 1, -2, -3, -1, 0, -1, -3, -2, -2], [0, -2, 0, -1, -3, -2, -2, 6, -2, -4, -4, -2, -3, -3, -2, 0, -2, -2, -3, -3],
  [-2, 0, 1, -1, -3, 0, 0, -2, 8, -3, -3, -1, -2, -1, -2, -1, -2, -2, 2, -3], [-1, -3, -3, -3, -1, -3, -3, -4, -3, 4, 2, -3, 1, 0, -3, -2, -1, -3, -1, 3],
  [-1, -2, -3, -4, -1, -2, -3, -4, -3, 2, 4, -2, 2, 0, -3, -2, -1, -2, -1, 1], [-1, 2, 0, -1, -3, 1, 1, -2, -1, -3, -2, 5, -1, -3, -1, 0, -1, -3, -2, -2],
  [-1, -1, -2, -3, -1, 0, -2, -3, -2, 1, 2, -1, 5, 0, -2, -1, -1, -1, -1, 1], [-2, -3, -3, -3, -2, -3, -3, -3, -1, 0, 0, -3, 0, 6, -4, -2, -2, 1, 3, -1],
  [-1, -2, -2, -1, -3, -1, -1, -2, -2, -3, -3, -1, -2, -4, 7, -1, -1, -4, -3, -2], [1, -1, 1, 0, -1, 0, 0, 0, -1, -2, -2, 0, -1, -2, -1, 4, 1, -3, -2, -2],
  [0, -1, 0, -1, -1, -1, -1, -2, -2, -1, -1, -1, -1, -2, -1, 1, 5, -2, -2, 0], [-3, -3, -4, -4, -2, -2, -3, -2, -2, -3, -2, -3, -1, 1, -4, -3, -2, 11, 2, -3],
  [-2, -2, -2, -3, -2, -1, -2, -3, 2, -1, -1, -2, -1, 3, -3, -2, -2, 2, 7, -1], [0, -3, -3, -3, -1, -2, -2, -3, -3, 3, 1, -2, 1, -1, -2, -2, 0, -3, -1, 4]];
export const blosum62 = (a, b) => { const i = B62AA.indexOf(a), j = B62AA.indexOf(b); return i < 0 || j < 0 ? -4 : B62[i][j]; };
// アラインメント（線形のギャップ罰）。local=true でスミス＝ウォーターマン。戻り値 { score, a, b, H（行列）, path }
export function align(s, t, { match = 1, mismatch = -1, gap = -2, local = false, sub = null } = {}) {
  const n = s.length, m = t.length;
  const sc = sub || ((x, y) => (x === y ? match : mismatch));
  const H = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  const P = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));   // 0 終わり, 1 斜め, 2 上, 3 左
  for (let i = 1; i <= n; i++) { H[i][0] = local ? 0 : i * gap; P[i][0] = local ? 0 : 2; }
  for (let j = 1; j <= m; j++) { H[0][j] = local ? 0 : j * gap; P[0][j] = local ? 0 : 3; }
  let best = [0, 0, 0];
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const d = H[i - 1][j - 1] + sc(s[i - 1], t[j - 1]), u = H[i - 1][j] + gap, l = H[i][j - 1] + gap;
    let v = Math.max(d, u, l), p = v === d ? 1 : v === u ? 2 : 3;
    if (local && v <= 0) { v = 0; p = 0; }
    H[i][j] = v; P[i][j] = p;
    if (local && v > best[0]) best = [v, i, j];
  }
  let [i, j] = local ? [best[1], best[2]] : [n, m];
  const score = local ? best[0] : H[n][m];
  let a = '', b = '';
  const path = [[i, j]];
  while ((local ? H[i][j] > 0 : i > 0 || j > 0) && P[i][j]) {
    const p = P[i][j];
    if (p === 1) { a = s[i - 1] + a; b = t[j - 1] + b; i--; j--; }
    else if (p === 2) { a = s[i - 1] + a; b = '-' + b; i--; }
    else { a = '-' + a; b = t[j - 1] + b; j--; }
    path.unshift([i, j]);
  }
  return { score, a, b, H, path, start: [i, j] };
}
export const identity = (a, b) => { let k = 0, n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== '-' || b[i] !== '-') { n++; if (a[i] === b[i]) k++; } return n ? k / n : 0; };
// BLAST の考え方：長さ w の単語の完全一致を種にして、両側へ伸ばす（X 落ちで止める）。戻り値 HSP の配列
export function blastLike(query, subject, { w = 4, match = 1, mismatch = -1, X = 3 } = {}) {
  const idx = new Map();
  for (let i = 0; i + w <= subject.length; i++) { const k = subject.slice(i, i + w); if (!idx.has(k)) idx.set(k, []); idx.get(k).push(i); }
  const hits = [], seen = new Set();
  for (let i = 0; i + w <= query.length; i++) for (const j of idx.get(query.slice(i, i + w)) || []) {
    if (seen.has(i - j + ':' + i)) continue;
    let s = w * match, best = s, bl = 0, br = 0, l = 0, r = 0;
    for (let k = 1; i - k >= 0 && j - k >= 0; k++) { s += query[i - k] === subject[j - k] ? match : mismatch; if (s > best) { best = s; bl = k; } if (best - s > X) break; l = k; }
    s = best;
    for (let k = 0; i + w + k < query.length && j + w + k < subject.length; k++) { s += query[i + w + k] === subject[j + w + k] ? match : mismatch; if (s > best) { best = s; br = k + 1; } if (best - s > X) break; r = k; }
    void l; void r;
    for (let k = -bl; k < w + br; k++) seen.add(i - j + ':' + (i + k));
    hits.push({ qs: i - bl, ss: j - bl, len: w + bl + br, score: best });
  }
  return hits.sort((a, b) => b.score - a.score);
}
// カーリン＝アルチュール：E = K m n e^{−λS}（ここでは塩基の +1/−1 の採点で λ ≈ 1.374, K ≈ 0.711 の目安を使う）
export const evalue = (S, m, n, { lambda = 1.374, K = 0.711 } = {}) => K * m * n * Math.exp(-lambda * S);
// 距離：p 距離とジュークス＝カンター補正
export const pdist = (a, b) => { let d = 0, n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== '-' && b[i] !== '-') { n++; if (a[i] !== b[i]) d++; } return n ? d / n : 0; };
export const jc = (p) => (p >= 0.75 ? Infinity : -0.75 * Math.log(1 - 4 * p / 3));
// UPGMA：距離行列 D と名前 → 入れ子の木 { name } / { children: [a, b], h }
export function upgma(names, D) {
  let cl = names.map((n, i) => ({ node: { name: n, h: 0 }, size: 1, idx: i }));
  let M = D.map(r => r.slice());
  const steps = [];
  while (cl.length > 1) {
    let bi = 0, bj = 1;
    for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) if (M[i][j] < M[bi][bj]) { bi = i; bj = j; }
    const a = cl[bi], b = cl[bj], h = M[bi][bj] / 2;
    const node = { children: [a.node, b.node], h };
    steps.push({ join: [label(a.node), label(b.node)], d: M[bi][bj] });
    const newRow = cl.map((c, k) => (M[bi][k] * a.size + M[bj][k] * b.size) / (a.size + b.size));
    const keep = cl.map((_, k) => k).filter(k => k !== bi && k !== bj);
    const nc = [...keep.map(k => cl[k]), { node, size: a.size + b.size }];
    const NM = keep.map(r => [...keep.map(c => M[r][c]), newRow[r]]);
    NM.push([...keep.map(c => newRow[c]), 0]);
    cl = nc; M = NM;
  }
  return { tree: cl[0].node, steps };
}
// 近隣結合法：戻り値 無根の木を、最後の結合点を根として表したもの（枝の長さつき）
export function nj(names, D) {
  let nodes = names.map(n => ({ name: n })), M = D.map(r => r.slice());
  const steps = [];
  while (nodes.length > 2) {
    const n = nodes.length, r = M.map(row => row.reduce((s, v) => s + v, 0));
    let bi = 0, bj = 1, bq = Infinity;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const q = (n - 2) * M[i][j] - r[i] - r[j]; if (q < bq) { bq = q; bi = i; bj = j; } }
    const li = M[bi][bj] / 2 + (r[bi] - r[bj]) / (2 * (n - 2)), lj = M[bi][bj] - li;
    const node = { children: [{ ...nodes[bi], len: li }, { ...nodes[bj], len: lj }] };
    steps.push({ join: [label(nodes[bi]), label(nodes[bj])], li, lj });
    const keep = nodes.map((_, k) => k).filter(k => k !== bi && k !== bj);
    const du = keep.map(k => (M[bi][k] + M[bj][k] - M[bi][bj]) / 2);
    const NM = keep.map((a, x) => [...keep.map(b => M[a][b]), du[x]]);
    NM.push([...du, 0]);
    nodes = [...keep.map(k => nodes[k]), node]; M = NM;
  }
  const root = { children: [{ ...nodes[0], len: M[0][1] / 2 }, { ...nodes[1], len: M[0][1] / 2 }] };
  return { tree: root, steps };
}
export function label(t) { return t.name || `(${t.children.map(label).join(', ')})`; }
// 木の分割（単系統群の葉の集合）。比べるのに使う
export function clades(t) { const out = []; const rec = (x) => { if (x.name) return [x.name]; const s = x.children.flatMap(rec).sort(); out.push(s.join(',')); return s; }; rec(t); return out; }

// ---------------------------------------------------------------- 発現データ
// 群 A・B の値（行＝遺伝子）から log2 倍率・ウェルチの t 検定・BH 補正
export function diffExpr(rows) {
  const res = rows.map(r => { const w = welch(r.a, r.b); return { gene: r.gene, lfc: Math.log2(mean(r.b) / mean(r.a)), t: w.t, p: w.p }; });
  const q = bh(res.map(r => r.p));
  return res.map((r, i) => ({ ...r, q: q[i] }));
}
