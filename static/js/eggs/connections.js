/* Interactive dependency graph: hover/focus to preview, click or Enter/Space to pin a neighbourhood, inspect neighbours below.
   Pinned nodes count as explored (saved in aw-connections-progress); pinning every node completes the egg. */
(function () {
  'use strict';

  var AW = window.AW;
  var svg = document.querySelector('[data-graph]');
  if (!svg) return;

  var SVG_NS = svg.namespaceURI;
  var nodes = Array.prototype.slice.call(svg.querySelectorAll('.node'));
  var edges = Array.prototype.slice.call(svg.querySelectorAll('.edge'));

  var styleEl = null;
  var pulseLayer = null;
  var inspector = null;
  var bound = false;
  var active = false;
  var pinnedId = null;
  var previewId = null;

  var STORAGE_KEY = 'aw-connections-progress';
  var pageEl = svg.closest('[data-egg-page]');
  var explored = {};
  var tools = null, countEl = null, nodeListEl = null, doneEl = null, liveEl = null, resetBtn = null;

  var nodeMap = {};
  var adj = {};

  nodes.forEach(function (n) {
    var id = n.dataset.id;
    nodeMap[id] = {
      id: id,
      el: n,
      label: n.textContent.trim(),
      isCenter: n.classList.contains('center')
    };
    adj[id] = [];
  });

  edges.forEach(function (e) {
    var a = e.dataset.a;
    var b = e.dataset.b;
    if (adj[a] && adj[b]) {
      if (adj[a].indexOf(b) === -1) adj[a].push(b);
      if (adj[b].indexOf(a) === -1) adj[b].push(a);
    }
  });

  var css =
    '.graph .node rect{transition:fill .18s ease,stroke .18s ease,stroke-width .18s ease,opacity .18s ease}' +
    '.graph .edge{transition:stroke .18s ease,stroke-width .18s ease,opacity .18s ease}' +
    '.graph .node.pinned rect{stroke:var(--accent,#1f5f7a);stroke-width:3.5;fill:color-mix(in srgb,var(--accent,#1f5f7a) 16%,var(--surface,#ece4d3))}' +
    '.graph .node.center.pinned rect{fill:var(--accent,#1f5f7a);stroke:var(--focus,#9a3b00);stroke-width:3.5}' +
    '.aw-edge-pulse{fill:none;stroke:var(--accent-ink,#fff);stroke-width:2.4;stroke-linecap:round;stroke-dasharray:5 27;opacity:.92;pointer-events:none}' +
    '@media(prefers-reduced-motion:no-preference){.aw-edge-pulse{animation:aw-conn-flow 1.35s linear infinite}}' +
    '@keyframes aw-conn-flow{from{stroke-dashoffset:32}to{stroke-dashoffset:0}}' +
    '.aw-conn-inspector{max-width:680px;margin:14px 0 22px;padding:14px 16px;border-radius:10px;background:var(--surface,#ece4d3);border:1px solid color-mix(in srgb,var(--muted,#4b5256) 35%,transparent);color:var(--ink,#26292b)}' +
    '.aw-conn-inspector[hidden]{display:none}' +
    '.aw-conn-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;margin-bottom:6px}' +
    '.aw-conn-title-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px}' +
    '.aw-conn-title{font-family:var(--head,sans-serif);font-size:1.05rem;font-weight:600;margin:0;color:var(--ink)}' +
    '.aw-conn-badge{display:inline-flex;align-items:center;font-family:var(--head,sans-serif);font-size:.74rem;font-weight:600;text-transform:uppercase;letter-spacing:.05em;padding:2px 9px;border-radius:999px;background:var(--bg,#f6f1e7);border:1px solid color-mix(in srgb,var(--muted) 40%,transparent);color:var(--muted)}' +
    '.aw-conn-badge.is-pinned{background:var(--accent,#1f5f7a);border-color:var(--accent,#1f5f7a);color:var(--accent-ink,#fff)}' +
    '.aw-conn-meta{margin:0 0 10px;font-size:.92rem;color:var(--muted)}' +
    '.aw-conn-meta:last-child{margin-bottom:0}' +
    '.aw-conn-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}' +
    '.aw-conn-chips-lbl{font-family:var(--head,sans-serif);font-size:.76rem;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin-right:4px}' +
    '.aw-conn-chip{font-size:.84rem;padding:4px 12px;min-height:30px;background:var(--bg,#f6f1e7)}' +
    '.aw-conn-unpin{font-size:.82rem;padding:3px 11px;min-height:28px}' +
    '.aw-conn-tools{max-width:680px;margin:14px 0 0}' +
    '.aw-conn-tools[hidden]{display:none}' +
    '.aw-conn-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;margin:0 0 8px}' +
    '.aw-conn-count{font-family:var(--mono,monospace);font-size:.86rem;color:var(--muted)}' +
    '.aw-conn-count.is-done{color:var(--accent)}' +
    '.aw-conn-nodes{display:flex;flex-wrap:wrap;gap:6px;list-style:none;margin:0;padding:0}' +
    '.aw-conn-nodes li{max-width:none}' +
    '.aw-conn-node{font-size:.84rem;padding:4px 12px;min-height:36px;text-align:left}' +
    '.aw-conn-node.is-explored::before{content:"\\2713\\00a0";color:var(--accent)}' +
    '.aw-conn-node[aria-pressed="true"]{background:var(--accent,#1f5f7a);border-color:var(--accent,#1f5f7a);color:var(--accent-ink,#fff)}' +
    '.aw-conn-node[aria-pressed="true"]::before{color:inherit}' +
    '.aw-conn-done{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin:12px 0 0;padding:12px 14px;border-radius:10px;border:2px solid var(--accent);background:color-mix(in srgb,var(--accent) 10%,var(--surface,#ece4d3))}' +
    '.aw-conn-done[hidden]{display:none}' +
    '.aw-conn-done-text{flex:1;min-width:min(100%,200px)}' +
    '.aw-conn-done-title{margin:0 0 2px;font-family:var(--head,sans-serif);font-weight:600;font-size:1.02rem;color:var(--accent);max-width:none}' +
    '.aw-conn-done-note{margin:0;font-size:.92rem;color:var(--ink);max-width:none}' +
    '@media(max-width:520px){.aw-conn-node{flex:1 1 100%}.aw-conn-inspector{padding:12px}}' +
    '@media(prefers-reduced-motion:reduce){.graph .node rect,.graph .edge{transition:none!important}.aw-edge-pulse{animation:none!important}}';

  function ensureStyles() {
    if (styleEl) return;
    styleEl = document.createElement('style');
    styleEl.textContent = css;
    document.head.appendChild(styleEl);
  }

  function ensurePulseLayer() {
    if (pulseLayer && pulseLayer.parentNode === svg) return;
    pulseLayer = document.createElementNS(SVG_NS, 'g');
    pulseLayer.setAttribute('class', 'aw-pulse-layer');
    pulseLayer.setAttribute('aria-hidden', 'true');
    var firstNode = svg.querySelector('.node');
    if (firstNode) svg.insertBefore(pulseLayer, firstNode);
    else svg.appendChild(pulseLayer);
  }

  function ensureInspector() {
    if (inspector) return;
    inspector = document.createElement('div');
    inspector.className = 'aw-conn-inspector';
    inspector.setAttribute('data-conn-inspector', '');
    inspector.setAttribute('aria-live', 'polite');
    svg.insertAdjacentElement('afterend', inspector);
  }

  /* Progress: which nodes have been pinned at least once. */
  function readProgress() {
    var p = AW.loadJSON(STORAGE_KEY, null);
    var out = {};
    if (p && p.explored && typeof p.explored === 'object') {
      Object.keys(p.explored).forEach(function (id) { if (nodeMap[id]) out[id] = p.explored[id]; });
    }
    return out;
  }

  function exploredCount() {
    return nodes.filter(function (n) { return explored[n.dataset.id]; }).length;
  }

  function allExplored() {
    return nodes.length > 0 && exploredCount() === nodes.length;
  }

  function markExplored(id) {
    if (explored[id]) return false;
    explored[id] = Date.now();
    AW.saveJSON(STORAGE_KEY, { explored: explored });
    return true;
  }

  function ensureTools() {
    if (tools) return;
    tools = AW.el('section', 'aw-conn-tools');
    tools.setAttribute('aria-label', 'Explore the nodes');

    var bar = AW.el('div', 'aw-conn-bar');
    countEl = AW.el('span', 'aw-conn-count');
    resetBtn = AW.el('button', 'chip aw-conn-unpin');
    resetBtn.type = 'button';
    resetBtn.textContent = 'Reset';
    resetBtn.addEventListener('click', resetProgress);
    bar.appendChild(countEl);
    bar.appendChild(resetBtn);
    tools.appendChild(bar);

    nodeListEl = AW.el('ul', 'aw-conn-nodes');
    nodeListEl.setAttribute('aria-label', 'Nodes');
    tools.appendChild(nodeListEl);

    doneEl = AW.el('div', 'aw-conn-done');
    doneEl.hidden = true;
    doneEl.appendChild(AW.stamp(['ALL', 'MAPPED']));
    var t = AW.el('div', 'aw-conn-done-text');
    var dt = AW.el('p', 'aw-conn-done-title');
    dt.textContent = (pageEl && pageEl.dataset.doneTitle) || 'Everything connects';
    var dn = AW.el('p', 'aw-conn-done-note');
    dn.textContent = (pageEl && pageEl.dataset.doneNote) || '';
    t.appendChild(dt);
    t.appendChild(dn);
    doneEl.appendChild(t);
    tools.appendChild(doneEl);

    liveEl = AW.liveRegion();
    tools.appendChild(liveEl);

    inspector.insertAdjacentElement('beforebegin', tools);
  }

  function renderTools() {
    if (!tools) return;
    var n = exploredCount(), total = nodes.length, done = allExplored();
    countEl.textContent = 'Explored ' + n + ' of ' + total;
    countEl.classList.toggle('is-done', done);
    resetBtn.disabled = n === 0;
    nodeListEl.textContent = '';
    nodes.forEach(function (node) {
      var id = node.dataset.id, info = nodeMap[id];
      var li = document.createElement('li');
      var b = AW.el('button', 'chip aw-conn-node' + (explored[id] ? ' is-explored' : ''));
      b.type = 'button';
      b.textContent = info.label;
      b.setAttribute('aria-pressed', pinnedId === id ? 'true' : 'false');
      b.setAttribute('aria-label', info.label + (explored[id] ? ', explored' : ', not yet explored'));
      b.addEventListener('click', function () {
        if (pinnedId === id) unpin();
        else pin(id);
        var again = nodeListEl.querySelector('[data-node="' + id + '"]');
        if (again) again.focus();
      });
      b.setAttribute('data-node', id);
      li.appendChild(b);
      nodeListEl.appendChild(li);
    });
    doneEl.hidden = !done;
    if (AW.complete) AW.complete('map', done);
  }

  function resetProgress() {
    explored = {};
    AW.saveJSON(STORAGE_KEY, null);
    unpin();
    AW.announce(liveEl, 'Exploration reset. 0 of ' + nodes.length + ' nodes explored.');
    var first = nodeListEl && nodeListEl.querySelector('button');
    if (first) first.focus();
  }

  function clearPulses() {
    if (pulseLayer) pulseLayer.textContent = '';
  }

  function updatePulses(litEdges) {
    ensurePulseLayer();
    clearPulses();
    if (!litEdges.length || (AW && AW.reducedMotion && AW.reducedMotion())) return;

    litEdges.forEach(function (edge, idx) {
      var p = document.createElementNS(SVG_NS, 'line');
      p.setAttribute('class', 'aw-edge-pulse');
      p.setAttribute('x1', edge.getAttribute('x1'));
      p.setAttribute('y1', edge.getAttribute('y1'));
      p.setAttribute('x2', edge.getAttribute('x2'));
      p.setAttribute('y2', edge.getAttribute('y2'));
      p.style.animationDelay = (-idx * 0.22) + 's';
      pulseLayer.appendChild(p);
    });
  }

  function renderInspector(id, isPinned) {
    ensureInspector();
    inspector.textContent = '';

    if (!id || !nodeMap[id]) {
      var idleHead = document.createElement('div');
      idleHead.className = 'aw-conn-head';
      var idleTitleRow = document.createElement('div');
      idleTitleRow.className = 'aw-conn-title-row';
      var idleTitle = document.createElement('h3');
      idleTitle.className = 'aw-conn-title';
      idleTitle.textContent = 'Node Inspector';
      var idleBadge = document.createElement('span');
      idleBadge.className = 'aw-conn-badge';
      idleBadge.textContent = 'Ready';
      idleTitleRow.appendChild(idleTitle);
      idleTitleRow.appendChild(idleBadge);
      idleHead.appendChild(idleTitleRow);

      var idleMeta = document.createElement('p');
      idleMeta.className = 'aw-conn-meta';
      idleMeta.textContent = 'Hover or focus a node to preview its connections. Click or press Enter to pin it.';

      inspector.appendChild(idleHead);
      inspector.appendChild(idleMeta);
      return;
    }

    var info = nodeMap[id];
    var neighbours = adj[id] || [];

    var head = document.createElement('div');
    head.className = 'aw-conn-head';

    var titleRow = document.createElement('div');
    titleRow.className = 'aw-conn-title-row';

    var title = document.createElement('h3');
    title.className = 'aw-conn-title';
    title.textContent = info.label;

    var badge = document.createElement('span');
    badge.className = 'aw-conn-badge' + (isPinned ? ' is-pinned' : '');
    badge.textContent = isPinned ? 'Pinned' : 'Preview';

    titleRow.appendChild(title);
    titleRow.appendChild(badge);
    head.appendChild(titleRow);

    if (isPinned) {
      var unpinBtn = document.createElement('button');
      unpinBtn.type = 'button';
      unpinBtn.className = 'chip aw-conn-unpin';
      unpinBtn.textContent = 'Unpin (Esc)';
      unpinBtn.addEventListener('click', function () {
        unpin();
      });
      head.appendChild(unpinBtn);
    }

    var meta = document.createElement('p');
    meta.className = 'aw-conn-meta';
    var countText = neighbours.length === 1 ? '1 connection' : neighbours.length + ' connections';
    meta.textContent = countText + (info.isCenter ? ' (central hub linking every pair)' : '');

    inspector.appendChild(head);
    inspector.appendChild(meta);

    if (neighbours.length) {
      var chipsRow = document.createElement('div');
      chipsRow.className = 'aw-conn-chips';
      var chipsLbl = document.createElement('span');
      chipsLbl.className = 'aw-conn-chips-lbl';
      chipsLbl.textContent = 'Connected to';
      chipsRow.appendChild(chipsLbl);

      neighbours.forEach(function (nid) {
        var nInfo = nodeMap[nid];
        if (!nInfo) return;
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chip aw-conn-chip';
        chip.textContent = nInfo.label;
        chip.addEventListener('click', function (e) {
          pin(nid);
          if (e.detail === 0 && nInfo.el && nInfo.el.focus) {
            nInfo.el.focus();
          }
        });
        chipsRow.appendChild(chip);
      });

      inspector.appendChild(chipsRow);
    }
  }

  function light(id, isPinned) {
    var near = {};
    near[id] = true;
    var litEdges = [];

    edges.forEach(function (e) {
      var on = e.dataset.a === id || e.dataset.b === id;
      e.classList.toggle('lit', on);
      if (on) {
        near[e.dataset.a] = true;
        near[e.dataset.b] = true;
        litEdges.push(e);
      }
    });

    nodes.forEach(function (n) {
      var nid = n.dataset.id;
      n.classList.toggle('lit', !!near[nid]);
      n.classList.toggle('dim', !near[nid]);
      n.classList.toggle('pinned', isPinned && nid === id);
      n.setAttribute('aria-pressed', isPinned && nid === id ? 'true' : 'false');
    });

    updatePulses(litEdges);
    renderInspector(id, isPinned);
  }

  function clearVisuals() {
    previewId = null;
    edges.forEach(function (e) { e.classList.remove('lit'); });
    nodes.forEach(function (n) {
      n.classList.remove('lit', 'dim', 'pinned');
      n.setAttribute('aria-pressed', 'false');
    });
    clearPulses();
  }

  function pin(id) {
    if (!active || !nodeMap[id]) return;
    pinnedId = id;
    previewId = null;
    if (AW && AW.found) AW.found('map');
    var fresh = markExplored(id);
    light(id, true);
    renderTools();
    if (fresh && liveEl) {
      var msg = 'Explored ' + exploredCount() + ' of ' + nodes.length + '.';
      if (allExplored()) msg += ' ' + ((pageEl && pageEl.dataset.doneTitle) || 'Everything connects') + '.';
      AW.announce(liveEl, msg);
    }
  }

  function unpin() {
    pinnedId = null;
    clearVisuals();
    renderInspector(null, false);
    renderTools();
  }

  function bindOnce() {
    if (bound) return;
    bound = true;

    nodes.forEach(function (n) {
      var id = n.dataset.id;
      n.addEventListener('mouseenter', function () {
        if (!active || pinnedId) return;
        previewId = id;
        light(id, false);
      });
      n.addEventListener('focus', function () {
        if (!active || pinnedId) return;
        previewId = id;
        light(id, false);
      });
      n.addEventListener('mouseleave', function () {
        if (!active || pinnedId) return;
        if (previewId === id) {
          clearVisuals();
          renderInspector(null, false);
        }
      });
      n.addEventListener('blur', function () {
        if (!active || pinnedId) return;
        if (previewId === id) {
          clearVisuals();
          renderInspector(null, false);
        }
      });
      n.addEventListener('click', function (e) {
        if (!active) return;
        e.stopPropagation();
        if (pinnedId === id) unpin();
        else pin(id);
      });
      n.addEventListener('keydown', function (e) {
        if (!active) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (pinnedId === id) unpin();
          else pin(id);
        } else if (e.key === 'Escape' && pinnedId) {
          e.preventDefault();
          unpin();
        }
      });
    });

    svg.addEventListener('click', function (e) {
      if (!active || !pinnedId) return;
      if (e.target === svg) unpin();
    });

    document.addEventListener('keydown', function (e) {
      if (active && pinnedId && e.key === 'Escape') {
        unpin();
      }
    });
  }

  function start() {
    ensureStyles();
    ensurePulseLayer();
    ensureInspector();
    ensureTools();
    bindOnce();

    active = true;
    pinnedId = null;
    previewId = null;
    explored = readProgress();

    svg.removeAttribute('aria-hidden');
    nodes.forEach(function (n) {
      n.setAttribute('tabindex', '0');
      n.setAttribute('role', 'button');
      n.setAttribute('aria-pressed', 'false');
      n.setAttribute('aria-label', n.textContent.trim() + '. Highlights and pins what it connects to.');
    });

    clearVisuals();
    inspector.hidden = false;
    tools.hidden = false;
    renderInspector(null, false);
    renderTools();
  }

  function stop() {
    active = false;
    pinnedId = null;
    previewId = null;
    clearVisuals();
    if (inspector) {
      inspector.textContent = '';
      inspector.hidden = true;
    }
    if (tools) tools.hidden = true;
  }

  AW.egg('connections', { start: start, stop: stop });
  start();
})();
