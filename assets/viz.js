/* Shared helpers for interactive figures. Usage in an article's figures.js:
   const { s, h, tip, axes, poly, slider, buttons, C } = VIZ; */
window.VIZ = (function () {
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

  // labelled range input; cb(value) runs on input. fmt(value) formats the readout.
  function slider(parent, label, o, cb) {
    const w = h('label', { class: 'viz-slider' }, parent);
    h('span', { class: 'viz-label' }, w, label);
    const i = h('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1, value: o.value, 'aria-label': label.replace(/<[^>]+>/g, '') }, w);
    const f = o.fmt || (v => v), v = h('span', { class: 'val' }, w, f(+o.value));
    i.addEventListener('input', () => { v.innerHTML = f(+i.value); cb(+i.value); });
    return { input: i, get value() { return +i.value; }, set(x) { i.value = x; v.innerHTML = f(+i.value); } };
  }
  // exclusive buttons; items = [[value, label], ...]
  function buttons(parent, items, value, cb) {
    const bs = items.map(([v, l]) => {
      const b = h('button', { type: 'button', class: 'viz-btn' + (v === value ? ' active' : ''), 'aria-pressed': v === value }, parent, l);
      b.addEventListener('click', () => {
        bs.forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
        cb(v);
      });
      return b;
    });
    return bs;
  }
  return { s, h, tip, tex, si, sci, pow10, axes, clipPath, poly, logspace, slider, buttons, C, NS };
})();
