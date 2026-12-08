import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import worker, { prefersMarkdown, markdownAssetPath, estimateTokens, classifyRequest, TRAFFIC_CATEGORIES } from "../worker/index.js";

test("prefersMarkdown parses Accept headers and quality values", () => {
  assert.equal(prefersMarkdown("text/markdown"), true);
  assert.equal(prefersMarkdown("text/markdown, text/html;q=0.9"), true);
  assert.equal(prefersMarkdown("text/html;q=0.8, text/markdown;q=0.9"), true);
  assert.equal(prefersMarkdown("text/markdown, text/html"), true);
  assert.equal(prefersMarkdown("text/html, text/markdown;q=0.5"), false);
  assert.equal(prefersMarkdown("text/html,application/xhtml+xml,*/*;q=0.8"), false);
  assert.equal(prefersMarkdown("*/*"), false);
  assert.equal(prefersMarkdown("text/markdown;q=0"), false);
  assert.equal(prefersMarkdown(""), false);
  assert.equal(prefersMarkdown(null), false);
});

test("markdownAssetPath maps page routes and skips static files", () => {
  assert.equal(markdownAssetPath("/"), "/index.md");
  assert.equal(markdownAssetPath("/about"), "/about/index.md");
  assert.equal(markdownAssetPath("/about/"), "/about/index.md");
  assert.equal(markdownAssetPath("/experience/ai-policy/"), "/experience/ai-policy/index.md");
  assert.equal(markdownAssetPath("/experience/ai-policy/index.md"), "/experience/ai-policy/index.md");
  assert.equal(markdownAssetPath("/css/site.css"), null);
  assert.equal(markdownAssetPath("/favicon.svg"), null);
});

test("estimateTokens approximates token count", () => {
  assert.equal(estimateTokens(""), 0);
  assert.equal(estimateTokens("abcd"), 1);
  assert.equal(estimateTokens("abcde"), 2);
});

function mockEnv(files) {
  return {
    ASSETS: {
      async fetch(request) {
        const url = new URL(request.url);
        const entry = files[url.pathname];
        if (!entry) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/html" } });
        return new Response(request.method === "HEAD" ? null : entry.body, {
          status: 200,
          headers: { "Content-Type": entry.contentType },
        });
      },
    },
  };
}

test("worker serves Markdown with negotiation headers when Accept: text/markdown", async () => {
  const env = mockEnv({
    "/index.html": { body: "<h1>Home</h1>", contentType: "text/html; charset=utf-8" },
    "/index.md": { body: "# Andrew Wood\n", contentType: "text/markdown; charset=utf-8" },
  });

  const res = await worker.fetch(
    new Request("https://www.apswood.uk/", { headers: { Accept: "text/markdown" } }),
    env,
  );

  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Type"), "text/markdown; charset=utf-8");
  assert.equal(res.headers.get("Vary"), "Accept");
  assert.equal(res.headers.get("X-Markdown-Tokens"), String(estimateTokens("# Andrew Wood\n")));
  assert.equal(res.headers.get("Link"), '<https://www.apswood.uk/>; rel="canonical"');
  assert.equal(await res.text(), "# Andrew Wood\n");
});

test("worker serves HTML with Vary: Accept for normal browser requests", async () => {
  const env = mockEnv({
    "/about/": { body: "<h1>About</h1>", contentType: "text/html; charset=utf-8" },
    "/about/index.md": { body: "# About\n", contentType: "text/markdown; charset=utf-8" },
  });

  const res = await worker.fetch(
    new Request("https://www.apswood.uk/about/", { headers: { Accept: "text/html,application/xhtml+xml,*/*;q=0.8" } }),
    env,
  );

  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Type"), "text/html; charset=utf-8");
  assert.equal(res.headers.get("Vary"), "Accept");
  assert.equal(await res.text(), "<h1>About</h1>");
});

test("worker falls back to ASSETS when markdown file does not exist", async () => {
  const env = mockEnv({});

  const res = await worker.fetch(
    new Request("https://www.apswood.uk/missing/", { headers: { Accept: "text/markdown" } }),
    env,
  );

  assert.equal(res.status, 404);
  assert.equal(res.headers.get("Vary"), "Accept");
});

test("worker redirects secondary hostnames to https://www.apswood.uk except robots.txt", async () => {
  const env = mockEnv({
    "/robots.txt": { body: "User-agent: *\nAllow: /\n", contentType: "text/plain" },
  });

  for (const host of ["apswood.uk", "apswood.me.uk", "www.apswood.me.uk"]) {
    const res = await worker.fetch(new Request(`https://${host}/experience/?ref=cv`), env);
    assert.equal(res.status, 301);
    assert.equal(res.headers.get("Location"), "https://www.apswood.uk/experience/?ref=cv");
    assert.equal(res.headers.get("Strict-Transport-Security"), "max-age=31536000");
    assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
  }

  const robots = await worker.fetch(new Request("https://apswood.me.uk/robots.txt"), env);
  assert.equal(robots.status, 200);
});

