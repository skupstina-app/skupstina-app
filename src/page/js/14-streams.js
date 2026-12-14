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
const odbName=id=>{const b=odbBody(id);return b?b.name:"Odbor"};
const mpById=id=>mps.find(m=>Number(m.id)===Number(id))||null;
const odbChair=id=>{const b=odbBody(id);const r=b&&b.m.find(x=>x[1]==="p");return r?mpById(r[0]):null};

/* what is on air: the plenary first when it is on, then the committees in the order they started */
function streamsOn(){const L=[];if(apiLive===true)L.push({k:"sk",b:0,n:"Sednica Narodne skupštine",since:null});return L.concat(STREAMS)}
const curStream=()=>curK==="sk"?{k:"sk",b:0}:STREAMS.find(s=>s.k===curK)||null;
const isOdb=()=>curK!=="sk";
const stTitle=s=>s.k==="sk"?"Narodna skupština":odbName(s.b);
const stSub=s=>s.k==="sk"?"Sednica":s.kind==="javno"?"Javno slušanje":ordWord(s.n)?ordWord(s.n)+" sednica":"Sednica";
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
  const xb=document.querySelector("[data-x=stats]");if(xb){if(xStatsIc==null)xStatsIc=xb.innerHTML;xb.innerHTML=isOdb()?I_TBL:xStatsIc;xb.setAttribute("aria-label",isOdb()?"Članovi odbora":"Statistika govora")}
  if(isOdb()&&!ODB)odbLoad().then(()=>{renderVstat();renderPanels(true)});renderVstat();renderPanels(true)}
 pickShow(false);liveGate();if(!lv.off||isOdb())pCreate()}

/* the picker: tiles in the player's place */
let pickHls=[];
function pickShow(on){if(on===pickOn&&!on)return;pickOn=on;document.body.classList.toggle("pick",on);$("#vpick").hidden=!on;
 if(on){try{yt&&yt.pauseVideo()}catch(e){}pickDraw()}else{pickStop();if(yt&&(pState===2))try{yt.playVideo()}catch(e){}}
 $("#swBtn").setAttribute("aria-expanded",on)}
function pickStop(){pickHls.forEach(h=>{try{h.destroy()}catch(e){}});pickHls=[]}
/* small live pictures only where they cost little: not on a metered or slow connection */
const pickLive=()=>{const c=navigator.connection;return !(c&&(c.saveData||/(^|-)2g|3g/.test(c.effectiveType||"")))};
let pickSig="";
function pickDraw(){const on=streamsOn(),box=$("#vpick"),sig=on.map(s=>s.k).join(",")+"|"+curK;
 box.style.setProperty("--n",on.length>3?2:on.length);box.classList.toggle("many",on.length>3);
 if(sig!==pickSig||!box.children.length){pickSig=sig;pickStop();
  box.innerHTML=on.map(s=>`<button type="button" class="vt" data-k="${stEsc(s.k)}"${s.k===curK&&pickedNow?' aria-current="true"':""}><span class="vtv">${s.k==="sk"?`<span class="vtp">${pix(23,21,[[11,0,1,3],[10,3,3,1],[9,4,5,1],[8,5,7,1],[7,6,9,2],[5,9,13,1],[3,10,17,1],[1,11,21,1],[2,12,1,7],[4,12,1,7],[6,12,1,7],[8,12,1,7],[14,12,1,7],[16,12,1,7],[18,12,1,7],[20,12,1,7],[10,15,3,4],[1,19,21,1],[0,20,23,1]],"vtpi")}</span>`:`<video muted playsinline autoplay></video><span class="vtp">${I_TBL}</span>`}<i class="vtl"><i class="sq"></i>Uživo</i><span class="vtc px" data-vc="${stEsc(s.k)}"></span></span><span class="vtt"><b>${stEsc(stTitle(s))}</b><small>${stEsc(stSub(s))}</small></span></button>`).join("");
  apply(box);
  if(pickLive())box.querySelectorAll(".vt").forEach(b=>{const s=on.find(x=>x.k===b.dataset.k),v=b.querySelector("video");if(!v||!s.f)return;
   hlsAttach(v,s.f,true).then(h=>{if(!pickOn){h.destroy();return}pickHls.push(h);v.play().catch(()=>{});v.addEventListener("playing",()=>b.classList.add("on"),{once:true})}).catch(()=>{})})}
 pickCounts(on)}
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
 $("#nowName").textContent=odbName(s.b);$("#nowMeta").textContent=stSub(s);
 ph.innerHTML=odbIcon(s.b);ph.classList.add("tblph");ph.style.background="";ph.setAttribute("aria-label","Članovi odbora");
 bar.classList.remove("nosp","auto");apply(bar)}

