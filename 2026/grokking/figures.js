/* Interactive figures for "Grokking: 외운 다음에 이해하기".
   - Hero & LU simulator: a deliberately simple illustrative model of the LU mechanism (Liu et al., 2022),
     NOT a trained network. Shapes follow the papers qualitatively.
   - Fourier viz: exact arithmetic of the Fourier multiplication algorithm (Nanda et al., 2023), P = 113,
     key frequencies {14, 35, 41, 42, 52}.
   - Metric viz: exact formulas from Schaeffer et al. (2023); constants c, alpha are illustrative. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    train: '#e0605a', test: '#3c9a5f', norm: '#7d5bd0', a: '#4a7fe0', b: '#e0605a', sum: '#7d5bd0',
    grid: 'rgba(0,0,0,0.08)', axis: 'rgba(0,0,0,0.35)', muted: 'rgba(0,0,0,0.5)', gray: '#8d96a3', mlp: '#c98a3c'
  };
  function s(tag, attrs, parent, text) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs || {}) el.setAttribute(k, attrs[k]);
    if (text !== undefined) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
  }
  function h(tag, attrs, parent, html) {
    const el = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === 'class') el.className = attrs[k];
      else if (k === 'style') el.style.cssText = attrs[k];
      else el.setAttribute(k, attrs[k]);
    }
    if (html !== undefined) el.innerHTML = html;
    if (parent) parent.appendChild(el);
    return el;
  }
  function tex(str) {
    if (window.katex) { try { return katex.renderToString(str, { throwOnError: false }); } catch (e) {} }
    return str;
  }
  const lin = (d0, d1, r0, r1) => v => r0 + (v - d0) / (d1 - d0) * (r1 - r0);
  const path = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
  const sup = n => String(n).replace(/[-0-9]/g, ch => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(ch)]);
  const fmtSteps = t => {
    if (!Number.isFinite(t)) return '도달 안 함';
    const e = Math.floor(Math.log10(t)), m = t / Math.pow(10, e);
    return (m >= 9.95 ? '1×10' + sup(e + 1) : m.toFixed(1).replace(/\.0$/, '') + '×10' + sup(e));
  };

  /* ---------------- LU-mechanism toy model (illustrative) ----------------
     w: relative weight norm (w_c = 1). Reduced train loss is L-shaped, reduced test loss is U-shaped.
     alpha >= 1: fast fit at roughly constant norm, then weight decay shrinks w ~ alpha*exp(-k*gamma*t).
     alpha < 1 : the train-loss gradient pulls w up to w_c quickly -> fast generalization. */
  const L0 = Math.log(113), TAU = 300, KLR = 1e-3;
  const lTrain = w => 0.02 + 2.5 / (1 + Math.exp(10 * (w - 0.7)));
  const lTest = w => Math.min(3.4, 0.1 + 2.2 * Math.pow(Math.log(w), 2));
  const acc = L => 1 / (1 + Math.exp(6 * (L - 1)));
  function simulate(alpha, gamma, n) {
    n = n || 400;
    const out = [];
    for (let i = 0; i <= n; i++) {
      const lt = 0.3 + i / n * (6.3 - 0.3), t = Math.pow(10, lt);
      let w;
      if (alpha >= 1) w = Math.max(1, alpha * Math.exp(-KLR * gamma * t));
      else w = 1 - (1 - alpha) * Math.exp(-t / TAU);
      const b = Math.exp(-t / TAU);
      const trL = lTrain(w) * (1 - b) + L0 * b, teL = lTest(w) * (1 - b) + L0 * b;
      out.push({ lt, t, w, trL, teL, trA: acc(trL), teA: acc(teL) });
    }
    const first = (key, th) => { const p = out.find(d => d[key] >= th); return p ? p.t : Infinity; };
    return { pts: out, tTrain: first('trA', 0.99), tTest: first('teA', 0.95) };
  }

  /* ================================================================
     HERO: the grokking curve
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const W = 960, H = 300, m = { l: 64, r: 70, t: 26, b: 44 };
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const sim = simulate(3, 0.01, 500);
    const x = lin(0.3, 6.3, m.l, W - m.r), y = lin(0, 1, H - m.b, m.t);
    const yN = lin(0.8, 3.2, H - m.b, m.t);
    // phase bands
    const lt1 = Math.log10(sim.tTrain), lt2 = Math.log10(sim.tTest);
    const bands = [
      [0.3, lt1, '암기 (Memorization)', '#fbeceb'],
      [lt1, lt2 - 0.35, '겉보기 정체 — 내부에서는 회로가 자라는 중', '#f3f0fb'],
      [lt2 - 0.35, 6.3, '일반화 (Grokking)', '#e8f4ec']
    ];
    bands.forEach(([a, b, label, fill]) => {
      s('rect', { x: x(a), y: m.t, width: x(b) - x(a), height: H - m.b - m.t, fill }, svg);
      s('text', { x: (x(a) + x(b)) / 2, y: m.t + 16, 'text-anchor': 'middle', 'font-size': 12, fill: C.muted }, svg, label);
    });
    for (let e = 1; e <= 6; e++) {
      s('line', { x1: x(e), x2: x(e), y1: m.t, y2: H - m.b, stroke: C.grid }, svg);
      s('text', { x: x(e), y: H - m.b + 18, 'text-anchor': 'middle', 'font-size': 12, fill: C.muted }, svg, '10' + sup(e));
    }
    [0, 0.5, 1].forEach(v => {
      s('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: C.grid }, svg);
      s('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 12, fill: C.muted }, svg, (v * 100) + '%');
    });
    s('text', { x: (m.l + W - m.r) / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 12, fill: C.muted }, svg, 'Optimization steps (log scale)');
    s('text', { x: 16, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', 'font-size': 12, fill: C.muted, transform: `rotate(-90 16 ${(m.t + H - m.b) / 2})` }, svg, 'Accuracy');
    s('text', { x: W - 14, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', 'font-size': 12, fill: C.norm, transform: `rotate(90 ${W - 14} ${(m.t + H - m.b) / 2})` }, svg, 'Weight norm');
    const pN = s('path', { d: path(sim.pts.map(d => [x(d.lt), yN(d.w)])), fill: 'none', stroke: C.norm, 'stroke-width': 1.6, 'stroke-dasharray': '5 4', opacity: 0.8 }, svg);
    const pTr = s('path', { d: path(sim.pts.map(d => [x(d.lt), y(d.trA)])), fill: 'none', stroke: C.train, 'stroke-width': 2.6 }, svg);
    const pTe = s('path', { d: path(sim.pts.map(d => [x(d.lt), y(d.teA)])), fill: 'none', stroke: C.test, 'stroke-width': 2.6 }, svg);
    // gap arrow
    const ya = y(0.5);
    const p50 = sim.pts.find(d => d.teA >= 0.5), lt50 = p50 ? p50.lt : lt2;
    s('line', { x1: x(lt1) + 4, x2: x(lt50) - 6, y1: ya, y2: ya, stroke: '#333', 'stroke-width': 1, 'marker-end': 'url(#hArr)', 'marker-start': 'url(#hArrS)' }, svg);
    const defs = s('defs', {}, svg);
    const mk = s('marker', { id: 'hArr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs);
    s('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#333' }, mk);
    const mk2 = s('marker', { id: 'hArrS', viewBox: '0 0 10 10', refX: 1, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs);
    s('path', { d: 'M10,0 L0,5 L10,10 z', fill: '#333' }, mk2);
    s('text', { x: x(lt1) + 10, y: ya - 8, 'text-anchor': 'start', 'font-size': 12.5, fill: '#333' }, svg,
      `train 정확도 99% 이후 약 ${Math.round(sim.tTest / sim.tTrain)}배 더 긴 학습`);
    // legend
    const lg = [['Train accuracy', C.train, ''], ['Validation accuracy', C.test, ''], ['Weight norm', C.norm, '5 4']];
    lg.forEach(([t, c, da], i) => {
      const lx = m.l + 12, ly = H - m.b - 58 + i * 17;
      s('line', { x1: lx, x2: lx + 22, y1: ly, y2: ly, stroke: c, 'stroke-width': 2.4, 'stroke-dasharray': da }, svg);
      s('text', { x: lx + 28, y: ly + 4, 'font-size': 12, fill: '#333' }, svg, t);
    });
    // cursor
    const cur = s('line', { y1: m.t, y2: H - m.b, stroke: '#333', 'stroke-width': 1, opacity: 0 }, svg);
    const dTr = s('circle', { r: 4.5, fill: C.train, opacity: 0 }, svg);
    const dTe = s('circle', { r: 4.5, fill: C.test, opacity: 0 }, svg);
    const lab = s('text', { 'font-size': 12, fill: '#222', opacity: 0 }, svg);
    const hit = s('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent', style: 'cursor:crosshair' }, svg);
    function at(px) {
      const lt = Math.max(0.3, Math.min(6.3, 0.3 + (px - m.l) / (W - m.l - m.r) * 6));
      let best = sim.pts[0];
      sim.pts.forEach(d => { if (Math.abs(d.lt - lt) < Math.abs(best.lt - lt)) best = d; });
      return best;
    }
    function show(d) {
      const X = x(d.lt);
      cur.setAttribute('x1', X); cur.setAttribute('x2', X); cur.setAttribute('opacity', 0.5);
      dTr.setAttribute('cx', X); dTr.setAttribute('cy', y(d.trA)); dTr.setAttribute('opacity', 1);
      dTe.setAttribute('cx', X); dTe.setAttribute('cy', y(d.teA)); dTe.setAttribute('opacity', 1);
      lab.setAttribute('x', X > W - 260 ? X - 8 : X + 8); lab.setAttribute('text-anchor', X > W - 260 ? 'end' : 'start');
      lab.setAttribute('y', m.t + 40); lab.setAttribute('opacity', 1);
      lab.textContent = `${fmtSteps(d.t)} step · train ${(d.trA * 100).toFixed(0)}% · val ${(d.teA * 100).toFixed(0)}%`;
    }
    hit.addEventListener('mousemove', e => {
      const r = svg.getBoundingClientRect();
      show(at((e.clientX - r.left) / r.width * W));
    });
    hit.addEventListener('mouseleave', () => [cur, dTr, dTe, lab].forEach(el => el.setAttribute('opacity', 0)));
    // draw-in animation
    [pTr, pTe, pN].forEach((p, i) => {
      const L = p.getTotalLength();
      p.style.strokeDasharray = i === 2 ? '' : L;
      if (i !== 2) { p.style.strokeDashoffset = L; p.style.transition = `stroke-dashoffset ${1.8 + i * 0.4}s ease-out`; }
    });
    requestAnimationFrame(() => requestAnimationFrame(() => { pTr.style.strokeDashoffset = 0; pTe.style.strokeDashoffset = 0; }));
  }

  /* ================================================================
     LU-mechanism simulator
     ================================================================ */
  function lu() {
    const root = document.getElementById('lu-viz');
    if (!root) return;
    let alpha = 3, gamma = 0.03, cursor = 6.3, playing = null;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const s1 = h('label', { class: 'viz-slider' }, ctr);
    h('span', { class: 'viz-label' }, s1, '초기화 배율 α = w₀/w_c');
    const rA = h('input', { type: 'range', min: 0.5, max: 4, step: 0.1, value: alpha }, s1);
    const vA = h('span', { class: 'val' }, s1);
    h('span', { class: 'viz-label', style: 'margin-left:6px' }, ctr, 'Weight decay γ');
    const G = [0, 0.003, 0.01, 0.03, 0.1, 0.3, 1];
    const gBtns = G.map(g => {
      const b = h('button', { class: 'viz-btn' }, ctr, String(g));
      b.onclick = () => { gamma = g; render(); };
      return b;
    });
    const play = h('button', { class: 'viz-btn primary', style: 'margin-left:auto' }, ctr, '▶ 학습 재생');
    rA.oninput = () => { alpha = +rA.value; render(); };

    const W = 960, H = 330;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const stats = h('div', { class: 'g-stats', style: 'grid-template-columns: repeat(4, 1fr)' }, root);
    const st = ['Train 99% 도달', 'Test 95% 도달', '지연 배수 (test / train)', '현재 상태'].map(k => {
      const d = h('div', { class: 'g-stat' }, stats);
      h('div', { class: 'k' }, d, k);
      return h('div', { class: 'v' }, d, '');
    });
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, root);

    // panel geometry
    const A = { l: 56, r: 420, t: 30, b: 280 };      // landscape
    const B = { l: 516, r: 930, t: 30, b: 280 };     // accuracy vs steps
    const xw = lin(0.3, 4.2, A.l, A.r), yl = lin(0, 3.5, A.b, A.t);
    const xs = lin(0.3, 6.3, B.l, B.r), ya = lin(0, 1, B.b, B.t);

    function axes() {
      // landscape panel
      s('rect', { x: xw(0.85), y: A.t, width: xw(1.25) - xw(0.85), height: A.b - A.t, fill: '#e8f4ec' }, svg);
      s('text', { x: xw(1.05), y: A.t + 12, 'text-anchor': 'middle', 'font-size': 11, fill: C.test }, svg, 'Goldilocks zone');
      [1, 2, 3, 4].forEach(v => {
        s('line', { x1: xw(v), x2: xw(v), y1: A.t, y2: A.b, stroke: C.grid }, svg);
        s('text', { x: xw(v), y: A.b + 16, 'text-anchor': 'middle', 'font-size': 11, fill: C.muted }, svg, v === 1 ? 'w_c' : v + '×');
      });
      [0, 1, 2, 3].forEach(v => {
        s('line', { x1: A.l, x2: A.r, y1: yl(v), y2: yl(v), stroke: C.grid }, svg);
        s('text', { x: A.l - 6, y: yl(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: C.muted }, svg, v);
      });
      s('text', { x: (A.l + A.r) / 2, y: H - 14, 'text-anchor': 'middle', 'font-size': 12, fill: C.muted }, svg, 'Weight norm w (상대값)');
      s('text', { x: 14, y: (A.t + A.b) / 2, 'text-anchor': 'middle', 'font-size': 12, fill: C.muted, transform: `rotate(-90 14 ${(A.t + A.b) / 2})` }, svg, 'Reduced loss');
      const ws = []; for (let w = 0.3; w <= 4.2; w += 0.02) ws.push(w);
      s('path', { d: path(ws.map(w => [xw(w), yl(lTrain(w))])), fill: 'none', stroke: C.train, 'stroke-width': 2.2 }, svg);
      s('path', { d: path(ws.map(w => [xw(w), yl(lTest(w))])), fill: 'none', stroke: C.test, 'stroke-width': 2.2 }, svg);
      s('text', { x: xw(3.6), y: yl(lTrain(3.6)) - 8, 'font-size': 12, fill: C.train, 'text-anchor': 'middle' }, svg, 'Train: “L”');
      s('text', { x: xw(2.85), y: yl(lTest(2.85)) - 10, 'font-size': 12, fill: C.test, 'text-anchor': 'end' }, svg, 'Test: “U”');
      // accuracy panel
      for (let e = 1; e <= 6; e++) {
        s('line', { x1: xs(e), x2: xs(e), y1: B.t, y2: B.b, stroke: C.grid }, svg);
        s('text', { x: xs(e), y: B.b + 16, 'text-anchor': 'middle', 'font-size': 11, fill: C.muted }, svg, '10' + sup(e));
      }
      [0, 0.5, 1].forEach(v => {
        s('line', { x1: B.l, x2: B.r, y1: ya(v), y2: ya(v), stroke: C.grid }, svg);
        s('text', { x: B.l - 6, y: ya(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: C.muted }, svg, (v * 100) + '%');
      });
      s('text', { x: (B.l + B.r) / 2, y: H - 14, 'text-anchor': 'middle', 'font-size': 12, fill: C.muted }, svg, 'Optimization steps (log scale) — 클릭/드래그로 시점 이동');
      s('text', { x: B.l - 40, y: (B.t + B.b) / 2, 'text-anchor': 'middle', 'font-size': 12, fill: C.muted, transform: `rotate(-90 ${B.l - 40} ${(B.t + B.b) / 2})` }, svg, 'Accuracy');
    }
    const dyn = s('g', {}, svg);
    let sim;
    function nearest(lt) {
      let best = sim.pts[0];
      sim.pts.forEach(d => { if (Math.abs(d.lt - lt) < Math.abs(best.lt - lt)) best = d; });
      return best;
    }
    function draw() {
      dyn.innerHTML = '';
      const vis = sim.pts.filter(d => d.lt <= cursor + 1e-9);
      s('path', { d: path(sim.pts.map(d => [xs(d.lt), ya(d.trA)])), fill: 'none', stroke: C.train, 'stroke-width': 1.2, opacity: 0.25 }, dyn);
      s('path', { d: path(sim.pts.map(d => [xs(d.lt), ya(d.teA)])), fill: 'none', stroke: C.test, 'stroke-width': 1.2, opacity: 0.25 }, dyn);
      s('path', { d: path(vis.map(d => [xs(d.lt), ya(d.trA)])), fill: 'none', stroke: C.train, 'stroke-width': 2.6 }, dyn);
      s('path', { d: path(vis.map(d => [xs(d.lt), ya(d.teA)])), fill: 'none', stroke: C.test, 'stroke-width': 2.6 }, dyn);
      const d = nearest(cursor);
      s('line', { x1: xs(d.lt), x2: xs(d.lt), y1: B.t, y2: B.b, stroke: '#333', opacity: 0.45 }, dyn);
      s('circle', { cx: xs(d.lt), cy: ya(d.trA), r: 4.5, fill: C.train }, dyn);
      s('circle', { cx: xs(d.lt), cy: ya(d.teA), r: 4.5, fill: C.test }, dyn);
      // trajectory in landscape
      const trail = vis.map(p => [xw(Math.max(0.3, p.w)), yl(Math.min(3.5, lTrain(p.w)))]);
      s('path', { d: path(trail), fill: 'none', stroke: C.norm, 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }, dyn);
      s('line', { x1: xw(d.w), x2: xw(d.w), y1: A.t, y2: A.b, stroke: C.norm, opacity: 0.35 }, dyn);
      s('circle', { cx: xw(d.w), cy: yl(Math.min(3.5, lTrain(d.w))), r: 6, fill: C.train, stroke: '#fff', 'stroke-width': 1.5 }, dyn);
      s('circle', { cx: xw(d.w), cy: yl(Math.min(3.5, lTest(d.w))), r: 6, fill: C.test, stroke: '#fff', 'stroke-width': 1.5 }, dyn);
      s('text', { x: xw(d.w) + 8, y: A.b - 8, 'font-size': 11, fill: C.norm }, dyn, 'w = ' + d.w.toFixed(2));
      // legend
      [['Train', C.train], ['Test', C.test]].forEach(([t, c], i) => {
        s('line', { x1: B.l + 10, x2: B.l + 30, y1: B.t + 12 + i * 16, y2: B.t + 12 + i * 16, stroke: c, 'stroke-width': 2.4 }, dyn);
        s('text', { x: B.l + 36, y: B.t + 16 + i * 16, 'font-size': 11.5, fill: '#333' }, dyn, t);
      });
      let state;
      if (d.trA < 0.99) state = '학습 중';
      else if (d.teA < 0.5) state = '암기 (과적합)';
      else if (d.teA < 0.95) state = '일반화 진행 중';
      else state = '일반화 완료';
      st[3].textContent = state;
    }
    function render() {
      sim = simulate(alpha, gamma, 360);
      vA.textContent = alpha.toFixed(1);
      gBtns.forEach((b, i) => b.classList.toggle('active', G[i] === gamma));
      st[0].textContent = fmtSteps(sim.tTrain);
      st[1].textContent = fmtSteps(sim.tTest);
      st[2].textContent = Number.isFinite(sim.tTest) ? '×' + Math.max(1, Math.round(sim.tTest / sim.tTrain)) : '∞';
      let msg;
      if (alpha < 1) msg = `<b>작은 초기화 (α &lt; 1)</b>: 모델은 처음부터 Goldilocks zone 근처에 있다. Train loss를 줄이는 방향이 곧 weight norm을 \\(w_c\\)로 키우는 방향이므로, train과 test가 <b>함께</b> 올라간다. Weight decay와 무관하게 Grokking이 없다.`;
      else if (alpha < 1.3) msg = `<b>표준 초기화 근처 (α ≈ 1)</b>: 출발점이 이미 \\(w_c\\) 근처라 지연이 짧다. 일반적인 MNIST 학습에서 Grokking이 보이지 않는 이유다.`;
      else if (gamma === 0) msg = `<b>큰 초기화 + 규제 없음</b>: 모델은 L자 바닥(과적합 해)으로 빠르게 내려간 뒤 멈춘다. Train loss의 기울기가 거의 0이라 \\(w\\)를 줄일 힘이 없고, test 정확도는 영원히 오르지 않는다.`;
      else msg = `<b>큰 초기화 + weight decay γ = ${gamma}</b>: 과적합은 빠르지만, 이후 weight decay가 \\(w(t) \\approx w_0 e^{-\\gamma t}\\)로 노름을 천천히 줄인다. U자 바닥에 닿는 시간은 \\(t \\approx \\ln(w_0/w_c)/\\gamma\\)에 비례하므로 γ를 10배 줄이면 지연도 약 10배 늘어난다.`;
      note.innerHTML = msg;
      if (window.renderMathInElement) renderMathInElement(note, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
      draw();
    }
    axes();
    svg.appendChild(dyn);
    const hit = s('rect', { x: B.l, y: B.t, width: B.r - B.l, height: B.b - B.t, fill: 'transparent', style: 'cursor:ew-resize' }, svg);
    let drag = false;
    const toLt = e => { const r = svg.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width * W; return Math.max(0.3, Math.min(6.3, 0.3 + (px - B.l) / (B.r - B.l) * 6)); };
    hit.addEventListener('mousedown', e => { drag = true; stop(); cursor = toLt(e); draw(); });
    window.addEventListener('mouseup', () => { drag = false; });
    hit.addEventListener('mousemove', e => { if (drag) { cursor = toLt(e); draw(); } });
    function stop() { if (playing) { cancelAnimationFrame(playing); playing = null; play.textContent = '▶ 학습 재생'; } }
    play.onclick = () => {
      if (playing) return stop();
      cursor = 0.3; play.textContent = '■ 정지';
      let last = performance.now();
      const step = now => {
        cursor += (now - last) / 1000 * 1.2; last = now;
        if (cursor >= 6.3) { cursor = 6.3; draw(); return stop(); }
        draw(); playing = requestAnimationFrame(step);
      };
      playing = requestAnimationFrame(step);
    };
    render();
  }

  /* ================================================================
     Fourier multiplication algorithm (exact, P = 113)
     ================================================================ */
  function fourier() {
    const root = document.getElementById('fourier-viz');
    if (!root) return;
    const P = 113, KEYS = [14, 35, 41, 42, 52];
    let a = 31, b = 97, active = new Set(KEYS), focus = 14;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const mk = (lab, v, set) => {
      const l = h('label', { class: 'viz-slider' }, ctr);
      h('span', { class: 'viz-label' }, l, lab);
      const r = h('input', { type: 'range', min: 0, max: P - 1, step: 1, value: v }, l);
      const val = h('span', { class: 'val' }, l);
      r.oninput = () => { set(+r.value); render(); };
      return val;
    };
    const va = mk('a', a, v => (a = v)), vb = mk('b', b, v => (b = v));
    const ctr2 = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr2, 'Key frequency k (클릭: 원에 표시 · 다시 클릭: 끄기 · 꺼진 것 클릭: 켜기)');
    const kBtns = KEYS.map(k => {
      const bt = h('button', { class: 'viz-btn freq-toggle' }, ctr2, 'k=' + k);
      bt.onclick = () => {
        if (active.has(k) && focus === k) { if (active.size > 1) active.delete(k); }
        else active.add(k);
        focus = active.has(k) ? k : [...active][0];
        render();
      };
      return bt;
    });
    const allB = h('button', { class: 'viz-btn', style: 'margin-left:auto' }, ctr2, '5개 모두');
    allB.onclick = () => { KEYS.forEach(k => active.add(k)); render(); };
    const W = 960, H = 330;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, root);

    function render() {
      va.textContent = a; vb.textContent = b;
      kBtns.forEach((bt, i) => {
        const k = KEYS[i];
        bt.classList.toggle('active', active.has(k));
        bt.style.outline = k === focus ? '2px solid ' + C.sum : '';
      });
      svg.innerHTML = '';
      const c0 = (a + b) % P, wk = 2 * Math.PI * focus / P;
      // ---- circle panel
      const cx = 150, cy = 170, R = 112;
      s('text', { x: cx, y: 22, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600, fill: '#333' }, svg, `주파수 k = ${focus}에서의 회전`);
      s('circle', { cx, cy, r: R, fill: 'none', stroke: 'rgba(0,0,0,0.15)' }, svg);
      for (let i = 0; i < P; i++) {
        const t = 2 * Math.PI * i / P;
        s('circle', { cx: cx + R * Math.cos(t), cy: cy - R * Math.sin(t), r: 1.2, fill: 'rgba(0,0,0,0.18)' }, svg);
      }
      const pt = (ang, col, label, rr) => {
        rr = rr || R;
        const X = cx + rr * Math.cos(ang), Y = cy - rr * Math.sin(ang);
        s('line', { x1: cx, y1: cy, x2: X, y2: Y, stroke: col, 'stroke-width': 2.4 }, svg);
        s('circle', { cx: X, cy: Y, r: 5.5, fill: col }, svg);
        const lx = cx + (rr + 20) * Math.cos(ang), ly = cy - (rr + 20) * Math.sin(ang);
        s('text', { x: lx, y: ly + 4, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: col }, svg, label);
      };
      pt(wk * a, C.a, 'a', R * 0.82);
      pt(wk * b, C.b, 'b', R * 0.82);
      pt(wk * (a + b), C.sum, 'a+b', R);
      s('text', { x: cx, y: H - 8, 'text-anchor': 'middle', 'font-size': 11.5, fill: C.muted }, svg, '각 숫자 x는 각도 w_k·x 위의 점. 덧셈 = 각도 더하기');

      // ---- logits panel
      const L = 330, Rr = 940, T = 40, Bt = 270;
      const yMid = (T + Bt) / 2;
      const ks = [...active];
      const logit = c => ks.reduce((acc, k) => acc + Math.cos(2 * Math.PI * k / P * (a + b - c)), 0);
      const vals = []; for (let c = 0; c < P; c++) vals.push(logit(c));
      const nk = ks.length, yv = lin(-nk, nk, Bt, T), bw = (Rr - L) / P;
      s('text', { x: (L + Rr) / 2, y: 22, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600, fill: '#333' }, svg,
        `Logit(c) = Σ_k cos(w_k(a+b−c)),  활성 주파수 ${nk}개`);
      s('line', { x1: L, x2: Rr, y1: yv(0), y2: yv(0), stroke: C.axis }, svg);
      [nk, -nk].forEach(v => s('text', { x: L - 6, y: yv(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: C.muted }, svg, v > 0 ? '+' + v : v));
      let second = -Infinity;
      vals.forEach((v, c) => {
        if (c !== c0) second = Math.max(second, v);
        const y0 = yv(0), y1 = yv(v);
        s('rect', { x: L + c * bw + 0.5, y: Math.min(y0, y1), width: Math.max(1, bw - 1), height: Math.abs(y1 - y0),
          fill: c === c0 ? C.sum : '#c3c8d0' }, svg);
      });
      [0, 28, 56, 84, 112].forEach(c => s('text', { x: L + c * bw + bw / 2, y: Bt + 16, 'text-anchor': 'middle', 'font-size': 11, fill: C.muted }, svg, c));
      s('text', { x: (L + Rr) / 2, y: Bt + 34, 'text-anchor': 'middle', 'font-size': 12, fill: C.muted }, svg, '후보 답 c (0 … 112)');
      const xc = L + c0 * bw + bw / 2;
      s('text', { x: Math.min(Rr - 60, Math.max(L + 60, xc)), y: T - 4, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: C.sum }, svg,
        `c = (a+b) mod 113 = ${c0}`);
      const margin = vals[c0] - second;
      const ca = Math.cos(wk * a), sa = Math.sin(wk * a), cb = Math.cos(wk * b), sb = Math.sin(wk * b);
      note.innerHTML =
        `<b>Attention·MLP가 하는 일 (k=${focus})</b>: ` +
        tex(`\\cos(w_k(a{+}b)) = \\cos(w_k a)\\cos(w_k b) - \\sin(w_k a)\\sin(w_k b) = (${ca.toFixed(2)})(${cb.toFixed(2)}) - (${sa.toFixed(2)})(${sb.toFixed(2)}) = ${Math.cos(wk * (a + b)).toFixed(3)}`) +
        `<br><b>Unembed가 하는 일</b>: 모든 후보 c에 대해 ${tex('\\cos(w_k(a{+}b{-}c))')}를 더한다. 이 값은 ${tex('c \\equiv a+b \\pmod{113}')}일 때만 모든 주파수에서 동시에 1이 된다(보강 간섭). ` +
        `정답 logit = <b>${vals[c0].toFixed(2)}</b>, 2등과의 차이(margin) = <b>${margin.toFixed(3)}</b>. 주파수를 끄면 margin이 줄어드는 것을 확인해 보자.`;
    }
    render();
  }

  /* ================================================================
     Emergence as a metric artifact (Schaeffer et al., 2023)
     ================================================================ */
  function metric() {
    const root = document.getElementById('metric-viz');
    if (!root) return;
    const ALPHA = -0.4, CC = 1.58e8;   // illustrative constants
    const LCE = N => Math.pow(N / CC, ALPHA);
    const pTok = N => Math.exp(-LCE(N));
    let Ltok = 10, mode = 'acc', nTest = Infinity;
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, '지표');
    const mAcc = h('button', { class: 'viz-btn' }, ctr, 'Exact-match Accuracy (비선형)');
    const mTed = h('button', { class: 'viz-btn' }, ctr, 'Token Edit Distance (선형)');
    mAcc.onclick = () => { mode = 'acc'; render(); };
    mTed.onclick = () => { mode = 'ted'; render(); };
    const ctr2 = h('div', { class: 'viz-controls' }, root);
    const sl = h('label', { class: 'viz-slider' }, ctr2);
    h('span', { class: 'viz-label' }, sl, '정답 길이 L (토큰)');
    const rL = h('input', { type: 'range', min: 1, max: 30, step: 1, value: Ltok }, sl);
    const vL = h('span', { class: 'val' }, sl);
    rL.oninput = () => { Ltok = +rL.value; render(); };
    h('span', { class: 'viz-label', style: 'margin-left:6px' }, ctr2, '평가 샘플 수');
    const NT = [Infinity, 1000, 100];
    const nBtns = NT.map(n => {
      const bt = h('button', { class: 'viz-btn' }, ctr2, n === Infinity ? '무한' : String(n));
      bt.onclick = () => { nTest = n; render(); };
      return bt;
    });
    const W = 960, H = 300;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, root);
    const A = { l: 64, r: 410, t: 34, b: 250 }, B = { l: 570, r: 930, t: 34, b: 250 };
    const xa = lin(8, 12, A.l, A.r), xb = lin(8, 12, B.l, B.r);
    const models = []; for (let e = 8; e <= 12.001; e += 0.5) models.push(e);

    function frame(P, x, title, ylab) {
      s('text', { x: (P.l + P.r) / 2, y: 18, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600, fill: '#333' }, svg, title);
      for (let e = 8; e <= 12; e++) {
        s('line', { x1: x(e), x2: x(e), y1: P.t, y2: P.b, stroke: C.grid }, svg);
        s('text', { x: x(e), y: P.b + 16, 'text-anchor': 'middle', 'font-size': 11, fill: C.muted }, svg, '10' + sup(e));
      }
      s('text', { x: (P.l + P.r) / 2, y: P.b + 36, 'text-anchor': 'middle', 'font-size': 12, fill: C.muted }, svg, '모델 파라미터 수 N');
      s('text', { x: P.l - 42, y: (P.t + P.b) / 2, 'text-anchor': 'middle', 'font-size': 12, fill: C.muted, transform: `rotate(-90 ${P.l - 42} ${(P.t + P.b) / 2})` }, svg, ylab);
    }
    function render() {
      vL.textContent = Ltok;
      mAcc.classList.toggle('active', mode === 'acc'); mTed.classList.toggle('active', mode === 'ted');
      nBtns.forEach((bt, i) => { bt.classList.toggle('active', NT[i] === nTest); bt.disabled = mode !== 'acc'; bt.style.opacity = mode === 'acc' ? 1 : 0.4; });
      svg.innerHTML = '';
      // left: per-token probability (smooth)
      const yp = lin(0, 1, A.b, A.t);
      frame(A, xa, '모델 내부: 토큰 하나를 맞힐 확률 p(N)', 'p(N) = exp(−L_CE)');
      [0, 0.5, 1].forEach(v => {
        s('line', { x1: A.l, x2: A.r, y1: yp(v), y2: yp(v), stroke: C.grid }, svg);
        s('text', { x: A.l - 6, y: yp(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: C.muted }, svg, v);
      });
      const fine = []; for (let e = 8; e <= 12.0001; e += 0.02) fine.push(e);
      s('path', { d: path(fine.map(e => [xa(e), yp(pTok(Math.pow(10, e)))])), fill: 'none', stroke: C.a, 'stroke-width': 2.4 }, svg);
      models.forEach(e => s('circle', { cx: xa(e), cy: yp(pTok(Math.pow(10, e))), r: 4, fill: C.a }, svg));
      // right: chosen metric
      let ys, f, title, ylab;
      if (mode === 'acc') {
        ys = lin(0, 1, B.b, B.t); title = `측정: 길이 ${Ltok} 정답 전체 일치 확률 p^L`; ylab = 'Exact-match accuracy';
        f = e => {
          const v = Math.pow(pTok(Math.pow(10, e)), Ltok);
          return nTest === Infinity ? v : Math.round(v * nTest) / nTest;
        };
        [0, 0.5, 1].forEach(v => {
          s('line', { x1: B.l, x2: B.r, y1: ys(v), y2: ys(v), stroke: C.grid }, svg);
          s('text', { x: B.l - 6, y: ys(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: C.muted }, svg, v);
        });
      } else {
        ys = lin(0, Ltok, B.t, B.b); title = `측정: 틀린 토큰 수 L(1−p), L = ${Ltok}`; ylab = 'Token edit distance (↓)';
        f = e => Ltok * (1 - pTok(Math.pow(10, e)));
        [0, Ltok / 2, Ltok].forEach(v => {
          s('line', { x1: B.l, x2: B.r, y1: ys(v), y2: ys(v), stroke: C.grid }, svg);
          s('text', { x: B.l - 6, y: ys(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: C.muted }, svg, +v.toFixed(1));
        });
      }
      frame(B, xb, title, ylab);
      const col = mode === 'acc' ? C.sum : C.test;
      s('path', { d: path(models.map(e => [xb(e), ys(f(e))])), fill: 'none', stroke: col, 'stroke-width': 2.4 }, svg);
      models.forEach(e => s('circle', { cx: xb(e), cy: ys(f(e)), r: 4.5, fill: col }, svg));
      // arrow between panels
      s('text', { x: (A.r + B.l) / 2, y: (A.t + A.b) / 2 - 6, 'text-anchor': 'middle', 'font-size': 22, fill: C.muted }, svg, '→');
      s('text', { x: (A.r + B.l) / 2, y: (A.t + A.b) / 2 + 14, 'text-anchor': 'middle', 'font-size': 11, fill: C.muted }, svg, mode === 'acc' ? 'p^L' : 'L(1−p)');
      // message
      const zeros = models.filter(e => f(e) === 0).length;
      if (mode === 'acc') {
        note.innerHTML = `왼쪽의 \\(p(N)\\)는 모든 크기에서 매끄럽게 오른다. 그런데 오른쪽은 \\(p^{L}\\)이라 L이 클수록 작은 모델의 점수가 0 근처에 눌려 있다가 어느 순간 &ldquo;튀어 오른다&rdquo;. ` +
          (nTest !== Infinity ? `평가 샘플이 ${nTest}개뿐이면 \\(1/${nTest}\\)보다 작은 정확도는 0으로 반올림되어, 9개 모델 중 <b>${zeros}개</b>가 &ldquo;전혀 못 함&rdquo;으로 보인다.` : `L을 1로 줄이면 왼쪽과 똑같이 매끄러운 곡선이 된다.`);
      } else {
        note.innerHTML = `같은 모델, 같은 출력이다. 지표만 &ldquo;몇 토큰 틀렸나&rdquo;로 바꾸면 \\(L(1-p)\\)는 \\(p\\)에 선형이므로 매끄럽고 예측 가능한 개선으로 보인다. 급격한 도약은 사라진다.`;
      }
      if (window.renderMathInElement) renderMathInElement(note, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
    }
    render();
  }

  function init() { hero(); lu(); fourier(); metric(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
