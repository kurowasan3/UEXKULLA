"""概念と問題の自動対応（tools/build_learn.py の link_problems）が、多義語や部分一致で誤って結びつかないか"""
import json
import sys
from pathlib import Path
root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root / 'tools'))
import build_learn as BL  # noqa: E402

C = [{'id': 'splice', 'fields': ['MB-04'], 'match': ['NMD', 'スプライシング']},
     {'id': 'hb', 'fields': ['PH-02'], 'match': ['ヘモグロビン', '協同性'], 'matchOwn': ['協同性']}]
P = [dict(id='a', f='NS-04', tags=[], th='NMDA 受容体の同時検出', lv=1), dict(id='b', f='MB-04', tags=[], th='NMD による品質管理', lv=1),
     dict(id='c', f='QB-01', tags=['協同性'], th='スイッチ', lv=1), dict(id='d', f='PH-04', tags=['協同性'], th='別分野', lv=1),
     dict(id='e', f='BC-01', tags=['ヘモグロビン'], th='', lv=1)]
prob, byp = BL.link_problems(C, P)
assert prob['splice'] == ['b'], prob
assert sorted(prob['hb']) == ['d', 'e'], prob

# 実データ：以前まちがって結びついていたもの／正しく残るべきもの
B = json.loads((root / 'data/learn.json').read_text(encoding='utf-8'))['byProblem']
for pid, bad in [('NS-04-002', 'splicing'), ('DB-02-002', 'population-growth'), ('QB-01-004', 'oxygen-transport'),
                 ('EV-03-005', 'antibody'), ('PL-03-001', 'endocrine'), ('PL-02-001', 'kidney')]:
    assert bad not in B.get(pid, []), (pid, bad)
for pid, good in [('NS-04-002', 'plasticity'), ('PH-03-004', 'endocrine'), ('BC-01-004', 'oxygen-transport'), ('EC-01-001', 'population-growth')]:
    assert good in B.get(pid, []), (pid, good)
print('概念と問題の対応：OK')
