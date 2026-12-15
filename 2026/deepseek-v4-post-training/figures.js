/* Interactive figures for "DeepSeek-V4로 읽는 Post-Training".
   Each figure states whether its numbers are exact (formula applied to toy inputs / transcribed
   from the paper) or illustrative. */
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
  function band(x1, y1, x2, y2) { const mx = (x1 + x2) / 2; return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`; }
  function softmax(arr) { const m = Math.max(...arr); const ex = arr.map(v => Math.exp(v - m)); const z = ex.reduce((a, b) => a + b, 0); return ex.map(v => v / z); }
  const sigmoid = x => 1 / (1 + Math.exp(-x));
  function tex(str) {
    if (window.katex) { try { return katex.renderToString(str, { throwOnError: false }); } catch (e) {} }
    return str;
  }
  function slider(parent, label, min, max, step, val, onInput, fmtv) {
    const wrap = h('label', { class: 'viz-slider' }, parent);
    h('span', { class: 'viz-label' }, wrap, label);
    const inp = h('input', { type: 'range', min, max, step, value: val }, wrap);
    const out = h('span', { class: 'val' }, wrap);
    const f = fmtv || (v => v);
    const upd = () => { out.textContent = f(+inp.value); };
    inp.addEventListener('input', () => { upd(); onInput(+inp.value); });
    upd();
    return { inp, set(v) { inp.value = v; upd(); } };
  }
  function stat(parent, k) {
    const d = h('div', { class: 'stat' }, parent);
    h('div', { class: 'k' }, d, k);
    return h('div', { class: 'v' }, d);
  }

  /* ================================================================
     HERO: V3.2 vs V4 post-training pipeline
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const tg = h('div', { class: 'hero-toggle' }, root);
    const bV4 = h('button', { class: 'viz-btn active' }, tg, 'DeepSeek-V4');
    const bV32 = h('button', { class: 'viz-btn' }, tg, 'DeepSeek-V3.2');
    const W = 1000, H = 400;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const note = h('div', { class: 'viz-note', style: 'margin-top:8px' }, root);
    let mode = 'v4';
    bV4.onclick = () => { mode = 'v4'; bV4.classList.add('active'); bV32.classList.remove('active'); render(); };
    bV32.onclick = () => { mode = 'v32'; bV32.classList.add('active'); bV4.classList.remove('active'); render(); };

    const SP = {
      v4: [
        ['Math', '수학 Expert', '수학 문제와 규칙 기반 정답 검증으로 GRPO 학습. OPD 단계에서 학생이 수학 문제를 풀 때 주로 이 Teacher의 분포를 따라간다(논문이 직접 든 예).'],
        ['Code', '코딩 Expert', '테스트 케이스 실행 결과를 보상으로 사용. 프로그래밍 문맥에서는 이 Teacher의 logit이 학생을 끌어당긴다(논문이 직접 든 예).'],
        ['Agent', '에이전트 Expert', '도구 호출(DSML 스키마)과 샌드박스(DSec) 환경에서 RL. 1M 토큰 문맥의 긴 궤적을 다룬다.'],
        ['Hard-to-verify', 'GRM 기반 Expert', '정답 검증이 어려운 과제(글쓰기, 일반 대화 등)는 Rubric과 Generative Reward Model로 평가한다. Actor 자신이 GRM 역할도 한다.'],
        ['…', '그 밖의 Teacher', '논문은 &ldquo;10개 이상의 Teacher 모델&rdquo;을 사용했다고만 밝힌다. 도메인별·Reasoning 모드별(서로 다른 길이 패널티와 문맥 길이)로 Specialist를 따로 학습했다.']
      ],
      v32: [
        ['Math', '수학', ''], ['Programming', '프로그래밍', ''], ['Logical Reasoning', '일반 논리 추론', ''],
        ['General Agent', '일반 에이전트', ''], ['Agentic Coding', '에이전트 코딩', ''], ['Agentic Search', '에이전트 검색', ''],
        ['Writing · QA', '글쓰기·일반 QA', '']
      ]
    };
    const defaultNote = {
      v4: '<b>DeepSeek-V4</b>: 같은 Base에서 도메인별 Specialist를 SFT → GRPO로 따로 키운 뒤, 학생 모델이 <em>자기가 생성한</em> 궤적 위에서 10개 이상의 Teacher 분포를 동시에 따라가도록 학습한다(Multi-Teacher On-Policy Distillation). V3.2의 Mixed RL 단계가 이 OPD로 통째로 바뀌었다. 왼쪽 Specialist나 가운데 상자에 마우스를 올려 보자.',
      v32: '<b>DeepSeek-V3.2</b>: Specialist들이 만든 <em>데이터</em>로 최종 모델을 SFT(Specialist Distillation)한 뒤, 추론·에이전트·정렬 데이터를 한꺼번에 섞은 하나의 GRPO 단계(Mixed RL)로 마무리한다. 학생은 Teacher가 쓴 텍스트를 따라 쓰는 것(off-policy)에서 출발한다.'
    };

    function box(g, x, y, w, hh, fill, stroke, title, sub, tsize) {
      s('rect', { x, y, width: w, height: hh, rx: 7, fill, stroke, 'stroke-width': 1.3 }, g);
      s('text', { x: x + w / 2, y: y + (sub ? hh / 2 - 3 : hh / 2 + 4), 'text-anchor': 'middle', 'font-size': tsize || 13, 'font-weight': 700, fill: '#222' }, g, title);
      if (sub) s('text', { x: x + w / 2, y: y + hh / 2 + 13, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'rgba(0,0,0,0.55)' }, g, sub);
    }

    function render() {
      svg.innerHTML = '';
      note.innerHTML = defaultNote[mode];
      const sp = SP[mode];
      const n = sp.length;
      const top = 58, bot = 372;
      const rowY = i => top + (i + 0.5) * (bot - top) / n;
      const gB = s('g', {}, svg), gT = s('g', {}, svg);
      // column headers
      [['Pre-Training 결과', 75], ['① Specialist 학습', 340], ['② 하나로 합치기', 620], ['최종 모델', 895]].forEach(([t, x]) =>
        s('text', { x, y: 24, 'text-anchor': 'middle', 'font-size': 11, fill: 'rgba(0,0,0,0.45)', 'font-weight': 600, 'letter-spacing': '.04em' }, gT, t));
      // base
      box(gT, 15, 168, 120, 64, C.el, C.e, 'Base Model', mode === 'v4' ? 'V4-Pro / V4-Flash' : 'V3.2 Base');
      const rows = [];
      sp.forEach((d, i) => {
        const y = rowY(i);
        const p1 = s('path', { d: band(135, 200, 225, y), stroke: C.e, 'stroke-width': 5, fill: 'none', 'stroke-opacity': 0.35 }, gB);
        const g = s('g', { style: 'cursor:pointer' }, gT);
        const bh = Math.min(38, (bot - top) / n - 8);
        s('rect', { x: 225, y: y - bh / 2, width: 230, height: bh, rx: 6, fill: C.ml, stroke: C.m, 'stroke-width': 1.2 }, g);
        s('text', { x: 235, y: y + 4, 'font-size': 11.5, 'font-weight': 700, fill: '#222' }, g, d[0]);
        // SFT/GRPO chips
        const cx = 362;
        s('rect', { x: cx, y: y - 9, width: 34, height: 18, rx: 3, fill: '#fff', stroke: C.m }, g);
        s('text', { x: cx + 17, y: y + 4, 'text-anchor': 'middle', 'font-size': 10, fill: C.m, 'font-weight': 700 }, g, 'SFT');
        s('rect', { x: cx + 40, y: y - 9, width: 44, height: 18, rx: 3, fill: C.m }, g);
        s('text', { x: cx + 62, y: y + 4, 'text-anchor': 'middle', 'font-size': 10, fill: '#fff', 'font-weight': 700 }, g, 'GRPO');
        let p2;
        if (mode === 'v4') {
          p2 = s('path', { d: band(455, y, 540, 200), stroke: C.v, 'stroke-width': 6, fill: 'none', 'stroke-opacity': 0.4 }, gB);
        } else {
          p2 = s('path', { d: band(455, y, 540, 150), stroke: C.e, 'stroke-width': 3, 'stroke-dasharray': '5 4', fill: 'none', 'stroke-opacity': 0.7 }, gB);
        }
        rows.push([p1, p2, g]);
        g.addEventListener('mouseenter', () => {
          rows.forEach(([a, b, gg], j) => { const on = j === i; a.style.strokeOpacity = on ? 0.8 : 0.12; b.style.strokeOpacity = on ? 0.9 : 0.12; gg.style.opacity = on ? 1 : 0.45; });
          note.innerHTML = mode === 'v4' ? `<b>${d[1]}</b> — ${d[2]}` :
            `<b>${d[1]}</b> Specialist — V3.2는 글쓰기·일반 QA에 더해 여섯 개 전문 도메인(수학, 프로그래밍, 일반 논리 추론, 일반 에이전트, 에이전트 코딩, 에이전트 검색)의 Specialist를 대규모 RL로 학습하고, 이들이 <em>생성한 데이터</em>로 최종 체크포인트를 학습시켰다.`;
        });
        g.addEventListener('mouseleave', () => { rows.forEach(([a, b, gg]) => { a.style.strokeOpacity = ''; b.style.strokeOpacity = ''; gg.style.opacity = 1; }); note.innerHTML = defaultNote[mode]; });
      });

      if (mode === 'v4') {
        s('text', { x: 498, y: 52, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.v, 'font-weight': 700 }, gT, 'Teacher logits');
        const g = s('g', { style: 'cursor:pointer' }, gT);
        s('rect', { x: 540, y: 120, width: 170, height: 160, rx: 9, fill: C.al, stroke: C.a, 'stroke-width': 1.6 }, g);
        s('text', { x: 625, y: 150, 'text-anchor': 'middle', 'font-size': 13.5, 'font-weight': 700, fill: '#222' }, g, 'Multi-Teacher OPD');
        s('text', { x: 625, y: 178, 'text-anchor': 'middle', 'font-size': 12.5, fill: C.a, 'font-style': 'italic' }, g, 'Σᵢ wᵢ · KL(π_θ ‖ π_Eᵢ)');
        s('text', { x: 625, y: 204, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'rgba(0,0,0,0.6)' }, g, 'Reverse KL, full vocabulary');
        s('text', { x: 625, y: 221, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'rgba(0,0,0,0.6)' }, g, 'Teacher 10개 이상');
        s('text', { x: 625, y: 238, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'rgba(0,0,0,0.6)' }, g, '궤적은 학생이 생성');
        // on-policy loop
        s('path', { d: 'M625,280 C625,330 560,340 520,330', stroke: C.a, 'stroke-width': 2, 'stroke-dasharray': '4 3', fill: 'none', 'marker-end': 'url(#ah)' }, gB);
        s('text', { x: 556, y: 356, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.a, 'font-weight': 700 }, gT, '학생이 직접 생성한 궤적(on-policy)을');
        s('text', { x: 556, y: 370, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.a, 'font-weight': 700 }, gT, 'Teacher들이 채점');
        g.addEventListener('mouseenter', () => { note.innerHTML = '<b>Multi-Teacher OPD</b> — 학생 π<sub>θ</sub>가 프롬프트에 대해 스스로 답을 생성하면, 각 Teacher가 같은 궤적의 모든 위치에서 전체 어휘(|V| &gt; 100k)에 대한 분포를 낸다. 학생은 가중합 reverse KL을 줄이는 방향으로 학습한다. 수학 문맥에서는 수학 Teacher와, 코드 문맥에서는 코딩 Teacher와 가까워지는 식으로 &ldquo;어느 Teacher를 따를지&rdquo;가 자연스럽게 정해진다.'; });
        g.addEventListener('mouseleave', () => { note.innerHTML = defaultNote[mode]; });
        s('path', { d: band(710, 200, 790, 200), stroke: C.a, 'stroke-width': 7, fill: 'none', 'stroke-opacity': 0.45 }, gB);
      } else {
        s('text', { x: 498, y: 52, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.e, 'font-weight': 700 }, gT, '생성 데이터');
        const g1 = s('g', {}, gT);
        box(g1, 540, 118, 170, 64, '#fff', C.e, 'Specialist Distillation', 'Specialist 출력으로 SFT', 12.5);
        s('path', { d: 'M625,182 L625,214', stroke: '#888', 'stroke-width': 1.5, 'marker-end': 'url(#ah2)' }, gB);
        const g2 = s('g', {}, gT);
        box(g2, 540, 218, 170, 64, C.ml, C.m, 'Mixed RL (GRPO)', '추론+에이전트+정렬을 한 단계로', 12.5);
        s('path', { d: band(710, 250, 790, 200), stroke: C.m, 'stroke-width': 7, fill: 'none', 'stroke-opacity': 0.45 }, gB);
        s('text', { x: 625, y: 318, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'rgba(0,0,0,0.55)' }, gT, '규칙 기반 보상 + 길이 패널티 + 언어 일관성,');
        s('text', { x: 625, y: 333, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'rgba(0,0,0,0.55)' }, gT, '일반 과제는 Rubric 기반 GRM');
      }
      // arrow markers
      const defs = s('defs', {}, svg);
      const mk = (id, col) => { const m = s('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs); s('path', { d: 'M0,0 L10,5 L0,10 z', fill: col }, m); };
      mk('ah', C.a); mk('ah2', '#888');
      // final
      const fx = 790;
      s('rect', { x: fx, y: 118, width: 200, height: 164, rx: 9, fill: '#fff', stroke: '#333', 'stroke-width': 1.4 }, gT);
      s('text', { x: fx + 100, y: 146, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#222' }, gT, mode === 'v4' ? 'DeepSeek-V4' : 'DeepSeek-V3.2');
      s('text', { x: fx + 100, y: 163, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'rgba(0,0,0,0.55)' }, gT, mode === 'v4' ? 'Pro 1.6T / Flash 284B (MoE)' : '671B (MoE)');
      const modes = mode === 'v4' ? [['Non-think', 0.35], ['Think High', 0.65], ['Think Max', 1]] : [['Non-thinking', 0.4], ['Thinking', 0.85]];
      modes.forEach((m, i) => {
        const y = 178 + i * 31;
        s('rect', { x: fx + 18, y, width: 164, height: 24, rx: 4, fill: C.a, 'fill-opacity': 0.12 + 0.55 * m[1] }, gT);
        s('text', { x: fx + 100, y: y + 16, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 600, fill: m[1] > 0.6 ? '#fff' : '#222' }, gT, m[0]);
      });
    }
    render();
  }

  /* ================================================================
     GRPO: group-relative advantage (exact formula, illustrative rewards)
     ================================================================ */
  function grpo() {
    const root = document.getElementById('grpo-viz');
    if (!root) return;
    const G = 8;
    const PRE = {
      '3/8 정답': [1, 0, 0, 1, 0, 0, 1, 0],
      '1/8 정답': [0, 0, 0, 0, 1, 0, 0, 0],
      '7/8 정답': [1, 1, 1, 0, 1, 1, 1, 1],
      '모두 정답': [1, 1, 1, 1, 1, 1, 1, 1],
      '모두 오답': [0, 0, 0, 0, 0, 0, 0, 0],
      '연속 점수': [0.9, 0.35, 0.6, 0.1, 0.75, 0.5, 0.2, 0.95]
    };
    let r = PRE['3/8 정답'].slice(), v = 0.5;
    const ctl = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctl, '보상 예시');
    const btns = Object.keys(PRE).map(k => { const b = h('button', { class: 'viz-btn' + (k === '3/8 정답' ? ' active' : '') }, ctl, k); b.onclick = () => { r = PRE[k].slice(); btns.forEach(x => x.classList.remove('active')); b.classList.add('active'); render(); }; return b; });
    const ctl2 = h('div', { class: 'viz-controls' }, root);
    slider(ctl2, 'PPO Critic 추정치 V(q)', 0, 1, 0.01, v, x => { v = x; render(); }, x => x.toFixed(2));
    h('span', { class: 'viz-label', style: 'text-transform:none' }, ctl2, '· 답 카드를 클릭하면 보상이 0 ↔ 1로 바뀐다');
    const W = 940, H = 380;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const sr = h('div', { class: 'stat-row' }, root);
    const sMean = stat(sr, 'mean(r)'), sStd = stat(sr, 'std(r)'), sNZ = stat(sr, '신호가 있는 답');
    const note = h('div', { class: 'viz-note' }, root);

    function render() {
      svg.innerHTML = '';
      const mean = r.reduce((a, b) => a + b, 0) / G;
      const std = Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / G);
      const A = r.map(x => (std > 1e-9 ? (x - mean) / std : 0));
      const P = r.map(x => x - v);
      const x0 = 190, cw = (W - x0 - 10) / G;
      const rowLab = (y, t, sub, col) => { s('text', { x: 8, y, 'font-size': 12.5, 'font-weight': 700, fill: col || '#222' }, svg, t); if (sub) s('text', { x: 8, y: y + 15, 'font-size': 10.5, fill: 'rgba(0,0,0,0.5)' }, svg, sub); };
      // cards
      rowLab(34, '질문 q의 답 G = 8개', 'π_old에서 샘플링');
      // reward row
      rowLab(98, '보상 rᵢ', '규칙 기반 검증기');
      const rb = 140, rh = 60;
      s('line', { x1: x0, x2: W - 10, y1: rb, y2: rb, stroke: '#ccc' }, svg);
      s('line', { x1: x0, x2: W - 10, y1: rb - rh * mean, y2: rb - rh * mean, stroke: '#222', 'stroke-dasharray': '4 3' }, svg);
      s('text', { x: x0 - 6, y: rb - rh * mean + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: '#222' }, svg, 'mean');
      // GRPO row
      const ga = 230, gs = 26;
      rowLab(ga - 4, 'GRPO Âᵢ', '(rᵢ − mean) / std', C.a);
      s('line', { x1: x0, x2: W - 10, y1: ga, y2: ga, stroke: '#999' }, svg);
      // PPO row
      const pa = 330, ps = 40;
      rowLab(pa - 4, 'PPO식 rᵢ − V(q)', 'Critic이 기준선', C.m);
      s('line', { x1: x0, x2: W - 10, y1: pa, y2: pa, stroke: '#999' }, svg);
      for (let i = 0; i < G; i++) {
        const cx = x0 + i * cw + cw / 2;
        const g = s('g', { class: 'out' }, svg);
        const ok = r[i] >= 0.5;
        s('rect', { class: 'card', x: cx - 38, y: 14, width: 76, height: 34, rx: 5, fill: ok ? C.vl : C.kl, stroke: ok ? C.v : C.k }, g);
        s('text', { x: cx, y: 29, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 700, fill: '#222' }, g, 'o' + (i + 1));
        s('text', { x: cx, y: 42, 'text-anchor': 'middle', 'font-size': 10, fill: 'rgba(0,0,0,0.6)' }, g, r[i] === 1 ? '정답' : r[i] === 0 ? '오답' : '부분 점수');
        g.addEventListener('click', () => { r[i] = r[i] >= 0.5 ? 0 : 1; btns.forEach(x => x.classList.remove('active')); render(); });
        // reward bar
        s('rect', { x: cx - 14, y: rb - rh * r[i], width: 28, height: Math.max(0.5, rh * r[i]), fill: ok ? C.v : C.k, 'fill-opacity': 0.75 }, svg);
        s('text', { x: cx, y: rb + 14, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#444' }, svg, r[i].toFixed(2));
        // GRPO adv
        const a = Math.max(-3, Math.min(3, A[i]));
        s('rect', { x: cx - 14, y: a >= 0 ? ga - gs * a : ga, width: 28, height: Math.max(0.8, Math.abs(gs * a)), fill: C.a, 'fill-opacity': a >= 0 ? 0.85 : 0.4 }, svg);
        s('text', { x: cx + 18, y: a >= 0 ? ga - gs * a + 9 : ga + gs * Math.abs(a) - 2, 'font-size': 10.5, fill: C.a, 'font-weight': 700 }, svg, (A[i] >= 0 ? '+' : '') + A[i].toFixed(2));
        // PPO adv
        s('rect', { x: cx - 14, y: P[i] >= 0 ? pa - ps * P[i] : pa, width: 28, height: Math.max(0.8, Math.abs(ps * P[i])), fill: C.m, 'fill-opacity': P[i] >= 0 ? 0.85 : 0.4 }, svg);
        s('text', { x: cx + 18, y: P[i] >= 0 ? pa - ps * P[i] + 9 : pa + ps * Math.abs(P[i]) - 2, 'font-size': 10.5, fill: C.m, 'font-weight': 700 }, svg, (P[i] >= 0 ? '+' : '') + P[i].toFixed(2));
      }
      sMean.textContent = mean.toFixed(3);
      sStd.textContent = std.toFixed(3);
      const nz = A.filter(x => Math.abs(x) > 1e-9).length;
      sNZ.textContent = nz + ' / ' + G;
      const nOk = r.filter(x => x === 1).length;
      if (std < 1e-9) note.innerHTML = '<b>모든 답의 보상이 같다.</b> 그룹 평균이 곧 각 답의 보상이므로 GRPO의 Advantage는 전부 0이고, 이 질문은 정책을 전혀 움직이지 않는다. 너무 쉽거나 너무 어려운 질문은 학습 신호를 주지 못한다는 뜻이다. 반면 PPO식 Advantage는 Critic의 추정치가 얼마나 정확하냐에 따라 0이 아닐 수 있다.';
      else if (nOk === 1 && r.every(x => x === 0 || x === 1)) note.innerHTML = '<b>드문 정답</b>은 큰 양의 Advantage(+' + A[r.indexOf(1)].toFixed(2) + ')를 받는다. 여덟 번 중 한 번만 맞힌 풀이 경로를 강하게 강화하는 것이 GRPO가 추론 능력을 끌어올리는 핵심 메커니즘이다.';
      else note.innerHTML = 'GRPO의 기준선은 <b>같은 질문에 대한 다른 답들의 평균</b>이다. 별도의 Value Model이 필요 없고, 질문마다 난이도가 달라도 표준편차로 나누어 크기가 맞춰진다. PPO는 같은 역할을 정책과 비슷한 크기의 Critic 네트워크 V로 학습해야 한다. 슬라이더로 Critic 추정치를 바꿔 보면, 기준선이 틀릴수록 Advantage가 한쪽으로 쏠리는 것을 볼 수 있다.';
    }
    render();
  }

  /* ================================================================
     DPO: loss as a function of the implicit reward margin (exact)
     ================================================================ */
  function dpo() {
    const root = document.getElementById('dpo-viz');
    if (!root) return;
    let dw = 0.4, dl = -0.2, beta = 0.1;
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', {}, wrap), right = h('div', {}, wrap);
    const ctl = h('div', { class: 'viz-controls', style: 'flex-direction:column;align-items:flex-start' }, right);
    slider(ctl, '선호된 답 y_w의 log π_θ/π_ref', -3, 3, 0.05, dw, x => { dw = x; render(); }, x => (x >= 0 ? '+' : '') + x.toFixed(2));
    slider(ctl, '거절된 답 y_l의 log π_θ/π_ref', -3, 3, 0.05, dl, x => { dl = x; render(); }, x => (x >= 0 ? '+' : '') + x.toFixed(2));
    slider(ctl, 'β', 0.02, 1, 0.01, beta, x => { beta = x; render(); }, x => x.toFixed(2));
    const sr = h('div', { class: 'stat-row' }, right);
    const sRw = stat(sr, 'r̂(y_w) = β·log 비율'), sRl = stat(sr, 'r̂(y_l)'), sP = stat(sr, 'P(y_w ≻ y_l)'), sL = stat(sr, 'Loss'), sG = stat(sr, '그래디언트 가중치');
    [sRw, sRl, sP, sL, sG].forEach(x => x.classList.add('small'));
    const note = h('div', { class: 'viz-note' }, right);
    const W = 520, H = 320, x0 = 50, x1 = 500, y0 = 280, y1 = 20;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, left);
    const M = 6, LMAX = 3;
    const X = m => x0 + (m + M) / (2 * M) * (x1 - x0);
    const Y = l => y0 - Math.min(l, LMAX) / LMAX * (y0 - y1);
    function render() {
      svg.innerHTML = '';
      for (let t = -6; t <= 6; t += 2) { s('line', { x1: X(t), x2: X(t), y1: y1, y2: y0, stroke: '#f0f0f0' }, svg); s('text', { x: X(t), y: y0 + 15, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#777' }, svg, t); }
      for (let l = 0; l <= 3; l++) { s('line', { x1: x0, x2: x1, y1: Y(l), y2: Y(l), stroke: '#f0f0f0' }, svg); s('text', { x: x0 - 6, y: Y(l) + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: '#777' }, svg, l); }
      s('line', { x1: X(0), x2: X(0), y1, y2: y0, stroke: '#bbb' }, svg);
      s('text', { x: (x0 + x1) / 2, y: H - 2, 'text-anchor': 'middle', 'font-size': 11, fill: '#555' }, svg, '로그 비율의 차이  log π_θ/π_ref(y_w) − log π_θ/π_ref(y_l)');
      s('text', { x: 12, y: 150, 'font-size': 11, fill: '#555', transform: 'rotate(-90 12 150)', 'text-anchor': 'middle' }, svg, 'DPO Loss');
      [[0.1, '#d9d0f2'], [0.5, '#b7a6e6'], [beta, C.a]].forEach(([b, col], k) => {
        let d = '';
        for (let i = 0; i <= 200; i++) { const m = -M + 2 * M * i / 200; const l = -Math.log(sigmoid(b * m)); d += (i ? 'L' : 'M') + X(m).toFixed(1) + ',' + Y(l).toFixed(1); }
        s('path', { d, fill: 'none', stroke: col, 'stroke-width': k === 2 ? 2.5 : 1.3 }, svg);
        if (k < 2) s('text', { x: X(-5.8), y: Y(-Math.log(sigmoid(b * -5.8))) - 5, 'font-size': 10, fill: '#9a8cc9' }, svg, 'β=' + b);
      });
      const m = dw - dl, l = -Math.log(sigmoid(beta * m));
      s('circle', { cx: X(Math.max(-M, Math.min(M, m))), cy: Y(l), r: 6, fill: C.a, stroke: '#fff', 'stroke-width': 2 }, svg);
      sRw.textContent = (beta * dw).toFixed(3);
      sRl.textContent = (beta * dl).toFixed(3);
      sP.textContent = (100 * sigmoid(beta * m)).toFixed(1) + '%';
      sL.textContent = l.toFixed(3);
      sG.textContent = sigmoid(-beta * m).toFixed(3);
      note.innerHTML = m < 0 ? '현재 모델은 <b>거절된 답을 기준 모델보다 더 선호</b>하고 있다(차이 &lt; 0). Loss가 크고 그래디언트 가중치 σ(r̂<sub>l</sub> − r̂<sub>w</sub>)도 커서, 이런 쌍에서 가장 크게 배운다.'
        : 'Loss는 선호된 답과 거절된 답의 <b>암묵적 보상 차이</b>에만 의존한다. 차이가 커질수록 가중치가 0으로 줄어들어 이미 잘 구분하는 쌍에서는 더 배우지 않는다. β가 클수록 같은 로그 비율 차이에도 곡선이 가팔라지며, β는 기준 모델에서 얼마나 멀어져도 되는지를 정하는 KL 제약의 세기다.';
    }
    render();
  }

  /* ================================================================
     KL: forward vs reverse KL fit of a Gaussian to a bimodal target (exact numerics)
     ================================================================ */
  function kl() {
    const root = document.getElementById('kl-viz');
    if (!root) return;
    let d = 6, w = 0.5, mu = 3, sg = 2.5;
    const XS = [], N = 700, LO = -6, HI = 14;
    for (let i = 0; i < N; i++) XS.push(LO + (HI - LO) * i / (N - 1));
    const dx = (HI - LO) / (N - 1);
    const npdf = (x, m, s2) => Math.exp(-0.5 * ((x - m) / s2) ** 2) / (s2 * Math.sqrt(2 * Math.PI));
    const P = () => XS.map(x => w * npdf(x, 0, 0.9) + (1 - w) * npdf(x, d, 0.9));
    const Q = (m, s2) => XS.map(x => npdf(x, m, s2));
    const KLd = (a, b) => { let t = 0; for (let i = 0; i < N; i++) if (a[i] > 1e-300) t += a[i] * (Math.log(a[i]) - Math.log(Math.max(b[i], 1e-300))) * dx; return t; };
    const ctl = h('div', { class: 'viz-controls' }, root);
    const s1 = slider(ctl, 'μ', -4, 12, 0.05, mu, x => { mu = x; render(); }, x => x.toFixed(2));
    const s2 = slider(ctl, 'σ', 0.3, 5, 0.05, sg, x => { sg = x; render(); }, x => x.toFixed(2));
    const ctlB = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctlB, 'Teacher 분포');
    slider(ctlB, '봉우리 간격', 2, 10, 0.1, d, x => { d = x; render(); }, x => x.toFixed(1));
    slider(ctlB, '왼쪽 비중', 0.2, 0.8, 0.01, w, x => { w = x; render(); }, x => x.toFixed(2));
    const bF = h('button', { class: 'viz-btn' }, ctl, 'Forward KL 최소화');
    const bR = h('button', { class: 'viz-btn primary' }, ctl, 'Reverse KL 최소화');
    const W = 940, H = 260;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const sr = h('div', { class: 'stat-row' }, root);
    const sF = stat(sr, 'Forward KL(p ‖ q)'), sRv = stat(sr, 'Reverse KL(q ‖ p)');
    const note = h('div', { class: 'viz-note' }, root);
    bF.onclick = () => {
      // within the Gaussian family the forward-KL minimiser is moment matching (exact)
      const p = P(); let m1 = 0, m2 = 0; for (let i = 0; i < N; i++) { m1 += p[i] * XS[i] * dx; } for (let i = 0; i < N; i++) m2 += p[i] * (XS[i] - m1) ** 2 * dx;
      mu = m1; sg = Math.min(5, Math.sqrt(m2)); s1.set(mu); s2.set(sg); render('f');
    };
    bR.onclick = () => {
      const p = P(); let best = [Infinity, 0, 1];
      for (let m = -4; m <= 12; m += 0.1) for (let sd = 0.3; sd <= 5; sd += 0.05) { const v = KLd(Q(m, sd), p); if (v < best[0]) best = [v, m, sd]; }
      mu = best[1]; sg = best[2]; s1.set(mu); s2.set(sg); render('r');
    };
    function render(which) {
      svg.innerHTML = '';
      const p = P(), q = Q(mu, sg);
      const ymax = Math.max(...p, ...q.map(v => Math.min(v, 0.7))) * 1.1;
      const X = x => 30 + (x - LO) / (HI - LO) * (W - 50), Y = y => H - 30 - Math.min(y, ymax) / ymax * (H - 50);
      for (let t = -6; t <= 14; t += 2) s('text', { x: X(t), y: H - 12, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#888' }, svg, t);
      s('line', { x1: X(LO), x2: X(HI), y1: Y(0), y2: Y(0), stroke: '#ccc' }, svg);
      let dp = `M${X(LO)},${Y(0)}`; XS.forEach((x, i) => { dp += `L${X(x).toFixed(1)},${Y(p[i]).toFixed(1)}`; }); dp += `L${X(HI)},${Y(0)}Z`;
      s('path', { d: dp, fill: C.v, 'fill-opacity': 0.18, stroke: C.v, 'stroke-width': 1.5 }, svg);
      let dq = ''; XS.forEach((x, i) => { dq += (i ? 'L' : 'M') + X(x).toFixed(1) + ',' + Y(q[i]).toFixed(1); });
      s('path', { d: dq, fill: 'none', stroke: C.a, 'stroke-width': 2.5 }, svg);
      s('rect', { x: W - 230, y: 14, width: 12, height: 12, fill: C.v, 'fill-opacity': 0.35, stroke: C.v }, svg);
      s('text', { x: W - 212, y: 24, 'font-size': 11.5, fill: '#333' }, svg, 'Teacher p (두 봉우리)');
      s('line', { x1: W - 230, x2: W - 218, y1: 42, y2: 42, stroke: C.a, 'stroke-width': 2.5 }, svg);
      s('text', { x: W - 212, y: 46, 'font-size': 11.5, fill: '#333' }, svg, 'Student q = N(μ, σ²)');
      const f = KLd(p, q), rv = KLd(q, p);
      sF.textContent = f > 50 ? '> 50' : f.toFixed(3);
      sRv.textContent = rv > 50 ? '> 50' : rv.toFixed(3);
      if (which === 'f') note.innerHTML = '<b>Forward KL</b>을 최소화한 Gaussian은 p의 평균과 분산을 그대로 맞춘다(moment matching). 두 봉우리를 <em>모두 덮으려다</em> 그 사이, Teacher가 거의 확률을 주지 않는 골짜기에 가장 큰 확률을 둔다. 생성 모델에서는 이것이 Teacher라면 절대 내지 않을 문장을 만드는 원인이 된다.';
      else if (which === 'r') note.innerHTML = '<b>Reverse KL</b>을 최소화하면 학생은 한 봉우리를 골라 <em>그 안에 머문다</em>(mode-seeking). 다른 봉우리는 놓치지만, Teacher가 낮은 확률을 주는 영역에 확률을 두지 않으므로 생성 결과의 품질이 지켜진다. MiniLLM과 DeepSeek-V4의 OPD가 reverse KL을 쓰는 이유다.';
      else note.innerHTML = '두 버튼으로 각 KL을 최소화하는 Gaussian을 찾아보자(숫자 적분과 격자 탐색으로 정확히 계산). 표현력이 부족한 학생이 복잡한 Teacher를 흉내 낼 때, 어느 KL을 쓰느냐가 &ldquo;모두 덮기&rdquo;와 &ldquo;하나라도 제대로&rdquo; 사이의 선택이 된다.';
    }
    render();
  }

  /* ================================================================
     OPD: full-vocabulary reverse KL vs sampled token-level estimate (exact on a toy vocab)
     ================================================================ */
  function opd() {
    const root = document.getElementById('opd-viz');
    if (!root) return;
    const V = ['5', ' 5', 'five', '6', '4', '…'];
    const teacher = softmax([4.2, 2.6, 1.4, 0.4, 0.3, -0.5]);
    const STU = {
      '학습 초기': [1.2, 1.0, 0.4, 1.5, 1.1, 0.8],
      '중간': [3.0, 1.6, 0.9, 1.2, 0.8, 0.2],
      '거의 수렴': [4.0, 2.5, 1.2, 0.6, 0.5, -0.3]
    };
    let key = '학습 초기', samples = [];
    const r = rng(11);
    const ctl = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctl, 'Student 상태');
    const kb = Object.keys(STU).map(k => { const b = h('button', { class: 'viz-btn' + (k === key ? ' active' : '') }, ctl, k); b.onclick = () => { key = k; samples = []; kb.forEach(x => x.classList.remove('active')); b.classList.add('active'); render(); }; return b; });
    h('span', { style: 'width:14px' }, ctl);
    const b1 = h('button', { class: 'viz-btn primary' }, ctl, '토큰 1개 샘플');
    const b50 = h('button', { class: 'viz-btn primary' }, ctl, '50개 샘플');
    const b0 = h('button', { class: 'viz-btn' }, ctl, '초기화');
    const W = 940, H = 330;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const sr = h('div', { class: 'stat-row' }, root);
    const sEx = stat(sr, 'Full-vocab KL(π_θ ‖ π_E)'), sSd = stat(sr, '1-샘플 추정의 표준편차'), sN = stat(sr, '샘플 수'), sMean = stat(sr, '샘플 평균');
    const note = h('div', { class: 'viz-note' }, root);
    function draw(q) { const u = r(); let c = 0; for (let i = 0; i < q.length; i++) { c += q[i]; if (u <= c) return i; } return q.length - 1; }
    b1.onclick = () => { samples.push(draw(softmax(STU[key]))); render(); };
    b50.onclick = () => { const q = softmax(STU[key]); for (let i = 0; i < 50; i++) samples.push(draw(q)); render(); };
    b0.onclick = () => { samples = []; render(); };
    function render() {
      svg.innerHTML = '';
      const q = softmax(STU[key]), p = teacher;
      const lr = q.map((x, i) => Math.log(x / p[i]));
      const ex = q.reduce((a, x, i) => a + x * lr[i], 0);
      const m2 = q.reduce((a, x, i) => a + x * lr[i] * lr[i], 0);
      // bars
      const bx0 = 40, bw = 64, gap = 26, by = 170, bh = 130;
      s('text', { x: 10, y: 18, 'font-size': 12, 'font-weight': 700, fill: '#222' }, svg, '다음 토큰 분포: "2 + 3 ="');
      V.forEach((t, i) => {
        const x = bx0 + i * (bw + gap);
        s('rect', { x, y: by - bh * q[i], width: bw / 2 - 2, height: bh * q[i], fill: C.a, 'fill-opacity': 0.8 }, svg);
        s('rect', { x: x + bw / 2, y: by - bh * p[i], width: bw / 2 - 2, height: bh * p[i], fill: C.v, 'fill-opacity': 0.8 }, svg);
        s('text', { x: x + bw / 2, y: by + 16, 'text-anchor': 'middle', 'font-size': 12, 'font-family': 'Menlo, monospace', fill: '#222' }, svg, JSON.stringify(t));
        s('text', { x: x + bw / 2, y: by + 32, 'text-anchor': 'middle', 'font-size': 10.5, fill: lr[i] > 0 ? C.k : C.v, 'font-weight': 600 }, svg, (lr[i] >= 0 ? '+' : '') + lr[i].toFixed(2));
      });
      s('text', { x: bx0 - 6, y: by + 32, 'text-anchor': 'end', 'font-size': 10, fill: '#777' }, svg, 'log q/p');
      s('rect', { x: 10, y: 30, width: 10, height: 10, fill: C.a }, svg); s('text', { x: 24, y: 39, 'font-size': 11, fill: '#444' }, svg, 'Student π_θ');
      s('rect', { x: 110, y: 30, width: 10, height: 10, fill: C.v }, svg); s('text', { x: 124, y: 39, 'font-size': 11, fill: '#444' }, svg, 'Teacher π_E');
      // estimate strip
      const sx0 = 600, sx1 = 925, LO = -1.5, HI = 3;
      const SX = v => sx0 + (Math.max(LO, Math.min(HI, v)) - LO) / (HI - LO) * (sx1 - sx0);
      s('text', { x: sx0, y: 18, 'font-size': 12, 'font-weight': 700, fill: '#222' }, svg, '토큰 단위 추정치 log q(y)/p(y),  y ~ π_θ');
      const ay = 230;
      s('line', { x1: sx0, x2: sx1, y1: ay, y2: ay, stroke: '#999' }, svg);
      for (let t = -1; t <= 3; t++) { s('line', { x1: SX(t), x2: SX(t), y1: ay, y2: ay + 4, stroke: '#999' }, svg); s('text', { x: SX(t), y: ay + 17, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#777' }, svg, t); }
      // stacked dots per token value
      const cnt = {};
      samples.forEach(i => { cnt[i] = (cnt[i] || 0) + 1; });
      const order = lr.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
      Object.keys(cnt).forEach(i => {
        const c = cnt[i];
        const rank = order.indexOf(+i);
        for (let j = 0; j < c; j++) {
          const y = ay - 6 - j * 5;
          if (y < 40) break;
          s('circle', { cx: SX(lr[i]), cy: y, r: 2.4, fill: C.a, 'fill-opacity': 0.75 }, svg);
        }
        s('text', { x: SX(lr[i]), y: ay + 32 + (rank % 2) * 13, 'text-anchor': 'middle', 'font-size': 10, 'font-family': 'Menlo, monospace', fill: '#555' }, svg, JSON.stringify(V[i]));
      });
      s('line', { x1: SX(ex), x2: SX(ex), y1: 40, y2: ay, stroke: C.v, 'stroke-width': 2 }, svg);
      s('text', { x: SX(ex) + 4, y: 52, 'font-size': 10.5, fill: C.v, 'font-weight': 700 }, svg, '정확한 KL');
      let mean = NaN;
      if (samples.length) {
        mean = samples.reduce((a, i) => a + lr[i], 0) / samples.length;
        s('line', { x1: SX(mean), x2: SX(mean), y1: 64, y2: ay, stroke: C.a, 'stroke-width': 2, 'stroke-dasharray': '4 3' }, svg);
        s('text', { x: SX(mean) + 4, y: 74, 'font-size': 10.5, fill: C.a, 'font-weight': 700 }, svg, '샘플 평균');
      }
      sEx.textContent = ex.toFixed(4);
      sSd.textContent = Math.sqrt(Math.max(0, m2 - ex * ex)).toFixed(3);
      sN.textContent = samples.length;
      sMean.textContent = samples.length ? mean.toFixed(4) : '—';
      note.innerHTML = samples.length < 5
        ? '왼쪽 막대 아래 숫자가 각 토큰의 log(π<sub>θ</sub>/π<sub>E</sub>)다. 전체 어휘에 대해 π<sub>θ</sub>로 가중평균한 값이 정확한 reverse KL이고, 기존 OPD 구현들은 대신 <b>실제로 샘플된 토큰 하나</b>의 값만 사용한다(그 부호를 바꾼 것이 RL 프레임워크에 넣는 per-token Advantage). 샘플 버튼을 눌러 보자.'
        : '샘플 하나짜리 추정치는 평균적으로는 정확한 KL과 같지만(불편 추정), 어떤 토큰이 뽑히느냐에 따라 값이 크게 흔들리고 <b>음수</b>도 나온다. 표준편차가 KL 값 자체보다 큰 경우가 흔하다. DeepSeek-V4는 이 분산 때문에 학습이 불안정해진다고 보고, 매 위치에서 전체 어휘의 logit으로 KL을 정확히 계산한다.';
    }
    render();
  }

  /* ================================================================
     FP4: MXFP4 block quantization following Algorithm 1 of Rouhani et al. (exact)
     ================================================================ */
  function fp4() {
    const root = document.getElementById('fp4-viz');
    if (!root) return;
    const GRID = [0, 0.5, 1, 1.5, 2, 3, 4, 6];
    const EMAX = 2; // E2M1: 6 = 1.5 * 2^2
    let seed = 5, outlier = 0;
    const ctl = h('div', { class: 'viz-controls' }, root);
    const bN = h('button', { class: 'viz-btn primary' }, ctl, '새 블록 (32개 값)');
    slider(ctl, '이상치 크기', 0, 30, 0.5, outlier, x => { outlier = x; render(); }, x => (x === 0 ? '없음' : '×' + x.toFixed(1)));
    bN.onclick = () => { seed += 7; render(); };
    const W = 940, H = 300;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const sr = h('div', { class: 'stat-row' }, root);
    const sA = stat(sr, 'max |Vᵢ|'), sE = stat(sr, 'shared_exp'), sX = stat(sr, 'Scale X = 2^shared_exp'), sZ = stat(sr, '0으로 뭉개진 값'), sErr = stat(sr, '나머지 31개의 상대 RMS 오차');
    const note = h('div', { class: 'viz-note' }, root);
    function q4(x) {
      const a = Math.min(6, Math.abs(x)); let best = 0;
      for (const g of GRID) if (Math.abs(g - a) < Math.abs(best - a) - 1e-12) best = g;
      return Math.sign(x) * best;
    }
    function render() {
      svg.innerHTML = '';
      const r = rng(seed * 101 + 3);
      const V = []; for (let i = 0; i < 32; i++) V.push(0.02 * gauss(r));
      if (outlier > 0) V[13] = 0.02 * outlier * (V[13] >= 0 ? 1 : -1) * 2.2;
      const amax = Math.max(...V.map(Math.abs));
      const se = Math.floor(Math.log2(amax)) - EMAX;
      const X = Math.pow(2, se);
      const P = V.map(v => q4(v / X));
      const D = P.map(p => p * X);
      const imax = V.map(Math.abs).indexOf(amax);
      let num = 0, den = 0; V.forEach((v, i) => { if (i === imax) return; num += (v - D[i]) ** 2; den += v * v; });
      const zeros = P.filter((p, i) => p === 0 && V[i] !== 0).length;
      // chart
      const x0 = 50, x1 = 640, my = 150, hh = 120;
      const ymax = Math.max(amax, 6 * X) * 1.05;
      const Y = v => my - v / ymax * hh;
      s('line', { x1: x0, x2: x1, y1: my, y2: my, stroke: '#bbb' }, svg);
      // grid lines of representable values
      GRID.concat(GRID.slice(1).map(g => -g)).forEach(g => {
        s('line', { x1: x0, x2: x1, y1: Y(g * X), y2: Y(g * X), stroke: C.a, 'stroke-opacity': 0.13 }, svg);
      });
      s('text', { x: x0 - 6, y: Y(6 * X) + 4, 'text-anchor': 'end', 'font-size': 10, fill: C.a }, svg, '+6X');
      s('text', { x: x0 - 6, y: Y(-6 * X) + 4, 'text-anchor': 'end', 'font-size': 10, fill: C.a }, svg, '−6X');
      const cw = (x1 - x0) / 32;
      V.forEach((v, i) => {
        const cx = x0 + i * cw + cw / 2;
        s('rect', { x: cx - cw * 0.38, y: Math.min(Y(v), my), width: cw * 0.76, height: Math.max(0.5, Math.abs(Y(v) - my)), fill: C.e, 'fill-opacity': 0.45 }, svg);
        s('circle', { cx, cy: Y(D[i]), r: 3.2, fill: P[i] === 0 && v !== 0 ? C.k : C.a }, svg);
      });
      s('text', { x: x0, y: 18, 'font-size': 12, 'font-weight': 700, fill: '#222' }, svg, '1×32 블록: 원래 값(회색 막대)과 MXFP4로 저장된 값(점)');
      s('text', { x: x0, y: H - 8, 'font-size': 10.5, fill: '#777' }, svg, '빨간 점 = 0이 아니었는데 0으로 저장된 값.  보라색 가로선 = 이 블록에서 표현 가능한 값 (±{0, 0.5, 1, 1.5, 2, 3, 4, 6} × X)');
      // right: element grid
      const gx = 700;
      s('text', { x: gx, y: 18, 'font-size': 12, 'font-weight': 700, fill: '#222' }, svg, 'E2M1 원소 (4 bit)');
      GRID.forEach((g, i) => {
        const y = 40 + i * 28;
        const used = P.filter(p => Math.abs(p) === g).length;
        s('rect', { x: gx, y, width: 46, height: 22, rx: 3, fill: C.al, stroke: C.a, 'stroke-opacity': 0.4 }, svg);
        s('text', { x: gx + 23, y: y + 15, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: '#222' }, svg, '±' + g);
        s('rect', { x: gx + 54, y: y + 4, width: used * 5, height: 14, fill: C.a, 'fill-opacity': 0.7 }, svg);
        s('text', { x: gx + 58 + used * 5, y: y + 15, 'font-size': 10.5, fill: '#555' }, svg, used + '개');
      });
      sA.textContent = amax.toFixed(4);
      sE.textContent = se;
      sX.textContent = X < 0.01 ? X.toExponential(2) : X.toFixed(4);
      sZ.textContent = zeros + ' / 32';
      sErr.textContent = (100 * Math.sqrt(num / den)).toFixed(1) + '%';
      note.innerHTML = outlier > 0
        ? '블록에 <b>이상치</b> 하나가 들어오면 공유 지수가 그 값에 맞춰 커지고, 나머지 31개 값은 상대적으로 너무 작아져 0이나 ±0.5X 근처로 뭉개진다. 블록을 32개로 잘게 나누는 이유가 이것이다. 이상치의 피해가 블록 하나에 갇힌다.'
        : '블록의 최댓값으로 공유 지수 shared_exp = ⌊log₂ max|Vᵢ|⌋ − 2 를 정하고(2는 E2M1의 최대 지수), 각 값을 X로 나눈 뒤 가장 가까운 E2M1 값으로 반올림한다. 6을 넘는 값은 ±6으로 자른다. 원소당 4 bit에 블록당 8 bit 스케일(E8M0) 하나가 붙어, 평균 4.25 bit/원소가 된다.';
    }
    render();
  }

  /* ================================================================
     WAL: length bias from regenerating preempted rollouts (model: Poisson preemption)
     ================================================================ */
  function wal() {
    const root = document.getElementById('wal-viz');
    if (!root) return;
    let M = 8; // mean thousand tokens between preemptions
    const ctl = h('div', { class: 'viz-controls' }, root);
    slider(ctl, '선점 사이 평균 간격', 2, 64, 1, M, x => { M = x; render(); }, x => x + 'K 토큰');
    const W = 940, H = 250;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const sr = h('div', { class: 'stat-row' }, root);
    const sT = stat(sr, 'WAL: 평균 응답 길이'), sB = stat(sr, '처음부터 재생성: 평균 길이'), sD = stat(sr, '길이 편향');
    const note = h('div', { class: 'viz-note' }, root);
    // policy's true length distribution: log-normal mixture over 0.5K..64K tokens (illustrative)
    const L = [], N = 160; for (let i = 0; i < N; i++) L.push(0.5 * Math.pow(128, i / (N - 1)));
    const ln = (x, m, s2) => Math.exp(-0.5 * ((Math.log(x) - m) / s2) ** 2) / x;
    const base = L.map(x => 0.55 * ln(x, Math.log(3), 0.6) + 0.45 * ln(x, Math.log(18), 0.5));
    function render() {
      svg.innerHTML = '';
      // weights per bin in log space: p(L)·L·dlogL
      const pt = base.map((p, i) => p * L[i]);
      const zt = pt.reduce((a, b) => a + b, 0); const t = pt.map(v => v / zt);
      const pb = t.map((p, i) => p * Math.exp(-L[i] / M));
      const zb = pb.reduce((a, b) => a + b, 0); const b = pb.map(v => v / zb);
      const mt = t.reduce((a, p, i) => a + p * L[i], 0), mb = b.reduce((a, p, i) => a + p * L[i], 0);
      const x0 = 50, x1 = W - 20, y0 = H - 40, y1 = 20;
      const X = x => x0 + Math.log(x / 0.5) / Math.log(128) * (x1 - x0);
      const ymax = Math.max(...t, ...b) * 1.1;
      const Y = v => y0 - v / ymax * (y0 - y1);
      [0.5, 1, 2, 4, 8, 16, 32, 64].forEach(v => { s('line', { x1: X(v), x2: X(v), y1, y2: y0, stroke: '#f0f0f0' }, svg); s('text', { x: X(v), y: y0 + 15, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#777' }, svg, v + 'K'); });
      s('text', { x: (x0 + x1) / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: '#555' }, svg, '응답 길이 (토큰, 로그 축)');
      const path = (arr, col, fillOp, dash) => {
        let d = `M${X(L[0])},${y0}`; arr.forEach((v, i) => { d += `L${X(L[i]).toFixed(1)},${Y(v).toFixed(1)}`; }); d += `L${X(L[N - 1])},${y0}Z`;
        s('path', { d, fill: col, 'fill-opacity': fillOp, stroke: col, 'stroke-width': 2, 'stroke-dasharray': dash || '' }, svg);
      };
      path(t, C.v, 0.15);
      path(b, C.k, 0.12, '5 3');
      s('line', { x1: X(mt), x2: X(mt), y1, y2: y0, stroke: C.v, 'stroke-width': 1.5 }, svg);
      s('line', { x1: X(mb), x2: X(mb), y1, y2: y0, stroke: C.k, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, svg);
      s('rect', { x: W - 300, y: 18, width: 12, height: 12, fill: C.v, 'fill-opacity': 0.35, stroke: C.v }, svg);
      s('text', { x: W - 282, y: 28, 'font-size': 11.5, fill: '#333' }, svg, '정책의 실제 길이 분포 (WAL로 이어 쓰기)');
      s('rect', { x: W - 300, y: 38, width: 12, height: 12, fill: C.k, 'fill-opacity': 0.3, stroke: C.k }, svg);
      s('text', { x: W - 282, y: 48, 'font-size': 11.5, fill: '#333' }, svg, '선점된 요청을 처음부터 재생성');
      sT.textContent = mt.toFixed(1) + 'K';
      sB.textContent = mb.toFixed(1) + 'K';
      sD.textContent = '−' + (100 * (1 - mb / mt)).toFixed(0) + '%';
      note.innerHTML = '선점이 무작위로(평균 ' + M + 'K 토큰마다) 일어난다고 하자. 길이 L인 응답이 한 번에 끝까지 살아남을 확률은 exp(−L/' + M + 'K)이므로, 중단된 요청을 버리고 새로 뽑으면 최종적으로 모이는 응답은 그만큼 짧은 쪽으로 기운다. 이 편향된 데이터로 RL을 하면 모델이 짧은 답을 선호하도록 학습된다. 토큰 단위 WAL은 중단 지점부터 이어 써서 분포를 그대로 보존한다. (길이 분포는 예시 값)';
    }
    render();
  }

  /* ================================================================
     Benchmarks: DeepSeek-V4 Table 7 (transcribed from the paper)
     ================================================================ */
  function bench() {
    const root = document.getElementById('bench-viz');
    if (!root) return;
    // [name, metric, group, Flash NT, High, Max, Pro NT, High, Max]
    const T = [
      ['MMLU-Pro', 'EM', 'K', 83.0, 86.4, 86.2, 82.9, 87.1, 87.5],
      ['SimpleQA-Verified', 'Pass@1', 'K', 23.1, 28.9, 34.1, 45.0, 46.2, 57.9],
      ['Chinese-SimpleQA', 'Pass@1', 'K', 71.5, 73.2, 78.9, 75.8, 77.7, 84.4],
      ['GPQA Diamond', 'Pass@1', 'K', 71.2, 87.4, 88.1, 72.9, 89.1, 90.1],
      ['HLE', 'Pass@1', 'K', 8.1, 29.4, 34.8, 7.7, 34.5, 37.7],
      ['LiveCodeBench', 'Pass@1-COT', 'K', 55.2, 88.4, 91.6, 56.8, 89.8, 93.5],
      ['Codeforces', 'Rating', 'K', null, 2816, 3052, null, 2919, 3206],
      ['HMMT 2026 Feb', 'Pass@1', 'K', 40.8, 91.9, 94.8, 31.7, 94.0, 95.2],
      ['IMOAnswerBench', 'Pass@1', 'K', 41.9, 85.1, 88.4, 35.3, 88.0, 89.8],
      ['Apex', 'Pass@1', 'K', 1.0, 19.1, 33.0, 0.4, 27.4, 38.3],
      ['Apex Shortlist', 'Pass@1', 'K', 9.3, 72.1, 85.7, 9.2, 85.5, 90.2],
      ['MRCR 1M', 'MMR', 'L', 37.5, 76.9, 78.7, 44.7, 83.3, 83.5],
      ['CorpusQA 1M', 'ACC', 'L', 15.5, 59.3, 60.5, 35.6, 56.5, 62.0],
      ['Terminal Bench 2.0', 'Acc', 'A', 49.1, 56.6, 56.9, 59.1, 63.3, 67.9],
      ['SWE Verified', 'Resolved', 'A', 73.7, 78.6, 79.0, 73.6, 79.4, 80.6],
      ['SWE Pro', 'Resolved', 'A', 49.1, 52.3, 52.6, 52.1, 54.4, 55.4],
      ['SWE Multilingual', 'Resolved', 'A', 69.7, 70.2, 73.3, 69.8, 74.1, 76.2],
      ['BrowseComp', 'Pass@1', 'A', null, 53.5, 73.2, null, 80.4, 83.4],
      ['HLE w/ tools', 'Pass@1', 'A', null, 40.3, 45.1, null, 44.7, 48.2],
      ['MCPAtlas Public', 'Pass@1', 'A', 64.0, 67.4, 69.0, 69.4, 74.2, 73.6],
      ['GDPval-AA', 'Elo', 'A', null, null, 1395, null, null, 1554],
      ['Toolathlon', 'Pass@1', 'A', 40.7, 43.5, 47.8, 46.3, 49.0, 51.8]
    ];
    const GN = { K: 'Knowledge & Reasoning', L: 'Long Context', A: 'Agentic' };
    let sel = 4;
    const wrap = h('div', { class: 'two-col' }, root);
    const left = h('div', {}, wrap), right = h('div', {}, wrap);
    const W = 540, H = 330;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, left);
    const list = h('div', { class: 'bench-list' }, right);
    const note = h('div', { class: 'viz-note' }, right);
    const btn = [];
    let g = '';
    T.forEach((row, i) => {
      if (row[2] !== g) { g = row[2]; h('div', { class: 'grp' }, list, GN[g]); }
      const b = h('button', { class: 'viz-btn' + (i === sel ? ' active' : '') }, list, row[0]);
      b.onclick = () => { sel = i; btn.forEach(x => x.classList.remove('active')); b.classList.add('active'); render(); };
      btn.push(b);
    });
    function render() {
      svg.innerHTML = '';
      const row = T[sel];
      const F = row.slice(3, 6), P = row.slice(6, 9);
      const vals = F.concat(P).filter(v => v !== null);
      const isRating = row[1] === 'Rating' || row[1] === 'Elo';
      let lo = isRating ? Math.floor(Math.min(...vals) / 100) * 100 - 100 : 0;
      let hi = isRating ? Math.ceil(Math.max(...vals) / 100) * 100 + 100 : 100;
      const x0 = 70, x1 = W - 70, y0 = H - 40, y1 = 30;
      const X = j => x0 + j * (x1 - x0) / 2;
      const Y = v => y0 - (v - lo) / (hi - lo) * (y0 - y1);
      const ticks = 5;
      for (let k = 0; k <= ticks; k++) { const v = lo + (hi - lo) * k / ticks; s('line', { x1: x0 - 10, x2: x1 + 10, y1: Y(v), y2: Y(v), stroke: '#f0f0f0' }, svg); s('text', { x: x0 - 16, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: '#888' }, svg, Math.round(v)); }
      ['Non-Think', 'High', 'Max'].forEach((m, j) => s('text', { x: X(j), y: y0 + 20, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: '#444' }, svg, m));
      s('text', { x: x0 - 40, y: 16, 'font-size': 12.5, 'font-weight': 700, fill: '#222' }, svg, row[0] + ' (' + row[1] + ')');
      [[F, '#b7a6e6', 'V4-Flash', 1], [P, C.a, 'V4-Pro', -1]].forEach(([arr, col, name, side]) => {
        let d = '', started = false;
        arr.forEach((v, j) => { if (v === null) return; d += (started ? 'L' : 'M') + X(j) + ',' + Y(v); started = true; });
        s('path', { d, fill: 'none', stroke: col, 'stroke-width': 3 }, svg);
        arr.forEach((v, j) => {
          if (v === null) return;
          s('circle', { cx: X(j), cy: Y(v), r: 5.5, fill: col, stroke: '#fff', 'stroke-width': 1.5 }, svg);
          const other = (side > 0 ? P : F)[j];
          const above = other === null ? side < 0 : v >= other;
          s('text', { x: X(j) + 10, y: Y(v) + (above ? -8 : 16), 'font-size': 11.5, 'font-weight': 700, fill: col }, svg, isRating ? v : v.toFixed(1));
        });
        const last = arr[2];
        if (last !== null) s('text', { x: X(2) + 14, y: Y(last) + (side < 0 ? -24 : 30), 'font-size': 11, fill: col, 'font-weight': 700 }, svg, name);
      });
      const gainF = (F[0] !== null && F[2] !== null) ? F[2] - F[0] : null, gainP = (P[0] !== null && P[2] !== null) ? P[2] - P[0] : null;
      let txt = `<b>${row[0]}</b> · ${GN[row[2]]}. `;
      if (gainP !== null) txt += `Non-Think → Max에서 Pro는 ${gainP >= 0 ? '+' : ''}${gainP.toFixed(1)}, Flash는 ${gainF >= 0 ? '+' : ''}${gainF.toFixed(1)}만큼 변한다. `;
      else txt += 'Non-Think 수치가 보고되지 않은 항목이다. ';
      const sizeGap = (P[2] !== null && F[2] !== null) ? P[2] - F[2] : null;
      if (gainP !== null && gainP > 30) txt += '추론 예산이 성능의 대부분을 결정하는 유형이다.';
      else if (gainP !== null && sizeGap !== null && sizeGap > gainP) txt += `Max 모드에서 Pro와 Flash의 차이(${sizeGap.toFixed(1)})가 추론 모드에 따른 차이보다 커서, 모델 크기(지식 용량)가 더 중요한 과제다.`;
      else if (gainP !== null && gainP < 10) txt += '추론 모드에 따른 차이가 비교적 작은 과제다.';
      note.innerHTML = txt;
    }
    render();
  }

  function init() { hero(); grpo(); dpo(); kl(); opd(); fp4(); wal(); bench(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
