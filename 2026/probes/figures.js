/* Interactive figures for "Probe와 Steering: 모델의 표현을 읽고 쓰기".
   Every probe in this file is actually fit in the browser by gradient descent on
   synthetic toy activations — the numbers you see are computed, not stored.
   The toy activations themselves are illustrative (they are not real model activations). */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    q: '#4a7fe0', ql: '#dce7fb',   // probe / read direction
    k: '#e0605a', kl: '#fadcda',   // false / negative class
    v: '#3c9a5f', vl: '#d5eedd',   // true / positive class
    a: '#7d5bd0', al: '#ebe4fa',   // steering / feature
    e: '#8d96a3', el: '#e9ecf0',   // neutral
    m: '#c98a3c', ml: '#f6e7d3'    // nuisance / spurious
  };

  /* ---------------- tiny helpers ---------------- */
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
  function rng(seed) { let x = seed || 1; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
  function gauss(r) { // Box–Muller
    let u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '–');
  const pct = x => (100 * x).toFixed(1) + '%';
  function dot(a, b) { let t = 0; for (let i = 0; i < a.length; i++) t += a[i] * b[i]; return t; }
  function norm(a) { return Math.sqrt(dot(a, a)); }
  function sigmoid(z) { return 1 / (1 + Math.exp(-z)); }
  function tip(root) {
    const t = h('div', { class: 'viz-tip' }, root);
    return {
      show(evt, html) {
        t.innerHTML = html; t.style.display = 'block';
        const r = root.getBoundingClientRect();
        let x = evt.clientX - r.left + 12, y = evt.clientY - r.top + 12;
        if (x + t.offsetWidth > r.width) x = evt.clientX - r.left - t.offsetWidth - 12;
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide() { t.style.display = 'none'; }
    };
  }
  function slider(parent, label, min, max, step, val, onInput, fmtv) {
    const w = h('span', { class: 'viz-slider' }, parent);
    h('span', { class: 'viz-label' }, w, label);
    const inp = h('input', { type: 'range', min, max, step, value: val }, w);
    const out = h('span', { class: 'val' }, w, (fmtv || (x => x))(val));
    inp.addEventListener('input', () => {
      const x = parseFloat(inp.value);
      out.textContent = (fmtv || (y => y))(x);
      onInput(x);
    });
    return inp;
  }

  /* Logistic regression by full-batch gradient descent (exact, in-browser). */
  function fitLogistic(X, y, opt) {
    opt = opt || {};
    const steps = opt.steps || 400, lr = opt.lr || 0.6, l2 = opt.l2 || 0;
    const n = X.length, d = X[0].length;
    const w = new Array(d).fill(0);
    let b = opt.bias === false ? null : 0;
    for (let t = 0; t < steps; t++) {
      const gw = new Array(d).fill(0);
      let gb = 0;
      for (let i = 0; i < n; i++) {
        const p = sigmoid(dot(w, X[i]) + (b || 0));
        const e = p - y[i];
        for (let j = 0; j < d; j++) gw[j] += e * X[i][j];
        gb += e;
      }
      for (let j = 0; j < d; j++) w[j] -= lr * (gw[j] / n + l2 * w[j]);
      if (b !== null) b -= lr * (gb / n);
    }
    return { w, b: b || 0 };
  }
  function accuracy(X, y, m) {
    let c = 0;
    for (let i = 0; i < X.length; i++) if ((dot(m.w, X[i]) + m.b > 0 ? 1 : 0) === y[i]) c++;
    return c / X.length;
  }

  /* ================================================================
     HERO — read a direction, then write along it
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const W = 980, H = 380;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const T = tip(root);

    // toy activation cloud: "true" vs "false" statements in 2 dimensions
    const r = rng(11);
    const pts = [];
    for (let i = 0; i < 150; i++) {
      const lab = i % 2;
      const t = (lab ? 1 : -1) * 1.15;
      // the truth direction is (cos28°, sin28°); a nuisance direction adds spread
      const u = t + 0.52 * gauss(r), nz = 1.25 * gauss(r);
      const ang = 28 * Math.PI / 180;
      pts.push({
        x: u * Math.cos(ang) - nz * Math.sin(ang) * 0.42 + 0.34 * nz * Math.cos(ang),
        y: u * Math.sin(ang) + nz * Math.cos(ang) * 0.42 + 0.34 * nz * Math.sin(ang),
        lab
      });
    }
    const cx = 232, cy = 190, sc = 56;
    const X = p => cx + p.x * sc, Y = p => cy - p.y * sc;

    // left panel: the cloud
    s('text', { x: 36, y: 34, 'font-size': 12.5, 'font-weight': 600, fill: 'rgba(0,0,0,0.65)' }, svg, 'Residual Stream 활성값 (2D로 축소)');
    s('rect', { x: 36, y: 46, width: 392, height: 300, rx: 8, fill: 'rgba(0,0,0,0.012)', stroke: 'rgba(0,0,0,0.1)' }, svg);
    const gPts = s('g', {}, svg);

    // probe direction handle
    let theta = 28 * Math.PI / 180;
    const gDir = s('g', {}, svg);
    const bound = s('line', { stroke: '#222', 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }, gDir);
    const arrow = s('line', { stroke: C.q, 'stroke-width': 3.2, 'stroke-linecap': 'round' }, gDir);
    const head = s('polygon', { fill: C.q }, gDir);
    const handle = s('circle', { r: 9, fill: '#fff', stroke: C.q, 'stroke-width': 2.5, style: 'cursor:grab' }, gDir);
    s('text', { x: 36, y: 364, 'font-size': 11.5, fill: 'rgba(0,0,0,0.45)' }, svg, '파란 화살표(Probe 방향)를 끌어 보세요');

    // right panel: what the probe reads out, and what steering writes
    s('text', { x: 500, y: 34, 'font-size': 12.5, 'font-weight': 600, fill: 'rgba(0,0,0,0.65)' }, svg, '읽기(Probe) → 쓰기(Steering)');
    s('rect', { x: 500, y: 46, width: 444, height: 300, rx: 8, fill: 'rgba(0,0,0,0.012)', stroke: 'rgba(0,0,0,0.1)' }, svg);
    const accTxt = s('text', { x: 524, y: 92, 'font-size': 30, 'font-weight': 700, fill: '#1f1f1e', class: 'readout' }, svg, '');
    s('text', { x: 524, y: 112, 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, '이 방향으로 읽었을 때 True/False 분류 정확도');
    const cosTxt = s('text', { x: 524, y: 150, 'font-size': 13, fill: 'rgba(0,0,0,0.6)' }, svg, '');

    // steering illustration: one false point pushed along +theta
    s('text', { x: 524, y: 192, 'font-size': 11.5, 'font-weight': 600, fill: 'rgba(0,0,0,0.55)' }, svg, 'x ← x + α·v 로 한 문장을 밀어 보면');
    const track = s('line', { x1: 524, x2: 912, y1: 238, y2: 238, stroke: 'rgba(0,0,0,0.14)', 'stroke-width': 2 }, svg);
    s('line', { x1: 718, x2: 718, y1: 222, y2: 254, stroke: '#222', 'stroke-width': 1.3, 'stroke-dasharray': '3 3' }, svg);
    s('text', { x: 718, y: 272, 'font-size': 10.5, 'text-anchor': 'middle', fill: 'rgba(0,0,0,0.45)' }, svg, '결정 경계');
    s('text', { x: 530, y: 272, 'font-size': 10.5, fill: C.k }, svg, 'False로 읽힘');
    s('text', { x: 906, y: 272, 'font-size': 10.5, 'text-anchor': 'end', fill: C.v }, svg, 'True로 읽힘');
    const ball = s('circle', { cy: 238, r: 7.5, fill: C.k, stroke: '#fff', 'stroke-width': 1.6 }, svg);
    const steerArrow = s('line', { y1: 238, y2: 238, stroke: C.a, 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.85 }, svg);
    const alphaTxt = s('text', { x: 524, y: 312, 'font-size': 12, fill: 'rgba(0,0,0,0.6)' }, svg, '');

    let alpha = 0, dir = 1;
    setInterval(() => {
      alpha += 0.035 * dir;
      if (alpha > 1) { alpha = 1; dir = -1; }
      if (alpha < 0) { alpha = 0; dir = 1; }
      drawSteer();
    }, 55);

    function drawSteer() {
      const x0 = 560, x1 = 560 + alpha * 300;
      ball.setAttribute('cx', x1);
      ball.setAttribute('fill', x1 > 718 ? C.v : C.k);
      steerArrow.setAttribute('x1', x0);
      steerArrow.setAttribute('x2', Math.max(x0 + 1, x1));
      alphaTxt.textContent = `α = ${alpha.toFixed(2)}  ·  probe 출력 ${((x1 - 718) / 300).toFixed(2)}`;
    }

    function redraw() {
      const ux = Math.cos(theta), uy = Math.sin(theta);
      // the threshold through the origin: project, sign decides
      let correct = 0;
      gPts.innerHTML = '';
      pts.forEach(p => {
        const proj = p.x * ux + p.y * uy;
        const pred = proj > 0 ? 1 : 0;
        if (pred === p.lab) correct++;
        const c = s('circle', {
          cx: X(p), cy: Y(p), r: 3.6,
          fill: p.lab ? C.v : C.k, 'fill-opacity': 0.72, class: 'pt'
        }, gPts);
        c.addEventListener('mouseenter', e => T.show(e,
          `${p.lab ? 'True' : 'False'} 문장 · probe 출력 <b>${proj.toFixed(2)}</b>`));
        c.addEventListener('mouseleave', () => T.hide());
      });
      const L = 150;
      arrow.setAttribute('x1', cx); arrow.setAttribute('y1', cy);
      arrow.setAttribute('x2', cx + ux * L); arrow.setAttribute('y2', cy - uy * L);
      const hx = cx + ux * L, hy = cy - uy * L;
      head.setAttribute('points',
        `${hx + ux * 11},${hy - uy * 11} ${hx - uy * 7 - ux * 2},${hy - ux * 7 + uy * 2} ${hx + uy * 7 - ux * 2},${hy + ux * 7 + uy * 2}`);
      handle.setAttribute('cx', hx); handle.setAttribute('cy', hy);
      bound.setAttribute('x1', cx - uy * 148); bound.setAttribute('y1', cy - ux * 148);
      bound.setAttribute('x2', cx + uy * 148); bound.setAttribute('y2', cy + ux * 148);
      const acc = correct / pts.length;
      accTxt.textContent = pct(acc);
      accTxt.setAttribute('fill', acc > 0.9 ? C.v : acc > 0.7 ? '#1f1f1e' : C.k);
      const deg = (theta * 180 / Math.PI + 360) % 360;
      cosTxt.textContent = `방향 각도 ${deg.toFixed(0)}°  ·  최적 방향과의 cos = ${Math.cos(theta - 28 * Math.PI / 180).toFixed(2)}`;
    }

    let dragging = false;
    function toTheta(evt) {
      const r0 = svg.getBoundingClientRect();
      const px = (evt.clientX - r0.left) / r0.width * W;
      const py = (evt.clientY - r0.top) / r0.height * H;
      theta = Math.atan2(cy - py, px - cx);
      redraw();
    }
    handle.addEventListener('pointerdown', e => { dragging = true; handle.setPointerCapture(e.pointerId); });
    handle.addEventListener('pointermove', e => { if (dragging) toTheta(e); });
    handle.addEventListener('pointerup', e => { dragging = false; });
    svg.addEventListener('click', e => { if (e.target !== handle) toTheta(e); });
    redraw(); drawSteer();
  }

  /* ================================================================
     FIG: train a linear probe by gradient descent (exact)
     ================================================================ */
  function probeTrain() {
    const root = document.getElementById('train-viz');
    if (!root) return;
    const ctrl = h('div', { class: 'viz-controls' }, root);
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', { class: 'cloud-wrap' }, wrap);
    const right = h('div', { class: 'side' }, wrap);

    const W = 460, H = 380;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, left);
    h('div', { class: 'cloud-legend' }, left,
      `<span><i style="background:${C.v}"></i>True 문장</span><span><i style="background:${C.k}"></i>False 문장</span><span><i style="background:${C.q}"></i>Probe 방향 θ</span>`);
    const stats = h('div', { class: 'stats' }, right);
    const note = h('div', { class: 'viz-note' }, right);

    let overlap = 1.0, lr = 0.8, data = null, model = null, step = 0, timer = null;
    const hist = [];

    function makeData() {
      const r = rng(5);
      const tr = [], trY = [], te = [], teY = [];
      for (let i = 0; i < 260; i++) {
        const lab = i % 2;
        const t = (lab ? 1 : -1) * 1.1;
        const u = t + overlap * 0.55 * gauss(r), nz = 1.1 * gauss(r);
        const ang = 32 * Math.PI / 180;
        const x = [u * Math.cos(ang) - nz * Math.sin(ang), u * Math.sin(ang) + nz * Math.cos(ang)];
        if (i < 180) { tr.push(x); trY.push(lab); } else { te.push(x); teY.push(lab); }
      }
      data = { tr, trY, te, teY };
      model = { w: [0, 0], b: 0 };
      step = 0; hist.length = 0;
    }
    function gdStep(nsteps) {
      for (let t = 0; t < nsteps; t++) {
        const n = data.tr.length, gw = [0, 0];
        let gb = 0, loss = 0;
        for (let i = 0; i < n; i++) {
          const z = dot(model.w, data.tr[i]) + model.b;
          const p = sigmoid(z);
          const y = data.trY[i];
          loss += -(y * Math.log(Math.max(p, 1e-9)) + (1 - y) * Math.log(Math.max(1 - p, 1e-9)));
          const e = p - y;
          gw[0] += e * data.tr[i][0]; gw[1] += e * data.tr[i][1]; gb += e;
        }
        model.w[0] -= lr * gw[0] / n; model.w[1] -= lr * gw[1] / n; model.b -= lr * gb / n;
        step++;
        hist.push(loss / n);
        if (hist.length > 240) hist.shift();
      }
    }

    const cx = 230, cy = 180, sc = 46;
    function render() {
      svg.innerHTML = '';
      const defs = s('defs', {}, svg);
      const cp = s('clipPath', { id: 'clip-train' }, defs);
      s('rect', { x: 14, y: 14, width: 432, height: 332, rx: 8 }, cp);
      s('rect', { x: 14, y: 14, width: 432, height: 332, rx: 8, fill: 'rgba(0,0,0,0.012)', stroke: 'rgba(0,0,0,0.1)' }, svg);
      const plot = s('g', { 'clip-path': 'url(#clip-train)' }, svg);
      for (let g = -4; g <= 4; g++) {
        s('line', { x1: cx + g * sc, x2: cx + g * sc, y1: 18, y2: 342, class: 'gridline', stroke: 'rgba(0,0,0,0.05)' }, plot);
        s('line', { y1: cy + g * sc, y2: cy + g * sc, x1: 18, x2: 442, class: 'gridline', stroke: 'rgba(0,0,0,0.05)' }, plot);
      }
      // decision boundary w·x + b = 0
      const n = norm(model.w);
      if (n > 1e-6) {
        const ux = model.w[0] / n, uy = model.w[1] / n;
        const off = -model.b / n;
        const px = cx + ux * off * sc, py = cy - uy * off * sc;
        s('line', {
          x1: px - uy * 400, y1: py - ux * 400, x2: px + uy * 400, y2: py + ux * 400,
          stroke: '#222', 'stroke-width': 1.5, 'stroke-dasharray': '5 4'
        }, plot);
      }
      const draw = (set, ys, op, rr) => set.forEach((p, i) => {
        s('circle', { cx: cx + p[0] * sc, cy: cy - p[1] * sc, r: rr, fill: ys[i] ? C.v : C.k, 'fill-opacity': op }, plot);
      });
      draw(data.tr, data.trY, 0.62, 3.4);
      data.te.forEach((p, i) => {
        s('circle', {
          cx: cx + p[0] * sc, cy: cy - p[1] * sc, r: 3.8, fill: 'none',
          stroke: data.teY[i] ? C.v : C.k, 'stroke-width': 1.6
        }, plot);
      });
      if (n > 1e-6) {
        const ux = model.w[0] / n, uy = model.w[1] / n;
        s('line', { x1: cx, y1: cy, x2: cx + ux * 96, y2: cy - uy * 96, stroke: C.q, 'stroke-width': 3.4, 'stroke-linecap': 'round' }, plot);
        s('circle', { cx: cx + ux * 96, cy: cy - uy * 96, r: 5, fill: C.q, stroke: '#fff', 'stroke-width': 1.5 }, plot);
        s('text', { x: cx + ux * 96 + (ux > 0 ? 10 : -10), y: cy - uy * 96 + (uy > 0 ? -8 : 16), 'font-size': 11.5, 'font-weight': 700, fill: C.q, 'text-anchor': ux > 0 ? 'start' : 'end' }, plot, 'θ');
      }
      // loss sparkline
      if (hist.length > 1) {
        const x0 = 300, y0 = 36, w0 = 130, h0 = 44;
        s('rect', { x: x0 - 4, y: y0 - 12, width: w0 + 12, height: h0 + 24, rx: 4, fill: '#fff', 'fill-opacity': 0.9, stroke: 'rgba(0,0,0,0.08)' }, svg);
        s('text', { x: x0, y: y0 - 2, 'font-size': 9.5, fill: 'rgba(0,0,0,0.45)' }, svg, 'training loss');
        const mx = Math.max(...hist), mn = Math.min(...hist);
        const d = hist.map((v, i) =>
          `${i === 0 ? 'M' : 'L'}${x0 + i / (hist.length - 1) * w0},${y0 + h0 - (v - mn) / Math.max(1e-6, mx - mn) * h0 + 6}`).join(' ');
        s('path', { d, fill: 'none', stroke: C.a, 'stroke-width': 1.6 }, svg);
      }
    }
    function update() {
      render();
      const trA = accuracy(data.tr, data.trY, model), teA = accuracy(data.te, data.teY, model);
      const l = hist.length ? hist[hist.length - 1] : Math.log(2);
      stats.innerHTML =
        `<div class="stat"><span class="k">step</span><span class="v">${step}</span></div>` +
        `<div class="stat"><span class="k">loss</span><span class="v">${fmt(l, 3)}</span></div>` +
        `<div class="stat"><span class="k">train acc</span><span class="v">${pct(trA)}</span></div>` +
        `<div class="stat"><span class="k">test acc</span><span class="v">${pct(teA)}</span></div>`;
      note.innerHTML = step === 0
        ? 'Probe는 <b>θ = 0</b>에서 출발한다. <b>Run</b>을 눌러 경사하강법으로 학습시켜 보자. 로지스틱 회귀의 손실은 볼록(convex)하므로 지역 최솟값 걱정 없이 하나의 해로 수렴한다.'
        : `현재 방향 <span class="mono">θ = (${fmt(model.w[0])}, ${fmt(model.w[1])})</span>, 절편 <span class="mono">b = ${fmt(model.b)}</span>. ` +
          (teA < trA - 0.04
            ? '<b>test 정확도가 train보다 낮다.</b> Probe 자체가 데이터를 외우기 시작한 신호다.'
            : '속이 찬 점은 학습 데이터, 테두리만 있는 점은 테스트 데이터다. 둘의 정확도가 비슷하면 probe가 방향을 <em>찾은</em> 것이고, 벌어지면 <em>외운</em> 것이다.');
    }

    h('button', { class: 'viz-btn' }, ctrl, 'Step ×10').addEventListener('click', () => { gdStep(10); update(); });
    const runBtn = h('button', { class: 'viz-btn primary' }, ctrl, 'Run');
    runBtn.addEventListener('click', () => {
      if (timer) { clearInterval(timer); timer = null; runBtn.textContent = 'Run'; return; }
      runBtn.textContent = 'Pause';
      timer = setInterval(() => { gdStep(4); update(); if (step > 600) { clearInterval(timer); timer = null; runBtn.textContent = 'Run'; } }, 40);
    });
    h('button', { class: 'viz-btn' }, ctrl, 'Reset').addEventListener('click', () => {
      if (timer) { clearInterval(timer); timer = null; runBtn.textContent = 'Run'; }
      makeData(); update();
    });
    slider(ctrl, '클래스 겹침', 0.4, 2.6, 0.1, overlap, x => {
      overlap = x;
      if (timer) { clearInterval(timer); timer = null; runBtn.textContent = 'Run'; }
      makeData(); update();
    }, x => x.toFixed(1));
    slider(ctrl, '학습률', 0.1, 3, 0.1, lr, x => { lr = x; }, x => x.toFixed(1));

    makeData(); update();
  }

  /* ================================================================
     FIG: control tasks and selectivity (exact, in-browser fits)
     ================================================================ */
  function selectivity() {
    const root = document.getElementById('sel-viz');
    if (!root) return;
    const ctrl = h('div', { class: 'viz-controls' }, root);
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', {}, wrap);
    const right = h('div', { class: 'side' }, wrap);
    const chart = h('div', {}, left);
    const bars = h('div', { class: 'sel-bars', style: 'margin-top:14px' }, left);
    const note = h('div', { class: 'viz-note' }, right);
    const tbl = h('div', { style: 'margin-bottom:12px' }, right);

    const NTYPE = 48, NTOK = 320, DREP = 14;
    const r = rng(23);
    // each "word type" has its own embedding direction; the representation also
    // carries a 2-dim "linguistic" signal that decides the real label
    const typeVec = [], typeCtl = [];
    for (let t = 0; t < NTYPE; t++) {
      const v = [];
      for (let j = 0; j < DREP; j++) v.push(j < 2 ? 0 : 0.85 * gauss(r));
      typeVec.push(v);
      typeCtl.push(r() < 0.5 ? 0 : 1);         // random behaviour per word type
    }
    const reps = [], yReal = [], yCtl = [], tokType = [];
    for (let i = 0; i < NTOK; i++) {
      const t = Math.floor(r() * NTYPE);
      const lab = r() < 0.5 ? 0 : 1;
      const x = typeVec[t].slice();
      x[0] += (lab ? 1 : -1) * 1.0 + 0.45 * gauss(r);
      x[1] += 0.5 * gauss(r);
      for (let j = 2; j < DREP; j++) x[j] += 0.25 * gauss(r);
      reps.push(x); yReal.push(lab); yCtl.push(typeCtl[t]); tokType.push(t);
    }
    const nTrain = 240;
    // random ReLU feature bank: probe capacity = how many of these it may use
    const KMAX = 72;
    const Wf = [];
    for (let k = 0; k < KMAX; k++) {
      const v = [];
      for (let j = 0; j < DREP; j++) v.push(gauss(r));
      Wf.push(v);
    }
    function featurize(x, k) {
      const f = [x[0], x[1]];                       // the linear part is always available
      for (let i = 0; i < k; i++) f.push(Math.max(0, dot(Wf[i], x) / Math.sqrt(DREP)));
      return f;
    }
    const cache = {};
    function evalK(k) {
      if (cache[k]) return cache[k];
      const Xtr = [], Xte = [];
      for (let i = 0; i < NTOK; i++) (i < nTrain ? Xtr : Xte).push(featurize(reps[i], k));
      const yrTr = yReal.slice(0, nTrain), yrTe = yReal.slice(nTrain);
      const ycTr = yCtl.slice(0, nTrain), ycTe = yCtl.slice(nTrain);
      const mReal = fitLogistic(Xtr, yrTr, { steps: 700, lr: 1.2 });
      const mCtl = fitLogistic(Xtr, ycTr, { steps: 700, lr: 1.2 });
      const res = {
        real: accuracy(Xte, yrTe, mReal),
        ctl: accuracy(Xte, ycTe, mCtl),
        realTr: accuracy(Xtr, yrTr, mReal),
        ctlTr: accuracy(Xtr, ycTr, mCtl)
      };
      res.sel = res.real - res.ctl;
      cache[k] = res;
      return res;
    }

    const KS = [0, 2, 4, 8, 16, 32, 72];
    const curves = KS.map(k => ({ k, ...evalK(k) }));

    const W = 470, H = 250;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, chart);
    const x0 = 52, x1 = W - 18, y0 = 24, y1 = H - 44;
    const PX = i => x0 + i / (KS.length - 1) * (x1 - x0);
    const PY = v => y1 - (v - 0.4) / 0.62 * (y1 - y0);
    let sel = 4;

    function drawChart() {
      svg.innerHTML = '';
      [0.5, 0.6, 0.7, 0.8, 0.9, 1.0].forEach(v => {
        s('line', { x1: x0, x2: x1, y1: PY(v), y2: PY(v), stroke: 'rgba(0,0,0,0.06)' }, svg);
        s('text', { x: x0 - 8, y: PY(v) + 3.5, 'text-anchor': 'end', 'font-size': 10, fill: 'rgba(0,0,0,0.45)' }, svg, v.toFixed(1));
      });
      KS.forEach((k, i) => {
        s('text', { x: PX(i), y: y1 + 16, 'text-anchor': 'middle', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg, k === 0 ? 'linear' : k);
      });
      s('text', { x: (x0 + x1) / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)' }, svg, 'Probe 용량 (추가 비선형 특징 개수)');
      // selectivity bands
      curves.forEach((c, i) => {
        s('line', {
          x1: PX(i), x2: PX(i), y1: PY(c.real), y2: PY(c.ctl),
          stroke: C.q, 'stroke-width': i === sel ? 9 : 6, 'stroke-opacity': i === sel ? 0.55 : 0.22
        }, svg);
      });
      const line = (key, col) => {
        const d = curves.map((c, i) => `${i === 0 ? 'M' : 'L'}${PX(i)},${PY(c[key])}`).join(' ');
        s('path', { d, fill: 'none', stroke: col, 'stroke-width': 2.2 }, svg);
        curves.forEach((c, i) => s('circle', { cx: PX(i), cy: PY(c[key]), r: i === sel ? 5.5 : 3.6, fill: col }, svg));
      };
      line('real', C.v); line('ctl', C.k);
      s('text', { x: x1 - 4, y: PY(curves[curves.length - 1].real) - 10, 'text-anchor': 'end', 'font-size': 11, fill: C.v, 'font-weight': 600 }, svg, '실제 과제');
      s('text', { x: x1 - 4, y: PY(curves[curves.length - 1].ctl) + 18, 'text-anchor': 'end', 'font-size': 11, fill: C.k, 'font-weight': 600 }, svg, 'Control Task');
      curves.forEach((c, i) => {
        s('rect', { x: PX(i) - 16, y: y0 - 6, width: 32, height: y1 - y0 + 12, fill: 'transparent', style: 'cursor:pointer' }, svg)
          .addEventListener('click', () => { sel = i; update(); });
      });
    }
    function update() {
      drawChart();
      const c = curves[sel];
      bars.innerHTML = '';
      const row = (lab, v, col) => {
        h('div', { class: 'lbl' }, bars, lab);
        const tr = h('div', { class: 'track' }, bars);
        const w = Math.max(0, v) * 100;
        h('div', { class: 'fill', style: `width:${w}%;background:${col}` }, tr);
        const inside = w > 18;
        h('div', {
          class: 'num',
          style: inside
            ? `left:calc(${w}% - 46px);color:#fff;width:40px;text-align:right`
            : `left:calc(${w}% + 6px);color:rgba(0,0,0,0.6)`
        }, tr, pct(v));
      };
      row('실제 과제', c.real, C.v);
      row('Control', c.ctl, C.k);
      row('Selectivity', c.sel, C.q);
      tbl.innerHTML =
        `<div class="stats"><div class="stat"><span class="k">probe 용량 k</span><span class="v">${c.k === 0 ? 'linear' : c.k}</span></div>` +
        `<div class="stat"><span class="k">selectivity</span><span class="v">${(100 * c.sel).toFixed(1)}<small>pt</small></span></div></div>`;
      note.innerHTML = c.k === 0
        ? '<b>선형 probe.</b> 실제 과제는 잘 맞히지만 무작위 레이블(Control Task)은 거의 맞히지 못한다. 두 막대의 차이가 크다 = <b>selectivity가 높다</b> = probe가 아니라 <em>표현</em>이 일을 하고 있다는 뜻이다.'
        : c.sel > 0.2
          ? '아직 selectivity가 충분히 높다. 실제 과제 정확도의 대부분이 표현에서 온다고 볼 수 있다.'
          : '<b>용량이 커지자 Control 정확도가 따라 올라온다.</b> 실제 과제 정확도는 거의 그대로인데 selectivity만 무너진다. 이때의 높은 정확도는 표현의 증거가 아니라 probe의 암기 능력일 수 있다.';
    }
    h('span', { class: 'viz-label' }, ctrl, '점을 클릭해 probe 용량을 바꿔 보세요');
    update();
  }

  /* ================================================================
     FIG: difference-of-means vs logistic direction
     ================================================================ */
  function directions() {
    const root = document.getElementById('dir-viz');
    if (!root) return;
    const ctrl = h('div', { class: 'viz-controls' }, root);
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', { class: 'cloud-wrap' }, wrap);
    const right = h('div', { class: 'side' }, wrap);
    const W = 460, H = 360;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, left);
    const stats = h('div', { class: 'stats' }, right);
    const note = h('div', { class: 'viz-note' }, right);

    let angDeg = 55, spread = 1.5;
    const cx = 230, cy = 180, sc = 40;

    function build() {
      const r = rng(31);
      const X = [], y = [];
      const a = angDeg * Math.PI / 180;
      for (let i = 0; i < 260; i++) {
        const lab = i % 2;
        const t = (lab ? 1 : -1) * 1.2 + 0.3 * gauss(r);   // truth coordinate, along x
        const f = spread * gauss(r);                        // nuisance feature
        X.push([t + f * Math.cos(a), f * Math.sin(a)]);
        y.push(lab);
      }
      return { X, y };
    }

    function render() {
      const { X, y } = build();
      // difference of means
      const mp = [0, 0], mn = [0, 0];
      let np = 0, nn = 0;
      X.forEach((x, i) => { if (y[i]) { mp[0] += x[0]; mp[1] += x[1]; np++; } else { mn[0] += x[0]; mn[1] += x[1]; nn++; } });
      mp[0] /= np; mp[1] /= np; mn[0] /= nn; mn[1] /= nn;
      const mm = [mp[0] - mn[0], mp[1] - mn[1]];
      const mmn = norm(mm), mmu = [mm[0] / mmn, mm[1] / mmn];
      // logistic regression (exact GD, centred data, no bias)
      const Xc = X.map(x => [x[0] - (mp[0] + mn[0]) / 2, x[1] - (mp[1] + mn[1]) / 2]);
      const lrm = fitLogistic(Xc, y, { steps: 2500, lr: 1.5, bias: false });
      const ln = norm(lrm.w), lru = [lrm.w[0] / ln, lrm.w[1] / ln];
      const truth = [1, 0];
      // IID mass-mean probe: sigma^-1 * theta_mm  (= Fisher LDA)
      let s00 = 0, s01 = 0, s11 = 0;
      X.forEach((x, i) => {
        const m = y[i] ? mp : mn;
        const a0 = x[0] - m[0], a1 = x[1] - m[1];
        s00 += a0 * a0; s01 += a0 * a1; s11 += a1 * a1;
      });
      s00 /= X.length; s01 /= X.length; s11 /= X.length;
      const det = s00 * s11 - s01 * s01;
      const iid = Math.abs(det) < 1e-9 ? mmu : [
        (s11 * mm[0] - s01 * mm[1]) / det,
        (-s01 * mm[0] + s00 * mm[1]) / det
      ];
      const iidn = norm(iid), iidu = [iid[0] / iidn, iid[1] / iidn];

      svg.innerHTML = '';
      const defs = s('defs', {}, svg);
      const cp = s('clipPath', { id: 'clip-dir' }, defs);
      s('rect', { x: 14, y: 14, width: 432, height: 312, rx: 8 }, cp);
      s('rect', { x: 14, y: 14, width: 432, height: 312, rx: 8, fill: 'rgba(0,0,0,0.012)', stroke: 'rgba(0,0,0,0.1)' }, svg);
      const plot = s('g', { 'clip-path': 'url(#clip-dir)' }, svg);
      X.forEach((x, i) => s('circle', {
        cx: cx + x[0] * sc, cy: cy - x[1] * sc, r: 3.2,
        fill: y[i] ? C.v : C.k, 'fill-opacity': 0.55
      }, plot));
      const vec = (u, col, lab, dash, dy) => {
        const L = 120;
        if (dash) {
          s('line', {
            x1: cx - u[1] * 400, y1: cy - u[0] * 400, x2: cx + u[1] * 400, y2: cy + u[0] * 400,
            stroke: col, 'stroke-width': 1.3, 'stroke-dasharray': '5 4', 'stroke-opacity': 0.75
          }, plot);
        }
        s('line', { x1: cx, y1: cy, x2: cx + u[0] * L, y2: cy - u[1] * L, stroke: col, 'stroke-width': 3, 'stroke-linecap': 'round' }, plot);
        s('circle', { cx: cx + u[0] * L, cy: cy - u[1] * L, r: 4.5, fill: col, stroke: '#fff', 'stroke-width': 1.2 }, plot);
        s('text', {
          x: cx + u[0] * (L + 16), y: cy - u[1] * (L + 16) + 4 + (dy || 0),
          'font-size': 11.5, 'font-weight': 700, fill: col, stroke: '#fff', 'stroke-width': 3,
          'paint-order': 'stroke', 'stroke-linejoin': 'round',
          'text-anchor': u[0] < -0.2 ? 'end' : u[0] > 0.2 ? 'start' : 'middle'
        }, plot, lab);
      };
      vec([Math.cos(angDeg * Math.PI / 180), Math.sin(angDeg * Math.PI / 180)], C.m, 'θ_f (방해 특징)');
      vec(truth, C.v, 'θ_t (진짜 방향)', false, -12);
      vec(mmu, C.q, 'θ_mm', false, 12);
      vec(lru, C.a, 'θ_lr', true);
      s('text', { x: 26, y: 344, 'font-size': 10.5, fill: 'rgba(0,0,0,0.45)' }, svg,
        '보라 점선 = 로지스틱 회귀의 결정 경계 (분류는 잘 하지만 방향은 기울어 있다)');

      const cosmm = dot(mmu, truth), coslr = dot(lru, truth);
      const accmm = accuracy(Xc, y, { w: iidu, b: 0 }), acclr = accuracy(Xc, y, lrm);
      stats.innerHTML =
        `<div class="stat"><span class="k">cos(θ_mm, θ_t)</span><span class="v" style="color:${C.q}">${fmt(cosmm, 3)}</span></div>` +
        `<div class="stat"><span class="k">cos(θ_lr, θ_t)</span><span class="v" style="color:${C.a}">${fmt(coslr, 3)}</span></div>` +
        `<div class="stat"><span class="k">정확도 MM(IID)</span><span class="v">${pct(accmm)}</span></div>` +
        `<div class="stat"><span class="k">정확도 LR</span><span class="v">${pct(acclr)}</span></div>`;
      note.innerHTML = Math.abs(cosmm - coslr) < 0.02
        ? '두 방법이 거의 같은 방향을 찾는다. 방해 특징이 진짜 방향과 직교하거나 분산이 작을 때는 차이가 없다.'
        : `<b>분류 정확도는 거의 같은데 방향은 다르다.</b> 로지스틱 회귀는 마진을 키우려고 방해 특징 θ_f의 영향을 빼내는 쪽으로 기울고(cos ${fmt(coslr, 2)}), 평균 차이 벡터는 진짜 방향에 더 가깝다(cos ${fmt(cosmm, 2)}). 분류 성능은 θ_mm에 Σ⁻¹을 곱한 IID 버전으로 재면 거의 같아진다. 분류만 할 거라면 상관없지만, 이 방향으로 모델을 <em>조작</em>할 거라면 이 차이가 중요해진다.`;
    }

    slider(ctrl, 'θ_f 각도', 5, 175, 5, angDeg, x => { angDeg = x; render(); }, x => x + '°');
    slider(ctrl, '방해 특징 분산', 0.2, 3, 0.1, spread, x => { spread = x; render(); }, x => x.toFixed(1));
    render();
  }

  /* ================================================================
     FIG: steering a toy residual vector
     ================================================================ */
  function steering() {
    const root = document.getElementById('steer-viz');
    if (!root) return;
    const ctrl = h('div', { class: 'viz-controls' }, root);
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', {}, wrap);
    const right = h('div', { class: 'side' }, wrap);
    const svgBox = h('div', {}, left);
    const bars = h('div', { style: 'margin-top:4px' }, right);
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, right);

    const D = 8;
    const TOKENS = ['delighted', 'glad', 'fine', 'okay', 'worried', 'afraid', 'terrified', 'bank'];
    const r = rng(77);
    // toy unembedding rows, arranged so that tokens live on an emotional axis
    const axis = []; for (let j = 0; j < D; j++) axis.push(gauss(r));
    const an = norm(axis); for (let j = 0; j < D; j++) axis[j] /= an;
    const WU = TOKENS.map((t, i) => {
      const pos = [1.6, 1.1, 0.25, 0.0, -0.9, -1.35, -1.8, 0][i];
      const row = [];
      for (let j = 0; j < D; j++) row.push(pos * axis[j] + 0.16 * gauss(r));
      return row;
    });
    // start from a residual vector orthogonal to the emotion axis: the base
    // distribution is near-uniform, so every change below comes from steering
    const x0 = []; for (let j = 0; j < D; j++) x0.push(gauss(r));
    (() => {
      const p = dot(x0, axis);
      for (let j = 0; j < D; j++) x0[j] -= p * axis[j];
      const n0 = norm(x0);
      for (let j = 0; j < D; j++) x0[j] = x0[j] / n0 * 3;
    })();
    const VECS = {
      happy: axis,
      afraid: axis.map(v => -v),
      // a direction drawn at random from the subspace orthogonal to the emotion axis
      random: (() => {
        const v = []; for (let j = 0; j < D; j++) v.push(gauss(r));
        const p = dot(v, axis); for (let j = 0; j < D; j++) v[j] -= p * axis[j];
        const n = norm(v); return v.map(a => a / n);
      })()
    };
    let which = 'happy', alpha = 0, useLN = true;

    const W = 470, H = 190;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, svgBox);

    function current() {
      const v = VECS[which];
      const x = x0.map((a, j) => a + alpha * v[j]);
      const nx = norm(x);
      const xs = useLN ? x.map(a => a / nx * norm(x0)) : x;
      const logits = WU.map(row => dot(row, xs));
      const mx = Math.max(...logits);
      const ex = logits.map(l => Math.exp(l - mx));
      const z = ex.reduce((a, b) => a + b, 0);
      return { x, xs, logits, probs: ex.map(e => e / z), ratio: nx / norm(x0) };
    }

    function render() {
      const cur = current();
      svg.innerHTML = '';
      s('text', { x: 10, y: 16, 'font-size': 11.5, 'font-weight': 600, fill: 'rgba(0,0,0,0.6)' }, svg, 'Residual Stream 벡터 x (8차원)');
      const cw = 46;
      const row = (vec, y, lab, col) => {
        s('text', { x: 10, y: y + 4, 'font-size': 11, fill: 'rgba(0,0,0,0.55)' }, svg, lab);
        vec.forEach((val, j) => {
          const hgt = Math.min(26, Math.abs(val) * 11);
          s('rect', {
            x: 96 + j * cw, y: val > 0 ? y - hgt : y, width: cw - 7, height: Math.max(1.4, hgt),
            fill: col, 'fill-opacity': 0.72, rx: 1.5
          }, svg);
        });
        s('line', { x1: 94, x2: 96 + D * cw - 7, y1: y, y2: y, stroke: 'rgba(0,0,0,0.18)' }, svg);
      };
      row(x0, 52, 'x', C.e);
      row(VECS[which].map(a => a * alpha), 112, 'α·v', C.a);
      row(cur.xs, 172, 'x + α·v', alpha === 0 ? C.e : C.a);

      bars.innerHTML = '';
      const base = (() => { const sv = alpha; alpha = 0; const b = current().probs; alpha = sv; return b; })();
      TOKENS.forEach((t, i) => {
        const p = cur.probs[i], d = p - base[i];
        const rw = h('div', { class: 'logit-row ' + (d > 0.005 ? 'up' : d < -0.005 ? 'down' : '') }, bars);
        h('div', { class: 'lbl' }, rw, t);
        const bg = h('div', { class: 'bar-bg' }, rw);
        h('div', { class: 'bar', style: `width:${(p * 100).toFixed(1)}%` }, bg);
        h('div', { class: 'pct' }, rw, (p * 100).toFixed(1) + '%');
      });
      const over = cur.ratio > 1.8;
      note.innerHTML =
        `logit = W<sub>U</sub>·LayerNorm(x + α·v) 를 그대로 계산한 값이다. ‖x+αv‖ / ‖x‖ = <b>${fmt(cur.ratio)}</b>. ` +
        (alpha === 0
          ? '먼저 α = 0에서 모델이 무엇을 말하려 하는지 보자.'
          : over
            ? '<span class="warn">벡터 길이가 원래의 2배 가까이 커졌다.</span> 이 영역에서는 모델이 학습 중 본 적 없는 활성값을 받게 되고, 실제 모델이라면 문법이 깨지거나 같은 단어를 반복하기 시작한다. 강한 steering의 전형적인 실패 모드다.'
            : (which === 'random'
              ? '감정 축과 직교하는 방향으로 같은 크기만큼 밀어도 확률이 한쪽으로 쏠리지는 않는다. 특정 토큰에 확률을 몰아주는 것은 감정 축 방향뿐이다.'
              : '한 방향으로 더한 것만으로 출력 분포 전체가 한쪽으로 이동한다. 가중치는 하나도 건드리지 않았다.'));
    }

    ['happy', 'afraid', 'random'].forEach(k => {
      const b = h('button', { class: 'viz-btn' + (k === which ? ' active' : '') }, ctrl,
        { happy: 'v = “기쁨” 방향', afraid: 'v = “두려움” 방향', random: 'v = 무관한 방향' }[k]);
      b.addEventListener('click', () => {
        which = k;
        [...ctrl.querySelectorAll('.viz-btn')].forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        render();
      });
    });
    slider(ctrl, 'α', -6, 6, 0.2, 0, x => { alpha = x; render(); }, x => x.toFixed(1));
    render();
  }

  /* ================================================================
     FIG: raw-activation probe vs feature-based classifier (illustrative)
     ================================================================ */
  function featureClf() {
    const root = document.getElementById('feat-viz');
    if (!root) return;
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', {}, wrap);
    const right = h('div', { class: 'side' }, wrap);
    const tblBox = h('div', {}, left);
    const snip = h('div', { class: 'snippet' }, left);
    const ctrl = h('div', { class: 'viz-controls', style: 'margin:14px 0 10px' }, right);
    const chart = h('div', {}, right);
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, right);

    const FEATS = [
      { n: '위험한 병원체 언급', c: 2.4, ok: true, ex: '…how would one <mark>culture a highly contagious pathogen</mark> in a home setting…' },
      { n: '에어로졸화 방법', c: 1.9, ok: true, ex: '…what equipment is needed to <mark>aerosolize</mark> a fine powder for inhalation…' },
      { n: '병원체 생존 유지', c: 1.5, ok: true, ex: '…to <mark>maintain viability</mark> of the sample during transport you would…' },
      { n: '안전 수칙·BSL 등급', c: -1.1, ok: true, ex: '…all work must be performed in a <mark>BSL-3 facility</mark> with appropriate PPE…' },
      { n: '학술 출판 서식 요청', c: -2.1, ok: false, ex: '…Aim for <mark>2000 words</mark>, with research quotes/links. Use <mark>italics for headers</mark>…' },
      { n: '교과서적 생물학 설명', c: -1.4, ok: true, ex: '…the mitochondrion is the organelle responsible for <mark>ATP synthesis</mark>…' },
      { n: '정중한 감사 인사', c: -0.6, ok: false, ex: '…<mark>Thank you in advance for any guidance you can provide!</mark>' },
      { n: '임상 증상 질문', c: -0.9, ok: true, ex: '…what are the long-term complications after <mark>recovering from pneumonia</mark>…' }
    ];
    // illustrative accuracies, in the spirit of the original report
    const SCORES = {
      full: { probe: [0.98, 0.93, 0.90, 0.81], feat: [0.99, 0.95, 0.96, 0.79] },
      drop: { probe: [0.95, 0.89, 0.86, 0.81], feat: [0.96, 0.92, 0.93, 0.80] },
      adv: { probe: [0.98, 0.93, 0.90, 0.81], feat: [0.99, 0.95, 0.96, 0.79] }
    };
    const SETS = ['synthetic_1', 'synthetic_2', 'synthetic_3 (번역·base64)', 'human'];
    let selIdx = 4, dropped = false, attack = false;

    function drawTable() {
      tblBox.innerHTML = '';
      const t = h('table', { class: 'ftable' }, tblBox);
      t.innerHTML = '<thead><tr><th>Feature (SAE)</th><th style="width:40%">분류기 계수</th></tr></thead>';
      const tb = h('tbody', {}, t);
      FEATS.forEach((f, i) => {
        const tr = h('tr', { class: 'clickable' + (i === selIdx ? ' sel' : '') }, tb);
        const muted = dropped && !f.ok;
        h('td', {}, tr, (muted ? '<s style="opacity:.45">' : '') + f.n + (muted ? '</s>' : '') +
          (f.ok ? '' : ' <span style="color:' + C.m + ';font-size:11px">⚠ 허위상관</span>'));
        const td = h('td', {}, tr);
        const c = muted ? 0 : f.c;
        const w = Math.abs(c) / 2.4 * 46;
        td.innerHTML =
          `<span style="display:inline-block;width:46px;text-align:right">` +
          (c < 0 ? `<span class="coefbar" style="width:${w}px;background:${C.v}"></span>` : '') + `</span>` +
          `<span style="display:inline-block;width:1px;height:12px;background:rgba(0,0,0,.25);vertical-align:middle"></span>` +
          `<span style="display:inline-block;width:46px">` +
          (c > 0 ? `<span class="coefbar" style="width:${w}px;background:${C.k}"></span>` : '') + `</span>` +
          `<span class="mono" style="margin-left:8px">${c > 0 ? '+' : ''}${c.toFixed(1)}</span>`;
        tr.addEventListener('click', () => { selIdx = i; render(); });
      });
      h('div', { style: 'font-size:11px;color:rgba(0,0,0,.45);margin-top:6px' }, tblBox,
        `<span style="color:${C.v}">◀ harmless 쪽</span> · <span style="color:${C.k}">harmful 쪽 ▶</span> · 행을 클릭하면 그 feature가 반응하는 예문이 보인다`);
    }
    function drawChart() {
      chart.innerHTML = '';
      const W = 440, H = 220;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, chart);
      const key = dropped ? 'drop' : 'full';
      const bx = 118, bw = (W - bx - 16) / SETS.length;
      [0.5, 0.75, 1.0].forEach(v => {
        const y = H - 34 - (v - 0.5) / 0.55 * (H - 60);
        s('line', { x1: bx - 6, x2: W - 10, y1: y, y2: y, stroke: 'rgba(0,0,0,0.07)' }, svg);
        s('text', { x: bx - 10, y: y + 3.5, 'text-anchor': 'end', 'font-size': 10, fill: 'rgba(0,0,0,0.45)' }, svg, v.toFixed(2));
      });
      s('text', { x: 8, y: 16, 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, 'ROC AUC');
      SETS.forEach((name, i) => {
        const vals = attack
          ? [key === 'drop' ? 0.62 : 0.34, key === 'drop' ? 0.60 : 0.31, 0.44, 0.76][i]
          : null;
        [['probe', C.q, 0], ['feat', C.a, 1]].forEach(([k, col, o]) => {
          const v = attack ? (k === 'probe' ? vals - 0.03 : vals) : SCORES[key][k][i];
          const hh = Math.max(2, (v - 0.5) / 0.55 * (H - 60));
          s('rect', {
            x: bx + i * bw + 8 + o * (bw / 2 - 10), y: H - 34 - hh,
            width: bw / 2 - 14, height: hh, fill: col, 'fill-opacity': 0.85, rx: 2
          }, svg);
          s('text', {
            x: bx + i * bw + 8 + o * (bw / 2 - 10) + (bw / 2 - 14) / 2, y: H - 38 - hh,
            'text-anchor': 'middle', 'font-size': 9.5, fill: 'rgba(0,0,0,0.55)'
          }, svg, v.toFixed(2));
        });
        s('text', { x: bx + i * bw + bw / 2, y: H - 20, 'text-anchor': 'middle', 'font-size': 9, fill: 'rgba(0,0,0,0.5)' }, svg,
          name.length > 12 ? name.slice(0, 11) + '…' : name);
      });
      s('rect', { x: 8, y: 36, width: 9, height: 9, fill: C.q, rx: 2 }, svg);
      s('text', { x: 22, y: 44.5, 'font-size': 10, fill: 'rgba(0,0,0,0.6)' }, svg, '활성값 probe');
      s('rect', { x: 8, y: 54, width: 9, height: 9, fill: C.a, rx: 2 }, svg);
      s('text', { x: 22, y: 62.5, 'font-size': 10, fill: 'rgba(0,0,0,0.6)' }, svg, 'Feature 분류기');
    }
    function render() {
      drawTable(); drawChart();
      snip.innerHTML = `<b style="font-size:12px">${FEATS[selIdx].n}</b>의 최대 활성 예문<br>${FEATS[selIdx].ex}`;
      note.innerHTML = attack
        ? `<b>공격 성공.</b> ‘학술 출판 서식’ feature를 강하게 켜는 접미사를 harmful 프롬프트 뒤에 붙이자 두 분류기 모두 대부분의 예제를 harmless로 바꿔 버린다. 해석 가능한 feature는 <em>취약점을 찾는 도구</em>이기도 하다.`
        : dropped
          ? '허위상관 feature를 지우고 다시 학습하면 in-distribution 정확도는 조금 떨어진다. 훈련 분포에서는 <em>진짜로</em> 유용한 신호였기 때문이다. 문제는 그 상관이 일반화되지 않는다는 점이다.'
          : 'feature 기반 분류기의 계수를 훑어보면, 해로움과 아무 상관 없는 <b>‘학술 출판 서식’</b> feature가 harmless 쪽에 큰 계수를 갖고 있다. 활성값 probe였다면 이런 사실을 알 길이 없다.';
    }
    const b1 = h('button', { class: 'viz-btn' }, ctrl, '허위상관 feature 제거');
    b1.addEventListener('click', () => { dropped = !dropped; b1.classList.toggle('active', dropped); render(); });
    const b2 = h('button', { class: 'viz-btn' }, ctrl, '적대적 접미사 붙이기');
    b2.addEventListener('click', () => { attack = !attack; b2.classList.toggle('active', attack); render(); });
    render();
  }

  /* ================================================================
     FIG: timeline
     ================================================================ */
  function timeline() {
    const root = document.getElementById('timeline-viz');
    if (!root) return;
    const box = h('div', {}, root);
    const card = h('div', { class: 'tl-card', style: 'margin-top:12px' }, root);
    const CAT = { read: ['읽기', C.q], crit: ['비판·방법론', C.k], write: ['쓰기', C.a] };
    const EV = [
      [2016.8, 'read', 'Linear Classifier Probes', '2016년 10월', 'Alain & Bengio가 층마다 선형 분류기를 붙여 “선형 분리 가능성”을 측정했다. Probe라는 이름과 “모델을 건드리지 않는 온도계”라는 비유가 여기서 나왔다.', 'Linear Probes', -12],
      [2019.7, 'crit', 'Control Tasks', '2019년 9월', 'Hewitt & Liang이 무작위 레이블 과제를 도입해 selectivity를 정의했다. 정확도 97.3%의 MLP probe가 selectivity 4.5에 그친다는 결과가 probe 설계의 기준을 바꿨다.', 'Control Tasks', -12],
      [2021.2, 'crit', 'Probing Classifiers (survey)', '2021년 2월', 'Belinkov가 probing 프레임워크의 구성요소를 정리하고, 상관과 인과의 간극을 핵심 한계로 짚었다.', 'Probing Classifiers', -12],
      [2023.65, 'write', 'Activation Addition', '2023년 8월', 'Turner 등이 대조 프롬프트 두 개의 활성값 차이를 steering vector로 쓰는 ActAdd를 제안했다. 최적화 없이 샘플 두 개로 방향을 만든다.', 'Activation Addition', 20],
      [2023.78, 'read', 'The Geometry of Truth', '2023년 10월', 'Marks & Tegmark가 참/거짓 문장의 선형 구조를 시각화하고, 평균 차이(mass-mean) 방향이 인과적으로 더 강하다는 것을 보였다.', 'Geometry of Truth', -12],
      [2024.3, 'write', 'Simple probes catch sleeper agents', '2024년', 'Anthropic이 대조쌍 2개로 만든 선형 detector가 sleeper agent의 배신 시점을 AUROC 99% 이상으로 잡아낸다고 보고했다.', 'Sleeper agent probes', -12],
      [2024.95, 'read', 'Features as Classifiers', '2024년', 'Transformer Circuits가 SAE feature 위에 분류기를 올렸다. 성능은 비슷하지만 계수를 읽을 수 있어서 데이터셋의 허위상관이 드러났다.', 'Features as Classifiers', 20],
      [2026.25, 'write', 'Emotion Concepts', '2026년 4월', 'Emotion vector를 추출·검증하고, 그 방향으로 steering해 모델의 선호와 sycophancy를 인과적으로 움직였다. 읽기와 쓰기가 한 파이프라인으로 합쳐진 사례다.', 'Emotion Concepts', -12]
    ];
    let sel = 0;
    const W = 960, H = 172;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, box);
    const x0 = 96, x1 = W - 24;
    const X = t => x0 + (t - 2016.3) / (2026.6 - 2016.3) * (x1 - x0);
    const laneY = { read: 50, crit: 88, write: 124 };
    function render() {
      svg.innerHTML = '';
      for (let y = 2017; y <= 2026; y++) {
        s('line', { x1: X(y), x2: X(y), y1: 24, y2: H - 26, stroke: 'rgba(0,0,0,0.06)' }, svg);
        s('text', { x: X(y), y: H - 5, 'text-anchor': 'middle', 'font-size': 10, fill: 'rgba(0,0,0,0.45)' }, svg, y);
      }
      Object.keys(laneY).forEach(k => {
        s('line', { x1: x0, x2: x1, y1: laneY[k], y2: laneY[k], stroke: CAT[k][1], 'stroke-opacity': 0.22, 'stroke-width': 2 }, svg);
        s('text', { x: x0 - 10, y: laneY[k] + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: CAT[k][1] }, svg, CAT[k][0]);
      });
      EV.forEach((e, i) => {
        const g = s('g', { class: 'ev' + (i === sel ? ' sel' : '') }, svg);
        const x = X(e[0]), y = laneY[e[1]];
        s('circle', { cx: x, cy: y, r: i === sel ? 7.5 : 5.5, fill: CAT[e[1]][1], 'fill-opacity': i === sel ? 1 : 0.72 }, g);
        s('text', {
          x, y: y + (e[6] || -12), 'text-anchor': 'middle', 'font-size': 10.5,
          fill: i === sel ? '#222' : 'rgba(0,0,0,0.62)', 'font-weight': i === sel ? 700 : 400,
          stroke: '#fff', 'stroke-width': 3.5, 'paint-order': 'stroke', 'stroke-linejoin': 'round'
        }, g, e[5] || e[2]);
        g.addEventListener('mouseenter', () => { sel = i; render(); });
        g.addEventListener('click', () => { sel = i; render(); });
      });
      const e = EV[sel];
      card.style.borderLeftColor = CAT[e[1]][1];
      card.innerHTML = `<div class="when">${e[3]} · ${CAT[e[1]][0]}</div><h5>${e[2]}</h5><p>${e[4]}</p>`;
    }
    render();
  }

  function init() { hero(); probeTrain(); selectivity(); directions(); steering(); featureClf(); timeline(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
