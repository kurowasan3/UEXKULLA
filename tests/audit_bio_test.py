#!/usr/bin/env python3
"""tools/audit_bio.py（生物向けの自動検査）の単体テスト。

- 修正前の本物のデータ（tests/fixtures/audit_bio/before/）で、検査で確かめられる誤りを FAIL として見つけ、
  確かめられないもの（点が何の値か分からない図）は SKIP にして必要なデータを報告すること。
- 人工のデータ（tests/fixtures/audit_bio/synthetic/）で、B1・B2 が PASS と FAIL を正しく分けること。
- 今のデータ（直した後）で、今回の修正対象に FAIL が無いこと。
"""
import copy
import math
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
import audit_bio as A

FX = ROOT / 'tests/fixtures/audit_bio'
passed = failed = 0


def ok(c, m):
    global passed, failed
    if c:
        passed += 1
    else:
        failed += 1
        print('  FAIL ' + m)


def codes(res, result=None):
    return [r['code'] for r in res if result is None or r['result'] == result]


# ---------------------------------------------------------------- 修正前の本物のデータ
before = json.load(open(FX / 'before/problems.json', encoding='utf-8'))['problems']
bfig = {p.stem: json.load(open(p, encoding='utf-8')) for p in (FX / 'before/figs').glob('*.json')}
ann = json.load(open(FX / 'before/stat_annotations.json', encoding='utf-8'))
byid = {p['id']: p for p in before}

# 修正前の図には stat が無い → B1 は SKIP（必要なデータを報告）
r = A.check_bars('paper-errorbar', bfig['paper-errorbar'], [byid['X-01-009']])
ok(codes(r) == ['B1.stat_missing'] and r[0]['result'] == 'WARN' and r[0]['needs'], f'修正前の図（誤差棒はあるが stat なし）は WARN（定義が未確認）で必要なデータを報告（{codes(r)}）')
nobar = {'kind': 'bars', 'groups': [{'label': 'a', 'value': 3}, {'label': 'b', 'value': 5}]}
ok(A.check_bars('nobar', nobar, []) == [], 'B1：誤差棒の無い棒グラフは統計量の検査の対象外（結果を出さない）')

# 修正前の問題文の事実から stat を書き起こしたもの（測定値は加えていない）を当てる
def annotated(name):
    f = copy.deepcopy(bfig[name])
    f['stat'] = ann[name]['stat']
    return f

# X-01-009：問題文が「各点は個々の測定値」と明示 → 点から SD を計算でき、SD 3.0 と合わないので FAIL
r = A.check_bars('paper-errorbar', annotated('paper-errorbar'), [byid['X-01-009']])
ok(codes(r, 'FAIL') == ['B1.sd_mismatch', 'B1.sd_mismatch'], f'X-01-009（修正前）：SD の不一致を両群で FAIL（{codes(r, "FAIL")}）')
ok(any('2.582' in x['msg'] for x in r if x['result'] == 'FAIL'), 'X-01-009（修正前）：点から計算した SD 2.582 を報告')
ok([x['field'] for x in r if x['result'] == 'FAIL'] == ['groups[0].err', 'groups[1].err'], '群は番号で識別し、対象の項目を報告')

# X-01-008：各点が検定に使った観測値か確定できない（points = unknown）→ 再計算せず SKIP、必要なデータを報告
r = A.check_bars('paper-sirna', annotated('paper-sirna'), [byid['X-01-008']])
grp = [x for x in r if x['target'] == 'fig:paper-sirna']
ok(len(grp) == 4 and all(x['code'] == 'B1.points_not_raw' and x['result'] == 'SKIP' for x in grp),
   f'X-01-008（修正前）：点の意味が未確定なので 4 群とも SKIP（{codes(grp)}）')
ok(all('個々の測定値' in x['needs'] for x in grp), 'X-01-008（修正前）：SKIP に必要なデータ（個々の測定値・n）を書く')
ok(not codes(r, 'FAIL'), 'X-01-008（修正前）：架空の測定値を使って FAIL を作らない')

# C：growth-curve（修正前の alt は「細菌」、問題は「酵母」）→ FAIL
r = A.check_organisms('growth-curve', bfig['growth-curve'], [byid['MI-01-007']])
ok(codes(r) == ['C.organism_conflict'] and r[0]['result'] == 'FAIL', f'C（修正前）：細菌 と 酵母 は明確な矛盾で FAIL（{codes(r)}）')

