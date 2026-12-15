/* Interactive figures for "Lens에서 Natural Language Autoencoder까지".
   The lens figures (hero, logit-step, lens-metrics, jacobian) run a small toy model in the browser and
   compute every readout exactly: softmax(W_U · LN(T h)) with T = I (logit lens), a least-squares affine
   translator (tuned lens) or an averaged Jacobian (J-lens). The residual vectors themselves are hand-designed.
   The NLA figure uses illustrative vectors; the pooling figure is an exact computation on random vectors. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    q: '#4a7fe0', ql: '#dce7fb', k: '#e0605a', kl: '#fadcda', v: '#3c9a5f', vl: '#d5eedd',
    a: '#7d5bd0', al: '#ebe4fa', e: '#8d96a3', el: '#e9ecf0', m: '#c98a3c', ml: '#f6e7d3'
  };
  // lens colours: logit = Key red, tuned = MLP amber, J-lens = Query blue, ground truth = gray
  const LC = { logit: C.k, tuned: C.m, jlens: C.q, truth: C.e };
  const LNAME = { logit: 'Logit lens', tuned: 'Tuned lens', jlens: 'Jacobian lens', truth: '설계된 내용' };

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
  function gauss(r) { return () => { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }; }
  function softmax(arr) {
    const m = Math.max(...arr);
    const ex = arr.map(v => Math.exp(v - m));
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
  const f2 = v => v.toFixed(2);

  /* ---------------- small linear algebra ---------------- */
  const zeros = (n, m) => Array.from({ length: n }, () => new Array(m).fill(0));
  const eye = n => { const M = zeros(n, n); for (let i = 0; i < n; i++) M[i][i] = 1; return M; };
  const matvec = (M, x) => M.map(row => row.reduce((a, v, j) => a + v * x[j], 0));
  const matmul = (A, B) => A.map(row => B[0].map((_, j) => row.reduce((a, v, k) => a + v * B[k][j], 0)));
  const T = A => A[0].map((_, j) => A.map(r => r[j]));
  function solve(A, B) { // A (n×n), B (n×m) -> X with A X = B (Gaussian elimination, partial pivoting)
    const n = A.length, m = B[0].length;
    const M = A.map((r, i) => r.concat(B[i]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]];
      const d = M[c][c] || 1e-12;
      for (let j = c; j < n + m; j++) M[c][j] /= d;
      for (let r = 0; r < n; r++) if (r !== c && M[r][c] !== 0) { const f = M[r][c]; for (let j = c; j < n + m; j++) M[r][j] -= f * M[c][j]; }
    }
    return M.map(r => r.slice(n));
  }
  function layerNorm(x, gain) {
    const n = x.length, mu = x.reduce((a, b) => a + b, 0) / n;
    const v = x.reduce((a, b) => a + (b - mu) * (b - mu), 0) / n;
    const sd = Math.sqrt(v + 1e-5);
    return x.map(t => gain * (t - mu) / sd);
  }

  /* ================================================================
     TOY MODEL shared by the lens figures
     9 vocabulary tokens; residual stream of 10 dims = 9 concept dims (in a rotated basis Q) + 1 "rogue" dim.
     h_l = [ Q R_l c ; s_l ]  where R_l = layer-dependent rotation (representational drift), s_l = rogue offset.
     Downstream computation F (concept space): carries 0.15·c and applies three "two-hop" rules
       (Mars, color) -> red, (Earth, color) -> blue, (fourth, planet) -> Mars.
     ================================================================ */
  const TOK = ['red', 'blue', 'Mars', 'Earth', 'color', 'planet', 'fourth', 'the', 'is'];
  const ti = Object.fromEntries(TOK.map((t, i) => [t, i]));
  const NV = 9, ND = 10, NL = 8, GAIN = 2.6;
  const RULES = [['Mars', 'color', 'red'], ['Earth', 'color', 'blue'], ['fourth', 'planet', 'Mars']].map(r => r.map(t => ti[t]));
  const RULE_W = 1.6, CARRY = 0.15;
  const ROGUE = [0, 3, 5, 6, 6, 5, 3.5, 1.6, 0];
  const THETA0 = 1.35;
  const PAIRS = [[0, 5, 1], [2, 6, 0.8], [1, 7, 1.1], [3, 4, 0.9], [4, 8, 0.7], [5, 7, 1.2], [2, 3, 0.6]];

  const toy = (function () {
    const g = gauss(rng(91));
    // orthogonal Q (9×9) via Gram–Schmidt
    const Q = [];
    for (let i = 0; i < NV; i++) {
      let v = Array.from({ length: NV }, g);
      for (const u of Q) { const d = u.reduce((a, x, k) => a + x * v[k], 0); v = v.map((x, k) => x - d * u[k]); }
      const n = Math.hypot(...v); Q.push(v.map(x => x / n));
    }
    const Qm = T(Q); // columns are concept directions; Qm[i][v]
    const wr = [0.05, -0.1, 0.0, 0.05, -0.05, 0.1, 0.0, 0.95, 0.45]; // rogue column of W_U: favours "the", "is"
    const WU = Array.from({ length: NV }, (_, v) => Qm.map(row => row[v]).concat([wr[v]])); // 9×10 = [Q^T | w_r]
    function R(l) { // concept-space rotation at layer l
      const th = THETA0 * Math.pow(1 - l / NL, 1.5);
      let M = eye(NV);
      for (const [a, b, w] of PAIRS) {
        const c = Math.cos(th * w), sn = Math.sin(th * w);
        const G = eye(NV); G[a][a] = c; G[a][b] = -sn; G[b][a] = sn; G[b][b] = c;
        M = matmul(G, M);
      }
      return M;
    }
    const Rs = Array.from({ length: NL + 1 }, (_, l) => R(l));
    const embed = (c, l, rogue) => matvec(Qm, matvec(Rs[l], c)).concat([rogue === undefined ? ROGUE[l] : rogue]);
    const decode = (hv, l) => matvec(T(Rs[l]), matvec(Q, hv.slice(0, NV))); // c = R^T Q^T h[0:9]
    function F(c) {
      const y = c.map(v => CARRY * v);
      for (const [a, b, o] of RULES) y[o] += RULE_W * c[a] * c[b];
      return y;
    }
    function JF(c) {
      const J = eye(NV).map(r => r.map(v => v * CARRY));
      for (const [a, b, o] of RULES) { J[o][a] += RULE_W * c[b]; J[o][b] += RULE_W * c[a]; }
      return J;
    }
    const readout = (x) => softmax(matvec(WU, layerNorm(x, GAIN)));
    const logits = (x) => matvec(WU, layerNorm(x, GAIN));
    const finalResid = c => matvec(Qm, F(c)).concat([0]);

    // ---- sample contexts (templates of intermediate concepts) ----
    const TEMPL = [['Mars', 'color'], ['Earth', 'color'], ['fourth', 'planet'], ['Mars', 'planet'], ['the', 'is'], null];
    function sample(r, gg) {
      const k = Math.floor(r() * TEMPL.length);
      const c = new Array(NV).fill(0).map(() => Math.abs(gg()) * 0.08);
      let active;
      if (TEMPL[k]) { active = TEMPL[k].map(t => ti[t]); }
      else { active = [Math.floor(r() * NV)]; }
      for (const a of active) c[a] += 0.5 + 0.7 * r();
      return { c, active };
    }
    // progressive computation: concept content at layer l is (1-α) c + α F(c), α = (l/L)^4
    const alpha = l => Math.pow(l / NL, 4);
    const atLayer = (c, l) => { const y = F(c); return c.map((v, i) => (1 - alpha(l)) * v + alpha(l) * y[i]); };
    function makeData(seed, n) {
      const r = rng(seed), gg = gauss(rng(seed + 7));
      return Array.from({ length: n }, () => {
        const smp = sample(r, gg);
        smp.jit = Array.from({ length: NL + 1 }, () => 1 + 0.12 * gg());
        smp.y = finalResid(smp.c);
        return smp;
      });
    }
    const train = makeData(1234, 700), test = makeData(98765, 500);
    const hOf = (smp, l) => embed(atLayer(smp.c, l), l, ROGUE[l] * smp.jit[l]);

    // ---- tuned lens: least-squares affine translator per layer (ridge 1e-2) ----
    const tuned = [];
    for (let l = 0; l <= NL; l++) {
      const X = train.map(smp => hOf(smp, l).concat([1]));
      const Y = train.map(smp => smp.y);
      const XtX = matmul(T(X), X); for (let i = 0; i < XtX.length; i++) XtX[i][i] += 1e-2;
      const W = solve(XtX, matmul(T(X), Y)); // 11×10
      tuned.push(W);
    }
    const applyTuned = (hv, l) => { const x = hv.concat([1]); return tuned[l][0].map((_, j) => x.reduce((a, v, i) => a + v * tuned[l][i][j], 0)); };

    // ---- Jacobian lens: J_l = E[ (dy_now/dh + K dy_future/dh) / (K+1) ], downstream ignores the rogue dim ----
    const jcache = {};
    function jlens(l, K) {
      const key = l + ':' + K; if (jcache[key]) return jcache[key];
      let M = zeros(NV, NV);
      for (const smp of train) {
        const a = alpha(l);
        const dcl = eye(NV).map((row, i) => row.map((v, j) => (1 - a) * v)); // d c_l / d c = (1-α)I + α J_F
        const jf = JF(smp.c);
        for (let i = 0; i < NV; i++) for (let j = 0; j < NV; j++) dcl[i][j] += a * jf[i][j];
        const dcdcl = solve(dcl, eye(NV));
        const out = jf.map((row, i) => row.map((v, j) => (v + (i === j ? K : 0)) / (K + 1)));
        const Mi = matmul(out, dcdcl);
        for (let i = 0; i < NV; i++) for (let j = 0; j < NV; j++) M[i][j] += Mi[i][j] / train.length;
      }
      // J (10×10) = [Q M R_l^T Q^T, 0 ; 0, 0]
      const core = matmul(matmul(Qm, M), matmul(T(Rs[l]), Q));
      const J = core.map(r => r.concat([0])); J.push(new Array(ND).fill(0));
      jcache[key] = J; return J;
    }
    function lensRead(kind, hv, l, K) {
      if (kind === 'logit') return readout(hv);
      if (kind === 'tuned') return readout(applyTuned(hv, l));
      return readout(matvec(jlens(l, K === undefined ? 3 : K), hv));
    }
    function lensLogits(kind, hv, l, K) {
      if (kind === 'logit') return logits(hv);
      if (kind === 'tuned') return logits(applyTuned(hv, l));
      return logits(matvec(jlens(l, K === undefined ? 3 : K), hv));
    }
    return { Q, Qm, WU, Rs, embed, decode, F, readout, lensRead, lensLogits, test, hOf, finalResid, applyTuned, jlens };
  })();

  // Hand-designed concept trajectory at the last position of "The color of the planet fourth from the sun is"
  const TRAJ = [
    { is: 1.0 },
    { is: 0.6, the: 0.5 },
    { planet: 0.75, fourth: 0.65 },
    { planet: 0.6, Mars: 0.6, fourth: 0.35 },
    { Mars: 1.0, color: 0.6 },
    { Mars: 0.9, color: 0.8, red: 0.35 },
    { red: 1.0, Mars: 0.5, color: 0.3 },
    { red: 1.4, Mars: 0.2, blue: 0.2 },
    { red: 1.8, blue: 0.3 }
  ].map(o => { const c = new Array(NV).fill(0); for (const k in o) c[ti[k]] = o[k]; return c; });
  const heroH = TRAJ.map((c, l) => toy.embed(c, l));
  const topk = (p, k) => p.map((v, i) => [TOK[i], v]).sort((a, b) => b[1] - a[1]).slice(0, k);

  function mixColor(hex, t) { // blend white -> hex by t
    const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const m = v => Math.round(255 + (v - 255) * t);
    return `rgb(${m(r)},${m(g)},${m(b)})`;
  }

  /* ================================================================
     HERO: top-1 readout per layer for three lenses (exact on the toy model)
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const wrap = h('div', { class: 'hero-wrap' }, root);
    const W = 640, H = 400;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, wrap);
    const side = h('div', { class: 'hero-side' }, wrap);
    const cols = ['truth', 'logit', 'tuned', 'jlens'];
    const x0 = 120, cw = 124, y0 = 54, rh = 36;
    const prompt = 'The color of the planet fourth from the sun is';
    s('text', { x: 6, y: 18, 'font-size': 12, fill: 'rgba(0,0,0,0.55)' }, svg, '입력:');
    s('text', { x: 42, y: 18, 'font-size': 12.5, fill: '#222', 'font-family': 'Menlo, Consolas, monospace' }, svg, prompt + ' …');
    cols.forEach((k, j) => {
      s('text', { x: x0 + j * cw + cw / 2, y: y0 - 10, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: LC[k] }, svg, LNAME[k]);
    });
    s('line', { x1: x0 + cw - 3, x2: x0 + cw - 3, y1: y0 - 4, y2: y0 + (NL + 1) * rh, stroke: 'rgba(0,0,0,0.25)', 'stroke-dasharray': '3 3' }, svg);
    const cells = [];
    let sel = { l: 4, k: 'jlens' };
    for (let l = NL; l >= 0; l--) {
      const y = y0 + (NL - l) * rh;
      s('text', { x: x0 - 12, y: y + rh / 2 + 4, 'text-anchor': 'end', 'font-size': 11.5, fill: 'rgba(0,0,0,0.55)' }, svg, l === NL ? 'L8 (출력)' : l === 0 ? 'L0 (입력)' : 'L' + l);
      cols.forEach((k, j) => {
        let tok, p;
        if (k === 'truth') {
          const c = TRAJ[l]; const order = c.map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]).filter(e => e[1] > 0);
          tok = order.slice(0, 2).map(e => TOK[e[0]]).join(' · '); p = Math.min(1, order[0][1] / 1.4);
        } else {
          const pr = toy.lensRead(k, heroH[l], l); const t1 = topk(pr, 1)[0]; tok = t1[0]; p = t1[1];
        }
        const g = s('g', { style: 'cursor:pointer' }, svg);
        const rect = s('rect', { x: x0 + j * cw + 3, y: y + 2, width: cw - 6, height: rh - 4, rx: 3, fill: mixColor(LC[k], 0.12 + 0.7 * p), stroke: '#fff', 'stroke-width': 2 }, g);
        s('text', { x: x0 + j * cw + cw / 2, y: y + rh / 2 + 4.5, 'text-anchor': 'middle', 'font-size': 13, 'font-family': 'Menlo, Consolas, monospace', fill: p > 0.55 ? '#fff' : '#222' }, g, tok);
        cells.push({ l, k, rect });
        g.addEventListener('mouseenter', () => { sel = { l, k }; update(); });
        g.addEventListener('click', () => { sel = { l, k }; update(); });
      });
    }
    s('text', { x: x0 + 2 * cw + cw / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: 'rgba(0,0,0,0.45)' }, svg, '칸 색의 진하기 = top-1 확률');
    function update() {
      cells.forEach(c => c.rect.setAttribute('stroke', c.l === sel.l && c.k === sel.k ? '#222' : '#fff'));
      const l = sel.l;
      let html = `<div class="hs-title">Layer ${l} · <span style="color:${LC[sel.k]}">${LNAME[sel.k]}</span></div>`;
      if (sel.k === 'truth') {
        html += '<div class="hs-sub">이 층의 Residual 벡터를 만들 때 넣은 개념과 계수</div>';
        TRAJ[l].map((v, i) => [TOK[i], v]).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).forEach(([t, v]) => {
          html += `<div class="hs-row"><span class="mono">${t}</span><span class="bar-bg"><span class="bar" style="width:${Math.min(100, v / 1.8 * 100)}%;background:${C.e}"></span></span><span class="pct">${f2(v)}</span></div>`;
        });
        html += `<div class="hs-note">Rogue 차원 크기 ${ROGUE[l]}, 회전(drift) 각도 ${f2(THETA0 * Math.pow(1 - l / NL, 1.5))} rad</div>`;
      } else {
        const pr = toy.lensRead(sel.k, heroH[l], l);
        html += '<div class="hs-sub">softmax(W<sub>U</sub> · LN(T h)) 상위 5개</div>';
        topk(pr, 5).forEach(([t, v]) => {
          html += `<div class="hs-row"><span class="mono">${t}</span><span class="bar-bg"><span class="bar" style="width:${(v * 100).toFixed(1)}%;background:${LC[sel.k]}"></span></span><span class="pct">${(v * 100).toFixed(1)}%</span></div>`;
        });
        const note = { logit: 'T = I. 중간층의 회전과 Rogue 차원을 그대로 읽는다.', tuned: 'T = 학습된 affine 변환 A<sub>ℓ</sub>h + b<sub>ℓ</sub>. 최종 출력과 맞도록 최소제곱으로 적합했다.', jlens: 'T = 평균 Jacobian J<sub>ℓ</sub>. 현재와 미래 위치의 출력에 대한 1차 영향의 평균이다.' }[sel.k];
        html += `<div class="hs-note">${note}</div>`;
      }
      side.innerHTML = html;
    }
    update();
  }

  /* ================================================================
     FIG: logit lens step by step (h -> LN -> W_U -> softmax)
     ================================================================ */
  function logitStep() {
    const root = document.getElementById('logit-viz');
    if (!root) return;
    let layer = 3, mode = 'raw';
    const ctr = h('div', { class: 'viz-controls' }, root);
    const sl = h('label', { class: 'viz-slider' }, ctr, '<span class="viz-label">Layer</span><input type="range" min="0" max="8" step="1" value="3"><span class="val">3</span>');
    const input = sl.querySelector('input'), val = sl.querySelector('.val');
    const modes = [['raw', '그대로 읽기 (logit lens)'], ['norogue', 'Rogue 차원 제거'], ['undrift', 'Rogue 제거 + 회전 되돌리기']];
    const btns = modes.map(([k, lab]) => { const b = h('button', { class: 'viz-btn' + (k === mode ? ' active' : '') }, ctr, lab); b.onclick = () => { mode = k; btns.forEach((x, i) => x.classList.toggle('active', modes[i][0] === mode)); render(); }; return b; });
    input.oninput = () => { layer = +input.value; val.textContent = layer; render(); };
    const W = 960, H = 250;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const note = h('div', { class: 'viz-note' }, root);
    function bars(g, x, y, w, hh, vals, color, labels, maxAbs, hiIdx) {
      const n = vals.length, bw = w / n;
      s('line', { x1: x, x2: x + w, y1: y + hh / 2, y2: y + hh / 2, stroke: 'rgba(0,0,0,0.2)' }, g);
      vals.forEach((v, i) => {
        const bh = Math.min(1, Math.abs(v) / maxAbs) * (hh / 2 - 2);
        s('rect', { x: x + i * bw + 2, y: v >= 0 ? y + hh / 2 - bh : y + hh / 2, width: bw - 4, height: Math.max(bh, 0.5), fill: i === hiIdx ? C.k : color, rx: 1.5 }, g);
        if (labels) s('text', { x: x + i * bw + bw / 2, y: y + hh + 12, 'text-anchor': 'middle', 'font-size': 9.5, fill: i === hiIdx ? C.k : 'rgba(0,0,0,0.55)' }, g, labels[i]);
      });
    }
    function render() {
      svg.innerHTML = '';
      let hv = heroH[layer].slice();
      if (mode !== 'raw') hv[9] = 0;
      if (mode === 'undrift') { const c = toy.decode(hv, layer); hv = toy.embed(c, NL, 0); }
      const ln = layerNorm(hv, GAIN);
      const lg = matvec(toy.WU, ln);
      const pr = softmax(lg);
      const dimLab = Array.from({ length: 10 }, (_, i) => i === 9 ? 'rogue' : 'd' + i);
      const titles = [['① Residual h', 160], ['② LN(h)', 410], ['③ Logit = W_U · LN(h)', 660]];
      const gA = s('g', {}, svg);
      s('text', { x: 20, y: 18, 'font-size': 12, 'font-weight': 600, fill: '#333' }, gA, '① Residual h (layer ' + layer + ')');
      bars(gA, 20, 30, 220, 160, hv, C.e, dimLab, Math.max(...hv.map(Math.abs)) * 1.05, mode === 'raw' ? 9 : -1);
      s('text', { x: 262, y: 115, 'font-size': 18, fill: '#999' }, gA, '→');
      s('text', { x: 285, y: 18, 'font-size': 12, 'font-weight': 600, fill: '#333' }, gA, '② LN(h) (평균 0, 분산 1 × gain)');
      bars(gA, 285, 30, 220, 160, ln, C.a, dimLab, Math.max(...ln.map(Math.abs)) * 1.05, mode === 'raw' ? 9 : -1);
      s('text', { x: 527, y: 115, 'font-size': 18, fill: '#999' }, gA, '→');
      s('text', { x: 550, y: 18, 'font-size': 12, 'font-weight': 600, fill: '#333' }, gA, '③ softmax(W_U · LN(h))');
      // probability bars horizontal
      const ord = pr.map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]);
      ord.forEach(([i, v], r) => {
        const y = 34 + r * 21;
        s('text', { x: 620, y: y + 11, 'text-anchor': 'end', 'font-size': 11.5, 'font-family': 'Menlo, Consolas, monospace', fill: r === 0 ? C.k : '#333', 'font-weight': r === 0 ? 700 : 400 }, gA, TOK[i]);
        s('rect', { x: 628, y: y, width: 260, height: 14, fill: '#f3f3f3', rx: 2 }, gA);
        s('rect', { x: 628, y: y, width: 260 * v, height: 14, fill: C.k, 'fill-opacity': 0.85, rx: 2 }, gA);
        s('text', { x: 896, y: y + 11, 'font-size': 11, fill: '#555' }, gA, (v * 100).toFixed(1) + '%');
        s('text', { x: 950, y: y + 11, 'text-anchor': 'end', 'font-size': 10, fill: '#999' }, gA, lg[i].toFixed(1));
      });
      s('text', { x: 950, y: 26, 'text-anchor': 'end', 'font-size': 9.5, fill: '#999' }, gA, 'logit');
      const truth = TRAJ[layer].map((v, i) => [TOK[i], v]).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).map(e => `<span class="mono">${e[0]}</span>`).join(', ');
      const msg = {
        raw: `이 층에 실제로 넣은 개념은 ${truth}이다. Logit lens는 ${ROGUE[layer] > 2 ? '거대한 <b style="color:' + C.k + '">rogue 차원</b>이 LayerNorm의 분산을 지배해 나머지 차원을 눌러 버리고, W<sub>U</sub>의 rogue 열이 선호하는 토큰(<span class="mono">the</span>, <span class="mono">is</span>)이 위로 올라온다.' : layer < 6 ? '층마다 조금씩 회전한 좌표계를 최종층의 좌표계로 착각해 읽는다.' : '마지막 층들에서는 좌표계가 최종층과 거의 같아 잘 맞는다.'}`,
        norogue: `Rogue 차원을 0으로 만들면 LayerNorm이 정상적으로 작동한다. 그러나 아직 ${layer < 5 ? '층별 <b>회전(representational drift)</b> 때문에 엉뚱한 토큰이 섞여 나온다.' : '회전이 작아 대부분 맞게 읽힌다.'} 실제 개념: ${truth}.`,
        undrift: `회전까지 되돌리면(이 장난감 모델에서는 정답 회전을 알고 있다) 설계한 개념 ${truth}이 그대로 읽힌다. Tuned lens와 Jacobian lens는 이 &ldquo;되돌리기&rdquo;를 정답 없이 데이터에서 추정하는 두 가지 방법이다.`
      }[mode];
      note.innerHTML = msg;
    }
    render();
  }

  /* ================================================================
     FIG: lens metrics across layers (KL to output vs. intermediate recovery)
     ================================================================ */
  function lensMetrics() {
    const root = document.getElementById('metric-viz');
    if (!root) return;
    let K = 3;
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'J-lens가 평균하는 미래 위치 수 K');
    const Ks = [0, 1, 3, 8];
    const btns = Ks.map(k => { const b = h('button', { class: 'viz-btn' + (k === K ? ' active' : '') }, ctr, 'K = ' + k); b.onclick = () => { K = k; btns.forEach((x, i) => x.classList.toggle('active', Ks[i] === K)); render(); }; return b; });
    const wrap = h('div', { class: 'metric-wrap' }, root);
    const svg1 = s('svg', { viewBox: '0 0 460 285' }, h('div', {}, wrap));
    const svg2 = s('svg', { viewBox: '0 0 460 285' }, h('div', {}, wrap));
    const note = h('div', { class: 'viz-note' }, root);
    const data = toy.test;
    function metrics(kind) {
      const kl = [], rec = [];
      for (let l = 0; l < NL; l++) {
        let sk = 0, sr = 0;
        for (const smp of data) {
          const hv = toy.hOf(smp, l);
          const p = toy.readout(smp.y), q = toy.lensRead(kind, hv, l, K);
          let d = 0; for (let i = 0; i < NV; i++) d += p[i] * Math.log((p[i] + 1e-12) / (q[i] + 1e-12));
          sk += d / Math.LN2;
          let am = 0; for (let i = 1; i < NV; i++) if (q[i] > q[am]) am = i;
          if (smp.active.includes(am)) sr += 1;
        }
        kl.push(sk / data.length); rec.push(sr / data.length);
      }
      return { kl, rec };
    }
    const base = { logit: metrics('logit'), tuned: metrics('tuned') };
    function chart(svg, key, title, ymax, fmt) {
      svg.innerHTML = '';
      const x0 = 50, y0 = 30, w = 380, hh = 190;
      s('text', { x: x0, y: 16, 'font-size': 12.5, 'font-weight': 600, fill: '#333' }, svg, title);
      for (let t = 0; t <= 4; t++) {
        const y = y0 + hh - hh * t / 4;
        s('line', { x1: x0, x2: x0 + w, y1: y, y2: y, stroke: 'rgba(0,0,0,0.07)' }, svg);
        s('text', { x: x0 - 6, y: y + 4, 'text-anchor': 'end', 'font-size': 10, fill: '#888' }, svg, fmt(ymax * t / 4));
      }
      for (let l = 0; l < NL; l++) s('text', { x: x0 + w * l / (NL - 1), y: y0 + hh + 15, 'text-anchor': 'middle', 'font-size': 10, fill: '#888' }, svg, 'L' + l);
      s('text', { x: x0 + w / 2, y: y0 + hh + 32, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#666' }, svg, 'Layer');
      const series = { logit: base.logit, tuned: base.tuned, jlens: metrics('jlens') };
      Object.keys(series).forEach((k, idx) => {
        const vals = series[k][key];
        const pts = vals.map((v, l) => [x0 + w * l / (NL - 1), y0 + hh - hh * Math.min(v, ymax) / ymax]);
        s('path', { d: 'M' + pts.map(p => p.join(',')).join(' L'), fill: 'none', stroke: LC[k], 'stroke-width': 2.2 }, svg);
        pts.forEach(p => s('circle', { cx: p[0], cy: p[1], r: 3, fill: LC[k] }, svg));
        const lx = x0 + idx * 130, ly = y0 + hh + 50;
        s('rect', { x: lx, y: ly - 5, width: 14, height: 3, fill: LC[k] }, svg);
        s('text', { x: lx + 20, y: ly, 'font-size': 10.5, fill: '#444' }, svg, LNAME[k]);
      });
      return series;
    }
    function render() {
      const sr = chart(svg1, 'kl', '모델 출력과의 KL (bits, 낮을수록 출력을 잘 예측)', 8, v => v.toFixed(0));
      chart(svg2, 'rec', '중간 개념 회수율 (top-1이 실제 중간 개념인 비율)', 1, v => (v * 100).toFixed(0) + '%');
      const j = sr.jlens, l = 4;
      note.innerHTML = `Layer ${l} 기준: 출력과의 KL은 Tuned lens ${f2(sr.tuned.kl[l])} · Logit lens ${f2(sr.logit.kl[l])} · J-lens ${f2(j.kl[l])} bits, 중간 개념 회수율은 Tuned ${(sr.tuned.rec[l] * 100).toFixed(0)}% · Logit ${(sr.logit.rec[l] * 100).toFixed(0)}% · J-lens ${(j.rec[l] * 100).toFixed(0)}%. ` +
        (K === 0 ? '<b>K = 0</b>이면 J-lens도 현재 위치의 출력만 보므로, 두 단계 규칙(예: Mars + color → red)의 도함수가 섞여 중간 개념 회수율이 떨어진다.' : '미래 위치(K)를 함께 평균하면 &ldquo;지금 당장 출력할 토큰&rdquo;보다 &ldquo;언젠가 말할 수 있는 개념&rdquo;의 방향이 강조된다.');
    }
    render();
  }

  /* ================================================================
     FIG: Jacobian lens on a 2-D toy residual block
     f(h) = h + W2 relu(W1 h + b1); tokens are directions in the final 2-D space.
     ================================================================ */
  function jacobian() {
    const root = document.getElementById('jac-viz');
    if (!root) return;
    const W1 = [[1.6, -0.4], [-0.6, 1.4], [1.0, 1.1], [-1.2, -0.3], [0.3, -1.5], [0.9, -0.9]];
    const b1 = [-0.3, -0.2, -1.0, -0.4, -0.5, -0.2];
    const W2 = [[0.2, -0.9, -0.6, 0.4, 0.9, 0.3], [1.0, 0.3, 0.7, -0.8, 0.2, -0.6]];
    const f = hv => { const a = W1.map((r, i) => Math.max(0, r[0] * hv[0] + r[1] * hv[1] + b1[i])); return [hv[0] + W2[0].reduce((s2, w, i) => s2 + w * a[i], 0), hv[1] + W2[1].reduce((s2, w, i) => s2 + w * a[i], 0)]; };
    const Jat = hv => { const J = [[1, 0], [0, 1]]; W1.forEach((r, i) => { if (r[0] * hv[0] + r[1] * hv[1] + b1[i] > 0) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) J[a][b] += W2[a][i] * r[b]; }); return J; };
    const TOKS = [['cat', 15], ['dog', 75], ['red', 135], ['blue', 195], ['run', 255], ['sat', 315]].map(([t, d]) => [t, d * Math.PI / 180]);
    const read = x => softmax(TOKS.map(([, a]) => 3 * (x[0] * Math.cos(a) + x[1] * Math.sin(a))));
    // context distribution: three clusters
    const r = rng(5), g = gauss(rng(6));
    const ctx = [];
    [[0.9, 0.6], [-0.7, 0.9], [0.2, -1.0]].forEach(cn => { for (let i = 0; i < 40; i++) ctx.push([cn[0] + 0.35 * g(), cn[1] + 0.35 * g()]); });
    const Jbar = [[0, 0], [0, 0]];
    ctx.forEach(p => { const J = Jat(p); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) Jbar[a][b] += J[a][b] / ctx.length; });
    let hp = [0.7, 0.2];
    const wrap = h('div', { class: 'jac-wrap' }, root);
    const S = 420, sc = 80, cx = S / 2, cy = S / 2;
    const svg = s('svg', { viewBox: `0 0 ${S} ${S}`, style: 'max-width:460px;touch-action:none' }, wrap);
    const side = h('div', {}, wrap);
    const P = ([x, y]) => [cx + x * sc, cy - y * sc];
    const defs = s('defs', {}, svg);
    ['logit', 'jlens', 'truth', 'local'].forEach(k => {
      const col = { logit: C.k, jlens: C.q, truth: '#222', local: C.v }[k];
      const m = s('marker', { id: 'ar-' + k, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, defs);
      s('path', { d: 'M0,0 L10,5 L0,10 z', fill: col }, m);
    });
    const gStatic = s('g', {}, svg), gDyn = s('g', {}, svg);
    for (let t = -2; t <= 2; t++) {
      s('line', { x1: P([t, -2.5])[0], x2: P([t, 2.5])[0], y1: P([t, -2.5])[1], y2: P([t, 2.5])[1], stroke: 'rgba(0,0,0,0.05)' }, gStatic);
      s('line', { x1: P([-2.5, t])[0], x2: P([2.5, t])[0], y1: P([-2.5, t])[1], y2: P([2.5, t])[1], stroke: 'rgba(0,0,0,0.05)' }, gStatic);
    }
    TOKS.forEach(([t, a]) => {
      const p = P([2.45 * Math.cos(a), 2.45 * Math.sin(a)]);
      s('text', { x: p[0], y: p[1] + 4, 'text-anchor': 'middle', 'font-size': 12, 'font-family': 'Menlo, Consolas, monospace', fill: '#555' }, gStatic, t);
      const q = P([2.15 * Math.cos(a), 2.15 * Math.sin(a)]);
      s('line', { x1: cx, y1: cy, x2: q[0], y2: q[1], stroke: 'rgba(0,0,0,0.08)', 'stroke-dasharray': '2 3' }, gStatic);
    });
    ctx.forEach(p => { const q = P(p); s('circle', { cx: q[0], cy: q[1], r: 2.2, fill: C.e, 'fill-opacity': 0.45 }, gStatic); });
    s('text', { x: 6, y: 14, 'font-size': 10.5, fill: '#888' }, gStatic, '회색 점: J̄를 평균할 때 쓴 문맥들 · 보라 점을 드래그');
    function arrow(from, to, k, w) {
      const a = P(from), b = P(to);
      s('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: { logit: C.k, jlens: C.q, truth: '#222', local: C.v }[k], 'stroke-width': w || 2.2, 'marker-end': `url(#ar-${k})` }, gDyn);
    }
    function ellipse(center, J, color, dash) {
      const pts = [];
      for (let i = 0; i <= 48; i++) { const t = i / 48 * 2 * Math.PI, u = [0.35 * Math.cos(t), 0.35 * Math.sin(t)]; pts.push(P([center[0] + J[0][0] * u[0] + J[0][1] * u[1], center[1] + J[1][0] * u[0] + J[1][1] * u[1]])); }
      s('path', { d: 'M' + pts.map(p => p.join(',')).join(' L') + 'Z', fill: 'none', stroke: color, 'stroke-width': 1.6, 'stroke-dasharray': dash || '' }, gDyn);
    }
    function render() {
      gDyn.innerHTML = '';
      const fh = f(hp), Jl = Jat(hp);
      const jl = [Jbar[0][0] * hp[0] + Jbar[0][1] * hp[1], Jbar[1][0] * hp[0] + Jbar[1][1] * hp[1]];
      ellipse(hp, Jl, C.v); ellipse(hp, Jbar, C.q, '4 3');
      arrow([0, 0], hp, 'logit'); arrow([0, 0], jl, 'jlens'); arrow([0, 0], fh, 'truth', 1.6);
      const q = P(hp);
      const dot = s('circle', { cx: q[0], cy: q[1], r: 8, fill: C.a, stroke: '#fff', 'stroke-width': 2, style: 'cursor:grab' }, gDyn);
      const rows = [['truth', '실제 최종층 f(h)', fh], ['logit', 'Logit lens: h를 그대로', hp], ['jlens', 'J-lens: J̄ h', jl]];
      let html = `<div class="hs-title">h = (${f2(hp[0])}, ${f2(hp[1])})</div><table class="jac-tab"><tr><th></th><th>top-1</th><th>확률</th></tr>`;
      rows.forEach(([k, lab, x]) => { const p = read(x); const t = topk2(p); html += `<tr><td style="color:${k === 'truth' ? '#222' : LC[k]}">${lab}</td><td class="mono">${t[0]}</td><td>${(t[1] * 100).toFixed(0)}%</td></tr>`; });
      html += '</table>';
      html += `<div class="hs-sub" style="margin-top:10px">이 점의 Jacobian J(h) (초록 실선 타원)</div><div class="mono">[[${f2(Jl[0][0])}, ${f2(Jl[0][1])}], [${f2(Jl[1][0])}, ${f2(Jl[1][1])}]]</div>`;
      html += `<div class="hs-sub" style="margin-top:6px">문맥 120개 평균 J̄ (파란 점선 타원)</div><div class="mono">[[${f2(Jbar[0][0])}, ${f2(Jbar[0][1])}], [${f2(Jbar[1][0])}, ${f2(Jbar[1][1])}]]</div>`;
      html += '<div class="hs-note">타원은 h 주변의 작은 원(반지름 0.35)이 나머지 층을 지나며 어떻게 찌그러지는지 보여준다. J̄는 문맥에 따라 켜지고 꺼지는 ReLU의 효과를 평균한, 문맥에 의존하지 않는 하나의 선형 지도다.</div>';
      side.innerHTML = html;
    }
    const topk2 = p => { let i = 0; p.forEach((v, j) => { if (v > p[i]) i = j; }); return [TOKS[i][0], p[i]]; };
    function start(e) {
      e.preventDefault();
      const move = ev => {
        const rect = svg.getBoundingClientRect();
        const x = (ev.clientX - rect.left) / rect.width * S, y = (ev.clientY - rect.top) / rect.height * S;
        hp = [Math.max(-2, Math.min(2, (x - cx) / sc)), Math.max(-2, Math.min(2, -(y - cy) / sc))];
        render();
      };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
      move(e);
    }
    svg.addEventListener('pointerdown', start);
    const legend = h('div', { class: 'legend', style: 'margin-top:8px' }, root);
    legend.innerHTML = `<span><i style="background:#222"></i>실제 최종층 f(h)</span><span><i style="background:${C.k}"></i>Logit lens (J = I)</span><span><i style="background:${C.q}"></i>Jacobian lens (평균 J̄)</span><span><i style="background:${C.v}"></i>국소 Jacobian J(h)</span>`;
    render();
  }

  /* ================================================================
     FIG: NLA loop (illustrative)
     ================================================================ */
  function nla() {
    const root = document.getElementById('nla-viz');
    if (!root) return;
    const n = 16, g = gauss(rng(31));
    const hvec = Array.from({ length: n }, () => g());
    const nh = Math.hypot(...hvec); for (let i = 0; i < n; i++) hvec[i] /= nh;
    // illustrative explanations and reconstruction error levels
    const EXPL = [
      { t: '<b>운율 2행시</b>: 첫 행이 &ldquo;grab it&rdquo;으로 끝났다. 다음 행은 이와 운이 맞는 단어, 아마도 &ldquo;rabbit&rdquo;으로 끝날 것이다. 당근과 배고픈 동물이라는 소재가 이어진다.', err: 0.38, tag: '주제가 맞고 계획까지 담김' },
      { t: '<b>동요 모음집</b>: &ldquo;Foolish poetry!&rdquo;라는 제목 아래의 짧은 시. 다음 행은 토끼에 관한 농담으로 끝날 것이다.', err: 0.55, tag: '주제는 맞지만 구체 사실을 지어냄(confabulation)' },
      { t: '&ldquo;He saw a carrot and had to grab it,&rdquo;', err: 0.78, tag: '문맥을 그대로 인용' },
      { t: '시. 음식에 관한 글.', err: 0.92, tag: '너무 모호함' }
    ];
    const recon = EXPL.map((e, k) => { const gg = gauss(rng(100 + k)); const noise = Array.from({ length: n }, () => gg()); const nn = Math.hypot(...noise); return hvec.map((v, i) => v + e.err * noise[i] / nn); });
    const mse = recon.map(rv => rv.reduce((a, v, i) => a + (v - hvec[i]) ** 2, 0));
    const mean = hvec.reduce((a, b) => a + b, 0) / n;
    const varTot = hvec.reduce((a, v) => a + (v - mean) ** 2, 0);
    const reward = mse.map(m => -Math.log(m));
    const rm = reward.reduce((a, b) => a + b, 0) / reward.length;
    const rs = Math.sqrt(reward.reduce((a, b) => a + (b - rm) ** 2, 0) / reward.length);
    const adv = reward.map(r => (r - rm) / rs);
    let sel = 0;
    const wrap = h('div', { class: 'nla-wrap' }, root);
    const svg = s('svg', { viewBox: '0 0 960 250' }, wrap);
    const list = h('div', { class: 'nla-list' }, root);
    function vec(g2, x, y, vals, color, label) {
      s('text', { x: x + 40, y: y - 8, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#444', 'font-weight': 600 }, g2, label);
      vals.forEach((v, i) => s('rect', { x: x, y: y + i * 11, width: 80, height: 9, fill: v >= 0 ? color : C.k, 'fill-opacity': Math.min(1, 0.15 + Math.abs(v) * 2.2), rx: 1.5 }, g2));
    }
    function box(g2, x, y, w, hh, fill, stroke, title, sub) {
      s('rect', { x, y, width: w, height: hh, rx: 8, fill, stroke, 'stroke-width': 1.5 }, g2);
      s('text', { x: x + w / 2, y: y + hh / 2 - 2, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: stroke }, g2, title);
      s('text', { x: x + w / 2, y: y + hh / 2 + 15, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#666' }, g2, sub);
    }
    function render() {
      svg.innerHTML = '';
      vec(svg, 20, 40, hvec, C.a, '원래 활성화 h');
      s('path', { d: 'M108,128 L150,128', stroke: '#999', 'stroke-width': 1.5, 'marker-end': 'url(#nla-ar)' }, svg);
      const defs = s('defs', {}, svg); const m = s('marker', { id: 'nla-ar', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' }, defs); s('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#999' }, m);
      box(svg, 155, 95, 130, 66, C.ml, C.m, 'AV', 'Activation Verbalizer');
      s('path', { d: 'M288,128 L330,128', stroke: '#999', 'stroke-width': 1.5, 'marker-end': 'url(#nla-ar)' }, svg);
      const fo = s('foreignObject', { x: 335, y: 52, width: 300, height: 150 }, svg);
      const div = document.createElement('div'); div.className = 'nla-text'; div.innerHTML = EXPL[sel].t; fo.appendChild(div);
      s('text', { x: 485, y: 44, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#444', 'font-weight': 600 }, svg, '자연어 설명 z (병목)');
      s('path', { d: 'M640,128 L682,128', stroke: '#999', 'stroke-width': 1.5, 'marker-end': 'url(#nla-ar)' }, svg);
      box(svg, 687, 95, 130, 66, C.ql, C.q, 'AR', 'Activation Reconstructor');
      s('path', { d: 'M820,128 L852,128', stroke: '#999', 'stroke-width': 1.5, 'marker-end': 'url(#nla-ar)' }, svg);
      vec(svg, 860, 40, recon[sel], C.q, '복원 ĥ');
      s('path', { d: 'M60,222 C 300,248 660,248 900,222', fill: 'none', stroke: 'rgba(0,0,0,0.3)', 'stroke-dasharray': '4 3' }, svg);
      s('text', { x: 480, y: 238, 'text-anchor': 'middle', 'font-size': 12, fill: '#333' }, svg, `‖h − ĥ‖² = ${mse[sel].toFixed(3)}   ·   FVE = ${(1 - mse[sel] / varTot).toFixed(2)}   ·   보상 r = −log‖h − ĥ‖² = ${reward[sel].toFixed(2)}`);
      list.innerHTML = '<div class="viz-label" style="margin-bottom:6px">같은 h에서 AV가 뽑은 설명 4개 (GRPO 그룹) — 클릭해서 비교</div>' +
        EXPL.map((e, k) => `<div class="nla-item${k === sel ? ' sel' : ''}" data-k="${k}"><span class="nla-tag">${e.tag}</span><span class="nla-adv" style="color:${adv[k] >= 0 ? C.v : C.k}">advantage ${adv[k] >= 0 ? '+' : ''}${adv[k].toFixed(2)}</span><span class="nla-fve">FVE ${(1 - mse[k] / varTot).toFixed(2)}</span></div>`).join('');
      list.querySelectorAll('.nla-item').forEach(el => el.addEventListener('click', () => { sel = +el.dataset.k; render(); }));
    }
    render();
  }

  /* ================================================================
     FIG: mean pooling dilutes narrow features, concentrates wide ones (exact)
     ================================================================ */
  function pooling() {
    const root = document.getElementById('pool-viz');
    if (!root) return;
    const d = 128, Tn = 600, g = gauss(rng(17));
    const unit = v => { const n = Math.hypot(...v); return v.map(x => x / n); };
    const fA = unit(Array.from({ length: d }, () => g())), fB = unit(Array.from({ length: d }, () => g()));
    const base = Array.from({ length: Tn }, () => unit(Array.from({ length: d }, () => g())));
    let span = 24;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const sl = h('label', { class: 'viz-slider' }, ctr, '<span class="viz-label">넓은 특징이 걸친 토큰 수</span><input type="range" min="4" max="128" step="4" value="24"><span class="val">24</span>');
    sl.querySelector('input').oninput = e => { span = +e.target.value; sl.querySelector('.val').textContent = span; render(); };
    const svg = s('svg', { viewBox: '0 0 960 290' }, root);
    const note = h('div', { class: 'viz-note' }, root);
    const widths = [1, 2, 4, 8, 16, 32, 64, 128, 256];
    function seq(kind) { // activations with a feature injected: 'A' at one position (t=300), 'B' over [300-span+1, 300]
      return base.map((v, t) => {
        let a = v.slice();
        if (kind === 'A' && t === 300) a = a.map((x, i) => x + 1.2 * fA[i]);
        if (kind === 'B' && t <= 300 && t > 300 - span) a = a.map((x, i) => x + 1.2 * fB[i]);
        return unit(a);
      });
    }
    function share(sq, f, w) { // pooled window ending at t=300: mean of normalized activations, cosine with feature
      const m = new Array(d).fill(0);
      for (let i = 0; i < w; i++) { const v = sq[300 - i]; for (let k = 0; k < d; k++) m[k] += v[k] / w; }
      const n = Math.hypot(...m); return m.reduce((a, v, k) => a + v * f[k], 0) / n;
    }
    const sqA = seq('A');
    const curveA = widths.map(w => share(sqA, fA, w));
    function render() {
      svg.innerHTML = '';
      const sqB = seq('B');
      const curveB = widths.map(w => share(sqB, fB, w));
      const x0 = 60, y0 = 24, w = 560, hh = 210;
      const X = i => x0 + w * i / (widths.length - 1), Y = v => y0 + hh - hh * v / 1.0;
      for (let t = 0; t <= 5; t++) { const v = 0.2 * t; s('line', { x1: x0, x2: x0 + w, y1: Y(v), y2: Y(v), stroke: 'rgba(0,0,0,0.07)' }, svg); s('text', { x: x0 - 6, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 10, fill: '#888' }, svg, v.toFixed(1)); }
      widths.forEach((wd, i) => s('text', { x: X(i), y: y0 + hh + 16, 'text-anchor': 'middle', 'font-size': 10.5, fill: wd === span ? C.v : '#888' }, svg, wd));
      s('text', { x: x0 + w / 2, y: y0 + hh + 34, 'text-anchor': 'middle', 'font-size': 11, fill: '#555' }, svg, '평균 풀링 폭 w (토큰 수, 로그 축)');
      s('text', { x: 14, y: y0 + hh / 2, 'font-size': 11, fill: '#555', transform: `rotate(-90 14 ${y0 + hh / 2})`, 'text-anchor': 'middle' }, svg, '풀링 벡터와 특징 방향의 cosine');
      [[curveA, C.k, '좁은 특징 (토큰 1개, 예: taboo 비밀 단어)'], [curveB, C.v, `넓은 특징 (토큰 ${span}개, 예: 지어낸 구간)`]].forEach(([cv, col, lab], k) => {
        s('path', { d: 'M' + cv.map((v, i) => X(i) + ',' + Y(v)).join(' L'), fill: 'none', stroke: col, 'stroke-width': 2.4 }, svg);
        cv.forEach((v, i) => s('circle', { cx: X(i), cy: Y(v), r: 3.2, fill: col }, svg));
        s('rect', { x: 650, y: 40 + k * 22, width: 14, height: 3, fill: col }, svg);
        s('text', { x: 672, y: 45 + k * 22, 'font-size': 11.5, fill: '#333' }, svg, lab);
      });
      // mini sequence strip
      const sx = 650, sy = 120, sw = 290;
      s('text', { x: sx, y: sy - 8, 'font-size': 11, fill: '#555' }, svg, '토큰 위치 (일부, 오른쪽 끝 = 풀링 창의 끝)');
      for (let i = 0; i < 64; i++) {
        const t = 300 - 63 + i;
        const inB = t <= 300 && t > 300 - span;
        s('rect', { x: sx + i * (sw / 64), y: sy, width: sw / 64 - 0.6, height: 16, fill: inB ? C.vl : '#f1f1f1' }, svg);
        s('rect', { x: sx + i * (sw / 64), y: sy + 22, width: sw / 64 - 0.6, height: 16, fill: t === 300 ? C.kl : '#f1f1f1' }, svg);
      }
      s('rect', { x: sx + 63 * (sw / 64), y: sy + 22, width: sw / 64 - 0.6, height: 16, fill: C.k }, svg);
      const best = widths[curveB.indexOf(Math.max(...curveB))];
      note.innerHTML = `128차원 무작위 단위 벡터 600개(토큰 활성화)에 특징 방향을 더하고 다시 정규화한 뒤, 창 끝을 특징 위치에 맞춰 평균 풀링했다. 좁은 특징의 cosine은 w가 커질수록 계속 줄어든다(희석). 넓은 특징은 w가 특징 폭에 가까워질 때까지 오히려 커지다가(여기서는 최댓값이 w = <b>${best}</b>), 창이 특징보다 넓어지면 다시 줄어든다. 숫자는 이 장난감 설정에서 정확히 계산한 값이다.`;
    }
    render();
  }

  function init() { hero(); logitStep(); lensMetrics(); jacobian(); nla(); pooling(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.__toyLens = { toy, TRAJ, heroH, TOK };
})();
