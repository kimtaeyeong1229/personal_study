/* Interactive figures for "Superposition에서 Sparse Autoencoder까지".
   hero / toy / sae: exact computations in the browser (toy models trained with Adam here and now).
   viewer / steer: illustrative values (marked as such in the captions). */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    q: '#4a7fe0', ql: '#dce7fb', k: '#e0605a', kl: '#fadcda', v: '#3c9a5f', vl: '#d5eedd',
    a: '#7d5bd0', al: '#ebe4fa', e: '#8d96a3', el: '#e9ecf0', m: '#c98a3c', ml: '#f6e7d3'
  };
  const FCOL = [C.q, C.k, C.v, C.m, C.a, '#2a9d9d', '#d0559b', '#6b7a8f'];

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
  function rng(seed) { let x = seed % 2147483647; if (x <= 0) x += 2147483646; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
  function gauss(r) { const u = r() || 1e-9, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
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
  function slider(parent, label, min, max, step, val, show, onInput) {
    const w = h('label', { class: 'viz-slider' }, parent);
    h('span', { class: 'viz-label' }, w, label);
    const inp = h('input', { type: 'range', min, max, step, value: val }, w);
    const out = h('span', { class: 'val' }, w, show(+val));
    inp.addEventListener('input', () => { out.textContent = show(+inp.value); onInput(+inp.value); });
    return { inp, out, set(v) { inp.value = v; out.textContent = show(+v); } };
  }
  function arrow(g, x1, y1, x2, y2, color, width, op) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    const line = s('line', { x1, y1, x2, y2, stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-opacity': op == null ? 1 : op }, g);
    if (L > 6) {
      const ux = dx / L, uy = dy / L, hl = Math.min(9, L * 0.4), hw = hl * 0.55;
      const bx = x2 - ux * hl, by = y2 - uy * hl;
      s('path', { d: `M${x2},${y2} L${bx - uy * hw},${by + ux * hw} L${bx + uy * hw},${by - ux * hw} Z`, fill: color, 'fill-opacity': op == null ? 1 : op }, g);
    }
    return line;
  }
  // Adam helper over flat Float64Arrays
  function adam(size) { return { m: new Float64Array(size), v: new Float64Array(size), t: 0 }; }
  function adamStep(p, g, st, lr, c1, c2) {
    for (let i = 0; i < p.length; i++) {
      st.m[i] = 0.9 * st.m[i] + 0.1 * g[i];
      st.v[i] = 0.999 * st.v[i] + 0.001 * g[i] * g[i];
      p[i] -= lr * (st.m[i] / c1) / (Math.sqrt(st.v[i] / c2) + 1e-8);
    }
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  function mix(c1, c2, t) {
    const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const a = p(c1), b = p(c2);
    return '#' + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join('');
  }
  function diverge(v) { // -1..1 -> blue..white..red
    const t = Math.max(-1, Math.min(1, v));
    return t >= 0 ? mix('#ffffff', '#d6453d', t) : mix('#ffffff', '#3b6fd6', -t);
  }

  /* ================================================================
     HERO: five features stored in two neurons, read out by an SAE
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const names = ['Arabic', 'base64', 'DNA', 'Hebrew', 'HTML'];
    const D = names.map((_, k) => { const a = (90 + 72 * k) * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; });
    const B = 0.4; // encoder threshold
    const on = [true, false, false, false, false];
    const W = 1000, H = 380;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const T = tip(root);
    const chips = h('div', { class: 'chip-row' }, root);
    const chipEls = names.map((n, k) => {
      const b = h('button', { class: 'fchip', style: `border-color:${FCOL[k]};` }, chips, n);
      b.addEventListener('click', () => { on[k] = !on[k]; render(); });
      return b;
    });

    function render() {
      svg.innerHTML = '';
      const a = on.map(v => (v ? 1 : 0));
      const x = [0, 0];
      D.forEach((d, k) => { x[0] += a[k] * d[0]; x[1] += a[k] * d[1]; });
      const pre = D.map(d => d[0] * x[0] + d[1] * x[1]);
      const f = pre.map(p => Math.max(0, (p - B) / (1 - B)));
      const xr = [0, 0];
      D.forEach((d, k) => { xr[0] += f[k] * d[0]; xr[1] += f[k] * d[1]; });
      const err = Math.hypot(x[0] - xr[0], x[1] - xr[1]);
      chipEls.forEach((b, k) => { b.classList.toggle('on', on[k]); b.style.background = on[k] ? FCOL[k] : '#fff'; b.style.color = on[k] ? '#fff' : FCOL[k]; });

      // ---------- panel A ----------
      const cx = 170, cy = 200, R = 86;
      s('text', { x: 20, y: 26, 'font-size': 14, 'font-weight': 700, fill: '#222' }, svg, '① 실제 입력: 5개의 Feature');
      s('text', { x: 20, y: 43, 'font-size': 12.5, fill: 'rgba(0,0,0,0.5)' }, svg, '2차원(Neuron 2개) 공간에 오각형으로 저장');
      s('line', { x1: cx - 150, y1: cy, x2: cx + 150, y2: cy, stroke: 'rgba(0,0,0,0.12)' }, svg);
      s('line', { x1: cx, y1: cy - 150, x2: cx, y2: cy + 150, stroke: 'rgba(0,0,0,0.12)' }, svg);
      s('text', { x: cx + 148, y: cy - 6, 'font-size': 11.5, fill: 'rgba(0,0,0,0.45)', 'text-anchor': 'end' }, svg, 'Neuron 1');
      s('text', { x: cx + 6, y: cy - 140, 'font-size': 11.5, fill: 'rgba(0,0,0,0.45)' }, svg, 'Neuron 2');
      s('circle', { cx, cy, r: R, fill: 'none', stroke: 'rgba(0,0,0,0.12)', 'stroke-dasharray': '3 3' }, svg);
      D.forEach((d, k) => {
        const g = s('g', { class: 'feat' + (on[k] ? '' : ' off') }, svg);
        const tx = cx + d[0] * R, ty = cy - d[1] * R;
        arrow(g, cx, cy, tx, ty, FCOL[k], on[k] ? 3 : 2);
        s('circle', { cx: tx, cy: ty, r: 13, fill: 'transparent' }, g);
        const lx = cx + d[0] * (R + 26), ly = cy - d[1] * (R + 22) + 4;
        s('text', { x: lx, y: ly, 'text-anchor': 'middle', 'font-size': 13, fill: FCOL[k], 'font-weight': 700 }, g, names[k]);
        g.addEventListener('click', () => { on[k] = !on[k]; render(); });
        g.addEventListener('mousemove', e => T.show(e, `<b>${names[k]}</b> feature 방향 = (${d[0].toFixed(2)}, ${d[1].toFixed(2)})`));
        g.addEventListener('mouseleave', () => T.hide());
      });
      if (Math.hypot(x[0], x[1]) > 1e-6) arrow(svg, cx, cy, cx + x[0] * R, cy - x[1] * R, '#222', 3.5);
      s('circle', { cx, cy, r: 3, fill: '#222' }, svg);
      s('text', { x: 20, y: H - 14, 'font-size': 12.5, fill: '#222' }, svg, `activation x = (${x[0].toFixed(2)}, ${x[1].toFixed(2)})`);

      // ---------- panel B: neuron basis ----------
      const bx0 = 370, bw = 220, bmid = bx0 + bw / 2;
      s('text', { x: bx0 - 10, y: 26, 'font-size': 14, 'font-weight': 700, fill: '#222' }, svg, '② Neuron으로 읽기');
      s('text', { x: bx0 - 10, y: 43, 'font-size': 12.5, fill: 'rgba(0,0,0,0.5)' }, svg, '각 Neuron은 다섯 Feature 모두에 반응');
      [0, 1].forEach(dim => {
        const y0 = 90 + dim * 130;
        s('text', { x: bx0 - 10, y: y0 - 14, 'font-size': 13.5, 'font-weight': 600, fill: '#333' }, svg, `Neuron ${dim + 1} = ${x[dim].toFixed(2)}`);
        s('line', { x1: bmid, y1: y0 - 6, x2: bmid, y2: y0 + 26, stroke: 'rgba(0,0,0,0.35)' }, svg);
        s('rect', { x: bx0, y: y0, width: bw, height: 18, fill: '#f4f4f4', rx: 2 }, svg);
        let pos = 0, neg = 0; const sc = bw / 2 / 2;
        D.forEach((d, k) => {
          const c = a[k] * d[dim];
          if (Math.abs(c) < 1e-9) return;
          const w = Math.abs(c) * sc;
          let xx;
          if (c > 0) { xx = bmid + pos; pos += w; } else { neg += w; xx = bmid - neg; }
          s('rect', { x: xx, y: y0, width: w, height: 18, fill: FCOL[k], 'fill-opacity': 0.85 }, svg);
        });
        // weight dots: how much each feature drives this neuron
        D.forEach((d, k) => {
          const xx = bx0 + 18 + k * 44, yy = y0 + 52;
          s('circle', { cx: xx, cy: yy, r: 3 + 9 * Math.abs(d[dim]), fill: FCOL[k], 'fill-opacity': on[k] ? 0.9 : 0.3 }, svg);
          s('text', { x: xx, y: yy + 25, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)' }, svg, (d[dim] >= 0 ? '+' : '') + d[dim].toFixed(2));
        });
      });
      s('text', { x: bx0 - 10, y: H - 14, 'font-size': 12.5, fill: 'rgba(0,0,0,0.5)' }, svg, '점 크기 = Feature→Neuron 가중치');

      // ---------- panel C: SAE ----------
      const cx0 = 650, cw = 300;
      s('text', { x: cx0 - 20, y: 26, 'font-size': 14, 'font-weight': 700, fill: '#222' }, svg, '③ SAE로 읽기: f = ReLU((dₖ·x − b)/(1−b))');
      s('text', { x: cx0 - 20, y: 43, 'font-size': 12.5, fill: 'rgba(0,0,0,0.5)' }, svg, `b = ${B}: 작은 간섭(≤ 0.31)을 거르는 문턱`);
      const sc = cw / 2.2;
      s('line', { x1: cx0 + 70, y1: 62, x2: cx0 + 70, y2: 62 + 5 * 40, stroke: 'rgba(0,0,0,0.3)' }, svg);
      names.forEach((n, k) => {
        const y = 70 + k * 40;
        s('text', { x: cx0 + 62, y: y + 13, 'text-anchor': 'end', 'font-size': 13, fill: FCOL[k], 'font-weight': 700 }, svg, n);
        s('rect', { x: cx0 + 70, y, width: cw - 70, height: 18, fill: '#f4f4f4', rx: 2 }, svg);
        s('rect', { x: cx0 + 70, y, width: Math.min(cw - 70, f[k] * sc), height: 18, fill: FCOL[k], 'fill-opacity': 0.85, rx: 2 }, svg);
        const truth = a[k];
        s('line', { x1: cx0 + 70 + truth * sc, y1: y - 3, x2: cx0 + 70 + truth * sc, y2: y + 21, stroke: '#222', 'stroke-width': 1.5, 'stroke-dasharray': truth ? '0' : '2 2', 'stroke-opacity': truth ? 0.9 : 0 }, svg);
        const wrong = (truth === 0 && f[k] > 1e-6) || (truth === 1 && Math.abs(f[k] - 1) > 1e-6);
        s('text', { x: cx0 + cw + 6, y: y + 13, 'font-size': 12.5, fill: wrong ? C.k : '#333', 'font-weight': wrong ? 700 : 400 }, svg, f[k].toFixed(2));
      });
      s('text', { x: cx0 + 70, y: 282, 'font-size': 11.5, fill: 'rgba(0,0,0,0.5)' }, svg, '검은 세로선 = 실제 Feature 값(1)');
      const nOn = a.reduce((p, q) => p + q, 0);
      const msg = nOn === 0 ? '아무 Feature도 켜져 있지 않다.'
        : err < 1e-6 && f.every((v, k) => Math.abs(v - a[k]) < 1e-6) ? '복원 성공: 켜진 Feature만 정확히 1로 읽힌다.'
        : nOn === 5 ? '다섯 방향의 합은 0 벡터: 정보가 사라졌다.'
        : '동시에 켜진 Feature끼리 간섭해 값이 틀어진다.';
      s('text', { x: cx0 - 20, y: 312, 'font-size': 12.5, fill: '#222', 'font-weight': 600 }, svg, msg);
      s('text', { x: cx0 - 20, y: 332, 'font-size': 12.5, fill: 'rgba(0,0,0,0.55)' }, svg, `재구성 오차 ‖x − x̂‖ = ${err.toFixed(3)},  켜진 Feature ${nOn}개`);
      s('text', { x: cx0 - 20, y: H - 14, 'font-size': 12.5, fill: 'rgba(0,0,0,0.5)' }, svg, 'Decoder: x̂ = Σ fₖ dₖ (같은 다섯 방향으로 다시 합침)');
    }
    render();
  }

  /* ================================================================
     TOY MODEL OF SUPERPOSITION: x' = ReLU(WᵀWx + b), trained here
     ================================================================ */
  function toy() {
    const root = document.getElementById('toy-viz');
    if (!root) return;
    const P_OPTS = [1, 0.5, 0.3, 0.2, 0.1, 0.05, 0.03, 0.02, 0.01];
    const st = { n: 5, pi: 6, decay: 0.7, relu: true, seed: 3 };
    const ctr = h('div', { class: 'viz-controls' }, root);
    slider(ctr, 'Feature 수 n', 2, 8, 1, st.n, v => v, v => { st.n = v; restart(); });
    slider(ctr, '1 − S (켜질 확률)', 0, P_OPTS.length - 1, 1, st.pi, v => P_OPTS[v], v => { st.pi = v; restart(); });
    slider(ctr, '중요도 감쇠 r', 0.5, 1, 0.05, st.decay, v => v.toFixed(2), v => { st.decay = v; restart(); });
    const bRelu = h('button', { class: 'viz-btn active' }, ctr, 'ReLU 출력');
    const bLin = h('button', { class: 'viz-btn' }, ctr, 'Linear');
    const bSeed = h('button', { class: 'viz-btn primary' }, ctr, '새 초기값으로 다시 학습');
    bRelu.onclick = () => { st.relu = true; bRelu.classList.add('active'); bLin.classList.remove('active'); restart(); };
    bLin.onclick = () => { st.relu = false; bLin.classList.add('active'); bRelu.classList.remove('active'); restart(); };
    bSeed.onclick = () => { st.seed = (st.seed * 7919 + 13) % 100000 + 1; restart(); };
    const prog = h('div', { class: 'progress' }, root); const progI = h('i', {}, prog);
    const grid = h('div', { class: 'three-col' }, root);
    const p1 = h('div', {}, grid), p2 = h('div', {}, grid), p3 = h('div', {}, grid);
    h('div', { class: 'panel-title' }, p1, '<b>W의 열 = 각 Feature의 방향</b> (m = 2)');
    const svg1 = s('svg', { viewBox: '0 0 300 300' }, p1);
    h('div', { class: 'panel-title' }, p2, '<b>WᵀW</b> 와 bias b');
    const svg2 = s('svg', { viewBox: '0 0 300 300' }, p2);
    h('div', { class: 'panel-title' }, p3, '<b>‖Wᵢ‖</b> (색 = 다른 Feature와 겹친 정도)');
    const svg3 = s('svg', { viewBox: '0 0 280 300' }, p3);
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, root);
    const T = tip(root);

    const STEPS = 4000, PER = 100;
    let M, raf = null;
    function restart() {
      if (raf) cancelAnimationFrame(raf);
      const n = st.n, r = rng(st.seed * 31 + n);
      M = { n, W: new Float64Array(2 * n), b: new Float64Array(n), r: rng(st.seed * 977 + 5), step: 0, loss: 0 };
      for (let i = 0; i < 2 * n; i++) M.W[i] = gauss(r) * 0.4;
      M.aW = adam(2 * n); M.ab = adam(n);
      M.I = Array.from({ length: n }, (_, i) => Math.pow(st.decay, i));
      M.p = P_OPTS[st.pi]; M.relu = st.relu;
      loop();
    }
    function trainSteps(k) {
      const { n, W, b, I, p, relu } = M, r = M.r;
      const Bsz = p < 0.05 ? 1024 : 256;
      const gW = new Float64Array(2 * n), gb = new Float64Array(n), x = new Float64Array(n), dy = new Float64Array(n);
      for (let it = 0; it < k; it++) {
        gW.fill(0); gb.fill(0); let L = 0;
        for (let q = 0; q < Bsz; q++) {
          for (let i = 0; i < n; i++) x[i] = r() < p ? r() : 0;
          let h0 = 0, h1 = 0;
          for (let i = 0; i < n; i++) { h0 += W[i] * x[i]; h1 += W[n + i] * x[i]; }
          let d0 = 0, d1 = 0;
          for (let i = 0; i < n; i++) {
            const y = W[i] * h0 + W[n + i] * h1 + b[i];
            const o = relu ? (y > 0 ? y : 0) : y;
            const e = o - x[i];
            L += I[i] * e * e;
            const g = (relu && y <= 0) ? 0 : 2 * I[i] * e;
            dy[i] = g; gb[i] += g;
            gW[i] += g * h0; gW[n + i] += g * h1;
            d0 += W[i] * g; d1 += W[n + i] * g;
          }
          for (let i = 0; i < n; i++) { gW[i] += d0 * x[i]; gW[n + i] += d1 * x[i]; }
        }
        for (let i = 0; i < gW.length; i++) gW[i] /= Bsz;
        for (let i = 0; i < n; i++) gb[i] /= Bsz;
        M.aW.t++; M.ab.t++;
        const c1 = 1 - Math.pow(0.9, M.aW.t), c2 = 1 - Math.pow(0.999, M.aW.t);
        adamStep(W, gW, M.aW, 0.01, c1, c2);
        adamStep(b, gb, M.ab, 0.01, c1, c2);
        M.loss = L / Bsz; M.step++;
      }
    }
    function loop() {
      trainSteps(PER);
      draw();
      progI.style.width = (100 * M.step / STEPS) + '%';
      if (M.step < STEPS) raf = requestAnimationFrame(loop); else raf = null;
    }
    function draw() {
      const { n, W, b } = M;
      const col = i => [W[i], W[n + i]];
      const norms = Array.from({ length: n }, (_, i) => Math.hypot(W[i], W[n + i]));
      const sup = Array.from({ length: n }, (_, i) => {
        if (norms[i] < 1e-6) return 0;
        const u = [W[i] / norms[i], W[n + i] / norms[i]]; let sAcc = 0;
        for (let j = 0; j < n; j++) if (j !== i) { const d = u[0] * W[j] + u[1] * W[n + j]; sAcc += d * d; }
        return sAcc;
      });
      const icol = i => mix('#f0b429', '#2e7d4f', n > 1 ? i / (n - 1) : 0);
      // panel 1
      svg1.innerHTML = '';
      const cx = 150, cy = 150, R = 95;
      s('line', { x1: 10, y1: cy, x2: 290, y2: cy, stroke: 'rgba(0,0,0,0.1)' }, svg1);
      s('line', { x1: cx, y1: 10, x2: cx, y2: 290, stroke: 'rgba(0,0,0,0.1)' }, svg1);
      s('circle', { cx, cy, r: R, fill: 'none', stroke: 'rgba(0,0,0,0.12)', 'stroke-dasharray': '3 3' }, svg1);
      s('text', { x: cx + R * 0.72, y: cy + R * 0.72 + 14, 'font-size': 9.5, fill: 'rgba(0,0,0,0.4)' }, svg1, '‖W‖=1');
      for (let i = n - 1; i >= 0; i--) {
        const [a0, a1] = col(i);
        const tx = cx + a0 * R, ty = cy - a1 * R;
        const g = s('g', {}, svg1);
        arrow(g, cx, cy, tx, ty, icol(i), 3);
        if (norms[i] > 0.15) {
          const L = norms[i];
          s('text', { x: cx + a0 / L * (L * R + 13), y: cy - a1 / L * (L * R + 13) + 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: icol(i) }, g, i + 1);
        }
        s('circle', { cx: tx, cy: ty, r: 9, fill: 'transparent' }, g);
        g.addEventListener('mousemove', e => T.show(e, `Feature ${i + 1}: 중요도 ${M.I[i].toFixed(2)}, ‖W‖ = ${norms[i].toFixed(2)}`));
        g.addEventListener('mouseleave', () => T.hide());
      }
      // panel 2: WᵀW heatmap + b
      svg2.innerHTML = '';
      const cs = Math.min(30, 240 / (n + 1.6)), ox = 22, oy = 22;
      for (let i = 0; i < n; i++) {
        s('text', { x: ox - 6, y: oy + i * cs + cs / 2 + 4, 'text-anchor': 'end', 'font-size': 10, fill: icol(i), 'font-weight': 700 }, svg2, i + 1);
        s('text', { x: ox + i * cs + cs / 2, y: oy - 6, 'text-anchor': 'middle', 'font-size': 10, fill: icol(i), 'font-weight': 700 }, svg2, i + 1);
        for (let j = 0; j < n; j++) {
          const v = W[i] * W[j] + W[n + i] * W[n + j];
          const r = s('rect', { x: ox + j * cs, y: oy + i * cs, width: cs - 1.5, height: cs - 1.5, fill: diverge(v), stroke: 'rgba(0,0,0,0.06)' }, svg2);
          r.addEventListener('mousemove', e => T.show(e, `W${i + 1}·W${j + 1} = ${v.toFixed(2)}`));
          r.addEventListener('mouseleave', () => T.hide());
        }
        const bx = ox + n * cs + cs * 0.6;
        const rb = s('rect', { x: bx, y: oy + i * cs, width: cs - 1.5, height: cs - 1.5, fill: diverge(b[i] * 2), stroke: 'rgba(0,0,0,0.06)' }, svg2);
        rb.addEventListener('mousemove', e => T.show(e, `b${i + 1} = ${b[i].toFixed(3)}`));
        rb.addEventListener('mouseleave', () => T.hide());
      }
      s('text', { x: ox + n * cs + cs * 1.1, y: oy - 6, 'text-anchor': 'middle', 'font-size': 10, fill: '#555' }, svg2, 'b');
      const ly = oy + n * cs + 22;
      [-1, -0.5, 0, 0.5, 1].forEach((v, k) => {
        s('rect', { x: ox + k * 26, y: ly, width: 25, height: 10, fill: diverge(v) , stroke: 'rgba(0,0,0,0.08)'}, svg2);
        s('text', { x: ox + k * 26 + 12, y: ly + 22, 'text-anchor': 'middle', 'font-size': 9, fill: 'rgba(0,0,0,0.5)' }, svg2, v);
      });
      s('text', { x: ox + 140, y: ly + 9, 'font-size': 9.5, fill: 'rgba(0,0,0,0.5)' }, svg2, '파랑 = 음의 간섭, 빨강 = 양의 간섭');
      // panel 3: norms
      svg3.innerHTML = '';
      const bh = Math.min(26, 230 / n), bw = 170;
      for (let i = 0; i < n; i++) {
        const y = 14 + i * (bh + 4);
        s('text', { x: 18, y: y + bh / 2 + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: icol(i), 'font-weight': 700 }, svg3, i + 1);
        s('rect', { x: 26, y, width: bw, height: bh, fill: '#f4f4f4', rx: 2 }, svg3);
        const c = mix('#1d2b64', '#f2c12e', Math.min(1, sup[i]));
        s('rect', { x: 26, y, width: Math.min(bw, norms[i] / 1.3 * bw), height: bh, fill: c, rx: 2 }, svg3);
        s('text', { x: 30 + bw, y: y + bh / 2 + 4, 'font-size': 10, fill: '#444' }, svg3, norms[i].toFixed(2));
      }
      s('line', { x1: 26 + bw / 1.3, y1: 8, x2: 26 + bw / 1.3, y2: 14 + n * (bh + 4), stroke: 'rgba(0,0,0,0.3)', 'stroke-dasharray': '2 2' }, svg3);
      const ly3 = 26 + n * (bh + 4);
      for (let k = 0; k <= 10; k++) s('rect', { x: 26 + k * 12, y: ly3, width: 12, height: 9, fill: mix('#1d2b64', '#f2c12e', k / 10) }, svg3);
      s('text', { x: 26, y: ly3 + 21, 'font-size': 9, fill: 'rgba(0,0,0,0.5)' }, svg3, '0 (전용 차원)');
      s('text', { x: 158, y: ly3 + 21, 'font-size': 9, fill: 'rgba(0,0,0,0.5)', 'text-anchor': 'end' }, svg3, '≥1 (겹침)');
      // note
      const learned = norms.filter(v => v > 0.5).length;
      const shared = norms.map((v, i) => v > 0.5 && sup[i] > 0.3).filter(Boolean).length;
      note.innerHTML = `step <b>${M.step}</b> / ${STEPS} · loss <span class="mono">${M.loss.toFixed(4)}</span> · `
        + `차원 2개에 표현된 Feature <b>${learned}</b> / ${n}개`
        + (shared ? ` (그중 <b>${shared}</b>개가 다른 Feature와 방향을 공유 = superposition)` : ' (superposition 없음)')
        + `<br><span style="color:rgba(0,0,0,0.55)">${st.relu ? 'ReLU 출력 모델' : 'Linear 모델'}, 1−S = ${M.p}, 중요도 Iᵢ = ${st.decay.toFixed(2)}ⁱ⁻¹. 화살표 색은 중요도(노랑 = 가장 중요).</span>`;
    }
    restart();
  }

  /* ================================================================
     SPARSE AUTOENCODER on toy 2-D data
     ================================================================ */
  function sae() {
    const root = document.getElementById('sae-viz');
    if (!root) return;
    const LAMS = [0, 0.001, 0.003, 0.01, 0.03, 0.1, 0.3];
    const TRUE_ANG = [15, 70, 140, 205, 290];
    const TRUE = TRUE_ANG.map(a => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]);
    const st = { hid: 6, li: 4, mode: 'l1', resample: true, seed: 1 };
    // dataset
    const r0 = rng(4242), N = 4000, X = [];
    for (let q = 0; q < N; q++) {
      let x0 = 0, x1 = 0;
      TRUE.forEach(d => { if (r0() < 0.18) { const a = 0.3 + 0.7 * r0(); x0 += a * d[0]; x1 += a * d[1]; } });
      x0 += 0.015 * gauss(r0); x1 += 0.015 * gauss(r0);
      X.push([x0, x1]);
    }
    const mean = [X.reduce((p, v) => p + v[0], 0) / N, X.reduce((p, v) => p + v[1], 0) / N];
    const varTot = X.reduce((p, v) => p + (v[0] - mean[0]) ** 2 + (v[1] - mean[1]) ** 2, 0) / N;

    const ctr = h('div', { class: 'viz-controls' }, root);
    const bL1 = h('button', { class: 'viz-btn active' }, ctr, 'ReLU + L1');
    const bK1 = h('button', { class: 'viz-btn' }, ctr, 'TopK (k=1)');
    const bK2 = h('button', { class: 'viz-btn' }, ctr, 'TopK (k=2)');
    const modeBtns = { l1: bL1, k1: bK1, k2: bK2 };
    Object.entries(modeBtns).forEach(([k, b]) => b.onclick = () => { st.mode = k; Object.values(modeBtns).forEach(x => x.classList.remove('active')); b.classList.add('active'); lamS.inp.disabled = k !== 'l1'; restart(); });
    const ctr2 = h('div', { class: 'viz-controls' }, root);
    slider(ctr2, 'Latent 수', 2, 12, 1, st.hid, v => v, v => { st.hid = v; restart(); });
    const lamS = slider(ctr2, 'L1 계수 λ', 0, LAMS.length - 1, 1, st.li, v => LAMS[v], v => { st.li = v; restart(); });
    const chkL = h('label', { class: 'viz-check' }, ctr2);
    const chk = h('input', { type: 'checkbox', checked: 'checked' }, chkL); h('span', {}, chkL, 'Dead latent resampling');
    chk.onchange = () => { st.resample = chk.checked; restart(); };
    const bSeed = h('button', { class: 'viz-btn primary' }, ctr2, '새 초기값');
    bSeed.onclick = () => { st.seed++; restart(); };
    const prog = h('div', { class: 'progress' }, root); const progI = h('i', {}, prog);
    const grid = h('div', { class: 'two-col' }, root);
    const left = h('div', {}, grid), right = h('div', {}, grid);
    h('div', { class: 'panel-title' }, left, '<b>데이터와 Decoder 방향</b> (회색 점선 = 숨은 정답 Feature 5개)');
    const svg = s('svg', { viewBox: '0 0 360 360' }, left);
    const mg = h('div', { class: 'metric-grid' }, right);
    const mk = (k) => { const d = h('div', { class: 'metric' }, mg); h('div', { class: 'k' }, d, k); return h('div', { class: 'v' }, d, '–'); };
    const vMSE = mk('정규화 MSE'), vL0 = mk('L0 (평균 활성 latent)'), vDead = mk('Dead latent'), vRec = mk('정답 Feature 복원도');
    h('div', { class: 'panel-title' }, right, '<b>Sparsity–Reconstruction 기록</b> (학습이 끝날 때마다 점 추가)');
    const svgT = s('svg', { viewBox: '0 0 360 200' }, right);
    const clr = h('button', { class: 'viz-btn', style: 'margin-top:6px' }, right, '기록 지우기');
    const history = [];
    clr.onclick = () => { history.length = 0; drawTrade(); };
    const T = tip(root);

    const STEPS = 3000, PER = 60, BS = 128;
    let S, raf = null;
    function restart() {
      if (raf) cancelAnimationFrame(raf);
      const H = st.hid, r = rng(st.seed * 101 + H * 7 + st.li);
      S = { H, Wd: new Float64Array(2 * H), We: new Float64Array(2 * H), be: new Float64Array(H), bd: new Float64Array([mean[0], mean[1]]), step: 0, r, lastFire: new Int32Array(H) };
      for (let j = 0; j < H; j++) {
        const a = r() * Math.PI * 2; S.Wd[j] = Math.cos(a); S.Wd[H + j] = Math.sin(a);
        S.We[2 * j] = S.Wd[j]; S.We[2 * j + 1] = S.Wd[H + j]; // encoder init = decoder transpose
      }
      S.aWd = adam(2 * H); S.aWe = adam(2 * H); S.abe = adam(H); S.abd = adam(2);
      S.k = st.mode === 'k1' ? 1 : st.mode === 'k2' ? 2 : 0;
      S.lam = st.mode === 'l1' ? LAMS[st.li] : 0;
      loop();
    }
    function encode(x, pre, f) {
      const { H, We, be, bd, k } = S;
      const c0 = x[0] - bd[0], c1 = x[1] - bd[1];
      for (let j = 0; j < H; j++) { pre[j] = We[2 * j] * c0 + We[2 * j + 1] * c1 + (k ? 0 : be[j]); f[j] = pre[j] > 0 ? pre[j] : 0; }
      if (k) {
        const idx = Array.from({ length: H }, (_, j) => j).sort((a, b) => pre[b] - pre[a]);
        for (let q = k; q < H; q++) f[idx[q]] = 0;
      }
    }
    function trainSteps(n) {
      const { H, Wd, We, be, bd, r } = S;
      const pre = new Float64Array(H), f = new Float64Array(H);
      const gWd = new Float64Array(2 * H), gWe = new Float64Array(2 * H), gbe = new Float64Array(H), gbd = new Float64Array(2);
      for (let it = 0; it < n; it++) {
        gWd.fill(0); gWe.fill(0); gbe.fill(0); gbd.fill(0);
        for (let q = 0; q < BS; q++) {
          const x = X[(r() * N) | 0];
          encode(x, pre, f);
          let xh0 = bd[0], xh1 = bd[1];
          for (let j = 0; j < H; j++) { xh0 += Wd[j] * f[j]; xh1 += Wd[H + j] * f[j]; }
          const e0 = 2 * (xh0 - x[0]), e1 = 2 * (xh1 - x[1]);
          gbd[0] += e0; gbd[1] += e1;
          const c0 = x[0] - bd[0], c1 = x[1] - bd[1];
          let dc0 = 0, dc1 = 0;
          for (let j = 0; j < H; j++) {
            if (f[j] <= 0) continue;
            S.lastFire[j] = S.step;
            gWd[j] += e0 * f[j]; gWd[H + j] += e1 * f[j];
            const df = Wd[j] * e0 + Wd[H + j] * e1 + S.lam;
            gWe[2 * j] += df * c0; gWe[2 * j + 1] += df * c1;
            gbe[j] += df;
            dc0 += We[2 * j] * df; dc1 += We[2 * j + 1] * df;
          }
          gbd[0] -= dc0; gbd[1] -= dc1;
        }
        for (const g of [gWd, gWe, gbe, gbd]) for (let i = 0; i < g.length; i++) g[i] /= BS;
        if (S.k) gbe.fill(0);
        for (const a of [S.aWd, S.aWe, S.abe, S.abd]) a.t++;
        const c1 = 1 - Math.pow(0.9, S.aWd.t), c2 = 1 - Math.pow(0.999, S.aWd.t);
        adamStep(Wd, gWd, S.aWd, 0.01, c1, c2); adamStep(We, gWe, S.aWe, 0.01, c1, c2);
        adamStep(be, gbe, S.abe, 0.01, c1, c2); adamStep(bd, gbd, S.abd, 0.01, c1, c2);
        for (let j = 0; j < H; j++) { const L = Math.hypot(Wd[j], Wd[H + j]) || 1; Wd[j] /= L; Wd[H + j] /= L; }
        S.step++;
        if (st.resample && (S.step === 1000 || S.step === 2000)) resample();
      }
    }
    function resample() {
      const { H, Wd, We, be, bd, r } = S;
      const dead = []; for (let j = 0; j < H; j++) if (S.step - S.lastFire[j] > 500) dead.push(j);
      if (!dead.length) return;
      const pre = new Float64Array(H), f = new Float64Array(H);
      const cand = [], w = [];
      for (let q = 0; q < 1000; q++) {
        const x = X[(r() * N) | 0]; encode(x, pre, f);
        let xh0 = bd[0], xh1 = bd[1]; for (let j = 0; j < H; j++) { xh0 += Wd[j] * f[j]; xh1 += Wd[H + j] * f[j]; }
        const l = (xh0 - x[0]) ** 2 + (xh1 - x[1]) ** 2; cand.push(x); w.push(l * l);
      }
      const tot = w.reduce((p, v) => p + v, 0) || 1;
      let alive = 0, cnt = 0; for (let j = 0; j < H; j++) if (!dead.includes(j)) { alive += Math.hypot(We[2 * j], We[2 * j + 1]); cnt++; }
      const encNorm = cnt ? alive / cnt : 1;
      dead.forEach(j => {
        let u = r() * tot, q = 0; while (q < w.length - 1 && (u -= w[q]) > 0) q++;
        const v0 = cand[q][0] - bd[0], v1 = cand[q][1] - bd[1], L = Math.hypot(v0, v1) || 1;
        Wd[j] = v0 / L; Wd[H + j] = v1 / L;
        We[2 * j] = v0 / L * encNorm * 0.2; We[2 * j + 1] = v1 / L * encNorm * 0.2; be[j] = 0;
        for (const [a, idx] of [[S.aWd, j], [S.aWd, H + j], [S.aWe, 2 * j], [S.aWe, 2 * j + 1], [S.abe, j]]) { a.m[idx] = 0; a.v[idx] = 0; }
        S.lastFire[j] = S.step;
      });
    }
    function evaluate() {
      const { H, Wd, bd } = S;
      const pre = new Float64Array(H), f = new Float64Array(H), fired = new Uint8Array(H);
      let se = 0, l0 = 0; const M = 1500;
      for (let q = 0; q < M; q++) {
        const x = X[q]; encode(x, pre, f);
        let xh0 = bd[0], xh1 = bd[1];
        for (let j = 0; j < H; j++) { if (f[j] > 0) { l0++; fired[j] = 1; } xh0 += Wd[j] * f[j]; xh1 += Wd[H + j] * f[j]; }
        se += (xh0 - x[0]) ** 2 + (xh1 - x[1]) ** 2;
      }
      const dead = H - fired.reduce((p, v) => p + v, 0);
      const rec = TRUE.map(d => { let best = 0; for (let j = 0; j < H; j++) if (fired[j]) best = Math.max(best, d[0] * Wd[j] + d[1] * Wd[H + j]); return best; });
      return { nmse: se / M / varTot, l0: l0 / M, dead, fired, rec: rec.reduce((p, v) => p + v, 0) / rec.length };
    }
    function loop() {
      trainSteps(PER);
      const ev = evaluate();
      draw(ev);
      progI.style.width = (100 * S.step / STEPS) + '%';
      if (S.step < STEPS) raf = requestAnimationFrame(loop);
      else { raf = null; history.push({ l0: ev.l0, nmse: ev.nmse, mode: st.mode, lam: S.lam, H: S.H }); drawTrade(); }
    }
    const sx = v => 180 + v * 120, sy = v => 180 - v * 120;
    function draw(ev) {
      const { H, Wd, bd } = S;
      svg.innerHTML = '';
      s('line', { x1: 0, y1: sy(0), x2: 360, y2: sy(0), stroke: 'rgba(0,0,0,0.08)' }, svg);
      s('line', { x1: sx(0), y1: 0, x2: sx(0), y2: 360, stroke: 'rgba(0,0,0,0.08)' }, svg);
      TRUE.forEach(d => s('line', { x1: sx(0), y1: sy(0), x2: sx(d[0] * 1.42), y2: sy(d[1] * 1.42), stroke: '#999', 'stroke-dasharray': '4 3', 'stroke-width': 1.2 }, svg));
      for (let q = 0; q < 900; q++) s('circle', { cx: sx(X[q][0]), cy: sy(X[q][1]), r: 1.6, fill: '#8d96a3', 'fill-opacity': 0.35 }, svg);
      const bx = Math.max(6, Math.min(354, sx(bd[0]))), by = Math.max(6, Math.min(340, sy(bd[1])));
      s('circle', { cx: bx, cy: by, r: 3.5, fill: '#222' }, svg);
      const ox = sx(0), oy = sy(0);
      for (let j = 0; j < H; j++) {
        const alive = ev.fired[j];
        const c = alive ? FCOL[j % FCOL.length] : '#bbb';
        const g = s('g', {}, svg);
        arrow(g, ox, oy, ox + Wd[j] * 110, oy - Wd[H + j] * 110, c, alive ? 2.6 : 1.6, alive ? 1 : 0.8);
        if (!alive) s('text', { x: ox + Wd[j] * 122, y: oy - Wd[H + j] * 122 + 4, 'text-anchor': 'middle', 'font-size': 11, fill: '#999' }, g, 'dead');
        s('line', { x1: ox, y1: oy, x2: ox + Wd[j] * 110, y2: oy - Wd[H + j] * 110, stroke: 'transparent', 'stroke-width': 10 }, g);
        g.addEventListener('mousemove', e => T.show(e, `latent ${j + 1}: ${alive ? '활성' : 'dead (평가 데이터에서 한 번도 안 켜짐)'}`));
        g.addEventListener('mouseleave', () => T.hide());
      }
      s('text', { x: 6, y: 352, 'font-size': 11, fill: 'rgba(0,0,0,0.55)' }, svg, `● = b_dec, 화살표 = Decoder 열 방향 (원점 기준, step ${S.step})`);
      vMSE.innerHTML = ev.nmse.toFixed(3);
      vL0.innerHTML = ev.l0.toFixed(2) + `<small>/ ${H}</small>`;
      vDead.innerHTML = ev.dead + `<small>/ ${H}</small>`;
      vRec.innerHTML = ev.rec.toFixed(2) + '<small>평균 최대 cos</small>';
    }
    function drawTrade() {
      svgT.innerHTML = '';
      const X0 = 44, X1 = 344, Y0 = 170, Y1 = 14;
      const maxL0 = Math.max(3, ...history.map(p => p.l0));
      const px = v => X0 + (v / maxL0) * (X1 - X0), py = v => Y0 - Math.min(1, v / 0.12) * (Y0 - Y1);
      s('line', { x1: X0, y1: Y0, x2: X1, y2: Y0, stroke: 'rgba(0,0,0,0.3)' }, svgT);
      s('line', { x1: X0, y1: Y0, x2: X0, y2: Y1, stroke: 'rgba(0,0,0,0.3)' }, svgT);
      s('text', { x: (X0 + X1) / 2, y: 194, 'text-anchor': 'middle', 'font-size': 10, fill: 'rgba(0,0,0,0.55)' }, svgT, 'L0 (작을수록 sparse) →');
      s('text', { x: 12, y: (Y0 + Y1) / 2, 'font-size': 10, fill: 'rgba(0,0,0,0.55)', transform: `rotate(-90 12 ${(Y0 + Y1) / 2})`, 'text-anchor': 'middle' }, svgT, '정규화 MSE');
      [0, 0.04, 0.08, 0.12].forEach(v => s('text', { x: X0 - 5, y: py(v) + 3, 'text-anchor': 'end', 'font-size': 9, fill: 'rgba(0,0,0,0.45)' }, svgT, v));
      [0, Math.round(maxL0 / 2 * 10) / 10, Math.round(maxL0 * 10) / 10].forEach(v => s('text', { x: px(v), y: Y0 + 12, 'text-anchor': 'middle', 'font-size': 9, fill: 'rgba(0,0,0,0.45)' }, svgT, v));
      const colorOf = m => m === 'l1' ? C.a : m === 'k1' ? C.m : C.v;
      history.forEach(p => {
        const c = s('circle', { cx: px(p.l0), cy: py(p.nmse), r: 5, fill: colorOf(p.mode), 'fill-opacity': 0.8, stroke: '#fff' }, svgT);
        c.addEventListener('mousemove', e => T.show(e, `${p.mode === 'l1' ? 'L1, λ=' + p.lam : p.mode === 'k1' ? 'TopK k=1' : 'TopK k=2'}, latent ${p.H}<br>L0 ${p.l0.toFixed(2)}, MSE ${p.nmse.toFixed(3)}`));
        c.addEventListener('mouseleave', () => T.hide());
      });
      [['ReLU+L1', C.a], ['TopK k=1', C.m], ['TopK k=2', C.v]].forEach(([t, c], i) => {
        s('circle', { cx: X1 - 150 + i * 56, cy: Y1 + 2, r: 4, fill: c }, svgT);
        s('text', { x: X1 - 144 + i * 56, y: Y1 + 5, 'font-size': 9, fill: '#555' }, svgT, t);
      });
      if (!history.length) s('text', { x: (X0 + X1) / 2, y: 95, 'text-anchor': 'middle', 'font-size': 11, fill: 'rgba(0,0,0,0.4)' }, svgT, '학습이 끝나면 여기에 점이 찍힌다');
    }
    drawTrade();
    restart();
  }

  /* ================================================================
     FEATURE VIEWER (illustrative activations)
     ================================================================ */
  function viewer() {
    const root = document.getElementById('viewer-viz');
    if (!root) return;
    // [token, context]
    const TOK = [
      ['Watch', 'en'], [' the', 'en'], [' clip', 'en'], [' at', 'en'], [' https', 'url'], ['://', 'url'], ['youtu', 'url'], ['.be', 'url'], ['/', 'url'],
      ['Zm', 'b64'], ['9v', 'b64'], ['Ym', 'b64'], ['Fy', 'b64'], ['IGJ', 'b64'], ['h', 'b64'], ['eg', 'b64'], ['==', 'b64'], ['\n', 'en'],
      ['The', 'en'], [' title', 'en'], [' reads', 'en'], [' ', 'en'], ['مرحبا', 'ar'], [' بك', 'ar'], [' في', 'ar'], [' المكتبة', 'ar'], [' and', 'en'], [' the', 'en'], [' sign', 'en'], [' says', 'en'], [' ', 'en'], ['ברוכים', 'he'], [' הבאים', 'he'], ['.', 'en'], ['\n', 'en'],
      ['Primer', 'en'], [':', 'en'], [' 5', 'en'], ["'-", 'dna'], ['ATG', 'dna'], ['CCG', 'dna'], ['TAC', 'dna'], ['GGA', 'dna'], ['TTC', 'dna'], ['AAG', 'dna'], ["-3'", 'en'], [' was', 'en'], [' used', 'en'], ['.', 'en']
    ];
    const UNITS = [
      { id: 'neuron', name: 'Neuron #217 (예시)', color: C.e, ctx: null },
      { id: 'ar', name: 'Feature: Arabic script', color: C.v, ctx: 'ar' },
      { id: 'b64', name: 'Feature: base64', color: C.q, ctx: 'b64' },
      { id: 'dna', name: 'Feature: DNA', color: C.m, ctx: 'dna' },
      { id: 'he', name: 'Feature: Hebrew script', color: C.k, ctx: 'he' }
    ];
    const r = rng(99);
    const ACT = {};
    UNITS.forEach(u => {
      ACT[u.id] = TOK.map(([t, c], i) => {
        const z = r();
        if (u.id === 'neuron') {
          // polysemantic: partly fires on several unrelated contexts
          if (c === 'ar') return 0.35 + 0.4 * z;
          if (c === 'b64') return i % 3 === 0 ? 0.6 + 0.3 * z : 0.1 * z;
          if (c === 'dna') return 0;
          if (t.trim() === 'the' || t === ' says' || t === ' clip') return 0.5 + 0.4 * z;
          return z < 0.15 ? 0.25 * z : 0;
        }
        if (c === u.ctx) return 0.55 + 0.45 * z;
        if (u.id === 'b64' && c === 'url') return 0.08 * z;
        return 0;
      });
    });
    let sel = 'neuron';
    const btns = h('div', { class: 'unit-btns' }, root);
    const bEls = UNITS.map(u => {
      const b = h('button', { class: 'viz-btn' }, btns, u.name);
      b.onclick = () => { sel = u.id; render(); };
      return b;
    });
    const text = h('div', { class: 'tok-text' }, root);
    const info = h('div', { class: 'viz-note', style: 'margin-top:12px' }, root);
    const T = tip(root);
    const CTXN = { en: '영어 일반 텍스트', url: 'URL', b64: 'base64', ar: 'Arabic script', he: 'Hebrew script', dna: 'DNA 서열' };
    const CTXC = { en: '#c9ced6', url: '#9fb3d9', b64: C.q, ar: C.v, he: C.k, dna: C.m };
    function render() {
      const u = UNITS.find(x => x.id === sel);
      bEls.forEach((b, i) => b.classList.toggle('active', UNITS[i].id === sel));
      text.innerHTML = '';
      const act = ACT[sel];
      const mx = Math.max(...act);
      TOK.forEach(([t, c], i) => {
        if (t === '\n') { h('br', {}, text); return; }
        const a = act[i] / mx;
        const sp = h('span', { class: 'tk' }, text);
        sp.textContent = t;
        sp.style.background = a > 0 ? (u.color + Math.round(30 + a * 200).toString(16).padStart(2, '0')) : 'transparent';
        sp.addEventListener('mousemove', e => T.show(e, `"${t.trim() || '␣'}" · ${CTXN[c]} · 활성 ${act[i].toFixed(2)}`));
        sp.addEventListener('mouseleave', () => T.hide());
      });
      // composition of activation mass by context
      const mass = {}; let tot = 0;
      TOK.forEach(([t, c], i) => { mass[c] = (mass[c] || 0) + act[i]; tot += act[i]; });
      const parts = Object.entries(mass).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
      const bar = parts.map(([c, v]) => `<div style="flex-grow:${v};background:${CTXC[c]}" title="${CTXN[c]}"></div>`).join('');
      const legend = parts.map(([c, v]) => `<span><i style="background:${CTXC[c]}"></i>${CTXN[c]} ${(100 * v / tot).toFixed(0)}%</span>`).join('');
      const top = parts[0];
      info.innerHTML = `<b>${u.name}</b> 의 활성 총량이 어떤 문맥에서 왔는가<div class="spec-bar">${bar}</div><div class="legend" style="margin:6px 0 4px">${legend}</div>`
        + (sel === 'neuron'
          ? '하나의 Neuron이 Arabic 문자, base64 일부, 영어의 흔한 단어에 동시에 반응한다. 최상위 예시만 보면 하나의 개념처럼 보일 수 있지만, 활성 분포 전체를 보면 <b>polysemantic</b>이다.'
          : `활성의 ${(100 * top[1] / tot).toFixed(0)}%가 ${CTXN[top[0]]} 문맥에서 나온다. 이 Feature는 한 가지 문맥에만 반응하는 <b>monosemantic</b> 단위에 가깝다.`);
    }
    render();
  }

  /* ================================================================
     FEATURE STEERING (toy readout, illustrative weights)
     ================================================================ */
  function steer() {
    const root = document.getElementById('steer-viz');
    if (!root) return;
    const FEATS = ['Golden Gate Bridge', '여행지 추천', '색깔', 'AI 자기소개'];
    const PROMPTS = [
      { q: '주말에 가볼 만한 곳 하나만 추천해 줘.', f: [0, 1, 0, 0] },
      { q: '가장 좋아하는 색이 뭐야?', f: [0, 0, 1, 0] },
      { q: '너는 누구야? 한 문장으로 소개해 줘.', f: [0, 0, 0, 1] }
    ];
    // candidate answers: [text, weights over features, bias]
    const CAND = [
      ['제주도 올레길을 걸어 보세요.', [0.2, 2.2, 0, 0], 0.6],
      ['경주 불국사는 어떨까요?', [0, 2.0, 0, 0], 0.4],
      ['샌프란시스코의 금문교를 건너 보세요.', [2.0, 1.1, 0, 0], -0.4],
      ['하늘색을 좋아해요.', [0, 0, 2.2, 0], 0.5],
      ['국제 오렌지색, 금문교의 색이요.', [2.1, 0, 1.0, 0], -0.6],
      ['저는 AI 어시스턴트입니다.', [0, 0, 0, 2.6], 0.5],
      ['저는 안개 속에 서 있는 금문교입니다.', [2.5, 0, 0, 0.7], -1.2],
      ['금문교, 금문교, 금문교…', [3.0, 0, 0, 0], -7.5]
    ];
    let pi = 0, clamp = 0;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const pBtns = PROMPTS.map((p, i) => { const b = h('button', { class: 'viz-btn' + (i ? '' : ' active') }, ctr, p.q.length > 16 ? p.q.slice(0, 15) + '…' : p.q); b.onclick = () => { pi = i; pBtns.forEach((x, j) => x.classList.toggle('active', j === i)); render(); }; return b; });
    const ctr2 = h('div', { class: 'viz-controls' }, root);
    slider(ctr2, 'Golden Gate Bridge feature 고정값 (× 최대 활성)', -2, 10, 0.5, 0, v => (v >= 0 ? '' : '') + v + '×', v => { clamp = v; render(); });
    const grid = h('div', { class: 'two-col' }, root);
    const left = h('div', {}, grid), right = h('div', {}, grid);
    h('div', { class: 'panel-title' }, left, '<b>Feature 활성</b> (프롬프트가 켜는 값 + 고정)');
    const fBox = h('div', {}, left);
    h('div', { class: 'panel-title', style: 'margin-top:12px' }, left, '<b>출력</b> (가장 확률 높은 답)');
    const out = h('div', { class: 'steer-out' }, left);
    h('div', { class: 'panel-title' }, right, '<b>답변 후보의 확률</b> softmax(Σ fᵢ wᵢ + c)');
    const probs = h('div', {}, right);
    function render() {
      const f = PROMPTS[pi].f.slice();
      const clamped = clamp !== 0;
      if (clamped) f[0] = clamp;
      fBox.innerHTML = FEATS.map((n, i) => {
        const v = f[i], w = Math.min(100, Math.abs(v) / 10 * 100);
        return `<div class="prob-row" style="grid-template-columns:130px 1fr 46px"><span class="lbl" style="text-align:right">${n}</span>`
          + `<span class="bar-bg"><span class="bar" style="width:${w}%;background:${i === 0 ? C.a : C.e};${v < 0 ? 'opacity:.45' : ''}"></span></span><span class="pct">${v.toFixed(1)}</span></div>`;
      }).join('');
      const logits = CAND.map(([, w, c]) => c + w.reduce((p, wi, i) => p + wi * f[i], 0));
      const m = Math.max(...logits), ex = logits.map(l => Math.exp(l - m)), z = ex.reduce((p, q) => p + q, 0);
      const pr = ex.map(e => e / z);
      const best = pr.indexOf(Math.max(...pr));
      out.classList.toggle('clamped', clamped && clamp > 0);
      out.innerHTML = `<span class="who">Human</span>${PROMPTS[pi].q}<span class="who" style="margin-top:6px">Assistant${clamped ? ` (feature ${clamp}× 고정)` : ''}</span><span class="ans">${CAND[best][0]}</span>`;
      const order = pr.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]);
      probs.innerHTML = order.map(([p, i]) => `<div class="prob-row ${CAND[i][1][0] > 1 ? 'feat-hit' : 'other'}${i === best ? ' picked' : ''}"><span class="lbl" title="${CAND[i][0]}">${CAND[i][0]}</span><span class="bar-bg"><span class="bar" style="width:${(100 * p).toFixed(1)}%"></span></span><span class="pct">${(100 * p).toFixed(1)}%</span></div>`).join('');
    }
    render();
  }

  function init() { hero(); toy(); sae(); viewer(); steer(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
