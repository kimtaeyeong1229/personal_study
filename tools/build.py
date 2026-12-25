#!/usr/bin/env python3
"""data/ 의 JSON으로 index.html과 섹션 페이지를 만든다.  실행: python3 tools/build.py"""
import html
import json
import re
from pathlib import Path

import papers as notes_mod

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'
V = 3  # css/js를 고치면 올린다
TITLE = '모노즈쿠리(ものづくり)'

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
esc = html.escape
NOTES = {}
LAB = {}   # data/lab_notes.json: 연구실 분석
SEC = {s[0]: s for _, ss in TABS for s in ss}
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
    <link rel="stylesheet" href="{up}assets/nav.css?v={V}">
    <link rel="stylesheet" href="{up}assets/site.css?v={V}">
</head>
'''


def nav(up, current=None, cls='', crumbs=()):
    """위쪽 메뉴. crumbs = [(주소, 이름)]은 글 페이지에서 사이트 이름 옆에 붙는다."""
    links = []
    for name, secs in TABS:
        on = ' aria-current="true"' if current in [s[0] for s in secs] else ''
        links.append(f'<a href="{up}{secs[0][1]}index.html"{on}>{name}</a>')
    for i, path, name in (('labs', 'labs/', '연구실'), ('map', 'map/', '논문 지도')):
        links.append(f'<a href="{up}{path}index.html"{" aria-current=" + chr(34) + "true" + chr(34) if current == i else ""}>{name}</a>')
    trail = ''.join(f'<a class="in" href="{up}{p}index.html">{n}</a>' for p, n in crumbs)
    return f'<nav class="{("nav " + cls).strip()}" aria-label="주 메뉴"><b><a href="{up}index.html">{TITLE}</a>{trail}</b>{"".join(links)}</nav>'


def article(a, up):
    return f'''            <a href="{up}2026/{a['slug']}/index.html" class="card post">
                <span class="pic"><img src="{up}{a['img']}" alt="" loading="lazy"></span>
                <div class="b"><div class="muted">{a['label']} · {a['byline']}</div><h3>{a['title']}</h3><p>{a['desc']}</p></div>
            </a>
'''


def who(names):
    return names[0] + (' et al.' if len(names) > 1 else '') if names else ''


def groups(rows, label, item, cls):
    """같은 이름표끼리 묶어 카드 격자로 놓는다"""
    out, last = [], None
    for r in rows:
        g = label(r)
        if g != last:
            out.append(('        </div>\n' if last else '') + f'        <h2 class="gh">{g}</h2>\n        <div class="{cls}">\n')
            last = g
        out.append(item(r))
    return ''.join(out) + ('        </div>\n' if last else '')


def paper(p, up):
    n = NOTES.get(notes_mod.key(p['url']))
    to = local(p['url'], up)
    pic = bool(n and n['figs'])
    img = f'<img src="{up}paper/{n["id"]}/t.webp" alt="" loading="lazy">' if pic else ''
    tag, end = (f'a href="{to}"', 'a') if to else ('div', 'div')
    venue = p['venue'] + (' Oral' if p.get('oral') else '')
    return f'''            <{tag} class="card pp{' f' if pic else ''}"><div><h3>{esc(p['title'])}</h3><div class="muted">{esc(venue)} · {esc(who(p['authors']))} · {p['date']}</div><p>{esc(n['one'] if n else p['note'])}</p></div>{img}</{end}>
'''


def lab_card(l, up):
    """l = 연구실 하나(여러 분야의 행을 묶은 것)"""
    a, r = LAB.get(l['id']), l['rows'][0]
    flow = ''
    if a:
        flow = (f'<dl class="flow"><dt>뿌리</dt><dd>{esc(a["roots"][0]["title"])} ({a["roots"][0]["year"]})</dd>'
                f'<dt>지금</dt><dd>{esc(", ".join(t["name"] for t in a["topics"]))}</dd>'
                f'<dt class="y">2027</dt><dd>{esc(a["next"][0]["name"])}</dd></dl>')
    place = r['org'] if r['region'] == '국내' else f'{r["org"]}, {r["country"]}'
    return f'''            <a class="card lab" href="{up}lab/{l['id']}/index.html" data-r="{r['region']}" data-s="{' '.join(x['section'] for x in l['rows'])}"><h3>{esc(r['lab'])}</h3><div class="muted">{esc(place)} · {esc(r['pi'])}</div><p>{esc(a['one'] if a else r['focus'])}</p>{flow}</a>
