/* Uživo with more than one broadcast. The plenary comes from YouTube (the reader says when it is on: apiLive), the
   committees from the Assembly's own broadcaster (GET /api/live/streams, src/odbori.js). One broadcast on air: Uživo as
   it always was. Two or more: the player's place shows them side by side, a small live picture with the name under
   it; a tap goes in. The switch button next to Info (only while 2+ are on air, with their number) brings that view
   back. Every broadcast has its own chat room. The choice is kept for the day, so a reload goes straight back in. */
let STREAMS=[],curK="sk",pickOn=false,ODB=null,stPulled=false,chatRoom=()=>{};
const STK="prenos";
const pix=(w,h,r,cls="mi")=>`<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor">${r.map(([x,y,a,b])=>`<rect x="${x}" y="${y}" width="${a}" height="${b}"/>`).join("")}</svg>`;
/* two screens, one behind the other */
const I_SW=pix(13,13,[[4,1,8,1],[4,1,1,2],[11,1,1,6],[9,6,3,1],[1,4,8,1],[1,4,1,6],[8,4,1,6],[1,9,8,1],[3,11,4,1]]);
/* a table seen from above with seats round it */
const I_TBL=pix(13,13,[[3,4,7,1],[3,8,7,1],[3,5,1,3],[9,5,1,3],[4,1,2,2],[7,1,2,2],[4,10,2,2],[7,10,2,2],[0,5,2,3],[11,5,2,3]]);
/* a clock (the live timer) */
const I_CLK=pix(13,13,[[4,1,5,1],[2,2,2,1],[9,2,2,1],[1,3,1,7],[11,3,1,7],[2,10,2,1],[9,10,2,1],[4,11,5,1],[6,3,1,4],[7,6,2,1]]);
/* a pixel picture for each committee (Sala → Odbori, its page): book, shield, globe, scales, two people, plane, factory, coins, wheat, road, cap, church, note, hammer, cross, pine, ring of stars, stamp, eye, balloon */
const ODB_ART={178:[[1,2,4,1],[8,2,4,1],[0,3,1,1],[5,3,1,1],[7,3,1,1],[12,3,1,1],[0,4,1,1],[2,4,2,1],[5,4,1,1],[7,4,1,1],[9,4,2,1],[12,4,1,1],[0,5,1,1],[5,5,1,1],[7,5,1,1],[12,5,1,1],[0,6,1,1],[2,6,2,1],[5,6,1,1],[7,6,1,1],[9,6,2,1],[12,6,1,1],[0,7,1,1],[5,7,1,1],[7,7,1,1],[12,7,1,1],[0,8,1,1],[2,8,2,1],[5,8,1,1],[7,8,1,1],[9,8,2,1],[12,8,1,1],[0,9,1,1],[5,9,3,1],[12,9,1,1],[1,10,4,1],[6,10,1,1],[8,10,4,1],[6,11,1,1]],177:[[1,1,11,1],[1,2,1,1],[11,2,1,1],[1,3,1,1],[6,3,1,1],[11,3,1,1],[1,4,1,1],[6,4,1,1],[11,4,1,1],[1,5,1,1],[4,5,5,1],[11,5,1,1],[1,6,1,1],[6,6,1,1],[11,6,1,1],[1,7,1,1],[6,7,1,1],[11,7,1,1],[2,8,1,1],[10,8,1,1],[3,9,1,1],[9,9,1,1],[4,10,1,1],[8,10,1,1],[5,11,3,1]],176:[[4,1,5,1],[2,2,2,1],[6,2,1,1],[9,2,2,1],[1,3,1,1],[5,3,1,1],[7,3,1,1],[11,3,1,1],[1,4,1,1],[5,4,1,1],[7,4,1,1],[11,4,1,1],[0,5,1,1],[4,5,1,1],[8,5,1,1],[12,5,1,1],[0,6,13,1],[0,7,1,1],[4,7,1,1],[8,7,1,1],[12,7,1,1],[1,8,1,1],[5,8,1,1],[7,8,1,1],[11,8,1,1],[1,9,1,1],[5,9,1,1],[7,9,1,1],[11,9,1,1],[2,10,2,1],[6,10,1,1],[9,10,2,1],[4,11,5,1]],175:[[6,1,1,1],[2,2,9,1],[2,3,1,1],[6,3,1,1],[10,3,1,1],[1,4,1,1],[3,4,1,1],[6,4,1,1],[9,4,1,1],[11,4,1,1],[0,5,1,1],[4,5,1,1],[6,5,1,1],[8,5,1,1],[12,5,1,1],[0,6,5,1],[6,6,1,1],[8,6,5,1],[6,7,1,1],[6,8,1,1],[6,9,1,1],[4,10,5,1],[3,11,7,1]],174:[[2,1,2,1],[9,1,2,1],[1,2,4,1],[8,2,4,1],[1,3,4,1],[8,3,4,1],[2,4,2,1],[9,4,2,1],[1,6,4,1],[8,6,4,1],[0,7,6,1],[7,7,6,1],[0,8,6,1],[7,8,6,1],[0,9,6,1],[7,9,6,1],[0,10,6,1],[7,10,6,1]],173:[[6,1,1,1],[5,2,3,1],[5,3,3,1],[3,4,7,1],[1,5,11,1],[0,6,2,1],[5,6,3,1],[11,6,2,1],[5,7,3,1],[5,8,3,1],[4,9,5,1],[3,10,2,1],[6,10,1,1],[8,10,2,1]],172:[[1,1,2,1],[1,2,2,1],[1,3,2,1],[5,3,1,1],[9,3,1,1],[1,4,2,1],[4,4,2,1],[8,4,2,1],[1,5,2,1],[4,5,3,1],[8,5,3,1],[1,6,12,1],[1,7,1,1],[12,7,1,1],[1,8,1,1],[3,8,2,1],[6,8,2,1],[9,8,2,1],[12,8,1,1],[1,9,1,1],[3,9,2,1],[6,9,2,1],[9,9,2,1],[12,9,1,1],[1,10,1,1],[12,10,1,1],[1,11,12,1]],171:[[3,1,7,1],[2,2,9,1],[3,3,7,1],[2,4,1,1],[10,4,1,1],[3,5,7,1],[2,6,1,1],[10,6,1,1],[3,7,7,1],[2,8,1,1],[10,8,1,1],[3,9,7,1],[2,10,1,1],[10,10,1,1],[3,11,7,1]],170:[[6,1,1,1],[5,2,3,1],[3,3,1,1],[5,3,1,1],[7,3,1,1],[9,3,1,1],[3,4,2,1],[6,4,1,1],[8,4,2,1],[4,5,1,1],[6,5,1,1],[8,5,1,1],[3,6,2,1],[6,6,1,1],[8,6,2,1],[4,7,1,1],[6,7,1,1],[8,7,1,1],[3,8,2,1],[6,8,1,1],[8,8,2,1],[4,9,1,1],[6,9,1,1],[8,9,1,1],[6,10,1,1],[6,11,1,1]],169:[[5,1,1,1],[7,1,1,1],[5,2,1,1],[7,2,1,1],[4,3,1,1],[8,3,1,1],[4,4,1,1],[6,4,1,1],[8,4,1,1],[3,5,1,1],[6,5,1,1],[9,5,1,1],[3,6,1,1],[9,6,1,1],[2,7,1,1],[6,7,1,1],[10,7,1,1],[2,8,1,1],[6,8,1,1],[10,8,1,1],[1,9,1,1],[11,9,1,1],[1,10,1,1],[6,10,1,1],[11,10,1,1],[0,11,1,1],[6,11,1,1],[12,11,1,1]],168:[[6,2,1,1],[4,3,5,1],[2,4,9,1],[0,5,13,1],[2,6,9,1],[3,7,1,1],[9,7,1,1],[11,7,1,1],[3,8,7,1],[11,8,1,1],[3,9,7,1],[11,9,1,1],[10,10,2,1]],167:[[6,0,1,1],[5,1,3,1],[6,2,1,1],[5,3,3,1],[4,4,5,1],[3,5,7,1],[3,6,7,1],[1,7,11,1],[1,8,1,1],[11,8,1,1],[1,9,1,1],[4,9,1,1],[8,9,1,1],[11,9,1,1],[1,10,1,1],[4,10,1,1],[6,10,1,1],[8,10,1,1],[11,10,1,1],[1,11,1,1],[6,11,1,1],[11,11,1,1],[1,12,11,1]],166:[[4,1,9,1],[4,2,9,1],[4,3,1,1],[12,3,1,1],[4,4,1,1],[12,4,1,1],[4,5,1,1],[12,5,1,1],[4,6,1,1],[12,6,1,1],[4,7,1,1],[12,7,1,1],[1,8,4,1],[8,8,5,1],[0,9,5,1],[7,9,6,1],[0,10,5,1],[7,10,6,1],[1,11,3,1],[8,11,4,1]],165:[[2,1,9,1],[2,2,9,1],[2,3,9,1],[5,4,3,1],[5,5,3,1],[5,6,3,1],[5,7,3,1],[5,8,3,1],[5,9,3,1],[5,10,3,1],[5,11,3,1]],164:[[4,1,5,1],[4,2,5,1],[4,3,5,1],[0,4,13,1],[0,5,13,1],[0,6,13,1],[0,7,13,1],[0,8,13,1],[4,9,5,1],[4,10,5,1],[4,11,5,1]],163:[[6,0,1,1],[5,1,3,1],[4,2,5,1],[3,3,7,1],[4,4,5,1],[3,5,7,1],[2,6,9,1],[3,7,7,1],[2,8,9,1],[1,9,11,1],[5,10,3,1],[5,11,3,1]],162:[[5,1,3,1],[6,0,1,1],[6,2,1,1],[9,2,3,1],[10,1,1,1],[10,3,1,1],[10,6,3,1],[11,5,1,1],[11,7,1,1],[9,10,3,1],[10,9,1,1],[10,11,1,1],[5,11,3,1],[6,10,1,1],[6,12,1,1],[1,10,3,1],[2,9,1,1],[2,11,1,1],[0,6,3,1],[1,5,1,1],[1,7,1,1],[1,2,3,1],[2,1,1,1],[2,3,1,1]],161:[[5,1,3,1],[4,2,5,1],[4,3,5,1],[5,4,3,1],[5,5,3,1],[2,6,9,1],[1,7,11,1],[1,8,11,1],[1,10,11,1]],160:[[4,3,5,1],[2,4,2,1],[9,4,2,1],[1,5,1,1],[5,5,3,1],[11,5,1,1],[0,6,1,1],[4,6,5,1],[12,6,1,1],[1,7,1,1],[5,7,3,1],[11,7,1,1],[2,8,2,1],[9,8,2,1],[4,9,5,1]],159:[[4,1,5,1],[3,2,7,1],[2,3,2,1],[5,3,6,1],[2,4,1,1],[4,4,7,1],[2,5,9,1],[3,6,7,1],[4,7,5,1],[6,8,1,1],[5,9,1,1],[6,10,1,1],[5,11,1,1],[6,12,1,1]]};
const odbIcon=(id,cls="mi")=>ODB_ART[id]?pix(13,13,ODB_ART[id],cls):I_TBL;
/* two arrows, one each way: changes */
const I_CHG=pix(13,13,[[1,3,9,1],[8,1,1,1],[9,2,1,1],[10,3,1,1],[9,4,1,1],[8,5,1,1],[3,9,9,1],[4,7,1,1],[3,8,1,1],[2,9,1,1],[3,10,1,1],[4,11,1,1]]);
const I_BELL=pix(13,13,[[6,1,1,1],[4,2,5,1],[3,3,1,5],[9,3,1,5],[2,8,9,1],[1,9,11,1],[5,11,3,1]]);
const I_BELLF=pix(13,13,[[6,1,1,1],[4,2,5,1],[3,3,7,5],[2,8,9,1],[1,9,11,1],[5,11,3,1]]);
const stEsc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const bgToday=()=>new Date().toLocaleDateString("en-CA",{timeZone:"Europe/Belgrade"});
const hmOf=ms=>new Date(ms).toLocaleTimeString("en-GB",{timeZone:"Europe/Belgrade",hour:"numeric",minute:"2-digit",hourCycle:"h23"});

