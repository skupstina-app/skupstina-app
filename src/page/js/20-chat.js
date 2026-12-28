/*@mention*/
/* chat: everyone can read (from the moment they open the page, no history); writing needs an account.
   Accounts: Sign in with Google; a new account picks a chat name and a name colour. */
{
const box=$("#msgs"),pane=$("#p-chat"),cin=$("#cin"),toastEl=$("#toast"),compose=$("#compose"),dlg=$("#authDlg"),aErr=$("#aErr");
let ws=null,me=null,blocks=[],blocked=new Set(),backoff=1000,last="",ids=new Set(),ping=0,rxAt=0,lastId=0,rt=0,ticket=null,color=0,clientId=null,gsiReady=false;
const ERR={login:"Prijavi se da pišeš.",name_len:"Ime mora imati od 4 do 20 znakova.",name_space:"Ime ne može imati razmak.",name_chars:"Ime može imati slova, brojeve, tačku i crtice.",name_bad:"To ime nije dozvoljeno.",name_taken:"To ime je zauzeto. Izaberi drugo.",name_wait:"Ime možeš da menjaš jednom u 30 dana.",banned:"Privremeno ne možeš da pišeš.",long:"Poruka je duža od 300 znakova.",fast:"Polako, sačekaj par sekundi.",dup:"Ista poruka je već poslata.",bad:"Poruka ima uvredljive reči i nije poslata.",link:"Linkovi i e-adrese nisu dozvoljeni.",phone:"Brojevi telefona nisu dozvoljeni.",perm:"Nemaš pristup.",off:"Veza je prekinuta, povezujem ponovo…",wait:"Povezujem…",saved:"Sačuvano.",
 day:"Dostigao si dnevni limit poruka.",use_google:"Prijavi se preko Google-a.",email_taken:"Nalog sa tim emailom već postoji. Prijavi se.",slow:"Previše pokušaja. Probaj ponovo kasnije.",ticket:"Isteklo je vreme. Prijavi se ponovo.",google:"Google prijava nije uspela.",net:"Nema veze. Pokušaj ponovo."};
const say=(el,k)=>{el.textContent=k?(ERR[k]||k):"";apply(el)};
const ucol=n=>{let h=5381;for(const c of n.toLocaleLowerCase("sr"))h=(h*33+c.codePointAt(0))>>>0;return h%8};
const dmy=t=>{const d=new Date(t);return d.getDate()+". "+(d.getMonth()+1)+". "+d.getFullYear()+"."};
const hhmm=t=>{const d=new Date(t);return d.getHours()+":"+String(d.getMinutes()).padStart(2,"0")};
const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;");
const I_EDIT=`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="9" y="1" width="2" height="1"/><rect x="8" y="2" width="1" height="1"/><rect x="11" y="2" width="1" height="1"/><rect x="7" y="3" width="1" height="1"/><rect x="10" y="3" width="1" height="1"/><rect x="6" y="4" width="1" height="1"/><rect x="9" y="4" width="1" height="1"/><rect x="5" y="5" width="1" height="1"/><rect x="8" y="5" width="1" height="1"/><rect x="4" y="6" width="1" height="1"/><rect x="7" y="6" width="1" height="1"/><rect x="3" y="7" width="1" height="1"/><rect x="6" y="7" width="1" height="1"/><rect x="2" y="8" width="1" height="1"/><rect x="5" y="8" width="1" height="1"/><rect x="2" y="9" width="1" height="1"/><rect x="4" y="9" width="1" height="1"/><rect x="2" y="10" width="2" height="1"/></svg>`;
/* share: an arrow up out of a tray (Podeli on the account card) */
const I_SHARE=`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="6" y="1" width="1" height="7"/><rect x="5" y="2" width="3" height="1"/><rect x="4" y="3" width="1" height="1"/><rect x="8" y="3" width="1" height="1"/><rect x="2" y="6" width="3" height="1"/><rect x="8" y="6" width="3" height="1"/><rect x="2" y="7" width="1" height="4"/><rect x="10" y="7" width="1" height="4"/><rect x="2" y="11" width="9" height="1"/></svg>`;
/* avatars: the picker's list comes with /api/auth/me (AVC: {id, st: free | mine | locked, label}; the catalogue is the Worker's,
   src/avatars.mjs, so pictures added in Admin meni → Avatari show up without a deploy); "coming soon" tiles from build.mjs */
const AV_SOON=/*@soon*/[];let AVC=[];
const I_CLOCK=`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="4" y="1" width="5" height="1"/><rect x="3" y="2" width="1" height="1"/><rect x="9" y="2" width="1" height="1"/><rect x="2" y="3" width="1" height="1"/><rect x="6" y="3" width="1" height="1"/><rect x="10" y="3" width="1" height="1"/><rect x="1" y="4" width="1" height="1"/><rect x="6" y="4" width="1" height="1"/><rect x="11" y="4" width="1" height="1"/><rect x="1" y="5" width="1" height="1"/><rect x="6" y="5" width="1" height="1"/><rect x="11" y="5" width="1" height="1"/><rect x="1" y="6" width="1" height="1"/><rect x="6" y="6" width="4" height="1"/><rect x="11" y="6" width="1" height="1"/><rect x="1" y="7" width="1" height="1"/><rect x="11" y="7" width="1" height="1"/><rect x="1" y="8" width="1" height="1"/><rect x="11" y="8" width="1" height="1"/><rect x="2" y="9" width="1" height="1"/><rect x="10" y="9" width="1" height="1"/><rect x="3" y="10" width="1" height="1"/><rect x="9" y="10" width="1" height="1"/><rect x="4" y="11" width="5" height="1"/></svg>`,I_BLOCK=`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="4" y="1" width="5" height="1"/><rect x="3" y="2" width="1" height="1"/><rect x="9" y="2" width="1" height="1"/><rect x="2" y="3" width="1" height="1"/><rect x="9" y="3" width="2" height="1"/><rect x="1" y="4" width="1" height="1"/><rect x="8" y="4" width="2" height="1"/><rect x="11" y="4" width="1" height="1"/><rect x="1" y="5" width="1" height="1"/><rect x="7" y="5" width="2" height="1"/><rect x="11" y="5" width="1" height="1"/><rect x="1" y="6" width="1" height="1"/><rect x="6" y="6" width="2" height="1"/><rect x="11" y="6" width="1" height="1"/><rect x="1" y="7" width="1" height="1"/><rect x="5" y="7" width="2" height="1"/><rect x="11" y="7" width="1" height="1"/><rect x="1" y="8" width="1" height="1"/><rect x="4" y="8" width="2" height="1"/><rect x="11" y="8" width="1" height="1"/><rect x="2" y="9" width="3" height="1"/><rect x="10" y="9" width="1" height="1"/><rect x="3" y="10" width="1" height="1"/><rect x="9" y="10" width="1" height="1"/><rect x="4" y="11" width="5" height="1"/></svg>`;
/* name colours and which ones this account has opened: from src/colors.mjs (build.mjs pastes it here) */
/*@colors*/
/* the server only ever hands out an avatar someone may wear; no avatar = the empty tile */
const avSrc=a=>"/a/"+(a?encodeURIComponent(a):"uskoro-prazno")+".png";
const post=async(url,body)=>{try{const r=await fetch(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body||{})});return await r.json()}catch(e){return{ok:false,err:"net"}}};

/* notifications: a pill over the message box (icon, optional short text), gone by itself; a wrong send also shakes the box.
   Connecting: the placeholder breathes. Muted / banned: the box is off and shows a red icon tile and until when. */
let toastT=0,connOn=false,lockU=0,lockT=0;
function toast(t,kind,ic){clearTimeout(toastT);if(!t&&!ic){toastEl.hidden=true;return}
 toastEl.innerHTML=`<span class="tp${kind==="err"?" err":""}">${ic||""}${t?`<span class="nt">${esc(t)}</span>`:""}</span>`;toastEl.hidden=false;apply(toastEl);
 toastT=setTimeout(()=>{const p=toastEl.firstChild;if(p)p.classList.add("out");setTimeout(()=>{toastEl.hidden=true},200)},kind==="err"?3500:2200)}
const note=(k,kind,ic)=>toast(k?(ERR[k]||k):"",kind||"err",ic);
const shake=()=>{const f=$("#cbox");f.classList.remove("shake");void f.offsetWidth;f.classList.add("shake")};
function paintBox(){const on=lockU>Date.now(),f=lockU>=FOREVER;compose.classList.toggle("lock",on);compose.classList.toggle("conn",!on&&connOn);
 cin.disabled=on;$("#cbox .csend").disabled=on;$("#clk").innerHTML=on?(f?I_HAM:I_MUTE):"";
 cin.placeholder=on?(f?"Banovan":"Utišan do "+hhmm(lockU)):connOn?"Povezivanje…":"Napiši poruku"}
const conn=on=>{connOn=on;paintBox()};
function lock(until){const was=lockU>Date.now();lockU=+until||0;clearTimeout(lockT);paintBox();if(was&&!lockU)toast("","ok",I_UNLOCK+I_OK);if(lockU>Date.now()&&lockU<FOREVER)lockT=setTimeout(()=>{lockU=0;paintBox();toast("","ok",I_UNLOCK)},Math.min(lockU-Date.now()+500,2147e6))}

