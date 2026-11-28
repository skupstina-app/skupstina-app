/* Obaveštenja v1: "live" (Skupština je uživo; the bell on the offline line is the same setting) and "spom" (someone wrote
   @my name in the chat). Kept per device (localStorage "obav", like tema and zvuk), since the browser's permission is per
   device too. Add a kind: a key here, a switch with data-obav in #obavDlg. The open page shows them (through /sw.js,
   which Android needs); there is no push server yet, so nothing arrives while the app is closed. */
let obav={};try{obav=JSON.parse(store.get("obav")||"{}")||{}}catch(e){}
const nOk="Notification" in window;
const obavOn=k=>!!obav[k]&&nOk&&Notification.permission==="granted";
const swReg=()=>{try{return navigator.serviceWorker.register("/sw.js").catch(()=>null)}catch(e){return null}};
async function obavSet(k,on){
 if(on&&Notification.permission!=="granted"){try{await Notification.requestPermission()}catch(e){}}
 obav[k]=on&&Notification.permission==="granted"?1:0;store.set("obav",JSON.stringify(obav));if(obav[k])swReg();obavUI()}
function obavUI(){const blk=nOk&&Notification.permission==="denied";
 $$("[data-obav]").forEach(b=>{const on=obavOn(b.dataset.obav);b.setAttribute(b.getAttribute("role")==="switch"?"aria-checked":"aria-pressed",on);
  if(b.classList.contains("bell"))b.title=blk?"Obaveštenja su blokirana u pregledaču":on?"Obaveštenje je uključeno":"Obavesti me kad skupština bude uživo"});
 const e=$("#obavErr");e.textContent=blk?"Obaveštenja su blokirana u pregledaču.":"";apply(e)}
/* while the viewer looks at Uživo, the screen itself shows the broadcast starting; otherwise only a hidden page notifies */
async function obavesti(k,title,body){if(!obavOn(k)||(!document.hidden&&(k!=="live"||document.body.dataset.tab==="live")))return;
 const o={body,tag:k,icon:"/icons/icon-192.png?v=2"};
 try{const r=await navigator.serviceWorker.getRegistration();if(r){await r.showNotification(title,o);return}}catch(e){}
 try{new Notification(title,o)}catch(e){}}
if(!nOk){$$(".bell").forEach(b=>b.hidden=true);$("#pobavRow").hidden=true}
else{document.addEventListener("click",e=>{const b=e.target.closest("[data-obav]");if(b)obavSet(b.dataset.obav,!obavOn(b.dataset.obav))});
 if(obav.live||obav.spom)swReg();obavUI();
 const od=$("#obavDlg"),oClose=()=>od.close?od.close():od.removeAttribute("open");
 $("#pobav").onclick=()=>{obavUI();od.showModal?od.showModal():od.setAttribute("open","")};$("#obavX").onclick=oClose;od.addEventListener("click",e=>{if(e.target===od)oClose()})}
