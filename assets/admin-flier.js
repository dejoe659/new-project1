// Birthday fliers: a branded 1080x1350 picture (DCF logo + UNN logo) made in the browser, ready to download and share.
// The UNN logo is not bundled: an administrator uploads the official file once (saved for everyone when a super administrator does it).
(() => {
  const D = window.DCF; if (!D) return;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const W = 1080, H = 1350, NAVY = "#0b1f4d", ROYAL = "#14307a", GOLD = "#c9a227", GOLD2 = "#e6c75c";
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const DEFAULT_MSG = "We thank God for your life and pray that this new year brings you grace, joy, good health and success.";
  const state = { members: [], sel: null, msg: DEFAULT_MSG, unn: null, dcf: null, photo: null, photoNote: "", q: "" };

  const loadImg = (src, cors) => new Promise((ok) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const lagosToday = () => new Date(Date.now() + 36e5).toISOString().slice(0, 10);
  const nextBirthday = (dob, today) => { const [y] = today.split("-").map(Number), md = String(dob).slice(5, 10); let d = new Date(`${y}-${md}T12:00:00Z`); if (isNaN(d)) d = new Date(`${y}-02-28T12:00:00Z`); if (d.toISOString().slice(0, 10) < today) d = new Date(`${y + 1}-${md}T12:00:00Z`); if (isNaN(d)) d = new Date(`${y + 1}-02-28T12:00:00Z`); return d.toISOString().slice(0, 10); };
  const daysUntil = (day, today) => Math.round((new Date(day + "T12:00:00Z") - new Date(today + "T12:00:00Z")) / 864e5);
  const prettyDay = (md) => { const [m, d] = md.split("-").map(Number); return `${d} ${MONTHS[m - 1]}`; };
  const first = (n) => String(n || "").trim().split(/\s+/)[0];

  function wrap(ctx, text, maxW) { const words = String(text).split(/\s+/), lines = []; let cur = ""; for (const w of words) { const t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); return lines; }
  function fit(ctx, text, font, maxW, start, min) { let s = start; do { ctx.font = font(s); if (ctx.measureText(text).width <= maxW) break; s -= 2; } while (s > min); return s; }
  function spaced(ctx, text, x, y, gap) { const chars = [...text]; const w = chars.reduce((a, c) => a + ctx.measureText(c).width + gap, -gap); let cx = x - w / 2; ctx.textAlign = "left"; for (const c of chars) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + gap; } ctx.textAlign = "center"; }
  function circleImg(ctx, img, cx, cy, r) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip(); const s = Math.max((r * 2) / img.width, (r * 2) / img.height), w = img.width * s, h = img.height * s; ctx.drawImage(img, cx - w / 2, cy - h / 2 + (h > r * 2 ? -r * 0.08 : 0), w, h); ctx.restore(); }
  function containImg(ctx, img, cx, cy, box) { const s = Math.min(box / img.width, box / img.height), w = img.width * s, h = img.height * s; ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h); }

  function draw(canvas) {
    const ctx = canvas.getContext("2d"); canvas.width = W; canvas.height = H; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    // background
    const g = ctx.createLinearGradient(0, 0, W * 0.6, H); g.addColorStop(0, NAVY); g.addColorStop(1, ROYAL); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const rg = ctx.createRadialGradient(W / 2, 690, 60, W / 2, 690, 620); rg.addColorStop(0, "rgba(201,162,39,.30)"); rg.addColorStop(1, "rgba(201,162,39,0)"); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    // sparkles (fixed pattern so the flier is the same every time)
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { const x = rnd() * W, y = 230 + rnd() * 900, r = 2 + rnd() * 5; if (Math.hypot(x - W / 2, y - 690) < 300) continue; ctx.fillStyle = `rgba(230,199,92,${0.25 + rnd() * 0.5})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    for (let i = 0; i < 14; i++) { const x = 70 + rnd() * (W - 140), y = 260 + rnd() * 820; if (Math.hypot(x - W / 2, y - 690) < 320) continue; ctx.save(); ctx.translate(x, y); ctx.rotate(rnd() * 3); ctx.fillStyle = "rgba(230,199,92,.55)"; ctx.fillRect(-9, -3, 18, 6); ctx.restore(); }
    // frame
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.strokeRect(30, 30, W - 60, H - 60); ctx.strokeStyle = "rgba(201,162,39,.4)"; ctx.lineWidth = 1.5; ctx.strokeRect(44, 44, W - 88, H - 88);
    // header: DCF logo, name, UNN logo
    const hy = 150, R = 66;
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(150, hy, R + 6, 0, 7); ctx.fill();
    if (state.dcf) circleImg(ctx, state.dcf, 150, hy, R); ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(150, hy, R + 6, 0, 7); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = '800 38px Fraunces, Georgia, serif'; ctx.fillText("Dunamis Campus Fellowship", W / 2, hy - 2);
    ctx.fillStyle = GOLD2; ctx.font = '600 22px "Libre Franklin", sans-serif'; spaced(ctx, "UNIVERSITY OF NIGERIA, NSUKKA", W / 2, hy + 38, 3);
    if (state.unn) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(W - 150, hy, R + 6, 0, 7); ctx.fill(); containImg(ctx, state.unn, W - 150, hy, R * 1.6); ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(W - 150, hy, R + 6, 0, 7); ctx.stroke(); }
    ctx.strokeStyle = "rgba(201,162,39,.7)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(110, 262); ctx.lineTo(W - 110, 262); ctx.stroke();
    // title
    ctx.fillStyle = GOLD2; ctx.font = '600 34px "Libre Franklin", sans-serif'; spaced(ctx, "H A P P Y", W / 2, 316, 10);
    const tg = ctx.createLinearGradient(0, 340, 0, 470); tg.addColorStop(0, "#fff"); tg.addColorStop(1, "#f1dd8f"); ctx.fillStyle = tg; ctx.font = '800 176px Fraunces, Georgia, serif'; ctx.fillText("Birthday", W / 2, 462);
    // photo
    const m = state.sel, cx = W / 2, cy = 722, pr = 188;
    ctx.strokeStyle = "rgba(201,162,39,.45)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, pr + 34, 0, 7); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(cx, cy, pr + 14, 0, 7); ctx.fill();
    ctx.fillStyle = NAVY; ctx.beginPath(); ctx.arc(cx, cy, pr + 4, 0, 7); ctx.fill();
    if (state.photo) circleImg(ctx, state.photo, cx, cy, pr);
    else { const pg = ctx.createLinearGradient(cx - pr, cy - pr, cx + pr, cy + pr); pg.addColorStop(0, "#1d3f91"); pg.addColorStop(1, "#0b1f4d"); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 7); ctx.fill(); ctx.fillStyle = GOLD2; ctx.font = '800 150px Fraunces, Georgia, serif'; const ini = (m ? m.full_name : "DCF").split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase(); ctx.fillText(ini, cx, cy + 52); }
    // name
    const name = m ? m.full_name : "Member name"; ctx.fillStyle = "#fff"; fit(ctx, name, (s) => `800 ${s}px Fraunces, Georgia, serif`, W - 200, 86, 44); ctx.fillText(name, W / 2, 1012);
    const sub = m ? [m.department, m.level && "Level " + m.level].filter(Boolean).join("  ·  ") : ""; if (sub) { ctx.fillStyle = GOLD2; ctx.font = '600 28px "Libre Franklin", sans-serif'; ctx.fillText(sub, W / 2, 1056); }
    if (m && m.date_of_birth) { ctx.fillStyle = GOLD; ctx.font = '800 34px Fraunces, Georgia, serif'; ctx.fillText(prettyDay(String(m.date_of_birth).slice(5, 10)), W / 2, sub ? 1102 : 1070); }
    // message
    ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.font = 'italic 400 28px "Libre Franklin", sans-serif'; const lines = wrap(ctx, state.msg, 800).slice(0, 3); const my = (m && m.date_of_birth ? 1150 : 1116); lines.forEach((l, i) => ctx.fillText(l, W / 2, my + i * 36));
    // footer band
    ctx.fillStyle = GOLD; ctx.fillRect(30, H - 112, W - 60, 82);
    ctx.fillStyle = NAVY; ctx.font = '800 34px Fraunces, Georgia, serif'; spaced(ctx, "WIN.  BUILD.  COMMISSION.", W / 2, H - 66, 4);
    ctx.font = '600 20px "Libre Franklin", sans-serif'; ctx.fillText("DCF UNN  ·  Campus Revival  ·  Generational Impact", W / 2, H - 40);
  }

  async function loadFonts() { try { await Promise.all(['800 40px Fraunces', '600 40px Fraunces', '400 20px "Libre Franklin"', '600 20px "Libre Franklin"', 'italic 400 20px "Libre Franklin"'].map((f) => document.fonts.load(f))); } catch (_) {} }
  async function setPhoto() { state.photo = null; state.photoNote = ""; const m = state.sel; if (m && m.photo_url) { state.photo = await loadImg(m.photo_url, true); if (!state.photo) state.photoNote = "Their photo could not be loaded, so their initials are shown."; } else if (m) state.photoNote = "No photo on file, so their initials are shown."; }
  async function loadUnn() { let url = null; try { const r = await D.api("team", { action: "site" }); url = r.settings && r.settings.unn_logo_url && r.settings.unn_logo_url.value; } catch (_) {} if (url) state.unn = await loadImg(url, true); if (!state.unn) { try { const d = localStorage.getItem("dcf_unn_logo"); if (d) state.unn = await loadImg(d); } catch (_) {} } }

  D.tabs.fliers = async () => {
    const V = D.ctx.V; V.innerHTML = `<div class="ph"><div><h2>Birthday fliers</h2><p>Pick a member to make a branded flier with the DCF and UNN logos, then download it to share.</p></div></div><div class="skel"></div>`;
    const today = lagosToday(), { data, error } = await D.ctx.sb.from("members").select("id,full_name,department,level,date_of_birth,photo_url").eq("review_status", "approved").order("full_name"); if (error) { V.textContent = error.message; return; }
    state.members = (data || []).map((m) => ({ ...m, next: m.date_of_birth ? nextBirthday(m.date_of_birth, today) : null })).map((m) => ({ ...m, days: m.next ? daysUntil(m.next, today) : null }));
    if (!state.dcf) state.dcf = await loadImg("/assets/logo.jpg"); await Promise.all([loadUnn(), loadFonts()]);
    const soon = state.members.filter((m) => m.days !== null && m.days <= 30).sort((a, b) => a.days - b.days);
    if (!state.sel && soon.length) { state.sel = soon[0]; await setPhoto(); }
    V.innerHTML = `<div class="ph"><div><h2>Birthday fliers</h2><p>Pick a member to make a branded flier with the DCF and UNN logos, then download it to share.</p></div></div>
      <div class="flwrap"><div class="card fllist"><h3>Members</h3><input id="flq" class="search" placeholder="Search by name" aria-label="Search members"><div id="fll"></div></div>
      <div><div class="card flprev"><canvas id="flc" aria-label="Birthday flier preview"></canvas></div>
      <div class="card" style="margin-top:1rem"><label>Message on the flier<textarea id="flm" rows="2" maxlength="180">${esc(state.msg)}</textarea></label>
      <p id="fln" class="msg">${esc(state.photoNote)}</p>
      <p><button class="btn" id="fld">Download flier (PNG)</button> <button class="btn ghost" id="fls">Share on WhatsApp</button> <label class="btn ghost" style="display:inline-block;cursor:pointer;margin:0">${state.unn ? "Change UNN logo" : "Upload UNN logo"}<input type="file" id="flu" accept="image/png,image/jpeg,image/webp" hidden></label></p>
      ${state.unn ? "" : `<p class="msg">The UNN logo is not on the flier yet. Upload the official University of Nigeria logo file once (a PNG with a clear background works best) and it will appear on every flier.</p>`}</div></div></div>`;
    const cv = document.getElementById("flc"), list = document.getElementById("fll"), q = document.getElementById("flq");
    const redraw = () => { draw(cv); };
    const rows = () => { const t = state.q.toLowerCase(), pool = t ? state.members.filter((m) => m.full_name.toLowerCase().includes(t)) : soon.length ? soon : state.members.slice(0, 40); const label = t ? "" : soon.length ? `<div class="msg" style="margin:.3rem 0">Birthdays in the next 30 days</div>` : `<div class="msg" style="margin:.3rem 0">No birthdays in the next 30 days. Search to pick anyone.</div>`;
      list.innerHTML = label + pool.slice(0, 60).map((m) => `<button class="flrow ${state.sel && state.sel.id === m.id ? "on" : ""}" data-id="${m.id}"><b>${esc(m.full_name)}</b><small>${m.date_of_birth ? esc(prettyDay(String(m.date_of_birth).slice(5, 10))) + (m.days === 0 ? " · today" : m.days === 1 ? " · tomorrow" : m.days !== null && m.days <= 30 ? ` · in ${m.days} days` : "") : "no birthday on file"}</small></button>`).join("") || `<p class="msg">No members found.</p>`; };
    rows(); redraw();
    q.oninput = () => { state.q = q.value; rows(); };
    list.onclick = async (e) => { const b = e.target.closest("[data-id]"); if (!b) return; state.sel = state.members.find((m) => m.id === b.dataset.id); await setPhoto(); document.getElementById("fln").textContent = state.photoNote; rows(); redraw(); };
    document.getElementById("flm").oninput = (e) => { state.msg = e.target.value || DEFAULT_MSG; redraw(); };
    document.getElementById("fld").onclick = () => { try { cv.toBlob((b) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `birthday-${(state.sel ? first(state.sel.full_name) : "dcf").toLowerCase()}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, "image/png"); } catch (x) { alert("Could not make the picture. " + x.message); } };
    document.getElementById("fls").onclick = () => { const n = state.sel ? first(state.sel.full_name) : "our member"; window.open("https://wa.me/?text=" + encodeURIComponent(`Happy birthday, ${n}! 🎉 ${state.msg} — DCF UNN`), "_blank", "noopener"); alert("Download the flier first, then attach it in the WhatsApp chat that just opened."); };
    document.getElementById("flu").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 3145728) return alert("That file is over 3 MB."); const url = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); }); const img = await loadImg(url); if (!img) return alert("That file is not a usable picture.");
      try { localStorage.setItem("dcf_unn_logo", url.length < 900000 ? url : ""); } catch (_) {}
      if (D.ctx.role === "super_admin") { try { const path = "brand/unn-logo-" + Date.now() + "." + (f.type.split("/")[1] || "png"), up = await D.ctx.sb.storage.from("gallery").upload(path, f, { contentType: f.type }); if (!up.error) await D.api("team", { action: "site_set", key: "unn_logo_url", value: D.ctx.sbUrl + "/storage/v1/object/public/gallery/" + path }); } catch (_) {} }
      state.unn = img; D.tabs.fliers(); };
  };
})();
