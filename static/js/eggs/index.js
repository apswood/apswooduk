/* The egg index: Collector's Field Log. Unlocks after three finds. Reads /eggs.json, browser finds (aw-found)
   and completion flags (AW.isComplete). Reset clears finds, completion flags and every egg's saved progress,
   after an in-page confirmation. Close goes back to the previous page. */
(function () {
  'use strict';
  var box = document.querySelector('[data-egg-page="index"]');
  if (!box) return;
  var locked = box.querySelector('[data-locked]');
  var list = box.querySelector('[data-list]');
  var cache = null;
  var filter = 'all';
  var styled = false;
  var panel = null;
  var banner = null;
  var confirmEl = null;
  var liveEl = null;

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function injectStyles() {
    if (styled) return;
    styled = true;
    var st = document.createElement('style');
    st.textContent =
      '.aw-log-panel{margin:1.25rem 0 1.4rem;padding:16px 18px;border-radius:var(--r,10px);background:var(--surface);border:1px solid color-mix(in srgb,var(--muted) 32%,transparent)}' +
      '.aw-log-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px 16px;margin:0 0 .7rem}' +
      '.aw-log-title{font-family:var(--head);font-weight:600;font-size:1.05rem;letter-spacing:.02em;color:var(--ink)}' +
      '.aw-log-stat{font-family:var(--mono);font-size:.88rem;color:var(--muted)}' +
      '.aw-log-bar{height:10px;border-radius:999px;background:color-mix(in srgb,var(--ink) 10%,var(--bg));overflow:hidden;border:1px solid color-mix(in srgb,var(--muted) 25%,transparent);margin:0 0 1rem}' +
      '.aw-log-fill{height:100%;border-radius:999px;background:var(--accent);transition:width .35s cubic-bezier(.2,.7,.2,1)}' +
      '.aw-log-filters{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
      '.aw-log-filters .chip{font-size:.86rem;padding:5px 13px}' +
      '.aw-log-banner{display:flex;align-items:center;gap:14px;margin:0 0 1.4rem;padding:16px 18px;border-radius:var(--r,10px);border:2px solid var(--accent);background:color-mix(in srgb,var(--accent) 12%,var(--surface));color:var(--ink)}' +
      '.aw-log-seal{flex:none;width:44px;height:44px;color:var(--accent)}' +
      '.aw-log-banner-title{margin:0 0 2px;font-family:var(--head);font-weight:600;font-size:1.05rem;letter-spacing:.05em;text-transform:uppercase;color:var(--accent)}' +
      '.aw-log-banner-sub{margin:0;font-size:.94rem;color:var(--ink);max-width:none}' +
      '.aw-log-grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,265px),1fr));gap:14px}' +
      '.aw-stamp{position:relative;display:flex;flex-direction:column;gap:8px;padding:15px 16px 14px;border-radius:var(--r,10px);background:var(--surface);border:1px solid color-mix(in srgb,var(--muted) 34%,transparent);max-width:none}' +
      '.aw-stamp.is-found{background:color-mix(in srgb,var(--surface) 78%,var(--bg));border-color:color-mix(in srgb,var(--accent) 45%,transparent);box-shadow:0 2px 8px rgba(11,19,43,.07)}' +
      '.aw-stamp.is-unfound{border-style:dashed;border-color:color-mix(in srgb,var(--muted) 45%,transparent);background:color-mix(in srgb,var(--surface) 55%,var(--bg));opacity:.88}' +
      '.aw-stamp-top{display:flex;align-items:center;justify-content:space-between;gap:8px}' +
      '.aw-stamp-num{font-family:var(--mono);font-size:.78rem;color:var(--muted);letter-spacing:.06em}' +
      '.aw-stamp-tag{font-family:var(--mono);font-size:.7rem;font-weight:700;letter-spacing:.09em;text-transform:uppercase;padding:2px 7px;border-radius:3px;border:1.5px solid currentColor}' +
      '.aw-stamp.is-found .aw-stamp-tag{color:var(--accent);transform:rotate(-2deg)}' +
      '.aw-stamp.is-unfound .aw-stamp-tag{color:var(--muted);border-style:dashed}' +
      '.aw-stamp-name{font-family:var(--head);font-weight:600;font-size:1.08rem;line-height:1.25;color:var(--ink);margin:0}' +
      '.aw-stamp-how{margin:0;font-size:.92rem;line-height:1.48;color:var(--ink);flex:1;max-width:none}' +
      '.aw-stamp.is-unfound .aw-stamp-how{color:var(--muted)}' +
      '.aw-stamp-meta{margin:4px 0 0;padding-top:8px;border-top:1px dashed color-mix(in srgb,var(--muted) 32%,transparent);font-family:var(--mono);font-size:.76rem;color:var(--muted);max-width:none}' +
      '.aw-redact{display:flex;flex-direction:column;gap:5px;margin:2px 0}' +
      '.aw-redact span{display:block;height:9px;border-radius:2px;background:color-mix(in srgb,var(--muted) 28%,transparent)}' +
      '.aw-redact span:first-child{width:82%}.aw-redact span:last-child{width:56%}' +
      '.aw-log-empty{grid-column:1/-1;padding:18px;border-radius:var(--r,10px);background:var(--surface);color:var(--muted);font-style:italic;max-width:none}' +
      '@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .aw-stamp.is-found{box-shadow:0 3px 12px rgba(0,0,0,.35)}}' +
      ':root[data-theme="dark"] .aw-stamp.is-found{box-shadow:0 3px 12px rgba(0,0,0,.35)}' +
      '.aw-log-actions{display:flex;flex-wrap:wrap;gap:8px;margin:.9rem 0 0}' +
      '.aw-log-actions .chip{font-size:.86rem;padding:5px 13px}' +
      '.aw-log-confirm{margin:.8rem 0 0;padding:12px 14px;border-radius:var(--r,10px);border:2px solid var(--focus,#9a3b00);background:var(--bg)}' +
      '.aw-log-confirm[hidden]{display:none}' +
      '.aw-log-confirm p{margin:0 0 .6rem;max-width:none}' +
      '.aw-log-confirm .chip{font-size:.86rem;padding:5px 13px;margin-right:8px}' +
      '.aw-stamp.is-complete{border:2px solid var(--accent)}' +
      '.aw-stamp.is-complete .aw-stamp-tag{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}' +
      '.aw-stamp .awk-stamp.aw-stamp-done{position:absolute;right:-8px;top:-14px;width:40px;height:40px;font-size:.5rem;border-width:2px;background:var(--surface);box-sizing:border-box}' +
      '.aw-stamp.is-complete .aw-stamp-top{padding-right:30px}' +
      '@media(prefers-reduced-motion:reduce){.aw-log-fill{transition:none}}';
    document.head.appendChild(st);
  }

  function ensureShell() {
    if (panel) return;
    panel = document.createElement('section');
    panel.className = 'aw-log-panel';
    panel.setAttribute('aria-label', "Collector's Field Log controls");
    panel.hidden = true;

    banner = document.createElement('div');
    banner.className = 'aw-log-banner';
    banner.setAttribute('role', 'status');
    banner.hidden = true;

    list.parentNode.insertBefore(panel, list);
    list.parentNode.insertBefore(banner, list);
  }

  function makeSealSvg() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 44 44');
    svg.setAttribute('class', 'aw-log-seal');
    svg.setAttribute('aria-hidden', 'true');
    var c1 = document.createElementNS(ns, 'circle');
    c1.setAttribute('cx', '22'); c1.setAttribute('cy', '22'); c1.setAttribute('r', '19');
    c1.setAttribute('fill', 'none'); c1.setAttribute('stroke', 'currentColor'); c1.setAttribute('stroke-width', '2');
    var c2 = document.createElementNS(ns, 'circle');
    c2.setAttribute('cx', '22'); c2.setAttribute('cy', '22'); c2.setAttribute('r', '14');
    c2.setAttribute('fill', 'none'); c2.setAttribute('stroke', 'currentColor');
    c2.setAttribute('stroke-width', '1.2'); c2.setAttribute('stroke-dasharray', '3 2');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M14.5 22.5l5 5 10-10.5');
    p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2.6'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(c1); svg.appendChild(c2); svg.appendChild(p);
    return svg;
  }

  function formatStamp(ts) {
    var d = new Date(ts);
    return 'First found ' + d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ' at ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function renderPanel(eggs, f, n) {
    var total = eggs.length;
    var pct = total ? Math.round((n / total) * 100) : 0;
    panel.innerHTML = '';

    var head = document.createElement('div');
    head.className = 'aw-log-head';
    var title = document.createElement('span');
    title.className = 'aw-log-title';
    title.textContent = "Collector's Field Log";
    var stat = document.createElement('span');
    stat.className = 'aw-log-stat';
    var c = completedCount(eggs, f);
    stat.textContent = n + ' of ' + total + ' found (' + pct + '%)' + (c ? ', ' + c + ' completed' : '');
    head.appendChild(title);
    head.appendChild(stat);
    panel.appendChild(head);

    var bar = document.createElement('div');
    bar.className = 'aw-log-bar';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', 'Eggs found progress');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', String(total));
    bar.setAttribute('aria-valuenow', String(n));
    var fill = document.createElement('div');
    fill.className = 'aw-log-fill';
    if (AW.reducedMotion()) fill.style.transition = 'none';
    fill.style.width = pct + '%';
    bar.appendChild(fill);
    panel.appendChild(bar);

    var filters = document.createElement('div');
    filters.className = 'aw-log-filters';
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', 'Filter field log');

    var defs = [
      { id: 'all', label: 'All (' + total + ')' },
      { id: 'found', label: 'Found (' + n + ')' },
      { id: 'unfound', label: 'Unfound (' + Math.max(0, total - n) + ')' }
    ];
    if (c) defs.push({ id: 'complete', label: 'Completed (' + c + ')' });
    defs.forEach(function (d) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = d.label;
      btn.setAttribute('aria-pressed', filter === d.id ? 'true' : 'false');
      btn.addEventListener('click', function () {
        filter = d.id;
        render(eggs);
      });
      filters.appendChild(btn);
    });
    panel.appendChild(filters);

    var actions = document.createElement('div');
    actions.className = 'aw-log-actions';
    var resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'chip';
    resetBtn.textContent = 'Reset';
    resetBtn.setAttribute('aria-label', 'Reset field log');
    resetBtn.setAttribute('aria-expanded', 'false');
    resetBtn.addEventListener('click', function () { openConfirm(resetBtn); });
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'chip';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', closeLog);
    actions.appendChild(resetBtn);
    actions.appendChild(closeBtn);
    panel.appendChild(actions);

    confirmEl = document.createElement('div');
    confirmEl.className = 'aw-log-confirm';
    confirmEl.setAttribute('role', 'group');
    confirmEl.setAttribute('aria-label', 'Confirm reset');
    confirmEl.hidden = true;
    var q = document.createElement('p');
    q.textContent = 'Clear all ' + n + ' finds, every completion stamp and each egg\'s saved progress? This cannot be undone.';
    var yes = document.createElement('button');
    yes.type = 'button';
    yes.className = 'chip';
    yes.textContent = 'Yes, clear it';
    yes.addEventListener('click', resetLog);
    var no = document.createElement('button');
    no.type = 'button';
    no.className = 'chip';
    no.textContent = 'Cancel';
    no.addEventListener('click', function () { closeConfirm(resetBtn); });
    confirmEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeConfirm(resetBtn); }
    });
    confirmEl.appendChild(q);
    confirmEl.appendChild(yes);
    confirmEl.appendChild(no);
    panel.appendChild(confirmEl);

    if (!liveEl) {
      liveEl = AW.liveRegion();
      box.appendChild(liveEl);
    }
    panel.hidden = false;

    if (total > 0 && n >= total) {
      banner.innerHTML = '';
      banner.appendChild(makeSealSvg());
      var wrap = document.createElement('div');
      var bt = document.createElement('p');
      bt.className = 'aw-log-banner-title';
      bt.textContent = 'Field log complete';
      var bs = document.createElement('p');
      bs.className = 'aw-log-banner-sub';
      bs.textContent = 'All ' + total + ' of ' + total + ' entries catalogued and stamped. There is still one extra note in the page source.';
      wrap.appendChild(bt);
      wrap.appendChild(bs);
      banner.appendChild(wrap);
      banner.hidden = false;
    } else {
      banner.hidden = true;
      banner.innerHTML = '';
    }
  }

  function renderCards(eggs, f) {
    list.innerHTML = '';
    list.className = 'aw-log-grid';

    var visible = eggs.filter(function (e) {
      var got = !!f[e.id];
      if (filter === 'found') return got;
      if (filter === 'unfound') return !got;
      if (filter === 'complete') return isDone(e.id);
      return true;
    });

    if (!visible.length) {
      var empty = document.createElement('li');
      empty.className = 'aw-log-empty';
      empty.textContent = filter === 'unfound'
        ? 'Nothing left unfiled. Every entry has been stamped.'
        : 'No entries match this filter yet.';
      list.appendChild(empty);
      return;
    }

    visible.forEach(function (e) {
      var idx = eggs.indexOf(e) + 1;
      var got = f[e.id];
      var done = got && isDone(e.id);
      var li = document.createElement('li');
      li.className = 'aw-stamp ' + (got ? 'is-found' : 'is-unfound') + (done ? ' is-complete' : '');

      var top = document.createElement('div');
      top.className = 'aw-stamp-top';
      var num = document.createElement('span');
      num.className = 'aw-stamp-num';
      num.textContent = 'ENTRY #' + pad(idx);
      var tag = document.createElement('span');
      tag.className = 'aw-stamp-tag';
      tag.textContent = done ? 'Completed' : got ? 'Found' : 'Redacted';
      top.appendChild(num);
      top.appendChild(tag);
      li.appendChild(top);

      var name = document.createElement('p');
      name.className = 'aw-stamp-name';
      name.textContent = got ? e.name : 'Not yet found';
      li.appendChild(name);

      if (!got) {
        var bars = document.createElement('div');
        bars.className = 'aw-redact';
        bars.setAttribute('aria-hidden', 'true');
        bars.appendChild(document.createElement('span'));
        bars.appendChild(document.createElement('span'));
        li.appendChild(bars);
      }

      var how = document.createElement('p');
      how.className = 'aw-stamp-how';
      how.textContent = got ? e.how : 'Keep looking.';
      li.appendChild(how);

      var meta = document.createElement('p');
      meta.className = 'aw-stamp-meta';
      meta.textContent = got ? formatStamp(got) : 'Status: unfiled';
      li.appendChild(meta);
      if (done) {
        var mark = AW.stamp(['DONE']);
        mark.classList.add('aw-stamp-done');
        li.appendChild(mark);
      }

      list.appendChild(li);
    });
  }

  function isDone(id) {
    return !!(AW.isComplete && AW.isComplete(id));
  }

  function completedCount(eggs, f) {
    return eggs.filter(function (e) { return f[e.id] && isDone(e.id); }).length;
  }

  function openConfirm(trigger) {
    if (!confirmEl) return;
    confirmEl.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    var cancel = confirmEl.querySelectorAll('button')[1];
    if (cancel) cancel.focus();
  }

  function closeConfirm(trigger) {
    if (!confirmEl) return;
    confirmEl.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus();
  }

  /* Clears finds, completion flags and every egg's saved progress (every aw-*-progress key, plus the older aw-dig-finds).
     Preferences such as theme and per-egg sound are kept. */
  function resetLog() {
    var keys = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (/^aw-[a-z]+-(progress|finds)$/.test(k)) keys.push(k);
      }
    } catch (e) {}
    keys.concat(['aw-found', 'aw-complete']).forEach(function (k) { AW.store(k, null); });
    var countEl = document.querySelector('.eggs-count');
    if (countEl) { countEl.hidden = true; countEl.textContent = ''; }
    var idx = document.querySelector('[data-egg-index]');
    if (idx) idx.hidden = true;
    filter = 'all';
    render(cache);
    locked.textContent = 'Field log cleared. Every find and stamp has been removed. This index opens again after three finds.';
    locked.setAttribute('tabindex', '-1');
    locked.focus();
    AW.announce(liveEl, 'Field log cleared.');
  }

  function closeLog() {
    var sameSite = false;
    try { sameSite = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
    if (sameSite && history.length > 1) history.back();
    else location.href = '/';
  }

  function render(eggs) {
    cache = eggs;
    injectStyles();
    ensureShell();
    var f = AW.foundList(), n = Object.keys(f).length;
    if (n < 3) {
      list.hidden = true;
      panel.hidden = true;
      banner.hidden = true;
      locked.textContent = 'This index opens after three finds. Keep looking.';
      return;
    }
    var first = Math.min.apply(null, Object.keys(f).map(function (k) { return f[k]; }));
    locked.textContent = 'Found ' + n + ' of ' + eggs.length + '. First find recorded at ' + new Date(first).toLocaleString('en-GB') + '. There is also a note in the page source.';
    renderPanel(eggs, f, n);
    renderCards(eggs, f);
    list.hidden = false;
  }

  function start() {
    if (cache) render(cache);
    else fetch('/eggs.json').then(function (r) { return r.json(); }).then(render);
  }

  function stop() {
    list.hidden = true;
    if (panel) panel.hidden = true;
    if (banner) banner.hidden = true;
  }

  start();
  AW.egg('index', { start: start, stop: stop });
})();
