const test = require("node:test");
const assert = require("node:assert/strict");
const { load, PROVIDERS } = require("./helpers");
const { create } = require("./fakedb");
const id = (n) => `0000000${n}-0000-4000-8000-000000000000`;
const M = (n, extra = {}) => ({ id: id(n), full_name: `Ada Obi${n}`, email: `a${n}@x.com`, phone: "08031234567", review_status: "approved", created_at: "2026-01-01T00:00:00Z", date_of_birth: null, ...extra });
const P = (m, extra = {}) => ({ member_id: m.id, email_opt_in: true, sms_opt_in: false, whatsapp_opt_in: false, opted_out: false, ...extra });
const R = (key) => ({ key, mode: "automatic", channels: ["email"] });
function setup(seed) { const api = load({ ...PROVIDERS }); const db = create(seed); db.install({}); return { db, cyc: api("_comms/member-cycle.js") }; }

test("birthday message goes only to consenting members whose birthday is today", async () => {
  const [a, b, c] = [M(1, { date_of_birth: "2003-12-12" }), M(2, { date_of_birth: "2003-12-13" }), M(3, { date_of_birth: "2001-12-12" })];
  const s = setup({ automation_rules: [R("birthday")], members: [a, b, c], member_preferences: [P(a), P(b), P(c, { opted_out: true })] });
  assert.equal((await s.cyc.birthdays("2026-12-12")).queued, 1);
  const q = s.db.t.message_queue; assert.equal(q[0].category, "birthday"); assert.match(q[0].subject, /Happy birthday, Ada/);
  await s.cyc.birthdays("2026-12-12"); assert.equal(s.db.t.message_queue.length, 1);        // never twice
});
test("29 February birthdays are celebrated on 28 February in a non-leap year", async () => {
  const a = M(1, { date_of_birth: "2004-02-29" });
  const s = setup({ automation_rules: [R("birthday")], members: [a], member_preferences: [P(a)] });
  assert.equal((await s.cyc.birthdays("2027-02-28")).queued, 1);
  assert.equal((await setup({ automation_rules: [R("birthday")], members: [a], member_preferences: [P(a)] }).cyc.birthdays("2028-02-28")).queued, 0);
});
test("each service is reminded on its own weekday only", async () => {
  const a = M(1), sched = [{ id: "s-tue", title: "Celebration Service", weekday: 2, start_time: "17:30:00", venue: "Hall", is_active: true }, { id: "s-fri", title: "Friday Prayer", weekday: 5, start_time: "17:00:00", venue: "Lawn Tennis", is_active: true }];
  const s = setup({ automation_rules: [R("meeting_reminder")], members: [a], member_preferences: [P(a)], meeting_schedule: sched });
  assert.equal((await s.cyc.serviceReminders("2026-12-15")).queued, 1);                      // a Tuesday
  assert.match(s.db.t.message_queue[0].subject, /Celebration Service at 5:30 PM/);
  assert.equal((await s.cyc.serviceReminders("2026-12-16")).queued, 0);                      // a Wednesday: nothing
  assert.equal((await s.cyc.serviceReminders("2026-12-18")).queued, 1);                      // a Friday
  assert.equal(s.cyc.isoWeekday("2026-12-13"), 7);                                           // Sunday
});
test("thank-you after a service goes to members who attended, once, and not to absentees", async () => {
  const [a, b] = [M(1), M(2)], today = new Date(Date.now() + 36e5).toISOString().slice(0, 10), yday = new Date(Date.now() + 36e5 - 864e5).toISOString().slice(0, 10);
  const s = setup({ automation_rules: [R("attendance_thanks")], members: [a, b], member_preferences: [P(a), P(b)], sessions: [{ id: "11111111-1111-4111-8111-111111111111", kind: "Bible Study", session_date: yday }], attendance: [{ id: "t1", session_id: "11111111-1111-4111-8111-111111111111", member_id: a.id }] });
  assert.equal((await s.cyc.attendanceThanks(today)).queued, 1);
  assert.equal(s.db.t.message_queue[0].recipient_address, "a1@x.com"); assert.match(s.db.t.message_queue[0].body, /Bible Study/);
  await s.cyc.attendanceThanks(today); assert.equal(s.db.t.message_queue.length, 1);
});
test("rules that are off send nothing, and the combined run reports each part", async () => {
  const a = M(1, { date_of_birth: "2003-12-12" });
  const s = setup({ automation_rules: [{ key: "birthday", mode: "disabled", channels: [] }], members: [a], member_preferences: [P(a)] });
  assert.equal((await s.cyc.birthdays("2026-12-12")).enabled, false);
  const r = await s.cyc.run(); assert.ok("birthdays" in r && "reminders" in r && "thanks" in r);
});
