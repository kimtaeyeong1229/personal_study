/* Interactive figures for "글자 없이 생각하기".
   trm-viz: numbers from TRM paper Table 1 (Sudoku-Extreme). frontier-viz: toy graph. */
(function () {
  const { s, h, slider, buttons, C } = VIZ;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const arrow = (svg, id, col) => {
    const d = s('defs', {}, svg), m = s('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, d);
    s('path', { d: 'M0,0 L10,5 L0,10 z', fill: col }, m);
  };
  const T = (p, x, y, t, a) => s('text', Object.assign({ x, y, 'font-size': 14, fill: C.ink, 'text-anchor': 'middle' }, a || {}), p, t);

  /* ---------- hero ---------- */
  (function () {
    const root = document.getElementById('hero-viz'); if (!root) return;
    const box = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 330', role: 'img', 'aria-label': '글로 생각하는 모델과 벡터로 생각하는 모델 비교' }, box);
    arrow(svg, 'lr-ar', '#999');
    const line = (x1, y1, x2, y2) => s('line', { x1, y1, x2, y2, stroke: '#999', 'stroke-width': 1.6, 'marker-end': 'url(#lr-ar)' }, svg);
    const pill = (x, y, w, t, f, st) => { const g = s('g', {}, svg); s('rect', { x, y, width: w, height: 40, rx: 8, fill: f, stroke: st, 'stroke-width': 1.4 }, g); T(g, x + w / 2, y + 25, t); return g; };
    const rows = [];
    // top lane
    T(svg, 30, 34, '글로 생각하기', { 'text-anchor': 'start', 'font-weight': 600, fill: C.k });
    pill(30, 62, 96, '3 + 2 = ?', '#fff', '#aaa'); line(130, 82, 156, 82);
    const words = ['먼저', '사과가', '3개', '있고', '2개를', '더하면', '모두'];
    const w = 76, top = words.map((t, i) => pill(162 + i * 86, 62, w, t, C.kl, C.k));
    line(760, 82, 788, 82);
    top.push(pill(794, 62, 70, '5', C.vl, C.v)); rows.push(top);
    // bottom lane
    s('line', { x1: 30, x2: 870, y1: 146, y2: 146, stroke: 'rgba(0,0,0,0.08)' }, svg);
    T(svg, 30, 182, '벡터로 생각하기', { 'text-anchor': 'start', 'font-weight': 600, fill: C.a });
    pill(30, 224, 96, '3 + 2 = ?', '#fff', '#aaa'); line(130, 244, 156, 244);
    const op = [[.9, .25, .55, .15], [.35, .8, .2, .6], [.15, .45, .95, .7]], bot = [];
    op.forEach((v, i) => {
      const x = 176 + i * 130, g = s('g', {}, svg);
      s('rect', { x, y: 196, width: 44, height: 96, rx: 8, fill: '#fff', stroke: C.a, 'stroke-width': 1.4 }, g);
      v.forEach((o, j) => s('rect', { x: x + 9, y: 204 + j * 21, width: 26, height: 17, rx: 3, fill: C.a, 'fill-opacity': o }, g));
      bot.push(g);
      if (i < 2) s('path', { d: `M${x + 50},244 C${x + 75},214 ${x + 100},214 ${x + 124},240`, fill: 'none', stroke: '#999', 'stroke-width': 1.6, 'marker-end': 'url(#lr-ar)' }, svg);
    });
    line(488, 244, 516, 244);
    bot.push(pill(522, 224, 70, '5', C.vl, C.v)); rows.push(bot);
    T(svg, 616, 249, '글자로 바꾸지 않고 다시 입력한다', { 'text-anchor': 'start', 'font-size': 13, fill: '#777' });
    if (still) return;
    let k = 0;
    const draw = () => {
      rows.forEach(r => r.forEach((g, i) => { g.style.transition = 'opacity .5s'; g.style.opacity = i <= k ? 1 : 0.18; }));
      k = k >= 11 ? 0 : k + 1;
    };
    draw(); setInterval(() => { if (!document.hidden) draw(); }, 900);
  })();

  /* ---------- toy graph ---------- */
  (function () {
    const root = document.getElementById('frontier-viz'); if (!root) return;
    const ctl = h('div', { class: 'viz-controls' }, root);
    const box = h('div', { class: 'viz-scroll' }, root);
    const note = h('div', { class: 'viz-note' }, root);
    const N = { S: [40, 150], A: [150, 60], B: [150, 150], C: [150, 240], D: [265, 35], E: [265, 95], F: [265, 165], G: [265, 240], T: [375, 165] };
    const E = ['SA', 'SB', 'SC', 'AD', 'AE', 'BF', 'CG', 'FT'];
    const path = ['S', 'A', 'D', 'E', 'B', 'F', 'T'];
    const lay = [['S'], ['A', 'B', 'C'], ['D', 'E', 'F', 'G'], ['T']];
    const name = { S: '출발', T: '목적' };
    const svg = s('svg', { viewBox: '0 0 900 330' }, box);
    s('line', { x1: 450, x2: 450, y1: 20, y2: 310, stroke: 'rgba(0,0,0,0.1)' }, svg);
    const mk = (ox, title, col) => {
      T(svg, ox + 20, 24, title, { 'text-anchor': 'start', 'font-weight': 600, fill: col });
      const g = s('g', { transform: `translate(${ox + 5},40)` }, svg), ed = {}, nd = {};
      E.forEach(e => { const a = N[e[0]], b = N[e[1]]; ed[e] = s('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: '#ccc', 'stroke-width': 2 }, g); });
      Object.keys(N).forEach(k => {
        const c = s('circle', { cx: N[k][0], cy: N[k][1], r: 21, fill: '#fff', stroke: '#bbb', 'stroke-width': 2 }, g);
        const t = T(g, N[k][0], N[k][1] + 5, name[k] || k, { 'font-size': name[k] ? 12.5 : 14 });
        nd[k] = [c, t];
      });
      return (seen, now, light) => {
        E.forEach(e => ed[e].setAttribute('stroke', seen.includes(e[1]) || now.includes(e[1]) ? col : '#ccc'));
        Object.keys(N).forEach(k => {
          const n = now.includes(k), o = seen.includes(k);
          nd[k][0].setAttribute('fill', n ? col : o ? light : '#fff');
          nd[k][0].setAttribute('stroke', n || o ? col : '#bbb');
          nd[k][1].setAttribute('fill', n ? '#fff' : C.ink);
        });
      };
    };
    const L = mk(0, '글자: 한 번에 점 하나', C.k), R = mk(460, '벡터: 닿은 점을 겹쳐 둔다', C.a);
    const draw = t => {
      t = Math.round(t);
      L(path.slice(0, t), [path[t]], C.kl);
      const r = Math.min(t, 3); R([].concat(...lay.slice(0, r)), lay[r], C.al);
      const a = t >= 6 ? '왼쪽도 6단계 만에 목적지를 찾았다.' : `왼쪽은 지금 <b>${name[path[t]] || path[t]}</b> 한 곳에 있다${t === 3 || t === 4 ? '(막혀서 되돌아온 뒤 다른 길을 골랐다)' : ''}.`;
      const b = t >= 3 ? '오른쪽은 3단계 만에 목적지에 닿았다.' : `오른쪽은 <b>${lay[r].map(k => name[k] || k).join(', ')}</b>를 동시에 들고 있다.`;
      note.innerHTML = t === 0 ? '둘 다 출발점에 있다.' : a + ' ' + b;
    };
    slider(ctl, '단계', { min: 0, max: 6, step: 1, value: 1, fmt: v => `${Math.round(v)}단계` }, draw);
    draw(1);
  })();

  /* ---------- TRM ablation ---------- */
  (function () {
    const root = document.getElementById('trm-viz'); if (!root) return;
    // T cycles, n latent updates per cycle, layers per network call, calls receiving gradient
    const D = {
      trm: { T: 3, n: 6, L: 2, g: 7, acc: 87.4, p: '5M', d: 42, note: '메모를 여섯 번 고치고 답을 한 번 고치는 묶음을 세 번 돈다. 마지막 묶음 전체에 gradient가 흐른다.' },
      one: { T: 3, n: 6, L: 2, g: 2, acc: 56.5, p: '5M', d: 42, note: '계산량은 TRM과 같다. 마지막 두 칸에만 gradient를 보내자 정확도가 HRM 수준으로 떨어진다.' },
      sep: { T: 3, n: 6, L: 2, g: 7, acc: 82.4, p: '10M', d: 42, two: 1, note: '메모용과 답용 네트워크를 따로 두면 파라미터는 두 배인데 정확도는 낮다.' },
      deep: { T: 3, n: 3, L: 4, g: 4, acc: 79.5, p: '10M', d: 48, note: '네트워크를 4층으로 키우고 반복을 줄였다. 깊이는 비슷해도 정확도는 낮다.' },
      few: { T: 2, n: 2, L: 2, g: 3, acc: 73.7, p: '5M', d: 12, note: '반복 횟수를 HRM만큼 줄이면 정확도도 줄어든다. 그래도 HRM보다 높다.' },
      hrm: { T: 2, n: 2, L: 4, g: 2, acc: 55.0, p: '27M', d: 24, two: 1, note: 'HRM: 네트워크 두 개, 각각 4층. gradient는 마지막 두 칸에만 흐른다.' }
    };
    const ctl = h('div', { class: 'viz-controls' }, root);
    const box = h('div', { class: 'viz-scroll' }, root);
    const note = h('div', { class: 'viz-note' }, root);
    const svg = s('svg', { viewBox: '0 0 900 300' }, box);
    const g = s('g', {}, svg);
    const draw = k => {
      const d = D[k]; g.textContent = '';
      T(g, 30, 26, '채점 한 번 사이의 계산 (왼쪽에서 오른쪽으로)', { 'text-anchor': 'start', 'font-size': 13, fill: '#666' });
      const calls = d.T * (d.n + 1), gap = 14, w = 32, hh = 18 * d.L;
      let x = 30;
      for (let i = 0; i < calls; i++) {
        const y = i % (d.n + 1) === d.n, on = i >= calls - d.g, col = y ? C.m : C.a, y0 = 122 - hh;
        for (let l = 0; l < d.L; l++) s('rect', { x, y: y0 + l * 18, width: w, height: 15, rx: 3, fill: col, 'fill-opacity': on ? 0.9 : 0.16, stroke: col, 'stroke-width': 1.2 }, g);
        T(g, x + w / 2, 140, y ? 'y' : 'z', { 'font-size': 13, 'font-style': 'italic', fill: col, 'font-weight': on ? 700 : 400 });
        x += w + 5 + (y ? gap : 0);
      }
      // legend
      [[C.a, '메모 z 고치기'], [C.m, '답 y 고치기']].forEach((q, i) => {
        s('rect', { x: 30 + i * 135, y: 160, width: 14, height: 14, rx: 3, fill: q[0] }, g);
        T(g, 50 + i * 135, 172, q[1], { 'text-anchor': 'start', 'font-size': 12.5 });
      });
      s('rect', { x: 300, y: 160, width: 14, height: 14, rx: 3, fill: C.e, 'fill-opacity': 0.2, stroke: C.e }, g);
      T(g, 320, 172, '흐린 칸: gradient 없음', { 'text-anchor': 'start', 'font-size': 12.5 });
      T(g, 510, 172, `네트워크 ${d.two ? '2개' : '1개'}, ${d.L}층`, { 'text-anchor': 'start', 'font-size': 12.5, 'font-weight': 600 });
      // accuracy bar
      const X = v => 150 + v * 5.6;
      T(g, 30, 222, '스도쿠 정확도', { 'text-anchor': 'start', 'font-size': 13 });
      s('rect', { x: 150, y: 206, width: 560, height: 24, rx: 4, fill: C.el }, g);
      s('rect', { x: 150, y: 206, width: X(d.acc) - 150, height: 24, rx: 4, fill: k === 'hrm' ? C.e : C.q }, g);
      T(g, 724, 224, d.acc.toFixed(1) + '%', { 'text-anchor': 'start', 'font-size': 17, 'font-weight': 700 });
      if (k !== 'hrm') {
        s('line', { x1: X(55), x2: X(55), y1: 200, y2: 236, stroke: C.k, 'stroke-width': 2 }, g);
        T(g, X(55), 251, 'HRM 55.0', { 'font-size': 12, fill: C.k });
      }
      T(g, 30, 284, `파라미터 ${d.p}   ·   유효 깊이 ${d.d}층`, { 'text-anchor': 'start', 'font-size': 13.5, 'font-weight': 600 });
      note.innerHTML = d.note;
    };
    buttons(ctl, [['trm', 'TRM'], ['one', 'gradient 짧게'], ['sep', '네트워크 둘로'], ['deep', '4층으로'], ['few', '반복 줄이기'], ['hrm', 'HRM']], 'trm', draw);
    draw('trm');
  })();
})();
