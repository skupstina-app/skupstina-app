/*@seekplan*/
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
/* native HLS only where it is good (Apple's WebKit); Chrome 142+ says "maybe" too, but its native HLS shows our growing playlist as live: no seekable range, currentTime ignored */
const hlsNative=v=>nativeHls(navigator.userAgent,v.canPlayType("application/vnd.apple.mpegurl"));
const hlsPlain=v=>({destroy(){v.removeAttribute("src");v.load()}});
/* trouble is told where we can see it: the console, and one small count per kind to /api/plog (Admin → Status). At most 6 beacons a page, each kind once. */
const hlsSeen={};let hlsSent=0;
function hlsNote(cause,step,mode){console.warn("[player]",cause,step,mode);const k=cause+"|"+step+"|"+mode;if(hlsSeen[k]||hlsSent>=6)return;hlsSeen[k]=1;hlsSent++;
 try{navigator.sendBeacon&&navigator.sendBeacon("/api/plog",new Blob([JSON.stringify({c:cause,s:step,m:mode})],{type:"text/plain"}))}catch(e){}}
/* hls.js fatal errors, the library's own ladder: a failed piece loads again (4 tries, a little later each; a good piece resets the count), a media error tries
   recoverMediaError, then swapAudioCodec + recoverMediaError, and anything left goes to `fail` (the owner's re-attach, which asks for a fresh address). A playlist
   that failed (manifest*, level*: the address ran out, the broadcaster hiccuped) is not helped by startLoad(), which does not reload it: it goes straight to `fail`
   (seen live: one manifestLoadError and the picture stayed black for good). */
function hlsGuard(h,H,mode,fail){let net=0,at=0,step=0;h.on(H.Events.FRAG_BUFFERED,()=>{net=0});
 h.on(H.Events.ERROR,(e,d)=>{if(!d.fatal)return;const net_=d.type===H.ErrorTypes.NETWORK_ERROR,med=d.type===H.ErrorTypes.MEDIA_ERROR,c=(net_?"net:":med?"media:":"other:")+d.details;
  if(net_&&net<4&&!/^(manifest|level)/.test(d.details)){net++;hlsNote(c,"retry"+net,mode);setTimeout(()=>{try{h.startLoad()}catch(x){}},1500*net);return}
  if(med){const now=Date.now();
   if(now-at>3000){at=now;step=1;hlsNote(c,"recover",mode);try{h.recoverMediaError()}catch(x){}return}
   if(step===1){step=2;at=now;hlsNote(c,"swapcodec",mode);try{h.swapAudioCodec();h.recoverMediaError()}catch(x){}return}}
  fail&&fail(c)})}
/* attach a stream to a <video>; small = a muted preview (lowest quality that fits the tile, short buffer); fail = told when the stream cannot be saved by the library */
async function hlsAttach(v,file,small,fail){const url=await jetUrl(file);
 if(hlsNative(v)){v.src=url;return hlsPlain(v)}
 const H=await hlsLoad().catch(()=>null);if(!H||!H.isSupported()){v.src=url;return hlsPlain(v)}/* no library (blocked, offline): whatever the browser can do itself */
 const h=new H(small?{capLevelToPlayerSize:true,startLevel:0,maxBufferLength:6,liveSyncDurationCount:2}:{liveSyncDurationCount:3,maxBufferLength:30});
 hlsGuard(h,H,"live",small?null:fail);h.loadSource(url);h.attachMedia(v);return h}
/* the saved copy of a sitting (src/rec.js): the same player library on our own playlist, starting at second `pos` of it */
async function recAttach(v,url,pos,fail){
 const H=hlsNative(v)?null:await hlsLoad().catch(()=>null);
 if(!H||!H.isSupported()){if(!v.canPlayType("application/vnd.apple.mpegurl"))throw new Error("hls");
  v.src=url;v.addEventListener("loadedmetadata",()=>{try{v.currentTime=pos}catch(e){}v.play().catch(()=>{})},{once:true});return hlsPlain(v)}
 const h=new H({startPosition:pos,maxBufferLength:30,backBufferLength:60,liveSyncDurationCount:3});hlsGuard(h,H,"rec",fail);
 h.on(H.Events.MANIFEST_PARSED,()=>v.play().catch(()=>{}));
 h.loadSource(url);h.attachMedia(v);return h}
