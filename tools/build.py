#!/usr/bin/env python3
"""data/ 의 JSON으로 index.html과 섹션 페이지를 만든다.  실행: python3 tools/build.py"""
import html
import json
import re
from pathlib import Path

import papers as notes_mod

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'
V = 2  # css/js를 고치면 올린다

# (탭, [(id, 주소, 이름, 제목, 소개)])
TABS = [
    ('transformer circuits', [
        ('transformer-circuits', 'transformer-circuits/', 'transformer circuits', 'Transformer Circuits',
         '모델이 안에서 <i>어떻게</i> 계산하는지 역설계하는 분야다. SAE와 transcoder로 feature를 나누고, 그 연결을 회로로 그려 행동의 이유를 찾는다.'),
    ]),
    ('llm', [
        ('pre-training', 'llm/pre-training/', 'pre-training', 'Pre-training',
         '많은 글을 읽혀 모델의 바탕을 만드는 단계다. 데이터, 구조(MoE, attention), scaling law, optimizer를 다룬다.'),
        ('post-training', 'llm/post-training/', 'post-training', 'Post-training',
         '바탕 모델을 쓸모 있게 다듬는 단계다. SFT, 선호 학습, 추론 RL, distillation을 다룬다.'),
        ('looped-transformer', 'llm/looped-transformer/', 'looped-transformer', 'Looped Transformer',
         '층을 새로 쌓지 않고 같은 층을 여러 번 돌려 더 깊이 생각하게 하는 구조다. 2025년 Huginn, HRM, Ouro 이후 연구가 빠르게 늘었다.'),
    ]),
    ('ml', [
        ('query', 'ml/query/', 'query', 'Query',
         '질문마다 바로 답할지, 깊이 생각할지, 어느 모델에 맡길지를 LLM이 스스로 정하는 auto mode를 다룬다. '
         'router와 cascade, 적응형 사고, 추론 예산 조절을 묶었다.'),
        ('jev', 'ml/jev/', 'jev', 'Jev',
         'Jev는 TypeSafe AI가 2026년 9월 15일에 공개한 판단 전용 모델이다. 글을 쓰지 않고 정해진 보기의 확률만 돌려준다. '
         '바탕이 되는 분류, 보정, LLM 채점, 제약 디코딩 논문과 함께 본다.'),
    ]),
    ('robotics', [
        ('vla', 'robotics/vla/', 'vla', 'Vision-Language-Action',
         '보고, 말을 이해하고, 움직이는 일을 한 모델로 하는 로봇 정책이다. RT-2에서 시작해 OpenVLA, π0, GR00T로 이어졌다.'),
        ('frontier-llm-vla', 'robotics/frontier-llm-vla/', 'frontier llm + vla', 'Frontier LLM + VLA',
         'GPT, Gemini 같은 최상위 모델이 계획하고 로봇이 실행하는 방식이다. 최근에는 LLM이 정책 역할까지 직접 맡는 실험이 늘었다.'),
        ('local-llm-vla', 'robotics/local-llm-vla/', 'local llm + vla', 'Local LLM + VLA',
         '로봇이나 소비자용 GPU에서 직접 돌아가는 작은 VLA다. 소형 모델, 양자화, 토큰 가지치기, 비동기 실행을 다룬다.'),
    ]),
]

ICON = ('<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22>'
        '<text y=%22.9em%22 font-size=%2290%22>🇰🇷</text></svg>">')
MONTH = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July',
         'August', 'September', 'October', 'November', 'December']
esc = html.escape
NOTES = {}
# 따로 쓴 글이 이미 있는 블로그형 자료는 그 글로 보낸다
OWN = {
    'transformer-circuits.pub/2023/monosemantic-features/': 'sparse-autoencoders',
    'transformer-circuits.pub/2024/scaling-monosemanticity/': 'sparse-autoencoders',
    'transformer-circuits.pub/2024/crosscoders/': 'crosscoders',
    'transformer-circuits.pub/2025/attribution-graphs/': 'attribution-graphs',
    'transformer-circuits.pub/2026/workspace/': 'lenses-nla',
    'transformer-circuits.pub/2026/nla/': 'lenses-nla',
    'typesafe.ai/blog/': 'jev-decision-models',
}


