// 첫 화면: 지도를 깔고 분야를 하나씩 켜며 보여 준다
(async function () {
    const { PaperMap, legend, get, COLOR } = StudyMap;
    const cv = document.getElementById('hero'), now = document.getElementById('now');
    let d;
    try { d = await get('data/map.json'); } catch (e) { return; }
    const m = new PaperMap(cv, d), wide = matchMedia('(min-width:960px)');
    const place = () => { m.ox = wide.matches ? .69 : .5; m.ax = wide.matches ? 1.08 : 1; m.cy = wide.matches ? .47 : .5; m.draw(); };
    wide.addEventListener('change', place); place();
    document.querySelector('.hero').append(legend(d));
    const count = d.secs.map((_, k) => d.s.filter(s => s.includes(k)).length);
    let i = 0;
    function show() {
        const s = d.secs[i];
        now.href = s[3];
        now.querySelector('.k').textContent = d.tabs[s[2]] + ' · ' + count[i].toLocaleString('ko-KR') + '편';
        now.querySelector('.k').style.color = COLOR[s[2]];
        now.querySelector('b').textContent = s[1];
        now.querySelector('.d').textContent = s[4];
        m.light(i);
        now.style.opacity = 1;
    }
    show();
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    let hold = false;
    now.addEventListener('pointerenter', () => { hold = true; });
    now.addEventListener('pointerleave', () => { hold = false; });
    now.addEventListener('focus', () => { hold = true; });
    now.addEventListener('blur', () => { hold = false; });
    setInterval(() => {
        if (hold || document.hidden) return;
        now.style.opacity = 0;
        setTimeout(() => { i = (i + 1) % d.secs.length; show(); }, 450);
    }, 5000);
})();
