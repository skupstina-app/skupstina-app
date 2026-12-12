/* Pretraga: everything said at the plenary sittings (GET /api/trazi?q=, src/trazi.mjs), in Arhiva's own search box.
   A query of 3+ letters (Skupština) lists the speeches that say it, newest day first, grouped by day (a day's heading
   opens that day); the number of mentions sits in the box (#arQn). A hit opens the mini player (#mini) at that moment,
   3 s before; its expand button opens the day's full recording at the same second.
   One bell next to the box (#arFb) is everything about following: its menu (#arFm) has "Prati „<typed word>“" on top while
   something is typed (follows it as typed, localStorage ar-fol, at most 10, and turns on its notification: push topic
   "w:<word in lower case>", 77-obav.js), then every followed word (tap = search it, a switch for its notification, × = stop).
   The bell is filled when the typed word is followed.
   New: a day added to the archive that says a followed word → a teal dot on that bell and on the Arhiva tab until the word
   is opened (ar-fol-seen: newest day seen per word); the menu shows +N next to the word. Podešavanja → Obaveštenja →
   Praćene reči has the same switches (#obRec). Push links #trazi/<word> open the search.
   State is var: arList (65-arhiva) may run before this part of the script. */
var trCache=new Map(),trTmr=0,trFol=[],trSeen={},trNew={};
try{trFol=JSON.parse(store.get("ar-fol")||"[]")||[]}catch(e){trFol=[]}
try{trSeen=JSON.parse(store.get("ar-fol-seen")||"{}")||{}}catch(e){trSeen={}}
/* a followed word as typed ("Novi Sad"); compared and sent in lower case */
const trDisp=q=>String(q||"").replace(/[^\p{L}\p{N} ]/gu," ").replace(/\s+/g," ").trim().slice(0,40),trKey=q=>trDisp(q).toLowerCase();
const trHas=q=>(trFol||[]).some(w=>w.toLowerCase()===q);
const trBell=w=>{try{return obavTopics().includes("w:"+w.toLowerCase())}catch(e){return false}};
const trTop=()=>arDays&&arDays.length?arDays[0].date:"";
function trOn(){return arKind==="sk"&&sfold($("#arQ").value).replace(/[^a-z0-9]/g,"").length>=3}
function trUI(){if(!trCache)return;const on=trOn(),q=trKey($("#arQ").value),F=trFol||[];
 /* while searching, the list / calendar switch has nothing to switch: the box takes its room */
 $("#arVw").style.display=on?"none":"";
 const r=trCache.get(q),n=$("#arQn");n.textContent=on&&r&&!r.err?r.n:"";n.hidden=!n.textContent;
 $("#arFb").hidden=arKind!=="sk";$("#arFb").setAttribute("aria-pressed",on&&trHas(q));
 const any=F.some(w=>trNew[w.toLowerCase()]>0);$("#arFb .trd").hidden=!any;
 $$('.tabbar [data-tab=arhiva],.dtabs [data-tab=arhiva]').forEach(b=>{let d=b.querySelector(".trd");if(!d&&any){d=document.createElement("i");d.className="trd";b.appendChild(d)}if(d)d.hidden=!any});
 if(!$("#arFm").hidden)trMenuDraw();
 trObRows()}

async function trGet(q){if(trCache.has(q)&&trCache.get(q))return trCache.get(q);
 const r=await fetch("/api/trazi?q="+encodeURIComponent(q));if(!r.ok)throw 0;const j=await r.json();trCache.set(q,j);return j}
async function trFetch(q){if(trCache.has(q))return;trCache.set(q,null);
 try{await trGet(q)}catch(e){trCache.set(q,{err:1})}
 if(trKey($("#arQ").value)===q)arList();else trUI()}

/* unread: mentions of a followed word in days newer than the newest day seen for it */
const trSaveSeen=()=>store.set("ar-fol-seen",JSON.stringify(trSeen));
async function trCheckNew(){const top=trTop();if(!top)return;let ch=false;
 for(const w of trFol||[]){const k=w.toLowerCase();if(!trSeen[k]){trSeen[k]=top;ch=true;continue}
  if(top<=trSeen[k]){trNew[k]=0;continue}
  try{const r=await trGet(k);trNew[k]=r.hits.filter(h=>h.d>trSeen[k]).reduce((a,h)=>a+h.c,0)}catch(e){}}
 if(ch)trSaveSeen();trUI()}
function trMarkSeen(q){if(!trHas(q))return;const top=trTop();if(!top)return;trSeen[q]=top;trNew[q]=0;trSaveSeen()}
{const iv=setInterval(()=>{if(typeof arDays!=="undefined"&&arDays){clearInterval(iv);trCheckNew()}},700)}

