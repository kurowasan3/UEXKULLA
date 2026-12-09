// 計算トレーニング：テンプレートから問題をその場で作り、入力した答えを自動採点する
import { parse, toTeX } from './parser.js';
import { parseSpec, checkField } from './answer.js';

export const FILE_VERSION = '0.34.0';

// ---------------------------------------------------------------- 乱数・分数
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const nz = (a, b) => { let v; do v = ri(a, b); while (v === 0); return v; };
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
function frac(n, d) { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; }
const fplain = (f) => f.d === 1 ? `${f.n}` : `${f.n}/${f.d}`;
const ftex = (f) => f.d === 1 ? `${f.n}` : `${f.n < 0 ? '-' : ''}\\dfrac{${Math.abs(f.n)}}{${f.d}}`;
const tex = (plain) => { try { return toTeX(parse(plain)); } catch { return plain; } };

// 係数つきの項（TeX）：c=1 は省略、-1 は - だけ
function term(c, body, first = false) {
  if (c === 0) return '';
  const sign = c < 0 ? '-' : first ? '' : '+';
  const a = Math.abs(c);
  return `${sign}${a === 1 && body ? '' : a}${body}`;
}
function poly(cs, v = 'x') { // 係数（高次から）→ TeX
  const n = cs.length - 1;
  let out = '', first = true;
  cs.forEach((c, i) => {
    const p = n - i;
    const body = p === 0 ? '' : p === 1 ? v : `${v}^{${p}}`;
    const t = term(c, body, first);
    if (t) { out += t; first = false; }
  });
  return out || '0';
}
const lin = (a, b, v = 'x') => poly([a, b], v); // ax+b
const pplain = (cs, v = 'x') => { const n = cs.length - 1; return cs.map((c, i) => `(${c})*${v}^${n - i}`).join('+'); };

