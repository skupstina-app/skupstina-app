/* arhiva: list of sitting days → one day → its recording with a timeline (html/arhiva.html, css/50-arhiva).
   Data (src/arhiva.js): GET /api/arhiva (every day) and /api/arhiva/day?d=<date> (one day's document). A document:
   parts [{v, at, dur, s0}] = YouTube videos (or stretches of one) played back to back, pauses cut out; speeches
   [at, dur, mp|null, name if not an MP, clock "10:05", summary, chair 0/1]; ev (glasanje / konstatacija / opomena,
   with at); agenda [n, at, title]. All "at" are day seconds (the parts back to back). A day only our reader has
   (obrada: 1) is one part: the whole stream.
   Open to everyone (body.arh). */
const AR=$("#arhiva");
const AR_MON=["januar","februar","mart","april","maj","jun","jul","avgust","septembar","oktobar","novembar","decembar"];
const AR_WD=["ned","pon","uto","sre","čet","pet","sub"],AR_WDL=["Nedelja","Ponedeljak","Utorak","Sreda","Četvrtak","Petak","Subota"];
const arPx=r=>`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor">${r.map(([x,y,w,h])=>`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join("")}</svg>`;
const AI={
 sat:arPx([[4,0,5,1],[2,1,2,1],[9,1,2,1],[1,2,1,2],[11,2,1,2],[0,4,1,5],[12,4,1,5],[1,9,1,2],[11,9,1,2],[2,11,2,1],[9,11,2,1],[4,12,5,1],[6,3,1,4],[7,6,2,1]]),
 pesak:arPx([[2,0,9,1],[2,12,9,1],[3,1,1,2],[9,1,1,2],[4,3,1,1],[8,3,1,1],[5,4,3,1],[6,5,1,3],[5,8,1,1],[7,8,1,1],[4,9,1,1],[8,9,1,1],[3,10,1,2],[9,10,1,2],[4,11,5,1]]),
 play:arPx([[3,2,2,9],[5,3,2,7],[7,4,2,5],[9,5,2,3]]),
 pause:arPx([[3,2,3,9],[8,2,3,9]]),
 x:arPx([[2,2,2,2],[9,2,2,2],[4,4,2,1],[7,4,2,1],[5,5,3,3],[4,8,2,1],[7,8,2,1],[2,9,2,2],[9,9,2,2]]),
 glas:arPx([[1,1,11,1],[1,11,11,1],[1,2,1,9],[11,2,1,9],[3,6,1,1],[4,7,1,1],[5,8,1,1],[6,7,1,1],[7,6,1,1],[8,5,1,1],[9,4,1,1]]),
 /* opomena: the amber card with a "!" cut out */
 back:arPx([[7,2,2,1],[6,3,2,1],[5,4,2,1],[4,5,2,1],[3,6,2,1],[4,7,2,1],[5,8,2,1],[6,9,2,1],[7,10,2,1]]),
 down:arPx([[1,4,2,1],[10,4,2,1],[2,5,2,1],[9,5,2,1],[3,6,2,1],[8,6,2,1],[4,7,2,1],[7,7,2,1],[5,8,3,1]]),
 ok:arPx([[2,6,1,2],[3,7,1,2],[4,8,1,2],[5,7,1,2],[6,6,1,2],[7,5,1,2],[8,4,1,2],[9,3,1,2]]),
 list:arPx([[1,2,2,2],[4,2,8,2],[1,6,2,2],[4,6,8,2],[1,10,2,2],[4,10,6,2]]),
 tbl:arPx([[3,4,7,1],[3,8,7,1],[3,5,1,3],[9,5,1,3],[4,1,2,2],[7,1,2,2],[4,10,2,2],[7,10,2,2],[0,5,2,3],[11,5,2,3]]),
 bld:arPx([[6,0,1,2],[5,2,3,1],[3,3,7,1],[1,4,11,1],[2,5,1,5],[5,5,1,5],[7,5,1,5],[10,5,1,5],[0,10,13,2]]),
 fil:arPx([[0,1,13,2],[2,3,9,1],[3,4,7,1],[5,5,3,5],[6,10,2,2]]),
 mp:arPx([[2,1,3,1],[1,2,5,3],[2,5,3,1],[0,7,7,1],[0,8,7,4],[8,4,1,1],[9,5,1,2],[8,7,1,1],[10,3,1,1],[11,4,1,4],[10,8,1,1]]),
 op:`<svg class="mi ar-al" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="3" y="1" width="7" height="1"/><rect x="3" y="2" width="7" height="1"/><rect x="3" y="3" width="3" height="1"/><rect x="7" y="3" width="3" height="1"/><rect x="3" y="4" width="3" height="1"/><rect x="7" y="4" width="3" height="1"/><rect x="3" y="5" width="3" height="1"/><rect x="7" y="5" width="3" height="1"/><rect x="3" y="6" width="3" height="1"/><rect x="7" y="6" width="3" height="1"/><rect x="3" y="7" width="7" height="1"/><rect x="3" y="8" width="3" height="1"/><rect x="7" y="8" width="3" height="1"/><rect x="3" y="9" width="7" height="1"/><rect x="3" y="10" width="7" height="1"/></svg>`};
/* a vote's result as a small square: green check = usvojeno, red x = odbijeno */
const arPass=p=>`<span class="ar-pass${p?"":" no"}" role="img" aria-label="${p?"Usvojeno":"Odbijeno"}">${p?AI.ok:AI.x}</span>`;
const arEsc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const arDur=s=>{s=Math.max(0,Math.round(s/60));const h=Math.floor(s/60),m=s%60;return h?`${h}h${m?` ${String(m).padStart(2,"0")}m`:""}`:`${m}m`};
const arMss=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=String(s%60).padStart(2,"0");return h?`${h}:${String(m).padStart(2,"0")}:${x}`:`${m}:${x}`};
const arDate=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(Date.UTC(y,m-1,d,12))};
const arUnder=(d,dt)=>kada(d,{rel:1,max:2})||AR_WD[dt.getUTCDay()];
/* new / seen / saved days (rules and tests: src/arseen.mjs; state in localStorage "ar-st", this browser only).
   A day is new until it is opened or marked "viđeno"; the dot on the Arhiva tab → the dot on Skupština / Odbori → the marked rows lead there. */
AI.mail=arPx([[1,3,11,1],[1,4,1,6],[11,4,1,6],[1,10,11,1],[2,4,1,1],[3,5,1,1],[4,6,1,1],[5,7,3,1],[8,6,1,1],[9,5,1,1],[10,4,1,1]]);
AI.mailo=arPx([[6,1,1,1],[5,2,1,1],[7,2,1,1],[4,3,1,1],[8,3,1,1],[3,4,1,1],[9,4,1,1],[2,5,1,1],[10,5,1,1],[1,6,1,5],[11,6,1,5],[1,11,11,1],[4,7,5,1],[4,9,3,1]]);
AI.sel=arPx([[1,1,4,4],[7,2,5,2],[1,8,4,1],[1,11,4,1],[1,9,1,2],[4,9,1,2],[7,9,5,2]]);
AI.plus=arPx([[6,2,1,9],[2,6,4,1],[7,6,4,1]]);
AI.pen=arPx([[10,1,2,1],[10,2,2,1],[9,3,2,1],[8,4,2,1],[7,5,2,1],[6,6,2,1],[5,7,2,1],[4,8,2,1],[3,9,2,1],[1,10,2,2],[3,11,1,1]]);
AI.bm=arPx([[3,1,7,1],[3,2,1,10],[9,2,1,10],[4,10,1,1],[5,9,1,1],[6,8,1,1],[7,9,1,1],[8,10,1,1]]);
AI.bmf=arPx([[3,1,7,7],[3,8,3,1],[7,8,3,1],[3,9,2,1],[8,9,2,1],[3,10,1,2],[9,10,1,2]]);
let arS=arsParse(store.get("ar-st")),arSel=null,arSvF=false;
const arPersist=()=>store.set("ar-st",JSON.stringify(arS));
const arK=x=>x.kind==="odb"?arsKey("odb",x.id):arsKey("sk",x.date);
const arItem=k=>k[0]==="o"?(arOdb||[]).find(x=>x.id===k.slice(2)):(arDays||[]).find(d=>d.date===k.slice(2));
/* the day on air is not "new": it has the Uživo tab */
const arLv=x=>{const t=bgDay(Date.now());return x.kind==="odb"?STREAMS.some(s=>s.b===x.b&&x.date===t):!!apiLive&&x.date===t};
const arIsNew=x=>arsIsNew(arS,arK(x),x.date,Date.now());
const arNv=x=>!arLv(x)&&arIsNew(x);
const arIsSv=x=>arS.saved.includes(arK(x));
const arCk='<i class="ar-ck" aria-hidden="true"></i>';
const arAt=x=>{const k=arK(x),c=[arNv(x)?"nv":"",arSel&&arSel.has(k)?"sel":""].filter(Boolean).join(" ");return ` data-k="${k}"${c?` class="${c}"`:""}`};
const arVh=x=>arNv(x)?'<span class="ar-vh">novo</span>':"";
/* a count always sits in the same column, empty or not, so rows line up */
const arSl=(l,ic,v)=>v?`<span class="ar-sl" aria-label="${l}">${ic}<span class="px">${v}</span></span>`:'<span class="ar-sl"></span>';
const arDu=v=>v?`<span class="ar-sl ar-du" aria-label="Trajanje">${AI.sat}<span class="px">${arDur(v)}</span></span>`:'<span class="ar-sl ar-du"></span>';
const arBm=x=>arIsSv(x)?`<span class="ar-bm" aria-label="Sačuvano">${AI.bmf}</span>`:"";
const arVwNow=()=>arSel?"list":arVw;
/* a note on a saved day: a line under its row, and part of what the search looks through */
const arNoteOf=x=>arIsSv(x)&&arS.notes[arK(x)]||"";
const arNt=(x,ws)=>{const n=arSvF||ws&&ws.length?arNoteOf(x).replace(/\s+/g," "):"";return n?`<span class="ar-hit ar-nt nt">${ws&&ws.length?arMark(n,ws):arEsc(n)}</span>`:""};
const arNoteHay=x=>{const n=arNoteOf(x);return n?" | "+sfold(n):""};
function arDot(){const a=(arDays||[]).filter(arNv).length,o=(arOdb||[]).filter(arNv).length;
 $$(".tabbar [data-tab=arhiva],.dtabs [data-tab=arhiva]").forEach(b=>b.classList.toggle("nw",a+o>0));
 $("#arKind [data-k=sk]").classList.toggle("nw",a>0);$("#arKind [data-k=odb]").classList.toggle("nw",o>0)}
/* the first list a visitor loads counts as seen, so nobody starts with a screen full of marks */
function arSeedKind(kind,items){const n=arsSeed(arS,kind,items.map(arK));if(n!==arS){arS=n;arPersist()}arDot()}
function arMarkSeen(keys,on){arS=arsSeen(arS,keys,on);arPersist();arDot()}
/* select mode: the kind row turns into a bar (close, how many, Sve, Viđeno/Neviđeno, Sačuvaj); a tap on a day toggles it */
const arVis=()=>Array.from($$("#arDays [data-k]"),a=>a.dataset.k);
const setBtn=(b,key,ico,label)=>{if(b.dataset.i!==key){b.innerHTML=ico;b.dataset.i=key}b.setAttribute("aria-label",label);b.title=label};
function arBar(){const ks=[...arSel],it=ks.map(arItem).filter(Boolean),vis=arVis();
 $("#arSn").textContent=ks.length;$("#arSa").textContent=vis.length&&vis.every(k=>arSel.has(k))?"Poništi":"Izaberi sve";
 const nv=it.some(arIsNew),sv=it.length>0&&it.every(arIsSv);
 $("#arSs").disabled=$("#arSw").disabled=!ks.length;
 /* the icon is what the button does: an open envelope marks as seen, a closed one makes the day new again (like a mail list) */
 setBtn($("#arSs"),nv?"o":"c",nv?AI.mailo:AI.mail,nv?"Označi kao viđeno":"Označi kao neviđeno");
 setBtn($("#arSw"),sv?"f":"e",sv?AI.bmf:AI.bm,sv?"Ukloni iz sačuvanih":"Sačuvaj");apply($("#arSa"))}
/* rows change in place (no new list), so a tap shows its result where you are looking */
function arRowSync(){$$("#arDays [data-k]").forEach(a=>{const x=arItem(a.dataset.k);if(!x)return;a.classList.toggle("nv",arNv(x));a.classList.toggle("sel",!!arSel&&arSel.has(a.dataset.k));
 const f=a.querySelector(".ar-s"),c=a.querySelector(".ar-c"),b=f&&f.querySelector(".ar-bm"),on=arIsSv(x);
 if(f&&on&&!b)f.insertAdjacentHTML("beforeend",arBm(x));else if(b&&!on)b.remove();
 const n=c&&c.querySelector(".ar-nt");if(n)n.remove();if(c&&on&&arS.notes[arK(x)])c.insertAdjacentHTML("beforeend",arNt(x))})}
function arSelOn(){arSel=new Set();AR.dataset.sel="1";if(arVw==="cal")arList();arBar()}
function arSelReset(){arSel=null;delete AR.dataset.sel}
function arSelOff(){const cal=arVw==="cal";arSelReset();$$("#arDays a.sel").forEach(a=>a.classList.remove("sel"));if(cal)arList()}
$("#arSb").onclick=arSelOn;$("#arSx").onclick=arSelOff;
$("#arSa").onclick=()=>{const v=arVis(),all=v.length&&v.every(k=>arSel.has(k));v.forEach(k=>all?arSel.delete(k):arSel.add(k));
 $$("#arDays [data-k]").forEach(a=>a.classList.toggle("sel",arSel.has(a.dataset.k)));arBar()};
$("#arSs").onclick=()=>{const ks=[...arSel],it=ks.map(arItem).filter(Boolean);if(!ks.length)return;arMarkSeen(ks,it.some(arIsNew));arRowSync();arBar()};
$("#arSw").onclick=()=>{const ks=[...arSel],it=ks.map(arItem).filter(Boolean);if(!ks.length)return;arS=arsSave(arS,ks,!it.every(arIsSv));arPersist();arRowSync();if(arSvF){arList();arSel=new Set([...arSel].filter(k=>arVis().includes(k)))}arBar()};
$("#arSv").onclick=()=>{arSvF=!arSvF;$("#arSv").setAttribute("aria-pressed",arSvF);$("#arSv").innerHTML=arSvF?AI.bmf:AI.bm;arList()};
/* registered before the days' own handlers: in select mode a tap picks the day instead of opening it */
$("#arDays").addEventListener("click",e=>{if(!arSel)return;const a=e.target.closest("[data-k]");if(!a)return;e.preventDefault();e.stopImmediatePropagation();
 const k=a.dataset.k;arSel.has(k)?arSel.delete(k):arSel.add(k);a.classList.toggle("sel",arSel.has(k));arBar()},true);
$("#arQ").addEventListener("input",()=>{if(arSel)setTimeout(arBar,0)});
/* the day page: a bookmark at the top right saves the day; a saved day can carry a short note under its title */
let arNEdit=false,arNDraft=null;
const arSvBtn=x=>`<button type="button" class="ar-ib ar-dsv" id="arDSv" aria-label="${arIsSv(x)?"Ukloni iz sačuvanih":"Sačuvaj"}" aria-pressed="${arIsSv(x)}">${arIsSv(x)?AI.bmf:AI.bm}</button>`;
function arNoteDraw(x){const box=$("#arNote");if(!box)return;const n=arS.notes[arK(x)]||"";
 if(!arIsSv(x)){box.hidden=true;box.innerHTML="";return}
 box.hidden=false;
 if(arNEdit){box.innerHTML='<textarea id="arNT" rows="3" maxlength="500" placeholder="Beleška" aria-label="Beleška"></textarea><div class="ar-ne"><button type="button" class="b ar-nok" id="arNOk">Sačuvaj</button><button type="button" class="b ar-nno" id="arNNo">Otkaži</button></div>';
  const t=$("#arNT");t.value=arNDraft??n;t.oninput=()=>{arNDraft=t.value};t.focus({preventScroll:true})}
 else box.innerHTML=n?`<button type="button" class="ar-nv" id="arNEd" aria-label="Izmeni belešku"><span class="nt">${arEsc(n)}</span>${AI.pen}</button>`:`<button type="button" class="ar-na" id="arNEd">${AI.plus}Dodaj belešku</button>`;
 apply(box)}
function arNoteInit(x){const sv=$("#arDSv"),box=$("#arNote");
 if(sv)sv.onclick=()=>{const on=!arIsSv(x);arS=arsSave(arS,[arK(x)],on);arPersist();if(!on){arNEdit=false;arNDraft=null}
  sv.setAttribute("aria-pressed",on);sv.setAttribute("aria-label",on?"Ukloni iz sačuvanih":"Sačuvaj");sv.innerHTML=on?AI.bmf:AI.bm;arNoteDraw(x);arList()};
 if(box)box.onclick=e=>{const b=e.target.closest("button");if(!b)return;
  if(b.id==="arNEd"){arNEdit=true;arNDraft=null;arNoteDraw(x)}
  else if(b.id==="arNNo"){arNEdit=false;arNDraft=null;arNoteDraw(x)}
  else if(b.id==="arNOk"){arS=arsNote(arS,arK(x),$("#arNT").value);arPersist();arNEdit=false;arNDraft=null;arNoteDraw(x);arList()}};
 arNoteDraw(x)}
/* Pretraga: saved days whose note has the words come first */
function arNoteHits(raw){const q=sfold(raw),ws=q.split(" ").filter(Boolean).map(arStem);if(!ws.length)return"";
 const L=[...(arDays||[]),...(arOdb||[])].filter(x=>arNoteOf(x)&&ws.every(w=>sfold(arNoteOf(x)).includes(w)));if(!L.length)return"";
 return `<div class="ar-mon"><span>Beleške</span></div><ol class="ar-days">${L.map(x=>{const dt=arDate(x.date),sk=x.kind!=="odb";
  return `<li><a href="#arhiva" ${sk?`data-ard="${arEsc(x.date)}"`:`data-aro="${arEsc(x.id)}"`}>${arCk}<span class="ar-n"><b>${dt.getUTCDate()}.</b><small>${AR_MON[dt.getUTCMonth()].slice(0,3)}</small></span><span class="ar-c"><b>${arEsc(sk?x.ses||"Sednica":odbName(x.b))}</b><span class="ar-hit ar-nt nt">${arMark(arNoteOf(x),ws)}</span></span></a></li>`}).join("")}</ol>`}
/* Skupština's filter (the funnel next to the search, same button and menu as the committees' one): one sitting, days with opomene, days with glasanja */
let arSkF=(()=>{try{const j=JSON.parse(store.get("ar-sf")||"{}");return{ses:typeof j.ses==="string"?j.ses:"",op:j.op?1:0,gl:j.gl?1:0}}catch(e){return{ses:"",op:0,gl:0}}})();
const arSkOn=()=>!!(arSkF.ses||arSkF.op||arSkF.gl);
const arSkPass=d=>(!arSkF.ses||d.ses===arSkF.ses)&&(!arSkF.op||d.op>0)&&(!arSkF.gl||d.gl>0);
const arTitle=d=>{const dt=arDate(d.date);return `${AR_WDL[dt.getUTCDay()]}, ${dt.getUTCDate()}. ${AR_MON[dt.getUTCMonth()]}`};
/* "Sledeća sednica": only on the newest day, until a newer one comes */
const arNextLine=d=>{if(!arNext||!arDays||d!==arDays[0])return"";const t=new Date(arNext.at),f=o=>t.toLocaleString("sr-Latn-RS",{timeZone:"Europe/Belgrade",...o});
 const dd=new Date(t.toLocaleDateString("en-CA",{timeZone:"Europe/Belgrade"})+"T12:00:00Z");
 return `<span class="ar-next">${AI.sat}Sledeća sednica · ${{0:"danas","-1":"sutra"}[kadaN(dd.toISOString())]||AR_WD[dd.getUTCDay()]} ${dd.getUTCDate()}. ${AR_MON[dd.getUTCMonth()].slice(0,3)} u ${f({hour:"2-digit",minute:"2-digit",hour12:false}).replace(/^0/,"")}</span>`};
const arSub=d=>arEsc(d.ses)+(d.dan?` · ${d.dan}. dan`:"");
let arMpBy=null;const arMp=id=>{if(id==null)return null;if(!arMpBy){arMpBy=new Map(mps.map(m=>[Number(m.id),m]));
 /* MPs who left (resigned, replaced) are no longer in the hall but stay in the old days: same shape, a negative index so they never match a seat */
 FORMER.forEach((r,k)=>{const g=listGroup(r);if(g<0||arMpBy.has(Number(r.id)))return;arMpBy.set(Number(r.id),{i:-1-k,g,name:r.l,c:r.c,id:r.id,ph:r.ph,pg:r.pg,party:r.party,role:null,place:r.place,by:r.by,prof:r.prof,md:r.md,seat:null,odb:[],took:r.took||null,left:r.left||null,res:r.res||0,t:0,w:0,off:1})})}
 return arMpBy.get(Number(id))||null};
const arGroup=m=>m?(m.g===6?"Srbija pobeđuje":groups[m.g][1]):"";
/* a speech's person: an MP from our list, or the name the day gave (ministers and others) */
const arWho=s=>{const m=arMp(s[2]);return m?{m,name:m.name,g:s[6]?"Predsedava":arGroup(m),c:SH[m.g]}:{m:null,name:s[3]||"Predsedavajući",g:s[3]?"":"Narodna skupština",c:"var(--mute2)"}};

let arDays=null,arNext=null,arLoading=false,arDay=null,arDoc=null,arAll=false,arTab="pre",arPanels={};
let arKind=store.get("ar-k")==="odb"?"odb":"sk",arOdb=null,arOdbLoading=false,arOdbF=Number(store.get("ar-of"))||null,arOdbDoc=null;
async function arLoad(){if(arKind==="odb")arLoadOdb();if(arDays||arLoading)return;arLoading=true;const box=$("#arDays");box.innerHTML=arVwNow()==="cal"?skRows(1,330):skRows(6,64);
 /* a failed load is not an empty archive: say so and offer a retry */
 try{const r=await fetch("/api/arhiva");const j=await r.json();arDays=j.days||[];arNext=j.next||null}catch(e){arLoading=false;failBox(box,arLoad);return}arLoading=false;arSeedKind("sk",arDays);arList();
 /* desktop: the newest day is already open next to the list */
 if(arKind==="sk"&&matchMedia("(min-width:761px)").matches&&arDays.length){const d=arDays[0];arDay=d;arAll=false;arTab="pre";arFilt="sve";arPosMp=null;arView("day");arFetchDay(d)}arList();arRecent()}

/* search: Serbian letters and script folded (sfold); every word must match, its last letter dropped when it is long
   so "generalni sekretar" also finds "generalnog sekretara". The line that matched shows under the day. */
const arStem=w=>w.length>4?w.slice(0,-1):w;
function arHay(d){if(d._h==null){const dt=arDate(d.date),names=(d.mps||[]).map(arMp).filter(Boolean).map(m=>m.name);
 d._h=sfold([d.ses,`${dt.getUTCDate()}. ${AR_MON[dt.getUTCMonth()]}`,d.date,AR_WDL[dt.getUTCDay()],d.hay||"",...names].join(" | "))}return d._h+arNoteHay(d)}
function arMark(line,ws){const f=sfold(line);
 /* mark whole words that start with a query stem (positions only match when folding kept every letter one for one) */
 if(f.length!==line.length)return arEsc(line);const hits=[];f.replace(/[a-z0-9]+/g,(w,i)=>{if(ws.some(q=>w.startsWith(q)))hits.push([i,i+w.length]);return w});
 if(!hits.length)return arEsc(line);let r="",at=0;hits.forEach(([a,b])=>{r+=arEsc(line.slice(at,a))+"<mark>"+arEsc(line.slice(a,b))+"</mark>";at=b});return r+arEsc(line.slice(at))}
function arList(){
 trUI();if(arKind==="odb"){arListOdb();return}
 /* a query of 3+ letters: what was said (66-trazi.js) */
 if(trOn()){trList();return}
 const box=$("#arDays");if(!arDays)return;/* still loading (skeleton) or failed (retry) */
 const q=sfold($("#arQ").value),ws=q.split(" ").filter(Boolean).map(arStem);$("#arQx").hidden=!q;
 const hits=arDays.filter(d=>ws.every(w=>arHay(d).includes(w))&&(!arSvF||arIsSv(d))&&arSkPass(d));
 if(!arDays.length){box.innerHTML='<p class="ar-none">Arhiva je još prazna.</p>';return}
 if(!hits.length){box.innerHTML=`<p class="ar-none">${arSvF&&!ws.length?"Nema sačuvanih.":"Nema rezultata."}</p>`;return}
 if(arVwNow()==="cal"){box.innerHTML=arCal(hits,ws.length>0||arSvF);apply(box);return}
 let html="",mon="";
 hits.forEach(d=>{const dt=arDate(d.date),k=d.date.slice(0,7);
  if(k!==mon){if(mon)html+="</ol>";mon=k;html+=`<div class="ar-mon"><span>${arMonName(dt)}</span></div><ol class="ar-days">`}
  const live=apiLive&&d.date===bgDay(Date.now());
  let hit="";if(ws.length){const ln=(d.lines||[]).find(l=>ws.some(w=>sfold(l).includes(w)));
   const nm=(d.mps||[]).map(arMp).filter(m=>m&&ws.some(w=>sfold(m.name).includes(w))).map(m=>m.name).slice(0,3);
   hit=ln?arMark(ln,ws):nm.length?arEsc(nm.join(", ")):""}
  html+=`<li><a href="#arhiva" data-ard="${arEsc(d.date)}"${arAt(d)}${arDay&&arDay.date===d.date?' aria-current="true"':""}>${arCk}<span class="ar-n"><b>${dt.getUTCDate()}.</b><small>${arUnder(d.date,dt)}</small>${arVh(d)}</span><span class="ar-c"><span class="ar-l1"><b>${arEsc(d.ses)}</b></span><span class="ar-l2"><span class="ar-f">${d.dan?`<span class="ar-dn">${d.dan}. dan</span>`:""}${arDu(d.total_s)}${arSl("Opomene",AI.op,d.op)}${arSl("Glasanja",AI.glas,d.gl)}</span><span class="ar-s">${live?'<span class="ar-tag live"><i class="sq"></i>uživo</span>':d.obrada?`<span class="ar-tag">${AI.pesak}u obradi</span>`:""}${arBm(d)}</span></span>${hit?`<span class="ar-hit">${hit}</span>`:""}${arNt(d,ws)}${ws.length?"":arNextLine(d)}</span></a></li>`});
 box.innerHTML=html+"</ol>";apply(box)}
/* a day's headlines: passed votes and konstatacije, not "Povreda Poslovnika" */
const arUkr=D=>D&&!D.obrada?(D.ev||[]).filter(e=>(e.k==="glasanje"||e.k==="konstatacija")&&e.p!==0&&!/^Povreda Poslovnika/i.test(e.t)).map(e=>e.h||e.o).filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).slice(0,4):[];
/* desktop, Uživo while nothing is on air: "Prethodne sednice", the newest plenary day first, then the newest plenary days and committee
   sittings together. Each card: picture (the building for the plenary), name, how long ago and how long it lasted; a click opens it in
   Arhiva; the arrow (only where there is something to show) opens what happened there under the card */
function arRecent(){const box=$("#offRec");if(!box||!arDays||!arDays.length){if(box)box.hidden=true;return}
 if(!arOdb&&matchMedia("(min-width:761px)").matches)arLoadOdb();
 const L=[{d:arDays[0].date,sk:arDays[0]},...[...arDays.slice(1).map(d=>({d:d.date,sk:d})),...(arOdb||[]).map(x=>({d:x.d,o:x}))].sort((x,y)=>x.d<y.d?1:x.d>y.d?-1:x.sk?-1:1).slice(0,7)];
 const card=(key,id,ic,name,d,dur,more)=>`<li class="offc"><div class="nxr"><a href="#arhiva" class="ofa" ${key}="${arEsc(id)}">${ic}<span class="orw"><b>${name}</b><small>${kada(d)}${dur?`<span class="ofdur">${AI.sat}<span class="px">${arDur(dur)}</span></span>`:""}</small></span></a>${more?`<button type="button" class="ofx" data-orx aria-expanded="false" aria-label="Šta je bilo na sednici">${AI.down}</button>`:""}</div><div class="ofb" hidden></div></li>`;
 box.hidden=false;box.innerHTML=`<h3>Prethodne sednice</h3><ol class="offl">${L.map(({sk:d,o:x})=>d
  ?card("data-ord",d.date,sesIcon(0),"Sednica Narodne skupštine",d.date,d.total_s,d.gl>0)
  :card("data-oro",x.id,x.k==="javno"?`<span class="sti">${jsTile(x.b)}</span>`:sesIcon(x.b),arEsc(odbName(x.b)),x.d,x.dur,x.a||x.i)).join("")}</ol>`;apply(box)}
$("#offRec").addEventListener("click",async e=>{
 const t=e.target.closest("[data-orx]");if(t){const li=t.closest("li"),b=li.querySelector(".ofb"),a=li.querySelector(".ofa"),open=b.hidden;b.hidden=!open;t.setAttribute("aria-expanded",open);
  if(!open||b.dataset.done)return;b.dataset.done=1;b.innerHTML=skRows(3,16);let h="";
  try{if(a.dataset.ord){const D=await (await fetch("/api/arhiva/day?d="+encodeURIComponent(a.dataset.ord))).json(),u=arUkr(D),g=D.agenda||[];
    h=u.length?`<ul class="ar-ukr">${u.map(x=>`<li>${arEsc(x)}</li>`).join("")}</ul>`:g.length?`<ol class="nxa">${g.slice(0,6).map(x=>`<li>${arEsc(Array.isArray(x)?x[2]:x)}</li>`).join("")}</ol>`:""}
   else{const J=await (await fetch("/api/odbori/sednica?id="+encodeURIComponent(a.dataset.oro))).json(),g=J.agenda||[];
    h=g.length?`<ol class="nxa">${g.map(x=>`<li>${arEsc(x)}</li>`).join("")}</ol>`:J.i?`<p>${arEsc(J.i)}</p>`:""}}catch(err){b.dataset.done="";h=""}
  b.innerHTML=h||'<p class="ar-none">Nema podataka.</p>';apply(b);return}
 const a=e.target.closest("[data-ord],[data-oro]");if(!a)return;e.preventDefault();
 const sk=!!a.dataset.ord,x=sk?arDays.find(d=>d.date===a.dataset.ord):(arOdb||[]).find(y=>y.id===a.dataset.oro);if(!x)return;
 setTab("arhiva");if(arKind!==(sk?"sk":"odb"))arKindSet(sk?"sk":"odb");arOpen(x)});
const arMonName=dt=>{const mn=AR_MON[dt.getUTCMonth()];return mn[0].toUpperCase()+mn.slice(1)+" "+dt.getUTCFullYear()};
/* list / calendar switch (remembered in this browser) */
let arVw=store.get("ar-v")==="cal"?"cal":"list";
const arVwSet=v=>{arVw=v;store.set("ar-v",v);AR.dataset.vw=v;$$("#arVw button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===v))};
arVwSet(arVw);
$("#arVw").addEventListener("click",e=>{const b=e.target.closest("[data-v]");if(!b||b.dataset.v===arVw)return;arVwSet(b.dataset.v);arList()});
/* calendar: one month grid per month from the newest sitting back to the oldest (newest first); sitting days are tiles
   with the day number, a bar for how long they sat, opomene in the corner; search dims the days that don't match */
function arCal(hits,q){
 const all=arDays,hit=new Set(hits.map(d=>d.date)),by=new Map(all.map(d=>[d.date,d]));
 const today=bgDay(Date.now()),nx=arNext?new Date(arNext.at).toLocaleDateString("en-CA",{timeZone:"Europe/Belgrade"}):"";
 const ks=all.map(d=>d.date).sort();let [y,m]=ks[ks.length-1].split("-").map(Number);const [y0,m0]=ks[0].split("-").map(Number);
 let html="";
 for(;y>y0||(y===y0&&m>=m0);m===1?(m=12,y--):m--){
  const first=new Date(Date.UTC(y,m-1,1,12)),n=new Date(Date.UTC(y,m,0,12)).getUTCDate(),lead=(first.getUTCDay()+6)%7;
  let c="";for(let i=0;i<lead;i++)c+="<i></i>";
  for(let dd=1;dd<=n;dd++){const k=`${y}-${String(m).padStart(2,"0")}-${String(dd).padStart(2,"0")}`,d=by.get(k),wk=(lead+dd-1)%7>4;
   const cls=[k===today?"td":"",wk?"wk":""].filter(Boolean).join(" ");
   if(!d){c+=k===nx?`<span class="nx${cls?" "+cls:""}" title="Sledeća sednica"><b class="px">${dd}</b>${AI.sat}</span>`:`<span${cls?` class="${cls}"`:""}><b class="px">${dd}</b></span>`;continue}
   const live=apiLive&&k===today;
   c+=`<a href="#arhiva" data-ard="${k}"${arDay&&arDay.date===k?' aria-current="true"':""} class="on${cls?" "+cls:""}${live?" lv":""}${arNv(d)?" nv":""}${q&&!hit.has(k)?" dim":""}" aria-label="${arEsc(arTitle(d)+", "+d.ses+(d.op?", opomene: "+d.op:"")+(d.gl?", glasanja: "+d.gl:""))}"><b class="px">${dd}</b>${d.op||d.gl?`<span class="mk">${d.op?`<span class="op">${AI.op}<span class="px">${d.op}</span></span>`:""}${d.gl?`<span class="gl">${AI.glas}<span class="px">${d.gl}</span></span>`:""}</span>`:""}</a>`}
  html+=`<div class="ar-mon"><span>${arMonName(first)}</span></div><div class="ar-cal"><div class="ar-wd">${["P","U","S","Č","P","S","N"].map(x=>`<span>${x}</span>`).join("")}</div><div class="ar-g">${c}</div></div>`}
 return html}
$("#arQ").addEventListener("input",arList);
$("#arQx").onclick=()=>{$("#arQ").value="";arList();$("#arQ").focus()};
$("#arDays").addEventListener("click",e=>{const a=e.target.closest("[data-ard]");if(!a)return;e.preventDefault();const d=arDays.find(x=>x.date===a.dataset.ard);
 if(apiLive&&d.date===bgDay(Date.now())){setTab("live");return}arOpen(d)});

/* views: list / day / play; the back button of the phone walks back through them */
function arView(v,push){const ch=AR.dataset.v!==v;AR.dataset.v=v;if(v!=="play")arPause();if(push)history.pushState({ar:v},"");if(ch)scrollTo(0,0)}
/* a hash link elsewhere on the site also fires popstate (state null): only act when the view really changes */
addEventListener("popstate",e=>{let v=e.state&&e.state.ar||"list";if(!arDay)v="list";if(v===AR.dataset.v)return;arView(v);if(v==="day")arRenderDay()});

let arErr=false;
/* back to the list / calendar the way the back button walks (day and play are history entries) */
function arHome(){const s=history.state&&history.state.ar;if(s)history.go(s==="play"?-2:-1);else if(AR.dataset.v!=="list")arView("list")}
async function arOpen(d){if(d.kind==="odb"){arOpenOdb(d);return}arMarkSeen([arK(d)],true);arNEdit=false;arNDraft=null;arDay=d;arList();arAll=false;arTab="pre";arFilt="sve";arPosMp=null;arView("day",true);arFetchDay(d)}
async function arFetchDay(d){arDoc=null;arTot=null;arOps=[];arGls=[];arErr=false;arRenderDay();
 try{const [r]=await Promise.all([fetch("/api/arhiva/day?d="+encodeURIComponent(d.date)),arPotvrde()]);const j=await r.json();if(j.error)throw j.error;arDoc=j}catch(e){arErr=true}
 if(arDay===d){if(!arErr)arPrep();arRenderDay()}}
/* clock at a day second: the last speech before it with a clock, plus the seconds since */
function arClockAt(t,sec){const S=arDoc&&arDoc.speeches||[];let b=null;for(const s of S){if(s[0]>t+.5)break;if(s[4])b=s}
 if(!b)b=S.find(s=>s[4]);/* before the first speech: count back from it */
 if(!b)return arMss(t);const [h,m]=b[4].split(":").map(Number),x=Math.max(0,Math.round(h*3600+m*60+(t-b[0])));const hh=Math.floor(x/3600)%24,mm=Math.floor(x%3600/60),ss=x%60;
 return hh+":"+String(mm).padStart(2,"0")+(sec?":"+String(ss).padStart(2,"0"):"")}
/* what the day page and the recording share: talk time per MP, the events */
let arTot=null,arOps=[],arGls=[];
/* the chair's turns are left out of "who spoke most" (they stay in the list of the recording) */
let arPv=[],arPend=[];
function arPrep(){const D=arDoc;arTot=new Map();arOps=[];arGls=[];arPend=[];if(!D)return;
 D.speeches.forEach(s=>{const m=arMp(s[2]);if(!m||s[6])return;const o=arTot.get(m)||{t:0,n:0};o.t+=s[1];o.n++;arTot.set(m,o)});
 arOps=(D.ev||[]).filter(e=>e.k==="opomena");arGls=(D.ev||[]).filter(e=>e.k==="glasanje");
 /* opomene visitors confirmed join the sure ones; open ones wait for answers */
 (D.cand||[]).forEach(c=>{const v=arPv.find(x=>Math.abs(x.at-c.at)<.2);
  if(v&&v.st==="da"){const m=arMp(v.mp);arOps.push({k:"opomena",at:c.at,mp:v.mp,name:m?m.name:"",t:c.t,potvrda:1})}
  else if(!v||!v.st)arPend.push({...c,my:v?v.my:null})});
 arOps.sort((a,b)=>a.at-b.at)}
async function arPotvrde(){if(!arDay)return;try{const r=await fetch("/api/arhiva/potvrde?d="+arDay.date,{cache:"no-store"});arPv=await r.json()}catch(e){arPv=[]}}
const arRes=r=>r?[r.za!=null?`za ${r.za}`:"",r.protiv!=null?`protiv ${r.protiv}`:"",r.uzdrzano?`uzdržano ${r.uzdrzano}`:""].filter(Boolean).join(" · "):"";
/* a day still loading: grey blocks in the day page's own order (Ukratko, Dnevni red, map + Najviše govorili) */
const arSkSec=b=>`<section class="ar-sec"><i class="sk skh"></i>${b}</section>`;
const arSkel=d=>(d.obrada?"":arSkSec(skRows(3,20))+arSkSec(skRows(1,96)))+`<section class="ar-sec">${skRows(1,192)}<i class="sk skh"></i>${skRows(5,56)}</section>`;
function arRenderDay(){const d=arDay;if(!d)return;if(d.kind==="odb"){arRenderOdb();return}const D=arDoc;
 const list=arTot?[...arTot.entries()].sort((a,b)=>b[1].t-a[1].t):[];
 const arTt=list.reduce((s,[,o])=>s+o.t,0);
 const rows=(arAll?list:list.slice(0,5)).map(([m,o],k)=>`<li><button type="button" data-arm="${m.id}"><span class="rk">${k+1}</span><span class="sph" style="--gc:${SH[m.g]}${m.ph?`;background-image:url(/p/${m.id})`:""}"></span><span class="nm"><b>${arEsc(m.name)}</b><small>${arEsc(arGroup(m))}</small></span>${xStats(o.n||1,o.t,arTt,arMss)}</button></li>`).join("");
 const span=d.first_clock?`${d.first_clock}–${d.last_clock||""}`:"";
 const ukr=arUkr(D);
 const play=(at,label)=>`<button type="button" class="ar-pl" data-art="${at}" aria-label="${arEsc(label)}">${AI.play}</button>`;
 const dt=arDate(d.date),mn=AR_MON[dt.getUTCMonth()],tm=Math.round(d.total_s/60),tile=(ic,v,l)=>`<div role="img" aria-label="${l}: ${v}"><span class="ar-kv">${ic}<b class="px">${v}</b></span></div>`;
 const none=t=>`<p class="ar-none">${t}</p>`;
 arPanels={gov:arTot?`${seatMap(arTot)}<ol class="xlist">${rows}</ol>${list.length>5?`<button type="button" class="ar-more${arAll?" up":""}" id="arMore" aria-label="${arAll?"Prikaži manje":"Prikaži sve ("+list.length+")"}">${AI.down}</button>`:""}`:'<div id="arDErr"></div>',
  op:arOps.length?`<ol class="ar-rows">${arOps.map(e=>{const m=arMp(e.mp);return `<li>${AI.op}<span class="ar-rt"><b>${arEsc(m?m.name:e.name||"Opomena")}</b><small>${arEsc(arGroup(m))}${e.drugu?" · druga opomena":""}</small></span><span class="px ar-tm">${arClockAt(e.at)}</span>${play(e.at,"Pusti opomenu")}</li>`}).join("")}</ol>`:none("Nema opomena."),
  gl:arGls.length?`<ol class="ar-rows">${arGls.map(e=>`<li>${arPass(e.p)}<span class="ar-rt"><b>${arEsc(e.h||e.t)}</b><small>${arEsc(arRes(e.r)||e.o)}</small></span><span class="px ar-tm">${arClockAt(e.at)}</span>${play(e.at,"Pusti glasanje")}</li>`).join("")}</ol>`:none("Nema glasanja.")};
 const pre=(ukr.length?`<h4 class="ar-sh">Pregled sednice</h4><ul class="ar-ukr">${ukr.map(x=>`<li>${arEsc(x)}</li>`).join("")}</ul>`:"")+(D&&D.agenda&&D.agenda.length?`<h4 class="ar-sh">Dnevni red</h4><ol class="ar-rows">${D.agenda.map(a=>`<li><span class="ar-an px">${a[0]}</span><span class="ar-rt">${arEsc(a[2])}</span><span class="px ar-tm">${arClockAt(a[1])}</span>${play(a[1],"Pusti od ove tačke")}</li>`).join("")}</ol>`:"");
 arPanels.pre=pre;if(arTab==="pre"&&!pre&&D)arTab="gov";
 const tabs=[...(pre||!D?[["pre",AI.list,"Pregled",0]]:[]),["gov",AI.mp,"Govornici",list.length],["op",AI.op,"Opomene",arOps.length],["gl",AI.glas,"Glasanja",arGls.length]];
 $("#arDay").innerHTML=`<div class="ar-h"><div class="ar-ttl"><div class="ar-dr"><button type="button" class="ar-back" id="arDBack" aria-label="Nazad">${AI.back}</button><b class="ar-d">${dt.getUTCDate()}.</b><span class="ar-dm"><span>${mn}</span><span>${AR_WDL[dt.getUTCDay()].toLowerCase()}</span></span>${arSvBtn(d)}</div><h2>${arEsc(d.ses||"Sednica")}</h2><p>${d.dan?`<span>${d.dan}. dan</span>`:""}${tm?`<span class="ar-dur">${AI.sat}<span class="px">${Math.floor(tm/60)}:${String(tm%60).padStart(2,"0")}</span></span>`:""}</p>${arNextLine(d)}</div>
