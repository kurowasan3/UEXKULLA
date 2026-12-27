"""問題の図（SVG）を作る：figs/*.json（作図仕様）→ content/figs/<名前>.svg と content/figs/index.json

  python3 tools/make_figs.py            すべて作り直す（構造式に RDKit が必要：pip install rdkit）
  python3 tools/make_figs.py --check    作り直したものが content/figs/ と同じか（作り忘れ）。RDKit が無ければ構造式は飛ばす

問題文・解説・選択肢には [[図:名前]] と書く（tools/PROBLEM_GUIDE.md の「図」）。
図の色は currentColor（明暗の設定に合わせて変わる）と、class="acc"（強調色の線）・"accf"（強調色の面）・"mut"（薄い線）だけを使う。

作図仕様（1ファイルに1つの図）：
  {"name": "…", "alt": "代替テキスト（必須）", "cap": "図の下の説明（任意）", "w": 表示の最大幅(px, 任意), "kind": …, …}
  kind:
    structure  {"smiles": "…", "scale": 1.0, "notes": {"原子番号": "注記"}}           構造式（RDKit。原子番号は SMILES の原子の順で 0 から）
    pedigree   {"people": {"I-1": {"sex": "m|f|u", "aff": true, "car": true}, …}, "gens": [["I-1","I-2"], …],
                "couples": [["I-1","I-2"], …], "children": {"I-1+I-2": ["II-1", …]}, "labels": {"II-3": "?"}}   家系図
    gel        {"lanes": [{"label": "…", "bands": [400, [300, 2]]}], "ladder": [1000, 500, …], "unit": "bp"}            電気泳動
    plot       {"x": {"label", "min", "max", "ticks": […], "log": false}, "y": {…},
                "series": [{"pts": [[x, y], …] | "expr": "式（x の関数。math の関数が使える）", "n": 200, "dash": false, "acc": false, "label": "…", "at": [x, y]}],
                "dots": [[x, y], …], "hlines": [y, …], "vlines": [x, …], "texts": [[x, y, "文字"], …]}                グラフ
    tree       {"tree": ["A", [["B", "C"], "D"]], "marks": [{"leaves": ["B","C"], "text": "…"}]}                      系統樹（入れ子のリスト）
    draw       {"size": [幅, 高さ], "items": [{"t": "rect|circle|ellipse|line|arrow|path|poly|text", …}]}              自由な図
"""
import json, math, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'figs', ROOT / 'content' / 'figs'
FONT = 13


def esc(s):
    return str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')


def f1(x):
    s = f'{x:.1f}'
    return s[:-2] if s.endswith('.0') else s


def svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {f1(w)} {f1(h)}" fill="none" stroke="currentColor" stroke-width="1.5" font-size="{FONT}" stroke-linecap="round" stroke-linejoin="round">{body}</svg>'


def text(x, y, s, anchor='middle', size=None, cls=None, bold=False):
    extra = (f' font-size="{size}"' if size else '') + (f' class="{cls}"' if cls else '') + (' font-weight="700"' if bold else '')
    return f'<text x="{f1(x)}" y="{f1(y)}" text-anchor="{anchor}" fill="currentColor" stroke="none" dominant-baseline="middle"{extra}>{esc(s)}</text>'


def line(x1, y1, x2, y2, cls=None, dash=False, w=None):
    a = (f' class="{cls}"' if cls else '') + (' stroke-dasharray="5 4"' if dash else '') + (f' stroke-width="{w}"' if w else '')
    return f'<line x1="{f1(x1)}" y1="{f1(y1)}" x2="{f1(x2)}" y2="{f1(y2)}"{a}/>'


