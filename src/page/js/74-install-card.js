/*@instalacija*/
/* "add to home screen" card. Phones only, never in the installed app. Everyone first gets the same short question ("skupština.app
   aplikacija?": Ne sad / Kako?), without the word "install": people think of a big download. "Kako?" then shows what fits the browser
   (src/instalacija.mjs): one tap where it offers its prompt, else its steps; other Android browsers and Instagram also get "Otvori Google Chrome".
   Words: "pretraživač" for browser, always "Google Chrome" in full.
   Shown from the 2nd day of visits after 40 s on the page (first day: only after 3 min). "Ne sad" snoozes 7, then 14
   days; the third time it stops. After reading the steps: 30 days. ?a2hs shows it right away (preview); ?a2hs=1 (the Chrome link) opens it on the steps */
{
const ua=navigator.userAgent,mac=navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1,
 standalone=navigator.standalone===true||matchMedia("(display-mode: standalone)").matches,
 iosv=parseInt((ua.match(/OS (\d+)_\d/)||[])[1]||"0",10),safari=!/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua),
 force=/[?&]a2hs\b/.test(location.search),onSteps=/[?&]a2hs=1\b/.test(location.search),K="a2hs";
let st={};try{st=JSON.parse(store.get(K)||"{}")||{}}catch(e){}
const save=()=>store.set(K,JSON.stringify(st)),day=new Date().toISOString().slice(0,10);
st.days=Array.isArray(st.days)?st.days:[];if(!st.days.includes(day)){st.days.push(day);st.days=st.days.slice(-8);save()}
if(force)history.replaceState(null,"",location.pathname+location.search.replace(/([?&])a2hs\b[^&]*&?/,"$1").replace(/[?&]$/,"")+location.hash);
let bip=null,card=null,view="";/* view: "" the question | "how" | "hand" the Chrome link did nothing | "done" */
const kind=installKind(ua,{mac,brave:!!navigator.brave});
addEventListener("beforeinstallprompt",e=>{e.preventDefault();bip=e;if(card&&view==="how")render()});
addEventListener("appinstalled",()=>{st.done=1;save();if(view!=="done")close()});
const ok=()=>!standalone&&!!kind&&(force||(!st.done&&(st.n||0)<3&&Date.now()>(st.until||0)));
const iosSteps=()=>safari&&iosv>=26
  ?[['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v11"/><path d="M8.2 7.2 12 3.4l3.8 3.8"/><path d="M8.5 10H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1.5"/></svg>','Dodirni <b>Podeli</b>&ensp;<span class="en nt">Share</span> u donjoj traci (ako ga nema, prvo <b>⋯</b>)'],['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 9.5 12 15l5.5-5.5"/></svg>','Dodirni <b>Prikaži više</b>&ensp;<span class="en nt">View More</span>'],['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/></svg>','Izaberi <b>Dodaj na početni ekran</b>&ensp;<span class="en nt">Add to Home Screen</span>, pa <b>Dodaj</b>']]
  :[['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v11"/><path d="M8.2 7.2 12 3.4l3.8 3.8"/><path d="M8.5 10H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1.5"/></svg>',safari?'Dodirni <b>Podeli</b>&ensp;<span class="en nt">Share</span> (dole, na <span class="nt">iPad</span>u gore desno)':'Dodirni <b>Podeli</b>&ensp;<span class="en nt">Share</span> u traci sa adresom'],['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/></svg>','Izaberi <b>Dodaj na početni ekran</b>&ensp;<span class="en nt">Add to Home Screen</span>'],['<svg class="si" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/></svg>','Dodirni <b>Dodaj</b>&ensp;<span class="en nt">Add</span>']];
const IC={keb:`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="5" y="1" width="3" height="3"/><rect x="5" y="5" width="3" height="3"/><rect x="5" y="9" width="3" height="3"/></svg>`,plus:`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="1" y="1" width="11" height="1"/><rect x="1" y="11" width="11" height="1"/><rect x="1" y="2" width="1" height="9"/><rect x="11" y="2" width="1" height="9"/><rect x="6" y="4" width="1" height="5"/><rect x="4" y="6" width="5" height="1"/></svg>`,down:`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="6" y="1" width="1" height="7"/><rect x="5" y="7" width="3" height="1"/><rect x="4" y="6" width="1" height="1"/><rect x="8" y="6" width="1" height="1"/><rect x="3" y="5" width="1" height="1"/><rect x="9" y="5" width="1" height="1"/><rect x="1" y="9" width="1" height="3"/><rect x="11" y="9" width="1" height="3"/><rect x="1" y="11" width="11" height="1"/></svg>`,chr:`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="4" y="1" width="5" height="1"/><rect x="2" y="2" width="2" height="1"/><rect x="9" y="2" width="2" height="1"/><rect x="1" y="4" width="1" height="5"/><rect x="11" y="4" width="1" height="5"/><rect x="2" y="3" width="1" height="1"/><rect x="10" y="3" width="1" height="1"/><rect x="2" y="9" width="1" height="1"/><rect x="10" y="9" width="1" height="1"/><rect x="2" y="10" width="2" height="1"/><rect x="9" y="10" width="2" height="1"/><rect x="4" y="11" width="5" height="1"/><rect x="5" y="5" width="3" height="3"/></svg>`,adr:`<svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="1" y="4" width="11" height="1"/><rect x="1" y="8" width="11" height="1"/><rect x="0" y="5" width="1" height="3"/><rect x="12" y="5" width="1" height="3"/><rect x="2" y="6" width="6" height="1"/></svg>`},GC='<b class="nt">Google Chrome</b>';
const STEPS={ios:iosSteps,
 chrome:()=>[[IC.keb,'Dodirni <b>⋮</b> pored adrese'],[IC.plus,'Izaberi <b>Dodaj na početni ekran</b>&ensp;<span class="en nt">Add to Home screen</span>'],[IC.down,'Izaberi <b>Instaliraj</b>&ensp;<span class="en nt">Install</span>']],
 other:()=>[[IC.keb,'Otvori meni pretraživača, <b>⋮</b> ili <b>≡</b>'],[IC.down,'Ako piše <b>Instaliraj</b>, dodirni&ensp;<span class="en nt">Install</span>'],[IC.chr,'Ako ne piše, otvori '+GC]],
 inapp:()=>[[IC.chr,'Otvori sajt u '+GC],[IC.plus,'Tamo ga sačuvaj na početni ekran']],
 hand:()=>[[IC.chr,'Otvori '+GC],[IC.adr,'Ukucaj <b class="nt">skupstina.app</b>']]};