<div class="ar-note" id="arNote"></div>
</div>
${d.obrada?`<div class="ar-wait"><span>${AI.pesak}</span><span><b>U obradi</b><small>Sažetak, opomene i glasanja stižu sa stenografskim beleškama.</small></span></div>`:""}
${!D&&!arErr?arSkel(d):""}
${!D&&!arErr?"":`<section class="ar-sec"><div class="ar-tabs" role="tablist">${tabs.map(([k,ic,l,n])=>`<button type="button" role="tab" data-at="${k}" aria-selected="${k===arTab}" aria-label="${l}">${ic}${n?`<b class="px">${n}</b>`:""}</button>`).join("")}</div><div id="arPanel" role="tabpanel">${arPanels[arTab]||""}</div></section>`}
${D?`<button type="button" class="ar-go" id="arGo">${AI.play}Gledaj snimak</button>`:""}`;
 apply($("#arDay"));
 const de=$("#arDErr");if(de)failBox(de,()=>arFetchDay(d));
 arPanelBind();
 $("#arDBack").onclick=()=>history.state&&history.state.ar?history.back():arView("list");arNoteInit(d);
  const go=$("#arGo");if(go)go.onclick=()=>arPlay(null,null)}
function arPanelBind(){const mo=$("#arMore");if(mo)mo.onclick=()=>{arAll=!arAll;arRenderDay()}}
$("#arDay").addEventListener("click",e=>{const t=e.target.closest("[data-at]");if(t){arTab=t.dataset.at;document.querySelectorAll("#arDay [data-at]").forEach(x=>x.setAttribute("aria-selected",x===t));const p=$("#arPanel");p.innerHTML=arPanels[arTab];apply(p);arPanelBind();return}
 const b=e.target.closest("[data-arm]");if(b){arPlay(Number(b.dataset.arm),null);return}
 const p=e.target.closest("[data-art]");if(p)arPlay(null,Number(p.dataset.art))});

/* recording: one YouTube player of our own (the live one keeps the live stream), our controls, the day as one strip.
   The day plays its parts back to back: at a part's end the next one loads (or, inside one stream, we jump over the pause). */
let arCurM=null,arAutoMt=false,arP=null,arReady=false,arPi=0,arFilt="sve",arPosMp=null,arCurI=-1,arScrollAt=0,arRate=1,arStartAt=0,arWant=null;
const arPct=v=>Math.max(0,Math.min(100,v)).toFixed(3)+"%";
const arPos=t=>arDoc&&arDoc.total?t/arDoc.total*100:0;
/* rows of the list: speeches (short chair turns left out), agenda items, events */
let arRows=[];
function arBuildRows(){const D=arDoc,r=[];if(!D){arRows=r;return}
 (D.agenda||[]).forEach(a=>r.push({k:"t",at:a[1],a}));
 D.speeches.forEach((s,i)=>{if(s[6]&&s[1]<45)return;r.push({k:"s",at:s[0],s,i})});
 arOps.forEach(e=>r.push({k:"opomena",at:e.at,e}));arGls.forEach(e=>r.push({k:"glasanje",at:e.at,e}));
 r.sort((a,b)=>a.at-b.at||(a.k==="t"?-1:1));arRows=r}
const arShow=x=>arFilt==="sve"?true:arFilt==="op"?x.k==="opomena":arFilt==="gl"?x.k==="glasanje":x.k==="s"&&x.s[2]===arPosMp;
function arRenderStrip(){const D=arDoc;if(!D)return;
 const dim=arFilt==="op"||arFilt==="gl";
 $("#arBar").innerHTML=D.speeches.map(s=>{const w=arWho(s),off=dim||(arFilt==="pos"&&s[2]!==arPosMp);return `<i class="${off?"off":""}" style="left:${arPct(arPos(s[0]))};width:${arPct(Math.max(.25,arPos(s[1])))};background:${w.c}"></i>`}).join("")
  +D.parts.slice(1).map(p=>`<u style="left:${arPct(arPos(p.at))}"></u>`).join("");
 /* markers above the strip: one per moment, or one with a count where several fall close together (a run of votes);
    a thin tick on the strip for each of them */
 const evs=[...(arFilt==="gl"||arFilt==="pos"?[]:arOps.map(e=>({k:"opomena",at:e.at}))),...(arFilt==="op"||arFilt==="pos"?[]:arGls.map(e=>({k:"glasanje",at:e.at})))].sort((a,b)=>a.at-b.at);
 const cl=[];evs.forEach(e=>{const p=arPos(e.at),c=cl.filter(x=>x.k===e.k).pop();if(c&&p-c.p1<3.5){c.p1=p;c.at.push(e.at)}else cl.push({k:e.k,p0:p,p1:p,at:[e.at]})});
 $("#arMk").innerHTML=cl.map(c=>`<button type="button" data-art="${c.at[0]}" style="left:${arPct(Math.min(96,Math.max(2,(c.p0+c.p1)/2)))}" aria-label="${c.k==="opomena"?"Opomen"+(c.at.length>1?"e":"a"):"Glasanj"+(c.at.length>1?"a":"e")}${c.at.length>1?" ("+c.at.length+")":""} u ${arClockAt(c.at[0])}">${c.k==="opomena"?AI.op:AI.glas}${c.at.length>1?`<b class="px">${c.at.length}</b>`:""}</button>`).join("");
 $("#arBar").insertAdjacentHTML("beforeend",evs.map(e=>`<s class="${e.k==="opomena"?"op":""}" style="left:${arPct(arPos(e.at))}"></s>`).join(""));}
let arOpenRuns=new Set();
function arRenderTok(){let html="";const vis=[];arRows.forEach((x,j)=>{if(arShow(x)&&!(x.k==="t"&&arFilt!=="sve"))vis.push([x,j])});
 const row=(x,j)=>{
  if(x.k==="t")return `<li class="gap">Tačka ${x.a[0]} · ${arEsc(x.a[2])}</li>`;
  if(x.k==="s"){const w=arWho(x.s);return `<li><button type="button" data-arj="${j}"><span class="t px">${arClockAt(x.at)}</span><i style="background:${w.c}"></i><span class="nm"><b>${arEsc(w.name)}</b><small>${arEsc(w.g)}</small>${x.s[5]?`<span class="sum">${arEsc(x.s[5])}</span>`:""}</span><span class="d px">${arMss(x.s[1])}</span></button></li>`}
  const e=x.e,m=arMp(e.mp);
  return `<li><button type="button" data-arj="${j}" class="ev"><span class="t px">${arClockAt(x.at)}</span>${e.k==="opomena"?AI.op:arPass(e.p)}<span class="nm"><b>${arEsc(e.k==="opomena"?(m?m.name:e.name||"Opomena"):(e.h||e.t))}</b><small>${e.k==="opomena"?"Opomena"+(e.drugu?" · druga":""):arEsc(arRes(e.r)||"Glasanje")}</small></span></button></li>`};
 /* three or more votes in a row fold into one line (open it to see them all); the Glasanja filter shows them all */
 for(let i=0;i<vis.length;i++){const [x,j]=vis[i];
  if(arFilt==="sve"&&x.k==="glasanje"){let n=i;while(n+1<vis.length&&vis[n+1][0].k==="glasanje")n++;
   if(n-i>=2&&!arOpenRuns.has(j)){const last=vis[n][0];html+=`<li><button type="button" class="ev run" data-arrun="${j}"><span class="t px">${arClockAt(x.at)}</span>${AI.glas}<span class="nm"><b>${n-i+1} glasanja</b><small>${arClockAt(x.at)}–${arClockAt(last.at)}</small></span><span class="d">›</span></button></li>`;i=n;continue}}
  html+=row(x,j)}
 $("#arTok").innerHTML=html||'<li class="gap">Nema govora.</li>';apply($("#arTok"));arCurI=-1}
function arChips(){const fo=$("#arFOp"),fg=$("#arFGl");
 fo.hidden=!arOps.length;fo.innerHTML=`${AI.op}<span class="px">${arOps.length}</span>`;fo.setAttribute("aria-label","Opomene");
 fg.hidden=!arGls.length;fg.innerHTML=`${AI.glas}<span class="px">${arGls.length}</span>`;fg.setAttribute("aria-label","Glasanja");
 [["#arFAll","sve"],["#arFOp","op"],["#arFGl","gl"],["#arFPos","pos"]].forEach(([s,f])=>$(s).setAttribute("aria-pressed",arFilt===f));
 const m=arFilt==="pos"?arMp(arPosMp):null,sel=$("#arSel");sel.hidden=!m;
 if(m){const o=arTot&&arTot.get(m);sel.innerHTML=`<i style="background:${SH[m.g]}"></i><b>${arEsc(m.name)}</b>${o?`<small class="px">${o.n}× · ${arMss(o.t)}</small>`:""}<button type="button" id="arSelX" aria-label="Poništi">${AI.x}</button>`;apply(sel);$("#arSelX").onclick=()=>arFilter("sve")}}
function arFilter(f,mp){arFilt=f;if(f==="pos")arPosMp=mp;$("#arPos").hidden=true;arChips();arRenderStrip();arRenderTok();arTick(true)}
function arPlay(mp,at){const d=arDay,D=arDoc;if(!d||!D)return;arView("play",true);
 const od=d.kind==="odb";AR.classList.toggle("odbp",od);
 if(od){$("#arPT").textContent=odbName(d.b);$("#arPS").textContent=[arOdbSub({...d,t:null}),arTitle(d)].join(" · ");arOdbPlay()}
 else{$("#arPT").textContent=arTitle(d);$("#arPS").innerHTML=arSub(d);$("#arOi").innerHTML="";$("#arTicks").innerHTML="";$("#arPh").hidden=false}
 apply($(".ar-top"));
 arBuildRows();arFilt=mp!=null?"pos":"sve";arPosMp=mp;arChips();arRenderStrip();arRenderTok();
 let t=at;if(t==null&&mp!=null){const s=D.speeches.find(x=>x[2]===mp);if(s)t=s[0]-2}
 if(t==null){try{const r=JSON.parse(store.get("arhiva-poz")||"null");if(r&&r.d===arPozK(d))t=r.t}catch(e){}}
 if(t==null)t=Math.max(0,(D.speeches[0]?D.speeches[0][0]:0)-3);
 try{if(ytReady)yt.pauseVideo()}catch(e){}
 arSeek(Math.max(0,t))}
/* day second → part and its video second */
const arPozK=d=>d.kind==="odb"?"o:"+d.id:d.date;
const arPartAt=t=>{const P=arDoc.parts;let i=0;for(let k=0;k<P.length;k++)if(P[k].at<=t+.01)i=k;return i};
function arSeek(t){const D=arDoc;if(!D)return;t=Math.max(0,Math.min(D.total-1,t));const i=arPartAt(t),p=D.parts[i],vt=p.s0+Math.max(0,t-p.at);arPi=i;arScrollAt=0;
 if(arP&&!!arP.mp4!==arIsMp4(p.v))arKill();
 if(!arP){arStartAt=vt;arWant=p.v;arMake(p.v,vt);return}
 if(!arReady){arWant=p.v;arStartAt=vt;return}
 let cur=null;try{cur=(arP.getVideoData()||{}).video_id}catch(e){}
 try{if(cur===p.v){arP.seekTo(vt,true);arP.playVideo()}else arP.loadVideoById({videoId:p.v,startSeconds:vt})}catch(e){}
 setTimeout(()=>arTick(true),250)}
/* YouTube no longer has a video (removed, private, blocked: onError) → the broadcaster's own mp4s of the same parts (doc.vn,
   one per distinct video of the day, in order; videonet.mjs). The whole day switches, so arNow keeps matching parts by video. */
const arIsMp4=v=>/^https?:/.test(v||"");
function arKill(){try{arP&&arP.destroy()}catch(e){}arP=null;arReady=false;const w=$("#arVid"),o=$("#arYt");if(o)o.remove();const d=document.createElement("div");d.id="arYt";w.prepend(d)}
function arFallback(){const D=arDoc;if(!D||D._vn||!D.vn||!D.vn.length)return;const vids=[...new Set(D.parts.map(p=>p.v))];
 /* only a day made of the uploaded parts themselves (one video per part, from its second 0): those are the broadcaster's cuts.
    A day made of stretches of one live stream (s0 = stream seconds) does not line up with the files (they start later and leave the pauses out),
    unless the server mapped it onto the uploads (up = 1, PARTS_FIX in arhiva.js). */
 if(vids.length!==D.vn.length||!D.up&&(vids.length!==D.parts.length||D.parts.some(p=>p.s0>1)))return;
 let t=0;const n=arNow();t=n?n.t:(D.parts[arPi]?D.parts[arPi].at+Math.max(0,arStartAt-D.parts[arPi].s0):0);
 D.parts.forEach(p=>{p.v=D.vn[vids.indexOf(p.v)]});D._vn=true;arKill();arSeek(t)}
function arMake(v,vt){if(arIsMp4(v)){arP=mp4Player("arYt",v,vt,{onReady:()=>{arReady=true;arAutoMt=false;try{arP.setPlaybackRate(arRate)}catch(x){}if(arWant!==v)arP.loadVideoById({videoId:arWant,startSeconds:arStartAt});else arP.playVideo()},
  onStateChange:e=>{if(e.data===0)arNextPart()},
  onMeta:d=>{const D=arDoc,p=D&&D.parts[arPi];if(p&&!p.dur&&d&&D.parts.length===1){p.dur=d;D.total=d;arRenderStrip()}}});return}
 const go=()=>{arP=new YT.Player("arYt",{host:"https://www.youtube-nocookie.com",width:"100%",height:"100%",videoId:v,
  playerVars:{start:Math.floor(vt),autoplay:1,controls:0,disablekb:1,fs:0,rel:0,modestbranding:1,playsinline:1,iv_load_policy:3},
  events:{onReady:e=>{arReady=true;arAutoMt=false;try{arP.setPlaybackRate(arRate)}catch(x){}if(arWant!==v)arP.loadVideoById({videoId:arWant,startSeconds:arStartAt});else{e.target.seekTo(arStartAt,true);e.target.playVideo()}},
   onStateChange:e=>{if(e.data===0)arNextPart()},onError:()=>arFallback()}})};
 if(window.YT&&YT.Player)go();else{if(!document.querySelector('script[src*="youtube.com/iframe_api"]')){const sc=document.createElement("script");sc.src="https://www.youtube.com/iframe_api";document.head.appendChild(sc)}
  const w=setInterval(()=>{if(window.YT&&YT.Player){clearInterval(w);go()}},250)}}
function arNextPart(){const D=arDoc;if(!D||arPi>=D.parts.length-1)return;arSeek(D.parts[arPi+1].at+.1)}
function arPause(){try{if(arP&&arReady)arP.pauseVideo()}catch(e){}}
/* where in the day we are, from the player: its video and second, inside the current part (or another part of the same video) */
function arNow(){const D=arDoc;if(!D||!arP||!arReady)return null;let ct=0,v=null;try{ct=arP.getCurrentTime()||0;v=(arP.getVideoData()||{}).video_id}catch(e){return null}
 const P=D.parts,ok=k=>P[k]&&P[k].v===v&&ct>=P[k].s0-2&&ct<=P[k].s0+P[k].dur+2;
 if(!ok(arPi)){const k=P.findIndex((p,j)=>ok(j));if(k>=0)arPi=k}
 const p=P[arPi];return{t:p.at+Math.max(0,ct-p.s0),ct,p}}
let arSaved=0,dragX=null;
function arTick(force){if(AR.dataset.v!=="play"||!arDoc)return;const D=arDoc,n=arNow();let st=-1;try{st=arP&&arReady?arP.getPlayerState():-1}catch(e){}
 const on=st===1||st===3;$("#arVid").classList.toggle("on",on);$("#arPP").innerHTML=on?AI.pause:AI.play;{const bg=$("#arBig"),ic=on?"pause":"play";if(bg.dataset.i!==ic){bg.dataset.i=ic;bg.innerHTML=AI[ic];bg.setAttribute("aria-label",on?"Pauza":"Pusti")}}$("#arPP").setAttribute("aria-label",on?"Pauza":"Pusti");
 if(n&&on&&n.ct>=n.p.s0+n.p.dur-.4&&arPi<D.parts.length-1){arNextPart();return}
 const t=n?n.t:0,od=AR.classList.contains("odbp"),hp=arPct(dragX!=null?dragX:arPos(t));$("#arHead").style.left=hp;$("#arStrip").style.setProperty("--p",hp);
 $("#arClock").textContent=od?arMss(dragX!=null?dragX/100*D.total:t)+" / "+arMss(D.total):arClockAt(dragX!=null?dragX/100*D.total:t,true);
 if(od){if(on&&Date.now()-arSaved>3000){arSaved=Date.now();store.set("arhiva-poz",JSON.stringify({d:arPozK(arDay),t}))}return}
 let si=-1;for(let k=0;k<D.speeches.length;k++){if(D.speeches[k][0]<=t+1)si=k;else break}
 const s=si>=0?D.speeches[si]:null,inside=s&&t<=s[0]+s[1]+3,w=inside?arWho(s):null;
 $("#arName").textContent=w?w.name:(si<0?"Početak sednice":"Narodna skupština");$("#arMeta").textContent=w?[w.g,arMss(s[1])].filter(Boolean).join(" · "):"";
 arCurM=w&&w.m||null;{const mt=!!(arCurM&&muted.has(arCurM));if(arP&&arReady&&mt!==arAutoMt){try{mt?arP.mute():arP.unMute()}catch(e){}arAutoMt=mt}}/* a muted MP is silent in the recording too */
 const ph=$("#arPh");ph.style.setProperty("--gc",w&&w.m?w.c:"transparent");ph.style.backgroundImage=w&&w.m&&w.m.ph?`url(/p/${w.m.id})`:"none";
 {const v=arNav(t);$("#arNext").disabled=v.k>=v.L.length;$("#arPrev").disabled=v.cur<0||(v.cur===0&&t-v.L[0].at<=4)}/* prev/next grey out at the ends of the (filtered) list */
 /* the row of now: the last visible row that has started */
 let j=-1;for(let k=0;k<arRows.length;k++){const x=arRows[k];if(x.at>t+1)break;if(arShow(x)&&x.k!=="t")j=k}
 if(j!==arCurI||force){arCurI=j;$$("#arTok button.on").forEach(b=>b.classList.remove("on"));const b=$(`#arTok [data-arj="${j}"]`);
  if(b){b.classList.add("on");if(arDesk()){if(Date.now()-arScrollAt>6000){const tk=$("#arTok"),r=b.getBoundingClientRect(),c=tk.getBoundingClientRect();if(r.top<c.top||r.bottom>c.bottom)tk.scrollBy({top:r.top-c.top-c.height/3,behavior:reduce?"auto":"smooth"})}}else if(Date.now()-arScrollAt>6000){const r=b.getBoundingClientRect(),top=$(".ar-stick").getBoundingClientRect().bottom;if(r.top<top||r.bottom>innerHeight-90)scrollBy({top:r.top-top-8,behavior:reduce?"auto":"smooth"})}}}
 arAskShow(t);arPslTick(t);
 if(on&&Date.now()-arSaved>3000){arSaved=Date.now();store.set("arhiva-poz",JSON.stringify({d:arPozK(arDay),t}))}}