/* committees: names, members and roles (GET /api/odbori); loaded once, when something needs them */
let odbP=null;
const odbLoad=()=>odbP||(odbP=fetch("/api/odbori").then(r=>r.json()).then(j=>{ODB=j;ODB.by=new Map(j.bodies.map(b=>[b.id,b]));return ODB}).catch(()=>{odbP=null;return null}));
const odbBody=id=>ODB&&ODB.by.get(Number(id))||null;
/* titles say "Spoljni poslovi", not "Odbor za spoljne poslove": people know these are committees. odbFull = the official name (Sala → the committee's page, search). */
const odbName=id=>{const b=odbBody(id);return b?b.s||b.name:"Odbor"};
const odbFull=id=>{const b=odbBody(id);return b?b.name:"Odbor"};
const mpById=id=>mps.find(m=>Number(m.id)===Number(id))||null;
const odbChair=id=>{const b=odbBody(id);const r=b&&b.m.find(x=>x[1]==="p");return r?mpById(r[0]):null};

/* what is on air: the plenary first when it is on, then the committees in the order they started */
function streamsOn(){const L=[];if(apiLive===true)L.push({k:"sk",b:0,n:"Sednica Narodne skupštine",since:null});return L.concat(STREAMS)}
const curStream=()=>curK==="sk"?{k:"sk",b:0}:STREAMS.find(s=>s.k===curK)||null;
const isOdb=()=>curK!=="sk";
/* a public hearing: a committee organises it, but guests speak; its name is "Javno slušanje", under it who organises it (once known) and the topic */
const isJs=s=>!!s&&s.kind==="javno";
const I_MIC=pix(13,13,[[5,0,3,1],[4,1,5,6],[5,7,3,1],[2,5,1,3],[10,5,1,3],[3,8,1,1],[9,8,1,1],[4,9,5,1],[6,10,1,2],[4,12,5,1]]);
/* the same microphone, small, for the corner of the committee's picture */
const I_MICS=pix(7,9,[[2,0,3,5],[0,3,1,2],[6,3,1,2],[1,5,1,1],[5,5,1,1],[2,6,3,1],[3,7,1,1],[2,8,3,1]],"mcs");
/* a hearing always carries the microphone: on a big tile in the corner of the committee's picture, in a row next to it; no committee known = the microphone alone */
const jsTile=b=>b?`${odbIcon(b)}<span class="mcb">${I_MICS}</span>`:I_MIC;
const jsRow=b=>b?`${odbIcon(b)}<span class="mcr" role="img" aria-label="Javno slušanje">${I_MIC}</span>`:I_MIC;
const stTitle=s=>s.k==="sk"?"Narodna skupština":isJs(s)?"Javno slušanje":odbName(s.b);
const stSub=s=>s.k==="sk"?"Sednica":isJs(s)?[s.b?odbName(s.b):"",s.tp].filter(Boolean).join(" · "):ordWord(s.n)?ordWord(s.n)+" sednica":"Sednica";
const ordWord=t=>{const m=/^(\S+)\s+sednic/i.exec(t||"");return m?m[1][0].toUpperCase()+m[1].slice(1).toLowerCase():""};