/* the account line under the message box, and the Profil section */
function ui(){
 $("#pacctBody").innerHTML=me
  ?`<div class="acard"><img class="av" src="${avSrc(me.avatar)}" alt="" width="64" height="64"><div class="aname"><span class="anrow"><span class="pfic"></span><b class="nt u${me.color}">${esc(me.name)}</b></span></div><span class="pfbtns"><button type="button" class="b dark pfbig" id="pshare" aria-label="Podeli">${I_SHARE}<span>Podeli</span></button><button type="button" class="b dark pfbig" id="pedit">${I_EDIT}<span>Izmeni</span><i class="tokdot" hidden></i></button></span></div>`
  :`<div class="acard"><img class="av" src="${avSrc()}" alt="" width="64" height="64"><div class="aname"><b>Gost</b><span class="m">Prijavi se da pišeš u razgovoru.</span></div></div><button type="button" class="b dark" id="plogin">Prijavi se</button>`;
 $("#poutRow").hidden=!me;$("#pblkRow").hidden=!me;$("#pblkN").textContent=blocks.length||"";
 $("#cjoin").hidden=!!me;$("#cbox").hidden=!me;$("#rgate").hidden=!me||!!me.rules;
 if(!me)preloadGsi();
 try{obavSync(me?me.id:null)}catch(e){}/* 77-obav.js may not have run yet at boot */
 newsUi();
 paintIcons();tokPaint();apply($("#pacctBody"));
 if(!me&&pdl.open)pClose();else if(pdl.open)profPaint();
 box.querySelectorAll(".msg").forEach(m=>{const mine=!!me&&+m.dataset.u===me.id;m.classList.toggle("me",mine);if(mine)m.querySelector(".flag")?.remove()});
}
document.addEventListener("click",e=>{const id=e.target.closest("button")?.id;
 if(id==="rgOk"){const b=$("#rgOk");b.disabled=true;post("/api/auth/rules").then(j=>{b.disabled=false;if(j.ok&&j.user){me=j.user;ui()}})}
 else if(id==="cjoin"||id==="plogin")openAuth();else if(id==="pedit")openProf();else if(id==="pshare")openShare();else if(id==="pfAv")openAvatars();else if(id==="pfSw")openColors();else if(id==="pfName")openProfile();else if(id==="pfFav")pfView("mp");else if(id==="pfFavX")pfFav(null);else if(id==="pblk")openBlocks();else if(id==="pdel")openDel();
 else if(id==="pout"){wSend();post("/api/auth/logout").then(()=>{me=null;pstat=null;achS=ACH0();AVC=[];setBlocks([]);admSet(null);ui();reconnect()})}});

const empty=()=>{if(!box.children.length){box.innerHTML=emptyArt("Još nema poruka.");apply(box)}};
/* a reload empties the box (the server sends no history), so the last messages are kept in this browser for 3 h and put back on load */
let hist=[],restoring=false,hsave=0,room="main";
/* each broadcast has its own room (14-streams.js); "main" is the plenary's, as it always was */
const hKey=()=>"chatHist"+(room==="main"?"":":"+room);
chatRoom=k=>{if(k===room)return;room=k;hist=[];mntClose();ids.clear();lastId=0;box.innerHTML="";hLoad();$("#viewers").style.visibility="hidden";reconnect()};
const hStore=()=>{clearTimeout(hsave);hsave=setTimeout(()=>{try{localStorage.setItem(hKey(),JSON.stringify(hist))}catch(e){}},500)};
const hLoad=()=>{try{const a=JSON.parse(localStorage.getItem(hKey())||"[]"),old=Date.now()-3*36e5;restoring=true;a.filter(m=>m&&m.at>old).forEach(add);restoring=false;empty()}catch(e){restoring=false}};
const add=m=>{if(ids.has(m.id))return;ids.add(m.id);if(m.id>lastId)lastId=m.id;if(m.u!=null&&blocked.has(m.u))return;hist.push(m);if(hist.length>200)hist.shift();hStore();box.querySelector(".empty")?.remove();
 const stick=pane.scrollHeight-pane.scrollTop-pane.clientHeight<90,mine=!!me&&m.u!=null&&m.u===me.id;
 const d=document.createElement("div");d.className="msg"+(mine?" me":"");d.dataset.id=m.id;if(m.u!=null)d.dataset.u=m.u;if(m.app)d.dataset.app=1;
 d.innerHTML='<span class="tm nt"></span> '+badgeSvg(m.b)+crownSvg(m.rk)+(m.cr||m.md?modSvg():"")+(m.app?appSvg():"")+'<b class="nt '+(m.app?"app":"u"+(m.c!=null?m.c:ucol(m.n)))+(m.u!=null?' un" role="button" tabindex="0" aria-haspopup="dialog':'')+'"></b><span class="nt">: </span><span class="x nt"></span>'+(mine||m.app?"":'<button class="flag" type="button" aria-pressed="false" aria-label="Prijavi">'+I_FLAG+'</button>');
 const t=d.querySelectorAll(".nt");t[0].textContent=hhmm(m.at);t[1].textContent=m.n;t[3].textContent=m.x;apply(d);box.append(d);
 if(me&&!mine&&!restoring&&mentions(m.x,me.name)){d.classList.add("ment");obavesti("spom","Skupština app","Neko te je spomenuo u razgovoru.")}
 while(box.children.length>200)box.firstElementChild.remove();
 if(stick)pane.scrollTop=pane.scrollHeight};
const viewers=n=>{const c=$("#viewers");$("#vn").textContent=Number(n).toLocaleString("sr-RS");c.style.visibility="visible"};
const send=o=>{if(ws&&ws.readyState===1){ws.send(JSON.stringify(o));return true}return false};
function connect(){
 clearTimeout(rt);
 if(ws&&(ws.readyState===0||ws.readyState===1))return;
 ws=new WebSocket((location.protocol==="https:"?"wss://":"ws://")+location.host+"/api/chat"+((q=>q?"?"+q:"")([room!=="main"?"room="+encodeURIComponent(room):"",lastId?"since="+lastId:""].filter(Boolean).join("&"))));
 ws.onopen=()=>{backoff=1000;rxAt=Date.now();conn(false);clearInterval(ping);ping=setInterval(()=>{try{ws.send("ping")}catch(e){}},25000)};
 ws.onmessage=e=>{rxAt=Date.now();if(e.data==="pong")return;let d;try{d=JSON.parse(e.data)}catch(x){return}
  if(d.t==="init"){const g=new Set(d.gone||[]);g.forEach(i=>{box.querySelector('[data-id="'+i+'"]')?.remove();ids.add(i)});hist=hist.filter(m=>!g.has(m.id));hStore();d.msgs.forEach(add);empty();viewers(d.v);pslLive(d.psl);pslSay(true);lock(d.ban)}
  else if(d.t==="lock")lock(d.until);
  else if(d.t==="ach")achGot(d.k);
  else if(d.t==="m")add(d.m);
  else if(d.t==="psl")pslLive(d);
  else if(d.t==="v")viewers(d.n);
  else if(d.t==="mod")modReply(d);
  else if(d.t==="del"){d.ids.forEach(i=>{box.querySelector('[data-id="'+i+'"]')?.remove();ids.delete(i)});hist=hist.filter(m=>ids.has(m.id));hStore()}
  else if(d.t==="err"){if(d.code==="login"){openAuth();return}if(d.code==="banned")lock(d.until);else note(d.code);shake();if(last&&!cin.value)cin.value=last}};
 ws.onclose=e=>{clearInterval(ping);if(ws!==e.target)return;conn(true);clearTimeout(rt);rt=setTimeout(connect,backoff);backoff=Math.min(backoff*2,30000)}}
/* a phone/PWA kills the socket silently when it is backgrounded or the network changes, and onclose may never fire: if nothing (not even a pong) came in for 70 s, or the page comes back / the network returns, open a fresh connection */
function wake(force){if(!ws||ws.readyState>1||force||Date.now()-rxAt>70000){backoff=1000;reconnect()}}
setInterval(()=>{if(!document.hidden&&ws&&ws.readyState===1&&Date.now()-rxAt>70000)wake()},10000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)wake()});
addEventListener("pageshow",e=>{if(e.persisted)wake(true)});
addEventListener("online",()=>wake(true));
/* after signing in or out the chat connection is reopened so the server knows who is writing (messages on screen stay) */
function reconnect(){const old=ws;ws=null;try{old&&old.close()}catch(e){}connect()}

/* tapping the send arrow must not take focus from the input: otherwise the keyboard closes first, the layout jumps and the tap is lost (second tap needed) */
const csend=$("#cbox .csend");["pointerdown","mousedown"].forEach(t=>csend.addEventListener(t,e=>{if(e.cancelable&&document.activeElement===cin)e.preventDefault()},{passive:false}));
$("#cbox").addEventListener("submit",e=>{e.preventDefault();if(!me){openAuth();return}const x=cin.value.trim();if(!x)return;last=x;if(send(acd.open?{t:"msg",x,as:"app"}:{t:"msg",x})){cin.value="";mntClose();if(e.submitter===csend)cin.focus({preventScroll:true})}else{conn(true);shake()}});
/* "@" suggestions over the message box: people who wrote here in the last hour (talkers() in src/mention.mjs, from the messages
   on this page), so nobody can find out who is only watching. ↑ ↓ choose, Enter / Tab / a tap writes the name, Esc closes. */
const cment=$("#cment");let mntL=[],mntI=0,mntA=null;
function mntSel(i){mntI=i;[...cment.children].forEach((o,k)=>o.setAttribute("aria-selected",k===i));cin.setAttribute("aria-activedescendant","cment"+i)}
function mntClose(){if(cment.hidden)return;cment.hidden=true;mntL=[];mntA=null;cin.setAttribute("aria-expanded","false");cin.removeAttribute("aria-activedescendant")}
/* as many rows as fit over the box (a phone held sideways with the keyboard open has room for two or three) */
const mntRoom=()=>Math.max(1,Math.min(5,Math.floor((compose.getBoundingClientRect().top-compose.parentElement.getBoundingClientRect().top-16)/44)));
function mntPaint(){const c=cin.selectionStart;mntA=me&&c===cin.selectionEnd?mentionAt(cin.value.slice(0,c)):null;
 mntL=mntA?talkers(hist,mntA.q,sfold,u=>u===me.id||blocked.has(u),Date.now(),mntRoom()):[];
 if(!mntL.length){mntClose();return}
 cment.innerHTML=mntL.map((m,i)=>`<div class="cmo" role="option" id="cment${i}" data-i="${i}">${badgeSvg(m.b)}${crownSvg(m.rk)}${m.cr||m.md?modSvg():""}<b class="nt u${+(m.c??ucol(m.n))}">${esc(m.n)}</b></div>`).join("");
 cment.hidden=false;cin.setAttribute("aria-expanded","true");mntSel(0)}