RV = {'status': 'unreviewed', 'by': None, 'date': None}
# D：BI-03-006（修正前の正答 4.54）に、決めた条件（N = 2×10^5、c = 10）の検算の式を当てる → FAIL
chk = {'BI-03-006': {'(2)': {'review': RV, 'expr': 'N*exp(-c)', 'vars': {'N': {'value': 2e5}, 'c': {'value': 10}}}}}
r = A.check_formulas(chk, [byid['BI-03-006']])
ok(codes(r) == ['D.value_mismatch'] and r[0]['result'] == 'FAIL', f'D（修正前）：検算 9.08 と正答 4.54 の不一致を FAIL（{codes(r)}）')
# 正答と同じ条件の式なら PASS（採点と同じ許容誤差で比べている）
r = A.check_formulas({'BI-03-006': {'(1)': {'review': RV, 'expr': 'N*exp(-c)', 'vars': {'N': {'value': 1e5}, 'c': {'value': 5}}}}}, [byid['BI-03-006']])
ok(codes(r) == ['D.ok'], f'D：(1) の検算 673.8 は採点の指定 ≈674 (1%) と一致（{codes(r)}）')
# 採点の許容誤差（1%）を超えると FAIL、内側なら PASS（js/answer.js と同じ）
r1 = A.check_formulas({'BI-03-006': {'(1)': {'review': RV, 'expr': 'x', 'vars': {'x': {'value': 674 * 1.009}}}}}, [byid['BI-03-006']])
r2 = A.check_formulas({'BI-03-006': {'(1)': {'review': RV, 'expr': 'x', 'vars': {'x': {'value': 674 * 1.012}}}}}, [byid['BI-03-006']])
ok(codes(r1) == ['D.ok'] and codes(r2) == ['D.value_mismatch'], 'D：採点の指定の許容誤差（1%）の内と外を正しく分ける')
# vars に無い名前・許していない式はエラー（定義の誤り）
r = A.check_formulas({'BI-03-006': {'(2)': {'review': RV, 'expr': 'N*exp(-c)', 'vars': {'N': {'value': 2e5}}}}}, [byid['BI-03-006']])
ok(r[0]['result'] == 'ERROR' and r[0]['code'] == 'D.undefined_variable', 'D：vars に無い名前を使った式はエラー')
for bad in ['__import__("os")', 'process.exit(1)', 'N; c', 'globalThis']:
    r = A.check_formulas({'BI-03-006': {'(2)': {'review': RV, 'expr': bad, 'vars': {'N': {'value': 1}, 'c': {'value': 1}}}}}, [byid['BI-03-006']])
    ok(r[0]['result'] == 'ERROR' and r[0]['code'] in ('D.parse_error', 'D.undefined_variable', 'D.not_finite'), f'D：許していない式を、式の解析の段階で拒む（{bad} → {r[0]["code"]}）')

# ---------------------------------------------------------------- 人工のデータ（B1・B2）
syn = json.load(open(FX / 'synthetic/bars.json', encoding='utf-8'))
ok(codes(A.check_bars('s', syn['sd_ok'], [])) == ['B1.ok'], 'B1：SD が点と一致すれば PASS')
ok(codes(A.check_bars('s', syn['sem_bad'], [])) == ['B1.sem_mismatch'], 'B1：SEM と書いて SD の大きさの誤差棒は FAIL')
r = A.check_bars('s', syn['override'], [])
ok(codes(r) == ['B1.ok', 'B1.ok', 'B1.ok', 'B1.n_mismatch'], f'B1：群ごとの上書き（err・n）を合わせ、n と点の数の違いは FAIL（{codes(r)}）')
ok(r[3]['field'] == 'groups[3].stat.n', 'B1：n の不一致の対象の項目は groups[3].stat.n')
r = A.check_bars('s', syn['means'], [])
ok(codes(r) == ['B1.points_not_raw'] and r[0]['needs'], 'B1：points = means は SKIP（平均値の点から SD を推測しない）')
ok(codes(A.check_bars('s', syn['near0'], [])) == ['B1.ok'], 'B1：基準が 0 に近いときは目盛りから決めた絶対誤差を使う')
n0 = copy.deepcopy(syn['near0']); n0['groups'][0]['value'] = 0.05
ok(codes(A.check_bars('s', n0, [])) == ['B1.mean_mismatch'], 'B1：絶対誤差の外は FAIL')
ok(codes(A.check_bars('s', syn['ci_ok'], [])) == ['B2.ok'], 'B2：半幅と両端が t 区間と一致すれば PASS')
r = A.check_bars('s', syn['ci_bad'], [])
ok(sorted(codes(r)) == ['B2.ci_lower_mismatch', 'B2.ci_upper_mismatch', 'B2.halfwidth_mismatch'], f'B2：SD を半幅にした区間は、半幅と両端の両方で FAIL（{codes(r)}）')
ok(codes(A.check_bars('s', syn['ci_nodf'], [])) == ['B2.definition_incomplete'], 'B2：計算法・自由度の無い CI95 は SKIP')
ok(codes(A.check_bars('s', syn['ci_df'], [])) == ['B2.df_rule_mismatch'], 'B2：df が n − 1 と違う CI95 は SKIP')
ok(codes(A.check_bars('s', syn['ci_norm'], [])) == ['B2.method_unsupported'], 'B2：正規分布による区間は SKIP（規則外）')
# 分位点：df = 1, 2 の閉じた逆関数（df = 1：tan(π(q − 1/2))、df = 2：(2q − 1)/√(2q(1 − q))）と、端の確率まで照合
for q in [0.6, 0.9, 0.975, 0.995, 0.999, 0.9995]:
    ok(abs(A.t_ppf(q, 1) / math.tan(math.pi * (q - 0.5)) - 1) < 1e-9, f't の分位点 df = 1 の閉じた式と一致（q = {q}）')
    ok(abs(A.t_ppf(q, 2) / ((2 * q - 1) / math.sqrt(2 * q * (1 - q))) - 1) < 1e-9, f't の分位点 df = 2 の閉じた式と一致（q = {q}）')
for q, df in [(0.975, 3), (0.975, 3.68), (0.995, 1.5), (0.999, 7)]:
    ok(abs(A.t_cdf(A.t_ppf(q, df), df) - q) < 1e-12, f't の分位点を累積分布に戻すと元の確率（q = {q}, df = {df}）')
for df, q in [(1, 12.706), (2, 4.303), (3, 3.182), (10, 2.228), (30, 2.042)]:
    ok(abs(A.t_ppf(0.975, df) - q) < 5e-4, f't の分位点 df = {df}：{A.t_ppf(0.975, df):.4f}（表の値 {q}）')