const trEsc=s=>arEsc(s).replace(/>/g,"&gt;");
const trPh=(m,h)=>m?`<span class="sph" aria-hidden="true" style="--gc:${SH[m.g]}${m.ph?`;background-image:url(/p/${m.id})`:""}"></span>`:`<span class="sph nph" aria-hidden="true">${h&&h.ch?AI.bld:AI.mp}</span>`;
const trName=h=>{const m=arMp(h.mp);return m?m.name:h.nm||"Predsedavajući"};
function trList(){const box=$("#arDays"),q=trKey($("#arQ").value);$("#arQx").hidden=false;
 if(!trCache.has(q)){box.innerHTML=skRows(5,76);clearTimeout(trTmr);trTmr=setTimeout(()=>trFetch(q),220);return}
 const r=trCache.get(q);
 if(!r){trUI();box.innerHTML=skRows(5,76);return}
 if(r.err){trUI();failBox(box,()=>{trCache.delete(q);arList()});return}
 trMarkSeen(q);trUI();
 if(!r.hits.length){box.innerHTML='<p class="ar-none">Nije pomenuto.</p>';return}
 let html="",day="";
 r.hits.forEach((h,k)=>{
  if(h.d!==day){if(day)html+="</ol>";day=h.d;const d=(arDays||[]).find(x=>x.date===h.d)||{date:h.d,ses:""};
   html+=`<div class="ar-mon tr-d"><a href="#arhiva" data-trd="${arEsc(h.d)}">${arTitle(d)}${d.ses?" · "+arEsc(d.ses):""}</a></div><ol class="tr-l">`}
  const m=arMp(h.mp);
  html+=`<li><button type="button" data-trh="${k}">${trPh(m,h)}<span class="tr-c"><span class="tr-w"><b>${arEsc(trName(h))}</b>${h.c>1?`<span class="tr-n px">${h.c}×</span>`:""}<span class="tr-k px">${arEsc(h.k||"")}</span></span><span class="tr-s">${trEsc(h.s[0])} <mark>${trEsc(h.s[1])}</mark> ${trEsc(h.s[2])}</span></span></button></li>`});
 box.innerHTML=html+"</ol>"+(r.k>r.hits.length?`<p class="ar-none">${r.hits.length} od ${r.k}</p>`:"");apply(box)}

$("#arDays").addEventListener("click",e=>{const a=e.target.closest("[data-trd]");if(a){e.preventDefault();const d=(arDays||[]).find(x=>x.date===a.dataset.trd);if(d)arOpen(d);return}
 const b=e.target.closest("[data-trh]");if(!b)return;const r=trCache.get(trKey($("#arQ").value));if(r&&r.hits)miOpen(r.hits[+b.dataset.trh])});

/* follow / unfollow (newest first, at most 10); following turns the word's notification on, unfollowing off */
async function trFollow(disp,on){const w=disp.toLowerCase();let drop=null;
 if(on){if(trHas(w))return;trFol=[disp,...trFol];if(trFol.length>10)drop=trFol.pop().toLowerCase();trSeen[w]=trTop();trSaveSeen()}
 else{trFol=trFol.filter(x=>x.toLowerCase()!==w);delete trSeen[w];delete trNew[w];trSaveSeen()}
 store.set("ar-fol",JSON.stringify(trFol));trUI();
 if(!nOk)return;
 if(drop)await obavTopic("w:"+drop,false);
 await obavTopic("w:"+w,on);trUI()}

/* the bell's menu: every followed word — tap it to search, a switch for its notification, × to stop following */
function trMenuDraw(){const m=$("#arFm"),F=trFol||[];
 const q=trOn()?trDisp($("#arQ").value):"",fq=q&&trHas(q.toLowerCase()),bell=$("#arFb svg").outerHTML;
 m.innerHTML=(q?`<button type="button" class="ar-ff${fq?" on":""}" data-ff="${arEsc(q)}" aria-pressed="${fq}">${bell}<span>${fq?"Pratiš":"Prati"} „${arEsc(q)}“</span></button>${F.length?"<hr>":""}`:"")
  +(F.length?`<h4>Praćene reči</h4>`:q?"":`<p class="ar-f0">Ukucaj reč i prati je.</p>`)+F.map(w=>{const k=w.toLowerCase(),n=trNew[k]||0;
  return `<div class="ar-fr"><button type="button" class="ar-fw" data-fq="${arEsc(w)}"><b>${arEsc(w)}</b>${n?`<span class="px">+${n}</span>`:""}</button>${nOk?`<button type="button" class="ar-fn" role="switch" aria-checked="${trBell(w)}" aria-label="Obaveštenja: ${arEsc(w)}" data-fn="${arEsc(w)}"><i class="obsw" aria-hidden="true"></i></button>`:""}<button type="button" class="ar-fx" aria-label="Ne prati: ${arEsc(w)}" data-fx="${arEsc(w)}"><svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="2" y="2" width="2" height="2"/><rect x="9" y="2" width="2" height="2"/><rect x="4" y="4" width="2" height="1"/><rect x="7" y="4" width="2" height="1"/><rect x="5" y="5" width="3" height="3"/><rect x="4" y="8" width="2" height="1"/><rect x="7" y="8" width="2" height="1"/><rect x="2" y="9" width="2" height="2"/><rect x="9" y="9" width="2" height="2"/></svg></button></div>`}).join("");apply(m)}