// ---------------------------------------------------------------- 問題テンプレート
// 各関数は { q: 問題の TeX, ask: 問い方, ans: 採点用の答え（入力書式）, a: 答えの TeX, form?: 'factor'|'expand' }
const D = '\\dfrac{d}{dx}';
const GEN = {
  diff: [
    () => { const n = ri(1, 3), a = nz(-3, 3);
      return { q: `y=x^{${n}}e^{${a === 1 ? '' : a === -1 ? '-' : a}x}`.replace('x^{1}', 'x'), ask: '$y\'$ を求めよ',
        ans: `x^(${n - 1})*e^((${a})x)*(${n}+(${a})x)`, a: `${n === 1 ? '' : n === 2 ? 'x' : `x^{${n - 1}}`}e^{${a === 1 ? '' : a === -1 ? '-' : a}x}(${lin(a, n)})` }; },
    () => { const a = ri(1, 4), b = ri(1, 4);
      return { q: `y=\\sin ${a === 1 ? '' : a}x\\cos ${b === 1 ? '' : b}x`, ask: '$y\'$ を求めよ',
        ans: `(${a})cos((${a})x)cos((${b})x)-(${b})sin((${a})x)sin((${b})x)`,
        a: `${a === 1 ? '' : a}\\cos ${a === 1 ? '' : a}x\\cos ${b === 1 ? '' : b}x-${b === 1 ? '' : b}\\sin ${a === 1 ? '' : a}x\\sin ${b === 1 ? '' : b}x` }; },
    () => { const a = ri(1, 6);
      return { q: `y=\\log(x^2+${a})`, ask: '$y\'$ を求めよ', ans: `2x/(x^2+${a})`, a: `\\dfrac{2x}{x^2+${a}}` }; },
    () => { let a, b, c, d; do { a = nz(-4, 4); b = ri(-5, 5); c = ri(1, 4); d = nz(-5, 5); } while (a * d - b * c === 0);
      return { q: `y=\\dfrac{${lin(a, b)}}{${lin(c, d)}}`, ask: '$y\'$ を求めよ', ans: `(${a * d - b * c})/((${c})x+(${d}))^2`, a: `\\dfrac{${a * d - b * c}}{(${lin(c, d)})^2}` }; },
    () => { const a = ri(1, 4), b = ri(1, 6);
      return { q: `y=\\sqrt{${a === 1 ? '' : a}x^2+${b}}`, ask: '$y\'$ を求めよ', ans: `(${a})x/sqrt((${a})x^2+${b})`, a: `\\dfrac{${a === 1 ? '' : a}x}{\\sqrt{${a === 1 ? '' : a}x^2+${b}}}` }; },
    () => { const a = nz(-3, 3), b = ri(1, 4);
      const ea = a === 1 ? '' : a === -1 ? '-' : a, bb = b === 1 ? '' : b;
      return { q: `y=e^{${ea}x}\\sin ${bb}x`, ask: '$y\'$ を求めよ', ans: `e^((${a})x)*((${a})sin((${b})x)+(${b})cos((${b})x))`,
        a: `e^{${ea}x}(${term(a, `\\sin ${bb}x`, true)}${term(b, `\\cos ${bb}x`)})` }; },
    () => { const n = ri(1, 3);
      return { q: `y=${n === 1 ? 'x' : `x^{${n}}`}\\log x`, ask: '$y\'$ を求めよ', ans: `x^(${n - 1})*((${n})log(x)+1)`, a: `${n === 1 ? '' : n === 2 ? 'x' : `x^{${n - 1}}`}(${n === 1 ? '' : n}\\log x+1)` }; },
    () => { const a = nz(-4, 5), n = ri(2, 5);
      return { q: `y=(x^2${a > 0 ? '+' : ''}${a})^{${n}}`, ask: '$y\'$ を求めよ', ans: `${2 * n}x(x^2+(${a}))^(${n - 1})`, a: `${2 * n}x(x^2${a > 0 ? '+' : ''}${a})${n - 1 === 1 ? '' : `^{${n - 1}}`}` }; },
    () => { const a = ri(1, 4), aa = a === 1 ? '' : a;
      return { q: `y=\\tan ${aa}x`, ask: '$y\'$ を求めよ', ans: `(${a})/cos((${a})x)^2`, a: `\\dfrac{${a}}{\\cos^2 ${aa}x}` }; },
    () => { const a = ri(1, 6);
      return { q: `y=\\dfrac{1}{x^2+${a}}`, ask: '$y\'$ を求めよ', ans: `-2x/(x^2+${a})^2`, a: `-\\dfrac{2x}{(x^2+${a})^2}` }; },
  ],
  int: [
    () => { const a = nz(-3, 3), b = ri(-4, 4), c = ri(-5, 5); let p = ri(-2, 1), q = ri(p + 1, 3);
      // ∫_p^q (ax^2+bx+c) dx を分数で
      const N = 2 * a * (q ** 3 - p ** 3) + 3 * b * (q ** 2 - p ** 2) + 6 * c * (q - p), f = frac(N, 6);
      return { q: `\\displaystyle\\int_{${p}}^{${q}}(${poly([a, b, c])})\\,dx`, ask: '値を求めよ', ans: fplain(f), a: ftex(f) }; },
    () => { const al = ri(-4, 2), be = ri(al + 1, 5), f = frac(-((be - al) ** 3), 6);
      return { q: `\\displaystyle\\int_{${al}}^{${be}}(${lin(1, -al)})(${lin(1, -be)})\\,dx`, ask: '値を求めよ', ans: fplain(f), a: ftex(f) }; },
    () => { const n = ri(2, 6);
      let num = 1, den = 1; for (let k = n - 1; k >= 1; k -= 2) num *= k; for (let k = n; k >= 1; k -= 2) den *= k;
      const f = frac(num, den), even = n % 2 === 0;
      return { q: `\\displaystyle\\int_0^{\\frac{\\pi}{2}}\\sin^{${n}}x\\,dx`, ask: '値を求めよ', ans: even ? `(${fplain(f)})*π/2` : fplain(f), a: even ? `\\dfrac{${f.n === 1 ? '' : f.n}\\pi}{${2 * f.d}}` : ftex(f) }; },
    () => { const a = pick([1, 2, 3, -1, -2]);
      return { q: `\\displaystyle\\int_0^1 xe^{${a === 1 ? '' : a === -1 ? '-' : a}x}\\,dx`, ask: '値を求めよ', ans: `(e^(${a})*(${a}-1)+1)/(${a})^2`,
        a: a === 1 ? '1' : tex(`(e^(${a})*(${a - 1})+1)/${a * a}`) }; },
    () => { const n = ri(0, 3);
      return { q: `\\displaystyle\\int_1^e ${n === 0 ? '' : n === 1 ? 'x' : `x^{${n}}`}\\log x\\,dx`, ask: '値を求めよ', ans: `(${n}*e^(${n + 1})+1)/${(n + 1) ** 2}`,
        a: n === 0 ? '1' : `\\dfrac{${n === 1 ? '' : n}e^{${n + 1}}+1}{${(n + 1) ** 2}}` }; },
    () => pick([
      { q: '\\displaystyle\\int_0^{\\pi}x\\sin x\\,dx', ask: '値を求めよ', ans: 'π', a: '\\pi' },
      { q: '\\displaystyle\\int_0^{\\frac{\\pi}{2}}x\\cos x\\,dx', ask: '値を求めよ', ans: 'π/2-1', a: '\\dfrac{\\pi}{2}-1' },
      { q: '\\displaystyle\\int_0^{\\frac{\\pi}{4}}\\tan x\\,dx', ask: '値を求めよ', ans: 'log(2)/2', a: '\\dfrac{1}{2}\\log 2' },
      { q: '\\displaystyle\\int_0^{1}\\dfrac{dx}{1+x^2}', ask: '値を求めよ', ans: 'π/4', a: '\\dfrac{\\pi}{4}' },
      { q: '\\displaystyle\\int_0^{\\pi}\\sin^2 x\\,dx', ask: '値を求めよ', ans: 'π/2', a: '\\dfrac{\\pi}{2}' },
      { q: '\\displaystyle\\int_1^{e}\\dfrac{\\log x}{x}\\,dx', ask: '値を求めよ', ans: '1/2', a: '\\dfrac12' },
    ]),
    () => { const a = ri(1, 4);
      return { q: `\\displaystyle\\int_0^{${a}}\\sqrt{${a * a}-x^2}\\,dx`, ask: '値を求めよ', ans: `${a * a}π/4`, a: `\\dfrac{${a * a === 1 ? '' : a * a}\\pi}{4}` }; },
    () => { const a = ri(1, 3), b = ri(-4, 4), n = ri(2, 5);
      return { q: `\\displaystyle\\int(${lin(a, b)})^{${n}}\\,dx`, ask: '不定積分を求めよ（積分定数は C）', ans: `((${a})x+(${b}))^(${n + 1})/(${a * (n + 1)})+C`,
        a: `\\dfrac{(${lin(a, b)})^{${n + 1}}}{${a * (n + 1)}}+C` }; },
    () => { const a = pick([1, 2, 3, -1]);
      const ea = a === 1 ? '' : a === -1 ? '-' : a;
      return { q: `\\displaystyle\\int xe^{${ea}x}\\,dx`, ask: '不定積分を求めよ（積分定数は C）', ans: `e^((${a})x)*(x/(${a})-1/(${a})^2)+C`,
        a: tex(`e^(${a}x)*(x/${a}-1/${a * a})`).replace(/\\cdot\s*/g, '') + '+C' }; },
    () => { const a = ri(1, 6);
      return { q: `\\displaystyle\\int\\dfrac{2x}{x^2+${a}}\\,dx`, ask: '不定積分を求めよ（積分定数は C）', ans: `log(x^2+${a})+C`, a: `\\log(x^2+${a})+C` }; },
  ],
  lim: [
    () => { const a = ri(1, 6), b = ri(1, 6), f = frac(a, b);
      return { q: `\\displaystyle\\lim_{x\\to 0}\\dfrac{\\sin ${a === 1 ? '' : a}x}{${b === 1 ? '' : b}x}`, ask: '極限値を求めよ', ans: fplain(f), a: ftex(f) }; },
    () => { const a = nz(-4, 5);
      return { q: `\\displaystyle\\lim_{x\\to 0}\\dfrac{e^{${a === 1 ? '' : a === -1 ? '-' : a}x}-1}{x}`, ask: '極限値を求めよ', ans: `${a}`, a: `${a}` }; },
    () => { const a = nz(-3, 4);
      return { q: `\\displaystyle\\lim_{n\\to\\infty}\\left(1${a > 0 ? '+' : '-'}\\dfrac{${Math.abs(a)}}{n}\\right)^{n}`, ask: '極限値を求めよ', ans: `e^(${a})`, a: `e^{${a}}` }; },
    () => { const a = nz(-6, 6), f = frac(a, 2);
      return { q: `\\displaystyle\\lim_{n\\to\\infty}\\left(\\sqrt{n^2${a > 0 ? '+' : '-'}${Math.abs(a) === 1 ? '' : Math.abs(a)}n}-n\\right)`, ask: '極限値を求めよ', ans: fplain(f), a: ftex(f) }; },
    () => { const a = ri(1, 5), f = frac(a * a, 2);
      return { q: `\\displaystyle\\lim_{x\\to 0}\\dfrac{1-\\cos ${a === 1 ? '' : a}x}{x^2}`, ask: '極限値を求めよ', ans: fplain(f), a: ftex(f) }; },
    () => { const a = nz(-5, 5), b = ri(-5, 5), c = ri(-5, 5), d = ri(1, 5), e = ri(-5, 5), f = frac(a, d);
      return { q: `\\displaystyle\\lim_{n\\to\\infty}\\dfrac{${poly([a, b, c], 'n')}}{${poly([d, 0, e], 'n')}}`, ask: '極限値を求めよ', ans: fplain(f), a: ftex(f) }; },
    () => { const a = nz(-4, 5);
      return { q: `\\displaystyle\\lim_{x\\to 0}\\dfrac{\\log(1${a > 0 ? '+' : '-'}${Math.abs(a) === 1 ? '' : Math.abs(a)}x)}{x}`, ask: '極限値を求めよ', ans: `${a}`, a: `${a}` }; },
  ],
  poly: [
    () => { let a, b, c, d; do { a = ri(1, 3); b = nz(-6, 6); c = ri(1, 3); d = nz(-6, 6); } while (gcd(a, b) !== 1 || gcd(c, d) !== 1);
      return { q: poly([a * c, a * d + b * c, b * d]), ask: '因数分解せよ', ans: `((${a})x+(${b}))((${c})x+(${d}))`, a: `(${lin(a, b)})(${lin(c, d)})`, form: 'factor' }; },
    () => { const a = ri(1, 4), s = pick([1, -1]);
      return { q: `x^3${s > 0 ? '+' : '-'}${a ** 3}`, ask: '因数分解せよ', ans: `(x+(${s * a}))(x^2-(${s * a})x+${a * a})`, a: `(${lin(1, s * a)})(x^2${s > 0 ? '-' : '+'}${a === 1 ? '' : a}x+${a * a})`, form: 'factor' }; },
    () => { const a = nz(-5, 5), b = nz(-5, 5);
      return { q: `x^2${term(-(a + b), 'xy')}${term(a * b, 'y^2')}`, ask: '因数分解せよ', ans: `(x-(${a})y)(x-(${b})y)`, a: `(x${term(-a, 'y')})(x${term(-b, 'y')})`, form: 'factor' }; },
    () => { const a = nz(-4, 4), b = nz(-4, 4), c = nz(-4, 4);
      const cs = [1, a + b + c, a * b + b * c + c * a, a * b * c];
      return { q: `(${lin(1, a)})(${lin(1, b)})(${lin(1, c)})`, ask: '展開せよ', ans: pplain(cs), a: poly(cs), form: 'expand' }; },
    () => { const a = ri(1, 3), b = nz(-4, 4);
      const cs = [a ** 3, 3 * a * a * b, 3 * a * b * b, b ** 3];
      return { q: `(${lin(a, b)})^3`, ask: '展開せよ', ans: pplain(cs), a: poly(cs), form: 'expand' }; },
  ],
  trig: [
    () => { // 15°刻みの角の三角関数の値
      const SIN = { 0: '0', 15: '(sqrt(6)-sqrt(2))/4', 30: '1/2', 45: 'sqrt(2)/2', 60: 'sqrt(3)/2', 75: '(sqrt(6)+sqrt(2))/4', 90: '1' };
      const TAN = { 0: '0', 15: '2-sqrt(3)', 30: 'sqrt(3)/3', 45: '1', 60: 'sqrt(3)', 75: '2+sqrt(3)' };
      let k, fn; do { k = ri(1, 23); fn = pick(['sin', 'cos', 'tan']); } while (fn === 'tan' && k % 12 === 6 || [0, 6, 12, 18].includes(k) && fn !== 'tan' && Math.random() < 0.7);
      const deg = k * 15, rad = `${frac(k, 12).n === 1 ? '' : frac(k, 12).n}\\pi/${frac(k, 12).d}`.replace('/1', '');
      const red = (d) => { // 第1象限の角と符号
        const q = Math.floor(d / 90) % 4, r = d % 90;
        if (fn === 'tan') { const ref = d % 180 <= 90 ? d % 180 : 180 - d % 180; return { v: TAN[ref], s: d % 180 <= 90 ? 1 : -1 }; }
        const sinRef = (x) => (x % 180 <= 90 ? x % 180 : 180 - x % 180);
        if (fn === 'sin') return { v: SIN[sinRef(d)], s: d % 360 < 180 || d % 360 === 0 ? 1 : -1 };
        const c = (d + 90) % 360; return { v: SIN[sinRef(c)], s: c < 180 || c === 0 ? 1 : -1 };
      };
      const { v, s } = red(deg);
      const ans = s < 0 && v !== '0' ? `-(${v})` : v;
      const radTeX = (() => { const f = frac(k, 12); return `\\dfrac{${f.n === 1 ? '' : f.n}\\pi}{${f.d}}`.replace('\\dfrac{\\pi}{1}', '\\pi'); })();
      return { q: `\\${fn}${radTeX}`, ask: '値を求めよ', ans, a: tex(ans) };
    },
    () => { const [p, q, r] = pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]]);
      const which = pick(['sin', 'cos']);
      const s = frac(p, r), sin2 = frac(2 * p * q, r * r), cos2 = frac(q * q - p * p, r * r);
      return { q: `0<\\theta<\\dfrac{\\pi}{2},\\ \\sin\\theta=${ftex(s)}`, ask: `$\\${which} 2\\theta$ を求めよ`, ans: fplain(which === 'sin' ? sin2 : cos2), a: ftex(which === 'sin' ? sin2 : cos2) }; },
  ],
  explog: [
    () => { const b = pick([2, 3, 5]), k = ri(1, 4), m = pick([3, 5, 6, 7, 10].filter(x => x % b !== 0));
      return { q: `\\log_{${b}}${b ** k * m}-\\log_{${b}}${m}`, ask: '値を求めよ', ans: `${k}`, a: `${k}` }; },
    () => { const c = pick([2, 3]), p = ri(2, 3), q = nz(-4, 5);
      const f = frac(q, p);
      return { q: `\\log_{${c ** p}}${c}^{${q}}`.replace(`^{1}`, ''), ask: '値を求めよ', ans: fplain(f), a: ftex(f) }; },
    () => { const c = pick([2, 3]), p = ri(2, 3), q = nz(-3, 3), f = frac(q, p);
      const base = c ** p, val = q > 0 ? `${c ** q}` : `1/${c ** -q}`;
      return { q: `${base}^{${f.d === 1 ? f.n : `${f.n < 0 ? '-' : ''}\\frac{${Math.abs(f.n)}}{${f.d}}`}}`, ask: '値を求めよ', ans: val, a: tex(val) }; },
    () => { const a = pick([2, 3, 5]), b = pick([3, 5, 7].filter(x => x !== a)), k = ri(2, 4);
      return { q: `\\log_{${a}}${b}\\cdot\\log_{${b}}${a ** k}`, ask: '値を求めよ', ans: `${k}`, a: `${k}` }; },
    () => { const b = pick([2, 3]), k = ri(2, 6), m = nz(-2, 3);
      return { q: `${b}^{x${m > 0 ? '+' : '-'}${Math.abs(m)}}=${b ** k}`, ask: '$x$ を求めよ', ans: `${k - m}`, a: `x=${k - m}` }; },
  ],

  // ---------------- 生物向け（UEXKULLA）：数値は有効数字3桁（≈ は 2% 以内で正解）
  dil: [
    () => { const c1 = pick([0.5, 1, 2, 5, 10]), c2 = pick([0.01, 0.02, 0.05, 0.1, 0.2, 0.25]), v2 = pick([10, 20, 50, 100, 250]);
      const v1 = c2 * v2 / c1;
      return { q: `${c1}\\,\\mathrm{M}\\ \\text{の原液から}\\ ${c2}\\,\\mathrm{M}\\ \\text{の溶液を}\\ ${v2}\\,\\mathrm{mL}`, ask: '原液は何 mL 必要か', ans: `≈${+v1.toPrecision(3)}`, a: `${+v1.toPrecision(3)}\\,\\mathrm{mL}` }; },
    () => { const mw = pick([58.44, 180.2, 342.3, 74.55, 121.1, 40.0]), c = pick([0.1, 0.15, 0.5, 1, 2]), v = pick([100, 250, 500, 1000]);
      const g = mw * c * v / 1000;
      return { q: `\\text{分子量}\\ ${mw}\\ \\text{の試薬で}\\ ${c}\\,\\mathrm{M},\\ ${v}\\,\\mathrm{mL}`, ask: '何 g を量りとるか', ans: `≈${+g.toPrecision(3)}`, a: `${+g.toPrecision(3)}\\,\\mathrm{g}` }; },
    () => { const mw = pick([25000, 50000, 66500, 150000]), mg = pick([0.5, 1, 2, 5]);
      const uM = mg / mw * 1e6;
      return { q: `\\text{分子量}\\ ${mw}\\ \\text{のタンパク質が}\\ ${mg}\\,\\mathrm{mg/mL}`, ask: 'モル濃度は何 µM か', ans: `≈${+uM.toPrecision(3)}`, a: `${+uM.toPrecision(3)}\\,\\mu\\mathrm{M}` }; },
    () => { const n = ri(2, 6), f = pick([2, 5, 10]);
      return { q: `${f}\\ \\text{倍希釈を}\\ ${n}\\ \\text{回くり返す}`, ask: '元の何分の1の濃度になるか（分母を答えよ）', ans: `${f ** n}`, a: `${f ** n}` }; },
  ],
  gen: [
    () => { const n = ri(2, 5);
      return { q: `\\text{独立な}\\ ${n}\\ \\text{座がすべてヘテロ接合の両親どうしの交配}`, ask: 'すべての座で劣性ホモになる子の割合', ans: `1/${4 ** n}`, a: `\\dfrac{1}{${4 ** n}}` }; },
    () => { const n = ri(2, 4);
      return { q: `\\text{独立な}\\ ${n}\\ \\text{座でヘテロ接合の個体（}F_1\\text{）}`, ask: '作られる配偶子の遺伝子型は何種類か', ans: `${2 ** n}`, a: `${2 ** n}` }; },
    () => { const n = ri(2, 4);
      return { q: `F_1\\ (\\text{独立な}\\ ${n}\\ \\text{座でヘテロ})\\ \\text{の自家受精}`, ask: 'F₂ の表現型（完全優性）は何種類か', ans: `${2 ** n}`, a: `${2 ** n}` }; },
    () => { const k = ri(1, 3), n = k + ri(1, 3);
      const c = (() => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; })();
      return { q: `\\text{保因者どうしの夫婦（常染色体劣性）に子が}\\ ${n}\\ \\text{人}`, ask: `ちょうど ${k} 人が発症する確率`, ans: `${c}*3^${n - k}/4^${n}`, a: tex(`${c}*3^${n - k}/4^${n}`) }; },
    () => { const r = pick([5, 10, 12, 20, 25, 30]);
      return { q: `\\text{相引の}\\ AB/ab\\ \\text{を}\\ ab/ab\\ \\text{と検定交雑，組換え価}\\ ${r}\\,\\%`, ask: 'Ab 型の子の割合（%）', ans: `${r / 2}`, a: `${r / 2}\\,\\%` }; },
  ],
  hw: [
    () => { const q2 = pick([0.0001, 0.0004, 0.01, 0.04, 0.09, 0.16, 0.25]);
      const q = Math.sqrt(q2), het = 2 * q * (1 - q);
      return { q: `\\text{劣性ホモの頻度}\\ q^2=${q2}`, ask: 'ヘテロ接合（保因者）の頻度', ans: `≈${+het.toPrecision(3)}`, a: `${+het.toPrecision(3)}` }; },
    () => { const AA = ri(20, 60), Aa = ri(20, 60), aa = ri(5, 40), n = AA + Aa + aa;
      const p_ = (2 * AA + Aa) / (2 * n);
      return { q: `AA:${AA},\\ Aa:${Aa},\\ aa:${aa}\\ \\text{（個体数）}`, ask: '対立遺伝子 A の頻度 p', ans: `≈${+p_.toPrecision(3)}`, a: `${+p_.toPrecision(3)}` }; },
    () => { const q = pick([0.1, 0.2, 0.3, 0.4]);
      return { q: `X\\ \\text{連鎖劣性の対立遺伝子頻度}\\ q=${q}`, ask: '女性での発症頻度は男性の何倍か', ans: `${q}`, a: `${q}` }; },
    () => { const N = pick([10, 25, 50, 100]);
      return { q: `\\text{有効集団サイズ}\\ N_e=${N}\\ (\\text{二倍体})`, ask: '新しい中立突然変異が固定する確率', ans: `1/${2 * N}`, a: `\\dfrac{1}{${2 * N}}` }; },
  ],
  mm: [
    () => { const Km = pick([0.5, 1, 2, 4, 5]), V = pick([10, 20, 50, 100]), S = pick([0.5, 1, 2, 3, 5, 10, 20]);
      const v = V * S / (Km + S);
      return { q: `K_m=${Km}\\,\\mathrm{mM},\\ V_{\\max}=${V},\\ [S]=${S}\\,\\mathrm{mM}`, ask: '初速度 v を求めよ', ans: `≈${+v.toPrecision(3)}`, a: `${+v.toPrecision(3)}` }; },
    () => { const f = pick([0.1, 0.2, 0.25, 0.5, 0.75, 0.8, 0.9]);
      const k = f / (1 - f);
      return { q: `v=${f}\\,V_{\\max}`, ask: '[S] は Kₘ の何倍か', ans: `≈${+k.toPrecision(3)}`, a: `${+k.toPrecision(3)}` }; },
    () => { const Ki = pick([1, 2, 5]), I = pick([1, 2, 5, 10]);
      return { q: `\\text{競合阻害}\\ K_i=${Ki}\\,\\mu\\mathrm{M},\\ [I]=${I}\\,\\mu\\mathrm{M}`, ask: '見かけの Kₘ は何倍になるか', ans: `${1 + I / Ki}`, a: `${1 + I / Ki}` }; },
    () => { const n = pick([1, 2, 3, 4]);   // 結合率 0.1→0.9 にかかる濃度比 = 81^(1/n)
      return { q: `\\text{ヒル係数}\\ n=${n}`, ask: '結合率 10% → 90% に必要な濃度比', ans: `≈${+Math.pow(81, 1 / n).toPrecision(3)}`, a: `${+Math.pow(81, 1 / n).toPrecision(3)}` }; },
  ],
  grow: [
    () => { const td = pick([20, 30, 40, 60]), t = pick([2, 3, 4, 5, 6]);
      return { q: `\\text{倍加時間}\\ ${td}\\ \\text{分，}${t}\\ \\text{時間の対数増殖}`, ask: '細胞数は何倍か（2 の何乗かではなく倍率）', ans: `2^${t * 60 / td}`, a: `2^{${t * 60 / td}}` }; },
    () => { const r = pick([0.1, 0.2, 0.3, 0.5, 0.693]);
      return { q: `\\text{比増殖速度}\\ \\mu=${r}\\,\\mathrm{h^{-1}}`, ask: '倍加時間は何時間か（ln 2 = 0.693）', ans: `≈${+(Math.LN2 / r).toPrecision(3)}`, a: `${+(Math.LN2 / r).toPrecision(3)}\\,\\mathrm{h}` }; },
    () => { const N0 = pick([1e3, 1e4, 1e5]), N = pick([1e7, 1e8, 1e9]), h = pick([3, 4, 5, 6, 8]);
      const td = h * 60 * Math.LN2 / Math.log(N / N0);
      return { q: `${tex(String(N0))}\\to${tex(String(N))}\\ \\text{個に}\\ ${h}\\ \\text{時間}`, ask: '倍加時間は何分か', ans: `≈${+td.toPrecision(3)}`, a: `${+td.toPrecision(3)}\\,\\text{分}` }; },
    () => { const half = pick([2, 5, 8, 12, 30]), t = pick([1, 2, 3, 4]);
      return { q: `\\text{半減期}\\ ${half}\\ \\text{時間の物質の}\\ ${t * half}\\ \\text{時間後}`, ask: '残る割合', ans: `1/${2 ** t}`, a: `\\dfrac{1}{${2 ** t}}` }; },
  ],
  nernst: [
    () => { const [ion, z, co, ci] = pick([['K^+', 1, 5, 140], ['Na^+', 1, 145, 12], ['Cl^-', -1, 110, 10], ['Ca^{2+}', 2, 2, 0.0001], ['K^+', 1, 4, 150]]);
      const E = 61.5 / z * Math.log10(co / ci);
      return { q: `${ion}:\\ [\\text{外}]=${co},\\ [\\text{内}]=${ci}\\,\\mathrm{mM}\\ (37^\\circ\\mathrm{C})`, ask: '平衡電位は何 mV か（61.5/z·log₁₀）', ans: `≈${+E.toPrecision(3)}`, a: `${+E.toPrecision(3)}\\,\\mathrm{mV}` }; },
    () => { const R = pick([50, 100, 200, 500]), I = pick([10, 20, 50, 100]);
      return { q: `\\text{入力抵抗}\\ ${R}\\,\\mathrm{M\\Omega},\\ \\text{注入電流}\\ ${I}\\,\\mathrm{pA}`, ask: '定常の膜電位変化は何 mV か', ans: `${R * I / 1000}`, a: `${R * I / 1000}\\,\\mathrm{mV}` }; },
    () => { const Rm = pick([10, 20, 50]), Cm = 1;
      return { q: `R_m=${Rm}\\,\\mathrm{k\\Omega\\,cm^2},\\ C_m=${Cm}\\,\\mu\\mathrm{F/cm^2}`, ask: '膜の時定数は何 ms か', ans: `${Rm}`, a: `${Rm}\\,\\mathrm{ms}` }; },
  ],
  energy: [
    () => { const K = pick([0.01, 0.1, 1, 10, 100, 1000]);
      const G = -2.58 * Math.log(K);
      return { q: `K'_{\\mathrm{eq}}=${K}\\ (37^\\circ\\mathrm{C},\\ RT=2.58\\,\\mathrm{kJ/mol})`, ask: "ΔG°' は何 kJ/mol か", ans: K === 1 ? '0' : `≈${+G.toPrecision(3)}`, a: `${K === 1 ? 0 : +G.toPrecision(3)}\\,\\mathrm{kJ/mol}` }; },
    () => { const G0 = pick([-30.5, -16.7, 7.5, 23.8, 13.8]), Q = pick([0.001, 0.01, 0.1, 10]);
      const G = G0 + 2.58 * Math.log(Q);
      return { q: `\\Delta G^{\\circ\\prime}=${G0}\\,\\mathrm{kJ/mol},\\ Q=${Q}\\ (RT=2.58\\,\\mathrm{kJ/mol})`, ask: 'ΔG は何 kJ/mol か', ans: `≈${+G.toPrecision(3)}`, a: `${+G.toPrecision(3)}\\,\\mathrm{kJ/mol}` }; },
    () => { const dE = pick([0.14, 0.32, 0.5, 0.82, 1.14]), n = pick([1, 2]);
      const G = -n * 96.5 * dE;
      return { q: `\\Delta E^{\\circ\\prime}=${dE}\\,\\mathrm{V},\\ n=${n}\\ (F=96.5\\,\\mathrm{kJ/(mol\\,V)})`, ask: "ΔG°' は何 kJ/mol か", ans: `≈${+G.toPrecision(3)}`, a: `${+G.toPrecision(3)}\\,\\mathrm{kJ/mol}` }; },
    () => { const pH = pick([0.5, 1, 1.4, 2]);
      return { q: `\\text{膜を隔てた}\\ \\Delta\\mathrm{pH}=${pH}\\ (37^\\circ\\mathrm{C})`, ask: 'プロトン 1 mol の化学的成分 2.303RTΔpH は何 kJ/mol か', ans: `≈${+(5.94 * pH).toPrecision(3)}`, a: `${+(5.94 * pH).toPrecision(3)}\\,\\mathrm{kJ/mol}` }; },
  ],
};
export const TOPICS = [
  { id: 'dil', name: '濃度と希釈', sub: 'モル濃度・調製・段階希釈', icon: 'M' },
  { id: 'gen', name: '遺伝の確率', sub: '交配・配偶子・組換え', icon: 'Aa' },
  { id: 'hw', name: '集団遺伝', sub: 'ハーディー＝ワインベルグ・固定確率', icon: 'p q' },
  { id: 'mm', name: '酵素速度論', sub: 'ミカエリス＝メンテン・阻害・ヒル式', icon: 'Kₘ' },
  { id: 'grow', name: '増殖と減衰', sub: '倍加時間・半減期', icon: '2ⁿ' },
  { id: 'nernst', name: '膜の電気', sub: 'ネルンスト式・入力抵抗・時定数', icon: 'mV' },
  { id: 'energy', name: '生体エネルギー', sub: "ΔG°'・平衡定数・酸化還元電位", icon: 'ΔG' },
  { id: 'diff', name: '微分', sub: '積・商・合成関数', icon: 'd/dx' },
  { id: 'int', name: '積分', sub: '定積分・不定積分', icon: '∫dx' },
  { id: 'mix', name: 'ミックス', sub: 'すべての分野から', icon: '∗' },
];
export function makeProblem(topic) {
  const t = topic === 'mix' ? pick(TOPICS.map(x => x.id).filter(x => x !== 'mix')) : topic;
  for (let tries = 0; tries < 20; tries++) {
    const p = pick(GEN[t])();
    try {
      const spec = parseSpec(p.ans);
      const f = spec.parts[0].fields[0];
      if (checkField(f, { mode: 'plain', text: f.kind === 'expr' ? f.value.src : f.src }).ok !== true) continue;
      return { ...p, topic: t, field: f };
    } catch { /* 作り直す */ }
  }
  throw new Error('問題を作れませんでした');
}

