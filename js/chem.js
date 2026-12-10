// 化学式・反応式の読み取りと照合（UEXKULLA）
//   化学式{ C6H12O6 }      組成（元素ごとの原子の数）と電荷が同じなら正解。書く順（H2O と OH2）は問わない
//   反応式{ A + B -> C }   両辺の物質と係数の比が同じなら正解（係数をそろえて何倍しても可。物質の順は問わない）
// 入力の書き方：数字は添字（C6H12O6）、電荷は末尾に（Ca2+、HCO3-、PO4^3-、Fe^3+、NH4+）。
//   「Ca2+」のように末尾の数字と符号が続くときは「Ca の 2+」と「Ca2 の 1+」の両方に読み、どちらかが正解に合えばよい。
//   ^ を付ける（Fe^3+）か上付き文字（Fe³⁺）で書けば電荷だけに読む。水和物は · か * か .（CuSO4·5H2O）。電子は e-。
//   矢印は -> → ⟶ = ⇌ <=> のどれでもよい。
export const FILE_VERSION = '0.34.0';

const ELEMENTS = new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr ' +
  'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg ' +
  'Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu').split(' '));

// 生化学の略号（1つのまとまりとして数える）。長いものから先に読む
const ABBR = ['NADP', 'NAD', 'FAD', 'FMN', 'ATP', 'ADP', 'AMP', 'GTP', 'GDP', 'UTP', 'CTP', 'CoA', 'PPi', 'Pi', 'R'];
const SUPMAP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '-' };
function prep(s) {
  // 末尾の上付き文字（Fe³⁺）は「^」付きの電荷として読む
  const u = String(s).trim().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+$/, (x) => '^' + [...x].map(c => SUPMAP[c]).join(''));
  const t = u.normalize('NFKC')
    .replace(/[−–—‐－]/g, '-').replace(/[＋]/g, '+').replace(/[・･•∙⋅*]/g, '·').replace(/\s+/g, '');
  return { t };
}

// 末尾の電荷を切り分ける → [{ body, charge }]（読み方の候補。先頭がふつうの読み方）
function chargeSplits(t) {
  let m;
  const sg = (c) => (c === '+' ? 1 : -1);
  if ((m = t.match(/^(.+?)\^\(?(\d*)([+-])\)?$/))) return [{ body: m[1], charge: sg(m[3]) * (m[2] ? +m[2] : 1) }];
  if ((m = t.match(/^(.+?)\^\(?([+-])(\d*)\)?$/))) return [{ body: m[1], charge: sg(m[2]) * (m[3] ? +m[3] : 1) }];
  if ((m = t.match(/^(.*?[A-Za-z)\]])([+-]{2,})$/))) {
    if (new Set(m[2]).size > 1) return [];
    return [{ body: m[1], charge: sg(m[2][0]) * m[2].length }];
  }
  if ((m = t.match(/^(.*?[A-Za-z)\]])(\d*)([+-])$/))) {
    const [, head, D, c] = m, s = sg(c);
    if (!D) return [{ body: head, charge: s }];
    const out = [];
    for (let k = 0; k <= D.length; k++) {
      const suf = D.slice(D.length - k);
      if (k && suf[0] === '0') continue;
      out.push({ body: head + D.slice(0, D.length - k), charge: s * (k ? +suf : 1), k });
    }
    // ふつうの読み方：1原子なら数字は電荷（Ca2+）、数字が2桁以上なら最後の1桁が電荷（SO42-）、それ以外は添字（HCO3-）
    const pref = /^[A-Z][a-z]?$/.test(head) ? D.length : D.length >= 2 ? 1 : 0;
    out.sort((x, y) => (y.k === pref) - (x.k === pref));
    return out.map(({ body, charge }) => ({ body, charge }));
  }
  if ((m = t.match(/^(.*?[A-Za-z)\]])([+-])(\d+)$/))) return [{ body: m[1], charge: sg(m[2]) * +m[3] }];
  return [{ body: t, charge: 0 }];
}

