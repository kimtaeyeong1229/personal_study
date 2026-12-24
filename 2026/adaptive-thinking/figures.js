/* adaptive-thinking figures */
(function () {
  const { s, h, tip, axes, poly, slider, buttons, C } = VIZ;
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = (g, x, y, t, o) => s('text', Object.assign({ x, y, 'font-size': 13, fill: '#444', 'text-anchor': 'middle' }, o || {}), g, t);

  /* ---------- hero: one model, a short path and a long path ---------- */
  (function () {
    const root = document.getElementById('hero-viz'); if (!root) return;
    const svg = s('svg', { viewBox: '0 0 1000 380', role: 'img', 'aria-label': '같은 모델이 쉬운 질문에는 짧은 길로, 어려운 질문에는 구불구불한 긴 길로 답하는 그림' }, root);
    const short = 'M300,90 L790,90';
    let long = 'M300,270', x = 300; // rounded zigzag
    for (let i = 0; i < 12; i++) { const a = i % 2 ? 1 : -1, nx = x + 40; long += ` C${x + 6},${270 + a * 92} ${nx - 6},${270 + a * 92} ${nx},270`; x = nx; }
    long += ' L790,270';
    s('path', { d: 'M90,90 L300,90', stroke: C.ql, 'stroke-width': 10, 'stroke-linecap': 'round', fill: 'none' }, svg);
    s('path', { d: 'M90,270 L300,270', stroke: C.al, 'stroke-width': 10, 'stroke-linecap': 'round', fill: 'none' }, svg);
    s('path', { d: short, stroke: C.q, 'stroke-width': 7, 'stroke-linecap': 'round', fill: 'none', opacity: 0.45 }, svg);
    s('path', { d: long, stroke: C.a, 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none', opacity: 0.4 }, svg);
    const runA = s('path', { d: short, stroke: C.q, 'stroke-width': 7, 'stroke-linecap': 'round', fill: 'none', pathLength: 100, 'stroke-dasharray': '14 86' }, svg);
    const runB = s('path', { d: long, stroke: C.a, 'stroke-width': 7, 'stroke-linecap': 'round', fill: 'none', pathLength: 100, 'stroke-dasharray': '10 90' }, svg);
    s('rect', { x: 225, y: 40, width: 110, height: 280, rx: 26, fill: '#fff', stroke: C.ink, 'stroke-width': 3 }, svg);
    T(svg, 280, 186, '같은 모델', { 'font-size': 17, 'font-weight': 600, fill: C.ink });
    s('circle', { cx: 90, cy: 90, r: 16, fill: C.q }, svg); s('circle', { cx: 90, cy: 270, r: 30, fill: C.a }, svg);
    T(svg, 90, 56, '쉬운 질문', { 'font-size': 15 }); T(svg, 90, 326, '어려운 질문', { 'font-size': 15 });
    [90, 270].forEach(y => {
      s('circle', { cx: 830, cy: y, r: 30, fill: C.vl, stroke: C.v, 'stroke-width': 3 }, svg);
      s('path', { d: `M817,${y} L827,${y + 11} L845,${y - 11}`, stroke: C.v, 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    });
    T(svg, 880, 95, '바로 답', { 'text-anchor': 'start', 'font-size': 15 }); T(svg, 880, 275, '생각한 뒤 답', { 'text-anchor': 'start', 'font-size': 15 });
    function at(t) { runA.setAttribute('stroke-dashoffset', -((t * 3) % 1) * 100); runB.setAttribute('stroke-dashoffset', -(t % 1) * 100); }
    at(0.2);
    if (!still) { let t0 = null; const step = ts => { if (t0 === null) t0 = ts; at((ts - t0) / 12000); requestAnimationFrame(step); }; requestAnimationFrame(step); }
  })();

  /* ---------- AdaptThink rule on the paper's per-level data ---------- */
  (function () {
    const root = document.getElementById('delta-viz'); if (!root) return;
    const think = [94.9, 94.6, 97.6, 91.7, 82.6], no = [95.6, 91.3, 91.1, 75.8, 57.6];
    const lt = [2033, 2182, 2807, 3774, 5727], ln = [300, 392, 522, 719, 1038];
    const avg = a => a.reduce((x, y) => x + y, 0) / a.length, fmt = v => Math.round(v).toLocaleString('en-US');
    const ctl = h('div', { class: 'viz-controls' }, root);
    slider(ctl, '참을 수 있는 손해 δ', { min: 0, max: 30, step: 1, value: 5, fmt: v => v + '%p' }, draw);
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 420', style: 'min-width:680px' }, wrap);
    const X = i => 170 + i * 150, ya = v => 200 - (v - 40) / 60 * 150, yl = v => 368 - v / 6000 * 110;
    T(svg, 48, 130, '정확도', { 'font-weight': 600 }); T(svg, 48, 316, '토큰 수', { 'font-weight': 600 });
    [40, 60, 80, 100].forEach(v => { s('line', { x1: 130, x2: 870, y1: ya(v), y2: ya(v), stroke: 'rgba(0,0,0,0.08)' }, svg); T(svg, 124, ya(v) + 4, v + '%', { 'text-anchor': 'end', 'font-size': 11, fill: '#777' }); });
    s('line', { x1: 130, x2: 870, y1: 368, y2: 368, stroke: 'rgba(0,0,0,0.25)' }, svg);
    const bars = think.map((_, i) => {
      const mk = (x, y, hgt, col, txt) => ({ r: s('rect', { x, y, width: 44, height: hgt, rx: 3, fill: col }, svg), t: T(svg, x + 22, y - 6, txt, { 'font-size': 11.5 }) });
      T(svg, X(i) + 50, 404, ['1단계 (쉬움)', '2단계', '3단계', '4단계', '5단계 (어려움)'][i], { 'font-size': 12.5 });
      return {
        n: [mk(X(i), ya(no[i]), 200 - ya(no[i]), C.q, no[i].toFixed(1)), mk(X(i), yl(ln[i]), 368 - yl(ln[i]), C.q, fmt(ln[i]))],
        t: [mk(X(i) + 52, ya(think[i]), 200 - ya(think[i]), C.a, think[i].toFixed(1)), mk(X(i) + 52, yl(lt[i]), 368 - yl(lt[i]), C.a, fmt(lt[i]))],
        c: T(svg, X(i) + 48, 226, '', { 'font-size': 13, 'font-weight': 700 })
      };
    });
    const lg = h('div', { class: 'viz-note' }, root, `<span style="color:${C.q}">■</span> 바로 답하기 &nbsp; <span style="color:${C.a}">■</span> 생각하기 &nbsp; 진한 막대가 고른 방식이다. 정확도 축은 40%에서 시작한다.`);
    const note = h('div', { class: 'viz-note' }, root);
    function draw(d) {
      let A = 0, L = 0, k = 0;
      bars.forEach((b, i) => {
        const skip = no[i] + d > think[i];
        if (skip) k++;
        A += skip ? no[i] : think[i]; L += skip ? ln[i] : lt[i];
        b.n.forEach(o => { o.r.setAttribute('opacity', skip ? 1 : 0.22); o.t.setAttribute('opacity', skip ? 1 : 0.55); });
        b.t.forEach(o => { o.r.setAttribute('opacity', skip ? 0.22 : 1); o.t.setAttribute('opacity', skip ? 0.55 : 1); });
        b.c.textContent = skip ? '바로 답' : '생각'; b.c.setAttribute('fill', skip ? C.q : C.a);
      });
      A /= 5; L /= 5;
      note.innerHTML = `다섯 단계 가운데 <b>${k}</b>개를 바로 답한다. 평균 정확도 <b>${A.toFixed(1)}%</b> (늘 생각하면 ${avg(think).toFixed(1)}%), 평균 <b>${fmt(L)}</b>토큰 (늘 생각하면 ${fmt(avg(lt))}토큰).`;
    }
    draw(5);
  })();

  /* ---------- gpt-oss effort levels (model card Table 3) ---------- */
  (function () {
    const root = document.getElementById('effort-viz'); if (!root) return;
    const D = {
      '120b': [['AIME 2025', '경쟁 수학', [50.4, 80.0, 92.5]], ['GPQA Diamond', '대학원 과학', [67.1, 73.1, 80.1]], ['HLE', '전문가 문제', [5.2, 8.6, 14.9]], ['SWE-Bench Verified', '코드 수정', [47.9, 52.6, 62.4]], ['Tau-Bench Retail', '도구 사용', [49.4, 62.0, 67.8]], ['MMLU', '지식', [85.9, 88.0, 90.0]], ['HealthBench Consensus', '건강 상담', [90.6, 90.8, 89.9]]],
      '20b': [['AIME 2025', '경쟁 수학', [37.1, 72.1, 91.7]], ['GPQA Diamond', '대학원 과학', [56.8, 66.0, 71.5]], ['HLE', '전문가 문제', [4.2, 7.0, 10.9]], ['SWE-Bench Verified', '코드 수정', [37.4, 53.2, 60.7]], ['Tau-Bench Retail', '도구 사용', [35.0, 47.3, 54.8]], ['MMLU', '지식', [80.4, 84.0, 85.3]], ['HealthBench Consensus', '건강 상담', [84.9, 83.0, 82.6]]]
    };
    let m = '120b', e = 2; const N = ['low', 'medium', 'high'], K = ['낮음', '중간', '높음'];
    const ctl = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctl, '모델'); buttons(ctl, [['120b', 'gpt-oss-120b'], ['20b', 'gpt-oss-20b']], m, v => { m = v; draw(); });
    h('span', { class: 'viz-label' }, ctl, 'effort'); buttons(ctl, [[0, '낮음'], [1, '중간'], [2, '높음']], e, v => { e = v; draw(); });
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 390', style: 'min-width:680px' }, wrap);
    const X = v => 250 + v * 5.2, Y = i => 52 + i * 44;
    [0, 20, 40, 60, 80, 100].forEach(v => { s('line', { x1: X(v), x2: X(v), y1: 32, y2: 336, stroke: 'rgba(0,0,0,0.08)' }, svg); T(svg, X(v), 354, v, { 'font-size': 11, fill: '#777' }); });
    T(svg, X(50), 376, '점수 (%)', { 'font-size': 12 });
    T(svg, 836, 20, '낮음보다', { 'font-size': 12, 'font-weight': 600 });
    const g = s('g', {}, svg);
    function draw() {
      while (g.firstChild) g.removeChild(g.firstChild);
      D[m].forEach((r, i) => {
        const y = Y(i), v = r[2], d = v[e] - v[0];
        T(g, 238, y - 2, r[0], { 'text-anchor': 'end', 'font-size': 13, fill: C.ink }); T(g, 238, y + 14, r[1], { 'text-anchor': 'end', 'font-size': 11, fill: '#777' });
        s('line', { x1: X(0), x2: X(100), y1: y, y2: y, stroke: C.el, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
        s('line', { x1: X(v[0]), x2: X(v[e]), y1: y, y2: y, stroke: d >= 0 ? C.a : C.k, 'stroke-width': 8, 'stroke-linecap': 'round', opacity: e ? 0.45 : 0 }, g);
        s('circle', { cx: X(v[0]), cy: y, r: 6, fill: '#fff', stroke: C.e, 'stroke-width': 2.5 }, g);
        s('circle', { cx: X(v[e]), cy: y, r: 8, fill: d >= 0 ? C.a : C.k }, g);
        T(g, X(v[e]), y - 13, v[e].toFixed(1), { 'font-size': 12, 'font-weight': 600, fill: d >= 0 ? C.a : C.k });
        T(g, 836, y + 5, e ? (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(1) + '%p' : '기준', { 'font-size': 14, 'font-weight': 600, fill: !e ? '#777' : d >= 0 ? C.a : C.k });
      });
    }
    draw();
    h('div', { class: 'viz-note' }, root, '빈 동그라미는 effort 낮음, 색칠한 동그라미는 지금 고른 단계다.');
  })();
})();
