#!/usr/bin/env python3
"""논문 지도 좌표를 만든다: 제목과 첫 두 쪽 → TF-IDF → SVD → t-SNE → data/map-xy.json
papers/ 의 본문(text.txt)이 있어야 해서 로컬에서만 돈다. numpy, scikit-learn 필요."""
import json
import re
from pathlib import Path

import numpy as np
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.manifold import TSNE
from sklearn.preprocessing import normalize

from papers import key, load_notes

ROOT = Path(__file__).resolve().parent.parent


def folder(url):    # PDF 폴더 이름은 논문 페이지 이름과 조금 다르다
    m = re.search(r'arxiv\.org/abs/([^v?#]+)', url)
    if m:
        return m[1].replace('/', '_')
    u = re.sub(r'^https?://(www\.)?', '', url)
    for a, b in (('openreview.net/forum?id=', 'or-'), ('aclanthology.org/', 'acl-'), ('doi.org/', 'doi-')):
        u = b + u[len(a):] if u.startswith(a) else u
    return re.sub(r'\.(html|pdf)$', '', re.sub(r'[^\w.-]+', '-', u)).strip('-')[-90:]


notes = load_notes()
where = {key(r[4]): folder(r[4]) for f in (ROOT / 'data/conf').glob('*.json') for r in json.loads(f.read_text()) if r[4]}
where.update({key(r['url']): folder(r['url']) for l in json.loads((ROOT / 'data/lab_notes.json').read_text()) for r in l['roots']})
ids, docs = sorted(notes), []
for i in ids:
    f = next((p for p in (ROOT / 'papers' / where.get(i, i) / 'text.txt', ROOT / 'papers' / i / 'text.txt') if p.exists()), None)
    t = f.read_text(errors='ignore') if f else ''
    if not t:
        print('본문 없음', i)
    m = re.search('=== p.3 ===', t)
    t = re.sub(r'-\s*\n\s*', '', t[:m.start() if m else 9000])
    a = re.search(r'\babstract\b', t[:5000], re.I)
    docs.append(((notes[i]['title'] + ' ') * 4 + (t[a.end():] if a else t[400:])[:7000]).lower())
x = TfidfVectorizer(token_pattern=r'[a-z][a-z-]{2,}', stop_words='english', min_df=5, max_df=.35, sublinear_tf=True, max_features=40000).fit_transform(docs)
z = normalize(TruncatedSVD(60, random_state=0).fit_transform(x))
y = TSNE(2, perplexity=35, init='pca', metric='cosine', random_state=0, n_iter_without_progress=200).fit_transform(z)
y -= np.median(y, 0)
y = np.clip(y / np.percentile(np.abs(y), 99.5), -1.02, 1.02)
p = ((y / 1.02 + 1) / 2 * 4095).round().astype(int)
(ROOT / 'data/map-xy.json').write_text(json.dumps({i: [int(a), int(b)] for i, (a, b) in zip(ids, p)}, separators=(',', ':')) + '\n')
print('좌표', len(ids), '편')