ok(abs(A.t_cdf(0.943, 6) - (1 - 0.191)) < 2e-3, 't の累積分布（t = 0.943, df = 6 の片側 p ≈ 0.19）')

# ---- t 分布の計算を、検査の道具とは独立した基準で確かめる
#   1) 閉じた式：df = 1（コーシー分布）F(t) = 1/2 + atan(t)/π、df = 2：F(t) = 1/2 + t / (2√(2 + t²))
#   2) 別の実装：mpmath（sympy に付属。CI では sympy を入れている）の不完全ベータ関数と数値積分
import math
for t in [-30.0, -2.5, -0.3, 0.0, 0.7, 4.0, 1000.0]:
    ok(abs(A.t_cdf(t, 1) - (0.5 + math.atan(t) / math.pi)) < 1e-12, f'CDF df = 1 の閉じた式と一致（t = {t}）')
    ok(abs(A.t_cdf(t, 2) - (0.5 + t / (2 * math.sqrt(2 + t * t)))) < 1e-12, f'CDF df = 2 の閉じた式と一致（t = {t}）')
for t, df in [(2.0, 3), (1.3, 7.5), (10.155, 3.679), (0.9428, 6)]:
    ok(abs(A.t_cdf(-t, df) - (1 - A.t_cdf(t, df))) < 1e-13, f'対称性 F(−t) = 1 − F(t)（t = {t}, df = {df}）')
    ok(abs(A.t_two_sided_p(t, df) - 2 * (1 - A.t_cdf(abs(t), df))) < 1e-12, f'両側 p = 2(1 − F(|t|))（t = {t}, df = {df}）')
    ok(A.t_two_sided_p(-t, df) == A.t_two_sided_p(t, df), f'両側 p は t の符号によらない（t = {t}）')
# 小さい p 値：df = 2 の閉じた式で、両側 p = 1 − |t|/√(2 + t²) を桁落ちしない形 2/(√(2+t²)(√(2+t²)+|t|)) と比べる
for t in [100.0, 1e3, 1e5]:
    exact = 2 / (math.sqrt(2 + t * t) * (math.sqrt(2 + t * t) + t))
    ok(abs(A.t_two_sided_p(t, 2) / exact - 1) < 1e-9, f'小さい p 値の相対精度（df = 2, t = {t:g}, p = {exact:.3g}）')
try:
    import mpmath as mp
    mp.mp.dps = 40
    def ref_p(t, df):
        # 別の実装 1：mpmath の正則化不完全ベータ関数
        return mp.betainc(df / 2, 0.5, 0, df / (df + t * t), regularized=True)
    def ref_p_quad(t, df):
        # 別の実装 2：t 分布の密度を数値積分して上側の確率を 2 倍する
        c = mp.gamma((df + 1) / 2) / (mp.sqrt(df * mp.pi) * mp.gamma(df / 2))
        return 2 * mp.quad(lambda x: c * (1 + x * x / df) ** (-(df + 1) / 2), [abs(t), mp.inf])
    for t, df in [(0.9428, 6), (10.155, 3.679), (1.3, 7.5), (2.5, 2.2), (6.0, 30), (50.0, 3.3)]:
        r1, r2 = float(ref_p(t, df)), float(ref_p_quad(t, df))
        p = A.t_two_sided_p(t, df)
        ok(abs(p / r1 - 1) < 1e-9 and abs(p / r2 - 1) < 1e-7, f'両側 p を mpmath（不完全ベータ・数値積分）と照合（t = {t}, df = {df}：{p:.6g} / {r1:.6g} / {r2:.6g}）')
    # 検定の関数：X-01-008（対照 siRNA と X の siRNA）・X-01-009 の記録の値を、mpmath で独立に計算したものと照合
    def ref_welch(a, b):
        a, b = [mp.mpf(x) for x in a], [mp.mpf(x) for x in b]
        ma, mb = sum(a) / len(a), sum(b) / len(b)
        va = sum((x - ma) ** 2 for x in a) / (len(a) - 1) / len(a)
        vb = sum((x - mb) ** 2 for x in b) / (len(b) - 1) / len(b)
        t = (ma - mb) / mp.sqrt(va + vb)
        df = (va + vb) ** 2 / (va ** 2 / (len(a) - 1) + vb ** 2 / (len(b) - 1))
        return float(t), float(df), float(ref_p(t, df))
    ctrl, kd = [88, 97, 103], [36, 40, 47]
    t, df, p = A.welch_t_test(ctrl, kd)
    rt, rdf, rp = ref_welch(ctrl, kd)
    ok(abs(t - rt) < 1e-9 and abs(df - rdf) < 1e-9 and abs(p / rp - 1) < 1e-8, f'Welch（X-01-008）：t {t:.4f}・df {df:.4f}・p {p:.3g} が mpmath の値と一致')
    ok(abs(t - 10.155) < 1e-3 and abs(df - 3.679) < 1e-3 and abs(p - 0.000802) < 2e-6, 'Welch（X-01-008）：修正の記録の値（t 10.155、df 3.679、p 0.00080）と一致')
    t, df, p = A.student_t_test(ctrl, kd)
    ok(df == 4 and abs(p - 0.000529) < 2e-6, f'Student（X-01-008、参考）：df 4・p {p:.3g}')
    t, df, p = A.student_t_test([8.1, 11.7, 12.9, 15.3], [6.1, 9.7, 10.9, 13.3])
    ok(df == 6 and abs(t - 0.9428) < 1e-4 and abs(p - float(ref_p(mp.mpf(t), 6))) < 1e-12 and abs(p - 0.382) < 1e-3, f'Student（X-01-009）：df 6・t {t:.4f}・p {p:.4f}')