def arrow(x1, y1, x2, y2, cls=None, head=8, dash=False):
    ang = math.atan2(y2 - y1, x2 - x1)
    p = [(x2, y2), (x2 - head * math.cos(ang - 0.4), y2 - head * math.sin(ang - 0.4)), (x2 - head * math.cos(ang + 0.4), y2 - head * math.sin(ang + 0.4))]
    c = f' class="{cls}"' if cls else ''
    return f'<g{c}>{line(x1, y1, x2 - 0.7 * head * math.cos(ang), y2 - 0.7 * head * math.sin(ang), dash=dash)}<polygon points="{" ".join(f"{f1(a)},{f1(b)}" for a, b in p)}" fill="currentColor" stroke="none"/></g>'


# ---------------------------------------------------------------- 構造式（RDKit）
def structure(sp):
    from rdkit import Chem
    from rdkit.Chem import rdDepictor
    from rdkit.Chem.Draw import rdMolDraw2D
    rdDepictor.SetPreferCoordGen(True)
    m = Chem.MolFromSmiles(sp['smiles'])
    if m is None:
        raise ValueError(f'SMILES を読めません：{sp["smiles"]}')
    for k, v in (sp.get('notes') or {}).items():
        m.GetAtomWithIdx(int(k)).SetProp('atomNote', v)
    rdDepictor.Compute2DCoords(m)
    d = rdMolDraw2D.MolDraw2DSVG(-1, -1)
    o = d.drawOptions()
    o.useBWAtomPalette()
    o.clearBackground = False
    o.fixedBondLength = 26 * sp.get('scale', 1.0)
    o.bondLineWidth = 1.5
    o.padding = 0.06
    o.minFontSize = 11
    o.annotationFontScale = 0.7
    d.DrawMolecule(m)
    d.FinishDrawing()
    s = d.GetDrawingText()
    vb = re.search(r"viewBox='([\d.\s]+)'", s).group(1).split()
    w, h = float(vb[2]), float(vb[3])
    body = s.split('<!-- END OF HEADER -->', 1)[1].rsplit('</svg>', 1)[0]
    body = re.sub(r" class='[^']*'", '', body)
    body = body.replace('#000000', 'currentColor').replace("'", '"')
    for junk in ('fill-rule:evenodd;', 'fill-opacity:1;', 'stroke-opacity:1;', 'stroke-opacity:1', 'stroke-linecap:butt;', 'stroke-linejoin:miter;', 'stroke-miterlimit:10;'):
        body = body.replace(junk, '')
    body = re.sub(r'(\d+\.\d)\d+', r'\1', body)
    body = re.sub(r'\s*\n\s*', '', body)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {f1(w)} {f1(h)}">{body}</svg>'


