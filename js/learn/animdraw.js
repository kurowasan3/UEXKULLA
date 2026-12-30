// 生命現象のアニメーションの描画：段階 s（0〜）と段階内の進み u（0〜1）から SVG の中身を返す（viewBox 0 0 400 260）
//   段階の名前・説明は content/learn/anims.json。段階の数は tests/learn.test.mjs で照合する。
//   活動電位はホジキン＝ハクスリー方程式を実際に解いた結果（js/learn/models.js）でチャネルとグラフを動かす。
import { hhSim } from './models.js';
export const FILE_VERSION = '0.4.0';
export const VIEWBOX = '0 0 400 260';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const T = (x, y, s, cls = 'at', anchor = 'middle') => `<text x="${f1(x)}" y="${f1(y)}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
const L = (x1, y1, x2, y2, cls = 'al') => `<path d="M${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}" class="${cls}"/>`;
const A = (x1, y1, x2, y2, cls = 'aa') => `<path d="M${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}" class="${cls}" marker-end="url(#an-ah)"/>`;
const Cc = (x, y, r, cls) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" class="${cls}"/>`;
const Rr = (x, y, w, h, cls, rx = 3) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0, w))}" height="${f1(Math.max(0, h))}" rx="${rx}" class="${cls}"/>`;
const P = (d, cls) => `<path d="${d}" class="${cls}"/>`;
const op = (o, inner) => `<g opacity="${f1(clamp(o))}">${inner}</g>`;
const DEFS = '<defs><marker id="an-ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="aah"/></marker></defs>';
const ion = (x, y, kind) => `<g class="ion i-${kind}"><circle cx="${f1(x)}" cy="${f1(y)}" r="6"/><text x="${f1(x)}" y="${f1(y + 3)}">${{ na: 'Na', k: 'K', ca: 'Ca', h: 'H', cl: 'Cl' }[kind]}</text></g>`;
// 二本鎖の一部（はしご）
function ladder(x1, x2, y1, y2, cls1 = 'st1', cls2 = 'st2', rungs = true) {
  let s = L(x1, y1, x2, y1, cls1) + L(x1, y2, x2, y2, cls2);
  if (rungs) for (let x = x1 + 6; x < x2; x += 12) s += L(x, y1 + 2, x, y2 - 2, 'rung');
  return s;
}
const memb = (y, x1 = 0, x2 = 400, h = 16) => Rr(x1, y, x2 - x1, h, 'mem', 0) + L(x1, y, x2, y, 'meml') + L(x1, y + h, x2, y + h, 'meml');

