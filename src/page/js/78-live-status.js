/* Offline (body.off): the reader has said "not live" for a while (lv, 72-mute-engine). The video goes and YouTube is not
   loaded at all (no "offline" picture, no wasted data); one line says when the next sitting is, with the bell. A viewer
   still playing (paused, rewound) is never cut off. Back to live: the player starts again, no reload. */
let pInView=false,wasOff=false,nextAt=0;
function liveGate(){const off=lv.off&&!(yt&&(pState===1||pState===2||pState===3));
 if(off!==document.body.classList.contains("off")){document.body.classList.toggle("off",off);
  if(off){wasOff=true;pDrop()}}
 if(off&&Date.now()-nextAt>6e5)nextLine();
 if(apiLive&&wasOff){wasOff=false;obavesti("live","Saziv skupštine kreće","Sednica je počela. Gledaj uživo.")}
 if(!off&&pInView)pCreate()}
/* a finished stream's player is dropped, so the next broadcast starts in a fresh one */
function pDrop(){try{yt&&yt.destroy()}catch(e){}yt=null;ytReady=false;pStarted=false;pState=-1;PV.classList.remove("ready");PV.querySelector("#ytp")?.remove()}
/* "Sledeća sednica: utorak u 10:00" only when the channel has a scheduled stream (/api/next); otherwise the plain line */
async function nextLine(){nextAt=Date.now();const el=$("#voffT");let at=null;try{at=(await (await fetch("/api/next")).json()).at}catch(e){}
 el.textContent=at&&Date.parse(at)>Date.now()?"Sledeća sednica: "+nextWhen(at):"Sednica trenutno nije u toku";apply(el)}
function nextWhen(at){const z={timeZone:"Europe/Belgrade"},t=new Date(at),day=x=>Date.parse(x.toLocaleDateString("en-CA",z));
 const d=Math.round((day(t)-day(new Date()))/864e5),hm=t.toLocaleTimeString("en-GB",{...z,hour:"numeric",minute:"2-digit",hourCycle:"h23"});
 const wd=t.toLocaleDateString("sr-Latn-RS",{...z,weekday:"long"});
 return (d===0?"danas":d===1?"sutra":d<7?wd:wd+" "+t.toLocaleDateString("sr-Latn-RS",{...z,day:"numeric",month:"long"}))+" u "+hm}
function pCreate(){if(yt||PV.querySelector("#ytp"))return;const d=document.createElement("div");d.id="ytp";PV.prepend(d);
 const go=()=>{yt=new YT.Player("ytp",{host:"https://www.youtube-nocookie.com",width:"100%",height:"100%",videoId:"live_stream",
  playerVars:{channel:CH,autoplay:1,mute:1,playsinline:1,controls:0,fs:0,disablekb:1,modestbranding:1,rel:0,iv_load_policy:3,origin:location.origin},
  events:{onReady:()=>{ytReady=true;try{yt.setVolume(vol);yt.mute();yt.playVideo()}catch(e){}
   /* start with sound unless the viewer turned it off; if the browser blocks sound before a click, play muted and turn sound on at the first click, tap or key on the page */
   if(store.get("zvuk")!=="0"&&vol>0){userMuted=false;applyAudio();pWatchSound()}else applyAudio()},
   onStateChange:e=>{if(e.data===1)pStarted=true;syncCtl()}}})};
 if(window.YT&&YT.Player)go();else{window.onYouTubeIframeAPIReady=go;const sc=document.createElement("script");sc.src="https://www.youtube.com/iframe_api";document.head.appendChild(sc)}}
new IntersectionObserver((e,o)=>{if(e[0].isIntersecting){o.disconnect();pInView=true;if(!lv.off)pCreate()}},{rootMargin:"300px"}).observe(PV);
setTimeout(()=>{const r=PV.getBoundingClientRect();if(r.bottom>-300&&r.top<innerHeight+300){pInView=true;if(!lv.off)pCreate()}},1500);
PC.pp.innerHTML=P_PLAY;syncCtl();
/* v1: what's live now */
if(V1){$("#heroLead").textContent="Pratite sednice uživo i upoznajte svih 250 narodnih poslanika.";$("#heroAlt").href="#sala";$("#heroAlt").textContent="Poslanici";
 $("#salaNote").textContent="Podaci: parlament.gov.rs. Raspored je približan: sala ima 8 sektora i 6 redova; predsedništvo gore (predsednik, generalna sekretarka i šest potpredsednika), Studentska lista sa leve strane predsedništva, Srbija pobeđuje sa desne, manjinske liste u sredini.";setTab("live")}
{const f=$("#cform"),st=$("#cstat");if(f)f.addEventListener("submit",async e=>{e.preventDefault();const b=f.querySelector("button[type=submit]");b.disabled=true;st.textContent="Šaljem…";apply(st);
 try{const r=await fetch("/api/contact",{method:"POST",body:new FormData(f)});const j=await r.json();st.textContent=j.ok?"Hvala, poruka je poslata.":j.err==="limit"?"Previše poruka danas, pokušajte sutra.":"Poruka nije poslata. Proverite tekst.";if(j.ok)f.reset()}catch(err){st.textContent="Poruka nije poslata. Pokušajte ponovo."}
 apply(st);b.disabled=false})}
