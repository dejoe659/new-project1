const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mb=$(".menu");document.addEventListener("click",e=>{$$("nav details.more[open]").forEach(d=>{if(!d.contains(e.target))d.open=false})});const mq=matchMedia("(max-width:760px)"),fixMore=()=>$$("nav details.more").forEach(d=>{if(mq.matches)d.open=true});fixMore();mq.addEventListener&&mq.addEventListener("change",fixMore);mb.onclick=()=>{const o=$("nav").classList.toggle("open");mb.setAttribute("aria-expanded",o)};
const SB_URL="https://takdaiqvaxancqrqwwhy.supabase.co",SB_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRha2RhaXF2YXhhbmNxcnF3d2h5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMyMDkyNDUsImV4cCI6MjEwODc4NTI0NX0.cMNEb_tr1gRtVRwJa5kQqvqctyR9UjdroJ34umG4L8Q";
// Shrink the photo in the browser (max 800px, JPEG) so uploads are small and fast on mobile data.
const shrink=async f=>{if(!/^image\//.test(f.type))throw new Error("Please choose an image file.");const i=await createImageBitmap(f),s=Math.min(1,800/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=Math.round(i.width*s);c.height=Math.round(i.height*s);c.getContext("2d").drawImage(i,0,0,c.width,c.height);
 return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error("Could not read that photo.")),"image/jpeg",.85))};
const uploadPhoto=async f=>{if(f.size>10485760)throw new Error("That photo is too large (max 10 MB).");const b=await shrink(f),n=crypto.randomUUID()+".jpg";
 const r=await fetch(SB_URL+"/storage/v1/object/member-photos/"+n,{method:"POST",headers:{apikey:SB_KEY,Authorization:"Bearer "+SB_KEY,"Content-Type":"image/jpeg"},body:b});
 if(!r.ok)throw new Error("Photo upload failed.");return SB_URL+"/storage/v1/object/public/member-photos/"+n};
$$("form.form:not([data-own])").forEach(f=>f.addEventListener("submit",async e=>{e.preventDefault();const m=$(".msg",f);m.className="msg";
 if(!f.checkValidity()){m.textContent="Please complete the required fields.";m.classList.add("err");return}
 const d=Object.fromEntries(new FormData(f));delete d.photo;$$("input[type=checkbox]",f).forEach(c=>d[c.name]=c.checked);
 const b=$("button",f);b.disabled=true;
 try{const pf=$("input[name=photo]",f);if(pf&&pf.files[0])d.photo_url=await uploadPhoto(pf.files[0]);const r=await fetch("/api/"+f.id,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(d)});const j=await r.json();
  if(!r.ok)throw new Error(j.error||"Something went wrong.");f.reset();m.textContent=j.message||"Thank you. We received it.";m.classList.add("ok")}
 catch(x){m.textContent=x.message+" Please try again or email us.";m.classList.add("err")}finally{b.disabled=false}}));
const tpl={
 testimonies:t=>`<article class="card"><h3>${esc(t.title)}</h3><p>${esc(t.content)}</p><small>${esc(t.name||"Anonymous")}</small></article>`,
 members:m=>`<article class="card" data-s="${esc((m.full_name+" "+(m.department||"")+" "+(m.course||"")+" "+(m.skills_business||"")).toLowerCase())}"><img class="avatar" loading="lazy" src="${m.photo_url?esc(m.photo_url):"/assets/avatar.svg"}" alt="${esc(m.full_name)}"><h3>${esc(m.full_name)}</h3><p class="k"><strong>Department:</strong> ${esc(m.department&&m.department.toLowerCase()!=="none yet"?m.department:"Not yet assigned")}</p><p class="k"><strong>Course of study:</strong> ${esc(m.course||"")}</p><p class="k"><strong>Level:</strong> ${esc(m.level)}</p>${m.skills_business?`<p class="k"><strong>Skills:</strong> ${esc(m.skills_business)}</p>`:""}${m.bio?`<p>${esc(m.bio)}</p>`:""}</article>`,
 events:e=>`<article class="card"><h3>${esc(e.title)}</h3><small>${esc(e.date||"")} ${esc(e.venue||"")}</small><p>${esc(e.details)}</p></article>`,
 gallery:g=>`<figure class="card" data-c="${esc(g.category)}"><img loading="lazy" src="${esc(g.url)}" alt="${esc(g.caption||g.event)}"><figcaption>${esc(g.event)} <small>${esc(g.date||"")}</small></figcaption></figure>`};
$$("[data-src]").forEach(async el=>{try{const r=await fetch("/api/public?type="+el.dataset.src);if(!r.ok)return;const a=await r.json();
 if(a.length)el.innerHTML=a.map(tpl[el.dataset.src]).join("")}catch{}});
const q=$("#q");if(q)q.oninput=()=>$$("#mlist .card").forEach(c=>c.hidden=!c.dataset.s.includes(q.value.toLowerCase()));
if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js");

// Content the super administrator edits in the dashboard (falls back to the page's own text if it cannot load).
(async()=>{try{const r=await fetch(SB_URL+"/rest/v1/site_settings?select=key,value",{headers:{apikey:SB_KEY,Authorization:"Bearer "+SB_KEY}});if(!r.ok)return;const S=Object.fromEntries((await r.json()).map(x=>[x.key,x.value]));
 const set=(k,fn)=>{const el=document.querySelector('[data-site="'+k+'"]');if(el&&S[k]!=null)fn(el,S[k])};
 set("about_vision",(e,v)=>e.textContent=v);set("about_mission",(e,v)=>e.textContent=v);set("about_commitment",(e,v)=>e.textContent=v);
 set("about_mandate",(e,v)=>e.innerHTML=v.map((m,i)=>`<article class="card"><h3>${i+1}. ${esc(m.title)}</h3><p>${esc(m.text)}</p></article>`).join(""));
 set("about_taglines",(e,v)=>e.innerHTML=v.map(m=>`<p class="band2"><small>${esc(m.label)}</small><br>${esc(m.text)}</p>`).join(""));
 const c=S.contact_info;if(c){const f=document.querySelector("footer");if(f){const t=f.querySelector('a[href^="tel:"]');if(t&&c.phone){t.textContent=c.phone;t.href="tel:+234"+c.phone.replace(/\D/g,"").replace(/^0/,"")}const w=f.querySelector('a[href^="https://wa.me"]');if(w&&c.phone){w.textContent="WhatsApp "+c.phone;w.href="https://wa.me/234"+c.phone.replace(/\D/g,"").replace(/^0/,"")}const m=f.querySelector('a[href^="mailto:"]');if(m&&c.email){m.textContent=c.email;m.href="mailto:"+c.email}const d=t&&t.parentElement;if(d&&c.times){const n=d.lastChild;if(n&&n.nodeType===3)n.textContent=c.times}}}
 const n=S.site_notice;if(n&&n.enabled&&n.text){const b=document.createElement("div");b.className="site-notice";b.setAttribute("role","status");b.textContent=n.text;document.body.prepend(b)}
}catch(e){}})();