except ImportError:
    # 独立した実装との照合が黙って省略されないように、mpmath が無いときは失敗にする（CI では sympy と一緒に入る）。
    # 手元で mpmath を入れられないときだけ、AUDIT_BIO_ALLOW_NO_MPMATH=1 で省略できる
    import os
    ok(os.environ.get('AUDIT_BIO_ALLOW_NO_MPMATH') == '1', 'mpmath が無いので、t 分布の独立した照合ができない（pip install sympy で入る）')

# 問題文の誤差棒の定義と図の照合
p = {'id': 'T-1', 'statement': {'tex': '誤差棒は標準偏差（SD），各群 n = 4 である．[[図:s]]'}}
ok(A.text_errbar(p['statement']['tex']) == ('SD', 4), '問題文の「誤差棒は …」から種類と n を読む')
ok(A.text_errbar('誤差棒は標準偏差（SD），n = 4．(1) SEM = SD/√n を求めよ') == ('SD', 4), '問題文の後ろの「SEM = SD/√n」に引きずられない')
r = A.check_bars('s', syn['sem_bad'], [p])
ok('B1.text_err_type_mismatch' in codes(r) and 'B1.text_n_mismatch' in codes(r), '問題文（SD, n = 4）と図（SEM, n = 3）の食い違いは FAIL')

# ---------------------------------------------------------------- C：生物名
fig = {'alt': ''}
def C(alt, st):
    return codes(A.check_organisms('f', {'alt': alt}, [{'id': 'T', 'statement': {'tex': st}}]))
ok(C('大腸菌の増殖曲線', 'E. coli を培養した') == ['C.synonym_match'], 'C：同義語（大腸菌 と E. coli）は PASS（synonym_match）')
ok(C('大腸菌の増殖曲線', '大腸菌を培養した') == ['C.exact_match'], 'C：同じ表記は PASS（exact_match）')
r = A.check_organisms('f', {'alt': '細菌の増殖曲線'}, [{'id': 'T', 'statement': {'tex': '大腸菌を培養した'}}])
ok(codes(r) == ['C.taxonomic_containment'] and '具体性は保証しない' in r[0]['msg'], 'C：分類上の包含は taxonomic_containment（矛盾が無いことだけを示すと明記）')
ok(C('微生物（酵母）の増殖曲線', '酵母を培養した') == ['C.exact_match'], 'C：「微生物（酵母）」は酵母として読む')
ok(C('出芽酵母の細胞', '酵母の細胞周期') == ['C.taxonomic_containment'], 'C：出芽酵母 ⊂ 酵母 は分類上の包含')
ok(C('細菌の増殖曲線', '酵母を培養した') == ['C.organism_conflict'], 'C：細菌 と 酵母 は明確な矛盾で FAIL')
ok(C('増殖曲線', '酵母を培養した') == ['C.no_organism'], 'C：図に生物名が無ければ SKIP')
ok(C('マウスとヒトの比較', 'ヒトの遺伝子') == ['C.multiple_organisms'], 'C：複数の生物は SKIP（一意に決まらない）')
ok(C('ツパイの骨格', 'ツパイの骨') == ['C.no_organism'], 'C：辞書に無い語は SKIP')
ok(codes(A.check_organisms('f', {'alt': '細菌'}, [])) == ['C.no_reference'], 'C：図を参照する問題が無ければ SKIP')
probs = [{'id': 'U-1', 'statement': {'tex': '酵母の図 [[図:g]]'}}, {'id': 'U-2', 'statement': {'tex': 'マウスの話（図なし）'}}]
refs = A.fig_refs(probs)
ok([p['id'] for p in refs.get('g', [])] == ['U-1'], 'C：図を参照していない問題は比較の対象にしない')
refs = A.fig_refs(probs, {'U-2': {'spec': '(1) 選択{ [[図:h]] | [[図:i]] }'}})
ok([p['id'] for p in refs.get('h', [])] == ['U-2'], 'C：選択式の選択肢（content/choices.json）の中の図の参照も数える')
ok(C('ヒトデの胚', 'ヒトデの発生') == ['C.no_organism'], 'C：「ヒトデ」の中の「ヒト」を拾わない')
ok(A.organisms_in('コイネーを話す') == set() and A.organisms_in('イネ科の草') == set(), 'C：「コイネー」の中の「イネ」、分類の階級「イネ科」を拾わない')
ok(A.organisms_in('イネの葉') == {'イネ'} and A.organisms_in('ヒトの細胞') == {'ヒト'}, 'C：境界のある「イネ」「ヒト」は拾う')
ok(A.organisms_in('E. colis') == set() and A.organisms_in('E. coli の培養') == {'大腸菌'}, 'C：英字の語の境界')

# ---------------------------------------------------------------- A：読み取り
ok(set(A.split_parts('(1) $P(0)=1$．(2) $3$')) - {''} == {'1', '2'}, 'A：P(0) の (0) を小問と読まない')
sp = A.split_parts('はじめに 7 個．(2) 答えは 9')
ok('7' in sp[''] and '(2)' not in sp[''] and sp['2'].strip() == '答えは 9', 'A：最初の印より前の文を残し、次の (n) の印を前の小問に含めない')
sp = A.split_parts('(1) 値は 5．(2) 値は 8')
ok('2' not in sp['1'], 'A：小問 (1) の文に次の印「(2)」の数字が混ざらない')
pa = {'id': 'T', 'grading': {'spec': '(1) 2\n(2) 3'}, 'solutions': [{'tex': '全部で\\textbf{2つ}．\n\n(2) 残りは $\\boldsymbol{3}$'}]}
ok(codes(A.check_numbers([pa])) == ['A.ok', 'A.ok'], 'A：解説が (1) の印なしで始まっても、(1) の値を見つける（GE-03-002 の誤検出の修正）')
ok(100000.0 in A.numbers_in(r'$\boldsymbol{10^{5}}$') and 2e5 in A.numbers_in(r'$2\times10^{5}$'), 'A：10^{5}・a\\times10^{n} を読む')
ok(0.75 in A.numbers_in(r'$\dfrac{3}{4}$'), 'A：分数を読む')

