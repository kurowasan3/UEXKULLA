#!/usr/bin/env python3
"""生物の問題と図の自動検査（R-03）。標準ライブラリだけを使う。

  python3 tools/audit_bio.py                 全データを検査して要約を表示する
  python3 tools/audit_bio.py --csv DIR       結果の一覧を DIR/audit_bio.csv に書く
  python3 tools/audit_bio.py --json PATH     結果を JSON で書く

結果の種類
  PASS  検査でき、整合している
  FAIL  検査でき、不整合を見つけた（合格条件の検査 B1・B2・C・D）
  SKIP  対象外、または自動で判定できない（失敗にしない。理由を付ける）
  WARN  警告用の検査（A・E）で疑わしいもの（失敗にしない）

検査の項目
  B1  図の統計量（SD・SEM）。図の stat.points が "raw" の群だけを、群ごとに検査する
  B2  図の統計量（CI95）。標本平均の両側 95% 信頼区間（t 分布）だけを検査する。B1 とは別
  C   図の説明文（alt）と、その図を参照する問題の生物名
  D   検算の式（content/quality/checks.json）。アプリの採点（js/answer.js）で、正答と同じ値・同じ許容誤差で比べる
  A   数値の正答と、解説の中の数値（WARN だけ）
  E   単位の表記の揺れ（WARN だけ）

注意：D の一致は「登録した検算式の計算値が、アプリの採点基準と一致した」ことだけを意味する。
式そのものの正しさ、式の変数や条件が問題文と合っているかは確かめない（式の人による確認は checks.json の review に記録する）。
正答の科学的な正しさの証明ではなく、人による学術的な確認とは別のものである。

--root は検査するデータの場所。検査の道具（tools/audit_bio_check.mjs）と、それが使う採点の部品（js/parser.js・js/answer.js）は、
この道具と同じリポジトリのものを使う（データは標準入力で渡すので、--root のデータを、この道具の採点の部品で検査する）。

終了コード
  0  合格条件の FAIL が、すべて既知の一覧（content/quality/audit_bio_known.json）にある
  1  一覧に無い FAIL がある
  2  定義の誤り（検算の式の未定義の変数、既知の一覧に今回の修正対象が入っている、など）
"""
import argparse
import csv
import datetime
import glob
import json
import math
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))

# ---------------------------------------------------------------- 許容誤差（事前に決めて固定する）
# 基本：相対誤差 5%。基準が 0 に近いときだけ、絶対誤差 eps を使う：|x - 基準| <= max(0.05|基準|, eps)
REL_TOL = 0.05
# B1・B2 の eps：図の目盛り（ticks）の最小の間隔の 1/100。ticks が無い図は 1e-9。
#   1/10 にすると、ふつうの大きさの誤差棒（例：目盛り 5 の図で SD 3.0 → 5% は 0.15）より eps（0.5）が大きくなり、
#   0 に近くない値まで絶対誤差で判定してしまうため、1/100 にした（検査を作る前に決めた値）。
TICK_EPS_FRACTION = 0.01
# D：採点の指定に書かれた許容誤差をそのまま使う（js/answer.js の checkField に任せる）

# 今回の修正対象（R-01）。既知の FAIL の一覧に入れてはならない
TARGET_PROBLEMS = {'BI-03-006', 'X-01-009', 'X-01-008', 'MI-01-007', 'EC-03-006'}
TARGET_FIGS = {'paper-errorbar', 'paper-sirna', 'growth-curve'}
TARGET_IDS = TARGET_PROBLEMS | {f'fig:{n}' for n in TARGET_FIGS} | {'concept:oxygen-transport'}

FAILING_CHECKS = {'B1', 'B2', 'C', 'D'}


def tolerance_info():
    return {'rel': REL_TOL, 'tick_eps_fraction': TICK_EPS_FRACTION, 'D': 'js/answer.js の採点の指定の許容誤差'}


def close(x, ref, eps):
    return abs(x - ref) <= max(REL_TOL * abs(ref), eps)


def fig_eps(fig):
    t = sorted(v for v in (fig.get('ticks') or []) if isinstance(v, (int, float)))
    steps = [b - a for a, b in zip(t, t[1:]) if b > a]
    return min(steps) * TICK_EPS_FRACTION if steps else 1e-9


def R(check, result, code, target, field='', msg='', problems=(), needs=''):
    return {'check': check, 'result': result, 'code': code, 'target': target, 'field': field,
            'msg': msg, 'problems': ','.join(problems), 'needs': needs}


# ---------------------------------------------------------------- 統計
def mean(xs):
    return sum(xs) / len(xs)


def sample_sd(xs):
    m = mean(xs)
    return math.sqrt(sum((x - m) ** 2 for x in xs) / (len(xs) - 1))


def _betacf(a, b, x):
    # 連分数（Numerical Recipes の betacf）
    MAXIT, EPS, FPMIN = 300, 3e-16, 1e-300
    qab, qap, qam = a + b, a + 1, a - 1
    c, d = 1.0, 1 - qab * x / qap
    d = 1 / (d if abs(d) > FPMIN else FPMIN)
    h = d
    for m in range(1, MAXIT + 1):
        m2 = 2 * m
        aa = m * (b - m) * x / ((qam + m2) * (a + m2))
        d = 1 + aa * d; d = 1 / (d if abs(d) > FPMIN else FPMIN)
        c = 1 + aa / c; c = c if abs(c) > FPMIN else FPMIN
        h *= d * c
        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
        d = 1 + aa * d; d = 1 / (d if abs(d) > FPMIN else FPMIN)
        c = 1 + aa / c; c = c if abs(c) > FPMIN else FPMIN
        de = d * c
        h *= de
        if abs(de - 1) < EPS:
            break
    return h


