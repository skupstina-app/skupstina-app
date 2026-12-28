/*@instalacija*/
/* "add to home screen" card. Phones only, never in the installed app. What it says depends on the browser (src/instalacija.mjs):
   Chrome (and Samsung Internet when it offers it) installs with one tap, or shows the menu steps down to "Instaliraj"; every other Android
   browser, Instagram and Facebook too, gets "Otvori u Chromeu", since it would only leave a shortcut that opens in the browser.
   Shown from the 2nd day of visits after 40 s on the page (first day: only after 3 min). "Ne sada" snoozes 7, then 14
   days; the third time it stops. After reading the steps: 30 days. ?a2hs shows it right away (the Chrome link uses it; also for previews) */
{
const ua=navigator.userAgent,mac=navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1,
 standalone=navigator.standalone===true||matchMedia("(display-mode: standalone)").matches,
 iosv=parseInt((ua.match(/OS (\d+)_\d/)||[])[1]||"0",10),safari=!/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua),
 force=/[?&]a2hs\b/.test(location.search),K="a2hs";
let st={};try{st=JSON.parse(store.get(K)||"{}")||{}}catch(e){}
const save=()=>store.set(K,JSON.stringify(st)),day=new Date().toISOString().slice(0,10);
st.days=Array.isArray(st.days)?st.days:[];if(!st.days.includes(day)){st.days.push(day);st.days=st.days.slice(-8);save()}
if(force)history.replaceState(null,"",location.pathname+location.search.replace(/([?&])a2hs\b[^&]*&?/,"$1").replace(/[?&]$/,"")+location.hash);
let bip=null,card=null,view="";/* view: "" the offer | "steps" | "done" */
const kind=()=>installKind(ua,{mac,brave:!!navigator.brave,prompt:!!bip});
addEventListener("beforeinstallprompt",e=>{e.preventDefault();bip=e;if(card&&view!=="done"&&kind()==="chrome"){view="";render()}});
addEventListener("appinstalled",()=>{if(kind()!=="chrome")return;st.done=1;save();if(view!=="done")close()});
/* "done" counts only where the browser really installs: a shortcut made in Firefox or Edge is not the app */
const ok=()=>{const k=kind();return!standalone&&!!k&&(force||(!(st.done&&k!=="go")&&(st.n||0)<3&&Date.now()>(st.until||0)))};
const iosSteps=()=>safari&&iosv>=26
  ?[['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v11"/><path d="M8.2 7.2 12 3.4l3.8 3.8"/><path d="M8.5 10H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1.5"/></svg>','Dodirni <b>Podeli</b><span class="en nt">Share</span> u donjoj traci (ako ga nema, prvo <b>⋯</b>)'],['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 9.5 12 15l5.5-5.5"/></svg>','Dodirni <b>Prikaži više</b><span class="en nt">View More</span>'],['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/></svg>','Izaberi <b>Dodaj na početni ekran</b><span class="en nt">Add to Home Screen</span>, pa <b>Dodaj</b>']]
  :[['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v11"/><path d="M8.2 7.2 12 3.4l3.8 3.8"/><path d="M8.5 10H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1.5"/></svg>',safari?'Dodirni <b>Podeli</b><span class="en nt">Share</span> (dole, na <span class="nt">iPad</span>u gore desno)':'Dodirni <b>Podeli</b><span class="en nt">Share</span> u traci sa adresom'],['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/></svg>','Izaberi <b>Dodaj na početni ekran</b><span class="en nt">Add to Home Screen</span>'],['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/></svg>','Dodirni <b>Dodaj</b><span class="en nt">Add</span>']];
