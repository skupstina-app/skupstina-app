/* phone held sideways (same query as css/99-sideways.css): Uživo becomes video + chat over the whole screen */
const SIDE=matchMedia("(orientation:landscape) and (max-height:500px)");
/* mini player: when the live window scrolls away on larger screens, the video keeps playing in a corner */
{const vb=$("#vbox");let closed=false;
 const io2=new IntersectionObserver(e=>{const out=!e[0].isIntersecting&&e[0].boundingClientRect.top<0;vb.classList.toggle("mini",out&&!closed&&innerWidth>760&&!SIDE.matches);if(!out)closed=false},{threshold:0});
 io2.observe(vb);$("#vx").onclick=()=>{closed=true;vb.classList.remove("mini")};}
/* fullscreen with chat beside the stream */
{const b=$("#vfs");
 const set=on=>{document.body.classList.toggle("theater",on);b.setAttribute("aria-pressed",on);b.innerHTML=on?I_FSX:I_FS;b.setAttribute("aria-label",on?"Izađi iz celog ekrana":"Ceo ekran sa razgovorom");$("#vbox").classList.remove("mini");
  if(on){try{const p=document.documentElement.requestFullscreen?.();p&&p.then(()=>screen.orientation?.lock?.("landscape").catch(()=>{})).catch(()=>{})}catch(e){}}
  else{try{document.fullscreenElement&&document.exitFullscreen();screen.orientation?.unlock?.()}catch(e){}}};
 b.onclick=()=>set(!document.body.classList.contains("theater"));
 document.addEventListener("fullscreenchange",()=>{if(!document.fullscreenElement&&document.body.classList.contains("theater"))set(false)});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("theater"))set(false)});}
/* keyboard on the chat box: pin the live window to the visible viewport so the video stays on screen. Only where an
   on-screen keyboard comes up (touch screens): on a computer, clicking into the chat used to turn the whole page into
   the full-screen view */
{const vv=visualViewport,b=document.body,r=document.documentElement.style,osk=matchMedia("(hover:none) and (pointer:coarse)");
 const fit=()=>{if(!vv)return;r.setProperty("--vvt",vv.offsetTop+"px");r.setProperty("--vvh",vv.height+"px")};
 const on=e=>{if(e.target.id!=="cin"||!osk.matches||e.target.closest("dialog"))return;b.classList.add("kb");fit()};
 const off=e=>{if(e.target.id!=="cin")return;b.classList.remove("kb");r.removeProperty("--vvt");r.removeProperty("--vvh")};
 document.addEventListener("focusin",on);document.addEventListener("focusout",off);
 vv&&["resize","scroll"].forEach(t=>vv.addEventListener(t,()=>b.classList.contains("kb")&&fit()));}
/* turning the phone: leave no state from the other orientation behind. While the phone turns the browser can report
   in-between sizes, so the mini player could switch on, and on iPhone the chat column kept a black, stale layer from the
   sideways view until something repainted it. So: no mini player, back to the top of Uživo, the chat repainted and
   scrolled to its newest message, and the keyboard state dropped if the box lost focus on the way. */
{const turn=()=>{const b=document.body;$("#vbox").classList.remove("mini");
  if(b.classList.contains("kb")&&document.activeElement?.id!=="cin"){b.classList.remove("kb");root.style.removeProperty("--vvt");root.style.removeProperty("--vvh")}
  if(!SIDE.matches&&b.dataset.tab==="live")scrollTo(0,0);
  const sd=$(".livewin .side"),pn=$("#p-chat");if(sd){sd.style.transform="translateZ(0)";requestAnimationFrame(()=>requestAnimationFrame(()=>{sd.style.transform="";if(pn)pn.scrollTop=pn.scrollHeight}))}};
 SIDE.addEventListener?.("change",turn);addEventListener("orientationchange",()=>setTimeout(turn,350))}
