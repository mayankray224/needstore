{
const $ = (i) => document.getElementById(i), view = $("view");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mem = {};
const load = (k, d) => { try { return JSON.parse(localStorage.getItem("gp." + k)) ?? mem[k] ?? d; } catch { return mem[k] ?? d; } };
const save = (k, v) => { mem[k] = v; try { localStorage.setItem("gp." + k, JSON.stringify(v)); } catch {} };
const toast = (t) => { $("toast").textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => ($("toast").textContent = ""), 3500); };
const copy = async (t, msg = "Copied") => { try { await navigator.clipboard.writeText(t); toast(msg); } catch { toast("Copying is blocked here. Select the text and copy it by hand."); } };

// Dates: local calendar days, Monday to Friday counted as business days (public holidays are not removed)
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const day = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const nice = (s) => day(s).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const today = () => iso(new Date());
const biz = (s, n) => { const d = day(s), st = Math.sign(n); let k = Math.abs(n); while (k) { d.setDate(d.getDate() + st); if (d.getDay() % 6) k--; } return iso(d); };
const bizBetween = (a, b) => { let n = 0; const d = day(a), e = day(b); while (d < e) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n++; } return n; };

const FIELDS = [["product", "Product name"], ["company", "Legal company name"], ["site", "Homepage link"], ["privacy", "Privacy policy link"], ["email", "Business email"], ["redirect", "Redirect URI (ask your developer)"], ["video", "Demo video link"]];
const BLANK = { product: "your product name", company: "your company name", site: "your homepage link", privacy: "your privacy policy link", email: "your business email", video: "your demo video link", what: "helps with (describe it in one sentence).", why: "(say what the user can do)." };
// Our own colour badges. Real brand logos are not copied here.
const TINT = ["#ffd23f", "#ff9a76", "#7fdcc9", "#f79ac0", "#c3a2f2", "#b8e06a"];
const logo = (n) => { const r = GP_GUIDES.findIndex((g) => g.name === n), h = r >= 0 ? r : [...n].reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7); return `<span class="lg" aria-hidden="true" style="background:${TINT[h % TINT.length]}">${esc([...n.trim()][0]?.toUpperCase() || "?")}</span>`; };
const EV = { official: "Official source", thirdparty: "Third-party source", estimate: "Our estimate", unverified: "Not confirmed" };
const all = () => [...GP_GUIDES, ...load("gen", [])];
const byId = (id) => all().find((g) => g.id === id);
const pathOf = (g) => g.paths.find((p) => p.id === load("path", {})[g.id]) || g.paths[0];
const on = (p) => (x) => !x.only || x.only.includes(p.id);
const waitText = (p) => !p.waitDays ? "No published time" : p.waitDays[1] === 0 ? "No review wait" : (p.waitDays[0] === p.waitDays[1] ? p.waitDays[0] : p.waitDays.join(" to ")) + " business days" + (p.openEnded ? ", or more" : "");
const SHORT = { official: "Official", thirdparty: "Third party", estimate: "Our estimate", unverified: "Not confirmed" };
const evid = (g, x) => { const s = g.sources[x.src], l = SHORT[x.ev]; return `<span class="ev ${x.ev}">${s ? `<a href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title)}">${l}<span class="vh">: ${esc(s.title)}</span></a>` : l}</span>`; };
// Long text shows its first sentence as the remark, with the rest one tap away. Short text is never hidden.
const brief = (t) => { t = String(t ?? "").trim(); if (t.length <= 170) return esc(t); const m = /^.{25,}?[.!?](?=\s|$)/s.exec(t), a = m ? m[0] : t, b = t.slice(a.length).trim(); return esc(a) + (b ? ` <details><summary>More</summary>${esc(b)}</details>` : ""); };
const has = (f) => !!load("me", {})[f];
const sentence = (t) => /[.!?]$/.test(t) ? t : t + ".";
const fill = (tpl, html) => { const me = load("me", {}); return tpl.split(/(\{\w+\})/).map((t) => { const k = /^\{(\w+)\}$/.exec(t)?.[1]; if (!k) return html ? esc(t) : t; const v = me[k] && (k === "what" || k === "why" ? sentence(me[k]) : me[k]); return v ? (html ? esc(v) : v) : html ? `<mark>${esc(BLANK[k] || k)}</mark>` : BLANK[k] || k; }).join("").replace(/([.!?])(<\/mark>)?\.(?=\s|$)/g, "$1$2"); };
const ticked = (g, i, r) => load("tick", {})[g.id + ":" + r.text] ?? (r.field ? has(r.field) : false);