let stTried=false;
async function streamsPull(){let j=null;try{j=await (await fetch("/api/live/streams",{cache:"no-store"})).json()}catch(e){}
 stTried=true;if(j&&Array.isArray(j.streams)){STREAMS=j.streams;stPulled=true}
 if(STREAMS.length&&!ODB)await odbLoad();
 streamPick()}
/* every 15 s while something is on, every 20 s in the day otherwise, every 10 min at night */
let stT=0;const stLoop=async()=>{clearTimeout(stT);await streamsPull();const m=bgMin();stT=setTimeout(stLoop,STREAMS.length||apiLive?15000:m>=420&&m<1320?20000:600000)};
setTimeout(stLoop,300);document.addEventListener("visibilitychange",()=>{if(!document.hidden)stLoop()});

/* decide what Uživo shows; called whenever the list or the plenary state changes */
function streamPick(){if(!plDone)return;const on=streamsOn(),sw=$("#swBtn");
 sw.hidden=on.length<2;$("#swN").textContent=on.length;
 if(!on.length){if(curK!=="sk"&&!(yt&&(pState===1||pState===2||pState===3)))streamSet("sk",true);pickShow(false);liveGate();return}
 const want=store.get(STK),wk=want&&want.startsWith(bgToday()+"|")?want.slice(11):null;
 if(on.length===1){const k=on[0].k;pickShow(false);if(k!==curK&&!(curK==="sk"&&!lv.off&&k!=="sk"&&apiLive!==false))streamSet(k,true);liveGate();return}
 /* two or more: go back to what this viewer picked today; otherwise let them pick */
 if(on.some(s=>s.k===curK)&&(wk===curK||pickedNow)){if(pickOn)pickDraw();liveGate();return}
 if(wk&&on.some(s=>s.k===wk)){streamSet(wk,true);liveGate();return}
 pickShow(true);liveGate()}
