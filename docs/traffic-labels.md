# Who is visiting: people, search engines and AI crawlers

Two things measure traffic. Neither blocks anything, and neither changes a response.

1. **Cloudflare Web Analytics** counts page views from real browsers. It is a small cookieless script
   (`layouts/partials/web-analytics.html`) on every HTML page, production builds only. Bots that do not run
   JavaScript never load it, so its numbers are close to "people". The token is `cfWebAnalyticsBeacon` in `hugo.toml`.
2. **The Worker** (`worker/index.js`) labels every request it handles and writes one row to the Workers
   Analytics Engine dataset `apswooduk_traffic`. This is the only place crawlers show up, because they do
   not run the beacon.

The content security policy in `static/_headers` allows `https://static.cloudflareinsights.com` (script) and
`https://cloudflareinsights.com` (connect). `scripts/prepublish-check.sh` allows that one beacon and fails the
build on any other third-party script, and checks the beacon is on the home page and the 404 page.

## How a request is labelled

In order, first match wins:

1. Cloudflare's verified bot category (`request.cf.verifiedBotCategory`), when present:
   `Search Engine Crawler` is **search**; `AI Crawler`, `AI Search` and `AI Assistant` are **ai-crawler**;
   any other verified category (monitoring, page previews, SEO tools and so on) is **other-bot**.
2. Known AI user agents (GPTBot, ChatGPT-User, OAI-SearchBot, ClaudeBot, Claude-User, PerplexityBot, CCBot,
   Bytespider, Amazonbot, Meta-ExternalAgent and others) are **ai-crawler**.
3. Known search engine user agents (Googlebot, Bingbot, Applebot, DuckDuckBot, YandexBot, Baiduspider and
   others) are **search**.
4. An empty user agent, one without `Mozilla/`, or one that names a bot, crawler, library, headless browser,
   monitor or link preview is **other-bot**.
5. Everything else is **likely-human**.

A user agent that claims to be Googlebot but is not verified by Cloudflare is still labelled search, with
`double3 = 0`, so spoofers can be filtered out (see the last query).

The Worker only runs on page routes. CSS, JS, fonts, `favicon.svg`, `robots.txt` and `sitemap.xml` are served
straight from static assets and are not counted (see `run_worker_first` in `wrangler.jsonc`).

## Setup in Cloudflare

**Once per account, before the first deploy:** open **Workers & Pages > Analytics Engine** in the dashboard
and enable it. Without this the deploy fails with `You need to enable Analytics Engine [code: 10089]`.

The binding is in `wrangler.jsonc`, so the next Workers Builds deploy creates it, and the dataset appears on the
first request. Nothing needs adding under the Worker's Bindings in the dashboard. Do not add it there as well:
the deploy replaces dashboard bindings with what `wrangler.jsonc` says.

To run queries:

1. Dashboard, **My Profile > API Tokens > Create Token > Custom token**. Give it one permission:
   **Account > Account Analytics > Read**, for your account only. Save the token somewhere safe.
2. Find your **Account ID** on the Workers & Pages overview page (right-hand side).
3. Run a query (PowerShell users can use `curl.exe` with the same arguments):

```sh
curl "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/analytics_engine/sql" \
  --header "Authorization: Bearer $API_TOKEN" \
  --data "SELECT blob1 AS label, SUM(_sample_interval) AS requests FROM apswooduk_traffic WHERE timestamp > NOW() - INTERVAL '7' DAY GROUP BY label ORDER BY requests DESC FORMAT JSON"
```

For Web Analytics, open **Analytics & Logs > Web Analytics** and pick www.apswood.uk. If Cloudflare offers to
"enable automatic setup" for the same hostname, leave it off, or page views are counted twice.

## Fields

| Column    | Holds                                                     |
|-----------|-----------------------------------------------------------|
| `index1`  | label (also the sampling key)                             |
| `blob1`   | label: `search`, `ai-crawler`, `other-bot`, `likely-human` |
| `blob2`   | agent name, such as `Googlebot` or `GPTBot` (empty if unknown) |
| `blob3`   | Cloudflare verified bot category (empty if not verified)  |
| `blob4`   | path                                                      |
| `blob5`   | method                                                    |
| `blob6`   | country code                                              |
| `blob7`   | host (alias hosts are 301 redirects)                      |
| `blob8`   | user agent (first 256 characters)                         |
| `blob9`   | response kind: `html`, `markdown`, `redirect`, `other`    |
| `double1` | always 1                                                  |
| `double2` | status code                                               |
| `double3` | 1 if Cloudflare verified the bot, else 0                  |

Always count with `SUM(_sample_interval)`, not `COUNT()`, because Analytics Engine samples at high volume.

## Sample queries

The split over the last 7 days, page views only (HTML or Markdown pages, not redirects or 404s):

```sql
SELECT blob1 AS label,
       SUM(_sample_interval) AS requests,
       round(100 * SUM(_sample_interval) / (SELECT SUM(_sample_interval) FROM apswooduk_traffic
         WHERE timestamp > NOW() - INTERVAL '7' DAY AND double2 = 200 AND blob9 IN ('html', 'markdown')), 1) AS percent
FROM apswooduk_traffic
WHERE timestamp > NOW() - INTERVAL '7' DAY
  AND double2 = 200
  AND blob9 IN ('html', 'markdown')
GROUP BY label
ORDER BY requests DESC
```

If the percent column errors (subquery support varies), drop it and work out the shares from `requests`.

Per day, one row per label:

```sql
SELECT toStartOfDay(timestamp) AS day, blob1 AS label, SUM(_sample_interval) AS requests
FROM apswooduk_traffic
WHERE timestamp > NOW() - INTERVAL '30' DAY
GROUP BY day, label
ORDER BY day, label
```

Which crawlers, and whether Cloudflare verified them:

```sql
SELECT blob1 AS label, blob2 AS agent, double3 AS verified, SUM(_sample_interval) AS requests
FROM apswooduk_traffic
WHERE timestamp > NOW() - INTERVAL '7' DAY AND blob1 != 'likely-human'
GROUP BY label, agent, verified
ORDER BY requests DESC
LIMIT 50
```

Unknown bots worth adding to the patterns in `worker/index.js`:

```sql
SELECT blob8 AS user_agent, SUM(_sample_interval) AS requests
FROM apswooduk_traffic
WHERE timestamp > NOW() - INTERVAL '7' DAY AND blob1 = 'other-bot' AND blob2 = ''
GROUP BY user_agent
ORDER BY requests DESC
LIMIT 50
```

## Comparing the two

Web Analytics page views are a floor for real people (privacy blockers stop the beacon). The Worker's
`likely-human` count is a ceiling (some bots pass as browsers). The true figure sits between them.