# ---------------------------------------------------------------- 家系図
def pedigree(sp):
    people, gens = sp['people'], sp['gens']
    S, GX, GY, X0, Y0 = 22, 58, 78, 52, 30
    pos = {}
    for gi, row in enumerate(gens):
        off = sp.get('offsets', {}).get(str(gi), 0)
        for j, pid in enumerate(row):
            if pid:
                pos[pid] = (X0 + (j + off) * GX, Y0 + gi * GY)
    width = max(x for x, _ in pos.values()) + 40
    height = Y0 + (len(gens) - 1) * GY + 40
    out = []
    for gi in range(len(gens)):
        out.append(text(14, Y0 + gi * GY, ['I', 'II', 'III', 'IV', 'V'][gi], bold=True))
    for a, b in sp.get('couples', []):
        (xa, ya), (xb, yb) = pos[a], pos[b]
        out.append(line(xa + S / 2, ya, xb - S / 2, yb) if xa < xb else line(xb + S / 2, yb, xa - S / 2, ya))
        if sp.get('consang') and [a, b] in sp['consang']:
            out.append(line(min(xa, xb) + S / 2, ya + 3, max(xa, xb) - S / 2, ya + 3))
    for key, kids in sp.get('children', {}).items():
        a, b = key.split('+')
        (xa, ya), (xb, _) = pos[a], pos[b]
        mx, sy = (xa + xb) / 2, ya + GY / 2 - 4
        out.append(line(mx, ya, mx, sy))
        xs = [pos[k][0] for k in kids]
        out.append(line(min(xs + [mx]), sy, max(xs + [mx]), sy))
        for k in kids:
            out.append(line(pos[k][0], sy, pos[k][0], pos[k][1] - S / 2))
    for pid, (x, y) in pos.items():
        p = people[pid]
        fill = 'currentColor' if p.get('aff') else 'none'
        if p.get('sex') == 'm':
            out.append(f'<rect x="{f1(x - S / 2)}" y="{f1(y - S / 2)}" width="{S}" height="{S}" fill="{fill}"/>')
        elif p.get('sex') == 'f':
            out.append(f'<circle cx="{f1(x)}" cy="{f1(y)}" r="{S / 2}" fill="{fill}"/>')
        else:
            out.append(f'<polygon points="{f1(x)},{f1(y - S / 1.6)} {f1(x + S / 1.6)},{f1(y)} {f1(x)},{f1(y + S / 1.6)} {f1(x - S / 1.6)},{f1(y)}" fill="{fill}"/>')
        if p.get('car'):
            out.append(f'<circle cx="{f1(x)}" cy="{f1(y)}" r="4" fill="currentColor" stroke="none"/>')
        if p.get('dead'):
            out.append(line(x - S * 0.75, y + S * 0.75, x + S * 0.75, y - S * 0.75))
        num = pid.split('-')[1]
        out.append(text(x, y + S / 2 + 10, num, size=11))
        if pid in sp.get('labels', {}):
            out.append(text(x + S / 2 + 8, y - S / 2 - 2, sp['labels'][pid], anchor='start', size=12, bold=True))
    legend = sp.get('legend', True)
    if legend:
        lx, ly = width + 6, Y0
        items = [('m', False, '男性'), ('f', False, '女性'), ('m', True, '発症した男性'), ('f', True, '発症した女性')]
        if any(p.get('car') for p in people.values()):
            items.append(('car', False, '保因者'))
        for i, (s, aff, lab) in enumerate(items):
            yy = ly + i * 22
            f = 'currentColor' if aff else 'none'
            if s == 'm':
                out.append(f'<rect x="{f1(lx)}" y="{f1(yy - 7)}" width="14" height="14" fill="{f}"/>')
            elif s == 'f':
                out.append(f'<circle cx="{f1(lx + 7)}" cy="{f1(yy)}" r="7" fill="{f}"/>')
            else:
                out.append(f'<circle cx="{f1(lx + 7)}" cy="{f1(yy)}" r="7"/><circle cx="{f1(lx + 7)}" cy="{f1(yy)}" r="2.5" fill="currentColor" stroke="none"/>')
            out.append(text(lx + 20, yy, lab, anchor='start', size=11))
        width = lx + 100
        height = max(height, ly + len(items) * 22)
    return svg(width, height, ''.join(out))