/* a moment we weren't sure of: signed-in visitors are asked, once, while it plays (from just before to 2 min after) */
let arAskC=null,arAskStep=0;
function arAskShow(t){const box=$("#arAsk");let me_=null;try{me_=me}catch(e){}
 const c=me_&&arFilt!=="pos"?arPend.find(c=>c.my==null&&t>=c.at-5&&t<=c.at+120):null;
 if(c===arAskC)return;arAskC=c;arAskStep=0;box.hidden=!c;if(c)arAskDraw()}
function arAskDraw(){const c=arAskC,box=$("#arAsk");if(!c)return;
 box.innerHTML=arAskStep===0?`${AI.op}<span>Da li je ovde izrečena opomena?</span><button type="button" data-ask="da">Da</button><button type="button" data-ask="ne">Ne</button>`
  :`<span>Kome?</span>${c.opts.map(id=>{const m=arMp(id);return m?`<button type="button" data-ask="mp" data-mp="${id}">${arEsc(m.name)}</button>`:""}).join("")}<button type="button" data-ask="nz">Ne znam</button>`;apply(box)}
$("#arAsk").addEventListener("click",async e=>{const b=e.target.closest("[data-ask]"),c=arAskC;if(!b||!c)return;const k=b.dataset.ask;
 if(k==="da"&&c.opts.length&&arAskStep===0){arAskStep=1;arAskDraw();return}
 const body={d:arDay.date,at:c.at,da:k==="ne"?0:1,mp:k==="mp"?Number(b.dataset.mp):null};c.my=body.da;
 $("#arAsk").innerHTML="<span>Hvala.</span>";setTimeout(()=>{if(arAskC===c){$("#arAsk").hidden=true}},1500);
 try{await fetch("/api/arhiva/potvrde",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});await arPotvrde();arPrep();arRenderStrip();arRenderTok();arChips()}catch(x){}});
