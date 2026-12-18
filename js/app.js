/* JEE Main 2027 plan — app logic. Plain JavaScript, no build step. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  /* ---------- saved state (this browser only) ---------- */
  const KEY = 'jee27';
  let store = {};
  try { store = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { store = {}; }
  const get = (k, d) => (k in store ? store[k] : d);
  function set(k, v) {
    if (v === undefined || v === null || v === '') delete store[k]; else store[k] = v;
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode: keep in memory */ }
  }

  /* ---------- dates ---------- */
  const START = '2026-12-18', P2 = '2027-01-01', P3 = '2027-01-16';
  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const toISO = (dt) => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
  const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return toISO(d); };
  const diff = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
  const todayISO = () => toISO(new Date());
  const fmtLong = (s) => parseISO(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtShort = (s) => parseISO(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const docLabel = (s) => { const d = parseISO(s); return d.toLocaleDateString('en-US', { weekday: 'short' }) + ' ' + d.toLocaleDateString('en-US', { month: 'short' }) + ' ' + d.getDate(); };
  const examDate = () => get('set:exam', '2027-01-20');
  const shift = () => get('set:shift', '');

  const PLAN = JEE.plan;
  const META = {};
  JEE.nav.forEach((p) => { META[p.slug] = p; });
  META.today = { slug: 'today', title: 'Today', group: '' };

  /* ---------- navigation ---------- */
  const NAV = [
    { items: ['today'] },
    { title: 'Plan', items: ['start', 'routine', 'phase1', 'phase2', 'phase3', 'modules', 'plan'] },
    { title: 'Study', items: ['concepts',
      { sub: 'Physics concepts', subj: 'phys', items: ['phys-mechanics', 'phys-rotation', 'phys-waves', 'phys-circuits', 'phys-optics'] },
      { sub: 'Maths concepts', subj: 'maths', items: ['maths-functions', 'maths-calculus', 'maths-algebra', 'maths-vectors', 'maths-coord'] },
      { sub: 'Chemistry concepts', subj: 'chem', items: ['chem-physical', 'chem-thermo', 'chem-inorganic', 'chem-organic1', 'chem-organic2'] },
      { sub: 'Formulas', subj: '', items: ['formulas-physics', 'formulas-maths', 'formulas-chemistry'] }] },
    { title: 'Practice', items: ['qbank', 'setb', 'chapters'] },
    { title: 'Track', items: ['tracker', 'memory'] },
  ];
  const ORDER = [];
  const subjOf = (slug) => (slug.startsWith('phys') || slug === 'formulas-physics' ? 'phys' : slug.startsWith('maths') || slug === 'formulas-maths' ? 'maths' : slug.startsWith('chem') || slug === 'formulas-chemistry' ? 'chem' : '');
  const SHORT = { phase1: 'Phase 1 · Dec 18–31', phase2: 'Phase 2 · Jan 1–15', phase3: 'Phase 3 · Jan 16 → exam', modules: 'One-page revision', plan: 'When the plan breaks', concepts: 'Study by day', 'formulas-physics': 'Physics', 'formulas-maths': 'Maths', 'formulas-chemistry': 'Chemistry' };
  const navTitle = (slug) => SHORT[slug] || (META[slug] ? META[slug].title : slug);

  function link(slug, cls = '') {
    ORDER.push(slug);
    const subj = subjOf(slug);
    const dot = slug === 'today' ? '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>' : `<span class="dot ${subj}"></span>`;
    return `<a class="nav-link ${cls} ${slug === 'today' ? 'today' : ''}" href="#/${slug}" data-slug="${slug}">${dot}<span>${esc(navTitle(slug))}</span></a>`;
  }
  function buildNav() {
    let h = '';
    NAV.forEach((g) => {
      h += '<div class="nav-group">' + (g.title ? `<div class="nav-title">${g.title}</div>` : '');
      g.items.forEach((it) => {
        if (typeof it === 'string') h += link(it);
        else {
          const open = get('nav:' + it.sub, false) ? ' open' : '';
          h += `<details class="nav-sub" data-sub="${esc(it.sub)}"${open}><summary>${esc(it.sub)}</summary>` + it.items.map((s) => link(s)).join('') + '</details>';
        }
      });
      h += '</div>';
    });
    $('#nav').innerHTML = h;
    $$('.nav-sub').forEach((d) => d.addEventListener('toggle', () => set('nav:' + d.dataset.sub, d.open || null)));
  }

  /* ---------- page loading ---------- */
  const loading = {};
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function loadPage(slug) {
    if (JEE.pages[slug]) return Promise.resolve(JEE.pages[slug]);
    loading[slug] = loading[slug] || loadScript('data/pages/' + slug + '.js');
    return loading[slug].then(() => JEE.pages[slug]);
  }

  /* ---------- router ---------- */
  let current = null;
  let viewDay = null; // date shown on the Today page
  function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    const slug = parts[0] || 'today';
    const anchor = parts[1] ? decodeURIComponent(parts[1]) : null;
    render(META[slug] ? slug : 'today', anchor);
  }

  function render(slug, anchor) {
    document.body.classList.remove('nav-open');
    $$('.nav-link').forEach((a) => a.classList.toggle('active', a.dataset.slug === slug));
    const active = $(`.nav-link[data-slug="${slug}"]`);
    if (active) { const det = active.closest('details'); if (det) det.open = true; }
    const meta = META[slug];
    $('#crumbs').innerHTML = (meta.group ? esc(meta.group.replace('Concepts:', 'Concepts · ')) + ' &nbsp;›&nbsp; ' : '') + `<strong>${esc(navTitle(slug))}</strong>`;
    document.title = (slug === 'today' ? 'Today' : meta.title) + ' · JEE Main 2027';
    const view = $('#view');
    $('#toc').innerHTML = '';
    if (slug === 'today') {
      view.classList.add('wide'); view.dataset.page = 'today';
      renderToday();
      if (current !== 'today') window.scrollTo(0, 0);
      current = 'today';
      return;
    }
    const WIDE = ['routine', 'tracker', 'concepts', 'phase1', 'phase3', 'chapters', 'setb'];
    view.classList.toggle('wide', WIDE.includes(slug));
    view.dataset.page = slug;
    if (current !== slug) view.innerHTML = '<div class="loading">Loading…</div>';
    loadPage(slug).then((p) => {
      if (current !== slug || !$('.prose', view)) {
        const eyebrow = meta.group ? meta.group.replace('Concepts:', 'Concepts · ') : '';
        view.innerHTML = `<header class="page-head">${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ''}<h1>${esc(p.title)}</h1>` +
          (p.subtitle ? `<p class="sub">${esc(p.subtitle)}</p>` : '') + '<details class="mobile-toc"><summary></summary><nav></nav></details></header>' +
          `<article class="prose">${p.html}</article>` + nextPrev(slug);
        enhance($('.prose', view), slug);
        buildToc(view);
        current = slug;
        if (slug !== 'today') set('set:last', slug);
      }
      if (anchor) scrollToId(anchor, false); else window.scrollTo(0, 0);
    }).catch(() => { view.innerHTML = '<div class="loading">This page could not load. Check that the data folder sits next to index.html.</div>'; });
  }

  function nextPrev(slug) {
    const i = ORDER.indexOf(slug);
    const prev = ORDER[i - 1], next = ORDER[i + 1];
    return '<nav class="next-prev">' +
      (prev ? `<a href="#/${prev}"><small>Previous</small>${esc(navTitle(prev))}</a>` : '<span></span>') +
      (next ? `<a class="next" href="#/${next}"><small>Next</small>${esc(navTitle(next))}</a>` : '<span></span>') + '</nav>';
  }

  function scrollToId(id, smooth = true) {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.closest('.blk[hidden]') && setFocus) setFocus('all', false);
    el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  }

  /* ---------- make page content interactive ---------- */
  function enhance(root, slug) {
    $$('table', root).forEach((t) => {
      if (t.parentElement.classList.contains('table-wrap')) return;
      const w = document.createElement('div'); w.className = 'table-wrap';
      t.parentNode.insertBefore(w, t); w.appendChild(t);
    });
    // Ticks
    $$('input[type=checkbox][data-store]', root).forEach((el) => {
      el.checked = !!get(el.dataset.store, el.dataset.default === '1');
      el.addEventListener('change', () => set(el.dataset.store, el.checked));
    });
    // Status menus (shared keys with the Today page)
    $$('select[data-store]', root).forEach((el) => {
      el.value = get(el.dataset.store, el.dataset.default);
      const paint = () => { el.className = 'status v-' + slugify(el.value); };
      paint();
      el.addEventListener('change', () => { set(el.dataset.store, el.value === el.dataset.default ? null : el.value); paint(); });
    });
    // Editable cells
    $$('td[contenteditable][data-store]', root).forEach((el) => {
      el.textContent = get(el.dataset.store, '');
      let t;
      el.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => set(el.dataset.store, el.textContent.trim()), 250); });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
      el.addEventListener('blur', () => set(el.dataset.store, el.textContent.trim()));
    });
    // "Jump to" links inside a page
    $$('a.jump', root).forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const id = a.dataset.jump;
      if (id) { history.replaceState(null, '', `#/${slug}/${id}`); scrollToId(id); }
    }));
    // Today's row in date tables
    const label = docLabel(todayISO());
    $$('tbody tr', root).forEach((tr) => {
      const c = tr.cells[0];
      if (c && (c.textContent.trim() === label || c.textContent.trim().startsWith(label + ' '))) tr.classList.add('is-today');
    });
    setFocus = null;
    if (CONCEPT_PAGES.test(slug) || /^formulas-/.test(slug)) cardTables(root);
    if (CONCEPT_PAGES.test(slug)) study(root, slug);
  }

  /* ---------- concept books: blocks, chapter maps, focus switch ---------- */
  const CONCEPT_PAGES = /^(phys|maths|chem)-/;
  // Each h3 block belongs to one of four groups; the focus switch shows one group at a time.
  const KINDS = {
    intro: ['learn', 'Overview'], core: ['learn', 'Core ideas'], gaps: ['learn', 'Gaps filled'], extra: ['learn', 'Beyond the syllabus text'],
    method: ['solve', 'How to solve'], types: ['solve', 'Question types'], tricks: ['solve', 'Shortcuts'],
    traps: ['avoid', 'Traps'], misses: ['avoid', 'What people miss'], exceptions: ['avoid', 'Exceptions'],
    examples: ['practice', 'Solved examples'], check: ['practice', 'Quick check'],
  };
  const FOCUS = [['all', 'Everything', ''], ['learn', 'Learn', 'core ideas, filled gaps and beyond-syllabus facts'],
    ['solve', 'Solve', 'how to solve, every question type and the shortcuts'],
    ['avoid', 'Mistakes', 'traps, what people miss and the exceptions'],
    ['practice', 'Practice', 'solved hard variations and quick checks']];
  const GROUP_TAG = { learn: 'Learn', solve: 'Solve', avoid: 'Mistakes', practice: 'Practice' };
  function kindOf(h3) {
    const m = h3.className.match(/\bk-(\w+)/);
    if (m && KINDS[m[1]]) return m[1];
    const t = h3.textContent.trim().toLowerCase();
    if (t.startsWith('how to solve')) return 'method';
    if (t.startsWith('nuances')) return 'traps';
    if (t.startsWith('outside the syllabus')) return 'extra';
    if (t.startsWith('quick check')) return 'check';
    return 'core';
  }
  let setFocus = null;
  function study(root, slug) {
    // 1. Wrap every chapter (h2 to the next h2) and every block (h3 to the next h3) in its own element.
    let chap = null, blk = null;
    Array.from(root.childNodes).forEach((n) => {
      const tag = n.nodeType === 1 ? n.tagName : '';
      if (tag === 'H2') {
        chap = document.createElement('section'); chap.className = 'chap';
        root.insertBefore(chap, n); chap.appendChild(n);
        blk = document.createElement('div'); blk.className = 'blk'; blk.dataset.kind = 'intro'; chap.appendChild(blk);
        return;
      }
      if (!chap) return;
      if (tag === 'H3') { blk = document.createElement('div'); blk.className = 'blk'; blk.dataset.kind = kindOf(n); chap.appendChild(blk); }
      blk.appendChild(n);
    });
    // 2. Tag each block with its group, and give each chapter a map of its blocks.
    const order = ['core', 'gaps', 'method', 'types', 'tricks', 'traps', 'misses', 'exceptions', 'extra', 'examples', 'check'];
    $$('.chap', root).forEach((c) => {
      const seen = {};
      $$(':scope > .blk', c).forEach((b) => {
        const g = KINDS[b.dataset.kind][0];
        b.classList.add('g-' + g);
        if (!b.textContent.trim() && !b.querySelector('img')) b.classList.add('empty');
        const h = b.querySelector(':scope > h3');
        if (h) { h.dataset.tag = GROUP_TAG[g]; if (!seen[b.dataset.kind]) seen[b.dataset.kind] = h.id; }
      });
      const chips = order.filter((k) => seen[k]).map((k) =>
        `<a class="chip g-${KINDS[k][0]}" href="#" data-go="${seen[k]}">${KINDS[k][1]}</a>`).join('');
      if (chips) c.querySelector('h2').insertAdjacentHTML('afterend', `<nav class="chap-map chips" aria-label="In this chapter">${chips}</nav>`);
    });
    $$('.chap-map a', root).forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const id = a.dataset.go;
      history.replaceState(null, '', `#/${slug}/${id}`); scrollToId(id);
    }));
    // 3. The focus switch.
    const bar = document.createElement('div'); bar.className = 'focus-bar';
    bar.innerHTML = '<div class="seg" role="group" aria-label="Show">' +
      FOCUS.map(([v, l, d]) => `<button type="button" data-f="${v}" title="${esc(d)}">${l}</button>`).join('') + '</div><p class="focus-hint"></p>';
    root.insertBefore(bar, root.firstChild);
    setFocus = (f, keepPlace = true) => {
      // keep the chapter you are reading at the top after the switch
      const anchor = keepPlace ? $$('.chap', root).filter((c) => c.getBoundingClientRect().top < 140).pop() : null;
      root.dataset.focus = f;
      $$('.blk', root).forEach((b) => { b.hidden = f !== 'all' && !b.classList.contains('g-' + f); });
      $$('button', bar).forEach((b) => b.classList.toggle('on', b.dataset.f === f));
      const d = FOCUS.find((x) => x[0] === f);
      $('.focus-hint', bar).textContent = d && d[2] ? 'Showing ' + d[2] + '.' : '';
      set('set:focus', f === 'all' ? null : f);
      if (anchor) anchor.scrollIntoView({ block: 'start' });
      if (spy) spy();
    };
    $$('button', bar).forEach((b) => b.addEventListener('click', () => setFocus(b.dataset.f)));
    setFocus(get('set:focus', 'all'), false);
  }

  /* ---------- tables become cards on narrow screens ---------- */
  function cardTables(root) {
    $$('.table-wrap', root).forEach((w) => {
      const t = w.querySelector('table');
      const heads = $$('thead th', t).map((th) => th.textContent.trim());
      if (heads.length < 3) return;
      w.classList.add('cardable');
      $$('tbody tr', t).forEach((tr) => Array.from(tr.cells).forEach((td, i) => { if (heads[i]) td.dataset.label = heads[i]; }));
    });
  }

  /* ---------- on-this-page ---------- */
  let spy = null;
  function buildToc(view) {
    const h2 = $$('.prose h2', view);
    const book = !!$('.prose .chap', view);
    const heads = book ? $$('.prose h2, .prose .blk > h3', view) : h2.length >= 4 ? h2 : $$('.prose h2, .prose h3', view);
    const chapOf = (h) => { const c = h.closest('.chap'); return c ? c.querySelector('h2').id : ''; };
    const toc = $('#toc'), mob = $('.mobile-toc', view);
    if (heads.length < 2) { toc.innerHTML = ''; if (mob) mob.remove(); return; }
    const linkOf = (h) => {
      const b = h.closest('.blk');
      return `<a href="#/${current || ''}" data-id="${h.id}" data-chap="${chapOf(h)}" class="${h.tagName.toLowerCase()}${b ? ' g-' + KINDS[b.dataset.kind][0] : ''}">${esc(h.textContent)}</a>`;
    };
    const mobHeads = book ? h2 : heads;
    toc.innerHTML = view.classList.contains('wide') ? '' : '<h4>On this page</h4>' + heads.map(linkOf).join('');
    toc.classList.toggle('book', book);
    if (mob) { mob.querySelector('summary').textContent = `On this page · ${mobHeads.length} ${book ? 'chapters' : 'sections'}`; mob.querySelector('nav').innerHTML = mobHeads.map(linkOf).join(''); }
    $$('a[data-id]', toc).concat(mob ? $$('a[data-id]', mob) : []).forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault(); if (mob) mob.open = false;
      const slug = location.hash.replace(/^#\/?/, '').split('/')[0];
      history.replaceState(null, '', `#/${slug}/${a.dataset.id}`); scrollToId(a.dataset.id);
    }));
    if (spy) window.removeEventListener('scroll', spy);
    spy = () => {
      let cur = heads[0];
      for (const h of heads) { if (h.offsetParent === null) continue; if (h.getBoundingClientRect().top < 140) cur = h; else break; }
      const ch = chapOf(cur);
      $$('a', toc).forEach((a) => {
        a.classList.toggle('active', a.dataset.id === cur.id);
        if (book && a.classList.contains('h3')) {
          const el = document.getElementById(a.dataset.id);
          a.classList.toggle('near', a.dataset.chap === ch && !!el && el.offsetParent !== null);
        }
      });
    };
    window.addEventListener('scroll', spy, { passive: true });
    spy();
  }

  /* ---------- timetables ---------- */
  function norm(h, m, min) {
    const v = (h % 12) * 60 + m;
    if (min === null) return h === 12 ? 720 + m : v;
    for (const c of [v, v + 720, v + 1440, v + 2160]) if (c >= min) return c;
    return v + 2160;
  }
  function parseTT(rows, offset) {
    let prev = null; const out = [];
    rows.forEach((r) => {
      const m = r.time.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
      if (!m) return;
      const s = norm(+m[1], +m[2], prev); const e = norm(+m[3], +m[4], s + 1);
      prev = s;
      out.push(Object.assign({}, r, { s: s - offset, e: e - offset }));
    });
    return out;
  }
  const clock = (min) => { const m = ((min % 1440) + 1440) % 1440; const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const SHIFT_DAYS = ['2026-12-20', '2026-12-22', '2026-12-24', '2026-12-26', '2026-12-28', '2026-12-30'];
  const p1Offset = (d) => 15 * SHIFT_DAYS.filter((x) => x <= d).length;

  function timelineHTML(rows, isToday) {
    const now = new Date(); let n = now.getHours() * 60 + now.getMinutes();
    if (rows.length && n < rows[0].s) n += 1440;
    return '<ul class="timeline">' + rows.map((r) => {
      const cls = [];
      if (/your time/i.test(r.block)) cls.push('free');
      if (/^sleep/i.test(r.block)) cls.push('sleep');
      if (isToday && n >= r.s && n < r.e) cls.push('current');
      else if (isToday && n >= r.e) cls.push('past');
      return `<li class="${cls.join(' ')}"><span class="t">${clock(r.s)}</span><span class="b">${esc(r.block)}${cls.includes('current') ? ' <span class="pill now">Now</span>' : ''}<span class="w">${esc(r.what || '')}</span></span></li>`;
    }).join('') + '</ul>';
  }

  /* ---------- Today ---------- */
  const KEY_DATES = () => [
    ['2026-12-22', 'Mock 1, 3–6 PM, then the first checkpoint'],
    ['2026-12-29', 'Mock 2, 9 AM–12, then a checkpoint'],
    ['2026-12-30', 'City slip: shows your exam date (set it in Settings)'],
    ['2027-01-01', 'Phase 2 starts: Allen test every day, 9–12'],
    ['2027-01-03', 'Weekly checkpoint on the Allen tests'],
    ['2027-01-10', 'Weekly checkpoint on the Allen tests'],
    ['2027-01-13', 'Admit card: shows your shift (set it in Settings)'],
    ['2027-01-15', 'Last Allen test'],
    ['2027-01-16', 'Phase 3 starts: no new chapters'],
    [examDate(), 'Your JEE Main paper'],
  ].sort((a, b) => (a[0] < b[0] ? -1 : 1));

  function dayInfo(d) {
    const exam = examDate();
    if (d < START) return { kind: 'before' };
    if (d < P2) return { kind: 'p1', phase: 1, r: PLAN.routine[d], s: PLAN.study[d] || {} };
    if (d < P3 && d < exam) return { kind: 'p2', phase: 2, r: PLAN.routine[d], s: PLAN.study[d] || {} };
    if (d < exam) {
      const before = diff(d, exam);
      const row = PLAN.phase3.find((x) => x.before === before);
      return { kind: 'p3', phase: 3, before, row, paperDay: diff(P3, d) % 2 === 0 };
    }
    if (d === exam) return { kind: 'exam' };
    return { kind: 'after' };
  }

  const chipsFor = (list, extra = '') => '<div class="chips">' + (list || []).map((c) =>
    `<a class="chip ${c.subj === 'Physics' ? 'phys' : c.subj === 'Maths' ? 'maths' : c.subj === 'Chemistry' ? 'chem' : ''}" href="#/${c.slug}">${esc(c.label)} <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></a>`).join('') + extra + '</div>';
  const block = (cls, label, what, chips = '') => `<div class="block ${cls}"><span class="bar"></span><div><div class="label">${label}</div><div class="what">${what}</div>${chips}</div></div>`;
  const pyq = '<a class="chip" href="#/chapters/chapter-wise-pyqs">PYQs</a>';

  /* One whole chapter per block (data from _source/chapter_plan.py). */
  const CH = (id) => (PLAN.chapters || {})[id];
  const BLOCK_CLS = { Maths: 'maths', Physics: 'physics', Chemistry: 'chemistry' };
  const CHIP_CLS = { Maths: 'maths', Physics: 'phys', Chemistry: 'chem' };
  const extA = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
  const pyqA = (c) => c.pyq.length === 1 ? extA(c.pyq[0].url, 'PYQs on ExamSIDE')
    : 'PYQs on ExamSIDE: ' + c.pyq.map((p) => extA(p.url, p.label)).join(', ');
  const conceptA = (c) => c.concept.map((k) => `<a href="#/${k.slug}">${esc(k.label)}</a>`).join(' + ');
  const setA = (c) => c.qbank.length ? `<a href="#/qbank/${c.qbank[0].id}">Set A: ${c.qbank.reduce((n, q) => n + q.n, 0)} questions</a>` : '';
  const setAStep = (c) => c.qbank.length ? `<a href="#/qbank/${c.qbank[0].id}">${c.qbank.reduce((n, q) => n + q.n, 0)} questions in the Question bank</a>, cold, 3 minutes each` : '';
  const setB = (c) => c.setb ? `<a href="#/setb/${c.setb}">Set B drill</a>` : '';
  const chapLinks = (c) => [`<a href="#/${c.concept[0].slug}">Concepts</a>`, setA(c), pyqA(c), setB(c)].filter(Boolean).join(' · ');
  // How many PYQs, and from which years (worked out from the counts on each ExamSIDE page).
  const pyqStep = (c) => c.target ? `${pyqA(c)}: <strong>${c.target.n} questions</strong>, newest first: ${esc(c.target.text)}. Stop when the time is up.` : pyqA(c) + ', newest first: 2026, 2025, 2024';
  const pyqLine = (c, t) => t ? `<span class="target">PYQs: <strong>${t.n}</strong>, newest first: ${esc(t.text)}</span>` : '';
  // Steps of the chapter loop, in minutes after midnight on the base timetable.
  const LOOP = {
    am: [[585, 'Concepts', (c) => 'Read ' + conceptA(c) + ': the core ideas, question types, what people miss'], [620, 'Set A', setAStep],
      [640, 'PYQs', pyqStep], [720, 'Fix', () => 'Re-solve every wrong or guessed question and log it in the error notebook'],
      [750, 'Sheet', () => 'Finish the half-page formula sheet'], [765]],
    pm: [[810, 'Concepts', (c) => 'Read ' + conceptA(c) + ': the core ideas, question types, what people miss'], [850, 'Set A', setAStep],
      [870, 'PYQs', pyqStep], [960, 'Break', () => 'Away from the desk'],
      [990, 'Drill', (c) => c.setb ? setB(c) + ' (24 minutes, marked +4 / −1)' : c.target && c.target.drill ? `The next <strong>${c.target.drill} PYQs</strong> on the same list: ${esc(c.target.drillText)}` : '10 more PYQs, carrying on down the same list'],
      [1020, 'Fix', () => 'Re-solve every wrong or guessed question and log it in the error notebook'], [1060, 'Sheet', () => 'Finish the half-page formula sheet'], [1080]],
  };
  function chapterBlock(part, ids, off) {
    const cs = ids.map(CH).filter(Boolean);
    if (!cs.length) return '';
    const [a, b] = part === 'am' ? [585, 765] : [810, 1080];
    const when = `${clock(a - off)}–${clock(b - off)}`;
    const cls = BLOCK_CLS[cs[0].subj];
    const label = `${part === 'am' ? 'Morning' : 'Afternoon'} · ${cs[0].subj} · ${when}`;
    let what, body;
    if (cs.length === 1) {
      const c = cs[0];
      const steps = LOOP[part].slice(0, -1).map((st, i) => {
        const html = st[2](c); if (!html) return '';
        return `<li${st[1] === 'Break' ? ' class="brk"' : ''}><span class="st">${clock(st[0] - off)}</span><span><b>${st[1]}</b> ${html}</span></li>`;
      }).join('');
      what = esc(c.title);
      body = `<ol class="steps">${steps}</ol>`;
    } else {
      what = cs[0].book ? `${esc(cs[0].book)}, chapter by chapter` : cs.map((c) => esc(c.title)).join(' + ');
      let m = a;
      body = '<ol class="steps">' + cs.map((c) => {
        const s0 = m; m += c.mins || 45; if (part === 'pm' && s0 < 960 && m > 960) m += 30;
        return `<li><span class="st">${clock(s0 - off)}</span><span><b>${esc(c.title)}</b> <span class="mins">${c.mins} min</span><br>${chapLinks(c)}${pyqLine(c, c.target) ? '<br>' + pyqLine(c, c.target) : ''}</span></li>`;
      }).join('') + '</ol>' + (part === 'pm' ? `<p class="tl-note">Break ${clock(960 - off)}–${clock(990 - off)}. For each chapter: 10 minutes on “What people miss” and “Exceptions”, then its PYQs, newest first, up to its target.</p>` : '');
    }
    return `<div class="block ${cls}"><span class="bar"></span><div><div class="label">${label}</div><div class="what">${what}</div>${body}</div></div>`;
  }
  const extChips = (ids) => '<div class="chips">' + ids.map(CH).filter(Boolean).map((c) =>
    `<a class="chip ${CHIP_CLS[c.subj]}" href="${esc(c.pyq[0].url)}" target="_blank" rel="noopener">${esc(c.title)} <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></a>`).join('') + '</div>';
  const chapList = (ids) => '<ul class="chap-list">' + ids.map(CH).filter(Boolean).map((c) =>
    `<li><b>${esc(c.title)}</b> <span class="subj ${CHIP_CLS[c.subj]}">${c.subj}</span><br>${chapLinks(c)}${c.rerun ? '<br>' + pyqLine(c, c.rerun) : ''}</li>`).join('') + '</ul>';

  const eveList = (ids) => '<ul class="chap-list">' + ids.map(CH).filter(Boolean).map((c) =>
    `<li><b>${esc(c.title)}</b> <span class="subj ${CHIP_CLS[c.subj]}">${c.subj}</span><br><a href="#/${c.concept[0].slug}">Concept pass</a> · ${pyqA(c)}${c.target ? '<br>' + pyqLine(c, c.target) : ''}</li>`).join('') + '</ul>';
  function eveningWhat(r) {
    const parts = [...(r.am || []), ...(r.pm || [])].map(CH).filter((c) => c && c.target && c.target.eve)
      .map((c) => `${esc(c.title)}: ${esc(c.target.eveText)}`);
    return '5 more PYQs from each of today’s chapters, carrying on down the same lists' + (parts.length ? ` (${parts.join('; ')})` : '') +
      ', and 10 from these strong chapters, newest first: 20 questions in 40 minutes, then 20 minutes checking.';
  }
  function statusKey(info, d) {
    if ((info.kind === 'p1' || info.kind === 'p2') && info.r) return 'st:routine:' + info.r.key;
    return 'st:day:' + d;
  }

  function renderToday() {
    const real = todayISO();
    let d = viewDay || (real < START ? START : real);
    const exam = examDate();
    const info = dayInfo(d);
    const isToday = d === real;
    const daysLeft = diff(real < START ? real : real, exam);
    const total = diff(START, exam);
    // progress: count days marked done
    let done = 0;
    for (let i = 0; i < total; i++) {
      const di = addDays(START, i); const inf = dayInfo(di);
      if (get(statusKey(inf, di), 'To do') === 'Done') done++;
    }
    const elapsed = Math.min(Math.max(diff(START, real), 0), total);

    let h1 = '', sub = '';
    if (info.kind === 'before') { h1 = 'Your plan starts on 18 December'; }
    else if (info.kind === 'p1') {
      const n = diff(START, d) + 1;
      h1 = info.r && info.r.mock ? (d === '2026-12-22' ? 'Mock 1 day' : 'Mock 2 day') : `Phase 1 · Day ${n} of 14`;
      sub = 'One whole chapter in the morning, one in the afternoon, then the evening PYQ test.';
    } else if (info.kind === 'p2') {
      h1 = `Phase 2 · Day ${diff(P2, d) + 1} of 15`; sub = 'Allen test at 9, analysis at 2, fix the chapter that cost the most marks.';
    } else if (info.kind === 'p3') {
      h1 = info.before === 1 ? 'The day before your exam' : info.before <= 4 ? `${info.before} days before your exam` : (info.paperDay ? 'Phase 3 · Paper day' : 'Phase 3 · Repair day');
      sub = 'No new chapters. Sharpen what you have and keep your sleep steady.';
    } else if (info.kind === 'exam') { h1 = 'Exam day'; sub = 'Read the exam-day checklist once, then trust your preparation.'; }
    else { h1 = 'Your January paper is done'; sub = 'Rest first. Your scores and notes stay in the Progress tracker.'; }

    const nextKey = KEY_DATES().find((k) => k[0] > real);
    let html = `<section class="today-hero">
      <div class="date-nav">
        <button data-day="-1" aria-label="Previous day"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>
        <button data-day="1" aria-label="Next day"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>
        <span class="date-label">${isToday ? 'Today · ' : ''}${fmtLong(d)}</span>
        ${isToday ? '' : '<button class="back-today" data-day="0">Back to today</button>'}
      </div>
      <h1>${esc(h1)}</h1>${sub ? `<p class="hero-sub">${esc(sub)}</p>` : ''}
      <div class="hero-stats">
        <div class="stat"><b>${daysLeft > 0 ? daysLeft : daysLeft === 0 ? 'Today' : '—'}</b><span>${daysLeft > 0 ? 'days to your exam' : daysLeft === 0 ? 'is exam day' : 'exam done'}</span></div>
        <div class="stat"><b>${done}/${total}</b><span>days marked done</span></div>
        ${nextKey ? `<div class="stat"><b>${esc(parseISO(nextKey[0]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</b><span>${esc(nextKey[1].split(':')[0].split(',')[0])}</span></div>` : ''}
      </div>
      <div class="progress" title="How far through the plan"><i style="width:${total ? Math.round(100 * elapsed / total) : 0}%"></i></div>
    </section>`;

    // Today's plan
    let planCard = '';
    const r = info.r, s = info.s || {};
    const off = info.kind === 'p1' ? p1Offset(d) : 0;
    const t = (a, b) => (off ? `${clock(a - off)}–${clock(b - off)}` : `${clock(a)}–${clock(b)}`);
    if (info.kind === 'p1' && r && !r.mock && r.am) {
      planCard = chapterBlock('am', r.am, off) + chapterBlock('pm', r.pm, off) +
        block('evening', `Evening chapters · ${t(1080, 1230)}`, 'For each: a 30-minute concept pass (core ideas, every question type, what people miss), then its PYQs. Fix the mistakes at 11:45.', eveList(r.strong || []));
    } else if (info.kind === 'p1' && r) {
      planCard = block('paper', 'Block 1', esc(r.maths)) + block('paper', 'Block 2', esc(r.physics)) + block('chemistry', 'Block 3', esc(r.chemistry)) +
        block('', 'Evening', esc(r.evening), '<div class="chips"><a class="chip" href="#/memory/mock-analysis-and-exam-strategy">How to analyse a mock</a><a class="chip" href="#/tracker">Log your score</a></div>');
    } else if (info.kind === 'p2' && r) {
      planCard = block('paper', 'Allen test · 9:00 AM–12:00 PM', 'Full paper, then analysis 2:00–3:30 and the fix block 3:30–5:00 on the chapter that cost you the most marks.', '<div class="chips"><a class="chip" href="#/tracker">Log your score</a><a class="chip" href="#/memory/analysis-routine-2-hours-the-afternoon-of-each-test">Analysis routine</a></div>') +
        block('maths', 'Rerun chapter · your own time, suggested', esc(r.rerun) + ((r.chapters && r.chapters.length) ? '<span class="tl-note">About 28 PYQs in all, 2½ minutes each, carrying on from where Phase 1 stopped. Each chapter’s share is below.</span>' : '<span class="tl-note">25–30 PYQs from 2025 and 2026, 2½ minutes each.</span>'), (r.chapters && r.chapters.length) ? chapList(r.chapters) : chipsFor(s.rerun, pyq)) +
        ((r.chapters2 && r.chapters2.length) ? block('physics', 'Second rerun · 5:30–7:00 PM', 'About 30 PYQs, 3 minutes each. Reread the chapter’s “What people miss” first.', chapList(r.chapters2)) : '') +
        (r.drill ? block('evening', 'Set B drill', esc(r.drill) + ' (24 minutes, marked +4 / −1)', '<div class="chips"><a class="chip" href="#/setb">Open Set B</a></div>') : '') +
        (r.also ? block('', 'Also today', esc(r.also)) : '');
    } else if (info.kind === 'p3') {
      const sh = shift();
      const paperTime = sh === '2' ? '3:00–6:00 PM' : sh === '1' ? '9:00 AM–12:00 PM' : 'at your shift time';
      if (info.row) {
        planCard = block('', 'Morning task', esc(info.row.morning)) + block('paper', `Paper · ${paperTime}`, esc(info.row.paper)) +
          block('evening', 'Evening task', esc(info.row.evening)) + block('maths', 'Slot A', esc(info.row.slotA), /weak/i.test(info.row.slotA) ? '<div class="chips"><a class="chip" href="#/modules">Reread their one-page cards first</a></div>' : '') + block('physics', 'Slot B', esc(info.row.slotB));
      } else {
        planCard = info.paperDay
          ? block('paper', `Paper day · ${paperTime}`, 'A 2026 shift paper (January 21–24 or April), then 25–30 past questions on the chapter it exposed.', '<div class="chips"><a class="chip" href="#/tracker">Log your score</a></div>')
          : block('maths', 'Repair day', 'Your two weakest chapters first, then the error notebook and the formula sheets.', '<div class="chips"><a class="chip" href="#/formulas-physics">Formulas</a>' + pyq + '</div>');
        planCard += `<p class="tl-note">${esc(PLAN.bufferNote)}</p>`;
      }
    } else if (info.kind === 'exam') {
      planCard = block('paper', 'Exam', 'Admit card, ID and what the admit card lists. Reach early. Follow your time plan and guessing rule.', '<div class="chips"><a class="chip" href="#/memory/exam-day">Exam-day checklist</a><a class="chip" href="#/memory/when-to-guess">When to guess</a></div>');
    } else if (info.kind === 'before') {
      planCard = '<p>Open this page on 18 December to see your first day.</p>';
    } else {
      planCard = '<p>Well done for getting through it. Log your final paper in the <a href="#/tracker">Progress tracker</a>.</p>';
    }
    const sk = statusKey(info, d);
    const st = get(sk, 'To do');
    const seg = (info.kind === 'p1' || info.kind === 'p2' || info.kind === 'p3')
      ? `<div class="seg" data-key="${sk}">${['To do', 'Partly done', 'Done'].map((v) => `<button data-v="${v}" class="${st === v ? 'on' : ''}">${v === 'Done' ? '✓ ' : ''}${v}</button>`).join('')}</div>` : '';

    // Timetable
    let ttCard = '';
    let rows = null, note = '';
    if (info.kind === 'p1' || info.kind === 'before') {
      if (r && r.mock) note = 'Mock day: follow the times in today’s plan.';
      else { rows = parseTT(PLAN.timetables.p1, off); if (off) note = `Everything is ${off} minutes earlier than the base timetable, so you reach 7:30 AM wake-ups before the Allen tests.`; }
    } else if (info.kind === 'p2') rows = parseTT(PLAN.timetables.p2, 0);
    else if (info.kind === 'p3') {
      const sh = shift();
      rows = parseTT(sh === '2' ? PLAN.timetables.p3s2 : PLAN.timetables.p3s1, 0);
      if (!sh) note = 'Showing the Shift 1 day. Set your shift once the admit card is out: <button class="inline-btn" data-shift="1">Shift 1</button> <button class="inline-btn" data-shift="2">Shift 2</button>';
    }
    if (rows || note) ttCard = `<section class="card"><h2>Timetable${isToday ? '' : ` <span class="pill">${esc(fmtShort(d))}</span>`}</h2>${note ? `<p class="tl-note">${note}</p>` : ''}${rows ? timelineHTML(rows, isToday) : ''}</section>`;

    // Coming up
    const upcoming = KEY_DATES().filter((k) => k[0] >= real).slice(0, 4);
    const comingCard = upcoming.length ? `<section class="card"><h2>Coming up</h2><ul class="dates">${upcoming.map((k) => {
      const dt = parseISO(k[0]); const n = diff(real, k[0]);
      return `<li><span class="cal"><small>${dt.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()}</small><b>${dt.getDate()}</b></span><span>${esc(k[1])}<br><span class="in">${n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`}</span></span></li>`;
    }).join('')}</ul></section>` : '';

    const last = get('set:last', '');
    const quick = `<section class="card"><h2>Jump to</h2><div class="quick">
      ${last && META[last] ? `<a href="#/${last}"><b>Continue reading</b><span>${esc(navTitle(last))}</span></a>` : ''}
      <a href="#/concepts"><b>Study by day</b><span>Concept pages per date</span></a>
      <a href="#/formulas-physics"><b>Formulas</b><span>Physics, maths, chemistry</span></a>
      <a href="#/qbank"><b>Question bank</b><span>120 MCQs</span></a>
      <a href="#/chapters/chapter-wise-pyqs"><b>Chapter PYQs</b><span>Every chapter, 2002–2026</span></a>
      <a href="#/tracker"><b>Progress tracker</b><span>Log scores</span></a>
    </div></section>`;

    html += `<div class="two-col cards"><div class="cards" style="margin-top:0">
        <section class="card"><h2>${info.kind === 'p2' ? 'Today’s work' : (info.kind === 'p1' && r && !r.mock) ? 'Today’s chapters' : 'Today’s plan'}${isToday ? '' : ` <span class="pill">${esc(fmtShort(d))}</span>`}</h2>${planCard}${seg}</section>
        ${quick}
      </div><div class="cards" style="margin-top:0">${ttCard}${comingCard}</div></div>`;

    const view = $('#view');
    view.innerHTML = html;
    $$('.date-nav button', view).forEach((b) => b.addEventListener('click', () => {
      const step = +b.dataset.day;
      viewDay = step === 0 ? null : addDays(d, step);
      if (viewDay && viewDay < START) viewDay = START;
      renderToday();
    }));
    const segEl = $('.seg', view);
    if (segEl) $$('button', segEl).forEach((b) => b.addEventListener('click', () => {
      set(segEl.dataset.key, b.dataset.v === 'To do' ? null : b.dataset.v);
      renderToday();
      if (b.dataset.v === 'Done') toast('Nice work. Day marked done.');
    }));
    $$('[data-shift]', view).forEach((b) => b.addEventListener('click', () => { set('set:shift', b.dataset.shift); renderToday(); }));
  }

  /* ---------- countdown ---------- */
  function countdown() {
    const n = diff(todayISO(), examDate());
    const el = $('#countdown');
    el.textContent = n > 1 ? `${n} days to go` : n === 1 ? 'Exam tomorrow' : n === 0 ? 'Exam today' : '';
    el.style.display = n < 0 ? 'none' : '';
  }

  /* ---------- search ---------- */
  let results = [], sel = 0;
  function openModal(id) { const m = $(id); m.hidden = false; }
  function closeModals() { $$('.modal').forEach((m) => { m.hidden = true; }); }
  function openSearch() {
    openModal('#searchModal');
    const inp = $('#searchInput'); inp.value = ''; inp.focus();
    if (!JEE.search) {
      $('#searchResults').innerHTML = '<div class="search-empty">Loading search…</div>';
      loadScript('data/search.js').then(doSearch);
    } else doSearch();
  }
  function doSearch() {
    const q = $('#searchInput').value.trim().toLowerCase();
    const box = $('#searchResults');
    if (!JEE.search) return;
    if (!q) { box.innerHTML = '<div class="search-empty">Try “Bernoulli”, “Ksp”, “ellipse”, “Mock 2” or “admit card”.</div>'; results = []; return; }
    const words = q.split(/\s+/).filter(Boolean);
    results = [];
    for (const [slug, id, head, body] of JEE.search) {
      const H = head.toLowerCase(), B = body.toLowerCase();
      if (!words.every((w) => H.includes(w) || B.includes(w))) continue;
      let score = 0;
      words.forEach((w) => { if (H.includes(w)) score += 10; });
      if (H.includes(q)) score += 20;
      if (B.includes(q)) score += 6;
      if (H.startsWith(q)) score += 10;
      score += Math.min(B.split(words[0]).length - 1, 6);
      if (/^(phys|maths|chem|formulas)-/.test(slug)) score += 5;
      else if (slug === 'qbank' || slug === 'setb' || slug === 'modules') score += 2;
      results.push({ slug, id, head, body, score });
    }
    results.sort((a, b) => b.score - a.score);
    results = results.slice(0, 40); sel = 0;
    if (!results.length) { box.innerHTML = '<div class="search-empty">Nothing found. Try a shorter word.</div>'; return; }
    const rx = new RegExp('(' + words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    const hi = (s) => esc(s).replace(rx, '<mark>$1</mark>');
    box.innerHTML = results.map((r, i) => {
      const at = Math.max(0, r.body.toLowerCase().indexOf(words[0]) - 60);
      const snip = (at > 0 ? '…' : '') + r.body.slice(at, at + 200);
      return `<a class="result ${i === 0 ? 'sel' : ''}" href="#/${r.slug}${r.id ? '/' + r.id : ''}"><div class="r-page">${esc(navTitle(r.slug))}</div><div class="r-head">${hi(r.head)}</div><div class="r-snip">${hi(snip)}</div></a>`;
    }).join('');
    $$('.result', box).forEach((a) => a.addEventListener('click', () => closeModals()));
  }
  function moveSel(n) {
    const els = $$('.result');
    if (!els.length) return;
    sel = (sel + n + els.length) % els.length;
    els.forEach((e, i) => e.classList.toggle('sel', i === sel));
    els[sel].scrollIntoView({ block: 'nearest' });
  }

  /* ---------- misc UI ---------- */
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }

  function bind() {
    $('#openNav').addEventListener('click', () => document.body.classList.add('nav-open'));
    $('#closeNav').addEventListener('click', () => document.body.classList.remove('nav-open'));
    $('#scrim').addEventListener('click', () => document.body.classList.remove('nav-open'));
    $('#openSearch').addEventListener('click', openSearch);
    $('#openSearch2').addEventListener('click', openSearch);
    $('#searchInput').addEventListener('input', doSearch);
    $('#searchInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveSel(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(-1); }
      else if (e.key === 'Enter') { const a = $$('.result')[sel]; if (a) { closeModals(); location.hash = a.getAttribute('href'); } }
    });
    $$('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModals(); }));
    document.addEventListener('keydown', (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if (e.key === 'Escape') { closeModals(); document.body.classList.remove('nav-open'); }
      else if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); openSearch(); }
    });
    $('#themeBtn').addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next; set('set:theme', next);
    });
    // settings
    $('#openSettings').addEventListener('click', () => {
      $('#setExam').value = examDate(); $('#setShift').value = shift(); openModal('#settingsModal');
    });
    $('#setExam').addEventListener('change', (e) => { set('set:exam', e.target.value === '2027-01-20' ? null : e.target.value); countdown(); if (current === 'today') renderToday(); toast('Exam date saved'); });
    $('#setShift').addEventListener('change', (e) => { set('set:shift', e.target.value); if (current === 'today') renderToday(); toast('Shift saved'); });
    $('#exportData').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(store, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `jee-plan-backup-${todayISO()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
    });
    $('#importData').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then((txt) => {
        const data = JSON.parse(txt);
        if (typeof data !== 'object' || !data) throw new Error('bad');
        store = data; try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (err) { /* ignore */ }
        closeModals(); countdown(); const keep = current; current = null; render(keep || 'today'); toast('Backup loaded');
      }).catch(() => toast('That file is not a plan backup'));
    });
    const top = $('#toTop');
    window.addEventListener('scroll', () => top.classList.toggle('show', window.scrollY > 900), { passive: true });
    top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    // refresh the Today clock every minute
    setInterval(() => { if (current === 'today' && !document.hidden) renderToday(); countdown(); }, 60000);
  }

  buildNav();
  bind();
  countdown();
  window.addEventListener('hashchange', route);
  route();
})();
