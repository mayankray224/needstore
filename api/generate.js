// POST { app: "Slack" } -> a checked guide. Needs GEMINI_API_KEY (free tier works) or ANTHROPIC_API_KEY.
// Keys never reach the browser.
import "../prompt.js";
import { lookup } from "node:dns/promises";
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

// Free route. The model names the provider's likely documentation pages, this code opens and reads them,
// and the model writes the guide only from what was read. A page that did not load can never be a source.
const MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const WORDS = [/oauth/i, /review|verif|approv/i, /publish|submi|distribut|marketplace|listing|production/i, /scope|permission|access/i, /polic|guideline|requirement|checklist/i, /create|register|quickstart|getting.?started/i];
const score = (t) => WORDS.reduce((n, w, i) => n + (w.test(t) ? (i < 3 ? 3 : 1) : 0), 0);
const isPrivate = (ip) => /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^(22[4-9]|2[3-5]\d)\./.test(ip) || (ip.includes(":") && !/^[23]/.test(ip));

async function openPage(url, fetchFn, lookupFn) {
  let u = new URL(url);
  for (let hop = 0; hop < 4; hop++) { // check every redirect too, so a page can only lead to the public web
    if (u.protocol !== "https:" || u.port || u.username || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(u.hostname)) return null;
    const ips = await lookupFn(u.hostname, { all: true });
    if (!ips.length || ips.some((i) => isPrivate(i.address))) return null;
    const r = await fetchFn(u.href, { redirect: "manual", signal: AbortSignal.timeout(6000), headers: { "user-agent": "Needstore/1.0 (+https://github.com/mayankray224/needstore)", accept: "text/html,text/markdown,text/plain" } });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { u = new URL(r.headers.get("location"), u); continue; }
    if (!r.ok || !/text\/(html|markdown|plain)/.test(r.headers.get("content-type") || "")) return null;
    const html = (await r.text()).slice(0, 2e6);
    const clean = (t) => t.replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, " ");
    const plain = (t) => t.replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&(#39|#x27|rsquo|apos);/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
    const body = clean(html), main = /<(main|article)\b[\s\S]*<\/\1>/i.exec(body)?.[0], text = plain(main && plain(main).length > 600 ? main : body);
    const site = u.hostname.split(".").slice(-2).join("."), links = [];
    for (const m of body.matchAll(/<a\b[^>]*href=["']([^"'#]+)[^>]*>([\s\S]*?)<\/a>/gi)) {
      try { const l = new URL(m[1].replace(/&amp;/g, "&"), u); l.hash = ""; if (l.protocol === "https:" && (l.hostname === site || l.hostname.endsWith("." + site))) links.push({ url: l.href, s: score(l.pathname.replace(/[-_/]/g, " ") + " " + plain(m[2])) }); } catch {}
    }
    return text.length < 400 ? { url: u.href, thin: true, links } : { url: u.href, title: plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || u.hostname).slice(0, 120), text, links };
  }
  return null;
}

export async function generateGemini(app, { key, models = MODELS, fetchFn = fetch, lookupFn = lookup, today, pause = 4000, budget = 280e3 } = {}) {
  const start = Date.now(), left = () => budget - (Date.now() - start), log = (...m) => console.log("needstore", Math.round((Date.now() - start) / 1000) + "s", ...m);
  // Free models are often busy. Try each one with a time limit, then go round again after a short pause.
  const ask = async (prompt, list, limit) => {
    let last;
    for (let round = 0; round < 3; round++) {
      for (const model of list) {
        if (left() < 8000) break;
        const body = { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "low" } } };
        try {
          const r = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method: "POST", signal: AbortSignal.timeout(Math.min(limit, left())), headers: { "x-goog-api-key": key, "content-type": "application/json" }, body: JSON.stringify(body)
          });
          if (r.ok) {
            const t = ((await r.json()).candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("");
            const out = globalThis.GP_PARSE(t); log(model, "answered"); return out;
          }
          last = r.status; log(model, r.status, (await r.text()).slice(0, 300));
        } catch (e) { log(model, e.name, String(e.message).slice(0, 120)); } // too slow, or an unreadable answer
      }
      if (left() < 20000) break;
      await new Promise((ok) => setTimeout(ok, pause * (round + 1)));
    }
    throw new Error(last === 429 ? "The free research limit is reached for now. Please try again later." : "Google's free AI models are very busy right now. Please try again in a few minutes. The ready guides still work.");
  };
  const plan = await ask(globalThis.GP_PAGES(app), [...models].reverse(), 25e3); // a small fast model is enough here
  if (plan.error) throw new Error(String(plan.error).slice(0, 200));
  const seen = new Set(), pages = [], links = new Map();
  const read = async (list) => { for (const p of await Promise.all(list.filter((u) => typeof u === "string" && !seen.has(u) && seen.add(u)).map((u) => openPage(u, fetchFn, lookupFn).catch(() => null)))) if (p) { seen.add(p.url); if (!p.thin && !pages.some((x) => x.url === p.url)) pages.push(p); for (const l of p.links) if (l.s > 2) links.set(l.url, Math.max(l.s, links.get(l.url) || 0)); } };
  const best = (n) => [...links].filter(([u]) => !seen.has(u)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([u]) => u);
  await read((plan.urls || []).slice(0, 12));
  await read(best(8));
  await read(best(4));
  log("read", pages.length, "pages");
  if (!pages.length) throw new Error("Needstore could not open this provider's documentation, so it did not write a guide. Try the app's website address.");
  const top = pages.sort((a, b) => score(b.url + " " + b.title) - score(a.url + " " + a.title)).slice(0, 9);
  const notes = "Needstore opened these pages just now. No other page was read. If they do not answer something, list it in unknown.\n\n" + top.map((p, i) => `SOURCE ${i + 1}\nURL: ${p.url}\nTITLE: ${p.title}\nTEXT: ${p.text.slice(0, 9000)}`).join("\n\n");
  return globalThis.GP_CHECK(await ask(globalThis.GP_PROMPT(app, notes), models, 80e3), top.map((p) => p.url), today || new Date().toISOString().slice(0, 10));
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