function mntPick(i){const m=mntL[i],c=cin.selectionStart;if(!m)return;const rest=cin.value.slice(c);
 cin.setRangeText("@"+m.n+(rest.startsWith(" ")?"":" "),mntA.i,c,"end");if(rest.startsWith(" "))cin.setSelectionRange(cin.selectionEnd+1,cin.selectionEnd+1);mntClose()}
cin.addEventListener("input",mntPaint);cin.addEventListener("click",mntPaint);cin.addEventListener("blur",mntClose);
cin.addEventListener("keyup",e=>{if(["ArrowLeft","ArrowRight","Home","End"].includes(e.key))mntPaint()});
cin.addEventListener("keydown",e=>{if(cment.hidden||e.isComposing)return;const n=mntL.length;
 if(e.key==="ArrowDown")mntSel((mntI+1)%n);else if(e.key==="ArrowUp")mntSel((mntI+n-1)%n);
 else if(e.key==="Enter"||(e.key==="Tab"&&!e.shiftKey))mntPick(mntI);else if(e.key==="Escape")mntClose();else return;
 e.preventDefault();e.stopPropagation()});
/* the tap must not take focus from the input (the keyboard would close), same as the send arrow */
["pointerdown","mousedown"].forEach(t=>cment.addEventListener(t,e=>e.preventDefault()));
cment.addEventListener("click",e=>{const o=e.target.closest(".cmo");if(o)mntPick(+o.dataset.i)});
cment.addEventListener("pointermove",e=>{const o=e.target.closest(".cmo");if(o&&+o.dataset.i!==mntI)mntSel(+o.dataset.i)});
pane.addEventListener("click",e=>{const f=e.target.closest(".flag");if(!f||f.disabled)return;const id=+f.closest(".msg").dataset.id;if(send({t:"report",id})){f.setAttribute("aria-pressed","true");f.disabled=true;f.setAttribute("aria-label","Prijavljeno")}});

/* Admin meni → Chat (super admin): the same chat (same list, box and moderation) moved into a full page (#acDlg) while it is open;
   what is written there goes out as "Skupština App" (as:"app", checked by the room). The text in the box never crosses over
   between the two, so nothing half-written is sent under the wrong name. */
const acd=$("#acDlg"),acAt=document.createComment("chat");
const acFit=()=>{const v=visualViewport;if(!v||!acd.open)return;acd.style.top=v.offsetTop+"px";acd.style.height=v.height+"px";pane.scrollTop=pane.scrollHeight};
const acBox=()=>{cin.value="";mntClose();last="";pane.scrollTop=pane.scrollHeight};
window.acOpen=()=>{if(!ADM||!ADM.super||!me||acd.open)return;pane.before(acAt);$("#acBody").append(pane,compose);acd.append(up);compose.classList.add("as");acd.showModal();acFit();acBox()};
window.acClose=()=>{if(acd.open)acd.close()};
acd.addEventListener("close",()=>{upClose();acAt.replaceWith(pane,compose);document.body.append(up);compose.classList.remove("as");acd.style.top=acd.style.height="";acBox()});
$("#acBack").onclick=()=>{acClose();admView("home");$("#admDlg").showModal()};
if(window.visualViewport)["resize","scroll"].forEach(t=>visualViewport.addEventListener(t,acFit));

/* sign-in dialog */
const step=s=>{dlg.querySelectorAll("[data-step]").forEach(e=>e.hidden=e.dataset.step!==s);say(aErr,"")};
const show=()=>{if(!dlg.open){if(dlg.showModal)dlg.showModal();else dlg.setAttribute("open","")}apply(dlg)};
const close=()=>{dlg.close?dlg.close():dlg.removeAttribute("open");ticket=null};
$("#authX").onclick=close;
dlg.addEventListener("click",e=>{if(e.target===dlg)close()});
/* what only /api/auth/me knows about the account (avatars, achievements, blocks, admin): after a sign-in or a new account, and when
   the avatar picker opens without a list (that request failed) */
const meLoad=()=>{const id=me&&me.id;return fetch("/api/auth/me",{cache:"no-store"}).then(r=>r.json()).then(j=>{if(!me||me.id!==id||!j.user||j.user.id!==id)return;
 achS=j.ach||ACH0();AVC=j.avs||[];setBlocks(j.blocks||[]);admSet(j.admin);paintIcons();tokPaint();if(adl.open&&!spinning)avRender()}).catch(()=>{})};
function signedIn(u){me=u;close();ui();reconnect();meLoad();profStats(true)}
function openAuth(){if(me)return;step("start");show();loadGsi()}
/* the Google button should be ready the moment someone taps "Napravi nalog": load Google's script once the chat is on screen */
let pre=false;function preloadGsi(){if(pre)return;pre=true;new IntersectionObserver((e,o)=>{if(e[0].isIntersecting){o.disconnect();loadGsi()}}).observe($("#compose"))}
/* Google: our own button opens Google's sign-in popup; the server checks the token with Google */
let gClient=null;
/* the popup can fail without a word (popups blocked, in-app browsers, home-screen app): error_callback says so;
   a script that doesn't load (no network, a blocker) can be tried again with the next tap */
let gWant=false;
function loadGsi(){if(gsiReady||!clientId)return;gsiReady=true;const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;
 s.onerror=()=>{gsiReady=false;s.remove();if(gWant){gWant=false;say(aErr,"net")}};
 s.onload=()=>{if(gWant){gWant=false;say(aErr,"")}gClient=google.accounts.oauth2.initTokenClient({client_id:clientId,scope:"openid email profile",
  error_callback:e=>{const t=e&&e.type;if(t==="popup_closed")return;if(t==="popup_failed_to_open"){gRedirect();return}say(aErr,"google")},
  callback:async r=>{
   if(!r||!r.access_token){say(aErr,"google");return}const j=await post("/api/auth/google",{access_token:r.access_token});
   if(!j.ok){say(aErr,j.err||"google");return}if(j.user){signedIn(j.user);return}ticket=j.ticket;openProfile(j.suggest||"")}})};
 document.head.appendChild(s)}
$("#aGoogle").onclick=()=>{say(aErr,"");if(gClient){gClient.requestAccessToken({prompt:"select_account"});return}if(!clientId){say(aErr,"google");return}gWant=true;loadGsi();say(aErr,"wait")};
/* no popup (blocked, in-app browser, home-screen app): the same sign-in as a full-page trip to Google and back.
   Google returns the token in the hash (#access_token=…&state=…); it is taken off the address at once */
function gRedirect(){const st=Math.random().toString(36).slice(2)+Date.now().toString(36);
 try{sessionStorage.setItem("gst",st)}catch(e){}
 location.href="https://accounts.google.com/o/oauth2/v2/auth?"+new URLSearchParams({client_id:clientId,redirect_uri:location.origin+"/",response_type:"token",scope:"openid email profile",prompt:"select_account",state:st})}
{const h=new URLSearchParams(location.hash.slice(1));
 if(h.has("access_token")||h.get("error")){let st=null;try{st=sessionStorage.getItem("gst");sessionStorage.removeItem("gst")}catch(e){}
  history.replaceState(null,"",location.pathname+location.search);
  const tok=h.get("access_token"),ok=tok&&st&&h.get("state")===st;
  if(h.get("error")!=="access_denied")(async()=>{await null;
   const j=ok?await post("/api/auth/google",{access_token:tok}):{ok:false,err:"google"};
   if(j.ok&&j.user){signedIn(j.user);return}
   if(j.ok){ticket=j.ticket;openProfile(j.suggest||"");return}
   step("start");show();say(aErr,j.err||"google")})()}}
function setColor(c){color=c;$("#aPrev").className="nt u"+c}
function openProfile(suggest){const edit=!!me&&!ticket;$("#aNewsL").hidden=edit;$("#aNews").checked=false;
 $("#aName").value=edit?me.name:(suggest||"");
 const lock=edit&&!!me.nameNext;$("#aName").disabled=lock;$("#aNameNote").hidden=edit&&!lock;$("#aNameNote").textContent=lock?`Ime možeš ponovo da promeniš ${dmy(me.nameNext)}`:"Prva 24 sata ime možeš slobodno da menjaš, posle toga jednom u 30 dana.";setColor(edit?me.color:COLOR_FREE[Math.floor(Math.random()*COLOR_FREE.length)]);$("#aPrev").textContent=$("#aName").value||"Ime";
 $("#authT2").textContent=edit?"Ime":"Tvoje ime u razgovoru";$("#aSave").textContent=edit?"Sačuvaj":"Napravi nalog";
 step("profile");show();$("#aName").focus()}
$("#aName").addEventListener("input",()=>{const i=$("#aName");if(/\s/.test(i.value))i.value=i.value.replace(/\s+/g,"");$("#aPrev").textContent=i.value||"Ime"});
/* a new name asks first: the next change is 30 days away */
async function saveProfile(){const name=$("#aName").value.trim(),fresh=!!ticket;
 const news=$("#aNews").checked,j=ticket?await post("/api/auth/register",{ticket,name,color,news}):await post("/api/auth/profile",{name});
 if(!j.ok){step(j.err==="email_taken"?"start":"profile");say(aErr,j.err);return}signedIn(j.user);if(fresh)turNew()}
$("#authProf").addEventListener("submit",e=>{e.preventDefault();const name=$("#aName").value.trim();
 if(me&&!ticket&&name!==me.name){$("#cNew").textContent=name;$("#cNew").className="nt u"+color;const free=me.nameFree>Date.now();$("#cNote").textContent=free?`Još ${Math.max(1,Math.ceil((me.nameFree-Date.now())/3600000))} h ime možeš slobodno da menjaš, posle toga jednom u 30 dana.`:`Sledeća promena biće moguća za 30 dana, tek ${dmy(Date.now()+30*86400000)}`;step("confirm");apply(dlg);$("#cOk").focus();return}
 saveProfile()});