'''


def cites(ids, up):
    items = ''.join(f'<li><a href="{up}paper/{i}/index.html">{esc(NOTES[i]["title"])}</a> <span class="muted">{esc(NOTES[i]["venue"])}</span></li>' for i in ids if i in NOTES)
    return f'<ul class="refs">{items}</ul>' if items else ''


CONF = {'높음': '가능성 높음', '중간': '가능성 중간', '낮음': '가능성 낮음'}


def lab_page(l):
    """연구실 한 곳: 주제, 뿌리, 아이디어 방식(추정), 2027년(예상)"""
    a, r, up = LAB[l['id']], l['rows'][0], '../../'
    place = r['org'] if r['region'] == '국내' else f'{r["org"]}, {r["country"]}'
    pis = ', '.join(dict.fromkeys(x['pi'] for x in l['rows'])) if len({x['pi'] for x in l['rows']}) == 1 else max((x['pi'] for x in l['rows']), key=len)
    fields = ''.join(f'<a class="pill" href="{up}{SEC[x["section"]][1]}index.html#labs">{SEC[x["section"]][3]}</a>' for x in l['rows'])
    topics = ''.join(f'            <div class="card text"><h3>{esc(t["name"])}</h3><p>{esc(t["text"])}</p>{cites(t["papers"], up)}</div>\n' for t in a['topics'])
    roots = ''
    for x in sorted(a['roots'], key=lambda x: x['year']):
        to = local(x['url'], up) or (x['url'] if x.get('blog') else None)
        t = f'<a href="{esc(to)}">{esc(x["title"])}</a>' if to else esc(x['title'])
        roots += f'            <li><div class="y">{x["year"]}</div><div><h3>{t}</h3><div class="muted">{esc(x["authors"])} · {esc(x["venue"])}</div><p>{esc(x["text"])}</p></div></li>\n'
    ideas = ''.join(f'            <div class="card text"><p>{esc(p["text"])}</p>{cites(p["papers"], up)}</div>\n' for p in a['idea']['points'])
    nxt = ''.join(f'''            <div class="card text next"><span class="tag{' hi' if x['conf'] == '높음' else ''}">{CONF[x['conf']]}</span><h3>{esc(x['name'])}</h3><p>{esc(x['text'])}</p><p class="why">근거: {esc(x['why'])}</p>{cites(x['papers'], up)}</div>
''' for x in a['next'])
    seen, reps = set(), []
    for x in l['rows']:
        for p in x['papers']:
            k = local(p['url'], up)
            if k and k not in seen:
                seen.add(k)
                n = NOTES.get(notes_mod.key(p['url']))
                reps.append(paper(dict(p, note=n['one'] if n else ''), up))
    src = ' · '.join(f'<a href="{esc(u)}">{esc(re.sub(r"^https?://(www[.])?", "", u).split("/")[0])}</a>' for u in a['sources'] if 'arxiv.org' not in u)
    out = ROOT / 'lab' / l['id'] / 'index.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(head(f'{r["lab"]} | {TITLE}', a['one'], up) + f'''<body>
{nav(up, 'labs')}
<main class="wrap">
    <p class="eyebrow">{r['region']} · {esc(place)}</p>
    <h1>{esc(r['lab'])}</h1>
    <p class="lede">{esc(a['one'])}</p>
    <div class="pills"><span class="pill">책임자 <small>{esc(pis)}</small></span>{fields}<a class="pill" href="{esc(r['url'])}">연구실 홈페이지</a></div>

    <section id="topics">
        <h2>무엇을 연구하나</h2>
        <div class="grid three">
{topics}        </div>
    </section>
    <section id="roots">
        <h2>뿌리 연구</h2>
        <p class="lede">지금 연구가 자라난 앞선 작업이다. 오래된 것부터 놓았다.</p>
        <ol class="steps">
{roots}        </ol>
    </section>
    <section id="idea">
        <h2>아이디어를 얻는 방식 <span class="tag">추정</span></h2>
        <p class="say">{esc(a['idea']['line'])}</p>
        <div class="grid three">
{ideas}        </div>
    </section>
    <section id="next">
        <h2>2027년에 할 것 같은 연구 <span class="tag">예상</span></h2>
        <div class="grid three">
{nxt}        </div>
    </section>
    <section id="papers">
        <h2>대표 논문</h2>
        <div class="grid wide">
{''.join(reps)}        </div>
    </section>
    <p class="note">주제와 뿌리 연구는 논문과 공개 자료로 확인했다. 아이디어 방식과 2027년 연구는 그 논문들의 흐름을 보고 짐작한 것이며 연구실이 밝힌 내용이 아니다. 2026년 12월 기준. 참고: {src}</p>
