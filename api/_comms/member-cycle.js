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

function birthdayWording(name) {
  const n = firstName(name);
  return { subject: `Happy birthday, ${n}!`,
    text: `Happy birthday, ${n}!\n\nEveryone at Dunamis Campus Fellowship is celebrating you today. We thank God for your life and pray that this new year brings you grace, joy, good health and success in your studies.\n\nMay the Lord bless you and keep you.\n\nWith love,\nDunamis Campus Fellowship, UNN`,
    short: `Happy birthday ${n}! We thank God for your life and pray this new year brings you grace, joy and success. With love, DCF UNN` };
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
  const [y, mo, d] = today.split("-").map(Number), leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const md = `${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const [members, ctx] = await Promise.all([approvedMembers(), queue.loadContext()]);
  const rows = [], skipped = {};
  for (const m of members) {
    if (!m.date_of_birth) continue;
    const b = String(m.date_of_birth).slice(5, 10);
    if (!(b === md || (b === "02-29" && !leap && md === "02-28"))) continue;
    const w = birthdayWording(m.full_name);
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

// Heads-up for the leaders: the day before, tell the fellowship inbox and every super / content administrator whose birthday is tomorrow.
// Staff only: names, department and level (no phone, email or birth year).
const bdayOn = (dob, day) => { const [y, mo, d] = day.split("-").map(Number), leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0, md = `${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`, b = String(dob).slice(5, 10); return b === md || (b === "02-29" && !leap && md === "02-28"); };
async function adminEmails() {
  const { SB, adminHeaders } = require("./db");
  const [admins, users] = await Promise.all([srv("admins?role=in.(super_admin,content_admin)&select=user_id&limit=200"), fetch(`${SB()}/auth/v1/admin/users?page=1&per_page=1000`, { headers: adminHeaders() }).then((r) => (r.ok ? r.json() : { users: [] }))]);
  const em = Object.fromEntries((users.users || []).map((u) => [u.id, u.email])); return [...new Set(admins.map((a) => em[a.user_id]).filter(Boolean))];
}
async function adminBirthdayHeadsUp(today = lagosDay()) {
  const tomorrow = lagosDay(new Date(new Date(today + "T12:00:00Z").getTime() + 864e5));
  const list = (await srv("members?review_status=eq.approved&date_of_birth=not.is.null&select=full_name,department,level,date_of_birth&order=full_name.asc&limit=5000")).filter((m) => bdayOn(m.date_of_birth, tomorrow));
  if (!list.length) return { people: 0, sent: 0 };
  const { mail, mailTo } = require("../_lib");
  const lines = list.map((m) => `- ${m.full_name}${m.department || m.level ? " (" + [m.department, m.level && "Level " + m.level].filter(Boolean).join(", ") + ")" : ""}`);
  const subject = `Birthday tomorrow: ${list.length === 1 ? list[0].full_name : list.length + " members"} (${prettyDate(tomorrow)})`;
  const body = `Birthdays tomorrow, ${prettyDate(tomorrow)}:\n\n${lines.join("\n")}\n\nIf birthday messages and calls are switched on, they go out automatically tomorrow morning (messages and call queueing at 8:00 AM; calls are placed from the Calling Centre). You may also want to greet them personally.\n\nOpen the dashboard: ${SITE}/admin`;
  let sent = 0; try { await mail(subject, body); sent++; } catch (_) {}
  for (const to of await adminEmails().catch(() => [])) { try { if (await mailTo(to, subject, body)) sent++; } catch (_) {} }
  return { people: list.length, sent };
}

async function run() {
  const out = {};
  for (const [k, f] of [["birthdays", birthdays], ["reminders", serviceReminders], ["thanks", attendanceThanks], ["birthday_calls", () => require("./calling").birthdayCalls()], ["birthday_headsup", adminBirthdayHeadsUp]]) {
    try { out[k] = await f(); } catch (e) { console.error(k + " failed:", e); out[k] = { error: true }; }   // one failing never blocks the others
  }
  return out;
}
module.exports = { adminBirthdayHeadsUp, bdayOn, run, birthdays, serviceReminders, attendanceThanks, birthdayWording, reminderWording, thanksWording, isoWeekday };
