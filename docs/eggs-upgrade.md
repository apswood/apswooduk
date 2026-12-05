# Easter egg upgrade: changes since the audit

A record of the easter egg upgrade, landed in the "UI Polishes" commit.

## Shared kit

- **New `static/js/eggs/kit.js`**, loaded once by `AW.load` (`assets/js/site.js`) before any egg script. It provides:
  - Storage: `AW.loadJSON` and `AW.saveJSON`.
  - DOM helpers: `AW.el`, `AW.toggleBtn`, `AW.liveRegion` and `AW.announce`.
  - `AW.stamp`, the round completion stamp.
  - Audio: `AW.audio`, one AudioContext with a separate bus for each egg. Nothing plays before the first user gesture.
  - Sound settings per egg:
    - `AW.sound(id)` and `AW.setSound(id, on)`, saved as `aw-sound-<id>`.
    - Every egg is silent until sound is switched on in that egg.
    - The old shared `aw-sound` key is removed.
  - Completion flags per egg:
    - `AW.complete(id[, false])`, `AW.isComplete(id)` and `AW.completeList()`, saved in `aw-complete`.
    - Ids match `data/eggs.yaml`.

## Eggs

| Egg | Saved progress | Completion | Other |
|---|---|---|---|
| dig | `aw-dig-progress` (moved from `aw-dig-finds` on first load) | SIGNED OFF | uses the kit; visible "Reset" label |
| piano | `aw-piano-progress` | SESSION SIGNED | phrases in `data/piano.yaml`, hold-to-play Demo with an LCD, hints, Reset, Close, mobile layout |
| board | `aw-board-progress` | ALL CALLED | services in `data/board.yaml`, frame headers, "Page n of N" and clock footer, Special Notices page, called pips, keyboard, icon buttons for chime and reset |
| signal | `aw-signal-progress` | LINE CLEAR | aspects in `data/signal.yaml`, "Seen n/4", arrow keys, Reset |
| terminal | `aw-terminal-progress` | text-art stamp plus [COMPLETE] line | commands in `data/terminal.yaml`, n/N pill, `reset` command, Tab completion |
| retro | `aw-retro-progress` | WEB MASTER | content in `data/retro.yaml`, Awards cabinet, Reset and Close, fits 390px |
| connections | `aw-connections-progress` | ALL MAPPED | "Explored n of 9", tappable node list, Reset |
| rehearsal | `aw-rehearsal-progress` | THAT'S A WRAP (at Take 13) | takes replayed on return, Reset, found on start |
| index | none | none | Reset (confirms on the page), Close, Completed tags and filter |
| monologue | `aw-monologue-progress` | flag only | folded slips: Enter or Space opens one, Escape folds it, live region |
| notice | none | flag on close | modal dialog; focus returns to the pin |
| pause | session only (`aw-pause`) | flag when it plays through | still a one-shot |

- The index Reset clears:
  - `aw-found` and `aw-complete`
  - every `aw-*-progress` key, plus the older `aw-dig-finds`
- It keeps the theme and sound settings.
- Controls follow the order **Reset**, then **Close**. Themed descriptions are in `aria-label`.
- Reduced motion is respected throughout.

## New data files

These are published as JSON through `layouts/partials/egg-data.html`:

- `data/terminal.yaml`
- `data/piano.yaml`
- `data/board.yaml`
- `data/signal.yaml`
- `data/retro.yaml`
- `data/piano-demo.yaml`

Changed data files:

- `data/connections.yaml` and `data/rehearsal.yaml` gain completion copy. It is passed to the page through `data-done-*` attributes in `layouts/connections/list.html` and `layouts/rehearsal/list.html`.
- `layouts/rehearsal/list.html` also gains the Reset button.

## New localStorage keys

- `aw-complete`
- `aw-sound-<id>`
- `aw-piano-progress`
- `aw-board-progress`
- `aw-signal-progress`
- `aw-terminal-progress`
- `aw-retro-progress`
- `aw-connections-progress`
- `aw-rehearsal-progress`
- `aw-monologue-progress`
- `aw-dig-progress`

