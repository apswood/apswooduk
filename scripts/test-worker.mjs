import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import worker, { prefersMarkdown, markdownAssetPath, estimateTokens } from "../worker/index.js";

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