# ---------------------------------------------------------------- 電気泳動
def gel(sp):
    lanes = sp['lanes']
    ladder = sp.get('ladder')
    sz = lambda b: b[0] if isinstance(b, list) else b      # バンドは 大きさ か [大きさ, 濃さ]（2 で太く濃い）
    allb = [sz(b) for l in lanes for b in l['bands']] + (ladder or [])
    lo, hi = math.log10(min(allb)) - 0.08, math.log10(max(allb)) + 0.08
    LW, GAP, X0, Y0, H = 46, 14, 64 if ladder else 20, 36, 220
    n = len(lanes) + (1 if ladder else 0)
    width = X0 + n * (LW + GAP) + 10
    y = lambda b: Y0 + 14 + (hi - math.log10(b)) / (hi - lo) * (H - 28)
    out = [f'<rect x="{f1(X0 - 8)}" y="{Y0}" width="{f1(n * (LW + GAP) + 4)}" height="{H}" class="mut" rx="4"/>']
    cols = ([('M', ladder, True)] if ladder else []) + [(l['label'], l['bands'], False) for l in lanes]
    for i, (lab, bands, isl) in enumerate(cols):
        x = X0 + i * (LW + GAP)
        out.append(text(x + LW / 2, Y0 - 14, lab, size=12, bold=True))
        out.append(f'<rect x="{f1(x)}" y="{Y0 + 4}" width="{LW}" height="5" fill="currentColor" stroke="none" opacity="0.35"/>')
        for b in bands:
            k = b[1] if isinstance(b, list) else 1
            out.append(f'<rect x="{f1(x + 3)}" y="{f1(y(sz(b)) - 2.5 * k)}" width="{LW - 6}" height="{5 * k}" rx="1.5" fill="currentColor" stroke="none"/>')
    if ladder:
        for b in ladder:
            out.append(text(X0 - 14, y(b), f'{b:g}', anchor='end', size=10))
        out.append(text(10, Y0 - 14, sp.get('unit', 'bp'), anchor='start', size=10))
    out.append(arrow(width - 4, Y0 + 10, width - 4, Y0 + H - 10, head=6))
    out.append(text(width - 4, Y0 + H + 12, '泳動', size=10))
    return svg(width + 8, Y0 + H + 22, ''.join(out))


# ---------------------------------------------------------------- グラフ
SAFE = {k: getattr(math, k) for k in ['exp', 'log', 'log10', 'sqrt', 'sin', 'cos', 'tan', 'tanh', 'pi', 'e', 'atan']}


def plot(sp):
    X, Y = sp['x'], sp['y']
    W, H = sp.get('size', [360, 230])
    L, R, T, B = 56, 16, 14, 44
    def tx(v):
        if X.get('log'):
            return L + (math.log10(v) - math.log10(X['min'])) / (math.log10(X['max']) - math.log10(X['min'])) * (W - L - R)
        return L + (v - X['min']) / (X['max'] - X['min']) * (W - L - R)
    def ty(v):
        if Y.get('log'):
            return H - B - (math.log10(v) - math.log10(Y['min'])) / (math.log10(Y['max']) - math.log10(Y['min'])) * (H - T - B)
        return H - B - (v - Y['min']) / (Y['max'] - Y['min']) * (H - T - B)
    AX = tx(sp['yaxis']) if 'yaxis' in sp else L      # 縦軸の位置（"yaxis": 0 で x=0 に置く）
    out = [line(L, H - B, W - R + 4, H - B), line(AX, H - B, AX, T - 4)]
    for v in X.get('ticks', []):
        out.append(line(tx(v), H - B, tx(v), H - B + 4))
        if not ('yaxis' in sp and v == sp['yaxis']):     # 縦軸と重なる目盛りの数字は縦軸の側だけ
            out.append(text(tx(v), H - B + 14, X.get('fmt', '{:g}').format(v), size=11))
    for v in Y.get('ticks', []):
        out.append(line(AX - 4, ty(v), AX, ty(v)))
        out.append(text(AX - 7, ty(v), Y.get('fmt', '{:g}').format(v), anchor='end', size=11))
    out.append(text((L + W - R) / 2, H - 10, X.get('label', ''), size=12))
    out.append(f'<text x="14" y="{f1((T + H - B) / 2)}" text-anchor="middle" fill="currentColor" stroke="none" font-size="12" transform="rotate(-90 14 {f1((T + H - B) / 2)})" dominant-baseline="middle">{esc(Y.get("label", ""))}</text>')
    for v in sp.get('hlines', []):
        out.append(line(L, ty(v), W - R, ty(v), cls='mut', dash=True, w=1))
    for v in sp.get('vlines', []):
        out.append(line(tx(v), T, tx(v), H - B, cls='mut', dash=True, w=1))
    for s in sp.get('series', []):
        if 'expr' in s:
            lo, hi = s.get('from', X['min']), s.get('to', X['max'])
            n = s.get('n', 160)
            pts = []
            for i in range(n + 1):
                xv = (10 ** (math.log10(lo) + (math.log10(hi) - math.log10(lo)) * i / n)) if X.get('log') else lo + (hi - lo) * i / n
                try:
                    yv = eval(s['expr'], {'__builtins__': {}}, {**SAFE, 'x': xv})
                except (ValueError, ZeroDivisionError, OverflowError):
                    continue
                pts.append((xv, yv))
        else:
            pts = [tuple(p) for p in s['pts']]
        ymin, ymax = Y['min'], Y['max']
        pts = [(a, min(max(b, ymin), ymax)) for a, b in pts]
        P = [(tx(a), ty(b)) for a, b in pts]
        if s.get('smooth') and len(P) > 2:   # 点を滑らかに結ぶ（Catmull-Rom）
            d = f'M{f1(P[0][0])},{f1(P[0][1])}'
            for i in range(len(P) - 1):
                p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
                c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
                c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
                d += f' C{f1(c1[0])},{f1(c1[1])} {f1(c2[0])},{f1(c2[1])} {f1(p2[0])},{f1(p2[1])}'
        else:
            d = 'M' + ' L'.join(f'{f1(a)},{f1(b)}' for a, b in P)
        cls = ' class="acc"' if s.get('acc') else ''
        dash = ' stroke-dasharray="6 4"' if s.get('dash') else ''      # f 文字列の中の \\ は Python 3.12 より前では使えない
        out.append(f'<path d="{d}"{cls} stroke-width="2"{dash}/>')
        if s.get('label'):
            ax, ay = s.get('at', pts[-1])
            out.append(text(tx(ax), ty(ay), s['label'], anchor=s.get('anchor', 'start'), size=12, cls='acc' if s.get('acc') else None))
        if s.get('marks'):  # noqa
            for a, b in pts:
                out.append(f'<circle cx="{f1(tx(a))}" cy="{f1(ty(b))}" r="3" fill="currentColor" stroke="none"/>')
    for a, b in sp.get('dots', []):
        out.append(f'<circle cx="{f1(tx(a))}" cy="{f1(ty(b))}" r="3.2" fill="currentColor" stroke="none"/>')
    for a, b, s in sp.get('texts', []):
        out.append(text(tx(a), ty(b), s, size=12))
    return svg(W, H, ''.join(out))