</main>
{footer(up)}
</body>
</html>
''')


def labs_page(L):
    up = '../'
    done = [l for l in L if l['id'] in LAB]
    kr = sum(l['rows'][0]['region'] == '국내' for l in L)
    fields = '<button type="button" class="pill" data-k="s" data-v="">모든 분야</button>' + ''.join(
        f'<button type="button" class="pill" data-k="s" data-v="{i}">{x[3]} <small>{sum(any(r["section"] == i for r in l["rows"]) for l in L)}</small></button>' for i, x in SEC.items())
    region = ''.join(f'<button type="button" class="pill" data-k="r" data-v="{v}">{n} <small>{c}</small></button>' for v, n, c in (('', '국내외 모두', len(L)), ('국내', '국내', kr), ('해외', '해외', len(L) - kr)))
    (ROOT / 'labs').mkdir(exist_ok=True)
    (ROOT / 'labs/index.html').write_text(head(f'연구실 | {TITLE}', f'국내외 연구실 {len(L)}곳의 주제, 뿌리 연구, 2027년 예상', up) + f'''<body>
{nav(up, 'labs')}
<main class="wrap">
    <h1>연구실 {len(L)}곳</h1>
    <p class="lede">무엇을 연구하는지, 그 뿌리가 된 연구가 무엇인지, 아이디어를 어떻게 얻는 것 같은지, 2027년에는 무엇을 할 것 같은지를 한 곳씩 정리했다. 뒤의 두 가지는 논문 흐름을 보고 짐작한 것이다.</p>
    <div class="bar"><input id="q" type="search" placeholder="연구실, 책임자, 소속, 주제" aria-label="연구실 찾기"><span class="muted" id="n" role="status"></span></div>
    <div class="pills" role="group" aria-label="지역" style="margin-bottom:8px">{region}</div>
    <div class="pills" role="group" aria-label="분야" style="margin-bottom:26px">{fields}</div>
    <div class="grid wide">
{''.join(lab_card(l, up) for l in L)}    </div>
</main>
{footer(up)}
<script src="{up}assets/labs.js?v={V}"></script>
</body>
</html>
''')


def map_page():
    up = '../'
    (ROOT / 'map').mkdir(exist_ok=True)
    (ROOT / 'map/index.html').write_text(head(f'논문 지도 | {TITLE}', '이 사이트에 정리한 논문을 내용이 비슷한 것끼리 모은 지도', up) + f'''<body>
{nav(up, 'map')}
<main class="wrap">
    <h1>논문 지도</h1>
    <p class="lede">이 사이트에 정리한 논문 {len(NOTES):,}편이다. 내용이 비슷한 논문끼리 가까이 있다. 끌어서 움직이고, 휠이나 두 손가락으로 확대하고, 점을 눌러 논문을 연다.</p>
    <div class="bar"><input id="q" type="search" placeholder="제목(영어)이나 요약으로 찾기" aria-label="논문 찾기"><select id="s" aria-label="분야"><option value="">모든 분야</option></select><select id="y" aria-label="연도"><option value="">모든 연도</option></select><button type="button" class="btn s" id="reset">초기화</button><span class="muted" id="n" role="status">불러오는 중</span></div>
    <div class="explore">
        <div class="mapw"><canvas id="map" role="img" aria-label="논문 지도. 같은 논문을 옆 목록에서도 고를 수 있다."></canvas><div class="z"><button type="button" id="zi" aria-label="확대">+</button><button type="button" id="zo" aria-label="축소">−</button></div><div id="lg"></div></div>
        <div><div id="detail"></div><ul class="plist" id="list"></ul><button type="button" class="btn s" id="more" style="margin-top:14px" hidden>더 보기</button></div>
    </div>
