/* Podešavanja → Admin meni: shown only to admins (/api/auth/me → admin {super, perms}).
   Admini: the super admin adds/removes admins and picks their menus (/admin/api/admins). Sala: opens /admin/sala.
   Poruke (super admin): suggestions from Beleške and contact messages (/admin/api/poruke), filter, delete.
   Korisnici (super admin): counts, every account (paged, search, filters), mute / ban / free one (/admin/api/korisnici).
   Moderator: opens /admin/moderator (a page of its own, src/admin/moderator.html). 20-chat.js calls admSet() with what /api/auth/me says. */
var ADM=null;
/* unread Poruke (super admin): a number on Admin meni and on Poruke, a dot on the Podešavanja tab; opening Poruke reads them */
function admUnread(n){n=ADM&&ADM.super?n||0:0;if(ADM)ADM.pn=n;["#admB","#porB"].forEach(s=>{const b=$(s);b.hidden=!n;b.textContent=n>99?"99+":n||""});meDot.adm=n;meDot()}
function admSet(a){ADM=a||null;admUnread(ADM&&ADM.pn);$("#izvEd").hidden=!(ADM&&ADM.super);$("#padmRow").hidden=!ADM;if(!ADM){admClose();return}
 $("#admAdmins").hidden=!ADM.super;$("#admPoruke").hidden=!ADM.super;$("#admNov").hidden=!ADM.super;$("#admKor").hidden=!ADM.super;$("#admSala").hidden=!ADM.perms.includes("sala");$("#admMod").hidden=!ADM.perms.includes("mod");
}
{
const dl=$("#admDlg"),err=$("#admErr"),list=$("#admList");
const e=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const PN={sala:"Sala",mod:"Moderator"};
let data=null;
const say=t=>{err.textContent=t||""};
const api=async(body)=>{try{const r=await fetch("/admin/api/admins",body?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});return await r.json()}catch(x){return{ok:false,err:"net"}}};
const ERR={net:"Nema veze. Pokušaj ponovo.",email:"Proveri e-adresu.",super:"Samo super admin menja admine.",login:"Prijavi se ponovo.",perm:"Nemaš pristup."};
function view(v){dl.querySelectorAll("[data-v]").forEach(x=>x.hidden=x.dataset.v!==v);say("");if(v==="admins")load();if(v==="poruke")pLoad();if(v==="novosti")nLoad();if(v==="korisnici")korLoad();apply(dl)}
window.admView=view;
function open(){if(!ADM)return;view("home");if(dl.showModal)dl.showModal();else dl.setAttribute("open","")}
window.admClose=()=>{if(dl.open)dl.close?dl.close():dl.removeAttribute("open")};
async function load(){list.innerHTML=`<li>${skRows(3,40)}</li>`;const j=await api();if(!j.ok){list.innerHTML="";say(ERR[j.err]||ERR.net);return}data=j;draw()}
function draw(){const sup=`<li><b class="em nt">${e(data.super)}</b><span></span><div class="admp"><button type="button" aria-pressed="true" disabled>Admini</button>${data.perms.map(p=>`<button type="button" aria-pressed="true" disabled>${PN[p]||p}</button>`).join("")}</div></li>`;
 list.innerHTML=sup+data.admins.map(a=>`<li data-em="${e(a.email)}"><b class="em nt">${e(a.email)}</b><button type="button" class="rm" aria-label="Ukloni">×</button><div class="admp">${data.perms.map(p=>`<button type="button" data-p="${p}" aria-pressed="${a.perms.includes(p)}">${PN[p]||p}</button>`).join("")}</div></li>`).join("");apply(list)}