def betainc_reg(a, b, x):
    """正則化不完全ベータ関数 I_x(a, b)"""
    if x <= 0:
        return 0.0
    if x >= 1:
        return 1.0
    lbt = math.lgamma(a + b) - math.lgamma(a) - math.lgamma(b) + a * math.log(x) + b * math.log(1 - x)
    bt = math.exp(lbt)
    if x < (a + 1) / (a + b + 2):
        return bt * _betacf(a, b, x) / a
    return 1 - bt * _betacf(b, a, 1 - x) / b


def t_cdf(t, df):
    x = df / (df + t * t)
    p = 0.5 * betainc_reg(df / 2, 0.5, x)
    return 1 - p if t >= 0 else p


def t_ppf(q, df):
    """t 分布の分位点（二分法）"""
    lo, hi = -1e3, 1e3
    for _ in range(200):
        mid = (lo + hi) / 2
        if t_cdf(mid, df) < q:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def t_two_sided_p(t, df):
    """両側 p 値 = 2 P(T > |t|)。小さい p 値で桁落ちしないよう、上側の確率を不完全ベータ関数から直接求める"""
    x = df / (df + t * t)
    return betainc_reg(df / 2, 0.5, x)


def student_t_test(a, b):
    """独立 2 群・等分散を仮定（Student）・両側。戻り値：t, df, p"""
    na, nb = len(a), len(b)
    sp = math.sqrt(((na - 1) * sample_sd(a) ** 2 + (nb - 1) * sample_sd(b) ** 2) / (na + nb - 2))
    t = (mean(a) - mean(b)) / (sp * math.sqrt(1 / na + 1 / nb))
    df = na + nb - 2
    return t, df, t_two_sided_p(t, df)


def welch_t_test(a, b):
    """独立 2 群・等分散を仮定しない（Welch）・両側。自由度は Welch–Satterthwaite の式（小数になる）。戻り値：t, df, p"""
    va, vb = sample_sd(a) ** 2 / len(a), sample_sd(b) ** 2 / len(b)
    t = (mean(a) - mean(b)) / math.sqrt(va + vb)
    df = (va + vb) ** 2 / (va ** 2 / (len(a) - 1) + vb ** 2 / (len(b) - 1))
    return t, df, t_two_sided_p(t, df)


# ---------------------------------------------------------------- データの読み込み
def load_problems(root=ROOT):
    out = []
    for f in sorted(glob.glob(os.path.join(root, 'content/problems/*.json'))):
        if os.path.basename(f) == 'builtin.json':
            continue
        out += json.load(open(f, encoding='utf-8'))
    return out


def load_figs(root=ROOT):
    figs = {}
    for f in sorted(glob.glob(os.path.join(root, 'figs/*.json'))):
        d = json.load(open(f, encoding='utf-8'))
        figs[d.get('name') or os.path.splitext(os.path.basename(f))[0]] = d
    return figs


def load_json(path, default):
    return json.load(open(path, encoding='utf-8')) if os.path.exists(path) else default


FIG_REF = re.compile(r'\[\[図:([^\]]+)\]\]')


def fig_refs(problems, choices=None):
    """図の名前 → その図を参照する問題。
    問題文・正答・採点の指定・解説と、選択式の選択肢（content/choices.json の、その問題の項目）のどこかに [[図:名前]] がある問題"""
    choices = choices or {}
    refs = {}
    for p in problems:
        blob = json.dumps({k: p.get(k) for k in ('statement', 'answer', 'grading', 'solutions')}, ensure_ascii=False)
        blob += json.dumps(choices.get(p['id']), ensure_ascii=False)
        for name in set(FIG_REF.findall(blob)):
            refs.setdefault(name, []).append(p)
    return refs


# ---------------------------------------------------------------- B1・B2
ERR_WORDS = [('CI95', re.compile(r'信頼区間|CI')), ('SEM', re.compile(r'SEM|標準誤差')), ('SD', re.compile(r'SD|標準偏差'))]


def text_errbar(statement):
    """問題文の「誤差棒は …」の部分から、誤差棒の種類と n を読む。読めないものは None"""
    m = re.search(r'誤差棒(?:は|が)\s*([^，．。,]*)', statement)
    kind = None
    if m:
        kinds = [k for k, rx in ERR_WORDS if rx.search(m.group(1))]
        kind = kinds[0] if len(kinds) == 1 else None
    nm = re.findall(r'n\s*=\s*(\d+)', statement)
    n = int(nm[0]) if len(set(nm)) == 1 else None
    return kind, n


def merged_stat(fig, g):
    s = dict(fig.get('stat') or {})
    s.update(g.get('stat') or {})
    return s


