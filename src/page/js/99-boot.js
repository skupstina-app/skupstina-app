/* boot */
setMode(store.get("tema")||root.dataset.theme||"auto");
if(store.get("pismo")==="cyr")setScript("cyr");
/* desktop: a reload stays on the screen I was on (phones start on Uživo as before) */
if(matchMedia("(min-width:761px)").matches){const t=tab0;
 if(["sala","arhiva","me"].includes(t)||(t==="rang"&&V1)){const v=store.get("sala-v");if(t==="sala"&&(v==="groups"||v==="mps"))setView(v);setTab(t)}}
}
