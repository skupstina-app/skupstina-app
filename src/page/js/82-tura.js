/* Uputstvo: the guided tour. Everything on screen is blurred except what the bubble talks about; for each screen first its icon in
   the menu, then what is on it. It starts by itself once, right after a new account is made (turNew, 20-chat.js), and any time from
   Podešavanja → Uputstvo. It can be left at any step (Preskoči, Esc, the phone's back button).
   A new feature = one more line in TUR. A step whose target is not on screen is left out, so a removed button never breaks it.
     tab   screen to open first
     t, p  title and one or two short sentences
     at    what stays sharp: a list of holes, each a list of selectors joined into one rectangle; "tab" = the screen's own menu icon
     wide  the same for wide screens, where the phone's choice would be the whole screen
     xv    the Uživo panel to open ("stats" = the "više" menu); xt = its tab (inf, stats, psl)
     me    true: only with an account, false: only without one
     pic   extra picture under the text
   It is a modal <dialog>, so the page behind can't be tapped, the focus stays inside and it lies over everything.
   Geometry (turPlace, turStep): src/tura.mjs, tested in test/tura.test.mjs. */
/*@tura*/
const TUR=[
 {t:"Dobrodošli",p:"Ukratko ti pokazujemo gde je šta.",go:"Pokaži mi",logo:1},
 {tab:"live",at:[["tab"]],t:"Uživo",p:"Ovde gledaš prenose Skupštine i odbora dok traju."},
 {tab:"live",at:[["#p-chat","#compose"]],t:"Razgovor",p:"Ćaskaj sa ostalim gledaocima dok gledaš."},
 {tab:"live",at:[["#podBtn"]],t:"Još uz prenos",p:"U ovom meniju je sve ostalo o sednici."},
 {tab:"live",xv:"stats",xt:"inf",at:[["#p-stats"],[".xtabs [data-x=inf]"]],t:"O sednici",p:"Osnovne informacije o trenutnom prenosu, ako je najavljen, i za Skupštinu i za odbore: naziv, vreme i dnevni red."},
 {tab:"live",xv:"stats",xt:"stats",at:[["#p-stats"],[".xtabs [data-x=stats]"]],t:"Govornici",p:"Ko je govorio, koliko puta i koliko dugo. Kad zaseda odbor, ovde su njegovi članovi."},
 {tab:"live",xv:"stats",xt:"psl",at:[["#p-stats"],[".xtabs [data-x=psl]"]],t:"Poslovnik",p:"Pravila po kojima Skupština radi. Upiši broj člana i pročitaj ga."},
 {tab:"arhiva",at:[["tab"]],t:"Arhiva",p:"Svi prenosi pošto se završe, sa onim što se desilo i najvažnijim momentima."},
 {tab:"arhiva",at:[[".ar-r1",".ar-top0"]],t:"Nađi šta te zanima",p:"Pretraži šta je ko rekao, a sednice koje su ti važne sačuvaj za kasnije."},
 {tab:"sala",at:[["tab"]],t:"Sala",p:"Ko čini Skupštinu i ko gde sedi."},
 {tab:"sala",at:[["#hall","#salaSeg"]],wide:[["#salaBoard .side2"]],t:"Poslanici i odbori",p:"Otvori poslanika, stranku ili odbor i vidi više o njima."},
 {tab:"rang",at:[["tab"],["#glList li:nth-child(-n+3)"]],t:"Rang lista",p:"Gledaoci sa najviše sati gledanja. Vidi na kom si mestu."},
 {tab:"me",me:false,at:[["#pacct"]],t:"Tvoj profil",p:"Kad se prijaviš, pišeš u razgovoru i dobijaš svoj avatar, boju imena i bedž."},
 {tab:"me",me:true,at:[[".acard .av"],["#pedit"]],t:"Tvoj profil",p:"U Izmeni biraš avatar i boju imena. Nove otključavaš gledanjem prenosa i korišćenjem aplikacije."},
 {tab:"me",me:true,at:[[".acard .pfic"]],t:"Tvoj bedž",p:"Stoji uz tvoje ime kad pišeš. Što više gledaš Skupštinu, to više raste.",pic:()=>`<div class="turg" aria-hidden="true">${badgeSvg(1)}${[4,8,12,16].map(n=>badgeSvg(n,"shd")).join("")}</div>`},
 {tab:"me",me:true,at:[["#pshare"]],t:"Pozovi društvo",p:"Ovde praviš svoju sliku za Story ili kopiraš link. Podeli i gledajte zajedno."},
 {tab:"me",at:[["#ptur"]],t:"To je to",p:"Uputstvo te čeka ovde kad god ti zatreba.",go:"Gotovo"}];