async function save(body){say("");const j=await api(body);if(!j.ok){say(ERR[j.err]||ERR.net);if(data)draw();return false}data=j;draw();return true}
dl.addEventListener("click",ev=>{if(ev.target===dl){admClose();return}
 const go=ev.target.closest("[data-go]");if(go){view(go.dataset.go);return}
 if(ev.target.closest("#admX")){admClose();return}
 const li=ev.target.closest("#admList li[data-em]");if(!li)return;const em=li.dataset.em,a=data.admins.find(x=>x.email===em);
 const pb=ev.target.closest("[data-p]");if(pb){const on=pb.getAttribute("aria-pressed")!=="true";pb.setAttribute("aria-pressed",on);
  save({email:em,perms:data.perms.filter(p=>p===pb.dataset.p?on:a.perms.includes(p))});return}
 const rm=ev.target.closest(".rm");if(rm){if(!rm.classList.contains("sure")){rm.classList.add("sure");rm.textContent="Ukloni";setTimeout(()=>{if(rm.isConnected){rm.classList.remove("sure");rm.textContent="×"}},3000);return}
  save({email:em,remove:true})}});
$("#admNewP").addEventListener("click",ev=>{const b=ev.target.closest("[data-p]");if(b)b.setAttribute("aria-pressed",b.getAttribute("aria-pressed")!=="true")});
$("#admAdd").addEventListener("submit",async ev=>{ev.preventDefault();const em=$("#admEmail").value.trim().toLowerCase();if(!em)return;
 if(data&&(em===data.super||data.admins.some(x=>x.email===em))){say("Ta e-adresa je već admin.");return}
 const perms=[...$$("#admNewP [data-p]")].filter(b=>b.getAttribute("aria-pressed")==="true").map(b=>b.dataset.p);
 if(await save({email:em,perms})){$("#admEmail").value=""}});
