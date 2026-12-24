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
const WORDS = [/oauth/i, /\breview|verif|approv/i, /publish|submi|distribut|marketplace|listing|production/i, /\binstall|unlisted|manage.?apps?\b|app.?config|test.?users?/i, /scope|permission|access/i, /polic|guideline|requirement|checklist/i, /create|register|quickstart|getting.?started/i];
const AVOID = /\blegal\b|privacy.policy|\btrust\b|\bintl\b|\bevents?\b|unfurl|\bagents?\b|\bthemes?\b|sandbox|legacy|deprecated|ratings|\bstatus\b|internal|server.to.server|changelog|release.?note|blog|\bnews|\bsdks?\b|webhook|\b(ja|jp|de|fr|es|zh|ko|pt|it|ru)([- ](jp|br|cn|tw|de|fr|es|mx))?\b|careers|\bapi reference|\bmethods?\b/i;
const words = (t) => decodeURIComponent(t.replace(/%(?![0-9a-f]{2})/gi, "")).replace(/[-_/.]+/g, " ");
const score = (t) => WORDS.reduce((n, w, i) => n + (w.test(t) ? [3, 3, 3, 2][i] || 1 : 0), 0) - (AVOID.test(t) ? 5 : 0);
// A guide needs both kinds of page: how to get approved, and how to create the app.
const APPROVAL = /\breview|verif|approv|publish|submi|distribut|marketplace|listing|polic|guideline|checklist/i;
// The sentences a launch date depends on: published times, limits before approval, and what needs no review.
const NUM = "(?:\\d[\\d,]*|two|three|five|ten)", WHO = "(?:installs?|installations?|accounts?|users?|workspaces?|customers?|teams?|sites?|shops?|stores?|organi[sz]ations?)";
const FACTS = [
  (t) => /\b\d+\s*(?:-|\u2013|to)?\s*\d*\s*(?:business |working |calendar )?(?:days?|weeks?|months?)\b/i.test(t) && /review|approv|feedback|submi|verif/i.test(t),
  (t) => new RegExp(`(?:up to|limit|maximum|at most|at least|no more than|capp?e?d?\\b|fewer than|only).{0,60}\\b${NUM}\\b.{0,50}\\b${WHO}\\b|\\b${NUM}\\b[^.]{0,30}\\b${WHO}\\b.{0,50}(?:limit|until|maximum|before|cap)`, "i").test(t) && !/per (?:second|minute|hour|day)|rate limit/i.test(t),
  (t) => /\b(?:without|before|until|prior to|(?:not|n't) (?:need|require)|no)\b.{0,50}\b(?:reviewe?d?|approv(?:al|ed)|listed|verification|verified)\b/i.test(t) && /\bapps?\b|integration/i.test(t)
];
export const facts = (text) => [...new Set(text.split(/(?<=[.!?])\s+|\s[-*\u2022]\s/).map((x) => x.trim()).filter((x) => x.length > 24 && x.length < 420 && FACTS.some((f) => f(x))))].slice(0, 7);
const pageKey = (u) => u.replace(/[?#].*$/, "").replace(/(\/index)?\.(md|html?)$/, "").replace(/\/$/, "");
const isPrivate = (ip) => /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^(22[4-9]|2[3-5]\d)\./.test(ip) || (ip.includes(":") && !/^[23]/.test(ip));

// Opens a public https page. Every redirect is checked too, so a page can only lead to the public web.
async function open(url, accept, fetchFn, lookupFn) {
  let u = new URL(url);
  for (let hop = 0; hop < 4; hop++) {
    if (u.protocol !== "https:" || u.port || u.username || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(u.hostname)) return null;
    const ips = await lookupFn(u.hostname, { all: true });
    if (!ips.length || ips.some((i) => isPrivate(i.address))) return null;
    const r = await fetchFn(u.href, { redirect: "manual", signal: AbortSignal.timeout(6000), headers: { "user-agent": "Needstore/1.0 (+https://github.com/mayankray224/needstore)", accept: "text/html,text/markdown,text/plain,application/xml" } });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { u = new URL(r.headers.get("location"), u); continue; }
    return r.ok && accept.test(r.headers.get("content-type") || "") ? { u, body: (await r.text()).slice(0, 3e6) } : null;
  }
  return null;
}
const siteOf = (h) => h.split(".").slice(-2).join(".");
const sameSite = (l, site) => l.protocol === "https:" && (l.hostname === site || l.hostname.endsWith("." + site));
const plain = (t) => t.replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&(#39|#x27|rsquo|apos);/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const link = (href, label, base, out, parent = "") => { try { const l = new URL(href.replace(/&amp;/g, "&"), base); l.hash = ""; if (sameSite(l, siteOf(base.hostname))) { const own = words(l.pathname) + " " + label; out.push({ url: l.href, label, s: score(own + " " + parent), approval: APPROVAL.test(own) }); }; } catch {} };

async function openPage(url, fetchFn, lookupFn) {
  const p = await open(url, /text\/(html|markdown|plain)/, fetchFn, lookupFn); if (!p) return null;
  const body = p.body.replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, " "), main = /<(main|article)\b[\s\S]*<\/\1>/i.exec(body)?.[0], text = plain(main && plain(main).length > 600 ? main : body), links = [];
  for (const m of body.matchAll(/<a\b[^>]*href=["']([^"'#]+)[^>]*>([\s\S]*?)<\/a>/gi)) link(m[1], plain(m[2]), p.u, links);
  return { url: p.u.href, thin: text.length < 400, title: plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(p.body)?.[1] || p.u.hostname).slice(0, 120), text, links };
}
// A documentation site's own index (llms.txt or sitemap.xml) lists its real pages, so nothing has to be guessed.
async function siteIndex(host, fetchFn, lookupFn) {
  const out = [], get = (u) => open(u, /text|xml/, fetchFn, lookupFn).catch(() => null), docs = /^(docs?|dev|developers?|api|learn|support|help|marketplace)\b/.test(host);
  const list = (f, into, parent) => { if (f && !/^\s*</.test(f.body)) for (const m of f.body.matchAll(/\[([^\]]*)\]\(([^)\s]+)\)(.*)/g)) link(m[2], m[1] + " " + m[3], f.u, into, parent); };
  const [llms, map] = await Promise.all([get(`https://${host}/llms.txt`), docs ? get(`https://${host}/sitemap.xml`) : null]);
  const top = []; list(llms, top);
  // Large sites split the index: the first file only points to more llms.txt files. Open the most relevant ones.
  const more = top.filter((l) => /\/llms\.txt$/.test(l.url) && l.s > 0).sort((a, b) => b.s - a.s).slice(0, 6);
  out.push(...top); (await Promise.all(more.map((l) => get(l.url)))).forEach((f, i) => list(f, out, more[i].label.split(" ").slice(0, 4).join(" ")));
  if (map) {
    const locs = (b) => [...b.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1]);
    let all = locs(map.body);
    if (/<sitemapindex/i.test(map.body)) all = (await Promise.all(all.filter((u) => !/blog|news|product|help|customer/i.test(u)).slice(0, 4).map(get))).flatMap((x) => (x ? locs(x.body) : []));
    for (const u of all) link(u, "", map.u, out);
  }
  return out.filter((l) => !/\/llms[^/]*\.txt$|\.(json|ya?ml|xml|pdf|zip)$/.test(l.url));
}

export async function generateGemini(app, { key, models = MODELS, fetchFn = fetch, lookupFn = lookup, today, pause = 4000, budget = 280e3 } = {}) {
  const start = Date.now(), left = () => budget - (Date.now() - start), log = (...m) => console.log("needstore", Math.round((Date.now() - start) / 1000) + "s", ...m);
  // Free models are often busy. A busy one is skipped at once, a slow one gets company after `wait`, and the first good answer wins.
  let last;
  const race = (prompt, list, limit, wait) => new Promise((resolve) => {
    const stop = new AbortController(); let i = 0, active = 0, done = false;
    const busy = new Set(), one = async (model) => {
      try {
        if (busy.has(model)) await new Promise((ok) => setTimeout(ok, pause)); // a second try after a short rest
        const r = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST", signal: AbortSignal.any([stop.signal, AbortSignal.timeout(Math.max(1000, Math.min(limit, left())))]), headers: { "x-goog-api-key": key, "content-type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "low" } } })
        });
        if (r.ok) {
          const t = ((await r.json()).candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("");
          const out = globalThis.GP_PARSE(t); if (!done) log(model, "answered"); return out;
        }
        last = r.status; busy.add(model); log(model, r.status, (await r.text()).replace(/\s+/g, " ").slice(0, 160));
      } catch (e) { if (!done) log(model, e.name, String(e.message).slice(0, 120)); } // too slow, or an unreadable answer
      return null;
    };
    const next = () => {
      if (done || i >= list.length || left() < 8000) { if (!active && !done) { done = true; resolve(null); } return; }
      active++; const timer = setTimeout(next, wait);
      one(list[i++]).then((out) => { clearTimeout(timer); active--; if (done) return; if (out) { done = true; stop.abort(); resolve(out); } else next(); });
    };
    next();
  });
  const ask = async (prompt, list, limit, wait) => {
    for (let round = 0; round < 3; round++) {
      const out = await race(prompt, list, limit, wait); if (out) return out;
      if (left() < 20000) break;
      await new Promise((ok) => setTimeout(ok, pause * (round + 1)));
    }
    throw new Error(last === 429 ? "The free research limit is reached for now. Please try again later." : "Google's free AI models are very busy right now. Please try again in a few minutes. The ready guides still work.");
  };
  const plan = await ask(globalThis.GP_PAGES(app), [...models].reverse(), 20e3, 5000);
  if (plan.error) throw new Error(String(plan.error).slice(0, 200));
  const seen = new Set(), pages = [], links = new Map();
  const keep = (l) => { const k = pageKey(l.url), old = links.get(k); if (l.s > 0 && (!old || l.s > old.s)) links.set(k, l); };
  const read = async (list) => {
    const fresh = list.filter((u) => typeof u === "string" && !seen.has(pageKey(u)) && seen.add(pageKey(u)));
    for (const p of await Promise.all(fresh.map((u) => openPage(u, fetchFn, lookupFn).catch(() => null)))) if (p) {
      seen.add(pageKey(p.url)); if (!p.thin && !pages.some((x) => pageKey(x.url) === pageKey(p.url))) pages.push(p); p.links.forEach(keep);
    }
  };
  const best = (approval, n) => [...links].filter(([k, l]) => !seen.has(k) && l.approval === approval).map(([, l]) => l).sort((a, b) => b.s - a.s || a.url.length - b.url.length).slice(0, n).map((l) => l.url);
  const first = (plan.urls || []).filter((u) => /^https:\/\//.test(u)).slice(0, 12);
  const named = first.map((u) => { try { return new URL(u).hostname; } catch { return ""; } }).filter(Boolean);
  // Remembered links go out of date, so the usual homes of developer documentation are tried as well.
  const typed = /^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:\/|$)/i.exec(app)?.[1].toLowerCase();
  const sites = [...new Set([typed, plan.site, ...named].filter((h) => typeof h === "string" && h.includes(".")).map((h) => siteOf(h.replace(/^https?:\/\/|\/.*$/g, ""))))].slice(0, 2);
  const hosts = [...new Set([...sites.flatMap((s) => ["developers." + s, "developer." + s, "docs." + s, s]), ...named.filter((h) => /doc|dev|api|support|help|learn|marketplace/.test(h))])].slice(0, 12);
  const [index] = await Promise.all([Promise.all(hosts.map((h) => siteIndex(h, fetchFn, lookupFn).catch(() => []))), read(first)]);
  index.flat().forEach(keep);
  log("asked", first.join(" ").slice(0, 900)); log("index", hosts.map((h, i) => h + ":" + index[i].length).join(" "), "useful", links.size);
  await read([...best(true, 6), ...best(false, 6)]);
  await read([...best(true, 3), ...best(false, 3)]);
  log("read", pages.length, "pages", pages.map((p) => p.url).join(" ").slice(0, 1500));
  if (!pages.length) throw new Error("Needstore could not open this provider's documentation, so it did not write a guide. Try the app's website address.");
  pages.forEach((p) => { p.facts = facts(p.text); });
  const rank = (p) => Math.min(8, p.facts.length * 2) - (/^(docs?|dev|developers?|api|learn)\b/.test(new URL(p.url).hostname) ? 0 : 3) + Math.max(links.get(pageKey(p.url))?.s || 0, score(words(new URL(p.url).pathname) + " " + p.title));
  const isApproval = (p) => APPROVAL.test(words(new URL(p.url).pathname) + " " + p.title), sorted = pages.sort((a, b) => rank(b) - rank(a));
  const chosen = new Set([...sorted.filter(isApproval).slice(0, 6), ...sorted.filter((p) => !isApproval(p)).slice(0, 6)]), top = [...chosen, ...sorted.filter((p) => !chosen.has(p))].slice(0, 12);
  log("key sentences", top.map((p) => p.facts.length).join(" "), "sent to the writer", top.map((p) => p.url).join(" ").slice(0, 1200));
  const notes = "Needstore opened these pages just now. No other page was read. If they do not answer something, list it in unknown.\n\nKEY SENTENCES. Code copied these from the pages because they give times, limits or review rules. Use every one that applies to an ordinary OAuth app for customers, and never contradict them.\n" + top.flatMap((p, i) => p.facts.map((f) => `[SOURCE ${i + 1}] ${f}`)).slice(0, 40).join("\n") + "\n\n" + top.map((p, i) => `SOURCE ${i + 1}\nURL: ${p.url}\nTITLE: ${p.title}\nTEXT: ${p.text.slice(0, 9000)}`).join("\n\n");
  const raw = await ask(globalThis.GP_PROMPT(app, notes), [...models.slice(0, 2), ...models], 90e3, 20e3);
  // The model cites pages by number only. The addresses and titles come from this code, so they cannot be miscopied or invented.
  const used = new Set();
  for (const k of ["paths", "ready", "steps", "blockers"]) for (const c of Array.isArray(raw[k]) ? raw[k] : []) {
    const n = /^\D*(\d+)$/.exec(String(c?.src ?? ""))?.[1]; if (n && top[n - 1]) { c.src = "s" + +n; used.add(+n); } else if (c) delete c.src;
  }
  // A wait, or "no review", counts only if the provider's own sentence says so. A page that is silent is not proof.
  const flat = (t) => String(t ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  for (const p of Array.isArray(raw.paths) ? raw.paths : []) {
    const q = flat(p?.quote), at = q.length > 19 && /review|approv|verif|immediate|without|install|listed|listing|publish|distribut|test user/.test(q) ? [+String(p.src || "").slice(1) - 1, ...top.keys()].find((i) => top[i] && flat(top[i].text).includes(q)) ?? -1 : -1; // the cited page first
    if (at >= 0) { p.src = "s" + (at + 1); used.add(at + 1); }
    else if (p) { delete p.quote; if (p.waitDays) { p.waitDays = null; p.ev = "unverified"; p.waitNote = "The pages we read do not say whether a review is needed or how long it takes. Ask the provider before you promise a date."; p.plain = "The pages we read do not confirm the approval rules for this option."; if (p.difficulty === "Easy") p.difficulty = "Medium"; if (/review|approv|immediate/i.test(raw.summary)) raw.summary = "Register an OAuth app with this provider. Its approval rules for customers are not fully confirmed."; } }
  }
  raw.sources = Object.fromEntries([...used].sort((a, b) => a - b).map((n) => ["s" + n, { title: top[n - 1].title, url: top[n - 1].url }]));
  return globalThis.GP_CHECK(raw, top.map((p) => p.url), today || new Date().toISOString().slice(0, 10));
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
