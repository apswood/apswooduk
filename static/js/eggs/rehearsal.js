/* The rehearsal: "Run it again" changes one tiny detail each time. From Take 5 onwards, we are over-prepared.
   The take count is saved in aw-rehearsal-progress and replayed on return. Once every pen, weather and chair
   has been tried, the rehearsal is a wrap (completion stamp). Reset goes back to Take 01. */
(function () {
  'use strict';
  var root = document.querySelector('[data-egg-page="rehearsal"]');
  if (!root) return;
  var reh = root.querySelector('.rehearsal');
  var flow = root.querySelector('.flow');
  var btn = root.querySelector('[data-rerun]');
  var resetBtn = root.querySelector('[data-rereset]');
  var msg = root.querySelector('[data-run-msg]');
  var d = JSON.parse(document.getElementById('rehearsal-details').textContent);
  var order = ['pen', 'weather', 'chair'];
  var idx = { pen: 0, weather: 0, chair: 0 };
  var runs = 0;
  var bound = false;
  var styled = false;
  var flashTimer = null;
  var slate = null, takeVal = null, propVal = null, stamp = null;
  var contBox = null, contList = null;
  var doneEl = null;
  var restored = false;
  var STORAGE_KEY = 'aw-rehearsal-progress';
  var MAX_RUNS = 500;
  var seenV = {};

  function baselineSeen() {
    seenV = {};
    order.forEach(function (k) { seenV[k] = { 0: 1 }; });
  }
  baselineSeen();

  function allSeen() {
    return order.every(function (k) {
      return d[k].every(function (_, i) { return seenV[k][i]; });
    });
  }

  function doneTitle() { return root.dataset.doneTitle || "That's a wrap"; }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function injectStyles() {
    if (styled) return;
    styled = true;
    var st = document.createElement('style');
    st.textContent =
      '.aw-slate{margin:1.1rem 0 1.35rem;border:1px solid color-mix(in srgb,var(--muted) 42%,transparent);border-radius:8px;overflow:hidden;' +
      'background:var(--surface);box-shadow:0 2px 10px rgba(11,19,43,.07);max-width:68ch}' +
      '.aw-slate-bar{height:12px;background:repeating-linear-gradient(-55deg,var(--ink) 0 12px,var(--bg) 12px 24px);border-bottom:1px solid color-mix(in srgb,var(--muted) 42%,transparent)}' +
      '.aw-slate-body{display:flex;flex-wrap:wrap;align-items:center;gap:10px 20px;padding:10px 14px}' +
      '.aw-slate-cell{display:flex;flex-direction:column;gap:1px}' +
      '.aw-slate-lbl{font-family:var(--mono);font-size:.66rem;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}' +
      '.aw-slate-val{font-family:var(--head);font-weight:600;font-size:1rem;letter-spacing:.04em;color:var(--ink)}' +
      '.aw-slate-take{font-family:var(--mono);font-size:1.05rem;color:var(--accent)}' +
      '.aw-slate-stamp{margin-left:auto;font-family:var(--mono);font-size:.76rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;' +
      'color:#b42318;border:2px solid #b42318;border-radius:4px;padding:3px 9px;transform:rotate(-3.5deg)}' +
      '[data-detail]{padding:1px 5px;border-radius:4px;border-bottom:1.5px dashed color-mix(in srgb,var(--accent) 55%,transparent);' +
      'background:color-mix(in srgb,var(--accent) 8%,transparent);transition:background-color .25s,color .25s}' +
      '[data-detail].aw-prop-flash{background:var(--accent);color:var(--accent-ink);border-bottom-color:transparent}' +
      '@keyframes awPropFlash{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--accent) 55%,transparent)}50%{box-shadow:0 0 0 5px color-mix(in srgb,var(--accent) 22%,transparent)}100%{box-shadow:0 0 0 0 transparent}}' +
      '@media(prefers-reduced-motion:no-preference){[data-detail].aw-prop-flash{animation:awPropFlash .85s ease-out}}' +
      '.aw-continuity{margin:1.1rem 0 0;padding:12px 15px;border-radius:8px;background:var(--surface);border:1px solid color-mix(in srgb,var(--muted) 30%,transparent);max-width:68ch}' +
      '.aw-cont-head{margin:0 0 .5rem;font-family:var(--mono);font-size:.76rem;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--muted)}' +
      '.aw-cont-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px;max-height:190px;overflow-y:auto;font-family:var(--mono);font-size:.82rem;line-height:1.45}' +
      '.aw-cont-list li{display:flex;flex-wrap:wrap;gap:6px;max-width:none;color:var(--ink)}' +
      '.aw-cont-take{color:var(--accent);font-weight:600;flex:none}' +
      '.aw-cont-note{color:var(--muted)}' +
      '@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .aw-slate{box-shadow:0 3px 12px rgba(0,0,0,.35)}:root:not([data-theme="light"]) .aw-slate-stamp{color:#ff7b72;border-color:#ff7b72}}' +
      ':root[data-theme="dark"] .aw-slate{box-shadow:0 3px 12px rgba(0,0,0,.35)}' +
      ':root[data-theme="dark"] .aw-slate-stamp{color:#ff7b72;border-color:#ff7b72}' +
      '.aw-reh-done{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin:1rem 0 0;padding:12px 14px;border-radius:8px;border:2px solid var(--accent);background:color-mix(in srgb,var(--accent) 10%,var(--surface));max-width:68ch}' +
      '.aw-reh-done[hidden]{display:none}' +
      '.aw-reh-done-text{flex:1;min-width:min(100%,200px)}' +
      '.aw-reh-done-title{margin:0 0 2px;font-family:var(--head);font-weight:600;font-size:1.02rem;color:var(--accent);max-width:none}' +
      '.aw-reh-done-note{margin:0;font-size:.92rem;color:var(--ink);max-width:none}' +
      '@media(max-width:520px){.aw-slate-body{gap:8px 14px;padding:9px 12px}.aw-slate-stamp{margin-left:0}}' +
      '@media(prefers-reduced-motion:reduce){[data-detail]{transition:none}[data-detail].aw-prop-flash{animation:none}.aw-slate-stamp{transform:none}}';
    document.head.appendChild(st);
  }

  function ensureUi() {
    if (slate) return;
    slate = document.createElement('div');
    slate.className = 'aw-slate';
    slate.setAttribute('aria-label', 'Rehearsal clapper slate');

    var bar = document.createElement('div');
    bar.className = 'aw-slate-bar';
    bar.setAttribute('aria-hidden', 'true');
    slate.appendChild(bar);

    var body = document.createElement('div');
    body.className = 'aw-slate-body';

    var c1 = document.createElement('div');
    c1.className = 'aw-slate-cell';
    c1.innerHTML = '<span class="aw-slate-lbl">Production</span><span class="aw-slate-val">INTERVIEW</span>';

    var c2 = document.createElement('div');
    c2.className = 'aw-slate-cell';
    var tLbl = document.createElement('span');
    tLbl.className = 'aw-slate-lbl';
    tLbl.textContent = 'Slate';
    takeVal = document.createElement('span');
    takeVal.className = 'aw-slate-val aw-slate-take';
    takeVal.textContent = 'TAKE 01';
    c2.appendChild(tLbl);
    c2.appendChild(takeVal);

    var c3 = document.createElement('div');
    c3.className = 'aw-slate-cell';
    var pLbl = document.createElement('span');
    pLbl.className = 'aw-slate-lbl';
    pLbl.textContent = 'Continuity';
    propVal = document.createElement('span');
    propVal.className = 'aw-slate-val';
    propVal.textContent = 'BASELINE';
    c3.appendChild(pLbl);
    c3.appendChild(propVal);

    stamp = document.createElement('span');
    stamp.className = 'aw-slate-stamp';
    stamp.textContent = 'OVER-PREPARED';
    stamp.hidden = true;

    body.appendChild(c1);
    body.appendChild(c2);
    body.appendChild(c3);
    body.appendChild(stamp);
    slate.appendChild(body);
    if (reh && flow) reh.insertBefore(slate, flow);

    contBox = document.createElement('section');
    contBox.className = 'aw-continuity';
    contBox.setAttribute('aria-label', 'Continuity log');
    var ch = document.createElement('p');
    ch.className = 'aw-cont-head';
    ch.textContent = 'Continuity log';
    contList = document.createElement('ol');
    contList.className = 'aw-cont-list';
    var baseLi = document.createElement('li');
    var bTake = document.createElement('span');
    bTake.className = 'aw-cont-take';
    bTake.textContent = 'TAKE 01';
    var bNote = document.createElement('span');
    bNote.className = 'aw-cont-note';
    bNote.textContent = 'Baseline: pen (' + d.pen[0] + '), weather (' + d.weather[0] + '), chair (' + d.chair[0] + ').';
    baseLi.appendChild(bTake);
    baseLi.appendChild(bNote);
    contList.appendChild(baseLi);
    contBox.appendChild(ch);
    contBox.appendChild(contList);
    if (reh) reh.appendChild(contBox);

    doneEl = document.createElement('div');
    doneEl.className = 'aw-reh-done';
    doneEl.hidden = true;
    doneEl.appendChild(AW.stamp(["THAT'S", 'A WRAP']));
    var dt = document.createElement('div');
    dt.className = 'aw-reh-done-text';
    var dtt = document.createElement('p');
    dtt.className = 'aw-reh-done-title';
    dtt.textContent = doneTitle();
    var dtn = document.createElement('p');
    dtn.className = 'aw-reh-done-note';
    dtn.textContent = root.dataset.doneNote || '';
    dt.appendChild(dtt);
    dt.appendChild(dtn);
    doneEl.appendChild(dt);
    var row = btn.parentNode;
    if (row && row.parentNode) row.parentNode.insertBefore(doneEl, row.nextSibling);
  }

  function renderDone() {
    var done = allSeen();
    if (doneEl) doneEl.hidden = !done;
    if (AW.complete) AW.complete('rehearsal', done);
    if (resetBtn) resetBtn.disabled = runs === 0;
  }

  function saveProgress() {
    AW.saveJSON(STORAGE_KEY, runs ? { runs: runs } : null);
  }

  function flashProp(k) {
    clearTimeout(flashTimer);
    root.querySelectorAll('[data-detail]').forEach(function (s) { s.classList.remove('aw-prop-flash'); });
    var targets = root.querySelectorAll('[data-detail="' + k + '"]');
    targets.forEach(function (s) {
      if (!AW.reducedMotion()) void s.offsetWidth;
      s.classList.add('aw-prop-flash');
    });
    flashTimer = setTimeout(function () {
      targets.forEach(function (s) { s.classList.remove('aw-prop-flash'); });
    }, 1050);
  }

  /* One take. silent replays a saved take without the flash. Returns what changed. */
  function step(silent) {
    runs++;
    var take = runs + 1;
    var k = order[(runs - 1) % order.length];
    var prevVal = d[k][idx[k]];
    idx[k] = (idx[k] + 1) % d[k].length;
    var nextVal = d[k][idx[k]];
    seenV[k][idx[k]] = 1;

    root.querySelectorAll('[data-detail="' + k + '"]').forEach(function (s) { s.textContent = nextVal; });
    if (!silent) flashProp(k);

    if (takeVal) takeVal.textContent = 'TAKE ' + pad(take);
    if (propVal) propVal.textContent = k.toUpperCase() + ' SHIFT';
    if (stamp) stamp.hidden = take < 5;

    if (contList) {
      var li = document.createElement('li');
      var tSpan = document.createElement('span');
      tSpan.className = 'aw-cont-take';
      tSpan.textContent = 'TAKE ' + pad(take);
      var note = document.createElement('span');
      note.textContent = k + ': "' + prevVal + '" -> "' + nextVal + '"' + (take === 5 ? ' (over-prepared)' : '');
      li.appendChild(tSpan);
      li.appendChild(note);
      contList.appendChild(li);
      contList.scrollTop = contList.scrollHeight;
    }
    return { take: take, k: k, nextVal: nextVal };
  }

  function run() {
    if (runs >= MAX_RUNS) return;
    var wasDone = allSeen();
    var r = step(false);
    saveProgress();
    var text = r.take >= 5
      ? 'Take ' + pad(r.take) + ': ' + r.k + ' changed to "' + r.nextVal + '". We are now over-prepared. This is fine.'
      : 'Take ' + pad(r.take) + ': one detail changed (' + r.k + ': "' + r.nextVal + '").';
    if (!wasDone && allSeen()) text += ' ' + doneTitle() + '.';
    msg.textContent = text;
    renderDone();
  }

  function restore() {
    if (restored) return;
    restored = true;
    var p = AW.loadJSON(STORAGE_KEY, null);
    var n = Math.min(MAX_RUNS, Math.max(0, Math.floor(+(p && p.runs) || 0)));
    for (var i = 0; i < n; i++) step(true);
    if (n) msg.textContent = 'Resumed at Take ' + pad(runs + 1) + '.';
  }

  function resetAll() {
    clearTimeout(flashTimer);
    runs = 0;
    order.forEach(function (k) {
      idx[k] = 0;
      root.querySelectorAll('[data-detail="' + k + '"]').forEach(function (s) {
        s.textContent = d[k][0];
        s.classList.remove('aw-prop-flash');
      });
    });
    baselineSeen();
    if (takeVal) takeVal.textContent = 'TAKE 01';
    if (propVal) propVal.textContent = 'BASELINE';
    if (stamp) stamp.hidden = true;
    if (contList) while (contList.children.length > 1) contList.removeChild(contList.lastChild);
    saveProgress();
    renderDone();
    msg.textContent = 'Back to Take 01. Every detail is at its baseline.';
    btn.focus();
  }

  function start() {
    injectStyles();
    ensureUi();
    restore();
    if (AW.found) AW.found('rehearsal');
    slate.hidden = false;
    contBox.hidden = false;
    btn.hidden = false;
    if (resetBtn) resetBtn.hidden = false;
    renderDone();
    if (!bound) {
      btn.addEventListener('click', run);
      if (resetBtn) resetBtn.addEventListener('click', resetAll);
      bound = true;
    }
  }

  function stop() {
    clearTimeout(flashTimer);
    btn.hidden = true;
    if (resetBtn) resetBtn.hidden = true;
    if (slate) slate.hidden = true;
    if (contBox) contBox.hidden = true;
    if (doneEl) doneEl.hidden = true;
    if (bound) {
      btn.removeEventListener('click', run);
      if (resetBtn) resetBtn.removeEventListener('click', resetAll);
      bound = false;
    }
  }

  start();
  AW.egg('rehearsal', { start: start, stop: stop });
})();