$("#cBack").onclick=()=>{step("profile");$("#aName").focus()};
$("#cOk").onclick=saveProfile;

/* blocking: the list comes with /api/auth/me; a blocked account's messages are not shown (only for this viewer) */
function setBlocks(list){blocks=list;blocked=new Set(list.map(b=>b.id));blocked.forEach(id=>box.querySelectorAll('.msg[data-u="'+id+'"]').forEach(e=>e.remove()));$("#pblkN").textContent=blocks.length||""}
async function setBlock(id,on){const j=await post("/api/auth/block",{id,on});if(!j.ok)return false;setBlocks(j.blocks||[]);return true}

/* tap a name in the chat: a small card with the avatar, the name, how long they have watched (only a clock and the
   hours, no words) and Blokiraj / Odblokiraj; never the email */
const up=$("#upop"),ucache=new Map();let upFor=null,upEl=null;document.body.appendChild(up);/* out of the live screen, so the card also opens from Rang */
/* who is signed in, and an avatar's address, for code outside this block (Rang): a const in here is not seen outside */
function meNow(){return me}
function avUrl(a){return avSrc(a)}
/* moderators (admin menu Moderator): the card gets mute / ban / history, tapping a message gets a trash button; everything is
   decided by the server (one conditional UPDATE per action, so a double tap or two moderators change and log it once) */
const isMod=()=>!!(ADM&&ADM.perms&&ADM.perms.includes("mod")),minfo=new Map(),FOREVER=4e12;let umMode="main",umBusy=false,upC=null;
const px=(r)=>`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor">${r.map(([x,y,w,h])=>`<rect x="${x}" y="${y}" width="${w||1}" height="${h||1}"/>`).join("")}</svg>`;
const SPK=[[2,5,2,3],[4,4,1,5],[5,3,1,7],[6,2,1,9]];
const I_MUTE=px([...SPK,[8,4],[9,5],[10,6],[11,7],[12,8],[12,4],[11,5],[9,7],[8,8]]),I_OK=px([[2,7],[3,8],[4,9],[5,8],[6,7],[7,6],[8,5],[9,4],[10,3]]);
const I_UNLOCK=px([[4,1,5],[3,2,1,4],[9,2,1,2],[2,6,4,6],[7,6,4,6],[6,6,1,2],[6,10,1,2]]);
const I_LOCK=px([[4,1,5],[3,2,1,4],[9,2,1,4],[2,6,4,6],[7,6,4,6],[6,6,1,2],[6,10,1,2]]);
const I_HAM=px([[3,2,8,3],[1,4,2,1],[6,5,2,7]]);
const I_FLAG=px([[3,2,1,9],[4,2,6,1],[4,3,7,1],[4,4,6,1],[4,5,7,1],[4,6,6,1]]);
const I_TRASH=px([[2,3,9],[5,2,3],[3,4,1,7],[9,4,1,7],[3,10,7],[5,5,1,4],[7,5,1,4]]);
const hmx=t=>{const d=new Date(t),n=new Date(),h=hhmm(t);return d.toDateString()===n.toDateString()?h:d.getDate()+"."+(d.getMonth()+1)+". "+h};
const dur=(u,at)=>{const m=Math.round((u-at)/6e4);return m>=1440?"24h":m>=60?m/60+"h":m+"m"};
const umMod=c=>isMod()&&!(me&&c.id===me.id)&&!(minfo.get(c.id)||{}).adm;
let umErr="",umT=0;
function umHtml(c){if(!umMod(c))return"";const i=minfo.get(c.id);
 if(!i)return`<div class="umod"><span class="m umld">…</span></div>`;
 const B=(a,ic,lab,t,cls,on)=>`<button type="button" class="b light um${cls?" "+cls:""}" data-um="${a}" aria-label="${lab}"${on?' aria-pressed="true" disabled':""}>${ic}${t?`<span class="px nt">${t}</span>`:""}</button>`,back=B("back","‹","Nazad"),er=umErr?`<p class="m umerr nt">${esc(umErr)}</p>`:"";
 if(umMode==="mute")return`<div class="umod">${back}${B("m15","","15 minuta","15m")}${B("m60","","1 sat","1h")}${B("m1440","","24 sata","24h")}</div>${er}`;
 if(umMode==="ban")return`<div class="umod">${back}${B("banyes",I_HAM+I_OK,"Banuj","","dng on")}</div>${er}`;
 if(umMode==="hist")return`<div class="umod">${back}</div><ul class="uhist">${i.h.length?i.h.map(x=>`<li><span class="px nt">${hmx(x.at)}</span><span class="nt">${x.act==="mute"?dur(x.until,x.at):x.act==="ban"?"ban":"✓"}</span><span class="m nt">${esc(x.mname)}</span></li>`).join(""):`<li class="m">–</li>`}</ul>`;
 const lock=i.until>Date.now(),fv=i.until>=FOREVER,bl=blocked.has(c.id);
 return`<div class="umg">${lock?B("free",I_UNLOCK,"Skini zabranu",fv?"∞":hmx(i.until)):B("mute",I_MUTE,"Utišaj")}${B("ban",I_HAM,fv?"Banovan":"Banuj",fv?"✓":"","dng"+(fv?" on":""),fv)}${B("hist",I_CLOCK,"Istorija",i.n||"")}<button type="button" class="b light um ublk" id="ublk" aria-label="${bl?"Odblokiraj":"Blokiraj"}"${bl?' aria-pressed="true"':""}>${I_BLOCK}</button></div>${er}`}
const umAgain=()=>{if(upC&&!up.hidden){upRender(upC);upPlace()}};
function modReply(d){umBusy=false;clearTimeout(umT);
 if(d.a==="info"){if(d.ok)minfo.set(d.uid,d);if(upFor===d.uid)umAgain();return}
 if(!d.ok){umErr=d.err==="admin"?"Admin":d.err||"net";if(upFor===d.uid&&!up.hidden){umMode="main";umAgain()}else note("Nije uspelo.");return}
 if(d.a==="del")return;
 /* the card stays open and shows the new state (∞ + filled hammer / the time), then the server's own numbers replace it */
 umErr="";umMode="main";minfo.set(d.uid,{...(minfo.get(d.uid)||{adm:0,h:[],n:0}),ok:true,uid:d.uid,until:d.until});if(upFor===d.uid){umAgain();send({t:"mod",a:"info",uid:d.uid})}
 toast(d.a==="mute"?dur(d.until,Date.now()):"","ok",d.a==="free"?I_UNLOCK+I_OK:d.a==="ban"?I_HAM+I_OK:I_MUTE)}
const hrs=wFmt;
function upRender(c){upC=c;const mine=!!me&&c.id===me.id,bl=blocked.has(c.id),f=c.fav&&V1?mpOf(c.fav):null;
 up.innerHTML=`<div class="uph"><img class="av" src="${avSrc(c.avatar)}" alt="" width="64" height="64"><div class="upn"><span class="anrow">${crownSvg(c.rank)}<b class="nt u${c.color}">${esc(c.name)}</b></span></div></div>`
  +(c.watch!=null?`<div class="uwr"><span class="uw" aria-label="Gledanje prenosa: ${hrs(c.watch)}">${I_CLOCK}<span class="px nt">${hrs(c.watch)}</span>${badgeSvg(badgeLvl(c.watch))}</span>${c.rank?`<span class="uw" aria-label="Rang: ${c.rank}">${I_CUP}<span class="px nt">#${c.rank}</span></span>`:""}</div>`:`<div class="uwr"><span class="uw ld" aria-hidden="true">${I_CLOCK}<span class="px">…</span></span></div>`)
  +(f?`<div class="ufav" aria-label="Omiljeni poslanik">${I_HEART}${phOf(f,"mph")}<span class="nm">${nmV(f,esc(f.name))}</span></div>`:"")
  +umHtml(c)
  +(mine||umMod(c)?"":`<button type="button" class="b light ublk" id="ublk">${I_BLOCK}<span>${bl?"Odblokiraj":"Blokiraj"}</span></button>`);apply(up)}
function upPlace(){if(!upEl||!upEl.isConnected){upClose();return}const r=upEl.getBoundingClientRect(),w=up.offsetWidth,h=up.offsetHeight;
 let top=r.bottom+8;if(top+h>innerHeight-76)top=Math.max(8,r.top-h-8);up.style.top=top+"px";up.style.left=Math.round(Math.min(Math.max(8,r.left-14),innerWidth-w-8))+"px"}
function upOpen(el){const msg=el.closest("[data-u]"),id=msg?+msg.dataset.u:0;if(!id)return;if(upFor===id&&!up.hidden){upClose();return}
 upFor=id;upEl=el;umMode="main";umBusy=false;if(isMod()&&!(me&&id===me.id)){minfo.delete(id);send({t:"mod",a:"info",uid:id})}const color=+((el.className.match(/\bu(\d+)\b/)||[])[1]||0);
 upRender(ucache.get(id)||{id,name:el.textContent,color,avatar:null,watch:null,rank:null,fav:null});up.hidden=false;upPlace();
 if(!ucache.has(id))fetch("/api/auth/user?id="+id,{cache:"no-store"}).then(r=>r.ok?r.json():null).then(c=>{if(!c)return;ucache.set(id,c);setTimeout(()=>ucache.delete(id),60000);if(upFor===id&&!up.hidden){upRender(c);upPlace()}}).catch(()=>{})}
function upClose(){up.hidden=true;upFor=null;upEl=null}
box.addEventListener("click",e=>{const n=e.target.closest(".un");if(n)upOpen(n)});
box.addEventListener("keydown",e=>{const n=e.target.closest(".un");if(n&&(e.key==="Enter"||e.key===" ")){e.preventDefault();upOpen(n)}});
document.addEventListener("pointerdown",e=>{if(!up.hidden&&!up.contains(e.target)&&!e.target.closest(".un,.glr"))upClose()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!up.hidden)upClose()});
pane.addEventListener("scroll",()=>{if(!up.hidden)upClose()},{passive:true});addEventListener("resize",()=>{if(!up.hidden)upClose()});
up.addEventListener("click",async e=>{if(!e.target.closest("#ublk"))return;const id=upFor;if(!me){upClose();openAuth();return}
 const on=!blocked.has(id);if(await setBlock(id,on)){upClose();toast(on?"Blokiran":"Odblokiran","ok",I_BLOCK)}else note("net")});

