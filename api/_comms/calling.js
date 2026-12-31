// AI Calling Centre. Every call identifies itself as the DCF UNN automated assistant, and the opening is built here in code
// (not from the editable script), so no edit can remove the identity.
//   Staff:  POST /api/comms/calling { action: overview | scripts | preview | eligible | dnc_list | log }          (any administrator)
//   Write:  { action: script_save | consent | schedule | dial | log_update | dnc_add }                           (super_admin or content_admin)
//   Super:  { action: dnc_remove }
//   Voice provider callback: { action: "result" } with  Authorization: Bearer VOICE_CALLBACK_SECRET
// Rules enforced for every call: the member must have said yes to phone calls (admin-recorded consent), must not be on the
// do-not-call list, must have a valid number, and calls are only placed 8:00-20:00 Lagos time. "opted_out" ends all future calls.
// Actually placing a call needs a voice provider: set VOICE_WEBHOOK_URL (+ VOICE_WEBHOOK_SECRET) in Vercel. Without it, nothing is dialled.
const crypto = require("crypto");
const { srv, hasSrv } = require("./db");
const { adminAuth } = require("./admin-auth");
const { normalize } = require("./phone");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = ["queued", "calling", "completed", "no_answer", "busy", "failed", "wrong_number", "opted_out", "callback_requested", "wants_human", "cancelled"];
const FINAL = ["completed", "no_answer", "busy", "failed", "wrong_number", "opted_out", "callback_requested", "wants_human", "cancelled"];
const enc = encodeURIComponent;
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
class Bad extends Error { constructor(msg, code = 400) { super(msg); this.code = code; } }
const keyOf = (phone) => { const n = normalize(phone); return n.ok ? n.digits.slice(-10) : null; };
const clock = { now: () => new Date() };
const lagosHour = (d = clock.now()) => new Date(d.getTime() + 36e5).getUTCHours();
const inCallingHours = (d = clock.now()) => { const h = lagosHour(d); return h >= 8 && h < 20; };
const eleven = () => !!(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_AGENT_ID && process.env.ELEVENLABS_PHONE_NUMBER_ID);
const providerReady = () => !!process.env.VOICE_WEBHOOK_URL || eleven();
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// ---------- what the assistant says first. Fixed wording from the DCF brief.
const DEFAULT_FULL = "Hello, good day. Am I speaking with {name}?\n\nMy name is the DCF UNN automated assistant, and I'm calling from Dunamis Campus Fellowship, University of Nigeria, Nsukka.\n\nHow are you doing today?\n\nWe're reaching out regarding {purpose}. Is this a convenient time to talk?";
const DEFAULT_SHORT = "Hello, good day. This is the automated assistant calling from Dunamis Campus Fellowship, UNN. How are you doing today?";
// An administrator may reword the opening, but it must always say who is calling.
const identityOk = (t) => /dcf unn|dunamis campus fellowship/i.test(t) && /automated assistant/i.test(t);
function opening(name, script) {
  const first = String(name || "").trim().split(/\s+/)[0] || "there", purpose = script ? script.purpose : "the fellowship";
  const t = script && script.opening_text && identityOk(script.opening_text) ? script.opening_text : (script && script.opening_style === "short" ? DEFAULT_SHORT : DEFAULT_FULL);
  return t.replace(/\{name\}/g, first).replace(/\{purpose\}/g, purpose);
}
const RULES = [
  "Identify yourself as the DCF UNN automated assistant, calling from Dunamis Campus Fellowship, University of Nigeria, Nsukka, at the start of every call.",
  "Explain the reason for calling and address the person respectfully.",
  "Let the person respond. Listen before answering and do not interrupt unnecessarily.",
  "Speak only from the approved DCF information below. Never invent event dates, programme details or announcements. If you do not know, say a leader will follow up.",
  "Never claim to be a pastor, minister or human fellowship leader. You are an automated assistant.",
  "Offer to arrange contact with an appropriate human leader when needed (prayer needs, problems, complaints, questions you cannot answer).",
  "If the person asks to stop, to not be called again, or to end the call, respect it immediately, apologise politely, and report the outcome as opted_out or ended.",
  "Sound warm, respectful, friendly, calm, caring, clear and natural, not like an advertisement.",
  "At the end, report the outcome: completed, no_answer, wants_human, callback_requested, wrong_number, or opted_out, with a one-line note.",
];
async function approvedFacts(extra) {
  const sched = await srv("meeting_schedule?is_active=eq.true&select=title,weekday,start_time,venue&order=weekday.asc&limit=20").catch(() => []);
  const days = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const lines = sched.map((s) => `- ${s.title}: ${days[s.weekday]}s at ${String(s.start_time).slice(0, 5)}${s.venue ? ", " + s.venue : ""}`);
  return `Regular meetings:\n${lines.join("\n") || "- (none listed)"}` + (extra ? `\n\nApproved details for this call:\n${text(extra, 1500)}` : "");
}
async function systemPrompt(script, name, extra) {
  return `You are the DCF UNN automated assistant, making a phone call for Dunamis Campus Fellowship, University of Nigeria, Nsukka.\n\nSTART THE CALL WITH EXACTLY THIS:\n"${opening(name, script)}"\n\nRULES (never break these):\n${RULES.map((r, i) => `${i + 1}. ${r}`).join("\n")}\n\nPURPOSE OF THIS CALL: ${script.title}\n${script.guide}\n\nAPPROVED INFORMATION (the only facts you may state):\n${await approvedFacts(extra)}`;
}

