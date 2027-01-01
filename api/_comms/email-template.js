// Branded HTML email with a plain-text alternative and an unsubscribe link.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function render({ subject, text, unsubscribeUrl }) {
  // A paragraph that is only "[image:https://...]" becomes a picture (own storage only); it is left out of the plain-text version.
  const IMG = /^\[image:(https:\/\/[^\s\]]+)\]$/, okImg = (u) => /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\//i.test(u);
  const paras = String(text).split(/\n{2,}/);
  const body = paras.map((p) => { const m = p.trim().match(IMG); if (m) return okImg(m[1]) ? `<p style="margin:0 0 18px;text-align:center"><img src="${esc(m[1])}" alt="Your birthday celebration" width="480" style="width:100%;max-width:480px;height:auto;border-radius:10px;border:0"></p>` : ""; return `<p style="margin:0 0 14px;line-height:1.6">${esc(p).replace(/\n/g, "<br>")}</p>`; }).join("");
  text = paras.filter((p) => !IMG.test(p.trim())).join("\n\n");
  const foot = unsubscribeUrl
    ? `You are receiving this because you agreed to hear from Dunamis Campus Fellowship by email. <a href="${esc(unsubscribeUrl)}" style="color:#0b1f4d">Unsubscribe</a>.`
    : "You are receiving this because you agreed to hear from Dunamis Campus Fellowship by email. Ask a leader to stop emails.";
  const html = `<!doctype html><html><body style="margin:0;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#16202e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:10px;overflow:hidden" cellpadding="0" cellspacing="0">
<tr><td style="background:#0b1f4d;color:#ffffff;padding:18px 24px;font-size:18px;font-weight:bold;border-bottom:3px solid #c9a227">Dunamis Campus Fellowship, UNN</td></tr>
<tr><td style="padding:24px"><h2 style="margin:0 0 16px;font-size:18px;color:#0b1f4d">${esc(subject)}</h2>${body}</td></tr>
<tr><td style="padding:14px 24px;background:#f4f6fb;font-size:12px;color:#5b6785">${foot}<br>University of Nigeria, Nsukka</td></tr>
</table></td></tr></table></body></html>`;
  const plain = `${text}\n\n--\nDunamis Campus Fellowship, University of Nigeria, Nsukka\n` + (unsubscribeUrl ? `Unsubscribe: ${unsubscribeUrl}` : "To stop emails, ask a leader.");
  return { html, text: plain };
}
module.exports = { render, esc };
