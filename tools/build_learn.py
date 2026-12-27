"""学ぶのデータ（content/learn/）→ data/learn.json

  python3 tools/build_learn.py            content/learn と content/problems から作る（tools/build_app_data.py からも呼ばれる）
  python3 tools/build_learn.py --check    data/learn.json が最新か・参照が切れていないかを確かめる

中心は概念データベース（concepts.json）。教材（図・アニメーション・因果・法則・実験・データ・配列）は
それぞれ扱う概念 ID を concepts に持つ。問題との対応は、概念の match（語）と問題のタグ・テーマから自動で計算する。
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KINDS = ['diagrams', 'anims', 'nets', 'laws', 'labs', 'datasets', 'seqs']   # 教材の種類（content/learn/<種類>.json）
BAD_SVG = re.compile(r'<script|foreignObject|\son\w+=|href=(?!"#)|<image|<iframe|<object|<embed|url\((?!#)', re.I)


class LearnError(Exception):
    pass


def load(path, key):
    if not path.exists():
        return []
    d = json.loads(path.read_text(encoding='utf-8'))
    return d[key] if isinstance(d, dict) else d


def problems_of(content):
    out = []
    for f in sorted((content / 'problems').glob('*.json')):
        for p in json.loads(f.read_text(encoding='utf-8')):
            if (p.get('quality') or {}).get('status', 'published') == 'hidden':
                continue
            out.append({'id': p['id'], 'f': p['field'], 'tags': p.get('tags') or [], 'th': p.get('theme') or '', 'lv': p.get('level', 0)})
    return out


def in_theme(term, theme):
    """英数字の語は単語として一致するときだけ（NMD が NMDA に当たらないように）"""
    if len(term) < 2:
        return False
    if re.fullmatch(r'[A-Za-z0-9]+', term):
        return re.search(rf'(?<![A-Za-z0-9]){term}(?![A-Za-z0-9])', theme) is not None
    return term in theme


def link_problems(concepts, problems):
    """概念 → 問題（概念の match の語が、問題のタグに一致するかテーマに含まれる）。
    分野が概念の分野と違う問題は、語が3文字以上のときだけ結びつける（「確率」など短い一般語での誤った結びつきを防ぐ）。
    概念の matchOwn に挙げた語（「協同性」「組合せ」など、科目により別の意味で使う語）は、概念と同じ科目の問題だけに使う"""
    cprob, byp = {}, {}
    for c in concepts:
        own = set(c.get('matchOwn') or [])
        hits = []
        for p in problems:
            same = p['f'] in c['fields']
            near = p['f'][:2] in {f[:2] for f in c['fields']}  # 同じ科目
            terms = set(c['match']) - (set() if near else own)
            m = [t for t in terms if t in p['tags'] or in_theme(t, p['th'])]
            if not m:
                continue
            if not same and max(len(t) for t in m) < 3:
                continue
            hits.append((0 if same else 1, p['lv'], p['id']))
        hits.sort()
        cprob[c['id']] = [h[2] for h in hits]
        for rank, _, pid in hits:
            byp.setdefault(pid, []).append((rank, c['id']))
    # 問題 → 概念（同じ分野の概念を先に、最大4つ）
    byp = {pid: [cid for _, cid in sorted(v)][:4] for pid, v in byp.items()}
    return cprob, byp


def check_graph(concepts):
    ids = {c['id'] for c in concepts}
    errs = []
    seen = set()
    for c in concepts:
        if c['id'] in seen:
            errs.append(f'概念 {c["id"]} が重複')
        seen.add(c['id'])
        if not re.fullmatch(r'[a-z0-9][a-z0-9-]*', c['id']):
            errs.append(f'概念 {c["id"]}：ID は英小文字・数字・ハイフン')
        for k in ('requires', 'related'):
            for r in c.get(k, []):
                if r not in ids:
                    errs.append(f'概念 {c["id"]} の {k} に無い概念 {r}')
        for k in ('name', 'def', 'detail'):
            if not c.get(k):
                errs.append(f'概念 {c["id"]} に {k} が無い')
    # 前提の循環
    req = {c['id']: [r for r in c.get('requires', []) if r in ids] for c in concepts}
    state = {}

    def dfs(u, path):
        state[u] = 1
        for v in req[u]:
            if state.get(v) == 1:
                errs.append('前提が循環している：' + ' → '.join(path + [u, v]))
            elif not state.get(v):
                dfs(v, path + [u])
        state[u] = 2
    for u in req:
        if not state.get(u):
            dfs(u, [])
    return errs


def build(content=ROOT / 'content', out=ROOT / 'data', write=True):
    content, out = Path(content), Path(content).parent / 'data' if out is None else Path(out)
    L = content / 'learn'
    concepts = load(L / 'concepts.json', 'concepts')
    sources = load(L / 'sources.json', 'sources')
    errs = check_graph(concepts)
    cids, sids = {c['id'] for c in concepts}, {s['id'] for s in sources}
    for c in concepts:
        for s in c.get('sources', []):
            if s not in sids:
                errs.append(f'概念 {c["id"]} の出典 {s} が sources.json に無い')
    mats = {}
    for k in KINDS:
        items = load(L / f'{k}.json', k)
        seen = set()
        for it in items:
            if it['id'] in seen:
                errs.append(f'{k}：{it["id"]} が重複')
            seen.add(it['id'])
            for c in it.get('concepts', []):
                if c not in cids:
                    errs.append(f'{k}/{it["id"]} の概念 {c} が無い')
            for s in it.get('sources', []):
                if s not in sids:
                    errs.append(f'{k}/{it["id"]} の出典 {s} が無い')
            if k == 'diagrams':
                svgp = L / 'diagrams' / it['src']
                if not svgp.exists():
                    errs.append(f'図 {it["id"]} の SVG {it["src"]} が無い')
                    continue
                svg = svgp.read_text(encoding='utf-8').strip()
                if BAD_SVG.search(svg):
                    errs.append(f'図 {it["id"]} の SVG に使えない要素・属性がある')
                it['svg'] = svg
        mats[k] = items
    problems = problems_of(content)
    pids = {p['id'] for p in problems}
    cprob, byp = link_problems(concepts, problems)
    # 教材から明示した問題（problems）も確かめる
    for k, items in mats.items():
        for it in items:
            for pid in it.get('problems', []):
                if pid not in pids:
                    errs.append(f'{k}/{it["id"]} の問題 {pid} が無い')
    # アニメーション ↔ 法則の参照
    law_ids = {x['id'] for x in mats.get('laws', [])}
    anim_ids = {x['id'] for x in mats.get('anims', [])}
    for a in mats.get('anims', []):
        for l in a.get('laws', []):
            if law_ids and l not in law_ids:
                errs.append(f'anims/{a["id"]} の法則 {l} が無い')
    for l in mats.get('laws', []):
        for a in l.get('anims', []):
            if a not in anim_ids:
                errs.append(f'laws/{l["id"]} のアニメーション {a} が無い')
    # 概念 → 教材（逆引き）
    uses = {c: {k: [] for k in KINDS} for c in cids}
    for k, items in mats.items():
        for it in items:
            for c in it.get('concepts', []):
                if c in uses:
                    uses[c][k].append(it['id'])
    for c in concepts:
        c['uses'] = {k: v for k, v in uses[c['id']].items() if v}
        c['problems'] = cprob[c['id']]
    if errs:
        raise LearnError('\n'.join(errs))
    doc = {'schema': 'uexkulla.learn/1', 'concepts': concepts, 'sources': sources, **mats, 'byProblem': byp}
    text = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
    if write:
        out.mkdir(exist_ok=True)
        (out / 'learn.json').write_text(text, encoding='utf-8')
    return {'text': text, 'concepts': len(concepts), 'linked': sum(1 for c in concepts if c['problems']),
            'problems': len(byp), **{k: len(v) for k, v in mats.items()}}


def main():
    check = '--check' in sys.argv
    try:
        r = build(write=not check)
    except LearnError as e:
        print('学ぶのデータに誤り：\n  ' + str(e).replace('\n', '\n  '))
        sys.exit(1)
    if check:
        cur = (ROOT / 'data' / 'learn.json')
        if not cur.exists() or cur.read_text(encoding='utf-8') != r['text']:
            print('data/learn.json が古い → python3 tools/build_learn.py')
            sys.exit(1)
    print(f"学ぶ：概念 {r['concepts']}（問題と結びつく {r['linked']}）・概念をもつ問題 {r['problems']}問・"
          + '・'.join(f'{k} {r[k]}' for k in KINDS))


if __name__ == '__main__':
    main()
