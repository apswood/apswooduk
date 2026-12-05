/* Pocket Synth & Jazz Phrase Drawer: one playable octave with -1/0/+1 shift, acoustic piano & breathy tenor sax voices,
   and a phrase book from data/piano.yaml. Found phrases, the Tenor Sax unlock, voice and octave persist in aw-piano-progress. */
(function () {
  'use strict';

  var AW = window.AW;
  var el = null;
  var opener = null;
  var styleEl = null;
  var ctx = null;
  var master = null;
  var noise = null;

  var soundOn = !!(AW.sound && AW.sound('piano'));
  var voice = 'piano';
  var tenorUnlocked = false;
  var octave = 0; // -1, 0, +1
  var recent = []; // array of { key, label }
  var STORAGE_KEY = 'aw-piano-progress';
  var FALLBACK = { phrases: [{ id: 'two-five-one', name: 'ii-V-I in C', keys: 's f h k j g d a', notes: 'D F A C B G E C', unlocks: 'tenor' }] };
  var data = null;
  var loadPromise = null;
  var phrases = [];
  var maxLen = 8;
  var found = {};
  var pipsLblEl = null;
  var countEl = null;
  var doneEl = null;
  var hintList = null;
  var demoTimers = [];
  var demoPlaying = false;
  var hintVisible = false;
  var lastPointerTime = 0;

  var sndBtn = null;
  var octBtns = {};
  var voiceGroup = null;
  var voiceBtns = {};
  var hintBtn = null;
  var demoBtn = null;
  var hintBox = null;
  var trailEl = null;
  var pipsEl = null;
  var capEl = null;
  var keysEl = null;
  var keyBtns = [];

  var KEYS = [
    ['a', 'C', 0, false],
    ['w', 'C#', 1, true],
    ['s', 'D', 2, false],
    ['e', 'D#', 3, true],
    ['d', 'E', 4, false],
    ['f', 'F', 5, false],
    ['t', 'F#', 6, true],
    ['g', 'G', 7, false],
    ['y', 'G#', 8, true],
    ['h', 'A', 9, false],
    ['u', 'A#', 10, true],
    ['j', 'B', 11, false],
    ['k', 'C5', 12, false]
  ];


  var css =
    '.aw-piano{--p-bg:var(--surface,#ece4d3);--p-card:var(--bg,#f6f1e7);--p-border:color-mix(in srgb,var(--muted,#4b5256) 35%,transparent);--p-white:#ffffff;--p-white-ink:#1f2428;--p-white-edge:#c9c1b2;--p-black:#1e2328;--p-black-ink:#f6f1e7;--p-black-edge:#0b0e11;position:fixed;left:0;right:0;bottom:0;z-index:60;background:var(--p-bg);color:var(--ink,#26292b);padding:12px clamp(12px,3vw,24px) 16px;border-top:3px solid var(--accent,#1f5f7a);box-shadow:0 -10px 30px rgba(0,0,0,.18);font-family:var(--body,sans-serif)}' +
    '@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .aw-piano{--p-white:#f4f0e8;--p-white-ink:#1a1e22;--p-white-edge:#999285;--p-black:#11161b;--p-black-ink:#e9e6df;--p-black-edge:#050709;box-shadow:0 -12px 34px rgba(0,0,0,.55)}}' +
    ':root[data-theme="dark"] .aw-piano{--p-white:#f4f0e8;--p-white-ink:#1a1e22;--p-white-edge:#999285;--p-black:#11161b;--p-black-ink:#e9e6df;--p-black-edge:#050709;box-shadow:0 -12px 34px rgba(0,0,0,.55)}' +
    '.aw-piano[hidden]{display:none}' +
    '.aw-piano-inner{max-width:1040px;margin:0 auto;display:flex;flex-direction:column;gap:10px}' +
    '.aw-piano-top{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between}' +
    '.aw-piano-controls{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center}' +
    '.aw-piano-seg{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:999px;background:var(--p-card);border:1px solid var(--p-border)}' +
    '.aw-piano-seg[hidden]{display:none}' +
    '.aw-piano-seg-lbl{font-family:var(--head,sans-serif);font-size:.75rem;font-weight:600;color:var(--muted);padding:0 6px 0 8px;text-transform:uppercase;letter-spacing:.04em}' +
    '.aw-piano .aw-seg-btn{min-height:28px;padding:3px 10px;border:0;border-radius:999px;background:transparent;color:var(--ink);font-family:var(--head,sans-serif);font-size:.82rem;font-weight:600;cursor:pointer;transition:background-color .15s,color .15s}' +
    '.aw-piano .aw-seg-btn:hover{background:color-mix(in srgb,var(--ink) 8%,transparent)}' +
    '.aw-piano .aw-seg-btn[aria-pressed="true"]{background:var(--accent);color:var(--accent-ink)}' +
    '.aw-piano-meta{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;padding:6px 10px;border-radius:8px;background:var(--p-card);border:1px solid var(--p-border)}' +
    '.aw-piano-trail-wrap{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-height:26px}' +
    '.aw-piano-lbl{font-family:var(--head,sans-serif);font-size:.76rem;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}' +
    '.aw-piano-trail{display:inline-flex;flex-wrap:wrap;gap:4px;align-items:center}' +
    '.aw-note-pill{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:22px;padding:0 6px;border-radius:999px;background:var(--p-bg);border:1px solid var(--p-border);font-family:var(--mono,monospace);font-size:.75rem;font-weight:600;color:var(--ink)}' +
    '.aw-note-pill.is-match{background:color-mix(in srgb,var(--accent) 18%,var(--p-card));border-color:var(--accent);color:var(--accent)}' +
    '.aw-pips-wrap{display:inline-flex;align-items:center;gap:6px}' +
    '.aw-pips{display:inline-flex;align-items:center;gap:4px}' +
    '.aw-pip{width:9px;height:9px;border-radius:50%;background:color-mix(in srgb,var(--muted) 28%,transparent);border:1px solid var(--p-border);transition:background-color .15s,transform .15s}' +
    '.aw-pip.is-lit{background:var(--accent);border-color:var(--accent);transform:scale(1.18)}' +
    '.aw-piano-cap{font-family:var(--head,sans-serif);font-size:.88rem;color:var(--ink);margin:0}' +
    '.aw-piano-hint{font-family:var(--mono,monospace);font-size:.82rem;color:var(--muted);padding:4px 10px;border-radius:6px;background:var(--p-card);border:1px dashed var(--p-border)}' +
    '.aw-piano-hint[hidden]{display:none}' +
    '.aw-keys{position:relative;display:flex;align-items:flex-start;justify-content:center;gap:3px;overflow-x:auto;padding:2px 2px 4px;user-select:none}' +
    '.aw-key{position:relative;flex:1 1 52px;max-width:74px;min-width:40px;height:108px;border:1px solid var(--p-white-edge);border-bottom-width:4px;border-radius:0 0 8px 8px;background:linear-gradient(180deg,var(--p-white) 0%,color-mix(in srgb,var(--p-white) 92%,#d4cbb8) 100%);color:var(--p-white-ink);font-family:var(--head,sans-serif);display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;padding:0 4px 8px;cursor:pointer;touch-action:manipulation;box-shadow:0 2px 4px rgba(0,0,0,.12);transition:transform .07s ease,background-color .1s ease,box-shadow .07s ease}' +
    '.aw-key.black{flex:0 0 34px;min-width:32px;max-width:40px;height:70px;margin:0 -18px;z-index:2;border:1px solid var(--p-black-edge);border-bottom-width:4px;border-radius:0 0 6px 6px;background:linear-gradient(180deg,color-mix(in srgb,var(--p-black) 84%,#3a434d) 0%,var(--p-black) 100%);color:var(--p-black-ink);box-shadow:0 4px 8px rgba(0,0,0,.35)}' +
    '.aw-key-note{font-size:.78rem;font-weight:700;line-height:1}' +
    '.aw-key-bind{font-family:var(--mono,monospace);font-size:.68rem;opacity:.68;line-height:1}' +
    '.aw-key:hover{filter:brightness(.97)}' +
    '.aw-key.black:hover{filter:brightness(1.18)}' +
    '.aw-key.on{background:var(--accent);color:var(--accent-ink);border-color:color-mix(in srgb,var(--accent) 75%,#000);transform:translateY(2px);border-bottom-width:2px;box-shadow:0 1px 2px rgba(0,0,0,.15)}' +
    '.aw-key.black.on{background:var(--accent);color:var(--accent-ink);border-color:color-mix(in srgb,var(--accent) 75%,#000)}' +
    '.aw-key:focus-visible,.aw-piano button:focus-visible{outline:3px solid var(--focus,#9a3b00);outline-offset:2px}' +
    '.aw-piano{max-height:88vh;overflow-y:auto}' +
    '.aw-piano-count{font-family:var(--mono,monospace);font-size:.8rem;font-weight:600;color:var(--ink);background:var(--p-bg);border:1px solid var(--p-border);border-radius:999px;padding:2px 10px;white-space:nowrap}' +
    '.aw-piano-hint-list{list-style:none;margin:0;padding:0;display:grid;gap:4px}' +
    '.aw-piano-hint-list li{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;max-width:none}' +
    '.aw-piano-hint-list strong{color:var(--ink)}' +
    '.aw-piano-tag{font-family:var(--head,sans-serif);font-size:.7rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:1px 7px;border-radius:999px;border:1px dashed var(--p-border);color:var(--muted)}' +
    '.aw-piano-hint-list li.is-found .aw-piano-tag{border-style:solid;border-color:var(--accent);color:var(--accent)}' +
    '.aw-piano-done{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:10px 14px;border-radius:8px;background:var(--p-card);border:2px solid var(--accent)}' +
    '.aw-piano-done[hidden]{display:none}' +
    '.aw-piano-done .awk-stamp{width:60px;height:60px;font-size:.58rem}' +
    '.aw-piano-done-text{flex:1;min-width:min(100%,200px)}' +
    '.aw-piano-done-title{margin:0 0 2px;font-family:var(--head,sans-serif);font-weight:600;color:var(--ink)}' +
    '.aw-piano-done-note{margin:0;font-size:.9rem;color:var(--ink);max-width:none}' +
    '.aw-piano-panel{display:flex;align-items:center;gap:10px;position:relative}' +
    '.aw-lcd{flex:1 1 auto;min-width:0;max-width:440px;height:46px;padding:4px;border-radius:6px;background:#101214;box-shadow:0 1px 2px rgba(0,0,0,.45)}' +
    '.aw-lcd-glass{position:relative;height:100%;border-radius:3px;overflow:hidden;background:#59613f;--dm-bg:#3d4a14;--dm-grid:.4}' +
    '.aw-lcd-fill{position:absolute;top:0;bottom:0;left:0;width:0;background:#a8d83a}' +
    '.aw-lcd.is-holding .aw-lcd-fill{width:100%;transition:width 3s linear}' +
    '.aw-lcd.is-lit .aw-lcd-fill{width:100%}' +
    '.aw-lcd-text{position:relative;display:flex;align-items:center;justify-content:center;gap:.06em;height:100%;padding:0 8px;font-family:var(--head,sans-serif);font-size:1.05rem;font-weight:600;letter-spacing:.06em;white-space:nowrap;overflow:hidden;color:rgba(24,30,8,.42)}' +
    '.aw-lcd-note{width:.62em;height:1em;flex:0 0 auto;fill:currentColor;shape-rendering:crispEdges}' +
    '.aw-lcd.is-holding .aw-lcd-text,.aw-lcd.is-lit .aw-lcd-text{color:#1a2306}' +
    '.aw-piano .aw-hw-btn{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-width:64px;height:44px;padding:0 14px;border-radius:6px;border:1px solid #000;background:#17191b;color:#e6e3da;font-family:var(--head,sans-serif);font-size:.78rem;font-weight:600;letter-spacing:.1em;text-transform:uppercase;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;box-shadow:0 1px 2px rgba(0,0,0,.45);transition:transform .08s ease,box-shadow .08s ease,background .08s ease}' +
    '.aw-piano .aw-hw-btn:hover{background:#1e2124}' +
    '.aw-piano .aw-hw-btn:active,.aw-piano .aw-hw-btn.is-down,.aw-piano .aw-hw-btn[aria-pressed="true"]{transform:translateY(1px);background:#0b0c0d;box-shadow:inset 0 1px 3px rgba(0,0,0,.8)}' +
    '.aw-piano .aw-hw-no{min-width:0;width:48px;height:48px;padding:0;border-radius:50%;flex-direction:column;gap:1px;font-size:.62rem;letter-spacing:.04em;line-height:1}' +
    '.aw-piano .aw-hw-sign{font-family:Arial,Helvetica,sans-serif;font-size:1rem;font-weight:700;line-height:.8}' +
    '.aw-piano .aw-hw-btn:disabled{opacity:.5;cursor:default;transform:none;background:#17191b;box-shadow:0 1px 2px rgba(0,0,0,.45)}' +
    '@media(prefers-reduced-motion:reduce){.aw-lcd.is-holding .aw-lcd-fill{transition:none;width:var(--fill,0%)}.aw-piano .aw-hw-btn{transition:none}}' +
    '@media(max-width:560px){.aw-piano-panel{gap:8px}.aw-lcd{height:44px}.aw-lcd-text{font-size:.9rem;letter-spacing:.06em;padding:0 4px}.aw-piano .aw-hw-btn{min-width:56px;padding:0 10px}.aw-piano .aw-hw-no{width:46px;height:46px}}' +
    '@media(prefers-reduced-motion:reduce){.aw-key,.aw-pip,.aw-seg-btn{transition:none!important}.aw-key.on{transform:none!important}.aw-pip.is-lit{transform:none!important}}' +
    '@media(max-width:560px){.aw-piano-top{flex-wrap:nowrap;align-items:flex-start}.aw-piano-controls{flex:1;min-width:0}.aw-piano-meta{padding:6px 8px}.aw-piano .chip{padding:5px 10px;font-size:.84rem}.aw-key{min-width:32px;height:94px}.aw-key.black{flex:0 0 26px;min-width:26px;height:60px;margin:0 -14px}}';

  /* Audio comes from the shared egg kit: one context for every egg, with this egg's own level. */
  function ensureAudio() {
    if (!AW.audio.ensure()) return false;
    ctx = AW.audio.ctx();
    noise = AW.audio.noise();
    if (!master) master = AW.audio.bus(0.28);
    return true;
  }

  function withAudio(fn) {
    if (!ensureAudio()) return;
    AW.audio.run(fn);
  }

  function play(semitone) {
    withAudio(function () {
      if (!ctx || !master) return;
      var shifted = semitone + octave * 12;
      var f = 261.63 * Math.pow(2, shifted / 12);
      var t = ctx.currentTime;

      if (voice === 'piano') {
        // Warm acoustic piano: fundamental triangle + soft 2nd harmonic sine through gentle low-pass warmth
        var filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(5200, f * 7), t);
        filter.frequency.exponentialRampToValueAtTime(Math.max(900, f * 2.5), t + 0.8);

        var o1 = ctx.createOscillator();
        var g1 = ctx.createGain();
        o1.type = 'triangle';
        o1.frequency.setValueAtTime(f, t);
        g1.gain.setValueAtTime(0.0001, t);
        g1.gain.linearRampToValueAtTime(0.85, t + 0.009);
        g1.gain.exponentialRampToValueAtTime(0.001, t + 1.35);

        var o2 = ctx.createOscillator();
        var g2 = ctx.createGain();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(f * 2, t);
        g2.gain.setValueAtTime(0.0001, t);
        g2.gain.linearRampToValueAtTime(0.28, t + 0.007);
        g2.gain.exponentialRampToValueAtTime(0.001, t + 0.72);

        o1.connect(g1);
        o2.connect(g2);
        g1.connect(filter);
        g2.connect(filter);
        filter.connect(master);

        o1.start(t);
        o2.start(t);
        o1.stop(t + 1.4);
        o2.stop(t + 0.8);
      } else {
        // Breathy tenor sax: octave below, warm resonant sawtooth + expressive vibrato + reed breath noise
        var tf = f / 2;
        var oSax = ctx.createOscillator();
        oSax.type = 'sawtooth';
        oSax.frequency.setValueAtTime(tf, t);

        var lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(Math.max(600, tf * 2.2), t);
        lp.frequency.linearRampToValueAtTime(Math.min(2200, tf * 5.2), t + 0.09);
        lp.frequency.exponentialRampToValueAtTime(Math.max(700, tf * 3.1), t + 0.95);
        lp.Q.value = 2.4;

        var lfo = ctx.createOscillator();
        var lg = ctx.createGain();
        lfo.frequency.setValueAtTime(5.4, t);
        lg.gain.setValueAtTime(0, t);
        lg.gain.linearRampToValueAtTime(tf * 0.014, t + 0.32);
        lfo.connect(lg);
        lg.connect(oSax.frequency);

        var env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(0.75, t + 0.055);
        env.gain.exponentialRampToValueAtTime(0.001, t + 1.15);

        oSax.connect(lp);
        lp.connect(env);

        if (noise) {
          var ns = ctx.createBufferSource();
          var bp = ctx.createBiquadFilter();
          var ng = ctx.createGain();
          ns.buffer = noise;
          bp.type = 'bandpass';
          bp.frequency.value = Math.max(800, tf * 3.8);
          bp.Q.value = 1.4;
          ng.gain.setValueAtTime(0.0001, t);
          ng.gain.linearRampToValueAtTime(0.14, t + 0.04);
          ng.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
          ns.connect(bp);
          bp.connect(ng);
          ng.connect(env);
          ns.start(t);
          ns.stop(t + 1.0);
        }

        env.connect(master);
        oSax.start(t);
        lfo.start(t);
        oSax.stop(t + 1.2);
        lfo.stop(t + 1.2);
      }
    });
  }

  /* Phrases come from /piano.json (data/piano.yaml). Each phrase is a list of computer keys. */
  function parsePhrases(d) {
    var out = [];
    ((d && d.phrases) || []).forEach(function (p) {
      var keys = String(p.keys || '').toLowerCase().split(/\s+/).filter(Boolean);
      if (!p.id || !keys.length) return;
      out.push({
        id: String(p.id),
        name: p.name || p.id,
        keys: keys,
        notes: String(p.notes || '').split(/\s+/).filter(Boolean),
        unlocks: p.unlocks || '',
        caption: p.found_caption || ''
      });
    });
    return out;
  }

  function load() {
    if (phrases.length) return Promise.resolve();
    if (!loadPromise) {
      loadPromise = fetch('/piano.json')
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function (d) { data = d || {}; })
        .catch(function () { data = FALLBACK; })
        .then(function () {
          phrases = parsePhrases(data);
          if (!phrases.length) phrases = parsePhrases(FALLBACK);
          maxLen = phrases.reduce(function (m, p) { return Math.max(m, p.keys.length); }, 0);
        });
    }
    return loadPromise;
  }

  function saveState() {
    AW.saveJSON(STORAGE_KEY, { found: found, tenor: tenorUnlocked, voice: voice, octave: octave });
  }

  function restoreState() {
    var s = AW.loadJSON(STORAGE_KEY, {});
    if (!s || typeof s !== 'object') s = {};
    found = s.found && typeof s.found === 'object' ? s.found : {};
    tenorUnlocked = !!s.tenor;
    voice = tenorUnlocked && s.voice === 'tenor' ? 'tenor' : 'piano';
    octave = s.octave === -1 || s.octave === 1 ? s.octave : 0;
  }

  function foundCount() {
    var n = 0;
    phrases.forEach(function (p) { if (found[p.id]) n++; });
    return n;
  }

  function allFound() {
    return phrases.length > 0 && foundCount() === phrases.length;
  }

  // Longest run at the end of the trail that matches the start of a phrase.
  function matchLength(p) {
    var len = Math.min(recent.length, p.keys.length);
    for (var k = len; k >= 1; k--) {
      var ok = true;
      for (var i = 0; i < k; i++) {
        if (recent[recent.length - k + i].key !== p.keys[i]) { ok = false; break; }
      }
      if (ok) return k;
    }
    return 0;
  }

  // The phrase the visitor is closest to: the longest match, then unfound before found, then data order.
  function target() {
    var best = null, bestK = -1;
    phrases.forEach(function (p) {
      var k = matchLength(p);
      if (k > bestK || (k === bestK && k > 0 && best && found[best.id] && !found[p.id])) {
        best = p;
        bestK = k;
      }
    });
    if (bestK <= 0) {
      var next = null;
      phrases.forEach(function (p) { if (!next && !found[p.id]) next = p; });
      return { phrase: next || phrases[0] || null, k: 0 };
    }
    return { phrase: best, k: bestK };
  }

  function renderTrailAndPips() {
    if (!trailEl || !pipsEl) return;
    var t = target();
    var progress = t.k;
    var matchStart = recent.length - progress;

    trailEl.textContent = '';
    if (!recent.length) {
      var empty = document.createElement('span');
      empty.className = 'meta';
      empty.style.fontSize = '.8rem';
      empty.textContent = 'Play a note...';
      trailEl.appendChild(empty);
    } else {
      recent.forEach(function (item, idx) {
        var pill = document.createElement('span');
        pill.className = 'aw-note-pill' + (progress > 0 && idx >= matchStart ? ' is-match' : '');
        pill.textContent = item.label;
        trailEl.appendChild(pill);
      });
    }

    var len = t.phrase ? t.phrase.keys.length : 0;
    if (pipsEl.children.length !== len) {
      pipsEl.textContent = '';
      for (var p = 0; p < len; p++) pipsEl.appendChild(AW.el('span', 'aw-pip'));
    }
    var lit = t.phrase && found[t.phrase.id] && progress === 0 && recent.length === 0;
    for (var i = 0; i < pipsEl.children.length; i++) {
      pipsEl.children[i].classList.toggle('is-lit', i < progress || !!lit);
    }
    if (pipsLblEl) pipsLblEl.textContent = t.phrase ? t.phrase.name : '';
  }

  function renderProgress() {
    var n = foundCount(), total = phrases.length;
    if (countEl) countEl.textContent = 'Phrases ' + n + ' / ' + total;
    if (doneEl) doneEl.hidden = !allFound();
    if (AW.complete) AW.complete('piano', allFound());
    if (hintList) {
      hintList.textContent = '';
      phrases.forEach(function (p) {
        var li = document.createElement('li');
        li.className = found[p.id] ? 'is-found' : '';
        var name = AW.el('strong');
        name.textContent = p.name;
        li.appendChild(name);
        li.appendChild(document.createTextNode(': ' + p.notes.join(' ') + ' (keys ' + p.keys.join(' ').toUpperCase() + ')'));
        var tag = AW.el('span', 'aw-piano-tag');
        tag.textContent = found[p.id] ? 'Found' : 'Not yet';
        li.appendChild(tag);
        hintList.appendChild(li);
      });
    }
  }

  function syncVoiceUI() {
    if (!voiceGroup) return;
    voiceGroup.hidden = !tenorUnlocked;
    Object.keys(voiceBtns).forEach(function (v) {
      voiceBtns[v].setAttribute('aria-pressed', voice === v ? 'true' : 'false');
    });
  }

  function syncSoundUI() {
    if (!sndBtn) return;
    sndBtn.textContent = 'Sound: ' + (soundOn ? 'on' : 'off');
    sndBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
  }

  function syncOctaveUI() {
    Object.keys(octBtns).forEach(function (k) {
      octBtns[k].setAttribute('aria-pressed', Number(k) === octave ? 'true' : 'false');
    });
  }

  function setStatus(msg) {
    if (capEl) capEl.textContent = msg;
  }

  function flashKey(btn) {
    if (!btn) return;
    btn.classList.add('on');
    setTimeout(function () { btn.classList.remove('on'); }, 170);
  }

  function playCompletion() {
    if (!soundOn) return;
    [0, 4, 7, 12].forEach(function (st, i) {
      setTimeout(function () { if (soundOn && el && !el.hidden) play(st); }, 140 + i * 130);
    });
  }

  function completePhrase(p) {
    var isNew = !found[p.id];
    if (isNew) found[p.id] = Date.now();
    var unlockedNow = false;
    if (p.unlocks === 'tenor') {
      if (!tenorUnlocked) unlockedNow = true;
      tenorUnlocked = true;
      voice = 'tenor';
      syncVoiceUI();
    }
    saveState();
    recent = [];
    renderProgress();

    var n = foundCount(), total = phrases.length;
    var msg = (p.caption || (p.name + ' complete.')) + ' ' + n + ' of ' + total + ' phrases found.';
    if (unlockedNow && !p.caption) msg = 'Tenor Sax unlocked. ' + msg;
    if (!isNew) msg = p.name + ' again. ' + n + ' of ' + total + ' phrases found.';
    if (isNew && n === total) {
      msg += ' ' + ((data && data.completion_title) || 'Session signed off') + '.';
      playCompletion();
    }
    setStatus(msg);
  }

  function press(k, btn, fromDemo) {
    AW.found('piano');
    flashKey(btn);

    if (soundOn) {
      play(k[2]);
    } else if (!fromDemo) {
      setStatus('Sound is off. Switch Sound on to hear the notes.');
    }

    recent.push({ key: k[0], label: k[1].replace('5', '') });
    while (recent.length > maxLen) recent.shift();

    var t = target();
    if (t.phrase && t.k === t.phrase.keys.length) {
      completePhrase(t.phrase);
    } else if (soundOn && !fromDemo) {
      setStatus(voice === 'tenor' ? 'Tenor Sax: ' + k[1] : 'Piano: ' + k[1]);
    }

    renderTrailAndPips();
  }

  /* Demo: hold the Demo button for three seconds and the display lights up and plays Chopin's Prelude in D-flat major,
     Op. 28 No. 15, from /piano-demo.json (data/piano-demo.yaml). It plays on its own bus and never touches the
     phrase trail, so it cannot find phrases for the visitor. NO, Escape or Demo again stops it. */
  var HOLD_MS = 3000;
  var LCD_IDLE = 'HOLD DEMO 3 SEC';
  var LCD_LOADING = 'LOADING...';
  var LCD_PLAYING = '\u266a\u266a(NO to Stop)\u266a\u266a';
  var demoData = null;
  var demoLoad = null;
  var demoNotes = null;
  var holdTimer = null;
  var holdSteps = [];
  var holding = false;
  var demoBus = null;
  var demoSources = [];
  var demoTick = null;
  var demoIdx = 0;
  var demoStart = 0;
  var demoSpb = 0.75;
  var demoBeats = 0;
  var demoReq = 0;
  var demoPending = false;
  var pendingTimer = null;
  var pendingHandler = null;
  var lcdEl = null;
  var lcdText = null;
  var lcdFill = null;
  var noBtn = null;

  function loadDemo() {
    if (!demoLoad) {
      demoLoad = fetch('/piano-demo.json')
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function (d) { demoData = d || null; })
        .catch(function () { demoData = null; demoLoad = null; });
    }
    return demoLoad;
  }

  // Each bar holds "midi@beat/length" tokens for each hand; flatten them into one list in time order.
  function demoNoteList() {
    if (demoNotes) return demoNotes;
    var out = [];
    var per = Number(demoData && demoData.beats_per_bar) || 4;
    ((demoData && demoData.bars) || []).forEach(function (bar, b) {
      ['rh', 'lh'].forEach(function (hand) {
        String((bar && bar[hand]) || '').split(/\s+/).forEach(function (tok) {
          var m = /^(\d+)@([\d.]+)\/([\d.]+)$/.exec(tok);
          if (!m) return;
          out.push({ m: Number(m[1]), t: b * per + Number(m[2]), d: Number(m[3]), rh: hand === 'rh' });
        });
      });
    });
    out.sort(function (a, b) { return a.t - b.t || a.m - b.m; });
    demoBeats = ((demoData && demoData.bars) || []).length * per;
    demoNotes = out;
    return out;
  }

  // Melody forward, the repeated A-flat (later G-sharp) quavers held back, bass a little firmer.
  function demoLevel(n) {
    if (n.m === 56 || n.m === 44) return 0.2;
    if (n.rh) return n.m >= 70 ? 0.5 : 0.3;
    return n.m < 48 ? 0.36 : 0.26;
  }

  // The piano voice from play(), with a note length and a short damper release so held notes ring.
  function demoNote(n, when) {
    // The octave switch transposes the demo as it plays: it applies to every note scheduled after the change.
    var f = 440 * Math.pow(2, (n.m + octave * 12 - 69) / 12);
    var peak = demoLevel(n);
    var off = when + Math.max(0.12, n.d * demoSpb) + 0.18;

    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5200, f * 7), when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(900, f * 2.5), when + 0.8);

    var o1 = ctx.createOscillator();
    var g1 = ctx.createGain();
    o1.type = 'triangle';
    o1.frequency.setValueAtTime(f, when);
    g1.gain.setValueAtTime(0.0001, when);
    g1.gain.linearRampToValueAtTime(peak, when + 0.009);
    g1.gain.setTargetAtTime(peak * 0.12, when + 0.02, 1.1);
    g1.gain.setTargetAtTime(0.0001, off, 0.09);

    var o2 = ctx.createOscillator();
    var g2 = ctx.createGain();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(f * 2, when);
    g2.gain.setValueAtTime(0.0001, when);
    g2.gain.linearRampToValueAtTime(peak * 0.3, when + 0.007);
    g2.gain.setTargetAtTime(0.0001, when + 0.02, 0.35);

    o1.connect(g1);
    o2.connect(g2);
    g1.connect(filter);
    g2.connect(filter);
    filter.connect(demoBus);
    o1.start(when);
    o2.start(when);
    o1.stop(off + 0.6);
    o2.stop(Math.min(off + 0.6, when + 2));
    demoSources.push({ end: off + 0.6, o: [o1, o2] });
  }

  function lightKey(m, delayMs) {
    var btn = keyBtns[((m % 12) + 12) % 12];
    var t = setTimeout(function () { flashKey(btn); }, Math.max(0, delayMs));
    demoTimers.push(t);
  }

  // Look-ahead scheduler: every 60 ms queue the notes due in the next 300 ms on the audio clock.
  // At the end of the piece it wraps to bar 1, one whole piece later, so the demo repeats with no gap.
  function demoSchedule() {
    if (!demoPlaying || !ctx || !demoBus) return;
    var now = ctx.currentTime;
    var notes = demoNoteList();
    if (!notes.length || !(demoBeats > 0)) return;
    for (;;) {
      if (demoIdx >= notes.length) {
        demoIdx = 0;
        demoStart += demoBeats * demoSpb;
      }
      var n = notes[demoIdx];
      var when = demoStart + n.t * demoSpb;
      if (when > now + 0.3) break;
      if (when >= now - 0.05) {
        demoNote(n, Math.max(when, now));
        lightKey(n.m, (when - now) * 1000);
      }
      demoIdx++;
    }
    demoSources = demoSources.filter(function (s) { return s.end > now; });
    demoTimers = demoTimers.slice(-64);
  }

  function setLcd(state, text) {
    if (!lcdEl) return;
    lcdEl.classList.toggle('is-holding', state === 'holding');
    lcdEl.classList.toggle('is-lit', state === 'lit');
    lcdEl.style.removeProperty('--fill');
    renderLcdText(text);
  }

  // The music notes are drawn as 5x8 pixel glyphs so they sit in the dot-matrix like the letters.
  var NOTE_PX = [[2, 0], [3, 0], [2, 1], [4, 1], [2, 2], [4, 2], [2, 3], [2, 4], [1, 5], [2, 5], [0, 6], [1, 6], [2, 6], [0, 7], [1, 7]];
  function noteGlyph() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 5 8');
    svg.setAttribute('class', 'aw-lcd-note');
    svg.setAttribute('aria-hidden', 'true');
    NOTE_PX.forEach(function (p) {
      var r = document.createElementNS(ns, 'rect');
      r.setAttribute('x', p[0]);
      r.setAttribute('y', p[1]);
      r.setAttribute('width', 1);
      r.setAttribute('height', 1);
      svg.appendChild(r);
    });
    return svg;
  }

  function renderLcdText(text) {
    if (!lcdText) return;
    lcdText.textContent = '';
    String(text).split('♪').forEach(function (part, i) {
      if (i) lcdText.appendChild(noteGlyph());
      if (part) lcdText.appendChild(document.createTextNode(part));
    });
  }

  function cancelPending() {
    if (pendingTimer) clearTimeout(pendingTimer);
    pendingTimer = null;
    if (pendingHandler) {
      document.removeEventListener('pointerdown', pendingHandler, true);
      document.removeEventListener('keydown', pendingHandler, true);
    }
    pendingHandler = null;
    demoPending = false;
  }

  function stopDemo() {
    var wasPlaying = demoPlaying || demoPending;
    demoReq++;
    cancelPending();
    demoTimers.forEach(function (t) { clearTimeout(t); });
    demoTimers = [];
    if (demoTick) clearInterval(demoTick);
    demoTick = null;
    demoPlaying = false;
    if (ctx && demoBus) {
      var now = ctx.currentTime;
      var bus = demoBus;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(bus.gain.value, now);
      bus.gain.linearRampToValueAtTime(0, now + 0.05);
      demoSources.forEach(function (s) {
        s.o.forEach(function (o) { try { o.stop(now + 0.06); } catch (e) { /* already stopped */ } });
      });
      setTimeout(function () { try { bus.disconnect(); } catch (e) { /* gone */ } }, 120);
    }
    demoBus = null;
    demoSources = [];
    if (keyBtns.length) keyBtns.forEach(function (b) { b.classList.remove('on'); });
    if (demoBtn) demoBtn.setAttribute('aria-pressed', 'false');
    if (noBtn) noBtn.disabled = true;
    if (wasPlaying || !holding) setLcd('idle', LCD_IDLE);
  }

  function startDemo() {
    var notes = demoNoteList();
    if (!notes.length) {
      setLcd('idle', LCD_IDLE);
      setStatus('The demo could not load. Try again in a moment.');
      return;
    }
    var switched = false;
    if (!soundOn) {
      if (!ensureAudio()) {
        setLcd('idle', LCD_IDLE);
        setStatus('Web Audio is unavailable in this browser.');
        return;
      }
      soundOn = true;
      AW.setSound('piano', true);
      syncSoundUI();
      switched = true;
    }
    var req = ++demoReq;
    withAudio(function () {
      // Ignore a late start: the audio may only unlock after the demo was stopped or restarted.
      if (req !== demoReq || demoPlaying || !el || el.hidden) return;
      cancelPending();
      var tempo = Number(demoData && demoData.tempo) || 80;
      demoSpb = 60 / tempo;
      demoBus = ctx.createGain();
      demoBus.gain.value = 0.75;
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      demoBus.connect(comp);
      comp.connect(master);
      demoPlaying = true;
      demoIdx = 0;
      demoStart = ctx.currentTime + 0.15;
      setLcd('lit', LCD_PLAYING);
      if (demoBtn) demoBtn.setAttribute('aria-pressed', 'true');
      if (noBtn) noBtn.disabled = false;
      setStatus((switched ? 'Sound switched on for the demo. ' : '') + 'Playing ' + ((demoData && demoData.title) || 'the demo') + '. It repeats until you press NO or Escape.');
      demoSchedule();
      demoTick = setInterval(demoSchedule, 60);
    });
  }

  /* Started from the terminal (piano --demo): typing the command is the deliberate gesture, so there is no hold.
     If the browser still will not start audio, the display lights and the next tap or key starts it. */
  function autoDemo() {
    loadDemo().then(function () {
      if (!el || el.hidden || demoPlaying) return;
      startDemo();
      if (!demoNoteList().length) return;
      pendingTimer = setTimeout(function () {
        pendingTimer = null;
        if (demoPlaying || !el || el.hidden) return;
        demoPending = true;
        setLcd('lit', LCD_PLAYING);
        if (noBtn) noBtn.disabled = false;
        setStatus('Tap or press any key to start the demo.');
        pendingHandler = function (e) {
          if (e.type === 'keydown' && e.key === 'Escape') return;
          if (e.target && e.target.closest && e.target.closest('.aw-hw-no, .aw-hw-btn')) return;
          cancelPending();
          startDemo();
        };
        document.addEventListener('pointerdown', pendingHandler, true);
        document.addEventListener('keydown', pendingHandler, true);
      }, 600);
    });
  }

  // The round panel buttons read as on the hardware: the sign above the word.
  function hwLabel(btn, sign, word) {
    var a = AW.el('span', 'aw-hw-sign');
    a.textContent = sign;
    var b = AW.el('span', 'aw-hw-word');
    b.textContent = word;
    btn.appendChild(a);
    btn.appendChild(b);
  }

  function clearHold() {
    holding = false;
    if (holdTimer) clearTimeout(holdTimer);
    holdTimer = null;
    holdSteps.forEach(function (t) { clearTimeout(t); });
    holdSteps = [];
    if (demoBtn) demoBtn.classList.remove('is-down');
  }

  function beginHold() {
    if (holding) return;
    if (demoPlaying || demoPending) {
      stopDemo();
      setStatus('Demo stopped.');
      return;
    }
    holding = true;
    loadDemo();
    if (demoBtn) demoBtn.classList.add('is-down');
    setLcd('holding', LCD_LOADING);
    // Reduced motion: the backlight comes on in three steps instead of a sweep.
    if (AW.reducedMotion && AW.reducedMotion()) {
      lcdEl.style.setProperty('--fill', '0%');
      [1, 2].forEach(function (i) {
        holdSteps.push(setTimeout(function () { lcdEl.style.setProperty('--fill', Math.round(i * 100 / 3) + '%'); }, i * HOLD_MS / 3));
      });
    }
    holdTimer = setTimeout(function () {
      clearHold();
      var go = function () {
        if (!el || el.hidden) return;
        startDemo();
      };
      if (demoData) go();
      else loadDemo().then(go);
    }, HOLD_MS);
  }

  function abortHold(silent) {
    if (!holding) return;
    clearHold();
    setLcd('idle', LCD_IDLE);
    if (!silent) setStatus('Hold Demo for 3 seconds to play it.');
  }

  function resetProgress() {
    abortHold(true);
    stopDemo();
    found = {};
    tenorUnlocked = false;
    voice = 'piano';
    octave = 0;
    recent = [];
    AW.saveJSON(STORAGE_KEY, null);
    syncVoiceUI();
    syncOctaveUI();
    renderProgress();
    renderTrailAndPips();
    setStatus('Progress reset. Every phrase is waiting to be found again.');
  }

  function segBtn(label, aria, fn) {
    var b = AW.el('button', 'aw-seg-btn');
    b.type = 'button';
    b.textContent = label;
    if (aria) b.setAttribute('aria-label', aria);
    b.addEventListener('click', fn);
    return b;
  }

  function build() {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.textContent = css;
      document.head.appendChild(styleEl);
    }

    el = AW.el('div', 'aw-piano');
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Pocket Synth keyboard');

    var inner = AW.el('div', 'aw-piano-inner');

    // Top row: Sound, Octave, Voice (hidden until unlocked), Phrases, Demo, Reset, Close
    var top = AW.el('div', 'aw-piano-top');
    var controls = AW.el('div', 'aw-piano-controls');

    sndBtn = AW.toggleBtn('Sound', soundOn, function () {
      if (!soundOn) {
        if (!ensureAudio()) {
          setStatus('Web Audio is unavailable in this browser.');
          return;
        }
        soundOn = true;
        AW.setSound('piano', true);
        syncSoundUI();
        withAudio(function () {
          setStatus('Sound on (' + (voice === 'tenor' ? 'Tenor Sax' : 'Piano') + ').');
        });
      } else {
        soundOn = false;
        AW.setSound('piano', false);
        stopDemo();
        syncSoundUI();
        setStatus('Sound off.');
      }
    });
    syncSoundUI();
    controls.appendChild(sndBtn);

    // Octave switcher (-1 / 0 / +1)
    var octWrap = AW.el('div', 'aw-piano-seg');
    octWrap.setAttribute('role', 'group');
    octWrap.setAttribute('aria-label', 'Octave shift');
    var octLbl = AW.el('span', 'aw-piano-seg-lbl');
    octLbl.textContent = 'Oct';
    octWrap.appendChild(octLbl);
    [-1, 0, 1].forEach(function (val) {
      var b = segBtn(val > 0 ? '+1' : String(val), 'Octave ' + (val > 0 ? 'plus 1' : val), function () {
        octave = val;
        syncOctaveUI();
        saveState();
        setStatus('Octave shifted to ' + (val > 0 ? '+1' : val) + '.');
      });
      octBtns[String(val)] = b;
      octWrap.appendChild(b);
    });
    syncOctaveUI();
    controls.appendChild(octWrap);

    // Voice switcher (visible once Tenor Sax is unlocked)
    voiceGroup = AW.el('div', 'aw-piano-seg');
    voiceGroup.setAttribute('role', 'group');
    voiceGroup.setAttribute('aria-label', 'Voice selector');
    var vLbl = AW.el('span', 'aw-piano-seg-lbl');
    vLbl.textContent = 'Voice';
    voiceGroup.appendChild(vLbl);
    [['piano', 'Piano'], ['tenor', 'Tenor Sax']].forEach(function (pair) {
      var b = segBtn(pair[1], '', function () {
        voice = pair[0];
        syncVoiceUI();
        saveState();
        setStatus('Voice: ' + pair[1] + '.');
      });
      voiceBtns[pair[0]] = b;
      voiceGroup.appendChild(b);
    });
    syncVoiceUI();
    controls.appendChild(voiceGroup);

    hintBtn = AW.toggleBtn('Phrases', false, function () {
      hintVisible = !hintVisible;
      hintBox.hidden = !hintVisible;
      hintBtn.setAttribute('aria-pressed', hintVisible ? 'true' : 'false');
    });
    hintBtn.setAttribute('aria-controls', 'aw-piano-hint');
    controls.appendChild(hintBtn);

    var resetBtn = AW.el('button', 'chip');
    resetBtn.type = 'button';
    resetBtn.textContent = 'Reset';
    resetBtn.setAttribute('aria-label', 'Reset found phrases and the Tenor Sax unlock');
    resetBtn.addEventListener('click', resetProgress);
    controls.appendChild(resetBtn);

    var closeBtn = AW.el('button', 'chip');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Close';
    closeBtn.setAttribute('aria-label', 'Close the keyboard');
    closeBtn.addEventListener('click', close);

    top.appendChild(controls);
    top.appendChild(closeBtn);

    // Display panel: an LCD that lights up while Demo is held, the Demo button and a round NO button to stop.
    var panel = AW.el('div', 'aw-piano-panel');
    lcdEl = AW.el('div', 'aw-lcd');
    lcdEl.setAttribute('aria-hidden', 'true');
    var glass = AW.el('div', 'aw-lcd-glass dm-matrix');
    lcdFill = AW.el('div', 'aw-lcd-fill');
    lcdText = AW.el('div', 'aw-lcd-text');
    renderLcdText(LCD_IDLE);
    glass.appendChild(lcdFill);
    glass.appendChild(lcdText);
    lcdEl.appendChild(glass);

    var holdHint = AW.el('span', 'visually-hidden');
    holdHint.id = 'aw-piano-demo-hint';
    holdHint.textContent = 'Hold for 3 seconds to play the demo, Chopin\'s Prelude in D-flat major, Op. 28 No. 15. Press again, NO or Escape to stop.';
    holdHint.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';

    demoBtn = AW.el('button', 'aw-hw-btn');
    demoBtn.type = 'button';
    demoBtn.textContent = 'Demo';
    demoBtn.title = 'Hold for 3 seconds to play the demo';
    demoBtn.setAttribute('aria-pressed', 'false');
    demoBtn.setAttribute('aria-describedby', holdHint.id);
    demoBtn.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      e.preventDefault();
      beginHold();
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (type) {
      demoBtn.addEventListener(type, function () { abortHold(false); });
    });
    demoBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    demoBtn.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) beginHold();
    });
    demoBtn.addEventListener('keyup', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      abortHold(false);
    });
    demoBtn.addEventListener('blur', function () { abortHold(true); });

    noBtn = AW.el('button', 'aw-hw-btn aw-hw-no');
    noBtn.type = 'button';
    hwLabel(noBtn, '\u2212', 'NO');
    noBtn.disabled = true;
    noBtn.title = 'Stop the demo';
    noBtn.setAttribute('aria-label', 'Stop the demo');
    noBtn.addEventListener('click', function () {
      if (!demoPlaying && !demoPending) return;
      stopDemo();
      setStatus('Demo stopped.');
      if (demoBtn) demoBtn.focus();
    });

    panel.appendChild(lcdEl);
    panel.appendChild(demoBtn);
    // +/YES sits beside −/NO as on the real panel. It does nothing, so it is kept out of the tab order and hidden from screen readers.
    var yesBtn = AW.el('button', 'aw-hw-btn aw-hw-no aw-hw-yes');
    yesBtn.type = 'button';
    hwLabel(yesBtn, '+', 'YES');
    yesBtn.tabIndex = -1;
    yesBtn.setAttribute('aria-hidden', 'true');

    panel.appendChild(noBtn);
    panel.appendChild(yesBtn);
    panel.appendChild(holdHint);

    // Phrase book: every phrase, with what has been found
    hintBox = AW.el('div', 'aw-piano-hint');
    hintBox.id = 'aw-piano-hint';
    hintBox.hidden = true;
    hintList = AW.el('ul', 'aw-piano-hint-list');
    hintList.setAttribute('aria-label', 'Phrase book');
    hintBox.appendChild(hintList);

    // Meta row: note trail, phrase progress pips, found count, live status caption
    var meta = AW.el('div', 'aw-piano-meta');

    var trailWrap = AW.el('div', 'aw-piano-trail-wrap');
    var trailLbl = AW.el('span', 'aw-piano-lbl');
    trailLbl.textContent = 'Trail';
    trailEl = AW.el('div', 'aw-piano-trail');
    trailEl.setAttribute('aria-label', 'Recent notes');
    trailWrap.appendChild(trailLbl);
    trailWrap.appendChild(trailEl);

    var pipsWrap = AW.el('div', 'aw-pips-wrap');
    pipsLblEl = AW.el('span', 'aw-piano-lbl');
    pipsEl = AW.el('div', 'aw-pips');
    pipsEl.setAttribute('aria-hidden', 'true');
    pipsWrap.appendChild(pipsLblEl);
    pipsWrap.appendChild(pipsEl);

    countEl = AW.el('span', 'aw-piano-count');

    capEl = AW.el('span', 'aw-piano-cap');
    capEl.setAttribute('data-cap', '');
    capEl.setAttribute('role', 'status');
    capEl.setAttribute('aria-live', 'polite');
    capEl.textContent = soundOn ? 'Keys A to K play. Sound is on.' : 'Keys A to K play. Sound starts off.';

    meta.appendChild(trailWrap);
    meta.appendChild(pipsWrap);
    meta.appendChild(countEl);
    meta.appendChild(capEl);

    // Completion panel, shown once every phrase is found
    doneEl = AW.el('div', 'aw-piano-done');
    doneEl.hidden = true;
    doneEl.appendChild(AW.stamp(['SESSION', 'SIGNED']));
    var doneText = AW.el('div', 'aw-piano-done-text');
    var dh = AW.el('p', 'aw-piano-done-title');
    dh.textContent = (data && data.completion_title) || 'Session signed off';
    var dp = AW.el('p', 'aw-piano-done-note');
    dp.textContent = (data && data.completion_note) || '';
    doneText.appendChild(dh);
    doneText.appendChild(dp);
    doneEl.appendChild(doneText);

    // Keys row
    keysEl = AW.el('div', 'aw-keys');
    keyBtns = [];
    KEYS.forEach(function (k) {
      var b = AW.el('button', 'aw-key' + (k[3] ? ' black' : ''));
      b.type = 'button';
      b.setAttribute('aria-label', k[1] + ' (key ' + k[0].toUpperCase() + ')');
      var noteSpan = AW.el('span', 'aw-key-note');
      noteSpan.textContent = k[1];
      var bindSpan = AW.el('span', 'aw-key-bind');
      bindSpan.textContent = k[0].toUpperCase();
      b.appendChild(noteSpan);
      b.appendChild(bindSpan);

      b.addEventListener('pointerdown', function (e) {
        if (e.button && e.button !== 0) return;
        lastPointerTime = Date.now();
        press(k, b, false);
      });
      b.addEventListener('click', function () {
        if (Date.now() - lastPointerTime < 450) return;
        press(k, b, false);
      });

      keyBtns.push(b);
      keysEl.appendChild(b);
    });

    inner.appendChild(top);
    inner.appendChild(panel);
    inner.appendChild(hintBox);
    inner.appendChild(meta);
    inner.appendChild(doneEl);
    inner.appendChild(keysEl);
    el.appendChild(inner);
    document.body.appendChild(el);

    renderProgress();
    renderTrailAndPips();

    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (holding) { abortHold(true); setStatus('Demo cancelled.'); return; }
        if (demoPlaying || demoPending) { stopDemo(); setStatus('Demo stopped.'); return; }
        close();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (!el || el.hidden || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      var key = e.key.toLowerCase();
      for (var i = 0; i < KEYS.length; i++) {
        if (KEYS[i][0] === key) {
          press(KEYS[i], keyBtns[i], false);
          return;
        }
      }
    });
  }

  function open(btn) {
    opener = btn || null;
    if (!el) {
      restoreState();
      build();
    }
    el.hidden = false;
    if (sndBtn && sndBtn.focus) sndBtn.focus();
  }

  function close() {
    abortHold(true);
    if (demoPlaying || demoPending) setStatus('Demo stopped.');
    stopDemo();
    if (!el) return;
    el.hidden = true;
    if (opener && opener.focus) opener.focus();
  }

  AW.egg('piano', {
    toggle: function (b) {
      if (el && !el.hidden) close();
      else load().then(function () { open(b); });
    },
    // open(opener, { demo: true }) is used by the terminal's piano and piano --demo commands.
    open: function (b, opts) {
      return load().then(function () {
        if (!el || el.hidden) open(b);
        if (opts && opts.demo) autoDemo();
      });
    },
    stop: close
  });
})();