</main>
{footer(up)}
<script src="{up}assets/map.js?v={V}"></script>
<script src="{up}assets/explore.js?v={V}"></script>
</body>
</html>
''')


def map_data():
    """data/map-xy.json(tools/map.py가 만든 좌표)에 분야와 제목을 붙인다. 좌표가 없는 논문은 지도에서 빠진다."""
    xy, order = load('map-xy.json', {}), list(SEC)
    ids = [i for i in sorted(NOTES) if i in xy]
    tab = {s[0]: k for k, (_, ss) in enumerate(TABS) for s in ss}
    dump = lambda f, d: (DATA / f).write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')) + '\n')
    dump('map.json', dict(tabs=[t for t, _ in TABS],
                          secs=[[i, s[3], tab[i], s[1] + 'index.html', first(s[4])] for i, s in SEC.items()],
                          id=ids, x=[xy[i][0] for i in ids], y=[xy[i][1] for i in ids],
                          s=[[order.index(s) for s in NOTES[i]['secs']] for i in ids]))
    venue = lambda n: n['venue'] if re.search(r'20\d\d', n['venue']) else f"{n['venue']} {n['date'][-4:]}"
    dump('map-papers.json', [[NOTES[i]['title'], venue(NOTES[i]), NOTES[i]['one']] for i in ids])
    if len(ids) < len(NOTES):
        print('지도에 없는 논문', len(NOTES) - len(ids), '편: tools/map.py를 다시 돌린다')


def first(desc):
    return re.sub('<.*?>', '', desc).split('다. ')[0].rstrip('.').removesuffix('다') + '다.'


def section(sec, tab, D):
    sid, path, _, title, intro = sec
    up = '../' * path.count('/')
    sibs = next(s for t, s in TABS if t == tab)
    sub = ''
    if len(sibs) > 1:
        sub = '    <div class="pills" style="margin-bottom:26px">' + ''.join(
            f'<a class="pill" href="{up}{s[1]}index.html"{" aria-current=" + chr(34) + "page" + chr(34) if s[0] == sid else ""}>{s[2]}</a>'
            for s in sibs) + '</div>\n'
    ess, rec = D['curated']['ess'][sid], D['curated']['rec'][sid]
    mine = [a for a in D['articles'] if sid in a['sections']]
    lab = sorted((l for l in D['labs'] if any(r['section'] == sid for r in l['rows'])),
                 key=lambda l: next((r['region'] != '국내', r['rank']) for r in l['rows'] if r['section'] == sid))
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
        views.append(('notes', '글', len(mine), '        <div class="grid wide">\n' + ''.join(article(a, up) for a in mine) + '        </div>\n'))
    views.append(('essential', '필수 논문', len(ess), groups(ess, lambda p: p['year'], lambda p: paper(p, up), 'grid wide')))
    views.append(('recent', '최신 논문', len(rec), groups(
        rec, lambda p: f"{p['date'][:4]}년 {int(p['date'][5:7])}월", lambda p: paper(p, up), 'grid wide')))
    if lab:
        views.append(('labs', '연구실', len(lab), groups(lab, lambda l: l['rows'][0]['region'], lambda l: lab_card(l, up), 'grid wide')))
    buttons = ''.join(f'<button type="button" role="tab" class="pill" data-view="{i}" id="tab-{i}" aria-controls="panel-{i}" aria-selected="{str(k == 0).lower()}">'
                      f'{n} <small>{c:,}</small></button>' for k, (i, n, c, _) in enumerate(views + [('conf', '학회별', len(conf), '')]))
    panels = ''.join(f'    <div class="panel" id="panel-{i}" role="tabpanel" aria-labelledby="tab-{i}">\n{b}    </div>\n' for i, _, _, b in views)
    panels += f'''    <div class="panel" id="panel-conf" role="tabpanel" aria-labelledby="tab-conf" data-src="{up}data/list/{sid}.json" data-up="{up}">
        <div class="bar">
            <input class="q" type="search" placeholder="제목, 저자, 요약" aria-label="제목, 저자, 요약으로 찾기">
            <select class="venue" aria-label="학회"><option value="">모든 학회</option></select>
            <select class="year" aria-label="연도"><option value="">모든 연도</option></select>
            <span class="count muted" aria-live="polite">목록을 불러오는 중입니다.</span>
        </div>
        <div class="list grid wide"></div>
        <button type="button" class="more btn s" style="margin-top:18px" hidden>더 보기</button>
    </div>
