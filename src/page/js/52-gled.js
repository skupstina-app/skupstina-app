/* Rang (trophy tab, v1): everyone with at least one full minute of watching, by full minutes; equal minutes = who got there
   first (GET /api/auth/top, src/auth.js). My own row is lit; when I'm below the list my place comes after it. */
let glAt=0,glBusy=false;
const glRow=(x,rank,mine)=>`<li><button type="button" class="glr${mine?" me":""}${rank<=3?" t"+rank:""}" data-u="${x.id}"><span class="px gn">${rank}</span><img class="av" src="${avSrc(x.avatar)}" alt="" width="36" height="36" loading="lazy"><span class="gnw">${crownSvg(rank)}<b class="gnm nt u${x.color}">${esc(x.name)}</b></span><span class="gh">${badgeSvg(badgeLvl(x.m*60))}<span class="px">${wFmt(x.m*60)}</span></span></button></li>`;
async function gledLoad(force){if(!V1||glBusy||(!force&&Date.now()-glAt<60000))return;const el=$("#glList");if(!el)return;
 glBusy=true;/* no skeleton: the answer is quick and a pulsing placeholder over an empty list only flashes */
 try{const j=await fetch("/api/auth/top",{cache:"no-store"}).then(r=>r.json());const L=j.top||[],me=meNow(),myId=me&&me.id;
  el.innerHTML=!L.length?'<li class="m">Lista je još uvek prazna.</li>'
   :L.map((x,i)=>glRow(x,i+1,x.id===myId)).join("")+(j.mine&&me?`<li class="glgap" aria-hidden="true">···</li>`+glRow({...me,m:j.mine.m},j.mine.rank,true):"");glAt=Date.now()}
 catch(e){if(!glAt)el.innerHTML='<li class="m">Rang trenutno nije dostupan.</li>'}finally{glBusy=false}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&document.body.dataset.tab==="rang")gledLoad()});
/* a tap on someone = the same card as a name in the chat (20-chat.js) */
$("#glList").addEventListener("click",e=>{const r=e.target.closest(".glr");if(r)upOpen(r.querySelector(".gnm"))});
/* the faint "i" next to the title: a small bubble with what the list is, gone on a tap elsewhere or after 4 s */
{const b=$("#gInf"),t=$("#gTip");let tt=0;const show=on=>{t.hidden=!on;b.setAttribute("aria-expanded",on);clearTimeout(tt);if(on)tt=setTimeout(()=>show(false),4000)};
 b.addEventListener("click",()=>show(t.hidden));document.addEventListener("pointerdown",e=>{if(!t.hidden&&!e.target.closest("#gInf,#gTip"))show(false)})}
