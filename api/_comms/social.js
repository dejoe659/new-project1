// Posts a published birthday flyer to the fellowship's Facebook Page and Instagram account through the Meta Graph API.
// Needs (set in Vercel, never in code): META_PAGE_ID + META_PAGE_TOKEN (Facebook), META_IG_USER_ID (Instagram; uses the same page token).
// Each platform is posted at most once per celebration (result kept in birthday_celebrations.social); a failure can be retried once from the dashboard.
// Hidden celebrants are never posted. Instagram only accepts JPEG, so the approval step also stores a .jpg next to the .png.
const { srv } = require("./db");
const SITE = "https://dcf-unn-site.vercel.app";
const V = () => process.env.META_GRAPH_VERSION || "v21.0";
const ready = () => ({ facebook: !!(process.env.META_PAGE_ID && process.env.META_PAGE_TOKEN), instagram: !!(process.env.META_IG_USER_ID && process.env.META_PAGE_TOKEN) });
const jpgOf = (u) => String(u || "").replace(/\.png(\?.*)?$/i, ".jpg");
const caption = (c) => {
  const n = String(c.full_name || "").trim(), msg = String(c.comment || "").trim();
  return `\uD83C\uDF82 Happy Birthday, ${n}!\n\n${msg}${c.verse_ref ? `\n\n\u2014 ${c.verse_ref}` : ""}\n\nWith love from all of us at Dunamis Campus Fellowship, UNN.\n${SITE}/birthdays?id=${c.id}\n\n#DCFUNN #DunamisCampusFellowship #HappyBirthday #UNN`.slice(0, 2000);
};
async function graph(path, params) {
  const r = await fetch(`https://graph.facebook.com/${V()}/${path}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ ...params, access_token: process.env.META_PAGE_TOKEN }) });
  let j = {}; try { j = await r.json(); } catch (_) {}
  if (!r.ok || j.error) throw new Error(String((j.error && j.error.message) || "HTTP " + r.status).slice(0, 160));
  return j;
}
const doFacebook = async (c) => (await graph(`${process.env.META_PAGE_ID}/photos`, { url: c.graphic_url, caption: caption(c) })).post_id || "ok";
async function doInstagram(c) {
  const m = await graph(`${process.env.META_IG_USER_ID}/media`, { image_url: jpgOf(c.graphic_url), caption: caption(c) });
  return (await graph(`${process.env.META_IG_USER_ID}/media_publish`, { creation_id: m.id })).id || "ok";
}
const PLATFORMS = { facebook: doFacebook, instagram: doInstagram };
// Post every platform that is connected and not already done. Never throws; returns what happened.
async function postAll(c, { retryFailed = false } = {}) {
  const out = {}; if (!c || c.status !== "published" || c.hide_public || !c.graphic_url) return { skipped: "not publishable" };
  const soc = { ...(c.social || {}) }, rd = ready(); let changed = false;
  for (const [p, fn] of Object.entries(PLATFORMS)) {
    if (!rd[p]) continue; const cur = soc[p];
    if (cur && (cur.status === "posted" || (cur.status === "failed" && !retryFailed))) continue;
    try { const id = await fn(c); soc[p] = { status: "posted", at: new Date().toISOString(), id: String(id) }; out[p] = "posted"; }
    catch (e) { soc[p] = { status: "failed", at: new Date().toISOString(), error: String(e.message).slice(0, 160) }; out[p] = "failed"; }
    changed = true;
  }
  if (changed) { try { await srv(`birthday_celebrations?id=eq.${c.id}`, { method: "PATCH", body: JSON.stringify({ social: soc }) }); } catch (_) {} }
  return out;
}
module.exports = { postAll, ready, caption, jpgOf };
