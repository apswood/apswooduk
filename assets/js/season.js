/* Winter themes exist only from 1 December to 6 January, by the visitor's local date: on by default, and the tree and
   Hide Snow buttons are shown only then. Outside that window the themes are off whatever was stored. Inside it a
   choice made with the tree button ('winter' or 'off') wins, but only for the season it was made in, so it resets
   each December.
   A season is named by the year of its December: Jan to Nov belong to the season that began the December before.
   Inlined into the page head (baseof.html, 404.html) so the theme is set before first paint; tested in scripts/test-season.mjs. */
function awSeasonId(d) { return d.getMonth() === 11 ? d.getFullYear() : d.getFullYear() - 1; }
function awWinterWindow(d) { var m = d.getMonth(); return m === 11 || (m === 0 && d.getDate() <= 6); }
function awWinterOn(d, choice, choiceFor) {
  if (!awWinterWindow(d)) return false;
  if ((choice === 'winter' || choice === 'off') && String(choiceFor) === String(awSeasonId(d))) return choice === 'winter';
  return true;
}
function awWinterButtons(d) { return awWinterWindow(d); }
