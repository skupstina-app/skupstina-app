/* committee streams: the Assembly's own broadcaster (Jet-Stream / Wowza HLS, the same feed as videonet.co.rs), played in a
   plain <video> (Safari natively, elsewhere with hls.js from jsDelivr). hlsPlayer() answers like YouTube's player
   (getCurrentTime, getPlayerState, mute, seekTo…), so 76-player.js drives both with the same controls.
   The stream address is per viewer and short-lived: the broadcaster's API gives it (JSONP, so no CORS question). */
const JET="https://rrr.sz.xlcdn.com/?account=frametv&type=live&service=wowza&protocol=https&output=playlist.m3u8&format=jsonp&file=";
let jetN=0;
function jetUrl(file){return new Promise((ok,no)=>{const cb="__jet"+(++jetN),s=document.createElement("script");let done=false;
 const end=()=>{done=true;delete window[cb];s.remove()};
 window[cb]=j=>{end();j&&j.data&&!/VDO-X-404/.test(j.data)?ok(j.data):no(new Error("offline"))};
 s.onerror=()=>{if(!done){end();no(new Error("net"))}};setTimeout(()=>{if(!done){end();no(new Error("timeout"))}},10000);
 s.src=JET+encodeURIComponent(file)+"&callback="+cb;document.head.appendChild(s)})}
let hlsLib=null;
const hlsLoad=()=>hlsLib||(hlsLib=new Promise((ok,no)=>{if(window.Hls){ok(window.Hls);return}const s=document.createElement("script");
 s.src="https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.light.min.js";s.onload=()=>ok(window.Hls);s.onerror=()=>{hlsLib=null;no(new Error("hls.js"))};document.head.appendChild(s)}));
const hlsNative=v=>!!v.canPlayType("application/vnd.apple.mpegurl")&&!/Android/i.test(navigator.userAgent);
/* attach a stream to a <video>; small = a muted preview (lowest quality that fits the tile, short buffer) */
async function hlsAttach(v,file,small){const url=await jetUrl(file);
 if(hlsNative(v)){v.src=url;return{destroy(){v.removeAttribute("src");v.load()}}}
 const H=await hlsLoad();if(!H||!H.isSupported()){v.src=url;return{destroy(){v.removeAttribute("src");v.load()}}}
 const h=new H(small?{capLevelToPlayerSize:true,startLevel:0,maxBufferLength:6,liveSyncDurationCount:2}:{liveSyncDurationCount:3,maxBufferLength:30});
 let tries=0;h.on(H.Events.ERROR,(e,d)=>{if(!d.fatal)return;if(d.type===H.ErrorTypes.NETWORK_ERROR&&tries++<5){setTimeout(()=>h.startLoad(),2000*tries)}else if(d.type===H.ErrorTypes.MEDIA_ERROR)h.recoverMediaError()});
 h.loadSource(url);h.attachMedia(v);return h}
/* the saved copy of a sitting (src/rec.js): the same player library on our own playlist, starting at second `pos` of it */
async function recAttach(v,url,pos){
 if(hlsNative(v)){v.src=url;v.addEventListener("loadedmetadata",()=>{try{v.currentTime=pos}catch(e){}v.play().catch(()=>{})},{once:true});return{destroy(){v.removeAttribute("src");v.load()}}}
 const H=await hlsLoad();if(!H||!H.isSupported())throw new Error("hls");
 const h=new H({startPosition:pos,maxBufferLength:30,backBufferLength:60,liveSyncDurationCount:3});
 let tries=0;h.on(H.Events.ERROR,(e,d)=>{if(!d.fatal)return;if(d.type===H.ErrorTypes.NETWORK_ERROR&&tries++<5){setTimeout(()=>h.startLoad(),2000*tries)}else if(d.type===H.ErrorTypes.MEDIA_ERROR)h.recoverMediaError()});
 h.on(H.Events.MANIFEST_PARSED,()=>v.play().catch(()=>{}));
 h.loadSource(url);h.attachMedia(v);return h}
/* a player with the YouTube player's answers; states: -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering.
   With a recording key (rk) a committee stream can be rewound past what the broadcaster keeps: viewers watch the live feed (nothing extra for
   us); a rewind swaps the same <video> over to our saved copy at that second, and "Uživo" (or catching up) swaps back. Times are the
   recording's seconds in both modes (live: where the picture is within the recording), so the timeline in 76-player.js doesn't know the difference. */