up.addEventListener("click",e=>{const b=e.target.closest("[data-um]");if(!b||umBusy)return;const a=b.dataset.um,id=upFor;
 if(["mute","ban","hist","back"].includes(a)){umMode=a==="back"?"main":a;umErr="";umAgain();return}
 const o=/^m\d+$/.test(a)?{a:"mute",min:+a.slice(1)}:a==="banyes"?{a:"ban"}:a==="free"?{a}:null;if(!o)return;
 umBusy=true;up.querySelectorAll("[data-um]").forEach(x=>x.disabled=true);
 umErr="";if(!send({t:"mod",uid:id,...o})){umBusy=false;umErr="net";umMode="main";umAgain()}else umT=setTimeout(()=>{umBusy=false;umErr="net";umMode="main";umAgain()},6000)});
/* moderators: tap a message → trash button (tap the message again to put it away) */
const unsel=()=>{const o=box.querySelector(".msg.sel");if(o){o.classList.remove("sel");o.querySelector(".mdel")?.remove()}return o};
box.addEventListener("click",e=>{const d=e.target.closest(".mdel");
 if(d){d.disabled=true;send({t:"mod",a:"del",id:+d.closest(".msg").dataset.id});return}
 if(e.target.closest(".un,.flag"))return;const m=e.target.closest(".msg"),o=unsel();if(!m||m===o||!(isMod()||m.querySelector(".flag")))return;
 m.classList.add("sel");if(m.dataset.app?ADM&&ADM.super:isMod()){const b=document.createElement("button");b.type="button";b.className="mdel";b.setAttribute("aria-label","Obriši poruku");b.innerHTML=I_TRASH;m.prepend(b)}});
document.addEventListener("pointerdown",e=>{if(!e.target.closest("#msgs"))unsel()});

/* Podešavanja → Blokirani */
const bdl=$("#blkDlg");
function blkRender(){$("#blkList").innerHTML=blocks.length?blocks.map(b=>`<li><img class="av" src="${avSrc(b.avatar)}" alt="" width="64" height="64"><b class="nt u${b.color}">${esc(b.name)}</b><button type="button" class="b light" data-unb="${b.id}">Odblokiraj</button></li>`).join(""):`<li class="m bempty">Nemaš blokiranih korisnika.</li>`;apply(bdl)}
function openBlocks(){if(!me)return;blkRender();say($("#blkErr"),"");if(bdl.showModal)bdl.showModal();else bdl.setAttribute("open","")}
const bClose=()=>bdl.close?bdl.close():bdl.removeAttribute("open");
$("#blkX").onclick=bClose;bdl.addEventListener("click",e=>{if(e.target===bdl)bClose()});
$("#blkList").addEventListener("click",async e=>{const b=e.target.closest("[data-unb]");if(!b)return;b.disabled=true;if(await setBlock(+b.dataset.unb,false))blkRender();else{b.disabled=false;say($("#blkErr"),"net")}});

/* Podešavanja → Obriši nalog: one clear question, then it's gone */
/* news by email (me.news: true / false / null = never asked): a switch in Obaveštenja; an account that was never asked
   gets the question once, a few seconds after the page opens (any answer, also closing it, is stored) */
const ndl=$("#newsDlg");let newsAsked=false;
function newsSet(on){if(!me)return;me.news=on;newsUi();post("/api/auth/news",{on}).then(j=>{if(j.ok&&j.user&&me&&j.user.id===me.id){me.news=j.user.news;newsUi()}})}
function newsUi(){const b=$("#obMail");b.hidden=!me;b.setAttribute("aria-checked",!!(me&&me.news));
 if(me&&me.news===null&&!newsAsked){newsAsked=true;setTimeout(()=>{if(!me||me.news!==null||document.querySelector("dialog[open]"))return;if(ndl.showModal)ndl.showModal();else ndl.setAttribute("open","");apply(ndl)},4000)}}
const newsClose=on=>{if(ndl.open)ndl.close?ndl.close():ndl.removeAttribute("open");if(me&&me.news===null)newsSet(on)};
$("#newsYes").onclick=()=>newsClose(true);$("#newsNo").onclick=()=>newsClose(false);ndl.addEventListener("cancel",()=>newsClose(false));ndl.addEventListener("click",e=>{if(e.target===ndl)newsClose(false)});
$("#obMail").onclick=()=>newsSet(!(me&&me.news));
const ddl=$("#delDlg");
function openDel(){if(!me)return;say($("#delErr"),"");if(ddl.showModal)ddl.showModal();else ddl.setAttribute("open","");apply(ddl);$("#delNo").focus()}
const dClose=()=>ddl.close?ddl.close():ddl.removeAttribute("open");
$("#delNo").onclick=dClose;ddl.addEventListener("click",e=>{if(e.target===ddl)dClose()});
$("#delYes").onclick=async()=>{const j=await post("/api/auth/delete");if(!j.ok){say($("#delErr"),j.err==="banned"?"Nalog ne može da se obriše dok traje zabrana pisanja.":(j.err||"net"));return}
 me=null;pstat=null;setBlocks([]);admSet(null);dClose();ui();reconnect()};

/* watching time (it grows the badge in the chat): every 10 s counts while the Assembly is on air (apiLive from the reader,
   or YouTube says the video is a live stream) and the player really plays on screen, also when the viewer is behind live
   (a delay, a pause, back later where he left off). When there is no broadcast nothing counts, not even a replay, and a
   hidden tab never counts. Muted counts only while someone is there: the page autoplays muted,
   so a forgotten tab stops counting after 30 min without a tap, key or scroll; with sound on it always counts.
   Sent every 5 min and when the page is left; the server also caps it (time since the last report, 14 h a day). */
let wAcc=0,wAct=Date.now();
["pointerdown","keydown","wheel","touchstart"].forEach(t=>addEventListener(t,()=>{wAct=Date.now()},{passive:true,capture:true}));
setInterval(()=>{try{if(me&&(apiLive||plLive)&&pState===1&&!document.hidden&&(!userMuted||Date.now()-wAct<30*60000))wAcc+=10}catch(e){}},10000);
function wSend(beacon){if(!me||wAcc<10)return;const s=wAcc;wAcc=0;
 /* text/plain: a beacon with a JSON content type is refused by some browsers; the server reads the body as JSON anyway */
 if(beacon&&navigator.sendBeacon&&navigator.sendBeacon("/api/auth/watch",new Blob([JSON.stringify({s})],{type:"text/plain"}))){me={...me,watch:(me.watch||0)+s};return}/* no answer from a beacon: count it here */
 post("/api/auth/watch",{s}).then(j=>{if(j&&j.ok&&me&&Number.isFinite(j.watch))setWatch(j.watch)})}
/* the account's badge, Rang crown and moderator gavel, in front of the name (Podešavanja card and the Izmeni sheet), as in the chat */
const wNow=()=>(me&&me.watch||0)+wAcc;
const isModer=()=>!!(ADM&&(ADM.super||(ADM.perms||[]).includes("mod")));
const lvlIcon=()=>{const n=badgeLvl(wNow());return n?badgeSvg(n):badgeSvg(1,"dim")};
function paintIcons(){const h=me?lvlIcon()+crownSvg(pstat&&pstat.rank)+(isModer()?modSvg():""):"";$$(".pfic").forEach(e=>e.innerHTML=h)}
/* the badge tile in Izmeni: the badge I have, the time watched, how much is left, and the next badge as a shadow only (its shape,
   never its colours: it is a surprise). Before the first hour there is only the shadow; on the last level only the badge. */
function lvlTile(){const w=wNow(),n=badgeLvl(w),end=n>=BADGE_H.length,from=n?BADGE_H[n-1]*3600:0,left=end?0:BADGE_H[n]*3600-w,to=end?"":wFmt(Math.ceil(left/60)*60);
 const on=end?10:Math.min(9,Math.floor((w-from)/(BADGE_H[n]*3600-from)*10));
 return `<div class="pft lvt" role="group" aria-label="Gledanje prenosa: ${wFmt(w)}${end?"":", do sledećeg bedža još "+to}">${badgeSvg(n)}<div class="lvm"><span class="lvn"><b class="nt">${wFmt(w)}</b>${end?"":`<span class="m">još <span class="nt">${to}</span></span>`}</span>${end?"":`<span class="lvb" aria-hidden="true">${"<i></i>".repeat(10).replace(/<i>/g,(x,o)=>o/7<on?'<i class="on">':x)}</span>`}</div>${end?"":badgeSvg(n+1,"shd")}</div>`}
function setWatch(w){me={...me,watch:w};if(cdl.open)colPaint();paintIcons();if(pdl.open)profPaint()}
setInterval(()=>{if(wAcc>=60)wSend()},60000);
addEventListener("pagehide",()=>wSend(true));document.addEventListener("visibilitychange",()=>{if(document.hidden)wSend(true)});
/* "Arhivista" (src/achievements.mjs): every 10 s counts while an Arhiva recording really plays on screen (its player in
   65-arhiva.js, the same scope), with the same 30 min "someone is there" rule as above; sent every minute and when the page
   is left, until the server says the hour is reached (it then answers with the achievement and the pop-up shows). */
