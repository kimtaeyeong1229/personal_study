/* Interactive figures for "small VLA".
   exec-viz: schedules and staleness formulas from VLALagBench (arXiv:2611.03103, sec. 3.5), 20 Hz control, H = 5.
   amdahl-viz: time per call of pi0.5 from LoopQ (arXiv:2611.05093, sec. 4.1): 130.5 = 11.0 + 37.5 + 10.9 + 71.1 ms. */
(function () {
  const { s, h, slider, buttons, C } = VIZ;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- hero: the robot reaches for where the cup was ---------- */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const svg = s('svg', { viewBox: '0 0 1000 400', role: 'img', 'aria-label': '추론이 느릴수록 로봇은 컵이 있던 자리를 향해 손을 뻗는다' }, root);
    const X0 = 200, X1 = 960;
    const lanes = [
      { y: 150, lag: 190, name: '느린 추론', c: C.k, cl: C.kl },
      { y: 345, lag: 34, name: '빠른 추론', c: C.v, cl: C.vl }
    ];
    const cup = (g, o) => {
      s('path', Object.assign({ d: 'M-17,-40 L17,-40 L12,0 L-12,0 Z', 'stroke-linejoin': 'round' }, o), g);
      s('path', { d: 'M16,-32 q14,2 11,14 q-3,8 -13,7', fill: 'none', stroke: o.stroke, 'stroke-width': o['stroke-width'], 'stroke-dasharray': o['stroke-dasharray'] || 'none' }, g);
    };
    lanes.forEach(l => {
      s('text', { x: 30, y: l.y - 22, 'font-size': 20, 'font-weight': 600, fill: l.c }, svg, l.name);
      s('rect', { x: X0, y: l.y, width: X1 - X0, height: 12, rx: 6, fill: C.el }, svg);
      for (let x = X0 + 20; x < X1; x += 38) s('circle', { cx: x, cy: l.y + 6, r: 3, fill: C.e, opacity: 0.55 }, svg);
      l.gap = s('line', { y1: l.y + 26, y2: l.y + 26, stroke: l.c, 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
      l.ghost = s('g', {}, svg);
      cup(l.ghost, { fill: l.cl, 'fill-opacity': 0.5, stroke: l.c, 'stroke-width': 1.6, 'stroke-dasharray': '4 4' });
      l.real = s('g', {}, svg);
      cup(l.real, { fill: '#fff', stroke: C.ink, 'stroke-width': 2.4 });
      l.arm = s('g', {}, svg);
      s('line', { x1: 0, x2: 0, y1: -130, y2: -76, stroke: C.e, 'stroke-width': 10, 'stroke-linecap': 'round' }, l.arm);
      s('path', { d: 'M-24,-46 L-24,-66 L24,-66 L24,-46', fill: 'none', stroke: C.ink, 'stroke-width': 5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, l.arm);
      s('line', { x1: 0, x2: 0, y1: -76, y2: -66, stroke: C.ink, 'stroke-width': 6 }, l.arm);
    });
    function draw(t) {
      const span = 500, u = (t * 55) % span, x = 430 + u;
      const op = Math.max(0, Math.min(1, u / 30, (span - u) / 30));
      lanes.forEach(l => {
        const g = x - l.lag;
        l.real.setAttribute('transform', `translate(${x} ${l.y})`);
        l.ghost.setAttribute('transform', `translate(${g} ${l.y})`);
        l.arm.setAttribute('transform', `translate(${g} ${l.y})`);
        l.gap.setAttribute('x1', g); l.gap.setAttribute('x2', x);
        [l.real, l.ghost, l.arm, l.gap].forEach(e => e.setAttribute('opacity', op));
      });
    }
    if (still) { draw(5); return; }
    const t0 = performance.now();
    (function loop(now) { draw(Math.max(0, now - t0) / 1000); requestAnimationFrame(loop); })(t0);
  }

  /* ---------- where the time goes in one pi0.5 call ---------- */
  function amdahl() {
    const root = document.getElementById('amdahl-viz');
    if (!root) return;
    const P = [
      { k: 'q', n: '양자화하는 층', ms: 11.0, c: C.k },
      { k: 'a', n: 'action expert', ms: 37.5, c: C.a },
      { k: 'r', n: '나머지 GPU', ms: 10.9, c: C.e },
      { k: 'h', n: 'CPU 쪽 준비와 실행', ms: 71.1, c: C.m }
    ];
    const T = 130.5;
    let who = 'q', f = 4;
    const bar1 = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, bar1, '빠르게 만들 부분');
    buttons(bar1, [['q', '양자화하는 층'], ['a', 'action expert'], ['h', 'CPU 쪽 준비와 실행']], who, v => { who = v; draw(); });
    const bar2 = h('div', { class: 'viz-controls' }, root);
    slider(bar2, '그 부분만 몇 배 빠르게', { min: 1, max: 11, step: 1, value: 4, fmt: v => v > 10 ? '∞' : v + '배' }, v => { f = v; draw(); });
    const box = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 250' }, box);
    const g = s('g', {}, svg);
    const note = h('div', { class: 'viz-note' }, root);
    const x0 = 80, sc = 780 / T;
    function row(y, vals, label) {
      s('text', { x: x0 - 12, y: y + 27, 'font-size': 13, 'text-anchor': 'end', fill: '#444' }, g, label);
      let x = x0, sum = 0;
      P.forEach((p, i) => {
        const w = vals[i] * sc;
        s('rect', { x, y, width: Math.max(w, 0), height: 44, fill: p.c, 'fill-opacity': p.k === who ? 0.95 : 0.4 }, g);
        if (w > 34) s('text', { x: x + w / 2, y: y + 27, 'font-size': 13, 'text-anchor': 'middle', fill: p.k === who ? '#fff' : '#333' }, g, vals[i].toFixed(1));
        x += w; sum += vals[i];
      });
      return [x, sum];
    }
    function draw() {
      g.innerHTML = '';
      let lx = x0;
      P.forEach(p => {
        s('rect', { x: lx, y: 8, width: 12, height: 12, rx: 2, fill: p.c, 'fill-opacity': 0.8 }, g);
        s('text', { x: lx + 18, y: 18.5, 'font-size': 13, fill: '#444' }, g, p.n);
        lx += 60 + p.n.length * 11;
      });
      row(46, P.map(p => p.ms), '전');
      const after = P.map(p => p.k === who ? (f > 10 ? 0 : p.ms / f) : p.ms);
      const [ex, sum] = row(120, after, '후');
      const end = x0 + T * sc;
      s('line', { x1: end, x2: end, y1: 40, y2: 178, stroke: C.e, 'stroke-dasharray': '4 4' }, g);
      s('line', { x1: ex, x2: ex, y1: 114, y2: 178, stroke: C.ink, 'stroke-width': 1.5 }, g);
      s('text', { x: end, y: 198, 'font-size': 13, 'text-anchor': 'end', fill: '#666' }, g, '원래 130.5 ms');
      s('text', { x: x0, y: 232, 'font-size': 17, 'font-weight': 600, fill: C.ink }, g, `한 번 호출: ${sum.toFixed(1)} ms,  전체로는 ${(T / sum).toFixed(2)}배`);
      const p = P.find(q => q.k === who);
      const lim = (T / (T - p.ms)).toFixed(2);
      note.innerHTML = `<b>${p.n}</b>은 한 번 호출의 ${(p.ms / T * 100).toFixed(0)}%를 쓴다. 이 부분이 0초가 되어도 전체는 최대 <b>${lim}배</b> 빨라진다.`;
    }
    draw();
  }

  /* ---------- sync / lazy / continuous execution ---------- */
  function exec() {
    const root = document.getElementById('exec-viz');
    if (!root) return;
    const H = 5, DT = 50, N = 20;
    let mode = 'sync', L = 2, v = 0.1;
    const b1 = h('div', { class: 'viz-controls' }, root);
    buttons(b1, [['sync', '동기: 멈추고 기다림'], ['lazy', '느긋한 비동기'], ['cont', '연속 비동기']], mode, m => { mode = m; draw(); });
    const b2 = h('div', { class: 'viz-controls' }, root);
    slider(b2, '추론 지연', { min: 1, max: 5, step: 1, value: 2, fmt: x => x * DT + ' ms' }, x => { L = x; draw(); });
    slider(b2, '물체 속도', { min: 0, max: 0.2, step: 0.025, value: 0.1, fmt: x => (x * 100).toFixed(1) + ' cm/s' }, x => { v = x; draw(); });
    const box = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 330' }, box);
    const defs = s('defs', {}, svg);
    const pt = s('pattern', { id: 'idle-hatch', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    s('rect', { width: 8, height: 8, fill: '#f3f3f3' }, pt); s('rect', { width: 3, height: 8, fill: '#cfcfcf' }, pt);
    const g = s('g', {}, svg);
    const kpi = h('div', { class: 'kpi' }, root);
    const cols = [C.q, C.a, C.v, C.m];
    const x0 = 70, cw = 40;
    function cell(i, chunk) {
      const idle = chunk === null;
      const c = idle ? null : (chunk < 0 ? C.e : cols[chunk % 4]);
      s('rect', { x: x0 + i * cw + 1, y: 92, width: cw - 2, height: 40, rx: 3, fill: idle ? 'url(#idle-hatch)' : c, 'fill-opacity': idle ? 1 : (chunk < 0 ? 0.35 : 0.8) }, g);
    }
    function infer(a, len, chunk) {
      if (a >= N) return;
      const b = Math.min(N, a + len);
      s('rect', { x: x0 + a * cw + 1, y: 34, width: (b - a) * cw - 2, height: 26, rx: 3, fill: '#fff', stroke: cols[chunk % 4], 'stroke-width': 2 }, g);
      if (a + len < N) s('path', { d: `M${x0 + (a + len) * cw},62 v22 m-4,-6 l4,6 l4,-6`, fill: 'none', stroke: cols[chunk % 4], 'stroke-width': 1.5 }, g);
    }
    function draw() {
      g.innerHTML = '';
      s('text', { x: x0 - 12, y: 52, 'font-size': 13, 'text-anchor': 'end', fill: '#444' }, g, '추론');
      s('text', { x: x0 - 12, y: 117, 'font-size': 13, 'text-anchor': 'end', fill: '#444' }, g, '움직임');
      const cells = new Array(N).fill(-1);
      if (mode === 'sync') {
        for (let k = 0; k * (H + L) < N; k++) {
          const a = k * (H + L); infer(a, L, k);
          for (let i = 0; i < L; i++) if (a + i < N) cells[a + i] = null;
          for (let i = 0; i < H; i++) if (a + L + i < N) cells[a + L + i] = k;
        }
      } else {
        const per = mode === 'lazy' ? H : L;
        for (let k = 0; k * per < N; k++) {
          infer(k * per, L, k);
          for (let i = 0; i < per; i++) if (k * per + L + i < N) cells[k * per + L + i] = k;
        }
      }
      cells.forEach((c, i) => cell(i, c));
      for (let i = 0; i <= N; i += 5) {
        s('line', { x1: x0 + i * cw, x2: x0 + i * cw, y1: 136, y2: 142, stroke: C.e }, g);
        s('text', { x: x0 + i * cw, y: 157, 'font-size': 12, 'text-anchor': i === N ? 'end' : 'middle', fill: '#666' }, g, i * DT + (i === N ? ' ms' : ''));
      }
      const st = (mode === 'cont' ? (3 * L - 1) / 2 : (H - 1) / 2 + L) * DT;
      const idle = mode === 'sync' ? L * DT : 0;
      const rate = 1000 / DT / (mode === 'sync' ? H + L : mode === 'lazy' ? H : L);
      const cm = st / 1000 * v * 100;
      // shift picture: 60 px per cm, tolerance 3 cm
      const cx = 200, y = 262, k = 60;
      s('rect', { x: cx, y: y - 16, width: 3 * k, height: 32, fill: C.vl }, g);
      s('line', { x1: cx, x2: 870, y1: y, y2: y, stroke: C.e }, g);
      for (let i = 0; i <= 11; i++) s('line', { x1: cx + i * k, x2: cx + i * k, y1: y - 4, y2: y + 4, stroke: C.e }, g);
      s('text', { x: cx + 1.5 * k, y: y + 36, 'font-size': 12.5, 'text-anchor': 'middle', fill: C.v }, g, '내려놓기 허용 오차 3 cm');
      s('text', { x: cx - 16, y: y + 5, 'font-size': 13, 'text-anchor': 'end', fill: '#444' }, g, '사진 속 위치');
      s('circle', { cx, cy: y, r: 9, fill: '#fff', stroke: C.ink, 'stroke-width': 2, 'stroke-dasharray': '3 3' }, g);
      const px = cx + cm * k, bad = cm > 3;
      s('circle', { cx: px, cy: y, r: 10, fill: bad ? C.k : C.v }, g);
      s('text', { x: Math.max(cx + 40, Math.min(px, 820)), y: y - 26, 'font-size': 14, 'font-weight': 600, 'text-anchor': 'middle', fill: bad ? C.k : C.v }, g, `그사이 ${cm.toFixed(1)} cm 이동`);
      kpi.innerHTML = `<div><div class="lab">사진의 평균 나이</div><div class="val a">${st} ms</div></div>` +
        `<div><div class="lab">동작 5개당 멈춤</div><div class="val k">${idle} ms</div></div>` +
        `<div><div class="lab">1초당 추론 횟수</div><div class="val q">${rate.toFixed(1)}</div></div>`;
    }
    draw();
  }

  hero(); amdahl(); exec();
})();
