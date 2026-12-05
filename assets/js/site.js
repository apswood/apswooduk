/* Site shell: theme, Easter Egg mode, and the contract every easter egg follows. No dependencies. */
(function () {
  'use strict';
  var root = document.documentElement;

  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  // Theme: system (no attribute) -> light -> dark -> system
  var themeBtn = document.getElementById('theme-toggle');
  var labels = { '': 'Theme: system', light: 'Theme: Midsummer', dark: 'Theme: Polar night' };
  function showTheme() {
    if (themeBtn) themeBtn.textContent = labels[root.dataset.theme || ''];
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var cur = root.dataset.theme || '';
      var next = cur === '' ? 'light' : cur === 'light' ? 'dark' : '';
      if (next) { root.dataset.theme = next; store('aw-theme', next); }
      else { delete root.dataset.theme; store('aw-theme', null); }
      showTheme();
    });
    showTheme();
  }

  // Easter Egg mode: off by default (data-serious="1"). Turning it on removes the serious flag and enables eggs and surprise elements.
  var sBtn = document.getElementById('egg-toggle');
  function isSerious() { return root.dataset.serious === '1'; }
  function showSerious() {
    if (!sBtn) return;
    sBtn.setAttribute('aria-pressed', isSerious() ? 'false' : 'true');
    sBtn.textContent = 'Easter Egg Hunt Mode: ' + (isSerious() ? 'Off' : 'On');
  }
  if (sBtn) {
    sBtn.hidden = false;
    sBtn.addEventListener('click', function () {
      if (isSerious()) { delete root.dataset.serious; store('aw-eggs', '1'); }
      else { root.dataset.serious = '1'; store('aw-eggs', null); }
      showSerious();
      document.dispatchEvent(new CustomEvent('aw:serious', { detail: isSerious() }));
    });
    showSerious();
  }

  var controls = document.querySelector('.controls');
  if (controls) controls.hidden = false;

  // Tools nav dropdown: native <details> click works without JS; JS adds desktop hover, Escape and outside-click close.
  var navMenus = document.querySelectorAll('[data-nav-menu]');
  if (navMenus.length) {
    var hoverCapable = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    navMenus.forEach(function (menu) {
      var summary = menu.querySelector('summary');
      var closeTimer = null;
      var pinned = false;
      function clearClose() { if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; } }
      function closeMenu() { clearClose(); pinned = false; menu.open = false; }

      if (hoverCapable) {
        menu.addEventListener('pointerenter', function (e) {
          if (e.pointerType !== 'mouse') return;
          clearClose();
          menu.open = true;
        });
        menu.addEventListener('pointerleave', function (e) {
          if (e.pointerType !== 'mouse' || pinned) return;
          clearClose();
          closeTimer = setTimeout(function () { menu.open = false; }, 140);
        });
      }

      if (summary) {
        summary.addEventListener('click', function (e) {
          if (hoverCapable && menu.open && !pinned) {
            // Hover already opened the menu: clicking pins it open instead of snapping shut.
            e.preventDefault();
            pinned = true;
          } else {
            pinned = !menu.open;
          }
        });
      }

      document.addEventListener('click', function (e) {
        if (menu.open && !menu.contains(e.target)) closeMenu();
      });
      menu.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && menu.open) {
          closeMenu();
          if (summary) summary.focus();
        }
      });
      menu.addEventListener('focusout', function (e) {
        if (menu.open && e.relatedTarget && !menu.contains(e.relatedTarget)) closeMenu();
      });
    });
  }

  // Egg contract. An egg is a script in /js/eggs/<name>.js that calls AW.egg(name, { start, stop }).
  // Eggs load only on demand, never when Easter Egg mode is off, and must stop() on 'aw:serious'.
  var registry = {}, kitReady = null;
  function addScript(src, done) {
    var s = document.createElement('script');
    s.src = src; s.onload = done; s.onerror = done;
    document.head.appendChild(s);
  }
  // The shared egg kit (/js/eggs/kit.js) loads once, before the first egg, so every egg can rely on it.
  function loadKit() {
    if (!kitReady) kitReady = new Promise(function (resolve) { addScript('/js/eggs/kit.js', resolve); });
    return kitReady;
  }
  window.AW = {
    serious: isSerious,
    reducedMotion: function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; },
    egg: function (name, api) { registry[name] = api; return api; },
    load: function (name) {
      if (isSerious()) return Promise.resolve(null);
      if (registry[name]) return Promise.resolve(registry[name]);
      return loadKit().then(function () {
        if (registry[name]) return registry[name];
        return new Promise(function (resolve) {
          addScript('/js/eggs/' + name + '.js', function () { resolve(registry[name] || null); });
        });
      });
    },
    store: store, read: read
  };
  document.addEventListener('aw:serious', function (e) {
    if (e.detail) Object.keys(registry).forEach(function (k) { if (registry[k].stop) registry[k].stop(); });
  });
})();