/* the committee's table, as they sit: the chair at the head, the deputy chair next to him, members round the table;
   deputy members on a bench below. Tap a face for the profile. */
function odbTable(id,opt={}){const b=odbBody(id);if(!b)return `<p class="m">${ODB?"":"…"}</p>`;
 const seat=b.m.filter(x=>x[1]!=="zc").map(x=>[mpById(x[0]),x[1]]).filter(x=>x[0]),zam=b.m.filter(x=>x[1]==="zc").map(x=>mpById(x[0])).filter(Boolean);
 const here=opt.here?new Set(opt.here.map(Number)):null;
 const n=seat.length,face=(m,r,st)=>`<button type="button" class="tf${r==="p"?" ch":r==="zp"?" dch":""}${here&&!here.has(Number(m.id))?" away":""}" data-mpid="${m.id}" style="${st};--gc:${SH[m.g]}${m.ph?`;--im:url(/p/${m.id})`:""}" aria-label="${stEsc(m.name)}${r==="p"?", predsednik":r==="zp"?", zamenik predsednika":""}"><span class="tn">${stEsc(m.name.split(" ").slice(-1)[0])}</span></button>${r==="p"?`<i class="tcr" style="${st}" aria-hidden="true">${crownSvg(1)}</i>`:""}`;
 /* seats on an ellipse round the table, the chair at the top, then clockwise */
 const pts=seat.map((x,i)=>{const a=-Math.PI/2+i*2*Math.PI/Math.max(n,6);return `left:${(50+44*Math.cos(a)).toFixed(1)}%;top:${(50+40*Math.sin(a)).toFixed(1)}%`});
 return `<div class="otab" role="group" aria-label="${stEsc(b.name)}"><div class="otb"><i class="ott"></i>${seat.map((x,i)=>face(x[0],x[1],pts[i])).join("")}</div>${zam.length&&!opt.noZam?`<div class="ozam"><small>Zamenici članova</small>${zam.map(m=>face(m,"zc","")).join("")}</div>`:""}</div>`}
document.addEventListener("click",e=>{const f=e.target.closest(".otab [data-mpid]");if(!f)return;const m=mpById(f.dataset.mpid);if(!m)return;
 if(f.closest("#xStats"))xView("prof",m);else if(typeof openMp==="function"&&f.closest("#sdet,#hall"))openMp(m,det);else if(typeof showDet==="function"){setTab("sala");openMp(m)}});

/* live time since the broadcast started, in the viewers chip (desktop speaker bar): a committee's `since`, the plenary's YouTube
   actual start from /api/kanal (asked again every minute until it has one; forgotten when the broadcast ends) */
{let plStart=null,plTry=0;const tm=$("#stm"),out=$("#sTm");
 const fmt=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),ss=String(s%60).padStart(2,"0");return h?h+":"+String(m).padStart(2,"0")+":"+ss:m+":"+ss};
 const tick=()=>{let st=null;if(curK==="sk"){if(apiLive===true){st=plStart;if(!st&&Date.now()-plTry>6e4){plTry=Date.now();fetch("/api/kanal").then(r=>r.json()).then(j=>{const t=j&&j.live&&Date.parse(j.live.start);if(t>0)plStart=t}).catch(()=>{})}}else{plStart=null;plTry=0}}
  else{const s=curStream();st=s&&s.since||null}
  const on=!!st&&!document.body.classList.contains("off")&&Date.now()>=st;tm.hidden=!on;if(on)out.textContent=fmt(Date.now()-st)};
 setInterval(tick,1000)}
