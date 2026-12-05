/* Shared egg kit. AW.load fetches this once, before any egg script, and it adds helpers to window.AW:
   storage (loadJSON, saveJSON), DOM (el, toggleBtn, liveRegion, announce), the completion stamp,
   one shared opt-in Web Audio context (AW.audio), a sound preference per egg (AW.sound, AW.setSound)
   and completion flags per egg (AW.complete, AW.isComplete). */
(function () {
  'use strict';
  var AW = window.AW;
  if (!AW || AW.kit) return;

  /* Storage: JSON in localStorage, never throws. saveJSON(key, null) removes the key. */
  function loadJSON(key, fallback) {
    var raw = AW.read(key);
    if (!raw) return fallback;
    try {
      var v = JSON.parse(raw);
      return v === null || v === undefined ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    if (value === null || value === undefined) AW.store(key, null);
    else AW.store(key, JSON.stringify(value));
  }

  /* DOM helpers. The third argument of el is HTML, so only pass trusted markup; use textContent for data. */
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html) e.innerHTML = html;
    return e;
  }

  function toggleBtn(label, pressed, fn) {
    var b = el('button', 'chip');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    b.addEventListener('click', fn);
    return b;
  }

  var css =
    '.awk-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}' +
    '.awk-stamp{flex:none;width:72px;height:72px;border:3px solid var(--accent);border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:var(--head);font-weight:700;font-size:.66rem;letter-spacing:.08em;text-transform:uppercase;color:var(--accent);transform:rotate(-8deg);text-align:center;line-height:1.15;box-shadow:inset 0 0 0 2px var(--accent)}' +
    '.awk-stamp[hidden]{display:none}' +
    '@media print{.awk-stamp{display:none!important}}';
  var styled = false;
  function ensureStyles() {
    if (styled) return;
    styled = true;
    var st = document.createElement('style');
    st.setAttribute('data-aw-kit', '');
    st.textContent = css;
    document.head.appendChild(st);
  }

  /* Live region: a visually hidden polite status. announce() clears it first so repeats are read again. */
  function liveRegion(cls) {
    ensureStyles();
    var r = el('div', cls || 'awk-sr');
    r.setAttribute('role', 'status');
    r.setAttribute('aria-live', 'polite');
    return r;
  }

  function announce(region, msg) {
    if (!region) return;
    region.textContent = '';
    setTimeout(function () { region.textContent = msg; }, 20);
  }

  /* Completion stamp: stamp(['SIGNED', 'OFF']) makes one; stamp(lines, existing) rewrites it in place. */
  function stamp(lines, existing) {
    ensureStyles();
    var s = existing || el('div', 'awk-stamp');
    s.setAttribute('aria-hidden', 'true');
    s.textContent = '';
    (lines || []).forEach(function (t) {
      var sp = document.createElement('span');
      sp.textContent = t;
      s.appendChild(sp);
    });
    return s;
  }

  /* Sound preference, one per egg: every egg starts silent until sound is switched on in that egg.
     AW.sound(id) reads it, AW.setSound(id, on) saves it under aw-sound-<id>.
     The older shared aw-sound key (used briefly during development) is removed, not migrated. */
  function soundKey(id) { return 'aw-sound-' + String(id || 'egg'); }
  function sound(id) { return AW.read(soundKey(id)) === '1'; }
  function setSound(id, on) { AW.store(soundKey(id), on ? '1' : null); }
  if (AW.read('aw-sound') !== null) AW.store('aw-sound', null);

  /* Completion flags, shared by every egg and read by the egg index.
     AW.complete(id) marks an egg fully completed, AW.complete(id, false) clears it, AW.isComplete(id) reads it.
     Stored as { id: timestamp } under aw-complete. Ids match data/eggs.yaml. */
  var COMPLETE_KEY = 'aw-complete';
  function completeList() {
    var o = loadJSON(COMPLETE_KEY, {});
    return o && typeof o === 'object' ? o : {};
  }
  function complete(id, on) {
    if (!id) return;
    var o = completeList();
    if (on === false) {
      if (!o[id]) return;
      delete o[id];
    } else {
      if (o[id] || (AW.serious && AW.serious())) return;
      o[id] = Date.now();
    }
    saveJSON(COMPLETE_KEY, Object.keys(o).length ? o : null);
  }
  function isComplete(id) { return !!completeList()[id]; }

  /* Shared audio: one AudioContext, a master gain at unity, and a one-second white noise buffer.
     Each egg asks for its own bus (a gain node into the master) so its levels stay as they were. */
  var ctx = null, master = null, noise = null;

  function ensure() {
    if (ctx) return true;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    try {
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = 1;
      master.connect(ctx.destination);
      var len = Math.floor(ctx.sampleRate);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var ch = buf.getChannelData(0);
      for (var i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      noise = buf;
      return true;
    } catch (e) {
      ctx = null;
      master = null;
      noise = null;
      return false;
    }
  }

  function bus(gain) {
    if (!ensure()) return null;
    var g = ctx.createGain();
    g.gain.value = gain;
    g.connect(master);
    return g;
  }

  function neverActivated() {
    var ua = navigator.userActivation;
    return !!(ua && !ua.isActive && !ua.hasBeenActive);
  }

  /* Run fn once the context is running. Before any user gesture, it does nothing, so sounds never queue up. */
  function run(fn) {
    if (!ensure()) return;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      if (neverActivated()) return;
      var res = ctx.resume();
      if (res && typeof res.then === 'function') {
        res.then(fn).catch(function () {});
        return;
      }
    }
    fn();
  }

  function unlock() {
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      var res = ctx.resume();
      if (res && typeof res.catch === 'function') res.catch(function () {});
    }
  }

  function suspend() {
    if (ctx && ctx.state === 'running' && typeof ctx.suspend === 'function') {
      var res = ctx.suspend();
      if (res && typeof res.catch === 'function') res.catch(function () {});
    }
  }

  AW.loadJSON = loadJSON;
  AW.saveJSON = saveJSON;
  AW.el = el;
  AW.toggleBtn = toggleBtn;
  AW.liveRegion = liveRegion;
  AW.announce = announce;
  AW.stamp = stamp;
  AW.sound = sound;
  AW.setSound = setSound;
  AW.complete = complete;
  AW.isComplete = isComplete;
  AW.completeList = completeList;
  AW.audio = {
    ensure: ensure,
    bus: bus,
    run: run,
    unlock: unlock,
    suspend: suspend,
    ctx: function () { return ctx; },
    noise: function () { return noise; }
  };
  AW.kit = true;
})();
