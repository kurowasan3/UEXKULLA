// 数理・法則：式・変数と単位・導出（1段ずつ）・適用条件・値を動かすと即座に変わる計算とグラフ・計算例・関係する問題
import { learnData } from './core.js';
import { C, $, $$, e, head, footer, bindProblems, record } from './kit.js';
import * as M from './models.js';
import { plot } from './plot.js';
export const FILE_VERSION = '0.4.0';

const fx = (v, d = 3) => (Number.isFinite(v) ? (Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-2 && v !== 0) ? v.toExponential(2) : (+v.toPrecision(d)).toString()) : '—');
const range = (a, b, n = 200) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// 法則ごとの計算：P（スライダーの値）→ { out: [[名前, 値, 単位]], plot: plot() の引数 }
const CALC = {
  'michaelis-menten'(P) {
    const Smax = Math.max(10, P.Km * 8), app = M.apparent(P.Vmax, P.Km, P.I, P.Ki);
    const xs = range(0, Smax);
    return {
      out: [['[S] = Km での v₀', fx(M.mmInhib(P.Km, P.Vmax, P.Km, P.I, P.Ki)), 'µM/s'], ['見かけの Km（競合阻害）', fx(app.Km), 'mM'], ['Vmax', fx(app.Vmax), 'µM/s'], ['[S] = 5 mM での v₀', fx(M.mmInhib(5, P.Vmax, P.Km, P.I, P.Ki)), 'µM/s']],
      plot: { x: { label: '[S]（mM）', min: 0, max: Smax }, y: { label: 'v₀（µM/s）', min: 0, max: 20.5 },
        series: [{ pts: xs.map(x => [x, M.mm(x, P.Vmax, P.Km)]), label: '阻害剤なし' }, ...(P.I > 0 ? [{ pts: xs.map(x => [x, M.mmInhib(x, P.Vmax, P.Km, P.I, P.Ki)]), label: '競合阻害剤あり', dash: true }] : [])],
        hlines: [P.Vmax, P.Vmax / 2], marks: [{ x: app.Km, y: app.Vmax / 2, text: 'Km' }] },
    };
  },
  'lineweaver-burk'(P) {
    const [Ki, Kip] = [[1, Infinity], [1, 1], [Infinity, 1]][P.type] || [1, Infinity];
    const app = M.apparent(P.Vmax, P.Km, P.I, Ki, Kip);
    const line = (V, K) => range(-1 / K, 4, 60).map(x => [x, (K / V) * x + 1 / V]);
    return {
      out: [['阻害の型', ['競合', '非競合（純粋）', '不競合'][P.type], ''], ['見かけの Vmax', fx(app.Vmax), 'µM/s'], ['見かけの Km', fx(app.Km), 'mM'], ['縦軸の切片 1/Vmax', fx(1 / app.Vmax), 's/µM'], ['横軸の切片 −1/Km', fx(-1 / app.Km), 'mM⁻¹']],
      plot: { x: { label: '1/[S]（mM⁻¹）', min: -Math.max(1 / P.Km, 1 / app.Km) * 1.3, max: 4 }, y: { label: '1/v₀（s/µM）', min: 0, max: Math.max(0.4, (app.Km / app.Vmax) * 4 + 1 / app.Vmax) * 1.1 },
        series: [{ pts: line(P.Vmax, P.Km), label: '阻害剤なし' }, ...(P.I > 0 ? [{ pts: line(app.Vmax, app.Km), label: '阻害剤あり', dash: true }] : [])] },
    };
  },
  'henderson-hasselbalch'(P) {
    const xs = range(0, 14);
    const f = M.fracBase(P.pH, P.pKa);
    return {
      out: [['[A⁻]/[HA]', fx(10 ** (P.pH - P.pKa)), ''], ['電離している割合 [A⁻]/全体', fx(f * 100, 3), '%'], ['緩衝能が大きい範囲', `${fx(P.pKa - 1)} 〜 ${fx(P.pKa + 1)}`, 'pH']],
      plot: { x: { label: 'pH', min: 0, max: 14 }, y: { label: '電離型 A⁻ の割合', min: 0, max: 1 }, series: [{ pts: xs.map(x => [x, M.fracBase(x, P.pKa)]) }], vlines: [P.pKa], marks: [{ x: P.pH, y: f, text: `pH ${P.pH}` }] },
    };
  },
  nernst(P) {
    const z = P.z || 1, E = M.nernst(P.out, P.in, z, P.T);
    const xs = range(-2, 2.3, 100).map(l => 10 ** l);
    return {
      out: [['平衡電位', fx(E, 3), 'mV'], ['RT/F', fx(1000 * M.R * (P.T + 273.15) / M.F, 4), 'mV'], ['10 倍の濃度比あたり', fx(1000 * M.R * (P.T + 273.15) / (z * M.F) * Math.LN10, 3), 'mV']],
      plot: { x: { label: '[X]外 / [X]内', min: 0.01, max: 200, log: true }, y: { label: 'E（mV）', min: -200, max: 200 }, series: [{ pts: xs.map(r => [r, M.nernst(r, 1, z, P.T)]) }], hlines: [0], marks: [{ x: P.out / P.in, y: E, text: `${fx(E)} mV` }] },
    };
  },
  ghk(P) {
    const ions = { K: [P.Ko, 140], Na: [P.Nao, 12], Cl: [110, 10] };
    const V = M.ghk(ions, { PK: 1, PNa: P.PNa, PCl: P.PCl });
    const xs = range(-3, 1.3, 120).map(l => 10 ** l);
    return {
      out: [['膜電位 V_m', fx(V, 3), 'mV'], ['E_K', fx(M.nernst(P.Ko, 140), 3), 'mV'], ['E_Na', fx(M.nernst(P.Nao, 12), 3), 'mV'], ['E_Cl', fx(M.nernst(110, 10, -1), 3), 'mV']],
      plot: { x: { label: 'P_Na / P_K', min: 0.001, max: 20, log: true }, y: { label: 'V_m（mV）', min: -110, max: 70 },
        series: [{ pts: xs.map(r => [r, M.ghk(ions, { PK: 1, PNa: r, PCl: P.PCl })]) }], hlines: [M.nernst(P.Ko, 140), M.nernst(P.Nao, 12)], marks: [{ x: Math.max(0.001, P.PNa), y: V, text: '現在' }] },
    };
  },
  'hodgkin-huxley'(P) {
    const r = M.hhSim((t) => (t >= 1 && t < 1 + P.dur ? P.amp : 0), { tmax: 30, gNa: 120 * P.gNa, gK: 36 * P.gK, every: 5 });
    let spikes = 0; for (let i = 1; i < r.V.length; i++) if (r.V[i - 1] < 0 && r.V[i] >= 0) spikes++;
    return {
      out: [['活動電位の数（30 ms）', String(spikes), '回'], ['最大の膜電位', fx(Math.max(...r.V), 3), 'mV'], ['最小の膜電位', fx(Math.min(...r.V), 3), 'mV']],
      plot: { x: { label: '時間（ms）', min: 0, max: 30 }, y: { label: '膜電位（mV）', min: -90, max: 60 }, series: [{ pts: r.t.map((t, i) => [t, r.V[i]]), label: 'V' }], hlines: [0, -65], vlines: [1, 1 + P.dur] },
    };
  },
  'hardy-weinberg'(P) {
    const h = M.hardyWeinberg(P.p), xs = range(0, 1);
    return {
      out: [['AA（p²）', fx(h.AA), ''], ['Aa（2pq）', fx(h.Aa), ''], ['aa（q²）', fx(h.aa), ''], ['ヘテロ接合の最大', '0.5（p = 0.5）', '']],
      plot: { x: { label: 'p（A の頻度）', min: 0, max: 1 }, y: { label: '遺伝子型の頻度', min: 0, max: 1 },
        series: [{ pts: xs.map(p => [p, p * p]), label: 'AA' }, { pts: xs.map(p => [p, 2 * p * (1 - p)]), label: 'Aa' }, { pts: xs.map(p => [p, (1 - p) ** 2]), label: 'aa' }], vlines: [P.p] },
    };
  },
  'linkage-map'(P) {
    const xs = range(0, 0.499, 100);
    return {
      out: [['ホールデンの地図距離', fx(100 * M.haldane(P.r), 3), 'cM'], ['コサンビの地図距離', fx(100 * M.kosambi(P.r), 3), 'cM'], ['単純な換算（r × 100）', fx(100 * P.r, 3), 'cM']],
      plot: { x: { label: '組換え価 r', min: 0, max: 0.5 }, y: { label: '地図距離（cM）', min: 0, max: 200 },
        series: [{ pts: xs.map(r => [r, 100 * M.haldane(r)]), label: 'ホールデン' }, { pts: xs.map(r => [r, 100 * M.kosambi(r)]), label: 'コサンビ' }, { pts: xs.map(r => [r, 100 * r]), label: 'd = r', dash: true }], vlines: [P.r] },
    };
  },
  exponential(P) {
    const xs = range(0, 10);
    return {
      out: [['倍加時間（r > 0）・半減期（r < 0）', P.r ? fx(Math.LN2 / Math.abs(P.r), 3) : '∞', '時間'], ['10 時間後の N', fx(M.expGrowth(10, P.N0, P.r)), '個体']],
      plot: { x: { label: '時間', min: 0, max: 10 }, y: { label: 'N（対数目盛）', min: 0.1, max: 1e7, log: true }, series: [{ pts: xs.map(t => [t, M.expGrowth(t, P.N0, P.r)]) }] },
    };
  },
  logistic(P) {
    const tmax = Math.max(20, 3 * Math.log(Math.max(2, P.K / P.N0)) / P.r), xs = range(0, tmax);
    return {
      out: [['K/2 に達する時刻', P.N0 < P.K / 2 ? fx(Math.log((P.K - P.N0) / P.N0) / P.r, 3) : '—', '日'], ['最大の増加速度 rK/4', fx(P.r * P.K / 4, 3), '個体/日']],
      plot: { x: { label: '時間（日）', min: 0, max: tmax }, y: { label: 'N', min: 0, max: 2100 },
        series: [{ pts: xs.map(t => [t, M.logistic(t, P.N0, P.r, P.K)]), label: 'ロジスティック' }, { pts: xs.map(t => [t, M.expGrowth(t, P.N0, P.r)]), label: '指数増殖', dash: true }], hlines: [P.K, P.K / 2] },
    };
  },
  'lotka-volterra'(P) {
    const r = M.lotkaVolterra({ ...P, tmax: 40, every: 10 });
    const ymax = Math.max(...r.N, ...r.P) * 1.1;
    return {
      out: [['平衡点 N* = d/c', fx(P.d / P.c, 3), '個体'], ['平衡点 P* = a/b', fx(P.a / P.b, 3), '個体'], ['保存量 V の変化（数値誤差）', fx(Math.abs(M.lvInvariant(r.N.at(-1), r.P.at(-1), P) - M.lvInvariant(P.N0, P.P0, P)), 2), '']],
      plot: { x: { label: '時間', min: 0, max: 40 }, y: { label: '個体数', min: 0, max: ymax }, series: [{ pts: r.t.map((t, i) => [t, r.N[i]]), label: '被食者 N' }, { pts: r.t.map((t, i) => [t, r.P[i]]), label: '捕食者 P' }] },
      plot2: { id: 'ph', x: { label: '被食者 N', min: 0, max: Math.max(...r.N) * 1.1 }, y: { label: '捕食者 P', min: 0, max: Math.max(...r.P) * 1.1 }, series: [{ pts: r.N.map((n, i) => [n, r.P[i]]) }], marks: [{ x: P.d / P.c, y: P.a / P.b, text: '平衡点' }] },
    };
  },
  'morphogen-gradient'(P) {
    const lam = Math.sqrt(P.D / P.k), xmax = Math.max(20, Math.min(400, 5 * lam));
    const xs = range(0, xmax), xth = P.C0 > P.th ? lam * Math.log(P.C0 / P.th) : null;
    return {
      out: [['勾配の長さ λ = √(D/k)', fx(lam), 'μm'], ['閾値 θ を越える範囲', xth === null ? '0（源でも閾値以下）' : fx(xth), 'μm'],
        ['C₀ を 2 倍にしたときのずれ λln2', fx(lam * Math.LN2), 'μm'], ['源で合成が止まってから消えるまで 1/k', fx(1 / P.k), 's']],
      plot: { x: { label: '源からの距離 x（μm）', min: 0, max: xmax }, y: { label: '濃度 C', min: 0, max: P.C0 * 1.05 },
        series: [{ pts: xs.map(x => [x, P.C0 * Math.exp(-x / lam)]), label: 'C(x)' }, { pts: xs.map(x => [x, 2 * P.C0 * Math.exp(-x / lam)]), label: 'C₀ が 2 倍', dash: true }],
        hlines: [P.th], vlines: xth !== null && xth <= xmax ? [xth] : [] },
    };
  },
  hamilton(P) {
    const xs = range(0, 10), ok = P.r * P.B - P.C;
    return {
      out: [['rB（血縁者を通じた得）', fx(P.r * P.B), '子'], ['rB − C（包括適応度の変化）', fx(ok), '子'],
        ['広がるか', ok > 0 ? '広がる（rB > C）' : '広がらない', ''], ['割に合う B/C の下限 1/r', P.r > 0 ? fx(1 / P.r) : '∞', '倍']],
      plot: { x: { label: '受け手の得 B（子の数）', min: 0, max: 10 }, y: { label: '行い手の損 C（子の数）', min: 0, max: 2 },
        series: [{ pts: xs.map(b => [b, P.r * b]), label: '境界 C = rB' }],
        marks: [{ x: P.B, y: P.C, text: ok > 0 ? '広がる' : '広がらない' }] },
    };
  },
  kleiber(P) {
    const B = P.a * Math.pow(P.M, P.b), xs = range(-2, 4, 120).map(e10 => Math.pow(10, e10));
    return {
      out: [['代謝速度 B', fx(B), 'W'], ['体重あたり B/M', fx(B / P.M), 'W/kg'],
        ['体重が 2 倍のとき B は', fx(Math.pow(2, P.b)), '倍'], ['体重が 2 倍のとき B/M は', fx(Math.pow(2, P.b - 1)), '倍']],
      plot: { x: { label: '体重 M（kg、対数）', min: 0.01, max: 1e4, log: true }, y: { label: '代謝速度 B（W、対数）', min: 0.01, max: 1e5, log: true },
        series: [{ pts: xs.map(m => [m, P.a * Math.pow(m, P.b)]), label: `b = ${P.b}` }, { pts: xs.map(m => [m, P.a * m]), label: 'b = 1', dash: true }],
        vlines: [P.M] },
    };
  },
  'weber-fechner'(P) {
    const xs = range(1, 1000, 200);
    return {
      out: [['気づける最小の差 ΔI = kI', fx(P.k * P.I), '刺激の単位'], ['I が 10 倍のときの ΔI', fx(P.k * P.I * 10), '刺激の単位'],
        ['感じる大きさ S = c ln(I/I₀)', fx(P.c * Math.log(P.I)), ''], ['I を 2 倍にしたときの S の増分 c ln2', fx(P.c * Math.LN2), '']],
      plot: { x: { label: '刺激の強さ I（対数）', min: 1, max: 1000, log: true }, y: { label: '感じる大きさ S', min: 0, max: P.c * Math.log(1000) * 1.05 },
        series: [{ pts: xs.map(i => [i, P.c * Math.log(i)]), label: 'S = c ln(I/I₀)' }], vlines: [P.I] },
    };
  },
  breeders(P) {
    const R = P.h2 * P.S, gs = range(0, 10, 10);
    return {
      out: [['選抜反応 R = h²S', fx(R), '形質の単位'], ['次世代の平均', fx(P.mu + R), '形質の単位'],
        ['10 世代後（h² が変わらなければ）', fx(P.mu + 10 * R), '形質の単位'], ['選んだ親の平均', fx(P.mu + P.S), '形質の単位']],
      plot: { x: { label: '世代', min: 0, max: 10 }, y: { label: '集団の平均', min: P.mu - 5, max: P.mu + Math.max(10, 10 * P.S) * 1.05 },
        series: [{ pts: gs.map(g => [g, P.mu + g * R]), label: `h² = ${P.h2}` }, { pts: gs.map(g => [g, P.mu + g * P.S]), label: 'h² = 1 なら', dash: true }],
        hlines: [P.mu] },
    };
  },
  diffusion(P) {
    const t = P.x * P.x / (2 * P.D), xs = range(-1, 3, 120).map(e10 => Math.pow(10, e10));
    const Dse = 1.380649e-23 * 310 / (6 * Math.PI * 1e-3 * P.r * 1e-9) * 1e12;
    return {
      out: [['x まで広がる時間 t = x²/2D', fx(t), 's'], ['10 倍の距離では', fx(100 * t), 's'],
        ['半径 r の球の D（37 °C・水）', fx(Dse), 'μm²/s'], ['1 s で広がる距離 √(2D)', fx(Math.sqrt(2 * P.D)), 'μm']],
      plot: { x: { label: '距離 x（μm、対数）', min: 0.1, max: 1000, log: true }, y: { label: '時間 t（s、対数）', min: 1e-5, max: 1e5, log: true },
        series: [{ pts: xs.map(x => [x, x * x / (2 * P.D)]), label: `D = ${P.D} μm²/s` }], vlines: [P.x], hlines: [t] },
    };
  },
  'water-potential'(P) {
    const RT = 2.479, Ps = -P.C / 1000 * RT, Pg = 0.0098 * P.h, Pw = Ps + P.Pp + Pg, xs = range(0, 500, 100);
    return {
      out: [['溶質ポテンシャル Ψs', fx(Ps), 'MPa'], ['重力の項 Ψg', fx(Pg), 'MPa'], ['水ポテンシャル Ψw', fx(Pw), 'MPa'],
        ['純水（Ψw = 0）との間で水は', Pw < 0 ? 'この細胞・溶液へ入る' : Pw > 0 ? '出ていく' : '動かない', '']],
      plot: { x: { label: '溶質濃度（mM）', min: 0, max: 500 }, y: { label: 'Ψ（MPa）', min: -1.5, max: 1.1 },
        series: [{ pts: xs.map(c => [c, -c / 1000 * RT + P.Pp + Pg]), label: 'Ψw' }, { pts: xs.map(c => [c, -c / 1000 * RT]), label: 'Ψs', dash: true }],
        hlines: [0], vlines: [P.C] },
    };
  },
  'hill-oxygen'(P) {
    const Y = (p, P50 = P.P50, n = P.n) => Math.pow(p, n) / (Math.pow(P50, n) + Math.pow(p, n));
    const xs = range(0, 110, 160), Ymb = (p) => p / (2.6 + p);
    const lung = Y(100), tis = Y(P.pt);
    return {
      out: [['肺（100 mmHg）での飽和度', fx(lung * 100), '%'], [`組織（${P.pt} mmHg）での飽和度`, fx(tis * 100), '%'],
        ['この間に渡す割合', fx((lung - tis) * 100), '%'], ['ミオグロビン（n = 1）の同じ分圧での飽和度', fx(Ymb(P.pt) * 100), '%']],
      plot: { x: { label: '酸素分圧 p（mmHg）', min: 0, max: 110 }, y: { label: '飽和度 Y', min: 0, max: 1.02 },
        series: [{ pts: xs.map(p => [p, Y(p)]), label: 'ヘモグロビン' },
          { pts: xs.map(p => [p, Y(p, P.P50 + 6)]), label: 'P₅₀ ＋ 6（右へ）', dash: true },
          { pts: xs.map(p => [p, Ymb(p)]), label: 'ミオグロビン', dash: true }],
        hlines: [0.5], vlines: [P.pt, 100] },
    };
  },
  'renal-clearance'(P) {
    const filt = (p) => P.GFR * p / 100, reab = (p) => Math.min(P.Tm, filt(p)), exc = (p) => filt(p) - reab(p);
    const xs = range(0, 600, 120), thr = P.Tm / P.GFR * 100;
    return {
      out: [['濾過量 GFR × P', fx(filt(P.P)), 'mg/分'], ['再吸収量', fx(reab(P.P)), 'mg/分'], ['尿へ出る量', fx(exc(P.P)), 'mg/分'],
        ['尿に出はじめる血漿濃度 Tm/GFR', fx(thr), 'mg/dL'], ['グルコースのクリアランス', P.P > 0 ? fx(exc(P.P) / P.P * 100) : '0', 'mL/分']],
      plot: { x: { label: '血漿グルコース（mg/dL）', min: 0, max: 600 }, y: { label: 'mg/分', min: 0, max: Math.max(200, P.GFR * 6) },
        series: [{ pts: xs.map(p => [p, filt(p)]), label: '濾過' }, { pts: xs.map(p => [p, reab(p)]), label: '再吸収' }, { pts: xs.map(p => [p, exc(p)]), label: '尿へ', dash: true }],
        hlines: [P.Tm], vlines: [thr, P.P] },
    };
  },
  sir(P) {
    const g = 1 / P.D, b = P.R0 * g, v = P.vac / 100, dt = 0.25, N = 1600;
    let S = 1 - v - 1e-4, I = 1e-4, R = v, pk = 0, pkT = 0;
    const sS = [[0, S]], sI = [[0, I]], sR = [[0, R]];
    for (let k = 1; k <= N; k++) {
      const dS = -b * S * I, dI = b * S * I - g * I;
      S += dS * dt; I += dI * dt; R += g * I * dt;
      if (S < 0) S = 0;
      if (I < 0) I = 0;
      const t = k * dt;
      if (I > pk) { pk = I; pkT = t; }
      if (k % 8 === 0) { sS.push([t, S]); sI.push([t, I]); sR.push([t, R]); }
    }
    const thr = P.R0 > 1 ? 1 - 1 / P.R0 : 0;
    return {
      out: [['実効再生産数（はじめ）', fx(P.R0 * (1 - v), 2), '人'],
        ['集団免疫の閾値 1 − 1/R₀', P.R0 > 1 ? fx(thr * 100) : '—', '%'],
        ['ピークの感染者割合', fx(pk * 100), '%'], ['ピークまで', fx(pkT), '日'],
        ['最終的にかかる割合', fx(Math.max(0, R - v) * 100), '%']],
      plot: { x: { label: '日', min: 0, max: N * dt }, y: { label: '割合', min: 0, max: 1.02 },
        series: [{ pts: sS, label: 'S 未感染' }, { pts: sI, label: 'I 感染中' }, { pts: sR, label: 'R 終えた', dash: true }],
        hlines: [thr], vlines: [pkT] },
    };
  },
  'selection-drift'(P) {
    const G = 300, det = [[0, P.p0]], runs = [[], [], []];
    let p = P.p0;
    for (let g = 1; g <= G; g++) { p += P.s * p * (1 - p); p = Math.min(1, Math.max(0, p)); det.push([g, p]); }
    let seed = Math.round(P.Ne * 7919 + P.s * 100003 + P.p0 * 104729) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let r = 0; r < 3; r++) {
      let q = P.p0;
      runs[r].push([0, q]);
      for (let g = 1; g <= G; g++) {
        if (q > 0 && q < 1) {
          const z = (rnd() + rnd() + rnd() + rnd() + rnd() + rnd() - 3) * 1.4142;
          q += P.s * q * (1 - q) + z * Math.sqrt(q * (1 - q) / (2 * P.Ne));
          q = Math.min(1, Math.max(0, q));
          if (q < 1 / (2 * P.Ne)) q = 0;
          if (q > 1 - 1 / (2 * P.Ne)) q = 1;
        }
        runs[r].push([g, q]);
      }
    }
    const a = 4 * P.Ne * P.s;
    const fix = Math.abs(a) < 1e-6 ? P.p0 : (1 - Math.exp(-a * P.p0)) / (1 - Math.exp(-a));
    const pnew = 1 / (2 * P.Ne), an = Math.abs(a) < 1e-6 ? pnew : (1 - Math.exp(-a * pnew)) / (1 - Math.exp(-a));
    return {
      out: [['選択と浮動の比 2N\u2091|s|', fx(2 * P.Ne * Math.abs(P.s), 2), '—'],
        ['中立とみなせる |s| の目安 1/(2N\u2091)', fx(100 / (2 * P.Ne), 3), '%'],
        ['この頻度から固定する確率', fx(fix * 100), '%'],
        ['新しく生じた 1 個が固定する確率', fx(an * 100, 2), '%'],
        ['選択だけなら 300 世代後', fx(det[G][1], 3), '—']],
      plot: { x: { label: '世代', min: 0, max: G }, y: { label: '頻度 p', min: 0, max: 1.02 },
        series: [{ pts: det, label: '選択だけ（浮動なし）' }, { pts: runs[0], label: '浮動つき 1', dash: true },
          { pts: runs[1], label: '浮動つき 2', dash: true }, { pts: runs[2], label: '浮動つき 3', dash: true }],
        hlines: [], vlines: [] },
    };
  },
  ld(P) {
    const pa = 1 - P.pA, pb = 1 - P.pB, Dmax = Math.min(P.pA * pb, pa * P.pB);
    const dec = (c, t) => Dmax * Math.pow(1 - c, t);
    const Dt = dec(P.c, P.t), r2 = (Dt * Dt) / (P.pA * pa * P.pB * pb);
    const xs = range(0, 400, 120), half = Math.log(0.5) / Math.log(1 - P.c);
    return {
      out: [['はじめの D（D′ = 1 とした）', fx(Dmax, 3), '—'], [`${P.t} 世代後の D`, fx(Dt, 3), '—'],
        ['残っている割合 D/D₀', fx(Math.pow(1 - P.c, P.t) * 100), '%'], ['そのときの r²', fx(r2, 3), '—'],
        ['半分になる世代', fx(half), '世代'], ['25 年を 1 世代とすると', fx(half * 25), '年']],
      plot: { x: { label: '世代', min: 0, max: 400 }, y: { label: '残っている偏り D/D₀', min: 0, max: 1.02 },
        series: [{ pts: xs.map(x => [x, Math.pow(1 - P.c, x)]), label: `選んだ c = ${fx(P.c, 3)}` },
          { pts: xs.map(x => [x, Math.pow(0.998, x)]), label: 'c = 0.002（近い）', dash: true },
          { pts: xs.map(x => [x, Math.pow(0.95, x)]), label: 'c = 0.05（遠い）', dash: true }],
        hlines: [0.5], vlines: [P.t] },
    };
  },
  'life-table'(P) {
    const X = 40, l = [1], m = [];
    for (let x = 0; x <= X; x++) {
      if (x > 0) l[x] = l[x - 1] * (x <= P.a ? P.sj : P.sa);
      m[x] = x >= P.a ? P.m : 0;
    }
    let R0 = 0, S = 0;
    for (let x = 0; x <= X; x++) { R0 += l[x] * m[x]; S += x * l[x] * m[x]; }
    const T = R0 > 0 ? S / R0 : 0, r = R0 > 0 && T > 0 ? Math.log(R0) / T : 0;
    const ax = range(0, X, X + 1);
    return {
      out: [['一生に残す娘の数 R₀', fx(R0, 2), '—'], ['世代時間 T', fx(T, 1), '年'],
        ['増える速さ r ≒ ln R₀ / T', fx(r, 3), '1/年'], ['1 年あたり λ = eʳ', fx(Math.exp(r), 3), '—'],
        [`成熟（${P.a} 歳）まで生き残る割合`, fx(l[P.a] * 100, 2), '%']],
      plot: { x: { label: '年齢（年）', min: 0, max: X }, y: { label: '生き残る割合 lₓ（対数）', min: 1e-4, max: 1, log: true },
        series: [{ pts: ax.filter(x => l[Math.round(x)] >= 1e-4).map(x => [x, l[Math.round(x)]]), label: 'lₓ 生存曲線' }], vlines: [P.a] },
      plot2: { x: { label: '年齢（年）', min: 0, max: X }, y: { label: 'lₓmₓ（その年齢の寄与）', min: 0, max: Math.max(0.01, ...ax.map(x => l[Math.round(x)] * m[Math.round(x)])) * 1.15 },
        series: [{ pts: ax.map(x => [x, l[Math.round(x)] * m[Math.round(x)]]), label: 'lₓmₓ' }], vlines: [T] },
    };
  },
};
export const LAW_CALC = CALC;

