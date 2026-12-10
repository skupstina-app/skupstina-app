/* Offline (body.off): the reader has said "not live" for a while (lv, 72-mute-engine). The video goes and YouTube is not
   loaded at all (no "offline" picture, no wasted data); one line says when the next sitting is, with the bell. A viewer
   still playing (paused, rewound) is never cut off. Back to live: the player starts again, no reload. */
let pInView=false,wasOff=false,nextAt=0;
function liveGate(){const off=lv.off&&!STREAMS.length&&!(yt&&(pState===1||pState===2||pState===3));
 if(off!==document.body.classList.contains("off")){document.body.classList.toggle("off",off);
  if(off){wasOff=true;pDrop()}}
 if(off&&Date.now()-nextAt>6e5)nextLine();
 if(apiLive&&wasOff){wasOff=false;obavesti("live","Saziv skupštine kreće","Sednica je počela. Gledaj uživo.")}
 if(!off&&pInView&&!pickOn&&(curK==="sk"?!lv.off||yt:true))pCreate()}
/* a finished stream's player is dropped, so the next broadcast starts in a fresh one */
function pDrop(){try{yt&&yt.destroy()}catch(e){}yt=null;ytReady=false;pStarted=false;pState=-1;PV.classList.remove("ready");PV.querySelector("#ytp")?.remove()}
/* "Sledeća sednica: ponedeljak u 13:00 ▾": the Assembly's calendar (/api/najave: plenary and committee sittings, the next two
   weeks), else YouTube's next scheduled plenary stream (/api/next). The line opens the list; each sitting has its own bell
   (a push when that sitting goes on air) and its agenda under it. */
let NAJ=[];
async function nextLine(){nextAt=Date.now();const el=$("#voffT");let at=null;
 try{const [a,b]=await Promise.all([fetch("/api/najave").then(r=>r.json()).catch(()=>null),fetch("/api/next").then(r=>r.json()).catch(()=>null)]);NAJ=(a&&a.items)||[];at=b&&b.at}catch(e){}
 const first=NAJ.find(x=>x.t&&Date.parse(x.d+"T"+x.t+":00+01:00")>Date.now()-3*36e5),when=first?nextWhen(first.d+"T"+first.t+":00+01:00"):at&&Date.parse(at)>Date.now()?nextWhen(at):null;
 el.innerHTML=when?`<span>Sledeća: ${when}</span>${NAJ.length?pix(13,13,[[1,4,2,1],[10,4,2,1],[2,5,2,1],[9,5,2,1],[3,6,2,1],[8,6,2,1],[4,7,2,1],[7,7,2,1],[5,8,3,1]],"mi nxc"):""}`:"<span>Sednica trenutno nije u toku</span>";
 el.disabled=!NAJ.length;el.classList.toggle("has",NAJ.length>0);apply(el);if(!$("#nxMenu").hidden)nxDraw()}
const WD=["ned","pon","uto","sre","čet","pet","sub"],MS=["jan","feb","mar","apr","maj","jun","jul","avg","sep","okt","nov","dec"];
function nxDraw(){const box=$("#nxMenu"),T=obavTopics();
 box.innerHTML=`<ol>${NAJ.map(x=>{const d=new Date(x.d+"T12:00:00Z"),on=T.includes("e:"+x.id)||(x.b&&(T.includes("o:"+x.b)||T.includes("o:*")))||(!x.b&&obav.live);
  return `<li><div class="nxr"><span class="nxd" aria-hidden="true"><small class="px">${WD[d.getUTCDay()]}</small><b class="px">${d.getUTCDate()}</b></span><button type="button" class="nxt" data-nxa="${stEsc(x.id)}"${x.a&&x.a.length?' aria-expanded="false"':" disabled"}><b>${stEsc(x.b?odbName(x.b):"Sednica Narodne skupštine")}</b><small>${[x.t,x.r,x.a&&x.a.length?x.a.length+" "+(x.a.length===1?"tačka":x.a.length<5?"tačke":"tačaka"):""].filter(Boolean).join(" · ")}</small></button><button type="button" class="bell sm" data-nxb="${stEsc(x.id)}" aria-pressed="${!!on}" aria-label="Obavesti me kad počne">${I_BELL.replace('class="mi"','class="mi bo"')}${I_BELLF.replace('class="mi"','class="mi bf"')}</button></div>${x.a&&x.a.length?`<ol class="nxa" hidden>${x.a.map(t=>`<li>${stEsc(t)}</li>`).join("")}</ol>`:""}</li>`}).join("")}</ol>`;
 apply(box)}
$("#voffT").onclick=async()=>{const m=$("#nxMenu"),open=m.hidden;if(open){if(!ODB)await odbLoad();nxDraw()}m.hidden=!open;$("#voffT").setAttribute("aria-expanded",open)};
document.addEventListener("click",e=>{const m=$("#nxMenu");if(m.hidden||e.target.closest("#nxMenu,#voffT"))return;m.hidden=true;$("#voffT").setAttribute("aria-expanded","false")});
$("#nxMenu").addEventListener("click",async e=>{const a=e.target.closest("[data-nxa]");if(a&&!a.disabled){const ol=a.closest("li").querySelector(".nxa");ol.hidden=!ol.hidden;a.setAttribute("aria-expanded",!ol.hidden);return}
 const b=e.target.closest("[data-nxb]");if(!b)return;const x=NAJ.find(n=>n.id===b.dataset.nxb);if(!x)return;
 if(!x.b){await obavSet("live",!obavOn("live"))}else await obavTopic("e:"+x.id,b.getAttribute("aria-pressed")!=="true");nxDraw()});
function nextWhen(at){const z={timeZone:"Europe/Belgrade"},t=new Date(at),day=x=>Date.parse(x.toLocaleDateString("en-CA",z));
 const d=Math.round((day(t)-day(new Date()))/864e5),hm=t.toLocaleTimeString("en-GB",{...z,hour:"numeric",minute:"2-digit",hourCycle:"h23"});
 const wd=t.toLocaleDateString("sr-Latn-RS",{...z,weekday:"long"});
 return (d===0?"danas":d===1?"sutra":d<7?wd:wd+" "+t.toLocaleDateString("sr-Latn-RS",{...z,day:"numeric",month:"long"}))+" u "+hm}
function pCreate(){if(yt||PV.querySelector("#ytp"))return;const d=document.createElement("div");d.id="ytp";PV.prepend(d);
 /* a committee: the broadcaster's stream in our own <video> (75-hls.js), the same controls */
 if(curK!=="sk"){const s=curStream();if(!s||!s.f){d.remove();return}
  yt=hlsPlayer("ytp",s.f,{onReady:()=>{ytReady=true;try{yt.setVolume(vol);yt.mute();yt.playVideo()}catch(e){}
   if(store.get("zvuk")!=="0"&&vol>0){userMuted=false;applyAudio();pWatchSound()}else applyAudio()},onStateChange:e=>{if(e.data===1)pStarted=true;syncCtl()}});return}
 const go=()=>{yt=new YT.Player("ytp",{host:"https://www.youtube-nocookie.com",width:"100%",height:"100%",videoId:"live_stream",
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
 try{const r=await fetch("/api/contact",{method:"POST",body:new FormData(f)});const j=await r.json();st.textContent=j.ok?"Hvala, poruka je poslata.":j.err==="limit"?"Previše poruka danas, pokušajte sutra.":"Poruka nije poslata. Proverite tekst.";if(j.ok)f.reset()}catch(err){st.textContent="Poruka nije poslata. Pokušajte ponovo."}
 apply(st);b.disabled=false})}