const turD=$("#tura"),turB=$("#turB"),turV=$("#turV"),TK="tura",TMS=reduce?0:320;
let turL=[],turI=0,turCur=[],turFrom=[],turT0=0,turRaf=0,turHome="live",turWait=0,turSig="",turSub="stats",turLast=0,turSlow=0;
document.body.append(turD);/* out of the settings screen, which is display:none on the others */
const turEase=t=>1-Math.pow(1-t,3);
const turSeen=e=>e&&e.getClientRects().length?e.getBoundingClientRect():null;
/* one hole: the rectangle round everything it names, 6 px of air, never past the screen's edge */
function turRect(sels,tab){const R=sels.flatMap(s=>$$(s==="tab"?`button[data-tab="${tab}"]`:s)).map(turSeen).filter(Boolean);if(!R.length)return null;
 const x=Math.max(4,Math.min(...R.map(r=>r.left))-6),y=Math.max(4,Math.min(...R.map(r=>r.top))-6),x1=Math.min(innerWidth-4,Math.max(...R.map(r=>r.right))+6),y1=Math.min(innerHeight-4,Math.max(...R.map(r=>r.bottom))+6);
 return x1-x>8&&y1-y>8?{x,y,w:x1-x,h:y1-y}:null}
const turAt=()=>{const s=turL[turI];return s.wide&&innerWidth>760?s.wide:s.at||[]};
const turHoles=()=>turAt().map(a=>turRect(a,turL[turI].tab)).filter(Boolean);
function turGo(i,back){const s=turL[i];if(!s){turEnd();return}
 turI=i;turWait=performance.now();store.set(TK,String(i));
 if(s.tab&&document.body.dataset.tab!==s.tab)setTab(s.tab);
 if(s.tab==="arhiva"&&AR.dataset.v!=="list")arView("list");
 if(s.tab==="sala"&&board.dataset.view!=="groups")setView("groups");
 if(s.xt&&s.xt!==xsub){xsub=s.xt;if(xv==="stats")xSub()}
 if((s.xv||"")!==xv)xView(s.xv||"");
 /* a target under the fold (small phones) comes into view first; Uživo always from its top (there the tab and its panel belong together, and
    the player is stuck over whatever scrolls) */
 if(s.tab==="live")scrollTo({top:0,behavior:"instant"});
 const el=s.tab!=="live"&&s.at&&s.at[0][0]!=="tab"&&$$(s.at[0][0]).find(turSeen);if(el){const r=turSeen(el);if(r.height<innerHeight/2&&(r.top<72||r.bottom>innerHeight-96))el.scrollIntoView({block:"center",behavior:"instant"})}
 $("#turT").textContent=s.t;$("#turP").textContent=s.p;$("#turN").textContent=s.go||"Dalje";
 $("#turL").innerHTML=s.logo?`<svg class="turlg" viewBox="0 0 23 21" aria-hidden="true" shape-rendering="crispEdges">${$(".word .mark").innerHTML}</svg>`:"";$("#turX").innerHTML=s.pic?s.pic():"";
 $("#turK").hidden=i===0;$("#turS").hidden=i===turL.length-1;
 $("#turD").innerHTML=turL.map((x,k)=>`<i${k<=i?' class="on"':""}></i>`).join("");$("#turD").setAttribute("aria-label",`${i+1} od ${turL.length}`);
 apply(turB);turFrom=turCur;turT0=performance.now();turSig="";
 turB.classList.remove("in");void turB.offsetWidth;turB.classList.add("in");$("#turN").focus({preventScroll:true});turBack=!!back}
