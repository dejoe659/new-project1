const test = require("node:test");
const assert = require("node:assert/strict");
const { load, res, PROVIDERS } = require("./helpers");
const { create } = require("./fakedb");
const A1 = "11111111-1111-4111-8111-111111111111", A2 = "22222222-2222-4222-8222-222222222222";
const USERS = { boss: { id: A1, email: "b@x.com", role: "super_admin" }, ed: { id: A2, email: "e@x.com", role: "content_admin" } };
function setup() {
  const api = load({ ...PROVIDERS }); const db = create({ admins: [{ user_id: A1, role: "super_admin" }, { user_id: A2, role: "content_admin" }], automation_rules: [{ key: "birthday", mode: "disabled", channels: [] }], care_team: [{ email: "c@x.com", role: "counsellor" }] });
  db.install({}); const inner = global.fetch;
  global.fetch = async (url, opt = {}) => { const tok = String((opt.headers || {}).Authorization || "").replace("Bearer ", ""), u = USERS[tok];
    if (url.includes("/auth/v1/admin/users")) return { ok: true, status: 200, json: async () => ({ users: [{ id: A1, email: "b@x.com" }, { id: A2, email: "e@x.com" }] }) };
    if (url.includes("/auth/v1/user")) return u ? { ok: true, status: 200, json: async () => ({ id: u.id, email: u.email }) } : { ok: false, status: 401, json: async () => ({}) };
    if (url.includes("/rest/v1/admins?select=role")) return { ok: true, status: 200, json: async () => (u ? [{ role: u.role }] : []) };
    return inner(url, opt); };
  const router = api("comms/[action].js");
  return { db, call: async (t, body) => { const r = res(); await router({ method: "POST", query: { action: "team" }, headers: t ? { authorization: "Bearer " + t } : {}, body }, r); return r; } };
}
test("any administrator sees people and what is connected; strangers do not", async () => {
  const s = setup(); assert.equal((await s.call(null, { action: "people" })).code, 401);
  const r = await s.call("ed", { action: "people" }); assert.equal(r.body.admins.length, 2); assert.equal(r.body.admins[0].email, "b@x.com"); assert.equal(r.body.care_team[0].email, "c@x.com");
  assert.ok("sms" in (await s.call("ed", { action: "status" })).body);
});
test("only a super administrator changes automations and administrators", async () => {
  const s = setup();
  assert.equal((await s.call("ed", { action: "rule_set", key: "birthday", mode: "automatic", channels: ["email"] })).code, 403);
  assert.equal((await s.call("boss", { action: "rule_set", key: "birthday", mode: "automatic", channels: ["email", "sms", "fax"] })).code, 200);
  assert.deepEqual(s.db.t.automation_rules[0].channels, ["email", "sms"]); assert.equal((await s.call("boss", { action: "rule_set", key: "nope", mode: "automatic", channels: [] })).code, 404);
  assert.equal((await s.call("boss", { action: "admin_role", user_id: A1, role: "moderator" })).code, 400);       // not yourself
  assert.equal((await s.call("boss", { action: "admin_role", user_id: A2, role: "moderator" })).code, 200); assert.equal(s.db.t.admins[1].role, "moderator");
  assert.equal((await s.call("boss", { action: "admin_remove", user_id: A1 })).code, 400);
  assert.equal((await s.call("boss", { action: "admin_remove", user_id: A2 })).code, 200); assert.equal(s.db.t.admins.length, 1);
});