# ---------------------------------------------------------------- 既知の FAIL の照合
res = [A.R('C', 'FAIL', 'C.organism_conflict', 'fig:x', 'alt', 'm'), A.R('B1', 'FAIL', 'B1.sd_mismatch', 'fig:y', 'groups[0].err', 'm')]
known = {'known': [{'target': 'fig:x', 'check': 'C', 'code': 'C.organism_conflict', 'field': 'alt'},
                   {'target': 'fig:y', 'check': 'B1', 'code': 'B1.sem_mismatch', 'field': 'groups[0].err'},
                   {'target': 'fig:z', 'check': 'C', 'code': 'C.organism_conflict', 'field': 'alt'}]}
new, resolved, errors = A.apply_known(copy.deepcopy(res), known)
ok([r['target'] for r in new] == ['fig:y'], '既知の組と同じ FAIL は許し、理由コードだけ違う FAIL は新しい FAIL にする')
ok(('fig:z', 'C', 'C.organism_conflict', 'alt') in resolved and ('fig:y', 'B1', 'B1.sem_mismatch', 'groups[0].err') in resolved, '一覧にあるが FAIL にならない組を解消済みの候補として報告')
res2 = [A.R('B1', 'FAIL', 'B1.sd_mismatch', 'fig:y', 'groups[1].err', 'm')]
new, _, _ = A.apply_known(res2, {'known': [{'target': 'fig:y', 'check': 'B1', 'code': 'B1.sd_mismatch', 'field': 'groups[0].err'}]})
ok(len(new) == 1, '対象の項目だけ違う FAIL も新しい FAIL にする')
_, _, errors = A.apply_known([], {'known': [{'target': 'fig:paper-sirna', 'check': 'B1', 'code': 'B1.sem_mismatch', 'field': 'groups[0].err'}]})
ok(errors, '今回の修正対象を既知の一覧に入れると定義の誤りになる')
kn = {'known': [{'target': 'fig:y', 'check': 'B1', 'code': 'B1.sd_mismatch', 'field': 'groups[0].err', 'msg': 'SD は 2.0 だが err は 3'}]}
same = [A.R('B1', 'FAIL', 'B1.sd_mismatch', 'fig:y', 'groups[0].err', 'SD は 2.0 だが err は 3')]
worse = [A.R('B1', 'FAIL', 'B1.sd_mismatch', 'fig:y', 'groups[0].err', 'SD は 1.0 だが err は 3')]
ok(A.apply_known(same, kn)[0] == [] and len(A.apply_known(worse, kn)[0]) == 1, '既知の FAIL：登録時の内容（値）と変わったら、同じ組でも新しい FAIL にする')

# ---------------------------------------------------------------- 今のデータ（直した後）
problems, figs = A.load_problems(), A.load_figs()
checks = A.load_json(ROOT / 'content/quality/checks.json', {})
now = A.run(problems, figs, checks)
tgt = [r for r in now if r['result'] in ('FAIL', 'ERROR') and (r['target'] in A.TARGET_IDS or any(x in A.TARGET_PROBLEMS for x in r['problems'].split(',')))]
ok(not tgt, '今のデータで、今回の修正対象に FAIL が無い：' + '; '.join(f'{r["target"]} {r["code"]}' for r in tgt))
sirna = figs.get('paper-sirna', {})
q8 = next(p for p in problems if p['id'] == 'X-01-008')
st = sirna.get('stat', {})
if st.get('points') != 'raw':
    ok(not sirna.get('sig') and '**' not in q8['statement']['tex'] and 'p<0.01' not in q8['statement']['tex'].replace(' ', ''),
       'X-01-008：点が検定の観測値と確定していないのに、有意差の表示（sig・**・p<0.01）が残っていない')
else:
    ok('Welch' in q8['statement']['tex'] or '等分散' in q8['statement']['tex'], 'X-01-008：有意差を表示するなら、検定の条件を問題文に書く')


# ---------------------------------------------------------------- 2回目のレビューで直した「誤った PASS」の経路（人工のデータ）
def BF(groups, stat=None, ticks=(0, 5, 10, 15, 20)):
    f = {'kind': 'bars', 'ticks': list(ticks), 'groups': groups}
    if stat is not None:
        f['stat'] = stat
    return f
G4 = [6.1, 9.7, 10.9, 13.3]          # 平均 10.0、標本 SD 3.000
# ① 問題文から、種類と n の両方を一意に読めたときだけ照合する
full = BF([{'label': 'a', 'value': 10, 'err': 3, 'pts': G4}], {'points': 'raw', 'err': 'SD', 'n': 4})
def text_codes(fig, st):
    return [r['code'] for r in A.check_bars('s', fig, [{'id': 'T', 'statement': {'tex': st}}]) if r['target'] == 'T']
