/* info: "Uskoro stiže" and a box for suggestions → /api/contact kind=predlog */
/* Novo: the latest update (src/novo.mjs, pasted by build.mjs), first in the pop-up; a dot on the button until it is opened
   (localStorage novo-seen = its id). The push about it links to #novo, which opens the pop-up. */
const NOVO=/*@novo*/null;
{const box=$("#infoNovo"),esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");
 if(NOVO)box.innerHTML=`<p class="ih">Novo</p><p class="inv">${esc(NOVO.title)}</p><ul>${NOVO.items.map(([t,x])=>`<li><b>${esc(t)}</b>: ${esc(x)}</li>`).join("")}</ul>`;
 $("#infoBtn").classList.toggle("nw",!!NOVO&&store.get("novo-seen")!==NOVO.id)}
{const b=$("#infoBtn"),p=$("#infoPop");const set=o=>{p.hidden=!o;if(o&&window.odgShut)odgShut();b.setAttribute("aria-expanded",o);if(o&&NOVO){store.set("novo-seen",NOVO.id);b.classList.remove("nw")}};
 if(location.hash==="#novo"){history.replaceState(null,"",location.pathname+location.search);setTimeout(()=>set(true),300)}
b.onclick=e=>{e.stopPropagation();set(p.hidden)};
document.addEventListener("click",e=>{if(!p.hidden&&!p.contains(e.target))set(false)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!p.hidden){set(false);b.focus()}});
const f=$("#predForm"),st=$("#predStat"),pa=$("#predAuth"),pr=$("#predRow");
/* signed out: before it goes, one line that we can't answer without an account, then Prijavi se / Pošalji bez naloga */
const step=on=>{pa.hidden=!on;pr.hidden=on};f.addEventListener("input",()=>{if(!pa.hidden)step(false)});
$("#predAnon").onclick=()=>{f.dataset.anon="1";step(false);f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event("submit",{cancelable:true}))};
$("#predIn").onclick=()=>{step(false);set(false);openAuth("in")};
f.onsubmit=async e=>{e.preventDefault();if(!meNow()&&!f.dataset.anon){step(true);$("#predAnon").focus();return}delete f.dataset.anon;const bt=f.querySelector("button[type=submit]");bt.disabled=true;st.textContent="";
 try{const r=await fetch("/api/contact",{method:"POST",body:new FormData(f)});const j=await r.json();st.textContent=j.ok?"Hvala":j.err==="limit"?"Previše poruka danas.":"Nije poslato.";if(j.ok)f.reset()}catch(err){st.textContent="Nije poslato."}
 bt.disabled=false};}

const rowHTML=(s,i,tag="div")=>s.pause?`<div class="row"><span class="t">${hm(s.t)}</span><span class="m">Pauza</span><span class="d">1 h</span></div>`
 :`<${tag} ${tag==="button"?'type="button" ':''}class="row${s.live?" live":""}" data-i="${i}"><span class="t">${hm(s.t)}</span><span>${s.m.name}</span><span class="d">${s.live?'<i class="sq"></i>':dur(s.d)}</span><span class="l">${groups[s.m.g][1]}, ${s.l.charAt(0).toLowerCase()+s.l.slice(1)}${s.warn?", opomena":""}</span></${tag}>`;

const elapsed=live.t+live.d-36000-3600,spoke=new Set(talks.map(s=>s.m.i)),warns=talks.filter(s=>s.warn).length;
const KP=[["Trajanje",dur(elapsed)],["Govori",talks.length],["Govornici",spoke.size+" / 250"],["Opomene",warns]];

$$('[role=tab]').forEach(b=>b.onclick=()=>{$$('[role=tab]').forEach(x=>{const on=x===b;x.setAttribute("aria-selected",on);$("#"+x.getAttribute("aria-controls")).hidden=!on});$("#compose").hidden=b.id!=="t-chat"});



/* Novosti list: items [{day:"YYYY-MM-DD", title, body}] grouped by day; today / yesterday (Belgrade) say so, older days a short date */
function novHTML(items){const bg=d=>d.toLocaleDateString("sv",{timeZone:"Europe/Belgrade"}),now=new Date(),t=bg(now),y=bg(new Date(+now-864e5)),MON=["jan","feb","mar","apr","maj","jun","jul","avg","sep","okt","nov","dec"],esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;"),g={};
 items.forEach(i=>(g[i.day]=g[i.day]||[]).push(i));
 return Object.keys(g).sort().reverse().map(d=>`<h4 class="nvd">${(w=>d===t||d===y||w==="prekjuče"?kada(d,{cap:1}):(+d.slice(8))+". "+MON[+d.slice(5,7)-1]+(w?`<span class="kd">${w}</span>`:""))(kada(d,{rel:1}))}</h4><ul class="nvl">${g[d].map(i=>`<li><b>${esc(i.title)}</b>${i.body?": "+esc(i.body):""}</li>`).join("")}</ul>`).join("")||'<p class="m">Nema novosti.</p>'}

/* Novosti badge: how many notes are newer than the last one this browser opened (localStorage nov-seen = highest id seen).
   First visit just remembers the newest, so nobody starts with a badge. Shown as a number on the Novosti row and a dot on the Podešavanja tab. */
/* the dot on the Podešavanja tab / gear: new Novosti, or (super admin) unread Poruke (meDot.adm, 21-admin.js) */
function meDot(){$$('[data-tab=me]').forEach(x=>x.classList.toggle("nw",!!(meDot.nov||meDot.adm)))}
function novMark(n){const b=$("#nvB");b.hidden=!n;b.textContent=n||"";meDot.nov=n;meDot()}
function novSeen(items){const m=Math.max(0,...items.map(i=>i.id));try{localStorage.setItem("nov-seen",m)}catch(x){}novMark(0)}
async function novCheck(){try{const it=(await(await fetch("/api/novosti")).json()).items,m=Math.max(0,...it.map(i=>i.id)),s=localStorage.getItem("nov-seen");
 if(s===null){localStorage.setItem("nov-seen",m);return}novMark(it.filter(i=>i.id>+s).length)}catch(x){}}
novCheck();document.addEventListener("visibilitychange",()=>{if(!document.hidden)novCheck()});
