// DCF UNN birthday flyer renderer. Pure drawing code: window.DCFArt.draw(canvas, opts).
// Layouts: "editorial" (Luxury Editorial), "royal" (Royal Celebration), "institutional" (Modern Institutional).
// Sizes: portrait 1080x1350, square 1080x1080, story 1080x1920. Two typefaces only (Fraunces + Libre Franklin).
// Logos are drawn contained (never stretched or recoloured) on a white disc; photographs are cropped, never distorted.
(() => {
  const NAVY = "#0b1f4d", DEEP = "#071538", ROYAL = "#1d3f91", GOLD = "#c9a227", CHAMP = "#e9d28a", IVORY = "#f7f1de";
  const SERIF = "Fraunces, Georgia, serif", SANS = '"Libre Franklin", "Helvetica Neue", Arial, sans-serif';
  const SIZES = { portrait: [1080, 1350], square: [1080, 1080], story: [1080, 1920] };
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  const wrap = (ctx, text, maxW) => { const lines = []; let cur = ""; for (const w of String(text).split(/\s+/).filter(Boolean)) { const t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); return lines; };
  // Largest font size (between max and min) at which the text fits the box; the text is shortened with "…" only if even the smallest size cannot hold it.
  function fitBlock(ctx, text, fontFn, maxW, maxH, max, min, lh = 1.38) {
    for (let s = max; s >= min; s -= 1) { ctx.font = fontFn(s); const l = wrap(ctx, text, maxW); if (l.length * s * lh <= maxH) return { s, lines: l, lh }; }
    ctx.font = fontFn(min); let l = wrap(ctx, text, maxW); const n = Math.max(1, Math.floor(maxH / (min * lh)));
    if (l.length > n) { l = l.slice(0, n); l[n - 1] = l[n - 1].replace(/[\s,;:.!?-]+$/, "") + "\u2026"; while (ctx.measureText(l[n - 1]).width > maxW && l[n - 1].length > 3) l[n - 1] = l[n - 1].slice(0, -2) + "\u2026"; }
    return { s: min, lines: l, lh };
  }
  const fitLine = (ctx, text, fontFn, maxW, max, min) => { let s = max; for (; s > min; s -= 1) { ctx.font = fontFn(s); if (ctx.measureText(text).width <= maxW) break; } ctx.font = fontFn(s); return s; };
  function spaced(ctx, text, x, y, gap, align = "center") { const ch = [...text], w = ch.reduce((a, c) => a + ctx.measureText(c).width + gap, -gap); let cx = align === "center" ? x - w / 2 : align === "right" ? x - w : x; const keep = ctx.textAlign; ctx.textAlign = "left"; for (const c of ch) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + gap; } ctx.textAlign = keep; return w; }
  function lines(ctx, block, x, y, align = "center") { ctx.textAlign = align; block.lines.forEach((l, i) => ctx.fillText(l, x, y + i * block.s * block.lh)); return block.lines.length * block.s * block.lh; }
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  const arch = (ctx, x, y, w, h) => { const r = w / 2; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath(); };
  const goldGrad = (ctx, x0, y0, x1, y1) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "#f3e3a1"); g.addColorStop(.5, "#c9a227"); g.addColorStop(1, "#e9d28a"); return g; };
  // Crop to fill the box (keeps proportions); the focus leans to the upper part of the picture so faces stay in frame.
  function cover(ctx, img, x, y, w, h, fy = 0.3) { const k = Math.max(w / img.width, h / img.height), iw = w / k, ih = h / k, sx = (img.width - iw) / 2, sy = Math.max(0, Math.min(img.height - ih, (img.height - ih) * fy)); ctx.drawImage(img, sx, sy, iw, ih, x, y, w, h); }
  function contain(ctx, img, cx, cy, box) { const k = Math.min(box / img.width, box / img.height), w = img.width * k, h = img.height * k; ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h); }
  function logo(ctx, img, cx, cy, r, ring = GOLD) {
    if (!img) return;   // a missing logo is left out, never replaced by an invented one
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = r * .35; ctx.shadowOffsetY = r * .1; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.restore();
    if (img) contain(ctx, img, cx, cy, r * 1.62); ctx.strokeStyle = ring; ctx.lineWidth = Math.max(2, r * .07); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  }
  function initials(name) { return (name || "DCF").split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase(); }
  function noPhoto(ctx, x, y, w, h, name, s) { const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, ROYAL); g.addColorStop(1, NAVY); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.fillStyle = CHAMP; ctx.font = `800 ${Math.min(w, h) * .32}px ${SERIF}`; ctx.textAlign = "center"; ctx.fillText(initials(name), x + w / 2, y + h / 2 + Math.min(w, h) * .11); }
  // very light woven texture (diagonal hairlines) so flat colour never looks cheap
  function texture(ctx, w, h, a = .05) { ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 1; ctx.beginPath(); for (let i = -h; i < w; i += 14) { ctx.moveTo(i, 0); ctx.lineTo(i + h, h); } ctx.stroke(); ctx.restore(); }
  function corner(ctx, x, y, sx, sy, len, color) { ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy); ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, len); ctx.lineTo(0, 0); ctx.lineTo(len, 0); ctx.stroke(); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(14, len * .6); ctx.lineTo(14, 14); ctx.lineTo(len * .6, 14); ctx.stroke(); ctx.restore(); }
  function dateText(o) { return o.month && o.day ? `${o.day} ${MONTHS[o.month - 1]}` : ""; }
  function subText(o) { return [o.dept, o.level && (/^\d/.test(o.level) ? "Level " + o.level : o.level)].filter(Boolean).join("   \u00B7   "); }
  function nameLine(ctx, o, x, y, maxW, max, color, align = "center") { const n = o.name || "Celebrant's name"; const s = fitLine(ctx, n, (z) => `800 ${z}px ${SERIF}`, maxW, max, 30); ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(n, x, y); return s; }
  function verseBlock(ctx, o, x, y, maxW, maxH, color, refColor, size, align = "center") {
    if (!o.verseRef) return 0; const txt = `\u201C${(o.verseText || "").replace(/^[\u201C"]|[\u201D"]$/g, "")}\u201D`, b = fitBlock(ctx, txt, (s) => `italic 400 ${s}px ${SANS}`, maxW, maxH - size * 1.7, size, Math.max(13, size - 8), 1.35);
    ctx.fillStyle = color; const h = lines(ctx, b, x, y, align); ctx.fillStyle = refColor; ctx.font = `700 ${Math.round(b.s * 1.02)}px ${SANS}`; ctx.textAlign = align; ctx.fillText("\u2014 " + o.verseRef, x, y + h + b.s * .35); return h + b.s * 1.5;
  }

  // ---------------------------------------------------------------- Layout A: Luxury Editorial
  function editorial(ctx, o, W, H) {
    const k = W / 1080, tall = H > 1500, sq = H < 1200;
    const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, DEEP); bg.addColorStop(.55, NAVY); bg.addColorStop(1, "#0d2a66"); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); texture(ctx, W, H, .035);
    const vg = ctx.createRadialGradient(W / 2, H * .42, H * .1, W / 2, H * .42, H * .75); vg.addColorStop(0, "rgba(233,210,138,.14)"); vg.addColorStop(1, "rgba(0,0,0,.25)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = goldGrad(ctx, 0, 0, W, H); ctx.lineWidth = 3; ctx.strokeRect(36 * k, 36 * k, W - 72 * k, H - 72 * k);
    const top = 70 * k, lr = 46 * k; logo(ctx, o.dcf, 120 * k, top + lr, lr); logo(ctx, o.unn, W - 120 * k, top + lr, lr);
    ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = `800 ${34 * k}px ${SERIF}`; ctx.fillText("DUNAMIS CAMPUS FELLOWSHIP", W / 2, top + lr - 6 * k); ctx.fillStyle = CHAMP; ctx.font = `600 ${19 * k}px ${SANS}`; spaced(ctx, "UNIVERSITY OF NIGERIA, NSUKKA", W / 2, top + lr + 30 * k, 4 * k);
    let y = top + lr * 2 + (sq ? 42 : 66) * k;
    ctx.strokeStyle = "rgba(233,210,138,.55)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(W / 2 - 150 * k, y); ctx.lineTo(W / 2 + 150 * k, y); ctx.stroke(); ctx.fillStyle = GOLD; ctx.save(); ctx.translate(W / 2, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-5 * k, -5 * k, 10 * k, 10 * k); ctx.restore();
    y += (sq ? 44 : 62) * k; ctx.fillStyle = CHAMP; ctx.font = `600 ${(sq ? 24 : 28) * k}px ${SANS}`; spaced(ctx, "H A P P Y", W / 2, y, 14 * k);
    y += (sq ? 86 : 118) * k; ctx.fillStyle = goldGrad(ctx, 0, y - 110 * k, 0, y); ctx.font = `800 ${(sq ? 122 : 156) * k}px ${SERIF}`; ctx.textAlign = "center"; ctx.fillText("Birthday", W / 2, y);
    y += (sq ? 28 : 46) * k;
    // portrait: tall arch with gold border
    const sh = (o.comment || "").length > 260 ? .86 : 1, pw = (sq ? 230 : tall ? 540 : 290) * k * sh, ph = (sq ? 270 : tall ? 740 : 355) * k * sh, px = (W - pw) / 2;
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 40 * k; ctx.shadowOffsetY = 16 * k; ctx.fillStyle = goldGrad(ctx, px, y, px + pw, y + ph); arch(ctx, px - 9 * k, y - 9 * k, pw + 18 * k, ph + 18 * k); ctx.fill(); ctx.restore();
    ctx.save(); arch(ctx, px, y, pw, ph); ctx.clip(); if (o.photo) cover(ctx, o.photo, px, y, pw, ph, .22); else noPhoto(ctx, px, y, pw, ph, o.name); ctx.restore();
    ctx.strokeStyle = DEEP; ctx.lineWidth = 3 * k; arch(ctx, px, y, pw, ph); ctx.stroke();
    y += ph + (sq ? 58 : tall ? 86 : 86) * k;
    nameLine(ctx, o, W / 2, y, W - 200 * k, (sq ? 62 : tall ? 92 : 78) * k, "#fff"); y += (sq ? 34 : tall ? 52 : 44) * k;
    ctx.fillStyle = CHAMP; ctx.font = `600 ${(sq ? 21 : tall ? 29 : 25) * k}px ${SANS}`; ctx.textAlign = "center"; ctx.fillText(subText(o), W / 2, y);
    const d = dateText(o); if (d) { y += (sq ? 34 : tall ? 54 : 44) * k; ctx.fillStyle = GOLD; ctx.font = `italic 600 ${(sq ? 24 : tall ? 33 : 28) * k}px ${SERIF}`; ctx.fillText(d, W / 2, y); }
    const foot = H - 36 * k - 64 * k, vBox = (sq ? 88 : tall ? 170 : 120) * k; let my = y + (sq ? 40 : tall ? 70 : 52) * k;
    const mh = foot - vBox - my - 22 * k; ctx.fillStyle = "rgba(255,255,255,.94)"; const mb = fitBlock(ctx, o.comment || "Your appreciation message will appear here.", (s) => `italic 400 ${s}px ${SANS}`, W - 260 * k, mh, (sq ? 23 : tall ? 34 : 27) * k, 17 * k);
    lines(ctx, mb, W / 2, my, "center"); const vy = my + mb.lines.length * mb.s * mb.lh + 14 * k;
    verseBlock(ctx, o, W / 2, vy + 10 * k, W - 240 * k, foot - vy - 10 * k, "rgba(233,210,138,.95)", CHAMP, (sq ? 17 : tall ? 25 : 20) * k);
    footer(ctx, W, H, k, "dark");
  }
  function footer(ctx, W, H, k, mode) { const y = H - 36 * k - 56 * k; ctx.fillStyle = mode === "dark" ? goldGrad(ctx, 0, y, W, y) : NAVY; ctx.fillRect(36 * k, y, W - 72 * k, 56 * k); ctx.fillStyle = mode === "dark" ? NAVY : CHAMP; ctx.font = `800 ${24 * k}px ${SERIF}`; ctx.textAlign = "center"; spaced(ctx, "WIN.  BUILD.  COMMISSION.   \u00B7   DCF UNN", W / 2, y + 36 * k, 3 * k); }

  // ---------------------------------------------------------------- Layout B: Royal Celebration
  function royal(ctx, o, W, H) {
    const k = W / 1080, sq = H < 1200, tall = H > 1500;
    const bg = ctx.createLinearGradient(0, 0, W * .7, H); bg.addColorStop(0, NAVY); bg.addColorStop(1, ROYAL); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const rg = ctx.createRadialGradient(W / 2, H * .5, 40, W / 2, H * .5, H * .62); rg.addColorStop(0, "rgba(233,210,138,.30)"); rg.addColorStop(1, "rgba(233,210,138,0)"); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    texture(ctx, W, H, .03);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4 * k; ctx.strokeRect(30 * k, 30 * k, W - 60 * k, H - 60 * k); ctx.strokeStyle = "rgba(233,210,138,.45)"; ctx.lineWidth = 1.5; ctx.strokeRect(46 * k, 46 * k, W - 92 * k, H - 92 * k);
    [[54, 54, 1, 1], [W / k - 54, 54, -1, 1], [54, H / k - 54, 1, -1], [W / k - 54, H / k - 54, -1, -1]].forEach(([x, y, a, b]) => corner(ctx, x * k, y * k, a, b, 56 * k, GOLD));
    const hy = (sq ? 128 : 150) * k, R = (sq ? 52 : 62) * k; logo(ctx, o.dcf, 150 * k, hy, R); logo(ctx, o.unn, W - 150 * k, hy, R);
    ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = `800 ${34 * k}px ${SERIF}`; ctx.fillText("Dunamis Campus Fellowship", W / 2, hy - 2 * k); ctx.fillStyle = CHAMP; ctx.font = `600 ${19 * k}px ${SANS}`; spaced(ctx, "UNIVERSITY OF NIGERIA, NSUKKA", W / 2, hy + 34 * k, 3.5 * k);
    let y = hy + R + (sq ? 36 : 50) * k; ctx.strokeStyle = "rgba(233,210,138,.6)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(110 * k, y); ctx.lineTo(W - 110 * k, y); ctx.stroke();
    y += (sq ? 56 : 74) * k; ctx.fillStyle = CHAMP; ctx.font = `600 ${(sq ? 24 : 30) * k}px ${SANS}`; spaced(ctx, "H A P P Y", W / 2, y, 12 * k);
    y += (sq ? 92 : tall ? 150 : 124) * k; ctx.fillStyle = goldGrad(ctx, 0, y - 120 * k, 0, y + 10 * k); ctx.font = `800 ${(sq ? 128 : 168) * k}px ${SERIF}`; ctx.textAlign = "center"; ctx.fillText("Birthday!", W / 2, y);
    const pr = (sq ? 105 : tall ? 265 : 136) * k * ((o.comment || "").length > 260 && !tall ? .88 : 1), cy = y + (sq ? 40 : 52) * k + pr + 18 * k, cx = W / 2;
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 36 * k; ctx.shadowOffsetY = 14 * k; ctx.fillStyle = goldGrad(ctx, cx - pr, cy - pr, cx + pr, cy + pr); ctx.beginPath(); ctx.arc(cx, cy, pr + 13 * k, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = DEEP; ctx.beginPath(); ctx.arc(cx, cy, pr + 4 * k, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 7); ctx.clip(); if (o.photo) cover(ctx, o.photo, cx - pr, cy - pr, pr * 2, pr * 2, .25); else noPhoto(ctx, cx - pr, cy - pr, pr * 2, pr * 2, o.name); ctx.restore();
    ctx.strokeStyle = "rgba(233,210,138,.4)"; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.arc(cx, cy, pr + 32 * k, 0, 7); ctx.stroke();
    y = cy + pr + (sq ? 66 : tall ? 96 : 92) * k; nameLine(ctx, o, W / 2, y, W - 200 * k, (sq ? 60 : tall ? 90 : 76) * k, "#fff");
    y += (sq ? 36 : tall ? 54 : 44) * k; ctx.fillStyle = CHAMP; ctx.font = `600 ${(sq ? 21 : tall ? 29 : 25) * k}px ${SANS}`; ctx.textAlign = "center"; ctx.fillText(subText(o), W / 2, y);
    const d = dateText(o); if (d) { y += (sq ? 34 : tall ? 54 : 42) * k; ctx.fillStyle = GOLD; ctx.font = `800 ${(sq ? 24 : tall ? 34 : 29) * k}px ${SERIF}`; ctx.fillText(d, W / 2, y); }
    const foot = H - 30 * k - 58 * k - 22 * k, vBox = (sq ? 84 : tall ? 170 : 116) * k, my = y + (sq ? 34 : tall ? 70 : 46) * k, mh = foot - vBox - my;
    ctx.fillStyle = "rgba(255,255,255,.95)"; const mb = fitBlock(ctx, o.comment || "Your appreciation message will appear here.", (s) => `italic 400 ${s}px ${SANS}`, W - 240 * k, mh, (sq ? 22 : tall ? 33 : 26) * k, 17 * k);
    lines(ctx, mb, W / 2, my, "center"); const vy = my + mb.lines.length * mb.s * mb.lh + 10 * k; verseBlock(ctx, o, W / 2, vy + 8 * k, W - 220 * k, foot - vy, CHAMP, "#fff", (sq ? 17 : tall ? 25 : 20) * k);
    ctx.fillStyle = goldGrad(ctx, 0, H - 88 * k, W, H - 88 * k); ctx.fillRect(30 * k, H - 88 * k, W - 60 * k, 58 * k); ctx.fillStyle = NAVY; ctx.font = `800 ${26 * k}px ${SERIF}`; ctx.textAlign = "center"; spaced(ctx, "WIN.  BUILD.  COMMISSION.   \u00B7   DCF UNN", W / 2, H - 50 * k, 3 * k);
  }

  // ---------------------------------------------------------------- Layout C: Modern Institutional
  function institutional(ctx, o, W, H) {
    const k = W / 1080, sq = H < 1200, tall = H > 1500;
    ctx.fillStyle = IVORY; ctx.fillRect(0, 0, W, H);
    const hh = (sq ? 178 : 200) * k, hg = ctx.createLinearGradient(0, 0, W, hh); hg.addColorStop(0, DEEP); hg.addColorStop(1, ROYAL); ctx.fillStyle = hg; ctx.fillRect(0, 0, W, hh); texture(ctx, W, hh, .04);
    ctx.fillStyle = goldGrad(ctx, 0, hh, W, hh); ctx.fillRect(0, hh, W, 7 * k);
    const R = (sq ? 52 : 60) * k; logo(ctx, o.dcf, 90 * k + R * .4, hh / 2, R); logo(ctx, o.unn, W - 90 * k - R * .4, hh / 2, R);
    ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = `800 ${35 * k}px ${SERIF}`; ctx.fillText("DUNAMIS CAMPUS FELLOWSHIP", W / 2, hh / 2 - 2 * k); ctx.fillStyle = CHAMP; ctx.font = `600 ${19 * k}px ${SANS}`; spaced(ctx, "UNIVERSITY OF NIGERIA, NSUKKA", W / 2, hh / 2 + 34 * k, 4 * k);
    let y = hh + (sq ? 70 : 96) * k; const m = 64 * k;
    ctx.textAlign = "left"; ctx.fillStyle = GOLD; ctx.font = `700 ${(sq ? 22 : 26) * k}px ${SANS}`; spaced(ctx, "WE CELEBRATE YOU", m, y, 7 * k, "left");
    y += (sq ? 74 : 108) * k; const headW = W - m - 430 * k - m - 24 * k; let hs = (sq ? 100 : 132) * k; ctx.font = `800 ${hs}px ${SERIF}`; while (ctx.measureText("Birthday").width > (sq ? 99999 : headW) && hs > 60 * k) { hs -= 2; ctx.font = `800 ${hs}px ${SERIF}`; } ctx.fillStyle = NAVY; ctx.textAlign = "left"; ctx.fillText("Happy", m, y); y += hs * .94; ctx.fillText("Birthday", m, y);
    // photograph (rounded rectangle) beside the identity block
    const pw = (sq ? 300 : tall ? 430 : 380) * k, ph = (sq ? 330 : tall ? 700 : 470) * k, px = W - m - pw, py = hh + (sq ? 40 : 66) * k;
    ctx.save(); ctx.shadowColor = "rgba(11,31,77,.35)"; ctx.shadowBlur = 30 * k; ctx.shadowOffsetY = 14 * k; ctx.fillStyle = "#fff"; rr(ctx, px - 10 * k, py - 10 * k, pw + 20 * k, ph + 20 * k, 18 * k); ctx.fill(); ctx.restore();
    ctx.save(); rr(ctx, px, py, pw, ph, 12 * k); ctx.clip(); if (o.photo) cover(ctx, o.photo, px, py, pw, ph, .22); else noPhoto(ctx, px, py, pw, ph, o.name); ctx.restore(); ctx.strokeStyle = GOLD; ctx.lineWidth = 3 * k; rr(ctx, px, py, pw, ph, 12 * k); ctx.stroke();
    const leftW = px - m - 30 * k; y += (sq ? 56 : 78) * k; ctx.textAlign = "left"; const ns = fitLine(ctx, o.name || "Celebrant's name", (z) => `800 ${z}px ${SERIF}`, leftW, (sq ? 52 : 64) * k, 26 * k);
    // long names wrap to two lines instead of shrinking too far
    const nm = o.name || "Celebrant's name"; let ny = y; if (ns < 40 * k && nm.includes(" ")) { ctx.font = `800 ${(sq ? 46 : 54) * k}px ${SERIF}`; const nl = wrap(ctx, nm, leftW).slice(0, 2); ctx.fillStyle = NAVY; nl.forEach((l, i) => ctx.fillText(l, m, y + i * 58 * k)); ny = y + (nl.length - 1) * 58 * k; } else { ctx.fillStyle = NAVY; ctx.fillText(nm, m, y); }
    ny += (sq ? 38 : 46) * k; ctx.fillStyle = ROYAL; ctx.font = `700 ${(sq ? 22 : 26) * k}px ${SANS}`; const dl = fitBlock(ctx, o.dept || "", (s) => `700 ${s}px ${SANS}`, leftW, 70 * k, (sq ? 22 : 26) * k, 15 * k, 1.25); ctx.fillStyle = ROYAL; const dh = lines(ctx, dl, m, ny, "left");
    let ly = ny + (o.dept ? dh : 0) + 6 * k; if (o.level) { ctx.fillStyle = "#4a5a7c"; ctx.font = `600 ${(sq ? 21 : 24) * k}px ${SANS}`; ctx.textAlign = "left"; ctx.fillText(/^\d/.test(o.level) ? "Level " + o.level : o.level, m, ly); ly += 34 * k; }
    const d = dateText(o); if (d) { ctx.fillStyle = GOLD; ctx.font = `italic 700 ${(sq ? 26 : 30) * k}px ${SERIF}`; ctx.textAlign = "left"; ctx.fillText(d, m, ly + 6 * k); }
    // message panel with gold rule, then verse on a navy strip
    const top = Math.max(py + ph + (sq ? 40 : 54) * k, ly + (d ? 44 : 20) * k), footH = (sq ? 150 : 190) * k, pnlH = H - top - footH - (sq ? 18 : 26) * k;
    const mb = fitBlock(ctx, o.comment || "Your appreciation message will appear here.", (z) => `italic 400 ${z}px ${SANS}`, W - 2 * m - 70 * k, pnlH - 44 * k, (sq ? 26 : tall ? 42 : 34) * k, 16 * k);
    const th = mb.lines.length * mb.s * mb.lh, ph2 = Math.min(pnlH, th + 64 * k), ty = top + (pnlH - ph2) / 2;
    ctx.fillStyle = "#fff"; ctx.save(); ctx.shadowColor = "rgba(11,31,77,.12)"; ctx.shadowBlur = 20 * k; rr(ctx, m, ty, W - 2 * m, ph2, 14 * k); ctx.fill(); ctx.restore(); ctx.fillStyle = GOLD; ctx.fillRect(m, ty + 14 * k, 7 * k, ph2 - 28 * k);
    ctx.fillStyle = "#1c2a4a"; lines(ctx, mb, m + 34 * k, ty + 32 * k + mb.s * .8, "left");
    const fy = H - footH; ctx.fillStyle = NAVY; ctx.fillRect(0, fy, W, footH); ctx.fillStyle = goldGrad(ctx, 0, fy, W, fy); ctx.fillRect(0, fy, W, 5 * k);
    verseBlock(ctx, o, W / 2, fy + (sq ? 42 : 52) * k, W - 200 * k, footH - 50 * k, "rgba(255,255,255,.95)", CHAMP, (sq ? 17 : 20) * k);
    ctx.fillStyle = "rgba(233,210,138,.75)"; ctx.font = `700 ${16 * k}px ${SANS}`; ctx.textAlign = "center"; spaced(ctx, "WIN.  BUILD.  COMMISSION.  \u00B7  DCF UNN", W / 2, H - 16 * k, 3 * k);
  }

  // ---------------------------------------------------------------- Layout D: Ivory Classic
  function classic(ctx, o, W, H) {
    const k = W / 1080, sq = H < 1200, tall = H > 1500;
    ctx.fillStyle = IVORY; ctx.fillRect(0, 0, W, H); const pg = ctx.createRadialGradient(W / 2, H * .45, 50, W / 2, H * .45, H * .7); pg.addColorStop(0, "rgba(255,255,255,.9)"); pg.addColorStop(1, "rgba(201,162,39,.12)"); ctx.fillStyle = pg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = NAVY; ctx.lineWidth = 6 * k; ctx.strokeRect(34 * k, 34 * k, W - 68 * k, H - 68 * k); ctx.strokeStyle = GOLD; ctx.lineWidth = 2 * k; ctx.strokeRect(50 * k, 50 * k, W - 100 * k, H - 100 * k);
    [[62, 62, 1, 1], [W / k - 62, 62, -1, 1], [62, H / k - 62, 1, -1], [W / k - 62, H / k - 62, -1, -1]].forEach(([x, y, a, b]) => corner(ctx, x * k, y * k, a, b, 50 * k, GOLD));
    const hy = (sq ? 132 : 150) * k, R = (sq ? 48 : 56) * k; logo(ctx, o.dcf, 150 * k, hy, R, NAVY); logo(ctx, o.unn, W - 150 * k, hy, R, NAVY);
    ctx.textAlign = "center"; ctx.fillStyle = NAVY; ctx.font = `800 ${32 * k}px ${SERIF}`; ctx.fillText("DUNAMIS CAMPUS FELLOWSHIP", W / 2, hy - 2 * k); ctx.fillStyle = "#8a6d12"; ctx.font = `600 ${18 * k}px ${SANS}`; spaced(ctx, "UNIVERSITY OF NIGERIA, NSUKKA", W / 2, hy + 32 * k, 4 * k);
    let y = hy + R + (sq ? 70 : 100) * k; ctx.fillStyle = NAVY; ctx.font = `italic 600 ${(sq ? 44 : 56) * k}px ${SERIF}`; ctx.textAlign = "center"; ctx.fillText("Happy", W / 2, y);
    y += (sq ? 96 : 124) * k; ctx.fillStyle = NAVY; ctx.font = `800 ${(sq ? 112 : 150) * k}px ${SERIF}`; ctx.fillText("Birthday", W / 2, y);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.moveTo(W / 2 - 140 * k, y + 26 * k); ctx.lineTo(W / 2 + 140 * k, y + 26 * k); ctx.stroke();
    const sh = (o.comment || "").length > 260 ? .86 : 1, rx = (sq ? 120 : tall ? 260 : 150) * k * sh, ry = rx * 1.22, cx = W / 2, cy = y + 60 * k + ry;
    ctx.save(); ctx.shadowColor = "rgba(11,31,77,.35)"; ctx.shadowBlur = 30 * k; ctx.shadowOffsetY = 12 * k; ctx.fillStyle = goldGrad(ctx, cx - rx, cy - ry, cx + rx, cy + ry); ctx.beginPath(); ctx.ellipse(cx, cy, rx + 10 * k, ry + 10 * k, 0, 0, 7); ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.clip(); if (o.photo) cover(ctx, o.photo, cx - rx, cy - ry, rx * 2, ry * 2, .22); else noPhoto(ctx, cx - rx, cy - ry, rx * 2, ry * 2, o.name); ctx.restore();
    y = cy + ry + (sq ? 62 : tall ? 100 : 84) * k; nameLine(ctx, o, W / 2, y, W - 220 * k, (sq ? 58 : tall ? 86 : 72) * k, NAVY);
    y += (sq ? 34 : tall ? 52 : 42) * k; ctx.fillStyle = "#8a6d12"; ctx.font = `700 ${(sq ? 20 : tall ? 28 : 24) * k}px ${SANS}`; ctx.textAlign = "center"; ctx.fillText(subText(o), W / 2, y);
    const d = dateText(o); if (d) { y += (sq ? 32 : tall ? 52 : 42) * k; ctx.fillStyle = GOLD; ctx.font = `italic 700 ${(sq ? 24 : tall ? 32 : 28) * k}px ${SERIF}`; ctx.fillText(d, W / 2, y); }
    const foot = H - 50 * k - 62 * k, vBox = (sq ? 84 : tall ? 170 : 116) * k, my = y + (sq ? 38 : tall ? 66 : 48) * k, mh = foot - vBox - my - 10 * k;
    ctx.fillStyle = "#1c2a4a"; const mb = fitBlock(ctx, o.comment || "Your appreciation message will appear here.", (z) => `italic 400 ${z}px ${SANS}`, W - 260 * k, mh, (sq ? 22 : tall ? 33 : 26) * k, 17 * k); lines(ctx, mb, W / 2, my, "center");
    const vy = my + mb.lines.length * mb.s * mb.lh + 10 * k; verseBlock(ctx, o, W / 2, vy + 8 * k, W - 240 * k, foot - vy, "#4a5a7c", "#8a6d12", (sq ? 16 : tall ? 24 : 19) * k);
    ctx.fillStyle = NAVY; ctx.fillRect(50 * k, H - 50 * k - 56 * k, W - 100 * k, 56 * k); ctx.fillStyle = CHAMP; ctx.font = `800 ${23 * k}px ${SERIF}`; ctx.textAlign = "center"; spaced(ctx, "WIN.  BUILD.  COMMISSION.   \u00B7   DCF UNN", W / 2, H - 50 * k - 20 * k, 3 * k);
  }

  // ---------------------------------------------------------------- Layout E: Magazine Cover (photograph full width at the top)
  function cover_(ctx, o, W, H) {
    const k = W / 1080, sq = H < 1200, tall = H > 1500, ph = H * (sq ? .58 : tall ? .56 : .6);
    ctx.fillStyle = DEEP; ctx.fillRect(0, 0, W, H);
    if (o.photo) cover(ctx, o.photo, 0, 0, W, ph, .2); else { const g = ctx.createLinearGradient(0, 0, W, ph); g.addColorStop(0, ROYAL); g.addColorStop(1, NAVY); ctx.fillStyle = g; ctx.fillRect(0, 0, W, ph); ctx.fillStyle = "rgba(233,210,138,.25)"; ctx.font = `800 ${ph * .5}px ${SERIF}`; ctx.textAlign = "center"; ctx.fillText(initials(o.name), W / 2, ph * .62); }
    const fade = ctx.createLinearGradient(0, ph * .45, 0, ph); fade.addColorStop(0, "rgba(7,21,56,0)"); fade.addColorStop(1, DEEP); ctx.fillStyle = fade; ctx.fillRect(0, ph * .45, W, ph * .55 + 1);
    const top = ctx.createLinearGradient(0, 0, 0, 230 * k); top.addColorStop(0, "rgba(7,21,56,.85)"); top.addColorStop(1, "rgba(7,21,56,0)"); ctx.fillStyle = top; ctx.fillRect(0, 0, W, 230 * k);
    const R = 46 * k; logo(ctx, o.dcf, 100 * k, 100 * k, R); logo(ctx, o.unn, W - 100 * k, 100 * k, R);
    ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = `800 ${30 * k}px ${SERIF}`; ctx.fillText("DUNAMIS CAMPUS FELLOWSHIP", W / 2, 96 * k); ctx.fillStyle = CHAMP; ctx.font = `600 ${17 * k}px ${SANS}`; spaced(ctx, "UNIVERSITY OF NIGERIA, NSUKKA", W / 2, 128 * k, 4 * k);
    let y = ph - (sq ? 70 : 96) * k; ctx.fillStyle = CHAMP; ctx.font = `600 ${(sq ? 22 : 26) * k}px ${SANS}`; spaced(ctx, "H A P P Y", W / 2, y, 13 * k);
    y += (sq ? 96 : 130) * k; ctx.fillStyle = goldGrad(ctx, 0, y - 120 * k, 0, y); ctx.font = `800 ${(sq ? 128 : 170) * k}px ${SERIF}`; ctx.textAlign = "center"; ctx.fillText("Birthday", W / 2, y);
    y += (sq ? 78 : tall ? 112 : 92) * k; nameLine(ctx, o, W / 2, y, W - 180 * k, (sq ? 54 : tall ? 82 : 66) * k, "#fff");
    y += (sq ? 30 : tall ? 46 : 38) * k; ctx.fillStyle = CHAMP; ctx.font = `600 ${(sq ? 19 : tall ? 27 : 23) * k}px ${SANS}`; ctx.textAlign = "center"; const d = dateText(o); ctx.fillText([subText(o), d].filter(Boolean).join("   \u00B7   "), W / 2, y);
    const foot = H - 30 * k - 54 * k, vBox = (sq ? 74 : tall ? 160 : 108) * k, my = y + (sq ? 30 : tall ? 60 : 42) * k, mh = foot - vBox - my;
    ctx.fillStyle = "rgba(255,255,255,.94)"; const mb = fitBlock(ctx, o.comment || "Your appreciation message will appear here.", (z) => `italic 400 ${z}px ${SANS}`, W - 230 * k, mh, (sq ? 20 : tall ? 32 : 25) * k, 16 * k); lines(ctx, mb, W / 2, my, "center");
    const vy = my + mb.lines.length * mb.s * mb.lh + 8 * k; verseBlock(ctx, o, W / 2, vy + 6 * k, W - 220 * k, foot - vy, CHAMP, "#fff", (sq ? 15 : tall ? 23 : 18) * k);
    ctx.fillStyle = goldGrad(ctx, 0, H - 84 * k, W, H - 84 * k); ctx.fillRect(0, H - 54 * k, W, 54 * k); ctx.fillStyle = NAVY; ctx.font = `800 ${23 * k}px ${SERIF}`; ctx.textAlign = "center"; spaced(ctx, "WIN.  BUILD.  COMMISSION.   \u00B7   DCF UNN", W / 2, H - 19 * k, 3 * k);
  }

  // ---------------------------------------------------------------- Layout F: Gold Ribbon (banner across the middle)
  function ribbon(ctx, o, W, H) {
    const k = W / 1080, sq = H < 1200, tall = H > 1500;
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, ROYAL); bg.addColorStop(.55, NAVY); bg.addColorStop(1, DEEP); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); texture(ctx, W, H, .03);
    const hy = (sq ? 104 : 120) * k, R = (sq ? 46 : 54) * k; logo(ctx, o.dcf, 110 * k, hy, R); logo(ctx, o.unn, W - 110 * k, hy, R);
    ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = `800 ${32 * k}px ${SERIF}`; ctx.fillText("DUNAMIS CAMPUS FELLOWSHIP", W / 2, hy - 2 * k); ctx.fillStyle = CHAMP; ctx.font = `600 ${18 * k}px ${SANS}`; spaced(ctx, "UNIVERSITY OF NIGERIA, NSUKKA", W / 2, hy + 32 * k, 4 * k);
    const sh = (o.comment || "").length > 260 ? .86 : 1, pr = (sq ? 110 : tall ? 300 : 150) * k * sh, cx = W / 2, cy = hy + R + (sq ? 40 : tall ? 90 : 60) * k + pr;
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 34 * k; ctx.shadowOffsetY = 12 * k; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cy, pr + 12 * k, 0, 7); ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 7); ctx.clip(); if (o.photo) cover(ctx, o.photo, cx - pr, cy - pr, pr * 2, pr * 2, .25); else noPhoto(ctx, cx - pr, cy - pr, pr * 2, pr * 2, o.name); ctx.restore();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 6 * k; ctx.beginPath(); ctx.arc(cx, cy, pr + 12 * k, 0, 7); ctx.stroke();
    // the ribbon (straight, with folded tails) carrying the headline
    const by = cy + pr + (sq ? 36 : tall ? 70 : 52) * k, bh = (sq ? 100 : tall ? 150 : 124) * k, bx = 40 * k;
    ctx.fillStyle = "#8a6d12"; ctx.beginPath(); ctx.moveTo(bx, by + 24 * k); ctx.lineTo(bx + 60 * k, by + 24 * k); ctx.lineTo(bx + 60 * k, by + bh + 24 * k); ctx.lineTo(bx, by + bh + 24 * k); ctx.lineTo(bx + 24 * k, by + bh / 2 + 24 * k); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W - bx, by + 24 * k); ctx.lineTo(W - bx - 60 * k, by + 24 * k); ctx.lineTo(W - bx - 60 * k, by + bh + 24 * k); ctx.lineTo(W - bx, by + bh + 24 * k); ctx.lineTo(W - bx - 24 * k, by + bh / 2 + 24 * k); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 18 * k; ctx.shadowOffsetY = 8 * k; ctx.fillStyle = goldGrad(ctx, 0, by, W, by + bh); ctx.fillRect(bx + 40 * k, by, W - 2 * bx - 80 * k, bh); ctx.restore();
    ctx.fillStyle = NAVY; ctx.font = `800 ${(sq ? 64 : tall ? 86 : 74) * k}px ${SERIF}`; ctx.textAlign = "center"; let ts = (sq ? 64 : tall ? 86 : 74) * k; while (ctx.measureText("HAPPY BIRTHDAY").width > W - 2 * bx - 150 * k && ts > 30) { ts -= 2; ctx.font = `800 ${ts}px ${SERIF}`; } ctx.fillText("HAPPY BIRTHDAY", W / 2, by + bh / 2 + ts * .33);
    let y = by + bh + (sq ? 64 : tall ? 120 : 86) * k; nameLine(ctx, o, W / 2, y, W - 200 * k, (sq ? 56 : tall ? 92 : 70) * k, "#fff");
    y += (sq ? 32 : tall ? 50 : 40) * k; ctx.fillStyle = CHAMP; ctx.font = `600 ${(sq ? 20 : tall ? 28 : 24) * k}px ${SANS}`; ctx.textAlign = "center"; ctx.fillText([subText(o), dateText(o)].filter(Boolean).join("   \u00B7   "), W / 2, y);
    const foot = H - 30 * k - 24 * k, vBox = (sq ? 76 : tall ? 160 : 108) * k, my = y + (sq ? 34 : tall ? 60 : 44) * k, mh = foot - vBox - my;
    ctx.fillStyle = "rgba(255,255,255,.94)"; const mb = fitBlock(ctx, o.comment || "Your appreciation message will appear here.", (z) => `italic 400 ${z}px ${SANS}`, W - 230 * k, mh, (sq ? 20 : tall ? 32 : 25) * k, 16 * k); lines(ctx, mb, W / 2, my, "center");
    const vy = my + mb.lines.length * mb.s * mb.lh + 8 * k; verseBlock(ctx, o, W / 2, vy + 6 * k, W - 220 * k, foot - vy, CHAMP, "#fff", (sq ? 15 : tall ? 23 : 18) * k);
    ctx.fillStyle = "rgba(233,210,138,.8)"; ctx.font = `700 ${17 * k}px ${SANS}`; ctx.textAlign = "center"; spaced(ctx, "WIN.  BUILD.  COMMISSION.  \u00B7  DCF UNN", W / 2, H - 28 * k, 3 * k);
  }

  const LAYOUTS = { editorial, royal, institutional, classic, cover: cover_, ribbon };
  function draw(cv, o) {
    const [W, H] = SIZES[o.size] || SIZES.portrait; cv.width = W; cv.height = H; const ctx = cv.getContext("2d"); ctx.textBaseline = "alphabetic"; ctx.textAlign = "center";
    (LAYOUTS[o.layout] || royal)(ctx, o, W, H); return [W, H];
  }
  window.DCFArt = { draw, SIZES, LAYOUTS: [["editorial", "Luxury Editorial"], ["royal", "Royal Celebration"], ["institutional", "Modern Institutional"], ["classic", "Ivory Classic"], ["cover", "Magazine Cover"], ["ribbon", "Gold Ribbon"]] };
})();
