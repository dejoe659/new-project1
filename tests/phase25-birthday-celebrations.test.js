const test = require("node:test");
const assert = require("node:assert/strict");
const { load, res, PROVIDERS } = require("./helpers");
const { create } = require("./fakedb");
const A1 = "11111111-1111-4111-8111-111111111111", A2 = "22222222-2222-4222-8222-222222222222";
const USERS = { boss: { id: A1, email: "b@x.com", role: "super_admin" }, mod: { id: A2, email: "m@x.com", role: "moderator" } };
const lagos = (d = new Date()) => new Date(d.getTime() + 36e5).toISOString().slice(0, 10);
function setup(seed = {}) {
  const api = load({ ...PROVIDERS, GMAIL_USER: "fellowship@x.com", GMAIL_APP_PASSWORD: "pw" });
  const db = create({ admins: [{ user_id: A1, role: "super_admin" }, { user_id: A2, role: "moderator" }], site_settings: [], members: [], message_queue: [], birthday_celebrations: [], ...seed });
  db.install({}); const inner = global.fetch;
  global.fetch = async (url, opt = {}) => { const tok = String((opt.headers || {}).Authorization || "").replace("Bearer ", ""), u = USERS[tok];
    if (url.includes("/auth/v1/admin/users")) return { ok: true, status: 200, json: async () => ({ users: [{ id: A1, email: "b@x.com" }, { id: A2, email: "m@x.com" }] }) };
    if (url.includes("/auth/v1/user")) return u ? { ok: true, status: 200, json: async () => ({ id: u.id, email: u.email }) } : { ok: false, status: 401, json: async () => ({}) };
    if (url.includes("/rest/v1/admins?select=role")) return { ok: true, status: 200, json: async () => (u ? [{ role: u.role }] : []) };
    return inner(url, opt); };
  const router = api("comms/[action].js"), SB = api("_comms/db.js").SB();
  return { api, db, SB, call: async (t, body) => { const r = res(); await router({ method: "POST", query: { action: "birthdays" }, headers: t ? { authorization: "Bearer " + t } : {}, body }, r); return r; } };
}
const draft = (o = {}) => ({ full_name: "Ada Obi", department: "Law", level: "300", birth_month: 12, birth_day: 12, comment: "Thank you for your faithful service.", verse_ref: "Psalm 118:24", verse_text: "This is the day which the LORD hath made.", ...o });