function trMenu(open){const m=$("#arFm");if(!m)return;m.hidden=!open;$("#arFb").setAttribute("aria-expanded",open);if(open){$("#arOm").hidden=true;trMenuDraw()}}
$("#arFb").onclick=e=>{e.stopPropagation();trMenu($("#arFm").hidden)};
$("#arFm").addEventListener("click",async e=>{e.stopPropagation();const f=e.target.closest("[data-ff]"),q=e.target.closest("[data-fq]"),n=e.target.closest("[data-fn]"),x=e.target.closest("[data-fx]");
 if(f){const w=f.dataset.ff;await trFollow(w,!trHas(w.toLowerCase()));trMenuDraw();return}
 if(q){trMenu(false);$("#arQ").value=q.dataset.fq;arList();return}
 if(n){await obavTopic("w:"+n.dataset.fn.toLowerCase(),n.getAttribute("aria-checked")!=="true");trUI();return}
 if(x){await trFollow(x.dataset.fx,false);trMenuDraw()}});
document.addEventListener("click",e=>{const m=$("#arFm");if(m&&!m.hidden&&!e.composedPath().includes(m))trMenu(false)});

/* Podešavanja → Obaveštenja → Praćene reči: one switch per followed word (its notification; the word stays followed) */
function trObRows(){const row=$("#obRecRow");if(!row)return;const F=trFol||[];row.hidden=!F.length||!nOk;
 const T=F.filter(trBell).length;$("#obRecN").textContent=F.length?`${T}/${F.length}`:"";
 const ol=$("#obRec");if(ol.hidden)return;
 ol.innerHTML=F.map(w=>`<button type="button" class="rowlink" role="switch" aria-checked="${trBell(w)}" data-obw="${arEsc(w)}"><span>${arEsc(w)}</span><i class="obsw" aria-hidden="true"></i></button>`).join("");apply(ol)}
if($("#obRecRow")){$("#obRecRow").onclick=()=>{const ol=$("#obRec"),open=ol.hidden;ol.hidden=!open;$("#obRecRow").setAttribute("aria-expanded",open);trObRows()};
 $("#obRec").addEventListener("click",async e=>{const b=e.target.closest("[data-obw]");if(!b||!nOk)return;await obavTopic("w:"+b.dataset.obw.toLowerCase(),b.getAttribute("aria-checked")!=="true");trUI()});
 $("#pobav")&&$("#pobav").addEventListener("click",()=>trObRows())}

/* mini player: drops in from the top over the screen; × or a swipe up closes it */
var miP=null,miReady=false,miHit=null,miDoc=null,miPart=null,miDocs=new Map(),miWant=null;
const MINI=$("#mini");$("#miBig").innerHTML=AI.play;
async function miDay(d){if(!miDocs.has(d)){const r=await fetch("/api/arhiva/day?d="+encodeURIComponent(d));const j=await r.json();if(j.error)throw j.error;miDocs.set(d,j)}return miDocs.get(d)}
async function miOpen(h){if(!h)return;miHit=h;const m=arMp(h.mp),d=(arDays||[]).find(x=>x.date===h.d)||{date:h.d};
 $("#miPh").outerHTML=trPh(m,h).replace('class="sph','id="miPh" class="sph');
 $("#miName").textContent=trName(h);const dt=arDate(h.d);$("#miMeta").textContent=[`${dt.getUTCDate()}. ${AR_MON[dt.getUTCMonth()].slice(0,3)}`,h.k].filter(Boolean).join(" · ");$("#miErr").hidden=true;
 apply($("#miBar"));
 MINI.hidden=false;requestAnimationFrame(()=>requestAnimationFrame(()=>MINI.classList.add("on")));
 arPause();try{if(ytReady)yt.pauseVideo()}catch(e){}
 let D;try{D=await miDay(h.d)}catch(e){$("#miErr").hidden=false;return}
 if(miHit!==h)return;miDoc=D;
 const t=Math.max(0,h.at-3),P=D.parts||[];let i=0;P.forEach((p,k)=>{if(p.at<=t+.01)i=k});const p=P[i];
 if(!p){$("#miErr").hidden=false;return}
 miPart=p;const vt=p.s0+Math.max(0,t-p.at);miLoad(p.v,vt)}
