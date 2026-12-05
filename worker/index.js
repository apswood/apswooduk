// Cloudflare Worker for Markdown content negotiation.
// Serves Hugo's pre-built index.md files when a client explicitly requests
// Accept: text/markdown, and passes all other requests to static assets.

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

export default {
  async fetch(request, env) {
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
  },
};
