/* Interactive figures for "Looped Transformer".
   loop-gap-viz: Saunshi et al. (2502.17416) Table 3. ouro-viz: Ouro (2510.25741) Tables 11 and 13. */
(function () {
  const { s, h, tip, axes, poly, slider, buttons, C } = VIZ;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = (p, x, y, t, a) => s('text', Object.assign({ x, y, 'font-size': 14, fill: C.ink, 'text-anchor': 'middle' }, a || {}), p, t);
  const arrow = (svg, id, col) => {
    const m = s('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' }, s('defs', {}, svg));
    s('path', { d: 'M0,0 L10,5 L0,10 z', fill: col }, m);
  };

  /* ---------- hero ---------- */
  (function () {
    const root = document.getElementById('hero-viz'); if (!root) return;
    const box = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 320', role: 'img', 'aria-label': '블록 하나를 반복해 깊이를 만드는 그림' }, box);
    arrow(svg, 'lt-a', C.a); arrow(svg, 'lt-e', '#999');
    // left: one stored block with a loop
    T(svg, 170, 34, '저장하는 것: 블록 하나', { 'font-weight': 600 });
    s('rect', { x: 90, y: 120, width: 160, height: 80, rx: 10, fill: C.al, stroke: C.a, 'stroke-width': 2 }, svg);
    [138, 154, 170].forEach(y => s('rect', { x: 112, y, width: 116, height: 11, rx: 3, fill: C.a, 'fill-opacity': 0.55 }, svg));
    s('path', { d: 'M250,140 C318,120 318,68 170,68 C40,68 30,120 84,140', fill: 'none', stroke: C.a, 'stroke-width': 2.5, 'marker-end': 'url(#lt-a)' }, svg);
    s('line', { x1: 170, x2: 170, y1: 262, y2: 206, stroke: '#999', 'stroke-width': 2, 'marker-end': 'url(#lt-e)' }, svg);
    T(svg, 170, 282, '입력', { fill: '#666' });
    // right: unrolled depth
    T(svg, 640, 34, '실제로 계산하는 것: 반복한 만큼의 깊이', { 'font-weight': 600 });
    s('line', { x1: 380, x2: 846, y1: 262, y2: 262, stroke: '#ccc' }, svg);
    const n = 8, col = [];
    for (let i = 0; i < n; i++) {
      const g = s('g', {}, svg), x = 392 + i * 57;
      s('rect', { x, y: 262 - (i + 1) * 24, width: 46, height: (i + 1) * 24, rx: 0, fill: 'none' }, g);
      for (let j = 0; j <= i; j++) s('rect', { x, y: 262 - (j + 1) * 24 + 3, width: 46, height: 19, rx: 4, fill: C.a, 'fill-opacity': j === i ? 0.85 : 0.28 }, g);
      T(g, x + 23, 282, (i + 1) + '번', { 'font-size': 13, fill: '#666' });
      g.style.cursor = 'default'; col.push(g);
    }
    if (still) return;
    let k = 0;
    const show = m => col.forEach((g, i) => { g.style.transition = 'opacity .4s'; g.style.opacity = i <= m ? 1 : 0.12; });
    let hover = -1;
    col.forEach((g, i) => { g.addEventListener('pointerenter', () => { hover = i; show(i); }); g.addEventListener('pointerleave', () => { hover = -1; }); });
    show(0);
    setInterval(() => { if (document.hidden || hover >= 0) return; k = k >= n + 1 ? 0 : k + 1; show(k); }, 750);
  })();

  /* ---------- Table 3 explorer ---------- */
  (function () {
    const root = document.getElementById('loop-gap-viz'); if (!root) return;
    const full = [11.2, 33.9, 29.3, 47.5];
    const names = ['지식 질문 (지문 없음)', '지문 보고 답하기', '수학 문장제', '추론 기초 과제'];
    const D = {
      12: { L: 2, base: [8.2, 26.9, 26.7, 35.7], loop: [9.3, 30.8, 34.3, 51.2] },
      8: { L: 3, base: [6.3, 22.7, 17.1, 33.0], loop: [8.5, 30.8, 28.4, 55.3] },
      6: { L: 4, base: [4.0, 19.3, 17.7, 24.1], loop: [8.2, 28.7, 29.8, 56.1] },
      4: { L: 6, base: [1.8, 13.8, 9.7, 19.4], loop: [6.7, 26.2, 24.8, 56.9] }
    };
    const ctl = h('div', { class: 'viz-controls' }, root);
    const box = h('div', { class: 'viz-scroll' }, root), note = h('div', { class: 'viz-note' }, root);
    const svg = s('svg', { viewBox: '0 0 900 370' }, box), g = s('g', {}, svg);
    const X = v => 390 + v * 7.4;
    const draw = k => {
      k = +k; const d = D[k]; g.textContent = '';
      // depth picture
      T(g, 100, 24, `${k}층 × ${d.L}번 = 24층`, { 'font-weight': 600 });
      for (let i = 0; i < 24; i++) {
        const lap = Math.floor(i / k);
        s('rect', { x: 50, y: 318 - i * 11.8, width: 100, height: 9.6, rx: 2, fill: C.a, 'fill-opacity': lap === 0 ? 0.9 : 0.28 }, g);
      }
      T(g, 100, 348, '진한 층만 저장한다', { 'font-size': 12.5, fill: '#666' });
      // legend
      [[C.e, `${k}층, 반복 없음`], [C.a, `${k}층 반복`], [C.ink, '서로 다른 24층']].forEach((q, i) => {
        const x = 390 + i * 160;
        if (i < 2) s('rect', { x, y: 13, width: 14, height: 14, rx: 3, fill: q[0] }, g);
        else s('line', { x1: x + 7, x2: x + 7, y1: 10, y2: 30, stroke: q[0], 'stroke-width': 3 }, g);
        T(g, x + 20, 25, q[1], { 'text-anchor': 'start', 'font-size': 12.5 });
      });
      names.forEach((nm, i) => {
        const y = 56 + i * 72;
        T(g, 376, y + 27, nm, { 'text-anchor': 'end', 'font-size': 14 });
        [[d.base[i], C.e, 0], [d.loop[i], C.a, 23]].forEach(b => {
          s('rect', { x: X(0), y: y + b[2], width: b[0] * 7.4, height: 18, rx: 3, fill: b[1] }, g);
          const over = X(full[i]) > X(b[0]) - 4 && X(full[i]) < X(b[0]) + 40;
          T(g, X(b[0]) + (over ? -6 : 7), y + b[2] + 14, b[0].toFixed(1), { 'text-anchor': over ? 'end' : 'start', 'font-size': 12.5, 'font-weight': 600, fill: over ? '#fff' : C.ink });
        });
        s('line', { x1: X(full[i]), x2: X(full[i]), y1: y - 5, y2: y + 46, stroke: C.ink, 'stroke-width': 3 }, g);
        T(g, X(full[i]), y + 59, full[i].toFixed(1), { 'font-size': 11.5, fill: '#555' });
      });
      note.innerHTML = `저장하는 층은 24층 모델의 <b>${k === 12 ? '절반' : k === 8 ? '3분의 1' : k === 6 ? '4분의 1' : '6분의 1'}</b>이다. 추론 기초 과제는 24층 모델을 넘지만, 지식 질문은 ${d.loop[0].toFixed(1)}%로 ${full[0]}%에 못 미친다.`;
    };
    buttons(ctl, [['12', '12층 × 2'], ['8', '8층 × 3'], ['6', '6층 × 4'], ['4', '4층 × 6']], '4', draw);
    draw('4');
  })();

  /* ---------- Ouro recurrent steps ---------- */
  (function () {
    const root = document.getElementById('ouro-viz'); if (!root) return;
    const S = {
      base: { ser: [['MMLU (지식)', C.q, [51.55, 67.63, 73.57, 74.60, 74.43, 73.79, 72.92, 72.24]],
                    ['ARC-C (과학 문제)', C.v, [47.95, 62.37, 65.36, 66.38, 65.36, 65.02, 65.44, 64.76]],
                    ['HellaSwag (상식)', C.m, [68.94, 77.61, 79.12, 79.56, 79.57, 79.63, 79.59, 79.50]]], y: [40, 90], yt: [40, 50, 60, 70, 80, 90] },
      think: { ser: [['AIME 2024 (수학)', C.k, [3.00, 52.00, 70.33, 64.70, 57.00, 56.33, 49.67, 39.00]],
                     ['OlympiadBench (수학)', C.a, [18.96, 68.59, 75.56, 76.44, 71.85, 69.19, 57.63, 39.26]]], y: [0, 90], yt: [0, 15, 30, 45, 60, 75, 90] }
    };
    let mode = 'base', t = 4;
    const ctl = h('div', { class: 'viz-controls' }, root);
    const box = h('div', { class: 'viz-scroll' }, root), note = h('div', { class: 'viz-note' }, root);
    const svg = s('svg', { viewBox: '0 0 900 380' }, box), g = s('g', {}, svg);
    const draw = () => {
      g.textContent = '';
      const d = S[mode], b = { x0: 70, x1: 610, y0: 26, y1: 320 };
      const A = axes(g, b, [0.6, 8.4], d.y, { xlog: false, xticks: [1, 2, 3, 4, 5, 6, 7, 8], yticks: d.yt, xlabel: '실행할 때 반복한 횟수', ylabel: '정확도 (%)' });
      s('rect', { x: A.X(4.5), y: b.y0, width: b.x1 - A.X(4.5), height: b.y1 - b.y0, fill: C.k, 'fill-opacity': 0.05 }, g);
      T(g, (A.X(4.5) + b.x1) / 2, b.y1 - 12, '학습 때보다 많이 반복', { 'font-size': 12.5, fill: C.k });
      s('line', { x1: A.X(t), x2: A.X(t), y1: b.y0, y2: b.y1, stroke: '#777', 'stroke-dasharray': '4 4' }, g);
      d.ser.forEach((q, i) => {
        s('path', { d: poly(q[2].map((v, j) => [A.X(j + 1), A.Y(v)])), fill: 'none', stroke: q[1], 'stroke-width': 2.6 }, g);
        q[2].forEach((v, j) => s('circle', { cx: A.X(j + 1), cy: A.Y(v), r: j + 1 === t ? 7 : 3.5, fill: q[1], stroke: '#fff', 'stroke-width': 1.5 }, g));
        const y = 80 + i * 78;
        s('rect', { x: 645, y: y - 11, width: 14, height: 14, rx: 3, fill: q[1] }, g);
        T(g, 668, y + 1, q[0], { 'text-anchor': 'start', 'font-size': 13.5 });
        T(g, 668, y + 32, q[2][t - 1].toFixed(1) + '%', { 'text-anchor': 'start', 'font-size': 22, 'font-weight': 700, fill: q[1] });
      });
      T(g, 645, 40, `${t}번 반복했을 때`, { 'text-anchor': 'start', 'font-weight': 600 });
      note.innerHTML = t < 4 ? '학습 때(최대 4번)보다 적게 돌리면 계산은 줄지만 정확도도 낮아진다.'
        : t === 4 ? '학습 때와 같은 4번이다.'
        : mode === 'base' ? '학습 때보다 더 돌려도 이득이 거의 없거나 조금 떨어진다.' : '추론용 모델은 학습 때보다 더 돌리면 크게 무너진다.';
    };
    buttons(ctl, [['base', '기본 모델'], ['think', '추론용 모델']], 'base', v => { mode = v; draw(); });
    slider(ctl, '반복 횟수', { min: 1, max: 8, step: 1, value: 4, fmt: v => `${Math.round(v)}번` }, v => { t = Math.round(v); draw(); });
    draw();
  })();
})();
