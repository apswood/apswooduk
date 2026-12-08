#!/usr/bin/env bash
# Run before Andrew publishes. Builds the site and checks the built output against section 9 of the brief.
# Exit 0 means ready. Placeholders are reported as blockers.
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
bash scripts/check-content.sh || exit 1
rm -rf public && hugo --minify >/dev/null || { echo "FAIL: build"; exit 1; }
block=0
bad() { echo "BLOCKER: $1"; block=1; }
EMDASH=$(printf '\xe2\x80\x94')
if grep -rl "TODO(andrew)" public --include='*.html' --include='*.md' --include='*.txt' | tee "$T/aw-todo" >/dev/null && [ -s "$T/aw-todo" ]; then bad "placeholder text is visible on: $(tr '\n' ' ' < "$T/aw-todo")"; fi
grep -rl "$EMDASH" public >/dev/null && bad "em dash in built output"
grep -rniE "roundel|new johnston|johnston 100|oyster|\bTfL\b|london underground" public --include='*.html' --include='*.md' --include='*.txt' --include='*.js' --include='*.css' --include='*.json' -l | grep -q . && bad "banned brand term in built output"
# The Cloudflare Web Analytics beacon is the only third-party script allowed. Matches are extracted with -o
# because minified pages are one line, so a whole-line filter could hide another script on the same page.
BEACON_RE="src=[\"']?https://static\.cloudflareinsights\.com/beacon\.min\.js$"
grep -rhoE "<script[^>]+src=[\"']?https?://[^\"' >]+" public --include='*.html' | grep -vE "$BEACON_RE" | grep -q . && bad "third-party script"
grep -rnE "<link[^>]+href=[\"']?https?://[^>]*(\.css|font)" public --include='*.html' | grep -q . && bad "third-party stylesheet"
for f in public/index.html public/404.html; do grep -q "static.cloudflareinsights.com/beacon.min.js" "$f" || bad "Web Analytics beacon missing from $f"; done
grep -rnE "document\.cookie" public static assets layouts -l | grep -q . && bad "cookie use"
grep -q 'src="/\?[^/h]' public/404.html && bad "404 has a relative asset path"
awk '/^ *- text: "/{t=$0; sub(/^ *- text: "/,"",t); sub(/"[^"]*$/,"",t)} /^ *publish: false/{print t}' data/experience.yaml | while IFS= read -r t; do
  p=$(printf '%s' "$t" | sed "s/[&'\"<>].*//" | cut -c1-40)
  [ ${#p} -ge 15 ] && grep -rqF "$p" public --include='*.html' --include='*.md' --include='*.txt' && echo "$p"
done > "$T/aw-leak"
[ -s "$T/aw-leak" ] && bad "unpublished experience item in built output: $(head -1 "$T/aw-leak")"
if ! grep -q "Last reviewed" public/index.html; then bad "footer lacks Last reviewed"; fi
[ $block -eq 0 ] && echo "prepublish checks passed" || echo "prepublish checks FAILED (see blockers above)"
exit $block
