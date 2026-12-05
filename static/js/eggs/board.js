/* Departure board egg, laid out like a UK station dot-matrix board. The home page renders page 1 (layouts/index.html);
   this script adds the later pages ("Continued........"), the footer with "Page n of N" and a live UK clock, a Special
   Notices page shown on hover, keyboard focus or a tap, and a chime. The chime and Reset buttons sit in a strip below the
   board, as real boards have no buttons. Services come from data/board.yaml (/board.json); the services a visitor has
   seen are saved in aw-board-progress, and seeing every one completes the timetable. */
(function () {
  'use strict';
  var AW = window.AW;
  var board = document.querySelector('[data-board]');
  var rowsEl = board && board.querySelector('[data-board-rows]');
  var stage = board && board.querySelector('.dm-stage');
  var screen = board && board.querySelector('.dm-screen');
  var line = board && board.querySelector('.dm-announce');
  if (!board || !rowsEl || !stage || !screen || !line) return;

  var origRows = rowsEl.innerHTML;
  var origAriaLabel = board.getAttribute('aria-label') || 'Departure board';
  var STORAGE_KEY = 'aw-board-progress';
  var ROWS = 3;
  var NBSP = ' ';

  function readRow(p) {
    var get = function (sel) { var e = p.querySelector(sel); return e ? e.textContent.trim() : ''; };
    return { time: get('.dm-t'), dest: get('.dm-dest'), plat: get('.dm-plat'), expected: get('.dm-exp'), sub: get('.dm-sub') };
  }

  // Page 1 as the template rendered it: the first row, then services until data/board.yaml arrives.
  var rendered = Array.prototype.map.call(rowsEl.querySelectorAll('.dm-row'), readRow);
  var firstRow = rendered[0] || { time: '', dest: '', plat: '', expected: '', sub: '' };
  var services = rendered.slice(1);

  var data = null;
  var loadPromise = null;
  var msgs = [];
  var seen = {};
  var completeShown = false;

  var css =
    '.board-dm.is-enhanced{cursor:pointer;margin-bottom:.6rem}' +
    '.board-dm.is-enhanced .dm-announce[hidden]{display:block}' +
    '.dm-foot{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:3px 0 0;padding:.2em 8px .15em;background:#1c160d;line-height:1.2}' +
    '.dm-page{font-size:.92rem;white-space:nowrap}' +
    '.dm-clock{font-size:1.55rem;font-variant-numeric:tabular-nums;letter-spacing:.05em;white-space:nowrap}' +
    /* Special Notices: an amber page over the departure rows, the same size, so nothing moves when it swaps in.
       It stays in the accessibility tree (opacity, not visibility) so screen readers keep the announcement. */
    '.dm-notices{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.35em;padding:0 12px;text-align:center;' +
    'background:repeating-linear-gradient(180deg,#1c160d 0 calc(33.333% - 3px),#0c0a08 calc(33.333% - 3px) 33.333%);opacity:0;pointer-events:none;transition:opacity .2s ease}' +
    '.dm-notices-title{margin:0;font-size:1.08rem;font-weight:600;letter-spacing:.04em}' +
    '.dm-notices .dm-announce{max-width:30ch;font-size:.98rem;line-height:1.35}' +
    '@media(hover:hover){.board-dm.is-enhanced:hover .dm-notices{opacity:1}}' +
    '.board-dm.is-enhanced:focus-visible .dm-notices,.board-dm.is-notice-open .dm-notices{opacity:1}' +
    '.board-dm.is-dep-forced .dm-notices{opacity:0}' +
    '.dm-after{margin:0 0 2rem}' +
    '.dm-ctrlbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
    '.dm-called{display:inline-flex;align-items:center;gap:8px;margin-left:auto;font-size:.82rem;color:var(--muted)}' +
    '.dm-pips{display:inline-flex;gap:4px}' +
    '.dm-pip{width:7px;height:7px;border-radius:50%;border:1px solid currentColor}' +
    '.dm-pip.is-called{background:var(--board-ink);border-color:var(--board-ink)}' +
    '.dm-icon{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;padding:0;color:#dcd7cb;cursor:pointer;border:1px solid #000;border-radius:6px;background:#17191b;box-shadow:0 1px 2px rgba(0,0,0,.45);transition:transform .08s ease,box-shadow .08s ease,background .08s ease}' +
    '.dm-icon svg{width:22px;height:22px;display:block}' +
    '.dm-icon:hover{background:#1e2124}' +
    '.dm-icon:active,.dm-icon[aria-pressed="true"]{transform:translateY(1px);background:#0b0c0d;box-shadow:inset 0 1px 3px rgba(0,0,0,.8)}' +
    '.dm-icon:focus-visible{outline:3px solid var(--focus);outline-offset:3px}' +
    '.dm-done{display:flex;align-items:center;gap:12px;margin:.6rem 0 0;padding:.6rem .7rem;border:1px solid color-mix(in srgb,var(--ink) 22%,transparent);border-radius:6px;background:var(--surface)}' +
    '.dm-done[hidden]{display:none}' +
    '.dm-done .awk-stamp{width:56px;height:56px;font-size:.54rem;border-width:2px}' +
    '.dm-done-text{flex:1;min-width:0}' +
    '.dm-done-title{margin:0 0 2px;font-family:var(--head);font-weight:600;color:var(--ink)}' +
    '.dm-done-note{margin:0;font-size:.88rem;color:var(--ink);max-width:none}' +
    '@media(max-width:520px){.dm-page{font-size:.78rem}.dm-clock{font-size:1.25rem}.dm-notices-title{font-size:.92rem}.dm-notices .dm-announce{font-size:.84rem}}' +
    '@media(prefers-reduced-motion:reduce){.dm-notices{transition:none}.dm-icon{transition:none}.dm-icon:active,.dm-icon[aria-pressed="true"]{transform:none}}';

  var styleEl = null;
  var footEl = null;
  var pageEl = null;
  var clockEl = null;
  var noticesEl = null;
  var afterEl = null;
  var pipsEl = null;
  var calledEl = null;
  var chimeBtn = null;
  var resetBtn = null;
  var doneEl = null;
  var liveEl = null;
  var lineHome = null;
  var built = false;

  var active = false;
  var chimeOn = false;
  var n = 0;
  var page = 0;
  var paused = false;
  var lastTouch = 0;

  var every = null;
  var pageEvery = null;
  var clockEvery = null;
  var noticeTimer = null;
  var forceTimer = null;

  var audio = null;
  var masterGain = null;

  /* Audio comes from the shared egg kit: one context for every egg, with this egg's own level. */
  function ensureAudio() {
    if (!AW.audio.ensure()) return false;
    audio = AW.audio.ctx();
    if (!masterGain) masterGain = AW.audio.bus(0.24);
    return true;
  }

  function withAudio(fn) {
    if (!ensureAudio()) return;
    AW.audio.run(fn);
  }

  function playConcourseChime() {
    if (!chimeOn) return;
    withAudio(function () {
      if (!chimeOn || !audio || !masterGain) return;
      var t = audio.currentTime + 0.01;
      /* Original 3-tone British concourse triad (G4 - B4 - D5) */
      [392.0, 493.88, 587.33].forEach(function (hz, idx) {
        var at = t + idx * 0.145;
        var osc = audio.createOscillator();
        var sh = audio.createOscillator();
        var g = audio.createGain();
        var sg = audio.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, at);
        sh.type = 'triangle';
        sh.frequency.setValueAtTime(hz * 2, at);
        sg.gain.setValueAtTime(0.12, at);
        g.gain.setValueAtTime(0.001, at);
        g.gain.linearRampToValueAtTime(0.46, at + 0.014);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.52);
        osc.connect(g);
        sh.connect(sg);
        sg.connect(g);
        g.connect(masterGain);
        osc.start(at);
        sh.start(at);
        osc.stop(at + 0.56);
        sh.stop(at + 0.56);
      });
    });
  }

  function formatUkTime() {
    var now = new Date();
    try {
      return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
    } catch (e) {
      return now.toTimeString().slice(0, 8);
    }
  }

  function updateClock() {
    if (clockEl) clockEl.textContent = formatUkTime();
  }

  function load() {
    if (!loadPromise) {
      loadPromise = fetch('/board.json')
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .catch(function () { return {}; })
        .then(function (d) {
          data = d || {};
          msgs = (data.messages || []).slice();
          var list = [];
          (data.services || []).forEach(function (s) {
            if (s && s.dest) {
              list.push({ time: String(s.time || ''), dest: String(s.dest), plat: String(s.plat || ''), expected: String(s.expected || ''), sub: String(s.sub || '') });
            }
          });
          if (list.length) services = list;
        });
    }
    return loadPromise;
  }

  /* Pages: page 1 is the first row and two services; each later page is "Continued........" and two more. */
  function pageCount() { return 1 + Math.ceil(Math.max(0, services.length - 2) / 2); }
  function pageServices(p) { return p === 0 ? services.slice(0, 2) : services.slice(2 + (p - 1) * 2, 2 + p * 2); }

  function cell(cls, text) {
    var s = AW.el('span', cls);
    s.textContent = text || NBSP;
    return s;
  }

  function rowEl(r) {
    var p = AW.el('p', 'dm-row');
    p.appendChild(cell('dm-t', r.time));
    p.appendChild(cell('dm-dest', r.dest));
    p.appendChild(cell('dm-plat', r.plat));
    p.appendChild(cell('dm-exp', r.expected));
    p.appendChild(cell('dm-sub', r.sub));
    return p;
  }

  function contRow() {
    var p = AW.el('p', 'dm-row');
    p.appendChild(cell('dm-cont', 'Continued........'));
    p.appendChild(cell('dm-sub', ''));
    return p;
  }

  // Every page has the same three rows, padded with blank ones, so the board never changes height.
  function renderPage() {
    rowsEl.textContent = '';
    rowsEl.appendChild(page === 0 ? rowEl(firstRow) : contRow());
    var list = pageServices(page);
    for (var i = 0; i < ROWS - 1; i++) {
      rowsEl.appendChild(rowEl(list[i] || { time: '', dest: '', plat: '', expected: '', sub: '' }));
    }
    if (pageEl) pageEl.textContent = 'Page ' + (page + 1) + ' of ' + pageCount();
  }

  function describePage() {
    var parts = pageServices(page).map(function (s) {
      return s.time + ' ' + s.dest + ', platform ' + s.plat + ', ' + (/^\d/.test(s.expected) ? 'expected ' : '') + s.expected + (s.sub ? ' (' + s.sub + ')' : '');
    });
    return 'Page ' + (page + 1) + ' of ' + pageCount() + '. ' + parts.join('. ') + '.';
  }

  function serviceKey(s) { return s.dest; }

  function seenCount() {
    var c = 0;
    services.forEach(function (s) { if (seen[serviceKey(s)]) c++; });
    return c;
  }

  function markPage(p) {
    var isNew = false;
    pageServices(p).forEach(function (s) {
      var k = serviceKey(s);
      if (!seen[k]) { seen[k] = Date.now(); isNew = true; }
    });
    if (isNew) AW.saveJSON(STORAGE_KEY, { seen: seen });
    return isNew;
  }

  function updateProgress() {
    var called = 'Called ' + seenCount() + ' of ' + services.length;
    if (calledEl) calledEl.firstChild.textContent = called;
    if (pipsEl) {
      pipsEl.textContent = '';
      services.forEach(function (sv) {
        pipsEl.appendChild(AW.el('span', 'dm-pip' + (seen[serviceKey(sv)] ? ' is-called' : '')));
      });
    }
    if (resetBtn) resetBtn.title = 'Reset board progress (' + called.toLowerCase() + ')';
  }

  /* Monochrome glyphs drawn in currentColor: speaker, speaker muted and the reset arrow. */
  var ICONS = {
    on: '<path d="M3 9.5h4l5-4v13l-5-4H3z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    off: '<path d="M3 9.5h4l5-4v13l-5-4H3z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    reset: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M20 3.5v5.2h-5.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
  };

  function icon(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + ICONS[name] + '</svg>';
  }

  function setChimeButton() {
    if (!chimeBtn) return;
    chimeBtn.innerHTML = icon(chimeOn ? 'on' : 'off');
    chimeBtn.setAttribute('aria-pressed', chimeOn ? 'true' : 'false');
    chimeBtn.setAttribute('aria-label', chimeOn ? 'Chime on' : 'Chime off');
    chimeBtn.title = chimeOn ? 'Chime on' : 'Chime off';
  }

  function updateCompletion(announceIt) {
    var done = services.length > 1 && seenCount() === services.length;
    if (doneEl) doneEl.hidden = !done;
    if (AW.complete) AW.complete('board', done);
    if (done && announceIt && !completeShown) {
      AW.announce(liveEl, ((data && data.completion_title) || 'Timetable complete') + '. ' + ((data && data.completion_note) || ''));
    }
    completeShown = done;
  }

  function step(force, dir) {
    if (!active || (!force && paused)) return;
    var total = pageCount();
    page = (page + (dir || 1) + total) % total;
    renderPage();
  }

  function show() {
    if (!active || !msgs.length) return;
    line.textContent = msgs[n++ % msgs.length];
    line.hidden = false;
    if (AW && AW.found) AW.found('board');
  }

  // After paging, the departures stay on show for a few seconds even while the board is hovered.
  function forceDepartures() {
    board.classList.add('is-dep-forced');
    if (forceTimer) clearTimeout(forceTimer);
    forceTimer = setTimeout(function () {
      forceTimer = null;
      board.classList.remove('is-dep-forced');
    }, 6000);
  }

  function hideNotice() {
    if (noticeTimer) clearTimeout(noticeTimer);
    noticeTimer = null;
    board.classList.remove('is-notice-open');
  }

  function showNoticeForTouch() {
    board.classList.remove('is-dep-forced');
    board.classList.add('is-notice-open');
    show();
    if (noticeTimer) clearTimeout(noticeTimer);
    noticeTimer = setTimeout(hideNotice, 6000);
  }

  function advanceFromUser(dir) {
    if (!active || (AW && AW.serious && AW.serious())) return;
    hideNotice();
    step(true, dir);
    forceDepartures();
    var isNew = markPage(page);
    updateProgress();
    if (chimeOn) playConcourseChime();
    AW.found('board');
    AW.announce(liveEl, describePage() + ' Called ' + seenCount() + ' of ' + services.length + '.');
    if (isNew) updateCompletion(true);
  }

  function onIn() { paused = true; show(); }
  function onOut() { paused = false; }

  function onBoardPointer(e) {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') lastTouch = Date.now();
  }

  // Touch has no hover: the first tap shows Special Notices for a few seconds, the next tap pages the departures.
  function onBoardClick() {
    if (Date.now() - lastTouch < 900 && !board.classList.contains('is-notice-open')) {
      showNoticeForTouch();
      return;
    }
    advanceFromUser(1);
  }

  function onDocPointer(e) {
    if (board.classList.contains('is-notice-open') && !board.contains(e.target)) hideNotice();
  }

  function onBoardKeydown(e) {
    if (e.target !== board) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      advanceFromUser(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      advanceFromUser(-1);
    }
  }

  function onChimeToggle() {
    if (!active) return;
    chimeOn = !chimeOn;
    AW.setSound('board', chimeOn);
    setChimeButton();
    if (chimeOn) playConcourseChime();
  }

  function onReset() {
    if (!active) return;
    seen = {};
    AW.saveJSON(STORAGE_KEY, null);
    markPage(page);
    completeShown = false;
    updateProgress();
    updateCompletion(false);
    AW.announce(liveEl, 'Timetable reset. Called ' + seenCount() + ' of ' + services.length + '.');
  }

  function buildChrome() {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.textContent = css;
      document.head.appendChild(styleEl);
    }

    // Footer inside the glass: "Page n of N" on the left, a larger clock on the right.
    footEl = AW.el('div', 'dm-foot');
    pageEl = AW.el('span', 'dm-page');
    clockEl = AW.el('span', 'dm-clock');
    clockEl.setAttribute('aria-hidden', 'true');
    footEl.appendChild(pageEl);
    footEl.appendChild(clockEl);
    screen.appendChild(footEl);

    // Special Notices page; the announcement line moves into it, and stop() puts it back.
    lineHome = { parent: line.parentNode, next: line.nextSibling };
    noticesEl = AW.el('div', 'dm-notices');
    var title = AW.el('p', 'dm-notices-title');
    title.textContent = (data && data.notice_title) || 'Special Notices';
    noticesEl.appendChild(title);
    noticesEl.appendChild(line);
    stage.appendChild(noticesEl);

    // Below the frame: chime and Reset, the called count with one pip per service, then the completion panel.
    afterEl = AW.el('div', 'dm-after');
    var bar = AW.el('div', 'dm-ctrlbar');
    chimeBtn = AW.el('button', 'dm-icon dm-chime');
    chimeBtn.type = 'button';
    chimeBtn.addEventListener('click', onChimeToggle);
    setChimeButton();
    resetBtn = AW.el('button', 'dm-icon dm-reset');
    resetBtn.type = 'button';
    resetBtn.innerHTML = icon('reset');
    resetBtn.setAttribute('aria-label', 'Reset board progress');
    resetBtn.addEventListener('click', onReset);
    calledEl = AW.el('span', 'dm-called');
    calledEl.appendChild(document.createTextNode(''));
    pipsEl = AW.el('span', 'dm-pips');
    pipsEl.setAttribute('aria-hidden', 'true');
    calledEl.appendChild(pipsEl);
    bar.appendChild(chimeBtn);
    bar.appendChild(resetBtn);
    bar.appendChild(calledEl);
    afterEl.appendChild(bar);

    doneEl = AW.el('div', 'dm-done');
    doneEl.hidden = true;
    doneEl.appendChild(AW.stamp(['ALL', 'CALLED']));
    var dt = AW.el('div', 'dm-done-text');
    var dh = AW.el('p', 'dm-done-title');
    dh.textContent = (data && data.completion_title) || 'Timetable complete';
    var dp = AW.el('p', 'dm-done-note');
    dp.textContent = (data && data.completion_note) || '';
    dt.appendChild(dh);
    dt.appendChild(dp);
    doneEl.appendChild(dt);
    afterEl.appendChild(doneEl);

    liveEl = AW.liveRegion();
    afterEl.appendChild(liveEl);
    board.parentNode.insertBefore(afterEl, board.nextSibling);
  }

  function begin() {
    if (!active || built) return;
    built = true;
    var saved = AW.loadJSON(STORAGE_KEY, {});
    seen = saved && saved.seen && typeof saved.seen === 'object' ? saved.seen : {};

    buildChrome();
    page = 0;
    renderPage();
    markPage(0);
    updateProgress();
    updateClock();
    completeShown = services.length > 1 && seenCount() === services.length;
    updateCompletion(false);
    clockEvery = setInterval(updateClock, 1000);

    board.tabIndex = 0;
    board.classList.add('is-enhanced');
    board.setAttribute('aria-label', 'Departure board. Click or press Enter for the next page, arrow keys to move between pages. Hover, focus or tap for special notices.');
    if (msgs.length) {
      line.textContent = msgs[0];
      line.hidden = false;
      n = 1;
    }

    pageEvery = setInterval(function () { step(false, 1); }, 8500);
    board.addEventListener('mouseenter', onIn);
    board.addEventListener('mouseleave', onOut);
    board.addEventListener('focus', onIn);
    board.addEventListener('blur', onOut);
    board.addEventListener('pointerdown', onBoardPointer);
    board.addEventListener('click', onBoardClick);
    board.addEventListener('keydown', onBoardKeydown);
    document.addEventListener('pointerdown', onDocPointer);
    every = setInterval(function () { show(); }, 180000);
  }

  function start() {
    if (active) return;
    active = true;
    built = false;
    chimeOn = !!(AW.sound && AW.sound('board'));
    paused = false;
    page = 0;
    n = 0;
    load().then(begin);
  }

  function stop() {
    active = false;
    built = false;
    chimeOn = false;
    paused = false;
    page = 0;
    n = 0;
    [every, pageEvery, clockEvery].forEach(function (t) { if (t) clearInterval(t); });
    every = pageEvery = clockEvery = null;
    hideNotice();
    if (forceTimer) clearTimeout(forceTimer);
    forceTimer = null;

    board.removeEventListener('mouseenter', onIn);
    board.removeEventListener('mouseleave', onOut);
    board.removeEventListener('focus', onIn);
    board.removeEventListener('blur', onOut);
    board.removeEventListener('pointerdown', onBoardPointer);
    board.removeEventListener('click', onBoardClick);
    board.removeEventListener('keydown', onBoardKeydown);
    document.removeEventListener('pointerdown', onDocPointer);

    if (lineHome && lineHome.parent) {
      lineHome.parent.insertBefore(line, lineHome.next && lineHome.next.parentNode === lineHome.parent ? lineHome.next : null);
    }
    lineHome = null;
    [noticesEl, footEl, afterEl, styleEl].forEach(function (node) {
      if (node && node.parentNode) node.parentNode.removeChild(node);
    });
    noticesEl = footEl = afterEl = styleEl = null;
    pageEl = clockEl = pipsEl = calledEl = chimeBtn = resetBtn = doneEl = liveEl = null;

    rowsEl.innerHTML = origRows;
    line.hidden = true;
    line.textContent = '';
    board.classList.remove('is-enhanced', 'is-dep-forced', 'is-notice-open');
    board.removeAttribute('tabindex');
    board.setAttribute('aria-label', origAriaLabel);

    if (audio) AW.audio.suspend();
  }

  start();
  if (AW && AW.egg) AW.egg('board', { start: start, stop: stop });
})();