let aAcc=0,aStop=false;const aDone=()=>!me||aStop||achS.ach.includes("arhivicar");
setInterval(()=>{try{if(!aDone()&&!document.hidden&&AR.dataset.v==="play"&&arP&&arReady&&arP.getPlayerState()===1&&Date.now()-wAct<30*60000)aAcc+=10}catch(e){}},10000);
function aSend(beacon){if(aDone()||aAcc<10)return;const s=aAcc;aAcc=0;
 if(beacon&&navigator.sendBeacon&&navigator.sendBeacon("/api/auth/arhiva",new Blob([JSON.stringify({s})],{type:"text/plain"})))return;
 post("/api/auth/arhiva",{s}).then(j=>{if(j&&j.ach)achGot(j.ach);else if(j&&j.done)aStop=true})}
setInterval(()=>{if(aAcc>=60)aSend()},60000);
addEventListener("pagehide",()=>aSend(true));document.addEventListener("visibilitychange",()=>{if(document.hidden)aSend(true)});

/* name colour picker (tap the name in Podešavanja): light blue, light green and light orange are open for everyone, every
   2 h of watching the live stream opens one more, in an order of its own for each account (src/colors.mjs); a locked one
   is a "?" until then. The pastel set comes first, then the darker one. The colour the account has now is always open. */
const cdl=$("#colDlg"),colErr=$("#colErr"),colGrid=$("#colGrid");
const colOpen=()=>me?new Set([...colorsOpen(me.id,me.watch||0),me.color]):new Set(COLOR_FREE);
function colPaint(){if(!me)return;const open=colOpen();
 colGrid.innerHTML=COLOR_SHOW.map((c,i)=>open.has(c)
  ?`<button type="button" class="cl u${c}" role="radio" data-c="${c}" aria-checked="${c===me.color}" aria-label="Boja ${i+1}"></button>`
  :`<button type="button" class="cl lk" aria-disabled="true" aria-label="Zaključana boja">${I_LOCK}</button>`).join("");
 const left=COLOR_SHOW.length-open.size;$("#colNext").hidden=left<=0;
 $("#colNext").textContent="Gledaj skupštinu da otključaš još boja";
 apply(cdl)}
function openColors(){if(!me)return;wSend();say(colErr,"");colPaint();if(cdl.showModal)cdl.showModal();else cdl.setAttribute("open","");apply(cdl)}
const colClose=()=>cdl.close?cdl.close():cdl.removeAttribute("open");
$("#colX").onclick=colClose;
cdl.addEventListener("click",e=>{if(e.target===cdl)colClose()});
colGrid.addEventListener("click",async e=>{const b=e.target.closest(".cl");if(!b||!me)return;
 if(b.classList.contains("lk"))return;
 const c=+b.dataset.c,prev=me.color;if(c===prev)return;
 me={...me,color:c};colPaint();say(colErr,"");
 const j=await post("/api/auth/color",{color:c});
 if(j.ok&&j.user){me=j.user;ui();colPaint()}else{me={...me,color:prev};colPaint();say(colErr,j.err==="login"?"login":j.err==="color_locked"?"Ta boja još nije otključana.":"Nije sačuvano. Pokušaj ponovo.")}});

/* avatar picker: tap a picture and it is saved; the ones still coming are shown, but can't be picked */
const adl=$("#avDlg"),avErr=$("#avErr"),avGrid=$("#avGrid");
function avPaint(){const cur=me&&me.avatar;
 avGrid.querySelectorAll("[data-av]").forEach(b=>b.setAttribute("aria-checked",b.dataset.av===cur))}
function avRender(){
 avGrid.innerHTML=AVC.filter(c=>c.st!=="locked").map(c=>avTile(c.id)).join("")
  +AVC.filter(c=>c.st==="locked").map(c=>`<button type="button" class="avt lk r-${esc(c.rar||"common")}" data-lk="${esc(c.id)}" aria-disabled="true" aria-label="Zaključan avatar">${I_LOCK2}</button>`).join("")
  +AV_SOON.map(n=>`<button type="button" class="avt soon" aria-disabled="true" aria-label="Uskoro"><img src="/a/uskoro-${n}.png" alt="" width="64" height="64" loading="lazy"><span class="px">uskoro</span></button>`).join("");
 say(avErr,"");tokKeep=false;avPaint();tokPaint();sndPre();$("#avRelock").hidden=!(typeof ADM!=="undefined"&&ADM&&ADM.super);
 apply(adl)}
function openAvatars(){if(!me)return;if(!AVC.length)meLoad();avRender();
 if(adl.showModal)adl.showModal();else adl.setAttribute("open","");apply(adl)}
const avClose=()=>{sndStop();adl.close?adl.close():adl.removeAttribute("open")};
$("#avX").onclick=$("#avOk").onclick=avClose;
adl.addEventListener("click",e=>{if(e.target===adl)avClose()});adl.addEventListener("close",()=>sndStop());
avGrid.addEventListener("click",async e=>{const b=e.target.closest(".avt");if(!b||!me||spinning)return;
 if(b.classList.contains("soon")){say(avErr,"Ovaj avatar stiže uskoro.");return}
 if(b.classList.contains("lk")){if(achS.tok>0)avSpin();else say(avErr,"Zaključan avatar.");return}
 const a=b.dataset.av,prev=me.avatar;if(a===prev)return;
 me={...me,avatar:a};avPaint();say(avErr,"");b.classList.remove("avpop");void b.offsetWidth;b.classList.add("avpop");
 const j=await post("/api/auth/avatar",{avatar:a});
 if(j.ok&&j.user){me=j.user;ui()}else{me={...me,avatar:prev};avPaint();say(avErr,j.err==="login"?"login":"Nije sačuvano. Pokušaj ponovo.")}});

const avTile=a=>`<button type="button" class="avt" role="radio" data-av="${esc(a)}" aria-checked="false" aria-label="${esc((AVC.find(c=>c.id===a)||{}).label||"Avatar")}"><img src="${avSrc(a)}" alt="" width="64" height="64" loading="lazy"></button>`;

/* achievements (dostignuća, src/achievements.mjs): the server says when one is earned ({t:"ach",k} on the chat socket, only to
   the tab that did it); a card slides in from the right with the cup, its title and "+1 avatar". Each achievement is one
   "otključavanje": the key button in the avatar picker (with how many) and a teal dot on Izmeni / on the big avatar. A tap on
   the button (or on a locked tile) makes the locked tiles shine; a highlight runs over them while the server picks one at random,
   slows down and stops on it; the padlock opens and the picture comes out. The pick is the server's, the draw is only the show. */
const ACH0=()=>({ach:[],unl:[],tok:0});let achS=ACH0(),spinning=false,tokKeep=false;/* tokKeep: the button stays (dimmed) after the draw until the picker opens again, so nothing jumps */
document.body.append($("#achT"));/* out of the tab page, so it shows over any tab */
const ACHN={prva_poruka:"Prva poruka",regularan_posetilac:"Regularan posetilac",arhivicar:"Arhivista",big_fan:"Big Fan",glasnik:"Glasnik"};
const I_ACH=px([[2,1,9],[0,2,2],[11,2,2],[0,3,1,2],[12,3,1,2],[1,5,1],[11,5,1],[3,2,7,4],[4,6,5],[5,7,3],[6,8,1,2],[4,10,5],[3,11,7]]);
const I_KEY=px([[1,4,3],[0,5,1,3],[4,5,1,3],[1,8,3],[5,6,7],[9,7,1,2],[11,7,1,3]]);
const I_LOCK2=`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><g class="sh"><rect x="4" y="1" width="5" height="1"/><rect x="3" y="2" width="1" height="4"/><rect x="9" y="2" width="1" height="4"/></g><rect x="2" y="6" width="4" height="6"/><rect x="7" y="6" width="4" height="6"/><rect x="6" y="6" width="1" height="2"/><rect x="6" y="10" width="1" height="2"/></svg>`;
const lkLeft=()=>AVC.filter(c=>c.st==="locked").length;
function tokPaint(){const n=me?achS.tok:0,can=n>0&&lkLeft()>0;
 $$(".tokdot").forEach(d=>d.hidden=!can);
 const b=$("#avTok");if(b){b.hidden=!lkLeft()&&!tokKeep;b.disabled=spinning||!can;$("#avTokN").textContent=n;b.setAttribute("aria-label","Otključaj avatar ("+n+")")}}
let achQ=[],achOn=false,achTm=0;
function achGot(k){if(!me||achS.ach.includes(k))return;achS={...achS,ach:achS.ach.concat(k),tok:achS.tok+1};tokPaint();achQ.push(k);if(!achOn)achNext()}
function achNext(){const k=achQ.shift(),el=$("#achT");if(!k){achOn=false;return}achOn=true;
 el.innerHTML=`<button type="button" class="achc"><span class="achi">${I_ACH}</span><span class="achx"><span class="px achk">Dostignuće</span><b>${esc(ACHN[k]||k)}</b>${lkLeft()?`<span class="achr">${I_KEY}<span>+1 avatar</span></span>`:""}</span><i class="achbar"></i></button>`;
 el.hidden=false;el.classList.remove("out");void el.offsetWidth;el.classList.add("in");apply(el);
 el.querySelector(".achc").onclick=()=>{achOut();if(me&&lkLeft()){openProf();openAvatars()}};
 clearTimeout(achTm);achTm=setTimeout(achOut,5600)}
function achOut(){const el=$("#achT");clearTimeout(achTm);if(el.hidden)return;el.classList.remove("in");el.classList.add("out");setTimeout(()=>{el.hidden=true;el.classList.remove("out");achNext()},200)}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const imgReady=src=>new Promise(r=>{const i=new Image();i.onload=i.onerror=()=>r();i.src=src;setTimeout(r,2500)});
/* sounds of the draw (assets/sounds, /s/<name>.mp3): glow = 5 s of soft blips, one per hop (HOP_MS are its beats), pop = the
   padlock opening at REVEAL_MS. Web Audio, so the hops follow the sound's own clock; the context is woken by the tap (iPhone
   plays nothing before a tap). No sound (old browser, file not there in time) = the same draw, silent. */
