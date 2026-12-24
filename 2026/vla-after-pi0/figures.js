(function () {
  const { s, h, poly, slider, buttons, C } = VIZ;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- hero: many sources, one unseen home ---------- */
  (function () {
    const root = document.getElementById('hero-viz'); if (!root) return;
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 330', style: 'min-width:640px', role: 'img', 'aria-label': '사람 영상, 다른 로봇, 시뮬레이션에서 온 데이터가 처음 가는 집의 로봇으로 흘러 들어가는 그림' }, wrap);
    const src = [['사람 영상', C.k, C.kl], ['다른 로봇', C.q, C.ql], ['시뮬레이션', C.v, C.vl]], flow = [];
    const ic = [
      (x, y, c) => s('path', { d: `M${x - 9},${y - 13} L${x + 14},${y} L${x - 9},${y + 13} Z`, fill: c }, svg),
      (x, y, c) => { s('path', { d: `M${x - 12},${y + 15} L${x - 7},${y - 6} L${x + 11},${y - 11}`, fill: 'none', stroke: c, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg); s('circle', { cx: x - 7, cy: y - 6, r: 3.5, fill: '#fff' }, svg); },
      (x, y, c) => s('path', { d: `M${x},${y - 15} L${x + 14},${y - 7} L${x + 14},${y + 8} L${x},${y + 16} L${x - 14},${y + 8} L${x - 14},${y - 7} Z M${x - 14},${y - 7} L${x},${y + 1} L${x + 14},${y - 7} M${x},${y + 1} L${x},${y + 16}`, fill: 'none', stroke: c, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, svg)
    ];
    const hx = 640, floor = 292;
    src.forEach((r, i) => {
      const y = 62 + i * 102, b = [[186, y], [330, y], [400, 200 + (i - 1) * 14], [hx - 92, 200 + (i - 1) * 14]];
      s('path', { d: `M${b[0]} C${b[1]} ${b[2]} ${b[3]}`, fill: 'none', stroke: r[1], 'stroke-width': 2, 'stroke-dasharray': '3 7', opacity: 0.45 }, svg);
      const g = s('g', {}, svg); s('circle', { cx: 152, cy: y, r: 32, fill: r[2], stroke: r[1], 'stroke-width': 2.5 }, svg); ic[i](152, y, r[1]);
      s('text', { x: 108, y: y + 5, 'font-size': 14, 'font-weight': 600, 'text-anchor': 'end', fill: '#444' }, svg, r[0]);
      for (let k = 0; k < 6; k++) flow.push({ b, u0: k / 6 + i * 0.05, el: s('circle', { r: 4.5, fill: r[1] }, g) });
    });
    // house
    s('path', { d: `M${hx - 80},128 L${hx - 80},${floor} L${hx + 150},${floor} L${hx + 150},128`, fill: '#fdf9f2', stroke: C.m, 'stroke-width': 3 }, svg);
    s('path', { d: `M${hx - 104},136 L${hx + 35},36 L${hx + 174},136`, fill: 'none', stroke: C.m, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    s('text', { x: hx + 35, y: 112, 'font-size': 14, 'font-weight': 600, 'text-anchor': 'middle', fill: '#8a6126' }, svg, '처음 가는 집');
    s('path', { d: `M${hx + 78},236 L${hx + 140},236 M${hx + 88},236 L${hx + 88},${floor} M${hx + 130},236 L${hx + 130},${floor}`, stroke: C.e, 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
    // robot
    s('rect', { x: hx - 44, y: 256, width: 54, height: 26, rx: 6, fill: C.al, stroke: C.a, 'stroke-width': 2.5 }, svg);
    [-32, -2].forEach(d => s('circle', { cx: hx + d, cy: 285, r: 7, fill: '#fff', stroke: C.a, 'stroke-width': 3 }, svg));
    const a1 = s('line', { stroke: C.a, 'stroke-width': 11, 'stroke-linecap': 'round' }, svg), a2 = s('line', { stroke: C.a, 'stroke-width': 9, 'stroke-linecap': 'round' }, svg);
    const jn = s('circle', { r: 5.5, fill: '#fff', stroke: C.a, 'stroke-width': 3 }, svg), cup = s('rect', { width: 16, height: 18, rx: 3, fill: C.k }, svg), hd = s('circle', { r: 5, fill: C.ink }, svg);
    // own experience loop
    const loop = `M${hx + 152},206 C${hx + 236},196 ${hx + 236},286 ${hx + 160},282`;
    s('path', { d: loop, fill: 'none', stroke: C.a, 'stroke-width': 2.5, 'stroke-dasharray': '6 6' }, svg);
    s('path', { d: `M${hx + 156},282 l12,-7 l-1,13 Z`, fill: C.a }, svg);
    s('text', { x: hx + 186, y: 182, 'font-size': 13.5, 'font-weight': 600, 'text-anchor': 'middle', fill: C.a }, svg, '자기 경험');
    const bz = (b, u) => [0, 1].map(d => (1 - u) ** 3 * b[0][d] + 3 * u * (1 - u) ** 2 * b[1][d] + 3 * u * u * (1 - u) * b[2][d] + u ** 3 * b[3][d]);
    function draw(t) {
      flow.forEach(f => { const u = (f.u0 + t * 0.09) % 1, p = bz(f.b, u); f.el.setAttribute('cx', p[0]); f.el.setAttribute('cy', p[1]); f.el.setAttribute('opacity', Math.min(1, u * 8, (1 - u) * 8)); });
      const w = (1 - Math.cos(t * 0.9)) / 2, B = [hx - 17, 256], T = [hx + 24 + 82 * w, 236 - 62 * Math.sin(Math.PI * w) - 18 * w + 2], L = 74, dx = T[0] - B[0], dy = T[1] - B[1], d = Math.min(2 * L - 1, Math.hypot(dx, dy));
      const al = Math.atan2(dy, dx) - Math.acos(d / (2 * L)), J = [B[0] + L * Math.cos(al), B[1] + L * Math.sin(al)];
      [[a1, B, J], [a2, J, T]].forEach(([n, a, b]) => { n.setAttribute('x1', a[0]); n.setAttribute('y1', a[1]); n.setAttribute('x2', b[0]); n.setAttribute('y2', b[1]); });
      jn.setAttribute('cx', J[0]); jn.setAttribute('cy', J[1]); hd.setAttribute('cx', T[0]); hd.setAttribute('cy', T[1]); cup.setAttribute('x', T[0] - 8); cup.setAttribute('y', T[1] + 1);
    }
    if (still) { draw(2.6); return; }
    let t0 = null; (function step(n) { if (t0 === null) t0 = n || 0; draw(((n || 0) - t0) / 1000 + 1.2); requestAnimationFrame(step); })();
  })();

  /* ---------- latent actions: one code or two ---------- */
  (function () {
    const root = document.getElementById('latent-viz'); if (!root) return;
    let dir = 0, shake = 0, mode = 'one';
    const names = ['오른쪽', '오른쪽 위', '위', '왼쪽 위', '왼쪽', '왼쪽 아래', '아래', '오른쪽 아래'];
    const ctl = h('div', { class: 'viz-controls' }, root);
    buttons(ctl, [['one', '코드 하나에 모두'], ['two', '둘로 나누기']], mode, v => { mode = v; draw(); });
    slider(ctl, '손의 방향', { min: 0, max: 7, step: 1, value: 0, fmt: v => names[v] }, v => { dir = v; draw(); });
    slider(ctl, '카메라 흔들림', { min: 0, max: 60, step: 5, value: 0 }, v => { shake = v; draw(); });
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 290', style: 'min-width:700px' }, wrap);
    const note = h('div', { class: 'viz-note', style: 'margin-top:12px' }, root);
    const F = 200, Y = 36;
    const quant = (x, y) => ((Math.round(Math.atan2(-y, x) / (Math.PI / 4)) % 8) + 8) % 8;
    const vec = k => [Math.cos(k * Math.PI / 4), -Math.sin(k * Math.PI / 4)];
    function arrow(x, y, k, L, col) {
      const v = vec(k), e = [x + v[0] * L, y + v[1] * L];
      s('line', { x1: x, y1: y, x2: e[0], y2: e[1], stroke: col, 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
      s('path', { d: 'M12,0 L-4,-8 L-4,8 Z', fill: col, transform: `translate(${e[0]},${e[1]}) rotate(${-k * 45})` }, svg);
    }
    function frame(x, title, hx, hy, bx, by, id) {
      s('text', { x: x + F / 2, y: 22, 'font-size': 13, 'font-weight': 600, 'text-anchor': 'middle', fill: '#444' }, svg, title);
      const cp = s('clipPath', { id }, s('defs', {}, svg)); s('rect', { x, y: Y, width: F, height: F, rx: 8 }, cp);
      s('rect', { x, y: Y, width: F, height: F, rx: 8, fill: '#fafbfc' }, svg);
      const g = s('g', { 'clip-path': `url(#${id})` }, svg);
      for (let i = -2; i < 8; i++) { s('line', { x1: x + i * 40 + bx, x2: x + i * 40 + bx, y1: Y, y2: Y + F, stroke: '#e3e7ec' }, g); s('line', { y1: Y + i * 40 + by, y2: Y + i * 40 + by, x1: x, x2: x + F, stroke: '#e3e7ec' }, g); }
      s('rect', { x: x + 18 + bx, y: Y + 22 + by, width: 34, height: 26, rx: 3, fill: C.ml, stroke: C.m, 'stroke-width': 2 }, g);
      s('circle', { cx: x + 164 + bx, cy: Y + 160 + by, r: 14, fill: C.vl, stroke: C.v, 'stroke-width': 2 }, g);
      const px = x + F / 2 + hx, py = Y + F / 2 + hy;
      s('circle', { cx: px, cy: py, r: 17, fill: '#f3c9a8', stroke: '#b9794a', 'stroke-width': 2 }, g);
      [-10, -3.5, 3, 9.5].forEach(d => s('line', { x1: px + d, x2: px + d * 1.25, y1: py - 14, y2: py - 27, stroke: '#b9794a', 'stroke-width': 5, 'stroke-linecap': 'round' }, g));
      s('rect', { x, y: Y, width: F, height: F, rx: 8, fill: 'none', stroke: '#cfd4da', 'stroke-width': 1.5 }, svg);
    }
    function draw() {
      svg.innerHTML = '';
      const v = vec(dir), m = [v[0] * 40, v[1] * 40], c = [-shake * 0.45, -shake * 0.89]; // camera drift
      frame(10, '지금 장면', 0, 0, 0, 0, 'lvA'); frame(228, '1초 뒤 장면', m[0] + c[0], m[1] + c[1], c[0], c[1], 'lvB');
      const one = quant(m[0] + c[0], m[1] + c[1]), code = mode === 'one' ? one : dir, ok = code === dir;
      s('path', { d: 'M440,136 L468,136 M461,129 L469,136 L461,143', fill: 'none', stroke: '#8d96a3', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, svg);
      s('text', { x: 562, y: 22, 'font-size': 13, 'font-weight': 600, 'text-anchor': 'middle', fill: '#444' }, svg, '변화를 요약한 코드');
      const box = (y, lab, k, col, bg, txt) => {
        s('rect', { x: 484, y, width: 156, height: 74, rx: 8, fill: bg, stroke: col, 'stroke-width': 2 }, svg);
        s('text', { x: 498, y: y + 24, 'font-size': 12.5, fill: '#444' }, svg, lab);
        s('text', { x: 498, y: y + 54, 'font-size': 17, 'font-weight': 700, fill: col }, svg, txt);
        if (k !== null) arrow(606, y + 44, k, 14, col);
      };
      if (mode === 'one') box(99, '변화 전체', one, C.a, C.al, '코드 ' + one);
      else { box(48, '과제의 움직임', dir, C.a, C.al, '코드 ' + dir); const n = shake < 10 ? null : quant(c[0], c[1]); box(150, '나머지 변화', n, C.e, C.el, n === null ? '없음' : '코드 ' + n); }
      s('path', { d: `M652,${mode === 'one' ? 136 : 85} L680,${mode === 'one' ? 136 : 85} M673,${(mode === 'one' ? 136 : 85) - 7} l8,7 l-8,7`, fill: 'none', stroke: '#8d96a3', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, svg);
      const x = 692, cx = x + F / 2 - 4, cy = Y + F / 2;
      s('text', { x: cx, y: 22, 'font-size': 13, 'font-weight': 600, 'text-anchor': 'middle', fill: '#444' }, svg, '로봇이 배우는 움직임');
      s('rect', { x, y: Y, width: 192, height: F, rx: 8, fill: '#fafbfc', stroke: ok ? C.v : C.k, 'stroke-width': 2 }, svg);
      s('circle', { cx, cy, r: 15, fill: '#fff', stroke: C.q, 'stroke-width': 4 }, svg);
      const e = vec(code); arrow(cx + e[0] * 22, cy + e[1] * 22, code, 38, ok ? C.v : C.k);
      s('text', { x: cx, y: 260, 'font-size': 12.5, 'text-anchor': 'middle', fill: ok ? '#2c7044' : '#a83a34' }, svg, ok ? '사람의 손과 같은 방향' : '사람의 손과 다른 방향');
      note.innerHTML = mode === 'one'
        ? (ok ? (shake ? '흔들림이 아직 작아서 코드가 바뀌지 않았다. 더 키워 보라.' : '카메라가 멈춰 있으면 화면의 변화가 곧 손의 움직임이다. 코드 하나로 충분하다.') : `손은 <b>${names[dir]}</b>으로 갔지만 화면에서는 <b>${names[one]}</b>으로 움직인 것처럼 보인다. 코드가 카메라의 움직임까지 담았다.`)
        : '배경이 함께 움직인 만큼은 둘째 코드로 빠진다. 로봇은 첫째 코드만 보고 배운다.';
      note.innerHTML = note.innerHTML.replace('위</b>으로', '위</b>로').replace('아래</b>으로', '아래</b>로').replace('위</b>으로', '위</b>로').replace('아래</b>으로', '아래</b>로');
    }
    draw();
  })();

  /* ---------- advantage conditioning on a 1-D action ---------- */
  (function () {
    const root = document.getElementById('adv-viz'); if (!root) return;
    let cut = 30, noise = 0.15;
    let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, gs = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
    const N = 400, D = [];
    while (D.length < N) { const x = (rnd() < 0.62 ? 0.36 + 0.13 * gs() : 0.7 + 0.08 * gs()); if (x > 0.02 && x < 0.98) D.push({ x, e: gs() }); }
    const good = x => Math.exp(-Math.pow((x - 0.72) / 0.16, 2)), OKW = [0.6, 0.84];
    const ctl = h('div', { class: 'viz-controls' }, root);
    slider(ctl, '“나쁨”으로 표시할 비율', { min: 0, max: 95, step: 5, value: 30, fmt: v => v + '%' }, v => { cut = v; draw(); });
    slider(ctl, '가치 함수의 오차', { min: 0, max: 0.6, step: 0.05, value: 0.15, fmt: v => v.toFixed(2) }, v => { noise = v; draw(); });
    const wrap = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 300', style: 'min-width:640px' }, wrap);
    const kpi = h('div', { class: 'kpi' }, root), cell = (l, c) => { const d = h('div', {}, kpi); h('div', { class: 'lab' }, d, l); const v = h('div', { class: 'val' }, d, ''); v.style.color = c; return v; };
    const k0 = cell('모두 흉내 낼 때 성공', '#6b7480'), k1 = cell('“좋음”을 넣을 때 성공', C.v), k2 = cell('“좋음” 예시의 수', C.a);
    const X = x => 50 + x * 810, B = 40;
    function draw() {
      svg.innerHTML = '';
      const a = D.map(d => good(d.x) + noise * d.e), th = [...a].sort((p, q) => p - q)[Math.floor(cut / 100 * N)], I = a.map(v => cut === 0 || v >= th);
      const H0 = Array(B).fill(0), H1 = Array(B).fill(0); D.forEach((d, i) => { const k = Math.floor(d.x * B); H0[k]++; if (I[i]) H1[k]++; });
      const base = 236, U = 170 / Math.max(...H0);
      s('rect', { x: X(OKW[0]), y: 34, width: X(OKW[1]) - X(OKW[0]), height: base - 34, fill: C.vl, opacity: 0.55 }, svg);
      s('text', { x: X((OKW[0] + OKW[1]) / 2), y: 26, 'font-size': 12.5, 'text-anchor': 'middle', fill: '#2c7044' }, svg, '성공하는 행동');
      for (let k = 0; k < B; k++) {
        const x = X(k / B) + 1.5, w = 810 / B - 3;
        if (H0[k]) s('rect', { x, y: base - H0[k] * U, width: w, height: H0[k] * U, fill: '#d5dae0', rx: 1.5 }, svg);
        if (H1[k]) s('rect', { x, y: base - H1[k] * U, width: w, height: H1[k] * U, fill: C.a, opacity: 0.55, rx: 1.5 }, svg);
      }
      const kd = (w, col, dash) => { // smoothed policy densities, drawn on one scale
        const n = w.reduce((p, q) => p + q, 0) || 1, bw = 0.035, pts = Array.from({ length: 121 }, (_, i) => { const x = i / 120; return [x, D.reduce((p, d, j) => p + (w[j] ? Math.exp(-0.5 * ((x - d.x) / bw) ** 2) : 0), 0) / (n * bw * 2.5066)]; });
        s('path', { d: poly(pts.map(p => [X(p[0]), base - p[1] * 24])), fill: 'none', stroke: col, 'stroke-width': 3, 'stroke-dasharray': dash || 'none' }, svg);
      };
      kd(D.map(() => 1), '#8d96a3', '6 5'); kd(I.map(v => v ? 1 : 0), C.v);
      s('line', { x1: 50, x2: 860, y1: base, y2: base, stroke: '#999' }, svg);
      s('text', { x: 455, y: base + 20, 'font-size': 12, 'text-anchor': 'middle', fill: '#555' }, svg, '행동 (숫자 하나로 줄인 것)');
      [['#d5dae0', '모은 행동'], [C.al, '“좋음” 표시'], ['#8d96a3', '모두 흉내 낸 policy'], [C.v, '“좋음”을 넣은 policy']].forEach(([c, t], i) => { const x = [150, 270, 405, 585][i]; if (i < 2) s('rect', { x: x - 6, y: 276, width: 12, height: 12, rx: 2, fill: i ? '#b4a1e4' : c }, svg); else s('line', { x1: x - 10, x2: x + 6, y1: 282, y2: 282, stroke: c, 'stroke-width': 3, 'stroke-dasharray': i === 2 ? '5 4' : 'none' }, svg); s('text', { x: x + 12, y: 286.5, 'font-size': 12.5, fill: '#444' }, svg, t); });
      const suc = f => { let n = 0, g = 0; D.forEach((d, i) => { if (f(i)) { n++; if (d.x >= OKW[0] && d.x <= OKW[1]) g++; } }); return n ? Math.round(100 * g / n) : 0; };
      k0.textContent = suc(() => true) + '%'; k1.textContent = suc(i => I[i]) + '%'; k2.textContent = I.filter(Boolean).length + ' / ' + N;
    }
    draw();
  })();
})();