# ---------------------------------------------------------------- 系統樹
def tree(sp):
    leaves = []
    def collect(t):
        if isinstance(t, str):
            leaves.append(t)
        else:
            for c in t:
                collect(c)
    collect(sp['tree'])
    DY, DX, X0, Y0 = 30, 46, 14, 20
    def depth(t):
        return 0 if isinstance(t, str) else 1 + max(depth(c) for c in t)
    D = depth(sp['tree'])
    xleaf = X0 + D * DX
    out = []
    def draw(t, lvl):
        if isinstance(t, str):
            y = Y0 + leaves.index(t) * DY
            return xleaf, y
        ch = [draw(c, lvl + 1) for c in t]
        x = X0 + lvl * DX
        ys = [y for _, y in ch]
        out.append(line(x, min(ys), x, max(ys)))
        for cx, cy in ch:
            out.append(line(x, cy, cx, cy))
        return x, (min(ys) + max(ys)) / 2
    x, y = draw(sp['tree'], 0)
    out.append(line(x - 12, y, x, y))
    maxw = 0
    for i, lf in enumerate(leaves):
        out.append(text(xleaf + 8, Y0 + i * DY, lf, anchor='start', size=13))
        maxw = max(maxw, len(lf))
    for mk in sp.get('marks', []):
        # 指定した葉の最も近い共通祖先の枝に印
        pass
    W = xleaf + 16 + maxw * 13
    return svg(W, Y0 + (len(leaves) - 1) * DY + 20, ''.join(out))


