// Cloudflare Worker for Markdown content negotiation and traffic labelling.
// Serves Hugo's pre-built index.md files when a client explicitly requests
// Accept: text/markdown, and passes all other requests to static assets.
// Every request it handles is labelled search, ai-crawler, other-bot or likely-human
// and written to Workers Analytics Engine (binding TRAFFIC). Labelling never blocks
// a request or changes a response. See docs/traffic-labels.md.

const CANONICAL_ORIGIN = "https://www.apswood.uk";
const ALIAS_HOSTS = new Set(["apswood.uk", "apswood.me.uk", "www.apswood.me.uk"]);

const SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Signal": "ai-train=yes, search=yes, ai-input=yes",
};

/**
 * Parse an HTTP Accept header and return true if text/markdown is explicitly
 * requested with q > 0 and has priority >= text/html (when text/html is present).
 */
export function prefersMarkdown(acceptHeader) {
  if (!acceptHeader || typeof acceptHeader !== "string") return false;

  let markdownQ = -1;
  let htmlQ = -1;

  for (const part of acceptHeader.split(",")) {
    const segments = part.trim().split(";");
    const type = segments[0].trim().toLowerCase();
    if (type !== "text/markdown" && type !== "text/html") continue;

    let q = 1;
    for (let i = 1; i < segments.length; i++) {
      const param = segments[i].trim().toLowerCase();
      if (param.startsWith("q=")) {
        const parsed = Number.parseFloat(param.slice(2));
        if (!Number.isNaN(parsed)) q = Math.max(0, Math.min(1, parsed));
      }
    }

    if (type === "text/markdown") markdownQ = Math.max(markdownQ, q);
    if (type === "text/html") htmlQ = Math.max(htmlQ, q);
  }

  if (markdownQ <= 0) return false;
  if (htmlQ > markdownQ) return false;
  return true;
}

/**
 * Map a page pathname to its generated Hugo Markdown asset path, or null if
 * the path points to a non-page file (e.g. .css, .js, .xml, .svg, .txt).
 */
export function markdownAssetPath(pathname) {
  if (!pathname || pathname === "/") return "/index.md";
  if (pathname.endsWith(".md")) return pathname;

  const clean = pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const lastSegment = clean.slice(clean.lastIndexOf("/") + 1);
  if (lastSegment.includes(".")) return null;

  return `${clean}/index.md`;
}

/**
 * Approximate token count for X-Markdown-Tokens header (~4 chars per token).
 */
export function estimateTokens(text) {
  return Math.ceil(text.length / 4);
}

function appendVary(headers, value) {
  const existing = headers.get("Vary");
  if (!existing) {
    headers.set("Vary", value);
    return;
  }
  const parts = existing.split(",").map((v) => v.trim().toLowerCase());
  if (!parts.includes(value.toLowerCase())) {
    headers.set("Vary", `${existing}, ${value}`);
  }
}


// ---------------------------------------------------------------------------
// Traffic labelling
// ---------------------------------------------------------------------------

export const TRAFFIC_CATEGORIES = ["search", "ai-crawler", "other-bot", "likely-human"];

// Cloudflare verified bot categories (request.cf.verifiedBotCategory) mapped to a label.
// Any other non-empty verified category counts as other-bot.
const VERIFIED_CATEGORY_LABELS = {
  "Search Engine Crawler": "search",
  "AI Crawler": "ai-crawler",
  "AI Search": "ai-crawler",
  "AI Assistant": "ai-crawler",
};

