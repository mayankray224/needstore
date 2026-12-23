// POST { app: "Slack" } -> a checked guide. Needs ANTHROPIC_API_KEY. The key never reaches the browser.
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

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  const app = String(req.body?.app || "").trim();
  if (app.length < 2 || app.length > 100) return res.status(400).json({ error: "Enter an app name or website." });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: "Live research is not set up on this site yet." });
  // Light protection for a demo: 6 guides per visitor per hour, per server instance.
  const ip = String(req.headers["x-forwarded-for"] || "local").split(",")[0], now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (recent.length >= 6) return res.status(429).json({ error: "That is 6 guides this hour. Please try again later." });
  hits.set(ip, [...recent, now]);
  try { res.status(200).json(await generate(app, { key: process.env.ANTHROPIC_API_KEY, model: process.env.MODEL || undefined })); }
  catch (e) { console.error(e); res.status(502).json({ error: e instanceof SyntaxError ? "The agent's answer was not readable. Please try again." : e.message }); }
}