const HOP_MS=[65,127,189,251,314,380,448,521,598,683,776,879,994,1123,1267,1430,1612,1818,2048,2305,2593,2914,3271,3666,4103,4585],REVEAL_MS=5000;
let AC=null;const SND={},sndOn=new Set();
function sndCtx(){try{if(!AC){const A=window.AudioContext||window.webkitAudioContext;if(A)AC=new A()}if(AC&&AC.state==="suspended")AC.resume().catch(()=>{})}catch(e){}return AC}
const sndLoad=n=>SND[n]||(SND[n]=!sndCtx()?Promise.resolve(null):fetch("/s/"+n+".mp3").then(r=>r.ok?r.arrayBuffer():null).then(b=>b&&new Promise(ok=>{try{const q=AC.decodeAudioData(b,ok,()=>ok(null));if(q&&q.catch)q.catch(()=>ok(null))}catch(e){ok(null)}})).catch(()=>null).then(x=>{if(!x)delete SND[n];return x}));
function sndPlay(buf,at){if(!AC||!buf)return;try{const s=AC.createBufferSource(),g=AC.createGain();g.gain.value=.9;s.buffer=buf;s.connect(g);g.connect(AC.destination);s.onended=()=>sndOn.delete(s);sndOn.add(s);s.start(at)}catch(e){}}
const sndStop=()=>{sndOn.forEach(s=>{try{s.stop()}catch(e){}});sndOn.clear()};
const sndPre=()=>{if(me&&achS.tok>0&&lkLeft()){sndLoad("glow");sndLoad("pop")}};
const upTo=t=>new Promise(r=>{const d=t-performance.now();d>4?setTimeout(r,d):r()});
async function avSpin(){if(spinning||!me||achS.tok<1)return;
 const tiles=[...avGrid.querySelectorAll(".avt.lk")];if(!tiles.length)return;
 sndCtx();/* inside the tap */
 spinning=true;tokKeep=true;tokPaint();say(avErr,"");adl.classList.add("spin");tiles.forEach(t=>t.classList.add("shine"));
 const [j,glow,pop]=await Promise.all([post("/api/auth/unlock"),Promise.race([sndLoad("glow"),wait(1500).then(()=>null)]),Promise.race([sndLoad("pop"),wait(1500).then(()=>null)])]);
 if(j.ach)achS=j.ach;if(j.ok)AVC=AVC.map(c=>c.id===j.av?{id:c.id,st:"mine",label:j.label}:c);
 const ti=j.ok?tiles.findIndex(t=>t.dataset.lk===j.av):-1;
 if(ti<0){tiles.forEach(t=>t.classList.remove("shine"));adl.classList.remove("spin");spinning=false;tokPaint();
  say(avErr,j.err==="login"?"login":j.err==="net"?"net":"Nije uspelo. Pokušaj ponovo.");return}
 const ready=imgReady(avSrc(j.av));
 /* the clock: the sound starts 60 ms from now; the picture follows it, late by the speaker's own delay */
 const live=!!(AC&&glow&&AC.state==="running"),lat=live?((AC.outputLatency||AC.baseLatency||0)*1000):0,at=live?AC.currentTime+.06:0,t0=performance.now()+60+lat;
 if(live){sndPlay(glow,at);if(pop)sndPlay(pop,at+REVEAL_MS/1000)}
 /* the light runs over the tiles in order, one tile per beat, and the last beat is the picked one */
 const L=tiles.length;let hot=null;
 for(let k=0;k<HOP_MS.length;k++){await upTo(t0+HOP_MS[k]);if(hot)hot.classList.remove("hot","beat");hot=tiles[(((ti-(HOP_MS.length-1-k))%L)+L)%L];void hot.offsetWidth;hot.classList.add("hot","beat")}
 await upTo(t0+REVEAL_MS-120);tiles.forEach(t=>{if(t!==hot)t.classList.remove("shine")});
 await ready;await upTo(t0+REVEAL_MS);
 hot.classList.add("open");await wait(560);
 const nt=document.createElement("div");nt.innerHTML=avTile(j.av);const nb=nt.firstChild;nb.classList.add("rv");
 nb.insertAdjacentHTML("beforeend",`<span class="px nw">novo</span>`+Array.from({length:10},(_,k)=>{const a=k/10*Math.PI*2,d=34+(k%3)*10;return`<i class="spk" style="--dx:${Math.round(Math.cos(a)*d)}px;--dy:${Math.round(Math.sin(a)*d)}px"></i>`}).join(""));
 hot.replaceWith(nb);apply(nb);avPaint();
 setTimeout(()=>nb.querySelectorAll(".spk").forEach(x=>x.remove()),900);
 adl.classList.remove("spin");spinning=false;tokPaint()}
$("#avTok").onclick=avSpin;
/* super admin only (/api/auth/relock): the avatars he opened go back under the padlock and the achievements are unspent again,
   to try the draw again; two taps, like the other risky buttons */
$("#avRelock").onclick=async e=>{const b=e.currentTarget;if(spinning||!me)return;
 const t=b.querySelector("span"),back=()=>{b.classList.remove("sure");t.textContent="Zaključaj ponovo"};
 if(!b.classList.contains("sure")){b.classList.add("sure");t.textContent="Potvrdi";setTimeout(back,3000);return}
 back();b.disabled=true;const j=await post("/api/auth/relock");b.disabled=false;
 if(!j.ok){say(avErr,j.err==="super"?"Nemaš pristup.":"net");return}
 me=j.user;achS=j.ach||ACH0();AVC=j.avs||AVC;ui();avRender()};

/* profile (Podešavanja → Izmeni): a full-screen sheet. Avatar and name colour open their own pickers on top of it (#avDlg,
   #colDlg: a 28-colour grid inline would fill the sheet), the name opens the name dialog (30-day rule), the favourite MP
   (poslanik) is chosen in a second view of the sheet with a search (sfold), and six tiles of numbers, icons only: hours
   watched, Rang place, member since, chat messages, days watched, longest day. The email is only ever shown here, to its
   owner. Others see a subset in the user card (upRender): avatar, name colour, crown, badge + hours, Rang place, favourite MP. */
const pdl=$("#profDlg"),pfMain=pdl.querySelector('[data-v=main]'),pfMp=pdl.querySelector('[data-v=mp]'),pfErr=$("#pfErr");
const I_PERSON=px([[5,1,3],[4,2,5,3],[5,5,3],[3,7,7],[2,8,9,3],[1,11,11]]),I_MAIL=px([[1,2,11],[1,3,1,7],[11,3,1,7],[1,10,11],[2,3],[3,4],[4,5],[5,6,3],[8,5],[9,4],[10,3]]);
const I_HEART=px([[2,2,3],[8,2,3],[1,3,5],[7,3,5],[1,4,11],[1,5,11],[2,6,9],[3,7,7],[4,8,5],[5,9,3],[6,10]]);
const I_CAL=px([[3,1,1,2],[9,1,1,2],[1,3,11],[1,4,1,7],[11,4,1,7],[1,11,11],[1,5,11],[4,7],[6,7],[8,7],[4,9],[6,9],[8,9]]);
const I_CHAT=px([[2,2,9],[1,3,1,5],[11,3,1,5],[2,8,9],[3,9],[2,10],[4,5],[6,5],[8,5]]);
const I_BOLT=px([[7,1,3],[6,2,3],[5,3,3],[4,4,3],[3,5,7],[6,6,3],[5,7,3],[4,8,3],[3,9,3],[2,10,3]]);
const I_SUN=px([[6,0],[6,1],[2,2],[10,2],[5,4,3],[4,5,5],[0,6,2],[4,6,5],[11,6,2],[4,7,5],[5,8,3],[2,10],[10,10],[6,11],[6,12]]);
const I_CUP=I_TROPHY.replace('class="ic"','class="mi"');
const mpOf=id=>mps.find(m=>m.id===id);
let pstat=null,pstatAt=0,pfIdx=null;
/* own numbers from the server; the Rang crown in front of the name needs the place too */
function profStats(force){if(!me||(!force&&Date.now()-pstatAt<60000))return;pstatAt=Date.now();const id=me.id;
 fetch("/api/auth/stats",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.ok||!me||me.id!==id)return;pstat=j;paintIcons();if(pdl.open)profPaint()}).catch(()=>{})}
function profPaint(){if(!me)return;$("#pfAvImg").src=avSrc(me.avatar);tokPaint();
 const f=V1&&me.fav?mpOf(me.fav):null,s=pstat;
 $("#pfRows").innerHTML=
  `<div class="pfr"><button type="button" class="rowlink" id="pfName" aria-label="Ime: ${esc(me.name)}">${I_PERSON}<span class="anrow"><span class="pfic"></span><b class="nt u${me.color}">${esc(me.name)}</b></span><span class="m">›</span></button><button type="button" class="pfsw nt u${me.color}" id="pfSw" aria-label="Boja imena" aria-haspopup="dialog"></button></div>`
  +`<div class="pfr"><div class="rowlink pfst">${I_MAIL}<span class="m nt">${esc(me.email||"")}</span><span></span></div></div>`
  +(V1?`<div class="pfr"><button type="button" class="rowlink" id="pfFav" aria-label="Omiljeni poslanik">${I_HEART}${f?`<span class="pfmp">${phOf(f,"mph")}<span class="nm">${nmV(f,esc(f.name))}</span></span>`:`<span class="m">Omiljeni poslanik</span>`}<span class="m">›</span></button>${f?`<button type="button" class="pfx" id="pfFavX" aria-label="Ukloni omiljenog poslanika">${I_X}</button>`:""}</div>`:"");
 const T=(ic,v,lab)=>`<div class="pft" role="group" aria-label="${lab}" title="${lab}">${ic}<span class="nt">${v}</span></div>`,dash="–",ld="…";
 $("#pfStats").innerHTML=lvlTile()+T(I_CUP,s?(s.rank?"#"+s.rank:dash):ld,"Rang")+T(I_CAL,s?dmy(s.since):ld,"Član od")+T(I_CHAT,s?s.msgs.toLocaleString("sr-RS"):ld,"Poruke u razgovoru")+T(I_SUN,s?s.days+"d":ld,"Dana gledanja")+T(I_BOLT,s?(s.best?wFmt(s.best):dash):ld,"Najduži dan");
 paintIcons();apply(pdl)}
