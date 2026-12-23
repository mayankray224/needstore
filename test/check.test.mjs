import test from "node:test"; import assert from "node:assert/strict"; import "../guides.js"; import { generate, generateGemini } from "../api/generate.js";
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
test("free route resolves source links, passes notes on, and falls back when the writer is busy", async () => {
  const calls = [], R = "https://vertexaisearch.cloud.google.com/grounding-api-redirect/";
  const fetchFn = async (u, o) => {
    if (u.startsWith(R)) return new Response(null, { status: 302, headers: { location: u.endsWith("1") ? "https://docs.demo.com/oauth" : "https://blog.other.com/x" } });
    calls.push(u); const b = JSON.parse(o.body);
    if (b.tools) return Response.json({ candidates: [{ content: { parts: [{ text: "notes" }] }, groundingMetadata: { groundingChunks: [{ web: { uri: R + "1", title: "demo.com" } }, { web: { uri: R + "2", title: "other.com" } }], groundingSupports: [{ segment: { text: "fact" }, groundingChunkIndices: [0] }], searchEntryPoint: { renderedContent: "<div>q</div>" } } }] });
    assert.ok(b.contents[0].parts[0].text.includes("1. demo.com https://docs.demo.com/oauth"));
    if (u.includes("3.8")) return new Response("busy", { status: 503 });
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(base) }] } }] });
  };
  const g = await generateGemini("Demo", { key: "x", fetchFn, today: "2026-12-23" });
  assert.equal(calls.length, 3); assert.equal(g.paths[0].ev, "official"); assert.equal(g.ready[1].ev, "unverified"); assert.equal(g.suggest, "<div>q</div>");
});
test("free route refuses to write a guide without sources", async () => {
  await assert.rejects(generateGemini("Demo", { key: "x", fetchFn: async () => Response.json({ candidates: [{ content: { parts: [{ text: "from memory" }] } }] }) }), /no sources/);
});
