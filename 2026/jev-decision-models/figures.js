/* Interactive figures for "Jev와 판단 모델".
   hero: concept only. calib-viz: toy calculation. gate-viz: arXiv 2609.34024, Table 2 (all items) and Table S4 (Jev rows). */
(function () {
  const { s, h, axes, poly, slider, buttons, C } = VIZ;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = 'rgba(0,0,0,0.55)';

  /* ---------- hero: token by token vs. all options at once ---------- */
  (function () {
    const root = document.getElementById('hero-viz'); if (!root) return;
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 320', role: 'img', 'aria-label': 'LLM은 토큰을 하나씩 쓰고 판단 모델은 보기마다 확률을 한 번에 돌려준다' }, wrap);
    // shared input card
    s('rect', { x: 24, y: 92, width: 150, height: 136, rx: 10, fill: '#fff', stroke: 'rgba(0,0,0,0.3)', 'stroke-width': 1.5 }, svg);
    s('text', { x: 99, y: 118, 'font-size': 14, 'font-weight': 600, fill: C.ink, 'text-anchor': 'middle' }, svg, '고객 문의');
    [[110, 138], [94, 154], [104, 170]].forEach(([w, y]) => s('rect', { x: 44, y, width: w, height: 6, rx: 3, fill: C.el }, svg));
    s('text', { x: 99, y: 208, 'font-size': 13, fill: G, 'text-anchor': 'middle' }, svg, '어느 팀으로?');
    const wire = (d, c) => s('path', { d, fill: 'none', stroke: c, 'stroke-width': 2 }, svg);
    wire('M174,136 C210,136 206,62 236,62', C.m); wire('M174,184 C210,184 206,222 236,222', C.a);
    const box = (y, t, c, l) => {
      s('rect', { x: 236, y: y - 26, width: 104, height: 52, rx: 9, fill: l, stroke: c, 'stroke-width': 1.5 }, svg);
      s('text', { x: 288, y: y + 5, 'font-size': 14, 'font-weight': 600, fill: C.ink, 'text-anchor': 'middle' }, svg, t);
    };
    box(62, 'LLM', C.m, C.ml); box(222, '판단 모델', C.a, C.al);
    // token lane
    const words = [['이', 34], ['문의는', 64], ['결제를', 64], ['취소해', 64], ['달라는', 64], ['뜻이므로', 78], ['환불', 52]];
    let x = 366;
    const toks = words.map(([t, w], i) => {
      const last = i === words.length - 1, g = s('g', { style: 'transition:opacity .25s' }, svg);
      s('rect', { x, y: 44, width: w, height: 36, rx: 6, fill: last ? C.m : C.ml, stroke: C.m }, g);
      s('text', { x: x + w / 2, y: 67, 'font-size': 14, fill: last ? '#fff' : C.ink, 'text-anchor': 'middle' }, g, t);
      x += w + 8; return g;
    });
    s('text', { x: 366, y: 106, 'font-size': 12.5, fill: G }, svg, '한 번에 토큰 하나씩');
    // probability lane
    const opts = [['환불', 0.86], ['배송', 0.07], ['기술 지원', 0.05], ['기타', 0.02]], bx = 446, bw = 330;
    const bars = opts.map(([t, p], i) => {
      const y = 160 + i * 32;
      s('text', { x: bx - 12, y: y + 14, 'font-size': 13.5, fill: C.ink, 'text-anchor': 'end' }, svg, t);
      s('rect', { x: bx, y, width: bw, height: 19, rx: 4, fill: C.el }, svg);
      const r = s('rect', { x: bx, y, width: bw * p, height: 19, rx: 4, fill: i ? '#bba9ea' : C.a, style: 'transition:width .5s ease-out' }, svg);
      const v = s('text', { x: bx + bw + 14, y: y + 15, 'font-size': 13.5, 'font-weight': i ? 400 : 700, fill: i ? G : C.a, style: 'transition:opacity .3s' }, svg, p.toFixed(2));
      return { r, v, p };
    });
    s('text', { x: bx, y: 304, 'font-size': 12.5, fill: G }, svg, '모든 보기의 확률을 한꺼번에');
    if (still) return;
    let k = 0;
    const draw = () => {
      toks.forEach((g, i) => g.setAttribute('opacity', i < k ? 1 : 0));
      bars.forEach(b => { b.r.setAttribute('width', k >= 1 ? bw * b.p : 0); b.r.style.width = (k >= 1 ? bw * b.p : 0) + 'px'; b.v.setAttribute('opacity', k >= 1 ? 1 : 0); });
    };
    draw();
    setInterval(() => { k = k >= 14 ? 0 : k + 1; draw(); }, 480);
  })();

  /* ---------- calib-viz: inflated confidence (toy) ---------- */
  (function () {
    const root = document.getElementById('calib-viz'); if (!root) return;
    const acc = [0.55, 0.65, 0.75, 0.85, 0.95], TH = 0.9;
    const infl = (p, k) => 1 / (1 + Math.pow((1 - p) / p, k));
    // P(conf of a right answer > conf of a wrong one), ties count half; depends on the order of groups only
    let win = 0, nR = 0, nW = 0;
    acc.forEach((a, i) => { nR += a; nW += 1 - a; acc.forEach((b, j) => { win += a * (1 - b) * (i > j ? 1 : i === j ? 0.5 : 0); }); });
    const auroc = win / (nR * nW);
    const ctl = h('div', { class: 'viz-controls' }, root);
    const kpi = h('div', { class: 'kpi' }, root);
    const card = (l, c) => { const d = h('div', {}, kpi); h('div', { class: 'lab' }, d, l); return h('div', { class: 'val ' + c }, d, ''); };
    const kE = card('ECE (작을수록 좋음)', 'a'), kA = card('AUROC (클수록 좋음)', 'q'), kN = card('0.9 이상인 문제', 'm'), kW = card('그중 오답', 'k');
    const wrap = h('div', { class: 'viz-scroll', style: 'margin-top:12px' }, root);
    const svg = s('svg', { viewBox: '0 0 900 390' }, wrap);
    s('text', { x: 66, y: 22, 'font-size': 13, 'font-weight': 600, fill: C.ink }, svg, '말한 확신도와 실제 정답률');
    const bx = { x0: 66, x1: 376, y0: 36, y1: 336 };
    const tk = [0.5, 0.6, 0.7, 0.8, 0.9, 1];
    const ax = axes(svg, bx, [0.5, 1], [0.5, 1], { xlog: false, xticks: tk, yticks: tk, xfmt: v => v.toFixed(1), yfmt: v => v.toFixed(1), xlabel: '모델이 말한 확신도', ylabel: '실제 정답률' });
    const zone = s('rect', { x: ax.X(TH), y: bx.y0, width: bx.x1 - ax.X(TH), height: bx.y1 - bx.y0, fill: C.m, opacity: 0.12 }, svg);
    zone.setAttribute('pointer-events', 'none');
    s('line', { x1: ax.X(TH), x2: ax.X(TH), y1: bx.y0, y2: bx.y1, stroke: C.m, 'stroke-width': 1.5 }, svg);
    s('path', { d: poly([[ax.X(0.5), ax.Y(0.5)], [ax.X(1), ax.Y(1)]]), stroke: G, 'stroke-dasharray': '5 5', fill: 'none' }, svg);
    s('text', { x: ax.X(0.535), y: ax.Y(0.95), 'font-size': 12, fill: G }, svg, '점선 위 = 보정됨');
    const gaps = acc.map(() => s('line', { stroke: C.k, 'stroke-width': 2, opacity: 0.6 }, svg));
    const path = s('path', { fill: 'none', stroke: C.a, 'stroke-width': 2 }, svg);
    const dots = acc.map(() => s('circle', { r: 6.5, fill: C.a, stroke: '#fff', 'stroke-width': 1.5 }, svg));
    // right panel: five groups of 100 questions
    const RX = 548, cw = 5.6, ch = 21;
    s('text', { x: 432, y: 22, 'font-size': 13, 'font-weight': 600, fill: C.ink }, svg, '문제 묶음 (막대 하나가 100문제)');
    s('text', { x: 432, y: 54, 'font-size': 12, fill: G }, svg, '확신도');
    s('rect', { x: RX, y: 44, width: 11, height: 11, rx: 2, fill: C.v }, svg); s('text', { x: RX + 17, y: 54, 'font-size': 12, fill: G }, svg, '정답');
    s('rect', { x: RX + 62, y: 44, width: 11, height: 11, rx: 2, fill: C.k }, svg); s('text', { x: RX + 79, y: 54, 'font-size': 12, fill: G }, svg, '오답');
    const rows = acc.slice().reverse().map((a, i) => {
      const y = 74 + i * 52;
      const bg = s('rect', { x: 422, y: y - 8, width: 456, height: 44, rx: 6, fill: C.ml, stroke: C.m }, svg);
      const c = s('text', { x: 434, y: y + 19, 'font-size': 15, 'font-weight': 700, fill: C.a }, svg, '');
      const st = s('text', { x: 482, y: y + 19, 'font-size': 12, fill: C.m, 'font-weight': 600 }, svg, '');
      const g = s('g', {}, svg);
      s('rect', { x: RX, y: y + 3, width: 250 * a, height: ch, fill: C.v, opacity: 0.85 }, g);
      s('rect', { x: RX + 250 * a, y: y + 3, width: 250 * (1 - a), height: ch, fill: C.k, opacity: 0.85 }, g);
      s('text', { x: RX + 260, y: y + 19, 'font-size': 12, fill: C.ink }, svg, Math.round(a * 100) + '개 맞음');
      return { a, bg, c, st, g };
    });
    s('text', { x: 432, y: 352, 'font-size': 12.5, fill: G }, svg, '색칠된 줄만 문턱값 0.9 이상이라 자동으로 처리된다.');
    function draw(k) {
      let e = 0, n = 0, w = 0; const pts = [];
      acc.forEach((a, i) => {
        const c = infl(a, k); e += Math.abs(c - a) / acc.length;
        const X = ax.X(Math.min(c, 1)), Y = ax.Y(a); pts.push([X, Y]);
        dots[i].setAttribute('cx', X); dots[i].setAttribute('cy', Y);
        Object.entries({ x1: X, x2: ax.X(a), y1: Y, y2: Y }).forEach(([p, v]) => gaps[i].setAttribute(p, v));
      });
      path.setAttribute('d', poly(pts));
      rows.forEach(r => {
        const c = infl(r.a, k), on = c >= TH - 1e-9; if (on) { n += 100; w += Math.round((1 - r.a) * 100); }
        r.bg.setAttribute('opacity', on ? 1 : 0); r.c.textContent = c > 0.994 ? '0.99+' : c.toFixed(2); r.st.textContent = on ? '자동 처리' : '';
        r.g.setAttribute('opacity', on ? 1 : 0.4);
      });
      kE.textContent = e.toFixed(3); kA.textContent = auroc.toFixed(2); kN.textContent = n + '개';
      kW.textContent = n ? w + '개 (' + Math.round(w / n * 100) + '%)' : '없음';
    }
    slider(ctl, '확신도 부풀리기', { min: 0.6, max: 3, step: 0.1, value: 2, fmt: v => v === 1 ? '없음 (보정됨)' : v < 1 ? '줄임 ×' + v.toFixed(1) : '×' + v.toFixed(1) }, draw);
    draw(2);
  })();

  /* ---------- gate-viz: accept / escalate with the medical benchmark's published numbers ---------- */
  (function () {
    const root = document.getElementById('gate-viz'); if (!root) return;
    // [coverage %, accuracy of accepted answers %] at: accept all, >=0.5, >=0.8, >=0.9
    const D = {
      MetaMedQA: { ko: '의학 시험 문제', v: [[100, 74.8], [88.1, 81.3], [63.1, 91.3], [52.9, 93.4]] },
      PubMedQA: { ko: '논문 초록 읽기', v: [[100, 78.4], [97.8, 78.9], [85.0, 84.2], [76.8, 87.8]] },
      'DiagnosisArena-MCQ': { ko: '까다로운 진단 사례', v: [[100, 59.8], [85.4, 62.9], [34.3, 74.5], [17.3, 75.9]] }
    };
    const T = ['모두 받기', '0.5 이상', '0.8 이상', '0.9 이상'];
    let ds = 'MetaMedQA', t = 3;
    const c1 = h('div', { class: 'viz-controls', style: 'margin-bottom:8px' }, root); h('span', { class: 'viz-label' }, c1, '과제');
    buttons(c1, Object.keys(D).map(k => [k, k]), ds, v => { ds = v; draw(); });
    const c2 = h('div', { class: 'viz-controls' }, root); h('span', { class: 'viz-label' }, c2, '문턱값');
    buttons(c2, T.map((l, i) => [i, l]), t, v => { t = v; draw(); });
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 286' }, wrap);
    const ttl = s('text', { x: 24, y: 24, 'font-size': 13, 'font-weight': 600, fill: C.ink }, svg, '');
    const cells = [];
    for (let i = 0; i < 100; i++) cells.push(s('rect', { x: 24 + (i % 20) * 23, y: 40 + Math.floor(i / 20) * 40, width: 19, height: 34, rx: 4, style: 'transition:fill .3s' }, svg));
    const leg = [[C.v, '받아들인 답: 맞음'], [C.k, '받아들인 답: 틀림'], ['#cfd4db', '넘김']].map(([c, l], i) => {
      const x = [24, 194, 364][i];
      s('rect', { x, y: 258, width: 12, height: 12, rx: 2, fill: c }, svg);
      return [s('text', { x: x + 18, y: 269, 'font-size': 12.5, fill: C.ink }, svg, ''), l];
    });
    // right: accuracy of accepted answers at each threshold
    const bx = { x0: 560, x1: 870, y0: 40, y1: 236 };
    s('text', { x: 560, y: 24, 'font-size': 13, 'font-weight': 600, fill: C.ink }, svg, '받아들인 답의 정답률 (%)');
    const ax = axes(svg, bx, [-0.4, 3.4], [50, 100], { xlog: false, xticks: [0, 1, 2, 3], yticks: [50, 60, 70, 80, 90, 100], xfmt: i => ['모두', '0.5', '0.8', '0.9'][i], xlabel: '문턱값' });
    const line = s('path', { fill: 'none', stroke: C.a, 'stroke-width': 2.5 }, svg);
    const pd = [0, 1, 2, 3].map(() => s('circle', { fill: C.a, stroke: '#fff', 'stroke-width': 1.5 }, svg));
    const pt = [0, 1, 2, 3].map(() => s('text', { 'font-size': 12, 'text-anchor': 'middle', fill: C.a }, svg, ''));
    const note = h('div', { class: 'viz-note' }, root);
    function draw() {
      const d = D[ds], [cov, acc] = d.v[t], ok = Math.round(cov * acc / 100), esc = Math.round(100 - cov), bad = 100 - ok - esc;
      ttl.textContent = `${ds} (${d.ko}) 100문제`;
      cells.forEach((c, i) => c.setAttribute('fill', i < ok ? C.v : i < ok + bad ? C.k : '#cfd4db'));
      [ok, bad, esc].forEach((n, i) => { leg[i][0].textContent = `${leg[i][1]} ${n}`; });
      const P = d.v.map((v, i) => [ax.X(i), ax.Y(v[1])]);
      line.setAttribute('d', poly(P));
      P.forEach((p, i) => {
        pd[i].setAttribute('cx', p[0]); pd[i].setAttribute('cy', p[1]); pd[i].setAttribute('r', i === t ? 8 : 5);
        pt[i].setAttribute('x', p[0]); pt[i].setAttribute('y', p[1] + 24); pt[i].textContent = d.v[i][1].toFixed(1); pt[i].setAttribute('font-weight', i === t ? 700 : 400);
      });
      note.innerHTML = t === 0 ? `모든 답을 받으면 정답률은 <b>${acc}%</b>다.`
        : `확신도 ${T[t]}만 받으면 전체의 <b>${cov.toFixed(1)}%</b>를 자동으로 처리하고, 그중 <b>${acc.toFixed(1)}%</b>가 맞는다. 나머지 ${(100 - cov).toFixed(1)}%는 넘긴다.`;
    }
    draw();
  })();
})();