test("worker serves HEAD requests for Markdown with security headers and empty body", async () => {
  const env = mockEnv({
    "/about/index.md": { body: "# About\n", contentType: "text/markdown; charset=utf-8" },
  });

  const res = await worker.fetch(
    new Request("https://www.apswood.uk/about/", { method: "HEAD", headers: { Accept: "text/markdown" } }),
    env,
  );

  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Type"), "text/markdown; charset=utf-8");
  assert.equal(res.headers.get("Content-Security-Policy"), "default-src 'none'; frame-ancestors 'none'");
  assert.equal(res.headers.get("Vary"), "Accept");
  assert.equal(res.headers.get("Link"), '<https://www.apswood.uk/about/>; rel="canonical"');
  assert.equal(await res.text(), "");
});

test("wrangler.jsonc enables Workers observability and traces", () => {
  const raw = fs.readFileSync(path.resolve(import.meta.dirname, "../wrangler.jsonc"), "utf8");
  const parsed = JSON.parse(raw.replace(/^\s*\/\/.*$/gm, ""));
  assert.equal(parsed.observability?.enabled, true);
  assert.equal(parsed.observability?.traces?.enabled, true);
});

// ---------------------------------------------------------------------------
// Traffic labelling (search, ai-crawler, other-bot, likely-human)
// ---------------------------------------------------------------------------

const UA = {
  chrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  safariIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  firefox: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  samsung: "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  cubot: "Mozilla/5.0 (Linux; Android 10; Cubot X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  googlebotMobile: "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  bingbot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36",
  duckduckbot: "DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)",
  applebot: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)",
  gptbot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)",
  chatgptUser: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
  claudebot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
  perplexity: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
  ccbot: "CCBot/2.0 (https://commoncrawl.org/faq/)",
  bytespider: "Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)",
  ahrefs: "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
  curl: "curl/8.5.0",
  python: "python-requests/2.32.3",
  headless: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
  facebook: "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
};

function req(ua, cf, init = {}) {
  const headers = new Headers(init.headers || {});
  if (ua !== undefined) headers.set("User-Agent", ua);
  const r = new Request(init.url || "https://www.apswood.uk/about/", { method: init.method || "GET", headers });
  if (cf) Object.defineProperty(r, "cf", { value: cf });
  return r;
}

test("classifyRequest labels ordinary browsers as likely-human", () => {
  for (const name of ["chrome", "safariIos", "firefox", "edge", "samsung", "cubot"]) {
    assert.equal(classifyRequest(req(UA[name])).category, "likely-human", name);
  }
});

test("classifyRequest labels search engines by user agent", () => {
  assert.deepEqual(
    ["googlebot", "googlebotMobile", "bingbot", "duckduckbot", "applebot"].map((n) => [n, classifyRequest(req(UA[n])).category]),
    [["googlebot", "search"], ["googlebotMobile", "search"], ["bingbot", "search"], ["duckduckbot", "search"], ["applebot", "search"]],
  );
  assert.equal(classifyRequest(req(UA.googlebot)).agent, "Googlebot");
  assert.equal(classifyRequest(req(UA.bingbot)).agent, "Bingbot");
});

test("classifyRequest labels AI crawlers and assistants by user agent", () => {
  const expected = { gptbot: "GPTBot", chatgptUser: "ChatGPT-User", claudebot: "ClaudeBot", perplexity: "PerplexityBot", ccbot: "CCBot", bytespider: "Bytespider" };
  for (const [name, agent] of Object.entries(expected)) {
    const label = classifyRequest(req(UA[name]));
    assert.equal(label.category, "ai-crawler", name);
    assert.equal(label.agent, agent, name);
  }
});

test("classifyRequest labels tools, SEO crawlers, previews and empty user agents as other-bot", () => {
  for (const name of ["ahrefs", "curl", "python", "headless", "facebook"]) {
    assert.equal(classifyRequest(req(UA[name])).category, "other-bot", name);
  }
  assert.equal(classifyRequest(req(undefined)).category, "other-bot");
  assert.equal(classifyRequest(req("SomeClient/1.0")).category, "other-bot");
});

