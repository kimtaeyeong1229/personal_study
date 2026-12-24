/* model-routing figures */
(function () {
  const { s, h, tip, axes, poly, slider, buttons, C } = VIZ;
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const T = (g, x, y, t, o) => s('text', Object.assign({ x, y, 'font-size': 13, fill: '#444', 'text-anchor': 'middle' }, o || {}), g, t);

  /* ---------- hero: questions flow through a fork ---------- */
  (function () {
    const root = document.getElementById('hero-viz'); if (!root) return;
    const svg = s('svg', { viewBox: '0 0 1000 380', role: 'img', 'aria-label': '질문이 router에서 갈라져 작은 모델과 큰 모델로 가는 그림' }, root);
    const up = 'M60,190 L400,190 C520,190 540,90 660,90 L745,90', dn = 'M60,190 L400,190 C520,190 540,280 660,280 L700,280';
    const pu = s('path', { d: up, fill: 'none', stroke: C.ql, 'stroke-width': 26, 'stroke-linecap': 'round' }, svg);
    const pd = s('path', { d: dn, fill: 'none', stroke: C.al, 'stroke-width': 26, 'stroke-linecap': 'round' }, svg);
    s('path', { d: 'M60,190 L400,190', fill: 'none', stroke: C.el, 'stroke-width': 26, 'stroke-linecap': 'round' }, svg);
    const dots = s('g', {}, svg);
    s('rect', { x: 372, y: 152, width: 76, height: 76, rx: 12, fill: '#fff', stroke: C.ink, 'stroke-width': 3, transform: 'rotate(45 410 190)' }, svg);
    T(svg, 410, 195, 'router', { 'font-size': 16, 'font-weight': 600, fill: C.ink });
    s('circle', { cx: 785, cy: 90, r: 34, fill: C.q }, svg);
    s('circle', { cx: 785, cy: 280, r: 78, fill: C.a }, svg);
    T(svg, 785, 44, '작은 모델', { fill: C.q, 'font-size': 15, 'font-weight': 600 });
    T(svg, 785, 286, '큰 모델', { fill: '#fff', 'font-size': 18, 'font-weight': 600 });
    const coin = (x, y) => s('circle', { cx: x, cy: y, r: 8, fill: C.ml, stroke: C.m, 'stroke-width': 2 }, svg);
    coin(850, 90);
    for (let i = 0; i < 10; i++) coin(890 + (i % 5) * 20, 270 + Math.floor(i / 5) * 20);
    T(svg, 60, 150, '질문', { 'text-anchor': 'start', 'font-size': 15 });
    T(svg, 910, 330, '비용', { 'text-anchor': 'start', 'font-size': 13, fill: C.m });
    const hard = [0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1], n = hard.length;
    const Lu = pu.getTotalLength ? pu.getTotalLength() : 700, Ld = pd.getTotalLength ? pd.getTotalLength() : 700;
    const cs = hard.map(k => s('circle', { r: k ? 11 : 8, fill: k ? C.a : C.q, stroke: '#fff', 'stroke-width': 2 }, dots));
    function place(t) {
      cs.forEach((c, i) => {
        const f = (t + i / n) % 1, p = hard[i] ? pd : pu, L = hard[i] ? Ld : Lu;
        if (!p.getPointAtLength) return;
        const q = p.getPointAtLength(f * L);
        c.setAttribute('cx', q.x); c.setAttribute('cy', q.y);
      });
    }
    place(0.03);
    if (!still) { let t0 = null; const step = ts => { if (t0 === null) t0 = ts; place(0.03 + (ts - t0) / 16000); requestAnimationFrame(step); }; requestAnimationFrame(step); }
  })();

  /* ---------- router vs random mixture (toy) ---------- */
  (function () {
    const root = document.getElementById('frontier-viz'); if (!root) return;
    const N = 120, CS = 1, CB = 10, R = rng(11), sg = x => 1 / (1 + Math.exp(-x));
    const Q = Array.from({ length: N }, (_, i) => { const d = (i + 0.5) / N; return { d, j: R(), z: R(), a: sg((0.38 - d) * 11), b: sg((0.78 - d) * 13) }; });
    const gain = q => q.b - q.a, gmax = Math.max(...Q.map(gain));
    const mean = f => Q.reduce((t, q) => t + f(q), 0) / N, A0 = mean(q => q.a), A1 = mean(q => q.b);
    let w = 0.7, share = 0.4;
    const ctl = h('div', { class: 'viz-controls' }, root);
    slider(ctl, 'router의 눈썰미', { min: 0, max: 100, step: 5, value: 70, fmt: v => v + '%' }, v => { w = v / 100; draw(); });
    slider(ctl, '큰 모델로 보내는 비율', { min: 0, max: 100, step: 5, value: 40, fmt: v => v + '%' }, v => { share = v / 100; draw(); });
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 380', style: 'min-width:680px' }, wrap);
    T(svg, 215, 22, '질문 120개', { 'font-weight': 600 });
    T(svg, 30, 338, '쉬움', { 'text-anchor': 'start', 'font-size': 12 }); T(svg, 400, 338, '어려움', { 'text-anchor': 'end', 'font-size': 12 });
    s('line', { x1: 30, x2: 400, y1: 318, y2: 318, stroke: 'rgba(0,0,0,0.25)' }, svg);
    s('circle', { cx: 120, cy: 364, r: 6, fill: C.q }, svg); T(svg, 132, 368, '작은 모델로', { 'text-anchor': 'start', 'font-size': 12 });
    s('circle', { cx: 235, cy: 364, r: 6, fill: C.a }, svg); T(svg, 247, 368, '큰 모델로', { 'text-anchor': 'start', 'font-size': 12 });
    const cells = Q.map((q, i) => s('circle', { cx: 38 + Math.floor(i / 6) * 18.6, cy: 298 - (i % 6) * 46 - q.j * 14, r: 6.5, fill: C.q }, svg));
    const ax = axes(svg, { x0: 520, x1: 880, y0: 40, y1: 318 }, [0, 11], [0.3, 0.9], { xlog: false, xticks: [1, 4, 7, 10], yticks: [0.4, 0.5, 0.6, 0.7, 0.8], yfmt: v => Math.round(v * 100) + '%', xlabel: '질문 하나의 평균 비용', ylabel: '평균 정답률' });
    T(svg, 700, 22, '비용과 정답률', { 'font-weight': 600 });
    s('line', { x1: ax.X(CS), y1: ax.Y(A0), x2: ax.X(CB), y2: ax.Y(A1), stroke: C.e, 'stroke-width': 2.5, 'stroke-dasharray': '6 5' }, svg);
    const curve = s('path', { fill: 'none', stroke: C.v, 'stroke-width': 3, 'stroke-linejoin': 'round' }, svg);
    s('circle', { cx: ax.X(CS), cy: ax.Y(A0), r: 7, fill: C.q }, svg); T(svg, ax.X(CS) + 2, ax.Y(A0) + 24, '작은 모델만', { 'font-size': 12, 'text-anchor': 'start', fill: C.q });
    s('circle', { cx: ax.X(CB), cy: ax.Y(A1), r: 7, fill: C.a }, svg); T(svg, ax.X(CB) + 20, ax.Y(A1) - 16, '큰 모델만', { 'font-size': 12, 'text-anchor': 'end', fill: C.a });
    s('line', { x1: 740, x2: 766, y1: 278, y2: 278, stroke: C.v, 'stroke-width': 3 }, svg); T(svg, 774, 282, 'router', { 'text-anchor': 'start', 'font-size': 12 });
    s('line', { x1: 740, x2: 766, y1: 300, y2: 300, stroke: C.e, 'stroke-width': 2.5, 'stroke-dasharray': '6 5' }, svg); T(svg, 774, 304, '무작위 섞기', { 'text-anchor': 'start', 'font-size': 12 });
    const link = s('line', { stroke: C.k, 'stroke-width': 2 }, svg), dot = s('circle', { r: 8, fill: C.v, stroke: '#fff', 'stroke-width': 2 }, svg);
    const note = h('div', { class: 'viz-note' }, root);
    function draw() {
      const ord = Q.map((q, i) => [w * gain(q) / gmax + (1 - w) * q.z, i]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
      let acc = A0; const pts = [[ax.X(CS), ax.Y(A0)]], accs = [A0];
      ord.forEach((i, k) => { acc += gain(Q[i]) / N; accs.push(acc); pts.push([ax.X(CS + (CB - CS) * (k + 1) / N), ax.Y(acc)]); });
      curve.setAttribute('d', 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L'));
      const k = Math.round(share * N), big = new Set(ord.slice(0, k));
      cells.forEach((c, i) => c.setAttribute('fill', big.has(i) ? C.a : C.q));
      const base = A0 + (A1 - A0) * k / N, x = pts[k][0], d = (accs[k] - base) * 100;
      dot.setAttribute('cx', x); dot.setAttribute('cy', pts[k][1]);
      link.setAttribute('x1', x); link.setAttribute('x2', x); link.setAttribute('y1', pts[k][1]); link.setAttribute('y2', ax.Y(base));
      const c = CS + (CB - CS) * k / N;
      note.innerHTML = `평균 비용 <b>${c.toFixed(1)}</b>에서 router는 <b>${(accs[k] * 100).toFixed(1)}%</b>, 무작위 섞기는 <b>${(base * 100).toFixed(1)}%</b>를 맞힌다. 차이는 <b>${d.toFixed(1)}%p</b>다.`;
    }
    draw();
  })();

  /* ---------- identical models, apparent gain ---------- */
  (function () {
    const root = document.getElementById('noise-viz'); if (!root) return;
    let M = 2, r = 10, seed = 5; const p = 0.5, K = 8;
    function gainOf(m, n) { // E[max of m identical binomials]/n - p, in points
      let lp = n * Math.log(1 - p), F = 0, prev = 0, E = 0;
      for (let k = 0; k <= n; k++) { F += Math.exp(lp); const c = Math.pow(Math.min(F, 1), m); E += k * (c - prev); prev = c; lp += Math.log((n - k) / (k + 1)) + Math.log(p / (1 - p)); }
      return 100 * (E / n - p);
    }
    const ctl = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctl, '모델 수');
    buttons(ctl, [[2, '2개'], [4, '4개'], [8, '8개']], M, v => { M = v; draw(); });
    slider(ctl, '과제마다 시도 횟수', { min: 1, max: 100, step: 1, value: r, fmt: v => v + '번' }, v => { r = v; draw(); });
    const again = h('button', { type: 'button', class: 'viz-btn' }, ctl, '다시 뽑기');
    again.addEventListener('click', () => { seed += 1; draw(); });
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 390', style: 'min-width:680px' }, wrap);
    T(svg, 225, 22, '과제마다 가장 잘한 모델 고르기', { 'font-weight': 600 });
    const left = s('g', {}, svg);
    const ax = axes(svg, { x0: 540, x1: 880, y0: 40, y1: 320 }, [1, 100], [0, 55], { xlog: true, xfmt: v => v + '번', yticks: [0, 10, 20, 30, 40, 50], yfmt: v => v + '%p', xlabel: '과제마다 시도 횟수', ylabel: '이득처럼 보이는 크기' });
    T(svg, 710, 22, '가짜 이득의 기댓값', { 'font-weight': 600 });
    const curve = s('path', { fill: 'none', stroke: C.k, 'stroke-width': 3 }, svg);
    s('line', { x1: 540, x2: 880, y1: 320, y2: 320, stroke: C.v, 'stroke-width': 4 }, svg);
    T(svg, 548, 311, '실제 이득은 언제나 0', { 'text-anchor': 'start', 'font-size': 12, fill: C.v });
    const dot = s('circle', { r: 8, fill: C.k, stroke: '#fff', 'stroke-width': 2 }, svg);
    const val = T(svg, 0, 0, '', { 'font-size': 15, 'font-weight': 700, fill: C.k });
    const note = h('div', { class: 'viz-note' }, root);
    function draw() {
      while (left.firstChild) left.removeChild(left.firstChild);
      const R = rng(seed * 977 + 3), x0 = 80, W = 370, rowH = 35; let sum = 0;
      s('line', { x1: x0 + W / 2, x2: x0 + W / 2, y1: 40, y2: 40 + K * rowH, stroke: 'rgba(0,0,0,0.35)', 'stroke-dasharray': '4 4' }, left);
      for (let t = 0; t < K; t++) {
        const y = 40 + t * rowH + rowH / 2, a = [];
        for (let m = 0; m < M; m++) { let c = 0; for (let i = 0; i < r; i++) if (R() < p) c++; a.push(c / r); }
        const best = Math.max(...a); sum += best;
        T(left, 64, y + 4, '과제 ' + (t + 1), { 'text-anchor': 'end', 'font-size': 12 });
        s('line', { x1: x0, x2: x0 + W, y1: y, y2: y, stroke: C.el, 'stroke-width': 6, 'stroke-linecap': 'round' }, left);
        let won = false;
        a.forEach(v => { if (v === best && !won) { won = true; return; } s('circle', { cx: x0 + v * W, cy: y, r: 7, fill: '#fff', stroke: C.e, 'stroke-width': 2.5 }, left); });
        s('circle', { cx: x0 + best * W, cy: y, r: 8, fill: C.k }, left);
      }
      T(left, x0, 340, '0%', { 'font-size': 12 }); T(left, x0 + W / 2, 340, '진짜 실력 50%', { 'font-size': 12 }); T(left, x0 + W, 340, '100%', { 'font-size': 12 });
      s('circle', { cx: 150, cy: 370, r: 7, fill: C.k }, left); T(left, 164, 374, '고른 모델', { 'text-anchor': 'start', 'font-size': 12 });
      s('circle', { cx: 270, cy: 370, r: 6, fill: '#fff', stroke: C.e, 'stroke-width': 2.5 }, left); T(left, 284, 374, '나머지 모델', { 'text-anchor': 'start', 'font-size': 12 });
      const pts = []; for (let n = 1; n <= 100; n++) pts.push(ax.X(n).toFixed(1) + ',' + ax.Y(gainOf(M, n)).toFixed(1));
      curve.setAttribute('d', 'M' + pts.join('L'));
      const g = gainOf(M, r), x = ax.X(r), y = ax.Y(g);
      dot.setAttribute('cx', x); dot.setAttribute('cy', y);
      const right = r <= 25; val.setAttribute('x', right ? x + 14 : Math.min(x + 30, 874)); val.setAttribute('y', right ? y - 14 : y - 40); val.setAttribute('text-anchor', right ? 'start' : 'end');
      val.textContent = '+' + g.toFixed(2) + '%p';
      note.innerHTML = `지금 뽑은 과제 여덟 개에서는 평균 <b>${(sum / K * 100).toFixed(1)}%</b>로 보인다. 모든 모델의 진짜 실력은 <b>50%</b>다. 여러 번 뽑아 평균 내면 부풀려진 크기는 <b>${g.toFixed(2)}%p</b>다.`;
    }
    draw();
  })();
})();
