/* Interactive figures for "Qwen3.8-Next의 아키텍처 설계".
   - hero: component map of Qwen3.8-Flash-Next (facts from the report, arXiv:2608.30320).
   - hybrid: exact cache / decode-traffic formulas with illustrative layer dimensions (stated in caption).
   - delta: exact gated-delta-rule recurrence on a toy 3-dim memory.
   - gr: exact Gated-Residual read decomposition (Eq. 36-37 of the report) on toy vectors.
   - ngram: deterministic hashed n-gram lookup on a sample sentence (hash function and sizes illustrative).
   - axes: numbers transcribed from the report's tables. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    q: '#4a7fe0', ql: '#dce7fb', k: '#e0605a', kl: '#fadcda', v: '#3c9a5f', vl: '#d5eedd',
    a: '#7d5bd0', al: '#ebe4fa', e: '#8d96a3', el: '#e9ecf0', m: '#c98a3c', ml: '#f6e7d3'
  };
  const BR = ['#4a7fe0', '#e39b3a', '#2fa39a', '#8e6bd8']; // residual branch colours (b0..b3)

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
  function slider(parent, label, min, max, step, val, fmtv, on) {
    const w = h('label', { class: 'viz-slider' }, parent);
    h('span', { class: 'viz-label' }, w, label);
    const inp = h('input', { type: 'range', min, max, step, value: val }, w);
    const out = h('span', { class: 'val' }, w, fmtv(+val));
    inp.addEventListener('input', () => { out.textContent = fmtv(+inp.value); on(+inp.value); });
    return { inp, set(v) { inp.value = v; out.textContent = fmtv(+v); } };
  }
  function arrowDef(svg, id, color) {
    const defs = s('defs', {}, svg);
    const m = s('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, defs);
    s('path', { d: 'M0,0 L10,5 L0,10 z', fill: color }, m);
  }
  function fmtBytes(b) {
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
    return (b >= 100 ? b.toFixed(0) : b >= 10 ? b.toFixed(1) : b.toFixed(2)) + ' ' + u[i];
  }
  function fmtTok(n) { return n >= 1048576 ? (n / 1048576).toFixed(n % 1048576 ? 1 : 0) + 'M' : (n / 1024).toFixed(0) + 'K'; }
  function mix(c1, c2, t) {
    const p = x => [parseInt(x.slice(1, 3), 16), parseInt(x.slice(3, 5), 16), parseInt(x.slice(5, 7), 16)];
    const a = p(c1), b = p(c2);
    return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')';
  }

  /* ================================================================
     HERO: component map of Qwen3.8-Flash-Next
     ================================================================ */
  const HERO_INFO = {
    tok: '<b>입력 토큰.</b> 토큰 ID가 정해지는 순간 두 가지 조회가 시작된다. 하나는 보통의 Vocabulary Embedding이고, 다른 하나는 직전 몇 개 토큰으로 이루어진 n-gram을 해시해 찾는 N-gram Embedding이다. 두 번째 조회는 주소가 토큰 ID만으로 결정되므로 연산 전에 미리 가져올(prefetch) 수 있다.',
    vocab: '<b>Vocabulary Embedding.</b> 기본 토크나이저 어휘(약 250K)의 Embedding. GR에서는 넓어진 네 개의 Residual Branch가 모두 이 토큰 Embedding으로 초기화된다(보고서 Eq. 35의 \\(R^{(0)}_c\\)).',
    ngram: '<b>N-gram Embedding (Layer 2 하나).</b> 짧은 n-gram을 Multi-Head Hashing으로 테이블 주소로 바꿔 벡터를 꺼내고, Contextual Gating으로 Residual Stream에 더한다. 테이블 파라미터는 51B로 가속기(GPU) 밖 Host 메모리에 둔다. Layer 2에 두면 첫 층을 계산하는 동안 Prefetch를 겹칠 수 있다. 토큰당 추가 FLOPs는 거의 없다.',
    gdn: '<b>Gated DeltaNet (GDN) 층.</b> 네 층 중 세 층의 Token Mixer. 과거 전체를 Head마다 고정 크기 행렬 상태 \\(S_t\\)에 압축한다. Decay Gate \\(\\alpha_t\\)가 오래된 기억을 지우고, Delta Rule(\\(\\beta_t\\))이 같은 Key의 기존 값을 고쳐 쓴다. 길이에 선형인 계산, 길이와 무관한 상태 크기. 출력에는 Sigmoid Output Gate와 Zero-Centered RMSNorm.',
    qsa: '<b>Qwen Sparse Attention (QSA) 층.</b> 네 층마다 한 번 오는 전역 Attention. Pre-Training에서는 RoPE를 쓰는 Full Attention이었고, Continued Pre-Training(256K) 단계에서 QSA로 바뀐다. 4-Head MQA Indexer가 Key를 \\(r=4\\) 토큰씩 평균 풀링한 Micro-Block 점수를 매겨 쿼리마다 \\(K=2048\\)개 토큰(512블록 + 마지막 미완성 블록)만 고른다. 1M 길이에서 커널 수준 Prefill 7.6배, Decode 4.9배.',
    gr: '<b>Gated Residual (GR).</b> Residual Stream을 \\(n_r=4\\)개 Branch로 넓힌다. 각 Sublayer는 Branch마다 RMSNorm을 한 뒤 채널별(elementwise) Sigmoid Gate를 곱해 평균한 것을 입력으로 읽고(GR Read), 출력은 Branch마다 스칼라 하나 \\(s_i\\in(0,2)\\)를 곱해 모든 Branch에 더한다(GR Write). Branch끼리 섞는 \\(H_{\\text{res}}\\)는 없다. Attention 쪽과 MoE 쪽에 각각 별도의 GR 모듈이 있다.',
    moe: '<b>MoE.</b> 모든 층의 FFN 자리는 Sparse Mixture-of-Experts다. 모델 전체 125B 파라미터 중 토큰당 6B만 활성화된다(N-gram 테이블 51B는 별도). Router는 Muon이 아니라 AdamW로 학습한다.',
    head: '<b>Prediction Head.</b> 마지막에는 네 Branch를 GR Read로 읽어 LM Head로 보낸다. 보고서는 이 마지막 Residual Read와 최종 정규화를 하나의 Gated Read로 합친 것이 Gradient Norm을 더 낮췄다고 본다.',
    mtp: '<b>MTP 모듈.</b> Multi-Token Prediction으로 Speculative Decoding의 초안을 만든다. MTP 안의 Attention도 QSA로 바꿨고, GLM-5를 따라 Top-k 인덱스를 초안 단계 사이에 재사용한다. 4-step Speculative Decoding의 평균 수락 길이는 Full Attention 4.06, QSA 4.07로 차이가 없었다.'
  };

  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const W = 1000, H = 300;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    arrowDef(svg, 'h-arr', '#888');
    const note = h('div', { class: 'viz-note hero-note' }, root,
      '각 부품을 클릭하거나 마우스를 올리면 설명이 나온다. 가로로 지나가는 네 줄이 Gated Residual로 넓힌 Residual Stream이다.');
    let sel = null;
    const comps = [];
    function comp(id, g) { g.classList.add('comp'); g.dataset.id = id; comps.push(g); return g; }
    function box(parent, x, y, w, hh, fill, stroke, label, sub, dash) {
      s('rect', { x, y, width: w, height: hh, rx: 5, fill, stroke, 'stroke-width': 1.3, 'stroke-dasharray': dash || '' }, parent);
      s('text', { x: x + w / 2, y: y + hh / 2 + (sub ? -2 : 5), 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600, fill: '#333' }, parent, label);
      if (sub) s('text', { x: x + w / 2, y: y + hh / 2 + 13, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#666' }, parent, sub);
    }
    const ys = [126, 138, 150, 162];
    const X0 = 205, X1 = 872;

    // branches (GR)
    const gBr = comp('gr', s('g', {}, svg));
    s('rect', { x: X0 - 6, y: ys[0] - 9, width: X1 - X0 + 12, height: ys[3] - ys[0] + 18, fill: 'transparent' }, gBr);
    ys.forEach((y, i) => s('line', { x1: X0, y1: y, x2: X1, y2: y, stroke: BR[i], 'stroke-width': 2.6, 'stroke-opacity': 0.85 }, gBr));

    // input + embeddings
    const gTok = comp('tok', s('g', {}, svg));
    box(gTok, 10, 124, 66, 42, C.el, C.e, 'Input', 'Tokens');
    const gV = comp('vocab', s('g', {}, svg));
    box(gV, 100, 86, 86, 42, C.el, C.e, 'Vocabulary', 'Embedding');
    const gN = comp('ngram', s('g', {}, svg));
    box(gN, 100, 176, 86, 52, C.al, C.a, 'N-gram Emb', 'Host 메모리 · 51B', '4 3');
    s('path', { d: 'M76,140 L98,108', stroke: '#888', fill: 'none', 'marker-end': 'url(#h-arr)' }, svg);
    s('path', { d: 'M76,150 L98,196', stroke: '#888', fill: 'none', 'marker-end': 'url(#h-arr)' }, svg);
    s('path', { d: `M186,107 C196,107 196,${ys[0]} ${X0 - 2},${ys[0]}`, stroke: '#888', fill: 'none' }, svg);
    ys.forEach(y => s('path', { d: `M194,${ys[0]} L194,${y} L${X0},${y}`, stroke: '#aaa', fill: 'none' }, svg));

    // layers: GDN GDN GDN QSA x2
    const types = ['GDN', 'GDN', 'GDN', 'QSA', 'GDN', 'GDN', 'GDN', 'QSA'];
    const step = 78, cw = 56;
    types.forEach((t, i) => {
      const x = 232 + i * step;
      const isQ = t === 'QSA';
      const gm = comp(isQ ? 'qsa' : 'gdn', s('g', {}, svg));
      box(gm, x, 36, cw, 46, isQ ? C.al : C.ql, isQ ? C.a : C.q, isQ ? 'QSA' : 'GDN', 'L' + (i + 1));
      const ge = comp('moe', s('g', {}, svg));
      box(ge, x, 206, cw, 38, C.ml, C.m, 'MoE');
      // read (orange squares) and write (blue squares)
      const gr = comp('gr', s('g', {}, svg));
      s('line', { x1: x + 16, y1: ys[0] - 2, x2: x + 16, y2: 84, stroke: '#e39b3a', 'stroke-width': 1.6, 'marker-end': 'url(#h-arr)' }, gr);
      s('rect', { x: x + 11, y: 96, width: 10, height: 10, fill: '#fde2c4', stroke: '#e39b3a' }, gr);
      s('line', { x1: x + 40, y1: 84, x2: x + 40, y2: ys[0] - 3, stroke: '#4a7fe0', 'stroke-width': 1.6, 'marker-end': 'url(#h-arr)' }, gr);
      s('rect', { x: x + 35, y: 98, width: 10, height: 10, fill: C.ql, stroke: C.q }, gr);
      s('line', { x1: x + 16, y1: ys[3] + 2, x2: x + 16, y2: 204, stroke: '#e39b3a', 'stroke-width': 1.6, 'marker-end': 'url(#h-arr)' }, gr);
      s('rect', { x: x + 11, y: 178, width: 10, height: 10, fill: '#fde2c4', stroke: '#e39b3a' }, gr);
      s('line', { x1: x + 40, y1: 204, x2: x + 40, y2: ys[3] + 3, stroke: '#4a7fe0', 'stroke-width': 1.6, 'marker-end': 'url(#h-arr)' }, gr);
      s('rect', { x: x + 35, y: 180, width: 10, height: 10, fill: C.ql, stroke: C.q }, gr);
      ys.forEach((y, b) => { s('circle', { cx: x + 16, cy: y, r: 2.2, fill: BR[b] }, gr); s('circle', { cx: x + 40, cy: y, r: 2.2, fill: BR[b] }, gr); });
    });
    // n-gram injection at layer 2
    const xL2 = 232 + step + 28;
    s('path', { d: `M186,214 C${xL2 - 60},214 ${xL2 - 30},190 ${xL2 - 30},${ys[3] + 4}`, stroke: C.a, 'stroke-width': 1.8, fill: 'none', 'stroke-dasharray': '5 3', 'marker-end': 'url(#h-arr)' }, svg);
    s('text', { x: 100, y: 252, 'font-size': 11.5, fill: C.a }, svg, 'Layer 2에서 Gating 후 주입');
    s('text', { x: 232 + 8 * step - 4, y: 150, 'font-size': 18, fill: '#999' }, svg, '…');
    // block brackets
    [0, 4].forEach(b => {
      const x = 232 + b * step - 6, w = 4 * step - 10;
      s('path', { d: `M${x},20 L${x},14 L${x + w},14 L${x + w},20`, fill: 'none', stroke: '#bbb' }, svg);
      s('text', { x: x + w / 2, y: 10, 'text-anchor': 'middle', 'font-size': 12, fill: '#777' }, svg, 'GDN 3 : QSA 1 블록');
    });
    // legend
    let lx = 210;
    ys.forEach((y, b) => s('line', { x1: lx + b * 0, y1: 284 + b * 3 - 4, x2: lx + 22, y2: 284 + b * 3 - 4, stroke: BR[b], 'stroke-width': 2 }, svg));
    s('text', { x: lx + 28, y: 289, 'font-size': 12, fill: '#555' }, svg, 'Expanded Residual (n_r = 4)');
    lx = 420;
    s('rect', { x: lx, y: 279, width: 10, height: 10, fill: '#fde2c4', stroke: '#e39b3a' }, svg);
    s('text', { x: lx + 16, y: 289, 'font-size': 12, fill: '#555' }, svg, 'GR Read: Branch별 RMSNorm → 채널별 Gate → 평균');
    lx = 730;
    s('rect', { x: lx, y: 279, width: 10, height: 10, fill: C.ql, stroke: C.q }, svg);
    s('text', { x: lx + 16, y: 289, 'font-size': 12, fill: '#555' }, svg, 'GR Write: Branch마다 스칼라 s_i');
    // head + mtp
    s('path', { d: `M${X1},${ys[1]} C${X1 + 14},${ys[1]} ${X1 + 14},108 ${X1 + 24},108`, stroke: '#888', fill: 'none', 'marker-end': 'url(#h-arr)' }, svg);
    s('path', { d: `M${X1},${ys[2]} C${X1 + 14},${ys[2]} ${X1 + 14},196 ${X1 + 24},196`, stroke: '#888', fill: 'none', 'marker-end': 'url(#h-arr)' }, svg);
    const gH = comp('head', s('g', {}, svg));
    box(gH, 898, 86, 92, 42, '#f3ecd9', '#b09a5a', 'Prediction', 'Head');
    const gM = comp('mtp', s('g', {}, svg));
    box(gM, 898, 176, 92, 42, '#f3ecd9', '#b09a5a', 'MTP', 'QSA 인덱스 재사용');

    function render(id) {
      comps.forEach(g => g.classList.toggle('sel', g.dataset.id === id));
      note.innerHTML = id ? HERO_INFO[id] : note.innerHTML;
      if (window.renderMathInElement) renderMathInElement(note, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
    }
    comps.forEach(g => {
      g.addEventListener('mouseenter', () => render(g.dataset.id));
      g.addEventListener('click', () => { sel = g.dataset.id; render(sel); });
      g.addEventListener('mouseleave', () => { if (sel) render(sel); });
    });
  }

  /* ================================================================
     HYBRID: GDN : full-attention ratio → cache & decode traffic
     ================================================================ */
  function hybrid() {
    const root = document.getElementById('hybrid-viz');
    if (!root) return;
    const L = 48;                       // illustrative layer count
    const KV_TOK = 2 * 2 * 256 * 2;     // K,V × 2 KV heads × 256 dim × BF16 = 2048 B per token per full layer (illustrative)
    const GDN_STATE = 32 * 128 * 128 * 4; // 32 heads × (128×128) state × FP32 = 2 MiB per GDN layer (illustrative)
    const R = 4, KSEL = 2048, IDX_DIM = 128; // QSA: r = 4, K = 2048, 128-dim shared indexer key (from the report)
    const IDX_BYTES = IDX_DIM * 2;      // BF16 indexer key per compressed block (precision illustrative)

    const ratios = [
      { lab: 'Full Attention만', r: 0 }, { lab: '1 : 1', r: 1 }, { lab: '3 : 1 (Qwen3.8-Next)', r: 3 },
      { lab: '7 : 1 (MiniMax-01 방식)', r: 7 }, { lab: 'Linear만', r: Infinity }
    ];
    let cur = 2, lg = 18, qsa = true;
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'Linear : Full');
    const btns = ratios.map((o, i) => {
      const b = h('button', { class: 'viz-btn' }, ctr, o.lab);
      b.addEventListener('click', () => { cur = i; draw(); });
      return b;
    });
    const ctr2 = h('div', { class: 'viz-controls' }, root);
    slider(ctr2, '문맥 길이', 12, 20, 0.5, lg, v => fmtTok(Math.round(Math.pow(2, v))), v => { lg = v; draw(); });
    const cl = h('label', { class: 'viz-check' }, ctr2);
    const cb = h('input', { type: 'checkbox' }, cl); cb.checked = qsa;
    h('span', {}, cl, 'Full Attention 층을 QSA로 (K = 2048, r = 4)');
    cb.addEventListener('change', () => { qsa = cb.checked; draw(); });

    const wrap = h('div', { class: 'hyb-wrap' }, root);
    const left = h('div', {}, wrap), right = h('div', {}, wrap);
    h('div', { class: 'viz-label' }, left, `${L}개 층의 배치`);
    const stack = h('div', { class: 'hyb-stack' }, left);
    const legend = h('div', { class: 'hyb-legend' }, left,
      `<span><i style="background:${C.ql};border:1px solid ${C.q}"></i>GDN (고정 크기 상태)</span>` +
      `<span><i style="background:${C.al};border:1px solid ${C.a}"></i>Full Attention / QSA (토큰마다 KV)</span>`);
    const note = h('div', { class: 'viz-note' }, left);
    const g1 = h('div', { class: 'metric-group' }, right);
    h('h5', {}, g1, '요청 하나가 차지하는 캐시·상태 메모리');
    const g2 = h('div', { class: 'metric-group' }, right);
    h('h5', {}, g2, '토큰 하나를 Decode할 때 읽는 바이트');
    const leg2 = h('div', { class: 'hyb-legend' }, right,
      `<span><i style="background:${C.a}"></i>KV Cache</span><span><i style="background:#c3b2ee"></i>QSA Indexer Key</span><span><i style="background:${C.q}"></i>GDN 상태</span>`);

    function costs(r, n, useQ) {
      let nf = 0, ng = 0;
      for (let i = 1; i <= L; i++) {
        const full = r === Infinity ? false : (i % (r + 1) === 0);
        if (full) nf++; else ng++;
      }
      const nb = Math.ceil(n / R);
      const memKV = nf * n * KV_TOK, memIdx = useQ ? nf * nb * IDX_BYTES : 0, memG = ng * GDN_STATE;
      const rdKV = nf * (useQ ? Math.min(n, KSEL) : n) * KV_TOK, rdIdx = useQ ? nf * nb * IDX_BYTES : 0, rdG = ng * GDN_STATE;
      return { nf, ng, mem: [memKV, memIdx, memG], rd: [rdKV, rdIdx, rdG] };
    }
    function rowsFor(group, label, parts, base) {
      const row = h('div', { class: 'metric-row' }, group);
      h('div', { class: 'lbl' }, row, label);
      const bg = h('div', { class: 'bar-bg' }, row);
      const tot = parts.reduce((a, b) => a + b, 0);
      const cols = [C.a, '#c3b2ee', C.q];
      parts.forEach((p, i) => { if (p > 0) h('div', { style: `width:${Math.max(0.4, 100 * p / base)}%;background:${cols[i]}` }, bg); });
      h('div', { class: 'num' }, row, fmtBytes(tot));
      return tot;
    }
    function draw() {
      btns.forEach((b, i) => b.classList.toggle('active', i === cur));
      const n = Math.round(Math.pow(2, lg));
      const r = ratios[cur].r;
      const c = costs(r, n, qsa);
      stack.innerHTML = '';
      for (let i = 1; i <= L; i++) {
        const full = r === Infinity ? false : (i % (r + 1) === 0);
        h('i', { style: `background:${full ? C.al : C.ql};border-color:${full ? C.a : C.q}`, title: 'Layer ' + i + (full ? (qsa ? ' · QSA' : ' · Full Attention') : ' · GDN') }, stack);
      }
      const base = costs(0, n, false);
      const baseMem = base.mem.reduce((a, b) => a + b, 0), baseRd = base.rd.reduce((a, b) => a + b, 0);
      g1.querySelectorAll('.metric-row').forEach(e => e.remove());
      g2.querySelectorAll('.metric-row').forEach(e => e.remove());
      rowsFor(g1, 'Full Attention만 (기준)', base.mem, Math.max(baseMem, 1));
      const tm = rowsFor(g1, '현재 설정', c.mem, Math.max(baseMem, 1));
      rowsFor(g2, 'Full Attention만 (기준)', base.rd, Math.max(baseRd, 1));
      const tr = rowsFor(g2, '현재 설정', c.rd, Math.max(baseRd, 1));
      const pctM = 100 * tm / baseMem, pctR = 100 * tr / baseRd;
      note.innerHTML = `<b>${fmtTok(n)} 토큰</b>, Full/QSA 층 ${c.nf}개 + GDN 층 ${c.ng}개. ` +
        `캐시·상태 메모리는 기준의 <b>${pctM.toFixed(pctM < 10 ? 1 : 0)}%</b>, Decode 읽기량은 <b>${pctR.toFixed(pctR < 10 ? 1 : 0)}%</b>. ` +
        (c.nf > 0 && qsa ? `QSA는 KV를 <em>저장</em>은 다 하지만(메모리 막대), Decode 때는 고른 ${KSEL.toLocaleString()}개 토큰의 KV와 압축된 Indexer Key만 <em>읽는다</em>.` :
          c.nf === 0 ? '모든 층이 GDN이면 길이와 무관하게 상수다. 대신 유한한 상태로는 정확한 토큰 단위 검색을 재현하기 어렵다.' :
          'Full Attention 층은 Decode할 때마다 지금까지의 모든 KV를 읽는다.');
    }
    draw();
  }

  /* ================================================================
     DELTA: linear attention vs decay vs delta vs gated delta on a toy memory
     ================================================================ */
  function delta() {
    const root = document.getElementById('delta-viz');
    if (!root) return;
    const r2 = 1 / Math.SQRT2;
    const KEYS = { A: [1, 0, 0], B: [0, 1, 0], C: [0, 0, 1], D: [r2, r2, 0] };
    const SEQ = [
      { k: 'A', v: [1, 0, 0.5] }, { k: 'B', v: [0, 1, 0] }, { k: 'C', v: [0.5, 0, 1] },
      { k: 'A', v: [0, 0.8, 0.8] }, { k: 'D', v: [1, 1, 0] }, { k: 'B', v: [0.6, 0, 0.6] }
    ];
    const METHODS = [
      { id: 'la', name: 'Linear Attention', tex: 'S_t = S_{t-1} + k_t v_t^{\\top}' },
      { id: 'decay', name: 'Decay만 (Mamba2·Lightning 계열)', tex: 'S_t = \\alpha\\, S_{t-1} + k_t v_t^{\\top}' },
      { id: 'delta', name: 'Delta Rule (DeltaNet)', tex: 'S_t = (I-\\beta k_t k_t^{\\top})\\,S_{t-1} + \\beta\\, k_t v_t^{\\top}' },
      { id: 'gdn', name: 'Gated Delta Rule (GDN)', tex: 'S_t = \\alpha\\,(I-\\beta k_t k_t^{\\top})\\,S_{t-1} + \\beta\\, k_t v_t^{\\top}' }
    ];
    let alpha = 0.9, beta = 1.0, t = SEQ.length, msel = 3;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const sT = slider(ctr, '쓰기 단계', 0, SEQ.length, 1, t, v => v + '/' + SEQ.length, v => { t = v; draw(); });
    slider(ctr, 'Decay α', 0.5, 1, 0.01, alpha, v => v.toFixed(2), v => { alpha = v; draw(); });
    slider(ctr, 'Write β', 0, 1, 0.01, beta, v => v.toFixed(2), v => { beta = v; draw(); });
    const seq = h('div', { class: 'seq' }, root);
    const formula = h('div', { class: 'formula-line' }, root);
    const wrap = h('div', { class: 'delta-wrap' }, root);
    const left = h('div', {}, wrap), right = h('div', {}, wrap);
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, root);

    function run(mid, steps) {
      let S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; // S[i][j]: key dim i × value dim j
      for (let s0 = 0; s0 < steps; s0++) {
        const k = KEYS[SEQ[s0].k], v = SEQ[s0].v;
        const a = (mid === 'decay' || mid === 'gdn') ? alpha : 1;
        const b = (mid === 'delta' || mid === 'gdn') ? beta : 1;
        const useDelta = (mid === 'delta' || mid === 'gdn');
        // S~ = a S
        S = S.map(r => r.map(x => a * x));
        // e = v - S~^T k  (or e = v for additive rules)
        const pred = [0, 1, 2].map(j => useDelta ? k[0] * S[0][j] + k[1] * S[1][j] + k[2] * S[2][j] : 0);
        const e = v.map((x, j) => x - pred[j]);
        S = S.map((r, i) => r.map((x, j) => x + b * k[i] * e[j]));
      }
      return S;
    }
    function retrieve(S, k) { return [0, 1, 2].map(j => k[0] * S[0][j] + k[1] * S[1][j] + k[2] * S[2][j]); }
    function latest(steps) {
      const m = {};
      for (let i = 0; i < steps; i++) m[SEQ[i].k] = SEQ[i].v;
      return m;
    }
    function relErr(r, v) {
      const d = Math.hypot(r[0] - v[0], r[1] - v[1], r[2] - v[2]), n = Math.hypot(v[0], v[1], v[2]);
      return d / n;
    }
    function errColor(e) { return mix('#d5eedd', '#fadcda', Math.min(1, e / 0.8)); }
    const fv = v => '(' + v.map(x => x.toFixed(1)).join(', ') + ')';

    function draw() {
      seq.innerHTML = '';
      SEQ.forEach((w, i) => h('span', { class: i < t - 1 ? 'done' : i === t - 1 ? 'cur' : '' }, seq,
        `${i + 1}. k<sub>${w.k}</sub> → v=${fv(w.v)}`));
      const M = METHODS[msel];
      formula.innerHTML = '\\(' + M.tex + '\\)';
      if (window.renderMathInElement) renderMathInElement(formula, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
      // state heatmap for selected method
      const S = run(M.id, t);
      left.innerHTML = '';
      h('div', { class: 'viz-label', style: 'text-align:center;margin-bottom:4px' }, left, `상태 행렬 S (${M.name})`);
      const tb = h('table', { class: 'smat' }, left);
      const hr = h('tr', {}, tb); h('th', {}, hr, '');
      ['v₁', 'v₂', 'v₃'].forEach(x => h('th', {}, hr, x));
      ['k₁', 'k₂', 'k₃'].forEach((x, i) => {
        const tr = h('tr', {}, tb); h('th', {}, tr, x);
        S[i].forEach(val => {
          const a = Math.min(1, Math.abs(val) / 1.5);
          h('td', { style: `background:${val >= 0 ? mix('#ffffff', '#4a7fe0', a) : mix('#ffffff', '#e0605a', a)};color:${a > 0.6 ? '#fff' : '#333'}` }, tr, val.toFixed(2));
        });
      });
      const keysTxt = h('div', { style: 'font-size:11.5px;color:rgba(0,0,0,.55);margin-top:8px;line-height:1.6;text-align:center' }, left,
        'Key: A=(1,0,0), B=(0,1,0), C=(0,0,1), D=(0.71,0.71,0)<br>D는 A·B와 겹친다. 3차원에 Key 4개는 서로 직교할 수 없다.');
      // error table
      right.innerHTML = '';
      h('div', { class: 'viz-label', style: 'margin-bottom:4px' }, right, '각 Key로 읽었을 때의 상대 오차 ‖Sᵀk − v_최신‖ / ‖v_최신‖ (행을 클릭하면 왼쪽 상태가 바뀜)');
      const et = h('table', { class: 'err-table' }, right);
      const eh = h('tr', {}, et); h('th', {}, eh, '방법');
      const lat = latest(t);
      ['A', 'B', 'C', 'D'].forEach(k => h('th', {}, eh, 'k' + k));
      h('th', {}, eh, '평균');
      METHODS.forEach((m, mi) => {
        const Sm = run(m.id, t);
        const tr = h('tr', { class: mi === msel ? 'sel' : '' }, et);
        h('td', { class: 'm' }, tr, m.name);
        let sum = 0, cnt = 0;
        ['A', 'B', 'C', 'D'].forEach(k => {
          if (!lat[k]) { h('td', { class: 'cell', style: 'color:#bbb' }, tr, '—'); return; }
          const e = relErr(retrieve(Sm, KEYS[k]), lat[k]); sum += e; cnt++;
          h('td', { class: 'cell', style: `background:${errColor(e)}` }, tr, e.toFixed(2));
        });
        h('td', { class: 'cell', style: 'font-weight:700' }, tr, cnt ? (sum / cnt).toFixed(2) : '—');
        tr.addEventListener('click', () => { msel = mi; draw(); });
      });
      const notes = {
        la: '더하기만 하므로 같은 Key A에 두 번 쓰면 옛 값과 새 값이 <b>합쳐져서</b> 읽힌다. 겹치는 Key D도 A·B의 기억을 오염시킨다.',
        decay: 'α가 모든 기억을 똑같이 줄인다. 오래된 값은 희미해지지만, A의 옛 값과 새 값이 섞이는 문제는 남는다. α를 1에서 낮출수록 최근 것만 남는다.',
        delta: '쓰기 전에 Sᵀk로 “지금 이 Key에 저장된 값”을 예측하고, 그 오차만 쓴다. β=1이면 직교 Key(A, B, C)의 값은 정확히 교체된다. 다만 오래된 기억을 한꺼번에 지우는 수단은 없다.',
        gdn: 'Delta Rule의 정밀한 교체에 α의 전역 망각을 더했다. α=1이면 Delta Rule과 같고, α→0이면 매 단계 기억을 비운다. 보고서는 두 Gate가 서로 보완적이라고 설명한다.'
      };
      note.innerHTML = notes[M.id] + (t === 0 ? ' (아직 아무것도 쓰지 않았다.)' : '');
    }
    draw();
  }

  /* ================================================================
     GATED RESIDUAL: exact read decomposition (report Eq. 35–37) on toy vectors
     ================================================================ */
  function gatedResidual() {
    const root = document.getElementById('gr-viz');
    if (!root) return;
    const D = 8, NR = 4;
    const WR = ['L0.GDN', 'L0.MoE', 'L1.GDN', 'L1.MoE', 'L2.GDN', 'L2.MoE', 'L3.QSA', 'L3.MoE'];
    const NU = WR.length;
    // deterministic pseudo-random vectors
    let seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function gauss() { let u = 0, v = 0; while (u === 0) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
    const E = Array.from({ length: D }, gauss);
    const Y = WR.map(() => Array.from({ length: D }, gauss));
    const PRESETS = {
      fig7: {
        lab: 'Fig. 7 같은 패턴 (장거리 Branch 1개)', g: [0.9, 0.35, 0.35, 0.45],
        s: (c, u) => c === 0 ? (u === 0 ? 1.7 : u === 1 ? 1.0 : 0.04) : (((u + c) % 3 === 0) ? 1.3 : 0.12)
      },
      rr: { lab: 'Round-robin 쓰기 (정적 AltUp형)', g: [1, 1, 1, 1], s: (c, u) => (u % NR === c ? 1 : 0) },
      single: { lab: '모든 s = 1 (단일 Stream과 동치)', g: [1, 1, 1, 1], s: () => 1 }
    };
    let preset = 'fig7', g = PRESETS.fig7.g.slice();
    const ctr = h('div', { class: 'viz-controls' }, root);
    const pbtn = {};
    Object.keys(PRESETS).forEach(k => {
      pbtn[k] = h('button', { class: 'viz-btn' }, ctr, PRESETS[k].lab);
      pbtn[k].addEventListener('click', () => { preset = k; g = PRESETS[k].g.slice(); gs.forEach((sl, i) => sl.set(g[i])); draw(); });
    });
    const wrap = h('div', { class: 'gr-wrap' }, root);
    const left = h('div', {}, wrap), right = h('div', {}, wrap);
    h('div', { class: 'viz-label' }, left, '쓰기 세기 s_c(u) (선 굵기)와 읽는 층 L4.GDN의 Gate');
    const W = 470, H = 200;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, left);
    const gatesBox = h('div', { class: 'gr-gates' }, left);
    const gs = [0, 1, 2, 3].map(c => slider(gatesBox, 'Gate b' + c, 0, 1, 0.01, g[c], v => v.toFixed(2), v => { g[c] = v; draw(); }));
    gs.forEach((sl, c) => { sl.inp.style.accentColor = BR[c]; });
    h('div', { class: 'viz-label', style: 'margin-bottom:6px' }, right, 'L4.GDN 입력에서 각 Writer가 차지하는 몫 π (회색: 단일 Stream, 보라: GR)');
    const bars = h('div', {}, right);
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, right);

    const norm = v => Math.hypot(...v);
    const rms = v => Math.sqrt(v.reduce((a, x) => a + x * x, 0) / v.length);
    function shares(sfun, gates) {
      // branch states R_c = E + Σ_u s_c(u) y(u)
      const Rb = [0, 1, 2, 3].map(c => {
        const r = E.slice();
        for (let u = 0; u < NU; u++) { const sc = sfun(c, u); for (let i = 0; i < D; i++) r[i] += sc * Y[u][i]; }
        return r;
      });
      const rr = Rb.map(rms);
      const a = Y.map((y, u) => {
        const out = new Array(D).fill(0);
        for (let c = 0; c < NR; c++) { const sc = sfun(c, u); for (let i = 0; i < D; i++) out[i] += gates[c] * sc * y[i] / rr[c] / NR; }
        return out;
      });
      const mags = a.map(norm), tot = mags.reduce((x, y) => x + y, 0) || 1;
      return mags.map(m => m / tot);
    }
    function drawSvg(sfun) {
      svg.innerHTML = '';
      const x0 = 70, x1 = 420, ys = [40, 80, 120, 160];
      const xs = WR.map((_, u) => x0 + 12 + u * ((x1 - x0 - 50) / (NU - 1)));
      ys.forEach((y, c) => {
        s('line', { x1: x0, y1: y, x2: x1, y2: y, stroke: BR[c], 'stroke-width': 1.2, 'stroke-opacity': 0.5 }, svg);
        s('text', { x: x0 - 10, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: BR[c], 'font-weight': 700 }, svg, 'b' + c);
      });
      WR.forEach((w, u) => {
        s('text', { x: xs[u], y: 16, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#666' }, svg, w);
        ys.forEach((y, c) => {
          const sc = sfun(c, u);
          s('line', { x1: xs[u], y1: 22, x2: xs[u], y2: y, stroke: '#ddd', 'stroke-width': 0.6 }, svg);
          if (sc > 0.001) s('circle', { cx: xs[u], cy: y, r: 1.5 + 4.2 * Math.min(sc, 2) / 2, fill: BR[c], 'fill-opacity': 0.25 + 0.6 * Math.min(sc, 2) / 2 }, svg);
        });
      });
      // reader
      const xr = x1 + 22;
      s('rect', { x: xr - 18, y: 182, width: 54, height: 16, rx: 3, fill: C.ql, stroke: C.q }, svg);
      s('text', { x: xr + 9, y: 194, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#333' }, svg, 'L4.GDN');
      ys.forEach((y, c) => {
        s('path', { d: `M${x1},${y} C${x1 + 14},${y} ${xr},${y + 10} ${xr},182`, stroke: BR[c], 'stroke-width': 0.6 + 4 * g[c], fill: 'none', 'stroke-opacity': 0.25 + 0.7 * g[c] }, svg);
      });
    }
    function draw() {
      Object.keys(pbtn).forEach(k => pbtn[k].classList.toggle('active', k === preset));
      const sfun = PRESETS[preset].s;
      drawSvg(sfun);
      const ref = shares(() => 1, [1, 1, 1, 1]);
      const gr = shares(sfun, g);
      bars.innerHTML = '';
      const mx = Math.max(...ref, ...gr, 0.2);
      WR.forEach((w, u) => {
        const row = h('div', { class: 'share-row' }, bars);
        h('div', { class: 'lbl' }, row, w);
        const b = h('div', { class: 'bars' }, row);
        h('div', { class: 'b-ref', style: `width:${100 * ref[u] / mx}%` }, b);
        h('div', { class: 'b-gr', style: `width:${100 * gr[u] / mx}%` }, b);
        const d = gr[u] - ref[u];
        h('div', { class: 'd ' + (d > 0.005 ? 'pos' : d < -0.005 ? 'neg' : '') }, row, (d >= 0 ? '+' : '') + d.toFixed(2));
      });
      const sumGr = gr.reduce((a, b) => a + b, 0);
      const far = gr[0] + gr[1], farRef = ref[0] + ref[1];
      note.innerHTML = `오른쪽 숫자는 \\(\\Delta = \\pi^{\\text{GR}} - \\pi^{\\text{ref}}\\)이다. 몫의 합은 정확히 ${sumGr.toFixed(3)}. ` +
        `가장 먼 Writer 둘(L0.GDN, L0.MoE)의 몫: 단일 Stream ${farRef.toFixed(2)} → GR ${far.toFixed(2)}. ` +
        (preset === 'single' ? '모든 s와 Gate가 1이면 네 Branch가 똑같아져 단일 Stream과 정확히 같은 결과가 나온다.' :
          preset === 'fig7' ? 'Branch 0은 L0가 크게 쓰고 이후에는 거의 쓰지 않는 “장거리 보관함”이다. b0의 Gate를 올리고 내리며 먼 Writer의 몫이 어떻게 바뀌는지 보자.' :
            '각 Writer가 한 Branch에만 쓰면, 읽는 쪽 Gate가 곧 “어느 깊이의 출력을 얼마나 읽을지”를 고르는 손잡이가 된다.');
      if (window.renderMathInElement) renderMathInElement(note, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
    }
    draw();
  }

  /* ================================================================
     N-GRAM: hashed n-gram lookup on a sample sentence
     ================================================================ */
  function ngram() {
    const root = document.getElementById('ngram-viz');
    if (!root) return;
    const SENTS = {
      en: { lab: 'English', toks: ['the', 'New', 'York', 'Times', 'said', 'New', 'York', 'rents', 'rose'] },
      ko: { lab: '한국어', toks: ['서울', '의', '지하철', '은', '서울', '시민', '의', '발', '이다'] },
      code: { lab: 'Code', toks: ['for', 'i', 'in', 'range', '(', 'n', ')', ':', 'print', '(', 'i', ')'] }
    };
    const DIM = 512; // illustrative embedding width per lookup
    let sk = 'en', N = 3, heads = 2, lgM = 6, selTok = 7;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const sb = {};
    Object.keys(SENTS).forEach(k => { sb[k] = h('button', { class: 'viz-btn' }, ctr, SENTS[k].lab); sb[k].addEventListener('click', () => { sk = k; selTok = Math.min(selTok, SENTS[k].toks.length - 1); draw(); }); });
    const ctr2 = h('div', { class: 'viz-controls' }, root);
    slider(ctr2, '최대 n', 2, 4, 1, N, v => v + '-gram', v => { N = v; draw(); });
    slider(ctr2, 'Hash Head', 1, 4, 1, heads, v => v + '개', v => { heads = v; draw(); });
    slider(ctr2, '테이블 행 수 M', 3, 22, 1, lgM, v => (Math.pow(2, v)).toLocaleString(), v => { lgM = v; draw(); });
    const toks = h('div', { class: 'ng-tokens' }, root);
    const stats = h('div', { class: 'ng-stats' }, root);
    const sc = h('div', { class: 'ng-scroll' }, root);
    const note = h('div', { class: 'viz-note' }, root);

    function fnv(str) {
      let x = 0x811c9dc5;
      for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; }
      // final avalanche
      x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b) >>> 0; x ^= x >>> 13;
      return x >>> 0;
    }
    function draw() {
      Object.keys(sb).forEach(k => sb[k].classList.toggle('active', k === sk));
      const T = SENTS[sk].toks, M = Math.pow(2, lgM);
      // compute lookups
      const rows = []; // per token: list of {n, gram, slots[]}
      const tableUse = {}; // key `${n}|${h}|${slot}` -> set of grams
      T.forEach((_, t) => {
        const L = [];
        for (let n = 2; n <= N; n++) {
          if (t - n + 1 < 0) { L.push(null); continue; }
          const gram = T.slice(t - n + 1, t + 1);
          const gs = gram.join('\u0001');
          const slots = [];
          for (let hh = 0; hh < heads; hh++) {
            const slot = fnv(hh + '|' + n + '|' + gs) % M;
            slots.push(slot);
            const key = n + '|' + hh + '|' + slot;
            (tableUse[key] = tableUse[key] || new Set()).add(gs);
          }
          L.push({ n, gram, gs, slots });
        }
        rows.push(L);
      });
      toks.innerHTML = '';
      T.forEach((w, i) => {
        const cls = i === selTok ? 'sel' : (i < selTok && i > selTok - N ? 'ctx' : '');
        const sp = h('span', { class: cls }, toks, w);
        sp.addEventListener('click', () => { selTok = i; draw(); });
      });
      // table
      sc.innerHTML = '';
      const tb = h('table', { class: 'ng-table' }, sc);
      const hr = h('tr', {}, tb);
      h('th', {}, hr, '위치');
      h('th', {}, hr, '토큰');
      for (let n = 2; n <= N; n++) { h('th', {}, hr, n + '-gram'); for (let hh = 0; hh < heads; hh++) h('th', { style: 'text-align:right' }, hr, `n=${n} · h${hh}`); }
      let collisions = 0, lookups = 0;
      rows.forEach((L, t) => {
        const tr = h('tr', { class: t === selTok ? 'sel' : '' }, tb);
        h('td', {}, tr, t);
        h('td', { class: 'mono' }, tr, T[t]);
        L.forEach((e, idx) => {
          const n = idx + 2;
          if (!e) { h('td', { style: 'color:#bbb' }, tr, '—'); for (let hh = 0; hh < heads; hh++) h('td', { class: 'slot', style: 'color:#ccc' }, tr, '—'); return; }
          h('td', { class: 'mono', style: 'font-size:11px;color:#555' }, tr, e.gram.join(' '));
          e.slots.forEach((slot, hh) => {
            lookups++;
            const col = tableUse[n + '|' + hh + '|' + slot].size > 1;
            if (col) collisions++;
            h('td', { class: 'slot' + (col ? ' col' : '') }, tr, '#' + slot);
          });
        });
        tr.addEventListener('click', () => { selTok = t; draw(); });
      });
      // stats
      const perTok = (N - 1) * heads;
      const bytesTok = perTok * DIM * 2;
      const params = (N - 1) * heads * M * DIM;
      stats.innerHTML = '';
      [['토큰당 조회 수', perTok + '회'], ['토큰당 Host→GPU 전송', fmtBytes(bytesTok)], ['테이블 파라미터', (params >= 1e9 ? (params / 1e9).toFixed(2) + 'B' : params >= 1e6 ? (params / 1e6).toFixed(1) + 'M' : params.toLocaleString())],
        ['이 문장의 충돌 조회', collisions + ' / ' + lookups]].forEach(([k, v]) => {
        const d = h('div', { class: 'ng-stat' }, stats); h('div', { class: 'k' }, d, k); h('div', { class: 'v' }, d, v);
      });
      const e = rows[selTok].filter(Boolean);
      note.innerHTML = `<b>${T[selTok]}</b> 위치에서 꺼내는 행: ` + (e.length ? e.map(x => `“${x.gram.join(' ')}” → ` + x.slots.map((s0, hh) => `h${hh}:#${s0}`).join(', ')).join(' · ') : '(앞 토큰이 없어 n-gram이 없다)') +
        `. 주소는 토큰 ID만으로 결정되므로, 모델이 첫 층을 계산하는 동안 이 행들을 Host 메모리에서 미리 가져올 수 있다. 빨간 칸은 <em>서로 다른</em> n-gram이 같은 행을 쓰는 해시 충돌이다(같은 n-gram이 반복되면 같은 행을 쓰는 것이 정상). Head를 늘리면 한 Head에서 충돌해도 다른 Head에서는 갈라질 가능성이 커진다.`;
    }
    draw();
  }

  /* ================================================================
     AXES: three-axis evaluation board (numbers transcribed from the report)
     ================================================================ */
  const T9 = { // Table 9: n-gram vocab scaling with extra parameters
    x: ['None', '20×', '50×', '100×', '200×'], loss: [1.585, 1.553, 1.541, 1.534, 1.526],
    bench: [[62.78, 33.43, 20.97, 32.52, 59.21, 53.40, 66.91, 68.10, 54.06], [64.14, 34.46, 21.83, 37.38, 65.09, 57.13, 71.75, 72.29, 55.94],
      [64.71, 35.80, 21.49, 37.32, 64.00, 57.56, 72.12, 72.48, 56.64], [64.70, 35.87, 21.93, 36.98, 63.08, 56.03, 73.75, 72.73, 56.65],
      [64.85, 35.21, 21.11, 35.34, 62.96, 56.23, 74.94, 73.24, 55.82]], zh: [6, 7]
  };
  const T8 = { // Table 8: fixed total parameter budget (MoE experts traded for n-gram slots)
    x: ['None', '5×', '10×', '30×'], loss: [1.202, 1.200, 1.197, 1.201],
    bench: [[68.25, 44.38, 25.22, 46.02, 74.79, 65.71, 70.78, 73.01, 58.32], [68.15, 44.49, 24.25, 45.64, 72.86, 65.39, 70.93, 73.44, 57.49],
      [67.71, 44.66, 25.64, 46.56, 73.65, 65.54, 70.71, 73.31, 56.22], [67.75, 42.61, 24.18, 44.62, 74.45, 65.55, 72.49, 73.28, 56.66]], zh: [6, 7]
  };
  const T5 = { x: ['Pre-norm', 'mHC static', 'mHC dynamic', 'GR'], loss: [1.617, 1.596, 1.594, 1.590], avg: [50.91, 52.49, 54.47, 54.66] };
  const AXES = [
    { id: 'gdn', lab: 'GDN Hybrid (vs Full Attention)', verdict: 'ok', split: false,
      q: '<span class="big good">평균 49.87 → 53.81</span><br>9개 벤치마크 중 8개 개선(Table 1). SWA Hybrid(창 128)는 51.15. 25B-A3B, 400B+80B 토큰.',
      c: '<span class="big good">상태 크기 고정</span><br>GDN 층은 길이에 선형인 계산, Decode 때 고정 크기 상태. FlashQLA 커널이 FLA Triton 대비 Forward 2–3배, Backward 약 2배.',
      s: '<span class="big flat">해당 실험 없음</span><br>다만 GDN의 Gate들이 Residual에 쓰는 값의 크기를 묶어 두어, 뒤의 FP8 Residual 저장을 가능하게 하는 요인으로 언급된다.',
      v: '채택. 1 : 3 비율, Full Attention 층에는 RoPE 유지.' },
    { id: 'nope', lab: 'NoPE (Full Attention 층의 RoPE 제거)', verdict: 'no', split: true,
      q: '<span class="big flat">Pre-Training에서 차이 거의 없음</span><br>RoPE와 NoPE는 사전학습 내내 구별하기 어려웠다.',
      c: '<span class="big flat">비용 차이 미미</span>',
      s: '<span class="big bad">Post-Training 후 문제</span><br>NoPE 변형은 끝없이 생성을 이어 가는 비율이 크게 높아져, 종료하지 못할 가능성이 컸다.',
      v: '기각. 늦게 드러나는 불일치의 예: 사전학습 지표로는 무해해 보였다.' },
    { id: 'qsa', lab: 'QSA (vs Full Attention, CPT)', verdict: 'ok', split: false,
      q: '<span class="big good">평균 75.9 → 76.8</span><br>8개 중 7개 동등 이상(Table 2). RULER 512K–1M 90.08 → 93.00, MRCR 1M 20.71 → 26.44(Table 3). 학습 Loss 차이는 10⁻⁴ 수준(Fig. 4).',
      c: '<span class="big good">1M에서 Prefill 7.6×, Decode 4.9×</span><br>커널 수준, Indexer 포함(Fig. 6). Indexer 계산 O(n²) → O(n²/r).',
      s: '<span class="big flat">MTP 수락 길이 4.06 → 4.07</span><br>Speculative Decoding 품질 변화 없음(Table 4).',
      v: '채택. 256K CPT에서 Dense Distillation 1,000 step + Sparse Training 8,000 step.' },
    { id: 'wide', lab: 'Residual 넓히기 (정적, n_r = 4)', verdict: 'ok', split: false, chart: 'T5',
      q: '<span class="big good">Loss 1.617 → 1.596, 평균 +1.58</span><br>Table 5, 25B-A3B · 560B 토큰.',
      c: '<span class="big flat">FLOPs 거의 0, 메모리 트래픽 증가</span><br>Branch 4개를 들고 다니는 비용. 행렬곱은 추가되지 않는다.',
      s: '<span class="big flat">별도 보고 없음</span>',
      v: '채택. 넓히기만으로도 이득이 크다.' },
    { id: 'dyn', lab: 'Read/Write를 데이터 의존으로', verdict: 'ok', split: true, chart: 'T5',
      q: '<span class="big flat">Loss −0.002</span> 그러나 <span class="big good">평균 +1.98</span><br>정적 → 동적. Loss 개선은 앞 단계의 1/10인데 벤치마크 개선은 더 크다.',
      c: '<span class="big flat">작은 투영 몇 개</span><br>Branch 상태에서 Gate를 예측하는 저랭크 투영.',
      s: '<span class="big flat">별도 보고 없음</span>',
      v: '채택. Loss만 봤다면 과소평가했을 변경으로 보고서가 직접 꼽는 사례.' },
    { id: 'gr', lab: 'Gated Residual (elementwise Read, H_res 제거)', verdict: 'ok', split: false, chart: 'T5',
      q: '<span class="big good">Loss 1.590, 평균 54.66</span><br>mHC(dynamic) 1.594 / 54.47과 비슷하다(Table 5). Full AttnRes와 같은 1.762(Table 6, 28층).',
      c: '<span class="big good">Branch 전체 읽기 1회 절약</span><br>H_res 제거로 Block마다 Residual 상태 전체를 한 번 덜 읽는다. FP8 Branch 저장, Read·Write 각각 단일 커널.',
      s: '<span class="big good">Spike 32.0 → 3.2 /10k step</span><br>Gate만 켜고 끈 AdamW 비교(3× LR). Clip 초과 256 → 20회.',
      v: '채택. 품질은 비슷하고 비용과 안정성에서 이긴다.' },
    { id: 'sparse', lab: 'Sparse Read (Gate 상위 2개 Branch만)', verdict: 'no', split: true,
      q: '<span class="big flat">Pre-Training Loss·벤치마크 거의 불변</span>',
      c: '<span class="big good">메모리 트래픽 절반</span><br>4개 대신 2개 Branch만 읽는다.',
      s: '<span class="big bad">Post-Training 후 품질 저하</span><br>층별 희소도를 바꾸는 등의 변형도 해결하지 못했다.',
      v: '기각. 보고서가 “사전학습 지표만으로는 틀린 결정을 했을” 사례로 든다.' },
    { id: 'ng8', lab: 'N-gram 크기 (총 파라미터 고정)', verdict: 'split', split: true, chart: 'T8',
      q: '<span class="big">Loss 최적 10×(1.197)</span>, 벤치마크는 MoE만 쓴 기준선보다 뚜렷이 낫지 않다(Table 8). Uncheatable PPL도 거의 그대로.',
      c: '<span class="big flat">Expert 수를 줄여 상쇄</span>',
      s: '<span class="big flat">별도 보고 없음</span>',
      v: 'Loss 최적과 정확도 최적이 갈린다. 보고서는 N-gram과 MoE Expert가 다른 역할을 한다고 결론짓고, Expert 예산은 고정한 채 N-gram을 늘리는 쪽으로 간다.' },
    { id: 'ng9', lab: 'N-gram 크기 (파라미터 추가)', verdict: 'ok', split: true, chart: 'T9',
      q: '<span class="big good">Loss 1.585 → 1.526 단조 감소</span><br>벤치마크는 기준선보다 넓게 오르지만 50× 부근부터 포화·요동. 중국어(C-Eval, CMMLU)만 꾸준히 오른다(Table 9).',
      c: '<span class="big good">토큰당 FLOPs 거의 0</span><br>테이블은 Host 메모리, 결정적 주소로 비동기 Prefetch.',
      s: '<span class="big flat">테이블은 Weight Decay 없는 Adam</span>',
      v: '채택(51B). Loss는 계속 내려가지만 그것이 곧 정확도는 아니다.' },
    { id: 'muon', lab: 'Muon (vs AdamW, Stress Test)', verdict: 'ok', split: false,
      q: '<span class="big good">같은 구조에서 Loss 더 낮음</span><br>Stress Test의 상수 학습률 곡선(Fig. 10).',
      c: '<span class="big">Newton–Schulz 8 step</span><br>행렬 모양에 따라 비용이 달라 DP 분할을 비용 기준으로 재배치(Canzona), 작은 커널은 CUDA Graph로 묶음.',
      s: '<span class="big good">2× LR: Spike 4.3 → 0.2 /10k</span><br>4× LR에서 AdamW는 183 /10k, 19,932 step 중 213번 Clip 초과. Muon 두 설정은 Clip 초과 0, Muon+GR은 Spike 0.',
      v: '채택. 단 Router, Embedding, Head, GR 저랭크 투영, Output Gate는 AdamW.' },
    { id: 'hp', lab: '새 Scaling Law (더 큰 B와 η)', verdict: 'ok', split: false,
      q: '<span class="big good">Loss −7.2×10⁻³ / −7.8×10⁻³</span><br>4T 토큰 10.8B-A0.89B에서 B 12.6M → 25.2M, 419B 토큰 156B-A7B에서 이전 레시피 대비. 평균 56.41 → 60.55(Table 10).',
      c: '<span class="big good">큰 Batch → 병렬 처리량↑</span>',
      s: '<span class="big good">최대 Grad Norm: Clip 임계의 51% → 28%</span><br>최적점 주변(η ×√2, B ×1.25)도 노이즈 수준 차이, Loss Spike 없음.',
      v: '채택. 안정성 여유가 더 공격적인 학습률과 Batch를 허락했다.' },
    { id: 'warm', lab: 'Batch-size Warmup (6.3M → 25.2M)', verdict: 'no', split: false,
      q: '<span class="big flat">Loss +2.5×10⁻⁴ / +3.5×10⁻⁴</span><br>두 변형 모두 상수 Batch보다 약간 나쁘다(실행 간 편차 이내).',
      c: '<span class="big bad">Optimizer Step +18.8%</span><br>같은 토큰 예산에 Step이 늘어 Wall-clock 증가.',
      s: '<span class="big flat">안정성 이득 없음</span><br>모든 실행에서 Spike 없음, p99.9 Grad Norm 0.088–0.190(임계 0.5).',
      v: '기각. 세 축 모두 이득이 없고 비용만 있다.' }
  ];

  function axes() {
    const root = document.getElementById('axes-viz');
    if (!root) return;
    let cur = 'dyn';
    const list = h('div', { class: 'axes-list' }, root);
    const btns = {};
    AXES.forEach(a => {
      btns[a.id] = h('button', { class: 'viz-btn' + (a.split ? ' dis' : '') }, list, a.lab);
      btns[a.id].addEventListener('click', () => { cur = a.id; draw(); });
    });
    h('div', { style: 'font-size:11.5px;color:rgba(0,0,0,.5);margin:-4px 0 10px' }, root, '빨간 테두리: 축 사이에 불일치가 있었던 후보');
    const cards = h('div', { class: 'axes-cards' }, root);
    const verdict = h('div', { class: 'axes-verdict' }, root);
    const chart = h('div', { class: 'axes-chart' }, root);

    function avg(r) { return r.reduce((a, b) => a + b, 0) / r.length; }
    function plot(kind) {
      chart.innerHTML = '';
      if (!kind) return;
      let X, loss, series, title, sub;
      if (kind === 'T5') { X = T5.x; loss = T5.loss; series = [{ lab: '평균 (보고서 값)', v: T5.avg, c: C.a }]; title = 'Table 5: Residual 설계'; }
      else {
        const T = kind === 'T9' ? T9 : T8;
        X = T.x; loss = T.loss;
        series = [
          { lab: '9개 평균', v: T.bench.map(avg), c: C.a },
          { lab: '중국어 2개 제외 평균', v: T.bench.map(r => avg(r.filter((_, i) => T.zh.indexOf(i) < 0))), c: C.q },
          { lab: '중국어 (C-Eval, CMMLU)', v: T.bench.map(r => avg(T.zh.map(i => r[i]))), c: C.m }
        ];
        title = kind === 'T9' ? 'Table 9: N-gram 어휘 확장 (파라미터 추가)' : 'Table 8: N-gram 어휘 확장 (총 파라미터 고정)';
      }
      const W = 640, H = 210, pad = { l: 46, r: 16, t: 26, b: 34 }, gap = 40;
      const pw = (W - pad.l - pad.r - gap) / 2;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, chart);
      function panel(x0, vals, lab, lowerBetter, multi) {
        const all = multi ? vals.flatMap(v => v.v) : vals;
        let lo = Math.min(...all), hi = Math.max(...all); const m = (hi - lo) * 0.15 || 0.01; lo -= m; hi += m;
        const px = i => x0 + (X.length === 1 ? pw / 2 : i * pw / (X.length - 1));
        const py = v => pad.t + (H - pad.t - pad.b) * (1 - (v - lo) / (hi - lo));
        s('text', { x: x0, y: 14, 'font-size': 11.5, 'font-weight': 600, fill: '#444' }, svg, lab);
        s('line', { x1: x0, y1: H - pad.b, x2: x0 + pw, y2: H - pad.b, stroke: '#ccc' }, svg);
        (lowerBetter ? [lo + m, hi - m] : [lo + m, 0, hi - m].filter((v, i, a) => a.indexOf(v) === i)).forEach(v => {
          s('text', { x: x0 - 6, y: py(v) + 4, 'text-anchor': 'end', 'font-size': 10, fill: '#888' }, svg, lowerBetter ? v.toFixed(3) : (v > 0 ? '+' : '') + v.toFixed(1));
          s('line', { x1: x0, y1: py(v), x2: x0 + pw, y2: py(v), stroke: '#eee' }, svg);
        });
        X.forEach((t, i) => s('text', { x: px(i), y: H - pad.b + 14, 'text-anchor': 'middle', 'font-size': 10, fill: '#666' }, svg, t));
        const ser = multi ? vals : [{ v: vals, c: '#222' }];
        ser.forEach(sr => {
          s('path', { d: sr.v.map((v, i) => (i ? 'L' : 'M') + px(i) + ',' + py(v)).join(' '), fill: 'none', stroke: sr.c, 'stroke-width': 2 }, svg);
          sr.v.forEach((v, i) => s('circle', { cx: px(i), cy: py(v), r: 3.2, fill: sr.c }, svg));
        });
      }
      series = series.map(sr => ({ lab: sr.lab, c: sr.c, v: sr.v.map(x => x - sr.v[0]) }));
      panel(pad.l, loss, 'Loss (낮을수록 좋음)', true, false);
      panel(pad.l + pw + gap, series, '벤치마크 평균의 변화, 첫 열 대비 (점)', false, true);
      const leg = h('div', { class: 'hyb-legend', style: 'justify-content:center' }, chart,
        series.map(sr => `<span><i style="background:${sr.c}"></i>${sr.lab}</span>`).join(''));
      h('div', { style: 'font-size:11.5px;color:rgba(0,0,0,.5);text-align:center' }, chart,
        title + (kind === 'T5' ? ' — Loss와 평균은 보고서 표의 값, 오른쪽은 Pre-norm 대비 차이' : ' — Loss는 표의 값, 평균은 표의 벤치마크 열을 이 글에서 단순 평균한 뒤 None 대비 차이로 그린 것'));
    }
    function draw() {
      Object.keys(btns).forEach(k => btns[k].classList.toggle('active', k === cur));
      const a = AXES.find(x => x.id === cur);
      cards.innerHTML = '';
      [['① 품질: Loss + 벤치마크', a.q, ''], ['② 비용: 학습 · Prefill · Decode', a.c, 'c2'], ['③ 최적 HP · 학습 안정성', a.s, 'c3']].forEach(([t, body, cls]) => {
        const d = h('div', { class: 'axes-card ' + cls }, cards); h('h5', {}, d, t); h('div', {}, d, body);
      });
      const badge = a.verdict === 'ok' ? '<span class="badge ok">채택</span>' : a.verdict === 'no' ? '<span class="badge no">기각</span>' : '<span class="badge split">방향 수정</span>';
      verdict.innerHTML = badge + (a.split ? '<span class="badge split">축 불일치</span>' : '') + a.v;
      plot(a.chart);
    }
    draw();
  }

  function init() { hero(); hybrid(); delta(); gatedResidual(); ngram(); axes(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