function miLoad(v,vt){
 if(arIsMp4(v)){try{miP&&miP.destroy()}catch(e){}miP=null;miReady=false;miReset();
  miP=mp4Player("miYt",v,vt,{onReady:()=>{miReady=true;miP.playVideo()},onStateChange:e=>miState(e.data)});return}
 if(miP&&!miP.mp4&&miReady){try{miP.loadVideoById({videoId:v,startSeconds:vt})}catch(e){}return}
 if(miP&&miP.mp4){try{miP.destroy()}catch(e){}miP=null;miReset()}
 miWant=[v,vt];if(miP)return;
 const go=()=>{miP=new YT.Player("miYt",{host:"https://www.youtube-nocookie.com",width:"100%",height:"100%",videoId:v,
  playerVars:{start:Math.floor(vt),autoplay:1,controls:0,disablekb:1,fs:0,rel:0,modestbranding:1,playsinline:1,iv_load_policy:3},
  events:{onReady:e=>{miReady=true;const [w,s]=miWant;if(w!==v)e.target.loadVideoById({videoId:w,startSeconds:s});else{e.target.seekTo(s,true);e.target.playVideo()}},
   onStateChange:e=>miState(e.data),onError:()=>{$("#miErr").hidden=false}}})};
 if(window.YT&&YT.Player)go();else{if(!document.querySelector('script[src*="youtube.com/iframe_api"]')){const sc=document.createElement("script");sc.src="https://www.youtube.com/iframe_api";document.head.appendChild(sc)}
  const w=setInterval(()=>{if(window.YT&&YT.Player){clearInterval(w);go()}},250)}}
function miReset(){const o=$("#miYt");if(o)o.remove();const d=document.createElement("div");d.id="miYt";$("#miVid").prepend(d)}
const miState=s=>$("#miVid").classList.toggle("on",s===1||s===3);
const miToggle=()=>{try{const s=miP.getPlayerState();s===1||s===3?miP.pauseVideo():miP.playVideo()}catch(e){}};
$("#miSh").onclick=miToggle;$("#miBig").onclick=miToggle;
/* the day second now playing (falls back to the hit) */
function miNow(){const h=miHit,p=miPart;if(!p||!miP||!miReady)return h?Math.max(0,h.at-3):0;try{return p.at+Math.max(0,(miP.getCurrentTime()||0)-p.s0)}catch(e){return Math.max(0,h.at-3)}}
function miClose(){if(MINI.hidden)return;MINI.classList.remove("on");try{miP&&miReady&&miP.pauseVideo()}catch(e){}miHit=null;setTimeout(()=>{if(!miHit)MINI.hidden=true},230)}
$("#miX").onclick=miClose;
addEventListener("keydown",e=>{if(e.key==="Escape"&&!MINI.hidden)miClose()});
/* swipe up on the bar (or the picture's edge) closes it */
{let y0=null;MINI.addEventListener("touchstart",e=>{y0=e.touches[0].clientY},{passive:true});
 MINI.addEventListener("touchmove",e=>{if(y0==null)return;const dy=e.touches[0].clientY-y0;if(dy<0)MINI.style.transform=`translateY(${dy}px)`},{passive:true});
 MINI.addEventListener("touchend",e=>{if(y0==null)return;const dy=(e.changedTouches[0]||{}).clientY-y0;y0=null;MINI.style.transform="";if(dy<-50)miClose()})}
/* expand: the day in Arhiva's own player, at the second the mini player is on */
$("#miGo").onclick=()=>{const h=miHit,D=miDoc;if(!h)return;const t=miNow();miClose();
 const d=(arDays||[]).find(x=>x.date===h.d);if(!d)return;setTab("arhiva");
 if(D&&D.date===h.d){arDay=d;arAll=false;arTab="pre";arFilt="sve";arPosMp=null;arDoc=JSON.parse(JSON.stringify(D));arErr=false;arPrep();arView("day",true);arRenderDay();arList();arPotvrde();arPlay(null,t)}
 else{arOpen(d);const w=setInterval(()=>{if(arDay!==d){clearInterval(w);return}if(arDoc){clearInterval(w);arPlay(null,t)}},150)}};

/* #trazi/<word> (push notifications): open the search */
setTimeout(()=>{const h=/^#trazi\/(.+)$/.exec(location.hash);if(!h)return;let q="";try{q=decodeURIComponent(h[1])}catch(e){return}
 history.replaceState(null,"",location.pathname+location.search);if(arKind!=="sk")arKindSet("sk");setTab("arhiva");$("#arQ").value=q;arList()},0);
