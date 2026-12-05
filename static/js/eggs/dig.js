/* Beneath the street. Layered London strata, proximity detector, tactile excavation, and collector's finds log. */
(function () {
  'use strict';

  var AW = window.AW;
  var STORAGE_KEY = 'aw-dig-progress';
  var OLD_KEY = 'aw-dig-finds'; // earlier name, moved across once
  var DETECT_RADIUS = 175;
  var DIG_RADIUS = 48;

  var sec = null;
  var ringEl = null;
  var data = null;
  var loadPromise = null;
  var btn = null;

  var detBtn = null;
  var sndBtn = null;
  var depthValEl = null;
  var depthStratumEl = null;
  var meterFillEl = null;
  var meterPctEl = null;
  var targetEl = null;
  var countHudEl = null;
  var countLogEl = null;
  var progressFillEl = null;
  var logListEl = null;
  var logEmptyEl = null;
  var completeEl = null;
  var liveEl = null;

  var detector = true;
  var sound = false;
  var dug = {};
  var findButtons = {};
  var mx = -999;
  var my = -999;
  var pointerActive = false;

  var audio = null;
  var masterGain = null;
  var noiseBuffer = null;
  var pulseTimer = null;
  var lastPipTime = 0;
  var currentSignal = { strength: 0, material: null, id: null };

  var MATERIAL_META = {
    'non-ferrous': { label: 'Non-ferrous', cls: 'non-ferrous', baseHz: 520, spanHz: 360, wave: 'sine' },
    'ferrous': { label: 'Ferrous', cls: 'ferrous', baseHz: 210, spanHz: 150, wave: 'sawtooth' },
    'ceramic': { label: 'Ceramic', cls: 'ceramic', baseHz: 340, spanHz: 180, wave: 'sine' },
    'relic': { label: 'Relic', cls: 'relic', baseHz: 660, spanHz: 420, wave: 'sine' }
  };

  var css =
    '.dig{--mat-nonferrous:#b45309;--mat-ferrous:#b91c1c;--mat-ceramic:#0369a1;--mat-relic:#7e22ce;--dig-hud-bg:color-mix(in srgb,var(--surface,#ece4d3) 94%,transparent);--dig-border:color-mix(in srgb,var(--muted,#4b5256) 38%,transparent);max-width:1120px;margin:0 auto;padding:0 var(--m,20px) 60px;position:relative}' +
    '@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .dig{--mat-nonferrous:#f59e0b;--mat-ferrous:#f87171;--mat-ceramic:#38bdf8;--mat-relic:#c084fc}}' +
    ':root[data-theme="dark"] .dig{--mat-nonferrous:#f59e0b;--mat-ferrous:#f87171;--mat-ceramic:#38bdf8;--mat-relic:#c084fc}' +
    '.dig[hidden]{display:none}' +
    '.dig-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}' +

    /* Sticky Excavation HUD */
    '.dig-hud{position:sticky;top:8px;z-index:40;background:var(--dig-hud-bg);backdrop-filter:blur(8px);border:1px solid var(--dig-border);border-radius:10px;padding:12px 14px;margin:0 0 16px;box-shadow:0 8px 24px rgba(0,0,0,.14);display:flex;flex-direction:column;gap:10px}' +
    '.dig-hud-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 14px}' +
    '.dig-brand{display:flex;flex-direction:column;gap:1px;min-width:0}' +
    '.dig-kicker{font-family:var(--head);font-size:.74rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--accent);margin:0}' +
    '.dig-title{font-family:var(--head);font-size:1.15rem;font-weight:600;margin:0;line-height:1.2;color:var(--ink)}' +
    '.dig-actions{display:flex;flex-wrap:wrap;align-items:center;gap:6px}' +
    '.dig-hud-stats{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr) auto;gap:10px 14px;align-items:center;padding-top:8px;border-top:1px solid var(--dig-border)}' +
    '.dig-gauge{display:flex;align-items:baseline;gap:8px;min-width:0}' +
    '.dig-gauge-lbl{font-family:var(--head);font-size:.78rem;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);flex:none}' +
    '.dig-depth-val{font-family:var(--mono);font-size:1.05rem;font-weight:700;color:var(--ink);white-space:nowrap}' +
    '.dig-depth-layer{font-size:.86rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.dig-signal{display:flex;flex-direction:column;gap:4px;min-width:0}' +
    '.dig-signal-row{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:.84rem}' +
    '.dig-target{font-family:var(--head);font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.dig-target[data-material="non-ferrous"]{color:var(--mat-nonferrous)}' +
    '.dig-target[data-material="ferrous"]{color:var(--mat-ferrous)}' +
    '.dig-target[data-material="ceramic"]{color:var(--mat-ceramic)}' +
    '.dig-target[data-material="relic"]{color:var(--mat-relic)}' +
    '.dig-pct{font-family:var(--mono);font-size:.82rem;color:var(--muted);flex:none}' +
    '.dig-meter{height:8px;border-radius:999px;background:color-mix(in srgb,var(--muted) 22%,transparent);overflow:hidden;border:1px solid var(--dig-border)}' +
    '.dig-meter-fill{height:100%;width:0%;border-radius:999px;background:var(--accent);transition:width .09s linear,background-color .15s}' +
    '.dig-meter-fill[data-material="non-ferrous"]{background:var(--mat-nonferrous)}' +
    '.dig-meter-fill[data-material="ferrous"]{background:var(--mat-ferrous)}' +
    '.dig-meter-fill[data-material="ceramic"]{background:var(--mat-ceramic)}' +
    '.dig-meter-fill[data-material="relic"]{background:var(--mat-relic)}' +
    '.dig-counter{font-family:var(--mono);font-size:.88rem;font-weight:600;background:var(--bg);color:var(--ink);border:1px solid var(--dig-border);border-radius:999px;padding:4px 12px;white-space:nowrap;justify-self:end}' +
    '@media(max-width:760px){.dig-hud-stats{grid-template-columns:1fr auto}.dig-signal{grid-column:1 / -1;order:3}}' +
    '@media(max-width:520px){.dig-hud{padding:10px 12px}.dig-actions .chip{padding:5px 10px;font-size:.84rem;min-height:36px}.dig-title{font-size:1.05rem}}' +

    /* Strata cross-section */
    '.dig-strata{list-style:none;margin:0;padding:0;border-radius:10px;overflow:hidden;border:1px solid var(--dig-border);box-shadow:0 6px 20px rgba(0,0,0,.16)}' +
    '.stratum{max-width:none;position:relative;min-height:58vh;min-height:clamp(300px,54vh,460px);overflow:hidden;color:#f6f1e7;display:flex;flex-direction:column;justify-content:flex-end;border-bottom:2px solid rgba(0,0,0,.35);touch-action:pan-y}' +
    '.stratum:last-child{border-bottom:0}' +
    '.stratum-art{position:absolute;inset:0;pointer-events:none}' +
    '.stratum-art svg.bg{width:100%;height:100%;display:block}' +
    '.stratum-ruler{position:absolute;top:0;right:0;bottom:0;width:48px;z-index:2;pointer-events:none;background:linear-gradient(to left,rgba(12,16,20,.68),rgba(12,16,20,.15) 75%,transparent);display:flex;flex-direction:column;justify-content:space-between;padding:12px 6px 12px 0;font-family:var(--mono);font-size:.7rem;color:rgba(246,241,231,.82);text-align:right}' +
    '.stratum-ticks{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}' +
    '.stratum-ruler span{position:relative;z-index:1;text-shadow:0 1px 2px rgba(0,0,0,.8)}' +
    '.stratum-text{position:relative;z-index:2;margin:16px 56px 16px 16px;padding:14px 18px;background:rgba(14,18,22,.82);backdrop-filter:blur(4px);border:1px solid rgba(255,255,255,.16);border-left:4px solid var(--accent);border-radius:6px;max-width:54ch}' +
    '.stratum-meta{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin:0 0 6px;font-family:var(--mono);font-size:.76rem;color:#cfd6dc}' +
    '.stratum-pill{background:rgba(255,255,255,.12);padding:2px 8px;border-radius:999px;color:#f6f1e7}' +
    '.stratum-text h2{margin:0 0 .3rem;color:#fff;font-size:1.22rem}.stratum-text p{margin:0;color:#e8e4dc;font-size:.96rem;line-height:1.5}' +
    '@media(max-width:520px){.stratum-ruler{width:40px;font-size:.64rem}.stratum-text{margin:12px 46px 12px 12px;padding:12px 14px}}' +
    '.dig .reveal{opacity:0;transition:opacity .7s ease}.dig .reveal.in{opacity:1}' +

    /* Concealed finds & excavation animation */
    '.find{--sig:0;--ring-c:#f59e0b;position:absolute;z-index:3;width:58px;height:58px;margin:-29px 0 0 -29px;border:0;border-radius:50%;background:transparent;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#f6f1e7;scroll-margin-top:145px}' +
    '.find[data-material="non-ferrous"]{--ring-c:#f59e0b}' +
    '.find[data-material="ferrous"]{--ring-c:#f87171}' +
    '.find[data-material="ceramic"]{--ring-c:#38bdf8}' +
    '.find[data-material="relic"]{--ring-c:#c084fc}' +
    '.find-mound{position:absolute;inset:10px;border-radius:50%;display:flex;align-items:center;justify-content:center;opacity:.48;transition:opacity .25s,transform .25s}' +
    '.find-mound svg{width:100%;height:100%;display:block}' +
    '.find-pulse{position:absolute;inset:4px;border-radius:50%;border:2px solid var(--ring-c);opacity:0;transform:scale(.65);pointer-events:none;transition:opacity .15s,transform .15s}' +
    '.find-artefact{position:relative;z-index:2;width:44px;height:44px;display:flex;align-items:center;justify-content:center;opacity:0;transform:scale(.35) rotate(-14deg);transition:opacity .35s,transform .4s cubic-bezier(.2,1.25,.35,1);filter:drop-shadow(0 3px 6px rgba(0,0,0,.55))}' +
    '.find-artefact svg{width:100%;height:100%;display:block}' +
    '.find.is-near .find-mound,.find:focus-visible .find-mound{opacity:.88;transform:scale(1.06)}' +
    '.find.is-near .find-pulse{opacity:calc(.22 + var(--sig) * .72);transform:scale(calc(.82 + var(--sig) * .36));box-shadow:0 0 14px color-mix(in srgb,var(--ring-c) 65%,transparent)}' +
    '.find.is-hot .find-pulse{animation:dig-pulse .7s ease-in-out infinite}' +
    '.find:focus-visible .find-pulse{opacity:.95;transform:scale(1.12)}' +
    '.find.dug{cursor:pointer}' +
    '.find.dug .find-mound{opacity:.25;transform:scale(.9)}' +
    '.find.dug .find-pulse{opacity:.75;transform:scale(1.06);border-width:2px;border-style:dashed;animation:none}' +
    '.find.dug .find-artefact{opacity:1;transform:scale(1) rotate(0deg)}' +
    '.find.dug:hover .find-artefact{transform:scale(1.12)}' +
    '.find-burst{position:absolute;inset:0;pointer-events:none;z-index:4}' +
    '.find-clod{position:absolute;left:50%;top:50%;width:7px;height:7px;margin:-3.5px 0 0 -3.5px;border-radius:2px;background:#b08962;opacity:0}' +
    '.find.is-excavating .find-clod{animation:dig-clod .6s cubic-bezier(.15,.85,.35,1) forwards}' +
    '.find:focus-visible,.dig button:focus-visible{outline:3px solid var(--focus,#ffb070);outline-offset:3px}' +
    '@keyframes dig-pulse{0%,100%{transform:scale(.95);opacity:.55}50%{transform:scale(1.22);opacity:1}}' +
    '@keyframes dig-clod{0%{opacity:1;transform:translate(0,0) scale(1) rotate(0deg)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.35) rotate(140deg)}}' +

    /* Detector ring */
    '.dig.detecting .stratum,.dig.detecting .find:not(.dug){cursor:none}' +
    '.dig-ring{position:fixed;width:68px;height:68px;margin:-34px 0 0 -34px;border:3px solid #f59e0b;border-radius:50%;pointer-events:none;z-index:60;display:none;box-shadow:0 0 0 2px rgba(0,0,0,.78),inset 0 0 0 2px rgba(0,0,0,.55);transition:border-color .12s,transform .1s}' +
    '.dig-ring::before{content:"";position:absolute;inset:12px;border-radius:50%;border:1.5px dashed currentColor;opacity:.75}' +
    '.dig-ring::after{content:"";position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:currentColor}' +
    '.dig-ring{color:#f59e0b}' +
    '.dig-ring[data-material="non-ferrous"]{color:#f59e0b;border-color:#f59e0b}' +
    '.dig-ring[data-material="ferrous"]{color:#f87171;border-color:#f87171}' +
    '.dig-ring[data-material="ceramic"]{color:#38bdf8;border-color:#38bdf8}' +
    '.dig-ring[data-material="relic"]{color:#c084fc;border-color:#c084fc}' +
    '.dig:not([hidden]).detecting:not(.over-ui)~.dig-ring{display:block}' +

    /* Collector's Finds Log */
    '.dig-log{background:var(--surface,#ece4d3);border:1px solid var(--dig-border);border-radius:10px;padding:18px 20px;margin-top:20px}' +
    '.dig-log-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px 16px;margin-bottom:10px}' +
    '.dig-log-head h2{margin:0;font-size:1.25rem}' +
    '.dig-progress{height:6px;border-radius:999px;background:color-mix(in srgb,var(--muted) 20%,transparent);overflow:hidden;margin:0 0 16px}' +
    '.dig-progress-fill{height:100%;width:0%;background:var(--accent);transition:width .35s ease}' +
    '.dig-log-empty{margin:0;color:var(--muted);font-size:.95rem}' +
    '.dig-cards{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:12px}' +
    '.dig-card{background:var(--bg);border:1px solid var(--dig-border);border-left:4px solid var(--accent);border-radius:8px;padding:12px 14px;display:flex;gap:12px;align-items:flex-start;max-width:none;transition:transform .2s,box-shadow .2s}' +
    '.dig-card[data-material="non-ferrous"]{border-left-color:var(--mat-nonferrous)}' +
    '.dig-card[data-material="ferrous"]{border-left-color:var(--mat-ferrous)}' +
    '.dig-card[data-material="ceramic"]{border-left-color:var(--mat-ceramic)}' +
    '.dig-card[data-material="relic"]{border-left-color:var(--mat-relic)}' +
    '.dig-card.is-flash{box-shadow:0 0 0 3px var(--focus)}' +
    '.dig-card-icon{flex:none;width:44px;height:44px;border-radius:50%;background:var(--surface);border:1px solid var(--dig-border);display:flex;align-items:center;justify-content:center;padding:6px}' +
    '.dig-card-icon svg{width:100%;height:100%;display:block}' +
    '.dig-card-body{min-width:0;flex:1}' +
    '.dig-card-title{margin:0 0 4px;font-family:var(--head);font-size:1rem;font-weight:600;color:var(--ink)}' +
    '.dig-card-meta{display:flex;flex-wrap:wrap;gap:4px 6px;margin:0 0 6px;font-family:var(--mono);font-size:.74rem;color:var(--muted)}' +
    '.dig-card-tag{background:var(--surface);border:1px solid var(--dig-border);border-radius:999px;padding:1px 7px;color:var(--ink)}' +
    '.dig-card-cap{margin:0;font-size:.9rem;line-height:1.45;color:var(--ink)}' +

    /* Completion stamp & final line */
    '.dig-complete{margin-top:18px;background:var(--surface);border:2px solid var(--accent);border-radius:10px;padding:18px 20px;display:flex;flex-wrap:wrap;align-items:center;gap:14px 20px}' +
    '.dig-complete[hidden]{display:none}' +
    '.dig-complete-text{flex:1;min-width:min(100%,220px)}' +
    '.dig-complete-text h3{margin:0 0 4px;font-size:1.2rem;color:var(--ink)}' +
    '.dig-complete-text p{margin:0;color:var(--ink);font-size:.96rem;line-height:1.5}' +
    '.dig-final{font-family:var(--head,serif);font-size:1.3rem;margin:24px 0 0;color:var(--muted)}' +

    '@media(prefers-reduced-motion:reduce){.dig .reveal{opacity:1;transition:none}.find-mound,.find-pulse,.find-artefact,.dig-meter-fill,.dig-progress-fill,.dig-card{transition:none}.find.is-hot .find-pulse,.find.is-excavating .find-clod{animation:none}}';

  /* Rich layered SVG cross-sections for all 6 strata */
  var art = {
    paving:
      '<svg class="bg" viewBox="0 0 1000 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="1000" height="480" fill="#5e5041"/>' +
      /* Sky/street kerb lip & Yorkstone flags */
      '<rect width="1000" height="22" fill="#b8b5ab"/>' +
      '<rect y="22" width="1000" height="128" fill="#929088"/>' +
      '<g fill="#a6a39a" stroke="#6f6d66" stroke-width="2.5">' +
      '<rect x="0" y="24" width="165" height="60"/><rect x="165" y="24" width="175" height="60"/><rect x="340" y="24" width="160" height="60"/><rect x="500" y="24" width="180" height="60"/><rect x="680" y="24" width="160" height="60"/><rect x="840" y="24" width="160" height="60"/>' +
      '<rect x="-70" y="84" width="165" height="62"/><rect x="95" y="84" width="175" height="62"/><rect x="270" y="84" width="170" height="62"/><rect x="440" y="84" width="165" height="62"/><rect x="605" y="84" width="185" height="62"/><rect x="790" y="84" width="210" height="62"/>' +
      '</g>' +
      /* Cast-iron street drain grate on right */
      '<rect x="710" y="92" width="112" height="44" rx="3" fill="#2b2f33" stroke="#181a1c" stroke-width="3"/>' +
      '<g fill="#121416">' +
      '<rect x="720" y="99" width="10" height="30" rx="2"/><rect x="736" y="99" width="10" height="30" rx="2"/><rect x="752" y="99" width="10" height="30" rx="2"/><rect x="768" y="99" width="10" height="30" rx="2"/><rect x="784" y="99" width="10" height="30" rx="2"/><rect x="800" y="99" width="10" height="30" rx="2"/>' +
      '</g>' +
      /* Mortar shadow & sand bedding */
      '<rect y="146" width="1000" height="44" fill="#8b7a5e"/>' +
      '<path d="M0 190 Q250 176 500 192 T1000 186 L1000 480 L0 480 Z" fill="#5b4b3a"/>' +
      '<path d="M0 265 Q280 245 550 268 T1000 258 L1000 480 L0 480 Z" fill="#4e3f30"/>' +
      /* Sub-base pebbles and roots */
      '<g fill="#7d6e5c" opacity="0.65">' +
      '<ellipse cx="140" cy="172" rx="12" ry="6"/><ellipse cx="290" cy="168" rx="9" ry="5"/><ellipse cx="470" cy="175" rx="14" ry="6"/><ellipse cx="640" cy="167" rx="10" ry="5"/><ellipse cx="870" cy="174" rx="11" ry="5"/>' +
      '<circle cx="210" cy="230" r="6"/><circle cx="520" cy="220" r="7"/><circle cx="780" cy="240" r="5"/><circle cx="380" cy="310" r="8"/><circle cx="670" cy="335" r="6"/>' +
      '</g>' +
      '<g fill="none" stroke="#3c2f22" stroke-width="2" opacity="0.6">' +
      '<path d="M180 148 Q170 210 195 255"/><path d="M186 196 Q205 215 215 235"/><path d="M610 148 Q620 205 602 248"/>' +
      '</g>' +
      '</svg>',

    ducts:
      '<svg class="bg" viewBox="0 0 1000 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="1000" height="480" fill="#4f4032"/>' +
      '<path d="M0 90 Q260 72 520 96 T1000 84 L1000 480 L0 480 Z" fill="#45372a"/>' +
      '<path d="M0 290 Q300 268 620 294 T1000 282 L1000 480 L0 480 Z" fill="#3b2f24"/>' +
      /* Gravel trench backfill & warning tape */
      '<rect y="128" width="1000" height="12" fill="#eab308" opacity="0.88"/>' +
      '<g fill="#18181b" opacity="0.85">' +
      '<polygon points="40,128 65,128 53,140 28,140"/><polygon points="140,128 165,128 153,140 128,140"/><polygon points="240,128 265,128 253,140 228,140"/><polygon points="340,128 365,128 353,140 328,140"/><polygon points="440,128 465,128 453,140 428,140"/><polygon points="540,128 565,128 553,140 528,140"/><polygon points="640,128 665,128 653,140 628,140"/><polygon points="740,128 765,128 753,140 728,140"/><polygon points="840,128 865,128 853,140 828,140"/><polygon points="940,128 965,128 953,140 928,140"/>' +
      '</g>' +
      /* Horizontal utility conduits with collars */
      '<rect x="0" y="176" width="1000" height="22" fill="#d97706"/><rect x="0" y="176" width="1000" height="6" fill="#fbbf24" opacity="0.5"/>' +
      '<rect x="0" y="216" width="1000" height="16" fill="#0284c7"/><rect x="0" y="216" width="1000" height="4" fill="#7dd3fc" opacity="0.5"/>' +
      '<rect x="0" y="250" width="1000" height="12" fill="#16a34a"/><rect x="0" y="272" width="1000" height="12" fill="#ea580c"/>' +
      /* Duct joints & cross-section conduit bank on left-centre */
      '<g fill="#2b2622" stroke="#181512" stroke-width="2">' +
      '<rect x="330" y="170" width="18" height="34" rx="2"/><rect x="650" y="170" width="18" height="34" rx="2"/>' +
      '<rect x="460" y="211" width="16" height="26" rx="2"/><rect x="780" y="245" width="16" height="44" rx="2"/>' +
      '</g>' +
      /* Cross-section pipe ends */
      '<g transform="translate(185,220)">' +
      '<rect x="-46" y="-46" width="92" height="92" rx="8" fill="#2c2926" stroke="#171513" stroke-width="3"/>' +
      '<circle cx="-18" cy="-16" r="14" fill="#141414" stroke="#f59e0b" stroke-width="5"/>' +
      '<circle cx="18" cy="-16" r="14" fill="#141414" stroke="#38bdf8" stroke-width="5"/>' +
      '<circle cx="-18" cy="18" r="12" fill="#141414" stroke="#22c55e" stroke-width="4.5"/>' +
      '<circle cx="18" cy="18" r="12" fill="#141414" stroke="#fb923c" stroke-width="4.5"/>' +
      '</g>' +
      '<g fill="#73614d" opacity="0.55"><circle cx="560" cy="340" r="6"/><circle cx="620" cy="360" r="8"/><circle cx="710" cy="335" r="5"/><circle cx="310" cy="350" r="7"/></g>' +
      '</svg>',

    sewer:
      '<svg class="bg" viewBox="0 0 1000 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="1000" height="480" fill="#523228"/>' +
      /* Brickwork courses */
      '<g stroke="#382019" stroke-width="2.5" opacity="0.72">' +
      '<path d="M0 40H1000M0 80H1000M0 120H1000M0 160H1000M0 200H1000M0 240H1000M0 280H1000M0 320H1000M0 360H1000M0 400H1000M0 440H1000"/>' +
      '<path d="M80 0V40M180 0V40M280 0V40M720 0V40M820 0V40M920 0V40M130 40V80M230 40V80M770 40V80M870 40V80M80 80V120M180 80V120M820 80V120M920 80V120"/>' +
      '</g>' +
      /* Outer Victorian brick arch ring */
      '<path d="M230 480 V270 A270 230 0 0 1 770 270 V480 Z" fill="#8f4e3c" stroke="#3c2018" stroke-width="6"/>' +
      '<path d="M262 480 V272 A238 200 0 0 1 738 272 V480 Z" fill="#6f392b" stroke="#2d1711" stroke-width="4"/>' +
      /* Inner vault cavern */
      '<path d="M294 480 V276 A206 172 0 0 1 706 276 V480 Z" fill="#1c1614"/>' +
      /* Receding vault ribs */
      '<path d="M350 480 V300 A150 125 0 0 1 650 300 V480" fill="none" stroke="#2e2320" stroke-width="10"/>' +
      '<path d="M405 480 V328 A95 80 0 0 1 595 328 V480" fill="none" stroke="#261d1b" stroke-width="8"/>' +
      /* Iron inspection step irons */
      '<g fill="none" stroke="#64748b" stroke-width="4" stroke-linecap="round">' +
      '<path d="M254 220 H274 V230"/><path d="M254 265 H274 V275"/><path d="M254 310 H274 V320"/>' +
      '</g>' +
      /* Water channel at vault invert */
      '<path d="M312 435 Q500 422 688 435 L696 480 L304 480 Z" fill="#233742"/>' +
      '<path d="M360 452 Q500 444 640 452" fill="none" stroke="#6ea4bf" stroke-width="2.5" opacity="0.55"/>' +
      '</svg>',

    fleet:
      '<svg class="bg" viewBox="0 0 1000 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="1000" height="480" fill="#253b47"/>' +
      /* Damp stone culvert roof and masonry piers */
      '<rect width="1000" height="118" fill="#3a4044"/>' +
      '<path d="M0 118 Q250 86 500 118 T1000 118 L1000 0 L0 0 Z" fill="#464d52"/>' +
      '<g stroke="#2a2f33" stroke-width="3" opacity="0.7">' +
      '<path d="M0 44H1000M0 84H1000"/><path d="M120 0V44M320 0V44M520 0V44M720 0V44M920 0V44"/><path d="M220 44V84M420 44V84M620 44V84M820 44V84"/>' +
      '</g>' +
      /* Mossy tide mark */
      '<path d="M0 155 Q180 144 360 158 T720 152 T1000 160 L1000 178 L0 178 Z" fill="#385240" opacity="0.72"/>' +
      /* Dark flowing River Fleet */
      '<rect y="170" width="1000" height="240" fill="#1b3542"/>' +
      '<g fill="none" stroke="#639db8" stroke-width="3.5" stroke-linecap="round" opacity="0.62">' +
      '<path d="M-20 210 Q105 190 230 210 T480 210 T730 210 T1020 210"/>' +
      '<path d="M-20 265 Q105 242 230 265 T480 265 T730 265 T1020 265" stroke="#85bfd8" opacity="0.7"/>' +
      '<path d="M-20 320 Q105 300 230 320 T480 320 T730 320 T1020 320"/>' +
      '<path d="M40 368 Q170 352 300 368 T580 368 T880 368" stroke="#4f8199"/>' +
      '</g>' +
      /* Riverbed alluvial cobbles */
      '<path d="M0 402 Q260 388 520 404 T1000 396 L1000 480 L0 480 Z" fill="#2c2d29"/>' +
      '<g fill="#47463e"><ellipse cx="160" cy="435" rx="22" ry="10"/><ellipse cx="390" cy="442" rx="18" ry="8"/><ellipse cx="620" cy="428" rx="26" ry="11"/><ellipse cx="810" cy="445" rx="20" ry="9"/></g>' +
      '</svg>',

    tunnel:
      '<svg class="bg" viewBox="0 0 1000 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="1000" height="480" fill="#2a2f34"/>' +
      /* Surrounding deep clay & grout */
      '<g stroke="#202428" stroke-width="2" opacity="0.55">' +
      '<path d="M0 70 Q250 56 500 70 T1000 70"/><path d="M0 410 Q250 394 500 410 T1000 410"/>' +
      '</g>' +
      /* Outer cast-iron tunnel ring */
      '<circle cx="500" cy="240" r="205" fill="#131619" stroke="#646b73" stroke-width="26"/>' +
      '<circle cx="500" cy="240" r="218" fill="none" stroke="#3f454c" stroke-width="5"/>' +
      '<circle cx="500" cy="240" r="192" fill="none" stroke="#8c949c" stroke-width="3"/>' +
      /* Segment flanges & bolts around ring */
      '<g stroke="#2d3238" stroke-width="4">' +
      '<line x1="500" y1="22" x2="500" y2="62"/><line x1="500" y1="418" x2="500" y2="458"/>' +
      '<line x1="282" y1="240" x2="322" y2="240"/><line x1="678" y1="240" x2="718" y2="240"/>' +
      '<line x1="346" y1="86" x2="374" y2="114"/><line x1="626" y1="366" x2="654" y2="394"/>' +
      '<line x1="654" y1="86" x2="626" y2="114"/><line x1="374" y1="366" x2="346" y2="394"/>' +
      '</g>' +
      '<g fill="#c2a162">' +
      '<circle cx="500" cy="36" r="4"/><circle cx="602" cy="64" r="4"/><circle cx="676" cy="138" r="4"/><circle cx="704" cy="240" r="4"/><circle cx="676" cy="342" r="4"/><circle cx="602" cy="416" r="4"/><circle cx="500" cy="444" r="4"/><circle cx="398" cy="416" r="4"/><circle cx="324" cy="342" r="4"/><circle cx="296" cy="240" r="4"/><circle cx="324" cy="138" r="4"/><circle cx="398" cy="64" r="4"/>' +
      '</g>' +
      /* Inner receding cast-iron bore rings */
      '<circle cx="500" cy="240" r="142" fill="none" stroke="#3c4248" stroke-width="10"/>' +
      '<circle cx="500" cy="240" r="96" fill="none" stroke="#2c3136" stroke-width="7" stroke-dasharray="18 10"/>' +
      '<circle cx="500" cy="240" r="56" fill="#0b0d0f" stroke="#23272b" stroke-width="4"/>' +
      /* Subtle inspection lamp glow on tunnel crown */
      '<ellipse cx="500" cy="62" rx="18" ry="7" fill="#fef08a" opacity="0.72"/>' +
      '<ellipse cx="500" cy="78" rx="64" ry="24" fill="#fde047" opacity="0.1"/>' +
      '</svg>',

    clay:
      '<svg class="bg" viewBox="0 0 1000 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="1000" height="480" fill="#3b4752"/>' +
      /* Sedimentary Eocene clay strata */
      '<path d="M0 78 Q220 52 460 80 T1000 72 L1000 480 L0 480 Z" fill="#35404a"/>' +
      '<path d="M0 175 Q280 150 560 180 T1000 168 L1000 480 L0 480 Z" fill="#2e3842"/>' +
      '<path d="M0 295 Q240 272 520 298 T1000 288 L1000 480 L0 480 Z" fill="#273038"/>' +
      '<path d="M0 392 Q300 374 600 396 T1000 388 L1000 480 L0 480 Z" fill="#202830"/>' +
      '<g fill="none" stroke="#536372" stroke-width="2.2" opacity="0.55">' +
      '<path d="M0 124 Q240 104 500 128 T1000 118"/><path d="M0 236 Q260 218 540 240 T1000 230"/><path d="M0 342 Q260 326 540 346 T1000 338"/>' +
      '</g>' +
      /* Fossil flecks: ammonite spiral, bivalve shell, pyrite nodules */
      '<g fill="none" stroke="#7d8f9e" stroke-width="2.5" stroke-linecap="round" opacity="0.65">' +
      '<path d="M220 205 c0-10 12-10 12 0 c0 14-18 14-18 0 c0-18 24-18 24 0"/>' +
      '<path d="M760 128 c0-8 10-8 10 0 c0 12-15 12-15 0 c0-15 20-15 20 0"/>' +
      '</g>' +
      '<g fill="#6d7e8c" opacity="0.5">' +
      '<path d="M640 275 Q656 260 672 275 Q656 286 640 275 Z"/>' +
      '<circle cx="385" cy="145" r="4"/><circle cx="412" cy="152" r="2.5"/><circle cx="715" cy="318" r="5"/><circle cx="315" cy="340" r="3.5"/>' +
      '</g>' +
      '</svg>'
  };

  /* Subtle disturbed-earth marker shown before a find is excavated */
  var moundSvg =
    '<svg viewBox="0 0 40 40" aria-hidden="true">' +
    '<ellipse cx="20" cy="24" rx="13" ry="6" fill="rgba(24,18,12,0.52)" stroke="rgba(246,241,231,0.34)" stroke-width="1.2" stroke-dasharray="3 2.5"/>' +
    '<circle cx="14" cy="23" r="2" fill="rgba(218,200,174,0.45)"/>' +
    '<circle cx="22" cy="21" r="2.4" fill="rgba(218,200,174,0.5)"/>' +
    '<circle cx="27" cy="24" r="1.6" fill="rgba(218,200,174,0.4)"/>' +
    '</svg>';

  /* Bespoke SVG icons for every find ID in data/dig.yaml */
  var icons = {
    ringpull:
      '<svg viewBox="0 0 40 40" aria-hidden="true">' +
      '<ellipse cx="20" cy="24" rx="11.5" ry="9" fill="none" stroke="#e2e8f0" stroke-width="3.6"/>' +
      '<ellipse cx="20" cy="24" rx="11.5" ry="9" fill="none" stroke="#64748b" stroke-width="1"/>' +
      '<rect x="13.5" y="7" width="13" height="10" rx="4" fill="#cbd5e1" stroke="#475569" stroke-width="1.6"/>' +
      '<circle cx="20" cy="12" r="2.4" fill="#475569"/>' +
      '</svg>',

    penny:
      '<svg viewBox="0 0 40 40" aria-hidden="true">' +
      '<circle cx="20" cy="20" r="15.5" fill="#b46936" stroke="#5e3214" stroke-width="2.5"/>' +
      '<circle cx="20" cy="20" r="12" fill="none" stroke="#dca06c" stroke-width="1.4" stroke-dasharray="2 2"/>' +
      '<path d="M16 14 V26 M16 15 H20 A3 3 0 0 1 20 21 H16 M24 14 V26" fill="none" stroke="#5e3214" stroke-width="2.2" stroke-linecap="round"/>' +
      '</svg>',

    plumbbob:
      '<svg viewBox="0 0 40 40" aria-hidden="true">' +
      '<path d="M20 3 V9" stroke="#e5e7eb" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="20" cy="10" r="3" fill="#eab308" stroke="#713f12" stroke-width="1.5"/>' +
      '<path d="M12 14 H28 L25 24 L20 37 L15 24 Z" fill="#d97706" stroke="#713f12" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M12 14 H28 L26.5 18 H13.5 Z" fill="#fbbf24"/>' +
      '<path d="M18 18 L20 35 L21 18" fill="#fef08a" opacity="0.45"/>' +
      '</svg>',

    roman:
      '<svg viewBox="0 0 40 40" aria-hidden="true">' +
      '<path d="M20 4 L30 7.5 L35.5 18 L31 30.5 L20.5 36 L8.5 31 L4.5 19.5 L9.5 8.5 Z" fill="#d4af37" stroke="#6b4f12" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<circle cx="20" cy="20" r="9.5" fill="none" stroke="#856318" stroke-width="1.4"/>' +
      '<path d="M17 25 C17 21 15 18 18 14 C21 12 24 15 23 19 C23 22 21 23 22 25" fill="none" stroke="#6b4f12" stroke-width="2.2" stroke-linecap="round"/>' +
      '</svg>',

    pipe:
      '<svg viewBox="0 0 40 40" aria-hidden="true">' +
      '<path d="M5 29 L24 29 L27 32 L30 29 L35 12 L27 10 L23 23 L5 24 Z" fill="#ebe3d2" stroke="#8c7f67" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<ellipse cx="31" cy="11" rx="4" ry="1.8" transform="rotate(15 31 11)" fill="#44403c"/>' +
      '</svg>',

    bolt:
      '<svg viewBox="0 0 40 40" aria-hidden="true">' +
      '<polygon points="10,9 15,6 25,6 30,9 30,15 10,15" fill="#64748b" stroke="#1e293b" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="8" y="15" width="24" height="4" rx="1.5" fill="#94a3b8" stroke="#1e293b" stroke-width="1.6"/>' +
      '<rect x="15" y="19" width="10" height="16" rx="2" fill="#475569" stroke="#1e293b" stroke-width="1.8"/>' +
      '<path d="M15 23 H25 M15 27 H25 M15 31 H25" stroke="#94a3b8" stroke-width="1.5"/>' +
      '</svg>',

    usb:
      '<svg viewBox="0 0 40 40" aria-hidden="true">' +
      '<rect x="13" y="4" width="14" height="10" fill="#cbd5e1" stroke="#334155" stroke-width="1.8"/>' +
      '<rect x="16" y="7" width="3" height="3.5" fill="#334155"/><rect x="21" y="7" width="3" height="3.5" fill="#334155"/>' +
      '<rect x="9" y="14" width="22" height="22" rx="3.5" fill="#1d4ed8" stroke="#0f172a" stroke-width="2"/>' +
      '<rect x="12.5" y="18.5" width="15" height="12" rx="1" fill="#f8fafc"/>' +
      '<path d="M14.5 22.5 H25.5 M14.5 26.5 H22" stroke="#334155" stroke-width="1.6" stroke-linecap="round"/>' +
      '</svg>'
  };

  /* DOM, storage, live region, stamp and audio helpers come from the shared egg kit (kit.js). */
  var el = AW.el;
  var toggleBtn = AW.toggleBtn;

  function parseDepthRange(str) {
    var m = String(str || '').match(/([\d.]+)\s*-\s*([\d.]+)/);
    if (!m) return { min: 0, max: 0 };
    return { min: parseFloat(m[1]), max: parseFloat(m[2]) };
  }

  function readSavedDug() {
    if (AW.read(STORAGE_KEY) === null && AW.read(OLD_KEY) !== null) AW.store(STORAGE_KEY, AW.read(OLD_KEY));
    AW.store(OLD_KEY, null);
    var parsed = AW.loadJSON(STORAGE_KEY, {});
    return parsed && typeof parsed === 'object' ? parsed : {};
  }

  function saveDug() {
    AW.saveJSON(STORAGE_KEY, dug);
  }

  function announce(msg) {
    AW.announce(liveEl, msg);
  }

  function stratumById(id) {
    if (!data || !data.strata) return null;
    for (var i = 0; i < data.strata.length; i++) {
      if (data.strata[i].id === id) return data.strata[i];
    }
    return null;
  }

  function formatRulerTicks() {
    var lines = '';
    for (var i = 0; i <= 8; i++) {
      var y = 6 + i * 11;
      var w = i % 2 === 0 ? 14 : 8;
      lines += '<line x1="' + (48 - w) + '" y1="' + y + '%" x2="48" y2="' + y + '%" stroke="rgba(246,241,231,0.45)" stroke-width="1"/>';
    }
    return '<svg class="stratum-ticks" viewBox="0 0 48 100" preserveAspectRatio="none" aria-hidden="true">' + lines + '</svg>';
  }

  function createBurstMarkup() {
    var clods = '';
    for (var i = 0; i < 8; i++) {
      var ang = (i / 8) * Math.PI * 2;
      var dist = 24 + (i % 2) * 10;
      var dx = (Math.cos(ang) * dist).toFixed(1) + 'px';
      var dy = (Math.sin(ang) * dist).toFixed(1) + 'px';
      clods += '<span class="find-clod" style="--dx:' + dx + ';--dy:' + dy + '"></span>';
    }
    return '<span class="find-burst" aria-hidden="true">' + clods + '</span>';
  }

  function build() {
    var st = el('style');
    st.textContent = css;
    document.head.appendChild(st);

    sec = el('section', 'dig');
    sec.id = 'dig';
    sec.setAttribute('aria-label', 'Beneath the street excavation');
    if (detector) sec.classList.add('detecting');

    /* Sticky Excavation HUD */
    var hud = el('div', 'dig-hud');
    hud.innerHTML =
      '<div class="dig-hud-top">' +
      '<div class="dig-brand">' +
      '<p class="dig-kicker">Subsurface Survey</p>' +
      '<h2 class="dig-title">Beneath the street</h2>' +
      '</div>' +
      '<div class="dig-actions" data-dig-actions></div>' +
      '</div>' +
      '<div class="dig-hud-stats">' +
      '<div class="dig-gauge">' +
      '<span class="dig-gauge-lbl">Depth</span>' +
      '<span class="dig-depth-val" data-dig-depth>0.0 m</span>' +
      '<span class="dig-depth-layer" data-dig-layer>Paving</span>' +
      '</div>' +
      '<div class="dig-signal">' +
      '<div class="dig-signal-row">' +
      '<span class="dig-target" data-dig-target>Sweep strata to scan</span>' +
      '<span class="dig-pct" data-dig-pct>0%</span>' +
      '</div>' +
      '<div class="dig-meter" aria-hidden="true"><div class="dig-meter-fill" data-dig-meter></div></div>' +
      '</div>' +
      '<div class="dig-counter" data-dig-count>0 / 0</div>' +
      '</div>';

    var actionsEl = hud.querySelector('[data-dig-actions]');
    detBtn = toggleBtn('Detector: on', true, function () {
      detector = !detector;
      detBtn.textContent = 'Detector: ' + (detector ? 'on' : 'off');
      detBtn.setAttribute('aria-pressed', detector ? 'true' : 'false');
      sec.classList.toggle('detecting', detector);
      if (!detector) {
        clearAllProbes();
        updateHudSignal(0, null, 'Detector off');
        stopPulse();
      } else {
        updateHudSignal(0, null, 'Sweep strata to scan');
      }
    });

    sound = AW.sound('dig');
    sndBtn = toggleBtn('Sound: ' + (sound ? 'on' : 'off'), sound, function () {
      if (!sound) {
        if (!ensureAudio()) return;
        sound = true;
        AW.setSound('dig', true);
        playPowerOnChirp();
      } else {
        sound = false;
        AW.setSound('dig', false);
        stopPulse();
      }
      sndBtn.textContent = 'Sound: ' + (sound ? 'on' : 'off');
      sndBtn.setAttribute('aria-pressed', sound ? 'true' : 'false');
      if (sound && detector && currentSignal.strength > 0.04) {
        schedulePulse();
      }
    });

    var resetBtn = el('button', 'chip');
    resetBtn.type = 'button';
    resetBtn.textContent = 'Reset';
    resetBtn.setAttribute('aria-label', 'Reset dig and clear found artefacts');
    resetBtn.addEventListener('click', resetDig);

    var closeBtn = el('button', 'chip');
    closeBtn.type = 'button';
    closeBtn.innerHTML = '&times; Close';
    closeBtn.setAttribute('aria-label', 'Close excavation');
    closeBtn.addEventListener('click', close);

    actionsEl.appendChild(detBtn);
    actionsEl.appendChild(sndBtn);
    actionsEl.appendChild(resetBtn);
    actionsEl.appendChild(closeBtn);
    sec.appendChild(hud);

    depthValEl = hud.querySelector('[data-dig-depth]');
    depthStratumEl = hud.querySelector('[data-dig-layer]');
    meterFillEl = hud.querySelector('[data-dig-meter]');
    meterPctEl = hud.querySelector('[data-dig-pct]');
    targetEl = hud.querySelector('[data-dig-target]');
    countHudEl = hud.querySelector('[data-dig-count]');

    liveEl = AW.liveRegion('dig-sr');
    sec.appendChild(liveEl);

    /* Layered 6-strata cross-section */
    var ol = el('ol', 'dig-strata');
    data.strata.forEach(function (s) {
      var li = el('li', 'stratum reveal');
      li.dataset.id = s.id;
      li.dataset.depth = s.depth || '';

      var a = el('div', 'stratum-art');
      a.innerHTML = art[s.id] || '';
      a.setAttribute('aria-hidden', 'true');
      li.appendChild(a);

      var range = parseDepthRange(s.depth);
      var ruler = el('div', 'stratum-ruler');
      ruler.setAttribute('aria-hidden', 'true');
      ruler.innerHTML = formatRulerTicks() + '<span>' + range.min + ' m</span><span>' + range.max + ' m</span>';
      li.appendChild(ruler);

      data.finds.filter(function (f) { return f.stratum === s.id; }).forEach(function (f) {
        var b = el('button', 'find');
        b.type = 'button';
        b.dataset.id = f.id;
        b.dataset.material = f.material || 'non-ferrous';
        b.style.left = f.x + '%';
        b.style.top = f.y + '%';
        b.setAttribute('aria-label', 'Disturbed earth in ' + s.label + ' at ' + f.depth_m + ' metres. Activate to excavate.');
        b.innerHTML =
          '<span class="find-mound" aria-hidden="true">' + moundSvg + '</span>' +
          '<span class="find-pulse" aria-hidden="true"></span>' +
          '<span class="find-artefact" aria-hidden="true">' + (icons[f.id] || icons.penny) + '</span>' +
          createBurstMarkup();

        b.addEventListener('click', function (e) {
          e.stopPropagation();
          if (dug[f.id]) {
            focusLogCard(f.id);
          } else {
            dig(f, b, false);
          }
        });

        b.addEventListener('focus', function () {
          if (dug[f.id]) return;
          var meta = MATERIAL_META[f.material] || MATERIAL_META['non-ferrous'];
          updateHudSignal(1, f.material, meta.label + ' (Target locked)');
          if (sound && detector) playPip(f.material, 0.9);
        });

        b.addEventListener('blur', function () {
          if (!pointerActive) {
            updateHudSignal(0, null, detector ? 'Sweep strata to scan' : 'Detector off');
          }
        });

        findButtons[f.id] = b;
        li.appendChild(b);
      });

      var t = el('div', 'stratum-text');
      var metaRow = el('div', 'stratum-meta');
      if (s.depth) {
        var dp = el('span', 'stratum-pill');
        dp.textContent = s.depth;
        metaRow.appendChild(dp);
      }
      if (s.era) {
        var er = el('span', 'stratum-pill');
        er.textContent = s.era;
        metaRow.appendChild(er);
      }
      var h2 = el('h2');
      h2.textContent = s.label;
      var p = el('p');
      p.textContent = s.caption;
      t.appendChild(metaRow);
      t.appendChild(h2);
      t.appendChild(p);
      li.appendChild(t);
      ol.appendChild(li);
    });
    sec.appendChild(ol);

    /* Collector's Finds Log */
    var log = el('div', 'dig-log');
    log.innerHTML =
      '<div class="dig-log-head">' +
      '<h2>Collector\'s finds log</h2>' +
      '<span class="meta" data-n></span>' +
      '</div>' +
      '<div class="dig-progress" aria-hidden="true"><div class="dig-progress-fill" data-dig-progress></div></div>' +
      '<p class="dig-log-empty" data-dig-empty>No artefacts unearthed yet. Sweep the detector coil over the strata or tab between markers to excavate.</p>' +
      '<ul class="dig-cards" aria-live="polite"></ul>';
    sec.appendChild(log);

    countLogEl = log.querySelector('[data-n]');
    progressFillEl = log.querySelector('[data-dig-progress]');
    logEmptyEl = log.querySelector('[data-dig-empty]');
    logListEl = log.querySelector('.dig-cards');

    /* Completion banner */
    completeEl = el('div', 'dig-complete');
    completeEl.hidden = true;
    completeEl.setAttribute('role', 'status');
    completeEl.innerHTML = '<div class="dig-complete-text"><h3></h3><p></p></div>';
    completeEl.insertBefore(AW.stamp(['SIGNED', 'OFF']), completeEl.firstChild);
    completeEl.querySelector('h3').textContent = data.completion_title || 'Excavation complete';
    completeEl.querySelector('p').textContent = data.completion_note || '';
    sec.appendChild(completeEl);

    var fin = el('p', 'dig-final');
    fin.textContent = data.final_line || '';
    sec.appendChild(fin);

    document.body.appendChild(sec);
    ringEl = el('div', 'dig-ring');
    ringEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ringEl);

    /* Restore persisted finds */
    var saved = readSavedDug();
    data.finds.forEach(function (f) {
      if (saved[f.id] && findButtons[f.id]) {
        dug[f.id] = saved[f.id];
        markDugVisual(f, findButtons[f.id], true);
        appendLogCard(f);
      }
    });
    updateCounts();
    updateCompletion();
    updateDepth();

    /* Reveal animation */
    if ('IntersectionObserver' in window && !AW.reducedMotion()) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        });
      }, { threshold: 0.05 });
      sec.querySelectorAll('.reveal').forEach(function (r) { io.observe(r); });
    } else {
      sec.querySelectorAll('.reveal').forEach(function (r) { r.classList.add('in'); });
    }

    /* Pointer & touch detector tracking */
    sec.addEventListener('pointerdown', unlockIfSuspended);
    sec.addEventListener('click', unlockIfSuspended);
    ol.addEventListener('pointermove', onStrataPointer);
    ol.addEventListener('pointerdown', onStrataPointer);
    ol.addEventListener('pointerleave', onStrataLeave);
    hud.addEventListener('pointerenter', function () { sec.classList.add('over-ui'); });
    hud.addEventListener('pointerleave', function () { sec.classList.remove('over-ui'); });
    log.addEventListener('pointerenter', function () { sec.classList.add('over-ui'); });
    log.addEventListener('pointerleave', function () { sec.classList.remove('over-ui'); });

    ol.addEventListener('click', function (e) {
      if (!detector) return;
      var n = nearest(e.clientX, e.clientY, DIG_RADIUS);
      if (n) dig(n.f, n.b, false);
    });

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  }

  function markDugVisual(f, b, instant) {
    b.classList.add('dug');
    b.classList.remove('is-near', 'is-hot');
    b.style.setProperty('--sig', '0');
    b.setAttribute('aria-label', f.name + ' (' + f.depth_m + ' m), excavated. Activate to view in log.');
    if (!instant && !AW.reducedMotion()) {
      b.classList.add('is-excavating');
      setTimeout(function () {
        b.classList.remove('is-excavating');
      }, 650);
    }
  }

  function appendLogCard(f) {
    var st = stratumById(f.stratum);
    var mat = MATERIAL_META[f.material] || MATERIAL_META['non-ferrous'];
    var li = el('li', 'dig-card');
    li.dataset.id = f.id;
    li.dataset.material = f.material || 'non-ferrous';
    li.innerHTML =
      '<div class="dig-card-icon" aria-hidden="true">' + (icons[f.id] || icons.penny) + '</div>' +
      '<div class="dig-card-body">' +
      '<h3 class="dig-card-title"></h3>' +
      '<div class="dig-card-meta"></div>' +
      '<p class="dig-card-cap"></p>' +
      '</div>';

    li.querySelector('.dig-card-title').textContent = f.name;
    var metaEl = li.querySelector('.dig-card-meta');
    var pills = [f.depth_m + ' m', st ? st.label : f.stratum, mat.label];
    pills.forEach(function (txt) {
      var sp = el('span', 'dig-card-tag');
      sp.textContent = txt;
      metaEl.appendChild(sp);
    });
    li.querySelector('.dig-card-cap').textContent = f.caption;
    logListEl.appendChild(li);
  }

  function focusLogCard(id) {
    if (!logListEl) return;
    var card = logListEl.querySelector('[data-id="' + id + '"]');
    if (!card) return;
    card.scrollIntoView({ behavior: AW.reducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
    card.classList.add('is-flash');
    setTimeout(function () { card.classList.remove('is-flash'); }, 900);
  }

  function updateCounts() {
    var n = Object.keys(dug).length;
    var total = data.finds.length;
    if (countHudEl) countHudEl.textContent = n + ' / ' + total;
    if (countLogEl) countLogEl.textContent = n + ' of ' + total + ' unearthed';
    if (progressFillEl) progressFillEl.style.width = (total ? Math.round((n / total) * 100) : 0) + '%';
    if (logEmptyEl) logEmptyEl.hidden = n > 0;
  }

  function updateCompletion() {
    if (!completeEl) return;
    var done = Object.keys(dug).length === data.finds.length;
    completeEl.hidden = !done;
    if (AW.complete) AW.complete('dig', done);
  }

  function dig(f, b, instant) {
    if (dug[f.id]) return;
    dug[f.id] = Date.now();
    saveDug();
    markDugVisual(f, b, instant);
    appendLogCard(f);
    updateCounts();
    updateCompletion();
    AW.found('dig');

    var allDone = Object.keys(dug).length === data.finds.length;
    announce('Unearthed ' + f.name + ' at ' + f.depth_m + ' metres. ' + Object.keys(dug).length + ' of ' + data.finds.length + ' found.');

    if (sound) {
      playSpade();
      playDiscoveryChime(f.material, allDone);
    }

    if (pointerActive && detector) {
      evaluatePointer(mx, my);
    }
  }

  function resetDig() {
    dug = {};
    AW.store(STORAGE_KEY, null);
    data.finds.forEach(function (f) {
      var b = findButtons[f.id];
      if (!b) return;
      var st = stratumById(f.stratum);
      b.classList.remove('dug', 'is-excavating', 'is-near', 'is-hot');
      b.style.setProperty('--sig', '0');
      b.setAttribute('aria-label', 'Disturbed earth in ' + (st ? st.label : f.stratum) + ' at ' + f.depth_m + ' metres. Activate to excavate.');
    });
    if (logListEl) logListEl.innerHTML = '';
    updateCounts();
    updateCompletion();
    updateHudSignal(0, null, detector ? 'Sweep strata to scan' : 'Detector off');
    stopPulse();
    announce('Excavation reset. All ' + data.finds.length + ' artefacts reburied.');
  }

  function centres() {
    return data.finds
      .filter(function (f) { return !dug[f.id] && findButtons[f.id]; })
      .map(function (f) {
        var b = findButtons[f.id];
        var r = b.getBoundingClientRect();
        return { b: b, f: f, x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
  }

  function nearest(x, y, max) {
    var best = null;
    var bd = max;
    centres().forEach(function (c) {
      var d = Math.hypot(c.x - x, c.y - y);
      if (d < bd) {
        bd = d;
        best = { b: c.b, f: c.f, x: c.x, y: c.y, dist: d };
      }
    });
    return best;
  }

  function clearAllProbes() {
    Object.keys(findButtons).forEach(function (id) {
      var b = findButtons[id];
      b.classList.remove('is-near', 'is-hot');
      b.style.setProperty('--sig', '0');
    });
  }

  function signalBand(pct) {
    if (pct >= 90) return 'Pinpoint';
    if (pct >= 70) return 'Strong';
    if (pct >= 35) return 'Warm';
    return 'Faint';
  }

  function updateHudSignal(strength, material, labelOverride) {
    var pct = Math.round(Math.max(0, Math.min(1, strength)) * 100);
    if (meterFillEl) {
      meterFillEl.style.width = pct + '%';
      if (material) meterFillEl.setAttribute('data-material', material);
      else meterFillEl.removeAttribute('data-material');
    }
    if (meterPctEl) meterPctEl.textContent = pct + '%';
    if (targetEl) {
      if (labelOverride) {
        targetEl.textContent = labelOverride;
      } else if (material && pct > 0) {
        var meta = MATERIAL_META[material] || MATERIAL_META['non-ferrous'];
        targetEl.textContent = meta.label + ' - ' + signalBand(pct);
      } else {
        targetEl.textContent = detector ? 'Clear ground' : 'Detector off';
      }
      if (material) targetEl.setAttribute('data-material', material);
      else targetEl.removeAttribute('data-material');
    }
    if (ringEl) {
      if (material && pct > 0) ringEl.setAttribute('data-material', material);
      else ringEl.removeAttribute('data-material');
    }
  }

  function evaluatePointer(x, y) {
    var list = centres();
    var best = null;
    var bd = DETECT_RADIUS;

    list.forEach(function (c) {
      var d = Math.hypot(c.x - x, c.y - y);
      var sig = d < DETECT_RADIUS ? (1 - d / DETECT_RADIUS) : 0;
      c.b.style.setProperty('--sig', sig.toFixed(3));
      c.b.classList.toggle('is-near', sig > 0.12);
      c.b.classList.toggle('is-hot', sig > 0.62);
      if (d < bd) {
        bd = d;
        best = { f: c.f, b: c.b, dist: d, strength: sig };
      }
    });

    if (best) {
      var prevId = currentSignal.id;
      var prevStrength = currentSignal.strength;
      currentSignal = { strength: best.strength, material: best.f.material, id: best.f.id };
      updateHudSignal(best.strength, best.f.material, null);
      if (sound && detector && best.strength > 0.04) {
        var interval = Math.max(75, Math.round(420 - best.strength * 345));
        var now = Date.now();
        if (now - lastPipTime >= interval) {
          playPip(best.f.material, best.strength);
          lastPipTime = now;
          schedulePulse();
        } else if (!pulseTimer || Math.abs(best.strength - prevStrength) >= 0.08 || prevId !== best.f.id) {
          schedulePulse();
        }
      } else if (!sound || !detector || best.strength <= 0.04) {
        stopPulse();
      }
    } else {
      currentSignal = { strength: 0, material: null, id: null };
      updateHudSignal(0, null, null);
      stopPulse();
    }
  }

  function onStrataPointer(e) {
    pointerActive = true;
    mx = e.clientX;
    my = e.clientY;
    if (e.pointerType === 'touch') {
      sec.classList.add('over-ui');
    } else {
      sec.classList.remove('over-ui');
      if (ringEl && detector) {
        ringEl.style.left = mx + 'px';
        ringEl.style.top = my + 'px';
      }
    }
    if (!detector) return;
    evaluatePointer(mx, my);
  }

  function onStrataLeave() {
    pointerActive = false;
    sec.classList.add('over-ui');
    clearAllProbes();
    currentSignal = { strength: 0, material: null, id: null };
    updateHudSignal(0, null, detector ? 'Sweep strata to scan' : 'Detector off');
    stopPulse();
  }

  function updateDepth() {
    if (!sec || sec.hidden || !depthValEl) return;
    var hud = sec.querySelector('.dig-hud');
    var hudBottom = hud ? hud.getBoundingClientRect().bottom : 80;
    var refY = Math.min(window.innerHeight * 0.52, hudBottom + (window.innerHeight - hudBottom) * 0.36);

    var strataEls = sec.querySelectorAll('.stratum');
    if (!strataEls.length) return;

    var depth = 0;
    var activeStratum = data.strata[0];

    for (var i = 0; i < strataEls.length; i++) {
      var elItem = strataEls[i];
      var rect = elItem.getBoundingClientRect();
      var s = data.strata[i];
      var r = parseDepthRange(s.depth);

      if (i === 0 && refY < rect.top) {
        depth = r.min;
        activeStratum = s;
        break;
      }
      if (rect.top <= refY && rect.bottom >= refY) {
        var frac = Math.max(0, Math.min(1, (refY - rect.top) / Math.max(1, rect.height)));
        depth = r.min + frac * (r.max - r.min);
        activeStratum = s;
        break;
      }
      if (i === strataEls.length - 1 && refY > rect.bottom) {
        depth = r.max;
        activeStratum = s;
      }
    }

    depthValEl.textContent = depth.toFixed(1) + ' m';
    if (depthStratumEl && activeStratum) {
      depthStratumEl.textContent = activeStratum.label;
    }
  }

  var scrollQueued = false;
  function onScroll() {
    if (!sec || sec.hidden || scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(function () {
      scrollQueued = false;
      updateDepth();
    });
  }

  /* Opt-in Web Audio synthesis: proximity pips by material, soil spade burst, discovery chime */
  function ensureAudio() {
    if (!AW.audio.ensure()) return false;
    audio = AW.audio.ctx();
    noiseBuffer = AW.audio.noise();
    if (!masterGain) masterGain = AW.audio.bus(0.38);
    return true;
  }

  function withAudio(fn) {
    if (!ensureAudio()) return;
    AW.audio.run(fn);
  }

  function unlockIfSuspended() {
    if (sound) AW.audio.unlock();
  }

  function playPowerOnChirp() {
    withAudio(function () {
      if (!sound || !audio) return;
      var t = audio.currentTime;
      [520, 780].forEach(function (hz, idx) {
        var o = audio.createOscillator();
        var g = audio.createGain();
        var at = t + idx * 0.075;
        o.type = 'sine';
        o.frequency.setValueAtTime(hz, at);
        g.gain.setValueAtTime(0.001, at);
        g.gain.linearRampToValueAtTime(0.55, at + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.09);
        o.connect(g);
        g.connect(masterGain);
        o.start(at);
        o.stop(at + 0.1);
      });
    });
  }

  function playPip(material, strength) {
    if (!sound) return;
    withAudio(function () {
      if (!sound || !audio) return;
      var meta = MATERIAL_META[material] || MATERIAL_META['non-ferrous'];
      var t = audio.currentTime;
      var osc = audio.createOscillator();
      var g = audio.createGain();
      var freq = meta.baseHz + strength * meta.spanHz;
      osc.type = meta.wave;
      osc.frequency.setValueAtTime(freq, t);
      if (material === 'relic') {
        osc.frequency.exponentialRampToValueAtTime(freq * 1.15, t + 0.07);
      }
      var peak = 0.45 + strength * 0.55;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  function schedulePulse() {
    if (pulseTimer) {
      clearTimeout(pulseTimer);
      pulseTimer = null;
    }
    if (!sound || !detector || currentSignal.strength <= 0.04) return;
    var interval = Math.max(75, Math.round(420 - currentSignal.strength * 345));
    var elapsed = lastPipTime ? (Date.now() - lastPipTime) : interval;
    var delay = Math.max(20, interval - elapsed);
    pulseTimer = setTimeout(function () {
      pulseTimer = null;
      if (!sound || !detector || currentSignal.strength <= 0.04) return;
      playPip(currentSignal.material, currentSignal.strength);
      lastPipTime = Date.now();
      schedulePulse();
    }, delay);
  }

  function stopPulse() {
    if (pulseTimer) {
      clearTimeout(pulseTimer);
      pulseTimer = null;
    }
    lastPipTime = 0;
  }

  function playSpade() {
    if (!sound) return;
    withAudio(function () {
      if (!sound || !audio || !noiseBuffer) return;
      var t = audio.currentTime;

      /* Soil brush / gravel scrape */
      var src = audio.createBufferSource();
      src.buffer = noiseBuffer;
      var filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, t);
      filter.frequency.exponentialRampToValueAtTime(420, t + 0.16);
      filter.Q.value = 1.6;
      var g = audio.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.85, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      src.connect(filter);
      filter.connect(g);
      g.connect(masterGain);
      src.start(t);
      src.stop(t + 0.2);

      /* Soft earth thud */
      var thud = audio.createOscillator();
      var tg = audio.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(140, t);
      thud.frequency.exponentialRampToValueAtTime(52, t + 0.09);
      tg.gain.setValueAtTime(0.75, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      thud.connect(tg);
      tg.connect(masterGain);
      thud.start(t);
      thud.stop(t + 0.11);
    });
  }

  function playDiscoveryChime(material, allDone) {
    if (!sound) return;
    withAudio(function () {
      if (!sound || !audio) return;
      var t = audio.currentTime + 0.09;
      var notes = allDone
        ? [440, 554.37, 659.25, 880]
        : material === 'relic'
          ? [587.33, 739.99, 880]
          : [440, 554.37, 659.25];
      notes.forEach(function (hz, idx) {
        var o = audio.createOscillator();
        var g = audio.createGain();
        var at = t + idx * 0.07;
        o.type = 'sine';
        o.frequency.setValueAtTime(hz, at);
        g.gain.setValueAtTime(0.001, at);
        g.gain.linearRampToValueAtTime(0.70, at + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.48);
        o.connect(g);
        g.connect(masterGain);
        o.start(at);
        o.stop(at + 0.52);
      });
    });
  }

  function load() {
    if (data) return Promise.resolve(data);
    if (!loadPromise) {
      loadPromise = fetch('/dig.json')
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function (d) { data = d; return d; })
        .catch(function (err) { loadPromise = null; throw err; });
    }
    return loadPromise;
  }

  function open() {
    var go = function () {
      if (!sec) build();
      sec.hidden = false;
      sec.classList.toggle('detecting', detector);
      sec.classList.add('over-ui');
      if (btn) btn.setAttribute('aria-expanded', 'true');
      sec.scrollIntoView({ behavior: AW.reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      setTimeout(updateDepth, AW.reducedMotion() ? 10 : 320);
    };
    if (data) go();
    else load().then(go).catch(function () {});
  }

  function close() {
    var hadFocus = !!(sec && document.activeElement && sec.contains(document.activeElement));
    if (sec) sec.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
    stopPulse();
    clearAllProbes();
    if (hadFocus && btn && btn.focus && !AW.serious()) btn.focus();
  }

  AW.egg('dig', {
    toggle: function (b) {
      btn = b;
      if (sec && !sec.hidden) close();
      else open();
    },
    open: function () {
      btn = document.getElementById('dig-open');
      open();
    },
    stop: close
  });
})();
