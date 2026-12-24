"""논문 한 편마다 paper/<id>/index.html 을 만든다. data/notes/*.json 이 원본이고 tools/build.py 가 부른다."""
import html
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
esc = html.escape
PV = 1
PARTS = [('problem', '무엇이 문제였나'), ('method', '어떻게 풀었나'), ('result', '결과'), ('limit', '주의할 점')]


def key(url):
    """논문 주소 → 페이지 폴더 이름. 내려받은 PDF 폴더 이름과 같다."""
    for pat, name in [
        (r'arxiv\.org/abs/([^v?#]+)', '{0}'),
        (r'openreview\.net/forum\?id=([\w-]+)', 'or-{0}'),
        (r'aclanthology\.org/([\w.-]+)', 'acl-{0}'),
        (r'proceedings\.mlr\.press/(v\d+)/(\w+)', 'pmlr-{0}-{1}'),
        (r'neurips\.cc/paper_files/paper/(\d+)/hash/(\w{8})', 'neurips-{0}-{1}'),
        (r'thecvf\.com/.*/([\w.-]+?)_([A-Z]+)_(\d+)_paper', 'cvf-{2}-{0}'),
        (r'roboticsproceedings\.org/(rss\d+)/(p\d+)', '{0}-{1}'),
        (r'eccv\.ecva\.net/virtual/(\d+)/poster/(\d+)', 'eccv-{0}-{1}'),
        (r'doi\.org/(.+)', 'doi-{0}'),
    ]:
        m = re.search(pat, url)
        if m:
            return re.sub(r'[^\w.-]+', '-', name.format(*m.groups()))[:70].strip('-._')
    return re.sub(r'[^\w.-]+', '-', re.sub(r'^https?://', '', url)).strip('-')[-70:]


def load_notes():
    out = {}
    for f in sorted((ROOT / 'data/notes').glob('*.json')):
        for n in json.loads(f.read_text()):
            out[n['id']] = n
    return out


def authors(a, n=8):
    return ''.join(f'<span class="author">{esc(x)}{"," if i < min(len(a), n) - 1 else ""}</span> ' for i, x in enumerate(a[:n])) \
        + (f'<span class="author">외 {len(a) - n}명</span>' if len(a) > n else '')


def figure(n, g, num):
    return f'''
<figure class="paper-capture">
    <div class="capture"><img src="{g['img']}" width="{g['w']}" height="{g['h']}" loading="lazy" alt="{esc(g['label'])}"></div>
    <figcaption><b>Figure {num}:</b> {esc(g['cap'])}</figcaption>
    <div class="src">{esc(g['label'])}, 원 논문 PDF에서 캡처</div>
</figure>
'''


def page(n, notes, secs, arts, icon):
    main = secs[n['secs'][0]]
    body, toc, num = '', '', 0
    for k, name in PARTS:
        t = n.get(k)
        if not t:
            continue
        toc += f'        <div><a href="#{k}">{name}</a></div>\n'
        body += f'\n<h2 id="{k}"><a href="#{k}">{name}</a></h2>\n'
        body += ''.join(f'<p>{esc(p)}</p>\n' for p in (t if isinstance(t, list) else [t]))
        for g in n['figs']:
            if g['at'] == k:
                num += 1
                body += figure(n, g, num)
    if arts:
        toc += '        <div><a href="#more">이 논문을 다룬 글</a></div>\n'
        body += '\n<h2 id="more"><a href="#more">이 논문을 다룬 글</a></h2>\n<ul>\n' + ''.join(
            f'<li><a href="../../2026/{a["slug"]}/index.html">{a["title"]}</a></li>\n' for a in arts) + '</ul>\n'
    near = [notes[i] for i in n.get('near', []) if i in notes]
    if near:
        toc += '        <div><a href="#near">함께 볼 논문</a></div>\n'
        body += '\n<h2 id="near"><a href="#near">함께 볼 논문</a></h2>\n<ul>\n' + ''.join(
            f'<li><a href="../{m["id"]}/index.html">{esc(m["title"])}</a><br>{esc(m["one"])}</li>\n' for m in near) + '</ul>\n'
    crumbs = ''.join(f'\n    <a class="home-link" href="../../{secs[s][1]}index.html">{secs[s][3]}</a>' for s in n['secs'][:3])
    base = '논문 본문을 읽고 정리' if n['deep'] else '논문 초록을 바탕으로 짧게 정리'
    src = f'arXiv:{n["id"]}' if re.match(r'\d{4}\.\d', n['id']) else n['venue']
    return f'''<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(n['title'])} | personal_study</title>
<meta name="description" content="{esc(n['one'])}">
{icon}
<link rel="stylesheet" href="../../assets/thread.css?v=4">
<link rel="stylesheet" href="../../assets/paper.css?v={PV}">
</head>
<body class="paper-note">

<div class="article-header">
    <a class="home-link" href="../../index.html">personal_study</a>{crumbs}
</div>

<d-title>
    <h1>{esc(n['title'])}</h1>
    <p class="one">{esc(n['one'])}</p>
</d-title>

<div class="d-byline-container base-grid">
    <div class="d-byline">
        <div class="authors" style="grid-area: authors;">
            <h3>Authors</h3>
            <div>{authors(n['authors'])}</div>
        </div>
        <div class="affiliations" style="grid-area: affiliations;">
            <h3>Venue</h3>
            <div>{esc(n['venue'])}</div>
        </div>
        <div class="published" style="grid-area: published;">
            <h3>Published</h3>
            <div>{esc(n['date'])}</div>
        </div>
        <div class="timeline" style="grid-area: timeline;">
            <h3>Field</h3>
            <div>{main[3]}</div>
        </div>
        <div class="info" style="grid-area: info; margin-top: -15px;">
            <div>
                <span style="margin-right: 10px;">{esc(src)};</span>
                <span>{base}</span>
            </div>
        </div>
    </div>
</div>

<d-article>

<d-contents>
    <nav class="l-text toc figcaption">
        <h3>Contents</h3>
{toc}    </nav>
</d-contents>
{body}
</d-article>

<script src="../../assets/thread.js?v=3"></script>
</body>
</html>
'''


def build(secs, articles, icon):
    notes = load_notes()
    cites = {}
    for a in articles:
        f = ROOT / '2026' / a['slug'] / 'index.html'
        for i in set(re.findall(r'(?<![\d.])\d{4}\.\d{4,5}(?!\d)', f.read_text())):
            cites.setdefault(i, []).append(a)
    for i, n in notes.items():
        d = ROOT / 'paper' / i
        d.mkdir(parents=True, exist_ok=True)
        (d / 'index.html').write_text(page(n, notes, secs, cites.get(i, []), icon))
    return notes
