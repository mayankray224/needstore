// Local run: ANTHROPIC_API_KEY=... node server.mjs
import http from "node:http"; import { readFile } from "node:fs/promises"; import handler from "./api/generate.js";
const files = { "/": ["index.html", "text/html"], "/guides.js": ["guides.js", "text/javascript"], "/prompt.js": ["prompt.js", "text/javascript"], "/app.js": ["app.js", "text/javascript"] };
const port = process.env.PORT || 3000;
http.createServer(async (q, s) => {
  const path = q.url.split("?")[0];
  if (path === "/api/generate") {
    let b = ""; for await (const c of q) { b += c; if (b.length > 5000) break; }
    try { q.body = JSON.parse(b || "{}"); } catch { q.body = {}; }
    s.status = (n) => (s.statusCode = n, s); s.json = (o) => { s.setHeader("content-type", "application/json"); s.end(JSON.stringify(o)); };
    return handler(q, s);
  }
  const f = files[path]; if (!f) { s.statusCode = 404; return s.end("Not found"); }
  s.setHeader("content-type", f[1] + "; charset=utf-8"); s.end(await readFile(new URL(f[0], import.meta.url)));
}).listen(port, "127.0.0.1", () => console.log("http://localhost:" + port));