test("saving validates the person and only accepts photos from our own storage", async () => {
  const s = setup();
  assert.equal((await s.call("boss", { action: "save", ...draft({ full_name: "A" }) })).code, 400);
  assert.equal((await s.call("boss", { action: "save", ...draft({ birth_month: 13 }) })).code, 400);
  assert.equal((await s.call("boss", { action: "save", ...draft({ level: "999" }) })).code, 400);
  assert.equal((await s.call("boss", { action: "save", ...draft({ photo_url: "https://evil.example/x.png" }) })).code, 400);
  const ok = await s.call("boss", { action: "save", ...draft({ photo_url: s.SB + "/storage/v1/object/public/gallery/birthdays/photos/a.jpg" }) });
  assert.equal(ok.code, 200); assert.ok(!["approved", "published"].includes(ok.body.celebration.status));   // the database default is draft
});
test("moderators can view but not change birthdays", async () => {
  const s = setup();
  assert.equal((await s.call("mod", { action: "save", ...draft() })).code, 403);
  assert.equal((await s.call("mod", { action: "list" })).code, 200);
  assert.equal((await s.call(null, { action: "list" })).code, 401);
});
test("approval needs a message, a verse and a graphic from our storage; only approved rows publish", async () => {
  const s = setup(); const g = s.SB + "/storage/v1/object/public/gallery/birthdays/graphics/x.png";
  const id = (await s.call("boss", { action: "save", ...draft({ comment: "" }) })).body.celebration.id;
  assert.equal((await s.call("boss", { action: "approve", id, graphic_url: g })).code, 400);        // no comment yet
  assert.equal((await s.call("boss", { action: "publish", id })).code, 400);                          // never publish a draft
  await s.call("boss", { action: "save", id, ...draft() });
  assert.equal((await s.call("boss", { action: "approve", id, graphic_url: "https://evil.example/a/birthdays/x.png" })).code, 400);
  const r = await s.call("boss", { action: "approve", id, graphic_url: g });
  assert.equal(r.code, 200); assert.equal(r.body.celebration.status, "approved");
  assert.equal((await s.call("boss", { action: "publish", id })).body.celebration.status, "published");
});
test("editing an approved celebration sends it back to draft and clears the graphic", async () => {
  const s = setup(); const g = s.SB + "/storage/v1/object/public/gallery/birthdays/graphics/x.png";
  const id = (await s.call("boss", { action: "save", ...draft() })).body.celebration.id;
  await s.call("boss", { action: "approve", id, graphic_url: g });
  const r = await s.call("boss", { action: "save", id, ...draft({ comment: "A brand new message for you." }) });
  assert.equal(r.body.celebration.status, "draft"); assert.equal(r.body.celebration.graphic_url, null);
});
test("a failed birthday message gets exactly one more try", async () => {
  const Q = "33333333-3333-4333-8333-333333333333", S = "44444444-4444-4444-8444-444444444444";
  const s = setup({ message_queue: [{ id: Q, category: "birthday", status: "failed", attempts: 3, max_attempts: 3 }, { id: S, category: "birthday", status: "sent", attempts: 1, max_attempts: 3 }] });
  assert.equal((await s.call("boss", { action: "retry", queue_id: S })).code, 400);
  assert.equal((await s.call("boss", { action: "retry", queue_id: Q })).code, 200);
  const q = s.db.t.message_queue.find((m) => m.id === Q); assert.equal(q.status, "scheduled"); assert.equal(q.max_attempts, 4);
});
test("the daily job publishes only approved celebrations, once, and reminds about incomplete ones", async () => {
  const nodemailer = require("nodemailer"), sent = []; nodemailer.createTransport = () => ({ sendMail: async (m) => { sent.push(m); } });
  const today = lagos(), g = "https://x.supabase.co/storage/v1/object/public/gallery/birthdays/graphics/x.png";
  const s = setup({ birthday_celebrations: [
    { id: "a", full_name: "Approved One", celebrate_on: today, status: "approved", graphic_url: g, comment: "Well done and God bless you.", hide_public: false },
    { id: "d", full_name: "Draft Two", celebrate_on: today, status: "draft", graphic_url: null, comment: null, hide_public: false }] });
  const cyc = s.api("_comms/member-cycle.js");
  await cyc.birthdayPublish(today);
  const rows = s.db.t.birthday_celebrations; assert.equal(rows.find((r) => r.id === "a").status, "published"); assert.equal(rows.find((r) => r.id === "d").status, "draft");
  assert.ok(sent.some((m) => /not ready/i.test(m.subject) && /Draft Two/.test(m.text)));
  await cyc.birthdayPublish(today);                                   // re-run never republishes
  assert.equal(rows.filter((r) => r.status === "published").length, 1);
});
test("birthday wording fills the name, message, verse and link and respects custom templates", async () => {
  const s = setup(), cyc = s.api("_comms/member-cycle.js");
  const w = cyc.birthdayWording("Ada Obi", { status: "published", comment: "You are a blessing.", verse_ref: "Psalm 118:24", verse_text: "This is the day.", graphic_url: "https://x/y.png", id: "abc" });
  assert.match(w.subject, /Happy Birthday, Ada Obi! DCF UNN Celebrates You Today!/); assert.match(w.text, /You are a blessing\./); assert.match(w.text, /Psalm 118:24/);
  assert.match(w.short, /Ada/); assert.match(w.short, /DCF UNN/);
  const c = cyc.birthdayWording("Ada Obi", null, { email_subject: "Hi {first_name}", email_body: "Dear {full_name}", sms: "Yo {first_name}" });
  assert.equal(c.subject, "Hi Ada"); assert.equal(c.short, "Yo Ada");
});
test("emails render a graphic from our own storage and nothing else", () => {
  const s = setup(), t = s.api("_comms/email-template.js");
  const out = t.render({ subject: "s", text: "Hello\n\n[image:" + s.SB + "/storage/v1/object/public/gallery/birthdays/graphics/x.png]\n\n[image:https://evil.example/a.png]" });
  const html = out.html; assert.match(html, /<img[^>]+birthdays\/graphics\/x\.png/); assert.doesNotMatch(html, /evil\.example/);
});
test("the flyer layout is saved, and unknown layouts fall back to royal", async () => {
  const s = setup();
  assert.equal((await s.call("boss", { action: "save", ...draft(), layout: "editorial" })).body.celebration.layout, "editorial");
  assert.equal((await s.call("boss", { action: "save", ...draft({ full_name: "Bola Ade" }), layout: "<script>" })).body.celebration.layout, "royal");
});
test("a published flyer is posted once to Facebook and Instagram; failures are kept and hidden people are skipped", async () => {
  const s = setup({ birthday_celebrations: [{ id: "c1", full_name: "Ada Obi", comment: "God bless you.", verse_ref: "Psalm 1:3", status: "published", hide_public: false, graphic_url: "https://x.supabase.co/storage/v1/object/public/gallery/birthdays/graphics/a.png", social: {} }, { id: "c2", full_name: "Hid Den", status: "published", hide_public: true, graphic_url: "https://x/a.png", social: {} }] });
  Object.assign(process.env, { META_PAGE_ID: "P1", META_PAGE_TOKEN: "T", META_IG_USER_ID: "I1" });
  const inner = global.fetch, hits = []; let igFail = false;
  global.fetch = async (url, opt = {}) => { if (!String(url).startsWith("https://graph.facebook.com")) return inner(url, opt); hits.push({ url, body: String(opt.body) });
    if (igFail && /I1\/media$/.test(url)) return { ok: false, status: 400, json: async () => ({ error: { message: "bad image" } }) };
    return { ok: true, status: 200, json: async () => ({ id: "99", post_id: "P_99" }) }; };
  try {
    const social = s.api("_comms/social.js"), rows = s.db.t.birthday_celebrations;
    assert.deepEqual(await social.postAll(rows[1]), { skipped: "not publishable" });
    const r1 = await social.postAll(rows[0]); assert.deepEqual(r1, { facebook: "posted", instagram: "posted" });
    assert.ok(hits.some((h) => /P1\/photos/.test(h.url)) && hits.some((h) => /I1\/media_publish/.test(h.url)));
    assert.match(hits.find((h) => /I1\/media$/.test(h.url)).body, /a\.jpg/);                 // Instagram gets the JPEG
    const n = hits.length; assert.deepEqual(await social.postAll(rows[0]), {}); assert.equal(hits.length, n);   // never twice
    rows[0].social = {}; rows[0].id = "c1"; igFail = true; s.db.t.birthday_celebrations[0].social = { facebook: { status: "posted" } };
    const r2 = await social.postAll(rows[0]); assert.equal(r2.instagram, "failed"); assert.match(rows[0].social.instagram.error, /bad image/);
    assert.deepEqual(await social.postAll(rows[0]), {});                                       // failed ones wait for a manual retry
    igFail = false; assert.equal((await social.postAll(rows[0], { retryFailed: true })).instagram, "posted");
  } finally { delete process.env.META_PAGE_ID; delete process.env.META_PAGE_TOKEN; delete process.env.META_IG_USER_ID; global.fetch = inner; }
});
test("the public coming-up list shows only initials and dates, and leaves out hidden people", async () => {
  const on = (n) => { const d = new Date(Date.now() + 36e5 + n * 864e5).toISOString().slice(0, 10); return "2003" + d.slice(4); };
  const s = setup({ members: [
    { id: "m1", full_name: "Ada Chinwe Obi", date_of_birth: on(5), review_status: "approved", hide_birthday: false, phone: "0803", email: "a@x.com" },
    { id: "m2", full_name: "Hid Den", date_of_birth: on(6), review_status: "approved", hide_birthday: true },
    { id: "m3", full_name: "Far Away", date_of_birth: on(60), review_status: "approved", hide_birthday: false }] });
  const r = res(); await s.api("comms/[action].js")({ method: "GET", query: { action: "birthdays" }, headers: {} }, r);
  assert.equal(r.code, 200); assert.equal(r.body.upcoming.length, 1); assert.equal(r.body.upcoming[0].name, "Ada O."); assert.doesNotMatch(JSON.stringify(r.body), /0803|a@x\.com|Chinwe|Hid|Far/);
});
test("the Monday digest lists the week's birthdays for leaders and stays quiet on other days", async () => {
  const nodemailer = require("nodemailer"), sent = []; nodemailer.createTransport = () => ({ sendMail: async (m) => { sent.push(m); } });
  const s = setup({ members: [{ id: "m1", full_name: "Ada Obi", department: "Law", level: "300", date_of_birth: "2003-01-06", review_status: "approved" }] }), cyc = s.api("_comms/member-cycle.js");
  assert.deepEqual(await cyc.weeklyBirthdayDigest("2027-01-05"), { skipped: "not Monday" });           // a Tuesday
  const r = await cyc.weeklyBirthdayDigest("2027-01-04");                                              // Monday
  assert.equal(r.people, 1); assert.ok(sent.some((m) => /Birthdays this week/.test(m.subject) && /Ada Obi \(Law, Level 300\)/.test(m.text)));
});