'''
    n = sum(sid in x['secs'] for x in NOTES.values())
    page = head(f'{title} | {TITLE}', intro, up) + f'''<body>
{nav(up, sid)}
<main class="wrap">
{sub}    <div class="row">
        <div class="txt"><h1>{title}</h1><p>{intro}</p><p class="muted">이 분야 논문 {n:,}편이 지도에서 밝게 보인다. 점을 누르면 그 논문을 정리한 글이 열린다. <a href="{up}map/index.html#s={sid}">큰 지도에서 찾기</a></p></div>
        <div class="mapw embed" data-map="{sid}" data-up="{up}"><canvas role="img" aria-label="논문 지도에서 {title} 논문의 위치"></canvas><div class="z"><button type="button" class="zi" aria-label="확대">+</button><button type="button" class="zo" aria-label="축소">−</button></div></div>
    </div>
    <div class="pills views" role="tablist" aria-label="보기">{buttons}</div>
{panels}</main>
{footer(up)}
<script src="{up}assets/map.js?v={V}"></script>
<script src="{up}assets/section.js?v={V}"></script>
</body>
</html>
'''
    out = ROOT / path / 'index.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page)


def frame_articles(articles):
    """2026/의 긴 글은 본문을 그대로 두고 위쪽 메뉴만 이 사이트 것으로 맞춘다"""
    for a in articles:
        f = ROOT / '2026' / a['slug'] / 'index.html'
        old, sec = f.read_text(), SEC[a['sections'][0]]
        bar = nav('../../', sec[0], 'page', [(sec[1], sec[3])])
        new, n = re.subn(r'<div class="article-header">.*?</div>|<nav class="nav page".*?</nav>', lambda _: bar, old, count=1, flags=re.S)
        css = f'<link rel="stylesheet" href="../../assets/nav.css?v={V}">'
        new = re.sub(r'<link rel="stylesheet" href="../../assets/nav\.css\?v=\d+">', css, new) if 'assets/nav.css' in new else new.replace('</head>', css + '\n</head>', 1)
        assert n == 1, a['slug']
        if new != old:
            f.write_text(new)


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


def footer(up):
    return f'''<footer>
    <p>공개 논문과 자료로 공부하며 정리하는 개인 노트다. 논문 정리와 연구실 분석은 AI의 도움을 받았다. 필수, 최신, 연구실 논문은 본문을 읽고, 학회별 논문은 초록을 바탕으로 썼다. 그림은 원문 PDF에서 잘라 냈다.</p>
    <p>학회별 목록은 제목의 핵심어로 분류해 빠지거나 잘못 들어간 논문이 있을 수 있다. 최신 논문에는 아직 검증이 덜 된 결과가 섞여 있다. 학회 이름은 확인한 것만 적고 나머지는 arXiv로 두었다. 논문 제목과 그림의 권리는 각 저자에게 있다.</p>
    <p><a href="{up}labs/index.html">연구실</a> · <a href="{up}map/index.html">논문 지도</a> · <a href="https://github.com/kimtaeyeong1229/personal_study">GitHub</a></p>
