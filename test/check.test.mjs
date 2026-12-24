import test from "node:test"; import assert from "node:assert/strict"; import "../guides.js"; import { generate, generateGemini, facts } from "../api/generate.js";
const base = { name: "Demo", summary: "s", officialDomains: ["demo.com"], sources: { a: { title: "Docs", url: "https://docs.demo.com/oauth" }, b: { title: "Blog", url: "https://blog.other.com/x" }, c: { title: "Invented", url: "https://demo.com/never-found" } },
  paths: [{ id: "p", name: "P", plain: "", difficulty: "Easy", workHours: [1, 2], waitDays: [0, 0], waitNote: "", ev: "official", src: "a" }],
  ready: [{ text: "blog called official", ev: "official", src: "b" }, { text: "invented link", ev: "official", src: "c" }], steps: [], blockers: [], answers: [], unknown: [] };
const found = ["https://docs.demo.com/oauth/", "https://www.blog.other.com/x"];
test("false evidence labels are lowered", () => {
  const g = GP_CHECK(base, found, "2026-12-22");
  assert.equal(g.paths[0].ev, "official"); assert.equal(g.ready[0].ev, "thirdparty"); assert.equal(g.ready[1].ev, "unverified"); assert.equal(g.downgraded, 2);
});
test("javascript links are dropped", () => { const g = GP_CHECK({ ...base, sources: { a: { title: "x", url: "javascript:alert(1)" } } }, [], "2026-12-22"); assert.deepEqual(g.sources, {}); });
test("every ready-made claim that needs a source has one", () => { for (const g of GP_GUIDES) for (const c of [...g.paths, ...g.ready, ...g.steps, ...g.blockers]) { if (["official", "thirdparty"].includes(c.ev)) assert.ok(g.sources[c.src], g.id + ": " + (c.text || c.name || c.problem)); for (const o of c.only || []) assert.ok(g.paths.some((p) => p.id === o)); } });
test("server continues a paused search and returns a checked guide", async () => {
  let n = 0; const fetchFn = async (_, o) => { const b = JSON.parse(o.body); n++; if (n === 1) return Response.json({ stop_reason: "pause_turn", content: [{ type: "web_search_tool_result", content: found.map((url) => ({ url })) }] }); assert.equal(b.messages.length, 2); return Response.json({ stop_reason: "end_turn", content: [{ type: "text", text: "Here: " + JSON.stringify(base) }] }); };
  const g = await generate("Demo", { key: "x", fetchFn, today: "2026-12-22" }); assert.equal(n, 2); assert.equal(g.id, "x-demo"); assert.equal(g.downgraded, 2);
});
test("long text is never cut in the middle of a sentence", () => {
  const long = "This is one full sentence. ".repeat(30).trim(), huge = "This is one full sentence. ".repeat(300);
  const g = GP_CHECK({ ...base, summary: long, unknown: [huge, "word ".repeat(400)] }, found, "2026-12-22");
  assert.equal(g.summary, long); assert.ok(g.unknown[0].endsWith("sentence.")); assert.ok(g.unknown[1].endsWith("word..."));
});
const page = (t, extra = "") => new Response(`<title>${t}</title><main>${"OAuth review facts. ".repeat(60)}${extra}</main>`, { headers: { "content-type": "text/html" } });
const say = (o) => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] });
const lookupFn = async (h) => [{ address: h === "inside.demo.com" ? "10.0.0.5" : "93.184.216.34" }];
test("free route reads real pages, follows useful links and skips a retired model", async () => {
  const opened = []; let asked = 0;
  const fetchFn = async (u, o) => {
    if (u.includes("generativelanguage")) {
      if (u.includes("3.8")) return new Response("retired", { status: 404 });
      const p = JSON.parse(o.body).contents[0].parts[0].text;
      if (++asked === 1) return say({ urls: ["https://docs.demo.com/oauth", "https://docs.demo.com/gone", "https://inside.demo.com/x", "http://docs.demo.com/plain"] });
      assert.ok(p.includes("URL: https://docs.demo.com/app-review")); assert.ok(!p.includes("URL: https://docs.demo.com/gone"));
      const n = /SOURCE (\d+)\nURL: https:\/\/docs\.demo\.com\/oauth\n/.exec(p)[1]; // the page number to cite
      return say({ ...base, sources: { x: { title: "Invented", url: "https://demo.com/made-up" } }, paths: [{ ...base.paths[0], src: "s" + n, quote: "OAuth review facts. OAuth review facts." }], ready: [{ text: "no such page", ev: "official", src: "s99" }] });
    }
    opened.push(u);
    if (u.endsWith("/oauth")) return page("OAuth", '<a href="/app-review">App review</a><a href="https://evil.com/oauth-review">x</a>');
    if (u.endsWith("/app-review")) return page("App review");
    if (u.endsWith("/sitemap.xml")) return new Response("<urlset><loc>https://docs.demo.com/marketplace-submission</loc><loc>https://docs.demo.com/internal-apps/create</loc></urlset>", { headers: { "content-type": "application/xml" } });
    if (u.endsWith("/marketplace-submission")) return page("Submit");
    return new Response("no", { status: 404 });
  };
  const g = await generateGemini("Demo", { key: "x", fetchFn, lookupFn, pause: 1, today: "2026-12-24" });
  // no private address, no plain http and no other website is opened
  assert.ok(opened.every((u) => /^https:\/\/([a-z]+\.)?demo\.com\//.test(u) && !u.includes("inside.")));
  assert.deepEqual(opened.filter((u) => u.includes("//docs.")).sort(), ["app-review", "gone", "llms.txt", "marketplace-submission", "oauth", "sitemap.xml"].map((x) => "https://docs.demo.com/" + x));
  assert.equal(g.warn, true); assert.deepEqual(Object.values(g.sources), [{ title: "OAuth", url: "https://docs.demo.com/oauth" }]); // links come from the code, not the model
  assert.equal(g.paths[0].ev, "official"); assert.equal(g.ready[0].ev, "unverified");
});
test("free route refuses to write a guide when no page could be read", async () => {
  await assert.rejects(generateGemini("Demo", { key: "x", lookupFn, fetchFn: async (u) => u.includes("generativelanguage") ? say({ urls: ["https://docs.demo.com/gone"] }) : new Response("no", { status: 404 }) }), /could not open/);
});
test("a redirect to a private address is refused", async () => {
  await assert.rejects(generateGemini("Demo", { key: "x", lookupFn, fetchFn: async (u) => u.includes("generativelanguage") ? say({ urls: ["https://docs.demo.com/a"] }) : new Response(null, { status: 302, headers: { location: "https://inside.demo.com/x" } }) }), /could not open/);
});
test("busy models are tried again, then the visitor gets a clear message", async () => {
  let n = 0; const busy = async () => (n++, new Response("busy", { status: 503 }));
  await assert.rejects(generateGemini("Demo", { key: "x", lookupFn, pause: 1, fetchFn: busy }), /very busy/); assert.equal(n, 12);
});
test("out-of-date links still lead to the right pages through a split index", async () => {
  let asked = 0, prompt = "";
  const txt = (b) => new Response(b, { headers: { "content-type": "text/plain" } });
  const files = {
    "https://developers.demo.com/llms.txt": "- [Distribution](https://developers.demo.com/docs/distribute/llms.txt): 4 pages. Publish and review.\n- [Server OAuth](https://developers.demo.com/docs/internal-apps/llms.txt): 5 pages.\n- [Preview](https://developers.demo.com/intl/en/preview): See it.",
    "https://developers.demo.com/docs/distribute/llms.txt": "- [App review process](https://developers.demo.com/docs/distribute/app-review/): How review works."
  };
  const fetchFn = async (u, o) => {
    if (u.includes("generativelanguage")) { if (++asked === 1) return say({ site: "demo.com", urls: ["https://old.demo.com/docs/oauth"] }); prompt = JSON.parse(o.body).contents[0].parts[0].text; return say(base); }
    if (files[u]) return txt(files[u]);
    if (u.endsWith("/app-review/")) return page("App review");
    assert.ok(!u.includes("internal-apps") && !u.includes("/preview")); return new Response("no", { status: 404 });
  };
  await generateGemini("Demo", { key: "x", fetchFn, lookupFn, pause: 1, today: "2026-12-24" });
  assert.ok(prompt.includes("URL: https://developers.demo.com/docs/distribute/app-review/")); assert.ok(!prompt.includes("URL: https://developers.demo.com/llms.txt"));
});
test("code picks out the sentences a launch date depends on", () => {
  const f = facts("Welcome to our docs for developers. Until your app is listed on the Marketplace, you will be limited to 25 installs. Our team completes an initial review within 10 business days of submission. The API has a rate limit of 100 requests per second for all users. Private apps do not require review by our team, so any app can start.");
  assert.equal(f.length, 3); assert.match(f[0], /25 installs/);
});
test("the longest published wait is used for the calculator", () => {
  const g = GP_CHECK({ ...base, paths: [{ ...base.paths[0], waitDays: [1, 10], waitNote: "The first review takes 10 business days, and the full process takes up to 60 days." }] }, [base.sources.a.url], "2026-12-24");
  assert.deepEqual(g.paths[0].waitDays, [1, 43]);
});
test("no review is accepted only with the provider's own sentence", async () => {
  const run = async (quote) => { let n = 0; return generateGemini("Demo", { key: "x", lookupFn, pause: 1, today: "2026-12-24", fetchFn: async (u) => {
    if (u.includes("generativelanguage")) return ++n === 1 ? say({ urls: ["https://docs.demo.com/oauth"] }) : say({ ...base, paths: [{ ...base.paths[0], src: "s1", quote }] });
    return u.endsWith("/oauth") ? new Response(`<title>OAuth</title><main>${"How to create an app. ".repeat(40)} Unlisted apps can be installed without a review by our team.</main>`, { headers: { "content-type": "text/html" } }) : new Response("no", { status: 404 });
  } }); };
  const good = await run("Unlisted apps can be installed without a review by our team."); assert.deepEqual(good.paths[0].waitDays, [0, 0]); assert.equal(good.paths[0].ev, "official");
  for (const q of ["", "There is no review process for any app.", "How to create an app."]) { const bad = await run(q); assert.equal(bad.paths[0].waitDays, null); assert.equal(bad.paths[0].ev, "unverified"); assert.equal(bad.paths[0].quote, ""); }
});