def check_bars(name, fig, problems):
    out = []
    pids = [p['id'] for p in problems]
    target = f'fig:{name}'
    eps = fig_eps(fig)
    has_stat = bool(fig.get('stat')) or any(g.get('stat') for g in fig.get('groups', []))
    has_err = any('err' in g or 'ci' in g for g in fig.get('groups', []))
    if not has_stat:
        if has_err:
            # 誤差棒が描かれているのに、統計量の定義が無い：定義漏れの可能性（SKIP に埋もれさせず WARN で見える化する）
            out.append(R('B1', 'WARN', 'B1.stat_missing', target, 'stat', '誤差棒があるのに統計量の定義（stat）が無い（定義が未確認）', pids,
                         needs='点の種類（個々の測定値か）・誤差棒の種類・n'))
        # 誤差棒の無い図は、統計量の検査の対象外（結果を出さず、検査範囲の集計で数える）
        return out
    group_err_kinds = set()
    for i, g in enumerate(fig.get('groups', [])):
        st = merged_stat(fig, g)
        lab = str(g.get('label', '')).replace('\n', ' ')
        gf = f'groups[{i}]'
        kind = st.get('err')
        group_err_kinds.add(kind)
        if kind == 'CI95':
            out += check_ci95(name, fig, i, g, st, pids, eps)
            continue
        if kind not in ('SD', 'SEM'):
            out.append(R('B1', 'SKIP', 'B1.err_type_unknown', target, gf + '.stat.err', f'群 {i}「{lab}」：誤差棒の種類が不明', pids, needs='誤差棒の種類'))
            continue
        if st.get('points') != 'raw':
            out.append(R('B1', 'SKIP', 'B1.points_not_raw', target, gf + '.stat.points',
                         f'群 {i}「{lab}」：点が個々の測定値と確認されていない（points = {st.get("points")}）', pids,
                         needs='各群の個々の測定値（検定・統計量に使った観測値そのもの）・n'))
            continue
        pts = g.get('pts')
        if not pts:
            out.append(R('B1', 'SKIP', 'B1.no_raw_data', target, gf + '.pts', f'群 {i}「{lab}」：生データが無い', pids, needs='各群の個々の測定値'))
            continue
        n = len(pts)
        if st.get('n') is None:
            # n の定義が無いと、点の数との整合を確かめられない（点の数を n とみなして通さない）
            out.append(R('B1', 'SKIP', 'B1.n_undefined', target, gf + '.stat.n', f'群 {i}「{lab}」：n の定義（stat.n）が無い', pids, needs='n'))
            continue
        if st['n'] != n:
            out.append(R('B1', 'FAIL', 'B1.n_mismatch', target, gf + '.stat.n', f'群 {i}「{lab}」：n = {st["n"]} だが点は {n} 個', pids))
            continue
        if n < 2:
            out.append(R('B1', 'SKIP', 'B1.too_few_points', target, gf + '.pts', f'群 {i}「{lab}」：点が 2 個未満', pids))
            continue
        if 'err' not in g:
            # SD・SEM の定義があるのに、照合する誤差棒の値が無い：定義の不備。照合していないので PASS にしない
            out.append(R('B1', 'SKIP', 'B1.err_value_missing', target, gf + '.err',
                         f'群 {i}「{lab}」：誤差棒の種類（{kind}）の定義はあるが、誤差棒の値（err）が無い（定義の不備）', pids, needs='誤差棒の値（err）'))
            continue
        m, sd = mean(pts), sample_sd(pts)
        sem = sd / math.sqrt(n)
        ok = True
        checked = [f'n = {n}']
        if 'value' in g:
            checked.append(f'平均 {m:.4g}（value）')
            if not close(g['value'], m, eps):
                out.append(R('B1', 'FAIL', 'B1.mean_mismatch', target, gf + '.value', f'群 {i}「{lab}」：平均 {m:.4g} と value {g["value"]} が合わない', pids))
                ok = False
        want = sd if kind == 'SD' else sem
        checked.append(f'{kind} {want:.4g}（err）')
        if not close(g['err'], want, eps):
            code = 'B1.sd_mismatch' if kind == 'SD' else 'B1.sem_mismatch'
            out.append(R('B1', 'FAIL', code, target, gf + '.err',
                         f'群 {i}「{lab}」：点から計算した {kind} は {want:.4g}（SD {sd:.4g}・SEM {sem:.4g}）だが err は {g["err"]}', pids))
            ok = False
        if ok:
            note = '' if 'value' in g else '（value が無いので、平均は照合していない）'
            out.append(R('B1', 'PASS', 'B1.ok', target, gf, f'群 {i}「{lab}」：照合した項目 ' + '・'.join(checked) + note, pids))
    # 問題文の誤差棒の種類と n が、図の定義と一致するか（問題ごと）
    # 図の側：全群で誤差棒の種類と n が定義され、それぞれ1つに揃っているときだけ比べられる
    kinds = group_err_kinds
    ns = {merged_stat(fig, g).get('n') for g in fig.get('groups', [])}
    fig_unique = len(kinds) == 1 and None not in kinds and len(ns) == 1 and None not in ns
    for p in problems:
        tk, tn = text_errbar(p['statement']['tex'])
        if tk is None or tn is None:
            # 種類と n の両方を一意に読めたときだけ照合する（片方だけ読めても、照合したことにしない）
            miss = '・'.join(x for x, v in [('誤差棒の種類', tk), ('n', tn)] if v is None)
            out.append(R('B1', 'SKIP', 'B1.text_no_errbar_def', p['id'], 'statement', f'問題文から {miss} を一意に読めない（図 {name}）', [p['id']]))
            continue
        if not fig_unique:
            out.append(R('B1', 'SKIP', 'B1.fig_errbar_def_not_unique', p['id'], 'statement',
                         f'図 {name} の誤差棒の種類（{sorted(map(str, kinds))}）か n（{sorted(map(str, ns))}）が群ごとに揃っていない・欠けているので、問題文と比べられない', [p['id']]))
            continue
        fk, fn = next(iter(kinds)), next(iter(ns))
        bad = []
        if tk != fk:
            bad.append(('B1.text_err_type_mismatch', f'問題文は {tk}、図は {fk}'))
        if tn != fn:
            bad.append(('B1.text_n_mismatch', f'問題文は n = {tn}、図は n = {fn}'))
        for code, msg in bad:
            out.append(R('B1', 'FAIL', code, p['id'], 'statement', f'{msg}（図 {name}）', [p['id']]))
        if not bad:
            out.append(R('B1', 'PASS', 'B1.text_ok', p['id'], 'statement', f'問題文の誤差棒の種類（{tk}）と n（{tn}）が図 {name} と一致', [p['id']]))
    return out


