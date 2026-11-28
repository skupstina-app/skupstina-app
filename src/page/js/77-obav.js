/* Obaveštenja v1: "live" (Skupština je uživo; the bell on the offline line is the same setting) and "spom" (someone wrote
   @my name in the chat). Kept per device (localStorage "obav", like tema and zvuk), since the browser's permission is per
   device too. Add a kind: a key here, a switch with data-obav in #obavDlg, and its sender in src/push.mjs.
   Delivery: Web Push (pushSync: this device's subscription + choice go to POST /api/push; the server sends, /sw.js shows),
   so they reach a closed app too. Where push is not possible (no PushManager, no key), the open page shows them itself. */
let obav={};try{obav=JSON.parse(store.get("obav")||"{}")||{}}catch(e){}
const nOk="Notification" in window;
const obavOn=k=>!!obav[k]&&nOk&&Notification.permission==="granted";
const swReg=()=>{try{return navigator.serviceWorker.register("/sw.js").catch(()=>null)}catch(e){return null}};
async function obavSet(k,on){
 if(on&&Notification.permission!=="granted"){try{await Notification.requestPermission()}catch(e){}}
 obav[k]=on&&Notification.permission==="granted"?1:0;store.set("obav",JSON.stringify(obav));obavUI();
 if(obav[k])swReg();pushSync()}
/* the server's copy of this device's choice; obav.push = 1 once it has it (then the page no longer notifies by itself) */
let pushKey,pushUid;
async function pushSync(){if(!("PushManager" in window))return;
 try{const want=obav.live||obav.spom,reg=want?await swReg():await navigator.serviceWorker.getRegistration();if(!reg)return;
  if(pushKey===undefined)pushKey=(await (await fetch("/api/push")).json()).key;if(!pushKey)return;
  let sub=await reg.pushManager.getSubscription();
  if(!sub&&want){await navigator.serviceWorker.ready;sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(pushKey.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0))})}
  if(!sub)return;
  const r=await fetch("/api/push",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({sub:sub.toJSON(),live:obav.live?1:0,spom:obav.spom?1:0})});
  if(!want)await sub.unsubscribe();
  obav.push=r.ok&&want?1:0;store.set("obav",JSON.stringify(obav))}catch(e){obav.push=0}}
/* 20-chat ui(): after sign-in/out the server learns which account this device belongs to (mentions are per account) */
function obavSync(uid){if(uid===pushUid)return;pushUid=uid;if(nOk&&(obav.live||obav.spom))pushSync()}
function obavUI(){const blk=nOk&&Notification.permission==="denied";
 $$("[data-obav]").forEach(b=>{const on=obavOn(b.dataset.obav);b.setAttribute(b.getAttribute("role")==="switch"?"aria-checked":"aria-pressed",on);
  if(b.classList.contains("bell"))b.title=blk?"Obaveštenja su blokirana u pregledaču":on?"Obaveštenje je uključeno":"Obavesti me kad skupština bude uživo"});
 const e=$("#obavErr");e.textContent=blk?"Obaveštenja su blokirana u pregledaču.":"";apply(e)}
/* only without push: while the viewer looks at Uživo, the screen itself shows the broadcast starting; otherwise only a
   hidden page notifies */
async function obavesti(k,title,body){if(!obavOn(k)||obav.push||(!document.hidden&&(k!=="live"||document.body.dataset.tab==="live")))return;
 const o={body,tag:k,icon:"/icons/icon-192.png?v=2"};
 try{const r=await navigator.serviceWorker.getRegistration();if(r){await r.showNotification(title,o);return}}catch(e){}
 try{new Notification(title,o)}catch(e){}}
if(!nOk){$$(".bell").forEach(b=>b.hidden=true);$("#pobavRow").hidden=true}
else{document.addEventListener("click",e=>{const b=e.target.closest("[data-obav]");if(b)obavSet(b.dataset.obav,!obavOn(b.dataset.obav))});
 if(obav.live||obav.spom)pushSync();obavUI();
 const od=$("#obavDlg"),oClose=()=>od.close?od.close():od.removeAttribute("open");
 $("#pobav").onclick=()=>{obavUI();od.showModal?od.showModal():od.setAttribute("open","")};$("#obavX").onclick=oClose;od.addEventListener("click",e=>{if(e.target===od)oClose()})}
