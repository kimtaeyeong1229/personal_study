(function () {
  const { s, h, axes, poly, slider, buttons, C } = VIZ;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());

  /* ---------- hero: one reach, three ways to write it ---------- */
  (function () {
    const root = document.getElementById('hero-viz'); if (!root) return;
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 300', style: 'min-width:640px', role: 'img', 'aria-label': '로봇 팔이 컵으로 다가가는 움직임을 토큰, 곡선, 주파수 성분으로 적은 그림' }, wrap);
    const P0 = [150, 78], P1 = [330, 62], P2 = [306, 206], base = [120, 246], L1 = 122, L2 = 112;
    const B = t => [0, 1].map(i => (1 - t) * (1 - t) * P0[i] + 2 * t * (1 - t) * P1[i] + t * t * P2[i]);
    s('line', { x1: 40, x2: 380, y1: 262, y2: 262, stroke: '#cfd4da', 'stroke-width': 2 }, svg);
    s('path', { d: poly(Array.from({ length: 40 }, (_, i) => B(i / 39))), fill: 'none', stroke: C.a, 'stroke-width': 2, 'stroke-dasharray': '3 6', opacity: 0.6 }, svg);
    // cup
    s('path', { d: 'M288,222 L292,262 L320,262 L324,222 Z', fill: C.ml, stroke: C.m, 'stroke-width': 2 }, svg);
    s('rect', { x: base[0] - 26, y: 246, width: 52, height: 16, rx: 3, fill: C.el, stroke: C.e }, svg);
    const a1 = s('line', { stroke: C.q, 'stroke-width': 14, 'stroke-linecap': 'round' }, svg);
    const a2 = s('line', { stroke: C.q, 'stroke-width': 10, 'stroke-linecap': 'round' }, svg);
    const j0 = s('circle', { cx: base[0], cy: base[1], r: 9, fill: '#fff', stroke: C.q, 'stroke-width': 3 }, svg);
    const j1 = s('circle', { r: 7, fill: '#fff', stroke: C.q, 'stroke-width': 3 }, svg);
    const f1 = s('line', { stroke: C.ink, 'stroke-width': 3, 'stroke-linecap': 'round' }, svg);
    const f2 = s('line', { stroke: C.ink, 'stroke-width': 3, 'stroke-linecap': 'round' }, svg);
    const hand = s('circle', { r: 6, fill: C.a }, svg);

    const rows = [['정수 토큰', C.k], ['노이즈에서 만든 곡선', C.a], ['주파수 성분', C.v]];
    rows.forEach((r, i) => {
      const y = 14 + i * 94;
      s('rect', { x: 440, y, width: 446, height: 82, rx: 8, fill: '#fff', stroke: '#e1e4e8', 'stroke-width': 1.5 }, svg);
      s('rect', { x: 440, y: y + 14, width: 4, height: 54, fill: r[1] }, svg);
      s('text', { x: 458, y: y + 46, 'font-size': 13.5, 'font-weight': 600, fill: '#444' }, svg, r[0]);
      s('path', { d: `M${396},150 C420,150 415,${y + 41} 436,${y + 41}`, fill: 'none', stroke: '#cfd4da', 'stroke-width': 1.5 }, svg);
    });
    // row 1: seven integers
    const chips = Array.from({ length: 7 }, (_, i) => {
      const x = 606 + i * 39;
      s('rect', { x, y: 41, width: 35, height: 28, rx: 4, fill: C.kl }, svg);
      return s('text', { x: x + 17.5, y: 59.5, 'font-size': 12.5, 'text-anchor': 'middle', fill: '#8c2f2a', 'font-family': 'Menlo, Consolas, monospace' }, svg, '0');
    });
    // row 2: noise -> chunk
    const N = 18, shape = i => 34 * Math.pow(i / (N - 1), 2) - 40 * (i / (N - 1)) * (1 - i / (N - 1)) - 12, noise = Array.from({ length: N }, () => Math.max(-30, Math.min(30, gauss() * 16)));
    const ln = s('path', { fill: 'none', stroke: C.a, 'stroke-width': 1.5, opacity: 0.5 }, svg);
    const dots = noise.map(() => s('circle', { r: 3.6, fill: C.a }, svg));
    // row 3: DCT bars of the same curve
    const co = Array.from({ length: 14 }, (_, k) => { let a = 0; for (let i = 0; i < N; i++) a += shape(i) * Math.cos(Math.PI / N * (i + 0.5) * k); return Math.abs(a) * Math.sqrt(2 / N) * (k ? 1 : 0.7); });
    const mx = Math.max(...co);
    s('line', { x1: 606, x2: 876, y1: 272, y2: 272, stroke: '#cfd4da' }, svg);
    const bars = co.map((v, k) => { const hh = Math.max(2, v / mx * 52); return s('rect', { x: 608 + k * 19, y: 272 - hh, width: 13, height: hh, rx: 2, fill: hh > 4 ? C.v : '#cfd4da' }, svg); });

    function draw(t) {
      const e = t * t * (3 - 2 * t), p = B(e), dx = p[0] - base[0], dy = p[1] - base[1], d = Math.min(L1 + L2 - 1, Math.hypot(dx, dy));
      const al = Math.atan2(dy, dx) - Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
      const el = [base[0] + L1 * Math.cos(al), base[1] + L1 * Math.sin(al)];
      const set = (n, a, b) => { n.setAttribute('x1', a[0]); n.setAttribute('y1', a[1]); n.setAttribute('x2', b[0]); n.setAttribute('y2', b[1]); };
      set(a1, base, el); set(a2, el, p); j1.setAttribute('cx', el[0]); j1.setAttribute('cy', el[1]);
      hand.setAttribute('cx', p[0]); hand.setAttribute('cy', p[1]);
      const open = 12 - 5 * e; set(f1, [p[0] - 3, p[1] + 4], [p[0] - open, p[1] + 17]); set(f2, [p[0] + 3, p[1] + 4], [p[0] + open, p[1] + 17]);
      const q = B(Math.min(1, e + 0.06)), bin = v => Math.max(0, Math.min(255, Math.round(128 + v * 7)));
      const vals = [bin(q[0] - p[0]), bin((q[0] - p[0]) * 0.3), bin(p[1] - q[1]), 128, bin(6 * e), bin(-3 * e), e > 0.97 ? 255 : 0];
      vals.forEach((v, i) => { chips[i].textContent = v; });
      const g = Math.min(1, t * 1.5), pts = noise.map((n, i) => [614 + i * 15, 149 + (1 - g) * n + g * shape(i) * 0.75]);
      pts.forEach((c, i) => { dots[i].setAttribute('cx', c[0]); dots[i].setAttribute('cy', c[1]); });
      ln.setAttribute('d', poly(pts)); ln.setAttribute('opacity', 0.55 * g);
      bars.forEach((b, k) => b.setAttribute('opacity', t * 18 > k ? 1 : 0.15));
    }
    if (still) { draw(0.8); return; }
    let t0 = null;
    (function loop(now) { if (t0 === null) t0 = now || 0; const u = (((now || 0) - t0) / 7000) % 1; draw(u < 0.75 ? u / 0.75 : 1); requestAnimationFrame(loop); })();
  })();

  /* ---------- averaging vs sampling (exact two-mode flow field) ---------- */
  (function () {
    const root = document.getElementById('avg-viz'); if (!root) return;
    let up = 0.5, steps = 10, mode = 'mean';
    const K = 10, SG = 0.1, M = [1, -1], n = 28;
    const eps = Array.from({ length: n }, (_, i) => { // evenly spread normal quantiles
      const p = (i + 0.5) / n, a = p < 0.5 ? p : 1 - p, t = Math.sqrt(-2 * Math.log(a));
      const z = t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t);
      return p < 0.5 ? -z : z;
    });
    function vel(a, t) {
      const w = [up, 1 - up], V = t * t * SG * SG + (1 - t) * (1 - t);
      const l = M.map((m, k) => w[k] > 0 ? Math.log(w[k]) - (a - t * m) ** 2 / (2 * V) : -1e9), mx = Math.max(...l);
      const q = l.map(v => Math.exp(v - mx)), Z = q[0] + q[1];
      return M.reduce((acc, m, k) => acc + q[k] / Z * (m + (t * SG * SG - (1 - t)) / V * (a - t * m)), 0);
    }
    const ctl = h('div', { class: 'viz-controls' }, root);
    buttons(ctl, [['mean', '평균을 예측'], ['sample', '노이즈에서 뽑기']], mode, v => { mode = v; draw(); });
    slider(ctl, '위로 돈 시범', { min: 0, max: 100, step: 5, value: 50, fmt: v => v + '%' }, v => { up = v / 100; draw(); });
    const st = slider(ctl, '노이즈 제거 단계', { min: 0, max: 10, step: 1, value: 10 }, v => { steps = v; draw(); });
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 330', style: 'min-width:680px' }, wrap);
    const note = h('div', { class: 'viz-note', style: 'margin-top:12px' }, root);
    const X0 = 60, X1 = 500, Y0 = 165, A = 92, OB = 46;
    const path = o => poly(Array.from({ length: 41 }, (_, i) => { const u = i / 40; return [X0 + (X1 - X0) * u, Y0 - o * A * Math.pow(Math.sin(Math.PI * u), 0.8)]; }));
    function draw() {
      svg.innerHTML = ''; st.input.disabled = mode === 'mean';
      s('text', { x: 280, y: 18, 'font-size': 13, 'font-weight': 600, 'text-anchor': 'middle', fill: '#444' }, svg, '위에서 본 작업대');
      s('rect', { x: 20, y: 30, width: 520, height: 270, rx: 8, fill: '#fafbfc', stroke: '#e1e4e8' }, svg);
      if (up > 0) s('path', { d: path(1), fill: 'none', stroke: C.q, 'stroke-width': 22 * Math.sqrt(up) + 3, opacity: 0.13 }, svg);
      if (up < 1) s('path', { d: path(-1), fill: 'none', stroke: C.q, 'stroke-width': 22 * Math.sqrt(1 - up) + 3, opacity: 0.13 }, svg);
      s('rect', { x: 280 - OB, y: Y0 - OB, width: 2 * OB, height: 2 * OB, rx: 6, fill: C.el, stroke: C.e, 'stroke-width': 2 }, svg);
      s('text', { x: 280, y: Y0 - 18, 'font-size': 12, 'text-anchor': 'middle', fill: '#555' }, svg, '장애물');
      let res;
      if (mode === 'mean') res = [{ y: [2 * up - 1] }];
      else res = eps.map(e => { const y = [e]; let a = e; for (let k = 0; k < steps; k++) { a += vel(a, k / K) / K; y.push(a); } return { y }; });
      let hit = 0;
      res.forEach(r => {
        const o = r.y[r.y.length - 1], bad = Math.abs(o) * A < OB; if (bad) hit++;
        s('path', { d: path(Math.max(-1.42, Math.min(1.42, o))), fill: 'none', stroke: bad ? C.k : C.v, 'stroke-width': mode === 'mean' ? 4 : 1.6, opacity: mode === 'mean' ? 1 : 0.65 }, svg);
      });
      s('circle', { cx: X0, cy: Y0, r: 8, fill: C.a }, svg); s('text', { x: X0, y: Y0 + 26, 'font-size': 12, 'text-anchor': 'middle', fill: '#555' }, svg, '손끝');
      s('circle', { cx: X1, cy: Y0, r: 9, fill: '#fff', stroke: C.m, 'stroke-width': 3 }, svg); s('text', { x: X1, y: Y0 + 28, 'font-size': 12, 'text-anchor': 'middle', fill: '#555' }, svg, '컵');
      // right panel
      const box = { x0: 628, x1: 872, y0: 40, y1: 270 };
      s('text', { x: 750, y: 18, 'font-size': 13, 'font-weight': 600, 'text-anchor': 'middle', fill: '#444' }, svg, mode === 'mean' ? '모델이 낸 값 하나' : '노이즈가 경로로 바뀌는 과정');
      const ax = axes(svg, box, [0, 10], [-2.4, 2.4], { xlog: false, xticks: mode === 'mean' ? [] : [0, 5, 10], yticks: [], xlabel: mode === 'mean' ? '' : '노이즈 제거 단계' });
      s('rect', { x: box.x0, y: ax.Y(OB / A), width: box.x1 - box.x0, height: ax.Y(-OB / A) - ax.Y(OB / A), fill: C.k, opacity: 0.09 }, svg);
      [[1, '위로'], [0, '충돌'], [-1, '아래로']].forEach(([v, t]) => s('text', { x: 618, y: ax.Y(v) + 4, 'font-size': 12, 'text-anchor': 'end', fill: v ? '#555' : C.k }, svg, t));
      res.forEach(r => {
        const o = r.y[r.y.length - 1], col = Math.abs(o) * A < OB ? C.k : C.v;
        if (mode === 'mean') { s('line', { x1: box.x0, x2: box.x1, y1: ax.Y(o), y2: ax.Y(o), stroke: col, 'stroke-width': 3 }, svg); return; }
        s('path', { d: poly(r.y.map((v, k) => [ax.X(k), ax.Y(v)])), fill: 'none', stroke: col, 'stroke-width': 1.1, opacity: 0.6 }, svg);
        s('circle', { cx: ax.X(r.y.length - 1), cy: ax.Y(o), r: 3, fill: col }, svg);
      });
      const pu = Math.round(up * 100);
      if (mode === 'mean') note.innerHTML = hit ? `시범의 ${pu}%는 위로, ${100 - pu}%는 아래로 돌았다. 오차의 제곱을 가장 작게 하는 답은 두 길의 <b>평균</b>이고, 그 길은 장애물을 지난다.` : '시범이 거의 한 갈래일 때는 평균도 안전한 길을 고른다. 회귀가 늘 나쁜 것은 아니다.';
      else {
        const u = res.filter(r => r.y[r.y.length - 1] > 0).length;
        note.innerHTML = steps < 10 ? `노이즈를 ${steps}번 걷어 냈다. 경로 ${n}개 가운데 <b>${hit}개</b>가 아직 장애물에 걸린다.` : `경로 ${n}개 가운데 ${u}개는 위로, ${n - u}개는 아래로 갔다. 장애물에 걸린 경로는 <b>${hit}개</b>다. 시범의 비율까지 대체로 따라간다.`;
      }
    }
    draw();
  })();

  /* ---------- DCT toy ---------- */
  (function () {
    const root = document.getElementById('dct-viz'); if (!root) return;
    let hz = 50, scale = 10;
    const f = t => 0.75 * Math.tanh(7 * (t - 0.42)) - 0.35 * Math.exp(-Math.pow((t - 0.72) / 0.12, 2)) + 0.12;
    const ctl = h('div', { class: 'viz-controls' }, root);
    h('span', { class: 'viz-label' }, ctl, '제어 주파수');
    buttons(ctl, [[5, '5Hz'], [15, '15Hz'], [20, '20Hz'], [50, '50Hz']], hz, v => { hz = v; draw(); });
    slider(ctl, '반올림 세밀함', { min: 1, max: 20, step: 1, value: 10 }, v => { scale = v; draw(); });
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 310', style: 'min-width:680px' }, wrap);
    const kpi = h('div', { class: 'kpi' }, root);
    const cell = (l, c) => { const d = h('div', {}, kpi); h('div', { class: 'lab' }, d, l); return h('div', { class: 'val ' + c }, d, ''); };
    const k1 = cell('그대로 적으면', 'k'), k2 = cell('0이 아닌 계수', ''), k3 = cell('복원 오차 (평균)', 'q');
    k2.style.color = C.v;
    function draw() {
      svg.innerHTML = '';
      const N = hz, x = Array.from({ length: N }, (_, i) => f((i + 0.5) / N));
      const nm = k => Math.sqrt((k ? 2 : 1) / N), cs = (i, k) => Math.cos(Math.PI / N * (i + 0.5) * k);
      const c = x.map((_, k) => nm(k) * x.reduce((a, v, i) => a + v * cs(i, k), 0)), q = c.map(v => Math.round(v * scale));
      const y = x.map((_, i) => q.reduce((a, v, k) => a + v / scale * nm(k) * cs(i, k), 0));
      const nz = q.filter(v => v !== 0).length;
      s('text', { x: 235, y: 18, 'font-size': 13, 'font-weight': 600, 'text-anchor': 'middle', fill: '#444' }, svg, '관절 하나의 1초');
      const L = { x0: 50, x1: 420, y0: 32, y1: 262 };
      const ax = axes(svg, L, [0, 1], [-1.2, 1.2], { xlog: false, xticks: [0, 0.5, 1], xfmt: v => v + '초', yticks: [-1, 0, 1], xlabel: '' });
      s('path', { d: poly(Array.from({ length: 101 }, (_, i) => [ax.X(i / 100), ax.Y(f(i / 100))])), fill: 'none', stroke: '#b9c0c8', 'stroke-width': 5 }, svg);
      s('path', { d: poly(y.map((v, i) => [ax.X((i + 0.5) / N), ax.Y(Math.max(-1.2, Math.min(1.2, v)))])), fill: 'none', stroke: C.v, 'stroke-width': 2 }, svg);
      x.forEach((v, i) => s('circle', { cx: ax.X((i + 0.5) / N), cy: ax.Y(v), r: 2.8, fill: C.k }, svg));
      [[C.k, '명령'], [C.v, '계수로 복원']].forEach(([col, t], i) => { s('circle', { cx: 66 + i * 62, cy: 293, r: 4.5, fill: col }, svg); s('text', { x: 75 + i * 62, y: 297, 'font-size': 12, fill: '#555' }, svg, t); });
      s('text', { x: 685, y: 18, 'font-size': 13, 'font-weight': 600, 'text-anchor': 'middle', fill: '#444' }, svg, '반올림한 DCT 계수');
      const R0 = 490, R1 = 880, mid = 150, m = Math.max(1, ...q.map(Math.abs)), bw = (R1 - R0) / N;
      s('line', { x1: R0, x2: R1, y1: mid, y2: mid, stroke: '#cfd4da' }, svg);
      q.forEach((v, k) => {
        const hh = Math.abs(v) / m * 95, cx = R0 + (k + 0.5) * bw;
        if (v) {
          s('rect', { x: cx - Math.min(bw * 0.38, 16), y: v > 0 ? mid - hh : mid, width: Math.min(bw * 0.76, 32), height: Math.max(2, hh), fill: C.v }, svg);
          if (bw > 15) s('text', { x: cx, y: v > 0 ? mid - hh - 6 : mid + hh + 15, 'font-size': 11.5, 'text-anchor': 'middle', fill: '#2c7044' }, svg, v);
        } else s('circle', { cx, cy: mid, r: 2, fill: '#b9c0c8' }, svg);
      });
      s('text', { x: R0, y: 280, 'font-size': 12, fill: '#555' }, svg, '느린 성분');
      s('text', { x: R1, y: 280, 'font-size': 12, 'text-anchor': 'end', fill: '#555' }, svg, '빠른 성분');
      s('line', { x1: R0 + 62, x2: R1 - 62, y1: 276, y2: 276, stroke: '#b9c0c8' }, svg);
      k1.textContent = N + '개'; k2.textContent = nz + '개';
      k3.textContent = (y.reduce((a, v, i) => a + Math.abs(v - x[i]), 0) / N).toFixed(3);
    }
    draw();
  })();
})();