/* a player with the YouTube player's answers; states: -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering.
   With a recording key (rk) a committee stream can be rewound past what the broadcaster keeps: viewers watch the live feed (nothing extra for
   us); a rewind swaps the same <video> over to our saved copy at that second, and "Uživo" (or catching up) swaps back. Times are the
   recording's seconds in both modes (live: where the picture is within the recording), so the timeline in 76-player.js doesn't know the difference.
   The picture never stays black for good: see the watchdog below. */
function hlsPlayer(id,file,ev,rk){const el=document.getElementById(id),v=document.createElement("video");
 v.playsInline=true;v.muted=true;v.autoplay=true;v.setAttribute("playsinline","");v.className="hlsv";el.appendChild(v);
 let h=null,st=-1,rate=1,dead=false,mode="live",busy=false,rec=null,lagL=12,timers=[],wantPlay=true,ready=false,epoch=0;const set=s=>{if(s!==st){st=s;ev&&ev.onStateChange&&ev.onStateChange({data:s})}};
 v.addEventListener("playing",()=>{blocked=false;set(1)});v.addEventListener("pause",()=>{if(!busy)set(2)});v.addEventListener("waiting",()=>{if(st===1)set(3)});v.addEventListener("ended",()=>{if(!busy)set(0)});
 const end=()=>{const s=v.seekable;return s&&s.length?s.end(s.length-1):isFinite(v.duration)?v.duration||0:0};/* never Infinity/NaN: a stream that has not started has no end yet */
 /* what can really be reached: the playlist's window (start..end), not 0..end. liveEdge = where playback aims to sit (hls.js's sync point; natively
    Safari holds back about three segments, so its slack is wider). 76-player.js uses these for the timeline and the "Uživo" state. */
 const start=()=>{const s=v.seekable;return s&&s.length?s.start(0):0};
 const sync=()=>{const e=end();return h&&h.liveSyncPosition?Math.min(h.liveSyncPosition,e):Math.max(0,e-2)};
 /* the saved copy: its length is asked every 20 s (a few bytes, cached at the edge; not while the page is hidden on the live feed, nobody sees the timeline then, and at once when it comes back); 404 = nothing saved, then it all works as before. A failed ask (network, 5xx)
    keeps the last answer: dropping it until the next ask swapped the whole timeline between the recording's seconds and the feed's window. */
 const info=()=>fetch("/api/rec/"+encodeURIComponent(rk)+"/info").then(r=>r.ok?r.json():r.status===404?null:undefined).then(j=>{if(dead||j===undefined)return;rec=j&&j.ok?{dur:j.dur,at:Date.now(),ended:!!j.ended}:null}).catch(()=>{});
 const recEdge=()=>rec?rec.dur+(rec.ended?0:Math.min(25,(Date.now()-rec.at)/1000)/* must outlast the 20 s between asks, or the timeline stops and jumps */):0;
 const lagNow=()=>{if(mode==="live"&&h){const l=end()-sync();if(l>=0&&l<120)lagL=l}return lagL};/* how far the picture sits behind the newest piece */
 const liveEdge=()=>rec?Math.max(0,recEdge()-lagNow()):sync();
 /* a seek just asked for: until the picture really is there (seeking, buffering, loading the copy) the clock answers with the target, so the bar
    and the "−0:15" do not snap back to the end while the video catches up */
 let pend=null,swapAt=0;const pending=raw=>{if(!pend)return null;if(Date.now()-pend.at>3500||(!busy&&!v.seeking&&v.readyState>=2&&Math.abs(raw-pend.t)<=3)){pend=null;return null}return pend.t};
 /* before the picture runs (no window yet, nothing decoded) we are "at live", not at second 0: that read as −1:00, −2:12… with an empty bar */
 const cur=()=>{if(mode!=="live"||!rec){const p=pending(v.currentTime);return p!=null?p:v.currentTime}
  const e=end(),raw=e>0&&v.readyState>=2?Math.max(0,recEdge()-Math.max(0,e-v.currentTime)):liveEdge();
  const p=pending(raw);return p!=null?p:raw};
 /* swap the video over to the other source; the old one goes first (one <video>, one source), the state reads "buffering" meanwhile.
    A feed that cannot be reached is tried again, later each time (the picture stays "buffering", not "ended"); only "offline" ends it. */
 const swap=async(to,pos)=>{if(busy||dead)return;busy=true;set(3);const old=h;h=null;try{old&&old.destroy()}catch(e){}const fail=failer(++epoch);
  try{const x=to==="rec"?await recAttach(v,"/api/rec/"+encodeURIComponent(rk)+"/index.m3u8",Math.max(0,pos||0),fail):await hlsAttach(v,file,false,fail);
   if(dead){x.destroy();return}h=x;mode=to;swapAt=attachAt=Date.now();probed=false;v.play().catch(()=>{});
   if(to==="rec"){/* the copy must open at the asked second, not wherever the player likes to start a growing playlist */
    const want=Math.max(0,pos||0);let fixed=false;const fix=()=>{if(fixed||mode!=="rec"||dead)return;if(Math.abs(v.currentTime-want)>4){try{v.currentTime=want}catch(e){}}fixed=true};
    v.addEventListener("loadedmetadata",fix,{once:true});v.addEventListener("playing",fix,{once:true})}}
  catch(e){if(dead)return;
   if(to==="rec"){hlsNote("attach:"+((e&&e.message)||"rec").replace(/\W/g,"").slice(0,20),"fallback","rec");try{h=await hlsAttach(v,file,false,fail);mode="live"}catch(x){mode="live";h=null;x&&x.message==="offline"?set(0):again("attach")}}
   else if(e&&e.message==="offline")set(0);else again("attach")}
  finally{busy=false}};
 /* ---- watchdog: the picture must not stay black or frozen. Every 2 s: playing, but the clock stands still (or runs with no picture) for 10 s → step 1 asks hls.js to
    recover (a starved feed loads again, a frozen one recovers its decoder), 8 s later step 2 attaches the same place again with a fresh address (the feed's address
    runs out after a long sleep or a network change). Attempts back off (3, 8, 20, then 45 s apart) so a feed that is really gone does not loop. Coming back to the tab, the
    network returning and a page restored from cache shorten the first wait to 3 s. Nothing is shown; the cause goes to hlsNote(). */
 let lastT=-1,badSince=0,eps=0,tries=0,tryAt=0,hidAt=0,quick=0,relBusy=false,resume=false,blocked=false,probed=false,attachAt=0,rt=0;const GAP=[0,0,3000,8000,20000,45000];
 const reattach=async cause=>{if(dead||busy||relBusy)return;const now=Date.now();if(now-tryAt>120e3)tries=0;
  const gap=tries?GAP[Math.min(tries,GAP.length-1)]:0;if(tries>=8){hlsNote(cause,"giveup",mode);set(0);return}/* eight attempts in a row and nothing played: it is gone, show it as ended */
  if(gap&&now-tryAt<gap){const ep=epoch;clearTimeout(rt);rt=setTimeout(()=>{if(ep===epoch)reattach(cause)},gap-(now-tryAt)+50);return}
  tries++;tryAt=now;badSince=now;hlsNote(cause,"reload"+Math.min(tries,9),mode);relBusy=true;try{await swap(mode,mode==="rec"?v.currentTime:0)}finally{relBusy=false}};
 const failer=ep=>c=>{if(ep===epoch)reattach(c)};/* told by one attached source: only while it is still the current one */
 const again=cause=>{if(dead)return;const ep=epoch;setTimeout(()=>{if(ep===epoch)reattach(cause)},Math.min(30000,2000*Math.pow(2,Math.min(tries,4))))};
 timers.push(setInterval(()=>{if(dead||busy||relBusy||document.hidden||st===0)return;const now=Date.now(),t=v.currentTime;
  /* attached but never started (not counting a browser that refuses autoplay: that is the viewer's tap): ask once with play(), then it counts as frozen */
  const never=st===-1&&wantPlay&&v.paused&&!blocked&&h&&now-attachAt>15000;if(never&&!probed){probed=true;v.play().catch(e=>{if(e&&e.name==="NotAllowedError")blocked=true})}
  const blank=t!==lastT&&v.readyState>=2&&v.videoWidth===0,frozen=(t===lastT&&!v.paused&&!v.ended&&wantPlay)||(never&&probed);lastT=t;
  if(!blank&&!frozen){badSince=0;eps=0;if(tries&&now-tryAt>30000)tries=0;return}/* healthy for 30 s: the next trouble starts from step 1 */
  if(!badSince){badSince=now;return}
  const wait=eps===0?(now<quick?3000:10000):8000;if(now-badSince<wait)return;badSince=now;
  const cause="stall:"+(blank?"novideo":v.error?"mediaerr"+v.error.code:st===-1?"nostart":v.readyState>=3?"frozen":"starved");
  if(eps===0&&!blank&&h&&h.recoverMediaError){eps=1;hlsNote(cause,"soft",mode);try{v.readyState>=3?h.recoverMediaError():h.startLoad()}catch(e){}return}
  eps=2;reattach(cause)},2000));
 const onVis=()=>{if(document.hidden){hidAt=Date.now();resume=!v.paused;return}
  if(rk&&!dead)info();
  if(resume&&wantPlay&&v.paused&&!busy&&st!==0)v.play().catch(()=>{});/* the browser paused it while the page was away */
  resume=false;badSince=0;lastT=-1;if(hidAt&&Date.now()-hidAt>15000)quick=Date.now()+20000};
 const onNet=()=>{quick=Date.now()+20000;badSince=0};const onShow=e=>{if(e.persisted)onNet()},cn=navigator.connection;
 document.addEventListener("visibilitychange",onVis);addEventListener("online",onNet);addEventListener("pageshow",onShow);cn&&cn.addEventListener&&cn.addEventListener("change",onNet);
 const boot=async n=>{try{const x=await hlsAttach(v,file,false,failer(epoch));if(dead){x.destroy();return}h=x;attachAt=Date.now();if(!ready){ready=true;ev&&ev.onReady&&ev.onReady()}}
  catch(e){if(dead)return;if((e&&e.message==="offline")||n>=8){set(0);return}hlsNote("attach:"+((e&&e.message)||"live").replace(/\W/g,"").slice(0,20),"retry"+n,"live");setTimeout(()=>boot(n+1),Math.min(30000,1500*Math.pow(2,n)))}};
 boot(0);
 /* in the first step of a rewind the clock still reads the target of an earlier one: `seekPlan` gets `here` from before this seek's own target is set */
 if(rk){info();timers.push(setInterval(()=>{if(!document.hidden||mode==="rec")info()},20000));/* the copy keeps asking when hidden: catching up with live depends on it */
  /* a viewer who watches the copy and catches up (2×, or just time) goes back to the live feed by himself */
  timers.push(setInterval(()=>{if(mode==="rec"&&rec&&!rec.ended&&!busy&&!dead&&Date.now()-swapAt>10000&&v.currentTime>=liveEdge()-1)swap("live")},1000));
  timers.push(setInterval(()=>{if(mode==="live"&&rec&&h){const l=end()-sync();if(l>1&&l<60)lagL=l}},4000))}
 return{getCurrentTime:cur,getDuration:()=>mode==="live"?(rec?recEdge():end()):Math.max(end(),rec?recEdge():0),getPlayerState:()=>st,playVideo:()=>{wantPlay=true;v.play().catch(()=>{})},pauseVideo:()=>{wantPlay=false;v.pause()},
  seekTo:t=>{
   if(!rec){const e=end();if(!e){v.currentTime=Math.max(0,t);return}if(t>=e-.5)t=sync();pend={t,at:Date.now()};v.currentTime=Math.max(start(),Math.min(t,e-.5));return}
   if(busy)return;const here=cur();/* read the clock first: once `pend` is set it answers with this seek's own target, and every step back measured 0 (the old bug: a rewind never left the live feed) */
   pend={t,at:Date.now()};const p=seekPlan({mode,t,edge:liveEdge(),here,pos:v.currentTime,lo:start(),hi:end()});
   if(p.to==="live")swap("live");else if(p.to==="rec")swap("rec",p.at);else if(p.jump){if(end())v.currentTime=sync()}else v.currentTime=p.seek},
  liveEdge,seekStart:()=>rec?0:start(),slack:()=>rec?15:h&&h.liveSyncPosition?15:35,
  mute:()=>{v.muted=true},unMute:()=>{v.muted=false},isMuted:()=>v.muted,
  setVolume:x=>{v.volume=Math.max(0,Math.min(1,x/100))},getVideoData:()=>({isLive:true,video_id:"jet:"+file}),
  setPlaybackRate:r=>{rate=r;v.playbackRate=r},getAvailablePlaybackRates:()=>[1,1.25,1.5,2],
  destroy:()=>{dead=true;clearTimeout(rt);timers.forEach(clearInterval);document.removeEventListener("visibilitychange",onVis);removeEventListener("online",onNet);removeEventListener("pageshow",onShow);cn&&cn.removeEventListener&&cn.removeEventListener("change",onNet);try{h&&h.destroy()}catch(e){}v.remove()}}}