def local(url, up):
    """논문 주소 → 이 사이트 안의 페이지. 아직 정리한 글이 없으면 None."""
    for k, slug in OWN.items():
        if k in url:
            return f'{up}2026/{slug}/index.html'
    k = notes_mod.key(url)
    return f'{up}paper/{k}/index.html' if k in NOTES else None


def linked(url, title, up):
    to = local(url, up)
    return f'<a href="{to}">{esc(title)}</a>' if to else esc(title)


def load(name, default):
    p = DATA / name
    return json.loads(p.read_text()) if p.exists() else default


def head(title, desc, up):
    return f'''<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{esc(title)}</title>
    <meta name="description" content="{esc(re.sub('<.*?>', '', desc))}">
    {ICON}
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;500&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="{up}assets/site.css?v={V}">
</head>
'''


def header(up, current=None):
    links = []
    for name, secs in TABS:
        on = ' aria-current="true"' if current in [s[0] for s in secs] else ''
        links.append(f'<a href="{up}{secs[0][1]}index.html"{on}>{name}</a>')
    return f'''    <div class="article-header">
        <a class="home-link" href="{up}index.html">personal_study</a>
        <nav class="tabs" aria-label="분야">{''.join(links)}</nav>
    </div>
'''


def article(a, up):
    return f'''            <a href="{up}2026/{a['slug']}/index.html" class="paper">
                <img src="{up}{a['img']}" alt="">
                <h3>{a['title']}</h3>
                <div class="byline">{a['byline']}</div>
                <div class="description">{a['desc']}</div>
            </a>
'''


def articles(rows, up):
    out, last = [], None
    for a in rows:
        if a['label'] != last:
            out.append(f'            <div class="date">{a["label"]}</div>\n')
            last = a['label']
        out.append(article(a, up))
    return ''.join(out)


def who(names):
    return names[0] + (' et al.' if len(names) > 1 else '') if names else ''


def papers(rows, label, up):
    out, last = [], None
    for p in rows:
        g = label(p)
        if g != last:
            out.append(f'            <div class="date">{g}</div>\n')
            last = g
        venue = p['venue'] + (' Oral' if p.get('oral') else '')
        n = NOTES.get(notes_mod.key(p['url']))
        to = local(p['url'], up)
        img = f'<img src="{up}paper/{n["id"]}/t.webp" alt="" loading="lazy">' if n and n['figs'] else ''
        tag, end = (f'a href="{to}"', 'a') if to else ('div', 'div')
        out.append(f'''            <{tag} class="paper small">
                {img}
                <h3>{esc(p['title'])}</h3>
                <div class="byline">{esc(venue)} · {esc(who(p['authors']))} · {p['date']}</div>
                <div class="description">{esc(n['one'] if n else p['note'])}</div>
            </{end}>
''')
    return ''.join(out)


def labs(rows, up):
    out = []
    for region in ('국내', '해외'):
        out.append(f'            <div class="date">{region}</div>\n')
        for l in sorted((r for r in rows if r['region'] == region), key=lambda r: r['rank']):
            tag = '<span class="tag">인접 분야</span>' if l['fit'] == '인접' else ''
            items = ''.join(f'<li>{linked(p["url"], p["title"], up)} <span>{esc(p["venue"])} · {p["date"]}</span></li>'
                            for p in l['papers'])
            place = l['org'] if region == '국내' else f'{l["org"]}, {l["country"]}'
            out.append(f'''            <div class="entry lab">
                <h3><a href="{esc(l['url'])}">{esc(l['lab'])}</a>{tag}</h3>
                <div class="meta">{esc(place)} · {esc(l['pi'])}</div>
                <p>{esc(l['focus'])}</p>
                <details><summary>대표 논문 {len(l['papers'])}편</summary><ul>{items}</ul></details>
            </div>
''')
    return ''.join(out)