let pickedNow=false;
/* switch the player and the chat to another broadcast */
let xStatsIc=null;
function streamSet(k,auto){if(!auto){pickedNow=true;store.set(STK,bgToday()+"|"+k)}
 if(k!==curK){curK=k;pDrop();chatRoom(k==="sk"?"main":k);document.body.classList.toggle("odb",isOdb());curSp=null;
  if(xv==="prof")xView("");
  /* a committee opens on what this sitting is about; the plenary on the tab this viewer left it */
  xsub=isOdb()?"inf":store.get("x-sub")==="psl"?"psl":"stats";xInfTabs();xSub();
  const xb=document.querySelector("[data-x=stats]");if(xb){if(xStatsIc==null)xStatsIc=xb.innerHTML;xb.innerHTML=isOdb()?I_TBL:xStatsIc;xb.setAttribute("aria-label",isOdb()?"Članovi odbora":"Statistika govora")}
  if(isOdb()&&!ODB)odbLoad().then(()=>{renderVstat();renderPanels(true)});renderVstat();renderPanels(true)}
 pickShow(false);liveGate();if(!lv.off||isOdb())pCreate()}

/* the picker: tiles in the player's place. Every tile shows a saved still first (the last good frame of that broadcast, kept
   in the browser for the day), so it is never a black box; the live muted picture fades in over it once a real frame plays, and
   goes back to the still if it freezes. */
