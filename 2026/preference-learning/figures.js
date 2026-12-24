/* Interactive figures for the preference learning article. */
(function () {
  const { s, h, axes, clipPath, poly, slider, C } = VIZ;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- hero: push the chosen answer up, the rejected one down, tethered to the reference ---------- */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const svg = s('svg', { viewBox: '0 0 1000 400', role: 'img', 'aria-label': '고른 답은 올라가고 버린 답은 내려가며 두 답은 기준 모델에 줄로 묶여 있다' }, root);
    s('line', { x1: 120, x2: 880, y1: 200, y2: 200, stroke: C.e, 'stroke-width': 1.5, 'stroke-dasharray': '4 6' }, svg);
    const spring1 = s('path', { fill: 'none', stroke: C.e, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, svg);
    const spring2 = s('path', { fill: 'none', stroke: C.e, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, svg);
    // reference model in the middle
    s('circle', { cx: 500, cy: 200, r: 42, fill: '#fff', stroke: C.a, 'stroke-width': 3 }, svg);
    s('text', { x: 500, y: 196, 'font-size': 17, 'font-weight': 700, 'text-anchor': 'middle', fill: C.a }, svg, '원래');
    s('text', { x: 500, y: 217, 'font-size': 17, 'font-weight': 700, 'text-anchor': 'middle', fill: C.a }, svg, '모델');
    function card(x, light, dark, good) {
      const g = s('g', {}, svg);
      s('rect', { x: x - 85, y: -52, width: 170, height: 104, rx: 12, fill: light, stroke: dark, 'stroke-width': 3 }, g);
      [[-60, 74], [-60, 100], [-60, 56]].forEach(([dx, w], i) => s('line', { x1: x + dx, x2: x + dx + w, y1: -24 + i * 22, y2: -24 + i * 22, stroke: dark, 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.45 }, g));
      s('path', { d: good ? `M${x + 34},22 l10,11 l20,-24` : `M${x + 38},12 l22,22 m0,-22 l-22,22`, fill: 'none', stroke: dark, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
      return g;
    }
    const A = card(250, C.vl, C.v, true), B = card(750, C.kl, C.k, false);
    s('text', { x: 140, y: 30, 'font-size': 19, 'font-weight': 700, 'text-anchor': 'end', fill: C.v }, svg, '고른 답');
    s('text', { x: 860, y: 382, 'font-size': 19, 'font-weight': 700, fill: C.k }, svg, '버린 답');
    s('path', { d: 'M110,150 V60 M96,78 L110,58 L124,78', fill: 'none', stroke: C.v, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    s('path', { d: 'M890,250 V340 M876,322 L890,342 L904,322', fill: 'none', stroke: C.k, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    function spring(p, x0, y0, x1, y1) {
      const n = 13, L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, pts = [[x0, y0]];
      for (let i = 1; i < n; i++) { const t = i / n, a = (i % 2 ? 1 : -1) * 9; pts.push([x0 + (x1 - x0) * t - uy * a, y0 + (y1 - y0) * t + ux * a]); }
      pts.push([x1, y1]); p.setAttribute('d', poly(pts));
    }
    function draw(d) {
      const ya = 200 - d, yb = 200 + d;
      A.setAttribute('transform', `translate(0 ${ya})`); B.setAttribute('transform', `translate(0 ${yb})`);
      spring(spring1, 337, ya, 459, 200 - 8); spring(spring2, 541, 200 + 8, 663, yb);
    }
    if (still) { draw(80); return; }
    const t0 = performance.now();
    (function loop(now) { const t = Math.max(0, now - t0) / 1000; draw(80 - 45 * Math.exp(-t * 0.8) + 9 * Math.sin(t * 1.1)); requestAnimationFrame(loop); })(t0);
  }

  /* ---------- losses of DPO / IPO / SimPO against the margin ---------- */
  function loss() {
    const root = document.getElementById('loss-viz');
    if (!root) return;
    let beta = 1, tau = 0.25, gamma = 1, m0 = 1;
    const BS = 2; // SimPO beta
    const sig = x => 1 / (1 + Math.exp(-x)), nls = x => Math.log1p(Math.exp(-x));
    const M = {
      dpo: { name: 'DPO', col: C.q, L: m => nls(beta * m), F: m => beta * sig(-beta * m) },
      ipo: { name: 'IPO', col: C.v, L: m => Math.pow(m - 1 / (2 * tau), 2), F: m => 2 * (1 / (2 * tau) - m) },
      simpo: { name: 'SimPO', col: C.m, L: m => nls(BS * m - gamma), F: m => BS * sig(gamma - BS * m) }
    };
    const keys = Object.keys(M);
    const c1 = h('div', { class: 'viz-controls' }, root);
    slider(c1, '마진', { min: -2, max: 6, step: 0.1, value: m0, fmt: v => v.toFixed(1) }, v => { m0 = v; draw(); });
    const c2 = h('div', { class: 'viz-controls' }, root);
    slider(c2, 'DPO β', { min: 0.2, max: 3, step: 0.1, value: beta, fmt: v => v.toFixed(1) }, v => { beta = v; draw(); });
    slider(c2, 'IPO τ', { min: 0.1, max: 1, step: 0.05, value: tau, fmt: v => v.toFixed(2) }, v => { tau = v; draw(); });
    slider(c2, 'SimPO γ', { min: 0, max: 3, step: 0.1, value: gamma, fmt: v => v.toFixed(1) }, v => { gamma = v; draw(); });
    h('div', { class: 'legend' }, root, keys.map(k => `<span><i style="background:${M[k].col}"></i>${M[k].name}</span>`).join(''));
    const box = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 340' }, box);
    const b1 = { x0: 62, x1: 430, y0: 34, y1: 288 }, b2 = { x0: 512, x1: 880, y0: 34, y1: 288 };
    s('text', { x: b1.x0, y: 20, 'font-size': 14, 'font-weight': 600, fill: C.ink }, svg, '손실');
    s('text', { x: b2.x0, y: 20, 'font-size': 14, 'font-weight': 600, fill: C.ink }, svg, '마진을 벌리는 힘');
    const xt = [-2, 0, 2, 4, 6];
    const a1 = axes(svg, b1, [-2, 6], [0, 3], { xlog: false, xticks: xt, yticks: [0, 1, 2, 3], xlabel: '마진 m', ylabel: '손실 (m = 0에서 1)' });
    const a2 = axes(svg, b2, [-2, 6], [-1, 2], { xlog: false, xticks: xt, yticks: [-1, 0, 1, 2], xlabel: '마진 m', ylabel: '힘 (m = 0에서 1)' });
    s('line', { x1: b2.x0, x2: b2.x1, y1: a2.Y(0), y2: a2.Y(0), stroke: 'rgba(0,0,0,0.45)', 'stroke-width': 1.2 }, svg);
    s('text', { x: b2.x1 - 8, y: b2.y0 + 18, 'font-size': 12, 'text-anchor': 'end', fill: '#777' }, svg, '벌린다 ↑');
    s('text', { x: b2.x0 + 8, y: b2.y1 - 10, 'font-size': 12, fill: '#777' }, svg, '도로 좁힌다 ↓');
    const u1 = clipPath(svg, 'pl-c1', b1), u2 = clipPath(svg, 'pl-c2', b2);
    const g1 = s('g', { 'clip-path': u1 }, svg), g2 = s('g', { 'clip-path': u2 }, svg);
    const table = h('table', { class: 'readout', style: 'margin-top:12px' }, root);
    const note = h('div', { class: 'viz-note', style: 'margin-top:12px' }, root);
    function draw() {
      g1.innerHTML = ''; g2.innerHTML = '';
      [[g1, a1, b1], [g2, a2, b2]].forEach(([g, a, b]) => s('line', { x1: a.X(m0), x2: a.X(m0), y1: b.y0, y2: b.y1, stroke: C.ink, 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }, g));
      keys.forEach(k => {
        const f = M[k], l0 = f.L(0), f0 = f.F(0), p1 = [], p2 = [];
        for (let i = 0; i <= 160; i++) { const m = -2 + i * 0.05; p1.push([a1.X(m), a1.Y(Math.min(9, f.L(m) / l0))]); p2.push([a2.X(m), a2.Y(Math.max(-9, Math.min(9, f.F(m) / f0)))]); }
        s('path', { d: poly(p1), fill: 'none', stroke: f.col, 'stroke-width': 2.6 }, g1);
        s('path', { d: poly(p2), fill: 'none', stroke: f.col, 'stroke-width': 2.6 }, g2);
        s('circle', { cx: a1.X(m0), cy: a1.Y(f.L(m0) / l0), r: 5, fill: '#fff', stroke: f.col, 'stroke-width': 2.5 }, g1);
        s('circle', { cx: a2.X(m0), cy: a2.Y(f.F(m0) / f0), r: 5, fill: '#fff', stroke: f.col, 'stroke-width': 2.5 }, g2);
      });
      table.innerHTML = '<tr><th>지금 마진에서</th><th>손실</th><th>힘</th></tr>' + keys.map(k => `<tr><td style="color:${M[k].col};font-weight:600">${M[k].name}</td><td class="num">${(M[k].L(m0)).toFixed(3)}</td><td class="num">${(M[k].F(m0)).toFixed(3)}</td></tr>`).join('');
      const t = 1 / (2 * tau), d = m0 - t;
      const ipo = Math.abs(d) < 0.051 ? '<b>IPO는 도착점에 있어 힘이 거의 0이다.</b>' : d > 0 ? '<b>IPO는 도착점을 지나쳐서 거꾸로 당긴다.</b>' : 'IPO는 아직 도착점에 못 미쳐 계속 민다.';
      note.innerHTML = `IPO의 도착점은 1/(2τ) = ${t.toFixed(2)}이다. ${ipo} DPO와 SimPO의 힘은 작아질 뿐 0이 되지 않는다. γ를 키우면 SimPO는 더 큰 마진까지 힘을 유지한다. 표의 값은 맞추기 전의 원래 값이고 SimPO의 β는 2로 두었다.`;
    }
    draw();
  }

  /* ---------- toy: sum vs average log probability ---------- */
  function len() {
    const root = document.getElementById('length-viz');
    if (!root) return;
    let n = 60;
    const c = h('div', { class: 'viz-controls' }, root);
    slider(c, '고른 답의 길이', { min: 20, max: 300, step: 5, value: n, fmt: v => v + ' 토큰' }, v => { n = v; draw(); });
    const box = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 270' }, box), g = s('g', {}, svg);
    const note = h('div', { class: 'viz-note' }, root);
    function row(y, label, v, max, col, light, fmt) {
      const x1 = 820, W = 640, w = Math.abs(v) / max * W;
      s('text', { x: 88, y: y + 19, 'font-size': 13.5, 'text-anchor': 'end', fill: col, 'font-weight': 600 }, g, label);
      s('rect', { x: x1 - w, y, width: w, height: 27, rx: 3, fill: light, stroke: col, 'stroke-width': 1.5 }, g);
      s('text', { x: x1 - w - 8, y: y + 18.5, 'font-size': 13, 'text-anchor': 'end', fill: C.ink }, g, fmt(v));
    }
    function draw() {
      g.innerHTML = '';
      const sw = -0.8 * n, sl = -100;
      const f0 = v => '−' + Math.abs(v).toFixed(0), f1 = v => '−' + Math.abs(v).toFixed(1);
      s('text', { x: 20, y: 22, 'font-size': 14, 'font-weight': 600, fill: C.ink }, g, '합으로 본 점수');
      s('text', { x: 820, y: 22, 'font-size': 12, 'text-anchor': 'middle', fill: '#777' }, g, '0');
      row(34, '고른 답', sw, 260, C.v, C.vl, f0); row(68, '버린 답', sl, 260, C.k, C.kl, f0);
      s('line', { x1: 820, x2: 820, y1: 28, y2: 101, stroke: C.ink, 'stroke-width': 1.5 }, g);
      s('text', { x: 20, y: 152, 'font-size': 14, 'font-weight': 600, fill: C.ink }, g, '토큰당 평균으로 본 점수');
      s('text', { x: 820, y: 152, 'font-size': 12, 'text-anchor': 'middle', fill: '#777' }, g, '0');
      row(164, '고른 답', -0.8, 2, C.v, C.vl, f1); row(198, '버린 답', -1.0, 2, C.k, C.kl, f1);
      s('line', { x1: 820, x2: 820, y1: 158, y2: 231, stroke: C.ink, 'stroke-width': 1.5 }, g);
      s('text', { x: 820, y: 256, 'font-size': 12, 'text-anchor': 'end', fill: '#777' }, g, '막대가 짧을수록 점수가 높다');
      const win = sw > sl, tie = Math.abs(sw - sl) < 1e-9;
      note.innerHTML = `합: ${tie ? '두 답의 점수가 같다.' : win ? '고른 답이 이긴다.' : '<b>고른 답이 진다.</b> 손실은 이 긴 답의 확률을 크게 끌어올리려 한다.'} 평균: 길이와 상관없이 고른 답이 이긴다.`;
    }
    draw();
  }

  hero(); loss(); len();
})();