setInterval(()=>arTick(false),400);
addEventListener("scroll",()=>{if(AR.dataset.v==="play")arScrollAt=Date.now()},{passive:true});
addEventListener("touchmove",()=>{if(AR.dataset.v==="play")arScrollAt=Date.now()},{passive:true});
/* desktop: the list scrolls inside its own column; a wheel over it counts as the viewer scrolling */
$("#arTok").addEventListener("wheel",()=>{arScrollAt=Date.now()},{passive:true});
function arDesk(){return matchMedia("(min-width:761px)").matches}
$("#arTok").addEventListener("click",e=>{const g=e.target.closest("[data-arrun]");if(g){arOpenRuns.add(+g.dataset.arrun);arRenderTok();arTick(true);return}
 const b=e.target.closest("[data-arj]");if(!b)return;const x=arRows[+b.dataset.arj];arSeek(x.k==="s"?x.at-2:x.at-1)});
$("#arMk").addEventListener("click",e=>{const b=e.target.closest("[data-art]");if(b)arSeek(Number(b.dataset.art)-1)});
const arToggle=()=>{try{const s=arP.getPlayerState();s===1||s===3?arP.pauseVideo():arP.playVideo()}catch(e){}};
/* taps like the live player (see tapBind in 76-player.js): one tap shows the play/pause button for 3 s without pausing, double tap on a side skips 15 s, in the middle play/pause */
let arCtlT=0;const arFeed={sum:0,at:0,t:0};
function arCtl(show){clearTimeout(arCtlT);$("#arVid").classList.toggle("ctl",show);if(show)arCtlT=setTimeout(()=>$("#arVid").classList.remove("ctl"),3000)}
const arBump=()=>{arToggle();arCtl(true)};
tapBind($("#arShield"),{one:()=>arCtl(!$("#arVid").classList.contains("ctl")),jump:d=>{arSeek(arCur()+d*15);jumpFeed($("#arJump"),d*15,arFeed)},mid:arBump});
$("#arPP").onclick=arToggle;$("#arBig").innerHTML=AI.play;$("#arBig").onclick=arBump;
const arCur=()=>{const n=arNow();return n?n.t:0};
$("#arB15").onclick=()=>arSeek(arCur()-15);$("#arF15").onclick=()=>arSeek(arCur()+15);
$("#arSpd").onclick=()=>{const R=[1,1.25,1.5,2];arRate=R[(R.indexOf(arRate)+1)%R.length];try{arP.setPlaybackRate(arRate)}catch(e){}$("#arSpd").textContent=String(arRate).replace(".",",")+"×"};
/* speaker profile: tap the photo; lies over the list like the Poslovnik bubble, with mute (the only mute control in the archive) and × */
function arProf(m){const f=isF(m),party=m.party?c2l(m.party):(f?"Nestranačka":"Nestranački"),on=muted.has(m),o=arTot&&arTot.get(m),box=$("#arPslB");
 const fact=(k,v,c)=>v?`<div class="fact${c?" "+c:""}"><small>${k}</small><span>${arEsc(v)}</span></div>`:"";
 box.dataset.mp=m.i;box.innerHTML=`<div class="xin"><div class="phead">${phm(m,`<span class="pph"${m.ph?` style="background:var(--seat) url(/p/${m.id}) center 20%/cover"`:""}></span>`)}<div class="pname"><h3>${arEsc(m.name)}</h3>${o?`<small class="pspoke"><span class="nt">${o.n}× · ${arMss(o.t)}</span></small>`:""}</div><span class="pact"><button type="button" class="pib" data-pmute aria-pressed="${on}" aria-label="${on?"Uključi zvuk za":"Utišaj kad god govori:"} ${arEsc(m.name)}">${on?I_POFF:I_PON}</button><button type="button" class="pib" data-pclose aria-label="Zatvori profil">${I_X}</button></span></div>
<div class="facts">${fact("Stranka",party,"w2")}${fact("Godište",m.by?m.by+".":"")}${fact("Mesto",c2l(m.place))}${fact("Zanimanje",c2l(m.prof),"w2")}</div><p class="bio">${arEsc(bio(m))}</p></div>`;
 apply(box);box.hidden=false;arPslFit()}