// User-agent patterns, checked in order: AI first (some AI agents also say "bot" or name a search company),
// then search engines. The name is what the dashboard query groups by.
const AI_AGENTS = [
  ["GPTBot", /GPTBot/i],
  ["ChatGPT-User", /ChatGPT-User/i],
  ["OAI-SearchBot", /OAI-SearchBot/i],
  ["ClaudeBot", /ClaudeBot/i],
  ["Claude-User", /Claude-User/i],
  ["Claude-SearchBot", /Claude-SearchBot/i],
  ["anthropic-ai", /anthropic-ai/i],
  ["PerplexityBot", /PerplexityBot/i],
  ["Perplexity-User", /Perplexity-User/i],
  ["CCBot", /CCBot/i],
  ["Google-CloudVertexBot", /Google-CloudVertexBot/i],
  ["Bytespider", /Bytespider/i],
  ["Amazonbot", /Amazonbot/i],
  ["Applebot-Extended", /Applebot-Extended/i],
  ["Meta-ExternalAgent", /meta-externalagent/i],
  ["Meta-ExternalFetcher", /meta-externalfetcher/i],
  ["MistralAI-User", /MistralAI-User/i],
  ["DuckAssistBot", /DuckAssistBot/i],
  ["cohere-ai", /cohere-(?:ai|training-data-crawler)/i],
  ["YouBot", /YouBot/i],
  ["AI2Bot", /AI2Bot/i],
  ["Diffbot", /Diffbot/i],
  ["Timpibot", /Timpibot/i],
  ["ImagesiftBot", /ImagesiftBot/i],
  ["PanguBot", /PanguBot/i],
];

