/* Interactive figures for "DeepSeek-V4로 읽는 현대 LLM 아키텍처와 Pre-Training".
   Every figure states whether its numbers are exact (from the paper's configuration),
   estimated (computed from the configuration with stated assumptions) or illustrative. */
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
  function rng(seed) { let x = seed % 2147483647; if (x <= 0) x += 2147483646; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
  function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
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
  function btnGroup(parent, items, initial, onChange) {
    const wrap = h('span', { style: 'display:inline-flex;gap:6px;flex-wrap:wrap' }, parent);
    const btns = items.map(([key, label]) => {
      const b = h('button', { class: 'viz-btn' + (key === initial ? ' active' : '') }, wrap, label);
      b.addEventListener('click', () => {
        btns.forEach(x => x.classList.remove('active')); b.classList.add('active'); onChange(key);
      });
      return b;
    });
    return btns;
  }
  function slider(parent, label, min, max, step, val, fmtv, onInput) {
    const w = h('label', { class: 'viz-slider' }, parent);
    h('span', { class: 'viz-label' }, w, label);
    const inp = h('input', { type: 'range', min, max, step, value: val }, w);
    const out = h('span', { class: 'val' }, w, fmtv(+val));
    inp.addEventListener('input', () => { out.textContent = fmtv(+inp.value); onInput(+inp.value); });
    return inp;
  }

  /* Configurations straight from §4.2.1 of the DeepSeek-V4 paper (exact). */
  const CFG = {
    flash: { name: 'DeepSeek-V4-Flash', L: 43, d: 4096, nh: 64, c: 512, dc: 1024, g: 8, dg: 1024, nI: 64, cI: 128, topk: 512,
             m: 4, m2: 128, nwin: 128, Nr: 256, dff: 2048, k: 6, first: '앞 2개 층은 순수 Sliding Window Attention',
             tokens: '32T', batch: '75.5M', lr: '2.7×10⁻⁴ → 2.7×10⁻⁵', total: '284B', active: '13B',
             nCSA: 21, nHCA: 20, nSWA: 2 },
    pro:   { name: 'DeepSeek-V4-Pro', L: 61, d: 7168, nh: 128, c: 512, dc: 1536, g: 16, dg: 1024, nI: 64, cI: 128, topk: 1024,
             m: 4, m2: 128, nwin: 128, Nr: 384, dff: 3072, k: 6, first: '앞 2개 층은 HCA',
             tokens: '33T', batch: '94.4M', lr: '2.0×10⁻⁴ → 2.0×10⁻⁵', total: '1.6T', active: '49B',
             nCSA: 30, nHCA: 31, nSWA: 0 }
  };

  /* ================================================================
     HERO: the DeepSeek-V4 block with a 4-lane (mHC) residual stream
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    let model = 'pro', sel = 'attn';
    const ctr = h('div', { class: 'viz-controls', style: 'justify-content:flex-end;margin-bottom:4px' }, root);
    h('span', { class: 'viz-label' }, ctr, 'Model');
    btnGroup(ctr, [['flash', 'V4-Flash'], ['pro', 'V4-Pro']], model, k => { model = k; draw(); });

    const W = 1290, H = 300;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const card = h('div', { class: 'viz-note hero-card' }, root);
    const laneY = [196, 212, 228, 244];
    const laneCol = ['#e0605a', '#e98a7f', '#f0aea4', '#f6cfc9'];

    function info(key) {
      const c = CFG[model];
      const I = {
        emb: ['Embedding', `token id → x ∈ ℝ^${c.d}`, `어휘 128K. Embedding 직후 Residual Stream을 n<sub>hc</sub> = 4개의 복사본으로 넓힌다(오른쪽의 붉은 네 줄). 이후 모든 층은 이 4 × ${c.d} 상태를 읽고 쓴다.`],
        res: ['Residual Mixing B<sub>l</sub> (mHC)', 'B_l ∈ ℝ^{4×4}, doubly stochastic', '네 줄의 Residual Stream끼리 정보를 섞는 4×4 행렬. Sinkhorn-Knopp 20회 반복으로 이중 확률 행렬(행 합 = 열 합 = 1)에 사영되어, 아무리 깊이 쌓아도 신호가 증폭되지 않는다.'],
        pre: ['Pre-Block Mixing A<sub>l</sub>', 'A_l = σ(Ã_l) ∈ ℝ^{1×4}', `네 줄을 가중합해 ${c.d}차원 입력 하나를 만든다. 그래서 Attention과 MoE 내부는 Residual 폭이 넓어졌다는 사실을 모른다.`],
        attn: ['Hybrid Attention: CSA / HCA', `n_h=${c.nh}, c=${c.c}, CSA m=${c.m}, top-k=${c.topk}, HCA m′=${c.m2}, n_win=${c.nwin}`, `층마다 CSA(4토큰 → 1항목 압축 + Lightning Indexer로 top-${c.topk} 선택)와 HCA(128토큰 → 1항목 압축, 전부 Dense하게 봄)가 번갈아 놓인다. ${c.first}. 두 방식 모두 최근 ${c.nwin}개 토큰은 압축하지 않고 Sliding Window로 따로 본다.`],
        post: ['Post-Block Mixing C<sub>l</sub>', 'C_l = 2σ(C̃_l) ∈ ℝ^{4×1}', '층의 출력(d차원)을 네 줄에 각기 다른 비율로 나눠 더한다. 비율은 입력에 따라 동적으로 계산된다.'],
        moe: ['DeepSeekMoE', `1 shared + ${c.Nr} routed experts, top-${c.k}, expert d_ff=${c.dff}`, `토큰마다 ${c.Nr}개 Routed Expert 중 ${c.k}개와 Shared Expert 1개만 계산한다. 앞 3개 MoE 층은 학습된 Router 대신 token id 기반 Hash Routing을 쓴다.`],
        head: ['Prediction Head + MTP', 'MTP depth = 1', '마지막 상태에서 다음 토큰을 예측한다. 학습 중에는 MTP 모듈이 그다음 토큰까지 하나 더 예측해 학습 신호를 늘린다(손실 가중치 0.3, 학습률 감소 시작 후 0.1).'],
        block: [`Transformer Block × ${c.L}`, `${c.name}: ${c.total} total / ${c.active} active`, `d = ${c.d}. 같은 구조의 Block이 ${c.L}번 반복된다.`]
      };
      return I[key];
    }
    function showCard() {
      const [t, shape, p] = info(sel);
      card.innerHTML = `<h5>${t}</h5><div class="shape">${shape}</div><p>${p}</p>`;
    }

    function box(g, key, x, y, w, hh, fill, stroke, title, sub) {
      const grp = s('g', { class: 'comp' + (key === sel ? ' sel' : ''), 'data-k': key }, g);
      s('rect', { x, y, width: w, height: hh, rx: 6, fill, stroke, 'stroke-width': 1.3 }, grp);
      s('text', { x: x + w / 2, y: y + (sub ? hh / 2 - 3 : hh / 2 + 5), 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 600, fill: '#222' }, grp, title);
      if (sub) s('text', { x: x + w / 2, y: y + hh / 2 + 15, 'text-anchor': 'middle', 'font-size': 12, fill: 'rgba(0,0,0,0.6)' }, grp, sub);
      grp.addEventListener('mouseenter', () => { sel = key; svg.querySelectorAll('.comp').forEach(n => n.classList.toggle('sel', n.dataset.k === key)); showCard(); });
      grp.addEventListener('click', () => { sel = key; showCard(); });
      return grp;
    }
    function draw() {
      svg.innerHTML = '';
      const c = CFG[model];
      const defs = s('defs', {}, svg);
      const mk = s('marker', { id: 'harr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs);
      s('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#555' }, mk);

      // block frame
      const fr = s('g', { class: 'comp', 'data-k': 'block' }, svg);
      s('rect', { x: 140, y: 14, width: 1052, height: 272, rx: 10, fill: 'none', stroke: 'rgba(0,0,0,0.35)', 'stroke-dasharray': '6 5' }, fr);
      s('text', { x: 1180, y: 36, 'text-anchor': 'end', 'font-size': 14, 'font-weight': 600, fill: 'rgba(0,0,0,0.65)' }, fr, `Transformer Block × ${c.L}`);
      fr.addEventListener('mouseenter', () => { sel = 'block'; showCard(); });

      // lanes
      laneY.forEach((y, i) => {
        s('path', { d: `M112,${226} C126,${226} 120,${y} 140,${y} L1200,${y} C1214,${y} 1210,226 1222,226`, stroke: laneCol[i], 'stroke-width': 7, fill: 'none', 'stroke-opacity': 0.85, class: 'lane' }, svg);
      });
      s('text', { x: 150, y: 270, 'font-size': 12, fill: C.k }, svg, 'Residual Stream × 4 (n_hc = 4)');

      // embedding & head
      box(svg, 'emb', 14, 192, 98, 68, C.el, C.e, 'Embedding', '128K vocab');
      box(svg, 'head', 1222, 186, 62, 80, C.el, C.e, 'Head', '+ MTP');

      // two sub-blocks: attention (x0=168) and MoE (x0=686)
      [[168, 'attn'], [686, 'moe']].forEach(([x0, kind]) => {
        // residual mixing on lanes
        const rm = box(svg, 'res', x0, 184, 58, 72, '#fff', C.k, 'B', null);
        rm.querySelector('text').setAttribute('font-style', 'italic');
        s('text', { x: x0 + 29, y: 178, 'text-anchor': 'middle', 'font-size': 11.5, fill: C.k }, svg, 'Residual Mixing');
        // pre mixing
        const px = x0 + 82;
        laneY.forEach((y, i) => s('path', { d: `M${px + 8 + i * 20},${y} L${px + 8 + i * 20},${150}`, stroke: laneCol[i], 'stroke-width': 2.2, fill: 'none' }, svg));
        const pm = box(svg, 'pre', px, 120, 84, 30, '#fff', C.k, 'A  pre-mix', null);
        pm.querySelector('text').setAttribute('font-size', 13);
        // main component
        const mx = x0 + 192, mw = 200;
        s('path', { d: `M${px + 42},120 L${px + 42},70 L${mx - 2},70`, stroke: '#555', 'stroke-width': 1.6, fill: 'none', 'marker-end': 'url(#harr)' }, svg);
        if (kind === 'attn') box(svg, 'attn', mx, 36, mw, 70, C.ql, C.q, 'CSA / HCA', `top-k ${c.topk} · m′ ${c.m2} · win ${c.nwin}`);
        else box(svg, 'moe', mx, 36, mw, 70, C.ml, C.m, 'DeepSeekMoE', `1 + ${c.Nr} experts · top-${c.k}`);
        // post mixing
        const qx = mx + mw + 26;
        s('path', { d: `M${mx + mw},70 L${qx + 42},70 L${qx + 42},118`, stroke: '#555', 'stroke-width': 1.6, fill: 'none', 'marker-end': 'url(#harr)' }, svg);
        const qm = box(svg, 'post', qx, 120, 84, 30, '#fff', C.k, 'C  post-mix', null);
        qm.querySelector('text').setAttribute('font-size', 13);
        laneY.forEach((y, i) => {
          const ax = qx + 8 + i * 20;
          s('path', { d: `M${ax},150 L${ax},${y - 7}`, stroke: laneCol[i], 'stroke-width': 2.2, fill: 'none' }, svg);
          s('circle', { cx: ax, cy: y, r: 6, fill: '#fff', stroke: '#444', 'stroke-width': 1.2 }, svg);
          s('path', { d: `M${ax - 3.5},${y} L${ax + 3.5},${y} M${ax},${y - 3.5} L${ax},${y + 3.5}`, stroke: '#444', 'stroke-width': 1.2 }, svg);
        });
      });
      showCard();
    }
    draw();
  }

  /* ================================================================
     MoE ROUTER with auxiliary-loss-free bias balancing (illustrative)
     ================================================================ */
  function router() {
    const root = document.getElementById('router-viz');
    if (!root) return;
    const N = 16, K = 2, B = 256, gamma = 0.02, MAXSTEP = 240;
    let mode = 'bias', running = false, step = 0, timer = null, seed = 11;
    let bias, hist, load, sample, r;
    const pref = Array.from({ length: N }, (_, i) => 1.4 * Math.exp(-i / 3.2));   // popular experts at low index
    const sqrtSoftplus = x => Math.sqrt(Math.log1p(Math.exp(x)));

    const ctr = h('div', { class: 'viz-controls' }, root);
    const play = h('button', { class: 'viz-btn primary' }, ctr, '▶ 학습 진행');
    const reset = h('button', { class: 'viz-btn' }, ctr, '초기화');
    h('span', { class: 'viz-label', style: 'text-transform:none;letter-spacing:0;margin-left:10px' }, ctr, 'Routing');
    btnGroup(ctr, [['none', 'Top-k (보정 없음)'], ['bias', 'Top-k + Bias 보정 (V3/V4)'], ['hash', 'Hash Routing']], mode, k => { mode = k; init(); });

    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', {}, wrap), right = h('div', {}, wrap);
    const W = 560, H = 250;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, left);
    const stats = h('div', { class: 'router-stats' }, left);
    const W2 = 380, H2 = 150;
    h('div', { class: 'viz-label', style: 'text-transform:none;letter-spacing:0;margin-bottom:4px' }, right, '불균형 지표: 최대 부하 / 평균 부하');
    const svg2 = s('svg', { viewBox: `0 0 ${W2} ${H2}` }, right);
    h('div', { class: 'viz-label', style: 'text-transform:none;letter-spacing:0;margin:12px 0 4px' }, right, '토큰 하나의 라우팅');
    const svg3 = s('svg', { viewBox: `0 0 ${W2} 120` }, right);

    function makeToken() {
      // affinity logits: a shared popularity prior + token-specific noise (illustrative)
      const u = pref.map(p => p + 0.9 * gauss(r));
      const id = Math.floor(r() * 50000);
      return { u, s: u.map(sqrtSoftplus), id };
    }
    function route(tok) {
      if (mode === 'hash') {
        // fixed hash of the token id; an odd stride is coprime to N = 16, so the K picks are always distinct
        const hsh = Math.imul(tok.id + 1, 2654435761) >>> 0;
        const e0 = hsh % N, stride = 2 * ((hsh >>> 8) % (N / 2)) + 1;
        return Array.from({ length: K }, (_, k) => (e0 + k * stride) % N);
      }
      const sc = tok.s.map((v, i) => v + (mode === 'bias' ? bias[i] : 0));
      return sc.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, K).map(x => x[1]);
    }
    function init() {
      r = rng(seed); bias = new Array(N).fill(0); hist = []; step = 0;
      tickOnce(false); draw();
    }
    function tickOnce(update) {
      load = new Array(N).fill(0);
      for (let t = 0; t < B; t++) route(makeToken()).forEach(e => load[e]++);
      const mean = B * K / N;
      hist.push(Math.max(...load) / mean);
      if (update && mode === 'bias') for (let i = 0; i < N; i++) bias[i] += gamma * Math.sign(mean - load[i]);
      sample = makeToken();
    }
    function draw() {
      svg.innerHTML = '';
      const mean = B * K / N, x0 = 40, bw = (W - x0 - 70) / N, base = 190, sc = 150 / (mean * 3.2);
      s('text', { x: x0, y: 14, 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, `배치 ${B}토큰의 Expert별 부하 (Routed ${N}개, top-${K})`);
      for (let i = 0; i < N; i++) {
        const v = Math.min(load[i], mean * 3.2), x = x0 + i * bw;
        s('rect', { x: x + 2, y: base - v * sc, width: bw - 4, height: v * sc, fill: C.m, opacity: 0.85, rx: 1.5 }, svg);
        s('text', { x: x + bw / 2, y: base + 13, 'text-anchor': 'middle', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg, i + 1);
        if (mode === 'bias') {
          const by = base + 30, bh = Math.max(-14, Math.min(14, bias[i] * 18));
          s('rect', { x: x + bw / 2 - 3, y: bh < 0 ? by : by - bh, width: 6, height: Math.abs(bh) + 0.5, fill: bh < 0 ? C.k : C.v }, svg);
        }
      }
      s('line', { x1: x0, x2: x0 + N * bw, y1: base - mean * sc, y2: base - mean * sc, stroke: '#222', 'stroke-dasharray': '4 3' }, svg);
      s('text', { x: x0 + 2, y: base - mean * sc - 5, 'font-size': 10.5, fill: '#222' }, svg, '균형 부하');
      // shared expert
      const sx = x0 + N * bw + 22;
      s('rect', { x: sx, y: base - 150, width: 22, height: 150, fill: C.v, opacity: 0.8, rx: 1.5 }, svg);
      s('text', { x: sx + 11, y: base + 13, 'text-anchor': 'middle', 'font-size': 10, fill: C.v }, svg, 'S');
      s('text', { x: sx + 11, y: base - 156, 'text-anchor': 'middle', 'font-size': 10, fill: C.v }, svg, 'shared');
      if (mode === 'bias') s('text', { x: x0, y: base + 50, 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)' }, svg, 'bias bᵢ  (초록 = 올림, 빨강 = 내림)');
      if (mode === 'hash') s('text', { x: x0, y: base + 50, 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)' }, svg, 'Expert = hash(token id): 내용과 무관하게 고르게 퍼진다');
      // stats
      const mean2 = B * K / N;
      stats.innerHTML = `<div><b>${step}</b>학습 step</div><div><b>${(Math.max(...load) / mean2).toFixed(2)}×</b>최대/평균 부하</div><div><b>${Math.min(...load)}</b>가장 한가한 Expert의 토큰 수</div>`;
      // history
      svg2.innerHTML = '';
      const hx = v => 30 + (v / MAXSTEP) * (W2 - 40), hy = v => 130 - Math.min(v - 1, 3) / 3 * 115;
      [1, 2, 3, 4].forEach(v => {
        s('line', { x1: 30, x2: W2 - 10, y1: hy(v), y2: hy(v), stroke: 'rgba(0,0,0,0.08)' }, svg2);
        s('text', { x: 24, y: hy(v) + 4, 'text-anchor': 'end', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg2, v + '×');
      });
      s('path', { d: hist.map((v, i) => (i ? 'L' : 'M') + hx(i) + ',' + hy(v)).join(' '), fill: 'none', stroke: C.m, 'stroke-width': 2 }, svg2);
      s('text', { x: W2 - 10, y: 146, 'text-anchor': 'end', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg2, 'step →');
      // single token
      svg3.innerHTML = '';
      const chosen = route(sample), bw3 = (W2 - 40) / N;
      const mx = Math.max(...sample.s.map((v, i) => v + (mode === 'bias' ? Math.max(0, bias[i]) : 0))) * 1.1;
      for (let i = 0; i < N; i++) {
        const x = 30 + i * bw3, hs = sample.s[i] / mx * 80, on = chosen.includes(i);
        s('rect', { x: x + 2, y: 90 - hs, width: bw3 - 4, height: hs, fill: on ? C.m : '#d9d9d9', rx: 1 }, svg3);
        if (mode === 'bias' && Math.abs(bias[i]) > 1e-9) {
          const hb = bias[i] / mx * 80;
          s('rect', { x: x + 2, y: hb > 0 ? 90 - hs - hb : 90 - hs, width: bw3 - 4, height: Math.abs(hb), fill: 'none', stroke: hb > 0 ? C.v : C.k, 'stroke-width': 1.2, 'stroke-dasharray': '2 1.5' }, svg3);
        }
        s('text', { x: x + bw3 / 2, y: 104, 'text-anchor': 'middle', 'font-size': 9.5, fill: on ? C.m : 'rgba(0,0,0,0.4)', 'font-weight': on ? 700 : 400 }, svg3, i + 1);
      }
      s('text', { x: 30, y: 118, 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg3, mode === 'hash' ? '막대 = affinity sᵢ (Hash Routing에서는 무시됨)' : '막대 = affinity sᵢ = √Softplus(uᵢ), 점선 = bias 보정');
    }
    function loop() {
      if (step >= MAXSTEP) { stop(); return; }
      tickOnce(true); step++; draw();
    }
    function stop() { running = false; clearInterval(timer); play.textContent = '▶ 학습 진행'; }
    play.addEventListener('click', () => {
      if (running) { stop(); return; }
      if (step >= MAXSTEP) init();
      running = true; play.textContent = '❚❚ 일시정지'; timer = setInterval(loop, 60);
    });
    reset.addEventListener('click', () => { stop(); seed += 7; init(); });
    init();
  }

  /* ================================================================
     ATTENTION REACH: dense vs CSA vs HCA (+ sliding window)
     ================================================================ */
  function attnPattern() {
    const root = document.getElementById('attnpat-viz');
    if (!root) return;
    const n = 512, cols = 32, m = 4, m2 = 32, nwin = 16;
    let mode = 'csa', t = 433, topk = 12;
    const ctr = h('div', { class: 'viz-controls' }, root);
    btnGroup(ctr, [['dense', 'Dense (일반 Causal)'], ['csa', 'CSA'], ['hca', 'HCA']], mode, k => { mode = k; draw(); });
    slider(ctr, 'Query 위치 t', 20, n - 1, 1, t, v => v, v => { t = v; draw(); });
    const ks = slider(ctr, 'top-k', 2, 40, 1, topk, v => v, v => { topk = v; draw(); });
    const leg = h('div', { class: 'ap-legend' }, root);
    const W = 760, cell = 21, gap = 2.5;
    const svg = s('svg', { viewBox: `0 0 ${W} ${16 * (cell + gap) + 6}` }, root);
    const note = h('div', { class: 'viz-note ap-count' }, root);
    const T = tip(root);
    // illustrative index scores: smooth background + a few "relevant" regions
    const r = rng(5);
    const rel = Array.from({ length: n / m }, (_, i) => 0.25 * r() + 0.9 * Math.exp(-Math.pow((i - 22) / 3, 2)) + 0.8 * Math.exp(-Math.pow((i - 61) / 2.5, 2)) + 0.7 * Math.exp(-Math.pow((i - 85) / 2, 2)));

    function state(j) {
      if (j > t) return 'future';
      if (mode === 'dense') return 'dense';
      if (t - j < nwin) return 'swa';
      if (mode === 'csa') {
        const blk = Math.floor(j / m);
        if (blk >= Math.floor(t / m)) return 'none';
        return selected.has(blk) ? 'csa' : 'comp';
      }
      const blk = Math.floor(j / m2);
      return blk < Math.floor(t / m2) ? 'hca' : 'none';
    }
    let selected = new Set();
    const col = { future: '#f4f4f4', dense: C.al, swa: C.v, csa: C.q, comp: C.ql, hca: C.a, none: '#e4e4e4' };
    function draw() {
      ks.closest('label').style.display = mode === 'csa' ? '' : 'none';
      const avail = Math.floor(t / m);
      selected = new Set(rel.slice(0, avail).map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, topk).map(x => x[1]));
      svg.innerHTML = '';
      const blockW = mode === 'csa' ? m : mode === 'hca' ? m2 : 1;
      for (let j = 0; j < n; j++) {
        const st = state(j), x = (j % cols) * (cell + gap), y = Math.floor(j / cols) * (cell + gap);
        const alt = (st === 'csa' || st === 'comp' || st === 'hca') && Math.floor(j / blockW) % 2 ? 0.72 : 1;
        const rc = s('rect', { x, y, width: cell, height: cell, rx: 2.5, fill: j === t ? '#222' : col[st], 'fill-opacity': alt }, svg);
        rc.addEventListener('mousemove', e => {
          const lab = { future: '미래 토큰 (Causal Mask)', dense: '직접 참조', swa: 'Sliding Window: 압축 없이 직접 참조', csa: `압축 블록 #${Math.floor(j / m)} — top-k로 선택됨`, comp: `압축 블록 #${Math.floor(j / m)} — 선택되지 않음`, hca: `강하게 압축된 블록 #${Math.floor(j / m2)} — 항상 참조`, none: '아직 압축이 끝나지 않은 블록 (Window 밖이면 볼 수 없음)' }[st];
          T.show(e, `토큰 ${j}${j === t ? ' (Query)' : ''}: ${lab}`);
        });
        rc.addEventListener('mouseleave', () => T.hide());
      }
      // legend + counts
      const items = mode === 'dense' ? [['dense', '참조하는 토큰'], ['future', '미래 (Mask)']]
        : mode === 'csa' ? [['swa', `Sliding Window (최근 ${nwin}토큰)`], ['csa', `선택된 압축 블록 (${m}토큰 → 1항목)`], ['comp', '선택되지 않은 압축 블록'], ['none', '아직 압축되지 않은 꼬리']]
        : [['swa', `Sliding Window (최근 ${nwin}토큰)`], ['hca', `강한 압축 블록 (${m2}토큰 → 1항목)`], ['none', '아직 압축되지 않은 꼬리']];
      leg.innerHTML = items.map(([k, l]) => `<span><i style="background:${col[k]}"></i>${l}</span>`).join('') + '<span><i style="background:#222"></i>Query</span>';
      const win = Math.min(nwin, t + 1);
      let entries, real;
      if (mode === 'dense') { entries = t + 1; real = '1M 토큰 문맥이라면 Query 하나가 약 <b>1,048,576</b>개의 Key/Value를 본다.'; }
      else if (mode === 'csa') { entries = Math.min(topk, avail) + win; real = '실제 V4-Pro 설정(m=4, top-k=1024, n<sub>win</sub>=128)에서는 1M 토큰 문맥이어도 Query 하나가 <b>1,024 + 128 = 1,152</b>개 항목만 본다. Dense 대비 약 0.11%.'; }
      else { entries = Math.floor(t / m2) + win; real = '실제 설정(m′=128, n<sub>win</sub>=128)에서는 1M 토큰 문맥에서 <b>8,192 + 128 = 8,320</b>개 항목을 본다. 선택 과정 없이 모두 Dense하게 본다.'; }
      note.innerHTML = `이 Query가 참조하는 KV 항목 수: <b>${entries}</b> (Dense라면 ${t + 1}개) <span class="tag-ill">그림은 축소한 예시: m′=32, n<sub>win</sub>=16</span><br>${real}`;
    }
    draw();
  }

  /* ================================================================
     KV CACHE CALCULATOR (estimated from the paper's configuration)
     ================================================================ */
  function kvCalc() {
    const root = document.getElementById('kv-viz');
    if (!root) return;
    let logn = 20;
    const ctr = h('div', { class: 'viz-controls' }, root);
    slider(ctr, '문맥 길이', 12, 20, 0.5, logn, v => fmtTok(Math.pow(2, v)), v => { logn = v; draw(); });
    const rows = h('div', {}, root);
    const note = h('div', { class: 'viz-note', style: 'margin-top:12px' }, root);
    function fmtTok(n) { return n >= 1048576 * 0.999 ? (n / 1048576).toFixed(n % 1048576 ? 1 : 0) + 'M' : Math.round(n / 1024) + 'K'; }
    // bytes per token per layer
    const entry = 448 + 64 * 2;                 // 512-dim entry: 448 dims FP8 + 64 RoPE dims BF16
    const csaTok = entry / 4 + (128 * 0.5) / 4; // main entry + FP4 indexer key, every 4 tokens
    const hcaTok = entry / 128;
    const swaFixed = 128 * entry;               // n_win uncompressed entries per layer (constant)
    const models = [
      { nm: 'GQA8 · head dim 128 · BF16', sub: '61층 기준선 (논문이 쓴 비교 기준)', col: '#b9b9b9', f: n => 61 * n * 2 * 8 * 128 * 2, base: 61 },
      { nm: 'MLA (V3 설정, BF16 가정)', sub: '61층 · 512 + 64 차원/토큰', col: C.k, f: n => 61 * n * (512 + 64) * 2, base: 61 },
      { nm: 'V4-Pro: CSA + HCA', sub: '30 CSA + 31 HCA 층 가정', col: C.q, f: n => 30 * (n * csaTok + swaFixed) + 31 * (n * hcaTok + swaFixed), base: 61 },
      { nm: 'V4-Flash: CSA + HCA', sub: '21 CSA + 20 HCA + 2 SWA 층 가정', col: C.a, f: n => 21 * (n * csaTok + swaFixed) + 20 * (n * hcaTok + swaFixed) + 2 * swaFixed, base: 43 }
    ];
    const els = models.map(mo => {
      const row = h('div', { class: 'kv-row' }, rows);
      h('div', { class: 'nm' }, row, `${mo.nm}<small>${mo.sub}</small>`);
      const bg = h('div', { class: 'bg' }, row);
      const fg = h('div', { class: 'fg', style: `background:${mo.col}` }, bg);
      const num = h('div', { class: 'num' }, row);
      return { mo, fg, num };
    });
    function draw() {
      const n = Math.round(Math.pow(2, logn));
      const vals = els.map(e => e.mo.f(n));
      const mx = vals[0];
      els.forEach((e, i) => {
        const gqaSame = e.mo.base * n * 4096;
        e.fg.style.width = Math.max(0.4, vals[i] / mx * 100) + '%';
        const gb = vals[i] / 1e9;
        e.num.innerHTML = `${gb >= 10 ? gb.toFixed(0) : gb >= 1 ? gb.toFixed(1) : gb.toFixed(2)} GB<small>${i === 0 ? '기준' : 'GQA8 대비 ' + (vals[i] / gqaSame * 100).toFixed(1) + '%'}</small>`;
      });
      note.innerHTML = `요청 하나(배치 1)의 KV Cache 크기 <span class="tag-est">추정치</span>. 문맥 ${fmtTok(n)} 토큰. ` +
        `토큰·층당 저장량: GQA8 4,096 B, MLA 1,152 B, V4의 CSA 층 ${csaTok} B, HCA 층 ${hcaTok} B (+ 층마다 Window 128토큰 고정분). ` +
        `논문이 보고한 값 <span class="tag-exact">논문 수치</span>: 1M 문맥에서 V4 계열의 KV Cache는 BF16 GQA8 기준선의 약 2%, V3.2 대비 V4-Pro 10% · V4-Flash 7%. ` +
        `V3.2 대비 비율은 V3.2 자체의 저장 형식에 따라 달라지므로, 여기서 BF16으로 가정한 MLA 행과의 비율은 논문 수치와 정확히 일치하지 않는다.`;
    }
    draw();
  }

  /* ================================================================
     mHC: Sinkhorn-Knopp projection and gain across depth (illustrative)
     ================================================================ */
  function mhc() {
    const root = document.getElementById('mhc-viz');
    if (!root) return;
    let seed = 3, iters = 0, eps = 0.18;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const re = h('button', { class: 'viz-btn' }, ctr, '새로 뽑기');
    slider(ctr, 'Sinkhorn 반복 t', 0, 20, 1, iters, v => v, v => { iters = v; drawMat(); });
    slider(ctr, '행렬 크기(잡음) ε', 0.05, 0.4, 0.01, eps, v => v.toFixed(2), v => { eps = v; drawDepth(); });
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', {}, wrap), right = h('div', {}, wrap);
    h('div', { class: 'viz-label', style: 'text-transform:none;letter-spacing:0;margin-bottom:6px;text-align:center' }, left, '4 × 4 Residual Mixing 행렬 B (n_hc = 4)');
    const matBox = h('div', {}, left);
    const matNote = h('div', { class: 'viz-note', style: 'margin-top:10px' }, left);
    h('div', { class: 'viz-label', style: 'text-transform:none;letter-spacing:0;margin-bottom:6px' }, right, '60층을 거친 합성 사상 ∏B의 Amax Gain (로그 축)');
    const W = 400, H = 268;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, right);

    let raw;
    function sampleRaw() { const r = rng(seed * 97 + 1); raw = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => 1.1 * gauss(r))); }
    function sinkhorn(Mraw, T) {
      let M = Mraw.map(row => row.map(Math.exp));
      for (let t = 0; t < T; t++) {
        for (let j = 0; j < 4; j++) { const cs = M.reduce((a, row) => a + row[j], 0); M.forEach(row => row[j] /= cs); }
        M = M.map(row => { const rs = row.reduce((a, b) => a + b, 0); return row.map(v => v / rs); });
      }
      return M;
    }
    function spec(M) {
      // largest singular value via power iteration on MᵀM
      let v = [1, 0.7, 0.4, 0.2];
      for (let it = 0; it < 60; it++) {
        const u = M.map(row => row.reduce((a, b, j) => a + b * v[j], 0));
        const w = [0, 1, 2, 3].map(j => M.reduce((a, row, i) => a + row[j] * u[i], 0));
        const nr = Math.hypot(...w); v = w.map(x => x / nr);
      }
      const u = M.map(row => row.reduce((a, b, j) => a + b * v[j], 0));
      return Math.hypot(...u);
    }
    function drawMat() {
      const M = sinkhorn(raw, iters);
      const rs = M.map(r => r.reduce((a, b) => a + b, 0)), cs = [0, 1, 2, 3].map(j => M.reduce((a, r) => a + r[j], 0));
      const mx = Math.max(...M.flat());
      let html = '<table class="sk-mat">';
      M.forEach((row, i) => {
        html += '<tr>' + row.map(v => `<td style="background:rgba(224,96,90,${0.12 + 0.75 * v / mx});color:${v / mx > 0.6 ? '#fff' : '#222'}">${v.toFixed(2)}</td>`).join('');
        html += `<td class="sum ${Math.abs(rs[i] - 1) < 0.01 ? 'ok' : 'bad'}">Σ ${rs[i].toFixed(2)}</td></tr>`;
      });
      html += '<tr>' + cs.map(c => `<td class="sum ${Math.abs(c - 1) < 0.01 ? 'ok' : 'bad'}">Σ ${c.toFixed(2)}</td>`).join('') + '<td class="sum"></td></tr></table>';
      matBox.innerHTML = html;
      const sn = spec(M);
      matNote.innerHTML = iters === 0
        ? `t = 0: \\(M^{(0)} = \\exp(\\tilde B)\\). 모든 원소는 양수지만 행·열 합이 제각각이다. 최대 특이값 \\(\\|M\\|_2\\) = <b>${sn.toFixed(2)}</b>.`
        : `t = ${iters}: 열 정규화 → 행 정규화를 ${iters}번 반복. 최대 특이값 \\(\\|M\\|_2\\) = <b>${sn.toFixed(3)}</b>${sn <= 1.0005 ? ' (≤ 1, non-expansive)' : ''}. 논문은 \\(t_{\\max} = 20\\)을 쓴다.`;
      if (window.renderMathInElement) renderMathInElement(matNote, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
    }
    function drawDepth() {
      svg.innerHTML = '';
      const L = 60, r = rng(seed * 31 + 7);
      const x = l => 44 + (l / L) * (W - 60), lo = -1, hi = 4;
      const y = v => 230 - (Math.log10(Math.max(v, 1e-9)) - lo) / (hi - lo) * 210;
      for (let p = lo; p <= hi; p++) {
        s('line', { x1: 44, x2: W - 16, y1: y(Math.pow(10, p)), y2: y(Math.pow(10, p)), stroke: 'rgba(0,0,0,0.08)' }, svg);
        s('text', { x: 38, y: y(Math.pow(10, p)) + 4, 'text-anchor': 'end', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg, ['10⁻¹', '1', '10', '10²', '10³', '10⁴'][p + 1]);
      }
      [0, 20, 40, 60].forEach(l => s('text', { x: x(l), y: 248, 'text-anchor': 'middle', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg, l));
      s('text', { x: W - 16, y: 264, 'text-anchor': 'end', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg, '층 l →');
      const mul = (A, Bm) => A.map(row => [0, 1, 2, 3].map(j => row.reduce((a, v, k) => a + v * Bm[k][j], 0)));
      const amax = M => Math.max(...M.map(row => row.reduce((a, v) => a + Math.abs(v), 0)));
      let P1 = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], P2 = P1.map(r0 => r0.slice());
      const hc = [[0, 1]], mh = [[0, 1]];
      for (let l = 1; l <= L; l++) {
        const noise = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => gauss(r)));
        const Bhc = noise.map((row, i) => row.map((v, j) => (i === j ? 1 : 0) + eps * v));
        const Bm = sinkhorn(noise.map((row, i) => row.map((v, j) => (i === j ? 2 : 0) + 4 * eps * v)), 20);
        P1 = mul(Bhc, P1); P2 = mul(Bm, P2);
        hc.push([l, amax(P1)]); mh.push([l, amax(P2)]);
      }
      const path = arr => arr.map(([l, v], i) => (i ? 'L' : 'M') + x(l) + ',' + Math.max(8, y(v))).join(' ');
      s('path', { d: `M${x(0)},${y(1)} L${x(L)},${y(1)}`, stroke: '#999', 'stroke-dasharray': '4 3', fill: 'none' }, svg);
      s('path', { d: path(hc), stroke: C.q, 'stroke-width': 2, fill: 'none' }, svg);
      s('path', { d: path(mh), stroke: C.k, 'stroke-width': 2.4, fill: 'none' }, svg);
      const last = hc[hc.length - 1][1];
      s('text', { x: 50, y: 20, 'font-size': 11, fill: C.q }, svg, `HC: B = I + εN (제약 없음) → 60층 후 ${last > 1e4 ? '> 10⁴' : last.toFixed(1)}`);
      s('text', { x: 50, y: 36, 'font-size': 11, fill: C.k }, svg, `mHC: Sinkhorn 사영 → 60층 후 ${mh[mh.length - 1][1].toFixed(3)}`);
      s('text', { x: 50, y: 52, 'font-size': 11, fill: '#888' }, svg, '일반 Residual: 항상 1');
    }
    re.addEventListener('click', () => { seed++; sampleRaw(); drawMat(); drawDepth(); });
    sampleRaw(); drawMat(); drawDepth();
  }

  /* ================================================================
     MUON: hybrid Newton–Schulz on singular values (exact arithmetic)
     ================================================================ */
  function newtonSchulz() {
    const root = document.getElementById('ns-viz');
    if (!root) return;
    const FAST = [3.4445, -4.7750, 2.0315], STAB = [2, -1.5, 0.5];
    let mode = 'hybrid';
    const ctr = h('div', { class: 'viz-controls' }, root);
    btnGroup(ctr, [['hybrid', 'Hybrid: 8 + 2 (V4)'], ['fast', '빠른 계수만 10회'], ['stab', '안정화 계수만 10회']], mode, k => { mode = k; draw(); });
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', {}, wrap), right = h('div', {}, wrap);
    const W = 520, H = 280;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, left);
    h('div', { class: 'viz-label', style: 'text-transform:none;letter-spacing:0;margin-bottom:4px' }, right, '한 번의 반복이 특이값에 하는 일: p(σ) = aσ + bσ³ + cσ⁵');
    const svg2 = s('svg', { viewBox: '0 0 360 250' }, right);
    const note = h('div', { class: 'viz-note', style: 'margin-top:12px' }, root);
    const sig0 = Array.from({ length: 14 }, (_, i) => Math.pow(10, -3 + 3 * i / 13));
    const p = (c, x) => c[0] * x + c[1] * x * x * x + c[2] * Math.pow(x, 5);

    function sched() { return Array.from({ length: 10 }, (_, i) => mode === 'fast' ? FAST : mode === 'stab' ? STAB : (i < 8 ? FAST : STAB)); }
    function draw() {
      svg.innerHTML = '';
      const x = k => 48 + k * (W - 70) / 10, y = v => 250 - Math.min(v, 1.4) / 1.4 * 230;
      [0, 0.25, 0.5, 0.75, 1, 1.25].forEach(v => {
        s('line', { x1: 48, x2: W - 18, y1: y(v), y2: y(v), stroke: v === 1 ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.07)', 'stroke-dasharray': v === 1 ? '4 3' : '' }, svg);
        s('text', { x: 42, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg, v);
      });
      for (let k = 0; k <= 10; k++) s('text', { x: x(k), y: 268, 'text-anchor': 'middle', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg, k);
      s('text', { x: W - 18, y: 280, 'text-anchor': 'end', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg, 'Newton–Schulz 반복 k →');
      if (mode === 'hybrid') {
        s('rect', { x: x(8), y: 18, width: x(10) - x(8), height: 232, fill: C.vl, opacity: 0.6 }, svg);
        s('text', { x: (x(8) + x(10)) / 2, y: 14, 'text-anchor': 'middle', 'font-size': 10, fill: C.v }, svg, '안정화 2회');
        s('text', { x: (x(0) + x(8)) / 2, y: 14, 'text-anchor': 'middle', 'font-size': 10, fill: C.a }, svg, '빠른 수렴 8회');
      }
      const S = sched();
      let fin = [];
      sig0.forEach((s0, i) => {
        let v = s0; const pts = [[0, v]];
        S.forEach((c, k) => { v = p(c, v); pts.push([k + 1, v]); });
        fin.push(v);
        const t = i / (sig0.length - 1);
        s('path', { d: pts.map(([k, vv], j) => (j ? 'L' : 'M') + x(k) + ',' + y(vv)).join(' '), stroke: `hsl(${265 - t * 50},55%,${62 - t * 22}%)`, 'stroke-width': 1.6, fill: 'none' }, svg);
      });
      const mn = Math.min(...fin), mx = Math.max(...fin);
      note.innerHTML = `처음 특이값 범위: 0.001 ~ 1 (14개). 10회 반복 후 범위: <b>${mn.toFixed(4)} ~ ${mx.toFixed(4)}</b>. ` +
        (mode === 'hybrid' ? '빠른 계수가 작은 특이값을 1 근처로 끌어올리고, 마지막 2회가 1에 정확히 맞춘다. 이것이 V4의 Hybrid Newton–Schulz다.'
          : mode === 'fast' ? '빠른 계수만 쓰면 작은 특이값도 금방 올라오지만 1에 수렴하지 않고 약 0.7 ~ 1.2 사이를 맴돈다.'
          : '안정화 계수 (2, −1.5, 0.5)는 1에서 정확히 멈추지만(p(1) = 1, p′(1) = 0), 0 근처의 기울기가 2뿐이라 작은 특이값을 끌어올리기엔 10회로 부족하다.') +
        ' <span class="tag-exact">계수는 논문 값, 계산은 정확</span>';
      // polynomial panel
      svg2.innerHTML = '';
      const X = v => 36 + v / 1.3 * 300, Y = v => 220 - v / 1.4 * 200;
      [0, 0.5, 1].forEach(v => {
        s('line', { x1: 36, x2: 336, y1: Y(v), y2: Y(v), stroke: 'rgba(0,0,0,0.08)' }, svg2);
        s('text', { x: 30, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg2, v);
        s('text', { x: X(v), y: 236, 'text-anchor': 'middle', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg2, v);
      });
      s('text', { x: 336, y: 248, 'text-anchor': 'end', 'font-size': 10, fill: 'rgba(0,0,0,0.5)' }, svg2, 'σ →');
      s('path', { d: `M${X(0)},${Y(0)} L${X(1.3)},${Y(1.3)}`, stroke: '#bbb', 'stroke-dasharray': '3 3' }, svg2);
      [[FAST, C.a, '빠른 계수 (3.4445, −4.7750, 2.0315)'], [STAB, C.v, '안정화 계수 (2, −1.5, 0.5)']].forEach(([c, colr, lab], idx) => {
        const pts = []; for (let i = 0; i <= 130; i++) { const v = i / 100; pts.push([X(v), Y(Math.max(0, Math.min(1.4, p(c, v))))]); }
        s('path', { d: pts.map(([a, b], j) => (j ? 'L' : 'M') + a + ',' + b).join(' '), stroke: colr, 'stroke-width': 2, fill: 'none', opacity: (mode === 'fast' && idx === 1) || (mode === 'stab' && idx === 0) ? 0.25 : 1 }, svg2);
        s('text', { x: 44, y: 14 + idx * 15, 'font-size': 10.5, fill: colr }, svg2, lab);
      });
    }
    draw();
  }

  /* ================================================================
     PARAMETER BREAKDOWN (estimated from §4.2.1 configuration)
     ================================================================ */
  function params() {
    const root = document.getElementById('params-viz');
    if (!root) return;
    let model = 'pro';
    const ctr = h('div', { class: 'viz-controls' }, root);
    btnGroup(ctr, [['flash', 'V4-Flash'], ['pro', 'V4-Pro']], model, k => { model = k; draw(); });
    const body = h('div', {}, root);
    function calc(c) {
      const V = 128000, d = c.d, E = 3 * d * c.dff;
      const common = d * c.dc + c.dc * c.c * c.nh + c.c * c.nh * c.dg + c.dg * c.g * d;
      const csa = 4 * d * c.c + c.dc * c.cI * c.nI + d * c.nI + 4 * d * c.cI;
      const parts = {
        routed: c.L * c.Nr * E,
        shared: c.L * E,
        router: c.L * d * c.Nr,
        attn: c.L * common + c.nCSA * csa + c.nHCA * 2 * d * c.c + c.nSWA * d * c.c,
        mhc: c.L * 2 * 96 * d,
        emb: V * d, head: V * d
      };
      const total = Object.values(parts).reduce((a, b) => a + b, 0);
      const active = c.L * (c.k + 1) * E + parts.router + parts.attn + parts.mhc + parts.head;
      return { parts, total, active, E, common, csa };
    }
    const fmtB = v => v >= 1e12 ? (v / 1e12).toFixed(3) + 'T' : v >= 1e9 ? (v / 1e9).toFixed(v >= 1e10 ? 1 : 2) + 'B' : (v / 1e6).toFixed(1) + 'M';
    function draw() {
      const c = CFG[model], R = calc(c), P = R.parts;
      const segs = [['Routed Experts', P.routed, C.m], ['Shared Expert', P.shared, C.v], ['Attention (CSA/HCA)', P.attn, C.q], ['Embedding + Head', P.emb + P.head, C.e], ['Router + mHC', P.router + P.mhc, C.k]];
      const act = [['Routed (6개 활성)', c.L * c.k * R.E, C.m], ['Shared Expert', P.shared, C.v], ['Attention', P.attn, C.q], ['Head', P.head, C.e], ['Router + mHC', P.router + P.mhc, C.k]];
      const bar = (arr, tot) => `<div class="stack">${arr.map(([n, v, col]) => `<div title="${n}: ${fmtB(v)}" style="flex-grow:${v / tot};background:${col}"></div>`).join('')}</div>`;
      body.innerHTML =
        `<div style="display:flex;gap:40px;flex-wrap:wrap">
           <div><div class="param-total">${fmtB(R.total)}</div><div class="param-sub">전체 파라미터 추정 (논문: ${c.total}) <span class="tag-est">추정</span></div></div>
           <div><div class="param-total">${fmtB(R.active)}</div><div class="param-sub">토큰당 활성 파라미터 추정 (논문: ${c.active})</div></div>
           <div><div class="param-total">${(R.active / R.total * 100).toFixed(1)}%</div><div class="param-sub">활성 비율</div></div>
         </div>
         <div class="viz-label">전체</div>${bar(segs, R.total)}
         <div class="viz-label" style="margin-top:8px">토큰 하나가 실제로 쓰는 부분</div>
         <div style="width:${Math.max(4, R.active / R.total * 100)}%;min-width:60px">${bar(act, R.active)}</div>
         <div class="legend" style="margin-top:8px">${segs.map(([n, , col]) => `<span><i style="background:${col}"></i>${n}</span>`).join('')}</div>
         <table class="ptable">
           <tr><th>구성 요소</th><th>계산식 (층 수 L=${c.L}, d=${c.d})</th><th style="text-align:right">파라미터</th></tr>
           <tr><td>Expert 1개 (SwiGLU)</td><td class="mono">3 · d · d_ff = 3 · ${c.d} · ${c.dff}</td><td class="num">${fmtB(R.E)}</td></tr>
           <tr><td>Routed Experts</td><td class="mono">L · ${c.Nr} · Expert</td><td class="num">${fmtB(P.routed)}</td></tr>
           <tr><td>Shared Expert</td><td class="mono">L · 1 · Expert</td><td class="num">${fmtB(P.shared)}</td></tr>
           <tr><td>Attention 공통 (층당)</td><td class="mono">d·d_c + d_c·c·n_h + c·n_h·d_g + d_g·g·d</td><td class="num">${fmtB(R.common)}</td></tr>
           <tr><td>Attention 전체</td><td class="mono">+ 압축기, Indexer (CSA ${c.nCSA}층 · HCA ${c.nHCA}층 가정)</td><td class="num">${fmtB(P.attn)}</td></tr>
           <tr><td>mHC</td><td class="mono">L · 2 · (4d × 24)</td><td class="num">${fmtB(P.mhc)}</td></tr>
           <tr><td>Embedding / Head</td><td class="mono">128K · d (각각)</td><td class="num">${fmtB(P.emb)} × 2</td></tr>
         </table>`;
    }
    draw();
  }

  /* ================================================================
     PRE-TRAINING SCHEDULE (schematic; exact values in labels)
     ================================================================ */
  function schedule() {
    const root = document.getElementById('sched-viz');
    if (!root) return;
    let model = 'flash';
    const ctr = h('div', { class: 'viz-controls' }, root);
    btnGroup(ctr, [['flash', 'V4-Flash'], ['pro', 'V4-Pro']], model, k => { model = k; draw(); });
    const W = 900, H = 330;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    function draw() {
      svg.innerHTML = '';
      const pro = model === 'pro', tot = pro ? 33 : 32;
      const x0 = 150, x1 = W - 20, X = tT => x0 + Math.sqrt(tT / tot) * (x1 - x0);
      const tracks = ['문맥 길이', 'Attention', '배치 크기', '학습률', 'MTP 가중치'];
      tracks.forEach((t, i) => {
        const y = 30 + i * 58;
        s('text', { x: x0 - 12, y: y + 24, 'text-anchor': 'end', 'font-size': 13, 'font-weight': 600, fill: 'rgba(0,0,0,0.7)' }, svg, t);
        s('line', { x1: x0, x2: x1, y1: y + 46, y2: y + 46, stroke: 'rgba(0,0,0,0.08)' }, svg);
      });
      const seg = (y, a, b, col, lab, op) => {
        s('rect', { x: X(a), y, width: X(b) - X(a) - 2, height: 34, rx: 3, fill: col, opacity: op || 1 }, svg);
        s('text', { x: (X(a) + X(b)) / 2, y: y + 22, 'text-anchor': 'middle', 'font-size': 12, fill: '#fff', 'font-weight': 600 }, svg, lab);
      };
      // illustrative boundaries (the paper gives only the order of stages)
      const denseEnd = pro ? 2.4 : 1.0, decay = tot * 0.88;
      seg(30, 0, 0.45, '#9aa3b0', '4K'); seg(30, 0.45, denseEnd, '#7d8796', '16K');
      seg(30, denseEnd, tot - 4, '#5c6675', '64K'); seg(30, tot - 4, tot, '#3b4350', '1M');
      seg(88, 0, denseEnd, C.e, pro ? 'Dense' : 'Dense 1T');
      seg(88, denseEnd, denseEnd + 0.35, C.v, '');
      seg(88, denseEnd + 0.35, tot, C.q, 'Sparse (CSA top-k) + HCA');
      s('text', { x: X(denseEnd + 0.17), y: 84, 'text-anchor': 'middle', 'font-size': 10, fill: C.v }, svg, 'Indexer warm-up');
      // batch size ramp
      const by = 146, bmax = 30;
      s('path', { d: `M${X(0)},${by + 34} L${X(0.8)},${by + 34 - bmax} L${X(tot)},${by + 34 - bmax}`, stroke: C.m, 'stroke-width': 2.4, fill: 'none' }, svg);
      s('text', { x: X(tot) - 4, y: by + 0, 'text-anchor': 'end', 'font-size': 11.5, fill: C.m }, svg, `최대 ${pro ? '94.4M' : '75.5M'} 토큰`);
      // LR
      const ly = 204, top = ly + 4, bot = ly + 34;
      const pts = [];
      pts.push([X(0), bot], [X(0.12), top], [X(decay), top]);
      for (let i = 1; i <= 30; i++) { const f = i / 30; pts.push([X(decay + (tot - decay) * f), top + (bot - 3 - top) * 0.9 * (1 - Math.cos(Math.PI * f)) / 2]); }
      s('path', { d: pts.map(([a, b], j) => (j ? 'L' : 'M') + a + ',' + b).join(' '), stroke: C.a, 'stroke-width': 2.4, fill: 'none' }, svg);
      s('text', { x: X(decay) - 6, y: top - 4, 'text-anchor': 'end', 'font-size': 11.5, fill: C.a }, svg, `peak ${pro ? '2.0×10⁻⁴' : '2.7×10⁻⁴'} (warm-up 2,000 step)`);
      s('text', { x: X(tot) - 2, y: bot + 12, 'text-anchor': 'end', 'font-size': 11, fill: C.a }, svg, `cosine → ${pro ? '2.0×10⁻⁵' : '2.7×10⁻⁵'}`);
      // MTP
      const my = 262;
      seg(my, 0, decay, C.k, 'λ_MTP = 0.3', 0.85); seg(my, decay, tot, C.k, '0.1', 0.55);
      // axis
      [0, 1, 4, 8, 16, tot].forEach(v => s('text', { x: X(v), y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, v + 'T'));
      s('text', { x: x0 - 12, y: H - 6, 'text-anchor': 'end', 'font-size': 11, fill: 'rgba(0,0,0,0.5)' }, svg, '누적 토큰 (√ 눈금)');
    }
    draw();
  }

  function initAll() { hero(); router(); attnPattern(); kvCalc(); mhc(); newtonSchulz(); params(); schedule(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll); else initAll();
  window.addEventListener('load', () => { const n = document.querySelector('#mhc-viz .viz-note'); if (n && window.renderMathInElement) renderMathInElement(n, { delimiters: [{ left: '\\(', right: '\\)', display: false }] }); });
})();