// 本体（電荷を除いた部分）を読む → 組成。読めなければ null
function parseBody(t) {
  let i = 0;
  const err = () => { throw new Error('bad'); };
  const num = () => { const m = t.slice(i).match(/^\d+/); if (!m) return null; i += m[0].length; return +m[0]; };
  const add = (a, b, k = 1) => { for (const [e, n] of b) a.set(e, (a.get(e) || 0) + n * k); return a; };
  function group(close) {
    const c = new Map();
    let any = false;
    while (i < t.length) {
      const ch = t[i];
      if (ch === ')' || ch === ']') { if (ch !== close) err(); break; }
      if (ch === '(' || ch === '[') { i++; const g = group(ch === '(' ? ')' : ']'); if (t[i] !== (ch === '(' ? ')' : ']')) err(); i++; const n = num(); add(c, g, n ?? 1); any = true; continue; }
      const ab = ABBR.find(x => t.startsWith(x, i) && !(x === 'R' && /^[a-z]/.test(t[i + 1] || '')));
      const m = ab ? [ab] : t.slice(i).match(/^[A-Z][a-z]?/);
      if (!m) err();
      let sym = m[0];
      if (!ab && !ELEMENTS.has(sym)) { if (sym.length === 2 && ELEMENTS.has(sym[0])) sym = sym[0]; else err(); }
      i += sym.length;
      const n = num();
      if (n === 0) err();
      add(c, new Map([[sym, n ?? 1]]));
      any = true;
    }
    if (!any) err();
    return c;
  }
  try {
    const parts = t.split('·');
    const total = new Map();
    for (const p of parts) {
      i = 0;
      const pre = p.match(/^\d+/);
      const k = pre ? +pre[0] : 1;
      const body = pre ? p.slice(pre[0].length) : p;
      t = body; i = 0;
      const c = group(null);
      if (i !== t.length) return null;
      add(total, c, k);
    }
    return total;
  } catch { return null; }
}

// 化学式 → 読み方の候補 [{ comp: Map, charge, body }]（電荷の読み方が2通りありうるため）。読めなければ []
export function formulaReadings(src) {
  const { t } = prep(src);
  if (!t) return [];
  if (/^e\^?-$|^e$/.test(t)) return [{ comp: new Map(), charge: -1, electron: true, body: 'e' }];
  const out = [];
  for (const { body, charge } of chargeSplits(t)) {
    const comp = parseBody(body);
    if (comp && !out.some(r => r.charge === charge && sameComp(r.comp, comp))) out.push({ comp, charge, body });
  }
  return out;
}

function sameComp(a, b) {
  if (a.size !== b.size) return false;
  for (const [e, n] of a) if (b.get(e) !== n) return false;
  return true;
}
const keyOf = (r) => r.electron ? 'e' : [...r.comp.entries()].sort(([x], [y]) => (x < y ? -1 : 1)).map(([e, n]) => e + n).join('') + '|' + r.charge;

export function checkFormula(text, alts) {
  const user = formulaReadings(text);
  if (!user.length) return { ok: false, error: '化学式として読めません（例：C6H12O6、HCO3-、Fe^3+）', syntax: true };
  const want = new Set(alts.flatMap(a => formulaReadings(a).slice(0, 1).map(keyOf)));
  if (user.some(r => want.has(keyOf(r)))) return { ok: true };
  // 組成は合っていて電荷だけ違う
  const comps = new Set([...want].map(k => k.split('|')[0]));
  if (user.some(r => comps.has(keyOf(r).split('|')[0]))) return { ok: false, error: '元素の数は合っています。電荷を確かめてください' };
  return { ok: false };
}

