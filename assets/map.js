// 논문 지도. 점 하나가 논문 한 편이고, 내용이 비슷할수록 가까이 있다. 바탕은 항상 어둡다.
(function () {
    const COLOR = ['#e76624', '#338ced', '#00a888', '#f5c84b'];   // transformer circuits, llm, ml, robotics
    const cache = {};
    const get = u => cache[u] || (cache[u] = fetch(u).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }));

    class PaperMap {
        // d = {tabs, secs: [[id, 이름, 탭 번호, 주소, 한 줄]], id: [], x: [], y: [], s: [[분야 번호…]]}
        constructor(cv, d, { interactive, embed, onPick, onHover } = {}) {
            Object.assign(this, { cv, d, n: d.id.length, k: 1, cx: .5, cy: .5, on: null, sel: -1, ctx: cv.getContext('2d') });
            this.c = d.s.map(s => COLOR[d.secs[s[0]][2]]);
            new ResizeObserver(() => this.draw()).observe(cv);
            if (!interactive) return;
            const pt = new Map();
            let moved = 0, pinch = 0;
            cv.addEventListener('wheel', e => {
                if (embed && !e.ctrlKey && !e.metaKey) return;   // 본문 속 지도는 쪽 스크롤을 막지 않는다
                e.preventDefault();
                this.zoom(Math.exp(-e.deltaY * .0015), e.offsetX, e.offsetY);
            }, { passive: false });
            cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.offsetX, e.offsetY]); moved = pinch = 0; });
            cv.addEventListener('pointermove', e => {
                const p = pt.get(e.pointerId);
                if (!p) {
                    const i = this.near(e.offsetX, e.offsetY);
                    cv.style.cursor = i < 0 ? 'grab' : 'pointer';
                    if (onHover) onHover(e, i);
                    return;
                }
                const dx = e.offsetX - p[0], dy = e.offsetY - p[1];
                pt.set(e.pointerId, [e.offsetX, e.offsetY]);
                moved += Math.abs(dx) + Math.abs(dy);
                if (pt.size === 2) {
                    const [a, b] = [...pt.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]);
                    if (pinch) this.zoom(q / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
                    pinch = q;
                } else {
                    const s = this.s();
                    this.cx -= dx / s / (this.ax || 1); this.cy -= dy / s; this.draw();
                }
            });
            for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => {
                if (n === 'pointerup' && moved < 6 && pt.size === 1) {
                    const i = this.near(e.offsetX, e.offsetY, 14);
                    if (i >= 0 && onPick) onPick(i);
                }
                pt.delete(e.pointerId); pinch = 0;
            });
            cv.addEventListener('pointerleave', e => onHover && onHover(e, -1));
        }
        s() { return Math.min(this.cv.clientWidth / (this.ax || 1), this.cv.clientHeight) * .96 * this.k; }   // ax: 넓은 창에서 가로로 늘리는 비율
        xy(i) { return this.at(this.d.x[i], this.d.y[i]); }
        at(x, y) {
            const s = this.s();
            return [(x / 4095 - this.cx) * s * (this.ax || 1) + this.cv.clientWidth * (this.ox || .5), (y / 4095 - this.cy) * s + this.cv.clientHeight / 2];
        }
        zoom(f, px, py) {
            const s = this.s(), A = this.ax || 1, W = this.cv.clientWidth * (this.ox || .5), H = this.cv.clientHeight / 2;
            if (px == null) { px = W; py = H; }
            const ux = this.cx + (px - W) / s / A, uy = this.cy + (py - H) / s;
            this.k = Math.max(.8, Math.min(40, this.k * f));
            const t = this.s();
            this.cx = ux - (px - W) / t / A; this.cy = uy - (py - H) / t;
            this.draw();
        }
        near(x, y, r = 10) {
            let b = -1, bd = r * r;
            for (let i = 0; i < this.n; i++) {
                if (this.on && !this.on[i]) continue;
                const [a, c] = this.xy(i), q = (a - x) ** 2 + (c - y) ** 2;
                if (q < bd) { bd = q; b = i; }
            }
            return b;
        }
        light(sec) {     // 한 분야만 켠다. null이면 모두 켠다
            this.on = sec == null ? null : this.d.s.map(s => s.includes(sec));
            this.tint = sec == null ? null : COLOR[this.d.secs[sec][2]];
            this.draw();
        }
        draw() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.paint(); }); }
        paint() {
            const { cv, ctx } = this, D = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
            if (!W) return;
            if (cv.width !== (W * D | 0) || cv.height !== (H * D | 0)) { cv.width = W * D | 0; cv.height = H * D | 0; }
            ctx.setTransform(D, 0, 0, D, 0, 0);
            ctx.clearRect(0, 0, W, H);
            const r = Math.min(5, 1.5 * Math.sqrt(this.k) * Math.max(.8, Math.min(W, H) / 600));
            const pass = (test, col, a, q) => {
                const g = new Map();
                ctx.globalAlpha = a;
                for (let i = 0; i < this.n; i++) {
                    if (!test(i)) continue;
                    const [x, y] = this.xy(i);
                    if (x < -5 || y < -5 || x > W + 5 || y > H + 5) continue;
                    const c = col || this.c[i];
                    if (!g.has(c)) g.set(c, new Path2D());
                    const p = g.get(c);
                    p.moveTo(x + q, y); p.arc(x, y, q, 0, 6.3);
                }
                for (const [c, p] of g) { ctx.fillStyle = c; ctx.fill(p); }
            };
            if (this.on) {
                pass(i => !this.on[i], '#5b6478', .35, r * .8);
                pass(i => this.on[i], this.tint, .95, r * 1.25);
            } else pass(() => true, null, .75, r);
            ctx.globalAlpha = 1;
            if (this.sel >= 0) {
                const [x, y] = this.xy(this.sel);
                ctx.beginPath(); ctx.arc(x, y, r + 6, 0, 6.3); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
            }
            if (!this.labels) return;
            ctx.font = '600 13px -apple-system,"Apple SD Gothic Neo",sans-serif';
            ctx.textAlign = 'center'; ctx.lineJoin = 'round';
            const used = [];
            for (const l of this.labels) {
                const [x, y] = this.at(l.x, l.y), w = ctx.measureText(l.t).width / 2 + 6;
                if (x < w || x > W - w || y < 14 || y > H - 44) continue;
                if (used.some(u => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < 20)) continue;
                used.push([x, y, w]);
                ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(11,14,21,.85)'; ctx.strokeText(l.t, x, y);
                ctx.fillStyle = '#fff'; ctx.fillText(l.t, x, y);
            }
        }
    }

    // 분야 이름표는 그 분야 점들의 가운데에 놓는다
    function labels(d) {
        const med = a => a.sort((p, q) => p - q)[a.length >> 1];
        return d.secs.map((s, k) => {
            const on = d.id.map((_, i) => i).filter(i => d.s[i][0] === k);
            return { t: s[1], x: med(on.map(i => d.x[i])), y: med(on.map(i => d.y[i])), n: on.length };
        }).sort((a, b) => b.n - a.n);
    }
    function legend(d) {
        const u = document.createElement('ul');
        u.className = 'legend';
        d.tabs.forEach((t, i) => {
            const li = document.createElement('li'), dot = document.createElement('i');
            dot.style.background = COLOR[i];
            li.append(dot, t); u.append(li);
        });
        return u;
    }
    let box;
    function tip(e, title, line) {      // 제목은 텍스트로만 넣는다
        if (!box) { box = document.createElement('div'); box.id = 'tip'; box.setAttribute('role', 'status'); document.body.append(box); }
        if (!title) { box.style.display = 'none'; return; }
        const b = document.createElement('b'), l = document.createElement('div');
        b.textContent = title; l.textContent = line;
        box.replaceChildren(b, l);
        box.style.display = 'block';
        box.style.left = Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, e.clientX + 14)) + 'px';
        box.style.top = (e.clientY + 18 + box.offsetHeight > innerHeight ? e.clientY - box.offsetHeight - 12 : e.clientY + 18) + 'px';
    }
    addEventListener('scroll', () => tip(), { passive: true });
    window.StudyMap = { PaperMap, labels, legend, tip, get, COLOR };

    // 분야 페이지의 작은 지도
    document.querySelectorAll('[data-map]').forEach(async w => {
        const up = w.dataset.up, cv = w.querySelector('canvas');
        try {
            const d = await get(up + 'data/map.json');
            let P = null;
            const m = new PaperMap(cv, d, {
                interactive: true, embed: true,
                onPick: i => { location.href = up + 'paper/' + d.id[i] + '/index.html'; },
                onHover: (e, i) => {
                    if (!P) get(up + 'data/map-papers.json').then(p => { P = p; });
                    if (i < 0 || !P || e.pointerType === 'touch') tip(); else tip(e, P[i][0], P[i][1]);
                },
            });
            const fit = () => { m.ax = Math.max(1, Math.min(1.7, cv.clientWidth / cv.clientHeight)); };
            fit(); addEventListener('resize', fit);
            m.light(d.secs.findIndex(s => s[0] === w.dataset.map));
            w.querySelector('.zi').onclick = () => m.zoom(1.6);
            w.querySelector('.zo').onclick = () => m.zoom(1 / 1.6);
        } catch (e) { w.hidden = true; }
    });
})();
