// Three automatic messages for members, all from the daily job (08:00 Lagos). Each only runs when its rule in automation_rules
// is "automatic", uses the same consent / opt-out checks as every message, and has a unique key so nothing is ever sent twice.
//   birthday          - on their birthday (29 Feb falls on 28 Feb in other years)
//   meeting_reminder  - the morning of each regular service in meeting_schedule
//   attendance_thanks - the day after a service, a short thank-you to members who came
const { srv } = require("./db");
const queue = require("./queue");
const { firstName } = require("./absence");
const PROVIDER = { email: "gmail", sms: "termii", whatsapp: "whatsapp_cloud" };
const SITE = "https://dcf-unn-site.vercel.app";
const lagosDay = (d = new Date()) => new Date(d.getTime() + 36e5).toISOString().slice(0, 10);
const isoWeekday = (day) => { const w = new Date(day + "T12:00:00Z").getUTCDay(); return w === 0 ? 7 : w; };   // 1 = Monday ... 7 = Sunday (as in meeting_schedule)
const prettyDate = (day) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const hhmm = (t) => { const [h, m] = String(t).split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

async function rule(key) {
  const r = (await srv(`automation_rules?key=eq.${key}&select=mode,channels&limit=1`))[0];
  if (!r || r.mode !== "automatic") return null;
  const channels = (r.channels || []).filter((c) => PROVIDER[c]);
  return channels.length ? channels : null;
}
async function enqueue(rows) {
  for (let i = 0; i < rows.length; i += 200)
    await srv("message_queue?on_conflict=idempotency_key", { method: "POST", body: JSON.stringify(rows.slice(i, i + 200)), headers: { Prefer: "resolution=ignore-duplicates,return=minimal" } });
}
const approvedMembers = () => srv("members?review_status=eq.approved&select=id,full_name,email,phone,date_of_birth,created_at&limit=5000");
function row(key, category, ch, m, w, r) {
  return { idempotency_key: key, category, mode: "automatic", channel: ch, provider: PROVIDER[ch], member_id: m.id, recipient_name: m.full_name, recipient_address: r.address,
    subject: ch === "email" ? w.subject : null, body: ch === "email" ? w.text : w.short, status: "approved" };
}
function tally(skipped, why) { skipped[why] = (skipped[why] || 0) + 1; }

const DEFAULT_VERSE = { ref: "Numbers 6:24-26", text: "The LORD bless thee, and keep thee: The LORD make his face shine upon thee, and be gracious unto thee: The LORD lift up his countenance upon thee, and give thee peace." };
const BIRTHDAY_TPL = {
  email_subject: "Happy Birthday, {full_name}! DCF UNN Celebrates You Today!",
  email_body: "Dear {full_name},\n\nHappy Birthday!\n\nToday, the entire Dunamis Campus Fellowship, University of Nigeria, Nsukka, celebrates you and thanks God for the gift of your life.\n\nWe pray that this new chapter brings you greater dimensions of grace, wisdom, divine favour, spiritual growth and remarkable accomplishments.\n\nMay your light continue to shine, may your purpose become clearer, and may your life continually bring glory to God.\n\n{comment}\n\n{graphic}\n\n{verse}\n\n{link}\n\nWe are grateful to have you as part of our DCF family.\n\nWith love and prayers,\n\nDunamis Campus Fellowship (DCF)\nUniversity of Nigeria, Nsukka.",
  sms: "Happy Birthday, {first_name}! The entire DCF UNN family celebrates God's faithfulness in your life today. May this new year bring you greater grace, wisdom, favour and kingdom impact. {verse_short} {link} - DCF UNN",
};
// Wording for a birthday. `c` is the approved celebration for today, if there is one (its comment, verse, graphic and page link are added).
// `tpl` holds the leaders' edited templates (site_settings "birthday_templates"); anything missing falls back to the defaults above.
function birthdayWording(name, c, tpl) {
  const t = { ...BIRTHDAY_TPL, ...(tpl || {}) }, n = firstName(name), v = c && c.verse_ref && c.verse_text ? { ref: c.verse_ref, text: c.verse_text } : DEFAULT_VERSE;
  const link = c && c.status === "published" ? `See your celebration: ${SITE}/birthdays?id=${c.id}` : "";
  const vars = { full_name: name, first_name: n, comment: c && c.comment ? c.comment : "", graphic: c && c.graphic_url ? `[image:${c.graphic_url}]` : "", verse: `\u201C${v.text}\u201D\n${v.ref}`, verse_short: `(${v.ref})`, link };
  const fill = (str) => String(str).replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : ""));
  return { subject: fill(t.email_subject).replace(/\s+/g, " ").trim(), text: fill(t.email_body).replace(/\n{3,}/g, "\n\n").trim(), short: fill(t.sms).replace(/ {2,}/g, " ").trim() };
}
function reminderWording(name, s) {
  const n = firstName(name), when = hhmm(s.start_time);
  return { subject: `Today: ${s.title} at ${when}`,
    text: `Hello ${n},\n\nA reminder that we have ${s.title} today at ${when}${s.venue ? `, at ${s.venue}` : ""}.\n\nWe would love to see you there. Bring a friend!\n\nGod bless you.\nDunamis Campus Fellowship, UNN\n\nYou can switch these reminders off at any time using the unsubscribe link or by replying STOP.`,
    short: `Hello ${n}, reminder: ${s.title} today at ${when}${s.venue ? ", " + s.venue : ""}. See you there! - DCF UNN` };
}
function thanksWording(name, s) {
  const n = firstName(name), what = s.kind || "our service";
  return { subject: `Thank you for coming, ${n}`,
    text: `Hello ${n},\n\nThank you for being with us at ${what} on ${prettyDate(s.session_date)}. It was a joy to have you, and we hope you were blessed.\n\nIf you have a prayer need or a question, you can always reach us privately: ${SITE}/care\n\nSee you at the next meeting. God bless you.\nDunamis Campus Fellowship, UNN`,
    short: `Hello ${n}, thank you for coming to ${what} on ${prettyDate(s.session_date)}. We were glad to have you. God bless you. - DCF UNN` };
}