// 「因数分解せよ」は積の形、「展開せよ」は和の形で答えているか
function formOK(text, form) {
  if (!form) return true;
  let ast;
  try { ast = parse(text.replace(/^[^=]*=(?!=)/, '')); } catch { return true; }
  while (ast.t === 'neg') ast = ast.a;
  if (form === 'factor') return ast.t === 'bin' && (ast.op === '*' || ast.op === '^');
  if (form === 'expand') {
    const noProd = (a) => a.t === 'num' || a.t === 'var' || (a.t === 'bin' && a.op === '^' && a.a.t === 'var') || (a.t === 'neg' && noProd(a.a)) ||
      (a.t === 'bin' && a.op === '*' && (a.a.t === 'num' || a.a.t === 'var' || a.a.t === 'bin' && a.a.op === '^') && (a.b.t === 'var' || a.b.t === 'bin' && a.b.op === '^' && a.b.a.t === 'var' || a.b.t === 'num'));
    const terms = (a) => a.t === 'bin' && (a.op === '+' || a.op === '-') ? [...terms(a.a), ...terms(a.b)] : [a];
    return terms(ast).every(noProd);
  }
  return true;
}

// ---------------------------------------------------------------- 画面
const KEYS = ['^', '(', ')', '/', '√', 'π', 'e', 'sin', 'cos', 'log', 'x', 'a', 'r', '+C', '{', '}', ','];