</footer>'''


def home(D):
    L, A = D['labs'], D['articles']
    kr = sum(l['rows'][0]['region'] == '국내' for l in L)
    intro = f'LLM의 속을 들여다보는 일부터 모델을 만들고, 판단을 맡기고, 로봇을 움직이는 일까지. 논문 {len(NOTES):,}편과 연구실 {len(L)}곳을 읽고 정리한 공부 기록이다.'
    cards = ''
    for name, secs in TABS:
        links = ''.join(f'<a class="pill" href="{s[1]}index.html">{s[3]} <small>{sum(s[0] in x["secs"] for x in NOTES.values()):,}</small></a>' for s in secs)
        cards += f'        <div class="card text"><h3><i class="dot" style="background:{COLORS[name]}"></i> {name}</h3><p>{LEAD[name]}</p><div class="pills" style="margin-top:14px">{links}</div></div>\n'
    pick = [l for i in ('anthropic-interp', 'physical-intelligence', 'agi-lab', 'deepseek') for l in L if l['id'] == i and i in LAB][:4]
    new = sorted(A, key=lambda a: (a.get('added', ''), a['date']), reverse=True)[:6]
    (ROOT / 'index.html').write_text(head(TITLE, intro, '') + f'''<body>
{nav('', None, 'over')}
<header class="hero">
    <canvas id="hero" aria-hidden="true"></canvas>
    <div class="in">
        <p class="eyebrow">논문과 연구실을 읽는 공부 노트</p>
        <h1>모노즈쿠리<span class="kana">ものづくり</span></h1>
        <p class="sub">{intro}</p>
        <div class="cta"><a class="btn go" href="map/index.html">논문 지도 열기</a><a class="btn" href="labs/index.html">연구실 분석 보기</a></div>
    </div>
    <a class="now" id="now" href="map/index.html"><span class="k"></span><b></b><span class="d"></span></a>
</header>
<main>
    <section>
        <h2>네 갈래, 아홉 분야</h2>
        <p class="lede">분야마다 긴 글, 꼭 읽어야 할 논문, 2026년 9월 이후의 최신 논문, 국내외 연구실을 나눠 모았다.</p>
        <div class="grid four">
{cards}        </div>
    </section>
    <section>
        <h2>연구실은 다음에 무엇을 할까</h2>
        <p class="lede">국내 {kr}곳, 해외 {len(L) - kr}곳의 뿌리 연구와 지금 주제를 따라가며 2027년 연구를 예상했다. <a href="labs/index.html">{len(L)}곳 모두 보기</a></p>
        <div class="grid wide">
{''.join(lab_card(l, '') for l in pick)}        </div>
    </section>
    <section>
        <h2>최근 글</h2>
        <p class="lede">논문 여러 편을 하나의 흐름으로 엮은 긴 글이다. 모두 {len(A)}편이 있다.</p>
        <div class="grid wide">
{''.join(article(a, '') for a in new)}        </div>
    </section>
</main>
{footer('')}
<script src="assets/map.js?v={V}"></script>
<script src="assets/home.js?v={V}"></script>
</body>
</html>
''')


COLORS = {'transformer circuits': '#e76624', 'llm': '#338ced', 'ml': '#00a888', 'robotics': '#f5c84b'}   # assets/map.js의 COLOR와 같다
LEAD = {
    'transformer circuits': '모델이 안에서 어떻게 계산하는지 뜯어본다.',
    'llm': '모델을 처음부터 만들고 다듬고, 같은 층을 돌려 더 생각하게 한다.',
    'ml': '질문마다 얼마나 생각할지, 어떤 답이 맞는지 판단하게 한다.',
    'robotics': '보고 듣고 이해한 것을 로봇의 움직임으로 옮긴다.',
}


if __name__ == '__main__':
    ARTICLES = load('articles.json', [])
    LAB.update({x['id']: x for x in load('lab_notes.json', [])})
    NOTES.update(notes_mod.build(SEC, ARTICLES, ICON, nav, V, TITLE))
    group = {}
    for r in load('labs.json', []):
        group.setdefault(r['id'], dict(id=r['id'], rows=[]))['rows'].append(r)
    D = dict(articles=ARTICLES, curated=load('papers.json', {}), labs=list(group.values()))
    for tab, secs in TABS:
        for s in secs:
            section(s, tab, D)
    for l in D['labs']:
        if l['id'] in LAB:
            lab_page(l)
    labs_page(D['labs'])
    map_data()
    map_page()
    home(D)
    frame_articles(ARTICLES)
    link_refs()
    print('분야', len(SEC), '개, 연구실', len(LAB), '곳, 논문', len(NOTES), '편')
