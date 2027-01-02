// Public "Celebrating our DCF family": only approved, published celebrations are readable (RLS), so this never shows a draft.
(()=>{const SOON=document.getElementById("soon");
const lagosNice=d=>new Date(d+"T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"long",timeZone:"UTC"});
if(SOON)fetch("/api/comms/birthdays").then(r=>r.ok?r.json():{upcoming:[]}).then(j=>{const u=j.upcoming||[];if(!u.length)return;const e=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));SOON.innerHTML=u.map(x=>`<li><b>${e(x.name)}</b><span>${e(lagosNice(x.on))}${x.days===1?" \u00B7 tomorrow":""}</span></li>`).join("");document.getElementById("soonwrap").hidden=false;const sec=document.getElementById("bdsec");if(sec)sec.hidden=false}).catch(()=>{});
const T=document.getElementById("today"),A=document.getElementById("archive"),H=document.getElementById("bdtoday");if(!T&&!H)return;
const SB="https://takdaiqvaxancqrqwwhy.supabase.co",K=(document.querySelector("script[src*='site.js']")&&window.SB_KEY)||null;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const lagos=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Lagos"}).format(new Date());
const nice=d=>new Date(d+"T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"long",timeZone:"UTC"});
const key=()=>{try{return typeof SB_KEY!=="undefined"?SB_KEY:null}catch{return null}};
const card=(c,focus)=>{const link=location.origin+"/birthdays?id="+c.id,msg="Happy Birthday, "+c.full_name+"! "+(c.comment||"")+" "+link;
 return `<article class="bday${focus?" focus":""}" id="b-${esc(c.id)}"><img loading="lazy" src="${esc(c.graphic_url)}" alt="Birthday graphic for ${esc(c.full_name)}"><div class="in"><h3>${esc(c.full_name)}</h3><small>${esc([c.department,c.level&&c.level+" Level"].filter(Boolean).join(" · "))} · ${esc(nice(c.celebrate_on))}</small><p>${esc(c.comment||"")}</p>
 <div class="share"><a href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp</a><a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}" target="_blank" rel="noopener">Facebook</a><a href="${esc(c.graphic_url)}" download>Download</a><button type="button" data-copy="${esc(msg)}">Copy message</button><button type="button" data-copy="${esc(link)}">Copy link</button></div></div></article>`};
document.addEventListener("click",async e=>{const b=e.target.closest("[data-copy]");if(!b)return;try{await navigator.clipboard.writeText(b.dataset.copy);const t=b.textContent;b.textContent="Copied";setTimeout(()=>b.textContent=t,1400)}catch{}});
(async()=>{try{const k=key();if(!k)return;const r=await fetch(SB+"/rest/v1/birthday_celebrations?select=id,full_name,department,level,celebrate_on,comment,graphic_url&order=celebrate_on.desc,full_name.asc&limit=60",{headers:{apikey:k,Authorization:"Bearer "+k}});if(!r.ok)return;
 const rows=await r.json(),today=lagos(),now=rows.filter(x=>x.celebrate_on===today),past=rows.filter(x=>x.celebrate_on!==today),id=new URLSearchParams(location.search).get("id");
 if(H){if(now.length){H.innerHTML=now.map(c=>card(c)).join("");document.getElementById("bdsec").hidden=false}return}
 if(now.length)T.innerHTML=now.map(c=>card(c,c.id===id)).join("");else T.innerHTML='<p class="empty">No birthdays to celebrate today. Check the recent celebrations below.</p>';
 if(past.length)A.innerHTML=past.map(c=>card(c,c.id===id)).join("");
 if(id){const el=document.getElementById("b-"+id);if(el)el.scrollIntoView({block:"center"})}
}catch{}})()})();
