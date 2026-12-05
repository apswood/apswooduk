# Winter themes

Two seasonal themes, added December 2026 at Andrew's request: **Midwinter** (light) and **Aurora Borealis** (dark).
They replace Midsummer and Polar night while winter is on; the theme button still cycles system, light and dark.

## Season window

- On by default from 1 December to 6 January (`assets/js/season.js`, inlined in the page head so the palette is set
  before first paint, and covered by `scripts/test-season.mjs`, run in CI).
- Outside the window the themes are off whatever was saved, and the tree and Hide Snow buttons are hidden.
- A choice made with the tree button applies to the current season only, so next December starts on again.

## What each theme shows

- Both: cool palette, snow caps on cards and buttons, a rim of glowing ice round their edges, falling snow, a drift that piles
  up along the bottom of the page and snow settling on the departure board's frame.
- Midwinter: a festoon of coloured bulbs along the top of the page, behind the text. Hovering near a bulb or tapping
  beside one makes it brighten and swing slightly (egg mode on or off).
- Aurora Borealis: slow polar lights along the top of the page and faintly behind it.

## Ice rims

- On chips, buttons, cards, the CV call-out and status rows: a thin icy gradient ring cut to the border with a mask, a
  soft white-and-blue glow from the box's own shadow (a little stronger in Aurora Borealis, bluer in Midwinter), small
  white ice crystals growing in from the rim (clusters in two corners, a sparse fringe along the sides and bottom; role
  cards only on their two top corners) and a glint that runs along the rim every 9 s,
  staggered between neighbours. Only the edge changes; fills and text are untouched.
- Buttons and chips get no crystals: clear ice instead, with a brighter glassy rim, a wet highlight along the top
  edge, a cold blue tint at the bottom and the same glint.
- Phones and touch screens get one softer glow and no glint. Reduced motion: no glint.

## Snow

- One canvas, flakes in page coordinates so they scroll with the text. Subtle while the page is in use, heavier after
  0.5 s idle, a blizzard after 3 s (more and larger flakes, still falling straight down at the same speed), and back
  down on the next interaction.
- The drift at the bottom builds slowly, faster in heavier snow, up to 60 px (36 px on phones). The footer keeps room
  for it, so it never covers footer links. Its level is kept for the browser session.
- The departure board's cap and corner drifts follow the same level, a little ahead of the ground.
- Hide Snow removes falling snow, the drift, the board snow, the snow caps and the ice rims. Show Snow brings them back.
- Reduced motion: no falling animation and no flicker or swing; a few still flakes, a half-height drift and a static
  board cap.
- The animation loop stops when snow is hidden or the tab is in the background.

## Storage keys

| Key | Where | Values |
|---|---|---|
| `aw-season` | localStorage | `winter` or `off`, the tree-button choice |
| `aw-season-for` | localStorage | the season the choice applies to (the year the season starts) |
| `aw-snow-off` | localStorage | `1` when snow is hidden |
| `aw-snow-pile` | sessionStorage | the drift's fill level, 0 to 1 |

## New copy

"Midwinter", "Aurora Borealis", "Winter themes", "Hide Snow", "Show Snow".
