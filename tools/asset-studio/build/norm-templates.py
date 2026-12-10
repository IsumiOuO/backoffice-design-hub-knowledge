import json, sys, re
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src))
FEAT = {'sidebar':'側欄','breadcrumb':'麵包屑','panel':'左側篩選','filterbar':'上方篩選列','tabs':'分頁籤','stats':'統計列','table':'表格','pagination':'分頁','dialog':'彈窗','empty':'空狀態','chart':'圖表','form':'表單'}
def n(x): return re.sub(r'[\s\-－—→>（）()「」:：、，,]', '', x or '').lower()
def sim(a, b):
    A, B = n(a), n(b)
    if not A or not B: return 0
    if A == B: return 2
    if A in B or B in A: return 0.8
    bg = lambda x: {x[i:i+2] for i in range(len(x)-1)}
    X, Y = bg(A), bg(B)
    return 2*len(X & Y)/(len(X)+len(Y)) if X or Y else 0
def align(P, Q):
    m, k = len(P), len(Q); S = [[0]*(k+1) for _ in range(m+1)]
    for i in range(1, m+1):
        for j in range(1, k+1):
            S[i][j] = max(S[i-1][j], S[i][j-1], S[i-1][j-1] + 0.3 + sim(P[i-1]['label'], Q[j-1]['label']))
    pairs = []; i, j = m, k
    while i and j:
        if abs(S[i][j] - (S[i-1][j-1] + 0.3 + sim(P[i-1]['label'], Q[j-1]['label']))) < 1e-9: pairs.append((i-1, j-1)); i -= 1; j -= 1
        elif S[i][j] == S[i-1][j]: i -= 1
        else: j -= 1
    return pairs[::-1]
def realign(sts):
    per = {}
    for s in sts:
        for dv, nid in s['screens'].items(): per.setdefault(dv, []).append({'label': s['label'], 'id': nid, 'dialog': s['dialog'], 'texts': s.get('texts', [])})
    order = [x for x in ('pc', 'tablet', 'mobile') if per.get(x)]
    res = [{'label': x['label'], 'labels': {order[0]: x['label']}, 'screens': {order[0]: x['id']}, 'dialog': x['dialog'], 'texts': x['texts']} for x in per[order[0]]]
    for dv in order[1:]:
        used = set(); taken = set()
        for b, x in enumerate(per[dv]):
            a = next((i for i, r in enumerate(res) if i not in taken and dv not in r['screens'] and r['label'] == x['label']), None)
            if a is not None:
                res[a]['screens'][dv] = x['id']; res[a]['labels'][dv] = x['label']; used.add(b); taken.add(a)
        ra = [i for i in range(len(res)) if i not in taken]; rb = [b for b in range(len(per[dv])) if b not in used]
        for a, b in [(ra[i], rb[j]) for i, j in align([res[i] for i in ra], [per[dv][j] for j in rb])]:
            res[a]['screens'][dv] = per[dv][b]['id']; res[a]['labels'][dv] = per[dv][b]['label']; res[a]['dialog'] = res[a]['dialog'] or per[dv][b]['dialog']; used.add(b)
        for b, x in enumerate(per[dv]):
            if b not in used: res.append({'label': x['label'], 'labels': {dv: x['label']}, 'screens': {dv: x['id']}, 'dialog': x['dialog'], 'texts': x['texts']})
    return res
def flat(sts):
    out = []
    for s in sts:
        if 'labels' in s:
            for k, (dv, nid) in enumerate(s['screens'].items()): out.append({'label': s['labels'].get(dv, s['label']), 'screens': {dv: nid}, 'dialog': s.get('dialog'), 'texts': s.get('texts', []) if k == 0 else []})
        else: out.append(s)
    return out
res = []
for i, t in enumerate(d['templates']):
    sts = realign(flat(t['states']))
    states = []
    for s in sts:
        lb = s.get('labels') or {}
        short = {dv: v for dv, v in lb.items() if dv != 'pc' and v != s['label']}
        states.append({'label': s['label'], 'short': short, 'screens': s['screens'], 'dialog': bool(s.get('dialog')), 'texts': s.get('texts') or []})
    feats = dict(t['features']); feats['dialog'] = feats['dialog'] or any(s['dialog'] for s in states)
    feats['empty'] = feats['empty'] or any(re.search(r'尚無|查無|沒有資料|無資料', s['label']) for s in states)
    base = t.get('baseScreen') or {}
    res.append({
        'id': f'T{i+1}', 'node': t['id'], 'name': t['name'], 'feature': t['feature'], 'backend': t['backend'],
        'file': d['file'], 'page': t['page']['name'], 'devices': t['devices'],
        'layout': [FEAT[k] for k, v in feats.items() if v and k in FEAT],
        'breadcrumb': re.sub(r'\s*›\s*Item\b.*$', '', t.get('breadcrumb') or ''), 'cardTitle': t.get('cardTitle') or '', 'tableHeader': t.get('tableHeader') or [],
        'hub': t.get('hub') or [], 'components': [c['name'] for c in (t.get('components') or [])[:12]],
        'texts': t.get('texts') or [], 'rowLayers': t.get('rowLayers') or {},
        'states': states, 'base': base.get('state', ''), 'thumb': t.get('thumbnail') or ''
    })
json.dump({'generatedAt': d.get('generatedAt'), 'file': d['file'], 'plugin': d.get('plugin'), 'templates': res}, open(out, 'w'), ensure_ascii=False)
for t in res:
    print(t['id'], t['feature'], len(t['states']))
    for s in t['states']: print('   ', s['label'], s['short'], sorted(s['screens']), 'D' if s['dialog'] else '')
