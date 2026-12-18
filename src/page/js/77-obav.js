/* Obaveštenja v1: "live" (Skupština je uživo; the bell on the offline line is the same setting) and "spom" (someone wrote
   @my name in the chat). Kept per device (localStorage "obav", like tema and zvuk), since the browser's permission is per
   device too. Add a kind: a key here, a switch with data-obav in #obavDlg, and its sender in src/push.mjs.
   Delivery: Web Push (pushSync: this device's subscription + choice go to POST /api/push; the server sends, /sw.js shows),
   so they reach a closed app too. Where push is not possible (no PushManager, no key), the open page shows them itself. */
let obav={};try{obav=JSON.parse(store.get("obav")||"{}")||{}}catch(e){}
const nOk="Notification" in window;
const obavOn=k=>!!obav[k]&&nOk&&Notification.permission==="granted";
/* topics: committees ("o:*" all of them, "o:<id>" one) and single announced sittings ("e:<date>-…", from the list of coming
   sittings); a sitting's topic is dropped once its day has passed */
const obavTopics=()=>{const t=(obav.topics||[]).filter(x=>!/^e:(\d{4}-\d{2}-\d{2})/.test(x)||x.slice(2,12)>=bgToday());return nOk&&Notification.permission==="granted"?t:[]};
async function obavTopic(t,on){if(on&&Notification.permission!=="granted"){try{await Notification.requestPermission()}catch(e){}}
 if(Notification.permission!=="granted"){obavUI();return}
 const s=new Set(obavTopics());on?s.add(t):s.delete(t);obav.topics=[...s];store.set("obav",JSON.stringify(obav));swReg();pushSync();obavUI()}
const swReg=()=>{try{return navigator.serviceWorker.register("/sw.js").catch(()=>null)}catch(e){return null}};
async function obavSet(k,on){
 if(on&&Notification.permission!=="granted"){try{await Notification.requestPermission()}catch(e){}}
 obav[k]=on&&Notification.permission==="granted"?1:0;store.set("obav",JSON.stringify(obav));obavUI();
 if(obav[k])swReg();pushSync()}
/* the server's copy of this device's choice; obav.push = 1 once it has it (then the page no longer notifies by itself) */
let pushKey,pushUid;
async function pushSync(){if(!("PushManager" in window))return;
 try{const want=obav.live||obav.spom||obavTopics().length,reg=want?await swReg():await navigator.serviceWorker.getRegistration();if(!reg)return;
  if(pushKey===undefined)pushKey=(await (await fetch("/api/push")).json()).key;if(!pushKey)return;
  let sub=await reg.pushManager.getSubscription();
  if(!sub&&want){await navigator.serviceWorker.ready;sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(pushKey.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0))})}
  if(!sub)return;
  const r=await fetch("/api/push",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({sub:sub.toJSON(),live:obav.live?1:0,spom:obav.spom?1:0,topics:obavTopics()})});
  if(!want)await sub.unsubscribe();
  obav.push=r.ok&&want?1:0;store.set("obav",JSON.stringify(obav))}catch(e){obav.push=0}}
/* 20-chat ui(): after sign-in/out the server learns which account this device belongs to (mentions are per account) */
function obavSync(uid){if(uid===pushUid)return;pushUid=uid;if(nOk&&(obav.live||obav.spom||obavTopics().length))pushSync()}
function obavUI(){const blk=nOk&&Notification.permission==="denied",T=obavTopics();
 $$("[data-obt]").forEach(b=>{const t=b.dataset.obt,on=T.includes(t)||(t!=="o:*"&&t.startsWith("o:")&&T.includes("o:*"));b.setAttribute("aria-checked",on);b.disabled=t!=="o:*"&&T.includes("o:*")});
 const on=T.filter(t=>t.startsWith("o:")),c=$("#obOdbN");if(c)c.textContent=on.includes("o:*")?"Svi":on.length||"";
 $$("[data-obav]").forEach(b=>{const on=obavOn(b.dataset.obav);b.setAttribute(b.getAttribute("role")==="switch"?"aria-checked":"aria-pressed",on);
  if(b.classList.contains("bell"))b.title=blk?"Obaveštenja su blokirana u pregledaču":on?"Obaveštenje je uključeno":"Obavesti me kad skupština bude uživo"});
 const e=$("#obavErr");e.textContent=blk?"Obaveštenja su blokirana u pregledaču.":"";apply(e)}
/* only without push: while the viewer looks at Uživo, the screen itself shows the broadcast starting; otherwise only a
   hidden page notifies */
async function obavesti(k,title,body){if(!obavOn(k)||obav.push||(!document.hidden&&(k!=="live"||document.body.dataset.tab==="live")))return;
 const o={body,tag:k,icon:"/icons/icon-192.png?v=2",badge:"/icons/badge-96.png?v=1"};
 try{const r=await navigator.serviceWorker.getRegistration();if(r){await r.showNotification(title,o);return}}catch(e){}
 try{new Notification(title,o)}catch(e){}}
if(!nOk){$$(".bell").forEach(b=>b.hidden=true);$("#pobavRow").hidden=true}
else{document.addEventListener("click",e=>{const b=e.target.closest("[data-obav]");if(b)obavSet(b.dataset.obav,!obavOn(b.dataset.obav))});
 if(obav.live||obav.spom||obavTopics().length)pushSync();obavUI();
 /* committees: a list of switches under "Odbori" (all, or one by one) */
 const ol=$("#obOdb");$("#obOdbRow").onclick=async()=>{const open=ol.hidden;if(open){if(!ODB)await odbLoad();
   ol.innerHTML=`<button type="button" class="rowlink" role="switch" aria-checked="false" data-obt="o:*"><span>Svi odbori</span><i class="obsw" aria-hidden="true"></i></button>`+(ODB?ODB.bodies.map(b=>`<button type="button" class="rowlink" role="switch" aria-checked="false" data-obt="o:${b.id}"><span>${stEsc(b.s)}</span><i class="obsw" aria-hidden="true"></i></button>`).join(""):"");apply(ol)}
  ol.hidden=!open;$("#obOdbRow").setAttribute("aria-expanded",open);obavUI()};
 ol.addEventListener("click",e=>{const b=e.target.closest("[data-obt]");if(b&&!b.disabled)obavTopic(b.dataset.obt,b.getAttribute("aria-checked")!=="true")});
 const od=$("#obavDlg"),oClose=()=>od.close?od.close():od.removeAttribute("open");
 $("#pobav").onclick=()=>{obavUI();od.showModal?od.showModal():od.setAttribute("open","")};$("#obavX").onclick=oClose;od.addEventListener("click",e=>{if(e.target===od)oClose()})}