$("#arPh").addEventListener("click",()=>{const m=AR.classList.contains("odbp")?arOdbCh:arCurM;if(!m)return;arPslShut();arProf(m);$("#arPslB").scrollTop=0});
$("#arPslB").addEventListener("click",e=>{const b=e.target.closest("[data-pmute],[data-pclose]");if(!b)return;
 if(b.hasAttribute("data-pclose"))return arPslShut();
 const m=mps.find(x=>String(x.i)===$("#arPslB").dataset.mp);if(m){toggleMute(m);arProf(m);arTick(true)}});
/* previous / next: the rows of the list as it is filtered */
const arNav=t=>{const L=arRows.filter(x=>arShow(x)&&x.k!=="t");let k=L.findIndex(x=>x.at>t+1);if(k<0)k=L.length;return{L,k,cur:k-1}};
const arStep=dir=>{const t=arCur(),{L,k,cur}=arNav(t);if(!L.length)return;
 const j=dir>0?k:(cur>=0&&t-L[cur].at>4?cur:cur-1);
 const x=L[Math.max(0,Math.min(L.length-1,j))];arSeek(x.k==="s"?x.at-2:x.at-1)};
$("#arPrev").onclick=()=>arStep(-1);$("#arNext").onclick=()=>arStep(1);
/* strip: tap or drag to move through the day */
const arStripX=e=>{const r=$("#arBar").getBoundingClientRect();return Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100))};
function arTip(x){const D=arDoc,tip=$("#arTip");if(!D||!D.total){tip.hidden=true;return}const t=x/100*D.total;let html;
 if(AR.classList.contains("odbp"))html=`<b>${arMss(t)}</b>`;
 else{let s=null;for(const y of D.speeches){if(y[0]>t+.5)break;s=y}const w=s&&t<=s[0]+s[1]+3?arWho(s):null;html=`<b>${arClockAt(t,true)}</b>${w?`<small>${arEsc(w.name)}</small>`:""}`}
 tip.innerHTML=html;tip.hidden=false;const W=$("#arBar").getBoundingClientRect().width,tw=tip.offsetWidth/2;tip.style.left=Math.max(tw,Math.min(W-tw,x/100*W))+"px"}
