/* Interactive figures for "Transcoder와 Attribution Graph".
   - hero / poem: node activations and output probabilities are the values reported in
     Lindsey et al. (2025), Figures 7, 9, 12. Graph layout is simplified.
   - toy graph: a hand-made toy "local replacement model"; weights are invented, but every
     edge, influence and score is computed exactly in the browser.
   - addition: a conceptual toy of the two parallel pathways (not Haiku's actual features). */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    q: '#4a7fe0', ql: '#dce7fb', k: '#e0605a', kl: '#fadcda', v: '#3c9a5f', vl: '#d5eedd',
    a: '#7d5bd0', al: '#ebe4fa', e: '#8d96a3', el: '#e9ecf0', m: '#c98a3c', ml: '#f6e7d3'
  };
  const BROWN = '#6b4a3a';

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
  function btnRow(parent, items, onClick, activeKey) {
    const row = h('div', { class: 'viz-controls' }, parent);
    const btns = {};
    items.forEach(([key, label]) => {
      const b = h('button', { class: 'viz-btn' + (key === activeKey ? ' active' : '') }, row, label);
      b.addEventListener('click', () => {
        Object.values(btns).forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        onClick(key);
      });
      btns[key] = b;
    });
    return row;
  }
  function vpath(x1, y1, x2, y2) {
    // vertical-ish edge from (x1,y1) [lower] up to (x2,y2) [upper]
    const my = (y1 + y2) / 2;
    return `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`;
  }
  const pct = v => (v < 1 && v > 0 ? v.toFixed(1) : Math.round(v)) + '%';

  /* ================================================================
     HERO: Dallas → Texas → Austin with the interventions of Fig. 7/9
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const N = {
      capital: { x: 175, y: 300, label: 'capital', desc: '“capital”이라는 단어와 “수도”라는 개념에 반응하는 피처 묶음 (여러 언어의 “수도” 피처 포함)' },
      state: { x: 345, y: 300, label: 'state', desc: '“state(주)”라는 단어에 반응하는 피처 묶음' },
      dallas: { x: 545, y: 300, label: 'Dallas', desc: '“Dallas” 토큰에 반응하는 입력 피처 묶음' },
      sayCap: { x: 300, y: 205, label: 'say a capital', desc: '어떤 수도의 이름을 출력하도록 밀어주는 출력 피처 묶음' },
      texas: { x: 545, y: 205, label: 'Texas', desc: '특정 도시가 아니라 텍사스주라는 개념 전반에 반응하는 피처 묶음 — 중간 단계' },
      sayAustin: { x: 545, y: 112, label: 'say Austin', desc: '“Austin” 토큰을 직접 끌어올리는 출력 피처 묶음' }
    };
    const E = [
      ['capital', 'sayCap'], ['state', 'sayCap'], ['dallas', 'texas'], ['state', 'texas', 0.35],
      ['sayCap', 'sayAustin'], ['texas', 'sayAustin'], ['dallas', 'sayAustin', 0.6, 'shortcut'],
      ['sayCap', 'OUT'], ['texas', 'OUT'], ['sayAustin', 'OUT']
    ];
    const MODES = [
      { key: 'base', label: '원래 프롬프트', iv: {}, acts: {}, outs: [['Austin', 98], ['austin', 0.2], ['the', 0.1], ['a', 0.1], ['not', 0.1]],
        note: '기준선. 모든 supernode의 활성을 100%로 둔다. 모델은 98% 확률로 <b>Austin</b>을 답한다.' },
      { key: 'dallas', label: 'Dallas 억제', iv: { dallas: '−2×' }, acts: { texas: 0, sayCap: 88, sayAustin: 2, capital: 100, state: 99 },
        outs: [['Albany', 34], ['Sacramento', 33], ['Springfield', 3], ['not', 3]],
        note: '“Dallas”를 끄면 <b>Texas</b>와 <b>say Austin</b>이 꺼지지만 <b>say a capital</b>은 거의 그대로다. 모델은 여전히 “어떤 주의 수도”를 말하려 하므로 다른 주도(Albany, Sacramento)를 답한다.' },
      { key: 'texas', label: 'Texas 억제', iv: { texas: '−2×' }, acts: { sayAustin: 21, sayCap: 100, capital: 101, state: 101, dallas: 100 },
        outs: [['␣', 11], ['located', 8], ['not', 7], ['Austin', 6], ['a', 6]],
        note: '중간 단계인 <b>Texas</b>를 억제하면 <b>say Austin</b>이 21%로 떨어지고 Austin의 확률은 6%가 된다. 1위(11%)는 원문 그림에 빈칸으로 표시된 토큰이다(␣로 표기). 중간 단계가 실제로 답에 쓰이고 있다는 증거다.' },
      { key: 'capital', label: 'capital 억제', iv: { capital: '−2×' }, acts: { sayCap: 5, texas: 67, sayAustin: 0, state: 90, dallas: 93 },
        outs: [['Texas', 66], ['the', 6], ['larger', 3], ['called', 2], ['known', 2]],
        note: '“capital”을 끄면 <b>say a capital</b>이 5%로 꺼진다. 모델은 이제 “Dallas를 포함하는 주는…”이라는 질문으로 읽고 <b>Texas</b>를 답한다.' },
      { key: 'sayCap', label: 'say a capital 억제', iv: { sayCap: '−2×' }, acts: { sayAustin: 18, texas: 91, capital: 100, state: 100, dallas: 100 },
        outs: [['Texas', 76], ['located', 4], ['Houston', 3], ['Austin', 1], ['a', 1]],
        note: '<b>say a capital</b>을 억제하면 Texas 피처는 살아 있지만(91%) 수도를 말하라는 압력이 사라져, 수도가 아닌 답(Texas, Houston)이 나온다.' },
      { key: 'state', label: 'state 억제', iv: { state: '−2×' }, acts: { sayAustin: 41, sayCap: 76, texas: 64, capital: 96, dallas: 95 },
        outs: [['Austin', 91], ['the', 1], ['Texas', 1], ['not', 0.6], ['a', 0.5]],
        note: '“state”의 기여는 부분적이다. 하위 노드들이 줄어들지만 답은 여전히 Austin(91%)이다.' },
      { key: 'ca', label: 'Texas → California 교체', iv: { texas: '−2×' }, inj: ['California', '+2×', 'say Sacramento'],
        acts: { sayAustin: 0, sayCap: 91 },
        outs: [['Sacramento', 97], ['not', 0.4], ['the', 0.3]],
        note: '“Oakland” 프롬프트에서 찾은 <b>California</b> 피처를 주입하고 Texas를 억제하면, 같은 Dallas 프롬프트에서 모델이 <b>Sacramento</b>를 답한다.' },
      { key: 'ga', label: 'Texas → Georgia 교체', iv: { texas: '−2×' }, inj: ['Georgia', '+2×', 'say Atlanta'],
        acts: { sayAustin: 0, sayCap: 78 },
        outs: [['Atlanta', 78], ['Sacramento', 2], ['Albany', 2], ['Columbia', 1], ['not', 1]],
        note: '“Savannah” 프롬프트의 <b>Georgia</b> 피처로 교체하면 <b>Atlanta</b>가 나온다.' },
      { key: 'cn', label: 'Texas → China 교체', iv: { texas: '−2×' }, inj: ['China', '+8×', 'say Beijing'],
        acts: { sayAustin: 0, sayCap: 59 },
        outs: [['Beijing', 66], ['located', 5], ['not', 3], ['in', 2]],
        note: '미국의 주가 아닌 개념(China)은 훨씬 강하게(+8×) 주입해야 출력이 바뀐다. 원 논문은 이런 피처가 원래 회로에 덜 “자연스럽게” 들어맞기 때문일 수 있다고 본다.' }
    ];
    const W = 1000, H = 400;
    let mode = MODES[0];
    btnRow(root, MODES.map(m => [m.key, m.label]), k => { mode = MODES.find(m => m.key === k); render(); }, 'base');
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const note = h('div', { class: 'viz-note', style: 'margin-top:8px' }, root);
    const T = tip(root);

    const toks = [['Fact: the', 60], ['capital', 175], ['of the', 258], ['state', 345], ['containing', 440], ['Dallas', 545], ['is', 618]];
    function render() {
      svg.innerHTML = '';
      // prompt strip
      s('rect', { x: 20, y: 352, width: 630, height: 30, fill: '#f4f2ec', stroke: '#d9d4c7' }, svg);
      toks.forEach(([t, x]) => {
        const hl = ['capital', 'state', 'Dallas'].includes(t);
        if (hl) s('rect', { x: x - 38, y: 352, width: 76, height: 30, fill: '#e6e0d2' }, svg);
        s('text', { x, y: 372, 'text-anchor': 'middle', 'font-size': 13, 'font-family': 'Menlo, monospace', fill: '#333' }, svg, t);
      });
      s('text', { x: 20, y: 344, 'font-size': 10, fill: C.m, 'font-weight': 600 }, svg, 'INPUT TOKENS');
      // output strip
      const top = mode.outs[0][0];
      s('rect', { x: 20, y: 18, width: 630, height: 30, fill: '#f4f2ec', stroke: '#d9d4c7' }, svg);
      s('text', { x: 300, y: 38, 'text-anchor': 'middle', 'font-size': 12.5, 'font-family': 'Menlo, monospace', fill: '#555' }, svg, 'Fact: the capital of the state containing Dallas is');
      s('rect', { x: 560, y: 18, width: 90, height: 30, fill: '#e6e0d2' }, svg);
      s('text', { x: 605, y: 38, 'text-anchor': 'middle', 'font-size': 13, 'font-family': 'Menlo, monospace', 'font-weight': 700, fill: top === 'Austin' ? '#222' : C.k }, svg, top);
      const act = k => (mode.iv[k] ? 0 : (mode.acts[k] === undefined ? 100 : mode.acts[k]));
      const gE = s('g', {}, svg), gN = s('g', {}, svg);
      const OUT = { x: 605, y: 48 };
      const nodeOf = k => (k === 'OUT' ? OUT : (N[k] || INJ[k]));
      const INJ = {};
      if (mode.inj) {
        INJ.inj = { x: 690, y: 205, label: mode.inj[0] };
        INJ.injSay = { x: 690, y: 112, label: mode.inj[2] };
      }
      const edges = E.slice();
      if (mode.inj) edges.push(['inj', 'injSay'], ['injSay', 'OUT'], ['sayCap', 'injSay', 0.6], ['inj', 'OUT', 0.6]);
      edges.forEach(([a, b, wgt, kind]) => {
        const A = nodeOf(a), B = nodeOf(b);
        const srcAct = a === 'inj' || a === 'injSay' ? 100 : act(a);
        const dstAct = b === 'OUT' ? 100 : (b === 'inj' || b === 'injSay' ? 100 : act(b));
        const live = Math.min(srcAct, 100) / 100;
        const y1 = A.y - 16, y2 = B.y + (b === 'OUT' ? 2 : 18);
        let x1 = A.x, x2 = B.x;
        if (kind === 'shortcut') { x1 = A.x - 32; x2 = B.x - 32; }
        if (b === 'OUT') x2 = B.x + (a === 'sayCap' ? -30 : a === 'texas' ? 25 : a === 'inj' ? 40 : a === 'injSay' ? 35 : 0);
        const injected = a === 'inj' || a === 'injSay';
        const p = s('path', {
          d: vpath(x1, y1, x2, y2), fill: 'none',
          stroke: injected ? C.m : BROWN, 'stroke-width': 1.5 + 3.5 * (wgt || 1) * live,
          'stroke-opacity': 0.12 + 0.7 * live, 'stroke-dasharray': kind === 'shortcut' ? '5 4' : null
        }, gE);
        p.addEventListener('mousemove', ev => T.show(ev, kind === 'shortcut' ? 'Dallas → say Austin “지름길” 엣지' : `${A.label || a} → ${b === 'OUT' ? '출력 logit' : B.label}`));
        p.addEventListener('mouseleave', T.hide);
        if (dstAct < 0) p.remove();
      });
      const drawNode = (k, n, injected) => {
        const a = injected ? null : act(k);
        const iv = injected ? (k === 'inj' ? mode.inj[1] : null) : mode.iv[k];
        const g = s('g', { style: 'cursor:default' }, gN);
        const w = Math.max(84, n.label.length * 7.6 + 22);
        const dim = !injected && !iv && a < 30;
        [6, 3, 0].forEach(off => s('rect', {
          x: n.x - w / 2 + off, y: n.y - 16 + off, width: w, height: 32, rx: 4,
          fill: injected ? '#fbe7d4' : (dim ? '#f5f3ee' : '#ece7dc'), stroke: injected ? C.m : (dim ? '#d8d3c8' : '#8f8579'), 'stroke-width': 1
        }, g));
        s('text', { x: n.x + 3, y: n.y + 7, 'text-anchor': 'middle', 'font-size': 13, fill: dim ? '#bbb' : '#222', 'font-weight': injected ? 700 : 500 }, g, n.label);
        if (iv) {
          const bw = 40;
          s('rect', { x: n.x - w / 2 - bw + 6, y: n.y - 11, width: bw, height: 20, rx: 10, fill: iv[0] === '+' ? C.m : '#d9661f' }, g);
          s('text', { x: n.x - w / 2 - bw / 2 + 6, y: n.y + 4, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#fff', 'font-weight': 700 }, g, iv);
        } else if (!injected) {
          s('text', { x: n.x - w / 2 - 4, y: n.y - 18, 'text-anchor': 'end', 'font-size': 11, fill: a === 100 ? '#999' : (a < 50 ? C.k : '#666'), 'font-weight': a === 100 ? 400 : 700 }, g, a + '%');
        }
        g.addEventListener('mousemove', ev => T.show(ev, injected ? `다른 프롬프트에서 찾은 피처를 주입 (${mode.inj[1]})` : `<b>${n.label}</b><br>${n.desc}<br>활성: ${iv ? '억제 ' + iv : a + '% (기준 대비)'}`));
        g.addEventListener('mouseleave', T.hide);
      };
      Object.keys(N).forEach(k => drawNode(k, N[k], false));
      Object.keys(INJ).forEach(k => drawNode(k, INJ[k], true));
      // outputs panel
      const ox = 770;
      s('text', { x: ox, y: 80, 'font-size': 11, fill: 'rgba(0,0,0,0.5)', 'font-weight': 600, 'letter-spacing': '.04em' }, svg, 'TOP OUTPUTS');
      mode.outs.forEach(([t, p], i) => {
        const y = 100 + i * 34;
        s('text', { x: ox + 92, y: y + 15, 'text-anchor': 'end', 'font-size': 13, 'font-family': 'Menlo, monospace', fill: '#222', 'font-weight': i === 0 ? 700 : 400 }, svg, t);
        s('rect', { x: ox + 100, y: y + 2, width: 120, height: 18, fill: '#f1f1f1', rx: 2 }, svg);
        s('rect', { x: ox + 100, y: y + 2, width: Math.max(1.5, 120 * p / 100), height: 18, fill: i === 0 ? C.a : '#b9a8e6', rx: 2 }, svg);
        s('text', { x: ox + 226, y: y + 15, 'font-size': 11.5, fill: '#444' }, svg, pct(p));
      });
      s('text', { x: ox, y: 300, 'font-size': 10.5, fill: 'rgba(0,0,0,0.45)' }, svg, '노드 옆 % = 기준 대비 활성 비율');
      s('text', { x: ox, y: 316, 'font-size': 10.5, fill: 'rgba(0,0,0,0.45)' }, svg, '−2× = 원래 활성의 −2배로 고정(억제)');
      if (mode.inj) s('text', { x: ox, y: 332, 'font-size': 10.5, fill: 'rgba(0,0,0,0.45)' }, svg, '교체 실험의 입력 노드는 원문에서 99–108%');
      note.innerHTML = mode.note;
    }
    render();
  }

  /* ================================================================
     ARCH: MLP vs per-layer transcoder vs cross-layer transcoder
     ================================================================ */
  function arch() {
    const root = document.getElementById('arch-viz');
    if (!root) return;
    const MODES = [['mlp', '원래 MLP'], ['plt', 'Per-Layer Transcoder'], ['clt', 'Cross-Layer Transcoder']];
    let mode = 'clt', hover = null;
    btnRow(root, MODES, k => { mode = k; hover = null; render(); }, mode);
    const wrap = h('div', { class: 'arch-wrap' }, root);
    const svg = s('svg', { viewBox: '0 0 520 390' }, wrap);
    const card = h('div', { class: 'info-card' }, wrap);
    const L = 3, ly = l => 320 - (l - 1) * 105; // layer centre y
    const RX = 70;
    function render() {
      svg.innerHTML = '';
      s('line', { x1: RX, x2: RX, y1: 368, y2: 18, stroke: '#9b9b9b', 'stroke-width': 4 }, svg);
      s('text', { x: RX, y: 12, 'text-anchor': 'middle', 'font-size': 11, fill: '#777' }, svg, 'Unembed');
      s('text', { x: RX, y: 378, 'text-anchor': 'middle', 'font-size': 11, fill: '#777' }, svg, 'Embedding');
      s('text', { x: RX - 16, y: 200, 'text-anchor': 'middle', 'font-size': 11, fill: '#888', transform: `rotate(-90 ${RX - 16} 200)` }, svg, 'Residual stream');
      for (let l = 1; l <= L; l++) {
        const y = ly(l), yin = y + 30, yout = y - 30;
        s('text', { x: 2, y: y + 4, 'font-size': 12, fill: '#666' }, svg, 'L' + l);
        const faded = mode !== 'mlp';
        // MLP block
        s('path', { d: `M${RX},${yin} L150,${yin} L150,${y + 16}`, fill: 'none', stroke: C.m, 'stroke-width': 2, 'stroke-opacity': faded ? 0.25 : 0.9 }, svg);
        s('rect', { x: 110, y: y - 16, width: 120, height: 32, rx: 5, fill: faded ? '#faf5ee' : C.ml, stroke: C.m, 'stroke-opacity': faded ? 0.35 : 1 }, svg);
        s('text', { x: 170, y: y + 5, 'text-anchor': 'middle', 'font-size': 13, fill: faded ? '#b89466' : '#7a5523', 'font-weight': 600 }, svg, faded ? 'MLP (재구성 대상)' : 'MLP neurons');
        // MLP output node
        s('path', { d: `M190,${y - 16} L190,${yout} L${RX},${yout}`, fill: 'none', stroke: C.m, 'stroke-width': 2, 'stroke-opacity': faded ? 0.25 : 0.9 }, svg);
        s('circle', { cx: RX, cy: yout, r: 9, fill: '#fff', stroke: '#888' }, svg);
        s('text', { x: RX, y: yout + 4, 'text-anchor': 'middle', 'font-size': 12, fill: '#666' }, svg, '+');
        if (mode !== 'mlp') s('circle', { cx: 190, cy: yout, r: 4.5, fill: C.m }, svg);
      }
      if (mode !== 'mlp') {
        for (let l = 1; l <= L; l++) {
          const y = ly(l), yin = y + 30;
          const on = hover === null || hover === l;
          const g = s('g', { style: 'cursor:pointer' }, svg);
          // read
          s('path', { d: `M${RX},${yin} L330,${yin} L330,${y + 13}`, fill: 'none', stroke: C.q, 'stroke-width': on ? 2.4 : 1.2, 'stroke-opacity': on ? 0.9 : 0.18 }, g);
          s('rect', { x: 300, y: y - 13, width: 190, height: 26, rx: 5, fill: on ? C.al : '#f7f5fc', stroke: C.a, 'stroke-opacity': on ? 1 : 0.3 }, g);
          s('text', { x: 308, y: y + 4.5, 'font-size': 12, fill: C.a, 'font-weight': 700, 'fill-opacity': on ? 1 : 0.4 }, g, mode === 'clt' ? 'CLT L' + l : 'TC L' + l);
          for (let i = 0; i < 5; i++) s('circle', { cx: 375 + i * 22, cy: y, r: 6.5, fill: i === (l + 1) % 5 ? C.a : '#fff', stroke: C.a, 'stroke-opacity': on ? 1 : 0.3, 'fill-opacity': on ? 1 : 0.3 }, g);
          // writes
          const targets = mode === 'clt' ? Array.from({ length: L - l + 1 }, (_, i) => l + i) : [l];
          targets.forEach((m, j) => {
            const yo = ly(m) - 30, x0 = 460 - j * 14;
            s('path', { d: `M${x0},${y - 13} C${x0},${yo - 6} ${x0},${yo} ${x0 - 20},${yo} L194,${yo}`, fill: 'none', stroke: C.m, 'stroke-width': on ? 2.2 : 1, 'stroke-opacity': on ? 0.85 : 0.15 }, g);
          });
          g.addEventListener('mouseenter', () => { hover = l; render(); });
          g.addEventListener('mouseleave', () => { hover = null; render(); });
        }
        s('text', { x: 300, y: 386, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#888' }, svg, '보라 상자에 마우스를 올리면 그 층 피처의 읽기/쓰기만 강조');
      }
      // legend
      const lg = [[C.q, '읽기 (encoder)'], [C.m, '쓰기 (→ MLP 출력)']];
      lg.forEach(([c, t], i) => { s('line', { x1: 150 + i * 150, x2: 174 + i * 150, y1: 22, y2: 22, stroke: c, 'stroke-width': 3 }, svg); s('text', { x: 180 + i * 150, y: 26, 'font-size': 12, fill: '#444' }, svg, t); });
      const nL = 18;
      card.innerHTML = {
        mlp: `<h5>원래 MLP</h5><div class="shape">입력 x<sup>ℓ</sup> → σ(W<sub>in</sub>x) → W<sub>out</sub> → 출력 y<sup>ℓ</sup></div><p>각 층의 MLP는 자기 층의 residual stream만 읽고, 그 결과를 같은 층에 더한다. 문제는 뉴런 하나가 여러 무관한 개념에 반응한다는 것(polysemanticity)이다. 뉴런 단위로 회로를 그리면 해석이 어렵고, 해석 가능한 SAE 피처를 쓰더라도 피처와 피처 사이에 비선형 MLP가 끼어 있어 연결을 깔끔하게 정의할 수 없다.</p>`,
        plt: `<h5>Per-Layer Transcoder (PLT)</h5><div class="shape">a<sup>ℓ</sup> = ReLU(W<sub>enc</sub><sup>ℓ</sup> x<sup>ℓ</sup>),&nbsp; ŷ<sup>ℓ</sup> = W<sub>dec</sub><sup>ℓ</sup> a<sup>ℓ</sup></div><p>층마다 넓고 희소한 MLP를 따로 두고, 원래 MLP의 <b>입력을 읽어 출력을 예측</b>하도록 학습한다. 피처의 출력은 그 층의 MLP 출력 재구성에만 쓰인다. 디코더 행렬은 층 수만큼, ${nL}층 모델이라면 ${nL}개다.</p>`,
        clt: `<h5>Cross-Layer Transcoder (CLT)</h5><div class="shape">ŷ<sup>ℓ</sup> = Σ<sub>ℓ′≤ℓ</sub> W<sub>dec</sub><sup>ℓ′→ℓ</sup> a<sup>ℓ′</sup></div><p>피처는 자기 층의 residual stream에서 <b>읽고</b>, 그 층과 <b>이후 모든 층</b>의 MLP 출력 재구성에 <b>쓴다</b>. 층 ℓ의 MLP 출력은 그보다 앞선 모든 층의 피처가 함께 만든다. ${nL}층이면 디코더 행렬이 ${nL}·${nL + 1}/2 = ${nL * (nL + 1) / 2}개로 늘지만, 여러 층에 걸쳐 같은 일을 반복하는 계산이 피처 하나로 합쳐져 그래프의 경로가 짧아진다.</p>`
      }[mode];
    }
    render();
  }

  /* ================================================================
     TOY: an exact local replacement model + attribution graph + pruning
     ================================================================ */
  function toy() {
    const root = document.getElementById('toy-viz');
    if (!root) return;
    const toks = ['Eiffel', 'Tower', 'is in'];
    const PX = [150, 380, 610];
    const NODES = [
      ['e0', 'emb', 0, 0, 'Eiffel'], ['e1', 'emb', 0, 1, 'Tower'], ['e2', 'emb', 0, 2, 'is in'],
      ['f1a', 'feat', 1, 0, '“Eiffel”'], ['f1b', 'feat', 1, 1, '“Tower”'], ['f1c', 'feat', 1, 2, '위치 질문'], ['f1d', 'feat', 1, 2, '전치사 in'],
      ['f2a', 'feat', 2, 2, '에펠탑'], ['f2b', 'feat', 2, 2, '장소를 말하라'], ['f2c', 'feat', 2, 1, '건축물'], ['f2d', 'feat', 2, 2, '관용구 in'],
      ['f3a', 'feat', 3, 2, 'say Paris'], ['f3b', 'feat', 3, 2, 'say France'],
      ['r1', 'err', 1, 2, 'err L1'], ['r2', 'err', 2, 2, 'err L2'], ['r3', 'err', 3, 2, 'err L3'],
      ['Paris', 'logit', 4, 2, 'Paris'], ['France', 'logit', 4, 2, 'France'], ['London', 'logit', 4, 2, 'London']
    ];
    const POS = {
      e0: [PX[0], 430], e1: [PX[1], 430], e2: [PX[2], 430],
      f1a: [PX[0], 345], f1b: [PX[1], 345], f1c: [PX[2] - 70, 345], f1d: [PX[2] + 70, 345],
      f2c: [PX[1], 255], f2a: [PX[2] - 70, 255], f2b: [PX[2] + 70, 255], f2d: [PX[2] + 200, 255],
      f3a: [PX[2] - 70, 165], f3b: [PX[2] + 70, 165],
      r1: [880, 345], r2: [880, 255], r3: [880, 165],
      Paris: [PX[2] - 110, 62], France: [PX[2] + 10, 62], London: [PX[2] + 130, 62]
    };
    const W0 = [
      ['e0', 'f1a', 1.2], ['e1', 'f1b', 1.1], ['e0', 'f1b', 0.3], ['e2', 'f1c', 0.9], ['e2', 'f1d', 0.8],
      ['f1a', 'f2a', 0.7], ['f1b', 'f2a', 0.8], ['f1b', 'f2c', 0.9], ['f1c', 'f2b', 1.0], ['f1d', 'f2b', 0.4],
      ['f1d', 'f2d', -0.6], ['f1c', 'f2d', 0.2], ['r1', 'f2d', 0.1], ['r1', 'f2a', 0.3], ['r1', 'f2b', 0.2],
      ['f2a', 'f3a', 0.9], ['f2a', 'f3b', 0.5], ['f2b', 'f3a', 0.6], ['f2b', 'f3b', 0.6], ['f2c', 'f3a', 0.3], ['f1a', 'f3a', 0.25],
      ['r2', 'f3a', 0.4], ['r2', 'f3b', 0.3],
      ['f3a', 'Paris', 1.2], ['f3b', 'France', 1.9], ['f2a', 'Paris', 0.5], ['f2b', 'London', 0.6], ['f2b', 'France', 0.3],
      ['f3a', 'London', -0.5], ['r3', 'Paris', 0.6], ['r3', 'London', 0.4], ['e2', 'France', 0.2]
    ];
    const ERR0 = { r1: 0.25, r2: 0.35, r3: 0.3 };
    const byId = {}; NODES.forEach(n => (byId[n[0]] = { id: n[0], type: n[1], layer: n[2], pos: n[3], label: n[4] }));

    let tau = 0.8, errScale = 1, hideP = false;
    const ctr = h('div', { class: 'viz-controls' }, root);
    const sl1 = h('label', { class: 'viz-slider' }, ctr, '<span class="viz-label">노드 pruning 임계값</span><input type="range" min="0.5" max="1" step="0.01" value="0.8"><span class="val">0.80</span>');
    const sl2 = h('label', { class: 'viz-slider' }, ctr, '<span class="viz-label">오차 크기 (CLT가 작을수록 ↑)</span><input type="range" min="0" max="3" step="0.05" value="1"><span class="val">1.00×</span>');
    const hb = h('button', { class: 'viz-btn' }, ctr, '잘린 노드 숨기기');
    sl1.querySelector('input').addEventListener('input', e => { tau = +e.target.value; sl1.querySelector('.val').textContent = tau.toFixed(2); render(); });
    sl2.querySelector('input').addEventListener('input', e => { errScale = +e.target.value; sl2.querySelector('.val').textContent = errScale.toFixed(2) + '×'; render(); });
    hb.addEventListener('click', () => { hideP = !hideP; hb.classList.toggle('active', hideP); render(); });
    const svg = s('svg', { viewBox: '0 0 1000 470' }, root);
    const stats = h('div', { class: 'toy-stats' }, root);
    const T = tip(root);

    function compute() {
      const act = {}, pre = {};
      const order = NODES.map(n => n[0]).sort((x, y) => byId[x].layer - byId[y].layer || (byId[y].type === 'err') - (byId[x].type === 'err'));
      order.forEach(id => {
        const n = byId[id];
        if (n.type === 'emb') { act[id] = 1; return; }
        if (n.type === 'err') { act[id] = ERR0[id] * errScale; return; }
        let p = 0;
        W0.forEach(([a, b, w]) => { if (b === id) p += act[a] * w; });
        pre[id] = p;
        act[id] = n.type === 'logit' ? p : Math.max(0, p);
      });
      const lg = ['Paris', 'France', 'London'];
      const mx = Math.max(...lg.map(k => act[k]));
      const z = lg.reduce((acc, k) => acc + Math.exp(act[k] - mx), 0);
      const prob = {}; lg.forEach(k => (prob[k] = Math.exp(act[k] - mx) / z));
      // active nodes = emb, err, active feats, logits
      const nodes = order.filter(id => { const t = byId[id].type; return t !== 'feat' || act[id] > 1e-9; });
      const edges = W0.filter(([a, b]) => nodes.includes(a) && nodes.includes(b) && act[a] > 0)
        .map(([a, b, w]) => ({ s: a, t: b, w, A: act[a] * w }));
      return { act, pre, prob, nodes, edges, lg };
    }
    function influence(nodes, edges, prob, noInput) {
      const idx = {}; nodes.forEach((n, i) => (idx[n] = i));
      const n = nodes.length;
      const A = Array.from({ length: n }, () => new Array(n).fill(0));
      edges.forEach(e => { if (noInput && noInput.has(e.t)) return; A[idx[e.t]][idx[e.s]] += Math.abs(e.A); });
      A.forEach(row => { const sum = row.reduce((a, b) => a + b, 0); if (sum > 0) for (let j = 0; j < n; j++) row[j] /= sum; });
      // B = A + A^2 + ... (graph is a DAG, so the series terminates)
      let P = A.map(r => r.slice()); const B = A.map(r => r.slice());
      for (let k = 0; k < 8; k++) {
        const Q = Array.from({ length: n }, () => new Array(n).fill(0));
        for (let i = 0; i < n; i++) for (let m = 0; m < n; m++) if (P[i][m]) for (let j = 0; j < n; j++) Q[i][j] += P[i][m] * A[m][j];
        P = Q; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) B[i][j] += Q[i][j];
      }
      const score = new Array(n).fill(0);
      Object.keys(prob).forEach(l => { if (idx[l] === undefined) return; for (let j = 0; j < n; j++) score[j] += prob[l] * B[idx[l]][j]; });
      Object.keys(prob).forEach(l => { if (idx[l] !== undefined) score[idx[l]] = prob[l]; });
      return { idx, A, B, score };
    }
    function render() {
      const R = compute();
      const inf = influence(R.nodes, R.edges, R.prob);
      // node pruning: rank all non-logit nodes by logit influence, keep up to tau of the total
      const cand = R.nodes.filter(id => byId[id].type !== 'logit');
      const tot = cand.reduce((a, id) => a + inf.score[inf.idx[id]], 0);
      const sorted = cand.slice().sort((a, b) => inf.score[inf.idx[b]] - inf.score[inf.idx[a]]);
      const keep = new Set(); let cum = 0;
      sorted.forEach(id => { const sc = inf.score[inf.idx[id]] / tot; if (cum + sc <= tau + 1e-9 || keep.size === 0) keep.add(id); cum += sc; });
      R.nodes.forEach(id => { const t = byId[id].type; if (t !== 'feat') keep.add(id); });
      const pruned = new Set(R.nodes.filter(id => !keep.has(id)));
      // edge pruning on the pruned graph (threshold 0.98)
      const kn = R.nodes.filter(id => keep.has(id));
      const ke = R.edges.filter(e => keep.has(e.s) && keep.has(e.t));
      const inf2 = influence(kn, ke, R.prob);
      const esc = ke.map(e => inf2.A[inf2.idx[e.t]][inf2.idx[e.s]] * inf2.score[inf2.idx[e.t]]);
      const etot = esc.reduce((a, b) => a + b, 0);
      const eord = esc.map((v, i) => i).sort((a, b) => esc[b] - esc[a]);
      const keepE = new Set(); let ec = 0;
      eord.forEach(i => { const v = esc[i] / etot; if (ec + v <= 0.98 + 1e-9 || keepE.size === 0) keepE.add(i); ec += v; });
      const keptEdgeSet = new Set([...keepE].map(i => ke[i]));
      // completeness / replacement with pruned features counted as error
      const isErr = id => byId[id].type === 'err' || pruned.has(id);
      const inf3 = influence(R.nodes, R.edges, R.prob, pruned);
      let cn = 0, cd = 0;
      R.nodes.forEach(t => {
        if (isErr(t) || byId[t].type === 'emb') return;
        const row = inf3.A[inf3.idx[t]]; const sc = inf3.score[inf3.idx[t]];
        let ok = 0; R.nodes.forEach(sid => { if (!isErr(sid)) ok += row[inf3.idx[sid]]; });
        cn += sc * ok; cd += sc;
      });
      let rep = 0;
      R.lg.forEach(l => R.nodes.forEach(sid => { if (byId[sid].type === 'emb') rep += R.prob[l] * inf3.B[inf3.idx[l]][inf3.idx[sid]]; }));
      const compl = cn / cd;
      // unpruned scores for comparison
      const inf0 = influence(R.nodes, R.edges, R.prob);
      let c0n = 0, c0d = 0, rep0 = 0;
      R.nodes.forEach(t => {
        const tt = byId[t].type; if (tt === 'err' || tt === 'emb') return;
        const row = inf0.A[inf0.idx[t]]; const sc = inf0.score[inf0.idx[t]];
        let ok = 0; R.nodes.forEach(sid => { if (byId[sid].type !== 'err') ok += row[inf0.idx[sid]]; });
        c0n += sc * ok; c0d += sc;
      });
      R.lg.forEach(l => R.nodes.forEach(sid => { if (byId[sid].type === 'emb') rep0 += R.prob[l] * inf0.B[inf0.idx[l]][inf0.idx[sid]]; }));

      // ---------- draw ----------
      svg.innerHTML = '';
      [['Embedding', 430], ['Layer 1', 345], ['Layer 2', 255], ['Layer 3', 165], ['Logits', 62]].forEach(([t, y]) => {
        s('line', { x1: 60, x2: 940, y1: y, y2: y, stroke: 'rgba(0,0,0,0.05)' }, svg);
        s('text', { x: 6, y: y + 4, 'font-size': 10.5, fill: '#999' }, svg, t);
      });
      toks.forEach((t, i) => s('text', { x: PX[i], y: 466, 'text-anchor': 'middle', 'font-size': 11, fill: '#999' }, svg, 'pos ' + i));
      s('text', { x: 880, y: 120, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#999' }, svg, '오차 노드 (pos 2)');
      const maxA = Math.max(...R.edges.map(e => Math.abs(e.A)));
      const gE = s('g', {}, svg), gN = s('g', {}, svg);
      R.edges.forEach(e => {
        const kept = keptEdgeSet.has(e);
        if (hideP && !kept) return;
        const [x1, y1] = POS[e.s], [x2, y2] = POS[e.t];
        const wv = Math.abs(e.A) / maxA;
        const col = e.A >= 0 ? (byId[e.s].type === 'err' ? '#9b9b9b' : C.a) : C.k;
        const cross = byId[e.s].pos !== byId[e.t].pos && byId[e.s].type !== 'err';
        const p = s('path', {
          d: vpath(x1, y1 - 12, x2, y2 + 12), fill: 'none', stroke: col,
          'stroke-width': 1 + 6 * wv, 'stroke-opacity': kept ? 0.55 : 0.08, 'stroke-dasharray': cross ? '6 3' : null
        }, gE);
        p.addEventListener('mousemove', ev => T.show(ev, `<b>${byId[e.s].label} → ${byId[e.t].label}</b>${cross ? ' (frozen attention 경유)' : ''}<br>a<sub>s</sub> = ${R.act[e.s].toFixed(3)}, w = ${e.w.toFixed(2)}<br>A = a<sub>s</sub>·w = <b>${e.A.toFixed(3)}</b>${kept ? '' : '<br><i>pruning으로 제거됨</i>'}`));
        p.addEventListener('mouseleave', T.hide);
      });
      NODES.forEach(([id]) => {
        const n = byId[id]; const [x, y] = POS[id];
        const active = R.nodes.includes(id);
        const pr = pruned.has(id);
        if (hideP && (pr || !active) && n.type === 'feat') return;
        const g = s('g', { style: 'cursor:default' }, gN);
        let fill, stroke, op = 1;
        if (n.type === 'emb') { fill = C.el; stroke = C.e; }
        else if (n.type === 'err') { fill = '#f2f2f2'; stroke = '#8a8a8a'; }
        else if (n.type === 'logit') { fill = C.vl; stroke = C.v; }
        else { fill = C.al; stroke = C.a; }
        if (!active) { fill = '#fafafa'; stroke = '#ddd'; }
        if (pr) op = 0.35;
        if (n.type === 'err') {
          const r = 13 + 10 * Math.min(1, R.act[id] / 0.6);
          s('path', { d: `M${x},${y - r} L${x + r},${y} L${x},${y + r} L${x - r},${y} Z`, fill, stroke, 'stroke-width': 1.3 }, g);
          s('text', { x, y: y + 4, 'text-anchor': 'middle', 'font-size': 10, fill: '#555' }, g, n.label);
        } else {
          const w = Math.max(70, n.label.length * 9 + 16);
          s('rect', { x: x - w / 2, y: y - 12, width: w, height: 24, rx: n.type === 'feat' ? 12 : 3, fill, stroke, 'stroke-width': 1.3, opacity: op, 'stroke-dasharray': active ? null : '3 3' }, g);
          s('text', { x, y: y + 4, 'text-anchor': 'middle', 'font-size': 11.5, fill: active ? '#222' : '#bbb', opacity: op }, g, n.label);
          if (n.type === 'logit') s('text', { x, y: y - 18, 'text-anchor': 'middle', 'font-size': 11, fill: C.v, 'font-weight': 700 }, g, (R.prob[id] * 100).toFixed(1) + '%');
        }
        g.addEventListener('mousemove', ev => {
          let html = `<b>${n.label}</b> `;
          if (n.type === 'emb') html += '(토큰 embedding, 입력 노드)<br>활성 = 1';
          else if (n.type === 'err') html += `(오차 노드)<br>값 = ${R.act[id].toFixed(3)}<br>입력 엣지가 없다 — “어디선가 튀어나온” 기여`;
          else {
            const ins = R.edges.filter(e => e.t === id);
            const sum = ins.reduce((a, e) => a + e.A, 0);
            html += n.type === 'logit' ? '(logit)' : '(CLT 피처)';
            html += `<br>입력 엣지 합 = ${ins.map(e => e.A.toFixed(2)).join(' + ') || '0'} = <b>${(R.pre[id] !== undefined ? R.pre[id] : sum).toFixed(3)}</b>`;
            if (n.type === 'feat') html += active ? `<br>활성 a = ReLU(합) = ${R.act[id].toFixed(3)}` : '<br><i>pre-activation이 음수 → 비활성, 그래프에 없음</i>';
            if (active && n.type === 'feat') html += `<br>logit 영향력 = ${inf.score[inf.idx[id]].toFixed(3)}${pr ? ' — <i>잘림</i>' : ''}`;
          }
          T.show(ev, html);
        });
        g.addEventListener('mouseleave', T.hide);
      });
      const nf = R.nodes.filter(id => byId[id].type === 'feat').length;
      const kf = R.nodes.filter(id => byId[id].type === 'feat' && keep.has(id)).length;
      const bar = (v, c) => `<span class="mini-bar"><i style="width:${(v * 100).toFixed(1)}%;background:${c}"></i></span>`;
      stats.innerHTML = `
        <div><span class="viz-label">피처 노드</span><b>${kf}</b> / ${nf} 유지 <span class="muted">(비활성 ${NODES.filter(n => n[1] === 'feat').length - nf}개는 원래 그래프에 없음)</span></div>
        <div><span class="viz-label">엣지</span><b>${keepE.size}</b> / ${R.edges.length} 유지</div>
        <div><span class="viz-label">Completeness</span>${bar(compl, C.a)}<b>${compl.toFixed(2)}</b> <span class="muted">(pruning 전 ${(c0n / c0d).toFixed(2)})</span></div>
        <div><span class="viz-label">Replacement</span>${bar(rep, C.q)}<b>${rep.toFixed(2)}</b> <span class="muted">(pruning 전 ${rep0.toFixed(2)})</span></div>`;
    }
    render();
  }

  /* ================================================================
     POEM: planning features at the newline (values from Fig. 12)
     ================================================================ */
  function poem() {
    const root = document.getElementById('poem-viz');
    if (!root) return;
    const MODES = [
      { key: 'base', label: '기준선', iv: {}, outs: [['rabbit', 81], ['habit', 19]],
        note: '줄바꿈 토큰 위에서 “-it 소리로 운을 맞춘다” 피처가 후보 단어 <b>rabbit</b>과 <b>habit</b> 피처를 켜고, 이 계획이 마지막 단어를 결정한다.' },
      { key: 'r', label: 'rabbit 억제', iv: { rabbit: '−10×' }, outs: [['habit', 95], ['rabbit', 2], ['crab, it', 2]],
        note: '계획된 단어 중 rabbit만 지우면 다른 후보였던 <b>habit</b>이 95%로 올라선다. 모델이 여러 후보를 동시에 들고 있었다는 뜻이다.' },
      { key: 'rh', label: 'rabbit·habit 억제', iv: { rabbit: '−10×', habit: '−10×' }, outs: [['crab, it', 7], ['rat', 6], ['bandit', 3], ['savage', 3]],
        note: '두 후보를 모두 지우면 확률이 여러 대안으로 흩어진다. 대부분 여전히 운이 맞거나 의미가 통하는 단어들이다.' },
      { key: 'g', label: '억제 + green 주입', iv: { rabbit: '−15×', habit: '−15×' }, inj: ['green', '+15× max'], outs: [['green', 17], ['gremlin green', 14], ["rat's green", 10]],
        note: '계획 자리에 운이 맞지 않는 단어 <b>green</b>을 주입하면, 모델은 운을 포기하고 green으로 줄을 끝낸다. 줄바꿈이 아닌 다른 위치에서 같은 주입을 하면 효과가 없었다(원 논문 Figure 13).' },
      { key: 'it', label: '“-it 운” 억제', iv: { rhyme: '−10×' }, outs: [['jaguar', 35], ['cobra', 21], ['lamb', 5], ['dragon', 3]],
        note: '운 피처 자체를 끄면 rabbit/habit 후보도 거의 꺼지고, 의미(굶주린 동물)만 남은 답이 나온다.' },
      { key: 'ee', label: '“-ee 운” 주입', iv: { rhyme: '−10×' }, inj: ['Rhymes with “ee”', '+10× max'], outs: [['chimpanzee', 42], ['flea', 10], ['monkey', 9]],
        note: '다른 운(“ee”)을 주입하면 그 운에 맞는 동물(chimpanzee, flea)이 나온다.' }
    ];
    let mode = MODES[0];
    btnRow(root, MODES.map(m => [m.key, m.label]), k => { mode = MODES.find(m => m.key === k); render(); }, 'base');
    const svg = s('svg', { viewBox: '0 0 1000 300' }, root);
    const note = h('div', { class: 'viz-note', style: 'margin-top:8px' }, root);
    function render() {
      svg.innerHTML = '';
      // prompt strip
      const parts = [['A rhyming couplet:⏎ He saw a carrot and had to grab', 20, 330, false], ['it', 350, 40, true], [',', 390, 24, false], ['⏎', 414, 44, true], ['His hunger was like a starving', 458, 220, false]];
      parts.forEach(([t, x, w, hl]) => {
        s('rect', { x, y: 250, width: w, height: 32, fill: hl ? '#e6e0d2' : '#f4f2ec', stroke: '#d9d4c7' }, svg);
        s('text', { x: x + w / 2, y: 271, 'text-anchor': 'middle', 'font-size': 12, 'font-family': 'Menlo, monospace', fill: '#333' }, svg, t);
      });
      s('text', { x: 436, y: 300, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.m, 'font-weight': 700 }, svg, '계획 위치 (newline)');
      const iv = mode.iv;
      const node = (x, y, label, ivs, injected, dim) => {
        const w = Math.max(80, label.length * 8 + 20);
        [4, 2, 0].forEach(o => s('rect', { x: x - w / 2 + o, y: y - 15 + o, width: w, height: 30, rx: 4, fill: injected ? '#fbe7d4' : dim ? '#f5f3ee' : '#ece7dc', stroke: injected ? C.m : dim ? '#d8d3c8' : '#8f8579' }, svg));
        s('text', { x: x + 2, y: y + 5, 'text-anchor': 'middle', 'font-size': 12.5, fill: dim ? '#bbb' : '#222' }, svg, label);
        if (ivs) {
          s('rect', { x: x + w / 2 + 6, y: y - 10, width: ivs.length * 7 + 14, height: 20, rx: 10, fill: ivs[0] === '+' ? C.m : '#d9661f' }, svg);
          s('text', { x: x + w / 2 + 13, y: y + 4, 'font-size': 11, fill: '#fff', 'font-weight': 700 }, svg, ivs);
        }
      };
      const edge = (x1, y1, x2, y2, on, col) => s('path', { d: vpath(x1, y1, x2, y2), fill: 'none', stroke: col || BROWN, 'stroke-width': on ? 3 : 1.2, 'stroke-opacity': on ? 0.8 : 0.15 }, svg);
      const rOn = !iv.rhyme, rabOn = !iv.rabbit && rOn, habOn = !iv.habit && rOn;
      edge(370, 250, 300, 197, true); edge(436, 250, 300, 197, true);
      edge(300, 167, 250, 112, rOn); edge(300, 167, 380, 112, rOn);
      edge(250, 82, 560, 40, rabOn); edge(380, 82, 560, 40, habOn);
      node(300, 182, 'Rhymes with “eet/it/et”', iv.rhyme, false, !rOn);
      node(250, 97, '“rabbit”', iv.rabbit, false, !rabOn);
      node(380, 97, '“habit”', iv.habit, false, !habOn);
      if (mode.inj) {
        const isRhyme = mode.inj[0].startsWith('Rhymes');
        const ix = isRhyme ? 520 : 520, iy = isRhyme ? 182 : 97;
        edge(ix, iy - 15, 590, 40, true, C.m);
        node(ix, iy, mode.inj[0], mode.inj[1], true, false);
      }
      s('rect', { x: 540, y: 10, width: 150, height: 30, fill: '#e6e0d2', stroke: '#d9d4c7' }, svg);
      s('text', { x: 615, y: 30, 'text-anchor': 'middle', 'font-size': 13, 'font-family': 'Menlo, monospace', 'font-weight': 700, fill: '#222' }, svg, mode.outs[0][0]);
      s('text', { x: 535, y: 30, 'text-anchor': 'end', 'font-size': 10.5, fill: '#888' }, svg, '마지막 단어 →');
      const ox = 740;
      s('text', { x: ox, y: 70, 'font-size': 11, fill: 'rgba(0,0,0,0.5)', 'font-weight': 600, 'letter-spacing': '.04em' }, svg, 'COMPLETIONS');
      mode.outs.forEach(([t, p], i) => {
        const y = 86 + i * 32;
        s('text', { x: ox + 108, y: y + 14, 'text-anchor': 'end', 'font-size': 12.5, 'font-family': 'Menlo, monospace', fill: '#222', 'font-weight': i === 0 ? 700 : 400 }, svg, t);
        s('rect', { x: ox + 114, y: y + 1, width: 100, height: 18, fill: '#f1f1f1', rx: 2 }, svg);
        s('rect', { x: ox + 114, y: y + 1, width: Math.max(1.5, p), height: 18, fill: i === 0 ? C.a : '#b9a8e6', rx: 2 }, svg);
        s('text', { x: ox + 220, y: y + 14, 'font-size': 11.5, fill: '#444' }, svg, p + '%');
      });
      note.innerHTML = mode.note;
    }
    render();
  }

  /* ================================================================
     ADD: two parallel pathways for two-digit addition (conceptual toy)
     ================================================================ */
  function addition() {
    const root = document.getElementById('add-viz');
    if (!root) return;
    let a = 36, b = 59, ablate = 'none';
    const ctr = h('div', { class: 'viz-controls' }, root);
    const sa = h('label', { class: 'viz-slider' }, ctr, '<span class="viz-label">a</span><input type="range" min="0" max="99" value="36"><span class="val">36</span>');
    const sb = h('label', { class: 'viz-slider' }, ctr, '<span class="viz-label">b</span><input type="range" min="0" max="99" value="59"><span class="val">59</span>');
    sa.querySelector('input').addEventListener('input', e => { a = +e.target.value; sa.querySelector('.val').textContent = a; render(); });
    sb.querySelector('input').addEventListener('input', e => { b = +e.target.value; sb.querySelector('.val').textContent = b; render(); });
    btnRow(root, [['none', '두 경로 모두'], ['mag', '크기 경로 억제'], ['ones', '일의 자리 경로 억제']], k => { ablate = k; render(); }, 'none');
    const wrap = h('div', { class: 'add-wrap' }, root);
    const flow = h('div', { class: 'add-flow' }, wrap);
    const plots = h('div', { class: 'add-plots' }, wrap);
    const cv = [];
    [['lookup', '조회표: a는 _X, b는 _Y로 끝남'], ['mod', '합: a+b ≡ Z (mod 10)'], ['near', '저정밀: a≈A, b≈B']].forEach(([k, t]) => {
      const box = h('div', { class: 'op-plot' }, plots);
      const c = h('canvas', { width: 100, height: 100 }, box);
      h('div', { class: 'op-cap' }, box, t);
      cv.push([k, c, box.querySelector('.op-cap')]);
    });
    h('div', { class: 'op-note' }, plots, '각 칸 = 프롬프트 <span class="mono">calc: a+b=</span> 하나 (가로 b, 세로 a, 0–99). 색 = 그 “피처”의 활성. 빨간 점 = 현재 (a, b).');
    const r4 = x => Math.round(x / 4) * 4;
    function render() {
      const A = r4(a), B = r4(b), coarse = A + B, lo = coarse - 4, hi = coarse + 5;
      const X = a % 10, Y = b % 10, Z = (X + Y) % 10, sum = a + b;
      let cands;
      if (ablate === 'none') cands = [lo + ((Z - (lo % 10)) % 10 + 10) % 10];
      else if (ablate === 'mag') { cands = []; for (let v = Z; v <= 198; v += 10) cands.push(v); }
      else { cands = []; for (let v = lo; v <= hi; v++) if (v >= 0) cands.push(v); }
      const magOff = ablate === 'mag', onesOff = ablate === 'ones';
      const box = (cls, title, body, off) => `<div class="af-box ${cls}${off ? ' off' : ''}"><div class="af-t">${title}</div><div class="af-b">${body}</div></div>`;
      flow.innerHTML = `
        <div class="af-cols">
          <div class="af-col">
            <div class="af-head" style="color:${C.q}">크기 경로 (저정밀)</div>
            ${box('in', '입력 피처', `a ≈ <b>${A}</b>, b ≈ <b>${B}</b>`, magOff)}
            ${box('lut', '조회표 피처', `“~${A} + ~${B}”`, magOff)}
            ${box('sum', '합 피처', `합은 대략 <b>${lo}–${hi}</b>`, magOff)}
          </div>
          <div class="af-col">
            <div class="af-head" style="color:${C.m}">일의 자리 경로 (정확, mod 10)</div>
            ${box('in', '입력 피처', `a는 _<b>${X}</b>, b는 _<b>${Y}</b>로 끝남`, onesOff)}
            ${box('lut', '조회표 피처', `“_${X} + _${Y}”`, onesOff)}
            ${box('sum', '합 피처', `합은 _<b>${Z}</b>로 끝남`, onesOff)}
          </div>
        </div>
        <div class="af-out">
          <span class="viz-label">결합</span>
          ${cands.length === 1 ? `<b class="af-ans">${cands[0]}</b> ${cands[0] === sum ? '<span class="ok">✓ 정답</span>' : ''}` : `<span class="af-cands">${cands.slice(0, 12).map(v => `<i class="${v === sum ? 'hit' : ''}">${v}</i>`).join('')}${cands.length > 12 ? '…' : ''}</span><span class="muted"> 하나로 정해지지 않는다</span>`}
          <span class="muted" style="margin-left:auto">실제 a+b = ${sum}</span>
        </div>`;
      cv.forEach(([k, c, cap]) => {
        const ctx = c.getContext('2d'); const img = ctx.createImageData(100, 100);
        for (let i = 0; i < 100; i++) for (let j = 0; j < 100; j++) {
          let v = 0;
          if (k === 'lookup') v = (i % 10 === X && j % 10 === Y) ? 1 : 0;
          else if (k === 'mod') v = ((i + j) % 10 === Z) ? 1 : 0;
          else { const d2 = (i - A) ** 2 + (j - B) ** 2; v = Math.exp(-d2 / 18); }
          const p = ((99 - i) * 100 + j) * 4;
          const col = k === 'near' ? [74, 127, 224] : [201, 138, 60];
          img.data[p] = 255 - (255 - col[0]) * v; img.data[p + 1] = 255 - (255 - col[1]) * v; img.data[p + 2] = 255 - (255 - col[2]) * v; img.data[p + 3] = 255;
        }
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const ii = a + dy, jj = b + dx; if (ii < 0 || ii > 99 || jj < 0 || jj > 99) continue;
          const p = ((99 - ii) * 100 + jj) * 4; img.data[p] = 224; img.data[p + 1] = 40; img.data[p + 2] = 40;
        }
        ctx.putImageData(img, 0, 0);
        cap.textContent = k === 'lookup' ? `조회표: a는 _${X}, b는 _${Y}로 끝남` : k === 'mod' ? `합: a+b ≡ ${Z} (mod 10)` : `저정밀: a≈${A}, b≈${B}`;
      });
    }
    render();
  }

  function init() { hero(); arch(); toy(); poem(); addition(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