function hlsPlayer(id,file,ev,rk){const el=document.getElementById(id),v=document.createElement("video");
 v.playsInline=true;v.muted=true;v.autoplay=true;v.setAttribute("playsinline","");v.className="hlsv";el.appendChild(v);
 let h=null,st=-1,rate=1,dead=false,mode="live",busy=false,rec=null,lagL=12,timers=[];const set=s=>{if(s!==st){st=s;ev&&ev.onStateChange&&ev.onStateChange({data:s})}};
 v.addEventListener("playing",()=>set(1));v.addEventListener("pause",()=>{if(!busy)set(2)});v.addEventListener("waiting",()=>{if(st===1)set(3)});v.addEventListener("ended",()=>{if(!busy)set(0)});
 hlsAttach(v,file,false).then(x=>{if(dead){x.destroy();return}h=x;ev&&ev.onReady&&ev.onReady()}).catch(()=>set(0));
 const end=()=>{const s=v.seekable;return s&&s.length?s.end(s.length-1):isFinite(v.duration)?v.duration||0:0};/* never Infinity/NaN: a stream that has not started has no end yet */
 /* what can really be reached: the playlist's window (start..end), not 0..end. liveEdge = where playback aims to sit (hls.js's sync point; natively
    Safari holds back about three segments, so its slack is wider). 76-player.js uses these for the timeline and the "Uživo" state. */
 const start=()=>{const s=v.seekable;return s&&s.length?s.start(0):0};
 const sync=()=>{const e=end();return h&&h.liveSyncPosition?Math.min(h.liveSyncPosition,e):Math.max(0,e-2)};
 /* the saved copy: its length is asked every 8 s (a few bytes, cached at the edge); 404 = nothing saved, then it all works as before */
 const info=()=>fetch("/api/rec/"+encodeURIComponent(rk)+"/info").then(r=>r.ok?r.json():null).then(j=>{if(dead)return;rec=j&&j.ok?{dur:j.dur,at:Date.now(),ended:!!j.ended}:null}).catch(()=>{});
 const recEdge=()=>rec?rec.dur+(rec.ended?0:Math.min(10,(Date.now()-rec.at)/1000)):0;
 const lagNow=()=>{if(mode==="live"&&h){const l=end()-sync();if(l>=0&&l<120)lagL=l}return lagL};/* how far the picture sits behind the newest piece */
 const liveEdge=()=>rec?Math.max(0,recEdge()-lagNow()):sync();
 /* a seek just asked for: until the picture really is there (seeking, buffering, loading the copy) the clock answers with the target, so the bar
    and the "−0:15" do not snap back to the end while the video catches up */
 let pend=null,swapAt=0;const pending=raw=>{if(!pend)return null;if(Date.now()-pend.at>3500||(!busy&&!v.seeking&&v.readyState>=2&&Math.abs(raw-pend.t)<=3)){pend=null;return null}return pend.t};
 /* before the picture runs (no window yet, nothing decoded) we are "at live", not at second 0: that read as −1:00, −2:12… with an empty bar */
 const cur=()=>{if(mode!=="live"||!rec){const p=pending(v.currentTime);return p!=null?p:v.currentTime}
  const e=end(),raw=e>0&&v.readyState>=2?Math.max(0,recEdge()-Math.max(0,e-v.currentTime)):liveEdge();
  const p=pending(raw);return p!=null?p:raw};
 /* swap the video over to the other source; the old one goes first (one <video>, one source), the state reads "buffering" meanwhile */
 const swap=async(to,pos)=>{if(busy||dead)return;busy=true;set(3);const old=h;h=null;try{old&&old.destroy()}catch(e){}
  try{const x=to==="rec"?await recAttach(v,"/api/rec/"+encodeURIComponent(rk)+"/index.m3u8",Math.max(0,pos||0)):await hlsAttach(v,file,false);
   if(dead){x.destroy();return}h=x;mode=to;swapAt=Date.now();v.play().catch(()=>{});
   if(to==="rec"){/* the copy must open at the asked second, not wherever the player likes to start a growing playlist */
    const want=Math.max(0,pos||0);let fixed=false;const fix=()=>{if(fixed||mode!=="rec"||dead)return;if(Math.abs(v.currentTime-want)>4){try{v.currentTime=want}catch(e){}}fixed=true};
    v.addEventListener("loadedmetadata",fix,{once:true});v.addEventListener("playing",fix,{once:true})}}
  catch(e){if(!dead&&to==="rec"){try{h=await hlsAttach(v,file,false);mode="live"}catch(x){set(0)}}else if(!dead)set(0)}
  finally{busy=false}};
 if(rk){info();timers.push(setInterval(info,8000));
  /* a viewer who watches the copy and catches up (2×, or just time) goes back to the live feed by himself */
  timers.push(setInterval(()=>{if(mode==="rec"&&rec&&!rec.ended&&!busy&&!dead&&Date.now()-swapAt>10000&&v.currentTime>=liveEdge()-1)swap("live")},1000));
  timers.push(setInterval(()=>{if(mode==="live"&&rec&&h){const l=end()-sync();if(l>1&&l<60)lagL=l}},4000))}
 return{getCurrentTime:cur,getDuration:()=>mode==="live"?(rec?recEdge():end()):Math.max(end(),rec?recEdge():0),getPlayerState:()=>st,playVideo:()=>{v.play().catch(()=>{})},pauseVideo:()=>v.pause(),
  seekTo:t=>{
   if(!rec){const e=end();if(!e){v.currentTime=Math.max(0,t);return}if(t>=e-.5)t=sync();pend={t,at:Date.now()};v.currentTime=Math.max(start(),Math.min(t,e-.5));return}
   if(busy)return;pend={t,at:Date.now()};
   if(t>=liveEdge()-1.5){if(mode==="rec")swap("live");else{const e=end();if(e)v.currentTime=sync()}return}/* at or past live: the live feed */
   if(mode==="live"){/* a short step back stays on the live feed while its own window reaches that far; further back is our copy */
    const target=v.currentTime+(t-cur());if(target>=start()+3){v.currentTime=Math.min(target,end()-.5);return}
    swap("rec",t);return}
   v.currentTime=Math.max(0,Math.min(t,Math.max(0,end()-.5)))},
  liveEdge,seekStart:()=>rec?0:start(),slack:()=>rec?15:h&&h.liveSyncPosition?15:35,
  mute:()=>{v.muted=true},unMute:()=>{v.muted=false},isMuted:()=>v.muted,
  setVolume:x=>{v.volume=Math.max(0,Math.min(1,x/100))},getVideoData:()=>({isLive:true,video_id:"jet:"+file}),
  setPlaybackRate:r=>{rate=r;v.playbackRate=r},getAvailablePlaybackRates:()=>[1,1.25,1.5,2],
  destroy:()=>{dead=true;timers.forEach(clearInterval);try{h&&h.destroy()}catch(e){}v.remove()}}}
