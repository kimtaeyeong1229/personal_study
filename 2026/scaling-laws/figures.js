/* Interactive figures for "Scaling Laws".
   Kaplan et al. (2020) constants: eq. 1.1–1.3. Chinchilla parametric fit: Hoffmann et al. (2022), eq. 2 / Appendix D.2
   (E=1.69, A=406.4, B=410.7, alpha=0.34, beta=0.28). FLOPs ≈ 6ND (Kaplan Table 1). */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    q: '#4a7fe0', ql: '#dce7fb', k: '#e0605a', kl: '#fadcda', v: '#3c9a5f', vl: '#d5eedd',
    a: '#7d5bd0', al: '#ebe4fa', e: '#8d96a3', el: '#e9ecf0', m: '#c98a3c', ml: '#f6e7d3', ink: '#333'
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
  function tip(root) {
    const t = h('div', { class: 'viz-tip' }, root);
    return {
      show(evt, html) {
        t.innerHTML = html; t.style.display = 'block';
        const r = root.getBoundingClientRect();
        let x = evt.clientX - r.left + 14, y = evt.clientY - r.top + 14;
        if (x + t.offsetWidth > r.width) x = evt.clientX - r.left - t.offsetWidth - 14;
        if (y + t.offsetHeight > r.height + 40) y = evt.clientY - r.top - t.offsetHeight - 14;
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide() { t.style.display = 'none'; }
    };
  }
  function tex(str) {
    if (window.katex) { try { return katex.renderToString(str, { throwOnError: false }); } catch (e) {} }
    return str;
  }
  const L10 = Math.log10;
  function si(n, p) {
    p = p || 3;
    const u = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
    for (const [v, l] of u) if (Math.abs(n) >= v) return +(n / v).toPrecision(p) + l;
    return +n.toPrecision(p) + '';
  }
  function sci(x, d) {
    if (!Number.isFinite(x)) return '∞';
    if (x === 0) return '0';
    d = d === undefined ? 2 : d;
    let e = Math.floor(L10(Math.abs(x)));
    let m = x / Math.pow(10, e);
    if (+m.toFixed(d) >= 10) { m /= 10; e += 1; }
    return `${m.toFixed(d)}×10<sup>${e}</sup>`;
  }
  // SVG "10^k" label
  function pow10(parent, x, y, k, attrs) {
    const t = s('text', Object.assign({ x, y, 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)', 'text-anchor': 'middle' }, attrs || {}), parent);
    s('tspan', {}, t, '10');
    s('tspan', { dy: -5, 'font-size': 8 }, t, String(k));
    return t;
  }
  // generic axes: box {x0,x1,y0,y1}; domains in raw units; log flags
  function axes(svg, box, xd, yd, o) {
    o = o || {};
    const xl = o.xlog !== false, yl = !!o.ylog;
    const fx = xl ? L10 : (v => v), fy = yl ? L10 : (v => v);
    const X = v => box.x0 + (fx(v) - fx(xd[0])) / (fx(xd[1]) - fx(xd[0])) * (box.x1 - box.x0);
    const Y = v => box.y1 - (fy(v) - fy(yd[0])) / (fy(yd[1]) - fy(yd[0])) * (box.y1 - box.y0);
    const Xinv = px => { const t = fx(xd[0]) + (px - box.x0) / (box.x1 - box.x0) * (fx(xd[1]) - fx(xd[0])); return xl ? Math.pow(10, t) : t; };
    const Yinv = py => { const t = fy(yd[0]) + (box.y1 - py) / (box.y1 - box.y0) * (fy(yd[1]) - fy(yd[0])); return yl ? Math.pow(10, t) : t; };
    const g = s('g', {}, svg);
    s('rect', { x: box.x0, y: box.y0, width: box.x1 - box.x0, height: box.y1 - box.y0, fill: '#fff', stroke: 'rgba(0,0,0,0.25)' }, g);
    // x ticks
    if (xl) {
      const step = o.xstep || 1;
      for (let k = Math.ceil(L10(xd[0])); k <= Math.floor(L10(xd[1])); k += step) {
        const x = X(Math.pow(10, k));
        s('line', { x1: x, x2: x, y1: box.y0, y2: box.y1, stroke: 'rgba(0,0,0,0.06)' }, g);
        if (o.xfmt) s('text', { x, y: box.y1 + 15, 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)', 'text-anchor': 'middle' }, g, o.xfmt(Math.pow(10, k)));
        else pow10(g, x, box.y1 + 16, k);
      }
    } else {
      const tk = o.xticks || [];
      tk.forEach(v => {
        const x = X(v);
        s('line', { x1: x, x2: x, y1: box.y0, y2: box.y1, stroke: 'rgba(0,0,0,0.06)' }, g);
        s('text', { x, y: box.y1 + 15, 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)', 'text-anchor': 'middle' }, g, o.xfmt ? o.xfmt(v) : v);
      });
    }
    if (yl) {
      const step = o.ystep || 1;
      for (let k = Math.ceil(L10(yd[0])); k <= Math.floor(L10(yd[1])); k += step) {
        const y = Y(Math.pow(10, k));
        s('line', { x1: box.x0, x2: box.x1, y1: y, y2: y, stroke: 'rgba(0,0,0,0.06)' }, g);
        if (o.yfmt) s('text', { x: box.x0 - 6, y: y + 3.5, 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)', 'text-anchor': 'end' }, g, o.yfmt(Math.pow(10, k)));
        else pow10(g, box.x0 - 14, y + 4, k);
      }
      (o.yminor || []).forEach(v => {
        const y = Y(v);
        s('line', { x1: box.x0, x2: box.x1, y1: y, y2: y, stroke: 'rgba(0,0,0,0.05)' }, g);
        s('text', { x: box.x0 - 6, y: y + 3.5, 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)', 'text-anchor': 'end' }, g, o.yfmt ? o.yfmt(v) : v);
      });
    } else {
      (o.yticks || []).forEach(v => {
        const y = Y(v);
        s('line', { x1: box.x0, x2: box.x1, y1: y, y2: y, stroke: 'rgba(0,0,0,0.06)' }, g);
        s('text', { x: box.x0 - 6, y: y + 3.5, 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)', 'text-anchor': 'end' }, g, o.yfmt ? o.yfmt(v) : v);
      });
    }
    if (o.xlabel) s('text', { x: (box.x0 + box.x1) / 2, y: box.y1 + 34, 'font-size': 11.5, fill: '#444', 'text-anchor': 'middle' }, g, o.xlabel);
    if (o.ylabel) s('text', { x: box.x0 - 44, y: (box.y0 + box.y1) / 2, 'font-size': 11.5, fill: '#444', 'text-anchor': 'middle', transform: `rotate(-90 ${box.x0 - 44} ${(box.y0 + box.y1) / 2})` }, g, o.ylabel);
    return { X, Y, Xinv, Yinv, g };
  }
  function clipPath(svg, id, box) {
    const defs = s('defs', {}, svg);
    const cp = s('clipPath', { id }, defs);
    s('rect', { x: box.x0, y: box.y0, width: box.x1 - box.x0, height: box.y1 - box.y0 }, cp);
    return `url(#${id})`;
  }
  function poly(pts) { return pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(''); }
  function logspace(a, b, n) { const out = []; for (let i = 0; i < n; i++) out.push(Math.pow(10, a + (b - a) * i / (n - 1))); return out; }

  /* ---------------- Chinchilla parametric fit ---------------- */
  const CH = { E: 1.69, A: 406.4, B: 410.7, al: 0.34, be: 0.28 };
  const Lnd = (N, D) => CH.E + CH.A / Math.pow(N, CH.al) + CH.B / Math.pow(D, CH.be);
  const G = Math.pow(CH.al * CH.A / (CH.be * CH.B), 1 / (CH.al + CH.be));
  const EA = CH.be / (CH.al + CH.be), EB = CH.al / (CH.al + CH.be);
  const Nopt3 = Cf => G * Math.pow(Cf / 6, EA);
  const Dopt3 = Cf => (Cf / 6) / Nopt3(Cf);
  const Lopt3 = Cf => Lnd(Nopt3(Cf), Dopt3(Cf));
  function Dneed(N, l) { const x = l - CH.E - CH.A / Math.pow(N, CH.al); return x > 0 ? Math.pow(CH.B / x, 1 / CH.be) : Infinity; }
  // Chinchilla Table 3 (Approach 1): FLOPs -> params
  const T3 = [[1.92e19, 4e8, 8.0e9], [1.21e20, 1e9, 20.2e9], [1.23e22, 1e10, 205.1e9], [5.76e23, 6.7e10, 1.5e12], [3.85e24, 1.75e11, 3.7e12], [9.90e24, 2.8e11, 5.9e12], [3.43e25, 5.2e11, 11.0e12], [1.27e26, 1e12, 21.2e12], [1.30e28, 1e13, 216.2e12]];
  function Nopt1(Cf) {
    const lc = L10(Cf);
    let i = 0;
    if (lc <= L10(T3[0][0])) i = 0; else if (lc >= L10(T3[T3.length - 1][0])) i = T3.length - 2;
    else while (i < T3.length - 2 && L10(T3[i + 1][0]) < lc) i++;
    const [c0, n0] = T3[i], [c1, n1] = T3[i + 1];
    const t = (lc - L10(c0)) / (L10(c1) - L10(c0));
    return Math.pow(10, L10(n0) + t * (L10(n1) - L10(n0)));
  }

  /* ================================================================
     HERO: the (N, D) plane with Chinchilla iso-loss contours
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const W = 1000, H = 440;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const box = { x0: 78, x1: 700, y0: 14, y1: 394 };
    const ax = axes(svg, box, [Math.pow(10, 8.5), 1e12], [1e10, Math.pow(10, 13.5)], {
      ylog: true, xfmt: v => si(v), yfmt: v => si(v), xlabel: '파라미터 수 N', ylabel: '학습 토큰 수 D'
    });
    const { X, Y, Xinv, Yinv } = ax;
    const clip = clipPath(svg, 'hero-clip', box);
    const layer = s('g', { 'clip-path': clip }, svg);
    // iso-loss contours
    const levels = [2.8, 2.6, 2.4, 2.3, 2.2, 2.1, 2.05, 2.0, 1.95, 1.9, 1.85, 1.8];
    const Ns = logspace(8.5, 12, 240);
    levels.forEach((l, li) => {
      const pts = [];
      Ns.forEach(N => { const D = Dneed(N, l); if (Number.isFinite(D) && D < 1e15) pts.push([X(N), Y(Math.min(D, 1e15))]); });
      if (!pts.length) return;
      const t = li / (levels.length - 1);
      s('path', { d: poly(pts), fill: 'none', stroke: C.a, 'stroke-opacity': 0.18 + 0.5 * t, 'stroke-width': 1.1 }, layer);
      const vis = pts.find(p => p[0] >= box.x0 && p[1] >= box.y0 + 2 && p[1] <= box.y1);
      if (vis && li % 2 === 0) {
        const onLeft = vis[0] < box.x0 + 3;
        s('text', { x: onLeft ? vis[0] + 4 : vis[0] + 3, y: onLeft ? vis[1] - 4 : vis[1] + 11, 'font-size': 9.5, fill: C.a, 'fill-opacity': 0.9, 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 2.5 }, layer, 'L=' + l);
      }
    });
    // iso-FLOP lines
    for (let k = 20; k <= 26; k++) {
      const Cf = Math.pow(10, k);
      const pts = Ns.map(N => [X(N), Y(Cf / 6 / N)]);
      s('path', { d: poly(pts), fill: 'none', stroke: '#888', 'stroke-dasharray': '3 4', 'stroke-width': 0.9 }, layer);
      // label where the line leaves the box at the bottom or right edge
      const inside = Ns.map(N => [N, Cf / 6 / N]).filter(([N, D]) => D >= 1e10);
      if (inside.length) {
        const [N, D] = inside[inside.length - 1];
        const x = X(N), y = Y(D);
        const atRight = x > box.x1 - 4;
        const t = s('text', { x: atRight ? x - 4 : x - 6, y: atRight ? y - 6 : y - 6, 'font-size': 9.5, fill: '#777', 'text-anchor': 'end', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 2.5 }, layer);
        s('tspan', {}, t, '10'); s('tspan', { dy: -4, 'font-size': 7.5 }, t, String(k)); s('tspan', { dy: 4 }, t, ' FLOPs');
      }
    }
    // frontiers
    const fr3 = logspace(19, 27, 60).map(Cf => [X(Nopt3(Cf)), Y(Dopt3(Cf))]);
    s('path', { d: poly(fr3), fill: 'none', stroke: C.q, 'stroke-width': 2.4 }, layer);
    const fr1 = T3.map(r => [X(r[1]), Y(r[2])]);
    s('path', { d: poly(fr1), fill: 'none', stroke: C.m, 'stroke-width': 2.4 }, layer);
    T3.forEach(r => s('circle', { cx: X(r[1]), cy: Y(r[2]), r: 3, fill: C.m }, layer));
    // models
    const M = [
      ['GPT-3', 174.6e9, 300e9, C.k, 'Kaplan 시대: 300B 토큰에 고정', 'brown2020', 't'],
      ['Gopher', 280e9, 300e9, C.k, 'Chinchilla와 같은 compute', 'rae2021', 'b'],
      ['MT-NLG', 530e9, 270e9, C.k, '가장 큰 dense 모델(2022)', 'hoffmann2022', 't'],
      ['Chinchilla', 70e9, 1.4e12, C.q, 'Gopher의 1/4 크기, 4배 데이터', 'hoffmann2022', 'r'],
      ['LLaMA-7B', 6.7e9, 1.0e12, C.v, '작게, 더 오래: 추론 비용을 위해', 'touvron2023', 'r'],
      ['LLaMA-65B', 65.2e9, 1.4e12, C.v, 'Chinchilla와 비슷한 배분', 'touvron2023', 'l'],
      ['Llama 2 70B', 70e9, 2e12, C.v, '2T 토큰', 'touvron2023b', 'tl'],
      ['Llama 3 8B', 8e9, 15e12, C.v, '15T 토큰, 약 1,900 tokens/param', 'meta2024', 'r']
    ];
    const T = tip(root);
    const mg = s('g', {}, svg);
    M.forEach(m => {
      const x = X(m[1]), y = Y(m[2]);
      const g = s('g', { style: 'cursor:pointer' }, mg);
      s('circle', { cx: x, cy: y, r: 6.5, fill: m[3], stroke: '#fff', 'stroke-width': 1.5 }, g);
      const pos = {
        l: [x - 10, y + 4, 'end'], r: [x + 10, y + 4, 'start'], b: [x, y + 19, 'middle'],
        t: [x, y - 11, 'middle'], tl: [x - 6, y - 9, 'end']
      }[m[6]];
      s('text', { x: pos[0], y: pos[1], 'font-size': 11, 'font-weight': 600, fill: '#222', 'text-anchor': pos[2], 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 }, g, m[0]);
      g.addEventListener('mousemove', ev => {
        ev.stopPropagation();
        T.show(ev, `<b>${m[0]}</b><br>N = ${si(m[1])}, D = ${si(m[2])}<br>D/N = ${Math.round(m[2] / m[1])} tokens/param<br>6ND ≈ ${sci(6 * m[1] * m[2])} FLOPs<br><span style="color:#666">${m[4]}</span>`);
        readout(m[1], m[2], m[0]);
      });
      g.addEventListener('mouseleave', () => T.hide());
    });
    // legend
    const lg = s('g', {}, svg);
    const leg = [[C.q, 'line', 'Compute-optimal (Approach 3 식)'], [C.m, 'line', 'Compute-optimal (Approach 1, Table 3)'], ['#888', 'dash', 'IsoFLOP: 6ND = C'], [C.a, 'line', 'Iso-loss: L̂(N, D) = 일정']];
    leg.forEach((l, i) => {
      const y = 372 + i * 17, x = 730;
      s('line', { x1: x, x2: x + 22, y1: y, y2: y, stroke: l[0], 'stroke-width': l[1] === 'dash' ? 1 : 2.2, 'stroke-dasharray': l[1] === 'dash' ? '3 3' : '' }, lg);
      s('text', { x: x + 28, y: y + 4, 'font-size': 11, fill: '#444' }, lg, l[2]);
    });
    // crosshair + readout panel
    const cross = s('g', { 'pointer-events': 'none', opacity: 0 }, svg);
    const ch1 = s('line', { stroke: '#222', 'stroke-opacity': 0.35, 'stroke-dasharray': '2 3' }, cross);
    const ch2 = s('line', { stroke: '#222', 'stroke-opacity': 0.35, 'stroke-dasharray': '2 3' }, cross);
    const pX = 730;
    const panel = s('g', {}, svg);
    s('text', { x: pX, y: 34, 'font-size': 11, fill: 'rgba(0,0,0,0.5)', 'letter-spacing': '.04em' }, panel, 'POINTER');
    const rTitle = s('text', { x: pX, y: 58, 'font-size': 16, 'font-weight': 700, fill: '#222' }, panel, '');
    const rows = [];
    ['N (parameters)', 'D (tokens)', 'D / N', 'C ≈ 6ND', 'L̂(N, D)'].forEach((lab, i) => {
      const y = 92 + i * 46;
      s('text', { x: pX, y, 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)' }, panel, lab);
      rows.push(s('text', { x: pX, y: y + 20, 'font-size': 17, 'font-weight': 600, fill: '#222' }, panel, ''));
    });
    const rNote = s('text', { x: pX, y: 330, 'font-size': 11, fill: '#555' }, panel, '');
    const rNote2 = s('text', { x: pX, y: 346, 'font-size': 11, fill: '#555' }, panel, '');
    function setSup(el, v) {
      el.textContent = '';
      const e = Math.floor(L10(v)), m = v / Math.pow(10, e);
      s('tspan', {}, el, m.toFixed(2) + '×10');
      s('tspan', { dy: -7, 'font-size': 11 }, el, String(e));
      s('tspan', { dy: 7 }, el, ' FLOPs');
    }
    function readout(N, D, title) {
      rTitle.textContent = title || '(N, D) 좌표';
      rows[0].textContent = si(N);
      rows[1].textContent = si(D);
      rows[2].textContent = (D / N >= 100 ? Math.round(D / N) : (D / N).toFixed(1)) + ' tokens/param';
      setSup(rows[3], 6 * N * D);
      rows[4].textContent = Lnd(N, D).toFixed(3) + ' nats';
      const Cf = 6 * N * D, Lb = Lopt3(Cf);
      const gap = Lnd(N, D) - Lb;
      rNote.textContent = '같은 C의 최적점(Approach 3)보다';
      rNote2.textContent = gap < 0.002 ? '거의 최적이다.' : `손실이 ${gap.toFixed(3)} 높다.`;
    }
    svg.addEventListener('mousemove', ev => {
      const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      if (p.x < box.x0 || p.x > box.x1 || p.y < box.y0 || p.y > box.y1) { cross.setAttribute('opacity', 0); return; }
      cross.setAttribute('opacity', 1);
      ch1.setAttribute('x1', p.x); ch1.setAttribute('x2', p.x); ch1.setAttribute('y1', box.y0); ch1.setAttribute('y2', box.y1);
      ch2.setAttribute('y1', p.y); ch2.setAttribute('y2', p.y); ch2.setAttribute('x1', box.x0); ch2.setAttribute('x2', box.x1);
      if (ev.target.closest && ev.target.closest('g[style]')) return;
      readout(Xinv(p.x), Yinv(p.y));
    });
    svg.addEventListener('mouseleave', () => { cross.setAttribute('opacity', 0); readout(70e9, 1.4e12, 'Chinchilla'); });
    readout(70e9, 1.4e12, 'Chinchilla');
  }

  /* ================================================================
     POWER LAW EXPLORER (Kaplan eq. 1.1–1.3)
     ================================================================ */
  function powerlaw() {
    const root = document.getElementById('pl-viz');
    if (!root) return;
    const V = {
      N: { name: '파라미터 N', unit: 'non-embedding parameters', Xc: 8.8e13, a: 0.076, d: [1e3, 1e10], f: v => si(v), sym: 'N', tex: 'L(N) = (N_c / N)^{0.076},\\; N_c = 8.8\\times10^{13}', x0: 1e8 },
      D: { name: '데이터 D', unit: 'tokens', Xc: 5.4e13, a: 0.095, d: [1e7, 1e11], f: v => si(v), sym: 'D', tex: 'L(D) = (D_c / D)^{0.095},\\; D_c = 5.4\\times10^{13}', x0: 1e9 },
      C: { name: 'Compute C', unit: 'PF-days (C_min)', Xc: 3.1e8, a: 0.050, d: [1e-8, 1e2], f: v => (v >= 1 ? +v.toPrecision(3) + '' : v.toExponential(0)), sym: 'C', tex: 'L(C_{\\min}) = (C_c^{\\min} / C_{\\min})^{0.050},\\; C_c^{\\min} = 3.1\\times10^{8}', x0: 1e-2 }
    };
    let key = 'N', logx = true, xv = V.N.x0;
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, '변수');
    const kb = {};
    Object.keys(V).forEach(k => { kb[k] = h('button', { class: 'viz-btn' }, ctr, V[k].name); kb[k].onclick = () => { key = k; xv = V[k].x0; draw(); }; });
    h('span', { style: 'width:14px' }, ctr);
    h('span', { class: 'viz-label' }, ctr, '축');
    const bl = h('button', { class: 'viz-btn' }, ctr, 'Log–Log'); bl.onclick = () => { logx = true; draw(); };
    const bn = h('button', { class: 'viz-btn' }, ctr, '선형'); bn.onclick = () => { logx = false; draw(); };
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', { style: 'position:relative' }, wrap);
    const right = h('div', { class: 'info-card' }, wrap);
    const T = tip(left);
    function draw() {
      Object.keys(kb).forEach(k => kb[k].classList.toggle('active', k === key));
      bl.classList.toggle('active', logx); bn.classList.toggle('active', !logx);
      const v = V[key];
      const Lf = x => Math.pow(v.Xc / x, v.a);
      left.querySelectorAll('svg').forEach(n => n.remove());
      const W = 620, H = 330;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}` });
      left.insertBefore(svg, left.firstChild);
      const box = { x0: 70, x1: 600, y0: 14, y1: 280 };
      const Lmax = Lf(v.d[0]), Lmin = Lf(v.d[1]);
      let ax;
      if (logx) {
        const yd = [Lmin * 0.93, Lmax * 1.06];
        const yt = []; for (let t = Math.ceil(yd[0] * 2) / 2; t <= yd[1]; t += (yd[1] - yd[0] > 4 ? 1 : 0.5)) yt.push(t);
        ax = axes(svg, box, v.d, yd, { ylog: true, ystep: 99, yminor: yt, yfmt: t => t.toFixed(1), xstep: key === 'C' ? 2 : 1, xlabel: v.name + ' (' + v.unit + ', log)', ylabel: 'Test loss (log)' });
      } else {
        const hi = v.d[1];
        const xt = [0, hi * 0.25, hi * 0.5, hi * 0.75, hi];
        ax = axes(svg, box, [0, hi], [0, Lmax * 1.06], { xlog: false, xticks: xt, xfmt: t => (t === 0 ? '0' : v.f(t)), yticks: [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(t => t <= Lmax * 1.06), xlabel: v.name + ' (' + v.unit + ', linear)', ylabel: 'Test loss' });
      }
      const { X, Y, Xinv } = ax;
      const xs = logx ? logspace(L10(v.d[0]), L10(v.d[1]), 200) : logspace(L10(v.d[0]), L10(v.d[1]), 400);
      const clip = clipPath(svg, 'pl-clip', box);
      const lay = s('g', { 'clip-path': clip }, svg);
      s('path', { d: poly(xs.map(x => [X(x), Y(Lf(x))])), fill: 'none', stroke: C.a, 'stroke-width': 2.6 }, lay);
      // markers at x, 2x, 10x
      const pts = [[xv, '×1', '#222'], [xv * 2, '×2', C.q], [xv * 10, '×10', C.k]];
      pts.forEach(([x, lab, col], i) => {
        if (x > v.d[1]) return;
        const px = X(x), py = Y(Lf(x));
        s('line', { x1: px, x2: px, y1: py, y2: box.y1, stroke: col, 'stroke-dasharray': '2 3', 'stroke-opacity': 0.6 }, lay);
        s('circle', { cx: px, cy: py, r: i ? 5 : 7, fill: col, stroke: '#fff', 'stroke-width': 1.5 }, lay);
        s('text', { x: px + 7, y: py - 8 - i * 2, 'font-size': 11, 'font-weight': 600, fill: col, 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 }, lay, lab);
      });
      // drag / click to move the point
      const hit = s('rect', { x: box.x0, y: box.y0, width: box.x1 - box.x0, height: box.y1 - box.y0, fill: 'transparent', style: 'cursor:crosshair' }, svg);
      let dragging = false;
      const toX = ev => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const p = pt.matrixTransform(svg.getScreenCTM().inverse()); return Math.min(v.d[1], Math.max(v.d[0], Xinv(p.x))); };
      hit.addEventListener('mousedown', ev => { dragging = true; xv = toX(ev); draw(); });
      hit.addEventListener('mousemove', ev => {
        const x = toX(ev);
        T.show(ev, `${v.sym} = ${v.f(x)}<br>L = ${Lf(x).toFixed(3)}`);
        if (dragging) { xv = x; draw(); }
      });
      hit.addEventListener('mouseleave', () => T.hide());
      window.addEventListener('mouseup', () => { dragging = false; }, { once: true });
      // readout
      const r2 = Math.pow(2, -v.a), r10 = Math.pow(10, -v.a), half = Math.pow(2, 1 / v.a);
      right.innerHTML = `
        <h5>${v.name}</h5>
        <div class="attn-formula" style="text-align:left">${tex(v.tex)}</div>
        <div class="kpi">
          <div><div class="lab">${v.sym}</div><div class="val">${v.f(xv)}</div></div>
          <div><div class="lab">L(${v.sym})</div><div class="val a">${Lf(xv).toFixed(3)}</div></div>
        </div>
        <table class="readout">
          <tr><th>${v.sym}의 변화</th><th>손실 배수</th><th>손실 값</th></tr>
          <tr><td>2배로</td><td class="num">× ${r2.toFixed(4)}</td><td class="num">${Lf(xv * 2).toFixed(3)}</td></tr>
          <tr><td>10배로</td><td class="num">× ${r10.toFixed(4)}</td><td class="num">${Lf(xv * 10).toFixed(3)}</td></tr>
          <tr class="hl"><td colspan="3">손실을 절반으로 줄이려면 ${v.sym}를 <b>${half >= 1e6 ? sci(half, 1) : Math.round(half).toLocaleString()}배</b> 늘려야 한다.</td></tr>
        </table>
        <p class="viz-note" style="margin-top:10px">${logx ? 'Log–Log 축에서 멱법칙은 기울기 −α인 직선이다. 어디서 시작하든 ×2의 효과가 같다.' : '선형 축에서는 같은 곡선이 초반에 급격히 떨어지고 곧 평평해 보인다. “수확 체감”처럼 보이지만, 비율로 보면 개선 속도는 일정하다.'}</p>`;
    }
    draw();
  }

  /* ================================================================
     FLOPs calculator (Kaplan Table 1)
     ================================================================ */
  function flops() {
    const root = document.getElementById('flops-viz');
    if (!root) return;
    const P = [
      { n: 'GPT-3 175B', N: 174.6e9, D: 300e9, L: 96, d: 12288, ctx: 2048, ref: 'Brown et al., 2020', note: '논문 Table D.1의 3.14×10²³ FLOPs와 일치' },
      { n: 'Gopher 280B', N: 280e9, D: 300e9, L: 80, d: 16384, ctx: 2048, ref: 'Rae et al., 2021', note: 'Chinchilla 논문은 Embedding까지 세어 5.76×10²³으로 계산' },
      { n: 'Chinchilla 70B', N: 70e9, D: 1.4e12, L: 80, d: 8192, ctx: 2048, ref: 'Hoffmann et al., 2022', note: 'Gopher와 같은 compute 예산' },
      { n: 'LLaMA 7B', N: 6.7e9, D: 1.0e12, L: 32, d: 4096, ctx: 2048, ref: 'Touvron et al., 2023', note: 'Chinchilla 권장(≈140B)의 7배 데이터' },
      { n: 'LLaMA 65B', N: 65.2e9, D: 1.4e12, L: 80, d: 8192, ctx: 2048, ref: 'Touvron et al., 2023', note: '' }
    ];
    let sel = 2, custom = { N: 1e9, D: 20e9 };
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', {}, wrap);
    const right = h('div', { class: 'info-card' }, wrap);
    h('div', { class: 'flop-head' }, left, '<div>Model</div><div>학습 compute (6ND, log)</div><div>Tokens / param (log, 점선 = 20)</div>');
    const list = h('div', {}, left);
    const cust = h('div', { class: 'viz-controls', style: 'margin-top:14px' }, left);
    h('span', { class: 'viz-label' }, cust, 'Custom');
    const sN = h('label', { class: 'viz-slider' }, cust, 'N <input type="range" min="7" max="12.5" step="0.01"> <span class="val"></span>');
    const sD = h('label', { class: 'viz-slider' }, cust, 'D <input type="range" min="9" max="13.3" step="0.01"> <span class="val"></span>');
    const iN = sN.querySelector('input'), iD = sD.querySelector('input');
    iN.value = L10(custom.N); iD.value = L10(custom.D);
    iN.oninput = () => { custom.N = Math.pow(10, +iN.value); sel = P.length; draw(); };
    iD.oninput = () => { custom.D = Math.pow(10, +iD.value); sel = P.length; draw(); };
    const cx = lc => Math.max(2, Math.min(100, (lc - 19) / (25 - 19) * 100));
    const tx = r => Math.max(2, Math.min(100, (L10(r)) / L10(3000) * 100));
    function draw() {
      const rowsData = P.concat([{ n: 'Custom', N: custom.N, D: custom.D, L: null, ref: '슬라이더', note: '' }]);
      list.innerHTML = '';
      rowsData.forEach((p, i) => {
        const Cf = 6 * p.N * p.D, r = p.D / p.N;
        const row = h('div', { class: 'flop-row' + (i === sel ? ' sel' : '') }, list,
          `<div class="name">${p.n}<small>${si(p.N)} · ${si(p.D)} tokens</small></div>
           <div class="hbar"><i style="width:${cx(L10(Cf))}%;background:${C.a}"></i><span>${sci(Cf, 1)}</span></div>
           <div class="hbar"><i style="width:${tx(r)}%;background:${r > 40 ? C.v : C.m}"></i><b class="ref" style="left:${tx(20)}%"></b><span>${r >= 100 ? Math.round(r) : r.toFixed(1)}</span></div>`);
        row.onclick = () => { sel = i; draw(); };
      });
      sN.querySelector('.val').textContent = si(custom.N);
      sD.querySelector('.val').textContent = si(custom.D);
      const p = rowsData[sel];
      const Cf = 6 * p.N * p.D;
      const pfd = Cf / 8.64e19;
      const gpuDays = Cf / (312e12 * 0.4) / 86400;
      let attn = '';
      if (p.L) {
        const extra = 3 * 2 * p.L * p.ctx * p.d; // training: fwd+bwd ≈ 3× forward
        const share = extra / (6 * p.N) * 100;
        attn = `<tr><td>Attention 항 · <span class="mono">2·n<sub>layer</sub>·n<sub>ctx</sub>·d</span></td><td class="num">+${share.toFixed(1)}%</td></tr>`;
      }
      right.innerHTML = `
        <h5>${p.n}</h5>
        <div class="shape">${p.ref}</div>
        <div class="kpi">
          <div><div class="lab">학습 FLOPs</div><div class="val a">${sci(Cf, 2)}</div></div>
          <div><div class="lab">PF-days</div><div class="val">${pfd >= 100 ? Math.round(pfd).toLocaleString() : pfd.toPrecision(3)}</div></div>
        </div>
        <table class="readout">
          <tr><td>토큰당 학습 비용 6N</td><td class="num">${sci(6 * p.N, 2)}</td></tr>
          <tr><td>토큰당 추론 비용 2N</td><td class="num">${sci(2 * p.N, 2)}</td></tr>
          ${attn}
          <tr><td>Tokens / param</td><td class="num">${(p.D / p.N).toFixed(1)}</td></tr>
          <tr><td>Chinchilla 권장 D (≈20N)</td><td class="num">${si(20 * p.N)}</td></tr>
          <tr class="hl"><td>A100 GPU-days (가정: 312 TFLOP/s × 40%)</td><td class="num">${Math.round(gpuDays).toLocaleString()}</td></tr>
        </table>
        <p class="viz-note" style="margin-top:10px">${p.note || '6ND는 Attention의 문맥 길이 항, Embedding, 비선형 연산을 무시한 근사다.'}</p>`;
    }
    draw();
  }

  /* ================================================================
     ISOFLOP explorer (Chinchilla Approach 2/3)
     ================================================================ */
  function isoflop() {
    const root = document.getElementById('iso-viz');
    if (!root) return;
    let lc = L10(5.76e23), pickN = null;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const sl = h('label', { class: 'viz-slider' }, ctr, '<span class="viz-label">Compute C</span> <input type="range" min="18" max="26" step="0.01" style="width:220px"> <span class="val" style="min-width:110px"></span>');
    const inp = sl.querySelector('input'); inp.value = lc;
    inp.oninput = () => { lc = +inp.value; pickN = null; draw(); };
    [['10²¹', 21], ['GPT-3 (3.14×10²³)', L10(3.14e23)], ['Gopher (5.76×10²³)', L10(5.76e23)], ['10²⁵', 25]].forEach(([l, v]) => {
      const b = h('button', { class: 'viz-btn' }, ctr, l); b.onclick = () => { lc = v; inp.value = v; pickN = null; draw(); };
    });
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', { style: 'position:relative' }, wrap);
    const right = h('div', { class: 'info-card' }, wrap);
    const T = tip(left);
    // waste: compute needed by an optimal allocation to match loss l
    function ceqFor(l) {
      let lo = 10, hi = 32;
      for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (Lopt3(Math.pow(10, m)) > l) lo = m; else hi = m; }
      return Math.pow(10, (lo + hi) / 2);
    }
    function draw() {
      const Cf = Math.pow(10, lc);
      inp.parentNode.querySelector('.val').innerHTML = sci(Cf, 2) + ' FLOPs';
      left.querySelectorAll('svg').forEach(n => n.remove());
      const W = 620, H = 340;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}` });
      left.insertBefore(svg, left.firstChild);
      const box = { x0: 60, x1: 600, y0: 14, y1: 290 };
      const ax = axes(svg, box, [1e7, 1e13], [1.7, 3.6], { xfmt: v => si(v), yticks: [1.8, 2.0, 2.2, 2.4, 2.6, 2.8, 3.0, 3.2, 3.4], yfmt: v => v.toFixed(1), xlabel: '모델 크기 N (같은 C 안에서 D = C / 6N)', ylabel: 'L̂(N, D)' });
      const { X, Y, Xinv } = ax;
      const clip = clipPath(svg, 'iso-clip', box);
      const lay = s('g', { 'clip-path': clip }, svg);
      const Ns = logspace(7, 13, 260);
      for (let k = 18; k <= 26; k++) {
        const c = Math.pow(10, k);
        const pts = Ns.filter(N => c / 6 / N > 1e6).map(N => [X(N), Y(Lnd(N, c / 6 / N))]);
        s('path', { d: poly(pts), fill: 'none', stroke: C.e, 'stroke-opacity': 0.45, 'stroke-width': 1 }, lay);
        const nb = Nopt3(c);
        if (Lopt3(c) < 3.55) {
          const t = s('text', { x: X(nb), y: Y(Lopt3(c)) + 13, 'font-size': 9, fill: C.e, 'text-anchor': 'middle' }, lay);
          s('tspan', {}, t, '10'); s('tspan', { dy: -4, 'font-size': 7 }, t, String(k));
        }
      }
      // frontier through minima
      const fr = logspace(17, 27, 80).map(c => [X(Nopt3(c)), Y(Lopt3(c))]);
      s('path', { d: poly(fr), fill: 'none', stroke: C.q, 'stroke-width': 1.2, 'stroke-dasharray': '4 3' }, lay);
      // selected budget
      const pts = Ns.filter(N => Cf / 6 / N > 1e6).map(N => [X(N), Y(Lnd(N, Cf / 6 / N))]);
      s('path', { d: poly(pts), fill: 'none', stroke: C.a, 'stroke-width': 2.8 }, lay);
      const n3 = Nopt3(Cf), n1 = Nopt1(Cf);
      const p3 = [X(n3), Y(Lnd(n3, Cf / 6 / n3))], p1 = [X(n1), Y(Lnd(n1, Cf / 6 / n1))];
      s('circle', { cx: p1[0], cy: p1[1], r: 6, fill: C.m, stroke: '#fff', 'stroke-width': 1.5 }, lay);
      s('circle', { cx: p3[0], cy: p3[1], r: 6.5, fill: C.q, stroke: '#fff', 'stroke-width': 1.5 }, lay);
      s('text', { x: p3[0] - 10, y: p3[1] + 18, 'font-size': 11, 'font-weight': 600, fill: C.q, 'text-anchor': 'end', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 }, lay, 'Approach 3 최소점');
      s('text', { x: p1[0] + 10, y: p1[1] + 18, 'font-size': 11, 'font-weight': 600, fill: C.m, 'text-anchor': 'start', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 }, lay, 'Table 3 (Approach 1)');
      if (pickN) {
        const pp = [X(pickN), Y(Lnd(pickN, Cf / 6 / pickN))];
        s('circle', { cx: pp[0], cy: pp[1], r: 6, fill: '#222', stroke: '#fff', 'stroke-width': 1.5 }, lay);
      }
      const hit = s('rect', { x: box.x0, y: box.y0, width: box.x1 - box.x0, height: box.y1 - box.y0, fill: 'transparent', style: 'cursor:pointer' }, svg);
      const toN = ev => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const p = pt.matrixTransform(svg.getScreenCTM().inverse()); return Math.min(Cf / 6 / 1e6, Math.max(1e7, Xinv(p.x))); };
      hit.addEventListener('mousemove', ev => {
        const N = toN(ev), D = Cf / 6 / N, l = Lnd(N, D);
        const w = 1 - ceqFor(l) / Cf;
        T.show(ev, `N = ${si(N)}, D = ${si(D)}<br>D/N = ${(D / N).toFixed(1)}<br>L̂ = ${l.toFixed(3)}<br>compute 낭비 ≈ ${(w * 100).toFixed(1)}%<br><span style="color:#666">클릭하면 이 크기를 선택</span>`);
      });
      hit.addEventListener('mouseleave', () => T.hide());
      hit.addEventListener('click', ev => { pickN = toN(ev); draw(); });
      // readout
      const d3 = Cf / 6 / n3, d1 = Cf / 6 / n1;
      let pick = '';
      if (pickN) {
        const D = Cf / 6 / pickN, l = Lnd(pickN, D), w = 1 - ceqFor(l) / Cf;
        pick = `<tr class="hl"><td>선택한 N = ${si(pickN)}</td><td class="num">${si(D)}</td><td class="num">${(D / pickN).toFixed(1)}</td></tr>
                <tr class="hl"><td colspan="3">L̂ = ${l.toFixed(3)} — 최적 배분이라면 compute의 <b>${((1 - w) * 100).toFixed(1)}%</b>만으로 같은 손실에 도달한다.</td></tr>`;
      }
      right.innerHTML = `
        <h5>IsoFLOP 단면</h5>
        <div class="shape">C = ${sci(Cf, 2)} FLOPs · L̂ 최소 = ${Lopt3(Cf).toFixed(3)}</div>
        <table class="readout">
          <tr><th></th><th>N</th><th>D</th><th>D/N</th></tr>
          <tr><td style="color:${C.q};font-weight:600">Approach 3 식</td><td class="num">${si(n3)}</td><td class="num">${si(d3)}</td><td class="num">${(d3 / n3).toFixed(0)}</td></tr>
          <tr><td style="color:${C.m};font-weight:600">Table 3 보간</td><td class="num">${si(n1)}</td><td class="num">${si(d1)}</td><td class="num">${(d1 / n1).toFixed(0)}</td></tr>
        </table>
        ${pick ? `<table class="readout" style="margin-top:8px"><tr><th></th><th>D</th><th>D/N</th></tr>${pick}</table>` : ''}
        <h5 style="margin-top:14px">Compute가 10배 늘면</h5>
        <table class="readout">
          <tr><th>규칙</th><th>N</th><th>D</th></tr>
          <tr><td>Kaplan (N ∝ C<sup>0.73</sup>)</td><td class="num">× ${Math.pow(10, 0.73).toFixed(2)}</td><td class="num">× ${Math.pow(10, 0.27).toFixed(2)}</td></tr>
          <tr><td>Chinchilla A1 (a = 0.50)</td><td class="num">× ${Math.pow(10, 0.5).toFixed(2)}</td><td class="num">× ${Math.pow(10, 0.5).toFixed(2)}</td></tr>
          <tr><td>Chinchilla A3 (a = 0.46)</td><td class="num">× ${Math.pow(10, EA).toFixed(2)}</td><td class="num">× ${Math.pow(10, EB).toFixed(2)}</td></tr>
        </table>`;
    }
    draw();
  }

  /* ================================================================
     OVER-TRAINING: training + inference compute (Sardana et al.)
     ================================================================ */
  function overtrain() {
    const root = document.getElementById('ot-viz');
    if (!root) return;
    let lN0 = L10(13e9), lInf = L10(2e12);
    const ctr = h('div', { class: 'viz-controls' }, root);
    const s1 = h('label', { class: 'viz-slider' }, ctr, '<span class="viz-label">기준 Chinchilla 모델</span> <input type="range" min="9" max="11.3" step="0.01"> <span class="val"></span>');
    const s2 = h('label', { class: 'viz-slider' }, ctr, '<span class="viz-label">평생 추론 토큰 D<sub>inf</sub></span> <input type="range" min="9" max="15" step="0.01"> <span class="val" style="min-width:60px"></span>');
    const i1 = s1.querySelector('input'), i2 = s2.querySelector('input');
    i1.value = lN0; i2.value = lInf;
    i1.oninput = () => { lN0 = +i1.value; draw(); };
    i2.oninput = () => { lInf = +i2.value; draw(); };
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', { style: 'position:relative' }, wrap);
    const right = h('div', { class: 'info-card' }, wrap);
    const T = tip(left);
    function draw() {
      const N0 = Math.pow(10, lN0), Dinf = Math.pow(10, lInf);
      s1.querySelector('.val').textContent = si(N0);
      s2.querySelector('.val').textContent = si(Dinf);
      // target loss: loss of the compute-optimal (Approach 3) model with N0 params
      const C0 = 6 * Math.pow(N0 / G, 1 / EA);
      const D0 = C0 / 6 / N0, ell = Lnd(N0, D0);
      const Nmin = Math.pow(CH.A / (ell - CH.E), 1 / CH.al);
      const Ns = logspace(L10(Nmin) + 0.01, L10(N0) + 0.5, 300);
      const rows = Ns.map(N => { const D = Dneed(N, ell); return { N, D, tr: 6 * N * D, inf: 2 * N * Dinf }; }).filter(r => Number.isFinite(r.D));
      rows.forEach(r => { r.tot = r.tr + r.inf; });
      const best = rows.reduce((a, b) => (b.tot < a.tot ? b : a));
      const base = { N: N0, D: D0, tr: 6 * N0 * D0, inf: 2 * N0 * Dinf }; base.tot = base.tr + base.inf;
      left.querySelectorAll('svg').forEach(n => n.remove());
      const W = 620, H = 340;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}` });
      left.insertBefore(svg, left.firstChild);
      const box = { x0: 64, x1: 600, y0: 14, y1: 290 };
      const ymin = Math.max(Math.min(base.tr, base.inf, best.tr, best.inf) / 2, base.tot / 40);
      const ymax = base.tot * 5;
      const xd = [rows[0].N, rows[rows.length - 1].N];
      const yminor = []; for (let k = Math.floor(L10(ymin)); k <= Math.ceil(L10(ymax)); k++) [2, 5].forEach(m => { const v = m * Math.pow(10, k); if (v > ymin && v < ymax) yminor.push(v); });
      const ax = axes(svg, box, xd, [ymin, ymax], { ylog: true, yminor, yfmt: v => { const e = Math.floor(L10(v) + 1e-9); return (v / Math.pow(10, e)).toFixed(0) + 'e' + e; }, xfmt: v => si(v), xlabel: '모델 크기 N (같은 손실 L̂ = ' + ell.toFixed(3) + '을 내도록 D를 맞춤)', ylabel: 'FLOPs' });
      const { X, Y, Xinv } = ax;
      // minor x ticks for narrow ranges
      [1, 2, 5].forEach(m => { for (let k = 7; k <= 12; k++) { const v = m * Math.pow(10, k); if (v > xd[0] && v < xd[1] && m !== 1) { s('line', { x1: X(v), x2: X(v), y1: box.y0, y2: box.y1, stroke: 'rgba(0,0,0,0.04)' }, svg); s('text', { x: X(v), y: box.y1 + 15, 'font-size': 10, fill: 'rgba(0,0,0,0.4)', 'text-anchor': 'middle' }, svg, si(v)); } } });
      const clip = clipPath(svg, 'ot-clip', box);
      const lay = s('g', { 'clip-path': clip }, svg);
      s('path', { d: poly(rows.map(r => [X(r.N), Y(Math.max(r.tr, ymin / 2))])), fill: 'none', stroke: C.m, 'stroke-width': 2 }, lay);
      s('path', { d: poly(rows.map(r => [X(r.N), Y(r.inf)])), fill: 'none', stroke: C.a, 'stroke-width': 2 }, lay);
      s('path', { d: poly(rows.map(r => [X(r.N), Y(r.tot)])), fill: 'none', stroke: '#222', 'stroke-width': 2.8 }, lay);
      const lab = (txt, x, y, col) => s('text', { x, y, 'font-size': 11, 'font-weight': 600, fill: col, 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 }, lay, txt);
      const rA = rows[Math.floor(rows.length * 0.72)], rB = rows[Math.floor(rows.length * 0.93)], rR = rows[rows.length - 1];
      lab('학습 6N·D(N)', X(rA.N) - 40, Y(rA.tr) + (rA.tr > rA.inf ? -8 : 16), C.m);
      lab('추론 2N·Dinf', X(rB.N) - 70, Y(rB.inf) + (rB.inf > rB.tr ? -8 : 16), C.a);
      lab('합계', X(rR.N) - 30, Y(rR.tot) - 8, '#222');
      // markers
      s('line', { x1: X(N0), x2: X(N0), y1: box.y0, y2: box.y1, stroke: C.q, 'stroke-dasharray': '3 3' }, lay);
      s('circle', { cx: X(N0), cy: Y(base.tot), r: 6.5, fill: C.q, stroke: '#fff', 'stroke-width': 1.5 }, lay);
      lab('Chinchilla-optimal', X(N0) + 8, box.y0 + 14, C.q);
      s('circle', { cx: X(best.N), cy: Y(best.tot), r: 7, fill: C.v, stroke: '#fff', 'stroke-width': 1.5 }, lay);
      lab('최적', X(best.N) - 12, Y(best.tot) + 22, C.v);
      const hit = s('rect', { x: box.x0, y: box.y0, width: box.x1 - box.x0, height: box.y1 - box.y0, fill: 'transparent' }, svg);
      hit.addEventListener('mousemove', ev => {
        const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
        const p = pt.matrixTransform(svg.getScreenCTM().inverse());
        const N = Xinv(p.x); const D = Dneed(N, ell);
        if (!Number.isFinite(D)) { T.hide(); return; }
        const tot = 6 * N * D + 2 * N * Dinf;
        T.show(ev, `N = ${si(N)}, D = ${si(D)}<br>${Math.round(D / N)} tokens/param<br>합계 ${sci(tot, 2)} FLOPs<br>기준 대비 ${((tot / base.tot - 1) * 100).toFixed(1)}%`);
      });
      hit.addEventListener('mouseleave', () => T.hide());
      // readout with stacked bars
      const mx = Math.max(base.tot, best.tot);
      const bar = (r, name, col) => `
        <div style="display:grid;grid-template-columns:96px 1fr;gap:8px;align-items:center;margin:6px 0;font-size:12px">
          <div><b style="color:${col}">${name}</b><br><span style="color:#777">${si(r.N)} · ${si(r.D)}</span></div>
          <div><div class="stack" style="height:22px;margin:0;width:${(r.tot / mx * 100).toFixed(1)}%"><div style="flex-grow:${r.tr};background:${C.m}"></div><div style="flex-grow:${r.inf};background:${C.a}"></div></div>
          <span style="font-size:11px;color:#555">${sci(r.tot, 2)} FLOPs</span></div>
        </div>`;
      const saving = 1 - best.tot / base.tot;
      right.innerHTML = `
        <h5>목표 손실 L̂ = ${ell.toFixed(3)}</h5>
        <div class="shape">${si(N0)} 모델의 Chinchilla-optimal 손실 (D = ${si(D0)})</div>
        ${bar(base, 'Chinchilla', C.q)}
        ${bar(best, '추론 고려 최적', C.v)}
        <div class="legend" style="margin:6px 0 10px"><span><i style="background:${C.m}"></i>학습</span><span><i style="background:${C.a}"></i>추론</span></div>
        <div class="kpi">
          <div><div class="lab">최적 N</div><div class="val v" style="color:${C.v}">${si(best.N)}</div></div>
          <div><div class="lab">tokens/param</div><div class="val">${Math.round(best.D / best.N).toLocaleString()}</div></div>
          <div><div class="lab">총 compute 절감</div><div class="val">${(saving * 100).toFixed(1)}%</div></div>
        </div>
        <p class="viz-note">추론 수요가 0이면 최적점은 Chinchilla 점과 같다. 수요가 커질수록 최적점은 왼쪽(더 작은 모델, 더 많은 토큰)으로 이동한다.</p>`;
    }
    draw();
  }

  function init() { hero(); powerlaw(); flops(); isoflop(); overtrain(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', () => {
    ['pl-viz'].forEach(id => { const el = document.getElementById(id); if (el) { el.innerHTML = ''; } });
    powerlaw();
  });
})();