let turBack=false;
/* every frame while it is open: the targets are measured again, so a list that loads late, a turned phone or a resized window keep the hole right */
function turFrame(now){if(!turD.open)return;
 /* a weak device: blurring over a playing video can drop it to a frame or two a second. Three slow frames in a row = no blur, only a darker layer */
 if(turLast&&!document.hidden){turSlow=now-turLast>90?turSlow+1:0;if(turSlow>=3)turD.classList.add("lite")}turLast=now;
 const to=turHoles(),n=turAt().length;
 /* a target that is not there after 1.5 s: on to the next step (or the one before, when going back). A menu icon can be missing (Uživo
    on a phone held sideways has no menu): the bubble then stands alone in the middle, its text is still true */
 if(n&&!to.length&&turAt()[0][0]!=="tab"&&now-turWait>1500){turGo(turI+(turBack&&turI?-1:1),turBack);turRaf=requestAnimationFrame(turFrame);return}
 const k=TMS?Math.min(1,Math.max(0,now-turT0)/TMS):1,e=turEase(k),mix=(a,b)=>a+(b-a)*e;
 /* a hole moves from the last step's hole; one with nothing to come from closes in on its target */
 turCur=to.map((r,i)=>{const f=turFrom[i]||{x:r.x-28,y:r.y-28,w:r.w+56,h:r.h+56};return{x:mix(f.x,r.x),y:mix(f.y,r.y),w:mix(f.w,r.w),h:mix(f.h,r.h)}});
 const c=turCut(turCur),d=c.cut.map(turStep).join(""),W=innerWidth,H=innerHeight,bw=turB.offsetWidth,bh=turB.offsetHeight,sig=d+W+"|"+H+"|"+bw+"|"+bh;
 if(sig!==turSig){turSig=sig;const cp=`path(evenodd,"M0 0H${W}V${H}H0Z${d}")`;turV.style.clipPath=cp;$("#turR").setAttribute("d",c.frame.map(turStep).join(""));
  const p=turPlace(W,H,bw,bh,to);turB.style.left=p.x+"px";turB.style.top=p.y+"px";turB.dataset.side=n&&!to.length?"":p.side;turB.style.setProperty("--a",p.a+"px")}
 turRaf=requestAnimationFrame(turFrame)}
function turStart(i){if(turD.open||!turD.showModal)return;turHome=document.body.dataset.tab;turSub=xsub;turL=TUR.filter(s=>s.me===undefined||s.me===!!meNow());turCur=[];
 document.body.classList.add("tur");turLast=turSlow=0;turD.showModal();turGo(Math.max(0,Math.min(turL.length-1,i||0)));cancelAnimationFrame(turRaf);turRaf=requestAnimationFrame(turFrame)}
const turEnd=()=>turD.close();
/* however it closes: back to the screen it started from */
turD.addEventListener("close",()=>{cancelAnimationFrame(turRaf);document.body.classList.remove("tur");store.set(TK,"");xsub=turSub;if(xv)xView("");if(document.body.dataset.tab!==turHome)setTab(turHome)});
/* a new account; the step is kept, so a reload in the middle goes on from there */
function turNew(){store.set(TK,"0");setTimeout(()=>turStart(0),300)}
function turResume(){const v=store.get(TK);if(v)turStart(+v)}
$("#turN").onclick=()=>turGo(turI+1);$("#turK").onclick=()=>turGo(turI-1,true);$("#turS").onclick=turEnd;$("#ptur").onclick=()=>turStart(0);
/* people tap the thing that is shown: that is "Dalje" too; a tap on the blurred part does nothing */
turD.addEventListener("click",e=>{if(e.target.closest("#turB"))return;if(turCur.some(h=>e.clientX>=h.x&&e.clientX<=h.x+h.w&&e.clientY>=h.y&&e.clientY<=h.y+h.h))turGo(turI+1)});
turD.addEventListener("keydown",e=>{if(e.key==="ArrowRight"){e.preventDefault();turGo(turI+1)}else if(e.key==="ArrowLeft"&&turI){e.preventDefault();turGo(turI-1,true)}});
["wheel","touchmove"].forEach(t=>turD.addEventListener(t,e=>e.preventDefault(),{passive:false}));

