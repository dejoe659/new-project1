// Birthday management for the dashboard.
//   Any administrator:           list, history          (a moderator sees masked contact details)
//   Super / content administrator: save, approve, publish, cancel, retry, templates_save
// A celebration goes draft -> approved -> published (automatically on the birthday, or at once with "publish"). Only approved rows are ever published.
// The graphic itself is drawn in the admin's browser and uploaded to our own storage; this module only accepts URLs from our own bucket.
const { SB, srv, hasSrv } = require("./db");
const { adminAuth } = require("./admin-auth");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lagosDay = (d = new Date()) => new Date(d.getTime() + 36e5).toISOString().slice(0, 10);
const LAYOUT_KEYS = ["editorial", "royal", "institutional", "classic", "cover", "ribbon"];
const LEVELS = ["100", "200", "300", "400", "500", "600", "Postgraduate", "Staff", "Alumni", "Other"];
const VERSES = [
  { ref: "Numbers 6:24-26", text: "The LORD bless thee, and keep thee: The LORD make his face shine upon thee, and be gracious unto thee: The LORD lift up his countenance upon thee, and give thee peace." },
  { ref: "Jeremiah 29:11", text: "For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end." },
  { ref: "Psalm 118:24", text: "This is the day which the LORD hath made; we will rejoice and be glad in it." },
  { ref: "Proverbs 3:5-6", text: "Trust in the LORD with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths." },
  { ref: "Psalm 20:4", text: "Grant thee according to thine own heart, and fulfil all thy counsel." },
  { ref: "Joshua 1:9", text: "Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest." },
  { ref: "Philippians 4:13", text: "I can do all things through Christ which strengtheneth me." },
  { ref: "Psalm 1:3", text: "And he shall be like a tree planted by the rivers of water, that bringeth forth his fruit in his season; his leaf also shall not wither; and whatsoever he doeth shall prosper." },
  { ref: "Isaiah 41:10", text: "Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness." },
  { ref: "Proverbs 4:18", text: "But the path of the just is as the shining light, that shineth more and more unto the perfect day." },
  { ref: "3 John 1:2", text: "Beloved, I wish above all things that thou mayest prosper and be in health, even as thy soul prospereth." },
  { ref: "Psalm 90:12", text: "So teach us to number our days, that we may apply our hearts unto wisdom." },
];
class Bad extends Error { constructor(m, c = 400) { super(m); this.code = c; } }
const clean = (v, n) => String(v ?? "").trim().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, n);
const ownUrl = (u) => !u || (typeof u === "string" && (u.startsWith(SB() + "/storage/v1/object/public/gallery/") || u.startsWith(SB() + "/storage/v1/object/public/member-photos/")));
const mask = (s, kind) => { s = String(s || ""); if (!s) return ""; if (kind === "email") { const [a, d] = s.split("@"); return (a || "").slice(0, 1) + "***@" + (d || ""); } return s.slice(0, 4) + "****" + s.slice(-2); };
// next date (on or after `from`) on which month/day falls; 29 Feb is celebrated on 28 Feb in a non-leap year
function nextDate(month, day, from = lagosDay()) {
  const y0 = Number(from.slice(0, 4)), pad = (n) => String(n).padStart(2, "0");
  for (const y of [y0, y0 + 1, y0 + 2, y0 + 4]) {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0, d = month === 2 && day === 29 && !leap ? 28 : day, iso = `${y}-${pad(month)}-${pad(d)}`;
    if (iso >= from && new Date(iso + "T12:00:00Z").getUTCDate() === d) return iso;
  }
  throw new Bad("That is not a valid date.");
}
async function audit(me, action, id, details = {}) {
  try { await srv("admin_audit_logs", { method: "POST", body: JSON.stringify({ admin_user_id: me.id, admin_email: me.email, admin_role: me.role, action, entity: "birthday", entity_id: id || null, details }) }); } catch (_) {}
}
const get = async (id) => { if (!UUID.test(String(id))) throw new Bad("Choose a celebration."); const [r] = await srv(`birthday_celebrations?id=eq.${id}&limit=1`); if (!r) throw new Bad("Celebration not found.", 404); return r; };
const patch = async (id, body) => (await srv(`birthday_celebrations?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ ...body, updated_at: new Date().toISOString() }) }))[0];

const staff = {
  async list() {
    const today = lagosDay(), from = lagosDay(new Date(Date.now() - 14 * 864e5));
    const [rows, members, t] = await Promise.all([
      srv(`birthday_celebrations?celebrate_on=gte.${from}&order=celebrate_on.asc&limit=300`),
      srv("members?review_status=eq.approved&date_of_birth=not.is.null&select=id,full_name,department,level,date_of_birth,photo_url,hide_birthday&limit=5000"),
      srv("site_settings?key=eq.birthday_templates&select=value&limit=1"),
    ]);
    const have = new Set(rows.map((r) => r.member_id + "|" + r.celebrate_on)), upcoming = [];
    for (const m of members) {
      const month = Number(String(m.date_of_birth).slice(5, 7)), day = Number(String(m.date_of_birth).slice(8, 10)); let on; try { on = nextDate(month, day, today); } catch (_) { continue; }
      if ((new Date(on + "T12:00:00Z") - new Date(today + "T12:00:00Z")) / 864e5 > 30 || have.has(m.id + "|" + on)) continue;
      upcoming.push({ member_id: m.id, full_name: m.full_name, department: m.department, level: m.level, birth_month: month, birth_day: day, celebrate_on: on, photo_url: m.photo_url, hide_public: !!m.hide_birthday });
    }
    upcoming.sort((a, b) => a.celebrate_on.localeCompare(b.celebrate_on) || a.full_name.localeCompare(b.full_name));
    return { today, social_ready: require("./social").ready(), celebrations: rows, upcoming, verses: VERSES, levels: LEVELS, templates: (t[0] && t[0].value) || null, defaults: cycle().BIRTHDAY_TPL };
  },
  async history(b, me) {
    const c = await get(b.id); if (!c.member_id) return { messages: [], calls: [], contact: null };
    const since = new Date(new Date(c.celebrate_on + "T00:00:00Z").getTime() - 3 * 864e5).toISOString();
    const [m, messages, calls] = await Promise.all([
      srv(`members?id=eq.${c.member_id}&select=email,phone&limit=1`),
      srv(`message_queue?member_id=eq.${c.member_id}&category=eq.birthday&created_at=gte.${since}&select=id,channel,status,attempts,max_attempts,last_error,sent_at,created_at,subject,body&order=created_at.desc&limit=20`),
      srv(`call_log?member_id=eq.${c.member_id}&script_key=eq.birthday_wish&created_at=gte.${since}&select=id,status,created_at,outcome_note&order=created_at.desc&limit=10`),
    ]);
    const full = me.role !== "moderator", e = m[0] || {};
    return { messages, calls, contact: { email: full ? e.email : mask(e.email, "email"), phone: full ? e.phone : mask(e.phone, "phone"), masked: !full } };
  },
};
const cycle = () => require("./member-cycle");
staff.preview = async (b) => {   // exactly what the celebrant would receive, built by the same code the daily job uses
  const c = await get(b.id), [t] = await srv("site_settings?key=eq.birthday_templates&select=value&limit=1");
  return cycle().birthdayWording(c.full_name, { ...c, status: "published" }, t && t.value);
};
// After a celebration goes live: Facebook / Instagram posting. It never blocks or fails the approval.
const social = async (row) => { try { await require("./social").postAll(row); } catch (_) {} };
const write = {
  async save(b, me) {
    const name = clean(b.full_name, 120); if (name.length < 2) throw new Bad("Enter the celebrant's full name.");
    const month = Number(b.birth_month), day = Number(b.birth_day); if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31)) throw new Bad("Choose the birthday month and day.");
    const level = clean(b.level, 20); if (level && !LEVELS.includes(level)) throw new Bad("Choose a level from the list.");
    if (!ownUrl(b.photo_url)) throw new Bad("That photo did not come from the upload box.");
    const comment = clean(b.comment, 600) || null, vr = clean(b.verse_ref, 60) || null, vt = clean(b.verse_text, 500) || null;
    const mid = b.member_id && UUID.test(String(b.member_id)) ? b.member_id : null;
    const body = { member_id: mid, full_name: name, department: clean(b.department, 120) || null, level: level || null, birth_month: month, birth_day: day, photo_url: b.photo_url || null, comment, verse_ref: vr, verse_text: vt, hide_public: !!b.hide_public, layout: LAYOUT_KEYS.includes(b.layout) ? b.layout : "royal" };
    let row;
    if (b.id) {
      const cur = await get(b.id); if (cur.status === "cancelled") throw new Bad("This celebration was cancelled. Create a new one if you need it.");
      body.celebrate_on = (cur.birth_month === month && cur.birth_day === day) ? cur.celebrate_on : nextDate(month, day);
      const changed = ["full_name", "department", "level", "photo_url", "comment", "verse_ref", "verse_text", "layout"].some((k) => (cur[k] || null) !== (body[k] || null)) || body.celebrate_on !== cur.celebrate_on;
      if (changed && cur.status !== "draft") { body.status = "draft"; body.graphic_url = null; body.approved_by = null; body.approved_at = null; body.published_at = null; }   // any change needs a fresh approval
      row = await patch(b.id, body);
    } else {
      body.celebrate_on = nextDate(month, day);
      try { row = (await srv("birthday_celebrations", { method: "POST", json: true, headers: { Prefer: "return=representation" }, body: JSON.stringify(body) }))[0]; }
      catch (e) { throw new Bad("There is already a celebration for this person on that date. Open it from the list instead.", 409); }
    }
    if (mid) await srv(`members?id=eq.${mid}`, { method: "PATCH", body: JSON.stringify({ hide_birthday: !!b.hide_public }) });
    await audit(me, "birthday_save", row.id, { name, status: row.status }); return { ok: true, celebration: row };
  },
  async approve(b, me) {
    const c = await get(b.id);
    if (c.status === "cancelled") throw new Bad("This celebration was cancelled.");
    if (c.status === "published") throw new Bad("Already published.");
    if (!c.comment || c.comment.length < 10) throw new Bad("Write the birthday appreciation message first.");
    if (!c.verse_ref || !c.verse_text) throw new Bad("Choose a Bible verse first.");
    if (!b.graphic_url || !ownUrl(b.graphic_url) || !String(b.graphic_url).includes("/birthdays/")) throw new Bad("The graphic was not saved. Try again.");
    const today = lagosDay(), live = c.celebrate_on <= today;
    const r = await patch(c.id, { status: live ? "published" : "approved", graphic_url: b.graphic_url, approved_by: me.email, approved_at: new Date().toISOString(), published_at: live ? new Date().toISOString() : null });
    await audit(me, live ? "birthday_approve_publish" : "birthday_approve", c.id, { on: c.celebrate_on });
    if (live) await social(r); return { ok: true, celebration: r };
  },
  async publish(b, me) {
    const c = await get(b.id); if (c.status !== "approved") throw new Bad(c.status === "published" ? "Already published." : "Approve it first. Unapproved graphics are never published.");
    const r = await patch(c.id, { status: "published", published_at: new Date().toISOString() }); await audit(me, "birthday_publish", c.id); await social(r); return { ok: true, celebration: r };
  },
  async social_post(b, me) {
    const c = await get(b.id); if (c.status !== "published") throw new Bad("Only a published celebration can be posted."); if (c.hide_public) throw new Bad("This celebrant asked not to be shown publicly.");
    const r = await require("./social").postAll(c, { retryFailed: true }); await audit(me, "birthday_social", c.id, r); const [n] = await srv(`birthday_celebrations?id=eq.${c.id}&limit=1`); return { ok: true, result: r, celebration: n };
  },
  async cancel(b, me) { const c = await get(b.id); const r = await patch(c.id, { status: "cancelled", published_at: null }); await audit(me, "birthday_cancel", c.id); return { ok: true, celebration: r }; },
  async retry(b, me) {
    if (!UUID.test(String(b.queue_id))) throw new Bad("Choose a message.");
    const [q] = await srv(`message_queue?id=eq.${b.queue_id}&category=eq.birthday&status=eq.failed&select=id,attempts&limit=1`); if (!q) throw new Bad("Only a failed birthday message can be retried.");
    // exactly one more attempt, then it is dead-lettered again if it fails
    await srv(`message_queue?id=eq.${q.id}&status=eq.failed`, { method: "PATCH", body: JSON.stringify({ status: "scheduled", max_attempts: q.attempts + 1, next_attempt_at: new Date().toISOString(), dead_lettered_at: null, last_error: null }) });
    await audit(me, "birthday_retry", q.id); return { ok: true };
  },
  async templates_save(b, me) {
    const t = b.templates || {}, v = { email_subject: clean(t.email_subject, 160), email_body: clean(t.email_body, 3000), sms: clean(t.sms, 400) };
    for (const k of Object.keys(v)) if (!v[k]) throw new Bad("Every template needs some text.");
    await srv("site_settings?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: "birthday_templates", value: v, updated_at: new Date().toISOString(), updated_by: me.email }) });
    await audit(me, "birthday_templates", null); return { ok: true };
  },
};
// Public, no login: who has a birthday in the next 30 days, as "Ada O." and the day and month only (no photo, department or contact).
// Members who hid their birthday, and cancelled celebrations, are left out.
async function upcomingPublic() {
  const today = lagosDay(), [members, cels] = await Promise.all([
    srv("members?review_status=eq.approved&date_of_birth=not.is.null&hide_birthday=eq.false&select=id,full_name,date_of_birth&limit=5000"),
    srv(`birthday_celebrations?celebrate_on=gt.${today}&select=member_id,full_name,status,hide_public&limit=500`)]);
  const out = [], off = new Set(cels.filter((c) => c.status === "cancelled" || c.hide_public).map((c) => c.member_id || "n:" + String(c.full_name).toLowerCase()));
  for (const m of members) {
    if (off.has(m.id) || off.has("n:" + String(m.full_name).toLowerCase())) continue;
    const month = Number(String(m.date_of_birth).slice(5, 7)), day = Number(String(m.date_of_birth).slice(8, 10)); let on; try { on = nextDate(month, day, lagosDay(new Date(Date.now() + 36e5 + 864e5))); } catch (_) { continue; }
    const n = Math.round((new Date(on + "T12:00:00Z") - new Date(today + "T12:00:00Z")) / 864e5); if (n < 1 || n > 30) continue;
    const parts = String(m.full_name).trim().split(/\s+/), name = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
    out.push({ name, on, days: n });
  }
  out.sort((a, b) => a.on.localeCompare(b.on) || a.name.localeCompare(b.name)); return out.slice(0, 60);
}
module.exports = async (req, res) => {
  if (req.method === "GET") { try { const list = await upcomingPublic(); res.setHeader("Cache-Control", "public, s-maxage=1800, stale-while-revalidate=3600"); return res.status(200).json({ upcoming: list }); } catch (e) { return res.status(200).json({ upcoming: [] }); } }
  if (req.method !== "POST") return res.status(405).json({ error: "POST only." });
  if (!hasSrv()) return res.status(503).json({ error: "Server key missing." });
  const me = await adminAuth(req, res); if (!me) return; const b = req.body || {};
  try {
    let out;
    if (staff[b.action]) out = await staff[b.action](b, me);
    else if (write[b.action]) { if (me.role === "moderator") throw new Bad("Moderators can view birthdays but not change them.", 403); out = await write[b.action](b, me); }
    else throw new Bad("Unknown action.");
    return res.status(200).json(out);
  } catch (e) { if (e instanceof Bad) return res.status(e.code).json({ error: e.message }); throw e; }
};
module.exports.VERSES = VERSES; module.exports.nextDate = nextDate; module.exports.LEVELS = LEVELS;