/* Egg plumbing: found counter, egg index unlock, lazy loading of each egg. */
(function () {
  'use strict';
  var AW = window.AW, mem = {};
  function getFound() {
    try { return JSON.parse(AW.read('aw-found') || '{}'); } catch (e) { return mem; }
  }
  function saveFound(o) { mem = o; AW.store('aw-found', JSON.stringify(o)); }
  var countEl = document.querySelector('.eggs-count'), indexEl = document.querySelector('[data-egg-index]');
  function render() {
    if (!countEl) return;
    var f = getFound(), n = Object.keys(f).length, total = +countEl.dataset.total || 0;
    if (n > 0) { countEl.hidden = false; countEl.textContent = 'Eggs found: ' + n + ' of ' + total; }
    if (indexEl && n >= 3) indexEl.hidden = false;
  }
  AW.found = function (id) {
    if (AW.serious()) return;
    var f = getFound();
    if (f[id]) return;
    f[id] = Date.now(); saveFound(f); render();
  };
  AW.foundList = getFound;
  render();

  function idle(fn) { (window.requestIdleCallback || function (f) { setTimeout(f, 1200); })(fn); }
  function when(sel, name, boot) {
    if (!document.querySelector(sel) || AW.serious()) return;
    idle(function () { AW.load(name).then(function (e) { if (e && boot) boot(e); }); });
  }
  function bootPageEggs(restart) {
    if (AW.serious()) return;
    var pg = document.querySelector('[data-egg-page]');
    if (pg) {
      var pmap = { status: 'status', improve: 'improve', rehearsal: 'rehearsal', connections: 'map' };
      if (pmap[pg.dataset.eggPage]) AW.found(pmap[pg.dataset.eggPage]);
    }
    var run = restart ? function (e) { if (e && e.start) e.start(); } : null;
    when('[data-signal]', 'signal', run);
    when('[data-board]', 'board', run);
    when('[data-egg-page="index"]', 'index', run);
    when('[data-egg-page="rehearsal"]', 'rehearsal', run);
    when('[data-egg-page="connections"]', 'connections', run);
    when('[data-pause]', 'pause', run);
    render();
  }
  bootPageEggs(false);
  document.addEventListener('aw:serious', function (e) { if (!e.detail) bootPageEggs(true); });

  // Terminal: backtick or the footer glyph.
  function openTerminal() { AW.load('terminal').then(function (t) { if (t) t.toggle(); }); }
  document.addEventListener('keydown', function (e) {
    if (e.key !== '`' || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (t && t.isContentEditable)) return;
    e.preventDefault(); openTerminal();
  });
  var tb = document.querySelector('[data-terminal]');
  if (tb) tb.addEventListener('click', openTerminal);
  AW.openTerminal = openTerminal;

  // Dig: loaded when the control is first used.
  var dig = document.getElementById('dig-open');
  if (dig) dig.addEventListener('click', function () { AW.load('dig').then(function (d) { if (d) d.toggle(dig); }); });

  // Generic trigger: any element with data-egg-click="name" loads that egg and toggles it.
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-egg-click]');
    if (!t) return;
    if (!AW.serious() && t.tagName === 'A') e.preventDefault();
    AW.load(t.dataset.eggClick).then(function (x) { if (x && x.toggle) x.toggle(t); });
  });

  // Pilot light: a hidden link to /status/ on About and Off the clock. Recorded before the page navigates.
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-pilot]')) AW.found('pilotlight');
  });
  function pilotTime(e) {
    var tip = e.target.closest && e.target.closest('[data-pilot="led"]');
    var t = tip && tip.querySelector('[data-pilot-tip]');
    if (!t || (e.relatedTarget && tip.contains(e.relatedTarget))) return;
    var nods = ['Courageous, Minister.', 'Allegedly, as Private Eye would put it.', 'Too bland even for Spitting Image.'];
    t.textContent = 'All systems operational as of ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + '. ' + nods[Math.floor(Math.random() * nods.length)];
  }
  document.addEventListener('mouseover', pilotTime);
  document.addEventListener('focusin', pilotTime);

  // Konami code: retro mode.
  var seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'], pos = 0;
  document.addEventListener('keydown', function (e) {
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === seq[pos]) { pos++; if (pos === seq.length) { pos = 0; AW.load('retro').then(function (r) { if (r) r.toggle(); }); } }
    else pos = (k === seq[0]) ? 1 : 0;
  });
})();