/* the broadcaster's archive recordings (plain mp4 on arhiva.videonet.co.rs), with the same answers as YouTube's player:
   Arhiva falls back to them when YouTube no longer has a day's video. video_id = the file's address. */
function mp4Player(id,url,start,ev){const el=document.getElementById(id),v=document.createElement("video");
 v.playsInline=true;v.setAttribute("playsinline","");v.preload="auto";v.className="mp4v";el.appendChild(v);
 let st=-1,want=start||0;const set=s=>{if(s!==st){st=s;ev&&ev.onStateChange&&ev.onStateChange({data:s})}};
 v.addEventListener("playing",()=>set(1));v.addEventListener("pause",()=>set(2));v.addEventListener("waiting",()=>{if(st===1)set(3)});v.addEventListener("ended",()=>set(0));
 v.addEventListener("loadedmetadata",()=>{if(want){try{v.currentTime=want}catch(e){}want=0}ev&&ev.onMeta&&ev.onMeta(v.duration||0)});
 let h=null,cur=url;
 /* also our own recording of a committee stream (.m3u8): hls.js where the browser has no HLS of its own */
 const load=(u,t)=>{want=t||0;cur=u;if(h){try{h.destroy()}catch(e){}h=null}
  if(/\.m3u8(\?|$)/.test(u)&&!hlsNative(v)){hlsLoad().then(H=>{if(cur!==u||!H.isSupported())return;h=new H({maxBufferLength:30});h.loadSource(u);h.attachMedia(v);v.play().catch(()=>{})}).catch(()=>{});return}
  v.src=u;v.load();v.play().catch(()=>{})};
 let ready=false;v.addEventListener("loadedmetadata",()=>{if(!ready){ready=true;ev&&ev.onReady&&ev.onReady({target:P})}},{once:true});
 const P={getCurrentTime:()=>v.currentTime,getDuration:()=>v.duration||0,getPlayerState:()=>st,playVideo:()=>{v.play().catch(()=>{})},pauseVideo:()=>v.pause(),
  seekTo:t=>{if(v.readyState<1)want=t;else v.currentTime=Math.max(0,t)},mute:()=>{v.muted=true},unMute:()=>{v.muted=false},isMuted:()=>v.muted,
  setVolume:x=>{v.volume=Math.max(0,Math.min(1,x/100))},getVideoData:()=>({video_id:cur}),
  loadVideoById:o=>load(o.videoId,o.startSeconds),setPlaybackRate:r=>{v.playbackRate=r},getAvailablePlaybackRates:()=>[1,1.25,1.5,2],
  destroy:()=>{cur=null;if(h){try{h.destroy()}catch(e){}h=null}v.pause();v.removeAttribute("src");v.load();v.remove()},mp4:true};
 load(url,start);return P}
