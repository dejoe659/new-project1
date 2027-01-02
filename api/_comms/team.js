// People and settings for the admin dashboard.
//   Any administrator:  people (administrators, care team, faculty coordinators), rules (automations), status (what is connected)
//   Super administrator: rule_set, admin_role, admin_remove
const { SB, srv, hasSrv, adminHeaders } = require("./db");
const { adminAuth } = require("./admin-auth");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MODULES = ["overview","members","visitors","departments","leadership","events","attendance","followup","calling","announcements","report","notifications","users","settings","care","academic","alumni","testimonies","gallery","sermons"];
const SITE_KEYS = { about_vision: "text", about_mission: "text", about_mandate: "list", about_commitment: "text", about_taglines: "list", contact_info: "object", site_notice: "object", unn_logo_url: "text" };
const ROLES = ["super_admin", "content_admin", "moderator"], MODES = ["disabled", "automatic", "approval"], CHANNELS = ["email", "sms", "whatsapp"];
class Bad extends Error { constructor(m, c = 400) { super(m); this.code = c; } }
async function emails() {
  const r = await fetch(`${SB()}/auth/v1/admin/users?page=1&per_page=1000`, { headers: adminHeaders() });
  const j = r.ok ? await r.json() : { users: [] };
  return Object.fromEntries((j.users || []).map((u) => [u.id, u.email]));
}
const cleanModules = (m) => (Array.isArray(m) ? [...new Set(m.filter((x) => MODULES.includes(x)))] : null);
async function audit(me, action, id, details = {}) {
  try { await srv("admin_audit_logs", { method: "POST", body: JSON.stringify({ admin_user_id: me.id, admin_email: me.email, admin_role: me.role, action, entity: "team", entity_id: id || null, details }) }); } catch (e) { console.error("team audit not written:", action); }
}
const any = {
  async people() {
    const [admins, care, coords, em] = await Promise.all([srv("admins?select=user_id,role,modules,created_at&order=created_at.asc&limit=200"), srv("care_team?select=email,role&limit=200"),
      srv("academic_coordinators?select=email,name,active,faculty_ids&limit=500"), emails()]);
    return { admins: admins.map((a) => ({ user_id: a.user_id, email: em[a.user_id] || "(unknown)", role: a.role, modules: a.modules || null, since: a.created_at })),
      care_team: care.map((c) => ({ email: c.email, role: c.role })), coordinators: coords.map((c) => ({ email: c.email, name: c.name, active: c.active, faculties: (c.faculty_ids || []).length })) };
  },
  async site() { const rows = await srv("site_settings?select=key,value,updated_at,updated_by&limit=50"); return { settings: Object.fromEntries(rows.map((r) => [r.key, r])), modules: MODULES }; },
  async rules() { return { rules: await srv("automation_rules?select=key,mode,channels,updated_at&order=key.asc&limit=50") }; },
  async status() {
    const e = process.env;
    return { email: !!(e.GMAIL_USER && e.GMAIL_APP_PASSWORD), sms: !!(e.TERMII_API_KEY && e.TERMII_SENDER_ID), whatsapp: !!(e.WHATSAPP_TOKEN && e.WHATSAPP_PHONE_ID), voice: !!e.VOICE_WEBHOOK_URL || !!(e.ELEVENLABS_API_KEY && e.ELEVENLABS_AGENT_ID && e.ELEVENLABS_PHONE_NUMBER_ID), elevenlabs_key: !!e.ELEVENLABS_API_KEY, cron_protected: !!e.CRON_SECRET, server_key: hasSrv() };
  },
};
const boss = {
  async rule_set(b, me) {
    if (!MODES.includes(b.mode)) throw new Bad("Choose disabled, automatic or approval.");
    const channels = [...new Set((Array.isArray(b.channels) ? b.channels : []).filter((c) => CHANNELS.includes(c)))];
    const hit = await srv(`automation_rules?key=eq.${encodeURIComponent(String(b.key))}`, { method: "PATCH", json: true, headers: { Prefer: "return=representation" }, body: JSON.stringify({ mode: b.mode, channels, updated_by: me.id, updated_at: new Date().toISOString() }) });
    if (!hit.length) throw new Bad("Unknown automation.", 404);
    await audit(me, "automation_rule_set", null, { key: b.key, mode: b.mode, channels }); return { ok: true };
  },
  async admin_role(b, me) {
    if (!UUID.test(String(b.user_id)) || !ROLES.includes(b.role)) throw new Bad("Choose an administrator and a role.");
    if (b.user_id === me.id) throw new Bad("You cannot change your own role.");
    await srv(`admins?user_id=eq.${b.user_id}`, { method: "PATCH", body: JSON.stringify({ role: b.role }) }); await audit(me, "admin_role_change", b.user_id, { role: b.role }); return { ok: true };
  },
  async admin_add(b, me) {
    const email = String(b.email || "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Bad("Enter a valid email address.");
    if (!ROLES.includes(b.role)) throw new Bad("Choose a role.");
    const modules = cleanModules(b.modules);
    const list = await fetch(`${SB()}/auth/v1/admin/users?page=1&per_page=1000`, { headers: adminHeaders() }).then((r) => (r.ok ? r.json() : { users: [] }));
    let user = (list.users || []).find((u) => (u.email || "").toLowerCase() === email), invited = false;
    if (!user) {
      const r = await fetch(`${SB()}/auth/v1/invite`, { method: "POST", headers: { ...adminHeaders(), "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      if (!r.ok) throw new Bad("Could not invite that email. " + (await r.text()).slice(0, 120), 502);
      user = await r.json(); invited = true;
    }
    if (!UUID.test(String(user.id))) throw new Bad("Could not create that user.", 502);
    await srv("admins?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ user_id: user.id, role: b.role, modules }) });
    await audit(me, "admin_add", user.id, { email, role: b.role, modules }); return { ok: true, invited };
  },
  async admin_modules(b, me) {
    if (!UUID.test(String(b.user_id))) throw new Bad("Choose an administrator.");
    const modules = cleanModules(b.modules);
    await srv(`admins?user_id=eq.${b.user_id}`, { method: "PATCH", body: JSON.stringify({ modules }) }); await audit(me, "admin_modules", b.user_id, { modules }); return { ok: true };
  },
  async site_set(b, me) {
    const kind = SITE_KEYS[b.key]; if (!kind) throw new Bad("Unknown setting.");
    let v = b.value;
    if (kind === "text") { v = String(v || "").trim(); if (!v || v.length > 3000) throw new Bad("Enter some text (up to 3000 characters)."); }
    else if (kind === "list") { if (!Array.isArray(v) || !v.length || v.length > 12) throw new Bad("Provide between 1 and 12 items."); v = v.map((x) => { const o = {}; for (const k of Object.keys(x || {})) o[String(k).slice(0, 20)] = String(x[k] ?? "").trim().slice(0, 1500); return o; }); }
    else { if (!v || typeof v !== "object" || Array.isArray(v)) throw new Bad("Invalid value."); const o = {}; for (const k of Object.keys(v)) o[String(k).slice(0, 20)] = typeof v[k] === "boolean" ? v[k] : String(v[k] ?? "").trim().slice(0, 600); v = o; }
    await srv("site_settings?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: b.key, value: v, updated_at: new Date().toISOString(), updated_by: me.email }) });
    await audit(me, "site_set", null, { key: b.key }); return { ok: true };
  },
  async admin_remove(b, me) {
    if (!UUID.test(String(b.user_id))) throw new Bad("Choose an administrator.");
    if (b.user_id === me.id) throw new Bad("You cannot remove yourself.");
    await srv(`admins?user_id=eq.${b.user_id}`, { method: "DELETE" }); await audit(me, "admin_remove", b.user_id); return { ok: true };
  },
};
const editors = {
  // Notices for the public website bell (super / content administrators)
  async notif_add(b, me) {
    const title = String(b.title || "").trim(), body = String(b.body || "").trim(), link = String(b.link || "").trim(), days = Math.min(60, Math.max(1, Number(b.days) || 7));
    if (title.length < 2 || title.length > 80) throw new Bad("Give the notice a short title (up to 80 characters)."); if (body.length < 2 || body.length > 300) throw new Bad("Write the notice (up to 300 characters).");
    if (link && !/^(\/[A-Za-z0-9_.\/#?=&-]*|https:\/\/[^\s]+)$/.test(link)) throw new Bad("A link must start with / (a page on this site) or https://.");
    await srv("public_notifications", { method: "POST", body: JSON.stringify({ title, body, link: link || null, expires_at: new Date(Date.now() + days * 864e5).toISOString(), created_by: me.email }) });
    await audit(me, "notif_add", null, { title }); return { ok: true };
  },
  async notif_remove(b, me) {
    if (!UUID.test(String(b.id))) throw new Bad("Choose a notice."); await srv(`public_notifications?id=eq.${b.id}`, { method: "DELETE" }); await audit(me, "notif_remove", b.id); return { ok: true };
  },
  async notif_list() { return { notices: await srv("public_notifications?select=id,title,body,link,expires_at,created_by,created_at&order=created_at.desc&limit=50") }; },
};
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only." });
  if (!hasSrv()) return res.status(503).json({ error: "Server key missing." });
  const me = await adminAuth(req, res); if (!me) return; const b = req.body || {};
  try {
    let out;
    if (any[b.action]) out = await any[b.action](b);
    else if (boss[b.action]) { if (me.role !== "super_admin") throw new Bad("Only a super administrator can do that.", 403); out = await boss[b.action](b, me); }
    else if (editors[b.action]) { if (me.role === "moderator") throw new Bad("Moderators cannot send website notices.", 403); out = await editors[b.action](b, me); }
    else throw new Bad("Unknown action.");
    return res.status(200).json(out);
  } catch (e) { if (e instanceof Bad) return res.status(e.code).json({ error: e.message }); throw e; }
};