# ---------------------------------------------------------------- 自由な図
def draw(sp):
    W, H = sp['size']
    out = []
    for it in sp['items']:
        t = it['t']
        c = f' class="{it["cls"]}"' if it.get('cls') else ''
        fill = it.get('fill', 'none')
        fa = f' fill="{fill}"' + (f' fill-opacity="{it["op"]}"' if 'op' in it else '')
        dash = ' stroke-dasharray="5 4"' if it.get('dash') else ''
        sw = f' stroke-width="{it["sw"]}"' if 'sw' in it else ''
        if t == 'rect':
            out.append(f'<rect x="{it["x"]}" y="{it["y"]}" width="{it["w"]}" height="{it["h"]}" rx="{it.get("r", 0)}"{fa}{c}{dash}{sw}/>')
        elif t == 'circle':
            out.append(f'<circle cx="{it["x"]}" cy="{it["y"]}" r="{it["r"]}"{fa}{c}{dash}{sw}/>')
        elif t == 'ellipse':
            out.append(f'<ellipse cx="{it["x"]}" cy="{it["y"]}" rx="{it["rx"]}" ry="{it["ry"]}"{fa}{c}{dash}{sw}/>')
        elif t == 'line':
            out.append(f'<line x1="{it["x1"]}" y1="{it["y1"]}" x2="{it["x2"]}" y2="{it["y2"]}"{c}{dash}{sw}/>')
        elif t == 'arrow':
            out.append(arrow(it['x1'], it['y1'], it['x2'], it['y2'], cls=it.get('cls'), dash=it.get('dash', False)))
        elif t == 'path':
            out.append(f'<path d="{it["d"]}"{fa}{c}{dash}{sw}/>')
        elif t == 'poly':
            out.append(f'<polygon points="{" ".join(f"{a},{b}" for a, b in it["pts"])}"{fa}{c}{dash}{sw}/>')
        elif t == 'text':
            out.append(text(it['x'], it['y'], it['s'], anchor=it.get('a', 'middle'), size=it.get('size'), cls=it.get('cls'), bold=it.get('b', False)))
        else:
            raise ValueError(f'未知の部品 {t}')
    return svg(W, H, ''.join(out))


def bars(sp):
    """棒グラフ（平均 ± 誤差棒、個々の点、有意差の印）"""
    G = sp['groups']
    W, H = sp.get('size', [360, 230])
    L, R, T, B = 56, 12, 20, 46
    ymax = sp.get('ymax') or max(g['value'] + g.get('err', 0) for g in G) * 1.3
    ty = lambda v: H - B - v / ymax * (H - T - B)
    bw = (W - L - R) / len(G)
    out = [line(L, H - B, W - R, H - B), line(L, H - B, L, T - 6)]
    for v in sp.get('ticks', []):
        out.append(line(L - 4, ty(v), L, ty(v)))
        out.append(text(L - 7, ty(v), f'{v:g}', anchor='end', size=11))
    out.append(f'<text x="14" y="{f1((T + H - B) / 2)}" text-anchor="middle" fill="currentColor" stroke="none" font-size="12" transform="rotate(-90 14 {f1((T + H - B) / 2)})" dominant-baseline="middle">{esc(sp.get("ylabel", ""))}</text>')
    for i, g in enumerate(G):
        x = L + bw * (i + 0.5)
        cls = ' class="accf"' if g.get('acc') else ''
        out.append(f'<rect x="{f1(x - bw * 0.3)}" y="{f1(ty(g["value"]))}" width="{f1(bw * 0.6)}" height="{f1(ty(0) - ty(g["value"]))}" fill="currentColor" fill-opacity="0.15"{cls}/>')
        if g.get('err'):
            out.append(line(x, ty(g['value'] - g['err']), x, ty(g['value'] + g['err'])))
            out.append(line(x - 6, ty(g['value'] + g['err']), x + 6, ty(g['value'] + g['err'])))
            out.append(line(x - 6, ty(g['value'] - g['err']), x + 6, ty(g['value'] - g['err'])))
        for k, v in enumerate(g.get('pts', [])):
            out.append(f'<circle cx="{f1(x - 8 + 8 * k)}" cy="{f1(ty(v))}" r="2.6" fill="currentColor" stroke="none"/>')
        for j, lab in enumerate(g['label'].split('\n')):
            out.append(text(x, H - B + 14 + j * 13, lab, size=11))
    for a, b2, mark in sp.get('sig', []):
        xa, xb = L + bw * (a + 0.5), L + bw * (b2 + 0.5)
        top = max(G[a]['value'] + G[a].get('err', 0), G[b2]['value'] + G[b2].get('err', 0)) * 1.08 + ymax * 0.03 * (b2 - a)
        out.append(f'<path d="M{f1(xa)} {f1(ty(top) + 5)}V{f1(ty(top))}H{f1(xb)}V{f1(ty(top) + 5)}"/>')
        out.append(text((xa + xb) / 2, ty(top) - 8, mark, size=12, bold=True))
    return svg(W, H, ''.join(out))


