/* Podešavanja → Admin meni: shown only to admins (/api/auth/me → admin {super, perms}). Each row is one menu the super admin can give
   (PERMS in src/admin.js, ADM_M here); what is hidden here is also refused by the server, on every call.
   Admini (super admin only): a full page of its own (#aaDlg, block below), who is an admin and which menus he has (/admin/api/admins).
   Poruke: a full page of its own (#porDlg, block below): suggestions and contact messages, reply, delete.
   Chat: the live chat on a full page, written as "Skupština App" (#acDlg, acOpen in 20-chat.js).
   Korisnici: counts, every account (paged, search, filters), mute / ban / free one (/admin/api/korisnici).
   Avatari: the avatar catalogue (src/avatars.mjs), state free / locked / off, upload (/admin/api/avatari).
   Sala: opens /admin/sala. Moderator: opens /admin/moderator (a page of its own, src/admin/moderator.html).
   20-chat.js calls admSet() with what /api/auth/me says. */
var ADM=null;
/* every menu that can be given: its row in Admin meni (the icon is taken from there) and its name */
const ADM_M={korisnici:["#admKor","Korisnici"],chat:["#admChat","Chat"],poruke:["#admPoruke","Poruke"],novosti:["#admNov","Patch notes"],avatari:["#admAv","Avatari"],sala:["#admSala","Sala"],mod:["#admMod","Moderator"]};
const admCan=p=>!!(ADM&&(ADM.perms||[]).includes(p));
/* unread Poruke: a number on Admin meni and on Poruke, a dot on the Podešavanja tab; opening Poruke reads them */
function admUnread(n){n=admCan("poruke")?n||0:0;if(ADM)ADM.pn=n;["#admB","#porB"].forEach(s=>{const b=$(s);b.hidden=!n;b.textContent=n>99?"99+":n||""});meDot.adm=n;meDot()}
function admSet(a){ADM=a||null;const sup=!!(ADM&&ADM.super);setTimeout(odgCheck);admUnread(ADM&&ADM.pn);$("#izvEd").hidden=!sup;$("#padmRow").hidden=!(sup||ADM&&(ADM.perms||[]).length);
 $("#admAdmins").hidden=!sup;for(const k in ADM_M)$(ADM_M[k][0]).hidden=!admCan(k);
 if(!sup)aaClose();if(!admCan("chat"))acClose();if(!ADM)admClose()}
{
const dl=$("#admDlg");
function view(v){const full={admins:aaOpen,poruke:porOpen,chat:acOpen}[v];if(full){admClose();full();return}
 dl.querySelectorAll("[data-v]").forEach(x=>x.hidden=x.dataset.v!==v);$("#admErr").textContent="";if(v==="novosti")nLoad();if(v==="korisnici")korLoad();if(v==="avatari")avaLoad();apply(dl)}
window.admView=view;
/* also the way back from the full pages (Admini, Poruke) */
window.admOpen=()=>{if(!ADM)return;view("home");if(dl.showModal)dl.showModal();else dl.setAttribute("open","")};
window.admClose=()=>{if(dl.open)dl.close?dl.close():dl.removeAttribute("open")};
dl.addEventListener("click",ev=>{if(ev.target===dl){admClose();return}
 const go=ev.target.closest("[data-go]");if(go){view(go.dataset.go);return}
 if(ev.target.closest("#admX"))admClose()});
$("#padm").onclick=admOpen;
}

