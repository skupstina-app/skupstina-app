/* Offline (body.off): the reader has said "not live" for a while (lv, 72-mute-engine). The video goes and YouTube is not
   loaded at all (no "offline" picture, no wasted data); one line says when the next sitting is, with the bell. A viewer
   still playing (paused, rewound) is never cut off. Back to live: the player starts again, no reload. */
let pInView=false,wasOff=false,nextAt=0;
function liveGate(){const off=lv.off&&stTried&&!STREAMS.length&&!(yt&&(pState===1||pState===2||pState===3));
 if(off!==document.body.classList.contains("off")){document.body.classList.toggle("off",off);
  if(off){wasOff=true;pDrop()}}
 if(off&&Date.now()-nextAt>6e5)nextLine();
 if(apiLive&&wasOff){wasOff=false;obavesti("live","Skupština app","Sednica je počela.")}
 if(!off&&pInView&&!pickOn&&(curK==="sk"?!lv.off||yt:true))pCreate()}
/* a finished stream's player is dropped, so the next broadcast starts in a fresh one */
function pDrop(){try{yt&&yt.destroy()}catch(e){}yt=null;ytReady=false;pStarted=false;pState=-1;pDelay=0;pDelayAt=Date.now();pEdge=null;pLast=null;pHold=null;pSeek=null;pDrag=false;pRng=null;/* a new stream starts at live, with nothing left over from the last one */PV.classList.remove("ready");PV.querySelector("#ytp")?.remove()}
/* "Sledeća sednica: ponedeljak u 13:00 ▾": the Assembly's calendar (/api/najave: plenary and committee sittings, the next two
   weeks), else YouTube's next scheduled plenary stream (/api/next). The line opens the list; each sitting has its own bell
   (a push when that sitting goes on air) and its agenda under it. */
let NAJ=[],NXL=[],nxAll=false;const DESK=matchMedia("(min-width:761px)");
const I_NXC=pix(13,13,[[1,4,2,1],[10,4,2,1],[2,5,2,1],[9,5,2,1],[3,6,2,1],[8,6,2,1],[4,7,2,1],[7,7,2,1],[5,8,3,1]],"mi nxc"),
 I_OK=pix(11,11,[[9,2,2,1],[8,3,2,1],[7,4,2,1],[0,5,2,1],[6,5,2,1],[1,6,2,1],[5,6,2,1],[2,7,4,1],[3,8,2,1]],"mi nxok");
/* the list: the calendar's sittings (committees and the plenary) by date; the plenary also from YouTube's scheduled stream
   (/api/next), which confirms it: a plenary row on that day gets a tick, and one the calendar lacks is added. With no dated
   plenary sitting the plenary still gets a row of its own (first), so its bell has a place now that the side bell goes. */