Removed keys: `aw-sound` and `aw-dig-finds` (the latter's contents move to `aw-dig-progress`).

## New copy

None of it adds facts about Andrew.

### Piano
- Phrase names: "ii-V-I in C", "Blue note lick" and "Last train home".
- Captions:
  - "ii-V-I complete. Tenor Sax unlocked."
  - "Blue note lick. That flat third did all the work."
  - "Last train home. A whole octave, all the way down, on time."
- Completion: "Session signed off". "Every phrase played. The neighbours have been informed, and they have opinions."

### Piano demo
- Hold **Demo** for 3 seconds (mouse, touch, or Space or Enter held). The display backlight sweeps on in yellow-green while held (three steps under reduced motion). Letting go early cancels silently. A plain click does nothing.
- Once lit, the display reads "♪♪(NO to Stop)♪♪" and plays Chopin's Prelude in D-flat major, Op. 28 No. 15, all 89 bars, from `data/piano-demo.yaml` (published as `/piano-demo.json`). Notes come from the public-domain Mutopia Project edition. The source has no dynamics or pedalling, so hand balance and a short damper release are added in code.
- Stop with the round −/NO button, Escape, or Demo again. Stopping cancels every scheduled note at once. Closing the keyboard stops it too.
- If the piano's sound is off, the demo switches it on and says so.
- The demo repeats from bar 1 with no gap until it is stopped. The octave switch transposes it while it plays.
- A +/YES button sits beside −/NO, as on the hardware. It does nothing, so it is out of the tab order and hidden from screen readers.
- Terminal: `piano` opens the keyboard over the current page, and `piano --demo` opens it and starts the demo with no hold. If the browser will not start audio yet, the display lights and the next tap or key starts it ("Tap or press any key to start the demo.").
- The demo lights keys but never feeds the phrase trail, so it cannot find phrases.
- The LCD reuses the board's dot-matrix grid (shared `.dm-matrix` rule in `site.css`) and font. The ♪ notes are drawn as pixel glyphs.
- New copy: "HOLD DEMO 3 SEC", "LOADING...", "♪♪(NO to Stop)♪♪", "Hold for 3 seconds to play the demo", "Hold Demo for 3 seconds to play it.", "Sound switched on for the demo.", "Playing Chopin, Prelude in D-flat major, Op. 28 No. 15. Press NO or Escape to stop.", "Demo stopped.", "Demo cancelled.", "Demo finished.", "The demo could not load. Try again in a moment."

### Board
- "Timetable complete". "Every service called. The board has nothing left to announce, which is a first."
- Restyled like a UK station board at Andrew's request: the on-screen hint is gone (the instruction stays in the board's screen-reader label). A live UK clock (HH:MM:SS) sits bottom left and "Page n of 6" bottom right, with one pip per called service. Announcements always sit last, in a white information box below a thin rule, with its height reserved so the layout never moves (only the completion panel comes after it). The chime and Reset are flat, dark monochrome buttons with drawn speaker and reset-arrow icons, set between the clock and the page count; the chime looks pressed in while it is on ("Chime on" or "Chime off", "Reset board progress").