let pickHls=[],pickGen=0,pickRun=false;
function pickShow(on){if(on===pickOn&&!on)return;pickOn=on;document.body.classList.toggle("pick",on);$("#vpick").hidden=!on;
 if(on){/* the committee on screen right now: its picture is the freshest still we can have for free */
  if(isOdb()){const mv=document.querySelector(".hlsv");if(mv)snapSave(curK,mv)}
  try{yt&&yt.pauseVideo()}catch(e){}pickDraw()}else{pickStop();if(yt&&(pState===2))try{yt.playVideo()}catch(e){}}
 $("#swBtn").setAttribute("aria-expanded",on)}
function pickStop(){pickGen++;pickRun=false;pickHls.forEach(h=>{try{h.destroy()}catch(e){}});pickHls=[];
 document.querySelectorAll("#vpick .vt.on").forEach(b=>b.classList.remove("on"))}
/* small live pictures only where they cost little: not on a metered or slow connection (there: one frame, then the stream is dropped) */
const pickLive=()=>{const c=navigator.connection;return !(c&&(c.saveData||/(^|-)2g|3g/.test(c.effectiveType||"")))};
/* stills: memory + localStorage `snap-<key>` (one small JPEG per broadcast, only from today) */
const snapMem=new Map();
function snapGet(k){if(snapMem.has(k))return snapMem.get(k);try{const o=JSON.parse(localStorage.getItem("snap-"+k)||"null");if(o&&o.d===bgToday()&&o.u){snapMem.set(k,o.u);return o.u}}catch(e){}return ""}
/* 1 = saved, 0 = no real picture yet (not decoded, or black), -1 = the browser won't let us read it (then there is no still, the live picture alone) */
function snapSave(k,v){try{if(!v||v.readyState<2||!v.videoWidth)return 0;
 const c=document.createElement("canvas");c.width=320;c.height=180;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(v,0,0,320,180);
 const d=x.getImageData(0,0,320,180).data;let s=0,n=0;for(let i=0;i<d.length;i+=388){s+=d[i]+d[i+1]+d[i+2];n+=3}if(s/n<10)return 0;
 const u=c.toDataURL("image/jpeg",.6);snapMem.set(k,u);try{localStorage.setItem("snap-"+k,JSON.stringify({d:bgToday(),u}))}catch(e){}
 document.querySelectorAll(`#vpick .vt[data-k="${CSS.escape(k)}"] .vts`).forEach(i=>i.src=u);return 1}catch(e){return -1}}
