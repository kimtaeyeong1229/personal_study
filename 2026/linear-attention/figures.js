/* Interactive figures for "linear-attention". memory-viz: toy calculation of S = a(S - beta(S k)k) + beta v k with beta = 1.
   cost-viz: NSA read volume uses the settings and formula of Yuan et al. (2025), Table 4 / Section 5.2. */
(function () {
  const { s, h, slider, buttons, C } = VIZ;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MUTE = 'rgba(0,0,0,0.55)';

  /* ---------- hero ---------- */
  (function hero() {
    const root = document.getElementById('hero-viz'); if (!root) return;
    const svg = s('svg', { viewBox: '0 0 900 380', role: 'img', 'aria-label': '고정 크기 메모장에 적는 방식과 원문에서 골라 읽는 방식' }, root);
    const pal = [C.q, C.k, C.v, C.m, C.a], N = 24, sz = 18, x0 = 40;
    const col = i => pal[(i * 7 + (i >> 2)) % 5];
    const X = i => x0 + i * 22 + Math.floor(i / 4) * 10;       // six blocks of four, ends at 612
    // road 1: write into a fixed-size state
    s('text', { x: x0, y: 40, 'font-size': 16, 'font-weight': 600, fill: C.ink }, svg, '적어 두기');
    const top = [], ty = 100;
    for (let i = 0; i < N; i++) top.push(s('rect', { x: X(i), y: ty, width: sz, height: sz, rx: 3, fill: col(i) }, svg));
    const flow = s('path', { fill: 'none', stroke: C.a, 'stroke-width': 2.5, 'stroke-linecap': 'round' }, svg);
    s('rect', { x: 716, y: 52, width: 116, height: 116, rx: 8, fill: '#fff', stroke: C.a, 'stroke-width': 2.5 }, svg);
    const cells = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) cells.push(s('rect', { x: 724 + c * 26, y: 60 + r * 26, width: 22, height: 22, rx: 3, fill: C.el }, svg));
    s('line', { x1: x0, x2: 860, y1: 200, y2: 200, stroke: 'rgba(0,0,0,0.1)' }, svg);
    // road 2: keep everything, read a few blocks
    s('text', { x: x0, y: 238, 'font-size': 16, 'font-weight': 600, fill: C.ink }, svg, '골라 읽기');
    const by = 316, bot = [], arcs = [];
    const g = s('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    for (let i = 0; i < N; i++) bot.push(s('rect', { x: X(i), y: by, width: sz, height: sz, rx: 3, fill: col(i) }, svg));
    for (let b = 0; b < 6; b++) {
      const cx = X(b * 4) + 42;
      arcs.push(s('path', { d: `M774,${by - 4} C740,${by - 78} ${cx + 40},${by - 78} ${cx},${by - 6}`, stroke: C.v }, g));
    }
    s('rect', { x: 760, y: by - 4, width: 28, height: 28, rx: 5, fill: C.v }, svg);
    s('text', { x: 774, y: by + 16, 'font-size': 15, 'font-weight': 700, fill: '#fff', 'text-anchor': 'middle' }, svg, '?');
    const picks = [[1, 3], [0, 4], [2, 3], [0, 2], [1, 4]];
    function draw(t, p) {
      top.forEach((e, i) => { e.setAttribute('opacity', i === t ? 1 : i < t ? 0.15 : 0.5); e.setAttribute('y', i === t ? ty - 5 : ty); });
      const cx = X(t) + sz / 2;
      flow.setAttribute('d', `M${cx},${ty + sz + 6} C${cx},${ty + 74} 660,${ty + 60} 712,${ty + 14}`);
      cells.forEach((e, c) => {
        let last = -1; for (let i = t; i >= 0; i--) if ((i * 5) % 16 === c) { last = i; break; }
        e.setAttribute('fill', last < 0 ? C.el : col(last)); e.setAttribute('opacity', last < 0 ? 1 : Math.max(0.25, 1 - (t - last) * 0.045));
      });
      const sel = picks[p % picks.length].concat(5);
      arcs.forEach((e, b) => { const on = sel.includes(b); e.setAttribute('stroke-width', on ? 3 : 1); e.setAttribute('opacity', on ? 0.9 : 0.18); });
      bot.forEach((e, i) => e.setAttribute('opacity', sel.includes(i >> 2) ? 1 : 0.28));
    }
    let t = still ? N - 1 : 6; draw(t, 0);
    if (!still) setInterval(() => { if (document.hidden) return; t = (t + 1) % N; draw(t, Math.floor(t / 5)); }, 700);
  })();

  /* ---------- two-cell memory ---------- */
  (function memory() {
    const root = document.getElementById('memory-viz'); if (!root) return;
    const steps = [
      { n: 'A는 3', k: [1, 0], v: 3 }, { n: 'B는 5', k: [0, 1], v: 5 },
      { n: 'A는 7로 바뀜', k: [1, 0], v: 7 }, { n: 'C는 10', k: [0.6, 0.8], v: 10 }];
    const keys = [['A', [1, 0]], ['B', [0, 1]], ['C', [0.6, 0.8]]];
    let rule = 'add', alpha = 1, step = 3;
    const ctl = h('div', { class: 'viz-controls' }, root);
    buttons(ctl, [['add', '더하기'], ['delta', 'Delta Rule']], rule, v => { rule = v; draw(); });
    slider(ctl, '남기는 비율 α', { min: 0, max: 1, step: 0.05, value: 1, fmt: v => (+v).toFixed(2) }, v => { alpha = v; draw(); });
    slider(ctl, '읽은 문장 수', { min: 1, max: 4, step: 1, value: 3, fmt: v => v + '개' }, v => { step = v; draw(); });
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 300' }, wrap);
    const note = h('div', { class: 'viz-note', 'aria-live': 'polite' }, root);
    const f = x => String(+x.toFixed(2));
    function draw() {
      svg.textContent = '';
      let S = [0, 0]; const truth = {};
      for (let i = 0; i < step; i++) {
        const { k, v, n } = steps[i], old = S[0] * k[0] + S[1] * k[1];
        S = S.map((x, j) => alpha * (rule === 'delta' ? x - old * k[j] : x) + v * k[j]);
        truth[n[0]] = v;
      }
      // sentences
      steps.forEach((q, i) => {
        const on = i < step, x = 20 + i * 215;
        s('rect', { x, y: 14, width: 200, height: 36, rx: 6, fill: on ? C.al : '#fafafa', stroke: i === step - 1 ? C.a : 'rgba(0,0,0,0.12)', 'stroke-width': i === step - 1 ? 2 : 1 }, svg);
        s('text', { x: x + 100, y: 37, 'font-size': 14, 'text-anchor': 'middle', fill: on ? C.ink : 'rgba(0,0,0,0.35)' }, svg, (i + 1) + '. ' + q.n);
      });
      // cells
      s('text', { x: 20, y: 86, 'font-size': 13, fill: MUTE }, svg, '메모장(상태)');
      const base = 262, H = 150, mx = 20;
      S.forEach((v, j) => {
        const x = 50 + j * 150, bh = Math.max(0, v) / mx * H;
        s('rect', { x, y: base - H, width: 110, height: H, fill: '#fafafa', stroke: 'rgba(0,0,0,0.15)' }, svg);
        s('rect', { x, y: base - bh, width: 110, height: bh, fill: j ? C.m : C.q, opacity: 0.8 }, svg);
        const inside = bh > H - 24;
        s('text', { x: x + 55, y: inside ? base - bh + 18 : base - bh - 7, 'font-size': 15, 'font-weight': 700, 'text-anchor': 'middle', fill: inside ? '#fff' : C.ink }, svg, f(v));
        s('text', { x: x + 55, y: base + 20, 'font-size': 12.5, 'text-anchor': 'middle', fill: MUTE }, svg, (j + 1) + '번 칸');
      });
      // read-outs
      s('text', { x: 420, y: 86, 'font-size': 13, fill: MUTE }, svg, '물어보면');
      s('text', { x: 640, y: 86, 'font-size': 13, fill: MUTE, 'text-anchor': 'middle' }, svg, '꺼낸 값');
      s('text', { x: 790, y: 86, 'font-size': 13, fill: MUTE, 'text-anchor': 'middle' }, svg, '맞는 값');
      let ok = 0, all = 0;
      keys.forEach(([n, k], i) => {
        const y = 102 + i * 60, has = n in truth, r = S[0] * k[0] + S[1] * k[1], good = has && Math.abs(r - truth[n]) < 0.05;
        if (has) { all++; if (good) ok++; }
        s('rect', { x: 410, y, width: 470, height: 50, rx: 6, fill: !has ? '#fafafa' : good ? C.vl : C.kl }, svg);
        s('text', { x: 430, y: y + 31, 'font-size': 15, fill: has ? C.ink : 'rgba(0,0,0,0.35)' }, svg, n + '의 값은?');
        s('text', { x: 640, y: y + 32, 'font-size': 18, 'font-weight': 700, 'text-anchor': 'middle', fill: !has ? 'rgba(0,0,0,0.35)' : good ? C.v : C.k }, svg, has ? f(r) : '아직 없음');
        s('text', { x: 790, y: y + 32, 'font-size': 18, 'text-anchor': 'middle', fill: has ? C.ink : 'rgba(0,0,0,0.35)' }, svg, has ? f(truth[n]) : '·');
      });
      const name = rule === 'add' ? (alpha === 1 ? '기본 Linear Attention' : '감쇠를 붙인 방식(RetNet, Mamba-2 계열)') : (alpha === 1 ? 'DeltaNet 방식' : 'Gated DeltaNet 방식');
      note.innerHTML = `<b>${name}</b> · 질문 ${all}개 중 ${ok}개를 맞힌다.`;
    }
    draw();
  })();

  /* ---------- stored vs read ---------- */
  (function cost() {
    const root = document.getElementById('cost-viz'); if (!root) return;
    let e = 16;
    const lab = v => { const L = Math.pow(2, v); return L >= 1048576 ? '1M' : L / 1024 + 'K'; };
    const ctl = h('div', { class: 'viz-controls' }, root);
    slider(ctl, '문맥 길이(토큰)', { min: 13, max: 20, step: 1, value: e, fmt: lab }, v => { e = v; draw(); });
    h('div', { class: 'legend' }, root, `<span><i style="background:${C.m}"></i>저장하는 양</span><span><i style="background:${C.q}"></i>한 토큰을 만들 때 읽는 양</span>`);
    const wrap = h('div', { class: 'viz-scroll' }, root), svg = s('svg', { viewBox: '0 0 900 316' }, wrap);
    const note = h('div', { class: 'viz-note' }, root), num = x => Math.round(x).toLocaleString('en-US');
    function draw() {
      svg.textContent = '';
      const L = Math.pow(2, e), st = 64, hy = (3 * st + L) / 4, nsa = L / 16 + 1536;
      const rows = [['전체 Attention', '모든 토큰을 저장하고 읽음', L, L], ['상태만 사용', 'Mamba, GDN 계열', st, st], ['3 : 1 Hybrid', '네 층의 평균', hy, hy], ['NSA', '저장은 하고 골라 읽음', L, nsa]];
      rows.forEach(([n, d, a, b], i) => {
        const y = 10 + i * 76, x = 200, W = 560;
        s('text', { x: 10, y: y + 24, 'font-size': 15, 'font-weight': 600, fill: C.ink }, svg, n);
        s('text', { x: 10, y: y + 43, 'font-size': 12, fill: MUTE }, svg, d);
        [[a, C.m], [b, C.q]].forEach(([v, c], j) => {
          const w = Math.max(2, v / L * W);
          s('rect', { x, y: y + 4 + j * 25, width: W, height: 21, fill: '#f7f7f7' }, svg);
          s('rect', { x, y: y + 4 + j * 25, width: w, height: 21, fill: c, opacity: 0.85 }, svg);
          s('text', { x: x + W + 10, y: y + 19 + j * 25, 'font-size': 13, fill: C.ink }, svg, num(v) + (j === 0 && i === 3 ? ' 이상' : ''));
        });
      });
      note.innerHTML = `길이 ${lab(e)}에서 NSA는 전체 Attention이 읽는 양의 <b>${(L / nsa).toFixed(1)}분의 1</b>을 읽는다. 3 : 1 Hybrid는 저장과 읽기 모두 약 <b>${(L / hy).toFixed(1)}분의 1</b>이다. (단위: 토큰 환산)`;
    }
    draw();
  })();
})();
