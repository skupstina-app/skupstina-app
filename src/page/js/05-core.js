/* script */
const MAP={"Dž":"Џ","DŽ":"Џ","dž":"џ","Lj":"Љ","LJ":"Љ","lj":"љ","Nj":"Њ","NJ":"Њ","nj":"њ"};
"abcčćdđefghijklmnoprsštuvzž".split("").forEach((c,i)=>{const y="абцчћдђефгхијклмнопрсштувзж"[i];MAP[c]=y;MAP[c.toUpperCase()]=y.toUpperCase()});
/* search folding: Cyrillic → Latin, then č/ć→c, š→s, ž→z, đ/dj→d, dž→dz, other accents dropped (á, é…), lower case.
   Both the query and the text go through it, so "cvetkovic", "Цветковић" and "Cvetković" all match. */
const C2L_={"љ":"lj","њ":"nj","џ":"dž"};"абцчћдђефгхијклмнопрсштувзж".split("").forEach((c,i)=>C2L_[c]="abcčćdđefghijklmnoprsštuvzž"[i]);
const sfold=s=>[...String(s||"").toLowerCase()].map(c=>C2L_[c]??c).join("").replace(/đ/g,"d").replace(/dj/g,"d").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ").trim();
/* iPhone ignores user-scalable=no, so its pinch is stopped here (touch screens only) */
if(matchMedia("(pointer:coarse)").matches)["gesturestart","gesturechange"].forEach(n=>document.addEventListener(n,e=>e.preventDefault(),{passive:false}));
/*@kada*/
/*@arseen*/
const tr=s=>s.replace(/D[žŽ]|dž|L[jJ]|lj|N[jJ]|nj|./g,c=>MAP[c]??c);
let cyr=false;const orig=new WeakMap();
const apply=el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const p=n.parentElement;if(!p||p.closest(".nt,script,style"))continue;if(!orig.has(n))orig.set(n,n.nodeValue);n.nodeValue=cyr?tr(orig.get(n)):orig.get(n)}};
const press=(sel,v,attr)=>$$(sel).forEach(b=>b.setAttribute("aria-pressed",b.dataset[attr]===v));
const setScript=v=>{cyr=v==="cyr";press("[data-script]",v,"script");root.lang=cyr?"sr-Cyrl":"sr-Latn";apply(document.body);store.set("pismo",v)};
/* theme: light, dark or auto (follows the phone/computer, also when it switches at night) */
const sysDark=matchMedia("(prefers-color-scheme: dark)");let modePref="auto";
const setMode=v=>{if(!["light","dark","auto"].includes(v))v="auto";modePref=v;root.dataset.mode=v==="auto"?(sysDark.matches?"dark":"light"):v;press("[data-mode]",v,"mode");store.set("tema",v)};
sysDark.addEventListener?.("change",()=>{if(modePref==="auto")setMode("auto")});
$$("[data-script]").forEach(b=>b.onclick=()=>setScript(b.dataset.script));
$$("[data-mode]").forEach(b=>b.onclick=()=>setMode(b.dataset.mode));

/* a muted MP's photo is greyed out with a small muted-speaker badge in the corner: wrap it with phm(); renderMuteUI (55-mutes) keeps
   .muted up to date. Sala (30-hall) renders before the mutes are loaded, so muted may not exist yet. */
function phm(m,inner){let on=false;try{on=muted.has(m)}catch(e){}return `<span class="phm${on?" is-mt":""}" data-mph="${m.i}">${inner}<span class="mbadge" aria-hidden="true">${I_POFF}</span></span>`}

/* loading and failed states: grey rows shaped like the list that is coming (never a lone "Učitavam…"), and a failed load
   says so with a retry button instead of looking empty */
const skRows=(n,h)=>`<div class="skl" role="status" aria-label="Učitavam">${`<i class="sk" style="height:${h}px"></i>`.repeat(n)}</div>`;
const failBox=(el,retry)=>{el.innerHTML='<p class="fail">Nije učitano.<button type="button" class="b light">Pokušaj ponovo</button></p>';el.querySelector("button").onclick=retry;apply(el)};

