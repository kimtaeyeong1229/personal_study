// 논문 지도 페이지: 찾기, 거르기, 고르기
(async function () {
    const { PaperMap, labels, legend, tip, get } = StudyMap;
    const $ = s => document.querySelector(s);
    const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    let d, P;
    try { [d, P] = await Promise.all([get('../data/map.json'), get('../data/map-papers.json')]); }
    catch (e) { $('#n').textContent = '목록을 불러오지 못했습니다. 새로고침해 주세요.'; return; }
    $('#lg').append(legend(d));
    const name = i => d.s[i].map(k => d.secs[k][1]).join(', ');
    const map = new PaperMap($('#map'), d, {
        interactive: true, onPick: i => pick(i),
        onHover: (e, i) => i < 0 || e.pointerType === 'touch' ? tip() : tip(e, P[i][0], P[i][1] + ' · ' + name(i)),
    });
    map.labels = labels(d);
    d.secs.forEach((s, k) => $('#s').add(new Option(s[1] + ' (' + d.s.filter(x => x.includes(k)).length.toLocaleString('ko-KR') + ')', s[0])));
    const year = P.map(p => (p[1].match(/20\d\d(?!.*20\d\d)/) || [''])[0]);
    [...new Set(year)].filter(Boolean).sort().reverse().forEach(y => $('#y').add(new Option(y + '년', y)));
    const h = new URLSearchParams(location.hash.slice(1));
    ['q', 's', 'y'].forEach(k => { if (h.get(k)) $('#' + k).value = h.get(k); });

    let hit = [], shown = 0;
    function more() {
        hit.slice(shown, shown + 40).forEach(i => {
            const li = el('li'), b = el('button');
            b.type = 'button';
            b.append(el('span', 't', P[i][0]), el('span', 'm', P[i][1] + ' · ' + name(i)));
            b.onclick = () => pick(i, true);
            li.append(b); $('#list').append(li);
        });
        shown += 40;
        $('#more').hidden = shown >= hit.length;
    }
    function apply() {
        const s = d.secs.findIndex(x => x[0] === $('#s').value), y = $('#y').value, q = $('#q').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        hit = [];
        const on = new Uint8Array(map.n);
        for (let i = 0; i < map.n; i++) {
            if (s >= 0 && !d.s[i].includes(s)) continue;
            if (y && year[i] !== y) continue;
            if (q.length) { const t = (P[i][0] + ' ' + P[i][2]).toLowerCase(); if (!q.every(w => t.includes(w))) continue; }
            on[i] = 1; hit.push(i);
        }
        map.on = s >= 0 || y || q.length ? on : null;
        map.draw();
        $('#n').textContent = hit.length.toLocaleString('ko-KR') + '편';
        const u = new URLSearchParams();
        ['q', 's', 'y'].forEach(k => { const v = $('#' + k).value.trim(); if (v) u.set(k, v); });
        history.replaceState(null, '', u.size ? '#' + u : location.pathname);
        $('#list').replaceChildren(); shown = 0; more();
        if (!hit.length) $('#list').append(el('li', 'muted', '조건에 맞는 논문이 없습니다. 검색어를 줄이거나 초기화해 보세요.'));
    }
    function pick(i, center) {
        map.sel = i;
        if (center) { map.k = Math.max(map.k, 4); map.cx = d.x[i] / 4095; map.cy = d.y[i] / 4095; }
        map.draw();
        const c = el('div', 'card'), a = el('a', 'btn s', '정리한 글 보기');
        a.href = '../paper/' + d.id[i] + '/index.html';
        c.append(el('div', 'muted', P[i][1] + ' · ' + name(i)), el('h3', '', P[i][0]), el('p', '', P[i][2]), a);
        $('#detail').replaceChildren(c);
        if (!center || innerWidth < 960) $('#detail').scrollIntoView({ block: 'nearest' });
    }
    let tm;
    $('#q').oninput = () => { clearTimeout(tm); tm = setTimeout(apply, 160); };
    $('#s').onchange = $('#y').onchange = apply;
    $('#reset').onclick = () => {
        ['q', 's', 'y'].forEach(k => { $('#' + k).value = ''; });
        Object.assign(map, { k: 1, cx: .5, cy: .5, sel: -1 });
        $('#detail').replaceChildren(); apply();
    };
    $('#zi').onclick = () => map.zoom(1.6);
    $('#zo').onclick = () => map.zoom(1 / 1.6);
    $('#more').onclick = more;
    apply();
})();
