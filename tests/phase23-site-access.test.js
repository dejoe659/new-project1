const test = require("node:test");
const assert = require("node:assert/strict");
const { load, res, PROVIDERS } = require("./helpers");
const { create } = require("./fakedb");
const A1 = "11111111-1111-4111-8111-111111111111", A2 = "22222222-2222-4222-8222-222222222222", A3 = "33333333-3333-4333-8333-333333333333";
const USERS = { boss: { id: A1, email: "b@x.com", role: "super_admin" }, ed: { id: A2, email: "e@x.com", role: "content_admin" } };
function setup() {
  const api = load({ ...PROVIDERS }); const db = create({ admins: [{ user_id: A1, role: "super_admin" }, { user_id: A2, role: "content_admin" }], site_settings: [] });
  db.install({}); const inner = global.fetch;
  global.fetch = async (url, opt = {}) => { const tok = String((opt.headers || {}).Authorization || "").replace("Bearer ", ""), u = USERS[tok];
    if (url.includes("/auth/v1/invite")) return { ok: true, status: 200, json: async () => ({ id: A3, email: JSON.parse(opt.body).email }) };
    if (url.includes("/auth/v1/admin/users")) return { ok: true, status: 200, json: async () => ({ users: [{ id: A1, email: "b@x.com" }, { id: A2, email: "e@x.com" }] }) };
    if (url.includes("/auth/v1/user")) return u ? { ok: true, status: 200, json: async () => ({ id: u.id, email: u.email }) } : { ok: false, status: 401, json: async () => ({}) };
    if (url.includes("/rest/v1/admins?select=role")) return { ok: true, status: 200, json: async () => (u ? [{ role: u.role }] : []) };
    return inner(url, opt); };
  const router = api("comms/[action].js");
  return { db, call: async (t, body) => { const r = res(); await router({ method: "POST", query: { action: "team" }, headers: t ? { authorization: "Bearer " + t } : {}, body }, r); return r; } };
}
test("super admin invites a person with chosen sections; others cannot", async () => {
  const s = setup();
  assert.equal((await s.call("ed", { action: "admin_add", email: "n@x.com", role: "moderator", modules: ["members"] })).code, 403);
  assert.equal((await s.call("boss", { action: "admin_add", email: "bad", role: "moderator" })).code, 400);
  const r = await s.call("boss", { action: "admin_add", email: "N@x.com", role: "content_admin", modules: ["members", "events", "bogus"] });
  assert.equal(r.code, 200); assert.equal(r.body.invited, true);
  const row = s.db.t.admins.find((a) => a.user_id === A3); assert.equal(row.role, "content_admin"); assert.deepEqual(row.modules, ["members", "events"]);
  assert.equal((await s.call("boss", { action: "admin_modules", user_id: A3, modules: ["gallery"] })).code, 200); assert.deepEqual(s.db.t.admins.find((a) => a.user_id === A3).modules, ["gallery"]);
});
test("only a super admin edits site content, and values are validated", async () => {
  const s = setup();
  assert.equal((await s.call("ed", { action: "site_set", key: "about_vision", value: "x" })).code, 403);
  assert.equal((await s.call("boss", { action: "site_set", key: "nope", value: "x" })).code, 400);
  assert.equal((await s.call("boss", { action: "site_set", key: "about_vision", value: "" })).code, 400);
  assert.equal((await s.call("boss", { action: "site_set", key: "about_vision", value: "A new vision" })).code, 200);
  assert.equal(s.db.t.site_settings[0].value, "A new vision");
  assert.equal((await s.call("boss", { action: "site_set", key: "site_notice", value: { enabled: true, text: "Hi" } })).code, 200);
  assert.ok((await s.call("ed", { action: "site" })).body.settings.about_vision);
});
test("editors send website notices with validation; moderators cannot", async () => {
  const s = setup(); s.db.t.public_notifications = [];
  USERS.mod = { id: "44444444-4444-4444-8444-444444444444", email: "m@x.com", role: "moderator" };
  assert.equal((await s.call("mod", { action: "notif_add", title: "Hello", body: "World" })).code, 403);
  assert.equal((await s.call("ed", { action: "notif_add", title: "H", body: "World" })).code, 400);
  assert.equal((await s.call("ed", { action: "notif_add", title: "Hello", body: "World", link: "javascript:alert(1)" })).code, 400);
  assert.equal((await s.call("ed", { action: "notif_add", title: "Exam prayer", body: "Friday 5 PM", link: "/events", days: 7 })).code, 200);
  const n = s.db.t.public_notifications[0]; assert.equal(n.link, "/events"); assert.ok(new Date(n.expires_at) > new Date());
  assert.equal((await s.call("ed", { action: "notif_list" })).body.notices.length, 1);
  assert.equal((await s.call("ed", { action: "notif_remove", id: n.id })).code, 200); assert.equal(s.db.t.public_notifications.length, 0);
});
