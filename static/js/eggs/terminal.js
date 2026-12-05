/* The terminal egg: Service Ops console. Loaded on demand. Opens with backtick or the footer glyph, closes with Esc or exit.
   Commands, help groups, quick chips and canned replies come from data/terminal.yaml (inside /terminal.json as "content").
   Commands tried are saved in aw-terminal-progress; trying every one closes the change. "reset" clears the record. */
(function () {
  'use strict';
  var AW = window.AW;
  var STORAGE_KEY = 'aw-terminal-progress';
  var data = null, content = null, eggsCatalog = null, el = null, out = null, input = null, opener = null;
  var countEl = null;
  var hist = [], hi = 0, timers = [];
  var commands = [], byName = {}, names = [];
  var tried = {};

  var css =
    '.aw-term{position:fixed;left:0;right:0;bottom:0;z-index:60;background:#0e1114;color:#e6edf3;font:13.5px/1.5 ui-monospace,"Cascadia Code","SF Mono",Menlo,Consolas,monospace;max-height:62vh;display:flex;flex-direction:column;border-top:3px solid #ffb000;box-shadow:0 -12px 32px rgba(0,0,0,.48)}' +
    '.aw-term[hidden]{display:none}' +
    '.aw-term-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:8px 16px;background:#161b22;border-bottom:1px solid #2b333d}' +
    '.aw-term-id{display:inline-flex;align-items:center;gap:8px;font-weight:700;font-size:12px;letter-spacing:.04em;color:#e6edf3;white-space:nowrap}' +
    '.aw-term-lamp{width:8px;height:8px;border-radius:50%;background:#34c759;box-shadow:0 0 8px rgba(52,199,89,.7);flex:none}' +
    '.aw-term-chips{display:flex;flex-wrap:wrap;gap:6px;flex:1 1 auto;min-width:0}' +
    '.aw-term-chip{background:#212832;color:#cbd5e1;border:1px solid #384352;border-radius:4px;font:inherit;font-size:12px;line-height:1.2;padding:4px 8px;cursor:pointer;white-space:nowrap}' +
    '.aw-term-chip:hover{background:#2b3442;color:#ffb000;border-color:#ffb000}' +
    '.aw-term-chip:focus-visible,.aw-term-x:focus-visible,.aw-term-link:focus-visible{outline:2px solid #ffb070;outline-offset:2px}' +
    '.aw-term-x{background:#212832;border:1px solid #526071;color:#e6edf3;border-radius:4px;font:inherit;font-size:12px;padding:4px 10px;cursor:pointer;margin-left:auto}' +
    '.aw-term-x:hover{border-color:#ffb000;color:#ffb000}' +
    '.aw-term-out{overflow:auto;padding:12px 16px;margin:0;flex:1;min-height:140px}' +
    '.aw-term-out:focus-visible{outline:2px solid #ffb070;outline-offset:-2px}' +
    '.aw-term-line{margin:0 0 2px;white-space:pre-wrap;word-break:break-word}' +
    '.aw-term-art{margin:4px 0 6px;white-space:pre;overflow-x:auto;color:#67e8f9;line-height:1.28;font-size:12.5px}' +
    '.aw-term-prompt{color:#ffb000;font-weight:700}' +
    '.aw-term-cmd{color:#ffffff;font-weight:600}' +
    '.aw-term-ok{color:#4ade80}' +
    '.aw-term-cyan{color:#67e8f9}' +
    '.aw-term-amber{color:#fbbf24}' +
    '.aw-term-muted{color:#8b949e}' +
    '.aw-term-err{color:#f87171}' +
    '.aw-term-link{color:#67e8f9;text-decoration:underline;text-underline-offset:2px}' +
    '.aw-term-link:hover{color:#ffb000}' +
    '.aw-term-row{display:flex;gap:8px;padding:8px 16px 12px;align-items:center;border-top:1px solid #212832;background:#0e1114}' +
    '.aw-term-row label{white-space:nowrap}' +
    '.aw-term-row input{flex:1;min-width:0;background:transparent;border:0;color:#ffffff;font:inherit;outline:2px solid transparent;padding:4px}' +
    '.aw-term-row input:focus-visible{outline-color:#ffb070}' +
    '@media(max-width:640px){.aw-term{max-height:72vh;font-size:12.5px}.aw-term-head{padding:8px 12px}.aw-term-out{padding:10px 12px}.aw-term-row{padding:8px 12px 10px}.aw-term-art{font-size:11px}}' +
    '.aw-term-count{font-family:inherit;font-size:11px;font-weight:600;color:#8b949e;border:1px solid #384352;border-radius:999px;padding:1px 8px;letter-spacing:0}' +
    '.aw-term-count.is-done{color:#4ade80;border-color:#4ade80}' +
    '.aw-term-stamp{color:#4ade80}' +
    '@media(max-width:640px){.aw-term-head{gap:6px 8px}.aw-term-chips{order:3;flex-basis:100%;flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px}.aw-term-chip{flex:none}}' +
    '@media print{.aw-term{display:none!important}}';


  var FALLBACK = {
    title: 'SERVICE OPS // apswood@london',
    prompt: 'apswood@london:~$',
    quick: ['help', 'clear'],
    not_found: 'Command not found.',
    groups: { core: 'Core' },
    commands: [
      { cmd: 'help', group: 'core', run: 'help' },
      { cmd: 'clear', group: 'core', run: 'clear' },
      { cmd: 'exit', group: 'core', run: 'exit' },
      { cmd: 'status', group: 'core', go: '/status/' },
      { cmd: 'rehearse', group: 'core', go: '/rehearsal/' },
      { cmd: 'cat notice.txt', group: 'core', run: 'notice' }
    ]
  };

  function norm(c) { return String(c || '').toLowerCase().replace(/\s+/g, ' ').trim(); }

  function setContent(c) {
    content = c && Array.isArray(c.commands) && c.commands.length ? c : FALLBACK;
    commands = [];
    byName = {};
    names = [];
    content.commands.forEach(function (c) {
      if (!c || !c.cmd) return;
      var key = norm(c.cmd);
      commands.push(c);
      byName[key] = c;
      names.push(key);
      (c.aliases || []).forEach(function (a) { byName[norm(a)] = c; names.push(norm(a)); });
    });
  }

  function load() {
    return fetch('/terminal.json')
      .then(function (r) { return r.json(); })
      .then(function (d) { data = d; })
      .catch(function () { data = { headline: '', roles: [], tags: {} }; })
      .then(function () {
        setContent(data && data.content);
        var saved = AW.loadJSON(STORAGE_KEY, {});
        tried = saved && saved.tried && typeof saved.tried === 'object' ? saved.tried : {};
      });
  }

  function loadEggs() {
    if (eggsCatalog) return Promise.resolve(eggsCatalog);
    return fetch('/eggs.json')
      .then(function (r) { return r.json(); })
      .then(function (list) { eggsCatalog = Array.isArray(list) ? list : []; return eggsCatalog; })
      .catch(function () { eggsCatalog = []; return eggsCatalog; });
  }

  function countable() {
    return commands.filter(function (c) { return c.count !== false; });
  }

  function triedCount() {
    return countable().filter(function (c) { return tried[norm(c.cmd)]; }).length;
  }

  function allTried() {
    var list = countable();
    return list.length > 0 && triedCount() === list.length;
  }

  function renderCount() {
    if (!countEl) return;
    var n = triedCount(), total = countable().length;
    countEl.textContent = allTried() ? 'Signed off' : n + '/' + total;
    countEl.title = n + ' of ' + total + ' commands tried';
    countEl.setAttribute('aria-label', n + ' of ' + total + ' commands tried' + (allTried() ? ', signed off' : ''));
    countEl.classList.toggle('is-done', allTried());
    if (AW.complete) AW.complete('terminal', allTried());
  }

  // Returns true the first time the visitor completes the set.
  function recordTried(c) {
    if (c.count === false) return false;
    var key = norm(c.cmd);
    if (tried[key]) return false;
    var before = allTried();
    tried[key] = Date.now();
    AW.saveJSON(STORAGE_KEY, { tried: tried });
    renderCount();
    return !before && allTried();
  }

  function clearTimers() {
    while (timers.length) clearTimeout(timers.pop());
  }

  function later(fn, ms) {
    var id = setTimeout(function () {
      var idx = timers.indexOf(id);
      if (idx >= 0) timers.splice(idx, 1);
      fn();
    }, ms);
    timers.push(id);
    return id;
  }

  function mk(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function appendLine(parts) {
    if (!out) return;
    var row = mk('div', 'aw-term-line');
    if (typeof parts === 'string') {
      row.textContent = parts;
    } else if (Array.isArray(parts)) {
      parts.forEach(function (p) {
        if (typeof p === 'string') {
          row.appendChild(document.createTextNode(p));
        } else if (p && p.href) {
          var a = mk('a', 'aw-term-link', p.text || p.href);
          a.href = p.href;
          if (/^https?:\/\//.test(p.href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
          row.appendChild(a);
        } else if (p) {
          row.appendChild(mk('span', p.cls || '', p.text || ''));
        }
      });
    }
    out.appendChild(row);
    out.scrollTop = out.scrollHeight;
  }

  // A data line: a string, or parts with short class names (ok, cyan, amber, muted, err).
  function dataLine(line) {
    if (typeof line === 'string') return appendLine(line);
    if (!Array.isArray(line)) return;
    appendLine(line.map(function (p) {
      if (!p || typeof p === 'string') return p;
      return { text: p.text, href: p.href, cls: p.cls ? 'aw-term-' + p.cls : '' };
    }));
  }

  function print(text, cls) {
    appendLine(cls ? [{ text: text, cls: cls }] : text);
  }

  function appendArt(text, cls) {
    if (!out) return;
    var block = mk('pre', 'aw-term-art' + (cls ? ' ' + cls : ''), text);
    out.appendChild(block);
    out.scrollTop = out.scrollHeight;
  }

  function promptText() { return (content && content.prompt) || 'apswood@london:~$'; }

  function echoPrompt(cmd) {
    appendLine([
      { text: promptText() + ' ', cls: 'aw-term-prompt' },
      { text: cmd, cls: 'aw-term-cmd' }
    ]);
  }

  function clearOutput() {
    clearTimers();
    if (out) out.textContent = '';
  }

  function build() {
    var st = mk('style', '', css);
    document.head.appendChild(st);

    el = mk('div', 'aw-term');
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Service Ops Terminal');
    el.setAttribute('aria-modal', 'false');

    var head = mk('div', 'aw-term-head');
    var id = mk('div', 'aw-term-id');
    var lamp = mk('span', 'aw-term-lamp');
    lamp.setAttribute('aria-hidden', 'true');
    id.appendChild(lamp);
    id.appendChild(mk('span', '', content.title || 'SERVICE OPS'));
    countEl = mk('span', 'aw-term-count');
    id.appendChild(countEl);
    head.appendChild(id);

    var chips = mk('div', 'aw-term-chips');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'Quick-run commands');
    (content.quick || []).forEach(function (cmd) {
      var b = mk('button', 'aw-term-chip', cmd);
      b.type = 'button';
      b.addEventListener('click', function () {
        submit(cmd);
        if (input) input.focus();
      });
      chips.appendChild(b);
    });
    head.appendChild(chips);

    var x = mk('button', 'aw-term-x', 'Close');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close terminal');
    x.addEventListener('click', close);
    head.appendChild(x);

    out = mk('div', 'aw-term-out');
    out.setAttribute('role', 'log');
    out.setAttribute('aria-live', 'polite');
    out.tabIndex = 0;

    var row = mk('div', 'aw-term-row');
    var lab = mk('label', 'aw-term-prompt', promptText());
    lab.htmlFor = 'aw-term-in';
    input = mk('input');
    input.id = 'aw-term-in';
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('aria-label', 'Command');
    row.appendChild(lab);
    row.appendChild(input);

    el.appendChild(head);
    el.appendChild(out);
    el.appendChild(row);
    document.body.appendChild(el);

    input.addEventListener('keydown', onKey);
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        clearOutput();
      }
    });

    renderCount();
    appendLine([
      { text: '[READY] ', cls: 'aw-term-ok' },
      { text: 'London Service Ops Console. Type ', cls: 'aw-term-muted' },
      { text: 'help', cls: 'aw-term-cyan' },
      { text: ' or pick a chip above. ', cls: 'aw-term-muted' },
      { text: 'Ctrl+L', cls: 'aw-term-amber' },
      { text: ' clears.', cls: 'aw-term-muted' }
    ]);
  }

  function open() {
    opener = document.activeElement;
    if (!el) build();
    el.hidden = false;
    input.focus();
  }

  function close() {
    clearTimers();
    if (!el) return;
    el.hidden = true;
    if (opener && opener.focus) opener.focus();
  }

  function submit(v) {
    var trimmed = v.trim();
    echoPrompt(trimmed);
    if (trimmed) {
      hist.push(trimmed);
      hi = hist.length;
      run(trimmed);
    }
  }

  function onKey(e) {
    if (e.key === 'Enter') {
      var v = input.value;
      input.value = '';
      submit(v);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (hi > 0) { hi--; input.value = hist[hi]; }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (hi < hist.length - 1) { hi++; input.value = hist[hi]; }
      else { hi = hist.length; input.value = ''; }
    } else if (e.key === 'Tab' && !e.shiftKey) {
      var p = input.value.toLowerCase();
      if (!p.trim()) return;
      e.preventDefault();
      var m = names.filter(function (c) { return c.indexOf(p) === 0; });
      if (m.length === 1) input.value = m[0];
      else if (m.length > 1) print(m.join('   '), 'aw-term-muted');
    }
  }

  function uptime() {
    var s = String((data && data.service_start) || '').split('-');
    var y = +s[0], mo = +s[1] || 1, n = new Date();
    var months = (n.getFullYear() - y) * 12 + (n.getMonth() + 1 - mo);
    var yrs = Math.floor(months / 12), rem = months % 12;
    return 'up ' + yrs + ' year' + (yrs === 1 ? '' : 's') +
      (rem ? ', ' + rem + ' month' + (rem === 1 ? '' : 's') : '');
  }

  function go(url) {
    close();
    location.href = url;
  }

  function runTraceroute() {
    var roles = (data && data.roles) || [];
    var stepMs = AW.reducedMotion() ? 0 : 190;
    appendLine([
      { text: 'traceroute to ', cls: 'aw-term-muted' },
      { text: 'career (london)', cls: 'aw-term-cyan' },
      { text: ', ' + (roles.length + 1) + ' hops max', cls: 'aw-term-muted' }
    ]);

    function showHop(i) {
      var r = roles[i];
      var ms = (3 + i * 7 + (i % 3) * 2).toFixed(1);
      appendLine([
        { text: ' ' + (i + 1) + '  ', cls: 'aw-term-muted' },
        { text: r.title, cls: 'aw-term-cyan' },
        { text: ' (' + r.org + ', ' + String(r.from).slice(0, 4) + ')  ', cls: 'aw-term-muted' },
        { text: ms + ' ms', cls: 'aw-term-ok' }
      ]);
    }

    function showEnd() {
      appendLine([
        { text: ' ' + (roles.length + 1) + '  ', cls: 'aw-term-muted' },
        { text: 'london', cls: 'aw-term-amber' },
        { text: '  ' + (roles.length * 7 + 9).toFixed(1) + ' ms  ', cls: 'aw-term-ok' },
        { text: 'destination reached', cls: 'aw-term-ok' }
      ]);
    }

    if (stepMs === 0) {
      roles.forEach(function (_, i) { showHop(i); });
      showEnd();
      return;
    }

    roles.forEach(function (_, i) {
      later(function () { showHop(i); }, stepMs * (i + 1));
    });
    later(showEnd, stepMs * (roles.length + 1));
  }

  function runPing() {
    var samples = (content && content.ping) || [];
    if (!samples.length) samples = [{ ms: '12.0', note: 'steady' }];
    var stepMs = AW.reducedMotion() ? 0 : 240;
    appendLine([
      { text: 'PING ', cls: 'aw-term-amber' },
      { text: 'andrew (london.apswood.uk)', cls: 'aw-term-cyan' },
      { text: ': 56 data bytes', cls: 'aw-term-muted' }
    ]);

    function emitPacket(i) {
      var s = samples[i];
      appendLine([
        { text: '64 bytes from london: ', cls: '' },
        { text: 'icmp_seq=' + (i + 1) + ' ttl=64 ', cls: 'aw-term-muted' },
        { text: 'time=' + s.ms + ' ms', cls: 'aw-term-ok' },
        { text: ' (' + s.note + ')', cls: 'aw-term-muted' }
      ]);
    }

    function emitStats() {
      var ms = samples.map(function (s) { return parseFloat(s.ms) || 0; });
      var min = Math.min.apply(null, ms), max = Math.max.apply(null, ms);
      var avg = ms.reduce(function (a, b) { return a + b; }, 0) / ms.length;
      print('--- andrew ping statistics ---', 'aw-term-muted');
      appendLine([
        { text: samples.length + ' packets transmitted, ' + samples.length + ' received, ', cls: '' },
        { text: '0% packet loss', cls: 'aw-term-ok' }
      ]);
      print('round-trip min/avg/max = ' + min.toFixed(1) + '/' + avg.toFixed(1) + '/' + max.toFixed(1) + ' ms (time varies with coffee)', 'aw-term-cyan');
    }

    if (stepMs === 0) {
      samples.forEach(function (_, i) { emitPacket(i); });
      emitStats();
      return;
    }

    samples.forEach(function (_, i) {
      later(function () { emitPacket(i); }, stepMs * (i + 1));
    });
    later(emitStats, stepMs * (samples.length + 1));
  }

  function runEggs() {
    var foundMap = (AW.foundList && AW.foundList()) || {};
    var foundIds = Object.keys(foundMap);
    var countDom = document.querySelector('.eggs-count');
    var fallbackTotal = (countDom && +countDom.dataset.total) || 19;

    loadEggs().then(function (catalog) {
      var total = catalog.length || fallbackTotal;
      var n = foundIds.length;
      var pct = total ? Math.min(100, Math.round((n / total) * 100)) : 0;
      var width = 20;
      var filled = total ? Math.min(width, Math.round((n / total) * width)) : 0;
      var bar = '[' + new Array(filled + 1).join('#') + new Array(width - filled + 1).join('.') + ']';

      appendLine([
        { text: 'EGG TELEMETRY  ', cls: 'aw-term-amber' },
        { text: bar + ' ', cls: 'aw-term-ok' },
        { text: n + ' / ' + total + ' (' + pct + '%)', cls: 'aw-term-cyan' }
      ]);

      if (catalog.length && n > 0) {
        var list = [];
        catalog.forEach(function (item) {
          if (foundMap[item.id]) list.push(item.name || item.id);
        });
        if (list.length) {
          print('Discovered: ' + list.join(', '), 'aw-term-muted');
        }
      } else {
        print('Discovered: ' + (foundIds.length ? foundIds.join(', ') : 'none yet'), 'aw-term-muted');
      }

      if (n >= 3) {
        appendLine([
          { text: 'Field log unlocked -> ', cls: 'aw-term-muted' },
          { href: '/eggs/', text: '/eggs/' }
        ]);
      } else {
        print('Find ' + (3 - n) + ' more to unlock the Egg index in the footer.', 'aw-term-muted');
      }
    });
  }

  function runHelp() {
    var groups = content.groups || {};
    var order = Object.keys(groups);
    commands.forEach(function (c) { if (order.indexOf(c.group) < 0) order.push(c.group); });
    var width = order.reduce(function (m, g) { return Math.max(m, String(groups[g] || g || '').length); }, 0) + 2;
    order.forEach(function (g, gi) {
      var list = commands.filter(function (c) { return c.group === g; }).map(function (c) { return c.cmd; });
      if (!list.length) return;
      var label = String(groups[g] || g || 'Other') + ':';
      while (label.length < width) label += ' ';
      appendLine([
        { text: label, cls: 'aw-term-amber' },
        { text: list.join(', '), cls: gi < 2 ? 'aw-term-cyan' : 'aw-term-muted' }
      ]);
    });
    var n = triedCount(), total = countable().length;
    appendLine([
      { text: n + ' of ' + total + ' commands tried', cls: 'aw-term-muted' },
      { text: allTried() ? '. Signed off.' : '. Type reset to start again.', cls: 'aw-term-muted' }
    ]);
  }

  function printCompletion() {
    var title = content.complete_title || 'CHANGE CLOSED: every command tried.';
    var n = countable().length;
    var mid = n + ' / ' + n + ' COMMANDS';
    var padL = Math.max(1, Math.floor((22 - mid.length) / 2));
    mid = (new Array(padL + 1).join(' ') + mid + '                      ').slice(0, 22);
    var art =
      '  .------------------.\n' +
      ' /   SIGNED  OFF      \\\n' +
      '|' + mid + '|\n' +
      ' \\   CAB APPROVED     /\n' +
      "  '------------------'";
    appendArt(art, 'aw-term-stamp');
    appendLine([{ text: '[COMPLETE] ', cls: 'aw-term-ok' }, { text: title, cls: 'aw-term-amber' }]);
    if (content.complete_note) print(content.complete_note, 'aw-term-muted');
  }

  function runReset() {
    tried = {};
    AW.saveJSON(STORAGE_KEY, null);
    renderCount();
    appendLine([
      { text: '[RESET] ', cls: 'aw-term-amber' },
      { text: 'Command history cleared. 0 of ' + countable().length + ' commands tried.', cls: '' }
    ]);
  }

  function runNotice() {
    fetch('/notice.json')
      .then(function (r) { return r.json(); })
      .then(function (n) {
        print(n.title, 'aw-term-amber');
        n.lines.forEach(function (l) { print(l); });
        AW.found('notice');
      })
      .catch(function () { print('Could not read notice.txt.', 'aw-term-err'); });
  }

  // piano and piano --demo: close the terminal and open the keyboard over the current page.
  function openPiano(demo) {
    close();
    AW.load('piano').then(function (p) { if (p && p.open) p.open(null, { demo: demo }); });
  }

  var HANDLERS = {
    help: runHelp,
    whoami: function () {
      appendLine([
        { text: 'apswood', cls: 'aw-term-ok' },
        { text: ' - ' + ((data && data.headline) || 'Technology Operations & Engineering Leadership'), cls: 'aw-term-cyan' }
      ]);
    },
    uptime: function () {
      appendLine([
        { text: uptime() + ', load average: ', cls: '' },
        { text: 'steady', cls: 'aw-term-ok' }
      ]);
    },
    clear: clearOutput,
    reset: runReset,
    exit: close,
    traceroute: runTraceroute,
    ping: runPing,
    integrity: function () {
      var t = (data && data.tags) || {};
      var total = (t.Led || 0) + (t['Co-led'] || 0) + (t.Contributed || 0) + (t.Supported || 0);
      appendLine([
        { text: '[PASS] ', cls: 'aw-term-ok' },
        { text: 'Counted ' + total + ' published outcomes: ', cls: 'aw-term-cyan' },
        { text: (t.Led || 0) + ' Led, ' + (t['Co-led'] || 0) + ' Co-led, ' + (t.Contributed || 0) + ' Contributed, ' + (t.Supported || 0) + ' Supported.', cls: '' }
      ]);
      print('Every outcome is tagged Led, Co-led, Contributed or Supported. No traitors found.', 'aw-term-muted');
    },
    eggs: runEggs,
    dig: function () {
      close();
      AW.load('dig').then(function (d) { if (d) d.open(); });
    },
    piano: function () { openPiano(false); },
    pianodemo: function () { openPiano(true); },
    notice: runNotice
  };

  function run(v) {
    AW.found('terminal');
    var c = byName[norm(v)];
    if (!c) {
      print(content.not_found || 'Command not found.', 'aw-term-err');
      return;
    }

    var finished = recordTried(c);
    var leaves = !!c.go || c.run === 'exit' || c.run === 'dig' || c.run === 'piano' || c.run === 'pianodemo';
    if (finished && !leaves) later(printCompletion, AW.reducedMotion() ? 0 : 400);

    if (c.run && HANDLERS[c.run]) {
      HANDLERS[c.run]();
    } else {
      if (c.art) appendArt(Array.isArray(c.art) ? c.art.join('\n') : String(c.art));
      var lines = c.out || [];
      if (c.wait && !AW.reducedMotion()) {
        print(c.wait, 'aw-term-muted');
        later(function () { lines.forEach(dataLine); }, +c.delay_ms || 1000);
      } else {
        lines.forEach(dataLine);
      }
    }

    if (c.go) {
      var url = c.go;
      var delay = c.out && c.out.length && !AW.reducedMotion() ? (+c.delay_ms || 0) : 0;
      if (delay) later(function () { go(url); }, delay);
      else go(url);
    }
  }

  AW.egg('terminal', {
    toggle: function () {
      var goNow = function () { if (el && !el.hidden) close(); else open(); };
      if (data) goNow();
      else load().then(goNow);
    },
    open: function () {
      if (data) open();
      else load().then(open);
    },
    stop: close
  });
})();
