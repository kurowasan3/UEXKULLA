#!/usr/bin/env python3
"""内容の点検：問題ごとに，直す・確かめる必要のありそうな点を一覧にする（候補を出すだけで，何も書きかえない）

    python3 tools/audit_content.py                 項目ごとの件数と例
    python3 tools/audit_content.py --csv 出力.csv    問題 ID・分野・項目・詳細の一覧
    python3 tools/audit_content.py --check         形だけで誤りと分かる項目があれば終了コード 1（tests/run.mjs で使う）

「誤り」は形だけで決まるもの，「要確認」は人が読んで判断するもの．内容が正しいかどうかは，この道具では分からない．
"""
import argparse
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
import build_learn as BL  # noqa: E402

FIG = re.compile(r'\[\[図:([^\]]*)\]\]')
NOT_NUMERIC = re.compile(r'(?:選択|複数選択|順序|語句|化学式|反応式)\{|記述：')
ERRORS = ['図の参照先が無い', '図の代替テキストが無い', '「図」タグが無い', '計算が無いのに「計算」タグ']
LABELS = ERRORS + ['似た問題', '解説が短い', '概念との対応が無い', '検算の記録が無い', '出典の記録が無い', '人の確認が未完了']


def has_number(spec):
    """数値・式を答える欄が 1 つでもあるか（選択・語句・記述などの欄だけなら False）"""
    for line in spec.split('\n'):
        depth, parts = 0, ['']
        for ch in line:                      # { } の外の ; で欄を分ける
            depth += (ch == '{') - (ch == '}')
            if ch == ';' and depth == 0:
                parts.append('')
            else:
                parts[-1] += ch
        if any(p.strip() and not NOT_NUMERIC.search(p) for p in parts):
            return True
    return False


def grams(p):
    """似た問題を探すための 3 文字の重なり（問題文と，入力用の答え）"""
    t = re.sub(r'\\[a-zA-Z]+|[\s{}$\\，．、。]', '', p['statement']['tex'] + (p.get('grading') or {}).get('spec', ''))
    return {t[i:i + 3] for i in range(len(t) - 2)}


def audit(problems, figs, linked, similar=0.5):
    out = []
    add = lambda p, label, detail='': out.append((p['id'], p['field'], label, detail))
    sets = [(p, grams(p)) for p in problems]
    for i, (p, g) in enumerate(sets):
        sol = '\n'.join(s['tex'] for s in p['solutions'])
        spec = (p.get('grading') or {}).get('spec', '')
        for n in sorted(set(FIG.findall(p['statement']['tex'] + p['answer']['tex'] + sol + p['idea']['tex'] + spec))):
            if n not in figs:
                add(p, '図の参照先が無い', n)
            elif not figs[n].get('alt'):
                add(p, '図の代替テキストが無い', n)
        if FIG.search(p['statement']['tex']) and '図' not in p['tags']:
            add(p, '「図」タグが無い')
        if '計算' in p['tags'] and not has_number(spec):
            add(p, '計算が無いのに「計算」タグ')
        if len(re.sub(r'\s', '', sol)) < 100:
            add(p, '解説が短い', f'{len(sol)}字')
        if p['id'] not in linked:
            add(p, '概念との対応が無い')
        c = (p.get('quality') or {}).get('checks') or {}
        if not (c.get('dual') or c.get('sympy')):
            add(p, '検算の記録が無い')
        if not c.get('human'):
            add(p, '人の確認が未完了')
        if not (p.get('provenance') or {}).get('source'):
            add(p, '出典の記録が無い')
        for o, h in sets[i + 1:]:
            r = len(g & h) / len(g | h) if g and h else 0
            if r >= similar:
                add(p, '似た問題', f'{o["id"]}（{r:.2f}）')
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--csv')
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    problems = [p for f in sorted((ROOT / 'content/problems').glob('*.json')) for p in json.loads(f.read_text(encoding='utf-8'))
                if (p.get('quality') or {}).get('status', 'published') != 'hidden']
    figs = json.loads((ROOT / 'content/figs/index.json').read_text(encoding='utf-8'))
    linked = BL.link_problems(BL.load(ROOT / 'content/learn/concepts.json', 'concepts'), BL.problems_of(ROOT / 'content'))[1]
    rows = audit(problems, figs, linked)
    n = Counter(r[2] for r in rows)
    print(f'{len(problems)}問')
    for label in LABELS:
        ex = [r[0] + (f' {r[3]}' if r[3] else '') for r in rows if r[2] == label]
        print(f'  [{"誤り" if label in ERRORS else "要確認"}] {label}：{n[label]}件' + (f'（例 {"，".join(ex[:3])}）' if ex and len(ex) < len(problems) else ''))
    if a.csv:
        with open(a.csv, 'w', newline='', encoding='utf-8-sig') as f:
            csv.writer(f).writerows([('問題ID', '分野', '項目', '詳細'), *rows])
    bad = [r for r in rows if r[2] in ERRORS]
    if a.check and bad:
        print('\n'.join(f'{r[0]}：{r[2]} {r[3]}' for r in bad))
        sys.exit(1)


if __name__ == '__main__':
    main()
