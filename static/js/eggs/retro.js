/* Retro mode: an affectionate 2004-era personal homepage reskin. Konami code toggles it. Esc, the Close button,
   or turning Easter Egg mode off restores the site. Copy comes from data/retro.yaml (/retro.json); the visitor counter,
   answers read and awards earned are saved in aw-retro-progress, and earning every award completes it. */
(function () {
  'use strict';
  var AW = window.AW;
  var NS = 'http://www.w3.org/2000/svg';
  var STORAGE_KEY = 'aw-retro-progress';
  var root = document.documentElement, active = false, style = null, added = [];
  var ask = null, guestbook = null, data = null;
  var progress = { hits: 42, asked: {}, awards: {} };
  var awardsSec = null, awardsList = null, awardsCount = null, doneEl = null, liveEl = null;
  var counterBtn = null, segSvg = null, gagEl = null;

  var css =
    'html.retro:root{--bg:#dfe8f5;--surface:#f3f3a0;--ink:#111;--muted:#2b2b2b;--accent:#0000cc;--accent-ink:#fff;--focus:#cc0000;--head:Verdana,Geneva,sans-serif;--body:Verdana,Geneva,sans-serif}' +
    'html.retro body{font-size:15px;background-color:#dfe8f5;background-image:linear-gradient(45deg,#d3dff0 25%,transparent 25% 75%,#d3dff0 75%),linear-gradient(45deg,#d3dff0 25%,transparent 25% 75%,#d3dff0 75%);background-size:24px 24px;background-position:0 0,12px 12px}' +
    'html.retro a{text-decoration:underline}' +
    'html.retro .divider{display:none}' +
    'html.retro .chip,html.retro .btn{border-radius:0;border:2px outset #888;background:#e8e8e8;color:#111}' +
    'html.retro .chip[aria-pressed="true"]{background:#000080;color:#fff;border-style:inset}' +
    'html.retro .card,html.retro .comp,html.retro .board-dm{border-radius:0}' +
    '.retro-wrap{margin:0 0 18px;max-width:none}' +
    '.retro-hazard{border:2px solid #111;background:repeating-linear-gradient(-45deg,#ffd000 0 12px,#1a1a1a 12px 24px);padding:5px 10px;margin:0 0 12px;text-align:center}' +
    '.retro-hazard-in{display:inline-flex;align-items:center;gap:8px;background:#fff8b8;color:#111;border:2px solid #111;padding:3px 12px;font:700 12px/1.3 Verdana,Geneva,sans-serif;letter-spacing:.03em;text-transform:uppercase}' +
    '.retro-banner{border:3px ridge #6a6aa8;background:#fff;color:#111;padding:8px 12px;margin:0 0 12px;font-weight:bold;max-width:none}' +
    '.retro-new{background:#cc0000;color:#fff;padding:0 6px;margin-left:8px;font-size:.8em;animation:retro-blink 1.4s steps(1) 3}' +
    '@keyframes retro-blink{50%{background:#000}}' +
    '.retro-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin:0 0 12px}' +
    '.retro-counter-wrap{display:inline-flex;flex-wrap:wrap;align-items:center;gap:10px}' +
    '.retro-counter{display:inline-flex;align-items:center;gap:8px;border:2px inset #888;background:#080c08;color:#39ff14;font:700 13px/1.2 "Courier New",monospace;padding:5px 10px;cursor:pointer;margin:0}' +
    '.retro-counter:hover{border-color:#fff}' +
    '.retro-counter:focus-visible{outline:3px solid #cc0000;outline-offset:2px}' +
    '.retro-counter-gag{font:13px/1.35 "Courier New",monospace;color:#111;background:#fff;border:1px solid #6a6aa8;padding:4px 8px;margin:0}' +
    '.retro-badges{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px}' +
    '.retro-badge{display:inline-flex;align-items:stretch;min-width:88px;height:31px;border:2px outset #b8b8b8;background:#e4e4e4;color:#111;font:700 10.5px/1.1 Verdana,Geneva,sans-serif;text-decoration:none;box-sizing:border-box;overflow:hidden}' +
    '.retro-badge-cap{display:inline-flex;align-items:center;justify-content:center;width:24px;background:var(--bcap,#000080);color:#fff;border-right:1px solid #111;flex:none}' +
    '.retro-badge-txt{display:inline-flex;align-items:center;padding:0 7px;white-space:nowrap}' +
    '.retro-actions{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}' +
    '.retro-ask,.retro-guestbook{background:#fff;color:#111;border:3px ridge #6a6aa8;padding:14px 18px;margin:0 0 16px;font-family:"Courier New",monospace;max-width:none}' +
    '.retro-ask h2,.retro-guestbook h2{font-family:Verdana,Geneva,sans-serif;font-size:1.15rem;margin:0 0 10px;color:#111}' +
    '.retro-pills{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}' +
    '.retro-pill{font:12.5px/1.2 Verdana,Geneva,sans-serif;background:#e8e8e8;color:#111;border:2px outset #888;padding:5px 10px;cursor:pointer}' +
    '.retro-pill[aria-pressed="true"]{background:#000080;color:#fff;border-style:inset;font-weight:700}' +
    '.retro-pill:focus-visible{outline:3px solid #cc0000;outline-offset:2px}' +
    '.retro-qa{background:#f7f7e6;border:2px inset #888;padding:10px 12px;margin:0 0 10px}' +
    '.retro-qa-q{font-weight:700;margin:0 0 6px;max-width:none}' +
    '.retro-qa-a{margin:0;max-width:none}' +
    '.retro-dos{margin:0;font-weight:700}' +
    '.retro-cursor{animation:retro-cursor 1s steps(1) infinite}@keyframes retro-cursor{50%{opacity:0}}' +
    '.retro-gb-note{margin:0 0 10px;font-size:13px;color:#2b2b2b;max-width:none}' +
    '.retro-gb-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}' +
    '.retro-gb-item{border:2px inset #b0b0c8;background:#f8faff;padding:8px 10px;max-width:none}' +
    '.retro-gb-meta{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;font-family:Verdana,Geneva,sans-serif;font-size:12.5px;font-weight:700;color:#000080;margin:0 0 4px}' +
    '.retro-gb-date{color:#333;font-weight:400}' +
    '.retro-gb-msg{margin:0;font-size:13.5px;max-width:none}' +
    '.retro-foot{border-top:3px double #6a6aa8;margin-top:24px;padding-top:12px;font-size:.9rem;max-width:none}' +
    '.retro-awards{background:#fff;color:#111;border:3px ridge #6a6aa8;padding:12px 16px;margin:0 0 16px;max-width:none}' +
    '.retro-awards-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 12px;margin:0 0 8px}' +
    '.retro-awards h2{font-family:Verdana,Geneva,sans-serif;font-size:1.05rem;margin:0;color:#111}' +
    '.retro-awards-count{font:700 13px/1.2 "Courier New",monospace;color:#000080}' +
    '.retro-award-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,180px),1fr));gap:8px}' +
    '.retro-award{display:flex;flex-direction:column;gap:3px;border:2px dashed #9a9ab8;background:#f4f4f8;padding:6px 9px;max-width:none}' +
    '.retro-award.is-earned{border:2px outset #c9a400;background:#fff8b8}' +
    '.retro-award-name{font:700 12px/1.2 Verdana,Geneva,sans-serif;color:#555;letter-spacing:.04em}' +
    '.retro-award.is-earned .retro-award-name{color:#000080}' +
    '.retro-award-how{font:12px/1.35 Verdana,Geneva,sans-serif;color:#2b2b2b}' +
    '.retro-done{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin:12px 0 0;padding:10px 12px;border:3px double #000080;background:#fff8b8;--accent:#000080}' +
    '.retro-done[hidden]{display:none}' +
    '.retro-done-text{flex:1;min-width:min(100%,200px)}' +
    '.retro-done-title{margin:0 0 2px;font:700 14px/1.3 Verdana,Geneva,sans-serif;color:#000080;max-width:none}' +
    '.retro-done-note{margin:0;font:13px/1.4 Verdana,Geneva,sans-serif;color:#111;max-width:none}' +
    '.retro-ask button:focus-visible,.retro-actions .chip:focus-visible,.retro-foot a:focus-visible{outline:3px solid #cc0000;outline-offset:2px}' +
    '@media(max-width:520px){html.retro body{font-size:14px}.retro-hazard{padding:4px 6px}.retro-hazard-in{white-space:normal;font-size:11px;padding:3px 8px}.retro-banner{font-size:.95rem;padding:6px 10px}.retro-ask,.retro-guestbook,.retro-awards{padding:10px 12px}.retro-badge{min-width:0}.retro-badge-txt{white-space:normal;font-size:10px;line-height:1.05}.retro-pill{white-space:normal;text-align:left}.retro-qa{padding:8px 10px}}' +
    '@media(prefers-reduced-motion:reduce){.retro-new,.retro-cursor{animation:none}}' +
    '@media print{.retro-wrap,.retro-foot{display:none!important}}';

  var BADGE_ART = [
    {
      cap: '#000080',
      draw: function (s) {
        s.appendChild(svgEl('rect', { x: 2, y: 3, width: 12, height: 8, fill: '#cfe6ff', stroke: '#fff', 'stroke-width': 1.2 }));
        s.appendChild(svgEl('rect', { x: 6, y: 12, width: 4, height: 2, fill: '#fff' }));
      }
    },
    {
      cap: '#8b0000',
      draw: function (s) {
        s.appendChild(svgEl('rect', { x: 2.5, y: 2.5, width: 11, height: 11, fill: 'none', stroke: '#fff', 'stroke-width': 1.3 }));
        s.appendChild(svgEl('line', { x1: 3, y1: 13, x2: 13, y2: 3, stroke: '#ffd000', 'stroke-width': 1.6 }));
      }
    },
    {
      cap: '#0e5a2f',
      draw: function (s) {
        s.appendChild(svgEl('circle', { cx: 8, cy: 8, r: 5, fill: '#f3d299', stroke: '#fff', 'stroke-width': 1 }));
        s.appendChild(svgEl('line', { x1: 3, y1: 13, x2: 13, y2: 3, stroke: '#ff4d4d', 'stroke-width': 1.8 }));
      }
    }
  ];


  // 7-segment bitmasks: a(top), b(tr), c(br), d(bot), e(bl), f(tl), g(mid)
  var SEG_MAP = {
    '0': [1, 1, 1, 1, 1, 1, 0],
    '1': [0, 1, 1, 0, 0, 0, 0],
    '2': [1, 1, 0, 1, 1, 0, 1],
    '3': [1, 1, 1, 1, 0, 0, 1],
    '4': [0, 1, 1, 0, 0, 1, 1],
    '5': [1, 0, 1, 1, 0, 1, 1],
    '6': [1, 0, 1, 1, 1, 1, 1],
    '7': [1, 1, 1, 0, 0, 0, 0],
    '8': [1, 1, 1, 1, 1, 1, 1],
    '9': [1, 1, 1, 1, 0, 1, 1]
  };
  var SEG_COORDS = [
    [2, 1, 9, 2.2],    // a
    [11, 3.2, 2.2, 7], // b
    [11, 12.2, 2.2, 7],// c
    [2, 19.2, 9, 2.2], // d
    [0.5, 12.2, 2.2, 7],// e
    [0.5, 3.2, 2.2, 7], // f
    [2, 10.1, 9, 2.2]  // g
  ];

  /* AW.el takes HTML; retro only ever passes text, so this sets textContent instead. */
  function el(tag, cls, text) {
    var e = AW.el(tag, cls);
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { e.setAttribute(k, String(attrs[k])); });
    return e;
  }

  function pad6(n) {
    var s = String(n);
    while (s.length < 6) s = '0' + s;
    return s;
  }

  function renderSevenSeg(svg, val) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var digits = pad6(val).split('');
    digits.forEach(function (ch, idx) {
      var g = svgEl('g', { transform: 'translate(' + (idx * 16) + ',0)' });
      var bits = SEG_MAP[ch] || SEG_MAP['0'];
      SEG_COORDS.forEach(function (c, si) {
        g.appendChild(svgEl('rect', {
          x: c[0], y: c[1], width: c[2], height: c[3], rx: 1,
          fill: bits[si] ? '#39ff14' : '#142614'
        }));
      });
      svg.appendChild(g);
    });
  }

  function buildHazardBar() {
    var bar = el('div', 'retro-hazard');
    var plaque = el('span', 'retro-hazard-in');
    var ico = svgEl('svg', { viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': 'true' });
    ico.appendChild(svgEl('polygon', { points: '12,2 23,21 1,21', fill: '#ffd000', stroke: '#111', 'stroke-width': '2', 'stroke-linejoin': 'round' }));
    ico.appendChild(svgEl('rect', { x: 11, y: 8.5, width: 2, height: 6.5, fill: '#111' }));
    ico.appendChild(svgEl('rect', { x: 11, y: 16.5, width: 2, height: 2.2, fill: '#111' }));
    plaque.appendChild(ico);
    plaque.appendChild(el('span', '', (data && data.hazard) || 'Under Construction'));
    bar.appendChild(plaque);
    return bar;
  }

  function buildBadges() {
    var row = el('div', 'retro-badges');
    row.setAttribute('aria-label', 'Vintage web badges');
    var labels = (data && data.badges) || [];
    BADGE_ART.forEach(function (sp, idx) {
      if (!labels[idx]) return;
      var badge = el('span', 'retro-badge');
      badge.style.setProperty('--bcap', sp.cap);
      var cap = el('span', 'retro-badge-cap');
      var ico = svgEl('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': 'true' });
      sp.draw(ico);
      cap.appendChild(ico);
      badge.appendChild(cap);
      badge.appendChild(el('span', 'retro-badge-txt', labels[idx]));
      row.appendChild(badge);
    });
    return row;
  }

  /* Progress: hits on the counter, answers read and awards earned, saved in aw-retro-progress. */
  function saveProgress() {
    AW.saveJSON(STORAGE_KEY, progress);
  }

  function awards() {
    return ((data && data.awards) || []).filter(function (a) { return a && a.id; });
  }

  function allEarned() {
    var list = awards();
    return list.length > 0 && list.every(function (a) { return progress.awards[a.id]; });
  }

  function earn(id) {
    if (!active || progress.awards[id]) return;
    progress.awards[id] = Date.now();
    saveProgress();
    renderAwards();
    var a = awards().filter(function (x) { return x.id === id; })[0];
    var msg = 'Award earned: ' + (a ? a.label : id) + '.';
    if (allEarned()) msg += ' ' + ((data && data.completion_title) || "Webmaster's award") + '.';
    AW.announce(liveEl, msg);
  }

  function renderAwards() {
    if (!awardsList) return;
    awardsList.textContent = '';
    var list = awards();
    var n = 0;
    list.forEach(function (a) {
      var got = !!progress.awards[a.id];
      if (got) n++;
      var li = el('li', 'retro-award' + (got ? ' is-earned' : ''));
      li.appendChild(el('span', 'retro-award-name', got ? a.label : '?????'));
      li.appendChild(el('span', 'retro-award-how', a.how || ''));
      li.setAttribute('aria-label', (got ? 'Earned: ' + a.label : 'Not yet earned') + '. ' + (a.how || ''));
      awardsList.appendChild(li);
    });
    if (awardsCount) awardsCount.textContent = n + ' / ' + list.length;
    if (doneEl) doneEl.hidden = !allEarned();
    if (AW.complete) AW.complete('retro', allEarned());
  }

  function buildAwards() {
    var sec = el('section', 'retro-awards');
    sec.setAttribute('aria-label', (data && data.awards_title) || 'Awards cabinet');
    var head = el('div', 'retro-awards-head');
    head.appendChild(el('h2', '', (data && data.awards_title) || 'Awards cabinet'));
    awardsCount = el('span', 'retro-awards-count');
    head.appendChild(awardsCount);
    sec.appendChild(head);
    awardsList = el('ul', 'retro-award-list');
    sec.appendChild(awardsList);

    doneEl = el('div', 'retro-done');
    doneEl.hidden = true;
    doneEl.appendChild(AW.stamp(['WEB', 'MASTER']));
    var t = el('div', 'retro-done-text');
    t.appendChild(el('p', 'retro-done-title', (data && data.completion_title) || "Webmaster's award"));
    t.appendChild(el('p', 'retro-done-note', (data && data.completion_note) || ''));
    doneEl.appendChild(t);
    sec.appendChild(doneEl);
    return sec;
  }

  function buildAskPanel() {
    var qa = (data && data.qa) || [];
    var sec = el('section', 'retro-ask');
    sec.setAttribute('aria-label', 'Ask Andrew');
    sec.appendChild(el('h2', '', 'Ask Andrew'));

    var pills = el('div', 'retro-pills');
    pills.setAttribute('role', 'group');
    pills.setAttribute('aria-label', 'Questions for Andrew');

    var box = el('div', 'retro-qa');
    box.setAttribute('aria-live', 'polite');
    var qEl = el('p', 'retro-qa-q');
    var aEl = el('p', 'retro-qa-a');
    box.appendChild(qEl);
    box.appendChild(aEl);

    var pillBtns = [];
    function selectQA(idx) {
      qEl.textContent = 'Q: ' + qa[idx].q;
      aEl.textContent = 'A: ' + qa[idx].a;
      pillBtns.forEach(function (b, bi) {
        b.setAttribute('aria-pressed', bi === idx ? 'true' : 'false');
      });
      progress.asked[idx] = 1;
      saveProgress();
      var readAll = qa.every(function (_, i) { return progress.asked[i]; });
      if (readAll) earn('questions');
    }

    qa.forEach(function (item, idx) {
      var b = el('button', 'retro-pill', item.q);
      b.type = 'button';
      b.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false');
      b.addEventListener('click', function () { selectQA(idx); });
      pillBtns.push(b);
      pills.appendChild(b);
    });
    if (qa.length) selectQA(0);

    var dos = el('p', 'retro-dos', 'C:\\> ');
    dos.appendChild(el('span', 'retro-cursor', '_'));

    sec.appendChild(pills);
    sec.appendChild(box);
    sec.appendChild(dos);
    return sec;
  }

  function buildGuestbookPanel() {
    var title = (data && data.guestbook_title) || 'Archived Guestbook';
    var sec = el('section', 'retro-guestbook');
    sec.setAttribute('aria-label', title);
    sec.appendChild(el('h2', '', title));
    if (data && data.guestbook_note) sec.appendChild(el('p', 'retro-gb-note', data.guestbook_note));
    var list = el('ul', 'retro-gb-list');
    ((data && data.guestbook) || []).forEach(function (entry) {
      var li = el('li', 'retro-gb-item');
      var meta = el('div', 'retro-gb-meta');
      meta.appendChild(el('span', '', entry.name));
      meta.appendChild(el('span', 'retro-gb-date', entry.date));
      li.appendChild(meta);
      li.appendChild(el('p', 'retro-gb-msg', entry.msg));
      list.appendChild(li);
    });
    sec.appendChild(list);
    earn('guestbook');
    return sec;
  }

  function load() {
    if (data) return Promise.resolve();
    return fetch('/retro.json')
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) { data = d || {}; })
      .catch(function () { data = {}; });
  }

  function restore() {
    var s = AW.loadJSON(STORAGE_KEY, {});
    if (!s || typeof s !== 'object') s = {};
    var start = +(data && data.counter_start) || 42;
    progress = {
      hits: typeof s.hits === 'number' && s.hits >= start ? s.hits : start,
      asked: s.asked && typeof s.asked === 'object' ? s.asked : {},
      awards: s.awards && typeof s.awards === 'object' ? s.awards : {}
    };
  }

  function resetProgress() {
    progress = { hits: +(data && data.counter_start) || 42, asked: {}, awards: {} };
    AW.saveJSON(STORAGE_KEY, null);
    renderSevenSeg(segSvg, progress.hits);
    if (gagEl) gagEl.textContent = gags()[0] || '';
    if (counterBtn) counterBtn.setAttribute('aria-label', 'Decorative visitor counter: ' + pad6(progress.hits) + '. Click to increment.');
    renderAwards();
    AW.announce(liveEl, 'Awards reset. The visitor counter is back to ' + pad6(progress.hits) + '.');
  }

  function gags() { return (data && data.gags) || []; }

  function on() {
    if (active) return;
    active = true;
    restore();
    root.classList.add('retro');
    style = el('style');
    style.textContent = css;
    document.head.appendChild(style);

    var main = document.getElementById('main');
    var name = ((document.querySelector('.brand') || {}).textContent || 'Andrew').trim();

    var wrap = el('div', 'retro-wrap');
    wrap.appendChild(buildHazardBar());

    var banner = el('p', 'retro-banner', String((data && data.welcome) || "Welcome to {name}'s Home Page!").replace('{name}', name));
    banner.appendChild(el('span', 'retro-new', 'NEW!'));
    wrap.appendChild(banner);

    var bar = el('div', 'retro-bar');
    var counterWrap = el('div', 'retro-counter-wrap');
    counterBtn = el('button', 'retro-counter');
    counterBtn.type = 'button';
    counterBtn.setAttribute('aria-label', 'Decorative visitor counter: ' + pad6(progress.hits) + '. Click to increment.');
    counterBtn.appendChild(el('span', '', (data && data.counter_label) || 'Visitors:'));
    segSvg = svgEl('svg', { viewBox: '0 0 94 22', width: 94, height: 22, 'aria-hidden': 'true' });
    renderSevenSeg(segSvg, progress.hits);
    counterBtn.appendChild(segSvg);

    gagEl = el('p', 'retro-counter-gag', gags()[0] || '');
    gagEl.setAttribute('aria-live', 'polite');

    var start = +(data && data.counter_start) || 42;
    counterBtn.addEventListener('click', function () {
      progress.hits += 1;
      saveProgress();
      renderSevenSeg(segSvg, progress.hits);
      var idx = progress.hits - start;
      var list = gags();
      var gag = idx < list.length ? list[idx] : ((data && data.gag_after) || 'Still decorative.');
      gagEl.textContent = pad6(progress.hits) + ' (' + gag.charAt(0).toLowerCase() + gag.slice(1).replace(/\.$/, '') + ').';
      counterBtn.setAttribute('aria-label', 'Decorative visitor counter: ' + pad6(progress.hits) + '. Click to increment.');
      if (idx >= list.length) earn('counter');
    });

    counterWrap.appendChild(counterBtn);
    counterWrap.appendChild(gagEl);
    bar.appendChild(counterWrap);
    wrap.appendChild(bar);
    wrap.appendChild(buildBadges());

    var actions = el('div', 'retro-actions');
    var askBtn = el('button', 'chip', 'Ask Andrew');
    askBtn.type = 'button';
    askBtn.setAttribute('aria-expanded', 'false');

    var gbBtn = el('button', 'chip', (data && data.guestbook_title) || 'Archived Guestbook');
    gbBtn.type = 'button';
    gbBtn.setAttribute('aria-expanded', 'false');

    var resetBtn = el('button', 'chip', 'Reset');
    resetBtn.type = 'button';
    resetBtn.setAttribute('aria-label', 'Reset awards');
    resetBtn.addEventListener('click', resetProgress);

    var exitBtn = el('button', 'chip', 'Close');
    exitBtn.type = 'button';
    exitBtn.setAttribute('aria-label', 'Close retro mode and return to the present');
    exitBtn.addEventListener('click', off);

    askBtn.addEventListener('click', function () {
      if (ask) {
        ask.remove();
        ask = null;
        askBtn.setAttribute('aria-expanded', 'false');
        return;
      }
      ask = buildAskPanel();
      actions.parentNode.insertBefore(ask, guestbook || awardsSec);
      askBtn.setAttribute('aria-expanded', 'true');
    });

    gbBtn.addEventListener('click', function () {
      if (guestbook) {
        guestbook.remove();
        guestbook = null;
        gbBtn.setAttribute('aria-expanded', 'false');
        return;
      }
      guestbook = buildGuestbookPanel();
      actions.parentNode.insertBefore(guestbook, awardsSec);
      gbBtn.setAttribute('aria-expanded', 'true');
    });

    actions.appendChild(askBtn);
    actions.appendChild(gbBtn);
    actions.appendChild(resetBtn);
    actions.appendChild(exitBtn);
    wrap.appendChild(actions);

    awardsSec = buildAwards();
    wrap.appendChild(awardsSec);
    liveEl = AW.liveRegion();
    wrap.appendChild(liveEl);
    renderAwards();

    main.insertBefore(wrap, main.firstChild);
    added.push(wrap);

    var ringList = (data && data.ring) || ['/'];
    var i = ringList.indexOf(location.pathname);
    if (i < 0) i = 0;
    var foot = el('div', 'retro-foot');
    var ring = el('p');
    ring.appendChild(document.createTextNode('Webring: '));
    function link(label, href) {
      var a = el('a', '', label);
      a.href = href;
      a.addEventListener('click', function () { earn('webring'); });
      return a;
    }
    ring.appendChild(link('Previous', ringList[(i + ringList.length - 1) % ringList.length]));
    ring.appendChild(document.createTextNode(' | '));
    ring.appendChild(link('Random', ringList[Math.floor(Math.random() * ringList.length)]));
    ring.appendChild(document.createTextNode(' | '));
    ring.appendChild(link('Next', ringList[(i + 1) % ringList.length]));
    foot.appendChild(ring);
    if (data && data.footer_note) foot.appendChild(el('p', '', data.footer_note));
    foot.appendChild(el('p', '', (data && data.exit_hint) || 'Press Escape to return to the present.'));
    var f = document.querySelector('.foot');
    if (f) {
      f.appendChild(foot);
      added.push(foot);
    }
    AW.found('retro');
  }

  function off() {
    if (!active) return;
    active = false;
    root.classList.remove('retro');
    if (style) style.remove();
    style = null;
    ask = null;
    guestbook = null;
    awardsSec = null;
    awardsList = null;
    awardsCount = null;
    doneEl = null;
    liveEl = null;
    counterBtn = null;
    segSvg = null;
    gagEl = null;
    added.forEach(function (n) { n.remove(); });
    added = [];
  }

  document.addEventListener('keydown', function (e) { if (active && e.key === 'Escape') off(); });
  AW.egg('retro', {
    toggle: function () {
      if (active) off();
      else load().then(on);
    },
    stop: off
  });
})();