def check_ci95(name, fig, i, g, st, pids, eps):
    target = f'fig:{name}'
    gf = f'groups[{i}]'
    lab = str(g.get('label', '')).replace('\n', ' ')
    if st.get('method') is None or st.get('df') is None:
        return [R('B2', 'SKIP', 'B2.definition_incomplete', target, gf + '.stat', f'群 {i}「{lab}」：信頼区間の計算法・自由度が特定できない', pids,
                  needs='計算法（t 分布）・自由度')]
    if st.get('method') != 't':
        return [R('B2', 'SKIP', 'B2.method_unsupported', target, gf + '.stat.method', f'群 {i}「{lab}」：t 分布による標本平均の区間以外（{st.get("method")}）', pids)]
    if st.get('points') != 'raw' or not g.get('pts'):
        return [R('B2', 'SKIP', 'B2.points_not_raw', target, gf + '.stat.points', f'群 {i}「{lab}」：生データが無い、または個々の測定値と確認されていない', pids,
                  needs='各群の個々の測定値')]
    pts = g['pts']
    n = len(pts)
    if st.get('n') is not None and st['n'] != n:
        return [R('B2', 'FAIL', 'B2.n_mismatch', target, gf + '.stat.n', f'群 {i}「{lab}」：n = {st["n"]} だが点は {n} 個', pids)]
    if st['df'] != n - 1:
        return [R('B2', 'SKIP', 'B2.df_rule_mismatch', target, gf + '.stat.df', f'群 {i}「{lab}」：df = {st["df"]} が n − 1 = {n - 1} と違う（1 標本の平均の区間の規則外）', pids)]
    if 'err' not in g and 'ci' not in g:
        return [R('B2', 'SKIP', 'B2.no_interval', target, gf, f'群 {i}「{lab}」：err も ci も無い', pids)]
    m, sd = mean(pts), sample_sd(pts)
    half = t_ppf(0.975, n - 1) * sd / math.sqrt(n)
    out, ok = [], True
    if 'value' in g and not close(g['value'], m, eps):
        out.append(R('B2', 'FAIL', 'B2.mean_mismatch', target, gf + '.value', f'群 {i}「{lab}」：平均 {m:.4g} と value {g["value"]} が合わない', pids)); ok = False
    if 'err' in g and not close(g['err'], half, eps):
        out.append(R('B2', 'FAIL', 'B2.halfwidth_mismatch', target, gf + '.err', f'群 {i}「{lab}」：95% 区間の半幅は {half:.4g} だが err は {g["err"]}', pids)); ok = False
    if 'ci' in g:
        lo, hi = g['ci']
        if not close(lo, m - half, eps):
            out.append(R('B2', 'FAIL', 'B2.ci_lower_mismatch', target, gf + '.ci[0]', f'群 {i}「{lab}」：下限は {m - half:.4g} だが {lo}', pids)); ok = False
        if not close(hi, m + half, eps):
            out.append(R('B2', 'FAIL', 'B2.ci_upper_mismatch', target, gf + '.ci[1]', f'群 {i}「{lab}」：上限は {m + half:.4g} だが {hi}', pids)); ok = False
    if ok:
        out.append(R('B2', 'PASS', 'B2.ok', target, gf, f'群 {i}「{lab}」：平均 {m:.4g} ± {half:.4g}（t, df = {n - 1}）', pids))
    return out


# ---------------------------------------------------------------- C：生物名
# 正規名: (同義語, 親)。親は複数でもよい。
# 親が CATEGORIES にある関係（例：細菌 ⊂ 微生物）は、分類学上の包含ではなく、便宜的なカテゴリ上の包含として扱う
CATEGORIES = {'微生物'}
ORGANISMS = {
    '生物': ([], []),
    '微生物': ([], ['生物']),
    '原核生物': ([], ['生物']),
    '真核生物': ([], ['生物']),
    '細菌': (['バクテリア'], ['原核生物', '微生物']),
    '古細菌': (['アーキア'], ['原核生物', '微生物']),
    '大腸菌': (['E. coli', 'E.coli', 'Escherichia coli'], ['細菌']),
    '枯草菌': (['B. subtilis', 'Bacillus subtilis'], ['細菌']),
    'シアノバクテリア': (['ラン藻'], ['細菌']),
    '真菌': (['菌類'], ['真核生物', '微生物']),
    '酵母': (['イースト'], ['真菌']),
    '出芽酵母': (['S. cerevisiae', 'Saccharomyces cerevisiae'], ['酵母']),
    '分裂酵母': (['S. pombe', 'Schizosaccharomyces pombe'], ['酵母']),
    'アカパンカビ': (['Neurospora'], ['真菌']),
    'ウイルス': ([], ['微生物']),
    'ファージ': (['バクテリオファージ'], ['ウイルス']),
    '動物': ([], ['真核生物']),
    '哺乳類': ([], ['動物']),
    'ヒト': (['Homo sapiens'], ['哺乳類']),
    'マウス': (['Mus musculus', 'ハツカネズミ'], ['哺乳類']),
    'ラット': (['Rattus norvegicus'], ['哺乳類']),
    'ショウジョウバエ': (['Drosophila'], ['動物']),
    '線虫': (['C. elegans', 'Caenorhabditis elegans'], ['動物']),
    'ゼブラフィッシュ': (['Danio rerio'], ['動物']),
    'アフリカツメガエル': (['Xenopus'], ['動物']),
    '植物': ([], ['真核生物']),
    'シロイヌナズナ': (['Arabidopsis'], ['植物']),
    'エンドウ': ([], ['植物']),
    'トウモロコシ': ([], ['植物']),
    'イネ': ([], ['植物']),
}
_TERMS = sorted(((s, k) for k, (syn, _) in ORGANISMS.items() for s in [k] + syn), key=lambda x: -len(x[0]))


