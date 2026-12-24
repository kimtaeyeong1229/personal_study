/* Interactive figures for "large model plans, robot moves". */
(function () {
  const { s, h, slider, buttons, C } = VIZ;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- hero: a big slow gear drives a small fast one ---------- */
  function hero() {
    const root = document.getElementById('hero-viz');
    if (!root) return;
    const svg = s('svg', { viewBox: '0 0 1000 400', role: 'img', 'aria-label': '크고 느린 톱니바퀴가 작고 빠른 톱니바퀴를 돌리고 로봇 팔이 움직인다' }, root);
    function gear(cx, cy, r, n, fill, stroke) {
      const g = s('g', {}, svg), d = [], step = 2 * Math.PI / n, tooth = 17;
      for (let i = 0; i < n; i++) {
        const a = i * step;
        [[-0.27, r - tooth / 2], [-0.15, r + tooth / 2], [0.15, r + tooth / 2], [0.27, r - tooth / 2]].forEach(([k, q]) => {
          d.push([(q * Math.cos(a + k * step)).toFixed(2), (q * Math.sin(a + k * step)).toFixed(2)].join(','));
        });
      }
      s('path', { d: 'M' + d.join('L') + 'Z', fill, stroke, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, g);
      s('circle', { r: r * 0.62, fill: '#fff', stroke, 'stroke-width': 1.6 }, g);
      const dot = s('circle', { cx: 0, cy: -r * 0.79, r: r > 100 ? 7 : 4, fill: stroke }, g);
      g.setAttribute('transform', `translate(${cx} ${cy})`);
      return a => g.setAttribute('transform', `translate(${cx} ${cy}) rotate(${a * 180 / Math.PI})`);
    }
    // same module: radius proportional to tooth count
    const n1 = 32, n2 = 8, m = 4.6, r1 = n1 * m, r2 = n2 * m;
    const c1 = [270, 200], c2 = [270 + r1 + r2 + 1, 200];
    const t1 = gear(c1[0], c1[1], r1, n1, C.al, C.a), t2 = gear(c2[0], c2[1], r2, n2, C.ml, C.m);
    s('text', { x: c1[0], y: c1[1] - 4, 'font-size': 26, 'font-weight': 700, 'text-anchor': 'middle', fill: C.a }, svg, '큰 모델');
    s('text', { x: c1[0], y: c1[1] + 26, 'font-size': 17, 'text-anchor': 'middle', fill: '#555' }, svg, '느리게 계획한다');
    s('text', { x: c2[0], y: c2[1] + 88, 'font-size': 20, 'font-weight': 700, 'text-anchor': 'middle', fill: C.m }, svg, '로봇 정책');
    s('text', { x: c2[0], y: c2[1] + 114, 'font-size': 16, 'text-anchor': 'middle', fill: '#555' }, svg, '빠르게 움직인다');
    // arm
    s('line', { x1: 610, x2: 960, y1: 340, y2: 340, stroke: C.e, 'stroke-width': 3, 'stroke-linecap': 'round' }, svg);
    s('rect', { x: 645, y: 312, width: 70, height: 28, rx: 5, fill: C.el, stroke: C.ink, 'stroke-width': 2.5 }, svg);
    const upper = s('line', { stroke: C.e, 'stroke-width': 20, 'stroke-linecap': 'round' }, svg);
    const fore = s('line', { stroke: C.e, 'stroke-width': 15, 'stroke-linecap': 'round' }, svg);
    const joints = [0, 1, 2].map(i => s('circle', { r: i === 2 ? 7 : 10, fill: '#fff', stroke: C.ink, 'stroke-width': 3 }, svg));
    const grip = s('path', { fill: 'none', stroke: C.ink, 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', d: 'M0,8 L0,18 M-17,42 L-17,18 L17,18 L17,42' }, svg);
    const block = s('rect', { x: -13, y: 26, width: 26, height: 26, rx: 3, fill: C.q }, svg);
    const S = [680, 306], A = 130, B = 125;
    function arm(px, py, carry, bx, by) {
      const dx = px - S[0], dy = py - S[1], D = Math.min(Math.hypot(dx, dy), A + B - 1);
      const th = Math.atan2(dy, dx) - Math.acos((A * A + D * D - B * B) / (2 * A * D));
      const e = [S[0] + A * Math.cos(th), S[1] + A * Math.sin(th)];
      [[upper, S, e], [fore, e, [px, py]]].forEach(([l, a, b]) => { l.setAttribute('x1', a[0]); l.setAttribute('y1', a[1]); l.setAttribute('x2', b[0]); l.setAttribute('y2', b[1]); });
      [S, e, [px, py]].forEach((p, i) => { joints[i].setAttribute('cx', p[0]); joints[i].setAttribute('cy', p[1]); });
      grip.setAttribute('transform', `translate(${px} ${py})`);
      block.setAttribute('transform', carry ? `translate(${px} ${py})` : `translate(${bx} ${by})`);
    }
    const ease = u => u * u * (3 - 2 * u);
    const Y = 340 - 52, L = 790, R = 900, UP = 190;
    // path of the hand: down at L, up, over, down at R, up, back
    const key = [[L, UP], [L, Y], [L, UP], [R, UP], [R, Y], [R, UP], [L, UP]];
    function draw(t) {
      const w = 0.22;
      t1(t * w); t2(-t * w * n1 / n2 + Math.PI / n2);
      const T = (t * 0.62) % 12, half = T >= 6, u = half ? 12 - T : T; // play forward, then backward
      const i = Math.min(5, Math.floor(u)), f = ease(u - i), a = key[i], b = key[i + 1];
      const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
      const carry = u >= 1 && u <= 4;
      arm(x, y, carry, u < 1 ? L : R, Y);
    }
    if (still) { draw(4); return; }
    const t0 = performance.now();
    (function loop(now) { draw(Math.max(0, now - t0) / 1000); requestAnimationFrame(loop); })(t0);
  }

  /* ---------- KnowNo toy: conformal threshold ---------- */
  function knowno() {
    const root = document.getElementById('knowno-viz');
    if (!root) return;
    // toy calibration set: confidence given to the correct option, sorted (40 values)
    const cal = [];
    for (let i = 0; i < 40; i++) { const u = (i + 0.5) / 40; cal.push(0.04 + 0.92 * Math.pow(u, 0.62)); }
    const cases = {
      a: { q: '"콜라를 가져와" (콜라 1개)', o: [['콜라 캔', 0.90], ['물병', 0.05], ['사과', 0.03], ['컵', 0.02]] },
      b: { q: '"그릇을 전자레인지에 넣어" (그릇 2개)', o: [['플라스틱 그릇', 0.55], ['금속 그릇', 0.36], ['접시', 0.06], ['컵', 0.03]] },
      c: { q: '"음료 하나 줘" (음료 3개)', o: [['콜라 캔', 0.38], ['오렌지 주스', 0.31], ['물병', 0.24], ['사과', 0.07]] }
    };
    let who = 'b', goal = 80;
    const b1 = h('div', { class: 'viz-controls' }, root);
    buttons(b1, [['a', '분명한 부탁'], ['b', '그릇이 두 개'], ['c', '음료가 세 개']], who, v => { who = v; draw(); });
    const b2 = h('div', { class: 'viz-controls' }, root);
    slider(b2, '목표 성공률', { min: 50, max: 95, step: 5, value: goal, fmt: v => v + '%' }, v => { goal = v; draw(); });
    const box = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 270' }, box), g = s('g', {}, svg);
    const note = h('div', { class: 'viz-note' }, root);
    function thr() { // keep at least goal% of calibration answers above the line
      const n = cal.length, k = Math.floor((1 - goal / 100) * (n + 1) + 1e-9);
      return k < 1 ? 0 : cal[k - 1];
    }
    function draw() {
      g.innerHTML = '';
      const c = cases[who], t = thr(), x0 = 180, W = 660;
      s('text', { x: 30, y: 24, 'font-size': 15, 'font-weight': 600, fill: C.ink }, g, c.q);
      let picked = [];
      c.o.forEach(([n, p], i) => {
        const y = 48 + i * 42, on = p >= t;
        if (on) picked.push(n);
        s('text', { x: x0 - 14, y: y + 20, 'font-size': 13.5, 'text-anchor': 'end', fill: on ? C.ink : '#999' }, g, n);
        s('rect', { x: x0, y, width: W, height: 28, rx: 3, fill: '#f6f6f6' }, g);
        s('rect', { x: x0, y, width: W * p, height: 28, rx: 3, fill: on ? C.a : C.e, 'fill-opacity': on ? 0.85 : 0.4 }, g);
        s('text', { x: x0 + W * p + 8, y: y + 19, 'font-size': 12.5, fill: '#555' }, g, p.toFixed(2));
      });
      const tx = x0 + W * t;
      s('line', { x1: tx, x2: tx, y1: 40, y2: 218, stroke: C.k, 'stroke-width': 2, 'stroke-dasharray': '6 4' }, g);
      s('text', { x: Math.max(tx, x0 + 40), y: 240, 'font-size': 13, 'text-anchor': 'middle', fill: C.k }, g, '기준 ' + t.toFixed(2));
      if (picked.length === 1) note.innerHTML = `<b>실행한다.</b> 기준을 넘은 후보가 ${picked[0]} 하나뿐이다.`;
      else if (!picked.length) note.innerHTML = '<b>묻는다.</b> 기준을 넘은 후보가 없다. 목표가 느슨하면 기준이 높아져 이런 경우도 생긴다.';
      else note.innerHTML = `<b>사람에게 묻는다.</b> ${picked.join(', ')} 중 무엇인가? 후보 ${picked.length}개가 기준을 넘었다.`;
    }
    draw();
  }

  hero(); knowno();
  /* ---------- toy: when to call the large model again ---------- */
  function calls() {
    const root = document.getElementById('call-viz');
    if (!root) return;
    const N = 24, CALL = 10, MOVE = 2, SLIP = [4, 13, 19]; // motions whose first try slips
    let mode = 'one', B = 6;
    const b1 = h('div', { class: 'viz-controls' }, root);
    buttons(b1, [['one', '한 동작마다 부르기'], ['blind', '묶어서 실행'], ['code', '묶고 코드로 확인']], mode, v => { mode = v; draw(); });
    const b2 = h('div', { class: 'viz-controls' }, root);
    slider(b2, '한 번에 묶는 동작 수', { min: 2, max: 12, step: 1, value: B, fmt: v => v + '개' }, v => { B = v; draw(); });
    const box = h('div', { class: 'viz-scroll' }, root);
    const svg = s('svg', { viewBox: '0 0 900 150' }, box), g = s('g', {}, svg);
    const kpi = h('div', { class: 'kpi' }, root);
    function run() {
      const ev = [], slipped = new Set(), size = mode === 'one' ? 1 : B;
      let i = 0, calls = 0, waste = 0;
      while (i < N) {
        ev.push(['think', CALL]); calls++;
        let bad = false;
        for (let k = 0; k < size && i + (bad ? k : 0) < N; k++) {
          if (bad) { ev.push(['waste', MOVE]); waste++; continue; }
          if (i >= N) break;
          if (SLIP.includes(i) && !slipped.has(i)) {
            slipped.add(i); ev.push(['slip', MOVE]);
            if (mode === 'code') { k--; continue; } // the program retries by itself
            bad = true; continue;
          }
          ev.push(['move', MOVE]); i++;
        }
      }
      return { ev, calls, waste, time: ev.reduce((a, e) => a + e[1], 0) };
    }
    function draw() {
      b2.style.opacity = mode === 'one' ? 0.35 : 1;
      g.innerHTML = '';
      const r = run(), x0 = 30, sc = 840 / 330;
      let lx = x0;
      [['큰 모델이 생각', C.a, 0.8], ['동작', C.q, 0.85], ['미끄러짐', C.k, 1], ['헛된 동작', C.e, 0.45]].forEach(([n, c, o]) => {
        s('rect', { x: lx, y: 8, width: 12, height: 12, rx: 2, fill: c, 'fill-opacity': o }, g);
        s('text', { x: lx + 18, y: 18.5, 'font-size': 13, fill: '#444' }, g, n);
        lx += 50 + n.length * 13;
      });
      let t = 0;
      const col = { think: [C.a, 0.8], move: [C.q, 0.85], slip: [C.k, 1], waste: [C.e, 0.45] };
      r.ev.forEach(([k, d]) => {
        s('rect', { x: x0 + t * sc, y: 48, width: d * sc - 0.8, height: 48, fill: col[k][0], 'fill-opacity': col[k][1] }, g);
        t += d;
      });
      s('line', { x1: x0, x2: x0 + 330 * sc, y1: 104, y2: 104, stroke: C.e }, g);
      for (let m = 0; m <= 5; m++) {
        s('line', { x1: x0 + m * 60 * sc, x2: x0 + m * 60 * sc, y1: 104, y2: 110, stroke: C.e }, g);
        s('text', { x: x0 + m * 60 * sc, y: 128, 'font-size': 12, 'text-anchor': m ? 'middle' : 'start', fill: '#666' }, g, m + '분');
      }
      const f = Math.floor(r.time / 60), sec = r.time % 60;
      kpi.innerHTML = `<div><div class="lab">큰 모델 호출</div><div class="val a">${r.calls}번</div></div>` +
        `<div><div class="lab">걸린 시간</div><div class="val q">${f}분 ${sec}초</div></div>` +
        `<div><div class="lab">헛된 동작</div><div class="val k">${r.waste}개</div></div>`;
    }
    draw();
  }
  calls();
})();