def section(sec, tab, D):
    sid, path, _, title, intro = sec
    up = '../' * path.count('/')
    sibs = next(s for t, s in TABS if t == tab)
    sub = ''
    if len(sibs) > 1:
        sub = '    <nav class="tabs subtabs" aria-label="세부 분야">' + ''.join(
            f'<a href="{up}{s[1]}index.html"{" aria-current=" + chr(34) + "page" + chr(34) if s[0] == sid else ""}>{s[2]}</a>'
            for s in sibs) + '</nav>\n'
    ess, rec = D['curated']['ess'][sid], D['curated']['rec'][sid]
    mine = [a for a in D['articles'] if sid in a['sections']]
    lab = [l for l in D['labs'] if l['section'] == sid]
    # [제목, 학회, 연도, 저자, 페이지 id, 구두 발표, 한 줄 요약, 그림 유무]
    conf = []
    for r in load(f'conf/{sid}.json', []):
        k = notes_mod.key(r[4] or '')
        n = NOTES.get(k)
        if n:   # PDF를 받아 정리한 논문만 싣는다
            conf.append(r[:4] + [k, r[5], n['one'], int(bool(n['figs']))])
    (DATA / 'list').mkdir(exist_ok=True)
    (DATA / 'list' / f'{sid}.json').write_text(
        '[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in conf) + '\n]\n')
    views = []
    if mine:
        views.append(('notes', '글', len(mine), articles(mine, up)))
    views.append(('essential', '필수 논문', len(ess), papers(ess, lambda p: p['year'], up)))
    views.append(('recent', '최신 논문', len(rec), papers(
        rec, lambda p: f"{MONTH[int(p['date'][5:7])]} {p['date'][:4]}", up)))
    if lab:
        views.append(('labs', '연구실', len(lab), labs(lab, up)))
    buttons = ''.join(f'<button type="button" role="tab" data-view="{i}" aria-controls="panel-{i}" aria-selected="{str(k == 0).lower()}">'
                      f'{n}<span class="n">{c:,}</span></button>' for k, (i, n, c, _) in enumerate(views + [('conf', '학회별', len(conf), '')]))
    panels = ''.join(f'        <div class="panel" id="panel-{i}" role="tabpanel">\n{b}        </div>\n' for i, _, _, b in views)
    panels += f'''        <div class="panel" id="panel-conf" role="tabpanel" data-src="{up}data/list/{sid}.json" data-up="{up}">
            <div class="filters">
                <input class="q" type="search" placeholder="제목, 저자, 요약" aria-label="제목, 저자, 요약로 찾기">
                <select class="venue" aria-label="학회"><option value="">모든 학회</option></select>
                <select class="year" aria-label="연도"><option value="">모든 연도</option></select>
            </div>
            <p class="count" aria-live="polite">목록을 불러오는 중입니다.</p>
            <div class="list"></div>
            <button type="button" class="more" hidden>더 보기</button>
        </div>
'''
    page = head(f'{title} | personal_study', intro, up) + f'''<body class="section">

{header(up, sid)}
{sub}    <div class="title">
        <h1>{title}</h1>
        <p>{intro}</p>
        <div class="views" role="tablist" aria-label="보기">{buttons}</div>
    </div>

    <div class="container">
{panels}    </div>

{footer()}
    <script src="{up}assets/section.js?v={V}"></script>
</body>
</html>
'''
    out = ROOT / path / 'index.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page)


