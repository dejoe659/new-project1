// Public notification bell: shows what is new on the site (the site notice, upcoming events and today's birthdays).
// A dot appears when something changed since the visitor last opened it (remembered in this browser only).
(() => {
  const nav = document.querySelector("header.top nav"); if (!nav) return;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // the More menu lights up when one of its pages is the current page
  const more = nav.querySelector("details.more"); if (more && more.querySelector("a[aria-current]")) more.setAttribute("data-cur", "");
  const wrap = document.createElement("div"); wrap.className = "bellw";
  wrap.innerHTML = `<button type="button" class="bell" aria-label="Notifications" aria-expanded="false" aria-haspopup="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><i class="dot" hidden></i></button><div class="bellp" hidden role="region" aria-label="Notifications"><h3>What's new</h3><ul><li class="empty">Loading...</li></ul></div>`;
  const join = nav.querySelector("a.btn"); nav.insertBefore(wrap, join || null);
  const btn = wrap.querySelector("button"), panel = wrap.querySelector(".bellp"), list = panel.querySelector("ul"), dot = wrap.querySelector(".dot");
  const SB = typeof SB_URL !== "undefined" ? SB_URL : null, K = typeof SB_KEY !== "undefined" ? SB_KEY : null;
  const lagos = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  const items = []; let sig = "";
  const nice = (d) => { try { return new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }); } catch { return d; } };
  const seen = () => { try { return localStorage.getItem("dcf_bell") || ""; } catch { return ""; } };
  const mark = () => { try { localStorage.setItem("dcf_bell", sig); } catch {} dot.hidden = true; };
  const render = () => {
    sig = items.map((i) => i.id).join("|"); dot.hidden = !items.length || seen() === sig;
    list.innerHTML = items.length ? items.map((i) => `<li><a href="${i.href}"><b>${esc(i.title)}</b><span>${esc(i.text)}</span></a></li>`).join("") : '<li class="empty">Nothing new right now. Join our WhatsApp community for updates.</li>';
  };
  const get = async (url, h) => { try { const r = await fetch(url, h ? { headers: h } : undefined); return r.ok ? await r.json() : null; } catch { return null; } };
  (async () => {
    const hd = K ? { apikey: K, Authorization: "Bearer " + K } : null;
    const [S, ev, bd, nt, up] = await Promise.all([
      SB && K ? get(SB + "/rest/v1/site_settings?key=eq.site_notice&select=value", hd) : null,
      get("/api/public?type=events"),
      SB && K ? get(SB + "/rest/v1/birthday_celebrations?celebrate_on=eq." + lagos + "&select=id,full_name&limit=10", hd) : null,
      SB && K ? get(SB + "/rest/v1/public_notifications?expires_at=gt." + encodeURIComponent(new Date().toISOString()) + "&select=id,title,body,link&order=created_at.desc&limit=5", hd) : null,
      get("/api/comms/birthdays")]);
    (nt || []).forEach((x) => items.push({ id: "p:" + x.id, title: x.title, text: x.body, href: x.link || "/" }));
    const n = S && S[0] && S[0].value; if (n && n.enabled && n.text) items.push({ id: "n:" + n.text.slice(0, 40), title: "Announcement", text: n.text, href: "/#events" });
    (ev || []).filter((e) => !e.date || e.date >= lagos).slice(0, 4).forEach((e) => items.push({ id: "e:" + e.title + e.date, title: e.title, text: [e.date && nice(e.date), e.venue].filter(Boolean).join(" · ") || "Upcoming event", href: "/events" }));
    if (bd && bd.length) items.push({ id: "b:" + lagos + bd.length, title: "Birthdays today", text: bd.map((x) => x.full_name.split(/\s+/)[0]).join(", ") + ": join us in celebrating", href: "/birthdays" });
    const soon = ((up && up.upcoming) || []).filter((x) => x.days <= 7); if (soon.length) items.push({ id: "u:" + soon.map((x) => x.name + x.on).join(), title: "Birthdays this week", text: soon.slice(0, 4).map((x) => x.name + " (" + nice(x.on) + ")").join(", ") + (soon.length > 4 ? " and more" : ""), href: "/birthdays" });
    render();
  })();
  const close = () => { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); };
  btn.addEventListener("click", (e) => { e.stopPropagation(); const open = panel.hidden; panel.hidden = !open; btn.setAttribute("aria-expanded", String(open)); if (open) mark(); });
  document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
})();
