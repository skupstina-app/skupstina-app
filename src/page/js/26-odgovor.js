/* The answer to my suggestion / message (src/odgovor.mjs): an envelope in the header, next to Info, only while an answer is unread
   (a teal dot on it). A tap opens a short bubble from skupština.app: logo, time, my own text in grey, the answer; no reply box.
   Closing it (×, a tap outside, Esc) marks it read (POST /api/odgovor {id}) and the envelope goes, or shows the next one.
   Asked when the account is known (admSet in 21-admin.js calls odgCheck), when the page comes back on screen and every 5 min.
   The push for a new answer opens /#odgovor, which opens the bubble. */
let odgItems=[];
function odgCheck(){if(!odgCheck.go)return;odgCheck.go()}
function odgShut(){if(odgShut.go)odgShut.go()}
{
const btn=$("#odgBtn"),pop=$("#odgPop"),MON=["jan","feb","mar","apr","maj","jun","jul","avg","sep","okt","nov","dec"];
const bg=d=>d.toLocaleDateString("sv",{timeZone:"Europe/Belgrade"});
const when=s=>{const d=new Date(s);if(isNaN(d))return"";const t=d.toLocaleTimeString("sr-Latn-RS",{timeZone:"Europe/Belgrade",hour:"2-digit",minute:"2-digit"}),k=bg(d),n=new Date();
 return(k===bg(n)?"danas":k===bg(new Date(+n-864e5))?"juče":(+k.slice(8))+". "+MON[+k.slice(5,7)-1])+" "+t};
let want=location.hash==="#odgovor",cur=null;
if(want)history.replaceState(null,"",location.pathname+location.search);
{const m=$(".word .mark");if(m)$("#odgLogo").innerHTML=m.innerHTML}
const paint=()=>{btn.hidden=!odgItems.length;if(!odgItems.length&&!pop.hidden)shut(true)};
const show=()=>{const it=odgItems[0];if(!it)return;cur=it;$("#odgT").textContent=when(it.at);$("#odgQ").textContent="„"+it.msg+"“";$("#odgR").textContent=it.reply;apply(pop);
 const ip=$("#infoPop");if(ip&&!ip.hidden)$("#infoBtn").click();pop.hidden=false;btn.setAttribute("aria-expanded","true");$("#odgX").focus({preventScroll:true})};
function shut(quiet){if(pop.hidden)return;pop.hidden=true;btn.setAttribute("aria-expanded","false");const it=cur;cur=null;if(quiet||!it)return;
 odgItems=odgItems.filter(x=>x.id!==it.id);paint();if(!btn.hidden)btn.focus({preventScroll:true});
 fetch("/api/odgovor",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:it.id})}).catch(()=>{})}
odgShut.go=()=>shut(true);
async function check(){if(!meNow()){odgItems=[];paint();return}
 try{const j=await(await fetch("/api/odgovor",{cache:"no-store"})).json();if(!j.ok)return;odgItems=j.items||[];paint();if(want&&odgItems.length){want=false;show()}}catch(x){}}
odgCheck.go=check;
btn.onclick=e=>{e.stopPropagation();pop.hidden?show():shut()};
$("#odgX").onclick=()=>shut();
document.addEventListener("click",e=>{if(!pop.hidden&&!pop.contains(e.target)&&!btn.contains(e.target))shut()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!pop.hidden)shut()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)check()});
setInterval(()=>{if(!document.hidden)check()},3e5);
window.addEventListener("hashchange",()=>{if(location.hash==="#odgovor"){history.replaceState(null,"",location.pathname+location.search);want=true;check()}});
}