// ---------------------------------------------------------------- 分子生物学
function replication(s, u) {
  let o = '';
  const fx = 150 + (s >= 2 ? (Math.min(s, 5) - 2 + (s < 5 ? u : 0)) * 40 : s === 1 ? 0 : 0) ;
  // 親の二本鎖（右）とほどけた鋳型（左）
  o += ladder(fx, 390, 120, 140, 'st1', 'st2');
  const open = s === 0 ? ease(u) : 1;
  o += P(`M${f1(fx)} 120 C${f1(fx - 40)} 120 ${f1(fx - 60)} ${f1(120 - 40 * open)} 20 ${f1(120 - 50 * open)}`, 'st1');
  o += P(`M${f1(fx)} 140 C${f1(fx - 40)} 140 ${f1(fx - 60)} ${f1(140 + 40 * open)} 20 ${f1(140 + 50 * open)}`, 'st2');
  o += `<polygon points="${f1(fx - 8)},130 ${f1(fx - 2)},118 ${f1(fx + 10)},118 ${f1(fx + 16)},130 ${f1(fx + 10)},142 ${f1(fx - 2)},142" class="enz"/>`;
  o += T(fx + 4, 108, 'ヘリカーゼ', 'at sm');
  o += T(380, 112, '5′', 'at sm') + T(380, 156, '3′', 'at sm');
  // リーディング鎖（下の鋳型 3′→5′ を読んで、フォークの方へ連続的に）
  if (s >= 1) {
    const end = s === 1 ? 60 + 20 * u : fx - 20;
    o += Rr(30, 180, 12, 4, 'primer', 1);
    if (s >= 2) o += L(42, 182, end, 182, 'newst') + Cc(end, 182, 6, 'pol');
    o += T(30, 202, s >= 2 ? 'リーディング鎖（連続）→' : 'プライマー', 'at sm', 'start');
  }
  // ラギング鎖（上の鋳型。フォークから離れる向きに岡崎フラグメント）
  if (s >= 3) {
    const nf = s === 3 ? 1 + Math.floor(u * 2.99) : 3;
    for (let k = 0; k < nf; k++) {
      const x0 = 40 + k * 40, len = (s === 3 && k === nf - 1) ? 30 * u : 30;
      const primer = s < 4 || (s === 4 && u < 0.5 && k === 0);
      if (primer || s < 4) o += Rr(x0 + 26, 76, 8, 4, 'primer', 1);
      o += L(x0 + 26, 78, x0 + 26 - len, 78, 'newst');
      if (s >= 5 && k > 0) o += op(1 - u * 0.0, Cc(x0 + 32, 78, 3.5, s === 5 ? 'lig' : 'newst'));
    }
    if (s === 3) o += Cc(40 + (nf - 1) * 40 + 26 - 30 * u, 78, 6, 'pol');
    o += T(30, 62, '← ラギング鎖（岡崎フラグメント）', 'at sm', 'start');
  }
  if (s >= 1 && s <= 3) o += T(fx - 30, 100, 'プライマーゼ', 'at sm');
  if (s === 4) o += T(200, 232, 'RNA プライマーを除去し DNA に置き換える', 'at');
  if (s === 5) o += T(200, 232, 'DNA リガーゼが切れ目をつなぐ', 'at');
  return o;
}
function transcription(s, u) {
  let o = ladder(20, 380, 110, 130, 'st1', 'st2');
  o += Rr(70, 104, 40, 32, 'prom', 4) + T(90, 98, 'プロモーター', 'at sm');
  const px = s === 0 ? lerp(-40, 90, ease(u)) : s === 1 ? 90 : s === 2 ? lerp(110, 300, u) : lerp(300, 330, u);
  const bub = s >= 1 ? (s === 1 ? ease(u) : 1) : 0;
  if (bub) o += Rr(px - 18, 108, 36, 24, 'bubble', 10);
  o += op(s === 3 ? 1 - u : 1, `<ellipse cx="${f1(px)}" cy="${s === 3 ? f1(120 - 50 * u) : 120}" rx="30" ry="22" class="enz"/>` + T(px, s === 3 ? 124 - 50 * u : 124, 'RNA pol', 'at sm'));
  if (s >= 2) {
    const len = s === 2 ? (px - 110) : 190;
    const y0 = s === 3 ? 170 + 20 * u : 160;
    o += P(`M${f1(Math.max(110, px - 10))} 128 Q${f1(px - 20)} ${y0} ${f1(Math.max(110, px - 10 - len))} ${y0}`, 'rna');
    o += T(150, y0 + 18, 'RNA（5′→3′ に伸びる）', 'at sm');
  }
  if (s === 0) o += T(200, 220, 'シグマ因子（原核）・基本転写因子（真核）がプロモーターを認識させる', 'at');
  if (s === 3) o += Rr(320, 104, 24, 32, 'term', 4) + T(332, 98, 'ターミネーター', 'at sm');
  o += T(14, 104, '5′', 'at sm') + T(14, 146, '3′', 'at sm');
  return o;
}
function splicing(s, u) {
  let o = '';
  const y = 120;
  const ex = (x, w, k) => Rr(x, y - 9, w, 18, `exon e${k}`, 3);
  if (s <= 1) {
    o += Cc(28, y, 9, 'cap') + T(28, y + 26, 'キャップ', 'at sm') + ex(40, 90, 1) + L(130, y, 270, y, 'intron') + ex(270, 90, 2) + T(372, y + 4, 'AAAA', 'at sm', 'start');
    o += T(85, y - 16, 'エキソン1', 'at sm') + T(315, y - 16, 'エキソン2', 'at sm') + T(200, y - 10, 'イントロン', 'at sm');
    o += T(136, y + 24, 'GU', 'at sm') + T(240, y + 24, 'A', 'at sm') + T(262, y + 24, 'AG', 'at sm');
    if (s === 1) o += op(ease(u), Cc(136, y - 26, 12, 'snrnp') + T(136, y - 22, 'U1', 'at sm') + Cc(240, y - 26, 12, 'snrnp') + T(240, y - 22, 'U2', 'at sm'));
  } else if (s === 2) {
    // 分岐点の A が 5′ スプライス部位を攻撃 → ラリアット
    o += Cc(28, y, 9, 'cap') + ex(40, 90, 1) + ex(270, 90, 2) + T(372, y + 4, 'AAAA', 'at sm', 'start');
    const k = ease(u);
    o += P(`M130 ${y} C${f1(150 - 10 * k)} ${f1(y - 60 * k)} ${f1(240)} ${f1(y - 60 * k)} 240 ${y} L270 ${y}`, 'intron');
    o += T(190, y - 54, 'ラリアット（投げ縄）', 'at sm');
  } else if (s === 3) {
    const k = ease(u);
    o += Cc(28 + 70 * k, y, 9, 'cap') + ex(40 + 70 * k, 90, 1) + ex(270 - 70 * k, 90, 2) + T(372 - 70 * k, y + 4, 'AAAA', 'at sm', 'start');
    o += op(1 - k, P(`M190 ${y - 20} m-30 0a30 22 0 1 0 60 0a30 22 0 1 0 -60 0`, 'intron'));
    o += T(200, y + 50, 'エキソンどうしが連結される', 'at');
  } else {
    const k = ease(u);
    o += P('M0 60H400', 'nucenv') + T(12, 52, '核', 'at sm', 'start') + T(12, 76, '細胞質', 'at sm', 'start');
    const yy = lerp(150, 30, k);
    o += Cc(110, yy, 9, 'cap') + Rr(122, yy - 9, 80, 18, 'exon e1', 3) + Rr(202, yy - 9, 80, 18, 'exon e2', 3) + T(286, yy + 4, 'AAAA', 'at sm', 'start');
    o += Rr(190, 54, 20, 12, 'pore', 2);
  }
  return o;
}
function translation(s, u) {
  let o = L(10, 170, 390, 170, 'rna') + T(12, 186, "5′", 'at sm', 'start') + T(388, 186, "3′", 'at sm', 'end');
  const cod = ['AUG', 'GCU', 'UUC', 'GGA', 'UAA'];
  const step = s <= 1 ? 0 : s === 2 ? 0 : s === 3 ? u : s === 4 ? 1 + u : 3;
  const rx = 150 + step * 42;
  cod.forEach((c, i) => { o += T(130 + i * 42, 184, c, 'at mono'); });
  o += op(s === 5 ? 1 - u * 0.6 : 1, `<ellipse cx="${f1(rx + 20)}" cy="140" rx="64" ry="40" class="ribo"/><ellipse cx="${f1(rx + 20)}" cy="176" rx="60" ry="14" class="ribo2"/>` +
    T(rx - 22, 124, 'E', 'at sm') + T(rx + 20, 124, 'P', 'at sm') + T(rx + 62, 124, 'A', 'at sm'));
  const trna = (x, y, aa, col = 't1') => `${Rr(x - 8, y, 16, 30, 'trna ' + col, 4)}${Cc(x, y - 8, 9, 'aa ' + col)}${T(x, y - 5, aa, 'at sm')}`;
  if (s === 0) o += trna(rx + 20, lerp(60, 132, ease(u)), 'M') + T(200, 236, '開始 tRNA（Met）が開始コドン AUG と対合し、大サブユニットが結合', 'at');
  if (s >= 1) {
    const peptide = s <= 2 ? (s === 2 && u > 0.5 ? 2 : 1) : s === 3 ? 2 : s === 4 ? 2 + Math.floor(u * 1.99) : 4;
    const ax = rx + 62;
    if (s === 1) o += trna(ax, lerp(40, 132, ease(u)), 'A', 't2') + T(200, 236, 'アミノアシル tRNA（EF-Tu・GTP と結合）が A 部位のコドンに入る', 'at');
    if (s === 2) { o += trna(rx + 20, 132, '', 't1') + trna(ax, 132, '', 't2'); o += T(200, 236, 'ペプチド転移：P 部位のペプチドが A 部位のアミノ酸へ移る（触媒は rRNA）', 'at'); }
    if (s >= 3 && s <= 4) o += trna(rx + 20, 132, '', 't2') + T(200, 236, s === 3 ? 'トランスロケーション：リボソームが 1 コドン進む（EF-G・GTP）' : '伸長の繰り返し：1 サイクルで 1 アミノ酸', 'at');
    // ペプチド鎖
    let px = (s >= 3 ? rx + 20 : s === 2 && u > 0.5 ? ax : rx + 20), py = 116;
    for (let k = 0; k < peptide; k++) { o += Cc(px - k * 14, py - 18 - k * 8, 7, `aa p${k % 3}`); }
    if (s === 5) o += Rr(ax - 10, 120, 20, 22, 'rf', 4) + T(ax, 112, '解離因子', 'at sm') + T(200, 236, '終止コドン（UAA）に解離因子が結合し、ペプチドが放出される', 'at');
  }
  return o;
}
function folding(s, u) {
  let o = '';
  const n = 12;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n;
    const ext = [30 + i * 30, 130 + 10 * Math.sin(i)];
    const glob = [200 + 55 * Math.cos(a * 2 * Math.PI), 130 + 45 * Math.sin(a * 2 * Math.PI)];
    const nat = [200 + 38 * Math.cos(a * 4.2 + 0.3), 130 + 34 * Math.sin(a * 3.1)];
    const k = s === 0 ? 0 : s === 1 ? ease(u) : 1;
    const k2 = s >= 2 ? (s === 2 ? ease(u) : 1) : 0;
    const p1 = [lerp(ext[0], glob[0], k), lerp(ext[1], glob[1], k)];
    pts.push([lerp(p1[0], nat[0], k2), lerp(p1[1], nat[1], k2)]);
  }
  o += P('M' + pts.map(p => `${f1(p[0])} ${f1(p[1])}`).join('L'), 'chain');
  pts.forEach((p, i) => { o += Cc(p[0], p[1], 8, i % 3 === 0 ? 'hyd' : 'pol2'); });
  if (s === 0) o += T(200, 220, '伸びたポリペプチド（● 疎水性の残基）', 'at');
  if (s === 1) o += T(200, 220, '疎水性崩壊：疎水性残基が内側に集まる（モルテングロビュール）', 'at');
  if (s === 2) o += T(200, 220, '天然構造：自由エネルギーの低い唯一の構造へ', 'at');
  if (s === 3) { o += op(ease(u), `<path d="M120 60a80 80 0 0 1 160 0v40h-160z" class="chap"/>` + T(200, 52, 'シャペロン（Hsp70・シャペロニン）', 'at sm')) + T(200, 220, '混み合った細胞内では、シャペロンが凝集を防ぎ折りたたみを助ける', 'at'); }
  return o;
}
// ---------------------------------------------------------------- 細胞
function chrom(x, y, len, ang, two, cls) {
  const g = two ? 4 : 0;
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})">${Rr(-g - 3, -len / 2, 6, len, cls, 3)}${two ? Rr(g - 3, -len / 2, 6, len, cls, 3) : ''}<circle r="${two ? 5 : 3.5}" class="cen"/></g>`;
}
function cellOutline(cx, cy, rx, ry, pinch = 0) {
  const pts = [];
  for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2; let x = rx * Math.cos(a), y = ry * Math.sin(a); y *= 1 - pinch * Math.exp(-(x * x) / (2 * (rx * 0.18) ** 2)); pts.push(`${f1(cx + x)} ${f1(cy + y)}`); }
  return `<path d="M${pts.join('L')}Z" class="cell"/>`;
}
const DNAQ = [1, 1, 2, 2, 2, 2, 1];   // 段階の終わりの細胞あたり DNA 量（G₁ = 1）
function mitosis(s, u) {
  let o = '';
  const cx = 150, cy = 120;
  const pinch = s === 6 ? ease(u) * 0.95 : 0;
  o += cellOutline(cx, cy, 120, 85, pinch);
  const nuc = s <= 2 ? 1 : s === 3 ? 1 - u : s === 6 ? u : 0;
  const cols = ['cA', 'cB'];
  if (s <= 2) {
    o += op(1, `<ellipse cx="${cx}" cy="${cy}" rx="52" ry="42" class="nuc"/>`);
    for (let k = 0; k < 4; k++) o += P(`M${cx - 30 + k * 16} ${cy - 20} q10 15 0 30 t5 20`, `chromatin ${cols[k % 2]}`) + (s >= 1 && (s > 1 || u > 0.5) ? P(`M${cx - 26 + k * 16} ${cy - 20} q10 15 0 30 t5 20`, `chromatin ${cols[k % 2]}`) : '');
    if (s === 1) o += T(cx, cy + 70, 'S 期：DNA の複製', 'at');
  } else {
    if (nuc > 0) o += op(nuc, `<ellipse cx="${cx}" cy="${cy}" rx="52" ry="42" class="nuc"/>`);
    // 紡錘体の極
    const pole = 95;
    if (s >= 3) { o += Cc(cx - pole, cy, 5, 'cent') + Cc(cx + pole, cy, 5, 'cent'); }
    const sets = [[-1, 0], [1, 0], [-1, 1], [1, 1]];
    sets.forEach(([side, k], i) => {
      const col = cols[k];
      const yy = cy - 30 + i * 20;
      let x, two = true;
      if (s === 3) x = cx - 20 + i * 12 + side * 6 * (1 - u);
      else if (s === 4) x = lerp(cx - 20 + i * 12, cx, ease(u));
      else { two = false; }
      if (two) { o += chrom(x, s === 4 ? lerp(yy, cy - 30 + i * 20, ease(u)) : yy, 26, 0, true, col); if (s === 4) o += L(cx - pole, cy, x - 4, yy, 'spindle') + L(cx + pole, cy, x + 4, yy, 'spindle'); }
      else {
        const sep = s === 5 ? ease(u) : 1;
        const xl = lerp(cx - 4, cx - pole + 20, sep), xr = lerp(cx + 4, cx + pole - 20, sep);
        o += chrom(xl, yy, 24, 0, false, col) + chrom(xr, yy, 24, 0, false, col);
        if (s === 5) o += L(cx - pole, cy, xl, yy, 'spindle') + L(cx + pole, cy, xr, yy, 'spindle');
        if (s === 6) o += op(nuc, `<ellipse cx="${f1(cx - pole + 20)}" cy="${cy}" rx="34" ry="44" class="nuc"/><ellipse cx="${f1(cx + pole - 20)}" cy="${cy}" rx="34" ry="44" class="nuc"/>`);
      }
    });
  }
  // DNA 量のグラフ（右）
  o += stepGraph(296, 60, 96, 110, DNAQ.length, s, u, (t) => { const i = Math.min(DNAQ.length - 1, Math.floor(t)); const prev = i ? DNAQ[i - 1] : 1; const v = DNAQ[i]; const fr = t - i; return i === 1 ? lerp(1, 2, fr) : i === 6 ? (fr < 0.6 ? 2 : 1) : (fr < 0.5 ? prev : v); }, [0, 1, 2], '細胞あたりの DNA 量');
  return o;
}
function meiosis(s, u) {
  let o = '';
  const cx = 150, cy = 120;
  if (s <= 3) {
    o += cellOutline(cx, cy, 110, 80, s === 3 ? ease(u) * 0.9 : 0);
    const cross = s >= 1 ? (s === 1 ? ease(u) : 1) : 0;
    // 相同染色体（父由来 cA・母由来 cB）
    const pairs = [[cy - 22, 30], [cy + 22, 22]];
    pairs.forEach(([y, len], k) => {
      if (s === 0) { o += chrom(cx - 30 + k * 60, cy - 20, len, 20, u > 0.5, 'cA') + chrom(cx - 10 + k * 60, cy + 25, len, -20, u > 0.5, 'cB'); return; }
      const xm = s === 1 ? cx - 30 + k * 60 : cx;
      const yy = s === 1 ? cy + (k ? 20 : -20) : y;
      const sep = s === 3 ? ease(u) * 60 : 0;
      o += `<g transform="translate(${f1(xm - 10 - sep)} ${f1(yy)}) rotate(90)">${Rr(-7, -len / 2, 6, len, 'cA', 3)}${Rr(1, -len / 2, 6, len, 'cA', 3)}${cross > 0.5 ? Rr(1, len / 6, 6, len / 3, 'cB', 2) : ''}</g>`;
      o += `<g transform="translate(${f1(xm + 10 + sep)} ${f1(yy)}) rotate(90)">${Rr(-7, -len / 2, 6, len, 'cB', 3)}${Rr(1, -len / 2, 6, len, 'cB', 3)}${cross > 0.5 ? Rr(-7, len / 6, 6, len / 3, 'cA', 2) : ''}</g>`;
      if (s === 1 && k === 0) o += op(cross, P(`M${xm - 4} ${yy - 4}l8 8M${xm + 4} ${yy - 4}l-8 8`, 'xover'));
    });
    if (s === 1) o += T(cx, cy + 70, '対合した相同染色体（二価染色体）の間で乗換え', 'at');
    if (s === 2) o += T(cx, cy + 70, '二価染色体が赤道面に並ぶ', 'at');
    if (s === 3) o += T(cx, cy + 70, '相同染色体が両極へ分かれる（染色体数が半分に）', 'at');
  } else {
    // 第二分裂：2 つの細胞 → 4 つ
    const cells = s === 6 ? [[80, 70], [80, 170], [220, 70], [220, 170]] : [[90, 120], [230, 120]];
    if (s === 6) {
      const tags = [['cA', 'cB'], ['cA', 'cA'], ['cB', 'cB'], ['cB', 'cA']];
      cells.forEach(([x, y], i) => { o += cellOutline(x, y, 52, 40) + chrom(x - 12, y, 26, 0, false, tags[i][0]) + chrom(x + 12, y, 20, 0, false, tags[i][1]); });
      o += T(150, 240, '4 個の配偶子（n）。乗換えで組合せが変わったものもある', 'at');
    } else {
      cells.forEach(([x, y], i) => {
        o += cellOutline(x, y, 62, 70, s === 5 ? ease(u) * 0.9 : 0);
        const sep = s === 5 ? ease(u) * 30 : 0;
        [[y - 18, 30, i ? 'cB' : 'cA'], [y + 18, 22, i ? 'cA' : 'cB']].forEach(([yy, len, c]) => {
          if (s === 4) o += chrom(x, yy, len, 90, true, c);
          else o += chrom(x - 6 - sep, yy, len, 90, false, c) + chrom(x + 6 + sep, yy, len, 90, false, c);
        });
      });
      o += T(160, 230, s === 4 ? '第二分裂中期（DNA は複製しない）' : '姉妹染色分体が分かれる', 'at');
    }
  }
  const dq = [2, 2, 2, 1, 1, 0.5, 0.5];
  o += stepGraph(296, 60, 96, 110, 7, s, u, (t) => { const i = Math.min(6, Math.floor(t)); const fr = t - i; if (i === 0) return lerp(1, 2, Math.min(1, fr * 2)); const prev = dq[i - 1]; return fr < 0.6 ? prev : dq[i]; }, [0, 1, 2], 'DNA 量（細胞あたり）');
  return o;
}
function apoptosis(s, u) {
  let o = '';
  const cx = 160, cy = 125;
  const shrink = s >= 3 ? (s === 3 ? ease(u) : 1) : 0;
  if (s < 3) o += cellOutline(cx, cy, 110 - 15 * (s === 2 ? u : 0), 80 - 10 * (s === 2 ? u : 0));
  if (s === 0) { o += Rr(20, 40, 20, 14, 'lig', 3) + A(42, 50, 70, 70) + T(110, 30, '死の受容体へのリガンド・DNA 損傷（p53）など', 'at sm') + `<ellipse cx="${cx}" cy="${cy}" rx="40" ry="32" class="nuc"/>` + `<ellipse cx="${cx + 60}" cy="${cy + 20}" rx="22" ry="12" class="mito"/>`; }
  if (s === 1) {
    o += `<ellipse cx="${cx}" cy="${cy}" rx="40" ry="32" class="nuc"/><ellipse cx="${cx + 60}" cy="${cy + 20}" rx="22" ry="12" class="mito"/>`;
    for (let k = 0; k < 5; k++) o += Cc(cx + 60 + Math.cos(k) * 30 * ease(u), cy + 20 + Math.sin(k * 1.7) * 25 * ease(u), 3.5, 'cytc');
    o += T(cx, cy + 100, 'Bax/Bak が外膜に孔をあけ、シトクロム c が出る', 'at');
  }
  if (s === 2) {
    o += `<ellipse cx="${cx}" cy="${cy}" rx="${f1(40 - 10 * u)}" ry="${f1(32 - 8 * u)}" class="nuc dense"/>`;
    o += Rr(cx + 30, cy - 40, 30, 20, 'casp', 8) + T(cx + 45, cy - 26, 'カスパーゼ', 'at sm');
    o += T(cx, cy + 100, 'アポトソーム → カスパーゼ 9 → 実行カスパーゼ 3 が活性化', 'at');
  }
  if (s >= 3) {
    const n = 5;
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2, r = 30 + 30 * shrink;
      o += Cc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 22 - 4 * shrink, 'cell') + Cc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 6, 'nuc dense');
    }
    if (s === 3) o += T(cx, cy + 100, '細胞が縮み、膜で包まれたアポトーシス小体に分かれる（DNA は断片化）', 'at');
    if (s === 4) { o += op(ease(u), `<path d="M300 60c60 0 90 60 60 120s-80 60-100 20" class="phago"/>` + T(340, 50, 'マクロファージ', 'at sm')); o += T(cx, cy + 100, 'ホスファチジルセリンを目印に貪食される（炎症を起こさない）', 'at'); }
  }
  return o;
}
function endoexo(s, u) {
  let o = memb(60);
  o += T(8, 50, '細胞外', 'at sm', 'start') + T(8, 96, '細胞質', 'at sm', 'start');
  if (s <= 3) {
    const dent = s === 0 ? 0 : s === 1 ? ease(u) * 30 : 30;
    const pinch = s >= 2 ? (s === 2 ? ease(u) : 1) : 0;
    if (pinch < 1) o += P(`M70 76 C90 ${f1(76 + dent)} ${f1(130 - 20 * pinch)} ${f1(76 + dent * 1.4)} 110 ${f1(76 + dent * 1.4)}`, 'meml');
    for (let k = 0; k < 3; k++) o += Rr(80 + k * 20, 52 + dent * 0.5, 8, 8, 'lig', 2);
    if (s >= 1) for (let k = 0; k < 5; k++) o += op(s === 3 ? 1 - u : 1, Cc(78 + k * 12, 84 + dent, 4, 'clath'));
    if (s >= 2) o += op(pinch, Cc(110, 100 + 40 * pinch + (s === 3 ? 30 * u : 0), 18, 'ves'));
    if (s === 2) o += op(1 - pinch, Rr(98, 80, 24, 8, 'dyn', 3)) + T(150, 92, 'ダイナミンがくびり切る', 'at sm', 'start');
    if (s === 3) o += `<ellipse cx="180" cy="190" rx="40" ry="26" class="endo"/>` + T(180, 228, '初期エンドソーム（受容体はリサイクル）', 'at sm');
    if (s === 0) o += T(200, 160, '受容体がリガンドと結合し、膜の一か所に集まる', 'at');
    if (s === 1) o += T(200, 160, 'クラスリンが集まり、被覆ピットがくぼむ', 'at');
  } else {
    o += `<path d="M260 230h100v-40h-100z" class="golgi"/>` + T(310, 248, 'ゴルジ体', 'at sm');
    const k = s === 4 ? ease(u) : 1;
    const vy = lerp(180, 96, k);
    if (s === 4) o += Cc(310, vy, 16, 'ves') + Cc(306, vy - 2, 3, 'cargo') + Cc(314, vy + 3, 3, 'cargo') + T(200, 160, '分泌小胞が細胞膜へ運ばれる（微小管とモーター）', 'at');
    if (s === 5) {
      const open = ease(u);
      o += P(`M${f1(294 - 10 * open)} 76 q16 ${f1(30 * (1 - open))} ${f1(32 + 20 * open)} 0`, 'meml');
      for (let j = 0; j < 4; j++) o += Cc(304 + j * 6, lerp(84, 30 + j * 6, open), 3, 'cargo');
      o += T(200, 160, 'SNARE が膜を融合させ、中身を細胞外へ放出（エキソサイトーシス）', 'at');
    }
  }
  return o;
}
// ---------------------------------------------------------------- 生化学
function enzyme(s, u) {
  let o = '';
  const ex = 150, ey = 120;
  const fit = s >= 1 ? (s === 1 ? ease(u) : 1) : 0;
  o += `<path d="M${ex - 60} ${ey + 40}V${ey - 30}h${f1(40 - 6 * fit)}l${f1(10 + 4 * fit)} 20h20l${f1(10 + 4 * fit)}-20h${f1(40 - 6 * fit)}v70z" class="enzb"/>` + T(ex, ey + 30, '酵素 E', 'at');
  const sx = s === 0 ? lerp(ex - 10, ex, ease(u)) : ex, sy = s === 0 ? lerp(30, ey - 30, ease(u)) : ey - 30;
  if (s <= 1) o += `<path d="M${f1(sx - 14)} ${f1(sy - 18)}h28l-6 18h-16z" class="sub"/>` + T(sx, sy - 24, '基質 S', 'at sm');
  if (s === 2) o += `<path d="M${ex - 14} ${ey - 48}h12l-4 18h-4zM${ex + 2} ${ey - 48}h12l-4 18h-4z" class="prod"/>` + T(ex, ey - 56, '遷移状態を安定化 → EP', 'at sm');
  if (s === 3) { const k = ease(u); o += `<path d="M${f1(ex - 14 - 50 * k)} ${f1(ey - 48 - 60 * k)}h12l-4 18h-4z" class="prod"/><path d="M${f1(ex + 2 + 50 * k)} ${f1(ey - 48 - 60 * k)}h12l-4 18h-4z" class="prod"/>` + T(ex, 20, '生成物 P が離れ、酵素は元に戻る', 'at sm'); }
  // エネルギー図（右）：触媒なし（破線）と酵素あり
  const gx = 270, gy = 50, gw = 120, gh = 140;
  o += Rr(gx, gy, gw, gh, 'gbox', 4) + T(gx + 4, gy - 6, '自由エネルギー', 'at sm', 'start');
  const curve = (h) => `M${gx + 6} ${gy + 90} C${gx + 40} ${gy + 90} ${gx + 50} ${gy + 90 - h} ${gx + 60} ${gy + 90 - h} S${gx + 80} ${gy + 110} ${gx + 114} ${gy + 110}`;
  o += P(curve(80), 'gnone') + P(curve(40), 'gline');
  const t = (s + u) / 4;
  const px = gx + 6 + 108 * t;
  o += Cc(px, gy + 90 - (t > 0.25 && t < 0.75 ? 40 * Math.sin((t - 0.25) / 0.5 * Math.PI) : 0) + (t > 0.75 ? 20 * (t - 0.75) / 0.25 : 0), 4, 'gdot');
  o += T(gx + 60, gy + 128, '破線：酵素なし', 'at sm');
  return o;
}
function atpsynthase(s, u) {
  let o = memb(130, 0, 400, 20);
  o += T(8, 120, '膜間腔（H⁺ が多い）', 'at sm', 'start') + T(8, 172, 'マトリックス', 'at sm', 'start');
  const rot = (s + u) * 120;
  // F₀：c リング（膜の中）・a サブユニット
  o += `<g transform="translate(200 140)"><ellipse rx="44" ry="12" class="cring"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = (i * 45 + rot) * Math.PI / 180; return `<circle cx="${f1(Math.cos(a) * 40)}" cy="${f1(Math.sin(a) * 9)}" r="5" class="csub"/>`; }).join('')}</g>`;
  o += Rr(248, 120, 18, 40, 'asub', 4) + T(276, 118, 'a', 'at sm', 'start');
  // γ 軸（回転）
  o += `<g transform="translate(200 175) rotate(${f1(Math.sin(rot * Math.PI / 180) * 12)})">${Rr(-4, -20, 8, 50, 'gamma', 3)}</g>`;
  // F₁：α₃β₃（β の状態 O, L, T が順に変わる）
  const states = ['O', 'L', 'T'];
  for (let i = 0; i < 3; i++) {
    const a = (i * 120 - 90) * Math.PI / 180, x = 200 + Math.cos(a) * 50, y = 215 + Math.sin(a) * 18;
    const st = states[(i + s) % 3];
    o += Cc(x, y, 18, `beta b-${st}`) + T(x, y + 4, `β${st}`, 'at sm');
  }
  // H⁺ の流れ
  const k = (u * 3) % 1;
  o += ion(258, lerp(100, 175, k), 'h');
  if (s === 0) o += T(330, 60, 'H⁺ が a サブユニットを通って c リングに結合', 'at');
  if (s === 1) o += T(330, 60, 'c リングと γ 軸が回転する', 'at');
  if (s === 2) o += T(330, 60, 'β サブユニットが O→L→T と形を変える', 'at');
  if (s === 3) o += T(330, 60, 'T で ADP + Pi → ATP。O で放出（1 回転 3 ATP）', 'at') + op(ease(u), Rr(270, 220, 40, 16, 'atp', 6) + T(290, 232, 'ATP', 'at sm'));
  return o;
}
function etc(s, u) {
  let o = memb(110, 0, 400, 26);
  o += T(8, 100, '膜間腔', 'at sm', 'start') + T(8, 160, 'マトリックス', 'at sm', 'start');
  const cx = [60, 140, 220, 300, 370];
  const names = ['I', 'II', 'III', 'IV', 'ATP合成酵素'];
  const pumps = [4, 0, 4, 2, 0];
  names.forEach((n, i) => { o += Rr(cx[i] - 20, 98, 40, 50, i === 4 ? 'atps' : 'cx', 8) + T(cx[i], 128, n, 'at sm'); });
  o += Cc(100, 130, 7, 'q') + T(100, 133, 'Q', 'at sm') + Cc(260, 96, 7, 'cytc') + T(260, 86, 'c', 'at sm');
  const e = (x, y) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="4" class="elec"/>`;
  const k = ease(u);
  if (s === 0) { o += T(60, 190, 'NADH → NAD⁺', 'at sm') + e(lerp(60, 100, k), lerp(170, 130, k)); }
  if (s === 1) { o += T(140, 190, 'FADH₂（コハク酸）→ Q', 'at sm') + e(lerp(140, 100, k), lerp(170, 130, k)); }
  if (s === 2) { o += e(lerp(100, 260, k), lerp(130, 96, k)); }
  if (s === 3) { o += e(lerp(260, 300, k), lerp(96, 130, k)) + T(300, 190, '½O₂ + 2H⁺ → H₂O', 'at sm'); }
  if (s < 4) { const i = [0, 1, 2, 3][s]; for (let j = 0; j < pumps[i]; j++) o += ion(cx[i] - 12 + j * 8, lerp(150, 72, k), 'h'); }
  if (s === 4) { for (let j = 0; j < 3; j++) o += ion(370, lerp(70, 160, (k + j / 3) % 1), 'h'); o += Rr(350, 180, 40, 16, 'atp', 6) + T(370, 192, 'ATP', 'at sm'); }
  const pumpedTot = [4, 4, 8, 10, 10][s];
  o += T(200, 240, `NADH 1 つあたり、くみ出した H⁺ の合計：${pumpedTot}`, 'at');
  return o;
}
// 代謝経路：一段ずつ進み、ATP・NADH の収支を数える。段階 i は 物質 i → 物質 i+1 の反応（酵素 rx[i]）
const GLY = { nodes: ['グルコース', 'G6P', 'F6P', 'F1,6BP', 'GAP+DHAP', 'GAP ×2', '1,3-BPG ×2', '3-PG ×2', '2-PG ×2', 'PEP ×2', 'ピルビン酸 ×2'],
  rx: [['ヘキソキナーゼ', { ATP: -1 }], ['ホスホグルコースイソメラーゼ', {}], ['ホスホフルクトキナーゼ-1（主な調節段階）', { ATP: -1 }], ['アルドラーゼ（C₆ → C₃ ×2）', {}],
    ['トリオースリン酸イソメラーゼ（DHAP → GAP）', {}], ['GAP 脱水素酵素（酸化とリン酸化）', { NADH: 2 }], ['ホスホグリセリン酸キナーゼ（基質レベルのリン酸化）', { ATP: 2 }],
    ['ホスホグリセリン酸ムターゼ', {}], ['エノラーゼ（脱水）', {}], ['ピルビン酸キナーゼ（基質レベルのリン酸化）', { ATP: 2 }]] };
const TCA = { nodes: ['オキサロ酢酸', 'クエン酸', 'イソクエン酸', '2-オキソグルタル酸', 'スクシニルCoA', 'コハク酸', 'フマル酸', 'リンゴ酸'],
  rx: [['クエン酸シンターゼ（＋アセチル CoA）', {}], ['アコニターゼ', {}], ['イソクエン酸脱水素酵素', { NADH: 1, CO2: 1 }], ['2-オキソグルタル酸脱水素酵素複合体', { NADH: 1, CO2: 1 }],
    ['スクシニル CoA シンテターゼ', { 'GTP(ATP)': 1 }], ['コハク酸脱水素酵素（複合体 II）', { FADH2: 1 }], ['フマラーゼ', {}], ['リンゴ酸脱水素酵素', { NADH: 1 }]] };
function pathway(P0, cycle) {
  const N = P0.nodes.length;
  const pos = (i) => cycle ? [200 + 112 * Math.cos(-Math.PI / 2 + i / N * 2 * Math.PI), 118 + 84 * Math.sin(-Math.PI / 2 + i / N * 2 * Math.PI)]
    : (i < 6 ? [36 + i * 66, 46] : [366 - (i - 6) * 66, 140]);
  return (s, u) => {
    let o = '';
    for (let i = 0; i < N; i++) {
      const [x, y] = pos(i), j = cycle ? (i + 1) % N : i + 1;
      if (j < N && (cycle || i < N - 1)) { const [x2, y2] = pos(j); const dx = x2 - x, dy = y2 - y, l = Math.hypot(dx, dy); o += A(x + dx / l * 34, y + dy / l * 14, x2 - dx / l * 34, y2 - dy / l * 14, i < s || (i === s && u > 0.5) ? 'aa on' : 'aa'); }
    }
    for (let i = 0; i < N; i++) {
      const [x, y] = pos(i);
      const on = i === s || i === (cycle ? (s + 1) % N : s + 1), done = i <= s;
      o += Rr(x - 32, y - 12, 64, 24, `met ${on ? 'on' : done ? 'done' : ''}`, 6) + T(x, y + 4, P0.nodes[i], 'at xs');
    }
    const [x1, y1] = pos(s), [x2, y2] = pos(cycle ? (s + 1) % N : s + 1);
    o += Cc(lerp(x1, x2, ease(u)), lerp(y1, y2, ease(u)) - 16, 5, 'gdot');
    const led = {};
    for (let i = 0; i <= s; i++) for (const [k, v] of Object.entries(P0.rx[i][1])) led[k] = (led[k] || 0) + v;
    o += T(200, cycle ? 236 : 196, `酵素：${P0.rx[s][0]}`, 'at');
    o += T(200, cycle ? 120 : 222, `ここまでの収支（${cycle ? 'アセチル CoA' : 'グルコース'} 1 分子あたり）　${Object.entries(led).map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`).join('　') || '—'}`, 'at sm');
    return o;
  };
}
// ---------------------------------------------------------------- 神経
function resting(s, u) {
  let o = memb(110, 0, 400, 24);
  o += T(8, 96, '細胞外：Na⁺ 多い', 'at sm', 'start') + T(8, 160, '細胞内：K⁺ 多い', 'at sm', 'start');
  o += Rr(110, 104, 20, 36, 'kch', 6) + T(120, 160, 'K⁺ 漏洩チャネル', 'at sm');
  for (let k = 0; k < 6; k++) o += ion(40 + k * 50, 70 + 8 * Math.sin(k), 'na');
  for (let k = 0; k < 6; k++) o += ion(40 + k * 50, 180 + 6 * Math.cos(k), 'k');
  if (s >= 0) { const k = s === 0 ? ease(u) : 1; o += ion(120, lerp(170, 80, k), 'k'); }
  if (s >= 1) { const k = s === 1 ? ease(u) : 1; o += op(k, T(330, 96, '+ + + +', 'at plus') + T(330, 160, '− − − −', 'at minus')); o += T(200, 220, s === 1 ? '出ていく K⁺ を電位差が押し戻すところで釣り合う（E_K ≈ −90 mV）' : '', 'at'); }
  if (s === 2) { o += Rr(250, 100, 36, 44, 'pump', 8) + T(268, 92, 'Na⁺/K⁺-ATPase', 'at sm'); const k = ease(u); o += ion(260, lerp(170, 70, k), 'na') + ion(276, lerp(70, 170, k), 'k') + T(200, 236, 'ATP 1 つで 3Na⁺ を外へ、2K⁺ を内へ：濃度差を保つ', 'at'); }
  return o;
}
let AP = null;
function apData() { if (!AP) AP = hhSim((t) => (t >= 1 && t < 2 ? 10 : 0), { tmax: 10, dt: 0.01, every: 2 }); return AP; }
const AP_T = [0, 1.6, 2.6, 3.4, 5.2, 10];   // 段階の境目の時刻（ms）
function action(s, u) {
  const D = apData();
  const t = lerp(AP_T[s], AP_T[s + 1], u);
  const i = Math.min(D.t.length - 1, Math.round(t / (D.t[1] - D.t[0])));
  const V = D.V[i], m = D.m[i], h = D.h[i], n = D.n[i];
  let o = memb(70, 0, 250, 24);
  o += T(8, 62, '細胞外', 'at sm', 'start') + T(8, 112, '細胞内', 'at sm', 'start');
  // Na⁺ チャネル：活性化ゲート m³、不活性化ゲート h
  const openNa = m ** 3, inact = 1 - h;
  o += Rr(70, 64, 30, 36, 'nach', 6) + T(85, 58, 'Na⁺', 'at sm');
  o += Rr(76 + 8 * openNa, 72, 18 - 16 * openNa, 6, 'gate', 2) + op(inact, Cc(85, 104, 7, 'ball'));
  o += Rr(160, 64, 30, 36, 'kch', 6) + T(175, 58, 'K⁺', 'at sm');
  o += Rr(166 + 8 * n ** 4, 84, 18 - 16 * n ** 4, 6, 'gate', 2);
  if (openNa * h > 0.05) o += op(Math.min(1, openNa * h * 3), ion(85, 40 + 70 * ((t * 2) % 1), 'na'));
  if (n ** 4 > 0.05) o += op(Math.min(1, n ** 4 * 3), ion(175, 110 - 70 * ((t * 2) % 1), 'k'));
  o += T(130, 140, `V = ${V.toFixed(0)} mV　m³h = ${(openNa * h).toFixed(2)}　n⁴ = ${(n ** 4).toFixed(2)}`, 'at sm');
  // グラフ（下）：V(t) を HH で計算したもの
  const gx = 20, gy = 160, gw = 360, gh = 80;
  const X = (tt) => gx + gw * tt / 10, Y = (v) => gy + gh - gh * (v + 90) / 140;
  let d = '';
  D.t.forEach((tt, k) => { d += (k ? 'L' : 'M') + f1(X(tt)) + ' ' + f1(Y(D.V[k])); });
  o += Rr(gx, gy - 4, gw, gh + 8, 'gbox', 4) + L(gx, Y(0), gx + gw, Y(0), 'ggrid') + T(gx + 2, Y(0) - 3, '0 mV', 'at xs', 'start') + T(gx + 2, Y(-65) + 10, '−65', 'at xs', 'start');
  o += P(d, 'gline') + L(X(t), gy - 4, X(t), gy + gh + 4, 'gcur') + Cc(X(t), Y(V), 4, 'gdot') + T(gx + gw - 2, gy - 8, 'ホジキン＝ハクスリー模型で計算（刺激 1〜2 ms）', 'at xs', 'end');
  // 右：コンダクタンスの棒
  const bx = 280;
  o += T(bx + 40, 30, 'コンダクタンス', 'at sm') + Rr(bx, 120 - D.gNa[i] / 120 * 80, 30, D.gNa[i] / 120 * 80, 'barna', 2) + Rr(bx + 50, 120 - D.gK[i] / 40 * 80, 30, D.gK[i] / 40 * 80, 'bark', 2) + T(bx + 15, 134, 'g_Na', 'at xs') + T(bx + 65, 134, 'g_K', 'at xs');
  return o;
}
function synaptic(s, u) {
  let o = '';
  o += P('M60 0V40C60 70 20 70 20 100C20 120 40 124 70 124H330C360 124 380 120 380 100C380 70 340 70 340 40V0', 'cell');
  o += Rr(30, 160, 340, 80, 'cell', 6) + L(120, 160, 280, 160, 'psd');
  o += T(200, 14, 'シナプス前終末', 'at sm') + T(200, 254, 'シナプス後細胞', 'at sm');
  const ves = [[150, 92], [190, 84], [230, 94], [170, 108]];
  o += Rr(100, 118, 12, 10, 'cach', 2) + Rr(290, 118, 12, 10, 'cach', 2);
  [[150, 160], [180, 160], [220, 160], [250, 160]].forEach(([x, y]) => { o += Rr(x - 5, y - 8, 10, 14, s >= 3 ? 'rec on' : 'rec', 2); });
  o += Rr(320, 116, 14, 12, 'trans', 3) + T(345, 112, '輸送体', 'at sm', 'start');
  const k = ease(u);
  if (s === 0) o += T(200, 54, '活動電位が終末に届く', 'at') + A(40, 20, 40, lerp(20, 80, k), 'aa on');
  if (s >= 1) { for (let j = 0; j < 3; j++) o += op(s === 1 ? k : 1, ion(106 + (j - 1) * 12, s === 1 ? lerp(140, 100, k) : 100, 'ca')); }
  ves.forEach(([x, y], j) => {
    if (j === 0 && s >= 2) {
      const yy = s === 2 ? lerp(y, 120, k) : 120;
      o += P(`M${x - 12} ${yy}a12 10 0 0 0 24 0`, 'ves');
      return;
    }
    o += Cc(x, y, 11, 'ves') + Cc(x - 3, y - 2, 2, 'nt') + Cc(x + 3, y + 3, 2, 'nt');
  });
  if (s >= 2) {
    const sp = s === 2 ? k : 1;
    for (let j = 0; j < 6; j++) {
      let x = 150 + (j - 2.5) * 10 * sp, y = 124 + 30 * sp;
      if (s >= 4) { const back = s === 4 ? k : 1; if (j >= 3) { x = lerp(x, 327, back); y = lerp(y, 122, back); } }
      if (s === 5 && j < 3) { o += op(1 - k, Cc(x, y, 2.6, 'nt')) + op(k, Cc(x - 2, y, 1.6, 'nt') + Cc(x + 3, y + 1, 1.6, 'nt')); continue; }
      o += Cc(x, y, 2.6, 'nt');
    }
  }
  if (s === 1) o += T(200, 54, '電位依存性 Ca²⁺ チャネルが開き、Ca²⁺ が流入', 'at');
  if (s === 2) o += T(200, 54, 'Ca²⁺ がシナプトタグミンに結合 → SNARE で開口放出', 'at');
  if (s === 3) o += T(200, 54, '受容体に結合し、イオンが流れてシナプス後電位', 'at') + ion(180, lerp(150, 200, k), 'na');
  if (s === 4) o += T(200, 54, '輸送体が伝達物質を回収（再取り込み）', 'at');
  if (s === 5) o += T(200, 54, '酵素による分解（例：アセチルコリンエステラーゼ）', 'at');
  return o;
}
// 段階ごとのグラフ（共通）
function stepGraph(x0, y0, w, h, n, s, u, fn, ticks, label) {
  const X = (t) => x0 + w * t / n, Y = (v) => y0 + h - h * (v - ticks[0]) / (ticks[ticks.length - 1] - ticks[0]);
  let d = '';
  for (let i = 0; i <= 120; i++) { const t = n * i / 120; d += (i ? 'L' : 'M') + f1(X(t)) + ' ' + f1(Y(fn(t))); }
  const tc = s + u;
  let o = Rr(x0, y0 - 4, w, h + 8, 'gbox', 4) + ticks.map(v => L(x0, Y(v), x0 + w, Y(v), 'ggrid') + T(x0 - 3, Y(v) + 3, v, 'at xs', 'end')).join('');
  o += P(d, 'gline') + L(X(tc), y0 - 4, X(tc), y0 + h + 4, 'gcur') + Cc(X(tc), Y(fn(tc)), 3.5, 'gdot');
  return o + T(x0, y0 - 10, label, 'at xs', 'start');
}