const SEARCH_AGENTS = [
  ["Googlebot", /Googlebot|Google-InspectionTool|Storebot-Google/i],
  ["Bingbot", /bingbot|BingPreview|msnbot/i],
  ["Applebot", /Applebot/i],
  ["DuckDuckBot", /DuckDuckBot/i],
  ["YandexBot", /YandexBot|YandexMobileBot/i],
  ["Baiduspider", /Baiduspider/i],
  ["Yahoo Slurp", /Slurp/i],
  ["Qwantbot", /Qwantbot|Qwantify/i],
  ["SeznamBot", /SeznamBot/i],
  ["PetalBot", /PetalBot/i],
  ["MojeekBot", /MojeekBot/i],
  ["Naver Yeti", /\bYeti\//i],
  ["Sogou", /Sogou/i],
  ["Brave Search", /Bravebot/i],
];

// Anything that names itself as automated, a library or a headless browser.
const GENERIC_BOT = /\bbot\b|bot\/|\+https?:\/\/|crawl|spider|scrap|slurp|fetch|archiver|curl\/|wget|python-|httpx|aiohttp|go-http-client|java\/|okhttp|axios|node-fetch|undici|libwww|httpclient|headless|phantomjs|selenium|puppeteer|playwright|lighthouse|pingdom|uptime|monitor|facebookexternalhit|preview|validator|feed|rss|ahrefs|semrush|mj12|dotbot|dataforseo|zgrab|masscan|nmap|nuclei/i;

function matchAgent(list, ua) {
  for (const [name, re] of list) if (re.test(ua)) return name;
  return "";
}

/**
 * Label a request as search, ai-crawler, other-bot or likely-human.
 * Uses Cloudflare's verified bot category when present, then user-agent patterns.
 * Returns { category, agent, verifiedCategory, verified }.
 */
export function classifyRequest(request) {
  const cf = request.cf || {};
  const ua = request.headers.get("User-Agent") || "";
  const verifiedCategory = typeof cf.verifiedBotCategory === "string" ? cf.verifiedBotCategory : "";
  const verified = verifiedCategory !== "" || cf.botManagement?.verifiedBot === true;

  const aiAgent = matchAgent(AI_AGENTS, ua);
  const searchAgent = aiAgent ? "" : matchAgent(SEARCH_AGENTS, ua);
  const agent = aiAgent || searchAgent;

  if (verifiedCategory) {
    return {
      category: VERIFIED_CATEGORY_LABELS[verifiedCategory] || "other-bot",
      agent,
      verifiedCategory,
      verified,
    };
  }
  if (aiAgent) return { category: "ai-crawler", agent, verifiedCategory, verified };
  if (searchAgent) return { category: "search", agent, verifiedCategory, verified };
  if (verified || !ua || !/Mozilla\//.test(ua) || GENERIC_BOT.test(ua)) {
    return { category: "other-bot", agent, verifiedCategory, verified };
  }
  return { category: "likely-human", agent, verifiedCategory, verified };
}

/**
 * Write one Analytics Engine data point for a handled request. Never throws, never awaits,
 * and does nothing when the TRAFFIC binding is missing (local tests, wrangler dev without it).
 *
 * Field order is fixed; docs/traffic-labels.md lists it for the SQL queries.
 *   index1  category
 *   blob1   category          blob2  agent name        blob3  verified bot category
 *   blob4   path              blob5  method            blob6  country
 *   blob7   host              blob8  user agent        blob9  response kind (html, markdown, redirect, other)
 *   double1 1 (count)         double2 status code      double3 verified (1 or 0)
 */
export function recordTraffic(env, request, response) {
  try {
    const ds = env && env.TRAFFIC;
    if (!ds || typeof ds.writeDataPoint !== "function") return;
    const label = classifyRequest(request);
    const url = new URL(request.url);
    const type = response.headers.get("Content-Type") || "";
    const kind = response.status >= 300 && response.status < 400 ? "redirect"
      : type.includes("text/markdown") ? "markdown"
      : type.includes("text/html") ? "html"
      : "other";
    ds.writeDataPoint({
      indexes: [label.category],
      blobs: [
        label.category,
        label.agent,
        label.verifiedCategory,
        url.pathname.slice(0, 256),
        request.method.toUpperCase(),
        (request.cf && request.cf.country) || "",
        url.hostname.toLowerCase(),
        (request.headers.get("User-Agent") || "").slice(0, 256),
        kind,
      ],
      doubles: [1, response.status, label.verified ? 1 : 0],
    });
  } catch {
    // Analytics must never affect the response.
  }
}

export default {
  async fetch(request, env) {
    const response = await handleRequest(request, env);
    recordTraffic(env, request, response);
    return response;
  },
};

async function handleRequest(request, env) {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  // Consolidate secondary hostnames (apswood.uk, apswood.me.uk, www.apswood.me.uk)
  // onto https://www.apswood.uk so search and AI engines never split authority.
  if (ALIAS_HOSTS.has(url.hostname.toLowerCase()) && url.pathname !== "/robots.txt") {
    const target = new URL(url.pathname + url.search, CANONICAL_ORIGIN);
    return new Response(null, {
      status: 301,
      headers: {
        Location: target.href,
        ...SECURITY_HEADERS,
      },
    });
  }

  if ((method === "GET" || method === "HEAD") && prefersMarkdown(request.headers.get("Accept"))) {
    const mdPath = markdownAssetPath(url.pathname);
    if (mdPath) {
      const mdUrl = new URL(mdPath, url);
      const mdResponse = await env.ASSETS.fetch(new Request(mdUrl, { method }));

      if (mdResponse.ok) {
        const headers = new Headers(mdResponse.headers);
        for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
          if (!headers.has(k)) headers.set(k, v);
        }
        headers.set("Content-Type", "text/markdown; charset=utf-8");
        headers.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
        appendVary(headers, "Accept");

        const canonicalPath = url.pathname.endsWith("/") || url.pathname === "/"
          ? url.pathname
          : `${url.pathname}/`;
        headers.set("Link", `<${new URL(canonicalPath, CANONICAL_ORIGIN).href}>; rel="canonical"`);

        if (method === "HEAD") {
          return new Response(null, { status: mdResponse.status, headers });
        }

        const body = await mdResponse.text();
        headers.set("X-Markdown-Tokens", String(estimateTokens(body)));
        return new Response(body, { status: mdResponse.status, headers });
      }
    }
  }

  const assetResponse = await env.ASSETS.fetch(request);
  const contentType = assetResponse.headers.get("Content-Type") || "";
  if (contentType.includes("text/html")) {
    const headers = new Headers(assetResponse.headers);
    appendVary(headers, "Accept");
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  }

  return assetResponse;
}
