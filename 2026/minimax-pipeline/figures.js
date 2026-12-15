/* Interactive figures for "MiniMax의 학습 파이프라인과 데이터".
   Pipeline facts in the hero come from the MiniMax-01 / M1 / M4 reports and blog.
   The attention-cost and data-mixture figures use illustrative constants (stated in each caption);
   the CISPO figure uses the exact PPO-clip and CISPO coefficients with illustrative token probabilities. */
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
  function slider(parent, label, min, max, step, val, fmtv, on) {
    const w = h('label', { class: 'viz-slider' }, parent);
    h('span', { class: 'viz-label' }, w, label);
    const inp = h('input', { type: 'range', min, max, step, value: val }, w);
    const out = h('span', { class: 'val' }, w, fmtv(+val));
    inp.addEventListener('input', () => { out.textContent = fmtv(+inp.value); on(+inp.value); });
    return inp;
  }
  function arrowDef(svg, id, color) {
    const defs = s('defs', {}, svg);
    const m = s('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    s('path', { d: 'M0,0 L10,5 L0,10 z', fill: color }, m);
  }

  /* ================================================================
     HERO: the training pipeline of M1 (2025) vs M4 (2026)
     ================================================================ */
  const PIPE = {
    m1: {
      label: 'MiniMax-M1 (2025)',
      stages: [
        { id: 'data', name: 'Pre-Training 데이터', sub: '웹·책·논문·코드', col: 'e', w: 1,
          info: '<b>Pre-Training 코퍼스 (MiniMax-01).</b> 학술 문헌, 책, 웹, 코드. 규칙 기반 정제와 중복 제거 뒤, 이전 세대 MoE(활성 5B / 전체 60B)가 문서 품질을 채점한다. 지식 깊이·실용적 유용성·범주 분포 세 지표로 고품질 쪽에 가중치를 주되 저품질을 완전히 지우지는 않는다. 어휘 200K의 Byte-level BPE.' },
        { id: 'pt', name: 'Pre-Training', sub: 'MiniMax-Text-01', col: 'q', w: 1.15,
          info: '<b>MiniMax-Text-01 Pre-Training.</b> 456B / 45.9B 활성, Lightning 7 : Softmax 1 Hybrid. 길이 8K, Batch 16M → 32M(69B 토큰) → 64M(790B) → 128M(4.7T). LR 2×10⁻⁴로 7.2T, 1.3×10⁻⁴로 3.2T, 이어서 1T 동안 3×10⁻⁵까지 감소. 이후 세 단계로 1M Context까지 확장.' },
        { id: 'cpt', name: 'Continual PT', sub: '+7.5T 토큰', col: 'v', w: 1,
          info: '<b>Continual Pre-Training (M1).</b> 01에서 이어 7.5T 토큰 추가 학습. STEM·코드·책·추론 데이터 비중 70%, 자연 QA 쌍을 추출하되 합성 데이터는 쓰지 않음. LR 8×10⁻⁵로 2.5T, 이어서 5T에 걸쳐 8×10⁻⁶까지 감소. Context는 32K → 1M을 네 단계로.' },
        { id: 'sft', name: 'SFT', sub: 'Long CoT', col: 'm', w: 0.85,
          info: '<b>SFT (Cold Start).</b> 반성(Reflection) 기반 긴 Chain-of-Thought 응답으로 학습. 수학·코딩이 약 60%, 나머지는 STEM·글쓰기·QA·다중 턴 대화.' },
        { id: 'rl', name: 'RL (CISPO)', sub: '40K → 80K 출력', col: 'k', w: 1.25,
          info: '<b>RL.</b> CISPO 알고리즘. 규칙 기반 검증 과제(수학, 경쟁 코딩, SynLogic 41종 논리 과제, SWE Sandbox)로 시작해 GenRM이 채점하는 일반 과제를 점차 섞는 Curriculum. 출력 한도 40K → 48K → … → 80K. H800 512장 3주, 약 $534,700.' }
      ],
      out: 'MiniMax-M1 40k·80k',
      under: [{ from: 1, to: 4, text: 'Lightning Attention Hybrid: 긴 생성의 FLOPs가 거의 선형 → RL Rollout이 싸다', col: 'q' }]
    },
    m4: {
      label: 'MiniMax-M4 (2026)',
      stages: [
        { id: 'data', name: 'Pre-Training 데이터', sub: '텍스트·코드·영상', col: 'e', w: 1,
          info: '<b>멀티모달 코퍼스.</b> 웹, 책, 학술 문헌, PDF, 코드, 영상, 도메인 특화 시각 데이터. 모든 텍스트 파이프라인에 이미지 필터링·중복 제거·이미지-텍스트 관련성 평가·모델 기반 품질 채점을 추가.' },
        { id: 'pt', name: 'Pre-Training', sub: '24K, MSA2', col: 'q', w: 1,
          info: '<b>Pre-Training.</b> 2.74T / 66B 활성, 68층(처음 4층 Dense), 384 Routed Expert 중 Top-4 + Shared 1. 길이 24K에서 처음부터 Sparse Attention(MSA2) 사용. WSD 스케줄, ViT는 LLM 학습률의 1/10로 함께 학습.' },
        { id: 'mid1', name: 'Mid S1', sub: '192K + 궤적', col: 'v', w: 0.85,
          info: '<b>Mid-Training Stage 1.</b> Context 192K, Agent 궤적 데이터를 대량 투입. 긴 자연 문서를 여전히 많이 섞어 장거리 의존성을 주고 일반 능력의 망각을 막는다. (Mid-Training 전체 계산량 = Pre-Training의 20%)' },
        { id: 'mid2', name: 'Mid S2', sub: '1M', col: 'v', w: 0.75,
          info: '<b>Mid-Training Stage 2.</b> 같은 데이터 균형으로 1M까지 확장, 길이 분포만 재조정. YaRN 배율은 항상 원래 24K 기준. 블로그에 따르면 FP4 QAT가 이 1M 단계부터 시작된다.' },
        { id: 'sft', name: 'SFT', sub: '궤적 위주', col: 'm', w: 0.75,
          info: '<b>Mid-Training Stage 3 = SFT.</b> 궤적 위주 SFT 데이터(ChatML)로 RL의 출발점을 만든다. 28개 전문가 모두 이 Checkpoint에서 출발.' },
        { id: 'rl', name: '28× Domain RL', sub: 'CISPO, 병렬', col: 'k', w: 1.15, fan: true,
          info: '<b>Scale-Out.</b> 코딩 9, Terminal·Agent 6, Computer Use 4, Design 2, 과학 2, 보안 1, 금융 2, 기타 2 = 28개 전문가를 여러 클러스터에서 병렬 RL. 길이·턴 Joint 벌점, FP4 RL. (RL 전체 = Pre-Training 계산량의 21%)' },
        { id: 'mopd', name: 'MOPD', sub: '28 → 1', col: 'a', w: 0.85,
          info: '<b>Scale-In: Multi-Teacher On-Policy Distillation.</b> 학생 궤적의 샘플 토큰을 해당 도메인 전문가가 채점, Log-Prob 차이를 Clip해 CISPO의 Advantage로 사용. Staged Horizon Expansion(32K → 64K → 128K), Muon Momentum 0.80.' }
      ],
      out: 'MiniMax-M4',
      under: [
        { from: 3, to: 6, text: 'MSynth: (Query, World, Verifier) RL 과제 합성 + Mill 정제', col: 'k' },
        { from: 3, to: 6, text: 'Forge V2 · AFlow: P/D Hot-Switch, Expert Hot-Swap, 수백만 Sandbox', col: 'a' }
      ]
    }
  };

  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const ctr = h('div', { class: 'viz-controls', style: 'justify-content:center' }, root);
    const btns = {};
    ['m1', 'm4'].forEach(k => {
      btns[k] = h('button', { class: 'viz-btn' }, ctr, PIPE[k].label);
      btns[k].addEventListener('click', () => draw(k));
    });
    const W = 1000, H = 290;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const note = h('div', { class: 'viz-note hero-note' }, root);
    let cur = 'm4', sel = null;

    function draw(key) {
      cur = key; sel = null;
      Object.keys(btns).forEach(k => btns[k].classList.toggle('active', k === key));
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      arrowDef(svg, 'hero-arr', '#9a9a9a');
      const P = PIPE[key];
      const x0 = 6, x1 = 872, gap = 24, y = 62, bh = 92;
      const tw = P.stages.reduce((a, st) => a + st.w, 0);
      const unit = (x1 - x0 - gap * (P.stages.length - 1)) / tw;
      let x = x0;
      const boxes = [];
      P.stages.forEach((st, i) => {
        const w = st.w * unit;
        boxes.push({ x, w });
        const g = s('g', { class: 'stage', 'data-i': i, style: 'cursor:pointer' }, svg);
        if (st.fan) {
          for (let j = 4; j >= 1; j--) s('rect', { x: x + j * 4, y: y - j * 4, width: w, height: bh, rx: 6, fill: C[st.col + 'l'], stroke: C[st.col], 'stroke-opacity': 0.35 }, g);
        }
        s('rect', { class: 'box', x, y, width: w, height: bh, rx: 6, fill: C[st.col + 'l'], stroke: C[st.col], 'stroke-width': 1.4 }, g);
        const words = st.name.split(' ');
        const lines = st.name.length > 12 && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [st.name];
        lines.forEach((ln, li) => s('text', { x: x + w / 2, y: y + 38 + li * 19 - (lines.length - 1) * 9, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 600, fill: '#222' }, g, ln));
        s('text', { x: x + w / 2, y: y + bh - 14, 'text-anchor': 'middle', 'font-size': 13, fill: 'rgba(0,0,0,0.6)' }, g, st.sub);
        if (i > 0) s('line', { x1: x - gap + 3, y1: y + bh / 2, x2: x - 4, y2: y + bh / 2, stroke: '#9a9a9a', 'stroke-width': 1.6, 'marker-end': 'url(#hero-arr)' }, svg);
        g.addEventListener('mouseenter', () => focus(i));
        g.addEventListener('click', () => { sel = sel === i ? null : i; focus(sel); });
        x += w + gap;
      });
      // output
      const ox = x1 + 22;
      s('line', { x1: x1 + 3, y1: y + bh / 2, x2: ox - 4, y2: y + bh / 2, stroke: '#9a9a9a', 'stroke-width': 1.6, 'marker-end': 'url(#hero-arr)' }, svg);
      s('rect', { x: ox, y: y + 18, width: W - ox - 6, height: bh - 36, rx: 25, fill: '#222' }, svg);
      const ow = P.out.split(' ');
      s('text', { x: ox + (W - ox - 6) / 2, y: y + bh / 2 + 4, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 700, fill: '#fff' }, svg, ow[0]);
      if (ow.length > 1) s('text', { x: ox + (W - ox - 6) / 2, y: y + bh / 2 + 18, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#ddd' }, svg, ow.slice(1).join(' '));
      // stage group labels
      const pre = [0, 1], mid = key === 'm1' ? [2, 2] : [2, 4], post = key === 'm1' ? [3, 4] : [5, 6];
      [[pre, 'Pre-Training'], [mid, key === 'm1' ? 'Continual' : 'Mid-Training'], [post, 'Post-Training']].forEach(([r, lab]) => {
        const a = boxes[r[0]].x, b = boxes[r[1]].x + boxes[r[1]].w;
        s('path', { d: `M${a},${y - 26} L${a},${y - 32} L${b},${y - 32} L${b},${y - 26}`, fill: 'none', stroke: '#bbb' }, svg);
        s('text', { x: (a + b) / 2, y: y - 40, 'text-anchor': 'middle', 'font-size': 12.5, fill: 'rgba(0,0,0,0.55)', 'letter-spacing': '.04em' }, svg, lab.toUpperCase());
      });
      // under bands
      P.under.forEach((u, k) => {
        const a = boxes[u.from].x, b = boxes[u.to].x + boxes[u.to].w;
        const yy = y + bh + 22 + k * 38;
        s('rect', { x: a, y: yy, width: b - a, height: 30, rx: 4, fill: '#fafafa', stroke: C[u.col], 'stroke-dasharray': '3 3' }, svg);
        s('text', { x: (a + b) / 2, y: yy + 20, 'text-anchor': 'middle', 'font-size': 13.5, fill: '#333' }, svg, u.text);
      });
      focus(null);
    }
    function focus(i) {
      const P = PIPE[cur];
      svg.querySelectorAll('.stage').forEach(g => {
        const on = i === null || +g.getAttribute('data-i') === i;
        g.style.opacity = on ? 1 : 0.28;
      });
      note.innerHTML = i === null
        ? (cur === 'm4'
          ? '<b>MiniMax-M4.</b> Pre-Training(24K) → Mid-Training 3단계(192K, 1M, SFT) → 28개 도메인 전문가 RL(Scale-Out) → MOPD(Scale-In). Mid-Training과 RL은 각각 Pre-Training 계산량의 20%, 21%. 단계 위에 마우스를 올려 보세요.'
          : '<b>MiniMax-M1.</b> MiniMax-Text-01을 이어 학습(+7.5T)한 뒤 Long-CoT SFT와 CISPO RL. RL은 하나의 정책으로 진행되며 H800 512장으로 3주. 단계 위에 마우스를 올려 보세요.')
        : P.stages[i].info;
    }
    svg.addEventListener('mouseleave', () => focus(sel));
    draw('m4');
  }

  /* ================================================================
     ATTENTION COST: softmax vs linear vs sparse, hybrid ratio
     ================================================================ */
  function attention() {
    const root = document.getElementById('attn-viz');
    if (!root) return;
    const d = 128, K = 2048;
    const cost = {
      soft: n => 4 * n * d,                       // QK^T row + AV row
      lin: n => 4 * d * d,                        // state update + query against state
      sparse: n => 4 * Math.min(n, K) * d + 2 * (n / 16) * d   // top-k attention + block-level index scoring (simplified)
    };
    const mem = {
      soft: n => 2 * n * d,                       // K and V per token
      lin: n => d * d,                            // fixed state
      sparse: n => n * d + n * d / 8              // shared KV (MQA) + compressed index keys (simplified)
    };
    let R = 7, hoverN = 1 << 20;
    const ctr = h('div', { class: 'viz-controls' }, root);
    slider(ctr, 'Hybrid 비율 (Linear : Softmax)', 0, 15, 1, R, v => (v === 0 ? 'Softmax만' : `${v} : 1`), v => { R = v; render(); });
    const presets = h('span', {}, ctr);
    [['MiniMax-01 (7:1)', 7], ['Softmax만', 0]].forEach(([lab, v]) => {
      const b = h('button', { class: 'viz-btn' }, presets, lab);
      b.addEventListener('click', () => { R = v; ctr.querySelector('input').value = v; ctr.querySelector('.val').textContent = v === 0 ? 'Softmax만' : `${v} : 1`; render(); });
    });
    const wrap = h('div', { class: 'attn-charts' }, root);
    const legend = h('div', { class: 'legend', style: 'justify-content:center;margin-top:6px' }, root);
    [['Softmax', C.k], ['Linear (Lightning)', C.v], ['Sparse Top-k (MSA2식)', C.q], ['Hybrid 평균', C.a]].forEach(([n, c]) => h('span', {}, legend, `<i style="background:${c}"></i>${n}`));
    const note = h('div', { class: 'viz-note' }, root);
    const charts = [
      { title: '토큰 하나당 Attention 연산 (FLOPs, 한 층)', f: cost, el: null },
      { title: '시퀀스 전체의 KV 메모리 (원소 수, 한 층)', f: mem, el: null }
    ];
    const W = 520, H = 300, L = 62, Rm = 16, T = 30, B = 46;
    const nMin = 10, nMax = 20; // log2 n
    const xs = ln => L + (ln - nMin) / (nMax - nMin) * (W - L - Rm);
    charts.forEach(ch => {
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, h('div', {}, wrap));
      ch.el = svg;
    });
    function hybrid(f, n) { return (R * f.lin(n) + f.soft(n)) / (R + 1); }
    function fmtBig(v) {
      const u = [[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'K']];
      for (const [b, sfx] of u) if (v >= b) return (v / b).toFixed(v / b < 10 ? 1 : 0) + sfx;
      return v.toFixed(0);
    }
    function render() {
      charts.forEach(ch => {
        const svg = ch.el;
        while (svg.firstChild) svg.removeChild(svg.firstChild);
        const f = ch.f;
        const all = [];
        for (let ln = nMin; ln <= nMax; ln += 0.25) { const n = 2 ** ln; all.push(f.soft(n), f.lin(n), f.sparse(n)); }
        const yMin = Math.floor(Math.log10(Math.min(...all))), yMax = Math.ceil(Math.log10(Math.max(...all)));
        const ys = v => T + (1 - (Math.log10(v) - yMin) / (yMax - yMin)) * (H - T - B);
        s('text', { x: L, y: 14, 'font-size': 14.5, 'font-weight': 600, fill: '#333' }, svg, ch.title);
        for (let e = yMin; e <= yMax; e++) {
          s('line', { x1: L, x2: W - Rm, y1: ys(10 ** e), y2: ys(10 ** e), stroke: '#eee' }, svg);
          s('text', { x: L - 6, y: ys(10 ** e) + 4, 'text-anchor': 'end', 'font-size': 13, fill: '#777' }, svg, fmtBig(10 ** e));
        }
        [10, 12, 14, 16, 18, 20].forEach(ln => {
          s('line', { x1: xs(ln), x2: xs(ln), y1: T, y2: H - B, stroke: '#f3f3f3' }, svg);
          s('text', { x: xs(ln), y: H - B + 17, 'text-anchor': 'middle', 'font-size': 13, fill: '#777' }, svg, fmtBig(2 ** ln).replace('K', 'K').replace('1.0M', '1M'));
        });
        s('text', { x: (L + W - Rm) / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': 13, fill: '#555' }, svg, '시퀀스 길이 n (토큰, 로그 축)');
        const line = (fn, col, dash, wd) => {
          let dstr = '';
          for (let ln = nMin; ln <= nMax + 1e-9; ln += 0.1) { const n = 2 ** ln; dstr += (dstr ? 'L' : 'M') + xs(ln).toFixed(1) + ',' + ys(fn(n)).toFixed(1); }
          s('path', { d: dstr, fill: 'none', stroke: col, 'stroke-width': wd || 2.2, 'stroke-dasharray': dash || '' }, svg);
        };
        line(f.soft, C.k); line(f.lin, C.v); line(f.sparse, C.q);
        if (R > 0) line(n => hybrid(f, n), C.a, '6 4', 2.6);
        const lx = xs(Math.log2(hoverN));
        s('line', { x1: lx, x2: lx, y1: T, y2: H - B, stroke: '#222', 'stroke-dasharray': '2 3' }, svg);
        const hit = s('rect', { x: L, y: T, width: W - L - Rm, height: H - T - B, fill: 'transparent', style: 'cursor:crosshair' }, svg);
        hit.addEventListener('mousemove', evt => {
          const p = svg.createSVGPoint(); p.x = evt.clientX; p.y = evt.clientY;
          const q = p.matrixTransform(svg.getScreenCTM().inverse());
          const ln = Math.max(nMin, Math.min(nMax, nMin + (q.x - L) / (W - L - Rm) * (nMax - nMin)));
          hoverN = Math.round(2 ** ln); render();
        });
      });
      const n = hoverN;
      const rc = v => (cost.soft(n) / v);
      const rm = v => (mem.soft(n) / v);
      const hc = R > 0 ? hybrid(cost, n) : cost.soft(n), hm = R > 0 ? hybrid(mem, n) : mem.soft(n);
      note.innerHTML = `n = <b>${n.toLocaleString()}</b> 토큰에서 Softmax 대비 — ` +
        `Linear: 연산 <b>${rc(cost.lin(n)).toFixed(1)}×</b> 적음, 메모리 <b>${rm(mem.lin(n)).toFixed(1)}×</b> 적음 · ` +
        `Sparse: 연산 <b>${rc(cost.sparse(n)).toFixed(1)}×</b>, 메모리 <b>${rm(mem.sparse(n)).toFixed(1)}×</b> · ` +
        `Hybrid (${R === 0 ? 'Softmax만' : R + ':1'}): 연산 <b>${rc(hc).toFixed(1)}×</b>, 메모리 <b>${rm(hm).toFixed(1)}×</b>. ` +
        `<span style="color:#888">Hybrid의 이득은 Softmax 층 비율 1/(R+1)에 막혀 최대 R+1배를 넘지 못한다. 그래프 위에서 마우스를 움직여 n을 바꿔 보세요.</span>`;
    }
    render();
  }

  /* ================================================================
     DATA MIXTURE EXPLORER
     ================================================================ */
  function mixture() {
    const root = document.getElementById('mix-viz');
    if (!root) return;
    const SRC = [
      { name: '웹 (일반)', N: 5.0, q: 0.40, col: C.e },
      { name: '웹 (SEO·반복성)', N: 1.0, q: 0.15, col: '#b9bec6' },
      { name: '웹 (고품질 필터 통과)', N: 1.5, q: 0.80, col: C.q },
      { name: '책', N: 0.3, q: 0.85, col: C.a },
      { name: '학술·PDF', N: 0.3, q: 0.80, col: C.v },
      { name: '코드', N: 0.8, q: 0.70, col: C.m },
      { name: 'QA·포럼', N: 0.2, q: 0.75, col: C.k }
    ];
    const HIGH = 0.6;
    let alpha = 1.5, budget = 11.4, dropLow = false;
    const ctr = h('div', { class: 'viz-controls' }, root);
    slider(ctr, '품질 가중치 α', 0, 4, 0.1, alpha, v => v.toFixed(1), v => { alpha = v; render(); });
    slider(ctr, '총 학습 토큰', 2, 25, 0.2, budget, v => v.toFixed(1) + 'T', v => { budget = v; render(); });
    const tg = h('button', { class: 'viz-btn' }, ctr, '저품질(q<0.3) 제거');
    tg.addEventListener('click', () => { dropLow = !dropLow; tg.classList.toggle('active', dropLow); render(); });
    const stack = h('div', { class: 'stack mix-stack' }, root);
    const tbl = h('table', { class: 'ptable mix-table' }, root);
    const note = h('div', { class: 'viz-note' }, root);
    function render() {
      const act = SRC.map(sx => ({ ...sx, on: !(dropLow && sx.q < 0.3) }));
      const wts = act.map(sx => (sx.on ? sx.N * Math.pow(sx.q, alpha) : 0));
      const Z = wts.reduce((a, b) => a + b, 0);
      stack.innerHTML = '';
      tbl.innerHTML = '<tr><th>묶음</th><th class="num">고유 토큰</th><th class="num">품질 q</th><th class="num">비율</th><th class="num">사용 토큰</th><th class="num">Epoch</th><th>한도</th></tr>';
      let warn = 0;
      act.forEach((sx, i) => {
        const share = wts[i] / Z, used = share * budget, ep = used / sx.N;
        const lim = sx.q >= HIGH ? 4 : 2;
        const over = ep > lim;
        if (over) warn++;
        if (share > 0) h('div', { style: `flex-grow:${share};background:${sx.col}`, title: `${sx.name} ${(share * 100).toFixed(1)}%` }, stack);
        const tr = h('tr', { class: over ? 'over' : (sx.on ? '' : 'off') }, tbl);
        h('td', {}, tr, `<i class="sw" style="background:${sx.col}"></i>${sx.name}`);
        h('td', { class: 'num' }, tr, sx.N.toFixed(1) + 'T');
        h('td', { class: 'num' }, tr, sx.q.toFixed(2));
        h('td', { class: 'num' }, tr, (share * 100).toFixed(1) + '%');
        h('td', { class: 'num' }, tr, used.toFixed(2) + 'T');
        h('td', { class: 'num' }, tr, sx.on ? ep.toFixed(2) : '—');
        h('td', {}, tr, sx.on ? (over ? `<b>${lim} 초과</b>` : `≤ ${lim}`) : '제거됨');
      });
      const hiShare = act.reduce((a, sx, i) => a + (sx.q >= HIGH ? wts[i] / Z : 0), 0);
      note.innerHTML = `고품질(q ≥ ${HIGH}) 묶음의 비중: <b>${(hiShare * 100).toFixed(0)}%</b>. ` +
        (warn ? `<b style="color:${C.k}">${warn}개 묶음이 반복 한도를 넘었다.</b> MiniMax-01의 실험에 따르면 저품질은 2 Epoch, 고품질은 4 Epoch을 넘기면 성능이 떨어진다. α를 낮추거나 데이터를 더 모아야 한다. `
          : '모든 묶음이 반복 한도 안에 있다. ') +
        (dropLow ? '저품질을 완전히 지운 상태다. 01은 이렇게 하면 다운스트림 성능이 오히려 떨어졌다고 보고했다.' : 'α = 0은 자연 비율, α가 클수록 고품질로 기운다.');
    }
    render();
  }

  /* ================================================================
     CISPO vs PPO/GRPO token clipping
     ================================================================ */
  function cispo() {
    const root = document.getElementById('cispo-viz');
    if (!root) return;
    const TOK = [
      { t: 'The', p: 0.90 }, { t: 'answer', p: 0.62 }, { t: 'is', p: 0.95 }, { t: 'Wait', p: 0.03, r: 1 },
      { t: ',', p: 0.80 }, { t: 'Recheck', p: 0.015, r: 1 }, { t: 'x', p: 0.45 }, { t: '=', p: 0.88 }
    ];
    let A = 1, U = 4, eps = 0.2, epsHigh = 1.0;
    const eta = 0.18;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const sgn = h('span', {}, ctr);
    const bp = h('button', { class: 'viz-btn active' }, sgn, 'Advantage Â > 0 (정답)');
    const bn = h('button', { class: 'viz-btn' }, sgn, 'Â < 0 (오답)');
    bp.addEventListener('click', () => { A = 1; bp.classList.add('active'); bn.classList.remove('active'); render(); });
    bn.addEventListener('click', () => { A = -1; bn.classList.add('active'); bp.classList.remove('active'); render(); });
    const ctr2 = h('div', { class: 'viz-controls' }, root);
    slider(ctr2, 'Off-Policy 업데이트 횟수', 0, 16, 1, U, v => v.toFixed(0), v => { U = v; render(); });
    slider(ctr2, 'PPO ε', 0.1, 0.4, 0.01, eps, v => v.toFixed(2), v => { eps = v; render(); });
    slider(ctr2, 'CISPO ε_high', 0.2, 4, 0.1, epsHigh, v => v.toFixed(1), v => { epsHigh = v; render(); });
    const formula = h('div', { class: 'cispo-formula' }, root);
    const grid = h('div', { class: 'cispo-grid' }, root);
    const note = h('div', { class: 'viz-note' }, root);
    const logit = p => Math.log(p / (1 - p)), sig = z => 1 / (1 + Math.exp(-z));
    function render() {
      const K = str => (window.katex ? katex.renderToString(str, { throwOnError: false }) : str);
      formula.innerHTML = `<div><span class="fl">PPO/GRPO</span> ${K('\\text{coef} = \\begin{cases} 0 & \\hat A>0,\\ r>1+\\epsilon \\ \\text{or}\\ \\hat A<0,\\ r<1-\\epsilon \\\\ r\\,\\hat A & \\text{otherwise} \\end{cases}')}</div>` +
        `<div><span class="fl">CISPO</span> ${K('\\text{coef} = \\mathrm{sg}\\big(\\min(r,\\,1+\\epsilon_\\text{high})\\big)\\,\\hat A')}</div>`;
      grid.innerHTML = '';
      const head = h('div', { class: 'cg-row cg-head' }, grid);
      ['토큰', 'π_old', 'π_θ', 'r = π_θ/π_old', 'PPO/GRPO 계수', 'CISPO 계수'].forEach(t => h('div', {}, head, t));
      let clipped = 0, maxAbs = 0;
      const rows = TOK.map(tk => {
        const pNew = sig(logit(tk.p) + eta * U * A * (1 - tk.p));
        const r = pNew / tk.p;
        const ppoClip = (A > 0 && r > 1 + eps) || (A < 0 && r < 1 - eps);
        const ppo = ppoClip ? 0 : r * A;
        const cis = Math.min(r, 1 + epsHigh) * A;
        if (ppoClip) clipped++;
        maxAbs = Math.max(maxAbs, Math.abs(ppo), Math.abs(cis));
        return { tk, pNew, r, ppoClip, ppo, cis };
      });
      const scale = Math.max(2, maxAbs);
      rows.forEach(rw => {
        const row = h('div', { class: 'cg-row' + (rw.tk.r ? ' refl' : '') }, grid);
        h('div', { class: 'tok' }, row, rw.tk.t);
        h('div', { class: 'num' }, row, rw.tk.p.toFixed(3));
        h('div', { class: 'num' }, row, rw.pNew.toFixed(3));
        h('div', { class: 'num' }, row, rw.r.toFixed(2));
        const bar = (v, clip, col) => {
          const c = h('div', { class: 'cbar' }, row);
          const bg = h('div', { class: 'cbar-bg' }, c);
          h('div', { class: 'cbar-zero' }, bg);
          if (clip) { h('div', { class: 'cbar-clip' }, bg, 'clipped · 0'); return; }
          const w = Math.abs(v) / scale * 50;
          h('div', { class: 'cbar-fill', style: `background:${col};width:${w}%;${v >= 0 ? 'left:50%' : `left:${50 - w}%`}` }, bg);
          h('span', { class: 'cbar-val' }, c, (v >= 0 ? '+' : '') + v.toFixed(2));
        };
        bar(rw.ppo, rw.ppoClip, C.e);
        bar(rw.cis, false, C.a);
      });
      const refl = rows.filter(r => r.tk.r);
      note.innerHTML = `${U}번의 Off-Policy 업데이트 후 PPO/GRPO는 8개 중 <b>${clipped}개</b> 토큰의 Gradient를 버린다. ` +
        (A > 0
          ? `저확률 반성 토큰(${refl.map(r => `<span class="mono">${r.tk.t}</span>: r=${r.r.toFixed(2)}`).join(', ')})이 먼저 Clip 구간에 들어간다. CISPO는 같은 토큰의 가중치를 ${(1 + epsHigh).toFixed(1)}에서 자를 뿐, 업데이트 신호는 남긴다.`
          : 'Â < 0이면 확률이 내려간 토큰(r < 1−ε)이 Clip된다. CISPO는 실제 실험에서 하한을 두지 않았으므로 r이 작아져도 그대로 남는다.') +
        ' <span style="color:#888">(토큰 확률과 업데이트 모델은 설명용 예시)</span>';
    }
    render();
  }

  function init() { hero(); attention(); mixture(); cispo(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