async function birthdays(today = lagosDay()) {
  const channels = await rule("birthday"); if (!channels) return { enabled: false, queued: 0 };
  const [members, ctx, cel, tplRow] = await Promise.all([approvedMembers(), queue.loadContext(), srv(`birthday_celebrations?celebrate_on=eq.${today}&status=in.(approved,published)&select=id,member_id,status,comment,verse_ref,verse_text,graphic_url&limit=500`), srv("site_settings?key=eq.birthday_templates&select=value&limit=1")]);
  const byMember = Object.fromEntries(cel.filter((c) => c.member_id).map((c) => [c.member_id, c])), tpl = tplRow[0] && tplRow[0].value, y = Number(today.slice(0, 4));
  const rows = [], skipped = {};
  for (const m of members) {
    if (!m.date_of_birth || !bdayOn(m.date_of_birth, today)) continue;
    const w = birthdayWording(m.full_name, byMember[m.id], tpl);
    for (const ch of channels) { const r = queue.reach(m, ch, ctx.pref[m.id], ctx.blocked); if (r.why) { tally(skipped, r.why); continue; } rows.push(row(`birthday:${m.id}:${y}:${ch}`, "birthday", ch, m, w, r)); }
  }
  await enqueue(rows); return { enabled: true, queued: rows.length, skipped };
}

async function serviceReminders(today = lagosDay()) {
  const channels = await rule("meeting_reminder"); if (!channels) return { enabled: false, queued: 0 };
  const services = await srv(`meeting_schedule?is_active=eq.true&weekday=eq.${isoWeekday(today)}&select=id,title,start_time,venue&limit=10`);
  if (!services.length) return { enabled: true, queued: 0, services: 0 };
  const [members, ctx] = await Promise.all([approvedMembers(), queue.loadContext()]);
  const rows = [], skipped = {};
  for (const s of services) for (const m of members) {
    if (m.created_at.slice(0, 10) > today) continue;
    const w = reminderWording(m.full_name, s);
    for (const ch of channels) { const r = queue.reach(m, ch, ctx.pref[m.id], ctx.blocked); if (r.why) { tally(skipped, r.why); continue; } rows.push(row(`svcrem:${s.id}:${today}:${m.id}:${ch}`, "meeting_reminder", ch, m, w, r)); }
  }
  await enqueue(rows); return { enabled: true, services: services.length, queued: rows.length, skipped };
}