$("#arStrip").addEventListener("pointerdown",e=>{if(!arDoc||e.target.closest("#arMk button"))return;dragX=arStripX(e);try{$("#arStrip").setPointerCapture(e.pointerId)}catch(x){}arTip(dragX);arTick(false)});
$("#arStrip").addEventListener("pointermove",e=>{if(dragX==null){if(e.pointerType==="mouse"&&!e.target.closest("#arMk"))arTip(arStripX(e));return}dragX=arStripX(e);arTip(dragX);arTick(false)});
$("#arStrip").addEventListener("pointerup",e=>{if(dragX==null)return;const t=dragX/100*arDoc.total;dragX=null;if(e.pointerType!=="mouse")$("#arTip").hidden=true;arSeek(t)});
$("#arStrip").addEventListener("pointercancel",()=>{dragX=null;$("#arTip").hidden=true});
$("#arStrip").addEventListener("pointerleave",()=>{if(dragX==null)$("#arTip").hidden=true});
/* filters */
$("#arFAll").onclick=()=>arFilter("sve");$("#arFOp").onclick=()=>arFilter("op");$("#arFGl").onclick=()=>arFilter("gl");
$("#arFPos").insertAdjacentHTML("afterbegin",AI.mp);/* person + voice, then the magnifier: speaker search */
$("#arFPos").onclick=()=>{const p=$("#arPos");p.hidden=!p.hidden;if(!p.hidden){$("#arPosQ").value="";arPosList();$("#arPosQ").focus()}};
function arPosList(){const q=sfold($("#arPosQ").value);
 $("#arPosL").innerHTML=[...(arTot||new Map()).entries()].filter(([m])=>!q||sfold(m.name).includes(q)).sort((a,b)=>b[1].t-a[1].t).map(([m,o])=>`<li><button type="button" data-arp="${m.id}"><i style="background:${SH[m.g]}"></i>${arEsc(m.name)}<small class="nt">${o.n||1}× · ${arMss(o.t)}</small></button></li>`).join("")||'<li class="m" style="padding:10px 4px">Nema takvog govornika.</li>';apply($("#arPosL"))}
$("#arPosQ").addEventListener("input",arPosList);
$("#arPosL").addEventListener("click",e=>{const b=e.target.closest("[data-arp]");if(!b)return;const mp=Number(b.dataset.arp);arFilter("pos",mp);const s=arDoc.speeches.find(x=>x[2]===mp);if(s)arSeek(s[0]-2)});
$("#arPBack").onclick=()=>history.state&&history.state.ar==="play"?history.back():(arView("day"),arRenderDay());
/* leaving the Arhiva tab stops the recording */
new MutationObserver(()=>{if(document.body.dataset.tab!=="arhiva")arPause()}).observe(document.body,{attributes:true,attributeFilter:["data-tab"]});
/* open to everyone */
/* a reload keeps the old {ar} history state, but the page starts on the list: forget it, or back / arHome land on a stale day */
if(history.state&&history.state.ar)history.replaceState(null,"");
document.body.classList.add("arh");arLoad();setTimeout(arLoadOdb,2500);