def taxon_ancestors(k, acc=None):
    """分類学上の上位だけ（便宜的なカテゴリを通らない）"""
    acc = set() if acc is None else acc
    for p in ORGANISMS[k][1]:
        if p not in CATEGORIES and p not in acc:
            acc.add(p)
            taxon_ancestors(p, acc)
    return acc


def ancestors(k, acc=None):
    acc = set() if acc is None else acc
    for p in ORGANISMS[k][1]:
        if p not in acc:
            acc.add(p)
            ancestors(p, acc)
    return acc


KATA = '\u30a0-\u30ff'            # カタカナと長音（ー）
RANK = '科目属綱門'                 # 「イネ科」「ヒト科」は分類の階級の名前で、その生物そのものではない


def _term_rx(term):
    """語の境界つきの正規表現。カタカナの語は前後がカタカナでないこと（「ヒトデ」の中の「ヒト」、「コイネー」の中の「イネ」を拾わない）、
    英字の語は前後が英字でないこと。どの語も、直後が分類の階級（科・目・属など）なら拾わない"""
    e = re.escape(term)
    pre, post = '', f'(?![{RANK}])'
    if re.fullmatch(f'[{KATA}]+', term):
        pre, post = f'(?<![{KATA}])', f'(?![{KATA}{RANK}])'
    elif re.match('[A-Za-z]', term):
        pre, post = '(?<![A-Za-z])', f'(?![A-Za-z{RANK}])'
    return re.compile(pre + e + post)


_TERM_RX = [(_term_rx(t), k) for t, k in _TERMS]


def organisms_detail(text):
    """文中の生物名：正規名 → 文中で使われた表記の集合。上位分類にあたる語は除く"""
    found = {}
    t = text
    for rx, canon in _TERM_RX:
        for m in rx.finditer(t):
            found.setdefault(canon, set()).add(m.group(0))
        t = rx.sub('　', t)
    keep = {k for k in found if not any(k in ancestors(o) for o in found if o != k)}
    return {k: v for k, v in found.items() if k in keep}


def organisms_in(text):
    """文中の生物名（正規名の集合）。長い語から照合し、照合した部分は消す（「出芽酵母」の中の「酵母」を二重に数えない）"""
    found = set()
    t = text
    for rx, canon in _TERM_RX:
        if rx.search(t):
            found.add(canon)
            t = rx.sub('　', t)
    # 同じ文の中で、ほかの語の上位分類にあたる語は除く（「微生物（酵母）」→ 酵母）
    return {k for k in found if not any(k in ancestors(o) for o in found if o != k)}


def related(a, b):
    return a == b or a in ancestors(b) or b in ancestors(a)


def check_organisms(name, fig, problems):
    target = f'fig:{name}'
    alt = fig.get('alt', '')
    if not problems:
        return [R('C', 'SKIP', 'C.no_reference', target, 'alt', f'図 {name} を参照する問題が見つからない')]
    AD = organisms_detail(alt)
    A = set(AD)
    out = []
    for p in problems:
        BD = organisms_detail(p['statement']['tex'])
        B = set(BD)
        pid = [p['id']]
        if not A or not B:
            out.append(R('C', 'SKIP', 'C.no_organism', target, 'alt', f'{p["id"]}：{"図" if not A else "問題文"}に辞書の生物名が無い', pid))
        elif len(A) > 1 or len(B) > 1:
            out.append(R('C', 'SKIP', 'C.multiple_organisms', target, 'alt', f'{p["id"]}：生物が複数（図 {sorted(A)}・問題 {sorted(B)}）で一意に決まらない', pid))
        else:
            a, b = next(iter(A)), next(iter(B))
            if a == b and AD[a] & BD[b]:
                out.append(R('C', 'PASS', 'C.exact_match', target, 'alt', f'{p["id"]}：図と問題が同じ生物（同じ表記「{"・".join(sorted(AD[a] & BD[b]))}」）', pid))
            elif a == b:
                out.append(R('C', 'PASS', 'C.synonym_match', target, 'alt', f'{p["id"]}：図「{"・".join(sorted(AD[a]))}」と問題「{"・".join(sorted(BD[b]))}」は同義語', pid))
            elif a in taxon_ancestors(b) or b in taxon_ancestors(a):
                # 矛盾は無いことだけを示す。図の説明が十分に具体的かどうかは保証しない
                out.append(R('C', 'PASS', 'C.taxonomic_containment', target, 'alt',
                             f'{p["id"]}：図「{a}」と問題「{b}」は分類上の包含（矛盾は無いが、同じ生物を指すとは限らず、説明の具体性は保証しない）', pid))
            elif related(a, b):
                # 「微生物」のような便宜的なカテゴリを通る包含（分類学上の関係ではない）
                out.append(R('C', 'PASS', 'C.category_containment', target, 'alt',
                             f'{p["id"]}：図「{a}」と問題「{b}」は便宜的なカテゴリ上の包含（分類学上の関係ではない。矛盾は無いことだけを示す）', pid))
            else:
                out.append(R('C', 'FAIL', 'C.organism_conflict', target, 'alt', f'{p["id"]}：図は「{a}」、問題は「{b}」', pid))
    return out


# ---------------------------------------------------------------- D：検算の式
REVIEW_STATUS = ('unreviewed', 'reviewed')