// ---------- eligibility
async function gates(member, pref, dnc) {
  const k = keyOf(member.phone);
  if (!k) return "invalid phone number";
  if (dnc.has(k)) return "on the do-not-call list";
  if (!pref || !pref.call_opt_in) return "no consent for phone calls";
  return null;
}
async function loadGate() {
  const [prefs, dnc] = await Promise.all([srv("call_preferences?select=member_id,call_opt_in,best_time,note&limit=5000"), srv("do_not_call?select=phone_key&limit=20000")]);
  return { pref: Object.fromEntries(prefs.map((p) => [p.member_id, p])), dnc: new Set(dnc.map((d) => d.phone_key)) };
}

// Birthday calls: queue a friendly call for each member whose birthday is today (29 Feb counts on 28 Feb in other years).
// Same gates as every call (recorded consent, not on do-not-call, valid number). Calls are placed by the "Place queued calls" step, only 8:00-20:00 Lagos.
async function birthdayCalls(today) {
  today = today || new Date(Date.now() + 36e5).toISOString().slice(0, 10);
  const [y, mo, d] = today.split("-").map(Number), leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0, md = `${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const [s] = await srv("call_scripts?key=eq.birthday_wish&is_active=eq.true&select=id,key&limit=1"); if (!s) return { queued: 0, note: "no birthday script" };
  const [members, g] = await Promise.all([srv("members?review_status=eq.approved&date_of_birth=not.is.null&select=id,full_name,phone,date_of_birth&limit=5000"), loadGate()]);
  const rows = [], skipped = {};
  for (const m of members) {
    const b = String(m.date_of_birth).slice(5, 10); if (!(b === md || (b === "02-29" && !leap && md === "02-28"))) continue;
    const why = await gates(m, g.pref[m.id], g.dnc); if (why) { skipped[why] = (skipped[why] || 0) + 1; continue; }
    rows.push({ idempotency_key: `call:birthday_wish:${m.id}:${today}`, member_id: m.id, script_id: s.id, script_key: s.key, recipient_name: m.full_name, phone_key: keyOf(m.phone), status: "queued", created_by: "automatic" });
  }
  if (rows.length) await srv("call_log?on_conflict=idempotency_key", { method: "POST", body: JSON.stringify(rows), headers: { Prefer: "resolution=ignore-duplicates,return=minimal" } });
  return { queued: rows.length, skipped };
}

async function addDnc(me, { phone, member_id, reason }) {
  const k = keyOf(phone); if (!k) throw new Bad("That is not a valid phone number.");
  await srv("do_not_call?on_conflict=phone_key", { method: "POST", body: JSON.stringify({ phone_key: k, member_id: member_id || null, reason: text(reason, 200) || null, added_by: me ? me.email : "provider" }), headers: { Prefer: "resolution=ignore-duplicates,return=minimal" } });
  if (member_id) await srv("call_preferences?on_conflict=member_id", { method: "POST", body: JSON.stringify({ member_id, call_opt_in: false, source: "opted out", updated_by: me ? me.email : "provider", updated_at: new Date().toISOString() }), headers: { Prefer: "resolution=merge-duplicates,return=minimal" } });
  await srv(`call_log?phone_key=eq.${k}&status=eq.queued`, { method: "PATCH", body: JSON.stringify({ status: "cancelled", outcome_note: "Cancelled: number added to the do-not-call list" }) });
}
async function audit(me, action, id, details = {}) {
  try { await srv("admin_audit_logs", { method: "POST", body: JSON.stringify({ admin_user_id: me.id, admin_email: me.email, admin_role: me.role, action, entity: "calling", entity_id: id || null, details }) }); }
  catch (e) { console.error("calling audit not written:", action, e.message); }
}

const staff = {
  async overview() {
    const since = enc(new Date(Date.now() - 30 * 864e5).toISOString());
    const [log, dnc, prefs, scripts] = await Promise.all([
      srv(`call_log?created_at=gte.${since}&select=status&limit=20000`), srv("do_not_call?select=id&limit=20000"),
      srv("call_preferences?call_opt_in=eq.true&select=member_id&limit=20000"), srv("call_scripts?select=id&is_active=eq.true&limit=100")]);
    const by = {}; for (const r of log) by[r.status] = (by[r.status] || 0) + 1;
    return { provider_ready: providerReady(), calling_hours: "08:00-20:00 (Lagos)", open_now: inCallingHours(), calls_30_days: log.length, by_status: by, do_not_call: dnc.length, consented: prefs.length, scripts: scripts.length };
  },
  async scripts() { return { scripts: await srv("call_scripts?select=*&order=created_at.asc&limit=100") }; },
  async preview(b) {
    const [s] = await srv(`call_scripts?id=eq.${enc(b.script_id)}&select=*&limit=1`); if (!s) throw new Bad("Script not found.", 404);
    const name = text(b.name, 80) || "Chika Okafor";
    return { opening: opening(name, s), system_prompt: await systemPrompt(s, name, b.details) };
  },
  async eligible() {
    const [members, g] = await Promise.all([srv("members?review_status=eq.approved&select=id,full_name,phone,department,level&order=full_name.asc&limit=5000"), loadGate()]);
    return { members: await Promise.all(members.map(async (m) => ({ ...m, phone: undefined, has_phone: !!keyOf(m.phone), consent: !!(g.pref[m.id] && g.pref[m.id].call_opt_in), best_time: (g.pref[m.id] || {}).best_time || null, blocked: await gates(m, g.pref[m.id], g.dnc) }))) };
  },
  async dnc_list() { return { numbers: (await srv("do_not_call?select=id,member_id,reason,added_by,created_at,phone_key&order=created_at.desc&limit=1000")).map((d) => ({ ...d, phone_key: "…" + d.phone_key.slice(-4) })) }; },
  async log(b) { const lim = Math.min(200, Math.max(1, Number(b.limit) || 100)); return { calls: await srv(`call_log?select=id,member_id,recipient_name,script_key,status,outcome_note,duration_seconds,provider,scheduled_for,started_at,ended_at,created_by,created_at&order=created_at.desc&limit=${lim}`) }; },
};
const write = {
  async script_save(b, me) {
    const ot = text(b.opening_text, 800);
    if (ot && !identityOk(ot)) throw new Bad("The opening must say that it is the DCF UNN automated assistant calling from Dunamis Campus Fellowship.");
    const row = { opening_text: ot || null, title: text(b.title, 120), purpose: text(b.purpose, 200), guide: text(b.guide, 3000), opening_style: b.opening_style === "short" ? "short" : "full", is_active: b.is_active !== false, updated_by: me.email, updated_at: new Date().toISOString() };
    if (!row.title || !row.purpose || !row.guide) throw new Bad("Title, call purpose and conversation guide are all required.");
    if (b.id) { if (!UUID.test(b.id)) throw new Bad("Bad id."); await srv(`call_scripts?id=eq.${b.id}`, { method: "PATCH", body: JSON.stringify(row) }); await audit(me, "call_script_update", b.id); return { ok: true }; }
    const key = text(b.key, 40).toLowerCase().replace(/[^a-z0-9_]/g, "_") || row.title.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 40);
    await srv("call_scripts", { method: "POST", body: JSON.stringify({ key, ...row }) }); await audit(me, "call_script_create", null, { key }); return { ok: true };
  },
  async consent(b, me) {
    if (!UUID.test(String(b.member_id))) throw new Bad("Choose a member.");
    const [m] = await srv(`members?id=eq.${b.member_id}&select=id,phone&limit=1`); if (!m) throw new Bad("Member not found.", 404);
    const yes = b.call_opt_in === true;
    if (yes) { const k = keyOf(m.phone); if (k && (await srv(`do_not_call?phone_key=eq.${k}&select=id&limit=1`)).length) throw new Bad("This number is on the do-not-call list. A super administrator must remove it first."); }
    await srv("call_preferences?on_conflict=member_id", { method: "POST", body: JSON.stringify({ member_id: b.member_id, call_opt_in: yes, best_time: text(b.best_time, 80) || null, note: text(b.note, 200) || null, source: text(b.source, 60) || "recorded by administrator", updated_by: me.email, updated_at: new Date().toISOString() }), headers: { Prefer: "resolution=merge-duplicates,return=minimal" } });
    await audit(me, yes ? "call_consent_given" : "call_consent_withdrawn", b.member_id); return { ok: true };
  },
  async schedule(b, me) {
    const [s] = await srv(`call_scripts?id=eq.${enc(String(b.script_id))}&is_active=eq.true&select=*&limit=1`); if (!s) throw new Bad("Choose an active script.");
    const ids = [...new Set((Array.isArray(b.member_ids) ? b.member_ids : []).filter((x) => UUID.test(String(x))))].slice(0, 200);
    if (!ids.length) throw new Bad("Choose at least one member.");
    const members = await srv(`members?id=in.(${ids.join(",")})&review_status=eq.approved&select=id,full_name,phone&limit=300`), g = await loadGate();
    const day = new Date(Date.now() + 36e5).toISOString().slice(0, 10), rows = [], skipped = {};
    for (const m of members) {
      const why = await gates(m, g.pref[m.id], g.dnc); if (why) { skipped[why] = (skipped[why] || 0) + 1; continue; }
      rows.push({ idempotency_key: `call:${s.key}:${m.id}:${day}`, member_id: m.id, script_id: s.id, script_key: s.key, recipient_name: m.full_name, phone_key: keyOf(m.phone), status: "queued", outcome_note: text(b.details, 500) || null, created_by: me.email });
    }
    if (rows.length) await srv("call_log?on_conflict=idempotency_key", { method: "POST", body: JSON.stringify(rows), headers: { Prefer: "resolution=ignore-duplicates,return=minimal" } });
    await audit(me, "call_scheduled", s.id, { count: rows.length }); return { queued: rows.length, skipped };
  },
  // Sends queued calls to the voice provider. Safe to press twice: a call is claimed before it is sent.
  async birthday_queue(b, me) { const r = await birthdayCalls(); await audit(me, "birthday_calls_queued", null, { queued: r.queued }); return r; },
  async dial(b, me) {
    if (!providerReady()) return { dialled: 0, provider_ready: false, message: "No voice provider is connected yet, so nothing was dialled. Calls stay queued." };
    if (!inCallingHours()) return { dialled: 0, provider_ready: true, message: "Calls are only placed between 8:00 and 20:00 Lagos time." };
    const g = await loadGate(), queued = await srv("call_log?status=eq.queued&order=created_at.asc&limit=10"); let dialled = 0, held = 0;
    for (const c of queued) {
      const [m] = c.member_id ? await srv(`members?id=eq.${c.member_id}&select=id,full_name,phone&limit=1`) : [null];
      const [s] = c.script_id ? await srv(`call_scripts?id=eq.${c.script_id}&select=*&limit=1`) : [null];
      const why = !m || !s ? "member or script missing" : await gates(m, g.pref[m.id], g.dnc);
      if (why) { await srv(`call_log?id=eq.${c.id}&status=eq.queued`, { method: "PATCH", body: JSON.stringify({ status: "cancelled", outcome_note: "Not called: " + why }) }); held++; continue; }
      const mine = await srv(`call_log?id=eq.${c.id}&status=eq.queued`, { method: "PATCH", json: true, headers: { Prefer: "return=representation" }, body: JSON.stringify({ status: "calling", started_at: new Date().toISOString(), provider: "webhook" }) });
      if (!mine.length) continue;
      try {
        const to = normalize(m.phone).e164, prompt = await systemPrompt(s, m.full_name, c.outcome_note); let r;
        if (eleven()) {
          // ElevenLabs agent: the agent's own prompt carries the DCF UNN identity rules; these variables fill the mandatory opening.
          const path = process.env.ELEVENLABS_TELEPHONY === "sip" ? "sip-trunk" : "twilio";
          r = await fetch("https://api.elevenlabs.io/v1/convai/" + path + "/outbound-call", { method: "POST", headers: { "Content-Type": "application/json", "xi-api-key": process.env.ELEVENLABS_API_KEY },
            body: JSON.stringify({ agent_id: process.env.ELEVENLABS_AGENT_ID, agent_phone_number_id: process.env.ELEVENLABS_PHONE_NUMBER_ID, to_number: to, conversation_initiation_client_data: { dynamic_variables: { member_name: m.full_name, call_purpose: s.purpose || "a message from the fellowship", call_guide: String(s.guide || "").slice(0, 1500) } } }) });
          if (r.ok) { try { const j = await r.json(); await srv(`call_log?id=eq.${c.id}`, { method: "PATCH", body: JSON.stringify({ provider: "elevenlabs", outcome_note: "ElevenLabs conversation " + (j.conversation_id || "") }) }); } catch (_) {} }
        } else {
          r = await fetch(process.env.VOICE_WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (process.env.VOICE_WEBHOOK_SECRET || "") },
            body: JSON.stringify({ call_id: c.id, to, caller_identity: "DCF UNN", opening: opening(m.full_name, s), system_prompt: prompt, callback: { action: "result" } }) });
        }
        if (!r.ok) throw new Error("provider " + r.status); dialled++;
      } catch (e) { await srv(`call_log?id=eq.${c.id}`, { method: "PATCH", body: JSON.stringify({ status: "failed", outcome_note: "Could not reach the voice provider", ended_at: new Date().toISOString() }) }); }
    }
    await audit(me, "call_dial_run", null, { dialled, held }); return { dialled, held, provider_ready: true };
  },
  async log_update(b, me) {
    if (!UUID.test(String(b.id)) || !FINAL.includes(b.status)) throw new Bad("Choose a call and an outcome.");
    const [c] = await srv(`call_log?id=eq.${b.id}&select=id,member_id,phone_key&limit=1`); if (!c) throw new Bad("Call not found.", 404);
    await srv(`call_log?id=eq.${b.id}`, { method: "PATCH", body: JSON.stringify({ status: b.status, outcome_note: text(b.note, 500) || null, ended_at: new Date().toISOString() }) });
    if (b.status === "opted_out" && c.phone_key) await addDnc(me, { phone: "0" + c.phone_key, member_id: c.member_id, reason: "Asked not to be called" });
    await audit(me, "call_outcome_recorded", b.id, { status: b.status }); return { ok: true };
  },
  async dnc_add(b, me) {
    let phone = b.phone, member_id = UUID.test(String(b.member_id)) ? b.member_id : null;
    if (member_id && !phone) { const [m] = await srv(`members?id=eq.${member_id}&select=phone&limit=1`); phone = m && m.phone; }
    await addDnc(me, { phone, member_id, reason: b.reason }); await audit(me, "dnc_add", member_id); return { ok: true };
  },
};
const boss = {
  async dnc_remove(b, me) { if (!UUID.test(String(b.id))) throw new Bad("Bad id."); await srv(`do_not_call?id=eq.${b.id}`, { method: "DELETE" }); await audit(me, "dnc_remove", b.id); return { ok: true }; },
};

// The voice provider reports how a call went.
async function result(req, res) {
  const secret = process.env.VOICE_CALLBACK_SECRET;
  if (!secret || !same(req.headers.authorization || "", "Bearer " + secret)) return res.status(401).json({ error: "Unauthorized" });
  const b = req.body || {};
  if (!UUID.test(String(b.call_id)) || !FINAL.includes(b.status)) return res.status(400).json({ error: "Bad result." });
  const [c] = await srv(`call_log?id=eq.${b.call_id}&select=id,member_id,phone_key&limit=1`); if (!c) return res.status(404).json({ error: "Unknown call." });
  await srv(`call_log?id=eq.${b.call_id}`, { method: "PATCH", body: JSON.stringify({ status: b.status, outcome_note: text(b.note, 500) || null, duration_seconds: Number.isFinite(+b.duration_seconds) ? Math.max(0, Math.round(+b.duration_seconds)) : null, provider_call_id: text(b.provider_call_id, 80) || null, ended_at: new Date().toISOString() }) });
  if (b.status === "opted_out" && c.phone_key) await addDnc(null, { phone: "0" + c.phone_key, member_id: c.member_id, reason: "Asked not to be called (on a call)" });
  return res.status(200).json({ ok: true });
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only." });
  if (!hasSrv()) return res.status(503).json({ error: "Server key missing." });
  const b = req.body || {};
  if (b.action === "result") return result(req, res);
  const me = await adminAuth(req, res); if (!me) return;
  try {
    let out;
    if (staff[b.action]) out = await staff[b.action](b);
    else if (write[b.action]) { if (!["super_admin", "content_admin"].includes(me.role)) throw new Bad("You do not have permission to do that.", 403); out = await write[b.action](b, me); }
    else if (boss[b.action]) { if (me.role !== "super_admin") throw new Bad("Only a super administrator can do that.", 403); out = await boss[b.action](b, me); }
    else throw new Bad("Unknown action.");
    return res.status(200).json(out);
  } catch (e) { if (e instanceof Bad) return res.status(e.code).json({ error: e.message }); throw e; }
};
module.exports.birthdayCalls = birthdayCalls; module.exports.opening = opening; module.exports.DEFAULTS = { full: DEFAULT_FULL, short: DEFAULT_SHORT }; module.exports.systemPrompt = systemPrompt; module.exports.inCallingHours = inCallingHours; module.exports.clock = clock;