/* ---- Odbori: the committees' sittings (GET /api/odbori/arhiva, /api/odbori/sednica?id=), next to the plenary days.
   Skupština | Odbori at the top; a committee filter; a sitting's page has Pregled (the Assembly's report and the agenda)
   and Prisutni (the committee's table, who was there); the recording is the channel's upload, in the same player. */
function arKindSet(k,open){arSelReset();arKind=k;store.set("ar-k",k);AR.dataset.kind=k;$$("#arKind button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.k===k));
 arOfLabel();$("#arOm").hidden=true;$("#arQ").placeholder=k==="odb"?"Pretraži":"Pretraži bilo šta";$("#arOm").hidden=true;
 if(k==="odb")arLoadOdb();else arLoad();arList();
 if(open&&matchMedia("(min-width:761px)").matches){const L=k==="odb"?arOdbHits():arDays;if(L&&L.length)arOpen(L[0])}}
async function arLoadOdb(){if(arOdb||arOdbLoading)return;arOdbLoading=true;const box=$("#arDays");if(arKind==="odb")box.innerHTML=skRows(6,64);
 try{const [j]=await Promise.all([fetch("/api/odbori/arhiva").then(r=>r.json()),odbLoad()]);arOdb=(j.items||[]).map(x=>({...x,kind:"odb",date:x.d}))}catch(e){arOdbLoading=false;if(arKind==="odb")failBox(box,arLoadOdb);return}
 arOdbLoading=false;arSeedKind("odb",arOdb);arOfLabel();arRecent();if(arKind!=="odb")return;arList();
 if(matchMedia("(min-width:761px)").matches&&!arDay){const h=arOdbHits();if(h.length)arOpen(h[0])}}
/* a hearing is found by its topic, the people who spoke and who came (x.gs, one line each); the line that matches is shown */
const arGsLine=(x,ws)=>{if(!x.gs||!ws.length)return"";const W=x.gs.map(l=>sfold(l).split(/[^a-z0-9]+/));if(!ws.every(w=>W.some(l=>l.some(y=>y.startsWith(w)))))return"";
 let b=-1,n=0;W.forEach((l,i)=>{const c=ws.filter(w=>l.some(y=>y.startsWith(w))).length;if(c>n){n=c;b=i}});return b<0?"":`<span class="ar-hit ar-nt">${arMark(x.gs[b],ws)}</span>`};
/* Skupština's search: hearings where the name typed spoke or came */
function arHearHits(raw){const ws=sfold(raw).split(" ").filter(Boolean).map(arStem),L=(arOdb||[]).map(x=>[x,arGsLine(x,ws)]).filter(x=>x[1]);if(!L.length)return"";
 return `<div class="ar-mon"><span>Javna slušanja</span></div><ol class="ar-days gp">${L.map(([x,l])=>{const dt=arDate(x.d);return `<li class="ar-dh"><b>${dt.getUTCDate()}.</b><span>${AR_MON[dt.getUTCMonth()]}</span></li><li><a href="#arhiva" data-aro="${arEsc(x.id)}">${arCk}<span class="ar-c"><span class="ar-l1"><b class="ic">${jsRow(x.b)}<span>${arEsc(odbName(x.b))} – Javno slušanje</span></b></span>${l}</span></a></li>`}).join("")}</ol>`}
const arOdbHay=x=>(x._h||(x._h=sfold([odbName(x.b),odbFull(x.b),x.s,x.i||"",...(x.gs||[]),x.k==="javno"?"Javno slušanje":"",x.d,arTitle(x),`${arDate(x.d).getUTCDate()}. ${AR_MON[arDate(x.d).getUTCMonth()]}`].join(" | "))))+arNoteHay(x);
function arOdbHits(){const q=sfold($("#arQ").value),ws=q.split(" ").filter(Boolean).map(arStem);return (arOdb||[]).filter(x=>(!arOdbF||x.b===arOdbF)&&ws.every(w=>arOdbHay(x).includes(w))&&(!arSvF||arIsSv(x)))}
const arOrd=x=>x.k==="javno"?"Javno slušanje":x.o?["","Prva","Druga","Treća","Četvrta","Peta","Šesta","Sedma","Osma","Deveta","Deseta"][x.o]||x.o+".":"";
const arOdbLbl=x=>arOrd(x)?(x.k==="javno"?arOrd(x):arOrd(x)+" sednica"):x.k==="javno"?"Javno slušanje":"Sednica";
const arOdbSub=x=>[arOdbLbl(x),x.t].filter(Boolean).join(" · ");
const arOdbMeta=x=>`<span${x.k==="javno"?' class="armic"':""}>${x.k==="javno"?I_MIC:""}${arEsc(arOdbLbl(x))}</span>`;
/* a hearing: who spoke (an MP opens their page) and who came, from the official report */
const arGuests=g=>!g?"":(g.sp.length?`<h4 class="ar-sh">Govorili</h4><ol class="xlist args">${g.sp.map(p=>{const m=p.mp?arMp(p.mp):null,t=`<span class="nm"><b>${arEsc(m?m.name:p.name)}</b>${p.f||m?`<small>${arEsc(p.f||arGroup(m))}</small>`:""}</span>`;
 return `<li>${m?`<button type="button" data-arpm="${m.id}"><span class="sph" style="--gc:${SH[m.g]}${m.ph?`;background-image:url(/p/${m.id})`:""}"></span>${t}</button>`:`<div class="argst"><span class="argi">${I_MIC}</span>${t}</div>`}</li>`}).join("")}</ol>`:"")
 +(g.came.length?`<h4 class="ar-sh">Prisustvovali</h4><div class="ar-txt">${g.came.map(x=>`<p>${arEsc(x)}</p>`).join("")}</div>`:"");
function arListOdb(){const box=$("#arDays");if(!arOdb)return;const q=sfold($("#arQ").value);$("#arQx").hidden=!q;
 const hits=arOdbHits(),qws=q.split(" ").filter(Boolean).map(arStem);
 if(!arOdb.length){box.innerHTML='<p class="ar-none">Arhiva je još prazna.</p>';return}
 if(!hits.length){box.innerHTML=`<p class="ar-none">${arSvF&&!q?"Nema sačuvanih.":"Nema rezultata."}</p>`;return}
 if(arVwNow()==="cal"){box.innerHTML=arCalOdb(hits);apply(box);return}
 const today=bgDay(Date.now()),live=new Set(STREAMS.map(s=>s.b+"|"+today));let html="",mon="",day="";
 hits.forEach(x=>{const dt=arDate(x.d),k=x.d.slice(0,7);
  if(k!==mon){if(mon)html+="</ol>";mon=k;day="";html+=`<div class="ar-mon"><span>${arMonName(dt)}</span></div><ol class="ar-days gp">`}
  if(x.d!==day){day=x.d;html+=`<li class="ar-dh"><b>${dt.getUTCDate()}.</b><span>${arUnder(x.d,dt)}</span></li>`}
  const lv=live.has(x.b+"|"+x.d);
  html+=`<li><a href="#arhiva" data-aro="${arEsc(x.id)}"${arAt(x)}${arDay&&arDay.id===x.id?' aria-current="true"':""}>${arCk}${arVh(x)}<span class="ar-c"><span class="ar-l1"><b class="ic${lv?" lv":""}">${x.k==="javno"?jsRow(x.b):odbIcon(x.b)}<span>${arEsc(odbName(x.b))}${arOdbLbl(x)?` – ${arEsc(arOdbLbl(x))}`:""}</span></b></span><span class="ar-l2"><span class="ar-f">${arDu(x.dur)}${arSl("Prisutno",AI.mp,x.n)}${arSl("Tačke dnevnog reda",AI.list,x.a)}</span><span class="ar-s">${lv?'<span class="ar-tag live"><i class="sq"></i>uživo</span>':!x.yt.length&&!x.v&&!x.r?`<span class="ar-tag">${AI.pesak}snimak stiže</span>`:""}${arBm(x)}</span></span>${arGsLine(x,qws)}${arNt(x)}</span></a></li>`});
 box.innerHTML=html+"</ol>";apply(box)}
/* the calendar: days with sittings carry a number; one sitting opens, several fill the search with that date */
function arCalOdb(hits){const by=new Map();hits.forEach(x=>{if(!by.has(x.d))by.set(x.d,[]);by.get(x.d).push(x)});
 const ks=[...by.keys()].sort(),today=bgDay(Date.now());if(!ks.length)return"";let [y,m]=ks[ks.length-1].split("-").map(Number);const [y0,m0]=ks[0].split("-").map(Number);let html="";
 for(;y>y0||(y===y0&&m>=m0);m===1?(m=12,y--):m--){const first=new Date(Date.UTC(y,m-1,1,12)),n=new Date(Date.UTC(y,m,0,12)).getUTCDate(),lead=(first.getUTCDay()+6)%7;let c="";for(let i=0;i<lead;i++)c+="<i></i>";
  for(let dd=1;dd<=n;dd++){const k=`${y}-${String(m).padStart(2,"0")}-${String(dd).padStart(2,"0")}`,L=by.get(k),cls=[k===today?"td":"",(lead+dd-1)%7>4?"wk":""].filter(Boolean).join(" ");
   c+=L?`<a href="#arhiva" data-arc="${k}" class="on${cls?" "+cls:""}${L.some(arNv)?" nv":""}" aria-label="${arEsc(arTitle({date:k})+": "+L.map(x=>odbName(x.b)).join(", "))}"><b class="px">${dd}</b><span class="mk"><span class="gl">${AI.tbl}<span class="px">${L.length}</span></span></span></a>`:`<span${cls?` class="${cls}"`:""}><b class="px">${dd}</b></span>`}
  html+=`<div class="ar-mon"><span>${arMonName(first)}</span></div><div class="ar-cal"><div class="ar-wd">${["P","U","S","Č","P","S","N"].map(x=>`<span>${x}</span>`).join("")}</div><div class="ar-g">${c}</div></div>`}
 return html}
$("#arDays").addEventListener("click",e=>{const a=e.target.closest("[data-aro]");if(a){e.preventDefault();const x=arOdb.find(y=>y.id===a.dataset.aro);if(x)arOpen(x);return}
 const c=e.target.closest("[data-arc]");if(c){e.preventDefault();const L=arOdbHits().filter(x=>x.d===c.dataset.arc);if(L.length===1){arOpen(L[0]);return}
  const dt=arDate(c.dataset.arc);$("#arQ").value=`${dt.getUTCDate()}. ${AR_MON[dt.getUTCMonth()]}`;arVwSet("list");arList()}});
async function arOpenOdb(x){arMarkSeen([arK(x)],true);arNEdit=false;arNDraft=null;arDay=x;arList();arTab="pre";arFilt="sve";arPosMp=null;arView("day",true);arOdbDoc=null;arDoc=null;arErr=false;arRenderOdb();
 try{const j=await (await fetch("/api/odbori/sednica?id="+encodeURIComponent(x.id))).json();if(j.err)throw j.err;if(!ODB)await odbLoad();
  if(arDay!==x)return;arOdbDoc=j;const yt=(j.yt||[]).filter(p=>Array.isArray(p)?p[0]:p);let at=0;
  /* the recording: the channel's upload(s) back to back, no speech timeline (the committees' picture has no captions) */
  /* no upload on YouTube: the broadcaster's mp4 from the report page; one upload: that mp4 is its fallback (vn) */
  /* neither yet: our own copy of the stream (kept until one of them is in) */
  let rec=null;if(!yt.length&&!j.mp4&&j.rec)try{const i=await (await fetch(`/api/rec/${encodeURIComponent(j.rec)}/info`)).json();if(i&&i.ok&&i.ended)rec={v:location.origin+`/api/rec/${encodeURIComponent(j.rec)}/index.m3u8`,at:0,dur:at=Math.round(i.dur)||j.dur||0,s0:0}}catch(e){}
  if(arDay!==x)return;
  const parts=yt.length?yt.map(p=>{const v=Array.isArray(p)?p[0]:p,dur=Array.isArray(p)?p[1]:j.dur||0,o={v,at,dur,s0:0};at+=dur;return o}):j.mp4?[{v:j.mp4,at:0,dur:at=j.dur||0,s0:0}]:rec?[rec]:[];
  arDoc={date:j.d,ses:odbName(j.b),parts,speeches:[],ev:[],agenda:[],total:at,vn:yt.length===1&&j.mp4?[j.mp4]:null};arPrep()}catch(e){arErr=true}
 if(arDay===x)arRenderOdb()}
function arRenderOdb(){const x=arDay,J=arOdbDoc,dt=arDate(x.d),mn=AR_MON[dt.getUTCMonth()];
 const pres=J&&J.present?J.present.mps||[]:[],oth=J&&J.present?J.present.others||[]:[],ag=J?J.agenda||[]:[],tile=(ic,v,l)=>`<div role="img" aria-label="${l}: ${v}"><span class="ar-kv">${ic}<b class="px">${v}</b></span></div>`;
 const dur=x.dur?Math.round(x.dur/60):0,B=odbBody(x.b),nMem=B?B.m.filter(r=>r[1]!=="zc"&&!(mpById(r[0])||{}).vac).length:0;
 const txt=J?[J.i,...(J.text||"").split("\n")].filter(Boolean).filter((p,i,a)=>a.indexOf(p)===i):[];
 arPanels={pre:J?((ag.length?`<h4 class="ar-sh">${x.k==="javno"?"Tema":"Dnevni red"}</h4><ol class="ar-rows ar-ag">${ag.map((a,i)=>`<li><span class="ar-an px">${i+1}</span><span class="ar-rt">${arEsc(a)}</span></li>`).join("")}</ol>`:"")+arGuests(J.g)+(txt.length?`${ag.length?`<h4 class="ar-sh">${x.k==="javno"?"Sa slušanja":"Sa sednice"}</h4>`:""}<div class="ar-txt">${txt.map(p=>`<p>${arEsc(p)}</p>`).join("")}</div>`:"")||'<p class="ar-none">Izveštaj sa sednice još nije objavljen.</p>'):"",
  pri:J?(B?odbTable(x.b,pres.length?{here:pres.concat(J.chair&&J.chair.mp?[J.chair.mp]:[])}:{}):"")+(oth.length?`<h4 class="ar-sh">Ostali poslanici</h4><ol class="xlist">${oth.map(id=>{const m=arMp(id);return m?`<li><button type="button" data-arpm="${m.id}"><span class="sph" style="--gc:${SH[m.g]}${m.ph?`;background-image:url(/p/${m.id})`:""}"></span><span class="nm"><b>${arEsc(m.name)}</b><small>${arEsc(arGroup(m))}</small></span></button></li>`:""}).join("")}</ol>`:""):""};
 const tabs=[["pre",AI.list,"Pregled",0],["pri",AI.tbl,"Prisutni",pres.length]];
 $("#arDay").innerHTML=`<div class="ar-h"><div class="ar-ttl"><div class="ar-dr"><button type="button" class="ar-back" id="arDBack" aria-label="Nazad">${AI.back}</button><b class="ar-d">${dt.getUTCDate()}.</b><span class="ar-dm"><span>${mn}</span><span>${AR_WDL[dt.getUTCDay()].toLowerCase()}</span></span>${arSvBtn(x)}</div><h2>${arEsc(odbName(x.b))}</h2><p>${arOdbMeta(x)}${dur?`<span class="ar-dur">${AI.sat}<span class="px">${Math.floor(dur/60)}:${String(dur%60).padStart(2,"0")}</span></span>`:""}</p></div>
<div class="ar-note" id="arNote"></div>
</div>
${!J&&!arErr?arSkSec(skRows(4,20))+arSkSec(skRows(1,160)):""}${arErr?'<div id="arDErr"></div>':""}
${J?`<section class="ar-sec"><div class="ar-tabs" role="tablist">${tabs.map(([k,ic,l,n])=>`<button type="button" role="tab" data-at="${k}" aria-selected="${k===arTab}" aria-label="${l}">${ic}${n?`<b class="px">${n}</b>`:""}</button>`).join("")}</div><div id="arPanel" role="tabpanel">${arPanels[arTab]||""}</div></section>`:""}
${arDoc&&arDoc.parts.length?`<button type="button" class="ar-go" id="arGo">${AI.play}Gledaj snimak</button>`:""}`;
 apply($("#arDay"));const de=$("#arDErr");if(de)failBox(de,()=>arOpenOdb(x));
 $("#arDBack").onclick=()=>history.state&&history.state.ar?history.back():arView("list");arNoteInit(x);const go=$("#arGo");if(go)go.onclick=()=>arPlay(null,null)}
/* the recording of a sitting: no speeches to follow (the committees' picture has no captions), so the player shows the
   chair, a plain seek bar with time marks, and beside it what the sitting was about and who came */
let arOdbCh=null;
function arOdbPlay(){const x=arDay,J=arOdbDoc||{},D=arDoc,ch=J.chair&&J.chair.mp!=null?arMp(J.chair.mp):null;arOdbCh=ch;
 const pres=(J.present&&J.present.mps||[]).map(arMp).filter(m=>m&&m!==ch),oth=(J.present&&J.present.others||[]).map(arMp).filter(Boolean),ag=J.agenda||[];
 const txt=[J.i,...(J.text||"").split("\n")].filter(Boolean).filter((p,i,a)=>a.indexOf(p)===i),n=pres.length+(ch?1:0);
 const ph=$("#arPh");ph.style.setProperty("--gc",ch?SH[ch.g]:"transparent");ph.style.backgroundImage=ch&&ch.ph?`url(/p/${ch.id})`:"none";ph.hidden=!ch;
 $("#arOi").innerHTML=ch?"":x.k==="javno"?jsTile(x.b):odbIcon(x.b);
 $("#arName").textContent=ch?ch.name:(J.chair&&J.chair.name)||odbName(x.b);
 $("#arMeta").textContent=[ch||J.chair&&J.chair.name?"Predsedava":"",n?"Prisutno "+n:""].filter(Boolean).join(" · ");
 /* time marks: about five, on round minutes */
 const T=D.total||0,st=[5,10,15,30,60,120,240].find(m=>T/(m*60)<=7)||480;let tk="";
 for(let k=st*60;k<T-st*15;k+=st*60)tk+=`<span style="left:${arPct(k/T*100)}">${Math.floor(k/3600)}:${String(Math.floor(k%3600/60)).padStart(2,"0")}</span>`;
 $("#arTicks").innerHTML=tk;
 const row=(m,sub)=>`<li><button type="button" data-arpm="${m.id}"><span class="sph" style="--gc:${SH[m.g]}${m.ph?`;background-image:url(/p/${m.id})`:""}"></span><span class="nm"><b>${arEsc(m.name)}</b><small>${arEsc(sub||arGroup(m))}</small></span></button></li>`;
 $("#arOInfo").innerHTML=(ag.length?`<h4 class="ar-sh">${x.k==="javno"?"Tema":"Dnevni red"}</h4><ol class="ar-rows ar-ag">${ag.map((a,i)=>`<li><span class="ar-an px">${i+1}</span><span class="ar-rt">${arEsc(a)}</span></li>`).join("")}</ol>`:"")
  +arGuests(J.g)+`<h4 class="ar-sh">${x.k==="javno"?"Sa slušanja":"Sa sednice"}</h4>`+(txt.length?`<div class="ar-txt">${txt.map(p=>`<p>${arEsc(p)}</p>`).join("")}</div>`:'<p class="ar-none">Izveštaj sa sednice još nije objavljen.</p>')
  +(n?`<h4 class="ar-sh">Prisutni</h4><ol class="xlist">${ch?row(ch,"Predsedava"):""}${pres.map(m=>row(m)).join("")}</ol>`:"")
  +(oth.length?`<h4 class="ar-sh">Ostali poslanici</h4><ol class="xlist">${oth.map(m=>row(m)).join("")}</ol>`:"");
 apply($("#arOInfo"));$("#arOInfo").scrollTop=0}
$("#arOInfo").addEventListener("click",e=>{const b=e.target.closest("[data-arpm]");if(!b)return;const m=arMp(b.dataset.arpm);if(m){arPslShut();arProf(m);$("#arPslB").scrollTop=0}});
$("#arDay").addEventListener("click",e=>{const b=e.target.closest("[data-arpm]");if(b){const m=arMp(b.dataset.arpm);if(m&&!m.off){setTab("sala");openMp(m)}}});
/* the switch and the committee filter */
$("#arKind").addEventListener("click",e=>{const b=e.target.closest("[data-k]");if(!b||b.dataset.k===arKind)return;arDay=null;arView("list");arKindSet(b.dataset.k,true)});
function arOfLabel(){const od=arKind==="odb",t=od?(arOdbF?(odbBody(arOdbF)||{s:"Odbor"}).s:"Svi odbori"):"Filter";$("#arOfL").textContent=t;$("#arOf").title=t;$("#arOf").setAttribute("aria-label",t);$("#arOf").classList.toggle("on",od?!!arOdbF:arSkOn())}
let arSesL=[];
function arOfMenu(){const m=$("#arOm");
 if(arKind==="odb"){const n=new Map();(arOdb||[]).forEach(x=>n.set(x.b,(n.get(x.b)||0)+1));
  m.innerHTML=`<button type="button" data-of="" aria-pressed="${!arOdbF}"><span>Svi odbori</span><span class="px">${(arOdb||[]).length}</span></button>`+(ODB?ODB.bodies:[]).filter(b=>n.has(b.id)).map(b=>`<button type="button" data-of="${b.id}" aria-pressed="${arOdbF===b.id}"><span>${arEsc(b.s)}</span><span class="px">${n.get(b.id)}</span></button>`).join("")}
 else{const D=arDays||[],n=new Map();D.forEach(d=>n.set(d.ses,(n.get(d.ses)||0)+1));arSesL=[...n.keys()];
  m.innerHTML=`<button type="button" data-sf="" aria-pressed="${!arSkF.ses}"><span>Sve sednice</span><span class="px">${D.length}</span></button>`+(arSesL.length>1?arSesL.map((x,i)=>`<button type="button" data-sf="${i+1}" aria-pressed="${arSkF.ses===x}"><span>${arEsc(x)}</span><span class="px">${n.get(x)}</span></button>`).join(""):"")
   +`<hr><button type="button" data-sft="op" aria-pressed="${!!arSkF.op}"><span>Opomene</span><span class="px">${D.filter(d=>d.op>0).length}</span></button><button type="button" data-sft="gl" aria-pressed="${!!arSkF.gl}"><span>Glasanja</span><span class="px">${D.filter(d=>d.gl>0).length}</span></button>`}
 apply(m)}
$("#arOf").onclick=e=>{e.stopPropagation();const m=$("#arOm");if(!m.hidden){m.hidden=true;return}arOfMenu();m.hidden=false};
$("#arOm").addEventListener("click",e=>{
 const t=e.target.closest("[data-sft]");if(t){e.stopPropagation();arSkF[t.dataset.sft]=arSkF[t.dataset.sft]?0:1;store.set("ar-sf",JSON.stringify(arSkF));arOfMenu();arOfLabel();arList();return}
 const q=e.target.closest("[data-sf]");if(q){arSkF.ses=q.dataset.sf?arSesL[+q.dataset.sf-1]||"":"";store.set("ar-sf",JSON.stringify(arSkF));$("#arOm").hidden=true;arOfLabel();arList();return}
 const b=e.target.closest("[data-of]");if(!b)return;arOdbF=Number(b.dataset.of)||null;store.set("ar-of",arOdbF||"");$("#arOm").hidden=true;arOfLabel();arList()});
document.addEventListener("click",e=>{const m=$("#arOm");if(!m.hidden&&!e.target.closest("#arOm,#arOf"))m.hidden=true});
$("#arKind [data-k=sk]").insertAdjacentHTML("afterbegin",AI.bld);$("#arKind [data-k=odb]").insertAdjacentHTML("afterbegin",AI.tbl);$("#arOf").insertAdjacentHTML("afterbegin",AI.fil);
$("#arSv").innerHTML=AI.bm;$("#arSb").innerHTML=AI.sel;$("#arSx").innerHTML=AI.x;
AR.dataset.kind=arKind;$$("#arKind button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.k===arKind));arOfLabel();if(arKind==="odb")$("#arQ").placeholder="Pretraži";
