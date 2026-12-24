/* Interactive figures for "pretraining-data".
   hero: kept shares from Li et al. (DCLM, 2024) Figure 4 (100 -> 19.9 -> 13.7 -> 1.4 % of documents), drawn with 70 marks.
   repeat-viz: D' = U + U R*(1 - exp(-R/R*)), R* = 15 (Muennighoff et al., 2023). filter-viz: toy data. */
(function () {
  const { s, h, tip, axes, poly, slider, buttons, C } = VIZ;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MUTE = 'rgba(0,0,0,0.55)';
  function rng(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; }; }

  /* ---------- hero ---------- */
  (function hero() {
    const root = document.getElementById('hero-viz'); if (!root) return;
    const svg = s('svg', { viewBox: '0 0 900 360', role: 'img', 'aria-label': '웹 문서가 단계마다 걸러져 1.4퍼센트만 남는 과정' }, root);
    const r = rng(11), pal = [C.q, C.k, C.v, C.m, C.a], N = 70;
    const rank = Array.from({ length: N }, (_, i) => i).map(i => [r(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    // keep the final survivor away from the border
    const want = 31, at = rank.indexOf(want); rank[at] = rank[0]; rank[0] = want;
    const pos = {}; rank.forEach((id, k) => { pos[id] = k; });
    const col = Array.from({ length: N }, () => pal[Math.floor(r() * 5)]); col[want] = C.a;
    const stages = [['모은 웹 문서', '100%', 70], ['규칙으로 거름', '19.9%', 14], ['중복 제거', '13.7%', 10], ['점수로 고름', '1.4%', 1]];
    const marks = stages.map(() => []);
    stages.forEach(([name, pct, keep], k) => {
      const x0 = 36 + k * 220;
      s('text', { x: x0 + 82, y: 34, 'font-size': 15, 'text-anchor': 'middle', fill: MUTE }, svg, name);
      for (let i = 0; i < N; i++) {
        const cx = x0 + 10 + (i % 7) * 24, cy = 62 + Math.floor(i / 7) * 24, on = pos[i] < keep;
        marks[k].push(s('circle', { cx, cy, r: on ? (keep === 1 ? 11 : 8) : 4, fill: on ? col[i] : '#d9dde2' }, svg));
      }
      s('text', { x: x0 + 82, y: 332, 'font-size': 26, 'font-weight': 700, 'text-anchor': 'middle', fill: k === 3 ? C.a : C.ink }, svg, pct);
      if (k < 3) s('path', { d: `M${x0 + 178},170 h20 m-7,-6 l7,6 l-7,6`, fill: 'none', stroke: '#aab1ba', 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    });
    // hover one document: see how far it gets
    const lit = i => marks.forEach(m => m.forEach((e, j) => e.setAttribute('opacity', i == null || i === j ? 1 : 0.25)));
    marks.forEach(m => m.forEach((e, i) => { e.addEventListener('mouseenter', () => lit(i)); e.addEventListener('mouseleave', () => lit(null)); }));
    if (!still) {
      let t = 0; const last = marks[3][want];
      setInterval(() => { if (document.hidden) return; t += 0.08; last.setAttribute('r', 11 + 1.6 * Math.sin(t)); }, 50);
    }
  })();

  /* ---------- repetition ---------- */
  (function repeat() {
    const root = document.getElementById('repeat-viz'); if (!root) return;
    const R = 15, eff = e => 1 + R * (1 - Math.exp(-(e - 1) / R)), worth = e => Math.exp(-(e - 1) / R);
    let ep = 4;
    const ctl = h('div', { class: 'viz-controls' }, root);
    slider(ctl, '읽는 횟수', { min: 1, max: 40, step: 1, value: ep, fmt: v => v + '번' }, v => { ep = +v; draw(); });
    const wrap = h('div', { class: 'viz-scroll' }, root), svg = s('svg', { viewBox: '0 0 900 340' }, wrap);
    const note = h('div', { class: 'viz-note', 'aria-live': 'polite' }, root);
    const tk = [1, 10, 20, 30, 40];
    function draw() {
      svg.textContent = '';
      const A = { x0: 70, x1: 500, y0: 30, y1: 285 }, B = { x0: 610, x1: 880, y0: 30, y1: 285 };
      const a = axes(svg, A, [1, 40], [0, 40], { xlog: false, xticks: tk, yticks: [0, 10, 20, 30, 40], xfmt: String, yfmt: v => v + '배', xlabel: '읽는 횟수', ylabel: '새 데이터로 환산한 양' });
      const xs = Array.from({ length: 79 }, (_, i) => 1 + i * 0.5);
      s('path', { d: poly([[a.X(1), a.Y(1)], [a.X(40), a.Y(40)]]), fill: 'none', stroke: '#aab1ba', 'stroke-width': 2, 'stroke-dasharray': '5 5' }, svg);
      s('text', { x: a.X(27) - 10, y: a.Y(27) - 8, 'font-size': 12.5, fill: MUTE, 'text-anchor': 'end' }, svg, '모두 새 글일 때');
      s('path', { d: poly(xs.map(e => [a.X(e), a.Y(eff(e))])), fill: 'none', stroke: C.q, 'stroke-width': 3 }, svg);
      s('text', { x: a.X(39.5), y: a.Y(eff(39.5)) + 24, 'font-size': 12.5, fill: C.q, 'text-anchor': 'end' }, svg, '같은 글을 반복할 때');
      s('line', { x1: a.X(ep), x2: a.X(ep), y1: a.Y(ep), y2: a.Y(eff(ep)), stroke: C.k, 'stroke-width': 2 }, svg);
      s('circle', { cx: a.X(ep), cy: a.Y(eff(ep)), r: 6, fill: C.q, stroke: '#fff', 'stroke-width': 2 }, svg);
      const b = axes(svg, B, [1, 40], [0, 100], { xlog: false, xticks: tk, yticks: [0, 25, 50, 75, 100], xfmt: String, yfmt: v => v + '%', xlabel: '읽는 횟수', ylabel: '마지막 한 번의 값어치' });
      const bw = (B.x1 - B.x0) / 39 * 0.7;
      for (let e = 1; e <= 40; e++) {
        const x = b.X(e) - bw / 2, y = b.Y(worth(e) * 100);
        s('rect', { x: Math.min(x, B.x1 - bw), y, width: bw, height: B.y1 - y, fill: e === ep ? C.k : C.q, opacity: e === ep ? 1 : e < ep ? 0.55 : 0.16 }, svg);
      }
      note.innerHTML = ep === 1 ? '한 번만 읽으면 모두 새 데이터다.' :
        `${ep}번 읽으면 새 데이터 <b>${eff(ep).toFixed(1)}배</b>를 읽은 것과 같다. 들인 계산의 ${Math.round(eff(ep) / ep * 100)}%가 남는 셈이고, 마지막 한 번은 새 글의 약 ${Math.round(worth(ep) * 100)}% 값어치다.`;
    }
    draw();
  })();

  /* ---------- quality filter vs diversity (toy) ---------- */
  (function filter() {
    const root = document.getElementById('filter-viz'); if (!root) return;
    const topics = [['교육과 해설', 0.72, C.q], ['뉴스', 0.52, C.v], ['일상과 취미', 0.42, C.m], ['코드', 0.36, C.a], ['여행과 장소', 0.32, C.k]], PER = 40;
    const r = rng(5), docs = [];
    topics.forEach(([, mu], t) => { for (let i = 0; i < PER; i++) docs.push({ t, q: Math.min(0.99, Math.max(0.01, mu + (r() + r() + r() - 1.5) * 0.36)), j: r() }); });
    let keep = 30, mode = 'score';
    const ctl = h('div', { class: 'viz-controls' }, root);
    buttons(ctl, [['score', '점수 순으로만'], ['mix', '분야마다 고르게']], mode, v => { mode = v; draw(); });
    slider(ctl, '남길 비율', { min: 10, max: 100, step: 5, value: keep, fmt: v => v + '%' }, v => { keep = +v; draw(); });
    const wrap = h('div', { class: 'viz-scroll' }, root), svg = s('svg', { viewBox: '0 0 900 330' }, wrap);
    const note = h('div', { class: 'viz-note', 'aria-live': 'polite' }, root);
    const X = q => 130 + q * 440;
    topics.forEach(([n, , c], t) => {
      const y = 48 + t * 50;
      s('rect', { x: 130, y: y - 20, width: 440, height: 40, rx: 4, fill: '#fafafa' }, svg);
      s('text', { x: 118, y: y + 5, 'font-size': 14, 'text-anchor': 'end', fill: C.ink }, svg, n);
      s('rect', { x: 620, y: y - 11, width: 200, height: 22, fill: '#f2f3f5' }, svg);
      topics[t].bar = s('rect', { x: 620, y: y - 11, width: 0, height: 22, fill: c, opacity: 0.85 }, svg);
      topics[t].num = s('text', { x: 832, y: y + 5, 'font-size': 14, fill: C.ink }, svg, '');
    });
    s('text', { x: 620, y: 18, 'font-size': 12.5, fill: MUTE }, svg, '40개 중 남은 문서');
    s('path', { d: 'M130,284 H562 m-7,-5 l8,5 l-8,5', fill: 'none', stroke: '#aab1ba', 'stroke-width': 1.5 }, svg);
    s('text', { x: 350, y: 306, 'font-size': 12.5, fill: MUTE, 'text-anchor': 'middle' }, svg, '품질 점수(좋은 글의 예와 닮은 정도)');
    docs.forEach(d => { d.el = s('circle', { cx: X(d.q), cy: 48 + d.t * 50 + (d.j - 0.5) * 28, r: 4.5 }, svg); });
    const byQ = docs.slice().sort((a, b) => b.q - a.q);
    function draw() {
      const n = Math.round(docs.length * keep / 100), on = new Set();
      if (mode === 'score') byQ.slice(0, n).forEach(d => on.add(d));
      else topics.forEach((_, t) => byQ.filter(d => d.t === t).slice(0, Math.round(PER * keep / 100)).forEach(d => on.add(d)));
      const cnt = topics.map(() => 0); let sum = 0;
      docs.forEach(d => {
        const k = on.has(d); if (k) { cnt[d.t]++; sum += d.q; }
        d.el.setAttribute('fill', k ? topics[d.t][2] : '#cfd4da'); d.el.setAttribute('opacity', k ? 0.9 : 0.55);
      });
      topics.forEach((t, i) => { t.bar.setAttribute('width', cnt[i] / PER * 200); t.num.textContent = cnt[i] + '개'; });
      const lo = cnt.indexOf(Math.min(...cnt));
      note.innerHTML = `남은 문서의 평균 점수는 <b>${Math.round(sum / on.size * 100)}점</b>이다. ` + (mode === 'score' && keep < 100
        ? `가장 많이 사라진 분야는 “${topics[lo][0]}”으로 ${cnt[lo]}개만 남았다.` : keep === 100 ? '아직 아무것도 버리지 않았다.' : `평균 점수는 점수 순보다 낮지만 모든 분야가 ${cnt[0]}개씩 남는다.`);
    }
    draw();
  })();
})();