const CHROME_STEPS=[[`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="5" y="1" width="3" height="3"/><rect x="5" y="5" width="3" height="3"/><rect x="5" y="9" width="3" height="3"/></svg>`,'Dodirni <b>⋮</b> pored adrese'],[`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="1" y="1" width="11" height="1"/><rect x="1" y="11" width="11" height="1"/><rect x="1" y="2" width="1" height="9"/><rect x="11" y="2" width="1" height="9"/><rect x="6" y="4" width="1" height="5"/><rect x="4" y="6" width="5" height="1"/></svg>`,'Izaberi <b>Dodaj na početni ekran</b><span class="en nt">Add to Home screen</span>'],[`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="6" y="1" width="1" height="7"/><rect x="5" y="7" width="3" height="1"/><rect x="4" y="6" width="1" height="1"/><rect x="8" y="6" width="1" height="1"/><rect x="3" y="5" width="1" height="1"/><rect x="9" y="5" width="1" height="1"/><rect x="1" y="9" width="1" height="3"/><rect x="11" y="9" width="1" height="3"/><rect x="1" y="11" width="11" height="1"/></svg>`,'Izaberi <b>Instaliraj</b><span class="en nt">Install</span>']];
const GO_STEPS=[[`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="4" y="1" width="5" height="1"/><rect x="2" y="2" width="2" height="1"/><rect x="9" y="2" width="2" height="1"/><rect x="1" y="4" width="1" height="5"/><rect x="11" y="4" width="1" height="5"/><rect x="2" y="3" width="1" height="1"/><rect x="10" y="3" width="1" height="1"/><rect x="2" y="9" width="1" height="1"/><rect x="10" y="9" width="1" height="1"/><rect x="2" y="10" width="2" height="1"/><rect x="9" y="10" width="2" height="1"/><rect x="4" y="11" width="5" height="1"/><rect x="5" y="5" width="3" height="3"/></svg>`,'Otvori <b class="nt">Chrome</b>'],[`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="1" y="4" width="11" height="1"/><rect x="1" y="8" width="11" height="1"/><rect x="0" y="5" width="1" height="3"/><rect x="12" y="5" width="1" height="3"/><rect x="2" y="6" width="6" height="1"/></svg>`,'Ukucaj <b class="nt">skupstina.app</b>']];
function render(){
 const k=kind(),t=k==="ios"?"Dodaj na početni ekran":view==="done"?"Aplikacija stiže na početni ekran":k==="go"?'Instaliraj aplikaciju iz <span class="nt">Chrome</span>a':"Instaliraj aplikaciju",
  p=k==="ios"?"Prenos uživo jednim dodirom, kao aplikacija. Bez preuzimanja.":view==="done"?"Od sada je otvaraj preko ikonice Skupština.":k==="go"?"Tako se otvara kao prava aplikacija, bez brauzera.":"Otvara se kao prava aplikacija, bez brauzera.",
  li=view==="steps"?(k==="ios"?iosSteps():k==="go"?GO_STEPS:CHROME_STEPS):null;
 card.setAttribute("aria-label",t.replace(/<[^>]+>/g,""));
 card.innerHTML=`<div class="hd"><img src="/apple-touch-icon.png?v=2" alt="" width="44" height="44"><div><b>${t}</b><p>${p}</p></div><button type="button" class="x" aria-label="Zatvori"><svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="2" y="2" width="1" height="1"/><rect x="10" y="2" width="1" height="1"/><rect x="3" y="3" width="1" height="1"/><rect x="9" y="3" width="1" height="1"/><rect x="4" y="4" width="1" height="1"/><rect x="8" y="4" width="1" height="1"/><rect x="5" y="5" width="1" height="1"/><rect x="7" y="5" width="1" height="1"/><rect x="6" y="6" width="1" height="1"/><rect x="5" y="7" width="1" height="1"/><rect x="7" y="7" width="1" height="1"/><rect x="4" y="8" width="1" height="1"/><rect x="8" y="8" width="1" height="1"/><rect x="3" y="9" width="1" height="1"/><rect x="9" y="9" width="1" height="1"/><rect x="2" y="10" width="1" height="1"/><rect x="10" y="10" width="1" height="1"/></svg></button></div>`+
  (li?`<ol class="${k==="ios"?"ios":""}">${li.map(([i,t],n)=>`<li><span class="n">${n+1}</span><span class="key">${i}</span><span>${t}</span></li>`).join("")}</ol>`:"")+
  (li&&k==="chrome"?`<p class="no">Ne biraj <b>Napravi prečicu</b><span class="en nt">(Create shortcut)</span>, ona se otvara u brauzeru.</p>`:"")+
  `<div class="abtns">${view?`<button type="button" class="b dark" data-a="got">Razumem</button>`:`<button type="button" class="b light" data-a="later">Ne sada</button>`+
   (k==="go"?`<a class="b dark" data-a="go" href="${chromeLink(location.host)}"><span>Otvori u <span class="nt">Chrome</span>u</span></a>`:`<button type="button" class="b dark" data-a="${k==="chrome"&&bip?"install":"how"}">${k==="chrome"&&bip?"Instaliraj":"Kako?"}</button>`)}</div>`;
 apply(card)}
function close(){if(!card)return;card.classList.remove("show");setTimeout(()=>{card&&card.remove();card=null;view=""},250)}
const later=()=>{st.n=(st.n||0)+1;st.until=Date.now()+(st.n===1?7:14)*864e5;save();close()};
function show(){if(card||!ok()||document.hidden||document.body.classList.contains("theater")||document.querySelector(".sheet.show"))return;
 card=document.createElement("div");card.className="a2hs";card.setAttribute("role","dialog");
 view=force&&kind()==="chrome"&&!bip?"steps":"";
 render();document.body.appendChild(card);requestAnimationFrame(()=>card.classList.add("show"));
 card.onclick=async e=>{const b=e.target.closest("button,a");if(!b)return;const a=b.dataset.a||(b.classList.contains("x")?"later":"");
  if(a==="how"){view="steps";render()}
  /* Instagram and some browsers ignore the link: still here after 1.5 s = say how to get there by hand */
  else if(a==="go")setTimeout(()=>{if(card&&!document.hidden&&kind()==="go"){view="steps";render()}},1500);
  else if(a==="install"&&bip){const q=bip;bip=null;b.disabled=true;let r={};try{q.prompt();r=await q.userChoice}catch(e){}
   if(r.outcome!=="accepted")return later();
   st.done=1;save();if(card){view="done";render()}}
  else if(a==="got"){if(view!=="done"){st.until=Date.now()+30*864e5;save()}close()}
  else if(a==="later"){if(view==="done")close();else later()}}}
/* sent here from another browser: give Chrome a moment to offer its one-tap install before falling back to the steps */
if(force){let n=0;setTimeout(function w(){if(kind()==="chrome"&&!bip&&n++<8)return setTimeout(w,250);show()},800)}
else if(ok())setTimeout(function again(){if(document.hidden)return setTimeout(again,5e3);show()},st.days.length>=2?40e3:180e3);
}

renderVstat();