ok(text_codes(full, '誤差棒は標準偏差（SD），各群 n = 4．') == ['B1.text_ok'], '①：種類と n の両方が読めて一致すれば text_ok')
ok(text_codes(full, '各群 n = 4 で測った．') == ['B1.text_no_errbar_def'], '①：n だけ読めて種類が読めなければ SKIP（text_ok にしない）')
ok(text_codes(full, '誤差棒は標準偏差（SD）である．') == ['B1.text_no_errbar_def'], '①：種類だけ読めて n が読めなければ SKIP')
ok(text_codes(full, '誤差棒は標準偏差（SD），n = 4 と n = 5 の群がある．') == ['B1.text_no_errbar_def'], '①：n が複数あれば SKIP')
mixed = BF([{'label': 'a', 'value': 10, 'err': 3, 'pts': G4, 'stat': {'err': 'SD'}},
            {'label': 'b', 'value': 10, 'err': 1.5, 'pts': G4, 'stat': {'err': 'SEM'}}], {'points': 'raw', 'n': 4})
ok(text_codes(mixed, '誤差棒は標準偏差（SD），各群 n = 4．') == ['B1.fig_errbar_def_not_unique'], '①：図の誤差棒の種類が群ごとに違えば、問題文と比べず SKIP')
nmix = BF([{'label': 'a', 'value': 10, 'err': 3, 'pts': G4}, {'label': 'b', 'value': 10, 'err': 3, 'pts': G4, 'stat': {'n': None}}], {'points': 'raw', 'err': 'SD', 'n': 4})
ok(text_codes(nmix, '誤差棒は標準偏差（SD），各群 n = 4．') == ['B1.fig_errbar_def_not_unique'], '①：図の n が一部の群で欠けていれば、問題文と比べず SKIP')
# ② 照合する統計量が無ければ PASS にしない
r = A.check_bars('s', BF([{'label': 'a', 'pts': G4}], {'points': 'raw', 'err': 'SD', 'n': 4}), [])
ok(codes(r) == ['B1.err_value_missing'] and r[0]['result'] == 'SKIP', f'②：value も err も無い群は PASS にしない（{codes(r)}）')
r = A.check_bars('s', BF([{'label': 'a', 'value': 10, 'pts': G4}], {'points': 'raw', 'err': 'SD', 'n': 4}), [])
ok(codes(r) == ['B1.err_value_missing'], '②：SD の定義があるのに err が無い群は、value が一致しても PASS にしない')
r = A.check_bars('s', BF([{'label': 'a', 'err': 3, 'pts': G4}], {'points': 'raw', 'err': 'SD', 'n': 4}), [])
ok(codes(r) == ['B1.ok'] and '平均は照合していない' in r[0]['msg'] and 'value' not in r[0]['msg'].split('（value')[0], '②：value が無い群の PASS は「平均は照合していない」と明記する')
r = A.check_bars('s', full, [])
ok(codes(r) == ['B1.ok'] and '平均 10（value）' in r[0]['msg'] and 'SD 3（err）' in r[0]['msg'] and 'n = 4' in r[0]['msg'], '②：PASS には照合した項目（n・平均・SD）を書く')
# ③ n の定義が無ければ SKIP
r = A.check_bars('s', BF([{'label': 'a', 'value': 10, 'err': 3, 'pts': G4}], {'points': 'raw', 'err': 'SD'}), [])
ok(codes(r) == ['B1.n_undefined'] and r[0]['needs'] == 'n', '③：stat.n が無ければ、点の数との整合を確かめられないので SKIP')
r = A.check_bars('s', BF([{'label': 'a', 'value': 10, 'err': 3, 'pts': G4}], {'points': 'raw', 'err': 'SD'}),
                 [{'id': 'T', 'statement': {'tex': '誤差棒は標準偏差（SD），各群 n = 4．'}}])
ok('B1.text_ok' not in codes(r) and 'B1.fig_errbar_def_not_unique' in codes(r), '③：図に n が無ければ、問題文に n = 4 とあっても text_ok にしない')

# ⑤ 検算の式の、人による確認の記録の形式
def D(rv):
    c = {'expr': 'N*exp(-c)', 'vars': {'N': {'value': 1e5}, 'c': {'value': 5}}}
    if rv is not None:
        c['review'] = rv
    r = A.check_formulas({'BI-03-006': {'(1)': c}}, [byid['BI-03-006']])
    return r[0]['result'], r[0]['code']
ok(D(None) == ('ERROR', 'D.invalid_review'), '⑤：review が無い式は ERROR')
ok(D({'status': 'checked'}) == ('ERROR', 'D.invalid_review'), '⑤：status は unreviewed / reviewed だけ（ほかは ERROR）')
ok(D({'status': 'reviewed', 'by': None, 'date': None}) == ('ERROR', 'D.invalid_review'), '⑤：reviewed なのに確認者・日付が無ければ ERROR')
ok(D({'status': 'reviewed', 'by': 'human:x', 'date': '12/20'}) == ('ERROR', 'D.invalid_review'), '⑤：日付は YYYY-MM-DD')
ok(D({'status': 'reviewed', 'by': 'human:x', 'date': '2026-12-21'}) == ('PASS', 'D.ok'), '⑤：形式の正しい reviewed は通る')
ok(D({'status': 'unreviewed'}) == ('PASS', 'D.ok'), '⑤：unreviewed は確認者・日付なしでよい')
# ⑤（追加）：reviewed の確認者は空白だけでない文字列、日付は実在する日付
for date in ['2026-99-99', '2026-02-30', '2025-02-29', '2026-13-01', '2026-00-10', '2026-04-31']:
    ok(D({'status': 'reviewed', 'by': 'human:x', 'date': date}) == ('ERROR', 'D.invalid_review'), f'⑤：実在しない日付 {date} は ERROR')