{ // Admini (super admin): full page #aaDlg. One card per admin: who, and the icons of the menus he has; a tap opens the card: a switch
  // per menu (saved at once, one request after another so quick taps can't overwrite each other) and Ukloni (asks once more).
const dl=$("#aaDlg"),ul=$("#aaList"),fm=$("#aaForm"),fp=$("#aaFp"),em=$("#aaEm"),err=$("#aaErr");
const e=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const ERR={net:"Nema veze. Pokušaj ponovo.",email:"Proveri e-adresu.",super:"Samo super admin menja admine.",login:"Prijavi se ponovo.",gone:"Taj admin je već uklonjen.",noacc:"Taj korisnik nema nalog."};
const CHK=pix(13,13,[[2,6,2,2],[4,8,2,2],[6,6,2,2],[8,4,2,2],[10,2,2,2]]);
let D=null,open="",sure="",pend=0,chain=Promise.resolve();
const say=t=>{err.textContent=t||"";apply(err)};
const api=async b=>{try{const r=await fetch("/admin/api/admins",b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{cache:"no-store"});return await r.json()}catch(x){return{ok:false,err:"net"}}};
const ico=p=>$(ADM_M[p][0]+" .mi").outerHTML,keys=()=>(D?D.perms:Object.keys(ADM_M)).filter(p=>ADM_M[p]);
const tiles=on=>keys().map(p=>`<button type="button" class="aat" data-p="${p}" aria-pressed="${on.includes(p)}">${ico(p)}<span>${ADM_M[p][1]}</span><i class="aac">${CHK}</i></button>`).join("");
const has=on=>{const l=keys().filter(p=>on.includes(p));return l.length?l.map(p=>`<span role="img" aria-label="${ADM_M[p][1]}" title="${ADM_M[p][1]}">${ico(p)}</span>`).join(""):`<span class="m">Bez menija</span>`};
const face=(a,mail,tag)=>`<img class="av" src="${avUrl(a&&a.avatar)}" alt="" width="36" height="36"><span class="pcn"><span class="pcw"><b class="nt${a&&a.name&&a.color!=null?" u"+a.color:""}">${e(a&&a.name||mail)}</b>${tag?`<span class="soon">${tag}</span>`:""}</span>${a&&a.name?`<span class="m nt">${e(mail)}</span>`:""}</span>`;
function card(a){const o=open===a.email,st=!a.name?"Još nema nalog":a.google?"":"Nije prijavljen preko Googlea";
 return`<li class="pc" data-em="${e(a.email)}"><button type="button" class="aah" aria-expanded="${o}">${face(a,a.email)}<span class="aav" aria-hidden="true">›</span></button>${st?`<p class="aas">${st}</p>`:""}${o?`<div class="aag" role="group" aria-label="Meniji">${tiles(a.perms)}</div><div class="pca end">${sure===a.email?`<button type="button" class="b quiet" data-a="keep">Otkaži</button><button type="button" class="b light dng" data-a="yes">Ukloni admina</button>`:`<button type="button" class="b quiet dng" data-a="rm">Ukloni</button>`}</div>`:`<div class="aai">${has(a.perms)}</div>`}</li>`}
function draw(){if(!D)return;const n=D.admins.length+1;$("#aaN").textContent=n;
 ul.innerHTML=`<li class="pc"><div class="aah">${face(D.me,D.super,"super admin")}</div><div class="aai">${has(keys())}</div></li>`+D.admins.map(card).join("");apply(ul)}
const foc=(m,s)=>{const li=[...ul.children].find(x=>x.dataset.em===m),b=li&&li.querySelector(s);if(b)b.focus({preventScroll:true})};
const got=j=>{if(!j.ok){say(ERR[j.err]||ERR.net);return false}D=j;return true};
/* what is waiting to be saved goes first; only the last answer is drawn */
const send=b=>{pend++;const r=chain.then(()=>api(typeof b==="function"?b():b)).then(j=>{pend--;return j});chain=r;return r};
async function load(){say("");ul.innerHTML=`<li>${skRows(3,96)}</li>`;const j=await send();if(got(j))draw();else ul.innerHTML=""}
async function flip(a,p,b){const on=!a.perms.includes(p);a.perms=on?[...a.perms,p]:a.perms.filter(x=>x!==p);b.setAttribute("aria-pressed",on);say("");
 const j=await send(()=>({email:a.email,perms:a.perms,set:1}));
 if(j.ok){if(!pend)D=j;return}
 const g=await send();if(g.ok)D=g;draw();say(ERR[j.err]||ERR.net)}
ul.addEventListener("click",async ev=>{const li=ev.target.closest("li[data-em]");if(!li||!D)return;const m=li.dataset.em,a=D.admins.find(x=>x.email===m);if(!a)return;
 const t=ev.target.closest("[data-p]");if(t){flip(a,t.dataset.p,t);return}
 if(ev.target.closest(".aah")){open=open===m?"":m;sure="";draw();foc(m,".aah");return}
 const b=ev.target.closest("[data-a]");if(!b)return;say("");
 if(b.dataset.a==="rm"||b.dataset.a==="keep"){sure=b.dataset.a==="rm"?m:"";draw();foc(m,sure?"[data-a=keep]":"[data-a=rm]");return}
 b.disabled=true;const j=await send({email:m,remove:true});if(got(j))open=sure="";else sure="";draw()});
/* Dodaj admina: type a chat name (or e-mail), pick the account, then its menus; the server takes the e-mail from the account */
const res=$("#aaRes"),pk=$("#aaPk"),go=$("#aaGo");let P=null,F=[],qt=0,qn=0;
const pick=u=>{P=u;[em,$("#aaLb"),res].forEach(x=>x.hidden=!!u);[pk,fp,go].forEach(x=>x.hidden=!u);say("");
 if(u){pk.innerHTML=face(u,u.email)+`<button type="button" class="b quiet" id="aaCh">Promeni</button>`;fp.innerHTML=tiles([]);apply(fm);fp.firstElementChild.focus({preventScroll:true})}};
const find=async()=>{const q=em.value.trim(),my=++qn;if(!q){F=[];res.innerHTML="";return}
 let j;try{j=await(await fetch("/admin/api/admins?q="+encodeURIComponent(q),{cache:"no-store"})).json()}catch(x){j={ok:false,err:"net"}}
 if(my!==qn||P)return;if(!j.ok){F=[];res.innerHTML="";say(ERR[j.err]||ERR.net);return}say("");F=j.users;
 res.innerHTML=F.length?F.map((u,i)=>`<li><button type="button" class="aah" data-i="${i}"${u.adm?" disabled":""}>${face(u,u.email,u.adm?"admin":"")}</button></li>`).join(""):`<li class="m">Nema korisnika.</li>`;apply(res)};
em.addEventListener("input",()=>{clearTimeout(qt);qt=setTimeout(find,250)});
res.addEventListener("click",ev=>{const b=ev.target.closest("[data-i]");if(b&&!b.disabled)pick(F[+b.dataset.i])});
pk.addEventListener("click",ev=>{if(ev.target.closest("#aaCh")){pick(null);em.focus();em.select()}});
const form=on=>{fm.hidden=!on;$("#aaNew").hidden=on;clearTimeout(qt);qn++;F=[];em.value="";res.innerHTML="";pick(null);if(on)em.focus()};
$("#aaNew").onclick=()=>form(true);$("#aaNo").onclick=()=>{form(false);$("#aaNew").focus()};
fp.addEventListener("click",ev=>{const b=ev.target.closest("[data-p]");if(b)b.setAttribute("aria-pressed",b.getAttribute("aria-pressed")!=="true")});
fm.addEventListener("submit",async ev=>{ev.preventDefault();if(!P){clearTimeout(qt);find();return}
 const u=P,perms=[...fp.querySelectorAll("[aria-pressed=true]")].map(b=>b.dataset.p);if(!D||go.disabled)return;
 if(!perms.length){say("Izaberi bar jedan meni.");return}
 go.disabled=true;const j=await send({id:u.id,perms});go.disabled=false;if(got(j)){form(false);draw();foc(u.email.toLowerCase(),".aah")}});
window.aaOpen=()=>{if(!ADM||!ADM.super)return;open=sure="";form(false);if(dl.showModal)dl.showModal();else dl.setAttribute("open","");dl.scrollTop=0;load()};
window.aaClose=()=>{if(dl.open)dl.close?dl.close():dl.removeAttribute("open")};
$("#aaBack").onclick=()=>{aaClose();admOpen()};
}