def review_error(rv):
    """検算の式の、人による確認の記録の形式を確かめる。問題が無ければ None"""
    if not isinstance(rv, dict):
        return 'review が無い（unreviewed / reviewed のどちらかを書く）'
    if rv.get('status') not in REVIEW_STATUS:
        return f'status は unreviewed / reviewed のどちらか（今は {rv.get("status")!r}）'
    if rv['status'] != 'reviewed':
        return None                      # unreviewed は、確認者と日付を必須にしない
    by, date = rv.get('by'), rv.get('date')
    if not isinstance(by, str) or not by.strip():
        return f'reviewed なら、確認者（by）は空白だけでない文字列が要る（今は {by!r}）'
    # 1段目：形の検査。YYYY-MM-DD（ASCII の数字だけ）に限る。fromisoformat は Python 3.11 以降、区切りなし（20261221）や
    # 週日付（2026-W51-1）も受け入れるので、形はここで先に限定する。\d は全角数字なども含むので [0-9] を使う
    if not isinstance(date, str) or not re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}', date):
        return f'reviewed なら、日付（date）は YYYY-MM-DD の形（ASCII の数字）が要る（今は {date!r}）'
    try:
        datetime.date.fromisoformat(date)   # 2段目：実在する日付か（2026-02-30・2026-99-99 などを弾く。閏年は暦どおり）
    except ValueError:
        return f'date が実在しない日付（{date}）'
    return None


def check_formulas(checks, problems, node='node'):
    byid = {p['id']: p for p in problems}
    jobs, out = [], []
    for pid, parts in checks.items():
        if pid.startswith('_'):
            continue
        if pid not in byid:
            out.append(R('D', 'ERROR', 'D.unknown_problem', pid, '', '検算の式の問題が見つからない'))
            continue
        for part, c in parts.items():
            rv = c.get('review')
            bad = review_error(rv)
            if bad:
                out.append(R('D', 'ERROR', 'D.invalid_review', pid, part, f'検算の式の確認の記録が不正：{bad}', [pid]))
                continue
            jobs.append({'id': pid, 'part': part, 'expr': c['expr'], 'review': rv['status'],
                         'vars': {k: v['value'] for k, v in c.get('vars', {}).items()},
                         'field': c.get('field', 0), 'spec': byid[pid]['grading']['spec']})
    if jobs:
        r = subprocess.run([node, os.path.join(ROOT, 'tools/audit_bio_check.mjs')], input=json.dumps(jobs),
                           capture_output=True, text=True, cwd=ROOT)
        if r.returncode != 0:
            raise RuntimeError('audit_bio_check.mjs が失敗しました：' + r.stderr)
        for j, res in zip(jobs, json.loads(r.stdout)):
            st = res['status']
            if st == 'error':
                out.append(R('D', 'ERROR', res['code'], j['id'], j['part'], res['msg'], [j['id']]))
            elif st == 'pass':
                out.append(R('D', 'PASS', 'D.ok', j['id'], j['part'],
                             f'登録した検算式の計算値 {res["value"]:.6g} が採点基準 {res["spec"]} と一致（式の人による確認：{j["review"]}。'
                             f'式そのものの正しさや、問題文との対応は、この検査では確かめていない）', [j['id']]))
            else:
                out.append(R('D', 'FAIL', 'D.value_mismatch', j['id'], j['part'], f'登録した検算式の計算値 {res["value"]:.6g} が採点基準 {res["spec"]} と合わない（式の人による確認：{j["review"]}）', [j['id']]))
    have = set(checks)
    for p in problems:
        if p['id'] not in have:
            out.append(R('D', 'SKIP', 'D.no_check', p['id'], '', '検算の式が無い', [p['id']]))
    return out


# ---------------------------------------------------------------- A：数値の正答と解説（WARN）
SUB = re.compile(r'(?:^|\n|[．。]\s*)\((\d+)\)')


def split_parts(t):
    """小問ごとの文。最初の (n) より前の文は "" に入れる（解説が (1) の印なしで始まる場合）。各小問の文には次の (n) の印を含めない"""
    ms = list(SUB.finditer(t))
    if not ms:
        return {'': t}
    d = {'': t[:ms[0].start()]}
    for k, m in enumerate(ms):
        e = ms[k + 1].start() if k + 1 < len(ms) else len(t)
        d[m.group(1)] = d.get(m.group(1), '') + t[m.end():e]
    return d


NUM = re.compile(r'(?<![A-Za-z_])[-−]?\d+(?:\.\d+)?(?:\s*\\times\s*10\^\{?[-−]?\d+\}?)?')


def numbers_in(t):
    t = t.replace('{,}', '').replace('\\,', '').replace('−', '-')
    vals = []
    for m in NUM.finditer(t):
        s = m.group(0)
        mm = re.match(r'(-?\d+(?:\.\d+)?)(?:\s*\\times\s*10\^\{?(-?\d+)\}?)?', s)
        v = float(mm.group(1)) * (10 ** int(mm.group(2)) if mm.group(2) else 1)
        vals.append(v)
    for m in re.finditer(r'(?<!\d)10\^\{?(-?\d+)\}?', t):
        vals.append(10.0 ** int(m.group(1)))
    for m in re.finditer(r'\\d?frac\{(-?\d+(?:\.\d+)?)\}\{(\d+(?:\.\d+)?)\}', t):
        if float(m.group(2)):
            vals.append(float(m.group(1)) / float(m.group(2)))
    return vals


SPEC_NUM = re.compile(r'^(?:[^：]{1,80}：\s*)?(≈|~|約)?\s*(-?\d+(?:\.\d+)?(?:e-?\d+)?)\s*(?:\((\d+(?:\.\d+)?)%\))?\s*$')


