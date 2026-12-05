/* Inner monologue mode on the Approach page. Off by default. Up to five folded margin slips.
   Each slip is a button: Enter, Space or a tap unfolds it, Escape folds it again and keeps focus on it.
   Read slips are saved in aw-monologue-progress; reading every slip completes the egg. */
(function () {
  'use strict';
  var btn = null, items = [], styled = false;
  var STORAGE_KEY = 'aw-monologue-progress';
  var read = {};
  var total = 0;
  var liveEl = null;

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function injectStyles() {
    if (styled) return;
    styled = true;
    var st = document.createElement('style');
    st.textContent =
      '.thought.aw-slip{position:relative;display:flex;align-items:flex-start;gap:11px;font-style:italic;color:var(--muted);' +
      'background:color-mix(in srgb,var(--surface) 76%,var(--bg));border:1px solid color-mix(in srgb,var(--muted) 26%,transparent);' +
      'border-left:3px solid var(--accent);border-radius:0 8px 8px 0;padding:10px 15px 10px 12px;margin:.75em 0 .95em clamp(0px,1.8vw,20px);' +
      'box-shadow:0 2px 8px rgba(11,19,43,.07);max-width:64ch;transform:rotate(var(--slip-rot,0deg))}' +
      '.thought.aw-slip::after{content:"";position:absolute;top:0;right:0;width:12px;height:12px;' +
      'background:linear-gradient(225deg,var(--bg) 48%,color-mix(in srgb,var(--muted) 28%,transparent) 50%,color-mix(in srgb,var(--surface) 90%,var(--ink)) 54%);pointer-events:none}' +
      '.aw-slip-num{flex:none;font-style:normal;font-family:var(--mono);font-size:.72rem;font-weight:600;letter-spacing:.06em;' +
      'color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,var(--bg));border:1px solid color-mix(in srgb,var(--accent) 32%,transparent);' +
      'border-radius:4px;padding:2px 6px;margin-top:2px;line-height:1.2}' +
      '.aw-slip-text{flex:1;line-height:1.55}' +
      '.aw-slip-btn{all:unset;box-sizing:border-box;display:flex;align-items:flex-start;gap:11px;width:100%;cursor:pointer;border-radius:4px}' +
      '.aw-slip-btn:focus-visible{outline:3px solid var(--focus);outline-offset:3px}' +
      '.aw-slip-fold{flex:1;font-style:normal;font-family:var(--mono);font-size:.8rem;color:var(--muted);padding-top:3px}' +
      '.aw-slip-btn[aria-expanded="true"] .aw-slip-fold{display:none}' +
      '.aw-slip-btn[aria-expanded="false"] .aw-slip-text{display:none}' +
      '.thought.aw-slip.is-read .aw-slip-num::after{content:" \\2713"}' +
      '@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .thought.aw-slip{box-shadow:0 3px 12px rgba(0,0,0,.35)}}' +
      ':root[data-theme="dark"] .thought.aw-slip{box-shadow:0 3px 12px rgba(0,0,0,.35)}' +
      '@keyframes awSlipIn{from{opacity:0;transform:translateX(-8px) translateY(4px) rotate(var(--slip-rot,0deg))}to{opacity:1;transform:translateX(0) translateY(0) rotate(var(--slip-rot,0deg))}}' +
      '@media(prefers-reduced-motion:no-preference){.thought.aw-slip.is-entering{animation:awSlipIn .32s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(var(--slip-i,0) * 90ms)}}' +
      '@media(prefers-reduced-motion:reduce){.thought.aw-slip.is-entering{animation:none}}';
    document.head.appendChild(st);
  }

  function readCount() { return Object.keys(read).filter(function (k) { return +k < total; }).length; }

  function setOpen(i, open) {
    var p = items[i];
    if (!p) return;
    var b = p.querySelector('.aw-slip-btn');
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open) return;
    var fresh = !read[i];
    if (fresh) {
      read[i] = Date.now();
      AW.saveJSON(STORAGE_KEY, { read: read });
      p.classList.add('is-read');
    }
    var n = readCount();
    var done = n >= total && total > 0;
    if (AW.complete) AW.complete('monologue', done);
    AW.announce(liveEl, p.querySelector('.aw-slip-text').textContent + ' Read ' + n + ' of ' + total + '.' +
      (done && fresh ? ' Every margin note read.' : ''));
  }

  function build() {
    injectStyles();
    var thoughts = JSON.parse(btn.dataset.thoughts || '[]').slice(0, 5);
    total = thoughts.length;
    var saved = AW.loadJSON(STORAGE_KEY, null);
    read = (saved && saved.read && typeof saved.read === 'object') ? saved.read : {};
    var host = document.getElementById('main');
    var spots = [];
    host.querySelectorAll('h1, p:not(.egg-row)').forEach(function (a) { spots.push(a); });
    thoughts.forEach(function (t, i) {
      var p = document.createElement('p');
      p.className = 'thought aw-slip';
      p.style.setProperty('--slip-i', String(i));
      p.style.setProperty('--slip-rot', i % 2 === 0 ? '-0.35deg' : '0.25deg');

      var num = document.createElement('span');
      num.className = 'aw-slip-num';
      num.setAttribute('aria-hidden', 'true');
      num.textContent = pad(i + 1);

      var txt = document.createElement('span');
      txt.className = 'aw-slip-text';
      txt.textContent = t;

      var fold = document.createElement('span');
      fold.className = 'aw-slip-fold';
      fold.textContent = 'Folded margin note. Open to read.';

      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'aw-slip-btn';
      b.setAttribute('aria-expanded', read[i] ? 'true' : 'false');
      b.setAttribute('aria-label', 'Margin note ' + (i + 1) + ' of ' + thoughts.length);
      b.appendChild(num);
      b.appendChild(fold);
      b.appendChild(txt);
      b.addEventListener('click', function () { setOpen(i, b.getAttribute('aria-expanded') !== 'true'); });
      b.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && b.getAttribute('aria-expanded') === 'true') {
          e.preventDefault();
          e.stopPropagation();
          setOpen(i, false);
          b.focus();
        }
      });
      if (read[i]) p.classList.add('is-read');
      p.appendChild(b);

      var at = spots[Math.min(i, spots.length - 1)];
      if (at) at.parentNode.insertBefore(p, at.nextSibling);
      items.push(p);
    });
  }

  function show(on) {
    var reduced = AW.reducedMotion();
    items.forEach(function (p) {
      p.classList.remove('is-entering');
      p.hidden = !on;
      if (on && !reduced) {
        void p.offsetWidth;
        p.classList.add('is-entering');
      }
    });
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    AW.announce(liveEl, on ? 'Inner monologue on. ' + total + ' folded margin notes, ' + readCount() + ' read.' : 'Inner monologue off.');
  }

  function toggle(b) {
    btn = b;
    if (!items.length) {
      build();
      liveEl = AW.liveRegion();
      document.body.appendChild(liveEl);
      show(true);
      AW.found('monologue');
      return;
    }
    show(items[0].hidden);
  }

  AW.egg('monologue', { toggle: toggle, stop: function () { if (btn) show(false); } });
})();
