// POST { app: "Slack" } -> a checked guide. Needs GEMINI_API_KEY (free tier works) or ANTHROPIC_API_KEY.
// Keys never reach the browser.
import "../prompt.js";
export const config = { maxDuration: 300 };
const hits = new Map();

export async function generate(app, { key, model = "claude-sonnet-5-6", fetchFn = fetch, today } = {}) {
  const messages = [{ role: "user", content: globalThis.GP_PROMPT(app) }];
  const urls = []; let text = "";
  for (let turn = 0; turn < 4; turn++) {
    const r = await fetchFn("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2026-10-21", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: 12000, messages, tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 6 }] })
    });
    if (!r.ok) { console.error("Model API", r.status, (await r.text()).slice(0, 300)); throw new Error("The research agent is unavailable right now. Please try again in a minute."); }
    const m = await r.json();
    for (const b of m.content) {
      if (b.type === "text") text += b.text;
      if (b.type === "web_search_tool_result" && Array.isArray(b.content)) for (const x of b.content) if (x.url) urls.push(x.url);
    }
    if (m.stop_reason !== "pause_turn") {
      if (m.stop_reason === "max_tokens") throw new Error("The guide came out too long. Please try again.");
      break;
    }
    messages.push({ role: "assistant", content: m.content });
  }
  return globalThis.GP_CHECK(globalThis.GP_PARSE(text), urls, today || new Date().toISOString().slice(0, 10));
}

// Free route, in two steps. Google's free tier allows Search only on gemini-2.5-flash-lite, so that model
// collects notes with sources, and a stronger free model turns the notes into a guide.
export async function generateGemini(app, { key, searchModel = "gemini-2.5-flash-lite", writeModel = "gemini-3.8-flash", fetchFn = fetch, today } = {}) {
  const call = async (model, prompt, extra) => {
    const r = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], ...extra })
    });
    if (!r.ok) { console.error("Gemini", model, r.status, (await r.text()).slice(0, 300)); const e = new Error(r.status === 429 ? "The free research limit is reached for now. Please try again later." : "The research agent is unavailable right now. Please try again in a minute."); e.status = r.status; throw e; }
    const c = (await r.json()).candidates?.[0];
    return { text: (c?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join(""), meta: c?.groundingMetadata || {} };
  };
  const found = await call(searchModel, globalThis.GP_RESEARCH(app), { tools: [{ google_search: {} }] });
  // Google returns redirect links. Read where each one points, without opening the target page.
  const chunks = found.meta.groundingChunks || [];
  const urls = await Promise.all(chunks.map(async (c) => {
    const u = c.web?.uri || "";
    try {
      if (new URL(u).host !== "vertexaisearch.cloud.google.com") return u;
      return (await fetchFn(u, { redirect: "manual", signal: AbortSignal.timeout(6000) })).headers.get("location") || "";
    } catch { return ""; }
  }));
  if (!urls.some(Boolean)) throw new Error("The agent found no sources for this app, so it did not write a guide.");
  const cited = (found.meta.groundingSupports || []).map((s) => `- ${s.segment?.text || ""} [sources ${(s.groundingChunkIndices || []).filter((i) => urls[i]).map((i) => i + 1).join(", ") || "none"}]`).join("\n");
  const notes = `${found.text}\n\nSTATEMENTS WITH SOURCES\n${cited}\n\nNUMBERED SOURCES\n${urls.map((u, i) => (u ? `${i + 1}. ${chunks[i].web?.title || ""} ${u}` : "")).filter(Boolean).join("\n")}`;
  const json = { generationConfig: { responseMimeType: "application/json" } }, prompt = globalThis.GP_PROMPT(app, notes);
  let out;
  try { out = await call(writeModel, prompt, json); }
  catch (e) { out = await call(searchModel, prompt, json); } // the stronger model is busy or over its limit
  const guide = globalThis.GP_CHECK(globalThis.GP_PARSE(out.text), urls.filter(Boolean), today || new Date().toISOString().slice(0, 10));
  const chips = found.meta.searchEntryPoint?.renderedContent; // Google asks apps to show these search suggestions
  if (typeof chips === "string" && chips.length < 30000) guide.suggest = chips;
  return guide;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  const app = String(req.body?.app || "").trim();
  if (app.length < 2 || app.length > 100) return res.status(400).json({ error: "Enter an app name or website." });
  const { GEMINI_API_KEY, ANTHROPIC_API_KEY, MODEL } = process.env;
  if (!GEMINI_API_KEY && !ANTHROPIC_API_KEY) return res.status(503).json({ error: "Live research is not set up on this site yet." });
  // Light protection for a demo: 6 guides per visitor per hour, per server instance.
  const ip = String(req.headers["x-forwarded-for"] || "local").split(",")[0], now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (recent.length >= 6) return res.status(429).json({ error: "That is 6 guides this hour. Please try again later." });
  hits.set(ip, [...recent, now]);
  try { res.status(200).json(GEMINI_API_KEY ? await generateGemini(app, { key: GEMINI_API_KEY }) : await generate(app, { key: ANTHROPIC_API_KEY, model: MODEL || undefined })); }
  catch (e) { console.error(e); res.status(502).json({ error: e instanceof SyntaxError ? "The agent's answer was not readable. Please try again." : e.message }); }
}