/* the broadcaster's archive recordings (plain mp4 on arhiva.videonet.co.rs), with the same answers as YouTube's player:
   Arhiva falls back to them when YouTube no longer has a day's video. video_id = the file's address. */
function mp4Player(id,url,start,ev){const el=document.getElementById(id),v=document.createElement("video");
 v.playsInline=true;v.setAttribute("playsinline","");v.preload="auto";v.className="mp4v";el.appendChild(v);
 let st=-1,want=start||0;const set=s=>{if(s!==st){st=s;ev&&ev.onStateChange&&ev.onStateChange({data:s})}};
 v.addEventListener("playing",()=>set(1));v.addEventListener("pause",()=>set(2));v.addEventListener("waiting",()=>{if(st===1)set(3)});v.addEventListener("ended",()=>set(0));
 v.addEventListener("loadedmetadata",()=>{if(want){try{v.currentTime=want}catch(e){}want=0}ev&&ev.onMeta&&ev.onMeta(v.duration||0)});
 const load=(u,t)=>{want=t||0;v.src=u;v.load();v.play().catch(()=>{})};
 let ready=false;v.addEventListener("loadedmetadata",()=>{if(!ready){ready=true;ev&&ev.onReady&&ev.onReady({target:P})}},{once:true});
 const P={getCurrentTime:()=>v.currentTime,getDuration:()=>v.duration||0,getPlayerState:()=>st,playVideo:()=>{v.play().catch(()=>{})},pauseVideo:()=>v.pause(),
  seekTo:t=>{if(v.readyState<1)want=t;else v.currentTime=Math.max(0,t)},mute:()=>{v.muted=true},unMute:()=>{v.muted=false},isMuted:()=>v.muted,
  setVolume:x=>{v.volume=Math.max(0,Math.min(1,x/100))},getVideoData:()=>({video_id:v.getAttribute("src")||url}),
  loadVideoById:o=>load(o.videoId,o.startSeconds),setPlaybackRate:r=>{v.playbackRate=r},getAvailablePlaybackRates:()=>[1,1.25,1.5,2],
  destroy:()=>{v.pause();v.removeAttribute("src");v.load();v.remove()},mp4:true};
 load(url,start);return P}
