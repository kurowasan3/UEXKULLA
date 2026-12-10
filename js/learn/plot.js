// 学ぶの小さなグラフ（SVG）：軸と単位・目盛り・複数の系列・点と誤差棒・対数軸・注記
//   plot({ x: {label, min, max, log}, y: {...}, series: [{ pts:[[x,y]...], color, dash, label, points, err:[...] }], marks: [{x, y, text}], vlines, hlines })
export const FILE_VERSION = '0.4.0';
export const COLORS = ['#0b7765', '#d9483b', '#3f7fd6', '#e08a1e', '#8e4fd6', '#1a9aa8', '#6b6f7a'];

function nice(min, max, n = 5) {
  const span = max - min || 1, step0 = span / n, mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n) || 10 * mag;
  const out = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-9; v += step) out.push(+v.toPrecision(12));
  return out;
}
const fmt = (v) => { const a = Math.abs(v); if (a !== 0 && (a >= 1e5 || a < 1e-3)) return v.toExponential(1).replace('e+', 'e'); return String(+v.toPrecision(4)); };
export function autoRange(series, axis, pad = 0.05) {
  const vals = series.flatMap(s => s.pts.map(p => p[axis === 'x' ? 0 : 1])).filter(Number.isFinite);
  if (!vals.length) return [0, 1];
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo === hi) { lo -= 1; hi += 1; }
  const d = (hi - lo) * pad;
  return [lo - d, hi + d];
}
export function plot(o) {
  const W = o.w || 360, H = o.h || 220, Lm = 52, Rm = 12, Tm = 12, Bm = 40;
  const X = o.x, Y = o.y;
  const [x0, x1] = [X.min, X.max], [y0, y1] = [Y.min, Y.max];
  const lx = (v) => (X.log ? Math.log10(v) : v), ly = (v) => (Y.log ? Math.log10(v) : v);
  const px = (v) => Lm + (lx(v) - lx(x0)) / (lx(x1) - lx(x0)) * (W - Lm - Rm);
  const py = (v) => H - Bm - (ly(v) - ly(y0)) / (ly(y1) - ly(y0)) * (H - Tm - Bm);
  const ok = (x, y) => Number.isFinite(px(x)) && Number.isFinite(py(y));
  const ticks = (A, lo, hi) => A.ticks || (A.log ? (() => { const out = []; for (let e = Math.ceil(Math.log10(lo)); e <= Math.floor(Math.log10(hi)); e++) out.push(10 ** e); return out; })() : nice(lo, hi, A.n || 5));
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.alt ? o.alt.replace(/"/g, '&quot;') : 'グラフ'}">`;
  for (const t of ticks(X, x0, x1)) s += `<line x1="${px(t)}" y1="${Tm}" x2="${px(t)}" y2="${H - Bm}" class="grid"/><text x="${px(t)}" y="${H - Bm + 14}" text-anchor="middle">${fmt(t)}</text>`;
  for (const t of ticks(Y, y0, y1)) s += `<line x1="${Lm}" y1="${py(t)}" x2="${W - Rm}" y2="${py(t)}" class="grid"/><text x="${Lm - 5}" y="${py(t) + 3.5}" text-anchor="end">${fmt(t)}</text>`;
  const zx = !X.log && x0 < 0 && x1 > 0 ? px(0) : Lm, zy = !Y.log && y0 < 0 && y1 > 0 ? py(0) : H - Bm;
  s += `<line x1="${Lm}" y1="${zy}" x2="${W - Rm}" y2="${zy}" class="ax"/><line x1="${zx}" y1="${Tm}" x2="${zx}" y2="${H - Bm}" class="ax"/>`;
  s += `<text x="${(Lm + W - Rm) / 2}" y="${H - 6}" text-anchor="middle" class="lab">${X.label || ''}</text>`;
  s += `<text x="12" y="${(Tm + H - Bm) / 2}" text-anchor="middle" class="lab" transform="rotate(-90 12 ${(Tm + H - Bm) / 2})">${Y.label || ''}</text>`;
  s += `<clipPath id="pc${o.id || ''}"><rect x="${Lm}" y="${Tm}" width="${W - Lm - Rm}" height="${H - Tm - Bm}"/></clipPath><g clip-path="url(#pc${o.id || ''})">`;
  for (const v of o.hlines || []) s += `<line x1="${Lm}" y1="${py(v.y ?? v)}" x2="${W - Rm}" y2="${py(v.y ?? v)}" class="ax" stroke-dasharray="4 3" opacity=".6"/>`;
  for (const v of o.vlines || []) s += `<line x1="${px(v.x ?? v)}" y1="${Tm}" x2="${px(v.x ?? v)}" y2="${H - Bm}" class="ax" stroke-dasharray="4 3" opacity=".6"/>`;
  (o.series || []).forEach((se, i) => {
    const col = se.color || COLORS[i % COLORS.length];
    const pts = se.pts.filter(([x, y]) => ok(x, y));
    if (!se.points) {
      let d = '', pen = false;
      for (const [x, y] of se.pts) { if (!ok(x, y)) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${px(x).toFixed(1)} ${py(y).toFixed(1)}`; pen = true; }
      s += `<path d="${d}" class="ser" style="stroke:${col}"${se.dash ? ' stroke-dasharray="6 4"' : ''}${se.step ? '' : ''}/>`;
    } else {
      pts.forEach(([x, y], k) => {
        if (se.err && se.err[k] != null) s += `<line x1="${px(x)}" y1="${py(y - se.err[k])}" x2="${px(x)}" y2="${py(y + se.err[k])}" class="err" style="stroke:${col}"/>`;
        s += `<circle cx="${px(x).toFixed(1)}" cy="${py(y).toFixed(1)}" r="${se.r || 3.4}" class="pt" style="fill:${col}"/>`;
      });
    }
  });
  for (const m of o.marks || []) if (ok(m.x, m.y)) s += `<circle cx="${px(m.x)}" cy="${py(m.y)}" r="4" class="pt" style="fill:${m.color || 'var(--ink)'}"/>${m.text ? `<text x="${px(m.x) + 6}" y="${py(m.y) - 6}" class="note">${m.text}</text>` : ''}`;
  s += '</g>';
  const leg = (o.series || []).filter(se => se.label);
  if (leg.length) { let yy = Tm + 10; for (const se of leg) { const col = se.color || COLORS[(o.series || []).indexOf(se) % COLORS.length]; s += `<rect x="${W - Rm - 108}" y="${yy - 7}" width="10" height="3" style="fill:${col}"/><text x="${W - Rm - 94}" y="${yy - 3}" class="note">${se.label}</text>`; yy += 13; } }
  return s + '</svg>';
}