for by in ['   ', '\t', '', 123]:
    ok(D({'status': 'reviewed', 'by': by, 'date': '2026-12-21'}) == ('ERROR', 'D.invalid_review'), f'⑤：確認者 {by!r}（空白だけ・空・文字列でない）は ERROR')
ok(D({'status': 'reviewed', 'by': 'human:x', 'date': 20261221}) == ('ERROR', 'D.invalid_review'), '⑤：日付が文字列でなければ ERROR')
for date in ['2024-02-29', '2026-12-21', '2000-02-29']:
    ok(D({'status': 'reviewed', 'by': 'human:x', 'date': date}) == ('PASS', 'D.ok'), f'⑤：実在する日付 {date}（閏日を含む）は通る')
ok(D({'status': 'unreviewed', 'by': None, 'date': None}) == ('PASS', 'D.ok'), '⑤：unreviewed は確認者・日付が空でも通る')
ok(D({'status': 'unreviewed', 'by': '   ', 'date': '2026-99-99'}) == ('PASS', 'D.ok'), '⑤：unreviewed では確認者・日付を検査しない（必須にしない）')
# ⑤（追加 2）：レビューで確かめたい 4 点
# 1. reviewed・unreviewed 以外の status は、確認者・日付が正しくても ERROR
for st in ['REVIEWED', 'Reviewed', 'reviewed ', '', None, 'approved', 1, True]:
    ok(D({'status': st, 'by': 'human:x', 'date': '2026-12-21'}) == ('ERROR', 'D.invalid_review'), f'⑤：status {st!r} は ERROR')
ok(D({'by': 'human:x', 'date': '2026-12-21'}) == ('ERROR', 'D.invalid_review'), '⑤：status が無ければ ERROR')
ok(D('reviewed') == ('ERROR', 'D.invalid_review'), '⑤：review が辞書でなければ ERROR')
# 2. by と date の両方があっても、片方が不正なら ERROR
ok(D({'status': 'reviewed', 'by': 'human:x', 'date': '2026-02-30'}) == ('ERROR', 'D.invalid_review'), '⑤：by が正しく date が不正 → ERROR')
ok(D({'status': 'reviewed', 'by': '  ', 'date': '2026-12-21'}) == ('ERROR', 'D.invalid_review'), '⑤：date が正しく by が不正 → ERROR')
# 3. 前後の空白：date は空白を含めば拒否する（正規化しない）。by は空白だけでなければ受け入れる（前後の空白も、そのまま記録として残す）
for date in [' 2026-12-21', '2026-12-21 ', '2026-12-21\n', '\t2026-12-21']:
    ok(D({'status': 'reviewed', 'by': 'human:x', 'date': date}) == ('ERROR', 'D.invalid_review'), f'⑤：前後に空白のある日付 {date!r} は拒否（正規化しない）')
ok(D({'status': 'reviewed', 'by': ' human:x ', 'date': '2026-12-21'}) == ('PASS', 'D.ok'), '⑤：確認者は、前後に空白があっても空白だけでなければ受け入れる')
# ⑤（追加 3）：日付の形は YYYY-MM-DD に限る。fromisoformat が受け入れるほかの ISO の形も、1段目の形の検査で拒否する
import datetime as _dt
for date in ['20261221', '2026-W51-1', '2026W511', '2026-355', '2026355', '2026-12-21T00:00', '2026-12', '26-12-21', '2026-1-5', '2026/12/21', '+2026-12-21']:
    r = D({'status': 'reviewed', 'by': 'human:x', 'date': date})
    msg = A.review_error({'status': 'reviewed', 'by': 'human:x', 'date': date})
    ok(r == ('ERROR', 'D.invalid_review') and 'YYYY-MM-DD の形' in msg, f'⑤：YYYY-MM-DD 以外の形 {date!r} は、形の誤りとして ERROR')
for date in ['２０２６-１２-２１', '٢٠٢٦-١٢-٢١']:
    msg = A.review_error({'status': 'reviewed', 'by': 'human:x', 'date': date})
    ok(D({'status': 'reviewed', 'by': 'human:x', 'date': date}) == ('ERROR', 'D.invalid_review') and 'YYYY-MM-DD の形' in msg, f'⑤：ASCII でない数字の日付 {date!r} は、形の誤りとして ERROR（「実在しない日付」ではない）')
# 文字列全体の一致：末尾・先頭の改行を拒否する（re.match と $ では、末尾の改行の直前でも一致してしまう。fullmatch を使う）
for date in ['2026-12-21\n', '\n2026-12-21', '2026-12-21\r\n', '2026-12-21\r', '2026-12-21\n\n']:
    msg = A.review_error({'status': 'reviewed', 'by': 'human:x', 'date': date})
    ok(D({'status': 'reviewed', 'by': 'human:x', 'date': date}) == ('ERROR', 'D.invalid_review') and 'YYYY-MM-DD の形' in msg, f'⑤：改行を含む日付 {date!r} は、形の誤りとして ERROR')
# 1段目がなければ通ってしまうことの確認：今の Python の fromisoformat は区切りなし・週日付を受け入れる
try:
    _dt.date.fromisoformat('2026-W51-1'); ok(True, '（参考）この Python の fromisoformat は週日付を受け入れる。だから形の検査が先に要る')
except ValueError:
    ok(True, '（参考）この Python の fromisoformat は週日付を受け入れない（形の検査は、どの版でも同じ結果にするために要る）')