function pfView(v){pfMain.hidden=v!=="main";pfMp.hidden=v!=="mp";pdl.scrollTop=0;if(v==="mp"){$("#pfQ").value="";pfList("")}}
function pfList(q){const f=sfold(q),L=(pfIdx||(pfIdx=mps.filter(m=>!m.vac).map(m=>[m,sfold(m.name)]))).filter(x=>!f||x[1].includes(f)).map(x=>x[0]),cur=me&&me.fav;
 $("#pfMpList").innerHTML=L.length?L.map(m=>`<li><button type="button" class="pfmi" data-mp="${m.id}" aria-pressed="${m.id===cur}">${phOf(m,"mph")}<span class="nm">${esc(m.name)}</span><span class="g">${groups[m.g][1]}</span></button></li>`).join(""):`<li class="m pfno">Nema rezultata</li>`;apply($("#pfMpList"))}
/* saved at once; a refused save puts the old one back */
async function pfFav(id){if(!me)return;const prev=me.fav||null;if(id===prev){pfView("main");return}
 me={...me,fav:id};ucache.clear();say(pfErr,"");profPaint();pfView("main");
 const j=await post("/api/auth/fav",{mp:id});
 if(j.ok&&j.user){me=j.user;ui();if(j.ach)achGot(j.ach)}else{me={...me,fav:prev};profPaint();say(pfErr,j.err==="login"?"login":"Nije sačuvano. Pokušaj ponovo.")}}
function openProf(){if(!me)return;wSend();say(pfErr,"");pfView("main");profPaint();profStats(true);if(pdl.showModal)pdl.showModal();else pdl.setAttribute("open","")}
const pClose=()=>pdl.close?pdl.close():pdl.removeAttribute("open");
$("#pfX").onclick=pClose;
$("#pfBack").onclick=()=>pfView("main");
$("#pfQ").addEventListener("input",e=>pfList(e.target.value));
$("#pfMpList").addEventListener("click",e=>{const b=e.target.closest("[data-mp]");if(b)pfFav(+b.dataset.mp)});
pdl.addEventListener("cancel",e=>{if(!pfMp.hidden){e.preventDefault();pfView("main")}});

/* share card (Podešavanja → Podeli): 22-share.js draws the account as a 1080×1920 Story picture, shown in a sheet with Podeli
   (the phone's share menu: picture + shMsg()), Sačuvaj (the PNG) and Kopiraj link (shMsg(): "Gledaj uživo Skupštinu sa mnom 👉 www.skupstina.app", in Cyrillic when the page is). The picture is made when the sheet
   opens, so the tap on Podeli still counts as the user's own (Safari refuses a share that waits for work after the tap).
   iPhone/iPad Safari can't send a file and text together (WebKit bug 251500: the text is dropped or the share fails), so there
   the picture goes alone and the message is put on the clipboard to paste next to it. */
const shd=$("#shDlg"),shSt=$("#shSt");let shFile=null,shUrl="",shN=0;
const shMsg=()=>(cyr?tr("Gledaj uživo Skupštinu sa mnom"):"Gledaj uživo Skupštinu sa mnom")+" 👉 www.skupstina.app";
const shIOS=()=>/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const shLoad=src=>new Promise(r=>{if(!src)return r(null);const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src});
const shSym=id=>{const s=document.getElementById(id);return s?shLoad("data:image/svg+xml;charset=utf-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 15 15" shape-rendering="crispEdges">'+s.innerHTML+"</svg>")):null};
const shSay=t=>say(shSt,t);
async function shMake(){const n=++shN,u=me;if(!u)return;
 try{const j=await(await fetch("/api/auth/stats",{cache:"no-store"})).json();if(j&&j.ok&&me&&me.id===u.id){pstat=j;pstatAt=Date.now();paintIcons()}}catch(e){}
 const f=V1&&u.fav?mpOf(u.fav):null,rk=pstat&&pstat.rank||null,lv=badgeLvl(wNow());
 await Promise.all(['500 64px "Wix Madefor Display"','400 36px "Wix Madefor Text"','44px "Departure Mono"'].map(x=>document.fonts.load(x,"Šš Шш 0#"))).catch(()=>{});
 const [av,badge,crown,fph]=await Promise.all([shLoad(avSrc(u.avatar)),lv?shSym("bdg-"+lv):null,rk>=1&&rk<=3?shSym("bdg-crown-"+rk):null,f&&f.ph?shLoad("/p/"+f.id):null]);
 const cv=storyCard({dark:root.dataset.mode==="dark",t:cyr?tr:null,name:u.name,color:COLORS[u.color]||null,av,badge,crown,secs:wNow(),rank:rk,fav:f?{name:f.name,f:isF(f),img:fph}:null});
 const b=await new Promise(r=>cv.toBlob(r,"image/png"));if(n!==shN||!b)return;
 shFile=new File([b],"skupstina-app.png",{type:"image/png"});if(shUrl)URL.revokeObjectURL(shUrl);shUrl=URL.createObjectURL(b);
 const img=$("#shImg");img.src=shUrl;img.hidden=false;$("#shSk").hidden=true;
 const can=!!(navigator.canShare&&navigator.canShare({files:[shFile]}));
 $("#shGo").hidden=!can;$("#shGo").disabled=false;$("#shSave").disabled=false;$("#shSave").className="b "+(can?"light":"dark")}
function openShare(){if(!me)return;wSend();shFile=null;shSay("");clearTimeout(shTick);shIcon("#shCopy",I_COPY);$("#shImg").hidden=true;$("#shSk").hidden=false;$("#shGo").disabled=$("#shSave").disabled=true;$("#shGo").hidden=false;
 apply(shd);if(shd.showModal)shd.showModal();else shd.setAttribute("open","");shMake().catch(()=>shSay("Slika nije napravljena. Pokušaj ponovo."))}
const shCopy=()=>navigator.clipboard?navigator.clipboard.writeText(shMsg()).then(()=>true,()=>false):Promise.resolve(false);
/* "Glasnik": earned by tapping Podeli or Kopiraj link (opening the card is not enough) */
const shAch=()=>{if(me&&!achS.ach.includes("glasnik"))post("/api/auth/podeli").then(j=>{if(j&&j.ach)achGot(j.ach)})};
const I_COPY=px([[4,1,7],[4,2,1,2],[10,2,1,7],[9,8],[1,4,8],[1,5,1,6],[8,5,1,6],[1,11,8]]),I_SAVE=px([[6,1,1,8],[4,6],[5,7],[7,7],[8,6],[1,10,1,2],[11,10,1,2],[1,12,11]]);
let shTick=0;const shIcon=(id,svg)=>{const b=$(id),o=b.querySelector("svg");if(o)o.outerHTML=svg;else b.insertAdjacentHTML("afterbegin",svg)};
shIcon("#shGo",I_SHARE);shIcon("#shSave",I_SAVE);shIcon("#shCopy",I_COPY);
$("#shGo").onclick=()=>{if(!shFile)return;shAch();
 if(shIOS()){shCopy();navigator.share({files:[shFile]}).catch(()=>{});return}
 navigator.share({files:[shFile],text:shMsg()}).catch(e=>{if(e&&e.name!=="AbortError")navigator.share({files:[shFile]}).catch(()=>{})})};
$("#shSave").onclick=()=>{if(!shUrl)return;const a=document.createElement("a");a.href=shUrl;a.download="skupstina-app.png";document.body.append(a);a.click();a.remove()};
$("#shCopy").onclick=()=>shCopy().then(ok=>{if(!ok)return;shAch();shIcon("#shCopy",I_OK);clearTimeout(shTick);shTick=setTimeout(()=>shIcon("#shCopy",I_COPY),1600)});
$("#shX").onclick=()=>shd.close?shd.close():shd.removeAttribute("open");

const nd=$("#novDlg"),nClose=()=>nd.close?nd.close():nd.removeAttribute("open");const novLoad=async()=>{const B=$("#novBody");B.innerHTML=skRows(3,56);try{const it=(await(await fetch("/api/novosti")).json()).items;B.innerHTML=novHTML(it);novSeen(it)}catch(x){failBox(B,novLoad)}};$("#pnov").onclick=()=>{nd.showModal?nd.showModal():nd.setAttribute("open","");novLoad()};$("#novX").onclick=nClose;nd.addEventListener("click",e=>{if(e.target===nd)nClose()});
{const dlg=(id,sel,x)=>{const d=$("#"+id),c=()=>d.close?d.close():d.removeAttribute("open");$$(sel).forEach(a=>a.addEventListener("click",e=>{e.preventDefault();d.showModal?d.showModal():d.setAttribute("open","")}));$("#"+x).onclick=c;d.addEventListener("click",e=>{if(e.target===d)c()})};dlg("kontDlg",'#pkont,a[href="#kontakt"]',"kontX");dlg("izvDlg",'#pizv,a[href="#o-sajtu"]',"izvX")}
const rd=$("#rulesDlg");$$('a[href="#pravila"]').forEach(a=>a.addEventListener("click",e=>{e.preventDefault();if(rd.showModal)rd.showModal();else rd.setAttribute("open","")}));
$("#rulesClose").onclick=()=>rd.close?rd.close():rd.removeAttribute("open");
fetch("/api/auth/me",{cache:"no-store"}).then(r=>r.json()).then(j=>{me=j.user;achS=j.ach||ACH0();AVC=j.avs||[];clientId=j.clientId;setBlocks(j.blocks||[]);admSet(j.admin)}).catch(()=>{}).finally(()=>{ui();hLoad();connect();profStats();if(me)turResume()});
}
