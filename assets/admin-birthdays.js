// Birthday Management: prepare each celebrant's graphic and message, approve it, and watch the greetings go out.
// The graphic is drawn here in the browser (1080x1350, high quality PNG), uploaded to our storage when approved, and the
// daily job publishes approved ones on the birthday. Nothing unapproved is ever published.
(() => {
  const D = window.DCF; if (!D) return;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const W = 1080, H = 1350, NAVY = "#0b1f4d", ROYAL = "#14307a", GOLD = "#c9a227", GOLD2 = "#e6c75c";
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const SITE = "https://dcf-unn-site.vercel.app";
  const S = { data: null, ed: null, dirty: false, photo: null, dcf: null, unn: null, note: "", tab: "design", hist: null, prev: null, suggest: 0, busy: false, size: "portrait" };

  const loadImg = (src, cors) => new Promise((ok) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const first = (n) => String(n || "").trim().split(/\s+/)[0];
  const pretty = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[m - 1]}`; };
  const daysTo = (iso, today) => Math.round((new Date(iso + "T12:00:00Z") - new Date(today + "T12:00:00Z")) / 864e5);
  const rel = (iso, today) => { const n = daysTo(iso, today); return n === 0 ? "today" : n === 1 ? "tomorrow" : n < 0 ? `${-n} day${n === -1 ? "" : "s"} ago` : `in ${n} days`; };
  const pill = (st) => `<span class="pill ${st === "published" ? "ok" : st === "approved" ? "" : st === "cancelled" ? "bad" : "warn"}">${esc(st === "draft" ? "needs approval" : st)}</span>`;
  const call = (action, body) => D.api("birthdays", { action, ...body });

  // ---------- the graphic
  // Drawing lives in birthday-art.js (three layouts, three sizes). `size` is the preview/export shape; the published graphic is always portrait.
  const artOpts = (e, size) => ({ layout: e.layout || "royal", size, name: e.full_name, dept: e.department, level: e.level, month: e.birth_month, day: e.birth_day, comment: e.comment, verseRef: e.verse_ref, verseText: e.verse_text, photo: S.photo, dcf: S.dcf, unn: S.unn });
  function draw(cv, size) { window.DCFArt.draw(cv, artOpts(S.ed, size || S.size)); }
  async function loadFonts() { try { await Promise.all(["800 40px Fraunces", "600 40px Fraunces", '400 20px "Libre Franklin"', '600 20px "Libre Franklin"', 'italic 400 20px "Libre Franklin"', '700 20px "Libre Franklin"'].map((f) => document.fonts.load(f))); } catch (_) {} }
  async function setPhoto() { S.photo = null; S.note = ""; const u = S.ed && S.ed.photo_url; if (!u) { S.note = "No photograph yet. Upload one for the flier (their initials show until then)."; return; } S.photo = await loadImg(u, true); if (!S.photo) S.note = "Their photograph could not be loaded. Upload it again."; }
  async function loadUnn() { let url = null; try { const r = await D.api("team", { action: "site" }); url = r.settings && r.settings.unn_logo_url && r.settings.unn_logo_url.value; } catch (_) {} if (url) S.unn = await loadImg(url, true); if (!S.unn) { try { const d = localStorage.getItem("dcf_unn_logo"); if (d) S.unn = await loadImg(d); } catch (_) {} } }
  const blob = (cv, type = "image/png") => new Promise((ok) => cv.toBlob(ok, type, type === "image/jpeg" ? 0.93 : undefined));

  // ---------- message suggestions (written from the celebrant's details; leaders always have the final say)
  function suggestions(e) {
    const n = first(e.full_name) || "you", dept = e.department ? ` in ${e.department}` : "";
    return [
      `Today, we celebrate not just another year of your existence, but another year of God's faithfulness and divine investment in your life. May this new chapter usher you into greater dimensions of wisdom, grace, favour and supernatural accomplishments. May your light continue to shine brightly, and may your life remain a testimony of God's goodness and a blessing to your generation. Happy birthday, ${n}!`,
      `${n}, we thank God for your life and for all that He is doing in and through you${dept}. May He grant you fresh grace, clear purpose and excellence in your studies and in everything you do. Walk in your destiny, impact your generation for Christ, and keep burning for Him. Happy birthday from your DCF family!`,
      `Happy birthday, ${n}! The whole fellowship celebrates the gift of your life. May the Lord keep you in holiness and spiritual growth, open doors of favour, and make your life a vessel of revival on campus and beyond. We love you and we are praying for you.`,
    ];
  }
  const blank = () => ({ id: null, member_id: null, full_name: "", department: "", level: "", birth_month: "", birth_day: "", celebrate_on: null, photo_url: "", comment: "", verse_ref: "", verse_text: "", hide_public: false, layout: "royal", status: "draft", graphic_url: null });
  const fromRow = (r) => ({ ...blank(), ...r, department: r.department || "", level: r.level || "", photo_url: r.photo_url || "", comment: r.comment || "", verse_ref: r.verse_ref || "", verse_text: r.verse_text || "", layout: r.layout || "royal" });
  const canWrite = () => D.ctx.role !== "moderator";

  async function refresh(keepId) {
    S.data = await call("list"); if (!S.dcf) S.dcf = await loadImg("/assets/logo.jpg"); if (!S.unn && !S.unnTried) { S.unnTried = true; await loadUnn(); }
    if (keepId) { const r = S.data.celebrations.find((c) => c.id === keepId); if (r) { S.ed = fromRow(r); S.dirty = false; } }
  }
  async function pick(ed) { S.ed = ed; S.dirty = false; S.hist = null; S.prev = null; S.tab = "design"; await setPhoto(); paint(); }

  // ---------- screen
  D.tabs.birthdays = async () => {
    const V = D.ctx.V; V.innerHTML = `<div class="ph"><div><h2>Birthdays</h2><p>Prepare each celebrant's graphic and message one day ahead, approve it, and it is published automatically on their birthday.</p></div></div><div class="skel"></div>`;
    try { await Promise.all([refresh(), loadFonts()]); } catch (e) { V.textContent = e.message; return; }
    const soon = S.data.celebrations.filter((c) => c.status !== "cancelled" && c.celebrate_on >= S.data.today)[0];
    S.ed = null; if (soon) { S.ed = fromRow(soon); await setPhoto(); } paint();
  };

  function listHtml() {
    const d = S.data, t = d.today, cur = S.ed && S.ed.id;
    const item = (c, isRow) => `<button class="flrow ${isRow && cur === c.id ? "on" : ""}" ${isRow ? `data-id="${c.id}"` : `data-mem="${c.member_id}" data-on="${c.celebrate_on}"`}><b>${esc(c.full_name)}</b><small>${esc(pretty(c.celebrate_on))} · ${rel(c.celebrate_on, t)}</small>${isRow ? pill(c.status) : '<span class="pill">not started</span>'}</button>`;
    const act = d.celebrations.filter((c) => c.celebrate_on >= t && c.status !== "cancelled"), past = d.celebrations.filter((c) => c.celebrate_on < t || c.status === "cancelled").reverse();
    return `${canWrite() ? `<button class="btn sm" id="bnew" style="width:100%">Add a celebrant</button>` : ""}
      <h4>Coming up</h4>${act.map((c) => item(c, true)).join("")}${d.upcoming.map((c) => item(c, false)).join("") || ""}${!act.length && !d.upcoming.length ? `<p class="msg">No birthdays in the next 30 days. Use "Add a celebrant".</p>` : ""}
      ${past.length ? `<h4>Recent</h4>${past.slice(0, 8).map((c) => item(c, true)).join("")}` : ""}`;
  }
  function editorHtml() {
    const e = S.ed, d = S.data; if (!e) return `<div class="card"><p>Choose a celebrant on the left, or add one.</p></div>`;
    const ro = !canWrite() || e.status === "cancelled", dis = ro ? "disabled" : "";
    const opts = (arr, v, ph) => `<option value="">${ph}</option>` + arr.map((x) => `<option ${String(x) === String(v) ? "selected" : ""}>${esc(x)}</option>`).join("");
    const st = e.id ? `${pill(e.status)} <span class="msg">${e.celebrate_on ? esc(pretty(e.celebrate_on)) + " · " + rel(e.celebrate_on, d.today) : ""}</span>` : `<span class="msg">Not saved yet</span>`;
    return `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap"><h3 style="margin:0">${e.id || e.member_id ? esc(e.full_name || "New celebrant") : "New celebrant"}</h3><div>${st}</div></div>
      <div class="bgrid">
        <label>Full name<input id="bn" value="${esc(e.full_name)}" maxlength="120" ${dis}></label>
        <label>Department<input id="bd" value="${esc(e.department)}" maxlength="120" ${dis}></label>
        <label>Level<select id="bl" ${dis}>${opts(d.levels, e.level, "Choose level")}</select></label>
        <label>Birthday<span class="row2"><select id="bday" ${dis}><option value="">Day</option>${Array.from({ length: 31 }, (_, i) => `<option ${Number(e.birth_day) === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select><select id="bmon" ${dis}><option value="">Month</option>${MONTHS.map((m, i) => `<option value="${i + 1}" ${Number(e.birth_month) === i + 1 ? "selected" : ""}>${m}</option>`).join("")}</select></span></label>
      </div>
      <label>Photograph <span class="msg">(JPG, PNG or WebP, up to 5 MB)</span><input type="file" id="bph" accept="image/jpeg,image/png,image/webp" ${dis}></label><p class="msg" id="bnote">${esc(S.note)}</p>
      <label>Appreciation message <span class="msg" id="bcc">${(e.comment || "").length}/600</span><textarea id="bc" rows="5" maxlength="600" ${dis} placeholder="Write a warm, personal message for them...">${esc(e.comment)}</textarea></label>
      <p>${ro ? "" : `<button class="btn ghost sm" id="bsug">Suggest a message</button>`}</p>
      <label>Bible verse<select id="bv" ${dis}><option value="">Choose a verse</option>${d.verses.map((v) => `<option value="${esc(v.ref)}" ${e.verse_ref === v.ref ? "selected" : ""}>${esc(v.ref)}</option>`).join("")}<option value="__custom" ${e.verse_ref && !d.verses.some((v) => v.ref === e.verse_ref) ? "selected" : ""}>Write my own...</option></select></label>
      <div id="bvc" ${e.verse_ref && !d.verses.some((v) => v.ref === e.verse_ref) ? "" : "hidden"}><label>Reference<input id="bvr" value="${esc(e.verse_ref)}" maxlength="60" ${dis}></label></div>
      <label>Verse text<textarea id="bvt" rows="2" maxlength="500" ${dis}>${esc(e.verse_text)}</textarea></label>
      <label class="ck"><input type="checkbox" id="bhp" ${e.hide_public ? "checked" : ""} ${dis}> Do not show this celebrant on the public website (their privacy choice). Greetings still go to them.</label></div>`;
  }
  function layoutHtml() {
    if (!S.ed) return ""; const dis = !canWrite() || S.ed.status === "cancelled" ? "disabled" : "";
    return `<div class="card lay"><div class="laysel" id="blay">${window.DCFArt.LAYOUTS.map(([k, n]) => `<button type="button" class="${(S.ed.layout || "royal") === k ? "on" : ""}" data-l="${k}" ${dis}>${n}</button>`).join("")}</div>
      <div class="laysel" id="bsize">${[["portrait", "Portrait 1080\u00D71350"], ["square", "Square 1080\u00D71080"], ["story", "WhatsApp status 1080\u00D71920"]].map(([k, n]) => `<button type="button" class="${S.size === k ? "on" : ""}" data-z="${k}">${n}</button>`).join("")}</div>
      <p class="msg">Choose the design, then check it at each size. The version published on the website and sent by email is the portrait one.</p>
      ${canWrite() ? `<p><label class="btn ghost sm" style="display:inline-block;cursor:pointer;margin:0">${S.unn ? "Change UNN logo" : "Upload UNN logo"}<input type="file" id="bunn" accept="image/png,image/jpeg,image/webp" hidden></label> <span class="msg">${S.unn ? "Official University of Nigeria logo is on every flier." : "Upload the official University of Nigeria logo once (a PNG with a clear background is best). It then appears on every flier."}</span></p>` : ""}</div>`;
  }
  function socialHtml(e) {
    const rd = (S.data && S.data.social_ready) || {}, soc = e.social || {}, row = (k, n) => { const x = soc[k]; return `<li><b>${n}</b>: ${!rd[k] ? "not connected yet" : x ? (x.status === "posted" ? "posted" : "failed (" + esc(x.error || "error") + ")") : e.status === "published" ? "waiting" : "posts automatically when it goes live"}</li>`; };
    const any = rd.facebook || rd.instagram; return `<div class="msg"><b>Social media</b><ul style="margin:.3rem 0 .5rem 1.1rem">${row("facebook", "Facebook page")}${row("instagram", "Instagram")}</ul>${e.status === "published" && any && canWrite() && !e.hide_public ? `<button class="btn ghost sm" id="bsoc">Post to social media now</button>` : ""}${any ? "" : " Add META_PAGE_ID, META_PAGE_TOKEN and META_IG_USER_ID in Vercel to switch this on."}</div>`;
  }
  function actionsHtml() {
    const e = S.ed; if (!e) return ""; const w = canWrite(), live = e.status === "published", link = e.id ? `${SITE}/birthdays?id=${e.id}` : "";
    return `<div class="card"><div class="bacts">${w && e.status !== "cancelled" ? `<button class="btn" id="bsave">Save draft</button><button class="btn" id="bappr">${e.status === "draft" ? "Approve and schedule" : "Re-approve"}</button>${e.status === "approved" ? `<button class="btn ghost" id="bpub">Publish now</button>` : ""}<button class="btn ghost dng" id="bcan">Cancel celebration</button>` : ""}</div>
      <div class="bacts"><select id="bfmt" aria-label="File type"><option value="png">PNG</option><option value="jpg">JPG</option></select><button class="btn ghost" id="bdl">Download</button><button class="btn ghost" id="bwa">WhatsApp</button><button class="btn ghost" id="bfb" ${live ? "" : "disabled"}>Facebook</button><button class="btn ghost" id="bcm">Copy message</button><button class="btn ghost" id="bcl" ${live ? "" : "disabled"}>Copy link</button></div>
      ${socialHtml(e)}
      <p class="msg">${e.status === "draft" ? "Approving draws the final graphic. It is published on the website automatically on the birthday (or straight away if the birthday is today). Any later edit needs approving again." : e.status === "approved" ? "Approved. It will go live automatically on the birthday." : live ? `Live on the website: ${esc(link)}` : ""}</p></div>`;
  }
  function commsHtml() {
    const e = S.ed; if (!e || !e.id) return `<div class="card"><p class="msg">Save the celebration first to preview the messages and see delivery history.</p></div>`;
    const h = S.hist, p = S.prev, t = S.data.templates || S.data.defaults, edit = canWrite();
    return `<div class="card"><h3>Communications</h3><p class="msg">Birthday email, SMS and WhatsApp go to the celebrant automatically on the birthday, and the call is queued (place it from the AI Calling Centre). Switch channels on or off in <a href="#" id="bset">Settings</a>.</p>
      ${h ? `<p><b>Registered contact:</b> ${esc(h.contact ? h.contact.email || "no email" : "not a registered member")}${h.contact && h.contact.phone ? " · " + esc(h.contact.phone) : ""}${h.contact && h.contact.masked ? ' <span class="msg">(partly hidden for your role)</span>' : ""}</p>` : `<p class="msg">Loading...</p>`}
      <h4>Delivery history</h4>${h ? (h.messages.length || h.calls.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Channel</th><th>Status</th><th>Detail</th><th></th></tr></thead><tbody>${h.messages.map((m) => `<tr><td>${esc(m.channel)}</td><td>${pill2(m.status)}</td><td><small>${esc(m.sent_at ? "sent " + new Date(m.sent_at).toLocaleString("en-GB") : m.last_error || "waiting")}</small></td><td>${m.status === "failed" && edit ? `<button class="ghost sm" data-retry="${m.id}">Retry once</button>` : ""}</td></tr>`).join("")}${h.calls.map((c) => `<tr><td>call</td><td>${pill2(c.status)}</td><td><small>${esc(c.outcome_note || "")}</small></td><td></td></tr>`).join("")}</tbody></table></div>` : `<p class="msg">Nothing has been sent for this birthday yet.</p>`) : ""}
      <h4>Preview of what they receive</h4><p><button class="btn ghost sm" id="bprev">Show email and SMS preview</button></p>
      ${p ? `<div class="pv"><b>Email subject</b><p>${esc(p.subject)}</p><b>Email</b><pre>${esc(p.text)}</pre><b>SMS / WhatsApp</b><pre>${esc(p.short)}</pre></div>` : ""}
      ${edit ? `<h4>Edit the message templates</h4><p class="msg">Placeholders: {full_name} {first_name} {comment} {verse} {verse_short} {graphic} {link}. They apply to every birthday from now on.</p>
      <label>Email subject<input id="tsub" value="${esc(t.email_subject)}" maxlength="160"></label><label>Email body<textarea id="tbody" rows="9" maxlength="3000">${esc(t.email_body)}</textarea></label><label>SMS / WhatsApp<textarea id="tsms" rows="3" maxlength="400">${esc(t.sms)}</textarea></label>
      <p><button class="btn sm" id="tsave">Save templates</button> <span class="msg" id="tmsg"></span></p>` : ""}</div>`;
  }
  const pill2 = (s) => `<span class="pill ${["sent", "delivered", "completed"].includes(s) ? "ok" : ["failed", "no_answer", "busy", "wrong_number"].includes(s) ? "bad" : "warn"}">${esc(s)}</span>`;

  function paint() {
    const V = D.ctx.V, e = S.ed;
    V.innerHTML = `<div class="ph"><div><h2>Birthdays</h2><p>Prepare each celebrant's graphic and message one day ahead, approve it, and it is published automatically on their birthday.</p></div></div>
      <div class="bwrap"><div class="card blist">${listHtml()}</div><div class="bmain"><div class="card bprev"><canvas id="bcv" aria-label="Birthday graphic preview"></canvas></div>${layoutHtml()}
      <div class="seg" id="bseg"><button data-t="design" class="${S.tab === "design" ? "on" : ""}">Design and message</button><button data-t="comms" class="${S.tab === "comms" ? "on" : ""}">Communications</button></div>
      ${S.tab === "design" ? editorHtml() + actionsHtml() : commsHtml()}</div></div>`;
    if (e) draw(document.getElementById("bcv")); else document.getElementById("bcv").width = 1;
    wire();
  }
  const redraw = () => { const cv = document.getElementById("bcv"); if (cv && S.ed) draw(cv); };

  function read() {
    const g = (i) => document.getElementById(i), e = S.ed; if (!g("bn")) return;
    e.full_name = g("bn").value; e.department = g("bd").value; e.level = g("bl").value; e.birth_day = Number(g("bday").value) || ""; e.birth_month = Number(g("bmon").value) || "";
    e.comment = g("bc").value; e.hide_public = g("bhp").checked; e.verse_text = g("bvt").value;
    const v = g("bv").value; e.verse_ref = v === "__custom" ? g("bvr").value : v;
  }
  async function save(quiet) {
    read(); const e = S.ed; if (!e.full_name.trim()) throw new Error("Enter the celebrant's full name."); if (!e.birth_day || !e.birth_month) throw new Error("Choose the birthday day and month.");
    const r = await call("save", { ...e, birth_day: e.birth_day, birth_month: e.birth_month }); S.ed = fromRow(r.celebration); S.dirty = false; await refresh(S.ed.id); await setPhoto(); if (!quiet) paint(); return S.ed;
  }
  const busy = async (btn, fn) => { if (S.busy) return; S.busy = true; const t = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = "Working..."; } try { await fn(); } catch (x) { alert(x.message); } S.busy = false; if (btn && document.body.contains(btn)) { btn.disabled = false; btn.textContent = t; } };

  function wire() {
    const g = (i) => document.getElementById(i);
    const lay = g("blay"); if (lay) lay.onclick = (ev) => { const l = ev.target.dataset.l; if (!l) return; read(); S.ed.layout = l; S.dirty = true; paint(); };
    const sz = g("bsize"); if (sz) sz.onclick = (ev) => { const z = ev.target.dataset.z; if (!z) return; read(); S.size = z; paint(); };
    const un = g("bunn"); if (un) un.onchange = () => busy(null, async () => {
      const f = un.files[0]; if (!f) return; if (f.size > 3145728) throw new Error("That file is over 3 MB."); const url = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); }); const img = await loadImg(url); if (!img) throw new Error("That file is not a usable picture.");
      try { localStorage.setItem("dcf_unn_logo", url.length < 900000 ? url : ""); } catch (_) {}
      if (D.ctx.role === "super_admin") { try { const path = "brand/unn-logo-" + Date.now() + "." + (f.type.split("/")[1] || "png"), up = await D.ctx.sb.storage.from("gallery").upload(path, f, { contentType: f.type }); if (!up.error) await D.api("team", { action: "site_set", key: "unn_logo_url", value: D.ctx.sbUrl + "/storage/v1/object/public/gallery/" + path }); } catch (_) {} }
      read(); S.unn = img; paint();
    });
    g("bseg").onclick = async (ev) => { const t = ev.target.dataset.t; if (!t) return; read(); S.tab = t; paint(); if (t === "comms" && S.ed && S.ed.id && !S.hist) { try { S.hist = await call("history", { id: S.ed.id }); } catch (x) { S.hist = { messages: [], calls: [], contact: null }; } paint(); } };
    document.querySelector(".blist").onclick = async (ev) => {
      if (ev.target.id === "bnew") return pick(blank());
      const b = ev.target.closest(".flrow"); if (!b) return;
      if (b.dataset.id) return pick(fromRow(S.data.celebrations.find((c) => c.id === b.dataset.id)));
      const u = S.data.upcoming.find((x) => x.member_id === b.dataset.mem && x.celebrate_on === b.dataset.on); if (u) { const ed = fromRow({ ...u, id: null }); ed.status = "draft"; await pick(ed); S.dirty = true; }
    };
    if (S.tab === "comms") {
      const sv = g("bset"); if (sv) sv.onclick = (ev) => { ev.preventDefault(); D.ctx.go("settings"); };
      const pv = g("bprev"); if (pv) pv.onclick = () => busy(pv, async () => { S.prev = await call("preview", { id: S.ed.id }); paint(); });
      document.querySelectorAll("[data-retry]").forEach((b) => { b.onclick = () => busy(b, async () => { await call("retry", { queue_id: b.dataset.retry }); S.hist = await call("history", { id: S.ed.id }); paint(); }); });
      const ts = g("tsave"); if (ts) ts.onclick = () => busy(ts, async () => { await call("templates_save", { templates: { email_subject: g("tsub").value, email_body: g("tbody").value, sms: g("tsms").value } }); S.data.templates = { email_subject: g("tsub").value, email_body: g("tbody").value, sms: g("tsms").value }; g("tmsg").textContent = "Saved."; });
      return;
    }
    const e = S.ed; if (!e) return;
    ["bn", "bd", "bl", "bday", "bmon", "bc", "bvt", "bvr", "bhp"].forEach((id) => { const el = g(id); if (el) el.oninput = () => { read(); S.dirty = true; if (id === "bc") g("bcc").textContent = e.comment.length + "/600"; redraw(); }; });
    g("bv").onchange = () => { const v = g("bv").value, ref = S.data.verses.find((x) => x.ref === v); g("bvc").hidden = v !== "__custom"; if (ref) g("bvt").value = ref.text; read(); S.dirty = true; redraw(); };
    const sg = g("bsug"); if (sg) sg.onclick = () => { read(); const s = suggestions(e); g("bc").value = s[S.suggest++ % s.length].slice(0, 600); read(); S.dirty = true; g("bcc").textContent = e.comment.length + "/600"; redraw(); };
    const ph = g("bph"); if (ph) ph.onchange = () => busy(null, async () => {
      const f = ph.files[0]; if (!f) return; if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error("Use a JPG, PNG or WebP photograph."); if (f.size > 5242880) throw new Error("That photo is over 5 MB.");
      const local = URL.createObjectURL(f), img = await loadImg(local); if (!img || img.width < 200 || img.height < 200) throw new Error("That photo is too small or not a real picture (at least 200 by 200 pixels).");
      const path = `birthdays/photos/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${f.type.split("/")[1]}`, up = await D.ctx.sb.storage.from("gallery").upload(path, f, { contentType: f.type });
      if (up.error) throw new Error("Could not upload the photo: " + up.error.message); read(); e.photo_url = D.ctx.sbUrl + "/storage/v1/object/public/gallery/" + path; S.dirty = true; await setPhoto(); paint();
    });
    const sv = g("bsave"); if (sv) sv.onclick = () => busy(sv, async () => { await save(); });
    const ap = g("bappr"); if (ap) ap.onclick = () => busy(ap, async () => {
      const ed = await save(true); if (!ed.comment || ed.comment.length < 10) throw new Error("Write the appreciation message first."); if (!ed.verse_ref || !ed.verse_text) throw new Error("Choose a Bible verse first.");
      await setPhoto(); const cv = document.createElement("canvas"); draw(cv, "portrait"); const b = await blob(cv); if (!b) throw new Error("Could not draw the graphic. If the photo came from elsewhere, upload it again here.");
      const path = `birthdays/graphics/${ed.id}-${Date.now()}.png`, up = await D.ctx.sb.storage.from("gallery").upload(path, b, { contentType: "image/png" }); if (up.error) throw new Error("Could not save the graphic: " + up.error.message);
      const jb = await blob(cv, "image/jpeg"); if (jb) await D.ctx.sb.storage.from("gallery").upload(path.replace(/\.png$/, ".jpg"), jb, { contentType: "image/jpeg" });   // Instagram only accepts JPEG
      const r = await call("approve", { id: ed.id, graphic_url: D.ctx.sbUrl + "/storage/v1/object/public/gallery/" + path }); await refresh(r.celebration.id); await setPhoto(); paint();
      alert(r.celebration.status === "published" ? "Approved and published on the website." : "Approved. It will be published automatically on the birthday.");
    });
    const so = g("bsoc"); if (so) so.onclick = () => busy(so, async () => { const r = await call("social_post", { id: e.id }); await refresh(r.celebration.id); paint(); });
    const pb = g("bpub"); if (pb) pb.onclick = () => busy(pb, async () => { const r = await call("publish", { id: e.id }); await refresh(r.celebration.id); paint(); });
    const cn = g("bcan"); if (cn) cn.onclick = () => { if (!confirm("Cancel this celebration? It will not be published.")) return; busy(cn, async () => { if (e.id) await call("cancel", { id: e.id }); await refresh(); S.ed = null; paint(); }); };
    g("bdl").onclick = () => busy(null, async () => { read(); const jpg = g("bfmt").value === "jpg", cv = document.createElement("canvas"); draw(cv, S.size);
      const b = await blob(cv, jpg ? "image/jpeg" : "image/png"); if (!b) throw new Error("Could not make the picture. If the photo came from elsewhere, upload it again here."); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `birthday-${first(e.full_name).toLowerCase() || "dcf"}-${S.size}.${jpg ? "jpg" : "png"}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
    const msg = () => `Happy Birthday, ${first(e.full_name)}! ${e.comment || ""} \u2014 DCF UNN`.trim(), link = () => `${SITE}/birthdays?id=${e.id}`;
    g("bwa").onclick = () => { read(); window.open("https://wa.me/?text=" + encodeURIComponent(msg() + (e.status === "published" ? "\n" + link() : "")), "_blank", "noopener"); if (e.status !== "published") alert("Download the graphic first, then attach it in the WhatsApp chat that just opened."); };
    g("bfb").onclick = () => window.open("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(link()), "_blank", "noopener");
    const cp = async (t, ok) => { try { await navigator.clipboard.writeText(t); alert(ok); } catch (_) { prompt("Copy this:", t); } };
    g("bcm").onclick = () => { read(); cp(msg(), "Message copied."); };
    g("bcl").onclick = () => cp(link(), "Link copied.");
  }
})();