KINDS = {'bars': bars, 'structure': structure, 'pedigree': pedigree, 'gel': gel, 'plot': plot, 'tree': tree, 'draw': draw}
BAD = re.compile(r'<script|foreignObject|\son\w+=|href=|<image|<iframe|<object|<embed|url\(', re.I)


def render(sp):
    s = KINDS[sp['kind']](sp)
    if BAD.search(s):
        raise ValueError(f'{sp["name"]}: SVG に使えない要素・属性がある')
    return s


def main(check=False):
    specs = sorted(SRC.glob('*.json'))
    index, bad, skipped = {}, [], 0
    try:
        import rdkit  # noqa: F401
        has_rdkit = True
    except ImportError:
        has_rdkit = False
    for p in specs:
        sp = json.loads(p.read_text(encoding='utf-8'))
        name = sp['name']
        if name != p.stem or not re.fullmatch(r'[a-z0-9][a-z0-9-]*', name):
            bad.append(f'{p.name}: 名前はファイル名と同じ英小文字・数字・ハイフンにする')
            continue
        if not sp.get('alt'):
            bad.append(f'{name}: alt（代替テキスト）が無い')
        index[name] = {k: sp[k] for k in ('alt', 'cap', 'w') if sp.get(k)}
        dest = OUT / f'{name}.svg'
        if sp['kind'] == 'structure' and not has_rdkit:
            skipped += 1
            if not dest.exists():
                bad.append(f'{name}: SVG が無い（RDKit を入れて作る）')
            continue
        s = render(sp) + '\n'
        if check:
            if not dest.exists() or dest.read_text(encoding='utf-8') != s:
                bad.append(f'{name}: SVG が作図仕様と違う → python3 tools/make_figs.py')
        else:
            OUT.mkdir(parents=True, exist_ok=True)
            dest.write_text(s, encoding='utf-8')
    names = set(index)
    for old in OUT.glob('*.svg'):
        if old.stem not in names:
            if check:
                bad.append(f'{old.name}: 作図仕様の無い SVG')
            else:
                old.unlink()
    ip = OUT / 'index.json'
    itext = json.dumps(index, ensure_ascii=False, indent=1, sort_keys=True) + '\n'
    if check:
        if not ip.exists() or ip.read_text(encoding='utf-8') != itext:
            bad.append('content/figs/index.json が古い → python3 tools/make_figs.py')
    else:
        OUT.mkdir(parents=True, exist_ok=True)
        ip.write_text(itext, encoding='utf-8')
    for b in bad:
        print('  ', b)
    print(f'図 {len(specs)}枚' + (f'（構造式 {skipped}枚は RDKit が無いので照合を飛ばした）' if skipped else '') + ('：問題あり' if bad else '：OK'))
    return not bad


if __name__ == '__main__':
    sys.exit(0 if main('--check' in sys.argv) else 1)