function snapClean(keys){try{for(let i=localStorage.length-1;i>=0;i--){const n=localStorage.key(i);if(n&&n.startsWith("snap-")&&!keys.includes(n.slice(5)))localStorage.removeItem(n)}}catch(e){}}
let pickSig="";
function pickDraw(){const on=streamsOn(),box=$("#vpick"),sig=on.map(s=>s.k).join(",")+"|"+curK;
 box.style.setProperty("--n",on.length>3?2:on.length);box.classList.toggle("many",on.length>3);
 if(sig!==pickSig||!box.children.length){pickSig=sig;pickStop();snapClean(on.map(s=>s.k));
  box.innerHTML=on.map(s=>{const u=s.k==="sk"?"":snapGet(s.k);return `<button type="button" class="vt" data-k="${stEsc(s.k)}"${s.k===curK&&pickedNow?' aria-current="true"':""}><span class="vtv">${s.k==="sk"?`<span class="vtp">${pix(23,21,[[11,0,1,3],[10,3,3,1],[9,4,5,1],[8,5,7,1],[7,6,9,2],[5,9,13,1],[3,10,17,1],[1,11,21,1],[2,12,1,7],[4,12,1,7],[6,12,1,7],[8,12,1,7],[14,12,1,7],[16,12,1,7],[18,12,1,7],[20,12,1,7],[10,15,3,4],[1,19,21,1],[0,20,23,1]],"vtpi")}</span>`:`<img class="vts" alt=""${u?` src="${u}"`:""}><video muted playsinline autoplay></video><span class="vtp">${I_TBL}</span>`}<i class="vtl"><i class="sq"></i>Uživo</i><span class="vtm px" data-vm="${stEsc(s.k)}" hidden>${I_CLK}<b></b></span><span class="vtc px" data-vc="${stEsc(s.k)}"></span></span><span class="vtt"><b>${stEsc(stTitle(s))}</b><small>${stEsc(stSub(s))}</small></span></button>`}).join("");
  apply(box)}
 if(!pickRun)pickAttach();
 pickCounts(on);stTick()}
/* start the small live pictures (one after another, so the broadcaster isn't hit by all at once) */
function pickAttach(){pickStop();pickRun=true;const gen=pickGen,on=streamsOn();let i=0;
 document.querySelectorAll("#vpick .vt").forEach(b=>{const s=on.find(x=>x.k===b.dataset.k),v=b.querySelector("video");if(!v||!s||!s.f)return;
  const u=snapGet(s.k),im=b.querySelector(".vts");if(u&&im&&im.getAttribute("src")!==u)im.src=u;
  setTimeout(()=>pickOne(gen,b,v,s,!pickLive(),0),(i++)*350)})}
/* one tile's live picture. Fixes the old "all black": it is retried when the address, the stream or the picture fails, a frozen
   picture goes back to the still instead of staying black, and a picture only fades in once a real (not black) frame is on it. */
