/* Interactive figures for "Activation Patching과 Ablation".
   Every toy figure is computed exactly in the browser from the small model defined in TOY below.
   The IOI-style heatmap uses illustrative values (see its caption). */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    q: '#4a7fe0', ql: '#dce7fb', k: '#e0605a', kl: '#fadcda', v: '#3c9a5f', vl: '#d5eedd',
    a: '#7d5bd0', al: '#ebe4fa', e: '#8d96a3', el: '#e9ecf0', m: '#c98a3c', ml: '#f6e7d3'
  };
  const CLEAN = C.q, CORR = C.k, PATCH = C.v;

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
        if (x < 0) x = 4;
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide() { t.style.display = 'none'; }
    };
  }
  function band(x1, y1, x2, y2) {
    const mx = (x1 + x2) / 2;
    return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
  }
  const sig = x => 1 / (1 + Math.exp(-x));
  const fmt = (v, d = 2) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d);
  const pct = v => (v * 100).toFixed(0) + '%';
  // blend between corrupt-red (−1) / white (0) / clean-blue (+1)
  function valColor(v) {
    const t = Math.max(-1, Math.min(1, v));
    const mix = (a, b, f) => Math.round(a + (b - a) * f);
    const W = [255, 255, 255], B = [74, 127, 224], R = [224, 96, 90];
    const tgt = t >= 0 ? B : R, f = Math.abs(t) * 0.85;
    return `rgb(${mix(W[0], tgt[0], f)},${mix(W[1], tgt[1], f)},${mix(W[2], tgt[2], f)})`;
  }

  /* ================================================================
     The toy "mini-IOI" circuit used by most figures.
     u = +1 : "When Mary and John ..., John gave a drink to"  -> answer Mary
     u = -1 : "When Mary and John ..., Mary gave a drink to"  -> answer John
     Output: LD = logit(Mary) - logit(John)
     ================================================================ */
  const TOY = {
    order: ['P', 'D', 'I', 'S', 'N', 'M'],
    info: {
      P: { name: 'P', role: 'Previous Token', layer: 'L0', scale: 1,
           desc: '이름과 무관하게 항상 같은 위치·문법 정보를 쓴다. 값은 언제나 1.' },
      D: { name: 'D', role: 'Duplicate Token', layer: 'L0', scale: 1,
           desc: '반복된 이름이 John이면 +1, Mary이면 −1.' },
      I: { name: 'I', role: 'Induction', layer: 'L1', scale: 1,
           desc: 'P의 출력을 이용해 D와 같은 신호(u·P)를 한 번 더 만든다. D의 백업 경로.' },
      S: { name: 'S', role: 'S-Inhibition', layer: 'L2', scale: 1,
           desc: 'S = tanh(g·(D + I)). “반복된 이름을 억제하라”는 신호. g는 기본 1.2.' },
      N: { name: 'N', role: 'Name Mover', layer: 'L3', scale: 4,
           desc: 'N = 4·P·(2σ(3S) − 1). S에 따라 Mary(+) 또는 John(−) 쪽 logit을 올린다.' },
      M: { name: 'M', role: 'Neg. Name Mover', layer: 'L3', scale: 1.2,
           desc: 'M = −1.2·(2σ(3S) − 1). Name Mover와 반대 방향으로 쓴다.' }
    },
    run(u, patch, g) {
      patch = patch || {};
      g = g === undefined ? 1.2 : g;
      const v = {};
      v.P = 'P' in patch ? patch.P : 1;
      v.D = 'D' in patch ? patch.D : u;
      v.I = 'I' in patch ? patch.I : u * v.P;
      v.S = 'S' in patch ? patch.S : Math.tanh(g * (v.D + v.I));
      const a = 2 * sig(3 * v.S) - 1;
      v.N = 'N' in patch ? patch.N : 4 * v.P * a;
      v.M = 'M' in patch ? patch.M : -1.2 * a;
      v.LD = v.N + v.M;
      return v;
    }
  };
  window.TOY = TOY;

  const SENT_CLEAN = 'When <b class="c">Mary</b> and <b class="c">John</b> went to the store, <b class="c">John</b> gave a drink to → <b class="c">Mary</b>';
  const SENT_CORR = 'When <b class="r">Mary</b> and <b class="r">John</b> went to the store, <b class="r">Mary</b> gave a drink to → <b class="r">John</b>';

  /* ================================================================
     HERO: patch any node of the toy circuit
     ================================================================ */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    let mode = 'denoise';
    const patched = new Set();

    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, '방향');
    const bDen = h('button', { class: 'viz-btn active' }, ctr, 'Denoising: clean → corrupted');
    const bNoi = h('button', { class: 'viz-btn' }, ctr, 'Noising: corrupted → clean');
    const bReset = h('button', { class: 'viz-btn' }, ctr, '초기화');
    h('span', { class: 'viz-label', style: 'margin-left:8px' }, ctr, '노드를 클릭해 패치 (여러 개 가능)');

    const sent = h('div', { class: 'sent-row' }, root);
    h('div', { class: 'tag clean' }, sent, 'Clean');
    h('div', { class: 's' }, sent, SENT_CLEAN);
    h('div', { class: 'tag corr' }, sent, 'Corrupted');
    h('div', { class: 's' }, sent, SENT_CORR);

    const W = 1000, H = 330;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'toy' }, root);
    const T = tip(root);
    const note = h('div', { class: 'viz-note' }, root);

    const pos = { P: [95, 70], D: [95, 235], I: [255, 70], S: [405, 160], N: [560, 80], M: [560, 245], OUT: [705, 160] };
    const edges = [['P', 'I'], ['P', 'N'], ['D', 'S'], ['I', 'S'], ['S', 'N'], ['S', 'M'], ['N', 'OUT'], ['M', 'OUT']];
    const NW = 140, NH = 72;
    // layer guides
    [['L0', 95], ['L1', 255], ['L2', 405], ['L3', 560]].forEach(([t, x]) => {
      s('text', { x, y: 16, 'text-anchor': 'middle', 'font-size': 13, fill: '#999' }, svg, t);
    });
    const edgeEls = edges.map(([a, b]) => {
      const [x1, y1] = pos[a], [x2, y2] = pos[b];
      const p = s('path', { d: band(x1 + NW / 2, y1, x2 - (b === 'OUT' ? 46 : NW / 2), y2), class: 'edge' }, svg);
      return { a, b, p };
    });
    const nodeEls = {};
    TOY.order.forEach(k => {
      const [x, y] = pos[k], inf = TOY.info[k];
      const g = s('g', { class: 'node', transform: `translate(${x - NW / 2},${y - NH / 2})` }, svg);
      const box = s('rect', { class: 'box', width: NW, height: NH, rx: 6, fill: '#fff', stroke: C.a, 'stroke-width': 1.5 }, g);
      s('text', { x: 9, y: 19, 'font-size': 15, 'font-weight': 700, fill: C.a }, g, inf.name);
      s('text', { x: 26, y: 19, 'font-size': 12.5, fill: '#555' }, g, inf.role);
      const val = s('text', { x: NW / 2, y: 50, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700 }, g, '');
      const badge = s('text', { x: NW - 6, y: NH - 6, 'text-anchor': 'end', 'font-size': 11.5, 'font-weight': 700, fill: PATCH }, g, '');
      g.addEventListener('click', () => { patched.has(k) ? patched.delete(k) : patched.add(k); draw(); });
      g.addEventListener('mousemove', e => T.show(e, `<b>${inf.name} · ${inf.role} (${inf.layer})</b><br>${inf.desc}`));
      g.addEventListener('mouseleave', () => T.hide());
      nodeEls[k] = { g, box, val, badge };
    });
    // output node
    const og = s('g', { transform: `translate(${pos.OUT[0] - 46},${pos.OUT[1] - 40})` }, svg);
    s('rect', { width: 92, height: 80, rx: 6, fill: '#fafafa', stroke: '#bbb' }, og);
    s('text', { x: 46, y: 19, 'text-anchor': 'middle', 'font-size': 12.5, fill: '#555' }, og, 'logit diff');
    s('text', { x: 46, y: 34, 'text-anchor': 'middle', 'font-size': 11, fill: '#888' }, og, 'Mary − John');
    const outVal = s('text', { x: 46, y: 63, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700 }, og, '');

    // bars on the right
    const bx = 800, bw = 180, zero = bx + bw / 2, sc = bw / 2 / 5.2;
    s('text', { x: bx, y: 38, 'font-size': 13, fill: '#555' }, svg, 'Logit difference');
    s('line', { x1: zero, x2: zero, y1: 50, y2: 212, stroke: '#999' }, svg);
    s('text', { x: bx, y: 228, 'font-size': 12, fill: '#999' }, svg, 'John ←');
    s('text', { x: bx + bw, y: 228, 'font-size': 12, fill: '#aaa', 'text-anchor': 'end' }, svg, '→ Mary');
    const rows = [['Clean', CLEAN, 62], ['Corrupted', CORR, 112], ['Patched', PATCH, 162]].map(([lab, col, y]) => {
      s('text', { x: bx, y: y - 5, 'font-size': 13, 'font-weight': 600, fill: col }, svg, lab);
      const r = s('rect', { x: zero, y, width: 0, height: 22, fill: col, 'fill-opacity': 0.8, rx: 2 }, svg);
      const t = s('text', { x: zero, y: y + 16, 'font-size': 13, 'font-variant-numeric': 'tabular-nums' }, svg, '');
      return { r, t };
    });
    const recLab = s('text', { x: bx - 20, y: 262, 'font-size': 12.5, fill: '#555' }, svg, '');
    const recVal = s('text', { x: bx, y: 304, 'font-size': 36, 'font-weight': 700, fill: PATCH }, svg, '');

    function setBar(row, v) {
      const w = Math.min(Math.abs(v), 5.2) * sc;
      row.r.setAttribute('x', v >= 0 ? zero : zero - w);
      row.r.setAttribute('width', w);
      row.t.setAttribute('x', v >= 0 ? zero + w + 4 : zero - w - 4);
      row.t.setAttribute('text-anchor', v >= 0 ? 'start' : 'end');
      row.t.textContent = fmt(v);
    }

    function draw() {
      bDen.classList.toggle('active', mode === 'denoise');
      bNoi.classList.toggle('active', mode === 'noise');
      const clean = TOY.run(1), corr = TOY.run(-1);
      const base = mode === 'denoise' ? -1 : 1, src = mode === 'denoise' ? clean : corr;
      const patch = {};
      patched.forEach(k => (patch[k] = src[k]));
      const run = TOY.run(base, patch);
      TOY.order.forEach(k => {
        const el = nodeEls[k], v = run[k], inf = TOY.info[k];
        el.box.setAttribute('fill', k === 'P' ? '#f1f1f1' : valColor(v / inf.scale));
        el.val.textContent = fmt(v);
        el.g.classList.toggle('patched', patched.has(k));
        el.badge.textContent = patched.has(k) ? (mode === 'denoise' ? '← clean 값' : '← corrupted 값') : '';
      });
      edgeEls.forEach(e => e.p.classList.toggle('hot', patched.has(e.a)));
      outVal.textContent = fmt(run.LD);
      outVal.setAttribute('fill', run.LD >= 0 ? CLEAN : CORR);
      setBar(rows[0], clean.LD); setBar(rows[1], corr.LD); setBar(rows[2], run.LD);
      const norm = (run.LD - corr.LD) / (clean.LD - corr.LD);
      recLab.textContent = mode === 'denoise' ? '복원된 성능 (정규화 LD)' : '남은 성능 (정규화 LD)';
      recVal.textContent = pct(norm);
      const list = [...patched].join(', ');
      if (!patched.size) {
        note.innerHTML = mode === 'denoise'
          ? '<b>Denoising</b>: corrupted 문장으로 모델을 돌리되, 클릭한 노드의 값만 clean 실행에서 가져와 덮어쓴다. 아직 아무것도 패치하지 않았으므로 Patched = Corrupted(0%)다.'
          : '<b>Noising</b>: clean 문장으로 모델을 돌리되, 클릭한 노드의 값만 corrupted 실행에서 가져와 덮어쓴다. 아직 아무것도 패치하지 않았으므로 Patched = Clean(100%)이다.';
      } else {
        let msg = `<b>${list}</b>를 패치했다. 정규화된 logit difference = (LD<sub>patched</sub> − LD<sub>corr</sub>) / (LD<sub>clean</sub> − LD<sub>corr</sub>) = <b>${pct(norm)}</b>. `;
        if (patched.has('P') && patched.size === 1) msg += 'P는 두 문장에서 값이 같으므로(둘 다 1) 패치해도 아무 변화가 없다. Activation patching은 <em>두 입력의 차이</em>를 처리하는 부품만 찾는다.';
        else if (patched.size === 1 && (patched.has('D') || patched.has('I'))) msg += 'D와 I는 서로의 백업이라 하나만 패치하면 S의 입력이 0이 되어 절반만 복원(또는 파괴)된다. 둘을 함께 패치해 보자.';
        else if (patched.size === 1 && patched.has('N')) msg += 'N만 패치하면 100%를 넘는다. Negative Name Mover M이 여전히 반대 방향(corrupted 쪽)으로 쓰고 있어, 그 몫까지 더해지기 때문이다.';
        else if (patched.size === 1 && patched.has('M')) msg += '음수다. M은 정답을 <em>깎는</em> 부품이므로, M을 clean 값으로 바꾸면 오히려 정답 쪽 logit이 더 줄어든다.';
        else if (patched.size === 1 && patched.has('S')) msg += 'S 하나가 회로의 “병목(cross-section)”이다. S만 바꿔도 그 아래쪽 모든 계산이 따라온다.';
        note.innerHTML = msg;
      }
    }
    bDen.onclick = () => { mode = 'denoise'; draw(); };
    bNoi.onclick = () => { mode = 'noise'; draw(); };
    bReset.onclick = () => { patched.clear(); draw(); };
    draw();
  }

  /* ================================================================
     Zero / mean / resample ablation on the toy circuit
     ================================================================ */
  function ablation() {
    const root = document.getElementById('abl-viz');
    if (!root) return;
    const U = [1, -1];
    const runs = U.map(u => TOY.run(u));
    const cleanPerf = runs.reduce((a, r, i) => a + U[i] * r.LD, 0) / U.length; // signed LD
    const mean = {};
    TOY.order.forEach(k => (mean[k] = runs.reduce((a, r) => a + r[k], 0) / runs.length));
    const methods = [
      ['zero', 'Zero ablation'], ['mean', 'Mean ablation'], ['resample', 'Resample ablation']
    ];
    function evalAbl(k, m) {
      const samples = [];
      U.forEach((u, i) => {
        if (m === 'zero') samples.push({ u, src: null, v: u * TOY.run(u, { [k]: 0 }).LD });
        else if (m === 'mean') samples.push({ u, src: null, v: u * TOY.run(u, { [k]: mean[k] }).LD });
        else U.forEach((u2, j) => samples.push({ u, src: u2, v: u * TOY.run(u, { [k]: runs[j][k] }).LD }));
      });
      const avg = samples.reduce((a, b) => a + b.v, 0) / samples.length;
      return { avg: avg / cleanPerf, samples };
    }
    const wrap = h('div', { class: 'abl-wrap' }, root);
    const left = h('div', {}, wrap);
    const right = h('div', {}, wrap);
    const tbl = h('table', { class: 'abl-table' }, left);
    const thead = h('tr', {}, tbl);
    h('th', {}, thead, '부품');
    methods.forEach(([, lab]) => h('th', {}, thead, lab));
    const lo = -2, hi = 1.6;
    const xp = v => ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * 100;
    let sel = ['P', 'zero'];
    const cells = {};
    TOY.order.forEach(k => {
      const tr = h('tr', {}, tbl);
      h('td', { class: 'name' }, tr, `${k}<small>${TOY.info[k].role}</small>`);
      methods.forEach(([m]) => {
        const td = h('td', {}, tr);
        const cell = h('div', { class: 'abl-cell' }, td);
        const r = evalAbl(k, m);
        const bar = h('div', { class: 'mini-bar' }, cell);
        h('div', { class: 'zero', style: `left:${xp(0)}%` }, bar);
        h('div', { class: 'one', style: `left:${xp(1)}%` }, bar);
        const a = xp(Math.min(0, r.avg)), b = xp(Math.max(0, r.avg));
        const col = r.avg < 0 ? CORR : r.avg > 1.02 ? C.m : r.avg > 0.9 ? CLEAN : C.a;
        h('div', { class: 'fill', style: `left:${a}%;width:${b - a}%;background:${col}` }, bar);
        h('div', { class: 'mini-val' }, cell, pct(r.avg));
        cell.onclick = () => { sel = [k, m]; draw(); };
        cells[k + m] = cell;
      });
    });
    h('div', { class: 'viz-label', style: 'margin-top:6px' }, left, '막대: 남은 성능 = 평균 (정답 logit − 오답 logit) ÷ clean 값. 세로 진한 선 0%, 옅은 선 100%.');

    const dsvg = s('svg', { viewBox: '0 0 360 175' }, right);
    const dnote = h('div', { class: 'viz-note', style: 'margin-top:8px' }, right);
    const notes = {
      Pzero: 'P는 과제와 무관한 상수(항상 1)를 쓰는데, 0으로 지우면 I와 N이 모두 멈춘다. Zero ablation만 보면 P가 회로에서 가장 중요한 부품처럼 보인다. 0이라는 값 자체가 모델이 한 번도 본 적 없는 분포 밖(off-distribution) 입력이기 때문이다.',
      Pmean: 'P의 평균값은 1이므로 Mean ablation은 아무것도 바꾸지 않는다. “P가 운반하는 정보 중 프롬프트마다 달라지는 부분”은 없다는 뜻이다.',
      Presample: '다른 프롬프트의 P 값도 1이므로 변화가 없다. Mean/Resample ablation은 “상수 정보”를 보존한다.',
      Dzero: 'D를 지워도 I가 같은 신호를 백업으로 보내므로 94%가 남는다. D가 중요하지 않아 보인다.',
      Dmean: 'D의 평균은 0이므로 Zero ablation과 같다. 백업(I) 때문에 효과가 거의 가려진다.',
      Dresample: '절반은 같은 신호를, 절반은 반대 신호를 받는다. 반대 신호를 받은 경우 D와 I가 상쇄되어 성능이 0이 되므로 평균은 50%. 정보를 “없애는” 것과 “틀린 정보를 넣는” 것은 다른 질문이다.',
      Izero: 'I를 지워도 D가 남아 있어 94%가 유지된다(OR에 가까운 구조).',
      Imean: 'Zero ablation과 같은 결과. 백업 경로는 단일 ablation에서 잘 드러나지 않는다.',
      Iresample: 'D와 같은 이유로 평균 50%이며 표본마다 100% 또는 0%로 갈린다.',
      Szero: 'S가 0이면 N과 M 모두 아무 이름도 고르지 못해 정확히 0%가 된다.',
      Smean: 'S의 평균도 0이라 결과가 같다.',
      Sresample: '평균은 0%지만 실제로는 +100%와 −100% 두 덩어리의 평균이다. 다른 프롬프트의 S를 넣으면 모델이 반대 이름을 자신 있게 말한다.',
      Nzero: 'N을 지우면 M의 음수 기여만 남아 성능이 음수가 된다.',
      Nmean: 'N의 평균이 0이라 Zero ablation과 같다.',
      Nresample: '평균은 같지만 표본별로는 크게 흔들린다.',
      Mzero: 'Negative Name Mover를 지우면 성능이 100%를 넘는다. “지웠더니 좋아지는” 부품은 회로 평가를 혼란스럽게 만든다.',
      Mmean: 'M의 평균이 0이라 결과가 같다.',
      Mresample: '평균 143%. 음수 부품은 ablation 방식과 무관하게 같은 방향으로 나타난다.'
    };
    function draw() {
      Object.values(cells).forEach(c => c.classList.remove('sel'));
      cells[sel[0] + sel[1]].classList.add('sel');
      const r = evalAbl(sel[0], sel[1]);
      dsvg.innerHTML = '';
      s('text', { x: 0, y: 14, 'font-size': 14, 'font-weight': 600 }, dsvg, `${sel[0]} · ${methods.find(m => m[0] === sel[1])[1]}: 표본별 결과`);
      const x0 = 30, x1 = 340, X = v => x0 + ((Math.max(-2.2, Math.min(1.6, v)) + 2.2) / 3.8) * (x1 - x0);
      s('line', { x1: x0, x2: x1, y1: 120, y2: 120, stroke: '#ccc' }, dsvg);
      [-2, -1, 0, 1].forEach(t => {
        s('line', { x1: X(t), x2: X(t), y1: 116, y2: 124, stroke: '#999' }, dsvg);
        s('text', { x: X(t), y: 138, 'text-anchor': 'middle', 'font-size': 12.5, fill: '#777' }, dsvg, pct(t));
      });
      s('line', { x1: X(1), x2: X(1), y1: 34, y2: 120, stroke: CLEAN, 'stroke-dasharray': '3 3' }, dsvg);
      s('text', { x: X(1), y: 30, 'text-anchor': 'middle', 'font-size': 12, fill: CLEAN }, dsvg, 'clean');
      s('line', { x1: X(0), x2: X(0), y1: 34, y2: 120, stroke: '#999', 'stroke-dasharray': '3 3' }, dsvg);
      s('text', { x: X(0), y: 30, 'text-anchor': 'middle', 'font-size': 12, fill: '#999' }, dsvg, '우연');
      const stack = {};
      r.samples.forEach(sm => {
        const v = sm.v / cleanPerf, key = v.toFixed(2);
        stack[key] = (stack[key] || 0) + 1;
        s('circle', { cx: X(v), cy: 112 - (stack[key] - 1) * 16, r: 6.5, fill: sm.u > 0 ? CLEAN : CORR, 'fill-opacity': 0.75, stroke: '#fff' }, dsvg);
      });
      s('path', { d: `M${X(r.avg)},150 l-6,10 h12 z`, fill: '#222' }, dsvg);
      s('text', { x: X(r.avg) + 10, y: 160, 'font-size': 13 }, dsvg, `평균 ${pct(r.avg)}`);
      s('text', { x: 0, y: 168, 'font-size': 9.5, fill: '#999' }, dsvg, '');
      dnote.innerHTML = notes[sel[0] + sel[1]] + '<br><span style="color:#888;font-size:12px">점: 데이터셋의 각 (프롬프트, 대체값) 조합. 파랑 = 정답 Mary인 프롬프트, 빨강 = 정답 John인 프롬프트.</span>';
    }
    draw();
  }

  /* ================================================================
     Noising vs denoising on AND / OR / ADD circuits
     ================================================================ */
  function gates() {
    const root = document.getElementById('gate-viz');
    if (!root) return;
    let gate = 'and';
    const G = {
      and: { lab: 'AND (직렬 의존)', f: (a, b) => a * b, txt: 'C = A·B' },
      or: { lab: 'OR (백업/중복)', f: (a, b) => a + b - a * b, txt: 'C = A + B − A·B' },
      add: { lab: 'ADD (독립 합산)', f: (a, b) => (a + b) / 2, txt: 'C = (A + B) / 2' }
    };
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'A, B → C 결합 방식');
    const btns = Object.keys(G).map(k => {
      const b = h('button', { class: 'viz-btn' }, ctr, G[k].lab);
      b.onclick = () => { gate = k; draw(); };
      return [k, b];
    });
    const wrap = h('div', { class: 'gate-wrap' }, root);
    const left = h('div', {}, wrap);
    const svg = s('svg', { viewBox: '0 0 300 210' }, left);
    const right = h('div', {}, wrap);
    const pDen = h('div', { class: 'gate-panel' }, right);
    const pNoi = h('div', { class: 'gate-panel', style: 'margin-top:14px' }, right);
    const note = h('div', { class: 'viz-note', style: 'margin-top:12px' }, root);

    function run(a, b, cOverride) {
      const c = cOverride === undefined ? G[gate].f(a, b) : cOverride;
      return { A: a, B: b, C: c, out: c };
    }
    function panel(el, title, sub, items, kind) {
      el.innerHTML = `<h5>${title}</h5><div class="sub">${sub}</div>`;
      items.forEach(([k, v]) => {
        const row = h('div', { class: 'gbar' }, el);
        h('div', {}, row, `<b>${k}</b> 패치`);
        const bg = h('div', { class: 'bg' }, row);
        h('div', { class: 'bar', style: `width:${v * 100}%;background:${kind === 'den' ? PATCH : CORR}` }, bg);
        const yes = v > 0.75, part = v > 0.25 && !yes;
        h('div', { class: 'verdict ' + (yes ? 'yes' : part ? '' : 'no') }, row,
          kind === 'den' ? `${pct(v)} 복원 · ${yes ? '충분' : part ? '부분적' : '찾지 못함'}`
                         : `${pct(v)} 파괴 · ${yes ? '필요' : part ? '부분적' : '찾지 못함'}`);
      });
    }
    function draw() {
      btns.forEach(([k, b]) => b.classList.toggle('active', k === gate));
      // diagram
      svg.innerHTML = '';
      const P = { A: [60, 60], B: [60, 160], C: [170, 110], O: [262, 110] };
      [['A', 'C'], ['B', 'C'], ['C', 'O']].forEach(([a, b]) => {
        s('path', { d: band(P[a][0] + 28, P[a][1], P[b][0] - 28, P[b][1]), fill: 'none', stroke: '#c9ccd2', 'stroke-width': 2 }, svg);
      });
      ['A', 'B', 'C'].forEach(k => {
        s('rect', { x: P[k][0] - 28, y: P[k][1] - 22, width: 56, height: 44, rx: 6, fill: '#fff', stroke: C.a, 'stroke-width': 1.5 }, svg);
        s('text', { x: P[k][0], y: P[k][1] + 6, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700, fill: C.a }, svg, k);
      });
      s('text', { x: P.C[0], y: P.C[1] + 38, 'text-anchor': 'middle', 'font-size': 11, fill: '#555' }, svg, G[gate].txt);
      s('rect', { x: P.O[0] - 26, y: P.O[1] - 18, width: 52, height: 36, rx: 6, fill: '#fafafa', stroke: '#bbb' }, svg);
      s('text', { x: P.O[0], y: P.O[1] + 4, 'text-anchor': 'middle', 'font-size': 11, fill: '#555' }, svg, '출력');
      s('text', { x: 10, y: 200, 'font-size': 10.5, fill: '#888' }, svg, 'clean: A = B = 1, corrupted: A = B = 0');

      const den = [['A', run(1, 0).out], ['B', run(0, 1).out], ['C', run(0, 0, 1).out]];
      const noi = [['A', 1 - run(0, 1).out], ['B', 1 - run(1, 0).out], ['C', 1 - run(1, 1, 0).out]];
      panel(pDen, 'Denoising (clean → corrupted)', '패치한 것만으로 행동을 되살릴 수 있는가? = 충분성(sufficiency)', den, 'den');
      panel(pNoi, 'Noising (corrupted → clean)', '패치한 것을 망가뜨리면 행동이 무너지는가? = 필요성(necessity)', noi, 'noi');
      const N = {
        and: '<b>AND</b>: A와 B가 <em>둘 다</em> 있어야 C가 켜진다. Denoising으로 A 하나만 되살리면 B가 여전히 corrupted라 아무 일도 일어나지 않는다. 그래서 denoising은 C만 찾고, noising은 A, B, C를 모두 찾는다. (Heimersheim & Nanda의 “Nobel Peace” 예시가 이 경우다.)',
        or: '<b>OR</b>: A나 B 중 하나만 있어도 C가 켜진다. 반대로 이번에는 noising으로 A 하나를 망가뜨려도 B가 메워 주므로 아무 변화가 없다. Denoising은 셋을 다 찾지만 noising은 C만 찾는다. IOI의 Backup Name Mover가 이런 구조다.',
        add: '<b>ADD</b>: A와 B가 독립적으로 절반씩 기여한다. 이때는 두 방향이 같은 답(각 50%)을 준다. 실제 모델은 대개 이 세 구조가 섞여 있어, 한 방향의 결과만으로 회로 전체를 판단하면 안 된다.'
      };
      note.innerHTML = N[gate];
    }
    draw();
  }

  /* ================================================================
     IOI-style residual-stream patching heatmap (illustrative values)
     ================================================================ */
  function heatmap() {
    const root = document.getElementById('heat-viz');
    if (!root) return;
    const toks = ['When', 'Mary', 'and', 'John', 'went', 'to', 'the', 'store', ',', 'John', 'gave', 'a', 'drink', 'to'];
    const role = { 1: 'IO', 3: 'S1', 9: 'S2', 13: 'END' };
    const L = 12;
    const modes = {
      s2: {
        lab: 'S2 교체 (…, Mary gave a drink to)', first: 9,
        corr: ['When', 'Mary', 'and', 'John', 'went', 'to', 'the', 'store', ',', 'Mary', 'gave', 'a', 'drink', 'to'],
        val(l, p) {
          if (p < 9) return 0;
          if (p === 9) return [1, 1, 1, 1, 1, 1, 1, 0.7, 0.25, 0.06, 0.03, 0.02][l];
          if (p === 13) return [0, 0, 0, 0.01, 0.01, 0.02, 0.04, 0.3, 0.75, 0.94, 1, 1][l];
          return l >= 4 && l <= 8 ? 0.03 : 0.01;
        },
        why(l, p) {
          if (p < 9) return '이 위치는 교체된 토큰(S2)보다 앞에 있다. Causal mask 때문에 두 실행의 activation이 완전히 같으므로 패치 효과는 정확히 0이다.';
          if (p === 9) return l <= 6 ? '“John이 반복되었다”는 신호가 아직 S2 위치에 머물러 있다. 여기를 clean으로 되돌리면 이후 계산이 모두 정상적으로 진행된다.' : '층 7–8의 S-Inhibition Head가 신호를 END로 옮긴 뒤에는, S2 위치를 되돌려도 늦었다.';
          if (p === 13) return l <= 6 ? '아직 END 위치에는 중복 정보가 도착하지 않았다.' : '중복 신호가 END로 옮겨진 뒤(층 7 이후)부터는 END의 residual stream만 되돌려도 답이 복원된다.';
          return '이 위치는 회로에서 거의 쓰이지 않는다.';
        }
      },
      io: {
        lab: 'IO 이름 교체 (When Alice and John …)', first: 1,
        corr: ['When', 'Alice', 'and', 'John', 'went', 'to', 'the', 'store', ',', 'John', 'gave', 'a', 'drink', 'to'],
        val(l, p) {
          if (p < 1) return 0;
          if (p === 1) return [1, 1, 1, 1, 1, 1, 1, 1, 1, 0.55, 0.2, 0.05][l];
          if (p === 13) return [0, 0, 0, 0, 0.01, 0.01, 0.02, 0.03, 0.05, 0.45, 0.82, 1][l];
          return 0.02;
        },
        why(l, p) {
          if (p < 1) return '교체된 토큰보다 앞이라 두 실행이 동일하다(효과 0).';
          if (p === 1) return l <= 8 ? '“Mary”라는 이름의 정체가 IO 위치에 있다. Name Mover가 아직 읽어 가기 전이므로 여기를 되돌리면 복원된다.' : '층 9–10의 Name Mover Head가 IO 이름을 END로 복사한 뒤라 IO 위치의 영향이 줄어든다.';
          if (p === 13) return l <= 8 ? 'END에는 아직 IO의 정체가 도착하지 않았다.' : 'Name Mover 이후의 END residual stream에는 “Mary를 말하라”는 정보가 이미 담겨 있다.';
          return '이 위치는 회로에서 거의 쓰이지 않는다.';
        }
      }
    };
    let mode = 's2';
    const ctr = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctr, 'Corrupted 프롬프트');
    const btns = Object.keys(modes).map(k => {
      const b = h('button', { class: 'viz-btn' }, ctr, modes[k].lab);
      b.onclick = () => { mode = k; draw(); };
      return [k, b];
    });
    const W = 1000, H = 418;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}` }, root);
    const T = tip(root);
    const note = h('div', { class: 'viz-note' }, root);
    const x0 = 120, y0 = 74, cw = 58, ch = 24;
    function draw() {
      btns.forEach(([k, b]) => b.classList.toggle('active', k === mode));
      const M = modes[mode];
      svg.innerHTML = '';
      s('text', { x: x0 - 10, y: 18, 'font-size': 13, fill: '#777', 'text-anchor': 'end' }, svg, 'clean');
      s('text', { x: x0 - 10, y: 36, 'font-size': 13, fill: '#777', 'text-anchor': 'end' }, svg, 'corrupted');
      toks.forEach((t, p) => {
        const cx = x0 + p * cw + cw / 2;
        const diff = M.corr[p] !== t;
        s('text', { x: cx, y: 18, 'text-anchor': 'middle', 'font-size': 14, 'font-family': 'Menlo, monospace', fill: diff ? CLEAN : '#333', 'font-weight': diff ? 700 : 400 }, svg, t);
        s('text', { x: cx, y: 36, 'text-anchor': 'middle', 'font-size': 14, 'font-family': 'Menlo, monospace', fill: diff ? CORR : '#bbb', 'font-weight': diff ? 700 : 400 }, svg, M.corr[p]);
        if (role[p]) s('text', { x: cx, y: 54, 'text-anchor': 'middle', 'font-size': 12, fill: C.a, 'font-weight': 700 }, svg, role[p]);
      });
      for (let l = 0; l < L; l++) {
        s('text', { x: x0 - 10, y: y0 + l * ch + ch / 2 + 4, 'text-anchor': 'end', 'font-size': 13, fill: '#777' }, svg, `layer ${l}`);
        toks.forEach((t, p) => {
          const v = M.val(l, p);
          const r = s('rect', { class: 'cell', x: x0 + p * cw + 1, y: y0 + l * ch + 1, width: cw - 2, height: ch - 2, rx: 2,
            fill: v === 0 ? '#f6f6f6' : `rgba(60,154,95,${0.08 + 0.92 * v})` }, svg);
          r.addEventListener('mousemove', e => T.show(e, `<b>layer ${l}, “${t}”</b> (resid_pre)<br>복원률 ≈ ${pct(v)}<br>${M.why(l, p)}`));
          r.addEventListener('mouseleave', () => T.hide());
        });
      }
      const ly = y0 + L * ch + 22;
      s('text', { x: x0, y: ly, 'font-size': 13, fill: '#777' }, svg, '각 칸: 그 (층, 위치)의 residual stream만 clean 값으로 덮어쓴 denoising 실험의 정규화된 logit difference');
      const gx = x0 + 30;
      for (let i = 0; i <= 10; i++) s('rect', { x: gx + i * 16, y: ly + 10, width: 16, height: 10, fill: i === 0 ? '#f6f6f6' : `rgba(60,154,95,${0.08 + 0.92 * i / 10})` }, svg);
      s('text', { x: gx - 6, y: ly + 19, 'text-anchor': 'end', 'font-size': 12, fill: '#777' }, svg, '0%');
      s('text', { x: gx + 182, y: ly + 19, 'font-size': 12, fill: '#777' }, svg, '100%');
      note.innerHTML = mode === 's2'
        ? '두 번째 John(S2)을 Mary로 바꾸면 “누가 반복되었는가”만 달라진다. 그래서 이 실험은 <b>중복 신호</b>가 어디에 있는지를 추적한다. 신호는 S2 위치에 머물다가 층 7–8 근처에서 END로 건너간다. 칸에 마우스를 올려 해석을 확인해 보자.'
        : '첫 번째 이름(IO)을 Alice로 바꾸면 이번에는 <b>정답 이름의 정체</b>가 어디에 있는지를 추적한다. 정보는 IO 위치에 머물다가 Name Mover가 있는 층 9–10에서 END로 복사된다. 같은 모델, 같은 패치 방법이라도 corrupted 프롬프트에 따라 전혀 다른 지도가 나온다.';
    }
    draw();
  }

  /* ================================================================
     Attribution patching: linear estimate vs true patch on the toy
     ================================================================ */
  function attribution() {
    const root = document.getElementById('attr-viz');
    if (!root) return;
    let g = 1.2, sel = 'S';
    const comps = ['D', 'I', 'S', 'N', 'M'];
    const ctr = h('div', { class: 'viz-controls' }, root);
    const sl = h('label', { class: 'viz-slider' }, ctr);
    h('span', { class: 'viz-label' }, sl, 'S의 포화 정도 g');
    const inp = h('input', { type: 'range', min: 0.1, max: 3, step: 0.05, value: g }, sl);
    const gv = h('span', { class: 'val' }, sl, g.toFixed(2));
    h('span', { class: 'viz-label' }, ctr, '점을 클릭하면 오른쪽에 보간 곡선이 표시된다');
    const wrap = h('div', { class: 'attr-wrap' }, root);
    const sv1 = s('svg', { viewBox: '0 0 420 370' }, wrap);
    const sv2 = s('svg', { viewBox: '0 0 420 370' }, wrap);
    const T = tip(root);
    const note = h('div', { class: 'viz-note' }, root);

    function compute() {
      const clean = TOY.run(1, {}, g), corr = TOY.run(-1, {}, g);
      const denom = clean.LD - corr.LD;
      return comps.map(k => {
        const f = x => TOY.run(1, { [k]: x }, g).LD;
        const eps = 1e-4;
        const grad = (f(clean[k] + eps) - f(clean[k] - eps)) / (2 * eps);
        const dx = corr[k] - clean[k];
        const est = grad * dx, tru = f(corr[k]) - clean.LD;
        return { k, est: est / denom, tru: tru / denom, f, x0: clean[k], dx, grad, base: clean.LD, denom };
      });
    }
    function draw() {
      const R = compute();
      // scatter
      sv1.innerHTML = '';
      const lo = -1.6, hi = 0.6, X = v => 66 + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * 334, Y = v => 290 - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * 260;
      s('text', { x: 0, y: 16, 'font-size': 14, 'font-weight': 600 }, sv1, '부품별 noising 효과: 실제 값 vs 선형 근사');
      [-1.5, -1, -0.5, 0, 0.5].forEach(t => {
        s('line', { x1: X(t), x2: X(t), y1: 30, y2: 290, stroke: '#f0f0f0' }, sv1);
        s('line', { x1: 66, x2: 400, y1: Y(t), y2: Y(t), stroke: '#f0f0f0' }, sv1);
        s('text', { x: X(t), y: 304, 'text-anchor': 'middle', 'font-size': 12, fill: '#888' }, sv1, pct(t));
        s('text', { x: 60, y: Y(t) + 4, 'text-anchor': 'end', 'font-size': 12, fill: '#888' }, sv1, pct(t));
      });
      s('line', { x1: X(lo), y1: Y(lo), x2: X(hi), y2: Y(hi), stroke: '#999', 'stroke-dasharray': '4 3' }, sv1);
      s('text', { x: X(0.45), y: Y(0.55), 'font-size': 12, fill: '#999', 'text-anchor': 'end' }, sv1, 'y = x');
      s('text', { x: 225, y: 322, 'text-anchor': 'middle', 'font-size': 13, fill: '#555' }, sv1, 'Attribution patching 추정 (기울기 × 차이)');
      s('text', { x: 12, y: 160, 'font-size': 13, fill: '#555', transform: 'rotate(-90 12 160)', 'text-anchor': 'middle' }, sv1, '실제 activation patching');
      R.forEach(r => {
        const off = r.k === 'I' ? 11 : 0;
        const gg = s('g', { class: 'pt' + (r.k === sel ? ' sel' : ''), transform: `translate(${off},${-off})` }, sv1);
        s('circle', { cx: X(r.est), cy: Y(r.tru), r: 9, fill: r.k === 'N' || r.k === 'M' ? C.m : C.a, 'fill-opacity': 0.85 }, gg);
        s('text', { x: X(r.est), y: Y(r.tru) + 4, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: '#fff' }, gg, r.k);
        gg.addEventListener('click', () => { sel = r.k; draw(); });
        gg.addEventListener('mousemove', e => T.show(e, `<b>${r.k}</b> (${TOY.info[r.k].role})<br>추정 ${pct(r.est)} · 실제 ${pct(r.tru)}`));
        gg.addEventListener('mouseleave', () => T.hide());
      });
      // interpolation curve
      sv2.innerHTML = '';
      const r = R.find(z => z.k === sel);
      const pts = [];
      for (let i = 0; i <= 60; i++) { const lam = i / 60; pts.push([lam, (r.f(r.x0 + lam * r.dx) - r.base) / r.denom]); }
      const ys = pts.map(p => p[1]).concat([0, r.est]);
      let ylo = Math.min(...ys), yhi = Math.max(...ys);
      if (yhi - ylo < 0.2) { yhi += 0.1; ylo -= 0.1; }
      const pad = (yhi - ylo) * 0.08; ylo -= pad; yhi += pad;
      const XX = l => 60 + l * 330, YY = v => 290 - ((v - ylo) / (yhi - ylo)) * 250;
      s('text', { x: 0, y: 16, 'font-size': 14, 'font-weight': 600 }, sv2, `${r.k}를 clean → corrupted로 서서히 옮길 때`);
      [0, 0.25, 0.5, 0.75, 1].forEach(t => {
        s('line', { x1: XX(t), x2: XX(t), y1: 36, y2: 290, stroke: '#f0f0f0' }, sv2);
        s('text', { x: XX(t), y: 304, 'text-anchor': 'middle', 'font-size': 12, fill: '#888' }, sv2, t);
      });
      const ticks = 5;
      for (let i = 0; i <= ticks; i++) {
        const v = ylo + (yhi - ylo) * i / ticks;
        s('text', { x: 54, y: YY(v) + 3, 'text-anchor': 'end', 'font-size': 12, fill: '#888' }, sv2, pct(v));
      }
      if (ylo < 0 && yhi > 0) s('line', { x1: 60, x2: 390, y1: YY(0), y2: YY(0), stroke: '#bbb' }, sv2);
      s('path', { d: 'M' + pts.map(p => `${XX(p[0])},${YY(p[1])}`).join(' L'), fill: 'none', stroke: C.m, 'stroke-width': 2.5 }, sv2);
      s('line', { x1: XX(0), y1: YY(0), x2: XX(1), y2: YY(r.est), stroke: C.q, 'stroke-width': 2, 'stroke-dasharray': '5 4' }, sv2);
      s('circle', { cx: XX(1), cy: YY(r.tru), r: 5, fill: C.m }, sv2);
      s('circle', { cx: XX(1), cy: YY(r.est), r: 5, fill: C.q }, sv2);
      s('text', { x: 225, y: 322, 'text-anchor': 'middle', 'font-size': 13, fill: '#555' }, sv2, 'λ (0 = clean 값, 1 = corrupted 값)');
      s('line', { x1: 60, x2: 82, y1: 346, y2: 346, stroke: C.m, 'stroke-width': 2.5 }, sv2);
      s('text', { x: 87, y: 350, 'font-size': 12.5 }, sv2, '실제 patching 효과');
      s('line', { x1: 220, x2: 242, y1: 346, y2: 346, stroke: C.q, 'stroke-width': 2, 'stroke-dasharray': '5 4' }, sv2);
      s('text', { x: 247, y: 350, 'font-size': 12.5 }, sv2, '선형 근사(λ = 0 접선)');
      const ratio = Math.abs(r.tru) > 1e-6 ? r.est / r.tru : 1;
      let msg = `<b>${r.k}</b>: 실제 효과 <b>${pct(r.tru)}</b>, attribution 추정 <b>${pct(r.est)}</b>. `;
      if (r.k === 'N' || r.k === 'M') msg += '출력에 곧바로 더해지는 부품이라 효과가 정확히 선형이고, 추정이 완벽하다.';
      else if (Math.abs(ratio - 1) < 0.15) msg += 'g가 작아 S가 포화되지 않았으므로 곡선이 거의 직선이고, 한 번의 backward pass로 얻은 추정이 정확하다.';
      else if (ratio < 0.3) msg += `clean 실행에서 tanh가 포화되어 기울기가 거의 0이므로, 선형 근사가 실제 효과의 ${(ratio * 100).toFixed(0)}%만 잡아낸다. 곡선은 처음엔 평평하다가 뒤늦게 꺾인다. g를 낮춰 보자.`;
      else msg += `tanh와 sigmoid 때문에 곡선이 휘어 있어, 출발점의 접선이 실제 효과의 ${(ratio * 100).toFixed(0)}%를 예측한다. g를 더 낮추면 거의 직선이 된다.`;
      note.innerHTML = msg;
    }
    inp.oninput = () => { g = +inp.value; gv.textContent = g.toFixed(2); draw(); };
    draw();
  }

  /* ================================================================
     Metrics: logit diff vs logprob vs prob vs reciprocal rank
     ================================================================ */
  function metrics() {
    const root = document.getElementById('met-viz');
    if (!root) return;
    const toks = ['Mary', 'John', 'them', 'the', 'her'];
    const corr = [0, 4, 3.5, 2.5, 2], clean = [8, 1, 3.5, 2.5, 2];
    let lam = 0.45;
    const logits = l => corr.map((c, i) => c + l * (clean[i] - c));
    function m(l) {
      const z = logits(l), mx = Math.max(...z), ex = z.map(v => Math.exp(v - mx)), Z = ex.reduce((a, b) => a + b, 0);
      const p = ex[0] / Z, rank = z.filter(v => v > z[0]).length;
      return { ld: z[0] - z[1], lp: Math.log(p), p, rr: 1 / (rank + 1), z, probs: ex.map(v => v / Z) };
    }
    const m0 = m(0), m1 = m(1);
    const norm = (k, v) => (v - m0[k]) / (m1[k] - m0[k]);
    const series = [
      ['ld', 'Logit difference (Mary − John)', C.q, ''],
      ['lp', 'Log prob(Mary)', C.v, ''],
      ['p', 'Probability(Mary)', C.m, ''],
      ['rr', 'Reciprocal rank(Mary)', C.k, '5 4']
    ];
    const ctr = h('div', { class: 'viz-controls' }, root);
    const sl = h('label', { class: 'viz-slider' }, ctr);
    h('span', { class: 'viz-label' }, sl, '패치 진행도 λ');
    const inp = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: lam }, sl);
    const lv = h('span', { class: 'val' }, sl, lam.toFixed(2));
    const wrap = h('div', { class: 'met-wrap' }, root);
    const left = h('div', {}, wrap);
    const leg = h('div', { class: 'met-legend' }, left);
    series.forEach(([, lab, col, dash]) => h('span', {}, leg, `<i style="background:${col};${dash ? 'background:repeating-linear-gradient(90deg,' + col + ' 0 5px,transparent 5px 9px)' : ''}"></i>${lab}`));
    const svg = s('svg', { viewBox: '0 0 560 300' }, left);
    const right = h('div', {}, wrap);
    const lgt = h('div', {}, right);
    const note = h('div', { class: 'viz-note', style: 'margin-top:10px' }, right);
    const X = l => 50 + l * 490, Y = v => 260 - v * 230;
    function draw() {
      svg.innerHTML = '';
      [0, 0.25, 0.5, 0.75, 1].forEach(t => {
        s('line', { x1: X(0), x2: X(1), y1: Y(t), y2: Y(t), stroke: '#f0f0f0' }, svg);
        s('text', { x: 44, y: Y(t) + 3, 'text-anchor': 'end', 'font-size': 12, fill: '#888' }, svg, pct(t));
        s('text', { x: X(t), y: 278, 'text-anchor': 'middle', 'font-size': 12, fill: '#888' }, svg, t);
      });
      s('text', { x: 295, y: 296, 'text-anchor': 'middle', 'font-size': 13, fill: '#555' }, svg, 'λ: corrupted logits(0) → clean logits(1)');
      series.forEach(([k, , col, dash]) => {
        const pts = [];
        for (let i = 0; i <= 200; i++) { const l = i / 200; pts.push(`${X(l)},${Y(norm(k, m(l)[k]))}`); }
        s('path', { d: 'M' + pts.join(' L'), fill: 'none', stroke: col, 'stroke-width': 2.2, 'stroke-dasharray': dash }, svg);
      });
      s('line', { x1: X(lam), x2: X(lam), y1: Y(1.02), y2: Y(0), stroke: '#222', 'stroke-width': 1 }, svg);
      const cur = m(lam);
      series.forEach(([k, , col]) => s('circle', { cx: X(lam), cy: Y(norm(k, cur[k])), r: 4, fill: col, stroke: '#fff' }, svg));
      // logits panel
      lgt.innerHTML = '<div class="viz-label" style="margin-bottom:4px">λ에서의 logit과 확률</div>';
      cur.z.forEach((v, i) => {
        const row = h('div', { class: 'logit-row' + (i === 0 ? ' ans' : i === 1 ? ' wrong' : '') }, lgt);
        h('div', { class: 'lbl' }, row, toks[i]);
        const bg = h('div', { class: 'bg' }, row);
        h('div', { class: 'bar', style: `width:${(v / 8) * 100}%` }, bg);
        h('div', { class: 'num' }, row, `${v.toFixed(2)} · ${(cur.probs[i] * 100).toFixed(1)}%`);
      });
      const vals = series.map(([k, lab]) => `${lab.split(' (')[0]}: <b>${pct(norm(k, cur[k]))}</b>`).join('<br>');
      let msg = vals + '<br>';
      if (lam < 0.3) msg += '<span style="color:#666">아직 Mary가 상위권이 아니라 확률과 순위는 거의 움직이지 않는다. Logit difference와 log prob는 이 구간의 부분 기여도 보여 준다.</span>';
      else if (lam < 0.62) msg += '<span style="color:#666">Mary가 다른 후보들을 추월하는 구간. 같은 logit 변화가 확률에서는 급격한 점프로, 순위에서는 계단으로 나타난다.</span>';
      else msg += '<span style="color:#666">Mary가 이미 1위다. Log prob와 확률은 포화되어 더 이상 거의 움직이지 않지만, logit difference는 계속 선형으로 늘어난다.</span>';
      note.innerHTML = msg;
    }
    inp.oninput = () => { lam = +inp.value; lv.textContent = lam.toFixed(2); draw(); };
    draw();
  }

  function init() { hero(); ablation(); gates(); heatmap(); attribution(); metrics(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