async function attendanceThanks(today = lagosDay()) {
  const channels = await rule("attendance_thanks"); if (!channels) return { enabled: false, queued: 0 };
  const from = lagosDay(new Date(Date.now() - 3 * 864e5));
  const sessions = await srv(`sessions?session_date=gte.${from}&session_date=lt.${today}&select=id,kind,session_date&order=session_date.asc&limit=20`);
  if (!sessions.length) return { enabled: true, queued: 0, sessions: 0 };
  const [members, ctx] = await Promise.all([approvedMembers(), queue.loadContext()]);
  const byId = Object.fromEntries(members.map((m) => [m.id, m]));
  const rows = [], skipped = {};
  for (const s of sessions) {
    const att = await srv(`attendance?session_id=eq.${s.id}&member_id=not.is.null&select=member_id&limit=5000`);
    for (const a of att) {
      const m = byId[a.member_id]; if (!m) continue;
      const w = thanksWording(m.full_name, s);
      for (const ch of channels) { const r = queue.reach(m, ch, ctx.pref[m.id], ctx.blocked); if (r.why) { tally(skipped, r.why); continue; } rows.push(row(`thanks:${s.id}:${m.id}:${ch}`, "attendance_thanks", ch, m, w, r)); }
    }
  }
  await enqueue(rows); return { enabled: true, sessions: sessions.length, queued: rows.length, skipped };
}

// ---- birthday celebrations (graphic + approval + website), all on the 08:00 Lagos daily job
const bdayOn = (dob, day) => { const [y, mo, d] = day.split("-").map(Number), leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0, md = `${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`, b = String(dob).slice(5, 10); return b === md || (b === "02-29" && !leap && md === "02-28"); };
async function adminEmails() {
  const { SB, adminHeaders } = require("./db");
  const [admins, users] = await Promise.all([srv("admins?role=in.(super_admin,content_admin)&select=user_id&limit=200"), fetch(`${SB()}/auth/v1/admin/users?page=1&per_page=1000`, { headers: adminHeaders() }).then((r) => (r.ok ? r.json() : { users: [] }))]);
  const em = Object.fromEntries((users.users || []).map((u) => [u.id, u.email])); return [...new Set(admins.map((a) => em[a.user_id]).filter(Boolean))];
}
async function notifyLeaders(subject, body) {
  const { mail, mailTo } = require("../_lib"); let sent = 0;
  try { await mail(subject, body); sent++; } catch (_) {}
  for (const to of await adminEmails().catch(() => [])) { try { if (await mailTo(to, subject, body)) sent++; } catch (_) {} }
  return sent;
}
const tomorrowOf = (today) => lagosDay(new Date(new Date(today + "T12:00:00Z").getTime() + 864e5));
// Publish what the leaders approved, on the birthday. Unapproved drafts are never published; leaders are told when one is still incomplete.
async function birthdayPublish(today = lagosDay()) {
  const since = lagosDay(new Date(new Date(today + "T12:00:00Z").getTime() - 3 * 864e5));   // catch up if the job missed a day
  const done = await srv(`birthday_celebrations?status=eq.approved&celebrate_on=lte.${today}&celebrate_on=gte.${since}&graphic_url=not.is.null`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ status: "published", published_at: new Date().toISOString(), updated_at: new Date().toISOString() }) });
  const open = await srv(`birthday_celebrations?status=eq.draft&celebrate_on=eq.${today}&select=full_name&limit=100`);
  let sent = 0, posted = {};
  for (const c of done) { try { posted[c.id] = await require("./social").postAll(c); } catch (_) {} }   // Facebook / Instagram, once each
  if (done.length) sent += await notifyLeaders(`Birthday published: ${done.map((c) => c.full_name).join(", ")}`, `The birthday celebration is now live on the website:\n\n${done.map((c) => `- ${c.full_name}  ${SITE}/birthdays?id=${c.id}`).join("\n")}`);
  if (open.length) sent += await notifyLeaders(`Birthday not ready: ${open.map((c) => c.full_name).join(", ")}`, `Today is the birthday of:\n\n${open.map((c) => `- ${c.full_name}`).join("\n")}\n\nThe birthday graphic has NOT been published because the preparation is not finished (it needs an appreciation message, a verse and your approval). Nothing incomplete is ever published. You can still finish it now: ${SITE}/admin (Birthdays). If you approve it today it goes live at once.`);
  return { published: done.length, incomplete: open.length, sent, posted };
}
// The day before: make sure each celebrant has a draft waiting, and tell the fellowship inbox and the super / content administrators where each one stands.
async function adminBirthdayHeadsUp(today = lagosDay()) {
  const tomorrow = tomorrowOf(today);
  const people = (await srv("members?review_status=eq.approved&date_of_birth=not.is.null&select=id,full_name,department,level,date_of_birth,photo_url,hide_birthday&order=full_name.asc&limit=5000")).filter((m) => bdayOn(m.date_of_birth, tomorrow));
  if (!people.length) return { people: 0, sent: 0 };
  let cels = await srv(`birthday_celebrations?celebrate_on=eq.${tomorrow}&select=member_id,status,comment,verse_ref&limit=500`);
  const have = new Set(cels.map((c) => c.member_id)), fresh = people.filter((m) => !have.has(m.id));
  for (const m of fresh) {
    try { await srv("birthday_celebrations", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ member_id: m.id, full_name: m.full_name, department: m.department || null, level: m.level || null, birth_month: Number(m.date_of_birth.slice(5, 7)), birth_day: Number(m.date_of_birth.slice(8, 10)), celebrate_on: tomorrow, photo_url: m.photo_url || null, hide_public: !!m.hide_birthday }) }); } catch (_) {}
  }
  if (fresh.length) cels = await srv(`birthday_celebrations?celebrate_on=eq.${tomorrow}&select=member_id,status,comment,verse_ref&limit=500`);
  const st = Object.fromEntries(cels.map((c) => [c.member_id, c]));
  const state = (m) => { const c = st[m.id]; if (!c || c.status === "cancelled") return c ? "cancelled" : "not started"; if (c.status === "approved" || c.status === "published") return "approved: it will go live automatically on the birthday"; return c.comment && c.verse_ref ? "ready for your preview and approval" : "needs your appreciation message"; };
  const lines = people.map((m) => `- ${m.full_name}${m.department || m.level ? " (" + [m.department, m.level && "Level " + m.level].filter(Boolean).join(", ") + ")" : ""}: ${state(m)}`);
  const subject = `Birthday tomorrow: ${people.length === 1 ? people[0].full_name : people.length + " members"} (${prettyDate(tomorrow)})`;
  const body = `Birthdays tomorrow, ${prettyDate(tomorrow)}:\n\n${lines.join("\n")}\n\nPlease write the appreciation message and approve the graphic today so it can be published automatically tomorrow morning. Only approved graphics are published.\nTomorrow morning the birthday email, SMS and call queueing also go out automatically (if switched on).\n\nPrepare the celebrations: ${SITE}/admin (Birthdays)`;
  return { people: people.length, drafted: fresh.length, sent: await notifyLeaders(subject, body) };
}