// ---------------------------------------------------------------- 反応式
const ARROW = /(<=>|<->|->|→|⟶|⟹|=>|⇌|⇄|=)/;
function splitSpecies(side) {
  const s = side.trim();
  if (/\s\+\s/.test(s)) return s.split(/\s+\+\s+/).map(x => x.trim()).filter(Boolean);
  // 空白の無い書き方：次が係数付きの物質・元素・かっこで始まる「+」で区切る（H++OH- → H+ と OH-、2H2+O2 → 2H2 と O2）
  const out = []; let cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i], rest = s.slice(i + 1);
    if (c === '+' && cur && (/^[A-Z([]/.test(rest) || /^e(?![a-z])/.test(rest) || /^\d+(\/\d+)?[A-Z([]/.test(rest))) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur) out.push(cur);
  return out.map(x => x.trim()).filter(Boolean);
}
function parseSpecies(x) {
  const t = prep(x).t;
  const m = t.match(/^(\d+\/\d+|\d*\.\d+|\d+)(?=[A-Z(\[e])/);
  let coef = 1, body = t;
  if (m) { coef = m[1].includes('/') ? m[1].split('/').reduce((a, b) => +a / +b) : +m[1]; body = t.slice(m[1].length); }
  return { coef, readings: formulaReadings(body), src: body };
}
export function parseEquation(src) {
  const { t } = { t: String(src).normalize('NFKC').replace(/[−–—]/g, '-') };
  const parts = t.split(ARROW);
  if (parts.length !== 3) return null;
  const sides = [parts[0], parts[2]].map(s => splitSpecies(s).map(parseSpecies));
  if (sides.some(side => !side.length || side.some(sp => !sp.readings.length))) return null;
  return sides;
}
function sideMap(side, prefer) {
  const m = new Map();
  for (const sp of side) {
    const r = sp.readings.find(r => prefer.has(keyOf(r))) || sp.readings[0];
    const k = keyOf(r);
    m.set(k, (m.get(k) || 0) + sp.coef);
  }
  return m;
}
export function checkEquation(text, src) {
  const user = parseEquation(text);
  if (!user) return { ok: false, error: '反応式として読めません（例：C6H12O6 + 6O2 -> 6CO2 + 6H2O）', syntax: true };
  const ans = parseEquation(src);
  const am = ans.map(side => sideMap(side, new Set()));
  const um = user.map((side, i) => sideMap(side, new Set(am[i].keys())));
  const sameKeys = (a, b) => a.size === b.size && [...a.keys()].every(k => b.has(k));
  if (!sameKeys(am[0], um[0]) || !sameKeys(am[1], um[1])) {
    if (sameKeys(am[0], um[1]) && sameKeys(am[1], um[0])) return { ok: false, error: '左辺と右辺が逆です' };
    return { ok: false };
  }
  let k = null;
  for (let i = 0; i < 2; i++) for (const [key, c] of am[i]) {
    const r = um[i].get(key) / c;
    if (k == null) k = r;
    else if (Math.abs(r - k) > 1e-9 * Math.max(1, k)) return { ok: false, error: '物質は合っています。係数を確かめてください' };
  }
  return { ok: true };
}

// ---------------------------------------------------------------- 表示（TeX）
export function formulaTeX(src) {
  const r = formulaReadings(src)[0];
  if (!r) return null;
  if (r.electron) return '\\mathrm{e^{-}}';
  const n = Math.abs(r.charge);
  const ch = r.charge ? `^{${n === 1 ? '' : n}${r.charge > 0 ? '+' : '-'}}` : '';
  const tex = r.body.split('·').map(p => p.replace(/([A-Za-z)\]])(\d+)/g, '$1_{$2}')).join('\\cdot ');
  return `\\mathrm{${tex}${ch}}`;
}
export function equationTeX(src) {
  const t = String(src).normalize('NFKC');
  const parts = t.split(ARROW);
  if (parts.length !== 3) return null;
  const arrow = /⇌|<=>|⇄|<->/.test(parts[1]) ? '\\rightleftharpoons' : '\\longrightarrow';
  const side = (s) => splitSpecies(s).map(x => {
    const p = prep(x).t;
    const m = p.match(/^(\d+\/\d+|\d*\.\d+|\d+)(?=[A-Z(\[e])/);
    const f = formulaTeX(m ? p.slice(m[1].length) : p);
    if (f == null) throw new Error('bad');
    return (m ? (m[1].includes('/') ? `\\tfrac{${m[1].split('/')[0]}}{${m[1].split('/')[1]}}` : m[1]) : '') + f;
  }).join(' + ');
  try { return `${side(parts[0])} ${arrow} ${side(parts[2])}`; } catch { return null; }
}