function home(msg = "") {
  const max = Math.max(...all().flatMap((g) => g.paths.map((p) => p.waitDays?.[1] || 0)), 1);
  view.innerHTML = `<div class="hero"><div class="in"><h1>Know what each app will ask for, before you promise a launch date</h1>
  <p>Before users can connect Gmail or Instagram to your product, that company may need to approve you. See what to keep ready and how long to wait.</p>
  <form id="find"><input id="q" aria-label="App name or website" placeholder="Any app name or website" maxlength="100" autocomplete="off" list="known"><datalist id="known">${all().map((g) => `<option value="${esc(g.name)}">`).join("")}</datalist><button class="go">Get the guide</button></form>
  <p id="stat" role="status">${esc(msg)}</p></div></div>
  <div class="in sec"><h2>The wait depends on what you ask for</h2><p>Longest approval wait, in business days. The same app can be instant or take weeks.</p>
  <div class="waits">${all().map((g) => `<div class="app"><div class="nm">${logo(g.name)}<div><h3><a href="#${g.id}">${esc(g.name)}</a></h3><span class="small">${g.generated ? "Made by the agent" : "Checked with sources"}</span></div></div><div>${g.paths.map((p) => `<div class="lane"><span>${esc(p.name)}</span><span class="trk">${!p.waitDays ? `<i class="open"></i>` : p.waitDays[1] ? `<i class="${p.waitDays[1] >= max * .6 ? "top" : ""}" style="width:${(p.waitDays[1] / max) * 52}%"></i>` : ""}<b>${p.waitDays?.[1] ? "Up to " + p.waitDays[1] + (p.openEnded ? "+" : "") + " days" : waitText(p)}</b></span></div>`).join("")}</div></div>`).join("")}</div></div>`;
  $("find").onsubmit = (e) => { e.preventDefault(); search($("q").value.trim()); };
}