function pickOne(gen,b,v,s,once,n){if(gen!==pickGen||!b.isConnected)return;
 let h=null,dead=false,last=-1,still=0,nb=0;const tm=[];
 const H={destroy(){dead=true;tm.forEach(t=>{clearTimeout(t);clearInterval(t)});const x=h;h=null;try{x&&x.destroy()}catch(e){}b.classList.remove("on")}};
 pickHls.push(H);
 const retry=()=>{if(dead)return;H.destroy();pickHls=pickHls.filter(x=>x!==H);if(n<4&&!once)setTimeout(()=>pickOne(gen,b,v,s,once,n+1),2500*(n+1))};
 /* look at the picture: a real frame → save the still and show it live; black → keep the still */
 const look=()=>{if(dead)return;const r=snapSave(s.k,v);
  if(r===1||r===-1){if(!b.classList.contains("on"))b.classList.add("on");if(once&&r===1){H.destroy();pickHls=pickHls.filter(x=>x!==H)}}
  else if(++nb>=8&&once)H.destroy()};
 tm.push(setTimeout(()=>{if(!dead&&!b.classList.contains("on")&&last<0)retry()},12000));/* nothing played in 12 s */
 v.addEventListener("playing",()=>{if(dead)return;last=v.currentTime;tm.push(setTimeout(look,700))},{once:true});
 tm.push(setInterval(()=>{if(dead||document.hidden)return;
  const t=v.currentTime;if(last>=0&&t===last){if(++still>=2)b.classList.remove("on");if(still>=3){retry();return}}else{still=0;last=t>0?t:last}
  look()},6000));
 hlsAttach(v,s.f,true).then(x=>{if(dead){x.destroy();return}h=x;v.play().catch(()=>{})}).catch(()=>retry())}
/* a hidden page or a closed tab doesn't need the pictures */
document.addEventListener("visibilitychange",()=>{if(document.hidden){if(pickRun)pickStop()}else if(pickOn)pickDraw()});
/* how many are watching each one (their chat rooms) */
async function pickCounts(on){try{const j=await (await fetch("/api/chat/count?rooms="+on.map(s=>s.k==="sk"?"main":s.k).join(","))).json();
 on.forEach(s=>{const el=document.querySelector(`[data-vc="${CSS.escape(s.k)}"]`),n=j[s.k==="sk"?"main":s.k];if(el)el.innerHTML=n?`${pix(13,13,[[4,3,5,1],[2,4,2,1],[9,4,2,1],[1,5,1,3],[11,5,1,3],[5,5,3,3],[2,8,2,1],[9,8,2,1],[4,9,5,1]])}${n}`:""})}catch(e){}}
