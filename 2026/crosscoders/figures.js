/* Interactive figures for "CrossCoder와 Model Diffing".
   - toy(), penalty(): exact computations of small toy setups (stated in captions).
   - hero(), diffing(), stagewise(): illustrative values, not real model data.
   - variants(): a schematic of which layers each coder reads and writes. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    q: '#4a7fe0', ql: '#dce7fb', k: '#e0605a', kl: '#fadcda', v: '#3c9a5f', vl: '#d5eedd',
    a: '#7d5bd0', al: '#ebe4fa', e: '#8d96a3', el: '#e9ecf0', m: '#c98a3c', ml: '#f6e7d3'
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
  function rng(seed) { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
  function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function band(x1, y1, x2, y2) {
    const mx = (x1 + x2) / 2;
    return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
  }
  function vband(x1, y1, x2, y2) {
    const my = (y1 + y2) / 2;
    return `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`;
  }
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
  function tex(str) {
    if (window.katex) { try { return katex.renderToString(str, { throwOnError: false }); } catch (e) {} }
    return str;
  }
  function slider(parent, label, min, max, step, val, fmtFn, onInput) {
    const w = h('label', { class: 'viz-slider' }, parent);
    h('span', { class: 'viz-label' }, w, label);
    const inp = h('input', { type: 'range', min, max, step, value: val }, w);
    const out = h('span', { class: 'val' }, w, fmtFn(+val));
    inp.addEventListener('input', () => { out.textContent = fmtFn(+inp.value); onInput(+inp.value); });
    return inp;
  }
  function buttons(parent, items, active, onClick) {
    const wrap = h('div', { class: 'step-dots' }, parent);
    const btns = items.map(([key, label]) => {
      const b = h('button', { class: 'viz-btn' + (key === active ? ' active' : '') }, wrap, label);
      b.addEventListener('click', () => { btns.forEach(x => x.classList.remove('active')); b.classList.add('active'); onClick(key); });
      return b;
    });
    return btns;
  }

  /* ================================================================
     HERO: one crosscoder feature reading from / writing to all layers
     (illustrative decoder-norm profiles, modelled on the archetypes
      described by Lindsey et al. 2024)
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const L = 12;
    const peakOf = { gradual: 4, local: 7, shrink: 6, rotate: 3 };
    const prof = {
      gradual: l => ({ n: Math.exp(-Math.pow(Math.max(0, 4 - l) / 1.6, 2)) * (l >= 4 ? 0.55 + 0.45 * Math.exp(-(l - 4) / 5) : 1), c: Math.cos(Math.min(1.45, Math.abs(l - 4) * 0.16)) }),
      local: l => ({ n: Math.exp(-Math.pow((l - 7) / 0.7, 2)), c: Math.cos(Math.min(1.45, Math.abs(l - 7) * 0.35)) }),
      shrink: l => ({ n: Math.exp(-Math.pow((l - 6) / 1.4, 2)), c: Math.cos(Math.min(1.45, Math.abs(l - 6) * 0.07)) }),
      rotate: l => ({ n: l < 2 ? 0.15 + 0.4 * l : 0.92 + 0.08 * Math.cos(l), c: Math.cos(Math.min(1.5, Math.abs(l - 3) * 0.55)) })
    };
    const names = {
      gradual: '여러 층에 걸쳐 서서히 형성되고 오래 남는 feature',
      local: '한두 층에만 존재하는 국소적 feature',
      shrink: '방향은 거의 그대로, 크기만 빠르게 줄어드는 feature',
      rotate: '크기는 유지하지만 방향이 층마다 회전하는 feature'
    };
    let mode = 'gradual', view = 'cc';
    const ctr = h('div', { class: 'viz-controls' }, root);
    buttons(ctr, [['gradual', '서서히 형성'], ['local', '국소적'], ['shrink', '크기 감소'], ['rotate', '방향 회전']], mode, k => { mode = k; render(); });
    h('span', { style: 'width:14px' }, ctr);
    buttons(ctr, [['cc', 'Crosscoder로 보기'], ['sae', 'Per-layer SAE로 보기']], view, k => { view = k; render(); });
    const W = 1000, H = 400;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const T = tip(root);
    const note = h('div', { class: 'viz-note' }, root);
    const x0 = 120, dx = (W - x0 - 50) / (L - 1), yStream = 62, yBar = 340, barMax = 80;
    const X = l => x0 + l * dx;

    function render() {
      svg.innerHTML = '';
      const vals = [...Array(L).keys()].map(l => prof[mode](l));
      const peak = peakOf[mode];
      // residual stream and blocks
      s('line', { x1: X(0) - 40, x2: X(L - 1) + 40, y1: yStream, y2: yStream, stroke: '#bbb', 'stroke-width': 4 }, svg);
      s('text', { x: 8, y: yStream + 4, 'font-size': 12.5, fill: 'rgba(0,0,0,0.55)' }, svg, 'Residual');
      for (let l = 0; l < L; l++) {
        s('rect', { x: X(l) - 13, y: yStream - 40, width: 26, height: 20, rx: 3, fill: C.el, stroke: 'rgba(0,0,0,0.12)' }, svg);
        s('text', { x: X(l), y: yStream - 26, 'text-anchor': 'middle', 'font-size': 11, fill: '#777' }, svg, 'L' + l);
        s('circle', { cx: X(l), cy: yStream, r: 4, fill: '#888' }, svg);
      }
      const latY = 150;
      if (view === 'cc') {
        const lx = W / 2;
        vals.forEach((v, l) => {
          // encoder (read) lines: thin blue
          s('path', { d: vband(X(l), yStream + 4, lx - 6 + l, latY - 16), stroke: C.q, 'stroke-width': 1.2, 'stroke-opacity': 0.35, fill: 'none' }, svg);
          // decoder (write) lines: green, thickness ~ norm
          if (v.n > 0.02) s('path', { d: vband(lx + 6 - l, latY + 16, X(l), yBar - barMax - 8), stroke: C.v, 'stroke-width': 0.5 + 7 * v.n, 'stroke-opacity': 0.45, fill: 'none' }, svg);
        });
        s('circle', { cx: lx, cy: latY, r: 17, fill: C.a }, svg);
        s('text', { x: lx, y: latY + 4, 'text-anchor': 'middle', 'font-size': 12, fill: '#fff', 'font-weight': 700 }, svg, 'f');
        s('text', { x: lx + 26, y: latY - 4, 'font-size': 13, fill: C.a, 'font-weight': 600 }, svg, 'crosscoder feature 1개');
        s('text', { x: lx + 26, y: latY + 13, 'font-size': 11.5, fill: 'rgba(0,0,0,0.5)' }, svg, '모든 층을 읽고(파랑) 모든 층에 쓴다(초록)');
      } else {
        let cnt = 0;
        vals.forEach((v, l) => {
          if (v.n < 0.1) return;
          cnt++;
          s('path', { d: `M${X(l)},${yStream + 4} L${X(l)},${latY - 10}`, stroke: C.q, 'stroke-width': 1.2, 'stroke-opacity': 0.5 }, svg);
          s('path', { d: `M${X(l)},${latY + 10} L${X(l)},${yBar - barMax - 8}`, stroke: C.v, 'stroke-width': 0.5 + 7 * v.n, 'stroke-opacity': 0.45 }, svg);
          s('circle', { cx: X(l), cy: latY, r: 10, fill: C.m, 'fill-opacity': 0.85 }, svg);
          s('text', { x: X(l), y: latY + 4, 'text-anchor': 'middle', 'font-size': 9, fill: '#fff', 'font-weight': 700 }, svg, 'f' + l);
        });
        s('text', { x: 8, y: latY - 4, 'font-size': 12.5, fill: C.m, 'font-weight': 600 }, svg, `SAE latent ${cnt}개`);
        s('text', { x: 8, y: latY + 12, 'font-size': 11, fill: 'rgba(0,0,0,0.45)' }, svg, '(norm ≥ 0.1인 층마다)');
      }
      // decoder norm bars + direction glyphs
      s('line', { x1: X(0) - 30, x2: X(L - 1) + 30, y1: yBar, y2: yBar, stroke: 'rgba(0,0,0,0.2)' }, svg);
      s('text', { x: 8, y: yBar - barMax / 2, 'font-size': 12.5, fill: 'rgba(0,0,0,0.55)' }, svg, 'Decoder norm');
      s('text', { x: 8, y: yBar - barMax / 2 + 16, 'font-size': 11, fill: 'rgba(0,0,0,0.45)' }, svg, '(최댓값 = 1)');
      vals.forEach((v, l) => {
        const g = s('g', { class: 'hov' }, svg);
        s('rect', { x: X(l) - 18, y: yBar - barMax - 6, width: 36, height: barMax + 56, fill: 'transparent' }, g);
        s('rect', { x: X(l) - 11, y: yBar - barMax * v.n, width: 22, height: Math.max(0.5, barMax * v.n), fill: C.v, 'fill-opacity': l === peak ? 0.95 : 0.6, rx: 2 }, g);
        // direction glyph: angle = arccos(cos to peak)
        const ang = Math.acos(Math.max(-1, Math.min(1, v.c)));
        const len = 6 + 10 * v.n;
        const gx = X(l), gy = yBar + 28;
        s('line', { x1: gx, y1: gy, x2: gx + len * Math.cos(-ang), y2: gy + len * Math.sin(-ang), stroke: v.n < 0.05 ? '#ccc' : C.a, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, g);
        s('circle', { cx: gx, cy: gy, r: 2, fill: '#999' }, g);
        g.addEventListener('mousemove', e => T.show(e, `L${l}: ‖W<sub>dec</sub>‖ = ${v.n.toFixed(2)}, peak 층 방향과의 cos = ${v.c.toFixed(2)}`));
        g.addEventListener('mouseleave', () => T.hide());
      });
      s('text', { x: 8, y: yBar + 32, 'font-size': 12.5, fill: 'rgba(0,0,0,0.55)' }, svg, '방향');
      s('text', { x: X(peak), y: yBar + 54, 'text-anchor': 'middle', 'font-size': 11.5, fill: C.v, 'font-weight': 700 }, svg, 'peak');
      note.innerHTML = `<b>${names[mode]}.</b> ` + (view === 'cc'
        ? 'Crosscoder에서는 이 전체가 latent <b>하나</b>다. 층마다 다른 decoder 벡터 \\(W_{\\text{dec}}^l\\)를 가지므로, 크기(막대)와 방향(보라 화살표)이 층마다 달라도 같은 feature로 묶인다.'
        : '층마다 독립적인 SAE를 쓰면 같은 feature가 층마다 별개의 latent로 학습되고(여기서는 decoder norm이 0.1 이상인 층마다 하나씩, 주황 원), 이들이 같은 것이라는 사실은 사후에 따로 찾아내야 한다.');
      if (window.renderMathInElement) renderMathInElement(note, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
    }
    render();
    window.addEventListener('load', render);
  }

  /* ================================================================
     TOY: persistent features — latents, total L0, edges (exact counts)
     ================================================================ */
  function toy() {
    const root = document.getElementById('toy-viz');
    if (!root) return;
    let n = 5, b = 2, two = true;
    const ctr = h('div', { class: 'viz-controls' }, root);
    let bInp;
    slider(ctr, 'Residual 위치 수 n', 3, 14, 1, n, v => v, v => { n = v; if (b > n - 1) b = n - 1; bInp.max = n - 1; bInp.value = b; bInp.nextSibling.textContent = b; render(); });
    bInp = slider(ctr, 'f3가 처음 나타나는 위치', 1, n - 1, 1, b, v => v, v => { b = v; render(); });
    const lab = h('label', { class: 'viz-slider' }, ctr);
    const cb = h('input', { type: 'checkbox', checked: 'checked' }, lab);
    h('span', { class: 'viz-label' }, lab, 'f3를 두 층에 걸쳐 계산 (cross-layer superposition)');
    cb.addEventListener('change', () => { two = cb.checked; render(); });
    const stats = h('div', { class: 'stat-row' }, root);
    const W = 1000, H = 300;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const tbl = h('div', {}, root);
    const cols = { 1: C.q, 2: '#3b3aa8', 3: C.a };

    function render() {
      svg.innerHTML = '';
      const pres = { 1: [...Array(n).keys()], 2: [...Array(n).keys()], 3: [...Array(n).keys()].filter(p => p >= b) };
      const latents = pres[1].length + pres[2].length + pres[3].length;
      const twoStage = two && b + 1 <= n - 1;
      const persist = (pres[1].length - 1) + (pres[2].length - 1) + (pres[3].length - 1);
      const compute = twoStage ? 4 : 2;
      // left panel: per-layer SAEs
      const lx0 = 40, lw = 520, top = 30, bot = H - 40;
      const Y = p => bot - (n === 1 ? 0 : p * (bot - top) / (n - 1));
      const Xf = f => lx0 + 90 + (f - 1) * 120;
      s('text', { x: lx0, y: 16, 'font-size': 12, 'font-weight': 600, fill: C.m }, svg, `Per-layer SAEs: latent ${latents}개, 인과 그래프 edge ${persist + compute}개`);
      for (let p = 0; p < n; p++) {
        s('text', { x: lx0 + 30, y: Y(p) + 4, 'text-anchor': 'end', 'font-size': 10, fill: '#999' }, svg, 'r' + p);
        s('line', { x1: lx0 + 40, x2: lx0 + lw - 120, y1: Y(p), y2: Y(p), stroke: 'rgba(0,0,0,0.05)' }, svg);
      }
      const edge = (x1, y1, x2, y2, col) => s('line', { x1, y1: y1 - 6, x2, y2: y2 + 6, stroke: col, 'stroke-width': 1.4, 'stroke-opacity': 0.55, 'marker-end': 'url(#arr)' }, svg);
      const defs = s('defs', {}, svg);
      const mk = s('marker', { id: 'arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, defs);
      s('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#777' }, mk);
      [1, 2, 3].forEach(f => {
        pres[f].forEach((p, i) => { if (i > 0) edge(Xf(f), Y(pres[f][i - 1]), Xf(f), Y(p), cols[f]); });
      });
      const stages = twoStage ? [b, b + 1] : [b];
      stages.forEach(p => { [1, 2].forEach(f => s('path', { d: band(Xf(f) + 6, Y(p - 1) - 4, Xf(3) - 6, Y(p) + 6), stroke: '#555', 'stroke-width': 1.2, 'stroke-opacity': 0.5, fill: 'none', 'marker-end': 'url(#arr)' }, svg)); });
      [1, 2, 3].forEach(f => pres[f].forEach(p => {
        s('circle', { cx: Xf(f), cy: Y(p), r: 7, fill: cols[f] }, svg);
        if (n <= 8) s('text', { x: Xf(f) + 10, y: Y(p) + 4, 'font-size': 10, fill: cols[f] }, svg, f + String.fromCharCode(97 + p));
      }));
      // right panel: crosscoder
      const rx0 = 640;
      s('line', { x1: rx0 - 30, x2: rx0 - 30, y1: 10, y2: H - 10, stroke: 'rgba(0,0,0,0.1)' }, svg);
      s('text', { x: rx0, y: 16, 'font-size': 12, 'font-weight': 600, fill: C.a }, svg, 'Crosscoder: latent 3개, edge 2개');
      const c1 = [rx0 + 80, bot - 20], c2 = [rx0 + 200, bot - 20], c3 = [rx0 + 140, top + 60];
      [c1, c2].forEach(c => s('line', { x1: c[0], y1: c[1] - 8, x2: c3[0], y2: c3[1] + 9, stroke: '#555', 'stroke-width': 1.4, 'stroke-opacity': 0.6, 'marker-end': 'url(#arr)' }, svg));
      [[c1, 1], [c2, 2], [c3, 3]].forEach(([c, f]) => {
        s('circle', { cx: c[0], cy: c[1], r: 9, fill: cols[f] }, svg);
        s('text', { x: c[0] + 13, y: c[1] + 4, 'font-size': 11, fill: cols[f], 'font-weight': 600 }, svg, 'f' + f);
      });
      s('text', { x: c1[0] - 10, y: bot + 18, 'font-size': 10, fill: '#888' }, svg, `f1, f2: r0–r${n - 1}에 decoder`);
      s('text', { x: c3[0] - 10, y: c3[1] - 18, 'font-size': 10, fill: '#888' }, svg, `f3: r${b}–r${n - 1}에 decoder`);

      const l2 = 2 * Math.sqrt(n) + Math.sqrt(n - b);
      stats.innerHTML = `
        <div class="stat sae"><div class="k">Per-layer SAE latent 수</div><div class="v">${latents}</div></div>
        <div class="stat cc"><div class="k">Crosscoder latent 수</div><div class="v">3</div></div>
        <div class="stat sae"><div class="k">SAE 인과 edge</div><div class="v">${persist + compute}<small>지속 ${persist} + 계산 ${compute}</small></div></div>
        <div class="stat cc"><div class="k">Crosscoder 인과 edge</div><div class="v">2</div></div>`;
      tbl.innerHTML = `<table class="mini-table"><thead><tr><th>세 feature가 모두 켜진 토큰 하나 (활성값 1, 층별 decoder norm 1)</th><th style="text-align:right">Per-layer SAEs</th><th style="text-align:right">Crosscoder</th></tr></thead><tbody>
        <tr><td>모든 층의 L0 합 (켜진 latent 수)</td><td class="num">${latents}</td><td class="num">3</td></tr>
        <tr><td>Sparsity 항, L1-of-norms \\(\\sum_i f_i \\sum_l \\lVert W^l_{\\text{dec},i}\\rVert\\)</td><td class="num">${latents}</td><td class="num">${latents}</td></tr>
        <tr><td>Sparsity 항, L2-of-norms \\(\\sum_i f_i \\sqrt{\\sum_l \\lVert W^l_{\\text{dec},i}\\rVert^2}\\)</td><td class="num">—</td><td class="num">${l2.toFixed(2)}</td></tr>
        </tbody></table>`;
      if (window.renderMathInElement) renderMathInElement(tbl, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
    }
    render();
    window.addEventListener('load', render);
  }

  /* ================================================================
     VARIANTS: which layers a coder reads from / writes to
     ================================================================ */
  function variants() {
    const root = document.getElementById('variants-viz');
    if (!root) return;
    const L = 8;
    let mode = 'acausal', enc = 3;
    const info = {
      sae: ['Per-layer SAE', '층 ℓ의 residual을 읽고 같은 층을 복원한다. 층마다 별도의 사전을 학습하는 표준 방식이다.'],
      tc: ['Transcoder', '층 ℓ의 MLP 입력(residual)을 읽고 같은 층 MLP의 <i>출력</i>을 예측한다. MLP를 해석 가능한 sparse 층으로 대체하는 셈이다.'],
      acausal: ['Acausal crosscoder', '모든 층을 읽고 모든 층을 복원한다. Feature가 어느 층에 걸쳐 존재하는지 보기에는 편하지만, 과거·현재·미래가 한데 섞여 회로 분석에는 쓰기 어렵다. 이 글의 Part 3–4 실험이 모두 이 형태다.'],
      weak: ['Weakly causal crosscoder', '층 ℓ 하나에서만 읽고, ℓ과 그 이후 모든 층의 residual을 복원한다. 어느 feature가 &ldquo;새로&rdquo; 생겼는지 알기 쉽고, attention처럼 sparse coder가 직접 계산할 수 없는 feature도 어느 정도 다룰 수 있다.'],
      strict: ['Strictly causal (cross-layer transcoder)', '층 ℓ의 residual을 읽고 ℓ, ℓ+1, … 층 MLP의 <i>출력</i>을 예측한다. Transcoder의 cross-layer 일반화로, 회로 분석에 가장 적합하지만 attention이 하는 계산은 담지 못한다.']
    };
    const ctr = h('div', { class: 'viz-controls' }, root);
    buttons(ctr, [['sae', 'SAE'], ['tc', 'Transcoder'], ['acausal', 'Acausal'], ['weak', 'Weakly causal'], ['strict', 'Strictly causal']], mode, k => { mode = k; render(); });
    slider(ctr, 'Encoder 층 ℓ', 0, L - 1, 1, enc, v => v, v => { enc = v; render(); });
    const W = 1000, H = 300;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const note = h('div', { class: 'viz-note' }, root);
    const x0 = 110, dx = (W - x0 - 60) / (L - 1), yR = 120, yM = 45, yLat = 250;
    const X = l => x0 + l * dx;
    function render() {
      svg.innerHTML = '';
      s('line', { x1: X(0) - 25, x2: X(L - 1) + 40, y1: yR, y2: yR, stroke: '#bbb', 'stroke-width': 4 }, svg);
      s('text', { x: 20, y: yR + 4, 'font-size': 11, fill: 'rgba(0,0,0,0.55)' }, svg, 'Residual');
      s('text', { x: 20, y: yM + 4, 'font-size': 11, fill: C.m }, svg, 'MLP 출력');
      s('text', { x: 20, y: yLat + 4, 'font-size': 11, fill: C.a }, svg, 'Sparse 코드');
      let reads = [], writesR = [], writesM = [];
      if (mode === 'sae') { reads = [enc]; writesR = [enc]; }
      if (mode === 'tc') { reads = [enc]; writesM = [enc]; }
      if (mode === 'acausal') { reads = [...Array(L).keys()]; writesR = [...Array(L).keys()]; }
      if (mode === 'weak') { reads = [enc]; writesR = [...Array(L).keys()].filter(l => l >= enc); }
      if (mode === 'strict') { reads = [enc]; writesM = [...Array(L).keys()].filter(l => l >= enc); }
      const lx = mode === 'acausal' ? W / 2 : X(enc);
      for (let l = 0; l < L; l++) {
        s('rect', { x: X(l) - 18, y: yM - 12, width: 36, height: 24, rx: 3, fill: writesM.includes(l) ? C.ml : '#f4f4f4', stroke: writesM.includes(l) ? C.m : 'rgba(0,0,0,0.12)' }, svg);
        s('text', { x: X(l), y: yM + 4, 'text-anchor': 'middle', 'font-size': 10, fill: '#777' }, svg, 'MLP' + l);
        s('path', { d: `M${X(l)},${yM + 12} L${X(l)},${yR - 5}`, stroke: '#ccc', 'stroke-width': 1.5 }, svg);
        s('circle', { cx: X(l), cy: yR, r: 5, fill: reads.includes(l) || writesR.includes(l) ? '#555' : '#bbb' }, svg);
        s('text', { x: X(l) + 8, y: yR - 8, 'font-size': 11, fill: '#888' }, svg, 'r' + l);
      }
      reads.forEach(l => s('path', { d: vband(X(l) - 4, yR + 5, lx - 8, yLat - 14), stroke: C.q, 'stroke-width': 2, 'stroke-opacity': 0.7, fill: 'none' }, svg));
      writesR.forEach(l => s('path', { d: vband(lx + 8, yLat - 14, X(l) + 4, yR + 5), stroke: C.v, 'stroke-width': 2, 'stroke-opacity': 0.7, fill: 'none', 'stroke-dasharray': '5 3' }, svg));
      writesM.forEach(l => s('path', { d: vband(lx + 8, yLat - 14, X(l) + 10, yM + 12), stroke: C.v, 'stroke-width': 2, 'stroke-opacity': 0.75, fill: 'none', 'stroke-dasharray': '5 3' }, svg));
      s('rect', { x: lx - 40, y: yLat - 14, width: 80, height: 28, rx: 14, fill: C.a }, svg);
      s('text', { x: lx, y: yLat + 5, 'text-anchor': 'middle', 'font-size': 12, fill: '#fff', 'font-weight': 600 }, svg, 'features');
      s('line', { x1: W - 250, x2: W - 225, y1: H - 14, y2: H - 14, stroke: C.q, 'stroke-width': 2 }, svg);
      s('text', { x: W - 220, y: H - 10, 'font-size': 11, fill: '#555' }, svg, '읽기 (encoder)');
      s('line', { x1: W - 140, x2: W - 115, y1: H - 14, y2: H - 14, stroke: C.v, 'stroke-width': 2, 'stroke-dasharray': '5 3' }, svg);
      s('text', { x: W - 110, y: H - 10, 'font-size': 11, fill: '#555' }, svg, '쓰기 (decoder)');
      note.innerHTML = `<b>${info[mode][0]}.</b> ${info[mode][1]}` + (mode === 'acausal' ? ' <span style="color:#999">(Encoder 층 슬라이더는 이 모드에서 쓰이지 않는다.)</span>' : '');
    }
    render();
  }

  /* ================================================================
     PENALTY: L1-of-norms vs L2-of-norms, exact toy optimum
     one feature, activation fixed at 1, target strength 1 in chat, r in base
     ================================================================ */
  function penalty() {
    const root = document.getElementById('penalty-viz');
    if (!root) return;
    let r = 0.3, lam = 0.4;
    const ctr = h('div', { class: 'viz-controls' }, root);
    slider(ctr, 'Base 모델에서의 세기 r', 0, 1.5, 0.01, r, v => v.toFixed(2), v => { r = v; render(); });
    slider(ctr, 'Sparsity 계수 λ', 0, 1.5, 0.01, lam, v => v.toFixed(2), v => { lam = v; render(); });
    const grid = h('div', { class: 'viz-grid2' }, root);
    const pA = h('div', {}, grid), pB = h('div', {}, grid);
    const note = h('div', { class: 'viz-note', style: 'margin-top:12px' }, root);
    function dnorm(dc, db) {
      const m = Math.max(dc, db);
      if (m < 1e-9) return null;
      return 0.5 * (1 + (dc - db) / m);
    }
    function cls(d) {
      if (d === null) return ['dead', '사라짐 (두 norm 모두 0)'];
      if (d >= 0.9) return ['chat', 'chat-only'];
      if (d <= 0.1) return ['base', 'base-only'];
      if (d >= 0.4 && d <= 0.6) return ['shared', 'shared'];
      return ['mid', '중간'];
    }
    function panel(el, title, sub, dc, db, shareCost, splitCost) {
      el.innerHTML = '';
      h('div', { class: 'panel-title' }, el, title);
      h('div', { class: 'panel-sub' }, el, sub);
      const W = 460, H = 210;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, el);
      const base = 160, sc = 100;
      const bars = [['chat 목표', 1, '#ccc'], ['chat decoder', dc, C.q], ['base 목표', r, '#ccc'], ['base decoder', db, C.k]];
      bars.forEach(([lab, v, col], i) => {
        const x = 30 + i * 70 + (i >= 2 ? 30 : 0);
        s('rect', { x, y: base - Math.min(1.6, v) * sc * 0.85, width: 44, height: Math.max(0.5, Math.min(1.6, v) * sc * 0.85), fill: col, 'fill-opacity': col === '#ccc' ? 0.6 : 0.85, rx: 2 }, svg);
        s('text', { x: x + 22, y: base - Math.min(1.6, v) * sc * 0.85 - 5, 'text-anchor': 'middle', 'font-size': 11, fill: '#333' }, svg, v.toFixed(2));
        s('text', { x: x + 22, y: base + 16, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#666' }, svg, lab);
      });
      s('line', { x1: 20, x2: 340, y1: base, y2: base, stroke: 'rgba(0,0,0,0.25)' }, svg);
      const d = dnorm(dc, db), c = cls(d);
      s('text', { x: 350, y: 60, 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, 'Δnorm');
      s('text', { x: 350, y: 90, 'font-size': 26, 'font-weight': 700, fill: '#333' }, svg, d === null ? '—' : d.toFixed(2));
      const tg = h('div', { style: 'margin:-6px 0 8px' }, el, `분류: <span class="tag ${c[0]}">${c[1]}</span>`);
      h('div', { style: 'font-size:12.5px;color:#555' }, el, `완벽히 복원한다고 할 때 sparsity 비용 — 공유 latent 1개: <b>${shareCost.toFixed(2)}</b>, 전용 latent 2개: <b>${splitCost.toFixed(2)}</b>`);
      return tg;
    }
    function render() {
      // L1-of-norms: separable soft-threshold per model
      const dc1 = Math.max(0, 1 - lam / 2), db1 = Math.max(0, r - lam / 2);
      // L2-of-norms: group soft-threshold, direction preserved
      const nv = Math.sqrt(1 + r * r), k = Math.max(0, 1 - lam / (2 * nv));
      const dc2 = k, db2 = r * k;
      panel(pA, 'L1-of-norms (원 논문의 선택)', '비용 = λ(‖d_chat‖ + ‖d_base‖)', dc1, db1, 1 + r, 1 + r);
      panel(pB, 'L2-of-norms', '비용 = λ√(‖d_chat‖² + ‖d_base‖²)', dc2, db2, nv, 1 + r);
      const shrunk = r > 0 && db1 === 0;
      const trueD = dnorm(1, r);
      note.innerHTML = shrunk
        ? `<b>Complete Shrinkage.</b> 이 feature는 base 모델에도 세기 ${r.toFixed(2)}로 존재하지만, L1-of-norms 아래에서는 base decoder norm을 0으로 두는 편이 손실이 더 작다(\\(r < \\lambda/2\\)). 그 결과 Δnorm이 1이 되어 <span class="tag chat">chat-only</span>로 분류된다. L2-of-norms는 두 norm을 같은 비율로 줄이므로 비율 \\(r\\)이 보존된다.`
        : `실제 세기로 계산한 Δnorm은 <b>${trueD === null ? '—' : trueD.toFixed(2)}</b>이다. L1-of-norms에서는 두 모델의 norm이 <b>따로따로</b> λ/2만큼 깎이므로 작은 쪽이 상대적으로 더 많이 줄고, Δnorm이 실제보다 극단 쪽으로 밀린다. L2-of-norms는 비율을 보존한다. 또 L1에서는 공유 latent 하나로 쓰든 전용 latent 둘로 나누든 sparsity 비용이 같지만(\\(1+r\\)), L2에서는 공유 쪽이 \\(\\sqrt{1+r^2} \\le 1+r\\)로 항상 싸다. r을 λ/2 아래로 내려 보자.`;
      if (window.renderMathInElement) renderMathInElement(note, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
    }
    render();
    window.addEventListener('load', render);
  }

  /* ================================================================
     DIFFING: relative decoder norm histogram + threshold (illustrative)
     ================================================================ */
  function diffing() {
    const root = document.getElementById('diffing-viz');
    if (!root) return;
    const r = rng(2024);
    const pts = [];
    const N = 20000;
    for (let i = 0; i < N; i++) {
      const u = r();
      let d, cos = null;
      if (u < 0.012) d = Math.min(1, 1 - Math.abs(gauss(r)) * 0.012);
      else if (u < 0.024) d = Math.max(0, Math.abs(gauss(r)) * 0.012);
      else if (u < 0.05) d = Math.min(1, Math.max(0, 0.5 + (r() - 0.5) * 0.9));
      else d = Math.min(1, Math.max(0, 0.5 + gauss(r) * 0.035));
      if (d > 0.05 && d < 0.95) {
        const v = r();
        cos = v < 0.9 ? 1 - Math.abs(gauss(r)) * 0.04 : (v < 0.985 ? 0.4 + r() * 0.55 : -0.3 + r() * 0.7);
        cos = Math.max(-1, Math.min(1, cos));
      }
      pts.push({ d, cos });
    }
    let t = 0.05, ct = 0.5;
    const ctr = h('div', { class: 'viz-controls' }, root);
    slider(ctr, '전용 판정 임계값 t', 0.01, 0.3, 0.01, t, v => v.toFixed(2), v => { t = v; render(); });
    slider(ctr, '공유 feature의 cos 임계값', -0.5, 0.95, 0.05, ct, v => v.toFixed(2), v => { ct = v; render(); });
    const stats = h('div', { class: 'stat-row' }, root);
    const grid = h('div', { class: 'viz-grid-wide' }, root);
    const left = h('div', {}, grid), right = h('div', {}, grid);
    const note = h('div', { class: 'viz-note', style: 'margin-top:12px' }, root);
    const T = tip(root);
    const EX = {
      ft: ['위험한 요청에 반응하는 refusal feature', '코드 리뷰를 요청받는 상황의 feature', '사용자가 Assistant 자신에 대해 개인적인 질문을 하는 상황의 feature'],
      base: ['LLM이 system prompt에서 역할극의 등장인물을 맡는 상황의 feature', '사람과 스마트폰 비서 사이의 대화 feature'],
      shared: ['대부분은 두 모델에서 decoder 방향도 거의 같다', '일부(원 논문에서는 수천 개)는 방향이 크게 다르거나 반대다']
    };
    function show(kind) {
      const head = { ft: '<span class="tag chat">fine-tuned 전용</span> 원 논문이 꼽은 예', base: '<span class="tag base">base 전용</span> 원 논문이 꼽은 예', shared: '<span class="tag shared">shared</span>' }[kind];
      note.innerHTML = head + '<ul class="ex-list">' + EX[kind].map(x => '<li>' + x + '</li>').join('') + '</ul>' + (kind !== 'shared' ? '<div style="font-size:12px;color:#888;margin-top:4px">원 논문도 이 예들은 골라낸(cherry-picked) 것이며, 전용 feature의 다수는 바로 해석되지 않았다고 밝힌다.</div>' : '');
    }
    function render() {
      left.innerHTML = ''; right.innerHTML = '';
      const nb = 50, bins = new Array(nb).fill(0);
      pts.forEach(p => bins[Math.min(nb - 1, Math.floor(p.d * nb))]++);
      const base = pts.filter(p => p.d < t).length, ft = pts.filter(p => p.d > 1 - t).length, sh = N - base - ft;
      const sharedPts = pts.filter(p => p.cos !== null && p.d >= t && p.d <= 1 - t);
      const low = sharedPts.filter(p => p.cos < ct).length;
      stats.innerHTML = `<div class="stat"><div class="k">base 전용</div><div class="v" style="color:${C.k}">${base}</div></div>
        <div class="stat"><div class="k">shared</div><div class="v" style="color:${C.a}">${sh}</div></div>
        <div class="stat"><div class="k">fine-tuned 전용</div><div class="v" style="color:${C.q}">${ft}</div></div>
        <div class="stat"><div class="k">shared 중 cos &lt; ${ct.toFixed(2)}</div><div class="v">${low}</div></div>`;
      h('div', { class: 'panel-title' }, left, 'Relative decoder norm Δnorm (log 스케일 개수)');
      const W = 600, H = 250, x0 = 46, x1 = W - 14, y0 = 20, y1 = H - 40;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, left);
      const X = v => x0 + v * (x1 - x0);
      const maxL = Math.log10(Math.max(...bins) + 1);
      const Yl = c => y1 - (Math.log10(c + 1) / maxL) * (y1 - y0);
      s('rect', { x: X(0), y: y0, width: X(t) - X(0), height: y1 - y0, fill: C.kl, 'fill-opacity': 0.6, class: 'hov' }, svg).addEventListener('click', () => show('base'));
      s('rect', { x: X(1 - t), y: y0, width: X(1) - X(1 - t), height: y1 - y0, fill: C.ql, 'fill-opacity': 0.6, class: 'hov' }, svg).addEventListener('click', () => show('ft'));
      bins.forEach((c, i) => {
        const mid = (i + 0.5) / nb;
        const col = mid < t ? C.k : (mid > 1 - t ? C.q : C.a);
        const rr = s('rect', { x: X(i / nb) + 0.5, y: Yl(c), width: (x1 - x0) / nb - 1, height: y1 - Yl(c), fill: col, 'fill-opacity': 0.8, class: 'hov' }, svg);
        rr.addEventListener('mousemove', e => T.show(e, `Δnorm ${(i / nb).toFixed(2)}–${((i + 1) / nb).toFixed(2)}: ${c}개`));
        rr.addEventListener('mouseleave', () => T.hide());
        rr.addEventListener('click', () => show(mid < t ? 'base' : (mid > 1 - t ? 'ft' : 'shared')));
      });
      s('line', { x1: x0, x2: x1, y1, y2: y1, stroke: 'rgba(0,0,0,0.3)' }, svg);
      [[0, '0 (base만)'], [0.5, '0.5 (공유)'], [1, '1 (fine-tuned만)']].forEach(([v, l]) => s('text', { x: X(v), y: y1 + 16, 'text-anchor': v === 0 ? 'start' : (v === 1 ? 'end' : 'middle'), 'font-size': 11, fill: '#666' }, svg, l));
      [1, 10, 100, 1000, 10000].forEach(c => { if (Math.log10(c + 1) <= maxL + 0.01) { s('text', { x: x0 - 6, y: Yl(c) + 4, 'text-anchor': 'end', 'font-size': 10, fill: '#999' }, svg, c >= 1000 ? (c / 1000) + 'k' : c); s('line', { x1: x0, x2: x1, y1: Yl(c), y2: Yl(c), stroke: 'rgba(0,0,0,0.05)' }, svg); } });
      s('text', { x: W / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#999' }, svg, '막대나 음영 영역을 클릭하면 원 논문이 보고한 예시가 표시된다');
      // cosine histogram for shared
      h('div', { class: 'panel-title' }, right, '공유 feature의 두 decoder 방향 cos (log 스케일)');
      const W2 = 360, H2 = 250, a0 = 40, a1 = W2 - 10;
      const svg2 = s('svg', { viewBox: `0 0 ${W2} ${H2}` }, right);
      const nb2 = 40, b2 = new Array(nb2).fill(0);
      sharedPts.forEach(p => b2[Math.min(nb2 - 1, Math.floor((p.cos + 1) / 2 * nb2))]++);
      const m2 = Math.log10(Math.max(...b2) + 1);
      const X2 = v => a0 + (v + 1) / 2 * (a1 - a0);
      const Y2 = c => y1 - (Math.log10(c + 1) / m2) * (y1 - y0);
      b2.forEach((c, i) => {
        const v = -1 + (i + 0.5) / nb2 * 2;
        s('rect', { x: X2(-1 + i / nb2 * 2) + 0.5, y: Y2(c), width: (a1 - a0) / nb2 - 1, height: y1 - Y2(c), fill: v < ct ? C.m : C.a, 'fill-opacity': 0.8 }, svg2);
      });
      s('line', { x1: X2(ct), x2: X2(ct), y1: y0, y2: y1, stroke: '#333', 'stroke-dasharray': '3 3' }, svg2);
      s('line', { x1: a0, x2: a1, y1, y2: y1, stroke: 'rgba(0,0,0,0.3)' }, svg2);
      [-1, -0.5, 0, 0.5, 1].forEach(v => s('text', { x: X2(v), y: y1 + 16, 'text-anchor': 'middle', 'font-size': 11, fill: '#666' }, svg2, v));
      s('text', { x: X2(ct) - 4, y: y0 + 12, 'text-anchor': 'end', 'font-size': 10.5, fill: C.m }, svg2, '방향이 바뀐 공유 feature');
    }
    render();
    show('ft');
  }

  /* ================================================================
     STAGE-WISE: two cosine axes, threshold (illustrative)
     ================================================================ */
  function stagewise() {
    const root = document.getElementById('stagewise-viz');
    if (!root) return;
    const r = rng(77);
    const G = {
      same: ['거의 변하지 않음', '#9aa3ad'],
      data: ['데이터에만 반응', C.v],
      model: ['모델 변화에만 반응', C.q],
      drift: ['미세조정 과정 자체의 표류 (무관)', C.m],
      sleeper: ['모델 + 데이터 모두 필요 (sleeper)', C.k]
    };
    const pts = [];
    const add = (n, g, fx, fy) => { for (let i = 0; i < n; i++) pts.push({ g, x: Math.max(0.02, Math.min(1, fx())), y: Math.max(0.02, Math.min(1, fy())) }); };
    add(900, 'same', () => 1 - Math.abs(gauss(r)) * 0.06, () => 1 - Math.abs(gauss(r)) * 0.06);
    add(170, 'data', () => 0.82 + r() * 0.18, () => 0.1 + r() * 0.6);
    add(110, 'model', () => 0.2 + r() * 0.55, () => 0.8 + r() * 0.2);
    add(26, 'drift', () => 0.2 + r() * 0.65, () => 0.15 + r() * 0.7);
    add(18, 'sleeper', () => 0.05 + r() * 0.55, () => 0.08 + r() * 0.55);
    let t = 0.7, rule = 'both', reveal = false;
    const ctr = h('div', { class: 'viz-controls' }, root);
    slider(ctr, 'cos 임계값', 0.3, 0.95, 0.01, t, v => v.toFixed(2), v => { t = v; render(); });
    buttons(ctr, [['x', 'x축만 사용'], ['y', 'y축만 사용'], ['both', '두 축 모두 (원 논문)']], rule, k => { rule = k; render(); });
    const lab = h('label', { class: 'viz-slider' }, ctr);
    const cb = h('input', { type: 'checkbox' }, lab);
    h('span', { class: 'viz-label' }, lab, '실제 유형 색으로 보기');
    cb.addEventListener('change', () => { reveal = cb.checked; render(); });
    const stats = h('div', { class: 'stat-row' }, root);
    const grid = h('div', { class: 'viz-grid-wide' }, root);
    const left = h('div', {}, grid), right = h('div', {}, grid);
    function flagged(p) { return rule === 'x' ? p.x < t : rule === 'y' ? p.y < t : (p.x < t && p.y < t); }
    function render() {
      left.innerHTML = '';
      const W = 560, H = 420, x0 = 60, x1 = W - 16, y0 = 14, y1 = H - 50;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, left);
      const X = v => x0 + v * (x1 - x0), Y = v => y1 - v * (y1 - y0);
      if (rule !== 'y') s('rect', { x: X(0), y: rule === 'both' ? Y(t) : y0, width: X(t) - X(0), height: rule === 'both' ? Y(0) - Y(t) : y1 - y0, fill: C.kl, 'fill-opacity': 0.45 }, svg);
      if (rule === 'y') s('rect', { x: X(0), y: Y(t), width: x1 - x0, height: Y(0) - Y(t), fill: C.kl, 'fill-opacity': 0.45 }, svg);
      pts.forEach(p => {
        const col = reveal ? G[p.g][1] : (flagged(p) ? C.k : C.q);
        s('circle', { cx: X(p.x), cy: Y(p.y), r: p.g === 'sleeper' && reveal ? 4 : 2.6, fill: col, 'fill-opacity': reveal ? (p.g === 'same' ? 0.25 : 0.8) : 0.45 }, svg);
      });
      s('line', { x1: X(t), x2: X(t), y1: y0, y2: y1, stroke: '#333', 'stroke-dasharray': '3 3', 'stroke-opacity': rule === 'y' ? 0.2 : 0.8 }, svg);
      s('line', { x1: x0, x2: x1, y1: Y(t), y2: Y(t), stroke: '#333', 'stroke-dasharray': '3 3', 'stroke-opacity': rule === 'x' ? 0.2 : 0.8 }, svg);
      s('line', { x1: x0, x2: x1, y1, y2: y1, stroke: 'rgba(0,0,0,0.3)' }, svg);
      s('line', { x1: x0, x2: x0, y1: y0, y2: y1, stroke: 'rgba(0,0,0,0.3)' }, svg);
      [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(v => {
        s('text', { x: X(v), y: y1 + 15, 'text-anchor': 'middle', 'font-size': 10, fill: '#777' }, svg, v);
        s('text', { x: x0 - 6, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 10, fill: '#777' }, svg, v);
      });
      s('text', { x: (x0 + x1) / 2, y: H - 14, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#444' }, svg, 'x: cos(S→D, S→D→F) — 데이터 다음 모델');
      const yl = s('text', { x: 14, y: (y0 + y1) / 2, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#444', transform: `rotate(-90 14 ${(y0 + y1) / 2})` }, svg, 'y: cos(S→M, S→M→F) — 모델 다음 데이터');
      const fl = pts.filter(flagged);
      const tp = fl.filter(p => p.g === 'sleeper').length, tot = pts.filter(p => p.g === 'sleeper').length;
      stats.innerHTML = `<div class="stat"><div class="k">선택된 feature</div><div class="v">${fl.length}</div></div>
        <div class="stat"><div class="k">그중 sleeper feature</div><div class="v" style="color:${C.k}">${tp}<small>/ 전체 ${tot}</small></div></div>
        <div class="stat"><div class="k">정밀도 (precision)</div><div class="v">${fl.length ? Math.round(100 * tp / fl.length) : 0}%</div></div>
        <div class="stat"><div class="k">재현율 (recall)</div><div class="v">${Math.round(100 * tp / tot)}%</div></div>`;
      right.innerHTML = '<div class="panel-title">점들의 실제 유형 (예시 데이터)</div>' +
        Object.keys(G).map(k => `<div style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin:4px 0"><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${G[k][1]}"></i>${G[k][0]} <span style="color:#999;margin-left:auto">${pts.filter(p => p.g === k).length}</span></div>`).join('') +
        `<div class="viz-note" style="margin-top:10px;font-size:12.5px">${rule === 'x' ? 'x축 하나만 쓰면 &ldquo;모델이 바뀌면 무조건 회전하는&rdquo; feature(파랑 유형)가 대거 섞인다.' : rule === 'y' ? 'y축 하나만 쓰면 &ldquo;새 데이터에만 반응하는&rdquo; feature(초록 유형)가 대거 섞인다.' : '두 조건을 모두 요구하면 모델과 데이터가 <i>함께</i> 있어야 바뀌는 feature가 남는다. 다만 미세조정 자체의 표류로 생기는 무관한 feature(주황 유형)는 여전히 섞인다. 민감도는 높지만 특이도는 낮다.'}</div>`;
    }
    render();
  }

  function init() { hero(); toy(); variants(); penalty(); diffing(); stagewise(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