// ---------------------------------------------------------------- 発生・植物
// 誘導：シュペーマン＝マンゴルトの移植実験と、BMP を打ち消す分子のしくみ
const embryo = (cx, cy, r) => {
  const dy = r * 0.3, hw = Math.sqrt(Math.max(0, r * r - dy * dy));
  return Cc(cx, cy, r, 'cell') + P(`M${f1(cx - hw)} ${f1(cy + dy)}A${f1(r)} ${f1(r)} 0 0 0 ${f1(cx + hw)} ${f1(cy + dy)}Z`, 'sub');
};
function induction(s, u) {
  const t = ease(u);
  let o = '';
  if (s === 0) {
    o += embryo(130, 128, 74) + T(130, 222, '胞胚', 'at');
    const px = lerp(104, 170, t), py = lerp(66, 92, t);
    o += Cc(104, 66, 9, 'nuc') + op(t, Cc(px, py, 9, 'nuc'));
    o += A(116, 58, 168, 80);
    o += T(394, 96, '予定外胚葉を切り取って', 'at sm', 'end') + T(394, 112, '別の場所へ移すと、', 'at sm', 'end')
      + T(394, 128, '移した先の運命に従う', 'at sm', 'end') + T(394, 150, '＝まだ決定されていない', 'at', 'end');
  }
  if (s === 1) {
    o += embryo(160, 128, 74) + T(160, 222, '原腸胚のはじめ', 'at');
    o += op(t, Cc(228, 150, 8, 'cargo') + A(236, 150, 212, 136));
    o += op(t, T(246, 182, '原口背唇部', 'at sm', 'start') + T(246, 198, '（背側のへり）', 'at xs', 'start'));
    o += T(246, 120, '細胞が内側へ', 'at sm', 'start') + T(246, 136, '入り込みはじめる', 'at sm', 'start');
  }
  if (s === 2) {
    o += embryo(92, 130, 58) + T(92, 206, '提供する胚', 'at sm');
    o += embryo(300, 130, 58) + T(300, 206, '宿主の胚', 'at sm');
    const x = lerp(145, 254, t), y = lerp(147, 160, t) - 46 * Math.sin(Math.PI * t);
    o += Cc(145, 147, 8, 'cargo') + Cc(x, y, 8, 'cargo');
    o += T(200, 44, '原口背唇部を腹側へ移植する', 'at');
  }
  if (s === 3) {
    o += embryo(170, 128, 76);
    o += P(`M${f1(170 - 54)} 74A76 76 0 0 1 ${f1(170 + 54)} 74`, 'chromatin cB');
    o += T(170, 42, '一次の神経板（宿主）', 'at sm');
    o += op(t, P('M128 180A76 76 0 0 0 212 180', 'chromatin cB') + T(170, 226, '二次の神経板（宿主の細胞）', 'at sm'));
    o += op(t, Cc(170, 166, 8, 'cargo') + T(248, 166, '← 移植片は脊索に', 'at sm', 'start'));
    o += T(394, 112, '移植片は自分が変わるのでなく、', 'at sm', 'end') + T(394, 128, 'まわりの運命を変えた', 'at sm', 'end')
      + T(394, 150, '＝形成体', 'at', 'end');
  }
  if (s === 4) {
    o += T(200, 26, '外胚葉は放っておくと神経になる（既定モデル）', 'at');
    const org = 352, on = (i) => i >= 4 && t > 0.45;
    for (let i = 0; i < 5; i++) {
      const x = 54 + i * 62;
      o += Rr(x - 26, 158, 52, 36, on(i) ? 'nuc' : 'sub', 4);
      o += T(x, 210, on(i) ? '神経' : '表皮', 'at sm');
      if (!on(i)) o += Cc(x, lerp(104, 150, t), 7, 'trans');
      else o += Cc(x, 128, 7, 'chap');
    }
    o += Cc(org, 100, 13, 'cargo') + T(org, 80, '形成体', 'at sm');
    o += Cc(lerp(org - 14, 300, t), lerp(106, 128, t), 7, 'chap');
    o += Cc(26, 100, 7, 'trans') + T(38, 104, 'BMP', 'at sm', 'start') + Cc(26, 132, 7, 'chap') + T(38, 136, 'コーディン', 'at sm', 'start');
    o += T(200, 240, 'BMP が届けば表皮、コーディンが BMP を捕まえた側は神経', 'at sm');
  }
  return o;
}
// 蒸散流：根から葉まで、水ポテンシャルの差で引き上げられる水
function plantScene() {
  let o = Rr(0, 212, 400, 48, 'gbox', 0) + T(22, 238, '土', 'at sm');
  o += Rr(190, 76, 20, 136, 'cell', 3) + L(196, 76, 196, 212, 'al') + L(204, 76, 204, 212, 'al');
  o += P('M200 212L168 246M200 212L232 246M200 232L182 254M200 232L218 254', 'al');
  o += P('M194 86C150 56 112 64 106 82C112 100 158 98 194 86Z', 'prod');
  o += P('M206 86C250 56 288 64 294 82C288 100 242 98 206 86Z', 'prod');
  return o;
}
function transpiration(s, u) {
  const t = ease(u);
  let o = (s === 1 || s === 4) ? '' : plantScene();   // 拡大して見る段階は全体図を描かない
  if (s === 0) {
    for (let i = 0; i < 3; i++) o += Cc(lerp(150 + i * 26, 190 + i * 7, t), lerp(246 - i * 4, 220, t), 5, 'elec');
    o += A(120, 240, 164, 232) + A(286, 240, 236, 232);
    o += T(70, 206, '土　Ψ = −0.3 MPa', 'at sm', 'start') + T(240, 196, '根　Ψ = −0.6 MPa', 'at sm', 'start');
    o += T(200, 36, '水は Ψ の高い土から、低い根へ入る', 'at');
  }
  if (s === 1) {
    o += T(200, 30, '内皮のカスパリー線で、必ず細胞膜を通らされる', 'at') + T(200, 52, '根の内皮（拡大）', 'at sm');
    const y0 = 86, w = 64, st = 70;
    for (let i = 0; i < 4; i++) o += Rr(56 + i * st, y0, w, 58, 'cell', 3);
    for (let i = 1; i < 4; i++) o += L(56 + i * st - 3, y0, 56 + i * st - 3, y0 + 58, 'psd');
    o += T(200, 206, 'カスパリー線（ろう質の帯）', 'at sm') + A(200, 192, 196, y0 + 64);
    o += Cc(lerp(20, 128, t), y0 + 29, 6, 'elec');
    o += T(14, y0 - 14, 'すき間を通ってきた水も　→', 'at sm', 'start');
    o += T(200, 232, 'ここで必ず細胞膜を通るので、何を通すかを選べる', 'at sm');
  }
  if (s === 2) {
    for (let i = 0; i < 4; i++) {
      const y = 206 - ((t + i * 0.25) % 1) * 120;
      o += Cc(200, y, 5, 'elec');
    }
    o += A(236, 200, 236, 110) + T(244, 154, '張力で引かれる', 'at sm', 'start');
    o += T(104, 140, '水分子どうしの', 'at sm', 'start') + T(104, 156, '水素結合（凝集力）で', 'at sm', 'start') + T(104, 172, '水柱が切れない', 'at sm', 'start');
    o += T(200, 36, '道管を水柱のまま上がる', 'at');
  }
  if (s === 3) {
    o += Cc(252, 104, 7, 'phago') + Cc(268, 104, 7, 'phago');
    for (let i = 0; i < 3; i++) o += op(1 - t * 0.3, Cc(260 + (i - 1) * 14, lerp(100, 56, (t + i * 0.3) % 1), 4, 'elec'));
    o += T(200, 36, '葉で蒸発し、気孔から大気へ出る', 'at');
    o += T(316, 112, '気孔', 'at sm', 'start');
    o += T(60, 130, '葉　Ψ = −1.5 MPa', 'at sm', 'start') + T(60, 150, '大気　Ψ < −100 MPa', 'at sm', 'start');
  }
  if (s === 4) {
    o += T(200, 30, '乾くとアブシシン酸がはたらき、気孔が閉じる', 'at') + T(200, 52, '気孔（拡大）', 'at sm');
    const gap = lerp(18, 2, t), cy = 126;
    o += P(`M148 ${f1(cy)}C170 ${f1(cy - 34)} 230 ${f1(cy - 34)} 252 ${f1(cy)}C230 ${f1(cy - gap)} 170 ${f1(cy - gap)} 148 ${f1(cy)}Z`, 'phago');
    o += P(`M148 ${f1(cy)}C170 ${f1(cy + 34)} 230 ${f1(cy + 34)} 252 ${f1(cy)}C230 ${f1(cy + gap)} 170 ${f1(cy + gap)} 148 ${f1(cy)}Z`, 'phago');
    o += T(200, cy + 56, '孔辺細胞', 'at sm');
    o += ion(lerp(186, 112, t), lerp(cy - 14, cy - 46, t), 'k') + ion(lerp(214, 288, t), lerp(cy + 14, cy + 46, t), 'k');
    o += Cc(60, 70, 8, 'nt') + T(74, 74, 'アブシシン酸', 'at sm', 'start');
    o += T(200, 204, 'K⁺ が出る → 水が抜ける → 膨圧が下がる → 閉じる', 'at sm');
    o += T(200, 228, '水は守れるが、CO₂ も入らなくなる', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- 免疫・ウイルス
// T 細胞：胸腺での正と負の選択、末梢での 2 つの合図、ヘルパーとキラー
const tcr = (x, y, cls = 'rec', k = 0) => `<path d="M${f1(x - 7)} ${f1(y)}L${f1(x - 7)} ${f1(y - 8 - k)}L${f1(x)} ${f1(y - 13 - k)}L${f1(x + 7)} ${f1(y - 8 - k)}L${f1(x + 7)} ${f1(y)}Z" class="${cls}"/>`;
const mhcp = (x, y, cls = 'enz') => Rr(x - 9, y, 18, 10, cls, 2) + Cc(x, y - 4, 4, 'cargo');
function tcellanim(s, u) {
  const t = ease(u);
  let o = '';
  if (s === 0) {
    o += Rr(24, 96, 86, 60, 'sub', 6) + T(67, 172, '骨髄', 'at sm');
    o += P('M250 86C300 86 330 118 330 140C330 168 296 190 250 190C214 190 196 164 196 138C196 112 214 86 250 86Z', 'cell');
    o += T(264, 206, '胸腺', 'at sm');
    o += A(118, 126, 190, 132);
    const x = lerp(120, 240, t);
    o += Cc(x, lerp(126, 138, t), 11, 'phago') + tcr(x, lerp(115, 127, t));
    o += T(200, 42, '骨髄でできた前駆細胞が胸腺に入る', 'at');
    o += T(200, 236, 'ここで試験を受けてから体じゅうへ出ていく', 'at sm');
  }
  if (s === 1) {
    o += T(200, 40, '1 個ずつ違う受容体（TCR）をつくる', 'at');
    for (let i = 0; i < 4; i++) {
      const x = 70 + i * 87, k = [0, 4, 1, 6][i];
      o += Cc(x, 140, 22, 'phago') + op(t, tcr(x, 118, 'rec', k));
    }
    o += T(200, 196, '何に結合するかは偶然で決まる', 'at sm');
    o += T(200, 220, 'このあと「使えるか」「危なくないか」を胸腺で確かめる', 'at sm');
  }
  if (s === 2 || s === 3) {
    const neg = s === 3;
    o += T(200, 36, neg ? '負の選択：自己に強く結合するものを除く' : '正の選択：MHC に弱く結合できたものが残る', 'at');
    const fates = neg ? ['ok', 'die', 'ok'] : ['die', 'ok', 'ok'];
    const labs = neg ? ['弱く結合', '強く結合', '弱く結合'] : ['結合できない', '弱く結合', '弱く結合'];
    for (let i = 0; i < 3; i++) {
      const x = 76 + i * 124, dead = fates[i] === 'die';
      o += mhcp(x, 160, 'enz') + T(x, 190, 'MHC ＋ 自己のペプチド', 'at xs');
      o += op(dead ? 1 - 0.55 * t : 1, Cc(x, 104, 22, 'phago') + tcr(x, 150, 'rec', 8));
      o += T(x, 212, labs[i], 'at sm');
      if (dead) o += op(t, T(x, 82, '×', 'at') + T(x, 236, 'アポトーシス', 'at xs'));
      else o += op(t, T(x, 82, '○', 'at') + T(x, 236, '生き残る', 'at xs'));
    }
    o += T(200, 58, neg ? 'AIRE が体じゅうのタンパク質を胸腺で提示する' : '9 割以上がここで消える', 'at sm');
  }
  if (s === 4) {
    o += T(200, 34, '末梢：合図 1 だけでは動かない', 'at');
    for (let i = 0; i < 2; i++) {
      const x = 104 + i * 192, both = i === 1;
      o += Rr(x - 44, 150, 88, 44, 'cell', 6) + T(x, 212, both ? '危険を感じた提示細胞' : 'ふつうの提示細胞', 'at xs');
      o += mhcp(x - 20, 140, 'enz');
      if (both) o += Rr(x + 12, 140, 16, 10, 'rec on', 2);
      o += Cc(x, 86, 22, 'phago') + tcr(x - 20, 108);
      if (both) o += Rr(x + 12, 100, 16, 10, 'rec', 2);
      o += op(t, T(x, 236, both ? '活性化して増える' : 'アネルギー（反応しなくなる）', 'at sm'));
    }
    o += T(104, 62, '合図 1 のみ', 'at sm') + T(296, 62, '合図 1 ＋ 2（B7–CD28）', 'at sm');
  }
  if (s === 5) {
    o += T(200, 32, 'ヘルパーは指揮し、キラーは壊す', 'at');
    o += Cc(96, 92, 22, 'phago') + T(96, 62, 'CD4 ヘルパー', 'at sm') + T(96, 124, 'MHC クラス II を見る', 'at xs');
    o += Cc(296, 92, 22, 'nuc') + T(296, 62, 'CD8 キラー', 'at sm') + T(296, 124, 'MHC クラス I を見る', 'at xs');
    o += A(96, 140, 96, 170) + Rr(52, 176, 88, 38, 'cell', 6) + T(96, 200, 'B 細胞・貪食細胞', 'at sm') + T(96, 232, 'サイトカインで動かす', 'at xs');
    o += A(296, 140, 296, 170) + Rr(252, 176, 88, 38, 'cell', 6) + T(296, 200, '感染した細胞', 'at sm');
    for (let i = 0; i < 3; i++) o += op(t, Cc(lerp(296, 268 + i * 28, t), lerp(150, 182, t), 4, 'cargo'));
    o += op(t, T(296, 232, 'パーフォリン・グランザイムで壊す', 'at xs'));
  }
  return o;
}
// ウイルス：吸着から放出まで、そして溶原
function viralCycle(s, u) {
  const t = ease(u);
  let o = '';
  const host = (bx = 0) => Rr(90 + bx, 96, 220, 110, 'cell', 14);
  const phage = (x, y, k = 1) => Rr(x - 11, y - 22, 22, 16, 'enz', 3) + L(x, y - 6, x, y + 6, 'al')
    + L(x - 8, y + 6 + 6 * k, x, y + 6, 'al') + L(x + 8, y + 6 + 6 * k, x, y + 6, 'al');
  if (s === 0) {
    o += host() + T(200, 226, '宿主の細胞', 'at sm');
    o += phage(200, lerp(62, 84, t));
    for (let i = 0; i < 3; i++) o += Rr(160 + i * 40 - 8, 90, 16, 8, 'rec', 2);
    o += T(200, 30, '受容体に結合できる細胞にだけ入れる', 'at');
    o += T(200, 248, '鍵と鍵穴の関係が宿主域と組織指向性を決める', 'at sm');
  }
  if (s === 1) {
    o += host() + phage(200, 78, 0.2);
    o += P(`M200 90C200 110 ${f1(lerp(200, 170, t))} ${f1(lerp(110, 130, t))} ${f1(lerp(200, 150, t))} ${f1(lerp(110, 150, t))}`, 'st1');
    o += T(200, 36, 'ゲノムを入れ、宿主の仕組みを乗っ取る', 'at');
    o += op(t, T(200, 176, '初期の遺伝子 → 宿主の合成を止める', 'at sm'));
    o += T(200, 240, '材料も装置も借り物', 'at sm');
  }
  if (s === 2) {
    o += host();
    const n = 1 + Math.floor(t * 5.99);
    for (let i = 0; i < n; i++) o += P(`M${f1(120 + (i % 3) * 62)} ${f1(126 + Math.floor(i / 3) * 44)}c12 -10 26 10 38 0`, 'st1');
    for (let i = 0; i < n; i++) o += Rr(126 + (i % 3) * 62, 148 + Math.floor(i / 3) * 40, 18, 12, 'enz', 2);
    o += T(200, 36, 'ゲノムが複製され、外殻の部品もつくられる', 'at');
    o += T(200, 240, 'この間に細胞を壊しても粒子は見つからない（暗黒期）', 'at sm');
  }
  if (s === 3) {
    o += op(1 - t, host());
    o += T(200, 36, '組み立てて、細胞を壊して出る（溶菌）', 'at');
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.1 + i * 0.26), r = lerp(10, 92, t);
      o += phage(200 + Math.cos(a) * r * 1.5, 150 - Math.sin(a) * r * 0.8, 1);
    }
    o += T(200, 244, '一度に出る数をバーストサイズという', 'at sm');
  }
  if (s === 4) {
    o += T(200, 32, '溶原：ゲノムに組み込まれて待つ', 'at');
    o += Rr(40, 76, 150, 86, 'cell', 12) + Rr(214, 76, 150, 86, 'cell', 12);
    o += L(56, 120, 174, 120, 'st1') + L(230, 120, 348, 120, 'st1');
    o += Rr(104, 114, 26, 12, 'enz', 2) + Rr(278, 114, 26, 12, 'enz', 2);
    o += T(115, 170, 'プロファージ', 'at sm') + T(289, 170, '分裂しても一緒に複製される', 'at xs');
    o += A(190, 110, 212, 110);
    o += op(t, T(200, 206, '↓ DNA が傷つくなどで誘発されると', 'at sm') + T(200, 230, '溶菌の道へ切り替わる', 'at sm'));
  }
  return o;
}
// 抗体：V(D)J 組換え・親和性成熟・クラススイッチ
function vdj(s, u) {
  const t = ease(u);
  let o = '';
  const seg = (x, y, w, cls, lab) => Rr(x, y, w, 16, cls, 2) + (lab ? T(x + w / 2, y + 12, lab, 'at xs') : '');
  const line = (y) => L(20, y + 8, 380, y + 8, 'chain');
  if (s === 0) {
    o += T(200, 40, '生殖細胞系列：部品が並んでいる', 'at') + line(96);
    for (let i = 0; i < 5; i++) o += seg(26 + i * 26, 96, 20, 'exon e1', 'V');
    for (let i = 0; i < 3; i++) o += seg(186 + i * 24, 96, 18, 'cargo', 'D');
    for (let i = 0; i < 3; i++) o += seg(266 + i * 22, 96, 16, 'exon e2', 'J');
    o += seg(344, 96, 30, 'sub', 'C');
    o += T(90, 148, 'V：数十〜百', 'at sm') + T(210, 148, 'D：20 ほど', 'at sm') + T(300, 148, 'J：6 ほど', 'at sm');
    o += T(200, 196, 'すべての細胞がこの同じ並びを受け継ぐ', 'at sm');
  }
  if (s === 1) {
    o += T(200, 40, 'RAG が切って D と J をつなぐ', 'at') + line(96);
    for (let i = 0; i < 5; i++) o += seg(26 + i * 26, 96, 20, 'exon e1', 'V');
    o += seg(186, 96, 18, 'cargo', 'D');
    o += op(1 - t, seg(210, 96, 18, 'cargo', 'D') + seg(234, 96, 18, 'cargo', 'D') + seg(266, 96, 16, 'exon e2', 'J'));
    o += seg(lerp(288, 210, t), 96, 16, 'exon e2', 'J');
    o += seg(344, 96, 30, 'sub', 'C');
    o += Cc(lerp(240, 206, t), 76, 10, 'enz') + T(lerp(240, 206, t), 62, 'RAG', 'at xs');
    o += T(200, 160, '間の DNA は捨てられ、もとには戻らない', 'at sm');
    o += T(200, 196, 'DNA そのものが書き換わる数少ない例', 'at sm');
  }
  if (s === 2) {
    o += T(200, 40, 'V をつなぎ、継ぎ目で多様性を増やす', 'at') + line(96);
    o += op(1 - t, seg(26, 96, 20, 'exon e1', 'V') + seg(52, 96, 20, 'exon e1', 'V') + seg(78, 96, 20, 'exon e1', 'V'));
    o += seg(lerp(104, 150, t), 96, 20, 'exon e1', 'V');
    o += seg(186, 96, 18, 'cargo', 'D') + seg(210, 96, 16, 'exon e2', 'J') + seg(344, 96, 30, 'sub', 'C');
    o += op(t, Cc(176, 104, 5, 'hyd') + Cc(182, 104, 5, 'hyd') + T(176, 76, 'N 領域（足し引き）', 'at xs'));
    o += T(200, 160, '組み合わせの数より、継ぎ目の方が多様性を生む', 'at sm');
    o += T(200, 196, '読み枠がずれた細胞は死ぬ', 'at sm');
  }
  if (s === 3) {
    o += T(200, 36, '重鎖と軽鎖を組み合わせる', 'at');
    const y = 150, w = lerp(0, 1, t);
    o += P(`M200 ${f1(y)}L200 ${f1(y - 34)}`, 'chain') + Rr(192, y, 16, 44, 'sub', 3);
    o += P(`M200 ${f1(y - 34)}L${f1(200 - 46 * w)} ${f1(y - 70 * w)}M200 ${f1(y - 34)}L${f1(200 + 46 * w)} ${f1(y - 70 * w)}`, 'chain');
    o += op(t, Rr(200 - 60, y - 84, 26, 16, 'exon e1', 2) + Rr(200 + 34, y - 84, 26, 16, 'exon e1', 2));
    o += op(t, Rr(200 - 72, y - 92, 20, 14, 'exon e2', 2) + Rr(200 + 52, y - 92, 20, 14, 'exon e2', 2));
    o += T(100, 108, '軽鎖', 'at sm') + T(300, 108, '軽鎖', 'at sm') + T(234, 176, '重鎖', 'at sm');
    o += T(200, 214, '全体で 10¹¹ 通りを超える。1 細胞は 1 種類だけつくる', 'at sm');
  }
  if (s === 4) {
    o += T(200, 36, '胚中心：可変部に変異が入り、強いものが選ばれる', 'at');
    for (let i = 0; i < 4; i++) {
      const x = 70 + i * 87, strong = i >= 2;
      o += Cc(x, 118, 22, strong ? 'phago' : 'cell');
      for (let k = 0; k < (strong ? 3 : 1); k++) o += op(t, Cc(x - 8 + k * 8, 100, 3, 'cargo'));
      o += T(x, 158, strong ? '強く結合' : '弱い', 'at sm');
      o += op(t, T(x, 182, strong ? '増える' : '消える', 'at xs'));
    }
    o += T(200, 220, '応答が進むほど抗体は強くなる（親和性成熟）', 'at sm');
  }
  if (s === 5) {
    o += T(200, 36, 'クラススイッチ：定常部だけ取り替える', 'at');
    for (let i = 0; i < 2; i++) {
      const x = 118 + i * 164, after = i === 1;
      const cls = after ? 'prod' : 'sub';
      const g = Rr(x - 8, 120, 16, 40, cls, 3) + P(`M${f1(x)} 120L${f1(x - 40)} 86M${f1(x)} 120L${f1(x + 40)} 86`, 'chain')
        + Rr(x - 54, 72, 24, 15, 'exon e1', 2) + Rr(x + 30, 72, 24, 15, 'exon e1', 2)
        + T(x, 182, after ? 'IgG（血中・胎盤を通る）' : 'IgM（最初に出る）', 'at sm');
      o += after ? op(t, g) : g;
    }
    o += op(t, A(214, 134, 250, 134));
    o += T(200, 220, '抗原を見る部分は変わらない。どこではたらくかだけが変わる', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- 遺伝学・クロマチン
// RNA 干渉：二本鎖 RNA からガイド鎖へ、切るか止めるか
function rnai(s, u) {
  const t = ease(u);
  let o = '';
  const ds = (x1, x2, y) => ladder(x1, x2, y, y + 18, 'rna', 'rna');
  if (s === 0) {
    o += T(200, 34, '細胞に「ふだんは無い形」が現れる', 'at');
    o += ds(120, 290, 120);
    o += T(200, 166, '二本鎖 RNA', 'at sm');
    o += T(200, 206, 'ウイルスの複製中間体・トランスポゾン・', 'at sm');
    o += T(200, 228, '折り返して対合した転写産物（miRNA の前駆体）', 'at sm');
  }
  if (s === 1) {
    o += T(200, 34, 'ダイサーが 21〜23 塩基に切りそろえる', 'at');
    const n = 1 + Math.floor(t * 2.99);
    for (let i = 0; i < 3; i++) {
      const gap = i < n ? 8 : 0;
      o += ds(110 + i * 62 + gap, 162 + i * 62, 120);
    }
    o += Cc(lerp(104, 296, t), 102, 13, 'enz') + T(lerp(104, 296, t), 84, 'ダイサー', 'at xs');
    o += T(200, 180, '両端に 2 塩基の突出が残る', 'at sm');
    o += T(200, 216, 'この突出が「次の装置へ渡す目印」になる', 'at sm');
  }
  if (s === 2) {
    o += T(200, 34, 'RISC に組み込み、片方の鎖だけ残す', 'at');
    o += Cc(200, 130, 42, 'phago') + T(200, 136, 'RISC', 'at sm') + T(200, 114, 'Argonaute', 'at xs');
    o += L(166, 150, 234, 150, 'rna') + T(258, 154, 'ガイド鎖', 'at sm', 'start');
    o += op(t, L(lerp(180, 104, t), lerp(162, 206, t), lerp(240, 164, t), lerp(162, 206, t), 'rna'));
    o += op(t, T(134, 228, '捨てられる鎖', 'at sm'));
    o += T(200, 60, '末端の結合が弱い方の鎖が残る', 'at sm');
  }
  if (s === 3) {
    o += T(200, 34, '完全に合えば、その 1 か所を切る', 'at');
    o += Cc(136, 112, 30, 'phago') + L(118, 134, 154, 134, 'rna');
    const cut = t > 0.5;
    o += L(30, 150, cut ? 186 : 370, 150, 'rna') + (cut ? L(lerp(186, 214, t), 150, 370, 150, 'rna') : '');
    for (let i = 0; i < 6; i++) o += L(120 + i * 12, 142, 120 + i * 12, 148, 'rung');
    o += T(200, 186, cut ? '切られた mRNA は速やかに分解される' : 'mRNA（標的）', 'at sm');
    o += T(200, 222, '植物や siRNA の多くはこの道', 'at sm');
  }
  if (s === 4) {
    o += T(200, 34, '部分的に合うだけなら、切らずに止める', 'at');
    o += Cc(120, 114, 28, 'phago') + L(104, 134, 136, 134, 'rna');
    o += L(30, 150, 370, 150, 'rna');
    for (let i = 0; i < 4; i++) o += L(108 + i * 10, 142, 108 + i * 10, 148, 'rung');
    o += T(120, 80, '種配列（2〜8 番目）', 'at xs');
    o += op(1 - t, Cc(250, 136, 16, 'ribo') + T(250, 108, 'リボソーム', 'at xs'));
    o += op(t, T(250, 120, '翻訳が進まない', 'at sm'));
    o += T(200, 192, 'ポリ A 鎖が短くなり、分解も早まる', 'at sm');
    o += T(200, 224, '1 つの miRNA が何百もの遺伝子を加減できる', 'at sm');
  }
  if (s === 5) {
    o += T(200, 34, '道具として使う：ノックダウン', 'at');
    for (let i = 0; i < 2; i++) {
      const x = 118 + i * 164, kd = i === 1;
      o += Rr(x - 46, 140, 92, kd ? 26 : 64, 'prod', 4);
      o += T(x, 226, kd ? 'ノックダウン' : '野生型', 'at sm');
      o += T(x, 246, kd ? '量が減る（加減できる）' : 'mRNA の量', 'at xs');
    }
    o += T(200, 74, '遺伝子を壊すのではなく、mRNA を減らす', 'at sm');
    o += T(200, 104, '必須の遺伝子も調べられるが、効き方は一定でない', 'at sm');
  }
  return o;
}
// クロマチン：2 m を核に収め、必要なところだけ開ける
function chromatin(s, u) {
  const t = ease(u);
  let o = '';
  const bead = (x, y, cls = 'nuc') => Cc(x, y, 13, cls);
  if (s === 0) {
    o += T(200, 36, '二重らせん：直径 2 nm', 'at');
    o += ladder(40, 360, 120, 142);
    o += T(200, 186, 'ヒト 1 細胞の DNA をつなぐと約 2 m', 'at sm');
    o += T(200, 218, 'これを直径 10 μm ほどの核に収める', 'at sm');
  }
  if (s === 1) {
    o += T(200, 34, 'ヌクレオソーム：ビーズとひも', 'at');
    for (let i = 0; i < 4; i++) {
      const x = 76 + i * 83;
      o += L(x - 41, 120, x + 41, 120, 'st1');
      o += op(t, bead(x, 120) + P(`M${f1(x - 16)} 112A16 10 0 1 0 ${f1(x + 16)} 112`, 'st2'));
    }
    o += T(200, 170, 'ヒストン八量体（H2A・H2B・H3・H4 が 2 つずつ）', 'at sm');
    o += T(200, 200, '147 塩基対が約 1.65 回巻く', 'at sm');
    o += T(200, 230, 'ヒストンの正電荷と DNA の負電荷が引き合う', 'at sm');
  }
  if (s === 2) {
    o += T(200, 34, 'コヒーシンが送り込んでループをつくる', 'at');
    const w = lerp(18, 60, t);
    for (let i = 0; i < 2; i++) {
      const x = 110 + i * 180;
      o += P(`M${f1(x - w)} 150C${f1(x - w)} 80 ${f1(x + w)} 80 ${f1(x + w)} 150`, 'st1');
      o += Cc(x, 150, 11, 'cring');
    }
    o += L(20, 150, 380, 150, 'st1');
    o += T(110, 184, 'コヒーシン', 'at xs') + T(290, 184, 'コヒーシン', 'at xs');
    o += Rr(192, 142, 16, 16, 'cargo', 2) + T(200, 182, 'CTCF', 'at xs');
    o += T(200, 220, '30 nm 繊維は、生きた核の中でははっきりしない', 'at sm');
  }
  if (s === 3) {
    o += T(200, 34, '分裂期：コンデンシンで 1 万分の 1 に', 'at');
    const len = lerp(344, 110, t), amp = lerp(7, 32, t), x0 = 200 - len / 2, n = 8;
    let d = `M${f1(x0)} 140`;
    for (let i = 1; i <= n; i++) d += `Q${f1(x0 + len * (i - 0.5) / n)} ${f1(140 + (i % 2 ? -amp : amp))} ${f1(x0 + len * i / n)} 140`;
    o += P(d, 'chromatin cA');
    o += op(t, Cc(200, 140, 7, 'cen') + T(200, 196, '動原体', 'at xs'));
    o += T(200, 228, 'この形では読めないが、分け損ねずに運べる', 'at sm');
  }
  if (s === 4) {
    o += T(200, 32, '修飾で開け閉めする', 'at');
    for (let i = 0; i < 4; i++) o += bead(72 + i * 32, 110, 'nuc') + op(t, Cc(72 + i * 32, 92, 5, 'hyd'));
    o += T(136, 150, 'アセチル化（HAT）', 'at sm') + T(136, 174, '緩んで読める', 'at sm');
    for (let i = 0; i < 4; i++) o += bead(252 + i * 22, 110, 'nuc dense');
    o += op(t, Cc(292, 86, 7, 'chap') + T(292, 72, 'HP1', 'at xs'));
    o += T(290, 150, 'H3K9 のメチル化', 'at sm') + T(290, 174, '閉じて読めない', 'at sm');
    o += T(200, 220, 'DNA の配列は変わらないのに、読めるかどうかが変わる', 'at sm');
  }
  return o;
}
// 相補性検定：F1 の見た目で「同じ遺伝子か」を決める
function complementation(s, u) {
  const t = ease(u);
  let o = '';
  const geno = (x, y, top, bot, cls = 'cell') => Rr(x - 44, y, 88, 40, cls, 5) + T(x, y + 17, top, 'at sm') + T(x, y + 34, bot, 'at sm');
  const plant = (x, y, ok) => Cc(x, y, 16, ok ? 'prod' : 'cell') + T(x, y + 34, ok ? '野生型' : '変異型', 'at sm');
  if (s === 0) {
    o += T(200, 32, '同じ見た目の劣性変異体を掛け合わせる', 'at');
    o += plant(110, 80, false) + plant(290, 80, false);
    o += geno(110, 136, 'a a', '＋ ＋') + geno(290, 136, '？ ？', '？ ？');
    o += T(200, 118, '×', 'at');
    o += T(200, 212, '同じ遺伝子の変異か、別の遺伝子の変異かを決めたい', 'at sm');
    o += T(200, 240, '見るのは F1 だけでよい', 'at sm');
  }
  if (s === 1) {
    o += T(200, 32, '別の遺伝子なら F1 は野生型（相補した）', 'at');
    o += geno(96, 70, 'a a', 'B B') + geno(304, 70, 'A A', 'b b');
    o += A(130, 116, 186, 140) + A(270, 116, 214, 140);
    o += op(t, geno(200, 146, 'A a', 'B b') + Cc(152, 166, 8, 'prod'));
    o += op(t, T(200, 212, 'A も B も正常なものを 1 つずつ持つ', 'at sm'));
    o += op(t, T(200, 240, '両方のはたらきがそろう → 野生型', 'at'));
  }
  if (s === 2) {
    o += T(200, 32, '同じ遺伝子なら F1 も変異型（相補しない）', 'at');
    o += geno(96, 70, 'a¹ a¹', 'B B') + geno(304, 70, 'a² a²', 'B B');
    o += A(130, 116, 186, 140) + A(270, 116, 214, 140);
    o += op(t, geno(200, 146, 'a¹ a²', 'B B', 'cell'));
    o += op(t, T(200, 212, 'A の正常な対立遺伝子を 1 つも持たない', 'at sm'));
    o += op(t, T(200, 240, '相補しないものをまとめた群の数＝遺伝子の数', 'at sm'));
  }
  if (s === 3) {
    o += T(200, 30, '使える条件と、判定を誤る場合', 'at');
    o += T(200, 60, 'どちらも劣性で、別々に生じた変異であること', 'at sm');
    o += Rr(28, 92, 160, 70, 'cell', 6) + T(108, 116, '優性阻害', 'at sm');
    o += Cc(88, 140, 11, 'prod') + Cc(128, 140, 11, 'cargo') + L(99, 140, 117, 140, 'chain');
    o += T(108, 180, '変異したサブユニットが', 'at xs') + T(108, 196, '正常なものを巻き添えにする', 'at xs');
    o += Rr(212, 92, 160, 70, 'cell', 6) + T(292, 116, '分子内相補', 'at sm');
    o += Cc(272, 140, 11, 'sub') + Cc(312, 140, 11, 'sub') + L(283, 140, 301, 140, 'chain');
    o += T(292, 180, '同じ遺伝子でも壊れた場所が', 'at xs') + T(292, 196, '違えば補い合うことがある', 'at xs');
    o += T(200, 232, 'どちらも「F1 の見た目」からの推論を誤らせる', 'at sm');
  }
  if (s === 4) {
    o += T(200, 32, '相補と上位（エピスタシス）は別の問い', 'at');
    o += Rr(24, 70, 164, 120, 'cell', 8) + T(106, 100, '相補性検定', 'at') + T(106, 130, '同じ遺伝子か', 'at sm');
    o += T(106, 158, '見るもの：F1', 'at sm') + T(106, 180, '前提：劣性', 'at sm');
    o += Rr(212, 70, 164, 120, 'cell', 8) + T(294, 100, 'エピスタシス', 'at') + T(294, 130, 'どちらが先か', 'at sm');
    o += T(294, 158, '見るもの：二重変異体', 'at sm') + T(294, 180, '前提：同じ経路', 'at sm');
    o += T(200, 224, '問いが違うので、使う交配も見るものも違う', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- 腎臓
// 対向流増幅：下りと上りが逆向きだから、小さな差が縦に積み上がる
function countercurrent(s, u) {
  const t = ease(u);
  const TOP = 86, BOT = 214, XD = 168, XA = 216;   // 下行脚・上行脚
  let o = '';
  const loop = (hi) => L(XD, TOP, XD, BOT - 12, hi === 'd' ? 'st1' : 'al')
    + L(XA, TOP, XA, BOT - 12, hi === 'a' ? 'newst' : 'al')
    + P(`M${XD} ${f1(BOT - 12)}A24 24 0 0 0 ${XA} ${f1(BOT - 12)}`, hi === 'd' ? 'st1' : 'al');
  const scale = (on) => {
    let g = T(40, TOP - 14, '髄質の浸透圧', 'at xs');
    const v = ['300', '600', '900', '1200'];
    for (let i = 0; i < 4; i++) {
      const y = TOP + 8 + i * 34;
      g += Rr(20, y, 60, 26, 'met' + (on && t > i * 0.25 ? ' on' : ''), 3) + T(50, y + 18, v[i] + ' mOsm', 'at xs');
    }
    return g;
  };
  if (s === 0) {
    o += T(200, 34, '糸球体で血漿の約 1/5 を濾し出す', 'at');
    o += Cc(96, 110, 26, 'cell') + P('M80 102c10 -8 22 8 32 0c10 -8 22 8 32 0', 'st2') + T(96, 70, '糸球体', 'at sm');
    o += A(126, 122, 168, 140) + loop();
    for (let i = 0; i < 3; i++) o += Cc(lerp(120, 168, (t + i * 0.33) % 1), lerp(118, 140, (t + i * 0.33) % 1), 4, 'elec');
    o += T(300, 110, '1 日に 180 L', 'at sm') + T(300, 134, '大きさと電荷でふるい分ける', 'at xs');
    o += T(200, 244, 'まず大量に捨ててから、必要なものを選び直す', 'at sm');
  }
  if (s === 1) {
    o += T(200, 34, '近位尿細管で約 2/3 を等張のまま戻す', 'at');
    o += loop() + L(120, TOP, 168, TOP, 'al');
    for (let i = 0; i < 3; i++) o += ion(lerp(150, 88, (t + i * 0.3) % 1), TOP + 8 + i * 20, 'na');
    o += A(150, TOP + 70, 96, TOP + 70) + T(123, TOP + 90, '水もついてくる', 'at xs');
    o += T(200, 206, 'Na⁺ を汲み出すと、グルコースやアミノ酸が一緒に運ばれる', 'at sm');
    o += T(200, 232, '水が浸透でついてくるので、浸透圧は変わらない（等張）', 'at sm');
  }
  if (s === 2 || s === 3 || s === 4) {
    o += scale(s === 4);
    o += loop(s === 2 ? 'd' : s === 3 ? 'a' : '');
    o += T(XD - 6, TOP - 16, '下行', 'at xs', 'end') + T(XA + 6, TOP - 16, '上行', 'at xs', 'start');
    if (s === 2) {
      o += T(220, 34, '下行脚：水だけ通す', 'at');
      for (let i = 0; i < 3; i++) {
        const y = TOP + 30 + i * 42;
        o += op(t, A(XD - 6, y, XD - 36, y) + Cc(lerp(XD - 10, XD - 32, t), y - 10, 4, 'elec'));
      }
      o += T(330, 120, '中の液は', 'at sm') + T(330, 144, 'どんどん濃くなる', 'at sm');
    }
    if (s === 3) {
      o += T(220, 34, '上行脚：水を通さず NaCl を汲み出す', 'at');
      for (let i = 0; i < 3; i++) {
        const y = TOP + 30 + i * 42;
        o += op(t, ion(lerp(XA + 8, XA + 44, t), y, 'na') + ion(lerp(XA + 8, XA + 60, t), y + 14, 'cl'));
      }
      o += T(330, 150, 'まわりが濃くなる', 'at sm');
      o += T(200, 244, 'ここ 1 か所でつくれる差はおよそ 200 mOsm（単一効果）', 'at sm');
    }
    if (s === 4) {
      o += T(220, 34, '逆向きだから、差が縦に積み上がる', 'at');
      for (let i = 0; i < 3; i++) o += op(t, A(XA + 6, TOP + 36 + i * 42, XD + 6, TOP + 58 + i * 42));
      o += T(330, 120, '200 mOsm の差が', 'at sm') + T(330, 144, '次々に受け渡される', 'at sm');
      o += T(200, 244, '皮質の 300 から、髄質の先端では 1200 mOsm まで', 'at sm');
    }
  }
  if (s === 5) {
    o += scale(true) + loop();
    o += L(286, TOP, 286, BOT, 'st2') + T(286, TOP - 16, '集合管', 'at xs');
    o += Cc(316, 108, 8, 'nt') + T(316, 92, 'ADH', 'at xs');
    o += L(344, TOP + 24, 344, BOT - 24, 'st2') + L(368, TOP + 24, 368, BOT - 24, 'st2')
      + P(`M344 ${f1(BOT - 24)}A12 12 0 0 0 368 ${f1(BOT - 24)}`, 'st2') + T(356, TOP + 12, '直血管', 'at xs');
    for (let i = 0; i < 3; i++) {
      const y = TOP + 34 + i * 44;
      o += Rr(281, y, 10, 12, t > 0.4 ? 'rec on' : 'rec', 2);
      if (t > 0.4) o += op(t, A(281, y + 6, 246, y + 6) + Cc(lerp(278, 250, t), y - 6, 4, 'elec'));
    }
    o += T(200, 232, '勾配があるので、水の通り道を開くだけで水が戻る', 'at sm');
    o += T(200, 252, '直血管も U 字：対向流交換で勾配を洗い流さない', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- 発生：体節と幹細胞
// 体節：勾配 → 区画 → 縞 → 境界 → Hox
const egg = (cy = 130, rx = 150, ry = 46) => `<ellipse cx="200" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" class="cell"/>`;
const eggLine = (cy = 130, rx = 150, ry = 46) => `<ellipse cx="200" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" class="al"/>`;
// 卵の形で切り抜いて帯を描く（はみ出させない）
const inEgg = (inner, cy = 130, rx = 150, ry = 46) =>
  `<clipPath id="eggc"><ellipse cx="200" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}"/></clipPath><g clip-path="url(#eggc)">${inner}</g>`;
function segmentation(s, u) {
  const t = ease(u);
  let o = '';
  const AP = () => T(54, 196, '前', 'at sm') + T(346, 196, '後', 'at sm');
  if (s === 0) {
    o += T(200, 32, '母性効果：卵の中にすでに勾配がある', 'at');
    let b = '';
    for (let i = 0; i < 26; i++) b += op(Math.exp(-i / 7) * t, Rr(50 + i * 11.6, 80, 11.6, 100, 'nuc', 0));
    o += egg() + inEgg(b) + eggLine();
    o += AP() + T(200, 212, 'ビコイドのタンパク質', 'at sm');
    o += T(200, 240, '母親の遺伝子型で決まるので、卵の遺伝子型とは関係なく効く', 'at sm');
  }
  if (s === 1) {
    o += T(200, 32, 'ギャップ遺伝子：閾値で区画に切り分ける', 'at');
    const cls = ['cargo', 'sub', 'prod', 'nuc'];
    let b = '';
    for (let i = 0; i < 4; i++) b += op(t, Rr(50 + i * 75, 80, 73, 100, cls[i], 0));
    o += egg() + inEgg(b) + eggLine();
    o += AP() + T(200, 216, 'なめらかな勾配が、いくつかの広い区画になる', 'at sm');
    o += T(200, 244, '「前の方」「真ん中」が遺伝子の言葉になった', 'at sm');
  }
  if (s === 2) {
    o += T(200, 32, 'ペアルール遺伝子：7 本の縞にする', 'at');
    let b = '';
    for (let i = 0; i < 7; i++) b += op(t, Rr(70 + i * 38, 80, 18, 100, 'exon e1', 0));
    o += egg() + inEgg(b) + eggLine();
    o += AP() + T(200, 216, '縞 1 本ずつが別の制御領域で決まっている', 'at sm');
    o += T(200, 244, '1 か所壊すと、1 本だけ消える', 'at sm');
  }
  if (s === 3) {
    o += T(200, 32, 'セグメントポラリティ：境界と向きを決める', 'at');
    let b = '';
    for (let i = 0; i < 15; i++) b += op(t, L(60 + i * 20, 80, 60 + i * 20, 180, 'al'));
    for (let i = 0; i < 14; i++) b += op(t, T(70 + i * 20, 134, '›', 'at xs'));
    o += egg() + inEgg(b) + eggLine();
    o += AP() + T(200, 216, 'engrailed と wingless が隣り合って支え合う', 'at sm');
    o += T(200, 244, 'いったんできた境界を保ち続ける', 'at sm');
  }
  if (s === 4) {
    o += T(200, 32, 'Hox：体節に「何になるか」を与える', 'at');
    const cls = ['cargo', 'trans', 'sub', 'prod', 'chap', 'nuc'];
    let b = '';
    for (let i = 0; i < 6; i++) b += Rr(50 + i * 50, 76, 50, 90, cls[i], 0);
    o += egg(118, 150, 34) + inEgg(b, 118, 150, 34) + eggLine(118, 150, 34);
    o += L(50, 196, 350, 196, 'chain');
    for (let i = 0; i < 6; i++) o += op(t, Rr(50 + i * 50, 188, 44, 16, cls[i], 2));
    o += T(200, 228, '染色体上の並ぶ順と、体の前から後ろの順が対応する', 'at sm');
    o += T(200, 252, '（コリニアリティ）昆虫でもヒトでも共通', 'at sm');
  }
  if (s === 5) {
    o += T(200, 32, 'Hox が壊れると、別の体節のものに置き換わる', 'at');
    for (let i = 0; i < 2; i++) {
      const x = 112 + i * 176, mut = i === 1;
      o += Cc(x, 106, 26, 'cell');
      if (!mut || t < 0.5) o += L(x - 10, 86, x - 22, 64, 'al') + L(x + 10, 86, x + 22, 64, 'al');
      else o += op(t, P(`M${f1(x - 10)} 86L${f1(x - 24)} 68L${f1(x - 16)} 56`, 'chain') + P(`M${f1(x + 10)} 86L${f1(x + 24)} 68L${f1(x + 16)} 56`, 'chain'));
      o += T(x, 158, mut ? 'アンテナペディア' : '野生型', 'at sm');
      o += T(x, 182, mut ? '触角のところに肢' : '頭に触角', 'at sm');
    }
    o += T(200, 226, '体節は失われず、別のものに置き換わる', 'at sm');
    o += T(200, 250, '「どこか」を決める段階と「何になるか」の段階は別', 'at sm');
  }
  return o;
}
// 幹細胞：自己複製・階層・ニッチ・初期化
function stemcell(s, u) {
  const t = ease(u);
  let o = '';
  if (s === 0) {
    o += T(200, 34, '分裂しても、片方は幹細胞のまま', 'at');
    o += Cc(110, 120, 26, 'phago') + T(110, 164, '幹細胞', 'at sm');
    o += A(142, 118, 196, lerp(108, 92, t)) + A(142, 128, 196, lerp(140, 158, t));
    o += op(t, Cc(228, 92, 24, 'phago') + T(228, 70, '幹細胞のまま', 'at sm'));
    o += op(t, Cc(228, 162, 22, 'prod') + T(228, 200, '分化していく', 'at sm'));
    o += T(200, 240, '自分を保ちながら、別のものを供給し続ける', 'at sm');
  }
  if (s === 1) {
    o += T(200, 32, 'できる範囲で呼び分ける', 'at');
    const row = [['受精卵', '全能性', '胎盤まで含めて何にでも'], ['ES 細胞', '多能性', '体のすべての細胞に'], ['造血幹細胞', '多分化能', '血球の仲間だけに']];
    for (let i = 0; i < 3; i++) {
      const x = 76 + i * 124;
      o += Cc(x, 92, 24 - i * 3, ['cargo', 'phago', 'nuc'][i]);
      o += T(x, 140, row[i][0], 'at sm') + T(x, 164, row[i][1], 'at') + T(x, 190, row[i][2], 'at xs');
      if (i < 2) o += A(x + 36, 92, x + 86, 92);
    }
    o += T(200, 232, '「何にでもなれる」ほど、ふつうは扱いが難しい', 'at sm');
  }
  if (s === 2) {
    o += T(200, 32, 'ニッチが幹細胞らしさを支える', 'at');
    o += P('M80 110C80 94 320 94 320 110L320 174C320 190 80 190 80 174Z', 'cell');
    for (let i = 0; i < 3; i++) o += Cc(118 + i * 30, 128, 13, 'sub');
    o += T(164, 84, 'ニッチの細胞', 'at xs');
    o += Cc(118, 162, 15, 'phago') + T(112, 212, '幹細胞のまま', 'at xs');
    o += op(t, Cc(lerp(152, 288, t), 162, 14, t > 0.5 ? 'prod' : 'phago'));
    o += op(t, T(276, 212, 'ニッチを離れた側が分化する', 'at xs'));
    o += T(200, 232, '幹細胞であることは、その細胞だけの性質ではない', 'at sm');
  }
  if (s === 3) {
    o += T(200, 32, '初期化：分化は一方通行ではない', 'at');
    o += Cc(96, 120, 24, 'prod') + T(96, 162, '体細胞', 'at sm');
    o += A(136, 120, 254, 120);
    o += op(t, Cc(296, 120, 26, 'phago') + T(296, 162, 'iPS 細胞（多能性）', 'at sm'));
    o += T(196, 94, 'Oct4・Sox2・Klf4・c-Myc', 'at sm');
    o += T(200, 212, '核移植でクローンができることと合わせて、', 'at sm');
    o += T(200, 236, '分化で遺伝子が失われたのではないと分かる', 'at sm');
  }
  if (s === 4) {
    o += T(200, 32, '使う上での壁', 'at');
    const box = [['狙った細胞へ', '確実に分化させる'], ['残った未分化細胞が', '腫瘍をつくらないように'], ['拒絶反応を', '避ける']];
    for (let i = 0; i < 3; i++) {
      const x = 70 + i * 130;
      o += Rr(x - 58, 86, 116, 80, 'cell', 8);
      o += T(x, 120, box[i][0], 'at sm') + T(x, 144, box[i][1], 'at sm');
    }
    o += T(200, 206, '本人の細胞から作れば拒絶は避けられるが、', 'at sm');
    o += T(200, 230, '時間と費用がかかる', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- 光周性
// 昼と夜の帯。測っているのは連続した暗期
const dnBar = (x, y, dayW, nightW, br = 0) => {
  let o = Rr(x, y, dayW, 22, 'sub', 2) + Rr(x + dayW, y, nightW, 22, 'nuc dense', 2);
  if (br > 0) o += op(br, Rr(x + dayW + nightW / 2 - 4, y, 8, 22, 'sub', 1));
  return o;
};
const flower = (x, y, on) => on
  ? Cc(x, y, 7, 'prod') + Cc(x - 9, y - 6, 5, 'cargo') + Cc(x + 9, y - 6, 5, 'cargo') + Cc(x, y - 12, 5, 'cargo')
  : L(x - 7, y - 7, x + 7, y + 7, 'al') + L(x + 7, y - 7, x - 7, y + 7, 'al');
function photoperiod(s, u) {
  const t = ease(u);
  let o = '';
  if (s === 0) {
    o += T(200, 32, '短日植物：長い夜のときに花芽ができる', 'at');
    o += Rr(54, 56, 14, 12, 'sub', 2) + T(76, 66, '昼', 'at xs', 'start')
      + Rr(100, 56, 14, 12, 'nuc dense', 2) + T(122, 66, '夜', 'at xs', 'start');
    o += dnBar(54, 96, 170, 86) + T(54, 90, '短い夜', 'at xs', 'start') + op(t, flower(336, 108, false));
    o += dnBar(54, 160, 86, 170) + T(54, 154, '長い夜', 'at xs', 'start') + op(t, flower(336, 172, true));
    o += T(200, 222, '「短日」という名前は昼の長さから付いたが、', 'at sm');
    o += T(200, 246, '効いているのは連続した暗期の長さ', 'at sm');
  }
  if (s === 1) {
    o += T(200, 32, '光中断：長い夜の途中に光を当てる', 'at');
    o += dnBar(54, 86, 86, 170, t) + T(54, 80, '短日植物', 'at xs', 'start') + op(t, flower(336, 98, false));
    o += op(t, T(140, 130, '短時間の光', 'at xs'));
    o += dnBar(54, 162, 86, 170, t) + T(54, 156, '長日植物', 'at xs', 'start') + op(t, flower(336, 174, true));
    o += T(200, 220, '夜を 2 つに割ると「長い夜」が無くなる', 'at sm');
    o += T(200, 244, '昼を短く切っても、同じことは起こらない', 'at sm');
  }
  if (s === 2) {
    o += T(200, 32, 'フィトクロム：赤色光で変わり、遠赤色光で戻る', 'at');
    o += Cc(110, 120, 30, 'st1') + T(110, 126, 'Pr', 'at') + T(110, 74, '暗い間の形', 'at xs');
    o += Cc(290, 120, 30, 'cargo') + T(290, 126, 'Pfr', 'at') + T(290, 74, '光を受けた形', 'at xs');
    o += A(146, 104, 254, 104) + T(200, 92, '赤色光 660 nm', 'at xs');
    o += A(254, 140, 146, 140) + T(200, 158, '遠赤色光 730 nm', 'at xs');
    o += op(t, Cc(lerp(146, 254, t), 104, 5, 'elec'));
    o += P('M284 150C250 196 150 196 116 150', 'gnone') + T(200, 198, '暗所ではゆっくり Pr に戻る', 'at xs');
    o += T(200, 228, 'どれだけ暗かったかが、Pfr の残り方になる', 'at sm');
    o += T(200, 252, '光中断は赤色光で効き、直後の遠赤色光で取り消せる', 'at sm');
  }
  if (s === 3) {
    o += T(200, 32, '受けるのは葉、咲くのは芽', 'at');
    o += L(200, 206, 200, 86, 'chain');
    o += P('M200 170C160 170 130 156 124 140C150 128 186 142 200 164Z', 'prod');
    o += P('M200 130C240 130 270 116 276 100C250 88 214 102 200 124Z', 'prod');
    o += T(104, 176, '光を当てた葉', 'at xs', 'start');
    for (let i = 0; i < 3; i++) o += op(t, A(lerp(70, 104, t), 132 + i * 14, lerp(96, 130, t), 140 + i * 14));
    o += op(t, flower(200, 76, true));
    o += T(200, 228, '1 枚の葉だけに与えても、株全体が花芽をつくる', 'at sm');
    o += T(200, 252, '受け取る場所と咲く場所が違う＝何かが動いている', 'at sm');
  }
  if (s === 4) {
    o += T(200, 32, 'FT（フロリゲン）が師管を通って運ばれる', 'at');
    o += L(200, 206, 200, 76, 'chain') + L(206, 200, 206, 82, 'st2');
    o += P('M200 176C160 176 130 162 124 146C150 134 186 148 200 170Z', 'prod');
    o += T(110, 192, '葉でつくられる', 'at xs', 'start');
    for (let i = 0; i < 3; i++) o += op(t, Cc(203, lerp(176, 86, (t + i * 0.33) % 1), 5, 'nt'));
    o += T(262, 140, '師管', 'at xs', 'start');
    o += op(t, flower(200, 66, true)) + T(276, 70, '茎頂で花芽の遺伝子を入れる', 'at xs');
    o += T(200, 228, '運ばれるものは長日植物でも短日植物でも同じ FT', 'at sm');
    o += T(200, 252, '違うのは、FT をつくる条件のほう', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- 染色体の変化
const seg = (x, y, ls, cls = 'exon e1', w = 24) => {
  let o = '';
  for (let i = 0; i < ls.length; i++) o += Rr(x + i * w, y, w - 2, 18, ls[i] === '·' ? 'intron' : cls, 2) + T(x + i * w + w / 2 - 1, y + 13, ls[i], 'at xs');
  return o;
};
function chromosomeChange(s, u) {
  const t = ease(u);
  let o = '';
  if (s === 0) {
    o += T(200, 30, '構造の変化は 4 つ', 'at');
    const ex = [['欠失', 'ABDE'], ['重複', 'ABCCD'], ['逆位', 'ADCBE'], ['転座', 'AB12']];
    for (let i = 0; i < 4; i++) {
      const x = 56 + (i % 2) * 180, y = 72 + Math.floor(i / 2) * 78;
      o += T(x + 54, y - 14, ex[i][0], 'at sm');
      o += seg(x, y, 'ABCDE'.split(''), 'exon e1', 22);
      o += op(t, seg(x, y + 26, ex[i][1].split(''), i === 3 ? 'exon e2' : 'exon e1', 22));
    }
    o += T(200, 226, '繰り返し配列どうしが誤って対合し、そこで組換えが起きる', 'at sm');
    o += T(200, 250, '塩基の置き換えではなく、切れ方とつなぎ方の問題', 'at sm');
  }
  if (s === 1) {
    o += T(200, 32, '欠失と重複：ずれた対合から', 'at');
    o += seg(60, 80, 'ABCCDE'.split(''), 'exon e1', 44 / 2 + 22);
    o += seg(104, 110, 'ABCCDE'.split(''), 'exon e2', 44 / 2 + 22);
    o += T(60, 66, 'ずれて対合したまま', 'at xs', 'start');
    o += op(t, L(170, 78, 206, 130, 'chain') + L(206, 78, 170, 130, 'chain'));
    o += op(t, seg(70, 166, 'ABCDE'.split(''), 'exon e1', 40) + T(60, 196, '欠失（C が 1 つ減る）', 'at xs', 'start'));
    o += op(t, seg(70, 206, 'ABCCCDE'.split(''), 'exon e2', 40) + T(60, 236, '重複（C が 1 つ増える）', 'at xs', 'start'));
    o += T(200, 256, '遺伝子の量が変わるので、片方だけでも影響が出やすい', 'at sm');
  }
  if (s === 2) {
    o += T(200, 32, '逆位ヘテロ接合：対合するとループになる', 'at');
    o += L(60, 116, 140, 116, 'st1') + L(260, 116, 340, 116, 'st1');
    o += L(60, 128, 140, 128, 'st2') + L(260, 128, 340, 128, 'st2');
    o += P('M140 116C150 70 250 70 260 116', 'st1') + P('M140 128C150 174 250 174 260 128', 'st2');
    o += T(200, 96, '逆位の部分', 'at xs');
    o += op(t, L(186, 86, 214, 158, 'chain')) + op(t, T(242, 96, '中で組換えが起きると', 'at xs', 'start'));
    o += T(200, 196, '重複と欠失を持つ配偶子になり、回収されない', 'at sm');
    o += T(200, 222, 'そのため逆位の中では組換え体が見えなくなる', 'at sm');
    o += T(200, 248, '（量は変わらないので、本人は正常なことが多い）', 'at sm');
  }
  if (s === 3) {
    o += T(200, 32, '相互転座ヘテロ接合：4 本で十字になる', 'at');
    o += L(140, 120, 70, 90, 'st1') + L(140, 132, 70, 102, 'st1');
    o += L(140, 120, 70, 162, 'st2') + L(140, 132, 70, 174, 'st2');
    o += L(140, 120, 210, 90, 'st2') + L(140, 132, 210, 102, 'st2');
    o += L(140, 120, 210, 162, 'st1') + L(140, 132, 210, 174, 'st1');
    o += Cc(140, 126, 8, 'cen');
    o += op(t, T(300, 96, '交互に分かれた', 'at xs') + T(300, 116, '→ 均衡な配偶子', 'at xs'));
    o += op(t, T(300, 150, '隣り合って分かれた', 'at xs') + T(300, 170, '→ 不均衡', 'at xs'));
    o += T(200, 220, '形は同じでも、どう分かれたかで結果が変わる', 'at sm');
    o += T(200, 244, '不均衡な配偶子は発生の途中で失われることが多い', 'at sm');
  }
  if (s === 4) {
    o += T(200, 32, '不分離：分かれそこねる', 'at');
    o += Cc(96, 118, 36, 'cell') + T(96, 166, 'ふつう', 'at sm');
    o += L(84, 108, 84, 128, 'st1') + L(108, 108, 108, 128, 'st2');
    o += Cc(276, 118, 36, 'cell') + T(276, 166, '不分離', 'at sm');
    o += L(lerp(264, 258, t), 108, lerp(264, 258, t), 128, 'st1') + L(lerp(288, 266, t), 108, lerp(288, 266, t), 128, 'st2');
    o += op(t, T(316, 122, '2 本とも\n片側へ', 'at xs', 'start').replace('\n', ' '));
    o += T(200, 206, '1 本多い配偶子と、1 本少ない配偶子ができる', 'at sm');
    o += T(200, 232, '第一分裂では相同染色体どうしが、第二分裂では', 'at sm');
    o += T(200, 256, '姉妹染色分体が一緒に行く', 'at sm');
  }
  if (s === 5) {
    o += T(200, 32, '倍数性：セットごと増える', 'at');
    o += T(104, 70, '種 A × 種 B の雑種', 'at sm') + T(296, 70, '倍数化したあと', 'at sm');
    for (let i = 0; i < 2; i++) o += L(80 + i * 30, 94, 80 + i * 30, 146, i ? 'st2' : 'st1');
    o += T(104, 170, '相手がいないので', 'at xs') + T(104, 190, '対合できず不稔', 'at xs');
    for (let i = 0; i < 4; i++) o += op(t, L(254 + i * 22, 94, 254 + i * 22, 146, i < 2 ? 'st1' : 'st2'));
    o += op(t, P('M254 152C254 164 276 164 276 152', 'chain') + P('M298 152C298 164 320 164 320 152', 'chain'));
    o += op(t, T(296, 186, '同じものが 2 本ずつ', 'at xs') + T(296, 206, 'あるので対合できる', 'at xs'));
    o += T(200, 236, '動物ではまれだが、植物では普通に起こる', 'at sm');
    o += T(200, 258, '（異質倍数体：コムギ・ワタ）', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- 細菌の遺伝子の受け渡し
const bact = (x, y, cls = 'cell', w = 64, h = 36) => Rr(x - w / 2, y - h / 2, w, h, cls, h / 2);
function geneTransfer(s, u) {
  const t = ease(u);
  let o = '';
  if (s === 0) {
    o += T(200, 32, '形質転換：裸の DNA を取り込む', 'at');
    o += bact(96, 120, 'gnone') + T(96, 162, '死んだ菌', 'at sm');
    o += bact(296, 120) + T(296, 162, '生きた菌', 'at sm');
    for (let i = 0; i < 3; i++) {
      const u2 = (t + i * 0.33) % 1;
      o += op(1 - Math.abs(u2 - 0.5), P(`M${f1(lerp(128, 262, u2))} ${f1(112 + i * 8)}q8 -6 16 0`, 'chain'));
    }
    o += T(200, 96, 'DNA の断片', 'at xs');
    o += T(200, 208, 'グリフィスが現象を見つけ、エイブリーらが', 'at sm');
    o += T(200, 232, 'その正体を DNA と示した', 'at sm');
    o += T(200, 256, '実験で菌に遺伝子を入れるときも、同じ入り口', 'at sm');
  }
  if (s === 1) {
    o += T(200, 32, '接合：つないで、順番に渡す', 'at');
    o += bact(92, 104) + T(92, 76, 'F⁺ / Hfr', 'at sm');
    o += bact(300, 104) + T(300, 76, 'F⁻', 'at sm');
    o += L(124, 104, 268, 104, 'st2') + L(124, 110, 268, 110, 'st2');
    o += Cc(lerp(130, 262, t), 107, 6, 'nt') + T(196, 132, '性繊毛でつながる', 'at xs');
    o += L(60, 176, 340, 176, 'chain');
    for (let i = 0; i < 5; i++) {
      const x = 76 + i * 60;
      o += Rr(x - 10, 168, 20, 16, t > i * 0.2 ? 'exon e1' : 'intron', 2) + T(x, 198, ['thr', 'leu', 'pro', 'lac', 'gal'][i], 'at xs');
    }
    o += T(200, 228, 'Hfr では染色体が順番に入っていく', 'at sm');
    o += T(200, 252, '切り離す時刻を変えると、遺伝子の順番が分かる', 'at sm');
  }
  if (s === 2) {
    o += T(200, 30, '形質導入：ファージが運ぶ', 'at');
    o += Cc(110, lerp(86, 100, t), 16, 'cargo') + L(110, lerp(102, 116, t), 110, lerp(120, 134, t), 'st2');
    o += L(96, lerp(120, 134, t), 124, lerp(120, 134, t), 'st2');
    o += T(110, 58, '宿主の DNA を誤って詰めたファージ', 'at xs');
    o += bact(150, 176) + T(150, 212, '次の菌', 'at sm');
    o += op(t, P('M128 150q10 10 20 16', 'chain'));
    o += T(290, 120, '近くにある遺伝子どうしが', 'at xs') + T(290, 140, '一緒に運ばれるので、', 'at xs') + T(290, 160, 'ここでも順番が分かる', 'at xs');
    o += T(200, 236, '運び屋としてのファージ', 'at sm');
  }
  if (s === 3) {
    o += T(200, 30, '入った DNA の行く先', 'at');
    const lab = [['相同組換えで', '染色体に入る'], ['プラスミドとして', '別に複製される'], ['制限酵素や CRISPR に', '切られて終わる']];
    for (let i = 0; i < 3; i++) {
      const x = 70 + i * 130;
      o += Rr(x - 60, 58, 120, 86, 'cell', 8);
      if (i === 0) o += L(x - 40, 92, x + 40, 92, 'chain') + op(t, Rr(x - 12, 84, 24, 16, 'exon e2', 2));
      if (i === 1) o += L(x - 40, 86, x + 40, 86, 'chain') + op(t, Cc(x, 110, 16, 'ves'));
      if (i === 2) o += op(1 - t, Rr(x - 30, 92, 60, 14, 'exon e2', 2))
        + op(t, Rr(x - 30, 92, 22, 14, 'exon e2', 2) + Rr(x + 8, 92, 22, 14, 'exon e2', 2));
      o += T(x, 166, lab[i][0], 'at xs') + T(x, 186, lab[i][1], 'at xs');
    }
    o += T(200, 228, '取り込めることと、残ることは別の問題', 'at sm');
  }
  if (s === 4) {
    o += T(200, 32, '横へ広がる（水平伝播）', 'at');
    const y = [110, 150, 110, 150];
    for (let i = 0; i < 4; i++) o += bact(68 + i * 88, y[i], 'cell', 60, 32);
    for (let i = 0; i < 3; i++) {
      const x1 = 68 + i * 88, x2 = x1 + 88;
      o += op(t, A(x1 + 24, y[i], x2 - 24, y[i + 1]));
    }
    o += op(t, Rr(lerp(54, 318, t) - 10, (t < 0.34 ? 104 : t < 0.67 ? 128 : 144), 20, 12, 'exon e2', 2));
    o += T(200, 198, '親から子へではなく、同じ世代の間で、', 'at sm');
    o += T(200, 222, 'ときには種を越えて伝わる', 'at sm');
    o += T(200, 250, 'トランスポゾンに載った耐性遺伝子は、こうして広がる', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- 変異と修復
function dnaRepair(s, u) {
  const t = ease(u);
  let o = '';
  const duplex = (y1 = 120, y2 = 142, x1 = 40, x2 = 360) => ladder(x1, x2, y1, y2);
  if (s === 0) {
    o += T(200, 30, '変異はどこから来るか', 'at');
    const lab = [['複製の', '入れ間違い'], ['脱アミノ化', 'C → U'], ['酸化', '8-oxo-G'], ['紫外線', 'チミン二量体']];
    for (let i = 0; i < 4; i++) {
      const x = 58 + i * 95;
      o += Rr(x - 42, 62, 84, 70, 'cell', 8);
      o += op(t, Cc(x, 86, 10, i === 0 ? 'newst' : 'cargo'));
      o += T(x, 112, lab[i][0], 'at xs') + T(x, 128, lab[i][1], 'at xs');
    }
    o += T(200, 176, '外から変異原を当てなくても、DNA は毎日傷んでいる', 'at sm');
    o += T(200, 204, '塩基の 1 個が変わるだけで、意味が変わることがある', 'at sm');
  }
  if (s === 1) {
    o += T(200, 30, '校正：その場でやり直す', 'at');
    o += duplex();
    o += Cc(240, 131, 18, 'pol') + T(240, 104, 'ポリメラーゼ', 'at xs');
    o += op(1 - t, Rr(216, 134, 10, 8, 'cargo', 2));
    o += op(t, A(222, 160, 196, 160) + T(176, 164, '切り取る', 'at xs', 'end'));
    o += T(200, 200, '入れ間違えると先へ進めず、3′→5′ の活性で外す', 'at sm');
    o += T(200, 226, '誤りの頻度は 10⁻⁵ から 10⁻⁷ へ', 'at sm');
  }
  if (s === 2) {
    o += T(200, 30, 'ミスマッチ修復：どちらが正しいか', 'at');
    o += duplex();
    o += Rr(192, 118, 12, 26, 'cargo', 2) + T(198, 102, '対合の誤り', 'at xs');
    o += T(28, 118, '親', 'at xs', 'start') + T(28, 150, '新', 'at xs', 'start');
    for (let i = 0; i < 4; i++) o += Cc(90 + i * 70, 116, 5, 'met on');
    o += T(200, 170, '親の鎖はメチル化されている（印がある）', 'at sm');
    o += op(t, T(200, 196, '印の無い新しい鎖のほうを直す', 'at sm'));
    o += T(200, 228, 'ここで誤りは 10⁻⁹ になる', 'at sm');
  }
  if (s === 3) {
    o += T(200, 30, '塩基の除去修復：1 個だけ取り替える', 'at');
    o += duplex();
    o += op(1 - t, Rr(192, 120, 12, 10, 'cargo', 2));
    o += op(t, Rr(192, 120, 12, 10, 'newst', 2));
    o += op(Math.min(1, t * 2) * (1 - t), Cc(lerp(198, 300, t), 86, 8, 'enz') + T(lerp(198, 300, t), 68, 'U', 'at xs'));
    o += T(200, 176, 'グリコシラーゼが傷んだ塩基だけを切り外す', 'at sm');
    o += T(200, 202, '空いた場所（AP 部位）を削って埋め直す', 'at sm');
    o += T(200, 230, '脱アミノ化でできた U は、これで取り除かれる', 'at sm');
  }
  if (s === 4) {
    o += T(200, 30, 'ヌクレオチドの除去修復：歪みごと外す', 'at');
    o += L(40, 120, 180, 120, 'st1') + L(222, 120, 360, 120, 'st1') + L(40, 142, 360, 142, 'st2');
    for (let x = 46; x < 360; x += 12) if (x < 180 || x > 222) o += L(x, 122, x, 140, 'rung');
    o += op(1 - t, P('M180 120q20 -14 42 0', 'chain') + T(200, 102, '二量体', 'at xs'));
    o += op(t, L(180, 120, 222, 120, 'newst') + T(200, 102, '合成し直す', 'at xs'));
    o += A(176, 162, 160, 148) + A(226, 162, 242, 148) + T(200, 180, '両側を切って十数塩基ごと外す', 'at sm');
    o += T(200, 212, 'もう一方の鎖を型紙にして入れ直す', 'at sm');
    o += T(200, 240, 'この系が働かないのが色素性乾皮症', 'at sm');
  }
  if (s === 5) {
    o += T(200, 30, '二本鎖切断：型紙があるかどうか', 'at');
    o += ladder(40, 186, 72, 94) + ladder(214, 360, 72, 94);
    o += T(200, 60, '切れた', 'at xs');
    o += Rr(44, 130, 150, 70, 'cell', 8) + Rr(206, 130, 150, 70, 'cell', 8);
    o += T(119, 152, '相同組換え修復', 'at sm') + T(119, 174, '姉妹染色分体を型紙に', 'at xs') + T(119, 192, '正確だが S・G2 期だけ', 'at xs');
    o += T(281, 152, '非相同末端結合', 'at sm') + T(281, 174, 'いつでも使える', 'at xs') + T(281, 192, '数塩基が欠けることも', 'at xs');
    o += op(t, T(200, 230, '直しそこねた傷が残ると変異として固定される', 'at sm'));
    o += op(t, T(200, 254, '修復の系が壊れると、変異が溜まってがんになりやすい', 'at sm'));
  }
  return o;
}

// ---------------------------------------------------------------- 実験デザイン
const dish = (x, y, cls = 'cell', r = 20) => Cc(x, y, r, cls);
function experiment(s, u) {
  const t = ease(u);
  let o = '';
  if (s === 0) {
    o += T(200, 30, '違うのは 1 つだけにする', 'at');
    o += Rr(26, 56, 170, 96, 'cell', 8) + Rr(204, 56, 170, 96, 'cell', 8);
    o += T(111, 78, '処理した群', 'at sm') + T(289, 78, '対照群', 'at sm');
    for (let i = 0; i < 3; i++) {
      o += dish(60 + i * 48, 116, 'prod', 16);
      o += dish(238 + i * 48, 116, 'cell', 16);
    }
    o += T(111, 146, '薬 ＋ 溶媒', 'at xs') + T(289, 146, '溶媒だけ', 'at xs');
    o += op(t, T(200, 188, '対照は「何もしない」ではなく「溶媒だけ」', 'at sm'));
    o += T(200, 216, '溶媒そのものに効果があるかもしれないから', 'at sm');
    o += T(200, 244, '処理以外が同じでなければ、差の原因を決められない', 'at sm');
  }
  if (s === 1) {
    o += T(200, 30, '交絡：一緒に動いてしまうもの', 'at');
    o += Rr(26, 60, 170, 80, 'cell', 8) + Rr(204, 60, 170, 80, 'cell', 8);
    o += T(111, 86, '処理区', 'at sm') + T(111, 114, '午前に測る', 'at xs');
    o += T(289, 86, '対照区', 'at sm') + T(289, 114, '午後に測る', 'at xs');
    o += op(t, T(200, 174, '差が出ても、処理のせいか時刻のせいか分からない', 'at sm'));
    o += T(200, 204, '棚の上段と下段、違う日、違う測定者でも同じ', 'at sm');
    o += T(200, 234, '分けられない 2 つは、どちらのせいとも言えない', 'at sm');
  }
  if (s === 2) {
    o += T(200, 30, '無作為化：知らない要因への備え', 'at');
    for (let i = 0; i < 8; i++) {
      const x = 52 + i * 42, big = i % 3 === 0;
      o += Cc(x, 80, big ? 13 : 9, 'sub');
      const to = (Math.floor(i * 1.618 + i % 2) % 2) === 0;
      o += op(t, A(x, 96, lerp(x, to ? 120 : 280, t), lerp(96, 150, t)));
    }
    o += T(200, 62, '大きい個体・小さい個体が混ざっている', 'at xs');
    o += op(t, Rr(40, 160, 160, 40, 'cell', 8) + T(120, 186, '処理区', 'at sm'));
    o += op(t, Rr(220, 160, 140, 40, 'cell', 8) + T(290, 186, '対照区', 'at sm'));
    o += T(200, 226, '人が選ぶと気づかない偏りが入る。くじで割り付ける', 'at sm');
    o += T(200, 252, '避けられない違い（日・棚）はブロックとして両群に', 'at sm');
  }
  if (s === 3) {
    o += T(200, 30, '反復：n は何の数か', 'at');
    o += Rr(26, 56, 170, 110, 'cell', 8) + Rr(204, 56, 170, 110, 'cell', 8);
    o += T(111, 78, '生物学的反復', 'at sm') + T(289, 78, '技術的反復', 'at sm');
    for (let i = 0; i < 3; i++) {
      o += dish(60 + i * 48, 112, ['prod', 'sub', 'cargo'][i], 15);
      o += Cc(289, 112, 15, 'prod');
      o += op(t, Cc(289, 110, 15 + i * 5, 'gnone'));
    }
    o += T(111, 148, '別の個体・別の培養', 'at xs') + T(289, 148, '同じ試料を 3 回測る', 'at xs');
    o += T(200, 196, '技術的反復をいくら増やしても、', 'at sm');
    o += T(200, 222, '個体差の不確かさは小さくならない', 'at sm');
    o += T(200, 250, 'n として数えてよいのは、左のほう', 'at sm');
  }
  if (s === 4) {
    o += T(200, 30, '盲検と、先に決めておくこと', 'at');
    o += Rr(30, 58, 150, 64, 'cell', 8) + T(105, 82, '群を隠して測る', 'at sm') + T(105, 106, '判定が寄らない', 'at xs');
    o += Rr(220, 58, 150, 64, 'cell', 8) + T(295, 82, '事前に決めて書く', 'at sm') + T(295, 106, '主要な指標・解析', 'at xs');
    for (let i = 0; i < 10; i++) {
      const x = 44 + i * 35, hit = i === 6;
      o += Rr(x - 12, 150, 24, 14, hit && t > 0.5 ? 'cargo' : 'intron', 2);
    }
    o += T(200, 186, 'たくさん比べれば、偶然に差が出るものが現れる', 'at sm');
    o += T(200, 212, '（20 回に 1 回は、何も無くても「有意」になる）', 'at sm');
    o += T(200, 244, 'データを見てから指標を選ばない', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- 細胞間結合
function cellJunction(s, u) {
  const t = ease(u);
  let o = '';
  const cells = (gap) => {
    let g = '';
    g += Rr(60, 80, 130, 110, 'cell', 6) + Rr(190 + gap, 80, 130, 110, 'cell', 6);
    return g;
  };
  if (s === 0) {
    o += T(200, 30, '上皮は 1 枚の板として働く', 'at');
    o += cells(16);
    o += op(t, A(200, 64, 200, 206) + T(248, 124, '隙間を通り抜ける', 'at xs', 'start'));
    o += T(200, 228, '並んでいるだけでは、内と外を分けられない', 'at sm');
    o += T(200, 252, '閉じる・つなぎとめる・つなぎ合う装置が要る', 'at sm');
  }
  if (s === 1) {
    o += T(200, 30, '密着結合：隙間を通らせない', 'at');
    o += cells(8);
    for (let i = 0; i < 4; i++) o += op(t, Rr(188, 92 + i * 10, 14, 6, 'rec on', 2));
    o += T(200, 68, '縫い目のようにつながる', 'at xs');
    o += op(t, A(200, 46, 200, 86));
    o += op(t, L(192, 136, 208, 152, 'chain') + L(208, 136, 192, 152, 'chain') + T(216, 150, '通れない', 'at xs', 'start'));
    o += T(200, 226, '通りたい物質は、細胞の中を通るしかなくなる', 'at sm');
    o += T(200, 250, 'だから、どちらへ運ぶかを細胞が決められる', 'at sm');
  }
  if (s === 2) {
    o += T(200, 30, '極性：上の面と下の面を分ける', 'at');
    o += cells(8);
    for (let i = 0; i < 3; i++) o += Rr(188, 92 + i * 10, 14, 6, 'rec on', 2);
    for (let i = 0; i < 4; i++) o += Rr(78 + i * 28, 76, 16, 8, 'trans', 2) + Rr(208 + i * 28, 76, 16, 8, 'trans', 2);
    for (let i = 0; i < 4; i++) o += Rr(78 + i * 28, 186, 16, 8, 'rec', 2) + Rr(208 + i * 28, 186, 16, 8, 'rec', 2);
    o += T(200, 64, '上の面（管の内側）の輸送体', 'at xs');
    o += T(200, 210, '下の面の輸送体', 'at xs');
    o += op(t, A(120, 180, 120, 96) + T(142, 140, '決まった向きに運ぶ', 'at xs', 'start'));
    o += T(200, 240, '密着結合は膜タンパク質が横へ流れるのも止める', 'at sm');
  }
  if (s === 3) {
    o += T(200, 30, 'つなぎとめる：カドヘリンと細胞骨格', 'at');
    o += cells(20);
    for (let i = 0; i < 3; i++) {
      const y = 104 + i * 26;
      o += L(190, y, 200, y, 'chain') + L(210, y, 220, y, 'chain');
      o += op(t, Cc(205, y, 5, 'cen') + T(205, y - 12, 'Ca²⁺', 'at xs'));
      o += L(150, y - 8, 190, y, 'ves') + L(220, y, 260, y - 8, 'ves');
    }
    o += T(110, 182, 'アクチン / 中間径\nフィラメントへ', 'at xs').replace('\n', ' ');
    o += T(200, 226, 'カドヘリンはカルシウムがあるときだけ結合する', 'at sm');
    o += T(200, 250, '引っぱる力が、細胞をまたいで伝わる', 'at sm');
  }
  if (s === 4) {
    o += T(200, 30, 'つなぎ合う：ギャップ結合と土台', 'at');
    o += cells(8);
    for (let i = 0; i < 3; i++) {
      const y = 100 + i * 26;
      o += Rr(184, y, 22, 10, 'cring', 2);
      o += op(t, Cc(lerp(160, 240, (t + i * 0.3) % 1), y + 5, 4, 'elec'));
    }
    o += T(200, 70, 'イオンや小さい分子が直接通る', 'at xs');
    o += Rr(50, 196, 300, 10, 'gbox', 2) + T(200, 222, '基底膜（細胞外基質）', 'at xs');
    for (let i = 0; i < 4; i++) o += L(90 + i * 60, 190, 90 + i * 60, 196, 'chain');
    o += T(200, 248, '漏らさない・つなぎとめる・つなぎ合う', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- シナプス可塑性
function ltp(s, u) {
  const t = ease(u);
  let o = '';
  const syn = (small = false) => Rr(60, 54, 280, 56, 'cell', 10) + memb(118, 60, 340, 12)
    + Rr(60, 150, 280, small ? 46 : 70, 'cell', 10) + T(200, 44, 'シナプス前（送る側）', 'at xs')
    + (small ? '' : T(200, 236, 'シナプス後（受け取る側）', 'at xs'));
  const nmda = (x, on, lab = true) => Rr(x - 11, 142, 22, 20, on ? 'rec on' : 'rec', 3) + (lab ? T(x, 176, 'NMDA', 'at xs') : '');
  const ampa = (x) => Rr(x - 9, 144, 18, 16, 'trans', 3);
  if (s === 0) {
    o += T(200, 30, '同時に働いたものが強くなる', 'at');
    o += syn();
    for (let i = 0; i < 6; i++) o += Cc(lerp(100 + i * 40, 100 + i * 40, 1), lerp(92, 130, (t + i * 0.17) % 1), 4, 'nt');
    o += op(t, T(70, 206, '受け手も興奮している → 強まる', 'at xs', 'start'));
    o += T(200, 254, '別々のときに働いた入力は強まらない（ヘッブ）', 'at sm');
  }
  if (s === 1) {
    o += T(200, 30, 'NMDA 受容体は 2 つの条件を見る', 'at');
    o += syn();
    o += nmda(200, t > 0.5);
    o += Cc(200, 100, 5, 'nt') + T(200, 84, 'グルタミン酸', 'at xs');
    o += op(1 - t, ion(200, 136, 'ca').replace('Ca', 'Mg')) + op(1 - t, T(258, 140, 'Mg²⁺ が塞いでいる', 'at xs', 'start'));
    o += op(t, T(258, 140, '脱分極で外れて通る', 'at xs', 'start'));
    o += T(200, 254, '「入力が来た」と「受け手が興奮」の両方が揃ったときだけ', 'at sm');
  }
  if (s === 2) {
    o += T(200, 30, 'Ca²⁺ が合図になる', 'at');
    o += syn(true);
    o += nmda(200, true, false) + T(234, 152, 'NMDA', 'at xs', 'start');
    for (let i = 0; i < 3; i++) o += op(t, ion(186 + i * 14, lerp(168, 190, (t + i * 0.3) % 1), 'ca'));
    o += Rr(44, 206, 140, 44, 'cell', 6) + T(114, 226, '速く大量に', 'at xs') + T(114, 244, '→ 強める（LTP）', 'at xs');
    o += Rr(216, 206, 140, 44, 'cell', 6) + T(286, 226, '少しずつ長く', 'at xs') + T(286, 244, '→ 弱める（LTD）', 'at xs');
  }
  if (s === 3) {
    o += T(200, 30, '初期 LTP：受容体を増やす', 'at');
    o += syn();
    o += nmda(150, true);
    o += Cc(250, 190, 14, 'enz') + T(250, 214, 'CaMKII', 'at xs');
    for (let i = 0; i < 3; i++) {
      const x = 196 + i * 34;
      o += op(t, ampa(lerp(x, x, 1)) .replace('y="144"', `y="${f1(lerp(190, 144, Math.min(1, t * 1.4 - i * 0.2)))}"`));
    }
    o += T(300, 140, 'AMPA を膜へ', 'at xs', 'start');
    o += T(200, 254, '新しいタンパク質をつくらなくても、ここまでは起こる', 'at sm');
  }
  if (s === 4) {
    o += T(200, 30, '後期 LTP：つくり直して残す', 'at');
    o += syn();
    o += nmda(150, true) + ampa(196) + ampa(230);
    o += Cc(300, 196, 20, 'nuc dense') + T(300, 228, '核', 'at xs');
    o += op(t, A(250, 180, 284, 190) + T(244, 172, '合図', 'at xs', 'end'));
    o += op(t, A(300, 174, 240, 150) + T(268, 136, '新しいタンパク質', 'at xs'));
    o += T(200, 254, '翻訳を止めると、初期 LTP は起きても後期 LTP は残らない', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- 網羅的解析
function omics(s, u) {
  const t = ease(u);
  let o = '';
  if (s === 0) {
    o += T(200, 30, '層が違えば、分かることが違う', 'at');
    const lab = [['ゲノム', '持っているか'], ['転写物', '写されているか'], ['タンパク質', '実際にあるか']];
    for (let i = 0; i < 3; i++) {
      const y = 60 + i * 46;
      o += Rr(70, y, 260, 36, 'cell', 6) + T(130, y + 23, lab[i][0], 'at sm') + T(250, y + 23, lab[i][1], 'at xs');
      if (i < 2) o += op(t, A(200, y + 36, 200, y + 44));
    }
    o += op(t, T(200, 222, 'mRNA が多くても、タンパク質が多いとは限らない', 'at sm'));
    o += T(200, 248, '問いがどの層のことかを、先に決める', 'at sm');
  }
  if (s === 1) {
    o += T(200, 30, '解像度：まとめてか、1 個ずつか', 'at');
    o += Rr(30, 60, 160, 90, 'cell', 8) + T(110, 80, 'まとめて測る', 'at sm');
    for (let i = 0; i < 9; i++) o += Cc(62 + (i % 3) * 32, 104 + Math.floor(i / 3) * 18, 7, i === 4 ? 'cargo' : 'sub');
    o += Rr(210, 60, 160, 90, 'cell', 8) + T(290, 80, '1 細胞で測る', 'at sm');
    for (let i = 0; i < 9; i++) o += op(t, Cc(242 + (i % 3) * 32, 104 + Math.floor(i / 3) * 18, 7, i === 4 ? 'cargo' : 'sub') + Rr(234 + (i % 3) * 32, 96 + Math.floor(i / 3) * 18, 16, 16, 'gnone', 2));
    o += T(110, 170, '平均しか分からない', 'at xs') + T(290, 170, '1 個ずつ見える', 'at xs');
    o += T(200, 206, '少数の細胞だけで起きている変化は、平均では見えない', 'at sm');
    o += T(200, 232, 'ただし 1 個あたりの情報は粗くなる', 'at sm');
  }
  if (s === 2) {
    o += T(200, 30, '読んで、地図に当てる', 'at');
    o += L(40, 92, 360, 92, 'chain') + T(360, 76, '参照配列', 'at xs', 'end');
    o += Rr(120, 86, 60, 12, 'intron', 2) + T(150, 76, '繰り返し', 'at xs');
    for (let i = 0; i < 7; i++) o += op(t, Rr(50 + i * 44, 108, 36, 10, 'exon e1', 2));
    o += T(200, 136, '短く大量に読む：正確だが繰り返しをまたげない', 'at sm');
    o += op(t, Rr(90, 168, 230, 10, 'exon e2', 2));
    o += T(200, 198, '長く読む：構造が見えるが 1 塩基あたりの誤りは多い', 'at sm');
    o += T(200, 236, '当てはめる段階で、どこまで信じてよいかが決まる', 'at sm');
  }
  if (s === 3) {
    o += T(200, 30, '網羅的な測定は、仮説をつくる段階', 'at');
    for (let i = 0; i < 60; i++) {
      const x = 40 + (i % 20) * 16, y = 62 + Math.floor(i / 20) * 18;
      const hit = i === 7 || i === 26 || i === 48;
      o += Rr(x, y, 12, 12, hit && t > 0.5 ? 'cargo' : 'intron', 2);
    }
    o += op(t, T(200, 140, 'この 3 つは「差がある」と出たもの', 'at sm'));
    o += T(200, 178, '何万も同時に比べれば、偶然に差が出るものが必ず含まれる', 'at sm');
    o += T(200, 206, '補正をしても、残るのは候補であって結論ではない', 'at sm');
    o += T(200, 234, '別の方法で確かめて、初めて主張になる', 'at sm');
  }
  if (s === 4) {
    o += T(200, 30, '地図を重ねる', 'at');
    const lab = [['関連解析', 'おおよその位置'], ['発現のデータ', 'その中の候補を絞る'], ['機能の実験', '因果を確かめる']];
    for (let i = 0; i < 3; i++) {
      const y = 62 + i * 50;
      o += Rr(50, y, 300 - i * 70, 36, 'cell', 6) + Cc(68, y + 18, 7, ['cargo', 'sub', 'prod'][i]);
      o += T(84, y + 23, lab[i][0], 'at sm', 'start') + T(200 - i * 26, y + 23, lab[i][1], 'at xs');
      if (i < 2) o += op(t, A(90, y + 36, 90, y + 46));
    }
    o += T(200, 232, '1 つの方法で全部は決まらない', 'at sm');
    o += T(200, 256, '別の種類の地図を重ねて、初めて絞れる', 'at sm');
  }
  return o;
}

// ---------------------------------------------------------------- 糖
const hexagon = (x, y, r, cls) => {
  let d = '';
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3;
    d += (i ? 'L' : 'M') + f1(x + r * Math.cos(a)) + ' ' + f1(y + r * Math.sin(a));
  }
  return P(d + 'Z', cls);
};
function sugar(s, u) {
  const t = ease(u);
  let o = '';
  if (s === 0) {
    o += T(200, 30, '鎖状と環状を行き来する', 'at');
    o += hexagon(96, 110, 30, 'cell') + T(96, 156, 'α 型', 'at sm') + L(96, 140, 96, 148, 'chain');
    o += hexagon(304, 110, 30, 'cell') + T(304, 156, 'β 型', 'at sm') + L(304, 80, 304, 72, 'chain');
    o += P('M160 104q20 -14 40 0q20 14 40 0', 'st2') + T(200, 84, '鎖状', 'at xs');
    o += op(t, A(130, 120, 166, 120)) + op(t, A(270, 120, 234, 120));
    o += T(200, 140, '水の中ではほとんどが環状', 'at xs');
    o += T(200, 196, '1 番の炭素のつき方で α と β に分かれる（変旋光）', 'at sm');
    o += T(200, 224, 'どちらでつながるかが、あとの性質をすべて決める', 'at sm');
  }
  if (s === 1) {
    o += T(200, 30, 'α か β かで、まったく別の物になる', 'at');
    for (let i = 0; i < 5; i++) {
      const x = 56 + i * 34, y = 92 + Math.sin(i * 1.1) * 12 * t;
      o += hexagon(x, y, 15, 'sub');
    }
    o += T(126, 134, 'α1→4：らせん', 'at xs') + T(126, 152, 'デンプン（ほどけやすい）', 'at xs');
    for (let i = 0; i < 5; i++) o += hexagon(236 + i * 32, 92, 15, 'prod');
    o += T(300, 134, 'β1→4：まっすぐ', 'at xs') + T(300, 152, 'セルロース（束になる）', 'at xs');
    for (let i = 0; i < 4; i++) o += op(t, L(240 + i * 32, 110, 240 + i * 32, 120, 'rung'));
    o += op(t, L(224, 120, 356, 120, 'prod'));
    o += T(200, 200, '同じグルコースなのに、食べられるかどうかが分かれる', 'at sm');
    o += T(200, 228, '（ヒトは β1→4 を切る酵素を持たない）', 'at sm');
  }
  if (s === 2) {
    o += T(200, 30, '枝分かれは「末端の数」', 'at');
    o += L(60, 140, 160, 140, 'chain');
    for (let i = 0; i < 6; i++) o += hexagon(70 + i * 18, 140, 8, 'sub');
    o += T(110, 172, '直鎖：端は 2 つ', 'at xs');
    const br = [[250, 110], [250, 170], [300, 92], [300, 128], [300, 152], [300, 188]];
    o += L(200, 140, 232, 140, 'chain');
    for (const [x, y] of br) o += op(t, L(232, 140, x, y, 'chain'));
    for (const [x, y] of br) o += op(t, hexagon(x + 10, y, 8, 'sub'));
    o += op(t, T(330, 140, '端が増える', 'at xs', 'start'));
    o += T(200, 220, '分解は端から進むので、端が多いほど速く取り出せる', 'at sm');
    o += T(200, 246, 'グリコーゲンは α1→6 の枝を 10 残基ごとに入れてある', 'at sm');
  }
  if (s === 3) {
    o += T(200, 30, '還元末端があるかどうか', 'at');
    o += hexagon(110, 100, 26, 'sub') + hexagon(170, 100, 26, 'sub');
    o += op(t, Cc(200, 100, 7, 'cargo')) + T(200, 70, '還元末端', 'at xs');
    o += T(140, 140, 'マルトース：片方が開ける', 'at xs');
    o += hexagon(272, 100, 26, 'sub') + hexagon(332, 100, 26, 'prod');
    o += Cc(302, 100, 7, 'enzb');
    o += T(302, 140, 'スクロース：端どうしでつながる', 'at xs');
    o += T(200, 186, '環が開いてアルデヒドに戻れる端があれば、', 'at sm');
    o += T(200, 212, '銀鏡反応やフェーリング反応を示す', 'at sm');
    o += T(200, 244, 'スクロースはどちらも開けないので、還元性を示さない', 'at sm');
  }
  if (s === 4) {
    o += T(200, 30, '糖鎖は目印にもなる', 'at');
    o += memb(120, 40, 360, 14);
    o += Rr(150, 96, 20, 40, 'trans', 3) + T(160, 88, 'タンパク質', 'at xs');
    for (let i = 0; i < 3; i++) {
      const x = 120 + i * 80;
      o += L(x, 120, x, 96, 'chain') + hexagon(x, 86, 9, 'sub') + hexagon(x - 12, 68, 9, 'sub');
      o += op(t, hexagon(x + 12, 68, 9, ['prod', 'cargo', 'gnone'][i]));
      o += T(x, 166, ['A 型', 'B 型', 'O 型'][i], 'at sm');
    }
    o += T(200, 196, '同じ土台につける糖が 1 つ違うだけ', 'at sm');
    o += T(200, 224, '枝分かれの自由度が高いので、', 'at sm');
    o += T(200, 248, '少ない部品で多くの種類をつくれる', 'at sm');
  }
  return o;
}

export const ANIMS = {
  replication: { n: 6, draw: replication }, transcription: { n: 4, draw: transcription }, splicing: { n: 5, draw: splicing },
  translation: { n: 6, draw: translation }, folding: { n: 4, draw: folding }, mitosis: { n: 7, draw: mitosis }, meiosis: { n: 7, draw: meiosis },
  apoptosis: { n: 5, draw: apoptosis }, endoexo: { n: 6, draw: endoexo }, enzyme: { n: 4, draw: enzyme }, atpsynthase: { n: 4, draw: atpsynthase },
  glycolysis: { n: GLY.rx.length, draw: pathway(GLY, false) }, tca: { n: TCA.rx.length, draw: pathway(TCA, true) }, etc: { n: 5, draw: etc },
  resting: { n: 3, draw: resting }, action: { n: 5, draw: action }, synaptic: { n: 6, draw: synaptic },
  induction: { n: 5, draw: induction }, transpiration: { n: 5, draw: transpiration },
  tcell: { n: 6, draw: tcellanim }, 'viral-cycle': { n: 5, draw: viralCycle }, vdj: { n: 6, draw: vdj },
  rnai: { n: 6, draw: rnai }, chromatin: { n: 5, draw: chromatin }, complementation: { n: 5, draw: complementation },
  countercurrent: { n: 6, draw: countercurrent },
  segmentation: { n: 6, draw: segmentation }, stemcell: { n: 5, draw: stemcell },
  photoperiod: { n: 5, draw: photoperiod }, 'chromosome-change': { n: 6, draw: chromosomeChange },
  'gene-transfer': { n: 5, draw: geneTransfer },
  'dna-repair': { n: 6, draw: dnaRepair }, experiment: { n: 5, draw: experiment },
  'cell-junction': { n: 5, draw: cellJunction },
  ltp: { n: 5, draw: ltp }, omics: { n: 5, draw: omics }, sugar: { n: 5, draw: sugar },
};
export function frame(id, s, u) { return DEFS + ANIMS[id].draw(s, u); }
