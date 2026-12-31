/* AI Calling Centre screen. All data comes from /api/comms/calling. */
(function () {
  const D = window.DCF, esc = (s) => D.esc(s);
  const ST = { queued: ["Queued", "grey"], calling: ["Calling", "warn"], completed: ["Completed", "ok"], no_answer: ["No answer", "grey"], busy: ["Busy", "grey"], failed: ["Failed", "bad"], wrong_number: ["Wrong number", "bad"], opted_out: ["Asked to stop", "bad"], callback_requested: ["Call back", "gold"], wants_human: ["Wants a leader", "gold"], cancelled: ["Cancelled", "grey"] };
  const pill = (s) => { const x = ST[s] || [s, ""]; return `<span class="pill ${x[1]}">${esc(x[0])}</span>`; };
  const when = (i) => i ? new Date(i).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }) : "";
  const can = () => ["super_admin", "content_admin"].includes(D.ctx.role);
  const empty = (t, x) => `<div class="empty"><svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8"/></svg><b>${esc(t)}</b><div>${esc(x)}</div></div>`;
  const kpi = (l, v, s) => `<div class="card kpi"><div class="lbl">${esc(l)}</div><div class="val">${esc(v)}</div><div class="sub">${esc(s)}</div></div>`;
  const modal = (h) => { const m = document.createElement("div"); m.className = "modal"; m.innerHTML = `<div role="dialog" aria-modal="true">${h}<p style="text-align:right;margin:1rem 0 0"><button class="btn ghost" data-x>Close</button></p></div>`; m.onclick = (e) => { if (e.target === m || e.target.dataset.x !== undefined) m.remove(); }; document.body.appendChild(m); return m; };
  const call = (b) => D.api("calling", b);

  D.tabs.calling = async () => {
    const view = D.callView || "overview", V = D.ctx.V, mine = D.ctx.tab();
    const seg = `<div class="seg" id="cseg">${[["overview", "Overview"], ["queue", "Calls"], ["scripts", "Scripts"], ["consent", "Consent & do-not-call"]].map((s) => `<button data-v="${s[0]}" class="${view === s[0] ? "on" : ""}">${s[1]}</button>`).join("")}</div>`;
    V.innerHTML = `<div class="ph"><div><h2>AI Calling Centre</h2><p>Every call starts by saying it is the DCF UNN automated assistant, calling from Dunamis Campus Fellowship, University of Nigeria, Nsukka.</p></div><div>${seg}</div></div><div id="cbody"><div class="skel"></div></div>`;
    document.getElementById("cseg").onclick = (e) => { const v = e.target.dataset.v; if (v) { D.callView = v; D.tabs.calling(); } };
    try { await ({ overview, queue, scripts, consent }[view])(document.getElementById("cbody")); }
    catch (e) { if (D.ctx.tab() === mine) document.getElementById("cbody").innerHTML = `<div class="banner"><div>${esc(e.message)}</div></div>`; }
  };

  async function overview(el) {
    const o = await call({ action: "overview" });
    el.innerHTML = (o.provider_ready ? `<div class="banner info"><div><b>Voice provider connected.</b> Calls are placed between 8:00 and 20:00 Lagos time${o.open_now ? " (open now)" : " (closed now)"}.</div></div>`
      : `<div class="banner"><div><b>No voice provider is connected yet.</b> You can set up scripts, record consent and queue calls, but nothing will be dialled until a voice provider is connected (see the setup guide). Calls stay safely queued.</div></div>`) +
      `<div class="grid kpis">${kpi("Calls, 30 days", o.calls_30_days, "All outcomes")}${kpi("Completed", o.by_status.completed || 0, "Calls that connected")}${kpi("Want a leader", (o.by_status.wants_human || 0) + (o.by_status.callback_requested || 0), "Need a human follow-up")}${kpi("Agreed to calls", o.consented, "Members who said yes")}${kpi("Do-not-call", o.do_not_call, "Numbers never called")}${kpi("Active scripts", o.scripts, "Editable call scripts")}</div>
      <div class="card" style="margin-top:1rem"><h3>How every call works</h3><ol style="margin:.4rem 0 0 1.1rem;line-height:1.7"><li>The assistant opens with the approved DCF UNN introduction. This opening is built into the system and cannot be edited away.</li><li>It explains why it is calling, then listens and answers only from approved DCF information.</li><li>It never claims to be a pastor or leader and offers to arrange a human leader.</li><li>If someone asks to stop, the number is added to the do-not-call list at once.</li><li>The outcome of every call is recorded here.</li></ol></div>`;
  }

  async function queue(el) {
    const { calls } = await call({ action: "log" });
    const w = can();
    el.innerHTML = `<div class="card"><h3>Calls ${w ? `<span><button class="btn sm" id="sched">Schedule calls</button> <button class="btn sm ghost" id="bday">Queue birthday calls</button> <button class="btn sm ghost" id="dial">Place queued calls now</button></span>` : ""}</h3><div class="scroll">${calls.length ? `<table class="tbl"><thead><tr><th>Member</th><th>Script</th><th>Status</th><th>Outcome</th><th>When</th>${w ? "<th></th>" : ""}</tr></thead><tbody>${calls.map((c) => `<tr><td><b>${esc(c.recipient_name || "")}</b></td><td>${esc(String(c.script_key || "").replace(/_/g, " "))}</td><td>${pill(c.status)}</td><td>${esc(c.outcome_note || "")}${c.duration_seconds ? ` <small class="msg">(${c.duration_seconds}s)</small>` : ""}</td><td>${esc(when(c.ended_at || c.created_at))}</td>${w ? `<td>${["queued", "calling"].includes(c.status) ? `<select data-out="${c.id}"><option value="">Record outcome…</option>${["completed", "no_answer", "busy", "wants_human", "callback_requested", "wrong_number", "opted_out", "cancelled"].map((s) => `<option value="${s}">${ST[s][0]}</option>`).join("")}</select>` : ""}</td>` : ""}</tr>`).join("")}</tbody></table>` : empty("No calls yet", "Schedule calls to members who have agreed to receive them.")}</div></div>`;
    el.onchange = async (e) => { const id = e.target.dataset.out; if (!id || !e.target.value) return; const note = prompt("Add a short note (optional):") || ""; try { await call({ action: "log_update", id, status: e.target.value, note }); } catch (x) { alert(x.message); } D.tabs.calling(); };
    if (!w) return;
    const bd = document.getElementById("bday"); if (bd) bd.onclick = async (b) => { b.target.disabled = true; try { const r = await call({ action: "birthday_queue" }); alert(r.queued ? `${r.queued} birthday call(s) queued for today. Press "Place queued calls now" to send them.` : "No birthday calls to queue today (nobody with a birthday has agreed to phone calls, or they are already queued)."); } catch (x) { alert(x.message); } b.target.disabled = false; };
    document.getElementById("dial").onclick = async (b) => { b.target.disabled = true; try { const r = await call({ action: "dial" }); alert(r.message || `${r.dialled} call(s) sent to the voice provider${r.held ? `, ${r.held} not placed (consent or do-not-call changed)` : ""}.`); } catch (x) { alert(x.message); } D.tabs.calling(); };
    document.getElementById("sched").onclick = schedule;
  }

  async function schedule() {
    const [{ scripts }, { members }] = await Promise.all([call({ action: "scripts" }), call({ action: "eligible" })]);
    const ok = members.filter((m) => !m.blocked), no = members.length - ok.length;
    const m = modal(`<h3>Schedule calls</h3><label>Script<select id="ss">${scripts.filter((s) => s.is_active).map((s) => `<option value="${s.id}">${esc(s.title)}</option>`).join("")}</select></label>
      <label>Approved details for this call (event name, date, venue, or announcement text). The assistant may only state what you write here.<textarea id="sd" rows="3" maxlength="500"></textarea></label>
      <p><b>Who to call</b> <small class="msg">Only members who agreed to phone calls and are not on the do-not-call list can be chosen. ${no} other approved members are not eligible.</small></p>
      <div style="max-height:240px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:.4rem .7rem">${ok.length ? `<label style="margin:.2rem 0"><input type="checkbox" id="sa" style="display:inline;width:auto"> <b>Select all (${ok.length})</b></label>` + ok.map((x) => `<label style="margin:.2rem 0"><input type="checkbox" class="sm" value="${x.id}" style="display:inline;width:auto"> ${esc(x.full_name)} <small class="msg">${esc(x.department || "")}${x.best_time ? " · " + esc(x.best_time) : ""}</small></label>`).join("") : empty("Nobody is eligible yet", "Record consent in the Consent tab first.")}</div>
      <p><button class="btn" id="go" ${ok.length ? "" : "disabled"}>Queue calls</button> <span class="msg" id="gm"></span></p>`);
    m.querySelector("#sa") && (m.querySelector("#sa").onchange = (e) => m.querySelectorAll(".sm").forEach((c) => c.checked = e.target.checked));
    m.querySelector("#go").onclick = async () => { const ids = [...m.querySelectorAll(".sm:checked")].map((c) => c.value); if (!ids.length) return (m.querySelector("#gm").textContent = "Choose at least one person."); try { const r = await call({ action: "schedule", script_id: m.querySelector("#ss").value, member_ids: ids, details: m.querySelector("#sd").value }); m.remove(); alert(`${r.queued} call(s) queued.`); D.callView = "queue"; D.tabs.calling(); } catch (x) { m.querySelector("#gm").textContent = x.message; } };
  }

  async function scripts(el) {
    const { scripts } = await call({ action: "scripts" }), w = can();
    el.innerHTML = `<div class="banner info"><div>These are the conversation scripts for each type of call. You can edit everything here without any code, including the opening line. The opening must always say it is the DCF UNN automated assistant, and the system will not save it otherwise.</div></div>${w ? `<p><button class="btn" id="ns">New script</button></p>` : ""}<div class="grid two">${scripts.map((s) => `<div class="card"><h3>${esc(s.title)} <span class="pill ${s.is_active ? "ok" : "grey"}">${s.is_active ? "active" : "off"}</span></h3><p class="msg" style="margin:.2rem 0">Call purpose: <i>${esc(s.purpose)}</i></p><p style="font-size:.88rem;white-space:pre-wrap">${esc(s.guide)}</p><p><button class="btn sm ghost" data-pv="${s.id}">Preview call</button> ${w ? `<button class="btn sm" data-ed="${s.id}">Edit</button>` : ""}</p></div>`).join("")}</div>`;
    const by = Object.fromEntries(scripts.map((s) => [s.id, s]));
    el.onclick = async (e) => {
      if (e.target.id === "ns") return form({});
      if (e.target.dataset.ed) return form(by[e.target.dataset.ed]);
      if (e.target.dataset.pv) { try { const r = await call({ action: "preview", script_id: e.target.dataset.pv, name: "Chika Okafor", details: "(approved details for the call appear here)" }); modal(`<h3>What the assistant says first</h3><pre>${esc(r.opening)}</pre><h3>Full instructions given to the voice assistant</h3><pre>${esc(r.system_prompt)}</pre>`); } catch (x) { alert(x.message); } }
    };
  }
  const DEF = { full: "Hello, good day. Am I speaking with {name}?\n\nMy name is the DCF UNN automated assistant, and I'm calling from Dunamis Campus Fellowship, University of Nigeria, Nsukka.\n\nHow are you doing today?\n\nWe're reaching out regarding {purpose}. Is this a convenient time to talk?", short: "Hello, good day. This is the automated assistant calling from Dunamis Campus Fellowship, UNN. How are you doing today?" };
  function form(s) {
    const m = modal(`<h3>${s.id ? "Edit script" : "New script"}</h3><label>Title<input id="t" value="${esc(s.title || "")}" maxlength="120"></label><label>Call purpose (finishes the sentence "We're reaching out regarding …")<input id="p" value="${esc(s.purpose || "")}" maxlength="200"></label>
      <label>Conversation guide (what the assistant may discuss. It will only use approved facts.)<textarea id="g" rows="6" maxlength="3000">${esc(s.guide || "")}</textarea></label>
      <label>What the assistant says first. Use <code>{name}</code> for the person's first name and <code>{purpose}</code> for the call purpose. It must say it is the DCF UNN automated assistant calling from Dunamis Campus Fellowship.<textarea id="ot" rows="6" maxlength="800">${esc(s.opening_text || (s.opening_style === "short" ? DEF.short : DEF.full))}</textarea></label>
      <label>If the text above is cleared, use<select id="o"><option value="full" ${s.opening_style !== "short" ? "selected" : ""}>Full introduction</option><option value="short" ${s.opening_style === "short" ? "selected" : ""}>Short introduction</option></select></label>
      <label><input type="checkbox" id="a" style="display:inline;width:auto" ${s.is_active === false ? "" : "checked"}> Active</label><p><button class="btn" id="sv">Save script</button> <span class="msg" id="sm"></span></p>`);
    m.querySelector("#sv").onclick = async () => { try { await call({ action: "script_save", id: s.id, title: m.querySelector("#t").value, purpose: m.querySelector("#p").value, guide: m.querySelector("#g").value, opening_style: m.querySelector("#o").value, opening_text: m.querySelector("#ot").value, is_active: m.querySelector("#a").checked }); m.remove(); D.tabs.calling(); } catch (x) { m.querySelector("#sm").textContent = x.message; } };
  }

  async function consent(el) {
    const [{ members }, { numbers }] = await Promise.all([call({ action: "eligible" }), call({ action: "dnc_list" })]), w = can();
    el.innerHTML = `<div class="grid two"><div class="card scroll" style="grid-column:1/-1"><h3>Who has agreed to phone calls</h3><p class="msg">Tick only when the member has actually said yes (in person, in writing or on a call). Nobody is called without it.</p>${members.length ? `<table class="tbl"><thead><tr><th>Member</th><th>Department</th><th>Agreed to calls</th><th>Best time</th><th>Status</th></tr></thead><tbody>${members.map((m) => `<tr><td><b>${esc(m.full_name)}</b></td><td>${esc(m.department || "")}</td><td><input type="checkbox" data-c="${m.id}" ${m.consent ? "checked" : ""} ${w ? "" : "disabled"} aria-label="Agreed to calls: ${esc(m.full_name)}"></td><td><input data-bt="${m.id}" value="${esc(m.best_time || "")}" placeholder="e.g. evenings" ${w ? "" : "disabled"} style="width:9rem"></td><td>${m.blocked ? `<span class="pill ${m.blocked.includes("do-not-call") ? "bad" : "grey"}">${esc(m.blocked)}</span>` : `<span class="pill ok">can be called</span>`}</td></tr>`).join("")}</tbody></table>` : empty("No approved members yet", "Approve registrations first.")}</div>
      <div class="card" style="grid-column:1/-1"><h3>Do-not-call list ${w ? `<button class="btn sm" id="da">Add a number</button>` : ""}</h3>${numbers.length ? numbers.map((n) => `<div class="act"><div style="flex:1"><b>${esc(n.phone_key)}</b> <span class="msg">${esc(n.reason || "")}</span><div class="msg" style="margin:0;font-size:.78rem">Added ${esc(when(n.created_at))} by ${esc(n.added_by || "system")}</div></div>${D.ctx.role === "super_admin" ? `<button class="danger sm" data-rm="${n.id}">Remove</button>` : ""}</div>`).join("") : empty("The list is empty", "Anyone who asks not to be called is added here automatically.")}</div></div>`;
    const save = async (id, yes) => { const bt = el.querySelector(`[data-bt="${id}"]`).value; try { await call({ action: "consent", member_id: id, call_opt_in: yes, best_time: bt }); } catch (x) { alert(x.message); D.tabs.calling(); } };
    el.onchange = (e) => { if (e.target.dataset.c) save(e.target.dataset.c, e.target.checked); else if (e.target.dataset.bt) { const c = el.querySelector(`[data-c="${e.target.dataset.bt}"]`); if (c && c.checked) save(e.target.dataset.bt, true); } };
    el.onclick = async (e) => {
      if (e.target.dataset.rm) { if (!confirm("Remove this number from the do-not-call list? Only do this if the person has asked to be called again.")) return; try { await call({ action: "dnc_remove", id: e.target.dataset.rm }); } catch (x) { alert(x.message); } D.tabs.calling(); }
      if (e.target.id === "da") { const p = prompt("Phone number to never call:"); if (!p) return; const r = prompt("Reason (optional):") || ""; try { await call({ action: "dnc_add", phone: p, reason: r }); } catch (x) { alert(x.message); } D.tabs.calling(); }
    };
  }
})();
