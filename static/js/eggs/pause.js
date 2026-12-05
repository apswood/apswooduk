/* The awkward pause. Once per session, on first opening Contact. Never with reduced motion or with Easter Egg mode off.
   Playing through to the last line marks the egg complete. */
(function () {
  'use strict';
  var el = document.querySelector('[data-pause]');
  if (!el) return;
  var timer1 = null, timer2 = null, styled = false;
  var seen = false;
  try { seen = sessionStorage.getItem('aw-pause') === '1'; } catch (e) {}

  function injectStyles() {
    if (styled) return;
    styled = true;
    var st = document.createElement('style');
    st.textContent =
      '.aw-pause-dots{display:inline-flex;gap:3px;align-items:center;letter-spacing:.08em}' +
      '.aw-pause-dot{display:inline-block;opacity:.22;animation:awPauseDot 1.35s ease-in-out infinite}' +
      '.aw-pause-dot:nth-child(2){animation-delay:.22s}' +
      '.aw-pause-dot:nth-child(3){animation-delay:.44s}' +
      '.aw-pause-main{display:block;color:var(--ink)}' +
      '.aw-pause-beat{display:block;margin-top:.35em;font-family:var(--body);font-size:.94rem;color:var(--muted);animation:awPauseBeat .45s ease-out both}' +
      '@keyframes awPauseDot{0%,80%,100%{opacity:.22;transform:translateY(0)}40%{opacity:1;transform:translateY(-2px)}}' +
      '@keyframes awPauseBeat{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:translateY(0)}}' +
      '@media(prefers-reduced-motion:reduce){.aw-pause-dot,.aw-pause-beat{animation:none;opacity:1}}';
    document.head.appendChild(st);
  }

  function showWaitingDots() {
    el.innerHTML = '';
    var wrap = document.createElement('span');
    wrap.className = 'aw-pause-dots';
    wrap.setAttribute('aria-label', '…');
    for (var i = 0; i < 3; i++) {
      var dot = document.createElement('span');
      dot.className = 'aw-pause-dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = '.';
      wrap.appendChild(dot);
    }
    el.appendChild(wrap);
  }

  function start() {
    if (seen || AW.reducedMotion() || AW.serious()) return;
    injectStyles();
    try { sessionStorage.setItem('aw-pause', '1'); } catch (e) {}
    seen = true;
    el.hidden = false;
    showWaitingDots();

    timer1 = setTimeout(function () {
      if (AW.serious() || AW.reducedMotion()) return;
      el.innerHTML = '';
      var main = document.createElement('span');
      main.className = 'aw-pause-main';
      main.textContent = 'Sorry. I wanted to see if you would fill the silence.';
      el.appendChild(main);
      AW.found('pause');

      timer2 = setTimeout(function () {
        if (AW.serious() || AW.reducedMotion()) return;
        var beat = document.createElement('span');
        beat.className = 'aw-pause-beat';
        beat.textContent = 'Still here? Good. Most people leave by now.';
        el.appendChild(beat);
        if (AW.complete) AW.complete('pause');
      }, 6000);
    }, 3000);
  }

  function stop() {
    clearTimeout(timer1);
    clearTimeout(timer2);
    timer1 = null;
    timer2 = null;
    el.hidden = true;
    el.textContent = '';
  }

  start();
  AW.egg('pause', { start: start, stop: stop });
})();