/* the plenary: no committee, and not a hearing whose organiser is not known yet */
const nxPl=x=>!x.b&&!isJs({kind:x.k});
async function nextLine(){nextAt=Date.now();const el=$("#voffT");let at=null;
 try{const [a,b]=await Promise.all([fetch("/api/najave").then(r=>r.json()).catch(()=>null),fetch("/api/next").then(r=>r.json()).catch(()=>null)]);NAJ=(a&&a.items)||[];at=b&&b.at}catch(e){}
 const z={timeZone:"Europe/Belgrade"},L=NAJ.map(x=>({...x}));
 if(at&&Date.parse(at)>Date.now()-3*36e5){const t=new Date(at),d=t.toLocaleDateString("en-CA",z),hm=t.toLocaleTimeString("en-GB",{...z,hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  const p=L.find(x=>nxPl(x)&&x.d===d);if(p){p.ok=1;p.t=p.t||hm}else{L.push({id:"yt",d,t:hm,ok:1});L.sort((x,y)=>(x.d+(x.t||"")<y.d+(y.t||"")?-1:1))}}
 if(L.length&&!L.some(nxPl))L.unshift({id:"sk",d:null});
 if(DESK.matches&&!ODB)await odbLoad();L.forEach(x=>{if(isJs({kind:x.k}))x.a=x.tp?[x.tp]:null});NXL=L;const n=L.filter(x=>x.d).length;
 el.innerHTML=n&&!DESK.matches?`<span>${n>1?"Sledeće sednice":"Sledeća sednica"}</span>${I_NXC}`:"<span>Sednica trenutno nije u toku</span>";
 el.disabled=!n||DESK.matches;el.classList.toggle("has",n>0&&!DESK.matches);el.closest(".voffl").classList.toggle("lst",n>0);apply(el);if(!$("#nxMenu").hidden)nxDraw();offNext()}
const WD=["ned","pon","uto","sre","čet","pet","sub"],MS=["jan","feb","mar","apr","maj","jun","jul","avg","sep","okt","nov","dec"];
/* a sitting's picture: the building for the plenary (it stands out), the committee's own pixel picture for the rest */
const sesIcon=b=>b?`<span class="sti">${odbIcon(b)}</span>`:`<span class="sti sk">${($(".nav .mark")||{outerHTML:""}).outerHTML}</span>`;
function nxRow(x,ic){const T=obavTopics(),d=x.d&&new Date(x.d+"T12:00:00Z"),on=!nxPl(x)?T.includes("e:"+x.id)||T.includes("o:"+x.b)||T.includes("o:*"):obavOn("live"),a=x.a&&x.a.length;
  const sub=x.d?[x.t?(x.ok?`<span class="nxy">${I_OK}${x.t}</span>`:x.t):"",isJs({kind:x.k})?(x.b?odbName(x.b):""):a?a+" "+(a===1?"tačka":a<5?"tačke":"tačaka"):""].filter(Boolean).join(" · "):"Datum još nije objavljen";
  return `<li${ic?' class="offc"':""}><div class="nxr">${ic?(isJs({kind:x.k})?`<span class="sti">${jsTile(x.b)}</span>`:sesIcon(x.b)):""}<span class="nxd" aria-hidden="true">${d?`<small>${{0:"danas","-1":"sutra"}[kadaN(x.d)]||WD[d.getUTCDay()]}</small><b class="px">${d.getUTCDate()}.</b>`:"<b class=\"px\">–</b>"}</span><button type="button" class="nxt" data-nxa="${stEsc(x.id)}"${a?' aria-expanded="false"':" disabled"}${x.ok?' title="Prenos je zakazan"':""}>${ic?"<span class=\"orw\">":""}<b>${stEsc(isJs({kind:x.k})?"Javno slušanje":x.b?odbName(x.b):"Sednica Narodne skupštine")}</b><small>${sub}</small>${ic?"</span>"+(a?I_NXC:""):""}</button><button type="button" class="bell sm" data-nxb="${stEsc(x.id)}" aria-pressed="${!!on}" aria-label="Obavesti me kad počne">${I_BELL.replace('class="mi"','class="mi bo"')}${I_BELLF.replace('class="mi"','class="mi bf"')}</button></div>${a?`<ol class="nxa" hidden>${x.a.map(t=>`<li>${stEsc(t)}</li>`).join("")}</ol>`:""}</li>`}
function nxDraw(){const box=$("#nxMenu"),more=NXL.length-3;
 box.innerHTML=`<ol>${(nxAll?NXL:NXL.slice(0,3)).map(x=>nxRow(x)).join("")}</ol>${more>0?`<button type="button" class="nxmore" data-nxm aria-expanded="${nxAll}" aria-label="${nxAll?"Prikaži manje":"Prikaži sve"}">${nxAll?"":`<small class="px">+${more}</small>`}${I_NXC}</button>`:""}`;
 apply(box);offNext()}
/* desktop: nothing is hidden behind the arrow; every coming sitting is listed on the stage, with its picture */
function offNext(){const box=$("#offNext");if(!DESK.matches||!NXL.length){box.hidden=true;return}box.hidden=false;
 let day="";const dh=d=>{const t=new Date(d+"T12:00:00Z"),w=AR_WDL[t.getUTCDay()];const r=kada(d,{rel:1,max:13});return `${w}, ${t.getUTCDate()}. ${AR_MON[t.getUTCMonth()]}`+(r?`<span class="kd">${r}</span>`:"")};
 box.innerHTML=`<h3>Naredne sednice</h3><ol class="offl">${NXL.map(x=>{const h=x.d&&x.d!==day?`<li class="offd">${dh(day=x.d)}</li>`:"";return h+nxRow(x,1)}).join("")}</ol>`;apply(box)}
$("#voffT").onclick=async()=>{const m=$("#nxMenu"),open=m.hidden;if(open){nxAll=false;if(!ODB)await odbLoad();nxDraw()}m.hidden=!open;$("#voffT").setAttribute("aria-expanded",open)};
/* closes on a click anywhere else; the path is taken when the click happens, because a bell redraws the list under it */
document.addEventListener("click",e=>{const m=$("#nxMenu");if(m.hidden)return;const P=e.composedPath();if(P.includes(m)||P.includes($("#voffT")))return;m.hidden=true;$("#voffT").setAttribute("aria-expanded","false")});
const nxClick=async e=>{const a=e.target.closest("[data-nxa]");if(a&&!a.disabled){const ol=a.closest("li").querySelector(".nxa");ol.hidden=!ol.hidden;a.setAttribute("aria-expanded",!ol.hidden);return}
 if(e.target.closest("[data-nxm]")){nxAll=!nxAll;nxDraw();return}
 const b=e.target.closest("[data-nxb]");if(!b)return;const x=NXL.find(n=>n.id===b.dataset.nxb);if(!x)return;
 if(nxPl(x)){await obavSet("live",!obavOn("live"))}else await obavTopic("e:"+x.id,b.getAttribute("aria-pressed")!=="true");nxDraw()};
$("#nxMenu").addEventListener("click",nxClick);$("#offNext").addEventListener("click",nxClick);
function nextWhen(at){const z={timeZone:"Europe/Belgrade"},t=new Date(at),day=x=>Date.parse(x.toLocaleDateString("en-CA",z));
 const d=Math.round((day(t)-day(new Date()))/864e5),hm=t.toLocaleTimeString("en-GB",{...z,hour:"numeric",minute:"2-digit",hourCycle:"h23"});
 const wd=t.toLocaleDateString("sr-Latn-RS",{...z,weekday:"long"});
 return (d===0?"danas":d===1?"sutra":d===2?"prekosutra":d<7?wd:wd+" "+t.toLocaleDateString("sr-Latn-RS",{...z,day:"numeric",month:"long"}))+" u "+hm}
function pCreate(){if(yt||PV.querySelector("#ytp"))return;const d=document.createElement("div");d.id="ytp";PV.prepend(d);
 /* a committee: the broadcaster's stream in our own <video> (75-hls.js), the same controls */
 if(curK!=="sk"){const s=curStream();if(!s||!s.f){d.remove();return}
  yt=hlsPlayer("ytp",s.f,{onReady:()=>{ytReady=true;try{yt.setVolume(vol);yt.mute();yt.playVideo()}catch(e){}
   if(store.get("zvuk")!=="0"&&vol>0){userMuted=false;applyAudio();pWatchSound()}else applyAudio()},onStateChange:e=>{if(e.data===1)pStarted=true;syncCtl()}},s.k);return}
 const go=()=>{if(yt||curK!=="sk"||!d.isConnected)return;/* the YouTube script loads late: by then a committee may own the player box */
 yt=new YT.Player(d,{host:"https://www.youtube-nocookie.com",width:"100%",height:"100%",videoId:"live_stream",
  playerVars:{channel:CH,autoplay:1,mute:1,playsinline:1,controls:0,fs:0,disablekb:1,modestbranding:1,rel:0,iv_load_policy:3,origin:location.origin},
  events:{onReady:()=>{ytReady=true;try{yt.setVolume(vol);yt.mute();yt.playVideo()}catch(e){}
   /* start with sound unless the viewer turned it off; if the browser blocks sound before a click, play muted and turn sound on at the first click, tap or key on the page */
   if(store.get("zvuk")!=="0"&&vol>0){userMuted=false;applyAudio();pWatchSound()}else applyAudio()},
   onStateChange:e=>{if(e.data===1)pStarted=true;syncCtl()}}})};
 if(window.YT&&YT.Player)go();else{window.onYouTubeIframeAPIReady=go;const sc=document.createElement("script");sc.src="https://www.youtube.com/iframe_api";document.head.appendChild(sc)}}
new IntersectionObserver((e,o)=>{if(e[0].isIntersecting){o.disconnect();pInView=true;if(!lv.off||isOdb())pCreate()}},{rootMargin:"300px"}).observe(PV);
setTimeout(()=>{const r=PV.getBoundingClientRect();if(r.bottom>-300&&r.top<innerHeight+300){pInView=true;if(!lv.off||isOdb())pCreate()}},1500);
PC.pp.innerHTML=P_PLAY;syncCtl();
/* v1: what's live now */
if(V1){$("#heroLead").textContent="Pratite sednice uživo i upoznajte svih 250 narodnih poslanika.";$("#heroAlt").href="#sala";$("#heroAlt").textContent="Poslanici";
 $("#salaNote").textContent="Podaci: parlament.gov.rs. Raspored je približan: sala ima 8 sektora i 6 redova; predsedništvo gore (predsednik, generalna sekretarka i šest potpredsednika), Studentska lista sa leve strane predsedništva, Srbija pobeđuje sa desne, manjinske liste u sredini.";setTab("live")}
{const f=$("#cform"),st=$("#cstat");if(f)f.addEventListener("submit",async e=>{e.preventDefault();const b=f.querySelector("button[type=submit]");b.disabled=true;st.textContent="Šaljem…";apply(st);
 try{const r=await fetch("/api/contact",{method:"POST",body:new FormData(f)});const j=await r.json();st.textContent=j.ok?"Hvala, poruka je poslata.":j.err==="limit"?"Previše poruka danas, pokušajte sutra.":"Poruka nije poslata. Proverite tekst.";if(j.ok)f.reset()}catch(err){st.textContent="Poruka nije poslata. Pokušaj ponovo."}
 apply(st);b.disabled=false})}
