// 연구실 목록 거르기
(function () {
    const cards = [...document.querySelectorAll('.lab')], pick = { s: '', r: '' };
    const h = new URLSearchParams(location.hash.slice(1));
    const q = document.getElementById('q'), n = document.getElementById('n');
    function apply() {
        const w = q.value.trim().toLowerCase();
        let c = 0;
        cards.forEach(e => {
            const ok = (!pick.s || e.dataset.s.split(' ').includes(pick.s)) && (!pick.r || e.dataset.r === pick.r) && (!w || e.textContent.toLowerCase().includes(w));
            e.hidden = !ok; c += ok;
        });
        document.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', pick[b.dataset.k] === b.dataset.v));
        n.textContent = c ? c + '곳' : '조건에 맞는 연구실이 없습니다.';
        const u = new URLSearchParams();
        for (const k in pick) if (pick[k]) u.set(k, pick[k]);
        history.replaceState(null, '', u.size ? '#' + u : location.pathname);
    }
    document.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { pick[b.dataset.k] = b.dataset.v; apply(); }));
    q.addEventListener('input', apply);
    ['s', 'r'].forEach(k => { const v = h.get(k); if (v && document.querySelector(`[data-k="${k}"][data-v="${CSS.escape(v)}"]`)) pick[k] = v; });
    apply();
})();
