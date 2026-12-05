/* Departure board egg, styled like a UK station board: a special announcement box shown on hover, focus or tap, live UK clock bottom left, "Page n of N" bottom right, click/key service advance, Solari split-flap cycling, announcements, and Web Audio chime.
   Messages and services come from data/board.yaml (/board.json). Services the visitor calls up are saved in aw-board-progress,
   and calling every one completes the timetable. */
(function () {
  'use strict';
  var AW = window.AW;
  var board = document.querySelector('[data-board]');
  var line = board && board.querySelector('.dm-announce');
  var nextRow = board && board.querySelector('.dm-next');
  var nextDest = nextRow && nextRow.querySelector('.dm-dest');
  var nextTime = nextRow && nextRow.querySelector('.dm-time');
  if (!board || !line) return;

  var origDest = nextDest ? nextDest.textContent : '';
  var origTime = nextTime ? nextTime.textContent : '';
  var origAriaLabel = board.getAttribute('aria-label') || 'Departure board';

  var STORAGE_KEY = 'aw-board-progress';
  var data = null;
  var loadPromise = null;
  var msgs = [];
  var services = [{ dest: origDest || 'Next Opportunity', time: origTime || 'To be announced' }];
  var seen = {};
  var completeShown = false;

  var ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/:&-. ';

  var css =
    '.board-dm.is-enhanced{cursor:pointer}' +
    '.dm-foot{position:relative;z-index:1;display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:.7rem 0 0;padding-top:.55rem;border-top:1px solid color-mix(in srgb,var(--board-ink) 26%,transparent)}' +
    '.dm-clock{font-variant-numeric:tabular-nums;font-size:1.25rem;font-weight:700;letter-spacing:.08em;color:var(--board-ink);line-height:1}' +
    '.dm-page{display:flex;flex-direction:column;align-items:flex-end;gap:3px;font-size:.82rem;letter-spacing:.08em;white-space:nowrap}' +
    '.dm-pips{display:flex;gap:4px}' +
    '.dm-pip{width:5px;height:5px;border-radius:50%;border:1px solid color-mix(in srgb,var(--board-ink) 55%,transparent)}' +
    '.dm-pip.is-called{background:var(--board-ink);border-color:var(--board-ink)}' +
    '.dm-ctrls{display:flex;gap:8px;margin:0 auto}' +
    '.dm-icon{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;padding:0;color:#dcd7cb;cursor:pointer;border:1px solid #000;border-radius:6px;background:#17191b;box-shadow:0 1px 2px rgba(0,0,0,.45);transition:transform .08s ease,box-shadow .08s ease,background .08s ease}' +
    '.dm-icon svg{width:22px;height:22px;display:block}' +
    '.dm-icon:hover{background:#1e2124}' +
    '.dm-icon:active,.dm-icon[aria-pressed="true"]{transform:translateY(1px);background:#0b0c0d;box-shadow:inset 0 1px 3px rgba(0,0,0,.8)}' +
    '.dm-icon:focus-visible{outline:3px solid var(--focus);outline-offset:3px}' +
    /* Special announcement: sits between the departures and the footer. Its space is always reserved so nothing moves;
       it only shows on hover, keyboard focus or a tap. It stays in the accessibility tree (opacity, not visibility). */
    '.dm-notice{position:relative;z-index:1;margin:.7rem 0 0;padding-top:.5rem;border-top:1px solid rgba(255,255,255,.55);color:#fff;text-align:left;opacity:0;transition:opacity .18s ease}' +
    '@media(hover:hover){.board-dm.is-enhanced:hover .dm-notice{opacity:1}}' +
    '.board-dm.is-enhanced:focus-visible .dm-notice,.board-dm.is-enhanced:has(:focus-visible) .dm-notice,.board-dm.is-notice-open .dm-notice{opacity:1}' +
    '.dm-notice-lbl{display:block;margin:0 0 .2rem;font-size:.66rem;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#fff}' +
    '.board-dm.is-enhanced .dm-announce{margin:0;min-height:calc(2 * 1.4em);font-family:var(--body,var(--head));font-size:.78rem;font-weight:600;line-height:1.4;letter-spacing:.01em;text-transform:none;color:#fff;text-align:left}' +
    '.board-dm.is-enhanced .dm-announce[hidden]{display:block}' +
    '.dm-done{position:relative;z-index:1;--accent:var(--board-ink);display:flex;align-items:center;gap:12px;margin:.7rem 0 0;padding:.6rem .7rem;border:1px solid color-mix(in srgb,var(--board-ink) 45%,transparent);border-radius:6px;background:rgba(255,176,0,.07)}' +
    '.dm-done[hidden]{display:none}' +
    '.dm-done .awk-stamp{width:56px;height:56px;font-size:.54rem;border-width:2px}' +
    '.dm-done-text{flex:1;min-width:0}' +
    '.dm-done-title{margin:0 0 2px;font-size:.82rem;letter-spacing:.08em;color:var(--board-ink)}' +
    '.dm-done-note{margin:0;font-size:.74rem;letter-spacing:.03em;text-transform:none;font-weight:500;color:color-mix(in srgb,var(--board-ink) 80%,#fff);max-width:none}' +
    '@media(max-width:520px){.dm-clock{font-size:1.1rem}.dm-page{font-size:.76rem}.dm-ctrls{gap:6px}.board-dm.is-enhanced .dm-announce{min-height:calc(3 * 1.4em);font-size:.75rem}}' +
    '@media(prefers-reduced-motion:reduce){.dm-notice{transition:none}.dm-icon{transition:none}.dm-icon:active,.dm-icon[aria-pressed="true"]{transform:none}}' +
    '.board-dm.is-flap .sf-wrap{display:inline-flex;flex-wrap:wrap;gap:2px;vertical-align:baseline}' +
    '.board-dm.is-flap .sf-ch{position:relative;display:inline-block;min-width:.62em;text-align:center;padding:1px 2px;border-radius:2px;background:#1a1e22;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 1px 1px rgba(0,0,0,.6);line-height:1.15}' +
    '.board-dm.is-flap .sf-ch::after{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(0,0,0,.55);pointer-events:none}' +
    '.board-dm.is-flap .sf-ch.sf-sp{background:transparent;box-shadow:none;min-width:.35em}' +
    '.board-dm.is-flap .sf-ch.sf-sp::after{display:none}' +
    '.board-dm.is-flap .sf-ch.sf-flip{animation:sf-tick .11s ease-in-out}' +
    '@media(prefers-reduced-motion:reduce){.board-dm.is-flap .sf-ch.sf-flip{animation:none}}' +
    '@keyframes sf-tick{0%{transform:perspective(120px) rotateX(0deg)}50%{transform:perspective(120px) rotateX(-68deg);filter:brightness(.7)}100%{transform:perspective(120px) rotateX(0deg)}}';

  var styleEl = null;
  var footEl = null;
  var pageEl = null;
  var pipsEl = null;
  var clockEl = null;
  var chimeBtn = null;
  var resetBtn = null;
  var doneEl = null;
  var liveEl = null;
  var noticeEl = null;
  var noticeTimer = null;
  var lineHome = null;
  var built = false;

  var active = false;
  var chimeOn = false;
  var n = 0;
  var sIdx = 0;
  var paused = false;

  var every = null;
  var flapEvery = null;
  var clockEvery = null;
  var timers = [];

  var audio = null;
  var masterGain = null;
  var noiseBuffer = null;

  /* Audio comes from the shared egg kit: one context for every egg, with this egg's own level. */
  function ensureAudio() {
    if (!AW.audio.ensure()) return false;
    audio = AW.audio.ctx();
    noiseBuffer = AW.audio.noise();
    if (!masterGain) masterGain = AW.audio.bus(0.24);
    return true;
  }

  function withAudio(fn) {
    if (!ensureAudio()) return;
    AW.audio.run(fn);
  }

  function scheduleFlapTickAt(at, gainScale) {
    if (!audio || !masterGain || !noiseBuffer) return;
    var src = audio.createBufferSource();
    src.buffer = noiseBuffer;
    var bp = audio.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, at);
    bp.Q.value = 2.0;
    var ng = audio.createGain();
    ng.gain.setValueAtTime(0.001, at);
    ng.gain.linearRampToValueAtTime(0.24 * gainScale, at + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.001, at + 0.015);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(masterGain);
    src.start(at);
    src.stop(at + 0.02);
  }

  function playFlapBurst() {
    if (!chimeOn || !audio || audio.state !== 'running') return;
    var t = audio.currentTime;
    var count = (AW && AW.reducedMotion && AW.reducedMotion()) ? 1 : 6;
    for (var k = 0; k < count; k++) {
      scheduleFlapTickAt(t + k * 0.052, k === count - 1 ? 1.15 : 0.75);
    }
  }

  function playConcourseChime() {
    if (!chimeOn) return;
    withAudio(function () {
      if (!chimeOn || !audio || !masterGain) return;
      var t = audio.currentTime + 0.01;
      /* Original 3-tone British concourse triad (G4 - B4 - D5) */
      var tones = [392.0, 493.88, 587.33];
      tones.forEach(function (hz, idx) {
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
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(now);
    } catch (e) {
      return now.toTimeString().slice(0, 8);
    }
  }

  function updateClock() {
    if (clockEl) clockEl.textContent = formatUkTime();
  }

  function clearFlapTimers() {
    while (timers.length) clearTimeout(timers.pop());
  }

  function renderStatic(el, text) {
    if (!el) return;
    el.removeAttribute('aria-label');
    el.textContent = text;
  }

  function flapTo(el, target) {
    if (!el) return;
    if (AW && AW.reducedMotion && AW.reducedMotion()) {
      renderStatic(el, target);
      return;
    }
    var upper = target.toUpperCase();
    var prev = (el.getAttribute('aria-label') || el.textContent || '').toUpperCase();
    el.setAttribute('aria-label', target);
    el.textContent = '';
    var wrap = document.createElement('span');
    wrap.className = 'sf-wrap';
    wrap.setAttribute('aria-hidden', 'true');
    var spans = [];
    for (var i = 0; i < upper.length; i++) {
      var ch = document.createElement('span');
      ch.className = 'sf-ch' + (upper[i] === ' ' ? ' sf-sp' : '');
      ch.textContent = prev[i] && prev[i] !== ' ' ? prev[i] : (upper[i] === ' ' ? '\u00a0' : ALPHABET[(i * 7) % 26]);
      wrap.appendChild(ch);
      spans.push(ch);
    }
    el.appendChild(wrap);

    spans.forEach(function (sp, idx) {
      var goal = upper[idx];
      if (goal === ' ') { sp.textContent = '\u00a0'; return; }
      var steps = 3 + (idx % 4);
      var baseDelay = idx * 35;
      for (var k = 1; k <= steps; k++) {
        (function (step, isLast) {
          var id = setTimeout(function () {
            sp.textContent = isLast ? goal : ALPHABET[Math.floor(Math.random() * (ALPHABET.length - 1))];
            sp.classList.remove('sf-flip');
            void sp.offsetWidth;
            sp.classList.add('sf-flip');
          }, baseDelay + step * 65);
          timers.push(id);
        })(k, k === steps);
      }
    });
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
          (data.services || []).forEach(function (s) {
            if (s && s.dest) services.push({ dest: String(s.dest), time: String(s.time || '') });
          });
        });
    }
    return loadPromise;
  }

  function serviceKey(s) { return s.dest + '|' + s.time; }

  function seenCount() {
    var n = 0;
    services.forEach(function (s) { if (seen[serviceKey(s)]) n++; });
    return n;
  }

  function markSeen(idx) {
    var k = serviceKey(services[idx]);
    if (seen[k]) return false;
    seen[k] = Date.now();
    AW.saveJSON(STORAGE_KEY, { seen: seen });
    return true;
  }

  /* Footer: "Page n of N" for the service on show, with one small pip per service that has been called. */
  function updateServiceTag() {
    var called = 'Called ' + seenCount() + ' of ' + services.length;
    if (pageEl) pageEl.firstChild.textContent = 'Page ' + (sIdx + 1) + ' of ' + services.length;
    if (pipsEl) {
      pipsEl.textContent = '';
      services.forEach(function (sv) {
        pipsEl.appendChild(AW.el('span', 'dm-pip' + (seen[serviceKey(sv)] ? ' is-called' : '')));
      });
      pipsEl.title = called;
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

  function stepService(force, dir) {
    if (!active || (!force && paused) || !nextDest || !nextTime) return;
    clearFlapTimers();
    sIdx = (sIdx + (dir || 1) + services.length) % services.length;
    updateServiceTag();
    flapTo(nextDest, services[sIdx].dest);
    flapTo(nextTime, services[sIdx].time);
    if (chimeOn) {
      if (force) {
        withAudio(function () {
          playFlapBurst();
        });
      } else {
        playFlapBurst();
      }
    }
  }

  function show() {
    if (!active || !msgs.length) return;
    line.textContent = msgs[n++ % msgs.length];
    line.hidden = false;
    if (AW && AW.found) AW.found('board');
  }

  function advanceFromUser(dir) {
    if (!active || (AW && AW.serious && AW.serious())) return;
    stepService(true, dir);
    var isNew = markSeen(sIdx);
    updateServiceTag();
    show();
    if (chimeOn) {
      playConcourseChime();
    }
    var s = services[sIdx];
    AW.announce(liveEl, 'Next service: ' + s.dest + ', ' + s.time + '. Called ' + seenCount() + ' of ' + services.length + '.');
    if (isNew) updateCompletion(true);
  }

  function onIn() { paused = true; show(); }
  function onOut() { paused = false; }

  // Touch has no hover: a tap shows the special announcement for a few seconds, and a tap elsewhere hides it.
  function hideNotice() {
    if (noticeTimer) clearTimeout(noticeTimer);
    noticeTimer = null;
    board.classList.remove('is-notice-open');
  }
  function onBoardPointer(e) {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    board.classList.add('is-notice-open');
    if (noticeTimer) clearTimeout(noticeTimer);
    noticeTimer = setTimeout(hideNotice, 6000);
  }
  function onDocPointer(e) {
    if (board.classList.contains('is-notice-open') && !board.contains(e.target)) hideNotice();
  }

  function onBoardClick(e) {
    if (e.target && e.target.closest && e.target.closest('.dm-icon')) return;
    advanceFromUser(1);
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

  function onChimeToggle(e) {
    e.stopPropagation();
    if (!active) return;
    chimeOn = !chimeOn;
    AW.setSound('board', chimeOn);
    setChimeButton();
    if (chimeOn) {
      playConcourseChime();
    }
  }

  function onReset(e) {
    e.stopPropagation();
    if (!active) return;
    seen = {};
    AW.saveJSON(STORAGE_KEY, null);
    markSeen(sIdx);
    completeShown = false;
    updateServiceTag();
    updateCompletion(false);
    AW.announce(liveEl, 'Timetable reset. Called ' + seenCount() + ' of ' + services.length + '.');
  }

  function buildChrome() {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.textContent = css;
      document.head.appendChild(styleEl);
    }

    footEl = AW.el('div', 'dm-foot');

    clockEl = AW.el('span', 'dm-clock');
    clockEl.setAttribute('data-board-clock', '');
    clockEl.setAttribute('aria-hidden', 'true');

    pageEl = AW.el('span', 'dm-page');
    pageEl.appendChild(document.createElement('span'));
    pipsEl = AW.el('span', 'dm-pips');
    pipsEl.setAttribute('aria-hidden', 'true');
    pageEl.appendChild(pipsEl);

    var ctrls = AW.el('span', 'dm-ctrls');
    chimeBtn = AW.el('button', 'dm-icon dm-chime');
    chimeBtn.type = 'button';
    chimeBtn.addEventListener('click', onChimeToggle);
    setChimeButton();

    resetBtn = AW.el('button', 'dm-icon dm-reset');
    resetBtn.type = 'button';
    resetBtn.innerHTML = icon('reset');
    resetBtn.setAttribute('aria-label', 'Reset board progress');
    resetBtn.addEventListener('click', onReset);
    ctrls.appendChild(chimeBtn);
    ctrls.appendChild(resetBtn);

    footEl.appendChild(clockEl);
    footEl.appendChild(ctrls);
    footEl.appendChild(pageEl);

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

    liveEl = AW.liveRegion();

    // The announcement line moves into the special announcement box; stop() puts it back where the page had it.
    lineHome = { parent: line.parentNode, next: line.nextSibling };
    noticeEl = AW.el('div', 'dm-notice');
    var lbl = AW.el('span', 'dm-notice-lbl');
    lbl.textContent = (data && data.notice_label) || 'Special announcement';
    noticeEl.appendChild(lbl);
    noticeEl.appendChild(line);

    /* Order on the board: departures, the special announcement box, the clock and page footer, then the completion panel. */
    board.appendChild(noticeEl);
    board.appendChild(footEl);
    board.appendChild(doneEl);
    board.appendChild(liveEl);
  }

  function begin() {
    if (!active || built) return;
    built = true;
    var saved = AW.loadJSON(STORAGE_KEY, {});
    seen = saved && saved.seen && typeof saved.seen === 'object' ? saved.seen : {};

    buildChrome();
    markSeen(0);
    updateClock();
    updateServiceTag();
    completeShown = services.length > 1 && seenCount() === services.length;
    updateCompletion(false);
    clockEvery = setInterval(updateClock, 1000);

    board.tabIndex = 0;
    board.classList.add('is-enhanced');
    board.setAttribute('aria-label', 'Departure board. Click or press Enter for the next service, arrow keys to move between services.');

    var reduced = !!(AW && AW.reducedMotion && AW.reducedMotion());
    if (!reduced) board.classList.add('is-flap');
    if (msgs.length) {
      line.textContent = msgs[0];
      line.hidden = false;
      n = 1;
    }

    if (nextDest && nextTime) {
      flapTo(nextDest, services[0].dest);
      flapTo(nextTime, services[0].time);
      flapEvery = setInterval(function () { stepService(false); }, 8500);
    }

    board.addEventListener('mouseenter', onIn);
    board.addEventListener('mouseleave', onOut);
    board.addEventListener('focus', onIn);
    board.addEventListener('blur', onOut);
    board.addEventListener('click', onBoardClick);
    board.addEventListener('keydown', onBoardKeydown);
    board.addEventListener('pointerdown', onBoardPointer);
    document.addEventListener('pointerdown', onDocPointer);
    every = setInterval(function () { show(); }, 180000);
  }

  function start() {
    if (active) return;
    active = true;
    built = false;
    chimeOn = !!(AW.sound && AW.sound('board'));
    paused = false;
    sIdx = 0;
    n = 0;
    load().then(begin);
  }

  function stop() {
    active = false;
    built = false;
    chimeOn = false;
    paused = false;
    sIdx = 0;
    n = 0;
    clearInterval(every);
    clearInterval(flapEvery);
    clearInterval(clockEvery);
    clearFlapTimers();
    every = null;
    flapEvery = null;
    clockEvery = null;

    board.removeEventListener('mouseenter', onIn);
    board.removeEventListener('mouseleave', onOut);
    board.removeEventListener('focus', onIn);
    board.removeEventListener('blur', onOut);
    board.removeEventListener('click', onBoardClick);
    board.removeEventListener('keydown', onBoardKeydown);
    board.removeEventListener('pointerdown', onBoardPointer);
    document.removeEventListener('pointerdown', onDocPointer);
    hideNotice();
    if (chimeBtn) chimeBtn.removeEventListener('click', onChimeToggle);
    if (resetBtn) resetBtn.removeEventListener('click', onReset);

    if (lineHome && lineHome.parent) lineHome.parent.insertBefore(line, lineHome.next && lineHome.next.parentNode === lineHome.parent ? lineHome.next : null);
    lineHome = null;
    [noticeEl, footEl, doneEl, liveEl, styleEl].forEach(function (node) {
      if (node && node.parentNode) node.parentNode.removeChild(node);
    });
    noticeEl = null;
    footEl = null;
    pageEl = null;
    pipsEl = null;
    clockEl = null;
    chimeBtn = null;
    resetBtn = null;
    doneEl = null;
    liveEl = null;
    styleEl = null;

    line.hidden = true;
    line.textContent = '';
    board.classList.remove('is-flap', 'is-enhanced');
    board.removeAttribute('tabindex');
    board.setAttribute('aria-label', origAriaLabel);
    renderStatic(nextDest, origDest);
    renderStatic(nextTime, origTime);

    if (audio) AW.audio.suspend();
  }

  start();
  if (AW && AW.egg) AW.egg('board', { start: start, stop: stop });
})();
