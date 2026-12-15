/* Interactive figures for "Transformer와 GPT-2".
   All numbers are illustrative unless stated otherwise (the GPT-2 parameter calculator is exact). */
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
  function band(x1, y1, x2, y2) {
    const mx = (x1 + x2) / 2;
    return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
  }
  function softmax(arr, T) {
    T = T || 1;
    const m = Math.max(...arr.filter(Number.isFinite));
    const ex = arr.map(v => (Number.isFinite(v) ? Math.exp((v - m) / T) : 0));
    const z = ex.reduce((a, b) => a + b, 0);
    return ex.map(v => v / z);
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
  const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '−∞');

  /* ================================================================
     HERO: one pass through a GPT-2 block
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const toks = ['The', 'cat', 'sat', 'on', 'the'];
    const A = [
      [1],
      [0.42, 0.58],
      [0.14, 0.62, 0.24],
      [0.08, 0.18, 0.52, 0.22],
      [0.07, 0.12, 0.18, 0.45, 0.18]
    ];
    const next = [['mat', 0.38], ['floor', 0.17], ['bed', 0.12], ['couch', 0.08], ['table', 0.06]];
    const W = 1000, H = 430;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const T = tip(root);
    const r = rng(7);
    const rowY = i => 92 + i * 62;
    const cell = 26, mx0 = 478, my0 = 150;
    const colX = j => mx0 + j * cell + cell / 2;
    const rowC = i => my0 + i * cell + cell / 2;

    // block frame
    s('rect', { x: 186, y: 34, width: 662, height: 352, rx: 10, fill: 'rgba(0,0,0,0.012)', stroke: 'rgba(0,0,0,0.13)', 'stroke-dasharray': '4 4' }, svg);
    s('text', { x: 200, y: 54, 'font-size': 12, fill: 'rgba(0,0,0,0.55)', 'font-weight': 600 }, svg, 'Transformer Block');
    s('text', { x: 835, y: 54, 'font-size': 12, fill: 'rgba(0,0,0,0.45)', 'text-anchor': 'end' }, svg, '× 12 layers (GPT-2 Small)');

    const gBands = s('g', {}, svg);
    const gTop = s('g', {}, svg);

    function vec(g, x, y, n, w, hgt, color, cls, seed) {
      const rr = rng(seed);
      for (let c = 0; c < n; c++) {
        s('rect', { x: x + c * w, y: y - hgt / 2, width: w - 1, height: hgt, fill: color, 'fill-opacity': 0.25 + 0.75 * rr(), class: cls, rx: 1 }, g);
      }
    }
    function addBand(d, color, width, cls) {
      return s('path', { d, stroke: color, 'stroke-width': width, 'stroke-opacity': 0.28, class: 'band hl ' + cls }, gBands);
    }

    toks.forEach((t, i) => {
      const y = rowY(i);
      const cls = 'r' + i;
      const g = s('g', { class: 'hl ' + cls, style: 'cursor:pointer' }, gTop);
      s('text', { x: 62, y: y + 4, 'text-anchor': 'end', 'font-size': 14, fill: '#222' }, g, t);
      vec(g, 72, y, 8, 9, 18, C.e, '', 11 + i);
      // QKV
      [['Q', C.q, -18], ['K', C.k, 0], ['V', C.v, 18]].forEach(([lab, col, dy], qi) => {
        s('text', { x: 206, y: y + dy + 4, 'text-anchor': 'end', 'font-size': 10, fill: col, 'font-weight': 700 }, g, lab);
        vec(g, 212, y + dy, 6, 8, 12, col, '', 100 + i * 3 + qi);
        addBand(band(144, y, 212, y + dy), col, 9, cls);
      });
      g.addEventListener('mouseenter', () => focus([i], [i]));
      g.addEventListener('mouseleave', unfocus);
      // Q band -> matrix row, K band -> column top, V band -> column bottom
      addBand(band(260, y - 18, 430, rowC(i)), C.q, 8, cls);
      addBand(`M260,${y} C${(260 + colX(i)) / 2},${y} ${colX(i)},70 ${colX(i)},${my0 - 26}`, C.k, 8, 'c' + i);
      addBand(`M260,${y + 18} C${(260 + colX(i)) / 2},${y + 18} ${colX(i)},${H - 40} ${colX(i)},${my0 + 5 * cell + 26}`, C.v, 8, 'c' + i);
      // out
      const yo = rowY(i);
      addBand(band(mx0 + 5 * cell + 4, rowC(i), 652, yo), C.a, 8, cls);
      vec(s('g', { class: 'hl ' + cls }, gTop), 652, yo, 6, 8, 14, C.a, '', 300 + i);
      addBand(band(700, yo, 736, yo), C.m, 10, cls);
      vec(s('g', { class: 'hl ' + cls }, gTop), 736, yo, 12, 8, 14, C.m, '', 400 + i);
    });

    // matrix labels
    toks.forEach((t, i) => {
      s('text', { x: mx0 - 8, y: rowC(i) + 4, 'text-anchor': 'end', 'font-size': 11, fill: C.q, class: 'hl r' + i }, gTop, t);
      s('text', { x: colX(i), y: my0 - 10, 'text-anchor': 'middle', 'font-size': 11, fill: C.k, class: 'hl c' + i }, gTop, t);
    });
    s('text', { x: mx0 + 2.5 * cell, y: my0 - 40, 'text-anchor': 'middle', 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, gTop, 'Key →');
    s('text', { x: mx0 - 8, y: my0 - 10, 'text-anchor': 'end', 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, gTop, 'Query ↓');
    // matrix cells
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const x = mx0 + j * cell, y = my0 + i * cell;
      if (j > i) {
        s('rect', { x: x + 2, y: y + 2, width: cell - 4, height: cell - 4, fill: '#f3f3f3', rx: 3, class: 'hl r' + i + ' c' + j }, gTop);
        continue;
      }
      const w = A[i][j];
      const g = s('g', { class: 'hl r' + i + ' c' + j, style: 'cursor:pointer' }, gTop);
      s('rect', { x: x + 2, y: y + 2, width: cell - 4, height: cell - 4, fill: '#fff', stroke: 'rgba(0,0,0,0.06)', rx: 3 }, g);
      s('circle', { cx: x + cell / 2, cy: y + cell / 2, r: 2 + 9 * Math.sqrt(w), fill: C.a, 'fill-opacity': 0.35 + 0.65 * w }, g);
      g.addEventListener('mousemove', e => T.show(e, `<b>${toks[i]}</b> → <b>${toks[j]}</b> : ${w.toFixed(2)}`));
      g.addEventListener('mouseenter', () => focus([i], [j]));
      g.addEventListener('mouseleave', () => { T.hide(); unfocus(); });
    }
    s('text', { x: mx0 + 2.5 * cell, y: my0 + 5 * cell + 18, 'text-anchor': 'middle', 'font-size': 10, fill: 'rgba(0,0,0,0.4)' }, gTop, 'causal mask: 미래(오른쪽 위)는 볼 수 없음');

    // next token panel
    const px = 872, py = 140;
    addBand(band(832, rowY(4), px - 4, py + 50), C.a, 10, 'r4');
    s('text', { x: px, y: py - 16, 'font-size': 12, 'font-weight': 600, fill: '#222' }, gTop, 'Next token');
    next.forEach(([t, p], k) => {
      const y = py + k * 22;
      s('text', { x: px + 40, y: y + 11, 'text-anchor': 'end', 'font-size': 12, fill: k ? '#555' : C.a, 'font-weight': k ? 400 : 700 }, gTop, t);
      s('rect', { x: px + 46, y: y + 2, width: 80, height: 12, fill: '#f1f1f1', rx: 2 }, gTop);
      s('rect', { x: px + 46, y: y + 2, width: 80 * p / 0.38, height: 12, fill: C.a, 'fill-opacity': k ? 0.45 : 0.9, rx: 2 }, gTop);
      s('text', { x: px + 130, y: y + 12, 'font-size': 10, fill: '#777' }, gTop, Math.round(p * 100) + '%');
    });
    s('text', { x: px, y: py + 5 * 22 + 16, 'font-size': 10, fill: 'rgba(0,0,0,0.45)' }, gTop, 'LayerNorm → Unembedding');
    s('text', { x: px, y: py + 5 * 22 + 30, 'font-size': 10, fill: 'rgba(0,0,0,0.45)' }, gTop, '→ Softmax (50,257개 중)');

    // stage labels
    [['Tokens', 40], ['Embedding', 108], ['Q · K · V', 236], ['Masked Self-Attention', mx0 + 2.5 * cell], ['Out', 676], ['MLP', 784], ['Probabilities', 930]]
      .forEach(([t, x]) => s('text', { x, y: H - 12, 'text-anchor': 'middle', 'font-size': 11.5, fill: 'rgba(0,0,0,0.55)', 'font-weight': 600 }, svg, t));

    function focus(rows, cols) {
      root.classList.add('focus');
      root.querySelectorAll('.hl').forEach(el => {
        const on = rows.some(i => el.classList.contains('r' + i)) || cols.some(j => el.classList.contains('c' + j));
        el.classList.toggle('on', on);
      });
    }
    function unfocus() {
      root.classList.remove('focus');
      root.querySelectorAll('.hl.on').forEach(el => el.classList.remove('on'));
    }
  }

  /* ================================================================
     Scaled dot-product attention, step by step
     ================================================================ */
  function attention() {
    const root = document.getElementById('attn-viz');
    if (!root) return;
    const toks = ['The', 'cat', 'sat', 'on', 'the'];
    const Q = [[0.8, 0.1, 0.0, 0.2], [0.6, 0.9, -0.1, 0.0], [0.1, 1.3, 0.4, -0.2], [-0.1, 0.4, 1.2, 0.3], [0.2, -0.1, 0.5, 1.3]];
    const K = [[1.0, 0.2, -0.5, 0.1], [0.3, 1.2, 0.4, -0.2], [-0.2, 0.5, 1.1, 0.3], [0.1, -0.3, 0.6, 1.0], [0.9, 0.1, -0.2, 0.4]];
    const V = [[0.5, -0.2, 0.1, 0.9], [1.1, 0.3, -0.4, 0.2], [-0.3, 1.0, 0.6, 0.1], [0.2, 0.4, 1.2, -0.5], [0.6, -0.1, 0.3, 0.7]];
    const dk = 4;
    const raw = Q.map(q => K.map(k => q.reduce((a, v, i) => a + v * k[i], 0)));
    const scaled = raw.map(r => r.map(v => v / Math.sqrt(dk)));
    const masked = scaled.map((r, i) => r.map((v, j) => (j > i ? -Infinity : v)));
    const attn = masked.map(r => softmax(r));
    const out = attn.map(a => [0, 1, 2, 3].map(c => a.reduce((acc, w, j) => acc + w * V[j][c], 0)));

    const steps = [
      { name: '① Q · Kᵀ', formula: 'S = QK^\\top', text: '각 Query 벡터와 각 Key 벡터의 내적을 계산한다. 값이 클수록 &ldquo;이 Query가 찾는 정보를 이 Key가 가지고 있다&rdquo;는 뜻이다. 칸에 마우스를 올려 내적을 확인해 보자.' },
      { name: '② ÷ √dₖ', formula: 'S / \\sqrt{d_k}', text: '내적을 \\(\\sqrt{d_k}=2\\)로 나눈다. 차원이 커지면 내적의 분산도 커져 Softmax가 한 칸에 쏠리므로, 그 크기를 일정하게 맞춰 주는 단계다. GPT-2 Small에서는 \\(\\sqrt{64}=8\\)로 나눈다.' },
      { name: '③ Mask', formula: 'S + M, \\; M_{ij}=-\\infty \\;(j>i)', text: '자기보다 뒤(미래)에 있는 토큰의 점수를 \\(-\\infty\\)로 만든다. 그래서 &ldquo;sat&rdquo;은 &ldquo;on&rdquo;과 &ldquo;the&rdquo;를 볼 수 없다. 이것이 Causal(Decoder) Attention이다.' },
      { name: '④ Softmax', formula: 'A = \\mathrm{softmax}(S + M)', text: '각 행을 Softmax로 정규화해 합이 1인 가중치로 만든다. \\(-\\infty\\)였던 칸은 0이 된다. 예시에서 &ldquo;sat&rdquo;은 주어인 &ldquo;cat&rdquo;을, &ldquo;on&rdquo;은 동사 &ldquo;sat&rdquo;을 가장 많이 본다.' },
      { name: '⑤ A · V', formula: '\\mathrm{Out} = AV', text: '가중치로 Value 벡터들을 섞는다. 각 위치의 출력은 &ldquo;자신이 주목한 토큰들의 Value를 가중 평균한 것&rdquo;이다. 출력 칸에 마우스를 올리면 어떤 Value들이 섞였는지 볼 수 있다.' }
    ];
    let step = 0;

    const ctr = h('div', { class: 'viz-controls' }, root);
    const dots = h('div', { class: 'step-dots' }, ctr);
    const btns = steps.map((st, i) => {
      const b = h('button', { class: 'viz-btn' }, dots, st.name);
      b.onclick = () => { step = i; render(); };
      return b;
    });
    const nextBtn = h('button', { class: 'viz-btn primary', style: 'margin-left:auto' }, ctr, '다음 단계 →');
    nextBtn.onclick = () => { step = (step + 1) % steps.length; render(); };

    const formula = h('div', { class: 'attn-formula' }, root);
    const grid = h('div', { class: 'attn-grid' }, root);
    const note = h('div', { class: 'viz-note', style: 'margin-top:12px' }, root);

    function colorFor(kind, v, maxAbs) {
      if (kind === 'prob') return `rgba(125,91,208,${0.06 + 0.9 * v})`;
      const base = { q: [74, 127, 224], k: [224, 96, 90], v: [60, 154, 95], s: [125, 91, 208], o: [125, 91, 208] }[kind];
      const a = Math.min(1, Math.abs(v) / maxAbs);
      if (v < 0) return `rgba(150,150,150,${0.08 + 0.45 * a})`;
      return `rgba(${base[0]},${base[1]},${base[2]},${0.08 + 0.7 * a})`;
    }
    function matrix(parent, title, data, kind, rowLabels, colLabels, id, opts) {
      opts = opts || {};
      const wrap = h('div', { class: 'mat', id }, parent);
      h('div', { class: 'title' }, wrap, title);
      const tbl = h('table', {}, wrap);
      if (colLabels) {
        const tr = h('tr', {}, tbl);
        h('th', {}, tr, '');
        colLabels.forEach(c => h('th', {}, tr, c));
      }
      const maxAbs = Math.max(...data.flat().filter(Number.isFinite).map(Math.abs)) || 1;
      const cells = [];
      data.forEach((row, i) => {
        const tr = h('tr', {}, tbl);
        h('th', { style: 'text-align:right' }, tr, rowLabels ? rowLabels[i] : '');
        cells.push(row.map((v, j) => {
          const td = h('td', {}, tr, opts.blank ? '' : fmt(v));
          if (!Number.isFinite(v)) td.classList.add('masked');
          else td.style.background = colorFor(kind, v, maxAbs);
          if (opts.hover) {
            td.addEventListener('mouseenter', () => opts.hover(i, j, true));
            td.addEventListener('mouseleave', () => opts.hover(i, j, false));
          }
          return td;
        }));
      });
      return { wrap, cells };
    }

    function render() {
      btns.forEach((b, i) => b.classList.toggle('active', i === step));
      formula.innerHTML = tex(steps[step].formula);
      note.innerHTML = steps[step].text;
      if (window.renderMathInElement) renderMathInElement(note, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
      grid.innerHTML = '';
      const dimLabels = ['d₁', 'd₂', 'd₃', 'd₄'];
      // row 1: [blank] [K^T] [blank] [blank]
      h('div', {}, grid);
      const KT = K[0].map((_, c) => K.map(r => r[c]));
      const kMat = matrix(grid, '<b style="color:var(--k)">Kᵀ</b> (Key, 4 × 5)', KT, 'k', dimLabels, toks, 'm-k');
      h('div', {}, grid); h('div', {}, grid);
      // row 2: Q, S, V, Out
      const qMat = matrix(grid, '<b style="color:var(--q)">Q</b> (Query, 5 × 4)', Q, 'q', toks, dimLabels, 'm-q');
      let data, kind, title;
      if (step === 0) { data = raw; kind = 's'; title = '<b>QKᵀ</b> 점수'; }
      else if (step === 1) { data = scaled; kind = 's'; title = '<b>QKᵀ / √dₖ</b>'; }
      else if (step === 2) { data = masked; kind = 's'; title = '<b>+ Mask</b>'; }
      else { data = attn; kind = 'prob'; title = '<b>A</b> = softmax (각 행의 합 = 1)'; }
      const sMat = matrix(grid, title, data, kind, toks, toks, 'm-s', { hover: hoverS });
      const vMat = matrix(grid, '<b style="color:var(--v)">V</b> (Value, 5 × 4)', V, 'v', toks, dimLabels, 'm-v');
      const oMat = matrix(grid, '<b style="color:var(--attn)">Out = AV</b>', out, 'o', toks, dimLabels, 'm-o', { hover: hoverO });
      if (step < 4) { vMat.wrap.classList.add('dim'); oMat.wrap.classList.add('dim'); }
      if (step >= 4) { qMat.wrap.classList.add('dim'); kMat.wrap.classList.add('dim'); }

      function hoverS(i, j, on) {
        sMat.cells[i][j].classList.toggle('hl-cell', on);
        if (step < 4) {
          qMat.cells[i].forEach(c => c.classList.toggle('hl-cell', on));
          kMat.cells.forEach(r => r[j].classList.toggle('hl-cell', on));
        } else {
          vMat.cells[j].forEach(c => c.classList.toggle('hl-cell', on));
        }
        if (!on) { note.innerHTML = steps[step].text; if (window.renderMathInElement) renderMathInElement(note, { delimiters: [{ left: '\\(', right: '\\)', display: false }] }); return; }
        const prod = Q[i].map((v, c) => `(${fmt(v, 1)}×${fmt(K[j][c], 1)})`).join(' + ');
        let msg = `<b>${toks[i]}</b>(Query) → <b>${toks[j]}</b>(Key): `;
        if (step === 0) msg += `<span class="mono">q·k = ${prod} = ${fmt(raw[i][j])}</span>`;
        else if (step === 1) msg += `<span class="mono">${fmt(raw[i][j])} / √4 = ${fmt(scaled[i][j])}</span>`;
        else if (step === 2) msg += j > i ? `<b>미래 토큰</b>이므로 점수를 <span class="mono">−∞</span>로 지운다.` : `<span class="mono">${fmt(scaled[i][j])}</span> (과거·현재 토큰이므로 그대로 유지)`;
        else {
          const den = masked[i].filter(Number.isFinite).map(v => `e^${fmt(v)}`).join(' + ');
          msg += j > i ? '마스크된 칸이므로 가중치는 정확히 0.' : `<span class="mono">e^${fmt(masked[i][j])} / (${den}) = ${fmt(attn[i][j], 3)}</span>`;
        }
        note.innerHTML = msg;
      }
      function hoverO(i, c, on) {
        oMat.cells[i][c].classList.toggle('hl-cell', on);
        sMat.cells[i].forEach(x => x.classList.toggle('hl-cell', on));
        vMat.cells.forEach(r => r[c].classList.toggle('hl-cell', on));
        if (!on) { note.innerHTML = steps[step].text; return; }
        const terms = attn[i].map((w, j) => (w > 0 ? `${fmt(w)}×${fmt(V[j][c], 1)}` : null)).filter(Boolean).join(' + ');
        note.innerHTML = `<b>${toks[i]}</b>의 출력 ${c + 1}번째 차원 = <span class="mono">Σⱼ aᵢⱼ vⱼ = ${terms} = ${fmt(out[i][c])}</span>`;
      }
    }
    render();
  }

  /* ================================================================
     Attention head patterns (IOI sentence)
     ================================================================ */
  function heads() {
    const root = document.getElementById('heads-viz');
    if (!root) return;
    const toks = ['When', 'Mary', 'and', 'John', 'went', 'to', 'the', 'store', ',', 'John', 'gave', 'a', 'drink', 'to'];
    const n = toks.length;
    function norm(rowFn) {
      return toks.map((_, i) => {
        const r = toks.map((_, j) => (j <= i ? rowFn(i, j) : 0));
        const z = r.reduce((a, b) => a + b, 0);
        return r.map(v => v / z);
      });
    }
    const HEADS = {
      prev: {
        name: 'Previous-Token Head', color: '#4a7fe0',
        desc: '각 토큰이 <b>바로 앞 토큰</b>을 본다. 단순하지만 매우 흔한 Head로, &ldquo;내 앞에 무엇이 있었는가&rdquo;라는 정보를 Residual Stream에 써 넣는다. Induction Head가 동작하려면 이 정보가 먼저 필요하다.',
        W: norm((i, j) => (i === 0 ? 1 : j === i - 1 ? 0.85 : j === i ? 0.1 : 0.05 / i))
      },
      dup: {
        name: 'Duplicate-Token Head', color: '#e0605a',
        desc: '현재 토큰과 <b>같은 토큰이 앞에 나왔는지</b> 찾는다. 두 번째 &ldquo;John&rdquo;은 첫 번째 &ldquo;John&rdquo;을, 두 번째 &ldquo;to&rdquo;는 첫 번째 &ldquo;to&rdquo;를 본다. IOI 회로에서는 &ldquo;John이 반복되었다&rdquo;는 신호를 만드는 데 쓰인다.',
        W: norm((i, j) => {
          const dup = toks.findIndex((t, k) => k < i && t === toks[i]);
          if (dup >= 0) return j === dup ? 0.85 : j === 0 ? 0.08 : 0.07 / i;
          return j === 0 ? 0.7 : j === i ? 0.25 : 0.05 / Math.max(1, i);
        })
      },
      ind: {
        name: 'Induction Head', color: '#3c9a5f',
        desc: '&ldquo;A B … A&rdquo; 패턴에서 두 번째 A가 <b>첫 번째 A 바로 다음 토큰(B)</b>을 본다. 두 번째 &ldquo;John&rdquo;은 첫 &ldquo;John&rdquo; 다음의 &ldquo;went&rdquo;를, 두 번째 &ldquo;to&rdquo;는 &ldquo;the&rdquo;를 본다. 앞에서 본 패턴을 이어 쓰게 해 주는 In-Context Learning의 핵심 메커니즘이다.',
        W: norm((i, j) => {
          const dup = toks.findIndex((t, k) => k < i - 1 && t === toks[i]);
          if (dup >= 0) return j === dup + 1 ? 0.8 : j === 0 ? 0.12 : 0.08 / i;
          return j === 0 ? 0.8 : j === i ? 0.15 : 0.05 / Math.max(1, i);
        })
      },
      mover: {
        name: 'Name Mover Head', color: '#c98a3c',
        desc: '마지막 &ldquo;to&rdquo; 위치에서 <b>반복되지 않은 이름 Mary</b>를 강하게 보고, 그 정보를 출력 쪽으로 옮겨 다음 토큰을 &ldquo;Mary&rdquo;로 만든다. 앞선 Head들이 &ldquo;John은 이미 나왔다&rdquo;는 신호로 John에 대한 주목을 억제해 둔 덕분이다.',
        W: norm((i, j) => {
          if (i === n - 1) return j === 1 ? 0.75 : j === 3 || j === 9 ? 0.06 : j === 0 ? 0.08 : 0.05 / i;
          return j === 0 ? 0.85 : 0.15 / (i + 1);
        })
      },
      sink: {
        name: 'Attention Sink', color: '#8d96a3',
        desc: '대부분의 주목을 <b>첫 번째 토큰</b>에 쏟는 Head. 볼 것이 마땅치 않을 때 Softmax의 합 1을 &ldquo;버릴 곳&rdquo;으로 첫 토큰을 쓰는 현상으로, 여러 LLM에서 공통적으로 관찰된다(Xiao et al., 2023).',
        W: norm((i, j) => (j === 0 ? 0.85 : 0.15 / (i + 1)))
      }
    };
    let cur = 'prev', hover = null;

    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'Head');
    const btns = {};
    Object.keys(HEADS).forEach(k => {
      btns[k] = h('button', { class: 'viz-btn' }, ctr, HEADS[k].name);
      btns[k].onclick = () => { cur = k; render(); };
    });
    const wrap = h('div', { class: 'heads-wrap' }, root);
    const left = h('div', {}, wrap);
    const right = h('div', { class: 'heads-desc' }, wrap);
    const svg = s('svg', { viewBox: '0 0 640 360' }, left);
    const T = tip(root);
    const rowH = 23, y0 = 30;
    const yOf = i => y0 + i * rowH;

    function render() {
      Object.keys(btns).forEach(k => btns[k].classList.toggle('active', k === cur));
      const H = HEADS[cur];
      svg.innerHTML = '';
      s('text', { x: 110, y: 14, 'text-anchor': 'end', 'font-size': 10, fill: 'rgba(0,0,0,0.45)' }, svg, 'Query (현재 위치)');
      s('text', { x: 230, y: 14, 'font-size': 10, fill: 'rgba(0,0,0,0.45)' }, svg, 'Key (보는 위치)');
      const lines = s('g', {}, svg);
      for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
        const w = H.W[i][j];
        if (w < 0.02) continue;
        const show = hover === null || hover === i;
        s('path', {
          d: band(118, yOf(i), 222, yOf(j)), fill: 'none', stroke: H.color,
          'stroke-width': 1 + 7 * w, 'stroke-opacity': show ? (hover === null ? 0.12 + 0.5 * w : 0.25 + 0.75 * w) : 0.03
        }, lines);
      }
      toks.forEach((t, i) => {
        const g = s('g', { style: 'cursor:pointer' }, svg);
        s('rect', { x: 20, y: yOf(i) - 10, width: 95, height: 20, fill: hover === i ? H.color : 'transparent', 'fill-opacity': 0.12, rx: 3 }, g);
        s('text', { x: 110, y: yOf(i) + 4, 'text-anchor': 'end', 'font-size': 12.5, fill: '#222', 'font-weight': hover === i ? 700 : 400 }, g, t);
        g.addEventListener('mouseenter', () => { hover = i; render(); });
        g.addEventListener('mouseleave', () => { hover = null; render(); });
        const wt = hover !== null ? H.W[hover][i] : 0;
        s('text', { x: 228, y: yOf(i) + 4, 'font-size': 12.5, fill: '#222', 'font-weight': hover !== null && wt > 0.3 ? 700 : 400, opacity: hover !== null && i > hover ? 0.25 : 1 }, svg, t);
      });
      // heatmap
      const hx = 360, cs = 18.5;
      s('text', { x: hx, y: 14, 'font-size': 10, fill: 'rgba(0,0,0,0.45)' }, svg, 'Attention 행렬 (행 = Query, 열 = Key)');
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const w = j <= i ? H.W[i][j] : 0;
        const r = s('rect', {
          x: hx + j * cs, y: y0 - 10 + i * cs * (rowH / cs) * (cs / rowH), width: cs - 1.5, height: cs - 1.5,
          fill: j > i ? '#f4f4f4' : H.color, 'fill-opacity': j > i ? 1 : 0.04 + 0.96 * w, rx: 2,
          stroke: hover === i ? '#222' : 'none', 'stroke-width': 0.8
        }, svg);
        r.setAttribute('y', 22 + i * cs);
        if (j <= i) {
          r.addEventListener('mousemove', e => T.show(e, `${toks[i]} → ${toks[j]}: ${w.toFixed(2)}`));
          r.addEventListener('mouseleave', () => T.hide());
        }
      }
      right.innerHTML = `<h5 style="color:${H.color}">${H.name}</h5><p>${H.desc}</p>` +
        (hover !== null ? `<p><b>${toks[hover]}</b> (위치 ${hover})이 가장 많이 보는 토큰: <b>${toks[H.W[hover].indexOf(Math.max(...H.W[hover]))]}</b> (${Math.max(...H.W[hover]).toFixed(2)})</p>` :
          '<p style="color:rgba(0,0,0,0.45)">왼쪽 열의 토큰에 마우스를 올려 보세요.</p>');
    }
    render();
  }

  /* ================================================================
     GPT-2 block anatomy
     ================================================================ */
  function block() {
    const root = document.getElementById('block-viz');
    if (!root) return;
    const d = 768;
    const INFO = {
      res: { t: 'Residual Stream', c: '#555', shape: 'x : [n, 768]', p: '모든 층이 읽고 쓰는 공용 통로. 각 부품은 이 스트림을 읽어 계산한 결과를 <b>더해</b> 넣는다. 덧셈만 하므로 정보와 기울기가 층을 건너 그대로 흐를 수 있다.', n: 0 },
      ln1: { t: 'LayerNorm ①', c: '#888', shape: 'γ, β : [768] × 2', p: '각 토큰 벡터를 평균 0, 분산 1로 정규화한 뒤 학습 가능한 γ, β로 스케일·이동한다. Pre-LN에서는 Attention의 <b>입력</b>만 정규화하고 Residual Stream 자체는 건드리지 않는다.', n: 2 * d },
      attn: { t: 'Masked Multi-Head Attention', c: '#7d5bd0', shape: 'W_QKV : [768, 2304],  W_O : [768, 768]', p: '12개의 Head가 각각 64차원의 Q, K, V를 만들어 Causal Attention을 수행하고, 결과를 이어 붙여 W_O로 섞는다. 토큰 <b>사이</b>에서 정보를 옮기는 유일한 부품이다.', n: 4 * d * d + 4 * d },
      add1: { t: 'Residual Add ⊕', c: '#555', shape: 'x ← x + Attn(LN(x))', p: 'Attention의 출력을 Residual Stream에 더한다. 파라미터는 없다.', n: 0 },
      ln2: { t: 'LayerNorm ②', c: '#888', shape: 'γ, β : [768] × 2', p: 'MLP 입력을 정규화한다.', n: 2 * d },
      mlp: { t: 'MLP (Feed-Forward)', c: '#c98a3c', shape: '[768] → [3072] → GELU → [768]', p: '각 토큰 벡터를 <b>독립적으로</b> 4배 넓은 공간으로 펼쳤다가 다시 접는다. Block 파라미터의 약 2/3를 차지하며, 사실·패턴과 같은 지식이 많이 저장되는 곳으로 알려져 있다.', n: 8 * d * d + 5 * d },
      add2: { t: 'Residual Add ⊕', c: '#555', shape: 'x ← x + MLP(LN(x))', p: 'MLP의 출력을 Residual Stream에 더한다. 이 결과가 다음 Block의 입력이 된다.', n: 0 }
    };
    let mode = 'pre', sel = 'attn';
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'Normalization');
    const bPre = h('button', { class: 'viz-btn' }, ctr, 'Pre-LN (GPT-2)');
    const bPost = h('button', { class: 'viz-btn' }, ctr, 'Post-LN (원래 Transformer)');
    bPre.onclick = () => { mode = 'pre'; render(); };
    bPost.onclick = () => { mode = 'post'; render(); };
    const wrap = h('div', { class: 'block-wrap' }, root);
    const svg = s('svg', { viewBox: '0 0 420 520', style: 'max-width:420px;margin:0 auto' }, wrap);
    const card = h('div', { class: 'info-card viz-note' }, wrap);

    function comp(key, x, y, w, hgt, label, fill, stroke) {
      const g = s('g', { class: 'comp' + (sel === key ? ' sel' : '') }, svg);
      s('rect', { x, y, width: w, height: hgt, rx: 6, fill, stroke, 'stroke-width': 1.2 }, g);
      s('text', { x: x + w / 2, y: y + hgt / 2 + 4, 'text-anchor': 'middle', 'font-size': 12, fill: '#222', 'font-weight': 600 }, g, label);
      g.addEventListener('mouseenter', () => { sel = key; render(); });
      g.addEventListener('click', () => { sel = key; render(); });
      return g;
    }
    function plus(key, x, y) {
      const g = s('g', { class: 'comp' + (sel === key ? ' sel' : '') }, svg);
      s('circle', { cx: x, cy: y, r: 11, fill: '#fff', stroke: '#444', 'stroke-width': sel === key ? 2.5 : 1.4 }, g);
      s('text', { x, y: y + 5, 'text-anchor': 'middle', 'font-size': 16, fill: '#222' }, g, '+');
      g.addEventListener('mouseenter', () => { sel = key; render(); });
    }
    function arrow(path, color, w) {
      s('path', { d: path, fill: 'none', stroke: color || '#666', 'stroke-width': w || 1.6, 'marker-end': 'url(#arr)' }, svg);
    }

    function render() {
      bPre.classList.toggle('active', mode === 'pre');
      bPost.classList.toggle('active', mode === 'post');
      svg.innerHTML = '';
      const defs = s('defs', {}, svg);
      const mk = s('marker', { id: 'arr', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, defs);
      s('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#666' }, mk);
      const RX = 110;
      // residual stream
      const resG = s('g', { class: 'comp' + (sel === 'res' ? ' sel' : ''), style: 'cursor:pointer' }, svg);
      s('line', { x1: RX, y1: 500, x2: RX, y2: 30, stroke: '#bbb', 'stroke-width': 14, 'stroke-linecap': 'round', opacity: sel === 'res' ? 0.9 : 0.45 }, resG);
      resG.addEventListener('mouseenter', () => { sel = 'res'; render(); });
      s('text', { x: RX, y: 516, 'text-anchor': 'middle', 'font-size': 11, fill: '#555' }, svg, '입력 x (이전 Block에서)');
      s('text', { x: RX, y: 18, 'text-anchor': 'middle', 'font-size': 11, fill: '#555' }, svg, '출력 → 다음 Block');
      s('text', { x: RX - 14, y: 270, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#777', transform: `rotate(-90 ${RX - 14} 270)` }, svg, 'Residual Stream');

      if (mode === 'pre') {
        // branch 1
        arrow(`M${RX + 7},460 L250,460 L250,436`);
        comp('ln1', 200, 406, 100, 28, 'LayerNorm', '#f2f2f2', '#999');
        arrow('M250,406 L250,384');
        comp('attn', 180, 334, 140, 48, 'Masked MHA', C.al, C.a);
        arrow(`M250,334 L250,300 L${RX + 13},300`);
        plus('add1', RX, 300);
        // branch 2
        arrow(`M${RX + 7},250 L250,250 L250,226`);
        comp('ln2', 200, 196, 100, 28, 'LayerNorm', '#f2f2f2', '#999');
        arrow('M250,196 L250,174');
        comp('mlp', 180, 124, 140, 48, 'MLP (GELU, 4d)', C.ml, C.m);
        arrow(`M250,124 L250,90 L${RX + 13},90`);
        plus('add2', RX, 90);
      } else {
        arrow(`M${RX + 7},470 L250,470 L250,424`);
        comp('attn', 180, 374, 140, 48, 'Masked MHA', C.al, C.a);
        arrow(`M250,374 L250,340 L${RX + 13},340`);
        plus('add1', RX, 340);
        comp('ln1', RX - 50, 286, 100, 28, 'LayerNorm', '#f2f2f2', '#999');
        arrow(`M${RX + 7},250 L250,250 L250,204`);
        comp('mlp', 180, 154, 140, 48, 'MLP (GELU, 4d)', C.ml, C.m);
        arrow(`M250,154 L250,120 L${RX + 13},120`);
        plus('add2', RX, 120);
        comp('ln2', RX - 50, 66, 100, 28, 'LayerNorm', '#f2f2f2', '#999');
      }
      const I = INFO[sel];
      card.innerHTML = `<h5 style="color:${I.c}">${I.t}</h5><div class="shape">${I.shape}</div><p>${I.p}</p>` +
        `<p style="color:rgba(0,0,0,0.55);font-size:12px">GPT-2 Small 기준 파라미터: <b>${I.n.toLocaleString()}</b>개 (Block 하나)</p>` +
        (mode === 'post' ? '<p style="font-size:12px;color:#b4503c">Post-LN: LayerNorm이 Residual Stream <b>위</b>에 놓여 매 층마다 스트림 전체가 정규화된다. 층이 깊어질수록 학습 초기 기울기가 불안정해져 warm-up에 민감하다.</p>' :
          '<p style="font-size:12px;color:#3c7a5f">Pre-LN: LayerNorm이 각 가지(branch)의 입구에만 있어, Residual Stream은 입력부터 출력까지 덧셈만으로 이어진다.</p>');
    }
    render();
  }

  /* ================================================================
     Teacher forcing: one sentence = n training examples
     ================================================================ */
  function loss() {
    const root = document.getElementById('loss-viz');
    if (!root) return;
    const inp = ['The', 'cat', 'sat', 'on', 'the', 'mat'];
    const tgt = ['cat', 'sat', 'on', 'the', 'mat', '.'];
    const final = [0.02, 0.10, 0.45, 0.70, 0.35, 0.55];
    const V = 50257;
    let prog = 0.7, hover = null;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const sl = h('label', { class: 'viz-slider' }, ctr);
    h('span', { class: 'viz-label' }, sl, '학습 진행도');
    const range = h('input', { type: 'range', min: 0, max: 100, value: 70 }, sl);
    const val = h('span', { class: 'val' }, sl);
    range.oninput = () => { prog = range.value / 100; render(); };
    const svg = s('svg', { viewBox: '0 0 960 300' }, root);
    const note = h('div', { class: 'viz-note', style: 'margin-top:8px' }, root);

    function pAt(i) {
      const t = 1 - Math.pow(1 - prog, 2.2);
      return Math.exp((1 - t) * Math.log(1 / V) + t * Math.log(final[i]));
    }
    function render() {
      val.textContent = Math.round(prog * 100) + '%';
      svg.innerHTML = '';
      const x0 = 40, w = 92;
      const ps = inp.map((_, i) => pAt(i));
      const Ls = ps.map(p => -Math.log(p));
      const mean = Ls.reduce((a, b) => a + b, 0) / Ls.length;
      s('text', { x: 10, y: 34, 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, 'Target');
      s('text', { x: 10, y: 214, 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, 'Input');
      inp.forEach((t, i) => {
        const x = x0 + 30 + i * w;
        const visible = hover === null || i <= hover;
        const isH = hover === i;
        const g = s('g', { style: 'cursor:pointer' }, svg);
        // input token
        s('rect', { x, y: 196, width: 72, height: 28, rx: 4, fill: isH ? C.ql : visible ? '#f4f6fa' : '#fafafa', stroke: isH ? C.q : 'rgba(0,0,0,0.12)', opacity: visible ? 1 : 0.3 }, g);
        s('text', { x: x + 36, y: 215, 'text-anchor': 'middle', 'font-size': 13, opacity: visible ? 1 : 0.3 }, g, t);
        // target token
        s('rect', { x, y: 16, width: 72, height: 28, rx: 4, fill: isH ? C.al : '#faf8ff', stroke: isH ? C.a : 'rgba(0,0,0,0.12)', opacity: hover === null || isH ? 1 : 0.3 }, g);
        s('text', { x: x + 36, y: 35, 'text-anchor': 'middle', 'font-size': 13, opacity: hover === null || isH ? 1 : 0.3 }, g, tgt[i]);
        // model column
        s('path', { d: `M${x + 36},194 L${x + 36},150`, stroke: '#bbb', 'stroke-width': 1.2, 'marker-end': '' }, g);
        // prob bar
        const bh = 90;
        s('rect', { x: x + 20, y: 56, width: 32, height: bh, fill: '#f2f2f2', rx: 2, opacity: hover === null || isH ? 1 : 0.3 }, g);
        const ph = Math.max(1, bh * ps[i]);
        s('rect', { x: x + 20, y: 56 + bh - ph, width: 32, height: ph, fill: C.a, rx: 2, opacity: hover === null || isH ? 0.85 : 0.25 }, g);
        s('text', { x: x + 36, y: 168, 'text-anchor': 'middle', 'font-size': 11, fill: '#555', opacity: hover === null || isH ? 1 : 0.3 }, g, 'p=' + (ps[i] < 0.001 ? ps[i].toExponential(0) : ps[i].toFixed(2)));
        s('text', { x: x + 36, y: 182, 'text-anchor': 'middle', 'font-size': 11, fill: C.k, opacity: hover === null || isH ? 1 : 0.3 }, g, '−log p=' + Ls[i].toFixed(2));
        // hover hit area
        const hit = s('rect', { x, y: 10, width: 72, height: 220, fill: 'transparent' }, g);
        hit.addEventListener('mouseenter', () => { hover = i; render(); });
        hit.addEventListener('mouseleave', () => { hover = null; render(); });
      });
      // causal mask mini
      const mx = 640, my = 62, c = 17;
      s('text', { x: mx, y: 50, 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, 'Causal Mask (행 = 예측 위치)');
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
        s('rect', { x: mx + j * c, y: my + i * c, width: c - 2, height: c - 2, rx: 2, fill: j <= i ? C.q : '#eee', 'fill-opacity': j <= i ? (hover === null ? 0.45 : hover === i ? 0.95 : 0.12) : 1 }, svg);
      }
      // loss summary
      s('text', { x: mx, y: 200, 'font-size': 12, fill: '#333' }, svg, '평균 손실  𝓛 = ' + mean.toFixed(3));
      s('text', { x: mx, y: 218, 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, '무작위 추측(1/50,257): ' + Math.log(V).toFixed(2));
      s('text', { x: mx, y: 236, 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, 'Perplexity = e^𝓛 = ' + Math.exp(mean).toFixed(1));
      // mini loss curve
      const cx = 790, cy = 40, cw = 160, ch = 120;
      s('rect', { x: cx, y: cy, width: cw, height: ch, fill: '#fafafa', stroke: 'rgba(0,0,0,0.08)' }, svg);
      const save = prog; let d = '';
      for (let k = 0; k <= 40; k++) {
        prog = k / 40;
        const m = inp.map((_, i) => -Math.log(pAt(i))).reduce((a, b) => a + b, 0) / 6;
        d += (k ? 'L' : 'M') + (cx + cw * k / 40) + ',' + (cy + ch - ch * m / 11);
      }
      prog = save;
      s('path', { d, fill: 'none', stroke: C.k, 'stroke-width': 1.6 }, svg);
      s('circle', { cx: cx + cw * prog, cy: cy + ch - ch * mean / 11, r: 4, fill: C.k }, svg);
      s('text', { x: cx, y: cy + ch + 14, 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg, '학습 진행 →');
      s('text', { x: cx + 4, y: cy + 12, 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg, 'loss');
      // note
      if (hover === null) {
        note.innerHTML = '입력 6개 토큰으로 <b>6개의 예측 문제</b>가 한 번에 만들어진다. 각 위치는 Causal Mask 때문에 자기 자신과 그 앞만 볼 수 있다. 위치에 마우스를 올려 보자.';
      } else {
        note.innerHTML = `위치 ${hover + 1}: 모델은 <b>&ldquo;${inp.slice(0, hover + 1).join(' ')}&rdquo;</b>만 보고 다음 토큰 <b style="color:var(--attn)">&ldquo;${tgt[hover]}&rdquo;</b>를 예측해야 한다. ` +
          `정답에 준 확률 p = ${ps[hover] < 0.001 ? ps[hover].toExponential(1) : ps[hover].toFixed(3)}, 이 위치의 손실 −log p = <b>${Ls[hover].toFixed(2)}</b>.`;
      }
    }
    render();
  }

  /* ================================================================
     Sampling: temperature & top-k
     ================================================================ */
  function sampling() {
    const root = document.getElementById('sampling-viz');
    if (!root) return;
    const cands = [['mat', 5.0], ['floor', 4.1], ['bed', 3.7], ['couch', 3.3], ['table', 3.0], ['roof', 2.6], ['sofa', 2.4], ['chair', 2.1], ['ground', 1.9], ['keyboard', 1.4], ['moon', 0.3], ['banana', -0.4]];
    let T = 1.0, K = 5, picked = null;
    const hist = [];
    const ctr = h('div', { class: 'viz-controls' }, root);
    const s1 = h('label', { class: 'viz-slider' }, ctr);
    h('span', { class: 'viz-label' }, s1, 'Temperature');
    const rT = h('input', { type: 'range', min: 5, max: 200, value: 100 }, s1);
    const vT = h('span', { class: 'val' }, s1);
    const s2 = h('label', { class: 'viz-slider' }, ctr);
    h('span', { class: 'viz-label' }, s2, 'Top-k');
    const rK = h('input', { type: 'range', min: 1, max: cands.length, value: 5 }, s2);
    const vK = h('span', { class: 'val' }, s2);
    const bS = h('button', { class: 'viz-btn primary' }, ctr, 'Sample');
    const bR = h('button', { class: 'viz-btn' }, ctr, 'Reset');
    const wrap = h('div', { class: 'samp-wrap' }, root);
    const bars = h('div', {}, wrap);
    const side = h('div', {}, wrap);
    rT.oninput = () => { T = rT.value / 100; picked = null; render(); };
    rK.oninput = () => { K = +rK.value; picked = null; render(); };
    function probs() {
      const p = softmax(cands.map(c => c[1]), T);
      const order = p.map((v, i) => i).sort((a, b) => p[b] - p[a]);
      const keep = new Set(order.slice(0, K));
      const z = p.reduce((a, v, i) => a + (keep.has(i) ? v : 0), 0);
      return { raw: p, p: p.map((v, i) => (keep.has(i) ? v / z : 0)), keep };
    }
    bS.onclick = () => {
      const { p } = probs();
      let u = Math.random(), i = 0;
      while (i < p.length - 1 && (u -= p[i]) > 0) i++;
      picked = i; hist.unshift(cands[i][0]); if (hist.length > 14) hist.pop();
      render();
    };
    bR.onclick = () => { T = 1; K = 5; rT.value = 100; rK.value = 5; picked = null; hist.length = 0; render(); };
    function render() {
      vT.textContent = T.toFixed(2); vK.textContent = K;
      const { p, keep } = probs();
      bars.innerHTML = '';
      const maxP = Math.max(...p);
      cands.forEach(([t, l], i) => {
        const row = h('div', { class: 'prob-row' + (keep.has(i) ? '' : ' out') + (picked === i ? ' picked' : '') }, bars);
        h('div', { class: 'lbl' }, row, t);
        const bg = h('div', { class: 'bar-bg' }, row);
        const b = h('div', { class: 'bar' }, bg);
        b.style.width = (keep.has(i) ? (100 * p[i] / Math.max(maxP, 1e-9)) : 6) + '%';
        h('div', { class: 'pct' }, row, keep.has(i) ? (p[i] * 100).toFixed(1) + '%' : '—');
      });
      const ent = -p.reduce((a, v) => a + (v > 0 ? v * Math.log2(v) : 0), 0);
      side.innerHTML = '';
      h('div', { class: 'viz-label' }, side, 'Context');
      h('div', { class: 'sentence' }, side, 'The cat sat on the ' + (picked !== null ? `<span class="gen">${cands[picked][0]}</span>` : '<span style="color:#bbb">___</span>'));
      h('div', { class: 'viz-note' }, side,
        `후보 ${keep.size}개 중에서 샘플링 · 엔트로피 <b>${ent.toFixed(2)}</b> bits<br>` +
        (T < 0.5 ? '낮은 Temperature: 거의 항상 가장 확률 높은 토큰(greedy)에 가까워진다.' :
          T > 1.4 ? '높은 Temperature: 분포가 평평해져 &ldquo;banana&rdquo;처럼 엉뚱한 후보도 뽑힐 수 있다(Top-k가 크다면).' :
            'Temperature 1은 모델이 학습한 분포 그대로다.'));
      h('div', { class: 'viz-label', style: 'margin-top:12px' }, side, '최근 샘플');
      const chips = h('div', { class: 'chips' }, side);
      hist.forEach(t => h('span', { class: 'chip' }, chips, t));
    }
    render();
  }

  /* ================================================================
     GPT-2 parameter calculator (exact)
     ================================================================ */
  function params() {
    const root = document.getElementById('params-viz');
    if (!root) return;
    const V = 50257, N = 1024;
    const M = {
      Small: { L: 12, d: 768, h: 12, paper: '117M' },
      Medium: { L: 24, d: 1024, h: 16, paper: '345M' },
      Large: { L: 36, d: 1280, h: 20, paper: '762M' },
      XL: { L: 48, d: 1600, h: 25, paper: '1542M' }
    };
    let cur = 'Small';
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'Model');
    const btns = {};
    Object.keys(M).forEach(k => { btns[k] = h('button', { class: 'viz-btn' }, ctr, 'GPT-2 ' + k); btns[k].onclick = () => { cur = k; render(); }; });
    const body = h('div', {}, root);
    const parts = [
      ['Token Embedding (W_E, tied)', '#8d96a3', m => V * m.d, 'V × d'],
      ['Position Embedding (W_P)', '#b9c0c9', m => N * m.d, '1024 × d'],
      ['Attention (모든 층)', C.a, m => m.L * (4 * m.d * m.d + 4 * m.d), 'L × (4d² + 4d)'],
      ['MLP (모든 층)', C.m, m => m.L * (8 * m.d * m.d + 5 * m.d), 'L × (8d² + 5d)'],
      ['LayerNorm (모든 층 + 최종)', '#d9d9d9', m => m.L * 4 * m.d + 2 * m.d, 'L × 4d + 2d']
    ];
    function render() {
      Object.keys(btns).forEach(k => btns[k].classList.toggle('active', k === cur));
      const m = M[cur];
      const vals = parts.map(p => p[2](m));
      const total = vals.reduce((a, b) => a + b, 0);
      body.innerHTML = '';
      h('div', { class: 'param-total' }, body, total.toLocaleString());
      h('div', { class: 'param-sub' }, body, `GPT-2 ${cur} · 층 수 L = ${m.L}, d_model = ${m.d}, Head = ${m.h} (Head당 ${m.d / m.h}차원) · 논문 표기 ${m.paper}`);
      const st = h('div', { class: 'stack' }, body);
      vals.forEach((v, i) => { const dv = h('div', {}, st); dv.style.flexGrow = v; dv.style.background = parts[i][1]; dv.title = parts[i][0]; });
      const lg = h('div', { class: 'legend' }, body);
      parts.forEach((p, i) => h('span', {}, lg, `<i style="background:${p[1]}"></i>${p[0]} ${(100 * vals[i] / total).toFixed(1)}%`));
      h('div', { class: 'viz-label' }, body, `깊이: Transformer Block × ${m.L} (막대 폭 ∝ d_model)`);
      const ly = h('div', { class: 'layers' }, body);
      for (let i = 0; i < m.L; i++) { const b = h('i', {}, ly); b.style.width = (m.d / 1600 * 22) + 'px'; }
      const tb = h('table', { class: 'ptable', style: 'margin-top:14px' }, body);
      h('tr', {}, tb, '<th>구성 요소</th><th>식</th><th style="text-align:right">파라미터 수</th>');
      parts.forEach((p, i) => h('tr', {}, tb, `<td><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${p[1]};margin-right:6px"></i>${p[0]}</td><td class="mono">${p[3]}</td><td class="num">${vals[i].toLocaleString()}</td>`));
      h('tr', {}, tb, `<td><b>합계</b></td><td></td><td class="num"><b>${total.toLocaleString()}</b></td>`);
    }
    render();
  }

  /* ================================================================
     Timeline
     ================================================================ */
  function timeline() {
    const root = document.getElementById('timeline-viz');
    if (!root) return;
    const CAT = { arch: ['구조 (Architecture)', C.q], obj: ['학습 목표 · Pre-Training', C.m], eco: ['규모 · 생태계', C.a] };
    const EV = [
      [2014.70, 'arch', 'Seq2Seq', 'Sutskever et al. · 2014.09', 'LSTM Encoder–Decoder로 문장을 고정 길이 벡터에 압축해 번역. 이 글의 출발점(Part 1).', 'u',0],
      [2014.72, 'arch', 'Bahdanau Attention', 'Bahdanau et al. · 2014.09', 'Decoder가 Encoder의 모든 상태를 가중 평균해 보는 Attention의 원형. 정렬을 스스로 학습했다.', 'd',0],
      [2015.60, 'obj', 'BPE for NMT', 'Sennrich et al. · 2015.08', '자주 함께 등장하는 기호 쌍을 병합하는 subword 토큰화. GPT-2는 이를 바이트 단위로 확장했다.', 'u',0],
      [2015.62, 'arch', 'Luong Attention', 'Luong et al. · 2015.08', '점수 함수를 내적으로 단순화. 이후 Scaled Dot-Product Attention으로 이어진다.', 'u',0],
      [2017.45, 'arch', 'Transformer', 'Vaswani et al. · 2017.06', '순환 구조 없이 Attention만으로 구성된 Encoder–Decoder. 병렬화와 규모의 길을 열었다.', 'u',0],
      [2018.05, 'obj', 'ULMFiT', 'Howard & Ruder · 2018.01', 'LSTM 언어 모델 Pre-Training 후 Fine-tuning이라는 전이학습 레시피를 NLP에 정착시켰다.', 'u',-4],
      [2018.12, 'obj', 'ELMo', 'Peters et al. · 2018.02', '양방향 LSTM 언어 모델의 내부 표현을 다른 과제의 특징으로 사용.', 'd',4],
      [2018.45, 'obj', 'GPT-1', 'Radford et al. · 2018.06', 'Transformer Decoder를 Next-Token Prediction으로 Pre-Training한 뒤 과제별로 Fine-tuning.', 'u',0],
      [2018.78, 'obj', 'BERT', 'Devlin et al. · 2018.10', 'Encoder-only, Masked LM. 양방향 문맥으로 이해 과제에서 큰 도약.', 'u',0],
      [2019.12, 'obj', 'GPT-2', 'Radford et al. · 2019.02', 'WebText로 학습한 1.5B Decoder. Fine-tuning 없이 Zero-shot으로 여러 과제를 수행할 수 있음을 보였다(Part 4).', 'u',0],
      [2019.62, 'eco', 'Staged Release', 'Solaiman et al. · 2019.08', 'GPT-2를 크기별로 단계적으로 공개하며 공개 전략과 사회적 영향을 논의. 11월 1.5B 전체 공개.', 'u',-14],
      [2019.80, 'obj', 'T5', 'Raffel et al. · 2019.10', '모든 과제를 text-to-text로 통일하고 구조·목표를 체계적으로 비교.', 'u',0],
      [2019.80, 'eco', 'HF Transformers', 'Wolf et al. · 2019.10', 'GPT-2를 포함한 사전학습 모델을 몇 줄로 불러오는 오픈소스 라이브러리.', 'd',-6],
      [2020.05, 'eco', 'Scaling Laws', 'Kaplan et al. · 2020.01', '손실이 모델 크기·데이터·연산량의 멱법칙을 따름을 보였다. 다음 글의 주제.', 'u',10],
      [2020.40, 'eco', 'GPT-3', 'Brown et al. · 2020.05', '175B 파라미터. Zero-shot을 Few-shot In-Context Learning으로 확장.', 'd',4],
      [2020.62, 'eco', 'Logit Lens', 'nostalgebraist · 2020.08', 'GPT-2의 중간 층을 Unembedding으로 읽어 층별 예측을 관찰한 해석 기법.', 'u',8]
    ];
    let sel = 9;
    const W = 960, H = 210, x0 = 70, x1 = 930, t0 = 2014.3, t1 = 2020.9;
    const X = t => x0 + (x1 - x0) * (t - t0) / (t1 - t0);
    const laneY = { arch: 60, obj: 110, eco: 160 };
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const card = h('div', { class: 'tl-card', style: 'margin-top:8px' }, root);
    function render() {
      svg.innerHTML = '';
      for (let y = 2015; y <= 2020; y++) {
        s('line', { x1: X(y), x2: X(y), y1: 30, y2: H - 20, stroke: 'rgba(0,0,0,0.07)' }, svg);
        s('text', { x: X(y), y: H - 4, 'text-anchor': 'middle', 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, y);
      }
      Object.keys(laneY).forEach(k => {
        s('line', { x1: x0, x2: x1, y1: laneY[k], y2: laneY[k], stroke: CAT[k][1], 'stroke-opacity': 0.25, 'stroke-width': 2 }, svg);
        s('text', { x: x0 - 8, y: laneY[k] + 4, 'text-anchor': 'end', 'font-size': 10, fill: CAT[k][1] }, svg, { arch: '구조', obj: '목표', eco: '생태계' }[k]);
      });
      EV.forEach((e, i) => {
        const [t, cat, name] = e;
        const x = X(t), y = laneY[cat];
        const up = e[5] !== 'd', dx = e[6] || 0;
        const g = s('g', { class: 'ev' + (i === sel ? ' sel' : '') }, svg);
        s('circle', { cx: x, cy: y, r: i === sel ? 8 : 6, fill: CAT[cat][1], 'fill-opacity': i === sel ? 1 : 0.75 }, g);
        s('text', { x: x + dx, y: up ? y - 12 : y + 21, 'text-anchor': 'middle', 'font-size': 11, fill: '#333', 'font-weight': i === sel || name === 'GPT-2' ? 700 : 400 }, g, name);
        g.addEventListener('click', () => { sel = i; render(); });
        g.addEventListener('mouseenter', () => { sel = i; render(); });
      });
      const e = EV[sel];
      card.style.borderLeftColor = CAT[e[1]][1];
      card.innerHTML = `<div class="when">${e[3]} · ${CAT[e[1]][0]}</div><h5>${e[2]}</h5><p>${e[4]}</p>`;
    }
    render();
  }

  function init() { hero(); attention(); heads(); block(); loss(); sampling(); params(); timeline(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  // re-render math-dependent pieces once KaTeX is ready
  window.addEventListener('load', () => { const a = document.getElementById('attn-viz'); if (a) { a.innerHTML = ''; attention(); } });
})();
