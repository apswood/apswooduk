/* The signal box egg: a four-aspect colour-light signal on the career line.
   Aspects and captions come from data/signal.yaml (/signal.json). Click, Enter, Space or the arrow keys change the aspect.
   Aspects seen are saved in aw-signal-progress, and seeing every one sets the line clear. */
(function () {
  'use strict';
  var AW = window.AW;
  var btn = document.querySelector('[data-signal]');
  var cap = document.querySelector('[data-signal-cap]');
  var box = btn && btn.parentNode;
  if (!btn || !cap || !box) return;

  var css =
    '.signal-box.is-sig-ready{display:grid;grid-template-columns:56px minmax(0,1fr);column-gap:14px;row-gap:4px;align-items:start;max-width:460px}' +
    '.signal-box.is-sig-ready .signal{grid-column:1;grid-row:1 / span 4;position:relative;padding:4px;border-radius:8px;transition:transform .12s ease}' +
    '.signal-box.is-sig-ready .signal:active{transform:scale(.97)}' +
    '.signal-box.is-sig-ready .signal svg{filter:drop-shadow(0 3px 6px rgba(0,0,0,.28))}' +
    '.signal-box.is-sig-ready .lamp{transition:fill .18s ease,filter .22s ease}' +
    '.signal-box.is-sig-ready .signal[data-aspect="red"] .lamp-r{fill:#ff3b30;filter:drop-shadow(0 0 4px rgba(255,59,48,.95)) drop-shadow(0 0 11px rgba(255,59,48,.7))}' +
    '.signal-box.is-sig-ready .signal[data-aspect="yellow"] .lamp-y1,' +
    '.signal-box.is-sig-ready .signal[data-aspect="double"] .lamp-y1,' +
    '.signal-box.is-sig-ready .signal[data-aspect="double"] .lamp-y2{fill:#ffcc00;filter:drop-shadow(0 0 4px rgba(255,204,0,.95)) drop-shadow(0 0 11px rgba(255,204,0,.65))}' +
    '.signal-box.is-sig-ready .signal[data-aspect="green"] .lamp-g{fill:#34c759;filter:drop-shadow(0 0 4px rgba(52,199,89,.95)) drop-shadow(0 0 12px rgba(52,199,89,.75))}' +
    '.sig-head{grid-column:2;display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin-top:2px}' +
    '.sig-badge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:4px;font-family:var(--head);font-size:.72rem;font-weight:700;letter-spacing:.07em;line-height:1.3;border:1px solid transparent}' +
    '.sig-badge[data-aspect="red"]{background:#991b1b;color:#fef2f2;border-color:#ef4444}' +
    '.sig-badge[data-aspect="yellow"],.sig-badge[data-aspect="double"]{background:#78350f;color:#fef3c7;border-color:#f59e0b}' +
    '.sig-badge[data-aspect="green"]{background:#14532d;color:#dcfce7;border-color:#22c55e}' +
    '.sig-step{font-family:var(--mono);font-size:.72rem;font-weight:600;color:var(--ink);background:var(--surface);border:1px solid color-mix(in srgb,var(--muted) 42%,transparent);border-radius:4px;padding:2px 7px;line-height:1.3;letter-spacing:.03em}' +
    '.sig-snd{margin-left:auto;font-family:var(--head);font-size:.72rem;font-weight:600;padding:2px 9px;min-height:24px;border-radius:999px;border:1px solid color-mix(in srgb,var(--muted) 55%,transparent);background:var(--surface);color:var(--ink);cursor:pointer;line-height:1.2}' +
    '.sig-snd:hover{border-color:var(--ink)}' +
    '.sig-snd[aria-pressed="true"]{background:var(--ink);color:var(--bg);border-color:var(--ink)}' +
    '.sig-snd:focus-visible{outline:3px solid var(--focus);outline-offset:2px}' +
    '.sig-snd.sig-reset{margin-left:0}' +
    '.signal-box.is-sig-ready .signal:focus-visible{outline:3px solid var(--focus);outline-offset:2px}' +
    '.sig-done{grid-column:2;display:flex;align-items:center;gap:12px;margin:6px 0 0;padding:8px 10px;border:2px solid var(--accent);border-radius:8px;background:var(--surface)}' +
    '.sig-done[hidden]{display:none}' +
    '.sig-done .awk-stamp{width:56px;height:56px;font-size:.54rem}' +
    '.sig-done-text{flex:1;min-width:0}' +
    '.sig-done-title{margin:0 0 2px;font-family:var(--head);font-weight:600;font-size:.95rem;color:var(--ink)}' +
    '.sig-done-note{margin:0;font-size:.84rem;line-height:1.4;color:var(--ink);max-width:none}' +
    '@media(max-width:520px){.signal-box.is-sig-ready{grid-template-columns:48px minmax(0,1fr);column-gap:10px}.sig-snd{margin-left:0}.sig-done{flex-direction:column;align-items:flex-start}}' +
    '.signal-box.is-sig-ready .signal-cap{grid-column:2;margin:2px 0 0;min-height:0;font-size:.94rem;line-height:1.45;color:var(--ink)}' +
    '.sig-note{grid-column:2;margin:0;font-size:.82rem;line-height:1.4;color:var(--muted)}' +
    '.sig-proceed-wrap{grid-column:2;margin:4px 0 0}' +
    '.sig-proceed{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:6px;font-family:var(--head);font-size:.86rem;font-weight:600;letter-spacing:.02em;text-decoration:none;background:#14532d;color:#dcfce7;border:1px solid #34c759;box-shadow:0 0 12px rgba(52,199,89,.35),inset 0 1px 0 rgba(255,255,255,.18);transition:box-shadow .2s ease,transform .15s ease,background-color .2s ease}' +
    '.sig-proceed:hover{background:#166534;box-shadow:0 0 18px rgba(52,199,89,.55),inset 0 1px 0 rgba(255,255,255,.25);transform:translateY(-1px);text-decoration:none}' +
    '.sig-proceed:focus-visible{outline:3px solid var(--focus);outline-offset:2px}' +
    '.signal-box.is-reduced .signal,.signal-box.is-reduced .lamp,.signal-box.is-reduced .sig-proceed{transition:none;transform:none}' +
    '@media(prefers-reduced-motion:reduce){.signal-box.is-sig-ready .signal,.signal-box.is-sig-ready .lamp,.sig-proceed{transition:none;transform:none}}';

  var STORAGE_KEY = 'aw-signal-progress';
  var LAMPS = ['red', 'yellow', 'double', 'green'];
  var FALLBACK = [
    { k: 'red', name: 'red', badge: 'DANGER' },
    { k: 'yellow', name: 'single yellow', badge: 'CAUTION' },
    { k: 'double', name: 'double yellow', badge: 'PRELIMINARY CAUTION' },
    { k: 'green', name: 'green', badge: 'CLEAR' }
  ];
  var aspects = FALLBACK;
  var data = null;
  var loadPromise = null;
  var seen = {};
  var built = false;
  var seenEl = null;
  var resetBtn = null;
  var doneEl = null;
  var liveEl = null;
  var i = 0;
  var steps = 1;
  var active = false;
  var soundOn = false;

  var styleEl = null;
  var headEl = null;
  var badgeEl = null;
  var stepEl = null;
  var sndBtn = null;
  var noteEl = null;
  var proceedWrap = null;
  var proceedLink = null;

  var audio = null;
  var masterGain = null;
  var noiseBuffer = null;

  /* Audio comes from the shared egg kit: one context for every egg, with this egg's own level. */
  function ensureAudio() {
    if (!AW.audio.ensure()) return false;
    audio = AW.audio.ctx();
    noiseBuffer = AW.audio.noise();
    if (!masterGain) masterGain = AW.audio.bus(0.28);
    return true;
  }

  function withAudio(fn) {
    if (!ensureAudio()) return;
    AW.audio.run(fn);
  }

  function playRelayClick(aspectKey) {
    if (!soundOn) return;
    withAudio(function () {
      if (!soundOn || !audio || !masterGain) return;
      var t = audio.currentTime;

      if (noiseBuffer) {
        var src = audio.createBufferSource();
        src.buffer = noiseBuffer;
        var bp = audio.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(aspectKey === 'green' ? 2200 : 1750, t);
        bp.Q.value = 2.4;
        var ng = audio.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(0.45, t + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(masterGain);
        src.start(t);
        src.stop(t + 0.03);
      }

      var coil = audio.createOscillator();
      var cg = audio.createGain();
      coil.type = 'triangle';
      coil.frequency.setValueAtTime(aspectKey === 'green' ? 240 : 185, t);
      coil.frequency.exponentialRampToValueAtTime(75, t + 0.032);
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(0.32, t + 0.004);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.036);
      coil.connect(cg);
      cg.connect(masterGain);
      coil.start(t);
      coil.stop(t + 0.042);
    });
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function load() {
    if (!loadPromise) {
      loadPromise = fetch('/signal.json')
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .catch(function () { return {}; })
        .then(function (d) {
          data = d || {};
          var list = (data.aspects || []).filter(function (a) { return a && LAMPS.indexOf(a.k) >= 0; });
          aspects = list.length ? list : FALLBACK;
        });
    }
    return loadPromise;
  }

  function seenCount() {
    var c = 0;
    aspects.forEach(function (a) { if (seen[a.k]) c++; });
    return c;
  }

  function isComplete() {
    return aspects.length > 0 && seenCount() === aspects.length;
  }

  function markSeen(k) {
    if (seen[k]) return false;
    seen[k] = Date.now();
    AW.saveJSON(STORAGE_KEY, { seen: seen });
    return true;
  }

  function updateCompletion(announceIt) {
    var done = isComplete();
    if (doneEl) doneEl.hidden = !done;
    if (AW.complete) AW.complete('signal', done);
    if (done && announceIt) {
      AW.announce(liveEl, ((data && data.completion_title) || 'Line clear') + '. ' + ((data && data.completion_note) || ''));
    }
  }

  function show(recordFound) {
    var a = aspects[i];
    btn.dataset.aspect = a.k;
    btn.setAttribute('aria-label', 'Signal showing ' + a.name + ' (' + a.badge + '). Activate or use the arrow keys to change the aspect.');

    if (badgeEl) {
      badgeEl.textContent = a.badge;
      badgeEl.dataset.aspect = a.k;
    }
    if (stepEl) {
      stepEl.textContent = 'STEP ' + pad2(steps) + ' · ' + (i + 1) + '/' + aspects.length;
    }
    if (seenEl) {
      seenEl.textContent = 'Seen ' + seenCount() + '/' + aspects.length;
    }
    cap.textContent = a.cap || '';
    if (noteEl) {
      noteEl.textContent = a.note || '';
    }
    if (proceedWrap && proceedLink) {
      if (a.link_text && a.link_href) {
        proceedLink.textContent = a.link_text;
        proceedLink.href = a.link_href;
        proceedWrap.hidden = false;
      } else {
        proceedWrap.hidden = true;
      }
    }
    if (recordFound && a.k === 'green' && AW && AW.found) {
      AW.found('signal');
    }
  }

  function change(dir) {
    if (!active || (AW && AW.serious && AW.serious())) return;
    i = (i + dir + aspects.length) % aspects.length;
    steps += 1;
    var isNew = markSeen(aspects[i].k);
    show(true);
    playRelayClick(aspects[i].k);
    if (isNew) updateCompletion(true);
  }

  function onSignalClick() {
    change(1);
  }

  function onSignalKey(e) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      change(1);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      change(-1);
    }
  }

  function onSoundToggle() {
    if (!active) return;
    soundOn = !soundOn;
    AW.setSound('signal', soundOn);
    if (sndBtn) {
      sndBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      sndBtn.textContent = 'Click: ' + (soundOn ? 'on' : 'off');
    }
    if (soundOn) {
      playRelayClick(aspects[i].k);
    }
  }

  function onReset() {
    if (!active) return;
    seen = {};
    AW.saveJSON(STORAGE_KEY, null);
    i = 0;
    steps = 1;
    markSeen(aspects[0].k);
    show(false);
    updateCompletion(false);
    AW.announce(liveEl, 'Signal reset to ' + aspects[0].name + '. Seen ' + seenCount() + ' of ' + aspects.length + ' aspects.');
  }

  function smallBtn(text, label, fn) {
    var b = AW.el('button', 'sig-snd');
    b.type = 'button';
    b.textContent = text;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', fn);
    return b;
  }

  function buildUi() {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.textContent = css;
      document.head.appendChild(styleEl);
    }
    box.classList.add('is-sig-ready');
    box.classList.toggle('is-reduced', !!(AW && AW.reducedMotion && AW.reducedMotion()));

    headEl = AW.el('div', 'sig-head');
    badgeEl = AW.el('span', 'sig-badge');
    stepEl = AW.el('span', 'sig-step');
    stepEl.setAttribute('aria-label', 'Mechanical aspect step counter');
    seenEl = AW.el('span', 'sig-step sig-seen');

    sndBtn = smallBtn('Click: ' + (soundOn ? 'on' : 'off'), 'Toggle signal relay click sound', onSoundToggle);
    sndBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    resetBtn = smallBtn('Reset', 'Reset the signal and the aspects you have seen', onReset);
    resetBtn.classList.add('sig-reset');

    headEl.appendChild(badgeEl);
    headEl.appendChild(stepEl);
    headEl.appendChild(seenEl);
    headEl.appendChild(sndBtn);
    headEl.appendChild(resetBtn);

    noteEl = AW.el('p', 'sig-note');

    proceedWrap = AW.el('p', 'sig-proceed-wrap');
    proceedWrap.hidden = true;
    proceedLink = AW.el('a', 'sig-proceed');
    proceedLink.href = '/status/';
    proceedWrap.appendChild(proceedLink);

    doneEl = AW.el('div', 'sig-done');
    doneEl.hidden = true;
    doneEl.appendChild(AW.stamp(['LINE', 'CLEAR']));
    var dt = AW.el('div', 'sig-done-text');
    var dh = AW.el('p', 'sig-done-title');
    dh.textContent = (data && data.completion_title) || 'Line clear';
    var dp = AW.el('p', 'sig-done-note');
    dp.textContent = (data && data.completion_note) || '';
    dt.appendChild(dh);
    dt.appendChild(dp);
    doneEl.appendChild(dt);

    liveEl = AW.liveRegion();

    box.insertBefore(headEl, cap);
    var after = cap;
    [noteEl, proceedWrap, doneEl, liveEl].forEach(function (node) {
      if (after.nextSibling) box.insertBefore(node, after.nextSibling);
      else box.appendChild(node);
      after = node;
    });
  }

  function begin() {
    if (!active || built) return;
    built = true;
    var saved = AW.loadJSON(STORAGE_KEY, {});
    seen = saved && saved.seen && typeof saved.seen === 'object' ? saved.seen : {};
    i = 0;
    steps = 1;
    markSeen(aspects[0].k);
    buildUi();
    btn.hidden = false;
    btn.addEventListener('click', onSignalClick);
    btn.addEventListener('keydown', onSignalKey);
    show(false);
    updateCompletion(false);
  }

  function start() {
    if (active) return;
    active = true;
    built = false;
    soundOn = !!(AW.sound && AW.sound('signal'));
    load().then(begin);
  }

  function stop() {
    active = false;
    built = false;
    soundOn = false;
    i = 0;
    steps = 1;
    btn.removeEventListener('click', onSignalClick);
    btn.removeEventListener('keydown', onSignalKey);
    if (sndBtn) sndBtn.removeEventListener('click', onSoundToggle);
    if (resetBtn) resetBtn.removeEventListener('click', onReset);
    [headEl, noteEl, proceedWrap, doneEl, liveEl, styleEl].forEach(function (node) {
      if (node && node.parentNode) node.parentNode.removeChild(node);
    });
    headEl = null;
    badgeEl = null;
    stepEl = null;
    seenEl = null;
    sndBtn = null;
    resetBtn = null;
    noteEl = null;
    proceedWrap = null;
    proceedLink = null;
    doneEl = null;
    liveEl = null;
    styleEl = null;
    box.classList.remove('is-sig-ready', 'is-reduced');
    btn.hidden = true;
    btn.dataset.aspect = 'red';
    btn.setAttribute('aria-label', 'Signal showing red. Activate to change the aspect.');
    cap.textContent = '';
    if (audio) AW.audio.suspend();
  }

  start();
  if (AW && AW.egg) AW.egg('signal', { start: start, stop: stop });
})();
