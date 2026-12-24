/* Interactive figures for the reasoning RL article. */
(function () {
  const { s, h, axes, poly, slider, buttons, C } = VIZ;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- hero: step-wise marks vs. one mark at the end ---------- */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const svg = s('svg', { viewBox: '0 0 1000 400', role: 'img', 'aria-label': '위 풀이는 단계마다 채점을 받고 아래 풀이는 마지막 답만 채점을 받는다' }, root);
    const xs = [230, 350, 470, 590, 710], bad = 2, R = 27;
    const check = (g, x, y, k, col) => s('path', { d: `M${x - 9 * k},${y} l${7 * k},${8 * k} l${12 * k},${-16 * k}`, fill: 'none', stroke: col, 'stroke-width': 4.5 * k, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    const cross = (g, x, y, k, col) => s('path', { d: `M${x - 7 * k},${y - 7 * k} l${14 * k},${14 * k} m0,${-14 * k} l${-14 * k},${14 * k}`, fill: 'none', stroke: col, 'stroke-width': 4.5 * k, 'stroke-linecap': 'round' }, g);
    function row(y, title, sub, step) {
      s('text', { x: 40, y: y - 2, 'font-size': 20, 'font-weight': 700, fill: step ? C.a : C.m }, svg, title);
      s('text', { x: 40, y: y + 22, 'font-size': 14, fill: '#777' }, svg, sub);
      s('line', { x1: xs[0], x2: 850, y1: y, y2: y, stroke: C.e, 'stroke-width': 3 }, svg);
      const marks = [];
      xs.forEach((x, i) => {
        const wrong = i >= bad, col = step ? (wrong ? C.k : C.v) : C.e, light = step ? (wrong ? C.kl : C.vl) : '#fff';
        s('circle', { cx: x, cy: y, r: R, fill: light, stroke: col, 'stroke-width': 3 }, svg);
        if (step) {
          const g = s('g', {}, svg); wrong ? cross(g, x, y, 1.15, C.k) : check(g, x, y, 1.15, C.v); marks.push(g);
        } else s('text', { x, y: y + 6, 'font-size': 17, 'text-anchor': 'middle', fill: '#777' }, svg, i + 1);
      });
      s('rect', { x: 830, y: y - 38, width: 110, height: 76, rx: 12, fill: step ? '#fff' : C.kl, stroke: step ? C.e : C.k, 'stroke-width': 3 }, svg);
      s('text', { x: 885, y: y - 12, 'font-size': 16, 'text-anchor': 'middle', fill: '#555' }, svg, '답');
      if (step) s('text', { x: 885, y: y + 21, 'font-size': 22, 'font-weight': 700, 'text-anchor': 'middle', fill: C.ink }, svg, '20');
      else { const g = s('g', {}, svg); cross(g, 885, y + 14, 1.4, C.k); marks.push(g); }
      return marks;
    }
    const top = row(115, '과정 채점', '단계마다', true), bot = row(295, '결과 채점', '마지막에 한 번', false);
    s('text', { x: xs[bad], y: 62, 'font-size': 15, 'font-weight': 600, 'text-anchor': 'middle', fill: C.k }, svg, '여기서 틀렸다');
    s('text', { x: xs[bad], y: 355, 'font-size': 15, 'text-anchor': 'middle', fill: '#777' }, svg, '어디서 틀렸는지는 모른다');
    if (still) return;
    const t0 = performance.now(), all = [...top, ...bot];
    (function loop(now) {
      const t = (Math.max(0, now - t0) / 1000) % 9;
      all.forEach((g, i) => { const at = i < 5 ? 0.3 + i * 0.6 : 3.4, o = t > 8.4 ? (9 - t) / 0.6 : Math.min(1, Math.max(0, (t - at) / 0.4)); g.setAttribute('opacity', o.toFixed(2)); });
      requestAnimationFrame(loop);
    })(t0);
  }

  /* ---------- toy: dividing by the length of the response ---------- */
  function lenbias() {
    const root = document.getElementById('lenbias-viz');
    if (!root) return;
    let mode = 'grpo', L = 400;
    const c = h('div', { class: 'viz-controls' }, root);
    buttons(c, [['grpo', 'GRPO (길이로 나눔)'], ['dr', 'Dr. GRPO (상수로 나눔)']], mode, v => { mode = v; draw(); });
    const c2 = h('div', { class: 'viz-controls' }, root);
    slider(c2, '마지막 풀이의 길이', { min: 100, max: 1000, step: 50, value: L, fmt: v => v + ' 토큰' }, v => { L = v; draw(); });
    const box = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 268' }, box), g = s('g', {}, svg);
    const note = h('div', { class: 'viz-note' }, root);
    function draw() {
      g.innerHTML = '';
      const rows = [['맞음', 100, true], ['맞음', 300, true], ['틀림', 100, false], ['틀림', L, false]];
      s('text', { x: 90, y: 22, 'font-size': 13, 'font-weight': 600, fill: '#666' }, g, '풀이의 길이');
      s('text', { x: 620, y: 22, 'font-size': 13, 'font-weight': 600, fill: '#666' }, g, '토큰 하나가 받는 힘 (100토큰 풀이를 1로)');
      rows.forEach(([name, n, ok], i) => {
        const y = 40 + i * 56, col = ok ? C.v : C.k, light = ok ? C.vl : C.kl, w = n / 1000 * 430;
        const f = mode === 'grpo' ? 100 / n : 1;
        s('text', { x: 74, y: y + 23, 'font-size': 13.5, 'font-weight': 600, 'text-anchor': 'end', fill: col }, g, name);
        s('rect', { x: 90, y: y + 4, width: w, height: 28, rx: 4, fill: light, stroke: col, 'stroke-width': 1.5 }, g);
        s('text', { x: 90 + w + 8, y: y + 23, 'font-size': 12, fill: '#666' }, g, n + '');
        const H = 40 * f, mid = y + 18; // arrow height is the push
        const x = 640, top = mid - H / 2, bot = mid + H / 2, hd = Math.min(8, H * 0.45), d = ok
          ? `M${x},${bot} V${top} M${x - hd},${top + hd} L${x},${top} L${x + hd},${top + hd}` : `M${x},${top} V${bot} M${x - hd},${bot - hd} L${x},${bot} L${x + hd},${bot - hd}`;
        s('path', { d, fill: 'none', stroke: col, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
        s('text', { x: 668, y: y + 23, 'font-size': 13.5, fill: C.ink }, g, f.toFixed(2) + (ok ? '  확률을 올린다' : '  확률을 내린다'));
      });
      note.innerHTML = mode === 'grpo'
        ? (L > 100 ? `같은 오답인데 ${L}토큰짜리는 토큰마다 100토큰짜리의 <b>${(10000 / L).toFixed(0)}%</b>만 벌을 받는다. 맞은 풀이는 거꾸로 짧은 쪽이 더 크게 상을 받는다.` : '틀린 풀이 두 개의 길이가 같아 벌도 같다. 길이를 늘려 보자.')
        : '길이와 상관없이 토큰마다 같은 힘을 받는다. 길게 써서 벌을 줄일 수 없다.';
    }
    draw();
  }

  /* ---------- toy: pass@k before and after sharpening ---------- */
  function passk() {
    const root = document.getElementById('passk-viz');
    if (!root) return;
    const N = 40, P0 = 0.1, lg = p => Math.log(p / (1 - p)), sg = x => 1 / (1 + Math.exp(-x));
    const base = []; for (let i = 0; i < N; i++) base.push(sg(lg(0.6) + (lg(0.004) - lg(0.6)) * i / (N - 1)));
    let e = 3, S = 1.8;
    const rl = () => base.map(p => sg(lg(P0) + S * (lg(p) - lg(P0))));
    const solve = (p, k) => 1 - Math.pow(1 - p, k), mean = (a, k) => a.reduce((t, p) => t + solve(p, k), 0) / a.length;
    const c = h('div', { class: 'viz-controls' }, root);
    slider(c, '시도 횟수 k', { min: 0, max: 10, step: 1, value: e, fmt: v => Math.pow(2, v) + '번' }, v => { e = v; draw(); });
    slider(c, 'RL의 세기', { min: 1, max: 2.6, step: 0.1, value: S, fmt: v => v === 1 ? '없음' : v.toFixed(1) }, v => { S = v; draw(); });
    h('div', { class: 'legend' }, root, `<span><i style="background:${C.q}"></i>학습 전 모델</span><span><i style="background:${C.k}"></i>RL 뒤 모델</span>`);
    const box = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 330' }, box);
    const b1 = { x0: 62, x1: 400, y0: 34, y1: 280 }, b2 = { x0: 490, x1: 880, y0: 34, y1: 280 };
    s('text', { x: b1.x0, y: 20, 'font-size': 14, 'font-weight': 600, fill: C.ink }, svg, 'k번 안에 푸는 문제의 비율');
    const T2 = s('text', { x: b2.x0, y: 20, 'font-size': 14, 'font-weight': 600, fill: C.ink }, svg, '');
    const pct = v => Math.round(v * 100) + '%';
    const a1 = axes(svg, b1, [0, 10], [0, 1], { xlog: false, xticks: [0, 2, 4, 6, 8, 10], xfmt: v => Math.pow(2, v), yticks: [0, 0.25, 0.5, 0.75, 1], yfmt: pct, xlabel: '시도 횟수 k' });
    const a2 = axes(svg, b2, [0, N], [0, 1], { xlog: false, yticks: [0, 0.25, 0.5, 0.75, 1], yfmt: pct });
    s('text', { x: b2.x0, y: b2.y1 + 18, 'font-size': 12, fill: '#777' }, svg, '쉬운 문제');
    s('text', { x: b2.x1, y: b2.y1 + 18, 'font-size': 12, 'text-anchor': 'end', fill: '#777' }, svg, '어려운 문제');
    const g = s('g', {}, svg), note = h('div', { class: 'viz-note' }, root);
    function draw() {
      g.innerHTML = '';
      const r = rl(), k = Math.pow(2, e), curve = a => { const p = []; for (let i = 0; i <= 100; i++) p.push([a1.X(i / 10), a1.Y(mean(a, Math.pow(2, i / 10)))]); return poly(p); };
      s('line', { x1: a1.X(e), x2: a1.X(e), y1: b1.y0, y2: b1.y1, stroke: C.ink, 'stroke-dasharray': '4 4' }, g);
      [[base, C.q], [r, C.k]].forEach(([a, col]) => {
        s('path', { d: curve(a), fill: 'none', stroke: col, 'stroke-width': 2.8 }, g);
        s('circle', { cx: a1.X(e), cy: a1.Y(mean(a, k)), r: 5, fill: '#fff', stroke: col, 'stroke-width': 2.5 }, g);
      });
      T2.textContent = `문제마다 ${k}번 안에 풀 확률`;
      const w = (b2.x1 - b2.x0) / N;
      base.forEach((p, i) => {
        [[p, C.q, 0], [r[i], C.k, 1]].forEach(([q, col, j]) => { const v = solve(q, k); s('rect', { x: b2.x0 + i * w + 1 + j * (w - 2) / 2, y: a2.Y(v), width: (w - 2) / 2, height: b2.y1 - a2.Y(v), fill: col, opacity: 0.8 }, g); });
      });
      const A = mean(base, k), B = mean(r, k), d = B - A;
      note.innerHTML = `${k}번 시도: 학습 전 <b>${(A * 100).toFixed(1)}%</b>, RL 뒤 <b>${(B * 100).toFixed(1)}%</b>. ` + (S === 1 ? '세기를 올려 보자.' : d > 0.005 ? '쉬운 문제를 바로 맞히게 된 덕분에 RL이 앞선다.' : d < -0.005 ? '여러 번 시도하면 학습 전 모델은 어려운 문제도 언젠가 맞히지만, RL 뒤 모델은 그 길을 잃었다.' : '두 모델이 거의 같다. 여기가 교차점이다.');
    }
    draw();
  }

  hero(); lenbias(); passk();
})();
