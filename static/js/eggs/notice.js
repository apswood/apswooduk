/* The laminated notice, opened from the pin on the Approach page. The terminal prints the same text.
   A modal dialog: Escape, the backdrop or the button closes it, and focus returns to the pin.
   Closing it after reading marks the egg complete. */
(function () {
  'use strict';
  var dlg = null, opener = null;
  var css =
    '.aw-notice{padding:18px 0 0;border:0;background:transparent;max-width:min(560px,calc(100vw - 24px));width:100%;overflow:visible;margin:auto}' +
    '.aw-notice::backdrop{background:rgba(8,12,16,.62);backdrop-filter:blur(2px)}' +
    '.aw-notice-sheet{position:relative;background:#fcf8eb;color:#1e2226;border:6px solid rgba(255,255,255,.52);' +
    'outline:1px solid rgba(20,24,28,.28);border-radius:4px;padding:30px 28px 24px;font:16px/1.58 Georgia,"Times New Roman",serif;' +
    'transform:rotate(-1.1deg);box-shadow:0 18px 42px rgba(0,0,0,.34),0 4px 10px rgba(0,0,0,.18),inset 0 0 0 1px rgba(40,44,48,.16)}' +
    '.aw-notice-sheet::after{content:"";position:absolute;inset:0;border-radius:2px;pointer-events:none;' +
    'background:linear-gradient(126deg,rgba(255,255,255,.42) 0%,rgba(255,255,255,.06) 24%,transparent 42%,rgba(255,255,255,.22) 56%,rgba(255,255,255,0) 70%,rgba(255,255,255,.16) 100%)}' +
    '.aw-notice-pin{position:absolute;top:-22px;left:50%;transform:translateX(-50%);width:36px;height:36px;pointer-events:none;filter:drop-shadow(0 5px 4px rgba(0,0,0,.35))}' +
    '.aw-notice-head{border-top:2px solid #2b2f33;border-bottom:2px solid #2b2f33;padding:9px 0 8px;margin:0 0 1em;text-align:center}' +
    '.aw-notice-ref{margin:0 0 3px;font-family:var(--mono,monospace);font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;color:#555a60;max-width:none}' +
    '.aw-notice h2{font-family:Railway,Georgia,serif;font-size:1.25rem;letter-spacing:.11em;text-transform:uppercase;text-align:center;margin:0;color:#1e2226}' +
    '.aw-notice-body p{margin:.65em 0;max-width:none;color:#1e2226}' +
    '.aw-notice-body p.aw-notice-sign{margin-top:1.1em;padding-top:.7em;border-top:1px dashed rgba(30,34,38,.28);font-style:italic;color:#343a40}' +
    '.aw-notice-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;margin-top:1.2em;padding-top:.9em;border-top:1px solid rgba(30,34,38,.18)}' +
    '.aw-notice-note{margin:0;font-family:var(--mono,monospace);font-size:.74rem;color:#555a60;max-width:none}' +
    '.aw-notice button{font:600 .92rem/1.2 var(--head,Georgia,serif);padding:8px 16px;border:1.5px solid #2b2f33;background:#fffef8;color:#1e2226;border-radius:4px;cursor:pointer;position:relative;z-index:1}' +
    '.aw-notice button:hover{background:#efe8d2}' +
    '.aw-notice button:focus-visible{outline:3px solid #9a3b00;outline-offset:2px}' +
    '@keyframes awNoticeIn{from{opacity:0;transform:translateY(8px) rotate(-2.4deg) scale(.98)}to{opacity:1;transform:translateY(0) rotate(-1.1deg) scale(1)}}' +
    '@media(prefers-reduced-motion:no-preference){.aw-notice[open] .aw-notice-sheet{animation:awNoticeIn .24s cubic-bezier(.2,.7,.2,1) both}}' +
    '@media(prefers-reduced-motion:reduce){.aw-notice[open] .aw-notice-sheet{animation:none}}' +
    '@media(max-width:520px){.aw-notice-sheet{padding:26px 18px 20px;transform:rotate(-.5deg)}}';

  function makePushpinSvg() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 36 36');
    svg.setAttribute('class', 'aw-notice-pin');
    svg.setAttribute('aria-hidden', 'true');

    var defs = document.createElementNS(ns, 'defs');
    var rg = document.createElementNS(ns, 'radialGradient');
    rg.setAttribute('id', 'aw-pin-metal');
    rg.setAttribute('cx', '35%'); rg.setAttribute('cy', '30%'); rg.setAttribute('r', '70%');
    var s1 = document.createElementNS(ns, 'stop'); s1.setAttribute('offset', '0%'); s1.setAttribute('stop-color', '#f4f6f8');
    var s2 = document.createElementNS(ns, 'stop'); s2.setAttribute('offset', '45%'); s2.setAttribute('stop-color', '#a6aeb6');
    var s3 = document.createElementNS(ns, 'stop'); s3.setAttribute('offset', '100%'); s3.setAttribute('stop-color', '#495057');
    rg.appendChild(s1); rg.appendChild(s2); rg.appendChild(s3);
    defs.appendChild(rg);
    svg.appendChild(defs);

    var puncture = document.createElementNS(ns, 'ellipse');
    puncture.setAttribute('cx', '18'); puncture.setAttribute('cy', '29'); puncture.setAttribute('rx', '3.5'); puncture.setAttribute('ry', '1.6');
    puncture.setAttribute('fill', 'rgba(20,24,28,.45)');
    svg.appendChild(puncture);

    var stem = document.createElementNS(ns, 'rect');
    stem.setAttribute('x', '16.6'); stem.setAttribute('y', '18'); stem.setAttribute('width', '2.8'); stem.setAttribute('height', '11');
    stem.setAttribute('rx', '1'); stem.setAttribute('fill', '#6c757d');
    svg.appendChild(stem);

    var rim = document.createElementNS(ns, 'circle');
    rim.setAttribute('cx', '18'); rim.setAttribute('cy', '13'); rim.setAttribute('r', '10');
    rim.setAttribute('fill', '#5b636a');
    svg.appendChild(rim);

    var cap = document.createElementNS(ns, 'circle');
    cap.setAttribute('cx', '18'); cap.setAttribute('cy', '12'); cap.setAttribute('r', '9');
    cap.setAttribute('fill', 'url(#aw-pin-metal)');
    cap.setAttribute('stroke', '#343a40'); cap.setAttribute('stroke-width', '.8');
    svg.appendChild(cap);

    var glint = document.createElementNS(ns, 'ellipse');
    glint.setAttribute('cx', '15'); glint.setAttribute('cy', '9.2'); glint.setAttribute('rx', '3.2'); glint.setAttribute('ry', '1.6');
    glint.setAttribute('transform', 'rotate(-24 15 9.2)');
    glint.setAttribute('fill', 'rgba(255,255,255,.78)');
    svg.appendChild(glint);

    return svg;
  }

  function build(d) {
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);

    dlg = document.createElement('dialog');
    dlg.className = 'aw-notice';
    dlg.setAttribute('aria-label', 'Notice to all staff');

    var sheet = document.createElement('div');
    sheet.className = 'aw-notice-sheet';
    sheet.appendChild(makePushpinSvg());

    var head = document.createElement('div');
    head.className = 'aw-notice-head';
    var ref = document.createElement('p');
    ref.className = 'aw-notice-ref';
    ref.textContent = (d.title || 'STAFF NOTICE') + ' // IMMEDIATE EFFECT';
    var h = document.createElement('h2');
    h.textContent = 'NOTICE TO ALL STAFF';
    head.appendChild(ref);
    head.appendChild(h);
    sheet.appendChild(head);

    var body = document.createElement('div');
    body.className = 'aw-notice-body';
    (d.lines || []).forEach(function (l) {
      var p = document.createElement('p');
      if (/^Signed,/i.test(l)) p.className = 'aw-notice-sign';
      p.textContent = l;
      body.appendChild(p);
    });
    sheet.appendChild(body);

    var foot = document.createElement('div');
    foot.className = 'aw-notice-foot';
    var note = document.createElement('p');
    note.className = 'aw-notice-note';
    note.textContent = 'Laminated for durability. Compliance presumed.';
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Acknowledge & close';
    b.addEventListener('click', function () { dlg.close(); });
    foot.appendChild(note);
    foot.appendChild(b);
    sheet.appendChild(foot);

    dlg.appendChild(sheet);
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) dlg.close();
    });
    dlg.addEventListener('close', function () {
      if (AW.complete) AW.complete('notice');
      if (opener && opener.focus) opener.focus();
    });
    document.body.appendChild(dlg);
  }

  function open(el) {
    opener = el;
    var go = function () { dlg.showModal(); AW.found('notice'); };
    if (dlg) return go();
    fetch('/notice.json').then(function (r) { return r.json(); }).then(function (d) { build(d); go(); });
  }

  AW.egg('notice', { toggle: open, stop: function () { if (dlg && dlg.open) dlg.close(); } });
})();