$("#padm").onclick=open;
// Poruke
const KN={predlog:"Predlog",poruka:"Poruka",ispravka:"Ispravka podataka",greska:"Nešto ne radi",pomoc:"Želim da pomognem"};
let pm=null,pf="";
const pList=$("#porList");
const pApi=async(body)=>{try{const r=await fetch("/admin/api/poruke",body?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});return await r.json()}catch(x){return{ok:false,err:"net"}}};
const when=s=>{const d=new Date(s);return isNaN(d)?String(s||"").slice(0,16).replace("T"," "):d.toLocaleString("sr-Latn-RS",{day:"numeric",month:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit"})};
async function pLoad(){pList.innerHTML=`<li>${skRows(3,40)}</li>`;const j=await pApi();if(!j.ok){pList.innerHTML="";say(ERR[j.err]||ERR.net);return}pm=j.msgs;admUnread(0);pDraw()}
/* new messages while the page stays open: ask again when it comes back on screen, and every 2 min while it is visible */
const pPoll=()=>{if(!ADM||!ADM.super||document.hidden)return;fetch("/api/auth/me",{cache:"no-store"}).then(r=>r.json()).then(j=>{if(j.admin&&ADM&&ADM.super)admUnread(j.admin.pn)}).catch(()=>{})};
document.addEventListener("visibilitychange",pPoll);setInterval(pPoll,12e4);
function pDraw(){const l=pm.filter(m=>!pf||(pf==="predlog"?m.kind==="predlog":m.kind!=="predlog"));
 pList.innerHTML=l.length?l.map(m=>`<li data-id="${m.id}"><div class="ph"><span class="pk${m.kind==="predlog"?" pr":""}">${e(KN[m.kind]||m.kind)}</span><span class="m">${e(when(m.at))}</span></div><button type="button" class="rm" aria-label="Obriši">×</button><p class="pt nt">${e(m.msg)}</p>${m.mail?`<a class="pmail nt" href="mailto:${e(m.mail)}">${e(m.mail)}</a>`:""}</li>`).join(""):`<li class="m">Nema poruka.</li>`;apply(pList)}
$("#porF").addEventListener("click",ev=>{const b=ev.target.closest("[data-f]");if(!b)return;pf=b.dataset.f;$$("#porF [data-f]").forEach(x=>x.setAttribute("aria-pressed",x===b));if(pm)pDraw()});
pList.addEventListener("click",async ev=>{const rm=ev.target.closest(".rm");if(!rm)return;
 if(!rm.classList.contains("sure")){rm.classList.add("sure");rm.textContent="Obriši";setTimeout(()=>{if(rm.isConnected){rm.classList.remove("sure");rm.textContent="×"}},3000);return}
 const j=await pApi({id:+rm.closest("li").dataset.id,remove:true});if(!j.ok){say(ERR[j.err]||ERR.net);return}pm=j.msgs;pDraw()});
}

{ // Patch notes: add / delete what Podešavanja → Novosti shows (/admin/api/novosti)
const nl=$("#novList"),say=t=>{$("#admErr").textContent=t||""};let nm=[];
const nApi=async b=>{try{const r=await fetch("/admin/api/novosti",b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{cache:"no-store"});return await r.json()}catch(x){return{ok:false}}};
const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const draw=()=>{nl.innerHTML=nm.map(i=>`<li data-id="${i.id}"><div class="ph"><span class="m">${i.day.slice(8)+i.day.slice(5,7)+i.day.slice(2,4)}</span></div><p class="pt nt"><b>${esc(i.title)}</b>${i.body?": "+esc(i.body):""}</p><button type="button" class="rm" aria-label="Obriši">×</button></li>`).join("")};
const got=j=>{if(!j.ok){say("Nije sačuvano.");return false}nm=j.items;draw();return true};
window.nLoad=async()=>{$("#novDay").value=new Date().toLocaleDateString("sv",{timeZone:"Europe/Belgrade"});nl.innerHTML=`<li>${skRows(3,40)}</li>`;got(await nApi())};
$("#novAdd").addEventListener("submit",async ev=>{ev.preventDefault();say("");if(got(await nApi({day:$("#novDay").value,title:$("#novTitle").value,body:$("#novText").value}))){$("#novTitle").value="";$("#novText").value=""}});
nl.addEventListener("click",async ev=>{const rm=ev.target.closest(".rm");if(!rm)return;
 if(!rm.classList.contains("sure")){rm.classList.add("sure");rm.textContent="Obriši";setTimeout(()=>{if(rm.isConnected){rm.classList.remove("sure");rm.textContent="×"}},3000);return}
 got(await nApi({id:+rm.closest("li").dataset.id,remove:true}))});
}

{ // Izvori podataka: the dialog text comes from /api/izvori when set; the super admin edits it (/admin/api/izvori)
const box=$("#izvTxt"),form=$("#izvForm"),ta=$("#izvTa"),ed=$("#izvEd"),err=$("#izvErr");
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const show=t=>{box.innerHTML=t.split(/\n+/).map(l=>"<p>"+esc(l).replace(/https?:\/\/[^\s<]+/g,u=>`<a href="${u}" rel="noopener" target="_blank">${u}</a>`)+"</p>").join("")};
const flip=on=>{form.hidden=!on;box.hidden=on;ed.hidden=on||!(ADM&&ADM.super)};
fetch("/api/izvori").then(r=>r.json()).then(j=>{if(j.text)show(j.text)}).catch(()=>{});
ed.onclick=()=>{ta.value=[...box.querySelectorAll("p,li")].map(n=>{const c=n.cloneNode(true);c.querySelectorAll("a").forEach(a=>a.replaceWith(a.href));return c.textContent}).join("\n");err.textContent="";flip(true)};
$("#izvNo").onclick=()=>flip(false);
form.onsubmit=async e=>{e.preventDefault();err.textContent="";
 try{const r=await(await fetch("/admin/api/izvori",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({text:ta.value})})).json();
  if(!r.ok){err.textContent="Nije sačuvano.";return}
  if(r.text)show(r.text);else location.reload();flip(false)}catch(x){err.textContent="Nema veze. Pokušaj ponovo."}};
}

{ // Korisnici (super admin): counts, all accounts newest first (pages of 50 as you scroll), search (sfold, on the server too), filters; tap → one account
const ul=$("#korList"),one=$("#korOne"),more=$("#korMore"),qi=$("#korQ"),FOREVER=4e12;
const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const I_MU=pix(13,13,[[2,5,2,3],[4,4,1,5],[5,3,1,7],[6,2,1,9],[8,4,1,1],[9,5,1,1],[10,6,1,1],[11,7,1,1],[12,8,1,1],[12,4,1,1],[11,5,1,1],[9,7,1,1],[8,8,1,1]]);
const I_HM=pix(13,13,[[3,2,8,3],[1,4,2,1],[6,5,2,7]]),I_OK2=pix(13,13,[[2,7,1,1],[3,8,1,1],[4,9,1,1],[5,8,1,1],[6,7,1,1],[7,6,1,1],[8,5,1,1],[9,4,1,1],[10,3,1,1]]);
const I_UL=pix(13,13,[[4,1,4,1],[3,2,1,4],[8,2,1,2],[2,6,4,6],[7,6,4,6],[6,6,1,2],[6,10,1,2]]);
const I_CK=pix(13,13,[[4,1,5,1],[2,2,2,1],[9,2,2,1],[1,3,1,7],[11,3,1,7],[2,10,2,1],[9,10,2,1],[4,11,5,1],[6,3,1,4],[7,6,2,1]]);
const I_CAL=pix(13,13,[[1,2,11,1],[1,3,1,9],[11,3,1,9],[1,11,11,1],[1,4,11,1],[3,1,1,2],[9,1,1,2],[3,6,2,2],[6,6,2,2],[3,9,2,1]]);
const day=s=>{const d=new Date(s);return isNaN(d)?"":d.getDate()+"."+(d.getMonth()+1)+"."+d.getFullYear()+"."};
const hm=t=>{const d=new Date(t),h=d.getHours()+":"+String(d.getMinutes()).padStart(2,"0");return d.toDateString()===new Date().toDateString()?h:d.getDate()+"."+(d.getMonth()+1)+". "+h};
const len=(u,at)=>{const m=Math.round((u-at)/6e4);return m>=1440?"24h":m>=60?m/60+"h":m+"m"};
let K=null,f="",q="",page=0,busy=false,seq=0,stale=false,cur=null,mode="main",err="";
const api=async(qs,b)=>{try{const r=await fetch("/admin/api/korisnici"+(qs||""),b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{cache:"no-store"});return await r.json()}catch(x){return{ok:false,err:"net"}}};
const ERR={super:"Nemaš pristup.",admin:"Admin",gone:"Nema ga.",net:"Nema veze. Pokušaj ponovo."};
const icons=u=>(u.adm?modSvg():"")+(u.until>=FOREVER?`<span class="kb">${I_HM}</span>`:u.until>Date.now()?`<span class="km">${I_MU}<span class="px nt">${hm(u.until)}</span></span>`:"")+(u.nw?`<span class="soon">novo</span>`:"");
const row=u=>`<li><button type="button" class="kr" data-k="${u.id}"><img class="av" src="${avUrl(u.avatar)}" alt="" width="36" height="36" loading="lazy"><span class="kn"><b class="nt u${u.color}">${badgeSvg(badgeLvl(u.watch))}${esc(u.name)}</b><span class="m">${day(u.at)}</span></span><span class="ki">${icons(u)}</span></button></li>`;
function draw(){if(!K)return;ul.innerHTML=K.users.length?K.users.map(row).join(""):`<li class="bempty m">Nema korisnika.</li>`}
function stats(s){if(!s)return;const n=x=>(+x||0).toLocaleString("sr-RS");$("#korN").textContent=n(s.n);$("#korD").textContent="+"+n(s.d);$("#korW").textContent="+"+n(s.w);$("#korA").textContent=n(s.a);$("#korFm").textContent=s.m||"";$("#korFb").textContent=s.b||""}
async function get(p){const my=++seq;busy=true;const j=await api(`?f=${encodeURIComponent(f)}&q=${encodeURIComponent(q)}&p=${p}`);if(my!==seq)return;busy=false;
 if(!j.ok){if(!p){K=null;ul.innerHTML=`<li class="bempty m">${ERR[j.err]||ERR.net}</li>`}return}
 stats(j.stats);page=j.page;K=p&&K?{...j,users:[...K.users,...j.users]}:j;draw()}
window.korLoad=()=>{if(K&&!stale){draw();return}stale=false;ul.innerHTML=`<li>${skRows(5,36)}</li>`;get(0)};
new IntersectionObserver(es=>{if(es[0].isIntersecting&&K&&K.more&&!busy)get(page+1)}).observe(more);
let qt=0;qi.addEventListener("input",()=>{clearTimeout(qt);qt=setTimeout(()=>{const v=sfold(qi.value);if(v===q)return;q=v;get(0)},250)});
$("#korF").addEventListener("click",ev=>{const b=ev.target.closest("[data-f]");if(!b)return;f=b.dataset.f;$$("#korF [data-f]").forEach(x=>x.setAttribute("aria-pressed",x===b));ul.innerHTML=`<li>${skRows(5,36)}</li>`;get(0)});
ul.addEventListener("click",ev=>{const b=ev.target.closest("[data-k]");if(b)openOne(+b.dataset.k)});
async function openOne(id){const u=K&&K.users.find(x=>x.id===id);cur={user:u||{id,name:"",color:0,watch:0,until:0,adm:0},h:null};mode="main";err="";admView("korisnik");drawOne();
 const j=await api("?id="+id);if(!cur||cur.user.id!==id)return;if(!j.ok){err=ERR[j.err]||ERR.net;drawOne();return}cur=j;patch(j.user);drawOne()}
const patch=u=>{if(!K)return;const i=K.users.findIndex(x=>x.id===u.id);if(i>=0)K.users[i]=u};
function drawOne(){const u=cur.user,lk=u.until>Date.now(),fv=u.until>=FOREVER;
 const B=(a,ic,lab,t,cls,dis)=>`<button type="button" class="b light um${cls?" "+cls:""}" data-ka="${a}" aria-label="${lab}"${dis?' aria-pressed="true" disabled':""}>${ic}${t?`<span class="px nt">${t}</span>`:""}</button>`;
 let act="";
 if(!u.adm){const back=B("back","‹","Nazad");
  act=mode==="mute"?`<div class="umod">${back}${B("m15","","15 minuta","15m")}${B("m60","","1 sat","1h")}${B("m1440","","24 sata","24h")}</div>`
   :mode==="ban"?`<div class="umod">${back}${B("banyes",I_HM+I_OK2,"Banuj","","dng on")}</div>`
   :`<div class="umg">${lk?B("free",I_UL,"Skini zabranu",fv?"∞":hm(u.until)):B("mute",I_MU,"Utišaj")}${B("ban",I_HM,fv?"Banovan":"Banuj",fv?"✓":"","dng"+(fv?" on":""),fv)}</div>`}
 const h=cur.h?`<ul class="uhist">${cur.h.length?cur.h.map(x=>`<li><span class="px nt">${hm(x.at)}</span><span class="nt">${x.act==="mute"?len(x.until,x.at):x.act==="ban"?"ban":"✓"}</span><span class="m nt">${esc(x.mname)}</span></li>`).join(""):`<li class="m">–</li>`}</ul>`:"";
 one.innerHTML=`<div class="uph kone"><img class="av" src="${avUrl(u.avatar)}" alt="" width="64" height="64"><div class="upn"><b class="nt u${u.color}">${u.adm?modSvg():""}${esc(u.name)}</b><span class="kch"><span class="uw">${I_CK}<span class="px nt">${wFmt(u.watch)}</span>${badgeSvg(badgeLvl(u.watch))}</span>${u.at?`<span class="uw">${I_CAL}<span class="px nt">${day(u.at)}</span></span>`:""}</span></div></div>${act}${err?`<p class="m umerr nt">${esc(err)}</p>`:""}${h?`<div class="khh">${I_CK}</div>`+h:""}`;apply(one)}
one.addEventListener("click",async ev=>{const b=ev.target.closest("[data-ka]");if(!b||!cur)return;const a=b.dataset.ka,id=cur.user.id;
 if(["mute","ban","back"].includes(a)){mode=a==="back"?"main":a;err="";drawOne();return}
 const o=/^m\d+$/.test(a)?{a:"mute",min:+a.slice(1)}:a==="banyes"?{a:"ban"}:a==="free"?{a}:null;if(!o)return;
 one.querySelectorAll("[data-ka]").forEach(x=>x.disabled=true);
 const j=await api("",{id,...o});mode="main";err=j.ok?"":ERR[j.err]||ERR.net;stale=true;
 const g=await api("?id="+id);if(cur&&cur.user.id===id){if(g.ok){cur=g;patch(g.user)}drawOne()}});
}