/* whole-screen empty states: the building at 46 in mute2 above a few words */
function emptyArt(t){return `<div class="empty"><svg viewBox="0 0 23 21" width="46" height="42" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><path  d="M11 0h1v1h-1zM11 1h1v1h-1zM11 2h1v1h-1zM10 3h3v1h-3zM9 4h5v1h-5zM8 5h7v1h-7zM7 6h9v1h-9zM7 7h1v1h-1zM9 7h1v1h-1zM11 7h1v1h-1zM13 7h1v1h-1zM15 7h1v1h-1zM7 8h9v1h-9zM5 9h13v1h-13zM3 10h17v1h-17zM1 11h21v1h-21zM2 12h19v1h-19zM2 13h1v1h-1zM4 13h1v1h-1zM6 13h1v1h-1zM8 13h1v1h-1zM14 13h1v1h-1zM16 13h1v1h-1zM18 13h1v1h-1zM20 13h1v1h-1zM2 14h1v1h-1zM4 14h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM14 14h1v1h-1zM16 14h1v1h-1zM18 14h1v1h-1zM20 14h1v1h-1zM2 15h1v1h-1zM4 15h1v1h-1zM6 15h1v1h-1zM8 15h1v1h-1zM11 15h1v1h-1zM14 15h1v1h-1zM16 15h1v1h-1zM18 15h1v1h-1zM20 15h1v1h-1zM2 16h1v1h-1zM4 16h1v1h-1zM6 16h1v1h-1zM8 16h1v1h-1zM10 16h3v1h-3zM14 16h1v1h-1zM16 16h1v1h-1zM18 16h1v1h-1zM20 16h1v1h-1zM2 17h1v1h-1zM4 17h1v1h-1zM6 17h1v1h-1zM8 17h1v1h-1zM10 17h3v1h-3zM14 17h1v1h-1zM16 17h1v1h-1zM18 17h1v1h-1zM20 17h1v1h-1zM2 18h1v1h-1zM4 18h1v1h-1zM6 18h1v1h-1zM8 18h1v1h-1zM10 18h3v1h-3zM14 18h1v1h-1zM16 18h1v1h-1zM18 18h1v1h-1zM20 18h1v1h-1zM1 19h21v1h-21zM0 20h23v1h-23z"/><path d="M8 7h1v1h-1zM10 7h1v1h-1zM12 7h1v1h-1zM14 7h1v1h-1z"/><path d="M12 0h3v1h-3zM12 1h2v1h-2z"/></svg><p>${t}</p></div>`}
/* woman or man, by first name (Serbian ending, with the exceptions) */
const MALE_A=new Set(["nikola","luka","saša","ilija","andrija","kosta","toma","sava","jovica","mića","pera","đura","joca","zoka","mirča","vanja","miša","braca","boža","raša","staša","lazica","ljuba","maša","aleksa","feđa","mikica","milija","mirza","nebojša","nemanja","uglješa","đoka","perica","siniša","ljubiša","dragiša","radiša","vojkica","miodrag","miodraga","mića"]),
 FEM_X=new Set(["sarah","ines","agnes","edit","katalin","ruth","ivon","nives","dolores","beatrix","erzsébet","ildikó","anikó","mirjam","ester","miriam"]);
const isF=m=>{const f=(m.name||"").split(" ")[0].toLowerCase();return FEM_X.has(f)||(/a$/.test(f)&&!MALE_A.has(f))};
/* a vacant place: m.vac (since when) = he left and nobody new is published yet. He stays where he was, crossed out, with the reason
   (m.res: he resigned). Everything that writes an MP's name uses nmV(m), so no list can forget it. src/mandati.mjs, docs/poslanici.md */
const outTxt=m=>m.res?(isF(m)?"dala ostavku":"dao ostavku"):(isF(m)?"više nije poslanica":"više nije poslanik");
const nmV=(m,t)=>m.vac?`<s class="vs">${t}</s>`:t;
const NEW_TXT="Novi poslanik još nije objavljen";