export function render(view, key) {
  const L = learnData();
  const law = L.laws.find(x => x.id === key);
  if (!law || !CALC[law.id]) return list(view);
  const P = Object.fromEntries(law.params.map(p => [p.k, p.v]));
  const anims = (law.anims || []).map(id => L.anims.find(a => a.id === id)).filter(Boolean);
  const users = L.anims.filter(a => (a.laws || []).includes(law.id) && !anims.includes(a));
  view.innerHTML = `<div class="fade-in">${head(law.title, '学ぶ · 数理・法則', '', '#learn=law', '法則の一覧')}
    <div class="panel law-eq">$$${law.tex}$$</div>
    <h2>変数と単位</h2><table class="lr-table law-vars"><thead><tr><th>記号</th><th>意味</th><th>単位</th></tr></thead><tbody>${law.vars.map(v => `<tr><td>$${v.sym}$</td><td style="text-align:left">${e(v.name)}</td><td>${e(v.unit)}</td></tr>`).join('')}</tbody></table>
    <h2>値を動かす</h2><div class="lr-grid2"><div class="lr-card" id="lsl">${law.params.map(p => `<label class="lr-slider"><span>${e(p.label)}</span><input type="range" data-p="${p.k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${p.v}" aria-label="${e(p.label.replace(/\$/g, ''))}"><output data-o="${p.k}">${p.v}</output></label>`).join('')}
      <table class="lr-table" id="lout"></table></div><div><div class="lr-plot" id="lplot"></div><div class="lr-plot" id="lplot2"></div></div></div>
    <h2>導出</h2><ol class="law-der" id="lder">${law.derivation.map((d, i) => `<li class="${i ? 'hid' : ''}"><div>$$${d.tex}$$</div><p class="small">${e(d.text)}</p></li>`).join('')}</ol>
    ${law.derivation.length > 1 ? '<button class="btn small" id="lnext">次の段を見る</button> <button class="btn small ghost" id="lall">すべて見る</button>' : ''}
    <h2>適用条件</h2><ul class="law-cond">${law.conditions.map(c => `<li>${e(c)}</li>`).join('')}</ul>
    <h2>計算例</h2><div class="panel"><p>${e(law.example.q)}</p><details><summary>答え</summary><p>${e(law.example.a)}</p></details></div>
    ${[...anims, ...users].length ? `<h2>関係するアニメーション</h2><div class="lr-chips">${[...anims, ...users].map(a => `<a class="lr-chip" href="#learn=anim/${e(a.id)}">${e(a.title)}</a>`).join('')}</div>` : ''}
    ${footer(law, { label: 'この式を使う問題を解く' })}
  </div>`;
  bindProblems(view);
  const draw = () => {
    const r = CALC[law.id](P);
    $('#lout', view).innerHTML = r.out.map(([k, v, u]) => `<tr><th>${e(k)}</th><td>${e(v)} ${e(u)}</td></tr>`).join('');
    $('#lplot', view).innerHTML = plot({ id: 'l1', ...r.plot, alt: `${law.title}のグラフ` });
    $('#lplot2', view).innerHTML = r.plot2 ? plot({ ...r.plot2, alt: '相平面' }) : '';
  };
  $$('[data-p]', view).forEach(inp => inp.addEventListener('input', () => { P[inp.dataset.p] = +inp.value; $(`[data-o="${inp.dataset.p}"]`, view).textContent = inp.value; draw(); }));
  draw();
  let shown = 1;
  const der = $$('#lder li', view);
  $('#lnext', view)?.addEventListener('click', () => { if (shown < der.length) der[shown++].classList.remove('hid'); if (shown >= der.length) { $('#lnext', view).disabled = true; record(`laws/${law.id}/derive`, 1); } });
  $('#lall', view)?.addEventListener('click', () => { der.forEach(li => li.classList.remove('hid')); shown = der.length; $('#lnext', view).disabled = true; });
}
function list(view) {
  const L = learnData();
  const groups = new Map();
  for (const l of L.laws) { const s = (C.fieldByKey(L.cById[l.concepts[0]].fields[0]) || {}).subject || 'その他'; if (!groups.has(s)) groups.set(s, []); groups.get(s).push(l); }
  view.innerHTML = `<div class="fade-in">${head('法則・原理', '学ぶ · 数理・法則', '式の意味・単位・導出・適用条件を確かめ、値を動かしてグラフの変化を見ます。')}
    ${[...groups].map(([s, ls]) => `<h2>${e(s)}</h2><div class="lr-mats">${ls.map(l => `<a class="lr-mat" href="#learn=law/${e(l.id)}"><b>${e(l.title)}</b><span class="small law-mini">$${l.tex.split('\\;\\Rightarrow')[0].split(',\\quad')[0]}$</span></a>`).join('')}</div>`).join('')}
    <p class="small muted">自由に式を描くには <a href="#graph">グラフ</a>、計算の反復には <a href="#drill">計算トレーニング</a>。</p>
  </div>`;
}
