/* Shared article behaviour: figure numbering, citations, footnotes, sticky TOC, KaTeX. */
(function () {
  // ---------- figure numbering ----------
  const figs = [...document.querySelectorAll('d-article figure')];
  figs.forEach((fig, i) => {
    const n = i + 1;
    fig.dataset.num = n;
    const slot = fig.querySelector('.fignum');
    if (slot) slot.innerHTML = '<b>Figure ' + n + ':</b> ';
  });
  document.querySelectorAll('a.figref').forEach(a => {
    const t = document.querySelector(a.getAttribute('href'));
    if (t && t.dataset.num) a.textContent = 'Figure ' + t.dataset.num;
  });

  // ---------- hover box ----------
  const box = document.createElement('div');
  box.className = 'hover-box';
  document.body.appendChild(box);
  let hideTimer = null;
  function show(el, html) {
    clearTimeout(hideTimer);
    box.innerHTML = html;
    box.style.display = 'block';
    const r = el.getBoundingClientRect();
    const w = box.offsetWidth;
    let left = r.left + window.scrollX + r.width / 2 - w / 2;
    left = Math.max(10, Math.min(left, document.documentElement.clientWidth - w - 10));
    box.style.left = left + 'px';
    box.style.top = (r.bottom + window.scrollY + 8) + 'px';
  }
  function hide() { hideTimer = setTimeout(() => (box.style.display = 'none'), 150); }
  box.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  box.addEventListener('mouseleave', hide);

  // ---------- citations ----------
  const REFS = window.REFS || {};
  const order = [];
  document.querySelectorAll('.cite').forEach(el => {
    const keys = el.dataset.cite.split(',').map(s => s.trim());
    const nums = keys.map(k => {
      if (!REFS[k]) console.warn('missing ref', k);
      let idx = order.indexOf(k);
      if (idx < 0) { order.push(k); idx = order.length - 1; }
      return idx + 1;
    });
    el.innerHTML = '<span class="citation">[' + nums.join(', ') + ']</span>';
    const html = keys.map(k => {
      const r = REFS[k] || { title: k };
      return '<div class="ref-item"><b>' + r.title + '</b>' + (r.url ? ' <a href="' + r.url + '" target="_blank" rel="noopener">[link]</a>' : '') +
             '<br>' + (r.authors || '') + '<br><i>' + (r.venue || '') + '</i></div>';
    }).join('');
    el.addEventListener('mouseenter', () => show(el, html));
    el.addEventListener('mouseleave', hide);
  });
  const refList = document.getElementById('reference-list');
  if (refList) {
    refList.innerHTML = order.map(k => {
      const r = REFS[k] || { title: k };
      return '<li id="ref-' + k + '"><b>' + r.title + '</b> ' + (r.url ? '<a href="' + r.url + '" target="_blank" rel="noopener">[link]</a>' : '') +
             '<br>' + (r.authors || '') + '. ' + (r.venue || '') + '.</li>';
    }).join('');
  }

  // ---------- footnotes ----------
  const fnList = document.getElementById('footnote-list');
  document.querySelectorAll('span.fn').forEach((el, i) => {
    const n = i + 1;
    const content = el.innerHTML;
    const sup = document.createElement('sup');
    sup.className = 'fn-ref';
    sup.id = 'fn-ref-' + n;
    sup.textContent = n;
    el.replaceWith(sup);
    sup.addEventListener('mouseenter', () => show(sup, content));
    sup.addEventListener('mouseleave', hide);
    if (fnList) {
      const li = document.createElement('li');
      li.id = 'fn-' + n;
      li.innerHTML = content + ' <a class="backlink" href="#fn-ref-' + n + '">[↩]</a>';
      fnList.appendChild(li);
    }
  });
  if (fnList && !fnList.children.length) { fnList.previousElementSibling.remove(); fnList.remove(); }

  // ---------- sticky TOC ----------
  const tocNav = document.querySelector('d-contents nav');
  if (tocNav) {
    const entries = [];
    tocNav.querySelectorAll('div').forEach(div => {
      const link = div.querySelector('a[href^="#"]');
      if (!link) return;
      const target = document.getElementById(link.getAttribute('href').slice(1));
      if (!target) return;
      entries.push({ label: div.textContent.trim(), node: target, indented: div.classList.contains('sub') });
    });
    if (entries.length) {
      const tocDiv = document.createElement('div');
      tocDiv.className = 'sticky-toc';
      const select = document.createElement('select');
      entries.forEach((d, i) => {
        const opt = document.createElement('option');
        opt.textContent = (d.indented ? '  · ' : '') + d.label;
        opt.value = i;
        select.appendChild(opt);
      });
      select.addEventListener('change', function () {
        entries[this.selectedIndex].node.scrollIntoView({ behavior: 'auto' });
        window.scrollBy(0, -30);
      });
      tocDiv.appendChild(select);
      document.body.appendChild(tocDiv);
      let ticking = false;
      window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          const show = entries[0].node.getBoundingClientRect().top < -50;
          tocDiv.classList.toggle('active', show);
          if (show) {
            let cur = 0;
            for (let i = entries.length - 1; i >= 0; i--) {
              if (entries[i].node.getBoundingClientRect().top <= 100) { cur = i; break; }
            }
            select.selectedIndex = cur;
          }
          ticking = false;
        });
      });
    }
  }

  // ---------- KaTeX ----------
  function renderMath() {
    if (window.renderMathInElement) {
      renderMathInElement(document.body, {
        delimiters: [
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false }
        ],
        ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'svg'],
        throwOnError: false
      });
    }
  }
  if (document.readyState === 'complete') renderMath();
  else window.addEventListener('load', renderMath);
})();
