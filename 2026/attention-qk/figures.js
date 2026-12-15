/* Interactive figures for "Attention을 Feature로 설명하기 — QK Tracing과 HeadVis".
   Every number shown in the toy figures is computed exactly in the browser from a small,
   hand-built toy attention head (feature dictionary + W_Q, W_K). The toy weights are
   illustrative — they are NOT taken from Claude, Gemma or any real model. */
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
  function softmax(arr) {
    const fin = arr.filter(Number.isFinite);
    const m = Math.max(...fin);
    const ex = arr.map(v => (Number.isFinite(v) ? Math.exp(v - m) : 0));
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
  const fmt = (v, d = 2) => (Number.isFinite(v) ? (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d) : '−∞');
  const fmtu = (v, d = 2) => v.toFixed(d);
  const dot = (a, b) => a.reduce((acc, v, i) => acc + v * b[i], 0);
  const matvec = (W, x) => W.map(row => dot(row, x));

  /* ================================================================
     TOY ATTENTION HEAD (shared by several figures)
     residual stream: 8 dims = 7 feature directions + 1 constant (bias) direction
     ================================================================ */
  const TOY = (function () {
    const FEATS = [
      { id: 'aunt', ko: 'Aunt·가족 호칭' },
      { id: 'sad', ko: '슬픔 문맥' },
      { id: 'name', ko: '사람 이름' },
      { id: 'auntname', ko: 'Aunt/Uncle의 이름' },
      { id: 'punct', ko: '구두점' },
      { id: 'func', ko: '기능어' },
      { id: 'verb', ko: '동사' }
    ];
    const D = 8, CONST = 7, NF = FEATS.length;
    const fi = id => FEATS.findIndex(f => f.id === id);
    // dictionary (decoder) vectors: nearly, but not exactly, orthogonal
    const r = rng(42);
    const V = FEATS.map((_, i) => {
      const v = new Array(D).fill(0);
      v[i] = 1;
      for (let d = 0; d < NF; d++) v[d] += 0.12 * (r() * 2 - 1);
      const n = Math.sqrt(dot(v, v));
      return v.map(x => x / n);
    });
    const BIAS = new Array(D).fill(0); BIAS[CONST] = 1;
    // W_Q, W_K : d_head = 4 rows, D columns. Columns follow the feature order + const.
    //            aunt  sad  name  aname punct func verb const
    const WQ = [[1.1, 0, 0, 0, 0, 0, 0, 0.7],    // head-dim 0: "look for a name"
                [1.5, 0, 0, 0, 0, 0, 0, 0],      // head-dim 1: "look for the aunt's name"
                [1.0, 0, 0, 0, 0, 0, 0, 0],      // head-dim 2: "avoid other Aunt tokens"
                [0, 0.9, 0, 0, 0, 0, 0, 0]];     // head-dim 3: "emotion -> clause boundary"
    const WK = [[0, 0, 1.3, 0.4, 0, 0, 0, 0.3],
                [0, 0, 0, 1.7, 0, 0, 0, 0],
                [-1.2, 0, 0, 0, 0, 0, 0, 0],
                [0, 0.4, 0, 0, 0.9, 0, 0, 0]];
    const TOKS = ['Bob', 'and', 'I', 'visited', 'Aunt', 'Sally', '.', 'When', 'I', 'felt', 'sad', ',', 'Aunt'];
    const ACTS = [
      { name: 0.9 }, { func: 0.8 }, { func: 0.9 }, { verb: 1.0 }, { aunt: 1.0 }, { name: 0.9, auntname: 0.8 },
      { punct: 1.0 }, { func: 0.8 }, { func: 0.9 }, { verb: 0.8, sad: 0.4 }, { sad: 1.0 }, { punct: 0.9, sad: 0.3 },
      { aunt: 1.0, sad: 0.5 }
    ];
    const QPOS = TOKS.length - 1;
    const re = rng(7);
    const ERR = TOKS.map(() => {
      const e = new Array(D).fill(0);
      for (let d = 0; d < NF; d++) e[d] = re() * 2 - 1;
      const n = Math.sqrt(dot(e, e));
      return e.map(x => 0.12 * x / n);
    });
    // components of the residual stream at a position: features, bias, error
    function comps(pos, opts) {
      opts = opts || {};
      const acts = Object.assign({}, (opts.acts && opts.acts[pos]) || ACTS[pos]);
      const out = [];
      FEATS.forEach((f, i) => {
        let a = acts[f.id] || 0;
        if (opts.scale && opts.scale[pos] && opts.scale[pos][f.id] !== undefined) a *= opts.scale[pos][f.id];
        if (a !== 0) out.push({ kind: 'feat', id: f.id, label: f.ko, a, vec: V[i].map(x => x * a) });
      });
      out.push({ kind: 'bias', label: 'Bias', a: 1, vec: BIAS.slice() });
      out.push({ kind: 'err', label: 'Error', a: 1, vec: ERR[pos].slice() });
      return out;
    }
    function resid(cs) { const x = new Array(D).fill(0); cs.forEach(c => c.vec.forEach((v, i) => (x[i] += v))); return x; }
    // full bilinear decomposition of score(q, k)
    function decompose(qc, kc) {
      const qp = qc.map(c => matvec(WQ, c.vec));
      const kp = kc.map(c => matvec(WK, c.vec));
      const M = qp.map(a => kp.map(b => dot(a, b)));
      const total = M.flat().reduce((x, y) => x + y, 0);
      return { M, total };
    }
    function score(qc, kc) { return dot(matvec(WQ, resid(qc)), matvec(WK, resid(kc))); }
    function pattern(opts) {
      opts = opts || {};
      const toks = opts.toks || TOKS;
      const qc = comps(QPOS, opts);
      const sc = toks.map((_, j) => score(qc, comps(j, opts)));
      return { scores: sc, attn: softmax(sc) };
    }
    return { FEATS, TOKS, ACTS, QPOS, comps, decompose, score, pattern, WQ, WK };
  })();
  const kindColor = c => (c.kind === 'feat' ? null : c.kind === 'bias' ? C.e : '#b3b3b3');

  /* ================================================================
     HERO: where does the last "Aunt" look, and why?
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const toks = TOY.TOKS, Q = TOY.QPOS, n = toks.length;
    const { scores, attn } = TOY.pattern();
    const W = 1000, H = 420;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const x0 = 60, dx = (W - 120) / (n - 1), ty = 200;
    const X = j => x0 + j * dx;
    const qc = TOY.comps(Q);
    let sel = 5;

    s('text', { x: X(Q), y: ty + 44, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.q, 'font-weight': 700 }, svg, 'QUERY');
    const gArc = s('g', {}, svg);
    const gTok = s('g', {}, svg);
    const gDec = s('g', {}, svg);

    function drawArcs() {
      gArc.innerHTML = '';
      for (let j = 0; j < Q; j++) {
        const a = attn[j];
        const hgt = 30 + (Q - j) * 11;
        const d = `M${X(Q)},${ty - 18} C${X(Q)},${ty - 18 - hgt} ${X(j)},${ty - 18 - hgt} ${X(j)},${ty - 18}`;
        s('path', { d, fill: 'none', stroke: C.a, 'stroke-width': 0.8 + 14 * a, 'stroke-opacity': j === sel ? 0.9 : 0.25 + 0.5 * a, 'stroke-linecap': 'round' }, gArc);
        if (a > 0.02) s('text', { x: (X(Q) + X(j)) / 2, y: ty - 18 - hgt * 0.75 - 6 - (0.8 + 14 * a) / 2, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.a, 'font-weight': j === sel ? 700 : 400 }, gArc, (a * 100).toFixed(0) + '%');
      }
    }
    function drawToks() {
      gTok.innerHTML = '';
      toks.forEach((t, j) => {
        const g = s('g', { style: j < Q ? 'cursor:pointer' : '' }, gTok);
        const isQ = j === Q;
        s('rect', { x: X(j) - dx / 2 + 3, y: ty - 16, width: dx - 6, height: 30, rx: 4,
          fill: isQ ? C.ql : j === sel ? C.kl : '#f6f6f6', stroke: isQ ? C.q : j === sel ? C.k : 'rgba(0,0,0,0.08)' }, g);
        s('text', { x: X(j), y: ty + 4, 'text-anchor': 'middle', 'font-size': 13, fill: '#222', 'font-weight': isQ || j === sel ? 700 : 400 }, g, t);
        if (j < Q) {
          s('text', { x: X(j), y: ty + 30, 'text-anchor': 'middle', 'font-size': 9.5, fill: 'rgba(0,0,0,0.45)' }, g, 's=' + scores[j].toFixed(1));
          g.addEventListener('mouseenter', () => { sel = j; drawArcs(); drawToks(); drawDec(); });
          g.addEventListener('click', () => { sel = j; drawArcs(); drawToks(); drawDec(); });
        }
      });
    }
    function drawDec() {
      gDec.innerHTML = '';
      const kc = TOY.comps(sel);
      const { M, total } = TOY.decompose(qc, kc);
      const terms = [];
      M.forEach((row, i) => row.forEach((v, j) => terms.push({ q: qc[i], k: kc[j], v })));
      terms.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
      const top = terms.slice(0, 4);
      const rest = total - top.reduce((a, t) => a + t.v, 0);
      const y0 = 268;
      s('text', { x: 60, y: y0 - 8, 'font-size': 12, 'font-weight': 700, fill: '#222' }, gDec,
        `score(Aunt → ${toks[sel]}) = ${total.toFixed(2)}  =  query 성분 × key 성분 상호작용의 합`);
      const rows = top.concat([{ rest: true, v: rest }]);
      const mid = 640, sc = 60;
      s('line', { x1: mid, x2: mid, y1: y0, y2: y0 + rows.length * 26, stroke: 'rgba(0,0,0,0.25)' }, gDec);
      rows.forEach((t, r) => {
        const y = y0 + r * 26 + 4;
        if (t.rest) {
          s('text', { x: 60, y: y + 13, 'font-size': 12, fill: 'rgba(0,0,0,0.55)' }, gDec, `나머지 ${terms.length - 4}개 항의 합`);
        } else {
          s('text', { x: 60, y: y + 13, 'font-size': 12, fill: t.q.kind === 'feat' ? C.q : '#777', 'font-weight': 600 }, gDec, t.q.label);
          s('text', { x: 60 + 150, y: y + 13, 'font-size': 12, fill: '#999' }, gDec, '×');
          s('text', { x: 60 + 170, y: y + 13, 'font-size': 12, fill: t.k.kind === 'feat' ? C.k : '#777', 'font-weight': 600 }, gDec, t.k.kind === 'bias' ? 'Key bias (모든 key에 공통 → Softmax 후 무의미)' : t.k.label);
        }
        const w = Math.min(300, Math.abs(t.v) * sc);
        s('rect', { x: t.v >= 0 ? mid : mid - w, y: y + 2, width: Math.max(1, w), height: 15, rx: 2, fill: t.v >= 0 ? C.a : C.m, 'fill-opacity': t.rest ? 0.35 : 0.85 }, gDec);
        s('text', { x: t.v >= 0 ? mid + w + 6 : mid - w - 6, y: y + 14, 'text-anchor': t.v >= 0 ? 'start' : 'end', 'font-size': 11, fill: '#444' }, gDec, fmt(t.v));
      });
    }
    drawArcs(); drawToks(); drawDec();
  }

  /* ================================================================
     FIG: what attribution graphs freeze (OV vs QK)
     ================================================================ */
  function freeze() {
    const root = document.getElementById('freeze-viz');
    if (!root) return;
    const modes = [
      { key: 'frozen', label: '① Attribution Graph (QK 동결)' },
      { key: 'qk', label: '② + QK Attribution' },
      { key: 'heads', label: '③ + Head Loading' }
    ];
    let mode = 0;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const btns = modes.map((m, i) => { const b = h('button', { class: 'viz-btn' }, ctr, m.label); b.onclick = () => { mode = i; render(); }; return b; });
    const wrap = h('div', { class: 'freeze-wrap' }, root);
    const svgBox = h('div', {}, wrap);
    const note = h('div', { class: 'viz-note' }, wrap);
    const T = tip(root);
    const aS = TOY.pattern().attn[5].toFixed(2);
    const W = 760, H = 340;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, svgBox);

    const notes = [
      '<b>① 원래의 Attribution Graph.</b> Key 위치(<i>Sally</i>)의 feature가 Query 위치(<i>Aunt</i>)의 feature에 주는 영향은 Value → Output, 즉 <b style="color:var(--v)">OV 회로</b>를 따라 선형으로 계산된다. 이때 Attention 패턴 \\(A\\)는 <b>상수로 고정</b>된다. 그래프는 &ldquo;Sally를 봤기 때문에 Sally라고 말했다&rdquo;는 edge를 보여 주지만, <em>왜</em> 그 위치를 봤는지는 회색 영역 안에 갇혀 있다. 여러 Head의 기여도 하나의 edge로 합쳐져 있다.',
      '<b>② QK Attribution.</b> 동결되어 있던 점수 \\(x_q^\\top W_{QK} x_k\\)를 양쪽 residual stream의 feature 성분으로 전개한다. Query 쪽 &ldquo;Aunt&rdquo; feature와 Key 쪽 &ldquo;Aunt/Uncle의 이름&rdquo; feature의 상호작용이 점수를 끌어올렸다는 식의 설명을 얻는다. 단, 이것은 Softmax <em>이전</em> 점수에 대한 설명이다.',
      '<b>③ Head Loading.</b> 한 edge를 Head별 항으로 나눈다. 인접한 층 사이의 edge \\(a_s a_t\\, v_t^\\top O_h V_h v_s \\cdot A_h(p_s, p_t)\\)를 Head마다 따로 저장하면, &ldquo;이 edge는 주로 H2가 날랐다&rdquo;를 알 수 있고, 그 Head의 QK Attribution을 열어 볼 수 있다. 막대 길이는 예시 값이다.'
    ];

    function box(x, y, w, hgt, label, col, light, opts) {
      opts = opts || {};
      const g = s('g', { style: 'cursor:default' }, svg);
      s('rect', { x, y, width: w, height: hgt, rx: 5, fill: light, stroke: col, 'stroke-width': 1.3, 'stroke-dasharray': opts.dash || '' }, g);
      label.split('\n').forEach((l, i, arr) => s('text', { x: x + w / 2, y: y + hgt / 2 + 4 + (i - (arr.length - 1) / 2) * 14, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#222', 'font-weight': opts.bold ? 700 : 500 }, g, l));
      if (opts.tip) { g.addEventListener('mousemove', e => T.show(e, opts.tip)); g.addEventListener('mouseleave', () => T.hide()); }
      return g;
    }
    function arrow(x1, y1, x2, y2, col, w, opts) {
      opts = opts || {};
      const mx = (x1 + x2) / 2;
      const d = opts.straight ? `M${x1},${y1} L${x2},${y2}` : `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
      s('path', { d, fill: 'none', stroke: col, 'stroke-width': w || 2, 'stroke-opacity': opts.op || 0.85, 'marker-end': 'url(#fz-arr)', 'stroke-dasharray': opts.dash || '' }, svg);
    }

    function render() {
      btns.forEach((b, i) => b.classList.toggle('active', i === mode));
      note.innerHTML = notes[mode];
      if (window.renderMathInElement) renderMathInElement(note, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
      svg.innerHTML = '';
      const defs = s('defs', {}, svg);
      const mk = s('marker', { id: 'fz-arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, defs);
      s('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#555' }, mk);

      // residual stream columns
      [[90, 'Key 위치: “Sally”', C.k], [670, 'Query 위치: 마지막 “Aunt”', C.q]].forEach(([x, t, c]) => {
        s('line', { x1: x, x2: x, y1: 40, y2: H - 24, stroke: c, 'stroke-width': 6, 'stroke-opacity': 0.18 }, svg);
        s('text', { x, y: 26, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: c }, svg, t);
      });
      // OV path (always active)
      const qkOn = mode >= 1;
      box(20, 260, 140, 40, '“Sally” feature', C.k, C.kl, { tip: 'Key 위치의 source feature (activation a<sub>s</sub>, decoder 벡터 v<sub>s</sub>)' });
      box(600, 260, 140, 40, '“say Sally” feature', C.q, C.ql, { tip: 'Query 위치의 target feature (a<sub>t</sub>, v<sub>t</sub>)' });
      // heads
      const heads = [{ n: 'H1', w: 0.15 }, { n: 'H2', w: 0.62 }, { n: 'H3', w: 0.23 }];
      if (mode < 2) {
        box(300, 255, 160, 50, 'Attention 층의 OV\n(모든 Head의 합)', C.v, C.vl, { tip: 'W<sub>OV</sub> = W<sub>O</sub>W<sub>V</sub>: 무엇을 옮길지 결정. 선형이므로 attribution이 깔끔하다.' });
        arrow(160, 280, 298, 280, C.v, 3);
        arrow(462, 280, 598, 280, C.v, 3);
      } else {
        heads.forEach((hd, i) => {
          const y = 210 + i * 38;
          box(320, y, 120, 30, hd.n + ' OV · ' + (hd.w * 100).toFixed(0) + '%', C.v, C.vl, { bold: hd.w > 0.5, tip: `${hd.n}의 head loading (예시): edge의 ${(hd.w * 100).toFixed(0)}%` });
          arrow(160, 280, 318, y + 15, C.v, 1 + 7 * hd.w);
          arrow(442, y + 15, 598, 280, C.v, 1 + 7 * hd.w);
        });
      }
      s('text', { x: 380, y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: C.v, 'font-weight': 600 }, svg, 'OV 회로: 무엇을 옮기는가 (attribution graph의 edge)');

      // QK region
      const gx = 240, gy = 52, gw = 280, gh = 150;
      s('rect', { x: gx, y: gy, width: gw, height: gh, rx: 8, fill: qkOn ? 'rgba(125,91,208,0.05)' : 'rgba(0,0,0,0.045)', stroke: qkOn ? C.a : 'rgba(0,0,0,0.25)', 'stroke-dasharray': qkOn ? '' : '5 4' }, svg);
      s('text', { x: gx + gw / 2, y: gy + 18, 'text-anchor': 'middle', 'font-size': 11, fill: qkOn ? C.a : 'rgba(0,0,0,0.5)', 'font-weight': 600 }, svg, 'QK 회로: 어디를 보는가');
      if (!qkOn) {
        box(gx + 70, gy + 50, 140, 54, 'A(Aunt → Sally)\n= ' + aS + '  (상수)', '#999', '#eee', { bold: true, tip: 'Attribution graph를 계산할 때 attention 패턴은 고정된 상수다. 그래디언트는 이 값을 통과하지 않는다.' });
        s('text', { x: gx + gw / 2, y: gy + 130, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)' }, svg, '❄ frozen: 왜 ' + aS + '인지는 그래프에 없다');
        arrow(gx + gw / 2, gy + gh, 380, 253, '#999', 1.5, { straight: true, dash: '3 3', op: 0.7 });
      } else {
        box(gx + 14, gy + 36, 112, 34, 'Q: Aunt', C.q, C.ql, { tip: 'Query 쪽 feature' });
        box(gx + 154, gy + 36, 112, 34, 'K: Aunt/Uncle\n의 이름', C.k, C.kl, { tip: 'Key 쪽 feature' });
        box(gx + 84, gy + 92, 112, 40, 'score → softmax\n→ A = ' + aS, C.a, C.al, { tip: 'score = Σ (query 성분)ᵀ W<sub>QK</sub> (key 성분)' });
        arrow(gx + 70, gy + 71, gx + 120, gy + 91, C.q, 1.8);
        arrow(gx + 210, gy + 71, gx + 160, gy + 91, C.k, 1.8);
        arrow(670, 110, gx + gw + 2, gy + 53, C.q, 1.5, { op: 0.5 });
        arrow(90, 110, gx - 2, gy + 53, C.k, 1.5, { op: 0.5 });
        arrow(gx + gw / 2, gy + 134, 380, mode < 2 ? 253 : 208, C.a, 1.8, { straight: true });
      }
    }
    render();
  }

  /* ================================================================
     FIG: exact bilinear decomposition of one attention score
     ================================================================ */
  function bilinear() {
    const root = document.getElementById('bilinear-viz');
    if (!root) return;
    const toks = TOY.TOKS, Q = TOY.QPOS;
    let sel = 5;
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'Key 토큰');
    const btns = toks.slice(0, Q).map((t, j) => { const b = h('button', { class: 'viz-btn' }, ctr, t); b.onclick = () => { sel = j; render(); }; return b; });
    const wrap = h('div', { class: 'bil-wrap' }, root);
    const left = h('div', {}, wrap);
    const right = h('div', {}, wrap);
    const note = h('div', { class: 'viz-note', style: 'margin-top:12px' }, root);
    const qc = TOY.comps(Q);
    const defaultNote = '칸에 마우스를 올리면 그 항이 어떻게 계산되는지 볼 수 있다. 모든 칸의 합이 정확히 이 Head의 attention score다.';

    function cellColor(v, mx) {
      const a = Math.min(1, Math.abs(v) / mx);
      return v >= 0 ? `rgba(125,91,208,${0.05 + 0.8 * a})` : `rgba(201,138,60,${0.05 + 0.8 * a})`;
    }
    function render() {
      btns.forEach((b, j) => b.classList.toggle('active', j === sel));
      const kc = TOY.comps(sel);
      const { M, total } = TOY.decompose(qc, kc);
      const mx = Math.max(...M.flat().map(Math.abs), 0.5);
      left.innerHTML = '';
      const tbl = h('table', { class: 'bil-table' }, left);
      const tr0 = h('tr', {}, tbl);
      h('th', { class: 'corner' }, tr0, '<span style="color:var(--q)">query 성분 ↓</span><br><span style="color:var(--k)">key 성분 →</span>');
      kc.forEach(c => h('th', { class: 'colh ' + c.kind }, tr0, `${c.label}${c.kind === 'feat' ? `<br><span class="act">a=${fmtu(c.a)}</span>` : ''}`));
      h('th', { class: 'colh sum' }, tr0, '행 합');
      M.forEach((row, i) => {
        const tr = h('tr', {}, tbl);
        const c = qc[i];
        h('th', { class: 'rowh ' + c.kind }, tr, `${c.label}${c.kind === 'feat' ? ` <span class="act">a=${fmtu(c.a)}</span>` : ''}`);
        row.forEach((v, j) => {
          const td = h('td', { class: kc[j].kind === 'bias' ? 'keybias' : '' }, tr, fmt(v));
          td.style.background = kc[j].kind === 'bias' ? '' : cellColor(v, mx);
          td.addEventListener('mouseenter', () => {
            td.classList.add('hl-cell');
            const q = qc[i], k = kc[j];
            let why = '';
            if (q.kind === 'feat' && k.kind === 'feat') why = '<b>Feature × Feature 상호작용</b>: 두 feature가 이 Head의 QK 회로를 통해 직접 맞물린다.';
            else if (k.kind === 'bias') why = '<b>Key bias 항</b>: 모든 key 위치에서 같은 값이므로 Softmax 이후에는 아무 영향이 없다(무시 가능).';
            else if (q.kind === 'bias') why = '<b>Query bias × Key 항</b>: 질의 내용과 무관한 이 Head의 &ldquo;기본 성향&rdquo;이다(여기서는 이름을 일반적으로 선호).';
            else why = '<b>Error 항</b>: dictionary가 포착하지 못한 성분이 관여하는 부분.';
            note.innerHTML = `<span class="mono">(${q.kind === 'feat' ? 'a=' + fmtu(q.a) + '·v<sub>' + q.label + '</sub>' : q.label})ᵀ W<sub>QK</sub> (${k.kind === 'feat' ? 'a=' + fmtu(k.a) + '·v<sub>' + k.label + '</sub>' : k.label}) = ${fmt(v, 3)}</span><br>${why}`;
          });
          td.addEventListener('mouseleave', () => { td.classList.remove('hl-cell'); note.innerHTML = defaultNote; });
        });
        h('td', { class: 'sum' }, tr, fmt(row.reduce((a, b) => a + b, 0)));
      });
      const trS = h('tr', {}, tbl);
      h('th', { class: 'rowh sum' }, trS, '열 합');
      kc.forEach((_, j) => h('td', { class: 'sum' }, trS, fmt(M.reduce((a, r) => a + r[j], 0))));
      h('td', { class: 'sum total' }, trS, fmtu(total));
      // check vs direct computation
      const direct = TOY.score(qc, kc);
      h('div', { class: 'bil-check' }, left, `모든 칸의 합 = <b>${total.toFixed(4)}</b> &nbsp;·&nbsp; 직접 계산한 \\(x_q^\\top W_{QK} x_k\\) = <b>${direct.toFixed(4)}</b>`);
      if (window.renderMathInElement) renderMathInElement(left, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });

      // sorted list (like the paper's UI)
      right.innerHTML = '';
      h('div', { class: 'viz-label', style: 'margin-bottom:6px' }, right, '크기순 상호작용 목록 (Key bias 열 제외)');
      const terms = [];
      M.forEach((row, i) => row.forEach((v, j) => { if (kc[j].kind !== 'bias') terms.push({ q: qc[i], k: kc[j], v }); }));
      terms.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
      const lst = h('table', { class: 'pair-list' }, right);
      const hr = h('tr', {}, lst); h('th', {}, hr, 'Query'); h('th', {}, hr, 'Key'); h('th', { style: 'text-align:right' }, hr, 'Δ score');
      terms.slice(0, 7).forEach(t => {
        const r = h('tr', {}, lst);
        h('td', { style: `color:${t.q.kind === 'feat' ? C.q : '#888'}` }, r, t.q.label);
        h('td', { style: `color:${t.k.kind === 'feat' ? C.k : '#888'}` }, r, t.k.label);
        h('td', { class: 'num', style: `color:${t.v >= 0 ? C.a : C.m}` }, r, fmt(t.v));
      });
      const keyBias = M.reduce((a, r, i) => a + r[kc.findIndex(c => c.kind === 'bias')], 0);
      h('div', { class: 'small-note' }, right, `Key bias 열의 합 ${fmt(keyBias)}은 어느 key 위치에서나 같으므로, 다른 Key 토큰을 눌러도 바뀌지 않는다.`);
      note.innerHTML = defaultNote;
    }
    render();
  }

  /* ================================================================
     FIG: why does this head attend here? (toggle / steer features, exact softmax)
     ================================================================ */
  function steer() {
    const root = document.getElementById('steer-viz');
    if (!root) return;
    const Q = TOY.QPOS;
    const st = { qAunt: true, qSad: true, scale: 1.0, bob: true };
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'Query feature');
    const bA = h('button', { class: 'viz-btn' }, ctr, 'Aunt·가족 호칭');
    const bS = h('button', { class: 'viz-btn' }, ctr, '슬픔 문맥');
    bA.onclick = () => { st.qAunt = !st.qAunt; render(); };
    bS.onclick = () => { st.qSad = !st.qSad; render(); };
    h('span', { class: 'viz-label', style: 'margin-left:10px' }, ctr, '문맥');
    const bB = h('button', { class: 'viz-btn' }, ctr, '첫 토큰: Bob');
    bB.onclick = () => { st.bob = !st.bob; render(); };
    const ctr2 = h('div', { class: 'viz-controls' }, root);
    const sl = h('label', { class: 'viz-slider' }, ctr2, '<span class="viz-label">Key 쪽 steering: Sally의 “Aunt/Uncle의 이름” ×</span>');
    const inp = h('input', { type: 'range', min: -2, max: 2, step: 0.1, value: 1 }, sl);
    const val = h('span', { class: 'val' }, sl);
    inp.oninput = () => { st.scale = +inp.value; render(); };
    const wrap = h('div', { class: 'steer-wrap' }, root);
    const W = 640, H = 250, W2 = 330, H2 = 250;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, h('div', {}, wrap));
    const svg2 = s('svg', { viewBox: `0 0 ${W2} ${H2}` }, h('div', {}, wrap));
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, root);

    function opts(scale) {
      const acts = TOY.ACTS.map(a => Object.assign({}, a));
      if (!st.qAunt) delete acts[Q].aunt;
      if (!st.qSad) delete acts[Q].sad;
      const toks = TOY.TOKS.slice();
      if (!st.bob) { toks[0] = 'We'; acts[0] = { func: 0.9 }; }
      return { acts, toks, scale: { 5: { auntname: scale } } };
    }
    function render() {
      bA.classList.toggle('active', st.qAunt); bS.classList.toggle('active', st.qSad); bB.classList.toggle('active', st.bob);
      bB.textContent = st.bob ? '첫 토큰: Bob (이름)' : '첫 토큰: We (기능어)';
      val.textContent = st.scale.toFixed(1);
      const o = opts(st.scale);
      const { scores, attn } = TOY.pattern(o);
      const toks = o.toks;
      // bar chart of attention
      svg.innerHTML = '';
      const n = toks.length, bx = 40, bw = (W - 60) / n, base = 180, hmax = 140;
      s('text', { x: bx, y: 16, 'font-size': 11.5, 'font-weight': 700, fill: '#222' }, svg, '마지막 “Aunt”(Query)의 attention 패턴 — 정확한 Softmax');
      s('line', { x1: bx, x2: W - 20, y1: base, y2: base, stroke: 'rgba(0,0,0,0.25)' }, svg);
      toks.forEach((t, j) => {
        const x = bx + j * bw;
        const a = attn[j];
        const col = j === 5 ? C.a : j === 0 && st.bob ? '#a48fe0' : '#c9c0e6';
        s('rect', { x: x + 4, y: base - hmax * a, width: bw - 8, height: Math.max(0.5, hmax * a), fill: col, rx: 2 }, svg);
        if (a > 0.015) s('text', { x: x + bw / 2, y: base - hmax * a - 4, 'text-anchor': 'middle', 'font-size': 10, fill: '#444' }, svg, (a * 100).toFixed(0) + '%');
        s('text', { x: x + bw / 2, y: base + 16, 'text-anchor': 'middle', 'font-size': 11, fill: j === Q ? C.q : '#333', 'font-weight': j === 5 || j === Q ? 700 : 400 }, svg, t);
        s('text', { x: x + bw / 2, y: base + 32, 'text-anchor': 'middle', 'font-size': 9, fill: 'rgba(0,0,0,0.45)' }, svg, scores[j].toFixed(1));
      });
      s('text', { x: bx - 6, y: base + 32, 'text-anchor': 'end', 'font-size': 9, fill: 'rgba(0,0,0,0.45)' }, svg, 'score');
      // sweep chart
      svg2.innerHTML = '';
      const px = 40, py = 30, pw = W2 - 60, ph = 160;
      s('text', { x: px, y: 16, 'font-size': 11.5, 'font-weight': 700, fill: '#222' }, svg2, 'Steering 배율에 따른 attention');
      s('rect', { x: px, y: py, width: pw, height: ph, fill: '#fafafa', stroke: 'rgba(0,0,0,0.12)' }, svg2);
      const SX = v => px + (v + 2) / 4 * pw, SY = a => py + ph - a * ph;
      [-2, -1, 0, 1, 2].forEach(v => {
        s('line', { x1: SX(v), x2: SX(v), y1: py, y2: py + ph, stroke: 'rgba(0,0,0,0.06)' }, svg2);
        s('text', { x: SX(v), y: py + ph + 14, 'text-anchor': 'middle', 'font-size': 10, fill: '#777' }, svg2, v + '×');
      });
      [0, 0.5, 1].forEach(a => s('text', { x: px - 5, y: SY(a) + 3, 'text-anchor': 'end', 'font-size': 10, fill: '#777' }, svg2, a));
      const series = [[5, C.a, 'Sally']];
      if (st.bob) series.push([0, '#a48fe0', 'Bob']);
      series.forEach(([j, col, lab]) => {
        let d = '';
        for (let v = -2; v <= 2.0001; v += 0.05) {
          const a = TOY.pattern(opts(v)).attn[j];
          d += (d ? 'L' : 'M') + SX(v).toFixed(1) + ',' + SY(a).toFixed(1);
        }
        s('path', { d, fill: 'none', stroke: col, 'stroke-width': 2.2 }, svg2);
        const aNow = attn[j];
        s('circle', { cx: SX(st.scale), cy: SY(aNow), r: 4.5, fill: col, stroke: '#fff', 'stroke-width': 1.5 }, svg2);
        const aEnd = TOY.pattern(opts(2)).attn[j];
        s('text', { x: SX(2) + 4, y: SY(aEnd) + 4, 'font-size': 10.5, fill: col, 'font-weight': 700 }, svg2, lab);
      });
      s('text', { x: px + pw / 2, y: py + ph + 30, 'text-anchor': 'middle', 'font-size': 10, fill: '#777' }, svg2, '“Aunt/Uncle의 이름” 배율 (Key 쪽, Sally 위치)');
      // explanation
      const aS = attn[5], aB = attn[0];
      let msg = `Sally에 대한 attention = <b>${(aS * 100).toFixed(1)}%</b>`;
      if (st.bob) msg += `, Bob = <b>${(aB * 100).toFixed(1)}%</b>`;
      msg += '. ';
      if (!st.qAunt) msg += 'Query 쪽 &ldquo;Aunt&rdquo; feature를 끄면 이름을 찾을 이유가 대부분 사라진다. 남는 것은 Query bias가 만드는 약한 &ldquo;이름 선호&rdquo;뿐이다.';
      else if (st.scale < -0.25) msg += '음의 방향으로 steering하면 Sally의 점수가 오히려 깎인다. ' + (st.bob ? 'Head는 Sally 대신 다른 이름인 Bob을 더 많이 본다. ' : '') + '이 Head가 하던 induction은 사라진다.';
      else if (st.scale <= 0.25) msg += 'Key 쪽 &ldquo;Aunt/Uncle의 이름&rdquo;을 0 이하로 낮추면 Sally는 더 이상 특별하지 않다. ' + (st.bob ? '&ldquo;아무 이름이나 찾기&rdquo; 성분만 남아 Bob과 비슷하게 취급된다.' : '일반적인 이름 선호만 남는다.');
      else if (st.scale < 1) msg += '배율을 줄이면 Sally를 다른 이름과 구별해 주던 상호작용이 약해진다.';
      else msg += 'Query의 &ldquo;Aunt&rdquo;가 두 종류의 key feature(&ldquo;사람 이름&rdquo;, &ldquo;Aunt/Uncle의 이름&rdquo;)와 동시에 맞물려 Sally를 고른다. ' + (st.bob ? 'Bob도 이름이지만 두 번째 상호작용이 없다.' : '');
      if (!st.qSad && st.qAunt) msg += ' (&ldquo;슬픔 문맥&rdquo;을 끄면 구두점 쪽으로 새던 약한 attention이 줄어든다.)';
      note.innerHTML = msg;
    }
    render();
  }

  /* ================================================================
     FIG: HeadVis-like head summary on toy data (illustrative heads, exact metrics)
     ================================================================ */
  function headvis() {
    const root = document.getElementById('headvis-viz');
    if (!root) return;
    const SEQS = [
      'Q : What is the maximum upload size ? A : The maximum upload size is 25 MB'.split(' '),
      'Aunt Sally baked a pie . Later , Aunt Sally sold the pie to Bob .'.split(' '),
      'x7 q2 m9 k4 z1 x7 q2 m9 k4 z1'.split(' ')
    ];
    const NAMES = new Set(['Sally', 'Bob']);
    const PUNCT = new Set(['.', ',', '?', ':']);
    const HEADS = [
      { id: 'L1H2', d: '이전 토큰', f: (t, i, j) => (j === i - 1 ? 5 : 0) },
      { id: 'L1H5', d: '자기 자신', f: (t, i, j) => (j === i ? 4 : 0) },
      { id: 'L2H0', d: '첫 토큰(sink)', f: (t, i, j) => (j === 0 ? 3.5 : 0) },
      { id: 'L3H1', d: 'Induction', f: (t, i, j) => (j >= 1 && j < i && t[j - 1] === t[i] ? 6 : j === 0 ? 1.5 : 0) },
      { id: 'L3H6', d: '구두점', f: (t, i, j) => (PUNCT.has(t[j]) ? 3 : 0) },
      { id: 'L4H3', d: '이름', f: (t, i, j) => (NAMES.has(t[j]) ? 3.5 : j === 0 ? 1 : 0) }
    ];
    function pat(hd, t) { return t.map((_, i) => softmax(t.map((_, j) => (j <= i ? hd.f(t, i, j) : -Infinity)))); }
    // exact metrics from the toy patterns
    HEADS.forEach(hd => {
      hd.P = SEQS.map(t => pat(hd, t));
      let ind = [], self = [], prev = [], ent = [];
      SEQS.forEach((t, si) => {
        const A = hd.P[si];
        t.forEach((_, i) => {
          self.push(A[i][i]);
          if (i > 0) prev.push(A[i][i - 1]);
          ent.push(-A[i].slice(0, i + 1).reduce((a, p) => a + (p > 0 ? p * Math.log(p) : 0), 0));
          for (let j = 1; j < i; j++) if (t[j - 1] === t[i]) ind.push(A[i][j]);
        });
      });
      const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
      hd.m = { induction: mean(ind), self: mean(self), prev: mean(prev), entropy: mean(ent) };
    });
    const METRICS = { induction: 'induction score', self: 'self-attention score', prev: 'prev-token score', entropy: 'pattern entropy' };
    let ax = 'self', ay = 'induction', sel = 3, keyMode = false, hov = null;

    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'x축');
    const xb = Object.keys(METRICS).map(k => { const b = h('button', { class: 'viz-btn' }, ctr, METRICS[k]); b.onclick = () => { ax = k; render(); }; return [k, b]; });
    const ctrY = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctrY, 'y축');
    const yb = Object.keys(METRICS).map(k => { const b = h('button', { class: 'viz-btn' }, ctrY, METRICS[k]); b.onclick = () => { ay = k; render(); }; return [k, b]; });
    const wrap = h('div', { class: 'hv-wrap' }, root);
    const W = 300, H = 270;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, h('div', { class: 'hv-scatter' }, wrap));
    const panel = h('div', { class: 'hv-panel' }, wrap);
    const T = tip(root);

    function render() {
      xb.forEach(([k, b]) => b.classList.toggle('active', k === ax));
      yb.forEach(([k, b]) => b.classList.toggle('active', k === ay));
      // scatter
      svg.innerHTML = '';
      const px = 44, py = 14, pw = W - 60, ph = H - 60;
      s('rect', { x: px, y: py, width: pw, height: ph, fill: '#fafafa', stroke: 'rgba(0,0,0,0.12)' }, svg);
      const vx = HEADS.map(hd => hd.m[ax]), vy = HEADS.map(hd => hd.m[ay]);
      const rx = [Math.min(...vx), Math.max(...vx)], ry = [Math.min(...vy), Math.max(...vy)];
      const pad = r => { const d = (r[1] - r[0]) || 1; return [r[0] - 0.12 * d, r[1] + 0.12 * d]; };
      const RX = pad(rx), RY = pad(ry);
      const SX = v => px + (v - RX[0]) / (RX[1] - RX[0]) * pw, SY = v => py + ph - (v - RY[0]) / (RY[1] - RY[0]) * ph;
      [0, 0.5, 1].forEach(f => {
        const vxv = RX[0] + f * (RX[1] - RX[0]), vyv = RY[0] + f * (RY[1] - RY[0]);
        s('text', { x: px + f * pw, y: py + ph + 13, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#888' }, svg, vxv.toFixed(2));
        s('text', { x: px - 4, y: py + ph - f * ph + 3, 'text-anchor': 'end', 'font-size': 9.5, fill: '#888' }, svg, vyv.toFixed(2));
      });
      s('text', { x: px + pw / 2, y: H - 14, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#555' }, svg, METRICS[ax]);
      s('text', { x: 10, y: py + ph / 2, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#555', transform: `rotate(-90 10 ${py + ph / 2})` }, svg, METRICS[ay]);
      const placed = [];
      HEADS.forEach((hd, i) => {
        const g = s('g', { style: 'cursor:pointer' }, svg);
        const cx = SX(hd.m[ax]), cy = SY(hd.m[ay]);
        s('circle', { cx, cy, r: i === sel ? 8 : 6, fill: i === sel ? C.a : '#b9a9e6', stroke: i === sel ? '#222' : '#fff', 'stroke-width': 1.5 }, g);
        let lx = cx + 10, ly = cy + 4;
        if (lx > W - 30) lx = cx - 40;
        while (placed.some(p => Math.abs(p[0] - lx) < 38 && Math.abs(p[1] - ly) < 11)) ly += 11;
        placed.push([lx, ly]);
        if (Math.abs(ly - cy - 4) > 1) s('line', { x1: cx + 4, y1: cy, x2: lx - 2, y2: ly - 3, stroke: 'rgba(0,0,0,0.25)' }, g);
        s('text', { x: lx, y: ly, 'font-size': 10, fill: '#444' }, g, hd.id);
        g.addEventListener('click', () => { sel = i; hov = null; render(); });
        g.addEventListener('mousemove', e => T.show(e, `<b>${hd.id}</b> (${hd.d})<br>${Object.keys(METRICS).map(k => METRICS[k] + ': ' + hd.m[k].toFixed(3)).join('<br>')}`));
        g.addEventListener('mouseleave', () => T.hide());
      });
      renderPanel();
    }
    function renderPanel() {
      const hd = HEADS[sel];
      panel.innerHTML = '';
      const top = h('div', { class: 'hv-top' }, panel);
      h('b', {}, top, `${hd.id}`);
      h('span', { class: 'hv-sub' }, top, ` · 토큰 색 = ${keyMode ? 'key로서 받은 최대 attention' : 'query로서의 최대 attention'} (max over ${keyMode ? 'queries' : 'keys'})`);
      const tb = h('button', { class: 'viz-btn', style: 'margin-left:auto' }, top, keyMode ? 'query 기준으로' : 'key 기준으로 (t)');
      tb.onclick = () => { keyMode = !keyMode; hov = null; renderPanel(); };
      SEQS.forEach((t, si) => {
        const A = hd.P[si];
        const box = h('div', { class: 'hv-seq' }, panel);
        t.forEach((tok, i) => {
          let shade;
          if (hov && hov.si === si) {
            shade = keyMode ? (i >= hov.i ? A[i][hov.i] : 0) : (i <= hov.i ? A[hov.i][i] : 0);
          } else {
            shade = keyMode ? Math.max(...t.map((_, q) => (q >= i && q > 0 ? A[q][i] : 0))) : (i === 0 ? 0 : Math.max(...A[i].slice(0, i + 1)));
          }
          const isHov = hov && hov.si === si && hov.i === i;
          const sp = h('span', { class: 'hv-tok' + (isHov ? ' hov' : '') }, box, tok);
          const col = hov && hov.si === si ? (keyMode ? '74,127,224' : '224,96,90') : '201,138,60';
          sp.style.background = `rgba(${col},${0.06 + 0.8 * shade})`;
          sp.addEventListener('mouseenter', () => { hov = { si, i }; renderPanel(); });
        });
        box.addEventListener('mouseleave', () => { hov = null; renderPanel(); });
      });
      const m = hd.m;
      h('div', { class: 'small-note' }, panel, `토큰에 마우스를 올리면 그 토큰이 ${keyMode ? '어느 query로부터 attention을 받는지(파랑)' : '어느 key에 attention을 주는지(빨강)'} 표시된다. 이 Head의 지표: induction ${m.induction.toFixed(2)}, self ${m.self.toFixed(2)}, prev ${m.prev.toFixed(2)}, entropy ${m.entropy.toFixed(2)}.`);
    }
    render();
  }

  function init() { hero(); freeze(); bilinear(); steer(); headvis(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', () => {
    const f = document.getElementById('freeze-viz'); if (f) { f.innerHTML = ''; freeze(); }
    const b = document.getElementById('bilinear-viz'); if (b) { b.innerHTML = ''; bilinear(); }
  });
})();
