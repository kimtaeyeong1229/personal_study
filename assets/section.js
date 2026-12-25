// 섹션 페이지: 보기 전환, 학회별 목록 검색
(function () {
    const buttons = [...document.querySelectorAll('.views button')];
    const panels = [...document.querySelectorAll('.panel')];

    function show(id, push) {
        if (!panels.some(p => p.id === 'panel-' + id)) id = panels[0].id.slice(6);
        panels.forEach(p => { p.hidden = p.id !== 'panel-' + id; });
        buttons.forEach(b => {
            const on = b.dataset.view === id;
            b.setAttribute('aria-selected', on);
            b.tabIndex = on ? 0 : -1;
        });
        if (push) history.replaceState(null, '', '#' + id);
        if (id === 'conf') loadConf();
    }
    buttons.forEach((b, i) => {
        b.addEventListener('click', () => show(b.dataset.view, true));
        b.addEventListener('keydown', e => {
            const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
            if (!step) return;
            const next = buttons[(i + step + buttons.length) % buttons.length];
            show(next.dataset.view, true);
            next.focus();
        });
    });
    window.addEventListener('hashchange', () => show(location.hash.slice(1)));

    // 학회별 목록: 탭을 열 때 한 번만 받는다
    let rows = null, limit = 40;
    const box = document.getElementById('panel-conf');
    const $ = s => box.querySelector(s);
    const up = box.dataset.up;

    async function loadConf() {
        if (rows) return;
        rows = [];
        try {
            const res = await fetch(box.dataset.src);
            if (!res.ok) throw new Error(res.status);
            rows = await res.json();          // [제목, 학회, 연도, 저자, 페이지 id, 구두 발표, 한 줄 요약, 그림 유무]
        } catch (e) {
            rows = null;
            $('.count').textContent = '목록을 불러오지 못했습니다. 새로고침해 주세요.';
            return;
        }
        const uniq = i => [...new Set(rows.map(r => r[i]))].sort();
        uniq(1).forEach(v => $('.venue').add(new Option(v, v)));
        uniq(2).reverse().forEach(y => $('.year').add(new Option(y, y)));
        draw();
    }
    function draw() {
        const q = $('.q').value.trim().toLowerCase(), v = $('.venue').value, y = $('.year').value;
        const hit = rows.filter(r => (!v || r[1] === v) && (!y || String(r[2]) === y) &&
            (!q || (r[0] + ' ' + r[3] + ' ' + r[6]).toLowerCase().includes(q)));
        $('.count').textContent = hit.length.toLocaleString('ko-KR') + '편';
        const list = $('.list');
        list.textContent = '';
        hit.slice(0, limit).forEach(r => {
            const d = document.createElement('a'), h = document.createElement('h3'), m = document.createElement('div');
            d.className = 'card pp' + (r[7] ? ' f' : '');
            d.href = up + 'paper/' + r[4] + '/index.html';
            const t = document.createElement('div');
            h.textContent = r[0];
            m.className = 'muted';
            m.textContent = r[1] + ' ' + r[2] + (r[5] ? ' Oral' : '') + (r[3] ? ' · ' + r[3] : '');
            t.append(h, m);
            if (r[6]) { const p = document.createElement('p'); p.textContent = r[6]; t.append(p); }
            d.append(t);
            if (r[7]) {
                const i = new Image();
                i.loading = 'lazy'; i.alt = ''; i.src = up + 'paper/' + r[4] + '/t.webp';
                d.append(i);
            }
            list.append(d);
        });
        $('.more').hidden = hit.length <= limit;
    }
    ['.q', '.venue', '.year'].forEach(s => $(s).addEventListener('input', () => { if (rows) { limit = 40; draw(); } }));
    $('.more').addEventListener('click', () => { limit += 80; draw(); });

    show(location.hash.slice(1));
})();
