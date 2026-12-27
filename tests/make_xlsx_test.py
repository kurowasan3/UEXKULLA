#!/usr/bin/env python3
"""管理表づくり（tools/make_xlsx.py）：手元に管理表が無い環境で作り直しても，問題 ID と検証の記録が変わらない"""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent.parent
passed = failed = 0


def ok(c, m):
    global passed, failed
    if c:
        passed += 1
    else:
        failed += 1
        print('  FAIL ' + m)


def make(root):
    r = subprocess.run([sys.executable, str(root / 'tools/make_xlsx.py'), str(root / 'out.xlsx')], capture_output=True, text=True)
    if r.returncode:
        return r, {}
    rows = load_workbook(root / 'out.xlsx', read_only=True)['問題一覧'].iter_rows(values_only=True)
    head = next(rows)
    recs = [dict(zip(head, x)) for x in rows]
    (root / 'out.xlsx').unlink()
    return r, {x['ID']: x for x in recs}


content = {p['id']: p for f in (ROOT / 'content/problems').glob('*.json') for p in json.loads(f.read_text(encoding='utf-8'))}
with tempfile.TemporaryDirectory() as d:
    t = Path(d)
    for x in ('tools', 'new', 'content/problems'):     # private/ と管理表は写さない（新しい環境と同じ）
        shutil.copytree(ROOT / x, t / x, ignore=shutil.ignore_patterns('__pycache__'))
    r, rows = make(t)
    ok(r.returncode == 0, '管理表を作れる：' + r.stderr[-300:])
    made = {k: v for k, v in content.items() if k in rows}
    ok(len(rows) == len(list(made)) and len(rows) > 400, f'管理表の ID がすべて公開済みの ID（{len(rows)}問）')
    bad = [k for k, v in made.items() if rows[k]['問題文（LaTeX）'].strip() != v['statement']['tex'].strip()]
    ok(not bad, f'同じ ID は同じ問題を指す：{bad[:5]}')
    bad = [k for k, v in made.items() for c, h in (('dual', '検証:二重解答'), ('sympy', '検証:SymPy等'), ('human', '検証:人間確認'))
           if v['quality']['checks'][c] != (rows[k][h] == '済')]
    ok(not bad, f'検証の記録が変わらない：{bad[:5]}')

    # 解説を直した問題は，検証の記録を引き継がない（確かめ直す）
    f, items, it = next((f, a, p) for f in sorted((t / 'new').glob('*.json')) for a in [json.loads(f.read_text(encoding='utf-8'))]
                        for p in a if content[p['id']]['quality']['checks']['dual'])
    it['solution'] += '（書き足し）'
    f.write_text(json.dumps(items, ensure_ascii=False), encoding='utf-8')
    _, rows = make(t)
    ok(rows[it['id']]['検証:二重解答'] != '済', '内容を直した問題は検証済みにしない')

    # id の無い公開済みの問題があれば止める（並び順で ID が振り直され，学習記録が別の問題に結びつくのを防ぐ）
    del it['id']
    f.write_text(json.dumps(items, ensure_ascii=False), encoding='utf-8')
    r, _ = make(t)
    ok(r.returncode != 0 and 'id の無い' in r.stderr, 'id の無い公開済みの問題があれば止める')

print(f'管理表づくり：{passed} 件合格' + (f'，{failed} 件失敗' if failed else ''))
sys.exit(1 if failed else 0)
