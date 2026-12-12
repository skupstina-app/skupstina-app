/* Rang (trophy tab, v1): everyone with at least one full hour of watching, by full hours; equal hours = who got there
   first (GET /api/auth/top, src/auth.js). My own row is lit; when I'm below the list my place comes after it. */
let glAt=0,glBusy=false;
const glRow=(x,rank,mine)=>`<li class="glr${mine?" me":""}${rank<=3?" t"+rank:""}"><span class="px gn">${rank}</span><img class="av" src="${avSrc(x.avatar)}" alt="" width="32" height="32" loading="lazy"><span class="gnm"><b class="nt u${x.color}">${esc(x.name)}</b>${badgeSvg(badgeLvl(x.h*3600))}</span><span class="px gh">${x.h}h</span></li>`;
async function gledLoad(force){if(!V1||glBusy||(!force&&Date.now()-glAt<60000))return;const el=$("#glList");if(!el)return;
 glBusy=true;if(!glAt)el.innerHTML=`<li>${skRows(8,44)}</li>`;
 try{const j=await fetch("/api/auth/top",{cache:"no-store"}).then(r=>r.json());glAt=Date.now();const L=j.top||[],myId=me&&me.id;
  el.innerHTML=!L.length?'<li class="m">Još niko nema ceo sat gledanja.</li>'
   :L.map((x,i)=>glRow(x,i+1,x.id===myId)).join("")+(j.mine&&me?`<li class="glgap" aria-hidden="true">···</li>`+glRow({...me,h:j.mine.h},j.mine.rank,true):"")}
 catch(e){if(!glAt)el.innerHTML='<li class="m">Rang trenutno nije dostupan.</li>'}finally{glBusy=false}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&document.body.dataset.tab==="rang")gledLoad()});