def check_numbers(problems):
    out = []
    for p in problems:
        sol = split_parts(p['solutions'][0]['tex'])
        for line in p['grading']['spec'].split('\n'):
            m = re.match(r'\s*\((\d+)\)\s*(.*)$', line)
            n, body = (m.group(1), m.group(2)) if m else ('', line.strip())
            sm = SPEC_NUM.match(body.strip())
            if not sm:
                continue
            v = float(sm.group(2))
            tol = (float(sm.group(3)) / 100 if sm.group(3) else 0.02) if sm.group(1) else 1e-6
            # 小問の文が無ければ、最初の印より前の文（(1) の印なしで始まる解説）を使う
            txt = sol.get(n) if n in sol else ''
            if n == '1' or n not in sol:
                txt += sol.get('', '')
            nums = numbers_in(txt)
            if any(abs(x - v) <= tol * max(abs(v), abs(x), 1e-12) for x in nums):
                out.append(R('A', 'PASS', 'A.ok', p['id'], f'({n})' if n else '', f'正答 {v:g} が解説にある', [p['id']]))
            else:
                out.append(R('A', 'WARN', 'A.not_in_solution', p['id'], f'({n})' if n else '', f'正答 {v:g} が解説の数値に見つからない', [p['id']]))
    return out


# ---------------------------------------------------------------- E：表記の揺れ（WARN）
def check_notation(problems):
    out = []
    greek_mu = micro = 0
    hits = []
    for p in problems:
        blob = json.dumps(p, ensure_ascii=False)
        a, b = blob.count('μ'), blob.count('µ')
        greek_mu += a; micro += b
        if a and b:
            hits.append((p['id'], 'mixed'))
        elif b:
            hits.append((p['id'], 'micro'))
    major = 'μ（ギリシャ文字 U+03BC）' if greek_mu >= micro else 'µ（マイクロ記号 U+00B5）'
    for pid, kind in hits:
        if kind == 'mixed' or (kind == 'micro' and greek_mu >= micro):
            out.append(R('E', 'WARN', 'E.micro_sign', pid, '', f'マイクロの記号が {major} と揃っていない', [pid]))
    return out


# ---------------------------------------------------------------- 全体
def run(problems, figs, checks, node='node', choices=None):
    refs = fig_refs(problems, choices)
    res = []
    for name, fig in sorted(figs.items()):
        if fig.get('kind') == 'bars':
            res += check_bars(name, fig, refs.get(name, []))
    for name, fig in sorted(figs.items()):
        if fig.get('alt'):
            res += check_organisms(name, fig, refs.get(name, []))
    res += check_formulas(checks, problems, node)
    res += check_numbers(problems)
    res += check_notation(problems)
    return res


def coverage(res, problems, figs, checks):
    """検査が実際に届いた範囲。PASS の数とは別に示す（SKIP は失敗ではないが、検査の有効範囲を表す）"""
    kinds = {}
    for f in figs.values():
        kinds[f.get('kind')] = kinds.get(f.get('kind'), 0) + 1
    bars = [f for f in figs.values() if f.get('kind') == 'bars']
    with_err = [f for f in bars if any('err' in g or 'ci' in g for g in f.get('groups', []))]
    with_stat = [f for f in bars if f.get('stat') or any(g.get('stat') for g in f.get('groups', []))]
    b_groups = [r for r in res if r['check'] in ('B1', 'B2') and r['field'].startswith('groups[') and r['result'] in ('PASS', 'FAIL')]
    c_all = [r for r in res if r['check'] == 'C' and r['code'] != 'C.no_reference']
    c_ok = [r for r in c_all if r['result'] in ('PASS', 'FAIL')]
    c_pass = {}
    for r in c_all:
        if r['result'] == 'PASS':
            c_pass[r['code']] = c_pass.get(r['code'], 0) + 1
    numeric = 0
    for p in problems:
        for line in p['grading']['spec'].split('\n'):
            m = re.match(r'\s*\((\d+)\)\s*(.*)$', line)
            if SPEC_NUM.match((m.group(2) if m else line).strip()):
                numeric += 1
    entries = [(pid, part, c) for pid, parts in checks.items() if not pid.startswith('_') for part, c in parts.items()]
    review = {}
    for _, _, c in entries:
        st = (c.get('review') or {}).get('status', '（記録なし）')
        review[st] = review.get(st, 0) + 1
    d_done = [r for r in res if r['check'] == 'D' and r['result'] in ('PASS', 'FAIL')]
    return {
        'figures': {'total': len(figs), 'by_kind': kinds,
                    'not_checked_kinds': {k: v for k, v in kinds.items() if k != 'bars'}},
        'B': {'bars': len(bars), 'bars_with_error_bars': len(with_err), 'bars_with_stat': len(with_stat), 'groups_checked': len(b_groups)},
        'C': {'figure_problem_pairs': len(c_all), 'checkable': len(c_ok),
              'checkable_rate': f'{len(c_ok)}/{len(c_all)}', 'pass_by_kind': c_pass},
        'D': {'problems_total': len(problems), 'problems_with_check': len({e[0] for e in entries}),
              'problems_without_check': len(problems) - len({e[0] for e in entries}),
              'numeric_subitems_total': numeric, 'subitems_with_check': len(entries), 'subitems_checked': len(d_done),
              'formula_review_status': review},
    }


def key(r):
    return (r['target'], r['check'], r['code'], r['field'])