export function renderDrillHome(view, ctx) {
  const st = ctx.state.drill || (ctx.state.drill = { size: 10, best: {} });
  view.innerHTML = `
    <div class="fade-in">
      <div class="kicker">計算トレーニング</div>
      <h1>計算</h1>
      <p class="sub">生物でくり返し使う計算を、その場で作る問題で反復します。数値の答えは有効数字3桁（2%以内で正解）。</p>
      <div class="toolbar"><span class="muted">1セット</span>
        <select id="dsize">${[5, 10, 20].map(n => `<option value="${n}" ${n === st.size ? 'selected' : ''}>${n}問</option>`).join('')}</select></div>
      <div class="drill-grid">${TOPICS.map(t => {
        const b = st.best[t.id];
        return `<button class="drill-card" data-t="${t.id}">
          <span class="dicon">${t.icon}</span>
          <b>${t.name}</b><span>${t.sub}</span>
          <small>${b ? `ベスト ${b.ok}/${b.n}・${fmtTime(b.ms)}` : 'まだ記録なし'}</small>
        </button>`;
      }).join('')}</div>
    </div>`;
  view.querySelector('#dsize').addEventListener('change', (e) => { st.size = +e.target.value; ctx.save(); });
  view.querySelectorAll('.drill-card').forEach(b => b.addEventListener('click', () => runDrill(view, ctx, b.dataset.t)));
}