// Mondays: the leaders get the coming week's birthdays (with department and level) so they can plan how to celebrate them.
async function weeklyBirthdayDigest(today = lagosDay()) {
  if (isoWeekday(today) !== 1) return { skipped: "not Monday" };
  const days = Array.from({ length: 7 }, (_, i) => lagosDay(new Date(new Date(today + "T12:00:00Z").getTime() + i * 864e5)));
  const members = await srv("members?review_status=eq.approved&date_of_birth=not.is.null&select=full_name,department,level,date_of_birth&order=full_name.asc&limit=5000");
  const lines = []; for (const d of days) for (const m of members.filter((x) => bdayOn(x.date_of_birth, d))) lines.push(`- ${prettyDate(d)}: ${m.full_name}${m.department || m.level ? " (" + [m.department, m.level && "Level " + m.level].filter(Boolean).join(", ") + ")" : ""}`);
  if (!lines.length) return { people: 0, sent: 0 };
  return { people: lines.length, sent: await notifyLeaders(`Birthdays this week (${lines.length})`, `Birthdays in the coming 7 days:\n\n${lines.join("\n")}\n\nUse the week to plan how the fellowship will celebrate them: a prayer, a card, a shout-out at service. Write each appreciation message and approve the graphic the day before: ${SITE}/admin (Birthdays)`) };
}
async function run() {
  const out = {};
  for (const [k, f] of [["birthday_publish", birthdayPublish], ["birthdays", birthdays], ["reminders", serviceReminders], ["thanks", attendanceThanks], ["birthday_calls", () => require("./calling").birthdayCalls()], ["birthday_weekly", weeklyBirthdayDigest], ["birthday_headsup", adminBirthdayHeadsUp]]) {
    try { out[k] = await f(); } catch (e) { console.error(k + " failed:", e); out[k] = { error: true }; }   // one failing never blocks the others
  }
  return out;
}
module.exports = { weeklyBirthdayDigest, BIRTHDAY_TPL, adminBirthdayHeadsUp, birthdayPublish, bdayOn, run, birthdays, serviceReminders, attendanceThanks, birthdayWording, reminderWording, thanksWording, isoWeekday };