let busy = false, again = "";
async function search(q, fresh) {
  if (busy) return;
  const st = $("stat"), key = q.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");
  if (q.length < 2) { st.textContent = "Type an app name or website first."; return; }
  const hit = all().find((g) => { const n = g.name.toLowerCase(); return n === key || n.replace(/\s/g, "") + ".com" === key || (g.id === "notion" && key === "notion.so"); });
  if (hit && !fresh) { location.hash = hit.id; return; }
  busy = true; const t0 = Date.now(), btn = $("find").querySelector("button"); btn.disabled = true;
  const tick = setInterval(() => { if ($("stat")) $("stat").textContent = `Researching ${q} on the web. This can take a few minutes. ${Math.round((Date.now() - t0) / 1000)}s`; }, 500);
  let g, err;
  try { g = await research(q); } catch (e) { err = e?.message || "Something went wrong. Please try again."; if (e?.code === "not_granted") err = "Live research needs your permission. Search again and allow it."; if (e?.code === "rate_limited") err = "The research limit is reached for now. Please try again later."; if (e instanceof SyntaxError) err = "The agent's answer was not readable. Please try again."; }
  clearInterval(tick); busy = false;
  if (g) { save("gen", [...load("gen", []).filter((x) => x.id !== g.id), g]); if ((location.hash || "#home") === "#home") location.hash = g.id; else toast(g.name + " guide is ready on the Apps page"); }
  else if ($("stat")) { $("stat").textContent = err; if ($("find")) $("find").querySelector("button").disabled = false; }
}
async function research(q) {
  const sample = window.claude?.use ? await window.claude.use("sample") : null;
  if (sample) {
    if (!(await sample.limits()).webSearch) throw new Error("Web research is not available in this view.");
    const r = await sample(GP_PROMPT(q), { webSearch: true, modelTier: "default" });
    if (r.truncated) throw new Error("The guide came out too long. Please try again.");
    return GP_CHECK(GP_PARSE(r.text), (r.sources || []).map((s) => s.url), today());
  }
  if (window.claude) throw new Error("Sign in to Claude to research a new app. The ready guides work without it.");
  const r = await fetch("api/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ app: q }) });
  const j = await r.json().catch(() => ({ error: "Live research is not available here." }));
  if (!r.ok) throw new Error(j.error); return j;
}

const asText = (g, p) => [`${g.name}: ${p.name}`, g.summary, "", `Difficulty: ${p.difficulty}`, `Your team's work: ${p.workHours.join(" to ")} hours (estimate)`, `Approval wait: ${waitText(p)}. ${p.waitNote}`, "", "KEEP READY", ...g.ready.filter(on(p)).map((r) => `- ${r.text} [${EV[r.ev]}]`), "", "STEPS", ...g.steps.filter(on(p)).map((s, i) => `${i + 1}. (${s.who === "agent" ? "AI can do" : "You do"}) ${s.text}. ${s.detail} [${EV[s.ev]}]`), "", "WHAT CAN BLOCK YOU", ...g.blockers.filter(on(p)).map((b) => `- ${b.problem}. ${b.fix} [${EV[b.ev]}]`), "", "NOT CONFIRMED", ...g.unknown.map((u) => "- " + u), "", "SOURCES", ...Object.values(g.sources).map((s) => `- ${s.title}: ${s.url}`), "", `Checked ${nice(g.checked)}`].join("\n");
const agentText = (g, p) => `Help me prepare a ${g.name} OAuth app for: ${p.name}.\nDo only these tasks. Do not log in, submit forms, or handle passwords or secrets.\n\n${g.steps.filter(on(p)).filter((s) => s.who === "agent").map((s, i) => `${i + 1}. ${s.text}. ${s.detail}`).join("\n")}\n\nOfficial pages to read first:\n${Object.values(g.sources).map((s) => "- " + s.url).join("\n")}\n\nTell me what you could not confirm.`;

function guide(g) {
  const p = pathOf(g), f = on(p), rd = g.ready.filter(f), n = rd.filter((r, i) => ticked(g, i, r)).length;
  view.innerHTML = `<div class="hero"><div class="in"><h1 class="nm">${logo(g.name)}${esc(g.name)}</h1><p>${brief(g.summary)}</p><div class="paths" role="group" aria-label="What do you need?">${g.paths.map((x) => `<button data-p="${esc(x.id)}" aria-pressed="${x === p}">${esc(x.name)}</button>`).join("")}</div><p>${brief(p.plain)}</p></div></div>
  <div class="in">${g.generated ? `<div class="note"><b>An AI agent wrote this guide.</b> <span>Nobody has reviewed it. ${g.downgraded ? `Our check lowered the trust label on ${g.downgraded} claim${g.downgraded > 1 ? "s" : ""} because the source did not hold up.` : "Every cited page was really opened or found during its research."} Open the sources before you commit to a date.</span>${g.warn ? `<p style="margin-top:8px"><b>Missing:</b> it found no information about approval for outside customers. Do not plan a customer launch from this guide.</p>` : ""}<div class="row"><button id="redo">Research this app again</button></div></div>` : ""}
  <section class="sec"><h2>What to keep ready</h2><p class="small" id="cnt">${n} of ${rd.length} ready. Items you filled in under <a href="#details">My details</a> tick themselves.</p>
  <table class="rd"><thead><tr><th>Ready</th><th>What you need</th><th>Source</th></tr></thead><tbody>${rd.map((r, i) => `<tr><td><input type="checkbox" id="t${i}" data-t="${esc(r.text)}" ${ticked(g, i, r) ? "checked" : ""}></td><td><label for="t${i}">${esc(r.text)}</label></td><td>${evid(g, r)}</td></tr>`).join("") || `<tr><td></td><td>The agent found nothing listed for this option. Check the source below.</td><td></td></tr>`}</tbody></table></section>
  <section class="sec"><h2>Time to launch</h2><table><thead><tr><th>What</th><th>Answer</th><th>Remark</th></tr></thead><tbody>
  <tr><td>Approval wait</td><td><b>${esc(waitText(p))}</b></td><td>${brief(p.waitNote)} ${evid(g, p)}${p.quote ? `<p class="small" style="margin-top:4px">Their words: "${esc(p.quote)}"</p>` : ""}</td></tr>
  <tr><td>Your team's work</td><td><b>${p.workHours.join(" to ")} hours</b></td><td>About ${Math.ceil(p.workHours[1] / 6)} working day${p.workHours[1] > 6 ? "s" : ""} at most. ${evid(g, { ev: "estimate" })}</td></tr>
  <tr><td>Difficulty</td><td><b>${p.difficulty}</b></td><td>${{ Easy: "Safe to include in the first launch.", Medium: "Start early and name one owner.", Hard: "Launch with smaller access first, if you can." }[p.difficulty]} ${evid(g, { ev: "estimate" })}</td></tr></tbody></table>
  <div class="when"><label for="ld"><b>When do you want to launch?</b></label><input type="date" id="ld" value="${esc(load("launch", ""))}"><p id="plan" role="status"></p></div></section>
  <section class="sec"><h2>What to do, and who does it</h2><table class="st"><thead><tr><th>Step</th><th>Who</th><th>Remark</th></tr></thead><tbody>${g.steps.filter(f).map((s, i) => `<tr><td><b>${i + 1}. ${esc(s.text)}</b></td><td class="who ${s.who}">${s.who === "agent" ? "AI" : "You"}</td><td>${brief(s.detail)} ${evid(g, s)}</td></tr>`).join("")}</tbody></table>${g.steps.filter(f).some((s) => s.who === "agent") ? `<div class="row"><button id="ag">Copy the AI steps for my agent</button></div>` : ""}</section>
  ${g.blockers.filter(f).length ? `<section class="sec"><h2>What can block you</h2><table class="bl"><thead><tr><th>Problem</th><th>What to do</th></tr></thead><tbody>${g.blockers.filter(f).map((b) => `<tr><td><b>${esc(b.problem)}</b></td><td>${brief(b.fix)} ${evid(g, b)}</td></tr>`).join("")}</tbody></table></section>` : ""}
  ${g.answers.filter(f).length ? `<section class="sec"><h2>Form answers, already filled</h2><p>Built from <a href="#details">My details</a>. Read each one before you paste it.</p><table class="an"><thead><tr><th>Form field</th><th>Your answer</th><th>Copy</th></tr></thead><tbody>${g.answers.filter(f).map((a, i) => `<tr><td><b>${esc(a.label)}</b></td><td>${fill(a.tpl, 1)}</td><td><button data-a="${i}" aria-label="Copy ${esc(a.label)}">Copy</button></td></tr>`).join("")}</tbody></table></section>` : ""}
  <section class="sec"><h2>What we could not confirm</h2><table class="un"><thead><tr><th>No.</th><th>What is still open</th></tr></thead><tbody>${[...(g.unknown.length ? g.unknown : ["The agent listed nothing here. Treat that with care."]), g.generated ? "Nobody has tried this setup." : "We read the documents. We have not completed this setup ourselves yet."].map((u, i) => `<tr><td>${i + 1}</td><td>${brief(u)}</td></tr>`).join("")}</tbody></table><p class="small" style="margin-top:10px">Sources checked ${nice(g.checked)}</p></section>
  <div class="row"><button class="go" id="sent">I have applied, track it</button><button id="shr">${window.claude ? "Copy guide as text" : "Copy share link"}</button>${window.claude ? "" : `<button id="txt">Copy guide as text</button>`}</div></div>`;
  view.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => { save("path", { ...load("path", {}), [g.id]: b.dataset.p }); guide(g); view.querySelector("[aria-pressed=true]").focus(); }));
  view.querySelectorAll("[data-t]").forEach((c) => (c.onchange = () => { save("tick", { ...load("tick", {}), [g.id + ":" + c.dataset.t]: c.checked }); $("cnt").firstChild.data = `${view.querySelectorAll("[data-t]:checked").length} of ${rd.length} ready. Items you filled in under `; }));
  const as = g.answers.filter(f); view.querySelectorAll("[data-a]").forEach((b) => (b.onclick = () => copy(fill(as[b.dataset.a].tpl))));
  const plan = () => { const d = $("ld").value; save("launch", d); $("plan").textContent = !d ? "Pick a date to see your apply-by date." : planFor(p, d); }; $("ld").oninput = plan; plan();
  if ($("ag")) $("ag").onclick = () => copy(agentText(g, p), "AI steps copied");
  const txt = () => copy(asText(g, p), "Guide copied"); if ($("txt")) $("txt").onclick = txt;
  $("shr").onclick = window.claude ? txt : async () => copy(location.href.split("#")[0] + "#" + (g.generated ? "g=" + (await pack(g)) : g.id), "Link copied");
  if ($("redo")) $("redo").onclick = () => { again = g.name; if (location.hash === "#home") route(); else location.hash = "home"; };
  $("sent").onclick = () => { const s = today(); save("track", [{ id: String(Date.now()), app: g.name, path: p.name, sent: s, chase: biz(s, p.waitDays?.[1] || 10), published: !!p.waitDays?.[1], status: "waiting", note: "" }, ...load("track", [])]); location.hash = "tracker"; };
}
function planFor(p, d) {
  if (!p.waitDays) return "There is no published review time, so no safe apply-by date exists. Do not promise this launch until you are approved.";
  const work = Math.ceil(p.workHours[1] / 6), by = p.waitDays[1] ? biz(d, -p.waitDays[1]) : d, start = biz(by, -work);
  const more = p.openEnded ? " Allow extra time for the security assessment." : "";
  if (start < today()) return p.waitDays[1] ? `This is tight. You would need to apply by ${nice(by)} and start work by ${nice(start)}. Move the launch, or choose smaller access.${more}` : `This is tight. Start work now.`;
  return (p.waitDays[1] ? `Apply by ${nice(by)}. Start work by ${nice(start)}.` : `Start work by ${nice(start)}.`) + more;
}

