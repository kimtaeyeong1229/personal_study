/* Interactive figures for "A Mathematical Framework — QK/OV 회로와 Induction Head".
   Toy models are hand-designed and computed exactly in the browser (attention, logits, eigenvalues,
   composition scores). Only the phase-change figure uses illustrative curves. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    q: '#4a7fe0', ql: '#dce7fb', k: '#e0605a', kl: '#fadcda', v: '#3c9a5f', vl: '#d5eedd',
    a: '#7d5bd0', al: '#ebe4fa', e: '#8d96a3', el: '#e9ecf0', m: '#c98a3c', ml: '#f6e7d3'
  };

  /* ---------------- helpers ---------------- */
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
  function gauss(r) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function softmax(arr) {
    const m = Math.max(...arr.filter(Number.isFinite));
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
  function tex(str) {
    if (window.katex) { try { return katex.renderToString(str, { throwOnError: false }); } catch (e) {} }
    return str;
  }
  const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '−∞');
  const sgn = (v, d = 2) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d);
  function btn(parent, label, cls) { return h('button', { class: 'viz-btn' + (cls ? ' ' + cls : '') }, parent, label); }
  function btnGroup(parent, items, onPick, initial) {
    const bs = items.map((it, i) => {
      const b = btn(parent, it.label);
      b.addEventListener('click', () => { bs.forEach(x => x.classList.remove('active')); b.classList.add('active'); onPick(it, i); });
      return b;
    });
    if (initial !== undefined && bs[initial]) bs[initial].classList.add('active');
    return bs;
  }
  function slider(parent, label, min, max, step, val, onInput, fmtv) {
    const w = h('label', { class: 'viz-slider' }, parent);
    h('span', { class: 'viz-label' }, w, label);
    const inp = h('input', { type: 'range', min, max, step, value: val }, w);
    const out = h('span', { class: 'val' }, w, (fmtv || (x => x))(val));
    inp.addEventListener('input', () => { out.textContent = (fmtv || (x => x))(+inp.value); onInput(+inp.value); });
    return inp;
  }

  /* -------- small linear algebra -------- */
  const zeros = (r, c) => Array.from({ length: r }, () => new Array(c).fill(0));
  function mm(A, B) {
    const r = A.length, k = B.length, c = B[0].length, out = zeros(r, c);
    for (let i = 0; i < r; i++) for (let t = 0; t < k; t++) { const a = A[i][t]; if (!a) continue; for (let j = 0; j < c; j++) out[i][j] += a * B[t][j]; }
    return out;
  }
  const T = A => A[0].map((_, j) => A.map(row => row[j]));
  const tr = A => A.reduce((s_, row, i) => s_ + row[i], 0);
  // characteristic polynomial (Faddeev–LeVerrier): returns coeffs c[0..n] of λ^n + c1 λ^{n-1} + ... + cn
  function charpoly(A) {
    const n = A.length; let M = zeros(n, n); const c = [1];
    const I = zeros(n, n).map((r, i) => { r[i] = 1; return r; });
    for (let k = 1; k <= n; k++) {
      const AM = mm(A, M);
      M = AM.map((row, i) => row.map((v, j) => v + (i === j ? c[k - 1] : 0)));
      const AMk = mm(A, M);
      c.push(-tr(AMk) / k);
    }
    void I;
    return c;
  }
  // complex polynomial roots (Durand–Kerner)
  function roots(c) {
    const n = c.length - 1; if (n === 0) return [];
    const ev = (z) => { let re = 1, im = 0; for (let k = 1; k <= n; k++) { const r2 = re * z[0] - im * z[1] + c[k]; im = re * z[1] + im * z[0]; re = r2; } return [re, im]; };
    let zs = []; const R = 1 + Math.max(...c.slice(1).map(Math.abs));
    for (let k = 0; k < n; k++) { const th = 2 * Math.PI * k / n + 0.4; zs.push([R * Math.cos(th) * 0.9, R * Math.sin(th) * 0.9]); }
    for (let it = 0; it < 500; it++) {
      let delta = 0;
      zs = zs.map((z, i) => {
        const p = ev(z); let dre = 1, dim = 0;
        zs.forEach((w, j) => { if (j === i) return; const a = z[0] - w[0], b = z[1] - w[1]; const r2 = dre * a - dim * b; dim = dre * b + dim * a; dre = r2; });
        const den = dre * dre + dim * dim || 1e-300;
        const qre = (p[0] * dre + p[1] * dim) / den, qim = (p[1] * dre - p[0] * dim) / den;
        delta = Math.max(delta, Math.abs(qre) + Math.abs(qim));
        return [z[0] - qre, z[1] - qim];
      });
      if (delta < 1e-12) break;
    }
    return zs.map(z => [Math.abs(z[0]) < 1e-9 ? 0 : z[0], Math.abs(z[1]) < 1e-9 ? 0 : z[1]]);
  }
  const eig = A => roots(charpoly(A));
  function copyScore(ev) {
    const sum = ev.reduce((a, z) => a + z[0], 0);
    const abs = ev.reduce((a, z) => a + Math.hypot(z[0], z[1]), 0);
    return abs < 1e-9 ? NaN : sum / abs;
  }

  function heatColor(v, vmax, pos, neg) {
    const t = Math.max(-1, Math.min(1, v / (vmax || 1)));
    if (Math.abs(t) < 0.004) return '#fbfbfb';
    const base = t > 0 ? pos : neg;
    const a = Math.pow(Math.abs(t), 0.8);
    return mix('#ffffff', base, a);
  }
  function mix(c1, c2, t) {
    const p = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16));
    const a = p(c1), b = p(c2);
    return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')';
  }

  /* ================================================================
     TOY 2-LAYER ATTENTION-ONLY MODEL WITH AN INDUCTION HEAD (exact)
     residual stream = [TOK block (13) | PREV block (13)] (positions handled by W_QK of head 0.0)
     head 0.0: previous-token head. QK: score beta0 if key position = query position − 1.
               OV: copies TOK block of the source into the PREV block of the destination.
     head 1.0: induction head. QK (K-composition): beta1 · <TOK(dst), PREV(src)> + sink · [src = BOS].
               OV: W_U W_OV W_E = gamma · I (copying).
     ================================================================ */
  const LET = 'ABCDEFGHIJKL'.split('');
  const NV = 12, BOS = 12;
  const tokName = t => (t === BOS ? '⟨s⟩' : LET[t]);
  function makeSeq(seed, L, repeat) {
    const r = rng(seed);
    const pick = () => { const pool = [...Array(NV).keys()]; for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } return pool.slice(0, L); };
    const first = pick();
    const second = repeat ? first.slice() : Array.from({ length: L }, () => Math.floor(r() * NV));
    return [BOS, ...first, ...second];
  }
  function runInduction(seq, opt) {
    const n = seq.length;
    const b0 = opt.beta0 ?? 8, b1 = opt.beta1 ?? 8, sink = opt.sink ?? 3, gamma = opt.gamma ?? 6;
    const A0 = [], A1 = [], prev = [];
    for (let i = 0; i < n; i++) {
      const sc = []; for (let j = 0; j <= i; j++) sc.push(j === i - 1 ? b0 : 0);
      A0.push(softmax(sc));
    }
    for (let i = 0; i < n; i++) {
      const p = new Array(13).fill(0);
      if (!opt.ablate0) A0[i].forEach((a, j) => { p[seq[j]] += a; });
      prev.push(p);
    }
    for (let i = 0; i < n; i++) {
      const sc = [];
      for (let j = 0; j <= i; j++) {
        let v = (seq[i] !== BOS ? b1 * prev[j][seq[i]] : 0);
        if (seq[j] === BOS) v += sink;
        sc.push(v);
      }
      A1.push(softmax(sc));
    }
    const probs = [], loss = [];
    for (let i = 0; i < n; i++) {
      const lg = new Array(NV).fill(0);
      if (!opt.ablate1) A1[i].forEach((a, j) => { if (seq[j] !== BOS) lg[seq[j]] += gamma * a; });
      const p = softmax(lg); probs.push(p);
      loss.push(i < n - 1 ? -Math.log(p[seq[i + 1]]) : NaN);
    }
    return { A0, A1, probs, loss, n };
  }

  /* ================================================================
     HERO: induction head on a repeated random sequence
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const L = 8;
    let seed = 11, ablate = false, sel = 12;
    const ctr = h('div', { class: 'viz-controls', style: 'justify-content:center' }, root);
    const bNew = btn(ctr, '새 무작위 시퀀스');
    const bAbl = btn(ctr, 'Induction Head 끄기');
    const W = 1000, H = 326;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const note = h('div', { class: 'viz-note', style: 'max-width:820px;margin:6px auto 0' }, root);
    const x = i => 52 + i * 56.5;
    const yT = 160;

    function draw() {
      const seq = makeSeq(seed, L, true);
      const R = runInduction(seq, { ablate1: ablate });
      svg.innerHTML = '';
      // half labels
      s('rect', { x: x(1) - 26, y: 18, width: x(L) - x(1) + 52, height: 22, rx: 3, fill: C.el }, svg);
      s('text', { x: (x(1) + x(L)) / 2, y: 34, 'text-anchor': 'middle', 'font-size': 13, fill: '#555' }, svg, '무작위 토큰 (처음 등장)');
      s('rect', { x: x(L + 1) - 26, y: 18, width: x(2 * L) - x(L + 1) + 52, height: 22, rx: 3, fill: C.al }, svg);
      s('text', { x: (x(L + 1) + x(2 * L)) / 2, y: 34, 'text-anchor': 'middle', 'font-size': 13, fill: C.a }, svg, '같은 토큰이 다시 등장 (반복)');
      const gArc = s('g', {}, svg), gTok = s('g', {}, svg), gBar = s('g', {}, svg);
      const i = sel;
      // induction arcs (above)
      R.A1[i].forEach((a, j) => {
        if (a < 0.02 || j === i) return;
        const x1 = x(i), x2 = x(j), hgt = Math.min(105, 22 + Math.abs(x1 - x2) * 0.2);
        s('path', { d: `M${x1},${yT - 18} C${x1},${yT - 18 - hgt} ${x2},${yT - 18 - hgt} ${x2},${yT - 18}`, fill: 'none', stroke: C.a, 'stroke-width': 1 + 7 * a, 'stroke-opacity': 0.25 + 0.7 * a }, gArc);
      });
      // top attended source & prev-token arc (below)
      let jt = 0; R.A1[i].forEach((a, j) => { if (a > R.A1[i][jt]) jt = j; });
      if (jt > 0 && seq[jt] !== BOS) {
        const a0 = R.A0[jt][jt - 1];
        const x1 = x(jt), x2 = x(jt - 1);
        s('path', { d: `M${x1},${yT + 18} C${x1},${yT + 52} ${x2},${yT + 52} ${x2},${yT + 18}`, fill: 'none', stroke: C.k, 'stroke-width': 1 + 4 * a0, 'stroke-opacity': 0.8 }, gArc);
        s('text', { x: (x1 + x2) / 2, y: yT + 60, 'text-anchor': 'middle', 'font-size': 12, fill: C.k }, gArc, 'prev-token head');
      }
      seq.forEach((t, j) => {
        let fill = '#fff', stroke = 'rgba(0,0,0,0.2)', sw = 1, col = '#222';
        if (t === BOS) { fill = C.el; col = '#777'; }
        if (j === i) { stroke = C.q; sw = 2.5; fill = C.ql; }
        if (j === jt && jt !== i && seq[jt] !== BOS) { fill = C.vl; stroke = C.v; sw = 2; }
        if (j === jt - 1 && jt !== i && seq[jt] !== BOS) { fill = C.kl; stroke = C.k; sw = 2; }
        const g = s('g', { style: 'cursor:pointer' }, gTok);
        s('rect', { x: x(j) - 22, y: yT - 16, width: 44, height: 32, rx: 4, fill, stroke, 'stroke-width': sw }, g);
        s('text', { x: x(j), y: yT + 5, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 600, fill: col, 'font-family': 'Menlo, Consolas, monospace' }, g, tokName(t));
        s('text', { x: x(j), y: yT + 31, 'text-anchor': 'middle', 'font-size': 11, fill: '#aaa' }, g, j);
        g.addEventListener('mouseenter', () => { if (j !== sel && j > 0) { sel = j; draw(); } });
      });
      // probability of the correct next token
      s('text', { x: 18, y: 262, 'font-size': 10, fill: '#888', 'text-anchor': 'start' }, gBar, '');
      s('line', { x1: x(0) - 24, x2: x(2 * L) + 24, y1: 300, y2: 300, stroke: 'rgba(0,0,0,0.15)' }, gBar);
      s('text', { x: x(0) - 26, y: 318, 'font-size': 12, fill: '#888' }, gBar, '다음 토큰 정답 확률 (%)');
      seq.forEach((t, j) => {
        if (j >= seq.length - 1) return;
        const p = R.probs[j][seq[j + 1]];
        const hh = 62 * p;
        s('rect', { x: x(j) - 14, y: 300 - hh, width: 28, height: Math.max(hh, 0.5), fill: j === i ? C.q : (j > L ? C.a : C.e), opacity: j === i ? 0.95 : 0.55, rx: 2 }, gBar);
        s('text', { x: x(j), y: 296 - hh, 'text-anchor': 'middle', 'font-size': 11, fill: '#666' }, gBar, Math.round(p * 100));
      });
      // note
      const pr = R.probs[i], nxt = seq[i + 1];
      let best = 0; pr.forEach((p, t) => { if (p > pr[best]) best = t; });
      if (i <= L) {
        note.innerHTML = `위치 ${i}의 <b style="color:${C.q}">${tokName(seq[i])}</b>는 아직 앞에서 본 적이 없는 토큰이다. Induction Head는 짝을 찾지 못하고 시작 토큰 <span class="mono">⟨s⟩</span>에 주의를 둔다(아무것도 하지 않음). 다음 토큰 정답 확률은 균등 분포 수준인 <b>${(pr[nxt] * 100).toFixed(0)}%</b>. 오른쪽 절반의 토큰에 마우스를 올려 보자.`;
      } else if (ablate) {
        note.innerHTML = `Induction Head를 끄면 위치 ${i}의 <b style="color:${C.q}">${tokName(seq[i])}</b>에서도 모델은 아무 단서가 없다. 정답 <b>${tokName(nxt)}</b>의 확률은 ${(pr[nxt] * 100).toFixed(0)}% (균등 분포 1/12 ≈ 8%).`;
      } else {
        note.innerHTML = `위치 ${i}의 <b style="color:${C.q}">${tokName(seq[i])}</b>(query)는 과거에 <b style="color:${C.k}">${tokName(seq[jt - 1])}</b>가 나왔던 곳 <em>바로 다음</em> 위치 ${jt}의 <b style="color:${C.v}">${tokName(seq[jt])}</b>를 attention 가중치 ${(R.A1[i][jt]).toFixed(2)}로 바라보고, 그 토큰을 복사한다. 모델의 예측: <b>${tokName(best)}</b> (${(pr[best] * 100).toFixed(0)}%), 실제 다음 토큰: <b>${tokName(nxt)}</b>.`;
      }
    }
    bNew.addEventListener('click', () => { seed = (seed * 7 + 13) % 9973; draw(); });
    bAbl.addEventListener('click', () => { ablate = !ablate; bAbl.classList.toggle('active', ablate); draw(); });
    draw();
  }

  /* ================================================================
     TOY 1-LAYER ATTENTION-ONLY MODEL (2 heads, d_head = 3)
     Factors are given on the token basis (W_E is one-hot):  Qm = W_Q W_E, Km = W_K W_E,
     Vm = W_V W_E (3 × V) and Om = W_U W_O (V × 3).  QK circuit = Qmᵀ Km, OV circuit = Om Vm.
     ================================================================ */
  const VOC = ['⟨s⟩', 'keep', 'it', 'in', 'at', 'mind', 'bay', 'met', 'Ralph', 'Anne', 'R', 'alph', 'by', '.'];
  const ix = Object.fromEntries(VOC.map((t, i) => [t, i]));
  const NV1 = VOC.length;
  function bigram() {
    const B = zeros(NV1, NV1); // B[out][cur]
    const set = (cur, out, v) => { B[ix[out]][ix[cur]] = v; };
    set('⟨s⟩', 'keep', 0.5); set('⟨s⟩', 'Anne', 0.5); set('⟨s⟩', 'Ralph', 0.5);
    set('keep', 'it', 2.0);
    set('it', 'in', 1.0); set('it', 'at', 1.0);
    set('mind', '.', 1.5); set('bay', '.', 1.5);
    set('met', 'Anne', 0.4); set('met', 'Ralph', 0.4); set('met', 'alph', -2.0);
    set('Ralph', 'met', 0.8); set('Anne', 'met', 0.8); set('Ralph', '.', 0.6); set('Anne', '.', 0.6);
    set('.', 'R', 1.0); set('.', 'Anne', 0.3);
    set('R', 'alph', 0.6); set('R', 'Ralph', -2.0);
    set('alph', 'met', 0.8);
    set('by', 'Anne', 0.4); set('by', 'Ralph', 0.4); set('by', 'alph', -2.0);
    return B;
  }
  function head0() {
    const Qm = zeros(3, NV1), Km = zeros(3, NV1), Vm = zeros(3, NV1), Om = zeros(NV1, 3);
    for (let t = 0; t < NV1; t++) Qm[1][t] = 1;           // every query reads the "sink" direction
    Qm[0][ix.in] = 1; Qm[0][ix.at] = 1;                   // "in", "at" look for "keep"
    Km[0][ix.keep] = 5; Km[1][ix['⟨s⟩']] = 2.5;
    Vm[0][ix.keep] = 1;
    Om[ix.mind][0] = 3; Om[ix.bay][0] = 3;                // keep → mind, bay (factored: cannot depend on in/at)
    return { name: 'Head 0 (keep … in/at)', Qm, Km, Vm, Om };
  }
  function head1(sign) {
    sign = sign ?? 1;
    const Qm = zeros(3, NV1), Km = zeros(3, NV1), Vm = zeros(3, NV1), Om = zeros(NV1, 3);
    for (let t = 0; t < NV1; t++) Qm[1][t] = 1;
    Qm[0][ix.met] = 1; Qm[0][ix.by] = 1; Qm[2][ix.R] = 1; // "met"/"by" look for names, "R" looks for "Ralph"
    Km[0][ix.Ralph] = 4; Km[0][ix.Anne] = 4; Km[2][ix.Ralph] = 4; Km[1][ix['⟨s⟩']] = 2.5;
    Vm[0][ix.Ralph] = 1; Vm[2][ix.Anne] = 1;
    Om[ix.Ralph][0] = 3 * sign; Om[ix.alph][0] = 2.5; Om[ix.Anne][2] = 3 * sign;
    return { name: 'Head 1 (이름 복사)', Qm, Km, Vm, Om };
  }
  function randomHead(seed) {
    const r = rng(seed);
    const G = (a, b, sc) => Array.from({ length: a }, () => Array.from({ length: b }, () => gauss(r) * sc));
    return { name: '무작위 Head', Qm: G(3, NV1, 0.9), Km: G(3, NV1, 0.9), Vm: G(3, NV1, 0.8), Om: G(NV1, 3, 0.8) };
  }
  const qkCircuit = hd => mm(T(hd.Qm), hd.Km);   // [dst][src]
  const ovCircuit = hd => mm(hd.Om, hd.Vm);      // [out][src]
  const ovEigs = hd => eig(mm(hd.Vm, hd.Om));    // nonzero eigenvalues of Om·Vm equal those of Vm·Om (3×3)

  /* ================================================================
     FIG: path expansion explorer (1-layer model)
     ================================================================ */
  function pathViz() {
    const root = document.getElementById('path-viz');
    if (!root) return;
    const B = bigram(), H = [head0(), head1()];
    const QK = H.map(qkCircuit), OV = H.map(ovCircuit);
    const presets = [
      { label: 'keep it in', seq: ['⟨s⟩', 'keep', 'it', 'in'] },
      { label: 'keep it at', seq: ['⟨s⟩', 'keep', 'it', 'at'] },
      { label: 'Anne met', seq: ['⟨s⟩', 'Ralph', '.', 'Anne', 'met'] },
      { label: 'Ralph … R', seq: ['⟨s⟩', 'Anne', 'met', 'Ralph', '.', 'R'] },
      { label: 'it in (keep 없음)', seq: ['⟨s⟩', 'Anne', 'it', 'in'] }
    ];
    let seq = presets[0].seq.slice();
    const on = [true, true, true];
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, '예시 문맥');
    btnGroup(ctr, presets, p => { seq = p.seq.slice(); draw(); }, 0);
    const ctr2 = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr2, '경로 켜기/끄기');
    const names = ['Direct path  W_U W_E', 'Head 0 항', 'Head 1 항'];
    const cols = [C.e, C.a, C.q];
    names.forEach((nm, i) => {
      const b = btn(ctr2, nm, 'active');
      b.style.borderColor = cols[i];
      b.addEventListener('click', () => { on[i] = !on[i]; b.classList.toggle('active', on[i]); draw(); });
    });
    const seqRow = h('div', { class: 'seq-row' }, root);
    const wrap = h('div', { class: 'path-wrap' }, root);
    const left = h('div', {}, wrap), right = h('div', {}, wrap);
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, root);

    function draw() {
      // sequence editors
      seqRow.innerHTML = '';
      seq.forEach((t, j) => {
        const cell = h('div', { class: 'seq-cell' + (j === seq.length - 1 ? ' dst' : '') }, seqRow);
        if (j === 0) { h('div', { class: 'seq-fixed' }, cell, t); }
        else {
          const sel = h('select', {}, cell);
          VOC.slice(1).forEach(v => { const o = h('option', { value: v }, sel, v); if (v === t) o.selected = true; });
          sel.addEventListener('change', () => { seq[j] = sel.value; draw(); });
        }
        h('div', { class: 'seq-idx' }, cell, j === seq.length - 1 ? 'destination' : 'source ' + j);
      });
      const n = seq.length, d = n - 1, td = ix[seq[d]];
      // attention patterns for destination
      const A = QK.map(M => softmax(seq.map(t => M[td][ix[t]])));
      // logit contributions per output token
      const contrib = VOC.map((_, c) => {
        const dir = B[c][td];
        const hs = OV.map((M, hh) => seq.reduce((acc, t, j) => acc + A[hh][j] * M[c][ix[t]], 0));
        return [dir, hs[0], hs[1]];
      });
      const logits = contrib.map(cc => cc.reduce((a, v, k) => a + (on[k] ? v : 0), 0));
      const probs = softmax(logits);
      // left: attention bars
      left.innerHTML = '';
      h('div', { class: 'viz-label', style: 'margin-bottom:6px' }, left, `destination “${seq[d]}”의 attention 패턴 (QK circuit → softmax)`);
      H.forEach((hd, hh) => {
        h('div', { style: `font-size:12px;font-weight:600;color:${cols[hh + 1]};margin:6px 0 2px` }, left, hd.name);
        seq.forEach((t, j) => {
          const row = h('div', { class: 'prob-row' }, left);
          h('div', { class: 'lbl' }, row, t);
          const bg = h('div', { class: 'bar-bg' }, row);
          h('div', { class: 'bar', style: `width:${A[hh][j] * 100}%;background:${cols[hh + 1]}` }, bg);
          h('div', { class: 'pct' }, row, A[hh][j].toFixed(2));
        });
      });
      // right: logit decomposition for top tokens
      right.innerHTML = '';
      h('div', { class: 'viz-label', style: 'margin-bottom:6px' }, right, '다음 토큰 logit = 경로별 기여의 합');
      const order = VOC.map((_, c) => c).filter(c => c !== 0).sort((a, b) => logits[b] - logits[a]).slice(0, 7);
      const W = 470, rowH = 30, Hh = order.length * rowH + 30;
      const svg = s('svg', { viewBox: `0 0 ${W} ${Hh}` }, right);
      const x0 = 190, sc = 32;
      s('line', { x1: x0, x2: x0, y1: 4, y2: Hh - 18, stroke: 'rgba(0,0,0,0.35)' }, svg);
      for (let v = -2; v <= 6; v += 2) {
        if (x0 + v * sc < 70 || x0 + v * sc > W - 70) continue;
        s('text', { x: x0 + v * sc, y: Hh - 4, 'text-anchor': 'middle', 'font-size': 9, fill: '#999' }, svg, v);
        s('line', { x1: x0 + v * sc, x2: x0 + v * sc, y1: 4, y2: Hh - 18, stroke: 'rgba(0,0,0,0.05)' }, svg);
      }
      const Tt = tip(right);
      order.forEach((c, r) => {
        const y = 8 + r * rowH;
        s('text', { x: 66, y: y + 15, 'text-anchor': 'end', 'font-size': 12, 'font-family': 'Menlo, Consolas, monospace', fill: '#222' }, svg, VOC[c]);
        let pos = 0, neg = 0;
        contrib[c].forEach((v, k) => {
          if (!on[k] || Math.abs(v) < 1e-3) return;
          let xs, w;
          if (v >= 0) { xs = x0 + pos * sc; w = v * sc; pos += v; } else { neg += v; xs = x0 + neg * sc; w = -v * sc; }
          const rr = s('rect', { x: xs, y: y + 3, width: Math.max(w, 1), height: 18, fill: cols[k], opacity: 0.85, rx: 2 }, svg);
          rr.addEventListener('mousemove', e => Tt.show(e, `${names[k]} → “${VOC[c]}”: <b>${sgn(v)}</b>`));
          rr.addEventListener('mouseleave', () => Tt.hide());
        });
        s('text', { x: W - 4, y: y + 15, 'text-anchor': 'end', 'font-size': 11, fill: '#444', 'font-variant-numeric': 'tabular-nums' }, svg, `logit ${fmt(logits[c], 1)} · p ${(probs[c] * 100).toFixed(0)}%`);
      });
      // note
      const top = order[0];
      let msg = `가장 높은 예측은 <b>${VOC[top]}</b> (${(probs[top] * 100).toFixed(0)}%). `;
      const sk = seq.indexOf('keep');
      if ((seq[d] === 'in' || seq[d] === 'at') && sk > 0) {
        msg += `Head 0은 “${seq[d]}”에서 “keep”을 바라보고, keep의 OV 열에 따라 <b>mind와 bay를 똑같이</b> 올린다. OV circuit은 source 토큰만 보고 destination이 in인지 at인지 모르기 때문이다. 이것이 원 논문이 말한 skip-trigram “버그”(keep… in bay, keep… at mind)다.`;
      } else if (seq[d] === 'R' && seq.includes('Ralph')) {
        msg += `Head 1은 띄어쓰기 없이 잘린 조각 “R”에서 앞의 “Ralph”를 찾아, 그 OV 열이 올리는 <b>alph</b>를 예측한다. [ab] … [a] → [b] 형태의 원시적인 in-context learning이다. Direct path가 “R” 다음의 “Ralph”를 낮춰 버그를 일부 보정한다.`;
      } else if (seq[d] === 'met' || seq[d] === 'by') {
        msg += `Head 1은 문맥에 나온 이름을 찾아 그 이름의 logit을 올린다(copying). 같은 OV 열이 “alph”도 올리지만, direct path(bigram)가 “${seq[d]} → alph”를 강하게 낮춰 상쇄한다. 경로를 하나씩 꺼 보면 각 항의 역할이 보인다.`;
      } else {
        msg += `찾을 대상이 없으면 두 Head 모두 시작 토큰 ⟨s⟩에 주의를 두는데, ⟨s⟩의 OV 열은 0이므로 결과는 direct path(bigram)만 남는다.`;
      }
      note.innerHTML = msg;
    }
    draw();
  }

  /* ================================================================
     FIG: QK / OV circuit heatmaps + eigenvalues
     ================================================================ */
  function circuitViz() {
    const root = document.getElementById('circuit-viz');
    if (!root) return;
    let seed = 5;
    const opts = [
      { label: 'Head 0 (keep)', mk: () => head0() },
      { label: 'Head 1 (이름 복사)', mk: () => head1(1) },
      { label: 'Head 1, OV 부호 반전', mk: () => { const hd = head1(-1); hd.name = 'Head 1 (복사 억제)'; return hd; } },
      { label: '무작위 Head', mk: () => randomHead(seed) }
    ];
    let cur = 1;
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'Head 선택');
    btnGroup(ctr, opts, (o, i) => { cur = i; draw(); }, cur);
    const bR = btn(ctr, '무작위 Head 다시 뽑기');
    bR.addEventListener('click', () => { seed = (seed * 31 + 7) % 10007; if (cur === 3) draw(); });
    const wrap = h('div', { class: 'circ-wrap' }, root);
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, root);
    const Tt = tip(root);

    function heat(parent, M, title, rowLab, colLab, pos, neg, kind) {
      const box = h('div', { class: 'heat-box' }, parent);
      h('div', { class: 'viz-label', style: 'margin-bottom:4px' }, box, title);
      const n = M.length, cell = 22, ox = 52, oy = 50;
      const Wd = ox + n * cell + 6, Hd = oy + n * cell + 22;
      const svg = s('svg', { viewBox: `0 0 ${Wd} ${Hd}`, style: `max-width:${Wd + 30}px` }, box);
      const vmax = Math.max(...M.flat().map(Math.abs), 1e-6);
      VOC.forEach((t, j) => {
        const tx = s('text', { x: ox + j * cell + cell / 2 + 3, y: oy - 4, 'font-size': 9.5, fill: '#666', transform: `rotate(-55 ${ox + j * cell + cell / 2 + 3} ${oy - 4})`, 'font-family': 'Menlo, Consolas, monospace' }, svg, t);
        void tx;
        s('text', { x: ox - 4, y: oy + j * cell + cell / 2 + 3, 'text-anchor': 'end', 'font-size': 9.5, fill: '#666', 'font-family': 'Menlo, Consolas, monospace' }, svg, t);
      });
      s('text', { x: ox + n * cell / 2, y: Hd - 4, 'text-anchor': 'middle', 'font-size': 10, fill: '#888' }, svg, colLab);
      s('text', { x: 9, y: oy + n * cell / 2, 'text-anchor': 'middle', 'font-size': 10, fill: '#888', transform: `rotate(-90 9 ${oy + n * cell / 2})` }, svg, rowLab);
      M.forEach((row, i) => row.forEach((v, j) => {
        const r = s('rect', { x: ox + j * cell, y: oy + i * cell, width: cell - 1, height: cell - 1, fill: heatColor(v, vmax, pos, neg) }, svg);
        r.addEventListener('mousemove', e => {
          const txt = kind === 'qk'
            ? `destination “${VOC[i]}” → source “${VOC[j]}” 점수 <b>${fmt(v, 2)}</b>`
            : `source “${VOC[j]}”에 주의하면 “${VOC[i]}” logit <b>${sgn(v)}</b>`;
          Tt.show(e, txt);
        });
        r.addEventListener('mouseleave', () => Tt.hide());
      }));
      return box;
    }

    function draw() {
      const hd = opts[cur].mk();
      wrap.innerHTML = '';
      heat(wrap, qkCircuit(hd), `QK circuit  W_Eᵀ W_QK W_E  (${NV1}×${NV1}, rank ≤ 3)`, 'destination (query) 토큰', 'source (key) 토큰', C.a, C.m, 'qk');
      heat(wrap, ovCircuit(hd), `OV circuit  W_U W_OV W_E  (${NV1}×${NV1}, rank ≤ 3)`, 'out 토큰 (logit)', 'source 토큰', C.v, C.k, 'ov');
      // eigenvalues
      const ev = ovEigs(hd);
      const box = h('div', { class: 'heat-box' }, wrap);
      h('div', { class: 'viz-label', style: 'margin-bottom:4px' }, box, 'OV circuit의 고유값 (복소평면)');
      const S = 200, svg = s('svg', { viewBox: `0 0 ${S} ${S + 40}`, style: 'max-width:230px' }, box);
      const rmax = Math.max(...ev.map(z => Math.hypot(z[0], z[1])), 1e-6) * 1.25;
      const cx = S / 2, cy = S / 2, R = S / 2 - 12;
      s('rect', { x: cx, y: cy - R, width: R, height: 2 * R, fill: C.vl, opacity: 0.35 }, svg);
      s('rect', { x: cx - R, y: cy - R, width: R, height: 2 * R, fill: C.kl, opacity: 0.25 }, svg);
      s('circle', { cx, cy, r: R, fill: 'none', stroke: 'rgba(0,0,0,0.15)' }, svg);
      s('line', { x1: cx - R, x2: cx + R, y1: cy, y2: cy, stroke: 'rgba(0,0,0,0.25)' }, svg);
      s('line', { x1: cx, x2: cx, y1: cy - R, y2: cy + R, stroke: 'rgba(0,0,0,0.25)' }, svg);
      s('text', { x: cx + R - 2, y: cy - 4, 'text-anchor': 'end', 'font-size': 9, fill: C.v }, svg, 'Re > 0');
      s('text', { x: cx - R + 2, y: cy - 4, 'font-size': 9, fill: C.k }, svg, 'Re < 0');
      ev.forEach(z => {
        s('circle', { cx: cx + z[0] / rmax * R, cy: cy - z[1] / rmax * R, r: 5, fill: C.a, stroke: '#fff', 'stroke-width': 1.5 }, svg);
      });
      const cs = copyScore(ev);
      s('text', { x: cx, y: S + 16, 'text-anchor': 'middle', 'font-size': 11, fill: '#333' }, svg, 'λ = ' + ev.map(z => (Math.abs(z[1]) > 1e-6 ? `${fmt(z[0], 1)}${z[1] >= 0 ? '+' : '−'}${fmt(Math.abs(z[1]), 1)}i` : fmt(z[0], 1))).join(', '));
      s('text', { x: cx, y: S + 34, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: Number.isFinite(cs) ? (cs > 0 ? C.v : C.k) : '#999' }, svg, 'Σλ / Σ|λ| = ' + (Number.isFinite(cs) ? fmt(cs, 2) : '정의되지 않음 (모두 0)'));
      const msgs = [
        'Head 0의 QK circuit은 “in/at → keep” 칸 두 개와 모든 토큰이 ⟨s⟩를 보는 열 하나뿐이다. OV circuit은 keep 열에서 mind와 bay를 올린다. 대각선이 비어 있으므로 OV 고유값은 모두 0이다. 즉 “복사”가 아니라 순수한 skip-trigram head다.',
        'Head 1의 OV circuit은 Ralph → Ralph, Anne → Anne처럼 대각선이 양수인 copying 행렬이다(Ralph → alph라는 비대각 항도 있다). 고유값이 모두 양수이므로 Σλ/Σ|λ| = 1. QK circuit은 met, by, R가 이름을 찾도록 되어 있다.',
        'OV의 부호만 뒤집으면 같은 Head가 “앞에 나온 이름을 다시 말하지 않게” 만드는 억제(anti-copying) Head가 된다. 고유값이 음수 쪽으로 넘어가 점수가 −1이 된다. QK circuit은 그대로다.',
        '무작위 가중치에서는 양수·음수·복소 고유값이 섞여 나오고, 다시 뽑을 때마다 Σλ/Σ|λ|가 크게 흔들리며 부호도 바뀐다(기댓값 0). Head 하나만으로는 우연히 양수가 나올 수 있으므로, 원 논문은 학습된 1층 모델 12개 Head 중 10개가 함께 1 근처에 몰려 있다는 분포 전체를 증거로 삼는다.'
      ];
      note.innerHTML = msgs[cur];
    }
    draw();
  }

  /* ================================================================
     FIG: composition scores (exact, low-rank factor arithmetic)
     A low-rank matrix is {L: d×r, R: r×d} with M = L·R.
     ================================================================ */
  function lr(L, R) { return { L, R }; }
  function frob2(M) { return tr(mm(mm(T(M.L), M.L), mm(M.R, T(M.R)))); }           // ||L R||²
  function prod(A, Bm) { return { L: A.L, R: mm(mm(A.R, Bm.L), Bm.R) }; }          // (A.L A.R)(B.L B.R)
  function transp(M) { return { L: T(M.R), R: T(M.L) }; }
  function compScores(qk2, ov2, ov1) {
    const nQK = Math.sqrt(frob2(qk2)), nOV2 = Math.sqrt(frob2(ov2)), nOV1 = Math.sqrt(frob2(ov1));
    return {
      Q: Math.sqrt(frob2(prod(transp(qk2), ov1))) / (nQK * nOV1),
      K: Math.sqrt(frob2(prod(qk2, ov1))) / (nQK * nOV1),
      V: Math.sqrt(frob2(prod(ov2, ov1))) / (nOV2 * nOV1)
    };
  }
  function compositionViz() {
    const root = document.getElementById('comp-viz');
    if (!root) return;
    const dh = 2;
    let w = { q: 0, k: 1, v: 0, o: 0.15 }, dModel = 64, subtract = false;
    const presets = [
      { label: 'Previous-token → Induction (K)', w: { q: 0, k: 1, v: 0, o: 0.15 } },
      { label: 'Q-Composition', w: { q: 1, k: 0, v: 0, o: 0.15 } },
      { label: 'V-Composition (virtual head)', w: { q: 0, k: 0, v: 1, o: 0.15 } },
      { label: '서로 다른 부분공간 (독립)', w: { q: 0, k: 0, v: 0, o: 1 } }
    ];
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, '프리셋');
    const sliders = {};
    btnGroup(ctr, presets, p => { w = Object.assign({}, p.w); for (const k in sliders) { sliders[k].value = w[k]; sliders[k].dispatchEvent(new Event('input')); } draw(); }, 0);
    const ctr2 = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label', style: 'width:100%' }, ctr2, 'Head 1(0층)이 쓰는 방향 = 아래 네 부분공간의 가중 조합');
    [['q', 'Q가 읽는 곳'], ['k', 'K가 읽는 곳'], ['v', 'V가 읽는 곳'], ['o', '그 밖의 곳']].forEach(([key, lab]) => {
      sliders[key] = slider(ctr2, lab, 0, 1, 0.05, w[key], v => { w[key] = v; draw(); }, v => v.toFixed(2));
    });
    const ctr3 = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr3, 'd_model');
    btnGroup(ctr3, [16, 64, 256].map(d => ({ label: String(d), d })), o => { dModel = o.d; draw(); }, 1);
    const bSub = btn(ctr3, '무작위 기준값 빼기');
    bSub.addEventListener('click', () => { subtract = !subtract; bSub.classList.toggle('active', subtract); draw(); });
    const wrap = h('div', { class: 'comp-wrap' }, root);
    const left = h('div', {}, wrap), right = h('div', {}, wrap);
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, root);
    const baseCache = {};

    function basis(d, i) { const v = new Array(d).fill(0); v[i] = 1; return v; }
    function build(d) {
      // subspaces: Q reads e0,e1 ; K reads e2,e3 ; V reads e4,e5 ; other e6,e7 ; head-1 input e8,e9
      const n = Math.hypot(w.q, w.k, w.v, w.o) || 1;
      const col = c => basis(d, 0).map((_, i) => ((i === 0 + c) * w.q + (i === 2 + c) * w.k + (i === 4 + c) * w.v + (i === 6 + c) * w.o) / n);
      const WO1 = T([col(0), col(1)]);                 // d×2
      const WV1 = [basis(d, 8), basis(d, 9)];          // 2×d
      const WQ2 = [basis(d, 0), basis(d, 1)], WK2 = [basis(d, 2), basis(d, 3)];
      const WV2 = [basis(d, 4), basis(d, 5)], WO2 = T([basis(d, 10), basis(d, 11)]);
      return { ov1: lr(WO1, WV1), qk2: lr(T(WQ2), WK2), ov2: lr(WO2, WV2) };
    }
    function baseline(d) {
      if (baseCache[d]) return baseCache[d];
      const r = rng(1234 + d), G = (a, b) => Array.from({ length: a }, () => Array.from({ length: b }, () => gauss(r)));
      const acc = { Q: 0, K: 0, V: 0 }, N = 300;
      for (let t = 0; t < N; t++) {
        const sc = compScores(lr(G(d, dh), G(dh, d)), lr(G(d, dh), G(dh, d)), lr(G(d, dh), G(dh, d)));
        acc.Q += sc.Q / N; acc.K += sc.K / N; acc.V += sc.V / N;
      }
      return (baseCache[d] = acc);
    }
    function draw() {
      const d = Math.max(dModel, 12);
      const m = build(d), sc = compScores(m.qk2, m.ov2, m.ov1), base = baseline(d);
      // left: residual stream diagram
      left.innerHTML = '';
      const W = 380, H = 250, svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, left);
      const bands = [['W_Q 입력', C.q, 'q'], ['W_K 입력', C.k, 'k'], ['W_V 입력', C.v, 'v'], ['그 밖', C.e, 'o']];
      const n = Math.hypot(w.q, w.k, w.v, w.o) || 1;
      s('text', { x: 10, y: 16, 'font-size': 11, fill: '#666' }, svg, 'Residual stream (d_model = ' + dModel + ')');
      bands.forEach(([lab, col, key], i) => {
        const y = 30 + i * 46;
        s('rect', { x: 150, y, width: 70, height: 36, rx: 4, fill: col, opacity: 0.18, stroke: col }, svg);
        s('text', { x: 185, y: y + 22, 'text-anchor': 'middle', 'font-size': 11, fill: col }, svg, lab);
        const frac = (w[key] / n) ** 2;
        if (frac > 0.002) s('path', { d: `M70,135 C110,135 110,${y + 18} 150,${y + 18}`, fill: 'none', stroke: C.m, 'stroke-width': 1 + 9 * frac, opacity: 0.85 }, svg);
        if (key !== 'o') {
          s('path', { d: `M220,${y + 18} C260,${y + 18} 260,135 300,135`, fill: 'none', stroke: col, 'stroke-width': 2, opacity: 0.6, 'stroke-dasharray': '3 3' }, svg);
        }
      });
      s('rect', { x: 8, y: 112, width: 62, height: 46, rx: 6, fill: C.ml, stroke: C.m }, svg);
      s('text', { x: 39, y: 132, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: '#7a5420' }, svg, 'Head 1');
      s('text', { x: 39, y: 147, 'text-anchor': 'middle', 'font-size': 9, fill: '#7a5420' }, svg, '0층, W_OV');
      s('rect', { x: 300, y: 104, width: 72, height: 62, rx: 6, fill: C.al, stroke: C.a }, svg);
      s('text', { x: 336, y: 127, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: C.a }, svg, 'Head 2');
      s('text', { x: 336, y: 142, 'text-anchor': 'middle', 'font-size': 9, fill: C.a }, svg, '1층');
      s('text', { x: 336, y: 155, 'text-anchor': 'middle', 'font-size': 9, fill: C.a }, svg, 'W_Q, W_K, W_V');
      s('text', { x: 10, y: H - 8, 'font-size': 10, fill: '#999' }, svg, '선 굵기 = Head 1 출력이 각 부분공간에 들어가는 비율');
      // right: bars
      right.innerHTML = '';
      const W2 = 420, H2 = 200, svg2 = s('svg', { viewBox: `0 0 ${W2} ${H2}` }, right);
      const x0 = 130, xs = 260;
      const items = [['Q-Composition', sc.Q, base.Q, C.q], ['K-Composition', sc.K, base.K, C.k], ['V-Composition', sc.V, base.V, C.v]];
      const lo = subtract ? -0.25 : 0, hi = 0.75;
      const X = v => x0 + (v - lo) / (hi - lo) * xs;
      [lo, 0, 0.25, 0.5, 0.75].filter((v, i, a) => a.indexOf(v) === i).forEach(v => {
        s('line', { x1: X(v), x2: X(v), y1: 12, y2: 160, stroke: v === 0 ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.07)' }, svg2);
        s('text', { x: X(v), y: 174, 'text-anchor': 'middle', 'font-size': 9, fill: '#999' }, svg2, v.toFixed(2));
      });
      items.forEach(([lab, v, b, col], i) => {
        const y = 22 + i * 46, val = subtract ? v - b : v;
        s('text', { x: x0 - 8, y: y + 15, 'text-anchor': 'end', 'font-size': 12, fill: col, 'font-weight': 600 }, svg2, lab);
        const xa = X(Math.min(0, val)), xb = X(Math.max(0, val));
        s('rect', { x: xa, y: y + 2, width: Math.max(xb - xa, 1), height: 20, rx: 2, fill: col, opacity: 0.8 }, svg2);
        if (!subtract) {
          s('line', { x1: X(b), x2: X(b), y1: y - 2, y2: y + 26, stroke: '#222', 'stroke-width': 1.5, 'stroke-dasharray': '2 2' }, svg2);
        }
        s('text', { x: Math.max(xb, X(0)) + 6, y: y + 16, 'font-size': 11, fill: '#333', 'font-variant-numeric': 'tabular-nums' }, svg2, fmt(val, 3));
      });
      s('text', { x: x0, y: H2 - 6, 'font-size': 10, fill: '#888' }, svg2, subtract ? '점수 − 무작위 기준값' : '점선 = 같은 모양의 무작위 행렬에서 기대되는 값 (300회 평균)');
      const best = items.slice().sort((a, b) => (b[1] - b[2]) - (a[1] - a[2]))[0];
      note.innerHTML = `세 점수는 모두 ${tex('\\|W_A W_B\\|_F / (\\|W_A\\|_F\\,\\|W_B\\|_F)')} 꼴이다. 지금은 <b style="color:${best[3]}">${best[0]}</b>가 무작위 기준값(${fmt(best[2], 3)})보다 가장 크게 높다. ` +
        `d_head = 2이고 특이값이 같은 행렬끼리는 이 비율의 최댓값이 ${tex('1/\\sqrt{2}\\approx 0.707')}이다. d_model을 키우면 무작위 기준값이 작아진다. 두 Head가 우연히 같은 부분공간을 쓸 확률이 줄기 때문이다.`;
    }
    draw();
  }

  /* ================================================================
     FIG: induction head, exact attention matrices + per-token loss
     ================================================================ */
  function inductionViz() {
    const root = document.getElementById('induction-viz');
    if (!root) return;
    const L = 8;
    let seed = 29, mode = 0, beta1 = 8, repeat = true;
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'Ablation');
    btnGroup(ctr, [{ label: '전체 모델' }, { label: 'Head 0.0 (previous-token) 제거' }, { label: 'Head 1.0 (induction) 제거' }], (o, i) => { mode = i; draw(); }, 0);
    const ctr2 = h('div', { class: 'viz-controls' }, root);
    slider(ctr2, 'Induction QK 세기 β', 0, 12, 0.5, beta1, v => { beta1 = v; draw(); }, v => v.toFixed(1));
    const bRep = btn(ctr2, '반복 대신 새 무작위 토큰');
    bRep.addEventListener('click', () => { repeat = !repeat; bRep.classList.toggle('active', !repeat); draw(); });
    const bNew = btn(ctr2, '새 시퀀스');
    bNew.addEventListener('click', () => { seed = (seed * 17 + 3) % 9001; draw(); });
    const wrap = h('div', { class: 'ind-wrap' }, root);
    const stats = h('div', { class: 'ind-stats' }, root);
    const Tt = tip(root);

    function heat(parent, A, seq, title, col, hiCell) {
      const box = h('div', { class: 'heat-box' }, parent);
      h('div', { class: 'viz-label', style: `margin-bottom:4px;color:${col}` }, box, title);
      const n = seq.length, cell = 15, ox = 26, oy = 22;
      const svg = s('svg', { viewBox: `0 0 ${ox + n * cell + 4} ${oy + n * cell + 16}`, style: 'max-width:310px' }, box);
      seq.forEach((t, j) => {
        s('text', { x: ox + j * cell + cell / 2, y: oy - 6, 'text-anchor': 'middle', 'font-size': 8.5, fill: '#777', 'font-family': 'Menlo, Consolas, monospace' }, svg, tokName(t).replace('⟨s⟩', 's'));
        s('text', { x: ox - 4, y: oy + j * cell + cell / 2 + 3, 'text-anchor': 'end', 'font-size': 8.5, fill: '#777', 'font-family': 'Menlo, Consolas, monospace' }, svg, tokName(t).replace('⟨s⟩', 's'));
      });
      A.forEach((row, i) => {
        for (let j = 0; j < n; j++) {
          const v = j <= i ? row[j] : 0;
          const r = s('rect', { x: ox + j * cell, y: oy + i * cell, width: cell - 1, height: cell - 1, fill: j > i ? '#f3f3f3' : mix('#ffffff', col, Math.pow(v, 0.7)) }, svg);
          if (hiCell && hiCell(i, j)) s('rect', { x: ox + j * cell + 0.5, y: oy + i * cell + 0.5, width: cell - 2, height: cell - 2, fill: 'none', stroke: '#222', 'stroke-width': 0.8, 'stroke-dasharray': '1.5 1.5' }, svg);
          if (j <= i) {
            r.addEventListener('mousemove', e => Tt.show(e, `query ${i} “${tokName(seq[i])}” → key ${j} “${tokName(seq[j])}”: <b>${v.toFixed(3)}</b>`));
            r.addEventListener('mouseleave', () => Tt.hide());
          }
        }
      });
      s('text', { x: ox, y: oy + n * cell + 12, 'font-size': 9, fill: '#999' }, svg, '행 = query(destination), 열 = key(source)');
    }

    function draw() {
      const seq = makeSeq(seed, L, repeat);
      const R = runInduction(seq, { beta1, ablate0: mode === 1, ablate1: mode === 2 });
      wrap.innerHTML = '';
      const isTarget = (i, j) => repeat && i > L && j === i - L + 1;
      heat(wrap, R.A0, seq, 'Head 0.0: previous-token head', C.k, (i, j) => j === i - 1);
      heat(wrap, R.A1, seq, 'Head 1.0: induction head', C.a, isTarget);
      // loss chart
      const box = h('div', { class: 'heat-box', style: 'flex:1 1 320px;max-width:460px' }, wrap);
      h('div', { class: 'viz-label', style: 'margin-bottom:4px' }, box, '위치별 다음 토큰 loss (nats)');
      const W = 330, Hh = 230, svg = s('svg', { viewBox: `0 0 ${W} ${Hh}`, style: 'max-width:420px' }, box);
      const n = seq.length, x0 = 30, xw = W - 40, y0 = 190, ymax = 3;
      const X = i => x0 + (i + 0.5) / (n - 1) * xw, Y = v => y0 - Math.min(v, ymax) / ymax * 170;
      [0, 1, 2, 3].forEach(v => { s('line', { x1: x0, x2: x0 + xw, y1: Y(v), y2: Y(v), stroke: 'rgba(0,0,0,0.07)' }, svg); s('text', { x: x0 - 4, y: Y(v) + 3, 'text-anchor': 'end', 'font-size': 11, fill: '#999' }, svg, v); });
      s('line', { x1: x0, x2: x0 + xw, y1: Y(Math.log(NV)), y2: Y(Math.log(NV)), stroke: C.m, 'stroke-dasharray': '4 3' }, svg);
      s('text', { x: x0 + xw, y: Y(Math.log(NV)) - 4, 'text-anchor': 'end', 'font-size': 11, fill: C.m }, svg, '균등 분포 ln 12 ≈ 2.48');
      s('rect', { x: X(L + 0.5) - 0, y: 14, width: x0 + xw - X(L + 0.5), height: y0 - 14, fill: C.al, opacity: 0.35 }, svg);
      for (let i = 1; i < n - 1; i++) {
        const v = R.loss[i];
        s('rect', { x: X(i) - 6, y: Y(v), width: 12, height: y0 - Y(v), fill: i > L ? C.a : C.e, opacity: 0.8, rx: 1 }, svg);
      }
      s('text', { x: X(L / 2), y: y0 + 16, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#777' }, svg, '앞 절반');
      s('text', { x: X(L + L / 2), y: y0 + 16, 'text-anchor': 'middle', 'font-size': 11.5, fill: C.a }, svg, repeat ? '뒤 절반 (반복)' : '뒤 절반 (새 토큰)');
      // stats
      const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
      const first = mean(R.loss.slice(1, L + 1)), second = mean(R.loss.slice(L + 1, n - 1));
      let pm = 0, cnt = 0;
      if (repeat) for (let i = L + 1; i < n; i++) { pm += R.A1[i][i - L + 1]; cnt++; }
      stats.innerHTML = '';
      const card = (lab, val, sub, col) => { const c = h('div', { class: 'stat-card' }, stats); h('div', { class: 'viz-label' }, c, lab); h('div', { class: 'stat-val', style: col ? `color:${col}` : '' }, c, val); h('div', { class: 'stat-sub' }, c, sub); };
      card('앞 절반 평균 loss', fmt(first, 2), 'nats / token');
      card('뒤 절반 평균 loss', fmt(second, 2), 'nats / token', C.a);
      card('In-context 개선', fmt(second - first, 2), '뒤 − 앞 (음수일수록 문맥을 잘 씀)');
      card('Prefix matching score', repeat ? fmt(pm / cnt, 2) : '—', 'Head 1.0이 “다음에 올 토큰”에 준 평균 attention', C.a);
      card('Copying score', '1.00', 'W_U W_OV W_E = γI 의 Σλ/Σ|λ| (설계상)', C.v);
    }
    draw();
  }

  /* ================================================================
     FIG: phase change (ILLUSTRATIVE curves, not real data)
     ================================================================ */
  function phaseViz() {
    const root = document.getElementById('phase-viz');
    if (!root) return;
    let model = 1, t = 6e9;
    const models = [{ label: '1층 모델' }, { label: '2층 이상 모델' }, { label: '1층 + smeared key' }];
    const ctr = h('div', { class: 'viz-controls' }, root);
    btnGroup(ctr, models, (o, i) => { model = i; draw(); }, 1);
    slider(ctr, '학습 토큰', 0, 10, 0.1, t / 1e9, v => { t = v * 1e9; draw(); }, v => v.toFixed(1) + 'B');
    const wrap = h('div', { class: 'phase-wrap' }, root);
    const sig = x => 1 / (1 + Math.exp(-x));
    function phase(tt) {
      if (model === 0) return 0;
      const c = model === 1 ? 3.6e9 : 0.9e9, w = model === 1 ? 0.35e9 : 0.18e9;
      return sig((tt - c) / w);
    }
    const loss = tt => 4.2 + 3.2 / (1 + tt / 0.25e9) ** 0.6 - (model === 0 ? 0 : 0.45 * phase(tt)) + (model === 0 ? 0.3 * (1 - 1 / (1 + tt / 2e9)) : 0);
    const icl = tt => -(0.15 * (1 - Math.exp(-tt / 0.3e9))) - 0.25 * phase(tt);
    const pms = tt => model === 0 ? 0.03 : 0.04 + 0.76 * phase(tt);
    const ctxLoss = (i, tt) => loss(tt) - 0.25 + 1.3 * (1 - Math.log(Math.min(i, 50)) / Math.log(50)) + (icl(tt) / Math.log(10)) * Math.max(0, Math.log(i / 50));

    function panel(parent, title, f, lo, hi, col, fmtY, mark) {
      const box = h('div', { class: 'heat-box' }, parent);
      h('div', { class: 'viz-label', style: 'margin-bottom:2px' }, box, title);
      const W = 260, H = 160, x0 = 34, xw = W - 44, y0 = 132, yh = 118;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, box);
      const X = v => x0 + v / 1e10 * xw, Y = v => Math.max(y0 - yh, Math.min(y0, y0 - (v - lo) / (hi - lo) * yh));
      if (model !== 0) { const c = model === 1 ? 3.6e9 : 0.9e9, w = model === 1 ? 0.9e9 : 0.45e9; s('rect', { x: X(c - w), y: y0 - yh, width: X(c + w) - X(c - w), height: yh, fill: '#fbe7c2', opacity: 0.6 }, svg); }
      [lo, (lo + hi) / 2, hi].forEach(v => s('text', { x: x0 - 4, y: Y(v) + 3, 'text-anchor': 'end', 'font-size': 10, fill: '#999' }, svg, fmtY(v)));
      ['0', '2.5B', '5B', '7.5B', '10B'].forEach((lab, i) => s('text', { x: X(i * 2.5e9), y: H - 14, 'text-anchor': 'middle', 'font-size': 10, fill: '#999' }, svg, lab));
      s('line', { x1: x0, x2: x0 + xw, y1: y0, y2: y0, stroke: 'rgba(0,0,0,0.2)' }, svg);
      let d = '';
      for (let k = 0; k <= 200; k++) { const tt = k / 200 * 1e10; d += (k ? 'L' : 'M') + X(tt).toFixed(1) + ',' + Y(f(tt)).toFixed(1); }
      s('path', { d, fill: 'none', stroke: col, 'stroke-width': 2 }, svg);
      if (mark) { s('line', { x1: X(t), x2: X(t), y1: y0 - yh, y2: y0, stroke: '#222', 'stroke-dasharray': '2 2' }, svg); s('circle', { cx: X(t), cy: Y(f(t)), r: 4, fill: col }, svg); }
      s('text', { x: x0 + xw, y: H - 2, 'text-anchor': 'end', 'font-size': 10, fill: '#aaa' }, svg, '학습 토큰');
    }
    function draw() {
      wrap.innerHTML = '';
      panel(wrap, '학습 loss', loss, 4.0, 6.0, '#333', v => v.toFixed(1), true);
      panel(wrap, 'In-context learning score', icl, -0.5, 0, C.a, v => v.toFixed(2), true);
      panel(wrap, 'Prefix matching score (최고 Head)', pms, 0, 1, C.k, v => v.toFixed(1), true);
      // per-token-index loss at the chosen training time
      const box = h('div', { class: 'heat-box' }, wrap);
      h('div', { class: 'viz-label', style: 'margin-bottom:2px' }, box, `문맥 위치별 loss − 50번째 토큰 loss (${(t / 1e9).toFixed(1)}B 시점)`);
      const W = 260, H = 160, x0 = 34, xw = W - 44, y0 = 132, yh = 118, svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, box);
      const X = i => x0 + Math.log(i) / Math.log(512) * xw, lo = -0.5, hi = 1.5, Y = v => y0 - (v - lo) / (hi - lo) * yh;
      [1, 10, 50, 500].forEach(i => { s('line', { x1: X(i), x2: X(i), y1: y0 - yh, y2: y0, stroke: i === 50 || i === 500 ? 'rgba(125,91,208,0.35)' : 'rgba(0,0,0,0.06)' }, svg); s('text', { x: X(i), y: H - 14, 'text-anchor': 'middle', 'font-size': 10, fill: '#999' }, svg, i); });
      [lo, 0, 0.5, 1, hi].forEach(v => { s('text', { x: x0 - 4, y: Y(v) + 3, 'text-anchor': 'end', 'font-size': 10, fill: '#999' }, svg, v.toFixed(1)); if (v === 0) s('line', { x1: x0, x2: x0 + xw, y1: Y(0), y2: Y(0), stroke: 'rgba(0,0,0,0.2)' }, svg); });
      let d = '', d0 = '';
      for (let k = 0; k <= 120; k++) { const i = Math.exp(k / 120 * Math.log(512)); d += (k ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(ctxLoss(i, t) - ctxLoss(50, t)).toFixed(1); d0 += (k ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(ctxLoss(i, 0.6e9) - ctxLoss(50, 0.6e9)).toFixed(1); }
      s('path', { d: d0, fill: 'none', stroke: '#bbb', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }, svg);
      s('path', { d, fill: 'none', stroke: C.a, 'stroke-width': 2 }, svg);
      s('text', { x: x0 + xw, y: H - 2, 'text-anchor': 'end', 'font-size': 10, fill: '#aaa' }, svg, '문맥 내 토큰 위치 (log)');
      s('text', { x: X(2), y: Y(lo) - 4, 'font-size': 10, fill: '#999' }, svg, '점선: 0.6B 시점');
    }
    draw();
  }

  /* ================================================================ */
  function init() { hero(); pathViz(); circuitViz(); compositionViz(); inductionViz(); phaseViz(); }
  if (document.readyState === 'complete') init();
  else window.addEventListener('load', init);
})();