{ // Patch notes: add / delete what Podešavanja → Novosti shows (/admin/api/novosti)
const nl=$("#novList"),say=t=>{$("#admErr").textContent=t||""};let nm=[];
const nApi=async b=>{try{const r=await fetch("/admin/api/novosti",b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{cache:"no-store"});return await r.json()}catch(x){return{ok:false}}};
const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const draw=()=>{nl.innerHTML=nm.map(i=>`<li data-id="${i.id}"><div class="pnh"><span class="m">${i.day.slice(8)+i.day.slice(5,7)+i.day.slice(2,4)}</span></div><p class="pt nt"><b>${esc(i.title)}</b>${i.body?": "+esc(i.body):""}</p><button type="button" class="rm" aria-label="Obriši">×</button></li>`).join("")};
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

{ // Korisnici: counts, all accounts newest first (pages of 50 as you scroll), search (sfold, on the server too), filters; tap → one account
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
const ERR={perm:"Nemaš pristup.",admin:"Admin",gone:"Nema ga.",net:"Nema veze. Pokušaj ponovo."};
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

{ // Poruke: full page #porDlg, opened from Admin meni. One card per message: sender (account or "Bez naloga"),
  // kind · time, text; Odgovori (only messages from an account: the reply shows behind the sender's envelope, src/odgovor.mjs),
  // Odgovori e-poštom (no account, e-mail left), Obriši (asks once more). /admin/api/poruke GET, POST {id, reply} | {id, remove}.
const dl=$("#porDlg"),ul=$("#porList"),err=$("#porErr");
const e=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const KN={predlog:"Predlog",poruka:"Poruka",ispravka:"Ispravka podataka",greska:"Nešto ne radi",pomoc:"Želim da pomognem"};
const ERR={net:"Nema veze. Pokušaj ponovo.",empty:"Napiši odgovor.",anon:"Poslato bez naloga.",gone:"Poruka je obrisana.",perm:"Nemaš pristup."};
const MON=["jan","feb","mar","apr","maj","jun","jul","avg","sep","okt","nov","dec"];
const bg=d=>d.toLocaleDateString("sv",{timeZone:"Europe/Belgrade"});
const when=s=>{const d=new Date(s);if(isNaN(d))return"";const t=d.toLocaleTimeString("sr-Latn-RS",{timeZone:"Europe/Belgrade",hour:"2-digit",minute:"2-digit"}),k=bg(d),n=new Date();
 return(kada(k,{rel:1,max:2})||(+k.slice(8))+". "+MON[+k.slice(5,7)-1]+(k.slice(0,4)!==bg(n).slice(0,4)?" "+k.slice(0,4)+".":""))+" "+t};
const ANON=pix(13,13,[[4,2,5,1],[3,3,1,3],[9,3,1,3],[4,6,5,1],[3,9,7,1],[2,10,1,2],[10,10,1,2]]);
let M=null,f="",edit=0,sure=0,draft="",nw=new Set(),busy=false;
const say=t=>{err.textContent=t||""};
const api=async b=>{try{const r=await fetch("/admin/api/poruke",b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{cache:"no-store"});return await r.json()}catch(x){return{ok:false,err:"net"}}};
const logo=()=>{const m=$(".word .mark");return`<svg class="pclogo" viewBox="0 0 23 21" aria-hidden="true" shape-rendering="crispEdges">${m?m.innerHTML:""}</svg>`};
function card(m){const fr=m.from,isNw=nw.has(m.id);
 const av=fr?`<img class="av" src="${avUrl(fr.avatar)}" alt="" width="36" height="36" loading="lazy">`:`<span class="av pcanon">${ANON}</span>`;
 const name=fr?`<b class="nt u${fr.color}">${e(fr.name)}</b>`:`<b class="m">Bez naloga</b>`;
 let h=`<div class="pch">${av}<div class="pcn"><span class="pcw">${name}${isNw?'<i class="sq" aria-label="Novo"></i>':""}</span><span class="m">${e(KN[m.kind]||m.kind)} · ${e(when(m.at))}</span></div></div><p class="pct nt">${e(m.msg)}</p>`;
 if(!fr&&m.mail)h+=`<a class="pmail nt" href="mailto:${e(m.mail)}">${e(m.mail)}</a>`;
 if(m.reply&&edit!==m.id)h+=`<div class="pcr"><div class="pcrh">${logo()}<b>Odgovor</b><span class="m">· ${e(when(m.replyAt))}${m.readAt?" · Pročitano":""}</span></div><p class="nt">${e(m.reply)}</p></div>`;
 if(edit===m.id)h+=`<form class="pcf" data-f="${m.id}"><label for="pcta${m.id}">Odgovor</label><textarea id="pcta${m.id}" class="pcta" rows="4" maxlength="2000" required>${e(draft)}</textarea><div class="pca end"><button type="button" class="b quiet" data-a="cancel">Otkaži</button><button type="submit" class="b dark">Pošalji</button></div></form>`;
 else{let a="";
  if(sure===m.id)a=`<button type="button" class="b quiet" data-a="keep">Otkaži</button><button type="button" class="b light dng" data-a="delyes">Obriši poruku</button>`;
  else{if(fr&&!m.reply)a+=`<button type="button" class="b light" data-a="reply">Odgovori</button>`;
   if(fr&&m.reply)a+=`<button type="button" class="b quiet" data-a="reply">Izmeni odgovor</button>`;
   if(!fr&&m.mail)a+=`<a class="b light" href="mailto:${e(m.mail)}?subject=${encodeURIComponent("skupština.app")}">Odgovori e-poštom</a>`;
   a+=`<button type="button" class="b quiet dng" data-a="del">Obriši</button>`}
  h+=`<div class="pca">${a}</div>`}
 return`<li class="pc" data-id="${m.id}">${h}</li>`}
function draw(){if(!M)return;const l=M.filter(m=>f==="open"?m.from&&!m.reply:!f||(f==="predlog"?m.kind==="predlog":m.kind!=="predlog"));
 const o=M.filter(m=>m.from&&!m.reply).length;$("#porFo").textContent=o?" "+o:"";
 const n=[...nw].filter(id=>M.some(m=>m.id===id)).length;$("#porN").textContent=n?n+(n===1?" nova":n<5?" nove":" novih"):"";
 ul.innerHTML=l.length?l.map(card).join(""):`<li class="pcempty m">Nema poruka.</li>`;apply(ul);
 if(edit){const t=ul.querySelector(".pcta");if(t&&document.activeElement!==t){t.focus({preventScroll:true});t.setSelectionRange(t.value.length,t.value.length)}}}
async function load(){ul.innerHTML=`<li>${skRows(3,120)}</li>`;say("");const j=await api();if(!j.ok){ul.innerHTML="";say(ERR[j.err]||ERR.net);return}
 M=j.msgs;nw=new Set(M.filter(m=>m.nw).map(m=>m.id));admUnread(0);draw()}
window.porOpen=()=>{if(!admCan("poruke"))return;edit=sure=0;f="";$$("#porF [data-f]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.f===""));if(dl.showModal)dl.showModal();else dl.setAttribute("open","");dl.scrollTop=0;load()};
const close=()=>{if(dl.open)dl.close?dl.close():dl.removeAttribute("open")};
$("#porBack").onclick=()=>{close();admOpen()};
/* new messages while the page stays open: ask again when it comes back on screen, and every 2 min while it is visible */
const poll=()=>{if(!admCan("poruke")||document.hidden)return;fetch("/api/auth/me",{cache:"no-store"}).then(r=>r.json()).then(j=>{if(j.admin&&admCan("poruke"))admUnread(j.admin.pn)}).catch(()=>{})};
document.addEventListener("visibilitychange",poll);setInterval(poll,12e4);
$("#porF").addEventListener("click",ev=>{const b=ev.target.closest("[data-f]");if(!b)return;f=b.dataset.f;$$("#porF [data-f]").forEach(x=>x.setAttribute("aria-pressed",x===b));draw()});
ul.addEventListener("input",ev=>{if(ev.target.classList.contains("pcta"))draft=ev.target.value});
ul.addEventListener("click",async ev=>{const b=ev.target.closest("[data-a]");if(!b||busy)return;const id=+b.closest("li").dataset.id,m=M.find(x=>x.id===id),a=b.dataset.a;say("");
 if(a==="reply"){edit=id;sure=0;draft=m.reply||"";draw();return}
 if(a==="cancel"){edit=0;draft="";draw();return}
 if(a==="del"){sure=id;edit=0;draw();return}
 if(a==="keep"){sure=0;draw();return}
 if(a==="delyes"){busy=true;b.disabled=true;const j=await api({id,remove:true});busy=false;if(!j.ok){say(ERR[j.err]||ERR.net);draw();return}sure=0;M=j.msgs;draw()}});
ul.addEventListener("submit",async ev=>{ev.preventDefault();const fm=ev.target.closest(".pcf");if(!fm||busy)return;const id=+fm.dataset.f,t=fm.querySelector(".pcta").value.trim();
 if(!t){say(ERR.empty);return}busy=true;fm.querySelectorAll("button").forEach(x=>x.disabled=true);
 const j=await api({id,reply:t});busy=false;if(!j.ok){say(ERR[j.err]||ERR.net);fm.querySelectorAll("button").forEach(x=>x.disabled=false);return}
 edit=0;draft="";M=j.msgs;draw()});
}

{ // Avatari: every picture with how many have it on / opened it; state Slobodan / Zaključan / Skriven; upload a new
  // one (any image: cut to the middle square and drawn at 64×64 here, sent as PNG); delete an upload (double tap, like the others)
const L=$("#avAdm"),say=t=>{$("#avAdmErr").textContent=t||""};let items=[],png=null;
const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const ST=[["free","Slobodan"],["locked","Zaključan"],["off","Skriven"]];
const RR=[["common","Common"],["rare","Rare"],["epic","Epic"]];/* rarity: how often a draw gives it (RAR_W in src/achievements.mjs) */
const rarSw=(cur,attr)=>`<div class="admp avrar"${attr||""}>${RR.map(([k,t])=>`<button type="button" class="r-${k}" data-r="${k}" aria-pressed="${cur===k}">${t}</button>`).join("")}</div>`;
const ERR={png:"Slika nije dobra.",label:"Upiši naziv.",perm:"Nemaš pristup.",net:"Nema veze. Pokušaj ponovo.",builtin:"Ugrađeni avatar se ne briše, sakrij ga."};
const I_P=`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="5" y="1" width="3" height="1"/><rect x="4" y="2" width="5" height="3"/><rect x="5" y="5" width="3" height="1"/><rect x="3" y="7" width="7" height="1"/><rect x="2" y="8" width="9" height="3"/><rect x="1" y="11" width="11" height="1"/></svg>`;
const I_K=`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="1" y="4" width="3" height="1"/><rect x="0" y="5" width="1" height="3"/><rect x="4" y="5" width="1" height="3"/><rect x="1" y="8" width="3" height="1"/><rect x="5" y="6" width="7" height="1"/><rect x="9" y="7" width="1" height="2"/><rect x="11" y="7" width="1" height="3"/></svg>`;
const api=async b=>{try{const r=await fetch("/admin/api/avatari",b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{cache:"no-store"});return await r.json()}catch(x){return{ok:false,err:"net"}}};
const draw=()=>{L.innerHTML=items.map(a=>`<li data-id="${esc(a.id)}"><div class="avr"><img class="av" src="/admin/api/avatar?id=${encodeURIComponent(a.id)}" alt="" width="44" height="44" loading="lazy"><span class="avn"><b class="nt">${esc(a.label)}</b><span class="m">${I_P}${a.on}${a.state==="locked"||a.opened?` ${I_K}${a.opened}`:""}</span></span></div>${a.up?`<button type="button" class="rm" aria-label="Obriši">×</button>`:"<span></span>"}<div class="admp">${ST.map(([k,t])=>`<button type="button" data-s="${k}" aria-pressed="${a.state===k}">${t}</button>`).join("")}</div>${a.state!=="free"?rarSw(a.rar||"common"):""}</li>`).join("");apply(L)};
const got=j=>{if(!j.ok){say(ERR[j.err]||ERR.net);if(items.length)draw();return false}items=j.items;draw();return true};
window.avaLoad=async()=>{say("");L.innerHTML=`<li>${skRows(4,44)}</li>`;got(await api())};
L.addEventListener("click",async ev=>{const li=ev.target.closest("li[data-id]");if(!li)return;const id=li.dataset.id;say("");
 const sb=ev.target.closest("[data-s]");if(sb){if(sb.getAttribute("aria-pressed")==="true")return;li.querySelectorAll("[data-s]").forEach(b=>b.setAttribute("aria-pressed",b===sb));got(await api({id,state:sb.dataset.s}));return}
 const rb=ev.target.closest("[data-r]");if(rb){if(rb.getAttribute("aria-pressed")==="true")return;li.querySelectorAll("[data-r]").forEach(b=>b.setAttribute("aria-pressed",b===rb));got(await api({id,rar:rb.dataset.r}));return}
 const rm=ev.target.closest(".rm");if(rm){if(!rm.classList.contains("sure")){rm.classList.add("sure");rm.textContent="Obriši";setTimeout(()=>{if(rm.isConnected){rm.classList.remove("sure");rm.textContent="×"}},3000);return}
  got(await api({id,remove:true}))}});
$("#avUpSt").addEventListener("click",ev=>{const b=ev.target.closest("[data-s]");if(b){$$("#avUpSt [data-s]").forEach(x=>x.setAttribute("aria-pressed",x===b));$("#avUpR").hidden=b.dataset.s==="free"}});
$("#avUpR").outerHTML=rarSw("common",' id="avUpR"');
$("#avUpR").addEventListener("click",ev=>{const b=ev.target.closest("[data-r]");if(b)$$("#avUpR [data-r]").forEach(x=>x.setAttribute("aria-pressed",x===b))});
const ready=()=>{$("#avUpGo").disabled=!png||!$("#avLabel").value.trim()};
$("#avLabel").addEventListener("input",ready);
$("#avFile").addEventListener("change",async ev=>{const f=ev.target.files&&ev.target.files[0];png=null;ready();if(!f)return;say("");
 try{const im=await createImageBitmap(f),s=Math.min(im.width,im.height),c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d");
  x.imageSmoothingEnabled=true;x.imageSmoothingQuality="high";x.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,64,64);
  const url=c.toDataURL("image/png");png=url.slice(url.indexOf(",")+1);$("#avPrev").src=url;$("#avPrev").hidden=false;$("#avPlus").hidden=true;
  if(!$("#avLabel").value.trim())$("#avLabel").value=f.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ").slice(0,40)}
 catch(e){say(ERR.png)}ready()});
$("#avUp").addEventListener("submit",async ev=>{ev.preventDefault();if(!png)return;say("");const b=$("#avUpGo");b.disabled=true;
 const st=$("#avUpSt [aria-pressed=true]").dataset.s;
 const rar=$("#avUpR [aria-pressed=true]").dataset.r;
 if(got(await api({up:1,label:$("#avLabel").value,state:st,rar,png}))){png=null;$("#avLabel").value="";$("#avFile").value="";$("#avPrev").hidden=true;$("#avPlus").hidden=false;L.lastElementChild?.scrollIntoView?.({block:"nearest",behavior:"smooth"})}
 ready()});
}