function details() {
  const me = load("me", {});
  view.innerHTML = `<div class="hero"><div class="in"><h1>Fill it once, use it in every form</h1><p>Every company asks for the same things. Enter them here and each guide fills its answers and ticks its checklist.</p></div></div>
  <div class="in"><form class="d">${FIELDS.map(([k, l]) => `<div><label for="f-${k}">${l}</label><input id="f-${k}" data-f="${k}" value="${esc(me[k])}" autocomplete="off"></div>`).join("")}
  <div class="w"><label for="f-what">What does your product do? Start with a verb.</label><textarea id="f-what" data-f="what" rows="2" placeholder="helps sales teams reply to customer emails faster.">${esc(me.what)}</textarea></div>
  <div class="w"><label for="f-why">Why do you need access to the user's account? Finish the sentence: "so that..."</label><textarea id="f-why" data-f="why" rows="2" placeholder="the user can send an approved reply without leaving the product.">${esc(me.why)}</textarea></div>
  <div class="chk w"><input type="checkbox" id="f-logo" data-f="logo" ${me.logo ? "checked" : ""}><label for="f-logo">Our app logo is ready</label></div></form>
  <p class="small" style="margin-top:22px">Saved as you type, in this browser only. Never enter passwords, client secrets or API keys.</p><div class="row"><a href="#home">Choose an app</a><button id="clr">Clear my details</button></div></div>`;
  view.querySelector("form").onsubmit = (e) => e.preventDefault();
  view.querySelectorAll("[data-f]").forEach((i) => (i.oninput = () => save("me", { ...load("me", {}), [i.dataset.f]: i.type === "checkbox" ? i.checked : i.value.trim() })));
  $("clr").onclick = () => { const old = load("me", {}); save("me", {}); details(); toast("Details cleared"); };
}