- Later: the white text is smaller and sits in a "Special announcement" box between the departures and the clock row. The box keeps its space but only shows on hover, keyboard focus, or a tap (hidden again after 6 seconds or a tap elsewhere). Screen readers still get it. New copy: "Special announcement".
- Redesigned again to match photos of UK station dot-matrix boards. A black frame holds white "Time / Destination / Plat / Expected" headers and a "Departures" title. Amber rows sit on faint bands, with indented sub-lines ("Calling at", "Class 319", a cancellation reason). Expected can be "On time", a time, "Delayed" or "Cancelled". Each page shows three rows; page 2 onwards opens with "Continued........". Inside the screen, "Page n of N" sits bottom left and a larger HH:MM:SS clock bottom right. The special announcement becomes an amber "Special Notices" page that replaces the rows while the board is hovered, focused or tapped (6 seconds on tap). Screen readers still get the text. Chime, reset and the "Called n of 6" pips sit in a strip below the frame. Services, platforms and sub-lines live in `data/board.yaml` (`first`, `services`, `notice_title`). New copy: "Departures", "Continued........", "Special Notices", the platform numbers, Expected values and sub-lines ("Departure time to be announced", "London / Hybrid", "Boarding soon", "Class 319", "Due to a change freeze on Friday").
- Follow-up at Andrew's request: no departure times. The first column is a neutral '|' marker with a blank header, and Expected is only "On time", "Delayed" or "Cancelled", so nothing reads as a time he keeps. The live footer clock stays (it shows the visitor's own time). Special Notices: the message is split into three lines of similar length, one centred in each of the three LED bands, and the "Special Notices" heading swaps in for the white column headers on the frame. Each line fits its band at 390px.
- Larger text: the amber rows, headers, notices and footer are sized from the board's own width (container query units, `--dm-fs` in `site.css`), about 21.6px at 1280 and 16px at 390 (was 16px and 13.4px). Columns are in em, so they grow with it; every row stays on one line from 1280 down to 360px with no overflow. A sub-line wider than its row (the "Calling at" line on narrow boards) scrolls slowly across and back; with reduced motion it shows its start, then its end, without sliding.
- In the winter themes the board gathers snow (see `docs/winter-themes.md`).
### Signal
- "Line clear". "Every aspect shown, from danger to clear. The route is set and the signaller can finally have that cup of tea."

### Terminal
- "CHANGE CLOSED: every command tried."
- "All commands executed without incident. Post-implementation review: suspiciously smooth."
- Stamp: "SIGNED OFF / N / N COMMANDS / CAB APPROVED".
- "Command history cleared." and "n of N commands tried".

### Retro
- "Awards cabinet". Awards:
  - "Counter fan": "Click the visitor counter until it runs out of excuses."
  - "Asked it all": "Read every answer in Ask Andrew."
  - "Archivist": "Open the archived guestbook."
  - "Webring rider": "Follow a webring link."
- "Webmaster's award". "Every award in the cabinet. This page is now officially finished, which in 2004 meant it was abandoned."
- "Press Escape, or use Close, to leave 2004."

### Connections
- "Everything connects". "Every node pinned and inspected. It all comes back to how complex systems fit together."
- "Explored n of N".

### Rehearsal
- "That's a wrap". "Every pen, every weather and every chair has been rehearsed. The interview itself has still not happened."
- "Resumed at Take NN." and "Back to Take 01. Every detail is at its baseline."

### Index
- Buttons: "Reset" (labelled "Reset field log") and "Close".
- Confirm: "Clear all N finds, every completion stamp and each egg's saved progress? This cannot be undone." with "Yes, clear it" and "Cancel".
- After a reset: "Field log cleared. Every find and stamp has been removed. This index opens again after three finds."
- Card labels: "Completed" and "DONE".

### Monologue
- "Folded margin note. Open to read."
- "Read n of N."
- "Every margin note read."

### Shared
- The stamp words listed in the table above.

## Not changed

- `design.js`, `nordic.js` and `steam.js` still have their own audio setup. They were outside this batch.
- On the Experience page, the page is wider than the screen at 390px (from the existing carousel), but it never scrolls sideways. This predates the work.

## Checks

- `bash scripts/test-publish-gate.sh`: passed.
- `bash scripts/prepublish-check.sh` (includes `hugo --minify`): passed, with 7 open items and no blockers.
- `node --test scripts/test-worker.mjs`: 9 of 9 passed.
- Browser pass over every egg in dark at 390x844, light at 390x844 and light at desktop size:
  - No errors from the eggs.
  - Reduced motion was checked in headless Edge with it forced on.
