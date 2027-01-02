/* DCF UNN admin: premium shell + the sections added in Phase 20/21. Talks to the real backend; nothing here is sample data. */
(function () {
  const D = window.DCF = { tabs: {}, ctx: null };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const IC = { home: "M3 11l9-8 9 8M5 10v10h14V10", users: "M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8M22 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8",
    eye: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8M12 15a3 3 0 100-6 3 3 0 000 6", grid: "M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z", crown: "M2 18l2-11 5 5 3-8 3 8 5-5 2 11zM2 21h20",
    cal: "M3 5h18v16H3zM3 10h18M8 2v6M16 2v6", check: "M9 12l2 2 4-4M12 22a10 10 0 110-20 10 10 0 010 20", chat: "M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z", phone: "M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8.1 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.8.7a2 2 0 011.7 2z",
    mega: "M3 11v2a1 1 0 001 1h3l8 5V5L7 10H4a1 1 0 00-1 1zM19 8a5 5 0 010 8", chart: "M3 3v18h18M7 15l4-4 3 3 5-6", bell: "M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0", lock: "M5 11h14v10H5zM8 11V7a4 4 0 018 0v4", gear: "M12 15a3 3 0 100-6 3 3 0 000 6M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z",
    search: "M21 21l-4.3-4.3M11 18a7 7 0 100-14 7 7 0 000 14", menu: "M3 6h18M3 12h18M3 18h18", plus: "M12 5v14M5 12h14", img: "M3 3h18v18H3zM8.5 10a1.5 1.5 0 100-3 1.5 1.5 0 000 3M21 15l-5-5L5 21", book: "M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5zM4 19.5V22h16", heart: "M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 000-7.8", cap: "M22 10L12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5", star: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z", mic: "M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3zM19 10v2a7 7 0 01-14 0v-2M12 19v4" };
  const ico = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n] || IC.grid}"/></svg>`;
  const NAV = [["Overview", "overview", "home"], ["Members", "members", "users"], ["Visitors", "visitors", "eye"], ["Departments", "departments", "grid"], ["Leadership", "leadership", "crown"], ["Events & Programmes", "events", "cal"], ["Attendance", "attendance", "check"], ["Follow-up Centre", "followup", "chat"], ["AI Calling Centre", "calling", "phone"], ["Announcements", "announcements", "mega"], ["Reports & Analytics", "report", "chart"], ["Notifications", "notifications", "bell"], ["User Management", "users", "lock"], ["Settings", "settings", "gear"]];
  const MORE = [["Care (prayer & counselling)", "care", "heart"], ["Academic help", "academic", "cap"], ["Alumni", "alumni", "star"], ["Testimonies", "testimonies", "chat"], ["Gallery", "gallery", "img"], ["Sermons & resources", "sermons", "book"], ["Birthdays", "birthdays", "star"]];
  const TITLES = Object.fromEntries([...NAV, ...MORE, ["Registrations", "approvals"]].map((n) => [n[1], n[0]])); TITLES.approvals = "Announcements";

  // ---------- small builders
  const kpi = (label, value, sub = "", icon = "users", cls = "") => `<div class="card kpi ${cls}"><div class="ic">${ico(icon)}</div><div class="lbl">${esc(label)}</div><div class="val">${esc(value)}</div><div class="sub">${esc(sub)}</div></div>`;
  const empty = (title, text, icon = "grid") => `<div class="empty">${ico(icon)}<b>${esc(title)}</b><div>${esc(text)}</div></div>`;
  const pill = (t, c = "") => `<span class="pill ${c}">${esc(t)}</span>`;
  const head = (title, sub, actions = "") => `<div class="ph"><div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div><div>${actions}</div></div>`;
  const skeleton = () => `<div class="grid kpis">${'<div class="skel"></div>'.repeat(4)}</div><div class="grid two" style="margin-top:1rem">${'<div class="skel" style="height:220px"></div>'.repeat(2)}</div>`;
  const errBox = (m) => `<div class="banner"><div>${esc(m)}</div></div>`;
  const when = (iso) => iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }) : "";
  const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const PAL = ["#1d3f91", "#c9a227", "#4f6fbf", "#8aa0d6", "#0b1f4d", "#d9c27a", "#6c7a99"];
  const label = (k) => esc(String(k).replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));
  function stacked(weeks) {
    if (!weeks.length) return empty("No attendance yet", "Attendance appears here once a service is taken.", "check");
    const W = 560, H = 200, p = 28, mx = Math.max(1, ...weeks.map((w) => w.members + w.visitors)), bw = (W - p * 2) / weeks.length;
    return `<svg viewBox="0 0 ${W} ${H + 24}" style="width:100%;height:auto" role="img" aria-label="Attendance by week">${[0, .5, 1].map((f) => `<line x1="${p}" x2="${W - p}" y1="${H - f * (H - 20)}" y2="${H - f * (H - 20)}" stroke="#e3e8f2"/><text x="2" y="${H - f * (H - 20) + 4}" font-size="10" fill="#5d6b86">${Math.round(mx * f)}</text>`).join("")}
    ${weeks.map((w, i) => { const x = p + i * bw + bw * .18, ww = bw * .64, hm = w.members / mx * (H - 20), hv = w.visitors / mx * (H - 20);
      return `<rect x="${x}" y="${H - hm}" width="${ww}" height="${hm}" rx="3" fill="#1d3f91"><title>${esc(w.week)}: ${w.members} members</title></rect><rect x="${x}" y="${H - hm - hv}" width="${ww}" height="${hv}" rx="3" fill="#c9a227"><title>${esc(w.week)}: ${w.visitors} visitors</title></rect><text x="${x + ww / 2}" y="${H + 14}" font-size="9" text-anchor="middle" fill="#5d6b86">${esc(String(w.week).slice(5))}</text>`; }).join("")}</svg>
    <div class="chips" style="margin-top:.4rem"><span class="pill">Members</span><span class="pill gold">Visitors</span></div>`;
  }
  function donut(obj) {
    const e = Object.entries(obj).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); if (!e.length) return empty("Nothing yet", "Numbers appear when members register.", "grid");
    const tot = e.reduce((s, [, v]) => s + v, 0), R = 48, C = 2 * Math.PI * R; let off = 0;
    const arcs = e.map(([k, v], i) => { const len = v / tot * C, a = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${PAL[i % PAL.length]}" stroke-width="22" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"><title>${esc(k)}: ${v}</title></circle>`; off += len; return a; }).join("");
    return `<div style="display:flex;gap:1.2rem;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="Members by department">${arcs}<text x="70" y="68" text-anchor="middle" font-size="22" font-weight="700" fill="#0b1f4d">${tot}</text><text x="70" y="84" text-anchor="middle" font-size="9" fill="#5d6b86">members</text></svg>
    <div style="flex:1;min-width:150px">${e.slice(0, 7).map(([k, v], i) => `<div style="display:flex;gap:.5rem;align-items:center;font-size:.82rem;margin:.2rem 0"><i style="width:10px;height:10px;border-radius:3px;background:${PAL[i % PAL.length]};flex:none"></i><span style="flex:1">${esc(k)}</span><b>${v}</b></div>`).join("")}</div></div>`;
  }
  const bars = (o, none = "Nothing yet.") => { const e = Object.entries(o).sort((a, b) => b[1] - a[1]), m = Math.max(1, ...e.map((x) => x[1])); return e.length ? e.map(([k, v]) => `<div style="margin:.45rem 0"><div style="display:flex;justify-content:space-between;font-size:.82rem"><span>${label(k)}</span><b>${v}</b></div><div class="bar"><i style="width:${Math.max(3, v / m * 100)}%"></i></div></div>`).join("") : `<p class="msg">${none}</p>`; };

  // ---------- plumbing
  async function api(route, body) {
    const { data: { session } } = await D.ctx.sb.auth.getSession();
    const r = await fetch("/api/comms/" + route, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (session ? session.access_token : "") }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Something went wrong."); return j;
  }
  D.api = api; D.esc = esc;
  const canWrite = () => ["super_admin", "content_admin"].includes(D.ctx.role), isBoss = () => D.ctx.role === "super_admin";
  const V = () => D.ctx.V;
  const tabGuard = (name, fn) => async () => { const mine = D.ctx.tab(); try { await fn(); } catch (e) { if (D.ctx.tab() === mine) V().innerHTML = head(TITLES[name] || name) + errBox(e.message || "Could not load this page. Please try again."); } };
  const modal = (html) => { const m = document.createElement("div"); m.className = "modal"; m.innerHTML = `<div role="dialog" aria-modal="true">${html}<p style="text-align:right;margin:1rem 0 0"><button class="btn" data-x>Close</button></p></div>`; m.onclick = (e) => { if (e.target === m || e.target.dataset.x !== undefined) m.remove(); }; document.body.appendChild(m); return m; };

  // ---------- counts for the bell and the sidebar
  async function counts(pre) {
    const sb = D.ctx.sb, n = async (q) => { try { const r = await q; return r.count || 0; } catch (e) { return 0; } };
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const [pend, fail, camps] = await Promise.all([
      n(sb.from("members").select("id", { count: "exact", head: true }).eq("review_status", "pending")),
      n(sb.from("message_log").select("id", { count: "exact", head: true }).eq("status", "failed").gte("created_at", since)),
      n(sb.from("campaigns").select("id", { count: "exact", head: true }).eq("status", "pending_approval"))]);
    let stats = pre || {}; if (!pre) try { stats = await api("stats", {}); } catch (e) { }
    const items = [["Registrations waiting for approval", pend, "members"], ["Messages waiting for approval", camps, "announcements"], ["Failed messages (7 days)", fail, "announcements"]];
    if (stats.alumni) items.push(["Alumni waiting for approval", stats.alumni.pending || 0, "alumni"], ["Open mentor requests", stats.alumni.open_mentor_requests || 0, "alumni"]);
    if (stats.care) items.push(["New prayer / counselling requests", (stats.care.by_status || {}).new || 0, "care"]);
    if (stats.academic) items.push(["New academic help requests", (stats.academic.by_status || {}).new || 0, "academic"]);
    return items;
  }
  async function refreshBell() {
    try {
      const items = await counts(), tot = items.reduce((s, i) => s + i[1], 0); D.items = items;
      const b = document.getElementById("bellN"); if (b) { b.textContent = tot > 99 ? "99+" : tot; b.hidden = !tot; }
      const pop = document.getElementById("bellPop"); if (pop) pop.innerHTML = `<div class="hd">Needs your attention</div>` + (items.filter((i) => i[1]).map((i) => `<button data-go="${i[2]}">${esc(i[0])}<small>${i[1]}</small></button>`).join("") || `<div class="empty" style="padding:1rem">You are all caught up.</div>`) + `<button data-go="notifications" style="color:var(--royal)!important">Open notification centre</button>`;
      const dot = (t, v) => { const el = document.querySelector(`#tabs button[data-t="${t}"] .dot`); if (el) { el.textContent = v; el.hidden = !v; } };
      dot("members", items[0][1]); dot("announcements", items[1][1]); dot("notifications", tot);
    } catch (e) { }
  }

  // ---------- shell
  D.init = (ctx) => {
    D.ctx = ctx;
    const nav = document.getElementById("tabs"), dot = (t) => `<span class="dot" hidden></span>`;
    nav.innerHTML = NAV.map((n) => `<button data-t="${n[1]}">${ico(n[2])}<span>${esc(n[0])}</span>${dot()}</button>`).join("") + `<div class="grp">More modules</div>` + MORE.map((n) => `<button data-t="${n[1]}">${ico(n[2])}<span>${esc(n[0])}</span></button>`).join("");
    const shell = document.getElementById("app"), q = document.getElementById("gs"), sp = document.getElementById("gsPop");
    document.getElementById("burger").onclick = () => shell.classList.toggle("open"); shell.querySelector(".scrim").onclick = () => shell.classList.remove("open");
    nav.addEventListener("click", () => shell.classList.remove("open"));
    const pops = ["bellPop", "quickPop", "mePop"].map((i) => document.getElementById(i));
    [["bellBtn", "bellPop"], ["quickBtn", "quickPop"], ["meBtn", "mePop"]].forEach(([b, p]) => document.getElementById(b).onclick = (e) => { e.stopPropagation(); const el = document.getElementById(p), was = el.hidden; pops.forEach((x) => x.hidden = true); el.hidden = !was; });
    document.addEventListener("click", (e) => { pops.forEach((x) => x.hidden = true); if (!e.target.closest(".search")) sp.hidden = true; const g = e.target.closest("[data-go]"); if (g) ctx.go(g.dataset.go); });
    document.getElementById("quickPop").innerHTML = `<div class="hd">Quick actions</div>` + [["New announcement", "announcements"], ["Take attendance", "attendance"], ["Add an event", "events"], ["Schedule calls", "calling"], ["Review registrations", "members"]].map((a) => `<button data-go="${a[1]}">${esc(a[0])}</button>`).join("");
    document.getElementById("mePop").innerHTML = `<button data-go="settings">Settings</button><button id="mePw">Change my password</button><button id="meOut">Sign out</button>`;
    document.getElementById("mePw").onclick = () => document.getElementById("chpw").click(); document.getElementById("meOut").onclick = () => document.getElementById("out").click();
    const clock = () => { const d = new Date(); document.getElementById("clk").innerHTML = `<b>${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })}</b>${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos" })}`; };
    clock(); setInterval(clock, 20000);
    let t; q.oninput = () => { clearTimeout(t); t = setTimeout(search, 250); };
    async function search() {
      const s = q.value.trim().replace(/[%,()]/g, " ").trim(); if (s.length < 2) { sp.hidden = true; return; }
      const nav2 = [...NAV, ...MORE].filter((n) => n[0].toLowerCase().includes(s.toLowerCase())).slice(0, 3);
      const { data } = await ctx.sb.from("members").select("id,full_name,department,level").or(`full_name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%,department.ilike.%${s}%`).limit(6);
      sp.innerHTML = (nav2.length ? `<div class="hd">Go to</div>` + nav2.map((n) => `<button data-go="${n[1]}">${ico(n[2]).replace("<svg", '<svg width="16" height="16" style="stroke:currentColor;fill:none;stroke-width:1.8"')}${esc(n[0])}</button>`).join("") : "") +
        `<div class="hd">Members</div>` + ((data || []).map((m) => `<button data-find="${esc(m.full_name)}"><span class="av" style="width:1.8rem;height:1.8rem;border-radius:50%;background:#eef2fb;color:var(--royal);display:grid;place-items:center;font-size:.7rem">${esc(initials(m.full_name))}</span>${esc(m.full_name)}<small>${esc(m.department || "")}</small></button>`).join("") || `<div class="empty" style="padding:.8rem">No members found.</div>`);
      sp.hidden = false;
    }
    sp.onclick = (e) => { const f = e.target.closest("[data-find]"); if (!f) return; sp.hidden = true; ctx.go("members"); D.pendingFind = f.dataset.find; };
    refreshBell(); setInterval(refreshBell, 120000);
  };
  D.setActive = (t) => {
    document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
    const tt = document.getElementById("pageTitle"); if (tt) tt.textContent = TITLES[t] || "Dashboard";
    clearInterval(D.live); window.scrollTo(0, 0);
  };
  const GROUP = { approvals: "announcements", messages: "announcements" };
  D.allowed = (t) => { t = GROUP[t] || t; const m = D.ctx && D.ctx.modules; return D.ctx.role === "super_admin" || !Array.isArray(m) || m.includes(t) || t === "overview" && m.length === 0; };
  D.firstAllowed = () => [...NAV, ...MORE].map((n) => n[1]).find((t) => D.allowed(t)) || "overview";
  D.who = (email, role) => { document.querySelectorAll("#tabs button[data-t]").forEach((b) => { b.hidden = !D.allowed(b.dataset.t); }); const g = document.querySelector("#tabs .grp"); if (g) g.hidden = !MORE.some((n) => D.allowed(n[1])); const w = document.getElementById("meName"); if (w) w.innerHTML = `${esc(email)}<small>${esc(String(role).replace("_", " "))}</small>`; const a = document.getElementById("meAv"); if (a) a.textContent = initials(email.split("@")[0].replace(/[._]/g, " ")); };
  D.afterRender = () => { if (D.pendingFind) { const q = D.pendingFind.toLowerCase(); D.pendingFind = null; setTimeout(() => { document.querySelectorAll("#view .row").forEach((r) => { r.style.display = r.textContent.toLowerCase().includes(q) ? "" : "none"; }); }, 50); } };

  // ---------- Overview
  D.tabs.overview = tabGuard("overview", async () => {
    V().innerHTML = head("Overview", "Live numbers from the fellowship database.") + skeleton();
    const sb = D.ctx.sb, mine = D.ctx.tab();
    const [j, recent, msgs, call, st] = await Promise.all([api("stats", {}), sb.from("members").select("full_name,department,level,review_status,created_at").order("created_at", { ascending: false }).limit(6),
      sb.from("message_log").select("channel,status,category,created_at").order("created_at", { ascending: false }).limit(6), api("calling", { action: "overview" }).catch(() => null), api("team", { action: "status" }).catch(() => null)]);
    if (D.ctx.tab() !== mine) return;
    const mm = j.members, at = j.attendance.weeks, wk = at[at.length - 1] || { members: 0, visitors: 0 }, items = await counts(j); D.items = items;
    const need = items.filter((i) => i[1]);
    const chip = (n, ok) => `<span class="pill ${ok ? "ok" : "grey"}">${esc(n)}: ${ok ? "connected" : "not connected"}</span>`;
    let h = head("Overview", "Live numbers from the fellowship database.", `<span class="pill grey" id="upd">Updated ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })}</span>`) +
      `<div class="grid kpis">${kpi("Registered members", mm.total, `${mm.joined_last_30_days} joined in 30 days`, "users")}${kpi("Waiting for approval", mm.by_review.pending || 0, "Registrations to review", "check", (mm.by_review.pending || 0) ? "gold" : "")}${kpi("Last service", wk.members + wk.visitors, `${wk.members} members, ${wk.visitors} visitors`, "check")}${kpi("Upcoming events", j.events.upcoming, `${j.events.registrations} sign-ups`, "cal")}${kpi("Alumni listed", j.alumni.approved, `${j.alumni.pending} waiting, ${j.alumni.open_mentor_requests} mentor requests`, "star", "gold")}${call ? kpi("Calls (30 days)", call.calls_30_days, `${call.consented} members agreed to calls`, "phone") : ""}</div>
      <div class="grid two" style="margin-top:1rem"><div class="card"><h3>Attendance, last 8 weeks</h3>${stacked(at)}</div><div class="card"><h3>Members by fellowship department</h3>${donut(mm.by_department)}</div></div>
      <div class="grid two" style="margin-top:1rem"><div class="card"><h3>Needs your attention</h3>${need.length ? need.map((i) => `<div class="act"><div style="flex:1">${esc(i[0])}</div><b>${i[1]}</b><button class="btn sm ghost" data-go="${i[2]}">Open</button></div>`).join("") : empty("All caught up", "Nothing is waiting for you.", "check")}</div>
      <div class="card"><h3>Members by level</h3>${bars(mm.by_level)}</div></div>
      <div class="grid two" style="margin-top:1rem"><div class="card"><h3>Newest registrations <button class="btn sm ghost" data-go="members">All members</button></h3>${(recent.data || []).map((m) => `<div class="act"><div class="av">${esc(initials(m.full_name))}</div><div style="flex:1"><b>${esc(m.full_name)}</b><div class="msg" style="margin:0;font-size:.8rem">${esc(m.department || "")}${m.level ? " · " + esc(m.level) + "L" : ""}</div></div>${pill(m.review_status, m.review_status === "approved" ? "ok" : m.review_status === "pending" ? "warn" : "grey")}</div>`).join("") || empty("No registrations yet", "New sign-ups will show here.", "users")}</div>
      <div class="card"><h3>Recent messages <button class="btn sm ghost" data-go="announcements">Messages</button></h3>${(msgs.data || []).map((m) => `<div class="act"><div style="flex:1"><b>${label(m.category || "message")}</b><div class="msg" style="margin:0;font-size:.8rem">${esc(m.channel)} · ${esc(when(m.created_at))}</div></div>${pill(m.status, ["sent", "delivered", "read"].includes(m.status) ? "ok" : m.status === "failed" ? "bad" : "grey")}</div>`).join("") || empty("No messages yet", "Sent messages are listed here.", "chat")}</div></div>`;
    if (st) h += `<div class="card" style="margin-top:1rem"><h3>Connections</h3><div class="chips">${chip("Email", st.email)}${chip("SMS", st.sms)}${chip("WhatsApp", st.whatsapp)}${chip("Voice calls", st.voice)}${chip("Daily job protected", st.cron_protected)}</div></div>`;
    if (j.care) h += `<div class="grid two" style="margin-top:1rem"><div class="card"><h3>Prayer and counselling (counts only)</h3>${bars(j.care.by_status)}</div><div class="card"><h3>Academic help by faculty (counts only)</h3>${bars(j.academic.by_faculty)}</div></div>`;
    if (j.role === "super_admin") h += `<div class="card" style="margin-top:1rem"><h3>Download a backup</h3><p class="msg">Spreadsheet files (CSV) for Excel or Google Sheets. Private prayer, counselling and academic requests are never included. They contain personal details, so keep them safe.</p><div class="chips">${["members", "attendance", "events", "event_registrations", "testimonies", "alumni"].map((t) => `<button class="btn sm ghost" data-dl="${t}">${t.replace("_", " ")}</button>`).join("")}</div></div>`;
    V().innerHTML = h; D.live = setInterval(() => { if (D.ctx.tab() === "overview" && !document.hidden) D.tabs.overview(); }, 60000);
  });

  // ---------- Visitors
  D.tabs.visitors = tabGuard("visitors", async () => {
    V().innerHTML = head("Visitors", "People who checked in without being registered members.") + skeleton();
    const { data, error } = await D.ctx.sb.from("attendance").select("id,visitor_name,visitor_phone,visitor_email,created_at,sessions(kind,session_date)").is("member_id", null).order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    const by = {}; data.forEach((v) => { const k = String(v.visitor_phone || v.visitor_name).replace(/\D/g, "") || v.visitor_name; (by[k] = by[k] || []).push(v); });
    const people = Object.values(by).map((a) => ({ ...a[0], visits: a.length })).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const month = data.filter((v) => Date.now() - new Date(v.created_at) < 30 * 864e5).length, back = people.filter((p) => p.visits > 1).length;
    const draw = (f) => { const rows = people.filter((p) => !f || (p.visitor_name + " " + (p.visitor_phone || "") + " " + (p.visitor_email || "")).toLowerCase().includes(f)); document.getElementById("vt").innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Visits</th><th>Last visit</th></tr></thead><tbody>${rows.map((p) => `<tr><td><b>${esc(p.visitor_name)}</b></td><td>${esc(p.visitor_phone || "")}</td><td>${esc(p.visitor_email || "")}</td><td>${p.visits > 1 ? pill(p.visits + " visits", "gold") : "1"}</td><td>${esc(p.sessions ? p.sessions.kind + " · " + p.sessions.session_date : when(p.created_at))}</td></tr>`).join("")}</tbody></table>` : empty("No visitors found", f ? "Try a different search." : "Visitors appear here after they check in at a service.", "eye"); };
    V().innerHTML = head("Visitors", "People who checked in without being registered members.", `<input id="vf" placeholder="Search visitors" aria-label="Search visitors">`) + `<div class="grid kpis" style="margin-bottom:1rem">${kpi("People", people.length, "Different visitors on record", "eye")}${kpi("Check-ins, 30 days", month, "Visitor check-ins", "check")}${kpi("Came back", back, "Visited more than once", "heart", "gold")}</div><div class="card scroll" id="vt"></div>`;
    draw(""); document.getElementById("vf").oninput = (e) => draw(e.target.value.trim().toLowerCase());
  });

  // ---------- Departments
  D.tabs.departments = tabGuard("departments", async () => {
    V().innerHTML = head("Departments", "Members grouped by their fellowship department.") + skeleton();
    const { data, error } = await D.ctx.sb.from("members").select("id,full_name,department,level,phone,review_status").eq("review_status", "approved").order("full_name").limit(5000);
    if (error) throw new Error(error.message);
    const g = {}; data.forEach((m) => (g[m.department || "No department chosen"] = g[m.department || "No department chosen"] || []).push(m));
    const names = Object.keys(g).sort((a, b) => g[b].length - g[a].length), mx = Math.max(1, ...names.map((n) => g[n].length));
    V().innerHTML = head("Departments", `${names.length} departments · ${data.length} approved members`) + (names.length ? `<div class="grid two">${names.map((n) => `<div class="card"><h3>${esc(n)} ${pill(g[n].length + " members")}</h3><div class="bar"><i style="width:${g[n].length / mx * 100}%"></i></div><details style="margin-top:.7rem"><summary style="cursor:pointer;color:var(--royal);font-weight:600">View members</summary>${g[n].map((m) => `<div class="act"><div class="av">${esc(initials(m.full_name))}</div><div style="flex:1">${esc(m.full_name)}</div><small class="msg">${esc(m.level || "")}</small></div>`).join("")}</details></div>`).join("")}</div>` : `<div class="card">${empty("No approved members yet", "Approve registrations and departments will fill in.", "grid")}</div>`);
  });

  // ---------- Leadership
  D.tabs.leadership = tabGuard("leadership", async () => {
    V().innerHTML = head("Leadership", "The people who run the fellowship and what each can do.") + skeleton();
    const p = await api("team", { action: "people" });
    const RN = { super_admin: "Full control of everything", content_admin: "Edits content, writes messages", moderator: "Can view, cannot change" };
    V().innerHTML = head("Leadership", "The people who run the fellowship and what each can do.") + `<div class="grid two"><div class="card"><h3>Administrators ${pill(p.admins.length)}</h3>${p.admins.map((a) => `<div class="act"><div class="av">${esc(initials(a.email.split("@")[0]))}</div><div style="flex:1"><b>${esc(a.email)}</b><div class="msg" style="margin:0;font-size:.8rem">${esc(RN[a.role] || a.role)}</div></div>${pill(a.role.replace("_", " "), a.role === "super_admin" ? "gold" : "")}</div>`).join("")}</div>
      <div class="card"><h3>Care team ${pill(p.care_team.length)}</h3>${p.care_team.length ? p.care_team.map((c) => `<div class="act"><div class="av">${esc(initials(c.email.split("@")[0]))}</div><div style="flex:1">${esc(c.email)}</div>${pill(c.role)}</div>`).join("") : empty("No care team yet", "Add people in Care.", "heart")}</div>
      <div class="card"><h3>Faculty coordinators ${pill(p.coordinators.length)}</h3>${p.coordinators.length ? p.coordinators.map((c) => `<div class="act"><div class="av">${esc(initials(c.name || c.email))}</div><div style="flex:1"><b>${esc(c.name || c.email)}</b><div class="msg" style="margin:0;font-size:.8rem">${c.faculties} faculties</div></div>${pill(c.active ? "active" : "off", c.active ? "ok" : "grey")}</div>`).join("") : empty("No coordinators yet", "Add them in Academic help.", "cap")}</div></div>`;
  });

  // ---------- Notifications
  D.tabs.notifications = tabGuard("notifications", async () => {
    V().innerHTML = head("Notifications", "Everything that is waiting for someone to act.") + skeleton();
    await refreshBell(); const items = D.items || [], tot = items.reduce((s, i) => s + i[1], 0);
    V().innerHTML = head("Notifications", tot ? `${tot} things need attention.` : "You are all caught up.", `<button class="btn sm ghost" id="nr">Refresh</button>`) + `<div class="card">${items.map((i) => `<div class="act"><div class="av" style="${i[1] ? "background:#fde8e6;color:var(--bad)" : ""}">${i[1] || "✓"}</div><div style="flex:1">${esc(i[0])}</div><button class="btn sm ghost" data-go="${i[2]}">Open</button></div>`).join("")}</div>`;
    document.getElementById("nr").onclick = () => D.tabs.notifications();
    if (D.ctx.role !== "moderator") await siteNotices();
  });
  // Notices shown in the bell on the public website
  async function siteNotices() {
    const box = document.createElement("div"); box.style.cssText = "display:grid;gap:1rem;margin-top:1rem"; V().appendChild(box);
    const paint = async () => {
      let list = []; try { list = (await D.api("team", { action: "notif_list" })).notices || []; } catch (_) {}
      const now = Date.now(), live = list.filter((n) => new Date(n.expires_at).getTime() > now);
      box.innerHTML = `<div class="card"><h3>Send a notice to the website</h3><p class="msg">It appears in the bell on every page of the public site until it expires. Use it for short information people should see.</p>
        <label>Title<input id="nt" maxlength="80" placeholder="e.g. Exam week prayer"></label><label>Message<textarea id="nb" rows="3" maxlength="300" placeholder="Write the notice (up to 300 characters)"></textarea></label>
        <div class="bgrid"><label>Link (optional)<input id="nl" placeholder="/events or https://..."></label><label>Show for<select id="nd"><option value="3">3 days</option><option value="7" selected>7 days</option><option value="14">14 days</option><option value="30">30 days</option></select></label></div>
        <p><button class="btn" id="ns">Publish notice</button> <span class="msg" id="nm"></span></p></div>
        <div class="card"><h3>Live notices</h3>${live.length ? live.map((n) => `<div class="act"><div style="flex:1"><b>${esc(n.title)}</b><div class="msg">${esc(n.body)} · until ${esc(new Date(n.expires_at).toLocaleDateString("en-GB"))}</div></div><button class="btn sm ghost" data-rm="${esc(n.id)}">Remove</button></div>`).join("") : '<p class="msg">No live notices.</p>'}</div>`;
      box.querySelector("#ns").onclick = async (ev) => { const m = box.querySelector("#nm"), btn = ev.target; btn.disabled = true; m.textContent = "Publishing...";
        try { await D.api("team", { action: "notif_add", title: box.querySelector("#nt").value, body: box.querySelector("#nb").value, link: box.querySelector("#nl").value, days: box.querySelector("#nd").value }); await paint(); } catch (e) { m.textContent = e.message; btn.disabled = false; } };
      box.querySelectorAll("[data-rm]").forEach((b) => { b.onclick = async () => { if (!confirm("Remove this notice from the website?")) return; try { await D.api("team", { action: "notif_remove", id: b.dataset.rm }); await paint(); } catch (e) { alert(e.message); } }; });
    };
    await paint();
  }

  // ---------- Announcements (messages)
  D.tabs.announcements = async () => {
    const mode = D.annMode || "compose", seg = `<div class="seg" id="annSeg"><button data-m="compose" class="${mode === "compose" ? "on" : ""}">Compose & approve</button><button data-m="sent" class="${mode === "sent" ? "on" : ""}">Sent messages</button></div>`;
    V().innerHTML = head("Announcements", "Write messages to the fellowship, get them approved, and see what was sent.", seg) + `<div id="annBody"></div>`;
    document.getElementById("annSeg").onclick = (e) => { const m = e.target.dataset.m; if (m) { D.annMode = m; D.tabs.announcements(); } };
    const body = document.getElementById("annBody"), root = D.ctx.V; D.ctx.setV(body); try { await (mode === "sent" ? D.ctx.legacy.messages() : D.ctx.legacy.approvals()); } finally { D.ctx.setV(root); }
  };

  // ---------- Users
  const ALLM = [...NAV, ...MORE].filter((n) => n[1] !== "overview").map((n) => [n[0], n[1]]);
  D.tabs.users = tabGuard("users", async () => {
    V().innerHTML = head("User Management", "Who can sign in, and what they are allowed to do.") + skeleton();
    const p = await api("team", { action: "people" }), me = D.ctx.me;
    const sel = (a) => isBoss() && a.user_id !== me ? `<select data-role="${a.user_id}">${["super_admin", "content_admin", "moderator"].map((r) => `<option value="${r}" ${r === a.role ? "selected" : ""}>${r.replace("_", " ")}</option>`).join("")}</select> <button class="danger sm" data-rm="${a.user_id}">Remove</button>` : pill(a.role.replace("_", " "), a.role === "super_admin" ? "gold" : "");
    V().innerHTML = head("User Management", "Who can sign in, and what they are allowed to do.", isBoss() ? `<button class="btn" id="addAdm">Add a person</button>` : "") + `<div class="card scroll"><h3>Administrators</h3><table class="tbl"><thead><tr><th>Email</th><th>Role</th><th>Can open</th><th>Since</th></tr></thead><tbody>${p.admins.map((a) => `<tr><td><b>${esc(a.email)}</b>${a.user_id === me ? " " + pill("you", "ok") : ""}</td><td>${sel(a)}</td><td>${a.role === "super_admin" || !a.modules ? "Everything for the role" : a.modules.length + " of " + ALLM.length + " sections"}${isBoss() && a.role !== "super_admin" ? ` <button class="ghost sm" data-acc="${a.user_id}">Edit access</button>` : ""}</td><td>${esc(when(a.since))}</td></tr>`).join("")}</tbody></table>
      <div class="banner info" style="margin-top:1rem"><div><b>Roles.</b> Super admin: everything, including sending messages and managing people. Content admin: edits content and writes messages. Moderator: can look but cannot change anything. Faculty coordinators and the care team are managed in <a href="#" data-go="academic">Academic help</a> and <a href="#" data-go="care">Care</a>, and see only their own area.</div></div></div>
      <div class="grid two" style="margin-top:1rem"><div class="card"><h3>Faculty coordinators ${pill(p.coordinators.length)}</h3>${p.coordinators.map((c) => `<div class="act"><div style="flex:1">${esc(c.name || c.email)}<div class="msg" style="margin:0;font-size:.8rem">${esc(c.email)}</div></div>${pill(c.active ? "active" : "off", c.active ? "ok" : "grey")}</div>`).join("") || empty("None yet", "Add coordinators in Academic help.", "cap")}</div>
      <div class="card"><h3>Care team ${pill(p.care_team.length)}</h3>${p.care_team.map((c) => `<div class="act"><div style="flex:1">${esc(c.email)}</div>${pill(c.role)}</div>`).join("") || empty("None yet", "Add people in Care.", "heart")}</div></div>`;
    const root = V();
    root.onchange = async (e) => { const u = e.target.dataset.role; if (!u) return; try { await api("team", { action: "admin_role", user_id: u, role: e.target.value }); } catch (x) { alert(x.message); } D.tabs.users(); };
    const accessForm = (title, a, withEmail) => { const cur = a && Array.isArray(a.modules) ? a.modules : ALLM.map((m) => m[1]); const m = modal(`<h3>${title}</h3>${withEmail ? `<label>Email address<input id="aem" type="email" placeholder="name@example.com" required></label>` : `<p class="msg">${esc(a.email)}</p>`}<label>Role<select id="arole">${["content_admin", "moderator", "super_admin"].map((r) => `<option value="${r}" ${a && a.role === r ? "selected" : ""}>${r.replace("_", " ")}</option>`).join("")}</select></label><p class="msg">Tick the sections this person may open. (A super admin always has everything.)</p><div class="modgrid">${ALLM.map((x) => `<label class="ck"><input type="checkbox" data-mod="${x[1]}" ${cur.includes(x[1]) ? "checked" : ""}> ${esc(x[0])}</label>`).join("")}</div><p><button class="btn" id="asave">${withEmail ? "Send invite" : "Save access"}</button> <span class="msg" id="amsg"></span></p>`);
      m.querySelector("#arole").style.display = withEmail ? "" : "none"; m.querySelector("#arole").closest("label").style.display = withEmail ? "" : "none";
      m.querySelector("#asave").onclick = async () => { const mods = [...m.querySelectorAll("[data-mod]")].filter((c) => c.checked).map((c) => c.dataset.mod), msg = m.querySelector("#amsg"); msg.textContent = "Saving…"; try { const r = withEmail ? await api("team", { action: "admin_add", email: m.querySelector("#aem").value, role: m.querySelector("#arole").value, modules: mods }) : await api("team", { action: "admin_modules", user_id: a.user_id, modules: mods }); m.remove(); if (r && r.invited) alert("Invite sent. They will get an email to set a password, then can sign in at /admin."); D.tabs.users(); } catch (x) { msg.textContent = x.message; } }; };
    const ab = document.getElementById("addAdm"); if (ab) ab.onclick = () => accessForm("Add a person", null, true);
    root.onclick = async (e) => { const acc = e.target.dataset.acc; if (acc) return accessForm("Edit access", p.admins.find((x) => x.user_id === acc), false); const u = e.target.dataset.rm; if (!u) return; if (!confirm("Remove this administrator's access? They will no longer be able to sign in to the dashboard.")) return; try { await api("team", { action: "admin_remove", user_id: u }); } catch (x) { alert(x.message); } D.tabs.users(); };
  });

  // ---------- Settings
  async function siteContent(root) {
    const S = (await api("team", { action: "site" })).settings || {}, val = (k, d) => (S[k] ? S[k].value : d), box = document.createElement("div"); box.className = "card"; box.style.marginTop = "1rem";
    const mand = val("about_mandate", []), tag = val("about_taglines", []), ci = val("contact_info", {}), nt = val("site_notice", {});
    const ta = (id, v, r = 3) => `<textarea id="${id}" rows="${r}" style="width:100%">${esc(v)}</textarea>`;
    box.innerHTML = `<h3>Website content</h3><p class="msg">What visitors read on the About page, the footer and the site banner. Changes show on the public site straight away.</p>
      <label>Vision${ta("sc_vision", val("about_vision", ""))}</label><label>Mission${ta("sc_mission", val("about_mission", ""), 4)}</label>
      <label>Core commitment${ta("sc_commit", val("about_commitment", ""))}</label>
      <h4>Threefold mandate</h4>${mand.map((m, i) => `<div class="mand"><input data-mt="${i}" value="${esc(m.title)}" aria-label="Title"><textarea data-mx="${i}" rows="2">${esc(m.text)}</textarea></div>`).join("")}
      <h4>Headline lines</h4>${tag.map((m, i) => `<div class="mand"><input data-gl="${i}" value="${esc(m.label)}" aria-label="Label"><input data-gx="${i}" value="${esc(m.text)}" aria-label="Text"></div>`).join("")}
      <h4>Contact and meeting times</h4><label>Phone<input id="sc_ph" value="${esc(ci.phone || "")}"></label><label>Email<input id="sc_em" value="${esc(ci.email || "")}"></label><label>Meeting times<input id="sc_tm" value="${esc(ci.times || "")}"></label>
      <h4>Site banner</h4><label class="ck"><input type="checkbox" id="sc_ne" ${nt.enabled ? "checked" : ""}> Show a banner across the top of every page</label><label>Banner text<input id="sc_nt" value="${esc(nt.text || "")}" maxlength="200"></label>
      <p><button class="btn" id="sc_save">Save website content</button> <span class="msg" id="sc_msg"></span></p>`;
    root.appendChild(box);
    box.querySelector("#sc_save").onclick = async () => { const g = (i) => box.querySelector(i), m = g("#sc_msg"); m.textContent = "Saving…"; try {
      const put = (key, value) => api("team", { action: "site_set", key, value });
      await put("about_vision", g("#sc_vision").value); await put("about_mission", g("#sc_mission").value); await put("about_commitment", g("#sc_commit").value);
      await put("about_mandate", mand.map((_, i) => ({ title: g(`[data-mt="${i}"]`).value, text: g(`[data-mx="${i}"]`).value })));
      await put("about_taglines", tag.map((_, i) => ({ label: g(`[data-gl="${i}"]`).value, text: g(`[data-gx="${i}"]`).value })));
      await put("contact_info", { phone: g("#sc_ph").value, email: g("#sc_em").value, times: g("#sc_tm").value }); await put("site_notice", { enabled: g("#sc_ne").checked, text: g("#sc_nt").value });
      m.textContent = "Saved. The public site now shows this."; } catch (x) { m.textContent = x.message; } };
  }
  D.tabs.settings = tabGuard("settings", async () => {
    V().innerHTML = head("Settings", "Your account, automatic messages and connections.") + skeleton();
    const [r, st] = await Promise.all([api("team", { action: "rules" }), api("team", { action: "status" })]);
    const NAMES = { welcome: "Welcome to new members", visitor_followup: "Thank-you to visitors", meeting_reminder: "Service reminders", birthday: "Birthday messages", absent_followup: "Follow-up after a missed service", attendance_thanks: "Thank-you after attending", announcement: "Announcements" };
    const chip = (n, ok) => `<div class="act"><div style="flex:1">${esc(n)}</div>${pill(ok ? "connected" : "not connected", ok ? "ok" : "grey")}</div>`;
    V().innerHTML = head("Settings", "Your account, automatic messages and connections.") + `<div class="grid two"><div class="card"><h3>My account</h3><p class="msg">Signed in as <b>${esc(D.ctx.email)}</b> (${esc(String(D.ctx.role).replace("_", " "))}).</p><button class="btn" id="spw">Change my password</button></div>
      <div class="card"><h3>Connections</h3>${chip("Email (Gmail)", st.email)}${chip("SMS (Termii)", st.sms)}${chip("WhatsApp", st.whatsapp)}${chip("Voice provider (AI calls)", st.voice)}${chip("Daily job protected", st.cron_protected)}</div></div>
      <div class="card scroll" style="margin-top:1rem"><h3>Automatic messages</h3><p class="msg">${isBoss() ? "Choose what the system sends by itself, and on which channels. People still only get messages on channels they agreed to." : "Only a super administrator can change these."}</p>
      <table class="tbl"><thead><tr><th>Message</th><th>Mode</th><th>Email</th><th>SMS</th><th>WhatsApp</th><th></th></tr></thead><tbody>${r.rules.map((x) => `<tr data-rule="${esc(x.key)}"><td><b>${esc(NAMES[x.key] || x.key)}</b></td><td><select data-f="mode" ${isBoss() ? "" : "disabled"}>${["disabled", "approval", "automatic"].map((m) => `<option value="${m}" ${m === x.mode ? "selected" : ""}>${m === "approval" ? "needs approval" : m === "automatic" ? "automatic" : "off"}</option>`).join("")}</select></td>${["email", "sms", "whatsapp"].map((c) => `<td><input type="checkbox" data-c="${c}" ${(x.channels || []).includes(c) ? "checked" : ""} ${isBoss() ? "" : "disabled"} aria-label="${c}"></td>`).join("")}<td>${isBoss() ? `<button class="btn sm" data-save>Save</button>` : ""}</td></tr>`).join("")}</tbody></table></div>`;
    if (isBoss()) siteContent(V());
    document.getElementById("spw").onclick = () => document.getElementById("chpw").click();
    V().onclick = async (e) => { if (e.target.dataset.save === undefined) return; const tr = e.target.closest("tr"); try { await api("team", { action: "rule_set", key: tr.dataset.rule, mode: tr.querySelector("[data-f=mode]").value, channels: [...tr.querySelectorAll("[data-c]")].filter((c) => c.checked).map((c) => c.dataset.c) }); e.target.textContent = "Saved ✓"; setTimeout(() => e.target.textContent = "Save", 1500); } catch (x) { alert(x.message); } };
  });
})();
