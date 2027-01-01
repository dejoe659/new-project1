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