$("#vpick").addEventListener("click",e=>{const b=e.target.closest(".vt");if(!b)return;streamSet(b.dataset.k)});
$("#swBtn").innerHTML=I_SW+'<span class="swn px" id="swN"></span>';
$("#swBtn").onclick=()=>{if(document.body.dataset.tab&&document.body.dataset.tab!=="live")setTab("live");if(pickOn&&streamsOn().some(s=>s.k===curK)&&pickedNow)pickShow(false);else pickShow(true)};
/* a notification opens Uživo on its broadcast: #uzivo/<key> */
{const h=/^#uzivo\/([\w-]{3,40})$/.exec(location.hash);if(h){store.set(STK,bgToday()+"|"+h[1]);pickedNow=true;history.replaceState(null,"","#uzivo")}}

/* the speaker bar while a committee is on: the committee and its chair instead of whoever speaks (the committees'
   picture has no name captions, so nobody is followed) */
function odbBar(){const s=curStream(),bar=$("#nowName").closest(".vbar"),ph=bar.querySelector(".ph");if(!s)return;
 /* the committee's own picture, not a face: next to a live picture a face would read as "speaking now", which we can't know.
    A tap opens the committee's table (same as "više"). */
 $("#nowName").textContent=stTitle(s);$("#nowMeta").textContent=stSub(s);
 ph.innerHTML=isJs(s)?jsTile(s.b):odbIcon(s.b);ph.classList.add("tblph");ph.style.background="";ph.setAttribute("aria-label","Članovi odbora");
 bar.classList.remove("nosp","auto");apply(bar)}

/* the committee's table, as they sit: the chair at the head, the deputy chair next to him, members round the table;
   deputy members on a bench below. Tap a face for the profile. */
function odbTable(id,opt={}){const b=odbBody(id);if(!b)return `<p class="m">${ODB?"":"…"}</p>`;
 const seat=b.m.filter(x=>x[1]!=="zc").map(x=>[mpById(x[0]),x[1]]).filter(x=>x[0]),zam=b.m.filter(x=>x[1]==="zc").map(x=>mpById(x[0])).filter(Boolean);
 const here=opt.here?new Set(opt.here.map(Number)):null;
 const n=seat.length,face=(m,r,st)=>`<button type="button" class="tf${r==="p"?" ch":r==="zp"?" dch":""}${here&&!here.has(Number(m.id))?" away":""}${m.vac?" vac":""}" data-mpid="${m.id}" style="${st};--gc:${SH[m.g]}${m.ph?`;--im:url(/p/${m.id})`:""}" aria-label="${stEsc(m.name)}${m.vac?", "+outTxt(m):""}${r==="p"?", predsednik":r==="zp"?", zamenik predsednika":""}"><span class="tn">${nmV(m,stEsc(m.name.split(" ").slice(-1)[0]))}</span>${r==="p"?`<i class="tcr" aria-hidden="true">${crownSvg(1)}</i>`:""}</button>`;
 /* seats on an ellipse round the table, the chair at the top, then clockwise */
 const pts=seat.map((x,i)=>{const a=-Math.PI/2+i*2*Math.PI/Math.max(n,6);return `left:${(50+44*Math.cos(a)).toFixed(1)}%;top:${(50+40*Math.sin(a)).toFixed(1)}%`});
 return `<div class="otab" role="group" aria-label="${stEsc(b.name)}"><div class="otb"><i class="ott"></i>${seat.map((x,i)=>face(x[0],x[1],pts[i])).join("")}</div>${zam.length&&!opt.noZam?`<div class="ozam"><small>Zamenici članova</small>${zam.map(m=>face(m,"zc","")).join("")}</div>`:""}</div>`}
document.addEventListener("click",e=>{const f=e.target.closest(".otab [data-mpid]");if(!f)return;const m=mpById(f.dataset.mpid);if(!m)return;
 if(f.closest("#xStats"))xView("prof",m);else if(typeof openMp==="function"&&f.closest("#sdet,#hall"))openMp(m,det);else if(typeof showDet==="function"){setTab("sala");openMp(m)}});

/* live time since the broadcast started: in the viewers chip (desktop speaker bar) and bottom left on every picker tile.
   A committee's `since`, the plenary's YouTube actual start from /api/kanal (asked again every minute until it has one;
   forgotten when the broadcast ends) */
let plStart=null,plTry=0;
const stFmt=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),ss=String(s%60).padStart(2,"0");return h?h+":"+String(m).padStart(2,"0")+":"+ss:m+":"+ss};
function stStartOf(k){if(k==="sk"){if(apiLive===true){if(!plStart&&Date.now()-plTry>6e4){plTry=Date.now();fetch("/api/kanal").then(r=>r.json()).then(j=>{const t=j&&j.live&&Date.parse(j.live.start);if(t>0)plStart=t}).catch(()=>{})}return plStart}plStart=null;plTry=0;return null}
 const s=STREAMS.find(x=>x.k===k);return s&&s.since||null}
function stTick(){const tm=$("#stm"),out=$("#sTm"),st=stStartOf(curK);
 const on=!!st&&!document.body.classList.contains("off")&&Date.now()>=st;tm.hidden=!on;if(on)out.textContent=stFmt(Date.now()-st);
 if(pickOn)document.querySelectorAll("#vpick [data-vm]").forEach(el=>{const t=stStartOf(el.dataset.vm),ok=!!t&&Date.now()>=t;el.hidden=!ok;if(ok)el.lastChild.textContent=stFmt(Date.now()-t)})}
setInterval(stTick,1000);