def apply_known(res, known):
    """既知の FAIL（ID・項目・理由コード・対象の項目の組）を照合する。戻り値：(新しい FAIL, 解消済みの候補, 定義の誤り)"""
    errors = []
    kset = set()
    kmsg = {}
    for k in known.get('known', []):
        t = (k['target'], k['check'], k['code'], k['field'])
        kset.add(t)
        if k.get('msg'):
            kmsg[t] = k['msg']
        if k['target'] in TARGET_IDS or any(x in TARGET_PROBLEMS for x in str(k.get('problems', '')).split(',')):
            errors.append(f'既知の一覧に今回の修正対象が入っている：{t}')
    fails = [r for r in res if r['result'] == 'FAIL']

    def is_known(r):
        # 組が同じでも、登録したときの内容（値の入った msg）と違えば、程度が変わった新しい FAIL とみなす
        return key(r) in kset and (key(r) not in kmsg or kmsg[key(r)] == r['msg'])
    new = [r for r in fails if not is_known(r)]
    now = {key(r) for r in fails}
    resolved = sorted(k for k in kset if k not in now)
    for r in res:
        if r['result'] == 'FAIL':
            r['known'] = is_known(r)
    return new, resolved, errors


def summarize(res):
    table = {}
    for r in res:
        table.setdefault(r['check'], {}).setdefault(r['result'], 0)
        table[r['check']][r['result']] += 1
    skip = {}
    for r in res:
        if r['result'] == 'SKIP':
            skip[r['code']] = skip.get(r['code'], 0) + 1
    return table, skip


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--csv', metavar='DIR')
    ap.add_argument('--json', metavar='PATH')
    ap.add_argument('--root', default=ROOT)
    a = ap.parse_args(argv)
    problems = load_problems(a.root)
    figs = load_figs(a.root)
    checks = load_json(os.path.join(a.root, 'content/quality/checks.json'), {})
    choices = load_json(os.path.join(a.root, 'content/choices.json'), {})
    known = load_json(os.path.join(a.root, 'content/quality/audit_bio_known.json'), {'known': []})
    res = run(problems, figs, checks, choices=choices)
    new, resolved, errors = apply_known(res, known)
    errors += [f'{r["target"]} {r["field"]}：{r["msg"]}' for r in res if r['result'] == 'ERROR']
    table, skip = summarize(res)
    cov = coverage(res, problems, figs, checks)
    print(f'audit_bio：問題 {len(problems)}・図 {len(figs)}・検算の式 {sum(len(v) for k, v in checks.items() if not k.startswith("_"))}')
    print('許容誤差：' + json.dumps(tolerance_info(), ensure_ascii=False))
    for c in ['B1', 'B2', 'C', 'D', 'A', 'E']:
        t = table.get(c, {})
        print(f'  {c}: ' + '  '.join(f'{k} {t.get(k, 0)}' for k in ['PASS', 'FAIL', 'SKIP', 'WARN', 'ERROR']))
    if skip:
        print('SKIP の理由：' + '、'.join(f'{k} {v}' for k, v in sorted(skip.items())))
    b, c, d = cov['B'], cov['C'], cov['D']
    print('検査が届いた範囲（PASS の数は、この範囲の中だけの結果）：')
    print(f'  B：棒グラフ {b["bars"]} 枚（誤差棒あり {b["bars_with_error_bars"]}・統計量の定義あり {b["bars_with_stat"]}）、検査した群 {b["groups_checked"]}。'
          f'数値を検査しない図の種類：' + '、'.join(f'{k} {v}' for k, v in sorted(cov['figures']['not_checked_kinds'].items(), key=lambda x: str(x[0]))))
    print(f'  C：図と問題の組 {c["figure_problem_pairs"]} のうち検査できたもの {c["checkable_rate"]}（PASS の内訳 ' +
          '、'.join(f'{k} {v}' for k, v in sorted(c['pass_by_kind'].items())) + '。分類上の包含は矛盾が無いことだけを示す）')
    print(f'  D：検算の式がある問題 {d["problems_with_check"]}/{d["problems_total"]}、式のある小問 {d["subitems_with_check"]}'
          f'（数値で答える小問は全部で {d["numeric_subitems_total"]}）、検算できた小問 {d["subitems_checked"]}、'
          f'式の人による確認 ' + '、'.join(f'{k} {v}' for k, v in sorted(d['formula_review_status'].items())) +
          '。D の PASS は、その式が採点の指定と一致したことだけを示し、計算問題全体の正しさを示さない')
    known_fails = [r for r in res if r['result'] == 'FAIL' and r.get('known')]
    if known_fails:
        print(f'既知の FAIL（範囲外・未修正）：{len(known_fails)}')
    for r in new:
        print(f'  新しい FAIL：{r["check"]} {r["target"]} {r["field"]} [{r["code"]}] {r["msg"]}')
    for k in resolved:
        print(f'  解消済みの候補（既知の一覧にあるが FAIL にならない）：{k}')
    for e in errors:
        print(f'  定義の誤り：{e}')
    if a.csv:
        os.makedirs(a.csv, exist_ok=True)
        with open(os.path.join(a.csv, 'audit_bio.csv'), 'w', newline='', encoding='utf-8') as f:
            w = csv.DictWriter(f, fieldnames=['check', 'result', 'code', 'target', 'field', 'problems', 'msg', 'needs', 'known'])
            w.writeheader()
            for r in res:
                w.writerow({k: r.get(k, '') for k in w.fieldnames})
    if a.json:
        json.dump({'tolerance': tolerance_info(), 'summary': table, 'skip_reasons': skip, 'coverage': cov, 'results': res,
                   'new_fails': new, 'resolved_candidates': [list(k) for k in resolved], 'errors': errors},
                  open(a.json, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    if errors:
        return 2
    return 1 if new else 0


if __name__ == '__main__':
    sys.exit(main())