function render(){
 const one=view==="how"&&!!bip,li=!one&&(view==="how"||view==="hand")?STEPS[view==="hand"?"hand":kind]():null,
  t=view===""?'<span class="nt">skupština.app</span> aplikacija?':view==="done"?"Stiže na početni ekran":"Sačuvaj na početni ekran",
  p=view===""?"Sačuvaj je na početni ekran.":view==="done"?"Otvaraj je preko ikonice Skupština.":one?"Otvara se kao aplikacija, bez pretraživača.":"",
  B=(c,a,x)=>`<button type="button" class="b ${c}" data-a="${a}">${x}</button>`;
 card.setAttribute("aria-label",t.replace(/<[^>]+>/g,""));
 card.innerHTML=`<div class="hd${p?"":" solo"}"><img src="/apple-touch-icon.png?v=2" alt="" width="44" height="44"><div><b>${t}</b>${p?`<p>${p}</p>`:""}</div><button type="button" class="x" aria-label="Zatvori"><svg class="mi" viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><rect x="2" y="2" width="1" height="1"/><rect x="10" y="2" width="1" height="1"/><rect x="3" y="3" width="1" height="1"/><rect x="9" y="3" width="1" height="1"/><rect x="4" y="4" width="1" height="1"/><rect x="8" y="4" width="1" height="1"/><rect x="5" y="5" width="1" height="1"/><rect x="7" y="5" width="1" height="1"/><rect x="6" y="6" width="1" height="1"/><rect x="5" y="7" width="1" height="1"/><rect x="7" y="7" width="1" height="1"/><rect x="4" y="8" width="1" height="1"/><rect x="8" y="8" width="1" height="1"/><rect x="3" y="9" width="1" height="1"/><rect x="9" y="9" width="1" height="1"/><rect x="2" y="10" width="1" height="1"/><rect x="10" y="10" width="1" height="1"/></svg></button></div>`+
  (li?`<ol class="${kind==="ios"?"ios":""}">${li.map(([i,t],n)=>`<li><span class="n">${n+1}</span><span class="key">${i}</span><span>${t}</span></li>`).join("")}</ol>`:"")+
  `<div class="abtns">${view===""?B("light","later","Ne sad")+B("dark","how","Kako?"):one?B("dark","install","Sačuvaj"):
   view==="how"&&(kind==="other"||kind==="inapp")?B("light","got","Razumem")+`<a class="b dark" data-a="go" href="${chromeLink(location.host)}"><span>Otvori <span class="nt">Google Chrome</span></span></a>`:B("dark","got","Razumem")}</div>`;
 apply(card)}
function close(){if(!card)return;card.classList.remove("show");setTimeout(()=>{card&&card.remove();card=null;view=""},250)}
const later=()=>{st.n=(st.n||0)+1;st.until=Date.now()+(st.n===1?7:14)*864e5;save();close()};
function show(){if(card||!ok()||document.hidden||document.body.classList.contains("theater")||document.querySelector(".sheet.show"))return;
 card=document.createElement("div");card.className="a2hs";card.setAttribute("role","dialog");
 view=onSteps?"how":"";
 render();document.body.appendChild(card);requestAnimationFrame(()=>card.classList.add("show"));
 card.onclick=async e=>{const b=e.target.closest("button,a");if(!b)return;const a=b.dataset.a||(b.classList.contains("x")?"later":"");
  if(a==="how"){view="how";render()}
  /* Instagram and some browsers ignore the link: still here after 1.5 s = say how to get there by hand */
  else if(a==="go")setTimeout(()=>{if(card&&!document.hidden){view="hand";render()}},1500);
  else if(a==="install"&&bip){const q=bip;bip=null;b.disabled=true;let r={};try{q.prompt();r=await q.userChoice}catch(e){}
   if(r.outcome!=="accepted")return later();
   st.done=1;save();if(card){view="done";render()}}
  else if(a==="got"){if(view!=="done"){st.until=Date.now()+30*864e5;save()}close()}
  else if(a==="later"){if(view==="done")close();else later()}}}
if(force)setTimeout(show,800);
else if(ok())setTimeout(function again(){if(document.hidden||document.body.classList.contains("tur"))return setTimeout(again,5e3);show()},st.days.length>=2?40e3:180e3);
}

renderVstat();
