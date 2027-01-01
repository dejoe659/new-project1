// Birthday Management: prepare each celebrant's graphic and message, approve it, and watch the greetings go out.
// The graphic is drawn here in the browser (1080x1350, high quality PNG), uploaded to our storage when approved, and the
// daily job publishes approved ones on the birthday. Nothing unapproved is ever published.
(() => {
  const D = window.DCF; if (!D) return;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const W = 1080, H = 1350, NAVY = "#0b1f4d", ROYAL = "#14307a", GOLD = "#c9a227", GOLD2 = "#e6c75c";
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const SITE = "https://dcf-unn-site.vercel.app";
  const S = { data: null, ed: null, dirty: false, photo: null, dcf: null, unn: null, note: "", tab: "design", hist: null, prev: null, suggest: 0, busy: false };

  const loadImg = (src, cors) => new Promise((ok) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const first = (n) => String(n || "").trim().split(/\s+/)[0];
  const pretty = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[m - 1]}`; };
  const daysTo = (iso, today) => Math.round((new Date(iso + "T12:00:00Z") - new Date(today + "T12:00:00Z")) / 864e5);
  const rel = (iso, today) => { const n = daysTo(iso, today); return n === 0 ? "today" : n === 1 ? "tomorrow" : n < 0 ? `${-n} day${n === -1 ? "" : "s"} ago` : `in ${n} days`; };
  const pill = (st) => `<span class="pill ${st === "published" ? "ok" : st === "approved" ? "" : st === "cancelled" ? "bad" : "warn"}">${esc(st === "draft" ? "needs approval" : st)}</span>`;
  const call = (action, body) => D.api("birthdays", { action, ...body });

  // ---------- the graphic
  function wrap(ctx, text, maxW) { const lines = []; let cur = ""; for (const w of String(text).split(/\s+/)) { const t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); return lines; }
  function fit(ctx, text, font, maxW, start, min) { let s = start; do { ctx.font = font(s); if (ctx.measureText(text).width <= maxW) break; s -= 2; } while (s > min); return s; }
  function spaced(ctx, text, x, y, gap) { const ch = [...text], w = ch.reduce((a, c) => a + ctx.measureText(c).width + gap, -gap); let cx = x - w / 2; ctx.textAlign = "left"; for (const c of ch) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + gap; } ctx.textAlign = "center"; }
  function circleImg(ctx, img, cx, cy, r) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip(); const k = Math.max((r * 2) / img.width, (r * 2) / img.height), w = img.width * k, h = img.height * k; ctx.drawImage(img, cx - w / 2, cy - h / 2 + (h > r * 2 ? -r * 0.08 : 0), w, h); ctx.restore(); }
  function containImg(ctx, img, cx, cy, box) { const k = Math.min(box / img.width, box / img.height), w = img.width * k, h = img.height * k; ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h); }
  function draw(cv) {
    const e = S.ed, ctx = cv.getContext("2d"); cv.width = W; cv.height = H; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    const g = ctx.createLinearGradient(0, 0, W * 0.6, H); g.addColorStop(0, NAVY); g.addColorStop(1, ROYAL); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const rg = ctx.createRadialGradient(W / 2, 690, 60, W / 2, 690, 620); rg.addColorStop(0, "rgba(201,162,39,.30)"); rg.addColorStop(1, "rgba(201,162,39,0)"); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { const x = rnd() * W, y = 230 + rnd() * 900, r = 2 + rnd() * 5; if (Math.hypot(x - W / 2, y - 690) < 290 || (y > 870 && x > 90 && x < W - 90)) continue; ctx.fillStyle = `rgba(230,199,92,${0.25 + rnd() * 0.5})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    for (let i = 0; i < 14; i++) { const x = 70 + rnd() * (W - 140), y = 260 + rnd() * 820; if (Math.hypot(x - W / 2, y - 690) < 310 || (y > 860 && x > 90 && x < W - 90)) continue; ctx.save(); ctx.translate(x, y); ctx.rotate(rnd() * 3); ctx.fillStyle = "rgba(230,199,92,.55)"; ctx.fillRect(-9, -3, 18, 6); ctx.restore(); }
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.strokeRect(30, 30, W - 60, H - 60); ctx.strokeStyle = "rgba(201,162,39,.4)"; ctx.lineWidth = 1.5; ctx.strokeRect(44, 44, W - 88, H - 88);
    const hy = 150, R = 66;
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(150, hy, R + 6, 0, 7); ctx.fill(); if (S.dcf) circleImg(ctx, S.dcf, 150, hy, R); ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(150, hy, R + 6, 0, 7); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "800 38px Fraunces, Georgia, serif"; ctx.fillText("Dunamis Campus Fellowship", W / 2, hy - 2);
    ctx.fillStyle = GOLD2; ctx.font = '600 22px "Libre Franklin", sans-serif'; spaced(ctx, "UNIVERSITY OF NIGERIA, NSUKKA", W / 2, hy + 38, 3);
    if (S.unn) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(W - 150, hy, R + 6, 0, 7); ctx.fill(); containImg(ctx, S.unn, W - 150, hy, R * 1.6); ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(W - 150, hy, R + 6, 0, 7); ctx.stroke(); }
    ctx.strokeStyle = "rgba(201,162,39,.7)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(110, 262); ctx.lineTo(W - 110, 262); ctx.stroke();
    ctx.fillStyle = GOLD2; ctx.font = '600 32px "Libre Franklin", sans-serif'; spaced(ctx, "H A P P Y", W / 2, 312, 10);
    const tg = ctx.createLinearGradient(0, 330, 0, 450); tg.addColorStop(0, "#fff"); tg.addColorStop(1, "#f1dd8f"); ctx.fillStyle = tg; ctx.font = "800 166px Fraunces, Georgia, serif"; ctx.fillText("Birthday!", W / 2, 440);
    const cx = W / 2, cy = 676, pr = 168;
    ctx.strokeStyle = "rgba(201,162,39,.45)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, pr + 32, 0, 7); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(cx, cy, pr + 13, 0, 7); ctx.fill(); ctx.fillStyle = NAVY; ctx.beginPath(); ctx.arc(cx, cy, pr + 4, 0, 7); ctx.fill();
    if (S.photo) circleImg(ctx, S.photo, cx, cy, pr);
    else { const pg = ctx.createLinearGradient(cx - pr, cy - pr, cx + pr, cy + pr); pg.addColorStop(0, "#1d3f91"); pg.addColorStop(1, NAVY); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 7); ctx.fill(); ctx.fillStyle = GOLD2; ctx.font = "800 130px Fraunces, Georgia, serif"; ctx.fillText((e.full_name || "DCF").split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase(), cx, cy + 46); }
    const name = e.full_name || "Celebrant's name"; ctx.fillStyle = "#fff"; fit(ctx, name, (s) => `800 ${s}px Fraunces, Georgia, serif`, W - 200, 78, 40); ctx.fillText(name, W / 2, 926);
    const sub = [e.department, e.level && (/^\d/.test(e.level) ? "Level " + e.level : e.level)].filter(Boolean).join("  ·  "); ctx.fillStyle = GOLD2; ctx.font = '600 26px "Libre Franklin", sans-serif'; ctx.fillText(sub, W / 2, 966);
    if (e.birth_month && e.birth_day) { ctx.fillStyle = GOLD; ctx.font = "800 30px Fraunces, Georgia, serif"; ctx.fillText(`${e.birth_day} ${MONTHS[e.birth_month - 1]}`, W / 2, 1008); }
    ctx.fillStyle = "rgba(255,255,255,.94)"; ctx.font = 'italic 400 25px "Libre Franklin", sans-serif'; const lines = wrap(ctx, e.comment || "Your appreciation message will appear here.", 840); let ly = 1056; lines.slice(0, 4).forEach((l, i) => ctx.fillText(l + (i === 3 && lines.length > 4 ? "…" : ""), W / 2, ly + i * 31));
    if (e.verse_ref) { ctx.fillStyle = GOLD2; ctx.font = '600 21px "Libre Franklin", sans-serif'; const vt = `\u201C${e.verse_text}\u201D`; ctx.save(); ctx.font = 'italic 400 21px "Libre Franklin", sans-serif'; let v = vt; while (ctx.measureText(v).width > 900 && v.length > 20) v = v.slice(0, -2); if (v !== vt) v = v.replace(/[\s,;:.]+$/, "") + "…\u201D"; ctx.fillStyle = GOLD2; ctx.fillText(v, W / 2, 1200); ctx.restore(); ctx.font = '700 21px "Libre Franklin", sans-serif'; ctx.fillText("\u2014 " + e.verse_ref, W / 2, 1226); }
    ctx.fillStyle = GOLD; ctx.fillRect(30, H - 88, W - 60, 58); ctx.fillStyle = NAVY; ctx.font = "800 28px Fraunces, Georgia, serif"; spaced(ctx, "WIN.  BUILD.  COMMISSION.  \u00B7  DCF UNN", W / 2, H - 50, 3);
  }
  async function loadFonts() { try { await Promise.all(["800 40px Fraunces", "600 40px Fraunces", '400 20px "Libre Franklin"', '600 20px "Libre Franklin"', 'italic 400 20px "Libre Franklin"', '700 20px "Libre Franklin"'].map((f) => document.fonts.load(f))); } catch (_) {} }
  async function setPhoto() { S.photo = null; S.note = ""; const u = S.ed && S.ed.photo_url; if (!u) { S.note = "No photograph yet. Upload one for the flier (their initials show until then)."; return; } S.photo = await loadImg(u, true); if (!S.photo) S.note = "Their photograph could not be loaded. Upload it again."; }
  async function loadUnn() { let url = null; try { const r = await D.api("team", { action: "site" }); url = r.settings && r.settings.unn_logo_url && r.settings.unn_logo_url.value; } catch (_) {} if (url) S.unn = await loadImg(url, true); if (!S.unn) { try { const d = localStorage.getItem("dcf_unn_logo"); if (d) S.unn = await loadImg(d); } catch (_) {} } }
  const blob = (cv) => new Promise((ok) => cv.toBlob(ok, "image/png"));

  // ---------- message suggestions (written from the celebrant's details; leaders always have the final say)
  function suggestions(e) {
    const n = first(e.full_name) || "you", dept = e.department ? ` in ${e.department}` : "";
    return [
      `Today, we celebrate not just another year of your existence, but another year of God's faithfulness and divine investment in your life. May this new chapter usher you into greater dimensions of wisdom, grace, favour and supernatural accomplishments. May your light continue to shine brightly, and may your life remain a testimony of God's goodness and a blessing to your generation. Happy birthday, ${n}!`,
      `${n}, we thank God for your life and for all that He is doing in and through you${dept}. May He grant you fresh grace, clear purpose and excellence in your studies and in everything you do. Walk in your destiny, impact your generation for Christ, and keep burning for Him. Happy birthday from your DCF family!`,
      `Happy birthday, ${n}! The whole fellowship celebrates the gift of your life. May the Lord keep you in holiness and spiritual growth, open doors of favour, and make your life a vessel of revival on campus and beyond. We love you and we are praying for you.`,
    ];
  }
  const blank = () => ({ id: null, member_id: null, full_name: "", department: "", level: "", birth_month: "", birth_day: "", celebrate_on: null, photo_url: "", comment: "", verse_ref: "", verse_text: "", hide_public: false, status: "draft", graphic_url: null });
  const fromRow = (r) => ({ ...blank(), ...r, department: r.department || "", level: r.level || "", photo_url: r.photo_url || "", comment: r.comment || "", verse_ref: r.verse_ref || "", verse_text: r.verse_text || "" });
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
  function actionsHtml() {
    const e = S.ed; if (!e) return ""; const w = canWrite(), live = e.status === "published", link = e.id ? `${SITE}/birthdays?id=${e.id}` : "";
    return `<div class="card"><div class="bacts">${w && e.status !== "cancelled" ? `<button class="btn" id="bsave">Save draft</button><button class="btn" id="bappr">${e.status === "draft" ? "Approve and schedule" : "Re-approve"}</button>${e.status === "approved" ? `<button class="btn ghost" id="bpub">Publish now</button>` : ""}<button class="btn ghost dng" id="bcan">Cancel celebration</button>` : ""}</div>
      <div class="bacts"><button class="btn ghost" id="bdl">Download PNG</button><button class="btn ghost" id="bwa">WhatsApp</button><button class="btn ghost" id="bfb" ${live ? "" : "disabled"}>Facebook</button><button class="btn ghost" id="bcm">Copy message</button><button class="btn ghost" id="bcl" ${live ? "" : "disabled"}>Copy link</button></div>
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
      <div class="bwrap"><div class="card blist">${listHtml()}</div><div class="bmain"><div class="card bprev"><canvas id="bcv" aria-label="Birthday graphic preview"></canvas></div>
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
      await setPhoto(); const cv = document.createElement("canvas"); draw(cv); const b = await blob(cv); if (!b) throw new Error("Could not draw the graphic. If the photo came from elsewhere, upload it again here.");
      const path = `birthdays/graphics/${ed.id}-${Date.now()}.png`, up = await D.ctx.sb.storage.from("gallery").upload(path, b, { contentType: "image/png" }); if (up.error) throw new Error("Could not save the graphic: " + up.error.message);
      const r = await call("approve", { id: ed.id, graphic_url: D.ctx.sbUrl + "/storage/v1/object/public/gallery/" + path }); await refresh(r.celebration.id); await setPhoto(); paint();
      alert(r.celebration.status === "published" ? "Approved and published on the website." : "Approved. It will be published automatically on the birthday.");
    });
    const pb = g("bpub"); if (pb) pb.onclick = () => busy(pb, async () => { const r = await call("publish", { id: e.id }); await refresh(r.celebration.id); paint(); });
    const cn = g("bcan"); if (cn) cn.onclick = () => { if (!confirm("Cancel this celebration? It will not be published.")) return; busy(cn, async () => { if (e.id) await call("cancel", { id: e.id }); await refresh(); S.ed = null; paint(); }); };
    g("bdl").onclick = () => busy(null, async () => { read(); const cv = document.getElementById("bcv"), b = await blob(cv); if (!b) throw new Error("Could not make the picture."); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `birthday-${first(e.full_name).toLowerCase() || "dcf"}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
    const msg = () => `Happy Birthday, ${first(e.full_name)}! ${e.comment || ""} \u2014 DCF UNN`.trim(), link = () => `${SITE}/birthdays?id=${e.id}`;
    g("bwa").onclick = () => { read(); window.open("https://wa.me/?text=" + encodeURIComponent(msg() + (e.status === "published" ? "\n" + link() : "")), "_blank", "noopener"); if (e.status !== "published") alert("Download the graphic first, then attach it in the WhatsApp chat that just opened."); };
    g("bfb").onclick = () => window.open("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(link()), "_blank", "noopener");
    const cp = async (t, ok) => { try { await navigator.clipboard.writeText(t); alert(ok); } catch (_) { prompt("Copy this:", t); } };
    g("bcm").onclick = () => { read(); cp(msg(), "Message copied."); };
    g("bcl").onclick = () => cp(link(), "Link copied.");
  }
})();