def link_refs():
    '''글의 참고문헌 가운데 이 사이트에 정리한 논문은 그 페이지로 잇는다'''
    n = 0
    for f in ROOT.glob('20*/*/refs.js'):
        old = f.read_text()
        new = re.sub(r'https?://arxiv\.org/(?:abs|pdf)/(\d{4}\.\d{4,5})(?:v\d+)?(?:\.pdf)?',
                     lambda m: f'../../paper/{m[1]}/index.html' if m[1] in NOTES else m[0], old)
        if new != old:
            f.write_text(new)
            n += 1
    return n


def footer():
    return '''    <div class="footer">
        <div class="info">
            <h2>About</h2>
            <p>공개 논문과 자료로 공부하며 정리하는 개인 노트다.</p>
            <ul>
                <li><b>필수 논문:</b> 2023년 이후 논문 가운데 개념의 출발점이거나 널리 쓰이는 것을 골랐다.</li>
                <li><b>최신 논문:</b> 2026년 9월부터 12월 사이에 나온 논문이다. 아직 검증이 덜 된 결과가 섞여 있다.</li>
                <li><b>학회별:</b> 제목의 핵심어로 분류한 목록이라 빠지거나 잘못 들어간 논문이 있을 수 있다. 원문 PDF를 구한 논문만 실었다.</li>
                <li><b>논문 글:</b> 필수, 최신, 연구실 논문은 본문을 읽고, 학회별 논문은 초록을 바탕으로 AI의 도움을 받아 정리했다. 그림은 원문 PDF에서 잘라 냈다.</li>
                <li><b>학회 표기:</b> 학회 목록이나 저자 표기로 확인한 것만 적고, 나머지는 arXiv로 두었다.</li>
                <li><b>형식:</b> 구성은 <a href="https://transformer-circuits.pub/">Transformer Circuits Thread</a>를 참고했다.</li>
            </ul>
        </div>
    </div>
'''


def home(D):
    intro = ('LLM의 속을 들여다보는 Transformer Circuits에서 시작해, 모델을 만드는 LLM, 생각의 깊이와 판단을 조절하는 ML, '
             '몸을 움직이는 Robotics까지 넓혀 가며 공부한 기록이다.')
    body = ''
    for name, secs in TABS:
        body += f'            <div class="date">{name}</div>\n'
        for sid, path, label, title, desc in secs:
            n, m = len(D['curated']['ess'][sid]), len(D['curated']['rec'][sid])
            first = desc.split('다. ')[0] + '다.'
            body += f'''            <div class="entry">
                <h3><a href="{path}index.html">{title}</a></h3>
                <p>{first}</p>
                <div class="meta">필수 {n}편 · 최신 {m}편 · 연구실 {sum(l['section'] == sid for l in D['labs'])}곳</div>
            </div>
'''
    page = head('personal_study', intro, '') + f'''<body>

{header('')}
    <div class="title">
        <h1>personal_study</h1>
        <p>{intro}</p>
        <p>분야마다 직접 쓴 글, 꼭 읽어야 할 논문, 2026년 9월 이후의 최신 논문, 국내외 연구실을 나눠 모았다.</p>
    </div>

    <div class="container">
        <div class="toc">
{body}
            <div class="date">최근 글</div>
{''.join(article(a, '') for a in sorted(D['articles'], key=lambda a: (a.get('added', ''), a['date']), reverse=True)[:4])}        </div>
    </div>

{footer()}</body>
</html>
'''
    (ROOT / 'index.html').write_text(page)


if __name__ == '__main__':
    ALL = {x[0]: x for _, ss in TABS for x in ss}
    NOTES.update(notes_mod.build(ALL, load('articles.json', []), ICON))
    D = dict(articles=load('articles.json', []), curated=load('papers.json', {}), labs=load('labs.json', []))
    for tab, secs in TABS:
        for s in secs:
            section(s, tab, D)
    home(D)
    link_refs()
    print('index.html + 섹션', sum(len(s) for _, s in TABS), '개 + 논문', len(NOTES), '편')