test("classifyRequest prefers Cloudflare's verified bot category over the user agent", () => {
  assert.equal(classifyRequest(req(UA.chrome, { verifiedBotCategory: "Search Engine Crawler" })).category, "search");
  assert.equal(classifyRequest(req(UA.chrome, { verifiedBotCategory: "AI Crawler" })).category, "ai-crawler");
  assert.equal(classifyRequest(req(UA.chrome, { verifiedBotCategory: "AI Search" })).category, "ai-crawler");
  assert.equal(classifyRequest(req(UA.chrome, { verifiedBotCategory: "AI Assistant" })).category, "ai-crawler");
  assert.equal(classifyRequest(req(UA.chrome, { verifiedBotCategory: "Monitoring & Analytics" })).category, "other-bot");
  assert.equal(classifyRequest(req(UA.chrome, { verifiedBotCategory: "Page Preview" })).category, "other-bot");
  const g = classifyRequest(req(UA.googlebot, { verifiedBotCategory: "Search Engine Crawler" }));
  assert.deepEqual(g, { category: "search", agent: "Googlebot", verifiedCategory: "Search Engine Crawler", verified: true });
  // An unverified Googlebot user agent is still labelled search, but marked unverified so spoofers show up.
  assert.equal(classifyRequest(req(UA.googlebot, { verifiedBotCategory: "" })).verified, false);
  assert.equal(classifyRequest(req(UA.chrome, { botManagement: { verifiedBot: true } })).category, "other-bot");
});

test("classifyRequest only ever returns one of the four labels", () => {
  for (const ua of Object.values(UA)) assert.ok(TRAFFIC_CATEGORIES.includes(classifyRequest(req(ua)).category));
});

function trafficEnv(files, { throws = false } = {}) {
  const points = [];
  const env = mockEnv(files);
  env.TRAFFIC = {
    writeDataPoint(p) {
      if (throws) throw new Error("analytics down");
      points.push(p);
    },
  };
  return { env, points };
}

async function snapshot(res) {
  return { status: res.status, headers: [...res.headers.entries()].sort(), body: await res.text() };
}

test("worker writes one labelled data point per request in the documented field order", async () => {
  const { env, points } = trafficEnv({
    "/about/": { body: "<h1>About</h1>", contentType: "text/html; charset=utf-8" },
  });
  await worker.fetch(req(UA.gptbot, { country: "GB" }, { url: "https://www.apswood.uk/about/" }), env);
  assert.equal(points.length, 1);
  assert.deepEqual(points[0], {
    indexes: ["ai-crawler"],
    blobs: ["ai-crawler", "GPTBot", "", "/about/", "GET", "GB", "www.apswood.uk", UA.gptbot, "html"],
    doubles: [1, 200, 0],
  });

  await worker.fetch(req(UA.chrome, undefined, { url: "https://apswood.uk/cv/" }), env);
  assert.equal(points[1].blobs[0], "likely-human");
  assert.equal(points[1].blobs[8], "redirect");
  assert.equal(points[1].doubles[1], 301);

  await worker.fetch(req(UA.claudebot, undefined, { url: "https://www.apswood.uk/missing/", headers: { Accept: "text/markdown" } }), env);
  assert.equal(points[2].blobs[0], "ai-crawler");
  assert.equal(points[2].doubles[1], 404);
});

test("labelling never changes the response, even when Analytics Engine fails or is missing", async () => {
  const files = {
    "/about/": { body: "<h1>About</h1>", contentType: "text/html; charset=utf-8" },
    "/about/index.md": { body: "# About\n", contentType: "text/markdown; charset=utf-8" },
  };
  const cases = [
    () => req(UA.chrome, undefined, { url: "https://www.apswood.uk/about/" }),
    () => req(UA.googlebot, { verifiedBotCategory: "Search Engine Crawler" }, { url: "https://www.apswood.uk/about/" }),
    () => req(UA.gptbot, undefined, { url: "https://www.apswood.uk/about/", headers: { Accept: "text/markdown" } }),
    () => req(UA.curl, undefined, { url: "https://apswood.me.uk/about/" }),
    () => req(undefined, undefined, { url: "https://www.apswood.uk/nope/" }),
  ];
  for (const make of cases) {
    const plain = await snapshot(await worker.fetch(make(), mockEnv(files)));
    const ok = trafficEnv(files);
    const labelled = await snapshot(await worker.fetch(make(), ok.env));
    const broken = await snapshot(await worker.fetch(make(), trafficEnv(files, { throws: true }).env));
    assert.deepEqual(labelled, plain);
    assert.deepEqual(broken, plain);
    assert.equal(ok.points.length, 1);
  }
});

test("wrangler.jsonc binds the TRAFFIC Analytics Engine dataset", () => {
  const raw = fs.readFileSync(path.resolve(import.meta.dirname, "../wrangler.jsonc"), "utf8");
  const parsed = JSON.parse(raw.replace(/^\s*\/\/.*$/gm, ""));
  const ds = (parsed.analytics_engine_datasets || []).find((d) => d.binding === "TRAFFIC");
  assert.ok(ds, "TRAFFIC binding missing");
  assert.equal(ds.dataset, "apswooduk_traffic");
});