# 4. 1つの式の記録が不正でも、ほかの式の判定は欠けない（順序によらない）
good = {'review': {'status': 'reviewed', 'by': 'human:x', 'date': '2026-12-21'}, 'expr': 'N*exp(-c)', 'vars': {'N': {'value': 1e5}, 'c': {'value': 5}}}
bad = {'review': {'status': 'reviewed', 'by': 'human:x', 'date': '2026-99-99'}, 'expr': 'N*exp(-c)', 'vars': {'N': {'value': 2e5}, 'c': {'value': 10}}}
for order in [{'(1)': good, '(2)': bad}, {'(2)': bad, '(1)': good}]:
    r = A.check_formulas({'BI-03-006': order}, [byid['BI-03-006']])
    got = sorted((x['field'], x['result'], x['code']) for x in r)
    ok(got == [('(1)', 'PASS', 'D.ok'), ('(2)', 'ERROR', 'D.invalid_review')], f'⑤：不正な記録の式（(2)）があっても、ほかの式（(1)）は判定される（順序 {list(order)}：{got}）')
r = A.check_formulas({'BI-03-006': {'(2)': bad}, 'X-01-009': {'(1)': {'review': RV, 'expr': 'x', 'vars': {'x': {'value': 1.5}}}}}, [byid['BI-03-006'], byid['X-01-009']])
ok(sorted((x['target'], x['result']) for x in r) == [('BI-03-006', 'ERROR'), ('X-01-009', 'PASS')], '⑤：別の問題の式の判定も欠けない')
r = A.check_formulas({'BI-03-006': {'(1)': {'review': RV, 'expr': 'N*exp(-c)', 'vars': {'N': {'value': 1e5}, 'c': {'value': 5}}}}}, [byid['BI-03-006']])
ok('独立' not in r[0]['msg'] and '登録した検算式の計算値' in r[0]['msg'] and 'unreviewed' in r[0]['msg'], '④：D の PASS は「登録した検算式の計算値が採点基準と一致」と表示し、「独立した検算」と書かない')

# ⑥ 便宜的なカテゴリ（微生物）と分類学上の包含を分ける
ok(C('微生物の増殖', 'ウイルスの増殖') == ['C.category_containment'], '⑥：ウイルス ⊂ 微生物 は便宜的なカテゴリ上の包含（分類学上の包含ではない）')
ok(C('微生物の増殖', '酵母の増殖') == ['C.category_containment'], '⑥：酵母 ⊂ 微生物 も便宜的なカテゴリ上の包含')
ok(C('真菌の菌糸', '酵母の出芽') == ['C.taxonomic_containment'], '⑥：酵母 ⊂ 真菌 は分類学上の包含')
ok(C('ウイルス粒子', '細菌の細胞') == ['C.organism_conflict'], '⑥：ウイルス と 細菌 は矛盾（微生物を通して包含とみなさない）')
ok('微生物' not in A.taxon_ancestors('ウイルス') and '微生物' not in A.taxon_ancestors('細菌'), '⑥：分類学上の上位に「微生物」を含めない')

# ---------------------------------------------------------------- --root：別の場所のデータを検査する
import tempfile, shutil, subprocess
tmp = Path(tempfile.mkdtemp())
try:
    (tmp / 'content/problems').mkdir(parents=True); (tmp / 'content/quality').mkdir(parents=True); (tmp / 'figs').mkdir()
    prob = copy.deepcopy(byid['BI-03-006'])          # 修正前（正答 4.54）
    json.dump([prob], open(tmp / 'content/problems/T.json', 'w'), ensure_ascii=False)
    json.dump({'BI-03-006': {'(2)': {'review': RV, 'expr': 'N*exp(-c)', 'vars': {'N': {'value': 2e5}, 'c': {'value': 10}}}}},
              open(tmp / 'content/quality/checks.json', 'w'))
    out = tmp / 'o.json'
    rc = subprocess.run([sys.executable, str(ROOT / 'tools/audit_bio.py'), '--root', str(tmp), '--json', str(out)], capture_output=True, text=True).returncode
    d = json.load(open(out))
    ok(rc == 1 and [r['code'] for r in d['results'] if r['check'] == 'D' and r['result'] != 'SKIP'] == ['D.value_mismatch'] and d['coverage']['D']['problems_total'] == 1,
       f'--root：指定した場所のデータ（問題・検算の式）を、この道具の採点の部品で検査する（終了コード {rc}）')
finally:
    shutil.rmtree(tmp)

cov = A.coverage(now, problems, figs, checks)
ok(cov['D']['problems_with_check'] == 1 and cov['D']['subitems_checked'] == 2 and cov['D']['formula_review_status'] == {'unreviewed': 2},
   f'検査の範囲：D は 1 問・2 小問、式は人の確認前（{cov["D"]}）')
bars_expected = sum(1 for f in figs.values() if f.get('kind') == 'bars')   # 図の数は増えるので、固定値ではなく独立に数えて照合する
ok(cov['C']['checkable_rate'] == f"{cov['C']['checkable']}/{cov['C']['figure_problem_pairs']}"
   and cov['B']['bars'] == bars_expected and bars_expected > 0
   and cov['B']['bars_with_error_bars'] <= cov['B']['bars']
   and cov['B']['bars_with_stat'] <= cov['B']['bars'],
   f"検査の範囲：C の検査できた割合と、B の対象を出す（棒グラフ {cov['B']['bars']} 枚・誤差棒 {cov['B']['bars_with_error_bars']}・統計量 {cov['B']['bars_with_stat']}）")
print(f'audit_bio_test: {passed} 件 OK' + (f'、{failed} 件失敗' if failed else ''))
sys.exit(1 if failed else 0)