const ST = { waiting: "Waiting", asked: "They asked for something", approved: "Approved", rejected: "Rejected" };
function tracker() {
  const T = load("track", []), t = today();
  view.innerHTML = `<div class="hero"><div class="in"><h1>Approvals you are waiting for</h1><p>See how long each one has been pending and the day to follow up.</p></div></div><div class="in">
  ${T.length ? T.map((x) => { const live = x.status === "waiting", n = bizBetween(x.sent, t), late = (live && t >= x.chase) || x.status === "asked" || x.status === "rejected";
    const line = x.status === "approved" ? "Approved. You can launch this connection." : x.status === "asked" ? "They are waiting for you. Reply today." : x.status === "rejected" ? "Read the reason, fix it, then check the guide before you apply again." : t >= x.chase ? "Follow up today." : `Follow up on ${nice(x.chase)}.`;
    return `<article class="card ${late ? "late" : ""}"><h2 class="nm">${logo(x.app)}${esc(x.app)}</h2><p>${esc(x.path)}</p><p class="big">${x.status === "waiting" ? `${n} business day${n === 1 ? "" : "s"} waiting` : ST[x.status]}</p><p><b>${line}</b></p>${live && !x.published ? `<p class="small">No review time is published, so the follow-up date is our suggestion of 10 business days.</p>` : ""}
    <div class="g"><div><label for="s-${x.id}">Status</label><select id="s-${x.id}" data-i="${x.id}" data-k="status">${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${k === x.status ? "selected" : ""}>${v}</option>`).join("")}</select></div><div><label for="d-${x.id}">Applied on</label><input type="date" id="d-${x.id}" data-i="${x.id}" data-k="sent" max="${t}" value="${x.sent}"></div><div><label for="c-${x.id}">Follow up on</label><input type="date" id="c-${x.id}" data-i="${x.id}" data-k="chase" value="${x.chase}"></div></div>
    <div style="margin-top:12px"><label for="n-${x.id}">Notes</label><input id="n-${x.id}" data-i="${x.id}" data-k="note" value="${esc(x.note)}" placeholder="Case number, or what they asked for"></div>
    <div class="row">${live ? `<button data-c="${x.id}">Copy follow-up message</button>` : ""}<button data-r="${x.id}">Remove</button></div></article>`; }).join("") : `<section class="sec"><h2>Nothing pending yet</h2><p>Open an app guide and press "I have applied, track it" once you submit.</p><div class="row"><a href="#home">Choose an app</a></div></section>`}
  <p class="small" style="margin-top:22px">Business days are Monday to Friday. Public holidays are not removed. Saved in this browser only.</p></div>`;
  view.querySelectorAll("[data-k]").forEach((i) => (i.onchange = () => { if (!i.value && i.dataset.k !== "note") return tracker(); save("track", load("track", []).map((x) => { if (x.id !== i.dataset.i) return x; const y = { ...x, [i.dataset.k]: i.value }; if (i.dataset.k === "sent") y.chase = biz(i.value, bizBetween(x.sent, x.chase)); return y; })); if (i.dataset.k !== "note") tracker(); }));
  view.querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => { const x = load("track", []).find((y) => y.id === b.dataset.c); copy(`Hello,\n\nWe applied for ${x.app} access (${x.path}) for ${fill("{product}")} on ${nice(x.sent)}.${x.note ? ` Reference: ${x.note}.` : ""} Our launch depends on this review. Could you share the current status, and tell us if you need anything else from us?\n\nThank you,\n${fill("{company}")}`, "Message copied"); }));
  view.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { const old = load("track", []); save("track", old.filter((x) => x.id !== b.dataset.r)); tracker(); $("toast").innerHTML = `Removed. <button id="undo">Undo</button>`; $("undo").onclick = () => { save("track", old); tracker(); $("toast").textContent = ""; }; clearTimeout(toast.t); toast.t = setTimeout(() => ($("toast").textContent = ""), 6000); }));
}

// Generated guides travel inside their own link, so no database is needed to share one.
const b64 = (u) => btoa(Array.from(u, (c) => String.fromCharCode(c)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const pipe = async (data, s) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(s)).arrayBuffer());
const pack = async (g) => b64(await pipe(JSON.stringify(g), new CompressionStream("deflate-raw")));
const unpack = async (t) => JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), new DecompressionStream("deflate-raw"))));

async function route() {
  const h = location.hash.slice(1) || "home";
  if (h.startsWith("g=")) {
    try { const raw = await unpack(h.slice(2)); // a link is untrusted: rebuild it through the same checker
      const g = GP_CHECK({ ...raw, officialDomains: Object.values(raw.sources).filter((s) => [...raw.paths, ...raw.ready, ...raw.steps, ...raw.blockers].some((c) => c.ev === "official" && raw.sources[c.src] === s)).map((s) => new URL(s.url).host) }, Object.values(raw.sources).map((s) => s.url), /^\d{4}-\d\d-\d\d$/.test(raw.checked) ? raw.checked : today());
      g.downgraded = Number(raw.downgraded) || 0; save("gen", [...load("gen", []).filter((x) => x.id !== g.id), g]); location.replace("#" + g.id); }
    catch { home("This shared link is broken or incomplete. Ask for a new one."); } return;
  }
  document.querySelectorAll("nav a:not(.logo)").forEach((a) => (a.hash === "#" + h ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  const g = byId(h); if (g) guide(g); else if (h === "details") details(); else if (h === "tracker") tracker(); else { home(busy ? "Still researching." : ""); if (again) { const q = again; again = ""; $("q").value = q; search(q, true); } }
  scrollTo(0, 0);
}
addEventListener("hashchange", route); route();
}
