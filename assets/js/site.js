/* Site shell: theme, Easter Egg mode, and the contract every easter egg follows. No dependencies. */
(function () {
  'use strict';
  var root = document.documentElement;

  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  // Theme: system (no attribute) -> light -> dark -> system. The tree button swaps the pair:
  // Midsummer / Polar night normally, Midwinter / Aurora Borealis in winter (data-season="winter", saved as aw-season).
  var themeBtn = document.getElementById('theme-toggle');
  var seasonBtn = document.getElementById('season-toggle');
  var labels = { '': 'Theme: system', light: 'Theme: Midsummer', dark: 'Theme: Polar night' };
  var winterLabels = { '': 'Theme: system', light: 'Theme: Midwinter', dark: 'Theme: Aurora Borealis' };
  function isWinter() { return root.dataset.season === 'winter'; }
  var snowBtn = document.getElementById('snow-toggle');
  function snowHidden() { return read('aw-snow-off') === '1'; }
  function showTheme() {
    if (themeBtn) themeBtn.textContent = (isWinter() ? winterLabels : labels)[root.dataset.theme || ''];
    if (seasonBtn) seasonBtn.setAttribute('aria-pressed', isWinter() ? 'true' : 'false');
    if (snowBtn) {
      snowBtn.hidden = !isWinter();
      snowBtn.setAttribute('aria-pressed', snowHidden() ? 'true' : 'false');
      snowBtn.lastChild.textContent = snowHidden() ? 'Show Snow' : 'Hide Snow';
    }
    snow.sync();
    festoon.sync();
  }

  /* Falling snow for the winter themes. The snowfield belongs to the page, not the screen: flakes have page
     coordinates, so they scroll up with the text. Only the visible part is drawn, on one viewport-sized canvas
     (DPR capped at 1.5), with small, faint, sparse flakes and fewer on phones. It pauses while the tab is hidden,
     stops entirely (no animation loop) when Hide Snow is pressed, and with reduced motion the flakes never fall. */
  var snow = (function () {
    var c = null, ctx = null, flakes = [], raf = 0, last = 0, w = 0, h = 0, color = '#fff', rt = null, sraf = 0;
    var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    function sy() { return window.scrollY || window.pageYOffset || 0; }
    function flake(y) {
      return { x: Math.random() * w, y: y, r: 0.5 + Math.random() * 1.1,
        vy: 0.18 + Math.random() * 0.4, vx: (Math.random() - 0.5) * 0.2, ph: Math.random() * 6.283 };
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth; h = window.innerHeight;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(48, Math.max(12, (w * h) / 18000)));
      if (reduce.matches) n = Math.round(n / 2);
      var top = sy();
      flakes = [];
      for (var i = 0; i < n; i++) flakes.push(flake(top + Math.random() * h));
    }
    // Keep the field filled around the visible band: a flake that leaves it (by falling or by scrolling) comes back
    // at the other edge, so scrolling down brings new flakes up from below with the content.
    function wrap(f, top) {
      if (f.y < top - 8) { f.y = top + h + Math.random() * 12; f.x = Math.random() * w; }
      else if (f.y > top + h + 8) { f.y = top - Math.random() * 12; f.x = Math.random() * w; }
      if (f.x < -6) f.x = w + 6; else if (f.x > w + 6) f.x = -6;
    }
    function draw() {
      var top = sy();
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        wrap(f, top);
        ctx.moveTo(f.x + f.r, f.y - top);
        ctx.arc(f.x, f.y - top, f.r, 0, 6.283);
      }
      ctx.fill();
    }
    function tick(t) {
      raf = requestAnimationFrame(tick);
      var dt = last ? Math.min(50, t - last) / 16.7 : 1;
      last = t;
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.ph += 0.012 * dt;
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(f.ph) * 0.15) * dt;
      }
      draw();
    }
    function play() { if (c && !raf && !reduce.matches && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }
    function pause() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    // While the loop runs it already redraws every frame; when still (reduced motion), redraw once per scroll frame.
    function onScroll() {
      if (!c || raf || sraf) return;
      sraf = requestAnimationFrame(function () { sraf = 0; if (c && !raf) draw(); });
    }
    function recolor() {
      if (!c) return;
      color = getComputedStyle(root).getPropertyValue('--flake').trim() || '#fff';
      if (!raf) draw();
    }
    function on() {
      if (!c) {
        c = document.createElement('canvas');
        c.className = 'aw-snow';
        c.setAttribute('aria-hidden', 'true');
        document.body.appendChild(c);
        ctx = c.getContext('2d');
        size();
        window.addEventListener('scroll', onScroll, { passive: true });
      }
      recolor();
      draw();
      play();
    }
    function off() {
      pause();
      if (sraf) cancelAnimationFrame(sraf);
      sraf = 0;
      window.removeEventListener('scroll', onScroll);
      if (c && c.parentNode) c.parentNode.removeChild(c);
      c = ctx = null;
      flakes = [];
    }
    window.addEventListener('resize', function () {
      if (!c) return;
      clearTimeout(rt);
      rt = setTimeout(function () { if (c) { size(); draw(); } }, 150);
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); else play(); });
    function onReduce() { if (c) { pause(); size(); draw(); play(); } }
    if (reduce.addEventListener) reduce.addEventListener('change', onReduce);
    if (window.matchMedia) {
      var dark = window.matchMedia('(prefers-color-scheme: dark)');
      if (dark.addEventListener) dark.addEventListener('change', function () { showTheme(); });
    }
    return {
      sync: function () { if (isWinter() && !snowHidden()) on(); else off(); },
      running: function () { return !!raf; }
    };
  })();

  /* Midwinter festoon: a string of faceted C9-style bulbs swagged along the top of the page, drawn as one SVG.
     It sits behind the page content, so the halos wash soft colour into the background under the text.
     Halos breathe at different rates (stepped, so the string repaints rarely), one flickers now and then, and a hover or tap
     brightens a bulb and gives it a small swing. Reduced motion keeps them lit and still. Midwinter only. */
  var festoon = (function () {
    var NS = 'http://www.w3.org/2000/svg';
    var COLS = ['#e8322c', '#1f9a4a', '#2f6fe0', '#f3c623', '#f08a1c'];
    var el = null, rt = null, ft = null, lastW = 0;
    var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    var darkMq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };
    function wanted() {
      if (!isWinter()) return false;
      var t = root.dataset.theme;
      return t === 'light' || (t !== 'dark' && !darkMq.matches);
    }
    function q(x0, y0, cx, cy, x1, y1, t) {
      var u = 1 - t;
      return { x: u * u * x0 + 2 * u * t * cx + t * t * x1, y: u * u * y0 + 2 * u * t * cy + t * t * y1,
        a: Math.atan2(2 * u * (cy - y0) + 2 * t * (y1 - cy), 2 * u * (cx - x0) + 2 * t * (x1 - cx)) };
    }
    function build() {
      var w = document.documentElement.clientWidth;
      lastW = w;
      var small = w < 600;
      var swags = w < 600 ? 1 : w < 1000 ? 2 : w < 1500 ? 3 : 4;
      var top = 3, sag = small ? 13 : 17, h = small ? 72 : 82, gap = small ? 38 : 46;
      var span = w / swags;
      var per = Math.max(3, Math.round(span / gap));
      var defs = '<defs>' + COLS.map(function (c, i) {
        return '<radialGradient id="fh' + i + '"><stop offset="0" stop-color="' + c + '" stop-opacity=".34"/><stop offset=".4" stop-color="' + c + '" stop-opacity=".14"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient>';
      }).join('') +
        '<pattern id="ffacet" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0h3.2M0 0v3.2" stroke="#fff" stroke-opacity=".32" stroke-width=".6"/></pattern>' +
        '<g id="fbulb"><rect x="-2.6" y="0" width="5.2" height="4.2" rx="1" fill="#1d3b22"/><rect x="-2.6" y="1.4" width="5.2" height=".7" fill="#2f5a35"/>' +
        '<path d="M0 3.6c4.4 0 5.6 4.2 4.3 8.3C3.4 14.8 1.7 17.6 0 19.6c-1.7-2-3.4-4.8-4.3-7.7C-5.6 7.8-4.4 3.6 0 3.6z" fill="currentColor"/>' +
        '<path d="M0 3.6c4.4 0 5.6 4.2 4.3 8.3C3.4 14.8 1.7 17.6 0 19.6c-1.7-2-3.4-4.8-4.3-7.7C-5.6 7.8-4.4 3.6 0 3.6z" fill="url(#ffacet)"/>' +
        '<ellipse cx="-1.7" cy="8.6" rx="1.1" ry="2.6" fill="#fff" fill-opacity=".55" transform="rotate(14 -1.7 8.6)"/></g></defs>';
      var wire = '', bulbs = '', k = 0;
      for (var sI = 0; sI < swags; sI++) {
        var x0 = sI * span, x1 = x0 + span, cx = (x0 + x1) / 2, cy = top + sag * 2;
        var d = 'M' + x0.toFixed(1) + ' ' + top + 'Q' + cx.toFixed(1) + ' ' + cy + ' ' + x1.toFixed(1) + ' ' + top;
        wire += '<path d="' + d + '" stroke="#2a2d27" stroke-width="2.2"/><path d="' + d + '" stroke="#575c50" stroke-width="1" stroke-dasharray="2.5 3"/>' +
          '<path d="' + d + '" transform="translate(0 -1.3)" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="7 4 2 6 4 5"/>';
        for (var b = 0; b < per; b++) {
          var p = q(x0, top, cx, cy, x1, top, (b + 0.5) / per);
          var c = k % COLS.length, dur = (2.6 + ((k * 7) % 11) * 0.21).toFixed(2), del = (-((k * 13) % 17) * 0.29).toFixed(2);
          var sw = (3.4 + ((k * 5) % 7) * 0.35).toFixed(2);
          bulbs += '<g class="fb" data-i="' + k + '" transform="translate(' + p.x.toFixed(1) + ' ' + (p.y + 0.6).toFixed(1) + ')">' +
            '<g class="fb-swing" style="--sw:' + sw + 's;--sd:' + del + 's">' +
            '<circle class="fb-halo" cx="0" cy="14" r="46" fill="url(#fh' + c + ')" style="--gd:' + dur + 's;--gl:' + del + 's"/>' +
            '<use href="#fbulb" color="' + COLS[c] + '"/><rect class="fb-hit" x="-7" y="0" width="14" height="22" fill="transparent"/></g></g>';
          k++;
        }
      }
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'aw-festoon');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      svg.innerHTML = defs + '<g fill="none">' + wire + '</g>' + bulbs;
      return svg;
    }
    function poke(g) {
      if (!g || reduce.matches) return;
      g.classList.remove('is-poked');
      void g.getBoundingClientRect();
      g.classList.add('is-poked');
      setTimeout(function () { g.classList.remove('is-poked'); }, 1400);
    }
    function onPoke(e) { var g = e.target.closest && e.target.closest('.fb'); if (g) poke(g); }
    function flicker() {
      clearTimeout(ft);
      if (!el || reduce.matches) return;
      ft = setTimeout(function () {
        if (el && !document.hidden) {
          var all = el.querySelectorAll('.fb');
          var g = all[Math.floor(Math.random() * all.length)];
          if (g) { g.classList.add('is-flicker'); setTimeout(function () { g.classList.remove('is-flicker'); }, 900); }
        }
        flicker();
      }, 7000 + Math.random() * 9000);
    }
    function on() {
      if (el) return;
      el = build();
      el.addEventListener('pointerover', onPoke);
      el.addEventListener('pointerdown', onPoke);
      document.body.insertBefore(el, document.body.firstChild);
      flicker();
    }
    function off() {
      clearTimeout(ft);
      if (el && el.parentNode) el.parentNode.removeChild(el);
      el = null;
    }
    window.addEventListener('resize', function () {
      if (!el) return;
      clearTimeout(rt);
      rt = setTimeout(function () {
        if (el && document.documentElement.clientWidth !== lastW) { off(); on(); }
      }, 200);
    });
    if (reduce.addEventListener) reduce.addEventListener('change', function () { if (el) flicker(); });
    return { sync: function () { if (wanted()) on(); else off(); } };
  })();

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var cur = root.dataset.theme || '';
      var next = cur === '' ? 'light' : cur === 'light' ? 'dark' : '';
      if (next) { root.dataset.theme = next; store('aw-theme', next); }
      else { delete root.dataset.theme; store('aw-theme', null); }
      showTheme();
    });
  }
  if (snowBtn) {
    snowBtn.addEventListener('click', function () {
      store('aw-snow-off', snowHidden() ? null : '1');
      showTheme();
    });
  }
  if (seasonBtn) {
    seasonBtn.addEventListener('click', function () {
      if (isWinter()) { delete root.dataset.season; store('aw-season', null); }
      else { root.dataset.season = 'winter'; store('aw-season', 'winter'); }
      showTheme();
    });
  }
  showTheme();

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