function fmtTime(ms) { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}分${String(s % 60).padStart(2, '0')}秒`; }

function runDrill(view, ctx, topic) {
  const st = ctx.state.drill;
  const n = st.size || 10;
  const probs = [];
  for (let i = 0; i < n; i++) probs.push(makeProblem(topic));
  const res = [];
  const t0 = Date.now();
  let i = 0;
  ctx.setImmersive(true);
  const T = TOPICS.find(t => t.id === topic);

  function show() {
    const p = probs[i];
    view.innerHTML = `
      <div class="fade-in drill">
        <div class="player-top"><button class="icon-btn" id="dquit" aria-label="やめる">×</button>
          <div class="progress"><div style="width:${Math.round(i / n * 100)}%"></div></div>
          <span class="count">${i + 1} / ${n}</span></div>
        <div class="kicker">${T.name}</div>
        <div class="dq"><div class="dask">${p.ask.replace(/\$([^$]+)\$/g, (_, m) => `<span class="m">$${m}$</span>`)}</div><div class="dexpr" id="dexpr"></div></div>
        <div class="answer-row"><input class="answer-input" id="dans" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="${p.form === 'factor' ? '例：(x+1)(2x-3)' : p.form === 'expand' ? '例：x^3+2x^2-x+5' : '答えを入力'}"></div>
        <div class="preview" id="dpv"></div>
        <div class="keypad" id="dkp">${KEYS.map(k => `<button type="button" data-k="${k}">${k}</button>`).join('')}</div>
        <div class="btn-row"><button class="btn primary" id="dgo">判定</button></div>
        <div id="dfb"></div>
      </div>`;
    ctx.tex(view.querySelector('#dexpr'), p.q, true);
    ctx.math(view.querySelector('.dask'));
    const inp = view.querySelector('#dans'), pv = view.querySelector('#dpv');
    inp.focus({ preventScroll: true });
    inp.addEventListener('input', () => {
      const v = inp.value.trim();
      if (!v) { pv.textContent = ''; return; }
      try { ctx.tex(pv, toTeX(parse(v.replace(/^[^=]*=(?!=)/, '')))); pv.className = 'preview'; } catch { pv.textContent = '…'; pv.className = 'preview err'; }
    });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); view.querySelector('#dgo')?.click(); } });
    view.querySelectorAll('#dkp button').forEach(b => {
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => {
        const k = b.dataset.k, ins = { sin: 'sin(', cos: 'cos(', log: 'log(', '√': 'sqrt(' }[k] ?? k;
        const s = inp.selectionStart ?? inp.value.length, e2 = inp.selectionEnd ?? s;
        inp.value = inp.value.slice(0, s) + ins + inp.value.slice(e2);
        inp.focus(); inp.setSelectionRange(s + ins.length, s + ins.length);
        inp.dispatchEvent(new Event('input'));
      });
    });
    view.querySelector('#dquit').addEventListener('click', () => { ctx.setImmersive(false); renderDrillHome(view, ctx); });
    view.querySelector('#dgo').addEventListener('click', () => {
      const v = inp.value.trim();
      if (!v) return;
      const r = checkField(p.field, { mode: 'plain', text: v });
      if (r.syntax) { view.querySelector('#dfb').innerHTML = `<div class="inline-err">${ctx.esc(r.error || '書き方を確かめてください')}</div>`; return; }
      let ok = r.ok === true, note = '';
      if (ok && !formOK(v, p.form)) { ok = false; note = p.form === 'factor' ? '値は合っていますが、因数分解した形（積の形）で答えます。' : '値は合っていますが、展開した形（和の形）で答えます。'; }
      res.push(ok);
      ctx.play(ok ? 'correct' : 'wrong');
      inp.readOnly = true;
      view.querySelector('#dgo').remove();
      const fb = view.querySelector('#dfb');
      fb.innerHTML = `<div class="result ${ok ? 'ok' : 'ng'} fade-in"><span class="mark">${ok ? ctx.ICON.ok : ctx.ICON.ng}</span><div>${ok ? '正解' : '違います'}${note ? `<small>${note}</small>` : ''}</div></div>
        ${ok ? '' : `<div class="solution"><div class="title">答</div><div class="dans" id="dkey"></div></div>`}
        <button class="btn primary block" id="dnext" style="margin-top:12px">${i + 1 < n ? '次へ' : '結果を見る'}</button>`;
      if (!ok) ctx.tex(fb.querySelector('#dkey'), p.a, true);
      const next = () => { i++; i < n ? show() : finish(); };
      fb.querySelector('#dnext').addEventListener('click', next);
      if (ok) setTimeout(() => { if (document.body.contains(fb) && fb.querySelector('#dnext')) next(); }, 650);
    });
  }

  function finish() {
    const ms = Date.now() - t0, ok = res.filter(Boolean).length;
    const prev = st.best[topic];
    const better = !prev || ok / n > prev.ok / prev.n || (ok / n === prev.ok / prev.n && ms < prev.ms);
    if (better) st.best[topic] = { ok, n, ms, at: Date.now() };
    ctx.save();
    ctx.play('finish');
    view.innerHTML = `
      <div class="fade-in">
        <div class="kicker">${T.name}</div>
        <h1>${ok} / ${n} 正解</h1>
        <div class="stat-row">
          <div class="stat"><b>${Math.round(ok / n * 100)}%</b><span>正答率</span></div>
          <div class="stat"><b>${fmtTime(ms)}</b><span>かかった時間</span></div>
          <div class="stat"><b>${Math.round(ms / n / 1000)}秒</b><span>1問あたり</span></div>
        </div>
        ${better ? '<p class="sub">自己ベストを更新しました。</p>' : ''}
        <div class="btn-row"><button class="btn" id="dagain">もう一度</button><button class="btn primary" id="dhome">計算トップへ</button></div>
      </div>`;
    ctx.setImmersive(false);
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    ctx.birdSay(pick(ok === n
      ? ['全問正解！ 計算が安定してきました。', 'パーフェクト！ 手が覚えてきましたね。', '全問正解です。次は時間を少し縮めてみよう。']
      : ok >= n * 0.7
        ? ['いい調子です。間違えた形を、次はゆっくり確かめよう。', 'あと少しで全問正解！ 間違えた1問を見直そう。', 'だいぶ安定してきました。ミスの形をメモしておくと減らせます。']
        : ['計算はまず正確さから。符号と係数を1つずつ確認しよう。', '焦らなくて大丈夫。途中式を1行ずつ書くとミスが減ります。', 'ゆっくりでいいので、まずは全部合わせることを目指そう。']), { sound: false });
    view.querySelector('#dagain').addEventListener('click', () => runDrill(view, ctx, topic));
    view.querySelector('#dhome').addEventListener('click', () => renderDrillHome(view, ctx));
  }
  show();
}
